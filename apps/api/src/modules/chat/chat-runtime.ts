import { createHash } from 'node:crypto';
import { AppError, ValidationError } from '../auth/auth-validation.js';
import type { LLMEngine } from '../llm/engine.js';
import { BYOKCredentialInvalidError, BYOKProviderError, ChatCredentialUnavailableError, DemoProviderBudgetExhaustedError, DemoProviderBudgetUnavailableError, ProviderFailureError, ProviderRateLimitError, ProviderTimeoutError, ProviderUnavailableError } from '../llm/errors.js';
import type { ProviderCredential } from '../llm/provider-credential.js';
import { VALID_REASONING_EFFORTS, type LLMStreamEvent, type LLMUsage, type ModelMetadata, type ReasoningEffort } from '../llm/types.js';
import { SkillError, type ComposedInstructionSegment } from '../skills/types.js';
import {
  MAX_OUTPUT_BYTES, MAX_PROMPT_BYTES, SAFE_GENERATION_ERROR,
  type Admission, type Cancellation, type ChatGeneration, type ChatTurnVariants, type EventSink, type GenerationRepository,
} from './types.js';
import { validateIdempotencyKey, validateSelectedSkillIds } from './chat-validation.js';
import { ChatRequestLimiter } from './chat-limits.js';
import { validateUuid } from '../conversations/conversations-validation.js';
import type { ChatCredentialMode } from '../../../../../packages/contracts/chat.js';

export const CHAT_MODEL_ALIAS = 'giga-chat-default';
export const MAX_ACTIVE_GENERATIONS = 256;
interface ActiveGeneration {
  readonly ownerId: string;
  readonly controller: AbortController;
}
export interface RuntimeOptions {
  readonly resolveCredential?: (ownerId: string, mode?: ChatCredentialMode) => Promise<ProviderCredential | undefined>;
  readonly recordProviderAttempt?: (ownerId: string, generationId: string, mode: ChatCredentialMode | undefined, maxOutputTokens: number) => Promise<void>;
  readonly composeInstructions?: (ownerId: string, selectedSkillIds: string[], prompt: string) => Promise<ComposedInstructionSegment>;
  readonly maxPromptBytes?: number;
  readonly requestsPerMinute?: number;
  readonly maxOutputTokens?: number;
  readonly totalTimeoutMs?: number;
  readonly idleTimeoutMs?: number;
  readonly writeTimeoutMs?: number;
}

class RuntimeFailure extends Error {
  constructor(readonly code: string) { super(SAFE_GENERATION_ERROR); }
}

/** Bounds individual provider reads and delivery even if the adapter ignores AbortSignal. */
async function bounded<T>(promise: Promise<T>, signal: AbortSignal, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: () => void = () => {};
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        onAbort = () => reject(signal.reason ?? new RuntimeFailure('INTERRUPTED'));
        signal.addEventListener('abort', onAbort, { once: true });
        if (signal.aborted) onAbort();
        timer = setTimeout(() => reject(new RuntimeFailure('GENERATION_TIMEOUT')), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', onAbort);
  }
}

export class ChatRuntime {
  private readonly active = new Map<string, ActiveGeneration>();
  private readonly requestLimiter: ChatRequestLimiter;
  get activeGenerationCount(): number { return this.active.size; }
  constructor(
    private readonly repository: GenerationRepository,
    private readonly engine: (Pick<LLMEngine, 'streamText'> & Partial<Pick<LLMEngine, 'prepareStream' | 'listModels'>>) | undefined,
    private readonly options: RuntimeOptions = {},
  ) {
    this.requestLimiter = new ChatRequestLimiter(options.requestsPerMinute ?? 20);
  }

  listModels(): readonly ModelMetadata[] {
    if (this.engine?.listModels) {
      return this.engine.listModels().filter((model) => model.capabilities.includes('streaming'));
    }
    return this.engine ? [{
      id: CHAT_MODEL_ALIAS,
      capabilities: ['text', 'streaming'],
      reasoning: { supported: false, efforts: [] },
    }] : [];
  }

  getModel(modelId: string): ModelMetadata | undefined {
    return this.listModels().find((m) => m.id === modelId);
  }

  async admit(ownerId: string, conversationId: string, body: unknown, key: string | undefined): Promise<Admission> {
    await this.repository.authorize(ownerId, conversationId);
    this.requestLimiter.consume(ownerId);
    const validatedKey = validateIdempotencyKey(key);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ValidationError('Expected a JSON object');
    const input = body as Record<string, unknown>;
    if (Object.keys(input).some((name) => !['content', 'modelId', 'reasoningEffort', 'skillIds'].includes(name))) throw new ValidationError('Unknown request field');
    const selectedSkillIds = validateSelectedSkillIds(input.skillIds);
    const maxPromptBytes = this.options.maxPromptBytes ?? MAX_PROMPT_BYTES;
    if (typeof input.content !== 'string' || !input.content.trim() || Buffer.byteLength(input.content) > maxPromptBytes) {
      throw new ValidationError(`Content must be nonempty and at most ${maxPromptBytes} UTF-8 bytes`);
    }
    const modelId = input.modelId === undefined ? CHAT_MODEL_ALIAS : input.modelId;
    if (typeof modelId !== 'string' || (this.engine ? !this.getModel(modelId) : modelId !== CHAT_MODEL_ALIAS)) throw new ValidationError('Unsupported model alias');
    let reasoningEffort: ReasoningEffort | undefined;
    if (input.reasoningEffort !== undefined) {
      if (typeof input.reasoningEffort !== 'string' || !VALID_REASONING_EFFORTS.includes(input.reasoningEffort as ReasoningEffort)) {
        throw new ValidationError('Invalid reasoningEffort. Must be one of: low, medium, high');
      }
      reasoningEffort = input.reasoningEffort as ReasoningEffort;
    }
    if (!this.engine) throw new AppError('SERVICE_UNAVAILABLE', 'Chat model is not configured', 503);
    if (reasoningEffort !== undefined) {
      const modelMeta = this.getModel(modelId);
      if (!modelMeta || !modelMeta.reasoning.supported) {
        throw new ValidationError(`Model '${modelId}' does not support reasoning`);
      }
      if (!modelMeta.reasoning.efforts.includes(reasoningEffort)) {
        throw new ValidationError(`Model '${modelId}' does not support reasoningEffort '${reasoningEffort}'`);
      }
    }
    const fingerprint = createHash('sha256').update(JSON.stringify([conversationId, input.content, modelId,
      ...(reasoningEffort === undefined ? [] : [reasoningEffort]), ...(selectedSkillIds.length ? [selectedSkillIds] : [])])).digest('hex');
    const admission = await this.repository.admit({ ownerId, conversationId, content: input.content, modelId, reasoningEffort, key: validatedKey, fingerprint });
    return { ...admission, selectedSkillIds };
  }

  get(ownerId: string, conversationId: string, generationId: string): Promise<ChatGeneration> {
    return this.repository.get(ownerId, conversationId, generationId);
  }

  async admitVariant(ownerId: string, conversationId: string, body: unknown, key: string | undefined): Promise<Admission> {
    await this.repository.authorize(ownerId, conversationId);
    this.requestLimiter.consume(ownerId);
    const validatedKey = validateIdempotencyKey(key);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ValidationError('Expected a JSON object');
    const input = body as Record<string, unknown>;
    if (Object.keys(input).some((name) => !['userMessageId', 'action', 'modelId', 'reasoningEffort', 'skillIds'].includes(name))) throw new ValidationError('Unknown request field');
    const selectedSkillIds = validateSelectedSkillIds(input.skillIds);
    if (typeof input.userMessageId !== 'string') throw new ValidationError('Expected userMessageId');
    const userMessageId = validateUuid(input.userMessageId).toLowerCase();
    conversationId = conversationId.toLowerCase();
    if (input.action !== 'retry' && input.action !== 'regenerate') throw new ValidationError('Unsupported generation action');
    const modelId = input.modelId === undefined ? CHAT_MODEL_ALIAS : input.modelId;
    if (typeof modelId !== 'string' || (this.engine ? !this.getModel(modelId) : modelId !== CHAT_MODEL_ALIAS)) throw new ValidationError('Unsupported model alias');
    let reasoningEffort: ReasoningEffort | undefined;
    if (input.reasoningEffort !== undefined) {
      if (typeof input.reasoningEffort !== 'string' || !VALID_REASONING_EFFORTS.includes(input.reasoningEffort as ReasoningEffort)) {
        throw new ValidationError('Invalid reasoningEffort. Must be one of: low, medium, high');
      }
      reasoningEffort = input.reasoningEffort as ReasoningEffort;
    }
    if (!this.engine) throw new AppError('SERVICE_UNAVAILABLE', 'Chat model is not configured', 503);
    if (reasoningEffort !== undefined) {
      const modelMeta = this.getModel(modelId);
      if (!modelMeta || !modelMeta.reasoning.supported) {
        throw new ValidationError(`Model '${modelId}' does not support reasoning`);
      }
      if (!modelMeta.reasoning.efforts.includes(reasoningEffort)) {
        throw new ValidationError(`Model '${modelId}' does not support reasoningEffort '${reasoningEffort}'`);
      }
    }
    const fingerprint = createHash('sha256').update(JSON.stringify([conversationId, input.action, userMessageId, modelId,
      ...(reasoningEffort === undefined ? [] : [reasoningEffort]), ...(selectedSkillIds.length ? [selectedSkillIds] : [])])).digest('hex');
    const admission = await this.repository.admit({ ownerId, conversationId, userMessageId, action: input.action, modelId, reasoningEffort, key: validatedKey, fingerprint });
    return { ...admission, selectedSkillIds };
  }

  variants(ownerId: string, conversationId: string, userMessageId: string): Promise<ChatTurnVariants> {
    return this.repository.variants(ownerId, conversationId.toLowerCase(), userMessageId.toLowerCase());
  }

  async cancel(ownerId: string, conversationId: string, generationId: string, key: string | undefined): Promise<Cancellation> {
    // Ownership is checked before key binding or any process-local signal.
    await this.repository.get(ownerId, conversationId, generationId);
    const result = await this.repository.requestCancel(ownerId, conversationId, generationId, validateIdempotencyKey(key));
    if (!result.accepted) return result;
    const entry = this.active.get(generationId);
    if (entry?.ownerId === ownerId) {
      // requestCancel has committed. Abort is an optimization; DB intent fences completion.
      entry.controller.abort(new RuntimeFailure('STOPPED'));
      return result; // 202 reports durable intent; the owning run finalizes its full buffer.
    }
    // Pending or another worker: finalize checkpointed text. Remote provider abort is not instant.
    const generation = await this.repository.finalize(ownerId, result.generation, result.generation.partialContent, 'interrupted', 'INTERRUPTED');
    return { ...result, generation };
  }

  async run(ownerId: string, generation: ChatGeneration, sink: EventSink, signal: AbortSignal, selectedSkillIds: string[] = [], credentialMode?: ChatCredentialMode): Promise<void> {
    const controller = new AbortController();
    const entry: ActiveGeneration = { ownerId, controller };
    const registered = this.active.size < MAX_ACTIVE_GENERATIONS && !this.active.has(generation.id);
    if (registered) this.active.set(generation.id, entry);
    const onAbort = (): void => controller.abort(new RuntimeFailure('INTERRUPTED'));
    signal.addEventListener('abort', onAbort, { once: true });
    if (signal.aborted) onAbort();
    const totalTimer = setTimeout(() => controller.abort(new RuntimeFailure('GENERATION_TIMEOUT')), this.options.totalTimeoutMs ?? 90000);
    const identity = { messageId: generation.id, generationId: generation.id };
    let text = '';
    let committed = false;
    let deliveryFailed = false;
    let iterator: AsyncIterator<LLMStreamEvent> | undefined;
    let usage: LLMUsage | undefined;
    const send: EventSink = async (event) => {
      try {
        // Diagnostics after a provider timeout may still be delivered to a connected client.
        await bounded(sink(event), signal, this.options.writeTimeoutMs ?? 5000);
      } catch (error) {
        deliveryFailed = true;
        controller.abort(new RuntimeFailure('INTERRUPTED'));
        throw error;
      }
    };
    try {
      controller.signal.throwIfAborted();
      await send({ event: 'message.started', data: { ...identity, conversationId: generation.conversationId } });
      if (!registered) throw new RuntimeFailure('RUNTIME_CAPACITY');
      await this.repository.start(ownerId, generation.id);
      const context = await this.repository.context(ownerId, generation);
      controller.signal.throwIfAborted();
      let messages = context;
      if (this.options.composeInstructions) {
        const instructions = await bounded(this.options.composeInstructions(ownerId, selectedSkillIds, context.at(-1)?.content ?? ''),
          controller.signal, this.options.idleTimeoutMs ?? 15000);
        if (instructions.content) {
          await this.repository.recordInstructionManifest(ownerId, generation.id, instructions.manifest);
          messages = [{ role: 'system', content: instructions.content }, ...context];
        }
      } else if (selectedSkillIds.length) {
        throw new RuntimeFailure('CHAT_SKILLS_UNAVAILABLE');
      }
      const beforeProvider = await this.repository.get(ownerId, generation.conversationId, generation.id);
      if (beforeProvider.cancelRequestedAt) throw new RuntimeFailure('STOPPED');
      if (beforeProvider.status !== 'streaming') throw new RuntimeFailure('INTERRUPTED');
      controller.signal.throwIfAborted();
      if (!this.engine) throw new RuntimeFailure('SERVICE_UNAVAILABLE');
      const request = { modelAlias: generation.modelId, messages, maxOutputTokens: this.options.maxOutputTokens ?? 2048,
        requestId: generation.id, caller: 'chat' as const, signal: controller.signal, reasoningEffort: generation.reasoningEffort };
      if (this.engine.prepareStream) {
        const resolve = this.options.resolveCredential;
        const record = this.options.recordProviderAttempt;
        const prepared = this.engine.prepareStream(request, resolve ? () => resolve(ownerId, credentialMode) : undefined,
          record ? {
            beforeAttempt: (maxOutputTokens) => record(ownerId, generation.id, credentialMode, maxOutputTokens),
            observeUsage: (observed) => { if (observed.source === 'provider') usage = observed; },
          } : undefined);
        await this.repository.recordResolvedModel(ownerId, generation.id, prepared.identity);
        controller.signal.throwIfAborted();
        iterator = prepared.stream[Symbol.asyncIterator]();
      } else {
        iterator = this.engine.streamText(request)[Symbol.asyncIterator](); // Explicit stream-only test doubles.
      }
      let lastCheckpointBytes = 0;
      let lastCheckpointAt = Date.now();
      while (true) {
        const next = await bounded(iterator.next(), controller.signal, this.options.idleTimeoutMs ?? 15000);
        controller.signal.throwIfAborted();
        if (next.done) throw new RuntimeFailure('UPSTREAM_ERROR');
        // Observe another worker's durable Stop before accepting further provider output.
        const current = await this.repository.get(ownerId, generation.conversationId, generation.id);
        if (current.cancelRequestedAt) throw new RuntimeFailure('STOPPED');
        if (current.status !== 'streaming') throw new RuntimeFailure('INTERRUPTED');
        controller.signal.throwIfAborted();
        const event = next.value;
        if (event.type === 'text.delta') {
          if (typeof event.text !== 'string') throw new RuntimeFailure('UPSTREAM_ERROR');
          const bytes = Buffer.byteLength(text) + Buffer.byteLength(event.text);
          if (bytes > MAX_OUTPUT_BYTES) throw new RuntimeFailure('OUTPUT_LIMIT');
          text += event.text;
          if (bytes - lastCheckpointBytes >= 4096 || Date.now() - lastCheckpointAt >= 1000) {
            await this.repository.checkpoint(ownerId, generation.id, text);
            lastCheckpointBytes = bytes;
            lastCheckpointAt = Date.now();
          }
          await send({ event: 'message.delta', data: { ...identity, text: event.text } });
        } else if (event.type === 'completed') {
          const reason = event.finishReason === 'stop' || event.finishReason === 'length' ? event.finishReason : 'other';
          // complete() returns only after COMMIT. Delivery errors must never undo this durable result.
          const completed = await this.repository.complete(ownerId, generation, text, reason, usage);
          committed = true;
          await send({ event: 'message.completed', data: { ...identity, createdAt: completed.finishedAt, finishReason: completed.finishReason } });
          return;
        } else if (event.type === 'usage') {
          if (event.source === 'provider') usage = event;
        } else {
          throw new RuntimeFailure('UPSTREAM_ERROR');
        }
      }
    } catch (error) {
      controller.abort(error);
      if (committed) return;
      const interrupted = signal.aborted || deliveryFailed;
      const code = interrupted ? 'INTERRUPTED' : generationErrorCode(error);
      // A persistent DB outage can prevent failure persistence; GET remains authoritative.
      // Never replace a committed terminal state, including an ambiguous COMMIT response.
      let persisted: ChatGeneration | undefined;
      try { persisted = await this.repository.finalize(ownerId, generation, text, interrupted ? 'interrupted' : 'failed', code, usage); } catch { /* no fabricated success */ }
      if (persisted?.status === 'stopped') {
        if (!interrupted) {
          try { await send({ event: 'message.stopped', data: { ...identity, finishReason: 'cancelled' } }); } catch { /* reconcile through GET */ }
        }
        return;
      }
      if (persisted?.status === 'completed') return;
      const stopRequested = (error instanceof RuntimeFailure && error.code === 'STOPPED') ||
        (controller.signal.reason instanceof RuntimeFailure && controller.signal.reason.code === 'STOPPED');
      if (!persisted && stopRequested) return;
      if (!interrupted) {
        const safeError = { code, message: SAFE_GENERATION_ERROR };
        try {
          await send({ event: 'stream.error', data: { ...identity, error: safeError } });
          await send({ event: 'message.failed', data: { ...identity, error: safeError } });
        } catch { /* disconnected: reconcile through GET */ }
      }
    } finally {
      clearTimeout(totalTimer);
      signal.removeEventListener('abort', onAbort);
      if (this.active.get(generation.id) === entry) this.active.delete(generation.id);
      controller.abort();
      // Do not await teardown of an uncooperative provider. Late iterator results have no writer.
      try { void iterator?.return?.().catch(() => {}); } catch { /* adapter teardown */ }
    }
  }
}

function generationErrorCode(error: unknown): string {
  if (error instanceof RuntimeFailure || error instanceof BYOKCredentialInvalidError || error instanceof BYOKProviderError ||
    error instanceof ChatCredentialUnavailableError || error instanceof DemoProviderBudgetExhaustedError ||
    error instanceof DemoProviderBudgetUnavailableError || error instanceof ProviderFailureError || error instanceof ProviderRateLimitError ||
    error instanceof ProviderTimeoutError || error instanceof ProviderUnavailableError) return error.code;
  if (error instanceof SkillError) {
    if (['SKILL_CONFLICT', 'SKILL_OVERSIZED', 'SKILL_BUDGET_EXCEEDED'].includes(error.code)) return 'CHAT_SKILLS_INVALID';
    return 'CHAT_SKILLS_UNAVAILABLE';
  }
  return 'GENERATION_FAILED';
}

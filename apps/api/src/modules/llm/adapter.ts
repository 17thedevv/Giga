/**
 * Shared LLM Engine v0.1 — Provider Adapter Interface
 *
 * Provider adapters encapsulate integration with specific LLM providers
 * (e.g. OpenAI, Anthropic, FakeProvider). They operate on resolved requests
 * and return normalized events or results.
 */

import type {
  Capability,
  EmbeddingRequest,
  EmbeddingResult,
  LLMStreamEvent,
  LLMUsage,
  ModelReasoningConfig,
  ModelResult,
  ResolvedLLMRequest,
  ToolSchema,
} from './types.js';
import type { ProviderCredential } from './provider-credential.js';

export interface StreamAccounting {
  readonly beforeAttempt: (maxOutputTokens: number) => Promise<void>;
  readonly observeUsage: (usage: LLMUsage) => void;
}

export interface ProviderAdapter {
  readonly providerId: string;
  readonly capabilities: ReadonlySet<Capability>;

  /**
   * Reports reasoning capabilities for a specific model ID under this provider.
   * Models with no controllable reasoning advertise supported: false.
   */
  getReasoningCapabilities?(modelId: string): ModelReasoningConfig | undefined;

  /**
   * Streams text generation tokens and usage events.
   *
   * Must yield exactly one terminal event { type: 'completed', finishReason: ... }
   * when generation completes cleanly. If the stream terminates without emitting
   * a completed event, the engine classifies it as a premature truncation failure.
   */
  streamText(req: ResolvedLLMRequest, credential?: ProviderCredential, accounting?: StreamAccounting): AsyncIterable<LLMStreamEvent>;

  /**
   * Generates a single complete text completion.
   */
  generateText(req: ResolvedLLMRequest, credential?: ProviderCredential, accounting?: StreamAccounting): Promise<ModelResult>;

  /**
   * Generates structured output conforming to a schema (future milestone).
   */
  generateStructured?<T>(req: ResolvedLLMRequest, schema: unknown): Promise<T>;

  /**
   * Generates embeddings for input texts (future milestone).
   */
  embedTexts?(req: EmbeddingRequest): Promise<EmbeddingResult>;

  /**
   * Streams generation with tool-calling proposals (future milestone).
   */
  streamWithTools?(req: ResolvedLLMRequest, tools: readonly ToolSchema[]): AsyncIterable<LLMStreamEvent>;
}

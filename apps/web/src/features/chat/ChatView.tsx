import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from '../../app/router.js';
import { useApiMode } from '../../app/context/ApiModeContext.js';
import type { Conversation, Message, ModelMetadata, ReasoningEffort, ChatTurnVariants, ChatGeneration, ChatStreamEvent, SkillListItem } from '../../lib/api/types.js';
import { realApiClient, ApiException } from '../../lib/api/client.js';
import { mockDataAdapter } from '../../lib/api/mock-adapter.js';
import { ConversationSidebar } from './ConversationSidebar.js';
import { MessageBubble } from './MessageBubble.js';
import { Composer } from './Composer.js';
import { Alert } from '../../components/Alert.js';
import { Button } from '../../components/Button.js';
import { GigaLogo } from '../../components/GigaLogo.js';
import {
  normalizeModelMetadata,
  getEffectiveReasoningEffort,
} from './model-capabilities.js';
import { sanitizeStreamingText } from '../../lib/security/untrusted-content.js';

const MAX_POLL_ATTEMPTS = 5;
const POLL_INTERVAL_MS = 150;
const STOP_FALLBACK_TIMEOUT_MS = 600;
const MAX_SELECTED_SKILLS = 3;

export function describeChatError(error: unknown): string {
  if (error instanceof ApiException) {
    switch (error.code) {
      case 'CHAT_USER_QUOTA_EXHAUSTED':
        return 'Your daily Giga Platform Key quota has been reached. Wait until UTC midnight reset or switch to your Personal Gemini API Key in Settings.';
      case 'CHAT_PLATFORM_QUOTA_EXHAUSTED':
        return 'The shared daily Giga Platform Key quota has been reached. Try again after UTC midnight reset or use your Personal Gemini API Key in Settings.';
      case 'CHAT_CONCURRENCY_LIMIT':
      case 'RUNTIME_CAPACITY':
        return 'Chat is at its concurrent generation limit. Wait for another response to finish and try again.';
      case 'DEMO_PROVIDER_BUDGET_EXHAUSTED':
        return 'The shared Giga Platform demo budget has been exhausted. Personal Gemini API Keys (BYOK) are unaffected and can be configured in Settings.';
      case 'DEMO_PROVIDER_BUDGET_UNAVAILABLE':
        return 'The Giga Platform demo budget is currently unavailable or paused. Try again later or use your Personal Gemini API Key in Settings.';
      case 'PROVIDER_FAILURE':
        return 'The AI provider returned an invalid or rejected response. You can retry this turn or check your provider settings.';
      case 'PROVIDER_RATE_LIMIT':
      case 'BYOK_PROVIDER_ERROR':
        return 'The AI provider is rate limiting this request. Wait a little and try again, or choose a different credential in Settings.';
      case 'BYOK_CREDENTIAL_INVALID':
        return 'The selected provider credential was rejected. Update it in Settings before trying again.';
      case 'CHAT_CREDENTIAL_UNAVAILABLE':
        return 'No usable Chat credential is configured. Add a provider credential or switch to a configured platform credential in Settings.';
      case 'PROVIDER_TIMEOUT':
      case 'UPSTREAM_TIMEOUT':
      case 'GENERATION_TIMEOUT':
        return 'The AI provider took too long to respond. You can retry this turn.';
      case 'PROVIDER_UNAVAILABLE':
      case 'SERVICE_UNAVAILABLE':
        return 'Chat is temporarily unavailable. Check your connection and try again shortly.';
      case 'RATE_LIMITED':
        return 'You have sent requests too quickly. Wait briefly before trying again.';
      case 'CHAT_SKILLS_INVALID':
        return 'The selected Chat skills conflict or exceed the instruction limit. Remove one skill and retry.';
      case 'CHAT_SKILLS_UNAVAILABLE':
        return 'One of the selected Chat skills is no longer available. Refresh Skills and try again.';
      case 'OUTPUT_LIMIT':
        return 'The response exceeded the configured output limit. Ask for a shorter answer and retry.';
      case 'UNAUTHORIZED':
      case 'SESSION_EXPIRED':
        return 'Your session expired. Sign in again to continue.';
      default:
        return error.status >= 500
          ? 'Chat could not reach the service. Check your connection and try again.'
          : error.message;
    }
  }
  if (error instanceof TypeError) return 'The network request failed. Check your connection and try again.';
  if (error instanceof Error) return error.message;
  return 'Chat could not complete this request. Please try again.';
}

const isTerminalStatus = (status: string): boolean => {
  return (
    status === 'completed' ||
    status === 'stopped' ||
    status === 'failed' ||
    status === 'interrupted'
  );
};

export const ChatView: React.FC = () => {
  const { params, navigate } = useRouter();
  const { mode } = useApiMode();
  const conversationId = params.conversationId;

  const conversationIdRef = useRef<string | undefined>(conversationId);
  conversationIdRef.current = conversationId;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [nextConversationCursor, setNextConversationCursor] = useState<string | null>(null);
  const [isLoadingMoreConversations, setIsLoadingMoreConversations] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [models, setModels] = useState<ModelMetadata[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(true);
  const [modelLoadFailed, setModelLoadFailed] = useState(false);
  const [chatSkills, setChatSkills] = useState<SkillListItem[]>([]);
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const [skillsLoadFailed, setSkillsLoadFailed] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [selectedReasoningEffort, setSelectedReasoningEffort] = useState<ReasoningEffort | undefined>(
    undefined
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [turn, setTurn] = useState<ChatTurnVariants | null>(null);
  const [canStop, setCanStop] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [isActionLocked, setIsActionLocked] = useState(false);
  const [historyLoadError, setHistoryLoadError] = useState(false);
  const actionLockRef = useRef(false);
  const operationRef = useRef(0);
  const modeRef = useRef(mode);
  const routeModeRef = useRef(mode);
  modeRef.current = mode;

  const setActionLock = useCallback((locked: boolean) => {
    actionLockRef.current = locked;
    setIsActionLocked(locked);
  }, []);
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const accumulatedTextRef = useRef('');
  const activeGenerationIdRef = useRef<string | null>(null);
  const activeGenerationConversationIdRef = useRef<string | null>(null);
  const isStoppingRef = useRef(false);
  const createdConversationIdRef = useRef<string | null>(null);
  const stopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageLoadRequestIdRef = useRef(0);
  const conversationsLoadRequestIdRef = useRef(0);
  const modelsLoadRequestIdRef = useRef(0);
  const skillsLoadRequestIdRef = useRef(0);

  // Auto-scroll helper
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (messages.length || streamingText) scrollToBottom();
  }, [messages, streamingText]);

  // Cleanup abort controller on component unmount
  useEffect(() => {
    return () => {
      if (stopTimeoutRef.current) {
        clearTimeout(stopTimeoutRef.current);
      }
      operationRef.current++;
      // Pending history loads must not navigate after Chat has been left (for
      // example, while Settings is recovering an expired session).
      conversationsLoadRequestIdRef.current++;
      messageLoadRequestIdRef.current++;
      modelsLoadRequestIdRef.current++;
      skillsLoadRequestIdRef.current++;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // When API mode switches, abort ongoing stream and reset state
  useEffect(() => {
    if (stopTimeoutRef.current) {
      clearTimeout(stopTimeoutRef.current);
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsStreaming(false);
    setStreamingText('');
    accumulatedTextRef.current = '';
    activeGenerationIdRef.current = null;
    activeGenerationConversationIdRef.current = null;
    isStoppingRef.current = false;
    setActionLock(false);
    setHistoryLoadError(false);
    setErrorBanner(null);
    setModels([]);
    setSelectedModelId('');
    setSelectedReasoningEffort(undefined);
  }, [mode, setActionLock]);

  // Load conversations list
  const loadConversations = useCallback(async () => {
    const reqId = ++conversationsLoadRequestIdRef.current;
    setIsLoading(true);
    setErrorBanner(null);
    try {
      if (mode === 'real') {
        const res = await realApiClient.listConversations();
        if (conversationsLoadRequestIdRef.current !== reqId) return;
        setConversations(res.items);
        setNextConversationCursor(res.nextCursor);
        if (
          !conversationIdRef.current &&
          !createdConversationIdRef.current &&
          !actionLockRef.current &&
          res.items.length > 0
        ) {
          navigate(`/chat/${res.items[0].id}`);
        }
      } else {
        const res = await mockDataAdapter.listConversations();
        if (conversationsLoadRequestIdRef.current !== reqId) return;
        setConversations(res.items);
        setNextConversationCursor(res.nextCursor);
        if (
          !conversationIdRef.current &&
          !createdConversationIdRef.current &&
          !actionLockRef.current &&
          res.items.length > 0
        ) {
          navigate(`/chat/${res.items[0].id}`);
        }
      }
    } catch (err: unknown) {
      if (conversationsLoadRequestIdRef.current !== reqId) return;
      setErrorBanner(`Could not load conversations. ${describeChatError(err)}`);
      setConversations([]);
      setNextConversationCursor(null);
    } finally {
      if (conversationsLoadRequestIdRef.current === reqId) {
        setIsLoading(false);
      }
    }
  }, [mode, conversationId, navigate]);

  const loadMoreConversations = useCallback(async () => {
    if (!nextConversationCursor || isLoadingMoreConversations) return;
    const requestId = conversationsLoadRequestIdRef.current;
    setIsLoadingMoreConversations(true);
    try {
      const res = mode === 'real'
        ? await realApiClient.listConversations({ cursor: nextConversationCursor })
        : await mockDataAdapter.listConversations({ cursor: nextConversationCursor });
      if (conversationsLoadRequestIdRef.current !== requestId) return;
      setConversations((previous) => {
        const known = new Set(previous.map((item) => item.id));
        return [...previous, ...res.items.filter((item) => !known.has(item.id))];
      });
      setNextConversationCursor(res.nextCursor);
    } catch (err) {
      setErrorBanner(describeChatError(err));
    } finally {
      setIsLoadingMoreConversations(false);
    }
  }, [mode, nextConversationCursor, isLoadingMoreConversations]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Load available models and their capabilities
  const loadModels = useCallback(async () => {
    const reqId = ++modelsLoadRequestIdRef.current;
    setIsLoadingModels(true);
    setModelLoadFailed(false);
    try {
      const res =
        mode === 'real'
          ? await realApiClient.listModels()
          : await mockDataAdapter.listModels();
      if (modelsLoadRequestIdRef.current !== reqId) return;
      const normalized = (res.models || []).map(normalizeModelMetadata)
        .filter((model) => model.id && model.capabilities.includes('streaming'));
      setModels(normalized);
      if (normalized.length > 0) {
        setSelectedModelId((prev) => {
          if (prev && normalized.some((m) => m.id === prev)) return prev;
          if (typeof window !== 'undefined' && window.location) {
            const urlModel = new URLSearchParams(window.location.search).get('model');
            if (urlModel && normalized.some((m) => m.id === urlModel)) return urlModel;
          }
          return normalized[0].id;
        });

        if (typeof window !== 'undefined' && window.location) {
          const urlEffort = new URLSearchParams(window.location.search).get('effort');
          if (urlEffort === 'low' || urlEffort === 'medium' || urlEffort === 'high') {
            setSelectedReasoningEffort(urlEffort);
          }
        }
      } else {
        setModels([]);
        setSelectedModelId('');
        setSelectedReasoningEffort(undefined);
      }
    } catch {
      if (modelsLoadRequestIdRef.current !== reqId) return;
      setModels([]);
      setSelectedModelId('');
      setSelectedReasoningEffort(undefined);
      setModelLoadFailed(true);
    } finally {
      if (modelsLoadRequestIdRef.current === reqId) setIsLoadingModels(false);
    }
  }, [mode]);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  const loadChatSkills = useCallback(async () => {
    const requestId = ++skillsLoadRequestIdRef.current;
    try {
      const result = mode === 'real'
        ? await realApiClient.listSkills({ scope: 'installed', limit: 100 })
        : await mockDataAdapter.listSkills({ scope: 'installed', limit: 100 });
      if (skillsLoadRequestIdRef.current !== requestId) return;
      const usable = result.items.filter((skill) => skill.installed && skill.enabled && skill.supportedProducts.includes('chat'));
      setChatSkills(usable);
      setSelectedSkillIds((selected) => selected.filter((id) => usable.some((skill) => skill.id === id)));
      setSkillsLoadFailed(false);
    } catch {
      if (skillsLoadRequestIdRef.current !== requestId) return;
      setChatSkills([]);
      setSelectedSkillIds([]);
      setSkillsLoadFailed(true);
    }
  }, [mode]);

  useEffect(() => {
    setSelectedSkillIds([]);
    loadChatSkills();
    return () => { skillsLoadRequestIdRef.current++; };
  }, [loadChatSkills]);

  // Model selection handler that enforces capability fencing:
  // When switching models, existing reasoning selection MUST be cleared if not supported by the new model.
  const handleSelectModel = useCallback(
    (modelId: string) => {
      setSelectedModelId(modelId);
      const targetModel = models.find((m) => m.id === modelId);
      if (
        !targetModel ||
        !targetModel.reasoning?.supported ||
        !selectedReasoningEffort ||
        !targetModel.reasoning.efforts.includes(selectedReasoningEffort)
      ) {
        setSelectedReasoningEffort(undefined);
      }
    },
    [models, selectedReasoningEffort]
  );

  // Synchronize reasoning selection if models list changes
  useEffect(() => {
    if (selectedReasoningEffort) {
      const activeModel = models.find((m) => m.id === selectedModelId);
      if (
        !activeModel ||
        !activeModel.reasoning?.supported ||
        !activeModel.reasoning.efforts.includes(selectedReasoningEffort)
      ) {
        setSelectedReasoningEffort(undefined);
      }
    }
  }, [models, selectedModelId, selectedReasoningEffort]);

  const api = mode === 'real' ? realApiClient : mockDataAdapter;
  const current = (id: string, op: number, sourceMode = mode) =>
    operationRef.current === op && modeRef.current === sourceMode &&
    (conversationIdRef.current === id || createdConversationIdRef.current === id);

  const release = () => {
    setActionLock(false);
    setCanStop(false);
    activeGenerationIdRef.current = null;
    activeGenerationConversationIdRef.current = null;
    isStoppingRef.current = false;
    setIsStopping(false);
    setIsStreaming(false);
    setStreamingText('');
    accumulatedTextRef.current = '';
    if (stopTimeoutRef.current) clearTimeout(stopTimeoutRef.current);
  };

  const inspectTurn = async (id: string, history: Message[], op: number) => {
    const user = [...history].reverse().find(m => m.role === 'user');
    if (!user) { if (current(id, op)) setTurn(null); return; }
    const variants = await api.getTurnVariants(id, user.id);
    if (!current(id, op)) return;
    setTurn(variants.items.length ? variants : null);
    const latest = variants.items.at(-1);
    if (latest && !isTerminalStatus(latest.status)) {
      activeGenerationIdRef.current = latest.id;
      activeGenerationConversationIdRef.current = id;
      setCanStop(true);
      setActionLock(true);
      setIsStreaming(true);
      void reconcileAuthoritativeGeneration(id, latest.id);
    }
  };

  // Only terminal server state releases the action lock after an uncertain stream.
  const reconcileAuthoritativeGeneration = async (
    id: string, generationId: string, fallback?: string, localPartial?: string,
    attempt = 0, op = operationRef.current, snapshot?: ChatGeneration
  ): Promise<boolean> => {
    if (
      !current(id, op) ||
      activeGenerationIdRef.current !== generationId ||
      (activeGenerationConversationIdRef.current && activeGenerationConversationIdRef.current !== id)
    ) {
      return false;
    }
    try {
      const generation = snapshot || (await api.getGeneration(id, generationId)).generation;
      if (!current(id, op) || activeGenerationIdRef.current !== generationId) return false;
      if (!isTerminalStatus(generation.status)) {
        setCanStop(true);
        if (generation.partialContent) setStreamingText(sanitizeStreamingText(generation.partialContent, true));
        if (attempt < MAX_POLL_ATTEMPTS) {
          await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
          return reconcileAuthoritativeGeneration(id, generationId, fallback, localPartial, attempt + 1, op);
        }
        setErrorBanner('Generation cancellation is taking longer than expected. Generation remains ' + generation.status + ' on server.');
        isStoppingRef.current = false;
        setIsStopping(false);
        return false;
      }
      const history = await api.getConversation(id);
      const user = [...history.messages].reverse().find(m => m.role === 'user');
      const variants = user ? await api.getTurnVariants(id, user.id) : null;
      if (!current(id, op) || activeGenerationIdRef.current !== generationId) return false;
      // Flat history contains the server-selected completed answer only.
      let next = history.messages;
      if (generation.status === 'completed' && !next.some(m => m.id === generation.assistantMessageId)) {
        next = [...next, { id: generation.assistantMessageId || generation.id, conversationId: id,
          role: 'assistant', content: sanitizeStreamingText(generation.partialContent, true), createdAt: generation.finishedAt || generation.createdAt, status: 'completed' }];
      }
      if (generation.status !== 'completed' && !(variants?.selectedGenerationId)) {
        const partial = sanitizeStreamingText(generation.partialContent || localPartial || '', true);
        if (partial) next = [...next, {
          id: 'partial_' + generation.id, conversationId: id, role: 'assistant',
          content: partial, createdAt: generation.finishedAt || generation.createdAt,
          status: generation.status === 'stopped' ? 'stopped' : 'failed',
        }];
      }
      setMessages(next);
      setTurn(variants?.items.length ? variants : null);
      setErrorBanner(generation.status === 'failed' || generation.status === 'interrupted'
        ? generation.error?.message || fallback || 'Generation failed' : null);
      release();
      return true;
    } catch (err) {
      if (!current(id, op) || activeGenerationIdRef.current !== generationId) return false;
      if (attempt < MAX_POLL_ATTEMPTS) {
        await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
        return reconcileAuthoritativeGeneration(id, generationId, fallback, localPartial, attempt + 1, op);
      }
      isStoppingRef.current = false;
      setIsStopping(false);
      setErrorBanner('Unable to verify generation ' + generationId + ' status: ' +
        describeChatError(err) + '. Generation remains active on server; you can retry status check or stop.');
      return false;
    }
  };

  useEffect(() => {
    const modeChanged = routeModeRef.current !== mode;
    routeModeRef.current = mode;
    if (!modeChanged && createdConversationIdRef.current === conversationId) return;
    operationRef.current++;
    abortControllerRef.current?.abort();
    createdConversationIdRef.current = null;
    release();
    setMessages([]);
    setTurn(null);
    setErrorBanner(null);
    setHistoryLoadError(false);
  }, [conversationId, mode]);

  // Load specific conversation messages
  const loadMessages = useCallback(
    async (id: string) => {
      const requestId = ++messageLoadRequestIdRef.current;
      setIsMessagesLoading(true);
      setHistoryLoadError(false);
      try {
        const res =
          mode === 'real'
            ? await realApiClient.getConversation(id)
            : await mockDataAdapter.getConversation(id);

        if (
          conversationIdRef.current !== id ||
          messageLoadRequestIdRef.current !== requestId
        ) {
          return;
        }
        setMessages(res.messages);
        setHistoryLoadError(false);
        setErrorBanner(null);
        await inspectTurn(id, res.messages, operationRef.current);
        if (conversationIdRef.current === id && !activeGenerationIdRef.current) {
          setActionLock(false);
        }
      } catch (err: unknown) {
        if (
          conversationIdRef.current !== id ||
          messageLoadRequestIdRef.current !== requestId
        ) {
          return;
        }
        setErrorBanner(`Could not load conversation history. ${describeChatError(err)}`);
        setHistoryLoadError(true);
        setActionLock(true);
      } finally {
        if (messageLoadRequestIdRef.current === requestId) {
          setIsMessagesLoading(false);
        }
      }
    },
    [mode, setActionLock]
  );

  useEffect(() => {
    if (conversationId) {
      if (createdConversationIdRef.current !== conversationId) {
        loadMessages(conversationId);
      }
    } else {
      messageLoadRequestIdRef.current++;
      createdConversationIdRef.current = null;
      setMessages([]);
    }
  }, [conversationId, loadMessages]);

  const handleCreateConversation = async () => {
    try {
      if (mode === 'real') {
        const res = await realApiClient.createConversation();
        setConversations((prev) => [res.conversation, ...prev]);
        navigate(`/chat/${res.conversation.id}`);
      } else {
        const res = await mockDataAdapter.createConversation('New Architecture Discussion');
        setConversations((prev) => [res.conversation, ...prev]);
        navigate(`/chat/${res.conversation.id}`);
      }
    } catch (err: unknown) {
      setErrorBanner(`Could not create the conversation. ${describeChatError(err)}`);
    }
  };

  const handleRenameConversation = async (id: string, title: string) => {
    try {
      const result = mode === 'real'
        ? await realApiClient.renameConversation(id, title)
        : await mockDataAdapter.renameConversation(id, title);
      setConversations((previous) => previous.map((item) => item.id === id ? result.conversation : item));
    } catch (err) {
      throw new Error(`Could not rename the conversation. ${describeChatError(err)}`);
    }
  };

  const handleToggleSkill = (skillId: string) => {
    if (selectedSkillIds.includes(skillId)) {
      setSelectedSkillIds(selectedSkillIds.filter((id) => id !== skillId));
      setErrorBanner(null);
    } else if (selectedSkillIds.length >= MAX_SELECTED_SKILLS) {
      setErrorBanner('Choose up to three Chat skills for each request.');
    } else {
      setSelectedSkillIds([...selectedSkillIds, skillId]);
      setErrorBanner(null);
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      if (mode === 'real') {
        await realApiClient.deleteConversation(id);
      } else {
        await mockDataAdapter.deleteConversation(id);
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (conversationIdRef.current === id) {
        navigate('/chat');
      }
    } catch (err: unknown) {
      setErrorBanner(`Could not delete the conversation. ${describeChatError(err)}`);
    }
  };

  const runGeneration = async (content?: string, action?: 'retry' | 'regenerate') => {
    if (actionLockRef.current || isMessagesLoading || historyLoadError) return;
    if (isLoadingModels || modelLoadFailed || !models.some((model) => model.id === selectedModelId)) {
      setErrorBanner('Chat has no available streaming model. Check the model service and try loading models again.');
      return;
    }
    setActionLock(true); // Synchronous: protects clicks before React renders.
    const op = ++operationRef.current;
    let id = conversationIdRef.current;
    setIsStreaming(true);
    setErrorBanner(null);
    setStreamingText('');
    accumulatedTextRef.current = '';
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let terminal = false;
    let terminalWork: Promise<unknown> | undefined;
    try {
      if (!id) {
        const res = await api.createConversation(content?.trim().slice(0, 32));
        if (op !== operationRef.current || modeRef.current !== mode) return;
        id = res.conversation.id;
        createdConversationIdRef.current = id;
        setConversations(prev => [res.conversation, ...prev]);
        navigate('/chat/' + id);
      }
      const target = id;
      const originalUser = [...messages].reverse().find(m => m.role === 'user');
      if (content !== undefined) {
        setTurn(null);
        setMessages(prev => [...prev, {
          id: 'opt_' + crypto.randomUUID(), conversationId: target, role: 'user', content,
          createdAt: new Date().toISOString(), isOptimistic: true,
        }]);
      }
      const model = models.find(m => m.id === selectedModelId);
      const options = {
        signal: controller.signal, idempotencyKey: crypto.randomUUID(),
        modelId: model?.id, reasoningEffort: getEffectiveReasoningEffort(model, selectedReasoningEffort),
        skillIds: [...selectedSkillIds],
      };
      const onEvent = (event: ChatStreamEvent) => {
        if (!current(target, op) || terminal) return;
        if (event.event === 'message.started') {
          if (event.data.conversationId !== target) return;
          activeGenerationIdRef.current = event.data.generationId;
          activeGenerationConversationIdRef.current = target;
          setCanStop(true);
        } else if (event.data.generationId !== activeGenerationIdRef.current) return;
        if (event.event === 'message.delta') {
          accumulatedTextRef.current += event.data.text;
          setStreamingText(sanitizeStreamingText(accumulatedTextRef.current));
        } else if (event.event === 'stream.error') {
          // Diagnostic; message.failed is the terminal event.
          setErrorBanner(describeChatError(new ApiException(500, event.data.error.code, event.data.error.message)));
        } else if (event.event === 'message.completed') {
          terminal = true;
          const text = sanitizeStreamingText(accumulatedTextRef.current, true);
          setStreamingText(text);
          if (action && originalUser) {
            setTurn(prev => prev ? {
              ...prev, selectedGenerationId: event.data.generationId,
              items: [...prev.items.filter(item => item.id !== event.data.generationId), {
                id: event.data.generationId, assistantMessageId: event.data.messageId,
                action, modelId: model?.id || 'giga-chat-default', status: 'completed', content: text,
                createdAt: event.data.createdAt || new Date().toISOString(),
              }],
            } : prev);
          }
          // A completed SSE follows the durable commit. Keep old variants in turn metadata.
          setMessages(prev => {
            const userIndex = prev.map(m => m.role).lastIndexOf('user');
            return [...prev.slice(0, userIndex + 1).map(m => ({ ...m, isOptimistic: false })), {
              id: event.data.messageId, conversationId: target, role: 'assistant', content: text,
              createdAt: event.data.createdAt || new Date().toISOString(), status: 'completed',
            }];
          });
          release();
          terminalWork = (async () => {
            const history = await api.getConversation(target);
            if (!current(target, op)) return;
            const user = [...history.messages].reverse().find(m => m.role === 'user');
            const variants = user ? await api.getTurnVariants(target, user.id) : null;
            if (!current(target, op)) return;
            if (history.messages.some(m => m.id === event.data.messageId)) setMessages(history.messages);
            setTurn(variants?.items.length ? variants : null);
          })().catch(err => {
            if (current(target, op)) setErrorBanner('Answer completed, but history refresh failed. ' + describeChatError(err));
          });
        } else if (event.event === 'message.failed' || event.event === 'message.stopped') {
          terminal = true;
          terminalWork = reconcileAuthoritativeGeneration(target, event.data.generationId,
            event.event === 'message.failed'
              ? describeChatError(new ApiException(500, event.data.error.code, event.data.error.message))
              : undefined,
            sanitizeStreamingText(accumulatedTextRef.current, true));
        }
      };
      if (action && originalUser) {
        await api.streamVariant(target, originalUser.id, action, onEvent, options);
      } else if (content !== undefined) {
        await api.streamMessage(target, content, onEvent, options);
      }
      if (terminalWork) await terminalWork;
      if (!terminal && current(target, op) && actionLockRef.current) {
        if (activeGenerationIdRef.current) {
          await reconcileAuthoritativeGeneration(target, activeGenerationIdRef.current, 'Stream ended before a terminal event', sanitizeStreamingText(accumulatedTextRef.current, true));
        } else {
          throw new Error('Stream ended before generation admission was confirmed');
        }
      }
    } catch (err) {
      // Creation can reject after navigation, mode changes, or a newer admission.
      // A stale operation must never release the current generation's lock/IDs.
      if (op !== operationRef.current || modeRef.current !== mode) return;
      if (!id) {
        if (conversationIdRef.current) return;
        release();
        setErrorBanner(describeChatError(err));
        return;
      }
      if (!current(id, op) || controller.signal.aborted && !actionLockRef.current) return;
      const duplicate = err instanceof ApiException ? err.generation : undefined;
      if (duplicate?.conversationId === id) {
        activeGenerationIdRef.current = duplicate.id;
        activeGenerationConversationIdRef.current = id;
        setCanStop(!isTerminalStatus(duplicate.status));
      }
      if (activeGenerationIdRef.current) {
        await reconcileAuthoritativeGeneration(id, activeGenerationIdRef.current,
          describeChatError(err), sanitizeStreamingText(accumulatedTextRef.current, true));
      } else {
        setErrorBanner(describeChatError(err));
        // Refresh latest-turn variants to discover admission if message.started was lost.
        try {
          const history = await api.getConversation(id);
          if (!current(id, op)) return;
          setMessages(history.messages);
          await inspectTurn(id, history.messages, op);
          if (current(id, op) && !activeGenerationIdRef.current) release();
        } catch {
          if (!current(id, op)) return;
          // Unknown admission: keep actions locked until a successful status refresh.
          setIsStreaming(false);
        }
      }
    }
  };

  const handleSendMessage = (content: string) => runGeneration(content);
  const handleRegenerateMessage = (message: Message) => runGeneration(undefined,
    message.status === 'failed' || message.status === 'stopped' ? 'retry' : 'regenerate');

  const handleStopStreaming = async () => {
    const owningConvId = activeGenerationConversationIdRef.current;
    const currentConvId = conversationIdRef.current || createdConversationIdRef.current;
    const genId = activeGenerationIdRef.current;
    if (!owningConvId || !genId || isStoppingRef.current) return;
    if (currentConvId !== owningConvId) return;
    const op = operationRef.current;
    isStoppingRef.current = true;
    setIsStopping(true);
    try {
      const result = await api.cancelGeneration(owningConvId, genId);
      if (!current(owningConvId, op) || activeGenerationIdRef.current !== genId) return;
      if (mode === 'mock') abortControllerRef.current?.abort();
      if (isTerminalStatus(result.generation.status)) {
        await reconcileAuthoritativeGeneration(owningConvId, genId, undefined,
          sanitizeStreamingText(accumulatedTextRef.current, true), 0, op, result.generation);
        if (current(owningConvId, op) && !activeGenerationIdRef.current) abortControllerRef.current?.abort();
      } else {
        stopTimeoutRef.current = setTimeout(() => {
          void reconcileAuthoritativeGeneration(owningConvId, genId, undefined,
            sanitizeStreamingText(accumulatedTextRef.current, true));
        }, STOP_FALLBACK_TIMEOUT_MS);
      }
    } catch (err) {
      if (!current(owningConvId, op) || activeGenerationIdRef.current !== genId) return;
      setErrorBanner(describeChatError(err));
      isStoppingRef.current = false;
      setIsStopping(false);
      // A lost cancel response may still mean the intent committed.
      void reconcileAuthoritativeGeneration(owningConvId, genId);
    }
  };

  const latestUserIndex = messages.map(m => m.role).lastIndexOf('user');
  const latestAssistant = messages.slice(latestUserIndex + 1).find(m => m.role === 'assistant');
  const latestAttempt = turn?.items.at(-1);
  const canRetry = latestAttempt && ['failed', 'stopped', 'interrupted'].includes(latestAttempt.status);


  return (
    <div className="g-chat-layout" style={{ display: 'flex', height: '100%', width: '100%' }}>
      {/* Sidebar with discussions list */}
      <ConversationSidebar
        conversations={conversations}
        activeId={conversationId}
        onSelect={(id) => {
          navigate(`/chat/${id}`);
          setShowMobileSidebar(false);
        }}
        onCreate={() => {
          handleCreateConversation();
          setShowMobileSidebar(false);
        }}
        onDelete={handleDeleteConversation}
        onRename={handleRenameConversation}
        isLoading={isLoading}
        isLoadingMore={isLoadingMoreConversations}
        hasMore={Boolean(nextConversationCursor)}
        onLoadMore={() => { void loadMoreConversations(); }}
        isGenerationActive={isActionLocked}
        isOpenOnMobile={showMobileSidebar}
      />

      {/* Main Chat Workspace */}
      <div
        className="g-chat-workspace"
        style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          height: '100%',
          backgroundColor: 'var(--giga-bg, #0B1220)',
          minWidth: 0,
        }}
      >
        <header className="g-chat-heading"><div><span className="g-wordmark">giga</span><span className="g-heading-separator">/</span><span>Chat</span></div><span className="g-heading-note">A little clarity. A lot of possibility.</span></header>
        {/* Mobile Header Bar for discussions toggle (< 768px) */}
        <div
          className="mobile-chat-bar"
          style={{
            padding: '8px 16px',
            borderBottom: '1px solid var(--giga-border, #1E293B)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'var(--giga-surface, #111C2D)',
          }}
        >
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={showMobileSidebar}
            onClick={() => setShowMobileSidebar(!showMobileSidebar)}
          >
            {showMobileSidebar ? '✕ Close Discussions' : '☰ Discussions'}
          </Button>
          <span style={{ fontSize: '12px', color: 'var(--giga-text-secondary, #94A3B8)' }}>
            {models.find((m) => m.id === selectedModelId)?.id || 'GigaChat'}
          </span>
        </div>
        {/* Banner notification for Mock Mode */}
        {mode === 'mock' && (
          <div
            style={{
              padding: '8px 16px',
              backgroundColor: 'rgba(217, 119, 6, 0.12)',
              borderBottom: '1px solid rgba(217, 119, 6, 0.25)',
              fontSize: '12px',
              color: 'var(--giga-warning, #D97706)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>
              <strong>[DEMO / MOCK MODE]:</strong> Chat interactions are powered by local fixtures for UI validation. No real LLM tokens are consumed.
            </span>
          </div>
        )}

        {/* Error Alert Banner */}
        {errorBanner && (
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--giga-border, #1E293B)' }}>
            <Alert
              type="error"
              title={mode === 'real' ? 'Chat API Error' : 'Notice'}
              message={errorBanner}
              action={
                conversationId ? (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {historyLoadError ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setErrorBanner(null);
                          setHistoryLoadError(false);
                          loadMessages(conversationId);
                        }}
                      >
                        Retry Loading History
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (
                              conversationId &&
                              activeGenerationIdRef.current &&
                              (!activeGenerationConversationIdRef.current || activeGenerationConversationIdRef.current === conversationId)
                            ) {
                              reconcileAuthoritativeGeneration(conversationId, activeGenerationIdRef.current);
                            } else if (conversationId) {
                              loadMessages(conversationId);
                            }
                          }}
                        >
                          Retry Status Check
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={
                            isStopping ||
                            !canStop ||
                            (activeGenerationConversationIdRef.current !== null &&
                              activeGenerationConversationIdRef.current !== conversationId)
                          }
                          onClick={handleStopStreaming}
                        >
                          Retry Stop
                        </Button>
                      </>
                    )}
                  </div>
                ) : undefined
              }
              onDismiss={() => setErrorBanner(null)}
            />
          </div>
        )}

        {/* Message Feed */}
        <div className="g-message-feed" style={{ flex: 1, overflowY: 'auto', padding: '24px 20px', display: 'flex', flexDirection: 'column' }}>
          {isMessagesLoading && messages.length === 0 && (
            <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--giga-text-muted, #94A3B8)', fontSize: '13px' }}>
              Loading message history...
            </div>
          )}

          {!isMessagesLoading && messages.length === 0 && historyLoadError && (
            <div
              className="g-empty"
              style={{
                margin: 'auto',
                textAlign: 'center',
                maxWidth: '480px',
                padding: '32px 16px',
              }}
            >
              <h2 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--giga-text, #F8FAFC)', marginBottom: '8px' }}>
                Failed to load conversation history
              </h2>
              <p style={{ fontSize: '13px', lineHeight: 1.6, marginBottom: '20px', color: 'var(--giga-text-secondary, #94A3B8)' }}>
                An error occurred while loading messages for this discussion.
              </p>
              {conversationId && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setErrorBanner(null);
                    setHistoryLoadError(false);
                    loadMessages(conversationId);
                  }}
                >
                  Retry Loading History
                </Button>
              )}
            </div>
          )}

          {!isMessagesLoading && messages.length === 0 && !isStreaming && !historyLoadError && (
            <section className="g-welcome">
              <div className="g-welcome-symbol"><GigaLogo variant="mark" tone="color" width={40} /></div>
              <p className="g-eyebrow">YOUR SPACE TO THINK</p>
              <h1>Where shall we begin?</h1>
              <p className="g-welcome-description">A fresh perspective, a tricky problem, your next big idea.<br />Let's work through it together.</p>
              <div className="g-suggestions">
                {[
                  { label: 'Make something', description: 'Turn an idea into a clear plan', prompt: 'Help me turn a new app idea into a practical step-by-step plan.' },
                  { label: 'Understand more', description: 'Find a simpler explanation', prompt: 'Explain how streaming AI responses work, using a simple everyday analogy.' },
                  { label: 'Work through it', description: 'Untangle a tricky problem', prompt: 'Help me break down a difficult coding problem. Ask me what I am working on first.' },
                ].map(item => <button key={item.label} onClick={() => handleSendMessage(item.prompt)}><span className="g-suggestion-title">{item.label}<span aria-hidden="true">↗</span></span><span>{item.description}</span></button>)}
              </div>
            </section>
          )}

          {messages.map((msg) => {
            const isLatestAssistant = msg.role === 'assistant' && msg.id === latestAssistant?.id;
            return (
              <MessageBubble
                key={msg.id}
                message={msg}
                onRegenerate={isLatestAssistant && !turn && !messages[latestUserIndex]?.id.startsWith('opt_') ? handleRegenerateMessage : undefined}
                canRegenerate={!isStreaming && isLatestAssistant && !isLoadingModels && !modelLoadFailed && Boolean(selectedModelId)}
              />
            );
          })}

          {turn && (
            <div className="g-generation-controls" aria-label="Latest turn controls">
              <span role="status" aria-live="polite">{latestAttempt?.status === 'stopped' ? 'Response stopped by user' : latestAttempt?.status}</span>
              {canRetry && <Button size="sm" variant="outline" title="Retry generation" style={{ minHeight: 44 }} disabled={isStreaming || isMessagesLoading || isLoadingModels || modelLoadFailed || !selectedModelId} onClick={() => runGeneration(undefined, 'retry')}>Retry</Button>}
              {turn.selectedGenerationId && <Button size="sm" variant="outline" title="Regenerate response" style={{ minHeight: 44 }} disabled={isStreaming || isMessagesLoading || isLoadingModels || modelLoadFailed || !selectedModelId} onClick={() => runGeneration(undefined, 'regenerate')}>Regenerate</Button>}
              {turn.items.filter(item => item.status === 'completed').length > 1 && (
                <details><summary>Previous completed answers</summary>
                  {turn.items.filter(item => item.status === 'completed' && item.id !== turn.selectedGenerationId).map(item => (
                    <p key={item.id} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.content}</p>
                  ))}
                </details>
              )}
            </div>
          )}
          {/* Active streaming bubble */}
          {isStreaming && streamingText && (
            <MessageBubble
              message={{
                id: 'streaming_msg',
                conversationId: conversationId || 'active',
                role: 'assistant',
                content: streamingText,
                createdAt: new Date().toISOString(),
              }}
              isStreaming={true}
            />
          )}

          <div ref={messagesEndRef} />
        </div>

        {!isLoadingModels && (modelLoadFailed || models.length === 0) && (
          <div className="g-chat-capability-error">
            <Alert
              type="warning"
              title="Chat is unavailable"
              message={modelLoadFailed
                ? 'The model registry could not be reached. Retry after checking the service connection.'
                : 'No streaming models are currently available. The composer will be enabled when a usable model is configured.'}
              action={<Button size="sm" variant="outline" onClick={() => { void loadModels(); }}>Retry models</Button>}
            />
          </div>
        )}

        {/* Composer */}
        <Composer
          onSend={handleSendMessage}
          onStop={handleStopStreaming}
          isStreaming={isStreaming}
          disabled={isLoadingModels || modelLoadFailed || !models.some((model) => model.id === selectedModelId) || isMessagesLoading || (isActionLocked && !isStreaming) || historyLoadError}
          isStopping={isStopping}
          canStop={canStop}
          models={models}
          selectedModelId={selectedModelId}
          onSelectModel={handleSelectModel}
          reasoningEffort={selectedReasoningEffort}
          onSelectReasoningEffort={setSelectedReasoningEffort}
          skills={chatSkills}
          selectedSkillIds={selectedSkillIds}
          onToggleSkill={handleToggleSkill}
          onManageSkills={() => navigate('/skills')}
          skillsLoadFailed={skillsLoadFailed}
          disabledMessage={isLoadingModels ? 'Loading available models…' : modelLoadFailed ? 'Model registry unavailable' : models.length === 0 ? 'No streaming model available' : historyLoadError ? 'Conversation history unavailable' : isMessagesLoading ? 'Loading conversation…' : 'Chat is temporarily unavailable'}
        />
      </div>
    </div>
  );
};

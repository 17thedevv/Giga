import { ApiException } from '../../lib/api/client.js';
import type { ChatCredentialMode, CredentialStatus } from '../../lib/api/types.js';
import { sanitizeUntrustedText } from '../../lib/security/untrusted-content.js';

/**
 * Mirrors the reviewed candidate ChatUsageResponse contract from Linear 17T-93 (PR #60).
 * Real-mode calls to GET /api/v1/me/chat-usage remain pending until 17T-93 merges to main.
 */
export type PlatformAvailability =
  | 'available'
  | 'not_configured'
  | 'user_quota_exhausted'
  | 'platform_quota_exhausted';

export type UsageCredentialStatus = 'disabled' | 'missing' | CredentialStatus;

export type DemoProviderBudgetAvailability = 'available' | 'exhausted' | 'unavailable';

export interface DemoProviderBudget {
  readonly availability: DemoProviderBudgetAvailability;
  readonly providerCalls: {
    readonly limit: 20;
    readonly used: number | null;
    readonly remaining: number | null;
  };
  readonly outputTokens: {
    readonly limit: 20480;
    readonly reserved: number | null;
    readonly remaining: number | null;
  };
  readonly maxOutputTokensPerAttempt: 1024;
}

export interface ChatUsageResponse {
  readonly selectedMode: ChatCredentialMode;
  readonly credentialStatus: UsageCredentialStatus;
  readonly platform: {
    readonly availability: PlatformAvailability;
    readonly limit: number;
    readonly used: number;
    readonly remaining: number;
  };
  readonly byok: {
    readonly used: number;
  };
  readonly demoProviderBudget?: DemoProviderBudget;
  readonly resetAt: string;
}

export type SettingsErrorCategory =
  | 'session_expired'
  | 'forbidden'
  | 'conflict'
  | 'quota_exceeded'
  | 'concurrency_limit'
  | 'rate_limited'
  | 'service_unavailable'
  | 'invalid_credential'
  | 'generic';

export interface ClassifiedSettingsError {
  readonly category: SettingsErrorCategory;
  readonly severity: 'error' | 'warning' | 'info';
  readonly retryable: boolean;
  readonly requiresReauth: boolean;
  readonly status: number | null;
  readonly code: string | null;
  readonly title: string;
  readonly message: string;
}

const MAX_SAFE_COUNTER = 10_000_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= MAX_SAFE_COUNTER;
}

function isNullableNonNegativeInt(value: unknown): value is number | null {
  return value === null || isNonNegativeInt(value);
}

function isChatCredentialMode(value: unknown): value is ChatCredentialMode {
  return value === 'platform' || value === 'byok';
}

function isUsageCredentialStatus(value: unknown): value is UsageCredentialStatus {
  return (
    value === 'disabled' ||
    value === 'missing' ||
    value === 'unverified' ||
    value === 'valid' ||
    value === 'invalid'
  );
}

function isPlatformAvailability(value: unknown): value is PlatformAvailability {
  return (
    value === 'available' ||
    value === 'not_configured' ||
    value === 'user_quota_exhausted' ||
    value === 'platform_quota_exhausted'
  );
}

function isBudgetAvailability(value: unknown): value is DemoProviderBudgetAvailability {
  return value === 'available' || value === 'exhausted' || value === 'unavailable';
}

function isValidIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 64 && !Number.isNaN(Date.parse(value));
}

function projectDemoProviderBudget(value: unknown): DemoProviderBudget | null {
  if (!isRecord(value)) return null;
  if (!isBudgetAvailability(value.availability)) return null;
  if (!isRecord(value.providerCalls) || !isRecord(value.outputTokens)) return null;
  if (value.providerCalls.limit !== 20 || value.outputTokens.limit !== 20480 || value.maxOutputTokensPerAttempt !== 1024) {
    return null;
  }
  if (
    !isNullableNonNegativeInt(value.providerCalls.used) ||
    !isNullableNonNegativeInt(value.providerCalls.remaining) ||
    !isNullableNonNegativeInt(value.outputTokens.reserved) ||
    !isNullableNonNegativeInt(value.outputTokens.remaining)
  ) {
    return null;
  }
  return {
    availability: value.availability,
    providerCalls: {
      limit: 20,
      used: value.providerCalls.used,
      remaining: value.providerCalls.remaining,
    },
    outputTokens: {
      limit: 20480,
      reserved: value.outputTokens.reserved,
      remaining: value.outputTokens.remaining,
    },
    maxOutputTokensPerAttempt: 1024,
  };
}

/**
 * Strictly validates and projects only allowlisted metadata fields from an untrusted
 * ChatUsageResponse payload. Never retains unknown/private fields or coerces null counters to 0.
 */
export function projectChatUsageResponse(value: unknown): ChatUsageResponse | null {
  if (!isRecord(value)) return null;
  if (!isChatCredentialMode(value.selectedMode) || !isUsageCredentialStatus(value.credentialStatus)) return null;
  if (!isRecord(value.platform) || !isRecord(value.byok)) return null;
  if (
    !isPlatformAvailability(value.platform.availability) ||
    !isNonNegativeInt(value.platform.limit) ||
    !isNonNegativeInt(value.platform.used) ||
    !isNonNegativeInt(value.platform.remaining) ||
    !isNonNegativeInt(value.byok.used) ||
    !isValidIsoTimestamp(value.resetAt)
  ) {
    return null;
  }

  let demoProviderBudget: DemoProviderBudget | undefined;
  if (value.demoProviderBudget !== undefined) {
    const projectedBudget = projectDemoProviderBudget(value.demoProviderBudget);
    if (!projectedBudget) return null;
    demoProviderBudget = projectedBudget;
  }

  return {
    selectedMode: value.selectedMode,
    credentialStatus: value.credentialStatus,
    platform: {
      availability: value.platform.availability,
      limit: value.platform.limit,
      used: value.platform.used,
      remaining: value.platform.remaining,
    },
    byok: {
      used: value.byok.used,
    },
    ...(demoProviderBudget ? { demoProviderBudget } : {}),
    resetAt: value.resetAt,
  };
}

/** Classifies Settings / Usage / BYOK errors into consistent accessible guidance without echoing secrets. */
export function classifySettingsApiError(error: unknown, fallbackMessage = 'Request failed. Please try again.'): ClassifiedSettingsError {
  if (error instanceof ApiException) {
    const { status, code } = error;
    const safeMessage = sanitizeUntrustedText(error.message || fallbackMessage);

    if (status === 401 || code === 'UNAUTHORIZED' || code === 'UNAUTHENTICATED' || code === 'SESSION_EXPIRED') {
      return {
        category: 'session_expired',
        severity: 'info',
        retryable: false,
        requiresReauth: true,
        status,
        code,
        title: 'Session Expired (HTTP 401)',
        message: 'Your session has expired. Sign in again to continue. State-changing requests are not replayed automatically.',
      };
    }

    if (status === 403 || code === 'FORBIDDEN' || code === 'CSRF_MISMATCH') {
      return {
        category: 'forbidden',
        severity: 'error',
        retryable: false,
        requiresReauth: false,
        status,
        code,
        title: 'Permission Denied (HTTP 403)',
        message: 'This action was blocked by session or origin security policy (HTTP 403). Reload the page and verify your signed-in account.',
      };
    }

    if (status === 409 || code === 'CONFLICT' || code === 'VERSION_CONFLICT') {
      return {
        category: 'conflict',
        severity: 'warning',
        retryable: true,
        requiresReauth: false,
        status,
        code,
        title: 'Concurrent Update Conflict (HTTP 409)',
        message: 'Settings were modified concurrently (HTTP 409). Refresh to load the latest state before saving again.',
      };
    }

    if (code === 'CHAT_USER_QUOTA_EXHAUSTED') {
      return {
        category: 'quota_exceeded',
        severity: 'warning',
        retryable: false,
        requiresReauth: false,
        status,
        code,
        title: 'Daily Account Quota Exhausted (HTTP 429)',
        message: 'Your daily Giga Platform Key allowance is exhausted until the next UTC midnight reset. You can switch to your Personal Gemini API Key (BYOK).',
      };
    }

    if (code === 'CHAT_PLATFORM_QUOTA_EXHAUSTED') {
      return {
        category: 'quota_exceeded',
        severity: 'warning',
        retryable: false,
        requiresReauth: false,
        status,
        code,
        title: 'Shared Platform Quota Exhausted (HTTP 429)',
        message: 'The shared daily Giga Platform quota is exhausted until the next UTC midnight reset. Personal Gemini API Keys remain unaffected.',
      };
    }

    if (code === 'CHAT_CONCURRENCY_LIMIT' || code === 'RUNTIME_CAPACITY') {
      return {
        category: 'concurrency_limit',
        severity: 'warning',
        retryable: true,
        requiresReauth: false,
        status,
        code,
        title: 'Concurrency Limit Reached (HTTP 429)',
        message: 'An active generation limit was reached (HTTP 429). Wait for your running response to finish before retrying.',
      };
    }

    if (status === 429 || code === 'PROVIDER_RATE_LIMIT' || code === 'RATE_LIMITED') {
      return {
        category: 'rate_limited',
        severity: 'warning',
        retryable: true,
        requiresReauth: false,
        status,
        code,
        title: 'Rate Limited (HTTP 429)',
        message: 'Requests are currently rate-limited (HTTP 429). Wait briefly and try again; existing credential status is preserved.',
      };
    }

    if (status === 503 || code === 'SERVICE_UNAVAILABLE' || code === 'PROVIDER_UNAVAILABLE' || code === 'CHAT_CREDENTIAL_UNAVAILABLE') {
      return {
        category: 'service_unavailable',
        severity: 'warning',
        retryable: true,
        requiresReauth: false,
        status,
        code,
        title: 'Service Temporarily Unavailable (HTTP 503)',
        message: 'The platform policy or provider service is temporarily unavailable (HTTP 503). Retry shortly; BYOK never falls back silently to the platform key.',
      };
    }

    if (code === 'BYOK_CREDENTIAL_INVALID') {
      return {
        category: 'invalid_credential',
        severity: 'error',
        retryable: false,
        requiresReauth: false,
        status,
        code,
        title: 'Invalid Personal API Key',
        message: 'Your saved Personal Gemini API Key was rejected by Google. Replace or re-validate your key, or switch explicitly to the Giga Platform Key.',
      };
    }

    return {
      category: 'generic',
      severity: 'error',
      retryable: status >= 500,
      requiresReauth: false,
      status,
      code,
      title: `Request Failed (HTTP ${status})`,
      message: safeMessage,
    };
  }

  return {
    category: 'generic',
    severity: 'error',
    retryable: true,
    requiresReauth: false,
    status: null,
    code: null,
    title: 'Request Failed',
    message: error instanceof Error ? sanitizeUntrustedText(error.message) : fallbackMessage,
  };
}

/** Builds a deterministic Demo-only usage fixture aligned with the current Mock mode & credential metadata. */
export function buildDemoChatUsageFixture(
  selectedMode: ChatCredentialMode,
  credentialStatus: CredentialStatus | null,
  overrides?: Partial<ChatUsageResponse>
): ChatUsageResponse {
  const now = new Date();
  const nextUtcMidnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
  return {
    selectedMode,
    credentialStatus: credentialStatus ?? 'missing',
    platform: {
      availability: 'available',
      limit: 20,
      used: 3,
      remaining: 17,
    },
    byok: {
      used: selectedMode === 'byok' ? 2 : 0,
    },
    demoProviderBudget: {
      availability: 'available',
      providerCalls: { limit: 20, used: 4, remaining: 16 },
      outputTokens: { limit: 20480, reserved: 2048, remaining: 18432 },
      maxOutputTokensPerAttempt: 1024,
    },
    resetAt: nextUtcMidnight.toISOString(),
    ...overrides,
  };
}

export function formatUtcResetTimestamp(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const year = parsed.getUTCFullYear();
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const hour = String(parsed.getUTCHours()).padStart(2, '0');
  const minute = String(parsed.getUTCMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hour}:${minute} UTC`;
}

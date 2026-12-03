import { ApiException } from '../../lib/api/client.js';
import type {
  ChatCredentialMode,
  ChatUsageResponse,
  CredentialStatus,
  DemoProviderBudgetAvailability,
  PlatformAvailability,
} from '../../lib/api/types.js';
import {
  projectChatUsageResponse,
  type DemoProviderBudget,
  type UsageCredentialStatus,
} from '../../lib/api/chat-usage.js';
import { sanitizeUntrustedText } from '../../lib/security/untrusted-content.js';

export {
  projectChatUsageResponse,
  type ChatUsageResponse,
  type DemoProviderBudget,
  type DemoProviderBudgetAvailability,
  type PlatformAvailability,
  type UsageCredentialStatus,
};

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

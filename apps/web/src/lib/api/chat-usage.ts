import type {
  ChatCredentialMode,
  ChatUsageResponse,
  DemoProviderBudgetAvailability,
  PlatformAvailability,
} from './types.js';

export type UsageCredentialStatus = ChatUsageResponse['credentialStatus'];
export type DemoProviderBudget = NonNullable<ChatUsageResponse['demoProviderBudget']>;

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
 * GET /api/v1/me/chat-usage payload. Never retains unknown/private fields or coerces null counters to 0.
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

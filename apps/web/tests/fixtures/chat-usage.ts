import type { ChatCredentialMode, CredentialStatus, ChatUsageResponse } from '../../src/lib/api/types.js';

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

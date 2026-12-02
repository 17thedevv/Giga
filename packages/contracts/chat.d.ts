/** GigaChat API v1 DRAFT, authenticated self-service quota metadata. */
export type ChatCredentialMode = 'platform' | 'byok';
export type PlatformAvailability = 'available' | 'not_configured' | 'user_quota_exhausted' | 'platform_quota_exhausted';

export interface ChatUsageResponse {
  readonly selectedMode: ChatCredentialMode;
  readonly credentialStatus: 'disabled' | 'missing' | 'unverified' | 'valid' | 'invalid';
  readonly platform: {
    readonly availability: PlatformAvailability;
    readonly limit: number;
    readonly used: number;
    readonly remaining: number;
  };
  readonly byok: { readonly used: number };
  readonly resetAt: string;
}

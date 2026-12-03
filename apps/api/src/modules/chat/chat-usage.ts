import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { AppError, ConflictError, UnauthenticatedError } from '../auth/auth-validation.js';
import { DemoProviderBudgetExhaustedError, DemoProviderBudgetUnavailableError } from '../llm/errors.js';
import { ChatRateLimitError } from './chat-limits.js';
import type { ChatCredentialMode, ChatUsageResponse, PlatformAvailability } from '../../../../../packages/contracts/chat.js';
export interface ChatUsageLimits {
  readonly perUser: number;
  readonly platform: number;
}

export const DEFAULT_CHAT_USAGE_LIMITS: ChatUsageLimits = { perUser: 20, platform: 200 };

// Two-key namespace reserved for the Chat platform admission ledger.
const PLATFORM_USAGE_LOCK_NAMESPACE = 1195984469;
const UTC_DAY_MS = 86_400_000;
type Queryable = Pick<pg.Pool, 'query'>;

async function usageWindow(db: Queryable) {
  const clock = await db.query<{ now: Date }>('SELECT clock_timestamp() AS now');
  const now = clock.rows[0]!.now;
  const day = now.toISOString().slice(0, 10);
  const reset = new Date(Date.parse(day) + UTC_DAY_MS);
  return { day, reset, retryAfterSeconds: Math.ceil((reset.getTime() - now.getTime()) / 1000) };
}

export class ChatUsageRepository {
  constructor(private readonly pool: pg.Pool, private readonly limits: ChatUsageLimits) {}

  async reserve(client: pg.PoolClient, ownerId: string, generationId: string): Promise<ChatCredentialMode> {
    // Admission already holds the owner row lock. Credential preference mutations use that same row.
    const preference = await client.query<{ mode: ChatCredentialMode }>(
      'SELECT mode FROM chat_credential_preferences WHERE owner_id = $1', [ownerId]);
    const mode = preference.rows[0]?.mode ?? 'platform';
    if (mode === 'platform') {
      // Separate statements are intentional: at READ COMMITTED the count sees the previous holder's commit.
      await client.query('SELECT pg_advisory_xact_lock($1::integer, 0)', [PLATFORM_USAGE_LOCK_NAMESPACE]);
    }
    const { day, retryAfterSeconds } = await usageWindow(client);
    if (mode === 'platform') {
      const limits = await this.policy(client);
      const used = await this.count(client, day, 'platform', ownerId);
      if (used >= limits.perUser) {
        throw new ChatRateLimitError('Your daily Giga Platform request limit has been reached.',
          retryAfterSeconds, 'CHAT_USER_QUOTA_EXHAUSTED');
      }
      if (await this.count(client, day, 'platform') >= limits.platform) {
        throw new ChatRateLimitError('The daily Giga Platform request limit has been reached.',
          retryAfterSeconds, 'CHAT_PLATFORM_QUOTA_EXHAUSTED');
      }
    }
    await client.query(`INSERT INTO chat_generation_usage (generation_id, owner_id, usage_day, credential_mode)
      VALUES ($1, $2, $3, $4)`, [generationId, ownerId, day, mode]);
    return mode;
  }

  // Commit the generation attempt and global worst-case reservation before transport.
  // A process crash in the commit/dispatch gap consumes the reservation conservatively.
  async recordAttempt(ownerId: string, generationId: string, expectedMode: ChatCredentialMode | undefined, maxOutputTokens: number): Promise<void> {
    const client = await this.pool.connect().catch(() => { throw new DemoProviderBudgetUnavailableError(); });
    try {
      await client.query('BEGIN');
      const generation = await client.query<{ credential_mode: ChatCredentialMode }>(`SELECT usage.credential_mode
        FROM chat_generations AS generation JOIN chat_generation_usage AS usage ON usage.generation_id = generation.id
        WHERE generation.id = $1 AND generation.owner_id = $2 AND generation.status = 'streaming'
          AND generation.cancel_requested_at IS NULL AND generation.provider_budget_gate_version = 1
        FOR UPDATE OF generation, usage`, [generationId, ownerId]);
      const mode = generation.rows[0]?.credential_mode;
      if (!mode || (expectedMode !== undefined && mode !== expectedMode)) throw new DemoProviderBudgetUnavailableError();
      if (mode === 'platform') {
        if (!Number.isSafeInteger(maxOutputTokens) || maxOutputTokens < 1 || maxOutputTokens > 1024) {
          throw new DemoProviderBudgetUnavailableError();
        }
        const { rows: [budget] } = await client.query<{
          state: 'active' | 'paused' | 'exhausted';
          provider_call_limit: number;
          output_token_limit: number;
          max_output_tokens_per_attempt: number;
          reconciled_provider_calls: string;
          reconciled_output_tokens: string;
          consumed_provider_calls: string;
          reserved_output_tokens: string;
        }>(`SELECT state, provider_call_limit, output_token_limit, max_output_tokens_per_attempt,
            reconciled_provider_calls, reconciled_output_tokens, consumed_provider_calls, reserved_output_tokens
          FROM chat_gemini_acceptance_budget WHERE singleton FOR UPDATE`);
        if (!budget || budget.provider_call_limit !== 20 ||
          budget.output_token_limit !== 20480 || budget.max_output_tokens_per_attempt !== 1024) {
          throw new DemoProviderBudgetUnavailableError();
        }
        if (budget.state === 'paused') throw new DemoProviderBudgetUnavailableError();
        if (budget.state === 'exhausted') throw new DemoProviderBudgetExhaustedError();
        const callsUsed = Number(budget.reconciled_provider_calls) + Number(budget.consumed_provider_calls);
        const tokensReserved = Number(budget.reconciled_output_tokens) + Number(budget.reserved_output_tokens);
        if (!Number.isSafeInteger(callsUsed) || !Number.isSafeInteger(tokensReserved)) throw new DemoProviderBudgetUnavailableError();
        if (callsUsed + 1 > 20 || tokensReserved + maxOutputTokens > 20480) throw new DemoProviderBudgetExhaustedError();
        await client.query(`UPDATE chat_gemini_acceptance_budget
          SET consumed_provider_calls = consumed_provider_calls + 1,
              reserved_output_tokens = reserved_output_tokens + $1, updated_at = clock_timestamp()
          WHERE singleton`, [maxOutputTokens]);
        await client.query(`INSERT INTO chat_gemini_acceptance_attempts (attempt_id, generation_id, max_output_tokens)
          VALUES ($1, $2, $3)`, [randomUUID(), generationId, maxOutputTokens]);
      }
      const result = await client.query(`UPDATE chat_generation_usage SET provider_attempts = provider_attempts + 1
        WHERE generation_id = $1 AND owner_id = $2 RETURNING generation_id`, [generationId, ownerId]);
      if (!result.rows.length) throw new DemoProviderBudgetUnavailableError();
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      if (error instanceof DemoProviderBudgetExhaustedError || error instanceof DemoProviderBudgetUnavailableError) throw error;
      if (error instanceof ConflictError) throw error;
      throw new DemoProviderBudgetUnavailableError();
    } finally {
      client.release();
    }
  }

  async usage(ownerId: string, platformConfigured: boolean, credentialEncryptionConfigured: boolean): Promise<ChatUsageResponse> {
    const limits = await this.policy(this.pool);
    const { day, reset } = await usageWindow(this.pool);
    const result = await this.pool.query<{
      selected_mode: ChatCredentialMode | null;
      credential_status: 'unverified' | 'valid' | 'invalid' | null;
      user_used: number;
      platform_used: number;
      byok_used: number;
    }>(`SELECT p.mode AS selected_mode, c.status AS credential_status,
      (SELECT count(*)::integer FROM chat_generation_usage WHERE usage_day = $2 AND owner_id = $1 AND credential_mode = 'platform') AS user_used,
      (SELECT count(*)::integer FROM chat_generation_usage WHERE usage_day = $2 AND credential_mode = 'platform') AS platform_used,
      (SELECT count(*)::integer FROM chat_generation_usage WHERE usage_day = $2 AND owner_id = $1 AND credential_mode = 'byok') AS byok_used
      FROM users u LEFT JOIN chat_credential_preferences p ON p.owner_id = u.id
      LEFT JOIN user_provider_credentials c ON c.owner_id = u.id AND c.provider_id = 'gemini'
      WHERE u.id = $1`, [ownerId, day]);
    const row = result.rows[0];
    if (!row) throw new UnauthenticatedError();
    const limit = limits.perUser;
    let availability: PlatformAvailability = 'available';
    if (!platformConfigured) availability = 'not_configured';
    else if (row.user_used >= limit) availability = 'user_quota_exhausted';
    else if (row.platform_used >= limits.platform) availability = 'platform_quota_exhausted';
    return {
      selectedMode: row.selected_mode ?? 'platform',
      credentialStatus: credentialEncryptionConfigured ? row.credential_status ?? 'missing' : 'disabled',
      platform: { availability, limit, used: row.user_used, remaining: Math.max(0, limit - row.user_used) },
      byok: { used: row.byok_used },
      demoProviderBudget: await this.demoProviderBudget(),
      resetAt: reset.toISOString(),
    };
  }

  private async demoProviderBudget(): Promise<ChatUsageResponse['demoProviderBudget']> {
    const { rows: [budget] } = await this.pool.query<{
      state: 'active' | 'paused' | 'exhausted';
      provider_call_limit: number;
      output_token_limit: number;
      max_output_tokens_per_attempt: number;
      reconciled_provider_calls: string;
      reconciled_output_tokens: string;
      consumed_provider_calls: string;
      reserved_output_tokens: string;
    }>(`SELECT state, provider_call_limit, output_token_limit, max_output_tokens_per_attempt,
        reconciled_provider_calls, reconciled_output_tokens, consumed_provider_calls, reserved_output_tokens
      FROM chat_gemini_acceptance_budget WHERE singleton`);
    if (!budget) return {
      availability: 'unavailable',
      providerCalls: { limit: 20, used: null, remaining: null },
      outputTokens: { limit: 20480, reserved: null, remaining: null },
      maxOutputTokensPerAttempt: 1024,
    };
    const callsUsed = Number(budget.reconciled_provider_calls) + Number(budget.consumed_provider_calls);
    const tokensReserved = Number(budget.reconciled_output_tokens) + Number(budget.reserved_output_tokens);
    if (!Number.isSafeInteger(callsUsed) || !Number.isSafeInteger(tokensReserved) ||
      budget.provider_call_limit !== 20 || budget.output_token_limit !== 20480 || budget.max_output_tokens_per_attempt !== 1024) {
      return {
        availability: 'unavailable',
        providerCalls: { limit: 20, used: null, remaining: null },
        outputTokens: { limit: 20480, reserved: null, remaining: null },
        maxOutputTokensPerAttempt: 1024,
      };
    }
    const callsRemaining = Math.max(0, 20 - callsUsed);
    const tokensRemaining = Math.max(0, 20480 - tokensReserved);
    const exhausted = budget.state === 'exhausted' || callsRemaining === 0 || tokensRemaining === 0;
    return {
      availability: budget.state === 'paused' ? 'unavailable' : exhausted ? 'exhausted' : 'available',
      providerCalls: { limit: 20, used: callsUsed, remaining: callsRemaining },
      outputTokens: { limit: 20480, reserved: tokensReserved, remaining: tokensRemaining },
      maxOutputTokensPerAttempt: 1024,
    };
  }

  private async policy(db: Queryable): Promise<ChatUsageLimits> {
    const { rows: [policy] } = await db.query<{ per_user_limit: number; platform_limit: number }>(
      'SELECT per_user_limit, platform_limit FROM chat_platform_quota_policy WHERE singleton');
    if (!policy || policy.per_user_limit !== this.limits.perUser || policy.platform_limit !== this.limits.platform) {
      throw new AppError('SERVICE_UNAVAILABLE', 'Giga Platform quota configuration is unavailable', 503);
    }
    return this.limits;
  }

  private async count(db: Queryable, day: string, mode: ChatCredentialMode, ownerId?: string): Promise<number> {
    const { rows } = await db.query<{ used: number }>(
      `SELECT count(*)::integer AS used FROM chat_generation_usage
        WHERE usage_day = $1 AND credential_mode = $2 ${ownerId ? 'AND owner_id = $3' : ''}`,
      ownerId ? [day, mode, ownerId] : [day, mode]);
    return rows[0]!.used;
  }
}

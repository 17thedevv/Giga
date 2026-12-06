import type pg from 'pg';
import { ConflictError, NotFoundError, ValidationError } from '../auth/auth-validation.js';

type CaptureMode = 'off' | 'suggest' | 'auto';

export interface MemorySettings {
  readonly enabled: boolean;
  readonly captureMode: CaptureMode;
  readonly useInChat: boolean;
  readonly revision: number;
  readonly updatedAt: string;
}

type SettingsPatch = Partial<Pick<MemorySettings, 'enabled' | 'captureMode' | 'useInChat'>> & {
  readonly expectedRevision: number;
};

interface SettingsRow {
  enabled: boolean;
  capture_mode: CaptureMode;
  use_in_chat: boolean;
  revision: number;
  updated_at: Date;
}

function settingsDto(row: SettingsRow): MemorySettings {
  return {
    enabled: row.enabled, captureMode: row.capture_mode, useInChat: row.use_in_chat,
    revision: row.revision, updatedAt: row.updated_at.toISOString(),
  };
}

export function parseMemorySettingsPatch(value: unknown): SettingsPatch {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ValidationError('Expected Memory settings object');
  const patch = value as Record<string, unknown>;
  if (Object.keys(patch).some(key => !['expectedRevision', 'enabled', 'captureMode', 'useInChat'].includes(key))) {
    throw new ValidationError('Unknown Memory settings field');
  }
  const { expectedRevision, enabled, captureMode, useInChat } = patch;
  if (typeof expectedRevision !== 'number' || !Number.isInteger(expectedRevision) || expectedRevision < 0 || expectedRevision > 2147483647) {
    throw new ValidationError('Invalid Memory settings revision');
  }
  if ((enabled !== undefined && typeof enabled !== 'boolean') || (useInChat !== undefined && typeof useInChat !== 'boolean') ||
      (captureMode !== undefined && captureMode !== 'off' && captureMode !== 'suggest' && captureMode !== 'auto')) {
    throw new ValidationError('Invalid Memory settings value');
  }
  if (enabled === undefined && captureMode === undefined && useInChat === undefined) {
    throw new ValidationError('Provide at least one Memory setting');
  }
  return { expectedRevision, enabled, captureMode, useInChat };
}

export class MemoryConsentRepository {
  constructor(private readonly pool: pg.Pool) {}

  private async read(db: pg.Pool | pg.PoolClient, userId: string): Promise<MemorySettings> {
    const { rows } = await db.query<SettingsRow>(
      "SELECT COALESCE(s.enabled, FALSE) AS enabled, COALESCE(s.capture_mode, 'suggest') AS capture_mode, " +
      'COALESCE(s.use_in_chat, TRUE) AS use_in_chat, COALESCE(s.revision, 0) AS revision, ' +
      'COALESCE(s.updated_at, u.created_at) AS updated_at FROM users u ' +
      'LEFT JOIN memory_settings s ON s.user_id = u.id WHERE u.id = $1',
      [userId],
    );
    if (!rows[0]) throw new NotFoundError();
    return settingsDto(rows[0]);
  }

  get(userId: string): Promise<MemorySettings> {
    return this.read(this.pool, userId);
  }

  async patch(userId: string, input: SettingsPatch): Promise<MemorySettings> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // The account slot also exists before first opt-in, so revision 0 has one writer.
      const owner = await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
      if (!owner.rows[0]) throw new NotFoundError();
      const current = await this.read(client, userId);
      if (current.revision !== input.expectedRevision) throw new ConflictError('Memory settings changed; refresh and retry');
      const enabled = input.enabled ?? current.enabled;
      if (input.captureMode === 'auto' && (!current.enabled || !enabled)) {
        throw new ValidationError('Enable Memory before choosing automatic capture');
      }
      let captureMode = input.captureMode ?? current.captureMode;
      if (!enabled && captureMode === 'auto') {
        captureMode = 'suggest';
      }
      const saved = await client.query<SettingsRow>(
        'INSERT INTO memory_settings (user_id, enabled, capture_mode, use_in_chat) VALUES ($1,$2,$3,$4) ' +
        'ON CONFLICT (user_id) DO UPDATE SET enabled = EXCLUDED.enabled, capture_mode = EXCLUDED.capture_mode, ' +
        'use_in_chat = EXCLUDED.use_in_chat, revision = memory_settings.revision + 1, updated_at = clock_timestamp() ' +
        'RETURNING enabled, capture_mode, use_in_chat, revision, updated_at',
        [userId, enabled, captureMode, input.useInChat ?? current.useInChat],
      );
      await client.query('COMMIT');
      return settingsDto(saved.rows[0]!);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

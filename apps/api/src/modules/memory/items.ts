import { createHmac, randomUUID } from 'node:crypto';
import type pg from 'pg';
import { AppError, ConflictError, ForbiddenError, NotFoundError, ServiceUnavailableError } from '../auth/auth-validation.js';
import { redactSensitiveContent } from '../agent/redaction.js';
import { encodeMemoryCursor, MEMORY_CONTENT_MAX_BYTES, type CreateMemoryInput, type MemoryCategory, type MemoryPageOptions, type PatchMemoryInput } from './items-validation.js';

export type MemoryIndexStatus = 'pending' | 'ready' | 'failed';

export interface MemoryItem {
  readonly id: string;
  readonly content: string;
  readonly category: MemoryCategory;
  readonly origin: 'manual' | 'suggested' | 'automatic';
  readonly scope: 'global';
  readonly revision: number;
  readonly indexStatus: MemoryIndexStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MemoryItemPage {
  readonly items: readonly MemoryItem[];
  readonly nextCursor: string | null;
}

interface MemoryItemRow {
  id: string;
  content: string;
  category: MemoryCategory;
  origin: MemoryItem['origin'];
  scope: 'global';
  revision: number;
  index_status: MemoryIndexStatus;
  created_at: Date;
  updated_at: Date;
  exact_updated_at?: string;
}

function dto(row: MemoryItemRow): MemoryItem {
  return {
    id: row.id,
    content: row.content,
    category: row.category,
    origin: row.origin,
    scope: row.scope,
    revision: Number(row.revision),
    indexStatus: row.index_status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function normalizedContent(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ');
}

function fingerprint(purpose: string, value: string, key: Buffer): string {
  return createHmac('sha256', key).update(`giga-memory:${purpose}:v1\0`).update(value, 'utf8').digest('hex');
}

export class MemoryItemsRepository {
  private readonly key?: Buffer;

  constructor(private readonly pool: pg.Pool, hmacKey?: Buffer) {
    if (hmacKey !== undefined) this.key = Buffer.from(hmacKey);
  }

  private requireKey(): Buffer {
    if (!this.key || this.key.length !== 32) {
      throw new ServiceUnavailableError('Memory item writes are not configured');
    }
    return this.key;
  }

  private async getWithClient(client: pg.Pool | pg.PoolClient, ownerId: string, memoryId: string): Promise<MemoryItem | undefined> {
    const result = await client.query<MemoryItemRow>(
      `SELECT id, content, category, origin, scope, revision, index_status, created_at, updated_at
       FROM memory_items WHERE user_id = $1 AND id = $2 AND status = 'active'`, [ownerId, memoryId],
    );
    return result.rows[0] ? dto(result.rows[0]) : undefined;
  }

  async list(ownerId: string, options: MemoryPageOptions): Promise<MemoryItemPage> {
    const cursor = options.cursor;
    const result = await this.pool.query<MemoryItemRow>(
      `SELECT id, content, category, origin, scope, revision, index_status, created_at, updated_at,
              to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS exact_updated_at
       FROM memory_items
       WHERE user_id = $1 AND status = 'active'
         AND ($2::timestamptz IS NULL OR (updated_at, id) < ($2::timestamptz, $3::uuid))
       ORDER BY updated_at DESC, id DESC LIMIT $4`,
      [ownerId, cursor?.updatedAt ?? null, cursor?.id ?? null, options.limit + 1],
    );
    const hasMore = result.rows.length > options.limit;
    const rows = hasMore ? result.rows.slice(0, options.limit) : result.rows;
    const last = rows.at(-1);
    return {
      items: rows.map(dto),
      nextCursor: hasMore && last?.exact_updated_at
        ? encodeMemoryCursor({ updatedAt: last.exact_updated_at, id: last.id })
        : null,
    };
  }

  async get(ownerId: string, memoryId: string): Promise<MemoryItem> {
    const row = await this.getWithClient(this.pool, ownerId, memoryId);
    if (!row) throw new NotFoundError();
    return row;
  }

  async create(ownerId: string, input: CreateMemoryInput, idempotencyKey: string): Promise<{ readonly item: MemoryItem; readonly replayed: boolean }> {
    const key = this.requireKey();
    if (Buffer.byteLength(input.content, 'utf8') > MEMORY_CONTENT_MAX_BYTES) throw new AppError('VALIDATION_ERROR', 'Invalid Memory content', 400);
    const keyHash = fingerprint('idempotency-key', idempotencyKey, key);
    const requestHash = fingerprint('create-request', JSON.stringify({ content: input.content, category: input.category, scope: 'global' }), key);
    const itemFingerprint = fingerprint('content', normalizedContent(input.content), key);
    const memoryId = randomUUID();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const owner = await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [ownerId]);
      if (!owner.rows[0]) throw new NotFoundError();

      const prior = await client.query<{ request_hash: string; memory_id: string }>(
        'SELECT request_hash, memory_id FROM memory_create_idempotency WHERE user_id = $1 AND key_hash = $2', [ownerId, keyHash],
      );
      if (prior.rows[0]) {
        if (prior.rows[0].request_hash !== requestHash) throw new ConflictError('Idempotency-Key was already used with different Memory content');
        const existing = await this.getWithClient(client, ownerId, prior.rows[0].memory_id);
        if (!existing) throw new ConflictError('Idempotency-Key refers to a deleted Memory item');
        await client.query('COMMIT');
        return { item: existing, replayed: true };
      }

      const consent = await client.query<{ enabled: boolean }>('SELECT enabled FROM memory_settings WHERE user_id = $1', [ownerId]);
      if (!consent.rows[0]?.enabled) throw new ForbiddenError('Enable Memory before saving an item');

      const inserted = await client.query<MemoryItemRow>(
        `INSERT INTO memory_items (id, user_id, content, content_fingerprint, category)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, content, category, origin, scope, revision, index_status, created_at, updated_at`,
        [memoryId, ownerId, input.content, itemFingerprint, input.category],
      );
      await client.query(
        `INSERT INTO memory_create_idempotency (user_id, key_hash, request_hash, memory_id)
         VALUES ($1, $2, $3, $4)`, [ownerId, keyHash, requestHash, memoryId],
      );
      await client.query('COMMIT');
      return { item: dto(inserted.rows[0]!), replayed: false };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async patch(ownerId: string, memoryId: string, input: PatchMemoryInput): Promise<MemoryItem> {
    const key = this.requireKey();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const selected = await client.query<MemoryItemRow & { content_fingerprint: string }>(
        `SELECT id, content, category, origin, scope, revision, index_status, created_at, updated_at, content_fingerprint
         FROM memory_items WHERE user_id = $1 AND id = $2 AND status = 'active' FOR UPDATE`, [ownerId, memoryId],
      );
      const current = selected.rows[0];
      if (!current) throw new NotFoundError();
      if (Number(current.revision) !== input.expectedRevision) throw new ConflictError('Memory item changed; refresh and retry');
      const nextContent = input.content ?? current.content;
      if (Buffer.byteLength(nextContent, 'utf8') > MEMORY_CONTENT_MAX_BYTES) throw new AppError('VALIDATION_ERROR', 'Invalid Memory content', 400);
      const nextCategory = input.category ?? current.category;
      const result = await client.query<MemoryItemRow>(
        `UPDATE memory_items SET content = $3, content_fingerprint = $4, category = $5,
             revision = revision + 1, updated_at = clock_timestamp()
         WHERE user_id = $1 AND id = $2
         RETURNING id, content, category, origin, scope, revision, index_status, created_at, updated_at`,
        [ownerId, memoryId, nextContent, fingerprint('content', normalizedContent(nextContent), key), nextCategory],
      );
      await client.query('COMMIT');
      return dto(result.rows[0]!);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async delete(ownerId: string, memoryId: string): Promise<void> {
    this.requireKey();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const selected = await client.query<{ id: string }>(
        `SELECT id FROM memory_items
         WHERE user_id = $1 AND id = $2 AND status = 'active' FOR UPDATE`, [ownerId, memoryId],
      );
      const item = selected.rows[0];
      if (!item) throw new NotFoundError();
      await client.query('DELETE FROM memory_items WHERE user_id = $1 AND id = $2', [ownerId, memoryId]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async isSuppressed(ownerId: string, content: string): Promise<boolean> {
    const key = this.requireKey();
    const safeContent = redactSensitiveContent(content).trim();
    const result = await this.pool.query(
      'SELECT 1 FROM memory_suppressions WHERE user_id = $1 AND fingerprint = $2',
      [ownerId, fingerprint('content', normalizedContent(safeContent), key)],
    );
    return result.rowCount === 1;
  }
}

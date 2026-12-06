import { redactSensitiveContent } from '../agent/redaction.js';
import { ValidationError } from '../auth/auth-validation.js';
import { validateUuid } from '../conversations/conversations-validation.js';

export const MEMORY_CONTENT_MAX_BYTES = 4000;
export const MEMORY_CATEGORIES = ['preference', 'fact', 'project_decision', 'goal'] as const;
export type MemoryCategory = typeof MEMORY_CATEGORIES[number];

export interface CreateMemoryInput {
  readonly content: string;
  readonly category: MemoryCategory;
}

export interface PatchMemoryInput extends Partial<CreateMemoryInput> {
  readonly expectedRevision: number;
}

export interface MemoryPageOptions {
  readonly limit: number;
  readonly cursor?: { readonly updatedAt: string; readonly id: string };
}

function object(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ValidationError('Expected a JSON object');
  if (Object.keys(value).some(key => !allowed.includes(key))) throw new ValidationError('Unknown Memory field');
  return value as Record<string, unknown>;
}

function content(value: unknown): string {
  if (typeof value !== 'string' || value.includes('\0')) throw new ValidationError('Invalid Memory content');
  const trimmed = value.trim();
  if (!trimmed || Buffer.byteLength(trimmed, 'utf8') > MEMORY_CONTENT_MAX_BYTES) {
    throw new ValidationError('Memory content must be between 1 and 4000 UTF-8 bytes');
  }
  const redacted = redactSensitiveContent(trimmed).trim();
  if (!redacted || Buffer.byteLength(redacted, 'utf8') > MEMORY_CONTENT_MAX_BYTES) {
    throw new ValidationError('Redacted Memory content exceeds the supported size');
  }
  return redacted;
}

function category(value: unknown): MemoryCategory {
  if (typeof value !== 'string' || !MEMORY_CATEGORIES.includes(value as MemoryCategory)) {
    throw new ValidationError('Invalid Memory category');
  }
  return value as MemoryCategory;
}

export function parseCreateMemoryInput(value: unknown): CreateMemoryInput {
  const body = object(value, ['content', 'category', 'scope']);
  if (body.scope !== undefined && body.scope !== 'global') throw new ValidationError('Only global personal Memory is supported');
  return { content: content(body.content), category: category(body.category) };
}

export function parsePatchMemoryInput(value: unknown): PatchMemoryInput {
  const body = object(value, ['content', 'category', 'expectedRevision']);
  const expectedRevision = body.expectedRevision;
  if (typeof expectedRevision !== 'number' || !Number.isInteger(expectedRevision) || expectedRevision < 1 || expectedRevision > 2147483646) {
    throw new ValidationError('Invalid expected Memory revision');
  }
  if (body.content === undefined && body.category === undefined) throw new ValidationError('Provide a Memory field to update');
  return {
    expectedRevision,
    ...(body.content === undefined ? {} : { content: content(body.content) }),
    ...(body.category === undefined ? {} : { category: category(body.category) }),
  };
}

export function parseMemoryId(value: unknown): string {
  return validateUuid(value, 'memory id').toLowerCase();
}

export function parseMemoryIdempotencyKey(value: string | undefined): string {
  if (!value || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value)) {
    throw new ValidationError('A valid Idempotency-Key header is required');
  }
  return value;
}

export function parseMemoryPageOptions(query: Record<string, string[]>): MemoryPageOptions {
  if (Object.keys(query).some(key => key !== 'limit' && key !== 'cursor') ||
      Object.values(query).some(values => values.length !== 1)) {
    throw new ValidationError('Invalid Memory list query');
  }
  const rawLimit = query.limit?.[0];
  if (rawLimit !== undefined && !/^(?:[1-9][0-9]?|100)$/.test(rawLimit)) {
    throw new ValidationError('Limit must be between 1 and 100');
  }
  let cursor: MemoryPageOptions['cursor'];
  const rawCursor = query.cursor?.[0];
  if (rawCursor !== undefined) {
    try {
      if (!/^[A-Za-z0-9_-]{1,512}$/.test(rawCursor)) throw new Error();
      const decoded = Buffer.from(rawCursor, 'base64url');
      if (decoded.toString('base64url') !== rawCursor) throw new Error();
      const parsed: unknown = JSON.parse(decoded.toString('utf8'));
      const fields = object(parsed, ['updatedAt', 'id']);
      if (Object.keys(fields).length !== 2 || typeof fields.updatedAt !== 'string' ||
          !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(fields.updatedAt) ||
          Number.isNaN(Date.parse(fields.updatedAt))) throw new Error();
      cursor = { updatedAt: fields.updatedAt, id: parseMemoryId(fields.id) };
    } catch {
      throw new ValidationError('Invalid pagination cursor');
    }
  }
  return { limit: rawLimit === undefined ? 20 : Number(rawLimit), ...(cursor ? { cursor } : {}) };
}

export function encodeMemoryCursor(cursor: { readonly updatedAt: string; readonly id: string }): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

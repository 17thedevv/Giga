import { ValidationError } from '../auth/auth-validation.js';
import { validateUuid } from '../conversations/conversations-validation.js';
import { DEFAULT_SKILL_LIMITS } from '../skills/resolver.js';

export function validateIdempotencyKey(key: string | undefined): string {
  if (!key || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(key)) {
    throw new ValidationError('Idempotency-Key must be 1-128 ASCII letters, digits, dots, underscores, colons or hyphens');
  }
  return key;
}

export function validateSelectedSkillIds(raw: unknown): string[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > DEFAULT_SKILL_LIMITS.maxActiveSkills) {
    throw new ValidationError(`skillIds must be an array of at most ${DEFAULT_SKILL_LIMITS.maxActiveSkills} UUIDs`);
  }
  const ids = raw.map((id: unknown) => validateUuid(id, 'skillIds entry').toLowerCase());
  if (new Set(ids).size !== ids.length) throw new ValidationError('skillIds must be unique');
  return ids;
}

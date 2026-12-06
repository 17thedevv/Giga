import { createHash } from 'node:crypto';
import { ValidationError } from '../auth/auth-validation.js';
import { redactStringPatterns } from './redaction.js';
import { agentApprovalMetadataSchema, type AgentApprovalMetadata, type DecideAgentApproval } from '../../../../../packages/contracts/agent.js';

export type { AgentApproval, AgentApprovalStatus } from '../../../../../packages/contracts/agent.js';
export type { DecideAgentApproval } from '../../../../../packages/contracts/agent.js';

export const AGENT_APPROVAL_POLICY_REVISION = 'external-effect-policy-v1';
export const AGENT_APPROVAL_MAX_LIFETIME_MS = 15 * 60 * 1000;
export interface AgentApprovalEffect extends AgentApprovalMetadata {
  readonly policyRevision: string;
  readonly expiresAt: string;
}

export function parseAgentApprovalEffect(value: unknown, policyRevision: string, now = Date.now()): AgentApprovalEffect {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ValidationError('Expected an approval effect object');
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some((key) => !['effectType', 'targetRef', 'parameters', 'authorizationScope', 'expiresAt'].includes(key))) {
    throw new ValidationError('Unknown approval effect field');
  }
  const expiresAt = body.expiresAt;
  if (typeof expiresAt !== 'string' || !Number.isFinite(Date.parse(expiresAt)) || new Date(expiresAt).toISOString() !== expiresAt) {
    throw new ValidationError('Invalid approval expiry');
  }
  const lifetime = Date.parse(expiresAt) - now;
  if (lifetime <= 0 || lifetime > AGENT_APPROVAL_MAX_LIFETIME_MS) {
    throw new ValidationError('Approval expiry must be within the next 15 minutes');
  }
  if (typeof policyRevision !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(policyRevision)) {
    throw new ValidationError('Invalid approval policy revision');
  }
  try {
    const metadata = agentApprovalMetadataSchema.parse(body);
    if ([metadata.targetRef, metadata.parameters.branch].some(value => redactStringPatterns(value) !== value)) {
      throw new TypeError('Sensitive approval metadata');
    }
    return { ...metadata, expiresAt, policyRevision };
  } catch {
    throw new ValidationError('Invalid approval effect metadata');
  }
}

function canonicalApprovalEffect(effect: AgentApprovalEffect): string {
  return JSON.stringify({
    authorizationScope: [...effect.authorizationScope].sort(),
    effectType: effect.effectType,
    expiresAt: effect.expiresAt,
    parameters: { branch: effect.parameters.branch, visibility: effect.parameters.visibility },
    policyRevision: effect.policyRevision,
    targetRef: effect.targetRef,
  });
}

export function agentApprovalEffectHash(effect: AgentApprovalEffect): string {
  return createHash('sha256').update(canonicalApprovalEffect(effect)).digest('hex');
}

export function parseAgentApprovalDecision(value: unknown): DecideAgentApproval {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ValidationError('Expected an approval decision object');
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some((key) => !['decision', 'effectHash'].includes(key))) throw new ValidationError('Unknown approval decision field');
  if (body.decision !== 'approve' && body.decision !== 'reject') throw new ValidationError('Invalid approval decision');
  if (typeof body.effectHash !== 'string' || !/^[a-f0-9]{64}$/.test(body.effectHash)) throw new ValidationError('Invalid approval effect hash');
  return { decision: body.decision, effectHash: body.effectHash };
}

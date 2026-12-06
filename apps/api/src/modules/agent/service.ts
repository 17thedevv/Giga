import { createHash } from 'node:crypto';
import type { AgentRepository } from './repository.js';
import { agentUuid, idempotencyKey, messageInput, runInput, workspaceInput } from './validation.js';
import type { AgentMessage, AgentRun, AgentWorkspace } from './types.js';
import { ValidationError } from '../auth/auth-validation.js';
import { AGENT_APPROVAL_POLICY_REVISION, parseAgentApprovalDecision, parseAgentApprovalEffect } from './approvals.js';
import type { AgentApproval } from './approvals.js';

/** Control-plane admission only. ExecutionRuntime.prepare is reserved for a later durable worker. */
export class AgentService {
  constructor(readonly repository: AgentRepository, private readonly approvalPolicyRevision = AGENT_APPROVAL_POLICY_REVISION) {}
  async requestApproval(ownerId: string, runId: string, leaseToken: string, body: unknown): Promise<AgentApproval> {
    await this.repository.getRun(ownerId, runId);
    const effect = parseAgentApprovalEffect(body, this.approvalPolicyRevision);
    return this.repository.requestApproval(ownerId, runId, leaseToken, effect);
  }
  async getApproval(ownerId: string, approvalId: string): Promise<AgentApproval> {
    return this.repository.getApproval(ownerId, agentUuid(approvalId), this.approvalPolicyRevision);
  }
  async decideApproval(
    ownerId: string, approvalId: string, body: unknown, key: string | undefined
  ): Promise<AgentApproval> {
    const id = agentUuid(approvalId);
    const decision = parseAgentApprovalDecision(body);
    return this.repository.decideApproval(ownerId, id, decision, idempotencyKey(key), this.approvalPolicyRevision);
  }
  async cancelRun(ownerId: string, runId: string, body: unknown, key: string | undefined): Promise<AgentRun> {
    await this.repository.getRun(ownerId, runId); // Owner authorization precedes resource-specific validation.
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length) {
      throw new ValidationError('Cancellation requires an empty JSON object');
    }
    return this.repository.cancelRun(ownerId, runId, idempotencyKey(key));
  }
  createWorkspace(ownerId: string, body: unknown): Promise<AgentWorkspace> {
    return this.repository.createWorkspace(ownerId, workspaceInput(body).name);
  }
  createRun(ownerId: string, body: unknown, key: string | undefined): Promise<{ run: AgentRun; duplicate: boolean }> {
    const input = runInput(body);
    const fingerprint = createHash('sha256').update(JSON.stringify([
      input.workspaceId, input.task, input.mode, input.runtime, input.modelId,
    ])).digest('hex');
    return this.repository.admitRun(ownerId, input, idempotencyKey(key), fingerprint);
  }
  appendMessage(
    ownerId: string,
    runId: string,
    body: unknown,
    key: string | undefined
  ): Promise<{ message: AgentMessage; duplicate: boolean }> {
    const validKey = idempotencyKey(key);
    const input = messageInput(body);
    const fingerprint = createHash('sha256').update(JSON.stringify({ role: 'user', content: input.content })).digest('hex');
    return this.repository.appendUserMessage(ownerId, runId, input.content, validKey, fingerprint);
  }
}

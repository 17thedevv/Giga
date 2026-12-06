/** DRAFT / NOT FROZEN. Public Agent wire DTOs only; no worker/runtime internals. */
export type AgentMode = 'ask' | 'plan' | 'execute';
export type AgentStatus = 'queued' | 'running' | 'awaiting_approval' | 'applying' | 'completed' | 'failed' | 'cancelled';
export type VerifiedCheckOutcome = 'passed' | 'failed' | 'not_run';
export interface VerifiedCheck {
  readonly name: string;
  readonly outcome: VerifiedCheckOutcome;
  readonly summary?: string;
}
export interface AgentRunResult {
  readonly summary: string;
  readonly artifactIds: readonly string[];
  readonly verifiedChecks: readonly VerifiedCheck[];
}
export interface AgentWorkspace {
  readonly id: string;
  readonly name: string;
  readonly sourceKind: 'blank';
  readonly revision: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}
export interface AgentRun {
  readonly id: string;
  readonly workspaceId: string;
  readonly task: string;
  readonly mode: AgentMode;
  readonly runtime: 'cloud';
  readonly modelId: string;
  readonly status: AgentStatus;
  readonly phase?: 'waiting_runtime' | 'planning' | 'executing' | 'observing' | 'verifying';
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly finishedAt?: string;
  readonly error?: { readonly code: string; readonly message: string };
  readonly result?: AgentRunResult;
}
export type AgentMessageRole = 'user' | 'assistant' | 'tool_summary';
export interface AgentMessage {
  readonly id: string;
  readonly workspaceId: string;
  readonly runId: string;
  readonly sequence: number;
  readonly role: AgentMessageRole;
  readonly content: string;
  readonly createdAt: string;
}
export type AgentApprovalStatus = 'pending' | 'approved' | 'rejected' | 'revoked' | 'expired';
export interface AgentApprovalMetadata {
  readonly effectType: 'publish.preview';
  readonly targetRef: string;
  readonly parameters: { readonly branch: string; readonly visibility: 'private' };
  readonly authorizationScope: readonly ['repository:write:preview'];
}
export interface AgentApproval extends AgentApprovalMetadata {
  readonly id: string;
  readonly runId: string;
  readonly effectHash: string;
  readonly policyRevision: string;
  readonly status: AgentApprovalStatus;
  readonly expiresAt: string;
  readonly createdAt: string;
  readonly decidedAt?: string;
}
export interface AgentApprovalResponse { readonly approval: AgentApproval }
export interface DecideAgentApproval { readonly decision: 'approve' | 'reject'; readonly effectHash: string }
export interface Page<T> { readonly items: readonly T[]; readonly nextCursor: string | null }
/** DRAFT read-only history. Summaries are server-generated, never raw tool output. */
export interface AgentStepSummary {
  readonly stepNumber: number;
  readonly toolName: string;
  readonly status: 'running' | 'completed' | 'failed' | 'timed_out' | 'interrupted';
  readonly durationMs: number | null;
  readonly summary: string;
  readonly errorCode: string | null;
  readonly attempt: number | null;
  readonly workspaceRevision: number | null;
  readonly createdAt: string;
  readonly completedAt: string | null;
}
export interface AgentStepHistory extends Page<AgentStepSummary> {
  readonly runId: string;
  readonly workspaceId: string;
  readonly attempt: number;
  readonly workspaceRevision: number;
  /** No persisted snapshot exists yet; a workspace metadata revision is not a snapshot. */
  readonly snapshotRevision: null;
  readonly throughStep: number;
  readonly verification: {
    readonly state: 'current' | 'missing' | 'stale' | 'not_run';
    readonly checks: readonly VerifiedCheck[];
  };
}
export interface CreateAgentWorkspace { readonly name?: string; readonly source: { readonly kind: 'blank' } }
export interface CreateAgentRun {
  readonly workspaceId: string;
  readonly task: string;
  readonly mode?: AgentMode;
  readonly runtime?: 'cloud';
  readonly modelId?: 'giga-agent-default';
}
export interface CreateAgentMessage { readonly content: string }
export interface AgentWorkspaceResponse { readonly workspace: AgentWorkspace }
export interface AgentRunResponse { readonly run: AgentRun }
export interface AgentMessageResponse { readonly message: AgentMessage }

export const AGENT_CAPABILITY_NAMES: readonly [
  'workspaceManagement', 'runAdmission', 'runHistory', 'runExecution',
  'ask', 'plan', 'execute', 'durableMessages', 'followUp', 'eventReplay',
  'cancellation', 'sandboxFiles', 'artifacts', 'artifactDownload', 'externalApproval', 'cloudRuntime'
];
export type AgentCapabilityName = typeof AGENT_CAPABILITY_NAMES[number];
export type AgentCapabilityReason = 'runtime_unavailable' | 'not_implemented' | 'unknown';
export type AgentCapability =
  | { readonly available: true }
  | { readonly available: false; readonly reason: AgentCapabilityReason };
export interface AgentCapabilities {
  readonly schemaVersion: 1;
  readonly capabilities: Readonly<Record<AgentCapabilityName, AgentCapability>>;
}
export interface RuntimeSchema<T> { parse(value: unknown): T }
export const agentStepHistorySchema: RuntimeSchema<AgentStepHistory>;
export const agentWorkspaceSchema: RuntimeSchema<AgentWorkspace>;
export const agentRunSchema: RuntimeSchema<AgentRun>;
export const agentMessageSchema: RuntimeSchema<AgentMessage>;
export const agentApprovalMetadataSchema: RuntimeSchema<AgentApprovalMetadata>;
export const agentApprovalSchema: RuntimeSchema<AgentApproval>;
/** Requires all known metadata; projects public fields and tolerates additive fields. */
export const agentCapabilitiesSchema: RuntimeSchema<AgentCapabilities>;
/** Consumer boundary: missing/malformed/unknown metadata disables features individually. */
export function readAgentCapabilities(value: unknown): AgentCapabilities;
export function isAgentCapabilityAvailable(value: unknown, name: AgentCapabilityName): boolean;

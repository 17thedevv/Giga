import type { AgentRun, VerifiedCheck } from '../../lib/api/agent-contract.js';

export interface PlanStep {
  readonly id: string;
  readonly stepNumber: number;
  readonly title: string;
  readonly description: string;
  readonly status: 'completed' | 'running' | 'pending' | 'failed';
}

export interface TimelineEvent {
  readonly id: string;
  readonly timestamp: string;
  readonly category: string;
  readonly label: string;
  readonly detail?: string;
  readonly status: 'completed' | 'running' | 'pending' | 'failed';
  readonly durationMs?: number;
}

export interface WorkspaceFileChange {
  readonly path: string;
  readonly status: 'created' | 'modified' | 'deleted';
  readonly additions?: number;
  readonly deletions?: number;
  readonly diffPreview?: string;
}

export interface AgentArtifactItem {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly size: string;
  readonly isDemo: true;
  readonly summary: string;
}

export interface ExternalApprovalRequest {
  readonly id: string;
  readonly action: string;
  readonly target: string;
  readonly risk: 'low' | 'medium' | 'high';
  readonly reason: string;
  readonly scope: string;
  readonly sideEffects: string;
  readonly status: 'pending' | 'approved' | 'rejected';
}

export interface AgentRunDetail extends AgentRun {
  readonly workspaceName: string;
  readonly plan: readonly PlanStep[];
  readonly timeline: readonly TimelineEvent[];
  readonly fileChanges: readonly WorkspaceFileChange[];
  readonly verifications: readonly VerifiedCheck[];
  readonly artifacts: readonly AgentArtifactItem[];
  readonly approvalRequest?: ExternalApprovalRequest;
  readonly isDemo: boolean;
}

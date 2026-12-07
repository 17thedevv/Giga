import type { AgentRun, AgentStatus, VerifiedCheck, VerifiedCheckOutcome } from '../../lib/api/agent-contract.js';
import type { PublicAgentRunEvent } from '../../lib/api/agent-events.js';
import { sanitizeUntrustedText } from '../../lib/security/untrusted-content.js';
import type { AgentRunDetail } from './agent-presentation-types.js';

export const MAX_VERIFICATION_STEPS = 100;
export const MAX_VERIFIED_CHECKS = 100;
export const MAX_STEP_SUMMARY_CHARS = 500;
export const MAX_STEP_DETAIL_CHARS = 4000;
export const MAX_STEP_DETAIL_LINES = 80;

export type AgentTimelineObservationPhase =
  | 'loading-capabilities'
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'complete'
  | 'paused'
  | 'unavailable'
  | 'session-expired';

export interface AgentTimelineSnapshot {
  readonly runId: string;
  readonly phase: AgentTimelineObservationPhase;
  readonly events: readonly PublicAgentRunEvent[];
  readonly olderEventsTrimmed: boolean;
  readonly hasWarning: boolean;
  readonly warningMessage: string | null;
}

export type StepLogStatus = 'running' | 'completed' | 'failed' | 'interrupted' | 'unknown';

export interface AgentStepLogItem {
  readonly id: string;
  readonly stepNumber: number | null;
  readonly sequenceStart: number;
  readonly sequenceEnd: number;
  readonly kind: 'tool' | 'plan' | 'status' | 'terminal' | 'unknown';
  readonly toolName: string;
  readonly status: StepLogStatus;
  readonly durationMs: number | null;
  readonly summary: string;
  readonly detail: string;
  readonly errorCode: string | null;
  readonly wasTruncated: boolean;
  readonly wasRedacted: boolean;
  readonly containsUnverifiedExitZeroClaim: boolean;
  readonly source: 'sse-replay' | 'demo-fixture' | 'rest-history';
}

export type VerificationVerdictKind =
  | 'verified_passed'
  | 'partial_verification'
  | 'verification_failed'
  | 'interrupted'
  | 'no_evidence'
  | 'in_progress'
  | 'unknown_status';

export interface RedactedTextResult {
  readonly text: string;
  readonly wasTruncated: boolean;
  readonly wasRedacted: boolean;
}

export interface AgentVerificationEvidenceModel {
  readonly runId: string;
  readonly isDemo: boolean;
  readonly authoritativeStatus: string;
  readonly isKnownStatus: boolean;
  readonly authoritativeSummary: string | null;
  readonly authoritativeError: { readonly code: string; readonly message: string } | null;
  readonly verifiedChecks: readonly VerifiedCheck[];
  readonly checksTrimmed: boolean;
  readonly counts: {
    readonly total: number;
    readonly passed: number;
    readonly failed: number;
    readonly notRun: number;
  };
  readonly verdict: {
    readonly kind: VerificationVerdictKind;
    readonly label: string;
    readonly badgeStatus: 'success' | 'warning' | 'danger' | 'info' | 'queued';
    readonly explanation: string;
  };
  readonly steps: readonly AgentStepLogItem[];
  readonly stepsTrimmed: boolean;
  readonly totalObservedSteps: number;
  readonly stepsPaginationStatus: 'draft_pending_backend' | 'demo_local';
  readonly reconciliation: {
    readonly hasConflict: boolean;
    readonly conflictMessage: string | null;
    readonly hasUnverifiedExitZeroSignal: boolean;
    readonly historicalEventTerminalStatus: AgentStatus | null;
    readonly observationIncomplete: boolean;
    readonly observationNote: string | null;
  };
}

const KNOWN_STATUSES: ReadonlySet<string> = new Set<AgentStatus>([
  'queued',
  'running',
  'awaiting_approval',
  'applying',
  'completed',
  'failed',
  'cancelled',
]);

const TERMINAL_STATUSES: ReadonlySet<string> = new Set<AgentStatus>(['completed', 'failed', 'cancelled']);

// eslint-disable-next-line no-control-regex
const ANSI_ESCAPE_PATTERN = /\u001b\[[0-9;?]*[ -/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g;
// eslint-disable-next-line no-control-regex
const UNSAFE_CONTROL_PATTERN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g;

const PRIVATE_REASONING_BLOCK_PATTERN =
  /<(?:thinking|thought|private_reasoning|reasoning_trace)>[\s\S]*?(?:<\/(?:thinking|thought|private_reasoning|reasoning_trace)>|$)/gi;
const PRIVATE_REASONING_PREFIX_PATTERN =
  /\b(?:chain[_ -]?of[_ -]?thought|private[_ -]?reasoning|internal[_ -]?reasoning|reasoning[_ -]?trace)\s*[:=][^\n]*/gi;

const LEASE_KV_PATTERN =
  /\b(lease[-_]?token|lease[-_]?id|worker[-_]?lease|worker[-_]?id|claim[-_]?token|fencing[-_]?token)\s*[:=]\s*["']?[^,\s"'<>]+/gi;
const LEASE_TOKEN_PATTERN = /\b(?:lease[_:][A-Za-z0-9._-]{6,}|worker-lease-[A-Za-z0-9._-]{4,})\b/gi;
const QUOTED_PRIVATE_METADATA_PATTERN =
  /["'](lease[-_]?token|lease[-_]?id|worker[-_]?lease|worker[-_]?id|claim[-_]?token|fencing[-_]?token|password|api[-_]?key|access[-_]?token|refresh[-_]?token|token|secret|authorization|private[-_]?reasoning|chain[-_]?of[-_]?thought|reasoning[-_]?trace)["']\s*[:=]\s*(?:"(?:\\.|[^"\\])*(?:"|$)|'(?:\\.|[^'\\])*(?:'|$)|[^,\s"'<>]+)/gi;

const UNIX_HOST_PATH_PATTERN =
  /(^|[\s"'(=:])(\/(?:var|etc|root|home|opt|srv|tmp|proc|sys|usr|private\/var)\/[^\s"'<>|]+)/g;
const WINDOWS_HOST_PATH_PATTERN =
  /(^|[\s"'(=:])((?:[A-Za-z]:[\\/]|\\\\[A-Za-z0-9._-]+\\)[^\s"'<>|]+)/g;

const EXIT_ZERO_CLAIM_PATTERN = /\b(?:exit(?:\s+code)?\s*[:=]?\s*0|exited\s+with\s+(?:code\s+)?0|0\s+(?:type\s+)?errors?|all\s+\d*\s*tests?\s+passed)\b/i;

/**
 * Strips terminal control sequences, redacts credentials, lease tokens, private reasoning,
 * and server filesystem paths, and bounds rendered lines/characters safely.
 */
export function redactAgentLogText(
  raw: string,
  maxChars = MAX_STEP_DETAIL_CHARS,
  maxLines = MAX_STEP_DETAIL_LINES
): RedactedTextResult {
  const normalized = raw.replace(/\r\n?/g, '\n');
  let cleaned = normalized
    .replace(ANSI_ESCAPE_PATTERN, '')
    .replace(UNSAFE_CONTROL_PATTERN, '');

  const beforeRedaction = cleaned;
  cleaned = cleaned
    .replace(QUOTED_PRIVATE_METADATA_PATTERN, '$1=[redacted private metadata]')
    .replace(PRIVATE_REASONING_BLOCK_PATTERN, '[private reasoning omitted]')
    .replace(PRIVATE_REASONING_PREFIX_PATTERN, '[private reasoning omitted]')
    .replace(LEASE_KV_PATTERN, '$1=[redacted lease]')
    .replace(LEASE_TOKEN_PATTERN, '[redacted lease]')
    .replace(UNIX_HOST_PATH_PATTERN, '$1[redacted server path]')
    .replace(WINDOWS_HOST_PATH_PATTERN, '$1[redacted server path]');
  cleaned = sanitizeUntrustedText(cleaned);

  const wasRedacted = cleaned !== beforeRedaction;

  const lines = cleaned.split('\n');
  let wasTruncated = false;
  let bounded = cleaned;
  if (lines.length > maxLines) {
    bounded = lines.slice(0, maxLines).join('\n');
    wasTruncated = true;
  }
  if (bounded.length > maxChars) {
    bounded = bounded.slice(0, maxChars).trimEnd();
    wasTruncated = true;
  }
  if (wasTruncated) {
    bounded = `${bounded}\n… [output truncated to client display cap]`;
  }

  return { text: bounded, wasTruncated, wasRedacted };
}

export function formatStepDuration(durationMs: number | null): string {
  if (durationMs === null || !Number.isFinite(durationMs) || durationMs < 0) return '—';
  const clamped = Math.min(Math.round(durationMs), 86_400_000);
  if (clamped < 1000) return `${clamped} ms`;
  return `${(clamped / 1000).toFixed(clamped >= 10_000 ? 1 : 2)} s`;
}

function isValidCheckOutcome(value: unknown): value is VerifiedCheckOutcome {
  return value === 'passed' || value === 'failed' || value === 'not_run';
}

function projectVerifiedChecks(
  rawChecks: readonly VerifiedCheck[] | undefined
): { checks: VerifiedCheck[]; trimmed: boolean } {
  if (!Array.isArray(rawChecks)) return { checks: [], trimmed: false };
  const trimmed = rawChecks.length > MAX_VERIFIED_CHECKS;
  const projected: VerifiedCheck[] = [];
  for (const item of rawChecks.slice(0, MAX_VERIFIED_CHECKS)) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.name !== 'string' || !item.name.trim()) continue;
    if (!isValidCheckOutcome(item.outcome)) continue;
    const safeName = redactAgentLogText(item.name.trim(), 160, 2).text;
    const safeSummary =
      typeof item.summary === 'string' && item.summary.trim().length > 0
        ? redactAgentLogText(item.summary.trim(), MAX_STEP_SUMMARY_CHARS, 8).text
        : undefined;
    projected.push({
      name: safeName,
      outcome: item.outcome,
      ...(safeSummary ? { summary: safeSummary } : {}),
    });
  }
  return { checks: projected, trimmed };
}

/**
 * Derives bounded, redacted step log items from persisted 17T-50 SSE events.
 * Does NOT assume an unconfirmed tool completion means verified run success.
 */
export function deriveStepsFromEvents(
  events: readonly PublicAgentRunEvent[],
  authoritativeStatus: string,
  timelinePhase?: AgentTimelineObservationPhase
): {
  steps: AgentStepLogItem[];
  trimmed: boolean;
  totalObserved: number;
  historicalTerminalStatus: AgentStatus | null;
} {
  const ordered = [...events].sort((a, b) => a.sequence - b.sequence);
  const items: AgentStepLogItem[] = [];
  const openToolIndices: number[] = [];
  let historicalTerminalStatus: AgentStatus | null = null;
  const runIsTerminal = TERMINAL_STATUSES.has(authoritativeStatus);
  const observationInterrupted =
    timelinePhase === 'paused' || timelinePhase === 'reconnecting' || timelinePhase === 'session-expired';

  for (const event of ordered) {
    switch (event.type) {
      case 'plan.updated': {
        const rawDetail = event.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n');
        const safeSummary = redactAgentLogText(
          `Plan updated (v${event.version}) with ${event.steps.length} step${event.steps.length === 1 ? '' : 's'}.`,
          MAX_STEP_SUMMARY_CHARS,
          4
        );
        const safeDetail = redactAgentLogText(
          rawDetail || 'No step descriptions included in plan update.',
          MAX_STEP_DETAIL_CHARS,
          MAX_STEP_DETAIL_LINES
        );
        items.push({
          id: `event-plan-${event.sequence}`,
          stepNumber: null,
          sequenceStart: event.sequence,
          sequenceEnd: event.sequence,
          kind: 'plan',
          toolName: `Plan v${event.version}`,
          status: 'completed',
          durationMs: null,
          summary: safeSummary.text,
          detail: safeDetail.text,
          errorCode: null,
          wasTruncated: safeSummary.wasTruncated || safeDetail.wasTruncated,
          wasRedacted: safeSummary.wasRedacted || safeDetail.wasRedacted,
          containsUnverifiedExitZeroClaim: false,
          source: 'sse-replay',
        });
        break;
      }

      case 'tool.started': {
        const safeName = redactAgentLogText(event.name, 120, 1);
        const idx = items.length;
        items.push({
          id: `event-tool-${event.sequence}`,
          stepNumber: event.stepNumber,
          sequenceStart: event.sequence,
          sequenceEnd: event.sequence,
          kind: 'tool',
          toolName: safeName.text,
          status: 'running',
          durationMs: null,
          summary: `Started tool "${safeName.text}" (step ${event.stepNumber}).`,
          detail: `Tool "${safeName.text}" started at event #${event.sequence}. Waiting for completion or failure record.`,
          errorCode: null,
          wasTruncated: safeName.wasTruncated,
          wasRedacted: safeName.wasRedacted,
          containsUnverifiedExitZeroClaim: false,
          source: 'sse-replay',
        });
        openToolIndices.push(idx);
        break;
      }

      case 'tool.completed': {
        const rawSummary = event.summary ?? 'Tool completed without additional summary.';
        const safeSummary = redactAgentLogText(rawSummary, MAX_STEP_SUMMARY_CHARS, 8);
        const safeDetail = redactAgentLogText(rawSummary, MAX_STEP_DETAIL_CHARS, MAX_STEP_DETAIL_LINES);
        const exitZeroClaim = EXIT_ZERO_CLAIM_PATTERN.test(rawSummary);
        const openIdx = openToolIndices.pop();
        if (openIdx !== undefined) {
          const existing = items[openIdx]!;
          items[openIdx] = {
            ...existing,
            sequenceEnd: event.sequence,
            status: 'completed',
            durationMs: event.durationMs,
            summary: safeSummary.text,
            detail: safeDetail.text,
            wasTruncated: existing.wasTruncated || safeSummary.wasTruncated || safeDetail.wasTruncated,
            wasRedacted: existing.wasRedacted || safeSummary.wasRedacted || safeDetail.wasRedacted,
            containsUnverifiedExitZeroClaim: exitZeroClaim,
          };
        } else {
          items.push({
            id: `event-tool-complete-${event.sequence}`,
            stepNumber: null,
            sequenceStart: event.sequence,
            sequenceEnd: event.sequence,
            kind: 'tool',
            toolName: 'Tool execution',
            status: 'completed',
            durationMs: event.durationMs,
            summary: safeSummary.text,
            detail: safeDetail.text,
            errorCode: null,
            wasTruncated: safeSummary.wasTruncated || safeDetail.wasTruncated,
            wasRedacted: safeSummary.wasRedacted || safeDetail.wasRedacted,
            containsUnverifiedExitZeroClaim: exitZeroClaim,
            source: 'sse-replay',
          });
        }
        break;
      }

      case 'tool.failed': {
        const safeSummary = redactAgentLogText(event.summary, MAX_STEP_SUMMARY_CHARS, 8);
        const safeDetail = redactAgentLogText(`${event.code}: ${event.summary}`, MAX_STEP_DETAIL_CHARS, MAX_STEP_DETAIL_LINES);
        const openIdx = openToolIndices.pop();
        if (openIdx !== undefined) {
          const existing = items[openIdx]!;
          items[openIdx] = {
            ...existing,
            sequenceEnd: event.sequence,
            status: 'failed',
            errorCode: event.code,
            summary: safeSummary.text,
            detail: safeDetail.text,
            wasTruncated: existing.wasTruncated || safeSummary.wasTruncated || safeDetail.wasTruncated,
            wasRedacted: existing.wasRedacted || safeSummary.wasRedacted || safeDetail.wasRedacted,
          };
        } else {
          items.push({
            id: `event-tool-fail-${event.sequence}`,
            stepNumber: null,
            sequenceStart: event.sequence,
            sequenceEnd: event.sequence,
            kind: 'tool',
            toolName: 'Tool execution',
            status: 'failed',
            durationMs: null,
            errorCode: event.code,
            summary: safeSummary.text,
            detail: safeDetail.text,
            wasTruncated: safeSummary.wasTruncated || safeDetail.wasTruncated,
            wasRedacted: safeSummary.wasRedacted || safeDetail.wasRedacted,
            containsUnverifiedExitZeroClaim: false,
            source: 'sse-replay',
          });
        }
        break;
      }

      case 'run.status': {
        if (TERMINAL_STATUSES.has(event.status)) {
          historicalTerminalStatus = event.status;
        }
        const safePhase = event.phase ? redactAgentLogText(event.phase, 120, 1) : null;
        items.push({
          id: `event-status-${event.sequence}`,
          stepNumber: null,
          sequenceStart: event.sequence,
          sequenceEnd: event.sequence,
          kind: 'status',
          toolName: `Run status · ${event.status}`,
          status:
            event.status === 'failed'
              ? 'failed'
              : event.status === 'cancelled'
                ? 'interrupted'
                : event.status === 'completed'
                  ? 'completed'
                  : 'running',
          durationMs: null,
          summary: safePhase ? `Status transitioned to ${event.status} (${safePhase.text}).` : `Status transitioned to ${event.status}.`,
          detail: safePhase
            ? `Historical status event #${event.sequence}: status=${event.status}, phase=${safePhase.text}. Always verify against authoritative GET /runs/:id.`
            : `Historical status event #${event.sequence}: status=${event.status}. Always verify against authoritative GET /runs/:id.`,
          errorCode: null,
          wasTruncated: Boolean(safePhase?.wasTruncated),
          wasRedacted: Boolean(safePhase?.wasRedacted),
          containsUnverifiedExitZeroClaim: false,
          source: 'sse-replay',
        });
        break;
      }

      case 'run.completed': {
        historicalTerminalStatus = 'completed';
        const rawSummary = event.summary ?? `Run completed event received (${event.verifiedChecks.length} check(s) listed in event).`;
        const safeSummary = redactAgentLogText(rawSummary, MAX_STEP_SUMMARY_CHARS, 8);
        const safeDetail = redactAgentLogText(rawSummary, MAX_STEP_DETAIL_CHARS, MAX_STEP_DETAIL_LINES);
        items.push({
          id: `event-completed-${event.sequence}`,
          stepNumber: null,
          sequenceStart: event.sequence,
          sequenceEnd: event.sequence,
          kind: 'terminal',
          toolName: 'Historical event · run.completed',
          status: 'completed',
          durationMs: null,
          summary: safeSummary.text,
          detail: safeDetail.text,
          errorCode: null,
          wasTruncated: safeSummary.wasTruncated || safeDetail.wasTruncated,
          wasRedacted: safeSummary.wasRedacted || safeDetail.wasRedacted,
          containsUnverifiedExitZeroClaim: false,
          source: 'sse-replay',
        });
        break;
      }

      case 'run.failed': {
        historicalTerminalStatus = 'failed';
        const safeSummary = redactAgentLogText(`${event.code}: ${event.message}`, MAX_STEP_SUMMARY_CHARS, 8);
        const safeDetail = redactAgentLogText(`${event.code}: ${event.message}`, MAX_STEP_DETAIL_CHARS, MAX_STEP_DETAIL_LINES);
        items.push({
          id: `event-failed-${event.sequence}`,
          stepNumber: null,
          sequenceStart: event.sequence,
          sequenceEnd: event.sequence,
          kind: 'terminal',
          toolName: `Historical event · run.failed (${event.code})`,
          status: 'failed',
          durationMs: null,
          errorCode: event.code,
          summary: safeSummary.text,
          detail: safeDetail.text,
          wasTruncated: safeSummary.wasTruncated || safeDetail.wasTruncated,
          wasRedacted: safeSummary.wasRedacted || safeDetail.wasRedacted,
          containsUnverifiedExitZeroClaim: false,
          source: 'sse-replay',
        });
        break;
      }

      case 'unsupported': {
        const safeName = redactAgentLogText(event.eventName, 80, 1);
        items.push({
          id: `event-unknown-${event.sequence}`,
          stepNumber: null,
          sequenceStart: event.sequence,
          sequenceEnd: event.sequence,
          kind: 'unknown',
          toolName: `Unknown event · ${safeName.text}`,
          status: 'unknown',
          durationMs: null,
          summary: `Unrecognized additive event "${safeName.text}" observed at sequence #${event.sequence}.`,
          detail: `This event type is not recognized by this frontend version and is never treated as proof of completion or verification.`,
          errorCode: null,
          wasTruncated: safeName.wasTruncated,
          wasRedacted: safeName.wasRedacted,
          containsUnverifiedExitZeroClaim: false,
          source: 'sse-replay',
        });
        break;
      }
    }
  }

  // Mark unfinished tool starts as interrupted if the run terminated or observation stalled.
  for (const openIdx of openToolIndices) {
    const existing = items[openIdx]!;
    if (runIsTerminal || observationInterrupted) {
      items[openIdx] = {
        ...existing,
        status: 'interrupted',
        summary: `Step "${existing.toolName}" started without a recorded completion or failure event.`,
        detail: runIsTerminal
          ? `Tool "${existing.toolName}" (event #${existing.sequenceStart}) had no terminal tool event before the run reached status "${authoritativeStatus}". Partial execution must not be treated as verified.`
          : `Tool "${existing.toolName}" (event #${existing.sequenceStart}) is incomplete while event observation is ${timelinePhase ?? 'interrupted'}.`,
      };
    }
  }

  const totalObserved = items.length;
  const trimmed = totalObserved > MAX_VERIFICATION_STEPS;
  const boundedSteps = trimmed ? items.slice(totalObserved - MAX_VERIFICATION_STEPS) : items;

  return {
    steps: boundedSteps,
    trimmed,
    totalObserved,
    historicalTerminalStatus,
  };
}

/** Projects Demo timeline entries through the same redaction, bounding and truthfulness pipeline. */
export function deriveStepsFromDemoTimeline(run: AgentRunDetail): {
  steps: AgentStepLogItem[];
  trimmed: boolean;
  totalObserved: number;
} {
  const items: AgentStepLogItem[] = run.timeline.map((evt, index) => {
    const rawDetail = evt.detail || evt.label;
    const safeLabel = redactAgentLogText(evt.label, MAX_STEP_SUMMARY_CHARS, 4);
    const safeDetail = redactAgentLogText(rawDetail, MAX_STEP_DETAIL_CHARS, MAX_STEP_DETAIL_LINES);
    const status: StepLogStatus =
      evt.status === 'completed'
        ? 'completed'
        : evt.status === 'failed'
          ? 'failed'
          : evt.status === 'running'
            ? run.status === 'cancelled' || run.status === 'failed'
              ? 'interrupted'
              : 'running'
            : 'interrupted';

    return {
      id: `demo-step-${evt.id}`,
      stepNumber: index + 1,
      sequenceStart: index + 1,
      sequenceEnd: index + 1,
      kind: 'tool',
      toolName: redactAgentLogText(evt.category, 80, 1).text,
      status,
      durationMs: typeof evt.durationMs === 'number' ? evt.durationMs : null,
      summary: safeLabel.text,
      detail: safeDetail.text,
      errorCode: evt.status === 'failed' ? run.error?.code ?? 'STEP_FAILED' : null,
      wasTruncated: safeLabel.wasTruncated || safeDetail.wasTruncated,
      wasRedacted: safeLabel.wasRedacted || safeDetail.wasRedacted,
      containsUnverifiedExitZeroClaim: EXIT_ZERO_CLAIM_PATTERN.test(rawDetail),
      source: 'demo-fixture',
    };
  });

  const totalObserved = items.length;
  const trimmed = totalObserved > MAX_VERIFICATION_STEPS;
  return {
    steps: trimmed ? items.slice(totalObserved - MAX_VERIFICATION_STEPS) : items,
    trimmed,
    totalObserved,
  };
}

export function buildVerificationEvidenceModel(params: {
  readonly run: AgentRun;
  readonly isDemo: boolean;
  readonly demoRun?: AgentRunDetail;
  readonly events?: readonly PublicAgentRunEvent[];
  readonly timelinePhase?: AgentTimelineObservationPhase;
  readonly timelineWarning?: string | null;
}): AgentVerificationEvidenceModel {
  const { run, isDemo, demoRun, events = [], timelinePhase, timelineWarning } = params;
  const rawStatus = String(run.status);
  const isKnownStatus = KNOWN_STATUSES.has(rawStatus);

  const rawChecks = isDemo && demoRun ? demoRun.verifications : run.result?.verifiedChecks;
  const { checks: verifiedChecks, trimmed: checksTrimmed } = projectVerifiedChecks(rawChecks);

  let passed = 0;
  let failed = 0;
  let notRun = 0;
  for (const check of verifiedChecks) {
    if (check.outcome === 'passed') passed++;
    else if (check.outcome === 'failed') failed++;
    else notRun++;
  }

  const authoritativeSummary =
    typeof run.result?.summary === 'string' && run.result.summary.trim().length > 0
      ? redactAgentLogText(run.result.summary.trim(), MAX_STEP_SUMMARY_CHARS, 10).text
      : null;

  const authoritativeError =
    run.error && typeof run.error.code === 'string' && typeof run.error.message === 'string'
      ? {
          code: redactAgentLogText(run.error.code, 80, 1).text,
          message: redactAgentLogText(run.error.message, MAX_STEP_SUMMARY_CHARS, 8).text,
        }
      : null;

  let steps: AgentStepLogItem[];
  let stepsTrimmed: boolean;
  let totalObservedSteps: number;
  let historicalEventTerminalStatus: AgentStatus | null = null;

  if (isDemo && demoRun) {
    const derived = deriveStepsFromDemoTimeline(demoRun);
    steps = derived.steps;
    stepsTrimmed = derived.trimmed;
    totalObservedSteps = derived.totalObserved;
  } else {
    const derived = deriveStepsFromEvents(events, rawStatus, timelinePhase);
    steps = derived.steps;
    stepsTrimmed = derived.trimmed;
    totalObservedSteps = derived.totalObserved;
    historicalEventTerminalStatus = derived.historicalTerminalStatus;
  }

  const hasInterruptedStep = steps.some((step) => step.status === 'interrupted');
  const hasUnverifiedExitZeroSignal =
    steps.some((step) => step.containsUnverifiedExitZeroClaim) && (verifiedChecks.length === 0 || failed > 0 || rawStatus !== 'completed');

  const hasHistoricalConflict =
    historicalEventTerminalStatus !== null &&
    (historicalEventTerminalStatus !== rawStatus ||
      (historicalEventTerminalStatus === 'completed' && rawStatus !== 'completed'));

  const conflictMessage = hasHistoricalConflict
    ? `Historical event stream reported "${historicalEventTerminalStatus}", but authoritative GET /runs/:id status is "${rawStatus}". Authoritative run state takes precedence.`
    : null;

  const observationIncomplete =
    !isDemo &&
    (timelinePhase === 'paused' ||
      timelinePhase === 'reconnecting' ||
      timelinePhase === 'unavailable' ||
      timelinePhase === 'session-expired' ||
      Boolean(timelineWarning));

  const observationNote = timelineWarning
    ? redactAgentLogText(timelineWarning, MAX_STEP_SUMMARY_CHARS, 4).text
    : timelinePhase === 'reconnecting'
      ? 'Event replay is reconnecting; step list may be incomplete until reconciled.'
      : timelinePhase === 'paused'
        ? 'Event observation paused before full replay confirmation; authoritative GET /runs/:id governs terminal state.'
        : timelinePhase === 'unavailable'
          ? 'Event replay is unavailable from the backend; only authoritative GET /runs/:id metadata is shown.'
          : timelinePhase === 'session-expired'
            ? 'Session expired while observing run events. Sign in again to refresh.'
            : null;

  let verdict: AgentVerificationEvidenceModel['verdict'];
  if (!isKnownStatus) {
    verdict = {
      kind: 'unknown_status',
      label: `Unknown status (${redactAgentLogText(rawStatus, 40, 1).text})`,
      badgeStatus: 'warning',
      explanation: 'The backend reported an unrecognized run status. Giga does not interpret unknown statuses as verified success.',
    };
  } else if (rawStatus === 'failed' || failed > 0) {
    verdict = {
      kind: 'verification_failed',
      label: failed > 0 ? 'Verification failed' : 'Run failed',
      badgeStatus: 'danger',
      explanation:
        failed > 0
          ? `${failed} authoritative verification check${failed === 1 ? '' : 's'} failed. Review failed checks and step details before trusting any output.`
          : authoritativeError
            ? `Run failed with ${authoritativeError.code}. No verified success outcome is claimed.`
            : 'Run terminated in failed state without verified passing checks.',
    };
  } else if (rawStatus === 'cancelled') {
    verdict = {
      kind: 'interrupted',
      label: 'Interrupted (cancelled)',
      badgeStatus: 'warning',
      explanation: 'This run was cancelled before completion. Partial step logs are shown for auditability only.',
    };
  } else if (rawStatus === 'completed') {
    if (verifiedChecks.length === 0) {
      verdict = {
        kind: 'no_evidence',
        label: 'No verification evidence',
        badgeStatus: 'warning',
        explanation: hasUnverifiedExitZeroSignal
          ? 'Step output contains "exit 0" or pass-like text, but the backend reported no authoritative verifiedChecks. Giga never marks a run verified from log text alone.'
          : 'The run reached completed status, but the backend returned no verifiedChecks evidence.',
      };
    } else if (notRun > 0) {
      verdict = {
        kind: 'partial_verification',
        label: 'Partial verification',
        badgeStatus: 'warning',
        explanation: `${passed} check${passed === 1 ? '' : 's'} passed, ${notRun} check${notRun === 1 ? '' : 's'} reported as not run. Review omitted checks before accepting output.`,
      };
    } else {
      verdict = {
        kind: 'verified_passed',
        label: isDemo ? 'Verified (Demo fixture)' : 'Verified checks passed',
        badgeStatus: 'success',
        explanation: isDemo
          ? `All ${passed} simulated Demo verification checks passed. Demo fixtures do not prove real Cloud sandbox execution.`
          : `Authoritative GET /runs/:id confirmed completed status with ${passed} passing verification check${passed === 1 ? '' : 's'}.`,
      };
    }
  } else if (hasInterruptedStep || observationIncomplete) {
    verdict = {
      kind: 'interrupted',
      label: 'Observation incomplete',
      badgeStatus: 'warning',
      explanation: `Run is currently "${rawStatus}", and live step observation is incomplete or interrupted. Refresh the run to verify authoritative state.`,
    };
  } else {
    verdict = {
      kind: 'in_progress',
      label: `In progress (${rawStatus})`,
      badgeStatus: 'info',
      explanation: 'Run has not reached an authoritative terminal status yet. Intermediate step events are not final verification evidence.',
    };
  }

  return {
    runId: run.id,
    isDemo,
    authoritativeStatus: rawStatus,
    isKnownStatus,
    authoritativeSummary,
    authoritativeError,
    verifiedChecks,
    checksTrimmed,
    counts: { total: verifiedChecks.length, passed, failed, notRun },
    verdict,
    steps,
    stepsTrimmed,
    totalObservedSteps,
    stepsPaginationStatus: isDemo ? 'demo_local' : 'draft_pending_backend',
    reconciliation: {
      hasConflict: hasHistoricalConflict,
      conflictMessage,
      hasUnverifiedExitZeroSignal,
      historicalEventTerminalStatus,
      observationIncomplete,
      observationNote,
    },
  };
}

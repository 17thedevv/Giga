import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AgentRun, AgentStepHistory } from '../../lib/api/agent-contract.js';
import type { PublicAgentRunEvent } from '../../lib/api/agent-events.js';
import type { AgentRunDetail } from './agent-presentation-types.js';
import {
  buildVerificationEvidenceModel,
  formatStepDuration,
  MAX_VERIFICATION_STEPS,
  MAX_VERIFIED_CHECKS,
  redactAgentLogText,
  type AgentStepLogItem,
  type AgentTimelineObservationPhase,
  type StepLogStatus,
} from './agent-verification-model.js';
import { Alert } from '../../components/Alert.js';
import { Badge } from '../../components/Badge.js';
import { Button } from '../../components/Button.js';
import { CheckIcon, ClockIcon, ShieldIcon, SpinnerIcon, XIcon } from '../../components/Icons.js';

export interface AgentVerificationPanelProps {
  readonly run: AgentRun;
  readonly isDemo: boolean;
  readonly demoRun?: AgentRunDetail;
  readonly events?: readonly PublicAgentRunEvent[];
  readonly timelinePhase?: AgentTimelineObservationPhase;
  readonly timelineWarning?: string | null;
  readonly onRefreshRun?: () => void;
  readonly history?: AgentStepHistory;
}

function stepStatusBadge(status: StepLogStatus): { label: string; badge: 'success' | 'warning' | 'danger' | 'info' | 'queued' } {
  switch (status) {
    case 'completed':
      return { label: 'Completed', badge: 'success' };
    case 'failed':
      return { label: 'Failed', badge: 'danger' };
    case 'interrupted':
      return { label: 'Interrupted', badge: 'warning' };
    case 'running':
      return { label: 'Running', badge: 'info' };
    case 'unknown':
      return { label: 'Unknown', badge: 'queued' };
  }
}

export const AgentVerificationPanel: React.FC<AgentVerificationPanelProps> = ({
  run,
  isDemo,
  demoRun,
  events = [],
  timelinePhase,
  timelineWarning,
  onRefreshRun,
  history,
}) => {
  const model = useMemo(
    () => {
      const durable = history?.runId === run.id && history.workspaceId === run.workspaceId ? history : undefined;
      const checkedRun = durable ? { ...run, result: {
        summary: run.result?.summary ?? '', artifactIds: run.result?.artifactIds ?? [],
        verifiedChecks: durable.verification.state === 'current' ? durable.verification.checks : [],
      } } : run;
      const base = buildVerificationEvidenceModel({
        run: checkedRun,
        isDemo,
        demoRun,
        events,
        timelinePhase,
        timelineWarning,
      });
      if (!durable) return base;
      const steps: AgentStepLogItem[] = durable.items.slice(0, MAX_VERIFICATION_STEPS).map(s => ({
        id: `durable-${s.attempt ?? 'legacy'}-${s.stepNumber}`, stepNumber: s.stepNumber,
        sequenceStart: s.stepNumber, sequenceEnd: s.stepNumber, kind: 'tool',
        toolName: redactAgentLogText(s.toolName, 64, 1).text,
        status: s.status === 'timed_out' ? 'failed' : s.status,
        durationMs: s.durationMs, summary: redactAgentLogText(s.summary).text,
        detail: redactAgentLogText(s.summary).text, errorCode: s.errorCode,
        wasTruncated: false, wasRedacted: false, containsUnverifiedExitZeroClaim: false, source: 'rest-history',
      }));
      return { ...base, verdict: { ...base.verdict, explanation: base.verdict.explanation.replace('Authoritative GET /runs/:id confirmed completed status', 'Current durable evidence confirms completed status') }, steps, stepsTrimmed: durable.items.length > MAX_VERIFICATION_STEPS, totalObservedSteps: durable.items.length };
    },
    [run, isDemo, demoRun, events, timelinePhase, timelineWarning, history]
  );

  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const stepButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Reset selected step cleanly when run switches
  useEffect(() => {
    setSelectedStepId(null);
  }, [run.id]);

  // Ensure selectedStepId still exists if the capped window drops old items
  const selectedStep: AgentStepLogItem | null = useMemo(() => {
    if (!selectedStepId) return null;
    return model.steps.find((item) => item.id === selectedStepId) ?? null;
  }, [model.steps, selectedStepId]);

  const closeDrawer = () => {
    const previousId = selectedStepId;
    setSelectedStepId(null);
    if (previousId) {
      stepButtonRefs.current[previousId]?.focus();
    }
  };

  const handleStepKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = model.steps.length;
    if (count === 0) return;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown') {
      nextIndex = (index + 1) % count;
    } else if (event.key === 'ArrowUp') {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = count - 1;
    } else if (event.key === 'Escape' && selectedStepId) {
      event.preventDefault();
      closeDrawer();
      return;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const target = model.steps[nextIndex];
    if (target) {
      setSelectedStepId(target.id);
      stepButtonRefs.current[target.id]?.focus();
    }
  };

  return (
    <section
      className="g-agent-verify"
      aria-labelledby="agent-verification-heading"
      data-testid="verification-section"
    >
      <header className="g-agent-verify__header">
        <div>
          <div className="g-agent-verify__title-row">
            <h2 id="agent-verification-heading">Verification Evidence &amp; Step Logs</h2>
            {model.isDemo && (
              <Badge status="demo" data-testid="verification-demo-badge">
                Demo Simulation
              </Badge>
            )}
            <Badge status={model.verdict.badgeStatus} data-testid="verification-verdict-badge">
              {model.verdict.label}
            </Badge>
          </div>
          <p className="g-agent-verify__subtitle" data-testid="verification-verdict-explanation">
            {model.verdict.explanation}
          </p>
        </div>

        {onRefreshRun && (
          <Button
            size="sm"
            variant="outline"
            onClick={onRefreshRun}
            data-testid="verification-refresh-btn"
          >
            Reconcile status
          </Button>
        )}
      </header>

      {/* Authoritative state vs historical event separation banner */}
      <div className="g-agent-verify__authority-bar" data-testid="verification-authority-summary">
        <span>
          <ShieldIcon size={14} aria-hidden="true" />
          Authoritative status (<code>GET /runs/:id</code>):{' '}
          <strong data-testid="verification-authoritative-status">{model.authoritativeStatus}</strong>
        </span>
        <span data-testid="verification-counts-summary">
          {model.counts.total === 0
            ? '0 verified checks reported'
            : `${model.counts.passed} passed · ${model.counts.failed} failed · ${model.counts.notRun} not run`}
        </span>
      </div>

      {model.reconciliation.hasConflict && model.reconciliation.conflictMessage && (
        <div className="g-agent-verify__alert" data-testid="verification-conflict-alert">
          <Alert
            type="warning"
            title="Historical event differs from authoritative run state"
            message={model.reconciliation.conflictMessage}
          />
        </div>
      )}

      {model.reconciliation.hasUnverifiedExitZeroSignal && (
        <div className="g-agent-verify__alert" data-testid="verification-exit-zero-warning">
          <Alert
            type="warning"
            title="Log text is not authoritative verification"
            message='Observed step output contains "exit 0" or pass-like text, but authoritative backend verification checks did not confirm success. Never treat raw tool summaries as verified completion.'
          />
        </div>
      )}

      {model.reconciliation.observationIncomplete && model.reconciliation.observationNote && (
        <div className="g-agent-verify__alert" data-testid="verification-observation-note">
          <Alert type="info" message={model.reconciliation.observationNote} />
        </div>
      )}

      {/* Authoritative Verified Checks */}
      <div className="g-agent-verify__block" data-testid="verification-checks-block">
        <div className="g-agent-verify__block-head">
          <h3>Authoritative Build &amp; Test Checks</h3>
          {model.checksTrimmed && (
            <span className="g-agent-verify__cap-note" data-testid="verification-checks-capped">
              Showing first {MAX_VERIFIED_CHECKS} checks
            </span>
          )}
        </div>

        {model.verifiedChecks.length === 0 ? (
          <div className="g-agent-verify__empty" data-testid="empty-verification-message">
            {model.authoritativeStatus === 'failed'
              ? 'No verification checks passed — this run ended in a failed state.'
              : model.authoritativeStatus === 'cancelled'
                ? 'No final verification evidence — this run was cancelled before verification completed.'
                : 'No verification evidence recorded for this task.'}
          </div>
        ) : (
          <div className="g-agent-verify__checks" data-testid="verification-checks-list">
            {model.verifiedChecks.map((check, index) => (
              <div
                key={`${check.name}-${index}`}
                className="g-agent-verify__check-row"
                data-testid={`verification-check-${index}`}
              >
                <div className="g-agent-verify__check-main">
                  <div className="g-agent-verify__check-name">
                    {check.outcome === 'passed' && <CheckIcon size={15} style={{ color: 'var(--giga-success)' }} />}
                    {check.outcome === 'failed' && <XIcon size={15} style={{ color: 'var(--giga-danger)' }} />}
                    {check.outcome === 'not_run' && <ClockIcon size={15} style={{ color: 'var(--giga-text-muted)' }} />}
                    <strong>{check.name}</strong>
                  </div>
                  {check.summary && <p className="g-agent-verify__check-summary">{check.summary}</p>}
                </div>

                <span
                  className={`g-agent-verify__outcome g-agent-verify__outcome--${check.outcome}`}
                  data-testid={`verification-status-${index}`}
                >
                  {check.outcome === 'passed' ? 'Passed' : check.outcome === 'failed' ? 'Failed' : 'Not Run'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Step List + Detail Drawer */}
      <div className="g-agent-verify__block" data-testid="verification-steps-block">
        <div className="g-agent-verify__block-head">
          <div>
            <h3>Observed Steps &amp; Safe Tool Logs</h3>
            <p className="g-agent-verify__muted">
              Select a step to inspect redacted summaries and timing. Sensitive stdout, lease tokens, private reasoning, and server paths are redacted or omitted.
            </p>
          </div>
          {model.stepsTrimmed && (
            <span className="g-agent-verify__cap-note" data-testid="verification-steps-capped">
              Showing newest {MAX_VERIFICATION_STEPS} of {model.totalObservedSteps} steps
            </span>
          )}
        </div>

        {/* Feature-gated GET /steps pagination notice in Real mode */}
        {model.stepsPaginationStatus === 'draft_pending_backend' && !history && (
          <div className="g-agent-verify__draft-gate" data-testid="steps-pagination-draft-gate">
            <span>
              <strong>Paginated step-history API pending (Draft / 17T-77):</strong>{' '}
              <code>GET /api/v1/agent/runs/:id/steps</code> is not yet implemented by the backend. Steps below are derived
              strictly from supported <code>GET /runs/:id</code> and persisted <code>17T-50</code> SSE events (no Mock fallback).
            </span>
            <Button size="sm" variant="outline" disabled data-testid="load-more-steps-disabled-btn">
              Load older steps (Pending API)
            </Button>
          </div>
        )}

        {model.steps.length === 0 ? (
          <div className="g-agent-verify__empty" data-testid="verification-steps-empty">
            {model.reconciliation.observationIncomplete
              ? 'No step logs available while event replay is unavailable or incomplete.'
              : 'No tool or execution steps have been observed for this run yet.'}
          </div>
        ) : (
          <div className="g-agent-verify__split">
            <ul
              className="g-agent-verify__step-list"
              aria-label="Observed agent steps"
              data-testid="verification-steps-list"
            >
              {model.steps.map((step, index) => {
                const isSelected = selectedStep?.id === step.id;
                const badge = stepStatusBadge(step.status);
                return (
                  <li key={step.id}>
                    <button
                      ref={(node) => {
                        stepButtonRefs.current[step.id] = node;
                      }}
                      type="button"
                      className={`g-agent-verify__step-btn${isSelected ? ' is-selected' : ''}`}
                      aria-pressed={isSelected}
                      aria-controls="agent-step-detail-drawer"
                      onClick={() => setSelectedStepId(step.id)}
                      onKeyDown={(event) => handleStepKeyDown(event, index)}
                      data-testid={`agent-step-item-${index}`}
                      data-step-status={step.status}
                    >
                      <div className="g-agent-verify__step-top">
                        <span className="g-agent-verify__step-name">
                          {step.status === 'running' && <SpinnerIcon size={13} aria-hidden="true" />}
                          <strong>
                            {step.stepNumber !== null ? `Step ${step.stepNumber} · ` : ''}
                            {step.toolName}
                          </strong>
                        </span>
                        <Badge status={badge.badge} showDot={false}>
                          {badge.label}
                        </Badge>
                      </div>
                      <p className="g-agent-verify__step-summary">{step.summary}</p>
                      <div className="g-agent-verify__step-meta">
                        <span>Duration: {formatStepDuration(step.durationMs)}</span>
                        <span>
                          {step.source === 'rest-history' ? 'Durable step' : 'Event'} #{step.sequenceStart}
                          {step.sequenceEnd !== step.sequenceStart ? `–#${step.sequenceEnd}` : ''}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            <aside
              id="agent-step-detail-drawer"
              className="g-agent-verify__drawer"
              aria-label="Step detail drawer"
              data-testid="agent-step-detail-drawer"
              onKeyDown={(event) => {
                if (event.key === 'Escape' && selectedStep) {
                  event.preventDefault();
                  closeDrawer();
                }
              }}
            >
              {selectedStep ? (
                <div className="g-agent-verify__drawer-body">
                  <div className="g-agent-verify__drawer-head">
                    <div>
                      <h4 data-testid="step-drawer-title">
                        {selectedStep.stepNumber !== null ? `Step ${selectedStep.stepNumber}: ` : ''}
                        {selectedStep.toolName}
                      </h4>
                      <div className="g-agent-verify__drawer-badges">
                        <Badge status={stepStatusBadge(selectedStep.status).badge} data-testid="step-drawer-status">
                          {stepStatusBadge(selectedStep.status).label}
                        </Badge>
                        <span className="g-agent-verify__muted" data-testid="step-drawer-duration">
                          Duration: {formatStepDuration(selectedStep.durationMs)}
                        </span>
                        {selectedStep.source === 'demo-fixture' && (
                          <Badge status="demo" showDot={false}>
                            Demo
                          </Badge>
                        )}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={closeDrawer}
                      aria-label="Close step detail drawer"
                      data-testid="step-drawer-close-btn"
                    >
                      <XIcon size={15} />
                      Close
                    </Button>
                  </div>

                  {selectedStep.errorCode && (
                    <div className="g-agent-verify__drawer-flag" data-testid="step-drawer-error-code">
                      Error code: <code>{selectedStep.errorCode}</code>
                    </div>
                  )}

                  {selectedStep.wasRedacted && (
                    <div className="g-agent-verify__drawer-flag" data-testid="step-drawer-redacted-notice">
                      Sensitive tokens, lease identifiers, private reasoning, or server paths were redacted from this output.
                    </div>
                  )}

                  {selectedStep.wasTruncated && (
                    <div className="g-agent-verify__drawer-flag" data-testid="step-drawer-truncated-notice">
                      Long step output was capped to preserve client responsiveness.
                    </div>
                  )}

                  {selectedStep.containsUnverifiedExitZeroClaim && (
                    <div className="g-agent-verify__drawer-flag" data-testid="step-drawer-exit-zero-note">
                      Note: Log text mentioning &ldquo;exit 0&rdquo; or passing checks is informational only; authoritative verification comes strictly from <code>GET /runs/:id</code>.
                    </div>
                  )}

                  <div className="g-agent-verify__drawer-log">
                    <span className="g-agent-verify__drawer-label">Safe summary &amp; log excerpt</span>
                    <pre data-testid="step-drawer-detail-text">{selectedStep.detail}</pre>
                  </div>
                </div>
              ) : (
                <div className="g-agent-verify__drawer-empty" data-testid="step-drawer-empty">
                  Select a step from the list to inspect its safe summary, duration, status, and redaction metadata.
                </div>
              )}
            </aside>
          </div>
        )}
      </div>
    </section>
  );
};

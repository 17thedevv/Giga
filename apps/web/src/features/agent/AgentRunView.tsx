import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from '../../app/router.js';
import { useApiMode } from '../../app/context/ApiModeContext.js';
import { AgentRealRunView } from './AgentRealViews.js';
import {
  workspaceFixtureStore,
  isDemoApprovalPending,
  type ExternalApprovalRequest,
  type AgentRunDetail,
} from './workspace-fixtures.js';
import { getDemoWorkspaceSnapshot } from './agent-file-fixtures.js';
import { AgentFileExplorer } from './AgentFileExplorer.js';
import { AgentChangeReview } from './AgentChangeReview.js';
import { AgentVerificationPanel } from './AgentVerificationPanel.js';
import { getDemoAgentDiffFixtures } from './agent-diff-fixtures.js';
import { Badge } from '../../components/Badge.js';
import { Button } from '../../components/Button.js';
import { Alert } from '../../components/Alert.js';
import {
  ArrowLeftIcon,
  CheckIcon,
  XIcon,
  SpinnerIcon,
  ShieldIcon,
  DownloadIcon,
} from '../../components/Icons.js';

const DemoAgentRunView: React.FC = () => {
  const { params, navigate } = useRouter();
  const runId = params.runId;

  const [run, setRun] = useState<AgentRunDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'plan' | 'timeline' | 'files' | 'changes' | 'verification' | 'artifacts'>('plan');

  const [selection, setSelection] = useState<{ request: ExternalApprovalRequest; decision: 'approve' | 'reject' } | null>(null);
  const [expiryReached, setExpiryReached] = useState(false);
  const [fingerprint, setFingerprint] = useState<{ request: ExternalApprovalRequest; value: string } | null>(null);
  const confirmBackRef = useRef<HTMLButtonElement>(null);
  const approvalStatusRef = useRef<HTMLDivElement>(null);
  const actionRef = useRef<HTMLButtonElement | null>(null);
  const approval = run?.approvalRequest;
  const demoSnapshot = useMemo(() => run ? getDemoWorkspaceSnapshot(run.workspaceId) : null, [run?.workspaceId]);

  useEffect(() => {
    const found = runId ? workspaceFixtureStore.getRun(runId) : null;
    setRun(found ?? null);
    setErrorBanner(found ? null : 'Run not found in workspace session.');
    setSelection(null);
    setIsLoading(false);
  }, [runId]);

  useEffect(() => {
    setExpiryReached(false);
    if (!approval?.expiresAt || !isDemoApprovalPending(approval)) return;
    const timeout = window.setTimeout(() => setExpiryReached(true), Date.parse(approval.expiresAt) - Date.now());
    return () => window.clearTimeout(timeout);
  }, [approval]);

  useEffect(() => {
    if (!approval?.expiresAt || !globalThis.crypto?.subtle) return;
    const { action, target, scope, sideEffects, expiresAt } = approval;
    const encoded = new TextEncoder().encode(JSON.stringify([action, target, scope, sideEffects, expiresAt]));
    let current = true;
    void globalThis.crypto.subtle.digest('SHA-256', encoded).then(digest => {
      if (!current) return;
      const value = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      setFingerprint({ request: approval, value });
    }).catch(() => { /* The demo still shows the complete descriptor. */ });
    return () => { current = false; };
  }, [approval]);

  useEffect(() => {
    if (selection) {
      confirmBackRef.current?.focus();
    } else if (actionRef.current) {
      const action = actionRef.current;
      actionRef.current = null;
      if (action.isConnected) action.focus();
      else approvalStatusRef.current?.focus();
    }
  }, [selection]);

  const handleCancel = () => {
    if (!run || run.id !== runId) return;
    const updated = workspaceFixtureStore.cancelDemoRun(run.id);
    if (updated) {
      setSelection(null);
      setRun({ ...updated });
    }
  };

  const openConfirmation = (button: HTMLButtonElement, decision: 'approve' | 'reject') => {
    if (!approval || !isDemoApprovalPending(approval) || run?.id !== runId) return;
    actionRef.current = button;
    setSelection({ request: approval, decision });
  };

  const dismissConfirmation = () => {
    setSelection(null);
  };

  const handleApprovalDecision = () => {
    if (!run || run.id !== runId || !selection) return;
    const updated = workspaceFixtureStore.decideApproval(run.id, selection.request, selection.decision);
    setSelection(null);
    if (updated) {
      setRun({ ...updated });
      setErrorBanner(null);
    } else {
      setRun(workspaceFixtureStore.getRun(run.id) ?? null);
      setErrorBanner('The demo approval changed or expired. Review the current request.');
    }
  };

  if (isLoading) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: 'var(--giga-text-muted, #94A3B8)',
          gap: '12px',
        }}
        data-testid="agent-run-loading"
      >
        <SpinnerIcon size={24} />
        <span style={{ fontSize: '14px' }}>Loading workspace run...</span>
      </div>
    );
  }

  if (!run) {
    return (
      <div
        style={{
          padding: '32px 24px',
          maxWidth: '800px',
          margin: '0 auto',
          width: '100%',
        }}
        data-testid="agent-run-not-found"
      >
        <div style={{ marginBottom: '20px' }}>
          <Alert
            type="error"
            title="Run Not Found"
            message={errorBanner || 'The requested agent run could not be found.'}
          />
        </div>
        <Button
          variant="secondary"
          onClick={() => navigate('/agent')}
          icon={<ArrowLeftIcon size={16} />}
          data-testid="back-to-agent-manager-btn"
        >
          Back to Agent Manager
        </Button>
      </div>
    );
  }

  const isTerminal = ['completed', 'failed', 'cancelled'].includes(run.status);
  const isAwaitingApproval = run.status === 'awaiting_approval';
  const canDecide = !!approval && !expiryReached && isDemoApprovalPending(approval);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        overflowY: 'auto',
        backgroundColor: 'var(--giga-bg, #0B1220)',
        padding: '24px 20px',
      }}
      data-testid="agent-run-view"
    >
      <div style={{ maxWidth: '980px', margin: '0 auto', width: '100%' }}>
        {/* Navigation & Header Actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '20px',
          }}
        >
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/agent')}
            icon={<ArrowLeftIcon size={16} />}
            data-testid="back-to-agent-btn"
          >
            Back to Agent Manager
          </Button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {run.isDemo && (
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  backgroundColor: 'rgba(234, 88, 12, 0.15)',
                  color: '#FB923C',
                  border: '1px solid rgba(234, 88, 12, 0.4)',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  letterSpacing: '0.05em',
                }}
                data-testid="demo-run-badge"
              >
                DEMO SIMULATION
              </span>
            )}

            <Badge status={run.status} data-testid="run-status-badge" />

            {!isTerminal && (
              <Button
                size="sm"
                variant="danger"
                onClick={handleCancel}
                data-testid="cancel-run-btn"
              >
                Cancel Run
              </Button>
            )}
          </div>
        </div>

        {errorBanner && (
          <div style={{ marginBottom: '20px' }}>
            <Alert type="error" message={errorBanner} onDismiss={() => setErrorBanner(null)} />
          </div>
        )}

        {/* A. Task Overview Card */}
        <div
          className="g-card"
          style={{
            backgroundColor: 'var(--giga-surface, #111C2D)',
            border: '1px solid var(--giga-border, #1E293B)',
            borderRadius: 'var(--giga-radius-lg, 12px)',
            padding: '20px 24px',
            marginBottom: '24px',
          }}
          data-testid="task-overview-card"
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span style={{ fontSize: '13px', color: 'var(--giga-text-secondary, #94A3B8)' }}>Workspace:</span>
                <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--giga-text, #F8FAFC)' }} data-testid="run-workspace-name">
                  {run.workspaceName}
                </span>
                <span style={{ color: 'var(--giga-border, #334155)' }}>•</span>
                <span style={{ fontSize: '12px', textTransform: 'uppercase', color: 'var(--giga-primary, #3B82F6)', fontWeight: 700 }} data-testid="run-mode-badge">
                  {run.mode} Mode
                </span>
                {run.phase && (
                  <>
                    <span style={{ color: 'var(--giga-border, #334155)' }}>•</span>
                    <span style={{ fontSize: '11px', color: 'var(--giga-text-secondary, #94A3B8)', fontStyle: 'italic' }} data-testid="run-phase-indicator">
                      phase: {run.phase}
                    </span>
                  </>
                )}
              </div>
              <h2 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--giga-text, #F8FAFC)', margin: 0, lineHeight: 1.4 }} data-testid="run-task-title">
                {run.task}
              </h2>
            </div>

            <div style={{ fontSize: '12px', color: 'var(--giga-text-secondary, #94A3B8)', textAlign: 'right' }}>
              <div>Created: {new Date(run.createdAt).toLocaleTimeString()}</div>
              {run.finishedAt && <div>Finished: {new Date(run.finishedAt).toLocaleTimeString()}</div>}
            </div>
          </div>

          {/* Safe Summary / Error */}
          {run.error && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--giga-radius-md, 8px)',
                backgroundColor: 'rgba(220, 38, 38, 0.12)',
                border: '1px solid rgba(220, 38, 38, 0.35)',
                color: 'var(--giga-danger, #F87171)',
                fontSize: '13px',
                marginTop: '10px',
              }}
              data-testid="run-error-message"
            >
              <strong>Error ({run.error.code}):</strong> {run.error.message}
            </div>
          )}

          {run.result && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--giga-radius-md, 8px)',
                backgroundColor: 'var(--giga-surface-muted, #18263A)',
                border: '1px solid var(--giga-border, #1E293B)',
                fontSize: '13px',
                color: 'var(--giga-text-secondary, #CBD5E1)',
                marginTop: '10px',
                lineHeight: 1.5,
              }}
              data-testid="run-summary-text"
            >
              <strong>Summary:</strong> {run.result.summary}
            </div>
          )}
        </div>

        {/* Sensitive External Action Approval Card (when awaiting_approval) */}
        {isAwaitingApproval && approval && (
          <div
            className="g-card"
            style={{
              backgroundColor: 'rgba(217, 119, 6, 0.12)',
              border: '1px solid var(--giga-warning, #D97706)',
              borderRadius: 'var(--giga-radius-lg, 12px)',
              padding: '20px 24px',
              marginBottom: '24px',
            }}
            data-testid="approval-action-card"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <ShieldIcon size={20} style={{ color: '#F59E0B' }} />
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--giga-text, #F8FAFC)', margin: 0 }}>
                {canDecide ? 'Approval Required: Sensitive External Action' : 'External action approval'}
              </h3>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--giga-text-secondary, #CBD5E1)', marginBottom: '14px', lineHeight: 1.5 }}>
              Demo approval for an external action. Decisions are simulated.
            </p>

            <div
              style={{
                backgroundColor: 'var(--giga-surface, #111C2D)',
                border: '1px solid var(--giga-border, #1E293B)',
                borderRadius: 'var(--giga-radius-md, 8px)',
                padding: '14px',
                fontSize: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                marginBottom: '16px',
                fontFamily: 'var(--giga-font-mono, monospace)',
                overflowWrap: 'anywhere',
              }}
            >
              <div>Action: <strong>{approval.action}</strong></div>
              <div>Target: <strong>{approval.target}</strong></div>
              <div>Risk Level: <strong>{approval.risk.toUpperCase()}</strong></div>
              <div>Reason: <span>{approval.reason}</span></div>
              <div>Scope: <span>{approval.scope}</span></div>
              <div>Effect: <span>{approval.sideEffects}</span></div>
              {approval.expiresAt && <div>Expires: <time dateTime={approval.expiresAt}>{new Date(approval.expiresAt).toLocaleString()}</time></div>}
              {fingerprint?.request === approval && <div>Demo fingerprint: <code>{fingerprint.value}</code></div>}
            </div>

            {canDecide && (
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10 }}>
                <Button variant="outline" size="sm" disabled={!!selection} onClick={event => openConfirmation(event.currentTarget, 'reject')} data-testid="reject-approval-btn">
                  Reject Action
                </Button>
                <Button size="sm" disabled={!!selection} onClick={event => openConfirmation(event.currentTarget, 'approve')} data-testid="confirm-approval-btn">
                  Approve Action
                </Button>
              </div>
            )}
            {selection && (
              <section aria-labelledby="demo-approval-confirmation" style={{ marginTop: 14 }}
                onKeyDown={event => { if (event.key === 'Escape') dismissConfirmation(); }}>
                <h4 id="demo-approval-confirmation" style={{ margin: '0 0 6px' }}>{selection.decision === 'approve' ? 'Confirm demo approval' : 'Confirm demo rejection'}</h4>
                <p style={{ margin: '0 0 10px', overflowWrap: 'anywhere' }}>Target: {selection.request.target}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <Button ref={confirmBackRef} size="sm" variant="outline" onClick={dismissConfirmation}>Go back</Button>
                  <Button size="sm" disabled={!canDecide} onClick={handleApprovalDecision} data-testid="submit-demo-decision">
                    Record decision
                  </Button>
                </div>
              </section>
            )}
            <div ref={approvalStatusRef} role="status" tabIndex={-1} data-testid="demo-approval-status">
              {approval.status === 'approved' ? 'Demo approval recorded.' :
                approval.status === 'rejected' ? 'Demo rejection recorded.' :
                !canDecide ? 'Demo approval is expired or unavailable.' : ''}
            </div>
          </div>
        )}

        {/* Section Navigation Tabs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            borderBottom: '1px solid var(--giga-border, #1E293B)',
            marginBottom: '20px',
            overflowX: 'auto',
          }}
          data-testid="run-detail-tabs"
        >
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            style={{
              padding: '10px 16px',
              border: 'none',
              borderBottom: `2px solid ${activeTab === 'plan' ? 'var(--giga-primary, #3B82F6)' : 'transparent'}`,
              backgroundColor: 'transparent',
              color: activeTab === 'plan' ? 'var(--giga-text, #F8FAFC)' : 'var(--giga-text-secondary, #94A3B8)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
            data-testid="tab-plan"
          >
            Plan ({run.plan.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            style={{
              padding: '10px 16px',
              border: 'none',
              borderBottom: `2px solid ${activeTab === 'timeline' ? 'var(--giga-primary, #3B82F6)' : 'transparent'}`,
              backgroundColor: 'transparent',
              color: activeTab === 'timeline' ? 'var(--giga-text, #F8FAFC)' : 'var(--giga-text-secondary, #94A3B8)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
            data-testid="tab-timeline"
          >
            Execution Timeline ({run.timeline.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('files')}
            style={{
              padding: '10px 16px',
              border: 'none',
              borderBottom: `2px solid ${activeTab === 'files' ? 'var(--giga-primary, #3B82F6)' : 'transparent'}`,
              backgroundColor: 'transparent',
              color: activeTab === 'files' ? 'var(--giga-text, #F8FAFC)' : 'var(--giga-text-secondary, #94A3B8)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
            data-testid="tab-files"
          >
            Files (Demo)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('changes')}
            style={{
              padding: '10px 16px',
              border: 'none',
              borderBottom: `2px solid ${activeTab === 'changes' ? 'var(--giga-primary, #3B82F6)' : 'transparent'}`,
              backgroundColor: 'transparent',
              color: activeTab === 'changes' ? 'var(--giga-text, #F8FAFC)' : 'var(--giga-text-secondary, #94A3B8)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
            data-testid="tab-changes"
          >
            Workspace Changes ({run.fileChanges.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('verification')}
            style={{
              padding: '10px 16px',
              border: 'none',
              borderBottom: `2px solid ${activeTab === 'verification' ? 'var(--giga-primary, #3B82F6)' : 'transparent'}`,
              backgroundColor: 'transparent',
              color: activeTab === 'verification' ? 'var(--giga-text, #F8FAFC)' : 'var(--giga-text-secondary, #94A3B8)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
            data-testid="tab-verification"
          >
            Verification ({run.verifications.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('artifacts')}
            style={{
              padding: '10px 16px',
              border: 'none',
              borderBottom: `2px solid ${activeTab === 'artifacts' ? 'var(--giga-primary, #3B82F6)' : 'transparent'}`,
              backgroundColor: 'transparent',
              color: activeTab === 'artifacts' ? 'var(--giga-text, #F8FAFC)' : 'var(--giga-text-secondary, #94A3B8)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
            data-testid="tab-artifacts"
          >
            Artifacts ({run.artifacts.length})
          </button>
        </div>

        {/* Tab Content 1: Plan */}
        {activeTab === 'plan' && (
          <div
            className="g-card"
            style={{
              backgroundColor: 'var(--giga-surface, #111C2D)',
              border: '1px solid var(--giga-border, #1E293B)',
              borderRadius: 'var(--giga-radius-lg, 12px)',
              padding: '20px',
            }}
            data-testid="plan-section"
          >
            <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--giga-text, #F8FAFC)', marginBottom: '14px' }}>
              Structured Plan & Progress
            </h3>

            {run.plan.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: 'var(--giga-text-secondary, #94A3B8)', fontSize: '13px' }} data-testid="empty-plan-message">
                No structured plan available for this run.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }} data-testid="plan-steps-list">
                {run.plan.map((step) => (
                  <div
                    key={step.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '12px',
                      padding: '12px 14px',
                      backgroundColor: 'var(--giga-surface-muted, #18263A)',
                      borderRadius: 'var(--giga-radius-md, 8px)',
                      border: '1px solid var(--giga-border, #1E293B)',
                    }}
                    data-testid={`plan-step-${step.stepNumber}`}
                  >
                    <div style={{ marginTop: '2px' }}>
                      {step.status === 'completed' && <CheckIcon size={16} style={{ color: 'var(--giga-success, #16A34A)' }} />}
                      {step.status === 'running' && <SpinnerIcon size={16} style={{ color: 'var(--giga-primary, #3B82F6)' }} />}
                      {step.status === 'failed' && <XIcon size={16} style={{ color: 'var(--giga-danger, #EF4444)' }} />}
                      {step.status === 'pending' && <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--giga-text-secondary, #94A3B8)', margin: '4px' }} />}
                    </div>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--giga-text, #F8FAFC)' }}>
                        {step.stepNumber}. {step.title}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--giga-text-secondary, #94A3B8)', marginTop: '2px' }}>
                        {step.description}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab Content 2: Execution Timeline */}
        {activeTab === 'timeline' && (
          <div
            className="g-card"
            style={{
              backgroundColor: 'var(--giga-surface, #111C2D)',
              border: '1px solid var(--giga-border, #1E293B)',
              borderRadius: 'var(--giga-radius-lg, 12px)',
              padding: '20px',
            }}
            data-testid="timeline-section"
          >
            <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--giga-text, #F8FAFC)', marginBottom: '14px' }}>
              Activity Timeline & Generic Tool Actions
            </h3>

            {run.timeline.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: 'var(--giga-text-secondary, #94A3B8)', fontSize: '13px' }} data-testid="empty-timeline-message">
                No activity events recorded yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }} data-testid="timeline-events-list">
                {run.timeline.map((evt) => (
                  <div
                    key={evt.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      padding: '12px 14px',
                      backgroundColor: 'var(--giga-surface-muted, #18263A)',
                      borderRadius: 'var(--giga-radius-md, 8px)',
                      border: '1px solid var(--giga-border, #1E293B)',
                    }}
                    data-testid={`timeline-event-${evt.id}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: 'rgba(59, 130, 246, 0.15)',
                            color: 'var(--giga-primary, #3B82F6)',
                            fontFamily: 'monospace',
                          }}
                        >
                          {evt.category}
                        </span>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--giga-text, #F8FAFC)' }}>
                          {evt.label}
                        </span>
                      </div>
                      <span style={{ fontSize: '11px', color: 'var(--giga-text-secondary, #94A3B8)', fontFamily: 'monospace' }}>
                        {evt.timestamp} {evt.durationMs ? `(${evt.durationMs}ms)` : ''}
                      </span>
                    </div>

                    {evt.detail && (
                      <p style={{ fontSize: '12px', color: 'var(--giga-text-secondary, #94A3B8)', margin: '4px 0 0', lineHeight: 1.4 }}>
                        {evt.detail}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'files' && demoSnapshot && (
          <AgentFileExplorer key={demoSnapshot.workspaceId} snapshot={demoSnapshot} />
        )}

        {activeTab === 'changes' && (
          <AgentChangeReview
            key={`${run.workspaceId}:${run.id}`}
            fileChanges={run.fileChanges}
            fixtureValue={run.isDemo ? getDemoAgentDiffFixtures(run.id) : undefined}
          />
        )}

        {/* Tab Content 4: Verification Evidence & Step Logs (17T-55) */}
        {activeTab === 'verification' && (
          <AgentVerificationPanel
            key={`demo-verification-${run.id}`}
            run={run}
            demoRun={run}
            isDemo={run.isDemo}
          />
        )}

        {/* Tab Content 5: Artifacts */}
        {activeTab === 'artifacts' && (
          <div
            className="g-card"
            style={{
              backgroundColor: 'var(--giga-surface, #111C2D)',
              border: '1px solid var(--giga-border, #1E293B)',
              borderRadius: 'var(--giga-radius-lg, 12px)',
              padding: '20px',
            }}
            data-testid="artifacts-section"
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--giga-text, #F8FAFC)', margin: 0 }}>
                Generated Artifacts
              </h3>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  backgroundColor: 'rgba(234, 88, 12, 0.15)',
                  color: '#FB923C',
                  border: '1px solid rgba(234, 88, 12, 0.4)',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                }}
              >
                DEMO LABELED
              </span>
            </div>

            <p style={{ fontSize: '12px', color: 'var(--giga-text-secondary, #94A3B8)', marginBottom: '14px' }}>
              Simulated artifact metadata only. File downloads are not supported or advertised in Demo Mode.
            </p>

            {run.artifacts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: 'var(--giga-text-secondary, #94A3B8)', fontSize: '13px' }} data-testid="empty-artifacts-message">
                No artifacts produced for this run.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }} data-testid="artifacts-list">
                {run.artifacts.map((art) => (
                  <div
                    key={art.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px',
                      padding: '14px',
                      backgroundColor: 'var(--giga-surface-muted, #18263A)',
                      borderRadius: 'var(--giga-radius-md, 8px)',
                      border: '1px solid var(--giga-border, #1E293B)',
                    }}
                    data-testid={`artifact-item-${art.id}`}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--giga-text, #F8FAFC)', fontFamily: 'monospace' }}>
                          {art.name}
                        </span>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '1px 5px',
                            borderRadius: '3px',
                            backgroundColor: 'rgba(234, 88, 12, 0.2)',
                            color: '#FB923C',
                          }}
                        >
                          DEMO
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--giga-text-secondary, #94A3B8)', marginTop: '2px' }}>
                        {art.type} • {art.size} • {art.summary}
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      disabled
                      title="Download unavailable — Demo artifact simulation only"
                      icon={<DownloadIcon size={14} />}
                      data-testid={`download-artifact-${art.id}`}
                    >
                      Download (Demo)
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const AgentRunView: React.FC = () => {
  const { mode } = useApiMode();
  return mode === 'real' ? <AgentRealRunView /> : <DemoAgentRunView />;
};

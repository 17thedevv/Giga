import React from 'react';
import { Card } from '../../components/Card.js';
import { Badge } from '../../components/Badge.js';
import { Button } from '../../components/Button.js';
import { Alert } from '../../components/Alert.js';
import { ClockIcon, RefreshCwIcon, ShieldIcon, SpinnerIcon } from '../../components/Icons.js';
import type { ChatCredentialMode, CredentialStatus } from '../../lib/api/types.js';
import {
  formatUtcResetTimestamp,
  type ChatUsageResponse,
  type ClassifiedSettingsError,
  type PlatformAvailability,
} from './chat-usage-model.js';

export type GigaKeyUsageState =
  | { readonly kind: 'pending-backend' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly usage: ChatUsageResponse; readonly isDemo: boolean }
  | { readonly kind: 'error'; readonly error: ClassifiedSettingsError };

interface GigaKeyUsageCardProps {
  readonly state: GigaKeyUsageState;
  readonly activeMode: ChatCredentialMode;
  readonly credentialStatus: CredentialStatus | null;
  readonly onRefresh?: () => void;
  readonly onRequireLogin?: () => void;
}

function platformAvailabilityDisplay(availability: PlatformAvailability): {
  label: string;
  badgeStatus: 'success' | 'warning' | 'danger' | 'queued';
  detail: string;
} {
  switch (availability) {
    case 'available':
      return {
        label: 'Available',
        badgeStatus: 'success',
        detail: 'Giga Platform Key is available within your daily account allowance.',
      };
    case 'user_quota_exhausted':
      return {
        label: 'User quota exhausted',
        badgeStatus: 'danger',
        detail: 'Your daily Giga Platform Key allowance is exhausted until UTC midnight. Personal Gemini API Keys remain unaffected.',
      };
    case 'platform_quota_exhausted':
      return {
        label: 'Platform quota exhausted',
        badgeStatus: 'danger',
        detail: 'The shared daily Giga Platform quota is exhausted until UTC midnight. Switch to your Personal Gemini API Key if configured.',
      };
    case 'not_configured':
      return {
        label: 'Not configured',
        badgeStatus: 'warning',
        detail: 'No Giga Platform Key is configured on this deployment. Add a Personal Gemini API Key to use Chat.',
      };
  }
}

export const GigaKeyUsageCard: React.FC<GigaKeyUsageCardProps> = ({
  state,
  activeMode,
  credentialStatus,
  onRefresh,
  onRequireLogin,
}) => {
  return (
    <Card className="g-settings-card g-usage-card" data-testid="giga-key-usage-card">
      <div className="g-settings-card__head">
        <div>
          <div className="g-settings-card__title-inline">
            <h3>Giga Key Quota &amp; Usage</h3>
            {state.kind === 'ready' && state.isDemo && (
              <Badge status="demo" data-testid="usage-demo-badge">
                Demo fixture
              </Badge>
            )}
            {state.kind === 'pending-backend' && (
              <Badge status="warning" data-testid="usage-pending-badge">
                Pending 17T-93
              </Badge>
            )}
          </div>
          <p>
            Track daily Giga Platform Key allowance, UTC reset window, and Personal API Key (BYOK) request counts.
          </p>
        </div>

        {(state.kind === 'ready' || (state.kind === 'error' && state.error.retryable)) && onRefresh && (
          <Button
            size="sm"
            variant="secondary"
            icon={<RefreshCwIcon size={14} />}
            onClick={onRefresh}
            data-testid="usage-refresh-btn"
          >
            Refresh
          </Button>
        )}
      </div>

      {state.kind === 'pending-backend' && (
        <div className="g-usage-pending" data-testid="usage-pending-backend-state">
          <div className="g-usage-pending__notice">
            <ShieldIcon size={16} />
            <div>
              <strong>Real-mode usage integration is pending backend approval (Linear 17T-93 / PR #60).</strong>
              <p>
                <code>GET /api/v1/me/chat-usage</code> is not yet merged on <code>main</code>. Giga does not call
                unmerged endpoints or fall back silently to mock usage data in Real mode.
              </p>
            </div>
          </div>
          <dl className="g-settings-dl">
            <div>
              <dt>Active Chat key mode</dt>
              <dd data-testid="usage-pending-mode">
                {activeMode === 'byok' ? 'Personal Gemini API Key (BYOK)' : 'Giga Platform Key'}
              </dd>
            </div>
            <div>
              <dt>Personal key status</dt>
              <dd data-testid="usage-pending-credential-status">
                {credentialStatus ?? 'Not saved'}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {state.kind === 'loading' && (
        <div className="g-usage-loading" data-testid="usage-loading-state" role="status">
          <SpinnerIcon size={18} />
          <span>Loading Giga Key usage metadata...</span>
        </div>
      )}

      {state.kind === 'error' && (
        <div data-testid="usage-error-state">
          <Alert
            type={state.error.severity}
            title={state.error.title}
            message={state.error.message}
            action={
              state.error.requiresReauth && onRequireLogin ? (
                <Button size="sm" variant="primary" onClick={onRequireLogin} data-testid="usage-reauth-btn">
                  Sign in again
                </Button>
              ) : state.error.retryable && onRefresh ? (
                <Button size="sm" variant="secondary" onClick={onRefresh} data-testid="usage-retry-btn">
                  Retry
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      {state.kind === 'ready' && (() => {
        const { usage } = state;
        const availability = platformAvailabilityDisplay(usage.platform.availability);
        const pct = usage.platform.limit > 0
          ? Math.min(100, Math.round((usage.platform.used / usage.platform.limit) * 100))
          : 0;
        const budget = usage.demoProviderBudget;
        const budgetUnavailable =
          budget !== undefined &&
          (budget.availability === 'unavailable' ||
            budget.providerCalls.used === null ||
            budget.providerCalls.remaining === null ||
            budget.outputTokens.reserved === null ||
            budget.outputTokens.remaining === null);

        return (
          <div className="g-usage-body" data-testid="usage-ready-state">
            <div className="g-usage-summary-grid">
              <div className="g-usage-metric" data-testid="usage-platform-section">
                <div className="g-usage-metric__header">
                  <strong>Giga Platform Key (Daily UTC)</strong>
                  <Badge status={availability.badgeStatus} data-testid="usage-platform-availability-badge">
                    {availability.label}
                  </Badge>
                </div>
                <div className="g-usage-metric__numbers" data-testid="usage-platform-counts">
                  <span>{usage.platform.used} / {usage.platform.limit} used</span>
                  <strong>{usage.platform.remaining} remaining</strong>
                </div>
                <div
                  className="g-usage-progress"
                  role="progressbar"
                  aria-label="Daily Giga Platform Key usage"
                  aria-valuemin={0}
                  aria-valuemax={usage.platform.limit}
                  aria-valuenow={usage.platform.used}
                >
                  <div className="g-usage-progress__fill" style={{ width: `${pct}%` }} />
                </div>
                <p className="g-settings-muted">{availability.detail}</p>
              </div>

              <div className="g-usage-metric" data-testid="usage-byok-section">
                <div className="g-usage-metric__header">
                  <strong>Personal API Key (BYOK)</strong>
                  <Badge
                    status={usage.credentialStatus === 'valid' ? 'success' : usage.credentialStatus === 'invalid' ? 'danger' : 'queued'}
                    data-testid="usage-byok-credential-badge"
                  >
                    Key: {usage.credentialStatus}
                  </Badge>
                </div>
                <div className="g-usage-metric__numbers" data-testid="usage-byok-counts">
                  <span>{usage.byok.used} admitted requests today</span>
                  <strong>{usage.selectedMode === 'byok' ? 'Active mode' : 'Standby'}</strong>
                </div>
                <p className="g-settings-muted">
                  Personal Gemini API Key traffic is attributed separately and is not counted against Giga Platform daily or demo limits.
                </p>
              </div>
            </div>

            {budget && (
              <div className="g-usage-budget" data-testid="usage-demo-budget-section">
                <div className="g-usage-metric__header">
                  <strong>Shared Demo Provider Budget (Non-resetting)</strong>
                  <Badge
                    status={budget.availability === 'available' ? 'success' : budget.availability === 'exhausted' ? 'danger' : 'warning'}
                    data-testid="usage-demo-budget-badge"
                  >
                    {budget.availability === 'available'
                      ? 'Available'
                      : budget.availability === 'exhausted'
                        ? 'Exhausted'
                        : 'Unavailable'}
                  </Badge>
                </div>

                {budgetUnavailable ? (
                  <p className="g-settings-muted" data-testid="usage-demo-budget-unavailable">
                    Demo provider budget counters are currently unavailable or paused. Platform demo calls stay gated until reconciled; BYOK is unaffected.
                  </p>
                ) : (
                  <dl className="g-settings-dl g-usage-budget__grid" data-testid="usage-demo-budget-counts">
                    <div>
                      <dt>Provider calls</dt>
                      <dd>
                        {budget.providerCalls.used} / {budget.providerCalls.limit} used ({budget.providerCalls.remaining} remaining)
                      </dd>
                    </div>
                    <div>
                      <dt>Output token reservation</dt>
                      <dd>
                        {budget.outputTokens.reserved} / {budget.outputTokens.limit} reserved ({budget.outputTokens.remaining} remaining)
                      </dd>
                    </div>
                    <div>
                      <dt>Per-attempt output cap</dt>
                      <dd>{budget.maxOutputTokensPerAttempt} tokens</dd>
                    </div>
                  </dl>
                )}

                {budget.availability === 'exhausted' && (
                  <div style={{ marginTop: '10px' }} data-testid="usage-demo-budget-exhausted-alert">
                    <Alert
                      type="warning"
                      message="Shared platform demo calls are blocked because the acceptance budget is exhausted. Personal Gemini API Keys (BYOK) are not affected."
                    />
                  </div>
                )}
              </div>
            )}

            <div className="g-usage-footer" data-testid="usage-reset-row">
              <span className="g-usage-reset">
                <ClockIcon size={14} />
                Daily quota resets at <strong data-testid="usage-reset-time">{formatUtcResetTimestamp(usage.resetAt)}</strong>
              </span>
              <span className="g-settings-muted">
                Each admitted prompt, Retry, or Regenerate counts as one daily operation.
              </span>
            </div>
          </div>
        );
      })()}
    </Card>
  );
};

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import fixture from '../../../packages/contracts/fixtures/agent.json';
import {
  buildVerificationEvidenceModel,
  deriveStepsFromEvents,
  formatStepDuration,
  MAX_VERIFICATION_STEPS,
  redactAgentLogText,
} from '../src/features/agent/agent-verification-model.js';
import { AgentVerificationPanel } from '../src/features/agent/AgentVerificationPanel.js';
import { AgentRunView } from '../src/features/agent/AgentRunView.js';
import { ApiModeProvider } from '../src/app/context/ApiModeContext.js';
import { ThemeProvider } from '../src/app/context/ThemeContext.js';
import { AuthProvider } from '../src/app/context/AuthContext.js';
import { RouterProvider } from '../src/app/router.js';
import { ApiException, realApiClient } from '../src/lib/api/client.js';
import type { AgentCapabilities, AgentRun, AgentWorkspace } from '../src/lib/api/agent-contract.js';
import type { PublicAgentRunEvent } from '../src/lib/api/agent-events.js';

const capabilities = fixture.capabilities as AgentCapabilities;
const workspace = fixture.workspace as AgentWorkspace;
const baseRun = fixture.run as AgentRun;

function renderRealRun(initialPath: string) {
  return render(
    <ThemeProvider>
      <ApiModeProvider initialMode="real">
        <AuthProvider>
          <RouterProvider initialPath={initialPath}>
            <AgentRunView />
          </RouterProvider>
        </AuthProvider>
      </ApiModeProvider>
    </ThemeProvider>
  );
}

describe('17T-55: GigaAgent Step Logs & Verified Outcome Evidence UI', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Redaction, Sanitization & Client Log Capping', () => {
    it('redacts quoted JSON credentials, worker metadata and private reasoning in tool logs', () => {
      const values = {
        lease_token: 'synthetic-lease-value==',
        worker_id: 'synthetic-worker-value',
        api_key: 'synthetic-opaque-key-value',
        private_reasoning: 'synthetic private reasoning with spaces',
      };
      const result = redactAgentLogText(JSON.stringify(values));
      for (const value of Object.values(values)) expect(result.text).not.toContain(value);
      expect(result.wasRedacted).toBe(true);
      expect(redactAgentLogText('source=C:/private-host/project/file.ts').text).not.toContain('private-host');
    });

    it('redacts sensitive stdout credentials, lease tokens, private reasoning, server paths, and ANSI codes', () => {
      const dangerous = [
        '\u001b[31mERROR\u001b[0m key=AIzaSySecretKey1234567890123456',
        'token=ghp_SecretToken123456789012345678',
        'Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig',
        'postgres://user:pass@db.internal:5432/giga',
        'lease_token=lease-secret-999 worker_id=wrk-prod-01 lease_abcdef12345',
        '<thinking>internal chain of thought secret</thinking>',
        'chain_of_thought: do not expose this reasoning',
        'Read /var/lib/giga/runtime.env and /home/runner/work/secret.txt',
        'Windows path C:\\Users\\admin\\.ssh\\id_rsa and \\\\nas01\\secrets\\key.pem',
        'Safe relative path: src/components/TaskList.tsx',
      ].join('\n');

      const result = redactAgentLogText(dangerous);
      expect(result.wasRedacted).toBe(true);
      expect(result.text).not.toContain('\u001b[');
      expect(result.text).not.toContain('AIzaSySecretKey1234567890123456');
      expect(result.text).not.toContain('ghp_SecretToken123456789012345678');
      expect(result.text).not.toContain('eyJhbGciOiJIUzI1NiJ9');
      expect(result.text).not.toContain('postgres://user:pass');
      expect(result.text).not.toContain('lease-secret-999');
      expect(result.text).not.toContain('wrk-prod-01');
      expect(result.text).not.toContain('lease_abcdef12345');
      expect(result.text).not.toContain('internal chain of thought secret');
      expect(result.text).not.toContain('do not expose this reasoning');
      expect(result.text).not.toContain('/var/lib/giga/runtime.env');
      expect(result.text).not.toContain('/home/runner/work/secret.txt');
      expect(result.text).not.toContain('C:\\Users\\admin\\.ssh\\id_rsa');
      expect(result.text).not.toContain('\\\\nas01\\secrets\\key.pem');
      expect(result.text).toContain('[redacted lease]');
      expect(result.text).toContain('[private reasoning omitted]');
      expect(result.text).toContain('[redacted server path]');
      // Workspace-relative path stays intact for developer readability
      expect(result.text).toContain('src/components/TaskList.tsx');
    });

    it('caps oversized multiline/long outputs and bounds observed step counts', () => {
      const longLines = Array.from({ length: 120 }, (_, i) => `line ${i + 1}: ${'x'.repeat(80)}`).join('\n');
      const capped = redactAgentLogText(longLines);
      expect(capped.wasTruncated).toBe(true);
      expect(capped.text).toContain('[output truncated to client display cap]');
      expect(capped.text.length).toBeLessThanOrEqual(4100);

      const manyEvents: PublicAgentRunEvent[] = Array.from({ length: 125 }, (_, i) => ({
        sequence: i + 1,
        type: 'run.status',
        status: 'running',
        phase: `step-${i + 1}`,
      }));
      const derived = deriveStepsFromEvents(manyEvents, 'running', 'live');
      expect(derived.trimmed).toBe(true);
      expect(derived.totalObserved).toBe(125);
      expect(derived.steps).toHaveLength(MAX_VERIFICATION_STEPS);
      expect(formatStepDuration(420)).toBe('420 ms');
      expect(formatStepDuration(2150)).toBe('2.15 s');
      expect(formatStepDuration(null)).toBe('—');
    });
  });

  describe('Authoritative Verification Verdicts & Truthfulness Invariants', () => {
    it('renders passing, failed, partial (not_run), and missing verification states accurately', () => {
      // 1. All checks passed on completed run
      const passedRun: AgentRun = {
        ...baseRun,
        status: 'completed',
        error: undefined,
        result: {
          summary: 'Build and tests passed.',
          artifactIds: [],
          verifiedChecks: [
            { name: 'TypeScript', outcome: 'passed', summary: '0 type errors' },
            { name: 'Unit Tests', outcome: 'passed', summary: '24 passed' },
          ],
        },
      };
      const first = render(<AgentVerificationPanel run={passedRun} isDemo={false} />);
      expect(screen.getByTestId('verification-verdict-badge').textContent).toBe('Verified checks passed');
      expect(screen.getByTestId('verification-counts-summary').textContent).toContain('2 passed · 0 failed · 0 not run');
      expect(screen.getAllByText('Passed')).toHaveLength(2);
      first.unmount();

      // 2. Partial verification (passed + not_run)
      const partialRun: AgentRun = {
        ...passedRun,
        result: {
          summary: 'Build passed; E2E not run.',
          artifactIds: [],
          verifiedChecks: [
            { name: 'Build', outcome: 'passed', summary: 'Compiled' },
            { name: 'Browser E2E', outcome: 'not_run', summary: 'Skipped in sandbox' },
          ],
        },
      };
      const second = render(<AgentVerificationPanel run={partialRun} isDemo={false} />);
      expect(screen.getByTestId('verification-verdict-badge').textContent).toBe('Partial verification');
      expect(screen.getByTestId('verification-status-1').textContent).toBe('Not Run');
      second.unmount();

      // 3. Failed verification check even if status claims completed
      const failedCheckRun: AgentRun = {
        ...passedRun,
        result: {
          summary: 'Typecheck failed.',
          artifactIds: [],
          verifiedChecks: [
            { name: 'TypeScript', outcome: 'failed', summary: '2 errors in src/App.tsx' },
          ],
        },
      };
      const third = render(<AgentVerificationPanel run={failedCheckRun} isDemo={false} />);
      expect(screen.getByTestId('verification-verdict-badge').textContent).toBe('Verification failed');
      expect(screen.getByTestId('verification-status-0').textContent).toBe('Failed');
      third.unmount();

      // 4. Missing verification checks on completed run
      const noEvidenceRun: AgentRun = {
        ...passedRun,
        result: {
          summary: 'Finished work.',
          artifactIds: [],
          verifiedChecks: [],
        },
      };
      const fourth = render(<AgentVerificationPanel run={noEvidenceRun} isDemo={false} />);
      expect(screen.getByTestId('verification-verdict-badge').textContent).toBe('No verification evidence');
      expect(screen.getByTestId('empty-verification-message')).toBeDefined();
      fourth.unmount();
    });

    it('NEVER marks a run verified from "exit 0" tool text alone when authoritative verifiedChecks is empty', () => {
      const completedWithoutChecks: AgentRun = {
        ...baseRun,
        status: 'completed',
        error: undefined,
        result: {
          summary: 'Commands finished.',
          artifactIds: [],
          verifiedChecks: [],
        },
      };
      const events: PublicAgentRunEvent[] = [
        { sequence: 1, type: 'tool.started', name: 'run_tests', stepNumber: 1 },
        {
          sequence: 2,
          type: 'tool.completed',
          durationMs: 1340,
          summary: 'vitest exited with exit code 0: all tests passed',
        },
      ];

      render(
        <AgentVerificationPanel
          run={completedWithoutChecks}
          isDemo={false}
          events={events}
          timelinePhase="complete"
        />
      );

      expect(screen.getByTestId('verification-verdict-badge').textContent).toBe('No verification evidence');
      expect(screen.getByTestId('verification-exit-zero-warning')).toBeDefined();
      expect(screen.queryByText('Verified checks passed')).toBeNull();

      // Selecting the step opens the drawer and explicitly explains exit 0 is informational only
      fireEvent.click(screen.getByTestId('agent-step-item-0'));
      expect(screen.getByTestId('step-drawer-exit-zero-note')).toBeDefined();
      expect(screen.getByTestId('step-drawer-duration').textContent).toContain('1.34 s');
    });

    it('separates conflicting historical SSE run.completed from authoritative GET /runs/:id failed state', () => {
      const authoritativeFailed: AgentRun = {
        ...baseRun,
        status: 'failed',
        error: { code: 'VERIFICATION_FAILED', message: 'Post-run integrity check failed.' },
        result: undefined,
      };
      const staleEvents: PublicAgentRunEvent[] = [
        {
          sequence: 1,
          type: 'run.completed',
          artifactIds: [],
          verifiedChecks: [{ name: 'Old Check', outcome: 'passed' }],
          summary: 'Historical completed event',
        },
      ];

      render(
        <AgentVerificationPanel
          run={authoritativeFailed}
          isDemo={false}
          events={staleEvents}
          timelinePhase="paused"
          timelineWarning="The replay terminal event conflicts with the authoritative run status."
        />
      );

      expect(screen.getByTestId('verification-verdict-badge').textContent).toBe('Run failed');
      expect(screen.getByTestId('verification-authoritative-status').textContent).toBe('failed');
      expect(screen.getByTestId('verification-conflict-alert')).toBeDefined();
      expect(screen.getByTestId('verification-observation-note')).toBeDefined();
      expect(screen.queryByText('Verified checks passed')).toBeNull();
    });

    it('handles partial execution, cancelled runs, unknown status, and unknown SSE events safely', () => {
      // Partial execution: tool.started without completion when run is cancelled
      const cancelledRun: AgentRun = { ...baseRun, status: 'cancelled', error: undefined, result: undefined };
      const partialEvents: PublicAgentRunEvent[] = [
        { sequence: 1, type: 'tool.started', name: 'write_file', stepNumber: 1 },
        { sequence: 2, type: 'unsupported', eventName: 'future.metric_event' },
      ];

      const view = render(
        <AgentVerificationPanel
          run={cancelledRun}
          isDemo={false}
          events={partialEvents}
          timelinePhase="reconnecting"
        />
      );

      expect(screen.getByTestId('verification-verdict-badge').textContent).toBe('Interrupted (cancelled)');
      expect(screen.getByTestId('agent-step-item-0').getAttribute('data-step-status')).toBe('interrupted');
      expect(screen.getByTestId('agent-step-item-1').getAttribute('data-step-status')).toBe('unknown');
      expect(screen.getByTestId('agent-step-item-1').textContent).toContain('future.metric_event');
      view.unmount();

      // Unknown runtime status must never be coerced to success
      const weirdStatusRun = { ...baseRun, status: 'mystery_status' as unknown as AgentRun['status'] };
      const model = buildVerificationEvidenceModel({ run: weirdStatusRun, isDemo: false });
      expect(model.isKnownStatus).toBe(false);
      expect(model.verdict.kind).toBe('unknown_status');
      expect(model.verdict.badgeStatus).toBe('warning');
    });
  });

  describe('Detail Drawer Interaction, Keyboard Accessibility & HTML Safety', () => {
    it('supports keyboard navigation (ArrowDown, ArrowUp, Home, End, Escape) and renders HTML-like logs inertly', () => {
      const events: PublicAgentRunEvent[] = [
        { sequence: 1, type: 'tool.started', name: 'inspect_files', stepNumber: 1 },
        {
          sequence: 2,
          type: 'tool.completed',
          durationMs: 250,
          summary: '<script>window.__xss=1</script> checked /var/lib/secret.env',
        },
        { sequence: 3, type: 'tool.started', name: 'run_build', stepNumber: 2 },
        {
          sequence: 4,
          type: 'tool.failed',
          code: 'BUILD_ERROR',
          summary: 'Build failed with lease_token=secretLease123',
        },
      ];

      const view = render(
        <AgentVerificationPanel
          run={{ ...baseRun, status: 'failed' }}
          isDemo={false}
          events={events}
          timelinePhase="complete"
        />
      );

      expect(screen.getByTestId('step-drawer-empty')).toBeDefined();

      const step0 = screen.getByTestId('agent-step-item-0');
      const step1 = screen.getByTestId('agent-step-item-1');

      step0.focus();
      fireEvent.click(step0);
      expect(step0.getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByTestId('step-drawer-title').textContent).toContain('inspect_files');
      expect(screen.getByTestId('step-drawer-redacted-notice')).toBeDefined();
      expect(screen.getByTestId('step-drawer-detail-text').textContent).toContain('[redacted server path]');
      expect(screen.getByTestId('step-drawer-detail-text').textContent).not.toContain('/var/lib/secret.env');
      // HTML-like text rendered safely as plain text without script tag creation
      expect(view.container.querySelector('script')).toBeNull();

      // ArrowDown selects step 1 and moves focus
      fireEvent.keyDown(step0, { key: 'ArrowDown' });
      expect(step1.getAttribute('aria-pressed')).toBe('true');
      expect(document.activeElement).toBe(step1);
      expect(screen.getByTestId('step-drawer-error-code').textContent).toContain('BUILD_ERROR');
      expect(screen.getByTestId('step-drawer-detail-text').textContent).not.toContain('secretLease123');

      // Escape closes drawer and restores focus to step 1
      fireEvent.keyDown(screen.getByTestId('agent-step-detail-drawer'), { key: 'Escape' });
      expect(screen.getByTestId('step-drawer-empty')).toBeDefined();
      expect(document.activeElement).toBe(step1);
    });
  });

  describe('Real-Mode Integration, Feature-Gated GET /steps, and 401/404 Handling', () => {
    it('wires live 17T-50 SSE events into AgentVerificationPanel in Real mode, keeps GET /steps disabled, and never calls /steps or uses Mock fixtures', async () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);
      vi.spyOn(realApiClient, 'getAgentCapabilities').mockResolvedValue(capabilities);
      vi.spyOn(realApiClient, 'getAgentRun').mockResolvedValue({
        run: {
          ...baseRun,
          status: 'completed',
          error: undefined,
          result: {
            summary: 'Verified run result.',
            artifactIds: [],
            verifiedChecks: [{ name: 'TypeScript', outcome: 'passed', summary: '0 errors' }],
          },
        },
      });
      vi.spyOn(realApiClient, 'getAgentWorkspace').mockResolvedValue({ workspace });
      vi.spyOn(realApiClient, 'listAgentMessages').mockResolvedValue({ items: [], nextCursor: null });
      let emit!: (event: PublicAgentRunEvent) => void;
      vi.spyOn(realApiClient, 'streamAgentRunEvents').mockImplementation(async (_id, onEvent) => {
        emit = onEvent;
        await new Promise<void>(() => {});
      });

      renderRealRun('/agent/runs/' + baseRun.id);

      await waitFor(() => {
        expect(screen.getByTestId('verification-section')).toBeDefined();
      });

      // Feature-gated GET /steps notice shown with disabled pagination button; no Demo badge
      expect(screen.getByTestId('steps-pagination-draft-gate')).toBeDefined();
      expect((screen.getByTestId('load-more-steps-disabled-btn') as HTMLButtonElement).disabled).toBe(true);
      expect(screen.queryByTestId('verification-demo-badge')).toBeNull();

      // Emit real SSE tool events and verify step list + drawer populate dynamically
      await waitFor(() => expect(emit).toBeDefined());
      act(() => {
        emit({ sequence: 1, type: 'tool.started', name: 'typecheck', stepNumber: 1 });
        emit({ sequence: 2, type: 'tool.completed', durationMs: 620, summary: 'tsc passed cleanly' });
      });

      await waitFor(() => {
        expect(screen.getByTestId('agent-step-item-0')).toBeDefined();
      });
      fireEvent.click(screen.getByTestId('agent-step-item-0'));
      expect(screen.getByTestId('step-drawer-title').textContent).toContain('typecheck');
      expect(screen.getByTestId('step-drawer-duration').textContent).toContain('620 ms');

      // Zero direct calls to unimplemented /steps endpoint
      const calledUrls = fetchSpy.mock.calls.map((c) => String(c[0]));
      expect(calledUrls.some((url) => url.includes('/steps'))).toBe(false);
    });

    it('surfaces 401 and 404 errors honestly in Real mode without falling back to Demo verification evidence', async () => {
      vi.spyOn(realApiClient, 'getAgentRun').mockRejectedValueOnce(new ApiException(404, 'NOT_FOUND', 'Run not found'));

      const notFoundMount = renderRealRun('/agent/runs/missing-run-id');
      await waitFor(() => {
        expect(screen.getByTestId('agent-run-not-found')).toBeDefined();
      });
      expect(screen.getByTestId('agent-run-not-found').textContent).toMatch(/Run not found/i);
      expect(screen.queryByTestId('verification-section')).toBeNull();
      notFoundMount.unmount();

      vi.spyOn(realApiClient, 'getAgentRun').mockRejectedValueOnce(
        new ApiException(401, 'UNAUTHORIZED', 'Session expired')
      );
      const unauthorizedMount = renderRealRun('/agent/runs/expired-run-id');
      await waitFor(() => {
        expect(screen.getByTestId('agent-run-not-found')).toBeDefined();
      });
      expect(screen.getByTestId('agent-run-not-found').textContent).toMatch(/session has expired/i);
      expect(screen.queryByTestId('verification-demo-badge')).toBeNull();
      unauthorizedMount.unmount();
    });
  });
});

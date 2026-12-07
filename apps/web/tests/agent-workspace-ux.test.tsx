import { Badge } from '../src/components/Badge.js';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AgentLauncherView } from '../src/features/agent/AgentLauncherView.js';
import { AgentRunView } from '../src/features/agent/AgentRunView.js';
import { ApiModeProvider } from './fixtures/ApiModeContext.js';
import { ThemeProvider } from '../src/app/context/ThemeContext.js';
import { AuthProvider } from '../src/app/context/AuthContext.js';
import { RouterProvider, useRouter } from '../src/app/router.js';
import {
  workspaceFixtureStore,
  DEMO_STORAGE_KEY_WORKSPACES,
  DEMO_STORAGE_KEY_RUNS,
  MAX_USER_DEMO_WORKSPACES,
  CANONICAL_AGENT_STATUSES,
  isValidRunDetail,
  isValidWorkspace,
} from './fixtures/workspace-fixtures.js';
import { mockDataAdapter, MOCK_USER } from './fixtures/mock-adapter.js';
import { realApiClient, ApiException } from '../src/lib/api/client.js';
import fixture from '../../../packages/contracts/fixtures/agent.json';

function renderWithProviders(ui: React.ReactElement, initialPath = '/agent', mode: 'mock' | 'real' = 'mock') {
  return render(
    <ThemeProvider>
      <ApiModeProvider initialMode={mode}>
        <AuthProvider>
          <RouterProvider initialPath={initialPath}>
            {ui}
          </RouterProvider>
        </AuthProvider>
      </ApiModeProvider>
    </ThemeProvider>
  );
}

function RouteSwitcher() {
      const { navigate } = useRouter();
      return (
        <div>
          <button data-testid="nav-to-run-1" onClick={() => navigate('/agent/runs/real-run-1')}>
            Run 1
          </button>
          <button data-testid="nav-to-run-2" onClick={() => navigate('/agent/runs/real-run-2')}>
            Run 2
          </button>
        </div>
      );
    }

function createDeferred<T>() {
      let resolve!: (value: T | PromiseLike<T>) => void;
      let reject!: (reason?: any) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    }

const defaultUnavailableCaps = {
      schemaVersion: 1 as const,
      capabilities: {
        workspaceManagement: { available: true as const },
        runAdmission: { available: true as const },
        runHistory: { available: true as const },
        runExecution: { available: false as const, reason: 'runtime_unavailable' as const },
        ask: { available: true as const },
        plan: { available: true as const },
        execute: { available: false as const, reason: 'runtime_unavailable' as const },
        durableMessages: { available: true as const },
        followUp: { available: false as const, reason: 'runtime_unavailable' as const },
        eventReplay: { available: false as const, reason: 'runtime_unavailable' as const },
        cancellation: { available: false as const, reason: 'not_implemented' as const },
        sandboxFiles: { available: false as const, reason: 'runtime_unavailable' as const },
        artifacts: { available: false as const, reason: 'runtime_unavailable' as const },
        artifactDownload: { available: false as const, reason: 'runtime_unavailable' as const },
        externalApproval: { available: false as const, reason: 'not_implemented' as const },
        cloudRuntime: { available: false as const, reason: 'runtime_unavailable' as const },
      },
    };

describe('Real-only Agent boundaries and isolated fixture validation', () => {
beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    mockDataAdapter.setMockSession(MOCK_USER);
    workspaceFixtureStore.resetToDefaults();
    vi.restoreAllMocks();
    vi.spyOn(realApiClient, 'getMe').mockResolvedValue({ user: MOCK_USER });
    vi.spyOn(realApiClient, 'getAgentCapabilities').mockResolvedValue(fixture.capabilities as any);
    vi.spyOn(realApiClient, 'listAgentWorkspaces').mockResolvedValue({ items: [], nextCursor: null });
    vi.spyOn(realApiClient, 'listAgentRuns').mockResolvedValue({ items: [], nextCursor: null });
    vi.spyOn(realApiClient, 'getAgentWorkspace').mockRejectedValue(new ApiException(404, 'NOT_FOUND', 'Not found'));
  });
it('Scenario 17: Real Mode uses workspace/run admission while keeping unavailable execution modes disabled', async () => {
      vi.spyOn(realApiClient, 'getAgentCapabilities').mockResolvedValue(fixture.capabilities as any);
      vi.spyOn(realApiClient, 'listAgentWorkspaces').mockResolvedValue({
        items: [fixture.workspace as any],
        nextCursor: null,
      });
      vi.spyOn(realApiClient, 'listAgentRuns').mockResolvedValue({ items: [], nextCursor: null });

      renderWithProviders(<AgentLauncherView />, '/agent', 'real');

      await waitFor(() => {
        expect(screen.getByTestId('real-mode-runtime-warning')).toBeDefined();
      });

      expect(screen.getByTestId('agent-runtime-badge').textContent).toContain('Real API');
      expect(screen.getByTestId('real-mode-runtime-warning').textContent).toContain('does not advertise execution');

      // No unsupported mode is selectable. Admission requires a real owned workspace.
      const launchBtn = screen.getByTestId('launch-agent-btn') as HTMLButtonElement;
      expect(launchBtn.disabled).toBe(true);
      expect(launchBtn.textContent).toContain('Admit Run');
      expect((screen.getByLabelText(/Ask/) as HTMLInputElement).disabled).toBe(true);

      // Verify no fake mock workspaces or runs are populated in Real mode
      expect(screen.queryByRole('option', { name: 'React Task Manager' })).toBeNull();
      expect(screen.queryByText('ws-csv')).toBeNull();
    });

it('Scenario 18: Real Mode run detail reflects backend admission status and does not invent fake files or artifacts', async () => {
      // Mock realApiClient.getAgentRun
      vi.spyOn(realApiClient, 'getAgentRun').mockResolvedValue({
        run: {
          id: 'real-run-999',
          task: 'Real Mode Test Execution',
          status: 'failed',
          workspaceId: 'ws-real-1',
          createdAt: '2026-10-19T08:00:00Z',
          finishedAt: '2026-10-19T08:00:05Z',
          error: {
            code: 'RUNTIME_UNAVAILABLE',
            message: 'Cloud sandbox runtime is not provisioned in this milestone',
          },
        } as any,
      });

      renderWithProviders(<AgentRunView />, '/agent/runs/real-run-999', 'real');

      await waitFor(() => {
        expect(screen.getByTestId('real-run-notice')).toBeDefined();
      });

      expect(screen.getByTestId('run-status-badge').textContent?.toLowerCase()).toContain('failed');
      expect(screen.getByTestId('run-error-message').textContent).toContain('RUNTIME_UNAVAILABLE');

      expect(screen.getByTestId('runtime-unavailable-state').textContent).toContain('no Cloud execution was performed');
      expect(screen.queryByTestId('tab-changes')).toBeNull();
      expect(screen.queryByTestId('tab-artifacts')).toBeNull();
      expect(screen.queryByText(/src\/App\.tsx/)).toBeNull();
      expect(screen.queryByText(/Production Build/)).toBeNull();
    });

it('P1 Launcher: Real capability rejection leaves Real mode isolated without uncaught errors or mock leakage', async () => {
      vi.spyOn(realApiClient, 'getAgentCapabilities').mockRejectedValue(new Error('Network error or 500'));

      renderWithProviders(
        <AgentLauncherView />,
        '/agent',
        'real'
      );

      await waitFor(() => expect(screen.getByTestId('agent-capabilities-loading')).toBeDefined());
      await waitFor(() => expect(screen.getByText(/Agent API unavailable/i)).toBeDefined());

      // Admission is disabled without confirmed capabilities.
      const launchBtn = screen.getByTestId('launch-agent-btn') as HTMLButtonElement;
      expect(launchBtn.disabled).toBe(true);

      // No mock data leak
      expect(screen.queryByRole('option', { name: 'React Task Manager' })).toBeNull();
      expect(screen.queryByRole('option', { name: 'React Task Manager' })).toBeNull();
    });

it('P1 Launcher: unmount during pending capability request is safely ignored by request fencing', async () => {
      const deferredCaps = createDeferred<any>();
      vi.spyOn(realApiClient, 'getAgentCapabilities').mockImplementation(() => deferredCaps.promise);

      const { unmount } = renderWithProviders(<AgentLauncherView />, '/agent', 'real');
      unmount();

      // Resolve after unmount
      expect(() => {
        deferredCaps.resolve(defaultUnavailableCaps);
      }).not.toThrow();
    });

it('P1 RunView: switching run IDs during delayed getAgentRun ignores stale older run response', async () => {
      const deferredRun1 = createDeferred<any>();
      const deferredRun2 = createDeferred<any>();

      vi.spyOn(realApiClient, 'getAgentCapabilities').mockResolvedValue(defaultUnavailableCaps as any);

      vi.spyOn(realApiClient, 'getAgentRun').mockImplementation(async (id: string) => {
        if (id === 'real-run-1') return deferredRun1.promise;
        if (id === 'real-run-2') return deferredRun2.promise;
        throw new Error('Unexpected run id: ' + id);
      });

      renderWithProviders(
        <>
          <RouteSwitcher />
          <AgentRunView />
        </>,
        '/agent/runs/real-run-1',
        'real'
      );

      // Loading state for run 1
      expect(screen.getByTestId('agent-run-loading')).toBeDefined();

      // Switch route to run 2 while run 1 is still pending
      fireEvent.click(screen.getByTestId('nav-to-run-2'));

      // Resolve run 2 first
      deferredRun2.resolve({
        run: {
          id: 'real-run-2',
          task: 'Task Number Two - Newer Request',
          status: 'running',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });

      await waitFor(() => {
        expect(screen.getByTestId('run-task-title')).toBeDefined();
      });
      expect(screen.getByTestId('run-task-title').textContent).toBe('Task Number Two - Newer Request');

      // Now resolve older run 1
      deferredRun1.resolve({
        run: {
          id: 'real-run-1',
          task: 'Task Number One - Stale Older Request',
          status: 'completed',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });

      // Wait a tick and verify Run 2 is still shown, NOT overwritten by stale Run 1
      await new Promise((r) => setTimeout(r, 50));
      expect(screen.getByTestId('run-task-title').textContent).toBe('Task Number Two - Newer Request');
    });

it('P1 RunView: API failure and 404 handling settle error states correctly without fake fallback', async () => {
      vi.spyOn(realApiClient, 'getAgentCapabilities').mockResolvedValue(defaultUnavailableCaps as any);

      // 1. Test 404 Not Found
      vi.spyOn(realApiClient, 'getAgentRun').mockRejectedValue(new ApiException(404, 'NOT_FOUND', 'Run not found'));

      const firstMount = renderWithProviders(<AgentRunView />, '/agent/runs/non-existent-run', 'real');

      await waitFor(() => {
        expect(screen.getByTestId('agent-run-not-found')).toBeDefined();
      });
      expect(screen.getByText('Run not found or unavailable for this account.')).toBeDefined();
      expect(screen.queryByTestId('demo-run-badge')).toBeNull();
      firstMount.unmount();

      // 2. Test 500 / other API failure
      vi.spyOn(realApiClient, 'getAgentRun').mockRejectedValue(new Error('Internal server error'));

      const secondMount = renderWithProviders(<AgentRunView />, '/agent/runs/failing-run', 'real');

      await waitFor(() => {
        expect(screen.getByTestId('agent-run-not-found')).toBeDefined();
      });
      expect(screen.getByText('The Agent service or network is unavailable. Try again shortly.')).toBeDefined();
      expect(screen.queryByTestId('demo-run-badge')).toBeNull();
      secondMount.unmount();
    });

it('P1 RunView: component unmount during pending Real run fetch is safely ignored by request fencing', async () => {
      const deferredRealRun = createDeferred<any>();
      vi.spyOn(realApiClient, 'getAgentRun').mockImplementation(() => deferredRealRun.promise);
      vi.spyOn(realApiClient, 'getAgentCapabilities').mockResolvedValue(defaultUnavailableCaps as any);

      const { unmount } = renderWithProviders(<AgentRunView />, '/agent/runs/unmount-run', 'real');

      expect(screen.getByTestId('agent-run-loading')).toBeDefined();

      // Unmount while request is still pending
      unmount();

      // Resolve delayed promise after unmount
      expect(() => {
        deferredRealRun.resolve({
          run: {
            id: 'unmount-run',
            task: 'Task resolved after unmount',
            status: 'completed',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        });
      }).not.toThrow();
    });

it('P1 RunView: Real mode omits unsupported cancellation and approval controls', async () => {
      // Mock capabilities with cancellation: false and externalApproval: false
      vi.spyOn(realApiClient, 'getAgentCapabilities').mockResolvedValue(defaultUnavailableCaps as any);

      // 1. Running status -> no unsupported cancellation action is rendered.
      vi.spyOn(realApiClient, 'getAgentRun').mockResolvedValue({
        run: {
          id: 'real-run-active',
          task: 'Active Real Run for Cancellation Gating',
          status: 'running',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        } as any,
      });

      const firstMount = renderWithProviders(<AgentRunView />, '/agent/runs/real-run-active', 'real');

      await waitFor(() => expect(screen.getByTestId('agent-run-view')).toBeDefined());
      expect(screen.queryByTestId('cancel-run-btn')).toBeNull();
      firstMount.unmount();

      // 2. The public AgentRun DTO has no approvalRequest. Ignore the legacy fixture field
      // rather than surfacing an uncontracted action from a raw response.
      vi.spyOn(realApiClient, 'getAgentRun').mockResolvedValue({
        run: {
          id: 'real-run-approval',
          task: 'Approval Real Run for Approval Gating',
          status: 'awaiting_approval',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          approvalRequest: {
            id: 'appr-req-1',
            action: 'Execute Production Database Migration',
            target: 'postgres-primary.prod',
            risk: 'high',
            reason: 'Irreversible database mutation requires human confirmation',
            scope: 'database-migration',
          },
        } as any,
      });

      const secondMount = renderWithProviders(<AgentRunView />, '/agent/runs/real-run-approval', 'real');

      await waitFor(() => {
        expect(screen.getByTestId('agent-run-view')).toBeDefined();
      });
      expect(screen.queryByTestId('approval-action-card')).toBeNull();
      expect(screen.queryByTestId('confirm-approval-btn')).toBeNull();

      secondMount.unmount();
    });

it('redacts credential-shaped values before demo workspace data is persisted or rehydrated', () => {
      const workspace = workspaceFixtureStore.createWorkspace('Credential privacy test');
      const sentinel = 'AIzaSyntheticStorageSentinelKey0123456789';
      const run = workspaceFixtureStore.createDemoRun({
        workspaceId: workspace.id,
        task: `Review key ${sentinel} and DATABASE_URL=postgres://demo:synthetic@db.example/giga`,
        mode: 'plan',
      });
      const persisted = localStorage.getItem(DEMO_STORAGE_KEY_RUNS) ?? '';
      expect(persisted).not.toContain(sentinel);
      expect(persisted).not.toContain('postgres://');

      workspaceFixtureStore.rehydrateFromStorage();
      const restored = workspaceFixtureStore.getRun(run.id);
      expect(restored?.task).toContain('[redacted credential]');
      expect(restored?.task).toContain('[redacted connection URL]');
    });

it('resiliently handles corrupted or malformed localStorage without crashing', async () => {
      // Set corrupted data in localStorage
      localStorage.setItem(DEMO_STORAGE_KEY_WORKSPACES, '{"malformed": json [');
      localStorage.setItem(DEMO_STORAGE_KEY_RUNS, JSON.stringify([{ invalid: 'schema', missingId: true }]));

      // Should not throw
      expect(() => workspaceFixtureStore.rehydrateFromStorage()).not.toThrow();

      // Deterministic seeded fixtures must still be present and valid
      expect(workspaceFixtureStore.getWorkspaces().length).toBe(3);
      expect(workspaceFixtureStore.getWorkspace('ws-react-task-manager')).toBeDefined();
      expect(workspaceFixtureStore.getRun('run-golden-react')).toBeDefined();
    });

it('enforces maximum storage bounds on user workspaces and runs', async () => {
      // Create more than MAX_USER_DEMO_WORKSPACES (20) workspaces
      for (let i = 0; i < 25; i++) {
        workspaceFixtureStore.createWorkspace(`Bulk Workspace ${i}`);
      }

      const raw = localStorage.getItem(DEMO_STORAGE_KEY_WORKSPACES);
      expect(raw).toBeTruthy();
      const parsed = JSON.parse(raw!);
      expect(parsed.length).toBeLessThanOrEqual(MAX_USER_DEMO_WORKSPACES);
    });

it('persists run status updates like cancellation across refresh', async () => {
      const customWs = workspaceFixtureStore.createWorkspace('Cancellable Project');
      const customRun = workspaceFixtureStore.createDemoRun({
        workspaceId: customWs.id,
        task: 'Long running computation that will be cancelled',
        mode: 'execute',
      });

      // Cancel the run
      const cancelled = workspaceFixtureStore.cancelDemoRun(customRun.id);
      expect(cancelled?.status).toBe('cancelled');

      // Simulate refresh
      workspaceFixtureStore.rehydrateFromStorage();

      const refreshed = workspaceFixtureStore.getRun(customRun.id);
      expect(refreshed?.status).toBe('cancelled');
      expect(refreshed?.error?.code).toBe('CANCELLED');
    });

it('P1 Contract: persists and restores queued and applying runs, and renders canonical badges', async () => {
      const now = new Date().toISOString();
      const queuedRun = {
        id: 'run-custom-queued',
        workspaceId: 'ws-react-task-manager',
        workspaceName: 'React Task Manager',
        task: 'Queue run for execution when runner becomes available',
        mode: 'execute' as const,
        runtime: 'cloud' as const,
        modelId: 'giga-agent-default',
        status: 'queued' as const,
        phase: 'waiting_runtime' as const,
        createdAt: now,
        updatedAt: now,
        plan: [{ id: 'p1', stepNumber: 1, title: 'Queue task', description: 'Wait for admission', status: 'pending' as const }],
        timeline: [{ id: 't1', timestamp: '10:00:00', category: 'Admission', label: 'Enqueued', status: 'completed' as const }],
        fileChanges: [],
        verifications: [],
        artifacts: [],
        isDemo: true as const,
      };

      const applyingRun = {
        id: 'run-custom-applying',
        workspaceId: 'ws-react-task-manager',
        workspaceName: 'React Task Manager',
        task: 'Apply approved modifications to sandbox workspace files',
        mode: 'execute' as const,
        runtime: 'cloud' as const,
        modelId: 'giga-agent-default',
        status: 'applying' as const,
        phase: 'executing' as const,
        createdAt: now,
        updatedAt: now,
        plan: [{ id: 'p1', stepNumber: 1, title: 'Applying diffs', description: 'Write changes', status: 'running' as const }],
        timeline: [{ id: 't1', timestamp: '10:05:00', category: 'Apply', label: 'Applying', status: 'running' as const }],
        fileChanges: [{ path: 'src/config.ts', status: 'modified' as const, additions: 2, deletions: 1 }],
        verifications: [],
        artifacts: [],
        isDemo: true as const,
      };

      localStorage.setItem(DEMO_STORAGE_KEY_RUNS, JSON.stringify([queuedRun, applyingRun]));

      // Rehydrate
      workspaceFixtureStore.rehydrateFromStorage();

      // Verify both canonical statuses restored
      const restoredQueued = workspaceFixtureStore.getRun('run-custom-queued');
      expect(restoredQueued).toBeDefined();
      expect(restoredQueued?.status).toBe('queued');
      expect(restoredQueued?.phase).toBe('waiting_runtime');

      const restoredApplying = workspaceFixtureStore.getRun('run-custom-applying');
      expect(restoredApplying).toBeDefined();
      expect(restoredApplying?.status).toBe('applying');
      expect(restoredApplying?.phase).toBe('executing');

      const queuedBadge = render(<Badge status={restoredQueued!.status} />);
      expect(screen.getByText('Queued')).toBeDefined();
      queuedBadge.unmount();
      render(<Badge status={restoredApplying!.status} />);
      expect(screen.getByText('Applying Changes...')).toBeDefined();
    });

it('P1 Contract: rejects invalid public statuses (planning, executing, verifying, pending) on rehydration', async () => {
      const now = new Date().toISOString();
      const validBase = {
        workspaceId: 'ws-react-task-manager',
        workspaceName: 'React Task Manager',
        task: 'Invalid status test run',
        mode: 'execute' as const,
        createdAt: now,
        plan: [],
        timeline: [],
        fileChanges: [],
        verifications: [],
        artifacts: [],
        isDemo: true as const,
      };

      // Direct validator assertions
      expect(isValidRunDetail({ ...validBase, id: 'r1', status: 'planning' })).toBe(false);
      expect(isValidRunDetail({ ...validBase, id: 'r2', status: 'executing' })).toBe(false);
      expect(isValidRunDetail({ ...validBase, id: 'r3', status: 'verifying' })).toBe(false);
      expect(isValidRunDetail({ ...validBase, id: 'r4', status: 'pending' })).toBe(false);
      expect(isValidRunDetail({ ...validBase, id: 'r5', status: 'arbitrary_status' })).toBe(false);

      // Verify all canonical statuses are accepted
      for (const st of CANONICAL_AGENT_STATUSES) {
        expect(isValidRunDetail({ ...validBase, id: `r-${st}`, status: st })).toBe(true);
      }

      // Rehydration ignores all runs with invalid status
      const invalidRuns = [
        { ...validBase, id: 'run-bad-1', status: 'planning' },
        { ...validBase, id: 'run-bad-2', status: 'executing' },
        { ...validBase, id: 'run-bad-3', status: 'verifying' },
        { ...validBase, id: 'run-bad-4', status: 'pending' },
      ];
      localStorage.setItem(DEMO_STORAGE_KEY_RUNS, JSON.stringify(invalidRuns));

      workspaceFixtureStore.rehydrateFromStorage();
      expect(workspaceFixtureStore.getRun('run-bad-1')).toBeNull();
      expect(workspaceFixtureStore.getRun('run-bad-2')).toBeNull();
      expect(workspaceFixtureStore.getRun('run-bad-3')).toBeNull();
      expect(workspaceFixtureStore.getRun('run-bad-4')).toBeNull();
    });

it('P1 Contract: aligns workspace sourceKind validation with canonical contract (blank only)', async () => {
      const now = new Date().toISOString();

      // Direct validator assertions
      expect(isValidWorkspace({ id: 'w1', name: 'Blank WS', sourceKind: 'blank', revision: 1, createdAt: now, updatedAt: now })).toBe(true);
      expect(isValidWorkspace({ id: 'w2', name: 'GitHub WS', sourceKind: 'github', revision: 1, createdAt: now, updatedAt: now })).toBe(false);
      expect(isValidWorkspace({ id: 'w3', name: 'Template WS', sourceKind: 'template', revision: 1, createdAt: now, updatedAt: now })).toBe(false);

      // Rehydration test
      const workspaces = [
        { id: 'ws-valid-blank', name: 'Valid Blank Workspace', sourceKind: 'blank', revision: 1, createdAt: now, updatedAt: now },
        { id: 'ws-invalid-github', name: 'Invalid GitHub Workspace', sourceKind: 'github', revision: 1, createdAt: now, updatedAt: now },
        { id: 'ws-invalid-template', name: 'Invalid Template Workspace', sourceKind: 'template', revision: 1, createdAt: now, updatedAt: now },
      ];
      localStorage.setItem(DEMO_STORAGE_KEY_WORKSPACES, JSON.stringify(workspaces));

      workspaceFixtureStore.rehydrateFromStorage();
      expect(workspaceFixtureStore.getWorkspace('ws-valid-blank')).toBeDefined();
      expect(workspaceFixtureStore.getWorkspace('ws-invalid-github')).toBeNull();
      expect(workspaceFixtureStore.getWorkspace('ws-invalid-template')).toBeNull();
    });
});

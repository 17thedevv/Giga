import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import fixture from '../../../packages/contracts/fixtures/agent.json';
import { AgentDurableVerificationPanel } from '../src/features/agent/AgentDurableVerificationPanel.js';
import { realApiClient, ApiException } from '../src/lib/api/client.js';
import type { AgentRun, AgentStepHistory } from '../src/lib/api/agent-contract.js';

const run: AgentRun = { ...fixture.run, status: 'completed', error: undefined,
  result: { summary: 'Legacy assertion', artifactIds: [], verifiedChecks: [{ name: 'legacy', outcome: 'passed' }] } } as AgentRun;
const page = (id = run.id, number = 1, next: string | null = null): AgentStepHistory => ({
  runId: id, workspaceId: run.workspaceId, attempt: 1, workspaceRevision: 1, snapshotRevision: null, throughStep: 2,
  verification: { state: 'current', checks: [{ name: 'Build', outcome: 'passed' }] },
  items: [{ stepNumber: number, toolName: 'run_build', status: 'completed', durationMs: 20,
    summary: 'run_build: completed', errorCode: null, attempt: 1, workspaceRevision: 1,
    createdAt: '2026-12-05T08:00:00.000Z', completedAt: '2026-12-05T08:00:00.020Z' }],
  nextCursor: next,
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('gated durable Agent verification integration', () => {
  it('does not call a draft step API by default', () => {
    const spy = vi.spyOn(realApiClient, 'getAgentSteps');
    render(<AgentDurableVerificationPanel run={run} isDemo={false} />);
    expect(spy).not.toHaveBeenCalled();
    expect(screen.getByTestId('steps-pagination-draft-gate')).toBeDefined();
  });
  it('paginates the real typed client, deduplicates steps and trusts current REST evidence', async () => {
    const transport = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.credentials).toBe('include');
      return Response.json(String(input).includes('cursor=opaque') ? page(run.id, 2) : page(run.id, 1, 'opaque'));
    });
    vi.stubGlobal('fetch', transport);
    render(<AgentDurableVerificationPanel run={run} isDemo={false} historyEnabled />);
    await waitFor(() => expect(screen.getByTestId('durable-verification-state').textContent).toContain('current'));
    expect(screen.queryByTestId('steps-pagination-draft-gate')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Load more durable steps' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more durable steps' })).toBeNull());
    expect(transport).toHaveBeenCalledTimes(2);
    expect(transport.mock.calls[1]![0]).toContain('/steps?cursor=opaque');
    expect(screen.getByText('Verified checks passed')).toBeDefined();
  });
  it('withholds legacy PASS for stale/missing evidence and while a fresh request is loading', async () => {
    let resolve!: (p: AgentStepHistory) => void;
    vi.spyOn(realApiClient, 'getAgentSteps').mockImplementation(() => new Promise(r => { resolve = r; }));
    render(<AgentDurableVerificationPanel run={run} isDemo={false} historyEnabled />);
    expect(screen.queryByText('Verified checks passed')).toBeNull();
    await act(async () => resolve({ ...page(), verification: { state: 'stale', checks: [] } }));
    expect(screen.getByTestId('durable-verification-state').textContent).toContain('stale');
    expect(screen.queryByText('Verified checks passed')).toBeNull();
    expect(screen.getByText('No verification evidence')).toBeDefined();
  });
  it('fences a late response from the previous run', async () => {
    let resolve!: (p: AgentStepHistory) => void;
    const nextId = '99999999-9999-4999-8999-999999999999';
    vi.spyOn(realApiClient, 'getAgentSteps')
      .mockImplementationOnce(() => new Promise(r => { resolve = r; }))
      .mockResolvedValueOnce({ ...page(nextId), verification: { state: 'missing', checks: [] } });
    const view = render(<AgentDurableVerificationPanel run={run} isDemo={false} historyEnabled />);
    view.rerender(<AgentDurableVerificationPanel run={{ ...run, id: nextId }} isDemo={false} historyEnabled />);
    await waitFor(() => expect(screen.queryByText('Loading durable step history...')).toBeNull());
    await act(async () => resolve(page()));
    expect(screen.queryByText('Verified checks passed')).toBeNull();
    expect(screen.getByTestId('durable-verification-state').textContent).toContain('missing');
  });
  it.each([401, 404, 409])('fails closed on HTTP %s and permits only explicit refresh', async status => {
    const spy = vi.spyOn(realApiClient, 'getAgentSteps')
      .mockRejectedValueOnce(new ApiException(status, 'SYNTHETIC', 'private server message'))
      .mockResolvedValueOnce(page());
    render(<AgentDurableVerificationPanel run={run} isDemo={false} historyEnabled />);
    await screen.findByRole('alert');
    expect(document.body.textContent).not.toContain('private server message');
    expect(screen.queryByText('Verified checks passed')).toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh step history' }));
    await waitFor(() => expect(screen.getByText('Verified checks passed')).toBeDefined());
  });
  it('rejects wrong-run and malformed pages at the typed client boundary', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json(page('99999999-9999-4999-8999-999999999999')))
      .mockResolvedValueOnce(Response.json({ ...page(), snapshotRevision: 12 })));
    await expect(realApiClient.getAgentSteps(run.id)).rejects.toMatchObject({ status: 502 });
    await expect(realApiClient.getAgentSteps(run.id)).rejects.toMatchObject({ status: 502 });
  });
});

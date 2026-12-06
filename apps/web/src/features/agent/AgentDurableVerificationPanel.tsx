import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { AgentStepHistory } from '../../lib/api/agent-contract.js';
import { realApiClient, ApiException } from '../../lib/api/client.js';
import { AgentVerificationPanel, type AgentVerificationPanelProps } from './AgentVerificationPanel.js';
import { Button } from '../../components/Button.js';

export interface DurableVerificationProps extends Omit<AgentVerificationPanelProps, 'history'> {
  /** Review candidate only. Application wiring leaves this false until contract sign-off. */
  readonly historyEnabled?: boolean;
}

export const AgentDurableVerificationPanel: React.FC<DurableVerificationProps> = ({ historyEnabled = false, ...props }) => {
  const [history, setHistory] = useState<AgentStepHistory | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const activeRun = useRef(props.run.id);
  const busy = useRef(false);

  const load = useCallback(async (cursor?: string) => {
    if (!historyEnabled || busy.current) return;
    busy.current = true;
    const id = ++requestId.current, runId = props.run.id;
    setLoading(true); setError(null);
    if (!cursor) setHistory(undefined);
    try {
      const page = await realApiClient.getAgentSteps(runId, cursor);
      if (id !== requestId.current || runId !== activeRun.current) return;
      if (page.workspaceId !== props.run.workspaceId) throw new Error('Mismatched workspace');
      setHistory(previous => {
        if (!cursor) return page;
        if (!previous || previous.attempt !== page.attempt || previous.workspaceRevision !== page.workspaceRevision
          || previous.throughStep !== page.throughStep) return undefined;
        const known = new Set(previous.items.map(s => s.stepNumber));
        return { ...page, items: [...previous.items, ...page.items.filter(s => !known.has(s.stepNumber))].slice(0, 100) };
      });
    } catch (e) {
      if (id !== requestId.current || runId !== activeRun.current) return;
      setHistory(undefined);
      setError(e instanceof ApiException && e.status === 401 ? 'Sign in again to read step history.'
        : e instanceof ApiException && e.status === 404 ? 'Run not found or unavailable for this account.'
          : e instanceof ApiException && e.status === 409 ? 'Step history changed. Refresh from the first page.'
            : 'Step history is unavailable. Refresh to try again.');
    } finally {
      if (id === requestId.current) { busy.current = false; setLoading(false); }
    }
  }, [historyEnabled, props.run.id, props.run.workspaceId]);

  useLayoutEffect(() => {
    activeRun.current = props.run.id;
    requestId.current++; busy.current = false;
    setHistory(undefined); setError(null); setLoading(false);
    if (historyEnabled) void load();
    return () => { requestId.current++; busy.current = false; };
  }, [props.run.id, props.run.updatedAt, historyEnabled, load]);

  if (!historyEnabled) return <AgentVerificationPanel {...props} />;
  const scoped = history?.runId === props.run.id ? history : undefined;
  // During missing/error/loading states the legacy GET result cannot supply a freshness PASS.
  const safeRun = { ...props.run, result: { summary: props.run.result?.summary ?? '',
    artifactIds: props.run.result?.artifactIds ?? [], verifiedChecks: [] } };
  return <section data-testid="durable-step-history">
    {loading && <p role="status">Loading durable step history...</p>}
    {error && <p role="alert">{error}</p>}
    <p data-testid="durable-verification-state">
      Verification evidence: {scoped?.verification.state ?? 'missing'}. Snapshot evidence unavailable.
    </p>
    <Button size="sm" disabled={loading} onClick={() => void load()}>Refresh step history</Button>
    <AgentVerificationPanel {...props} run={safeRun} history={scoped} />
    {scoped?.nextCursor && <Button size="sm" disabled={loading || scoped.items.length >= 100}
      onClick={() => void load(scoped.nextCursor ?? undefined)}>Load more durable steps</Button>}
    {scoped && scoped.items.length >= 100 && <p>Showing up to 100 steps. Refresh to reconcile the current history.</p>}
  </section>;
};

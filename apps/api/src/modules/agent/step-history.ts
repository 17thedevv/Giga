import type pg from 'pg';
import { ConflictError, NotFoundError, ValidationError } from '../auth/auth-validation.js';
import type { AgentStepHistory, AgentStepSummary, VerifiedCheck } from '../../../../../packages/contracts/agent.js';

export interface EvidenceVersion {
  readonly attempt: number;
  readonly workspaceRevision: number;
  readonly throughStep: number;
}
type Queryable = Pick<pg.PoolClient, 'query'>;

export async function evidenceVersion(client: Queryable, ownerId: string, runId: string): Promise<EvidenceVersion> {
  const res = await client.query<{ attempt_count: number; revision: number; through_step: number }>(
    `SELECT r.attempt_count, w.revision,
      (SELECT COALESCE(MAX(step_number), 0) FROM agent_run_steps WHERE owner_id = $1 AND run_id = $2) AS through_step
     FROM agent_runs r JOIN agent_workspaces w ON w.owner_id = r.owner_id AND w.id = r.workspace_id
     WHERE r.owner_id = $1 AND r.id = $2 FOR SHARE OF r, w`, [ownerId, runId]);
  if (!res.rows[0]) throw new NotFoundError();
  const row = res.rows[0];
  return { attempt: row.attempt_count, workspaceRevision: row.revision, throughStep: row.through_step };
}

interface Cursor extends EvidenceVersion { readonly kind: 'steps'; readonly runId: string; readonly after: number }
const integer = (v: unknown): v is number => Number.isInteger(v) && Number(v) >= 0 && Number(v) <= 2147483647;

function options(query: Record<string, string[]>, runId: string): { limit: number; cursor?: Cursor } {
  if (Object.entries(query).some(([k, v]) => !['limit', 'cursor'].includes(k) || v.length !== 1)) {
    throw new ValidationError('Invalid query parameters');
  }
  const rawLimit = query.limit?.[0];
  if (rawLimit !== undefined && !/^(?:[1-9][0-9]?|100)$/.test(rawLimit)) throw new ValidationError('Invalid limit');
  let cursor: Cursor | undefined;
  if (query.cursor) {
    try {
      const raw = query.cursor[0]!;
      if (!/^[A-Za-z0-9_-]{1,1024}$/.test(raw)) throw new Error();
      const buf = Buffer.from(raw, 'base64url');
      if (buf.toString('base64url') !== raw || !Buffer.from(buf.toString('utf8')).equals(buf)) throw new Error();
      const v = JSON.parse(buf.toString('utf8')) as Cursor;
      if (!v || Array.isArray(v) || Object.keys(v).sort().join(',') !== 'after,attempt,kind,runId,throughStep,workspaceRevision'
        || v.kind !== 'steps' || v.runId !== runId || !integer(v.after) || !integer(v.throughStep)
        || v.after < 1 || v.after > v.throughStep || !integer(v.attempt) || !integer(v.workspaceRevision)
        || v.workspaceRevision < 1) throw new Error();
      cursor = v;
    } catch { throw new ValidationError('Invalid step cursor'); }
  }
  return { limit: rawLimit === undefined ? 50 : Number(rawLimit), cursor };
}

const TOOLS = new Set(['list_files', 'read_file', 'write_file', 'edit_file', 'run_command', 'run_build', 'run_tests']);
const ERRORS = new Set(['TIMEOUT', 'ABORTED', 'CANCELLED', 'TOOL_ERROR', 'EXECUTION_FAILED', 'POLICY_VIOLATION',
  'SECURITY_VIOLATION', 'INVALID_ARGUMENTS', 'UNKNOWN_TOOL', 'PERMANENT_ERROR', 'INTERNAL_ERROR']);
interface PublicStepRow {
  step_number: number; tool_name: string; status: 'running' | 'completed' | 'failed';
  duration_ms: number | null; error_code: string | null; attempt_number: number | null;
  workspace_revision: number | null; created_at: Date; completed_at: Date | null;
}

/** No arguments, result JSON, raw summaries, errors or provider identifiers enter this projection. */
function projectStep(row: PublicStepRow, attempt: number, runStatus: string): AgentStepSummary {
  const toolName = TOOLS.has(row.tool_name) ? row.tool_name : 'unknown_tool';
  const errorCode = row.error_code ? (ERRORS.has(row.error_code) ? row.error_code : 'TOOL_ERROR') : null;
  const status = row.status === 'running' && (row.attempt_number !== attempt || ['completed', 'failed', 'cancelled'].includes(runStatus))
    ? 'interrupted' : row.status === 'failed' && errorCode === 'TIMEOUT' ? 'timed_out' : row.status;
  return {
    stepNumber: row.step_number, toolName, status, durationMs: row.duration_ms,
    summary: `${toolName}: ${status}`, errorCode,
    attempt: row.attempt_number, workspaceRevision: row.workspace_revision,
    createdAt: new Date(row.created_at).toISOString(), completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : null,
  };
}

export async function readStepHistory(pool: pg.Pool, ownerId: string, runId: string, query: Record<string, string[]>): Promise<AgentStepHistory> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Same lock order as step writes/finalization. Authorization precedes cursor interpretation.
    const result = await client.query<{
      workspace_id: string; status: string; attempt_count: number; revision: number;
      verification_attempt: number | null; verification_workspace_revision: number | null;
      verification_step_number: number | null; verified_checks: VerifiedCheck[] | null;
      active_snapshot_id: string | null; snapshot_revision: number | null; snapshot_based_on_revision: number | null;
      snapshot_source_run_id: string | null; snapshot_source_attempt: number | null;
    }>(`SELECT r.workspace_id, r.status, r.attempt_count, w.revision, r.verification_attempt,
       r.verification_workspace_revision, r.verification_step_number, r.verified_checks, w.active_snapshot_id,
       s.revision AS snapshot_revision, s.based_on_revision AS snapshot_based_on_revision,
       s.source_run_id AS snapshot_source_run_id, s.source_attempt AS snapshot_source_attempt
       FROM agent_runs r JOIN agent_workspaces w ON w.owner_id = r.owner_id AND w.id = r.workspace_id
       LEFT JOIN agent_workspace_snapshots s ON s.owner_id = w.owner_id AND s.workspace_id = w.id AND s.id = w.active_snapshot_id
       WHERE r.owner_id = $1 AND r.id = $2 FOR SHARE OF r, w`, [ownerId, runId]);
    const run = result.rows[0];
    if (!run) throw new NotFoundError();
    const { limit, cursor } = options(query, runId);
    const current = await evidenceVersion(client, ownerId, runId);
    if (cursor && (cursor.attempt !== current.attempt || cursor.workspaceRevision !== current.workspaceRevision)) {
      throw new ConflictError('Step history revision changed; refresh from the first page');
    }
    if (cursor && cursor.throughStep > current.throughStep) throw new ValidationError('Invalid step cursor');
    const throughStep = cursor?.throughStep ?? current.throughStep;
    const res = await client.query<PublicStepRow>(
      `SELECT step_number, tool_name, status, duration_ms, error_code, attempt_number,
       workspace_revision, created_at, completed_at FROM agent_run_steps
       WHERE owner_id = $1 AND run_id = $2 AND step_number > $3 AND step_number <= $4
       ORDER BY step_number ASC LIMIT $5`, [ownerId, runId, cursor?.after ?? 0, throughStep, limit + 1]);
    const page = res.rows.slice(0, limit);
    const outstanding = await client.query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM agent_run_steps WHERE owner_id = $1 AND run_id = $2 AND attempt_number = $3 AND status = 'running'",
      [ownerId, runId, current.attempt]);
    const snapshotBridgesVerification = run.status === 'completed'
      && run.active_snapshot_id !== null
      && run.snapshot_source_run_id === runId
      && run.snapshot_source_attempt === current.attempt
      && run.snapshot_revision === current.workspaceRevision
      && run.snapshot_based_on_revision === run.verification_workspace_revision;
    const proofWorkspaceRevision = snapshotBridgesVerification
      ? run.snapshot_based_on_revision!
      : current.workspaceRevision;
    const hasStamp = run.verification_attempt !== null;
    const stampCurrent = hasStamp && run.status === 'completed' && run.verification_attempt === current.attempt
      && run.verification_workspace_revision === proofWorkspaceRevision && run.verification_step_number === current.throughStep
      && throughStep === current.throughStep
      && Number(outstanding.rows[0]!.count) === 0;
    const rawChecks = run.verified_checks;
    const mutation = await client.query<{ last_mutation: number }>(
      `SELECT COALESCE(MAX(step_number), 0) AS last_mutation FROM agent_run_steps
       WHERE owner_id = $1 AND run_id = $2 AND attempt_number = $3
       AND (tool_risk = 'sandbox_write' OR (tool_risk = 'sandbox_execute' AND tool_name NOT IN ('run_build', 'run_tests')))`,
      [ownerId, runId, current.attempt]);
    const latestChecks = await client.query<{ tool_name: string; status: string; step_number: number }>(
      `SELECT tool_name, status, step_number FROM agent_run_steps WHERE owner_id = $1 AND run_id = $2
       AND attempt_number = $3 AND workspace_revision = $4 AND tool_name IN ('run_build', 'run_tests')
       AND step_number IN (SELECT MAX(step_number) FROM agent_run_steps WHERE owner_id = $1 AND run_id = $2
         AND attempt_number = $3 GROUP BY tool_name)`, [ownerId, runId, current.attempt, proofWorkspaceRevision]);
    const hasFreshProof = (check: VerifiedCheck) => check.outcome === 'not_run' || latestChecks.rows.some(s =>
      s.tool_name === check.name && s.step_number > mutation.rows[0]!.last_mutation
      && s.status === (check.outcome === 'passed' ? 'completed' : 'failed'));
    let verification: AgentStepHistory['verification'] = { state: hasStamp ? 'stale' : 'missing', checks: [] };
    if (stampCurrent && Array.isArray(rawChecks) && rawChecks.length <= 32
      && rawChecks.every(c => c && ['passed', 'failed', 'not_run'].includes(c.outcome) && hasFreshProof(c))) {
      verification = { state: rawChecks.length ? 'current' : 'not_run',
        checks: rawChecks.map((c, i) => ({ name: c.name === 'run_build' ? 'Build' : c.name === 'run_tests' ? 'Tests' : `Verification check ${i + 1}`, outcome: c.outcome })) };
    } else if (!hasStamp && run.status === 'completed' && Array.isArray(rawChecks) && rawChecks.length === 0) {
      verification = { state: 'not_run', checks: [] };
    }
    const response: AgentStepHistory = {
      runId, workspaceId: run.workspace_id, attempt: current.attempt, workspaceRevision: current.workspaceRevision,
      snapshotRevision: snapshotBridgesVerification ? run.snapshot_revision : null, throughStep, verification,
      items: page.map(row => projectStep(row, current.attempt, run.status)),
      nextCursor: res.rows.length > limit ? Buffer.from(JSON.stringify({
        kind: 'steps', runId, ...current, throughStep, after: page.at(-1)!.step_number,
      } satisfies Cursor)).toString('base64url') : null,
    };
    await client.query('COMMIT');
    return response;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally { client.release(); }
}

import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createTestDatabase, type TestDbInstance } from '../test-db-helper.js';
import { createApp } from '../../src/app/create-app.js';
import { UserRepository } from '../../src/db/repositories/user-repository.js';
import { SessionRepository } from '../../src/db/repositories/session-repository.js';
import { generateSessionToken, hashSessionToken, SESSION_COOKIE_NAME } from '../../src/modules/auth/session.js';
import { AgentRepository } from '../../src/modules/agent/repository.js';
import { SandboxCleanupReconciler } from '../../src/modules/agent/cleanup-reconciler.js';
import type { CloudSandboxProviderClient } from '../../src/modules/agent/sandbox-adapter.js';
import { MIGRATIONS, runMigrations } from '../../src/db/migrate.js';
import { agentRunSchema } from '../../../../packages/contracts/agent.js';

const origin = 'http://localhost:3000';
describe('17T-76 durable cancellation on real PostgreSQL', { timeout: 30000 }, () => {
  let db: TestDbInstance, repo: AgentRepository, app: ReturnType<typeof createApp>;
  let owner: string, cookie: string, otherCookie: string, workspace: string, runId: string;
  before(async () => { db = await createTestDatabase(); assert.equal(db.isMemory, false, 'Dedicated real PostgreSQL required'); });
  after(async () => { if (db) { await db.cleanup(); await db.pool.end(); } });
  async function enqueue() {
    return (await repo.enqueueRun(owner, { workspaceId: workspace, task: 'Synthetic cancel fixture', mode: 'execute', runtime: 'cloud', modelId: 'giga-agent-default' }, randomUUID(), 'f'.repeat(64))).run.id;
  }
  beforeEach(async () => {
    await db.cleanup(); repo = new AgentRepository(db.pool);
    async function account() {
      const user = await new UserRepository(db.pool).createUser({ email: randomUUID() + '@example.invalid', displayName: 'Synthetic cancellation fixture', passwordHash: 'unused' });
      const token = generateSessionToken();
      await new SessionRepository(db.pool).createSession({ userId: user.id, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 120000) });
      return { id: user.id, cookie: `${SESSION_COOKIE_NAME}=${token}` };
    }
    const a = await account(), b = await account(); owner = a.id; cookie = a.cookie; otherCookie = b.cookie;
    workspace = (await repo.createWorkspace(owner, 'Synthetic workspace')).id; runId = await enqueue();
    app = createApp({ pool: db.pool, config: { nodeEnv: 'test', allowedOrigins: [origin] } });
  });
  function cancel(key: string = randomUUID(), auth = cookie, id = runId, body: unknown = {}, requestOrigin = origin) {
    return app.request(`/api/v1/agent/runs/${id}/cancel`, { method: 'POST',
      headers: { Cookie: auth, Origin: requestOrigin, 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify(body) });
  }
  async function allocate(started = true, committed = false) {
    const claim = (await repo.claimRun(owner, runId, 'fixture-worker'))!;
    const { session } = await repo.createSandboxAllocationIntent({ ownerId: owner, workspaceId: workspace, runId,
      attemptNumber: claim.attemptCount, mode: 'execute', providerType: 'e2b', workerId: 'fixture-worker', leaseToken: claim.leaseToken });
    if (started) await repo.beginSandboxAllocationOperation(session.id, session.attemptGeneration);
    if (committed) await repo.commitSandboxSessionAllocated({ sessionId: session.id, ownerId: owner, runId, leaseToken: claim.leaseToken, providerSessionId: 'synthetic-resource' });
    return { claim, session };
  }
  function provider(overrides: Partial<CloudSandboxProviderClient>): CloudSandboxProviderClient {
    const unused = async (): Promise<never> => { throw new Error('Unexpected fixture provider call'); };
    return { providerName: 'synthetic-test-only', createSandbox: unused, executeCommand: unused, readFile: unused,
      writeFile: unused, listFiles: unused, createSnapshot: unused, destroySandbox: unused, ...overrides };
  }
  it('cancels before claim; persists safe status/event and request identity across repository restart', async () => {
    const key = randomUUID(), response = await cancel(key);
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    const data = await response.json(); assert.equal(agentRunSchema.parse(data.run).status, 'cancelled');
    assert.equal((await new AgentRepository(db.pool).getRun(owner, runId)).status, 'cancelled');
    assert.equal(await repo.claimRun(owner, runId, 'late-worker'), null);
    const rows = (await db.pool.query('SELECT * FROM agent_run_cancellations')).rows;
    assert.equal(rows.length, 1); assert.equal(rows[0].key_hash.length, 64); assert.ok(!JSON.stringify(rows).includes(key));
    const events = await repo.events(owner, runId, 0);
    assert.equal(events.items.at(-1)!.type, 'run.status');
    assert.ok(!JSON.stringify(data).includes('lease')); assert.ok(!JSON.stringify(events).includes('key_hash'));
  });
  it('requires session, strict Origin, empty body and bounded idempotency key; owner first', async () => {
    assert.equal((await cancel(randomUUID(), '')).status, 401);
    assert.equal((await cancel(randomUUID(), cookie, runId, {}, '')).status, 403);
    assert.equal((await cancel(randomUUID(), cookie, runId, {}, 'https://evil.invalid')).status, 403);
    for (const body of [null, [], { reason: 'unreviewed' }]) assert.equal((await cancel(randomUUID(), cookie, runId, body)).status, 400);
    assert.equal((await cancel('')).status, 400); assert.equal((await cancel('x'.repeat(129))).status, 400);
    const foreign = await cancel('', otherCookie), missing = await cancel('', cookie, randomUUID());
    assert.equal(foreign.status, 404); assert.equal(missing.status, 404); assert.deepEqual(await foreign.json(), await missing.json());
  });
  it('deduplicates concurrent requests and rejects reuse for another owned run', async () => {
    const key = randomUUID();
    const responses = await Promise.all(Array.from({ length: 12 }, () => cancel(key)));
    for (const response of responses) assert.equal(response.status, 200);
    assert.equal((await db.pool.query('SELECT * FROM agent_run_cancellations')).rowCount, 1);
    assert.equal((await repo.events(owner, runId, 0)).items.filter(e => 'status' in e.data && e.data.status === 'cancelled').length, 1);
    assert.equal((await cancel(key, cookie, await enqueue())).status, 409);
    assert.equal((await cancel()).status, 200); // Another key cannot revive or duplicate terminal event.
  });
  it('revokes the worker lease and rejects late writes, verification, messages and takeover', async () => {
    const claim = (await repo.claimRun(owner, runId, 'worker'))!;
    const started = await repo.recordStepStarted(owner, runId, claim.leaseToken, { toolName: 'write_file', toolCallId: randomUUID(), risk: 'sandbox_write', arguments: {} });
    assert.equal((await cancel()).status, 200);
    assert.equal(await repo.renewLease(owner, runId, claim.leaseToken), false);
    await assert.rejects(repo.recordStepCompleted(owner, runId, claim.leaseToken, started.step.stepNumber, { output: {}, durationMs: 1 }), { code: 'CONFLICT' });
    await assert.rejects(repo.finalizeRun(owner, runId, claim.leaseToken, { status: 'completed', summary: 'Late PASS', verifiedChecks: [{ name: 'run_build', outcome: 'passed' }] }), { code: 'CONFLICT' });
    await assert.rejects(repo.appendUserMessage(owner, runId, 'late', randomUUID(), 'f'.repeat(64)), { code: 'CONFLICT' });
    assert.equal(await repo.claimRun(owner, runId, 'replacement'), null);
    assert.equal((await repo.listPublicSteps(owner, runId, {})).verification.state, 'missing');
  });
  it('serializes completion race to exactly one terminal winner', async () => {
    const claim = (await repo.claimRun(owner, runId, 'worker'))!;
    const [stopped, finished] = await Promise.allSettled([cancel(), repo.finalizeRun(owner, runId, claim.leaseToken, { status: 'completed', summary: 'Synthetic completion', verifiedChecks: [] })]);
    const final = await repo.getRun(owner, runId);
    assert.ok(['completed', 'cancelled'].includes(final.status));
    if (final.status === 'completed') { assert.equal(finished.status, 'fulfilled'); assert.equal(stopped.status, 'fulfilled'); if (stopped.status === 'fulfilled') assert.equal(stopped.value.status, 409); }
    else { assert.equal(finished.status, 'rejected'); if (stopped.status === 'fulfilled') assert.equal(stopped.value.status, 200); }
    assert.equal((await repo.events(owner, runId, 0)).items.filter(e => e.type === 'run.completed' || ('status' in e.data && e.data.status === 'cancelled')).length, 1);
  });
  it('never rewrites completed/failed or applying external-action state', async () => {
    const claim = (await repo.claimRun(owner, runId, 'worker'))!;
    await repo.finalizeRun(owner, runId, claim.leaseToken, { status: 'failed', errorCode: 'TOOL_ERROR', errorMessage: 'Synthetic failure' });
    assert.equal((await cancel()).status, 409);
    assert.equal((await repo.getRun(owner, runId)).status, 'failed');
    runId = await enqueue(); await repo.claimRun(owner, runId, 'worker');
    await db.pool.query("UPDATE agent_runs SET status='awaiting_approval' WHERE id=$1", [runId]);
    await db.pool.query("UPDATE agent_runs SET status='applying' WHERE id=$1", [runId]);
    assert.equal((await cancel()).status, 409); assert.equal((await repo.getRun(owner, runId)).status, 'applying');
  });
  it('fences in-flight allocation, retains uncertainty, then reconciles a late provider resource', async () => {
    const { session } = await allocate();
    assert.equal((await cancel()).status, 200);
    const snapshot = await repo.getSandboxAttemptLifecycle({ ownerId: owner, workspaceId: workspace, runId, attemptNumber: 1 });
    assert.equal(snapshot.fenced, true); assert.notEqual(snapshot.session!.lifecycleState, 'destroyed');
    assert.equal(snapshot.operations[0]!.state, 'in_progress');
    let destroyed = 0;
    const restarted = new SandboxCleanupReconciler(new AgentRepository(db.pool), provider({
      resolveAllocation: async () => ({ status: 'allocated', sandboxId: 'late-synthetic' }), destroySandbox: async () => { destroyed++; },
    }));
    await restarted.reconcileBatch(); assert.equal(destroyed, 1);
    assert.equal((await repo.getSandboxSession(owner, session.id)).lifecycleState, 'destroyed');
    assert.equal((await repo.getRun(owner, runId)).status, 'cancelled');
  });
  it('cancellation acknowledgement never waits for provider; no-response cleanup is bounded and retained', async () => {
    const { session } = await allocate(true, true);
    assert.equal((await cancel()).status, 200);
    const reconciler = new SandboxCleanupReconciler(repo, provider({ destroySandbox: async () => new Promise(() => {}) }), { providerTimeoutMs: 20 });
    const result = await reconciler.reconcileBatch(); assert.equal(result.retried, 1);
    const saved = await repo.getSandboxSession(owner, session.id);
    assert.equal(saved.lifecycleState, 'cleanup_pending'); assert.equal(saved.cleanupState, 'retry_scheduled'); assert.equal(saved.destroyedAt, null);
  });
  it('bounds provider allocation settlement lookup without inventing a no-resource proof', async () => {
    const { session } = await allocate(); await cancel();
    const result = await new SandboxCleanupReconciler(repo, provider({ resolveAllocation: async () => new Promise(() => {}) }), { providerTimeoutMs: 20 }).reconcileBatch();
    assert.equal(result.retried, 1);
    const saved = await repo.getSandboxSession(owner, session.id); assert.notEqual(saved.lifecycleState, 'destroyed');
    assert.equal(saved.providerSessionId, null);
    assert.notEqual((await repo.getSandboxAttemptLifecycle({ ownerId: owner, workspaceId: workspace, runId, attemptNumber: 1 })).operations[0]!.outcome, 'no_resource');
  });
  it('preserves a concurrent cleanup lease and lets only authoritative cleanup finalize', async () => {
    const { session } = await allocate(true, true);
    const cleanup = await repo.claimSandboxSessionForCleanup({ sessionId: session.id, workerId: 'cleanup', leaseToken: 'synthetic-cleanup-lease' });
    assert.ok(cleanup); await cancel();
    const saved = await repo.getSandboxSession(owner, session.id);
    assert.equal(saved.cleanupLeaseToken, 'synthetic-cleanup-lease'); assert.equal(saved.lifecycleState, 'destroying');
  });
  it('does not submit an allocation after cancelling its not-started intent', async () => {
    const { session } = await allocate(false);
    await cancel();
    await assert.rejects(repo.beginSandboxAllocationOperation(session.id, session.attemptGeneration), { code: 'CONFLICT' });
    await new SandboxCleanupReconciler(repo, provider({})).reconcileBatch();
    const lifecycle = await repo.getSandboxAttemptLifecycle({ ownerId: owner, workspaceId: workspace, runId, attemptNumber: 1 });
    assert.equal(lifecycle.operations[0]!.outcome, 'no_resource');
    assert.notEqual(lifecycle.session!.lifecycleState, 'destroyed'); // No provider resource existed.
  });
  it('returns safe 409 when a conflicting transaction exceeds the acknowledgement lock budget', async () => {
    const lock = await db.pool.connect();
    try {
      await lock.query('BEGIN'); await lock.query('SELECT id FROM agent_runs WHERE id=$1 FOR UPDATE', [runId]);
      assert.equal((await cancel()).status, 409);
    } finally { await lock.query('ROLLBACK'); lock.release(); }
    assert.equal((await repo.getRun(owner, runId)).status, 'queued');
    assert.equal((await db.pool.query('SELECT * FROM agent_run_cancellations')).rowCount, 0);
  });
  it('keeps SQL file/registry identical and runtime ACL append-only', async () => {
    const sql = await readFile(new URL('../../src/db/migrations/024_agent_run_cancellation.sql', import.meta.url), 'utf8');
    assert.equal(MIGRATIONS.find(m => m.version === 24)!.sql, sql.replaceAll('\r\n', '\n'));
    const role = (await db.pool.query(`SELECT has_table_privilege('giga_api_runtime', 'agent_run_cancellations','SELECT') AS read,
      has_table_privilege('giga_api_runtime','agent_run_cancellations','INSERT') AS append,
      has_table_privilege('giga_api_runtime','agent_run_cancellations','UPDATE') AS rewrite,
      has_table_privilege('giga_api_runtime','agent_run_cancellations','DELETE') AS erase`)).rows[0];
    assert.deepEqual(role, { read: true, append: true, rewrite: false, erase: false });
  });
  it('executes cancellation under the least-privileged runtime role without lifecycle finalizer powers', async () => {
    await allocate(true, true);
    const runtime = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 1 });
    try {
      await runtime.query('SET ROLE giga_api_runtime');
      const result = await new AgentRepository(runtime).cancelRun(owner, runId, randomUUID());
      assert.equal(result.status, 'cancelled');
      assert.equal((await runtime.query('SELECT current_user AS role')).rows[0].role, 'giga_api_runtime');
      const session = (await runtime.query('SELECT lifecycle_state, destroyed_at FROM agent_sandbox_sessions WHERE run_id=$1', [runId])).rows[0];
      assert.equal(session.lifecycle_state, 'cleanup_pending'); assert.equal(session.destroyed_at, null);
    } finally { await runtime.end(); }
  });
  it('upgrades populated 023 state and persists cancellation after migration/reload', async () => {
    const schema = 'cancel_upgrade_' + randomUUID().replaceAll('-', '');
    await db.pool.query('CREATE SCHEMA ' + schema);
    const isolated = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: '-c search_path=' + schema });
    try {
      await runMigrations(isolated, MIGRATIONS.filter(m => m.version <= 23));
      const u = await new UserRepository(isolated).createUser({ email: 'upgrade@example.invalid', displayName: 'Synthetic', passwordHash: 'unused' });
      const oldRepo = new AgentRepository(isolated), ws = await oldRepo.createWorkspace(u.id, 'Existing');
      const queued = await oldRepo.enqueueRun(u.id, { workspaceId: ws.id, task: 'Existing task', mode: 'execute', runtime: 'cloud', modelId: 'giga-agent-default' }, randomUUID(), 'a'.repeat(64));
      const cancellationMigrations = MIGRATIONS.filter(m => m.version <= 24);
      assert.deepEqual(await runMigrations(isolated, cancellationMigrations), ['024_agent_run_cancellation']);
      assert.deepEqual(await runMigrations(isolated, cancellationMigrations), []);
      assert.equal((await oldRepo.cancelRun(u.id, queued.run.id, randomUUID())).status, 'cancelled');
      assert.equal((await new AgentRepository(isolated).getRun(u.id, queued.run.id)).status, 'cancelled');
    } finally { await isolated.end(); await db.pool.query('DROP SCHEMA ' + schema + ' CASCADE'); }
  });
});

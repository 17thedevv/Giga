import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { MIGRATIONS, runMigrations } from '../../src/db/migrate.js';
import { createTestDatabase, type TestDbInstance } from '../test-db-helper.js';
import { createApp } from '../../src/app/create-app.js';
import { UserRepository } from '../../src/db/repositories/user-repository.js';
import { SessionRepository } from '../../src/db/repositories/session-repository.js';
import { generateSessionToken, hashSessionToken, SESSION_COOKIE_NAME } from '../../src/modules/auth/session.js';
import { AgentRepository } from '../../src/modules/agent/repository.js';
import type { AgentStepHistory } from '../../../../packages/contracts/agent.js';
import { agentStepHistorySchema } from '../../../../packages/contracts/agent.js';

describe('17T-77 PostgreSQL step history and verification provenance', { timeout: 30000 }, () => {
  let db: TestDbInstance;
  let repo: AgentRepository;
  let app: ReturnType<typeof createApp>;
  let owner: string, cookie: string, otherCookie: string, workspaceId: string, runId: string, lease: string;

  before(async () => {
    db = await createTestDatabase();
    assert.equal(db.isMemory, false, 'Security/provenance tests require dedicated real PostgreSQL; set TEST_DATABASE_URL and NODE_ENV=test');
  });
  after(async () => { if (db) { await db.cleanup(); await db.pool.end(); } });
  beforeEach(async () => {
    await db.cleanup();
    const users = new UserRepository(db.pool);
    async function user() {
      const u = await users.createUser({ email: `${randomUUID()}@example.invalid`, displayName: 'Synthetic step tester', passwordHash: 'unused' });
      const token = generateSessionToken();
      await new SessionRepository(db.pool).createSession({ userId: u.id, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 60000) });
      return { id: u.id, cookie: `${SESSION_COOKIE_NAME}=${token}` };
    }
    const a = await user(), b = await user(); owner = a.id; cookie = a.cookie; otherCookie = b.cookie;
    repo = new AgentRepository(db.pool);
    workspaceId = (await repo.createWorkspace(owner, 'Step fixture')).id;
    runId = randomUUID();
    await db.pool.query(`INSERT INTO agent_runs (id,owner_id,workspace_id,task,mode,runtime,model_alias,status,last_event_id,idempotency_key,request_fingerprint)
      VALUES ($1,$2,$3,'Synthetic task','execute','cloud','giga-agent-default','queued',1,$4,$5)`,
      [runId, owner, workspaceId, randomUUID(), 'f'.repeat(64)]);
    await db.pool.query("INSERT INTO agent_run_events (owner_id,run_id,sequence,event_type,status) VALUES ($1,$2,1,'run.status','queued')", [owner, runId]);
    await db.pool.query("INSERT INTO agent_messages (owner_id,workspace_id,run_id,sequence,role,content) VALUES ($1,$2,$3,1,'user','Synthetic task')", [owner, workspaceId, runId]);
    lease = (await repo.claimRun(owner, runId, 'synthetic-worker'))!.leaseToken;
    app = createApp({ pool: db.pool, config: { nodeEnv: 'test' } });
  });
  function request(query = '', auth = cookie, id = runId) {
    return app.request(`/api/v1/agent/runs/${id}/steps${query}`, { headers: auth ? { Cookie: auth } : {} });
  }
  async function page(query = ''): Promise<AgentStepHistory> {
    const response = await request(query); assert.equal(response.status, 200, await response.clone().text());
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    const json = await response.json();
    assert.deepEqual(agentStepHistorySchema.parse(json), json);
    return json;
  }
  async function start(toolName = 'read_file', risk: 'read' | 'sandbox_write' | 'sandbox_execute' = 'read', args = {}) {
    return (await repo.recordStepStarted(owner, runId, lease, { toolName, toolCallId: randomUUID(), risk, arguments: args })).step.stepNumber;
  }
  async function complete(toolName = 'read_file', risk: 'read' | 'sandbox_write' | 'sandbox_execute' = 'read', output = {}) {
    const n = await start(toolName, risk);
    await repo.recordStepCompleted(owner, runId, lease, n, { output, summary: 'Synthetic result', durationMs: 10 }); return n;
  }
  async function finish(checks = [{ name: 'run_build', outcome: 'passed' as const }]) {
    const stamp = await repo.captureEvidenceVersion(owner, runId);
    await repo.finalizeRun(owner, runId, lease, { status: 'completed', summary: 'Finished', verifiedChecks: checks }, { expectedEvidenceVersion: stamp });
  }

  it('authorizes owner/workspace/run before interpreting invalid cursors and rejects malformed parameters', async () => {
    assert.equal((await request('', '')).status, 401);
    assert.equal((await request('?cursor=bad', otherCookie)).status, 404);
    assert.equal((await request('?cursor=bad', cookie, randomUUID())).status, 404);
    for (const q of ['?cursor=bad', '?limit=0', '?limit=101', '?limit=01', '?limit=1&limit=2', '?ownerId=other']) {
      assert.equal((await request(q)).status, 400, q);
    }
    assert.equal((await page()).verification.state, 'missing');
  });

  it('keeps keyset pages stable during concurrent appends, refreshes and reconnect-style reads', async () => {
    for (let i = 0; i < 5; i++) await complete();
    const first = await page('?limit=2'); assert.deepEqual(first.items.map(s => s.stepNumber), [1, 2]);
    assert.equal(first.throughStep, 5); assert.ok(first.nextCursor);
    await complete();
    const secondQuery = '?limit=2&cursor=' + first.nextCursor;
    const second = await page(secondQuery); assert.deepEqual(second.items.map(s => s.stepNumber), [3, 4]);
    assert.deepEqual((await page(secondQuery)).items, second.items);
    const last = await page('?limit=2&cursor=' + second.nextCursor);
    assert.deepEqual(last.items.map(s => s.stepNumber), [5]); assert.equal(last.nextCursor, null);
    assert.equal((await page()).items.length, 6);
    await complete('run_build', 'sandbox_execute');
    await finish();
    assert.equal((await page(secondQuery)).verification.state, 'stale');
    assert.equal((await page()).verification.state, 'current');
    const other = { ...JSON.parse(Buffer.from(first.nextCursor!, 'base64url').toString()), runId: randomUUID() };
    assert.equal((await request('?cursor=' + Buffer.from(JSON.stringify(other)).toString('base64url'))).status, 400);
  });

  it('serializes independent concurrent step writers without duplicates or gaps', async () => {
    await Promise.all(Array.from({ length: 12 }, () => complete()));
    const result = await page('?limit=100');
    assert.deepEqual(result.items.map(s => s.stepNumber), Array.from({ length: 12 }, (_, i) => i + 1));
    assert.ok(result.items.every(s => s.status === 'completed' && s.attempt === 1));
  });

  it('withholds raw JSON credentials, reasoning, leases, sandbox IDs, host paths and output from public history', async () => {
    const privateValues = { lease_token: 'synthetic-lease-secret==', worker_id: 'private-worker',
      api_key: 'opaque-synthetic-key', private_reasoning: 'private reasoning example',
      sandbox_id: 'private-sandbox-resource', path: 'C:/private-host/source.ts', stdout: 'secret stdout example' };
    await start('unsafe-tool-' + privateValues.api_key, 'read', privateValues);
    await complete('run_build', 'sandbox_execute', { ...privateValues, nested: JSON.stringify(privateValues) });
    await repo.finalizeRun(owner, runId, lease, { status: 'failed', errorCode: 'TOOL_ERROR', errorMessage: JSON.stringify(privateValues) });
    const result = await page(), serialized = JSON.stringify(result);
    for (const secret of Object.values(privateValues)) assert.ok(!serialized.includes(secret), secret);
    for (const field of ['arguments', 'result_json', 'stdout', 'toolCallId', 'leaseToken', 'workerId', 'sandboxId']) assert.ok(!serialized.includes('"' + field + '"'));
    assert.equal(result.items[0]!.toolName, 'unknown_tool');
    assert.equal(result.items[0]!.status, 'interrupted');
    assert.deepEqual(result.verification.checks, []);
    assert.equal(result.snapshotRevision, null);
  });

  it('only returns current checks with durable attempt and workspace provenance; legacy checks are missing', async () => {
    await complete('write_file', 'sandbox_write');
    await complete('run_build', 'sandbox_execute');
    await finish();
    const result = await page();
    assert.equal(result.attempt, 1); assert.equal(result.workspaceRevision, 1);
    assert.ok(result.items.every(s => s.attempt === 1 && s.workspaceRevision === 1));
    assert.equal(result.verification.state, 'current');
    assert.deepEqual(result.verification.checks, [{ name: 'Build', outcome: 'passed' }]);
    await db.pool.query('UPDATE agent_workspaces SET revision = revision + 1 WHERE owner_id = $1 AND id = $2', [owner, workspaceId]);
    assert.equal((await page()).verification.state, 'stale'); assert.deepEqual((await page()).verification.checks, []);
  });

  it('rejects stale finalization after a timed-out mutation and never reuses the earlier PASS', async () => {
    await complete('run_build', 'sandbox_execute');
    const old = await repo.captureEvidenceVersion(owner, runId);
    const n = await start('write_file', 'sandbox_write');
    await repo.recordStepFailed(owner, runId, lease, n, { errorCode: 'TIMEOUT', errorMessage: 'Synthetic timeout', durationMs: 20 });
    await assert.rejects(repo.finalizeRun(owner, runId, lease,
      { status: 'completed', summary: 'Stale', verifiedChecks: [{ name: 'run_build', outcome: 'passed' }] },
      { expectedEvidenceVersion: old }), /revision changed/);
    // Even a freshly captured stamp cannot turn a pre-mutation check into fresh evidence.
    await finish();
    const result = await page();
    assert.equal(result.items.at(-1)!.status, 'timed_out');
    assert.equal(result.verification.state, 'stale'); assert.deepEqual(result.verification.checks, []);
  });

  it('fences old attempt cursors and interrupted steps after worker takeover', async () => {
    await complete(); await start();
    const first = await page('?limit=1');
    await repo.releaseLease(owner, runId, lease);
    lease = (await repo.claimRun(owner, runId, 'replacement-worker'))!.leaseToken;
    assert.equal((await request('?cursor=' + first.nextCursor)).status, 409);
    const result = await page();
    assert.equal(result.attempt, 2); assert.equal(result.items[1]!.status, 'interrupted');
    assert.equal(result.items[1]!.attempt, 1);
    await assert.rejects(db.pool.query('UPDATE agent_run_steps SET attempt_number = 2 WHERE run_id = $1 AND step_number = 2', [runId]), /immutable|transition/);
  });

  it('distinguishes no-run verification and does not expose legacy completion assertions as current', async () => {
    await repo.finalizeRun(owner, runId, lease, { status: 'completed', summary: 'Legacy completion', verifiedChecks: [{ name: 'run_build', outcome: 'passed' }] });
    const result = await page(); assert.equal(result.verification.state, 'missing'); assert.deepEqual(result.verification.checks, []);
  });

  it('reports not_run for a completed run with no checks', async () => {
    await repo.finalizeRun(owner, runId, lease, { status: 'completed', summary: 'Read-only result', verifiedChecks: [] });
    assert.equal((await page()).verification.state, 'not_run');
  });

  it('retains interrupted steps and missing verification on cancellation', async () => {
    await start();
    await repo.finalizeRun(owner, runId, lease, { status: 'cancelled' });
    const result = await page();
    assert.equal(result.items[0]!.status, 'interrupted'); assert.equal(result.verification.state, 'missing');
  });

  it('rejects non-current PASS payloads and unsupported snapshot claims at the shared consumer boundary', async () => {
    const result = await page();
    assert.throws(() => agentStepHistorySchema.parse({ ...result,
      verification: { state: 'stale', checks: [{ name: 'Forged', outcome: 'passed' }] } }));
    assert.equal(agentStepHistorySchema.parse({ ...result, snapshotRevision: 99 }).snapshotRevision, 99);
    assert.throws(() => agentStepHistorySchema.parse({ ...result, snapshotRevision: 0 }));
    const projected = agentStepHistorySchema.parse({ ...result, leaseToken: 'synthetic-private-field' });
    assert.ok(!JSON.stringify(projected).includes('synthetic-private-field'));
  });

  it('upgrades populated 022 rows without inventing provenance and keeps the migration registry in sync', async () => {
    const schema = 'step_upgrade_' + randomUUID().replaceAll('-', '');
    await db.pool.query('CREATE SCHEMA ' + schema);
    const isolated = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: '-c search_path=' + schema });
    try {
      await runMigrations(isolated, MIGRATIONS.filter(m => m.version <= 22));
      const id = randomUUID(), ws = randomUUID(), run = randomUUID();
      await isolated.query("INSERT INTO users (id,email,display_name,password_hash) VALUES ($1,'upgrade@example.invalid','Synthetic','unused')", [id]);
      await isolated.query("INSERT INTO agent_workspaces (id,owner_id,name) VALUES ($1,$2,'Legacy')", [ws, id]);
      await isolated.query(`INSERT INTO agent_runs (id,owner_id,workspace_id,task,mode,runtime,model_alias,status,last_event_id,idempotency_key,request_fingerprint)
        VALUES ($1,$2,$3,'Legacy','execute','cloud','giga-agent-default','queued',1,$4,$5)`, [run, id, ws, randomUUID(), 'f'.repeat(64)]);
      await isolated.query("INSERT INTO agent_run_events (owner_id,run_id,sequence,event_type,status) VALUES ($1,$2,1,'run.status','queued')", [id, run]);
      const legacy = new AgentRepository(isolated);
      const claim = await legacy.claimRun(id, run, 'upgrade-worker');
      await legacy.recordStepStarted(id, run, claim!.leaseToken, { toolName: 'read_file', toolCallId: 'legacy-call', risk: 'read', arguments: {} });
      assert.deepEqual(await runMigrations(isolated, MIGRATIONS.filter(m => m.version <= 23)), ['023_agent_step_provenance']);
      assert.deepEqual(await runMigrations(isolated, MIGRATIONS.filter(m => m.version <= 23)), []);
      const row = (await isolated.query('SELECT attempt_number,workspace_revision FROM agent_run_steps')).rows[0];
      assert.deepEqual(row, { attempt_number: null, workspace_revision: null });
      const file = await readFile(new URL('../../src/db/migrations/023_agent_step_provenance.sql', import.meta.url), 'utf8');
      assert.equal(MIGRATIONS.find(m => m.version === 23)!.sql.trim(), file.replaceAll('\r\n', '\n').trim());
    } finally {
      await isolated.end(); await db.pool.query('DROP SCHEMA ' + schema + ' CASCADE');
    }
  });
});

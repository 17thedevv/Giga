import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createTestDatabase, type TestDbInstance } from '../test-db-helper.js';
import { createApp } from '../../src/app/create-app.js';
import { MIGRATIONS, runMigrations } from '../../src/db/migrate.js';
import { findMissingRuntimeTablePrivilege } from '../../src/db/runtime-privileges.js';
import { UserRepository } from '../../src/db/repositories/user-repository.js';
import { SessionRepository } from '../../src/db/repositories/session-repository.js';
import { generateSessionToken, hashSessionToken, SESSION_COOKIE_NAME } from '../../src/modules/auth/session.js';
import { AgentRepository } from '../../src/modules/agent/repository.js';
import { AgentService } from '../../src/modules/agent/service.js';
import { agentApprovalEffectHash, parseAgentApprovalEffect } from '../../src/modules/agent/approvals.js';
import { agentApprovalSchema } from '../../../../packages/contracts/agent.js';

const origin = 'http://localhost:3000';
describe('17T-78 bounded external-effect approvals on real PostgreSQL', { timeout: 30000 }, () => {
  let db: TestDbInstance;
  let repo: AgentRepository;
  let service: AgentService;
  let app: ReturnType<typeof createApp>;
  let owner: string;
  let other: string;
  let cookie: string;
  let otherCookie: string;
  let workspaceId: string;

  before(async () => {
    db = await createTestDatabase();
    assert.equal(db.isMemory, false, 'Dedicated real PostgreSQL required');
  });
  after(async () => { if (db) { await db.cleanup(); await db.pool.end(); } });

  beforeEach(async () => {
    await db.cleanup();
    repo = new AgentRepository(db.pool);
    service = new AgentService(repo);
    async function account() {
      const user = await new UserRepository(db.pool).createUser({
        email: randomUUID() + '@example.invalid', displayName: 'Synthetic approval fixture', passwordHash: 'unused',
      });
      const token = generateSessionToken();
      await new SessionRepository(db.pool).createSession({
        userId: user.id, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 120000),
      });
      return { id: user.id, cookie: SESSION_COOKIE_NAME + '=' + token };
    }
    const a = await account(), b = await account();
    owner = a.id; other = b.id; cookie = a.cookie; otherCookie = b.cookie;
    workspaceId = (await repo.createWorkspace(owner, 'Synthetic approval workspace')).id;
    app = createApp({ pool: db.pool, config: { nodeEnv: 'test', allowedOrigins: [origin] } });
  });

  function request(path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}, auth = cookie) {
    return app.request('/api/v1/agent' + path, {
      method, headers: { Cookie: auth, Origin: origin, 'Content-Type': 'application/json', ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  async function proposal(options: { expiryMs?: number; policyRevision?: string; mode?: 'ask' | 'plan' | 'execute' } = {}) {
    const id = randomUUID();
    const queued = await repo.enqueueRun(owner, {
      workspaceId, task: 'Synthetic external-effect approval fixture', mode: options.mode ?? 'execute',
      runtime: 'cloud', modelId: 'giga-agent-default',
    }, randomUUID(), 'f'.repeat(64));
    const claim = await repo.claimRun(owner, queued.run.id, 'synthetic-approval-worker-' + id);
    assert.ok(claim);
    const body = effect(options.expiryMs);
    const policy = options.policyRevision ?? 'external-effect-policy-v1';
    const made = await new AgentService(repo, policy).requestApproval(owner, queued.run.id, claim.leaseToken, body);
    return { approval: made, runId: queued.run.id, leaseToken: claim.leaseToken, body, policy };
  }

  function effect(expiryMs = 600000) {
    return {
      effectType: 'publish.preview', targetRef: 'repository:giga/demo',
      parameters: { branch: 'task/preview', visibility: 'private' },
      authorizationScope: ['repository:write:preview'],
      expiresAt: new Date(Date.now() + expiryMs).toISOString(),
    };
  }

  function decision(approval: { effectHash: string }, value: 'approve' | 'reject' = 'approve') {
    return { decision: value, effectHash: approval.effectHash };
  }

  it('serves an owner-scoped exact-effect DTO and records approval without enabling execution', async () => {
    const { approval, runId } = await proposal();
    const read = await request('/approvals/' + approval.id);
    assert.equal(read.status, 200); assert.equal(read.headers.get('cache-control'), 'private, no-store');
    const dto = agentApprovalSchema.parse((await read.json()).approval);
    assert.equal(dto.status, 'pending'); assert.deepEqual(dto.authorizationScope, ['repository:write:preview']);
    assert.deepEqual(dto.parameters, { branch: 'task/preview', visibility: 'private' });
    const response = await request('/approvals/' + approval.id + '/decision', 'POST', decision(approval), { 'Idempotency-Key': randomUUID() });
    assert.equal(response.status, 200);
    assert.equal(agentApprovalSchema.parse((await response.json()).approval).status, 'approved');
    assert.equal((await repo.getRun(owner, runId)).status, 'awaiting_approval');
    assert.equal((await (await request('/capabilities')).json()).capabilities.externalApproval.available, false);
    assert.equal((await db.pool.query('SELECT count(*)::int AS n FROM agent_approval_decisions')).rows[0].n, 1);
  });

  it('enforces session, Origin, strict DTO validation and indistinguishable owner 404', async () => {
    const { approval } = await proposal();
    assert.equal((await request('/approvals/' + approval.id, 'GET', undefined, {}, '')).status, 401);
    assert.equal((await request('/approvals/' + approval.id + '/decision', 'POST', decision(approval), {
      Cookie: '', 'Idempotency-Key': randomUUID(),
    })).status, 401);
    assert.equal((await request('/approvals/' + approval.id + '/decision', 'POST', decision(approval), {
      Origin: 'https://attacker.invalid', 'Idempotency-Key': randomUUID(),
    })).status, 403);
    assert.equal((await request('/approvals/' + approval.id + '/decision', 'POST', { ...decision(approval), extra: true }, {
      'Idempotency-Key': randomUUID(),
    })).status, 400);
    assert.equal((await request('/approvals/' + approval.id + '/decision', 'POST', decision(approval))).status, 400);
    const foreign = await request('/approvals/' + approval.id, 'GET', undefined, {}, otherCookie);
    const missing = await request('/approvals/' + randomUUID());
    assert.equal(foreign.status, 404); assert.equal(missing.status, 404);
    assert.deepEqual(await foreign.json(), await missing.json());
    const foreignDecision = await request('/approvals/' + approval.id + '/decision', 'POST', decision(approval), {
      'Idempotency-Key': randomUUID(),
    }, otherCookie);
    assert.equal(foreignDecision.status, 404);
  });

  it('replays the same idempotency key exactly and rejects effect or decision substitution', async () => {
    const { approval, body, policy } = await proposal();
    const key = randomUUID();
    const changed = agentApprovalEffectHash(parseAgentApprovalEffect({ ...body, targetRef: 'repository:giga/other' }, policy));
    assert.equal((await request('/approvals/' + approval.id + '/decision', 'POST',
      { decision: 'approve', effectHash: changed }, { 'Idempotency-Key': key })).status, 409);
    const first = await request('/approvals/' + approval.id + '/decision', 'POST', decision(approval), { 'Idempotency-Key': key });
    const replay = await request('/approvals/' + approval.id + '/decision', 'POST', decision(approval), { 'Idempotency-Key': key });
    assert.equal(first.status, 200); assert.equal(replay.status, 200);
    assert.equal((await replay.json()).approval.status, 'approved');
    assert.equal((await request('/approvals/' + approval.id + '/decision', 'POST',
      { decision: 'approve', effectHash: 'b'.repeat(64) }, { 'Idempotency-Key': randomUUID() })).status, 409);
    assert.equal((await request('/approvals/' + approval.id + '/decision', 'POST',
      decision(approval, 'reject'), { 'Idempotency-Key': key })).status, 409);
    const audit = (await db.pool.query('SELECT idempotency_key_hash FROM agent_approval_decisions')).rows[0];
    assert.equal(audit.idempotency_key_hash.length, 64); assert.notEqual(audit.idempotency_key_hash, key);
    assert.equal((await db.pool.query('SELECT count(*)::int AS n FROM agent_approval_decisions')).rows[0].n, 1);
  });

  it('locks one reject/approve decision under concurrent keys and prevents cross-approval key reuse', async () => {
    const { approval } = await proposal();
    const key = randomUUID();
    const results = await Promise.all([
      service.decideApproval(owner, approval.id, decision(approval, 'reject'), key),
      service.decideApproval(owner, approval.id, decision(approval, 'reject'), key),
      service.decideApproval(owner, approval.id, decision(approval, 'reject'), key),
    ]);
    assert.deepEqual(results.map(item => item.status), ['rejected', 'rejected', 'rejected']);
    assert.equal((await db.pool.query('SELECT count(*)::int AS n FROM agent_approval_decisions')).rows[0].n, 1);
    const second = await proposal();
    await assert.rejects(service.decideApproval(owner, second.approval.id, decision(second.approval), key), { code: 'CONFLICT' });
    assert.equal((await repo.getApproval(owner, second.approval.id)).status, 'pending');
  });

  it('binds canonical target, parameters, scope, policy and expiry; rejects sensitive fields', () => {
    const now = Date.now();
    const expiry = new Date(now + 600000).toISOString();
    const one = parseAgentApprovalEffect({
      effectType: 'publish.preview', targetRef: 'repository:giga/demo',
      parameters: { branch: 'preview', visibility: 'private' }, authorizationScope: ['repository:write:preview'],
      expiresAt: expiry,
    }, 'external-effect-policy-v1', now);
    const reordered = parseAgentApprovalEffect({
      effectType: 'publish.preview', targetRef: 'repository:giga/demo',
      parameters: { visibility: 'private', branch: 'preview' }, authorizationScope: ['repository:write:preview'],
      expiresAt: expiry,
    }, 'external-effect-policy-v1', now);
    assert.equal(agentApprovalEffectHash(one), agentApprovalEffectHash(reordered));
    assert.notEqual(agentApprovalEffectHash(one), agentApprovalEffectHash({
      ...one, targetRef: 'repository:giga/other',
    }));
    assert.throws(() => parseAgentApprovalEffect({ ...effect(), parameters: { apiToken: 'never-store' } },
      'external-effect-policy-v1', now), { code: 'VALIDATION_ERROR' });
    for (const change of [
      { authorizationScope: ['repository:write:all'] },
      { targetRef: 'C:/Users/synthetic/private' },
      { parameters: { branch: 'sk-synthetic-secret-value', visibility: 'private' } },
      { effectType: 'other' },
    ]) {
      assert.throws(() => parseAgentApprovalEffect({ ...effect(), ...change }, 'external-effect-policy-v1', now),
        { code: 'VALIDATION_ERROR' });
    }
    assert.throws(() => parseAgentApprovalEffect({ ...effect(), expiresAt: new Date(now + 3600000).toISOString() },
      'external-effect-policy-v1', now), { code: 'VALIDATION_ERROR' });
  });

  it('expires stale approvals and revokes pending requests after policy downgrade', async () => {
    const short = await proposal({ expiryMs: 1500 });
    await db.pool.query('SELECT pg_sleep(GREATEST(0, EXTRACT(EPOCH FROM ($1::timestamptz - clock_timestamp()))) + 0.01)', [short.approval.expiresAt]);
    const expired = await request('/approvals/' + short.approval.id + '/decision', 'POST', decision(short.approval), {
      'Idempotency-Key': randomUUID(),
    });
    assert.equal(expired.status, 409);
    assert.equal((await repo.getApproval(owner, short.approval.id)).status, 'expired');

    const stale = await proposal();
    const newerPolicy = new AgentService(repo, 'external-effect-policy-v2');
    await assert.rejects(newerPolicy.decideApproval(owner, stale.approval.id, decision(stale.approval), randomUUID()), { code: 'CONFLICT' });
    assert.equal((await repo.getApproval(owner, stale.approval.id)).status, 'revoked');
    assert.equal((await db.pool.query('SELECT count(*)::int AS n FROM agent_approval_decisions')).rows[0].n, 0);
  });

  it('invalidates an approved decision when the policy changes, including same-key replay', async () => {
    const { approval } = await proposal();
    const key = randomUUID();
    assert.equal((await service.decideApproval(owner, approval.id, decision(approval), key)).status, 'approved');
    const replacementPolicy = new AgentService(repo, 'external-effect-policy-v2');
    assert.equal((await replacementPolicy.getApproval(owner, approval.id)).status, 'revoked');
    await assert.rejects(replacementPolicy.decideApproval(owner, approval.id, decision(approval), key), { code: 'CONFLICT' });
    assert.equal((await repo.getApproval(owner, approval.id)).status, 'revoked');
    assert.equal((await db.pool.query('SELECT count(*)::int AS n FROM agent_approval_decisions')).rows[0].n, 1);
  });

  it('serializes cancel against approval, revokes decisions and fences a second worker', async () => {
    const { approval, runId, leaseToken, body } = await proposal();
    const staleWorker = await repo.claimRun(owner, runId, 'second-worker');
    assert.equal(staleWorker, null);
    await assert.rejects(repo.requestApproval(owner, runId, leaseToken, parseAgentApprovalEffect(body, 'external-effect-policy-v1')),
      { code: 'CONFLICT' });
    const [approved, cancelled] = await Promise.allSettled([
      service.decideApproval(owner, approval.id, decision(approval), randomUUID()),
      repo.cancelRun(owner, runId, randomUUID()),
    ]);
    assert.equal(cancelled.status, 'fulfilled');
    if (cancelled.status === 'fulfilled') assert.equal(cancelled.value.status, 'cancelled');
    if (approved.status === 'rejected') assert.equal((approved.reason as { code?: string }).code, 'CONFLICT');
    const final = await repo.getApproval(owner, approval.id);
    assert.equal(final.status, 'revoked');
    assert.ok(['0', '1'].includes(String((await db.pool.query('SELECT count(*) FROM agent_approval_decisions')).rows[0].count)));
  });

  it('allows only execute workers to create requests and denies stale lease creation', async () => {
    const queued = await repo.enqueueRun(owner, {
      workspaceId, task: 'Read-only fixture', mode: 'ask', runtime: 'cloud', modelId: 'giga-agent-default',
    }, randomUUID(), 'a'.repeat(64));
    const claim = await repo.claimRun(owner, queued.run.id, 'read-only-worker');
    assert.ok(claim);
    await assert.rejects(service.requestApproval(owner, queued.run.id, claim.leaseToken, effect()), { code: 'CONFLICT' });
    assert.equal((await db.pool.query('SELECT count(*)::int AS n FROM agent_approvals')).rows[0].n, 0);
    await assert.rejects(service.requestApproval(other, queued.run.id, claim.leaseToken, {}), { code: 'NOT_FOUND' });
  });

  it('runs with least-privileged runtime grants and keeps decisions immutable', async () => {
    const { approval } = await proposal();
    const runtime = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 1 });
    try {
      await runtime.query('SET ROLE giga_api_runtime');
      const client = await runtime.connect();
      try { assert.equal(await findMissingRuntimeTablePrivilege(client), undefined); }
      finally { client.release(); }
      const grants = (await runtime.query(
        "SELECT has_table_privilege(current_user,'agent_approvals','SELECT') AS can_read, " +
        "has_table_privilege(current_user,'agent_approvals','INSERT') AS can_insert, " +
        "has_column_privilege(current_user,'agent_approvals','status','UPDATE') AS can_decide, " +
        "has_table_privilege(current_user,'agent_approvals','DELETE') AS can_delete, " +
        "has_table_privilege(current_user,'agent_approval_decisions','UPDATE') AS can_rewrite_audit",
      )).rows[0];
      assert.deepEqual(grants, { can_read: true, can_insert: true, can_decide: true, can_delete: false, can_rewrite_audit: false });
      const result = await new AgentRepository(runtime).decideApproval(owner, approval.id, decision(approval), randomUUID(), 'external-effect-policy-v1');
      assert.equal(result.status, 'approved');
      const pending = await proposal();
      const runtimeClient = await runtime.connect();
      try {
        assert.equal((await runtimeClient.query('SELECT current_user AS role')).rows[0].role, 'giga_api_runtime');
        await assert.rejects(runtimeClient.query(
          "UPDATE agent_approvals SET status = 'approved', decided_at = NOW() WHERE id = $1", [pending.approval.id]),
        /matching decision record/);
        await assert.rejects(runtimeClient.query(
          "UPDATE agent_approvals SET target_ref = 'other' WHERE id = $1", [approval.id]),
        { code: '42501' });
        await assert.rejects(runtimeClient.query(
          "UPDATE agent_approval_decisions SET decision = 'reject' WHERE approval_id = $1", [approval.id]),
        { code: '42501' });
        assert.equal((await runtimeClient.query('SELECT decision FROM agent_approval_decisions WHERE approval_id = $1', [approval.id])).rows[0].decision, 'approve');
      } finally { runtimeClient.release(); }
    } finally { await runtime.end(); }
  });

  it('upgrades 024 idempotently and keeps migration SQL and registry identical', async () => {
    const sql = await readFile(new URL('../../src/db/migrations/026_agent_bounded_approvals.sql', import.meta.url), 'utf8');
    assert.equal(MIGRATIONS.find(migration => migration.version === 26)!.sql.trim().replace(/\r\n/g, '\n'), sql.trim().replace(/\r\n/g, '\n'));
    const schema = 'approval_upgrade_' + randomUUID().replaceAll('-', '');
    await db.pool.query('CREATE SCHEMA ' + schema);
    const isolated = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL, options: '-c search_path=' + schema, max: 2, statement_timeout: 5000,
    });
    try {
      await runMigrations(isolated, MIGRATIONS.filter(migration => migration.version <= 24));
      await new UserRepository(isolated).createUser({
        email: randomUUID() + '@example.invalid', displayName: 'Approval migration fixture', passwordHash: 'unused',
      });
      assert.deepEqual(await runMigrations(isolated), ['026_agent_bounded_approvals']);
      assert.deepEqual(await runMigrations(isolated), []);
      assert.equal((await isolated.query("SELECT to_regclass('agent_approval_decisions') IS NOT NULL AS ready")).rows[0].ready, true);
    } finally {
      await isolated.end();
      await db.pool.query('DROP SCHEMA ' + schema + ' CASCADE');
    }
  });
});

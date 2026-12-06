import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { createTestDatabase, type TestDbInstance } from '../test-db-helper.js';
import { createApp } from '../../src/app/create-app.js';
import { UserRepository } from '../../src/db/repositories/user-repository.js';
import { SessionRepository } from '../../src/db/repositories/session-repository.js';
import { generateSessionToken, hashSessionToken, SESSION_COOKIE_NAME } from '../../src/modules/auth/session.js';
import { AgentRepository } from '../../src/modules/agent/repository.js';
import { AgentService } from '../../src/modules/agent/service.js';
import { canonicalWorkspacePath, encodeWorkspaceFilesCursor, prepareSnapshotFiles, previewText, workspaceFilesQuery } from '../../src/modules/agent/workspace-files.js';
import { AGENT_WORKSPACE_SNAPSHOT_MIGRATION_VERSION, MIGRATIONS, REQUIRED_RUNTIME_MIGRATION_VERSIONS } from '../../src/db/migrate.js';
import { agentWorkspaceFileContentSchema, agentWorkspaceFilePageSchema } from '../../../../packages/contracts/agent.js';

const origin = 'http://localhost:3000';

describe('Agent workspace snapshot files', { timeout: 30000 }, () => {
  let db: TestDbInstance;
  let ownerId: string;
  let cookie: string;
  let otherCookie: string;
  let workspaceId: string;
  let repository: AgentRepository;
  let app: ReturnType<typeof createApp>;
  let activeRun: { id: string; leaseToken: string };

  before(async () => { db = await createTestDatabase(); });
  after(async () => { await db.cleanup(); await db.pool.end(); });

  beforeEach(async () => {
    await db.cleanup();
    const users = new UserRepository(db.pool);
    async function createOwner() {
      const id = (await users.createUser({ email: `${randomUUID()}@example.com`, displayName: 'Snapshot test', passwordHash: 'unused' })).id;
      const token = generateSessionToken();
      await new SessionRepository(db.pool).createSession({ userId: id, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 60000) });
      return { id, cookie: `${SESSION_COOKIE_NAME}=${token}` };
    }
    const owner = await createOwner(); const other = await createOwner();
    ownerId = owner.id; cookie = owner.cookie; otherCookie = other.cookie;
    repository = new AgentRepository(db.pool);
    workspaceId = (await new AgentService(repository).createWorkspace(ownerId, { source: { kind: 'blank' } })).id;
    app = createApp({ pool: db.pool, config: { nodeEnv: 'test', allowedOrigins: [origin] } });

    activeRun = await startRun();
  });

  function request(path: string, headers: Record<string, string> = {}) {
    return app.request(`/api/v1/agent${path}`, { headers: { Cookie: cookie, Origin: origin, ...headers } });
  }

  async function startRun() {
    const runId = randomUUID();
    await db.pool.query(`INSERT INTO agent_runs
      (id,owner_id,workspace_id,task,mode,runtime,model_alias,status,last_event_id,idempotency_key,request_fingerprint)
      VALUES ($1,$2,$3,'Snapshot fixture','execute','cloud','giga-agent-default','queued',1,$4,$5)`,
      [runId, ownerId, workspaceId, randomUUID(), 'a'.repeat(64)]);
    await db.pool.query(`INSERT INTO agent_run_events (owner_id,run_id,sequence,event_type,status)
      VALUES ($1,$2,1,'run.status','queued')`, [ownerId, runId]);
    await db.pool.query(`INSERT INTO agent_messages (owner_id,workspace_id,run_id,sequence,role,content)
      VALUES ($1,$2,$3,1,'user','Snapshot fixture')`, [ownerId, workspaceId, runId]);
    const claim = await repository.claimRun(ownerId, runId, 'snapshot-test-worker');
    assert.ok(claim);
    return { id: runId, leaseToken: claim.leaseToken };
  }

  const fixtureFiles = [
    { path: 'src/zeta.ts', content: Buffer.from('export const zeta = 1;') },
    { path: 'README.md', content: Buffer.from('# snapshot\n') },
    { path: 'src/alpha.ts', content: Buffer.from('export const alpha = 2;') },
    { path: 'assets/image.png', content: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00]) },
  ];

  async function publishAt(run: { id: string; leaseToken: string }, evidenceVersion: Awaited<ReturnType<AgentRepository['captureEvidenceVersion']>>, expectedRevision: number, files = fixtureFiles) {
    return repository.finalizeRun(ownerId, run.id, run.leaseToken, {
      status: 'completed', summary: 'Verified snapshot fixture',
      verifiedChecks: [{ name: 'run_tests', outcome: 'passed' }],
    }, { expectedEvidenceVersion: evidenceVersion, snapshot: { expectedRevision, files } });
  }

  async function publish(expectedRevision = 1, run = activeRun, files = fixtureFiles) {
    const evidenceVersion = await repository.captureEvidenceVersion(ownerId, run.id);
    const finalized = await publishAt(run, evidenceVersion, expectedRevision, files);
    assert.ok(finalized.snapshot);
    return finalized.snapshot;
  }

  it('canonicalizes paths and rejects traversal, platform paths, symlinks and oversized files', () => {
    for (const path of ['', '/etc/passwd', '../secret', 'src/../../secret', 'C:/boot.ini', 'src\\secret.ts', 'src//file.ts', 'src/./file.ts']) {
      assert.throws(() => canonicalWorkspacePath(path));
    }
    assert.throws(() => canonicalWorkspacePath(`src/e\u0301.ts`));
    assert.equal(canonicalWorkspacePath('src/alpha.ts'), 'src/alpha.ts');
    assert.throws(() => prepareSnapshotFiles([{ path: 'outside.txt', kind: 'symlink', content: Buffer.from('secret') }]), /symlinks/);
    assert.throws(() => prepareSnapshotFiles([{ path: 'large.txt', content: Buffer.alloc(2 * 1024 * 1024 + 1) }]), /size limit/);
    const longCursor = encodeWorkspaceFilesCursor(workspaceId, randomUUID(), 'a'.repeat(1024));
    assert.ok(longCursor.length <= 2048);
    assert.equal(workspaceFilesQuery({ cursor: [longCursor] }, workspaceId).cursor?.afterPath, 'a'.repeat(1024));
    assert.throws(() => workspaceFilesQuery({ cursor: [''] }, workspaceId));
    const preview = previewText('large.txt', Buffer.from(`${'x'.repeat(65534)}🙂tail`));
    assert.equal(Buffer.byteLength(preview.content), 65534); assert.equal(preview.truncated, true);
  });

  it('keeps migration SQL and runtime migration gates aligned', async () => {
    const sql = await readFile(new URL('../../src/db/migrations/025_agent_workspace_snapshots.sql', import.meta.url), 'utf8');
    const migration = MIGRATIONS.find(entry => entry.version === AGENT_WORKSPACE_SNAPSHOT_MIGRATION_VERSION);
    assert.equal(AGENT_WORKSPACE_SNAPSHOT_MIGRATION_VERSION, 25);
    assert.ok(REQUIRED_RUNTIME_MIGRATION_VERSIONS.includes(25));
    assert.equal(migration?.sql.trim().replace(/\r\n/g, '\n'), sql.trim().replace(/\r\n/g, '\n'));
  });

  it('lists owner-scoped immutable snapshots with bounded pagination and safe text previews', async () => {
    assert.equal((await request(`/workspaces/${workspaceId}/files`)).status, 409);
    const snapshot = await publish();
    const firstResponse = await request(`/workspaces/${workspaceId}/files?limit=2`);
    assert.equal(firstResponse.status, 200);
    assert.equal(firstResponse.headers.get('cache-control'), 'private, no-store');
    const first = agentWorkspaceFilePageSchema.parse(await firstResponse.json());
    assert.equal(first.snapshotId, snapshot.snapshotId); assert.equal(first.revision, 2);
    assert.deepEqual(first.items.map(file => file.path), ['README.md', 'assets/image.png']);
    assert.ok(first.nextCursor);

    const second = agentWorkspaceFilePageSchema.parse(await (await request(`/workspaces/${workspaceId}/files?limit=2&cursor=${encodeURIComponent(first.nextCursor!)}`)).json());
    assert.deepEqual(second.items.map(file => file.path), ['src/alpha.ts', 'src/zeta.ts']);
    assert.equal(second.nextCursor, null);

    const contentResponse = await request(`/workspaces/${workspaceId}/files/content?path=README.md&revision=2`);
    assert.equal(contentResponse.status, 200); assert.equal(contentResponse.headers.get('cache-control'), 'private, no-store');
    const content = agentWorkspaceFileContentSchema.parse(await contentResponse.json());
    assert.equal(content.contentType, 'text/plain; charset=utf-8'); assert.equal(content.content, '# snapshot\n');
    assert.equal(content.truncated, false);
    const restarted = createApp({ pool: db.pool, config: { nodeEnv: 'test', allowedOrigins: [origin] } });
    const recovered = await restarted.request(`/api/v1/agent/workspaces/${workspaceId}/files`, { headers: { Cookie: cookie, Origin: origin } });
    assert.equal(recovered.status, 200);
    assert.equal(agentWorkspaceFilePageSchema.parse(await recovered.json()).manifestSha256, first.manifestSha256);
    const binary = await request(`/workspaces/${workspaceId}/files/content?path=assets%2Fimage.png&revision=2`);
    // pg-mem does not preserve arbitrary BYTEA values; fail closed there. Real PostgreSQL must report a binary preview refusal.
    assert.equal(binary.status, db.isMemory ? 503 : 415, await binary.clone().text());
    assert.equal((await request(`/workspaces/${workspaceId}/files/content?path=README.md&revision=1`)).status, 409);
    assert.equal((await request(`/workspaces/${workspaceId}/files?limit=1&limit=2`)).status, 400);
    assert.equal((await request(`/workspaces/${workspaceId}/files?cursor=not-a-cursor`)).status, 400);
    assert.equal((await request(`/workspaces/${workspaceId}/files?cursor=`)).status, 400);

    const hidden = await app.request(`/api/v1/agent/workspaces/${workspaceId}/files?cursor=not-a-cursor`, {
      headers: { Cookie: otherCookie, Origin: origin },
    });
    assert.equal(hidden.status, 404);
  });

  it('rejects invalid UTF-8 text files without returning replacement-character output', async () => {
    await publish(1, activeRun, [{ path: 'invalid.txt', content: Buffer.from([0xff, 0xfe, 0x00]) }]);
    const response = await request(`/workspaces/${workspaceId}/files/content?path=invalid.txt&revision=2`);
    assert.equal(response.status, 415);
    assert.equal((await response.json()).error.code, 'BINARY_FILE_UNAVAILABLE');
  });

  it('rejects stale compare-and-swap revisions and stale page cursors', async () => {
    const first = await publish();
    const retryRun = await startRun();
    await assert.rejects(publish(1, retryRun, [{ path: 'next.txt', content: Buffer.from('stale') }]), { code: 'CONFLICT' });
    const cursorPage = agentWorkspaceFilePageSchema.parse(await (await request(`/workspaces/${workspaceId}/files?limit=1`)).json());
    assert.ok(cursorPage.nextCursor);
    const second = await publish(first.revision, retryRun, [{ path: 'next.txt', content: Buffer.from('new revision') }]);
    assert.equal(second.revision, first.revision + 1);
    assert.equal((await request(`/workspaces/${workspaceId}/files?limit=1&cursor=${encodeURIComponent(cursorPage.nextCursor!)}`)).status, 409);
    assert.equal((await db.pool.query('SELECT count(*)::int AS count FROM agent_workspace_snapshots WHERE workspace_id=$1', [workspaceId])).rows[0]?.count, 2);
  });

  it('allows only one concurrent publisher at a workspace revision', async (t) => {
    if (db.isMemory) return t.skip('Requires PostgreSQL row locks and transaction arbitration');
    const competingRun = await startRun();
    const versions = await Promise.all([
      repository.captureEvidenceVersion(ownerId, activeRun.id),
      repository.captureEvidenceVersion(ownerId, competingRun.id),
    ]);
    const results = await Promise.allSettled([
      publishAt(activeRun, versions[0]!, 1), publishAt(competingRun, versions[1]!, 1),
    ]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(results.filter(result => result.status === 'rejected').length, 1);
    assert.equal((await db.pool.query('SELECT count(*)::int AS count FROM agent_workspace_snapshots WHERE workspace_id=$1', [workspaceId])).rows[0]?.count, 1);
  });

  it('enforces immutable rows and least-privilege runtime grants in PostgreSQL', async (t) => {
    if (db.isMemory) return t.skip('Requires PostgreSQL triggers and ACL inspection');
    const snapshot = await publish();
    const blob = (await db.pool.query<{ id: string; sha256: string }>(
      'SELECT id,sha256 FROM agent_snapshot_blobs WHERE workspace_id=$1 AND snapshot_id=$2 LIMIT 1', [workspaceId,snapshot.snapshotId])).rows[0]!;
    await assert.rejects(db.pool.query(`INSERT INTO agent_workspace_snapshot_files
      (owner_id,workspace_id,snapshot_id,path,size_bytes,sha256,blob_id) VALUES ($1,$2,$3,'../escape.txt',0,$4,$5)`,
      [ownerId,workspaceId,snapshot.snapshotId,blob.sha256,blob.id]));
    await assert.rejects(db.pool.query('UPDATE agent_workspaces SET active_snapshot_id=$3 WHERE owner_id=$1 AND id=$2',
      [ownerId,workspaceId,randomUUID()]));
    for (const table of ['agent_workspace_snapshots', 'agent_snapshot_blobs', 'agent_workspace_snapshot_files']) {
      await assert.rejects(db.pool.query(`UPDATE ${table} SET owner_id=owner_id WHERE workspace_id=$1`, [workspaceId]), /immutable/);
      assert.equal((await db.pool.query(`SELECT has_table_privilege('giga_api_runtime',$1,'SELECT') AS read`, [table])).rows[0]?.read, true);
      const acl = (await db.pool.query(`SELECT has_table_privilege('giga_api_runtime',$1,'INSERT') AS insert,
        has_table_privilege('giga_api_runtime',$1,'UPDATE,DELETE,TRUNCATE') AS mutate`, [table])).rows[0];
      assert.equal(acl?.insert, true); assert.equal(acl?.mutate, false);
    }
    await assert.rejects(db.pool.query('DELETE FROM agent_workspace_snapshots WHERE id=$1', [snapshot.snapshotId]), /immutable/);
  });

  it('detects a content checksum mismatch before returning a text preview', async () => {
    await publish();
    const corruptedPool = { query: async (sql: string, values?: unknown[]) => {
      const result = await db.pool.query(sql, values);
      if (sql.includes('JOIN agent_snapshot_blobs')) {
        return { ...result, rows: result.rows.map((row: Record<string, unknown>) => ({ ...row, content: Buffer.from('tampered') })) };
      }
      return result;
    } } as unknown as pg.Pool;
    await assert.rejects(new AgentRepository(corruptedPool).getWorkspaceFileContent(ownerId, workspaceId, { path: ['README.md'], revision: ['2'] }), { code: 'SNAPSHOT_CORRUPT' });
  });
});

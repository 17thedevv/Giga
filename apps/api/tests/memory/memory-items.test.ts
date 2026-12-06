import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createApp } from '../../src/app/create-app.js';
import { MIGRATIONS } from '../../src/db/migrate.js';
import { findMissingRuntimeTablePrivilege } from '../../src/db/runtime-privileges.js';
import { UserRepository } from '../../src/db/repositories/user-repository.js';
import { SessionRepository } from '../../src/db/repositories/session-repository.js';
import { generateSessionToken, hashSessionToken, SESSION_COOKIE_NAME } from '../../src/modules/auth/session.js';
import { MemoryItemsRepository } from '../../src/modules/memory/items.js';
import { createTestDatabase, type TestDbInstance } from '../test-db-helper.js';

const origin = 'http://localhost:3000';
const suppressionKey = Buffer.alloc(32, 42);

describe('17T-81 owner-scoped Memory item CRUD on real PostgreSQL', { timeout: 30000 }, () => {
  let db: TestDbInstance;
  let app: ReturnType<typeof createApp>;
  let owner: { id: string; cookie: string };
  let other: { id: string; cookie: string };
  let items: MemoryItemsRepository;

  before(async () => {
    db = await createTestDatabase();
    assert.equal(db.isMemory, false, 'Dedicated PostgreSQL test database required');
  });
  after(async () => { if (db) { await db.cleanup(); await db.pool.end(); } });

  beforeEach(async () => {
    await db.cleanup();
    const users = new UserRepository(db.pool);
    const sessions = new SessionRepository(db.pool);
    const account = async () => {
      const user = await users.createUser({
        email: randomUUID() + '@example.invalid', displayName: 'Synthetic Memory CRUD fixture', passwordHash: 'unused',
      });
      const secret = generateSessionToken();
      await sessions.createSession({ userId: user.id, tokenHash: hashSessionToken(secret), expiresAt: new Date(Date.now() + 120000) });
      return { id: user.id, cookie: SESSION_COOKIE_NAME + '=' + secret };
    };
    owner = await account();
    other = await account();
    app = createApp({ pool: db.pool, config: { nodeEnv: 'test', allowedOrigins: [origin], memorySuppressionHmacKey: suppressionKey } });
    items = new MemoryItemsRepository(db.pool, suppressionKey);
  });

  function request(path = '', method = 'GET', body?: unknown, cookie = owner.cookie, headers: Record<string, string> = {}) {
    return app.request('/api/v1/memories' + path, {
      method,
      headers: {
        Cookie: cookie,
        Origin: origin,
        'Content-Type': 'application/json',
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  async function enableMemory() {
    const response = await app.request('/api/v1/memory/settings', {
      method: 'PATCH',
      headers: { Cookie: owner.cookie, Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true, expectedRevision: 0 }),
    });
    assert.equal(response.status, 200);
  }

  async function create(content: string, key: string = randomUUID(), category = 'fact', cookie = owner.cookie) {
    return request('', 'POST', { content, category, scope: 'global' }, cookie, { 'Idempotency-Key': key });
  }

  it('requires explicit opt-in and a server-only HMAC key before item writes', async () => {
    assert.equal((await request()).status, 200);
    assert.equal((await create('kept nowhere', 'memory-optin-required')).status, 403);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_items')).rowCount, 0);
    const appWithoutKey = createApp({ pool: db.pool, config: { nodeEnv: 'test', allowedOrigins: [origin] } });
    const response = await appWithoutKey.request('/api/v1/memories', {
      method: 'POST', headers: { Cookie: owner.cookie, Origin: origin, 'Idempotency-Key': 'missing-key-01', 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'cannot persist', category: 'fact' }),
    });
    assert.equal(response.status, 503);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_items')).rowCount, 0);
  });

  it('redacts recognized credentials, rejects unreviewed fields, and replays owner-scoped idempotent creates', async () => {
    await enableMemory();
    const rawSecret = 'The service uses apiKey=sk_example_memory_secret_12345';
    const key = 'memory-create-001';
    const first = await create(rawSecret, key, 'project_decision');
    assert.equal(first.status, 201);
    assert.equal(first.headers.get('cache-control'), 'private, no-store');
    const data = (await first.json()).memory;
    assert.equal(data.origin, 'manual'); assert.equal(data.scope, 'global'); assert.equal(data.revision, 1);
    assert.equal(data.indexStatus, 'pending');
    assert.equal(data.content.includes('sk_example_memory_secret_12345'), false);
    assert.equal(data.content, 'The service uses apiKey=[REDACTED_KEY]');
    assert.equal((await db.pool.query('SELECT content FROM memory_items WHERE user_id = $1', [owner.id])).rows[0]?.content.includes('sk_example_memory_secret_12345'), false);
    const replay = await create(rawSecret, key, 'project_decision');
    assert.equal(replay.status, 200);
    assert.equal((await replay.json()).memory.id, data.id);
    assert.equal((await db.pool.query('SELECT id FROM memory_items WHERE user_id = $1', [owner.id])).rowCount, 1);
    assert.equal((await create('different text', key)).status, 409);
    assert.equal((await request('/' + data.id, 'GET', undefined, other.cookie)).status, 404);
    assert.equal((await request('', 'POST', { content: 'x', category: 'fact', origin: 'automatic' }, owner.cookie, { 'Idempotency-Key': 'memory-create-002' })).status, 400);
    assert.equal((await request('', 'POST', { content: 'x', category: 'fact', userId: other.id }, owner.cookie, { 'Idempotency-Key': 'memory-create-003' })).status, 400);
    assert.equal((await request('', 'POST', { content: 'x', category: 'fact', source: { messageId: randomUUID() } }, owner.cookie, { 'Idempotency-Key': 'memory-create-004' })).status, 400);
  });

  it('paginates a stable owner-filtered active collection and rejects malformed cursors', async () => {
    await enableMemory();
    for (const value of ['first fact', 'second fact', 'third fact']) assert.equal((await create(value)).status, 201);
    const page1Response = await request('?limit=2');
    assert.equal(page1Response.status, 200);
    const page1 = await page1Response.json();
    assert.equal(page1.items.length, 2); assert.ok(page1.nextCursor);
    const page2Response = await request('?limit=2&cursor=' + encodeURIComponent(page1.nextCursor));
    const page2 = await page2Response.json();
    assert.equal(page2.items.length, 1); assert.equal(page2.nextCursor, null);
    assert.equal(new Set([...page1.items, ...page2.items].map((item: { id: string }) => item.id)).size, 3);
    assert.equal((await request()).status, 200);
    const otherPage = await (await request('', 'GET', undefined, other.cookie)).json();
    assert.deepEqual(otherPage, { items: [], nextCursor: null });
    assert.equal((await request('?limit=0')).status, 400);
    assert.equal((await request('?cursor=%%%')).status, 400);
    assert.equal((await request('?limit=1&limit=2')).status, 400);
  });

  it('uses expected item revisions and linearizes concurrent updates', async () => {
    await enableMemory();
    const created = await create('initial memory');
    const id = (await created.json()).memory.id as string;
    const results = await Promise.all([
      request('/' + id, 'PATCH', { content: 'updated memory', expectedRevision: 1 }),
      request('/' + id, 'PATCH', { category: 'goal', expectedRevision: 1 }),
    ]);
    assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
    const latest = await (await request('/' + id)).json();
    assert.equal(latest.memory.revision, 2);
    assert.equal((await request('/' + id, 'PATCH', { content: 'stale', expectedRevision: 1 })).status, 409);
    assert.equal((await request('/' + id, 'PATCH', { content: 'no revision' })).status, 400);
    assert.equal((await request('/' + id, 'PATCH', { content: 'x', expectedRevision: 0 })).status, 400);
    assert.equal((await request('/not-a-uuid')).status, 400);
    assert.equal((await request('/' + id, 'PATCH', { expectedRevision: 2, userId: other.id })).status, 400);
  });

  it('deletes content and stores only a keyed suppression fingerprint without cross-owner disclosure', async () => {
    await enableMemory();
    const content = 'Keep the reviewed database choice';
    const idempotencyKey = 'memory-delete-key-001';
    const response = await create(content, idempotencyKey);
    const id = (await response.json()).memory.id as string;
    assert.equal((await request('/' + id, 'DELETE')).status, 204);
    assert.equal((await request('/' + id)).status, 404);
    assert.equal((await request('/' + id, 'DELETE')).status, 404);
    assert.equal((await request('/' + id, 'DELETE', undefined, other.cookie)).status, 404);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_items WHERE user_id = $1 AND id = $2', [owner.id, id])).rowCount, 0);
    const suppression = await db.pool.query<{ fingerprint: string }>('SELECT fingerprint FROM memory_suppressions WHERE user_id = $1', [owner.id]);
    assert.equal(suppression.rowCount, 1);
    assert.match(suppression.rows[0]!.fingerprint, /^[0-9a-f]{64}$/);
    assert.equal(suppression.rows[0]!.fingerprint.includes(content), false);
    assert.equal(await items.isSuppressed(owner.id, ' Keep the   reviewed database choice '), true);
    assert.equal(await items.isSuppressed(other.id, content), false);
    assert.equal((await create(content, idempotencyKey)).status, 409);
  });

  it('serializes a create racing Memory opt-out without allowing post-opt-out storage', async () => {
    await enableMemory();
    const race = await Promise.all([
      app.request('/api/v1/memory/settings', {
        method: 'PATCH', headers: { Cookie: owner.cookie, Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: false, expectedRevision: 1 }),
      }),
      create('race candidate'),
    ]);
    assert.equal(race[0]!.status, 200);
    assert.ok(race[1]!.status === 201 || race[1]!.status === 403);
    const settings = await (await app.request('/api/v1/memory/settings', { headers: { Cookie: owner.cookie, Origin: origin } })).json();
    assert.equal(settings.settings.enabled, false);
    assert.equal((await db.pool.query('SELECT count(*)::int AS count FROM memory_items WHERE user_id = $1', [owner.id])).rows[0]?.count,
      race[1]!.status === 201 ? 1 : 0);
  });

  it('preserves deletion suppression while Memory is disabled in a concurrent opt-out race', async () => {
    await enableMemory();
    const created = await create('delete and disable together');
    const id = (await created.json()).memory.id as string;
    const results = await Promise.all([
      app.request('/api/v1/memory/settings', {
        method: 'PATCH', headers: { Cookie: owner.cookie, Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: false, expectedRevision: 1 }),
      }),
      request('/' + id, 'DELETE'),
    ]);
    assert.deepEqual(results.map(result => result.status).sort(), [200, 204]);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_items WHERE user_id = $1 AND id = $2', [owner.id, id])).rowCount, 0);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_suppressions WHERE user_id = $1', [owner.id])).rowCount, 1);
    const settings = await (await app.request('/api/v1/memory/settings', { headers: { Cookie: owner.cookie, Origin: origin } })).json();
    assert.equal(settings.settings.enabled, false);
  });

  it('keeps deleted create keys as privacy-safe tombstones and prevents retry resurrection', async () => {
    await enableMemory();
    const key = 'memory-delete-replay-001';
    const created = await create('retry should not restore me', key);
    const id = (await created.json()).memory.id as string;
    assert.equal((await request('/' + id, 'DELETE')).status, 204);
    assert.equal((await create('retry should not restore me', key)).status, 409);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_items WHERE user_id = $1', [owner.id])).rowCount, 0);
    const tombstone = await db.pool.query<{ request_hash: string; memory_id: string }>(
      'SELECT request_hash, memory_id FROM memory_create_idempotency WHERE user_id = $1', [owner.id],
    );
    assert.equal(tombstone.rowCount, 1); assert.equal(tombstone.rows[0]?.memory_id, id);
    assert.equal(tombstone.rows[0]?.request_hash.includes('retry should not restore me'), false);
  });

  it('applies migration 028 from the registry and enforces the runtime column ACL', async () => {
    const sql = await readFile(new URL('../../src/db/migrations/028_memory_items_crud.sql', import.meta.url), 'utf8');
    assert.equal(MIGRATIONS.find(migration => migration.version === 28)!.sql.trim(), sql.trim().replaceAll('\r\n', '\n'));
    const suppressionSql = await readFile(new URL('../../src/db/migrations/029_memory_delete_suppression.sql', import.meta.url), 'utf8');
    assert.equal(MIGRATIONS.find(migration => migration.version === 29)!.sql.trim(), suppressionSql.trim().replaceAll('\r\n', '\n'));
    await enableMemory();
    const runtime = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 1 });
    try {
      await runtime.query('SET ROLE giga_api_runtime');
      const repo = new MemoryItemsRepository(runtime, suppressionKey);
      const created = await repo.create(owner.id, { content: 'runtime role memory', category: 'fact' }, 'runtime-role-create');
      assert.equal(created.item.origin, 'manual');
      const client = await runtime.connect();
      try {
        assert.equal(await findMissingRuntimeTablePrivilege(client), undefined);
        await assert.rejects(db.pool.query(
          'INSERT INTO memory_suppressions (user_id, fingerprint) VALUES ($1, $2)', [owner.id, 'invalid'],
        ), { code: '23514' });
        await assert.rejects(client.query('UPDATE memory_items SET user_id = $1 WHERE user_id = $2', [other.id, owner.id]), { code: '42501' });
        await assert.rejects(client.query("UPDATE memory_items SET origin = 'automatic' WHERE user_id = $1", [owner.id]), { code: '42501' });
        await assert.rejects(client.query('DELETE FROM memory_suppressions WHERE user_id = $1', [owner.id]), { code: '42501' });
        await assert.rejects(client.query('UPDATE memory_create_idempotency SET memory_id = $1 WHERE user_id = $2', [randomUUID(), owner.id]), { code: '42501' });
        await assert.rejects(client.query('UPDATE memory_items SET revision = revision WHERE user_id = $1', [owner.id]), { code: 'P0001' });
        await client.query('DELETE FROM memory_items WHERE user_id = $1 AND id = $2', [owner.id, created.item.id]);
      } finally { client.release(); }
      assert.equal(await repo.isSuppressed(owner.id, 'runtime role memory'), true);
    } finally { await runtime.end(); }
  });

  it('does not recreate suppressions while a user account cascades its Memory data', async () => {
    await enableMemory();
    assert.equal((await create('account-scoped memory')).status, 201);
    await db.pool.query('DELETE FROM users WHERE id = $1', [owner.id]);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_items WHERE user_id = $1', [owner.id])).rowCount, 0);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_suppressions WHERE user_id = $1', [owner.id])).rowCount, 0);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_create_idempotency WHERE user_id = $1', [owner.id])).rowCount, 0);
  });
});

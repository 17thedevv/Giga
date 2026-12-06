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
import { MemoryConsentRepository } from '../../src/modules/memory/consent.js';
import { createTestDatabase, type TestDbInstance } from '../test-db-helper.js';

const origin = 'http://localhost:3000';

describe('17T-81 Memory consent on real PostgreSQL', { timeout: 30000 }, () => {
  let db: TestDbInstance;
  let app: ReturnType<typeof createApp>;
  let owner: { id: string; cookie: string };
  let other: { id: string; cookie: string };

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
        email: randomUUID() + '@example.invalid', displayName: 'Synthetic Memory consent fixture', passwordHash: 'unused',
      });
      const secret = generateSessionToken();
      await sessions.createSession({ userId: user.id, tokenHash: hashSessionToken(secret), expiresAt: new Date(Date.now() + 120000) });
      return { id: user.id, cookie: SESSION_COOKIE_NAME + '=' + secret };
    };
    owner = await account();
    other = await account();
    app = createApp({ pool: db.pool, config: { nodeEnv: 'test', allowedOrigins: [origin] } });
  });

  function request(body?: unknown, cookie = owner.cookie, requestOrigin = origin) {
    return app.request('/api/v1/memory/settings', {
      method: body === undefined ? 'GET' : 'PATCH',
      headers: { Cookie: cookie, Origin: requestOrigin, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  it('reads stable disabled defaults without creating state', async () => {
    const response = await request();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    const { settings } = await response.json();
    assert.deepEqual(Object.keys(settings).sort(), ['captureMode', 'enabled', 'revision', 'updatedAt', 'useInChat']);
    assert.equal(settings.enabled, false); assert.equal(settings.captureMode, 'suggest'); assert.equal(settings.revision, 0);
    assert.deepEqual((await (await request()).json()).settings, settings);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_settings')).rowCount, 0);
  });

  it('requires session and trusted Origin and rejects client-controlled identity or invalid revisions', async () => {
    assert.equal((await request(undefined, '')).status, 401);
    assert.equal((await request({ enabled: true, expectedRevision: 0 }, owner.cookie, 'https://untrusted.invalid')).status, 403);
    for (const body of [
      null, [], { expectedRevision: 0 }, { enabled: true }, { enabled: true, expectedRevision: -1 },
      { enabled: true, expectedRevision: 0, userId: other.id }, { enabled: 'true', expectedRevision: 0 },
    ]) assert.equal((await request(body)).status, 400);
    assert.equal((await db.pool.query('SELECT 1 FROM memory_settings')).rowCount, 0);
  });

  it('isolates owners and requires a deliberate switch to auto after disabling', async () => {
    assert.equal((await request({ captureMode: 'auto', expectedRevision: 0 })).status, 400);
    assert.equal((await request({ enabled: true, captureMode: 'auto', expectedRevision: 0 })).status, 400);
    const optedIn = await request({ enabled: true, expectedRevision: 0 });
    assert.equal(optedIn.status, 200);
    assert.equal((await optedIn.json()).settings.captureMode, 'suggest');
    const automatic = await request({ captureMode: 'auto', expectedRevision: 1 });
    assert.equal((await automatic.json()).settings.captureMode, 'auto');
    const disabled = await request({ enabled: false, expectedRevision: 2 });
    const disabledSettings = (await disabled.json()).settings;
    assert.equal(disabledSettings.enabled, false); assert.equal(disabledSettings.captureMode, 'suggest');
    const oldPolicy = await request({ captureMode: 'auto', expectedRevision: 2 });
    assert.equal(oldPolicy.status, 409);
    const optedInAgain = await request({ enabled: true, expectedRevision: 3 });
    assert.equal((await optedInAgain.json()).settings.captureMode, 'suggest');
    assert.equal((await (await request(undefined, other.cookie)).json()).settings.revision, 0);
  });

  it('admits one writer at revision zero and rejects concurrent stale writes', async () => {
    const responses = await Promise.all(Array.from({ length: 8 }, () => request({ enabled: true, expectedRevision: 0 })));
    assert.equal(responses.filter(result => result.status === 200).length, 1);
    assert.equal(responses.filter(result => result.status === 409).length, 7);
    const state = await new MemoryConsentRepository(db.pool).get(owner.id);
    assert.equal(state.revision, 1); assert.equal(state.enabled, true);
  });

  it('loads the migration registry and uses restricted runtime column grants', async () => {
    const sql = await readFile(new URL('../../src/db/migrations/027_memory_settings.sql', import.meta.url), 'utf8');
    assert.equal(MIGRATIONS.find(m => m.version === 27)!.sql.trim(), sql.trim().replaceAll('\r\n', '\n'));
    const runtime = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 1 });
    try {
      await runtime.query('SET ROLE giga_api_runtime');
      const repo = new MemoryConsentRepository(runtime);
      assert.equal((await repo.patch(owner.id, { enabled: true, expectedRevision: 0 })).revision, 1);
      assert.equal((await repo.patch(owner.id, { useInChat: false, expectedRevision: 1 })).useInChat, false);
      const client = await runtime.connect();
      try {
        assert.equal(await findMissingRuntimeTablePrivilege(client), undefined);
        await assert.rejects(client.query('UPDATE memory_settings SET user_id = $1 WHERE user_id = $2', [other.id, owner.id]), { code: '42501' });
        await assert.rejects(client.query('DELETE FROM memory_settings WHERE user_id = $1', [owner.id]), { code: '42501' });
      } finally { client.release(); }
    } finally { await runtime.end(); }
  });
});

// Native application/browser rehearsal using a disposable loopback PostgreSQL database.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { serve } from '../../../apps/api/node_modules/@hono/node-server/dist/index.mjs';
import { createApp } from '../../../apps/api/dist/app/create-app.js';
import { loadConfig } from '../../../apps/api/dist/app/config.js';
import { createWebUi } from '../../../apps/api/dist/app/web-ui.js';
import { createDatabasePool } from '../../../apps/api/dist/db/client.js';
import { runMigrations } from '../../../apps/api/dist/db/migrate.js';
import { browserSmoke } from './browser.mjs';
import { createBrowserFixture } from './fixture-server.mjs';

const flags = new Set(process.argv.slice(2));
assert.ok([...flags].every(flag => ['--cloud-demo', '--fixture-only'].includes(flag)), 'Unknown native browser smoke option');
assert.equal(process.env.GIGA_NATIVE_BROWSER_SMOKE, '1', 'Use an explicitly authorized disposable PostgreSQL database');
let database;
try {
  database = new URL(process.env.TEST_DATABASE_URL ?? '');
} catch {
  throw new Error('TEST_DATABASE_URL is missing or invalid');
}
assert.ok(['postgres:', 'postgresql:'].includes(database.protocol) &&
  ['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) &&
  /^\/[a-z0-9_]*test[a-z0-9_]*$/.test(database.pathname) &&
  !/prod|live|stag|main/.test(database.pathname),
  'TEST_DATABASE_URL must refer to a disposable PostgreSQL test database on loopback');

const pool = createDatabasePool({ connectionString: database.href });
try {
  await runMigrations(pool);
  for (const fixtureChat of flags.has('--fixture-only') ? [true] : [false, true]) {
    let app;
    const server = serve({
      fetch: request => app ? app.fetch(request) : new Response(null, { status: 503 }),
      hostname: '127.0.0.1',
      port: 0,
    });
    try {
      await once(server, 'listening');
      const base = 'http://127.0.0.1:' + server.address().port;
      const config = loadConfig({
        NODE_ENV: 'test',
        ALLOWED_ORIGINS: base,
        COOKIE_SECURE: 'false',
        AGENT_CLOUD_EXECUTION_ENABLED: 'false',
        CHAT_ENABLED: String(fixtureChat),
        ...(fixtureChat ? {
          GEMINI_API_KEY: 'test-only-provider-never-contacted',
          CHAT_MODEL_ID: 'gemini-3.1-flash-lite',
          CREDENTIAL_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
        } : {}),
      });
      app = createApp({ pool, config, ...(fixtureChat ? createBrowserFixture() : {}) });
      app.route('/', createWebUi());
      const email = 'native-browser-' + randomUUID() + '@example.invalid';
      const password = 'Browser!' + randomBytes(24).toString('hex');
      let conversationId;
      if (!fixtureChat) {
        const request = (path, data, cookie) => fetch(base + '/api/v1' + path, {
          method: 'POST',
          headers: { Origin: base, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
          body: JSON.stringify(data),
          signal: AbortSignal.timeout(5000),
        });
        const registered = await request('/auth/register', { email, password, displayName: 'Browser smoke' });
        assert.equal(registered.status, 201, 'Create disposable account for the disabled profile');
        const signedIn = await request('/auth/login', { email, password });
        assert.equal(signedIn.status, 200, 'Sign in to seed the disabled browser profile');
        const cookie = signedIn.headers.getSetCookie().find(value => value.startsWith('giga_session='))?.split(';')[0];
        assert.ok(cookie, 'Disposable account has an authenticated session');
        const created = await request('/conversations', { title: 'Native browser disabled fixture' }, cookie);
        assert.equal(created.status, 201, 'Create disposable conversation for deep links');
        conversationId = (await created.json()).conversation.id;
      }
      const result = await browserSmoke({ base, email, password, conversationId, fixtureChat, cloudDemo: flags.has('--cloud-demo') });
      console.log(JSON.stringify({ profile: fixtureChat ? 'deterministic provider' : 'Chat disabled', ...result }));
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  }
} finally {
  await pool.end();
}

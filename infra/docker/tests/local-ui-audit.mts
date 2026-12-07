// Test-only manual UI audit server. Never included in production images.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { serve } from '../../../apps/api/node_modules/@hono/node-server/dist/index.mjs';
import { createTestDatabase } from '../../../apps/api/tests/test-db-helper.js';
import { createApp } from '../../../apps/api/dist/app/create-app.js';
import { loadConfig } from '../../../apps/api/dist/app/config.js';
import { createWebUi } from '../../../apps/api/dist/app/web-ui.js';
import { createBrowserFixture } from './fixture-server.mjs';

assert.equal(process.env.GIGA_LOCAL_UI_AUDIT, '1');
assert.equal(process.env.TEST_DATABASE_URL, undefined, 'This UI-only fixture must not touch any configured database');
process.env.NODE_ENV = 'test';
const db = await createTestDatabase();
assert.equal(db.isMemory, true);
const origin = 'http://127.0.0.1:4181';
const config = loadConfig({ NODE_ENV: 'test', ALLOWED_ORIGINS: origin, COOKIE_SECURE: 'false', AGENT_CLOUD_EXECUTION_ENABLED: 'false', GEMINI_API_KEY: 'test-only-never-contacted', CHAT_MODEL_ID: 'gemini-3.1-flash-lite', CREDENTIAL_ENCRYPTION_KEY: randomBytes(32).toString('base64') });
const app = createApp({ pool: db.pool, config, ...createBrowserFixture() });
app.route('/', createWebUi());
const registered = await app.request('/api/v1/auth/register', { method:'POST', headers:{ Origin:origin, 'Content-Type':'application/json' }, body:JSON.stringify({email:'ui-audit@example.invalid',password:'LocalFixture!95',displayName:'UI Audit'}) });
assert.equal(registered.status,201);
serve({ fetch:app.fetch, hostname:'127.0.0.1',port:4181 },()=>console.log('Local UI audit ready: loopback-only, real API routes, explicit in-memory test database, deterministic provider, no external calls'));

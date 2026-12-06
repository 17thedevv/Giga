// Real PostgreSQL/HTTP + headless browser rehearsal. No provider or execution worker.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, sep, basename } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import pg from '../../../apps/api/node_modules/pg/lib/index.js';
import { startServer } from '../../../apps/api/dist/app/server.js';
import { runMigrations } from '../../../apps/api/dist/db/migrate.js';
import { AgentRepository } from '../../../apps/api/dist/modules/agent/repository.js';
import { UserRepository } from '../../../apps/api/dist/db/repositories/user-repository.js';
import { SessionRepository } from '../../../apps/api/dist/db/repositories/session-repository.js';
import { generateSessionToken, hashSessionToken, SESSION_COOKIE_NAME } from '../../../apps/api/dist/modules/auth/session.js';

assert.equal(process.env.GIGA_AGENT_STEP_BROWSER_SMOKE, '1', 'Explicit disposable-browser opt-in required');
const database = new URL(process.env.TEST_DATABASE_URL ?? '');
assert.ok(['127.0.0.1', 'localhost'].includes(database.hostname)
  && /^\/[a-z0-9_]*test[a-z0-9_]*$/.test(database.pathname)
  && !/prod|live|stag|main/.test(database.pathname), 'Dedicated loopback test database required');
const root = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const web = join(root, 'apps/web');
const harness = await mkdtemp(join(web, '.cache-step-browser-'));
const profile = await mkdtemp(join(tmpdir(), 'giga-step-browser-'));
const pool = new pg.Pool({ connectionString: database.href });
let api, vite, chrome, socket;
async function freePort() { const s = createServer(); s.listen(0, '127.0.0.1'); await once(s, 'listening'); const p = s.address().port; await new Promise(r => s.close(r)); return p; }
async function stopChild(child) {
  if (!child) return;
  if (child.exitCode === null) { child.kill(); await Promise.race([once(child, 'exit'), delay(3000)]); }
  child.stderr?.destroy(); child.stdout?.destroy(); child.unref();
}
try {
  const vitePort = await freePort(), base = 'http://127.0.0.1:' + vitePort;
  await runMigrations(pool);
  api = await startServer({ pool, port: 0, config: { nodeEnv: 'test', allowedOrigins: [base] } });
  const apiBase = 'http://127.0.0.1:' + api.server.address().port;
  const users = new UserRepository(pool), sessions = new SessionRepository(pool);
  async function account() {
    const user = await users.createUser({ email: randomUUID() + '@example.invalid', displayName: 'Synthetic browser account', passwordHash: 'unused' });
    const token = generateSessionToken();
    await sessions.createSession({ userId: user.id, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 120000) });
    return { user, token };
  }
  const a = await account(), b = await account();
  const repo = new AgentRepository(pool), workspace = await repo.createWorkspace(a.user.id, 'Synthetic browser workspace');
  const queued = await repo.enqueueRun(a.user.id, { workspaceId: workspace.id, task: 'Synthetic browser history',
    mode: 'execute', runtime: 'cloud', modelId: 'giga-agent-default' }, randomUUID(), 'f'.repeat(64));
  const id = queued.run.id;
  const claimed = await repo.claimRun(a.user.id, id, 'fixture-no-provider');
  assert.ok(claimed);
  const lease = claimed.leaseToken;
  for (let i = 0; i < 51; i++) {
    const name = i === 50 ? 'run_build' : 'read_file';
    const step = await repo.recordStepStarted(a.user.id, id, lease, { toolName: name, toolCallId: randomUUID(),
      risk: i === 50 ? 'sandbox_execute' : 'read', arguments: { api_key: 'synthetic-never-rendered' } });
    await repo.recordStepCompleted(a.user.id, id, lease, step.step.stepNumber,
      { output: { stdout: 'synthetic-never-rendered' }, durationMs: 1 });
  }
  const stamp = await repo.captureEvidenceVersion(a.user.id, id);
  const result = await repo.finalizeRun(a.user.id, id, lease, { status: 'completed', summary: 'Synthetic metadata fixture',
    verifiedChecks: [{ name: 'run_build', outcome: 'passed' }] }, { expectedEvidenceVersion: stamp });
  const source = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div>
<script type="module">
import React from 'react'; import {createRoot} from 'react-dom/client';
import {AgentDurableVerificationPanel} from '/src/features/agent/AgentDurableVerificationPanel.tsx';
import '/src/index.css'; import '/src/styles/workspace.css';
createRoot(document.getElementById('root')).render(React.createElement(AgentDurableVerificationPanel,{run:${JSON.stringify(result.run)},isDemo:false,historyEnabled:true}));
</script></body></html>`;
  await writeFile(join(harness, 'index.html'), source);
  vite = spawn(process.execPath, [join(web, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort'],
    { cwd: web, env: { ...process.env, VITE_API_PROXY_TARGET: apiBase }, stdio: 'ignore', windowsHide: true });
  for (let i = 0; ; i++) { try { if ((await fetch(base)).ok) break; } catch {} assert.ok(i < 80, 'Vite startup'); await delay(100); }
  chrome = spawn(process.env.CHROME_BIN ?? 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-background-networking',
    '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  const endpoint = await new Promise((res, rej) => {
    let text = ''; const timer = setTimeout(() => rej(new Error('Browser startup timeout')), 20000);
    chrome.once('error', rej);
    chrome.stderr.on('data', c => { text += c; const m = text.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); res(m[1]); } });
  });
  const target = (await (await fetch(endpoint.replace('ws:', 'http:').split('/devtools/')[0] + '/json/list')).json()).find(t => t.type === 'page');
  socket = new WebSocket(target.webSocketDebuggerUrl); await once(socket, 'open');
  let seq = 0; const pending = new Map();
  socket.addEventListener('message', e => { const r = JSON.parse(String(e.data)); const p = pending.get(r.id);
    if (p) { pending.delete(r.id); clearTimeout(p.timer); r.error ? p.reject(new Error('Browser protocol error')) : p.resolve(r.result); } });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq, timer = setTimeout(() => { pending.delete(id); reject(new Error('Browser command timeout: ' + method)); }, 15000);
    pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('Browser evaluation failed'); return r.result?.value; };
  async function wait(expression) { for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await delay(100); } throw new Error('Browser condition timeout: ' + expression); }
  const cookie = token => send('Network.setCookie', { name: SESSION_COOKIE_NAME, value: token, url: base + '/', httpOnly: true, sameSite: 'Lax' });
  await send('Page.enable'); await send('Network.enable'); await cookie(a.token);
  const url = base + '/' + basename(harness) + '/index.html';
  const checks = [];
  const ready = "document.body.textContent.includes('Verified checks passed')";
  for (const [name, width, height] of [['desktop', 1280, 800], ['mobile', 390, 844]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: name === 'mobile' });
    await send('Page.navigate', { url }); await wait(ready);
    assert.equal(await evaluate("document.querySelectorAll('[data-testid^=agent-step-item-]').length"), 50);
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Load more durable steps').click()");
    await wait("document.querySelectorAll('[data-testid^=agent-step-item-]').length===51");
    assert.equal(await evaluate("document.body.textContent.includes('synthetic-never-rendered')"), false);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), name + ' horizontal overflow');
    await evaluate("document.querySelector('[data-testid=agent-step-item-0]').click()");
    await wait("!!document.querySelector('[data-testid=agent-step-detail-drawer]')");
    const out = join(root, 'docs/evidence/17t-55-integration'); await mkdir(out, { recursive: true });
    const png = await send('Page.captureScreenshot', { format: 'png' }); await writeFile(join(out, name + '.png'), Buffer.from(png.data, 'base64'));
    checks.push(name + ': real HTTP pagination, current checks, drawer, no private output, no overflow');
  }
  await cookie(b.token);
  await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Refresh step history').click()");
  await wait("document.body.textContent.includes('Run not found or unavailable for this account.')");
  assert.equal(await evaluate(ready), false); checks.push('cross-owner refresh denies access and clears PASS');
  await cookie(a.token); await send('Page.reload'); await wait(ready); checks.push('refresh/reconnect reloads authoritative history');
  console.log(JSON.stringify({ checks, providerCalls: 0, cloudExecutionEnabled: false }));
} finally {
  socket?.close(); await stopChild(chrome); await stopChild(vite);
  if (api) { api.server.closeAllConnections(); await new Promise(r => api.server.close(r)); }
  await pool.end();
  assert.ok(resolve(harness).startsWith(resolve(web) + sep) && basename(harness).startsWith('.cache-step-browser-'));
  assert.ok(resolve(profile).startsWith(resolve(tmpdir()) + sep) && basename(profile).startsWith('giga-step-browser-'));
  await rm(harness, { recursive: true, force: true });
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
}

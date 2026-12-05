#!/usr/bin/env node
import { randomBytes, randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { connect as tlsConnect } from 'node:tls';
import { fileURLToPath } from 'node:url';

const USAGE = [
  'Usage: GIGA_LIVE_CLOUD_SMOKE=1 node infra/docker/tests/cloud-demo-smoke.mjs \\',
  '  --origin=https://demo.example.com [--live-chat] [--skip-redirect-check] [--cleanup] [--timeout-ms=45000] [--output=PATH]',
].join('\n');

export function parseCloudSmokeArgs(argv, env = process.env) {
  if (env.GIGA_LIVE_CLOUD_SMOKE !== '1') {
    throw new Error(`Refusing live HTTP/HTTPS probe without GIGA_LIVE_CLOUD_SMOKE=1.\n${USAGE}`);
  }
  const value = (name) => argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const allowedFlags = new Set(['--live-chat', '--skip-redirect-check', '--cleanup']);
  if (argv.some((arg) => !allowedFlags.has(arg) && !/^--(origin|output|timeout-ms)=.+/.test(arg))) {
    throw new Error(`Unsupported argument.\n${USAGE}`);
  }
  const rawOrigin = value('origin');
  if (!rawOrigin) {
    throw new Error(`Missing --origin=https://... argument.\n${USAGE}`);
  }
  let parsed;
  try {
    parsed = new URL(rawOrigin);
  } catch {
    throw new Error('Invalid --origin URL');
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error('--origin must be an exact clean https://host origin');
  }
  const rawTimeout = value('timeout-ms');
  const timeoutMs = rawTimeout ? Number(rawTimeout) : 45000;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 5000 || timeoutMs > 120000) {
    throw new Error('--timeout-ms must be an integer between 5000 and 120000');
  }
  return {
    origin: parsed.origin,
    hostname: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 443,
    liveChat: argv.includes('--live-chat'),
    skipRedirectCheck: argv.includes('--skip-redirect-check'),
    cleanup: argv.includes('--cleanup'),
    timeoutMs,
    outputPath: value('output'),
  };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function extractSessionCookie(response) {
  const cookies = response.headers.getSetCookie?.() ?? [];
  const raw = cookies.find((header) => header.startsWith('giga_session='));
  assert(raw, 'Expected Set-Cookie: giga_session=... header');
  assert(/;\s*HttpOnly\b/i.test(raw), 'Session cookie must include HttpOnly');
  assert(/;\s*SameSite=Lax\b/i.test(raw), 'Session cookie must include SameSite=Lax');
  assert(/;\s*Secure\b/i.test(raw), 'HTTPS session cookie must include Secure');
  return raw.split(';')[0];
}

async function readJson(response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Expected JSON response (status ${response.status})`);
  }
}

async function readSseStream(response, timeoutMs, onEvent) {
  const contentType = response.headers.get('content-type') ?? '';
  assert(contentType.includes('text/event-stream'), `Expected text/event-stream, got ${contentType}`);
  assert(response.body, 'SSE response has no readable body');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const events = [];
  let buffer = '';
  const startedAt = Date.now();

  const readChunk = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await Promise.race([
        reader.read(),
        new Promise((_, reject) => {
          controller.signal.addEventListener('abort', () => reject(new Error('SSE stream read timed out')), { once: true });
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    while (true) {
      const { value, done } = await readChunk();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? '';
      for (const block of blocks) {
        if (!block.trim() || block.startsWith(':')) continue;
        let eventName = 'message';
        const dataLines = [];
        for (const line of block.split(/\r?\n/)) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
        }
        const payload = dataLines.length ? JSON.parse(dataLines.join('\n')) : {};
        const item = { event: eventName, data: payload, offsetMs: Date.now() - startedAt };
        events.push(item);
        if (onEvent) await onEvent(item);
      }
    }
  } finally {
    try { await reader.cancel(); } catch { /* ignore */ }
  }
  return events;
}

async function probeUntrustedHostTls(hostname, port, timeoutMs) {
  return await new Promise((resolveProbe, rejectProbe) => {
    let settled = false;
    let data = '';
    const socket = tlsConnect({ host: hostname, port, servername: hostname, timeout: timeoutMs }, () => {
      socket.write('GET /health HTTP/1.1\r\nHost: untrusted.example.invalid\r\nConnection: close\r\n\r\n');
    });
    const finish = (ok, detail) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (ok) resolveProbe(detail);
      else rejectProbe(new Error(detail));
    };
    socket.on('data', (chunk) => {
      data += chunk.toString('utf8');
      if (/^HTTP\/\d\.\d\s+2\d\d\b/m.test(data)) {
        finish(false, 'Untrusted Host header unexpectedly received HTTP 2xx');
      }
    });
    socket.on('end', () => finish(true, data ? data.split(/\r?\n/)[0] : 'closed without HTTP body (Nginx 444)'));
    socket.on('close', () => finish(true, data ? data.split(/\r?\n/)[0] : 'connection closed (Nginx 444)'));
    socket.on('timeout', () => finish(false, 'TLS untrusted-host probe timed out'));
    socket.on('error', (err) => {
      if (err.code === 'ECONNRESET' || err.code === 'EPIPE') {
        finish(true, `connection reset (${err.code})`);
      } else {
        finish(false, `TLS untrusted-host probe failed: ${err.message}`);
      }
    });
  });
}

async function main() {
  const options = parseCloudSmokeArgs(process.argv.slice(2), process.env);
  const { origin, hostname, port, liveChat, skipRedirectCheck, cleanup, timeoutMs, outputPath } = options;
  const steps = [];
  const runCheck = async (name, fn) => {
    const started = Date.now();
    const details = await fn();
    const entry = { name, status: 'PASS', durationMs: Date.now() - started, ...(details ? { details } : {}) };
    steps.push(entry);
    console.log(`[PASS] ${name} (${entry.durationMs}ms)`);
  };
  const apiHeaders = (cookie, json = true) => ({
    Origin: origin,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...(cookie ? { Cookie: cookie } : {}),
  });
  async function login(email, password, label) {
    const response = await fetch(origin + '/api/v1/auth/login', {
      method: 'POST',
      headers: apiHeaders(undefined),
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    assert(response.status === 200, 'Login ' + label + ' returned ' + response.status);
    return extractSessionCookie(response);
  }

  if (!skipRedirectCheck) {
    await runCheck('HTTP redirects to HTTPS and untrusted Host is rejected', async () => {
      const httpRes = await fetch(`http://${hostname}/health`, {
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
      });
      assert(httpRes.status === 301 || httpRes.status === 308, `Expected HTTP 301/308 redirect, got ${httpRes.status}`);
      const location = httpRes.headers.get('location') ?? '';
      assert(location.startsWith(`https://${hostname}`), `Unexpected redirect location: ${location}`);
      const tlsHostResult = await probeUntrustedHostTls(hostname, port, timeoutMs);
      return { redirectStatus: httpRes.status, untrustedHost: tlsHostResult };
    });
  }

  await runCheck('HTTPS health, SPA entrypoints, and strict security headers', async () => {
    const healthRes = await fetch(`${origin}/health`, { signal: AbortSignal.timeout(timeoutMs) });
    assert(healthRes.status === 200, `/health returned ${healthRes.status}`);
    const health = await readJson(healthRes);
    assert(health.status === 'ok' && health.service === 'giga-api', 'Unexpected /health payload');

    for (const path of ['/', '/login', '/chat']) {
      const pageRes = await fetch(`${origin}${path}`, { signal: AbortSignal.timeout(timeoutMs) });
      assert(pageRes.status === 200, `${path} returned ${pageRes.status}`);
      assert((pageRes.headers.get('content-type') ?? '').includes('text/html'), `${path} must serve text/html`);
      assert(pageRes.headers.get('cache-control') === 'no-store', `${path} must have Cache-Control: no-store`);
      if (path === '/') {
        const hsts = pageRes.headers.get('strict-transport-security') ?? '';
        const csp = pageRes.headers.get('content-security-policy') ?? '';
        assert(/max-age=\d+/.test(hsts), 'Missing Strict-Transport-Security header');
        assert(csp.includes("default-src 'self'"), 'Missing Content-Security-Policy default-src self');
      }
    }
    const iconRes = await fetch(`${origin}/favicon.svg`, { signal: AbortSignal.timeout(timeoutMs) });
    assert(iconRes.status === 200, `/favicon.svg returned ${iconRes.status}`);
    return { service: health.service };
  });

  await runCheck('CSRF protection rejects missing and foreign Origin', async () => {
    for (const headers of [
      { 'Content-Type': 'application/json' },
      { 'Content-Type': 'application/json', Origin: 'https://evil.example.invalid' },
    ]) {
      const res = await fetch(`${origin}/api/v1/auth/register`, {
        method: 'POST',
        headers,
        body: '{}',
        signal: AbortSignal.timeout(timeoutMs),
      });
      assert(res.status === 403, `Expected CSRF 403 rejection, got ${res.status}`);
    }
  });

  const tag = randomBytes(6).toString('hex');
  const emailA = `cloud-smoke-a-${tag}@demo.invalid`;
  const emailB = `cloud-smoke-b-${tag}@demo.invalid`;
  const passwordA = `Giga!${randomBytes(16).toString('base64url')}`;
  const passwordB = `Giga!${randomBytes(16).toString('base64url')}`;
  let cookieA = '';
  let conversationId = '';

  await runCheck('Register, login, session cookies, isolation, and logout lifecycle', async () => {
    const anonMe = await fetch(`${origin}/api/v1/auth/me`, { signal: AbortSignal.timeout(timeoutMs) });
    assert(anonMe.status === 401, `Anonymous /auth/me returned ${anonMe.status}`);

    const regA = await fetch(`${origin}/api/v1/auth/register`, {
      method: 'POST',
      headers: apiHeaders(undefined),
      body: JSON.stringify({ email: emailA, password: passwordA, displayName: 'Cloud Smoke A' }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    assert(regA.status === 201, `Register A returned ${regA.status}`);
    cookieA = await login(emailA, passwordA, 'A');

    const regB = await fetch(`${origin}/api/v1/auth/register`, {
      method: 'POST',
      headers: apiHeaders(undefined),
      body: JSON.stringify({ email: emailB, password: passwordB, displayName: 'Cloud Smoke B' }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    assert(regB.status === 201, `Register B returned ${regB.status}`);
    const cookieB = await login(emailB, passwordB, 'B');

    const convRes = await fetch(`${origin}/api/v1/conversations`, {
      method: 'POST',
      headers: apiHeaders(cookieA),
      body: JSON.stringify({ title: `Cloud Demo Smoke ${tag}` }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    assert(convRes.status === 201, `Create conversation returned ${convRes.status}`);
    conversationId = (await readJson(convRes)).conversation?.id ?? '';
    assert(conversationId, 'Missing created conversation id');

    const crossRead = await fetch(`${origin}/api/v1/conversations/${conversationId}`, {
      headers: { Cookie: cookieB },
      signal: AbortSignal.timeout(timeoutMs),
    });
    assert(crossRead.status === 404, `Cross-account read must return 404, got ${crossRead.status}`);

    const logoutB = await fetch(`${origin}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Origin: origin, Cookie: cookieB },
      signal: AbortSignal.timeout(timeoutMs),
    });
    assert(logoutB.status === 204, `Logout B returned ${logoutB.status}`);

    const staleMeB = await fetch(`${origin}/api/v1/auth/me`, {
      headers: { Cookie: cookieB },
      signal: AbortSignal.timeout(timeoutMs),
    });
    assert(staleMeB.status === 401, `Logged-out session must return 401, got ${staleMeB.status}`);

    cookieA = await login(emailA, passwordA, 'A after B signs out');

    const meA = await fetch(`${origin}/api/v1/auth/me`, {
      headers: { Cookie: cookieA },
      signal: AbortSignal.timeout(timeoutMs),
    });
    assert(meA.status === 200, `Authenticated /auth/me returned ${meA.status}`);
    assert((await readJson(meA)).user?.email === emailA, 'Authenticated user email mismatch');
  });

  await runCheck('Agent Cloud remains explicitly disabled', async () => {
    const capRes = await fetch(`${origin}/api/v1/agent/capabilities`, {
      headers: { Cookie: cookieA },
      signal: AbortSignal.timeout(timeoutMs),
    });
    assert(capRes.status === 200, `/agent/capabilities returned ${capRes.status}`);
    const caps = await readJson(capRes);
    assert(caps.capabilities?.cloudRuntime?.available === false, 'Agent cloudRuntime must be unavailable');
  });

  if (liveChat) {
    await runCheck('Real Chat SSE stream, persistence, Stop, Retry, and Regenerate', async () => {
      const modelsRes = await fetch(`${origin}/api/v1/models`, {
        headers: { Cookie: cookieA },
        signal: AbortSignal.timeout(timeoutMs),
      });
      assert(modelsRes.status === 200, `/models returned ${modelsRes.status}`);
      const { models } = await readJson(modelsRes);
      assert(Array.isArray(models) && models.length > 0, 'Expected configured model list with CHAT_ENABLED=true');

      const streamRes = await fetch(`${origin}/api/v1/conversations/${conversationId}/messages:stream`, {
        method: 'POST',
        headers: { ...apiHeaders(cookieA), 'Idempotency-Key': randomUUID() },
        body: JSON.stringify({ content: 'Reply in one short sentence confirming cloud health check.' }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      assert(streamRes.status === 200, `Turn 1 messages:stream returned ${streamRes.status}`);
      const turn1Events = await readSseStream(streamRes, timeoutMs);
      assert(turn1Events.some((e) => e.event === 'message.started'), 'Turn 1 missing message.started');
      const turn1Deltas = turn1Events.filter((e) => e.event === 'message.delta');
      assert(turn1Deltas.length >= 1, 'Turn 1 missing message.delta');
      assert(turn1Events.some((e) => e.event === 'message.completed'), 'Turn 1 did not emit message.completed');

      const detail1Res = await fetch(`${origin}/api/v1/conversations/${conversationId}`, {
        headers: { Cookie: cookieA },
        signal: AbortSignal.timeout(timeoutMs),
      });
      assert(detail1Res.status === 200, `Reload conversation returned ${detail1Res.status}`);
      const detail1 = await readJson(detail1Res);
      assert(Array.isArray(detail1.messages) && detail1.messages.length >= 2, 'Expected persisted user + assistant messages');
      const turn1UserMsg = [...detail1.messages].reverse().find((m) => m.role === 'user');
      assert(turn1UserMsg?.id, 'Missing turn 1 userMessageId');

      const regenRes = await fetch(`${origin}/api/v1/conversations/${conversationId}/generations:stream`, {
        method: 'POST',
        headers: { ...apiHeaders(cookieA), 'Idempotency-Key': randomUUID() },
        body: JSON.stringify({ userMessageId: turn1UserMsg.id, action: 'regenerate' }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      assert(regenRes.status === 200, `Regenerate returned ${regenRes.status}`);
      const regenEvents = await readSseStream(regenRes, timeoutMs);
      assert(regenEvents.some((e) => e.event === 'message.completed'), 'Regenerate did not emit message.completed');

      const stopStreamRes = await fetch(`${origin}/api/v1/conversations/${conversationId}/messages:stream`, {
        method: 'POST',
        headers: { ...apiHeaders(cookieA), 'Idempotency-Key': randomUUID() },
        body: JSON.stringify({ content: 'List the integers from 1 to 40, one per line with descriptions.' }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      assert(stopStreamRes.status === 200, `Turn 2 messages:stream returned ${stopStreamRes.status}`);
      let cancelRequested = false;
      let stoppedGenerationId = '';
      const stopEvents = await readSseStream(stopStreamRes, timeoutMs, async (evt) => {
        if (!cancelRequested && (evt.event === 'message.started' || evt.event === 'message.delta') && evt.data?.generationId) {
          cancelRequested = true;
          stoppedGenerationId = evt.data.generationId;
          const cancelRes = await fetch(`${origin}/api/v1/conversations/${conversationId}/generations/${stoppedGenerationId}/cancel`, {
            method: 'POST',
            headers: { Origin: origin, Cookie: cookieA, 'Idempotency-Key': randomUUID() },
            body: '',
            signal: AbortSignal.timeout(timeoutMs),
          });
          assert(cancelRes.status === 200 || cancelRes.status === 202, `Cancel returned ${cancelRes.status}`);
        }
      });
      assert(cancelRequested && stoppedGenerationId, 'Turn 2 never triggered generation cancel');

      let genStatus = '';
      for (let attempt = 0; attempt < 15; attempt++) {
        const genStateRes = await fetch(`${origin}/api/v1/conversations/${conversationId}/generations/${stoppedGenerationId}`, {
          headers: { Cookie: cookieA },
          signal: AbortSignal.timeout(timeoutMs),
        });
        assert(genStateRes.status === 200, `Generation status check returned ${genStateRes.status}`);
        genStatus = (await readJson(genStateRes)).generation?.status ?? '';
        if (genStatus !== 'pending' && genStatus !== 'streaming') break;
        await new Promise((resolveDelay) => setTimeout(resolveDelay, 150));
      }
      assert(['stopped', 'interrupted', 'completed'].includes(genStatus), `Unexpected post-cancel status: ${genStatus}`);

      const detail2Res = await fetch(`${origin}/api/v1/conversations/${conversationId}`, {
        headers: { Cookie: cookieA },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const detail2 = await readJson(detail2Res);
      const turn2UserMsg = [...(detail2.messages ?? [])].reverse().find((m) => m.role === 'user');
      assert(turn2UserMsg?.id, 'Missing turn 2 userMessageId');

      const retryAction = genStatus === 'completed' ? 'regenerate' : 'retry';
      const retryRes = await fetch(`${origin}/api/v1/conversations/${conversationId}/generations:stream`, {
        method: 'POST',
        headers: { ...apiHeaders(cookieA), 'Idempotency-Key': randomUUID() },
        body: JSON.stringify({ userMessageId: turn2UserMsg.id, action: retryAction }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      assert(retryRes.status === 200, `${retryAction} returned ${retryRes.status}`);
      const retryEvents = await readSseStream(retryRes, timeoutMs);
      assert(retryEvents.some((e) => e.event === 'message.completed'), `${retryAction} did not emit message.completed`);

      return {
        modelCount: models.length,
        turn1Deltas: turn1Deltas.length,
        turn1FirstDeltaMs: turn1Deltas[0]?.offsetMs,
        turn1CompletedMs: turn1Events.find((e) => e.event === 'message.completed')?.offsetMs,
        stopSeenEventCount: stopEvents.length,
        postCancelStatus: genStatus,
        followUpAction: retryAction,
      };
    });
  } else {
    steps.push({ name: 'Real Chat SSE stream, persistence, Stop, Retry, and Regenerate', status: 'SKIPPED', reason: 'Pass --live-chat to exercise live LLM calls' });
    console.log('[SKIP] Real Chat SSE stream (--live-chat not passed)');
  }

  if (cleanup && conversationId) {
    await runCheck('Cleanup disposable smoke conversation', async () => {
      const delRes = await fetch(`${origin}/api/v1/conversations/${conversationId}`, {
        method: 'DELETE',
        headers: { Origin: origin, Cookie: cookieA },
        signal: AbortSignal.timeout(timeoutMs),
      });
      assert(delRes.status === 204, `Conversation cleanup returned ${delRes.status}`);
    });
  }

  const report = {
    checkedAt: new Date().toISOString(),
    origin,
    liveChat,
    steps,
  };
  if (outputPath) {
    await writeFile(resolve(outputPath), JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
    console.log(`Sanitized cloud smoke report written to ${resolve(outputPath)}`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`[FAIL] ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}

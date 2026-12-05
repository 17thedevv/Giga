import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, describe, it } from 'node:test';
import pg from 'pg';
import type { ChatUsageResponse } from '../../../../packages/contracts/chat.js';
import { loadConfig } from '../../src/app/config.js';
import { createApp } from '../../src/app/create-app.js';
import { startServer } from '../../src/app/server.js';
import { MIGRATIONS, runMigrations } from '../../src/db/migrate.js';
import { generateSessionToken, hashSessionToken, SESSION_COOKIE_NAME } from '../../src/modules/auth/session.js';
import { ChatUsageRepository, type ChatUsageLimits } from '../../src/modules/chat/chat-usage.js';
import { PostgresGenerationRepository } from '../../src/modules/chat/generation-repository.js';
import { CredentialEncryption } from '../../src/modules/credentials/encryption.js';
import { ChatCredentialsService } from '../../src/modules/credentials/service.js';
import { createChatEngine, type ChatProviderConfig } from '../../src/modules/llm/chat-bootstrap.js';
import { CHAT_MODEL_ID, type ProviderTransport } from '../../src/modules/llm/providers/gemini/gemini-provider.js';
import { geminiFrame, providerResponse } from '../llm/gemini-fixture.js';
import { createTestDatabase, type TestDbInstance } from '../test-db-helper.js';

const ORIGIN = 'http://localhost:3000';
const USAGE_PATH = '/api/v1/me/chat-usage';
const PLATFORM_A = 'fixture-platform-credential-a';
const PLATFORM_B = 'fixture-platform-credential-b';
const PERSONAL = 'fixture-personal-credential-c';
const UPSTREAM_PRIVATE = 'fixture-private-upstream-detail';
const chat: ChatProviderConfig = {
  apiKey: PLATFORM_A, modelId: CHAT_MODEL_ID, maxOutputTokens: 32,
};
const encryption = new CredentialEncryption(Buffer.alloc(32, 7).toString('base64'));
const requiresPostgres = !process.env.TEST_DATABASE_URL && 'Requires PostgreSQL transactions and triggers';

type Account = { id: string; conversation: string; cookie: string };
type App = ReturnType<typeof createApp>;

function invalidGoogleKey(): Response {
  return Response.json({ error: {
    message: UPSTREAM_PRIVATE,
    details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', domain: 'googleapis.com', reason: 'API_KEY_INVALID' }],
  } }, { status: 400 });
}

async function createConversation(pool: pg.Pool, ownerId: string): Promise<string> {
  const id = randomUUID();
  await pool.query("INSERT INTO conversations (id, user_id, title) VALUES ($1, $2, 'Quota fixture')", [id, ownerId]);
  return id;
}

async function account(pool: pg.Pool): Promise<Account> {
  const id = randomUUID();
  const token = generateSessionToken();
  await pool.query("INSERT INTO users (id, email, display_name, password_hash) VALUES ($1, $2, 'Quota fixture', 'unused')",
    [id, id + '@example.invalid']);
  await pool.query("INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, NOW() + interval '5 minutes')",
    [randomUUID(), id, hashSessionToken(token)]);
  return { id, conversation: await createConversation(pool, id), cookie: SESSION_COOKIE_NAME + '=' + token };
}

function submit(app: App, user: Account, key = randomUUID(), body: unknown = { content: 'A fixture prompt' }, route = 'messages:stream') {
  return app.request(`/api/v1/conversations/${user.conversation}/${route}`, {
    method: 'POST',
    headers: { Cookie: user.cookie, Origin: ORIGIN, 'Idempotency-Key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function readUsage(app: App, user: Account): Promise<ChatUsageResponse> {
  const response = await app.request(USAGE_PATH, { headers: { Cookie: user.cookie } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  return response.json() as Promise<ChatUsageResponse>;
}

async function assertRejected(response: Response, code: string): Promise<void> {
  assert.equal(response.status, 429);
  assert.match(response.headers.get('retry-after') ?? '', /^[1-9]\d*$/);
  assert.equal((await response.json() as { error: { code: string } }).error.code, code);
}

describe('Giga Key durable usage', { skip: requiresPostgres, timeout: 30000 }, () => {
  let db: TestDbInstance;
  let owner: Account;
  let second: Account;

  before(async () => { db = await createTestDatabase(); });
  beforeEach(async () => {
    await db.cleanup();
    await seedDemoBudget();
    owner = await account(db.pool);
    second = await account(db.pool);
  });
  after(async () => {
    if (db) {
      await setPolicy({ perUser: 20, platform: 200 });
      await db.cleanup();
      await db.pool.end();
    }
  });

  async function setPolicy(limits: ChatUsageLimits): Promise<void> {
    await db.pool.query('UPDATE chat_platform_quota_policy SET per_user_limit=$1, platform_limit=$2',
      [limits.perUser, limits.platform]);
  }

  async function seedDemoBudget(input: { state?: 'active' | 'paused' | 'exhausted'; calls?: number; outputTokens?: number } = {}): Promise<void> {
    await db.pool.query('DELETE FROM chat_gemini_acceptance_attempts');
    await db.pool.query(`INSERT INTO chat_gemini_acceptance_budget
      (singleton, budget_id, state, provider_call_limit, output_token_limit, max_output_tokens_per_attempt,
       reconciled_provider_calls, reconciled_output_tokens, consumed_provider_calls, reserved_output_tokens,
       reconciliation_ref, reconciled_at)
      VALUES (TRUE, $1, $2, 20, 20480, 1024, $3, $4, 0, 0, 'isolated synthetic PostgreSQL fixture', clock_timestamp())
      ON CONFLICT (singleton) DO UPDATE SET budget_id=EXCLUDED.budget_id, state=EXCLUDED.state,
        reconciled_provider_calls=EXCLUDED.reconciled_provider_calls, reconciled_output_tokens=EXCLUDED.reconciled_output_tokens,
        consumed_provider_calls=0, reserved_output_tokens=0, reconciliation_ref=EXCLUDED.reconciliation_ref,
        reconciled_at=EXCLUDED.reconciled_at`,
    [randomUUID(), input.state ?? 'active', input.calls ?? 0, input.outputTokens ?? 0]);
  }

  function appFor(limits: ChatUsageLimits, transport: ProviderTransport = async () => providerResponse(),
    chatConfig = chat, logs: string[] = [], pool = db.pool): App {
    return createApp({ pool, llmEngine: createChatEngine(chatConfig, transport), providerTransport: transport,
      config: { chat: chatConfig, chatUsageLimits: limits, credentialEncryption: encryption, allowedOrigins: [ORIGIN] },
      logSink: (entry) => { logs.push(JSON.stringify(entry)); } });
  }

  async function selectPersonal(user: Account): Promise<string> {
    const service = new ChatCredentialsService(db.pool, encryption);
    const saved = await service.save(user.id, 'gemini', PERSONAL);
    await service.setPreference(user.id, 'byok', saved.id);
    return saved.id;
  }

  async function ledger(user: Account) {
    return (await db.pool.query(`SELECT credential_mode, status, provider_attempts, input_tokens::integer, output_tokens::integer
      FROM chat_generation_usage WHERE owner_id = $1`, [user.id])).rows;
  }

  async function budgetLedger() {
    return (await db.pool.query(`SELECT reconciled_provider_calls, consumed_provider_calls, reconciled_output_tokens, reserved_output_tokens
      FROM chat_gemini_acceptance_budget WHERE singleton`)).rows[0];
  }

  it('serializes concurrent provider attempts across independent API pools against the shared acceptance budget', async () => {
    await seedDemoBudget({ calls: 19, outputTokens: 19 * 1024 });
    let calls = 0;
    const transport: ProviderTransport = async () => { calls++; return providerResponse(); };
    const independentPool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
    try {
      const apps = [appFor({ perUser: 20, platform: 200 }, transport),
        appFor({ perUser: 20, platform: 200 }, transport, chat, [], independentPool)];
      const responses = await Promise.all([submit(apps[0]!, owner), submit(apps[1]!, second)]);
      const bodies = await Promise.all(responses.map((response) => response.text()));
      assert.deepEqual(responses.map((response) => response.status), [200, 200]);
      assert.equal(bodies.filter((body) => body.includes('message.completed')).length, 1);
      assert.equal(bodies.filter((body) => body.includes('DEMO_PROVIDER_BUDGET_EXHAUSTED')).length, 1);
      assert.equal(calls, 1);
      assert.deepEqual(await budgetLedger(), {
        reconciled_provider_calls: '19', consumed_provider_calls: '1',
        reconciled_output_tokens: '19456', reserved_output_tokens: '32',
      });
    } finally { await independentPool.end(); }
  });

  it('rejects an exhausted provider budget before network dispatch and reports exact shared metadata', async () => {
    await seedDemoBudget({ state: 'exhausted', calls: 20, outputTokens: 20480 });
    let calls = 0;
    const response = await submit(appFor({ perUser: 20, platform: 200 }, async () => { calls++; return providerResponse(); }), owner);
    const body = await response.text();
    assert.equal(response.status, 200);
    assert.match(body, /DEMO_PROVIDER_BUDGET_EXHAUSTED/);
    assert.equal(calls, 0);
    assert.deepEqual((await readUsage(appFor({ perUser: 20, platform: 200 }), owner)).demoProviderBudget, {
      availability: 'exhausted',
      providerCalls: { limit: 20, used: 20, remaining: 0 },
      outputTokens: { limit: 20480, reserved: 20480, remaining: 0 },
      maxOutputTokensPerAttempt: 1024,
    });
  });

  it('charges each Gemini pool failover separately before dispatch', async () => {
    let calls = 0;
    const config: ChatProviderConfig = { ...chat, apiKeys: [PLATFORM_A, PLATFORM_B] };
    const app = appFor({ perUser: 20, platform: 200 }, async () => {
      calls++;
      return calls === 1 ? invalidGoogleKey() : providerResponse();
    }, config);
    assert.match(await (await submit(app, owner)).text(), /message.completed/);
    assert.equal(calls, 2);
    assert.deepEqual(await ledger(owner), [{
      credential_mode: 'platform', status: 'completed', provider_attempts: 2, input_tokens: 5, output_tokens: 3,
    }]);
    assert.deepEqual(await budgetLedger(), {
      reconciled_provider_calls: '0', consumed_provider_calls: '2',
      reconciled_output_tokens: '0', reserved_output_tokens: '64',
    });
  });

  it('retains an uncertain reservation after interruption and reports it after a new repository instance', async () => {
    const usage = new ChatUsageRepository(db.pool, { perUser: 20, platform: 200 });
    const repository = new PostgresGenerationRepository(db.pool, 2, usage);
    const admission = await repository.admit({ ownerId: owner.id, conversationId: owner.conversation,
      modelId: 'giga-chat-default', key: randomUUID(), fingerprint: 'cancel-reservation', content: 'Cancel fixture' });
    await repository.start(owner.id, admission.generation.id);
    await usage.recordAttempt(owner.id, admission.generation.id, admission.credentialMode, 1024);
    await repository.finalize(owner.id, admission.generation, '', 'interrupted', 'INTERRUPTED');
    const afterRestart = new ChatUsageRepository(db.pool, { perUser: 20, platform: 200 });
    const report = await afterRestart.usage(owner.id, true, true);
    assert.equal(report.demoProviderBudget!.providerCalls.used, 1);
    assert.equal(report.demoProviderBudget!.outputTokens.reserved, 1024);
    assert.deepEqual(await budgetLedger(), {
      reconciled_provider_calls: '0', consumed_provider_calls: '1',
      reconciled_output_tokens: '0', reserved_output_tokens: '1024',
    });
  });

  it('does not dispatch when the reconciled budget ledger is missing or paused', async () => {
    await db.pool.query('DELETE FROM chat_gemini_acceptance_budget');
    let calls = 0;
    const transport: ProviderTransport = async () => { calls++; return providerResponse(); };
    const response = await submit(appFor({ perUser: 20, platform: 200 }, transport), owner);
    assert.match(await response.text(), /DEMO_PROVIDER_BUDGET_UNAVAILABLE/);
    assert.equal(calls, 0);
    assert.equal((await readUsage(appFor({ perUser: 20, platform: 200 }), owner)).demoProviderBudget!.availability, 'unavailable');
    await seedDemoBudget({ state: 'paused' });
    const paused = await submit(appFor({ perUser: 20, platform: 200 }, transport), second);
    assert.match(await paused.text(), /DEMO_PROVIDER_BUDGET_UNAVAILABLE/);
    assert.equal(calls, 0);
  });

  it('charges one successful request and reconciles a duplicate even when its account quota is exhausted', async () => {
    await setPolicy({ perUser: 1, platform: 3 });
    let calls = 0;
    const app = appFor({ perUser: 1, platform: 3 }, async (_url, init) => {
      calls++;
      assert.equal(JSON.parse(String(init.body)).generationConfig.maxOutputTokens, 32);
      assert.equal((await ledger(owner))[0]?.provider_attempts, 1);
      return providerResponse();
    });
    const key = randomUUID();
    assert.match(await (await submit(app, owner, key)).text(), /message.completed/);
    const duplicate = await submit(app, owner, key);
    assert.equal(duplicate.status, 409);
    assert.ok((await duplicate.json() as { generation?: unknown }).generation);
    await assertRejected(await submit(app, owner), 'CHAT_USER_QUOTA_EXHAUSTED');
    assert.deepEqual((await readUsage(app, owner)).platform, { availability: 'user_quota_exhausted', limit: 1, used: 1, remaining: 0 });
    assert.deepEqual(await ledger(owner), [{
      credential_mode: 'platform', status: 'completed', provider_attempts: 1, input_tokens: 5, output_tokens: 3,
    }]);
    assert.equal(calls, 1);
    assert.equal((await db.pool.query("SELECT id FROM messages WHERE conversation_id = $1 AND role = 'user'", [owner.conversation])).rowCount, 1);
  });

  it('serializes platform and per-account limits across independent app instances', async () => {
    await setPolicy({ perUser: 5, platform: 1 });
    const apps = [appFor({ perUser: 5, platform: 1 }), appFor({ perUser: 5, platform: 1 })];
    const crossTenant = await Promise.all([submit(apps[0]!, owner), submit(apps[1]!, second)]);
    assert.deepEqual(crossTenant.map((entry) => entry.status).sort(), [200, 429]);
    const admitted = crossTenant.findIndex((entry) => entry.ok);
    assert.match(await crossTenant[admitted]!.text(), /message.completed/);
    await assertRejected(crossTenant[1 - admitted]!, 'CHAT_PLATFORM_QUOTA_EXHAUSTED');
    const other = admitted === 0 ? second : owner;
    assert.deepEqual((await readUsage(apps[0]!, other)).platform,
      { availability: 'platform_quota_exhausted', limit: 5, used: 0, remaining: 5 });

    const person = await account(db.pool);
    const third = { ...person, conversation: await createConversation(db.pool, person.id) };
    await setPolicy({ perUser: 1, platform: 10 });
    const sameAccountApps = [appFor({ perUser: 1, platform: 10 }), appFor({ perUser: 1, platform: 10 })];
    const sameAccount = await Promise.all([submit(sameAccountApps[0]!, person), submit(sameAccountApps[1]!, third)]);
    assert.deepEqual(sameAccount.map((entry) => entry.status).sort(), [200, 429]);
    assert.match(await sameAccount.find((entry) => entry.ok)!.text(), /message.completed/);
    await assertRejected(sameAccount.find((entry) => !entry.ok)!, 'CHAT_USER_QUOTA_EXHAUSTED');
  });

  it('fails closed when a second API process uses a different quota policy', async () => {
    const limits = { perUser: 2, platform: 1 };
    await setPolicy(limits);
    let attempts = 0;
    const transport = async () => { attempts++; return providerResponse(); };
    const expected = appFor(limits, transport);
    const independentPool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
    try {
      const drifted = createApp({ pool: independentPool, llmEngine: createChatEngine(chat, transport),
        config: { chat, chatUsageLimits: { perUser: 10, platform: 20 }, allowedOrigins: [ORIGIN] } });
      const [blocked, accepted] = await Promise.all([submit(drifted, second), submit(expected, owner)]);
      assert.equal(blocked.status, 503);
      assert.equal((await drifted.request(USAGE_PATH, { headers: { Cookie: second.cookie } })).status, 503);
      assert.match(await accepted.text(), /message.completed/);
    } finally {
      await independentPool.end();
    }
    await assertRejected(await submit(expected, second), 'CHAT_PLATFORM_QUOTA_EXHAUSTED');
    assert.equal(attempts, 1);
    assert.deepEqual(await ledger(second), []);
  });

  it('binds simultaneous idempotency replays to the same generation and charge', async () => {
    const key = randomUUID();
    await setPolicy({ perUser: 1, platform: 1 });
    const responses = await Promise.all([appFor({ perUser: 1, platform: 1 }), appFor({ perUser: 1, platform: 1 })]
      .map((app) => submit(app, owner, key)));
    assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
    const stream = await responses.find((response) => response.ok)!.text();
    const replay = await responses.find((response) => response.status === 409)!.json() as { generation: { id: string } };
    assert.ok(stream.includes(replay.generation.id));
    assert.equal((await ledger(owner)).length, 1);
  });

  it('counts real pool failover separately and skips transport during provider cooldown', async () => {
    const seen: string[] = [];
    const transport: ProviderTransport = async (_url, init) => {
      seen.push(new Headers(init.headers).get('x-goog-api-key') ?? '');
      if (seen.length === 1) return invalidGoogleKey();
      if (seen.length === 3) return new Response(UPSTREAM_PRIVATE, { status: 429, headers: { 'Retry-After': '60' } });
      return providerResponse();
    };
    const logs: string[] = [];
    await setPolicy({ perUser: 8, platform: 12 });
    const app = appFor({ perUser: 8, platform: 12 }, transport, { ...chat, apiKeys: [PLATFORM_A, PLATFORM_B] }, logs);
    assert.match(await (await submit(app, owner)).text(), /message.completed/);
    for (let i = 0; i < 2; i++) {
      const stream = await (await submit(app, owner)).text();
      assert.match(stream, /PROVIDER_RATE_LIMIT/);
      assert.doesNotMatch(stream, /fixture-private|fixture-platform/);
    }
    assert.deepEqual(seen, [PLATFORM_A, PLATFORM_B, PLATFORM_B]);
    assert.deepEqual((await ledger(owner)).map((row) => row.provider_attempts).sort(), [0, 1, 2]);
    assert.equal((await readUsage(app, owner)).platform.used, 3);
    assert.doesNotMatch(logs.join(''), /fixture-private|fixture-platform/);
  });

  it('isolates BYOK from platform quota, credentials, other accounts and unauthenticated sessions', async () => {
    const credentialId = await selectPersonal(owner);
    const seen: string[] = [];
    let personalKeyAccepted = false;
    await setPolicy({ perUser: 1, platform: 1 });
    const app = appFor({ perUser: 1, platform: 1 }, async (_url, init) => {
      const key = new Headers(init.headers).get('x-goog-api-key') ?? '';
      seen.push(key);
      return key === PERSONAL && !personalKeyAccepted ? invalidGoogleKey() : providerResponse();
    });
    const unauthorized = await app.request(USAGE_PATH);
    assert.equal(unauthorized.status, 401);
    assert.equal(unauthorized.headers.get('cache-control'), 'no-store');
    assert.equal((await app.request(`/api/v1/me/provider-credentials/${credentialId}`, {
      method: 'DELETE', headers: { Cookie: second.cookie, Origin: ORIGIN },
    })).status, 404);
    const invalid = await (await submit(app, owner)).text();
    assert.match(invalid, /BYOK_CREDENTIAL_INVALID/);
    assert.doesNotMatch(invalid, /fixture-personal|fixture-private/);
    assert.deepEqual(await ledger(owner), [{
      credential_mode: 'byok', status: 'failed', provider_attempts: 1, input_tokens: null, output_tokens: null,
    }]);
    assert.match(await (await submit(app, second)).text(), /message.completed/);
    assert.deepEqual(seen, [PERSONAL, PLATFORM_A]);
    const mine = await readUsage(app, owner);
    assert.equal(mine.selectedMode, 'byok');
    assert.equal(mine.credentialStatus, 'unverified');
    assert.equal(mine.platform.used, 0);
    assert.equal(mine.byok.used, 1);
    assert.doesNotMatch(JSON.stringify(mine), new RegExp(`fixture-|ciphertext|nonce|tag|${credentialId}`));
    const theirs = await readUsage(app, second);
    assert.equal(theirs.selectedMode, 'platform');
    assert.equal(theirs.credentialStatus, 'missing');
    assert.equal(theirs.byok.used, 0);

    const validated = await app.request(`/api/v1/me/provider-credentials/${credentialId}/validate`, {
      method: 'POST', headers: { Cookie: owner.cookie, Origin: ORIGIN },
    });
    assert.equal(validated.status, 200);
    assert.equal((await readUsage(app, owner)).credentialStatus, 'invalid');
    assert.match(await (await submit(app, owner)).text(), /BYOK_CREDENTIAL_INVALID/);
    assert.deepEqual(seen, [PERSONAL, PLATFORM_A, PERSONAL]); // The validation probe, no second generation attempt.

    personalKeyAccepted = true;
    await selectPersonal(owner);
    assert.equal((await readUsage(app, owner)).platform.availability, 'platform_quota_exhausted');
    assert.match(await (await submit(app, owner)).text(), /message.completed/);
    assert.deepEqual(seen, [PERSONAL, PLATFORM_A, PERSONAL, PERSONAL]);
    assert.equal((await readUsage(app, owner)).platform.used, 0);
    assert.equal((await readUsage(app, owner)).byok.used, 3);
  });

  it('fails safely when the mode changes between admission and credential resolution', async () => {
    const credentialId = await selectPersonal(owner);
    const usage = new ChatUsageRepository(db.pool, { perUser: 1, platform: 1 });
    const repo = new PostgresGenerationRepository(db.pool, 2, usage);
    const admitted = await repo.admit({ ownerId: owner.id, conversationId: owner.conversation, modelId: 'giga-chat-default',
      content: 'Select safely', key: randomUUID(), fingerprint: 'fixture' });
    assert.equal(admitted.credentialMode, 'byok');
    const service = new ChatCredentialsService(db.pool, encryption);
    await service.setPreference(owner.id, 'platform', null);
    await assert.rejects(service.resolve(owner.id, admitted.credentialMode), { code: 'CHAT_CREDENTIAL_UNAVAILABLE' });
    await service.setPreference(owner.id, 'byok', credentialId);
    await assert.rejects(service.resolve(owner.id, 'platform'), { code: 'CHAT_CREDENTIAL_UNAVAILABLE' });
    assert.equal((await ledger(owner))[0]?.provider_attempts, 0);
  });

  it('keeps Stop, Retry and Regenerate consistent and distinguishes the concurrency gate', async () => {
    let calls = 0;
    let signalProviderReady: () => void = () => {};
    const providerReady = new Promise<void>((resolve) => { signalProviderReady = resolve; });
    await setPolicy({ perUser: 3, platform: 5 });
    const app = appFor({ perUser: 3, platform: 5 }, async () => {
      if (++calls > 1) return providerResponse();
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(new TextEncoder().encode(geminiFrame('partial', undefined, { promptTokenCount: 4 })));
        signalProviderReady();
      } }), { headers: { 'Content-Type': 'text/event-stream' } });
    }, { ...chat, maxActivePerUser: 1 });
    const parallel = { ...owner, conversation: await createConversation(db.pool, owner.id) };
    const stream = await submit(app, owner);
    const reader = stream.body!.getReader();
    assert.match(new TextDecoder().decode((await reader.read()).value), /message.started/);
    await providerReady;
    assert.match(new TextDecoder().decode((await reader.read()).value), /partial/);
    await assertRejected(await submit(app, parallel), 'CHAT_CONCURRENCY_LIMIT');
    const found = await db.pool.query('SELECT id, user_message_id FROM chat_generations WHERE owner_id = $1', [owner.id]);
    const generation = found.rows[0]!;
    const stopped = await app.request(`/api/v1/conversations/${owner.conversation}/generations/${generation.id}/cancel`, {
      method: 'POST', headers: { Cookie: owner.cookie, Origin: ORIGIN, 'Idempotency-Key': randomUUID() },
    });
    assert.equal(stopped.status, 202);
    assert.match(new TextDecoder().decode((await reader.read()).value), /message.stopped/);
    assert.equal((await reader.read()).done, true);
    for (const action of ['retry', 'regenerate']) {
      const response = await submit(app, owner, randomUUID(), { userMessageId: generation.user_message_id, action }, 'generations:stream');
      assert.match(await response.text(), /message.completed/);
    }
    const recorded = await ledger(owner);
    assert.equal(recorded.filter((row) => row.status === 'completed').length, 2);
    assert.deepEqual(recorded.find((row) => row.status === 'stopped'), {
      credential_mode: 'platform', status: 'stopped', provider_attempts: 1, input_tokens: 4, output_tokens: null,
    });
    assert.equal((await readUsage(app, owner)).platform.used, 3);
  });

  it('keeps known usage on a truncated stream, preserves charges on deletion and never fabricates tokens', async () => {
    let calls = 0;
    await setPolicy({ perUser: 4, platform: 1 });
    const app = appFor({ perUser: 4, platform: 1 }, async () => {
      calls++;
      return providerResponse(geminiFrame('partial', undefined, { promptTokenCount: 4 }));
    });
    const response = await submit(app, owner);
    assert.match(await response.text(), /PROVIDER_FAILURE[\s\S]*message.failed/);
    assert.deepEqual(await ledger(owner), [{
      credential_mode: 'platform', status: 'failed', provider_attempts: 1, input_tokens: 4, output_tokens: null,
    }]);
    await db.pool.query('DELETE FROM conversations WHERE id = $1', [owner.conversation]);
    assert.equal((await readUsage(app, owner)).platform.used, 1);
    await db.pool.query('DELETE FROM users WHERE id = $1', [owner.id]);
    await assertRejected(await submit(app, second), 'CHAT_PLATFORM_QUOTA_EXHAUSTED');
    assert.equal(calls, 1);
    assert.equal((await db.pool.query('SELECT owner_id FROM chat_generation_usage')).rows[0]?.owner_id, null);
  });

  it('preserves durable quota across HTTP API restarts and excludes the previous UTC day', async () => {
    await setPolicy({ perUser: 2, platform: 2 });
    const limits = { perUser: 2, platform: 2 };
    assert.match(await (await submit(appFor(limits), owner)).text(), /message.completed/);
    const config = { ...loadConfig({ NODE_ENV: 'test' }), databaseUrl: process.env.TEST_DATABASE_URL,
      chatEnabled: true, chat, chatUsageLimits: limits };
    async function readAfterBoot(): Promise<ChatUsageResponse> {
      const { server, pool } = await startServer({ port: 0, config, providerTransport: async () => providerResponse() });
      try {
        if (!server.listening) await once(server, 'listening');
        const address = server.address();
        assert.ok(address && typeof address === 'object');
        const response = await fetch(`http://127.0.0.1:${address.port}${USAGE_PATH}`, { headers: { Cookie: owner.cookie } });
        assert.equal(response.status, 200);
        return await response.json() as ChatUsageResponse;
      } finally {
        await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
        await pool?.end();
      }
    }
    const beforeRestart = await readAfterBoot();
    assert.equal(beforeRestart.platform.used, 1);
    assert.deepEqual(await readAfterBoot(), beforeRestart);
    assert.match(beforeRestart.resetAt, /T00:00:00\.000Z$/);
    await db.pool.query('UPDATE chat_generation_usage SET usage_day = usage_day - 1');
    const newWindow = await readAfterBoot();
    assert.equal(newWindow.platform.used, 0);
    assert.equal(newWindow.platform.remaining, 2);
    assert.equal(newWindow.resetAt, beforeRestart.resetAt);
  });
});

it('migration 020 upgrades a populated 019 schema and grants only the needed ledger privileges', {
  skip: requiresPostgres, timeout: 30000,
}, async () => {
  const db = await createTestDatabase();
  const schema = 'usage_upgrade_' + randomUUID().replaceAll('-', '');
  await db.pool.query(`CREATE SCHEMA ${schema}`);
  const isolated = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: '-c search_path=' + schema });
  try {
    await runMigrations(isolated, MIGRATIONS.filter(({ version }) => version <= 19));
    const old = await account(isolated);
    const userMessageId = randomUUID();
    const assistantMessageId = randomUUID();
    await isolated.query("INSERT INTO messages (id, conversation_id, role, content) VALUES ($1, $2, 'user', 'Old prompt'), ($3, $2, 'assistant', 'Old answer')",
      [userMessageId, old.conversation, assistantMessageId]);
    const generationId = randomUUID();
    await isolated.query(`INSERT INTO chat_generations
      (id, owner_id, conversation_id, user_message_id, assistant_message_id, model_alias, status, idempotency_key, request_fingerprint, finished_at)
      VALUES ($1, $2, $3, $4, $5, 'giga-chat-default', 'completed', $6, 'fixture', clock_timestamp())`,
    [generationId, old.id, old.conversation, userMessageId, assistantMessageId, randomUUID()]);
    const snapshot = await isolated.query('SELECT id, owner_id, conversation_id, user_message_id, assistant_message_id, status FROM chat_generations');
    assert.deepEqual(await runMigrations(isolated), ['020_chat_generation_usage', '021_chat_platform_quota_policy', '022_chat_gemini_acceptance_budget', '023_agent_step_provenance']);
    assert.deepEqual(await runMigrations(isolated), []);
    assert.deepEqual((await isolated.query('SELECT id, owner_id, conversation_id, user_message_id, assistant_message_id, status FROM chat_generations')).rows, snapshot.rows);
    assert.equal((await isolated.query('SELECT * FROM chat_generation_usage')).rowCount, 0);
    const file = await readFile(new URL('../../src/db/migrations/020_chat_generation_usage.sql', import.meta.url), 'utf8');
    assert.equal(MIGRATIONS.find(({ version }) => version === 20)!.sql.trim(), file.replaceAll('\r\n', '\n').trim());
    const acl = await isolated.query(`SELECT has_table_privilege('giga_api_runtime', 'chat_generation_usage', 'SELECT') AS read,
      has_table_privilege('giga_api_runtime', 'chat_generation_usage', 'INSERT') AS insert,
      has_table_privilege('giga_api_runtime', 'chat_generation_usage', 'UPDATE') AS update,
      has_table_privilege('giga_api_runtime', 'chat_generation_usage', 'DELETE,TRUNCATE') AS remove`);
    assert.deepEqual(acl.rows, [{ read: true, insert: true, update: true, remove: false }]);
    const policyMigration = await readFile(new URL('../../src/db/migrations/021_chat_platform_quota_policy.sql', import.meta.url), 'utf8');
    assert.equal(MIGRATIONS.find(({ version }) => version === 21)!.sql.trim(), policyMigration.replaceAll('\r\n', '\n').trim());
    const policyAcl = await isolated.query(`SELECT has_table_privilege('giga_api_runtime', 'chat_platform_quota_policy', 'SELECT') AS read,
      has_table_privilege('giga_api_runtime', 'chat_platform_quota_policy', 'INSERT,UPDATE,DELETE,TRUNCATE') AS write`);
    assert.deepEqual(policyAcl.rows, [{ read: true, write: false }]);
    const budgetMigration = await readFile(new URL('../../src/db/migrations/022_chat_gemini_acceptance_budget.sql', import.meta.url), 'utf8');
    assert.equal(MIGRATIONS.find(({ version }) => version === 22)!.sql.trim(), budgetMigration.replaceAll('\r\n', '\n').trim());
    const budgetAcl = await isolated.query(`SELECT
      has_table_privilege('giga_api_runtime', 'chat_gemini_acceptance_budget', 'SELECT') AS read,
      has_table_privilege('giga_api_runtime', 'chat_gemini_acceptance_budget', 'UPDATE') AS broad_update,
      has_column_privilege('giga_api_runtime', 'chat_gemini_acceptance_budget', 'consumed_provider_calls', 'UPDATE') AS counter_update,
      has_column_privilege('giga_api_runtime', 'chat_gemini_acceptance_budget', 'provider_call_limit', 'UPDATE') AS policy_update,
      has_table_privilege('giga_api_runtime', 'chat_gemini_acceptance_attempts', 'INSERT') AS attempt_insert,
      has_table_privilege('giga_api_runtime', 'chat_gemini_acceptance_attempts', 'DELETE,TRUNCATE') AS attempt_remove`);
    assert.deepEqual(budgetAcl.rows, [{ read: true, broad_update: false, counter_update: true, policy_update: false, attempt_insert: true, attempt_remove: false }]);
    assert.equal((await isolated.query('SELECT count(*)::integer AS n FROM chat_gemini_acceptance_budget')).rows[0]?.n, 0,
      'migration must not invent a fresh acceptance allowance');
    const rollbackGeneration = randomUUID();
    await isolated.query(`INSERT INTO chat_generations (id, owner_id, conversation_id, user_message_id, model_alias, status, idempotency_key, request_fingerprint)
      VALUES ($1, $2, $3, $4, 'giga-chat-default', 'pending', $5, 'rollback')`, [rollbackGeneration, old.id, old.conversation, userMessageId, randomUUID()]);
    await assert.rejects(isolated.query("UPDATE chat_generations SET status='streaming' WHERE id=$1", [rollbackGeneration]), /budget gate is required/);
  } finally {
    await isolated.end();
    await db.pool.query(`DROP SCHEMA ${schema} CASCADE`);
    await db.pool.end();
  }
});

it('validates durable quota configuration without leaking its input', () => {
  assert.deepEqual(loadConfig({}).chatUsageLimits, { perUser: 20, platform: 200 });
  assert.deepEqual(loadConfig({ CHAT_PLATFORM_DAILY_PER_USER: '0', CHAT_PLATFORM_DAILY_TOTAL: '42' }).chatUsageLimits,
    { perUser: 0, platform: 42 });
  assert.throws(() => loadConfig({ CHAT_PLATFORM_DAILY_TOTAL: 'private fixture' }),
    { message: 'CHAT_PLATFORM_DAILY_TOTAL must be an integer from 0 to 100000' });
});

import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createApp } from '../../src/app/create-app.js';
import { MIGRATIONS } from '../../src/db/migrate.js';
import { SessionRepository } from '../../src/db/repositories/session-repository.js';
import { UserRepository } from '../../src/db/repositories/user-repository.js';
import { generateSessionToken, hashSessionToken, SESSION_COOKIE_NAME } from '../../src/modules/auth/session.js';
import { ChatRequestLimiter } from '../../src/modules/chat/chat-limits.js';
import { PostgresGenerationRepository } from '../../src/modules/chat/generation-repository.js';
import { GENERATION_LIFETIME_MS } from '../../src/modules/chat/types.js';
import { createChatEngine, loadChatConfig, type ChatProviderConfig } from '../../src/modules/llm/chat-bootstrap.js';
import { CHAT_MODEL_ID, type ProviderTransport } from '../../src/modules/llm/providers/gemini/gemini-provider.js';
import { PostgresSkillStorage } from '../../src/modules/skills/postgres-storage.js';
import { PostgresUserPreferencesStorage } from '../../src/modules/skills/preferences-storage.js';
import { SkillsService } from '../../src/modules/skills/skills-service.js';
import { providerResponse } from '../llm/gemini-fixture.js';
import { createTestDatabase, type TestDbInstance } from '../test-db-helper.js';

const origin = 'http://localhost:3000';
const baseConfig: ChatProviderConfig = { apiKey: 'test-only-placeholder-key', modelId: CHAT_MODEL_ID, maxOutputTokens: 32 };

describe('Chat release controls', { timeout: 30000 }, () => {
  let db: TestDbInstance;
  let owner: { id: string; cookie: string; conversation: string };
  let other: typeof owner;

  before(async () => { db = await createTestDatabase(); });
  after(async () => { if (db) { await db.cleanup(); await db.pool.end(); } });
  beforeEach(async () => {
    await db.cleanup();
    owner = await createOwner();
    other = await createOwner();
  });

  async function createOwner(): Promise<typeof owner> {
    const { id } = await new UserRepository(db.pool).createUser({
      email: `${randomUUID()}@example.com`, displayName: 'Chat release test', passwordHash: 'test-unused',
    });
    const token = generateSessionToken();
    await new SessionRepository(db.pool).createSession({ userId: id, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 60000) });
    const conversation = await createConversation(id);
    return { id, conversation, cookie: `${SESSION_COOKIE_NAME}=${token}` };
  }

  async function createConversation(userId: string): Promise<string> {
    const id = randomUUID();
    await db.pool.query("INSERT INTO conversations (id, user_id, title) VALUES ($1, $2, 'Chat release test')", [id, userId]);
    return id;
  }

  function appFor(transport: ProviderTransport, chat = baseConfig) {
    return createApp({ pool: db.pool, llmEngine: createChatEngine(chat, transport), config: { chat, allowedOrigins: [origin] } });
  }

  function post(app: ReturnType<typeof appFor>, user: typeof owner, body: unknown, method = 'messages:stream', key = randomUUID()) {
    return app.request(`/api/v1/conversations/${user.conversation}/${method}`, {
      method: 'POST', headers: { Origin: origin, Cookie: user.cookie, 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify(body),
    });
  }

  it('composes only explicitly selected owner Skills and saved preferences and writes provenance before the provider call', async () => {
    const service = new SkillsService(new PostgresSkillStorage(db.pool), new PostgresUserPreferencesStorage(db.pool));
    const selected = await service.createSkill(owner.id, {
      slug: 'voice-outline', title: 'Voice outline', description: 'Organizes the answer in a simple outline', instructions: 'Use three descriptive headings.',
    });
    const ignored = await service.createSkill(owner.id, {
      slug: 'never-applied', title: 'Never applied', description: 'An enabled but unselected skill', instructions: 'Never apply this unselected suggestion.',
    });
    await service.updatePreferences(owner.id, { expectedRevision: 0, customInstructions: 'Use short examples.' });
    const manifests: Record<string, unknown>[] = [];
    const instructions: string[] = [];
    const app = appFor(async (_url, init) => {
      const payload = JSON.parse(init.body as string) as { systemInstruction?: { parts: { text: string }[] } };
      instructions.push(payload.systemInstruction?.parts[0]?.text ?? '');
      const results = await db.pool.query("SELECT instruction_manifest FROM chat_generations WHERE owner_id = $1 AND status = 'streaming'", [owner.id]);
      if (results.rows[0]?.instruction_manifest) manifests.push(results.rows[0].instruction_manifest);
      return providerResponse();
    });

    const first = await post(app, owner, { content: 'Hello', skillIds: [selected.id] });
    assert.equal(first.status, 200);
    assert.match(await first.text(), /event: message.completed/);
    assert.match(instructions[0]!, /Use three descriptive headings/);
    assert.match(instructions[0]!, /Use short examples/);
    assert.doesNotMatch(instructions[0]!, /Never apply this unselected/);
    assert.equal(manifests[0]?.preferencesRevision, 1);
    assert.deepEqual((manifests[0]?.skills as { skillId: string }[]).map(({ skillId }) => skillId), [selected.id]);
    assert.doesNotMatch(JSON.stringify(manifests[0]), /Use three descriptive headings|Use short examples/);
    const { rows: [stored] } = await db.pool.query("SELECT id, user_message_id, usage_input_tokens, usage_output_tokens FROM chat_generations WHERE owner_id = $1", [owner.id]);
    assert.equal(Number(stored!.usage_input_tokens), 5);
    assert.equal(Number(stored!.usage_output_tokens), 3);
    const retry = await post(app, owner, { userMessageId: stored!.user_message_id, action: 'regenerate', skillIds: [ignored.id] }, 'generations:stream');
    assert.match(await retry.text(), /event: message.completed/);
    assert.match(instructions[1]!, /Never apply this unselected suggestion/);
    assert.doesNotMatch(instructions[1]!, /Use three descriptive headings/);
    const noSelection = await post(app, owner, { content: 'Personalize only' });
    assert.match(await noSelection.text(), /event: message.completed/);
    assert.match(instructions[2]!, /Use short examples/);
    assert.doesNotMatch(instructions[2]!, /### Active Skills:/);
    if (!db.isMemory) {
      await assert.rejects(db.pool.query("UPDATE chat_generations SET instruction_manifest = '{}' WHERE id = $1", [stored!.id]), /write-once/);
    }
    const anotherUser = await post(app, other, { content: 'Hello', skillIds: [selected.id] });
    const rejectedText = await anotherUser.text();
    assert.match(rejectedText, /CHAT_SKILLS_UNAVAILABLE/);
    assert.doesNotMatch(rejectedText, new RegExp(selected.id));
    assert.equal(instructions.length, 3);
  });

  it('keeps unchanged request fingerprints without selected Skills and rejects duplicates in a selection', async () => {
    const app = appFor(async () => providerResponse());
    const key = randomUUID();
    assert.match(await (await post(app, owner, { content: 'Hello' }, 'messages:stream', key)).text(), /message.completed/);
    const duplicate = await post(app, owner, { content: 'Hello', skillIds: [] }, 'messages:stream', key);
    assert.equal(duplicate.status, 409);
    assert.ok((await duplicate.json() as { generation?: unknown }).generation);
    const id = randomUUID();
    assert.equal((await post(app, owner, { content: 'Hello', skillIds: [id, id.toUpperCase()] })).status, 400);
  });

  it('honors prompt byte and request limits with a distinct HTTP 429 and owner isolation', async () => {
    let calls = 0;
    const app = appFor(async () => { calls++; return providerResponse(); }, { ...baseConfig, maxPromptBytes: 4, requestsPerMinute: 2 });
    assert.equal((await post(app, owner, { content: 'ééé' })).status, 400);
    assert.match(await (await post(app, owner, { content: 'éé' })).text(), /message.completed/);
    const limited = await post(app, owner, { content: 'Hi' });
    assert.equal(limited.status, 429);
    assert.match(limited.headers.get('retry-after') ?? '', /^[1-9]\d*$/);
    assert.equal((await limited.json() as { error: { code: string } }).error.code, 'RATE_LIMITED');
    assert.match(await (await post(app, other, { content: 'Hi' })).text(), /message.completed/);
    assert.equal(calls, 2);
  });

  it('bounds cross-conversation admission and reconciles stale attempts without another prompt', async () => {
    const conversation2 = await createConversation(owner.id);
    const key = randomUUID();
    const repo = new PostgresGenerationRepository(db.pool, 1);
    const admitted = await repo.admit({ ownerId: owner.id, conversationId: owner.conversation, content: 'First', modelId: 'giga-chat-default', key, fingerprint: 'a' });
    const app = appFor(async () => providerResponse(), { ...baseConfig, maxActivePerUser: 1 });
    const response = await post(app, { ...owner, conversation: conversation2 }, { content: 'Second' });
    assert.equal(response.status, 429);
    assert.equal(response.headers.get('retry-after'), '5');
    const id = admitted.generation.id;
    await repo.start(owner.id, id);
    await repo.checkpoint(owner.id, id, 'saved partial');
    await db.pool.query('UPDATE chat_generations SET created_at = $2 WHERE id = $1', [id, new Date(Date.now() - GENERATION_LIFETIME_MS - 1000)]);
    await assert.rejects(repo.get(other.id, owner.conversation, id), { code: 'NOT_FOUND' });
    const recovered = await repo.get(owner.id, owner.conversation, id);
    assert.equal(recovered.status, 'interrupted');
    assert.equal(recovered.partialContent, 'saved partial');
    assert.match(await (await post(app, { ...owner, conversation: conversation2 }, { content: 'Second' })).text(), /message.completed/);
  });

  it('serializes concurrent admissions across repository instances', async (t) => {
    if (db.isMemory) return t.skip('PostgreSQL owner row lock semantics');
    const second = await createConversation(owner.id);
    const attempts = await Promise.allSettled([owner.conversation, second].map((conversationId) =>
      new PostgresGenerationRepository(db.pool, 1).admit({
        ownerId: owner.id, conversationId, content: 'One active attempt', modelId: 'giga-chat-default', key: randomUUID(), fingerprint: 'a',
      })
    ));
    assert.equal(attempts.filter(({ status }) => status === 'fulfilled').length, 1);
    const rejected = attempts.find(({ status }) => status === 'rejected');
    assert.ok(rejected?.status === 'rejected');
    assert.equal(rejected.reason.code, 'CHAT_CONCURRENCY_LIMIT');
    assert.equal((await db.pool.query("SELECT id FROM chat_generations WHERE owner_id = $1 AND status = 'pending'", [owner.id])).rowCount, 1);
  });

  it('returns safe provider quota failures and suppresses immediate retries even with a single platform key', async () => {
    let calls = 0;
    const app = appFor(async () => {
      calls++;
      return new Response('upstream-private-quota-fixture', { status: 429, headers: { 'Retry-After': '120' } });
    });
    for (const user of [owner, other]) {
      const response = await post(app, user, { content: 'Hello' });
      assert.equal(response.status, 200);
      const stream = await response.text();
      assert.match(stream, /message.started[\s\S]*stream.error[\s\S]*PROVIDER_RATE_LIMIT[\s\S]*message.failed/);
      assert.doesNotMatch(stream, /upstream-private-quota-fixture/);
    }
    assert.equal(calls, 1);
  });
});

it('validates configurable Chat limits and keeps migration sources in sync', async () => {
  const env = { CHAT_ENABLED: 'true', GEMINI_API_KEY: baseConfig.apiKey, CHAT_MODEL_ID };
  assert.throws(() => loadChatConfig({ ...env, CHAT_MAX_PROMPT_BYTES: '16385' }, false), /CHAT_MAX_PROMPT_BYTES/);
  assert.throws(() => loadChatConfig({ ...env, CHAT_REQUESTS_PER_MINUTE: '0' }, false), /CHAT_REQUESTS_PER_MINUTE/);
  assert.throws(() => loadChatConfig({ ...env, CHAT_MAX_ACTIVE_PER_USER: '9' }, false), /CHAT_MAX_ACTIVE_PER_USER/);
  assert.throws(() => loadChatConfig({ ...env, CHAT_PROVIDER_TIMEOUT_MS: '999' }, false), /CHAT_PROVIDER_TIMEOUT_MS/);
  assert.equal(loadChatConfig({ ...env, CHAT_PROVIDER_TIMEOUT_MS: '5000' }, false)?.providerTimeoutMs, 5000);
  const registered = MIGRATIONS.find(({ version }) => version === 18);
  const sql = await readFile(new URL('../../src/db/migrations/018_chat_generation_context.sql', import.meta.url), 'utf8');
  assert.equal(registered?.sql.trim().replaceAll('\r\n', '\n'), sql.trim().replaceAll('\r\n', '\n'));
  const compatibilityMigration = MIGRATIONS.find(({ version }) => version === 19);
  const compatibilitySql = await readFile(new URL('../../src/db/migrations/019_chat_usage_counters_compat.sql', import.meta.url), 'utf8');
  assert.equal(compatibilityMigration?.sql.trim().replaceAll('\r\n', '\n'), compatibilitySql.trim().replaceAll('\r\n', '\n'));
  assert.match(compatibilitySql, /ADD COLUMN IF NOT EXISTS usage_input_tokens/);
  assert.match(compatibilitySql, /ADD COLUMN IF NOT EXISTS usage_output_tokens/);
});

it('resets the per-account request limit at the window boundary', () => {
  let now = 0;
  const limiter = new ChatRequestLimiter(1, () => now);
  limiter.consume('owner');
  limiter.consume('other');
  now = 59900;
  assert.throws(() => limiter.consume('owner'), { code: 'RATE_LIMITED', retryAfterSeconds: 1 });
  now = 60000;
  limiter.consume('owner');
});

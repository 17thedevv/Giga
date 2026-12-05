// Test-only entrypoint, bind-mounted by compose.fixture.yaml; excluded from the image.
// This deterministic adapter never contacts an AI provider or allocates a sandbox.
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { start } from '../start.mjs';
import { ProviderRateLimitError } from '../../../apps/api/dist/modules/llm/errors.js';
import { LLMEngine } from '../../../apps/api/dist/modules/llm/engine.js';
import { ModelRegistry } from '../../../apps/api/dist/modules/llm/registry.js';

function failFixtureAssertion(reason) {
  console.error('[browser-fixture] ' + reason);
  throw new Error(reason);
}

export function createBrowserFixture() {
  const providerId = 'docker-deterministic-fixture';
  const registry = new ModelRegistry();
  registry.registerAdapter({
    providerId,
    capabilities: new Set(['text', 'streaming']),
    getReasoningCapabilities(modelId) {
      return modelId === 'fixture-reasoning' ? { supported: true, efforts: ['low', 'high'] } : undefined;
    },
    async *streamText(request, credential) {
      const prompt = request.messages.at(-1)?.content;
      if (prompt === 'First browser fixture prompt' && credential?.source !== 'platform') {
        failFixtureAssertion('platform credential was not selected before BYOK configuration');
      }
      if (prompt === 'Verify browser BYOK selection' || prompt === 'Verify browser Chat instructions and credential precedence') {
        if (credential?.source !== 'user') failFixtureAssertion('user credential was not selected after BYOK configuration');
      }
      if (prompt === 'Verify browser Chat instructions and credential precedence') {
        const system = request.messages.find(message => message.role === 'system')?.content;
        if (!system?.includes('Use a concise summary.') || !system.includes('Use concise browser fixture responses.')) {
          failFixtureAssertion('selected Skill or saved personalization was missing from system instructions');
        }
      }
      if (prompt === 'Browser fixture rate limit') {
        throw new ProviderRateLimitError('Fixture internal provider diagnostic');
      }
      for (const text of ['Deterministic', ' Docker', ' fixture.']) {
        await delay(600, undefined, { signal: request.signal });
        yield { type: 'text.delta', text };
      }
      yield { type: 'completed', finishReason: 'stop' };
    },
    async generateText() { throw new Error('Fixture supports streaming only'); },
  });
  for (const [alias, modelId] of [
    ['giga-chat-default', 'fixture-only'],
    ['giga-chat-reasoning-fixture', 'fixture-reasoning'],
  ]) {
    registry.registerAlias({
      alias, providerId, modelId, requiredCapabilities: ['text', 'streaming'], maxOutputTokensLimit: 2048,
    });
  }
  registry.validate();
  return {
    llmEngine: new LLMEngine(registry),
    async providerTransport(_url, options) {
      if (options?.method === 'GET') return new Response(null, { status: 403 });
      throw new Error('External provider calls are forbidden in the Docker fixture');
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.GIGA_DOCKER_FIXTURE !== 'deterministic-sse-only') {
    throw new Error('The Docker fixture requires its explicit test-only override');
  }
  process.env.CREDENTIAL_ENCRYPTION_KEY = randomBytes(32).toString('base64');
  await start(createBrowserFixture());
}

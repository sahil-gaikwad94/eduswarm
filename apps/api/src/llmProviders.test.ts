/**
 * Multi-provider LLM router tests: provider-pool config (JSON + numbered
 * variables), cross-provider fallback, the 3-failure/60s circuit breaker with
 * its half-open probe, telemetry, streaming fallback and legacy compatibility.
 * Two fake OpenAI-compatible providers run on localhost; no network.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  PROVIDER_CIRCUIT_COOLDOWN_MS,
  PROVIDER_FAILURE_THRESHOLD,
  completeChat,
  configuredModels,
  configuredProviders,
  llmBaseUrl,
  llmConfigured,
  llmProviderInfo,
  llmRouterTelemetry,
  providerCircuitSnapshot,
  providerPoolConfigured,
  resetRouter,
  streamChat,
} from './llm.js';

type ProviderState = { behaviour: Record<string, string>; requests: any[]; delayMs: number };

function startProvider(): Promise<{ url: string; state: ProviderState; close: () => void }> {
  const state: ProviderState = { behaviour: {}, requests: [], delayMs: 0 };
  const server = http.createServer((req, res) => {
    if (req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: [] }));
      return;
    }
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      const payload = JSON.parse(raw || '{}');
      state.requests.push(payload);
      const mode = state.behaviour[payload.model] || 'good';
      const respond = () => {
      if (mode === '500') {
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'upstream exploded' } }));
        return;
      }
      if (mode === '404') {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'model gone' } }));
        return;
      }
      if (payload.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Streaming fallback answer that is long enough to be usable.' }, finish_reason: null }] })}\n\n`);
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: ' Second part.' }, finish_reason: 'stop' }] })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'A complete answer from this provider that is long enough to be usable.' }, finish_reason: 'stop' }] }));
      };
      if (state.delayMs > 0) setTimeout(respond, state.delayMs);
      else respond();
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        url: `http://127.0.0.1:${(server.address() as any).port}`,
        state,
        close: () => server.close(),
      });
    });
  });
}

let alpha: Awaited<ReturnType<typeof startProvider>>;
let beta: Awaited<ReturnType<typeof startProvider>>;

test.before(async () => {
  alpha = await startProvider();
  beta = await startProvider();
});

test.after(() => {
  alpha.close();
  beta.close();
});

function clearPoolEnv(): void {
  for (const key of Object.keys(process.env)) {
    if (key === 'LLM_PROVIDERS' || key.startsWith('LLM_PROVIDER_')) delete process.env[key];
  }
}

function setJsonPool(providers: unknown[]): void {
  process.env.LLM_PROVIDERS = JSON.stringify(providers);
}

function poolJson(): unknown[] {
  return [
    { id: 'alpha', name: 'Alpha', base_url: alpha.url, api_key: 'alpha-key', strong_model: 'alpha/strong', fast_model: 'alpha/fast', fallback_models: ['alpha/alt'] },
    { id: 'beta', name: 'Beta', base_url: beta.url, api_key: 'beta-key', strong_model: 'beta/strong', fast_model: 'beta/fast', fallback_models: ['beta/alt'] },
  ];
}

test.beforeEach(() => {
  clearPoolEnv();
  for (const name of ['LLM_BASE_URL', 'LLM_API_KEY', 'LLM_STRONG_MODEL', 'LLM_FAST_MODEL', 'LLM_FALLBACK_MODELS', 'LLM_PAID_FALLBACK_MODEL', 'OPENROUTER_BASE_URL', 'OPENROUTER_API_KEY', 'OPENROUTER_MODEL']) {
    delete process.env[name];
  }
  alpha.state.behaviour = {};
  alpha.state.requests = [];
  alpha.state.delayMs = 0;
  beta.state.behaviour = {};
  beta.state.requests = [];
  beta.state.delayMs = 0;
  resetRouter();
});

test.after(clearPoolEnv);

test('a JSON provider pool is parsed in order without secrets leaking', () => {
  setJsonPool(poolJson());
  assert.equal(providerPoolConfigured(), true);
  const providers = configuredProviders();
  assert.deepEqual(providers.map((provider) => provider.id), ['alpha', 'beta']);
  assert.equal(providers[0].openrouter, false);
  assert.equal(providers[0].legacy, false);
  assert.deepEqual(providers[1].fallbackModels, ['beta/alt']);
  assert.equal(llmBaseUrl(), alpha.url);
  assert.equal(llmProviderInfo().providerCount, 2);
  assert.equal(llmConfigured(), true);
  assert.deepEqual(configuredModels(), ['alpha/strong', 'alpha/fast', 'alpha/alt', 'beta/strong', 'beta/fast', 'beta/alt']);

  const telemetry = llmRouterTelemetry();
  assert.equal(telemetry.poolConfigured, true);
  assert.equal(telemetry.failureThreshold, PROVIDER_FAILURE_THRESHOLD);
  assert.equal(telemetry.cooldownMs, PROVIDER_CIRCUIT_COOLDOWN_MS);
  assert.equal(telemetry.providers.length, 2);
  assert.equal(telemetry.providers.every((provider) => !('apiKey' in provider) && !('api_key' in provider)), true);
});

test('numbered provider variables configure the same pool', () => {
  process.env.LLM_PROVIDER_1_BASE_URL = alpha.url;
  process.env.LLM_PROVIDER_1_API_KEY = 'k1';
  process.env.LLM_PROVIDER_1_STRONG_MODEL = 'alpha/strong';
  process.env.LLM_PROVIDER_2_BASE_URL = beta.url;
  process.env.LLM_PROVIDER_2_API_KEY = 'k2';
  process.env.LLM_PROVIDER_2_STRONG_MODEL = 'beta/strong';
  process.env.LLM_PROVIDER_2_FALLBACK_MODELS = 'beta/alt';
  assert.equal(providerPoolConfigured(), true);
  assert.deepEqual(configuredProviders().map((provider) => provider.id), ['provider-1', 'provider-2']);
  assert.deepEqual(configuredProviders()[1].fallbackModels, ['beta/alt']);
});

test('invalid pool JSON falls back to the legacy provider untouched', () => {
  process.env.LLM_PROVIDERS = '{not json';
  process.env.LLM_BASE_URL = alpha.url;
  process.env.LLM_API_KEY = 'legacy-key';
  process.env.LLM_STRONG_MODEL = 'legacy/strong';
  assert.equal(providerPoolConfigured(), false);
  const providers = configuredProviders();
  assert.equal(providers.length, 1);
  assert.equal(providers[0].id, 'legacy');
  assert.equal(providers[0].legacy, true);
  assert.equal(providers[0].strongModel, 'legacy/strong');
});

test('a failed provider falls through to the next provider', async () => {
  setJsonPool(poolJson());
  alpha.state.behaviour = { 'alpha/strong': '500', 'alpha/fast': '500', 'alpha/alt': '500' };
  const result = await completeChat([{ role: 'user', content: 'hello' }]);
  assert.match(result.text, /complete answer from this provider/);
  assert.equal(result.provider, 'openai-compatible');
  assert.equal(result.model, 'beta/strong');
  assert.equal(alpha.state.requests.length, 3, 'every alpha model was attempted before moving on');
  assert.equal(beta.state.requests.length, 1);
});

test('three consecutive failures open a provider circuit and skip it', async () => {
  setJsonPool(poolJson());
  alpha.state.behaviour = { 'alpha/strong': '500', 'alpha/fast': '500', 'alpha/alt': '500' };
  for (let index = 0; index < 3; index += 1) {
    await completeChat([{ role: 'user', content: `hello ${index}` }]);
  }
  const snapshot = providerCircuitSnapshot();
  const alphaHealth = snapshot.find((provider) => provider.id === 'alpha');
  const betaHealth = snapshot.find((provider) => provider.id === 'beta');
  assert.equal(alphaHealth?.state, 'open');
  assert.equal(alphaHealth?.consecutiveFailures, 3);
  assert.ok((alphaHealth?.cooldownRemainingMs || 0) > 0);
  assert.ok(alphaHealth?.openUntil);
  assert.equal(betaHealth?.state, 'closed');
  assert.equal(betaHealth?.totalSuccesses, 3);

  const alphaCalls = alpha.state.requests.length;
  const betaCalls = beta.state.requests.length;
  const result = await completeChat([{ role: 'user', content: 'after open' }]);
  assert.equal(result.model, 'beta/strong');
  assert.equal(alpha.state.requests.length, alphaCalls, 'the open circuit is skipped entirely');
  assert.equal(beta.state.requests.length, betaCalls + 1);
});

test('after the cooldown one half-open probe is admitted, not one per concurrent request', async () => {
  setJsonPool(poolJson());
  alpha.state.behaviour = { 'alpha/strong': '500', 'alpha/fast': '500', 'alpha/alt': '500' };
  for (let index = 0; index < 3; index += 1) {
    await completeChat([{ role: 'user', content: `hello ${index}` }]);
  }
  assert.equal(providerCircuitSnapshot().find((provider) => provider.id === 'alpha')?.state, 'open');
  const before = alpha.state.requests.length;
  alpha.state.delayMs = 60;
  const realNow = Date.now;
  try {
    Date.now = () => realNow() + PROVIDER_CIRCUIT_COOLDOWN_MS + 1_000;
    const [first, second] = await Promise.all([
      completeChat([{ role: 'user', content: 'probe one' }]),
      completeChat([{ role: 'user', content: 'probe two' }]),
    ]);
    assert.equal(first.model, 'beta/strong', 'the probe failure still falls through to beta');
    assert.equal(second.model, 'beta/strong');
    assert.equal(alpha.state.requests.length - before, 3, 'only one request probed alpha; the concurrent one stayed off it');
    assert.equal(providerCircuitSnapshot().find((provider) => provider.id === 'alpha')?.state, 'open', 'a failed probe reopens the circuit');
  } finally {
    Date.now = realNow;
  }
});

test('streaming falls back across providers before the first delta', async () => {
  setJsonPool(poolJson());
  alpha.state.behaviour = { 'alpha/strong': '500', 'alpha/fast': '500', 'alpha/alt': '500' };
  const chunks: any[] = [];
  for await (const chunk of streamChat([{ role: 'user', content: 'hello' }])) chunks.push(chunk);
  assert.equal(chunks.at(-1).model, 'beta/strong');
  assert.match(chunks.filter((chunk) => chunk.type === 'delta').map((chunk) => chunk.text).join(''), /Streaming fallback answer/);
});

test('the legacy single-provider environment still works end to end', async () => {
  process.env.LLM_BASE_URL = beta.url;
  process.env.LLM_API_KEY = 'legacy-key';
  process.env.LLM_STRONG_MODEL = 'beta/strong';
  assert.equal(providerPoolConfigured(), false);
  assert.equal(configuredProviders().length, 1);
  assert.equal(configuredProviders()[0].legacy, true);
  const result = await completeChat([{ role: 'user', content: 'hello' }]);
  assert.equal(result.model, 'beta/strong');
  assert.equal(result.provider, 'openai-compatible');
  assert.equal(beta.state.requests.length, 1);
});

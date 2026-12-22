/**
 * Step 2 resilient multi-provider router tests.
 *
 * Covers the blueprints's hard gates with no external network:
 *  - HTTP 429 Retry-After skip (clamped, provider-terminal, no sibling retries)
 *  - 5xx ConsecutiveBreaker(3) open -> half-open (45s) -> recovery
 *  - garbage / malformed 200 OK fallback without poisoning the breaker
 *  - interactive_fast (Groq) protection: remaining <= 10 skip + structured disabled
 *  - Redis breaker persistence only on state transitions + initialState hydration
 *  - wall-clock budgets / combined AbortSignal, health snapshot secrecy
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  BREAKER_FAILURE_THRESHOLD,
  BREAKER_HALF_OPEN_AFTER_MS,
  RATE_LIMIT_DEFAULT_MS,
  RATE_LIMIT_MAX_MS,
  RATE_LIMIT_MIN_MS,
  ROUTE_BUDGETS,
  RouterSkippedError,
  RouteMissError,
  RouteTransientError,
  breakerRedisKey,
  createBreakerPersistence,
  createLlmRouter,
  modelClassFor,
  parseRetryAfterMs,
  validateResponseText,
  type BreakerPersistence,
  type LlmRouter,
  type ProviderConfig,
} from './llmRouter.js';
import {
  completeChat,
  configuredProviders,
  llmRouterHealth,
  resetRouter,
  streamChat,
} from './llm.js';

const ANSWER = 'A complete answer from this provider that is long enough to be usable.';

function providerConfig(overrides: Partial<ProviderConfig> = {}): ProviderConfig {
  return {
    id: 'p1',
    baseUrl: 'http://127.0.0.1:1/v1',
    apiKey: 'test-key',
    fastModel: 'p1/fast',
    strongModel: 'p1/strong',
    role: 'workhorse',
    maxTimeoutMs: 0,
    ...overrides,
  };
}

class FakePersistence implements BreakerPersistence {
  readonly values = new Map<string, string>();
  readonly gets: string[] = [];
  readonly sets: Array<{ key: string; value: string }> = [];

  async get(key: string): Promise<string | null> {
    this.gets.push(key);
    return this.values.get(key) ?? null;
  }

  async set(key: string, value: string): Promise<unknown> {
    this.sets.push({ key, value });
    this.values.set(key, value);
    return 'OK';
  }
}

function withFakeClock<T>(start: number, fn: (clock: { now: number }) => Promise<T>): Promise<T> {
  const realNow = Date.now;
  const clock = { now: start };
  Date.now = () => clock.now;
  return Promise.resolve(fn(clock)).finally(() => { Date.now = realNow; });
}

// ------------------------------------------------------------ pure helpers

test('parseRetryAfterMs handles seconds, HTTP-date, defaults and [30s, 1h] clamp', () => {
  assert.equal(parseRetryAfterMs(null), RATE_LIMIT_DEFAULT_MS);
  assert.equal(parseRetryAfterMs(undefined), RATE_LIMIT_DEFAULT_MS);
  assert.equal(parseRetryAfterMs('not-a-date'), RATE_LIMIT_DEFAULT_MS);
  assert.equal(parseRetryAfterMs('5'), RATE_LIMIT_MIN_MS, 'small Retry-After clamps up to 30s');
  assert.equal(parseRetryAfterMs('0'), RATE_LIMIT_MIN_MS);
  assert.equal(parseRetryAfterMs('90'), 90_000);
  assert.equal(parseRetryAfterMs('99999'), RATE_LIMIT_MAX_MS, 'large Retry-After clamps to 1h');
  assert.equal(parseRetryAfterMs(45), 45_000);
  const now = 1_800_000_000_000;
  assert.equal(parseRetryAfterMs(new Date(now + 75_000).toUTCString(), now), 75_000);
  assert.equal(parseRetryAfterMs(new Date(now - 10_000).toUTCString(), now), RATE_LIMIT_MIN_MS);
});

test('modelClassFor and validateResponseText enforce structured/empty/HTML guards', () => {
  assert.equal(modelClassFor({ json: true }), 'structured');
  assert.equal(modelClassFor({ tier: 'fast' }), 'fast');
  assert.equal(modelClassFor({ tier: 'strong' }), 'strong');
  assert.equal(modelClassFor(), 'strong');

  assert.equal(validateResponseText('usable answer'), true);
  assert.equal(validateResponseText('   '), false);
  assert.equal(validateResponseText(null), false);
  assert.equal(validateResponseText('<!doctype html><html>oops</html>'), false);
  assert.equal(validateResponseText('<html><body>error</body></html>'), false);
  assert.equal(validateResponseText('not json', { json: true }), true, 'plain-text legacy BYO JSON mode stays compatible');
  assert.equal(validateResponseText('{"ok":true}', { json: true }), true);
  assert.equal(validateResponseText('{"unterminated":', { json: true }), false);
  assert.equal(validateResponseText('[1,2,3]', { json: true }), true);
  assert.equal(validateResponseText('[1,', { json: true }), false);

  assert.deepEqual(ROUTE_BUDGETS, {
    fast: { providerMs: 12_000, chainMs: 30_000 },
    strong: { providerMs: 45_000, chainMs: 120_000 },
    structured: { providerMs: 45_000, chainMs: 120_000 },
  });
  assert.equal(BREAKER_FAILURE_THRESHOLD, 3);
  assert.equal(BREAKER_HALF_OPEN_AFTER_MS, 45_000);
});

// ------------------------------------------------------------ direct router

test('5xx ConsecutiveBreaker(3): opens, skips, half-opens after 45s, recovers', async () => {
  await withFakeClock(1_800_000_000_000, async (clock) => {
    const router = createLlmRouter({ providers: [providerConfig()], now: () => clock.now });
    const fn = async () => { throw new RouteTransientError('HTTP 500: upstream exploded', 500); };
    for (let index = 0; index < 3; index += 1) {
      await assert.rejects(router.runProvider(providerConfig(), 'strong', {}, fn), RouteTransientError);
    }
    assert.equal(router.getEntry('p1', 'strong')?.state, 'open');
    assert.equal(router.health().openCircuits, 1);
    assert.equal(router.health().healthyCount, 0);

    let calls = 0;
    await assert.rejects(
      router.runProvider(providerConfig(), 'strong', {}, async () => { calls += 1; return 'nope'; }),
      (error: unknown) => error instanceof RouterSkippedError && error.reason === 'circuit_open',
    );
    assert.equal(calls, 0, 'open circuit skips the route entirely');

    // Isolation: the broken `strong` route does not disable `fast` on p1.
    assert.equal(router.getEntry('p1', 'fast')?.state, 'closed');

    clock.now += BREAKER_HALF_OPEN_AFTER_MS + 1;
    const result = await router.runProvider(providerConfig(), 'strong', {}, async () => 'recovered');
    assert.equal(result, 'recovered');
    assert.equal(router.getEntry('p1', 'strong')?.state, 'closed');
    assert.equal(router.health().openCircuits, 0);
    assert.equal(router.health().healthyCount, 1);

    // A failed half-open probe reopens the circuit.
    for (let index = 0; index < 3; index += 1) {
      await assert.rejects(router.runProvider(providerConfig(), 'strong', {}, fn), RouteTransientError);
    }
    assert.equal(router.getEntry('p1', 'strong')?.state, 'open');
    clock.now += BREAKER_HALF_OPEN_AFTER_MS + 1;
    await assert.rejects(router.runProvider(providerConfig(), 'strong', {}, fn), RouteTransientError);
    assert.equal(router.getEntry('p1', 'strong')?.state, 'open', 'failed probe reopens');
  });
});

test('429 marks provider rateLimitedUntil (clamped Retry-After) and never poisons the breaker', async () => {
  const start = 1_800_000_000_000;
  const clock = { now: start };
  const router = createLlmRouter({ providers: [providerConfig()], now: () => clock.now });
  let calls = 0;
  const rateLimited = Object.assign(new Error('HTTP 429: too many requests'), { status: 429, kind: 'rate_limited', retryAfter: '7' });
  await assert.rejects(
    router.runProvider(providerConfig(), 'strong', {}, async () => { calls += 1; throw rateLimited; }),
    (error: unknown) => error instanceof RouterSkippedError
      && error.reason === 'rate_limited'
      && error.retryAfterMs === RATE_LIMIT_MIN_MS,
  );
  assert.equal(calls, 1);
  assert.equal(router.getEntry('p1', 'strong')?.state, 'closed', '429 is not a 5xx breaker failure');
  const snapshot = router.getEntry('p1', 'strong')!;
  assert.equal(snapshot.rateLimitedUntil, start + RATE_LIMIT_MIN_MS);
  assert.equal(router.health().healthyCount, 0, 'a rate-limited provider is not healthy');
  assert.equal(router.health().openCircuits, 0);

  await assert.rejects(
    router.runProvider(providerConfig(), 'strong', {}, async () => { calls += 1; return 'should not run'; }),
    (error: unknown) => error instanceof RouterSkippedError && error.reason === 'rate_limited',
  );
  assert.equal(calls, 1, 'provider skipped for the whole rate-limit window');

  clock.now += RATE_LIMIT_MIN_MS + 1;
  const result = await router.runProvider(providerConfig(), 'strong', {}, async () => { calls += 1; return 'back'; });
  assert.equal(result, 'back');
  assert.equal(calls, 2);
});

test('garbage 200 OK validator miss falls through without poisoning the breaker', async () => {
  const router = createLlmRouter({ providers: [providerConfig()] });
  const config = providerConfig();
  let calls = 0;
  for (let index = 0; index < 4; index += 1) {
    await assert.rejects(
      router.runProvider(config, 'strong', { validate: (value) => validateResponseText(value) }, async () => {
        calls += 1;
        return '<html><body>upstream error page</body></html>';
      }),
      RouteMissError,
    );
  }
  assert.equal(calls, 4, 'misses never open the circuit');
  assert.equal(router.getEntry('p1', 'strong')?.state, 'closed');
  const ok = await router.runProvider(config, 'strong', { validate: (value) => validateResponseText(value) }, async () => ANSWER);
  assert.equal(ok, ANSWER);
});

test('router default string validator rejects empty/HTML 200 replies without opening the breaker', async () => {
  const router = createLlmRouter({ providers: [providerConfig()] });
  const config = providerConfig();
  for (const value of ['', '   ', '<!doctype html><html>oops</html>']) {
    await assert.rejects(
      router.runProvider(config, 'strong', {}, async () => value),
      RouteMissError,
    );
  }
  assert.equal(router.getEntry('p1', 'strong')?.state, 'closed');
  assert.equal(await router.runProvider(config, 'strong', {}, async () => ANSWER), ANSWER);
});

test('Redis persistence writes only on transitions (onBreak/onHalfOpen/onReset) and hydrates initialState', async () => {
  await withFakeClock(1_800_000_000_000, async (clock) => {
    const persistence = new FakePersistence();
    const config = providerConfig();
    const router = createLlmRouter({ providers: [config], persistence, now: () => clock.now });

    const ok = await router.runProvider(config, 'strong', {}, async () => 'healthy');
    assert.equal(ok, 'healthy');
    assert.equal(persistence.sets.length, 0, 'ordinary successes do not write Redis');

    const fail = async () => { throw new RouteTransientError('HTTP 503', 503); };
    for (let index = 0; index < 3; index += 1) {
      await assert.rejects(router.runProvider(config, 'strong', {}, fail), RouteTransientError);
    }
    const key = breakerRedisKey('p1:strong');
    assert.equal(persistence.sets.length, 1, 'only the onBreak transition wrote');
    assert.equal(persistence.sets[0].key, key);
    const savedOpen = persistence.sets[0].value;
    const openJson = JSON.parse(savedOpen);
    assert.equal(openJson.ownState.value, 1, 'cockatiel toJSON open state persisted');
    assert.equal(typeof openJson.breakerState, 'number');
    assert.equal(persistence.sets.every((entry) => entry.key === key), true);

    await assert.rejects(router.runProvider(config, 'strong', {}, async () => 'skip'), RouterSkippedError);
    assert.equal(persistence.sets.length, 1, 'skips write nothing');

    // Hydration: a fresh router (cold wake) starts open from the saved JSON.
    const hydratedPersistence = new FakePersistence();
    hydratedPersistence.values.set(key, savedOpen);
    const hydrated = createLlmRouter({ providers: [config], persistence: hydratedPersistence, now: () => clock.now });
    let hydratedCalls = 0;
    await assert.rejects(
      hydrated.runProvider(config, 'strong', {}, async () => { hydratedCalls += 1; return 'should not run'; }),
      (error: unknown) => error instanceof RouterSkippedError && error.reason === 'circuit_open',
    );
    assert.equal(hydratedCalls, 0);
    assert.equal(hydratedPersistence.sets.length, 0, 'hydration itself does not write');
    assert.ok(hydratedPersistence.gets.includes(key));

    // Advance past the 45s half-open window and recover.
    clock.now += BREAKER_HALF_OPEN_AFTER_MS + 1;
    const recovered = await router.runProvider(config, 'strong', {}, async () => 'recovered');
    assert.equal(recovered, 'recovered');
    assert.equal(persistence.sets.length, 3, 'halfOpen + reset transitions each wrote once');
    const closedJson = JSON.parse(persistence.sets[2].value);
    assert.equal(closedJson.ownState.value, 0);
    assert.equal(router.getEntry('p1', 'strong')?.state, 'closed');

    await router.runProvider(config, 'strong', {}, async () => 'again');
    assert.equal(persistence.sets.length, 3, 'subsequent successes write nothing');
  });
});

test('createBreakerPersistence adapts a raw Redis-like client (router adds the llm:breaker prefix)', async () => {
  const client = new FakePersistence();
  const adapter = createBreakerPersistence(client);
  await adapter.set('p1:strong', '{"x":1}');
  assert.equal(client.sets[0].key, 'p1:strong', 'prefixing is the router\'s responsibility, not the adapter\'s');
  assert.equal(await adapter.get('p1:strong'), '{"x":1}');
  assert.equal(client.gets[0], 'p1:strong');
});

test('provider and chain wall-clock budgets abort on schedule', async () => {
  const fastTimeout = providerConfig({ maxTimeoutMs: 35 });
  const router = createLlmRouter({ providers: [fastTimeout] });
  let timeoutSignalAborted = false;
  const started = Date.now();
  await assert.rejects(
    router.runProvider(fastTimeout, 'strong', {}, async (context) => {
      context.signal.addEventListener('abort', () => { timeoutSignalAborted = true; });
      await new Promise<void>((_resolve, reject) => {
        context.signal.addEventListener('abort', () => reject(new Error('aborted')));
      });
      return 'never';
    }),
    RouteTransientError,
  );
  assert.equal(timeoutSignalAborted, true, 'per-provider timeout aborts the combined signal');
  assert.ok(Date.now() - started < 1_000, '35ms provider cap fired quickly');

  const chain = new AbortController();
  const chainRouter = createLlmRouter({ providers: [providerConfig()] });
  const timer = setTimeout(() => chain.abort(), 25);
  try {
    await assert.rejects(
      chainRouter.runProvider(providerConfig(), 'strong', { chainSignal: chain.signal }, async (context) => {
        await new Promise<void>((_resolve, reject) => {
          context.signal.addEventListener('abort', () => reject(new Error('aborted by chain')));
        });
        return 'never';
      }),
      (error: unknown) => error instanceof RouterSkippedError && error.reason === 'budget',
    );
  } finally {
    clearTimeout(timer);
  }
});

// ------------------------------------------------------- fake HTTP providers

type ProviderState = {
  behaviour: Record<string, string>;
  requests: any[];
  remainingHeader: string | null;
  retryAfter: string;
  delayMs: number;
};

function startProvider(): Promise<{ url: string; state: ProviderState; close: () => void }> {
  const state: ProviderState = {
    behaviour: {},
    requests: [],
    remainingHeader: null,
    retryAfter: '120',
    delayMs: 0,
  };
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
        if (res.destroyed || res.writableEnded) return;
        const headers: Record<string, string> = { 'content-type': 'application/json' };
        if (state.remainingHeader !== null) headers['x-ratelimit-remaining-requests'] = state.remainingHeader;
        if (mode === '429') {
          res.writeHead(429, { ...headers, 'retry-after': state.retryAfter });
          res.end(JSON.stringify({ error: { message: 'rate limit exceeded' } }));
          return;
        }
        if (mode === '500') {
          res.writeHead(500, headers);
          res.end(JSON.stringify({ error: { message: 'upstream exploded' } }));
          return;
        }
        if (mode === '404') {
          res.writeHead(404, headers);
          res.end(JSON.stringify({ error: { message: 'model gone' } }));
          return;
        }
        if (payload.stream) {
          res.writeHead(200, { ...headers, 'content-type': 'text/event-stream' });
          res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: ANSWER }, finish_reason: null }] })}\n\n`);
          res.write('data: [DONE]\n\n');
          res.end();
          return;
        }
        const content = mode === 'garbage-200'
          ? '<!doctype html><html><body>Service temporarily unavailable</body></html>'
          : mode === 'bad-json'
            ? '{"unterminated":'
            : payload.response_format
              ? JSON.stringify({ answer: 'structured answer' })
              : ANSWER;
        res.writeHead(200, headers);
        res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }] }));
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

function setPool(providers: unknown[]): void {
  process.env.LLM_PROVIDERS = JSON.stringify(providers);
}

function pool(extraAlpha: Record<string, unknown> = {}, extraBeta: Record<string, unknown> = {}): unknown[] {
  return [
    { id: 'alpha', name: 'Alpha', base_url: alpha.url, api_key: 'alpha-secret-key', strong_model: 'alpha/strong', ...extraAlpha },
    { id: 'beta', name: 'Beta', base_url: beta.url, api_key: 'beta-secret-key', strong_model: 'beta/strong', ...extraBeta },
  ];
}

test.beforeEach(() => {
  clearPoolEnv();
  for (const name of ['LLM_BASE_URL', 'LLM_API_KEY', 'LLM_STRONG_MODEL', 'LLM_FAST_MODEL', 'LLM_FALLBACK_MODELS', 'LLM_PAID_FALLBACK_MODEL', 'OPENROUTER_BASE_URL', 'OPENROUTER_API_KEY', 'OPENROUTER_MODEL']) {
    delete process.env[name];
  }
  alpha.state.behaviour = {};
  alpha.state.requests = [];
  alpha.state.remainingHeader = null;
  alpha.state.retryAfter = '120';
  alpha.state.delayMs = 0;
  beta.state.behaviour = {};
  beta.state.requests = [];
  beta.state.remainingHeader = null;
  beta.state.retryAfter = '120';
  beta.state.delayMs = 0;
  resetRouter();
});

test.after(clearPoolEnv);

test('HTTP 429 skips sibling models and subsequent requests until Retry-After expires', async () => {
  setPool([
    ...pool({ fast_model: 'alpha/fast', fallback_models: ['alpha/alt'] }),
  ]);
  // Expand alpha with sibling models directly via JSON fields above; beta already has strong only.
  alpha.state.behaviour = { 'alpha/strong': '429' };
  alpha.state.retryAfter = '90';
  // Ensure beta's single strong model answers.
  const first = await completeChat([{ role: 'user', content: 'hello' }]);
  assert.equal(first.model, 'beta/strong');
  assert.equal(alpha.state.requests.length, 1, '429 never walks alpha/fast or alpha/alt');
  assert.equal(beta.state.requests.length, 1);

  const second = await completeChat([{ role: 'user', content: 'again' }]);
  assert.equal(second.model, 'beta/strong');
  assert.equal(alpha.state.requests.length, 1, 'rate-limited provider skipped during the cooldown window');
  assert.equal(beta.state.requests.length, 2);

  const health = llmRouterHealth();
  assert.equal(health.providerCount, 2);
  assert.equal(health.openCircuits, 0, '429 never opens a breaker');
  assert.equal(health.healthyCount, 1, 'beta healthy, rate-limited alpha not counted');
  assert.equal(health.providers.find((provider) => provider.id === 'alpha')?.state, 'closed');
});

test('garbage 200 OK and malformed structured 200 fall back across providers without poisoning circuits', async () => {
  setPool(pool());
  alpha.state.behaviour = { 'alpha/strong': 'garbage-200' };
  for (let index = 0; index < 3; index += 1) {
    const result = await completeChat([{ role: 'user', content: `garbage ${index}` }]);
    assert.equal(result.model, 'beta/strong', 'garbage 200 fell through to beta');
  }
  assert.equal(alpha.state.requests.length, 3, 'garbage 200 did not open alpha circuit');
  assert.equal(beta.state.requests.length, 3);
  assert.equal(llmRouterHealth().openCircuits, 0);
  assert.equal(llmRouterHealth().providers.find((provider) => provider.id === 'alpha')?.state, 'closed');

  resetRouter();
  alpha.state.behaviour = { 'alpha/strong': 'bad-json' };
  alpha.state.requests = [];
  beta.state.requests = [];
  const structured = await completeChat([{ role: 'user', content: 'json please' }], { json: true });
  assert.equal(structured.model, 'beta/strong');
  assert.equal(structured.provider, 'openai-compatible');
  assert.equal(alpha.state.requests.length, 1);
  assert.equal(beta.state.requests.length, 1);
});

test('interactive_fast provider skips structured calls and skips when remaining <= 10', async () => {
  // Role parsed from JSON provider_role alias.
  setPool(pool({ role: 'interactive_fast' }, { provider_role: 'workhorse' }));

  // Structured calls never touch the interactive_fast provider.
  const structured = await completeChat([{ role: 'user', content: 'json' }], { json: true });
  assert.equal(structured.model, 'beta/strong');
  assert.equal(alpha.state.requests.length, 0, 'structured call skipped interactive_fast');
  assert.equal(beta.state.requests.length, 1);

  // Start with remaining=11 (allowed), then server reports 10 -> next call skips.
  resetRouter();
  alpha.state.requests = [];
  beta.state.requests = [];
  alpha.state.remainingHeader = '11';
  const first = await completeChat([{ role: 'user', content: 'chat one' }]);
  assert.equal(first.model, 'alpha/strong');
  assert.equal(alpha.state.requests.length, 1);

  alpha.state.remainingHeader = '10';
  const second = await completeChat([{ role: 'user', content: 'chat two' }]);
  assert.equal(second.model, 'alpha/strong');
  assert.equal(alpha.state.requests.length, 2);
  assert.equal(llmRouterHealth().providers.find((provider) => provider.id === 'alpha')?.remainingRequests, 10);

  const third = await completeChat([{ role: 'user', content: 'chat three' }]);
  assert.equal(third.model, 'beta/strong', 'remaining <= 10 reserves interactive_fast quota');
  assert.equal(alpha.state.requests.length, 2, 'alpha skipped once its quota dropped to 10');
  assert.equal(beta.state.requests.length, 1);
});

test('5xx breaker recovers through half-open at 45s on the integrated provider path', async () => {
  setPool(pool());
  alpha.state.behaviour = { 'alpha/strong': '500' };
  for (let index = 0; index < 3; index += 1) {
    const result = await completeChat([{ role: 'user', content: `fail ${index}` }]);
    assert.equal(result.model, 'beta/strong');
  }
  assert.equal(llmRouterHealth().openCircuits, 1);
  assert.equal(alpha.state.requests.length, 3);

  const realNow = Date.now;
  try {
    Date.now = () => realNow() + BREAKER_HALF_OPEN_AFTER_MS + 1_000;
    alpha.state.behaviour = {};
    const recovered = await completeChat([{ role: 'user', content: 'probe' }]);
    assert.equal(recovered.model, 'alpha/strong', 'half-open probe reaches alpha exactly 45s after opening');
    assert.equal(alpha.state.requests.length, 4);
    assert.equal(llmRouterHealth().openCircuits, 0);
  } finally {
    Date.now = realNow;
  }
});

test('repeated 404 and unusable 200 replies do not open the provider breaker', async () => {
  setPool(pool());
  alpha.state.behaviour = { 'alpha/strong': '404' };
  for (let index = 0; index < 4; index += 1) {
    const result = await completeChat([{ role: 'user', content: `missing ${index}` }]);
    assert.equal(result.model, 'beta/strong');
  }
  assert.equal(alpha.state.requests.length, 4, 'a 404 model is retried on later requests; no breaker poisoning');
  assert.equal(llmRouterHealth().openCircuits, 0);
  assert.equal(llmRouterHealth().providers.find((provider) => provider.id === 'alpha')?.state, 'closed');

  resetRouter();
  alpha.state.requests = [];
  alpha.state.behaviour = { 'alpha/strong': 'garbage-200' };
  for (let index = 0; index < 4; index += 1) {
    const result = await completeChat([{ role: 'user', content: `garbage ${index}` }]);
    assert.equal(result.model, 'beta/strong');
  }
  assert.equal(alpha.state.requests.length, 4, 'garbage 200 never opens a breaker');
  assert.equal(llmRouterHealth().openCircuits, 0);
});

test('streaming honors 429 Retry-After provider skipping and remaining-quota protection', async () => {
  setPool(pool({ role: 'interactive_fast' }));
  alpha.state.behaviour = { 'alpha/strong': '429' };
  alpha.state.retryAfter = '60';
  const chunks: any[] = [];
  for await (const chunk of streamChat([{ role: 'user', content: 'stream one' }])) chunks.push(chunk);
  assert.equal(chunks.at(-1).model, 'beta/strong');
  assert.equal(alpha.state.requests.length, 1);

  const second: any[] = [];
  for await (const chunk of streamChat([{ role: 'user', content: 'stream two' }])) second.push(chunk);
  assert.equal(second.at(-1).model, 'beta/strong');
  assert.equal(alpha.state.requests.length, 1, 'streaming route skipped during Retry-After window');

  resetRouter();
  alpha.state.requests = [];
  alpha.state.behaviour = {};
  alpha.state.remainingHeader = '11';
  const third: any[] = [];
  for await (const chunk of streamChat([{ role: 'user', content: 'stream three' }])) third.push(chunk);
  assert.equal(third.at(-1).model, 'alpha/strong');
  assert.equal(alpha.state.requests.length, 1);
  assert.equal(llmRouterHealth().providers.find((provider) => provider.id === 'alpha')?.remainingRequests, 11);

  alpha.state.remainingHeader = '10';
  const fourth: any[] = [];
  for await (const chunk of streamChat([{ role: 'user', content: 'stream four' }])) fourth.push(chunk);
  assert.equal(fourth.at(-1).model, 'alpha/strong');
  assert.equal(llmRouterHealth().providers.find((provider) => provider.id === 'alpha')?.remainingRequests, 10);

  alpha.state.remainingHeader = '9';
  const fifth: any[] = [];
  for await (const chunk of streamChat([{ role: 'user', content: 'stream five' }])) fifth.push(chunk);
  assert.equal(fifth.at(-1).model, 'beta/strong');
  assert.equal(alpha.state.requests.length, 2, 'interactive_fast low quota skipped for streaming too');
});

test('numbered provider env plumbs role and max timeout; health exposes no secrets or query params', async () => {
  process.env.LLM_PROVIDER_1_BASE_URL = `${alpha.url}/v1?token=super-secret-query`;
  process.env.LLM_PROVIDER_1_API_KEY = 'super-secret-alpha-key';
  process.env.LLM_PROVIDER_1_STRONG_MODEL = 'alpha/strong';
  process.env.LLM_PROVIDER_1_ROLE = 'interactive_fast';
  process.env.LLM_PROVIDER_1_MAX_TIMEOUT_MS = '1234';
  process.env.LLM_PROVIDER_2_BASE_URL = beta.url;
  process.env.LLM_PROVIDER_2_API_KEY = 'super-secret-beta-key';
  process.env.LLM_PROVIDER_2_STRONG_MODEL = 'beta/strong';

  const providers = configuredProviders();
  assert.equal(providers[0].role, 'interactive_fast');
  assert.equal(providers[0].maxTimeoutMs, 1234);
  assert.equal(providers[1].role, 'workhorse');

  const result = await completeChat([{ role: 'user', content: 'hello' }], { json: true });
  assert.equal(result.model, 'beta/strong', 'interactive_fast skipped for structured');
  assert.equal(alpha.state.requests.length, 0);

  const health = llmRouterHealth();
  const raw = JSON.stringify(health);
  assert.equal(health.providerPoolConfigured, true);
  assert.equal(health.providerCount, 2);
  assert.deepEqual(health.providers.map((provider) => provider.id), ['provider-1', 'provider-2']);
  assert.deepEqual(health.providers.map((provider) => provider.role), ['interactive_fast', 'workhorse']);
  for (const provider of health.providers) {
    assert.deepEqual(Object.keys(provider).sort(), ['id', 'remainingRequests', 'role', 'state']);
  }
  assert.equal(raw.includes('super-secret-query'), false);
  assert.equal(raw.includes('super-secret-alpha-key'), false);
  assert.equal(raw.includes('super-secret-beta-key'), false);
  assert.equal(raw.includes(alpha.url), false);
});

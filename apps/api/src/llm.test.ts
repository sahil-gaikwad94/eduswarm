/**
 * Provider-agnostic gateway tests against a fake OpenAI-compatible provider
 * bound to localhost. No network access is required.
 *
 * The product default is BYO provider (`LLM_BASE_URL`), so most cases exercise
 * that path. OpenRouter-specific behaviour is asserted through the pure
 * `isOpenRouterUrl` / `isEligible` helpers instead of a network call.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { attemptBudgetMs, completeChat, isEligible, isNonRetryableLlmError, isOpenRouterUrl, llmBudgets, modelChain, parameterBillions, resetRouter, streamChat, summarizeFailure } from './llm.js';

type Behaviour = Record<string, string>;

const state: { models: any[]; behaviour: Behaviour; catalogueStatus: number; requests: any[]; delayMs: number } = {
  models: [], behaviour: {}, catalogueStatus: 200, requests: [], delayMs: 1_500,
};

function entry(id: string, overrides: Record<string, any> = {}) {
  return {
    id,
    created: 1_700_000_000,
    context_length: 131_072,
    architecture: { output_modalities: ['text'], modality: 'text->text' },
    supported_parameters: ['response_format', 'max_tokens'],
    ...overrides,
  };
}

const LESSON_TEXT = 'This is a full, usable model answer that comfortably exceeds the minimum length required by the client.';

const server = http.createServer((req, res) => {
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  if (req.method === 'GET') {
    if (state.catalogueStatus !== 200) return send(state.catalogueStatus, { error: { message: 'catalogue down' } });
    return send(200, { data: state.models });
  }
  let raw = '';
  req.on('data', (chunk) => { raw += chunk; });
  req.on('end', () => {
    const payload = JSON.parse(raw || '{}');
    state.requests.push(payload);
    if (payload.stream) {
      const mode = state.behaviour[payload.model] || 'good';
      if (mode === '404') return send(404, { error: { message: 'This model is unavailable' } });
      if (mode === 'no-reasoning') {
        if ('reasoning' in payload) return send(400, { error: { message: 'reasoning is not supported' } });
      }
      const frames = [
        { choices: [{ delta: { content: '## Answer\n' }, finish_reason: null }] },
        { choices: [{ delta: { content: 'Streaming works. ' }, finish_reason: null }] },
        { choices: [{ delta: { content: 'That is the whole answer.' }, finish_reason: 'stop' }] },
      ];
      const writeFrames = () => {
        if (res.destroyed || res.writableEnded) return;
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        const sep = mode === 'crlf' ? '\r\n\r\n' : '\n\n';
        for (let i = 0; i < frames.length; i += 1) {
          const isLast = i === frames.length - 1;
          res.write(`data: ${JSON.stringify(frames[i])}${isLast && mode === 'trailing' ? '' : sep}`);
        }
        if (mode !== 'trailing') res.write(`data: [DONE]${sep}`);
        res.end();
      };
      if (mode === 'list-delta') {
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: [{ type: 'text', text: 'List delta works.' }] }, finish_reason: 'stop' }] })}\n\n`);
        res.write('data: [DONE]\n\n');
        return res.end();
      }
      if (mode === 'slow') return void setTimeout(writeFrames, state.delayMs);
      if (mode === 'stall') {
        // One frame, then silence well past any test idle cap.
        if (res.destroyed || res.writableEnded) return void 0;
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        res.write(`data: ${JSON.stringify(frames[0])}\n\n`);
        return void setTimeout(writeFrames, state.delayMs * 4);
      }
      return writeFrames();
    }
    const mode = state.behaviour[payload.model] || 'good';
    const reply = (content: unknown, finish = 'stop') => ({ choices: [{ message: { content }, finish_reason: finish }] });
    if (mode === '404') return send(404, { error: { message: 'This model is unavailable' } });
    if (mode === '401') return send(401, { error: { message: 'No auth credentials found' } });
    if (mode === '429-day') return send(429, { error: { message: 'Rate limit exceeded: free-models-per-day' } });
    if (mode === 'error-200') return send(200, { error: { code: 502, message: 'upstream provider gave up' } });
    if (mode === 'empty') return send(200, reply(null, 'length'));
    if (mode === 'empty-then-good') {
      const attempts = state.requests.filter((request) => request.model === payload.model).length;
      return attempts >= 2 ? send(200, reply(LESSON_TEXT)) : send(200, reply('', 'length'));
    }
    if (mode === 'bare-only') {
      return payload.response_format ? send(400, { error: { message: 'response_format is not supported' } }) : send(200, reply(LESSON_TEXT));
    }
    if (mode === 'reasoning-field') return send(200, { choices: [{ message: { content: null, reasoning_content: LESSON_TEXT }, finish_reason: 'stop' }] });
    if (mode === 'slow') return void setTimeout(() => { if (!res.destroyed && !res.writableEnded) send(200, reply(LESSON_TEXT)); }, state.delayMs);
    return send(200, reply(LESSON_TEXT));
  });
});

let baseUrl = '';

test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as any).port}`;
});

test.after(() => server.close());

test.beforeEach(() => {
  process.env.LLM_BASE_URL = baseUrl;
  process.env.LLM_API_KEY = 'test-key';
  for (const name of ['LLM_STRONG_MODEL', 'LLM_FAST_MODEL', 'LLM_FALLBACK_MODELS', 'LLM_PAID_FALLBACK_MODEL', 'OPENROUTER_BASE_URL', 'OPENROUTER_MODEL', 'OPENROUTER_FALLBACK_MODELS', 'OPENROUTER_PAID_FALLBACK_MODEL', 'LLM_CALL_TIMEOUT_MS', 'LLM_TOTAL_BUDGET_MS']) {
    delete process.env[name];
  }
  state.models = [];
  state.behaviour = {};
  state.catalogueStatus = 200;
  state.requests = [];
  state.delayMs = 1_500;
  resetRouter();
});

async function primeCatalogue() {
  try { await completeChat([{ role: 'user', content: 'hi' }]); } catch { /* expected in failure tests */ }
}

test('OpenRouter-only fields are gated by the actual base URL', () => {
  assert.equal(isOpenRouterUrl('https://openrouter.ai/api/v1'), true);
  assert.equal(isOpenRouterUrl('https://api.groq.com/openai/v1'), false);
  assert.equal(isOpenRouterUrl('http://127.0.0.1:8080/v1'), false);
});

test('eligibility never requires OpenRouter pricing metadata on a BYO provider', () => {
  // A BYO catalogue often exposes only ids: no pricing, no context, no size.
  assert.equal(isEligible({ id: 'deepseek-chat' }, false), true);
  assert.equal(isEligible({ id: 'qwen-2.5-32b-instruct' }, false), true);
  assert.equal(isEligible({ id: 'text-embedding-3-large' }, false), false, 'embeddings are not chat models');
  assert.equal(isEligible({ id: 'llama-guard-4' }, false), false, 'guards are not chat models');
  // OpenRouter keeps the strict free-tier filter.
  assert.equal(isEligible(entry('paid/model-70b', { pricing: { prompt: '0.5', completion: '1' } }), true), false);
  assert.equal(isEligible(entry('good/model-70b:free', { pricing: { prompt: '0', completion: '0' } }), true), true);
  assert.equal(parameterBillions('qwen/qwen3-next-80b-a3b-instruct:free'), 80, 'total size, not active size');
});

test('the configured strong and fast models lead the chain and no OpenRouter alias is appended', async () => {
  state.models = [entry('provider/other-70b'), entry('provider/tiny-7b')];
  process.env.LLM_STRONG_MODEL = 'provider/strong-70b';
  process.env.LLM_FAST_MODEL = 'provider/fast-32b';
  process.env.LLM_FALLBACK_MODELS = 'provider/fallback-70b';
  await primeCatalogue();

  const chain = modelChain();
  assert.deepEqual(chain.slice(0, 3), ['provider/strong-70b', 'provider/fast-32b', 'provider/fallback-70b']);
  assert.equal(chain.includes('openrouter/free'), false, 'never send the aggregator alias to a BYO provider');
  assert.equal(modelChain({ tier: 'fast' })[0], 'provider/fast-32b', 'fast tier leads with the fast model');
});

test('a configured id is kept even when the provider catalogue omits it', async () => {
  state.models = [entry('provider/other-70b')];
  process.env.LLM_STRONG_MODEL = 'provider/private-70b';
  await primeCatalogue();
  assert.equal(modelChain()[0], 'provider/private-70b');
});

test('an unreachable catalogue still yields the configured chain', async () => {
  state.catalogueStatus = 500;
  process.env.LLM_STRONG_MODEL = 'provider/strong-70b';
  await primeCatalogue();
  assert.equal(modelChain()[0], 'provider/strong-70b');
});

test('no reasoning field is ever sent to a non-OpenRouter provider', async () => {
  state.models = [entry('provider/a-70b')];
  process.env.LLM_STRONG_MODEL = 'provider/a-70b';
  await completeChat([{ role: 'user', content: 'hello' }]);
  assert.equal(state.requests.every((request) => !('reasoning' in request)), true);
});

test('an empty reply is retried once without inventing a reasoning field', async () => {
  state.models = [entry('provider/hybrid-70b')];
  process.env.LLM_STRONG_MODEL = 'provider/hybrid-70b';
  state.behaviour = { 'provider/hybrid-70b': 'empty-then-good' };
  const result = await completeChat([{ role: 'user', content: 'hello' }]);
  assert.equal(result.text, LESSON_TEXT);
  assert.equal(state.requests.every((request) => !('reasoning' in request)), true);
});

test('a model that rejects JSON mode is retried bare and remembered', async () => {
  state.models = [entry('provider/picky-70b')];
  process.env.LLM_STRONG_MODEL = 'provider/picky-70b';
  state.behaviour = { 'provider/picky-70b': 'bare-only' };

  const first = await completeChat([{ role: 'user', content: 'return json' }], { json: true });
  assert.equal(first.model, 'provider/picky-70b');
  assert.equal('response_format' in state.requests.at(-1), false);

  state.requests = [];
  await completeChat([{ role: 'user', content: 'again' }], { json: true });
  assert.equal('response_format' in state.requests[0], false, 'the capability cache skips the rejected field next time');
});

test('an answer left in reasoning_content is still used', async () => {
  state.models = [entry('provider/reasoner-70b')];
  process.env.LLM_STRONG_MODEL = 'provider/reasoner-70b';
  state.behaviour = { 'provider/reasoner-70b': 'reasoning-field' };
  assert.equal((await completeChat([{ role: 'user', content: 'hello' }])).text, LESSON_TEXT);
});

test('an empty model, then a dead model, then a good model succeeds and is remembered', async () => {
  state.models = [entry('a/empty-70b', { created: 3 }), entry('b/dead-70b', { created: 2 }), entry('c/good-70b', { created: 1 })];
  process.env.LLM_STRONG_MODEL = 'a/empty-70b';
  process.env.LLM_FALLBACK_MODELS = 'b/dead-70b,c/good-70b';
  state.behaviour = { 'a/empty-70b': 'empty', 'b/dead-70b': '404', 'c/good-70b': 'good' };

  const result = await completeChat([{ role: 'user', content: 'explain binary search' }]);
  assert.equal(result.model, 'c/good-70b');
  assert.equal(result.provider, 'openai-compatible');
  assert.equal(modelChain()[0], 'c/good-70b', 'the known-good model is tried first next time');
});

test('HTTP 200 carrying an error body is treated as a failure', async () => {
  state.models = [entry('a/broken-70b', { created: 2 }), entry('b/good-70b', { created: 1 })];
  process.env.LLM_STRONG_MODEL = 'a/broken-70b';
  process.env.LLM_FALLBACK_MODELS = 'b/good-70b';
  state.behaviour = { 'a/broken-70b': 'error-200', 'b/good-70b': 'good' };
  assert.equal((await completeChat([{ role: 'user', content: 'hello' }])).model, 'b/good-70b');
});

test('a 401 fails fast without walking the chain', async () => {
  state.models = [entry('a/model-70b'), entry('b/model-70b')];
  process.env.LLM_STRONG_MODEL = 'a/model-70b';
  process.env.LLM_FALLBACK_MODELS = 'b/model-70b';
  state.behaviour = { 'a/model-70b': '401', 'b/model-70b': '401' };
  await assert.rejects(completeChat([{ role: 'user', content: 'hi' }]), /rejected the API key/);
  assert.equal(state.requests.length, 1);
});

test('a dead model is demoted, not deleted, and the learner error is readable', async () => {
  state.models = [entry('a/dead-70b'), entry('b/live-70b', { created: 1 })];
  process.env.LLM_STRONG_MODEL = 'a/dead-70b';
  process.env.LLM_FALLBACK_MODELS = 'b/live-70b';
  state.behaviour = { 'a/dead-70b': '404', 'b/live-70b': '404' };

  await assert.rejects(completeChat([{ role: 'user', content: 'hi' }]), (error: Error) => {
    assert.match(error.message, /^Every configured AI model was busy, unavailable or returned unusable output \(tried \d+\)\. Please retry in a minute\./);
    assert.match(error.message, /HTTP 404/, 'per-model detail is kept after the summary');
    return true;
  });
  assert.equal(modelChain().includes('a/dead-70b'), true, 'cool-down demotes rather than removes');
});

test('a cooled-down model sorts behind a healthy one and behind a shorter cool-down', async () => {
  state.models = [entry('a/dead-70b', { created: 3 }), entry('b/busy-70b', { created: 2 }), entry('c/good-70b', { created: 1 })];
  process.env.LLM_STRONG_MODEL = 'a/dead-70b';
  process.env.LLM_FALLBACK_MODELS = 'b/busy-70b,c/good-70b';
  state.behaviour = { 'a/dead-70b': '404', 'b/busy-70b': 'empty', 'c/good-70b': 'good' };
  await completeChat([{ role: 'user', content: 'hi' }]);

  const chain = modelChain();
  assert.equal(chain[0], 'c/good-70b', 'the healthy model leads');
  assert.ok(chain.indexOf('b/busy-70b') < chain.indexOf('a/dead-70b'), 'a 15m cool-down outranks a 6h one');
});

test('the optional paid tier is only used after the configured chain', async () => {
  state.models = [entry('a/dead-70b')];
  process.env.LLM_STRONG_MODEL = 'a/dead-70b';
  state.behaviour = { 'a/dead-70b': '404', 'paid/reliable-mini': 'good' };
  await assert.rejects(completeChat([{ role: 'user', content: 'hi' }]), /Every configured AI model/);

  resetRouter();
  process.env.LLM_PAID_FALLBACK_MODEL = 'paid/reliable-mini';
  assert.equal((await completeChat([{ role: 'user', content: 'hi' }])).model, 'paid/reliable-mini');
});

test('a missing key is a clear configuration error', async () => {
  delete process.env.LLM_API_KEY;
  await assert.rejects(completeChat([{ role: 'user', content: 'hi' }]), /No LLM API key is configured/);
});

test('no configured model and no catalogue is a clear configuration error', async () => {
  state.models = [];
  await primeCatalogue();
  await assert.rejects(completeChat([{ role: 'user', content: 'hi' }]), /No AI model is configured/);
});

test('streaming yields deltas then the model, with stream:true and no reasoning field', async () => {
  state.models = [entry('provider/stream-70b')];
  process.env.LLM_STRONG_MODEL = 'provider/stream-70b';

  const chunks: any[] = [];
  for await (const chunk of streamChat([{ role: 'user', content: 'hello' }])) chunks.push(chunk);

  const deltas = chunks.filter((chunk) => chunk.type === 'delta').map((chunk) => chunk.text).join('');
  assert.equal(deltas, '## Answer\nStreaming works. That is the whole answer.');
  assert.deepEqual(chunks.at(-1), { type: 'model', model: 'provider/stream-70b', provider: 'openai-compatible' });
  const request = state.requests.at(-1);
  assert.equal(request.stream, true);
  assert.equal('reasoning' in request, false);
});

test('streaming falls back to the next model before the first delta', async () => {
  state.models = [entry('provider/dead-70b', { created: 2 }), entry('provider/live-70b', { created: 1 })];
  process.env.LLM_STRONG_MODEL = 'provider/dead-70b';
  process.env.LLM_FALLBACK_MODELS = 'provider/live-70b';
  state.behaviour = { 'provider/dead-70b': '404', 'provider/live-70b': 'good' };

  const chunks: any[] = [];
  for await (const chunk of streamChat([{ role: 'user', content: 'hello' }])) chunks.push(chunk);

  assert.equal(chunks.at(-1).model, 'provider/live-70b');
  assert.match(chunks.filter((chunk) => chunk.type === 'delta').map((chunk) => chunk.text).join(''), /Streaming works/);
});

test('streaming with no reachable model throws before yielding anything', async () => {
  state.models = [entry('provider/dead-70b')];
  process.env.LLM_STRONG_MODEL = 'provider/dead-70b';
  state.behaviour = { 'provider/dead-70b': '404' };

  const chunks: any[] = [];
  await assert.rejects(async () => {
    for await (const chunk of streamChat([{ role: 'user', content: 'hello' }])) chunks.push(chunk);
  }, /Every configured AI model/);
  assert.equal(chunks.length, 0, 'callers can safely fall back when nothing was yielded');
});

test('budget defaults are 180s per call / 300s total, env-tunable, and bounded by remaining time', () => {
  assert.deepEqual(llmBudgets(), { callTimeoutMs: 600_000, totalBudgetMs: 1_200_000 });
  process.env.LLM_CALL_TIMEOUT_MS = '45000';
  process.env.LLM_TOTAL_BUDGET_MS = '90000';
  assert.deepEqual(llmBudgets(), { callTimeoutMs: 45_000, totalBudgetMs: 90_000 });
  assert.equal(attemptBudgetMs(1_000_000, 180_000), 180_000, 'per-call cap binds when total remains large');
  assert.equal(attemptBudgetMs(30_000, 180_000), 30_000, 'remaining total binds near the end of the chain');
  assert.equal(attemptBudgetMs(0, 180_000), 0, 'exhausted budget gives no attempt');
  process.env.LLM_CALL_TIMEOUT_MS = 'not-a-number';
  assert.equal(llmBudgets().callTimeoutMs, 600_000, 'invalid env falls back to the safe default');
});

test('a slow primary is abandoned at the per-call cap and the fallback answers', async () => {
  state.models = [entry('a/slow-70b', { created: 2 }), entry('b/good-70b', { created: 1 })];
  process.env.LLM_STRONG_MODEL = 'a/slow-70b';
  process.env.LLM_FALLBACK_MODELS = 'b/good-70b';
  state.behaviour = { 'a/slow-70b': 'slow', 'b/good-70b': 'good' };
  state.delayMs = 2_000;
  process.env.LLM_CALL_TIMEOUT_MS = '300';
  process.env.LLM_TOTAL_BUDGET_MS = '5000';

  const started = Date.now();
  const result = await completeChat([{ role: 'user', content: 'hello' }]);
  const elapsed = Date.now() - started;
  assert.equal(result.model, 'b/good-70b', 'fallback answered after the slow primary hit its cap');
  assert.ok(elapsed < 1_500, `did not wait out the slow provider (took ${elapsed}ms)`);
});

test('the total budget stops the chain instead of stacking per-call timeouts', async () => {
  state.models = [entry('a/slow-70b', { created: 2 }), entry('b/slow-70b', { created: 1 })];
  process.env.LLM_STRONG_MODEL = 'a/slow-70b';
  process.env.LLM_FALLBACK_MODELS = 'b/slow-70b';
  state.behaviour = { 'a/slow-70b': 'slow', 'b/slow-70b': 'slow' };
  state.delayMs = 5_000;
  process.env.LLM_CALL_TIMEOUT_MS = '400';
  process.env.LLM_TOTAL_BUDGET_MS = '700';

  const started = Date.now();
  await assert.rejects(completeChat([{ role: 'user', content: 'hello' }]), /Every configured AI model/);
  const elapsed = Date.now() - started;
  assert.ok(elapsed < 2_000, `chain stopped at the total budget (took ${elapsed}ms)`);
});

test('a caller budgetMs caps the whole chain below the env total', async () => {
  state.models = [entry('a/slow-70b')];
  process.env.LLM_STRONG_MODEL = 'a/slow-70b';
  state.behaviour = { 'a/slow-70b': 'slow' };
  state.delayMs = 5_000;
  process.env.LLM_CALL_TIMEOUT_MS = '5000';
  process.env.LLM_TOTAL_BUDGET_MS = '60000';

  const started = Date.now();
  await assert.rejects(
    completeChat([{ role: 'user', content: 'hello' }], { budgetMs: 2_500 }),
    /Every configured AI model/,
  );
  const elapsed = Date.now() - started;
  assert.ok(elapsed >= 2_000 && elapsed < 4_000, `caller budget (2.5s), not env total/per-call, bound the attempt (took ${elapsed}ms)`);
});

test('streaming abandons a model that never sends a first delta and falls back', async () => {
  state.models = [entry('a/slow-70b', { created: 2 }), entry('b/good-70b', { created: 1 })];
  process.env.LLM_STRONG_MODEL = 'a/slow-70b';
  process.env.LLM_FALLBACK_MODELS = 'b/good-70b';
  state.behaviour = { 'a/slow-70b': 'slow', 'b/good-70b': 'good' };
  state.delayMs = 5_000;
  process.env.LLM_CALL_TIMEOUT_MS = '300';
  process.env.LLM_TOTAL_BUDGET_MS = '5000';

  const started = Date.now();
  const chunks: any[] = [];
  for await (const chunk of streamChat([{ role: 'user', content: 'hello' }])) chunks.push(chunk);
  assert.ok(Date.now() - started < 2_000, 'first-delta cap abandoned the silent model');
  assert.equal(chunks.at(-1).model, 'b/good-70b');
});

test('a stalled stream fails fast on the idle cap instead of hanging', async () => {
  state.models = [entry('a/stall-70b')];
  process.env.LLM_STRONG_MODEL = 'a/stall-70b';
  state.behaviour = { 'a/stall-70b': 'stall' };
  state.delayMs = 2_000;
  process.env.LLM_CALL_TIMEOUT_MS = '300';
  process.env.LLM_TOTAL_BUDGET_MS = '5000';

  const started = Date.now();
  await assert.rejects(async () => {
    for await (const chunk of streamChat([{ role: 'user', content: 'hello' }])) { void chunk; }
  }, /stream failed after it started/);
  assert.ok(Date.now() - started < 2_000, 'idle stream was cut at the cap, not left hanging');
});

test('audit: vision-vl exclusion is segment-bounded, not substring overreach', async () => {
  const { isEligible } = await import('./llm.js');
  assert.equal(isEligible({ id: 'acme/qwen-vl-chat' }, false), false, 'a vl segment is a vision model');
  assert.equal(isEligible({ id: 'acme/vlx-chat-8b' }, false), true, 'vlx is not the vision segment');
});

test('summarizeFailure distinguishes runtime secret, agent key, API key, model, billing and auth errors', () => {
  assert.match(summarizeFailure('runtime HTTP 503: runtime_not_configured: set RUNTIME_SECRET'), /RUNTIME_SECRET/);
  assert.match(summarizeFailure('runtime HTTP 401: runtime secret required'), /does not match/i);
  assert.doesNotMatch(summarizeFailure('runtime HTTP 401: runtime secret required'), /LLM_API_KEY/);
  assert.match(summarizeFailure('LLM_API_KEY (or OPENROUTER_API_KEY) is required for the intelligent agent runtime'), /agent service/i);
  assert.match(summarizeFailure('No LLM API key is configured on the API service.'), /API service/i);
  assert.match(summarizeFailure('No AI model is configured. Set LLM_STRONG_MODEL'), /LLM_STRONG_MODEL/);
  assert.match(summarizeFailure('HTTP 402: insufficient credits'), /credits|billing/i);
  assert.match(summarizeFailure('HTTP 403: forbidden'), /HTTP 403/);
  assert.match(summarizeFailure('Every free AI model was busy'), /busy/);
  assert.equal(isNonRetryableLlmError('No LLM API key is configured'), true);
  assert.equal(isNonRetryableLlmError('The AI provider rejected the API key — HTTP 401'), true);
  assert.equal(isNonRetryableLlmError('No AI model is configured'), true);
  assert.equal(isNonRetryableLlmError('HTTP 429: rate limit'), false);
});

test('streamChat parses CRLF frames, trailing blocks without blank line, and list deltas', async () => {
  state.models = [entry('provider/crlf-70b')];
  process.env.LLM_STRONG_MODEL = 'provider/crlf-70b';
  for (const mode of ['crlf', 'trailing']) {
    state.behaviour = { 'provider/crlf-70b': mode };
    const chunks: any[] = [];
    for await (const chunk of streamChat([{ role: 'user', content: 'hi' }])) chunks.push(chunk);
    assert.equal(chunks.filter((c) => c.type === 'delta').map((c) => c.text).join(''), '## Answer\nStreaming works. That is the whole answer.');
  }
  state.behaviour = { 'provider/crlf-70b': 'list-delta' };
  const listChunks: any[] = [];
  for await (const chunk of streamChat([{ role: 'user', content: 'hi' }])) listChunks.push(chunk);
  assert.equal(listChunks.filter((c) => c.type === 'delta').map((c) => c.text).join(''), 'List delta works.');
});

test('completeChat keeps LLM_PAID_FALLBACK_MODEL even when maxModels caps the free chain', async () => {
  state.models = [entry('a/dead-70b', { created: 3 }), entry('b/dead-70b', { created: 2 }), entry('c/dead-70b', { created: 1 })];
  process.env.LLM_STRONG_MODEL = 'a/dead-70b';
  process.env.LLM_FALLBACK_MODELS = 'b/dead-70b,c/dead-70b';
  process.env.LLM_PAID_FALLBACK_MODEL = 'paid/last-resort';
  state.behaviour = { 'a/dead-70b': '404', 'b/dead-70b': '404', 'c/dead-70b': '404', 'paid/last-resort': 'good' };

  const result = await completeChat([{ role: 'user', content: 'hi' }], { maxModels: 2 });
  assert.equal(result.model, 'paid/last-resort');
  assert.equal(state.requests.length, 3, '2 free attempts + preserved paid fallback');
});

test('capability cache is scoped by provider base URL', async () => {
  const other = http.createServer((req, res) => {
    if (req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: [entry('shared/model-70b')] }));
      return;
    }
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      const payload = JSON.parse(raw || '{}');
      state.requests.push({ host: 'other', hasFormat: 'response_format' in payload });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: LESSON_TEXT }, finish_reason: 'stop' }] }));
    });
  });
  await new Promise<void>((resolve) => other.listen(0, '127.0.0.1', resolve));
  try {
    state.models = [entry('shared/model-70b')];
    process.env.LLM_STRONG_MODEL = 'shared/model-70b';
    state.behaviour = { 'shared/model-70b': 'bare-only' };
    await completeChat([{ role: 'user', content: 'json' }], { json: true });

    state.requests = [];
    process.env.LLM_BASE_URL = `http://127.0.0.1:${(other.address() as any).port}`;
    await completeChat([{ role: 'user', content: 'json' }], { json: true });
    assert.equal(state.requests[0].hasFormat, true, 'different base URL must not inherit bare-only flag');
  } finally {
    other.close();
  }
});

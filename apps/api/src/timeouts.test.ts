/**
 * LLM timeout plumbing integration tests.
 *
 * A fake agent runtime delays its model-backed answers by seconds. The API
 * must wait for them (aligned 180s/280s budgets — no 10-60s fuses, no client
 * style 20s death), and the chat SSE must emit its first byte immediately
 * (heartbeat comment) while the runtime is still thinking.
 *
 * `AGENT_RUNTIME_URL` is read at server import time, so the fake runtime is
 * started first and the app is imported dynamically afterwards.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

// ---------------------------------------------------------------- fake runtime

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let chatMode: 'delayed' | '503-unconfigured' | '401-mismatch' | 'sse-error' | 'sse-error-empty-recover' | 'sandbox-demo' = 'delayed';
let lastChatBody: any = null;

const runtime = http.createServer((req, res) => {
  const sendJson = (status: number, body: unknown) => {
    if (res.destroyed || res.writableEnded) return;
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  let raw = '';
  req.on('data', (chunk) => { raw += chunk; });
  req.on('end', async () => {
    try { lastChatBody = JSON.parse(raw || '{}'); } catch { lastChatBody = null; }
    if (req.url === '/v1/doubt-solve') {
      await delay(2_500);
      return sendJson(200, { reply: 'Delayed answer: each step halves the search range.', provider: 'fake' });
    }
    if (req.url === '/v1/feynman') {
      await delay(1_500);
      return sendJson(200, {
        score: { accuracy: 30, invariantClarity: 20, edgeCases: 20, total: 70 },
        feedback: 'Solid core.', followUps: [], misconceptions: [],
      });
    }
    if (req.url === '/v1/chat') {
      if (chatMode === '503-unconfigured') {
        return sendJson(503, { code: 'runtime_not_configured', detail: 'runtime_not_configured: set RUNTIME_SECRET' });
      }
      if (chatMode === '401-mismatch') {
        return sendJson(401, { detail: 'runtime secret required' });
      }
      if (chatMode === 'sandbox-demo') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
        res.write('event: text_delta\ndata: {"type":"text_delta","text":"Here is a runnable demo."}\n\n');
        res.write('event: sandbox_demo\ndata: {"type":"sandbox_demo","demo":{"id":"demo_counter1","kind":"sandbox_demo","title":"Counter","language":"html","html":"<button>Go</button>","sanitized":true,"bytes":17}}\n\n');
        res.write('event: done\ndata: {"type":"done","model":"fake"}\n\n');
        return res.end();
      }
      if (chatMode === 'sse-error' || chatMode === 'sse-error-empty-recover') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
        res.write('event: error\ndata: {"type":"error","message":"The AI provider rejected the API key — HTTP 401"}\n\n');
        res.write('event: done\ndata: {"type":"done","model":"","mode":"coach"}\n\n');
        return res.end();
      }
      await delay(2_000);
      if (res.destroyed || res.writableEnded) return;
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      res.write('event: text_delta\ndata: {"type":"text_delta","text":"Delayed hello from the Dean."}\n\n');
      res.write('event: done\ndata: {"type":"done","model":"fake"}\n\n');
      return res.end();
    }
    return sendJson(200, { ok: true });
  });
});

let app: any;
let remainingModelBudgetMs: (startedAtMs: number, overallMs?: number, nowMs?: number) => number;

test.before(async () => {
  await new Promise<void>((resolve) => runtime.listen(0, '127.0.0.1', resolve));
  const port = (runtime.address() as any).port;
  process.env.AGENT_RUNTIME_URL = `http://127.0.0.1:${port}`;
  const server = await import('./server.js');
  app = server.app;
  remainingModelBudgetMs = server.remainingModelBudgetMs;
});

test.after(() => runtime.close());

// --------------------------------------------------------------------- helpers

function listen(): Promise<{ base: number; close: (cb: () => void) => void }> {
  return new Promise((resolve) => {
    const server = app.listen(0, () => resolve({
      base: (server.address() as any).port,
      close: (cb) => server.close(cb),
    }));
  });
}

function call(path: string, options: any = {}): Promise<{ status: number; body: any; elapsedMs: number }> {
  return new Promise((resolve, reject) => {
    void listen().then(async ({ base, close }) => {
      const started = Date.now();
      try {
        const req = http.request({
          hostname: '127.0.0.1', port: base, path, method: options.method || 'GET',
          headers: { 'content-type': 'application/json', ...(options.headers || {}) },
        }, (res) => {
          let data = '';
          res.on('data', (chunk) => { data += chunk; });
          res.on('end', () => {
            let body: any = null;
            try { body = data ? JSON.parse(data) : null; } catch { body = null; }
            close(() => resolve({ status: res.statusCode || 0, body, elapsedMs: Date.now() - started }));
          });
        });
        req.on('error', (error) => close(() => reject(error)));
        if (options.body) req.write(JSON.stringify(options.body));
        req.end();
      } catch (error) {
        close(() => reject(error));
      }
    });
  });
}

/** Raw streaming POST: records when the first chunk arrives. */
function streamCall(path: string, body: unknown, headers: Record<string, string>): Promise<{ status: number; firstChunkMs: number; raw: string }> {
  return new Promise((resolve, reject) => {
    void listen().then(({ base, close }) => {
      const started = Date.now();
      let firstChunkMs = -1;
      let raw = '';
      const req = http.request({
        hostname: '127.0.0.1', port: base, path, method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
      }, (res) => {
        res.on('data', (chunk) => {
          if (firstChunkMs < 0) firstChunkMs = Date.now() - started;
          raw += chunk;
        });
        res.on('end', () => close(() => resolve({ status: res.statusCode || 0, firstChunkMs, raw })));
      });
      req.on('error', (error) => close(() => reject(error)));
      req.write(JSON.stringify(body));
      req.end();
    });
  });
}

const demo = { 'x-demo-user': 'timeout-learner' };

// ----------------------------------------------------------------------- tests

test('overall model budget helper counts down and floors at zero', () => {
  assert.equal(remainingModelBudgetMs(1_000, 10_000, 4_000), 7_000);
  assert.equal(remainingModelBudgetMs(1_000, 10_000, 99_000), 0);
});

test('doubt waits for a slow runtime instead of dying at a short fuse', async () => {
  const result = await call('/api/doubt', {
    method: 'POST', headers: demo,
    body: { topicId: 'algo-complexity', question: 'Why does binary search halve the range?' },
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.provider, 'agent');
  assert.match(result.body.answer, /halves the search range/);
  assert.ok(result.elapsedMs >= 2_400, `waited for the delayed runtime (took ${result.elapsedMs}ms)`);
});

test('feynman waits for a slow runtime grade', async () => {
  const result = await call('/api/feynman', {
    method: 'POST', headers: demo,
    body: { topicId: 'algo-complexity', text: 'Binary search keeps the half that still contains the target, so the invariant always holds and each step discards half the range.' },
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.provider, 'agent');
  assert.equal(result.body.score.total, 70);
  assert.ok(result.elapsedMs >= 1_400, `waited for the delayed grade (took ${result.elapsedMs}ms)`);
});

test('chat stream first byte arrives immediately while the runtime thinks', async () => {
  const session = await call('/api/chat/sessions', {
    method: 'POST', headers: demo, body: { title: 'Timeout probe', mode: 'coach' },
  });
  assert.equal(session.status, 201);

  const turn = await streamCall(
    `/api/chat/sessions/${session.body.id}/messages`,
    { content: 'Explain binary search in one line.' },
    demo,
  );
  assert.equal(turn.status, 200);
  assert.ok(turn.firstChunkMs >= 0 && turn.firstChunkMs < 1_500,
    `first byte well before the 2s-delayed runtime answer (took ${turn.firstChunkMs}ms)`);
  assert.match(turn.raw, /: connected/, 'immediate SSE comment byte');
  assert.match(turn.raw, /Delayed hello from the Dean\./, 'delayed runtime answer still delivered');
});

test('chat surfaces runtime 503/401/SSE errors accurately instead of masking them as missing API LLM_API_KEY', async () => {
  const saved = { LLM_API_KEY: process.env.LLM_API_KEY, OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY, OPENAI_API_KEY: process.env.OPENAI_API_KEY, LLM_BASE_URL: process.env.LLM_BASE_URL, LLM_STRONG_MODEL: process.env.LLM_STRONG_MODEL };
  delete process.env.LLM_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    const session = await call('/api/chat/sessions', {
      method: 'POST', headers: demo, body: { title: 'Error diag', mode: 'coach' },
    });
    assert.equal(session.status, 201);

    chatMode = '503-unconfigured';
    const r503 = await streamCall(`/api/chat/sessions/${session.body.id}/messages`, { content: 'hi' }, demo);
    assert.match(r503.raw, /RUNTIME_SECRET/);
    assert.doesNotMatch(r503.raw, /missing on the API service/);
    assert.doesNotMatch(r503.raw, /study runtime is asleep/);
    assert.equal((r503.raw.match(/event: done/g) || []).length, 1);

    chatMode = '401-mismatch';
    const r401 = await streamCall(`/api/chat/sessions/${session.body.id}/messages`, { content: 'hi' }, demo);
    assert.match(r401.raw, /does not match/);
    assert.doesNotMatch(r401.raw, /LLM_API_KEY/);
    assert.equal((r401.raw.match(/event: done/g) || []).length, 1);

    chatMode = 'sse-error';
    const rsse = await streamCall(`/api/chat/sessions/${session.body.id}/messages`, { content: 'hi' }, demo);
    assert.match(rsse.raw, /rejected the configured API key/);
    assert.equal((rsse.raw.match(/event: error/g) || []).length, 1);
    assert.equal((rsse.raw.match(/event: done/g) || []).length, 1);

    // When the API DOES have a working direct model, empty runtime SSE error recovers with zero error/duplicate done.
    const fakeLlm = http.createServer((req, res) => {
      if (req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ data: [{ id: 'fake/model-70b' }] }));
      }
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.write('data: {"choices":[{"delta":{"content":"Recovered from direct model."}}]}\n\n');
      res.write('data: [DONE]\n\n');
      res.end();
    });
    await new Promise<void>((resolve) => fakeLlm.listen(0, '127.0.0.1', resolve));
    try {
      chatMode = 'sse-error-empty-recover';
      process.env.LLM_BASE_URL = `http://127.0.0.1:${(fakeLlm.address() as any).port}`;
      process.env.LLM_API_KEY = 'fake-key';
      process.env.LLM_STRONG_MODEL = 'fake/model-70b';
      const recovered = await streamCall(`/api/chat/sessions/${session.body.id}/messages`, { content: 'hi' }, demo);
      assert.match(recovered.raw, /Recovered from direct model\./);
      assert.equal((recovered.raw.match(/event: error/g) || []).length, 0);
      assert.equal((recovered.raw.match(/event: done/g) || []).length, 1);
    } finally {
      fakeLlm.close();
    }
  } finally {
    chatMode = 'delayed';
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('chat relays inert sandbox demos and carries Craft context to the runtime', async () => {
  chatMode = 'sandbox-demo';
  try {
    const session = await call('/api/chat/sessions', {
      method: 'POST', headers: demo, body: { title: 'Craft demo', mode: 'coach' },
    });
    assert.equal(session.status, 201);
    const turn = await streamCall(
      `/api/chat/sessions/${session.body.id}/messages`,
      {
        content: 'Show me a counter demo',
        craftContext: { source: 'craft', itemId: 'feed_demo1', kind: 'case_study', title: 'Scaling a queue', summary: 'A short case study.', tags: ['systems'] },
      },
      demo,
    );
    assert.equal(turn.status, 200);
    assert.match(turn.raw, /event: sandbox_demo/);
    assert.match(turn.raw, /"title":"Counter"/);
    assert.equal(lastChatBody?.workspace_context?.title, 'Scaling a queue');
    assert.equal(lastChatBody?.workspace_context?.source, 'craft');

    const reloaded = await call(`/api/chat/sessions/${session.body.id}`, { headers: demo });
    const user = reloaded.body.messages.find((message: any) => message.role === 'user');
    const assistant = reloaded.body.messages.find((message: any) => message.role === 'assistant');
    assert.equal(user.workspaceContext.title, 'Scaling a queue', 'context persists with the turn');
    assert.equal(assistant.sandboxDemos[0].title, 'Counter', 'demo persists with the answer');

    // Regenerate without resending context: it is recovered from the turn.
    await streamCall(`/api/chat/sessions/${session.body.id}/messages`, { regenerate: true }, demo);
    assert.equal(lastChatBody?.workspace_context?.title, 'Scaling a queue');
  } finally {
    chatMode = 'delayed';
  }
});

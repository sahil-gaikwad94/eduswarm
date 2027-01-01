/**
 * Phase 1 companion core: preferences, agent memories CRUD, deterministic
 * ideas, and the CodeAct tool-result sink.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { app, store } from './server.js';
import {
  redactSecrets, resolveClientToolRequest, resolveClientTool, sanitizeToolOutcome, waitForClientTool,
} from './chat.js';
import http from 'node:http';
import { randomUUID } from 'node:crypto';

function request(path: string, options: any = {}) {
  return new Promise<{ status: number; body: any; raw: string }>((resolve, reject) => {
    const server = app.listen(0, () => {
      const address = server.address() as any;
      const req = http.request(
        { hostname: '127.0.0.1', port: address.port, path, method: options.method || 'GET', headers: { 'content-type': 'application/json', ...(options.headers || {}) } },
        (res) => {
          let data = '';
          res.on('data', (c) => { data += c; });
          res.on('end', () => {
            server.close();
            let body: any = null;
            try { body = data ? JSON.parse(data) : null; } catch { body = null; }
            resolve({ status: res.statusCode || 0, body, raw: data });
          });
        },
      );
      req.on('error', reject);
      if (options.body) req.write(JSON.stringify(options.body));
      req.end();
    });
  });
}

test('companion preference persists on the user row and validates the shell', async () => {
  const headers = { 'x-demo-user': 'companion-pref-learner' };
  const bad = await request('/api/me', { method: 'PATCH', headers, body: { preferences: { companion: { name: 'Nova', shellId: 'nope' } } } });
  assert.equal(bad.status, 400);
  const saved = await request('/api/me', {
    method: 'PATCH', headers,
    body: { preferences: { companion: { name: ' Nova ', shellId: 'orbit' }, preferredRuntime: 'python' } },
  });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.preferences?.companion, { name: 'Nova', shellId: 'orbit' });
  assert.equal(saved.body.preferences?.preferredRuntime, 'python');
  const me = await request('/api/me', { headers });
  assert.equal(me.body.preferences?.companion?.name, 'Nova');
});

test('agent memories are owner-scoped CRUD with pin/edit/forget', async () => {
  const headers = { 'x-demo-user': 'memory-owner' };
  const created = await request('/api/agent/memories', {
    method: 'POST', headers,
    body: { kind: 'analogy', summary: 'Halving needs order', relatedTopics: ['algo-complexity'], invariantBroken: 'discarding the half with the target' },
  });
  assert.equal(created.status, 201);
  const id = created.body.memory.id;
  assert.equal(created.body.memory.pinned, false);

  const invalid = await request('/api/agent/memories', { method: 'POST', headers, body: { kind: 'nope', summary: 'x' } });
  assert.equal(invalid.status, 400);

  const listed = await request('/api/agent/memories?kind=analogy', { headers });
  assert.equal(listed.body.memories.some((m: any) => m.id === id), true);
  const foreign = await request('/api/agent/memories?kind=analogy', { headers: { 'x-demo-user': 'memory-thief' } });
  assert.equal(foreign.body.memories.length, 0, 'memories never leak across owners');

  const patched = await request(`/api/agent/memories/${id}`, {
    method: 'PATCH', headers, body: { pinned: true, summary: 'Halving needs sorted order' },
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.memory.pinned, true);
  assert.equal(patched.body.memory.summary, 'Halving needs sorted order');

  const foreignPatch = await request(`/api/agent/memories/${id}`, {
    method: 'PATCH', headers: { 'x-demo-user': 'memory-thief' }, body: { pinned: false },
  });
  assert.equal(foreignPatch.status, 404);

  const removed = await request(`/api/agent/memories/${id}`, { method: 'DELETE', headers });
  assert.equal(removed.status, 204);
  const after = await request('/api/agent/memories', { headers });
  assert.equal(after.body.memories.some((m: any) => m.id === id), false);
});

test('ideas synthesize FSRS decay and repeated-mistake clusters without an LLM', async () => {
  const headers = { 'x-demo-user': 'ideas-learner' };
  const nowIso = new Date().toISOString();
  await store.saveReview({
    id: randomUUID(), ownerId: 'ideas-learner', cardKey: 'ideas:overdue', topicId: 'algo-complexity',
    question: 'Overdue?', answer: 'Yes.', efactor: 2.5, intervalDays: 0, repetitions: 0,
    difficulty: 5, stability: 1, state: 'review', nextDueAt: new Date(Date.now() - 86_400_000).toISOString(),
    lastQuality: 0, lastReviewAt: null, updatedAt: nowIso,
  });
  for (let i = 0; i < 2; i += 1) {
    const attempt = await request('/api/practice/attempts', {
      method: 'POST', headers,
      body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(1)' },
    });
    assert.equal(attempt.status, 201);
  }
  const ideas = await request('/api/agent/ideas', { headers });
  assert.equal(ideas.status, 200);
  const kinds = ideas.body.ideas.map((idea: any) => idea.kind);
  assert.ok(kinds.includes('review'), 'overdue FSRS cards surface as a review idea');
  assert.ok(kinds.includes('repair'), 'repeated misses surface as a repair idea');
  const repair = ideas.body.ideas.find((idea: any) => idea.kind === 'repair');
  assert.match(repair.prompt, /smallest counterexample/);
  const foreign = await request('/api/agent/ideas', { headers: { 'x-demo-user': 'ideas-other' } });
  assert.equal(foreign.body.ideas.some((idea: any) => idea.kind === 'repair'), false, 'ideas are owner-scoped');
});

test('bridge hardening: unsupported tools rejected, legacy sandbox requests still resolve', () => {
  // Allowlisted workspace tool with required args.
  const ok = resolveClientToolRequest({ callId: 'c1', tool: 'read_workspace_file', args: { path: 'src/main.ts' } });
  assert.deepEqual(ok.ok && { tool: ok.tool, usable: ok.usable }, { tool: 'read_workspace_file', usable: true });
  // run_workspace_tests needs no path.
  const tests = resolveClientToolRequest({ callId: 'c2', tool: 'run_workspace_tests', args: {} });
  assert.equal(tests.ok && tests.usable, true);
  // Missing path for a read is well-formed but unusable (caller fails fast).
  const unusable = resolveClientToolRequest({ callId: 'c3', tool: 'read_workspace_file', args: {} });
  assert.equal(unusable.ok && unusable.usable, false);
  // Smuggled/unknown tools never resolve.
  const smuggled = resolveClientToolRequest({ callId: 'c4', tool: 'exec_shell', args: { command: 'rm -rf /' } });
  assert.equal(smuggled.ok, false);
  assert.equal(!smuggled.ok && smuggled.reason, 'unsupported_tool');
  const noCall = resolveClientToolRequest({ tool: 'read_workspace_file', args: { path: 'x.ts' } });
  assert.equal(noCall.ok, false);
  assert.equal(!noCall.ok && noCall.callId, null);
  // Legacy sandbox shape (no tool field, args.code) still resolves.
  const legacy = resolveClientToolRequest({ callId: 'c5', args: { language: 'python', code: 'print(1)' } });
  assert.equal(legacy.ok && legacy.tool, 'run_in_browser_sandbox');
  assert.equal(legacy.ok && legacy.usable, true);
  // New build tools: list is pathless; edit/create carry bounded strings.
  const list = resolveClientToolRequest({ callId: 'c6', tool: 'list_workspace_files', args: {} });
  assert.equal(list.ok && list.usable, true);
  const edit = resolveClientToolRequest({ callId: 'c7', tool: 'apply_workspace_edit', args: { path: 'a.ts', oldString: 'x'.repeat(30_000), newString: 'y' } });
  assert.equal(edit.ok, true);
  if (edit.ok) assert.equal(String(edit.args.oldString).length, 20_000, 'oldString bounded');
  const create = resolveClientToolRequest({ callId: 'c8', tool: 'create_workspace_file', args: { path: 'b.ts', content: 'z' } });
  assert.equal(create.ok && create.usable, true);
  const editNoPath = resolveClientToolRequest({ callId: 'c9', tool: 'apply_workspace_edit', args: { oldString: 'a', newString: 'b' } });
  assert.equal(editNoPath.ok && editNoPath.usable, false);
});

test('bridge hardening: a tool result can resolve its pending call exactly once (replay rejected)', async () => {
  const pending = waitForClientTool('replay-owner', 'replay-session', 'call-replay-1', 5_000);
  const outcome = { callId: 'call-replay-1', passed: true, stdout: 'ok', stderr: '', durationMs: 1 };
  assert.equal(resolveClientTool('replay-owner', 'replay-session', 'call-replay-1', outcome), true);
  assert.equal((await pending)?.passed, true);
  // Replay/forgery attempts after consumption are refused, as are wrong owners.
  assert.equal(resolveClientTool('replay-owner', 'replay-session', 'call-replay-1', outcome), false);
  const pending2 = waitForClientTool('replay-owner', 'replay-session', 'call-replay-2', 5_000);
  assert.equal(resolveClientTool('replay-owner', 'other-session', 'call-replay-2', { ...outcome, callId: 'call-replay-2' }), false, 'session binding enforced');
  assert.equal(resolveClientTool('replay-owner', 'replay-session', 'call-replay-2', { ...outcome, callId: 'call-replay-2' }), true);
  await pending2;
});

test('bridge hardening: secret-shaped values are redacted from outcomes', () => {
  assert.equal(redactSecrets('token sk-live-1234567890abcdef end').includes('sk-live'), false);
  const outcome = sanitizeToolOutcome({
    callId: 'call-secret',
    passed: true,
    stdout: 'leaked sk-abcdefgh12345678 and Bearer abc.def.ghi123456',
    stderr: 'api_key=supersecretvalue123 failed',
    data: { nested: { note: 'ghp_1234567890abcdefghij' }, list: ['AIzaSyD1234567890abc'] },
  });
  assert.ok(outcome);
  const encoded = JSON.stringify(outcome);
  assert.equal(encoded.includes('sk-abcdefgh'), false);
  assert.equal(encoded.includes('supersecretvalue123'), false);
  assert.equal(encoded.includes('ghp_1234'), false);
  assert.equal(encoded.includes('AIzaSyD1'), false);
  assert.match(outcome.stdout, /\[redacted\]/);
  // Benign output passes through untouched.
  const benign = sanitizeToolOutcome({ callId: 'c2', passed: true, stdout: 'hello world 411' });
  assert.equal(benign?.stdout, 'hello world 411');
});

test('tool-result sink validates payloads and session ownership', async () => {
  const headers = { 'x-demo-user': 'tool-result-learner' };
  const session = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  assert.equal(session.status, 201);
  const bad = await request(`/api/chat/sessions/${session.body.id}/tool-result`, {
    method: 'POST', headers, body: { callId: '', passed: true },
  });
  assert.equal(bad.status, 400);
  const ok = await request(`/api/chat/sessions/${session.body.id}/tool-result`, {
    method: 'POST', headers,
    body: { callId: 'call-1', passed: true, stdout: '411', durationMs: 12 },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.ok, true);
  const foreign = await request(`/api/chat/sessions/${session.body.id}/tool-result`, {
    method: 'POST', headers: { 'x-demo-user': 'tool-thief' },
    body: { callId: 'call-1', passed: true, stdout: '411', durationMs: 12 },
  });
  assert.equal(foreign.status, 404);

  // Generalized workspace-tool outcomes are accepted with bounded data.
  const generalized = await request(`/api/chat/sessions/${session.body.id}/tool-result`, {
    method: 'POST', headers,
    body: { callId: 'call-ws-1', tool: 'run_workspace_tests', ok: true, data: { status: 'passed', passed: true, tests: [{ name: 'smoke', passed: true }] } },
  });
  assert.equal(generalized.status, 200);
  assert.equal(generalized.body.ok, true);
});

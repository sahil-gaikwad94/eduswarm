/**
 * Durable agent tasks (Phase 3): state machine, idempotent creation,
 * sequenced append-only events, optimistic concurrency, stale expiry,
 * owner scoping — unit level on the memory repo, HTTP level on the app.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  MemoryTaskRepository, appendTaskEvent, buildTaskRecord, canTransitionTask,
  expireStaleTasks, sanitizeTaskPayload, transitionTask,
} from './tasks.js';
import { app } from './server.js';

const T0 = '2027-01-01T00:00:00.000Z';
const T1 = '2027-01-01T00:01:00.000Z';

test('state machine: legal edges pass, terminal states are sealed', () => {
  assert.equal(canTransitionTask('created', 'running'), true);
  assert.equal(canTransitionTask('running', 'awaiting_approval'), true);
  assert.equal(canTransitionTask('awaiting_approval', 'running'), true);
  assert.equal(canTransitionTask('expired', 'running'), true, 'resume path');
  assert.equal(canTransitionTask('completed', 'running'), false);
  assert.equal(canTransitionTask('failed', 'paused'), false);
  assert.equal(canTransitionTask('cancelled', 'running'), false);
  assert.equal(canTransitionTask('running', 'running'), false);
});

test('events are sequenced, payloads sanitized, tool calls counted once', async () => {
  const repo = new MemoryTaskRepository();
  await repo.init();
  const { task, created } = await repo.create(buildTaskRecord({
    ownerId: 'u1', kind: 'build_implement', status: 'running', now: T0,
  }));
  assert.equal(created, true);
  assert.equal(task.events[0].type, 'task_created');

  const after = await appendTaskEvent(repo, 'u1', task.id, 'tool_requested', {
    tool: 'run_workspace_tests', code: 'secret-code-that-must-not-persist', stdout: 'noise', path: 'src/main.ts',
  }, T1);
  assert.equal(after.toolCallCount, 1);
  assert.equal(after.events.length, 2);
  assert.equal(after.events[1].seq, 2);
  assert.equal(after.events[1].payload?.tool, 'run_workspace_tests');
  assert.equal(after.events[1].payload?.code, undefined, 'code never persists into the event log');
  assert.equal(after.events[1].payload?.stdout, undefined);

  const done = await transitionTask(repo, 'u1', task.id, 'completed', { now: T1 });
  assert.equal(done.status, 'completed');
  assert.equal(done.finishedAt, T1);
  await assert.rejects(
    () => transitionTask(repo, 'u1', task.id, 'running', { now: T1, resume: true }),
    /cannot move from completed to running/,
  );
  await assert.rejects(
    () => appendTaskEvent(repo, 'u1', task.id, 'tool_requested', {}, T1),
    /terminal/,
  );
});

test('idempotent creation replays instead of duplicating', async () => {
  const repo = new MemoryTaskRepository();
  const input = { ownerId: 'u2', kind: 'read_explain' as const, idempotencyKey: 'turn-1', now: T0 };
  const first = await repo.create(buildTaskRecord(input));
  const second = await repo.create(buildTaskRecord(input));
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(second.task.id, first.task.id);
});

test('optimistic concurrency rejects stale saves', async () => {
  const repo = new MemoryTaskRepository();
  const { task } = await repo.create(buildTaskRecord({ ownerId: 'u3', kind: 'chat_tools', now: T0 }));
  const stale = { ...task, status: 'running' as const };
  await repo.save(stale, task.version); // wins, version -> 2
  await assert.rejects(() => repo.save(stale, task.version), /changed underneath/);
});

test('stale active tasks expire lazily; paused/awaiting tasks do not', async () => {
  const repo = new MemoryTaskRepository();
  const stale = buildTaskRecord({ ownerId: 'u4', kind: 'chat_tools', status: 'running', now: T0 });
  const waiting = buildTaskRecord({ ownerId: 'u4', kind: 'build_implement', status: 'awaiting_approval', now: T0 });
  await repo.create(stale);
  await repo.create(waiting);
  const expired = await expireStaleTasks(repo, 'u4', '2027-01-01T01:00:00.000Z');
  assert.equal(expired, 1);
  assert.equal((await repo.get('u4', stale.id))?.status, 'expired');
  assert.equal((await repo.get('u4', waiting.id))?.status, 'awaiting_approval');
  // Expired tasks resume as a new attempt.
  const resumed = await transitionTask(repo, 'u4', stale.id, 'running', { now: '2027-01-01T01:01:00.000Z', resume: true });
  assert.equal(resumed.attempt, 2);
});

test('payload sanitizer clips strings and drops secret-shaped keys', () => {
  const out = sanitizeTaskPayload({ ok: true, n: 3, msg: 'x'.repeat(1000), token: 'abc', nested: { a: 1 } });
  assert.equal(out?.token, undefined);
  assert.equal(out?.nested, undefined);
  assert.equal((out?.msg as string).length, 300);
});

/* ------------------------------------------------------------- HTTP level */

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

test('task routes: create/list/get/cancel/resume are owner-scoped and idempotent', async () => {
  const headers = { 'x-demo-user': 'task-owner' };
  const created = await request('/api/agent/tasks', {
    method: 'POST', headers,
    body: { kind: 'build_implement', projectId: 'p1', idempotencyKey: 'http-task-1' },
  });
  assert.equal(created.status, 201, created.raw);
  const id = created.body.task.id;
  assert.equal(created.body.task.status, 'created');
  assert.equal(created.body.task.events[0].type, 'task_created');

  const replay = await request('/api/agent/tasks', {
    method: 'POST', headers,
    body: { kind: 'build_implement', projectId: 'p1', idempotencyKey: 'http-task-1' },
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.replayed, true);
  assert.equal(replay.body.task.id, id);

  const badKind = await request('/api/agent/tasks', { method: 'POST', headers, body: { kind: 'nope' } });
  assert.equal(badKind.status, 400);

  const foreign = await request(`/api/agent/tasks/${id}`, { headers: { 'x-demo-user': 'task-thief' } });
  assert.equal(foreign.status, 404);

  const list = await request('/api/agent/tasks', { headers });
  assert.equal(list.status, 200);
  const listed = list.body.tasks.find((t: any) => t.id === id);
  assert.ok(listed, 'created task appears in the owner list');
  assert.equal(typeof listed.eventCount, 'number', 'list view summarizes events instead of embedding them');

  const cancelled = await request(`/api/agent/tasks/${id}/cancel`, { method: 'POST', headers, body: {} });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.task.status, 'cancelled');

  const resumeTerminal = await request(`/api/agent/tasks/${id}/resume`, { method: 'POST', headers, body: {} });
  assert.equal(resumeTerminal.status, 409);

  const events = await request(`/api/agent/tasks/${id}/events`, { headers });
  assert.equal(events.status, 200);
  assert.ok(events.body.events.some((e: any) => e.type === 'task_cancelled'));
});

test('kill-switch: EDUSWARM_AGENT_TASKS_DISABLED makes task routes 503', async () => {
  const prev = process.env.EDUSWARM_AGENT_TASKS_DISABLED;
  process.env.EDUSWARM_AGENT_TASKS_DISABLED = '1';
  try {
    const res = await request('/api/agent/tasks', {
      method: 'POST', headers: { 'x-demo-user': 'killswitch-owner' }, body: { kind: 'chat_tools' },
    });
    assert.equal(res.status, 503);
    assert.equal(res.body.code, 'AGENT_TASKS_DISABLED');
  } finally {
    if (prev === undefined) delete process.env.EDUSWARM_AGENT_TASKS_DISABLED;
    else process.env.EDUSWARM_AGENT_TASKS_DISABLED = prev;
  }
});

test('field-note generation records a durable field_note task', async () => {
  const headers = { 'x-demo-user': 'fn-task-owner' };
  const generated = await request('/api/craft/read/field-notes', {
    method: 'POST', headers, body: { goal: 'gate-cs' },
  });
  assert.equal(generated.status, 200, generated.raw);
  assert.ok(generated.body.article?.id, 'article generated by the local fallback');
  assert.ok(generated.body.taskId, 'response carries the durable task id');

  const taskRes = await request(`/api/agent/tasks/${generated.body.taskId}`, { headers });
  assert.equal(taskRes.status, 200);
  assert.equal(taskRes.body.task.kind, 'field_note');
  assert.equal(taskRes.body.task.status, 'completed');
  const types = taskRes.body.task.events.map((e: any) => e.type);
  assert.deepEqual(types, ['task_created', 'generation_started', 'article_generated', 'task_completed']);

  const foreign = await request(`/api/agent/tasks/${generated.body.taskId}`, { headers: { 'x-demo-user': 'fn-thief' } });
  assert.equal(foreign.status, 404);
});

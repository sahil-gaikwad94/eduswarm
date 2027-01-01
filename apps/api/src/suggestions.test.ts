/**
 * Persisted proactive suggestions (Phase 6): candidate sync dedupe/expiry,
 * dismiss + snooze controls, and heartbeat/dashboard integration.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import {
  MemorySuggestionRepository, suggestionToNudge, syncSuggestionCandidates,
} from './suggestions.js';
import { app, store } from './server.js';
import type { HeartbeatNudge } from './heartbeat.js';

const T0 = '2027-01-04T09:00:00.000Z'; // a Monday
const nudge: HeartbeatNudge = {
  id: 'repeated-mistakes', kind: 'repeated_mistakes',
  title: 'Mistakes are clustering in Closure Properties',
  body: '5 of your saved mistakes share this topic.',
};

test('sync creates a shown candidate once and dedupes repeats', async () => {
  const repo = new MemorySuggestionRepository();
  const first = await syncSuggestionCandidates(repo, 'u1', [nudge], T0);
  assert.equal(first.length, 1);
  assert.equal(first[0].status, 'shown');
  assert.ok(Date.parse(first[0].expiresAt) > Date.parse(T0));

  const again = await syncSuggestionCandidates(repo, 'u1', [{ ...nudge, title: 'Updated wording' }], T0);
  assert.equal(again.length, 1);
  assert.equal(again[0].id, first[0].id, 'same candidate, not a duplicate');
  assert.equal(again[0].title, 'Updated wording');
});

test('dismissed candidates stay gone; expired ones are recreated fresh', async () => {
  const repo = new MemorySuggestionRepository();
  const [created] = await syncSuggestionCandidates(repo, 'u1', [nudge], T0);
  await repo.save({ ...created, status: 'dismissed', dismissedAt: T0 }, created.version);

  const afterDismiss = await syncSuggestionCandidates(repo, 'u1', [nudge], T0);
  assert.equal(afterDismiss.length, 0, 'dismissal wins over re-detection');

  const later = new Date(Date.parse(T0) + 15 * 86_400_000).toISOString(); // past 14d TTL
  const recreated = await syncSuggestionCandidates(repo, 'u1', [nudge], later);
  assert.equal(recreated.length, 1);
  assert.notEqual(recreated[0].id, created.id, 'a new evidence cycle mints a new candidate');
});

test('snoozed candidates hide until the snooze passes', async () => {
  const repo = new MemorySuggestionRepository();
  const [created] = await syncSuggestionCandidates(repo, 'u1', [nudge], T0);
  await repo.save({
    ...created, status: 'snoozed',
    snoozedUntil: new Date(Date.parse(T0) + 3 * 86_400_000).toISOString(),
  }, created.version);

  const during = await syncSuggestionCandidates(repo, 'u1', [nudge], T0);
  assert.equal(during.length, 0);
  const after = await syncSuggestionCandidates(
    repo, 'u1', [nudge],
    new Date(Date.parse(T0) + 4 * 86_400_000).toISOString(),
  );
  assert.equal(after.length, 1);
  assert.equal(after[0].id, created.id);
});

test('stalled-build sessionId round-trips through the candidate', async () => {
  const repo = new MemorySuggestionRepository();
  const [created] = await syncSuggestionCandidates(repo, 'u1', [{
    id: 'stalled-build:b1', kind: 'stalled_build', title: '“Dispatch” has stalled', body: '...', sessionId: 'b1',
  }], T0);
  assert.equal(suggestionToNudge(created).sessionId, 'b1');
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

test('heartbeat persists candidates; dismiss/snooze are honored everywhere', async () => {
  const headers = { 'x-demo-user': 'sugg-owner' };
  const me = await request('/api/me', { headers });
  assert.equal(me.status, 200, me.raw);
  const userId = me.body.id || 'sugg-owner';
  for (let i = 0; i < 5; i += 1) {
    await store.saveMistake({
      id: randomUUID(), ownerId: userId, questionId: `q${i}`,
      topicId: 'toc-closures', topic: 'Closure Properties',
      createdAt: '2027-01-03T00:00:00.000Z',
    } as any);
  }

  const hb = await request('/api/agent/heartbeat', { headers });
  assert.equal(hb.status, 200, hb.raw);
  const mistakeNudge = (hb.body.nudges || []).find((n: any) => n.kind === 'repeated_mistakes');
  assert.ok(mistakeNudge, 'clustered mistakes nudge on the heartbeat');
  const candidate = (hb.body.suggestions || []).find((s: any) => s.kind === 'repeated_mistakes');
  assert.ok(candidate?.id, 'candidate persisted with an id');

  const foreign = await request(`/api/agent/suggestions/${candidate.id}/dismiss`, {
    method: 'POST', headers: { 'x-demo-user': 'sugg-thief' }, body: {},
  });
  assert.equal(foreign.status, 404, 'owner-scoped');

  const snoozed = await request(`/api/agent/suggestions/${candidate.id}/snooze`, {
    method: 'POST', headers, body: { days: 3 },
  });
  assert.equal(snoozed.status, 200, snoozed.raw);
  assert.equal(snoozed.body.suggestion.status, 'snoozed');

  const list = await request('/api/agent/suggestions', { headers });
  assert.ok(!(list.body.suggestions || []).some((s: any) => s.id === candidate.id), 'snoozed hidden from active list');

  const dash = await request('/api/dashboard', { headers });
  assert.equal(dash.status, 200, dash.raw.slice(0, 300));
  assert.ok(!(dash.body.nudges || []).some((n: any) => n.kind === 'repeated_mistakes'), 'dashboard respects snooze');
});

/**
 * Phase 3 backend: detached agent jobs (+ SSE replay), agent spaces CRUD,
 * skill library + distillation, deterministic heartbeat, GitHub multi-commit
 * payload generation, and shippedBuilds on the public profile.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createStore } from './store.js';
import { registerAgentJobRoutes, AgentJobStore, jobSummaryFromText } from './agentJobs.js';
import { registerAgentSpaceRoutes } from './spaceRoutes.js';
import { registerAgentSkillRoutes, matchSkills, distillSkillDeterministic } from './skillRoutes.js';
import { registerHeartbeatRoutes, computeHeartbeatNudges, normalizeHeartbeatSettings, topMistakeCluster } from './heartbeat.js';
import { registerGithubShipRoutes, buildCommitChain, buildPortfolioReadme, shipProjectToGithub } from './githubShip.js';
import { buildPublicProfile } from './economy.js';

const nowIso = () => new Date().toISOString();

async function makeApp() {
  const store = createStore();
  const app = express();
  app.use(express.json());
  const requireUser = async (req: any) => {
    const id = String(req.headers['x-test-user'] || '');
    return id ? { id } as any : null;
  };
  const param = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';
  const jobs = registerAgentJobRoutes(app, { store, requireUser, param, now: nowIso });
  registerAgentSpaceRoutes(app, { store, requireUser, param, now: nowIso });
  registerAgentSkillRoutes(app, { store, requireUser, param, now: nowIso });
  registerHeartbeatRoutes(app, { store, requireUser, now: nowIso });
  let project: any = {
    id: 'proj-1', title: 'Dispatch Backend', pitch: 'Matching drivers', runtime: 'typescript',
    workingFiles: { 'src/main.ts': 'export const v = 2;', 'README.md': 'old' },
  };
  let commits: any[] = [
    { sha: 'aaa1111', message: 'feat(db): schema', filesSnapshot: { 'src/main.ts': 'export const v = 1;' } },
    { sha: 'bbb2222', message: 'feat(match): matching', filesSnapshot: { 'src/main.ts': 'export const v = 2;' } },
  ];
  const githubCalls: Array<{ url: string; method: string }> = [];
  const fakeGithubFetch = async (input: string, init: any = {}) => {
    githubCalls.push({ url: String(input), method: init.method || 'GET' });
    const url = String(input);
    const okJson = (body: unknown, status = 200) => ({ ok: true, status, json: async () => body });
    if (url.endsWith('/user')) return okJson({ login: 'learner' });
    if (url.endsWith('/user/repos')) return okJson({ full_name: 'learner/dispatch-backend' }, 201);
    if (url.includes('/git/blobs')) return okJson({ sha: `blob-${githubCalls.length}` });
    if (url.includes('/git/trees')) return okJson({ sha: `tree-${githubCalls.length}` });
    if (url.includes('/git/commits')) return okJson({ sha: `commit-${githubCalls.length}` });
    if (url.includes('/git/refs')) return okJson({ ref: 'refs/heads/main' }, 201);
    return okJson({}, 404);
  };
  registerGithubShipRoutes(app, {
    requireUser, param,
    getProject: async (_userId, id) => (id === 'proj-1' ? { project, commits } : null),
    fetchImpl: fakeGithubFetch as any,
  });
  const server = app.listen(0);
  const port = (server.address() as any).port;
  const request = (path: string, options: any = {}) => new Promise<{ status: number; body: any; raw: string }>((resolve, reject) => {
    const req = http.request(
      { hostname: '127.0.0.1', port, path, method: options.method || 'GET', headers: { 'content-type': 'application/json', ...(options.headers || {}) } },
      (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => {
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
  return { store, jobs, request, githubCalls, port, close: () => new Promise<void>((r) => server.close(() => r())) };
}

const as = (user: string) => ({ 'x-test-user': user });

test('agent jobs: create → complete → unseen poll → seen', async () => {
  const h = await makeApp();
  try {
    const created = await h.request('/api/agent/jobs', { method: 'POST', headers: as('u1'), body: { kind: 'chat_turn', sessionId: 's1' } });
    assert.equal(created.status, 202);
    const jobId = created.body.id;
    h.jobs.complete(jobId, 'Your reply is ready.');
    const unseen = await h.request('/api/agent/jobs?unseen=1', { headers: as('u1') });
    assert.ok(unseen.body.items.some((j: any) => j.id === jobId && j.summary.includes('ready')));
    const foreign = await h.request('/api/agent/jobs?unseen=1', { headers: as('u2') });
    assert.equal(foreign.body.items.length, 0);
    const seen = await h.request(`/api/agent/jobs/${jobId}/seen`, { method: 'POST', headers: as('u1') });
    assert.equal(seen.body.unseen, false);
    const bad = await h.request('/api/agent/jobs', { method: 'POST', headers: as('u1'), body: { kind: 'nope' } });
    assert.equal(bad.status, 400);
  } finally { await h.close(); }
});

test('agent jobs: SSE stream replays events after Last-Event-ID', async () => {
  const h = await makeApp();
  try {
    const store = new AgentJobStore();
    const job = store.create({ ownerId: 'u1', kind: 'build_expand' });
    store.append(job.id, 'progress', { pct: 50 });
    store.complete(job.id, 'Milestone expanded.');
    const replayed = store.replay(job.id, 1);
    assert.ok(replayed.length >= 2);
    assert.equal(replayed[0].seq, 2);
    assert.ok(replayed.some((e) => e.type === 'job_completed'));
    assert.equal(jobSummaryFromText('First sentence here. Second one ignored.'), 'First sentence here.');
  } finally { await h.close(); }
});

test('agent spaces: CRUD, pin, simulator iteration bumps version, external refs refused', async () => {
  const h = await makeApp();
  try {
    const created = await h.request('/api/agent/spaces', {
      method: 'POST', headers: as('u1'),
      body: { title: 'TCP Lab', kind: 'widget_board', widgetBlocks: [{ kind: 'tcp', title: 'TCP handshake' }] },
    });
    assert.equal(created.status, 201);
    const id = created.body.id;
    const badSim = await h.request('/api/agent/spaces', {
      method: 'POST', headers: as('u1'),
      body: { title: 'Evil Sim', kind: 'live_simulator', simulatorCode: { html: '<script src="https://evil.test/x.js"></script>', css: '', js: '' } },
    });
    assert.equal(badSim.status, 400);
    const sim = await h.request('/api/agent/spaces', {
      method: 'POST', headers: as('u1'),
      body: { title: 'Sort Sim', kind: 'live_simulator', simulatorCode: { html: '<button>Sort</button>', css: 'body{}', js: 'void 0' } },
    });
    assert.equal(sim.status, 201);
    assert.equal(sim.body.simulatorCode.version, 1);
    const iterated = await h.request(`/api/agent/spaces/${sim.body.id}`, {
      method: 'PATCH', headers: as('u1'),
      body: { simulatorCode: { html: '<button>Sort faster</button>', css: 'body{}', js: 'void 0' } },
    });
    assert.equal(iterated.body.simulatorCode.version, 2);
    assert.equal(iterated.body.version, 2);
    const pinned = await h.request(`/api/agent/spaces/${id}`, { method: 'PATCH', headers: as('u1'), body: { pinned: true } });
    assert.equal(pinned.body.pinned, true);
    const listed = await h.request('/api/agent/spaces', { headers: as('u1') });
    assert.equal(listed.body.items[0].id, id, 'pinned sorts first');
    const foreign = await h.request(`/api/agent/spaces/${id}`, { headers: as('u2') });
    assert.equal(foreign.status, 404);
  } finally { await h.close(); }
});

test('skills: CRUD, distill floor, match, useCount', async () => {
  const h = await makeApp();
  try {
    const distilled = await h.request('/api/agent/skills/distill', {
      method: 'POST', headers: as('u1'),
      body: { transcript: '# Trace failing tests\nUse run_workspace_tests to reproduce the failure, then read the trace carefully.' },
    });
    assert.equal(distilled.status, 201);
    assert.equal(distilled.body.name, 'Trace failing tests');
    assert.ok(distilled.body.requiredTools.includes('run_workspace_tests'));
    const used = await h.request(`/api/agent/skills/${distilled.body.id}/use`, { method: 'POST', headers: as('u1') });
    assert.equal(used.body.useCount, 1);
    const matched = matchSkills([distilled.body], 'the workspace tests are failing again');
    assert.equal(matched.length, 1);
    const draft = distillSkillDeterministic('# X\nrun_in_browser_sandbox verification loop');
    assert.ok(draft.requiredTools.includes('run_in_browser_sandbox'));
  } finally { await h.close(); }
});

test('heartbeat: deterministic thresholds and mute gate', () => {
  const base = { dueFlashcards: 0, mistakeCount: 0, stalledBuilds: [], settings: { muted: false, frequency: 'daily' as const }, nowMs: Date.now() };
  assert.equal(computeHeartbeatNudges(base).length, 0);
  const decay = computeHeartbeatNudges({ ...base, dueFlashcards: 42 });
  assert.equal(decay[0].kind, 'fsrs_decay');
  const muted = computeHeartbeatNudges({ ...base, dueFlashcards: 42, settings: { muted: true, frequency: 'daily' } });
  assert.equal(muted.length, 0);
  const stalled = computeHeartbeatNudges({ ...base, stalledBuilds: [{ id: 'b1', title: 'Dispatch', updatedAt: new Date().toISOString() }] });
  assert.equal(stalled[0].kind, 'stalled_build');
  assert.deepEqual(normalizeHeartbeatSettings(undefined), { muted: false, frequency: 'daily' });

  // Honest mistake wording: a bare count never claims a repeating pattern.
  const volumeOnly = computeHeartbeatNudges({ ...base, mistakeCount: 7 });
  assert.equal(volumeOnly[0].kind, 'repeated_mistakes');
  assert.match(volumeOnly[0].title, /7 mistakes saved for review/);
  assert.doesNotMatch(volumeOnly[0].body, /same invariant/i);
  const clustered = computeHeartbeatNudges({ ...base, mistakeCount: 7, mistakeCluster: { label: 'toc-closures', count: 3 } });
  assert.match(clustered[0].title, /clustering in toc-closures/);
  // Cluster grouping keys on topicId but labels with the human topic title.
  assert.deepEqual(
    topMistakeCluster([
      { topicId: 'toc-closures', topic: 'Closure Properties' },
      { topicId: 'toc-closures', topic: 'Closure Properties' },
      { topicId: 'toc-closures' },
      { topicId: 'graphs', topic: 'Graphs' },
    ]),
    { label: 'Closure Properties', count: 3 },
  );
  assert.equal(topMistakeCluster([{ topicId: 'a' }, { topicId: 'a' }]), null, 'below threshold: no cluster claim');

  // Frequency + cooldown are enforced, not decorative.
  const monday = Date.UTC(2027, 0, 4, 9); // 2027-01-04 is a Monday
  const tuesday = Date.UTC(2027, 0, 5, 9);
  const weekly = { muted: false, frequency: 'weekly' as const };
  assert.equal(computeHeartbeatNudges({ ...base, dueFlashcards: 42, settings: weekly, nowMs: tuesday }).length, 0, 'weekly stays silent off-Monday');
  assert.equal(computeHeartbeatNudges({ ...base, dueFlashcards: 42, settings: weekly, nowMs: monday })[0].kind, 'fsrs_decay');
  const recentlyShown = { muted: false, frequency: 'daily' as const, lastShownAt: monday };
  assert.equal(computeHeartbeatNudges({ ...base, dueFlashcards: 42, settings: recentlyShown, nowMs: monday + 3_600_000 }).length, 0, 'daily cooldown suppresses repeats');
  assert.equal(normalizeHeartbeatSettings({ lastShownAt: monday }).lastShownAt, monday);
});

test('github ship: chain payloads are parent-linked and README generated', async () => {
  const project: any = { id: 'p', title: 'Dispatch Backend', pitch: 'Match drivers', runtime: 'typescript', workingFiles: { 'src/main.ts': 'v2' } };
  const commits: any[] = [
    { sha: 'aaa1111', message: 'feat(db): schema', filesSnapshot: { 'src/main.ts': 'v1' } },
    { sha: 'bbb2222', message: 'feat(match): matching', filesSnapshot: { 'src/main.ts': 'v2' } },
  ];
  const chain = buildCommitChain(project, commits);
  assert.equal(chain.length, 2);
  assert.equal(chain[0].parentSha, null);
  assert.equal(chain[1].parentSha, 'aaa1111');
  assert.equal(chain[1].files['src/main.ts'], 'v2');
  assert.match(chain[0].files['README.md'], /Dispatch Backend/);
  assert.match(buildPortfolioReadme(project, commits), /aaa1111/);
});

test('github ship route: replays commits through the Git Data API with a mocked fetch', async () => {
  const h = await makeApp();
  try {
    const noToken = await h.request('/api/builds/projects/proj-1/ship/github', { method: 'POST', headers: as('u1'), body: {} });
    assert.equal(noToken.status, 400);
    const shipped = await h.request('/api/builds/projects/proj-1/ship/github', {
      method: 'POST', headers: { ...as('u1'), 'x-github-token': 'tok-test' }, body: {},
    });
    assert.equal(shipped.status, 200, shipped.raw);
    assert.equal(shipped.body.repoUrl, 'https://github.com/learner/dispatch-backend');
    assert.equal(shipped.body.commitShas.length, 2);
    assert.ok(h.githubCalls.some((c) => c.url.includes('/git/blobs')));
    assert.ok(h.githubCalls.some((c) => c.url.includes('/git/refs')));
  } finally { await h.close(); }
});

test('public profile carries shippedBuilds when provided', async () => {
  const { app, store } = await import('./server.js');
  const handle = 'shipbuilder_phase3';
  const stamp = new Date().toISOString();
  await store.upsertUser({
    id: 'shipbuilder-user', name: 'Ship Builder', handle, bio: '', skillLevel: 'beginner', dailyMinutes: 60,
    avatar: { base: 'owl', color: 'ember', accessory: 'glasses' }, goals: [], createdAt: stamp, updatedAt: stamp, tokenVersion: 0,
  } as any);
  const shipped = [{ id: 'b1', title: 'Dispatch', totalCommits: 5, concepts: ['SQLite'] }];
  const profile = await buildPublicProfile(store as any, handle, { shippedBuilds: shipped });
  assert.ok(profile);
  assert.deepEqual((profile as any).shippedBuilds, shipped);
  const missing = await buildPublicProfile(store as any, 'no-such-handle-phase3', { shippedBuilds: shipped });
  assert.equal(missing, null, 'unknown handle stays 404-shaped (null)');
});

test('agent jobs stream: replays then ends for a completed job', async () => {
  const h = await makeApp();
  try {
    const created = await h.request('/api/agent/jobs', { method: 'POST', headers: as('u1'), body: { kind: 'chat_turn', sessionId: 'sx' } });
    const jobId = created.body.id;
    h.jobs.complete(jobId, 'All done here.');
    const raw = await new Promise<string>((resolve, reject) => {
      const req = http.get({ hostname: '127.0.0.1', port: h.port, path: `/api/agent/jobs/${jobId}/stream`, headers: as('u1') }, (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => resolve(data));
      });
      req.on('error', reject);
      req.setTimeout(4000, () => reject(new Error('stream did not terminate')));
    });
    assert.match(raw, /job_completed/, 'stream replays events and includes the terminal event');
    assert.match(raw, /id: 1\n/, 'events carry replay ids');
    const job = h.jobs.get(jobId);
    assert.equal(job?.status, 'completed');
  } finally { await h.close(); }
});

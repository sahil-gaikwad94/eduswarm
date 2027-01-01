/**
 * Phase 2 Build Studio: catalog, project-native proposals, VFS sanitization,
 * lazy milestone expansion, regenerate variants, and SHA-chained commits.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../server.js';
import http from 'node:http';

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

const H = { 'x-demo-user': 'build-owner' };

async function propose(prompt: string, headers = H) {
  const res = await request('/api/builds/projects/propose', { method: 'POST', headers, body: { prompt } });
  assert.equal(res.status, 201, res.raw);
  return res.body.project;
}

test('catalog spans worlds with inspector modes', async () => {
  const res = await request('/api/craft/build/catalog?goal=web-dev', { headers: H });
  assert.equal(res.status, 200);
  const ids = res.body.catalog.map((c: any) => c.id);
  assert.ok(ids.includes('dispatch-backend') && ids.includes('mini-redis') && ids.includes('micro-gpt'));
  assert.equal(res.body.catalog[0].id, 'dispatch-backend', 'own-world entries lead');
});

test('propose designs a TS backend project natively', async () => {
  const project = await propose('Build a dispatch backend with SQLite, matching and HTTP routes');
  assert.equal(project.runtime, 'typescript');
  assert.equal(project.inspectorMode, 'api_db');
  assert.ok(project.milestones.length >= 4);
  assert.ok(project.workingFiles['src/domain.ts'], 'native domain scaffold present');
  assert.ok(project.workingFiles['docs/architecture.md']);
  assert.equal(project.currentMilestone, 0);
  assert.ok(project.chatSessionId, 'embedded companion session minted');
  assert.ok(project.mermaidDiagram.includes('graph'));
});

test('propose designs a Python protocol project natively', async () => {
  const project = await propose('Build a mini Redis in Python with RESP protocol and AOF persistence', { 'x-demo-user': 'build-py' });
  assert.equal(project.runtime, 'python');
  assert.equal(project.inspectorMode, 'protocol');
  assert.ok(project.workingFiles['protocol/resp.py']);
  assert.ok(project.milestones.length >= 5);
});

test('catalog start spins the ML archetype', async () => {
  const res = await request('/api/builds/projects/propose', { method: 'POST', headers: { 'x-demo-user': 'build-ml' }, body: { catalogId: 'micro-gpt' } });
  assert.equal(res.status, 201);
  assert.equal(res.body.project.runtime, 'python');
  assert.equal(res.body.project.inspectorMode, 'metrics');
  assert.equal(res.body.project.catalogId, 'micro-gpt');
});

test('VFS paths are sanitized on draft sync', async () => {
  const project = await propose('Build a dispatch backend with SQLite and HTTP routes', { 'x-demo-user': 'build-vfs' });
  const bad = await request(`/api/builds/projects/${project.id}`, {
    method: 'PATCH', headers: { 'x-demo-user': 'build-vfs' },
    body: { workingFiles: { '../evil.ts': 'x', 'src/ok.ts': 'y' } },
  });
  assert.equal(bad.status, 422);
  assert.equal(bad.body.code, 'VFS_PATH_UNSAFE');
  const ok = await request(`/api/builds/projects/${project.id}`, {
    method: 'PATCH', headers: { 'x-demo-user': 'build-vfs' },
    body: { workingFiles: { ...project.workingFiles, 'src/extra.ts': 'export const x = 1;\n' } },
  });
  assert.equal(ok.status, 200);
});

test('commit ritual: gating, SHA chain, lazy next expansion', async () => {
  const headers = { 'x-demo-user': 'build-committer' };
  const project = await propose('Build a dispatch backend with SQLite and HTTP routes', headers);

  const red = await request(`/api/builds/projects/${project.id}/commits`, {
    method: 'POST', headers,
    body: { message: 'feat: schema', milestoneIndex: 0, workingFiles: project.workingFiles, testSummary: { passed: 0, total: 2 } },
  });
  assert.equal(red.status, 422);
  assert.equal(red.body.code, 'CHECKS_NOT_GREEN');

  const done = await request(`/api/builds/projects/${project.id}/commits`, {
    method: 'POST', headers,
    body: {
      message: 'feat: state model + ADRs', milestoneIndex: 0, workingFiles: project.workingFiles,
      testSummary: { passed: 2, total: 2 },
      adrs: [{ decision: 'Matching strategy', choice: 'Nearest available' }],
      invariants: ['one order has at most one active assignment'],
    },
  });
  assert.equal(done.status, 201, done.raw);
  const commit = done.body.commit;
  assert.match(commit.sha, /^[0-9a-f]{7}$/);
  assert.equal(commit.parentSha, null);
  // Evidence is labeled client_run and bound to the committed snapshot —
  // the server never upgrades a browser claim to "verified".
  assert.equal(commit.testSummary.evidenceLevel, 'client_run');
  assert.match(commit.testSummary.contentHash, /^[0-9a-f]{64}$/);
  assert.equal(commit.testSummary.evidenceSource, 'browser');
  assert.equal(done.body.project.currentMilestone, 1);
  assert.equal(done.body.project.milestones[1].expanded, true, 'next milestone lazily expanded by commit');
  assert.ok(done.body.nextDetail?.files?.length, 'next milestone scaffold returned');

  const replay = await request(`/api/builds/projects/${project.id}/commits`, {
    method: 'POST', headers,
    body: { message: 'again', milestoneIndex: 0, workingFiles: project.workingFiles, testSummary: { passed: 1, total: 1 } },
  });
  assert.equal(replay.status, 409);

  // Second commit chains to the first SHA.
  const second = await request(`/api/builds/projects/${project.id}/commits`, {
    method: 'POST', headers,
    body: { message: 'feat: schema + seed', milestoneIndex: 1, workingFiles: done.body.project.workingFiles, testSummary: { passed: 2, total: 2 } },
  });
  assert.equal(second.status, 201, second.raw);
  assert.equal(second.body.commit.parentSha, commit.sha);

  const list = await request(`/api/builds/projects/${project.id}/commits`, { headers });
  assert.equal(list.body.commits.length, 2);
  const foreign = await request(`/api/builds/projects/${project.id}/commits`, { headers: { 'x-demo-user': 'build-thief' } });
  assert.equal(foreign.status, 404, 'projects are owner-scoped');
});

test('checkpoints: create/list/get/restore/delete are owner-scoped snapshots', async () => {
  const headers = { 'x-demo-user': 'build-checkpointer' };
  const project = await propose('Build a dispatch backend with SQLite and HTTP routes', headers);
  const baseFiles = project.workingFiles as Record<string, string>;
  const somePath = Object.keys(baseFiles)[0];
  const edited = { ...baseFiles, [somePath]: `${baseFiles[somePath]}\n// checkpoint-marker` };

  const created = await request(`/api/builds/projects/${project.id}/checkpoints`, {
    method: 'POST', headers,
    body: { label: 'before risky refactor', workingFiles: edited },
  });
  assert.equal(created.status, 201, created.raw);
  const cp = created.body.checkpoint;
  assert.equal(cp.label, 'before risky refactor');
  assert.equal(cp.filesSnapshot, undefined, 'create response is metadata only');
  assert.match(cp.contentHash, /^[0-9a-f]{64}$/);
  assert.equal(cp.fileCount, Object.keys(edited).length);

  const unsafe = await request(`/api/builds/projects/${project.id}/checkpoints`, {
    method: 'POST', headers, body: { workingFiles: { '../escape.ts': 'x' } },
  });
  assert.equal(unsafe.status, 422, 'VFS sanitization applies to checkpoints');

  const list = await request(`/api/builds/projects/${project.id}/checkpoints`, { headers });
  assert.equal(list.body.checkpoints.length, 1);
  assert.equal(list.body.checkpoints[0].filesSnapshot, undefined, 'list never embeds snapshots');

  const full = await request(`/api/builds/projects/${project.id}/checkpoints/${cp.id}`, { headers });
  assert.equal(full.body.checkpoint.filesSnapshot[somePath].includes('checkpoint-marker'), true);

  const foreign = await request(`/api/builds/projects/${project.id}/checkpoints/${cp.id}`, {
    headers: { 'x-demo-user': 'build-thief' },
  });
  assert.equal(foreign.status, 404, 'checkpoints are owner-scoped via the project');

  const restored = await request(`/api/builds/projects/${project.id}/checkpoints/${cp.id}/restore`, {
    method: 'POST', headers, body: {},
  });
  assert.equal(restored.status, 200, restored.raw);
  assert.equal(restored.body.project.workingFiles[somePath].includes('checkpoint-marker'), true);

  const removed = await request(`/api/builds/projects/${project.id}/checkpoints/${cp.id}`, { method: 'DELETE', headers });
  assert.equal(removed.status, 200);
  const gone = await request(`/api/builds/projects/${project.id}/checkpoints/${cp.id}`, { headers });
  assert.equal(gone.status, 404);
});

test('completing the final milestone raises a build_completed suggestion (Phase 6 trigger)', async () => {
  const headers = { 'x-demo-user': 'build-completer' };
  let project = await propose('Build a dispatch backend with SQLite and HTTP routes', headers);
  let guard = 0;
  while (project.status === 'active' && guard < 12) {
    guard += 1;
    const done = await request(`/api/builds/projects/${project.id}/commits`, {
      method: 'POST', headers,
      body: {
        message: `feat: milestone ${project.currentMilestone}`,
        milestoneIndex: project.currentMilestone,
        workingFiles: project.workingFiles,
        testSummary: { passed: 1, total: 1 },
      },
    });
    assert.equal(done.status, 201, done.raw);
    project = done.body.project;
    if (project.status === 'active') {
      const mid = await request('/api/agent/suggestions', { headers });
      assert.ok(
        !(mid.body.suggestions || []).some((s: any) => s.kind === 'build_completed'),
        'no completion suggestion before the final milestone',
      );
    }
  }
  assert.equal(project.status, 'completed', `project completed within guard (loops=${guard})`);
  const suggestions = await request('/api/agent/suggestions', { headers });
  const found = (suggestions.body.suggestions || []).find((s: any) => s.kind === 'build_completed');
  assert.ok(found, 'completion candidate persisted');
  assert.match(found.title, /complete/);
});

test('account export includes build projects, commits and checkpoints', async () => {
  const headers = { 'x-demo-user': 'build-exporter' };
  const project = await propose('Build a dispatch backend with SQLite and HTTP routes', headers);
  const cp = await request(`/api/builds/projects/${project.id}/checkpoints`, {
    method: 'POST', headers, body: { label: 'export-me', workingFiles: project.workingFiles },
  });
  assert.equal(cp.status, 201, cp.raw);
  const done = await request(`/api/builds/projects/${project.id}/commits`, {
    method: 'POST', headers,
    body: { message: 'feat: schema', milestoneIndex: 0, workingFiles: project.workingFiles, testSummary: { passed: 1, total: 1 } },
  });
  assert.equal(done.status, 201, done.raw);

  const exported = await request('/api/me/export', { headers });
  assert.equal(exported.status, 200, exported.raw.slice(0, 300));
  const craft = exported.body.craft;
  const mine = (craft.buildProjects || []).find((p: any) => p.id === project.id);
  assert.ok(mine, 'own project exported');
  assert.ok(Object.keys(mine.workingFiles || {}).length > 0, 'working files exported (the code itself)');
  assert.ok((craft.buildCommits || []).some((c: any) => c.projectId === project.id && c.sha === done.body.commit.sha), 'commit snapshot exported');
  assert.ok((craft.buildCheckpoints || []).some((c: any) => c.id === cp.body.checkpoint.id), 'checkpoint exported');
  assert.ok(!(craft.buildProjects || []).some((p: any) => p.ownerId === 'build-owner'), 'other owners excluded');
});

test('expand + regenerate produce adaptive variants', async () => {
  const headers = { 'x-demo-user': 'build-expand' };
  const project = await propose('Build a mini Redis in Python with RESP protocol', headers);
  const expanded = await request(`/api/builds/projects/${project.id}/milestones/1/expand`, {
    method: 'POST', headers, body: { adrs: [{ decision: 'Persistence', choice: 'AOF only' }] },
  });
  assert.equal(expanded.status, 200, expanded.raw);
  assert.ok(expanded.body.detail.files.some((f: any) => f.path === 'protocol/resp.py'));
  const regen = await request(`/api/builds/projects/${project.id}/milestones/1/regenerate`, { method: 'POST', headers, body: {} });
  assert.equal(regen.status, 200, regen.raw);
  assert.ok(regen.body.detail.files[0].content.includes('Regenerated variant'));
});

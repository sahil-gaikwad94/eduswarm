/**
 * EduSwarm 2.0 Part III tests: spaces + mission engine. HTTP-level on an
 * in-memory harness (MemoryStore + Memory repos + fake LLM), mirroring
 * sources.test.ts. Offline by construction — no network, no real model.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { createStore, type StoredUser } from './store.js';
import { getCatalog } from './curriculum.js';
import { questionById } from './questionBank.js';
import { DiscoveryService } from './discovery/service.js';
import { MemoryDiscoveryRepository } from './discovery/repository.js';
import { registerDiscoveryRoutes } from './discovery/routes.js';
import { SourcesService } from './sources/service.js';
import { MemorySourcesRepository } from './sources/repository.js';
import { MemorySourceStorage } from './sources/storage.js';
import { registerSourcesRoutes } from './sources/routes.js';
import { SpacesService } from './spaces/service.js';
import { MemorySpacesRepository } from './spaces/repository.js';
import { registerSpacesRoutes } from './spaces/routes.js';
import { canonicalHash, normalizeSpaceConfig } from './spaces/schemas.js';
import { SPACE_TEMPLATES, buildStarterMissionPlan, getTemplate, templateConfig } from './spaces/templates.js';
import { MissionsService } from './missions/service.js';
import { MemoryMissionsRepository } from './missions/repository.js';
import { registerMissionsRoutes } from './missions/routes.js';
import { makeJob as makeMissionJob } from './missions/jobs.js';
import { validatePlan, sanitizePlan, hasErrors } from './missions/validators.js';
import { diffPlans, planPayloadHash, type MissionPlan } from './missions/schemas.js';
import { assertMissionTransition, assertStepTransition, canStepTransition } from './missions/state-machine.js';

const GATE_TOPIC = getCatalog('gate-cs')[0].id;
const GATE_TOPIC_2 = getCatalog('gate-cs')[1].id;
const ALL_TOPICS = new Set(Object.values({ 'gate-cs': getCatalog('gate-cs'), 'web-dev': getCatalog('web-dev'), 'ai-ml': getCatalog('ai-ml') }).flat().map((t) => t.id));

type HarnessOpts = { llm?: any; llmConfigured?: () => boolean };

async function makeHarness(opts: HarnessOpts = {}) {
  const store: any = createStore();
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  const param = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? '' : v ?? '');
  const ensureUser = async (id: string): Promise<StoredUser> => {
    let user: StoredUser | null = await store.getUser(id);
    if (!user) {
      user = await store.upsertUser({
        id, name: `User ${id}`, skillLevel: 'beginner', dailyMinutes: 60,
        avatar: {}, goals: [], activeGoal: 'gate-cs',
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      });
    }
    return user as StoredUser;
  };
  const requireUser = async (req: any) => ensureUser(String(req.headers['x-demo-user'] || 'user-a'));

  const discoveryService = new DiscoveryService({
    store, repository: new MemoryDiscoveryRepository(), adapters: [], llm: null, llmConfigured: () => false,
  });
  registerDiscoveryRoutes(app, { store, requireUser, param, now: () => new Date().toISOString(), service: discoveryService });

  const sourcesRepo = new MemorySourcesRepository();
  const sourcesService = new SourcesService({
    store,
    repository: sourcesRepo,
    discoveryService: { repository: () => discoveryService.repository(), setAccountDataCascade: (fn: any) => discoveryService.setAccountDataCascade(fn) },
    storage: new MemorySourceStorage(),
    llm: null,
    llmConfigured: () => false,
  });
  registerSourcesRoutes(app, { store, requireUser, param, now: () => new Date().toISOString(), service: sourcesService });

  const spacesService = new SpacesService({
    store,
    repository: new MemorySpacesRepository(),
    sourcesService: { repository: () => sourcesService.init() },
    discoveryService: discoveryService as any,
    llm: opts.llm ?? null,
    llmConfigured: opts.llmConfigured || (() => false),
  });
  registerSpacesRoutes(app, { store, requireUser, param, now: () => new Date().toISOString(), service: spacesService });

  const missionsService = new MissionsService({
    store,
    repository: new MemoryMissionsRepository(),
    spacesService,
    sourcesService: { repository: () => sourcesService.init() },
    discoveryService: discoveryService as any,
    llm: opts.llm ?? null,
    llmConfigured: opts.llmConfigured || (() => false),
  });
  registerMissionsRoutes(app, { store, requireUser, param, now: () => new Date().toISOString(), service: missionsService });

  return { app, store, ensureUser, sourcesService, sourcesRepo, spacesService, missionsService, request: makeRequest(app) };
}

function makeRequest(app: any) {
  return function request(path: string, options: any = {}) {
    return new Promise<{ status: number; body: any; raw: string; headers: any }>((resolve, reject) => {
      const server = app.listen(0, () => {
        const address = server.address() as any;
        const headers: Record<string, string> = { ...(options.headers || {}) };
        let payload: Buffer | string | undefined;
        if (options.body !== undefined) { payload = JSON.stringify(options.body); headers['content-type'] = 'application/json'; }
        if (payload !== undefined && !headers['content-length']) headers['content-length'] = String(Buffer.byteLength(payload as string));
        const req = http.request(
          { hostname: '127.0.0.1', port: address.port, path, method: options.method || 'GET', headers },
          (res) => {
            const chunks: Buffer[] = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => {
              server.close();
              const raw = Buffer.concat(chunks).toString('utf8');
              let body: any = null;
              try { body = JSON.parse(raw); } catch { body = null; }
              resolve({ status: res.statusCode || 0, body, raw, headers: res.headers });
            });
          },
        );
        req.on('error', (e) => { server.close(); reject(e); });
        if (payload !== undefined) req.write(payload);
        req.end();
      });
    });
  };
}

function readFirstSse(app: any, path: string, headers: Record<string, string>): Promise<string> {
  return new Promise((resolve, reject) => {
    let buf = '';
    let settled = false;
    const finish = () => { if (!settled) { settled = true; resolve(buf); } };
    const server = app.listen(0, () => {
      const address = server.address() as any;
      const req = http.get({ hostname: '127.0.0.1', port: address.port, path, headers }, (res) => {
        res.on('data', (c) => {
          buf += c.toString();
          if (buf.includes('\n\n')) {
            req.destroy();
            server.close();
            finish();
          }
        });
        res.on('end', () => { server.close(); finish(); });
      });
      req.on('error', () => { server.close(); finish(); });
      setTimeout(() => { req.destroy(); server.close(); finish(); }, 3000).unref?.();
    });
    server.on('error', reject);
  });
}

const as = (user: string) => ({ 'x-demo-user': user, 'content-type': 'application/json' });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pollJob(h: any, path: string, headers: any, timeoutMs = 8000): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  let last: any = null;
  while (Date.now() < deadline) {
    const res = await h.request(path, { headers });
    last = res.body;
    if (res.status === 200 && ['completed', 'failed', 'cancelled'].includes(last?.status)) return last;
    await sleep(25);
  }
  return last;
}

function starterPlan(): MissionPlan {
  return buildStarterMissionPlan(getTemplate('tpl-gate-cs')!);
}

function mkStep(stepId: string, kind: string, prerequisites: string[], validation: any, extra: any = {}): any {
  return {
    stepId,
    kind,
    title: extra.title || `Step ${stepId}`,
    outcome: `Outcome for ${stepId} is clearly defined`,
    conceptIds: extra.conceptIds || [GATE_TOPIC],
    ...(extra.customConcepts ? { customConcepts: extra.customConcepts } : {}),
    prerequisites,
    sourceRefs: extra.sourceRefs || [],
    expectedOutputs: extra.expectedOutputs || { accepts: ['text'], minChars: extra.minChars ?? 10 },
    validation,
    effort: extra.effort || { minMinutes: 30, maxMinutes: 60, confidence: 0.7 },
    ...(extra.optional ? { optional: true } : {}),
    ...(extra.rationale ? { rationale: extra.rationale } : {}),
  };
}

function quizPlan(overrides: { finalKind?: string; finalValidation?: any } = {}): MissionPlan {
  return {
    outcome: 'Master the first GATE topic end to end',
    successCriteria: ['Pass the final assessment at 70% or above.'],
    steps: [
      mkStep('intro', 'learn', [], { type: 'manual_ack' }),
      mkStep('practice', 'retrieve', ['intro'], { type: 'quiz', params: { questionCount: 5, passPct: 70 } }),
      mkStep('final', overrides.finalKind || 'assess', ['practice'], overrides.finalValidation || { type: 'quiz', params: { questionCount: 5, passPct: 70 } }),
    ],
  };
}

async function seedSource(h: any, ownerId: string, title = 'Seeded source') {
  const repo = await h.sourcesService.init();
  const now = new Date().toISOString();
  return repo.createSource({
    id: randomUUID(), ownerId, kind: 'web', identityKey: `web:https://example.test/${randomUUID()}`,
    title, status: 'ready', warnings: [], metadata: {}, createdAt: now, updatedAt: now,
  });
}

async function seedArtifact(h: any, ownerId: string, sourceId?: string) {
  const repo = await h.sourcesService.init();
  return repo.saveArtifact({
    id: randomUUID(), ownerId, type: 'explain', status: 'ready', summary: 'seed',
    sourceRefs: [], ...(sourceId ? { sourceId } : {}), createdAt: new Date().toISOString(),
  } as any);
}

async function createTemplateSpace(h: any, user = 'user-a', templateId = 'tpl-gate-cs') {
  const res = await h.request('/api/spaces', { method: 'POST', headers: as(user), body: { templateId } });
  assert.equal(res.status, 201, res.raw);
  return res.body;
}

async function createTemplateMission(h: any, spaceId: string, user = 'user-a') {
  const res = await h.request('/api/missions', { method: 'POST', headers: as(user), body: { spaceId, templateId: 'tpl-gate-cs' } });
  assert.equal(res.status, 201, res.raw);
  return res.body; // {mission, planVersion}
}

async function approvePlan(h: any, missionId: string, planVersion: any, user = 'user-a') {
  const detail = await h.request(`/api/missions/${missionId}`, { headers: as(user) });
  assert.equal(detail.status, 200, detail.raw);
  const res = await h.request(`/api/missions/${missionId}/approve-plan`, {
    method: 'POST', headers: as(user),
    body: { planVersion: planVersion.version, payloadHash: planVersion.payloadHash, expectedVersion: detail.body.mission.version },
  });
  assert.equal(res.status, 200, res.raw);
  return res.body;
}

async function getMission(h: any, missionId: string, user = 'user-a') {
  const res = await h.request(`/api/missions/${missionId}`, { headers: as(user) });
  assert.equal(res.status, 200, res.raw);
  return res.body;
}

function stepOf(detail: any, stepId: string) {
  return detail.steps.find((s: any) => s.stepId === stepId);
}

async function passQuizStep(h: any, missionId: string, stepId: string, user = 'user-a') {
  // submit (quiz allows empty output) -> assess job -> attempt all-correct.
  const submit = await h.request(`/api/missions/${missionId}/steps/${stepId}/submit`, { method: 'POST', headers: as(user), body: { output: {} } });
  assert.equal(submit.status, 200, submit.raw);
  const assess = await h.request(`/api/missions/${missionId}/steps/${stepId}/assess`, { method: 'POST', headers: as(user), body: {} });
  assert.equal(assess.status, 202, assess.raw);
  const job = await pollJob(h, `/api/missions/jobs/${assess.body.jobId}`, as(user));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  const detail = await getMission(h, missionId, user);
  const step = stepOf(detail, stepId);
  assert.equal(step.state, 'awaiting_submission', JSON.stringify(step));
  const answers: Record<string, number> = {};
  for (const q of step.issuedQuestions) answers[q.id] = questionById(q.id)!.answer;
  const attempt = await h.request(`/api/missions/${missionId}/steps/${stepId}/attempt`, { method: 'POST', headers: as(user), body: { answers } });
  assert.equal(attempt.status, 200, attempt.raw);
  assert.equal(attempt.body.passed, true, attempt.raw);
  return attempt.body;
}

async function passManualStep(h: any, missionId: string, stepId: string, user = 'user-a', text = 'I studied this carefully and can explain the key ideas back in my own words now.') {
  const submit = await h.request(`/api/missions/${missionId}/steps/${stepId}/submit`, { method: 'POST', headers: as(user), body: { output: { text } } });
  assert.equal(submit.status, 200, submit.raw);
  const assess = await h.request(`/api/missions/${missionId}/steps/${stepId}/assess`, { method: 'POST', headers: as(user), body: {} });
  assert.equal(assess.status, 202, assess.raw);
  const job = await pollJob(h, `/api/missions/jobs/${assess.body.jobId}`, as(user));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  const detail = await getMission(h, missionId, user);
  assert.equal(stepOf(detail, stepId).state, 'passed', JSON.stringify(stepOf(detail, stepId)));
  return detail;
}

// ------------------------------------------------------------ templates/validators (unit)

test('templates: 3 deterministic templates, starter plans valid and ≤8 steps', () => {
  assert.deepEqual(SPACE_TEMPLATES.map((t) => t.templateId).sort(), ['tpl-ai-ml', 'tpl-algorithms-lab', 'tpl-fullstack', 'tpl-gate-cs']);
  for (const template of SPACE_TEMPLATES) {
    const cfg = templateConfig(template);
    const catalogModules = [...new Set(getCatalog(template.goal).map((t) => t.module))];
    assert.deepEqual(cfg.domains, catalogModules);
    const plan = buildStarterMissionPlan(template);
    assert.ok(plan.steps.length >= 3 && plan.steps.length <= 8, `${template.templateId} steps=${plan.steps.length}`);
    for (const step of plan.steps) for (const cid of step.conceptIds) assert.ok(getCatalog(template.goal).some((t) => t.id === cid), cid);
    const issues = validatePlan(plan, { knownTopicIds: ALL_TOPICS, ownedSourceIds: new Set(), weeklyMinutes: 300 });
    assert.equal(hasErrors(issues), false, JSON.stringify(issues));
    assert.equal(plan.steps[0].kind, 'assess');
    assert.ok(['assess', 'review'].includes(plan.steps[plan.steps.length - 1].kind));
    // deterministic: identical rebuild, identical hash
    assert.equal(planPayloadHash(plan), planPayloadHash(buildStarterMissionPlan(template)));
  }
});

test('validators: cycle, missing concept, foreign source, bad type, final step, implement+quiz, effort warning', () => {
  const ctx = { knownTopicIds: ALL_TOPICS, ownedSourceIds: new Set(['src-owned']), weeklyMinutes: 300 };
  const codes = (plan: any) => validatePlan(sanitizePlan(plan), ctx).map((i) => `${i.severity}:${i.code}`);

  const cyclic = quizPlan();
  (cyclic.steps[0] as any).prerequisites = ['final'];
  assert.ok(codes(cyclic).includes('error:CYCLE'), codes(cyclic).join(','));

  const missingConcept = quizPlan();
  (missingConcept.steps[0] as any).conceptIds = ['nope-not-a-topic'];
  assert.ok(codes(missingConcept).includes('error:UNKNOWN_CONCEPT'));

  const customOk = quizPlan();
  (customOk.steps[0] as any).conceptIds = ['my-custom-thing'];
  (customOk.steps[0] as any).customConcepts = [{ id: 'my-custom-thing', custom: true }];
  // Item 7d: LLM-invented customs are dropped by the sanitizer and error
  // in the validator; only ORIGINAL user-supplied ids survive.
  assert.ok(codes(customOk).includes('error:UNKNOWN_CONCEPT'), 'LLM-invented custom must not be auto-stamped');
  const userSupplied = validatePlan(
    sanitizePlan(customOk, { userCustomConceptIds: new Set(['my-custom-thing']) }),
    { ...ctx, userCustomConceptIds: new Set(['my-custom-thing']) },
  ).map((i: any) => `${i.severity}:${i.code}`);
  assert.ok(!userSupplied.includes('error:UNKNOWN_CONCEPT'), 'user-supplied custom is accepted');
  assert.ok(!userSupplied.includes('error:CUSTOM_CONCEPT_NOT_USER_SUPPLIED'));

  const foreign = quizPlan();
  (foreign.steps[1] as any).sourceRefs = ['src-other-user'];
  assert.ok(codes(foreign).includes('error:FOREIGN_SOURCE'));
  const owned = quizPlan();
  (owned.steps[1] as any).sourceRefs = ['src-owned'];
  assert.ok(!codes(owned).includes('error:FOREIGN_SOURCE'));

  const badType = quizPlan();
  (badType.steps[0] as any).validation = { type: 'vibes' };
  assert.ok(codes(badType).includes('error:BAD_VALIDATION_TYPE'));

  const badFinal = quizPlan({ finalKind: 'learn' });
  assert.ok(codes(badFinal).includes('error:FINAL_STEP_INVALID'));

  const badQCount = quizPlan();
  (badQCount.steps[1] as any).validation = { type: 'quiz', params: { questionCount: 99 } };
  assert.ok(codes(badQCount).includes('error:VALIDATION_PARAMS_INVALID'));

  const implQuiz = quizPlan();
  (implQuiz.steps[1] as any).kind = 'implement';
  assert.ok(codes(implQuiz).includes('error:PART_IV_VALIDATION'));
  const implArtifact = quizPlan();
  (implArtifact.steps[1] as any).kind = 'implement';
  (implArtifact.steps[1] as any).validation = { type: 'artifact_schema' };
  assert.ok(!codes(implArtifact).includes('error:PART_IV_VALIDATION'));
  assert.ok(codes(implArtifact).includes('warning:PART_IV_PENDING'));

  const huge = quizPlan();
  for (const s of huge.steps) (s as any).effort = { minMinutes: 900, maxMinutes: 2000, confidence: 0.5 };
  const hugeIssues = validatePlan(sanitizePlan(huge), { ...ctx, weeklyMinutes: 30 });
  assert.ok(hugeIssues.some((i) => i.code === 'EFFORT_TOTAL_EXCEEDS_CAP' && i.severity === 'warning'));

  const dupTitles = quizPlan();
  (dupTitles.steps[1] as any).title = (dupTitles.steps[0] as any).title;
  assert.ok(validatePlan(sanitizePlan(dupTitles), ctx).some((i) => i.code === 'DUPLICATE_TITLE' && i.severity === 'warning'));

  const depsMissing = quizPlan();
  (depsMissing.steps[1] as any).prerequisites = ['ghost-step'];
  assert.ok(codes(depsMissing).includes('error:MISSING_DEPENDENCY'));

  const selfDep = quizPlan();
  (selfDep.steps[1] as any).prerequisites = ['practice'];
  assert.ok(codes(selfDep).includes('error:SELF_DEPENDENCY'));
});

test('state machine: legal/illegal transition tables', () => {
  assertMissionTransition('draft', 'awaiting_approval');
  assertMissionTransition('awaiting_approval', 'ready');
  assertMissionTransition('ready', 'active');
  assertMissionTransition('active', 'paused');
  assertMissionTransition('paused', 'active');
  assertMissionTransition('active', 'evaluating');
  assertMissionTransition('evaluating', 'completed');
  assert.throws(() => assertMissionTransition('completed', 'active'));
  assert.throws(() => assertMissionTransition('draft', 'active'));
  assert.throws(() => assertMissionTransition('cancelled', 'active'));
  assertStepTransition('locked', 'ready');
  assertStepTransition('ready', 'in_progress');
  assertStepTransition('in_progress', 'awaiting_submission');
  assertStepTransition('awaiting_submission', 'passed');
  assert.ok(canStepTransition('submitted', 'passed'));
  assert.throws(() => assertStepTransition('passed', 'in_progress'));
  assert.throws(() => assertStepTransition('locked', 'passed'));
});

test('diffPlans: added/removed/reordered/changed by stepId', () => {
  const a = starterPlan();
  const b: MissionPlan = {
    ...a,
    steps: a.steps.filter((s) => s.stepId !== 'teach-back').map((s) => s.stepId === 'final-assess'
      ? { ...s, prerequisites: s.prerequisites.filter((p) => p !== 'teach-back'), title: 'Final mock exam' }
      : s),
  };
  const diff = diffPlans(a, b);
  assert.deepEqual(diff.added, []);
  assert.deepEqual(diff.removed, ['teach-back']);
  assert.equal(diff.changed.length, 1);
  assert.equal(diff.changed[0].stepId, 'final-assess');
  assert.ok(diff.changed[0].fields.includes('title') && diff.changed[0].fields.includes('prerequisites'));
});

// ------------------------------------------------------------ spaces HTTP

test('spaces: template create, draftHash tamper → 400, version conflict, archive/restore', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  assert.equal(space.status, 'active');
  assert.equal(space.version, 1);
  assert.equal(space.templateId, 'tpl-gate-cs');

  const manual = { title: 'Manual Space', goal: 'Learn operating systems deeply this year', domains: ['Operating Systems'], level: 'beginner', weeklyMinutes: 240 };
  const tampered = await h.request('/api/spaces', { method: 'POST', headers: as('user-a'), body: { config: manual, draftHash: 'f'.repeat(64) } });
  assert.equal(tampered.status, 400);
  assert.equal(tampered.body.code, 'DRAFT_HASH_MISMATCH');

  const normalized = normalizeSpaceConfig(manual);
  assert.ok('config' in normalized);
  const good = await h.request('/api/spaces', { method: 'POST', headers: as('user-a'), body: { config: manual, draftHash: canonicalHash((normalized as any).config) } });
  assert.equal(good.status, 201, good.raw);

  const conflict = await h.request(`/api/spaces/${space.id}`, {
    method: 'PATCH', headers: as('user-a'), body: { title: 'Renamed Space', expectedVersion: 99 },
  });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.code, 'VERSION_CONFLICT');
  assert.equal(conflict.body.currentVersion, 1);

  const noVersion = await h.request(`/api/spaces/${space.id}`, { method: 'PATCH', headers: as('user-a'), body: { title: 'Renamed Space' } });
  assert.equal(noVersion.status, 400);
  assert.equal(noVersion.body.code, 'EXPECTED_VERSION_REQUIRED');

  const patched = await h.request(`/api/spaces/${space.id}`, {
    method: 'PATCH', headers: as('user-a'), body: { title: 'Renamed Space', expectedVersion: 1 },
  });
  assert.equal(patched.status, 200, patched.raw);
  assert.equal(patched.body.version, 2);
  assert.equal(patched.body.title, 'Renamed Space');

  const archived = await h.request(`/api/spaces/${space.id}/archive`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(archived.status, 200, archived.raw);
  assert.equal(archived.body.status, 'archived');
  const patchArchived = await h.request(`/api/spaces/${space.id}`, {
    method: 'PATCH', headers: as('user-a'), body: { title: 'Nope Space', expectedVersion: archived.body.version },
  });
  assert.equal(patchArchived.status, 409);
  assert.equal(patchArchived.body.code, 'SPACE_ARCHIVED');
  const restored = await h.request(`/api/spaces/${space.id}/restore`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(restored.status, 200, restored.raw);
  assert.equal(restored.body.status, 'active');
});

test('spaces: design job without LLM falls back to deterministic template match + hash binds', async () => {
  const h = await makeHarness();
  const design = await h.request('/api/spaces/design', {
    method: 'POST', headers: as('user-a'),
    body: { goalText: 'I want to become a full-stack react and node developer' },
  });
  assert.equal(design.status, 202, design.raw);
  const job = await pollJob(h, `/api/spaces/jobs/${design.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  assert.equal(job.result.source, 'template_fallback');
  assert.equal(job.result.templateId, 'tpl-fullstack');
  assert.equal(job.result.draftHash, canonicalHash(job.result.draftConfig));

  const tamper = await h.request('/api/spaces', {
    method: 'POST', headers: as('user-a'),
    body: { config: { ...job.result.draftConfig, title: 'Tampered Title' }, draftHash: job.result.draftHash },
  });
  assert.equal(tamper.status, 400);
  assert.equal(tamper.body.code, 'DRAFT_HASH_MISMATCH');

  const created = await h.request('/api/spaces', {
    method: 'POST', headers: as('user-a'),
    body: { config: job.result.draftConfig, draftHash: job.result.draftHash },
  });
  assert.equal(created.status, 201, created.raw);
  assert.equal(created.body.templateId, 'tpl-fullstack');
});

test('spaces: design job with fake LLM uses model config (source=llm)', async () => {
  const llm = async () => ({
    text: JSON.stringify({
      title: 'OS Depth', goal: 'Master operating systems for interviews and GATE',
      domains: ['Operating Systems'], level: 'intermediate', weeklyMinutes: 420, templateId: 'tpl-gate-cs',
    }),
  });
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const design = await h.request('/api/spaces/design', {
    method: 'POST', headers: as('user-a'), body: { goalText: 'operating systems depth please' },
  });
  assert.equal(design.status, 202, design.raw);
  const job = await pollJob(h, `/api/spaces/jobs/${design.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  assert.equal(job.result.source, 'llm');
  assert.equal(job.result.draftConfig.title, 'OS Depth');
  assert.equal(job.result.draftConfig.weeklyMinutes, 420);
});

test('spaces: members add/remove, owner-remove rejected, removed member loses access', async () => {
  const h = await makeHarness();
  await h.ensureUser('user-b');
  const space = await createTemplateSpace(h);

  const add = await h.request(`/api/spaces/${space.id}/members`, {
    method: 'POST', headers: as('user-a'), body: { userId: 'user-b', role: 'editor' },
  });
  assert.equal(add.status, 201, add.raw);
  assert.equal(add.body.role, 'editor');

  const asMember = await h.request(`/api/spaces/${space.id}`, { headers: as('user-b') });
  assert.equal(asMember.status, 200);
  assert.equal(asMember.body.role, 'editor');

  const removeOwner = await h.request(`/api/spaces/${space.id}/members/user-a`, { method: 'DELETE', headers: as('user-a'), body: { confirm: true } });
  assert.equal(removeOwner.status, 400);
  assert.equal(removeOwner.body.code, 'CANNOT_REMOVE_OWNER');

  const ghost = await h.request(`/api/spaces/${space.id}/members`, {
    method: 'POST', headers: as('user-a'), body: { userId: 'user-ghost', role: 'viewer' },
  });
  assert.equal(ghost.status, 404);
  assert.equal(ghost.body.code, 'USER_NOT_FOUND');

  const removed = await h.request(`/api/spaces/${space.id}/members/user-b`, { method: 'DELETE', headers: as('user-a') });
  assert.equal(removed.status, 200, removed.raw);
  const after = await h.request(`/api/spaces/${space.id}`, { headers: as('user-b') });
  assert.equal(after.status, 404);
});

// ------------------------------------------------------------ plan jobs

test('missions: plan job happy path, hash-bound approval, locked/ready materialization, idempotent replay', async () => {
  const llm = async () => ({ text: JSON.stringify(starterPlan()) });
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);

  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Begin GATE CS with a structured starter mission' },
  });
  assert.equal(planned.status, 202, planned.raw);
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  assert.equal(job.result.needsRevision, false);

  const detail = await getMission(h, planned.body.missionId);
  assert.equal(detail.mission.status, 'draft');
  assert.equal(detail.planVersion.status, 'draft');
  assert.equal(stepOf(detail, 'diagnose'), undefined, 'no steps before approval');

  const tamper = await h.request(`/api/missions/${planned.body.missionId}/approve-plan`, {
    method: 'POST', headers: as('user-a'),
    body: { planVersion: 1, payloadHash: 'a'.repeat(64), expectedVersion: detail.mission.version },
  });
  assert.equal(tamper.status, 409);
  assert.equal(tamper.body.code, 'PAYLOAD_CHANGED');

  const approved = await approvePlan(h, planned.body.missionId, detail.planVersion);
  assert.equal(approved.mission.status, 'ready');
  assert.equal(approved.planVersion.approval.by, 'user-a');

  const after = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(after, 'diagnose').state, 'ready');
  assert.equal(stepOf(after, 'learn-first').state, 'locked');
  assert.equal(stepOf(after, 'final-assess').state, 'locked');
  assert.equal(after.steps.length, 7);

  // Replay with the now-current version: deduplicated, no duplicate steps/events.
  const replay = await h.request(`/api/missions/${planned.body.missionId}/approve-plan`, {
    method: 'POST', headers: as('user-a'),
    body: { planVersion: 1, payloadHash: detail.planVersion.payloadHash, expectedVersion: after.mission.version },
  });
  assert.equal(replay.status, 200, replay.raw);
  assert.equal(replay.body.deduplicated, true);
  const final = await getMission(h, planned.body.missionId);
  assert.equal(final.steps.length, 7);
  const events = await h.request(`/api/missions/${planned.body.missionId}/events?limit=200`, { headers: as('user-a') });
  assert.equal(events.body.items.filter((e: any) => e.type === 'plan_approved').length, 1);
});

test('missions: LLM bad→good repaired into draft; bad→bad stored needs_revision, never materialized', async () => {
  const bad = starterPlan();
  (bad.steps[0] as any).prerequisites = ['final-assess']; // cycle
  let calls = 0;
  const llmRepair = async () => {
    calls += 1;
    return { text: JSON.stringify(calls === 1 ? bad : starterPlan()) };
  };
  const h = await makeHarness({ llm: llmRepair, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Begin GATE CS with a structured starter mission' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  assert.equal(job.result.needsRevision, false);
  assert.equal(calls, 2, 'one repair retry');
  const detail = await getMission(h, planned.body.missionId);
  assert.equal(detail.planVersion.status, 'draft');

  let calls2 = 0;
  const llmBad = async () => { calls2 += 1; return { text: JSON.stringify(bad) }; };
  const h2 = await makeHarness({ llm: llmBad, llmConfigured: () => true });
  const space2 = await createTemplateSpace(h2);
  const planned2 = await h2.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space2.id, outcome: 'Begin GATE CS with a structured starter mission' },
  });
  const job2 = await pollJob(h2, `/api/missions/jobs/${planned2.body.jobId}`, as('user-a'));
  assert.equal(job2.status, 'completed', JSON.stringify(job2));
  assert.equal(job2.result.needsRevision, true);
  assert.equal(calls2, 2);
  const detail2 = await getMission(h2, planned2.body.missionId);
  assert.equal(detail2.planVersion.status, 'needs_revision');
  assert.ok(detail2.planVersion.issues.some((i: any) => i.code === 'CYCLE'));
  assert.equal(detail2.steps.length, 0, 'no steps materialized from an invalid plan');
  const approve = await h2.request(`/api/missions/${planned2.body.missionId}/approve-plan`, {
    method: 'POST', headers: as('user-a'),
    body: { planVersion: 1, payloadHash: detail2.planVersion.payloadHash, expectedVersion: detail2.mission.version },
  });
  assert.equal(approve.status, 409);
  assert.equal(approve.body.code, 'PLAN_NOT_APPROVABLE');
});

test('missions: no LLM + no template → honest model_unavailable needs_revision draft', async () => {
  const h = await makeHarness();
  const manual = await h.request('/api/spaces', {
    method: 'POST', headers: as('user-a'),
    body: { config: { title: 'Manual Space', goal: 'Learn operating systems deeply this year', domains: ['Operating Systems'], level: 'beginner', weeklyMinutes: 240 } },
  });
  assert.equal(manual.status, 201, manual.raw);
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: manual.body.id, outcome: 'Get strong at operating systems scheduling' },
  });
  assert.equal(planned.status, 202, planned.raw);
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  assert.equal(job.result.needsRevision, true);
  const detail = await getMission(h, planned.body.missionId);
  assert.equal(detail.planVersion.status, 'needs_revision');
  assert.equal(detail.planVersion.issues[0].code, 'MODEL_UNAVAILABLE');
});

test('missions: no LLM + template space → deterministic fallback plan draft', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Begin GATE CS with a structured starter mission' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  assert.equal(job.result.needsRevision, false);
  assert.equal(job.result.source, 'fallback');
});

// ------------------------------------------------------------ step execution

test('missions: template mission lifecycle — quiz diagnose (fail→resubmit→pass), unlock chain, pause/resume', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const { mission, planVersion } = await createTemplateMission(h, space.id);
  assert.equal(mission.status, 'awaiting_approval');
  await approvePlan(h, mission.id, planVersion);
  let detail = await getMission(h, mission.id);
  assert.equal(stepOf(detail, 'diagnose').state, 'ready');

  // Locked step cannot be submitted/started.
  const lockedSubmit = await h.request(`/api/missions/${mission.id}/steps/learn-first/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { text: 'x'.repeat(60) } },
  });
  assert.equal(lockedSubmit.status, 409);
  assert.equal(lockedSubmit.body.code, 'STEP_LOCKED');

  // Start + submit + assess issues questions without answers.
  const started = await h.request(`/api/missions/${mission.id}/steps/diagnose/start`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(started.status, 200, started.raw);
  const submitted = await h.request(`/api/missions/${mission.id}/steps/diagnose/submit`, { method: 'POST', headers: as('user-a'), body: { output: {} } });
  assert.equal(submitted.status, 200, submitted.raw);
  const assess = await h.request(`/api/missions/${mission.id}/steps/diagnose/assess`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(assess.status, 202, assess.raw);
  const job = await pollJob(h, `/api/missions/jobs/${assess.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  assert.equal(job.result.outcome, 'awaiting_submission');
  assert.ok(!JSON.stringify(job.result).includes('"answer"'), 'job output carries no answers');

  detail = await getMission(h, mission.id);
  const diag = stepOf(detail, 'diagnose');
  assert.equal(diag.state, 'awaiting_submission');
  assert.ok(diag.issuedQuestions.length >= 3);
  for (const q of diag.issuedQuestions) {
    assert.equal(q.answer, undefined);
    assert.equal(q.explanation, undefined);
  }

  // All-wrong attempt → needs_revision; resubmit → re-assess → all-correct → passed + unlock.
  const wrong: Record<string, number> = {};
  for (const q of diag.issuedQuestions) wrong[q.id] = (questionById(q.id)!.answer + 1) % 4;
  const failAttempt = await h.request(`/api/missions/${mission.id}/steps/diagnose/attempt`, { method: 'POST', headers: as('user-a'), body: { answers: wrong } });
  assert.equal(failAttempt.status, 200, failAttempt.raw);
  assert.equal(failAttempt.body.passed, false);
  detail = await getMission(h, mission.id);
  assert.equal(stepOf(detail, 'diagnose').state, 'needs_revision');
  // Item 7c: an attempted quiz-diagnose informs but does not gate — the
  // LEARN dependent unlocks on the attempt (old lock assertion removed).
  assert.equal(stepOf(detail, 'learn-first').state, 'ready', 'attempted diagnose unlocks LEARN dependents');

  await passQuizStep(h, mission.id, 'diagnose');
  detail = await getMission(h, mission.id);
  assert.equal(stepOf(detail, 'diagnose').state, 'passed');
  assert.equal(stepOf(detail, 'learn-first').state, 'ready', 'dependent unlocked after pass');

  // Pause blocks submission; resume restores.
  const paused = await h.request(`/api/missions/${mission.id}/pause`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(paused.status, 200, paused.raw);
  const whilePaused = await h.request(`/api/missions/${mission.id}/steps/learn-first/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { text: 'y'.repeat(60) } },
  });
  assert.equal(whilePaused.status, 409);
  const resumed = await h.request(`/api/missions/${mission.id}/resume`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(resumed.status, 200, resumed.raw);
});

test('missions: manual_ack passes labelled unverified; short text rejected by output contract', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const { mission, planVersion } = await createTemplateMission(h, space.id);
  await approvePlan(h, mission.id, planVersion);
  await passQuizStep(h, mission.id, 'diagnose');

  const short = await h.request(`/api/missions/${mission.id}/steps/learn-first/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { text: 'too short' } },
  });
  assert.equal(short.status, 400);
  assert.equal(short.body.code, 'OUTPUT_TOO_SHORT');

  const detail = await passManualStep(h, mission.id, 'learn-first');
  const step = stepOf(detail, 'learn-first');
  assert.equal(step.assessment.kind, 'manual_ack');
  assert.equal(step.assessment.details.label, 'unverified');
});

test('missions: artifact_schema minChars from validation params gates assess (submit ok, assess fails)', async () => {
  const plan = quizPlan();
  plan.steps[0] = mkStep('intro', 'learn', [], { type: 'artifact_schema', params: { minChars: 50 } }, { minChars: 0 });
  const llm = async () => ({ text: JSON.stringify(plan) });
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);

  const shortSubmit = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { text: 'short evidence' } },
  });
  assert.equal(shortSubmit.status, 200, shortSubmit.raw);
  const assess1 = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/assess`, { method: 'POST', headers: as('user-a'), body: {} });
  const job1 = await pollJob(h, `/api/missions/jobs/${assess1.body.jobId}`, as('user-a'));
  assert.equal(job1.result.outcome, 'needs_revision');
  let detail = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail, 'intro').state, 'needs_revision');

  const longSubmit = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { text: 'a'.repeat(80) } },
  });
  assert.equal(longSubmit.status, 200, longSubmit.raw);
  const assess2 = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/assess`, { method: 'POST', headers: as('user-a'), body: {} });
  const job2 = await pollJob(h, `/api/missions/jobs/${assess2.body.jobId}`, as('user-a'));
  assert.equal(job2.result.outcome, 'passed');
  detail = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail, 'intro').state, 'passed');
  assert.equal(stepOf(detail, 'intro').assessment.kind, 'deterministic');
});

test('missions: teach-back on final assess is advisory-only until owner confirms; evidence levels', async () => {
  const plan = quizPlan({ finalValidation: { type: 'teach_back', params: { rubricThreshold: 70 } } });
  plan.steps[1] = mkStep('practice', 'learn', ['intro'], { type: 'manual_ack' });
  plan.steps[2] = mkStep('final', 'assess', ['practice'], { type: 'teach_back', params: { rubricThreshold: 70 } }, { minChars: 100 });
  const llm = async (messages: any[]) => {
    const text = messages.map((m: any) => m.content).join('\n');
    if (text.includes('rubric judge')) return { text: JSON.stringify({ score: 88, feedback: 'Clear and accurate explanation.' }) };
    return { text: JSON.stringify(plan) };
  };
  const h = await makeHarness({ llm, llmConfigured: () => true });
  await h.ensureUser('user-b');
  const space = await createTemplateSpace(h);
  await h.request(`/api/spaces/${space.id}/members`, { method: 'POST', headers: as('user-a'), body: { userId: 'user-b', role: 'editor' } });

  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);
  const missionId = planned.body.missionId;

  await passManualStep(h, missionId, 'intro');
  await passManualStep(h, missionId, 'practice');
  const submit = await h.request(`/api/missions/${missionId}/steps/final/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { text: 't'.repeat(150) } },
  });
  assert.equal(submit.status, 200, submit.raw);
  const assess = await h.request(`/api/missions/${missionId}/steps/final/assess`, { method: 'POST', headers: as('user-a'), body: {} });
  const assessJob = await pollJob(h, `/api/missions/jobs/${assess.body.jobId}`, as('user-a'));
  assert.equal(assessJob.result.outcome, 'passed_advisory', JSON.stringify(assessJob));
  let detail = await getMission(h, missionId);
  assert.equal(stepOf(detail, 'final').state, 'submitted', 'advisory pass does not complete a final assess');
  assert.equal(stepOf(detail, 'final').assessment.advisoryPassed, true);

  // Editor cannot confirm; owner can.
  const editorConfirm = await h.request(`/api/missions/${missionId}/steps/final/confirm`, {
    method: 'POST', headers: as('user-b'), body: { confirm: true },
  });
  assert.equal(editorConfirm.status, 403);
  const ownerConfirm = await h.request(`/api/missions/${missionId}/steps/final/confirm`, {
    method: 'POST', headers: as('user-a'), body: { confirm: true },
  });
  assert.equal(ownerConfirm.status, 200, ownerConfirm.raw);

  const review = await h.request(`/api/missions/${missionId}/complete-review`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(review.status, 202, review.raw);
  const reviewJob = await pollJob(h, `/api/missions/jobs/${review.body.jobId}`, as('user-a'));
  assert.equal(reviewJob.result.outcome, 'completed', JSON.stringify(reviewJob));
  assert.equal(reviewJob.result.evidenceLevel, 'self_acknowledged');
  detail = await getMission(h, missionId);
  assert.equal(detail.mission.status, 'completed');
  assert.equal(stepOf(detail, 'final').assessment.kind, 'owner_confirmed');

  const pauseDone = await h.request(`/api/missions/${missionId}/pause`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(pauseDone.status, 409);
  assert.equal(pauseDone.body.code, 'INVALID_TRANSITION');
});

test('missions: completion — skipped required → gaps; optional skip ok; mixed evidence', async () => {
  const h = await makeHarness({
    llm: async (messages: any[]) => {
      const text = messages.map((m: any) => m.content).join('\n');
      if (text.includes('rubric judge')) return { text: JSON.stringify({ score: 95, feedback: 'Excellent.' }) };
      return { text: 'unused' };
    },
    llmConfigured: () => true,
  });
  const space = await createTemplateSpace(h);
  const { mission, planVersion } = await createTemplateMission(h, space.id);
  await approvePlan(h, mission.id, planVersion);

  // Walk the starter plan: diagnose+learns+retrieve, skip optional teach-back, final quiz.
  await passQuizStep(h, mission.id, 'diagnose');
  await passManualStep(h, mission.id, 'learn-first');

  // Complete-review now: required gaps remain, mission returns to active.
  const early = await h.request(`/api/missions/${mission.id}/complete-review`, { method: 'POST', headers: as('user-a'), body: {} });
  const earlyJob = await pollJob(h, `/api/missions/jobs/${early.body.jobId}`, as('user-a'));
  assert.equal(earlyJob.result.outcome, 'needs_revision');
  assert.ok(earlyJob.result.gaps.some((g: any) => g.stepId === 'learn-second'));
  let detail = await getMission(h, mission.id);
  assert.equal(detail.mission.status, 'active');

  await passManualStep(h, mission.id, 'learn-second');
  // Skip the optional teach-back (locked until learn-third passes; skip allowed later).
  await passQuizStep(h, mission.id, 'retrieve-first');
  await passManualStep(h, mission.id, 'learn-third');
  const skippedOk = await h.request(`/api/missions/${mission.id}/steps/teach-back/skip`, {
    method: 'POST', headers: as('user-a'), body: { reason: 'skipping the optional teach-back today' },
  });
  assert.equal(skippedOk.status, 200, skippedOk.raw);
  assert.equal(skippedOk.body.state, 'skipped_with_reason');
  await passQuizStep(h, mission.id, 'final-assess');

  const review = await h.request(`/api/missions/${mission.id}/complete-review`, { method: 'POST', headers: as('user-a'), body: {} });
  const reviewJob = await pollJob(h, `/api/missions/jobs/${review.body.jobId}`, as('user-a'));
  assert.equal(reviewJob.result.outcome, 'completed', JSON.stringify(reviewJob));
  assert.equal(reviewJob.result.evidenceLevel, 'mixed', 'deterministic quizzes + manual_ack learns');
  detail = await getMission(h, mission.id);
  assert.equal(detail.mission.status, 'completed');
  assert.equal(detail.progress.requiredPassed, detail.progress.requiredTotal);
});

test('missions: skipped required step shows up as a completion gap', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const { mission, planVersion } = await createTemplateMission(h, space.id);
  await approvePlan(h, mission.id, planVersion);
  await passQuizStep(h, mission.id, 'diagnose');
  const skipped = await h.request(`/api/missions/${mission.id}/steps/learn-first/skip`, {
    method: 'POST', headers: as('user-a'), body: { reason: 'already know this material well' },
  });
  assert.equal(skipped.status, 200, skipped.raw);
  const review = await h.request(`/api/missions/${mission.id}/complete-review`, { method: 'POST', headers: as('user-a'), body: {} });
  const job = await pollJob(h, `/api/missions/jobs/${review.body.jobId}`, as('user-a'));
  assert.equal(job.result.outcome, 'needs_revision');
  assert.ok(job.result.gaps.some((g: any) => g.stepId === 'learn-first' && g.reason === 'skipped_required'));
  const detail = await getMission(h, mission.id);
  // Required skip must NOT unlock dependents (engine refuses to pretend progress).
  assert.equal(stepOf(detail, 'learn-second').state, 'locked');
});

// ------------------------------------------------------------ adaptation

test('missions: adaptation diff + approve swaps version, completed step retained, removed pending cancelled', async () => {
  const adapted = starterPlan();
  adapted.steps = adapted.steps
    .filter((s) => s.stepId !== 'teach-back')
    .map((s) => s.stepId === 'final-assess'
      ? { ...s, prerequisites: ['retrieve-first', 'learn-third', 'extra-review'] }
      : s);
  const extraStep = mkStep('extra-review', 'learn', ['learn-third'], { type: 'manual_ack' });
  const finalIdx = adapted.steps.findIndex((s) => s.stepId === 'final-assess');
  adapted.steps.splice(finalIdx, 0, extraStep as any);
  adapted.outcome = 'Starter mission (adapted): begin GATE CSE with a review checkpoint';

  const llm = async (messages: any[]) => {
    const text = messages.map((m: any) => m.content).join('\n');
    if (text.includes('revise learning-mission')) return { text: JSON.stringify(adapted) };
    return { text: JSON.stringify(starterPlan()) };
  };
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const { mission, planVersion } = await createTemplateMission(h, space.id);
  await approvePlan(h, mission.id, planVersion);
  await passQuizStep(h, mission.id, 'diagnose');

  const adapt = await h.request(`/api/missions/${mission.id}/adapt`, {
    method: 'POST', headers: as('user-a'), body: { reason: 'teach-back felt redundant; add a review instead' },
  });
  assert.equal(adapt.status, 202, adapt.raw);
  const job = await pollJob(h, `/api/missions/jobs/${adapt.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  assert.equal(job.result.needsRevision, false);
  assert.deepEqual(job.result.diff.added, ['extra-review']);
  assert.deepEqual(job.result.diff.removed, ['teach-back']);

  let detail = await getMission(h, mission.id);
  assert.equal(detail.pendingPlanVersion.version, 2);
  const tamper = await h.request(`/api/missions/${mission.id}/approve-adaptation`, {
    method: 'POST', headers: as('user-a'),
    body: { payloadHash: 'b'.repeat(64), expectedVersion: detail.mission.version },
  });
  assert.equal(tamper.status, 409);
  assert.equal(tamper.body.code, 'PAYLOAD_CHANGED');

  const approved = await h.request(`/api/missions/${mission.id}/approve-adaptation`, {
    method: 'POST', headers: as('user-a'),
    body: { payloadHash: detail.pendingPlanVersion.payloadHash, expectedVersion: detail.mission.version },
  });
  assert.equal(approved.status, 200, approved.raw);
  assert.equal(approved.body.mission.currentPlanVersion, 2);

  detail = await getMission(h, mission.id);
  const diagnose = stepOf(detail, 'diagnose');
  assert.equal(diagnose.state, 'passed');
  assert.equal(diagnose.planVersion, 1, 'completed step keeps the version it completed under');
  assert.equal(stepOf(detail, 'teach-back'), undefined, 'removed pending step leaves the active list');
  assert.ok(stepOf(detail, 'extra-review'), 'new step materialized');
  const events = await h.request(`/api/missions/${mission.id}/events?limit=200`, { headers: as('user-a') });
  assert.ok(events.body.items.some((e: any) => e.type === 'step_cancelled' && e.stepId === 'teach-back'));
  assert.ok(events.body.items.some((e: any) => e.type === 'adaptation_approved'));
});

// ------------------------------------------------------------ concurrency/authz

test('missions: expectedVersion conflict 409 carries currentVersion; concurrent submit same key dedupes', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const { mission, planVersion } = await createTemplateMission(h, space.id);

  const stale = await h.request(`/api/missions/${mission.id}/approve-plan`, {
    method: 'POST', headers: as('user-a'),
    body: { planVersion: 1, payloadHash: planVersion.payloadHash, expectedVersion: 42 },
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.code, 'VERSION_CONFLICT');
  assert.equal(stale.body.currentVersion, 1);

  await approvePlan(h, mission.id, planVersion);
  const [a, b] = await Promise.all([
    h.request(`/api/missions/${mission.id}/steps/diagnose/submit`, {
      method: 'POST', headers: { ...as('user-a'), 'idempotency-key': 'submit-key-1' }, body: { output: {} },
    }),
    h.request(`/api/missions/${mission.id}/steps/diagnose/submit`, {
      method: 'POST', headers: { ...as('user-a'), 'idempotency-key': 'submit-key-1' }, body: { output: {} },
    }),
  ]);
  assert.equal(a.status, 200, a.raw);
  assert.equal(b.status, 200, b.raw);
  assert.ok(a.body.deduplicated === true || b.body.deduplicated === true, 'one of the concurrent submits deduped');
  const events = await h.request(`/api/missions/${mission.id}/events?limit=200`, { headers: as('user-a') });
  const submitted = events.body.items.filter((e: any) => e.type === 'step_submitted' && e.stepId === 'diagnose');
  assert.equal(submitted.length, 1, 'exactly one submit event/output recorded');
});

test('authz: viewer read-only, editor cannot approve/cancel/complete, foreign user 404 everywhere', async () => {
  const h = await makeHarness();
  await h.ensureUser('user-b');
  await h.ensureUser('user-c');
  const space = await createTemplateSpace(h);
  await h.request(`/api/spaces/${space.id}/members`, { method: 'POST', headers: as('user-a'), body: { userId: 'user-b', role: 'editor' } });
  await h.request(`/api/spaces/${space.id}/members`, { method: 'POST', headers: as('user-a'), body: { userId: 'user-c', role: 'viewer' } });
  const { mission, planVersion } = await createTemplateMission(h, space.id);

  // Viewer: read ok, every mutation 403.
  assert.equal((await h.request(`/api/missions/${mission.id}`, { headers: as('user-c') })).status, 200);
  for (const [path, body] of [
    [`/api/missions/${mission.id}/pause`, {}],
    [`/api/missions/${mission.id}/steps/diagnose/start`, {}],
    [`/api/missions/${mission.id}/approve-plan`, { planVersion: 1, payloadHash: planVersion.payloadHash, expectedVersion: 1 }],
  ] as const) {
    const res = await h.request(path, { method: 'POST', headers: as('user-c'), body });
    assert.equal(res.status, 403, `${path} -> ${res.raw}`);
  }

  // Editor: cannot approve/cancel/complete-review/delete.
  const editorApprove = await h.request(`/api/missions/${mission.id}/approve-plan`, {
    method: 'POST', headers: as('user-b'),
    body: { planVersion: 1, payloadHash: planVersion.payloadHash, expectedVersion: 1 },
  });
  assert.equal(editorApprove.status, 403);
  const editorCancel = await h.request(`/api/missions/${mission.id}/cancel`, { method: 'POST', headers: as('user-b'), body: {} });
  assert.equal(editorCancel.status, 403);
  const editorReview = await h.request(`/api/missions/${mission.id}/complete-review`, { method: 'POST', headers: as('user-b'), body: {} });
  assert.equal(editorReview.status, 403);
  const editorDelete = await h.request(`/api/missions/${mission.id}`, { method: 'DELETE', headers: as('user-b'), body: { confirm: true } });
  assert.equal(editorDelete.status, 403);

  await approvePlan(h, mission.id, planVersion);
  // Editor CAN pause/resume.
  assert.equal((await h.request(`/api/missions/${mission.id}/pause`, { method: 'POST', headers: as('user-b'), body: {} })).status, 200);
  assert.equal((await h.request(`/api/missions/${mission.id}/resume`, { method: 'POST', headers: as('user-b'), body: {} })).status, 200);

  // Foreign user: 404 on every sampled route (existence-hiding).
  const foreignChecks: Array<[string, any]> = [
    ['GET', `/api/missions/${mission.id}`],
    ['GET', `/api/missions/${mission.id}/events`],
    ['GET', `/api/missions/${mission.id}/plans`],
    ['GET', `/api/missions/${mission.id}/export`],
    ['GET', `/api/spaces/${space.id}`],
    ['POST', `/api/missions/${mission.id}/pause`],
    ['POST', `/api/missions/${mission.id}/cancel`],
    ['POST', `/api/missions/${mission.id}/complete-review`],
    ['POST', `/api/missions/${mission.id}/steps/diagnose/start`],
    ['POST', `/api/missions/${mission.id}/steps/diagnose/submit`],
    ['POST', `/api/missions/${mission.id}/steps/diagnose/assess`],
    ['POST', `/api/missions/${mission.id}/steps/diagnose/attempt`],
    ['POST', `/api/missions/${mission.id}/steps/diagnose/confirm`],
    ['POST', `/api/missions/${mission.id}/steps/diagnose/skip`],
    ['POST', `/api/missions/${mission.id}/approve-plan`],
    ['POST', `/api/missions/${mission.id}/adapt`],
  ];
  for (const [method, path] of foreignChecks) {
    const res = await h.request(path, { method, headers: as('user-x'), body: {} });
    assert.equal(res.status, 404, `${method} ${path} -> ${res.status} ${res.raw}`);
  }
});

test('missions: cross-space context isolation (planner snapshot contains only its own space)', async () => {
  let captured = '';
  const llm = async (messages: any[]) => {
    captured = messages.map((m: any) => m.content).join('\n');
    return { text: JSON.stringify(starterPlan()) };
  };
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const spaceA = await createTemplateSpace(h);
  const sourceA = await seedSource(h, 'user-a', 'SECRET-SOURCE-A-TITLE');
  await h.request(`/api/spaces/${spaceA.id}/sources`, { method: 'POST', headers: as('user-a'), body: { sourceId: sourceA.id } });

  const manualB = await h.request('/api/spaces', {
    method: 'POST', headers: as('user-a'),
    body: { config: { title: 'Space B', goal: 'Space B unique goal about databases', domains: ['Databases'], level: 'beginner', weeklyMinutes: 300 }, },
  });
  assert.equal(manualB.status, 201, manualB.raw);
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: manualB.body.id, outcome: 'Get strong at database normalisation now' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  assert.ok(captured.includes(manualB.body.id), 'snapshot names space B');
  assert.ok(!captured.includes(sourceA.id), 'snapshot must not contain space A source id');
  assert.ok(!captured.includes('SECRET-SOURCE-A'), 'snapshot must not contain space A source title');
  assert.ok(!captured.includes(spaceA.id), 'snapshot must not contain space A id');
});

// ------------------------------------------------------------ cascades/jobs

test('cascade: deleteSpace removes missions but keeps linked sources readable', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const source = await seedSource(h, 'user-a', 'Keep me source');
  const linked = await h.request(`/api/spaces/${space.id}/sources`, { method: 'POST', headers: as('user-a'), body: { sourceId: source.id } });
  assert.equal(linked.status, 200, linked.raw);
  const { mission } = await createTemplateMission(h, space.id);

  const del = await h.request(`/api/spaces/${space.id}`, { method: 'DELETE', headers: as('user-a'), body: { confirm: true } });
  assert.equal(del.status, 200, del.raw);
  assert.equal((await h.request(`/api/spaces/${space.id}`, { headers: as('user-a') })).status, 404);
  assert.equal((await h.request(`/api/missions/${mission.id}`, { headers: as('user-a') })).status, 404);
  const sourceStill = await h.request(`/api/sources/${source.id}`, { headers: as('user-a') });
  assert.equal(sourceStill.status, 200, 'linked source survives space deletion (unlink only)');
});

test('cascade: account-data wipe removes spaces + missions too', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const { mission } = await createTemplateMission(h, space.id);
  const wipe = await h.request('/api/discover/account-data', { method: 'DELETE', headers: as('user-a') });
  assert.equal(wipe.status, 200, wipe.raw);
  const spaces = await h.request('/api/spaces', { headers: as('user-a') });
  assert.equal(spaces.body.items.length, 0);
  const missions = await h.request('/api/missions', { headers: as('user-a') });
  assert.equal(missions.body.items.length, 0);
  assert.equal((await h.request(`/api/missions/${mission.id}`, { headers: as('user-a') })).status, 404);
});

test('jobs: SSE snapshot-first delivers the job row; cancel mid-plan leaves no approvable draft', async () => {
  const llm = async () => ({ text: JSON.stringify(starterPlan()) });
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Begin GATE CS with a structured starter mission' },
  });
  await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  const sse = await readFirstSse(h.app, `/api/missions/jobs/${planned.body.jobId}/events`, as('user-a'));
  assert.ok(sse.includes('"status"'), sse.slice(0, 200));
  assert.ok(sse.includes(planned.body.jobId));

  // Cancel mid-plan with a blocked model.
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  const blockingLlm = async () => { await gate; return { text: JSON.stringify(starterPlan()) }; };
  const h2 = await makeHarness({ llm: blockingLlm, llmConfigured: () => true });
  const space2 = await createTemplateSpace(h2);
  const planned2 = await h2.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space2.id, outcome: 'Begin GATE CS with a structured starter mission' },
  });
  assert.equal(planned2.status, 202, planned2.raw);
  await sleep(60);
  const cancel = await h2.request(`/api/missions/jobs/${planned2.body.jobId}/cancel`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(cancel.status, 200, cancel.raw);
  assert.equal(cancel.body.status, 'cancelled');
  release();
  await sleep(120);
  const job = await pollJob(h2, `/api/missions/jobs/${planned2.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'cancelled');
  const detail = await getMission(h2, planned2.body.missionId);
  assert.equal(detail.planVersion, null, 'cancelled plan job stores no draft');
  const approve = await h2.request(`/api/missions/${planned2.body.missionId}/approve-plan`, {
    method: 'POST', headers: as('user-a'),
    body: { planVersion: 1, payloadHash: 'c'.repeat(64), expectedVersion: detail.mission.version },
  });
  assert.equal(approve.status, 404);
  assert.equal(approve.body.code, 'PLAN_NOT_FOUND');
});

test('jobs: stale running job is recovered to failed(lease_expired) on read', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const repo = await h.missionsService.repository();
  const job = makeMissionJob({
    ownerId: 'user-a', spaceId: space.id, kind: 'mission_plan', workflowType: 'plan',
    payload: { outcome: 'stale job outcome for testing' }, nowIso: new Date().toISOString(),
  });
  job.status = 'running';
  job.attempt = 1;
  job.leaseExpiresAt = new Date(Date.now() - 1000).toISOString();
  await repo.createJob(job);
  const res = await h.request(`/api/missions/jobs/${job.id}`, { headers: as('user-a') });
  assert.equal(res.status, 200, res.raw);
  assert.equal(res.body.status, 'failed');
  assert.equal(res.body.errorCode, 'lease_expired');
  assert.equal(res.body.retryable, true);
});

// ------------------------------------------------------------ source-deleted + turn-into-mission

test('missions: deleted linked source blocks referencing step once + adaptation suggested', async () => {
  const source = { id: '' };
  const plan = quizPlan();
  // intro references the seeded source; id filled in below via closure variable.
  let sourceId = '';
  const llm = async () => {
    const p = JSON.parse(JSON.stringify(plan));
    p.steps[0].sourceRefs = [sourceId];
    p.steps[0].expectedOutputs = { accepts: ['text', 'source'], minChars: 5 };
    return { text: JSON.stringify(p) };
  };
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const seeded = await seedSource(h, 'user-a', 'Doomed source');
  sourceId = seeded.id;
  source.id = seeded.id;
  await h.request(`/api/spaces/${space.id}/sources`, { method: 'POST', headers: as('user-a'), body: { sourceId: seeded.id } });

  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);

  const srcRepo = await h.sourcesService.init();
  await srcRepo.hardDeleteSource(seeded.id);

  const detail = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail, 'intro').state, 'blocked');
  assert.equal(detail.adaptationSuggested, true);
  const start = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/start`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(start.status, 409);
  assert.equal(start.body.code, 'STEP_BLOCKED');

  const detail2 = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail2, 'intro').state, 'blocked');
  const events = await h.request(`/api/missions/${planned.body.missionId}/events?limit=200`, { headers: as('user-a') });
  assert.equal(events.body.items.filter((e: any) => e.type === 'step_blocked').length, 1, 'blocked event appended once');
});

test('missions: turn-into-mission from a chat session (bounded summary, template space + plan job)', async () => {
  const h = await makeHarness();
  const now = new Date().toISOString();
  await h.ensureUser('user-a');
  await h.store.saveChatSession({
    id: 'chat-1', ownerId: 'user-a', title: 'CPU scheduling help', mode: 'tutor', topicId: GATE_TOPIC,
    messages: [
      { id: 'm1', role: 'user', content: 'How does CPU scheduling work in operating systems?', createdAt: now },
      { id: 'm2', role: 'assistant', content: 'Round robin gives each process a time quantum...', createdAt: now },
    ],
    createdAt: now, updatedAt: now,
  });
  const res = await h.request('/api/missions/turn-into-mission', {
    method: 'POST', headers: as('user-a'), body: { chatSessionId: 'chat-1' },
  });
  assert.equal(res.status, 202, res.raw);
  assert.ok(res.body.spaceId && res.body.missionId && res.body.jobId);
  const job = await pollJob(h, `/api/missions/jobs/${res.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  const detail = await getMission(h, res.body.missionId);
  assert.equal(detail.mission.spaceId, res.body.spaceId);
  assert.ok(detail.planVersion, 'template fallback produced a draft plan');

  const foreign = await h.request('/api/missions/turn-into-mission', {
    method: 'POST', headers: as('user-b'), body: { chatSessionId: 'chat-1' },
  });
  assert.equal(foreign.status, 404, 'another user cannot turn your chat into a mission');
});

test('missions: list includes nextStep summary for Today (summary=next)', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const { mission } = await createTemplateMission(h, space.id);
  const before = await h.request(`/api/missions?summary=next&spaceId=${space.id}`, { headers: as('user-a') });
  assert.equal(before.status, 200, before.raw);
  assert.equal(before.body.items.length, 1);
  assert.equal(before.body.items[0].nextStep, null, 'nothing actionable before approval');

  const detail = await getMission(h, mission.id);
  await approvePlan(h, mission.id, detail.planVersion);
  const after = await h.request(`/api/missions?summary=next&spaceId=${space.id}`, { headers: as('user-a') });
  assert.equal(after.body.items[0].nextStep.stepId, 'diagnose');
  assert.equal(after.body.items[0].nextStep.state, 'ready');
});

test('missions: linked_artifact validation passes only with an owned artifact', async () => {
  const plan = quizPlan();
  plan.steps[0] = mkStep('intro', 'learn', [], { type: 'linked_artifact' }, { expectedOutputs: { accepts: ['artifact'] } });
  const llm = async () => ({ text: JSON.stringify(plan) });
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const artifact = await seedArtifact(h, 'user-a');
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);

  const ghost = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { artifactId: randomUUID() } },
  });
  assert.equal(ghost.status, 400);
  assert.equal(ghost.body.code, 'ARTIFACT_NOT_FOUND');

  const ok = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { artifactId: artifact.id } },
  });
  assert.equal(ok.status, 200, ok.raw);
  const assess = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/assess`, { method: 'POST', headers: as('user-a'), body: {} });
  const assessJob = await pollJob(h, `/api/missions/jobs/${assess.body.jobId}`, as('user-a'));
  assert.equal(assessJob.result.outcome, 'passed');
  const detail = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail, 'intro').assessment.kind, 'deterministic');
});

test('missions: events are append-only with strictly increasing sequences', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const { mission, planVersion } = await createTemplateMission(h, space.id);
  await approvePlan(h, mission.id, planVersion);
  await passQuizStep(h, mission.id, 'diagnose');
  const events = await h.request(`/api/missions/${mission.id}/events?limit=200`, { headers: as('user-a') });
  assert.equal(events.status, 200);
  const seqs = events.body.items.map((e: any) => e.sequence);
  assert.deepEqual(seqs, [...seqs].sort((a: number, b: number) => a - b));
  assert.equal(new Set(seqs).size, seqs.length);
  assert.ok(seqs.length >= 5);
  const tail = await h.request(`/api/missions/${mission.id}/events?afterSequence=${seqs[seqs.length - 1]}`, { headers: as('user-a') });
  assert.equal(tail.body.items.length, 0);
});

// ------------------------------------- integrity fix program (items 7, 13)

test('missions item7g: teach_back on a non-assess step still needs owner confirm', async () => {
  const plan = quizPlan();
  plan.steps[1] = mkStep('practice', 'learn', ['intro'], { type: 'teach_back', params: { rubricThreshold: 70 } }, { minChars: 100 });
  const llm = async (messages: any[]) => {
    const text = messages.map((m: any) => m.content).join('\n');
    if (text.includes('rubric judge')) return { text: JSON.stringify({ score: 92, feedback: 'Clear and accurate.' }) };
    return { text: JSON.stringify(plan) };
  };
  const h = await makeHarness({ llm, llmConfigured: () => true });
  await h.ensureUser('user-a');
  const space = await createTemplateSpace(h);
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);
  await passManualStep(h, planned.body.missionId, 'intro');

  const submit = await h.request(`/api/missions/${planned.body.missionId}/steps/practice/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { text: 't'.repeat(150) } },
  });
  assert.equal(submit.status, 200, submit.raw);
  const assess = await h.request(`/api/missions/${planned.body.missionId}/steps/practice/assess`, { method: 'POST', headers: as('user-a'), body: {} });
  const assessJob = await pollJob(h, `/api/missions/jobs/${assess.body.jobId}`, as('user-a'));
  assert.equal(assessJob.result.outcome, 'passed_advisory', JSON.stringify(assessJob));
  let detail = await getMission(h, planned.body.missionId);
  assert.notEqual(stepOf(detail, 'practice').state, 'passed', 'LLM rubric alone must not pass a non-assess teach-back');
  assert.ok(stepOf(detail, 'practice').awaitingConfirm, 'step awaits owner confirmation');

  const confirm = await h.request(`/api/missions/${planned.body.missionId}/steps/practice/confirm`, {
    method: 'POST', headers: as('user-a'), body: { confirm: true },
  });
  assert.equal(confirm.status, 200, confirm.raw);
  detail = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail, 'practice').state, 'passed');
});

test('missions item7h: artifact_schema enforces named artifact refs', async () => {
  const plan = quizPlan();
  plan.steps[1] = mkStep('practice', 'practice', ['intro'], { type: 'artifact_schema' }, {
    expectedOutputs: { accepts: ['artifact'], artifactIds: ['art-wanted'] },
  });
  const llm = async () => ({ text: JSON.stringify(plan) });
  const h = await makeHarness({ llm, llmConfigured: () => true });
  await h.ensureUser('user-a');
  const space = await createTemplateSpace(h);
  const repo = await h.sourcesService.init();
  for (const id of ['art-wanted', 'art-other']) {
    await repo.saveArtifact({ id, ownerId: 'user-a', type: 'explain', status: 'ready', summary: id, sourceRefs: [] } as any);
  }
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);
  await passManualStep(h, planned.body.missionId, 'intro');

  const submitWrong = await h.request(`/api/missions/${planned.body.missionId}/steps/practice/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { artifactId: 'art-other' } },
  });
  assert.equal(submitWrong.status, 200, submitWrong.raw);
  const assessWrong = await h.request(`/api/missions/${planned.body.missionId}/steps/practice/assess`, { method: 'POST', headers: as('user-a'), body: {} });
  const wrongJob = await pollJob(h, `/api/missions/jobs/${assessWrong.body.jobId}`, as('user-a'));
  assert.equal(wrongJob.result.outcome, 'needs_revision', 'a non-named artifact must not satisfy the step');

  const submitRight = await h.request(`/api/missions/${planned.body.missionId}/steps/practice/submit`, {
    method: 'POST', headers: as('user-a'), body: { output: { artifactId: 'art-wanted' } },
  });
  assert.equal(submitRight.status, 200, submitRight.raw);
  const assessRight = await h.request(`/api/missions/${planned.body.missionId}/steps/practice/assess`, { method: 'POST', headers: as('user-a'), body: {} });
  const rightJob = await pollJob(h, `/api/missions/jobs/${assessRight.body.jobId}`, as('user-a'));
  assert.equal(rightJob.result.outcome, 'passed', JSON.stringify(rightJob));
});

test('missions item7d: custom concepts accepted only when user-supplied', async () => {
  const plan = quizPlan();
  plan.steps[0] = mkStep('intro', 'learn', [], { type: 'manual_ack' }, {
    conceptIds: ['my-custom-thing'], customConcepts: [{ id: 'my-custom-thing', custom: true }],
  });
  const llm = async () => ({ text: JSON.stringify(plan) });
  const h = await makeHarness({ llm, llmConfigured: () => true });
  await h.ensureUser('user-a');
  const space = await createTemplateSpace(h);

  const rejected = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const rejectedJob = await pollJob(h, `/api/missions/jobs/${rejected.body.jobId}`, as('user-a'));
  assert.equal(rejectedJob.result.needsRevision, true, 'LLM-invented custom concept must fail validation');

  const accepted = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end', customConcepts: ['my-custom-thing'] },
  });
  const acceptedJob = await pollJob(h, `/api/missions/jobs/${accepted.body.jobId}`, as('user-a'));
  assert.equal(acceptedJob.result.needsRevision, false, 'user-supplied custom concept is accepted');
});

test('missions item7a/7f: init() memoized; nextPlanVersion atomic under concurrency', async () => {
  let initCalls = 0;
  class CountingRepo extends MemoryMissionsRepository {
    override async init() { initCalls += 1; }
  }
  const svc = new MissionsService({ store: createStore() as any, repository: new CountingRepo() });
  await svc.init(); await svc.init(); await svc.init();
  assert.equal(initCalls, 1, 'repo.init must run once, not per request');
  const repo = await svc.repository();
  const values = await Promise.all([
    repo.nextPlanVersion('m-counter'),
    repo.nextPlanVersion('m-counter'),
    (svc as any).nextPlanVersion('m-counter'),
  ]);
  assert.deepEqual(new Set(values), new Set([1, 2, 3]), 'concurrent counters never collide');
});

test('missions item7e/13: sanitizer invents no effort; accepts capped at 4', () => {
  const ctx = { knownTopicIds: ALL_TOPICS, ownedSourceIds: new Set<string>(), weeklyMinutes: 300 };
  const noEffort: any = quizPlan();
  delete noEffort.steps[0].effort;
  const issues = validatePlan(sanitizePlan(noEffort), ctx);
  assert.ok(issues.some((i) => i.code === 'EFFORT_RANGE' && i.severity === 'error'), 'missing effort is a validation error, not fabricated numbers');
  const capped: any = quizPlan();
  capped.steps[0].expectedOutputs.accepts = ['text', 'artifact', 'source', 'text', 'artifact'];
  const accepts = sanitizePlan(capped).steps[0].expectedOutputs.accepts;
  assert.ok(accepts.length <= 4);
  assert.equal(new Set(accepts).size, accepts.length, 'accepts deduped');
});

// ------------------------------------------- backend fix program (audit round)

test('H2: adaptation removing a deleted source unblocks the step (start works)', async () => {
  const plan = quizPlan();
  let sourceId = '';
  let mode: 'with-source' | 'without-source' = 'with-source';
  const llm = async (messages: any[]) => {
    const text = messages.map((m: any) => m.content).join('\n');
    const p = JSON.parse(JSON.stringify(plan));
    if (text.includes('revise learning-mission')) {
      if (mode === 'without-source') p.steps[0].sourceRefs = [];
    } else {
      p.steps[0].sourceRefs = [sourceId];
      p.steps[0].expectedOutputs = { accepts: ['text', 'source'], minChars: 5 };
    }
    return { text: JSON.stringify(p) };
  };
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const seeded = await seedSource(h, 'user-a', 'Unblock source');
  sourceId = seeded.id;
  await h.request(`/api/spaces/${space.id}/sources`, { method: 'POST', headers: as('user-a'), body: { sourceId: seeded.id } });
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);

  const srcRepo = await h.sourcesService.init();
  await srcRepo.hardDeleteSource(seeded.id);
  let detail = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail, 'intro').state, 'blocked', 'step blocked after source deletion');

  mode = 'without-source';
  const adapt = await h.request(`/api/missions/${planned.body.missionId}/adapt`, {
    method: 'POST', headers: as('user-a'), body: { reason: 'the linked source is gone; drop it' },
  });
  assert.equal(adapt.status, 202, adapt.raw);
  const ajob = await pollJob(h, `/api/missions/jobs/${adapt.body.jobId}`, as('user-a'));
  assert.equal(ajob.status, 'completed', JSON.stringify(ajob));
  detail = await getMission(h, planned.body.missionId);
  const approved = await h.request(`/api/missions/${planned.body.missionId}/approve-adaptation`, {
    method: 'POST', headers: as('user-a'),
    body: { payloadHash: detail.pendingPlanVersion.payloadHash, expectedVersion: detail.mission.version },
  });
  assert.equal(approved.status, 200, approved.raw);
  detail = await getMission(h, planned.body.missionId);
  const intro = stepOf(detail, 'intro');
  assert.equal(intro.sourceBlockedSourceId ?? null, null, 'block marker cleared');
  assert.equal(intro.state, 'ready', `unblocked step is ready (got ${intro.state})`);
  const start = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/start`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(start.status, 200, start.raw);
  assert.equal(start.body.state, 'in_progress');
});

test('H4: changed passed step resets on adaptation; unchanged passed step retained', async () => {
  const plan = quizPlan();
  let adaptMode = false;
  const llm = async (messages: any[]) => {
    const text = messages.map((m: any) => m.content).join('\n');
    const p = JSON.parse(JSON.stringify(plan));
    if (adaptMode && text.includes('revise learning-mission')) {
      // practice: quiz -> manual_ack (validation change); intro/final untouched.
      p.steps[1].validation = { type: 'manual_ack' };
      p.steps[1].expectedOutputs = { accepts: ['text'], minChars: 10 };
    }
    return { text: JSON.stringify(p) };
  };
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);
  await passManualStep(h, planned.body.missionId, 'intro');
  await passQuizStep(h, planned.body.missionId, 'practice');
  let detail = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail, 'practice').state, 'passed');

  adaptMode = true;
  const adapt = await h.request(`/api/missions/${planned.body.missionId}/adapt`, {
    method: 'POST', headers: as('user-a'), body: { reason: 'quiz bank too thin; accept manual evidence for practice' },
  });
  assert.equal(adapt.status, 202, adapt.raw);
  const ajob = await pollJob(h, `/api/missions/jobs/${adapt.body.jobId}`, as('user-a'));
  assert.equal(ajob.status, 'completed', JSON.stringify(ajob));
  assert.equal(ajob.result.needsRevision, false, JSON.stringify(ajob.result));
  detail = await getMission(h, planned.body.missionId);
  const approved = await h.request(`/api/missions/${planned.body.missionId}/approve-adaptation`, {
    method: 'POST', headers: as('user-a'),
    body: { payloadHash: detail.pendingPlanVersion.payloadHash, expectedVersion: detail.mission.version },
  });
  assert.equal(approved.status, 200, approved.raw);
  detail = await getMission(h, planned.body.missionId);
  const practice = stepOf(detail, 'practice');
  assert.notEqual(practice.state, 'passed', 'changed passed step must NOT stay passed');
  assert.equal(practice.state, 'ready', `reset to ready (deps met), got ${practice.state}`);
  assert.equal(practice.assessment ?? null, null, 'old quiz assessment cleared');
  assert.equal(practice.validation.type, 'manual_ack');
  assert.equal(stepOf(detail, 'intro').state, 'passed', 'unchanged passed step retained');
});

test('H4: changed passed dep resets — dependent changed passed step locks on the NEW dep state', async () => {
  const plan = quizPlan();
  let adaptMode = false;
  const llm = async (messages: any[]) => {
    const text = messages.map((m: any) => m.content).join('\n');
    const p = JSON.parse(JSON.stringify(plan));
    if (adaptMode && text.includes('revise learning-mission')) {
      p.steps[0].title = 'Intro, revised edition'; // intro changed (was passed)
      p.steps[1].validation = { type: 'manual_ack' }; // practice changed (was passed, depends on intro)
      p.steps[1].expectedOutputs = { accepts: ['text'], minChars: 10 };
    }
    return { text: JSON.stringify(p) };
  };
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);
  await passManualStep(h, planned.body.missionId, 'intro');
  await passQuizStep(h, planned.body.missionId, 'practice');
  adaptMode = true;
  const adapt = await h.request(`/api/missions/${planned.body.missionId}/adapt`, {
    method: 'POST', headers: as('user-a'), body: { reason: 'retitle intro and accept manual evidence for practice' },
  });
  assert.equal(adapt.status, 202, adapt.raw);
  const ajob = await pollJob(h, `/api/missions/jobs/${adapt.body.jobId}`, as('user-a'));
  assert.equal(ajob.status, 'completed', JSON.stringify(ajob));
  assert.equal(ajob.result.needsRevision, false, JSON.stringify(ajob.result));
  let detail = await getMission(h, planned.body.missionId);
  const approved = await h.request(`/api/missions/${planned.body.missionId}/approve-adaptation`, {
    method: 'POST', headers: as('user-a'),
    body: { payloadHash: detail.pendingPlanVersion.payloadHash, expectedVersion: detail.mission.version },
  });
  assert.equal(approved.status, 200, approved.raw);
  detail = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail, 'intro').state, 'ready', 'changed passed intro resets to ready (no deps)');
  const practice = stepOf(detail, 'practice');
  assert.equal(practice.state, 'locked', `practice must lock: its NEW prerequisite intro was reset, got ${practice.state}`);
  assert.equal(practice.assessment ?? null, null, 'old quiz assessment cleared');
});

test('H3: adaptation reverting to superseded content creates a new approvable draft', async () => {
  const planA = quizPlan();
  const planB = JSON.parse(JSON.stringify(planA));
  planB.steps[0].title = 'Intro, revised edition';
  let current = planA;
  const llm = async () => ({ text: JSON.stringify(current) });
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  const hashA = detail0.planVersion.payloadHash;
  await approvePlan(h, planned.body.missionId, detail0.planVersion);

  current = planB;
  let adapt = await h.request(`/api/missions/${planned.body.missionId}/adapt`, {
    method: 'POST', headers: as('user-a'), body: { reason: 'rename the intro step' },
  });
  let ajob = await pollJob(h, `/api/missions/jobs/${adapt.body.jobId}`, as('user-a'));
  assert.equal(ajob.status, 'completed', JSON.stringify(ajob));
  let detail = await getMission(h, planned.body.missionId);
  assert.equal(detail.pendingPlanVersion.version, 2);
  let approved = await h.request(`/api/missions/${planned.body.missionId}/approve-adaptation`, {
    method: 'POST', headers: as('user-a'),
    body: { payloadHash: detail.pendingPlanVersion.payloadHash, expectedVersion: detail.mission.version },
  });
  assert.equal(approved.status, 200, approved.raw);

  // Revert to planA content (identical to superseded v1): must mint v3 draft.
  current = planA;
  adapt = await h.request(`/api/missions/${planned.body.missionId}/adapt`, {
    method: 'POST', headers: as('user-a'), body: { reason: 'revert the rename' },
  });
  ajob = await pollJob(h, `/api/missions/jobs/${adapt.body.jobId}`, as('user-a'));
  assert.equal(ajob.status, 'completed', JSON.stringify(ajob));
  detail = await getMission(h, planned.body.missionId);
  assert.ok(detail.pendingPlanVersion, 'reverted content produced a pending draft');
  assert.equal(detail.pendingPlanVersion.version, 3, `expected new version 3, got ${detail.pendingPlanVersion.version}`);
  assert.equal(detail.pendingPlanVersion.payloadHash, hashA);
  approved = await h.request(`/api/missions/${planned.body.missionId}/approve-adaptation`, {
    method: 'POST', headers: as('user-a'),
    body: { payloadHash: detail.pendingPlanVersion.payloadHash, expectedVersion: detail.mission.version },
  });
  assert.equal(approved.status, 200, approved.raw);
  assert.equal(approved.body.mission.currentPlanVersion, 3);
});

test('M12: assess re-verifies sourceRefs — deleted source blocks instead of passing', async () => {
  const plan = quizPlan();
  let sourceId = '';
  const llm = async () => {
    const p = JSON.parse(JSON.stringify(plan));
    p.steps[0].validation = { type: 'artifact_schema', params: { minChars: 10 } };
    p.steps[0].sourceRefs = [sourceId];
    p.steps[0].expectedOutputs = { accepts: ['text'], minChars: 10 };
    return { text: JSON.stringify(p) };
  };
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const seeded = await seedSource(h, 'user-a', 'Vanishing source');
  sourceId = seeded.id;
  await h.request(`/api/spaces/${space.id}/sources`, { method: 'POST', headers: as('user-a'), body: { sourceId: seeded.id } });
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);

  const submit = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/submit`, {
    method: 'POST', headers: as('user-a'),
    body: { output: { text: 'A sufficiently long piece of evidence text for the schema check.' } },
  });
  assert.equal(submit.status, 200, submit.raw);
  const srcRepo = await h.sourcesService.init();
  await srcRepo.hardDeleteSource(seeded.id);
  const assess = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/assess`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(assess.status, 202, assess.raw);
  const ajob = await pollJob(h, `/api/missions/jobs/${assess.body.jobId}`, as('user-a'));
  assert.equal(ajob.status, 'completed', JSON.stringify(ajob));
  assert.equal(ajob.result.outcome, 'needs_revision', JSON.stringify(ajob.result));
  assert.equal(ajob.result.reason, 'source_missing');
  const detail = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail, 'intro').state, 'blocked', 'missing source at assess time blocks the step');
});

test('M12: assess-time source recheck also blocks manual_ack (auto-pass) steps', async () => {
  const plan = quizPlan(); // intro is manual_ack by default
  let sourceId = '';
  const llm = async () => {
    const p = JSON.parse(JSON.stringify(plan));
    p.steps[0].sourceRefs = [sourceId]; // validation stays manual_ack
    return { text: JSON.stringify(p) };
  };
  const h = await makeHarness({ llm, llmConfigured: () => true });
  const space = await createTemplateSpace(h);
  const seeded = await seedSource(h, 'user-a', 'Vanishing source (manual_ack)');
  sourceId = seeded.id;
  await h.request(`/api/spaces/${space.id}/sources`, { method: 'POST', headers: as('user-a'), body: { sourceId: seeded.id } });
  const planned = await h.request('/api/missions/plan', {
    method: 'POST', headers: as('user-a'),
    body: { spaceId: space.id, outcome: 'Master the first GATE topic end to end' },
  });
  const job = await pollJob(h, `/api/missions/jobs/${planned.body.jobId}`, as('user-a'));
  assert.equal(job.result.needsRevision, false, JSON.stringify(job));
  const detail0 = await getMission(h, planned.body.missionId);
  await approvePlan(h, planned.body.missionId, detail0.planVersion);
  const submit = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/submit`, {
    method: 'POST', headers: as('user-a'),
    body: { output: { text: 'A sufficiently long piece of evidence text.' } },
  });
  assert.equal(submit.status, 200, submit.raw);
  const srcRepo = await h.sourcesService.init();
  await srcRepo.hardDeleteSource(seeded.id);
  const assess = await h.request(`/api/missions/${planned.body.missionId}/steps/intro/assess`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(assess.status, 202, assess.raw);
  const ajob = await pollJob(h, `/api/missions/jobs/${assess.body.jobId}`, as('user-a'));
  assert.equal(ajob.result.outcome, 'needs_revision', JSON.stringify(ajob.result));
  assert.equal(ajob.result.reason, 'source_missing', 'manual_ack must not auto-pass over a deleted source');
  const detail = await getMission(h, planned.body.missionId);
  assert.equal(stepOf(detail, 'intro').state, 'blocked');
});

test('M6: complete-review with zero required steps → needs_revision/no_required_steps', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const repo = await h.missionsService.repository();
  const now = new Date().toISOString();
  const missionId = randomUUID();
  const allOptional: any = {
    outcome: 'Master the first GATE topic end to end',
    successCriteria: ['Pass the final assessment at 70% or above.'],
    steps: [
      mkStep('intro', 'learn', [], { type: 'manual_ack' }, { optional: true }),
      mkStep('practice', 'retrieve', ['intro'], { type: 'quiz', params: { questionCount: 5, passPct: 70 } }, { optional: true }),
      mkStep('final', 'assess', ['practice'], { type: 'quiz', params: { questionCount: 5, passPct: 70 } }, { optional: true }),
    ],
  };
  await repo.createMission({
    id: missionId, spaceId: space.id, ownerId: 'user-a', createdBy: 'user-a',
    outcome: allOptional.outcome, status: 'draft', version: 1, currentPlanVersion: 0,
    createdAt: now, updatedAt: now,
  } as any);
  const pv: any = {
    id: randomUUID(), missionId, version: 1, plan: allOptional, payloadHash: planPayloadHash(allOptional),
    workflowVersion: 'missions-v1', status: 'draft', source: 'template', createdBy: 'user-a', createdAt: now,
  };
  await repo.createPlanVersion(pv);
  await approvePlan(h, missionId, { version: 1, payloadHash: pv.payloadHash });
  const review = await h.request(`/api/missions/${missionId}/complete-review`, { method: 'POST', headers: as('user-a'), body: {} });
  assert.equal(review.status, 202, review.raw);
  const job = await pollJob(h, `/api/missions/jobs/${review.body.jobId}`, as('user-a'));
  assert.equal(job.status, 'completed', JSON.stringify(job));
  assert.equal(job.result.outcome, 'needs_revision', JSON.stringify(job.result));
  assert.ok((job.result.gaps || []).some((g: any) => g.reason === 'no_required_steps'), JSON.stringify(job.result));
  const detail = await getMission(h, missionId);
  assert.notEqual(detail.mission.status, 'completed');
});

test('H7: missing mission and non-member mission are indistinguishable 404s', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const { mission } = await createTemplateMission(h, space.id);
  const foreign = await h.request(`/api/missions/${mission.id}`, { headers: as('user-b') });
  const missing = await h.request(`/api/missions/${randomUUID()}`, { headers: as('user-b') });
  assert.equal(foreign.status, 404, foreign.raw);
  assert.equal(missing.status, 404, missing.raw);
  assert.equal(foreign.body.error, 'Mission not found.');
  assert.equal(missing.body.error, 'Mission not found.');
  assert.equal(foreign.body.code ?? missing.body.code, 'NOT_FOUND');
});

test('M5: turn-into-mission retry returns the same space and mission', async () => {
  const h = await makeHarness();
  const now = new Date().toISOString();
  await h.ensureUser('user-a');
  await h.store.saveChatSession({
    id: 'chat-idem-1', ownerId: 'user-a', title: 'Idempotent chat', mode: 'coach', topicId: GATE_TOPIC,
    messages: [{ id: 'm1', role: 'user', content: 'Explain CPU scheduling please?', createdAt: now }],
    createdAt: now, updatedAt: now,
  });
  const first = await h.request('/api/missions/turn-into-mission', {
    method: 'POST', headers: { ...as('user-a'), 'idempotency-key': 'turn-key-1' }, body: { chatSessionId: 'chat-idem-1' },
  });
  assert.equal(first.status, 202, first.raw);
  const second = await h.request('/api/missions/turn-into-mission', {
    method: 'POST', headers: { ...as('user-a'), 'idempotency-key': 'turn-key-1' }, body: { chatSessionId: 'chat-idem-1' },
  });
  assert.equal(second.status, 202, second.raw);
  assert.equal(second.body.spaceId, first.body.spaceId, 'retry reuses the space');
  assert.equal(second.body.missionId, first.body.missionId, 'retry reuses the mission');
});

test('M10: space member cap (50) enforced with member_limit', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h);
  const repo = await h.spacesService.repository();
  const now = new Date().toISOString();
  // Owner row exists (1). Seed 49 more members directly to reach the cap.
  for (let i = 0; i < 49; i += 1) {
    await repo.upsertMember({
      id: randomUUID(), spaceId: space.id, userId: `seeded-member-${i}`, role: 'viewer', createdAt: now, updatedAt: now,
    } as any);
  }
  await h.ensureUser('one-too-many');
  const res = await h.request(`/api/spaces/${space.id}/members`, {
    method: 'POST', headers: as('user-a'), body: { userId: 'one-too-many', role: 'viewer' },
  });
  assert.equal(res.status, 400, res.raw);
  assert.equal(res.body.code, 'member_limit');
});

// ------------------------------------------------------------ Phase 3 studio (unit + HTTP)

test('phase3 studio: normalizeSpaceConfig validates kind, widgets and preset', () => {
  const base = { title: 'Algorithms Lab', goal: 'Master algorithms visually', domains: ['Algorithms'], level: 'beginner', weeklyMinutes: 300 };
  const sim = normalizeSpaceConfig({ ...base, kind: 'live_simulator' });
  assert.ok('config' in sim);
  if ('config' in sim) {
    assert.equal(sim.config.kind, 'live_simulator');
    assert.equal(sim.config.simulatorPreset, 'binary-search', 'live_simulator defaults the preset');
  }
  const board = normalizeSpaceConfig({ ...base, kind: 'widget_board', studioWidgets: ['due', 'goal', 'due'] });
  assert.ok('config' in board);
  if ('config' in board) assert.deepEqual(board.config.studioWidgets, ['due', 'goal'], 'widgets deduped in order');
  const badKind = normalizeSpaceConfig({ ...base, kind: 'hologram' });
  assert.ok('issues' in badKind);
  const badWidget = normalizeSpaceConfig({ ...base, studioWidgets: ['nope'] });
  assert.ok('issues' in badWidget);
  const badPreset = normalizeSpaceConfig({ ...base, simulatorPreset: 'warp-drive' });
  assert.ok('issues' in badPreset);
});

test('phase3 studio: algorithms-lab template creates a live_simulator space and PATCH persists widgets', async () => {
  const h = await makeHarness();
  const space = await createTemplateSpace(h, 'user-a', 'tpl-algorithms-lab');
  assert.equal(space.kind, 'live_simulator');
  assert.equal(space.simulatorPreset, 'binary-search');
  const patched = await h.request(`/api/spaces/${space.id}`, {
    method: 'PATCH', headers: as('user-a'),
    body: { kind: 'widget_board', studioWidgets: ['due', 'missions', 'weak'], expectedVersion: space.version },
  });
  assert.equal(patched.status, 200, patched.raw);
  assert.equal(patched.body.kind, 'widget_board');
  assert.deepEqual(patched.body.studioWidgets, ['due', 'missions', 'weak']);
  const fetched = await h.request(`/api/spaces/${space.id}`, { headers: as('user-a') });
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.kind, 'widget_board');
  assert.ok(fetched.body.version > space.version, 'version bumps on studio PATCH');
});

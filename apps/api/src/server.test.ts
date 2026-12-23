import test from 'node:test';
import assert from 'node:assert/strict';
import { app, store } from './server.js';
import { QUESTION_BANK } from './questionBank.js';
import http from 'node:http';

function request(path: string, options: any = {}) { return new Promise<{status:number; body:any; raw:string; headers:any}>((resolve, reject) => { const server = app.listen(0, () => { const address = server.address() as any; const req = http.request({ hostname: '127.0.0.1', port: address.port, path, method: options.method || 'GET', headers: { 'content-type': 'application/json', ...(options.headers || {}) } }, res => { let data=''; res.on('data', c => data+=c); res.on('end', () => { server.close(); let body: any = null; try { body = data ? JSON.parse(data) : null; } catch { body = null; } resolve({ status: res.statusCode || 0, body, raw: data, headers: res.headers }); }); }); req.on('error', reject); if (options.body) req.write(JSON.stringify(options.body)); req.end(); }); }); }

test('health endpoint is available', async () => { const result = await request('/health'); assert.equal(result.status, 200); assert.equal(result.body.ok, true); });
test('demo session returns the isolated learner identity', async () => { const result = await request('/api/session', { headers: { 'x-demo-user': 'session-user' } }); assert.equal(result.status, 200); assert.equal(result.body.authenticated, true); assert.equal(result.body.user.id, 'session-user'); });
test('onboarding creates an independent goal', async () => { const result = await request('/api/onboarding', { method: 'POST', body: { name: 'Ada', goal: 'gate-cs', dailyMinutes: 30 } }); assert.equal(result.status, 201); assert.equal(result.body.goals.length, 1); assert.equal(result.body.dailyMinutes, 30); });

	test('curriculum exposes prerequisite-aware topics', async () => { const result = await request('/api/curriculum/gate-cs'); assert.equal(result.status, 200); assert.equal(result.body.topics[0].status, 'available'); assert.equal(result.body.topics[1].prerequisites.length, 1); });
test('curriculum includes the full GATE, full-stack, and AI/ML catalogs', async () => { const gate = await request('/api/curriculum/gate-cs'); const web = await request('/api/curriculum/web-dev'); const ai = await request('/api/curriculum/ai-ml'); assert.equal(gate.body.topics.length >= 40, true); assert.equal(web.body.topics.length >= 30, true); assert.equal(ai.body.topics.length >= 35, true); assert.equal(ai.body.topics.some((topic: any) => topic.title === 'RAG Systems'), true); });
test('quiz catalog is available without a study prerequisite and supports subject/topic filters', async () => {
  const all = await request('/api/quiz/catalog?course=gate-cs&source=gate-pyq');
  assert.equal(all.status, 200);
  assert.equal(all.body.available, true);
  assert.equal(all.body.questions.length > 0, true);
  assert.equal(all.body.filters.subjects.includes('Operating Systems'), true);
  const filtered = await request('/api/quiz/catalog?course=gate-cs&source=gate-pyq&subject=Algorithms&topic=Complexity');
  assert.equal(filtered.body.questions.every((question: any) => question.subject === 'Algorithms' && question.topic === 'Complexity'), true);
});
test('topic job publishes only a verified package', async () => {
  const created = await request('/api/jobs', { method: 'POST', body: { topicId: 'algo-complexity' } });
  assert.equal(created.status, 202);
  let result: any;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    result = await request(`/api/jobs/${created.body.id}`);
    if (result.body.status === 'completed') break;
  }
  assert.equal(result.body.status, 'completed');
  const content = await request(`/api/content/${created.body.id}`);
  assert.equal(['approved', 'local'].includes(content.body.verification.status), true); if (content.body.verification.status === 'local') assert.equal(content.body.verification.evidenceMode, 'authored-curriculum');
  assert.equal(content.body.verification.sources.length >= 1, true);
});
test('runtime outage completes through the local recovery path', async () => {
  const previous = process.env.AGENT_RUNTIME_URL;
  process.env.AGENT_RUNTIME_URL = 'http://127.0.0.1:1';
  const created = await request('/api/jobs', { method: 'POST', body: { topicId: 'algo-complexity' } });
  assert.equal(created.status, 202);
  let result: any;
  for (let attempt = 0; attempt < 30; attempt += 1) { await new Promise((resolve) => setTimeout(resolve, 100)); result = await request(`/api/jobs/${created.body.id}`); if (result.body.status === 'completed') break; }
  assert.equal(result.body.status, 'completed');
  assert.equal(result.body.package.verification.status, 'local'); assert.equal(result.body.package.verification.evidenceMode, 'authored-curriculum');
  if (previous === undefined) delete process.env.AGENT_RUNTIME_URL; else process.env.AGENT_RUNTIME_URL = previous;
});

test('job SSE no longer accepts a bearer token in the URL', async () => {
  const { issueToken } = await import('./auth.js');
  const previous = process.env.AUTH_MODE;
  process.env.AUTH_MODE = 'google';
  try {
    const result = await request(`/api/jobs/some-job/events?token=${encodeURIComponent(issueToken('url-token-user'))}`);
    assert.equal(result.status, 401, 'tokens must ride in the Authorization header, never the URL');
  } finally {
    if (previous === undefined) delete process.env.AUTH_MODE; else process.env.AUTH_MODE = previous;
  }
});

test('a topic job without a topicId uses a real default topic', async () => {
  const created = await request('/api/jobs', { method: 'POST', headers: { 'x-demo-user': 'default-topic-learner' }, body: {} });
  assert.equal(created.status, 202);
  assert.equal(created.body.topicId, 'algo-complexity');
});

test('jobs cannot be read by another learner', async () => {
  const created = await request('/api/jobs', { method: 'POST', headers: { 'x-demo-user': 'owner-user' }, body: { topicId: 'algo-complexity' } });
  const result = await request(`/api/jobs/${created.body.id}`, { headers: { 'x-demo-user': 'other-user' } });
  assert.equal(result.status, 404);
});

test('completed topic packages are saved to the learner and progress is readable', async () => {
  const headers = { 'x-demo-user': 'saved-learner' };
  const created = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity' } });
  let result: any;
  for (let attempt = 0; attempt < 20; attempt += 1) { await new Promise((resolve) => setTimeout(resolve, 100)); result = await request(`/api/jobs/${created.body.id}`, { headers }); if (result.body.status === 'completed') break; }
  assert.equal(result.body.status, 'completed');
  const saved = await request('/api/learning/content', { headers });
  assert.equal(saved.body.content.some((item: any) => item.topicId === 'algo-complexity'), true);
  assert.equal(saved.body.progress.some((item: any) => item.topicId === 'algo-complexity' && item.completed), true);
});
test('practice attempts are saved with a reusable step-by-step solution', async () => {
  const headers = { 'x-demo-user': 'revision-learner' };
  const result = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', subject: 'Algorithms', topic: 'Complexity', questionId: 'q-1', source: 'kit', question: 'What is binary search?', selectedAnswer: 'O(log n)', correctAnswer: 'O(log n)', correct: true, explanation: 'Each step halves the search interval.', solution: { approach: 'Use repeated halving.', stepByStep: ['Check that the array is sorted.', 'Compare with the midpoint.', 'Discard half the remaining interval.', 'Repeat until found or empty.'], whyItWorks: 'The search interval shrinks geometrically.', commonMistake: 'Using binary search on unsorted input.' } } });
  assert.equal(result.status, 201);
  assert.equal(result.body.attempt.solution.stepByStep.length, 4);
  const history = await request('/api/practice/attempts', { headers });
  assert.equal(history.body.attempts.length, 1);
  assert.equal(history.body.attempts[0].solution.whyItWorks, 'The search interval shrinks geometrically.');
});

test('quiz catalog supports full-stack and AI/ML subject and topic filters', async () => {
  const web = await request('/api/quiz/catalog?course=web-dev&source=practice&subject=Backend&topic=API%20Design');
  assert.equal(web.status, 200);
  assert.equal(web.body.questions.length >= 1, true);
  assert.equal(web.body.questions[0].course, 'web-dev');
  const ai = await request('/api/quiz/catalog?course=ai-ml&source=practice&subject=Generative%20AI&topic=RAG%20Systems');
  assert.equal(ai.status, 200);
  assert.equal(ai.body.questions.length >= 2, true); // retrieval + reranker (+ MSQ RAG failure modes)
  assert.equal(ai.body.questions.every((q: any) => q.course === 'ai-ml' && q.topic === 'RAG Systems'), true);
  assert.equal(ai.body.questions[0].answer, undefined, 'catalog ships no answers (audit M2)');
});

test('video recommendations are topic-specific, actionable, and honestly attributed', async () => {
  const result = await request('/api/recommendations/videos?topicId=algo-complexity');
  assert.equal(result.status, 200);
  assert.equal(result.body.recommendations.length, 3);
  assert.equal(result.body.recommendations.every((item: any) => item.url.includes('youtube.com')), true);
  assert.equal(result.body.recommendations.every((item: any) => typeof item.publisher === 'string' && item.publisher.length > 2), true);
  // Item 14: fabricated publisher attributions removed — search links only.
  assert.equal(result.body.recommendations.every((item: any) => item.publisher === 'YouTube search'), true);
  assert.match(String(result.body.note), /Search links only/);
});

test('server derives canonical question correctness instead of trusting the browser', async () => {
  const result = await request('/api/practice/attempts', { method: 'POST', headers: { 'x-demo-user': 'tamper-learner' }, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(1)', correctAnswer: 'O(1)', correct: true, explanation: 'tampered', solution: { approach: 'tampered', stepByStep: [] } } });
  assert.equal(result.status, 201);
  assert.equal(result.body.attempt.correct, false);
  assert.equal(result.body.attempt.correctAnswer, 'O(log n)');
  assert.equal(result.body.attempt.question, 'The worst-case time complexity of binary search on a sorted array is:');
});

test('incorrect answers create a repairable mistake notebook entry', async () => {
  const headers = { 'x-demo-user': 'mistake-learner' };
  const result = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(1)', correct: true } });
  assert.equal(result.status, 201);
  const mistakes = await request('/api/mistakes', { headers });
  assert.equal(mistakes.status, 200);
  assert.equal(mistakes.body.mistakes.length, 1);
  assert.equal(mistakes.body.mistakes[0].correctAnswer, 'O(log n)');
  const repair = await request(`/api/mistakes/${mistakes.body.mistakes[0].id}/repair`, { method: 'POST', headers });
  assert.equal(repair.status, 200);
  assert.equal(repair.body.steps.length, 3);
});

test('adaptive practice prioritizes a repeated weak question', async () => {
  const headers = { 'x-demo-user': 'adaptive-learner' };
  for (let i = 0; i < 2; i += 1) await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(1)', correct: true } });
  const result = await request('/api/practice/adaptive?course=gate-cs&subject=Algorithms', { headers });
  assert.equal(result.status, 200);
  assert.equal(result.body.question.id, 'gate-cse-2021-algo-complexity');
  assert.equal(result.body.strategy, 'repair-repeated-mistake');
});

test('dashboard returns a full intelligence snapshot', async () => {
  const result = await request('/api/dashboard?goal=gate-cs', { headers: { 'x-demo-user': 'dash-learner' } });
  assert.equal(result.status, 200);
  assert.equal(typeof result.body.xp, 'number');
  assert.equal(result.body.level.level >= 1, true);
  assert.equal(result.body.mastery.length > 0, true);
  assert.equal(result.body.topicMastery.length >= 40, true);
  assert.equal(result.body.nextActions.length >= 1, true);
  assert.equal(result.body.insights.length >= 3, true);
  assert.equal(result.body.week.length, 7);
});

test('unified search finds topics and questions', async () => {
  const result = await request('/api/search?q=binary%20search', { headers: { 'x-demo-user': 'search-learner' } });
  assert.equal(result.status, 200);
  assert.equal(result.body.questions.length >= 1, true);
  assert.equal('answer' in result.body.questions[0], false);
});

test('study plan fits the daily budget with ordered blocks', async () => {
  const result = await request('/api/study-plan', { method: 'POST', headers: { 'x-demo-user': 'plan-learner' }, body: { goal: 'gate-cs' } });
  assert.equal(result.status, 200);
  assert.equal(result.body.blocks.length >= 1, true);
  assert.equal(result.body.totalMinutes <= 60, true);
  assert.equal(['steady', 'focused', 'sprint'].includes(result.body.intensity), true);
});

test('spaced flashcards schedule reviews in the future', async () => {
  const headers = { 'x-demo-user': 'srs-learner' };
  const created = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity' } });
  let job: any;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    job = await request(`/api/jobs/${created.body.id}`, { headers });
    if (job.body.status === 'completed') break;
  }
  assert.equal(job.body.status, 'completed');
  const due = await request('/api/flashcards/due', { headers });
  assert.equal(due.status, 200);
  assert.equal(due.body.count >= 4, true);
  const first = due.body.due[0];
  const reviewed = await request('/api/flashcards/review', { method: 'POST', headers, body: { cardKey: first.cardKey, topicId: first.topicId, question: first.question, answer: first.answer, quality: 4 } });
  assert.equal(reviewed.status, 200);
  assert.equal(new Date(reviewed.body.review.nextDueAt).getTime() > Date.now(), true);
});

test('mock exams hide answers then grade with negative marking', async () => {
  const headers = { 'x-demo-user': 'mock-learner' };
  const created = await request('/api/mock-exams', { method: 'POST', headers, body: { course: 'gate-cs', count: 4 } });
  assert.equal(created.status, 201);
  assert.equal(created.body.questions.length, 4);
  assert.equal('answer' in created.body.questions[0], false);
  // Fixture key comes from the server-side bank directly: the HTTP catalog is answer-free now.
  const key = new Map(QUESTION_BANK.map((q: any) => [q.id, q]));
  const qs = created.body.questions;
  const k0: any = key.get(qs[0].id);
  const k1: any = key.get(qs[1].id);
  const correct0 = k0.kind === 'msq' && Array.isArray(k0.answers) ? k0.answers : k0.answer;
  const wrong1 = k1.kind === 'msq'
    ? [(((Array.isArray(k1.answers) ? k1.answers[0] : k1.answer) + 1) % 4)]
    : ((k1.answer + 1) % 4);
  const answers: any = { [qs[0].id]: correct0, [qs[1].id]: wrong1 };
  const submitted = await request(`/api/mock-exams/${created.body.id}/submit`, { method: 'POST', headers, body: { answers } });
  assert.equal(submitted.status, 200);
  // GATE scheme: MSQ misses never leak marks, MCQ misses cost −marks/3.
  const expected = k0.marks - (k1.kind === 'msq' ? 0 : k1.marks / 3);
  assert.ok(Math.abs(submitted.body.result.score - expected) < 0.02);
  assert.equal(submitted.body.result.correct, 1);
  assert.equal(submitted.body.result.wrong, 1);
  assert.equal(submitted.body.result.skipped, 2);
  const mistakes = await request('/api/mistakes', { headers });
  assert.equal(mistakes.body.mistakes.length >= 1, true);
});

test('diagnostic recommends a level and teaches from misses', async () => {
  const quiz = await request('/api/diagnostic', { headers: { 'x-demo-user': 'diag-learner' } });
  assert.equal(quiz.body.questions.length, 5);
  assert.equal('answer' in quiz.body.questions[0], false);
  const graded = await request('/api/diagnostic', { method: 'POST', headers: { 'x-demo-user': 'diag-learner' }, body: { answers: quiz.body.questions.map((q: any) => ({ questionId: q.id, selected: -1 })) } });
  assert.equal(graded.body.score, 0);
  assert.equal(graded.body.recommendedLevel, 'beginner');
  assert.equal(graded.body.breakdown[0].explanation.length > 0, true);
});

test('goals support full lifecycle and profile is editable', async () => {
  const headers = { 'x-demo-user': 'goals-learner' };
  const created = await request('/api/goals', { method: 'POST', headers, body: { type: 'ai-ml' } });
  assert.equal(created.status, 201);
  const patched = await request(`/api/goals/${created.body.id}`, { method: 'PATCH', headers, body: { paused: true } });
  assert.equal(patched.body.paused, true);
  const me = await request('/api/me', { method: 'PATCH', headers, body: { dailyMinutes: 45 } });
  assert.equal(me.body.dailyMinutes, 45);
  const notified = await request('/api/me', { method: 'PATCH', headers, body: { contestNotify: true } });
  assert.equal(notified.body.contestNotify, true, 'contest opt-in persists on the user row');
  const reread = await request('/api/me', { headers });
  assert.equal(reread.body.contestNotify, true);
  // Cover: presets and compressed photos persist; anything else is ignored.
  const cover = await request('/api/me', { method: 'PATCH', headers, body: { profileCover: 'art:sand' } });
  assert.equal(cover.body.profileCover, 'art:sand');
  const reloaded = await request('/api/me', { headers });
  assert.equal(reloaded.body.profileCover, 'art:sand');
  const rejected = await request('/api/me', { method: 'PATCH', headers, body: { profileCover: 'javascript:alert(1)' } });
  assert.equal(rejected.body.profileCover, 'art:sand');
  const cleared = await request('/api/me', { method: 'PATCH', headers, body: { profileCover: null } });
  assert.equal(cleared.body.profileCover, null);
  const removed = await request(`/api/goals/${created.body.id}`, { method: 'DELETE', headers });
  assert.equal(removed.status, 204);
});

test('doubts get guided help even when the runtime is offline', async () => {
  const result = await request('/api/doubt', { method: 'POST', headers: { 'x-demo-user': 'doubt-learner' }, body: { question: 'Why does binary search need sorted input?' } });
  assert.equal(result.status, 200);
  assert.match(result.body.answer, /restate|invariant/i);
});

test('analytics and achievements summarize the week', async () => {
  const headers = { 'x-demo-user': 'stats-learner' };
  const weekly = await request('/api/analytics/weekly', { headers });
  assert.equal(weekly.body.days.length, 7);
  const badges = await request('/api/achievements', { headers });
  assert.equal(badges.body.total, 19);
  assert.equal(badges.body.achievements.some((a: any) => a.id === 'first-steps'), true);
});

test('metrics expose platform counters (token-gated, item 3)', async () => {
  const closed = await request('/api/metrics');
  assert.equal(closed.status, 404, 'metrics route is closed while METRICS_TOKEN is unset');
  const previous = process.env.METRICS_TOKEN;
  process.env.METRICS_TOKEN = 'test-metrics-token-0123456789';
  try {
    const result = await request('/api/metrics', { headers: { 'x-metrics-token': 'test-metrics-token-0123456789' } });
    assert.equal(result.body.ok, true);
    assert.equal(typeof result.body.jobsCreated, 'number');
  } finally {
    if (previous === undefined) delete process.env.METRICS_TOKEN; else process.env.METRICS_TOKEN = previous;
  }
});

test('universes expose all learning worlds with counts', async () => {
  const result = await request('/api/universes');
  assert.equal(result.status, 200);
  assert.equal(result.body.universes.length, 3);
  for (const u of result.body.universes) {
    assert.equal(typeof u.goal, 'string');
    assert.equal(u.topics > 0, true);
    assert.equal(u.modules > 0, true);
  }
});
test('lesson nav links prev/next within a universe', async () => {
  const catalog = await request('/api/curriculum/gate-cs');
  const first = catalog.body.topics[0];
  const nav = await request(`/api/lesson/gate-cs/${first.id}/nav`);
  assert.equal(nav.status, 200);
  assert.equal(nav.body.index, 0);
  assert.equal(nav.body.prev, null);
  assert.equal(typeof nav.body.next.topicId, 'string');
  const missing = await request('/api/lesson/gate-cs/nope/nav');
  assert.equal(missing.status, 404);
});
test('daily challenge is deterministic within a day', async () => {
  const a = await request('/api/challenge/daily?goal=gate-cs');
  const b = await request('/api/challenge/daily?goal=gate-cs');
  assert.equal(a.status, 200);
  assert.equal(a.body.question.id, b.body.question.id);
  assert.equal(a.body.question.answer, undefined);
  assert.equal(typeof a.body.topicId, 'string');
});
test('notes round-trip per learner and topic', async () => {
  const headers = { 'x-demo-user': 'notes-learner' };
  const saved = await request('/api/notes/algo-complexity', { method: 'PUT', headers, body: { text: 'invariant first' } });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.text, 'invariant first');
  const loaded = await request('/api/notes/algo-complexity', { headers });
  assert.equal(loaded.body.text, 'invariant first');
  const missing = await request('/api/notes/nope', { headers });
  assert.equal(missing.status, 200);
  assert.equal(missing.body.text, '');
});
test('authored local chapters are topic-specific, instant, and honestly labeled', async () => {
  const { buildLocalPack } = await import('./localPack.js');
  const { getTopic, catalogs } = await import('./curriculum.js');
  const topic = getTopic('algo-complexity')!;
  const pack = buildLocalPack('algo-complexity', topic, 'standard');
  assert.equal(pack.local, true);
  assert.equal(pack.authored, true);
  assert.equal(pack.verification.evidenceMode, 'authored-curriculum');
  assert.equal(pack.verification.status, 'local');
  assert.equal(pack.verification.fallbackReason, '');
  assert.equal(pack.quiz.length >= 4, true);
  assert.equal(pack.codeExamples.length >= 1, true);
  assert.equal(pack.diagrams.length >= 1, true);
  assert.equal(pack.notes.sections.length >= 9, true, 'definition + foundations + concepts + worked + exam + recap + revision');
  assert.equal(pack.readingMinutes > 0, true);
  assert.match(pack.notes.sections[0].heading, /Definition and scope/);
  assert.match(pack.notes.sections[0].body, /complexity/i);
  assert.doesNotMatch(pack.notes.sections[0].body, /learning objectives|mental model/i);
  assert.match(pack.notes.sections.at(-1).heading, /Revision schedule/);

  const deep = buildLocalPack('algo-complexity', topic, 'deep');
  assert.equal(deep.quiz.length >= pack.quiz.length, true);
  assert.equal(deep.pyqs.length >= pack.pyqs.length, true);

  const node = getTopic('web-dev-backend-with-node-js-node-js-runtime')!;
  const nodePack = buildLocalPack(node.id, node, 'standard');
  assert.match(nodePack.notes.sections[0].body, /event.?loop/i);
  assert.equal(nodePack.authored, true);

  // Coverage: every curriculum topic resolves to an authored pack.
  for (const curriculum of Object.values(catalogs)) {
    for (const current of curriculum) {
      const local = buildLocalPack(current.id, current, 'eli5');
      assert.equal(local.authored, true, `${current.id} is authored`);
      assert.equal(local.verification.status, 'local');
      assert.equal(local.notes.sections.some((section: any) => /Revision schedule/.test(section.heading)), true, `${current.id} ends with the revision schedule`);
      assert.ok(local.cheatSheet.length >= 6, `${current.id} has a real cheat sheet`);
    }
  }
});
test('token auth round-trips and login codes are single-use', async () => {
  const { issueToken, verifyToken, issueLoginCode, redeemLoginCode, bearerFromHeader } = await import('./auth.js');
  const token = issueToken('user-1');
  assert.equal(verifyToken(token), 'user-1');
  assert.equal(verifyToken('bogus'), null);
  assert.equal(bearerFromHeader('Bearer abc123'), 'abc123');
  assert.equal(bearerFromHeader(undefined), null);
  const code = issueLoginCode('user-1');
  assert.equal(redeemLoginCode(code), 'user-1');
  assert.equal(redeemLoginCode(code), null);
});

test('refresh tokens rotate once and a replayed token revokes the family', async () => {
  const { issueLoginCode } = await import('./auth.js');
  await request('/api/session', { headers: { 'x-demo-user': 'refresh-learner' } });
  const exchanged = await request('/api/auth/exchange', { method: 'POST', body: { code: issueLoginCode('refresh-learner') } });
  assert.equal(exchanged.status, 200);
  assert.equal(typeof exchanged.body.accessToken, 'string');
  assert.equal(typeof exchanged.body.refreshToken, 'string');
  const first = exchanged.body.refreshToken;

  const rotated = await request('/api/auth/refresh', { method: 'POST', body: { refreshToken: first } });
  assert.equal(rotated.status, 200);
  assert.notEqual(rotated.body.refreshToken, first, 'every use rotates the token');
  const session = await request('/api/session', { headers: { authorization: `Bearer ${rotated.body.accessToken}` } });
  assert.equal(session.body.user.id, 'refresh-learner');

  const replay = await request('/api/auth/refresh', { method: 'POST', body: { refreshToken: first } });
  assert.equal(replay.status, 401);
  assert.equal(replay.body.code, 'REFRESH_REUSED', 'a replayed refresh token is detected');
  const afterRevoke = await request('/api/auth/refresh', { method: 'POST', body: { refreshToken: rotated.body.refreshToken } });
  assert.equal(afterRevoke.status, 401);
  assert.equal(afterRevoke.body.code, 'REFRESH_REVOKED', 'reuse revoked the whole family');
  const dead = await request('/api/session', { headers: { authorization: `Bearer ${rotated.body.accessToken}` } });
  assert.equal(dead.status, 401, 'access tokens of the revoked family stop working');
});

test('logout revokes the refresh session even without a bearer', async () => {
  const { issueLoginCode } = await import('./auth.js');
  await request('/api/session', { headers: { 'x-demo-user': 'logout-refresh' } });
  const exchanged = await request('/api/auth/exchange', { method: 'POST', body: { code: issueLoginCode('logout-refresh') } });
  const refreshToken = exchanged.body.refreshToken;
  const logout = await request('/auth/logout', { method: 'POST', body: { refreshToken } });
  assert.equal(logout.status, 204);
  const refresh = await request('/api/auth/refresh', { method: 'POST', body: { refreshToken } });
  assert.equal(refresh.status, 401);
  const session = await request('/api/session', { headers: { authorization: `Bearer ${exchanged.body.accessToken}` } });
  assert.equal(session.status, 401, 'the access token is revoked with the session');
});

test('parallel refresh replays rotate at most once', async () => {
  const { issueLoginCode } = await import('./auth.js');
  await request('/api/session', { headers: { 'x-demo-user': 'refresh-race' } });
  const exchanged = await request('/api/auth/exchange', { method: 'POST', body: { code: issueLoginCode('refresh-race') } });
  const token = exchanged.body.refreshToken;
  const [first, second] = await Promise.all([
    request('/api/auth/refresh', { method: 'POST', body: { refreshToken: token } }),
    request('/api/auth/refresh', { method: 'POST', body: { refreshToken: token } }),
  ]);
  const statuses = [first.status, second.status].sort();
  assert.deepEqual(statuses, [200, 401], JSON.stringify([first.body, second.body]));
});

test('access tokens expire and refresh tokens are not bearers', async () => {
  const { issueToken, verifyToken, issueRefreshToken, verifyRefreshToken } = await import('./auth.js');
  assert.equal(verifyToken(issueToken('expiry-user', 0, -1000)), null, 'an expired access token is rejected');
  assert.equal(verifyRefreshToken(issueRefreshToken('expiry-user', 'sid-1', 0, -1000)), null, 'an expired refresh token is rejected');
  const liveRefresh = issueRefreshToken('expiry-user', 'sid-1');
  assert.equal(verifyToken(liveRefresh), null, 'refresh tokens are not bearer tokens');
  assert.equal(verifyRefreshToken(liveRefresh)?.sid, 'sid-1');
});
test('topic jobs accept an explanation depth', async () => {
  const headers = { 'x-demo-user': 'depth-learner' };
  const created = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity', depth: 'eli5' } });
  assert.equal(created.status, 202);
  let result: any;
  for (let attempt = 0; attempt < 20; attempt += 1) { await new Promise((r) => setTimeout(r, 100)); result = await request(`/api/jobs/${created.body.id}`, { headers }); if (result.body.status === 'completed') break; }
  assert.equal(result.body.status, 'completed');
  assert.equal(result.body.package.depth, 'eli5');
});

test('generation mode is strict, persisted with the authored manifest, and defaults to complete chapter', async () => {
  const headers = { 'x-demo-user': 'mode-learner' };
  const invalid = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity', generationMode: 'compact' } });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.code, 'BAD_GENERATION_MODE');
  const invalidLevel = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity', readingLevel: 'expert' } });
  assert.equal(invalidLevel.status, 400);
  assert.equal(invalidLevel.body.code, 'BAD_READING_LEVEL');

  const created = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity', generationMode: 'quick_revision', readingLevel: 'advanced' } });
  assert.equal(created.status, 202);
  assert.equal(created.body.generationMode, 'quick_revision');
  assert.equal(created.body.readingLevel, 'advanced');
  assert.equal(created.body.depth, 'eli5', 'legacy depth stays populated for older clients');
  assert.equal(created.body.manifest.mode, 'quick_revision');
  assert.equal(created.body.manifest.summary, true);
  assert.ok(created.body.manifest.sections.length >= 4);

  const completeJob = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity' } });
  assert.equal(completeJob.body.generationMode, 'complete_chapter');
  assert.equal(completeJob.body.manifest.wordFloor, completeJob.body.manifest.sourceWordCount, 'complete mode floors at source parity');
  const manifestIds = completeJob.body.manifest.sections.map((section: any) => section.id);
  assert.ok(manifestIds.includes('code-walkthrough'), 'authored code is covered');
  assert.ok(manifestIds.includes('visual-map'), 'authored diagrams are covered');
  assert.ok(manifestIds.includes('cheat-sheet'), 'the authored cheat sheet is covered');

  const legacy = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity', depth: 'deep' } });
  assert.equal(legacy.body.generationMode, 'deep_mastery');
  assert.equal(legacy.body.manifest.mode, 'deep_mastery');
  assert.ok(legacy.body.manifest.sections.length > created.body.manifest.sections.length);

  const rejectedDepth = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity', depth: 'ultra' } });
  assert.equal(rejectedDepth.status, 400, 'an explicit invalid legacy depth is not silently downgraded');
});

test('planned-scope preview reflects mode and reading level before generation', async () => {
  const complete = await request('/api/learning/plan?topicId=algo-complexity');
  assert.equal(complete.status, 200);
  assert.equal(complete.body.generationMode, 'complete_chapter');
  assert.equal(complete.body.available, true);
  assert.ok(complete.body.manifest.sections.length >= 10);
  assert.equal(complete.body.manifest.wordFloor, complete.body.manifest.sourceWordCount, 'complete preview declares source parity');
  const quick = await request('/api/learning/plan?topicId=algo-complexity&generationMode=quick_revision&readingLevel=advanced');
  assert.equal(quick.body.generationMode, 'quick_revision');
  assert.equal(quick.body.readingLevel, 'advanced');
  assert.equal(quick.body.summary, true);
  assert.equal(quick.body.sectionCount, 4);
  assert.equal(quick.body.wordFloor, 600);
  const invalid = await request('/api/learning/plan?topicId=algo-complexity&generationMode=compact');
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.code, 'BAD_GENERATION_MODE');
  const unknown = await request('/api/learning/plan?topicId=not-a-topic');
  assert.equal(unknown.status, 400);
});

test('editions preserve the authored baseline, append versions, and support rollback + compare', async () => {
  const headers = { 'x-demo-user': 'edition-learner' };
  const created = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity' } });
  assert.equal(created.status, 202);
  const settled = await waitForJob(created.body.id, headers);
  assert.equal(settled.status, 'completed');

  const history = await request('/api/learning/editions/algo-complexity', { headers });
  assert.equal(history.status, 200);
  const baseline = history.body.editions.find((edition: any) => edition.kind === 'authored_baseline');
  assert.ok(baseline, 'the authored edition is preserved before any generated one');
  assert.equal(baseline.id, 'authored:algo-complexity:v1');
  assert.equal(baseline.version, 1);
  const active = history.body.editions.find((edition: any) => edition.active);
  assert.ok(active, 'a generated edition became active');
  assert.notEqual(active.id, baseline.id);
  assert.equal(active.parentEditionId, baseline.id);
  assert.equal(history.body.activeEditionId, active.id);
  assert.equal(history.body.editions.every((edition: any) => edition.package === undefined), true, 'history ships metadata only');

  const content = await request('/api/learning/content/algo-complexity', { headers });
  assert.equal(content.body.editionId, active.id);

  const compare = await request(`/api/learning/editions/algo-complexity/compare?from=${encodeURIComponent(baseline.id)}&to=${encodeURIComponent(active.id)}`, { headers });
  assert.equal(compare.status, 200);
  assert.equal(compare.body.from.id, baseline.id);
  assert.equal(compare.body.to.id, active.id);
  assert.ok(compare.body.words.to > 0);

  const rolledBack = await request(`/api/learning/editions/algo-complexity/${encodeURIComponent(baseline.id)}/activate`, { method: 'POST', headers, body: {} });
  assert.equal(rolledBack.status, 200);
  assert.equal(rolledBack.body.activeEditionId, baseline.id);
  const afterRollback = await request('/api/learning/content/algo-complexity', { headers });
  assert.equal(afterRollback.body.editionId, baseline.id);
  assert.equal(afterRollback.body.authored, true);

  const foreign = await request(`/api/learning/editions/algo-complexity/${encodeURIComponent(baseline.id)}`, { headers: { 'x-demo-user': 'edition-thief' } });
  assert.equal(foreign.status, 404, 'editions are owner-scoped');

  // A new regeneration is versioned from the ACTIVE edition, not always the
  // authored baseline.
  const regen = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity', regenerate: true } });
  assert.equal(regen.status, 202);
  assert.equal(regen.body.sourceEditionId, baseline.id, 'after rollback the source is the active authored edition');
});

test('effective config reports non-secret settings and never echoes secrets', async () => {
  const result = await request('/api/config/effective', { headers: { 'x-demo-user': 'config-learner' } });
  assert.equal(result.status, 200);
  assert.equal(result.body.generation.defaultMode, 'complete_chapter');
  assert.deepEqual(result.body.generation.modes, ['complete_chapter', 'quick_revision', 'deep_mastery']);
  assert.deepEqual(result.body.generation.readingLevels, ['beginner', 'intermediate', 'advanced']);
  assert.equal(result.body.generation.legacyDepthToMode.eli5, 'quick_revision');
  assert.equal(typeof result.body.timeouts.runtimeMaxWaitMs, 'number');
  assert.equal(result.body.curriculum.topics, 299);
  const serialized = JSON.stringify(result.body);
  const sessionSecret = process.env.SESSION_SECRET || 'development-only-session-secret';
  assert.equal(serialized.includes(sessionSecret), false, 'session secret is never serialized');
  assert.equal(serialized.includes('apiKey'), false);
});

// --------------------------------------------------- universe switching + auth

test('login codes exchange for a bearer token that authenticates later requests', async () => {
  const { issueLoginCode } = await import('./auth.js');
  await request('/api/session', { headers: { 'x-demo-user': 'token-learner' } });
  const code = issueLoginCode('token-learner');
  const exchanged = await request('/api/auth/exchange', { method: 'POST', body: { code } });
  assert.equal(exchanged.status, 200);
  assert.equal(typeof exchanged.body.token, 'string');
  const session = await request('/api/session', { headers: { authorization: `Bearer ${exchanged.body.token}` } });
  assert.equal(session.body.user.id, 'token-learner');
  const replay = await request('/api/auth/exchange', { method: 'POST', body: { code } });
  assert.equal(replay.status, 401, 'a login code must only work once');
});

test('switching the learning universe persists on the account', async () => {
  const headers = { 'x-demo-user': 'universe-learner' };
  const switched = await request('/api/me', { method: 'PATCH', headers, body: { activeGoal: 'ai-ml' } });
  assert.equal(switched.status, 200);
  assert.equal(switched.body.activeGoal, 'ai-ml');
  assert.equal(switched.body.goals.some((g: any) => g.type === 'ai-ml'), true);
  const reloaded = await request('/api/me', { headers });
  assert.equal(reloaded.body.activeGoal, 'ai-ml');
  const invalid = await request('/api/me', { method: 'PATCH', headers, body: { activeGoal: 'astrology' } });
  assert.equal(invalid.status, 400);
});

// --------------------------------------------------------- specialist answers

test('doubts answer the concept asked instead of a similar-looking PYQ', async () => {
  const savedKey = process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  try {
    const result = await request('/api/doubt', {
      method: 'POST', headers: { 'x-demo-user': 'doubt-concept' },
      body: { question: 'Why does binary search need sorted input?' },
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.provider, 'local-guide');
    assert.match(result.body.answer, /total order|discards half/i, 'must explain the actual concept');
    assert.equal(result.body.answer.includes('Option by option'), false, 'must not answer a different question');
  } finally {
    if (savedKey !== undefined) process.env.OPENROUTER_API_KEY = savedKey;
  }
});

// ------------------------------------------------------------- reading room

test('reading room returns curated resources scoped to a universe', async () => {
  const gate = await request('/api/resources?goal=gate-cs');
  assert.equal(gate.status, 200);
  assert.equal(gate.body.goal, 'gate-cs');
  assert.ok(gate.body.resources.length >= 10, 'GATE universe has a real shelf');
  assert.ok(gate.body.modules.length >= 8, 'module list mirrors the live syllabus');
  const web = await request('/api/resources?goal=web-dev');
  const ai = await request('/api/resources?goal=ai-ml');
  assert.equal(web.body.goal, 'web-dev');
  assert.equal(ai.body.goal, 'ai-ml');
  assert.ok(web.body.resources.length >= 10 && ai.body.resources.length >= 10);
  const webIds = new Set(web.body.resources.map((r: any) => r.id));
  const aiIds = new Set(ai.body.resources.map((r: any) => r.id));
  const gateIds = new Set(gate.body.resources.map((r: any) => r.id));
  assert.ok([...webIds].every((id) => !gateIds.has(id)), 'shelves differ per universe');
  assert.ok([...aiIds].every((id) => !gateIds.has(id)), 'shelves differ per universe');
});

test('reading room filters by module and search text', async () => {
  const byModule = await request('/api/resources?goal=ai-ml&module=Deep%20Learning');
  assert.equal(byModule.status, 200);
  assert.ok(byModule.body.resources.length >= 1);
  assert.ok(byModule.body.resources.every((r: any) => r.modules.includes('Deep Learning')));
  const byQuery = await request('/api/resources?goal=web-dev&q=react');
  assert.equal(byQuery.status, 200);
  assert.ok(byQuery.body.resources.length >= 1);
  assert.ok(byQuery.body.resources.every((r: any) =>
    `${r.title} ${r.publisher} ${r.blurb} ${r.modules.join(' ')}`.toLowerCase().includes('react')));
});

// ------------------------------------------------- regeneration guarantees

async function waitForJob(id: string, headers: any) {
  for (let i = 0; i < 60; i += 1) {
    const job = await request(`/api/jobs/${id}`, { headers });
    if (['completed', 'failed'].includes(job.body.status)) return job.body;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('job did not settle');
}

test('first generation still falls back to the local kit when the runtime is offline', async () => {
  const headers = { 'x-demo-user': 'regen-fresh' };
  const created = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-complexity', depth: 'standard' } });
  assert.equal(created.status, 202);
  const settled = await waitForJob(created.body.id, headers);
  assert.equal(settled.status, 'completed', 'a brand-new topic still gets a kit offline');
  assert.ok(settled.package, 'fallback package is attached');
});

test('regeneration fails loudly and keeps the saved kit when the runtime is offline', async () => {
  const headers = { 'x-demo-user': 'regen-keeper' };
  const first = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-sorting', depth: 'standard' } });
  const settled = await waitForJob(first.body.id, headers);
  assert.equal(settled.status, 'completed');
  const saved = await request('/api/learning/content/algo-sorting', { headers });
  assert.equal(saved.status, 200, 'kit is stored after first generation');

  const regen = await request('/api/jobs', { method: 'POST', headers, body: { topicId: 'algo-sorting', depth: 'standard', regenerate: true } });
  assert.equal(regen.status, 202);
  assert.equal(regen.body.regenerate, true);
  assert.equal(regen.body.hadContent, true);
  const regenSettled = await waitForJob(regen.body.id, headers);
  assert.equal(regenSettled.status, 'failed', 'offline regen must fail instead of overwriting');
  assert.match(regenSettled.message, /kept untouched/i);

  const after = await request('/api/learning/content/algo-sorting', { headers });
  assert.equal(after.status, 200);
  assert.deepEqual(after.body, saved.body, 'the saved kit is byte-identical after a failed regen');
});

test('a missing authored lesson fails loudly instead of fabricating one', async () => {
  const { buildLocalPack } = await import('./localPack.js');
  const { getTopic } = await import('./curriculum.js');
  assert.throws(
    () => buildLocalPack('gate-cs-algorithms-this-topic-does-not-exist', getTopic('algo-complexity')!, 'standard'),
    /No authored lesson registered/,
  );
});

// ------------------------------------------------------- discussions removed (Phase 4)

test('discussion routes are gone (404)', async () => {
  const headers = { 'x-demo-user': 'phase4-removed' };
  const feed = await request('/api/discussions');
  assert.equal(feed.status, 404);
  const created = await request('/api/discussions', { method: 'POST', headers, body: { kind: 'doubt', title: 'should be gone', body: 'the community surface was removed in Phase 4' } });
  assert.equal(created.status, 404);
  for (const suffix of ['upvote', 'comments', 'resolve']) {
    const result = await request(`/api/discussions/some-post/${suffix}`, { method: 'POST', headers, body: { body: 'gone' } });
    assert.equal(result.status, 404, `${suffix} route should be gone`);
  }
});

test('dashboard XP freeze: a pre-existing stored discussion still counts', async () => {
  const authorId = 'xp-freeze-learner';
  const now = new Date().toISOString();
  // Item 14: the discussions write path is deleted; legacy rows survive
  // only as data for the XP backfill fold. Seed one directly into the
  // retained legacy store (Memory map) as a pre-deletion row would sit.
  (store as any).discussions.set('phase4-xp-freeze-post', {
    id: 'phase4-xp-freeze-post', kind: 'doubt', authorId, authorName: 'XP Freeze',
    title: 'Stored before removal', body: 'Pre-existing stored discussion.',
    upvoterIds: ['voter-a', 'voter-b', 'voter-c'], seededVotes: 2, comments: [],
    isResolved: false, createdAt: now, updatedAt: now,
  });
  const headers = { 'x-demo-user': authorId };
  const dashboard = await request('/api/dashboard?goal=gate-cs', { headers });
  assert.equal(dashboard.status, 200);
  // (3 upvoters + 2 seeded votes) * 2 XP each; a fresh user has no other XP sources.
  assert.equal(dashboard.body.xp, 10);
});

// --------------------------------------------------------------- guest mode

test('guest reads are public, curated and never persisted', async () => {
  const saved = process.env.AUTH_MODE;
  process.env.AUTH_MODE = 'google';
  try {
    const session = await request('/api/session');
    assert.equal(session.status, 401);
    const pack = await request('/api/learning/content/algo-complexity');
    assert.equal(pack.status, 200);
    assert.equal(pack.body.guest, true);
    assert.equal(pack.body.notes.sections.length >= 5, true);
    const feed = await request('/api/discussions');
    assert.equal(feed.status, 404, 'the discussion surface was removed in Phase 4');
    const created = await request('/api/discussions', { method: 'POST', body: { kind: 'doubt', title: 'guest post attempt', body: 'should be rejected' } });
    assert.equal(created.status, 404);
  } finally {
    if (saved === undefined) delete process.env.AUTH_MODE; else process.env.AUTH_MODE = saved;
  }
});

test('authenticated learners without a saved kit get the authored chapter, never persisted', async () => {
  const headers = { 'x-demo-user': 'baseline-reader' };
  const pack = await request('/api/learning/content/algo-sorting', { headers });
  assert.equal(pack.status, 200);
  assert.equal(pack.body.local, true);
  assert.equal(pack.body.authored, true);
  assert.equal(pack.body.verification.evidenceMode, 'authored-curriculum');
  assert.equal(pack.body.verification.status, 'local');
  const list = await request('/api/learning/content', { headers });
  assert.equal(list.body.content.some((item: any) => item.topicId === 'algo-sorting'), false, 'baseline reads are never persisted');
});

// ------------------------------------- progress preservation (regression)

test('finishing a lesson merges progress instead of wiping practice history', async () => {
  const headers = { 'x-demo-user': 'merge-learner' };
  // Build practice history on the topic first.
  await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(1)' } });
  await request('/api/flashcards/review', { method: 'POST', headers, body: { cardKey: 'algo-complexity:manual', topicId: 'algo-complexity', question: 'Q?', answer: 'A.', quality: 4 } });
  const before = await request('/api/learning/content', { headers });
  const row = before.body.progress.find((item: any) => item.topicId === 'algo-complexity');
  assert.equal(row.solvedQuestions, 1);
  assert.equal(row.attempts.length, 1);
  assert.equal(row.reviewedFlashcards, 1);

  // Completing the lesson (or a job finishing) must not erase it.
  const completed = await request('/api/learning/progress', { method: 'POST', headers, body: { topicId: 'algo-complexity', completed: true } });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.completed, true);
  assert.equal(completed.body.solvedQuestions, 1);
  assert.equal(completed.body.reviewedFlashcards, 1);
  assert.equal(completed.body.attempts.length, 1);
});

test('an explicit progress update can still set counters it owns', async () => {
  const headers = { 'x-demo-user': 'merge-explicit' };
  const saved = await request('/api/learning/progress', { method: 'POST', headers, body: { topicId: 'algo-graphs', solvedQuestions: 3, reviewedFlashcards: 2 } });
  assert.equal(saved.body.solvedQuestions, 3);
  assert.equal(saved.body.reviewedFlashcards, 2);
});

// --------------------------------------------------- Swarm Chat sessions

test('chat sessions are owner-scoped and persist the learner question', async () => {
  const headers = { 'x-demo-user': 'chat-learner' };
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: { topicId: 'algo-complexity' } });
  assert.equal(created.status, 201);
  assert.equal(created.body.mode, 'coach');
  assert.equal(created.body.messages.length, 0);

  // Runtime and model are both offline in tests: the stream still answers with
  // an error event and the learner's message is saved, never lost.
  const streamed = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: 'Why is binary search O(log n)?', mode: 'coach' } });
  assert.equal(streamed.status, 200);
  assert.match(streamed.raw, /event: (error|text_delta|done)/);
  const reloaded = await request(`/api/chat/sessions/${created.body.id}`, { headers });
  assert.equal(reloaded.body.messages[0].role, 'user');
  assert.equal(reloaded.body.messages[0].content, 'Why is binary search O(log n)?');
  assert.equal(reloaded.body.title.startsWith('Why is binary search'), true);

  const others = await request(`/api/chat/sessions/${created.body.id}`, { headers: { 'x-demo-user': 'someone-else' } });
  assert.equal(others.status, 404, 'a chat is private to its owner');

  const listed = await request('/api/chat/sessions', { headers });
  assert.equal(listed.body.sessions.some((session: any) => session.id === created.body.id), true);
  const removed = await request(`/api/chat/sessions/${created.body.id}`, { method: 'DELETE', headers });
  assert.equal(removed.status, 204);
});

test('a chat rejects an unknown topic and an empty message', async () => {
  const headers = { 'x-demo-user': 'chat-guard' };
  const badTopic = await request('/api/chat/sessions', { method: 'POST', headers, body: { topicId: 'not-a-topic' } });
  assert.equal(badTopic.status, 400);
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const empty = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: '   ' } });
  assert.equal(empty.status, 400);
});

// ------------------------------------------------------- chat attachments

test('chat attachments stage text with extracted preview metadata', async () => {
  const headers = { 'x-demo-user': 'attach-happy' };
  const text = '# Binary search\nHalve the range each step.';
  const result = await request('/api/chat/attachments', { method: 'POST', headers, body: { name: 'notes.md', mime: 'text/markdown', dataBase64: Buffer.from(text).toString('base64') } });
  assert.equal(result.status, 201);
  assert.equal(result.body.kind, 'text');
  assert.equal(result.body.size, Buffer.byteLength(text));
  assert.equal(result.body.extractedChars, text.length);
  assert.equal(result.body.preview.startsWith('# Binary search'), true);
  assert.equal(result.body.image, null);
  assert.equal(result.body.id.startsWith('att_'), true);
  assert.equal(new Date(result.body.expiresAt).getTime() > Date.now() + 3_600_000, true);
});

test('chat attachments accept a PNG and report its dimensions', async () => {
  const headers = { 'x-demo-user': 'attach-image' };
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const result = await request('/api/chat/attachments', { method: 'POST', headers, body: { name: 'diagram.png', mime: 'image/png', dataBase64: png } });
  assert.equal(result.status, 201);
  assert.equal(result.body.kind, 'image');
  assert.equal(result.body.extractedChars, 0);
  assert.equal(result.body.image.width, 1);
  assert.equal(result.body.image.height, 1);
  assert.equal(result.body.image.dataUrl.startsWith('data:image/png;base64,'), true);
});

test('chat attachments reject pdf, zip and exe by type', async () => {
  const headers = { 'x-demo-user': 'attach-types' };
  const cases: Array<[string, string, Buffer]> = [
    ['slides.pdf', 'application/pdf', Buffer.from('%PDF-1.4 fake')],
    ['bundle.zip', 'application/zip', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00])],
    ['app.exe', 'application/x-msdownload', Buffer.from([0x4d, 0x5a, 0x00, 0x00])],
  ];
  for (const [name, mime, bytes] of cases) {
    const result = await request('/api/chat/attachments', { method: 'POST', headers, body: { name, mime, dataBase64: bytes.toString('base64') } });
    assert.equal(result.status, 400, name);
    assert.equal(result.body.code, 'ATTACHMENT_TYPE_NOT_ALLOWED', name);
  }
});

test('chat attachments reject oversize decoded text beyond the scoped parser', async () => {
  const headers = { 'x-demo-user': 'attach-oversize' };
  const result = await request('/api/chat/attachments', { method: 'POST', headers, body: { name: 'big.txt', mime: 'text/plain', dataBase64: Buffer.from('a'.repeat(1_500_000)).toString('base64') } });
  assert.equal(result.status, 400);
  assert.equal(result.body.code, 'ATTACHMENT_TOO_LARGE');
});

test('chat attachments reject corrupt base64 and bad image magic', async () => {
  const headers = { 'x-demo-user': 'attach-corrupt' };
  for (const body of [
    { name: 'notes.txt', mime: 'text/plain', dataBase64: 'data:text/plain;base64,aGVsbG8=' },
    { name: 'notes.txt', mime: 'text/plain', dataBase64: 'not!base64!!' },
    { name: 'fake.png', mime: 'image/png', dataBase64: Buffer.from('hello, not a png').toString('base64') },
  ]) {
    const result = await request('/api/chat/attachments', { method: 'POST', headers, body });
    assert.equal(result.status, 400, body.name);
    assert.equal(result.body.code, 'ATTACHMENT_CORRUPT', body.name);
  }
});

test('chat messages reject foreign or expired attachment ids', async () => {
  const headers = { 'x-demo-user': 'attach-owner' };
  const staged = await request('/api/chat/attachments', { method: 'POST', headers, body: { name: 'mine.txt', mime: 'text/plain', dataBase64: Buffer.from('my notes').toString('base64') } });
  assert.equal(staged.status, 201);
  const foreignHeaders = { 'x-demo-user': 'attach-thief' };
  const foreignSession = await request('/api/chat/sessions', { method: 'POST', headers: foreignHeaders, body: {} });
  const foreign = await request(`/api/chat/sessions/${foreignSession.body.id}/messages`, { method: 'POST', headers: foreignHeaders, body: { content: 'hi', attachmentIds: [staged.body.id] } });
  assert.equal(foreign.status, 400);
  assert.equal(foreign.body.code, 'ATTACHMENT_NOT_FOUND');

  const { store } = await import('./server.js');
  const past = new Date(Date.now() - 1000).toISOString();
  await store.saveChatAttachment({ id: 'att_expired_test', ownerId: 'attach-owner', name: 'old.txt', kind: 'text', mime: 'text/plain', size: 3, extractedText: 'old', extractedChars: 3, createdAt: past, expiresAt: past } as any);
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const expired = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: 'hi', attachmentIds: ['att_expired_test'] } });
  assert.equal(expired.status, 400);
  assert.equal(expired.body.code, 'ATTACHMENT_NOT_FOUND');
});

test('chat message with attachment and tutorial persists refs and consumes staging', async () => {
  const headers = { 'x-demo-user': 'attach-msg' };
  const staged = await request('/api/chat/attachments', { method: 'POST', headers, body: { name: 'notes.txt', mime: 'text/plain', dataBase64: Buffer.from('Invariant: the answer stays in range.').toString('base64') } });
  assert.equal(staged.status, 201);
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const sent = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: 'Explain my attached notes', attachmentIds: [staged.body.id], tutorialIds: ['algo-complexity'] } });
  assert.equal(sent.status, 200);
  const reloaded = await request(`/api/chat/sessions/${created.body.id}`, { headers });
  const userMessage = reloaded.body.messages.find((message: any) => message.role === 'user');
  assert.equal(userMessage.attachments[0].name, 'notes.txt');
  assert.equal(userMessage.attachments[0].extractedChars > 0, true);
  assert.equal(userMessage.tutorials[0].topicId, 'algo-complexity');
  assert.equal(typeof userMessage.tutorials[0].title === 'string' && userMessage.tutorials[0].title.length > 0, true);
  assert.equal('excerpt' in userMessage.tutorials[0], false, 'only tutorial refs persist, never excerpts');
  const reused = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: 'again', attachmentIds: [staged.body.id] } });
  assert.equal(reused.status, 400);
  assert.equal(reused.body.code, 'ATTACHMENT_NOT_FOUND', 'staging rows are consumed on send');
});

test('chat regenerate replays the last user message without duplicating it', async () => {
  const headers = { 'x-demo-user': 'chat-regen' };
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const fresh = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { regenerate: true } });
  assert.equal(fresh.status, 400, 'nothing to regenerate in an empty chat');
  const sent = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: 'Why is binary search O(log n)?' } });
  assert.equal(sent.status, 200);
  const regenerated = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { regenerate: true } });
  assert.equal(regenerated.status, 200);
  const reloaded = await request(`/api/chat/sessions/${created.body.id}`, { headers });
  const users = reloaded.body.messages.filter((message: any) => message.role === 'user');
  assert.equal(users.length, 1, 'regenerate must not duplicate the user message');
  assert.equal(users[0].content, 'Why is binary search O(log n)?');
});

test('chat allows empty content only with an attachment or a tutorial', async () => {
  const headers = { 'x-demo-user': 'chat-empty-content' };
  const staged = await request('/api/chat/attachments', { method: 'POST', headers, body: { name: 'q.txt', mime: 'text/plain', dataBase64: Buffer.from('What breaks here?').toString('base64') } });
  assert.equal(staged.status, 201);
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const withAttachment = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: '', attachmentIds: [staged.body.id] } });
  assert.equal(withAttachment.status, 200);
  const reloaded = await request(`/api/chat/sessions/${created.body.id}`, { headers });
  const userMessage = reloaded.body.messages.find((message: any) => message.role === 'user');
  assert.equal(userMessage.content, '');
  assert.equal(userMessage.attachments[0].name, 'q.txt');
  const without = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: '   ' } });
  assert.equal(without.status, 400);
  const withTutorial = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: '', tutorialIds: ['algo-complexity'] } });
  assert.equal(withTutorial.status, 200);
});

test('chat rejects more than three tutorials and unknown tutorial ids', async () => {
  const headers = { 'x-demo-user': 'chat-tutorial-cap' };
  const catalog = await request('/api/curriculum/gate-cs');
  const ids = catalog.body.topics.slice(0, 4).map((topic: any) => topic.id);
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const tooMany = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: 'hi', tutorialIds: ids } });
  assert.equal(tooMany.status, 400);
  const unknown = await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: 'hi', tutorialIds: ['not-a-tutorial'] } });
  assert.equal(unknown.status, 400);
  assert.equal(unknown.body.code, 'TUTORIAL_NOT_FOUND');
});

// ------------------------------------------------------- Sprint 2: FSRS + learner state

test('flashcard reviews schedule with FSRS-5 and migrate legacy rows', async () => {
  const headers = { 'x-demo-user': 'fsrs-learner' };
  const reviewed = await request('/api/flashcards/review', { method: 'POST', headers, body: { cardKey: 'fsrs:t1', topicId: 'algo-complexity', question: 'Q?', answer: 'A.', quality: 4 } });
  assert.equal(reviewed.status, 200);
  assert.equal(typeof reviewed.body.review.stability, 'number');
  assert.ok(reviewed.body.review.stability > 0);
  assert.ok(reviewed.body.review.difficulty >= 1 && reviewed.body.review.difficulty <= 10);
  assert.ok(new Date(reviewed.body.review.nextDueAt).getTime() > Date.now());
  // A second Good recall strengthens stability.
  const again = await request('/api/flashcards/review', { method: 'POST', headers, body: { cardKey: 'fsrs:t1', topicId: 'algo-complexity', question: 'Q?', answer: 'A.', quality: 4 } });
  assert.ok(again.body.review.stability > 0);
  assert.equal(again.body.review.state, 'review');
});

test('flashcard mint is idempotent and feeds the due queue', async () => {
  const headers = { 'x-demo-user': 'mint-learner' };
  const body = { cardKey: 'algo-complexity:repair:q1', topicId: 'algo-complexity', question: 'Recall cold: why sorted?', answer: 'O(log n) needs order.' };
  const first = await request('/api/flashcards/mint', { method: 'POST', headers, body });
  assert.equal(first.status, 201);
  assert.equal(first.body.created, true);
  const second = await request('/api/flashcards/mint', { method: 'POST', headers, body });
  assert.equal(second.status, 200);
  assert.equal(second.body.created, false);
  const due = await request('/api/flashcards/due', { headers });
  assert.ok(due.body.due.some((card: any) => card.cardKey === body.cardKey), 'minted card is due immediately');
  const bad = await request('/api/flashcards/mint', { method: 'POST', headers, body: { topicId: 'nope', question: 'x', answer: 'y' } });
  assert.equal(bad.status, 400);
});

test('wrong attempts propose a repair card and file the misconception ledger', async () => {
  const headers = { 'x-demo-user': 'ledger-learner' };
  const attempt = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(1)' } });
  assert.equal(attempt.status, 201);
  assert.ok(attempt.body.proposedCard, 'a cloze proposal rides along with the miss');
  assert.match(attempt.body.proposedCard.cardKey, /^algo-complexity:/);
  const state = await request('/api/learner/state?goal=gate-cs', { headers });
  assert.equal(state.status, 200);
  assert.ok(state.body.profile.activeMisconceptions.length >= 1);
  assert.equal(state.body.profile.activeMisconceptions[0].occurrences >= 1, true);
  assert.equal(state.body.memory.projectedExamRetention, null, 'empty deck forecasts null, not a number (item 8b)');
  assert.ok(state.body.forecast.message.length > 0);
});

test('dashboard carries the memory forecast and misconception ledger', async () => {
  const headers = { 'x-demo-user': 'dash2-learner' };
  const dash = await request('/api/dashboard?goal=gate-cs', { headers });
  assert.equal(dash.status, 200);
  assert.equal(typeof dash.body.memory.dueToday, 'number');
  assert.equal(typeof dash.body.memory.targetRetention, 'number');
  assert.ok(Array.isArray(dash.body.misconceptions));
  assert.ok(Array.isArray(dash.body.weakPrerequisites));
});

// ------------------------------------------------------- Sprint 2: exam autopsy

test('mock submit records pace, autopsy quadrants, and a one-click rebalance', async () => {
  const headers = { 'x-demo-user': 'autopsy-learner' };
  const created = await request('/api/mock-exams', { method: 'POST', headers, body: { course: 'gate-cs', count: 4 } });
  assert.equal(created.status, 201);
  // Fixture key comes from the server-side bank directly: the HTTP catalog is answer-free now.
  const key = new Map(QUESTION_BANK.map((q: any) => [q.id, q]));
  const qs = created.body.questions;
  // Papers now mix MCQ and MSQ: a correct pick is the whole key, and a wrong
  // pick is a single different index (never set-equal to the key).
  const correctFor = (q: any): number | number[] => {
    const canonical: any = key.get(q.id);
    return canonical.kind === 'msq' && Array.isArray(canonical.answers) ? canonical.answers : canonical.answer;
  };
  const wrongFor = (q: any): number | number[] => {
    const canonical: any = key.get(q.id);
    const first = canonical.kind === 'msq' && Array.isArray(canonical.answers) ? canonical.answers[0] : canonical.answer;
    return canonical.kind === 'msq' ? [(first + 1) % 4] : (first + 1) % 4;
  };
  const answers: any = {
    [qs[0].id]: correctFor(qs[0]),
    [qs[1].id]: wrongFor(qs[1]),
    [qs[2].id]: wrongFor(qs[2]),
  };
  const submitted = await request(`/api/mock-exams/${created.body.id}/submit`, {
    method: 'POST', headers,
    body: { answers, timeSpentSec: { [qs[0].id]: 5, [qs[1].id]: 6, [qs[2].id]: 400, [qs[3].id]: 10 } },
  });
  assert.equal(submitted.status, 200);
  const autopsy = submitted.body.autopsy;
  assert.ok(autopsy, 'autopsy rides along with the grade');
  assert.equal(autopsy.paceAvailable, true);
  assert.equal(autopsy.quadrants['fast-correct'], 1);
  assert.equal(autopsy.quadrants['fast-wrong'], 1);
  assert.equal(autopsy.quadrants['slow-wrong'], 1);
  assert.equal(autopsy.quadrants.skipped, 1);
  const expectedLeak = [qs[1], qs[2]].reduce((n: number, q: any) => n + (q.kind === 'msq' ? 0 : (q.marks || 1) / 3), 0);
  assert.ok(Math.abs(autopsy.negativeLeakage - Math.round(expectedLeak * 100) / 100) < 0.011, 'MSQ misses leak 0, MCQ misses leak marks/3');
  assert.ok(autopsy.rebalanceBlocks.length >= 1);

  const fetched = await request(`/api/mock-exams/${created.body.id}/autopsy`, { headers });
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.autopsy.negativeLeakage, autopsy.negativeLeakage);
  const foreign = await request(`/api/mock-exams/${created.body.id}/autopsy`, { headers: { 'x-demo-user': 'autopsy-thief' } });
  assert.equal(foreign.status, 404);

  const rebalanced = await request(`/api/mock-exams/${created.body.id}/rebalance`, { method: 'POST', headers, body: {} });
  assert.equal(rebalanced.status, 200);
  assert.ok(rebalanced.body.plan.blocks.length >= 1);
  assert.ok(rebalanced.body.narrative.summary.length > 0);
  const plan = await request('/api/study-plan?goal=gate-cs', { headers });
  assert.match(String(plan.body.provider || ''), /dean-confirm:exam-autopsy/, 'confirmed rebalance owns today’s plan');
  assert.equal(plan.body.blocks.length, rebalanced.body.plan.blocks.length);
});

// ------------------------------------------------------- Sprint 2: pending actions

test('chat pending actions confirm once, reject replay/tamper/foreign/expired', async () => {
  const { signPendingActionId } = await import('./chat.js');
  const secret = process.env.SESSION_SECRET || 'development-only-session-secret';
  const headers = { 'x-demo-user': 'action-owner' };
  const session = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const id = `test-action-${Date.now()}`;
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  await store.savePendingChatAction({
    id, ownerId: 'action-owner', sessionId: session.body.id, kind: 'flashcards',
    payload: { cards: [{ cardKey: 'algo-complexity:props?', topicId: 'algo-complexity', question: 'Props?', answer: 'Proposed.' }] },
    createdAt, expiresAt,
  } as any);
  const token = signPendingActionId(id, 'action-owner', secret);

  const foreign = await request(`/api/chat/actions/${encodeURIComponent(token)}/confirm`, { method: 'POST', headers: { 'x-demo-user': 'action-thief' }, body: {} });
  assert.equal(foreign.status, 403, 'a signature minted for another owner must not verify');

  const tampered = await request(`/api/chat/actions/${encodeURIComponent(`${id}.bogus-signature` )}/confirm`, { method: 'POST', headers, body: {} });
  assert.equal(tampered.status, 403);
  assert.equal(tampered.body.code, 'ACTION_SIGNATURE_INVALID');

  const confirmed = await request(`/api/chat/actions/${encodeURIComponent(token)}/confirm`, { method: 'POST', headers, body: {} });
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.body.applied.cardsAdded, 1);
  const due = await request('/api/flashcards/due', { headers });
  assert.ok(due.body.due.some((card: any) => card.question === 'Props?'), 'confirmed cards join the deck');

  const replay = await request(`/api/chat/actions/${encodeURIComponent(token)}/confirm`, { method: 'POST', headers, body: {} });
  assert.equal(replay.status, 409);
  assert.equal(replay.body.code, 'ACTION_CONSUMED');

  // Expired proposal.
  await store.savePendingChatAction({
    id: 'test-action-expired', ownerId: 'action-owner', sessionId: session.body.id, kind: 'flashcards',
    payload: { cards: [{ topicId: 'algo-complexity', question: 'Late?', answer: 'Too late.' }] },
    createdAt: '2020-01-01T00:00:00.000Z', expiresAt: '2020-01-01T00:15:00.000Z',
  } as any);
  const expired = await request(`/api/chat/actions/${encodeURIComponent(signPendingActionId('test-action-expired', 'action-owner', secret))}/confirm`, { method: 'POST', headers, body: {} });
  assert.equal(expired.status, 410);
  assert.equal(expired.body.code, 'ACTION_EXPIRED');

  // Dismiss consumes without applying.
  await store.savePendingChatAction({
    id: 'test-action-dismiss', ownerId: 'action-owner', sessionId: session.body.id, kind: 'plan_update',
    payload: { after: { blocks: [{ kind: 'learn', title: 'Nope', minutes: 10 }] } },
    createdAt, expiresAt,
  } as any);
  const dismissToken = signPendingActionId('test-action-dismiss', 'action-owner', secret);
  const dismissed = await request(`/api/chat/actions/${encodeURIComponent(dismissToken)}/dismiss`, { method: 'POST', headers, body: {} });
  assert.equal(dismissed.status, 200);
  assert.equal(dismissed.body.dismissed, true);
  const afterDismiss = await request(`/api/chat/actions/${encodeURIComponent(dismissToken)}/confirm`, { method: 'POST', headers, body: {} });
  assert.equal(afterDismiss.status, 409);
});

test('confirming a plan update owns today’s study plan', async () => {
  const { signPendingActionId } = await import('./chat.js');
  const secret = process.env.SESSION_SECRET || 'development-only-session-secret';
  const headers = { 'x-demo-user': 'plan-action-learner' };
  const session = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const createdAt = new Date().toISOString();
  await store.savePendingChatAction({
    id: 'test-plan-action', ownerId: 'plan-action-learner', sessionId: session.body.id, kind: 'plan_update',
    payload: { after: { dailyMinutes: 45, focusTopicIds: ['algo-complexity'], blocks: [{ kind: 'repair', title: 'Rematch · Complexity', minutes: 15, page: 'mistakes' }, { kind: 'learn', title: 'New place · Sorting', minutes: 30, page: 'lesson' }] } },
    createdAt, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
  } as any);
  const token = signPendingActionId('test-plan-action', 'plan-action-learner', secret);
  const confirmed = await request(`/api/chat/actions/${encodeURIComponent(token)}/confirm`, { method: 'POST', headers, body: {} });
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.body.applied.totalMinutes, 45);
  const plan = await request('/api/study-plan?goal=gate-cs', { headers });
  assert.match(String(plan.body.provider || ''), /dean-confirm:chat/);
  assert.equal(plan.body.blocks.length, 2);
  const me = await request('/api/me', { headers });
  assert.equal(me.body.dailyMinutes, 45, 'confirmed dailyMinutes lands on the account');
});

// ------------------------------------------------------- Sprint 2: reading studio state

test('reading state persists scroll, highlights, and saved per learner', async () => {
  const headers = { 'x-demo-user': 'reader-state-learner' };
  const url = 'https://developer.mozilla.org/en-US/docs/Web/JavaScript';
  const saved = await request('/api/reader/state', { method: 'PUT', headers, body: { url, scrollPct: 0.42, saved: true, highlights: [{ id: 'h1', text: 'A highlighted invariant', note: 'exam trap', createdAt: new Date().toISOString() }] } });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.scrollPct, 0.42);
  assert.equal(saved.body.highlights[0].note, 'exam trap');
  const loaded = await request(`/api/reader/state?url=${encodeURIComponent(url)}`, { headers });
  assert.equal(loaded.body.saved, true);
  assert.equal(loaded.body.highlights.length, 1);
  const foreign = await request(`/api/reader/state?url=${encodeURIComponent(url)}`, { headers: { 'x-demo-user': 'reader-state-thief' } });
  assert.equal(foreign.body.highlights.length, 0, 'reading state is owner-scoped');
  const tooMany = await request('/api/reader/state', { method: 'PUT', headers, body: { url, highlights: Array.from({ length: 101 }, (_, i) => ({ id: `h${i}`, text: 'x' })) } });
  assert.equal(tooMany.status, 400);
});

test('reader cards mint from a highlighted passage', async () => {
  const headers = { 'x-demo-user': 'reader-card-learner' };
  const body = { url: 'https://lilianweng.github.io/posts/x', passage: 'Attention routes information through learned query key value matching.' };
  const first = await request('/api/reader/cards', { method: 'POST', headers, body });
  assert.equal(first.status, 201);
  assert.ok(first.body.review.topicId.length > 0);
  const second = await request('/api/reader/cards', { method: 'POST', headers, body });
  assert.equal(second.body.created, false);
  const short = await request('/api/reader/cards', { method: 'POST', headers, body: { passage: 'tiny' } });
  assert.equal(short.status, 400);
});

test('reader rejects non-allowlisted hosts and unknown proxy images without fetching', async () => {
  const blocked = await request('/api/reader?url=https%3A%2F%2Fexample.com%2Farticle');
  assert.equal(blocked.status, 422);
  assert.match(blocked.body.error, /Reading Room/);
  const image = await request('/api/reader/image?url=https%3A%2F%2Fevil.example%2Fx.png');
  assert.equal(image.status, 422);
});

// ------------------------------------------------------- audit regressions (Sprint 1+2)

test('chat session list returns messageCount/preview without messages (Mongo projection contract)', async () => {
  const headers = { 'x-demo-user': 'list-contract-learner' };
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  assert.equal(created.status, 201);
  await request(`/api/chat/sessions/${created.body.id}/messages`, { method: 'POST', headers, body: { content: 'Why halving works?' } });
  const listed = await request('/api/chat/sessions', { headers });
  assert.equal(listed.status, 200);
  const row = listed.body.sessions.find((s: any) => s.id === created.body.id);
  assert.ok(row, 'session appears in list');
  assert.equal(row.messageCount >= 1, true);
  assert.equal('messages' in row, false, 'list rows never ship transcripts');
  assert.equal(typeof row.preview, 'string');
});

test('an invalid pending-action payload is rejected without burning the proposal', async () => {
  const { signPendingActionId } = await import('./chat.js');
  const secret = process.env.SESSION_SECRET || 'development-only-session-secret';
  const headers = { 'x-demo-user': 'burn-learner' };
  const session = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const createdAt = new Date().toISOString();
  await store.savePendingChatAction({
    id: 'audit-invalid-action', ownerId: 'burn-learner', sessionId: session.body.id, kind: 'flashcards',
    payload: { cards: [{ topicId: 'not-a-topic', question: 'Q?', answer: 'A.' }] },
    createdAt, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
  } as any);
  const token = signPendingActionId('audit-invalid-action', 'burn-learner', secret);
  const bad = await request(`/api/chat/actions/${encodeURIComponent(token)}/confirm`, { method: 'POST', headers, body: {} });
  assert.equal(bad.status, 422);
  assert.equal(bad.body.code, 'ACTION_PAYLOAD_INVALID');
  const dismissed = await request(`/api/chat/actions/${encodeURIComponent(token)}/dismiss`, { method: 'POST', headers, body: {} });
  assert.equal(dismissed.status, 200, 'proposal survived the 422 and can still be dismissed');
});

test('reading state canonicalizes scheme/www/trailing-slash variants to one record', async () => {
  const headers = { 'x-demo-user': 'canon-learner' };
  const put = await request('/api/reader/state', { method: 'PUT', headers, body: { url: 'http://www.developer.mozilla.org/en-US/docs/Web/JavaScript/', scrollPct: 0.3, highlights: [{ id: 'h1', text: 'canonical highlight' }] } });
  assert.equal(put.status, 200);
  const got = await request('/api/reader/state?url=https%3A%2F%2Fdeveloper.mozilla.org%2Fen-US%2Fdocs%2FWeb%2FJavaScript', { headers });
  assert.equal(got.body.highlights.length, 1);
  assert.equal(got.body.scrollPct, 0.3);
});

test('a correct retry closes the rematch and earns the comeback', async () => {
  const headers = { 'x-demo-user': 'comeback-learner' };
  await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(1)' } });
  let mistakes = await request('/api/mistakes', { headers });
  assert.equal(mistakes.body.mistakes.length, 1);
  const fixed = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(log n)' } });
  assert.equal(fixed.body.attempt.correct, true);
  assert.equal(fixed.body.attempt.repairedFromWrong, true);
  mistakes = await request('/api/mistakes', { headers });
  assert.equal(mistakes.body.mistakes.length, 0, 'repaired question leaves the rematch list');
  const badges = await request('/api/achievements', { headers });
  assert.equal(badges.body.achievements.find((a: any) => a.id === 'comeback-kid').unlocked, true);
});

test('mock submit sanitizes bogus answer payloads instead of grading them', async () => {
  const headers = { 'x-demo-user': 'sanitize-learner' };
  const created = await request('/api/mock-exams', { method: 'POST', headers, body: { course: 'gate-cs', count: 4 } });
  const qs = created.body.questions;
  const submitted = await request(`/api/mock-exams/${created.body.id}/submit`, {
    method: 'POST', headers,
    body: { answers: { [qs[0].id]: 'not-a-number', [qs[1].id]: 99, 'unknown-q': 1 }, timeSpentSec: { [qs[0].id]: -5 } },
  });
  assert.equal(submitted.status, 200);
  assert.equal(submitted.body.result.skipped, 4, 'non-integer/out-of-range selections count as skipped, never wrong');
  assert.equal(submitted.body.result.score, 0);
});

test('audit: bearer tokens with extra segments are rejected (no malleability)', async () => {
  const { issueToken, verifyToken } = await import('./auth.js');
  const token = issueToken('strict-user');
  assert.equal(verifyToken(token), 'strict-user');
  assert.equal(verifyToken(`${token}.extra`), null);
  assert.equal(verifyToken(`extra.${token}`), null);
});

// ------------------------------------------------------- Sprint 3: The Agora

test('spot-the-flaw seeds hide the answer until attempted, then grade once', async () => {
  const headers = { 'x-demo-user': 'flaw-learner-a' };
  const list = await request('/api/agora/flaws?goal=gate-cs', { headers });
  assert.equal(list.status, 200);
  assert.ok(list.body.flaws.length >= 1);
  const first = list.body.flaws[0];
  assert.equal('buggyLine' in first, false, 'answer key must not ship before an attempt');
  assert.equal('explanation' in first, false);

  const attempt = await request(`/api/agora/flaws/${first.id}/attempt`, { method: 'POST', headers, body: { line: 1 } });
  assert.equal(attempt.status, 200);
  assert.equal(typeof attempt.body.buggyLine, 'number');
  assert.equal(attempt.body.explanation.length > 10, true);
  assert.equal(attempt.body.alreadyAttempted, false);

  const replay = await request(`/api/agora/flaws/${first.id}/attempt`, { method: 'POST', headers, body: { line: attempt.body.buggyLine } });
  assert.equal(replay.body.alreadyAttempted, true, 'first tap stands; replays cannot farm the card');
  assert.equal(replay.body.correct, attempt.body.correct);

  const badLine = await request(`/api/agora/flaws/${first.id}/attempt`, { method: 'POST', headers: { 'x-demo-user': 'flaw-badline' }, body: { line: 99 } });
  assert.equal(badLine.status, 400);

  // A second learner who knows the revealed line earns XP exactly once.
  const headersB = { 'x-demo-user': 'flaw-learner-b' };
  const before = await request('/api/dashboard?goal=gate-cs', { headers: headersB });
  const win = await request(`/api/agora/flaws/${first.id}/attempt`, { method: 'POST', headers: headersB, body: { line: attempt.body.buggyLine } });
  assert.equal(win.body.correct, true);
  const after = await request('/api/dashboard?goal=gate-cs', { headers: headersB });
  assert.equal(after.body.xp - before.body.xp, 15, 'flaw-correct XP lands in the derived XP total');
});

test('users can publish flaw cards that enter the feed answer-free', async () => {
  const headers = { 'x-demo-user': 'flaw-author' };
  const created = await request('/api/agora/flaws', {
    method: 'POST', headers,
    body: { title: 'Off by one', lines: ['for (let i = 0; i <= n; i++)', '  visit(a[i])'], buggyLine: 1, explanation: 'i reaches n, one past the end.', topicId: 'algo-complexity' },
  });
  assert.equal(created.status, 201);
  const list = await request('/api/agora/flaws?goal=gate-cs', { headers: { 'x-demo-user': 'flaw-reader' } });
  const found = list.body.flaws.find((f: any) => f.id === created.body.flaw.id);
  assert.ok(found);
  assert.equal('buggyLine' in found, false);
  const invalid = await request('/api/agora/flaws', { method: 'POST', headers, body: { title: 'x', lines: ['only one'], buggyLine: 9, explanation: '', topicId: 'algo-complexity' } });
  assert.equal(invalid.status, 400);
});

test('daily blitz grades server-side, idempotent per day, and feeds the ghost pack', async () => {
  const headers = { 'x-demo-user': 'blitz-learner' };
  const got = await request('/api/agora/blitz?goal=gate-cs', { headers });
  assert.equal(got.status, 200);
  assert.equal(got.body.questions.length, 4, '3 trap PYQs + 1 flaw');
  assert.equal(got.body.questions.at(-1).kind, 'flaw');
  assert.equal('answer' in got.body.questions[0], false);

  const submitted = await request('/api/agora/blitz/submit', {
    method: 'POST', headers,
    body: { goal: 'gate-cs', answers: {}, paceSec: [3, 4, 5, 6], durationSec: 18 },
  });
  assert.equal(submitted.status, 201);
  assert.equal(submitted.body.blitz.pct, 0);
  const again = await request('/api/agora/blitz/submit', {
    method: 'POST', headers,
    body: { goal: 'gate-cs', answers: {}, paceSec: [1, 1, 1, 1], durationSec: 4 },
  });
  assert.equal(again.body.alreadySubmitted, true);
  assert.equal(again.body.blitz.createdAt, submitted.body.blitz.createdAt, 'second submit returns the stored run, not a new one');

  const ghost = await request('/api/agora/blitz?goal=gate-cs', { headers: { 'x-demo-user': 'blitz-latecomer' } });
  assert.equal(ghost.body.ghost.completions >= 1, true);
  assert.equal(ghost.body.ghost.medianCumulativeSec.length >= 1, true);
});

test('annotations post, list with badges, and delete only for their owner', async () => {
  const headers = { 'x-demo-user': 'annot-author' };
  const created = await request('/api/agora/annotations', {
    method: 'POST', headers,
    body: { anchorType: 'lesson', anchorId: 'algo-complexity#s2', passage: 'mid = (lo + hi) / 2', body: 'Overflow trap in fixed-width languages!' },
  });
  assert.equal(created.status, 201);
  const list = await request('/api/agora/annotations?anchorType=lesson&anchorId=algo-complexity', { headers });
  assert.ok(list.body.annotations.some((a: any) => a.id === created.body.annotation.id));

  await request(`/api/agora/annotations/${created.body.annotation.id}`, { method: 'DELETE', headers: { 'x-demo-user': 'annot-thief' } });
  const stillThere = await request('/api/agora/annotations?anchorType=lesson&anchorId=algo-complexity', { headers });
  assert.ok(stillThere.body.annotations.some((a: any) => a.id === created.body.annotation.id), 'foreign delete must not remove the note');

  const removed = await request(`/api/agora/annotations/${created.body.annotation.id}`, { method: 'DELETE', headers });
  assert.equal(removed.status, 204);
});

test('code duels are self-reported: no verification claim, no XP (item 2)', async () => {
  const author = { 'x-demo-user': 'duel-author' };
  const created = await request('/api/agora/duels', {
    method: 'POST', headers: author,
    body: { title: 'Break isPrime', language: 'python', code: 'def isPrime(n):\n  return True', problem: 'True iff prime', topicId: 'algo-complexity' },
  });
  assert.equal(created.status, 201);
  const duelId = created.body.duel.id;

  const own = await request(`/api/agora/duels/${duelId}/tests`, { method: 'POST', headers: author, body: { input: '1', status: 'error', observedOutput: '' } });
  assert.equal(own.status, 400, 'authors cannot duel their own code');

  const peer = { 'x-demo-user': 'duel-peer' };
  const harmless = await request(`/api/agora/duels/${duelId}/tests`, {
    method: 'POST', headers: peer,
    body: { input: '7', status: 'completed', observedOutput: 'True', expectedOutput: 'True' },
  });
  assert.equal(harmless.body.verified, false);

  const before = await request('/api/dashboard?goal=gate-cs', { headers: peer });
  const breaking = await request(`/api/agora/duels/${duelId}/tests`, {
    method: 'POST', headers: peer,
    body: { input: '1', status: 'completed', observedOutput: 'True', expectedOutput: 'False' },
  });
  // Client-sandbox execution cannot be server-verified (old test enshrined
  // the lie: verified:true + 25 XP). Now: honest self-report, zero XP,
  // verifiedCount untouched.
  assert.equal(breaking.body.verified, false);
  assert.equal(breaking.body.verification, 'self_reported');
  assert.equal(breaking.body.breaksReported, true);
  assert.equal(breaking.body.xpAwarded, 0);
  const after = await request('/api/dashboard?goal=gate-cs', { headers: peer });
  assert.equal(after.body.xp - before.body.xp, 0, 'self-reported breaks earn no XP');

  const again = await request(`/api/agora/duels/${duelId}/tests`, {
    method: 'POST', headers: peer,
    body: { input: '1', status: 'error', observedOutput: '' },
  });
  assert.equal(again.body.xpAwarded, 0);
  assert.equal(again.body.verification, 'self_reported');
});

test('forkable kits mint cards into the forker deck exactly once per card', async () => {
  const author = { 'x-demo-user': 'kit-author' };
  const created = await request('/api/agora/kits', { method: 'POST', headers: author, body: { topicId: 'algo-complexity' } });
  assert.equal(created.status, 201);
  assert.ok(created.body.kit.cards.length >= 1);
  assert.ok(created.body.kit.slug.length > 4);

  const forker = { 'x-demo-user': 'kit-forker' };
  const forked = await request(`/api/agora/kits/${created.body.kit.slug}/fork`, { method: 'POST', headers: forker, body: {} });
  assert.equal(forked.status, 200);
  assert.ok(forked.body.minted >= 1);
  const refork = await request(`/api/agora/kits/${created.body.kit.slug}/fork`, { method: 'POST', headers: forker, body: {} });
  assert.equal(refork.body.minted, 0);
  assert.ok(refork.body.existing >= 1);
});

test('bounties pay the marked best reply exactly once', async () => {
  const asker = { 'x-demo-user': 'bounty-asker' };
  const post = await request('/api/agora/posts', {
    method: 'POST', headers: asker,
    body: { title: 'Why does BFS need a queue?', body: 'I keep using a stack and getting wrong orders.', bountyXp: 50, topicId: 'algo-graphs' },
  });
  assert.equal(post.status, 201);
  const postId = post.body.post.id;

  const answerer = { 'x-demo-user': 'bounty-answerer' };
  const reply = await request(`/api/agora/posts/${postId}/comments`, { method: 'POST', headers: answerer, body: { body: 'FIFO order is what makes BFS expand by distance layers.' } });
  assert.equal(reply.status, 201);
  const commentId = reply.body.post.comments.at(-1).id;

  const before = await request('/api/dashboard?goal=gate-cs', { headers: answerer });
  const wrongActor = await request(`/api/agora/posts/${postId}/best`, { method: 'POST', headers: answerer, body: { commentId } });
  assert.equal(wrongActor.status, 403);

  const marked = await request(`/api/agora/posts/${postId}/best`, { method: 'POST', headers: asker, body: { commentId } });
  assert.equal(marked.body.xpAwarded, 50);
  const after = await request('/api/dashboard?goal=gate-cs', { headers: answerer });
  assert.equal(after.body.xp - before.body.xp, 50);

  const second = await request(`/api/agora/posts/${postId}/comments`, { method: 'POST', headers: { 'x-demo-user': 'bounty-late' }, body: { body: 'Also: mark visited at enqueue time.' } });
  const remark = await request(`/api/agora/posts/${postId}/best`, { method: 'POST', headers: asker, body: { commentId: second.body.post.comments.at(-1).id } });
  assert.equal(remark.body.xpAwarded, 0, 'changing the best answer does not mint a second bounty');
});

test('feynman teach-back grades locally when the runtime is offline and files misconceptions', async () => {
  const headers = { 'x-demo-user': 'feynman-learner' };
  const short = await request('/api/feynman', { method: 'POST', headers, body: { topicId: 'algo-complexity', text: 'too short' } });
  assert.equal(short.status, 400);

  const graded = await request('/api/feynman', {
    method: 'POST', headers,
    body: {
      topicId: 'algo-complexity',
      text: 'Binary search only works because the array is sorted, so comparing the middle value lets us discard half the range every step. The invariant is that the target always stays inside the current interval. Empty input returns nothing, and the worst case is logarithmic.',
    },
  });
  assert.equal(graded.status, 200);
  assert.equal(graded.body.score.total, graded.body.score.accuracy + graded.body.score.invariantClarity + graded.body.score.edgeCases);
  assert.equal(graded.body.followUps.length, 2);
  assert.ok(['local-rubric', 'agent'].includes(graded.body.provider));
});

test('code verify degrades honestly when the runtime is asleep', async () => {
  const headers = { 'x-demo-user': 'verify-learner' };
  const result = await request('/api/code/verify', {
    method: 'POST', headers,
    body: { language: 'python', code: 'def f(x):\n  return x + 1\n' },
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.provider, 'local');
  assert.equal(result.body.degraded, true);
  assert.deepEqual(result.body.adversarialInputs, []);
  const bad = await request('/api/code/verify', { method: 'POST', headers, body: { language: 'cobol', code: '0123456789' } });
  assert.equal(bad.status, 400);
});

// ------------------------------------------------------- audit round (post-Sprint-4)

test('flaw threads post, list chronologically, and carry mastery badges', async () => {
  const author = { 'x-demo-user': 'thread-author' };
  const created = await request('/api/agora/flaws', {
    method: 'POST', headers: author,
    body: { title: 'Thread target', lines: ['a = 1', 'b = 2'], buggyLine: 2, explanation: 'b is wrong here.', topicId: 'algo-complexity' },
  });
  assert.equal(created.status, 201);
  const flawId = created.body.flaw.id;

  const commenter = { 'x-demo-user': 'thread-commenter' };
  // Give the commenter a mastery footprint on the topic first.
  await request('/api/practice/attempts', { method: 'POST', headers: commenter, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(log n)' } });

  const posted = await request(`/api/agora/flaws/${flawId}/comments`, { method: 'POST', headers: commenter, body: { body: 'The second line breaks the invariant.' } });
  assert.equal(posted.status, 201);
  assert.equal(posted.body.comment.flawId, flawId);

  const listed = await request(`/api/agora/flaws/${flawId}/comments`, { headers: author });
  assert.equal(listed.body.comments.length, 1);
  assert.equal(listed.body.comments[0].body, 'The second line breaks the invariant.');
  assert.ok(listed.body.comments[0].masteryBadge, 'verified mastery rides along on comments');

  const missing = await request('/api/agora/flaws/nope/comments', { headers: author });
  assert.equal(missing.status, 404);
  const empty = await request(`/api/agora/flaws/${flawId}/comments`, { method: 'POST', headers: commenter, body: { body: ' ' } });
  assert.equal(empty.status, 400);
});

test('chat transcripts are bounded: old heavy payloads shed, >300 trims to last 100 with summary (item 6)', async () => {
  const headers = { 'x-demo-user': 'cap-learner' };
  const created = await request('/api/chat/sessions', { method: 'POST', headers, body: {} });
  const sessionId = created.body.id;
  const at = new Date().toISOString();
  const seeded = Array.from({ length: 310 }, (_, i) => ({
    id: `seed-${i}`, role: i % 2 === 0 ? 'user' : 'assistant', content: `message ${i}`,
    createdAt: at,
    ...(i === 0 ? { attachments: [{ id: 'att-seed', name: 'notes.txt', kind: 'text', mime: 'text/plain', size: 6, extractedChars: 6, extractedText: 'SECRET-TEXT' }] } : {}),
  }));
  await store.saveChatSession({
    id: sessionId, ownerId: 'cap-learner', title: 'cap', mode: 'coach', topicId: null,
    messages: seeded as any, createdAt: at, updatedAt: at,
  } as any);

  const sent = await request(`/api/chat/sessions/${sessionId}/messages`, { method: 'POST', headers, body: { content: 'one more turn' } });
  assert.equal(sent.status, 200);

  const reloaded = await request(`/api/chat/sessions/${sessionId}`, { headers });
  assert.equal(reloaded.body.messages.length, 100, 'persisted transcript trims to the last 100 past 300');
  assert.equal(reloaded.body.messages.at(-1).content, 'one more turn');
  const storedDoc = await store.getChatSession('cap-learner', sessionId);
  assert.equal(typeof storedDoc?.summary, 'string', 'summary confirmed before trimming');
  assert.ok((storedDoc!.summary || '').length > 0);
  const firstAttachments = reloaded.body.messages[0].attachments;
  if (firstAttachments) {
    assert.equal(firstAttachments[0].extractedText, undefined, 'old extracted payloads are shed');
  }
});

// ------------------------------------------------- security hardening round 1

test('token types are separated: login codes are not bearers and bearers are not login codes', async () => {
  const { issueToken, verifyToken, issueLoginCode, redeemLoginCode } = await import('./auth.js');
  const bearer = issueToken('typ-user', 0);
  assert.equal(verifyToken(bearer), 'typ-user');
  assert.equal(verifyToken(bearer, 'bearer'), 'typ-user');
  assert.equal(verifyToken(bearer, 'login'), null, 'a bearer must not verify as a login code');
  assert.equal(redeemLoginCode(bearer), null, 'a bearer must not redeem at exchange');

  const code = issueLoginCode('typ-user');
  assert.equal(verifyToken(code), null, 'a login code must not verify as a bearer (default typ)');
  assert.equal(verifyToken(code, 'bearer'), null);
  assert.equal(verifyToken(code, 'login'), 'typ-user');
  assert.equal(redeemLoginCode(code), 'typ-user');
  assert.equal(redeemLoginCode(code), null, 'login codes stay single-use');
});

test('legacy typeless tokens are rejected (pre-launch breaking change)', async () => {
  const { createHmac } = await import('node:crypto');
  const { verifyToken, redeemLoginCode } = await import('./auth.js');
  const secret = process.env.SESSION_SECRET || 'development-only-session-secret';
  const payload = Buffer.from(JSON.stringify({ sub: 'legacy-user', exp: Date.now() + 60_000 })).toString('base64url');
  const legacy = `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
  assert.equal(verifyToken(legacy), null);
  assert.equal(verifyToken(legacy, 'login'), null);
  assert.equal(redeemLoginCode(legacy), null);
});

test('a login code presented as a Bearer token is rejected, and a bearer cannot be exchanged', async () => {
  const { issueLoginCode, issueToken } = await import('./auth.js');
  await request('/api/session', { headers: { 'x-demo-user': 'typ-http-learner' } });
  const code = issueLoginCode('typ-http-learner');
  const asBearer = await request('/api/session', { headers: { authorization: `Bearer ${code}` } });
  assert.equal(asBearer.status, 401, 'login code must not authenticate as a bearer');

  const bearer = issueToken('typ-http-learner', 0);
  const asCode = await request('/api/auth/exchange', { method: 'POST', body: { code: bearer } });
  assert.equal(asCode.status, 401, 'bearer token must not redeem as a login code');
});

test('logout incrementing tokenVersion revokes prior bearer tokens', async () => {
  const { issueLoginCode } = await import('./auth.js');
  await request('/api/session', { headers: { 'x-demo-user': 'revoke-learner' } });
  const exchanged = await request('/api/auth/exchange', { method: 'POST', body: { code: issueLoginCode('revoke-learner') } });
  assert.equal(exchanged.status, 200);
  const token = exchanged.body.token;
  const before = await request('/api/session', { headers: { authorization: `Bearer ${token}` } });
  assert.equal(before.status, 200);
  assert.equal(before.body.user.id, 'revoke-learner');

  const logout = await request('/auth/logout', { method: 'POST', headers: { authorization: `Bearer ${token}` } });
  assert.equal(logout.status, 204);
  assert.equal((await store.getUser('revoke-learner'))?.tokenVersion, 1, 'logout bumps the revocation epoch');

  const after = await request('/api/session', { headers: { authorization: `Bearer ${token}` } });
  assert.equal(after.status, 401, 'the pre-logout token is revoked');

  const fresh = await request('/api/auth/exchange', { method: 'POST', body: { code: issueLoginCode('revoke-learner') } });
  assert.equal(fresh.status, 200);
  const renewed = await request('/api/session', { headers: { authorization: `Bearer ${fresh.body.token}` } });
  assert.equal(renewed.status, 200, 'a token minted after logout carries the new epoch and works');
  assert.equal(renewed.body.user.id, 'revoke-learner');
});

test('CSRF guard: cookie-auth mutations need an allowed Origin or Sec-Fetch-Site; bearer is exempt', async () => {
  const { issueLoginCode } = await import('./auth.js');
  await request('/api/session', { headers: { 'x-demo-user': 'csrf-learner' } });
  const sessionId = 'csrf-session-1';
  await store.createSession({ id: sessionId, userId: 'csrf-learner', expiresAt: new Date(Date.now() + 3_600_000) });
  const cookie = { cookie: `eduswarm_session=${sessionId}` };
  const allowedOrigin = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((o) => o.trim()).filter(Boolean)[0] || 'http://localhost:5173';
  const bearerExchange = await request('/api/auth/exchange', { method: 'POST', body: { code: issueLoginCode('csrf-learner') } });
  assert.equal(bearerExchange.status, 200);
  const savedMode = process.env.AUTH_MODE;
  process.env.AUTH_MODE = 'google';
  try {
    const evil = await request('/api/onboarding', { method: 'POST', headers: { ...cookie, origin: 'https://evil.example.com' }, body: { name: 'Csrf' } });
    assert.equal(evil.status, 403);
    assert.equal(evil.body.code, 'CSRF_REJECTED');

    const noOrigin = await request('/api/onboarding', { method: 'POST', headers: { ...cookie }, body: { name: 'Csrf' } });
    assert.equal(noOrigin.status, 403);
    assert.equal(noOrigin.body.code, 'CSRF_REJECTED');

    const allowed = await request('/api/onboarding', { method: 'POST', headers: { ...cookie, origin: allowedOrigin }, body: { name: 'Csrf' } });
    assert.equal(allowed.status, 201);

    const secFetch = await request('/api/onboarding', { method: 'POST', headers: { ...cookie, 'sec-fetch-site': 'same-origin' }, body: { name: 'Csrf' } });
    assert.equal(secFetch.status, 201);

    const bearerEvilOrigin = await request('/api/onboarding', {
      method: 'POST',
      headers: { ...cookie, origin: 'https://evil.example.com', authorization: `Bearer ${bearerExchange.body.token}` },
      body: { name: 'Csrf' },
    });
    assert.equal(bearerEvilOrigin.status, 201, 'bearer requests are CSRF-exempt even with an evil Origin');
  } finally {
    if (savedMode === undefined) delete process.env.AUTH_MODE; else process.env.AUTH_MODE = savedMode;
    await store.deleteSession(sessionId);
  }
});

test('wallet bucket: POST /api/doubt is capped at 30/min per user (31st request is 429)', async () => {
  const savedKeys = { LLM_API_KEY: process.env.LLM_API_KEY, OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY, OPENAI_API_KEY: process.env.OPENAI_API_KEY };
  delete process.env.LLM_API_KEY; delete process.env.OPENROUTER_API_KEY; delete process.env.OPENAI_API_KEY;
  try {
    const headers = { 'x-demo-user': 'wallet-doubt-learner' };
    let last: any = null;
    for (let i = 0; i < 31; i += 1) {
      last = await request('/api/doubt', { method: 'POST', headers, body: { question: 'Why does binary search need sorted input?' } });
      if (i < 30) assert.notEqual(last.status, 429, `request ${i + 1} is within budget`);
    }
    assert.equal(last.status, 429);
    assert.equal(last.body.error, 'Too many requests — please slow down and retry.');
    const otherUser = await request('/api/doubt', { method: 'POST', headers: { 'x-demo-user': 'wallet-other-learner' }, body: { question: 'Why does binary search need sorted input?' } });
    assert.notEqual(otherUser.status, 429, 'the bucket is per-user, not global');
  } finally {
    for (const [k, v] of Object.entries(savedKeys)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
});

test('production config guard rejects demo auth, placeholders and short secrets', async () => {
  const { assertProductionConfig } = await import('./server.js');
  assert.doesNotThrow(() => assertProductionConfig({ NODE_ENV: 'test' } as any));
  assert.doesNotThrow(() => assertProductionConfig({ NODE_ENV: 'production', AUTH_MODE: 'google', SESSION_SECRET: 'x'.repeat(40) } as any));
  assert.throws(
    () => assertProductionConfig({ NODE_ENV: 'production', AUTH_MODE: 'google' } as any),
    /SESSION_SECRET is required/,
  );
  assert.throws(
    () => assertProductionConfig({ NODE_ENV: 'production', AUTH_MODE: 'google', SESSION_SECRET: 'replace-with-a-long-random-value' } as any),
    /at least 32/,
  );
  assert.throws(
    () => assertProductionConfig({ NODE_ENV: 'production', AUTH_MODE: 'google', SESSION_SECRET: 'too-short' } as any),
    /at least 32/,
  );
  assert.throws(
    () => assertProductionConfig({ NODE_ENV: 'production', AUTH_MODE: 'demo', SESSION_SECRET: 'x'.repeat(40) } as any),
    /AUTH_MODE=demo is refused in production/,
  );
});

test('API security headers are present and x-powered-by is disabled', async () => {
  const result = await request('/health');
  assert.equal(result.status, 200);
  assert.equal(result.headers['x-content-type-options'], 'nosniff');
  assert.equal(result.headers['x-frame-options'], 'DENY');
  assert.equal(result.headers['referrer-policy'], 'no-referrer');
  assert.match(result.headers['content-security-policy'] || '', /default-src 'none'; sandbox/);
  assert.equal(result.headers['x-powered-by'], undefined);
  assert.equal(result.headers['strict-transport-security'], undefined, 'HSTS is production-only');
});

// ------------------------------------------- audit round 2 (quiz/privacy)

test('quiz secrecy: catalog and adaptive payloads carry no answers or explanations', async () => {
  const catalog = await request('/api/quiz/catalog?course=gate-cs&source=all');
  assert.equal(catalog.status, 200);
  for (const q of catalog.body.questions) {
    assert.equal('answer' in q, false, `catalog leaked answer for ${q.id}`);
    assert.equal('explanation' in q, false, `catalog leaked explanation for ${q.id}`);
  }
  const joined = JSON.stringify(catalog.body);
  assert.ok(!joined.includes('Round Robin cycles through ready processes'), 'bank explanation text must not ship pre-attempt');

  const headers = { 'x-demo-user': 'secrecy-learner' };
  const adaptive = await request('/api/practice/adaptive?course=gate-cs', { headers });
  assert.equal(adaptive.status, 200);
  assert.ok(adaptive.body.question);
  assert.equal('answer' in adaptive.body.question, false);
  assert.equal('explanation' in adaptive.body.question, false);
});

test('quiz secrecy: attempts are server-decided for bank ids; unknown ids unverified', async () => {
  const headers = { 'x-demo-user': 'verdict-learner' };
  // Client claims correct on a wrong pick: server verdict wins.
  const lied = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(1)', correctAnswer: 'O(1)', correct: true } });
  assert.equal(lied.status, 201);
  assert.equal(lied.body.attempt.correct, false);
  assert.equal(lied.body.attempt.verified, true);
  assert.equal(lied.body.attempt.correctIndex, 1);
  assert.equal(lied.body.correct, false);
  // Correct pick the client claims is wrong: server still credits it.
  const right = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(log n)', correct: false } });
  assert.equal(right.body.attempt.correct, true);
  assert.match(String(right.body.attempt.solution.whyItWorks), /halves the remaining search interval/);
  // Item 1: unknown id WITHOUT the explicit kit flag is rejected outright.
  const unknown = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'kit-q-1', selectedAnswer: 'A', correctAnswer: 'A', correct: true } });
  assert.equal(unknown.status, 400);
  assert.equal(unknown.body.code, 'UNKNOWN_QUESTION');
  // Explicit source:'kit': client claim accepted, marked unverified.
  const kit = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'kit-q-1', source: 'kit', selectedAnswer: 'A', correctAnswer: 'A', correct: true } });
  assert.equal(kit.status, 201);
  assert.equal(kit.body.attempt.correct, true);
  assert.equal(kit.body.attempt.verified, false);
});

test('quiz secrecy: stateless grade endpoint reveals the key only for a committed bank answer', async () => {
  const right = await request('/api/quiz/grade', { method: 'POST', body: { questionId: 'gate-cse-2021-algo-complexity', selectedIndex: 1 } });
  assert.equal(right.status, 200, JSON.stringify(right.body));
  assert.equal(right.body.correct, true);
  assert.equal(right.body.correctAnswer, 'O(log n)');
  const wrong = await request('/api/quiz/grade', { method: 'POST', body: { questionId: 'gate-cse-2021-algo-complexity', selectedIndex: 0 } });
  assert.equal(wrong.body.correct, false);
  assert.equal(wrong.body.correctIndex, 1);
  const unknown = await request('/api/quiz/grade', { method: 'POST', body: { questionId: 'nope-1', selectedIndex: 0 } });
  assert.equal(unknown.status, 404);
});

test('phase2b: MSQ grading is strict, grades sets, notes mistakes, and strips all key fields', async () => {
  const catalog = await request('/api/quiz/catalog?course=gate-cs&source=all');
  const msq = catalog.body.questions.find((q: any) => q.id === 'gate-cs-msq-os-paging');
  assert.ok(msq, 'MSQ seeded in catalog');
  assert.equal(msq.kind, 'msq');
  for (const key of ['answer', 'answers', 'explanation', 'distractorNotes']) {
    assert.equal(key in msq, false, `catalog leaked ${key}`);
  }
  assert.ok(!JSON.stringify(catalog.body).includes('FIFO is not a stack algorithm'), 'catalog leaked MSQ explanation text');

  const none = await request('/api/quiz/grade', { method: 'POST', body: { questionId: msq.id } });
  assert.equal(none.status, 400);
  assert.equal(none.body.code, 'SELECTION_REQUIRED');
  const single = await request('/api/quiz/grade', { method: 'POST', body: { questionId: msq.id, selectedIndex: 0 } });
  assert.equal(single.status, 400);
  assert.equal(single.body.code, 'SELECTION_INVALID');
  const nested = await request('/api/quiz/grade', { method: 'POST', body: { questionId: msq.id, selectedIndices: [[0], [2]] } });
  assert.equal(nested.status, 400, 'nested arrays must not coerce to indices');
  assert.equal(nested.body.code, 'SELECTION_INVALID');
  const repeated = await request('/api/quiz/grade', { method: 'POST', body: { questionId: msq.id, selectedIndices: [0, 0] } });
  assert.equal(repeated.status, 400);
  const arrayAsIndex = await request('/api/quiz/grade', { method: 'POST', body: { questionId: msq.id, selectedIndex: [0] } });
  assert.equal(arrayAsIndex.status, 400);
  const boolAsIndex = await request('/api/quiz/grade', { method: 'POST', body: { questionId: 'gate-cse-2021-algo-complexity', selectedIndex: false } });
  assert.equal(boolAsIndex.status, 400);

  const right = await request('/api/quiz/grade', { method: 'POST', body: { questionId: msq.id, selectedIndices: [2, 0] } });
  assert.equal(right.status, 200, JSON.stringify(right.body));
  assert.equal(right.body.correct, true);
  assert.deepEqual(right.body.correctIndices, [0, 2]);
  assert.equal(right.body.correctAnswer, `${msq.options[0]} · ${msq.options[2]}`);
  const wrong = await request('/api/quiz/grade', { method: 'POST', body: { questionId: msq.id, selectedIndices: [1], confidence: 'sure' } });
  assert.equal(wrong.status, 200);
  assert.equal(wrong.body.correct, false);
  assert.equal(wrong.body.blindSpot, true);
  assert.match(String(wrong.body.distractorNote || ''), /inclusion property fails/);
  const numericString = await request('/api/quiz/grade', { method: 'POST', body: { questionId: msq.id, selectedIndices: ['0', '2'] } });
  assert.equal(numericString.body.correct, true, 'canonical integer strings still accepted');

  const headers = { 'x-demo-user': 'msq-learner' };
  const wrongAttempt = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: msq.id, selectedIndices: [1], confidence: 'sure' } });
  assert.equal(wrongAttempt.status, 201, JSON.stringify(wrongAttempt.body));
  assert.equal(wrongAttempt.body.correct, false);
  assert.equal(wrongAttempt.body.blindSpot, true);
  assert.match(String(wrongAttempt.body.distractorNote || ''), /inclusion property fails/);
  assert.deepEqual(wrongAttempt.body.correctIndices, [0, 2]);
  assert.equal(wrongAttempt.body.confidence, 'sure');
  const goodAttempt = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: msq.id, selectedIndices: [0, 2], confidence: 'guess' } });
  assert.equal(goodAttempt.status, 201, JSON.stringify(goodAttempt.body));
  assert.equal(goodAttempt.body.correct, true);
  assert.equal(goodAttempt.body.blindSpot, false);
  assert.deepEqual(goodAttempt.body.correctIndices, [0, 2]);

  // Search and doubt fallbacks must not leak MSQ key fields either.
  const search = await request(`/api/search?q=${encodeURIComponent(msq.topic)}&goal=gate-cs`, { headers: { 'x-demo-user': 'msq-searcher' } });
  assert.equal(search.status, 200);
  assert.ok(search.body.questions.length > 0);
  for (const row of search.body.questions) {
    for (const key of ['answer', 'answers', 'explanation', 'distractorNotes']) assert.equal(key in row, false, `search leaked ${key}`);
  }

  // Single-answer pools exclude MSQ rows.
  const webCatalog = await request('/api/quiz/catalog?course=web-dev&source=all');
  const msqIds = new Set(webCatalog.body.questions.filter((q: any) => q.kind === 'msq').map((q: any) => q.id));
  assert.ok(msqIds.size >= 12);
  const daily = await request('/api/challenge/daily?goal=web-dev');
  assert.equal(daily.status, 200);
  assert.equal(msqIds.has(daily.body.question.id), false, 'daily challenge must not pick an MSQ');
  const blitz = await request('/api/agora/blitz?goal=web-dev', { headers: { 'x-demo-user': 'blitz-msq-checker' } });
  assert.equal(blitz.status, 200, JSON.stringify(blitz.body));
  for (const q of blitz.body.questions) {
    if (q.kind === 'pyq') assert.equal(msqIds.has(q.id), false, 'daily blitz must not pick an MSQ');
  }
});

test('phase2b: guest Bug Autopsy and Trace routes are stateless, answer-free before commit, and strict', async () => {
  const guestList = await request('/api/agora/flaws?goal=web-dev');
  assert.equal(guestList.status, 200);
  assert.equal(guestList.body.guest, true);
  assert.ok(guestList.body.flaws.length >= 10);
  for (const flaw of guestList.body.flaws) {
    assert.equal(flaw.kind, 'seed');
    for (const key of ['buggyLine', 'explanation', 'fixSpec']) assert.equal(key in flaw, false, `guest flaw list leaked ${key}`);
    assert.equal(Array.isArray(flaw.diagnoses) && flaw.diagnoses.length === 4, true);
    for (const diagnosis of flaw.diagnoses) {
      assert.equal('correct' in diagnosis, false, 'guest diagnoses leaked correct');
      assert.equal('reason' in diagnosis, false, 'guest diagnoses leaked reason');
    }
  }
  const target = guestList.body.flaws[0];
  const guestAttempt = await request(`/api/agora/flaws/${target.id}/attempt`, { method: 'POST', body: { line: 1, diagnosisId: target.diagnoses[0].id } });
  assert.equal(guestAttempt.status, 200, JSON.stringify(guestAttempt.body));
  assert.equal(guestAttempt.body.alreadyAttempted, false);
  assert.equal(typeof guestAttempt.body.buggyLine, 'number');
  assert.equal(typeof guestAttempt.body.explanation, 'string');
  assert.equal(typeof guestAttempt.body.diagnosisCorrect, 'boolean');
  const badLine = await request(`/api/agora/flaws/${target.id}/attempt`, { method: 'POST', body: { line: [1] } });
  assert.equal(badLine.status, 400, 'array line must not coerce');

  const rawStore = store as any;
  const originalGetFlaw = rawStore.getAgoraFlaw;
  const originalRecord = rawStore.recordFlawAttempt;
  let flawReads = 0;
  let attemptWrites = 0;
  rawStore.getAgoraFlaw = async (...args: any[]) => { flawReads += 1; return originalGetFlaw.apply(rawStore, args); };
  rawStore.recordFlawAttempt = async (...args: any[]) => { attemptWrites += 1; return originalRecord.apply(rawStore, args); };
  try {
    const missing = await request('/api/agora/flaws/no-such-flaw/attempt', { method: 'POST', body: { line: 1 } });
    assert.equal(missing.status, 404);
    assert.equal(flawReads, 0, 'guest unknown-id attempt must not read the store');
    assert.equal(attemptWrites, 0);
    const seedAgain = await request(`/api/agora/flaws/${target.id}/attempt`, { method: 'POST', body: { line: 1 } });
    assert.equal(seedAgain.status, 200);
    assert.equal(flawReads, 0, 'guest seed attempt must not read the store');
    assert.equal(attemptWrites, 0, 'guest seed attempt must not write the store');
  } finally {
    rawStore.getAgoraFlaw = originalGetFlaw;
    rawStore.recordFlawAttempt = originalRecord;
  }

  const traces = await request('/api/arena/traces?goal=ai-ml');
  assert.equal(traces.status, 200);
  assert.ok(traces.body.traces.length >= 8);
  for (const trace of traces.body.traces) {
    for (const key of ['answerIndex', 'explanation', 'steps']) assert.equal(key in trace, false, `trace list leaked ${key}`);
    assert.equal(trace.options.length, 4);
  }
  const trace = traces.body.traces[0];
  const missingGrade = await request(`/api/arena/traces/${trace.id}/grade`, { method: 'POST', body: {} });
  assert.equal(missingGrade.status, 400);
  assert.equal(missingGrade.body.code, 'SELECTION_REQUIRED');
  for (const bad of [[0], [1], true, { 0: 0 }, 'x', 9, -1]) {
    const res = await request(`/api/arena/traces/${trace.id}/grade`, { method: 'POST', body: { selectedIndex: bad } });
    assert.equal(res.status, 400, `trace grade must reject ${JSON.stringify(bad)}`);
    assert.equal(res.body.code, 'SELECTION_INVALID');
  }
  const graded = await request(`/api/arena/traces/${trace.id}/grade`, { method: 'POST', body: { selectedIndex: 0 } });
  assert.equal(graded.status, 200);
  assert.equal(typeof graded.body.correct, 'boolean');
  assert.equal(graded.body.correctIndex, 0);
  assert.equal(typeof graded.body.explanation, 'string');
  assert.ok(Array.isArray(graded.body.steps) && graded.body.steps.length > 0);
  const stringGrade = await request(`/api/arena/traces/${trace.id}/grade`, { method: 'POST', body: { selectedIndex: '0' } });
  assert.equal(stringGrade.status, 200, 'canonical integer strings still accepted');
});

test('NaN progress counters are rejected, never persisted', async () => {
  const headers = { 'x-demo-user': 'nan-learner' };
  const bad = await request('/api/learning/progress', { method: 'POST', headers, body: { topicId: 'algo-complexity', solvedQuestions: 'lots' } });
  assert.equal(bad.status, 400, JSON.stringify(bad.body));
  const bad2 = await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'q-nan', selectedAnswer: 'x', reviewedFlashcards: 'many' } });
  assert.equal(bad2.status, 400, JSON.stringify(bad2.body));
  const good = await request('/api/learning/progress', { method: 'POST', headers, body: { topicId: 'algo-complexity', solvedQuestions: 3 } });
  assert.equal(good.status, 200);
  assert.equal(good.body.solvedQuestions, 3);
});

test('privacy: account-data wipe removes legacy rows, keeps the account, revokes tokens', async () => {
  const uid = 'wipe-learner';
  const headers = { 'x-demo-user': uid };
  await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(1)' } });
  await store.saveChatSession({
    id: 'wipe-chat-1', ownerId: uid, title: 't', mode: 'chat',
    messages: [{ id: 'wipe-msg-1', role: 'user', content: 'hi', createdAt: new Date().toISOString() }],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  await store.saveChatAttachment({
    id: 'wipe-att-1', ownerId: uid, name: 'a.png', kind: 'image', mime: 'image/png', size: 3,
    imageDataUrl: 'data:image/png;base64,AAAA', createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  });
  await store.createSession({ id: 'wipe-session-1', userId: uid, expiresAt: new Date(Date.now() + 60_000) });
  const before = await store.getUser(uid);
  assert.ok(before);
  const wipe = await request('/api/discover/account-data', { method: 'DELETE', headers });
  assert.equal(wipe.status, 200, JSON.stringify(wipe.body));
  assert.equal((await store.listProgress(uid)).length, 0, 'progress wiped');
  assert.equal((await store.listMistakes(uid)).length, 0, 'mistakes wiped');
  assert.equal((await store.listChatSessions(uid)).length, 0, 'chat sessions wiped');
  assert.equal(await store.getChatAttachment(uid, 'wipe-att-1'), null, 'chat attachments wiped');
  assert.equal(await store.getSession('wipe-session-1'), null, 'login sessions wiped');
  const after = await store.getUser(uid);
  assert.ok(after, 'users row kept by the data wipe');
  assert.equal(Number(after!.tokenVersion || 0), Number(before!.tokenVersion || 0) + 1, 'tokenVersion bumped: bearers revoked');
});

test('privacy: DELETE /api/account needs confirm, then kills user and token', async () => {
  const { issueToken } = await import('./auth.js');
  const uid = 'delete-me-learner';
  const base = await store.getUser(uid);
  if (!base) {
    await store.upsertUser({
      id: uid, name: 'Delete Me', skillLevel: 'beginner', dailyMinutes: 30,
      avatar: {}, goals: [], activeGoal: 'gate-cs', tokenVersion: 0,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    });
  }
  const token = issueToken(uid, Number((await store.getUser(uid))?.tokenVersion || 0));
  const headers = { authorization: `Bearer ${token}` };
  const me = await request('/api/me', { headers });
  assert.equal(me.status, 200, JSON.stringify(me.body));
  const unconfirmed = await request('/api/account', { method: 'DELETE', headers, body: {} });
  assert.equal(unconfirmed.status, 400);
  // Content-Length matters: chunked DELETE bodies are dropped by express.json.
  const gone = await request('/api/account?confirm=true', { method: 'DELETE', headers: { ...headers, 'content-length': String(Buffer.byteLength(JSON.stringify({ confirm: true }))) }, body: { confirm: true } });
  assert.equal(gone.status, 204, JSON.stringify(gone.body));
  assert.equal(await store.getUser(uid), null, 'users row deleted');
  const after = await request('/api/me', { headers });
  assert.equal(after.status, 401, 'dead token stays dead');
});

test('privacy: export carries own data minus secrets, answers, and image blobs', async () => {
  const uid = 'export-learner';
  const headers = { 'x-demo-user': uid };
  await request('/api/practice/attempts', { method: 'POST', headers, body: { topicId: 'algo-complexity', questionId: 'gate-cse-2021-algo-complexity', selectedAnswer: 'O(1)' } });
  await store.saveChatSession({
    id: 'export-chat-1', ownerId: uid, title: 'exportable', mode: 'chat',
    messages: [{
      id: 'export-msg-1', role: 'user', content: 'look at this', createdAt: new Date().toISOString(),
      attachments: [{
        id: 'export-att-1', name: 'shot.png', kind: 'image', mime: 'image/png', size: 4,
        extractedChars: 0, imageDataUrl: 'data:image/png;base64,SECRET-BLOB',
      }],
    }],
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  const exp = await request('/api/me/export', { headers });
  assert.equal(exp.status, 200, JSON.stringify(exp.body).slice(0, 400));
  const joined = JSON.stringify(exp.body);
  assert.ok(!joined.includes('SECRET-BLOB'), 'image blobs never export');
  assert.ok(!joined.includes('imageDataUrl'), 'imageDataUrl field never exports');
  assert.ok(!joined.includes('providerSubject'), 'provider subjects never export');
  assert.ok(!joined.includes('passwordHash'), 'password hashes never export');
  assert.ok(!joined.includes('tokenVersion'), 'token versions never export');
  assert.equal(exp.body.mistakes.count >= 1, true);
  assert.ok(exp.body.chatSessions.some((s: any) => s.id === 'export-chat-1'));
  assert.ok(Array.isArray(exp.body.truncated));
  assert.ok(exp.body.discovery && exp.body.sources, 'discovery+sources exports merged');
  for (const mock of exp.body.mocks || []) {
    assert.equal('questions' in mock, false, 'mock questions (with keys) never export');
    assert.equal('answers' in mock, false);
  }
});

test('privacy: private agora authors are anonymized for other learners', async () => {
  const authorId = 'private-author';
  const existing = await store.getUser(authorId);
  if (!existing) {
    await store.upsertUser({
      id: authorId, name: 'Real Name Person', private: true, skillLevel: 'beginner', dailyMinutes: 30,
      avatar: {}, goals: [], activeGoal: 'gate-cs', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    });
  }
  await store.saveAgoraPost({
    id: 'private-post-1', ownerId: authorId, authorName: 'Real Name Person',
    title: 'A private doubt', body: 'Why does this happen in detail please.',
    topicId: 'algo-complexity', goal: 'gate-cs', bountyXp: 0, comments: [],
    bestCommentId: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
  const other = await request('/api/agora/posts?goal=gate-cs', { headers: { 'x-demo-user': 'curious-learner' } });
  assert.equal(other.status, 200, JSON.stringify(other.body).slice(0, 300));
  const seen = (other.body.posts || []).find((p: any) => p.id === 'private-post-1');
  assert.ok(seen, 'post is listed');
  assert.equal(seen.authorName, 'Anonymous learner');
  assert.equal(seen.masteryBadge, null);
  const own = await request('/api/agora/posts?goal=gate-cs', { headers: { 'x-demo-user': authorId } });
  const ownSeen = (own.body.posts || []).find((p: any) => p.id === 'private-post-1');
  assert.equal(ownSeen.authorName, 'Real Name Person', 'author still sees their own name');
});

// ------------------------------------------------- Phase 2B: Friendly Duels

test('friendly duel links mint a benchmark, preview OG, and redirect browsers', async () => {
  const payload = {
    seed: 'k9m2', w: 'web-dev', f: 'mixed', p: 'blitz', name: 'Sahil',
    score: 4, ms: 108000, t: [12000, 30000, 58000, 80000, 108000], ok: [1, 1, 0, 1, 1],
  };
  const minted = await request('/api/arena/duels/runs', { method: 'POST', body: payload });
  assert.equal(minted.status, 201);
  assert.match(minted.body.id, /^[A-Za-z0-9]{8}$/);

  const fetched = await request(`/api/arena/duels/runs/${minted.body.id}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.score, 4);
  assert.equal(fetched.body.seed, 'K9M2');
  assert.equal(fetched.body.name, 'Sahil');
  assert.equal(fetched.body.expiresAt, undefined, 'the projection never leaks storage fields');

  // A real browser is bounced straight into the SPA duel intercept.
  const redirect = await request(`/d/K9M2?w=web-dev&f=mixed&p=blitz&b=${minted.body.id}`);
  assert.equal(redirect.status, 302);
  assert.match(String(redirect.headers.location), /\/\?duel=K9M2&w=web-dev&f=mixed&p=blitz&b=/);

  // WhatsApp's crawler gets static OpenGraph HTML with the sender's benchmark.
  const preview = await request(`/d/K9M2?w=web-dev&f=mixed&p=blitz&b=${minted.body.id}`, { headers: { 'user-agent': 'WhatsApp/2.23 A' } });
  assert.equal(preview.status, 200);
  assert.match(String(preview.headers['content-security-policy']), /default-src 'none'/);
  assert.equal(/sandbox/.test(String(preview.headers['content-security-policy'])), false, 'sandbox would block the meta refresh');
  assert.equal(/<script/i.test(preview.raw), false);
  assert.match(preview.raw, /Sahil challenged you/);
  assert.match(preview.raw, /og:title/);

  // Unknown seeds and expired/unknown runs fail honestly.
  assert.equal((await request('/d/x')).status, 400);
  assert.equal((await request('/api/arena/duels/runs/zzzzzzzz')).status, 404);
  // A tampered benchmark (score ≠ sum(ok)) is rejected.
  assert.equal((await request('/api/arena/duels/runs', { method: 'POST', body: { ...payload, score: 5 } })).status, 400);
});

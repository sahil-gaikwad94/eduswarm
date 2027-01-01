/**
 * Craft repository contract tests (Memory implementation).
 *
 * The Memory and Mongo repositories share one interface and one set of
 * semantics (dedupe upserts, TTL filtering, atomic article locks, owner-scoped
 * idempotency, worker run leases, owner wipe), so pinning the contract here
 * means the Mongo implementation is measured against the same behaviour in
 * production.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryCraftRepository, articlePeriodKey } from './repository.js';
import type {
  StoredBuildBlueprint,
  StoredBuildSession,
  StoredCraftCompany,
  StoredCraftSource,
  StoredFeedItem,
  StoredFeedProfile,
  StoredJobItem,
  StoredUserArticle,
} from './schemas.js';

const T0 = '2026-06-01T00:00:00.000Z';
const FUTURE = '2026-12-31T00:00:00.000Z';

function feedItem(overrides: Partial<StoredFeedItem> = {}): StoredFeedItem {
  const id = overrides.id || 'feed_a';
  return {
    id,
    dedupeKey: overrides.dedupeKey || `dedupe-${id}`,
    canonicalUrl: 'https://example.com/post',
    url: 'https://example.com/post',
    title: 'A post',
    sourceId: 'source-1',
    sourceName: 'Source one',
    sourceKind: 'rss',
    summary: 'Summary',
    insights: ['One insight'],
    content: 'Body text',
    tags: ['typescript'],
    domain: 'example.com',
    publishedAt: T0,
    fetchedAt: T0,
    score: 1,
    createdAt: T0,
    updatedAt: T0,
    expiresAt: FUTURE,
    ...overrides,
  };
}

function jobItem(overrides: Partial<StoredJobItem> = {}): StoredJobItem {
  const id = overrides.id || 'job_a';
  return {
    id,
    dedupeKey: overrides.dedupeKey || `dedupe-${id}`,
    companyId: 'company-1',
    company: 'Acme',
    source: 'greenhouse',
    title: 'Backend engineer',
    url: 'https://jobs.example.com/1',
    location: 'Remote',
    remote: true,
    employmentType: 'Full-time',
    seniority: 'mid',
    description: 'Build things',
    tags: ['typescript'],
    publishedAt: T0,
    fetchedAt: T0,
    createdAt: T0,
    updatedAt: T0,
    expiresAt: FUTURE,
    ...overrides,
  };
}

function article(overrides: Partial<StoredUserArticle> = {}): StoredUserArticle {
  const id = overrides.id || 'article_a';
  return {
    id,
    ownerId: 'owner-a',
    goal: 'gate-cs',
    periodKey: '2026-06',
    title: 'Monthly note',
    summary: 'Summary',
    depth: 'standard',
    readingMinutes: 4,
    topics: ['algorithms'],
    sections: [{ heading: 'Where you moved', body: 'You improved.' }],
    evidence: [],
    delta: {},
    status: 'ready',
    error: null,
    lockOwner: null,
    lockExpiresAt: null,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

function profile(overrides: Partial<StoredFeedProfile> = {}): StoredFeedProfile {
  return {
    ownerId: 'owner-a',
    goal: 'gate-cs',
    instructions: '',
    mutedSources: [],
    mutedDomains: [],
    preferredTags: [],
    tagWeights: {},
    sourceWeights: {},
    hiddenUrls: [],
    savedItemIds: [],
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

function source(overrides: Partial<StoredCraftSource> = {}): StoredCraftSource {
  return {
    id: 'source-1', name: 'Source one', kind: 'rss', url: 'https://example.com/feed.xml',
    enabled: true, tags: ['engineering'], createdAt: T0, updatedAt: T0, ...overrides,
  };
}

function company(overrides: Partial<StoredCraftCompany> = {}): StoredCraftCompany {
  return {
    id: 'company-1', name: 'Acme', provider: 'greenhouse', token: 'acme',
    tags: ['web'], enabled: true, createdAt: T0, updatedAt: T0, ...overrides,
  };
}

function blueprint(overrides: Partial<StoredBuildBlueprint> = {}): StoredBuildBlueprint {
  return {
    id: 'bp_1', slug: 'starter', title: 'Starter', goal: 'web-dev', summary: 'Build it',
    steps: [], config: {}, version: 1, status: 'published', ownerId: 'owner-a',
    createdAt: T0, updatedAt: T0, ...overrides,
  };
}

function session(overrides: Partial<StoredBuildSession> = {}): StoredBuildSession {
  return {
    id: 'session_1', ownerId: 'owner-a', blueprintId: 'bp_1', title: 'My build',
    status: 'active', currentStep: 0, state: {}, createdAt: T0, updatedAt: T0, ...overrides,
  };
}

// --------------------------------------------------------------- feed pool

test('feed upserts dedupe by dedupeKey and keep the richer stored fields', async () => {
  const repo = new MemoryCraftRepository();
  const first = await repo.upsertFeedItem(feedItem({ id: 'feed_1', content: 'short', summary: 'kept summary', insights: ['old'] }));
  assert.equal(first.created, true);

  const second = await repo.upsertFeedItem(feedItem({ id: 'feed_2', dedupeKey: 'dedupe-feed_1', content: 'a much longer body', summary: '', insights: [] }));
  assert.equal(second.created, false);
  assert.equal(second.item.id, 'feed_1', 'the original row id wins');
  assert.equal(second.item.content, 'a much longer body', 'richer content replaces shorter content');
  assert.equal(second.item.summary, 'kept summary', 'an empty summary never erases one');
  assert.deepEqual(second.item.insights, ['old'], 'empty insights keep the previous ones');

  const shorter = await repo.upsertFeedItem(feedItem({ id: 'feed_3', dedupeKey: 'dedupe-feed_1', content: 'tiny' }));
  assert.equal(shorter.item.content, 'a much longer body', 'a shorter body never downgrades stored content');

  // Pin `now` inside the fixture window: the default (wall clock) would
  // expire every fixture once real time passes FUTURE (2026-12-31).
  assert.equal((await repo.listFeedItems({ now: T0 })).items.length, 1);
});

test('feed listing paginates by publishedAt + id and applies every filter', async () => {
  const repo = new MemoryCraftRepository();
  for (const [index, publishedAt] of ['2026-06-05T00:00:00.000Z', '2026-06-04T00:00:00.000Z', '2026-06-03T00:00:00.000Z', '2026-06-02T00:00:00.000Z'].entries()) {
    await repo.upsertFeedItem(feedItem({
      id: `feed_${index}`,
      dedupeKey: `dedupe_${index}`,
      publishedAt,
      tags: index % 2 === 0 ? ['ml'] : ['systems'],
      sourceId: index === 0 ? 'source-ml' : 'source-other',
      sourceKind: index === 0 ? 'arxiv' : 'rss',
      canonicalUrl: `https://example.com/${index}`,
      url: `https://example.com/${index}`,
    }));
  }

  const first = await repo.listFeedItems({ limit: 2, now: T0 });
  assert.equal(first.items.length, 2);
  assert.deepEqual(first.items.map((item) => item.id), ['feed_0', 'feed_1']);
  assert.ok(first.nextCursor);

  const second = await repo.listFeedItems({ limit: 2, cursor: first.nextCursor, now: T0 });
  assert.deepEqual(second.items.map((item) => item.id), ['feed_2', 'feed_3']);
  assert.equal(second.nextCursor, null);

  assert.deepEqual((await repo.listFeedItems({ tags: ['ml'], now: T0 })).items.map((item) => item.id), ['feed_0', 'feed_2']);
  assert.deepEqual((await repo.listFeedItems({ sourceId: 'source-ml', now: T0 })).items.map((item) => item.id), ['feed_0']);
  assert.deepEqual((await repo.listFeedItems({ sourceKind: 'arxiv', now: T0 })).items.map((item) => item.id), ['feed_0']);
  assert.deepEqual((await repo.listFeedItems({ since: '2026-06-03T00:00:00.000Z', now: T0 })).items.map((item) => item.id), ['feed_0', 'feed_1', 'feed_2']);
  assert.deepEqual(
    (await repo.listFeedItems({ hiddenUrls: ['https://example.com/1'], now: T0 })).items.map((item) => item.id),
    ['feed_0', 'feed_2', 'feed_3'],
  );
});

test('expired feed rows are hidden by default, visible on request and removable', async () => {
  const repo = new MemoryCraftRepository();
  await repo.upsertFeedItem(feedItem({ id: 'feed_live', dedupeKey: 'live', expiresAt: FUTURE }));
  await repo.upsertFeedItem(feedItem({ id: 'feed_dead', dedupeKey: 'dead', expiresAt: '2026-05-31T00:00:00.000Z', publishedAt: '2026-05-01T00:00:00.000Z' }));

  assert.deepEqual((await repo.listFeedItems({ now: T0 })).items.map((item) => item.id), ['feed_live']);
  assert.equal((await repo.listFeedItems({ now: T0, includeExpired: true })).items.length, 2);
  assert.equal(await repo.deleteFeedBefore(T0), 1);
  assert.equal(await repo.getFeedItem('feed_dead'), null);
  assert.ok(await repo.getFeedItem('feed_live'));
});

// ---------------------------------------------------------------- job pool

test('job upserts dedupe and listing filters company, source, remote and tags', async () => {
  const repo = new MemoryCraftRepository();
  await repo.upsertJobItem(jobItem({ id: 'job_1', dedupeKey: 'd1', company: 'Acme', companyId: 'c1', source: 'greenhouse', remote: true, tags: ['backend'], publishedAt: '2026-06-03T00:00:00.000Z' }));
  await repo.upsertJobItem(jobItem({ id: 'job_2', dedupeKey: 'd2', company: 'Beta', companyId: 'c2', source: 'lever', remote: false, tags: ['design'], publishedAt: '2026-06-02T00:00:00.000Z' }));

  const updated = await repo.upsertJobItem(jobItem({ id: 'job_3', dedupeKey: 'd1', description: 'A much longer and better description' }));
  assert.equal(updated.created, false);
  assert.equal(updated.item.id, 'job_1');
  assert.equal(updated.item.description, 'A much longer and better description');

  assert.deepEqual((await repo.listJobItems({ company: 'acme', now: T0 })).items.map((item) => item.id), ['job_1']);
  assert.deepEqual((await repo.listJobItems({ companyId: 'c2', now: T0 })).items.map((item) => item.id), ['job_2']);
  assert.deepEqual((await repo.listJobItems({ source: 'lever', now: T0 })).items.map((item) => item.id), ['job_2']);
  assert.deepEqual((await repo.listJobItems({ remote: true, now: T0 })).items.map((item) => item.id), ['job_1']);
  assert.deepEqual((await repo.listJobItems({ tag: 'design', now: T0 })).items.map((item) => item.id), ['job_2']);
  assert.equal((await repo.listJobItems({ now: T0 })).items.length, 2);

  assert.equal(await repo.deleteJobsBefore(T0), 0, 'future-expiry rows survive');
  assert.equal(await repo.deleteJobsBefore('2026-12-31T00:00:00.000Z'), 2);
});

// ------------------------------------------------------------ field notes

test('articles are unique per owner/goal/period and owner-scoped on read', async () => {
  const repo = new MemoryCraftRepository();
  const first = await repo.upsertUserArticleByPeriod(article({ id: 'article_1' }));
  assert.equal(first.created, true);
  const duplicate = await repo.upsertUserArticleByPeriod(article({ id: 'article_2', title: 'Different id, same period' }));
  assert.equal(duplicate.created, false);
  assert.equal(duplicate.item.id, 'article_1');

  const otherGoal = await repo.upsertUserArticleByPeriod(article({ id: 'article_3', goal: 'web-dev' }));
  assert.equal(otherGoal.created, true);

  assert.equal(await repo.getUserArticle('owner-b', 'article_1'), null, 'another owner never sees the row');
  assert.equal((await repo.listUserArticles('owner-a')).length, 2);
  assert.equal((await repo.listUserArticles('owner-a', { goal: 'web-dev' })).length, 1);
  assert.equal((await repo.listUserArticles('owner-b')).length, 0);
});

test('article locks are atomic, holder-scoped and recoverable once expired', async () => {
  const repo = new MemoryCraftRepository();
  await repo.saveUserArticle(article({ id: 'article_1' }));

  const claimed = await repo.claimUserArticle('owner-a', 'article_1', 'holder-1', '2026-06-01T00:10:00.000Z', T0);
  assert.ok(claimed);
  assert.equal(claimed?.lockOwner, 'holder-1');

  assert.equal(await repo.claimUserArticle('owner-a', 'article_1', 'holder-2', '2026-06-01T00:20:00.000Z', T0), null, 'a live lock blocks another holder');
  assert.ok(await repo.claimUserArticle('owner-a', 'article_1', 'holder-1', '2026-06-01T00:10:00.000Z', T0), 'the same holder re-claims');

  assert.equal(await repo.releaseUserArticleLock('owner-a', 'article_1', 'holder-2'), false);
  assert.equal(await repo.releaseUserArticleLock('owner-a', 'article_1', 'holder-1'), true);

  await repo.claimUserArticle('owner-a', 'article_1', 'holder-3', '2026-06-01T00:05:00.000Z', T0);
  assert.equal((await repo.listStaleUserArticles('2026-06-01T00:06:00.000Z')).length, 1, 'expired locks are listed for recovery');
  assert.equal((await repo.listStaleUserArticles('2026-06-01T00:04:00.000Z')).length, 0);
  assert.ok(await repo.claimUserArticle('owner-a', 'article_1', 'holder-4', '2026-06-01T00:30:00.000Z', '2026-06-01T00:10:00.000Z'), 'an expired lock is stealable');
});

test('article updates honour the expected lock owner', async () => {
  const repo = new MemoryCraftRepository();
  await repo.saveUserArticle(article({ id: 'article_1' }));
  await repo.claimUserArticle('owner-a', 'article_1', 'holder-1', '2026-06-01T00:10:00.000Z', T0);

  assert.equal(await repo.updateUserArticle('owner-a', 'article_1', { title: 'Nope' }, 'holder-2'), null);
  const updated = await repo.updateUserArticle('owner-a', 'article_1', { title: 'Yes', status: 'ready' }, 'holder-1');
  assert.equal(updated?.title, 'Yes');
  assert.equal(updated?.id, 'article_1');
  assert.equal(updated?.ownerId, 'owner-a', 'patch can never move a row to another owner');
});

// -------------------------------------------------- blueprints + sessions

test('blueprints upsert by slug keeping identity, sessions are owner-scoped', async () => {
  const repo = new MemoryCraftRepository();
  const first = await repo.saveBuildBlueprint(blueprint({ id: 'bp_1', slug: 'starter', version: 1 }));
  const second = await repo.saveBuildBlueprint(blueprint({ id: 'bp_2', slug: 'starter', version: 2, title: 'Starter v2' }));
  assert.equal(second.id, 'bp_1');
  assert.equal(second.createdAt, first.createdAt);
  assert.equal(second.version, 2);
  assert.equal((await repo.getBuildBlueprintBySlug('starter'))?.title, 'Starter v2');
  await repo.saveBuildBlueprint(blueprint({ id: 'bp_3', slug: 'advanced', goal: 'ai-ml' }));
  assert.equal((await repo.listBuildBlueprints({ goal: 'ai-ml' })).length, 1);

  await repo.saveBuildSession(session({ id: 'session_1' }));
  assert.equal(await repo.getBuildSession('owner-b', 'session_1'), null);
  assert.equal((await repo.getBuildSession('owner-a', 'session_1'))?.title, 'My build');
  assert.equal((await repo.listBuildSessions('owner-b')).length, 0);
  assert.equal((await repo.listBuildSessions('owner-a')).length, 1);
});

// ---------------------------------------------------------------- profiles

test('feed profiles keep createdAt across saves and list every owner', async () => {
  const repo = new MemoryCraftRepository();
  await repo.saveFeedProfile(profile({ instructions: 'first' }));
  const saved = await repo.saveFeedProfile(profile({ instructions: 'second', createdAt: '2026-06-02T00:00:00.000Z' }));
  assert.equal(saved.instructions, 'second');
  assert.equal(saved.createdAt, T0, 'the original creation time is authoritative');
  await repo.saveFeedProfile(profile({ ownerId: 'owner-b' }));
  assert.equal((await repo.listFeedProfiles()).length, 2);
  assert.equal((await repo.getFeedProfile('owner-b', 'gate-cs'))?.ownerId, 'owner-b');
});

// ------------------------------------------------------------- idempotency

test('idempotency records are exclusive while in progress and replay once completed', async () => {
  const repo = new MemoryCraftRepository();
  const first = await repo.beginIdempotency('owner-a', 'craft:feedback', 'key-1', T0);
  assert.equal(first.state, 'acquired');
  const concurrent = await repo.beginIdempotency('owner-a', 'craft:feedback', 'key-1', T0);
  assert.equal(concurrent.state, 'in_progress');

  const otherScope = await repo.beginIdempotency('owner-a', 'craft:expand:a1', 'key-1', T0);
  assert.equal(otherScope.state, 'acquired', 'the same key is partitioned per scope');
  const otherOwner = await repo.beginIdempotency('owner-b', 'craft:feedback', 'key-1', T0);
  assert.equal(otherOwner.state, 'acquired', 'and per owner');

  await repo.completeIdempotency('owner-a', 'craft:feedback', 'key-1', 200, { ok: true }, T0);
  const replay = await repo.beginIdempotency('owner-a', 'craft:feedback', 'key-1', T0);
  assert.equal(replay.state, 'completed');
  assert.equal(replay.record.responseStatus, 200);
  assert.deepEqual(replay.record.responseBody, { ok: true });

  await repo.failIdempotency('owner-a', 'craft:feedback', 'key-1');
  assert.equal((await repo.beginIdempotency('owner-a', 'craft:feedback', 'key-1', T0)).state, 'acquired', 'a failed execution releases the key');
});

test('idempotency keys expire after the retention window', async () => {
  const repo = new MemoryCraftRepository();
  await repo.beginIdempotency('owner-a', 'scope', 'key', T0);
  await repo.completeIdempotency('owner-a', 'scope', 'key', 200, { ok: true }, T0);
  const within = await repo.beginIdempotency('owner-a', 'scope', 'key', '2026-06-01T23:00:00.000Z');
  assert.equal(within.state, 'completed');
  const after = await repo.beginIdempotency('owner-a', 'scope', 'key', '2026-06-02T01:00:00.000Z');
  assert.equal(after.state, 'acquired', 'after 24h the key may run again');
});

// ------------------------------------------------------- registries + runs

test('source/company registry upserts keep createdAt and sort deterministically', async () => {
  const repo = new MemoryCraftRepository();
  await repo.upsertCraftSource(source({ createdAt: T0 }));
  const updated = await repo.upsertCraftSource(source({ name: 'Renamed', createdAt: '2026-07-01T00:00:00.000Z' }));
  assert.equal(updated.createdAt, T0);
  await repo.upsertCraftSource(source({ id: 'aaa', name: 'First', createdAt: T0 }));
  assert.deepEqual((await repo.listCraftSources()).map((row) => row.id), ['aaa', 'source-1']);

  await repo.upsertCraftCompany(company({ createdAt: T0 }));
  const companyUpdated = await repo.upsertCraftCompany(company({ name: 'Acme 2', createdAt: '2026-07-01T00:00:00.000Z' }));
  assert.equal(companyUpdated.createdAt, T0);
  assert.equal((await repo.listCraftCompanies())[0].name, 'Acme 2');
});

test('worker run leases are exclusive per kind and released by the holder', async () => {
  const repo = new MemoryCraftRepository();
  const lease = '2026-06-01T00:15:00.000Z';
  assert.ok(await repo.claimCraftRun('feeds', 'holder-1', lease, T0));
  assert.equal(await repo.claimCraftRun('feeds', 'holder-2', lease, T0), null, 'a live lease blocks another worker');
  assert.ok(await repo.claimCraftRun('jobs', 'holder-2', lease, T0), 'different kinds are independent');

  assert.equal(await repo.finishCraftRun('feeds', 'holder-2', { status: 'completed' }), null, 'only the holder finishes');
  const finished = await repo.finishCraftRun('feeds', 'holder-1', { status: 'completed', stats: { inserted: 2 }, finishedAt: T0 });
  assert.equal(finished?.status, 'completed');
  assert.equal(finished?.lockOwner, null);
  assert.deepEqual(finished?.stats, { inserted: 2 });
  assert.equal((await repo.getCraftRun('feeds'))?.status, 'completed');

  assert.ok(await repo.claimCraftRun('feeds', 'holder-2', lease, '2026-06-01T00:16:00.000Z'), 'a released run is claimable again');
});

// ------------------------------------------------------- privacy lifecycle

test('deleteByOwner removes only that owner rows and counts them', async () => {
  const repo = new MemoryCraftRepository();
  await repo.saveUserArticle(article({ id: 'a1', ownerId: 'owner-a' }));
  await repo.saveUserArticle(article({ id: 'a2', ownerId: 'owner-b', periodKey: '2026-06' }));
  await repo.saveFeedProfile(profile({ ownerId: 'owner-a' }));
  await repo.saveFeedProfile(profile({ ownerId: 'owner-b' }));
  await repo.saveBuildSession(session({ id: 's1', ownerId: 'owner-a' }));
  await repo.saveBuildBlueprint(blueprint({ id: 'bp-a', slug: 'shared-a', ownerId: 'owner-a' }));
  await repo.saveBuildBlueprint(blueprint({ id: 'bp-b', slug: 'shared-b', ownerId: 'owner-b' }));
  await repo.beginIdempotency('owner-a', 'scope', 'k1', T0);
  await repo.beginIdempotency('owner-b', 'scope', 'k1', T0);
  // Project code (projects/commits/checkpoints) must wipe with the account too.
  await repo.saveBuildProject({
    id: 'proj-a', ownerId: 'owner-a', slug: 'proj-a', title: 'A', pitch: '', world: 'web-dev',
    runtime: 'typescript', inspectorMode: 'none', status: 'active', archetype: 'x',
    architectureMd: '', mermaidDiagram: '', adrs: [], currentMilestone: 0, milestones: [],
    milestoneDetails: {}, workingFiles: { 'src/main.ts': 'code-a' }, chatSessionId: null,
    totalCommits: 0, checksPassedCount: 0, publishedToProfile: false, variantSeed: 0,
    createdAt: T0, updatedAt: T0, completedAt: null,
  } as any);
  await repo.saveBuildCommit({
    id: 'commit-a', projectId: 'proj-a', ownerId: 'owner-a', sha: 'abc1234', parentSha: null,
    milestoneIndex: 0, message: 'feat', diffStats: { added: 1, removed: 0, files: 1 }, diffPatch: '',
    filesSnapshot: { 'src/main.ts': 'code-a' }, testSummary: { passed: 1, total: 1 },
    conceptsMastered: [], createdAt: T0,
  } as any);
  await repo.saveBuildCheckpoint({
    id: 'cp-a', projectId: 'proj-a', ownerId: 'owner-a', label: 'cp', contentHash: 'h',
    filesSnapshot: { 'src/main.ts': 'code-a' }, fileCount: 1, createdAt: T0,
  });

  const counts = await repo.deleteByOwner('owner-a');
  assert.deepEqual(counts, {
    userArticles: 1, feedProfiles: 1, buildSessions: 1, blueprints: 1, idempotencyKeys: 1,
    buildProjects: 1, buildCommits: 1, buildCheckpoints: 1,
  });
  assert.equal(await repo.getBuildProject('owner-a', 'proj-a'), null, 'project code wiped');
  assert.equal(await repo.getBuildCommit('proj-a', 'abc1234'), null, 'commit snapshots wiped');
  assert.equal(await repo.getBuildCheckpoint('proj-a', 'cp-a'), null, 'checkpoints wiped');
  assert.equal(await repo.getUserArticle('owner-a', 'a1'), null);
  assert.ok(await repo.getUserArticle('owner-b', 'a2'), 'other owners are untouched');
  assert.equal(await repo.getBuildBlueprintBySlug('shared-a'), null);
  assert.ok(await repo.getBuildBlueprintBySlug('shared-b'));
  assert.equal((await repo.listFeedProfiles()).length, 1);

  const remaining = await repo.counts();
  assert.equal(remaining.userArticles, 1);
  assert.equal(remaining.userFeedProfiles, 1);
  assert.equal(remaining.buildBlueprints, 1);
  assert.equal(remaining.idempotencyKeys, 1);
});

test('article period keys are goal + UTC month', () => {
  assert.equal(articlePeriodKey('gate-cs', new Date('2026-06-15T10:00:00Z')), 'gate-cs:2026-06');
  assert.equal(articlePeriodKey('web-dev', new Date('2026-01-01T00:00:00Z')), 'web-dev:2026-01');
});

/**
 * Craft ingestion tests: generic parsers plus both workers driven end to end
 * against an in-memory repository and an injected fetch. Offline by
 * construction — no network, no real feed/ATS.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryCraftRepository } from './repository.js';
import {
  buildFeedItem,
  cleanExcerpt,
  extractCandidateExcerpt,
  extractMetaDescription,
  parseDevto,
  parseGithubRepos,
  parseHfPapers,
  parseHnAlgolia,
  parseLobsters,
  parseSourcePayload,
  parseSyndicationXml,
  readingMinutesFor,
  runFeedIngestion,
} from './feedWorker.js';
import {
  buildJobItem,
  jobEndpointsFor,
  parseArbeitnow,
  parseAshby,
  parseGreenhouse,
  parseHnHiringComments,
  parseLever,
  parseRemotive,
  parseSmartRecruiters,
  parseWorkable,
  runJobIngestion,
} from './jobWorker.js';
import { matchSubject } from './taxonomy.js';
import type { CraftFetch } from './http.js';
import type { StoredCraftCompany, StoredCraftSource } from './schemas.js';

const T0 = '2026-06-01T00:00:00.000Z';

function source(overrides: Partial<StoredCraftSource> = {}): StoredCraftSource {
  return {
    id: 'rss-1', name: 'Example blog', kind: 'rss', url: 'https://blog.example.com/rss',
    enabled: true, tags: ['engineering'], createdAt: T0, updatedAt: T0, ...overrides,
  };
}

function company(overrides: Partial<StoredCraftCompany> = {}): StoredCraftCompany {
  return {
    id: 'greenhouse:acme', name: 'Acme', provider: 'greenhouse', token: 'acme',
    tags: ['web'], enabled: true, createdAt: T0, updatedAt: T0, ...overrides,
  };
}

function okFetch(body: string, onCall?: (url: string) => void): CraftFetch {
  return async (url) => {
    onCall?.(url);
    return { status: 200, text: body, headers: {}, finalUrl: url };
  };
}

const RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Blog</title>
  <item>
    <title>First post</title>
    <link>https://blog.example.com/first</link>
    <description>The first summary</description>
    <pubDate>Mon, 01 Jun 2026 00:00:00 GMT</pubDate>
    <category>typescript</category>
  </item>
  <item>
    <title>Second post</title>
    <link>https://blog.example.com/second</link>
    <description>Second summary</description>
  </item>
</channel></rss>`;

const ATOM = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom feed</title>
  <entry>
    <title>Atom entry</title>
    <link href="https://atom.example.com/entry"/>
    <id>tag:example.com,2026:1</id>
    <summary>An atom summary</summary>
    <updated>2026-06-01T00:00:00Z</updated>
    <author><name>Ada</name></author>
    <category term="ml"/>
  </entry>
</feed>`;

// ------------------------------------------------------------------ parsers

test('RSS and Atom documents parse into generic candidates', () => {
  const rss = parseSyndicationXml(RSS);
  assert.equal(rss.length, 2);
  assert.equal(rss[0].title, 'First post');
  assert.equal(rss[0].url, 'https://blog.example.com/first');
  assert.equal(rss[0].summary, 'The first summary');
  assert.deepEqual(rss[0].tags, ['typescript']);
  assert.ok(rss[0].publishedAt);

  const atom = parseSyndicationXml(ATOM, { url: 'https://atom.example.com/feed' });
  assert.equal(atom.length, 1);
  assert.equal(atom[0].title, 'Atom entry');
  assert.equal(atom[0].url, 'https://atom.example.com/entry');
  assert.equal(atom[0].author, 'Ada');
  assert.deepEqual(atom[0].tags, ['ml']);
});

test('JSON source shapes map onto the same candidate type', () => {
  const hn = parseHnAlgolia({
    hits: [
      { objectID: '1', title: 'HN story', url: 'https://news.example.com/a', points: 200, author: 'ada', created_at: '2026-06-01T00:00:00Z', _tags: ['story', 'author_ada'] },
      { objectID: '2', title: 'Dead story', dead: true },
      { objectID: '3', story_title: 'Comment only', story_url: 'https://news.example.com/b' },
    ],
  });
  assert.equal(hn.length, 2);
  assert.equal(hn[0].engagement, 200);
  assert.equal(hn[1].title, 'Comment only');

  const lobsters = parseLobsters([{ short_id: 'abc', title: 'Lobster story', url: 'https://lob.example.com', score: 10, comment_count: 3, tags: ['go'], created_at: T0, submitter_user: 'bob' }]);
  assert.equal(lobsters.length, 1);
  assert.equal(lobsters[0].engagement, 16, 'score plus weighted comments');

  const github = parseGithubRepos({ items: [{ id: 7, full_name: 'acme/tool', html_url: 'https://github.com/acme/tool', description: 'A tool', language: 'TypeScript', stargazers_count: 123, topics: ['cli'], pushed_at: T0, owner: { login: 'acme' } }] });
  assert.equal(github.length, 1);
  assert.equal(github[0].title, 'acme/tool');
  assert.equal(github[0].language, 'TypeScript');
  assert.ok(github[0].tags?.includes('cli'));

  const devto = parseDevto([{ id: 1, title: 'Dev post', url: 'https://dev.to/x', description: 'Desc', body_markdown: 'Body', tag_list: ['webdev'], published_at: T0, positive_reactions_count: 5, comments_count: 2, user: { name: 'Ada' } }]);
  assert.equal(devto.length, 1);
  assert.equal(devto[0].engagement, 7);

  const hf = parseHfPapers([{ paper: { id: '2606.00001', title: 'Paper', summary: 'Abstract', authors: ['A', 'B'], categories: ['cs.LG'], publishedAt: '2026-06-01' }, upvotes: 4 }]);
  assert.equal(hf.length, 1);
  assert.equal(hf[0].url, 'https://huggingface.co/papers/2606.00001');
  assert.equal(hf[0].engagement, 4);
});

test('HN sources enforce engagement thresholds, with a lower bar for Show HN', () => {
  const payload = JSON.stringify({ hits: [{ objectID: '1', title: 'Big', url: 'https://x.example.com/1', points: 200 }, { objectID: '2', title: 'Small', url: 'https://x.example.com/2', points: 100 }] });
  const front = parseSourcePayload(source({ id: 'hn-frontpage', kind: 'hn', name: 'Hacker News', url: 'https://hn.algolia.com/api/v1/search', tags: [] }), payload, { nowIso: T0 });
  assert.deepEqual(front.map((candidate) => candidate.title), ['Big']);
  const show = parseSourcePayload(source({ id: 'hn-show', kind: 'hn', name: 'Show HN', url: 'https://hn.algolia.com/api/v1/search?tags=show_hn', tags: ['show'] }), payload, { nowIso: T0 });
  assert.deepEqual(show.map((candidate) => candidate.title), ['Big', 'Small']);
});

// --------------------------------------------------------------- feed worker

test('feed ingestion upserts, dedupes on the next run and prunes expired rows', async () => {
  const repo = new MemoryCraftRepository();
  await repo.upsertCraftSource(source());
  await repo.upsertFeedItem({
    id: 'feed_old', dedupeKey: 'old', canonicalUrl: 'https://old.example.com', url: 'https://old.example.com',
    title: 'Old', sourceId: 'rss-1', sourceName: 'Example blog', sourceKind: 'rss', summary: '', insights: [],
    content: '', tags: [], domain: 'old.example.com', publishedAt: '2026-04-01T00:00:00.000Z',
    fetchedAt: '2026-04-01T00:00:00.000Z', score: 0, createdAt: '2026-04-01T00:00:00.000Z',
    updatedAt: '2026-04-01T00:00:00.000Z', expiresAt: '2026-05-01T00:00:00.000Z',
  });

  const calls: string[] = [];
  const first = await runFeedIngestion(repo, { fetch: okFetch(RSS, (url) => calls.push(url)), now: () => T0, syncRegistry: false, log: () => {}, maxExcerptExtractionsPerSource: 0 });
  assert.equal(first.claimed, true);
  assert.equal(first.sources, 1);
  assert.equal(first.okSources, 1);
  assert.equal(first.inserted, 2);
  assert.equal(first.expiredRemoved, 1);
  assert.deepEqual(calls, ['https://blog.example.com/rss']);

  const second = await runFeedIngestion(repo, { fetch: okFetch(RSS), now: () => T0, syncRegistry: false, log: () => {}, maxExcerptExtractionsPerSource: 0 });
  assert.equal(second.inserted, 0);
  assert.equal(second.updated, 2, 'canonical-URL dedupe updates instead of duplicating');
  assert.equal((await repo.listFeedItems({ now: T0 })).items.length, 2);
});

test('a broken source never takes the whole feed run down', async () => {
  const repo = new MemoryCraftRepository();
  await repo.upsertCraftSource(source({ id: 'good', url: 'https://good.example.com/rss' }));
  await repo.upsertCraftSource(source({ id: 'bad', url: 'https://bad.example.com/rss' }));
  const fetch: CraftFetch = async (url) => {
    if (url.includes('bad')) throw new Error('connection reset');
    return { status: 200, text: RSS, headers: {}, finalUrl: url };
  };
  const stats = await runFeedIngestion(repo, { fetch, now: () => T0, syncRegistry: false, log: () => {}, maxExcerptExtractionsPerSource: 0 });
  assert.equal(stats.okSources, 1);
  assert.equal(stats.failedSources, 1);
  assert.equal(stats.inserted, 2);
  assert.equal(stats.failures[0].sourceId, 'bad');
  assert.match(stats.failures[0].error, /connection reset/);
});

test('a live run lease makes a second feed worker a no-op', async () => {
  const repo = new MemoryCraftRepository();
  await repo.upsertCraftSource(source());
  await repo.claimCraftRun('feeds', 'other-worker', '2026-06-01T00:15:00.000Z', T0);
  let called = false;
  const stats = await runFeedIngestion(repo, { fetch: okFetch(RSS, () => { called = true; }), now: () => T0, syncRegistry: false, log: () => {} });
  assert.equal(stats.claimed, false);
  assert.equal(called, false);
  assert.equal(stats.inserted, 0);
});

// ---------------------------------------------------------------- job worker

test('Greenhouse HTML is double-decoded and stripped before storage', () => {
  const parsed = parseGreenhouse({
    jobs: [{
      id: 1, title: 'Engineer', absolute_url: 'https://boards.greenhouse.io/acme/jobs/1',
      location: { name: 'Remote' }, content: '&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;',
      departments: [{ name: 'Eng' }], workplace_type: 'remote',
    }],
  });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].description, 'Hello & welcome');
  assert.equal(parsed[0].location, 'Remote');
  assert.equal(parsed[0].remote, true);
  assert.equal(parsed[0].workplaceType, 'remote');
  assert.deepEqual(parsed[0].tags, ['Eng']);
});

test('Ashby skips unlisted postings and reads compensation summaries', () => {
  const parsed = parseAshby({
    jobs: [
      { id: '1', title: 'Listed', jobUrl: 'https://jobs.ashbyhq.com/acme/1', isListed: true, location: { name: 'Remote' }, descriptionPlain: 'Do the work', compensation: { compensationTierSummary: '$120k – $160k' } },
      { id: '2', title: 'Hidden', jobUrl: 'https://jobs.ashbyhq.com/acme/2', isListed: false },
      { id: '3', title: 'Draft-ish', jobUrl: 'https://jobs.ashbyhq.com/acme/3' },
      { id: '4', title: 'Hybrid', jobUrl: 'https://jobs.ashbyhq.com/acme/4', isRemote: true, workplaceType: 'Hybrid', location: { name: 'Bengaluru, India' } },
    ],
  });
  assert.deepEqual(parsed.map((job) => job.title), ['Listed', 'Draft-ish', 'Hybrid']);
  assert.equal(parsed[0].salary, '$120k – $160k');
  assert.equal(parsed[2].workplaceType, 'hybrid');
  assert.equal(parsed[2].remote, false, 'Ashby marks Hybrid as isRemote too; never trust it');
});

test('Lever, Workable, SmartRecruiters, Remotive and Arbeitnow parse their public shapes', () => {
  const lever = parseLever([{ id: 'l1', text: 'Platform Engineer', hostedUrl: 'https://jobs.lever.co/acme/l1', categories: { location: 'Berlin', commitment: 'Full-time', team: 'Infra' }, description: '<p>Build <b>platforms</b></p>', createdAt: 1_700_000_000 }]);
  assert.equal(lever.length, 1);
  assert.equal(lever[0].description, 'Build platforms');
  assert.equal(lever[0].employmentType, 'Full-time');
  assert.ok(lever[0].publishedAt?.endsWith('Z'));

  const workable = parseWorkable({ jobs: [{ shortcode: 'w1', title: 'Designer', url: 'https://apply.workable.com/j/w1', location: { city: 'Lisbon' }, description: '<div>Design</div>', requirements: '<div>Portfolio</div>' }] });
  assert.equal(workable.length, 1);
  assert.match(workable[0].description || '', /Design\n\nPortfolio/);

  const sr = parseSmartRecruiters({ content: [{ id: 's1', name: 'Data Engineer', ref: 'https://jobs.smartrecruiters.com/Acme/s1', location: { city: 'Paris' }, jobAd: { sections: { jobDescription: { text: '<p>Pipelines</p>' } } } }] }, 'Acme');
  assert.equal(sr.length, 1);
  assert.equal(sr[0].description, 'Pipelines');

  const remotive = parseRemotive({ jobs: [{ id: 1, title: 'Support Engineer', url: 'https://remotive.example.com/1', company_name: 'Acme', candidate_required_location: 'Worldwide', description: '<p>Help people</p>', publication_date: T0 }] });
  assert.equal(remotive.length, 1);
  assert.equal(remotive[0].remote, true);

  const arbeitnow = parseArbeitnow({ data: [{ slug: 'a1', title: 'Ops', url: 'https://arbeitnow.example.com/a1', location: 'Munich', remote: true, description: '<p>Run things</p>', created_at: 1_700_000_000, job_types: ['full_time'] }] });
  assert.equal(arbeitnow.length, 1);
  assert.equal(arbeitnow[0].remote, true);
});

test('HN Who is hiring comments become structured jobs', () => {
  const parsed = parseHnHiringComments({
    hits: [
      { objectID: 'c1', parent_id: '100', comment_text: '<p>Acme | Backend Engineer | Remote</p><p>We use Go.</p>', created_at: T0 },
      { objectID: 'c2', parent_id: '999', comment_text: '<p>Unrelated reply</p>' },
    ],
  }, '100');
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].company, 'Acme');
  assert.match(parsed[0].title, /Backend Engineer/);
  assert.equal(parsed[0].remote, true);
  assert.equal(parsed[0].url, 'https://news.ycombinator.com/item?id=c1');
});

test('job items are normalized, scored and reject unsafe URLs', () => {
  const built = buildJobItem(
    { title: 'Senior Frontend Engineer', url: 'https://jobs.example.com/1', company: 'Acme', location: 'Remote', remote: true, description: '<p>React</p>' },
    company(),
    { nowIso: T0, nowMs: Date.parse(T0) },
  );
  assert.ok(built);
  assert.equal(built?.seniority, 'senior');
  assert.ok(built?.tags.includes('remote'));
  assert.ok(built?.tags.includes('senior'));
  assert.equal(built?.workplaceType, 'remote');
  assert.equal(built?.employmentType, '');
  assert.equal(buildJobItem({ title: 'Evil', url: 'javascript:alert(1)' }, company(), { nowIso: T0, nowMs: Date.parse(T0) }), null);
});

test('job ingestion walks endpoints (Lever EU fallback), dedupes and leases', async () => {
  const repo = new MemoryCraftRepository();
  await repo.upsertCraftCompany(company({ id: 'lever:acme', name: 'Acme', provider: 'lever', token: 'acme' }));
  const endpoints = jobEndpointsFor(company({ provider: 'lever', token: 'acme' }));
  assert.ok(endpoints[0].includes('api.lever.co'));
  assert.ok(endpoints.includes('https://api.eu.lever.co/v0/postings/acme?mode=json'));

  const calls: string[] = [];
  const fetch: CraftFetch = async (url) => {
    calls.push(url);
    if (url.includes('api.eu.lever.co')) {
      return { status: 200, text: JSON.stringify([{ id: 'eu1', text: 'Platform Engineer', hostedUrl: 'https://jobs.lever.co/acme/eu1', categories: { location: 'Remote' } }]), headers: {}, finalUrl: url };
    }
    return { status: 404, text: 'not found', headers: {}, finalUrl: url };
  };
  const stats = await runJobIngestion(repo, { fetch, now: () => T0, syncRegistry: false, log: () => {} });
  assert.equal(stats.claimed, true);
  assert.equal(stats.companies, 1);
  assert.equal(stats.inserted, 1, 'the EU fallback answered after the US host 404');
  assert.equal(calls.filter((url) => url.includes('api.eu.lever.co')).length, 1);

  const again = await runJobIngestion(repo, { fetch, now: () => T0, syncRegistry: false, log: () => {} });
  assert.equal(again.inserted, 0);
  assert.equal(again.updated, 1);
});

test('job ingestion isolates a failing board', async () => {
  const repo = new MemoryCraftRepository();
  await repo.upsertCraftCompany(company({ id: 'greenhouse:good', provider: 'greenhouse', token: 'good' }));
  await repo.upsertCraftCompany(company({ id: 'greenhouse:bad', provider: 'greenhouse', token: 'bad' }));
  const fetch: CraftFetch = async (url) => {
    if (url.includes('/bad/')) throw new Error('ATS down');
    return {
      status: 200,
      text: JSON.stringify({ jobs: [{ id: 1, title: 'Backend Engineer', absolute_url: 'https://boards.greenhouse.io/good/jobs/1', location: { name: 'Bengaluru, India' }, content: 'Build' }] }),
      headers: {},
      finalUrl: url,
    };
  };
  const stats = await runJobIngestion(repo, { fetch, now: () => T0, syncRegistry: false, log: () => {} });
  assert.equal(stats.okCompanies, 1);
  assert.equal(stats.failedCompanies, 1);
  assert.equal(stats.inserted, 1);
  assert.equal(stats.failures[0].companyId, 'greenhouse:bad');
});


// ---------------------------------------------------- taxonomy + curation

test('feed items carry the taxonomy subject and a 220 wpm reading time', () => {
  const item = buildFeedItem(
    { title: 'BFS on a bipartite graph', url: 'https://blog.example.com/bfs', summary: 'Short note.', content: 'word '.repeat(440) },
    source(),
    { nowIso: T0, nowMs: Date.parse(T0) },
  );
  assert.ok(item);
  assert.equal(item?.matchedSubject, 'discrete-mathematics');
  assert.equal(item?.readingMinutes, 2);
  const unclear = buildFeedItem(
    { title: 'Curl 2026 unwrapped with graphs', url: 'https://blog.example.com/curl', summary: 'A CLI release.' },
    source(),
    { nowIso: T0, nowMs: Date.parse(T0) },
  );
  assert.equal(unclear?.matchedSubject, null);
});

test('taxonomy never invents a subject below threshold or on excluded words', () => {
  assert.equal(matchSubject({ title: 'Curl 2026 unwrapped with graphs' }), null, 'a CLI release is not vector calculus');
  assert.equal(matchSubject({ title: 'Charting graphs with SVG and a dashboard' }), null, 'charting is not graph theory');
  assert.equal(matchSubject({ summary: 'we used curl in the field' }), null, 'weight 2 in the summary alone is below threshold');
  assert.equal(matchSubject({ title: 'Vector calculus: curl and divergence' }), 'engineering-mathematics');
  assert.equal(matchSubject({ title: 'BFS on a bipartite graph' }), 'discrete-mathematics');
  assert.equal(matchSubject({ summary: 'tcp multiplexer' }), 'computer-networks');
  assert.equal(matchSubject({ summary: 'attention mask' }), 'deep-learning');
  assert.equal(matchSubject({ title: 'Scaling a rate limiter' }), 'system-design');
});

test('excerpts are cleaned, clamped and counted at 220 wpm', () => {
  assert.equal(cleanExcerpt('The post Hello appeared first on Example.'), '');
  assert.equal(cleanExcerpt('By: Ada , Grace'), 'By: Ada, Grace');
  assert.equal(cleanExcerpt('  A  sentence ,  with   spaces.  '), 'A sentence, with spaces.');
  const long = `${'word '.repeat(80)}END`;
  const clamped = cleanExcerpt(long);
  assert.ok(clamped.length >= 240 && clamped.length <= 360, `clamped to ${clamped.length}`);
  assert.equal(readingMinutesFor(''), 1);
  assert.equal(readingMinutesFor('word '.repeat(440)), 2);
  assert.equal(extractMetaDescription('<meta name="description" content="A page about caches.">'), 'A page about caches.');
  assert.equal(extractMetaDescription('<meta property="og:description" content="OG text">'), 'OG text');
});

test('cron excerpt extraction follows the chain and skips non-HTML URLs', async () => {
  const calls: string[] = [];
  const fetch: CraftFetch = async (url) => {
    calls.push(url);
    if (url.startsWith('https://hn.algolia.com/api/v1/items/')) {
      return { status: 200, text: JSON.stringify({ text: 'An HN comment body that is long enough to be a useful excerpt for the card.' }), headers: {}, finalUrl: url };
    }
    if (url.includes('meta.example.com')) {
      return { status: 200, text: '<html><head><meta name="description" content="Meta description from the publisher."></head><body></body></html>', headers: {}, finalUrl: url };
    }
    throw new Error(`unexpected fetch ${url}`);
  };
  const hn = await extractCandidateExcerpt({ summary: '', content: '', url: 'https://news.ycombinator.com/item?id=1', externalId: '1' }, { kind: 'hn' }, fetch);
  assert.match(hn, /HN comment body/);
  const meta = await extractCandidateExcerpt({ summary: '', content: '', url: 'https://meta.example.com/post' }, { kind: 'rss' }, fetch);
  assert.equal(meta, 'Meta description from the publisher.');
  calls.length = 0;
  const pdf = await extractCandidateExcerpt({ summary: '', content: '', url: 'https://files.example.com/paper.pdf' }, { kind: 'rss' }, fetch);
  assert.equal(pdf, '');
  assert.deepEqual(calls, [], 'never fetch a PDF through the excerpt chain');
});

test('excerpt extraction falls back to linkedom + defuddle with async extractors off', async () => {
  const article = `<html><head><title>Cache invalidation</title></head><body><article><h1>Cache invalidation</h1><p>${'A cache key must change when the data behind it changes, or readers see stale rows. '.repeat(8)}</p></article></body></html>`;
  const fetch: CraftFetch = async (url) => ({ status: 200, text: article, headers: {}, finalUrl: url });
  const excerpt = await extractCandidateExcerpt(
    { summary: '', content: '', url: 'https://blog.example.com/cache-invalidation' },
    { kind: 'rss' },
    fetch,
  );
  assert.ok(excerpt.length > 0, 'defuddle extracted a usable excerpt');
  assert.ok(excerpt.length <= 360, `clamped to ${excerpt.length}`);
});

test('two-gate job filter keeps India/remote engineering roles only', () => {
  const opts = { nowIso: T0, nowMs: Date.parse(T0) };
  const acme = company();
  assert.equal(buildJobItem({ title: 'Robotics Technician', url: 'https://jobs.example.com/r1', location: 'Munich, Germany' }, acme, opts), null);
  assert.equal(buildJobItem({ title: 'Backend Engineer', url: 'https://jobs.example.com/r2', location: 'Remote (US only)' }, acme, opts), null);
  assert.equal(buildJobItem({ title: 'Backend Engineer', url: 'https://jobs.example.com/r2b', location: 'Remote - US' }, acme, opts), null, 'a named region restricts remote work even without "only"');
  assert.ok(buildJobItem({ title: 'Backend Engineer', url: 'https://jobs.example.com/r2c', location: 'Remote - Worldwide' }, acme, opts));
  assert.equal(buildJobItem({ title: 'Backend Engineer', url: 'https://jobs.example.com/r3', location: 'Bengaluru, India' }, acme, opts)?.location, 'Bengaluru, India');
  const remote = buildJobItem({ title: 'Backend Engineer', url: 'https://jobs.example.com/r4', location: 'Remote', remote: true }, acme, opts);
  assert.equal(remote?.remote, true);
  assert.equal(remote?.workplaceType, 'remote');
});

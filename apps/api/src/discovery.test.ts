import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createStore, type StoredUser } from './store.js';
import { resourcesFor, RESOURCE_UNIVERSES } from './resources.js';
import { canonicalizeUrl, canonicalKeyOf, dedupeCandidates, extractExternalIds, normalizeCandidate } from './discovery/candidates.js';
import { rankCandidates, scoreCandidate, matchesFollow, type LearnerRankContext, type RankInputs } from './discovery/ranking.js';
import { parseFeed, createRssAdapter } from './discovery/adapters/rss.js';
import { parseGithubSearch, createGithubAdapter } from './discovery/adapters/github.js';
import { parseArxivFeed, createArxivAdapter } from './discovery/adapters/arxiv.js';
import { createYoutubeAdapter, parseYoutubeSearch } from './discovery/adapters/youtube.js';
import { createSearchAdapter, parseBraveResults } from './discovery/adapters/search.js';
import { assertPublicUrl, guardedFetch } from './reader.js';
import { curatedCandidates, RSS_SOURCES, githubCutoff, githubQueriesFor } from './discovery/sources.js';
import { DiscoveryService, deterministicOriginalId } from './discovery/service.js';
import { makeRun, recoverStaleRun } from './discovery/jobs.js';
import { MemoryDiscoveryRepository } from './discovery/repository.js';
import { registerDiscoveryRoutes } from './discovery/routes.js';
import type {
  AdapterResult, CandidateInput, Clock, DiscoveryAdapter, StoredCandidate,
} from './discovery/schemas.js';
import { app as mainApp, discoveryService } from './server.js';
import { referencesFor } from './localKnowledge.js';

// ------------------------------------------------------------------ helpers

function makeRequest(app: any) {
  return function request(path: string, options: any = {}) {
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
  };
}

let seq = 0;
function fakeCandidate(over: Partial<CandidateInput> = {}): CandidateInput {
  seq += 1;
  return {
    provider: 'rss',
    providerItemId: `item-${seq}`,
    canonicalUrl: `https://example.com/posts/item-${seq}`,
    title: `A useful article about topic number ${seq}`,
    publisher: 'Example Publisher',
    description: 'A genuinely useful description that explains the idea in enough detail for a learner to judge it quickly.',
    contentType: 'article',
    publishedAt: new Date(Date.now() - 86_400_000).toISOString(),
    trustTier: 'high',
    topics: ['algorithms'],
    modules: ['Algorithms'],
    goal: 'gate-cs',
    availability: 'verified',
    ...over,
  };
}

function fakeAdapter(provider: DiscoveryAdapter['provider'], candidates: CandidateInput[] = [], opts: { throws?: boolean; status?: AdapterResult['status'] } = {}): DiscoveryAdapter {
  return {
    provider,
    async fetch() {
      if (opts.throws) throw new Error('provider exploded');
      return { provider, status: opts.status || 'ok', candidates };
    },
  };
}

function fakeClock(startMs = Date.parse('2026-12-09T10:00:00Z')) {
  let now = startMs;
  const clock: Clock = { nowMs: () => now, nowIso: () => new Date(now).toISOString() };
  return { clock, advance: (ms: number) => { now += ms; }, set: (ms: number) => { now = ms; } };
}

type HarnessOpts = {
  adapters?: DiscoveryAdapter[];
  llm?: any;
  llmConfigured?: () => boolean;
  readerFn?: (url: string) => Promise<any>;
  repository?: MemoryDiscoveryRepository;
  clock?: Clock;
  goal?: string;
};

async function makeHarness(opts: HarnessOpts = {}) {
  const store: any = createStore();
  const app = express();
  app.use(express.json());
  const param = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? '' : v ?? '');
  const requireUser = async (req: any, res: any) => {
    if (process.env.AUTH_MODE === 'google') { res.status(401).json({ error: 'Authentication required' }); return null; }
    const id = String(req.headers['x-demo-user'] || 'demo-user');
    let user: StoredUser | null = await store.getUser(id);
    if (!user) {
      user = await store.upsertUser({
        id, name: 'Discovery Tester', skillLevel: 'beginner', dailyMinutes: 60,
        avatar: {}, goals: [], activeGoal: opts.goal || 'gate-cs',
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      });
    }
    return user;
  };
  const service = new DiscoveryService({
    store,
    repository: opts.repository || new MemoryDiscoveryRepository(),
    adapters: opts.adapters ?? [],
    llm: opts.llm ?? null,
    llmConfigured: opts.llmConfigured || (() => false),
    readerFn: opts.readerFn,
    clock: opts.clock,
  });
  registerDiscoveryRoutes(app, { store, requireUser, param, now: () => new Date().toISOString(), service });
  return { app, store, service, request: makeRequest(app) };
}

async function pollRun(request: any, runId: string, headers: any, tries = 100) {
  for (let i = 0; i < tries; i += 1) {
    const result = await request(`/api/discover/runs/${runId}`, { headers });
    if (result.body?.status === 'completed' || result.body?.status === 'failed' || result.body?.status === 'cancelled') return result;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`run ${runId} did not finish`);
}

function storedCandidate(over: Partial<StoredCandidate> = {}): StoredCandidate {
  seq += 1;
  const url = over.canonicalUrl || `https://example.com/c/${seq}`;
  return {
    id: over.id || `cand-test-${seq}`,
    provider: 'rss',
    providerItemId: `pid-${seq}`,
    canonicalUrl: url,
    canonicalKey: canonicalKeyOf(canonicalizeUrl(url) || url),
    title: over.title || `Stored candidate ${seq} about algorithms`,
    publisher: over.publisher || 'Example Publisher',
    description: 'Detailed enough description for ranking tests.',
    contentType: 'article',
    trustTier: 'high',
    topics: ['algorithms'],
    modules: ['Algorithms'],
    goal: 'gate-cs',
    availability: 'verified',
    firstSeenAt: '2026-12-01T00:00:00Z',
    lastCheckedAt: '2026-12-09T00:00:00Z',
    publishedAt: '2026-12-08T00:00:00Z',
    ...over,
  } as StoredCandidate;
}

const baseCtx: LearnerRankContext = {
  goal: 'gate-cs',
  goalModules: ['Algorithms', 'Operating Systems', 'Databases'],
  completedModules: [],
  recentCompletedModules: [],
  nextModules: ['Algorithms'],
  inProgressModules: [],
  skillLevel: 'beginner',
  personalizationConsent: true,
  savedTopics: [],
};

function baseInputs(over: Partial<RankInputs> = {}): RankInputs {
  return {
    candidates: [],
    ctx: baseCtx,
    follows: [],
    hiddenIds: new Set(),
    reportedIds: new Set(),
    mutedPublishers: new Set(),
    mutedTopics: new Set(),
    seenAtMs: new Map(),
    nowMs: Date.parse('2026-12-09T10:00:00Z'),
    ...over,
  };
}

// --------------------------------------------------------------------- units

test('canonicalizeUrl strips tracking params, case, fragment and trailing slash', () => {
  assert.equal(
    canonicalizeUrl('HTTPS://Example.COM:443/posts/Hello/?utm_source=x&fbclid=abc&keep=1#frag'),
    'https://example.com/posts/Hello?keep=1',
  );
  assert.equal(canonicalizeUrl('http://example.com:80/a/b/'), 'https://example.com/a/b');
  assert.equal(canonicalizeUrl('not a url'), null);
  assert.equal(canonicalizeUrl('ftp://example.com/x'), null);
  assert.equal(canonicalizeUrl('https://user:pass@example.com/x'), null);
});

test('dedupe collides on provider id, canonical key and arXiv id', () => {
  const a = storedCandidate({ providerItemId: 'same-id', canonicalUrl: 'https://example.com/a?utm_medium=x' });
  const b = storedCandidate({ providerItemId: 'same-id', canonicalUrl: 'https://other.example/b' });
  const c = storedCandidate({ providerItemId: 'different', canonicalUrl: 'https://example.com/a' });
  assert.equal(dedupeCandidates([a, b, c]).length, 1);

  const p1 = storedCandidate({ provider: 'arxiv', providerItemId: '2601.00001v1', canonicalUrl: 'https://arxiv.org/abs/2601.00001v1', externalIds: { arxivId: '2601.00001' } });
  const p2 = storedCandidate({ provider: 'arxiv', providerItemId: '2601.00001v2', canonicalUrl: 'https://arxiv.org/abs/2601.00001v2', externalIds: { arxivId: '2601.00001' } });
  assert.equal(dedupeCandidates([p1, p2]).length, 1);
  assert.deepEqual(extractExternalIds('https://arxiv.org/abs/2601.00001v3'), { arxivId: '2601.00001' });
  assert.deepEqual(extractExternalIds('https://github.com/freeCodeCamp/freeCodeCamp'), { repoFullName: 'freecodecamp/freecodecamp' });
});

test('quality gate rejects missing publisher, spam, and bad urls', () => {
  assert.equal(normalizeCandidate(fakeCandidate({ publisher: '  ' }), '').ok, false);
  assert.equal(normalizeCandidate(fakeCandidate({ title: 'Free money click here to win!!!' }), '').ok, false);
  assert.equal(normalizeCandidate(fakeCandidate({ canonicalUrl: 'javascript:alert(1)' }), '').ok, false);
  const ok = normalizeCandidate(fakeCandidate({ title: '<b>Real</b> title here', description: '<p>Text</p>' }), '');
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.candidate.title, 'Real title here');
    assert.equal(ok.candidate.description, 'Text');
  }
});

test('ranking excludes muted and hidden, boosts followed, caps diversity', () => {
  const nowMs = Date.parse('2026-12-09T10:00:00Z');
  const muted = storedCandidate({ publisher: 'Muted Pub', canonicalUrl: 'https://a.example/muted' });
  const hidden = storedCandidate({ publisher: 'Good Pub', canonicalUrl: 'https://a.example/hidden' });
  const followedPub = storedCandidate({ publisher: 'Followed Pub', canonicalUrl: 'https://a.example/followed' });
  const inputs = baseInputs({
    candidates: [muted, hidden, followedPub],
    hiddenIds: new Set([hidden.id]),
    mutedPublishers: new Set(['muted pub']),
    follows: [{ id: 'f1', ownerId: 'u', kind: 'publisher', target: 'Followed Pub', createdAt: '2026-01-01T00:00:00Z' }],
  });
  const cards = rankCandidates(inputs);
  assert.equal(cards.some((c) => c.candidateId === muted.id), false);
  assert.equal(cards.some((c) => c.candidateId === hidden.id), false);
  assert.equal(cards[0]?.candidateId, followedPub.id);
  assert.match(cards[0]?.whyHere || '', /you follow/);

  // Diversity: 4 from same publisher + same primary topic -> at most 2.
  const many = [0, 1, 2, 3].map((i) => storedCandidate({
    publisher: 'Same Pub', title: `Distinct title about sorting number ${i}`, canonicalUrl: `https://same.example/${i}`,
  }));
  const diverse = rankCandidates(baseInputs({ candidates: many, nowMs }));
  assert.equal(diverse.length, 2, 'max 2 per publisher and per primary topic');
});

test('ranking: fewer than 5 cards when quality is low, consent-off ignores progress and seen history', () => {
  const weak = storedCandidate({
    trustTier: 'low', goal: 'web-dev', modules: ['React Ecosystem'], topics: ['react'],
    canonicalUrl: 'https://weak.example/a', availability: 'unverified',
  });
  const cards = rankCandidates(baseInputs({ candidates: [weak] }));
  assert.equal(cards.length, 0, 'low-quality off-goal material is not padded in');

  const candidate = storedCandidate({ canonicalUrl: 'https://consent.example/a' });
  const seen = new Map([[candidate.id, Date.parse('2026-12-08T00:00:00Z')]]);
  const on = scoreCandidate(candidate, baseInputs({ seenAtMs: new Map() }));
  const off = scoreCandidate(candidate, baseInputs({
    ctx: { ...baseCtx, personalizationConsent: false, completedModules: ['Algorithms'], nextModules: [], savedTopics: ['algorithms'] },
    seenAtMs: seen,
  }));
  assert.ok(on.score > off.score, `consent-off score ${off.score} should drop below consent-on ${on.score}`);
});

test('ranking dedupes near-duplicate titles within an edition', () => {
  const a = storedCandidate({ title: 'Understanding binary search trees deeply', canonicalUrl: 'https://n.example/1', publisher: 'Pub A' });
  const b = storedCandidate({ title: 'Understanding binary search trees deeply!', canonicalUrl: 'https://n.example/2', publisher: 'Pub B' });
  const cards = rankCandidates(baseInputs({ candidates: [a, b] }));
  assert.equal(cards.length, 1);
});

test('RSS and Atom parsers handle entities, CDATA and HTML-in-description, with caps', () => {
  const cdataOpen = '<' + '![CDATA[';
  const rss = `<?xml version="1.0"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>Feed</title>
    <item><title>Tom &amp; Jerry &lt;3 Algorithms</title><link>https://blog.example/one?utm_source=x</link>
    <dc:creator>Ada &amp; Co</dc:creator><pubDate>Mon, 08 Dec 2026 00:00:00 GMT</pubDate>
    <description>${cdataOpen}&lt;p&gt;Rich &lt;b&gt;HTML&lt;/b&gt; description with enough words to be useful for learners today${']]' + '>'}</description></item>
  </channel></rss>`;
  const parsed = parseFeed(rss, RSS_SOURCES[0]);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Tom & Jerry <3 Algorithms');
  assert.equal(parsed[0].author, 'Ada & Co');
  assert.equal(parsed[0].description.includes('<b>'), false);
  assert.match(parsed[0].description, /Rich/);

  const atom = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Atom Feed</title>
    <entry><title>Atom Post</title><link rel="alternate" href="https://blog.example/atom-post"/>
    <author><name>Grace Hopper</name></author><published>2026-12-01T00:00:00Z</published>
    <summary>Summary &quot;quoted&quot; text about compilers and parsers for curious learners.</summary></entry></feed>`;
  const atomParsed = parseFeed(atom, RSS_SOURCES[1]);
  assert.equal(atomParsed.length, 1);
  assert.equal(atomParsed[0].author, 'Grace Hopper');
  assert.equal(atomParsed[0].canonicalUrl, 'https://blog.example/atom-post');

  const items = Array.from({ length: 60 }, (_, i) => `<item><title>Item number ${i} about graphs</title><link>https://blog.example/${i}</link><description>Desc ${i}</description></item>`).join('');
  assert.equal(parseFeed(`<rss><channel>${items}</channel></rss>`, RSS_SOURCES[0]).length, 50);
});

test('GitHub and arXiv parsers preserve identity fields', () => {
  const gh = parseGithubSearch({
    items: [{
      full_name: 'freeCodeCamp/freeCodeCamp', name: 'freeCodeCamp', html_url: 'https://github.com/freeCodeCamp/freeCodeCamp',
      description: 'Learn to code for free', owner: { login: 'freeCodeCamp' }, topics: ['education'], pushed_at: '2026-12-01T00:00:00Z',
    }],
  }, 'web-dev');
  assert.equal(gh.length, 1);
  assert.equal(gh[0].providerItemId, 'freeCodeCamp/freeCodeCamp');
  assert.equal(gh[0].externalIds?.repoFullName, 'freecodecamp/freecodecamp');
  assert.equal(gh[0].contentType, 'repo');

  const arxiv = parseArxivFeed(`<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
    <entry><id>http://arxiv.org/abs/2601.00042v2</id><title>Attention Is All You Need Revisited</title>
    <author><name>Ashish V</name></author><published>2026-01-15T00:00:00Z</published><updated>2026-02-01T00:00:00Z</updated>
    <summary>We revisit attention with enough abstract text to summarize the contribution clearly.</summary>
    <category term="cs.LG"/><link href="https://arxiv.org/abs/2601.00042v2"/></entry></feed>`, 'ai-ml');
  assert.equal(arxiv.length, 1);
  assert.equal(arxiv[0].providerItemId, '2601.00042v2');
  assert.equal(arxiv[0].externalIds?.arxivId, '2601.00042');
  assert.equal(arxiv[0].contentType, 'paper');
});

test('YouTube and Brave adapters report not_configured without keys, and parse when present', async () => {
  const ctx: any = {
    etagCache: new Map(), deadlineMs: Date.now() + 1000, maxCallsLeft: () => 1,
    fetchText: async () => { throw new Error('must not be called'); },
  };
  assert.equal((await createYoutubeAdapter(undefined).fetch(ctx)).status, 'not_configured');
  assert.equal((await createSearchAdapter(undefined).fetch(ctx)).status, 'not_configured');
  assert.equal((await createGithubAdapter(undefined).fetch({ ...ctx, goal: 'web-dev', fetchText: async () => ({ status: 403, text: '', headers: { 'x-ratelimit-remaining': '0' }, finalUrl: '' }) })).status, 'quota');

  const yt = parseYoutubeSearch({ items: [{ id: { videoId: 'abc123XYZ_-', }, snippet: { title: 'Graphs in 20 minutes', channelTitle: 'Example Channel', description: 'BFS and DFS explained', publishedAt: '2026-12-01T00:00:00Z' } }] });
  assert.equal(yt[0].externalIds?.videoId, 'abc123XYZ_-');
  assert.equal(yt[0].contentType, 'video');
  const brave = parseBraveResults({ web: { results: [{ title: 'Great Article', url: 'https://site.example/post', description: 'Worth reading', profile: { name: 'Site' } }] } });
  assert.equal(brave[0].publisher, 'Site');
});

test('SSRF guard rejects private addresses and redirects to private hosts', async () => {
  const mkLookup = (address: string) => async () => [{ address, family: address.includes(':') ? 6 : 4 }];
  for (const addr of ['127.0.0.1', '10.0.0.5', '192.168.1.1', '172.16.0.9', '169.254.169.254', '::1']) {
    await assert.rejects(() => assertPublicUrl('https://example.com/x', mkLookup(addr)), /private/);
  }
  // Expanded / hex IPv4-mapped / NAT64-embedded forms of private addresses
  // must not slip past the IPv6 parser.
  for (const addr of ['0:0:0:0:0:0:0:1', '::ffff:7f00:1', '::ffff:7f00:0001', '0:0:0:0:0:ffff:127.0.0.1', 'fec0::1', '64:ff9b::a9fe:a9fe', 'ff02::1', '2002:7f00:1::1', '64:ff9b:1::a9fe:a9fe', ':::1']) {
    await assert.rejects(() => assertPublicUrl('https://example.com/x', mkLookup(addr)), /private/, addr);
  }
  // Public IPv4-mapped addresses stay allowed.
  const mappedPublic = await assertPublicUrl('https://example.com/x', mkLookup('::ffff:808:808'));
  assert.equal(mappedPublic.hostname, 'example.com');
  await assert.rejects(() => assertPublicUrl('https://metadata.google.internal/x', mkLookup('8.8.8.8')), /not available/);
  const ok = await assertPublicUrl('https://example.com/x', mkLookup('93.184.216.34'));
  assert.equal(ok.hostname, 'example.com');

  const fetchImpl = (async () => new Response(null, { status: 302, headers: { location: 'https://169.254.169.254/latest/meta-data/' } })) as any;
  await assert.rejects(() => guardedFetch('https://example.com/start', {
    lookupFn: async (host: string) => [{ address: host === 'example.com' ? '93.184.216.34' : '169.254.169.254', family: 4 }],
    fetchImpl,
  }), /private|not available/);
});

test('guardedFetch strips credential headers on cross-origin redirects', async () => {
  const seen: Array<Record<string, string>> = [];
  let hop = 0;
  const fetchImpl = (async (_url: any, init: any) => {
    seen.push({ ...(init.headers || {}) });
    hop += 1;
    if (hop === 1) return new Response(null, { status: 302, headers: { location: 'https://other.example.net/next' } });
    return new Response('ok', { status: 200 });
  }) as any;
  await guardedFetch('https://api.github.com/search/repositories?q=x', {
    lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
    fetchImpl,
    headers: { authorization: 'Bearer SECRET', 'x-subscription-token': 'TOK2' },
  });
  assert.equal(seen.length, 2);
  assert.equal(seen[0].authorization, 'Bearer SECRET', 'first hop carries the provider credential');
  assert.equal(seen[1].authorization, undefined, 'cross-origin redirect target must not receive it');
  assert.equal(seen[1]['x-subscription-token'], undefined);
  assert.ok(seen[1]['user-agent'], 'non-credential headers survive the redirect');
});

test('curated parity: every resources.ts item becomes an unverified candidate', () => {
  const candidates = curatedCandidates();
  let expected = 0;
  for (const goal of RESOURCE_UNIVERSES) {
    const resources = resourcesFor(goal).resources;
    expected += resources.length;
    for (const r of resources) {
      assert.ok(candidates.some((c) => c.providerItemId === r.id && c.goal === goal), `missing ${r.id}`);
    }
  }
  assert.equal(candidates.length, expected);
  assert.ok(candidates.every((c) => c.availability === 'unverified' && c.provider === 'curated'));
});

// --------------------------------------------------------------- integration

test('first feed GET builds, then serves a ready edition with honest whyHere', async () => {
  const { request } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])] });
  const headers = { 'x-demo-user': 'feed-builder' };
  const first = await request('/api/discover/feed?view=for-you', { headers });
  assert.equal(first.status, 200);
  assert.equal(first.body.status, 'building');
  assert.ok(first.body.runId);
  const run = await pollRun(request, first.body.runId, headers);
  assert.equal(run.body.status, 'completed');
  const ready = await request('/api/discover/feed?view=for-you', { headers });
  assert.equal(ready.body.status, 'ready');
  assert.ok(ready.body.cards.length >= 1 && ready.body.cards.length <= 8);
  assert.ok(ready.body.cards.every((c: any) => typeof c.whyHere === 'string' && c.whyHere.length > 0));
  assert.equal(new Set(ready.body.cards.map((c: any) => c.candidateId)).size, ready.body.cards.length, 'no duplicate cards');
  assert.equal(ready.body.providerCoverage.curated, 'ok');
  assert.equal(ready.body.providerCoverage.youtube, 'not_configured');
});

test('refresh is idempotent by key; active run returns 202, completed within cooldown returns 429', async () => {
  const gate: { release: (() => void) | null } = { release: null };
  let gated = true;
  const gatedAdapter: DiscoveryAdapter = {
    provider: 'rss',
    async fetch() {
      if (gated) await new Promise<void>((resolve) => { gate.release = resolve; });
      return { provider: 'rss', status: 'ok' as const, candidates: [fakeCandidate()] };
    },
  };
  const { request } = await makeHarness({ adapters: [gatedAdapter] });
  const headers = { 'x-demo-user': 'refresh-user' };
  const first = await request('/api/discover/refresh', { method: 'POST', headers: { ...headers, 'idempotency-key': 'refresh-key-1' }, body: { view: 'for-you' } });
  assert.equal(first.status, 202);
  const again = await request('/api/discover/refresh', { method: 'POST', headers: { ...headers, 'idempotency-key': 'refresh-key-1' }, body: { view: 'for-you' } });
  assert.equal(again.status, 202);
  assert.equal(again.body.runId, first.body.runId, 'same key returns the original run');
  const duringActive = await request('/api/discover/refresh', { method: 'POST', headers: { ...headers, 'idempotency-key': 'refresh-key-2' }, body: { view: 'for-you' } });
  assert.equal(duringActive.status, 202, 'manual refresh while a run is ACTIVE returns the active run, not 429');
  assert.equal(duringActive.body.runId, first.body.runId);
  gated = false;
  gate.release?.();
  await pollRun(request, first.body.runId, headers);
  const second = await request('/api/discover/refresh', { method: 'POST', headers: { ...headers, 'idempotency-key': 'refresh-key-3' }, body: { view: 'for-you' } });
  assert.equal(second.status, 429);
  assert.equal(second.body.code, 'REFRESH_COOLDOWN');
});

test('concurrent refreshes with the same key create exactly one run', async () => {
  const { request } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])] });
  const headers = { 'x-demo-user': 'conc-refresh-user' };
  const results = await Promise.all(Array.from({ length: 5 }, () => request('/api/discover/refresh', {
    method: 'POST', headers: { ...headers, 'idempotency-key': 'conc-key-1' }, body: { view: 'for-you' },
  })));
  assert.ok(results.every((r) => r.status === 202), JSON.stringify(results.map((r) => r.status)));
  assert.equal(new Set(results.map((r) => r.body.runId)).size, 1, 'all concurrent retries return the single created run');
  await pollRun(request, results[0].body.runId, headers);
});

test('route body validation, follow cap, and preferences mass-assignment guards', async () => {
  const { request, service } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])] });
  const headers = { 'x-demo-user': 'validation-user' };

  // Non-string bodies must not be coerced via String(value) into junk state.
  assert.equal((await request('/api/discover/explore', { method: 'POST', headers, body: { query: { q: 'graphs' } } })).status, 400);
  assert.equal((await request('/api/discover/follows', { method: 'POST', headers, body: { kind: 'publisher', target: { name: 'Pub' } } })).status, 400);
  assert.equal((await request('/api/discover/items/cand_abc123/report', { method: 'POST', headers, body: { reason: 42 } })).status, 400);
  assert.equal((await request('/api/discover/items/cand_abc123/hide', { method: 'POST', headers, body: { reason: ['x'] } })).status, 400);

  // Preferences PUT ignores ownerId and unknown fields (no mass assignment).
  const put = await request('/api/discover/preferences', {
    method: 'PUT', headers, body: { ownerId: 'victim-user', personalizationConsent: false, isAdmin: true },
  });
  assert.equal(put.status, 200);
  assert.equal(put.body.ownerId, 'validation-user');
  assert.equal(put.body.isAdmin, undefined);
  const victimPrefs = await request('/api/discover/preferences', { headers: { 'x-demo-user': 'victim-user' } });
  assert.equal(victimPrefs.body.personalizationConsent, true, 'victim preferences untouched');

  // Follow cap: seed 200 follows in the repo, then a new distinct follow is
  // rejected while re-following an existing target still succeeds.
  const repo: any = (service as any).repoOverride;
  await service.init();
  for (let i = 0; i < 200; i += 1) {
    await repo.saveFollow({ id: `seed-follow-${i}`, ownerId: 'validation-user', kind: 'publisher', target: `Seed Pub ${i}`, createdAt: '2026-12-09T00:00:00Z' });
  }
  const capped = await request('/api/discover/follows', { method: 'POST', headers, body: { kind: 'publisher', target: 'One More Pub' } });
  assert.equal(capped.status, 400);
  assert.equal(capped.body.code, 'FOLLOW_LIMIT');
  const dupe = await request('/api/discover/follows', { method: 'POST', headers, body: { kind: 'publisher', target: 'Seed Pub 0' } });
  assert.equal(dupe.status, 201, 're-following an existing target returns the existing follow');
});

test('save, hide and follow persist and shape the next edition', async () => {
  const fc = fakeClock();
  const candidates = [
    fakeCandidate({ title: 'Binary search invariant masterclass', publisher: 'Algo Pub', providerItemId: 'algo-1', canonicalUrl: 'https://algo.example/binary-search' }),
    fakeCandidate({ title: 'Sorting networks visualized interactively', publisher: 'Algo Pub', providerItemId: 'algo-2', canonicalUrl: 'https://algo.example/sorting' }),
  ];
  const { request } = await makeHarness({ adapters: [fakeAdapter('rss', candidates)], clock: fc.clock });
  const headers = { 'x-demo-user': 'shape-user' };
  const first = await request('/api/discover/feed', { headers });
  await pollRun(request, first.body.runId, headers);
  const firstFeed = await request('/api/discover/feed', { headers });
  const hiddenCard = firstFeed.body.cards.find((c: any) => c.title.includes('Sorting'));
  const savedCard = firstFeed.body.cards.find((c: any) => c.title.includes('Binary'));
  assert.ok(hiddenCard && savedCard);

  assert.equal((await request(`/api/discover/items/${savedCard.candidateId}/save`, { method: 'POST', headers, body: {} })).status, 201);
  const saved = await request('/api/discover/saved', { headers });
  assert.equal(saved.body.items.length, 1);
  assert.equal(saved.body.items[0].candidateId, savedCard.candidateId);

  assert.equal((await request(`/api/discover/items/${hiddenCard.candidateId}/hide`, { method: 'POST', headers, body: { reason: 'too basic' } })).status, 200);
  assert.equal((await request('/api/discover/follows', { method: 'POST', headers, body: { kind: 'publisher', target: 'Algo Pub' } })).status, 201);
  const following = await request('/api/discover/following', { headers });
  assert.ok(following.body.items.length >= 1, 'following surfaces followed publisher');
  assert.equal(following.body.items.some((c: any) => c.candidateId === hiddenCard.candidateId), false, 'hidden stays out of following');

  fc.advance(61_000);
  const refresh = await request('/api/discover/refresh', { method: 'POST', headers, body: { view: 'for-you' } });
  assert.equal(refresh.status, 202);
  await pollRun(request, refresh.body.runId, headers);
  const next = await request('/api/discover/feed', { headers });
  assert.equal(next.body.cards.some((c: any) => c.candidateId === hiddenCard.candidateId), false, 'hidden excluded from next edition');
});

test('cross-user access is existence-hiding (404)', async () => {
  const { request } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])] });
  const a = { 'x-demo-user': 'owner-a' };
  const b = { 'x-demo-user': 'intruder-b' };
  const created = await request('/api/discover/refresh', { method: 'POST', headers: { ...a, 'idempotency-key': 'owner-run-1' }, body: {} });
  assert.equal(created.status, 202);
  assert.equal((await request(`/api/discover/runs/${created.body.runId}`, { headers: b })).status, 404);
  await pollRun(request, created.body.runId, a);
  const feed = await request('/api/discover/feed', { headers: a });
  const candidateId = feed.body.cards[0].candidateId;
  assert.equal((await request(`/api/discover/items/${candidateId}/save`, { method: 'POST', headers: a, body: {} })).status, 201);
  assert.equal((await request(`/api/discover/items/${candidateId}/save`, { method: 'DELETE', headers: b })).status, 404, 'B cannot unsave A\'s row');
  const follow = await request('/api/discover/follows', { method: 'POST', headers: a, body: { kind: 'publisher', target: 'Some Publisher' } });
  assert.equal((await request(`/api/discover/follows/${follow.body.id}`, { method: 'DELETE', headers: b })).status, 404, 'B cannot delete A\'s follow');
  assert.equal((await request('/api/discover/saved', { headers: b })).body.items.length, 0);
});

test('migrate-saved is idempotent, skips unknown ids, rejects >500', async () => {
  const { request } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])] });
  const headers = { 'x-demo-user': 'migrate-user' };
  const first = await request('/api/discover/migrate-saved', { method: 'POST', headers, body: { ids: ['web-dev', 'no-such-id', 'gate-overflow'] } });
  assert.equal(first.status, 200);
  assert.equal(first.body.migrated, 2);
  assert.equal(first.body.skipped, 1);
  const again = await request('/api/discover/migrate-saved', { method: 'POST', headers, body: { ids: ['web-dev', 'no-such-id', 'gate-overflow'] } });
  assert.equal(again.body.migrated, 0);
  assert.equal(again.body.skipped, 3);
  const tooMany = await request('/api/discover/migrate-saved', { method: 'POST', headers, body: { ids: Array.from({ length: 501 }, (_, i) => `id-${i}`) } });
  assert.equal(tooMany.status, 400);
});

test('preferences roundtrip and consent-off reaches ranking inputs', async () => {
  const { request, service } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])] });
  const headers = { 'x-demo-user': 'prefs-user' };
  const put = await request('/api/discover/preferences', { method: 'PUT', headers, body: { personalizationConsent: false, mutedPublishers: ['Spammy Pub'] } });
  assert.equal(put.status, 200);
  assert.equal(put.body.personalizationConsent, false);
  const got = await request('/api/discover/preferences', { headers });
  assert.deepEqual(got.body.mutedPublishers, ['Spammy Pub']);
  assert.equal((await service.getPreferences('prefs-user')).personalizationConsent, false);
});

test('provider failure yields a partial edition; total failure preserves the previous edition', async () => {
  const { request } = await makeHarness({ adapters: [fakeAdapter('rss', [], { throws: true })] });
  const headers = { 'x-demo-user': 'partial-user' };
  const first = await request('/api/discover/feed', { headers });
  const run = await pollRun(request, first.body.runId, headers);
  assert.equal(run.body.status, 'completed', 'curated pool still builds an edition');
  const feed = await request('/api/discover/feed', { headers });
  assert.equal(feed.body.providerCoverage.rss, 'failed');
  assert.equal(feed.body.edition.status, 'partial');
  assert.ok(feed.body.cards.length >= 1);

  // Total failure on a direct service: empty catalog pool + throwing adapter.
  class EmptyRepo extends MemoryDiscoveryRepository {
    override async listCandidates() { return []; }
  }
  const repo = new EmptyRepo();
  const store: any = createStore();
  const service = new DiscoveryService({
    store, repository: repo, adapters: [fakeAdapter('rss', [], { throws: true })],
    llm: null, llmConfigured: () => false,
  });
  await service.init();
  const previous = {
    id: 'edition-prev', ownerId: 'total-fail-user', scopeKey: 'gate-cs', view: 'for-you' as const,
    status: 'ready' as const, rankingVersion: 'rank-v1', cards: [], providerCoverage: {}, createdAt: '2026-12-09T09:00:00Z',
  };
  await repo.saveEdition(previous);
  const refreshRun = await service.requestRefresh('total-fail-user', 'for-you', 'total-fail-1');
  await service.executeRun(refreshRun.run.id);
  let after = await service.getRun('total-fail-user', refreshRun.run.id);
  for (let i = 0; i < 50 && after?.status !== 'failed' && after?.status !== 'completed'; i += 1) {
    await new Promise((r) => setTimeout(r, 20));
    after = await service.getRun('total-fail-user', refreshRun.run.id);
  }
  assert.equal(after?.status, 'failed');
  const latest = await repo.latestEdition('total-fail-user', 'gate-cs', 'for-you');
  assert.equal(latest?.id, 'edition-prev', 'previous edition untouched on total failure');
});

test('stale edition is served and enqueues exactly one deduped refresh', async () => {
  const fc = fakeClock();
  const gate: { release: (() => void) | null } = { release: null };
  let gated = false;
  const gatedAdapter: DiscoveryAdapter = {
    provider: 'rss',
    async fetch() {
      if (gated) await new Promise<void>((resolve) => { gate.release = resolve; });
      return { provider: 'rss', status: 'ok' as const, candidates: [fakeCandidate()] };
    },
  };
  const { request } = await makeHarness({ adapters: [gatedAdapter], clock: fc.clock });
  const headers = { 'x-demo-user': 'stale-user' };
  const first = await request('/api/discover/feed', { headers });
  await pollRun(request, first.body.runId, headers);
  gated = true;
  fc.advance(7 * 60 * 60 * 1000);
  const stale = await request('/api/discover/feed', { headers });
  assert.equal(stale.body.status, 'stale');
  assert.ok(stale.body.runId, 'stale response carries the refresh run');
  assert.ok(stale.body.cards.length >= 1, 'stale edition still served');
  const again = await request('/api/discover/feed', { headers });
  assert.equal(again.body.status, 'stale');
  assert.equal(again.body.runId, stale.body.runId, 'second stale GET reuses the same run');
  gate.release?.();
  await pollRun(request, stale.body.runId, headers);
  const fresh = await request('/api/discover/feed', { headers });
  assert.equal(fresh.body.status, 'ready');
});

test('explore returns bounded ranked ephemeral results; transform is honest about the reader allowlist', async () => {
  const readerFn = async (url: string) => ({
    markdown: `# Heading\n\n${'Substantive article text about graphs and sorting with plenty of detail for learners. '.repeat(8)}`,
    excerpt: 'short',
  });
  const exploreCandidate = fakeCandidate({
    provider: 'search', providerItemId: 'search-1', title: 'Graph algorithms search result',
    canonicalUrl: 'https://search.example/graphs', goal: 'gate-cs',
  });
  const { request, service } = await makeHarness({
    adapters: [fakeAdapter('search', [exploreCandidate])],
    readerFn,
  });
  const headers = { 'x-demo-user': 'explore-user' };
  const explored = await request('/api/discover/explore', { method: 'POST', headers, body: { query: 'graph algorithms' } });
  assert.equal(explored.status, 200);
  assert.ok(explored.body.items.length >= 1);
  assert.equal(explored.body.providerCoverage.curated, 'ok', 'local catalog search is honestly reported');
  assert.equal(explored.body.providerCoverage.rss, undefined, 'providers Explore does not query are omitted, not mislabelled');
  assert.equal((await request('/api/discover/explore', { method: 'POST', headers, body: { query: 'x' } })).status, 400);

  // Allowlisted curated candidate -> extractive ready artifact.
  const feedFirst = await request('/api/discover/feed', { headers });
  await pollRun(request, feedFirst.body.runId, headers);
  const feed = await request('/api/discover/feed', { headers });
  const curatedCard = feed.body.cards.find((c: any) => c.provider === 'curated');
  // Force the curated transform regardless of ranking composition.
  const repo: any = (service as any).repoOverride;
  const curated = (await repo.listCandidates({ providers: ['curated'], limit: 5 })).find((c: any) => c.canonicalUrl.includes('developer.mozilla.org')) || curatedCard;
  assert.ok(curated);
  const transformed = await request(`/api/discover/items/${curated.candidateId || curated.id}/transform`, { method: 'POST', headers, body: {} });
  assert.equal(transformed.status, 200);
  assert.equal(transformed.body.status, 'ready');
  const artifact = await service.getArtifact('explore-user', transformed.body.artifactId);
  assert.equal(artifact?.summaryMode, 'extractive');
  assert.ok((artifact?.summary || '').length > 0);

  // Fresh Explore candidates are persisted, so actions work on them;
  // a non-allowlisted host still yields needs_attention, never fake success.
  const stored = await repo.listCandidates({ limit: 500 });
  const outsideStored = stored.find((c: any) => c.canonicalUrl.includes('search.example'));
  assert.ok(outsideStored, 'explore fresh candidate persisted');
  const t2 = await request(`/api/discover/items/${outsideStored.id}/transform`, { method: 'POST', headers, body: {} });
  assert.equal(t2.status, 200);
  assert.equal(t2.body.status, 'needs_attention');
  const savedOutside = await request(`/api/discover/items/${outsideStored.id}/save`, { method: 'POST', headers, body: {} });
  assert.equal(savedOutside.status, 201, 'save works on a persisted explore candidate');
});

test('swarm original generation validates claim references', async () => {
  const goodLlm = async () => ({
    text: JSON.stringify({
      title: 'Graph traversal, distilled',
      blocks: [{ type: 'text', text: 'Breadth-first search explores level by level, which guarantees shortest paths in unweighted graphs.', claimRefs: ['PLACEHOLDER'] }],
    }),
  });
  // Wire claimRefs dynamically: first build edition to learn candidate ids is
  // racy, so instead use a fake LLM that echoes the delimited candidateId.
  const dynamicLlm = async (messages: Array<{ content: string }>) => {
    const match = messages[1].content.match(/candidateId=([A-Za-z0-9_]+)/);
    return {
      text: JSON.stringify({
        title: 'Graph traversal, distilled',
        blocks: [{ type: 'text', text: 'Breadth-first search explores level by level, which guarantees shortest paths in unweighted graphs.', claimRefs: [match?.[1]] }],
      }),
    };
  };
  void goodLlm;
  const { request } = await makeHarness({
    adapters: [fakeAdapter('rss', [fakeCandidate({ title: 'Graph traversal deep dive article', canonicalUrl: 'https://graphs.example/bfs' })])],
    llm: dynamicLlm,
    llmConfigured: () => true,
  });
  const headers = { 'x-demo-user': 'swarm-user' };
  const first = await request('/api/discover/feed', { headers });
  await pollRun(request, first.body.runId, headers);
  const feed = await request('/api/discover/feed', { headers });
  assert.ok(feed.body.cards.some((c: any) => c.origin === 'swarm_original'), 'valid generation becomes a labelled original card');

  const badLlm = async () => ({ text: JSON.stringify({ title: 'Bad refs', blocks: [{ type: 'text', text: 'Invented claim with no source.', claimRefs: ['cand_doesnotexist'] }] }) });
  const bad = await makeHarness({
    adapters: [fakeAdapter('rss', [fakeCandidate({ title: 'Another graph traversal article here', canonicalUrl: 'https://graphs.example/dfs', providerItemId: 'bad-1' })])],
    llm: badLlm,
    llmConfigured: () => true,
  });
  const bh = { 'x-demo-user': 'swarm-bad-user' };
  const bFirst = await bad.request('/api/discover/feed', { headers: bh });
  await pollRun(bad.request, bFirst.body.runId, bh);
  const bFeed = await bad.request('/api/discover/feed', { headers: bh });
  assert.equal(bFeed.body.cards.some((c: any) => c.origin === 'swarm_original'), false, 'invalid claimRefs discard the original silently');
  assert.ok(bFeed.body.cards.length >= 1, 'edition still served without original');
});

test('unauthenticated requests get 401 in google auth mode', async () => {
  const saved = process.env.AUTH_MODE;
  process.env.AUTH_MODE = 'google';
  try {
    const { request } = await makeHarness({});
    const result = await request('/api/discover/feed');
    assert.equal(result.status, 401);
  } finally {
    if (saved === undefined) delete process.env.AUTH_MODE; else process.env.AUTH_MODE = saved;
  }
});

test('main server mounts discovery with fake adapters injected', async () => {
  const prevLlm = (discoveryService as any).llm;
  discoveryService.adapters = [fakeAdapter('rss', [fakeCandidate({ providerItemId: 'main-1', canonicalUrl: 'https://main.example/graphs' })])];
  if (typeof (discoveryService as any).setLlm === 'function') (discoveryService as any).setLlm(null, () => false);
  try {
    const req = makeRequest(mainApp);
    const headers = { 'x-demo-user': 'main-smoke-user' };
    const first = await req('/api/discover/feed?view=for-you', { headers });
    assert.equal(first.status, 200);
    assert.equal(first.body.status, 'building');
    await pollRun(req, first.body.runId, headers);
    const ready = await req('/api/discover/feed?view=for-you', { headers });
    assert.equal(ready.body.status, 'ready');
    assert.ok(ready.body.cards.length >= 1);
  } finally {
    discoveryService.adapters = [];
    if (typeof (discoveryService as any).setLlm === 'function') (discoveryService as any).setLlm(prevLlm ?? null, () => false);
  }
});

// ------------------------------------------------------- hardening regressions

test('zombie fencing: superseded worker cannot save edition; recovery bumps fencing token', async () => {
  const repo = new MemoryDiscoveryRepository();
  await repo.init();
  const nowIso = new Date().toISOString();
  const run = makeRun({ ownerId: 'zombie-user', scopeKey: 'gate-cs', view: 'for-you', trigger: 'test', idempotencyKey: 'zombie-1', nowIso });
  await repo.createRun(run);
  const claimedA = await repo.claimRun(run.id, 'worker-a', new Date(Date.now() + 90_000).toISOString(), nowIso);
  assert.ok(claimedA);
  await repo.updateRun(run.id, { leaseExpiresAt: new Date(Date.now() - 1000).toISOString() }, claimedA.fencingToken);
  const claimedB = await repo.claimRun(run.id, 'worker-b', new Date(Date.now() + 90_000).toISOString(), new Date().toISOString());
  assert.ok(claimedB);
  assert.ok(claimedB.fencingToken > claimedA.fencingToken);
  const edition: any = {
    id: 'edition-zombie', ownerId: 'zombie-user', scopeKey: 'gate-cs', view: 'for-you', status: 'ready',
    rankingVersion: 'rank-v1', cards: [], providerCoverage: { curated: 'ok' }, createdAt: new Date().toISOString(),
  };
  assert.equal(await repo.completeRunWithEdition(run.id, claimedA.fencingToken, edition, { curated: 'ok' }), false, 'stale token must not persist');
  assert.equal(await repo.latestEdition('zombie-user', 'gate-cs', 'for-you'), null);
  assert.equal(await repo.completeRunWithEdition(run.id, claimedB.fencingToken, edition, { curated: 'ok' }), true);
  assert.equal((await repo.latestEdition('zombie-user', 'gate-cs', 'for-you'))?.id, 'edition-zombie');

  const run2 = makeRun({ ownerId: 'zombie-user', scopeKey: 'gate-cs', view: 'for-you', trigger: 'test', idempotencyKey: 'zombie-2', nowIso });
  await repo.createRun(run2);
  const claimed2 = await repo.claimRun(run2.id, 'worker-a', new Date(Date.now() - 1000).toISOString(), nowIso);
  assert.ok(claimed2);
  const fresh2 = (await repo.getRun(run2.id))!;
  const recovered = await recoverStaleRun(repo, fresh2, async () => undefined, Date.now());
  assert.equal(recovered.status, 'failed');
  assert.ok(recovered.fencingToken > claimed2.fencingToken, 'recoverStaleRun bumps the fencing token');
});

test('queued stale run is re-dispatched on read; attempt cap marks attempts_exceeded', async () => {
  const { request, service } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])] });
  const repo: any = (service as any).repoOverride;
  await service.init();
  const past = new Date(Date.now() - 130_000).toISOString();
  const queued = makeRun({ ownerId: 'queued-user', scopeKey: 'gate-cs', view: 'for-you', trigger: 'test', idempotencyKey: 'queued-1', nowIso: past });
  await repo.createRun(queued);
  const headers = { 'x-demo-user': 'queued-user' };
  const feed = await request('/api/discover/feed?view=for-you', { headers });
  assert.equal(feed.body.status, 'building');
  assert.equal(feed.body.runId, queued.id, 'sweeper re-dispatches the expired queued run itself');
  const done = await pollRun(request, queued.id, headers);
  assert.equal(done.body.status, 'completed');

  const capped = { ...makeRun({ ownerId: 'cap-user', scopeKey: 'gate-cs', view: 'for-you', trigger: 'test', idempotencyKey: 'cap-1', nowIso: past }), attempt: 3 };
  await repo.createRun(capped);
  const cappedFeed = await request('/api/discover/feed?view=for-you', { headers: { 'x-demo-user': 'cap-user' } });
  assert.equal(cappedFeed.body.status, 'failed');
  assert.equal(cappedFeed.body.errorCode, 'attempts_exceeded');
  const cappedRun = await repo.getRun(capped.id);
  assert.equal(cappedRun.status, 'failed');
  assert.equal(cappedRun.attempt, 3, 'never claimed past the cap');
});

test('cancel endpoint: idempotent, blocks the running worker from saving, fresh run next feed', async () => {
  const gate: { release: (() => void) | null } = { release: null };
  let gated = true;
  const gatedAdapter: DiscoveryAdapter = {
    provider: 'rss',
    async fetch() {
      if (gated) await new Promise<void>((resolve) => { gate.release = resolve; });
      return { provider: 'rss', status: 'ok' as const, candidates: [fakeCandidate()] };
    },
  };
  const { request, service } = await makeHarness({ adapters: [gatedAdapter] });
  const repo: any = (service as any).repoOverride;
  await service.init();
  const headers = { 'x-demo-user': 'cancel-user' };
  const first = await request('/api/discover/feed?view=for-you', { headers });
  assert.equal(first.body.status, 'building');
  await new Promise((r) => setTimeout(r, 50));
  const cancelled = await request(`/api/discover/runs/${first.body.runId}/cancel`, { method: 'POST', headers, body: {} });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.status, 'cancelled');
  const again = await request(`/api/discover/runs/${first.body.runId}/cancel`, { method: 'POST', headers, body: {} });
  assert.equal(again.body.status, 'cancelled', 'cancel is idempotent');
  assert.equal((await request(`/api/discover/runs/${first.body.runId}/cancel`, { method: 'POST', headers: { 'x-demo-user': 'someone-else' }, body: {} })).status, 404, 'foreign cancel is existence-hiding');
  assert.equal((await request('/api/discover/runs/bad!!id/cancel', { method: 'POST', headers, body: {} })).status, 400);
  gated = false;
  gate.release?.();
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(await repo.latestEdition('cancel-user', 'gate-cs', 'for-you'), null, 'cancelled worker saved nothing');
  const failedFeed = await request('/api/discover/feed?view=for-you', { headers });
  assert.equal(failedFeed.body.status, 'failed', 'corpse is reported failed, not building');
  const freshFeed = await request('/api/discover/feed?view=for-you', { headers });
  assert.equal(freshFeed.body.status, 'building');
  assert.notEqual(freshFeed.body.runId, first.body.runId, 'next getFeed creates a fresh run');
  await pollRun(request, freshFeed.body.runId, headers);
});

test('transform: 24h dedupe, idempotency replay, empty-header fallthrough, URL stripping', async () => {
  const readerFn = async () => ({
    markdown: `# Heading\n\n${'Substantive article text about graphs and sorting with plenty of detail for learners. '.repeat(8)}`,
    excerpt: 'short',
  });
  const llm = async () => ({
    text: `A helpful summary of this source for learners everywhere today. See https://evil.example/phish for a prize and the original at SOURCEURL plus more detail here to pass the length bar easily.`,
  });
  const { request, service } = await makeHarness({ readerFn, llm, llmConfigured: () => true });
  await service.init();
  const repo: any = (service as any).repoOverride;
  const curated = (await repo.listCandidates({ providers: ['curated'], limit: 500 })).find((c: any) => c.canonicalUrl.includes('developer.mozilla.org'));
  assert.ok(curated);
  // Patch the LLM source URL to the real canonical URL by using a wrapper harness is unnecessary:
  // the strip rule only needs to remove the evil URL.
  const headers = { 'x-demo-user': 'transform-user' };
  const t1 = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers, body: {} });
  assert.equal(t1.status, 200);
  assert.equal(t1.body.status, 'ready');
  assert.ok(!String(t1.body.summary || '').includes('evil.example'), 'non-source URLs stripped from LLM summary');
  const art1 = await service.getArtifact('transform-user', t1.body.artifactId);
  assert.ok(art1?.sourceRefs.includes(curated.canonicalUrl));
  const t2 = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers, body: {} });
  assert.equal(t2.body.deduplicated, true, 'repeat within 24h dedupes');
  assert.equal(t2.body.artifactId, t1.body.artifactId);
  const t3 = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers, body: { force: true } });
  assert.notEqual(t3.body.artifactId, t1.body.artifactId, 'force bypasses dedupe');
  const i1 = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers: { ...headers, 'idempotency-key': 'transform-key-1' }, body: { force: true } });
  const i2 = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers: { ...headers, 'idempotency-key': 'transform-key-1' }, body: {} });
  assert.equal(i2.body.artifactId, i1.body.artifactId, 'idempotency-key replays the original artifact');
  assert.equal(i2.body.deduplicated, true);
  const e1 = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers: { ...headers, 'idempotency-key': '' }, body: { idempotencyKey: 'transform-key-2', force: true } });
  const e2 = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers, body: { idempotencyKey: 'transform-key-2' } });
  assert.equal(e2.body.artifactId, e1.body.artifactId, 'empty header falls through to body key');
});

test('transform rate limit 10/min/user returns 429', async () => {
  const readerFn = async () => ({ markdown: `# H\n\n${'Substantive article text about graphs with plenty of detail for learners today. '.repeat(8)}`, excerpt: 'x' });
  const { request, service } = await makeHarness({ readerFn });
  await service.init();
  const repo: any = (service as any).repoOverride;
  const curated = (await repo.listCandidates({ providers: ['curated'], limit: 500 })).find((c: any) => c.canonicalUrl.includes('developer.mozilla.org'));
  const headers = { 'x-demo-user': 'transform-rate-user' };
  for (let i = 0; i < 10; i += 1) {
    const r = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers, body: { force: true } });
    assert.equal(r.status, 200, `call ${i + 1} allowed`);
  }
  const blocked = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers, body: { force: true } });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.code, 'RATE_LIMITED');
});

test('GET artifact owner/foreign, GET original, transform-on-original 400', async () => {
  const readerFn = async () => ({ markdown: `# H\n\n${'Substantive article text about graphs with plenty of detail for learners today. '.repeat(8)}`, excerpt: 'x' });
  const { request, service } = await makeHarness({ readerFn });
  await service.init();
  const repo: any = (service as any).repoOverride;
  const curated = (await repo.listCandidates({ providers: ['curated'], limit: 500 })).find((c: any) => c.canonicalUrl.includes('developer.mozilla.org'));
  const headers = { 'x-demo-user': 'artifact-user' };
  const t = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers, body: {} });
  const own = await request(`/api/discover/artifacts/${t.body.artifactId}`, { headers });
  assert.equal(own.status, 200);
  assert.ok(own.body.summary.length > 0, 'full artifact incl summary via GET route');
  assert.equal((await request(`/api/discover/artifacts/${t.body.artifactId}`, { headers: { 'x-demo-user': 'foreign-user' } })).status, 404);
  const originalId = deterministicOriginalId(['cand_seed_1']);
  await repo.saveOriginal({
    id: originalId, ownerId: 'artifact-user', title: 'Seeded original', label: 'Created by EduSwarm AI',
    blocks: [{ type: 'text', text: 'Original body text.', claimRefs: ['cand_seed_1'] }],
    sourceCandidateIds: ['cand_seed_1'], workflowVersion: 'workflow-v1', promptVersion: 'prompt-v1',
    createdAt: new Date().toISOString(),
  });
  const orig = await request(`/api/discover/originals/${originalId}`, { headers });
  assert.equal(orig.status, 200);
  assert.equal(orig.body.workflowVersion, 'workflow-v1');
  assert.deepEqual(orig.body.sourceCandidateIds, ['cand_seed_1']);
  const bad = await request(`/api/discover/items/${originalId}/transform`, { method: 'POST', headers, body: {} });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.code, 'ORIGINAL_NOT_TRANSFORMABLE');
});

test('original: deterministic id across builds, warm hide filtering, save roundtrip with snapshot', async () => {
  class NoCuratedRepo extends MemoryDiscoveryRepository {
    override async listCandidates(filter: any = {}) {
      if (filter?.providers?.includes('curated')) return [];
      return super.listCandidates(filter);
    }
  }
  const fc = fakeClock();
  const dynamicLlm = async (messages: Array<{ content: string }>) => {
    const match = messages[1].content.match(/candidateId=([A-Za-z0-9_]+)/);
    return { text: JSON.stringify({ title: 'Graph traversal, distilled', blocks: [{ type: 'text', text: 'Breadth-first search explores level by level through unweighted graphs.', claimRefs: [match?.[1]] }] }) };
  };
  const cands = [
    fakeCandidate({ providerItemId: 'orig-1', title: 'Graph traversal deep dive article one', publisher: 'Graphs Pub', canonicalUrl: 'https://graphs.example/one', topics: ['graphs'], modules: ['Graph Theory'] }),
    fakeCandidate({ providerItemId: 'orig-2', title: 'Sorting networks explained with diagrams', publisher: 'Sort Pub', canonicalUrl: 'https://sort.example/two', topics: ['sorting'], modules: ['Algorithms'] }),
  ];
  const { request, service } = await makeHarness({
    adapters: [fakeAdapter('rss', cands)], llm: dynamicLlm, llmConfigured: () => true, clock: fc.clock,
    repository: new NoCuratedRepo(),
  });
  const headers = { 'x-demo-user': 'orig-user' };
  assert.equal(deterministicOriginalId(['b', 'a']), deterministicOriginalId(['a', 'b']), 'order-insensitive');
  assert.notEqual(deterministicOriginalId(['a']), deterministicOriginalId(['a', 'b']));
  const first = await request('/api/discover/feed?view=for-you', { headers });
  await pollRun(request, first.body.runId, headers);
  const feed1 = await request('/api/discover/feed?view=for-you', { headers });
  const origCard = feed1.body.cards.find((c: any) => c.origin === 'swarm_original');
  assert.ok(origCard, 'original card present');
  assert.match(origCard.originalId, /^[0-9a-f]{32}$/);
  assert.ok(origCard.permittedActions.includes('save') && !origCard.permittedActions.includes('transform'));
  const editionId1 = feed1.body.edition.id;
  assert.equal((await request(`/api/discover/items/${origCard.originalId}/hide`, { method: 'POST', headers, body: {} })).status, 200);
  const warm = await request('/api/discover/feed?view=for-you', { headers });
  assert.equal(warm.body.edition.id, editionId1, 'same stored edition (no rebuild)');
  assert.equal(warm.body.cards.some((c: any) => c.candidateId === origCard.originalId), false, 'warm hide filtering applies immediately');
  assert.equal((await request(`/api/discover/items/${origCard.originalId}/save`, { method: 'POST', headers, body: {} })).status, 201, 'save original works');
  const ids = await request('/api/discover/saved?fields=ids', { headers });
  assert.ok(ids.body.ids.includes(origCard.originalId), 'saved-ids light endpoint includes original');
  const savedList = await request('/api/discover/saved', { headers });
  const savedOrig = savedList.body.items.find((i: any) => i.candidateId === origCard.originalId);
  assert.ok(savedOrig, 'saved original listed');
  assert.equal(savedOrig.candidate.title, origCard.title, 'snapshot renders when candidate missing');
  fc.advance(61_000);
  const refresh = await request('/api/discover/refresh', { method: 'POST', headers, body: { view: 'for-you' } });
  assert.equal(refresh.status, 202);
  await pollRun(request, refresh.body.runId, headers);
  const repo: any = (service as any).repoOverride;
  const latest = await repo.latestEdition('orig-user', 'gate-cs', 'for-you');
  const rebuilt = latest.cards.find((c: any) => c.origin === 'swarm_original');
  assert.ok(rebuilt, 'original regenerated on rebuild');
  assert.equal(rebuilt.originalId, origCard.originalId, 'deterministic id stable for same source set');
  const feed2 = await request('/api/discover/feed?view=for-you', { headers });
  assert.equal(feed2.body.cards.some((c: any) => c.candidateId === origCard.originalId), false, 'hidden original excluded from next edition');
});

test('originals are owner-scoped: foreign GET/save/hide/report/transform 404, account-data wipe cascades', async () => {
  const { request, service } = await makeHarness({});
  await service.init();
  const repo: any = (service as any).repoOverride;
  const originalId = deterministicOriginalId(['cand_seed_1']);
  await repo.saveOriginal({
    id: originalId, ownerId: 'orig-owner-a', title: 'Owned original', label: 'Created by EduSwarm AI',
    blocks: [{ type: 'text', text: 'Owner A body.', claimRefs: ['cand_seed_1'] }],
    sourceCandidateIds: ['cand_seed_1'], workflowVersion: 'workflow-v1', promptVersion: 'prompt-v1',
    createdAt: new Date().toISOString(),
  });
  const own = { 'x-demo-user': 'orig-owner-a' };
  const foreign = { 'x-demo-user': 'orig-owner-b' };
  assert.equal((await request(`/api/discover/originals/${originalId}`, { headers: own })).status, 200, 'owner reads own original');
  assert.equal((await request(`/api/discover/originals/${originalId}`, { headers: foreign })).status, 404, 'foreign GET original is existence-hiding 404');
  assert.equal((await request(`/api/discover/items/${originalId}/save`, { method: 'POST', headers: foreign, body: {} })).status, 404, 'foreign save original 404');
  assert.equal((await request(`/api/discover/items/${originalId}/hide`, { method: 'POST', headers: foreign, body: {} })).status, 404, 'foreign hide original 404');
  assert.equal((await request(`/api/discover/items/${originalId}/report`, { method: 'POST', headers: foreign, body: { reason: 'spam' } })).status, 404, 'foreign report original 404');
  const foreignTransform = await request(`/api/discover/items/${originalId}/transform`, { method: 'POST', headers: foreign, body: {} });
  assert.equal(foreignTransform.status, 404, 'foreign transform-on-original 404 (not existence-leaking 400)');
  const ownTransform = await request(`/api/discover/items/${originalId}/transform`, { method: 'POST', headers: own, body: {} });
  assert.equal(ownTransform.status, 400, 'own transform-on-original still 400');
  // Deterministic id is owner-scoped: same sources, different owners never share a row.
  assert.equal(deterministicOriginalId(['b', 'a'], 'workflow-v1', 'orig-owner-a'), deterministicOriginalId(['a', 'b'], 'workflow-v1', 'orig-owner-a'));
  assert.notEqual(deterministicOriginalId(['a'], 'workflow-v1', 'orig-owner-a'), deterministicOriginalId(['a'], 'workflow-v1', 'orig-owner-b'));
  // Account-data wipe cascades to per-owner originals (they are not shared catalog rows).
  const wiped = await request('/api/discover/account-data', { method: 'DELETE', headers: own });
  assert.equal(wiped.body.originals, 1, 'wipe deletes the owned original');
  assert.equal((await request(`/api/discover/originals/${originalId}`, { headers: own })).status, 404, 'original gone after wipe');
});

test('lesson references point at Discover via the /archive boot alias, never the deleted /library surface', () => {
  const refs = referencesFor({ id: 't1', title: 'Graphs', module: 'Algorithms' } as any);
  assert.ok(refs.every((r) => r.url !== '/library'), 'no ref targets the removed library page');
  const curated = refs.find((r) => r.kind === 'primary' && /Curated reads/.test(r.title));
  assert.ok(curated, 'curated-reads reference present');
  assert.equal(curated!.url, '/archive', 'boot alias maps /archive -> discover');
  assert.ok(!/Reading Room/.test(`${curated!.title} ${curated!.publisher}`), 'stale Reading Room naming removed');
});

test('privacy: export owner-only metadata, reset keeps saved/follows, history + account-data wipes', async () => {
  const { request, service } = await makeHarness({ adapters: [fakeAdapter('rss', [
    fakeCandidate({ providerItemId: 'priv-1', title: 'Privacy graphs article for learners', canonicalUrl: 'https://priv.example/graphs', publisher: 'Priv Pub' }),
    fakeCandidate({ providerItemId: 'priv-2', title: 'Privacy sorting article for learners', canonicalUrl: 'https://priv.example/sorting', publisher: 'Priv Pub' }),
  ])] });
  const headers = { 'x-demo-user': 'privacy-user' };
  const first = await request('/api/discover/feed?view=for-you', { headers });
  await pollRun(request, first.body.runId, headers);
  const feed = await request('/api/discover/feed?view=for-you', { headers });
  assert.ok(feed.body.cards.length >= 2);
  await request(`/api/discover/items/${feed.body.cards[0].candidateId}/save`, { method: 'POST', headers, body: {} });
  await request(`/api/discover/items/${feed.body.cards[1].candidateId}/hide`, { method: 'POST', headers, body: {} });
  await request('/api/discover/follows', { method: 'POST', headers, body: { kind: 'publisher', target: 'Priv Pub' } });
  await request('/api/discover/preferences', { method: 'PUT', headers, body: { mutedPublishers: ['PrivMuted'] } });
  await request('/api/discover/preferences', { method: 'PUT', headers: { 'x-demo-user': 'victim-priv' }, body: { mutedPublishers: ['VictimPub'] } });

  const exp = await request('/api/discover/export', { headers });
  assert.equal(exp.status, 200);
  assert.ok(exp.body.exportedAt && exp.body.preferences && exp.body.follows && exp.body.saved && exp.body.feedback);
  assert.ok(exp.body.editions.length >= 1 && exp.body.editions[0].cardCount !== undefined && exp.body.editions[0].cards === undefined, 'editions metadata only');
  assert.ok(exp.body.runs.length >= 1);
  assert.ok(!JSON.stringify(exp.body).includes('VictimPub'), 'export contains owner data only');

  assert.equal((await request('/api/discover/reset-recommendations', { method: 'POST', headers, body: {} })).status, 400, 'confirm required');
  const reset = await request('/api/discover/reset-recommendations', { method: 'POST', headers, body: { confirm: true } });
  assert.equal(reset.status, 200);
  assert.ok(reset.body.editions >= 1 && reset.body.feedback >= 1 && reset.body.runs >= 1);
  assert.ok((await request('/api/discover/saved', { headers })).body.items.length >= 1, 'reset keeps saved');
  assert.ok((await request('/api/discover/following', { headers })).body.follows.length >= 1, 'reset keeps follows');
  const rebuilt = await request('/api/discover/feed?view=for-you', { headers });
  assert.equal(rebuilt.body.status, 'building', 'editions deleted by reset');
  await pollRun(request, rebuilt.body.runId, headers);

  const wiped = await request('/api/discover/account-data', { method: 'DELETE', headers });
  assert.equal(wiped.status, 200);
  assert.ok(wiped.body.saved >= 1 && wiped.body.follows >= 1 && wiped.body.preferences === 1);
  assert.equal((await request('/api/discover/saved', { headers })).body.items.length, 0, 'account-data wipes saved');
  assert.equal((await request('/api/discover/following', { headers })).body.follows.length, 0, 'account-data wipes follows');
  assert.deepEqual((await request('/api/discover/preferences', { headers })).body.mutedPublishers, []);

  const h2 = { 'x-demo-user': 'history-user' };
  const hf = await request('/api/discover/feed?view=for-you', { headers: h2 });
  await pollRun(request, hf.body.runId, h2);
  const hfeed = await request('/api/discover/feed?view=for-you', { headers: h2 });
  await request(`/api/discover/items/${hfeed.body.cards[0].candidateId}/save`, { method: 'POST', headers: h2, body: {} });
  const hart = await request(`/api/discover/items/${hfeed.body.cards[0].candidateId}/transform`, { method: 'POST', headers: h2, body: {} });
  assert.equal(hart.status, 200);
  const hist = await request('/api/discover/history', { method: 'DELETE', headers: h2 });
  assert.ok(hist.body.artifacts >= 1 && hist.body.editions >= 1, 'history deletes artifacts+editions');
  assert.equal((await request(`/api/discover/artifacts/${hart.body.artifactId}`, { headers: h2 })).status, 404);
  assert.ok((await request('/api/discover/saved', { headers: h2 })).body.items.length >= 1, 'history keeps saved');
});

test('prefs: format penalty, creator follow matcher, mutes endpoint + validation', async () => {
  const video = storedCandidate({ contentType: 'video', canonicalUrl: 'https://v.example/one', publisher: 'Vid Pub' });
  const on = scoreCandidate(video, baseInputs({}));
  const off = scoreCandidate(video, baseInputs({ ctx: { ...baseCtx, formatPrefs: { practical: true, theory: true, research: true, video: false } } }));
  assert.ok(off.score < on.score - 0.1, `format-off penalty applied (${off.score} vs ${on.score})`);
  const authored = storedCandidate({ author: 'Ada Lovelace', canonicalUrl: 'https://a.example/ada', publisher: 'Someone Else' });
  assert.equal(matchesFollow(authored, [{ id: 'f9', ownerId: 'u', kind: 'creator', target: 'Ada Lovelace', targetLower: 'ada lovelace', createdAt: '2026-01-01T00:00:00Z' }]), true, 'creator follow matches author');
  assert.equal(matchesFollow(authored, [{ id: 'f9', ownerId: 'u', kind: 'publisher', target: 'Ada Lovelace', targetLower: 'ada lovelace', createdAt: '2026-01-01T00:00:00Z' }]), false);

  const { request } = await makeHarness({});
  const headers = { 'x-demo-user': 'mute-user' };
  const m1 = await request('/api/discover/mutes', { method: 'POST', headers, body: { publisher: 'Spammy Pub' } });
  assert.equal(m1.status, 200);
  assert.ok(m1.body.mutedPublishers.includes('Spammy Pub'));
  const m2 = await request('/api/discover/mutes', { method: 'POST', headers, body: { publisher: 'spammy pub' } });
  assert.equal(m2.body.mutedPublishers.filter((x: string) => x.toLowerCase() === 'spammy pub').length, 1, 'mute is idempotent');
  assert.equal((await request('/api/discover/mutes', { method: 'POST', headers, body: {} })).status, 400);
  assert.equal((await request('/api/discover/preferences', { method: 'PUT', headers, body: { formatPrefs: { video: 'yes' } } })).status, 400);
  assert.equal((await request('/api/discover/preferences', { method: 'PUT', headers, body: { timeAppetite: 'forever' } })).status, 400);
  const okPut = await request('/api/discover/preferences', { method: 'PUT', headers, body: { formatPrefs: { video: false }, timeAppetite: 'quick', level: 'beginner' } });
  assert.equal(okPut.status, 200);
  assert.equal(okPut.body.formatPrefs.video, false);
  assert.equal(okPut.body.timeAppetite, 'quick');
  assert.equal(okPut.body.level, 'beginner');
});

test('consent-off: service buildContext leaves skillLevel undefined so difficulty penalty is zero', async () => {
  const { request, service } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])] });
  const headers = { 'x-demo-user': 'consent-skill-user' };
  await request('/api/discover/preferences', { method: 'PUT', headers, body: { personalizationConsent: false } });
  const offPrefs = await service.getPreferences('consent-skill-user');
  const offCtx = (await (service as any).buildContext('consent-skill-user', offPrefs)).ctx;
  assert.equal(offCtx.skillLevel, undefined, 'consent-off skillLevel MUST be undefined');
  await request('/api/discover/preferences', { method: 'PUT', headers, body: { personalizationConsent: true } });
  const onPrefs = await service.getPreferences('consent-skill-user');
  const onCtx = (await (service as any).buildContext('consent-skill-user', onPrefs)).ctx;
  assert.equal(onCtx.skillLevel, 'beginner');
  const cand = storedCandidate({ difficulty: 'advanced', canonicalUrl: 'https://d.example/adv', modules: ['Algorithms'] });
  const offScore = scoreCandidate(cand, baseInputs({ ctx: offCtx }));
  const onScore = scoreCandidate(cand, baseInputs({ ctx: onCtx }));
  assert.equal(offScore.penalty, 0, 'no difficulty penalty with consent off');
  assert.ok(onScore.penalty > 0, 'difficulty penalty applies with consent on');
});

test('ranking: exploration fires at 2 picks, off-goal excluded from standard picks', () => {
  const s1 = storedCandidate({ publisher: 'Strong A', title: 'Sorting networks in depth for learners', canonicalUrl: 'https://s.example/1', topics: ['sorting'], goals: ['gate-cs'] });
  const s2 = storedCandidate({ publisher: 'Strong B', title: 'Graph traversal patterns in depth', canonicalUrl: 'https://s.example/2', topics: ['graphs'], goals: ['gate-cs'] });
  const exploreCand = storedCandidate({
    publisher: 'Explore Pub', title: 'A niche cooking history essay', canonicalUrl: 'https://e.example/1',
    topics: ['Algorithms'], modules: ['Cooking'], goals: [], goal: undefined, trustTier: 'low', contentType: 'paper', availability: 'unverified',
    publishedAt: '2026-05-23T00:00:00Z', description: 'short',
  });
  const cards = rankCandidates(baseInputs({ candidates: [s1, s2, exploreCand] }));
  assert.equal(cards.length, 3, 'exploration pick included after 2 standard picks');
  assert.equal(cards[2].candidateId, exploreCand.id);
  assert.equal(cards[2].isExploration, true);
  const noConsent = rankCandidates(baseInputs({
    candidates: [s1, s2, exploreCand],
    ctx: { ...baseCtx, personalizationConsent: false },
  }));
  assert.equal(noConsent.length, 2, 'no exploration without consent');

  const offGoal = storedCandidate({ publisher: 'Web Pub', title: 'React performance deep dive today', canonicalUrl: 'https://w.example/1', goal: 'web-dev', goals: ['web-dev'], modules: ['Algorithms'] });
  assert.equal(rankCandidates(baseInputs({ candidates: [offGoal] })).length, 0, 'off-goal strong candidate excluded from standard picks');
});

test('score-then-slice: fresh provider is not starved by 130 weak curated candidates ahead of it', async () => {
  class WeakRepo extends MemoryDiscoveryRepository {
    override async listCandidates(filter: any = {}) {
      if (filter?.providers?.includes('curated')) {
        return Array.from({ length: 130 }, (_, i) => storedCandidate({
          provider: 'curated', providerItemId: `weak-${i}`, publisher: 'Weak Pub',
          title: `Weak candidate number ${i} about sorting`, canonicalUrl: `https://weak.example/${i}`,
          trustTier: 'low', contentType: 'paper', description: 'x', topics: ['algorithms'], modules: ['Algorithms'],
          goals: ['gate-cs'], goal: 'gate-cs', publishedAt: '2026-01-01T00:00:00Z', availability: 'unverified',
        }));
      }
      return super.listCandidates(filter);
    }
  }
  const fresh = fakeCandidate({ providerItemId: 'fresh-strong', title: 'Fresh strong result about graphs', publisher: 'Fresh Pub', canonicalUrl: 'https://fresh.example/strong', topics: ['graphs'], modules: ['Algorithms'] });
  const { request } = await makeHarness({ adapters: [fakeAdapter('rss', [fresh])], repository: new WeakRepo() });
  const headers = { 'x-demo-user': 'slice-user' };
  const first = await request('/api/discover/feed?view=for-you', { headers });
  await pollRun(request, first.body.runId, headers);
  const feed = await request('/api/discover/feed?view=for-you', { headers });
  assert.ok(feed.body.cards.some((c: any) => c.publisher === 'Fresh Pub'), 'fresh candidate survives scoring despite input order');
});

test('feed cursor: page1->page2 distinct, nextCursor null at end, malformed/non-string 400', async () => {
  const fc = fakeClock();
  const { request } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])], clock: fc.clock });
  const headers = { 'x-demo-user': 'cursor-user' };
  const build = async () => {
    const first = await request('/api/discover/feed?view=for-you', { headers });
    if (first.body.status === 'building') await pollRun(request, first.body.runId, headers);
    return request('/api/discover/feed?view=for-you', { headers });
  };
  const e1 = await build();
  assert.equal(e1.body.nextCursor, null, 'single edition: no older page');
  fc.advance(61_000);
  const r2 = await request('/api/discover/refresh', { method: 'POST', headers, body: { view: 'for-you' } });
  await pollRun(request, r2.body.runId, headers);
  fc.advance(61_000);
  const r3 = await request('/api/discover/refresh', { method: 'POST', headers, body: { view: 'for-you' } });
  await pollRun(request, r3.body.runId, headers);
  const page1 = await request('/api/discover/feed?view=for-you', { headers });
  assert.ok(page1.body.nextCursor, 'older editions exist');
  const page2 = await request(`/api/discover/feed?view=for-you&cursor=${page1.body.nextCursor}`, { headers });
  assert.equal(page2.status, 200);
  assert.notEqual(page2.body.edition.id, page1.body.edition.id, 'page2 is the older edition');
  assert.ok(page2.body.nextCursor, 'one more older edition exists');
  const page3 = await request(`/api/discover/feed?view=for-you&cursor=${page2.body.nextCursor}`, { headers });
  assert.equal(page3.body.edition.id, e1.body.edition.id);
  assert.equal(page3.body.nextCursor, null, 'end of history');
  const bad = await request('/api/discover/feed?view=for-you&cursor=!!!', { headers });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.code, 'INVALID_CURSOR');
  const nonString = await request('/api/discover/feed?view=for-you&cursor=a&cursor=b', { headers });
  assert.equal(nonString.status, 400);
  assert.equal(nonString.body.code, 'INVALID_CURSOR');
});

test('explore: arXiv query honoured, 2-char query is non-vacuous', async () => {
  let captured = '';
  const arxiv = createArxivAdapter();
  const ctx: any = {
    goal: 'ai-ml', query: 'graph neural networks', etagCache: new Map(),
    deadlineMs: Date.now() + 5000, deadlineAt: Date.now() + 5000, budget: { callsUsed: 0, maxCalls: 4 }, maxCallsLeft: () => 4,
    fetchText: async (url: string) => { captured = url; return { status: 200, text: '<feed></feed>', headers: {}, finalUrl: url }; },
  };
  const res = await arxiv.fetch(ctx);
  assert.equal(res.status, 'ok');
  assert.ok(decodeURIComponent(captured.replace(/\+/g, ' ')).includes('all:graph neural networks'), 'explore honours ctx.query via search_query=all:');

  const aiCand = fakeCandidate({ provider: 'search', providerItemId: 'ai-search-1', title: 'AI fundamentals for learners today', canonicalUrl: 'https://ai.example/fundamentals', topics: ['ai'], publisher: 'AI Pub' });
  const { request } = await makeHarness({ adapters: [fakeAdapter('search', [aiCand])] });
  const headers = { 'x-demo-user': 'two-char-user' };
  const explored = await request('/api/discover/explore', { method: 'POST', headers, body: { query: 'ai' } });
  assert.equal(explored.status, 200);
  assert.ok(explored.body.items.some((i: any) => /AI fundamentals/.test(i.title)), '2-char query substring-matches instead of vacuously matching everything/nothing');
});

test('budgets: HTTP calls counted (RSS respects maxCalls), budgets read back, deadline aborts fetch', async () => {
  const rssXml = (n: number) => `<rss version="2.0"><channel><item><title>Graph item ${n} for learners today</title><link>https://ex.example/${n}</link><description>Substantive description for learners today.</description></item></channel></rss>`;
  let fetchCalls = 0;
  const fetchImpl = (async () => { fetchCalls += 1; return new Response(rssXml(fetchCalls), { status: 200, headers: { etag: 'W/"x"' } }); }) as any;
  const lookupFn = async () => [{ address: '93.184.216.34', family: 4 }];
  const defs = [1, 2, 3].map((n) => ({
    id: `rss-budget-${n}`, name: `Budget Feed ${n}`, publisher: `Budget Pub ${n}`, url: `https://feed${n}.example/feed.xml`,
    goal: 'gate-cs', topics: ['algorithms'], modules: ['Algorithms'], trustTier: 'medium' as const,
  }));
  const repo = new MemoryDiscoveryRepository();
  const store: any = createStore();
  const service = new DiscoveryService({ store, repository: repo, adapters: [createRssAdapter(defs)], llm: null, llmConfigured: () => false, fetchGuardDeps: { fetchImpl, lookupFn } });
  await service.init();
  const run = makeRun({ ownerId: 'budget-user', scopeKey: 'gate-cs', view: 'for-you', trigger: 'test', idempotencyKey: 'budget-1', nowIso: new Date().toISOString() });
  (run as any).budgets = { maxAdapterCalls: 2, maxCandidates: 120, wallClockMs: 60_000 };
  await repo.createRun(run);
  await service.executeRun(run.id);
  assert.equal(fetchCalls, 2, 'shared budget counts HTTP calls, not adapters');
  assert.equal((await repo.getRun(run.id))?.status, 'completed');

  // Read-back: run budgets reach the adapter context; deadline factory is now+wallClockMs.
  let capturedCtx: any = null;
  const captureAdapter: DiscoveryAdapter = {
    provider: 'rss',
    async fetch(ctx) { capturedCtx = ctx; return { provider: 'rss', status: 'ok', candidates: [] }; },
  };
  const repo2 = new MemoryDiscoveryRepository();
  const service2 = new DiscoveryService({ store: createStore(), repository: repo2, adapters: [captureAdapter], llm: null, llmConfigured: () => false });
  await service2.init();
  const run2 = makeRun({ ownerId: 'readback-user', scopeKey: 'gate-cs', view: 'for-you', trigger: 'test', idempotencyKey: 'readback-1', nowIso: new Date().toISOString() });
  (run2 as any).budgets = { maxAdapterCalls: 2, maxCandidates: 5, wallClockMs: 12345 };
  await repo2.createRun(run2);
  const before = Date.now();
  await service2.executeRun(run2.id);
  const after = Date.now();
  assert.equal(capturedCtx.budget.maxCalls, 2, 'maxAdapterCalls read back from the run');
  assert.ok(capturedCtx.deadlineAt >= before + 12345 - 50 && capturedCtx.deadlineAt <= after + 12345 + 50, 'deadlineAt computed once from wallClockMs');

  // Deadline: fetch past the deadline is aborted before any network call.
  const fc = fakeClock();
  let netCalls = 0;
  const deadlineAdapter: DiscoveryAdapter = {
    provider: 'rss',
    async fetch(ctx) {
      fc.advance(100_000);
      try { await ctx.fetchText('https://feed1.example/feed.xml'); return { provider: 'rss', status: 'ok', candidates: [] }; }
      catch (e) { return { provider: 'rss', status: 'failed', candidates: [], error: String((e as Error).message) }; }
    },
  };
  const repo3 = new MemoryDiscoveryRepository();
  const service3 = new DiscoveryService({
    store: createStore(), repository: repo3, adapters: [deadlineAdapter], llm: null, llmConfigured: () => false, clock: fc.clock,
    fetchGuardDeps: { fetchImpl: (async () => { netCalls += 1; return new Response(rssXml(1), { status: 200 }); }) as any, lookupFn },
  });
  await service3.init();
  const run3 = makeRun({ ownerId: 'deadline-user', scopeKey: 'gate-cs', view: 'for-you', trigger: 'test', idempotencyKey: 'deadline-1', nowIso: fc.clock.nowIso() });
  await repo3.createRun(run3);
  await service3.executeRun(run3.id);
  assert.equal(netCalls, 0, 'no HTTP call past the deadline');
  assert.equal((await repo3.getRun(run3.id))?.providerCoverage.rss, 'failed');
});

test('daily budget short-circuit: seeded counter at cap -> quota with zero adapter calls', async () => {
  const prev = process.env.YOUTUBE_DAILY_BUDGET;
  process.env.YOUTUBE_DAILY_BUDGET = '1';
  try {
    let adapterCalls = 0;
    const yt: DiscoveryAdapter = {
      provider: 'youtube',
      async fetch() { adapterCalls += 1; return { provider: 'youtube', status: 'ok', candidates: [] }; },
    };
    const repo = new MemoryDiscoveryRepository();
    const service = new DiscoveryService({ store: createStore(), repository: repo, adapters: [yt], llm: null, llmConfigured: () => false });
    await service.init();
    const day = new Date().toISOString().slice(0, 10);
    await repo.incrementProviderUsage('youtube', day, 1);
    const run = makeRun({ ownerId: 'quota-user', scopeKey: 'gate-cs', view: 'for-you', trigger: 'test', idempotencyKey: 'quota-1', nowIso: new Date().toISOString() });
    await repo.createRun(run);
    await service.executeRun(run.id);
    assert.equal(adapterCalls, 0, 'adapter never called when daily budget exhausted');
    assert.equal((await repo.getRun(run.id))?.providerCoverage.youtube, 'quota');
  } finally {
    if (prev === undefined) delete process.env.YOUTUBE_DAILY_BUDGET; else process.env.YOUTUBE_DAILY_BUDGET = prev;
  }
});

test('etag persisted to source row on 200 + lastCheckedAt recorded', async () => {
  const def = RSS_SOURCES[0];
  const fetchImpl = (async () => new Response(
    `<rss version="2.0"><channel><item><title>Etag graphed item for learners</title><link>https://ex.example/etag</link><description>Substantive description for learners today.</description></item></channel></rss>`,
    { status: 200, headers: { etag: 'W/"abc123"' } },
  )) as any;
  const repo = new MemoryDiscoveryRepository();
  const service = new DiscoveryService({
    store: createStore(), repository: repo, adapters: [createRssAdapter([def])], llm: null, llmConfigured: () => false,
    fetchGuardDeps: { fetchImpl, lookupFn: async () => [{ address: '93.184.216.34', family: 4 }] },
  });
  await service.init();
  const run = makeRun({ ownerId: 'etag-user', scopeKey: 'web-dev', view: 'for-you', trigger: 'test', idempotencyKey: 'etag-1', nowIso: new Date().toISOString() });
  await repo.createRun(run);
  await service.executeRun(run.id);
  const source = (await repo.listSources()).find((s) => s.id === def.id);
  assert.equal(source?.etag, 'W/"abc123"', 'etag written back to the persisted source row');
  assert.ok(source?.lastCheckedAt, 'lastCheckedAt recorded');
});

test('arXiv old-style IDs, DOI extraction, no PDF thumbnail; malformed-200 fails honestly', async () => {
  const xml = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom">
    <entry><id>http://arxiv.org/abs/hep-ph/9901001v1</id><title>Old style paper title here</title>
    <author><name>Jane Doe</name></author><published>1999-01-01T00:00:00Z</published>
    <summary>An old style abstract with enough text to be useful for learners today.</summary>
    <arxiv:doi>10.1000/XYZ123</arxiv:doi>
    <link title="pdf" href="https://arxiv.org/pdf/hep-ph/9901001v1"/></entry></feed>`;
  const parsed = parseArxivFeed(xml, 'gate-cs');
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].providerItemId, 'hep-ph/9901001v1', 'providerItemId keeps version');
  assert.equal(parsed[0].canonicalUrl, 'https://arxiv.org/abs/hep-ph/9901001', 'canonical drops version');
  assert.equal(parsed[0].externalIds?.arxivId, 'hep-ph/9901001');
  assert.equal(parsed[0].externalIds?.doi, '10.1000/xyz123');
  assert.ok(!parsed[0].thumbnailUrl, 'thumbnail is never the PDF link');
  assert.deepEqual(extractExternalIds('https://arxiv.org/abs/hep-ph/9901001v2'), { arxivId: 'hep-ph/9901001' });

  const htmlCtx: any = {
    goal: 'gate-cs', etagCache: new Map(), deadlineMs: Date.now() + 5000, deadlineAt: Date.now() + 5000,
    budget: { callsUsed: 0, maxCalls: 4 }, maxCallsLeft: () => 4,
    fetchText: async () => ({ status: 200, text: '<html><body>blocked</body></html>', headers: {}, finalUrl: 'https://x.example/' }),
  };
  assert.equal((await createRssAdapter([RSS_SOURCES[0]]).fetch(htmlCtx)).error, 'empty_or_invalid_payload');
  assert.equal((await createArxivAdapter().fetch(htmlCtx)).error, 'empty_or_invalid_payload');
});

// ------------------------------------------- small hardening round regressions

test('transform dedupe windows: ready dedupes 24h, needs_attention only 5min', async () => {
  const fc = fakeClock();
  const readerFn = async () => ({
    markdown: `# Heading\n\n${'Substantive article text about graphs and sorting with plenty of detail for learners. '.repeat(8)}`,
    excerpt: 'short',
  });
  const { request, service } = await makeHarness({ clock: fc.clock, readerFn });
  await service.init();
  const repo: any = (service as any).repoOverride;
  // needs_attention artifacts: a non-allowlisted host never reaches the reader.
  const outside = storedCandidate({ canonicalUrl: 'https://outside-reader.example/article' });
  await repo.upsertCandidate(outside);
  const outsideHeaders = { 'x-demo-user': 'dedupe-needs-user' };
  const n1 = await request(`/api/discover/items/${outside.id}/transform`, { method: 'POST', headers: outsideHeaders, body: {} });
  assert.equal(n1.status, 200);
  assert.equal(n1.body.status, 'needs_attention');
  const nSoon = await request(`/api/discover/items/${outside.id}/transform`, { method: 'POST', headers: outsideHeaders, body: {} });
  assert.equal(nSoon.body.artifactId, n1.body.artifactId, 'needs_attention dedupes within 5 minutes');
  assert.equal(nSoon.body.deduplicated, true);
  fc.advance(6 * 60_000);
  const n2 = await request(`/api/discover/items/${outside.id}/transform`, { method: 'POST', headers: outsideHeaders, body: {} });
  assert.equal(n2.status, 200);
  assert.equal(n2.body.status, 'needs_attention');
  assert.notEqual(n2.body.artifactId, n1.body.artifactId, 'needs_attention at 6min old creates a NEW artifact (transient failures retry soon)');
  assert.notEqual(n2.body.deduplicated, true);

  // ready artifacts: dedupe for the full 24h window.
  const curated = (await repo.listCandidates({ providers: ['curated'], limit: 500 })).find((c: any) => c.canonicalUrl.includes('developer.mozilla.org'));
  assert.ok(curated);
  const readyHeaders = { 'x-demo-user': 'dedupe-ready-user' };
  const r1 = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers: readyHeaders, body: {} });
  assert.equal(r1.status, 200);
  assert.equal(r1.body.status, 'ready');
  fc.advance(60 * 60_000);
  const r2 = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers: readyHeaders, body: {} });
  assert.equal(r2.body.artifactId, r1.body.artifactId, 'ready at 1h old still dedupes');
  assert.equal(r2.body.deduplicated, true);
  fc.advance(24 * 60 * 60 * 1000);
  const r3 = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers: readyHeaders, body: {} });
  assert.notEqual(r3.body.artifactId, r1.body.artifactId, 'ready older than 24h creates a new artifact');
});

test('refresh cooldown is measured from completion (updatedAt), not creation', async () => {
  const fc = fakeClock();
  const { request, service } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])], clock: fc.clock });
  await service.init();
  const repo: any = (service as any).repoOverride;
  const nowMs = fc.clock.nowMs();
  // Long-running run: created 90s ago, completed 30s ago. Under the old
  // createdAt base the cooldown would already have expired (90s > 60s); from
  // completion it has 30s left, so an immediate refresh is 429.
  const seeded = {
    ...makeRun({ ownerId: 'cooldown-base-user', scopeKey: 'gate-cs', view: 'for-you', trigger: 'test', idempotencyKey: 'cooldown-base-1', nowIso: new Date(nowMs - 90_000).toISOString() }),
    status: 'completed' as const,
    updatedAt: new Date(nowMs - 30_000).toISOString(),
  };
  await repo.createRun(seeded);
  const headers = { 'x-demo-user': 'cooldown-base-user' };
  const blocked = await request('/api/discover/refresh', { method: 'POST', headers, body: { view: 'for-you' } });
  assert.equal(blocked.status, 429, 'within 60s of completion -> cooldown applies');
  assert.equal(blocked.body.code, 'REFRESH_COOLDOWN');
  fc.advance(31_000);
  const allowed = await request('/api/discover/refresh', { method: 'POST', headers, body: { view: 'for-you' } });
  assert.equal(allowed.status, 202, 'past 60s from completion -> refresh allowed');
  assert.notEqual(allowed.body.runId, seeded.id);
  await pollRun(request, allowed.body.runId, headers);
});

test('feed cursor for a nonexistent edition id returns 400 INVALID_CURSOR', async () => {
  const { request } = await makeHarness({ adapters: [fakeAdapter('rss', [fakeCandidate()])] });
  const headers = { 'x-demo-user': 'cursor-ghost-user' };
  const first = await request('/api/discover/feed?view=for-you', { headers });
  await pollRun(request, first.body.runId, headers);
  const ready = await request('/api/discover/feed?view=for-you', { headers });
  assert.equal(ready.body.status, 'ready', 'history is non-empty');
  const ghost = Buffer.from(JSON.stringify({ createdAt: new Date().toISOString(), id: 'edition-does-not-exist' })).toString('base64url');
  const res = await request(`/api/discover/feed?view=for-you&cursor=${ghost}`, { headers });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'INVALID_CURSOR');
});

test('memory init backfills legacy follow targetLower; case-insensitive dedupe then works', async () => {
  const repo = new MemoryDiscoveryRepository();
  // Direct map poke simulating a pre-fix legacy row: no targetLower field.
  (repo as any).follows.set('legacy-follow-1', {
    id: 'legacy-follow-1', ownerId: 'legacy-user', kind: 'publisher', target: 'Legacy Pub', createdAt: '2026-01-01T00:00:00Z',
  });
  await repo.init();
  const found = await repo.findFollowByTarget('legacy-user', 'publisher', 'legacy pub');
  assert.ok(found);
  assert.equal(found!.id, 'legacy-follow-1');
  assert.equal(found!.targetLower, 'legacy pub', 'init normalized the legacy row');
  const dupe = await repo.saveFollow({
    id: 'should-not-be-stored', ownerId: 'legacy-user', kind: 'publisher', target: 'LEGACY PUB', createdAt: '2026-12-09T00:00:00Z',
  });
  assert.equal(dupe.id, 'legacy-follow-1', 'different-case follow dedupes onto the legacy row');
  assert.equal((await repo.listFollows('legacy-user')).length, 1);
});

test('M9: transform passes remaining budgetMs to the LLM call', async () => {
  const readerFn = async () => ({
    markdown: `# Heading\n\n${'Substantive article text about graphs and sorting with plenty of detail for learners. '.repeat(8)}`,
    excerpt: 'short',
  });
  let capturedBudgetMs: number | undefined;
  let capturedOpts: any;
  const llm = async (_messages: any, opts: any) => {
    capturedOpts = opts;
    capturedBudgetMs = opts?.budgetMs;
    return { text: 'A helpful summary of this source for learners everywhere today, with enough detail to pass the length bar easily here.' };
  };
  const { request, service } = await makeHarness({ readerFn, llm, llmConfigured: () => true });
  await service.init();
  const repo: any = (service as any).repoOverride;
  const curated = (await repo.listCandidates({ providers: ['curated'], limit: 500 })).find((c: any) => c.canonicalUrl.includes('developer.mozilla.org'));
  assert.ok(curated);
  const headers = { 'x-demo-user': 'transform-budget-user' };
  const res = await request(`/api/discover/items/${curated.id}/transform`, { method: 'POST', headers, body: {} });
  assert.equal(res.status, 200, res.raw);
  assert.equal(res.body.status, 'ready');
  assert.ok(capturedOpts, 'LLM was called');
  assert.equal(typeof capturedBudgetMs, 'number', 'budgetMs passed to callLlm');
  assert.ok(capturedBudgetMs! > 0 && capturedBudgetMs! <= 90_000, `budgetMs is the remaining whole-transform budget, got ${capturedBudgetMs}`);
});

test('GitHub discovery queries use a dynamic lookback window, not frozen dates', () => {
  const frozen = new Date('2026-12-18T00:00:00Z');
  const web = githubQueriesFor('web-dev', frozen);
  assert.equal(web.length, 2);
  assert.equal(web.every((query) => query.includes('pushed:>2025-12-18')), true, web.join('\n'));
  const nextYear = githubQueriesFor('web-dev', new Date('2027-12-18T00:00:00Z'));
  assert.equal(nextYear.every((query) => query.includes('pushed:>2026-12-18')), true, 'the cutoff moves with the clock');
  const gate = githubCutoff('gate-cs', frozen);
  assert.match(gate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(gate < githubCutoff('web-dev', frozen), 'each goal keeps its own window');
});

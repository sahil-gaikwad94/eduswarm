/**
 * Pure-model tests for the Craft Read stream (no DOM, no network).
 *
 * Run with the web workspace test script: `node --test --import tsx`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDABLE_THRESHOLD, articleCard, bucketFor, buildableScore, extractCodeBlocks,
  cardMeta, feedCard, groupByBucket, isRenderableCard, jobCard, matchesFilter, readingMinutesOf,
  savedCard, sortCards, subjectLabel, whyForYou,
  type CraftCard, type RawFeedItem,
} from './model';

// Local noon, so "today/yesterday/this week" hold in every timezone.
const NOW = new Date(2026, 5, 15, 12, 0, 0);
const ago = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString();

const baseFeed: RawFeedItem = {
  id: 'feed_1',
  title: 'A post',
  summary: 'A summary.',
  content: 'Body text.',
  tags: ['engineering'],
  publishedAt: '2026-06-15T09:00:00.000Z',
};

test('feed classification follows payload language, not a hard-coded source list', () => {
  assert.equal(feedCard({ ...baseFeed, title: 'How we cut p99 in half', summary: 'A postmortem.' }).kind, 'case_study');
  assert.equal(feedCard({ ...baseFeed, title: 'Announcing v2 of the SDK' }).kind, 'release');
  assert.equal(feedCard({ ...baseFeed, title: 'A field guide to queues', sourceKind: 'rss' }).kind, 'blog');
  // Repositories are reading material, never announcements.
  assert.equal(feedCard({ ...baseFeed, title: 'Announcing tokio', sourceKind: 'github' }).kind, 'blog');
  assert.equal(feedCard({ ...baseFeed, tags: ['release'], title: 'Quiet title' }).kind, 'release');
});

test('job and field-note cards keep their own streams', () => {
  const job = jobCard({ id: 'job_1', title: 'Backend Engineer', company: 'Acme', remote: true, tags: ['backend'] });
  assert.equal(job.kind, 'job');
  assert.equal(job.remote, true);
  assert.equal(buildableScore(job), 0, 'a job is never a build');
  const note = articleCard({ id: 'note_1', title: 'Your week', status: 'ready', sections: [{ heading: 'A', body: 'B' }], saved: true });
  assert.equal(note.kind, 'field_note');
  assert.equal(note.saved, true);
});

test('saved rows keep their stream kind', () => {
  assert.equal(savedCard({ kind: 'job', id: 'job_1', title: 'Role' }).kind, 'job');
  assert.equal(savedCard({ kind: 'field_note', id: 'note_1', title: 'Note' }).kind, 'field_note');
  assert.equal(savedCard({ kind: 'feed', id: 'feed_1', title: 'Post' }).kind, 'blog');
});

test('temporal buckets split by local day and week', () => {
  assert.equal(bucketFor(ago(2), NOW), 'Today');
  assert.equal(bucketFor(ago(30), NOW), 'Yesterday');
  assert.equal(bucketFor(ago(24 * 3), NOW), 'This week');
  assert.equal(bucketFor(ago(24 * 20), NOW), 'Earlier');
  assert.equal(bucketFor(undefined, NOW), 'Earlier');
  assert.equal(bucketFor('not-a-date', NOW), 'Earlier');
});

test('grouping preserves bucket order and drops empty groups', () => {
  const grouped = groupByBucket([
    { ...feedCard(baseFeed), id: 'older', publishedAt: ago(24 * 20) },
    { ...feedCard(baseFeed), id: 'today', publishedAt: ago(1) },
    { ...feedCard(baseFeed), id: 'yesterday', publishedAt: ago(30) },
  ], NOW);
  assert.deepEqual(grouped.map((group) => group.bucket), ['Today', 'Yesterday', 'Earlier']);
  assert.deepEqual(grouped[0].items.map((card) => card.id), ['today']);
});

test('filter mapping is exhaustive', () => {
  const post = feedCard({ ...baseFeed, title: 'How we scaled the queue' });
  const release = feedCard({ ...baseFeed, title: 'Announcing v3' });
  const job = jobCard({ id: 'job_1', title: 'Role' });
  const note = articleCard({ id: 'note_1', title: 'Note' });
  assert.equal(matchesFilter(post, 'all'), true);
  assert.equal(matchesFilter(post, 'case_studies'), true);
  assert.equal(matchesFilter(release, 'blogs'), true);
  assert.equal(matchesFilter(job, 'jobs'), true);
  assert.equal(matchesFilter(note, 'field_notes'), true);
  assert.equal(matchesFilter({ ...post, saved: true }, 'saved'), true);
  assert.equal(matchesFilter(post, 'jobs'), false);
});

test('sorting is newest first and stable for equal timestamps', () => {
  const a: CraftCard = { ...feedCard(baseFeed), id: 'a', publishedAt: '2026-06-15T09:00:00.000Z' };
  const b: CraftCard = { ...feedCard(baseFeed), id: 'b', publishedAt: '2026-06-15T10:00:00.000Z' };
  const c: CraftCard = { ...feedCard(baseFeed), id: 'c', publishedAt: '2026-06-15T09:00:00.000Z' };
  assert.deepEqual(sortCards([a, b, c]).map((card) => card.id), ['b', 'a', 'c']);
});

test('buildable score clears the threshold for sectioned field notes', () => {
  const note = articleCard({
    id: 'note_1', title: 'Briefing',
    sections: [{ heading: 'One', body: 'x' }, { heading: 'Two', body: 'y' }],
  });
  assert.ok(buildableScore(note) >= BUILDABLE_THRESHOLD, `score ${buildableScore(note)}`);
  const codePost = feedCard({ ...baseFeed, tags: ['tutorial', 'systems'], content: 'x'.repeat(1200), insights: ['a', 'b', 'c'] });
  assert.ok(buildableScore(codePost) >= BUILDABLE_THRESHOLD);
  const thin = feedCard({ ...baseFeed, tags: [], content: '', insights: [] });
  assert.ok(buildableScore(thin) < BUILDABLE_THRESHOLD);
});

test('why-for-you only claims real signals', () => {
  const topics = [{ id: 'os', module: 'Operating Systems', title: 'Processes & Threads' } as any];
  const match = whyForYou(
    feedCard({ ...baseFeed, title: 'Threads and processes in the scheduler', summary: 'Operating systems deep dive' }),
    { universeTitle: 'GATE CSE', topics },
  );
  assert.equal(match, 'Matches Operating Systems');
  assert.equal(whyForYou(feedCard({ ...baseFeed, saved: true }), { universeTitle: 'GATE CSE', topics }), 'Saved for later');
  assert.equal(whyForYou(jobCard({ id: 'j', title: 'Role', remote: true }), { universeTitle: 'GATE CSE', topics }), 'Remote role');
  assert.equal(whyForYou(feedCard({ ...baseFeed, title: 'Zebra', summary: '', publishedAt: undefined }), { universeTitle: 'GATE CSE', topics: [] }), undefined);
});

test('code extraction keeps runnable fences only, capped at three', () => {
  const fence = '```';
  const content = [
    `${fence}python\nprint(1)\n${fence}`,
    `${fence}js\nconsole.log(2)\n${fence}`,
    `${fence}sql\nselect 1\n${fence}`,
    `${fence}python\nprint(3)\n${fence}`,
    `${fence}python\nprint(4)\n${fence}`,
  ].join('\n\n');
  const snippets = extractCodeBlocks({ ...feedCard(baseFeed), content });
  assert.equal(snippets.length, 3);
  assert.deepEqual(snippets.map((snippet) => snippet.language), ['python', 'javascript', 'python']);
});


test('curation fields flow into the card and the reader meta stays deduped', () => {
  const card = feedCard({ ...baseFeed, sourceName: 'Lobsters', matchedSubject: 'engineering-mathematics', readingMinutes: 5 });
  assert.equal(card.matchedSubject, 'engineering-mathematics');
  assert.equal(card.readingMinutes, 5);
  assert.equal(subjectLabel('engineering-mathematics'), 'Engineering Mathematics');
  assert.equal(readingMinutesOf(card), 5);
  assert.deepEqual(cardMeta(card), ['5 min read'], 'the eyebrow owns the source name');
  const job = jobCard({ id: 'j1', title: 'Backend Engineer', company: 'Acme', location: 'Bengaluru', remote: false, workplaceType: 'hybrid', employmentType: 'unspecified' });
  assert.deepEqual(cardMeta(job), ['Bengaluru', 'Hybrid'], 'company is the eyebrow, unspecified type is omitted');
});

test('empty cards are never rendered', () => {
  assert.equal(isRenderableCard(feedCard({ id: 'empty', title: '', summary: '', content: '' })), false);
  assert.equal(isRenderableCard(feedCard({ id: 'body', title: '', summary: 'A real excerpt', content: '' })), true);
  assert.equal(isRenderableCard(jobCard({ id: 'job', title: '' })), false);
  assert.equal(isRenderableCard(articleCard({ id: 'note', title: '', sections: [{ heading: 'A', body: 'B' }] })), true);
});

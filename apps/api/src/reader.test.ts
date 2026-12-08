import test from 'node:test';
import assert from 'node:assert/strict';
import {
  articleFromFeed,
  assertReaderHostAllowed,
  feedLinks,
  isKnownReaderImage,
  isReaderHostAllowed,
  parseJsonLdMeta,
  registerArticleImages,
  robotsDisallows,
  stripCdata,
} from './reader.js';
import type { ReaderArticle } from './reader.js';

// ------------------------------------------------------------- allowlist

test('reading room allows curated hosts, official docs, and arXiv HTML', () => {
  assert.equal(isReaderHostAllowed('https://developer.mozilla.org/en-US/docs/Web/JavaScript'), true);
  assert.equal(isReaderHostAllowed('https://lilianweng.github.io/l posts'), true);
  assert.equal(isReaderHostAllowed('https://arxiv.org/html/2605.29582v1'), true);
  assert.equal(isReaderHostAllowed('https://arxiv.org/abs/2605.29582'), false, 'arXiv abstracts stay out; only HTML full text is proxied');
  assert.equal(isReaderHostAllowed('https://example.com/some/article'), false);
  assert.equal(isReaderHostAllowed('https://www.example.com/x'), false);
  assert.equal(isReaderHostAllowed('not a url'), false);
  assert.throws(() => assertReaderHostAllowed('https://example.com/x'), /outside the Reading Room/);
});

// ------------------------------------------------------------- robots.txt

test('robots evaluation honors longest match and our agent group', () => {
  const robots = [
    'User-agent: *',
    'Disallow: /private/',
    'Allow: /private/public.html',
    '',
    'User-agent: EduSwarmReader',
    'Disallow: /admin/',
  ].join('\n');
  assert.equal(robotsDisallows(robots, '/private/secret'), true);
  assert.equal(robotsDisallows(robots, '/private/public.html'), false, 'longer Allow wins');
  assert.equal(robotsDisallows(robots, '/admin/panel'), true, 'our own group applies');
  assert.equal(robotsDisallows(robots, '/open/article'), false);
});

// ------------------------------------------------------------- JSON-LD authors

test('JSON-LD extraction finds author, publisher, date, and canonical URL', () => {
  const html = `<html><head>
    <script type="application/ld+json">${JSON.stringify({
      '@type': 'BlogPosting',
      headline: 'Deep Dive',
      author: { '@type': 'Person', name: 'Ada Lovelace', url: 'https://example.org/ada' },
      publisher: { '@type': 'Organization', name: 'Analytical Press' },
      datePublished: '2026-01-02T00:00:00Z',
      mainEntityOfPage: { '@type': 'WebPage', '@id': 'https://example.org/deep' },
    })}</script></head><body></body></html>`;
  const meta = parseJsonLdMeta(html);
  assert.equal(meta.authorName, 'Ada Lovelace');
  assert.equal(meta.authorUrl, 'https://example.org/ada');
  assert.equal(meta.publisherName, 'Analytical Press');
  assert.equal(meta.publishedAt, '2026-01-02T00:00:00Z');
  assert.equal(meta.headline, 'Deep Dive');
  assert.equal(meta.canonicalUrl, 'https://example.org/deep');
});

test('JSON-LD handles @graph wrappers and string authors', () => {
  const html = `<script type="application/ld+json">${JSON.stringify({
    '@graph': [{ '@type': 'WebPage', author: 'Grace Hopper', headline: 'Compilers' }],
  })}</script>`;
  const meta = parseJsonLdMeta(html);
  assert.equal(meta.authorName, 'Grace Hopper');
  assert.equal(meta.headline, 'Compilers');
});

// ------------------------------------------------------------- RSS tier

test('feed discovery finds alternate rss/atom links', () => {
  const html = `<link rel="alternate" type="application/rss+xml" href="/feed.xml">
    <link rel="alternate" type="application/atom+xml" href="https://blog.example/atom.xml">
    <link rel="stylesheet" href="/x.css">`;
  const links = feedLinks(html, 'https://blog.example/post/1');
  assert.deepEqual(links, ['https://blog.example/feed.xml', 'https://blog.example/atom.xml']);
});

test('CDATA sections unwrap for feed parsing', () => {
  const open = '<' + '![CDATA[';
  assert.equal(stripCdata(`<x>${open}hello &amp; bye${']]' + '>'}<y>`), '<x>hello &amp; bye<y>');
});

test('RSS tier renders the matching entry full text with provenance', () => {
  const body = `<p>${'Binary search halves the invariant range on every probe, which is why its cost grows logarithmically with the input size. '.repeat(4)}</p>`;
  const cdataOpen = '<' + '![CDATA[';
  const feed = `<?xml version="1.0"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>
    <title>Algorithms Weekly</title>
    <item><title>Other post</title><link>https://blog.example/other</link><description>${body}</description></item>
    <item><title>Binary Search, Properly</title><link>https://blog.example/binary-search/</link>
      <dc:creator>Edsger Dijkstra</dc:creator><pubDate>Mon, 05 Jan 2026 00:00:00 GMT</pubDate>
      <content:encoded>${cdataOpen}${body}${']]' + '>'}</content:encoded></item>
  </channel></rss>`;
  const article = articleFromFeed(feed, 'https://blog.example/binary-search');
  assert.ok(article);
  assert.equal(article.sourceTier, 'rss');
  assert.equal(article.title, 'Binary Search, Properly');
  assert.equal(article.byline, 'Edsger Dijkstra');
  assert.equal(article.publisher, 'Algorithms Weekly');
  assert.match(article.markdown, /halves the invariant/);
  assert.ok(article.extracted);
  assert.equal(articleFromFeed(feed, 'https://blog.example/nope'), null);
});

// ------------------------------------------------------------- image registry

test('image proxy registry only serves images from extracted articles', () => {
  const article = {
    image: 'https://cdn.example/hero.png',
    markdown: 'Text ![diagram](https://cdn.example/diagram.png) more',
  } as unknown as ReaderArticle;
  assert.equal(isKnownReaderImage('https://cdn.example/diagram.png'), false);
  registerArticleImages(article);
  assert.equal(isKnownReaderImage('https://cdn.example/diagram.png'), true);
  assert.equal(isKnownReaderImage('https://cdn.example/hero.png'), true);
  assert.equal(isKnownReaderImage('https://evil.example/x.png'), false);
});

// ------------------------------------------------------------- audit regressions

test('balanced article container survives nested divs', async () => {
  const { articleContainer } = await import('./reader.js');
  const html = `<body><article><div><p>${'first '.repeat(30)}</p><div><p>${'second '.repeat(30)}</p></div></div><p>${'third '.repeat(30)}</p></article></body>`;
  const block = articleContainer(html);
  assert.match(block, /third/, 'content after nested divs must not be truncated');
  assert.match(block, /second/);
});

test('canonical link is found regardless of attribute order', async () => {
  const { canonicalLink } = await import('./reader.js');
  assert.equal(canonicalLink('<link href="https://example.org/a" rel="canonical">'), 'https://example.org/a');
  assert.equal(canonicalLink('<link rel="canonical" href="https://example.org/b">'), 'https://example.org/b');
});

test('streamed body reader enforces its byte cap mid-stream', async () => {
  const { readBodyCapped } = await import('./reader.js');
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('x'.repeat(600)));
      controller.enqueue(new TextEncoder().encode('y'.repeat(600)));
      controller.close();
    },
  });
  await assert.rejects(readBodyCapped(new Response(stream), 1000), /too large/);
  const ok = await readBodyCapped(new Response('hello'), 1000);
  assert.equal(ok.toString(), 'hello');
});

test('allowlist assertion rejects credentialed URLs', async () => {
  const { assertReaderHostAllowed } = await import('./reader.js');
  assert.throws(() => assertReaderHostAllowed('https://user:pass@developer.mozilla.org/x'), /credentials/);
});

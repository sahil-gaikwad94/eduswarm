import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  articleFromFeed,
  assertPublicUrl,
  assertReaderHostAllowed,
  feedLinks,
  guardedFetch,
  isKnownReaderImage,
  isReaderHostAllowed,
  parseJsonLdMeta,
  readBodyCapped,
  registerArticleImages,
  robotsDisallows,
  stripCdata,
  htmlNestingDepth,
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

// ------------------------------------------------- DNS pinning (audit H2)

test('pinning: transport connects to first validated addresses only (no re-resolution)', async () => {
  const seen: Array<{ host?: string; url?: string }> = [];
  const server = http.createServer((req, res) => {
    seen.push({ host: req.headers.host, url: req.url });
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<p>pinned</p>');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address() as { port: number };
    let lookupCalls = 0;
    const lookupFn = async () => {
      lookupCalls += 1;
      // Rebinding simulation: a second resolution would hand back a
      // different (public, unroutable) address. Pinning must never ask twice.
      return lookupCalls === 1
        ? [{ address: '127.0.0.1', family: 4 }]
        : [{ address: '203.0.113.9', family: 4 }];
    };
    const spans = await assertPublicUrl('https://example.com/x', async () => [{ address: '93.184.216.34', family: 4 }]);
    assert.equal(spans.hostname, 'example.com');
    assert.deepEqual((spans as any).addresses, [{ address: '93.184.216.34', family: 4 }]);
    const { url: pinnedUrl, addresses } = spans as any;
    assert.equal(pinnedUrl.hostname, 'example.com');
    assert.equal(addresses.length, 1);

    const { response } = await guardedFetch(`http://example.com:${port}/start?x=1`, {
      lookupFn,
      trustLookupResults: true,
      allowNonstandardPort: true,
      timeoutMs: 2_000,
    });
    assert.equal(response.status, 200);
    const body = await readBodyCapped(response, 10_000);
    assert.match(body.toString(), /pinned/);
    assert.equal(lookupCalls, 1, 'resolver consulted exactly once: the validated answer is what we connected to');
    assert.equal(seen.length, 1);
    assert.equal(seen[0].url, '/start?x=1');
    assert.match(String(seen[0].host), /^example\.com/, 'Host header preserves the URL hostname');
  } finally {
    server.close();
  }
});

test('pinning: mixed public+private answers are rejected before any connect', async () => {
  let hits = 0;
  const server = http.createServer((_req, res) => { hits += 1; res.end('nope'); });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address() as { port: number };
    await assert.rejects(() => guardedFetch(`http://example.com:${port}/x`, {
      lookupFn: async () => [
        { address: '93.184.216.34', family: 4 },
        { address: '127.0.0.1', family: 4 },
      ],
      allowNonstandardPort: true,
      timeoutMs: 2_000,
    }), /private/);
    assert.equal(hits, 0, 'connect counter stays zero when any answer is private');
  } finally {
    server.close();
  }
});

test('pinning: redirect to a private literal is rejected at hop 2', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/start') {
      res.writeHead(302, { location: 'http://127.0.0.1:9/secret' });
      res.end();
      return;
    }
    res.writeHead(200); res.end('secret');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address() as { port: number };
    await assert.rejects(() => guardedFetch(`http://example.com:${port}/start`, {
      lookupFn: async () => [{ address: '127.0.0.1', family: 4 }],
      trustLookupResults: true,
      allowNonstandardPort: true,
      timeoutMs: 2_000,
    }), /private/);
  } finally {
    server.close();
  }
});

test('pinning: nonstandard ports are rejected on the real resolution path', async () => {
  const lookupFn = async () => [{ address: '93.184.216.34', family: 4 }];
  await assert.rejects(() => assertPublicUrl('https://example.com:8443/x', lookupFn), /standard/);
  await assert.rejects(() => assertPublicUrl('http://example.com:8080/x', lookupFn), /standard/);
  await assert.rejects(() => guardedFetch('https://example.com:8443/x', { lookupFn }), /standard/);
  const ok = await assertPublicUrl('https://example.com:443/x', lookupFn);
  assert.equal(ok.hostname, 'example.com', 'explicit default port stays allowed');
});

// ------------------------------------------------------------- HTML depth guard

test('html nesting guard counts real depth but ignores void tags, comments and raw text', () => {
  assert.equal(htmlNestingDepth('<div><p>hi</p></div>'), 2);
  assert.equal(htmlNestingDepth('<div><br><img src=x></div>'), 1);
  assert.equal(htmlNestingDepth('<!-- <div><div><div> --><p>x</p>'), 1);
  assert.equal(htmlNestingDepth('<script>if (a < b) { x("<div><div>"); }</script><p>x</p>'), 1, 'script bodies never count as tags');
  assert.equal(htmlNestingDepth('<div/><section><hr></section>'), 1, 'self-closing tags do not nest');
  assert.equal(htmlNestingDepth('<div>'.repeat(300) + '</div>'.repeat(300)), 300);
});

// ------------------------------------------------------------- abort safety

test('aborting a response mid-body rejects the read instead of crashing the process', async () => {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.write('<html><body>partial body that never ends');
    // Never end(): the client aborts mid-body.
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as { port: number }).port;
  const controller = new AbortController();
  try {
    const { response } = await guardedFetch(`http://example.com:${port}/slow`, {
      lookupFn: async () => [{ address: '127.0.0.1', family: 4 }],
      trustLookupResults: true,
      allowNonstandardPort: true,
      timeoutMs: 5_000,
      signal: controller.signal,
    });
    const reading = readBodyCapped(response, 10_000).then(() => 'resolved', () => 'rejected');
    controller.abort();
    const outcome = await Promise.race([
      reading,
      new Promise<string>((resolve) => setTimeout(() => resolve('timeout'), 3_000)),
    ]);
    assert.equal(outcome, 'rejected');
    // The ClientRequest emits 'error' after the abort; without a permanent
    // listener that was an unhandled event that killed the Craft feeds worker.
    await new Promise((resolve) => setTimeout(resolve, 100));
  } finally {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

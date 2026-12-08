/**
 * In-app article reader.
 *
 * The Reading Room must show the full article inside EduSwarm instead of
 * redirecting the learner to a publisher's page. This module fetches a public
 * http(s) page, extracts the main content to Markdown (preserving links,
 * images, code, tables and headings so it still feels like the blog), and
 * credits the original author prominently.
 *
 * Extraction tiers (Sprint 2):
 *  1. Defuddle (DOM-aware, markdown output) — preserves structure.
 *  2. RSS/Atom full-text auto-discovery — the publisher's own feed entry
 *     for this exact URL when the page itself is JS-walled or thin.
 *  3. Dependency-free regex converter — link/image/table aware.
 *  4. Trafilatura in the agent runtime (`POST /v1/reader/extract`) —
 *     invoked only when everything above produced < 400 chars.
 *
 * Security & creator respect: publisher URLs are untrusted input, so the
 * fetch path is guarded against SSRF (private/link-local/metadata
 * addresses, redirects, credentials), bounded by size and time, restricted
 * to the curated Reading Room / official-docs allowlist, and checked
 * against robots.txt. Articles are cached for 7 days (Mongo `reader_cache`
 * via injected deps) and images are served through an SSRF-safe proxy that
 * only serves images seen inside allowlisted articles.
 */
import { createHash } from 'node:crypto';
import { promises as dns } from 'node:dns';
import { resourcesFor, RESOURCE_UNIVERSES } from './resources.js';

export type ReaderArticle = {
  url: string;
  finalUrl: string;
  canonicalUrl?: string;
  title: string;
  byline: string;
  authorUrl: string;
  publisher: string;
  publishedAt: string;
  image: string;
  excerpt: string;
  markdown: string;
  wordCount: number;
  readingMinutes: number;
  extracted: boolean;
  /** Which extraction tier produced this article. */
  sourceTier?: 'defuddle' | 'rss' | 'regex' | 'trafilatura' | 'partial';
  fetchedAt: string;
};

export type ReaderDeps = {
  /** Persistent cache (Mongo `reader_cache`, 7-day TTL) injected by the API. */
  cacheGet?: (key: string) => Promise<{ article: ReaderArticle } | null>;
  cacheSet?: (key: string, url: string, article: ReaderArticle, expiresAt: string) => Promise<void>;
  /** Agent runtime base URL for the Trafilatura tier. */
  runtimeUrl?: string;
};

const CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 80;
const MAX_HTML_BYTES = 2_000_000;
const MAX_REDIRECTS = 4;
const FETCH_TIMEOUT_MS = 14_000;
const USER_AGENT = 'EduSwarmReader/1.0 (+https://eduswarm.app; educational reader)';

const cache = new Map<string, { at: number; article: ReaderArticle }>();

// ---------------------------------------------------------------- URL guard

const BLOCKED_HOSTS = new Set([
  'localhost', 'localhost.localdomain', 'metadata.google.internal',
  'metadata', 'instance-data', '169.254.169.254',
]);

function ipv4Private(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || a >= 224
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168)
    || (a === 100 && b >= 64 && b <= 127)
    || (a === 198 && (b === 18 || b === 19));
}

function ipv6Private(ip: string): boolean {
  const normalized = ip.toLowerCase().split('%')[0];
  if (normalized === '::1' || normalized === '::') return true;
  // Unique-local (fc00::/7), link-local (fe80::/10), and IPv4-mapped forms.
  if (/^f[cd][0-9a-f]{2}:/.test(normalized)) return true;
  if (/^fe[89ab][0-9a-f]:/.test(normalized)) return true;
  if (normalized.startsWith('::ffff:')) return ipv4Private(normalized.slice(7));
  return false;
}

function isPrivateAddress(address: string): boolean {
  const family = address.includes(':') ? 6 : 4;
  return family === 6 ? ipv6Private(address) : ipv4Private(address);
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('That reading link is not a valid URL.'); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Only public http(s) reading links are supported.');
  if (url.username || url.password) throw new Error('Links with embedded credentials are not supported.');
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || BLOCKED_HOSTS.has(host) || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost')) {
    throw new Error('That host is not available to the reader.');
  }
  const addresses = await dns.lookup(host, { all: true, verbatim: true }).catch(() => []);
  if (!addresses.length) throw new Error('The publisher host could not be resolved.');
  if (addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new Error('That host resolves to a private network address.');
  }
  return url;
}

async function guardedFetch(raw: string): Promise<{ response: Response; finalUrl: string }> {
  let current = await assertPublicUrl(raw);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await fetch(current, {
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'user-agent': USER_AGENT,
        accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'accept-language': 'en',
      },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      void response.body?.cancel();
      const location = response.headers.get('location');
      if (!location) throw new Error('The publisher returned an empty redirect.');
      current = await assertPublicUrl(new URL(location, current).toString());
      continue;
    }
    return { response, finalUrl: current.toString() };
  }
  throw new Error('The publisher redirected too many times.');
}

// ------------------------------------------------- allowlist + robots.txt

/** Official documentation hosts (always allowed, even if not curated yet). */
const OFFICIAL_DOC_HOSTS = new Set([
  'developer.mozilla.org', 'nodejs.org', 'react.dev', 'nextjs.org', 'www.postgresql.org',
  'postgresql.org', 'playwright.dev', 'ocw.mit.edu', 'nptel.ac.in', 'gate2026.iitg.ac.in',
  'arxiv.org', 'distill.pub', 'web.dev', 'github.com', 'raw.githubusercontent.com',
  'owasp.org', 'pytorch.org', 'www.tensorflow.org', 'tensorflow.org', 'scikit-learn.org',
  'numpy.org', 'docs.python.org', 'www.rfc-editor.org', 'rfc-editor.org',
]);

function normalizedHost(raw: string): string {
  return raw.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
}

function curatedHosts(): Set<string> {
  const hosts = new Set<string>(OFFICIAL_DOC_HOSTS);
  for (const universe of RESOURCE_UNIVERSES) {
    for (const resource of resourcesFor(universe).resources) {
      try { hosts.add(normalizedHost(new URL(resource.url).hostname)); } catch { /* skip bad curated url */ }
    }
  }
  for (const extra of String(process.env.READER_EXTRA_HOSTS || '').split(',')) {
    const host = normalizedHost(extra.trim());
    if (host) hosts.add(host);
  }
  return hosts;
}

let cachedAllowedHosts: { at: number; hosts: Set<string> } | null = null;
export function readerAllowedHosts(): Set<string> {
  const now = Date.now();
  if (!cachedAllowedHosts || now - cachedAllowedHosts.at > 60_000) {
    cachedAllowedHosts = { at: now, hosts: curatedHosts() };
  }
  return cachedAllowedHosts.hosts;
}

/**
 * Reading Room domain policy: curated resources, official docs, and
 * arXiv HTML full text are openable in-app; everything else 422s with an
 * explanation instead of turning the API into an open fetching proxy.
 */
export function isReaderHostAllowed(rawUrl: string): boolean {
  if (process.env.READER_ALLOW_ANY_HOST === 'true') return true;
  let url: URL;
  try { url = new URL(rawUrl); } catch { return false; }
  const host = normalizedHost(url.hostname);
  if (!host) return false;
  if (host === 'arxiv.org') return url.pathname.startsWith('/html/');
  const allowed = readerAllowedHosts();
  if (allowed.has(host)) return true;
  // Subdomains of an allowlisted registrable host (docs.python.org etc.)
  for (const entry of allowed) {
    if (entry.includes('.') && host.endsWith(`.${entry}`)) return true;
  }
  return false;
}

export function assertReaderHostAllowed(rawUrl: string): URL {
  let url: URL;
  try { url = new URL(rawUrl); } catch { throw new Error('That reading link is not a valid URL.'); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Only public http(s) reading links are supported.');
  if (url.username || url.password) throw new Error('Links with embedded credentials are not supported.');
  if (!isReaderHostAllowed(url.toString())) {
    throw new Error('That site is outside the Reading Room. Open it from the curated shelves, or ask for it to be added.');
  }
  return url;
}

const robotsCache = new Map<string, { at: number; text: string | null }>();
const ROBOTS_TTL_MS = 60 * 60 * 1000;

/** Longest-match robots evaluation for our agent (falls back to `*`). */
export function robotsDisallows(robotsText: string, path: string, userAgent = 'eduswarmreader'): boolean {
  const target = path || '/';
  const groups: Array<{ agents: string[]; rules: Array<{ allow: boolean; path: string }> }> = [];
  let current: { agents: string[]; rules: Array<{ allow: boolean; path: string }> } | null = null;
  for (const rawLine of robotsText.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (field === 'user-agent') {
      if (!current || current.rules.length > 0) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
    } else if (current && (field === 'allow' || field === 'disallow')) {
      current.rules.push({ allow: field === 'allow', path: value });
    }
  }
  const matching = groups.filter((g) => g.agents.some((a) => a === userAgent))
    .concat(groups.filter((g) => g.agents.some((a) => a === '*')));
  let best: { allow: boolean; path: string } | null = null;
  for (const group of matching) {
    for (const rule of group.rules) {
      if (!rule.path) continue;
      if (target === rule.path || target.startsWith(rule.path)) {
        if (!best || rule.path.length > best.path.length) best = rule;
      }
    }
  }
  return best ? !best.allow : false;
}

async function assertRobotsAllowed(url: URL): Promise<void> {
  const origin = url.origin;
  const cached = robotsCache.get(origin);
  let text: string | null = cached ? cached.text : undefined as unknown as string | null;
  if (!cached || Date.now() - cached.at > ROBOTS_TTL_MS) {
    try {
      // Same SSRF DNS gate as article fetches — robots.txt is still a fetch.
      const robotsUrl = await assertPublicUrl(`${origin}/robots.txt`);
      const res = await fetch(robotsUrl, {
        signal: AbortSignal.timeout(2_500),
        headers: { 'user-agent': USER_AGENT },
        redirect: 'manual',
      });
      if (res.status >= 300 && res.status < 400) {
        text = null;
      } else {
        text = res.ok ? (await res.text()).slice(0, 32_768) : null;
      }
    } catch {
      text = null; // Unreachable robots.txt: most small publishers allow crawling.
    }
    if (robotsCache.size > 200) robotsCache.clear();
    robotsCache.set(origin, { at: Date.now(), text });
  }
  if (text && robotsDisallows(text, url.pathname)) {
    throw new Error('The publisher’s robots.txt does not allow in-app reading of this page.');
  }
}

// ---------------------------------------------------------------- extraction

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘',
  ldquo: '“', rdquo: '”', middot: '·', bull: '•', copy: '©',
  reg: '®', trade: '™', deg: '°', times: '×', divide: '÷',
};

function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&([a-z][a-z0-9]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
}

function meta(html: string, key: string): string {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${key}["']`, 'i'),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeEntities(match[1]).trim();
  }
  return '';
}

function stripNoise(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg|canvas|iframe|object|embed|form|nav|footer|header|aside|dialog|button|select|textarea|input)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(script|style|noscript|template|svg|canvas|iframe|object|embed|form|nav|footer|header|aside|dialog|button|select|textarea|input)\b[^>]*\/?>/gi, ' ');
}

function htmlToMarkdown(html: string, baseUrl: string): string {
  const resolve = (href: string): string => {
    const clean = decodeEntities(href).trim();
    if (!clean || clean.startsWith('#')) return clean;
    try { return new URL(clean, baseUrl).toString(); } catch { return clean; }
  };
  const attr = (tag: string, name: string): string => {
    const match = tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, 'i'));
    return match ? decodeEntities(match[1]).trim() : '';
  };
  let text = stripNoise(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n\n---\n\n')
    .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, (_, inner) => `\n\n## ${inner}\n\n`)
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => `\n\n> ${inner}\n\n`)
    .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, inner) => `\n\n\`\`\`\n${inner.replace(/<[^>]+>/g, '')}\n\`\`\`\n\n`)
    // Tables first (while row/cell tags still exist), then images, then links —
    // order matters: links inside cells/images must survive conversion.
    .replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, table) => {
      const rows = [...String(table).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
        [...String(row[1]).matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((cell) => cell[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|')),
      ).filter((cells) => cells.length);
      if (!rows.length) return '\n\n';
      const width = Math.max(...rows.map((r) => r.length));
      const pad = (r: string[]) => [...r, ...Array(width - r.length).fill('')];
      const lines = rows.map((r) => `| ${pad(r).join(' | ')} |`);
      if (rows.length > 1) lines.splice(1, 0, `| ${Array(width).fill('---').join(' | ')} |`);
      return `\n\n${lines.join('\n')}\n\n`;
    })
    .replace(/<img\b[^>]*>/gi, (tag) => {
      const src = attr(tag, 'src') || attr(tag, 'data-src');
      return src ? `\n\n![${attr(tag, 'alt')}](${resolve(src)})\n\n` : ' ';
    })
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, (whole, inner) => {
      const href = attr(whole, 'href');
      const label = String(inner).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!href || !label) return label || ' ';
      if (href.startsWith('mailto:') || href.startsWith('tel:')) return label;
      return `[${label}](${resolve(href)})`;
    })
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => `\n- ${inner}\n`)
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, inner) => `\n\n${inner}\n\n`)
    .replace(/<div[^>]*>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  text = decodeEntities(text)
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();

  // Remove obvious boilerplate fragments that survive stripping: cookie
  // notices, subscribe prompts, and one-word navigation labels.
  const cleaned = text.split('\n\n').filter((block) => {
    const plain = block.replace(/^#+\s*/, '').trim();
    if (plain.length < 3) return false;
    if (/^(cookie|accept all|subscribe|sign in|log in|advertisement|share this|related articles)$/i.test(plain)) return false;
    return true;
  });
  return cleaned.join('\n\n');
}

/**
 * Balanced-tag block extraction: non-greedy regexes stop at the first nested
 * `</div>`/`</article>`, truncating most real articles. Walk open/close tags
 * of the same name with a depth counter instead.
 */
function balancedBlock(html: string, tag: string, openFilter?: (openTag: string) => boolean): string | null {
  const openRe = new RegExp(`<${tag}\\b[^>]*>`, 'gi');
  let open: RegExpExecArray | null;
  while ((open = openRe.exec(html)) !== null) {
    if (openFilter && !openFilter(open[0])) continue;
    const innerStart = open.index + open[0].length;
    const tagRe = new RegExp(`<${tag}\\b[^>]*>|</${tag}>`, 'gi');
    tagRe.lastIndex = innerStart;
    let depth = 1;
    let token: RegExpExecArray | null;
    while ((token = tagRe.exec(html)) !== null) {
      const isClose = token[0].startsWith('</');
      const isSelfClosing = /\/>$/.test(token[0]);
      if (isClose) {
        depth -= 1;
        if (depth === 0) return html.slice(innerStart, token.index);
      } else if (!isSelfClosing) {
        depth += 1;
      }
    }
    return null; // Unbalanced from the first matching open — don't guess further.
  }
  return null;
}

export function articleContainer(html: string): string {
  const plainLength = (value: string) => value.replace(/<[^>]+>/g, '').trim().length;
  for (const tag of ['article', 'main']) {
    const block = balancedBlock(html, tag);
    if (block && plainLength(block) > 500) return block;
  }
  const div = balancedBlock(html, 'div', (openTag) =>
    /(?:id|class)=["'][^"']*(?:article|post|content|entry|markdown|prose)[^"']*["']/i.test(openTag));
  if (div && plainLength(div) > 500) return div;
  const body = balancedBlock(html, 'body');
  return body || html;
}

/** Strip stray HTML tags from Defuddle markdown outside code fences. */
function cleanupMarkdown(markdown: string): string {
  const parts = markdown.split(/(```[\s\S]*?```)/g);
  const cleaned = parts.map((part) => (part.startsWith('```') ? part : part
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, ' ')));
  return cleaned.join('').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export type JsonLdMeta = {
  authorName: string; authorUrl: string; publisherName: string;
  publishedAt: string; headline: string; canonicalUrl: string;
};

/** schema.org JSON-LD author/publisher/date extraction (the regex tier's memory). */
export function parseJsonLdMeta(html: string): JsonLdMeta {
  const empty: JsonLdMeta = { authorName: '', authorUrl: '', publisherName: '', publishedAt: '', headline: '', canonicalUrl: '' };
  const scripts = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const candidates: any[] = [];
  const visit = (node: any) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(visit); return; }
    candidates.push(node);
    if (node['@graph']) visit(node['@graph']);
    if (node.mainEntity) visit(node.mainEntity);
  };
  for (const match of scripts) {
    try { visit(JSON.parse(String(match[1]).trim())); } catch { /* malformed JSON-LD is ignored */ }
  }
  const nameOf = (value: any): string => {
    if (typeof value === 'string') return value.trim();
    if (Array.isArray(value)) { for (const entry of value) { const n = nameOf(entry); if (n) return n; } return ''; }
    return String(value?.name || '').trim();
  };
  const urlOf = (value: any): string => {
    if (typeof value === 'string') return /^https?:\/\//i.test(value) ? value : '';
    const url = value?.url;
    return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : '';
  };
  const articleTypes = /article|blogposting|newsarticle|techarticle|webpage/i;
  const article = candidates.find((c) => articleTypes.test(String(c['@type'] || '')) && (c.author || c.headline))
    || candidates.find((c) => c.author)
    || candidates[0];
  if (!article) return empty;
  const mainEntity = article.mainEntityOfPage;
  return {
    authorName: nameOf(article.author).slice(0, 160),
    authorUrl: urlOf(article.author).slice(0, 300),
    publisherName: nameOf(article.publisher).slice(0, 120),
    publishedAt: String(article.datePublished || article.dateCreated || '').slice(0, 60),
    headline: String(article.headline || article.name || '').trim().slice(0, 240),
    canonicalUrl: (typeof mainEntity === 'string'
      ? mainEntity
      : urlOf(mainEntity) || (typeof mainEntity?.['@id'] === 'string' && /^https?:\/\//i.test(mainEntity['@id']) ? mainEntity['@id'] : '') || urlOf(article)).slice(0, 500),
  };
}

export function canonicalLink(html: string): string {
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    if (!/rel=["']canonical["']/i.test(tag)) continue;
    const href = tag.match(/href=["']([^"']+)["']/i);
    if (href) return decodeEntities(href[1]).trim().slice(0, 500);
  }
  return '';
}

/** RSS/Atom feed URLs advertised by a page (<link rel="alternate">). */
export function feedLinks(html: string, baseUrl: string): string[] {
  const links: string[] = [];
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    if (!/rel=["']alternate["']/i.test(tag)) continue;
    if (!/type=["']application\/(rss|atom)\+xml["']/i.test(tag)) continue;
    const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    try { links.push(new URL(decodeEntities(href), baseUrl).toString()); } catch { /* skip */ }
  }
  return [...new Set(links)].slice(0, 3);
}

/** Unwrap CDATA sections without a regex literal (the `<![CDATA[` opener breaks JS's HTML-comment lexer rule). */
export function stripCdata(raw: string): string {
  const open = '<' + '![CDATA[';
  const close = ']' + ']>';
  let out = raw;
  for (;;) {
    const start = out.indexOf(open);
    if (start < 0) return out;
    const end = out.indexOf(close, start + open.length);
    if (end < 0) return out;
    out = out.slice(0, start) + out.slice(start + open.length, end) + out.slice(end + close.length);
  }
}

function xmlField(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  if (!match) return '';
  const raw = stripCdata(match[1]);
  return decodeEntities(raw.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function normalizeForMatch(raw: string): string {
  try {
    const url = new URL(raw);
    url.hash = '';
    return `${url.protocol.replace('http', 'https')}//${url.hostname.toLowerCase().replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}${url.search}`;
  } catch {
    return raw.toLowerCase().replace(/\/$/, '');
  }
}

/**
 * RSS/Atom tier: find this page's exact feed entry and render its full-text
 * HTML. Returns null when the feed has no entry for `finalUrl`.
 */
export function articleFromFeed(feedXml: string, finalUrl: string): ReaderArticle | null {
  const target = normalizeForMatch(finalUrl);
  const blocks = [
    ...feedXml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi),
    ...feedXml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi),
  ].map((m) => m[1]);
  const channelTitle = xmlField(feedXml.slice(0, feedXml.indexOf('<item') > 0 ? feedXml.indexOf('<item') : 2000), 'title')
    || (() => { try { return new URL(finalUrl).hostname.replace(/^www\./, ''); } catch { return 'the publisher'; } })();
  for (const block of blocks) {
    const atomLink = block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i)?.[1]
      || block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i)?.[1];
    const guid = xmlField(block, 'guid');
    const link = decodeEntities(atomLink || xmlField(block, 'link') || guid || '');
    if (!link || normalizeForMatch(link) !== target) continue;
    const contentHtml = xmlFieldRaw(block);
    if (!contentHtml) continue;
    const markdown = htmlToMarkdown(contentHtml, finalUrl);
    const plain = markdown.replace(/[#>*`\-!\\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (plain.length < 400) continue;
    const wordCount = plain.split(/\s+/).filter(Boolean).length;
    const publishedRaw = xmlField(block, 'pubDate') || xmlField(block, 'published') || xmlField(block, 'updated');
    const publishedDate = publishedRaw ? new Date(publishedRaw) : null;
    const firstImage = contentHtml.match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i)?.[1] || '';
    let image = '';
    try { image = firstImage ? new URL(decodeEntities(firstImage), finalUrl).toString() : ''; } catch { image = ''; }
    const creator = xmlField(block, 'dc:creator') || xmlField(block, 'creator') || xmlField(block.replace(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/i, '<creator>$1</creator>'), 'creator') || xmlField(block, 'author');
    return {
      url: finalUrl, finalUrl, canonicalUrl: link,
      title: (xmlField(block, 'title') || channelTitle).slice(0, 240),
      byline: creator.slice(0, 160),
      authorUrl: '',
      publisher: channelTitle.slice(0, 120),
      publishedAt: publishedDate && !Number.isNaN(publishedDate.getTime()) ? publishedDate.toISOString().slice(0, 60) : publishedRaw.slice(0, 60),
      image: image.slice(0, 500),
      excerpt: xmlField(block, 'description').slice(0, 500),
      markdown, wordCount,
      readingMinutes: Math.max(1, Math.round(wordCount / 220)),
      extracted: true, sourceTier: 'rss',
      fetchedAt: new Date().toISOString(),
    };
  }
  return null;
}

/** Raw (still-HTML) content field of a feed entry: content:encoded ≫ content ≫ summary ≫ description. */
function xmlFieldRaw(block: string): string {
  for (const tag of ['content:encoded', 'content', 'summary', 'description']) {
    const match = block.match(new RegExp(`<${tag.replace(':', '\\:')}[^>]*>([\\s\\S]*?)</${tag.replace(':', '\\:')}>`, 'i'));
    if (!match) continue;
    const raw = match[1];
    const text = decodeEntities(stripCdata(raw));
    if (text.replace(/<[^>]+>/g, '').trim().length >= 200) return text;
  }
  return '';
}

function authorUrlFromSchema(data: any): string {
  const author = data?.author;
  const pick = (entry: any): string => {
    if (!entry) return '';
    if (typeof entry === 'string') return /^https?:\/\//i.test(entry) ? entry : '';
    const url = entry?.url;
    return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : '';
  };
  if (Array.isArray(author)) {
    for (const entry of author) { const url = pick(entry); if (url) return url; }
    return '';
  }
  return pick(author);
}

/** Primary extraction: Defuddle over a real DOM. Returns null on failure/short output. */
async function defuddleArticle(html: string, finalUrl: string): Promise<ReaderArticle | null> {
  try {
    // Dynamic import: defuddle's ./node subpath is ESM-only, while this API
    // compiles to CJS — a static import would crash startup. Lazy-loading
    // also keeps the regex fallback available if the package ever breaks.
    const { Defuddle } = await import('defuddle/node');
    const out = await Defuddle(html, finalUrl, { separateMarkdown: true });
    const markdown = cleanupMarkdown(String(out.contentMarkdown || ''));
    const plain = markdown.replace(/[#>*`\-!\\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (plain.length < 400) return null;
    const hostname = new URL(finalUrl).hostname.replace(/^www\./, '');
    const wordCount = plain.split(/\s+/).filter(Boolean).length;
    const jsonLd = parseJsonLdMeta(html);
    return {
      url: finalUrl,
      finalUrl,
      canonicalUrl: canonicalLink(html) || jsonLd.canonicalUrl || finalUrl,
      title: (out.title || jsonLd.headline || '').trim().slice(0, 240) || hostname,
      byline: (out.author || jsonLd.authorName || '').trim().slice(0, 160),
      authorUrl: (authorUrlFromSchema(out.schemaOrgData) || jsonLd.authorUrl).slice(0, 300),
      publisher: (out.site || jsonLd.publisherName || '').trim().slice(0, 120) || hostname,
      publishedAt: (out.published || jsonLd.publishedAt || '').trim().slice(0, 60),
      image: (out.image || '').trim().slice(0, 500),
      excerpt: (out.description || '').trim().slice(0, 500),
      markdown,
      wordCount,
      readingMinutes: Math.max(1, Math.round(wordCount / 220)),
      extracted: true,
      sourceTier: 'defuddle',
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function toArticle(html: string, finalUrl: string): ReaderArticle {
  const jsonLd = parseJsonLdMeta(html);
  const title = jsonLd.headline || meta(html, 'og:title') || meta(html, 'twitter:title')
    || decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim())
    || new URL(finalUrl).hostname;
  const byline = jsonLd.authorName || meta(html, 'author') || meta(html, 'article:author') || meta(html, 'twitter:creator');
  const publisher = jsonLd.publisherName || meta(html, 'og:site_name') || new URL(finalUrl).hostname.replace(/^www\./, '');
  const excerpt = meta(html, 'og:description') || meta(html, 'description');
  let markdown = htmlToMarkdown(articleContainer(html), finalUrl);
  const plain = markdown.replace(/[#>*`-]/g, ' ').replace(/\s+/g, ' ').trim();
  const extracted = plain.length >= 400;
  if (!extracted) {
    markdown = [
      excerpt ? `## About this article\n\n${excerpt}` : '',
      `The publisher did not expose the full article text to the in-app reader. Open the original page to read it with the author's layout and media intact.`,
    ].filter(Boolean).join('\n\n');
  }
  const wordCount = plain.split(/\s+/).filter(Boolean).length;
  return {
    url: finalUrl,
    finalUrl,
    canonicalUrl: canonicalLink(html) || jsonLd.canonicalUrl || finalUrl,
    title: title.slice(0, 240),
    byline: byline.slice(0, 160),
    authorUrl: jsonLd.authorUrl.slice(0, 300),
    publisher: publisher.slice(0, 120),
    publishedAt: (jsonLd.publishedAt || meta(html, 'article:published_time')).slice(0, 60),
    image: meta(html, 'og:image').slice(0, 500),
    excerpt: excerpt.slice(0, 500),
    markdown,
    wordCount,
    readingMinutes: Math.max(1, Math.round(wordCount / 220)),
    extracted,
    sourceTier: extracted ? 'regex' : 'partial',
    fetchedAt: new Date().toISOString(),
  };
}


/**
 * Stream a response body with a hard byte cap. Declared Content-Length is
 * only a hint (and often absent) — buffering `arrayBuffer()` unbounded let a
 * hostile or broken publisher OOM a 512 MB instance. Aborts past the cap.
 */
export async function readBodyCapped(response: Response, maxBytes: number): Promise<Buffer> {
  if (!response.body) throw new Error('The publisher returned an empty body.');
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new Error('That page is too large for the in-app reader.');
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks, total);
}

// ------------------------------------------------------------- image proxy

const MAX_IMAGE_BYTES = 4_000_000;
const MAX_KNOWN_IMAGES = 5000;
/** Images seen inside allowlisted articles — the proxy serves only these (+ allowlisted hosts). */
const knownImages = new Map<string, number>();

export function readerCacheKey(url: string): string {
  return createHash('sha256').update(url).digest('hex');
}

/** Remember an article's images so the proxy can serve exactly them for 7 days. */
export function registerArticleImages(article: ReaderArticle): void {
  const expires = Date.now() + 7 * 86_400_000;
  const urls = new Set<string>();
  if (article.image) urls.add(article.image);
  for (const match of article.markdown.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) urls.add(match[1]);
  for (const url of urls) {
    if (!/^https?:\/\//i.test(url)) continue;
    knownImages.set(url, expires);
  }
  while (knownImages.size > MAX_KNOWN_IMAGES) {
    const oldest = knownImages.keys().next().value;
    if (oldest === undefined) break;
    knownImages.delete(oldest);
  }
}

export function isKnownReaderImage(rawUrl: string): boolean {
  const expires = knownImages.get(rawUrl);
  if (!expires) return false;
  if (expires <= Date.now()) { knownImages.delete(rawUrl); return false; }
  return true;
}

/**
 * SSRF-safe image fetch for the reading proxy. Serves only images that
 * appeared inside an allowlisted article (registered at extraction) or on
 * an allowlisted host; enforces image content-type and a 4 MB cap through
 * the same guarded redirect/DNS path as articles.
 */
export async function fetchReaderImage(rawUrl: string): Promise<{ buffer: Buffer; contentType: string; finalUrl: string }> {
  let url: URL;
  try { url = new URL(rawUrl); } catch { throw new Error('That image link is not a valid URL.'); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Only public http(s) images are supported.');
  if (!isKnownReaderImage(url.toString()) && !isKnownReaderImage(rawUrl) && !isReaderHostAllowed(url.toString())) {
    throw new Error('That image is not part of a Reading Room article.');
  }
  const { response, finalUrl } = await guardedFetch(url.toString());
  if (!response.ok) throw new Error(`The image host returned ${response.status}.`);
  const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!/^image\//i.test(contentType)) throw new Error('That link is not an image.');
  const declared = Number(response.headers.get('content-length') || 0);
  if (declared > MAX_IMAGE_BYTES) throw new Error('That image is too large for the reader.');
  const buffer = await readBodyCapped(response, MAX_IMAGE_BYTES);
  return { buffer, contentType, finalUrl };
}

// ---------------------------------------------------------------- public API

async function fetchTextCapped(raw: string, maxBytes: number): Promise<string> {
  const { response } = await guardedFetch(raw);
  if (!response.ok) throw new Error(`Feed fetch failed (${response.status})`);
  const buffer = await readBodyCapped(response, maxBytes).catch((error: any) => {
    if (String(error?.message || '').includes('too large')) throw new Error('Feed is too large.');
    throw error;
  });
  return new TextDecoder('utf-8').decode(buffer);
}

/** Tier 4: Trafilatura in the agent runtime, fed the already-guarded HTML. */
async function trafilaturaArticle(html: string, finalUrl: string, runtimeUrl?: string): Promise<ReaderArticle | null> {
  if (!runtimeUrl) return null;
  try {
    const res = await fetch(`${runtimeUrl.replace(/\/$/, '')}/v1/reader/extract`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: finalUrl, html: html.slice(0, 250_000) }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return null;
    const out: any = await res.json().catch(() => null);
    const markdown = cleanupMarkdown(String(out?.markdown || ''));
    const plain = markdown.replace(/[#>*`\-!\\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (plain.length < 400) return null;
    const wordCount = plain.split(/\s+/).filter(Boolean).length;
    const hostname = new URL(finalUrl).hostname.replace(/^www\./, '');
    return {
      url: finalUrl, finalUrl,
      canonicalUrl: String(out?.canonicalUrl || finalUrl).slice(0, 500),
      title: String(out?.title || '').trim().slice(0, 240) || hostname,
      byline: String(out?.author || '').trim().slice(0, 160),
      authorUrl: String(out?.authorUrl || '').slice(0, 300),
      publisher: String(out?.publisher || '').trim().slice(0, 120) || hostname,
      publishedAt: String(out?.publishedAt || '').trim().slice(0, 60),
      image: String(out?.image || '').slice(0, 500),
      excerpt: String(out?.excerpt || '').slice(0, 500),
      markdown, wordCount,
      readingMinutes: Math.max(1, Math.round(wordCount / 220)),
      extracted: true, sourceTier: 'trafilatura',
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function readArticle(rawUrl: string, deps: ReaderDeps = {}): Promise<ReaderArticle> {
  const cached = cache.get(rawUrl);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.article;

  const key = readerCacheKey(rawUrl);
  if (deps.cacheGet) {
    const hit = await deps.cacheGet(key).catch(() => null);
    if (hit?.article) {
      const article = hit.article as ReaderArticle;
      registerArticleImages(article);
      cache.set(rawUrl, { at: Date.now(), article });
      return article;
    }
  }

  const requested = assertReaderHostAllowed(rawUrl);
  await assertRobotsAllowed(requested);

  const { response, finalUrl } = await guardedFetch(rawUrl);
  if (!response.ok) throw new Error(`The publisher returned ${response.status}. Try the original page.`);
  const contentType = response.headers.get('content-type') || '';
  if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
    throw new Error('That link is not an HTML article.');
  }
  const declared = Number(response.headers.get('content-length') || 0);
  if (declared > MAX_HTML_BYTES) throw new Error('That article is too large for the in-app reader.');
  // Redirects can land on a different origin/path than the one robots-checked.
  const finalParsed = new URL(finalUrl);
  if (finalParsed.origin !== requested.origin || finalParsed.pathname !== requested.pathname) {
    assertReaderHostAllowed(finalUrl);
    await assertRobotsAllowed(finalParsed);
  }
  const buffer = await readBodyCapped(response, MAX_HTML_BYTES);
  const html = new TextDecoder('utf-8').decode(buffer);

  // Tier 1 — Defuddle. Tier 2 — the publisher's own RSS/Atom full text.
  // Tier 3 — regex converter. Tier 4 — Trafilatura (runtime), only when
  // everything above stayed thin.
  let article = await defuddleArticle(html, finalUrl);
  if (!article) {
    for (const feedUrl of feedLinks(html, finalUrl)) {
      try {
        const feedHost = new URL(feedUrl).hostname;
        if (!isReaderHostAllowed(feedUrl) && normalizedHost(feedHost) !== normalizedHost(new URL(finalUrl).hostname)) continue;
        const xml = await fetchTextCapped(feedUrl, 2_000_000);
        article = articleFromFeed(xml, finalUrl);
        if (article) break;
      } catch { /* try the next tier */ }
    }
  }
  if (!article) {
    article = toArticle(html, finalUrl);
    if (!article.extracted) {
      article = (await trafilaturaArticle(html, finalUrl, deps.runtimeUrl)) || article;
    }
  }

  registerArticleImages(article);
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (oldest) cache.delete(oldest[0]);
  }
  cache.set(rawUrl, { at: Date.now(), article });
  if (deps.cacheSet) {
    const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
    await deps.cacheSet(key, rawUrl, article, expiresAt).catch(() => undefined);
  }
  return article;
}

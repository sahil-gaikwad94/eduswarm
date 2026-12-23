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
import http from 'node:http';
import https from 'node:https';
import { Readable } from 'node:stream';
import { createGunzip, createInflate, createBrotliDecompress } from 'node:zlib';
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

function parseIpv6Groups(ip: string): number[] | null {
  let addr = ip.toLowerCase().replace(/^\[/, '').replace(/\]$/, '');
  // Embedded dotted IPv4 in the low 32 bits (e.g. ::ffff:127.0.0.1).
  if (addr.includes('.')) {
    const lastColon = addr.lastIndexOf(':');
    if (lastColon < 0) return null;
    const v4 = addr.slice(lastColon + 1).split('.').map(Number);
    if (v4.length !== 4 || v4.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    const hi = ((v4[0] << 8) | v4[1]).toString(16);
    const lo = ((v4[2] << 8) | v4[3]).toString(16);
    addr = `${addr.slice(0, lastColon)}:${hi}:${lo}`;
  }
  const halves = addr.split('::');
  if (halves.length > 2) return null;
  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const groups: number[] = [];
    for (const part of side.split(':')) {
      if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
      groups.push(parseInt(part, 16));
    }
    return groups;
  };
  const head = parseSide(halves[0]);
  if (!head) return null;
  if (halves.length === 1) return head.length === 8 ? head : null;
  const tail = parseSide(halves[1]);
  if (!tail) return null;
  const missing = 8 - head.length - tail.length;
  if (missing < 0) return null;
  return [...head, ...Array(missing).fill(0), ...tail];
}

function ipv4FromGroups(groups: number[]): string {
  return `${(groups[6] >> 8) & 0xff}.${groups[6] & 0xff}.${(groups[7] >> 8) & 0xff}.${groups[7] & 0xff}`;
}

function ipv6Private(ip: string): boolean {
  const normalized = ip.toLowerCase().split('%')[0].trim();
  const groups = parseIpv6Groups(normalized);
  // Fail closed: an address we cannot parse is treated as private.
  if (!groups) return true;
  // Unspecified, loopback.
  if (groups.every((g) => g === 0)) return true;
  if (groups[7] === 1 && groups.slice(0, 7).every((g) => g === 0)) return true;
  const [g0, g1, g2, g3, g4, g5] = groups;
  // Multicast ff00::/8 is never a legitimate fetchback target.
  if ((g0 & 0xff00) === 0xff00) return true;
  // 6to4 2002::/16 embeds an IPv4 in groups 1-2; block when it is private.
  if (g0 === 0x2002) {
    const embedded = `${(g1 >> 8) & 0xff}.${g1 & 0xff}.${(g2 >> 8) & 0xff}.${g2 & 0xff}`;
    if (ipv4Private(embedded)) return true;
  }
  // Local-use NAT64 64:ff9b:1::/48 is not a public target.
  if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0x0001) return true;
  // Unique-local (fc00::/7), link-local (fe80::/10), deprecated site-local (fec0::/10).
  if ((g0 & 0xfe00) === 0xfc00) return true;
  if ((g0 & 0xffc0) === 0xfe80) return true;
  if ((g0 & 0xffc0) === 0xfec0) return true;
  // Discard-only 100::/64.
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) return true;
  const headZero = g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0;
  // IPv4-mapped ::ffff:0:0/96 and IPv4-compatible ::/96 (excluding handled ::/::1).
  if (headZero && (g5 === 0xffff || g5 === 0)) return ipv4Private(ipv4FromGroups(groups));
  // Well-known NAT64 64:ff9b::/96 embeds the target IPv4 in the low 32 bits.
  if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    return ipv4Private(ipv4FromGroups(groups));
  }
  return false;
}

export function isPrivateAddress(address: string): boolean {
  const family = address.includes(':') ? 6 : 4;
  return family === 6 ? ipv6Private(address) : ipv4Private(address);
}

export type DnsLookupFn = (hostname: string, options: { all: true; verbatim: true }) => Promise<Array<{ address: string; family: number }>>;

/** Injectable DNS lookup (tests) — production path is the real resolver. */
export const defaultDnsLookup: DnsLookupFn = (host, opts) => dns.lookup(host, opts) as Promise<Array<{ address: string; family: number }>>;

export type AssertPublicUrlOptions = {
  /** Test seam only (local pinned-transport servers): permit nonstandard ports. Production never sets this. */
  allowNonstandardPort?: boolean;
  /** Test seam only: treat the injected resolver's answers as already validated (skip the private-range check) so a loopback test server can stand in for a public host. Production never sets this. */
  trustLookupResults?: boolean;
};

/** A URL plus every validated address for its host — the pinning unit guardedFetch connects to. */
export type ResolvedPublicUrl = {
  url: URL;
  addresses: Array<{ address: string; family: number }>;
};

/**
 * Validate a candidate fetch URL and resolve ALL of its addresses.
 * Fails closed when ANY answer is private (a host that sometimes answers
 * privately is never pinned). Only the scheme's default port is allowed
 * (443/https, 80/http; explicit default ports normalize away in URL).
 *
 * Back-compat: resolves to the URL itself with `.addresses` (and `.url`)
 * attached, so existing `url.hostname` callers keep working while
 * `const { url, addresses } = await assertPublicUrl(...)` also works.
 */
export async function assertPublicUrl(
  raw: string,
  lookupFn: DnsLookupFn = defaultDnsLookup,
  options: AssertPublicUrlOptions = {},
): Promise<URL> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('That reading link is not a valid URL.'); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Only public http(s) reading links are supported.');
  if (url.username || url.password) throw new Error('Links with embedded credentials are not supported.');
  if (!options.allowNonstandardPort) {
    const port = url.port ? Number(url.port) : (url.protocol === 'https:' ? 443 : 80);
    const allowedPort = url.protocol === 'https:' ? 443 : 80;
    if (port !== allowedPort) throw new Error('Only standard http(s) ports are supported.');
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || BLOCKED_HOSTS.has(host) || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost')) {
    throw new Error('That host is not available to the reader.');
  }
  // IP-literal hosts are checked directly and are never trusted via the
  // resolver seam: a redirect to http://127.0.0.1/... is private, full stop.
  const isLiteralHost = /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':');
  if (isLiteralHost && isPrivateAddress(host)) {
    throw new Error('That host resolves to a private network address.');
  }
  const addresses = await lookupFn(host, { all: true, verbatim: true }).catch(() => []);
  if (!addresses.length) throw new Error('The publisher host could not be resolved.');
  if (!options.trustLookupResults && addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new Error('That host resolves to a private network address.');
  }
  (url as URL & { addresses?: ResolvedPublicUrl['addresses']; url?: URL }).addresses = addresses;
  (url as URL & { addresses?: ResolvedPublicUrl['addresses']; url?: URL }).url = url;
  return url;
}

/** Explicit pinning form of assertPublicUrl: `{ url, addresses }` with no back-compat sugar. */
export async function resolvePublicUrl(
  raw: string,
  lookupFn: DnsLookupFn = defaultDnsLookup,
  options: AssertPublicUrlOptions = {},
): Promise<ResolvedPublicUrl> {
  const url = await assertPublicUrl(raw, lookupFn, options);
  const addresses = (url as URL & { addresses?: ResolvedPublicUrl['addresses'] }).addresses || [];
  return { url, addresses };
}

export type GuardedFetchOptions = {
  lookupFn?: DnsLookupFn;
  /** Test seam: when provided, requests go through this fetch (no real socket). Production code never injects one. */
  fetchImpl?: typeof fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
  /** Test seam forwarded to assertPublicUrl (pinned local servers). */
  allowNonstandardPort?: boolean;
  /** Test seam forwarded to assertPublicUrl (injected resolver = validated answers). */
  trustLookupResults?: boolean;
};

/**
 * SSRF-guarded fetch with connect-time DNS pinning.
 *
 * Each hop: validate + resolve via assertPublicUrl (ALL answers must be
 * public, standard port only), then connect DIRECTLY to one of those
 * validated IP literals — the hostname is never re-resolved, so a
 * DNS-rebinding answer cannot race the check. The original Host header
 * and (for TLS) SNI servername are preserved, and certificates verify
 * against the hostname with rejectUnauthorized at its default. Manual
 * redirects (<=4) are re-validated and re-pinned per hop; credential
 * headers are stripped on cross-origin hops. Timeouts are per-hop with
 * an overall deadline of timeoutMs * (MAX_REDIRECTS + 1) from the first
 * hop; caller byte caps (readBodyCapped) bound the streamed body.
 *
 * Transport note: node:http/https directly (stdlib, testable against a
 * local server, no new dependency). We request `Accept-Encoding:
 * identity` and still decode gzip/deflate/br if a server insists, so
 * decoded bytes are what the caller's byte cap sees. Residuals: direct
 * connections only (HTTP(S) proxies and HTTP/2 ALPN are not negotiated —
 * HTTP/1.1 only), which matches the previous fetch path in proxyless
 * deployments.
 */
const REDIRECT_SENSITIVE_HEADERS = new Set([
  'authorization', 'cookie', 'x-subscription-token', 'x-api-key', 'api-key',
  'x-auth-token', 'proxy-authorization',
]);

type PinnedResponse = { response: Response; destroy: () => void };

function pinnedAttempt(
  url: URL,
  address: { address: string; family: number },
  headers: Record<string, string>,
  deadlineAt: number,
  signal?: AbortSignal,
): Promise<{ res: http.IncomingMessage; req: http.ClientRequest }> {
  return new Promise((resolve, reject) => {
    const isHttps = url.protocol === 'https:';
    const port = url.port ? Number(url.port) : (isHttps ? 443 : 80);
    let settled = false;
    let onAbort: (() => void) | undefined;
    // The abort listener must live as long as the request: aborting mid-body
    // is exactly how a caller cancels an in-flight transfer. It is dropped
    // when the request closes (or after it fires, `once: true`).
    const cleanup = () => { if (onAbort && signal) signal.removeEventListener('abort', onAbort); };
    const fail = (error: Error) => { if (!settled) { settled = true; reject(error); } };
    const succeed = (value: { res: http.IncomingMessage; req: http.ClientRequest }) => { if (!settled) { settled = true; resolve(value); } };
    const remaining = deadlineAt - Date.now();
    if (remaining <= 0) { fail(new Error('The publisher took too long to respond.')); return; }
    const requestOptions: http.RequestOptions & { servername?: string } = {
      hostname: address.address,
      family: address.family,
      port,
      method: 'GET',
      path: `${url.pathname || '/'}${url.search}`,
      headers,
      timeout: remaining,
    };
    if (isHttps) {
      // SNI + certificate verification stay bound to the URL hostname even
      // though the socket connects to the validated IP literal.
      requestOptions.servername = url.hostname;
    }
    const req = isHttps ? https.request(requestOptions) : http.request(requestOptions);
    onAbort = () => {
      const error = new Error('The fetch was aborted.');
      (error as { name?: string }).name = 'AbortError';
      fail(error);
      req.destroy(error);
    };
    if (signal) {
      if (signal.aborted) { onAbort(); return; }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    req.setTimeout(remaining, () => {
      const error = new Error('The publisher took too long to respond.');
      fail(error);
      req.destroy(error);
    });
    // This listener must outlive the response: an abort mid-body calls
    // req.destroy(error), and Node emits 'error' on the ClientRequest even
    // after the response started. Removing it there turned a cancelled feed
    // fetch into an unhandled 'error' event that killed the whole worker.
    req.on('error', fail);
    req.on('close', cleanup);
    req.on('response', (res) => {
      res.on('error', fail);
      succeed({ res, req });
    });
    req.end();
  });
}

async function pinnedGet(
  url: URL,
  addresses: Array<{ address: string; family: number }>,
  headers: Record<string, string>,
  deadlineAt: number,
  signal?: AbortSignal,
): Promise<PinnedResponse> {
  if (!addresses.length) throw new Error('The publisher host could not be resolved.');
  let lastError: Error | null = null;
  // Try validated addresses in resolver order; every candidate here was
  // already proven public, so falling through on connect failure is safe.
  for (const address of addresses) {
    if (Date.now() > deadlineAt) throw new Error('The publisher took too long to respond.');
    try {
      const { res, req } = await pinnedAttempt(url, address, headers, deadlineAt, signal);
      const encoding = String(res.headers['content-encoding'] || 'identity').toLowerCase();
      let stream: Readable = res as unknown as Readable;
      let decompressing = false;
      if (encoding === 'gzip' || encoding === 'x-gzip') { stream = stream.pipe(createGunzip()); decompressing = true; }
      else if (encoding === 'deflate') { stream = stream.pipe(createInflate()); decompressing = true; }
      else if (encoding === 'br') { stream = stream.pipe(createBrotliDecompress()); decompressing = true; }
      else if (encoding !== 'identity' && encoding !== '') {
        res.destroy();
        throw new Error(`The publisher used an unsupported content encoding (${encoding.slice(0, 40)}).`);
      }
      const destroy = () => { try { res.destroy(); } catch { /* already gone */ } try { req.destroy(); } catch { /* already gone */ } };
      const responseHeaders = new Headers();
      for (const [name, value] of Object.entries(res.headers)) {
        if (value === undefined) continue;
        if (decompressing && (name === 'content-encoding' || name === 'content-length')) continue;
        responseHeaders.set(name, Array.isArray(value) ? value.join(', ') : String(value));
      }
      const noBody = res.statusCode === 204 || res.statusCode === 304;
      if (noBody) destroy();
      const response = new Response(noBody ? null : (Readable.toWeb(stream) as any), {
        status: res.statusCode || 502,
        statusText: res.statusMessage || '',
        headers: responseHeaders,
      });
      return { response, destroy };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if ((lastError as { name?: string }).name === 'AbortError') throw lastError;
      // Connect-level failure before any response: try the next validated address.
    }
  }
  throw lastError || new Error('The publisher host could not be reached.');
}

export async function guardedFetch(raw: string, options: GuardedFetchOptions = {}): Promise<{ response: Response; finalUrl: string }> {
  const lookupFn = options.lookupFn || defaultDnsLookup;
  const assertOptions: AssertPublicUrlOptions = {
    allowNonstandardPort: Boolean(options.allowNonstandardPort),
    trustLookupResults: Boolean(options.trustLookupResults),
  };
  const timeoutMs = options.timeoutMs || FETCH_TIMEOUT_MS;
  const startedAt = Date.now();
  const overallDeadline = startedAt + timeoutMs * (MAX_REDIRECTS + 1);
  let current = await assertPublicUrl(raw, lookupFn, assertOptions);
  const requestHeaders: Record<string, string> = {
    'user-agent': USER_AGENT,
    accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
    'accept-language': 'en',
    ...(options.headers || {}),
  };
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    let response: Response;
    let destroyBody: (() => void) | null = null;
    if (options.fetchImpl) {
      // Injected-fetch test seam: no socket is opened, so pinning is moot;
      // validation + redirect handling still apply exactly as production.
      const timeoutSignal = AbortSignal.timeout(timeoutMs);
      const signals = options.signal ? [timeoutSignal, options.signal] : [timeoutSignal];
      const combinedSignal = signals.length > 1 && typeof (AbortSignal as any).any === 'function'
        ? (AbortSignal as any).any(signals) : signals[signals.length - 1];
      response = await options.fetchImpl(current, {
        redirect: 'manual',
        signal: combinedSignal,
        headers: { ...requestHeaders },
      });
    } else {
      const addresses = (current as URL & { addresses?: ResolvedPublicUrl['addresses'] }).addresses || [];
      const hopDeadline = Math.min(Date.now() + timeoutMs, overallDeadline);
      const pinned = await pinnedGet(current, addresses, {
        ...requestHeaders,
        host: current.host,
        'accept-encoding': 'identity',
      }, hopDeadline, options.signal);
      response = pinned.response;
      destroyBody = pinned.destroy;
    }
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      void response.body?.cancel().catch(() => {});
      destroyBody?.();
      const location = response.headers.get('location');
      if (!location) throw new Error('The publisher returned an empty redirect.');
      const next = await assertPublicUrl(new URL(location, current).toString(), lookupFn, assertOptions);
      // Manual handling must strip credentials cross-origin so provider
      // tokens (GitHub/Brave) are never forwarded to a redirect target.
      if (next.origin !== current.origin) {
        for (const key of Object.keys(requestHeaders)) {
          if (REDIRECT_SENSITIVE_HEADERS.has(key.toLowerCase())) delete requestHeaders[key];
        }
      }
      current = next;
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
  const anyHost = String(process.env.READER_ALLOW_ANY_HOST || '').trim().toLowerCase();
  if (anyHost === '1' || anyHost === 'true') {
    // Item 4/N12: production refuses the open-proxy posture outright
    // (server.ts boot guard throws; here we fail closed as a backstop).
    const isProd = String(process.env.NODE_ENV || '').trim().toLowerCase() === 'production';
    if (!isProd) return true;
  }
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

/** URL-shape validation only (no host allowlist). Internal callers use this
 *  for URLs the server already owns (Craft feed rows vetted by the ingestion
 *  guard); arbitrary client input always goes through the allowlist. */
export function assertReaderUrl(rawUrl: string): URL {
  let url: URL;
  try { url = new URL(rawUrl); } catch { throw new Error('That reading link is not a valid URL.'); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Only public http(s) reading links are supported.');
  if (url.username || url.password) throw new Error('Links with embedded credentials are not supported.');
  return url;
}

export function assertReaderHostAllowed(rawUrl: string): URL {
  const url = assertReaderUrl(rawUrl);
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
      // Same pinned SSRF path as article fetches — robots.txt is still a fetch.
      const { response } = await guardedFetch(`${origin}/robots.txt`, { timeoutMs: 2_500 });
      text = response.ok ? (await readBodyCapped(response, 32_768)).toString('utf8') : null;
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

/**
 * Cheap DOM-free nesting probe for fetched HTML.
 *
 * Defuddle parses with linkedom → htmlparser2 → domutils, whose recursive
 * traversal overflows the stack (and goes quadratic) on pathologically nested
 * documents. There is no non-breaking domutils upgrade, so guard the entry
 * point instead: 256 levels is far beyond real article markup, and a page that
 * exceeds it falls back to the regex tier rather than burning the request.
 * Raw-text elements (script/style/textarea/title) are skipped so their code
 * can never masquerade as tags.
 */
const MAX_HTML_DEPTH = 256;
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAW_TEXT_TAGS = new Set(['script', 'style', 'textarea', 'title']);
export function htmlNestingDepth(html: string): number {
  let depth = 0;
  let max = 0;
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const [, closing, rawName, rest] = match;
    if (!rawName) continue; // comment or doctype
    const name = rawName.toLowerCase();
    if (closing) {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (RAW_TEXT_TAGS.has(name)) {
      // Jump past the raw-text body to the real closing tag.
      const end = html.toLowerCase().indexOf(`</${name}`, re.lastIndex);
      if (end >= 0) re.lastIndex = end;
      continue;
    }
    if (VOID_TAGS.has(name) || /\/\s*$/.test(rest)) continue;
    depth += 1;
    if (depth > max) max = depth;
  }
  return max;
}

// ------------------------------------------------------------- image proxy

const MAX_IMAGE_BYTES = 4_000_000;
const MAX_KNOWN_IMAGES = 5000;
/** Images seen inside allowlisted articles — the proxy serves only these (+ allowlisted hosts). */
const knownImages = new Map<string, number>();

/** Canonical URL key (item 8d): same normalization as server.ts
 *  readingStateKey — https scheme, www stripped, fragment dropped,
 *  trailing slash trimmed — so cache/state variants collapse to one key.
 *  Exported so server.ts readingStateKey can share the rule. */
export function canonicalReaderUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    url.protocol = 'https:';
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, '');
    url.hash = '';
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/$/, '');
    return url.toString();
  } catch {
    return rawUrl;
  }
}

export function readerCacheKey(url: string): string {
  return createHash('sha256').update(canonicalReaderUrl(url)).digest('hex');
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
 * SSRF-safe image fetch for the reading proxy. Serves images on allowlisted
 * hosts (the primary, restart-safe path) plus images registered at
 * extraction time in this process's in-memory registry — the registry is
 * best-effort only (lost on restart, not persisted; item 8d chosen scope),
 * so non-allowlisted-host images may 422 after a restart until the article
 * is re-read. Enforces image content-type and a 4 MB cap through the same
 * guarded redirect/DNS path as articles.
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
    // Parity with topic-job dispatch: the runtime authenticates callers via
    // x-eduswarm-runtime-secret when one is configured.
    const runtimeSecret = (process.env.AGENT_RUNTIME_SECRET || process.env.RUNTIME_SECRET || '').trim();
    const res = await fetch(`${runtimeUrl.replace(/\/$/, '')}/v1/reader/extract`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(runtimeSecret ? { 'x-eduswarm-runtime-secret': runtimeSecret } : {}) },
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

export async function readArticle(
  rawUrl: string,
  deps: ReaderDeps = {},
  opts: { allowAnyHost?: boolean } = {},
): Promise<ReaderArticle> {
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

  const requested = opts.allowAnyHost ? assertReaderUrl(rawUrl) : assertReaderHostAllowed(rawUrl);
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
    if (opts.allowAnyHost) assertReaderUrl(finalUrl);
    else assertReaderHostAllowed(finalUrl);
    await assertRobotsAllowed(finalParsed);
  }
  const buffer = await readBodyCapped(response, MAX_HTML_BYTES);
  const html = new TextDecoder('utf-8').decode(buffer);

  // Tier 1 — Defuddle. Tier 2 — the publisher's own RSS/Atom full text.
  // Tier 3 — regex converter. Tier 4 — Trafilatura (runtime), only when
  // everything above stayed thin.
  // Pathological nesting is rejected before the DOM parser (domutils
  // recursion): such pages fall through to the regex tier instead.
  let article = htmlNestingDepth(html) > MAX_HTML_DEPTH ? null : await defuddleArticle(html, finalUrl);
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

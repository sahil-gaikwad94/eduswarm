/**
 * Zero-cost feed ingestion worker.
 *
 * Sources live in the database (`craft_sources`) and are seeded/overridden
 * from config (see config.ts). This module only knows general source *kinds*
 * (RSS/Atom/JSON API shapes), never a closed list of publishers or topics.
 * Every fetched item is sanitized, deduplicated by canonical URL, scored, and
 * written to `feed_pool` with TTL expiry.
 */
import { randomUUID } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import type { CraftRepository } from './repository.js';
import { parseFeedSourceSpec, syncCraftRegistry } from './config.js';
import { makeCraftFetch, type CraftFetch } from './http.js';
import { matchSubject } from './taxonomy.js';
import {
  CRAFT_MAX_TEXT,
  FEED_TTL_DAYS,
  canonicalUrl,
  feedExpiry,
  sanitizeTagList,
  sanitizeText,
  sanitizeUrl,
  sha256,
  stripHtml,
  type CraftFeedSourceKind,
  type StoredCraftSource,
  type StoredFeedItem,
} from './schemas.js';

export type FeedCandidate = {
  externalId?: string;
  url?: string;
  title: string;
  summary?: string;
  content?: string;
  author?: string;
  tags?: string[];
  publishedAt?: string;
  language?: string;
  /** Engagement signal: HN points, GitHub stars, Lobsters score, reactions. */
  engagement?: number;
};

export type FeedWorkerOptions = {
  fetch?: CraftFetch;
  now?: () => string;
  log?: (event: Record<string, unknown>) => void;
  maxItemsPerSource?: number;
  syncRegistry?: boolean;
  hnStoryMinPoints?: number;
  hnShowMinPoints?: number;
  /** Bound page/HN fetches per source during cron excerpt extraction. */
  maxExcerptExtractionsPerSource?: number;
};

export type FeedWorkerStats = {
  claimed: boolean;
  sources: number;
  okSources: number;
  failedSources: number;
  fetched: number;
  inserted: number;
  updated: number;
  expiredRemoved: number;
  failures: Array<{ sourceId: string; error: string }>;
  durationMs: number;
};

// ------------------------------------------------------------------ helpers

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  textNodeName: '#text',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

function xmlNodeText(node: unknown): string {
  if (node === null || node === undefined) return '';
  if (typeof node === 'string') return node;
  if (typeof node === 'number' || typeof node === 'boolean') return String(node);
  if (Array.isArray(node)) return node.map(xmlNodeText).filter(Boolean).join(' ').trim();
  if (typeof node === 'object') {
    const record = node as Record<string, unknown>;
    if (record['#text'] !== undefined) return xmlNodeText(record['#text']);
    for (const key of ['_', 'text']) {
      if (record[key] !== undefined) return xmlNodeText(record[key]);
    }
    return '';
  }
  return '';
}

/** Case-insensitive direct field lookup on a parsed XML node. */
function field(node: Record<string, unknown>, ...names: string[]): unknown {
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  for (const [key, value] of Object.entries(node)) {
    if (wanted.has(key.toLowerCase())) return value;
  }
  return undefined;
}

function fieldText(node: Record<string, unknown>, ...names: string[]): string {
  const value = field(node, ...names);
  return Array.isArray(value) ? value.map(xmlNodeText).filter(Boolean).join(' ') : xmlNodeText(value);
}

function asArray(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function parseXml(xml: string): Record<string, any> | null {
  try {
    const out = xmlParser.parse(xml);
    return out && typeof out === 'object' ? out : null;
  } catch {
    return null;
  }
}

function atomLink(entry: Record<string, unknown>, baseUrl?: string): string {
  const links = asArray(field(entry, 'link'));
  let fallback = '';
  for (const raw of links) {
    if (typeof raw === 'string') {
      if (!fallback && raw.trim()) fallback = raw.trim();
      continue;
    }
    if (!raw || typeof raw !== 'object') continue;
    const link = raw as Record<string, unknown>;
    const href = String(link['@_href'] || link['#text'] || '').trim();
    if (!href) continue;
    const rel = String(link['@_rel'] || 'alternate').toLowerCase();
    if (rel === 'alternate') return href;
    if (!fallback) fallback = href;
  }
  if (fallback) return fallback;
  // Atom entries often use only the feed id as the canonical link.
  const id = fieldText(entry, 'id');
  if (/^https?:\/\//i.test(id)) return id;
  return baseUrl || '';
}

/** Extract RSS 2.0 / RDF / Atom entries from one XML document. */
export function parseSyndicationXml(xml: string, source?: { name?: string; url?: string }): FeedCandidate[] {
  const doc = parseXml(xml);
  if (!doc) return [];
  const rss = doc.rss || doc.RDF || doc.rdf;
  const channel = rss?.channel || rss;
  const items = asArray(channel?.item);
  const out: FeedCandidate[] = [];

  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const title = fieldText(item, 'title');
    if (!title) continue;
    const link = fieldText(item, 'link', 'guid');
    const description = fieldText(item, 'description', 'summary');
    const content = fieldText(item, 'encoded', 'content', 'contentEncoded') || description;
    const author = fieldText(item, 'creator', 'author', 'dc:creator');
    const pub = fieldText(item, 'pubDate', 'published', 'updated', 'date', 'lastBuildDate');
    const categories = asArray(field(item, 'category', 'subject'))
      .map((entry) => (typeof entry === 'object' && entry ? String((entry as any)['#text'] ?? (entry as any)['@_term'] ?? '') : xmlNodeText(entry)))
      .filter(Boolean);
    const guid = fieldText(item, 'guid');
    out.push({
      externalId: guid || undefined,
      url: link || undefined,
      title,
      summary: description,
      content,
      author: author || undefined,
      tags: categories,
      publishedAt: pub || undefined,
    });
  }

  const feed = doc.feed;
  const entries = asArray(feed?.entry);
  for (const raw of entries) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Record<string, unknown>;
    const title = fieldText(entry, 'title');
    if (!title) continue;
    const url = atomLink(entry, source?.url);
    const summary = fieldText(entry, 'summary');
    const content = fieldText(entry, 'content') || summary;
    const authorNode = field(entry, 'author');
    let author = '';
    if (Array.isArray(authorNode)) author = authorNode.map((a) => (a && typeof a === 'object' ? fieldText(a as Record<string, unknown>, 'name') : xmlNodeText(a))).filter(Boolean).join(', ');
    else if (authorNode && typeof authorNode === 'object') author = fieldText(authorNode as Record<string, unknown>, 'name');
    else author = xmlNodeText(authorNode);
    const published = fieldText(entry, 'published', 'updated');
    const categories = asArray(field(entry, 'category'))
      .map((entryCat) => (entryCat && typeof entryCat === 'object' ? String((entryCat as any)['@_term'] || (entryCat as any)['#text'] || '') : ''))
      .filter(Boolean);
    out.push({
      externalId: fieldText(entry, 'id') || undefined,
      url,
      title,
      summary,
      content,
      author: author || undefined,
      tags: categories,
      publishedAt: published || undefined,
    });
  }
  return out;
}

function parseJsonSafe(text: string): unknown {
  try { return JSON.parse(text); } catch { return null; }
}

export function parseHnAlgolia(json: unknown): FeedCandidate[] {
  const hits = Array.isArray((json as any)?.hits) ? (json as any).hits : [];
  const out: FeedCandidate[] = [];
  for (const raw of hits) {
    if (!raw || typeof raw !== 'object') continue;
    const hit = raw as Record<string, any>;
    if (hit.dead || hit.deleted) continue;
    const title = String(hit.title || hit.story_title || '').trim();
    if (!title) continue;
    const objectId = String(hit.objectID || hit.id || '');
    const url = String(hit.url || hit.story_url || (objectId ? `https://news.ycombinator.com/item?id=${objectId}` : '')).trim();
    const text = String(hit.story_text || hit.comment_text || '').trim();
    const tags = Array.isArray(hit._tags) ? hit._tags.map((t: unknown) => String(t)).filter((t: string) => !t.startsWith('story_') && !t.startsWith('author_')) : [];
    out.push({
      externalId: objectId || undefined,
      url,
      title,
      summary: text,
      content: text,
      author: hit.author ? String(hit.author) : undefined,
      tags,
      publishedAt: hit.created_at ? String(hit.created_at) : undefined,
      engagement: Number(hit.points) || 0,
    });
  }
  return out;
}

export function parseLobsters(json: unknown): FeedCandidate[] {
  const rows = Array.isArray(json) ? json : Array.isArray((json as any)?.stories) ? (json as any).stories : [];
  const out: FeedCandidate[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, any>;
    const title = String(row.title || '').trim();
    if (!title) continue;
    const shortId = String(row.short_id || row.id || '');
    const url = String(row.url || row.comments_url || (shortId ? `https://lobste.rs/s/${shortId}` : '')).trim();
    const body = String(row.story_text || row.description || '').trim();
    out.push({
      externalId: shortId || undefined,
      url,
      title,
      summary: body,
      content: body,
      author: row.submitter_user ? String(row.submitter_user) : undefined,
      tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
      publishedAt: row.created_at ? String(row.created_at) : undefined,
      engagement: (Number(row.score) || 0) + (Number(row.comment_count) || 0) * 2,
    });
  }
  return out;
}

export function parseGithubRepos(json: unknown): FeedCandidate[] {
  const items = Array.isArray((json as any)?.items) ? (json as any).items : Array.isArray(json) ? json : [];
  const out: FeedCandidate[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const repo = raw as Record<string, any>;
    const fullName = String(repo.full_name || repo.name || '').trim();
    if (!fullName) continue;
    const url = String(repo.html_url || `https://github.com/${fullName}`).trim();
    const topics = Array.isArray(repo.topics) ? repo.topics.map(String) : [];
    const description = String(repo.description || '').trim();
    const language = repo.language ? String(repo.language) : '';
    const meta = [
      description,
      language ? `Language: ${language}.` : '',
      `Stars: ${Number(repo.stargazers_count) || 0}.`,
      topics.length ? `Topics: ${topics.join(', ')}.` : '',
    ].filter(Boolean).join(' ');
    out.push({
      externalId: String(repo.id || fullName),
      url,
      title: fullName,
      summary: description || meta,
      content: meta,
      author: repo.owner?.login ? String(repo.owner.login) : undefined,
      tags: [...topics, language].filter(Boolean),
      publishedAt: repo.pushed_at || repo.updated_at || repo.created_at ? String(repo.pushed_at || repo.updated_at || repo.created_at) : undefined,
      language: language || undefined,
      engagement: Number(repo.stargazers_count) || 0,
    });
  }
  return out;
}

export function parseDevto(json: unknown): FeedCandidate[] {
  const rows = Array.isArray(json) ? json : Array.isArray((json as any)?.articles) ? (json as any).articles : [];
  const out: FeedCandidate[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, any>;
    const title = String(row.title || '').trim();
    if (!title) continue;
    const body = String(row.body_markdown || row.description || '').trim();
    const tagList = Array.isArray(row.tag_list)
      ? row.tag_list.map(String)
      : Array.isArray(row.tags)
        ? row.tags.map(String)
        : String(row.tag_list || '').split(',').filter(Boolean);
    out.push({
      externalId: row.id !== undefined ? String(row.id) : undefined,
      url: String(row.url || row.canonical_url || '').trim(),
      title,
      summary: String(row.description || body).trim(),
      content: body,
      author: row.user?.name ? String(row.user.name) : undefined,
      tags: tagList,
      publishedAt: row.published_at || row.published_timestamp ? String(row.published_at || row.published_timestamp) : undefined,
      engagement: (Number(row.positive_reactions_count) || 0) + (Number(row.comments_count) || 0),
    });
  }
  return out;
}

export function parseHfPapers(json: unknown): FeedCandidate[] {
  const rows = Array.isArray(json)
    ? json
    : Array.isArray((json as any)?.papers)
      ? (json as any).papers
      : Array.isArray((json as any)?.dailyPapers)
        ? (json as any).dailyPapers
        : [];
  const out: FeedCandidate[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, any>;
    const paper = (row.paper && typeof row.paper === 'object' ? row.paper : row) as Record<string, any>;
    const title = String(paper.title || row.title || '').trim();
    if (!title) continue;
    const id = String(paper.id || row.paperId || row.id || '').trim();
    const url = /^https?:\/\//i.test(id)
      ? id
      : id
        ? `https://huggingface.co/papers/${id}`
        : String(row.url || '').trim();
    const authors = asArray(paper.authors)
      .map((author) => (typeof author === 'string' ? author : String((author as any)?.name || '')))
      .filter(Boolean);
    const summary = String(paper.summary || paper.abstract || row.summary || '').trim();
    out.push({
      externalId: id || undefined,
      url,
      title,
      summary,
      content: summary,
      author: authors.slice(0, 6).join(', ') || undefined,
      tags: ['hf-papers', ...(Array.isArray(paper.categories) ? paper.categories.map(String) : [])],
      publishedAt: paper.publishedAt || row.publishedAt || row.date ? String(paper.publishedAt || row.publishedAt || row.date) : undefined,
      engagement: Number(paper.upvoteCount ?? paper.upvotes ?? row.upvotes) || 0,
    });
  }
  return out;
}

export function parseGenericJson(json: unknown): FeedCandidate[] {
  const rows = Array.isArray(json)
    ? json
    : Array.isArray((json as any)?.items)
      ? (json as any).items
      : Array.isArray((json as any)?.data)
        ? (json as any).data
        : Array.isArray((json as any)?.entries)
          ? (json as any).entries
          : [];
  const out: FeedCandidate[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, any>;
    const title = String(row.title || row.name || '').trim();
    const url = String(row.url || row.link || row.html_url || row.permalink || '').trim();
    if (!title || !url) continue;
    const body = String(row.content || row.description || row.summary || row.text || row.body || '').trim();
    out.push({
      externalId: row.id !== undefined ? String(row.id) : undefined,
      url,
      title,
      summary: String(row.description || row.summary || body).trim(),
      content: body,
      author: row.author && typeof row.author === 'object' ? String(row.author.name || '') : row.author ? String(row.author) : undefined,
      tags: Array.isArray(row.tags) ? row.tags.map((t: unknown) => (typeof t === 'string' ? t : String((t as any)?.name || t))) : [],
      publishedAt: row.publishedAt || row.published_at || row.date || row.created_at ? String(row.publishedAt || row.published_at || row.date || row.created_at) : undefined,
      engagement: Number(row.points ?? row.score ?? row.stars ?? row.upvotes) || 0,
    });
  }
  return out;
}


// ------------------------------------------------------ excerpt extraction

const EXCERPT_MIN_TRIGGER = 40;
const EXCERPT_MIN_BOUNDARY = 240;
const EXCERPT_MAX_CHARS = 360;
const EXCERPT_FETCH_TIMEOUT_MS = 8_000;
const EXCERPT_META_MAX_BYTES = 32_768;
const EXCERPT_HTML_MAX_BYTES = 512_000;
const NON_HTML_EXTENSION = /\.(?:pdf|zip|png|jpe?g|gif|webp|svg|ico|bmp|avif|mp3|mp4|m4a|webm|mov|wav|ogg|flac|gz|tgz|bz2|xz|tar|rar|7z|exe|dmg|iso|apk|woff2?|ttf|otf|eot|docx?|xlsx?|pptx?|csv)(?:$|\?)/i;

/** Strip newsletter/footer boilerplate and normalize punctuation spacing. */
export function cleanExcerpt(raw: unknown): string {
  let text = stripHtml(String(raw ?? ''), 2);
  if (!text) return '';
  // "The post X appeared first on Y." is feed-footer noise, not an excerpt.
  text = text.replace(/^The post .+? appeared first on .+?(?:\.|\s*$)/i, '').trim();
  text = text
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s*,\s*,+/g, ',')
    .replace(/([.!?]){2,}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  // "By: Name , Name" style lists clean up to "By: Name, Name".
  text = text.replace(/\bBy:\s*/g, 'By: ');
  if (text.length <= EXCERPT_MAX_CHARS) return text;
  const min = Math.min(EXCERPT_MIN_BOUNDARY, EXCERPT_MAX_CHARS - 20);
  const window = text.slice(0, EXCERPT_MAX_CHARS + 1);
  let cut = -1;
  // Prefer the last complete sentence inside the 240..360 window.
  for (let i = window.length - 1; i >= min; i -= 1) {
    const ch = window[i];
    if ((ch === '.' || ch === '!' || ch === '?') && (i + 1 === window.length || /\s/.test(window[i + 1]))) {
      cut = i + 1;
      break;
    }
  }
  // Otherwise clamp at the last word boundary without cutting a word in half.
  if (cut < 0) {
    for (let i = EXCERPT_MAX_CHARS; i >= min; i -= 1) {
      if (/\s/.test(window[i])) { cut = i; break; }
    }
  }
  if (cut < 0) cut = EXCERPT_MAX_CHARS;
  return window.slice(0, cut).trim();
}

/** 220 wpm, never zero for a stored item. */
export function readingMinutesFor(text: string): number {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function isExtractableHtmlUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    return !NON_HTML_EXTENSION.test(`${url.pathname}${url.search}`);
  } catch {
    return false;
  }
}

function parseMetaTagAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(tag))) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return attrs;
}

/** Extract <meta name="description"> / og:description from a partial or full page. */
export function extractMetaDescription(html: string): string {
  const source = String(html || '');
  let og = '';
  const metaRe = /<meta\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRe.exec(source))) {
    const attrs = parseMetaTagAttributes(match[0]);
    const key = (attrs.name || attrs.property || '').trim().toLowerCase();
    const content = attrs.content || attrs.value || '';
    if (!content) continue;
    if (key === 'description') return cleanExcerpt(content);
    if ((key === 'og:description' || key === 'twitter:description') && !og) og = cleanExcerpt(content);
  }
  return og;
}

function looksLikeHtml(text: string): boolean {
  return /<(?:!doctype\s+html|html|head|body|article|main|p|div|meta)\b/i.test(String(text || ''));
}

function collectHnText(node: unknown, depth = 0): string {
  if (!node || typeof node !== 'object' || depth > 3) return '';
  const item = node as Record<string, unknown>;
  const own = [item.text, item.story_text, item.comment_text]
    .map((value) => stripHtml(String(value ?? ''), 2))
    .filter(Boolean)
    .join(' ');
  if (own.length >= EXCERPT_MIN_TRIGGER) return own;
  const children = Array.isArray(item.children) ? item.children : [];
  const childText = children.map((child) => collectHnText(child, depth + 1)).filter(Boolean).join(' ');
  return `${own} ${childText}`.trim();
}

async function fetchHnItemExcerpt(externalId: string, fetchFn: CraftFetch): Promise<string> {
  if (!externalId) return '';
  const response = await fetchFn(`https://hn.algolia.com/api/v1/items/${encodeURIComponent(externalId)}`, {
    headers: { accept: 'application/json' },
    timeoutMs: EXCERPT_FETCH_TIMEOUT_MS,
    maxBytes: 128_000,
  });
  if (response.status < 200 || response.status >= 300) return '';
  const json = parseJsonSafe(response.text) as any;
  if (!json) return '';
  const text = collectHnText(json);
  return text ? cleanExcerpt(text) : '';
}

async function defuddleExcerpt(html: string, url: string): Promise<string> {
  try {
    // Dynamic imports: the API compiles to CJS while defuddle/node is ESM.
    // useAsync: false keeps extraction pure (no third-party SPA fallback calls).
    const { parseHTML } = await import('linkedom');
    const { Defuddle } = await import('defuddle/node');
    const { document } = parseHTML(String(html).slice(0, EXCERPT_HTML_MAX_BYTES));
    const extracted = await Defuddle(document as any, url, { markdown: false, useAsync: false });
    const contentText = stripHtml(String(extracted?.content || ''), 2);
    const descriptionText = stripHtml(String(extracted?.description || ''), 2);
    return cleanExcerpt(contentText || descriptionText);
  } catch {
    return '';
  }
}

/**
 * Cron-side excerpt extraction for a feed candidate. Runs only when the feed
 * summary/content is empty or under 40 chars. Network failures are swallowed
 * so one slow publisher can never fail a feed run.
 */
export async function extractCandidateExcerpt(
  candidate: Pick<FeedCandidate, 'summary' | 'content' | 'url' | 'externalId'>,
  source: Pick<StoredCraftSource, 'kind'>,
  fetchFn: CraftFetch,
): Promise<string> {
  // 1. content:encoded / content from the feed itself (after cleaning, so
  //    boilerplate-only bodies fall through to the next tier).
  const feedSummary = cleanExcerpt(candidate.summary || '');
  const feedContent = cleanExcerpt(candidate.content || '');
  if (feedContent.length >= EXCERPT_MIN_TRIGGER) return feedContent;
  if (feedSummary.length >= EXCERPT_MIN_TRIGGER) return feedSummary;
  let best = feedSummary || feedContent;

  // 2. HN Algolia item metadata.
  if (source.kind === 'hn' && candidate.externalId) {
    try {
      const hnText = await fetchHnItemExcerpt(candidate.externalId, fetchFn);
      if (hnText && hnText.length > best.length) best = hnText;
      if (best.length >= EXCERPT_MIN_TRIGGER) return best;
    } catch { /* continue down the chain */ }
  }

  const url = String(candidate.url || '').trim();
  if (!url || !isExtractableHtmlUrl(url)) return best;

  // 3. First 32 KB of the page for <meta name="description"> / og:description.
  let html = '';
  try {
    const response = await fetchFn(url, {
      headers: { accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' },
      timeoutMs: EXCERPT_FETCH_TIMEOUT_MS,
      maxBytes: EXCERPT_META_MAX_BYTES,
    });
    if (response.status >= 200 && response.status < 300) {
      html = response.text || '';
      const meta = extractMetaDescription(html);
      if (meta && meta.length > best.length) best = meta;
      if (best.length >= EXCERPT_MIN_TRIGGER) return cleanExcerpt(best);
    }
  } catch { /* try defuddle only if we already have HTML; else return best */ }

  // 4. linkedom + defuddle for HTML pages (skip binary/non-HTML URLs above).
  if (!html) return best;
  if (!looksLikeHtml(html)) return best;
  let fullHtml = html;
  // A response at/near the 32 KB cap may be truncated mid-article; fetch a
  // larger capped slice for parsing. Short pages are already complete.
  if (html.length >= EXCERPT_META_MAX_BYTES - 2_000) {
    try {
      const response = await fetchFn(url, {
        headers: { accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' },
        timeoutMs: EXCERPT_FETCH_TIMEOUT_MS,
        maxBytes: EXCERPT_HTML_MAX_BYTES,
      });
      if (response.status >= 200 && response.status < 300 && response.text) fullHtml = response.text;
    } catch { /* parse the 32 KB slice we already have */ }
  }
  const extracted = await defuddleExcerpt(fullHtml, url);
  if (extracted && extracted.length > best.length) best = extracted;
  return cleanExcerpt(best);
}

// --------------------------------------------------------- normalization

function normalizeIso(raw: unknown, fallbackIso: string, nowMs: number): string {
  let ms = NaN;
  if (typeof raw === 'number' && Number.isFinite(raw)) ms = raw > 1e12 ? raw : raw * 1000;
  else if (typeof raw === 'string' && raw.trim()) {
    const parsed = Date.parse(raw.trim());
    if (Number.isFinite(parsed)) ms = parsed;
  }
  if (!Number.isFinite(ms)) return fallbackIso;
  // A wildly future timestamp is clock skew; clamp to "just now" so it does
  // not pin an item to the top of the feed forever.
  if (ms > nowMs + 86_400_000) ms = nowMs;
  return new Date(ms).toISOString();
}

function extractInsights(text: string, max = 4): string[] {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length >= 30 && s.length <= 260);
  const out: string[] = [];
  for (const sentence of sentences) {
    if (!out.includes(sentence)) out.push(sentence);
    if (out.length >= max) break;
  }
  if (!out.length && clean.length >= 20) out.push(clean.slice(0, 220));
  return out;
}

function domainOf(url: string): string {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; }
}

function engagementFactor(value = 0): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  return 1 + Math.min(0.45, Math.log10(1 + value) * 0.1);
}

function recencyFactor(publishedAt: string, nowMs: number): number {
  const ageHours = Math.max(0, (nowMs - Date.parse(publishedAt)) / 3_600_000);
  if (ageHours <= 24) return 1.2;
  if (ageHours <= 72) return 1.08;
  if (ageHours <= 24 * 14) return 1;
  return 0.88;
}

export function sourceRequiresHnThreshold(source: Pick<StoredCraftSource, 'id' | 'name' | 'url' | 'tags'>): number | null {
  if (source.tags.includes('show')) return 80;
  if (/show[_\s-]?hn/i.test(`${source.id} ${source.name} ${source.url}`)) return 80;
  return null;
}

export function buildFeedItem(candidate: FeedCandidate, source: StoredCraftSource, opts: { nowIso: string; nowMs: number }): StoredFeedItem | null {
  const rawUrl = candidate.url ? sanitizeUrl(candidate.url, { maxLength: 2000 }) : null;
  if (!rawUrl) return null;
  const title = sanitizeText(candidate.title, 400);
  if (!title) return null;
  const canonical = canonicalUrl(rawUrl);
  const dedupeKey = sha256(canonical || `${source.id}:${candidate.externalId || title}`);
  const canonicalSafe = sanitizeUrl(canonical, { maxLength: 2000 }) || rawUrl;
  const content = stripHtml(String(candidate.content || candidate.summary || ''), 2).slice(0, CRAFT_MAX_TEXT);
  const cleanSummary = cleanExcerpt(candidate.summary || '');
  const cleanContent = cleanExcerpt(candidate.content || '');
  const summary = cleanSummary.length >= EXCERPT_MIN_TRIGGER
    ? cleanSummary
    : (cleanContent.length >= EXCERPT_MIN_TRIGGER ? cleanContent : (cleanSummary || cleanContent));
  const insights = extractInsights(`${summary} ${content}`, 4);
  if (!insights.length && summary) insights.push(summary.slice(0, 220));
  const publishedAt = normalizeIso(candidate.publishedAt, opts.nowIso, opts.nowMs);
  const tags = sanitizeTagList([
    ...source.tags,
    ...(candidate.tags || []),
    domainOf(rawUrl).split('.').slice(0, 1),
  ]);
  const weight = Number.isFinite(Number(source.weight)) ? Number(source.weight) : 1;
  const score = Math.round(weight * recencyFactor(publishedAt, opts.nowMs) * engagementFactor(candidate.engagement) * 10_000) / 10_000;
  const author = candidate.author ? sanitizeText(candidate.author, 120) || undefined : undefined;
  const language = candidate.language ? sanitizeText(candidate.language, 24).toLowerCase() || undefined : undefined;
  const matchedSubject = matchSubject({ title, tags, summary });
  const readingMinutes = readingMinutesFor(content.length >= summary.length ? content : summary);
  return {
    id: `feed_${dedupeKey.slice(0, 32)}`,
    dedupeKey,
    canonicalUrl: canonicalSafe,
    url: rawUrl,
    title,
    sourceId: source.id,
    sourceName: sanitizeText(source.name, 120),
    sourceKind: source.kind,
    author,
    summary,
    insights,
    content,
    tags,
    domain: domainOf(rawUrl),
    publishedAt,
    fetchedAt: opts.nowIso,
    score,
    language,
    matchedSubject,
    readingMinutes,
    createdAt: opts.nowIso,
    updatedAt: opts.nowIso,
    expiresAt: feedExpiry(opts.nowIso, FEED_TTL_DAYS),
  };
}

// --------------------------------------------------------------- parsers

export function parseSourcePayload(
  source: Pick<StoredCraftSource, 'id' | 'name' | 'kind' | 'url' | 'tags'>,
  text: string,
  opts: { nowIso: string; hnStoryMinPoints?: number; hnShowMinPoints?: number } = { nowIso: new Date().toISOString() },
): FeedCandidate[] {
  const kind = source.kind as CraftFeedSourceKind;
  if (kind === 'hn') {
    const candidates = parseHnAlgolia(parseJsonSafe(text));
    const show = /show[_\s-]?hn/i.test(`${source.id} ${source.name} ${source.url}`) || source.tags.includes('show');
    const threshold = show ? (opts.hnShowMinPoints ?? 80) : (opts.hnStoryMinPoints ?? 150);
    return candidates.filter((candidate) => (candidate.engagement ?? 0) >= threshold);
  }
  if (kind === 'lobsters') return parseLobsters(parseJsonSafe(text));
  if (kind === 'github') return parseGithubRepos(parseJsonSafe(text));
  if (kind === 'devto') return parseDevto(parseJsonSafe(text));
  if (kind === 'hf') return parseHfPapers(parseJsonSafe(text));
  if (kind === 'arxiv' || kind === 'rss' || kind === 'atom') {
    const trimmed = text.trimStart();
    if (kind === 'arxiv' || trimmed.startsWith('<')) return parseSyndicationXml(text, source);
    return parseGenericJson(parseJsonSafe(text));
  }
  // custom: auto-detect JSON vs XML
  const trimmed = text.trimStart();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const json = parseJsonSafe(text);
    const generic = parseGenericJson(json);
    if (generic.length) return generic;
    if (text.includes('"hits"')) return parseHnAlgolia(json);
    return [];
  }
  return parseSyndicationXml(text, source);
}

function resolveSourceUrl(source: Pick<StoredCraftSource, 'url'>, nowIso: string): string {
  if (!source.url.includes('{since}')) return source.url;
  const since = new Date(Date.parse(nowIso) - 7 * 86_400_000).toISOString().slice(0, 10);
  return source.url.replace(/\{since\}/g, encodeURIComponent(since));
}

// ------------------------------------------------------------------ worker

export async function runFeedIngestion(repo: CraftRepository, options: FeedWorkerOptions = {}): Promise<FeedWorkerStats> {
  const nowFn = options.now || (() => new Date().toISOString());
  const nowIso = nowFn();
  const nowMs = Date.parse(nowIso);
  const fetchFn = options.fetch || makeCraftFetch();
  const log = options.log || ((event: Record<string, unknown>) => console.error(JSON.stringify({ craft: true, worker: 'feeds', ...event })));
  const startedAt = Date.now();
  const holder = `feeds:${process.pid}:${randomUUID()}`;
  const leaseUntil = new Date(nowMs + 15 * 60_000).toISOString();
  const stats: FeedWorkerStats = {
    claimed: false, sources: 0, okSources: 0, failedSources: 0,
    fetched: 0, inserted: 0, updated: 0, expiredRemoved: 0, failures: [], durationMs: 0,
  };

  const run = await repo.claimCraftRun('feeds', holder, leaseUntil, nowIso);
  if (!run) {
    stats.durationMs = Date.now() - startedAt;
    log({ event: 'run_locked', kind: 'feeds', holder });
    return stats;
  }
  stats.claimed = true;

  try {
    let sources: StoredCraftSource[];
    if (options.syncRegistry === false) {
      sources = await repo.listCraftSources();
    } else {
      const registry = await syncCraftRegistry(repo, nowIso);
      sources = registry.sources;
    }
    // Also accept ad-hoc env sources if the caller skipped registry sync.
    const enabled = sources.filter((source) => source.enabled !== false);
    stats.sources = enabled.length;
    const maxItems = Math.max(1, Math.min(options.maxItemsPerSource ?? 60, 200));

    for (const source of enabled) {
      try {
        const fetchUrl = resolveSourceUrl(source, nowIso);
        const response = await fetchFn(fetchUrl, { headers: { accept: 'application/atom+xml,application/rss+xml,application/json,application/xml,text/xml;q=0.9,*/*;q=0.5' } });
        if (response.status < 200 || response.status >= 300) {
          throw new Error(`HTTP ${response.status}`);
        }
        const candidates = parseSourcePayload(source, response.text, {
          nowIso,
          hnStoryMinPoints: options.hnStoryMinPoints,
          hnShowMinPoints: options.hnShowMinPoints,
        }).slice(0, maxItems);
        let sourceInserted = 0;
        let sourceUpdated = 0;
        const maxExtractions = Math.max(0, Math.min(options.maxExcerptExtractionsPerSource ?? 12, maxItems));
        let extractions = 0;
        for (const rawCandidate of candidates) {
          stats.fetched += 1;
          let candidate = rawCandidate;
          const summaryLength = stripHtml(String(candidate.summary || ''), 2).length;
          const contentLength = stripHtml(String(candidate.content || ''), 2).length;
          if (summaryLength < EXCERPT_MIN_TRIGGER && contentLength < EXCERPT_MIN_TRIGGER && extractions < maxExtractions) {
            extractions += 1;
            try {
              const excerpt = await extractCandidateExcerpt(candidate, source, fetchFn);
              if (excerpt) candidate = { ...candidate, summary: excerpt };
            } catch { /* extraction failure never drops the feed item */ }
          }
          const item = buildFeedItem(candidate, source, { nowIso, nowMs });
          if (!item) continue;
          const result = await repo.upsertFeedItem(item);
          if (result.created) { stats.inserted += 1; sourceInserted += 1; }
          else { stats.updated += 1; sourceUpdated += 1; }
        }
        stats.okSources += 1;
        log({ event: 'source_ok', sourceId: source.id, kind: source.kind, fetched: candidates.length, inserted: sourceInserted, updated: sourceUpdated });
      } catch (error) {
        const detail = String((error as Error)?.message || error).slice(0, 240);
        stats.failedSources += 1;
        stats.failures.push({ sourceId: source.id, error: detail });
        log({ event: 'source_failed', sourceId: source.id, kind: source.kind, error: detail });
      }
    }

    const cutoff = new Date(nowMs - 30 * 86_400_000).toISOString();
    stats.expiredRemoved = await repo.deleteFeedBefore(cutoff).catch(() => 0);
    stats.durationMs = Date.now() - startedAt;
    const status = stats.sources > 0 && stats.okSources === 0 ? 'failed' : 'completed';
    await repo.finishCraftRun('feeds', holder, {
      status,
      finishedAt: nowFn(),
      stats: { ...stats, failures: stats.failures.slice(0, 20) },
      error: stats.failures.length ? `${stats.failedSources} source(s) failed` : null,
    });
    log({ event: 'run_finished', status, ...stats, failures: stats.failures.slice(0, 8) });
    return stats;
  } catch (error) {
    const detail = String((error as Error)?.message || error).slice(0, 300);
    stats.durationMs = Date.now() - startedAt;
    await repo.finishCraftRun('feeds', holder, { status: 'failed', finishedAt: nowFn(), stats, error: detail }).catch(() => null);
    log({ event: 'run_failed', error: detail });
    throw error;
  }
}

export { parseFeedSourceSpec };

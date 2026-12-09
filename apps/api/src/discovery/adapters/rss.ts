/**
 * RSS/Atom adapter. Defensive regex extraction only (no XML parser, so no
 * XXE surface): CDATA unwrap, entity decode, HTML stripping, hard caps.
 */
import { stripCdata } from '../../reader.js';
import type { AdapterContext, AdapterResult, CandidateInput, DiscoveryAdapter } from '../schemas.js';
import { sanitizeText } from '../schemas.js';
import { inferTopicsModules, type RssSourceDef } from '../sources.js';

export const MAX_FEED_ITEMS = 50;
export const MAX_TITLE_CHARS = 240;
export const MAX_DESC_CHARS = 500;

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', middot: '·',
};

export function decodeEntities(input: string): string {
  return String(input)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => { try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ''; } })
    .replace(/&#(\d+);/g, (_, num) => { try { return String.fromCodePoint(Number(num)); } catch { return ''; } })
    .replace(/&([a-z][a-z0-9]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
}

export function stripHtmlToText(html: string, maxLength: number): string {
  const text = decodeEntities(stripCdata(String(html || '')))
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  return sanitizeText(text, maxLength);
}

function xmlField(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  if (!match) return '';
  return match[1];
}

function fieldText(xml: string, tag: string): string {
  return stripHtmlToText(xmlField(xml, tag), 4000);
}

function atomLink(block: string): string {
  const alternate = block.match(/<link\b[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i)?.[1]
    || block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["'][^>]*\/?>/i)?.[1];
  if (alternate) return decodeEntities(alternate).trim();
  const anyHref = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i)?.[1];
  return anyHref ? decodeEntities(anyHref).trim() : '';
}

function blockLink(block: string): string {
  const atom = atomLink(block);
  if (atom) return atom;
  return fieldText(block, 'link');
}

function blockDate(block: string): string | undefined {
  const raw = fieldText(block, 'pubDate') || fieldText(block, 'published') || fieldText(block, 'updated') || fieldText(block, 'dc:date');
  if (!raw) return undefined;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function blockAuthor(block: string): string | undefined {
  const creator = fieldText(block, 'dc:creator') || fieldText(block, 'creator') || fieldText(block, 'author');
  if (creator) return creator.slice(0, 160);
  const name = block.match(/<author[^>]*>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/i)?.[1];
  return name ? stripHtmlToText(name, 160) : undefined;
}

function blockThumbnail(block: string): string | undefined {
  const media = block.match(/<media:thumbnail\b[^>]*url=["']([^"']+)["']/i)?.[1]
    || block.match(/<media:content\b[^>]*url=["']([^"']+)["'][^>]*\/?>/i)?.[1];
  return media ? decodeEntities(media) : undefined;
}

export type FeedSourceHint = Pick<RssSourceDef, 'publisher' | 'goal' | 'topics' | 'modules' | 'trustTier'>;

export function parseFeed(xml: string, source: FeedSourceHint): CandidateInput[] {
  const body = String(xml || '').slice(0, 2_500_000);
  const blocks = [
    ...body.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi),
    ...body.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi),
  ].map((m) => m[1]).slice(0, MAX_FEED_ITEMS);

  const out: CandidateInput[] = [];
  for (const block of blocks) {
    const link = blockLink(block);
    const title = fieldText(block, 'title').slice(0, MAX_TITLE_CHARS);
    if (!link || title.length < 3) continue;
    const descRaw = xmlField(block, 'content:encoded') || xmlField(block, 'summary') || xmlField(block, 'description') || xmlField(block, 'content');
    const description = stripHtmlToText(descRaw, MAX_DESC_CHARS);
    const date = blockDate(block);
    const guid = fieldText(block, 'guid') || fieldText(block, 'id') || link;
    const inferred = inferTopicsModules(`${title} ${description}`, source.goal);
    const topics = [...new Set([...(source.topics || []), ...inferred.topics])];
    const modules = inferred.modules.length ? inferred.modules : [...(source.modules || [])];
    out.push({
      provider: 'rss',
      providerItemId: guid.slice(0, 300),
      canonicalUrl: link,
      title,
      publisher: source.publisher,
      author: blockAuthor(block),
      description,
      contentType: 'article',
      publishedAt: date,
      updatedAt: date,
      trustTier: source.trustTier,
      topics,
      modules,
      goal: source.goal,
      goals: source.goal ? [source.goal] : [],
      availability: 'verified', // metadata-listed only; destination unchecked
      thumbnailUrl: blockThumbnail(block),
    });
  }
  return out;
}

export function createRssAdapter(sources: RssSourceDef[]): DiscoveryAdapter {
  return {
    provider: 'rss',
    async fetch(ctx: AdapterContext): Promise<AdapterResult> {
      const candidates: CandidateInput[] = [];
      let anyOk = false;
      let failures = 0;
      const skip = new Set((ctx.skipSourceIds ? [...ctx.skipSourceIds] : []).map(String));
      let invalidPayload = false;
      for (const source of sources) {
        if (skip.has(source.id)) { anyOk = true; continue; }
        if (ctx.maxCallsLeft() <= 0) break;
        const deadline = (ctx as any).deadlineAt ?? ctx.deadlineMs;
        if (deadline && Date.now() > deadline) break;
        try {
          const cached = ctx.etagCache.get(source.url);
          const headers: Record<string, string> = {};
          if (cached?.etag) headers['if-none-match'] = cached.etag;
          if (cached?.lastModified) headers['if-modified-since'] = cached.lastModified;
          const res = await ctx.fetchText(source.url, { headers });
          if (res.status === 304) { anyOk = true; continue; }
          if (res.status >= 400) { failures += 1; continue; }
          if (res.etag || res.lastModified) ctx.etagCache.set(source.url, { etag: res.etag, lastModified: res.lastModified });
          // Malformed-200 (HTML error page etc.): no feed markers -> fail this source honestly.
          if (!/<(rss|feed|entry|item)[\s>]/i.test(res.text)) { failures += 1; invalidPayload = true; continue; }
          candidates.push(...parseFeed(res.text, source));
          anyOk = true;
        } catch {
          failures += 1; // per-feed failure never breaks the edition
        }
      }
      if (!anyOk && failures > 0) return { provider: 'rss', status: 'failed', candidates: [], error: invalidPayload ? 'empty_or_invalid_payload' : 'all feeds failed' };
      return { provider: 'rss', status: anyOk ? 'ok' : 'failed', candidates: candidates.slice(0, 120) };
    },
  };
}

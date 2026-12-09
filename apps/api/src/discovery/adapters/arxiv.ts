/**
 * arXiv API adapter (export.arxiv.org Atom). providerItemId keeps the
 * version suffix; canonicalUrl drops it (abs page without version).
 * Abstracts are metadata, not full papers. DOI is extracted from
 * arxiv:doi when present.
 */
import type { AdapterContext, AdapterResult, CandidateInput, DiscoveryAdapter } from '../schemas.js';
import { sanitizeText } from '../schemas.js';
import { ARXIV_CATEGORIES, inferTopicsModules } from '../sources.js';
import { decodeEntities, stripHtmlToText } from './rss.js';

function entryField(entry: string, tag: string): string {
  const m = entry.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  return m ? stripHtmlToText(m[1], 4000) : '';
}

export function parseArxivFeed(xml: string, goal?: string): CandidateInput[] {
  const body = String(xml || '').slice(0, 2_500_000);
  const entries = [...body.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)].map((m) => m[1]).slice(0, 30);
  const out: CandidateInput[] = [];
  for (const entry of entries) {
    const idUrl = entryField(entry, 'id');
    const title = entryField(entry, 'title').slice(0, 240);
    if (!idUrl || title.length < 3) continue;
    const absMatch = idUrl.match(/arxiv\.org\/abs\/((?:[0-9]{4}\.[0-9]{4,5})|(?:[a-z][a-z0-9-]*(?:\.[a-z]{2})?\/[0-9]{7}))(v\d+)?/i);
    const arxivId = absMatch?.[1]?.toLowerCase();
    const version = absMatch?.[2] || '';
    const doiRaw = entry.match(/<arxiv:doi[^>]*>([\s\S]*?)<\/arxiv:doi>/i)?.[1];
    const doi = doiRaw ? stripHtmlToText(doiRaw, 200).toLowerCase() || undefined : undefined;
    const authors = [...entry.matchAll(/<author[^>]*>[\s\S]*?<name>([\s\S]*?)<\/name>[\s\S]*?<\/author>/gi)]
      .map((m) => stripHtmlToText(m[1], 160)).filter(Boolean).slice(0, 5);
    const published = entryField(entry, 'published');
    const updated = entryField(entry, 'updated');
    const summary = entryField(entry, 'summary');
    const categories = [...entry.matchAll(/<category\b[^>]*term=["']([^"']+)["']/gi)].map((m) => decodeEntities(m[1]));
    const inferred = inferTopicsModules(`${title} ${summary} ${categories.join(' ')}`, goal);
    out.push({
      provider: 'arxiv',
      providerItemId: arxivId ? `${arxivId}${version}` : idUrl,
      canonicalUrl: arxivId ? `https://arxiv.org/abs/${arxivId}` : `https://arxiv.org/abs/${idUrl.split('/').pop() || idUrl}`,
      title: sanitizeText(title, 240),
      publisher: 'arXiv',
      author: authors.join(', ').slice(0, 160) || undefined,
      description: sanitizeText(summary, 500),
      contentType: 'paper',
      publishedAt: published && !Number.isNaN(Date.parse(published)) ? new Date(published).toISOString() : undefined,
      updatedAt: updated && !Number.isNaN(Date.parse(updated)) ? new Date(updated).toISOString() : undefined,
      trustTier: 'medium',
      topics: [...new Set([...categories, ...inferred.topics])].slice(0, 10),
      modules: inferred.modules,
      goal,
      goals: goal ? [goal] : [],
      availability: 'verified', // metadata-listed only; destination unchecked
      // thumbnails are never the PDF link
      thumbnailUrl: undefined,
      externalIds: { ...(arxivId ? { arxivId } : {}), ...(doi ? { doi } : {}) },
    });
  }
  return out;
}

export function arxivQueryUrl(categories: string[] = ARXIV_CATEGORIES, query?: string): string {
  const trimmed = String(query || '').trim();
  const searchQuery = trimmed
    ? `all:${trimmed}`
    : categories.map((c) => `cat:${c}`).join(' OR ');
  const params = new URLSearchParams({
    search_query: searchQuery,
    start: '0',
    max_results: '20',
    sortBy: trimmed ? 'relevance' : 'submittedDate',
    sortOrder: 'descending',
  });
  return `https://export.arxiv.org/api/query?${params.toString()}`;
}

export function createArxivAdapter(): DiscoveryAdapter {
  return {
    provider: 'arxiv',
    async fetch(ctx: AdapterContext): Promise<AdapterResult> {
      const deadline = (ctx as any).deadlineAt ?? ctx.deadlineMs;
      if (deadline && Date.now() > deadline) return { provider: 'arxiv', status: 'failed', candidates: [], error: 'deadline exceeded' };
      if (ctx.budget && ctx.budget.callsUsed >= ctx.budget.maxCalls) return { provider: 'arxiv', status: 'quota', candidates: [], error: 'adapter call budget exceeded' };
      const url = arxivQueryUrl(undefined, ctx.query);
      try {
        const res = await ctx.fetchText(url, { headers: { accept: 'application/atom+xml' } });
        if (res.status === 304) return { provider: 'arxiv', status: 'ok', candidates: [] };
        if (res.status >= 400) return { provider: 'arxiv', status: 'failed', candidates: [], error: `arxiv ${res.status}` };
        if (!/<(feed|entry)[\s>]/i.test(res.text)) return { provider: 'arxiv', status: 'failed', candidates: [], error: 'empty_or_invalid_payload' };
        return { provider: 'arxiv', status: 'ok', candidates: parseArxivFeed(res.text, ctx.goal) };
      } catch (error) {
        return { provider: 'arxiv', status: 'failed', candidates: [], error: String((error as Error)?.message || error).slice(0, 160) };
      }
    },
  };
}

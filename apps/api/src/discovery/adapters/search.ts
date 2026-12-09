/**
 * Brave Search adapter. Env-gated by BRAVE_SEARCH_API_KEY; honest
 * not_configured otherwise. Used by Explore, never for untrusted URL fetch.
 */
import type { AdapterContext, AdapterResult, CandidateInput, DiscoveryAdapter } from '../schemas.js';
import { createHash } from 'node:crypto';
import { sanitizeText } from '../schemas.js';
import { inferTopicsModules } from '../sources.js';

export function parseBraveResults(body: unknown, goal?: string): CandidateInput[] {
  const results = Array.isArray((body as any)?.web?.results) ? (body as any).web.results : [];
  const out: CandidateInput[] = [];
  for (const item of results.slice(0, 20)) {
    const url = String(item?.url || '');
    const title = sanitizeText(String(item?.title || ''), 240);
    if (!url || title.length < 3) continue;
    const description = sanitizeText(String(item?.description || ''), 500);
    const inferred = inferTopicsModules(`${title} ${description}`, goal);
    let publisher = sanitizeText(String(item?.profile?.name || ''), 120);
    if (!publisher) { try { publisher = new URL(url).hostname.replace(/^www\./, ''); } catch { publisher = 'Web'; } }
    out.push({
      provider: 'search',
      providerItemId: createHash('sha256').update(url).digest('hex').slice(0, 64),
      canonicalUrl: url,
      title,
      publisher,
      description,
      contentType: 'article',
      publishedAt: item?.page_age ? String(item.page_age) : undefined,
      trustTier: 'unknown',
      topics: inferred.topics,
      modules: inferred.modules,
      goal,
      goals: [],
      availability: 'unverified',
    });
  }
  return out;
}

export function createSearchAdapter(apiKey?: string): DiscoveryAdapter {
  return {
    provider: 'search',
    async fetch(ctx: AdapterContext): Promise<AdapterResult> {
      if (!apiKey) return { provider: 'search', status: 'not_configured', candidates: [] };
      const deadline = (ctx as any).deadlineAt ?? ctx.deadlineMs;
      if (deadline && Date.now() > deadline) return { provider: 'search', status: 'failed', candidates: [], error: 'deadline exceeded' };
      if (ctx.budget && ctx.budget.callsUsed >= ctx.budget.maxCalls) return { provider: 'search', status: 'quota', candidates: [], error: 'adapter call budget exceeded' };
      const q = ctx.query || ctx.goal || 'learning resources';
      const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(q)}&count=15`;
      try {
        const res = await ctx.fetchText(url, { headers: { accept: 'application/json', 'x-subscription-token': apiKey } });
        if (res.status === 429) return { provider: 'search', status: 'quota', candidates: [], error: 'brave quota' };
        if (res.status >= 400) return { provider: 'search', status: 'failed', candidates: [], error: `search ${res.status}` };
        let body: unknown;
        try { body = JSON.parse(res.text); } catch { return { provider: 'search', status: 'failed', candidates: [], error: 'invalid json' }; }
        return { provider: 'search', status: 'ok', candidates: parseBraveResults(body, ctx.goal) };
      } catch (error) {
        return { provider: 'search', status: 'failed', candidates: [], error: String((error as Error)?.message || error).slice(0, 160) };
      }
    },
  };
}

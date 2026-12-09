/**
 * GitHub repository search adapter (REST). ETag caching + rate-limit
 * headers honoured: exhausted quota reports coverage "quota", never fakes.
 * In run/collect mode both configured queries [0..1] are wired (each HTTP
 * call counts against the shared run budget); explore/query mode uses the
 * supplied query once.
 */
import type { AdapterContext, AdapterResult, CandidateInput, DiscoveryAdapter } from '../schemas.js';
import { sanitizeText } from '../schemas.js';
import { githubQueriesFor, inferTopicsModules } from '../sources.js';

export function parseGithubSearch(body: unknown, goal?: string): CandidateInput[] {
  const items = Array.isArray((body as any)?.items) ? (body as any).items : [];
  const out: CandidateInput[] = [];
  for (const item of items.slice(0, 30)) {
    const fullName = String(item?.full_name || '');
    const url = String(item?.html_url || '');
    if (!fullName || !url) continue;
    const description = sanitizeText(String(item?.description || ''), 500);
    const inferred = inferTopicsModules(`${fullName} ${description} ${(item?.topics || []).join(' ')}`, goal);
    out.push({
      provider: 'github',
      providerItemId: fullName,
      canonicalUrl: url,
      title: sanitizeText(String(item?.name || fullName), 240),
      publisher: sanitizeText(String(item?.owner?.login || 'GitHub'), 120),
      author: sanitizeText(String(item?.owner?.login || ''), 160) || undefined,
      description,
      contentType: 'repo',
      publishedAt: item?.created_at ? String(item.created_at) : undefined,
      updatedAt: item?.pushed_at ? String(item.pushed_at) : (item?.updated_at ? String(item.updated_at) : undefined),
      trustTier: 'medium',
      topics: [...new Set([...(Array.isArray(item?.topics) ? item.topics.map((t: unknown) => sanitizeText(String(t), 60)) : []), ...inferred.topics])].slice(0, 10),
      modules: inferred.modules,
      goal,
      goals: goal ? [goal] : [],
      availability: 'verified', // metadata-listed only; destination unchecked
      externalIds: { repoFullName: fullName.toLowerCase() },
    });
  }
  return out;
}

function quotaInfo(headers: Record<string, string>): { resetAt?: string; retryAfterMs?: number } {
  const retryAfter = headers['retry-after'];
  const reset = headers['x-ratelimit-reset'];
  let retryAfterMs: number | undefined;
  let resetAt: string | undefined;
  if (retryAfter) {
    const secs = Number(retryAfter);
    if (!Number.isNaN(secs)) { retryAfterMs = secs * 1000; resetAt = new Date(Date.now() + retryAfterMs).toISOString(); }
    else if (!Number.isNaN(Date.parse(retryAfter))) { resetAt = new Date(retryAfter).toISOString(); retryAfterMs = Date.parse(resetAt) - Date.now(); }
  }
  if (!retryAfterMs && reset) {
    const epoch = Number(reset);
    if (!Number.isNaN(epoch)) { resetAt = new Date(epoch * 1000).toISOString(); retryAfterMs = epoch * 1000 - Date.now(); }
  }
  return { resetAt, retryAfterMs };
}

export function createGithubAdapter(token?: string): DiscoveryAdapter {
  // In-process guard: once GitHub tells us the quota reset time, do not
  // call again until then.
  let nextAllowedAtMs = 0;
  return {
    provider: 'github',
    async fetch(ctx: AdapterContext): Promise<AdapterResult> {
      const now = Date.now();
      if (nextAllowedAtMs > now) {
        return { provider: 'github', status: 'quota', candidates: [], error: `rate limit exhausted; resets at ${new Date(nextAllowedAtMs).toISOString()}`, retryAfterMs: nextAllowedAtMs - now, resetAt: new Date(nextAllowedAtMs).toISOString() };
      }
      const queries = ctx.query ? [`${ctx.query} stars:>100`] : githubQueriesFor(ctx.goal).slice(0, 2);
      if (!queries.length) return { provider: 'github', status: 'failed', candidates: [] };
      const all: CandidateInput[] = [];
      let anyOk = false;
      let lastError = '';
      let lastRetryAfterMs: number | undefined;
      let lastResetAt: string | undefined;
      for (const query of queries) {
        const deadline = (ctx as any).deadlineAt ?? ctx.deadlineMs;
        if (deadline && Date.now() > deadline) { lastError = 'deadline exceeded'; break; }
        if (ctx.budget && ctx.budget.callsUsed >= ctx.budget.maxCalls) { lastError = 'adapter call budget exceeded'; break; }
        if (ctx.maxCallsLeft && ctx.maxCallsLeft() <= 0) break;
        const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=20`;
        try {
          const cached = ctx.etagCache.get(url);
          const headers: Record<string, string> = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' };
          if (cached?.etag) headers['if-none-match'] = cached.etag;
          if (token) headers.authorization = `Bearer ${token}`;
          const res = await ctx.fetchText(url, { headers });
          if (res.status === 304) { anyOk = true; continue; }
          const remaining = res.headers['x-ratelimit-remaining'];
          const info = quotaInfo(res.headers);
          const isQuota = (res.status === 403 || res.status === 429)
            && (remaining === '0' || !!res.headers['retry-after'] || res.status === 429);
          if (isQuota) {
            if (info.retryAfterMs && info.retryAfterMs > 0) nextAllowedAtMs = Date.now() + info.retryAfterMs;
            lastRetryAfterMs = info.retryAfterMs;
            lastResetAt = info.resetAt;
            lastError = info.resetAt ? `rate limit exhausted; resets at ${info.resetAt}` : 'rate limit exhausted';
            return { provider: 'github', status: anyOk ? 'ok' : 'quota', candidates: all, error: lastError, retryAfterMs: lastRetryAfterMs, resetAt: lastResetAt };
          }
          if (res.status >= 400) { lastError = `github ${res.status}`; continue; }
          if (res.etag) ctx.etagCache.set(url, { etag: res.etag, lastModified: res.lastModified });
          let body: unknown;
          try { body = JSON.parse(res.text); } catch { lastError = 'invalid json'; continue; }
          all.push(...parseGithubSearch(body, ctx.goal));
          anyOk = true;
          // A 200 that exhausts the quota arms the guard for subsequent calls.
          if (remaining === '0' && info.retryAfterMs && info.retryAfterMs > 0) {
            nextAllowedAtMs = Date.now() + info.retryAfterMs;
            lastRetryAfterMs = info.retryAfterMs;
            lastResetAt = info.resetAt;
          }
        } catch (error) {
          lastError = String((error as Error)?.message || error).slice(0, 160);
        }
      }
      if (!anyOk && lastError) {
        const isQuota = lastError.startsWith('rate limit');
        return { provider: 'github', status: isQuota ? 'quota' : 'failed', candidates: [], error: lastError, retryAfterMs: lastRetryAfterMs, resetAt: lastResetAt };
      }
      return { provider: 'github', status: anyOk ? 'ok' : 'failed', candidates: all, error: lastError || undefined, retryAfterMs: lastRetryAfterMs, resetAt: lastResetAt };
    },
  };
}

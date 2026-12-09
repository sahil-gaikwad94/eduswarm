/**
 * YouTube Data API adapter. Env-gated by YOUTUBE_API_KEY: without a key it
 * honestly reports not_configured and never fabricates results.
 */
import type { AdapterContext, AdapterResult, CandidateInput, DiscoveryAdapter } from '../schemas.js';
import { sanitizeText } from '../schemas.js';
import { inferTopicsModules } from '../sources.js';

export function parseYoutubeSearch(body: unknown, goal?: string): CandidateInput[] {
  const items = Array.isArray((body as any)?.items) ? (body as any).items : [];
  const out: CandidateInput[] = [];
  for (const item of items.slice(0, 20)) {
    const videoId = String(item?.id?.videoId || '');
    const snippet = item?.snippet || {};
    if (!videoId) continue;
    const title = sanitizeText(String(snippet.title || ''), 240);
    if (title.length < 3) continue;
    const description = sanitizeText(String(snippet.description || ''), 500);
    const inferred = inferTopicsModules(`${title} ${description}`, goal);
    const thumb = snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url;
    out.push({
      provider: 'youtube',
      providerItemId: videoId,
      canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
      title,
      publisher: sanitizeText(String(snippet.channelTitle || 'YouTube'), 120),
      description,
      contentType: 'video',
      publishedAt: snippet.publishedAt ? String(snippet.publishedAt) : undefined,
      trustTier: 'medium',
      topics: inferred.topics,
      modules: inferred.modules,
      goal,
      goals: [],
      availability: 'verified', // metadata-listed only; destination unchecked
      thumbnailUrl: thumb ? String(thumb).slice(0, 500) : undefined,
      externalIds: { videoId },
    });
  }
  return out;
}

export function createYoutubeAdapter(apiKey?: string): DiscoveryAdapter {
  return {
    provider: 'youtube',
    async fetch(ctx: AdapterContext): Promise<AdapterResult> {
      if (!apiKey) return { provider: 'youtube', status: 'not_configured', candidates: [] };
      const deadline = (ctx as any).deadlineAt ?? ctx.deadlineMs;
      if (deadline && Date.now() > deadline) return { provider: 'youtube', status: 'failed', candidates: [], error: 'deadline exceeded' };
      if (ctx.budget && ctx.budget.callsUsed >= ctx.budget.maxCalls) return { provider: 'youtube', status: 'quota', candidates: [], error: 'adapter call budget exceeded' };
      const q = ctx.query || (ctx.goal === 'ai-ml' ? 'machine learning explained' : ctx.goal === 'web-dev' ? 'web development tutorial' : 'computer science explained');
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=15&q=${encodeURIComponent(q)}&key=${encodeURIComponent(apiKey)}`;
      try {
        const res = await ctx.fetchText(url, { headers: { accept: 'application/json' } });
        if (res.status === 403 || res.status === 429) return { provider: 'youtube', status: 'quota', candidates: [], error: `youtube ${res.status}` };
        if (res.status >= 400) return { provider: 'youtube', status: 'failed', candidates: [], error: `youtube ${res.status}` };
        let body: unknown;
        try { body = JSON.parse(res.text); } catch { return { provider: 'youtube', status: 'failed', candidates: [], error: 'invalid json' }; }
        return { provider: 'youtube', status: 'ok', candidates: parseYoutubeSearch(body, ctx.goal) };
      } catch (error) {
        return { provider: 'youtube', status: 'failed', candidates: [], error: String((error as Error)?.message || error).slice(0, 160) };
      }
    },
  };
}

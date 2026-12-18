/**
 * Source registry seeds. Every fetched URL in discovery comes from here —
 * never from user input. A wrong feed URL fails per-feed only.
 */
import { getCatalog } from '../curriculum.js';
import { resourcesFor, RESOURCE_UNIVERSES } from '../resources.js';
import type { CandidateInput, StoredSource } from './schemas.js';
import { sanitizeText } from './schemas.js';

export type RssSourceDef = { id: string; name: string; publisher: string; url: string; goal: string; topics: string[]; modules: string[]; trustTier: StoredSource['trustTier'] };

export const RSS_SOURCES: RssSourceDef[] = [
  {
    id: 'rss-github-engineering', name: 'GitHub Engineering Blog', publisher: 'GitHub Blog',
    url: 'https://github.blog/category/engineering/feed/', goal: 'web-dev',
    topics: ['engineering', 'github'], modules: ['Production Engineering', 'System Design'], trustTier: 'high',
  },
  {
    id: 'rss-simonwillison', name: "Simon Willison's Weblog", publisher: 'Simon Willison',
    url: 'https://simonwillison.net/atom.xml', goal: 'ai-ml',
    topics: ['llm', 'ai tools'], modules: ['Generative AI Applications', 'MLOps and Production AI'], trustTier: 'medium',
  },
  {
    id: 'rss-webdev', name: 'web.dev', publisher: 'web.dev',
    url: 'https://web.dev/feed.xml', goal: 'web-dev',
    topics: ['web platform', 'performance'], modules: ['Web Foundations', 'Production Engineering'], trustTier: 'high',
  },
];

export const ARXIV_CATEGORIES = ['cs.AI', 'cs.LG'];

/**
 * Recency window per goal (days). Fixed calendar cutoffs silently aged: a
 * query pinned to `pushed:>2025-01-01` keeps returning staler repos every
 * year. The window is relative to the clock at call time, overridable per
 * goal with `GITHUB_LOOKBACK_DAYS_<GOAL>` (e.g. GITHUB_LOOKBACK_DAYS_WEB_DEV).
 */
export const GITHUB_LOOKBACK_DAYS: Record<string, number> = {
  'gate-cs': 540,
  'web-dev': 365,
  'ai-ml': 365,
};
const GITHUB_QUERY_TEMPLATES: Record<string, string[]> = {
  'gate-cs': [
    'algorithms stars:>1000 pushed:>{cutoff}',
    'data structures stars:>1000 pushed:>{cutoff}',
  ],
  'web-dev': [
    'stars:>1000 language:typescript pushed:>{cutoff}',
    'react stars:>1000 pushed:>{cutoff}',
  ],
  'ai-ml': [
    'machine learning stars:>1000 language:python pushed:>{cutoff}',
    'llm stars:>1000 pushed:>{cutoff}',
  ],
};

export function githubLookbackDays(goal?: string): number {
  const key = `GITHUB_LOOKBACK_DAYS_${String(goal || '').toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`;
  const configured = Number(process.env[key]);
  if (Number.isFinite(configured) && configured > 0) return Math.trunc(configured);
  return GITHUB_LOOKBACK_DAYS[goal || ''] ?? 365;
}

/** ISO date (YYYY-MM-DD) `githubLookbackDays(goal)` before `now`. */
export function githubCutoff(goal?: string, now: Date = new Date()): string {
  const cutoff = new Date(now.getTime() - githubLookbackDays(goal) * 86_400_000);
  return Number.isFinite(cutoff.getTime()) ? cutoff.toISOString().slice(0, 10) : now.toISOString().slice(0, 10);
}

export function githubQueriesFor(goal?: string, now: Date = new Date()): string[] {
  const cutoff = githubCutoff(goal, now);
  const templates = GITHUB_QUERY_TEMPLATES[goal || ''] || GITHUB_QUERY_TEMPLATES['web-dev'];
  return templates.map((template) => template.replace('{cutoff}', cutoff));
}

const KIND_TO_CONTENT_TYPE: Record<string, CandidateInput['contentType']> = {
  blog: 'article',
  course: 'article',
  book: 'article',
  docs: 'docs',
  community: 'article',
  practice: 'build',
  reference: 'docs',
};

/** Curated parity: every resources.ts item (all 3 universes) becomes a candidate. */
export function curatedCandidates(): CandidateInput[] {
  const out: CandidateInput[] = [];
  for (const goal of RESOURCE_UNIVERSES) {
    for (const r of resourcesFor(goal).resources) {
      out.push({
        provider: 'curated',
        providerItemId: r.id,
        canonicalUrl: r.url,
        title: r.title,
        publisher: r.publisher,
        description: sanitizeText(r.blurb, 500),
        contentType: KIND_TO_CONTENT_TYPE[r.kind] || 'article',
        trustTier: 'high',
        topics: [...r.modules],
        modules: [...r.modules],
        goal,
        goals: [goal],
        difficulty: r.kind === 'course' ? 'intermediate' : undefined,
        availability: 'unverified',
      });
    }
  }
  return out;
}

export function registrySources(nowIso: string): StoredSource[] {
  const sources: StoredSource[] = [];
  for (const goal of RESOURCE_UNIVERSES) {
    sources.push({
      id: `source-curated-${goal}`, provider: 'curated', name: `Curated catalog (${goal})`, publisher: 'EduSwarm',
      goal, topics: [], modules: [], trustTier: 'high', enabled: true, minIntervalSeconds: 0, createdAt: nowIso, updatedAt: nowIso,
    });
  }
  for (const feed of RSS_SOURCES) {
    sources.push({
      id: feed.id, provider: 'rss', name: feed.name, publisher: feed.publisher, url: feed.url,
      goal: feed.goal, topics: feed.topics, modules: feed.modules, trustTier: feed.trustTier,
      enabled: true, minIntervalSeconds: 3600, createdAt: nowIso, updatedAt: nowIso,
    });
  }
  sources.push({
    id: 'source-arxiv', provider: 'arxiv', name: 'arXiv cs.AI / cs.LG', publisher: 'arXiv',
    categories: [...ARXIV_CATEGORIES], topics: ['machine learning', 'artificial intelligence'], modules: [],
    trustTier: 'medium', enabled: true, minIntervalSeconds: 3600, createdAt: nowIso, updatedAt: nowIso,
  });
  for (const goal of Object.keys(GITHUB_QUERY_TEMPLATES)) {
    sources.push({
      id: `source-github-${goal}`, provider: 'github', name: `GitHub search (${goal})`, publisher: 'GitHub',
      query: githubQueriesFor(goal, new Date(nowIso))[0], goal, topics: [], modules: [], trustTier: 'medium',
      enabled: true, minIntervalSeconds: 1800, createdAt: nowIso, updatedAt: nowIso,
    });
  }
  return sources;
}

/** Keyword-match module/topic names from the curriculum catalog for a goal. */
export function inferTopicsModules(text: string, goal?: string): { topics: string[]; modules: string[] } {
  const haystack = ` ${String(text || '').toLowerCase()} `;
  const catalog = getCatalog(goal && ['gate-cs', 'web-dev', 'ai-ml'].includes(goal) ? goal : 'gate-cs');
  const modules = new Set<string>();
  const topics = new Set<string>();
  for (const topic of catalog) {
    const needles = [topic.module.toLowerCase(), topic.title.toLowerCase()];
    if (needles.some((n) => haystack.includes(n))) {
      modules.add(topic.module);
      topics.add(topic.title);
    }
  }
  // Token-level fallback: distinctive module words (e.g. "algorithms", "react").
  if (!modules.size) {
    for (const topic of catalog) {
      const words = topic.module.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 5);
      if (words.some((w) => new RegExp(`\\b${w}\\b`).test(haystack))) {
        modules.add(topic.module);
        if (modules.size >= 3) break;
      }
    }
  }
  return { topics: [...topics].slice(0, 5), modules: [...modules].slice(0, 5) };
}

export function goalModules(goal: string): string[] {
  return [...new Set(getCatalog(goal).map((t) => t.module))];
}

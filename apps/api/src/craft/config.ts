/**
 * Craft config/DB-driven source + company registries.
 *
 * The built-in arrays are illustrative INITIAL SEED DATA written into the
 * database on first boot. After that the DB rows are authoritative, and
 * operators can add/replace arbitrary feeds/companies via:
 *   - DB collections `craft_sources` / `craft_companies`
 *   - `CRAFT_FEED_SOURCES` / `CRAFT_JOB_COMPANIES` (JSON array, or a JSON file
 *     path via `CRAFT_FEED_SOURCES_FILE` / `CRAFT_JOB_COMPANIES_FILE`)
 * There is no hardcoded allowlist in the ingestion code.
 */
import { readFileSync } from 'node:fs';
import type { CraftRepository } from './repository.js';
import {
  sanitizeHostList, sanitizeTagList, sanitizeText, sanitizeUrl,
  type CraftAtsProvider, type CraftFeedSourceKind, type StoredCraftCompany, type StoredCraftSource,
} from './schemas.js';

export type FeedSourceSpec = {
  id: string;
  name: string;
  kind: CraftFeedSourceKind;
  url: string;
  tags?: string[];
  weight?: number;
  enabled?: boolean;
  headers?: Record<string, string>;
};

export type JobSourceSpec = {
  id: string;
  name: string;
  provider: CraftAtsProvider;
  token: string;
  tags?: string[];
  enabled?: boolean;
  fallbackUrl?: string;
};

const FEED_KINDS = new Set<CraftFeedSourceKind>(['rss', 'atom', 'hn', 'lobsters', 'github', 'devto', 'arxiv', 'hf', 'custom']);
const ATS_PROVIDERS = new Set<CraftAtsProvider>(['greenhouse', 'ashby', 'lever', 'workable', 'smartrecruiters', 'hn', 'remotive', 'arbeitnow', 'custom']);

export function defaultFeedSourceSpecs(): FeedSourceSpec[] {
  return [
    { id: 'hn-frontpage', name: 'Hacker News', kind: 'hn', url: 'https://hn.algolia.com/api/v1/search?tags=story&numericFilters=points%3E150&hitsPerPage=40', tags: ['hn', 'engineering'], weight: 1.1 },
    { id: 'hn-show', name: 'Show HN', kind: 'hn', url: 'https://hn.algolia.com/api/v1/search?tags=show_hn&numericFilters=points%3E80&hitsPerPage=25', tags: ['hn', 'projects'], weight: 1.0 },
    { id: 'lobsters', name: 'Lobsters', kind: 'lobsters', url: 'https://lobste.rs/hottest.json', tags: ['lobsters', 'engineering'], weight: 1.0 },
    { id: 'github-trending', name: 'GitHub trending repositories', kind: 'github', url: 'https://api.github.com/search/repositories?q=created:%3E{since}&sort=stars&order=desc&per_page=20', tags: ['github', 'open-source'], weight: 1.0 },
    { id: 'devto', name: 'DEV Community', kind: 'devto', url: 'https://dev.to/api/articles?top=7&per_page=25', tags: ['devto', 'engineering'], weight: 0.9 },
    { id: 'arxiv-cs-lg', name: 'arXiv cs.LG', kind: 'arxiv', url: 'https://export.arxiv.org/api/query?search_query=cat:cs.LG&sortBy=submittedDate&sortOrder=descending&max_results=20', tags: ['arxiv', 'ml'], weight: 0.8 },
    { id: 'hf-daily-papers', name: 'Hugging Face Daily Papers', kind: 'hf', url: 'https://huggingface.co/api/daily_papers?limit=20', tags: ['hf', 'papers', 'ml'], weight: 0.8 },
    { id: 'netflix-tech', name: 'Netflix Tech Blog', kind: 'rss', url: 'https://netflixtechblog.com/feed', tags: ['systems', 'engineering'], weight: 1.0 },
    { id: 'cloudflare-blog', name: 'Cloudflare Blog', kind: 'rss', url: 'https://blog.cloudflare.com/rss/', tags: ['networking', 'security'], weight: 1.0 },
    { id: 'github-blog', name: 'GitHub Engineering', kind: 'atom', url: 'https://github.blog/engineering/feed/', tags: ['engineering', 'developer-tools'], weight: 1.0 },
    { id: 'uber-eng', name: 'Uber Engineering', kind: 'rss', url: 'https://www.uber.com/blog/engineering/rss/', tags: ['systems', 'data'], weight: 0.95 },
    { id: 'google-research', name: 'Google Research Blog', kind: 'rss', url: 'https://research.google/blog/rss/', tags: ['research', 'ml'], weight: 0.95 },
  ];
}

export function defaultJobCompanySpecs(): JobSourceSpec[] {
  return [
    { id: 'greenhouse:vercel', name: 'Vercel', provider: 'greenhouse', token: 'vercel', tags: ['web', 'infra'] },
    { id: 'greenhouse:stripe', name: 'Stripe', provider: 'greenhouse', token: 'stripe', tags: ['fintech', 'backend'] },
    { id: 'ashby:openai', name: 'OpenAI', provider: 'ashby', token: 'openai', tags: ['ai', 'research'] },
    { id: 'ashby:ramp', name: 'Ramp', provider: 'ashby', token: 'ramp', tags: ['fintech'] },
    { id: 'lever:netflix', name: 'Netflix', provider: 'lever', token: 'netflix', tags: ['media', 'distributed'] },
    { id: 'workable:eduswarm', name: 'Workable example board', provider: 'workable', token: 'eduswarm', tags: ['example'], enabled: false },
    { id: 'smartrecruiters:visa', name: 'SmartRecruiters example board', provider: 'smartrecruiters', token: 'Visa', tags: ['example'], enabled: false },
    { id: 'remotive', name: 'Remotive remote jobs', provider: 'remotive', token: 'all', tags: ['remote'] },
    { id: 'arbeitnow', name: 'Arbeitnow', provider: 'arbeitnow', token: 'all', tags: ['jobs'] },
    { id: 'hn-whos-hiring', name: "HN Who's Hiring", provider: 'hn', token: 'whos-hiring', tags: ['hn'] },
  ];
}

function readJsonFile(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    console.error({ kind: 'craft_config_read_failed', path, error: String((error as Error)?.message || error).slice(0, 300) });
    return null;
  }
}

function parseEnvList(envName: string, fileName: string): unknown[] {
  const inline = String(process.env[envName] || '').trim();
  if (inline) {
    try {
      const parsed = JSON.parse(inline);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error({ kind: 'craft_config_invalid_json', env: envName, error: String((error as Error)?.message || error).slice(0, 300) });
    }
  }
  const path = String(process.env[fileName] || '').trim();
  if (path) {
    const parsed = readJsonFile(path);
    if (Array.isArray(parsed)) return parsed;
  }
  return [];
}

export function parseFeedSourceSpec(raw: unknown, nowIso: string): StoredCraftSource | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, unknown>;
  const id = sanitizeText(input.id, 80).toLowerCase().replace(/[^a-z0-9._:-]/g, '');
  const name = sanitizeText(input.name, 120);
  const kind = String(input.kind || 'rss').toLowerCase() as CraftFeedSourceKind;
  if (!id || !name || !FEED_KINDS.has(kind)) return null;
  const url = kind === 'custom' || String(input.url || '').includes('{since}')
    ? String(input.url || '').trim()
    : sanitizeUrl(input.url, { maxLength: 2000 });
  if (!url || (!/^https?:\/\//.test(url) && !url.startsWith('http'))) return null;
  const tags = sanitizeTagList([
    ...(Array.isArray(input.tags) ? input.tags : []),
    ...sanitizeHostList(input.mutedDomains, 0),
  ]);
  const weight = Number(input.weight);
  return {
    id, name, kind, url, enabled: input.enabled !== false,
    tags,
    weight: Number.isFinite(weight) ? Math.min(Math.max(weight, 0.1), 5) : 1,
    createdAt: nowIso, updatedAt: nowIso,
  };
}

export function parseJobCompanySpec(raw: unknown, nowIso: string): StoredCraftCompany | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, unknown>;
  const provider = String(input.provider || '').toLowerCase() as CraftAtsProvider;
  if (!ATS_PROVIDERS.has(provider)) return null;
  const name = sanitizeText(input.name, 120);
  const token = sanitizeText(input.token, 200).replace(/[^A-Za-z0-9._-]/g, '');
  if (!name || !token) return null;
  const id = sanitizeText(input.id, 100).toLowerCase().replace(/[^a-z0-9._:-]/g, '') || `${provider}:${token.toLowerCase()}`;
  const fallbackUrl = input.fallbackUrl ? sanitizeUrl(input.fallbackUrl, { maxLength: 300 }) || undefined : undefined;
  return {
    id, name, provider, token, enabled: input.enabled !== false,
    tags: sanitizeTagList(input.tags), fallbackUrl,
    createdAt: nowIso, updatedAt: nowIso,
  };
}

/**
 * Sync env/file overrides + initial illustrative seeds into the repository.
 * DB rows not mentioned by env are retained; env rows override matching ids.
 */
export async function syncCraftRegistry(repo: CraftRepository, nowIso = new Date().toISOString()): Promise<{
  sources: StoredCraftSource[];
  companies: StoredCraftCompany[];
  seeded: { sources: number; companies: number };
}> {
  const existingSources = await repo.listCraftSources();
  const existingCompanies = await repo.listCraftCompanies();
  const seedSourcesSpecs = existingSources.length === 0 && process.env.CRAFT_SEED_DEFAULTS !== '0'
    ? defaultFeedSourceSpecs() : [];
  const seedCompanySpecs = existingCompanies.length === 0 && process.env.CRAFT_SEED_DEFAULTS !== '0'
    ? defaultJobCompanySpecs() : [];

  const envSourceSpecs = parseEnvList('CRAFT_FEED_SOURCES', 'CRAFT_FEED_SOURCES_FILE');
  const envCompanySpecs = parseEnvList('CRAFT_JOB_COMPANIES', 'CRAFT_JOB_COMPANIES_FILE');

  let seededSources = 0;
  for (const spec of seedSourcesSpecs) {
    const parsed = parseFeedSourceSpec(spec, nowIso);
    if (!parsed) continue;
    await repo.upsertCraftSource(parsed);
    seededSources += 1;
  }
  let seededCompanies = 0;
  for (const spec of seedCompanySpecs) {
    const parsed = parseJobCompanySpec(spec, nowIso);
    if (!parsed) continue;
    await repo.upsertCraftCompany(parsed);
    seededCompanies += 1;
  }
  for (const raw of envSourceSpecs) {
    const parsed = parseFeedSourceSpec(raw, nowIso);
    if (!parsed) continue;
    const prev = existingSources.find((s) => s.id === parsed.id);
    await repo.upsertCraftSource(prev ? { ...parsed, createdAt: prev.createdAt } : parsed);
  }
  for (const raw of envCompanySpecs) {
    const parsed = parseJobCompanySpec(raw, nowIso);
    if (!parsed) continue;
    const prev = existingCompanies.find((c) => c.id === parsed.id);
    await repo.upsertCraftCompany(prev ? { ...parsed, createdAt: prev.createdAt } : parsed);
  }
  return {
    sources: await repo.listCraftSources(),
    companies: await repo.listCraftCompanies(),
    seeded: { sources: seededSources, companies: seededCompanies },
  };
}

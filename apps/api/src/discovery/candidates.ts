/**
 * Candidate normalization: URL canonicalization, quality gate, dedupe.
 * Deterministic rules only — no model judgment in the ingest path.
 */
import { createHash } from 'node:crypto';
import type { CandidateInput, StoredCandidate } from './schemas.js';
import { sanitizeText } from './schemas.js';

const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'dclid', 'msclkid', 'mc_cid', 'mc_eid', 'igshid',
  'ref', 'ref_src', 'ref_url', '_hsenc', '_hsmi', 'vero_id', 'oly_anon_id',
]);

const SPAM_PATTERNS = [
  /\bfree money\b/i,
  /\bearn \$\$\$/i,
  /\bclick here to win\b/i,
  /\bbuy followers\b/i,
  /\bcasino bonus\b/i,
  /\bweight loss (miracle|secret)\b/i,
];

/** Lowercase host, strip tracking params + fragment, drop default ports, trim trailing slash. */
export function canonicalizeUrl(raw: string): string | null {
  let url: URL;
  try { url = new URL(String(raw || '').trim()); } catch { return null; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  url.protocol = 'https:';
  url.hash = '';
  url.hostname = url.hostname.toLowerCase().replace(/\.$/, '');
  if ((url.port === '443' && url.protocol === 'https:') || (url.port === '80' && url.protocol === 'https:')) url.port = '';
  // URL normalizes :443 for https already; explicit default ports removed above.
  for (const key of [...url.searchParams.keys()]) {
    const lower = key.toLowerCase();
    if (TRACKING_PARAMS.has(lower) || lower.startsWith('utm_')) url.searchParams.delete(key);
  }
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '');
  return url.toString();
}

/** Dedupe key: scheme/www-insensitive form of the canonical URL. */
export function canonicalKeyOf(canonicalUrl: string): string {
  try {
    const url = new URL(canonicalUrl);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    const params = [...url.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b));
    const qs = params.length ? `?${params.map(([k, v]) => `${k}=${v}`).join('&')}` : '';
    return `${host}${path}${qs}`;
  } catch {
    return canonicalUrl.toLowerCase();
  }
}

export function extractExternalIds(canonicalUrl: string, providerItemIdHint?: string): { doi?: string; arxivId?: string; repoFullName?: string; videoId?: string } {
  const out: { doi?: string; arxivId?: string; repoFullName?: string; videoId?: string } = {};
  try {
    const url = new URL(canonicalUrl);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const path = url.pathname;
    if (host === 'arxiv.org') {
      const m = path.match(/\/(?:abs|html|pdf)\/((?:[0-9]{4}\.[0-9]{4,5})|(?:[a-z][a-z0-9-]*(?:\.[a-z]{2})?\/[0-9]{7}))(?:v\d+)?/i);
      if (m) out.arxivId = m[1].toLowerCase();
    }
    if (host === 'doi.org') {
      const doi = decodeURIComponent(path.replace(/^\//, '')).toLowerCase();
      if (doi) out.doi = doi;
    }
    const doiParam = url.searchParams.get('doi');
    if (doiParam) out.doi = doiParam.toLowerCase();
    if (host === 'github.com') {
      const parts = path.split('/').filter(Boolean);
      if (parts.length >= 2 && !['features', 'topics', 'search', 'marketplace', 'pricing', 'login', 'join', 'explore', 'trending', 'sponsors', 'about', 'enterprise'].includes(parts[0].toLowerCase())) {
        out.repoFullName = `${parts[0]}/${parts[1]}`.toLowerCase();
      }
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v');
      if (v) out.videoId = v;
      const short = path.match(/^\/(?:shorts|embed)\/([\w-]{6,})/);
      if (short) out.videoId = short[1];
    }
    if (host === 'youtu.be') {
      const id = path.split('/').filter(Boolean)[0];
      if (id) out.videoId = id;
    }
  } catch { /* non-URL input: no external ids */ }
  if (providerItemIdHint) {
    if (!out.arxivId && /^(?:[0-9]{4}\.[0-9]{4,5}|[a-z][a-z0-9-]*(?:\.[a-z]{2})?\/[0-9]{7})(v\d+)?$/i.test(providerItemIdHint)) out.arxivId = providerItemIdHint.replace(/v\d+$/i, '').toLowerCase();
    if (!out.repoFullName && /^[\w.-]+\/[\w.-]+$/.test(providerItemIdHint)) out.repoFullName = providerItemIdHint.toLowerCase();
    if (!out.doi && /^10\.\d{4,9}\/\S+/i.test(providerItemIdHint)) out.doi = providerItemIdHint.toLowerCase();
  }
  return out;
}

export function candidateIdFor(provider: string, providerItemId: string): string {
  const hash = createHash('sha256').update(`${provider}:${providerItemId}`).digest('hex').slice(0, 24);
  return `cand_${hash}`;
}

export type NormalizeResult = { ok: true; candidate: CandidateInput & { canonicalKey: string } } | { ok: false; reason: string };

/**
 * Quality gate (deterministic, documented):
 * - requires canonicalUrl + title (>=3 chars) + publisher;
 * - rejects known spam markers and duplicate-character spam titles;
 * - keeps empty descriptions (excerpt may be filled later) — articles from
 *   official docs with no excerpt are still admissible.
 * All text is tag-stripped and length-capped.
 */
export function normalizeCandidate(raw: CandidateInput, nowIso: string): NormalizeResult {
  const canonicalUrl = canonicalizeUrl(raw.canonicalUrl);
  if (!canonicalUrl) return { ok: false, reason: 'invalid_url' };
  const title = sanitizeText(raw.title, 240);
  if (title.length < 3) return { ok: false, reason: 'missing_title' };
  const publisher = sanitizeText(raw.publisher, 120);
  if (!publisher) return { ok: false, reason: 'missing_publisher' };
  if (SPAM_PATTERNS.some((p) => p.test(title))) return { ok: false, reason: 'spammy' };
  if (/(.)\1{7,}/.test(title) && !/[-_ ]/.test(title.replace(/(.)\1{7,}/g, ''))) return { ok: false, reason: 'spammy' };
  const description = raw.description ? sanitizeText(raw.description, 500) : '';
  const topics = [...new Set((raw.topics || []).map((t) => sanitizeText(t, 60)).filter(Boolean))].slice(0, 10);
  const modules = [...new Set((raw.modules || []).map((m) => sanitizeText(m, 80)).filter(Boolean))].slice(0, 10);
  const externalIds = { ...(raw.externalIds || {}), ...extractExternalIds(canonicalUrl, raw.providerItemId) };
  // Publisher is required; when an adapter only knows the host, hostname is the publisher (handled by adapters).
  return {
    ok: true,
    candidate: {
      ...raw,
      canonicalUrl,
      canonicalKey: canonicalKeyOf(canonicalUrl),
      title,
      publisher,
      author: raw.author ? sanitizeText(raw.author, 160) : undefined,
      description,
      topics,
      modules,
      goals: raw.goals !== undefined ? [...new Set(raw.goals.map((g) => sanitizeText(g, 40)).filter(Boolean))] : (raw.goal ? [raw.goal] : []),
      externalIds,
      thumbnailUrl: raw.thumbnailUrl && canonicalizeUrl(raw.thumbnailUrl) ? canonicalizeUrl(raw.thumbnailUrl) as string : undefined,
      publishedAt: raw.publishedAt && !Number.isNaN(Date.parse(raw.publishedAt)) ? new Date(raw.publishedAt).toISOString() : undefined,
      updatedAt: raw.updatedAt && !Number.isNaN(Date.parse(raw.updatedAt)) ? new Date(raw.updatedAt).toISOString() : raw.publishedAt,
    },
  };
}

export function toStoredCandidate(normalized: CandidateInput & { canonicalKey: string }, existing: StoredCandidate | null, nowIso: string): StoredCandidate {
  const id = existing?.id || candidateIdFor(normalized.provider, normalized.providerItemId || normalized.canonicalKey);
  return {
    ...normalized,
    id,
    firstSeenAt: existing?.firstSeenAt || nowIso,
    lastCheckedAt: nowIso,
    externalIds: { ...(existing?.externalIds || {}), ...(normalized.externalIds || {}) },
  };
}

/** Dedupe identity order: provider+itemId -> canonicalKey -> DOI/arXivId/repo/video. */
export function dedupeKey(candidate: Pick<StoredCandidate, 'provider' | 'providerItemId' | 'canonicalKey' | 'externalIds'>): string {
  if (candidate.providerItemId) return `pid:${candidate.provider}:${candidate.providerItemId}`;
  if (candidate.externalIds?.doi) return `doi:${candidate.externalIds.doi}`;
  if (candidate.externalIds?.arxivId) return `arxiv:${candidate.externalIds.arxivId}`;
  if (candidate.externalIds?.repoFullName) return `repo:${candidate.externalIds.repoFullName}`;
  if (candidate.externalIds?.videoId) return `video:${candidate.externalIds.videoId}`;
  return `url:${candidate.canonicalKey}`;
}

export function externalDedupeKey(candidate: Pick<StoredCandidate, 'externalIds'>): string | null {
  const e = candidate.externalIds || {};
  if (e.doi) return `doi:${e.doi}`;
  if (e.arxivId) return `arxiv:${e.arxivId}`;
  if (e.repoFullName) return `repo:${e.repoFullName}`;
  if (e.videoId) return `video:${e.videoId}`;
  return null;
}

/** Dedupe a list preserving first occurrence order under the documented key order. */
export function dedupeCandidates<T extends Pick<StoredCandidate, 'provider' | 'providerItemId' | 'canonicalKey' | 'externalIds'>>(list: T[]): T[] {
  const seenPid = new Set<string>();
  const seenUrl = new Set<string>();
  const seenExt = new Set<string>();
  const out: T[] = [];
  for (const c of list) {
    const pid = dedupeKey(c);
    const url = `url:${c.canonicalKey}`;
    const ext = externalDedupeKey(c);
    if (seenPid.has(pid) || seenUrl.has(url) || (ext && seenExt.has(ext))) continue;
    seenPid.add(pid); seenUrl.add(url); if (ext) seenExt.add(ext);
    out.push(c);
  }
  return out;
}

export function normalizeTitleKey(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Near-duplicate title: normalized equality, containment, or high token Jaccard. */
export function titlesNearDuplicate(a: string, b: string): boolean {
  const na = normalizeTitleKey(a);
  const nb = normalizeTitleKey(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 12 && nb.length >= 12 && (na.includes(nb) || nb.includes(na))) return true;
  const ta = new Set(na.split(' ').filter(Boolean));
  const tb = new Set(nb.split(' ').filter(Boolean));
  if (!ta.size || !tb.size) return false;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter += 1;
  const union = new Set([...ta, ...tb]).size;
  return union > 0 && inter / union >= 0.8;
}

export { SPAM_PATTERNS };

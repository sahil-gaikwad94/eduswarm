/**
 * Canonical resource identity (Masterplan V2 §8.2 — first consolidation slice).
 *
 * Craft and Discovery ingest the same web through separate pipelines. This
 * module gives both a shared, deterministic identity for "the same resource"
 * so the pipelines can be merged later without losing saves/follows/feedback:
 *
 *   1. provider-native ids win (DOI > arXiv id > GitHub repo > YouTube id) —
 *      an arXiv abs page and its pdf are the same paper;
 *   2. otherwise a fingerprint of the canonicalized URL (tracking params
 *      stripped, www/scheme/trailing-slash normalized) — the same article
 *      arriving via two RSS feeds is one resource.
 *
 * Quality fields stay honest (§8.4): `linkReachability` is 'unknown' unless a
 * checker actually ran (metadata-listed 'verified' availability proves
 * nothing about the destination), and `contentSubstance` is 'unknown' until
 * a real assessment exists. Nothing here invents classifications.
 */
import { createHash } from 'node:crypto';
import { canonicalizeUrl, canonicalKeyOf, extractExternalIds } from './candidates.js';
import type { ExternalIds, StoredCandidate } from './schemas.js';

export type CanonicalLinkReachability = 'unknown' | 'unavailable' | 'reachable';

export interface CanonicalResource {
  canonicalId: string;
  kind: string;
  source: {
    provider: string;
    sourceId?: string;
    publisher?: string;
    author?: string;
    canonicalUrl: string;
    publishedAt?: string;
    fetchedAt?: string;
  };
  content: {
    title: string;
    description?: string;
  };
  classification: {
    topics: string[];
    modules: string[];
    difficulty: string;
    format: string;
  };
  quality: {
    sourceReputation: string;
    contentSubstance: 'unknown';
    linkReachability: CanonicalLinkReachability;
    lastCheckedAt: string | null;
  };
  provenance: {
    contentHash: string;
  };
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export interface CanonicalIdInput {
  provider?: string;
  providerItemId?: string;
  externalIds?: ExternalIds;
  canonicalUrl: string;
}

export function canonicalResourceId(input: CanonicalIdInput): string {
  const external: ExternalIds = {
    ...(input.externalIds || {}),
    ...extractExternalIds(String(input.canonicalUrl || ''), input.providerItemId),
  };
  if (external.doi) return `doi:${external.doi.toLowerCase()}`;
  if (external.arxivId) return `arxiv:${external.arxivId.toLowerCase()}`;
  if (external.repoFullName) return `github:${external.repoFullName.toLowerCase()}`;
  if (external.videoId) return `youtube:${external.videoId}`;
  const canonical = canonicalizeUrl(String(input.canonicalUrl || ''));
  if (canonical) return `url:${sha256(canonicalKeyOf(canonical)).slice(0, 24)}`;
  if (input.provider && input.providerItemId) return `${input.provider}:${input.providerItemId}`;
  return `url:${sha256(String(input.canonicalUrl || '').toLowerCase()).slice(0, 24)}`;
}

export function fromStoredCandidate(candidate: StoredCandidate): CanonicalResource {
  return {
    canonicalId: canonicalResourceId({
      provider: candidate.provider,
      providerItemId: candidate.providerItemId,
      externalIds: candidate.externalIds,
      canonicalUrl: candidate.canonicalUrl,
    }),
    kind: candidate.contentType,
    source: {
      provider: candidate.provider,
      sourceId: candidate.providerItemId,
      publisher: candidate.publisher,
      ...(candidate.author ? { author: candidate.author } : {}),
      canonicalUrl: candidate.canonicalUrl,
      ...(candidate.publishedAt ? { publishedAt: candidate.publishedAt } : {}),
      fetchedAt: candidate.lastCheckedAt,
    },
    content: {
      title: candidate.title,
      ...(candidate.description ? { description: candidate.description } : {}),
    },
    classification: {
      topics: [...(candidate.topics || [])],
      modules: [...(candidate.modules || [])],
      difficulty: candidate.difficulty || 'unknown',
      format: candidate.contentType,
    },
    quality: {
      sourceReputation: candidate.trustTier,
      contentSubstance: 'unknown',
      // availability 'verified' = metadata-listed only; never a link check.
      linkReachability: candidate.availability === 'unavailable' ? 'unavailable' : 'unknown',
      lastCheckedAt: null,
    },
    provenance: {
      // Fingerprint of canonical key + title (not a body hash — bodies are
      // not retained uniformly across pipelines).
      contentHash: sha256(`${candidate.canonicalKey}|${candidate.title}`),
    },
  };
}

/** Structural minimum of Craft's StoredFeedItem (avoids a hard coupling). */
export interface CraftFeedItemLike {
  id: string;
  canonicalUrl: string;
  url?: string;
  title: string;
  sourceId?: string;
  sourceName?: string;
  sourceKind?: string;
  summary?: string;
  tags?: string[];
  publishedAt?: string;
  fetchedAt?: string;
}

const CRAFT_KIND_BY_SOURCE_KIND: Record<string, string> = {
  arxiv: 'paper',
  github: 'repo',
  youtube: 'video',
  hn: 'article',
  lobsters: 'article',
  dev: 'article',
  rss: 'article',
  blog: 'article',
};

export function fromCraftFeedItem(item: CraftFeedItemLike): CanonicalResource {
  const sourceKind = String(item.sourceKind || 'rss').toLowerCase();
  const provider = ['rss', 'github', 'arxiv', 'youtube', 'search', 'curated'].includes(sourceKind) ? sourceKind : 'rss';
  const kind = CRAFT_KIND_BY_SOURCE_KIND[sourceKind] || 'article';
  const canonicalUrl = item.canonicalUrl || item.url || '';
  return {
    canonicalId: canonicalResourceId({ provider, canonicalUrl }),
    kind,
    source: {
      provider,
      sourceId: item.sourceId,
      publisher: item.sourceName,
      canonicalUrl,
      ...(item.publishedAt ? { publishedAt: item.publishedAt } : {}),
      ...(item.fetchedAt ? { fetchedAt: item.fetchedAt } : {}),
    },
    content: {
      title: item.title,
      ...(item.summary ? { description: item.summary } : {}),
    },
    classification: {
      topics: [...(item.tags || [])],
      modules: [],
      difficulty: 'unknown',
      format: kind,
    },
    quality: {
      sourceReputation: 'unknown',
      contentSubstance: 'unknown',
      linkReachability: 'unknown',
      lastCheckedAt: null,
    },
    provenance: {
      contentHash: sha256(`${canonicalKeyOf(canonicalizeUrl(canonicalUrl) || canonicalUrl)}|${item.title}`),
    },
  };
}

export function sameCanonicalResource(a: CanonicalResource, b: CanonicalResource): boolean {
  return a.canonicalId === b.canonicalId;
}

/**
 * URL dispatch by pattern + shared guarded-fetch helpers for providers.
 * User-supplied URLs always go through reader.ts guarded fetch
 * (SSRF DNS gate, per-hop redirect re-validation, byte caps) — the same
 * helper Part I uses for registry URLs, now also for user imports.
 */
import { canonicalizeUrl } from '../../discovery/candidates.js';
import type { DnsLookupFn } from '../../reader.js';
import type { SectionDraft, SourceCoverage } from '../schemas.js';
import { assertRobotsAllowedForImport, fetchBytesCapped, fetchTextCappedVia, validatePublicUrl, type GuardedFetchFn } from '../policy.js';

export type { GuardedFetchFn };

export type UrlFamily = 'github' | 'youtube' | 'arxiv' | 'web';

export function parseGithubRepoUrl(raw: string): { owner: string; repo: string; fullName: string } | null {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (!/^github\.com$/i.test(url.hostname)) return null;
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  const [owner, repoRaw] = parts;
  const repo = repoRaw.replace(/\.git$/, '');
  if (!/^[\w.-]{1,100}$/.test(owner) || !/^[\w.-]{1,100}$/.test(repo)) return null;
  return { owner, repo, fullName: `${owner}/${repo}` };
}

export function parseYoutubeVideoId(raw: string): string | null {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  const idFrom = (s: string | null) => (s && /^[\w-]{11}$/.test(s) ? s : null);
  if (host === 'youtu.be') return idFrom(url.pathname.split('/').filter(Boolean)[0] || null);
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') return idFrom(url.searchParams.get('v'));
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live' || parts[0] === 'v') return idFrom(parts[1] || null);
  }
  return null;
}

export function parseArxivId(raw: string): { id: string; version?: string } | null {
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (!/(^|\.)arxiv\.org$/i.test(url.hostname)) return null;
  const m = /\/(?:abs|pdf)\/([^/?#]+)/i.exec(url.pathname);
  if (!m) return null;
  let token = decodeURIComponent(m[1]).replace(/\.pdf$/i, '');
  let version: string | undefined;
  const vm = /(v\d+)$/i.exec(token);
  if (vm) { version = vm[1].toLowerCase(); token = token.slice(0, -vm[1].length); }
  const modern = /^\d{4}\.\d{4,5}$/.test(token);
  const legacy = /^[a-z][a-z0-9-]*(?:\.[a-z]{2})?\/\d{7}$/i.test(token);
  if (!modern && !legacy) return null;
  return { id: token.toLowerCase(), version };
}

export function classifyImportUrl(raw: string): UrlFamily {
  if (parseArxivId(raw)) return 'arxiv';
  if (parseGithubRepoUrl(raw)) return 'github';
  if (parseYoutubeVideoId(raw)) return 'youtube';
  return 'web';
}

export function canonicalWebUrl(raw: string): string | null {
  return canonicalizeUrl(raw);
}

export type ProviderFetchCtx = {
  fetchFn: GuardedFetchFn;
  lookupFn?: DnsLookupFn;
  fetchImpl?: typeof fetch;
};

export async function fetchViaGuarded(ctx: ProviderFetchCtx, url: string, maxBytes: number, opts: { headers?: Record<string, string>; timeoutMs?: number } = {}) {
  return fetchBytesCapped(ctx.fetchFn, url, maxBytes, { headers: opts.headers, timeoutMs: opts.timeoutMs, lookupFn: ctx.lookupFn, fetchImpl: ctx.fetchImpl });
}
export async function fetchTextViaGuarded(ctx: ProviderFetchCtx, url: string, maxBytes: number, opts: { headers?: Record<string, string>; timeoutMs?: number } = {}) {
  return fetchTextCappedVia(ctx.fetchFn, url, maxBytes, { headers: opts.headers, timeoutMs: opts.timeoutMs, lookupFn: ctx.lookupFn });
}

export { assertRobotsAllowedForImport, validatePublicUrl };

/** Common normalized draft a provider hands back to the service pipeline. */
export type ProviderDraft = {
  title: string;
  canonicalUrl?: string;
  mime: string;
  /** Original bytes to store (may be a manifest JSON for repo/video/arxiv-metadata). */
  storageBody?: Buffer;
  /** Pre-extracted sections when the provider owns extraction. */
  sections?: SectionDraft[];
  coverage?: SourceCoverage;
  warnings: string[];
  metadata: Record<string, unknown>;
  etag?: string;
};

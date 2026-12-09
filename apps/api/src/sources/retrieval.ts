/**
 * Lexical retrieval floor: term-frequency scoring with exact-phrase and
 * title/section bonuses. Permission filtering happens BEFORE scoring —
 * callers pass only chunks the owner may read, and retrieve() defensively
 * re-filters by owner + source ids. Embeddings are a documented optional
 * tier; this deterministic floor is what ships.
 */
import type { StoredChunk } from './schemas.js';
import { MAX_CHUNKS_RETRIEVED, RELEVANCE_FLOOR } from './schemas.js';

const STOPWORDS = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'is', 'are', 'what', 'how', 'why', 'does', 'do', 'can', 'this', 'that', 'with', 'for', 'on', 'it', 'as', 'be']);

export function tokenize(text: string): string[] {
  return String(text || '').toLowerCase().match(/[a-z0-9][a-z0-9_-]*/g) || [];
}

function queryTerms(query: string): string[] {
  const seen = new Set<string>();
  for (const t of tokenize(query)) if (t.length >= 2 && !STOPWORDS.has(t)) seen.add(t);
  return [...seen];
}

export function scoreChunk(query: string, chunk: Pick<StoredChunk, 'text' | 'sectionPath'>): number {
  const terms = queryTerms(query);
  if (!terms.length) return 0;
  const textLower = chunk.text.toLowerCase();
  const phrase = String(query || '').trim().toLowerCase().replace(/\s+/g, ' ');
  let score = 0;
  if (phrase.length >= 4 && textLower.includes(phrase)) score += 8;
  const pathText = (chunk.sectionPath || []).join(' ').toLowerCase();
  for (const term of terms) {
    let tf = 0;
    let idx = textLower.indexOf(term);
    while (idx >= 0 && tf < 50) { tf += 1; idx = textLower.indexOf(term, idx + term.length); }
    if (tf > 0) score += 1 + Math.log1p(tf);
    if (pathText && tokenize(pathText).includes(term)) score += 1.5;
  }
  return score;
}

export type ScoredChunk = { chunk: StoredChunk; score: number };

export function retrieveLexical(
  chunks: StoredChunk[],
  query: string,
  opts: { ownerId: string; sourceIds: string[]; topK?: number; floor?: number } = {} as any,
): ScoredChunk[] {
  const topK = Math.min(Math.max(opts.topK ?? MAX_CHUNKS_RETRIEVED, 1), MAX_CHUNKS_RETRIEVED);
  const floor = opts.floor ?? RELEVANCE_FLOOR;
  const allowedSources = new Set(opts.sourceIds || []);
  const permitted = chunks.filter((c) => c.ownerId === opts.ownerId && allowedSources.has(c.sourceId));
  return permitted
    .map((chunk) => ({ chunk, score: scoreChunk(query, chunk) }))
    .filter((r) => r.score >= floor)
    .sort((a, b) => b.score - a.score || a.chunk.index - b.chunk.index)
    .slice(0, topK);
}

/** Spread-pick chunks across sections for transformation context. */
export function spreadChunks(chunks: StoredChunk[], limit = MAX_CHUNKS_RETRIEVED): StoredChunk[] {
  if (chunks.length <= limit) return chunks;
  const bySection = new Map<number, StoredChunk[]>();
  for (const c of chunks) {
    const arr = bySection.get(c.sectionIndex) || [];
    arr.push(c);
    bySection.set(c.sectionIndex, arr);
  }
  const picked: StoredChunk[] = [];
  let round = 0;
  while (picked.length < limit) {
    let progressed = false;
    for (const arr of bySection.values()) {
      if (picked.length >= limit) break;
      const next = arr[round];
      if (next) { picked.push(next); progressed = true; }
    }
    if (!progressed) break;
    round += 1;
  }
  return picked.sort((a, b) => a.index - b.index);
}

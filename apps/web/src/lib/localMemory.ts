/**
 * Client-side hybrid memory (Phase 1): the server's `agent_memories` rows
 * mirrored into IndexedDB (`eduswarm_memory_v1`) so retrieval is local and
 * fast (<5ms) even on a 2 GB phone.
 *
 * Tier 1 (universal, zero model download — always available):
 *   BM25 keyword score + curriculum-topic match + 1-hop Causal Misconception
 *   DAG traversal (parents via `causedByIds`, children via reverse edges).
 * Tier 2 (only when `navigator.deviceMemory >= 4`): lazily load a quantized
 *   `Xenova/all-MiniLM-L6-v2` via `@huggingface/transformers` in the
 *   background and cache float32 embeddings in IndexedDB; semantic cosine
 *   then blends into the score. Any failure silently keeps Tier 1.
 *
 * The pure scoring core (`retrieveMemories`, `bm25Score`, `expandDagNeighbors`)
 * is storage-free and unit-tested; the IndexedDB wrapper degrades to an
 * in-memory map everywhere IndexedDB is unavailable (private mode, tests).
 */
/** Mirror of `AgentMemory` in packages/contracts/agentAwareness.ts. */
export interface AgentMemory {
  id: string;
  ownerId: string;
  kind: 'preference' | 'project' | 'analogy' | 'misconception' | 'goal';
  summary: string;
  invariantBroken?: string;
  relatedTopics: string[];
  causedByIds: string[];
  confidence: number;
  occurrences: number;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export const MEMORY_DB_NAME = 'eduswarm_memory_v1';
const MEMORY_STORE = 'memories';
const EMBEDDING_STORE = 'embeddings';

export interface MemoryQuery {
  query?: string;
  topicId?: string;
  limit?: number;
  /** Memory ids the learner detached for this turn (Awareness Strip ×). */
  excludeIds?: string[];
}

/* ------------------------------------------------------------ tokenizing */

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'any', 'can', 'has', 'her', 'was', 'one',
  'our', 'out', 'day', 'get', 'has', 'him', 'how', 'man', 'new', 'now', 'old', 'see', 'two',
  'way', 'who', 'boy', 'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use', 'with', 'what',
  'when', 'where', 'why', 'this', 'that', 'from', 'have', 'will', 'your', 'about', 'which',
  'does', 'done', 'into', 'than', 'then', 'them', 'they', 'been', 'were', 'each',
]);

export function tokenizeMemoryText(text: string): string[] {
  return (String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter((word) => word.length >= 2 && !STOP_WORDS.has(word));
}

function memoryText(memory: AgentMemory): string {
  return `${memory.summary || ''} ${memory.invariantBroken || ''} ${memory.kind || ''} ${(memory.relatedTopics || []).join(' ')}`;
}

/** BM25 over the memory corpus (k1=1.2, b=0.75), avg-length normalized. */
export function bm25Score(query: string, memory: AgentMemory, corpus: AgentMemory[]): number {
  const terms = [...new Set(tokenizeMemoryText(query))];
  if (!terms.length || !corpus.length) return 0;
  const docs = corpus.map((entry) => tokenizeMemoryText(memoryText(entry)));
  const avgLength = docs.reduce((sum, doc) => sum + doc.length, 0) / Math.max(1, docs.length) || 1;
  const termIds = new Map<string, number>();
  for (const doc of docs) for (const term of doc) termIds.set(term, (termIds.get(term) || 0) + 1);
  const docTerms = tokenizeMemoryText(memoryText(memory));
  const termFreq = new Map<string, number>();
  for (const term of docTerms) termFreq.set(term, (termFreq.get(term) || 0) + 1);
  const k1 = 1.2;
  const b = 0.75;
  let score = 0;
  for (const term of terms) {
    const freq = termFreq.get(term) || 0;
    if (!freq) continue;
    const df = termIds.get(term) || 0;
    const idf = Math.log(1 + (corpus.length - df + 0.5) / (df + 0.5));
    const denom = freq + k1 * (1 - b + (b * docTerms.length) / avgLength);
    score += idf * ((freq * (k1 + 1)) / denom);
  }
  return score;
}

/** 1-hop Causal DAG neighbors: parents (`causedByIds`) + children. */
export function expandDagNeighbors(seeds: AgentMemory[], corpus: AgentMemory[]): AgentMemory[] {
  const byId = new Map(corpus.map((m) => [m.id, m]));
  const out = new Map<string, AgentMemory>();
  const seedIds = new Set(seeds.map((m) => m.id));
  for (const seed of seeds) {
    for (const parentId of seed.causedByIds || []) {
      const parent = byId.get(parentId);
      if (parent && !seedIds.has(parent.id)) out.set(parent.id, parent);
    }
  }
  for (const candidate of corpus) {
    if (seedIds.has(candidate.id) || out.has(candidate.id)) continue;
    if ((candidate.causedByIds || []).some((id) => seedIds.has(id))) out.set(candidate.id, candidate);
  }
  return [...out.values()];
}

/** Hybrid retrieval: BM25 + topic boost + pin/confidence, then DAG expansion. */
export function retrieveMemories(corpus: AgentMemory[], query: MemoryQuery = {}): AgentMemory[] {
  const limit = Math.max(1, Math.min(24, query.limit || 6));
  const excluded = new Set(query.excludeIds || []);
  const pool = (corpus || []).filter((m) => m && m.id && !excluded.has(m.id));
  if (!pool.length) return [];
  const scored = pool.map((memory) => {
    let score = bm25Score(query.query || '', memory, pool) * 10;
    if (query.topicId && (memory.relatedTopics || []).includes(query.topicId)) score += 40;
    if (memory.pinned) score += 8;
    score += Math.round((Number(memory.confidence) || 0) * 3);
    return { memory, score };
  });
  const hasSignal = scored.some((entry) => entry.score > 0);
  if (!hasSignal) {
    // No query/topic signal: most-recent pinned-first (the inspector order).
    return [...pool].sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, limit);
  }
  scored.sort((a, b) => b.score - a.score);
  const picked = new Map<string, AgentMemory>();
  for (const entry of scored) {
    if (entry.score <= 0 && picked.size >= limit) break;
    if (picked.size < limit) picked.set(entry.memory.id, entry.memory);
  }
  for (const neighbor of expandDagNeighbors([...picked.values()], pool)) {
    if (picked.size >= limit + 3) break;
    picked.set(neighbor.id, neighbor);
  }
  return [...picked.values()];
}

/* ------------------------------------------------------- IndexedDB mirror */

let memoryBacking = new Map<string, AgentMemory>();
let embeddingBacking = new Map<string, number[]>();

type IdbHandle = {
  db: IDBDatabase | null;
  ready: Promise<void>;
};

let handlePromise: Promise<IdbHandle> | null = null;

function openDb(): Promise<IdbHandle> {
  if (handlePromise) return handlePromise;
  handlePromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve({ db: null, ready: Promise.resolve() }); return; }
    try {
      const request = indexedDB.open(MEMORY_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(MEMORY_STORE)) db.createObjectStore(MEMORY_STORE, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(EMBEDDING_STORE)) db.createObjectStore(EMBEDDING_STORE, { keyPath: 'id' });
      };
      request.onsuccess = () => resolve({ db: request.result, ready: Promise.resolve() });
      request.onerror = () => resolve({ db: null, ready: Promise.resolve() });
    } catch {
      resolve({ db: null, ready: Promise.resolve() });
    }
  });
  return handlePromise;
}

function idbRequest<T>(db: IDBDatabase, store: string, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const req = run(db.transaction(store, 'readwrite').objectStore(store));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

/** Replace the local mirror wholesale (server is source of truth). */
export async function replaceLocalMemories(memories: AgentMemory[]): Promise<void> {
  memoryBacking = new Map((memories || []).filter((m) => m?.id).map((m) => [m.id, m]));
  const { db } = await openDb();
  if (!db) return;
  await idbRequest(db, MEMORY_STORE, (s) => s.clear());
  for (const memory of memoryBacking.values()) await idbRequest(db, MEMORY_STORE, (s) => s.put(memory));
}

export async function loadLocalMemories(): Promise<AgentMemory[]> {
  const { db } = await openDb();
  if (!db) return [...memoryBacking.values()];
  const rows = await idbRequest<AgentMemory[]>(db, MEMORY_STORE, (s) => s.getAll());
  if (rows?.length) memoryBacking = new Map(rows.map((m) => [m.id, m]));
  return [...memoryBacking.values()];
}

export async function upsertLocalMemory(memory: AgentMemory): Promise<void> {
  if (!memory?.id) return;
  memoryBacking.set(memory.id, memory);
  const { db } = await openDb();
  if (db) await idbRequest(db, MEMORY_STORE, (s) => s.put(memory));
}

export async function deleteLocalMemory(id: string): Promise<void> {
  memoryBacking.delete(id);
  const { db } = await openDb();
  if (db) await idbRequest(db, MEMORY_STORE, (s) => s.delete(id));
}

/** Synchronous mirror read for keystroke-time retrieval (no IDB round-trip). */
export function cachedMemories(): AgentMemory[] {
  return [...memoryBacking.values()];
}

/* ---------------------------------------------------- Tier 2 (semantic) */

export type SemanticIndexState = { available: boolean; deviceMemoryGb: number | null };

let semanticPipeline: ((text: string) => Promise<{ data: ArrayLike<number> }>) | null = null;
let semanticLoading: Promise<boolean> | null = null;

/**
 * Best-effort lazy embedder. Loads `Xenova/all-MiniLM-L6-v2` (quantized,
 * background) only on devices reporting >=4 GB. The package is optional at
 * build time: a variable-specifier dynamic import keeps Tier 1 authoritative
 * when it is absent, and every failure resolves unavailable.
 */
export async function loadSemanticEmbedder(): Promise<SemanticIndexState> {
  const deviceMemory = typeof navigator !== 'undefined' ? (navigator as { deviceMemory?: number }).deviceMemory ?? null : null;
  if (deviceMemory !== null && deviceMemory < 4) return { available: false, deviceMemoryGb: deviceMemory };
  if (semanticPipeline) return { available: true, deviceMemoryGb: deviceMemory };
  if (!semanticLoading) {
    semanticLoading = (async () => {
      try {
        const specifier = '@huggingface/transformers';
        const mod: any = await import(/* @vite-ignore */ specifier);
        const pipeline = mod.pipeline;
        if (typeof pipeline !== 'function') return false;
        semanticPipeline = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { quantized: true });
        return true;
      } catch {
        return false;
      }
    })();
  }
  const available = await semanticLoading;
  return { available, deviceMemoryGb: deviceMemory };
}

export async function embedMemoryTexts(texts: string[]): Promise<number[][]> {
  const state = await loadSemanticEmbedder();
  if (!state.available || !semanticPipeline) return [];
  const vectors: number[][] = [];
  for (const text of texts) {
    try {
      const cached = embeddingBacking.get(text);
      if (cached) { vectors.push(cached); continue; }
      const output = await semanticPipeline(text);
      const vector = Array.from(output.data as ArrayLike<number>);
      embeddingBacking.set(text, vector);
      vectors.push(vector);
    } catch {
      vectors.push([]);
    }
  }
  return vectors;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0; let normA = 0; let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom ? dot / denom : 0;
}

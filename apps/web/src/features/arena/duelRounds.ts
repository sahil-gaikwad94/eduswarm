/**
 * Friendly Duel round loading (network half of the deal).
 *
 * Fetches the three public pools for a world once, normalizes them, and hands
 * them to the pure dealer in duelDeal.ts. Only signed-in learners see
 * peer-authored flaw cards, so the flaw pool is restricted to the shared seed
 * pack: both players must see the exact same pool.
 */
import { apiGet } from '../../lib/api';
import type { DuelParams, DuelWorld } from './duelParams';
import { dealRounds, type DuelPools, type DuelRound } from './duelDeal';

export * from './duelDeal';

type CatalogItem = { id: string; question: string; options: string[]; kind?: 'mcq' | 'msq'; subject?: string; topic?: string };
type FlawItem = { id: string; title: string; lines: string[]; topicId?: string; kind?: string; diagnoses?: Array<{ id: string; label: string }> };
type TraceItem = { id: string; title: string; language: string; code: string; breakpointLine: number; options: string[] };

const poolCache = new Map<DuelWorld, Promise<DuelPools>>();

async function fetchPools(world: DuelWorld): Promise<DuelPools> {
  // source=all is mandatory: omitting it defaults to gate-pyq for gate-cs.
  const [catalog, flaws, traces] = await Promise.all([
    apiGet(`/api/quiz/catalog?course=${encodeURIComponent(world)}&source=all`),
    apiGet(`/api/agora/flaws?goal=${encodeURIComponent(world)}`),
    apiGet(`/api/arena/traces?goal=${encodeURIComponent(world)}`),
  ]);
  const concept: DuelRound[] = ((catalog.questions || []) as CatalogItem[])
    .filter((item) => item && typeof item.id === 'string' && Array.isArray(item.options) && item.options.length >= 2)
    .map((item) => ({
      type: 'concept' as const,
      id: item.id,
      question: String(item.question || ''),
      options: item.options,
      kind: item.kind === 'msq' ? 'msq' as const : 'mcq' as const,
      subject: String(item.subject || 'General'),
      topic: String(item.topic || ''),
    }));
  const flaw: DuelRound[] = ((flaws.flaws || []) as FlawItem[])
    .filter((item) => item && item.kind === 'seed' && Array.isArray(item.lines) && item.lines.length > 0)
    .map((item) => ({
      type: 'flaw' as const,
      id: item.id,
      title: String(item.title || 'Find the bug'),
      lines: item.lines,
      topicId: String(item.topicId || ''),
      diagnoses: (item.diagnoses || []).map((diagnosis) => ({ id: String(diagnosis.id), label: String(diagnosis.label) })),
    }));
  const trace: DuelRound[] = ((traces.traces || []) as TraceItem[])
    .filter((item) => item && typeof item.id === 'string' && Array.isArray(item.options) && typeof item.code === 'string')
    .map((item) => ({
      type: 'trace' as const,
      id: item.id,
      title: String(item.title || 'Predict the output'),
      language: String(item.language || 'python'),
      code: item.code,
      breakpointLine: Number(item.breakpointLine) || 1,
      options: item.options,
    }));
  const byId = (a: DuelRound, b: DuelRound) => a.id.localeCompare(b.id);
  return { concept: concept.sort(byId), flaw: flaw.sort(byId), trace: trace.sort(byId) };
}

export function loadPools(world: DuelWorld): Promise<DuelPools> {
  let pending = poolCache.get(world);
  if (!pending) {
    pending = fetchPools(world).catch((error) => { poolCache.delete(world); throw error; });
    poolCache.set(world, pending);
  }
  return pending;
}

/** Test hook: forget cached pools (a new world dataset in the same tab). */
export function clearDuelPoolCache(): void {
  poolCache.clear();
}

/** Build the 5 deterministic rounds for a duel link. */
export async function loadDuelRounds(link: Pick<DuelParams, 'seed' | 'w' | 'f'>): Promise<DuelRound[]> {
  const pools = await loadPools(link.w);
  return dealRounds(pools, link);
}

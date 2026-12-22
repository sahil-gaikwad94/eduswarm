/**
 * `?duel=` deep-link parsing for incoming Friendly Duel links.
 *
 * Only the canonical World IDs are accepted; unknown values fall back to
 * 'gate-cs'. Parsing is pure so App.tsx can call it inside a useState
 * initializer (never useMemo — history.replaceState does not re-render).
 */
export type DuelFormat = 'mixed' | 'flaw' | 'trace' | 'concept';
export type DuelPace = 'chill' | 'blitz';
export type DuelWorld = 'gate-cs' | 'web-dev' | 'ai-ml';

export type DuelParams = {
  seed: string;
  w: DuelWorld;
  f: DuelFormat;
  p: DuelPace;
  b?: string;
};

const WORLDS: DuelWorld[] = ['gate-cs', 'web-dev', 'ai-ml'];
const FORMATS: DuelFormat[] = ['mixed', 'flaw', 'trace', 'concept'];

export function parseDuelParams(search: string): DuelParams | null {
  let query: URLSearchParams;
  try { query = new URLSearchParams(search); } catch { return null; }
  if (!query.has('duel')) return null;
  const seed = String(query.get('duel') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (!seed) return null;
  const rawWorld = query.get('w');
  const w = WORLDS.includes(rawWorld as DuelWorld) ? (rawWorld as DuelWorld) : 'gate-cs';
  const rawFormat = query.get('f');
  const f = FORMATS.includes(rawFormat as DuelFormat) ? (rawFormat as DuelFormat) : 'mixed';
  const p: DuelPace = query.get('p') === 'chill' ? 'chill' : 'blitz';
  const b = String(query.get('b') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
  return { seed, w, f, p, ...(b ? { b } : {}) };
}

/** Remove `duel` (and its companion params) from the address bar. */
export function stripDuelParam(): void {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('duel')) return;
    url.searchParams.delete('duel');
    url.searchParams.delete('w');
    url.searchParams.delete('f');
    url.searchParams.delete('p');
    url.searchParams.delete('b');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  } catch { /* non-browser */ }
}

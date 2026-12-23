/**
 * Friendly Duel determinism (Phase 2B, Step 5).
 *
 * Both the sender and the receiver fetch the SAME public pools, sort them by
 * id, and drive one `mulberry32` stream from `hash(seed, world, format)`.
 * Nothing here touches the network or the store: a duel link is pure data.
 */

/** FNV-1a 32-bit hash over the joined parts (stable across engines). */
export function hashSeed(...parts: Array<string | number>): number {
  let hash = 2166136261 >>> 0;
  const text = parts.join('|');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Small fast deterministic PRNG (public domain, Tommy Ettinger). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates driven by an injected stream (never Math.random). */
export function seededShuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Deterministic pick of `count` items for a seed. */
export function seededPick<T>(items: T[], count: number, ...seedParts: Array<string | number>): T[] {
  return seededShuffle(items, mulberry32(hashSeed(...seedParts))).slice(0, count);
}

/** 4-char invite seed without ambiguous characters (no 0/O, 1/I). */
const SEED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function generateDuelSeed(): string {
  let out = '';
  const cryptoObj = typeof crypto !== 'undefined' ? crypto : undefined;
  if (cryptoObj?.getRandomValues) {
    const bytes = cryptoObj.getRandomValues(new Uint8Array(4));
    for (const byte of bytes) out += SEED_ALPHABET[byte % SEED_ALPHABET.length];
    return out;
  }
  for (let i = 0; i < 4; i += 1) out += SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
  return out;
}

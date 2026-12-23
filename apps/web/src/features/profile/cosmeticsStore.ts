/**
 * One cosmetics wallet shared by the Profile page, the Atelier and the Topbar.
 *
 * The payload is fetched at most once per session (unless invalidated) and
 * every component subscribes through `useSyncExternalStore`, so equipping a
 * frame in the Atelier updates the Topbar totem and the hero together.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { apiGet, apiPatch } from '../../lib/api';
import type { CosmeticsPayload } from './types';

let cache: CosmeticsPayload | null = null;
let cacheOwner: string | null = null;
let inflight: Promise<CosmeticsPayload | null> | null = null;
let failed = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function getCachedCosmetics(): CosmeticsPayload | null {
  return cache;
}

export function setCosmetics(payload: CosmeticsPayload | null): void {
  cache = payload;
  emit();
}

export function subscribeCosmetics(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Fetch the wallet once. `force` bypasses the cache after a mutation. */
export function loadCosmetics(force = false): Promise<CosmeticsPayload | null> {
  if (!force && cache) return Promise.resolve(cache);
  if (!force && failed) return Promise.resolve(null);
  if (!force && inflight) return inflight;
  const run = apiGet('/api/profile/cosmetics')
    .then((data: CosmeticsPayload) => {
      cache = data;
      failed = false;
      emit();
      return data;
    })
    .catch(() => {
      failed = true;
      return cache;
    })
    .finally(() => { inflight = null; });
  inflight = run;
  return run;
}

/** PATCH a customization and merge the server's answer into the cache. */
export async function customizeCosmetics(patch: Record<string, unknown>): Promise<CosmeticsPayload | null> {
  const data = await apiPatch('/api/profile/customize', patch);
  if (cache) {
    cache = {
      ...cache,
      ...(data?.equipped ? { equipped: data.equipped } : {}),
      ...(data?.streakTotem ? { streakTotem: data.streakTotem } : {}),
      ...(data?.dropNotify !== undefined ? { dropNotify: Boolean(data.dropNotify) } : {}),
      ...(Array.isArray(data?.statGrid) ? { statGrid: data.statGrid } : {}),
      ...(Array.isArray(data?.pinnedMedals) ? { pinnedMedals: data.pinnedMedals } : {}),
    };
    emit();
  }
  return cache;
}

/**
 * Equip in 0ms: paint the new choice synchronously, then reconcile with the
 * server. A rejected patch rolls every field back to the previous wallet.
 */
export async function equipOptimistic(patch: Record<string, unknown>): Promise<CosmeticsPayload | null> {
  const previous = cache;
  if (cache) {
    cache = {
      ...cache,
      ...(patch.equipped ? { equipped: { ...cache.equipped, ...(patch.equipped as Partial<CosmeticsPayload['equipped']>) } } : {}),
      ...(patch.streakTotem ? { streakTotem: patch.streakTotem as CosmeticsPayload['streakTotem'] } : {}),
      ...(patch.dropNotify !== undefined ? { dropNotify: Boolean(patch.dropNotify) } : {}),
      ...(Array.isArray(patch.statGrid) ? { statGrid: patch.statGrid as string[] } : {}),
      ...(Array.isArray(patch.pinnedMedals) ? { pinnedMedals: patch.pinnedMedals as string[] } : {}),
    };
    emit();
  }
  try {
    return await customizeCosmetics(patch);
  } catch (error) {
    cache = previous;
    emit();
    throw error;
  }
}

/** Called on sign-out so the next account never sees the previous wallet. */
/** Drop the wallet after a claim/unlock or an account switch; subscribers refetch. */
export function invalidateCosmetics(): void {
  cache = null;
  failed = false;
  inflight = null;
  emit();
}

export function resetCosmetics(): void {
  cache = null;
  cacheOwner = null;
  inflight = null;
  failed = false;
  emit();
}

export function useCosmetics(enabled = true, ownerKey?: string | null): CosmeticsPayload | null {
  const snapshot = useSyncExternalStore(subscribeCosmetics, getCachedCosmetics, () => null);
  const empty = snapshot === null;
  useEffect(() => {
    if (!enabled) return;
    if (ownerKey && cacheOwner !== ownerKey) {
      // Never show account A's frames, titles or Sparks to account B.
      cacheOwner = ownerKey;
      cache = null;
      failed = false;
      inflight = null;
      emit();
      return;
    }
    void loadCosmetics();
  }, [enabled, ownerKey, empty]);
  return enabled ? snapshot : null;
}

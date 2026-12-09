/**
 * Legacy reading-list migration (`eduswarm.readingList` → account saves).
 * Per-user flag so one account's outcome never marks another's done; the
 * flag is set only after the server confirms, so failures can retry.
 */
import { apiPost } from './api';

export const READLIST_KEY = 'eduswarm.readingList';

export function migratedFlagKey(userId: string): string {
  return `eduswarm.discoverMigrated:${userId}`;
}

/** Legacy ids still on this device; corrupt JSON is cleared once and read as empty. */
export function readLegacySaveIds(): string[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(READLIST_KEY); } catch { return []; }
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch (e) {
    console.warn('[discover] legacy reading list corrupt; clearing it', e);
    try { localStorage.removeItem(READLIST_KEY); } catch { /* private mode */ }
    return [];
  }
}

export function removeLegacySaveId(id: string): void {
  try {
    const next = readLegacySaveIds().filter((v) => v !== id);
    localStorage.setItem(READLIST_KEY, JSON.stringify(next));
  } catch { /* private mode */ }
}

export type MigrationOutcome =
  | { kind: 'migrated'; migrated: number; skipped: number }
  | { kind: 'skipped' }
  | { kind: 'error'; message: string };

const inFlight = new Map<string, Promise<MigrationOutcome>>();

export function migrateLegacySaves(userId: string): Promise<MigrationOutcome> {
  if (!userId) return Promise.resolve({ kind: 'skipped' });
  const pending = inFlight.get(userId);
  if (pending) return pending;
  const run = (async (): Promise<MigrationOutcome> => {
    try {
      if (localStorage.getItem(migratedFlagKey(userId))) return { kind: 'skipped' };
    } catch { /* storage unavailable: still try the migration */ }
    const ids = readLegacySaveIds().slice(0, 500);
    if (!ids.length) {
      try { localStorage.setItem(migratedFlagKey(userId), '1'); } catch { /* private mode */ }
      return { kind: 'migrated', migrated: 0, skipped: 0 };
    }
    try {
      const data = await apiPost('/api/discover/migrate-saved', { ids }) as { migrated: number; skipped: number };
      try { localStorage.setItem(migratedFlagKey(userId), '1'); } catch { /* private mode */ }
      return { kind: 'migrated', migrated: Number(data?.migrated || 0), skipped: Number(data?.skipped || 0) };
    } catch (e) {
      return { kind: 'error', message: (e as Error)?.message || 'Saved reads could not be imported from this device.' };
    }
  })();
  inFlight.set(userId, run);
  void run.finally(() => inFlight.delete(userId)).catch(() => undefined);
  return run;
}

/**
 * IndexedDB offline mirror (Sprint 4): lesson packs and the FSRS due queue,
 * written whenever the network answers, read when it doesn't. There is NO
 * service-worker runtime cache for authed learner payloads (item 1: Workbox
 * keys by URL, so a shared browser would leak one account's pack to the
 * next) — this owner-keyed store is the only offline fallback, and every
 * key carries the owner id (`${ownerId}:${topicId}` / snapshot ownerId).
 *
 * No dependency: a tiny promise wrapper over the IDB API. Every operation is
 * best-effort — private-mode browsers that deny storage just skip caching.
 */

const DB_NAME = 'eduswarm-offline';
// v2 adds the immutable `editions` store (audit P1/P4): the latest pack key is
// only a projection; every edition keeps its own id + metadata.
const DB_VERSION = 2;

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('packs')) db.createObjectStore('packs', { keyPath: 'topicId' });
      if (!db.objectStoreNames.contains('snapshots')) db.createObjectStore('snapshots', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('editions')) db.createObjectStore('editions', { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

async function withStore<T>(storeName: string, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, mode);
      const request = run(tx.objectStore(storeName));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function packKey(ownerId: string, topicId: string): string {
  return `${ownerId || 'guest'}:${topicId}`;
}

export async function savePack(ownerId: string, topicId: string, pack: unknown): Promise<void> {
  if (!topicId || !pack) return;
  const key = packKey(ownerId, topicId);
  const editionId = String((pack as any)?.editionId || (pack as any)?.edition?.editionId || (pack as any)?.edition?.edition_id || '');
  await withStore('packs', 'readwrite', (store) =>
    store.put({ topicId: key, ownerId: ownerId || 'guest', packTopicId: topicId, pack, editionId: editionId || null, savedAt: Date.now() }) as IDBRequest<any>);
  if (editionId) await saveEditionPack(ownerId, topicId, pack);
}

/** One immutable offline edition row (audit P1/P4): metadata + its pack. */
export type OfflineEdition = {
  key: string; ownerId: string; topicId: string; editionId: string;
  version: number; kind?: string; metadata: Record<string, unknown>;
  pack: unknown; savedAt: number;
};

function editionKey(ownerId: string, editionId: string): string {
  return `${ownerId || 'guest'}:${editionId}`;
}

async function loadEditionRow(ownerId: string, editionId: string): Promise<OfflineEdition | null> {
  return await withStore<OfflineEdition>('editions', 'readonly', (store) => store.get(editionKey(ownerId, editionId)) as IDBRequest<any>);
}

/** Persist the pack's edition under its own key and point the topic at it. */
export async function saveEditionPack(ownerId: string, topicId: string, pack: unknown): Promise<void> {
  const edition = (pack as any)?.edition || {};
  const editionId = String((pack as any)?.editionId || edition.editionId || edition.edition_id || '');
  if (!topicId || !pack || !editionId) return;
  const row: OfflineEdition = {
    key: editionKey(ownerId, editionId),
    ownerId: ownerId || 'guest', topicId, editionId,
    version: Number((pack as any)?.version ?? edition.version ?? 0) || 0,
    kind: edition.kind,
    metadata: edition,
    pack,
    savedAt: Date.now(),
  };
  await withStore('editions', 'readwrite', (store) => store.put(row) as IDBRequest<any>);
  await withStore('snapshots', 'readwrite', (store) =>
    store.put({ key: snapshotKey(ownerId, `edition-active:${topicId}`), ownerId: ownerId || 'guest', payload: editionId, savedAt: Date.now() }) as IDBRequest<any>);
}

export async function listEditionPacks(ownerId: string, topicId: string): Promise<OfflineEdition[]> {
  const rows = (await withStore<OfflineEdition[]>('editions', 'readonly', (store) => store.getAll() as IDBRequest<any>)) || [];
  return rows
    .filter((row) => row.ownerId === (ownerId || 'guest') && row.topicId === topicId)
    .sort((a, b) => b.version - a.version);
}

export async function loadActiveEditionId(ownerId: string, topicId: string): Promise<string | null> {
  const row: any = await withStore<any>('snapshots', 'readonly', (store) => store.get(snapshotKey(ownerId, `edition-active:${topicId}`)));
  if (!row || (row.ownerId || 'guest') !== (ownerId || 'guest')) return null;
  return typeof row.payload === 'string' ? row.payload : null;
}

/** Restore an older offline edition as the active pack (rollback). */
export async function activateEditionPack(ownerId: string, topicId: string, editionId: string): Promise<unknown | null> {
  const row = await loadEditionRow(ownerId, editionId);
  if (!row || row.topicId !== topicId) return null;
  await withStore('packs', 'readwrite', (store) =>
    store.put({ topicId: packKey(ownerId, topicId), ownerId: ownerId || 'guest', packTopicId: topicId, pack: row.pack, editionId, savedAt: Date.now() }) as IDBRequest<any>);
  await withStore('snapshots', 'readwrite', (store) =>
    store.put({ key: snapshotKey(ownerId, `edition-active:${topicId}`), ownerId: ownerId || 'guest', payload: editionId, savedAt: Date.now() }) as IDBRequest<any>);
  return row.pack;
}

export async function loadPack<T = any>(ownerId: string, topicId: string): Promise<T | null> {
  const key = packKey(ownerId, topicId);
  const row: any = await withStore<any>('packs', 'readonly', (store) => store.get(key));
  if (row) return (row.pack as T) ?? null;
  // Legacy unkeyed packs (pre-owner partitioning) are ignored AND deleted so
  // a previous account's chapter can never resurface under a new owner.
  try {
    await withStore('packs', 'readwrite', (store) => store.delete(topicId) as IDBRequest<any>);
  } catch { /* best-effort */ }
  return null;
}

export async function saveDueSnapshot(payload: unknown, ownerId: string): Promise<void> {
  await withStore('snapshots', 'readwrite', (store) =>
    store.put({ key: 'due-queue', ownerId: ownerId || 'guest', payload, savedAt: Date.now() }) as IDBRequest<any>);
}

export async function loadDueSnapshot<T = any>(ownerId: string): Promise<T | null> {
  const row: any = await withStore<any>('snapshots', 'readonly', (store) => store.get('due-queue'));
  if (!row || (row.ownerId || 'guest') !== (ownerId || 'guest')) return null;
  return (row?.payload as T) ?? null;
}

function snapshotKey(ownerId: string, name: string): string {
  return `${ownerId || 'guest'}:${name}`;
}

/** Last ready discovery edition + saved list, for offline rendering.
 *  Owner-keyed (`${ownerId}:discover-feed`): another account's snapshot on
 *  a shared browser is unreachable, not just checked after the fact. */
export async function saveDiscoverSnapshot(payload: unknown, ownerId: string): Promise<void> {
  const key = snapshotKey(ownerId, 'discover-feed');
  await withStore('snapshots', 'readwrite', (store) =>
    store.put({ key, ownerId: ownerId || 'guest', payload, savedAt: Date.now() }) as IDBRequest<any>);
}

export async function loadDiscoverSnapshot<T = any>(ownerId: string): Promise<T | null> {
  const row: any = await withStore<any>('snapshots', 'readonly', (store) => store.get(snapshotKey(ownerId, 'discover-feed')));
  if (!row || (row.ownerId || 'guest') !== (ownerId || 'guest')) return null;
  return (row?.payload as T) ?? null;
}

/** Drop one owner's discover-feed snapshot (sign-out: never show one account's copy to the next). */
export async function clearDiscoverSnapshot(ownerId?: string): Promise<void> {
  try {
    await withStore('snapshots', 'readwrite', (store) => store.delete(snapshotKey(ownerId || '', 'discover-feed')) as IDBRequest<any>);
    await withStore('snapshots', 'readwrite', (store) => store.delete('discover-feed') as IDBRequest<any>);
  } catch { /* best-effort */ }
}

/** Source Library list snapshot for offline rendering (owner-keyed like discover). */
export async function saveSourcesSnapshot(payload: unknown, ownerId: string): Promise<void> {
  const key = snapshotKey(ownerId, 'sources-list');
  await withStore('snapshots', 'readwrite', (store) =>
    store.put({ key, ownerId: ownerId || 'guest', payload, savedAt: Date.now() }) as IDBRequest<any>);
}

export async function loadSourcesSnapshot<T = any>(ownerId: string): Promise<T | null> {
  const row: any = await withStore<any>('snapshots', 'readonly', (store) => store.get(snapshotKey(ownerId, 'sources-list')));
  if (!row || (row.ownerId || 'guest') !== (ownerId || 'guest')) return null;
  return (row?.payload as T) ?? null;
}

export async function clearSourcesSnapshot(ownerId?: string): Promise<void> {
  try {
    await withStore('snapshots', 'readwrite', (store) => store.delete(snapshotKey(ownerId || '', 'sources-list')) as IDBRequest<any>);
    await withStore('snapshots', 'readwrite', (store) => store.delete('sources-list') as IDBRequest<any>);
  } catch { /* best-effort */ }
}

/** Wipe the whole offline DB (packs + every snapshot incl. due queue).
 *  Sign-out hygiene (item 1): no other account may inherit local copies. */
export async function clearLearnerOffline(): Promise<void> {
  await clearDiscoverSnapshot().catch(() => undefined);
  await clearSourcesSnapshot().catch(() => undefined);
  await new Promise<void>((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') { resolve(); return; }
      const request = indexedDB.deleteDatabase(DB_NAME);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    } catch { resolve(); }
  });
}

/** Sign-out hygiene: wipe every service-worker cache + the whole IDB offline
 *  DB (packs, due snapshot, discover/sources snapshots). Best-effort. */
export async function clearSignOutCaches(): Promise<void> {
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys().catch(() => [] as string[]);
      await Promise.all(keys.map((key) => caches.delete(key).catch(() => false)));
    }
  } catch { /* best-effort */ }
  await clearLearnerOffline().catch(() => undefined);
}

/**
 * IndexedDB offline mirror (Sprint 4): lesson packs and the FSRS due queue,
 * written whenever the network answers, read when it doesn't. The service
 * worker's CacheFirst/NetworkFirst runtime caches cover the same payloads at
 * the HTTP layer; this store survives SW eviction and gives the app a
 * structured fallback (`loadPack` returns the last good chapter offline).
 *
 * No dependency: a tiny promise wrapper over the IDB API. Every operation is
 * best-effort — private-mode browsers that deny storage just skip caching.
 */

const DB_NAME = 'eduswarm-offline';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('packs')) db.createObjectStore('packs', { keyPath: 'topicId' });
      if (!db.objectStoreNames.contains('snapshots')) db.createObjectStore('snapshots', { keyPath: 'key' });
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

export async function savePack(topicId: string, pack: unknown): Promise<void> {
  if (!topicId || !pack) return;
  await withStore('packs', 'readwrite', (store) =>
    store.put({ topicId, pack, savedAt: Date.now() }) as IDBRequest<any>);
}

export async function loadPack<T = any>(topicId: string): Promise<T | null> {
  const row: any = await withStore<any>('packs', 'readonly', (store) => store.get(topicId));
  return (row?.pack as T) ?? null;
}

export async function saveDueSnapshot(payload: unknown): Promise<void> {
  await withStore('snapshots', 'readwrite', (store) =>
    store.put({ key: 'due-queue', payload, savedAt: Date.now() }) as IDBRequest<any>);
}

export async function loadDueSnapshot<T = any>(): Promise<T | null> {
  const row: any = await withStore<any>('snapshots', 'readonly', (store) => store.get('due-queue'));
  return (row?.payload as T) ?? null;
}

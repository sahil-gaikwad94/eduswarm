/**
 * Local-first VFS drafts for Build Studio (Phase 2): debounced IndexedDB
 * writes (`eduswarm_vfs_drafts_v1`) so closing a tab or losing Wi-Fi mid-edit
 * never drops a keystroke. The server copy (debounced PATCH) is the sync
 * target on reconnect; on open, whichever copy is newer wins.
 */

export interface BuildDraft {
  projectId: string;
  files: Record<string, string>;
  activeFile: string | null;
  updatedAt: string;
}

export const DRAFT_DB_NAME = 'eduswarm_vfs_drafts_v1';
const DRAFT_STORE = 'drafts';

let memoryDrafts = new Map<string, BuildDraft>();

/** Pure resolution rule (tested): local wins only when strictly newer. */
export function preferNewerDraft(
  serverUpdatedAt: string | null | undefined,
  local: BuildDraft | null,
  serverFileCount: number,
): 'local' | 'server' {
  if (!local?.files || !Object.keys(local.files).length) return 'server';
  if (serverFileCount === 0) return 'local';
  if (!serverUpdatedAt) return 'local';
  const serverMs = Date.parse(serverUpdatedAt);
  const localMs = Date.parse(local.updatedAt);
  if (Number.isFinite(serverMs) && Number.isFinite(localMs)) return localMs > serverMs ? 'local' : 'server';
  return 'server';
}

function openDraftDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    try {
      const request = indexedDB.open(DRAFT_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(DRAFT_STORE)) db.createObjectStore(DRAFT_STORE, { keyPath: 'projectId' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

export async function loadBuildDraft(projectId: string): Promise<BuildDraft | null> {
  const local = memoryDrafts.get(projectId) || null;
  const db = await openDraftDb();
  if (!db) return local;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(DRAFT_STORE, 'readonly').objectStore(DRAFT_STORE).get(projectId);
      req.onsuccess = () => {
        const row = (req.result as BuildDraft | undefined) || null;
        if (row) memoryDrafts.set(projectId, row);
        resolve(row || local);
      };
      req.onerror = () => resolve(local);
    } catch { resolve(local); }
  });
}

export async function saveBuildDraft(draft: BuildDraft): Promise<void> {
  memoryDrafts.set(draft.projectId, draft);
  const db = await openDraftDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const req = db.transaction(DRAFT_STORE, 'readwrite').objectStore(DRAFT_STORE).put(draft);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch { resolve(); }
  });
}

export async function deleteBuildDraft(projectId: string): Promise<void> {
  memoryDrafts.delete(projectId);
  const db = await openDraftDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const req = db.transaction(DRAFT_STORE, 'readwrite').objectStore(DRAFT_STORE).delete(projectId);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch { resolve(); }
  });
}

/** Merge server files with a recovered local draft (local wins when newer). */
export function mergeDraftFiles(
  serverFiles: Record<string, string>,
  serverUpdatedAt: string | null | undefined,
  draft: BuildDraft | null,
): Record<string, string> {
  const server = { ...serverFiles };
  if (!draft) return server;
  const choice = preferNewerDraft(serverUpdatedAt, draft, Object.keys(server).length);
  return choice === 'local' ? { ...server, ...draft.files } : server;
}

/** Synchronous cache read for mount-time recovery banners. */
export function cachedBuildDraft(projectId: string): BuildDraft | null {
  return memoryDrafts.get(projectId) || null;
}

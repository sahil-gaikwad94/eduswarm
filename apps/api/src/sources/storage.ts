/**
 * Source object storage. Interface + local-filesystem implementation
 * rooted at SOURCE_STORAGE_DIR (default ./data/sources). Keys are always
 * server-generated (`<ownerId>/<uuid>[.ext]`); user filenames never become
 * paths. Traversal keys are refused. An S3-compatible impl can later
 * satisfy the same interface without service changes.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface SourceStorage {
  put(key: string, buf: Buffer): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*(?:\/[A-Za-z0-9][A-Za-z0-9_-]*)*(?:\.[A-Za-z0-9]{1,10})?$/;

export function isSafeStorageKey(key: string): boolean {
  return typeof key === 'string' && key.length <= 300 && KEY_PATTERN.test(key) && !key.includes('..');
}

export class LocalFsSourceStorage implements SourceStorage {
  readonly root: string;
  constructor(root?: string) {
    this.root = path.resolve(root || process.env.SOURCE_STORAGE_DIR || './data/sources');
  }
  private resolveKey(key: string): string {
    if (!isSafeStorageKey(key)) throw new Error('Invalid storage key.');
    const resolved = path.resolve(this.root, key);
    if (resolved !== this.root && !resolved.startsWith(this.root + path.sep)) {
      throw new Error('Invalid storage key.');
    }
    return resolved;
  }
  async put(key: string, buf: Buffer): Promise<void> {
    const target = this.resolveKey(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    const tmp = `${target}.tmp-${process.pid}-${Math.round(Math.random() * 1e9)}`;
    await fs.writeFile(tmp, buf);
    await fs.rename(tmp, target);
  }
  async get(key: string): Promise<Buffer | null> {
    try { return await fs.readFile(this.resolveKey(key)); } catch { return null; }
  }
  async delete(key: string): Promise<void> {
    try { await fs.unlink(this.resolveKey(key)); } catch { /* already gone */ }
  }
  async exists(key: string): Promise<boolean> {
    try { await fs.access(this.resolveKey(key)); return true; } catch { return false; }
  }
}

/** In-memory storage for tests / ephemeral deploys. */
export class MemorySourceStorage implements SourceStorage {
  private objects = new Map<string, Buffer>();
  async put(key: string, buf: Buffer): Promise<void> {
    if (!isSafeStorageKey(key)) throw new Error('Invalid storage key.');
    this.objects.set(key, Buffer.from(buf));
  }
  async get(key: string): Promise<Buffer | null> {
    const v = this.objects.get(key);
    return v ? Buffer.from(v) : null;
  }
  async delete(key: string): Promise<void> { this.objects.delete(key); }
  async exists(key: string): Promise<boolean> { return this.objects.has(key); }
}

export function makeStorageKey(ownerId: string, uuid: string, ext?: string): string {
  const safeOwner = String(ownerId || 'unknown').replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 64) || 'unknown';
  const safeExt = ext && /^\.[a-z0-9]{1,10}$/i.test(ext) ? ext.toLowerCase() : '';
  return `${safeOwner}/${uuid}${safeExt}`;
}

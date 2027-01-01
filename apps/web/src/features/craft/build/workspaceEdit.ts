/**
 * Pure workspace edit planning for the agent bridge.
 *
 * The agent's `apply_workspace_edit` / `create_workspace_file` browser tools
 * are thin wrappers over these functions so every safety rule is unit-testable
 * without React or a worker:
 *  - paths are contained in the VFS (no traversal / absolute / backslash);
 *  - edits are exact search/replace (unique match unless replaceAll);
 *  - an optional expected revision rejects stale patches;
 *  - size/file-count caps mirror the server VFS limits;
 *  - nothing here mutates the input map — callers apply `nextFiles`.
 */
import { workspaceContentHash } from '../../../lib/webMcpRegistry';
import { diffLines, diffStats } from './diff';

export const MAX_EDIT_FILE_CHARS = 512 * 1024;
export const MAX_EDIT_TOTAL_CHARS = 4 * 1024 * 1024;
export const MAX_EDIT_FILES = 200;
const ALLOWED_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.py', '.md', '.sql', '.json', '.css', '.html', '.txt',
]);

export type EditStatus =
  | 'applied' | 'created' | 'not_found' | 'already_exists' | 'ambiguous'
  | 'no_match' | 'stale' | 'invalid_path' | 'unsupported_type' | 'too_large'
  | 'limit' | 'no_op';

export interface EditPlan {
  ok: boolean;
  status: EditStatus;
  path: string;
  /** New full file content when ok. */
  newContent?: string;
  revision?: string;
  oldRevision?: string;
  replacements?: number;
  addedLines?: number;
  removedLines?: number;
  error?: string;
}

export function isSafeWorkspacePath(raw: unknown): string | null {
  const value = String(raw ?? '');
  if (!value || value.includes('\0') || value.includes('\\')) return null;
  if (value.startsWith('/') || /^[a-zA-Z]:/.test(value)) return null;
  const parts = value.split('/');
  if (parts.some((p) => !p || p === '.' || p === '..')) return null;
  const name = parts[parts.length - 1];
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return null;
  if (!ALLOWED_EXTENSIONS.has(name.slice(dot).toLowerCase())) return null;
  if (value.length > 300) return null;
  return value;
}

function totalChars(files: Record<string, string>): number {
  let total = 0;
  for (const content of Object.values(files)) total += content.length;
  return total;
}

function sizeAllows(files: Record<string, string>, path: string, nextContent: string): boolean {
  const current = files[path] || '';
  const projected = totalChars(files) - current.length + nextContent.length;
  return nextContent.length <= MAX_EDIT_FILE_CHARS && projected <= MAX_EDIT_TOTAL_CHARS;
}

export interface SearchReplaceInput {
  path: string;
  oldString: string;
  newString: string;
  expectedHash?: string;
  replaceAll?: boolean;
}

/** Plan an exact search/replace edit against the current VFS files. */
export function planSearchReplace(
  files: Record<string, string>,
  input: SearchReplaceInput,
): EditPlan {
  const path = isSafeWorkspacePath(input.path);
  if (!path) return { ok: false, status: 'invalid_path', path: String(input.path || ''), error: 'Unsafe or unsupported file path.' };
  const current = files[path];
  if (current === undefined) return { ok: false, status: 'not_found', path, error: 'File is not in the workspace.' };

  const oldRevision = workspaceContentHash(current);
  if (input.expectedHash && input.expectedHash !== oldRevision) {
    return { ok: false, status: 'stale', path, oldRevision, error: 'File changed since it was read; re-read before editing.' };
  }
  const oldString = String(input.oldString ?? '');
  const newString = String(input.newString ?? '');
  if (!oldString) return { ok: false, status: 'no_match', path, error: 'oldString must be non-empty (use create for new files).' };
  if (oldString === newString) return { ok: false, status: 'no_op', path, oldRevision, error: 'No change.' };

  const occurrences = current.split(oldString).length - 1;
  if (occurrences === 0) {
    return { ok: false, status: 'no_match', path, oldRevision, error: 'oldString not found verbatim in the current file.' };
  }
  if (occurrences > 1 && !input.replaceAll) {
    return {
      ok: false, status: 'ambiguous', path, oldRevision, replacements: occurrences,
      error: `oldString matches ${occurrences} places; add surrounding context or set replaceAll.`,
    };
  }

  const nextContent = input.replaceAll
    ? current.split(oldString).join(newString)
    : current.replace(oldString, () => newString);

  if (!sizeAllows(files, path, nextContent)) {
    return { ok: false, status: 'too_large', path, error: 'Edit would exceed workspace size limits.' };
  }
  const stats = diffStats(diffLines(current, nextContent));
  return {
    ok: true, status: 'applied', path, newContent: nextContent,
    revision: workspaceContentHash(nextContent), oldRevision,
    replacements: input.replaceAll ? occurrences : 1,
    addedLines: stats.added, removedLines: stats.removed,
  };
}

export interface CreateFileInput {
  path: string;
  content: string;
}

/** Plan creation of a NEW file. Existing files must use search/replace. */
export function planCreateFile(
  files: Record<string, string>,
  input: CreateFileInput,
): EditPlan {
  const path = isSafeWorkspacePath(input.path);
  if (!path) return { ok: false, status: 'invalid_path', path: String(input.path || ''), error: 'Unsafe or unsupported file path.' };
  if (files[path] !== undefined) {
    return { ok: false, status: 'already_exists', path, oldRevision: workspaceContentHash(files[path]), error: 'File exists; use apply_workspace_edit.' };
  }
  if (Object.keys(files).length >= MAX_EDIT_FILES) {
    return { ok: false, status: 'limit', path, error: `Workspace is capped at ${MAX_EDIT_FILES} files.` };
  }
  const content = String(input.content ?? '');
  if (content.length > MAX_EDIT_FILE_CHARS || totalChars(files) + content.length > MAX_EDIT_TOTAL_CHARS) {
    return { ok: false, status: 'too_large', path, error: 'File exceeds workspace size limits.' };
  }
  return {
    ok: true, status: 'created', path, newContent: content,
    revision: workspaceContentHash(content),
    addedLines: content ? content.split('\n').length : 0, removedLines: 0,
  };
}

/** Apply a successful plan to a files map, returning a new map. */
export function commitPlan(files: Record<string, string>, plan: EditPlan): Record<string, string> {
  if (!plan.ok || plan.newContent === undefined) return files;
  return { ...files, [plan.path]: plan.newContent };
}

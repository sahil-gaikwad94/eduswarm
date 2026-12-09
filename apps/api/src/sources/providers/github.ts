/**
 * GitHub repo import: metadata + tree + bounded text-file fetch, pinned
 * to a commit SHA at import time. Files arrive via guarded fetch;
 * nothing is executed. Rate-limit exhaustion is an explicit
 * provider_rate_limited outcome surfaced by the service.
 */
import { sanitizeText } from '../../discovery/schemas.js';
import { extractTextSections } from '../extraction/text.js';
import { CODE_EXTENSIONS, MAX_REPO_FILE_BYTES, MAX_REPO_FILES, MAX_REPO_TOTAL_BYTES, SourceImportError, extensionOf } from '../policy.js';
import { sanitizeExtractedText, type SectionDraft } from '../schemas.js';
import { fetchTextViaGuarded, fetchViaGuarded, parseGithubRepoUrl, type ProviderDraft, type ProviderFetchCtx } from './web.js';

export type GithubImportResult = ProviderDraft & { pinnedSha: string; fullName: string };

const TEXT_EXTENSIONS = new Set([...CODE_EXTENSIONS, '.md', '.txt', '.rst']);

function isTextFile(path: string): boolean {
  return TEXT_EXTENSIONS.has(extensionOf(path));
}

export async function importGitHubRepo(ctx: ProviderFetchCtx, rawUrl: string, deps: { token?: string } = {}): Promise<GithubImportResult> {
  const parsed = parseGithubRepoUrl(rawUrl);
  if (!parsed) throw new SourceImportError('That is not a GitHub repository URL.', 'invalid_url');
  const headers: Record<string, string> = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' };
  const token = deps.token ?? process.env.GITHUB_TOKEN ?? '';
  if (token) headers.authorization = `Bearer ${token}`;
  const api = 'https://api.github.com';
  let meta: any;
  let metaEtag: string | undefined;
  try {
    const res = await fetchTextViaGuarded(ctx, `${api}/repos/${parsed.owner}/${parsed.repo}`, 512 * 1024, { headers });
    metaEtag = res.headers.etag;
    meta = JSON.parse(res.text);
  } catch (error) {
    if (error instanceof SourceImportError) throw error;
    throw new SourceImportError('GitHub metadata could not be loaded.', 'http_error', true);
  }
  const defaultBranch = sanitizeText(String(meta?.default_branch || 'main'), 120);
  let sha = '';
  try {
    const commitRes = await fetchTextViaGuarded(ctx, `${api}/repos/${parsed.owner}/${parsed.repo}/commits/${encodeURIComponent(defaultBranch)}`, 512 * 1024, { headers });
    const commit = JSON.parse(commitRes.text);
    sha = String(commit?.sha || '');
  } catch (error) {
    if (error instanceof SyntaxError) throw new SourceImportError('GitHub commit data was unreadable.', 'parser_error', true);
    throw error;
  }
  if (!sha) throw new SourceImportError('Could not pin a commit for this repository.', 'http_error', true);
  let tree: any;
  try {
    const treeRes = await fetchTextViaGuarded(ctx, `${api}/repos/${parsed.owner}/${parsed.repo}/git/trees/${sha}?recursive=1`, 2 * 1024 * 1024, { headers });
    tree = JSON.parse(treeRes.text);
  } catch (error) {
    if (error instanceof SyntaxError) throw new SourceImportError('GitHub tree data was unreadable.', 'parser_error', true);
    throw error;
  }
  const blobs: Array<{ path: string; size?: number }> = (Array.isArray(tree?.tree) ? tree.tree : [])
    .filter((t: any) => t?.type === 'blob' && typeof t?.path === 'string' && isTextFile(t.path))
    .sort((a: any, b: any) => String(a.path).localeCompare(String(b.path)));
  const readmeFirst = (p: string) => (/^readme(\.[^/]+)?$/i.test(p.split('/').pop() || '') ? 0 : 1);
  blobs.sort((a, b) => readmeFirst(a.path) - readmeFirst(b.path) || a.path.localeCompare(b.path));
  const selected = blobs.slice(0, MAX_REPO_FILES);
  const warnings: string[] = [];
  if (blobs.length > selected.length) warnings.push(`Repository has more text files than the ${MAX_REPO_FILES}-file import cap; the first ${selected.length} (README first) were imported.`);
  if (tree?.truncated) warnings.push('GitHub truncated the recursive tree listing; some files may be missing.');
  const sections: SectionDraft[] = [];
  let total = 0;
  const fileHashes: Record<string, string> = {};
  const { createHash } = await import('node:crypto');
  for (const blob of selected) {
    if (total >= MAX_REPO_TOTAL_BYTES) { warnings.push('Repository import stopped at the total size cap.'); break; }
    const rawUrl = `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${sha}/${blob.path.split('/').map(encodeURIComponent).join('/')}`;
    try {
      const file = await fetchViaGuarded(ctx, rawUrl, MAX_REPO_FILE_BYTES);
      total += file.buffer.length;
      fileHashes[blob.path] = createHash('sha256').update(file.buffer).digest('hex').slice(0, 16);
      const text = sanitizeExtractedText(new TextDecoder('utf-8').decode(file.buffer));
      if (!text.trim()) continue;
      const ext = extensionOf(blob.path);
      const fileSections = ext === '.md'
        ? extractTextSections(text, { kind: 'markdown', filename: blob.path })
        : extractTextSections(text, { kind: 'code', filename: blob.path });
      for (const s of fileSections) sections.push({ ...s, locator: { ...s.locator, filePath: blob.path } });
    } catch {
      warnings.push(`Could not fetch ${blob.path} at the pinned commit; skipped.`);
    }
  }
  const title = sanitizeText(String(meta?.full_name || parsed.fullName), 240);
  const manifest = Buffer.from(JSON.stringify({
    fullName: parsed.fullName, pinnedSha: sha, defaultBranch,
    description: sanitizeText(String(meta?.description || ''), 500),
    files: Object.keys(fileHashes), fetchedAt: new Date().toISOString(),
  }), 'utf8');
  return {
    title,
    canonicalUrl: `https://github.com/${parsed.fullName}`,
    mime: 'application/json',
    storageBody: manifest,
    sections,
    coverage: { sections: sections.length, files: Object.keys(fileHashes).length },
    warnings,
    metadata: {
      fullName: parsed.fullName, pinnedSha: sha, defaultBranch,
      description: sanitizeText(String(meta?.description || ''), 500),
      homepage: typeof meta?.homepage === 'string' ? meta.homepage.slice(0, 300) : undefined,
      language: typeof meta?.language === 'string' ? meta.language.slice(0, 80) : undefined,
      stars: typeof meta?.stargazers_count === 'number' ? meta.stargazers_count : undefined,
      fileHashes,
    },
    etag: metaEtag,
    pinnedSha: sha,
    fullName: parsed.fullName,
  };
}

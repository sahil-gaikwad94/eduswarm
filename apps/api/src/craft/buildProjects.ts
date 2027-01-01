/**
 * Phase 2 Build Studio projects: project-native proposals, ADR/code-adaptive
 * lazy milestone expansion, and the commit ritual (SHA-chained milestones).
 *
 * The runtime planner (`/v1/craft/build-project`) is preferred; every path
 * falls back to the deterministic archetype templates in `buildTemplates.ts`
 * so the Studio works fully offline. All VFS input is sanitized here — the
 * browser is trusted to run code, never to smuggle paths or payloads.
 */
import { createHash, randomUUID } from 'node:crypto';
import type { Store } from '../store.js';
import type { CraftRepository } from './repository.js';
import { mintFlashcard } from '../learnerState.js';
import { getCatalog } from '../curriculum.js';
import { sanitizeText, type StoredBuildCheckpoint, type StoredBuildCommit, type StoredBuildMilestoneDetail, type StoredBuildProject } from './schemas.js';
import { catalogEntry } from './buildCatalog.js';
import {
  ARCHETYPES, architectureFor, mermaidFor, templateForPrompt,
  type ArchetypeTemplate, type TemplateCtx,
} from './buildTemplates.js';

export const BUILD_RUNTIME_TIMEOUT_MS = 120_000;
export const MAX_VFS_FILES = 200;
export const MAX_VFS_FILE_CHARS = 512 * 1024;
export const MAX_VFS_TOTAL_CHARS = 4 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.py', '.md', '.sql', '.json', '.css', '.html', '.txt']);

export class BuildProjectError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type BuildRuntimeFetch = (input: string, init?: RequestInit) => Promise<Response>;

/* ------------------------------------------------------------- VFS safety */

export function sanitizeVfsPath(raw: unknown): string | null {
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
  // Reject absolute-ish or traversal remnants after normalization.
  if (value.split('/').includes('..')) return null;
  return value;
}

export function sanitizeVfsFiles(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new BuildProjectError(422, 'VFS_INVALID', 'Working files must be a path → content map.');
  }
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > MAX_VFS_FILES) {
    throw new BuildProjectError(422, 'VFS_TOO_LARGE', `A build can hold at most ${MAX_VFS_FILES} files.`);
  }
  const out: Record<string, string> = {};
  let total = 0;
  for (const [path, content] of entries) {
    const clean = sanitizeVfsPath(path);
    if (!clean) throw new BuildProjectError(422, 'VFS_PATH_UNSAFE', `Unsafe or unsupported file path: ${String(path).slice(0, 80)}`);
    if (typeof content !== 'string') throw new BuildProjectError(422, 'VFS_INVALID', `File ${clean} must be text.`);
    const text = content.replace(/\u0000/g, '');
    if (text.length > MAX_VFS_FILE_CHARS) throw new BuildProjectError(422, 'VFS_TOO_LARGE', `File ${clean} is too large.`);
    total += text.length;
    if (total > MAX_VFS_TOTAL_CHARS) throw new BuildProjectError(422, 'VFS_TOO_LARGE', 'The whole build is too large.');
    out[clean] = text;
  }
  return out;
}

export function extractExports(path: string, content: string): string[] {
  const names = new Set<string>();
  if (path.endsWith('.py')) {
    for (const m of content.matchAll(/^(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)/gm)) names.add(m[1]);
    for (const m of content.matchAll(/^class\s+([A-Za-z_][A-Za-z0-9_]*)/gm)) names.add(m[1]);
  } else {
    for (const m of content.matchAll(/export\s+(?:async\s+)?(?:function|class|const|let|var|interface|type|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)) names.add(m[1]);
    for (const m of content.matchAll(/export\s*\{([^}]+)\}/g)) {
      for (const part of m[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0]?.trim();
        if (name && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) names.add(name);
      }
    }
  }
  return [...names].slice(0, 24);
}

export function vfsManifest(files: Record<string, string>, baseline?: Record<string, string>) {
  return Object.entries(files).sort(([a], [b]) => a.localeCompare(b)).map(([path, content]) => ({
    path,
    status: !baseline || !(path in baseline) ? 'added' as const : baseline[path] === content ? 'clean' as const : 'modified' as const,
    exports: extractExports(path, content),
    lines: content ? content.split('\n').length : 0,
  }));
}

/* ------------------------------------------------------- runtime contract */

function normalizeRuntimeUrl(value: string | undefined): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  return /^https?:\/\//i.test(raw) ? raw.replace(/\/+$/, '') : `https://${raw.replace(/\/+$/, '')}`;
}

function runtimeSecretValue(explicit?: string): string {
  return String(explicit ?? process.env.AGENT_RUNTIME_SECRET ?? process.env.RUNTIME_SECRET ?? '').trim();
}

interface RuntimePlannerOpts {
  runtimeUrl?: string;
  runtimeFetch?: BuildRuntimeFetch;
  runtimeSecret?: string;
}

async function callRuntimePlanner(
  payload: Record<string, unknown>,
  opts: RuntimePlannerOpts,
): Promise<Record<string, unknown> | null> {
  const runtimeUrl = normalizeRuntimeUrl(opts.runtimeUrl ?? process.env.AGENT_RUNTIME_URL);
  const fetchImpl = opts.runtimeFetch || (globalThis.fetch as BuildRuntimeFetch | undefined);
  if (!runtimeUrl || !fetchImpl) return null;
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json' };
  const secret = runtimeSecretValue(opts.runtimeSecret);
  if (secret) headers['x-eduswarm-runtime-secret'] = secret;
  try {
    const response = await fetchImpl(`${runtimeUrl}/v1/craft/build-project`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(BUILD_RUNTIME_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body = await response.json();
    return body && typeof body === 'object' ? body as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

const RUNTIMES = new Set(['typescript', 'python']);
const INSPECTORS = new Set(['api_db', 'metrics', 'protocol', 'preview', 'none']);

export function normalizeMilestoneDetail(raw: unknown): StoredBuildMilestoneDetail | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const rawFiles = Array.isArray(input.files) ? input.files : [];
  let files: StoredBuildMilestoneDetail['files'] = [];
  try {
    const map: Record<string, string> = {};
    for (const entry of rawFiles.slice(0, 40)) {
      if (!entry || typeof entry !== 'object') continue;
      const path = sanitizeVfsPath((entry as any).path);
      const content = String((entry as any).content || '');
      if (!path || !content || content.length > 40_000) continue;
      map[path] = content;
    }
    files = rawFiles
      .filter((entry: any) => entry && sanitizeVfsPath(entry.path) && map[sanitizeVfsPath(entry.path) as string])
      .map((entry: any) => {
        const path = sanitizeVfsPath(entry.path) as string;
        const lines = Array.isArray(entry.editableLines)
          ? entry.editableLines.filter((r: any) => Array.isArray(r) && r.length === 2).map((r: any) => [Number(r[0]), Number(r[1])] as [number, number])
          : undefined;
        return { path, content: map[path], ...(lines?.length ? { editableLines: lines } : {}) };
      });
  } catch {
    return null;
  }
  const entryFile = sanitizeVfsPath(input.entryFile) || files[0]?.path || '';
  const testCode = String(input.testCode || '');
  if (!files.length || !testCode.trim() || !files.some((f) => f.path === entryFile)) return null;
  return {
    briefWhy: sanitizeText(input.briefWhy, 1200),
    briefPitfall: sanitizeText(input.briefPitfall, 800),
    acceptance: (Array.isArray(input.acceptance) ? input.acceptance : []).map((v: any) => sanitizeText(v, 240)).filter(Boolean).slice(0, 12),
    files,
    entryFile,
    testCode: testCode.slice(0, 40_000),
    adrOptions: (Array.isArray(input.adrOptions) ? input.adrOptions : [])
      .map((o: any) => ({ decision: sanitizeText(o?.decision, 200), options: (Array.isArray(o?.options) ? o.options : []).map((v: any) => sanitizeText(v, 80)).filter(Boolean).slice(0, 8) }))
      .filter((o) => o.decision && o.options.length >= 2)
      .slice(0, 6),
    routes: (Array.isArray(input.routes) ? input.routes : [])
      .map((r: any) => ({ method: sanitizeText(r?.method, 12) || 'GET', path: sanitizeText(r?.path, 300) || '/', body: sanitizeText(r?.body, 1000) }))
      .filter((r) => r.path.startsWith('/'))
      .slice(0, 24),
  };
}

interface NormalizedProposal {
  title: string;
  pitch: string;
  runtime: 'typescript' | 'python';
  inspectorMode: StoredBuildProject['inspectorMode'];
  architectureMd: string;
  mermaidDiagram: string;
  milestones: StoredBuildProject['milestones'];
  firstMilestone: StoredBuildMilestoneDetail;
}

export function normalizeProposal(raw: unknown): NormalizedProposal | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const runtime = String(input.runtime || '');
  const inspectorMode = String(input.inspectorMode || '');
  if (!RUNTIMES.has(runtime) || !INSPECTORS.has(inspectorMode)) return null;
  const firstMilestone = normalizeMilestoneDetail(input.firstMilestone);
  if (!firstMilestone) return null;
  const rawMilestones = Array.isArray(input.milestones) ? input.milestones : [];
  const milestones: StoredBuildProject['milestones'] = rawMilestones.slice(0, 12).map((m: any, i: number) => ({
    index: i,
    title: sanitizeText(m?.title, 200) || `Milestone ${i + 1}`,
    stageLabel: sanitizeText(m?.stageLabel, 120),
    summary: sanitizeText(m?.summary, 600),
    concepts: (Array.isArray(m?.concepts) ? m.concepts : []).map((v: any) => sanitizeText(v, 60)).filter(Boolean).slice(0, 12),
    invariants: (Array.isArray(m?.invariants) ? m.invariants : []).map((v: any) => sanitizeText(v, 200)).filter(Boolean).slice(0, 12),
    ...(m?.moduleId ? { moduleId: sanitizeText(m.moduleId, 80) } : {}),
    expanded: i === 0,
  }));
  if (milestones.length < 2) return null;
  return {
    title: sanitizeText(input.title, 200) || 'Untitled build',
    pitch: sanitizeText(input.pitch, 800),
    runtime: runtime as NormalizedProposal['runtime'],
    inspectorMode: inspectorMode as NormalizedProposal['inspectorMode'],
    architectureMd: String(input.architectureMd || '').slice(0, 12_000),
    mermaidDiagram: String(input.mermaidDiagram || '').slice(0, 8000),
    milestones,
    firstMilestone,
  };
}

/* --------------------------------------------------------------- templates */

const ARCHETYPE_TITLES: Record<string, string> = {
  dispatch: 'Dispatch Backend',
  'mini-redis': 'Mini-Redis',
  'micro-gpt': 'Micro-GPT',
  raytracer: 'Raytracer',
  'mini-git': 'Mini-Git',
};

function deriveTitle(template: ArchetypeTemplate, prompt: string, catalogTitle?: string): string {
  if (catalogTitle) return catalogTitle;
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (cleaned && cleaned.length <= 80 && !/\b(build|make|create)\b/i.test(cleaned)) return cleaned;
  return ARCHETYPE_TITLES[template.id] || 'Custom build';
}

function mergeAdrs(
  existing: StoredBuildProject['adrs'],
  incoming: Array<{ decision: string; choice: string }> | undefined,
): StoredBuildProject['adrs'] {
  if (!incoming?.length) return existing;
  const byDecision = new Map(existing.map((a) => [a.decision.toLowerCase(), a]));
  for (const adr of incoming) {
    const decision = sanitizeText(adr.decision, 200);
    const choice = sanitizeText(adr.choice, 120);
    if (!decision || !choice) continue;
    byDecision.set(decision.toLowerCase(), { decision, choice });
  }
  return [...byDecision.values()].slice(0, 12);
}

function templateCtx(project: StoredBuildProject, misconceptions: TemplateCtx['misconceptions']): TemplateCtx {
  return {
    title: project.title,
    prompt: project.pitch,
    adrs: project.adrs,
    misconceptions,
    variant: project.variantSeed,
  };
}

function templateById(id: string): ArchetypeTemplate {
  return ARCHETYPES.find((t) => t.id === id) || ARCHETYPES[0];
}

/* ------------------------------------------------------------------ propose */

export interface ProposeBuildInput {
  prompt?: string;
  catalogId?: string | null;
  sourceRef?: StoredBuildProject['sourceRef'];
  awareness?: Record<string, unknown>;
  runtimeOpts?: RuntimePlannerOpts;
}

export async function proposeBuildProject(
  repo: CraftRepository,
  store: Store,
  ownerId: string,
  world: string,
  input: ProposeBuildInput,
  nowIso: string,
): Promise<StoredBuildProject> {
  const catalog = catalogEntry(input.catalogId || null);
  const prompt = sanitizeText(input.prompt || catalog?.promptSeed || input.sourceRef?.title || '', 4000);
  if (!prompt && !catalog) {
    throw new BuildProjectError(422, 'BUILD_PROMPT_REQUIRED', 'Tell your companion what you want to build.');
  }
  const template = templateForPrompt(prompt, input.catalogId);
  const title = deriveTitle(template, prompt, catalog?.title);

  let proposal: NormalizedProposal | null = null;
  const runtimeRaw = await callRuntimePlanner({
    mode: 'propose',
    prompt,
    goal: world,
    awareness: input.awareness || {},
    catalogSeed: catalog || null,
    sourceRef: input.sourceRef || null,
  }, input.runtimeOpts || {});
  if (runtimeRaw) proposal = normalizeProposal(runtimeRaw);

  if (!proposal) {
    const ctx: TemplateCtx = { title, prompt, adrs: [], misconceptions: [], variant: 0 };
    const outline = template.outline(ctx);
    proposal = {
      title,
      pitch: catalog?.pitch || `${title}: a project-native build, milestone by milestone.`,
      runtime: template.runtime,
      inspectorMode: template.inspectorMode,
      architectureMd: architectureFor(title, template.id, outline),
      mermaidDiagram: mermaidFor(outline),
      milestones: outline,
      firstMilestone: template.detail(0, ctx),
    };
  }

  const id = randomUUID();
  let chatSessionId: string | null = null;
  try {
    const sessionId = randomUUID();
    await store.saveChatSession({
      id: sessionId, ownerId, title: `Build · ${proposal.title}`.slice(0, 120), mode: 'coach',
      topicId: null, pinned: false, messages: [], createdAt: nowIso, updatedAt: nowIso,
    });
    chatSessionId = sessionId;
  } catch { chatSessionId = null; }

  const workingFiles: Record<string, string> = {};
  for (const file of proposal.firstMilestone.files) workingFiles[file.path] = file.content;

  const project: StoredBuildProject = {
    id,
    ownerId,
    slug: `build-${id}`,
    title: proposal.title,
    pitch: proposal.pitch,
    world,
    runtime: proposal.runtime,
    inspectorMode: proposal.inspectorMode,
    status: 'active',
    blueprintId: null,
    catalogId: catalog?.id || null,
    sourceRef: input.sourceRef || null,
    archetype: template.id,
    architectureMd: proposal.architectureMd,
    mermaidDiagram: proposal.mermaidDiagram,
    adrs: [],
    currentMilestone: 0,
    milestones: proposal.milestones,
    milestoneDetails: { '0': proposal.firstMilestone },
    workingFiles,
    chatSessionId,
    totalCommits: 0,
    checksPassedCount: 0,
    publishedToProfile: false,
    githubRepoUrl: null,
    variantSeed: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
    completedAt: null,
  };
  return repo.saveBuildProject(project);
}

/* ------------------------------------------------------------------ expand */

export interface ExpandOptions {
  adrs?: Array<{ decision: string; choice: string }>;
  misconceptions?: Array<{ summary: string; invariantBroken?: string }>;
  regenerate?: boolean;
  runtimeOpts?: RuntimePlannerOpts;
}

export async function expandBuildMilestone(
  repo: CraftRepository,
  project: StoredBuildProject,
  index: number,
  opts: ExpandOptions,
  nowIso: string,
): Promise<{ project: StoredBuildProject; detail: StoredBuildMilestoneDetail }> {
  const outline = project.milestones[index];
  if (!outline) throw new BuildProjectError(404, 'MILESTONE_NOT_FOUND', 'That milestone does not exist.');
  const adrs = mergeAdrs(project.adrs, opts.adrs);
  const working = { ...project, adrs };
  if (opts.regenerate) working.variantSeed += 1;

  let detail: StoredBuildMilestoneDetail | null = null;
  const runtimeRaw = await callRuntimePlanner({
    mode: 'expand',
    title: working.title,
    runtime: working.runtime,
    inspectorMode: working.inspectorMode,
    milestone: outline,
    adrs,
    vfsManifest: vfsManifest(working.workingFiles),
    misconceptions: opts.misconceptions || [],
  }, opts.runtimeOpts || {});
  if (runtimeRaw) {
    const normalized = normalizeMilestoneDetail((runtimeRaw as any).detail ?? runtimeRaw);
    detail = normalized;
  }
  if (!detail) {
    const template = templateById(working.archetype);
    detail = template.detail(index, templateCtx(working, opts.misconceptions || []));
  }

  // Merge scaffold: add new paths; overwrite only files still identical to
  // the previous scaffold snapshot held in the prior milestone detail.
  const priorContents = new Set<string>();
  for (const prior of Object.values(project.milestoneDetails)) {
    for (const pf of prior.files) priorContents.add(pf.content);
  }
  const mergedFiles = { ...working.workingFiles };
  for (const file of detail.files) {
    const current = mergedFiles[file.path];
    if (current === undefined || priorContents.has(current)) mergedFiles[file.path] = file.content;
  }
  working.workingFiles = mergedFiles;
  working.milestones = working.milestones.map((m, i) => (i === index ? { ...m, expanded: true } : m));
  working.milestoneDetails = { ...working.milestoneDetails, [String(index)]: detail };
  if (opts.regenerate) {
    working.milestoneDetails[String(index)] = detail;
  }
  working.updatedAt = nowIso;
  const saved = await repo.saveBuildProject(working);
  return { project: saved, detail };
}

/* ------------------------------------------------------------------ commit */

/** Deterministic hash over a VFS snapshot (sorted paths + per-file hashes). */
export function hashVfsFiles(files: Record<string, string>): string {
  const canonical = Object.keys(files).sort()
    .map((p) => `${p}:${createHash('sha256').update(files[p] || '').digest('hex')}`)
    .join('|');
  return createHash('sha256').update(canonical).digest('hex');
}

function lineDiff(before: string, after: string): { added: number; removed: number; patchLines: string[] } {
  const a = before ? before.split('\n') : [];
  const b = after ? after.split('\n') : [];
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix += 1;
  let suffix = 0;
  while (suffix < a.length - prefix && suffix < b.length - prefix && a[a.length - 1 - suffix] === b[b.length - 1 - suffix]) suffix += 1;
  const removedLines = a.slice(prefix, a.length - suffix);
  const addedLines = b.slice(prefix, b.length - suffix);
  const patchLines: string[] = [];
  for (const line of removedLines.slice(0, 40)) patchLines.push(`-${line}`);
  for (const line of addedLines.slice(0, 40)) patchLines.push(`+${line}`);
  return { added: addedLines.length, removed: removedLines.length, patchLines };
}

export interface CommitBuildInput {
  message: string;
  milestoneIndex: number;
  workingFiles: Record<string, string>;
  testSummary: { passed: number; total: number; durationMs?: number };
  invariants?: string[];
  adrs?: Array<{ decision: string; choice: string }>;
  prReviewNote?: string;
}

export async function commitBuildMilestone(
  repo: CraftRepository,
  store: Store,
  project: StoredBuildProject,
  input: CommitBuildInput,
  nowIso: string,
): Promise<{ commit: StoredBuildCommit; project: StoredBuildProject }> {
  if (project.status !== 'active') throw new BuildProjectError(409, 'BUILD_NOT_ACTIVE', 'This build is already finished.');
  if (input.milestoneIndex !== project.currentMilestone) {
    throw new BuildProjectError(409, 'MILESTONE_MISMATCH', 'That is not the current milestone.');
  }
  const message = sanitizeText(input.message, 200);
  if (!message) throw new BuildProjectError(422, 'COMMIT_MESSAGE_REQUIRED', 'Write a commit message first.');
  const total = Math.max(0, Math.round(Number(input.testSummary?.total) || 0));
  const passed = Math.max(0, Math.round(Number(input.testSummary?.passed) || 0));
  if (total <= 0 || passed !== total) {
    throw new BuildProjectError(422, 'CHECKS_NOT_GREEN', 'Commit is gated on every check passing — run the checks first.');
  }
  const cleanFiles = sanitizeVfsFiles(input.workingFiles);
  const commits = await repo.listBuildCommits(project.id, 200);
  const parent = commits.at(-1) || null;
  const parentFiles = parent?.filesSnapshot || {};
  let added = 0; let removed = 0; const patchParts: string[] = [];
  const allPaths = new Set([...Object.keys(parentFiles), ...Object.keys(cleanFiles)]);
  for (const path of [...allPaths].sort()) {
    const before = parentFiles[path] || '';
    const after = cleanFiles[path] || '';
    if (before === after) continue;
    const d = lineDiff(before, after);
    added += d.added; removed += d.removed;
    patchParts.push(`--- ${path}`, ...d.patchLines);
  }
  const canonical = [...allPaths].sort().map((p) => `${p}:${createHash('sha256').update(cleanFiles[p] || '').digest('hex')}`).join('|');
  const sha = createHash('sha256')
    .update(`${parent?.sha || 'root'}:${input.milestoneIndex}:${message}:${canonical}`)
    .digest('hex')
    .slice(0, 7);
  const outline = project.milestones[input.milestoneIndex];
  const concepts = outline?.concepts || [];
  const invariants = (input.invariants || []).map((v) => sanitizeText(v, 200)).filter(Boolean).slice(0, 8);
  const prReviewNote = sanitizeText(input.prReviewNote, 600)
    || `Clean: ${concepts[0] || 'milestone'} landed with ${passed}/${total} checks green. Edge case to probe next: ${outline?.invariants[0] || 'empty input'}.`;
  const commit: StoredBuildCommit = {
    id: randomUUID(),
    projectId: project.id,
    ownerId: project.ownerId,
    sha,
    parentSha: parent?.sha || null,
    milestoneIndex: input.milestoneIndex,
    message,
    diffStats: { added, removed, files: allPaths.size },
    diffPatch: patchParts.join('\n').slice(0, 20_000),
    filesSnapshot: cleanFiles,
    // The passed/total counts arrive from the browser run. They gate the
    // commit, but they are NOT server verification: label them client_run
    // and bind them to the exact snapshot hash the server stored.
    testSummary: {
      passed, total, durationMs: input.testSummary.durationMs,
      evidenceLevel: 'client_run',
      contentHash: hashVfsFiles(cleanFiles),
      evidenceSource: 'browser',
    },
    conceptsMastered: concepts,
    prReviewNote,
    createdAt: nowIso,
  };
  await repo.saveBuildCommit(commit);

  // Optional FSRS minting for learner-selected invariants (Sentinel chip in
  // the commit drawer is the explicit confirmation).
  if (invariants.length) {
    const firstTopic = getCatalog(project.world)[0]?.id || 'algo-complexity';
    for (const invariant of invariants) {
      await mintFlashcard(store, project.ownerId, {
        cardKey: `build:${project.id}:${input.milestoneIndex}:${invariant}`,
        topicId: firstTopic,
        question: `${project.title} — ${outline?.title || 'milestone'}: ${invariant}`.slice(0, 400),
        answer: `Invariant from milestone ${(outline?.index ?? input.milestoneIndex) + 1} of ${project.title}: ${invariant}`.slice(0, 500),
      }, nowIso).catch(() => undefined);
    }
  }

  const nextIndex = input.milestoneIndex + 1;
  const completed = nextIndex >= project.milestones.length;
  const updated: StoredBuildProject = {
    ...project,
    adrs: mergeAdrs(project.adrs, input.adrs),
    workingFiles: cleanFiles,
    currentMilestone: completed ? project.milestones.length - 1 : nextIndex,
    status: completed ? 'completed' : 'active',
    completedAt: completed ? nowIso : project.completedAt || null,
    totalCommits: project.totalCommits + 1,
    checksPassedCount: project.checksPassedCount + passed,
    updatedAt: nowIso,
  };
  const saved = await repo.saveBuildProject(updated);
  return { commit, project: saved };
}

/* ------------------------------------------------------------- checkpoints */

export const MAX_CHECKPOINTS_PER_PROJECT = 20;

export interface CreateCheckpointInput {
  label?: string;
  workingFiles?: unknown;
}

export async function createBuildCheckpoint(
  repo: CraftRepository,
  project: StoredBuildProject,
  input: CreateCheckpointInput,
  nowIso: string,
): Promise<{ checkpoint: StoredBuildCheckpoint; pruned: number }> {
  const files = sanitizeVfsFiles(input.workingFiles ?? project.workingFiles);
  const checkpoint: StoredBuildCheckpoint = {
    id: randomUUID(),
    projectId: project.id,
    ownerId: project.ownerId,
    label: sanitizeText(input.label, 120) || 'Manual checkpoint',
    contentHash: hashVfsFiles(files),
    filesSnapshot: files,
    fileCount: Object.keys(files).length,
    createdAt: nowIso,
  };
  await repo.saveBuildCheckpoint(checkpoint);
  // Bounded retention: oldest checkpoints are pruned beyond the cap.
  let pruned = 0;
  const all = await repo.listBuildCheckpoints(project.id, 200);
  if (all.length > MAX_CHECKPOINTS_PER_PROJECT) {
    const excess = all.slice(MAX_CHECKPOINTS_PER_PROJECT);
    for (const old of excess) {
      if (await repo.deleteBuildCheckpoint(project.id, old.id)) pruned += 1;
    }
  }
  return { checkpoint, pruned };
}

export async function restoreBuildCheckpoint(
  repo: CraftRepository,
  project: StoredBuildProject,
  checkpointId: string,
  nowIso: string,
): Promise<{ project: StoredBuildProject; checkpoint: StoredBuildCheckpoint }> {
  const checkpoint = await repo.getBuildCheckpoint(project.id, checkpointId);
  if (!checkpoint || checkpoint.ownerId !== project.ownerId) {
    throw new BuildProjectError(404, 'CHECKPOINT_NOT_FOUND', 'Checkpoint not found.');
  }
  const saved = await repo.saveBuildProject({
    ...project,
    workingFiles: { ...checkpoint.filesSnapshot },
    updatedAt: nowIso,
  });
  return { project: saved, checkpoint };
}

export async function draftSyncProject(
  repo: CraftRepository,
  project: StoredBuildProject,
  workingFilesInput: unknown,
  adrs: Array<{ decision: string; choice: string }> | undefined,
  nowIso: string,
): Promise<StoredBuildProject> {
  const cleanFiles = sanitizeVfsFiles(workingFilesInput);
  const updated: StoredBuildProject = {
    ...project,
    workingFiles: cleanFiles,
    adrs: mergeAdrs(project.adrs, adrs),
    updatedAt: nowIso,
  };
  return repo.saveBuildProject(updated);
}

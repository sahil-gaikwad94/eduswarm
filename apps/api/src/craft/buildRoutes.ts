/**
 * Craft Build API (Part 3).
 *
 * Routes (all under the existing `/api/craft` gate + auth except where noted):
 *   POST  /api/craft/build/compile                 SSE; architect/scaffold/verify via runtime, local fallback
 *   GET   /api/craft/build/blueprints/:id          owner-scoped blueprint + active session
 *   PATCH /api/craft/build/sessions/:id/workspace  persist workspace files, passed commits, hints
 *   POST  /api/craft/build/:id/verify              browser verification report (verified / failed)
 *   POST  /api/craft/build/:id/repair              runtime repair from browser failure trace (max 2)
 *   POST  /api/craft/build/hint                    L1/L2/L3 diff-aware Socratic co-pilot (+ local fallback)
 *   POST  /api/craft/github/export                 create repo + push files using the request-scoped token
 *
 * No code is executed on the server: the browser Web Worker is the runtime and
 * the runtime service only does syntax/AST checks. Tokens are never stored or
 * logged. Idempotency-Key is honoured on compile, repair and export.
 */
import { randomUUID } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { StoredUser } from '../store.js';
import type { CraftRepository } from './repository.js';
import type { BuildRuntime, StoredBuildBlueprint, StoredBuildSession } from './schemas.js';
import { isValidCraftId } from './schemas.js';
import { resolveCraftGoal, type CraftRuntimeFetch } from './routes.js';
import {
  BUILD_MAX_REPAIRS,
  BuildSchemaError,
  buildBlueprintView,
  buildSessionView,
  cleanBuildProse,
  cleanBuildText,
  compiledBlueprintSlug,
  initialWorkspaceFiles,
  languageForRuntime,
  localCompiledBlueprint,
  normalizeBuildRuntime,
  normalizeCompiledBlueprint,
  normalizeDifficulty,
  normalizeTrack,
  readIdempotencyKey,
  sanitizeBuildSourceContext,
  sanitizeBuildTitle,
  sanitizeHintLevels,
  sanitizePassedCommits,
  sanitizeWorkspaceFiles,
  sha256Hex,
  stripBuildSentinels,
  type CompiledBlueprintDraft,
} from './buildSchemas.js';

export const BUILD_COMPILE_RUNTIME_TIMEOUT_MS = 600_000;
export const BUILD_REPAIR_RUNTIME_TIMEOUT_MS = 600_000;
export const BUILD_HINT_RUNTIME_TIMEOUT_MS = 60_000;
export const BUILD_SSE_HEARTBEAT_MS = 15_000;
export const BUILD_HOURLY_WINDOW_MS = 3_600_000;
export const BUILD_DAILY_WINDOW_MS = 86_400_000;

export type BuildRateLimitAction = 'compile' | 'repair' | 'hint' | 'export';
export const BUILD_RATE_LIMITS: Record<BuildRateLimitAction, number> = {
  compile: 5,
  repair: 5,
  hint: 30,
  export: 5,
};

export type CraftBuildRouteDeps = {
  repo?: CraftRepository;
  getRepo?: () => Promise<CraftRepository>;
  store?: unknown;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  param: (value: string | string[] | undefined) => string;
  now?: () => string;
  runtime?: string;
  runtimeFetch?: CraftRuntimeFetch;
  runtimeSecret?: string;
  githubFetch?: CraftRuntimeFetch;
  rateLimits?: Partial<Record<BuildRateLimitAction, number>>;
  /** Overrides the per-action window for tests. */
  rateWindowMs?: number;
  heartbeatMs?: number;
  runtimeTimeoutMs?: number;
};

type JsonResult = { status: number; body: unknown; headers?: Record<string, string> };

class BuildRouteError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code: string,
    public readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'BuildRouteError';
  }
}

/* ---------------------------------------------------------------- helpers */

function currentNow(deps: Pick<CraftBuildRouteDeps, 'now'>): string {
  return deps.now ? deps.now() : new Date().toISOString();
}

function fail(res: Response, status: number, error: string, code?: string, extra: Record<string, unknown> = {}) {
  if (res.headersSent) {
    if (!res.writableEnded) {
      try { res.end(); } catch { /* already finished */ }
    }
    return;
  }
  const req = (res as any).req as Request | undefined;
  const correlationId = ((req as any)?.correlationId as string | undefined)
    || (res.locals?.correlationId as string | undefined);
  const retryable = (extra.retryable as boolean | undefined) ?? (status >= 500 || status === 429);
  return res.status(status).json({
    error,
    ...(code ? { code } : {}),
    retryable,
    ...(correlationId ? { correlationId } : {}),
    ...extra,
  });
}

function handleBuildError(res: Response, error: unknown, fallback: string, code: string) {
  if (res.headersSent) {
    if (!res.writableEnded) {
      try { res.end(); } catch { /* closed */ }
    }
    return;
  }
  if (error instanceof BuildRouteError) {
    return fail(res, error.status, error.message, error.code, error.extra);
  }
  if (error instanceof BuildSchemaError) {
    return fail(res, 422, error.message, code, { retryable: false, errors: error.details });
  }
  console.error(JSON.stringify({
    craft: true, part: 3, code, route: ((res as any).req as Request | undefined)?.path || 'unknown',
    error: String((error as Error)?.message || error).slice(0, 300),
  }));
  return fail(res, 500, fallback, code, { retryable: true });
}

function clientIp(req: Request): string {
  return req.ip || req.socket?.remoteAddress || 'anon';
}

function sessionKeyForLogs(req: Request): string {
  return ((req as any).correlationId as string | undefined) || '-';
}

function runtimeBase(deps: CraftBuildRouteDeps): string {
  return String(deps.runtime || '').replace(/\/+$/, '');
}

function runtimeHeaders(secret?: string): Record<string, string> {
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  if (secret) headers['x-eduswarm-runtime-secret'] = secret;
  return headers;
}

/** Attach the runtime's upstream event stream to our SSE response. */
async function fetchWithTimeout(
  fetchImpl: CraftRuntimeFetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Awaited<ReturnType<typeof globalThis.fetch>>> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      try { controller.abort(); } catch { /* ignore */ }
      reject(new Error('Upstream request timed out'));
    }, timeoutMs);
  });
  try {
    return await Promise.race([
      fetchImpl(url, { ...init, signal: controller.signal }),
      timeout,
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function readChunkWithTimeout(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  timeoutMs: number,
): Promise<{ done: boolean; value?: Uint8Array }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      reader.read(),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('Upstream stream timed out')), Math.max(1, timeoutMs));
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function parseSseBlock(block: string): { event: string; data: unknown } | null {
  let event = 'message';
  const dataLines: string[] = [];
  for (const line of block.split('\n')) {
    if (!line || line.startsWith(':')) continue;
    if (line.startsWith('event:')) event = line.slice(6).trim() || 'message';
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
  }
  if (!dataLines.length) {
    return event === 'message' ? null : { event, data: null };
  }
  const raw = dataLines.join('\n');
  let data: unknown = raw;
  try { data = JSON.parse(raw); } catch { /* plain text payload */ }
  return { event, data };
}

type SseWriter = {
  send: (event: string, data: unknown) => boolean;
  comment: (text: string) => void;
  close: () => void;
};

function openSse(res: Response): SseWriter {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();
  let closed = false;
  res.once('close', () => { closed = true; });
  return {
    send(event: string, data: unknown): boolean {
      if (closed || res.writableEnded || res.destroyed) return false;
      try {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        return true;
      } catch {
        closed = true;
        return false;
      }
    },
    comment(text: string): void {
      if (closed || res.writableEnded || res.destroyed) return;
      try { res.write(`: ${text}\n\n`); } catch { closed = true; }
    },
    close(): void {
      if (closed || res.writableEnded) return;
      closed = true;
      try { res.end(); } catch { /* ignore */ }
    },
  };
}

/** Call the runtime compile SSE/JSON endpoint and collect the blueprint. */
async function callRuntimeCompile(args: {
  runtimeUrl: string;
  fetchImpl: CraftRuntimeFetch;
  secret?: string;
  payload: Record<string, unknown>;
  timeoutMs: number;
  onStatus: (event: Record<string, unknown>) => void;
}): Promise<unknown> {
  const url = `${args.runtimeUrl}/v1/craft/build/compile`;
  const response = await fetchWithTimeout(args.fetchImpl, url, {
    method: 'POST',
    headers: runtimeHeaders(args.secret),
    body: JSON.stringify(args.payload),
  }, args.timeoutMs);
  if (!response.ok) {
    let detail = '';
    try { detail = (await response.text()).slice(0, 200); } catch { /* ignore */ }
    throw new Error(`Runtime compile returned ${response.status}${detail ? `: ${detail}` : ''}`);
  }
  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/event-stream')) {
    const text = await response.text();
    let parsed: any;
    try { parsed = JSON.parse(text); } catch { throw new Error('Runtime compile returned invalid JSON'); }
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.events)) {
      for (const event of parsed.events) {
        if (event && typeof event === 'object' && String(event.type || '') === 'status') args.onStatus(event);
      }
    }
    const blueprint = parsed && typeof parsed === 'object' && parsed.blueprint ? parsed.blueprint : parsed;
    if (!blueprint || typeof blueprint !== 'object') throw new Error('Runtime compile returned no blueprint');
    return blueprint;
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('Runtime compile stream was empty');
  const decoder = new TextDecoder();
  const deadline = Date.now() + args.timeoutMs;
  let buffer = '';
  let blueprint: unknown = null;
  let upstreamError: string | null = null;
  let finished = false;
  const dispatch = (block: string): boolean => {
    const parsed = parseSseBlock(block);
    if (!parsed) return false;
    const data: any = parsed.data;
    const type = parsed.event !== 'message' ? parsed.event : String(data && typeof data === 'object' ? data.type || 'status' : 'status');
    if (type === 'status') {
      args.onStatus(data && typeof data === 'object' ? data : { message: String(data ?? '') });
    } else if (type === 'blueprint') {
      blueprint = data && typeof data === 'object' && (data as any).blueprint ? (data as any).blueprint : data;
    } else if (type === 'error') {
      upstreamError = String(data && typeof data === 'object' ? (data.error || data.message || 'Runtime compile failed') : data);
    } else if (type === 'done') {
      return true;
    }
    return false;
  };
  try {
    while (!finished) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error('Runtime compile timed out');
      const chunk = await readChunkWithTimeout(reader, remaining);
      if (chunk.value) buffer += decoder.decode(chunk.value, { stream: true });
      buffer = buffer.replace(/\r\n/g, '\n');
      let sep = buffer.indexOf('\n\n');
      while (sep >= 0) {
        const block = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        if (dispatch(block)) { finished = true; break; }
        sep = buffer.indexOf('\n\n');
      }
      if (chunk.done) {
        buffer += decoder.decode();
        if (!finished && buffer.trim()) dispatch(buffer);
        break;
      }
    }
  } finally {
    try { await reader.cancel(); } catch { /* stream already closed */ }
  }
  if (!blueprint && upstreamError) throw new Error(upstreamError);
  if (!blueprint) throw new Error('Runtime compile returned no blueprint');
  return blueprint;
}

type SourceResolution = {
  title: string;
  sourceContext: string;
  sourceKind: string;
  sourceItemId: string;
  sourceTitle: string;
  sourceUrl?: string;
  cacheKey: string;
  sourceCardId: string | null;
};

async function resolveCompileSource(args: {
  repo: CraftRepository;
  user: StoredUser;
  body: Record<string, unknown>;
  param: (value: string | string[] | undefined) => string;
  runtime: BuildRuntime;
  track: string;
}): Promise<SourceResolution> {
  const { repo, user, body, runtime, track } = args;
  const itemIdRaw = body.itemId ?? body.item_id;
  if (itemIdRaw !== undefined && typeof itemIdRaw !== 'string') {
    throw new BuildRouteError(400, 'itemId must be a string.', 'BAD_ITEM_ID');
  }
  const itemId = args.param(typeof itemIdRaw === 'string' ? itemIdRaw : undefined);
  if (itemIdRaw !== undefined && !isValidCraftId(itemId)) {
    throw new BuildRouteError(400, 'Invalid item id.', 'BAD_ITEM_ID');
  }
  const explicitTitle = body.title !== undefined ? sanitizeBuildTitle(body.title, 200) : '';
  const explicitContext = body.sourceContext !== undefined || body.source_context !== undefined
    ? sanitizeBuildSourceContext(body.sourceContext ?? body.source_context)
    : '';

  if (itemId) {
    const feedItem = await repo.getFeedItem(itemId);
    const article = feedItem ? null : await repo.getUserArticle(user.id, itemId);
    if (!feedItem && !article) throw new BuildRouteError(404, 'Item not found.', 'NOT_FOUND');
    if (feedItem) {
      const insights = Array.isArray(feedItem.insights) ? feedItem.insights.join('\n') : '';
      const parts = [
        `Title: ${feedItem.title}`,
        `Source: ${feedItem.sourceName || feedItem.sourceKind || 'feed'}`,
        feedItem.summary ? `Summary: ${feedItem.summary}` : '',
        insights ? `Insights:\n${insights}` : '',
        feedItem.content ? `Content:\n${String(feedItem.content).slice(0, 9000)}` : '',
        explicitContext ? `Learner brief:\n${explicitContext}` : '',
        Array.isArray(feedItem.tags) && feedItem.tags.length ? `Tags: ${feedItem.tags.join(', ')}` : '',
        feedItem.url ? `URL: ${feedItem.url}` : '',
      ].filter(Boolean);
      return {
        title: explicitTitle || sanitizeBuildTitle(feedItem.title, 200) || 'Build project',
        sourceContext: parts.join('\n\n').slice(0, 16000),
        sourceKind: 'feed',
        sourceItemId: itemId,
        sourceTitle: feedItem.title,
        ...(feedItem.url ? { sourceUrl: feedItem.url } : {}),
        cacheKey: `item:${itemId}:${track}:${runtime}`,
        sourceCardId: itemId,
      };
    }
    const sections = (article!.sections || []).map((section) => `## ${section.heading}\n${section.body}`).join('\n\n');
    const parts = [
      `Title: ${article!.title}`,
      article!.summary ? `Summary: ${article!.summary}` : '',
      sections ? `Field note:\n${sections.slice(0, 9000)}` : '',
      explicitContext ? `Learner brief:\n${explicitContext}` : '',
      Array.isArray(article!.topics) && article!.topics.length ? `Topics: ${article!.topics.join(', ')}` : '',
    ].filter(Boolean);
    return {
      title: explicitTitle || sanitizeBuildTitle(article!.title, 200) || 'Build project',
      sourceContext: parts.join('\n\n').slice(0, 16000),
      sourceKind: 'field_note',
      sourceItemId: itemId,
      sourceTitle: article!.title,
      cacheKey: `item:${itemId}:${track}:${runtime}`,
      sourceCardId: itemId,
    };
  }

  const context = explicitContext || explicitTitle;
  if (!context.trim()) {
    throw new BuildRouteError(400, 'Send an itemId or a title/sourceContext to compile a build.', 'BAD_REQUEST');
  }
  const derivedTitle = explicitTitle
    || sanitizeBuildTitle(context.split('\n').map((line) => line.trim()).find(Boolean) || '', 200)
    || 'Build project';
  const cacheKey = `prompt:${sha256Hex(`${derivedTitle}|${context}`).slice(0, 32)}:${track}:${runtime}`;
  return {
    title: derivedTitle,
    sourceContext: context,
    sourceKind: 'prompt',
    sourceItemId: '',
    sourceTitle: derivedTitle,
    cacheKey,
    sourceCardId: null,
  };
}

function compiledSession(ownerId: string, blueprint: StoredBuildBlueprint, nowIso: string, sourceKind = 'feed'): StoredBuildSession {
  const commitCount = Math.max(1, (blueprint.commits || []).length);
  return {
    id: randomUUID(),
    ownerId,
    blueprintId: blueprint.id,
    title: blueprint.title,
    status: 'active',
    currentStep: 0,
    state: {
      stepCount: commitCount,
      kind: 'compiled',
      sourceKind,
      sourceItemId: String((blueprint.config as Record<string, unknown> | undefined)?.sourceItemId || ''),
    },
    createdAt: nowIso,
    updatedAt: nowIso,
    currentCommitIndex: 0,
    workspaceFiles: initialWorkspaceFiles(blueprint),
    passedCommits: [],
    chaosPassed: false,
    hintLevelByCommit: {},
    githubRepoUrl: null,
  };
}

async function findOrCreateCompiledSession(
  repo: CraftRepository,
  ownerId: string,
  blueprint: StoredBuildBlueprint,
  nowIso: string,
  opts: { resetWorkspace?: boolean } = {},
): Promise<StoredBuildSession> {
  const sessions = await repo.listBuildSessions(ownerId, 100);
  const existing = sessions.find((entry) => entry.blueprintId === blueprint.id && entry.status === 'active');
  if (!existing) return repo.saveBuildSession(compiledSession(ownerId, blueprint, nowIso));
  if (opts.resetWorkspace || !Array.isArray(existing.workspaceFiles) || existing.workspaceFiles.length === 0) {
    return repo.saveBuildSession({
      ...existing,
      title: blueprint.title,
      workspaceFiles: initialWorkspaceFiles(blueprint),
      passedCommits: opts.resetWorkspace ? [] : (existing.passedCommits || []),
      chaosPassed: opts.resetWorkspace ? false : Boolean(existing.chaosPassed),
      hintLevelByCommit: opts.resetWorkspace ? {} : (existing.hintLevelByCommit || {}),
      updatedAt: nowIso,
    });
  }
  return existing;
}

function storedBlueprintFromDraft(args: {
  draft: CompiledBlueprintDraft;
  user: StoredUser;
  goal: string;
  slug: string;
  existing?: StoredBuildBlueprint | null;
  source: SourceResolution;
  body: Record<string, unknown>;
  nowIso: string;
}): StoredBuildBlueprint {
  const { draft, user, goal, slug, existing, source, nowIso } = args;
  return {
    id: existing?.id || randomUUID(),
    slug,
    title: draft.title,
    goal,
    summary: draft.subtitle || `${draft.title} — ${draft.commits.length} progressive commits.`,
    steps: [],
    config: {
      sourceItemId: source.sourceItemId,
      sourceKind: source.sourceKind,
      sourceTitle: source.sourceTitle,
      ...(source.sourceUrl ? { sourceUrl: source.sourceUrl } : {}),
      generatedBy: draft.generatedBy,
      sourceContext: source.sourceContext.slice(0, 12000),
      track: draft.track,
      runtime: draft.runtime,
      difficulty: draft.difficulty,
    },
    version: existing ? Math.max(1, Number(existing.version || 1)) : 1,
    status: 'published',
    ownerId: user.id,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
    kind: 'compiled',
    track: draft.track,
    runtime: draft.runtime,
    language: draft.language,
    subtitle: draft.subtitle,
    difficulty: draft.difficulty,
    estimatedMins: draft.estimatedMins,
    conceptTags: draft.conceptTags,
    sourceCardId: draft.sourceCardId,
    verificationStatus: draft.verificationStatus,
    verificationErrors: draft.verificationErrors,
    repairAttempts: draft.repairAttempts,
    verifiedAt: draft.verifiedAt,
    starterFiles: draft.starterFiles,
    commits: draft.commits,
    generatedBy: draft.generatedBy,
  };
}

function runtimeBlueprintPayload(blueprint: StoredBuildBlueprint): Record<string, unknown> {
  const config = (blueprint.config || {}) as Record<string, unknown>;
  return {
    title: blueprint.title,
    subtitle: blueprint.subtitle || '',
    track: blueprint.track || 'read_practical',
    runtime: blueprint.runtime || 'webworker_js',
    language: blueprint.language || languageForRuntime(blueprint.runtime || 'webworker_js'),
    difficulty: blueprint.difficulty || 'intermediate',
    estimatedMins: blueprint.estimatedMins || 45,
    conceptTags: blueprint.conceptTags || [],
    sourceCardId: blueprint.sourceCardId ?? null,
    verificationStatus: blueprint.verificationStatus || 'pending_client_verify',
    verificationErrors: blueprint.verificationErrors || [],
    repairAttempts: blueprint.repairAttempts || 0,
    starterFiles: blueprint.starterFiles || [],
    commits: blueprint.commits || [],
    generatedBy: blueprint.generatedBy || 'runtime',
    sourceContext: String(config.sourceContext || blueprint.summary || blueprint.title),
    summary: blueprint.summary,
  };
}

function localHintText(args: {
  level: number;
  commitTitle: string;
  contract: string;
  diff: string;
  failure: string;
  chaos: boolean;
}): string {
  const { level } = args;
  const failureLine = args.failure.split('\n').map((line) => line.trim()).filter(Boolean)[0] || '';
  const diffLines = args.diff.split('\n').map((line) => line.trim()).filter(Boolean);
  const changed = diffLines.filter((line) => line.startsWith('+') || (!line.startsWith('-') && !line.startsWith('@@')));
  const placeholder = changed.find((line) => /TODO|NotImplemented|raise\b|throw new Error|pass\b/.test(line));
  const contractLine = args.contract.split('\n').map((line) => line.trim()).filter(Boolean)[0]
    || 'the contract for this commit';
  if (level <= 1) {
    return [
      failureLine
        ? `Start from the failing check: "${failureLine.slice(0, 160)}".`
        : 'Start from the contract of this commit and the tests that exercise it.',
      `Question 1: which invariant in "${contractLine.slice(0, 180)}" does your current code assume instead of enforce?`,
      `Question 2: what happens on the boundary case (empty value, duplicate, or missing item) in ${args.commitTitle.toLowerCase()}${args.chaos ? ' under the chaos cases' : ''}?`,
    ].join('\n');
  }
  if (level === 2) {
    const lines = [`Focus on this commit: ${args.commitTitle}.`];
    if (failureLine) lines.push(`The failure points here: ${failureLine.slice(0, 220)}`);
    if (placeholder) {
      lines.push(`Inspect the unfinished or placeholder line in your draft: \`${placeholder.trim().slice(0, 140)}\`. It does not yet satisfy the contract.`);
    } else if (changed.length) {
      lines.push(`Inspect your latest change around: \`${changed[changed.length - 1].trim().slice(0, 140)}\`. Check the order of validation versus mutation and the return value.`);
    } else {
      lines.push(`Your focus zone still looks close to the seed. Compare its signature and return values with: ${contractLine.slice(0, 200)}`);
    }
    lines.push(`Re-check the edge cases named in the contract before you run${args.chaos ? ' the chaos tests' : ' the tests'}.`);
    return lines.join('\n');
  }
  return [
    'Pseudocode outline (not a solution):',
    `1. Read the contract for "${args.commitTitle}".${placeholder ? ` Start by replacing the placeholder line: \`${placeholder.trim().slice(0, 120)}\`.` : ''}`,
    `2. Validate inputs first: ${contractLine.slice(0, 160)}`,
    '3. Apply the smallest mutation that enforces the invariant (check duplicates and limits before writing).',
    '4. Return the exact value the tests compare against and keep earlier commit behavior intact.',
    `5. Run the tests${args.chaos ? ' and the chaos suite' : ''}; read only the first failing assertion before editing again.`,
  ].join('\n');
}

function safeRepoName(title: string): string {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
  const name = base || 'eduswarm-build';
  return /^[a-z0-9]/.test(name) ? name : `build-${name}`;
}

function markdownEscape(value: string): string {
  return value.replace(/[<>]/g, '').slice(0, 400);
}

function buildReadme(blueprint: StoredBuildBlueprint, repoUrlFallback?: string): string {
  const commits = blueprint.commits || [];
  const verified = blueprint.verificationStatus === 'verified';
  const lines: string[] = [
    `# ${markdownEscape(blueprint.title)}`,
    '',
    blueprint.subtitle ? `${markdownEscape(blueprint.subtitle)}` : '',
    '',
    `![EduSwarm ${verified ? 'client-verified' : 'build'}](https://img.shields.io/badge/EduSwarm-${verified ? 'client--verified-2ea44f' : 'pending%20verification-f5a623'})`,
    '',
    `- Runtime: \`${blueprint.runtime || 'webworker_js'}\` (${blueprint.language || 'javascript'})`,
    `- Track: \`${blueprint.track || 'read_practical'}\``,
    `- Difficulty: ${blueprint.difficulty || 'intermediate'} · about ${blueprint.estimatedMins || 45} minutes`,
    blueprint.conceptTags?.length ? `- Concepts: ${blueprint.conceptTags.map((tag) => `\`${markdownEscape(tag)}\``).join(', ')}` : '',
    repoUrlFallback ? `- Source: ${repoUrlFallback}` : '',
    '',
    '## Progressive commits',
    '',
    ...commits.map((commit, index) => [
      `### ${index + 1}. ${markdownEscape(commit.title)}`,
      '',
      commit.mentalModel ? markdownEscape(commit.mentalModel) : '',
      '',
      `- Focus file: \`${commit.focusFile}\``,
      `- Contract: ${markdownEscape(commit.contractSpec)}`,
      '',
    ].join('\n')),
    '## Tests',
    '',
    'Tests run in the browser Web Worker inside EduSwarm and are exported under `tests/`.',
    '',
    `_Generated by EduSwarm Craft (${blueprint.generatedBy || 'runtime'})._`,
    '',
  ];
  return lines.filter((line, index, arr) => !(line === '' && arr[index - 1] === '')).join('\n').slice(0, 60_000);
}

/* ---------------------------------------------------------------- register */

export function registerCraftBuildRoutes(app: Express, deps: CraftBuildRouteDeps): void {
  const { requireUser, param } = deps;
  const nowIso = () => currentNow(deps);
  const limits: Record<BuildRateLimitAction, number> = { ...BUILD_RATE_LIMITS, ...(deps.rateLimits || {}) };
  const heartbeatMs = Math.max(5, deps.heartbeatMs ?? BUILD_SSE_HEARTBEAT_MS);
  const defaultTimeoutMs = Math.max(50, deps.runtimeTimeoutMs ?? BUILD_COMPILE_RUNTIME_TIMEOUT_MS);
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const MAX_BUCKETS = 5000;

  const resolveRepo = async (): Promise<CraftRepository> => {
    if (deps.repo) return deps.repo;
    if (deps.getRepo) return deps.getRepo();
    throw new Error('Craft repository is not configured');
  };

  const windowFor = (action: BuildRateLimitAction): number => {
    if (deps.rateWindowMs !== undefined) return Math.max(1, deps.rateWindowMs);
    return action === 'export' ? BUILD_DAILY_WINDOW_MS : BUILD_HOURLY_WINDOW_MS;
  };

  const rateLimited = (action: BuildRateLimitAction, identity: string): boolean => {
    const nowMs = Date.parse(nowIso()) || Date.now();
    if (buckets.size > MAX_BUCKETS) {
      for (const [key, slot] of buckets) if (slot.resetAt <= nowMs) buckets.delete(key);
      while (buckets.size > MAX_BUCKETS) {
        const oldest = buckets.keys().next().value as string | undefined;
        if (!oldest) break;
        buckets.delete(oldest);
      }
    }
    const key = `${action}:${identity}`;
    const slot = buckets.get(key);
    const perWindow = Math.max(1, Math.round(Number(limits[action]) || 1));
    const windowMs = windowFor(action);
    if (!slot || slot.resetAt <= nowMs) {
      buckets.set(key, { count: 1, resetAt: nowMs + windowMs });
      return false;
    }
    slot.count += 1;
    return slot.count > perWindow;
  };

  const rateFail = (res: Response, action: BuildRateLimitAction) => {
    res.setHeader('Retry-After', String(Math.ceil(windowFor(action) / 1000)));
    return fail(res, 429, 'Too many Craft Build requests — please slow down.', 'RATE_LIMITED', { retryable: true });
  };

  const runIdempotentJson = async (
    req: Request,
    res: Response,
    repo: CraftRepository,
    user: StoredUser,
    scope: string,
    work: () => Promise<JsonResult>,
  ): Promise<void> => {
    const { key, invalid } = readIdempotencyKey(req);
    if (invalid) {
      fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      return;
    }
    if (!key) {
      const out = await work();
      sendJson(res, out);
      return;
    }
    const begin = await repo.beginIdempotency(user.id, scope, key, nowIso());
    if (begin.state === 'completed') {
      sendJson(res, {
        status: begin.record.responseStatus || 200,
        body: begin.record.responseBody,
        headers: { 'Idempotency-Replayed': 'true' },
      });
      return;
    }
    if (begin.state === 'in_progress') {
      res.setHeader('Retry-After', '1');
      fail(res, 409, 'A request with this Idempotency-Key is still being processed.', 'IDEMPOTENCY_IN_PROGRESS', { retryable: true });
      return;
    }
    try {
      const out = await work();
      await repo.completeIdempotency(user.id, scope, key, out.status, out.body, nowIso());
      sendJson(res, out);
    } catch (error) {
      await repo.failIdempotency(user.id, scope, key).catch(() => undefined);
      throw error;
    }
  };

  const sendJson = (res: Response, out: JsonResult) => {
    if (out.headers) {
      for (const [key, value] of Object.entries(out.headers)) res.setHeader(key, value);
    }
    return res.status(out.status).json(out.body);
  };

  const readBodyObject = (req: Request, res: Response): Record<string, unknown> | null => {
    if (req.body === undefined || req.body === null) return {};
    if (typeof req.body !== 'object' || Array.isArray(req.body)) {
      fail(res, 400, 'Send a JSON object.', 'BAD_REQUEST');
      return null;
    }
    return req.body as Record<string, unknown>;
  };

  const loadOwnedBlueprint = async (
    repo: CraftRepository,
    user: StoredUser,
    rawId: unknown,
  ): Promise<{ blueprint: StoredBuildBlueprint } | { error: BuildRouteError }> => {
    const id = param(typeof rawId === 'string' ? rawId : undefined);
    if (!isValidCraftId(id)) return { error: new BuildRouteError(400, 'Invalid blueprint id.', 'BAD_BLUEPRINT_ID') };
    const blueprint = await repo.getBuildBlueprint(id);
    if (!blueprint || (blueprint.ownerId && blueprint.ownerId !== user.id)) {
      return { error: new BuildRouteError(404, 'Build blueprint not found.', 'NOT_FOUND') };
    }
    return { blueprint };
  };

  // ------------------------------------------------ POST build compile (SSE)

  app.post('/api/craft/build/compile', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const body = readBodyObject(req, res);
      if (!body) return;
      if (body.runtime !== undefined && typeof body.runtime !== 'string') {
        return fail(res, 400, 'runtime must be a string.', 'BAD_RUNTIME');
      }
      const runtime = normalizeBuildRuntime(body.runtime);
      const track = normalizeTrack(body.track);
      const difficulty = normalizeDifficulty(body.difficulty);
      const idem = readIdempotencyKey(req);
      if (idem.invalid) return fail(res, 400, 'Invalid idempotency key.', 'BAD_IDEMPOTENCY_KEY');
      const repo = await resolveRepo();

      // Resolve the source first so bad ids fail as JSON before any SSE frame.
      const source = await resolveCompileSource({ repo, user, body, param, runtime, track });
      const slug = compiledBlueprintSlug(user.id, source.cacheKey);
      const idemScope = 'craft:build:compile';
      if (idem.key) {
        const begin = await repo.beginIdempotency(user.id, idemScope, idem.key, nowIso());
        if (begin.state === 'completed') {
          res.setHeader('Idempotency-Replayed', 'true');
          const writer = openSse(res);
          writer.send('status', { type: 'status', stage: 'replay', message: 'Replaying your compiled blueprint' });
          const storedBody = begin.record.responseBody;
          writer.send('blueprint', storedBody && typeof storedBody === 'object' && !Array.isArray(storedBody)
            ? { ...(storedBody as Record<string, unknown>), replayed: true }
            : storedBody);
          writer.send('done', { type: 'done', ok: true, replayed: true });
          writer.close();
          return;
        }
        if (begin.state === 'in_progress') {
          res.setHeader('Retry-After', '1');
          return fail(res, 409, 'A request with this Idempotency-Key is still being processed.', 'IDEMPOTENCY_IN_PROGRESS', { retryable: true });
        }
      }

      const releaseIdem = async () => {
        if (idem.key) await repo.failIdempotency(user.id, idemScope, idem.key).catch(() => undefined);
      };
      let heartbeat: ReturnType<typeof setInterval> | null = null;

      try {
        const cached = await repo.getBuildBlueprintBySlug(slug);
        const cachedExhausted = Boolean(cached
          && cached.verificationStatus === 'failed'
          && Number(cached.repairAttempts || 0) >= BUILD_MAX_REPAIRS);
        if (cached && !cachedExhausted && cached.ownerId === user.id && cached.kind === 'compiled' && (cached.commits || []).length) {
          const session = await findOrCreateCompiledSession(repo, user.id, cached, nowIso());
          const payload = { ok: true, replayed: true, generatedBy: cached.generatedBy || 'runtime', blueprint: buildBlueprintView(cached), session: buildSessionView(session) };
          const writer = openSse(res);
          writer.send('status', { type: 'status', stage: 'cache', message: 'Loaded your saved blueprint' });
          writer.send('blueprint', payload);
          writer.send('done', { type: 'done', ok: true, replayed: true, generatedBy: payload.generatedBy });
          if (idem.key) await repo.completeIdempotency(user.id, idemScope, idem.key, 200, payload, nowIso());
          writer.close();
          return;
        }

        if (rateLimited('compile', user.id)) {
          await releaseIdem();
          return rateFail(res, 'compile');
        }

        const writer = openSse(res);
        heartbeat = setInterval(() => writer.comment('heartbeat'), heartbeatMs);
        if (typeof heartbeat.unref === 'function') heartbeat.unref();
        const emitStatus = (event: Record<string, unknown>) => {
          writer.send('status', { type: 'status', ...event });
        };
        emitStatus({ stage: 'architect', message: 'Sending the brief to the build compiler' });

        let draft: CompiledBlueprintDraft | null = null;
        let fallbackReason = '';
        const fetchImpl = deps.runtimeFetch || (globalThis.fetch as unknown as CraftRuntimeFetch | undefined);
        const runtimeUrl = runtimeBase(deps);
        if (fetchImpl && runtimeUrl) {
          try {
            const rawBlueprint = await callRuntimeCompile({
              runtimeUrl,
              fetchImpl,
              secret: deps.runtimeSecret,
              timeoutMs: defaultTimeoutMs,
              payload: {
                source_context: source.sourceContext,
                runtime,
                title: source.title,
                track,
                difficulty,
                source_card_id: source.sourceCardId,
              },
              onStatus: (event) => emitStatus(event),
            });
            draft = normalizeCompiledBlueprint(rawBlueprint, {
              runtime,
              track,
              difficulty,
              title: source.title,
              sourceCardId: source.sourceCardId,
              generatedBy: 'runtime',
              nowIso: nowIso(),
            });
            if (draft.verificationStatus === 'failed' && draft.verificationErrors.length) {
              emitStatus({ stage: 'verify', message: `Runtime gate flagged ${draft.verificationErrors.length} issue(s)` });
            }
          } catch (error) {
            console.warn(JSON.stringify({
              craft: true, part: 3, code: 'BUILD_COMPILE_FALLBACK',
              correlationId: sessionKeyForLogs(req),
              error: String((error as Error)?.message || error).slice(0, 200),
            }));
            fallbackReason = 'Runtime unavailable — compiled an offline blueprint.';
            draft = null;
          }
        } else {
          fallbackReason = 'Build runtime is offline — compiled an offline blueprint.';
        }

        if (!draft) {
          emitStatus({ stage: 'fallback', message: fallbackReason });
          draft = localCompiledBlueprint({
            title: source.title,
            runtime,
            track,
            difficulty,
            sourceCardId: source.sourceCardId,
          });
        }

        const existing = await repo.getBuildBlueprintBySlug(slug);
        const stored = await repo.saveBuildBlueprint(storedBlueprintFromDraft({
          draft,
          user,
          goal: resolveCraftGoal(user, typeof body.goal === 'string' ? body.goal : undefined),
          slug,
          existing: existing && existing.ownerId === user.id ? existing : null,
          source,
          body,
          nowIso: nowIso(),
        }));
        const session = await findOrCreateCompiledSession(repo, user.id, stored, nowIso(), {
          // Recompiling a slug (e.g. after an exhausted failed blueprint)
          // starts a clean workspace for the fresh commits.
          resetWorkspace: Boolean(existing && existing.ownerId === user.id),
        });
        const payload = {
          ok: true,
          generatedBy: draft.generatedBy,
          offline: draft.generatedBy === 'local',
          blueprint: buildBlueprintView(stored),
          session: buildSessionView(session),
        };
        writer.send('blueprint', payload);
        if (idem.key) {
          await repo.completeIdempotency(user.id, idemScope, idem.key, 200, payload, nowIso()).catch(() => undefined);
        }
        writer.send('done', { type: 'done', ok: true, generatedBy: draft.generatedBy });
        if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
        writer.close();
      } catch (error) {
        await releaseIdem();
        if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
        if (!res.headersSent) throw error;
        if (!res.writableEnded) {
          try {
            res.write(`event: error\ndata: ${JSON.stringify({ type: 'error', code: 'BUILD_COMPILE_FAILED', error: 'Your build could not be compiled — please retry.', retryable: true })}\n\n`);
            res.write(`event: done\ndata: ${JSON.stringify({ type: 'done', ok: false })}\n\n`);
            res.end();
          } catch { /* connection closed */ }
        }
      }
    } catch (error) {
      handleBuildError(res, error, 'Your build could not be compiled — please retry.', 'CRAFT_BUILD_COMPILE_ERROR');
    }
  });

  // ---------------------------------------------- GET compiled blueprint

  app.get('/api/craft/build/blueprints/:id', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const repo = await resolveRepo();
      const loaded = await loadOwnedBlueprint(repo, user, req.params.id);
      if ('error' in loaded) throw loaded.error;
      const blueprint = loaded.blueprint;
      let session: StoredBuildSession | null = null;
      if (blueprint.kind === 'compiled' || (blueprint.commits || []).length) {
        session = await findOrCreateCompiledSession(repo, user.id, blueprint, nowIso());
      } else {
        const sessions = await repo.listBuildSessions(user.id, 100);
        session = sessions.find((entry) => entry.blueprintId === blueprint.id && entry.status === 'active') || null;
      }
      res.json({
        ok: true,
        blueprint: buildBlueprintView(blueprint),
        ...(session ? { session: buildSessionView(session) } : { session: null }),
      });
    } catch (error) {
      handleBuildError(res, error, 'Your blueprint could not be loaded.', 'CRAFT_BUILD_GET_ERROR');
    }
  });

  // ------------------------------------------- PATCH build workspace state

  app.patch('/api/craft/build/sessions/:id/workspace', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const body = readBodyObject(req, res);
      if (!body) return;
      const sessionId = param(req.params.id);
      if (!isValidCraftId(sessionId)) return fail(res, 400, 'Invalid session id.', 'BAD_SESSION_ID');
      const repo = await resolveRepo();
      const session = await repo.getBuildSession(user.id, sessionId);
      if (!session) return fail(res, 404, 'Build session not found.', 'NOT_FOUND');
      const blueprint = await repo.getBuildBlueprint(session.blueprintId);
      const commitCount = Math.max(1, (blueprint?.commits || []).length);
      const patch: Partial<StoredBuildSession> = { updatedAt: nowIso() };
      if (body.workspaceFiles !== undefined) {
        if (!Array.isArray(body.workspaceFiles)) return fail(res, 400, 'workspaceFiles must be an array.', 'BAD_WORKSPACE');
        patch.workspaceFiles = sanitizeWorkspaceFiles(body.workspaceFiles);
      }
      if (body.passedCommits !== undefined) {
        if (!Array.isArray(body.passedCommits)) return fail(res, 400, 'passedCommits must be an array.', 'BAD_WORKSPACE');
        patch.passedCommits = sanitizePassedCommits(body.passedCommits, commitCount - 1);
      }
      if (body.currentCommitIndex !== undefined) {
        const index = Math.trunc(Number(body.currentCommitIndex));
        if (!Number.isFinite(index)) return fail(res, 400, 'currentCommitIndex must be a number.', 'BAD_COMMIT_INDEX');
        const clamped = Math.max(0, Math.min(commitCount - 1, index));
        patch.currentCommitIndex = clamped;
        patch.currentStep = clamped;
      }
      if (body.chaosPassed !== undefined) patch.chaosPassed = Boolean(body.chaosPassed);
      if (body.hintLevelByCommit !== undefined) patch.hintLevelByCommit = sanitizeHintLevels(body.hintLevelByCommit);
      const saved = await repo.saveBuildSession({ ...session, ...patch });
      res.json({ ok: true, session: buildSessionView(saved) });
    } catch (error) {
      handleBuildError(res, error, 'Your workspace could not be saved.', 'CRAFT_BUILD_WORKSPACE_ERROR');
    }
  });

  // ---------------------------------------------------- POST verify result

  app.post('/api/craft/build/:id/verify', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const body = readBodyObject(req, res);
      if (!body) return;
      const status = String(body.status ?? '').trim();
      if (status !== 'verified' && status !== 'failed') {
        return fail(res, 400, 'status must be "verified" or "failed".', 'BAD_VERIFY_STATUS');
      }
      const rawErrors = Array.isArray(body.errors) ? body.errors : [];
      const errors = rawErrors.map((entry) => cleanBuildText(entry, 400)).filter(Boolean).slice(0, 20);
      const repo = await resolveRepo();
      const loaded = await loadOwnedBlueprint(repo, user, req.params.id);
      if ('error' in loaded) throw loaded.error;
      const blueprint = loaded.blueprint;
      if (blueprint.kind !== 'compiled' && !(blueprint.commits || []).length) {
        return fail(res, 400, 'This blueprint is not a compiled build.', 'NOT_COMPILED');
      }
      const at = nowIso();
      const saved = await repo.saveBuildBlueprint({
        ...blueprint,
        verificationStatus: status,
        verificationErrors: status === 'verified' ? [] : (errors.length ? errors : ['Browser verification failed.']),
        verifiedAt: status === 'verified' ? at : null,
        updatedAt: at,
      });
      res.json({ ok: true, blueprint: buildBlueprintView(saved) });
    } catch (error) {
      handleBuildError(res, error, 'Your verification result could not be saved.', 'CRAFT_BUILD_VERIFY_ERROR');
    }
  });

  // ---------------------------------------------------------- POST repair

  app.post('/api/craft/build/:id/repair', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const body = readBodyObject(req, res);
      if (!body) return;
      const repo = await resolveRepo();
      const loaded = await loadOwnedBlueprint(repo, user, req.params.id);
      if ('error' in loaded) throw loaded.error;
      const blueprint = loaded.blueprint;
      if (blueprint.kind !== 'compiled' && !(blueprint.commits || []).length) {
        return fail(res, 400, 'This blueprint is not a compiled build.', 'NOT_COMPILED');
      }
      const rawTrace = Array.isArray(body.failureTrace) ? body.failureTrace
        : Array.isArray(body.failure_trace) ? body.failure_trace : [];
      const failureTrace = rawTrace.slice(0, 20).map((entry) => {
        if (typeof entry === 'string') return cleanBuildText(entry, 500);
        if (entry && typeof entry === 'object') {
          const record = entry as Record<string, unknown>;
          return {
            commitIndex: Math.max(0, Math.trunc(Number(record.commitIndex ?? record.commit_index) || 0)),
            testName: cleanBuildText(record.testName ?? record.test_name ?? 'test', 120) || 'test',
            error: cleanBuildText(record.error ?? record.message, 500),
            ...(record.chaos !== undefined ? { chaos: Boolean(record.chaos) } : {}),
          };
        }
        return null;
      }).filter((entry): entry is NonNullable<typeof entry> => entry !== null && (typeof entry === 'string' ? Boolean(entry) : Boolean((entry as any).error)));

      await runIdempotentJson(req, res, repo, user, `craft:build:repair:${blueprint.id}`, async () => {
        if (rateLimited('repair', user.id)) {
          res.setHeader('Retry-After', String(Math.ceil(windowFor('repair') / 1000)));
          throw new BuildRouteError(429, 'Too many Craft Build requests — please slow down.', 'RATE_LIMITED', { retryable: true });
        }
        // Re-read inside the idempotent block: a completed key must replay even
        // after the blueprint reached its repair limit, and concurrent requests
        // must see the latest attempt count.
        const fresh = await repo.getBuildBlueprint(blueprint.id);
        const currentBlueprint = fresh && (!fresh.ownerId || fresh.ownerId === user.id) ? fresh : blueprint;
        if (Number(currentBlueprint.repairAttempts || 0) >= BUILD_MAX_REPAIRS) {
          throw new BuildRouteError(409, 'This blueprint already used its automated repair cycles.', 'REPAIR_LIMIT_REACHED', {
            repairAttempts: currentBlueprint.repairAttempts,
            maxRepairs: BUILD_MAX_REPAIRS,
            retryable: false,
          });
        }
        const fetchImpl = deps.runtimeFetch || (globalThis.fetch as unknown as CraftRuntimeFetch | undefined);
        const runtimeUrl = runtimeBase(deps);
        if (!fetchImpl || !runtimeUrl) {
          throw new BuildRouteError(503, 'The build repair service is unavailable — retry shortly.', 'BUILD_REPAIR_UNAVAILABLE', { retryable: true });
        }
        let response: Awaited<ReturnType<typeof globalThis.fetch>>;
        try {
          response = await fetchWithTimeout(fetchImpl, `${runtimeUrl}/v1/craft/build/repair`, {
            method: 'POST',
            headers: runtimeHeaders(deps.runtimeSecret),
            body: JSON.stringify({
              blueprint: runtimeBlueprintPayload(currentBlueprint),
              failure_trace: failureTrace.length ? failureTrace : ['Browser verification failed.'],
            }),
          }, deps.runtimeTimeoutMs ?? BUILD_REPAIR_RUNTIME_TIMEOUT_MS);
        } catch (error) {
          throw new BuildRouteError(503, 'The build repair service is unavailable — retry shortly.', 'BUILD_REPAIR_UNAVAILABLE', {
            retryable: true,
            detail: String((error as Error)?.message || error).slice(0, 120),
          });
        }
        if (!response.ok) {
          throw new BuildRouteError(503, 'The build repair service could not repair this blueprint — retry shortly.', 'BUILD_REPAIR_UNAVAILABLE', {
            retryable: true,
            upstreamStatus: response.status,
          });
        }
        let parsed: any;
        try { parsed = await response.json(); } catch { throw new BuildRouteError(502, 'The repair service returned invalid JSON.', 'BUILD_REPAIR_INVALID', { retryable: true }); }
        const rawBlueprint = parsed && typeof parsed === 'object' && parsed.blueprint ? parsed.blueprint : parsed;
        let draft: CompiledBlueprintDraft;
        try {
          draft = normalizeCompiledBlueprint(rawBlueprint, {
            runtime: currentBlueprint.runtime || 'webworker_js',
            track: currentBlueprint.track,
            difficulty: currentBlueprint.difficulty,
            title: currentBlueprint.title,
            sourceCardId: currentBlueprint.sourceCardId ?? null,
            generatedBy: 'runtime',
            nowIso: nowIso(),
          });
        } catch (error) {
          if (error instanceof BuildSchemaError) {
            throw new BuildRouteError(502, 'The repair service returned a blueprint that failed validation.', 'BUILD_REPAIR_INVALID', {
              retryable: true,
              errors: error.details.slice(0, 8),
            });
          }
          throw error;
        }
        const attempts = Math.max(Number(currentBlueprint.repairAttempts || 0) + 1, draft.repairAttempts);
        const at = nowIso();
        const nextStatus = draft.verificationStatus === 'failed' ? 'failed' : 'pending_client_verify';
        const saved = await repo.saveBuildBlueprint({
          ...currentBlueprint,
          title: draft.title,
          subtitle: draft.subtitle,
          summary: draft.subtitle || currentBlueprint.summary,
          conceptTags: draft.conceptTags,
          estimatedMins: draft.estimatedMins,
          difficulty: draft.difficulty,
          language: draft.language,
          runtime: draft.runtime,
          starterFiles: draft.starterFiles,
          commits: draft.commits,
          verificationStatus: nextStatus,
          verificationErrors: draft.verificationErrors,
          repairAttempts: attempts,
          verifiedAt: null,
          generatedBy: 'runtime',
          version: Math.max(1, Number(currentBlueprint.version || 1)) + 1,
          updatedAt: at,
          config: {
            ...(currentBlueprint.config || {}),
            generatedBy: 'runtime',
            track: draft.track,
            runtime: draft.runtime,
            difficulty: draft.difficulty,
            repairFailureTrace: failureTrace.slice(0, 8),
          },
        });
        const session = await findOrCreateCompiledSession(repo, user.id, saved, at, { resetWorkspace: true });
        return {
          status: 200,
          body: {
            ok: true,
            repairAttempts: attempts,
            maxRepairs: BUILD_MAX_REPAIRS,
            blueprint: buildBlueprintView(saved),
            session: buildSessionView(session),
          },
        };
      });
    } catch (error) {
      handleBuildError(res, error, 'Your blueprint could not be repaired — please retry.', 'CRAFT_BUILD_REPAIR_ERROR');
    }
  });

  // ------------------------------------------------------------ POST hint

  app.post('/api/craft/build/hint', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const body = readBodyObject(req, res);
      if (!body) return;
      const levelRaw = Math.trunc(Number(body.level ?? 1));
      if (!Number.isFinite(levelRaw) || levelRaw < 1 || levelRaw > 3) {
        return fail(res, 400, 'level must be 1, 2 or 3.', 'BAD_LEVEL');
      }
      const level = levelRaw;
      const commitIndexRaw = body.commitIndex ?? body.commit_index;
      const commitIndex = commitIndexRaw === undefined ? 0 : Math.trunc(Number(commitIndexRaw));
      if (!Number.isFinite(commitIndex) || commitIndex < 0 || commitIndex > 64) {
        return fail(res, 400, 'commitIndex must be a number between 0 and 64.', 'BAD_COMMIT_INDEX');
      }
      const diff = cleanBuildProse(body.diff ?? body.code ?? '', 6000);
      const failure = cleanBuildProse(body.failure ?? body.failureTrace ?? '', 1500);
      const chaos = Boolean(body.chaos);
      const repo = await resolveRepo();
      let runtime: BuildRuntime = normalizeBuildRuntime(body.runtime);
      let language = cleanBuildText(body.language, 30) || languageForRuntime(runtime);
      let title = sanitizeBuildTitle(body.title ?? '', 200) || 'this build';
      let contract = cleanBuildProse(body.contractSpec ?? body.contract_spec ?? '', 1800);
      let mental = cleanBuildProse(body.mentalModel ?? body.mental_model ?? '', 1000);
      let commitTitle = contract.split('\n')[0] || 'this commit';
      let sourceCommitCode = '';
      if (body.blueprintId !== undefined) {
        const loaded = await loadOwnedBlueprint(repo, user, body.blueprintId);
        if ('error' in loaded) throw loaded.error;
        const blueprint = loaded.blueprint;
        if (blueprint.kind !== 'compiled' && !(blueprint.commits || []).length) {
          return fail(res, 400, 'This blueprint is not a compiled build.', 'NOT_COMPILED');
        }
        const commits = blueprint.commits || [];
        if (commitIndex >= commits.length) {
          return fail(res, 400, 'commitIndex is outside this blueprint.', 'BAD_COMMIT_INDEX');
        }
        const commit = commits[commitIndex];
        runtime = blueprint.runtime || runtime;
        language = blueprint.language || languageForRuntime(runtime);
        title = blueprint.title;
        contract = commit.contractSpec;
        mental = commit.mentalModel;
        commitTitle = commit.title;
        sourceCommitCode = commit.seedCode;
      }
      if (rateLimited('hint', user.id)) return rateFail(res, 'hint');
      const effectiveDiff = diff || (sourceCommitCode ? `seed:\n${sourceCommitCode.slice(0, 2500)}` : '');

      let hint = '';
      let provider = 'local';
      const fetchImpl = deps.runtimeFetch || (globalThis.fetch as unknown as CraftRuntimeFetch | undefined);
      const runtimeUrl = runtimeBase(deps);
      if (fetchImpl && runtimeUrl) {
        try {
          const response = await fetchWithTimeout(fetchImpl, `${runtimeUrl}/v1/craft/build/hint`, {
            method: 'POST',
            headers: runtimeHeaders(deps.runtimeSecret),
            body: JSON.stringify({
              commit_index: commitIndex,
              level,
              runtime,
              language,
              title,
              contract_spec: contract,
              mental_model: mental,
              diff: effectiveDiff,
              failure,
              chaos,
            }),
          }, deps.runtimeTimeoutMs ?? BUILD_HINT_RUNTIME_TIMEOUT_MS);
          if (response.ok) {
            const parsed: any = await response.json();
            const candidate = cleanBuildProse(parsed?.hint, 1800);
            if (candidate) {
              hint = candidate;
              provider = cleanBuildText(parsed?.provider, 40) || 'runtime';
            }
          }
        } catch {
          hint = '';
        }
      }
      if (!hint) {
        hint = localHintText({
          level,
          commitTitle,
          contract: contract || 'Follow the commit contract.',
          diff: effectiveDiff,
          failure,
          chaos,
        });
        provider = 'local';
      }
      res.json({ ok: true, hint, level, provider, commitIndex });
    } catch (error) {
      handleBuildError(res, error, 'The co-pilot could not answer — please retry.', 'CRAFT_BUILD_HINT_ERROR');
    }
  });

  // --------------------------------------------------- POST GitHub export

  app.post('/api/craft/github/export', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    try {
      const body = readBodyObject(req, res);
      if (!body) return;
      const repo = await resolveRepo();
      const loaded = await loadOwnedBlueprint(repo, user, body.blueprintId);
      if ('error' in loaded) throw loaded.error;
      const blueprint = loaded.blueprint;
      if (blueprint.kind !== 'compiled' && !(blueprint.commits || []).length) {
        return fail(res, 400, 'This blueprint is not a compiled build.', 'NOT_COMPILED');
      }
      const rawToken = body.githubAccessToken ?? body.github_access_token ?? body.token;
      const token = typeof rawToken === 'string' ? rawToken.trim() : '';
      if (!token || token.length < 8 || token.length > 500 || /\s/.test(token)) {
        return fail(res, 400, 'A GitHub access token is required for this export (it is never stored).', 'GITHUB_TOKEN_REQUIRED');
      }
      let repoName = safeRepoName(typeof body.repoName === 'string' ? body.repoName : blueprint.title);
      const isPrivate = Boolean(body.private);
      let sessionId = typeof body.sessionId === 'string' ? param(body.sessionId) : '';
      if (sessionId && !isValidCraftId(sessionId)) return fail(res, 400, 'Invalid session id.', 'BAD_SESSION_ID');

      await runIdempotentJson(req, res, repo, user, `craft:github:export:${blueprint.id}`, async () => {
        if (rateLimited('export', user.id)) {
          res.setHeader('Retry-After', String(Math.ceil(windowFor('export') / 1000)));
          throw new BuildRouteError(429, 'Too many Craft Build requests — please slow down.', 'RATE_LIMITED', { retryable: true });
        }
        const fetchImpl = deps.githubFetch || (globalThis.fetch as unknown as CraftRuntimeFetch | undefined);
        if (!fetchImpl) {
          throw new BuildRouteError(503, 'GitHub export is unavailable right now.', 'GITHUB_EXPORT_UNAVAILABLE', { retryable: true });
        }
        const ghHeaders = {
          authorization: `Bearer ${token}`,
          accept: 'application/vnd.github+json',
          'content-type': 'application/json',
          'x-github-api-version': '2022-11-28',
          'user-agent': 'EduSwarm-Craft',
        };
        const sanitizeGhText = (text: string) => String(text || '').replaceAll(token, '[redacted]').replace(/[\r\n\t]+/g, ' ').slice(0, 200);

        const createRepo = async (name: string) => fetchWithTimeout(fetchImpl, 'https://api.github.com/user/repos', {
          method: 'POST',
          headers: ghHeaders,
          body: JSON.stringify({
            name,
            private: isPrivate,
            auto_init: false,
            description: `EduSwarm build: ${blueprint.title}`.slice(0, 340),
          }),
        }, 20_000);

        let repoResponse = await createRepo(repoName);
        if (repoResponse.status === 422) {
          // Repository name already exists: retry once with a short unique suffix.
          const suffix = randomUUID().replace(/-/g, '').slice(0, 6);
          repoName = `${repoName.slice(0, 80)}-${suffix}`;
          repoResponse = await createRepo(repoName);
        }
        if (repoResponse.status === 401 || repoResponse.status === 403) {
          throw new BuildRouteError(403, 'GitHub rejected the access token or it lacks repository permission.', 'GITHUB_TOKEN_REJECTED', { retryable: false });
        }
        if (!repoResponse.ok) {
          const detail = sanitizeGhText(await repoResponse.text().catch(() => ''));
          if (repoResponse.status === 422) {
            throw new BuildRouteError(422, `GitHub rejected the repository name: ${detail || 'name unavailable'}.`, 'GITHUB_REPO_REJECTED', { retryable: false });
          }
          throw new BuildRouteError(502, `GitHub could not create the repository (status ${repoResponse.status}).`, 'GITHUB_EXPORT_FAILED', {
            retryable: repoResponse.status >= 500 || repoResponse.status === 429,
          });
        }
        let repoInfo: any;
        try { repoInfo = await repoResponse.json(); } catch { throw new BuildRouteError(502, 'GitHub returned an invalid repository response.', 'GITHUB_EXPORT_FAILED', { retryable: true }); }
        const fullName = String(repoInfo?.full_name || '');
        const htmlUrl = String(repoInfo?.html_url || (fullName ? `https://github.com/${fullName}` : ''));
        if (!fullName || !htmlUrl) {
          throw new BuildRouteError(502, 'GitHub returned an incomplete repository response.', 'GITHUB_EXPORT_FAILED', { retryable: true });
        }

        const uploads: Array<{ path: string; content: string; message: string }> = [];
        for (const file of blueprint.starterFiles || []) {
          uploads.push({ path: file.path, content: file.content, message: `Add starter file ${file.path}` });
        }
        for (const commit of blueprint.commits || []) {
          uploads.push({
            path: commit.focusFile,
            content: `${stripBuildSentinels(commit.referenceSolution).replace(/\n+$/, '')}\n`,
            message: `Steps ${commit.index + 1}: ${commit.title}`,
          });
        }
        for (const commit of blueprint.commits || []) {
          const ext = blueprint.runtime === 'pyodide' ? 'py' : 'js';
          const header = blueprint.runtime === 'pyodide' ? '# ' : '// ';
          const testBody = [commit.testCode, commit.chaosTestCode].filter((part) => part.trim()).join('\n\n');
          uploads.push({
            path: `tests/commit-${commit.index + 1}.test.${ext}`,
            content: `${header}EduSwarm tests for commit ${commit.index + 1}: ${commit.title}\n\n${testBody}\n`,
            message: `Add tests for step ${commit.index + 1}`,
          });
        }
        uploads.push({ path: 'README.md', content: buildReadme(blueprint, htmlUrl), message: 'Add EduSwarm README' });
        const capped = uploads.slice(0, 48);

        let filesUploaded = 0;
        const fileShas = new Map<string, string>();
        for (const upload of capped) {
          const encodedPath = upload.path.split('/').map((part) => encodeURIComponent(part)).join('/');
          let response: Awaited<ReturnType<typeof globalThis.fetch>>;
          try {
            response = await fetchWithTimeout(fetchImpl, `https://api.github.com/repos/${fullName}/contents/${encodedPath}`, {
              method: 'PUT',
              headers: ghHeaders,
              body: JSON.stringify({
                message: upload.message.slice(0, 120),
                content: Buffer.from(upload.content, 'utf8').toString('base64'),
                ...(fileShas.has(upload.path) ? { sha: fileShas.get(upload.path) } : {}),
              }),
            }, 20_000);
          } catch {
            throw new BuildRouteError(502, 'GitHub did not respond while uploading files.', 'GITHUB_EXPORT_FAILED', {
              retryable: true, repoUrl: htmlUrl, filesUploaded,
            });
          }
          if (!response.ok) {
            const detail = sanitizeGhText(await response.text().catch(() => ''));
            if (response.status === 401 || response.status === 403) {
              throw new BuildRouteError(403, 'GitHub rejected the access token while uploading files.', 'GITHUB_TOKEN_REJECTED', {
                retryable: false, repoUrl: htmlUrl, filesUploaded,
              });
            }
            throw new BuildRouteError(502, `GitHub rejected ${upload.path} (status ${response.status}${detail ? `: ${detail}` : ''}).`, 'GITHUB_EXPORT_FAILED', {
              retryable: response.status >= 500 || response.status === 429 || response.status === 409,
              repoUrl: htmlUrl,
              filesUploaded,
            });
          }
          // GitHub requires the previous blob sha to update an existing file
          // (focus files are pushed progressively across commits).
          const uploaded: any = await response.json().catch(() => null);
          const nextSha = uploaded && uploaded.content && uploaded.content.sha ? String(uploaded.content.sha) : '';
          if (nextSha) fileShas.set(upload.path, nextSha);
          filesUploaded += 1;
        }

        // Persist only the repo URL on the learner's session; never the token.
        let session: StoredBuildSession | null = null;
        if (sessionId) {
          const owned = await repo.getBuildSession(user.id, sessionId);
          if (owned && owned.blueprintId === blueprint.id) session = owned;
        }
        if (!session) {
          const sessions = await repo.listBuildSessions(user.id, 100);
          session = sessions.find((entry) => entry.blueprintId === blueprint.id && entry.status === 'active') || null;
        }
        if (session) {
          session = await repo.saveBuildSession({ ...session, githubRepoUrl: htmlUrl, updatedAt: nowIso() });
        }
        return {
          status: 200,
          body: {
            ok: true,
            repoUrl: htmlUrl,
            fullName,
            repoName,
            private: isPrivate,
            filesUploaded,
            commits: (blueprint.commits || []).length,
            ...(session ? { session: buildSessionView(session) } : {}),
          },
        };
      });
    } catch (error) {
      handleBuildError(res, error, 'Your build could not be exported to GitHub — please retry.', 'CRAFT_GITHUB_EXPORT_ERROR');
    }
  });
}

/**
 * Craft Build plans: turn any Read item into a short, hands-on project.
 *
 * A plan is generated once per (owner, item) by the agent runtime, normalised
 * here, and stored as a `build_blueprints` row plus a resumable
 * `build_sessions` row. Reopening the same card replays the stored plan and the
 * learner's step, so it costs no model call. The runtime being offline is a
 * degraded path, not a dead end: a deterministic outline is built from the
 * article's own code and headings and labelled as offline.
 */
import { randomUUID } from 'node:crypto';
import type { CraftRepository } from './repository.js';
import {
  sanitizeText,
  type StoredBuildBlueprint, type StoredBuildSession, type StoredFeedItem, type StoredUserArticle,
} from './schemas.js';

export const BUILD_PLAN_TIMEOUT_MS = 120_000;
const MAX_STEPS = 5;

export type BuildStep = {
  title: string;
  why: string;
  task: string;
  code: string;
  language: string;
  checkpoint: string;
};

export type BuildPlan = {
  title: string;
  pitch: string;
  minutes: number;
  steps: BuildStep[];
  stretch: string[];
};

export type BuildSource = {
  kind: 'feed' | 'field_note';
  itemId: string;
  title: string;
  summary: string;
  content: string;
  tags: string[];
  url?: string;
  sections: Array<{ heading: string; body: string }>;
};

export type BuildPlanView = {
  id: string;
  sessionId: string;
  currentStep: number;
  status: string;
  title: string;
  pitch: string;
  minutes: number;
  steps: BuildStep[];
  stretch: string[];
  source: { itemId: string; kind: string; title: string; url?: string };
  generatedBy: string;
  savedAt: string;
};

export type BuildRuntimeFetch = (input: string, init?: RequestInit) => Promise<Response>;

const LANGUAGES = new Set(['python', 'javascript', 'typescript', 'bash', 'sh', 'sql', 'text', 'html', 'css', 'json']);

/* --------------------------------------------------------------- sources */

export function buildSourceFromFeed(item: StoredFeedItem): BuildSource {
  return {
    kind: 'feed',
    itemId: item.id,
    title: item.title,
    summary: item.summary,
    content: [item.content, ...(item.insights || [])].filter(Boolean).join('\n\n'),
    tags: item.tags || [],
    url: item.canonicalUrl || item.url,
    sections: [],
  };
}

export function buildSourceFromArticle(article: StoredUserArticle): BuildSource {
  return {
    kind: 'field_note',
    itemId: article.id,
    title: article.title,
    summary: article.summary,
    content: '',
    tags: article.topics || [],
    sections: (article.sections || []).slice(0, 8).map((section) => ({ heading: section.heading, body: section.body })),
  };
}

/* ------------------------------------------------------------ normaliser */

function normalizeLanguage(raw: unknown): string {
  const value = String(raw ?? '').toLowerCase().trim();
  if (value === 'py') return 'python';
  if (value === 'js') return 'javascript';
  if (value === 'ts') return 'typescript';
  return LANGUAGES.has(value) ? value : 'text';
}

/** Accepts the runtime's JSON (or any model variant) and returns a plan that
 *  is safe to store and render, or null when it is too thin to be useful. */
export function normalizeBuildPlan(raw: unknown, fallbackTitle: string): BuildPlan | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const steps: BuildStep[] = [];
  const rawSteps = Array.isArray(input.steps) ? input.steps : [];
  for (const entry of rawSteps.slice(0, MAX_STEPS)) {
    if (!entry || typeof entry !== 'object') continue;
    const step = entry as Record<string, unknown>;
    const title = sanitizeText(step.title, 160);
    const task = sanitizeText(step.task ?? step.instructions ?? step.body, 1200);
    if (!title || !task) continue;
    steps.push({
      title,
      why: sanitizeText(step.why, 500),
      task,
      code: typeof step.code === 'string' ? step.code.replace(/\u0000/g, '').slice(0, 6000) : '',
      language: normalizeLanguage(step.language),
      checkpoint: sanitizeText(step.checkpoint, 500),
    });
  }
  if (steps.length < 3) return null;
  const minutes = Math.round(Number(input.minutes));
  const stretch = Array.isArray(input.stretch)
    ? input.stretch.map((entry) => sanitizeText(entry, 200)).filter(Boolean).slice(0, 4)
    : [];
  return {
    title: sanitizeText(input.title, 200) || fallbackTitle || 'Build project',
    pitch: sanitizeText(input.pitch ?? input.summary, 600),
    minutes: Number.isFinite(minutes) && minutes > 0 ? Math.max(15, Math.min(240, minutes)) : 45,
    steps,
    stretch,
  };
}

/* --------------------------------------------------------------- offline */

function extractFences(text: string): Array<{ language: string; code: string }> {
  const out: Array<{ language: string; code: string }> = [];
  const fence = /```([A-Za-z0-9_+-]*)[ \t]*\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(text)) && out.length < 3) {
    const code = match[2].trim();
    if (!code || code.length > 4000) continue;
    const language = normalizeLanguage(match[1]);
    if (language === 'text' || language === 'html' || language === 'css' || language === 'json') continue;
    out.push({ language, code });
  }
  return out;
}

/** Deterministic outline from the article itself (runtime offline). */
export function localBuildPlan(source: BuildSource): BuildPlan {
  const snippets = extractFences([source.content, ...source.sections.map((section) => section.body)].join('\n\n'));
  const primary = snippets[0];
  const steps: BuildStep[] = [];

  if (primary) {
    steps.push({
      title: 'Run the example exactly as written',
      why: 'You cannot improve code you have not run.',
      task: 'Run it unchanged. Then change one input value, predict the new output first, and run it again.',
      code: primary.code,
      language: primary.language,
      checkpoint: 'You can explain every line of the output.',
    });
  }
  const claims = [...source.sections.map((section) => section.heading), source.summary]
    .filter((claim): claim is string => Boolean(claim && claim.trim()))
    .slice(0, 2);
  for (const claim of claims) {
    steps.push({
      title: `Test the claim: ${claim.slice(0, 64)}`,
      why: 'A claim you can test is a claim you own.',
      task: `Use the example to test this claim: "${claim}". Write down the input, the output and whether it held.`,
      code: primary?.code || '',
      language: primary?.language || 'text',
      checkpoint: 'You have one concrete output that supports or refutes it.',
    });
  }
  steps.push({
    title: 'Break it on purpose',
    why: 'Edge cases are where the real learning is.',
    task: 'Feed the smallest, the largest and an empty input. For each failure, write one sentence: what did you expect, what happened?',
    code: primary?.code || '',
    language: primary?.language || 'text',
    checkpoint: 'You found at least one input the example does not handle.',
  });
  if (steps.length < 3) {
    steps.push({
      title: 'Rebuild the smallest version yourself',
      why: 'Rebuilding from memory exposes what you skipped.',
      task: `Close the article and re-implement the core idea of "${source.title}" without looking. Then compare with the original.`,
      code: '',
      language: 'text',
      checkpoint: 'Your version runs on the article example.',
    });
  }
  return {
    title: `Build: ${source.title.slice(0, 120)}`,
    pitch: 'A hands-on outline generated offline from this reading. Connect the Dean for a tailored project.',
    minutes: 45,
    steps: steps.slice(0, 4),
    stretch: ['Write a short README: what you built, what broke, what you would change next.'],
  };
}

/* --------------------------------------------------------------- runtime */

function normalizeRuntimeUrl(value: string | undefined): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  return /^https?:\/\//i.test(raw) ? raw.replace(/\/+$/, '') : `https://${raw.replace(/\/+$/, '')}`;
}

function runtimeSecretValue(explicit?: string): string {
  return String(explicit ?? process.env.AGENT_RUNTIME_SECRET ?? process.env.RUNTIME_SECRET ?? '').trim();
}

async function runtimeBuildPlan(
  source: BuildSource,
  goal: string,
  opts: { runtimeUrl?: string; runtimeFetch?: BuildRuntimeFetch; runtimeSecret?: string },
): Promise<BuildPlan | null> {
  const runtimeUrl = normalizeRuntimeUrl(opts.runtimeUrl ?? process.env.AGENT_RUNTIME_URL);
  const fetchImpl = opts.runtimeFetch || (globalThis.fetch as BuildRuntimeFetch | undefined);
  if (!runtimeUrl || !fetchImpl) return null;
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json' };
  const secret = runtimeSecretValue(opts.runtimeSecret);
  if (secret) headers['x-eduswarm-runtime-secret'] = secret;
  try {
    const response = await fetchImpl(`${runtimeUrl}/v1/craft/build-plan`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: source.title,
        summary: source.summary,
        content: source.content,
        sections: source.sections.slice(0, 6),
        tags: source.tags.slice(0, 12),
        goal,
        level: 'beginner',
      }),
      signal: AbortSignal.timeout(BUILD_PLAN_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body = await response.json();
    return normalizeBuildPlan(body, source.title);
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------ persistence */

function blueprintSlug(ownerId: string, itemId: string): string {
  return `build-${ownerId}-${itemId}`.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').slice(0, 120);
}

function newSession(ownerId: string, blueprint: StoredBuildBlueprint, stepCount: number, nowIso: string): StoredBuildSession {
  return {
    id: randomUUID(),
    ownerId,
    blueprintId: blueprint.id,
    title: blueprint.title,
    status: 'active',
    currentStep: 0,
    state: { stepCount, sourceItemId: String(blueprint.config?.sourceItemId || '') },
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function planView(blueprint: StoredBuildBlueprint, session: StoredBuildSession): BuildPlanView {
  const config = (blueprint.config || {}) as Record<string, unknown>;
  const steps: BuildStep[] = (blueprint.steps || []).map((step, index) => ({
    title: String(step.title || `Step ${index + 1}`),
    why: String(step.why || ''),
    task: String(step.task || ''),
    code: String(step.code || ''),
    language: String(step.language || 'text'),
    checkpoint: String(step.checkpoint || ''),
  }));
  return {
    id: blueprint.id,
    sessionId: session.id,
    currentStep: Number(session.currentStep || 0),
    status: session.status,
    title: blueprint.title,
    pitch: blueprint.summary,
    minutes: Number(config.minutes || 0) || 45,
    steps,
    stretch: Array.isArray(config.stretch) ? config.stretch.map(String) : [],
    source: {
      itemId: String(config.sourceItemId || ''),
      kind: String(config.sourceKind || 'feed'),
      title: String(config.sourceTitle || blueprint.title),
      ...(config.sourceUrl ? { url: String(config.sourceUrl) } : {}),
    },
    generatedBy: String(config.generatedBy || 'local'),
    savedAt: blueprint.updatedAt,
  };
}

/** Read-only fast path used before spending a rate-limit token: an existing
 *  blueprint + (new or resumed) session for this owner and item. */
export async function findBuildPlan(
  repo: CraftRepository,
  ownerId: string,
  itemId: string,
  nowIso: string,
): Promise<BuildPlanView | null> {
  const blueprint = await repo.getBuildBlueprintBySlug(blueprintSlug(ownerId, itemId));
  if (!blueprint) return null;
  const sessions = await repo.listBuildSessions(ownerId, 100);
  let session = sessions.find((entry) => entry.blueprintId === blueprint.id && entry.status === 'active') || null;
  if (!session) {
    session = await repo.saveBuildSession(
      newSession(ownerId, blueprint, Math.max(1, (blueprint.steps || []).length), nowIso),
    );
  }
  return planView(blueprint, session);
}

export async function generateBuildPlan(
  repo: CraftRepository,
  ownerId: string,
  source: BuildSource,
  opts: { goal: string; nowIso: string; runtimeUrl?: string; runtimeFetch?: BuildRuntimeFetch; runtimeSecret?: string },
): Promise<BuildPlanView> {
  const cached = await findBuildPlan(repo, ownerId, source.itemId, opts.nowIso);
  if (cached) return cached;

  const generated = await runtimeBuildPlan(source, opts.goal, opts);
  const generatedBy = generated ? 'runtime' : 'local';
  const plan = generated || localBuildPlan(source);

  const blueprint: StoredBuildBlueprint = {
    id: randomUUID(),
    slug: blueprintSlug(ownerId, source.itemId),
    title: plan.title,
    goal: opts.goal,
    summary: plan.pitch,
    steps: plan.steps as unknown as Array<Record<string, unknown>>,
    config: {
      sourceItemId: source.itemId,
      sourceKind: source.kind,
      sourceTitle: source.title,
      ...(source.url ? { sourceUrl: source.url } : {}),
      minutes: plan.minutes,
      stretch: plan.stretch,
      generatedBy,
    },
    version: 1,
    status: 'published',
    ownerId,
    createdAt: opts.nowIso,
    updatedAt: opts.nowIso,
  };
  await repo.saveBuildBlueprint(blueprint);
  const session = await repo.saveBuildSession(newSession(ownerId, blueprint, plan.steps.length, opts.nowIso));
  return planView(blueprint, session);
}

export async function updateBuildSession(
  repo: CraftRepository,
  ownerId: string,
  sessionId: string,
  requestedStep: number,
  nowIso: string,
): Promise<{ sessionId: string; currentStep: number; status: string } | null> {
  const session = await repo.getBuildSession(ownerId, sessionId);
  if (!session) return null;
  // The session snapshots its step count, so clamping never needs the blueprint.
  const stepCount = Math.max(1, Number((session.state as Record<string, unknown> | undefined)?.stepCount) || 1);
  const currentStep = Math.max(0, Math.min(stepCount - 1, Math.trunc(Number(requestedStep) || 0)));
  const saved = await repo.saveBuildSession({ ...session, currentStep, updatedAt: nowIso });
  return { sessionId: saved.id, currentStep: saved.currentStep, status: saved.status };
}

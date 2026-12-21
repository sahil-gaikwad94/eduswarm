/**
 * Monthly field-note generator.
 *
 * For each learner + goal + month it derives a *delta* from the learner's
 * real stored rows (progress, reviews, mistakes, FSRS profile), grounds it in
 * recent `feed_pool` items relevant to their weak areas, and writes one
 * generated article into `user_articles`. Generation asks the agent runtime
 * (RAG-grounded) when available and falls back to a deterministic local note
 * otherwise, so the monthly job never produces a blank screen.
 *
 * Concurrency: an article row is claimed with a 600s atomic lock
 * (`claimUserArticle`); a second writer gets `{skipped: true, reason:
 * 'locked'}`. Expired locks are recovered by `recoverStaleArticleLocks`.
 */
import { randomUUID } from 'node:crypto';
import type { Store, StoredUser } from '../store.js';
import { compactSnapshot, refreshLearnerProfile } from '../learnerState.js';
import { articlePeriodKey, type CraftRepository } from './repository.js';
import {
  CRAFT_MAX_TEXT,
  sanitizeTagList,
  sanitizeText,
  sanitizeUrl,
  sha256,
  type CraftArticleEvidence,
  type CraftArticleSection,
  type StoredFeedItem,
  type StoredUserArticle,
} from './schemas.js';

export type FieldNoteDepth = 'quick' | 'standard' | 'deep';
const DEPTHS: FieldNoteDepth[] = ['quick', 'standard', 'deep'];
export const FIELD_NOTE_LOCK_MS = 600_000;
const RUNTIME_TIMEOUT_MS = 60_000;

export type FieldNoteRuntimeFetch = (input: string, init?: RequestInit) => Promise<Response>;

export type FieldNoteOptions = {
  now?: string;
  goal?: string;
  depth?: string;
  force?: boolean;
  runtimeUrl?: string;
  runtimeFetch?: FieldNoteRuntimeFetch;
  runtimeSecret?: string;
  log?: (event: Record<string, unknown>) => void;
  /** Fill one existing article by id (SSE on-demand generation). */
  articleId?: string;
  /** Caller already claimed the 600s article lock under this holder. */
  lockHolder?: string;
};

export type FieldNoteResult = {
  article: StoredUserArticle;
  skipped: boolean;
  reason?: 'exists' | 'locked';
  generatedBy?: 'runtime' | 'local';
};

export const FEED_NOTE_WINDOW_DAYS = 30;

// ------------------------------------------------------------------ helpers

export function resolveNoteGoal(user: StoredUser, explicit?: string): string {
  // Goals are open-ended (worlds are configurable); accept any sanitized id
  // rather than restricting field notes to a hardcoded catalog.
  const valid = (value: unknown): value is string =>
    typeof value === 'string' && Boolean(sanitizeText(value, 80));
  if (valid(explicit)) return sanitizeText(explicit, 80);
  if (valid(user.activeGoal)) return sanitizeText(user.activeGoal, 80);
  for (const entry of user.goals || []) {
    const type = (entry as any)?.type;
    if (valid(type)) return sanitizeText(type, 80);
  }
  return 'general';
}

function iso(v: unknown): string {
  if (typeof v === 'string' && v) return v;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'number') return new Date(v > 1e12 ? v : v * 1000).toISOString();
  return '';
}

function within(isoValue: string, fromMs: number, toMs: number): boolean {
  const ms = Date.parse(isoValue);
  return Number.isFinite(ms) && ms >= fromMs && ms < toMs;
}

function countRows(rows: Array<Record<string, any>>, fromMs: number, toMs: number, timeKeys: string[]): number {
  let count = 0;
  for (const row of rows) {
    let stamp = '';
    for (const key of timeKeys) {
      const candidate = iso(row?.[key]);
      if (candidate) { stamp = candidate; break; }
    }
    if (stamp && within(stamp, fromMs, toMs)) count += 1;
  }
  return count;
}

function activeDays(rows: Array<Record<string, any>>, timeKeys: string[], fromMs: number, toMs: number): number {
  const days = new Set<string>();
  for (const row of rows) {
    for (const key of timeKeys) {
      const stamp = iso(row?.[key]);
      if (stamp && within(stamp, fromMs, toMs)) { days.add(stamp.slice(0, 10)); break; }
    }
  }
  return days.size;
}

function cleanNarrative(value: unknown, max = 8000): string {
  const lines = String(value ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => sanitizeText(line, 4000))
    .filter((line) => line.length > 0);
  return lines.join('\n').slice(0, max).trim();
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}

// --------------------------------------------------------------- learner delta

export async function buildLearnerDelta(store: Store, user: StoredUser, goal: string, nowIso: string) {
  const nowMs = Date.parse(nowIso);
  const windowMs = FEED_NOTE_WINDOW_DAYS * 86_400_000;
  const currentStart = nowMs - windowMs;
  const previousStart = nowMs - 2 * windowMs;
  const [progress, mistakes, reviews, mocks] = await Promise.all([
    store.listProgress(user.id).catch(() => [] as any[]),
    store.listMistakes(user.id).catch(() => [] as any[]),
    store.listReviews(user.id).catch(() => [] as any[]),
    store.listMocks(user.id).catch(() => [] as any[]),
  ]);
  const profile = await refreshLearnerProfile(store, user, goal, { reviews: reviews as any }).catch(async () => null);
  const effectiveProfile = profile || {
    ownerId: user.id, goal, version: 1, weakPrerequisites: [], activeMisconceptions: [],
    planOverride: null, episodicDigests: [], createdAt: nowIso, updatedAt: nowIso,
  };
  const snapshot = compactSnapshot({
    user, goal, profile: effectiveProfile as any,
    reviews: reviews as any, mocks: mocks as any,
  });

  const current = {
    reviews: countRows(reviews as any[], currentStart, nowMs, ['lastReviewAt', 'updatedAt', 'createdAt']),
    mistakes: countRows(mistakes as any[], currentStart, nowMs, ['createdAt', 'lastSeenAt', 'updatedAt']),
    topicsCompleted: progress.filter((row: any) => row.completed && within(iso(row.updatedAt) || iso(row.createdAt), currentStart, nowMs)).length,
    activeDays: activeDays([...reviews, ...mistakes, ...progress] as any[], ['lastReviewAt', 'updatedAt', 'createdAt', 'lastSeenAt'], currentStart, nowMs),
    mockExams: countRows(mocks as any[], currentStart, nowMs, ['submittedAt', 'updatedAt', 'createdAt']),
  };
  const previous = {
    reviews: countRows(reviews as any[], previousStart, currentStart, ['lastReviewAt', 'updatedAt', 'createdAt']),
    mistakes: countRows(mistakes as any[], previousStart, currentStart, ['createdAt', 'lastSeenAt', 'updatedAt']),
    topicsCompleted: progress.filter((row: any) => row.completed && within(iso(row.updatedAt) || iso(row.createdAt), previousStart, currentStart)).length,
    activeDays: activeDays([...reviews, ...mistakes, ...progress] as any[], ['lastReviewAt', 'updatedAt', 'createdAt', 'lastSeenAt'], previousStart, currentStart),
    mockExams: countRows(mocks as any[], previousStart, currentStart, ['submittedAt', 'updatedAt', 'createdAt']),
  };

  const weakTopics: string[] = [];
  for (const weak of effectiveProfile.weakPrerequisites || []) {
    const label = String((weak as any)?.title || (weak as any)?.topicId || '').trim();
    if (label && !weakTopics.includes(label)) weakTopics.push(label);
  }
  for (const misconception of effectiveProfile.activeMisconceptions || []) {
    const label = String((misconception as any)?.concept || (misconception as any)?.topicId || '').trim();
    if (label && !weakTopics.includes(label)) weakTopics.push(label);
  }
  const mistakeTopics = [...mistakes as any[]]
    .sort((a, b) => String(b.createdAt || b.lastSeenAt || '').localeCompare(String(a.createdAt || a.lastSeenAt || '')))
    .map((row) => String(row.topic || '').trim())
    .filter(Boolean);
  for (const topic of mistakeTopics.slice(0, 6)) {
    if (!weakTopics.includes(topic)) weakTopics.push(topic);
  }
  const completedTopics = progress.filter((row: any) => row.completed).length;
  const activityScore = current.reviews + current.mistakes * 2 + current.topicsCompleted * 5 + current.activeDays * 2
    + current.mockExams * 6;

  return {
    delta: {
      periodKey: articlePeriodKey(goal, new Date(nowIso)),
      windowDays: FEED_NOTE_WINDOW_DAYS,
      generatedAt: nowIso,
      current,
      previous,
      change: {
        reviews: current.reviews - previous.reviews,
        mistakes: current.mistakes - previous.mistakes,
        topicsCompleted: current.topicsCompleted - previous.topicsCompleted,
        activeDays: current.activeDays - previous.activeDays,
      },
      totals: { completedTopics, totalProgressRows: progress.length, reviewsTracked: reviews.length, mistakesTracked: mistakes.length },
      weakTopics: weakTopics.slice(0, 8),
      activeMisconceptions: (effectiveProfile.activeMisconceptions || [])
        .filter((item: any) => item.status !== 'repaired')
        .slice(0, 5)
        .map((item: any) => ({ concept: String(item.concept || ''), topicId: String(item.topicId || ''), occurrence: Number(item.occurrences) || 1 })),
      fsrs: snapshot.fsrsSummary,
      activityScore,
    },
    snapshot,
    profile: effectiveProfile,
  };
}

export function pickFieldNoteDepth(user: Pick<StoredUser, 'dailyMinutes'>, delta: Record<string, any>, override?: string): FieldNoteDepth {
  if (typeof override === 'string' && (DEPTHS as string[]).includes(override)) return override as FieldNoteDepth;
  const score = Number(delta?.activityScore) || 0;
  if (score >= 50 || (score >= 30 && Number(user.dailyMinutes) >= 90)) return 'deep';
  if (score >= 12 || Number(user.dailyMinutes) >= 45) return 'standard';
  return 'quick';
}

// ------------------------------------------------------------------ grounding

function tokenize(text: string): string[] {
  return String(text || '').toLowerCase().match(/[a-z0-9][a-z0-9+#.-]{2,}/g) || [];
}

export async function selectGroundingEvidence(
  repo: CraftRepository,
  goal: string,
  weakTopics: string[],
  nowIso: string,
  max = 5,
): Promise<Array<CraftArticleEvidence & { excerpt: string }>> {
  const { items } = await repo.listFeedItems({ limit: 80, now: nowIso }).catch(() => ({ items: [] as StoredFeedItem[], nextCursor: null }));
  if (!items.length) return [];
  const queryTokens = new Set(tokenize([goal, ...weakTopics].join(' ')));
  const scored = items.map((item) => {
    const haystack = tokenize(`${item.title} ${item.summary} ${item.tags.join(' ')} ${item.content.slice(0, 600)}`);
    let overlap = 0;
    for (const token of haystack) if (queryTokens.has(token)) overlap += 1;
    const tagBoost = item.tags.filter((tag) => weakTopics.some((topic) => topic.toLowerCase().includes(tag))).length * 2;
    return { item, score: overlap + tagBoost + (Number(item.score) || 0) * 0.2 };
  }).sort((a, b) => b.score - a.score || b.item.publishedAt.localeCompare(a.item.publishedAt));
  const chosen = scored.slice(0, Math.max(1, max));
  return chosen.map(({ item }) => ({
    title: sanitizeText(item.title, 240),
    url: item.url,
    sourceId: item.sourceId,
    publishedAt: item.publishedAt,
    excerpt: (item.summary || item.content).slice(0, 600),
  }));
}

// ------------------------------------------------------------- local fallback

function monthLabel(periodKey: string): string {
  const [year, month] = periodKey.split('-').map(Number);
  const label = new Date(Date.UTC(year || 2026, (month || 1) - 1, 1)).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return label;
}

function localSections(delta: Record<string, any>, evidence: Array<CraftArticleEvidence & { excerpt: string }>, depth: FieldNoteDepth, goal: string, periodKey: string): CraftArticleSection[] {
  const current = delta.current || {};
  const previous = delta.previous || {};
  const change = delta.change || {};
  const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
  const weak: string[] = Array.isArray(delta.weakTopics) ? delta.weakTopics : [];
  const misconceptions: Array<{ concept: string; occurrence: number }> = Array.isArray(delta.activeMisconceptions) ? delta.activeMisconceptions : [];
  const sections: CraftArticleSection[] = [];

  sections.push({
    heading: 'Month at a glance',
    body: [
      `This field note covers ${monthLabel(periodKey)} in the ${goal} universe.`,
      `In the last ${delta.windowDays || 30} days you logged ${current.reviews ?? 0} reviews (${sign(change.reviews ?? 0)}), ${current.mistakes ?? 0} new mistakes (${sign(change.mistakes ?? 0)}), and completed ${current.topicsCompleted ?? 0} topics (${sign(change.topicsCompleted ?? 0)}).`,
      `You were active on ${current.activeDays ?? 0} distinct days compared with ${previous.activeDays ?? 0} in the previous window. ${Number(current.activeDays) >= 8 ? 'That consistency is what makes recall durable.' : 'A few short daily sessions will move retention faster than one long catch-up.'}`,
      `Topics completed overall: ${delta.totals?.completedTopics ?? 0}.`,
    ].join('\n\n'),
  });

  sections.push({
    heading: 'What moved and what slipped',
    body: [
      Number(change.reviews) >= 0
        ? `Review volume held or improved (${current.reviews ?? 0} vs ${previous.reviews ?? 0}).`
        : `Review volume dropped (${current.reviews ?? 0} vs ${previous.reviews ?? 0}); due cards are the first thing to recover.`,
      weak.length
        ? `The evidence points at these weak areas: ${weak.slice(0, 5).join(', ')}.`
        : 'No weak prerequisite is currently flagged — keep stretching with mixed practice.',
      misconceptions.length
        ? `Still-active misconceptions: ${misconceptions.map((m) => `${m.concept || 'unlabelled concept'} (${m.occurrence}x)`).join('; ')}.`
        : 'No active misconception is currently recorded.',
    ].join('\n\n'),
  });

  sections.push({
    heading: 'Repair list',
    body: weak.length
      ? [
          'Work through these in order, one focused block each:',
          ...weak.slice(0, 3).map((topic, index) => `${index + 1}. ${topic} — re-derive the governing rule, then answer one fresh mixed question without notes.`),
          'If a concept still feels slippery after one pass, write a two-sentence explanation from memory and check it against your notes.',
        ].join('\n')
      : [
          '1. Pick the topic you revised longest ago and do a five-minute free recall.',
          '2. Run one mixed practice set and note where your reasoning slowed down.',
          '3. Turn the slowest step into a flashcard.',
        ].join('\n'),
  });

  if (depth !== 'quick') {
    sections.push({
      heading: 'Reading radar',
      body: evidence.length
        ? [
            'Recent items from your feed that connect to this month\'s work:',
            ...evidence.map((item) => `- ${item.title} — ${item.url}`),
            'Read one fully and write down the single claim you could reuse in an answer or project.',
          ].join('\n')
        : 'Your feed is empty right now. Add a few sources to get grounded reading suggestions next month.',
    });
  }

  if (depth === 'deep') {
    sections.push({
      heading: 'Next 7 days',
      body: [
        'Day 1-2: clear all due reviews and repair the top weak area above.',
        'Day 3-4: one timed mixed practice set; log every mistake with the exact failed assumption.',
        'Day 5-6: read one Reading radar item and summarise it in your own words.',
        'Day 7: light review plus a short planning pass for next week.',
      ].join('\n\n'),
    });
  }
  return sections;
}

export type FieldNoteDraft = {
  title: string;
  subtitle?: string;
  summary: string;
  readingMinutes: number;
  topics: string[];
  sections: CraftArticleSection[];
};

function localNote(args: {
  delta: Record<string, any>;
  evidence: Array<CraftArticleEvidence & { excerpt: string }>;
  depth: FieldNoteDepth;
  goal: string;
  periodKey: string;
}): FieldNoteDraft {
  const { delta, evidence, depth, goal, periodKey } = args;
  const weak: string[] = Array.isArray(delta.weakTopics) ? delta.weakTopics : [];
  const sections = localSections(delta, evidence, depth, goal, periodKey);
  const words = sections.reduce((n, section) => n + section.body.split(/\s+/).length, 0);
  const summary = `Your ${monthLabel(periodKey)} field note: ${delta.current?.reviews ?? 0} reviews, ${delta.current?.topicsCompleted ?? 0} topics completed${weak.length ? `, focus on ${weak.slice(0, 2).join(' and ')}` : ''}.`;
  return {
    title: `${monthLabel(periodKey)} field note`,
    subtitle: `${goal} · ${depth} note`,
    summary,
    readingMinutes: Math.max(1, Math.ceil(words / 200)),
    topics: sanitizeTagList([goal, ...weak.slice(0, 6), ...evidence.flatMap((item) => tokenize(item.title).slice(0, 2))]).slice(0, 12),
    sections,
  };
}

// --------------------------------------------------------------- runtime call

function normalizeRuntimeUrl(value: string | undefined): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  return /^https?:\/\//i.test(raw) ? raw.replace(/\/+$/, '') : `https://${raw.replace(/\/+$/, '')}`;
}

function runtimeSecretValue(explicit?: string): string {
  return String(explicit ?? process.env.AGENT_RUNTIME_SECRET ?? process.env.RUNTIME_SECRET ?? '').trim();
}

async function runtimeFieldNote(args: {
  runtimeUrl: string;
  runtimeFetch?: FieldNoteRuntimeFetch;
  runtimeSecret?: string;
  payload: Record<string, unknown>;
}): Promise<FieldNoteDraft | null> {
  const fetchImpl = args.runtimeFetch || (globalThis.fetch as FieldNoteRuntimeFetch);
  if (!fetchImpl || !args.runtimeUrl) return null;
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json' };
  const secret = runtimeSecretValue(args.runtimeSecret);
  if (secret) headers['x-eduswarm-runtime-secret'] = secret;
  let response: Response;
  try {
    response = await fetchImpl(`${args.runtimeUrl}/v1/craft/field-note`, {
      method: 'POST',
      headers,
      body: JSON.stringify(args.payload),
      signal: AbortSignal.timeout(RUNTIME_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
  if (!response.ok) return null;
  let body: any;
  try { body = await response.json(); } catch { return null; }
  if (!body || typeof body !== 'object') return null;
  const rawSections = Array.isArray(body.sections) ? body.sections : [];
  const sections: CraftArticleSection[] = [];
  for (const raw of rawSections.slice(0, 8)) {
    if (!raw || typeof raw !== 'object') continue;
    const heading = sanitizeText(raw.heading || raw.title || '', 140);
    const text = cleanNarrative(raw.body || raw.content || '', 6000);
    if (heading && text) sections.push({ heading, body: text });
  }
  const title = sanitizeText(body.title || '', 200);
  const summary = sanitizeText(body.summary || '', 500);
  if (!title || !sections.length) return null;
  const words = sections.reduce((n, section) => n + section.body.split(/\s+/).length, 0);
  const topics = sanitizeTagList(Array.isArray(body.topics) ? body.topics : []).slice(0, 12);
  return {
    title,
    subtitle: sanitizeText(body.subtitle || '', 160) || undefined,
    summary: summary || sections[0].body.slice(0, 300),
    readingMinutes: clampInt(body.readingMinutes ?? body.reading_minutes, 1, 60, Math.max(1, Math.ceil(words / 200))),
    topics,
    sections,
  };
}

// ------------------------------------------------------------------ generator

export async function recoverStaleArticleLocks(repo: CraftRepository, nowIso = new Date().toISOString()): Promise<number> {
  const stale = await repo.listStaleUserArticles(nowIso, 50).catch(() => []);
  let released = 0;
  for (const article of stale) {
    if (article.lockOwner && await repo.releaseUserArticleLock(article.ownerId, article.id, article.lockOwner)) released += 1;
  }
  return released;
}

export async function generateFieldNote(
  repo: CraftRepository,
  store: Store,
  user: StoredUser,
  options: FieldNoteOptions = {},
): Promise<FieldNoteResult> {
  const nowIso = options.now || new Date().toISOString();
  const nowMs = Date.parse(nowIso);
  const log = options.log || ((event: Record<string, unknown>) => console.error(JSON.stringify({ craft: true, generator: 'field-notes', ...event })));

  const requestedGoal = resolveNoteGoal(user, options.goal);
  const presetArticle = options.articleId
    ? await repo.getUserArticle(user.id, options.articleId)
    : null;
  if (options.articleId && !presetArticle) {
    throw new Error('Article not found');
  }
  const goal = presetArticle ? resolveNoteGoal(user, presetArticle.goal) : requestedGoal;
  const periodKey = presetArticle?.periodKey || articlePeriodKey(goal, new Date(nowIso));

  const built = await buildLearnerDelta(store, user, goal, nowIso);
  const depth = pickFieldNoteDepth(user, built.delta, options.depth || presetArticle?.depth);
  const evidence = await selectGroundingEvidence(repo, goal, built.delta.weakTopics, nowIso, depth === 'quick' ? 3 : 5);
  const id = presetArticle?.id || `article_${sha256(`${user.id}:${goal}:${periodKey}`).slice(0, 32)}`;
  const local = localNote({ delta: built.delta, evidence, depth, goal, periodKey });

  const baseArticle: StoredUserArticle = {
    id,
    ownerId: user.id,
    goal,
    periodKey,
    title: local.title,
    subtitle: local.subtitle,
    summary: local.summary,
    depth,
    readingMinutes: local.readingMinutes,
    topics: local.topics,
    sections: local.sections,
    evidence: evidence.map(({ excerpt: _excerpt, ...rest }) => rest),
    delta: { ...built.delta, depth },
    status: 'pending',
    error: null,
    lockOwner: null,
    lockExpiresAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  let existing: StoredUserArticle | undefined = presetArticle || undefined;
  let target: StoredUserArticle;
  if (existing) {
    if (existing.status === 'ready' && !options.force) {
      return { article: existing, skipped: true, reason: 'exists' };
    }
    target = existing;
  } else {
    const existingRows = await repo.listUserArticles(user.id, { goal, limit: 24 }).catch(() => []);
    existing = existingRows.find((row) => row.periodKey === periodKey);
    if (existing && existing.status === 'ready' && !options.force) {
      return { article: existing, skipped: true, reason: 'exists' };
    }
    const upserted = existing
      ? await repo.saveUserArticle({
          ...existing,
          depth: existing.status === 'ready' ? existing.depth : depth,
          delta: existing.status === 'ready' ? existing.delta : { ...built.delta, depth },
          updatedAt: existing.status === 'ready' ? existing.updatedAt : nowIso,
        })
      : (await repo.upsertUserArticleByPeriod(baseArticle)).item;
    target = existing || upserted;
  }
  if (target.status === 'ready' && !options.force) {
    return { article: target, skipped: true, reason: 'exists' };
  }

  const holder = options.lockHolder || `field-note:${process.pid}:${randomUUID()}`;
  const externalLock = Boolean(options.lockHolder);
  let claimed: StoredUserArticle | null = target;
  if (!externalLock) {
    const lockExpiresAt = new Date(nowMs + FIELD_NOTE_LOCK_MS).toISOString();
    claimed = await repo.claimUserArticle(user.id, target.id, holder, lockExpiresAt, nowIso);
    if (!claimed) return { article: target, skipped: true, reason: 'locked' };
  }

  try {
    const runtimeUrl = options.runtimeUrl !== undefined
      ? normalizeRuntimeUrl(options.runtimeUrl)
      : normalizeRuntimeUrl(process.env.AGENT_RUNTIME_URL);
    let generated: FieldNoteDraft | null = null;
    let generatedBy: 'runtime' | 'local' = 'local';
    if (runtimeUrl) {
      generated = await runtimeFieldNote({
        runtimeUrl,
        runtimeFetch: options.runtimeFetch,
        runtimeSecret: options.runtimeSecret,
        payload: {
          goal,
          periodKey,
          depth,
          delta: built.delta,
          snapshot: built.snapshot,
          learner: {
            skillLevel: user.skillLevel,
            dailyMinutes: user.dailyMinutes,
            targetDate: user.targetDate || null,
          },
          evidence,
        },
      });
      if (generated) generatedBy = 'runtime';
    }
    const note = generated || local;
    const saved = await repo.updateUserArticle(user.id, target.id, {
      title: note.title,
      subtitle: note.subtitle,
      summary: note.summary,
      depth,
      readingMinutes: note.readingMinutes,
      topics: note.topics,
      sections: note.sections,
      evidence: evidence.map(({ excerpt: _excerpt, ...rest }) => rest),
      delta: { ...built.delta, depth, generatedBy },
      status: 'ready',
      error: null,
      updatedAt: new Date().toISOString(),
    }, holder);
    const article = saved || (await repo.getUserArticle(user.id, target.id)) || claimed;
    log({ event: 'field_note_ready', ownerId: user.id, goal, periodKey, depth, generatedBy, sections: note.sections.length });
    return { article, skipped: false, generatedBy };
  } catch (error) {
    const detail = String((error as Error)?.message || error).slice(0, 240);
    await repo.updateUserArticle(user.id, target.id, { status: 'failed', error: detail, updatedAt: new Date().toISOString() }, holder).catch(() => null);
    log({ event: 'field_note_failed', ownerId: user.id, goal, periodKey, error: detail });
    throw error;
  } finally {
    if (!externalLock) {
      await repo.releaseUserArticleLock(user.id, target.id, holder).catch(() => false);
    }
  }
}

// ----------------------------------------------------------------- job runner

export type FieldNotesJobOptions = FieldNoteOptions & {
  /** Explicit learners (test/ops override). */
  users?: StoredUser[];
  ownerIds?: string[];
  maxUsers?: number;
  log?: (event: Record<string, unknown>) => void;
};

export type FieldNotesJobStats = {
  claimed: boolean;
  targets: number;
  generated: number;
  skipped: number;
  failed: number;
  recoveredLocks: number;
  durationMs: number;
  failures: Array<{ ownerId: string; error: string }>;
};

export async function runFieldNotesJob(repo: CraftRepository, store: Store, options: FieldNotesJobOptions = {}): Promise<FieldNotesJobStats> {
  const nowIso = options.now || new Date().toISOString();
  const nowMs = Date.parse(nowIso);
  const log = options.log || ((event: Record<string, unknown>) => console.error(JSON.stringify({ craft: true, worker: 'field-notes', ...event })));
  const startedAt = Date.now();
  const holder = `field-notes-job:${process.pid}:${randomUUID()}`;
  const stats: FieldNotesJobStats = {
    claimed: false, targets: 0, generated: 0, skipped: 0, failed: 0,
    recoveredLocks: 0, durationMs: 0, failures: [],
  };
  const run = await repo.claimCraftRun('field-notes', holder, new Date(nowMs + 30 * 60_000).toISOString(), nowIso);
  if (!run) {
    stats.durationMs = Date.now() - startedAt;
    log({ event: 'run_locked', kind: 'field-notes', holder });
    return stats;
  }
  stats.claimed = true;

  try {
    stats.recoveredLocks = await recoverStaleArticleLocks(repo, nowIso);
    const users = new Map<string, StoredUser>();
    for (const user of options.users || []) if (user?.id) users.set(user.id, user);
    const maxUsers = Math.max(1, Math.min(options.maxUsers ?? 200, 5_000));
    if (typeof store.listUsers === 'function') {
      for (const user of await store.listUsers(maxUsers).catch(() => [] as StoredUser[])) {
        if (user?.id && !users.has(user.id)) users.set(user.id, user);
      }
    }
    for (const profile of await repo.listFeedProfiles().catch(() => [])) {
      if (users.size >= maxUsers) break;
      if (!profile?.ownerId || users.has(profile.ownerId)) continue;
      const user = await store.getUser(profile.ownerId).catch(() => null);
      if (user) users.set(user.id, user);
    }
    for (const ownerId of options.ownerIds || []) {
      if (users.size >= maxUsers || users.has(ownerId)) continue;
      const user = await store.getUser(ownerId).catch(() => null);
      if (user) users.set(user.id, user);
    }
    const targets = [...users.values()].slice(0, maxUsers);
    stats.targets = targets.length;

    for (const user of targets) {
      try {
        const result = await generateFieldNote(repo, store, user, { ...options, now: nowIso, log });
        if (result.skipped) stats.skipped += 1;
        else stats.generated += 1;
      } catch (error) {
        const detail = String((error as Error)?.message || error).slice(0, 240);
        stats.failed += 1;
        stats.failures.push({ ownerId: user.id, error: detail });
        log({ event: 'target_failed', ownerId: user.id, error: detail });
      }
    }

    stats.durationMs = Date.now() - startedAt;
    const status = stats.targets > 0 && stats.failed === stats.targets ? 'failed' : 'completed';
    await repo.finishCraftRun('field-notes', holder, {
      status,
      finishedAt: new Date().toISOString(),
      stats: { ...stats, failures: stats.failures.slice(0, 20) },
      error: stats.failures.length ? `${stats.failed} learner note(s) failed` : null,
    });
    log({ event: 'run_finished', status, ...stats });
    return stats;
  } catch (error) {
    const detail = String((error as Error)?.message || error).slice(0, 300);
    stats.durationMs = Date.now() - startedAt;
    await repo.finishCraftRun('field-notes', holder, { status: 'failed', finishedAt: new Date().toISOString(), stats, error: detail }).catch(() => null);
    log({ event: 'run_failed', error: detail });
    throw error;
  }
}

export { CRAFT_MAX_TEXT };

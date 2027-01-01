/**
 * Proactive daily heartbeat (Phase 3): deterministic, zero-LLM nudges
 * computed on login bootstrap (`GET /api/dashboard`) and on demand — FSRS
 * decay cliffs, repeated Arena mistake clusters, and stalled builds.
 * The LLM is never invoked here; settings (mute/frequency) live in
 * `user.preferences.heartbeat`.
 */
import type { Express, Request, Response } from 'express';
import type { Store, StoredUser } from './store.js';
import {
  suggestionToNudge, syncSuggestionCandidates, type SuggestionRepository,
} from './suggestions.js';

export interface HeartbeatSettings {
  muted: boolean;
  frequency: 'daily' | 'weekly';
  /** Epoch ms of the last nudge batch shown, when the client records it. */
  lastShownAt?: number | null;
}

export interface HeartbeatNudge {
  id: string;
  kind: 'fsrs_decay' | 'repeated_mistakes' | 'stalled_build' | 'build_completed';
  title: string;
  body: string;
  sessionId?: string;
}

export function normalizeHeartbeatSettings(raw: unknown): HeartbeatSettings {
  const rec = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const settings: HeartbeatSettings = {
    muted: rec.muted === true,
    frequency: rec.frequency === 'weekly' ? 'weekly' : 'daily',
  };
  // Only surface lastShownAt when the stored value is usable, so the
  // default shape stays {muted, frequency}.
  const shown = typeof rec.lastShownAt === 'number' && Number.isFinite(rec.lastShownAt)
    ? rec.lastShownAt
    : (typeof rec.lastShownAt === 'string' ? Date.parse(rec.lastShownAt) : Number.NaN);
  if (Number.isFinite(shown) && shown > 0) settings.lastShownAt = shown;
  return settings;
}

/**
 * Frequency/cooldown gate. `daily` may nudge at most once per 20h of
 * recorded display; `weekly` only on Mondays (UTC, deterministic until a
 * per-user timezone is stored) and at most once per 6 days. This is the
 * enforcement the settings UI always claimed.
 */
export function heartbeatDue(settings: HeartbeatSettings, nowMs: number): boolean {
  if (settings.muted) return false;
  const last = typeof settings.lastShownAt === 'number' && Number.isFinite(settings.lastShownAt) ? settings.lastShownAt : null;
  if (settings.frequency === 'weekly') {
    if (new Date(nowMs).getUTCDay() !== 1) return false;
    if (last !== null && nowMs - last < 6 * 86_400_000) return false;
    return true;
  }
  if (last !== null && nowMs - last < 20 * 3_600_000) return false;
  return true;
}

/** Largest same-topic mistake cluster, or null. Records are loose rows. */
export function topMistakeCluster(mistakes: Array<Record<string, any>>): { label: string; count: number } | null {
  const groups = new Map<string, { label: string; count: number }>();
  for (const mistake of mistakes || []) {
    const key = String(mistake?.topicId || mistake?.concept || mistake?.topic || '').trim();
    if (!key) continue;
    // Group by stable topic id; label with the human topic title when present.
    const label = String(mistake?.topic || '').trim() || key;
    const group = groups.get(key) || { label, count: 0 };
    group.count += 1;
    groups.set(key, group);
  }
  let best: { label: string; count: number } | null = null;
  for (const group of groups.values()) {
    if (!best || group.count > best.count) best = group;
  }
  return best && best.count >= 3 ? best : null;
}

export function computeHeartbeatNudges(input: {
  dueFlashcards: number;
  mistakeCount: number;
  /** Same-topic cluster evidence; without it, never claim a pattern repeats. */
  mistakeCluster?: { label: string; count: number } | null;
  stalledBuilds: Array<{ id: string; title: string; updatedAt: string }>;
  settings: HeartbeatSettings;
  nowMs: number;
}): HeartbeatNudge[] {
  if (!heartbeatDue(input.settings, input.nowMs)) return [];
  const nudges: HeartbeatNudge[] = [];
  if (input.dueFlashcards >= 20) {
    nudges.push({
      id: 'fsrs-decay',
      kind: 'fsrs_decay',
      title: `${input.dueFlashcards} cards are due`,
      body: 'A short retrieval sweep now beats relearning them later — five minutes keeps the curve flat.',
    });
  }
  const cluster = input.mistakeCluster || null;
  if (cluster && cluster.count >= 3) {
    nudges.push({
      id: 'repeated-mistakes',
      kind: 'repeated_mistakes',
      title: `Mistakes are clustering in ${cluster.label}`,
      body: `${cluster.count} of your saved mistakes share this topic. Ask your companion to trace the common thread, or open Mistakes for a targeted drill.`,
    });
  } else if (input.mistakeCount >= 5) {
    // A bare total proves volume only — say exactly that, nothing more.
    nudges.push({
      id: 'repeated-mistakes',
      kind: 'repeated_mistakes',
      title: `${input.mistakeCount} mistakes saved for review`,
      body: 'Clearing a few with a targeted drill is quicker than re-reading the whole topic. Open Mistakes when you have five minutes.',
    });
  }
  for (const build of input.stalledBuilds.slice(0, 2)) {
    nudges.push({
      id: `stalled-build:${build.id}`,
      kind: 'stalled_build',
      title: `“${build.title}” has stalled`,
      body: 'Your build has been untouched for a few days — resume the current milestone while the context is warm.',
      sessionId: build.id,
    });
  }
  return nudges;
}

type HeartbeatDeps = {
  store: Store;
  requireUser: (req: Request, res: Response) => Promise<StoredUser | null>;
  getStalledBuilds?: (userId: string) => Promise<Array<{ id: string; title: string; updatedAt: string }>>;
  now: () => string;
  /** Phase 6: persist candidates when available; absent = ephemeral nudges. */
  getSuggestionRepo?: () => Promise<SuggestionRepository | null>;
};

export function registerHeartbeatRoutes(app: Express, deps: HeartbeatDeps): void {
  app.get('/api/agent/heartbeat', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    const settings = normalizeHeartbeatSettings((user.preferences as any)?.heartbeat);
    let dueFlashcards = 0;
    let mistakeCount = 0;
    let mistakeCluster: { label: string; count: number } | null = null;
    try {
      const mistakes = await deps.store.listMistakes(user.id).catch(() => []);
      mistakeCount = mistakes.length;
      mistakeCluster = topMistakeCluster(mistakes as Array<Record<string, any>>);
    } catch { /* additive */ }
    try {
      const profile = await deps.store.getLearnerProfile(user.id, (user as any).activeGoal || 'gate-cs').catch(() => null);
      dueFlashcards = Number((profile as any)?.fsrsSummary?.dueToday ?? (profile as any)?.dueFlashcards ?? 0) || 0;
    } catch { /* additive */ }
    const stalled = deps.getStalledBuilds ? await deps.getStalledBuilds(user.id).catch(() => []) : [];
    const nowMs = Date.parse(deps.now());
    const nowIso = deps.now();
    const computed = computeHeartbeatNudges({ dueFlashcards, mistakeCount, mistakeCluster, stalledBuilds: stalled, settings, nowMs: Number.isFinite(nowMs) ? nowMs : Date.now() });
    // Phase 6: shape into persisted candidates (dedupe/expiry/dismiss wins).
    // Any store failure degrades to the ephemeral nudges — never an error.
    let nudges = computed;
    let suggestions: unknown[] | undefined;
    try {
      const repo = (await deps.getSuggestionRepo?.()) ?? null;
      if (repo) {
        const visible = await syncSuggestionCandidates(repo, user.id, computed, nowIso);
        nudges = visible.map(suggestionToNudge);
        suggestions = visible.map((s) => ({ id: s.id, kind: s.kind, title: s.title, body: s.body, dedupeKey: s.dedupeKey, evidenceRefs: s.evidenceRefs, status: s.status, expiresAt: s.expiresAt }));
      }
    } catch { /* ephemeral fallback above stands */ }
    res.json({ nudges, settings, ...(suggestions ? { suggestions } : {}) });
  });
}

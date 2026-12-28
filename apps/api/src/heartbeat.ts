/**
 * Proactive daily heartbeat (Phase 3): deterministic, zero-LLM nudges
 * computed on login bootstrap (`GET /api/dashboard`) and on demand — FSRS
 * decay cliffs, repeated Arena mistake clusters, and stalled builds.
 * The LLM is never invoked here; settings (mute/frequency) live in
 * `user.preferences.heartbeat`.
 */
import type { Express, Request, Response } from 'express';
import type { Store, StoredUser } from './store.js';

export interface HeartbeatSettings {
  muted: boolean;
  frequency: 'daily' | 'weekly';
}

export interface HeartbeatNudge {
  id: string;
  kind: 'fsrs_decay' | 'repeated_mistakes' | 'stalled_build';
  title: string;
  body: string;
  sessionId?: string;
}

export function normalizeHeartbeatSettings(raw: unknown): HeartbeatSettings {
  const rec = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    muted: rec.muted === true,
    frequency: rec.frequency === 'weekly' ? 'weekly' : 'daily',
  };
}

export function computeHeartbeatNudges(input: {
  dueFlashcards: number;
  mistakeCount: number;
  stalledBuilds: Array<{ id: string; title: string; updatedAt: string }>;
  settings: HeartbeatSettings;
  nowMs: number;
}): HeartbeatNudge[] {
  if (input.settings.muted) return [];
  const nudges: HeartbeatNudge[] = [];
  if (input.dueFlashcards >= 20) {
    nudges.push({
      id: 'fsrs-decay',
      kind: 'fsrs_decay',
      title: `${input.dueFlashcards} cards are due`,
      body: 'A short retrieval sweep now beats relearning them later — five minutes keeps the curve flat.',
    });
  }
  if (input.mistakeCount >= 5) {
    nudges.push({
      id: 'repeated-mistakes',
      kind: 'repeated_mistakes',
      title: 'A mistake pattern is repeating',
      body: 'The same invariant keeps tripping you. Ask your companion to trace it, or open Mistakes for a targeted drill.',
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
};

export function registerHeartbeatRoutes(app: Express, deps: HeartbeatDeps): void {
  app.get('/api/agent/heartbeat', async (req: Request, res: Response) => {
    const user = await deps.requireUser(req, res);
    if (!user) return;
    const settings = normalizeHeartbeatSettings((user.preferences as any)?.heartbeat);
    let dueFlashcards = 0;
    let mistakeCount = 0;
    try {
      const mistakes = await deps.store.listMistakes(user.id).catch(() => []);
      mistakeCount = mistakes.length;
    } catch { /* additive */ }
    try {
      const profile = await deps.store.getLearnerProfile(user.id, (user as any).activeGoal || 'gate-cs').catch(() => null);
      dueFlashcards = Number((profile as any)?.fsrsSummary?.dueToday ?? (profile as any)?.dueFlashcards ?? 0) || 0;
    } catch { /* additive */ }
    const stalled = deps.getStalledBuilds ? await deps.getStalledBuilds(user.id).catch(() => []) : [];
    const nowMs = Date.parse(deps.now());
    const nudges = computeHeartbeatNudges({ dueFlashcards, mistakeCount, stalledBuilds: stalled, settings, nowMs: Number.isFinite(nowMs) ? nowMs : Date.now() });
    res.json({ nudges, settings });
  });
}

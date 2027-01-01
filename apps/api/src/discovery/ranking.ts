/**
 * rank-v1 — deterministic edition ranking. No model owns this scoring.
 * Weights sum to 1; penalties are subtracted after the weighted sum.
 */
import type { CardLane, Difficulty, FeedCard, StoredCandidate, StoredFollow } from './schemas.js';
import { MAX_CARDS, MAX_CANDIDATES_PER_RUN, RECENTLY_SEEN_MS, type FormatPrefs, type PrefLevel, type TimeAppetite } from './schemas.js';
import { titlesNearDuplicate } from './candidates.js';
import { canonicalResourceId } from './canonical.js';

export const RANK_WEIGHTS = {
  goal: 0.25,
  skillAdjacency: 0.20,
  sourceQuality: 0.18,
  freshness: 0.10,
  actionability: 0.10,
  preference: 0.10,
  novelty: 0.07,
} as const;

export const QUALITY_THRESHOLD = 0.35;
export const EXPLORATION_THRESHOLD = 0.30;

export type LearnerRankContext = {
  goal: string;
  goalModules: string[];
  /** Empty when personalizationConsent is off (progress features ignored). */
  completedModules: string[];
  recentCompletedModules: string[];
  nextModules: string[];
  inProgressModules: string[];
  skillLevel?: string;
  formatPrefs?: FormatPrefs;
  timeAppetite?: TimeAppetite | null;
  level?: PrefLevel | null;
  personalizationConsent: boolean;
  /** Topics/modules of saved items; empty when consent off. */
  savedTopics: string[];
};

export type RankInputs = {
  candidates: StoredCandidate[];
  ctx: LearnerRankContext;
  follows: StoredFollow[];
  hiddenIds: Set<string>;
  reportedIds: Set<string>;
  mutedPublishers: Set<string>; // lowercased
  mutedTopics: Set<string>; // lowercased
  /** candidateId -> last seen ms (previous editions, consent on only). */
  seenAtMs: Map<string, number>;
  nowMs: number;
};

export type RankedCard = FeedCard & { signals: string[] };

const TRUST_SCORE: Record<string, number> = { high: 1, medium: 0.7, low: 0.4, unknown: 0.5 };

export function sourceQuality(candidate: StoredCandidate): number {
  let base = TRUST_SCORE[candidate.trustTier] ?? 0.5;
  if (candidate.provider === 'curated') base = Math.max(base, 0.85);
  // NOTE: availability 'verified' means metadata-listed only (destination
  // unchecked) — it must NOT boost source quality. Link availability and
  // source credibility are separate axes (§8.4); only the provider-reported
  // 'unavailable' signal (a real negative) caps the score.
  if (candidate.availability === 'unavailable') base = Math.min(base, 0.2);
  return base;
}

export function freshnessScore(candidate: StoredCandidate, nowMs: number): number {
  const raw = candidate.publishedAt || candidate.updatedAt;
  if (!raw) return 0.4; // evergreen curated material
  const t = Date.parse(raw);
  if (Number.isNaN(t)) return 0.4;
  const ageDays = (nowMs - t) / 86_400_000;
  if (ageDays <= 7) return 1;
  if (ageDays <= 30) return 0.8;
  if (ageDays <= 90) return 0.5;
  if (ageDays <= 365) return 0.3;
  return 0.1;
}

export function actionabilityScore(candidate: StoredCandidate): number {
  const byType: Record<string, number> = {
    repo: 1, build: 1, docs: 0.8, video: 0.8, release: 0.7, article: 0.7, original: 0.6, paper: 0.5,
  };
  let score = byType[candidate.contentType] ?? 0.6;
  if (candidate.description && candidate.description.length >= 40) score = Math.min(1, score + 0.1);
  return score;
}

const DIFFICULTY_LEVEL: Record<Difficulty, number> = { beginner: 0, intermediate: 1, advanced: 2 };

export function difficultyPenalty(candidate: StoredCandidate, skillLevel?: string): number {
  if (!candidate.difficulty || !skillLevel) return 0;
  const skill = (DIFFICULTY_LEVEL as Record<string, number>)[skillLevel];
  if (skill === undefined) return 0;
  const gap = DIFFICULTY_LEVEL[candidate.difficulty] - skill;
  if (gap >= 2) return 0.2;
  if (gap === 1) return 0.05;
  return 0;
}

export function laneFor(candidate: Pick<StoredCandidate, 'contentType'>): CardLane {
  switch (candidate.contentType) {
    case 'video': return 'watch-inspect';
    case 'repo': case 'build': case 'release': return 'build-invitation';
    case 'paper': return 'research-radar';
    case 'original': return 'swarm-original';
    default: return 'worth-your-time';
  }
}

function followMatch(candidate: StoredCandidate, follows: StoredFollow[]): { matched: boolean; target?: string; kind?: string } {
  const publisher = candidate.publisher.toLowerCase();
  const author = (candidate.author || '').toLowerCase();
  const repo = (candidate.externalIds?.repoFullName || '').toLowerCase();
  const topics = [...candidate.topics, ...candidate.modules].map((t) => t.toLowerCase());
  for (const f of follows) {
    const target = f.target.toLowerCase();
    if (f.kind === 'publisher' && publisher === target) return { matched: true, target: f.target, kind: f.kind };
    if (f.kind === 'creator' && author && author === target) return { matched: true, target: f.target, kind: f.kind };
    if (f.kind === 'repo' && repo && repo === target) return { matched: true, target: f.target, kind: f.kind };
    if (f.kind === 'topic' && topics.includes(target)) return { matched: true, target: f.target, kind: f.kind };
  }
  return { matched: false };
}

export function matchesFollow(candidate: StoredCandidate, follows: StoredFollow[]): boolean {
  return followMatch(candidate, follows).matched;
}

export type ScoreBreakdown = {
  score: number;
  goalFit: number;
  skillAdjacency: number;
  sourceQuality: number;
  freshness: number;
  actionability: number;
  preference: number;
  novelty: number;
  penalty: number;
  signals: string[];
  whyHere: string;
};

/** Format lane penalty: an explicitly-off format costs 0.15 (proxy mapping by contentType). */
export function formatPenalty(candidate: StoredCandidate, prefs?: FormatPrefs): number {
  if (!prefs) return 0;
  const off = (on: boolean | undefined) => on === false;
  switch (candidate.contentType) {
    case 'video': return off(prefs.video) ? 0.15 : 0;
    case 'paper': return off(prefs.theory) ? 0.15 : 0;
    case 'repo': case 'build': case 'article': case 'docs': return off(prefs.practical) ? 0.15 : 0;
    case 'release': return off(prefs.research) ? 0.15 : 0;
    default: return 0;
  }
}

export function scoreCandidate(candidate: StoredCandidate, inputs: RankInputs): ScoreBreakdown {
  const { ctx } = inputs;
  const modulesLower = candidate.modules.map((m) => m.toLowerCase());
  const topicsLower = candidate.topics.map((t) => t.toLowerCase());

  let goalFit = 0;
  const goalModulesLower = ctx.goalModules.map((m) => m.toLowerCase());
  const moduleOverlap = candidate.modules.find((m) => goalModulesLower.includes(m.toLowerCase()));
  if (candidate.goal && candidate.goal === ctx.goal) goalFit = 1;
  else if (moduleOverlap) goalFit = 0.8;
  else if (candidate.topics.some((t) => goalModulesLower.includes(t.toLowerCase()))) goalFit = 0.5;

  let skillAdjacency = 0;
  if (ctx.personalizationConsent) {
    const intersects = (list: string[]) => candidate.modules.some((m) => list.map((x) => x.toLowerCase()).includes(m.toLowerCase()));
    if (intersects(ctx.nextModules)) skillAdjacency = 1;
    else if (intersects(ctx.inProgressModules)) skillAdjacency = 0.8;
    else if (intersects(ctx.completedModules)) skillAdjacency = 0.6;
    else if (moduleOverlap) skillAdjacency = 0.35;
  } else if (moduleOverlap) {
    skillAdjacency = 0.35;
  }

  const quality = sourceQuality(candidate);
  const fresh = freshnessScore(candidate, inputs.nowMs);
  const action = actionabilityScore(candidate);

  const follow = followMatch(candidate, inputs.follows);
  let preference = 0;
  const savedTopicMatch = ctx.personalizationConsent && ctx.savedTopics.length > 0
    && [...topicsLower, ...modulesLower].some((t) => ctx.savedTopics.map((s) => s.toLowerCase()).includes(t));
  if (follow.matched) preference = 1;
  else if (savedTopicMatch) preference = 0.7;

  // Consent off: inferred progress/seen history is ignored. Explicit
  // actions (follows, hidden, muted, reported) still apply by design.
  const seenAt = ctx.personalizationConsent ? inputs.seenAtMs.get(candidate.id) : undefined;
  const recentlySeen = seenAt !== undefined && inputs.nowMs - seenAt < RECENTLY_SEEN_MS;
  const novelty = recentlySeen ? 0.2 : 1;

  let penalty = 0;
  if (recentlySeen) penalty += 0.25;
  // Consent off: inferred skill level is ignored entirely (service also
  // passes skillLevel=undefined; this is defence in depth).
  const effectiveSkill = ctx.personalizationConsent ? (ctx.level || ctx.skillLevel) : (ctx.level ?? undefined);
  penalty += difficultyPenalty(candidate, effectiveSkill);
  penalty += formatPenalty(candidate, ctx.formatPrefs);
  if (ctx.timeAppetite === 'quick' && (candidate.contentType === 'paper' || candidate.contentType === 'video')) penalty += 0.10;

  const weighted =
    RANK_WEIGHTS.goal * goalFit +
    RANK_WEIGHTS.skillAdjacency * skillAdjacency +
    RANK_WEIGHTS.sourceQuality * quality +
    RANK_WEIGHTS.freshness * fresh +
    RANK_WEIGHTS.actionability * action +
    RANK_WEIGHTS.preference * preference +
    RANK_WEIGHTS.novelty * novelty;

  const score = Math.max(0, Math.min(1, weighted - penalty));

  // whyHere: templated ONLY from real signals.
  const signals: string[] = [];
  let whyHere = '';
  const recentModule = ctx.personalizationConsent
    ? candidate.modules.find((m) => ctx.recentCompletedModules.map((x) => x.toLowerCase()).includes(m.toLowerCase()))
    : undefined;
  if (follow.matched && follow.kind === 'publisher') {
    whyHere = `From ${candidate.publisher}, which you follow.`;
    signals.push('follow-publisher');
  } else if (follow.matched && follow.kind === 'repo') {
    whyHere = `From ${candidate.externalIds?.repoFullName || candidate.publisher}, a repository you follow.`;
    signals.push('follow-repo');
  } else if (follow.matched && follow.kind === 'creator') {
    whyHere = `From ${candidate.author || candidate.publisher}, whose work you follow.`;
    signals.push('follow-creator');
  } else if (follow.matched && follow.kind === 'topic') {
    whyHere = `Matches a topic you follow: ${follow.target}.`;
    signals.push('follow-topic');
  } else if (recentModule) {
    whyHere = `Builds on ${recentModule}, which you recently completed.`;
    signals.push('recent-completion');
  } else if (moduleOverlap) {
    whyHere = `Fits your ${ctx.goal} goal in ${moduleOverlap}.`;
    signals.push('goal-module');
  } else if (savedTopicMatch) {
    const topic = candidate.topics[0] || candidate.modules[0] || 'your saved material';
    whyHere = `Similar to saved material on ${topic}.`;
    signals.push('saved-similarity');
  } else {
    const topic = candidate.topics[0] || candidate.modules[0];
    whyHere = topic ? `Explore: ${topic}.` : 'Explore: fresh material picked for quality.';
    signals.push('explore');
  }
  if (follow.matched && !signals.includes('follow-publisher') && !signals.includes('follow-repo') && !signals.includes('follow-topic') && !signals.includes('follow-creator')) signals.push('follow');
  if (savedTopicMatch && !signals.includes('saved-similarity')) signals.push('saved-similarity');

  return { score, goalFit, skillAdjacency, sourceQuality: quality, freshness: fresh, actionability: action, preference, novelty, penalty, signals, whyHere };
}

export function isExcluded(candidate: StoredCandidate, inputs: RankInputs): boolean {
  if (inputs.hiddenIds.has(candidate.id) || inputs.reportedIds.has(candidate.id)) return true;
  if (inputs.mutedPublishers.has(candidate.publisher.toLowerCase())) return true;
  const topicKeys = [...candidate.topics, ...candidate.modules].map((t) => t.toLowerCase());
  if (topicKeys.some((t) => inputs.mutedTopics.has(t))) return true;
  if (candidate.availability === 'unavailable') return true;
  return false;
}

export function toCard(candidate: StoredCandidate, breakdown: ScoreBreakdown, opts: { isExploration?: boolean; isLead?: boolean } = {}): RankedCard {
  return {
    cardId: candidate.id,
    candidateId: candidate.id,
    canonicalId: canonicalResourceId({
      provider: candidate.provider,
      providerItemId: candidate.providerItemId,
      externalIds: candidate.externalIds,
      canonicalUrl: candidate.canonicalUrl,
    }),
    provider: candidate.provider,
    origin: candidate.provider,
    contentType: candidate.contentType,
    lane: opts.isExploration ? 'curiosity' : laneFor(candidate),
    title: candidate.title,
    publisher: candidate.publisher,
    author: candidate.author,
    description: candidate.description,
    canonicalUrl: candidate.canonicalUrl,
    publishedAt: candidate.publishedAt,
    updatedAt: candidate.updatedAt,
    firstSeenAt: candidate.firstSeenAt,
    trustTier: candidate.trustTier,
    availability: candidate.availability,
    topics: candidate.topics,
    modules: candidate.modules,
    goal: candidate.goal,
    goals: candidate.goals ? [...candidate.goals] : undefined,
    thumbnailUrl: candidate.thumbnailUrl,
    permittedActions: ['open', 'save', 'hide', 'report', 'transform'],
    whyHere: breakdown.whyHere,
    whySignals: breakdown.signals,
    score: Number(breakdown.score.toFixed(4)),
    isLead: opts.isLead,
    isExploration: opts.isExploration || undefined,
    signals: breakdown.signals,
  };
}

/**
 * Selection pass: quality threshold, diversity caps (max 2/publisher,
 * max 2/primary topic), within-edition dedupe (canonicalKey + near-title),
 * at most one lead, exploration slot <=15% only with consent + quality.
 */
function carriesOffGoal(candidate: StoredCandidate, goal: string): boolean {
  if (Array.isArray(candidate.goals)) return candidate.goals.length > 0 && !candidate.goals.includes(goal);
  return !!candidate.goal && candidate.goal !== goal;
}

export function rankCandidates(inputs: RankInputs, opts: { maxCards?: number; followingOnly?: boolean; poolLimit?: number } = {}): RankedCard[] {
  const maxCards = Math.min(opts.maxCards ?? MAX_CARDS, MAX_CARDS);
  const allScored = inputs.candidates
    .filter((c) => !isExcluded(c, inputs))
    .map((c) => ({ candidate: c, breakdown: scoreCandidate(c, inputs) }))
    .sort((a, b) => b.breakdown.score - a.breakdown.score || String(b.candidate.updatedAt || b.candidate.publishedAt || '').localeCompare(String(a.candidate.updatedAt || a.candidate.publishedAt || '')));
  // Score-then-slice: ALL collected candidates are scored first; only then
  // do we keep the top poolLimit for the diversity pass, so provider/input
  // order can never starve a high-scoring late candidate.
  const eligible = opts.followingOnly ? allScored.filter((e) => matchesFollow(e.candidate, inputs.follows)) : allScored;
  const scored = eligible.slice(0, Math.max(1, opts.poolLimit ?? MAX_CANDIDATES_PER_RUN));

  const seenKeys = new Set<string>();
  const seenTitles: string[] = [];
  const publisherCount = new Map<string, number>();
  const topicCount = new Map<string, number>();
  const primaryTopic = (c: StoredCandidate) => (c.topics[0] || c.modules[0] || '').toLowerCase();

  const picked: Array<{ candidate: StoredCandidate; breakdown: ScoreBreakdown; exploration?: boolean }> = [];
  for (const entry of scored) {
    if (picked.length >= maxCards) break;
    if (entry.breakdown.score < QUALITY_THRESHOLD) continue;
    if (opts.followingOnly && !matchesFollow(entry.candidate, inputs.follows)) continue;
    // Cross-goal guard: goal-scoped candidates for another goal never take
    // a standard slot (exploration below is exempt).
    if (carriesOffGoal(entry.candidate, inputs.ctx.goal)) continue;
    const c = entry.candidate;
    if (seenKeys.has(c.canonicalKey)) continue;
    if (seenTitles.some((t) => titlesNearDuplicate(t, c.title))) continue;
    const pub = c.publisher.toLowerCase();
    if ((publisherCount.get(pub) || 0) >= 2) continue;
    const topic = primaryTopic(c);
    if (topic && (topicCount.get(topic) || 0) >= 2) continue;
    seenKeys.add(c.canonicalKey);
    seenTitles.push(c.title);
    publisherCount.set(pub, (publisherCount.get(pub) || 0) + 1);
    if (topic) topicCount.set(topic, (topicCount.get(topic) || 0) + 1);
    picked.push(entry);
  }

  // Exploration slot: at most 1 card (<=15% of 8), only with consent and when
  // a below-main-threshold but decent candidate explores a new primary topic.
  if (inputs.ctx.personalizationConsent && picked.length >= 2 && picked.length < maxCards) {
    const pickedTopics = new Set(picked.map((p) => primaryTopic(p.candidate)).filter(Boolean));
    for (const entry of scored) {
      if (picked.some((p) => p.candidate.id === entry.candidate.id)) continue;
      if (opts.followingOnly && !matchesFollow(entry.candidate, inputs.follows)) continue;
      // Exploration is exempt from the cross-goal guard by design.
      if (entry.breakdown.score < EXPLORATION_THRESHOLD) continue;
      const c = entry.candidate;
      if (seenKeys.has(c.canonicalKey)) continue;
      if (seenTitles.some((t) => titlesNearDuplicate(t, c.title))) continue;
      const topic = primaryTopic(c);
      if (!topic || pickedTopics.has(topic)) continue;
      const pub = c.publisher.toLowerCase();
      if ((publisherCount.get(pub) || 0) >= 2) continue;
      // At most one exploration card per edition.
      picked.push({ ...entry, exploration: true });
      break;
    }
  }

  return picked.map((p, i) => toCard(p.candidate, p.breakdown, { isExploration: p.exploration, isLead: i === 0 }));
}

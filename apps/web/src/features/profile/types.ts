/**
 * Phase 3 web contracts. These mirror the API's cosmetics payload and the
 * public profile projection in `apps/api/src/economy.ts`; the API stays the
 * source of truth and this file only describes what the browser renders.
 */

export type StreakTotemId = 'bonsai' | 'alchemy' | 'orrery';

export type EquippedCosmetics = {
  pfpFrame: string;
  cover: string;
  coverFrame: string;
  titlePlaque: string | null;
  cornerStamp: string | null;
  vibeText: string;
};

export type ProfileStats = {
  chapters_lit: number;
  commits_shipped: number;
  clean_first_pushes: number;
  phone_commits: number;
  duels_won: number;
  duel_claims: number;
  bugs_caught: number;
  bugs_no_hints: number;
  accuracy: number;
  total_attempts: number;
  total_correct: number;
  attempts: number;
  practice_sessions: number;
  practice_high_scores: number;
  surge_best: number;
  surge_high_runs: number;
  build_commits_clean: number;
  bugs_runs: number;
  trace_first_try: number;
  concept_checks: number;
  off_by_one_runs: number;
  articles_read: number;
  night_sessions: number;
  total_xp: number;
  peak_streak: number;
  respect_count: number;
  sparks_lifetime: number;
};

export type MedalState = {
  id: string;
  name: string;
  tier: number;
  tierName: string | null;
  value: number;
  nextThreshold: number | null;
  thresholds: number[];
  tierNames: string[];
  progress: number;
  pinned?: boolean;
};

export type StreakState = {
  count: number;
  peakStreak: number;
  freezesHeld: number;
  maxFreezes: number;
  frozen: boolean;
  freezeActive: boolean;
  lastActiveIstDay: string | null;
  freezeCost: number;
};

export type CosmeticsPayload = {
  user: {
    id: string;
    name: string;
    handle: string | null;
    bio: string;
    avatar: Record<string, string>;
    createdAt: string;
    profileCover?: string | null;
  };
  sparks: number;
  equipped: EquippedCosmetics;
  unlockedIds: string[];
  streakTotem: StreakTotemId;
  dropNotify: boolean;
  pinnedMedals: string[];
  statGrid: string[];
  streak: StreakState;
  streakFreezesHeld: number;
  medals: MedalState[];
  stats: ProfileStats;
  claimedDrops: string[];
  respectCount: number;
  sparksLast7Days: Array<{ day: string; amount: number }>;
  catalogVersion: string;
};

export type Requirement = { eligible: boolean; current: number; target: number; label: string };

export type CatalogItem = {
  id: string;
  kind: 'frame' | 'cover' | 'cover_frame' | 'title' | 'stamp' | string;
  name: string;
  description: string;
  silhouette?: string;
  rarity?: string;
  accent?: string;
  cost: number | null;
  eligible: boolean;
  owned: boolean;
  equipped: boolean;
  requirement: Requirement;
};

export type PartnerDrop = {
  id: string;
  name: string;
  partner?: string;
  blurb?: string;
  description?: string;
  costSparks: number;
  owned: boolean;
  progress: number;
  progressPct: number;
  dropNotify: boolean;
  stock?: number;
  accent?: string;
};

export type AtelierCatalog = {
  items: CatalogItem[];
  drops: PartnerDrop[];
  streakFreeze: { itemId: string; cost: number; held: number; max: number; frozen: boolean };
  sparks?: number;
  equipped?: EquippedCosmetics;
  stats?: ProfileStats;
  claimedDrops?: string[];
  guest?: boolean;
};

/** Public `/u/:handle` projection: no email, no Sparks, no raw id. */
export type PublicProfile = {
  handle: string;
  name: string;
  bio: string;
  avatar: Record<string, string>;
  createdAt: string;
  equipped: Pick<EquippedCosmetics, 'pfpFrame' | 'cover' | 'coverFrame' | 'titlePlaque' | 'cornerStamp' | 'vibeText'>;
  title: { id: string; label: string; silhouette: string; ornament: string } | null;
  frame: { id: string; name: string; accent: string } | null;
  cover: { id: string; name: string } | null;
  coverFrame: { id: string; name: string } | null;
  streakTotem: StreakTotemId;
  streak: { count: number; peakStreak: number; freezeActive: boolean; frozen: boolean; freezesHeld: number };
  stats: Record<string, number> & {
    total_attempts: number;
    total_correct: number;
    practice_sessions: number;
  };
  statGrid: string[];
  medals: MedalState[];
  pinnedMedals: string[];
  respectCount: number;
  /** Phase 3 verified shipped builds (proof-of-work plaques). */
  shippedBuilds?: ShippedBuild[];
};

export interface ShippedBuild {
  id: string;
  title: string;
  pitch: string;
  runtime: string;
  totalCommits: number;
  checksPassedCount: number;
  concepts: string[];
  mermaidDiagram: string;
  githubRepoUrl: string | null;
  filePaths: string[];
  completedAt: string;
  commitCount: number;
};

export type UnlockEvent = {
  id: string;
  kind?: string;
  name?: string;
  description?: string;
  silhouette?: string;
  rarity?: string;
  accent?: string;
  source?: string;
  message?: string;
};

export type DuelClaimPreview = {
  items: string[];
  sparks: number;
  won: boolean;
  tie: boolean;
  score: number;
  elapsedMs: number;
};

export type DuelClaimResult = {
  claimed?: boolean;
  alreadyClaimed?: boolean;
  immediate?: boolean;
  claimToken?: string | null;
  expiresAt?: string;
  preview?: DuelClaimPreview;
  items?: string[];
  itemsGranted?: string[];
  sparksAdded?: number;
  autoEquipped?: Record<string, string>;
  streakBonus?: number;
  totalSparksAdded?: number;
  unlocks?: UnlockEvent[];
  newUnlockedIds?: string[];
  error?: string;
  code?: string;
};

export const STAT_METRICS: Array<{ id: string; label: string }> = [
  { id: 'chapters_lit', label: 'Chapters lit' },
  { id: 'attempts', label: 'Attempts' },
  { id: 'commits_shipped', label: 'Commits' },
  { id: 'duels_won', label: 'Duels won' },
  { id: 'bugs_caught', label: 'Bugs caught' },
  { id: 'accuracy', label: 'Accuracy' },
  { id: 'total_xp', label: 'Total XP' },
  { id: 'peak_streak', label: 'Peak streak' },
  { id: 'night_sessions', label: 'Night sessions' },
  { id: 'surge_best', label: 'Surge best' },
  { id: 'sparks_lifetime', label: 'Sparks lifetime' },
];

export function statValue(stats: ProfileStats | Record<string, number> | undefined, id: string): number {
  if (!stats) return 0;
  if (id === 'attempts') return Number((stats as ProfileStats).attempts ?? (stats as ProfileStats).total_attempts ?? 0);
  return Math.max(0, Math.round(Number((stats as Record<string, number>)[id] || 0)));
}

export function formatStat(id: string, value: number): string {
  if (id === 'accuracy') return `${Math.round(value)}%`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
  if (value >= 10_000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(value);
}

export function metricLabel(id: string): string {
  return STAT_METRICS.find((metric) => metric.id === id)?.label
    || id.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** Local UTC offset in minutes east of UTC (IST is -330 from getTimezoneOffset). */
export function tzOffsetMinutes(): number {
  try {
    return -new Date().getTimezoneOffset();
  } catch {
    return 330;
  }
}

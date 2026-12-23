/**
 * Phase 3 — Profile cosmetics catalog, unlock rules, medals & partner drops.
 *
 * One source of truth shared by the API (ownership, requirements, backfill)
 * and reflected in the web catalogue payload. All unlock predicates are
 * deterministic and evaluated from server-computed stats — never hints from
 * the client.
 */
import type { StoredUser } from './store.js';

export type CosmeticKind = 'frame' | 'cover' | 'cover_frame' | 'title' | 'stamp';
export type StreakTotemId = 'bonsai' | 'alchemy' | 'orrery';
export type TitleSilhouette =
  | 'sil_receipt' | 'sil_ticket' | 'sil_glitch_bite' | 'sil_dog_ear'
  | 'sil_wax_ribbon' | 'sil_specimen' | 'sil_hanko' | 'sil_redacted';

export type UnlockTrack = 'free' | 'shop' | 'skill' | 'legacy';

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
  /** UI alias of total_attempts used by the default 2×2 stat grid. */
  attempts: number;
  total_xp: number;
  peak_streak: number;
  night_sessions: number;
  surge_best: number;
  surge_high_runs: number;
  sparks_lifetime: number;
  articles_read: number;
  off_by_one_runs: number;
  practice_sessions: number;
  practice_high_scores: number;
  trace_first_try: number;
  concept_checks: number;
  respect_count: number;
  // internal counters used by unlock rules
  bugs_runs: number;
  build_commits_clean: number;
};

export type UnlockDef =
  | { track: 'free' }
  | { track: 'shop'; cost: number }
  | { track: 'legacy' }
  | {
      track: 'skill';
      metric: keyof ProfileStats | 'ink_monolith' | 'silent_killer' | 'zero_latency';
      target: number;
      label: string;
    };

export type CosmeticItem = {
  id: string;
  kind: CosmeticKind;
  name: string;
  description: string;
  unlock: UnlockDef;
  /** Prefill metadata consumed by the renderers. */
  silhouette?: TitleSilhouette;
  rarity?: 'starter' | 'shop' | 'skill' | 'legacy';
  accent?: string;
};

export type MedalDef = {
  id: string;
  name: string;
  metric: 'night_sessions' | 'bugs_caught' | 'duels_won' | 'commits_shipped' | 'peak_streak' | 'chapters_lit';
  thresholds: [number, number, number, number];
  tierNames: [string, string, string, string];
  description: string;
};

export type DropDef = {
  id: string;
  name: string;
  partner: string;
  tagline: string;
  costSparks: number;
  status: 'teaser' | 'live';
  accent: string;
};

export const STREAK_TOTEMS: StreakTotemId[] = ['bonsai', 'alchemy', 'orrery'];

export const EQUIPPED_KEYS = ['pfpFrame', 'cover', 'coverFrame', 'titlePlaque', 'cornerStamp', 'vibeText'] as const;
export type EquippedCosmetics = {
  pfpFrame: string;
  cover: string;
  coverFrame: string;
  titlePlaque: string | null;
  cornerStamp: string | null;
  vibeText: string;
};

export const DEFAULT_EQUIPPED: EquippedCosmetics = {
  pfpFrame: 'frame_ink_brush',
  cover: 'cover_living_constellation',
  coverFrame: 'cframe_blueprint',
  titlePlaque: null,
  cornerStamp: null,
  vibeText: '',
};

const shop = (cost: number): UnlockDef => ({ track: 'shop', cost });
const free: UnlockDef = { track: 'free' };
const legacy: UnlockDef = { track: 'legacy' };
const skill = (metric: Extract<UnlockDef, { track: 'skill' }>['metric'], target: number, label: string): UnlockDef =>
  ({ track: 'skill', metric, target, label });

export const FRAME_ITEMS: CosmeticItem[] = [
  { id: 'frame_ink_brush', kind: 'frame', name: 'Sumi Stroke', description: 'A hand-brushed sumi circle with dry-brush splashes.', unlock: free, rarity: 'starter', accent: '#1C1917' },
  { id: 'frame_drafting_compass', kind: 'frame', name: 'Drafting Compass', description: 'Technical protractor ring, cardinal ticks and a needle at 12 o’clock.', unlock: free, rarity: 'starter', accent: '#8A6414' },
  { id: 'frame_postage_ring', kind: 'frame', name: 'Air-Mail Perforation', description: 'Scalloped stamp ring with wavy postmark cancellation lines.', unlock: shop(200), rarity: 'shop', accent: '#B8332A' },
  { id: 'frame_pcb_halo', kind: 'frame', name: 'Copper Trace', description: 'Orthogonal PCB traces with hollow antique-brass vias.', unlock: shop(300), rarity: 'shop', accent: '#C89B3C' },
  { id: 'frame_wax_coronet', kind: 'frame', name: 'Archival Wax', description: 'Twelve-lobe organic vermilion and brass wax bezel.', unlock: shop(350), rarity: 'shop', accent: '#B8332A' },
  { id: 'frame_kintsugi_ring', kind: 'frame', name: 'Kintsugi Ceramic', description: 'Matte charcoal bezel fractured and mended in luminous gold.', unlock: shop(450), rarity: 'shop', accent: '#C89B3C' },
  { id: 'frame_saturn_double', kind: 'frame', name: 'Tilted Orrery', description: 'A true 3D tilted brass orbit with a slowly orbiting moon.', unlock: shop(600), rarity: 'shop', accent: '#C89B3C' },
  { id: 'frame_crt_reticle', kind: 'frame', name: 'CRT Target Lock', description: 'Segmented HUD arcs, chromatic offset ticks and mono coordinates.', unlock: shop(550), rarity: 'shop', accent: '#45B7B8' },
  { id: 'frame_duel_ticket', kind: 'frame', name: 'Admit-One Laurel', description: 'Perforated ticket stubs hugging left and right arcs, crowned by crossed nibs.', unlock: skill('duels_won', 1, 'Win 1 WhatsApp Duel'), rarity: 'skill', accent: '#C89B3C' },
  { id: 'frame_git_graph', kind: 'frame', name: 'Main Branch', description: 'A circular git rail with commit nodes and a feature-branch merge.', unlock: skill('commits_shipped', 3, 'Ship 3 Build Studio Commits'), rarity: 'skill', accent: '#45B7B8' },
  { id: 'frame_eclipse_zero', kind: 'frame', name: 'Total Eclipse', description: 'Deep obsidian disc with a brass corona and razor-thin crescent rim.', unlock: skill('practice_high_scores', 5, 'Score ≥ 90% in 5 Practice / Surge runs'), rarity: 'skill', accent: '#C89B3C' },
  { id: 'frame_founding_26', kind: 'frame', name: "Founding Fossil '26", description: 'Museum brass bezel engraved EST. 2026 for the beta cohort.', unlock: legacy, rarity: 'legacy', accent: '#C89B3C' },
  { id: 'streak_totem', kind: 'frame', name: 'Live Streak Totem', description: 'Your chosen totem evolves around the avatar as your streak climbs.', unlock: free, rarity: 'starter', accent: '#1E5C5E' },
];

export const COVER_ITEMS: CosmeticItem[] = [
  { id: 'cover_living_constellation', kind: 'cover', name: 'Living Constellation', description: 'A star for every lit chapter and a brass beacon for every committed build.', unlock: free, rarity: 'starter' },
  { id: 'cover_3am_desk', kind: 'cover', name: "3AM Engineer's Desk", description: 'A lamp-lit desk for late sessions, cool slate by day and tungsten by night.', unlock: shop(400), rarity: 'shop' },
  { id: 'cover_crt_oscilloscope', kind: 'cover', name: 'Personal Signal CRT', description: 'A stat-seeded phosphor Lissajous trace on matte glass.', unlock: shop(500), rarity: 'shop' },
  { id: 'cover_ukiyoe_circuit', kind: 'cover', name: 'Great Wave × PCB', description: 'Woodblock ink waves folding into antique-brass circuit traces.', unlock: shop(650), rarity: 'shop' },
  { id: 'cover_redacted_dossier', kind: 'cover', name: 'Classified Lab Dossier', description: 'Manila archive plate with blueprint grid, wireframes and redaction bars.', unlock: skill('bugs_caught', 10, 'Solve 10 Bug Autopsy runs'), rarity: 'skill' },
  { id: 'cover_ink_monolith', kind: 'cover', name: 'Floating Monolith', description: 'A bathymetric obsidian prism ringed by teal bioluminescence.', unlock: skill('ink_monolith', 1, 'Reach a 14-day streak or ship 5 Build Commits'), rarity: 'skill' },
];

export const COVER_FRAME_ITEMS: CosmeticItem[] = [
  { id: 'cframe_blueprint', kind: 'cover_frame', name: 'Blueprint Crop', description: 'L-crop marks, crosshairs and a FIG. 01 stamp.', unlock: free, rarity: 'starter' },
  { id: 'cframe_exlibris', kind: 'cover_frame', name: 'Ex Libris', description: 'Double brass rules with chamfered diamond rivets.', unlock: shop(250), rarity: 'shop' },
  { id: 'cframe_press_proof', kind: 'cover_frame', name: 'Press Proof', description: 'CMYK registration targets, calibration strip and ghost offset.', unlock: shop(350), rarity: 'shop' },
  { id: 'cframe_taped_deckle', kind: 'cover_frame', name: 'Taped Deckle', description: 'Hand-deckled edge pinned with two archival tape strips.', unlock: shop(400), rarity: 'shop' },
  { id: 'cframe_filmstrip', kind: 'cover_frame', name: 'Film Strip', description: 'Sprocket strips and amber ISO micro-codes.', unlock: shop(500), rarity: 'shop' },
  { id: 'cframe_cracked_obsidian', kind: 'cover_frame', name: 'Cracked Obsidian', description: 'Angular fractures laced with luminous kintsugi brass.', unlock: skill('duels_won', 5, 'Win 5 WhatsApp Duels'), rarity: 'skill' },
];

export const TITLE_ITEMS: CosmeticItem[] = [
  { id: 'title_3am_demon', kind: 'title', name: '3AM Demon', description: 'For sessions finished between midnight and five.', unlock: skill('night_sessions', 3, 'Complete 3 sessions between 00:00–05:00'), silhouette: 'sil_redacted' },
  { id: 'title_works_on_my_machine', kind: 'title', name: 'Works On My Machine', description: 'The first build commit is a rite of passage.', unlock: skill('commits_shipped', 1, 'Ship 1 Build Studio Commit'), silhouette: 'sil_receipt' },
  { id: 'title_segfault_survivor', kind: 'title', name: 'Segfault Survivor', description: 'Caught ten bugs before they caught you.', unlock: skill('bugs_caught', 10, 'Solve 10 Bug Autopsy rounds'), silhouette: 'sil_glitch_bite' },
  { id: 'title_shipped_on_phone', kind: 'title', name: 'Shipped On Phone', description: 'A real build committed from a small viewport.', unlock: skill('phone_commits', 1, 'Ship a Build Commit from a phone viewport'), silhouette: 'sil_receipt' },
  { id: 'title_off_by_one', kind: 'title', name: 'Off-By-One', description: 'So close the boundary deserves a plaque.', unlock: skill('off_by_one_runs', 1, 'Score N−1 of N (N≥4) in Practice or a Duel'), silhouette: 'sil_glitch_bite' },
  { id: 'title_edge_case_menace', kind: 'title', name: 'Edge Case Menace', description: 'Three first-push green builds in a row.', unlock: skill('clean_first_pushes', 3, 'Ship 3 clean first-push Build Commits'), silhouette: 'sil_specimen' },
  { id: 'title_caffeine_compiler', kind: 'title', name: 'Caffeine Compiler', description: 'A steaming cup perched on the edge of the page.', unlock: shop(250), silhouette: 'sil_dog_ear' },
  { id: 'title_undefined_behavior', kind: 'title', name: 'Undefined Behavior', description: 'NaN sparks breaking the top-right border.', unlock: shop(300), silhouette: 'sil_glitch_bite' },
  { id: 'title_no_docs_needed', kind: 'title', name: 'No Docs Needed', description: 'Five root causes found without reaching for hints.', unlock: skill('bugs_no_hints', 5, 'Solve 5 Bug Autopsy runs with 0 hints'), silhouette: 'sil_dog_ear' },
  { id: 'title_duel_ruiner', kind: 'title', name: 'Duel Ruiner', description: 'Five friendly duels, five friendly defeats.', unlock: skill('duels_won', 5, 'Win 5 WhatsApp Duels'), silhouette: 'sil_ticket' },
  { id: 'title_duel_challenger', kind: 'title', name: 'First Blood', description: 'Completed your first duel as the challenged receiver.', unlock: skill('duel_claims', 1, 'Complete a WhatsApp Duel as the receiver'), silhouette: 'sil_ticket' },
  { id: 'title_paper_eater', kind: 'title', name: 'Paper Eater', description: 'Fifteen readings devoured and turned into builds.', unlock: skill('articles_read', 15, 'Read 15 Craft articles'), silhouette: 'sil_dog_ear' },
  { id: 'title_zero_latency', kind: 'title', name: 'Zero Latency', description: 'A high-accuracy surge with a lightning-fast rhythm.', unlock: skill('zero_latency', 1, 'Score ≥ 85% on ≥ 8 questions in 3-Min Surge'), silhouette: 'sil_hanko' },
  { id: 'title_silent_killer', kind: 'title', name: 'Silent Killer', description: 'Ninety percent accuracy across twenty graded attempts.', unlock: skill('silent_killer', 1, 'Hold ≥ 90% accuracy over ≥ 20 graded attempts'), silhouette: 'sil_redacted' },
  { id: 'title_first_principles', kind: 'title', name: 'First Principles', description: 'Fifty chapters lit across your worlds.', unlock: skill('chapters_lit', 50, 'Light up 50 chapters'), silhouette: 'sil_specimen' },
  { id: 'title_founding_fossil', kind: 'title', name: 'Founding Fossil', description: 'Original 2026 beta cohort, permanently archived.', unlock: legacy, silhouette: 'sil_wax_ribbon' },
  { id: 'title_touch_grass', kind: 'title', name: 'Touch Grass?', description: 'A tiny sprout breaking the top border.', unlock: shop(200), silhouette: 'sil_hanko' },
  { id: 'title_raw_metal', kind: 'title', name: 'Bare Metal', description: 'An IC chip embossed in antique-brass wax.', unlock: shop(450), silhouette: 'sil_wax_ribbon' },
];

export const STAMP_ITEMS: CosmeticItem[] = [
  { id: 'stamp_smile_classic', kind: 'stamp', name: 'Classic Smile', description: 'The original hand-inked grin.', unlock: free, rarity: 'starter' },
  { id: 'stamp_chai_cup', kind: 'stamp', name: 'Chai Cup', description: 'A small cup of fuel.', unlock: free, rarity: 'starter' },
  { id: 'stamp_lightning', kind: 'stamp', name: 'Lightning', description: 'A quick strike of insight.', unlock: free, rarity: 'starter' },
  { id: 'stamp_hanko_ok', kind: 'stamp', name: 'Hanko OK', description: 'A carved vermilion chop.', unlock: shop(150), rarity: 'shop' },
  { id: 'stamp_peeking_cat', kind: 'stamp', name: 'Peeking Cat', description: 'A curious face at the corner.', unlock: shop(200), rarity: 'shop' },
  { id: 'stamp_skull_pixel', kind: 'stamp', name: 'Pixel Skull', description: 'Eight-bit memento mori.', unlock: shop(200), rarity: 'shop' },
  { id: 'stamp_cassette', kind: 'stamp', name: 'Cassette', description: 'Side A: late-night loops.', unlock: shop(250), rarity: 'shop' },
  { id: 'stamp_wax_dot', kind: 'stamp', name: 'Wax Dot', description: 'A tiny seal of approval.', unlock: shop(250), rarity: 'shop' },
  { id: 'stamp_terminal_cursor', kind: 'stamp', name: 'Terminal Cursor', description: 'A blinking block where it all begins.', unlock: skill('commits_shipped', 1, 'Ship 1 Build Commit'), rarity: 'skill' },
  { id: 'stamp_duel_crown', kind: 'stamp', name: 'Duel Crown', description: 'For drawing first blood in a Duel.', unlock: skill('duels_won', 1, 'Win 1 WhatsApp Duel'), rarity: 'skill' },
];

export const COSMETIC_ITEMS: CosmeticItem[] = [
  ...FRAME_ITEMS, ...COVER_ITEMS, ...COVER_FRAME_ITEMS, ...TITLE_ITEMS, ...STAMP_ITEMS,
];

export const COSMETIC_BY_ID = new Map(COSMETIC_ITEMS.map((item) => [item.id, item]));

/** Every item that is free or auto-granted on first profile load. */
export const STARTER_UNLOCK_IDS: string[] = COSMETIC_ITEMS
  .filter((item) => item.unlock.track === 'free')
  .map((item) => item.id);

export const VIBE_PRESETS = [
  'duel me coward', 'debugging a ghost', '3am brainrot',
  'shipping on phone', 'in flow', 'touching grass',
] as const;

export const MAX_VIBE_LENGTH = 24;

export function sanitizeVibeText(raw: unknown): string {
  return String(raw ?? '')
    .normalize('NFKC')
    // control chars are never meaningful in an offhand status line
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_VIBE_LENGTH);
}

export const MEDALS: MedalDef[] = [
  { id: 'medal_night_owl', name: 'Night Owl', metric: 'night_sessions', thresholds: [1, 5, 15, 40], tierNames: ['Match', 'Lamp', 'Moon', 'Eclipse'], description: 'Sessions completed 00:00–05:00 local time.' },
  { id: 'medal_exterminator', name: 'Exterminator', metric: 'bugs_caught', thresholds: [3, 12, 30, 75], tierNames: ['Fly', 'Loupe', 'Skull', 'Scarab'], description: 'Bug Autopsy root causes caught.' },
  { id: 'medal_duelist', name: 'Duelist', metric: 'duels_won', thresholds: [1, 5, 15, 40], tierNames: ['Paper Stub', 'Crossed Nibs', 'Brass Ticket', 'Crowned Seal'], description: 'WhatsApp Friendly Duels won.' },
  { id: 'medal_shipper', name: 'Shipper', metric: 'commits_shipped', thresholds: [1, 5, 15, 40], tierNames: ['Paper Plane', 'Cube', 'Clockwork', 'Monolith'], description: 'Build Studio commits shipped.' },
  { id: 'medal_unbreakable', name: 'Unbreakable', metric: 'peak_streak', thresholds: [3, 14, 30, 100], tierNames: ['Spark', 'Ember', 'Torch', 'Supernova'], description: 'Peak daily streak reached.' },
  { id: 'medal_scholar', name: 'Scholar', metric: 'chapters_lit', thresholds: [10, 50, 120, 250], tierNames: ['Bookmark', 'Compass', 'Astrolabe', 'Atlas'], description: 'Chapters lit across worlds.' },
];

export const MEDAL_BY_ID = new Map(MEDALS.map((medal) => [medal.id, medal]));

export const DEFAULT_STAT_GRID = ['chapters_lit', 'attempts', 'accuracy', 'total_xp'] as const;

export const STAT_METRICS = [
  'chapters_lit', 'commits_shipped', 'duels_won', 'bugs_caught', 'accuracy',
  'total_xp', 'peak_streak', 'night_sessions', 'surge_best', 'sparks_lifetime',
] as const;
export type StatMetric = (typeof STAT_METRICS)[number];

export const DROP_DEFS: DropDef[] = [
  { id: 'drop_01_paper_atelier', name: 'Paper Atelier Edition', partner: 'Atelier No. 9', tagline: 'Letterpress membership card + studio enamel pin.', costSparks: 300, status: 'teaser', accent: '#8A6414' },
  { id: 'drop_02_night_shift', name: 'Night Shift Field Kit', partner: 'Midnight Type Co.', tagline: 'Bookmark ruler, phosphor sticker sheet, and a midnight pen.', costSparks: 500, status: 'teaser', accent: '#1A3657' },
  { id: 'drop_03_signal_flare', name: 'Signal Flare Capsule', partner: 'Waveform Press', tagline: 'Risograph postcard set with a woven patch.', costSparks: 750, status: 'teaser', accent: '#B8332A' },
];

export const DROP_BY_ID = new Map(DROP_DEFS.map((drop) => [drop.id, drop]));

export function titleSilhouette(itemId: string): TitleSilhouette {
  return COSMETIC_BY_ID.get(itemId)?.silhouette || 'sil_specimen';
}

export function getItemCost(item: CosmeticItem): number | null {
  return item.unlock.track === 'shop' ? item.unlock.cost : null;
}

/** Evaluate one rule against server-computed stats + account age. */
export function evaluateRule(
  item: CosmeticItem,
  stats: ProfileStats,
  user?: Pick<StoredUser, 'createdAt'> | null,
): { eligible: boolean; current: number; target: number; label: string } {
  const u = item.unlock;
  if (u.track === 'free') return { eligible: true, current: 1, target: 1, label: 'Free starter' };
  if (u.track === 'shop') return { eligible: false, current: 0, target: u.cost, label: `${u.cost} ⚡` };
  if (u.track === 'legacy') {
    // 2026 beta cohort: all accounts created in 2026 (or imported legacy rows).
    const year = Number(String(user?.createdAt || '').slice(0, 4)) || 2026;
    const eligible = year <= 2026;
    return { eligible, current: eligible ? 1 : 0, target: 1, label: '2026 beta cohort' };
  }
  if (u.metric === 'ink_monolith') {
    const streakHeld = Math.max(stats.peak_streak, 0);
    const current = Math.max(Math.min(streakHeld / 14, 1), Math.min(stats.commits_shipped / 5, 1));
    return {
      eligible: streakHeld >= 14 || stats.commits_shipped >= 5,
      current: Math.max(streakHeld, stats.commits_shipped),
      target: streakHeld >= stats.commits_shipped ? 14 : 5,
      label: u.label,
    };
  }
  if (u.metric === 'zero_latency') {
    const eligible = stats.surge_high_runs >= 1;
    return { eligible, current: Math.min(stats.surge_high_runs, 1), target: 1, label: u.label };
  }
  if (u.metric === 'silent_killer') {
    const eligible = stats.total_attempts >= 20 && stats.accuracy >= 90;
    return { eligible, current: stats.total_attempts, target: 20, label: u.label };
  }
  const current = Math.max(0, Math.floor(Number(stats[u.metric] || 0)));
  return { eligible: current >= u.target, current: Math.min(current, u.target), target: u.target, label: u.label };
}

export function earnedIdsFor(stats: ProfileStats, user?: Pick<StoredUser, 'createdAt'> | null): string[] {
  return COSMETIC_ITEMS
    .filter((item) => evaluateRule(item, stats, user).eligible)
    .map((item) => item.id);
}

export type MedalState = {
  id: string;
  name: string;
  description: string;
  metric: MedalDef['metric'];
  value: number;
  tier: number;
  tierName: string | null;
  nextThreshold: number | null;
  thresholds: number[];
  tierNames: string[];
  progress: number;
};

export function medalStatesFor(stats: ProfileStats): MedalState[] {
  return MEDALS.map((medal) => {
    const value = Math.max(0, Math.floor(Number(stats[medal.metric] || 0)));
    let tier = 0;
    for (let i = 0; i < medal.thresholds.length; i += 1) {
      if (value >= medal.thresholds[i]) tier = i + 1;
    }
    const nextThreshold = tier < medal.thresholds.length ? medal.thresholds[tier] : null;
    const prev = tier === 0 ? 0 : medal.thresholds[tier - 1];
    const progress = nextThreshold === null ? 1 : Math.max(0, Math.min(1, (value - prev) / Math.max(1, nextThreshold - prev)));
    return {
      id: medal.id,
      name: medal.name,
      description: medal.description,
      metric: medal.metric,
      value,
      tier,
      tierName: tier > 0 ? medal.tierNames[tier - 1] : null,
      nextThreshold,
      thresholds: [...medal.thresholds],
      tierNames: [...medal.tierNames],
      progress,
    };
  });
}

export function emptyProfileStats(): ProfileStats {
  return {
    chapters_lit: 0, commits_shipped: 0, clean_first_pushes: 0, phone_commits: 0,
    duels_won: 0, duel_claims: 0, bugs_caught: 0, bugs_no_hints: 0,
    accuracy: 0, total_attempts: 0, total_correct: 0, attempts: 0, total_xp: 0,
    peak_streak: 0, night_sessions: 0, surge_best: 0, surge_high_runs: 0,
    sparks_lifetime: 0, articles_read: 0, off_by_one_runs: 0, practice_sessions: 0,
    practice_high_scores: 0, trace_first_try: 0, concept_checks: 0, respect_count: 0,
    bugs_runs: 0, build_commits_clean: 0,
  };
}

/** Public projection used by GET /api/u/:handle and the Atelier catalogue. */
export function publicItemCatalog(stats: ProfileStats, user?: Pick<StoredUser, 'createdAt'> | null) {
  return COSMETIC_ITEMS.map((item) => {
    const requirement = evaluateRule(item, stats, user);
    return {
      id: item.id,
      kind: item.kind,
      name: item.name,
      description: item.description,
      silhouette: item.silhouette,
      rarity: item.rarity,
      accent: item.accent,
      cost: getItemCost(item),
      unlock: item.unlock,
      eligible: requirement.eligible,
      requirement,
    };
  });
}

/** Config-safe copy for future drop slots. */
export function dropCatalog() {
  return DROP_DEFS.map((drop) => ({ ...drop }));
}

/**
 * EduSwarm 2.0 Part III — Learning Spaces: shared types, budgets and
 * validation helpers. A Space is the long-lived context container; the
 * deterministic engine (this module) owns its state — models only ever
 * propose draft configs that a user edits and approves.
 */
import { createHash } from 'node:crypto';
import { sanitizeText } from '../discovery/schemas.js';

export const SPACES_WORKFLOW_VERSION = 'spaces-v1';
export const MAX_ATTEMPTS = 3;
export const MAX_JOB_MS = 120_000;
export const DEFAULT_WEEKLY_MINUTES = 300;
export const MIN_WEEKLY_MINUTES = 30;
export const MAX_WEEKLY_MINUTES = 10_000;
export const MAX_MEMBERS_PER_SPACE = 50;
export const MAX_SOURCE_IDS_PER_SPACE = 100;

export type SpaceStatus = 'draft' | 'active' | 'archived' | 'deleting' | 'deleted';
export type SpaceRole = 'owner' | 'editor' | 'viewer';
export const SPACE_ROLES: SpaceRole[] = ['owner', 'editor', 'viewer'];
export const MEMBER_ROLES: Array<Exclude<SpaceRole, 'owner'>> = ['editor', 'viewer'];
export type SpaceLevel = 'beginner' | 'intermediate' | 'advanced';
export const SPACE_LEVELS: SpaceLevel[] = ['beginner', 'intermediate', 'advanced'];

/** Phase 3 Space Studio: a space is either a widget board or a live simulator. */
export type SpaceKind = 'widget_board' | 'live_simulator';
export const SPACE_KINDS: SpaceKind[] = ['widget_board', 'live_simulator'];
export type SimulatorPreset = 'binary-search' | 'sorting' | 'bfs-graph' | 'loss-curve';
export const SIMULATOR_PRESETS: SimulatorPreset[] = ['binary-search', 'sorting', 'bfs-graph', 'loss-curve'];
export const SPACE_WIDGET_KEYS = ['goal', 'due', 'missions', 'sources', 'builds', 'weak'] as const;
export type SpaceWidgetKey = (typeof SPACE_WIDGET_KEYS)[number];

/** The user-approved space configuration (what draftHash binds). */
export type SpaceConfig = {
  title: string;
  goal: string;
  domains: string[];
  level: SpaceLevel;
  weeklyMinutes: number;
  templateId?: string;
  /** Phase 3 studio kind (absent = widget_board, the historical default). */
  kind?: SpaceKind;
  /** Ordered widget-board widget keys (widget_board spaces only). */
  studioWidgets?: SpaceWidgetKey[];
  /** Live simulator preset (live_simulator spaces only). */
  simulatorPreset?: SimulatorPreset;
};

export type StoredSpace = SpaceConfig & {
  id: string;
  ownerId: string;
  sourceIds: string[];
  status: SpaceStatus;
  /** Optimistic-concurrency version; PATCH requires expectedVersion. */
  version: number;
  /** Optional free-text goal capture that informed the config. */
  goalText?: string;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
};

export type SpaceSnapshot = SpaceConfig & {
  sourceIds: string[];
  status: SpaceStatus;
};

/**
 * Append-only config history. Member changes append rows here too (reason
 * `member_added`/`member_removed`, snapshot = current config) so membership
 * audits live with the space instead of a second event store.
 */
export type StoredSpaceVersion = {
  id: string;
  spaceId: string;
  version: number;
  reason: string;
  snapshot: SpaceSnapshot;
  createdBy: string;
  createdAt: string;
};

export type StoredSpaceMember = {
  id: string;
  spaceId: string;
  userId: string;
  role: SpaceRole;
  createdAt: string;
  updatedAt: string;
};

export type SpaceJobKind = 'space_design';
export type SpaceJobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export type SpaceDesignResult = {
  draftConfig: SpaceConfig;
  draftHash: string;
  source: 'llm' | 'template_fallback';
  templateId?: string;
  note?: string;
};

export type StoredSpaceJob = {
  id: string;
  ownerId: string;
  kind: SpaceJobKind;
  status: SpaceJobStatus;
  attempt: number;
  leaseOwner?: string;
  leaseExpiresAt?: string;
  fencingToken: number;
  idempotencyKey?: string;
  payload: Record<string, unknown>;
  result?: SpaceDesignResult;
  errorCode?: string;
  retryable?: boolean;
  workflowVersion: string;
  createdAt: string;
  updatedAt: string;
};

// ------------------------------------------------------------------- helpers

export { sanitizeText };

/** Stable JSON with recursively sorted keys — the bytes payload hashes bind. */
export function canonicalJson(value: unknown): string {
  // L2: non-finite numbers and Dates have no canonical bytes — callers must
  // sanitize first (a silent `null`/ISO string would forge a hash collision).
  if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('canonicalJson: non-finite number');
  if (value instanceof Date) throw new Error('canonicalJson: Date values must be converted to ISO strings first');
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

export function canonicalHash(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value), 'utf8').digest('hex');
}

export function cleanStringArray(value: unknown, maxItems: number, maxLength: number): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  if (value.length > maxItems) return null;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    const clean = sanitizeText(item, maxLength);
    if (clean && !out.includes(clean)) out.push(clean);
  }
  return out;
}

export type SpaceConfigInput = {
  title?: unknown;
  goal?: unknown;
  kind?: unknown;
  studioWidgets?: unknown;
  simulatorPreset?: unknown;
  domains?: unknown;
  level?: unknown;
  weeklyMinutes?: unknown;
  templateId?: unknown;
};

/**
 * Normalize a client/proposed config into the canonical SpaceConfig the
 * draftHash binds. Returns null + issues when the shape is unusable.
 */
export function normalizeSpaceConfig(input: SpaceConfigInput): { config: SpaceConfig } | { issues: string[] } {
  const issues: string[] = [];
  const title = typeof input.title === 'string' ? sanitizeText(input.title, 160) : '';
  if (title.length < 3) issues.push('title must be at least 3 characters');
  const goalText = typeof input.goal === 'string' ? sanitizeText(input.goal, 1000) : '';
  if (goalText.length < 10) issues.push('goal must be at least 10 characters');
  const domains = cleanStringArray(input.domains, 20, 80);
  if (!domains || domains.length === 0) issues.push('domains must list 1-20 items');
  let level: SpaceLevel = 'beginner';
  if (input.level !== undefined) {
    if (typeof input.level !== 'string' || !(SPACE_LEVELS as string[]).includes(input.level)) {
      issues.push('level must be beginner, intermediate or advanced');
    } else {
      level = input.level as SpaceLevel;
    }
  }
  let weeklyMinutes = DEFAULT_WEEKLY_MINUTES;
  if (input.weeklyMinutes !== undefined) {
    const n = Number(input.weeklyMinutes);
    if (!Number.isFinite(n) || n < MIN_WEEKLY_MINUTES || n > MAX_WEEKLY_MINUTES) {
      issues.push(`weeklyMinutes must be ${MIN_WEEKLY_MINUTES}-${MAX_WEEKLY_MINUTES}`);
    } else {
      weeklyMinutes = Math.floor(n);
    }
  }
  const templateId = typeof input.templateId === 'string' && input.templateId ? sanitizeText(input.templateId, 64) : undefined;
  let kind: SpaceKind | undefined;
  if (input.kind !== undefined) {
    if (typeof input.kind !== 'string' || !(SPACE_KINDS as string[]).includes(input.kind)) {
      issues.push('kind must be widget_board or live_simulator');
    } else {
      kind = input.kind as SpaceKind;
    }
  }
  let studioWidgets: SpaceWidgetKey[] | undefined;
  if (input.studioWidgets !== undefined) {
    if (!Array.isArray(input.studioWidgets) || input.studioWidgets.length > SPACE_WIDGET_KEYS.length) {
      issues.push('studioWidgets must list at most the known widget keys');
    } else {
      const cleaned: SpaceWidgetKey[] = [];
      for (const entry of input.studioWidgets) {
        if (typeof entry !== 'string' || !(SPACE_WIDGET_KEYS as readonly string[]).includes(entry)) {
          issues.push(`unknown studio widget: ${String(entry)}`);
          break;
        }
        if (!cleaned.includes(entry as SpaceWidgetKey)) cleaned.push(entry as SpaceWidgetKey);
      }
      studioWidgets = cleaned;
    }
  }
  let simulatorPreset: SimulatorPreset | undefined;
  if (input.simulatorPreset !== undefined) {
    if (typeof input.simulatorPreset !== 'string' || !(SIMULATOR_PRESETS as string[]).includes(input.simulatorPreset)) {
      issues.push('simulatorPreset must be binary-search, sorting, bfs-graph or loss-curve');
    } else {
      simulatorPreset = input.simulatorPreset as SimulatorPreset;
    }
  }
  if ((kind === 'live_simulator' || (!kind && simulatorPreset)) && !simulatorPreset) simulatorPreset = 'binary-search';
  if (issues.length) return { issues };
  return {
    config: {
      title,
      goal: goalText,
      domains: domains as string[],
      level,
      weeklyMinutes,
      ...(templateId ? { templateId } : {}),
      ...(kind ? { kind } : {}),
      ...(studioWidgets ? { studioWidgets } : {}),
      ...(simulatorPreset ? { simulatorPreset } : {}),
    },
  };
}

export function snapshotOf(space: StoredSpace): SpaceSnapshot {
  return {
    title: space.title,
    goal: space.goal,
    domains: [...space.domains],
    level: space.level,
    weeklyMinutes: space.weeklyMinutes,
    ...(space.templateId ? { templateId: space.templateId } : {}),
    ...(space.kind ? { kind: space.kind } : {}),
    ...(space.studioWidgets ? { studioWidgets: [...space.studioWidgets] } : {}),
    ...(space.simulatorPreset ? { simulatorPreset: space.simulatorPreset } : {}),
    sourceIds: [...space.sourceIds],
    status: space.status,
  };
}

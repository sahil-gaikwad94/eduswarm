/**
 * Agent awareness contracts (Phase 1 — Living Companion Core).
 *
 * One packet describes everything the companion knows about the learner and
 * the surface it is looking at. The API builds it server-side from the
 * centralized learner profile + `agent_memories`; the runtime consumes it
 * read-only; the web client mirrors the memory subset locally. Phase 2/3
 * extend the packet with `build` / `space` sections — the base shape here is
 * deliberately stable so those stay additive.
 */

export type CompanionShellId = 'medallion' | 'orbit' | 'beacon' | 'prism';

export const COMPANION_SHELLS: Array<{ id: CompanionShellId; label: string; detail: string }> = [
  { id: 'medallion', label: 'Medallion', detail: 'The classic paper-and-ink seal' },
  { id: 'orbit', label: 'Orbit', detail: 'A gold satellite ring, always in motion' },
  { id: 'beacon', label: 'Beacon', detail: 'A steady ink disc with a warm signal dot' },
  { id: 'prism', label: 'Prism', detail: 'Split-light edges in your universe accent' },
];

export function isCompanionShellId(value: unknown): value is CompanionShellId {
  return value === 'medallion' || value === 'orbit' || value === 'beacon' || value === 'prism';
}

/** The learner-named companion, persisted at `user.preferences.companion`. */
export interface CompanionPreference {
  name: string;
  shellId: CompanionShellId;
}

export interface UserPreferences {
  companion?: CompanionPreference;
  preferredRuntime?: 'typescript' | 'python';
}

/** Validate + normalize an untrusted companion preference payload. */
export function normalizeCompanionPreference(raw: unknown): CompanionPreference | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const name = String(record.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!name) return null;
  const shellId = isCompanionShellId(record.shellId) ? record.shellId : 'medallion';
  return { name, shellId };
}

/** Display name for any chrome surface: the chosen name, else a neutral label. */
export function companionDisplayName(userLike: unknown): string {
  const prefs = (userLike as { preferences?: UserPreferences } | null)?.preferences;
  const name = prefs?.companion?.name?.trim();
  return name ? name : 'Companion';
}

export type AgentMemoryKind = 'preference' | 'project' | 'analogy' | 'misconception' | 'goal';

/**
 * One durable, inspectable memory (`agent_memories` collection). Everything
 * the companion remembers is a row the learner can read, edit, pin, or forget
 * in the Memory Inspector — there is no hidden memory anywhere else.
 */
export interface AgentMemory {
  id: string;
  ownerId: string;
  kind: AgentMemoryKind;
  summary: string;
  invariantBroken?: string;
  /** Curriculum topics this memory is about (retrieval boost + DAG edges). */
  relatedTopics: string[];
  /** Causal Misconception DAG edges: memories that feed into this one. */
  causedByIds: string[];
  confidence: number;
  occurrences: number;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

/** The slim memory view embedded in a context packet (no owner/timestamps). */
export interface RelevantMemoryRef {
  id: string;
  kind: AgentMemoryKind;
  summary: string;
  invariantBroken?: string;
}

export interface WeakPrerequisiteRef {
  topicId: string;
  title: string;
  mastery: number;
}

export type WorkspaceSurface = 'ask' | 'build' | 'lesson' | 'arena' | 'space';

export interface WorkspaceContextPacket {
  surface: WorkspaceSurface;
  learner: {
    goal: 'gate-cs' | 'web-dev' | 'ai-ml';
    skillLevel: 'beginner' | 'intermediate' | 'advanced';
    preferredRuntime: 'typescript' | 'python';
    dueFlashcards: number;
    weakPrerequisites: WeakPrerequisiteRef[];
    relevantMemories: RelevantMemoryRef[];
  };
  lesson?: { topicId: string; title: string; sectionIndex: number; selectedPassage?: string };
  arena?: {
    repeatedMistakes: Array<{ topicId: string; title: string; count: number; invariantBroken?: string }>;
  };
  /** Phase 2/3 extensions ride along additively. */
  build?: BuildContextPacket;
  space?: SpaceContextPacket;
}

export type SpaceKind = 'widget_board' | 'live_simulator';
export type SimulatorPreset = 'binary-search' | 'sorting' | 'bfs-graph' | 'loss-curve';
export const SIMULATOR_PRESETS: SimulatorPreset[] = ['binary-search', 'sorting', 'bfs-graph', 'loss-curve'];
export const SPACE_WIDGET_KEYS = ['goal', 'due', 'missions', 'sources', 'builds', 'weak'] as const;
export type SpaceWidgetKey = (typeof SPACE_WIDGET_KEYS)[number];

/** Phase 3 Space Studio context: which space, which kind, which version. */
export interface SpaceContextPacket {
  spaceId: string;
  title: string;
  kind: SpaceKind;
  version: number;
  /** Ordered widget keys for widget boards (absent = defaults). */
  widgets?: SpaceWidgetKey[];
  /** Live-simulator preset in use (live_simulator spaces only). */
  simulatorPreset?: SimulatorPreset;
}

/** Phase 2 Build Studio context (bounded; git diff capped client-side). */
export interface BuildContextPacket {
  projectId: string;
  title: string;
  runtime: 'typescript' | 'python';
  currentMilestoneIndex: number;
  stageLabel: string;
  milestoneTitle: string;
  inspectorMode: 'api_db' | 'metrics' | 'protocol' | 'preview' | 'none';
  chosenAdrs: Array<{ decision: string; choice: string }>;
  checkpoints: Array<{ id: string; label: string; passed: boolean }>;
  vfsManifest: Array<{ path: string; status: 'clean' | 'modified' | 'added'; exports: string[]; lines: number }>;
  activeFile: { path: string; content: string; cursorLine: number; selection?: { startLine: number; endLine: number; text: string } };
  gitDiffSinceLastCommit: string;
  lastRun?: {
    passed: boolean; durationMs: number; stdoutTail: string; stderrTail: string;
    failedTests: Array<{ name: string; error: string }>; consecutiveSameError: number;
  };
}

export type BuildRuntime = 'typescript' | 'python';
export type BuildInspectorMode = 'api_db' | 'metrics' | 'protocol' | 'preview' | 'none';

export interface BuildMilestoneOutline {
  index: number;
  title: string;
  stageLabel: string;
  summary: string;
  concepts: string[];
  invariants: string[];
  moduleId?: string;
  expanded: boolean;
}

export interface BuildMilestoneDetail {
  briefWhy: string;
  briefPitfall: string;
  acceptance: string[];
  files: Array<{ path: string; content: string; editableLines?: Array<[number, number]> }>;
  entryFile: string;
  testCode: string;
  adrOptions?: Array<{ decision: string; options: string[] }>;
  routes?: Array<{ method: string; path: string; body?: string }>;
}

/** Automatic intent routing — replaces every manual mode knob (Coach/Solve/Quiz, L1–L4). */
export type AgentIntent =
  | 'explain'
  | 'debug'
  | 'socratic_hint'
  | 'drill'
  | 'verify_math'
  | 'build_space'
  | 'workspace_action';

export interface IntentRoute {
  intent: AgentIntent;
  needsVerification: boolean;
  hintDepth: 1 | 2 | 3 | 4;
  likelyMisconception?: string;
  /** Code the companion wants executed silently in the browser sandbox. */
  verification?: { language: 'python' | 'javascript' | 'sql'; code: string; checks?: number };
}

/** SSE event: the runtime pauses and asks the browser to run code. */
export interface ClientToolRequest {
  type: 'client_tool_request';
  callId: string;
  tool: 'run_in_browser_sandbox';
  args: { language: 'python' | 'javascript' | 'sql'; code: string };
}

/** POST /api/chat/sessions/:id/tool-result payload (and the Redis relay). */
export interface ClientToolResult {
  callId: string;
  passed: boolean;
  stdout: string;
  stderr?: string;
  durationMs: number;
  checksPassed?: number;
  checksTotal?: number;
}

/** Expandable proof chip rendered above a silently-verified answer. */
export interface VerificationProof extends ClientToolResult {
  language: 'python' | 'javascript' | 'sql';
  code: string;
}

export type CompanionState =
  | 'idle'
  | 'reading'
  | 'coding'
  | 'verifying'
  | 'celebrating'
  | 'nudging'
  | 'needs_approval';

/** One telemetry-driven workbench card from `GET /api/agent/ideas`. */
export interface AgentIdea {
  id: string;
  kind: 'review' | 'repair' | 'read' | 'build' | 'memory' | 'topic';
  title: string;
  detail: string;
  /** Prompt the companion should receive when launched (omitted for pure navigation). */
  prompt?: string;
  topicId?: string;
  page?: string;
  score: number;
}

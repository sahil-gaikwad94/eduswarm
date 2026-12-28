/**
 * Web-side mirrors of `packages/contracts/agentAwareness.ts` (Phase 2/3
 * sections). Web does not import the contracts package at runtime; these
 * shapes must stay field-compatible with the contract.
 */

export type BuildRuntime = 'typescript' | 'python';
export type BuildInspectorMode = 'api_db' | 'metrics' | 'protocol' | 'preview' | 'none';

export interface BuildContextPacket {
  projectId: string;
  title: string;
  runtime: BuildRuntime;
  currentMilestoneIndex: number;
  stageLabel: string;
  milestoneTitle: string;
  inspectorMode: BuildInspectorMode;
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

export type SpaceKind = 'widget_board' | 'live_simulator';
export type SimulatorPreset = 'binary-search' | 'sorting' | 'bfs-graph' | 'loss-curve';
export const SIMULATOR_PRESETS: SimulatorPreset[] = ['binary-search', 'sorting', 'bfs-graph', 'loss-curve'];
export const SPACE_WIDGET_KEYS = ['goal', 'due', 'missions', 'sources', 'builds', 'weak'] as const;
export type SpaceWidgetKey = (typeof SPACE_WIDGET_KEYS)[number];

export interface SpaceContextPacket {
  spaceId: string;
  title: string;
  kind: SpaceKind;
  version: number;
  widgets?: SpaceWidgetKey[];
  simulatorPreset?: SimulatorPreset;
}

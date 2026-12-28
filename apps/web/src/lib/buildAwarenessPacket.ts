/**
 * BuildContextPacket builder (Phase 2): turns live workspace state into the
 * bounded packet the companion receives with every chat turn from a Build
 * workspace. Pure + capped — no file content beyond the active file (4k),
 * no diff beyond 4k, manifest from `buildManifest`.
 */
import type { BuildContextPacket } from './agentAwarenessTypes';
import { buildVfsManifest } from './buildManifest';

export interface BuildPacketProject {
  id: string;
  title: string;
  runtime?: string;
  inspectorMode?: string;
  currentMilestone?: number;
  milestones?: Array<{ index?: number; title?: string; stageLabel?: string; status?: string; expanded?: boolean }>;
  adrs?: unknown;
}

export interface BuildPacketInput {
  project: BuildPacketProject;
  files: Record<string, string>;
  baselineFiles?: Record<string, string>;
  activeFile: string;
  cursorLine?: number;
  selection?: { startLine: number; endLine: number; text: string };
  checkpoints?: Array<{ id: string; label: string; passed: boolean }>;
  gitDiffSinceLastCommit?: string;
  lastRun?: BuildContextPacket['lastRun'];
}

const INSPECTORS = new Set(['api_db', 'metrics', 'protocol', 'preview', 'none']);

function normalizeAdrs(raw: unknown): Array<{ decision: string; choice: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ decision: string; choice: string }> = [];
  for (const entry of raw) {
    if (entry && typeof entry === 'object') {
      const rec = entry as Record<string, unknown>;
      const decision = String(rec.decision ?? '').slice(0, 200);
      const choice = String(rec.choice ?? rec.value ?? '').slice(0, 200);
      if (decision && choice) out.push({ decision, choice });
    }
  }
  return out.slice(0, 12);
}

export function buildBuildContextPacket(input: BuildPacketInput): BuildContextPacket {
  const { project, files } = input;
  const milestones = Array.isArray(project.milestones) ? project.milestones : [];
  const currentIndex = typeof project.currentMilestone === 'number'
    ? project.currentMilestone
    : (milestones[milestones.length - 1]?.index ?? 0);
  const current = milestones.find((m) => m.index === currentIndex) || milestones[currentIndex] || milestones[0];
  const inspectorMode = INSPECTORS.has(String(project.inspectorMode)) ? (project.inspectorMode as BuildContextPacket['inspectorMode']) : 'none';
  return {
    projectId: project.id,
    title: String(project.title || '').slice(0, 200),
    runtime: project.runtime === 'python' ? 'python' : 'typescript',
    currentMilestoneIndex: currentIndex,
    stageLabel: String(current?.stageLabel || '').slice(0, 120),
    milestoneTitle: String(current?.title || '').slice(0, 200),
    inspectorMode,
    chosenAdrs: normalizeAdrs(project.adrs),
    checkpoints: (input.checkpoints || milestones.map((m) => ({
      id: `m${m.index ?? 0}`,
      label: String(m.title || `Milestone ${(m.index ?? 0) + 1}`),
      passed: m.status === 'completed' || m.status === 'done' || m.expanded === true,
    }))).slice(0, 24),
    vfsManifest: buildVfsManifest(files, input.baselineFiles),
    activeFile: {
      path: input.activeFile,
      content: String(files[input.activeFile] || '').slice(0, 4000),
      cursorLine: Math.max(1, Math.floor(input.cursorLine || 1)),
      ...(input.selection ? { selection: input.selection } : {}),
    },
    gitDiffSinceLastCommit: String(input.gitDiffSinceLastCommit || '').slice(0, 4000),
    ...(input.lastRun ? { lastRun: input.lastRun } : {}),
  };
}

/** The `workspace_context` payload SwarmChat forwards to the API. */
export function buildWorkspaceContext(packet: BuildContextPacket): Record<string, unknown> {
  return { surface: 'build', build: packet };
}

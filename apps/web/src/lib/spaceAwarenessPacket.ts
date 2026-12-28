/**
 * SpaceContextPacket builder (Phase 3): the bounded packet the companion
 * receives from a Space Studio (widget board or live simulator).
 */
import type { SpaceContextPacket, SpaceKind, SpaceWidgetKey, SimulatorPreset } from './agentAwarenessTypes';
import { SPACE_WIDGET_KEYS, SIMULATOR_PRESETS } from './agentAwarenessTypes';

export interface SpacePacketSpace {
  id: string;
  title: string;
  kind?: string;
  version?: number;
  studioWidgets?: unknown;
  simulatorPreset?: string;
}

export function normalizeSpaceKind(raw: unknown): SpaceKind {
  return raw === 'live_simulator' ? 'live_simulator' : 'widget_board';
}

export function normalizeWidgetKeys(raw: unknown): SpaceWidgetKey[] {
  if (!Array.isArray(raw)) return [...SPACE_WIDGET_KEYS];
  const out: SpaceWidgetKey[] = [];
  for (const entry of raw) {
    if (typeof entry === 'string' && (SPACE_WIDGET_KEYS as readonly string[]).includes(entry) && !out.includes(entry as SpaceWidgetKey)) {
      out.push(entry as SpaceWidgetKey);
    }
  }
  return out.length ? out : [...SPACE_WIDGET_KEYS];
}

export function normalizeSimulatorPreset(raw: unknown): SimulatorPreset {
  return typeof raw === 'string' && (SIMULATOR_PRESETS as string[]).includes(raw) ? (raw as SimulatorPreset) : 'binary-search';
}

export function buildSpaceContextPacket(space: SpacePacketSpace): SpaceContextPacket {
  const kind = normalizeSpaceKind(space.kind);
  return {
    spaceId: space.id,
    title: String(space.title || '').slice(0, 160),
    kind,
    version: typeof space.version === 'number' && Number.isFinite(space.version) ? Math.max(0, Math.floor(space.version)) : 0,
    ...(kind === 'widget_board' ? { widgets: normalizeWidgetKeys(space.studioWidgets) } : {}),
    ...(kind === 'live_simulator' ? { simulatorPreset: normalizeSimulatorPreset(space.simulatorPreset) } : {}),
  };
}

export function spaceWorkspaceContext(packet: SpaceContextPacket): Record<string, unknown> {
  return { surface: 'space', space: packet };
}

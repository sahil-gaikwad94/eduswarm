/**
 * Space Studio (Phase 3): a Learning Space as either a widget board
 * (goal / due / missions / sources / builds / weak spots, reorderable) or a
 * live simulator (step-through algorithm visualizers). Layout is persisted
 * through the space PATCH (versioned); the companion receives a bounded
 * space packet on every chat turn opened from here.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowDown, ArrowUp, Eye, EyeOff, FlaskConical, LayoutGrid, MessageCircle, Play, StepForward, RotateCcw } from 'lucide-react';
import { useApp } from '../../app/store';
import { apiGet, apiPatch } from '../../lib/api';
import { cx } from '../../lib/format';
import { Button, Card, Empty, useToast } from '../../components/primitives';
import type { SpaceDetail, SpaceKind, SimulatorPreset, SpaceWidgetKey } from '../../lib/missions';
import { SPACE_WIDGET_KEYS } from '../../lib/agentAwarenessTypes';
import {
  buildSpaceContextPacket, spaceWorkspaceContext, normalizeSimulatorPreset, normalizeWidgetKeys,
} from '../../lib/spaceAwarenessPacket';
import { apiPost } from '../../lib/api';
import { WIDGET_CATALOG } from '../../components/widgets/LessonWidget';
import { SIMULATOR_TEMPLATES } from './simulatorTemplates';
import { SpaceSplitCanvas } from './SpaceSplitCanvas';

type AgentSpaceListItem = { id: string; title: string; kind: string; pinned: boolean; version: number };

const WIDGET_LABELS: Record<SpaceWidgetKey, string> = {
  goal: 'Space goal',
  due: 'Due reviews',
  missions: 'Missions in this space',
  sources: 'Linked sources',
  builds: 'Recent builds',
  weak: 'Weak spots',
};

type Props = { spaceId: string; onBack: () => void };

export function SpaceStudio({ spaceId, onBack }: Props) {
  const { spaces, dashboard, navigate, openChat, refreshSpaces } = useApp();
  const { toast } = useToast();
  const [space, setSpace] = useState<SpaceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [missionLines, setMissionLines] = useState<string[]>([]);
  const [buildLines, setBuildLines] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = (await apiGet(`/api/spaces/${encodeURIComponent(spaceId)}`)) as SpaceDetail;
      setSpace(data);
      const [missionsRes, buildsRes] = await Promise.allSettled([
        apiGet('/api/missions?limit=100'),
        apiGet('/api/builds/projects?limit=5'),
      ]);
      if (missionsRes.status === 'fulfilled') {
        const items = ((missionsRes.value as { items?: Array<{ spaceId?: string; outcome?: string; status?: string }> }).items || [])
          .filter((m) => m.spaceId === spaceId);
        setMissionLines(items.slice(0, 5).map((m) => `${m.outcome || 'Mission'} — ${m.status || ''}`));
      }
      if (buildsRes.status === 'fulfilled') {
        const projects = ((buildsRes.value as { projects?: Array<{ title?: string; status?: string }> }).projects || []);
        setBuildLines(projects.slice(0, 5).map((p) => `${p.title || 'Build'} — ${p.status || ''}`));
      }
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Space could not be loaded.' });
    } finally {
      setLoading(false);
    }
  }, [spaceId, toast]);

  useEffect(() => { void load(); }, [load]);

  const kind: SpaceKind = space?.kind === 'live_simulator' ? 'live_simulator' : 'widget_board';
  const visibleWidgets = useMemo(() => normalizeWidgetKeys(space?.studioWidgets), [space?.studioWidgets]);
  const hiddenWidgets = SPACE_WIDGET_KEYS.filter((k) => !visibleWidgets.includes(k));
  const canEdit = space ? space.role === 'owner' || space.role === 'editor' : false;

  const patch = useCallback(async (fields: Record<string, unknown>) => {
    if (!space || saving) return;
    setSaving(true);
    try {
      const updated = (await apiPatch(`/api/spaces/${encodeURIComponent(space.id)}`, { ...fields, expectedVersion: space.version })) as SpaceDetail;
      setSpace(updated);
      void refreshSpaces();
      toast({ text: 'Studio updated' });
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Studio could not be updated — reload and retry.' });
    } finally {
      setSaving(false);
    }
  }, [refreshSpaces, saving, space, toast]);

  const moveWidget = (key: SpaceWidgetKey, dir: -1 | 1) => {
    const next = [...visibleWidgets];
    const at = next.indexOf(key);
    const swap = at + dir;
    if (at < 0 || swap < 0 || swap >= next.length) return;
    [next[at], next[swap]] = [next[swap], next[at]];
    void patch({ studioWidgets: next });
  };

  const askCompanion = useCallback(() => {
    if (!space) return;
    const packet = buildSpaceContextPacket(space);
    openChat({ workspace: spaceWorkspaceContext(packet) });
  }, [openChat, space]);

  const [openAgentSpaceId, setOpenAgentSpaceId] = useState<string | null>(null);
  const [agentSpaces, setAgentSpaces] = useState<AgentSpaceListItem[]>([]);
  const [pickedWidgets, setPickedWidgets] = useState<string[]>(['tcp']);
  const [pickedTemplate, setPickedTemplate] = useState(SIMULATOR_TEMPLATES[0]?.id || 'counter');

  const loadAgentSpaces = useCallback(async () => {
    try {
      const data = (await apiGet('/api/agent/spaces')) as { items?: AgentSpaceListItem[] };
      setAgentSpaces(data.items || []);
    } catch { /* additive */ }
  }, []);

  useEffect(() => { void loadAgentSpaces(); }, [loadAgentSpaces]);

  const createAgentBoard = useCallback(async () => {
    try {
      const created = (await apiPost('/api/agent/spaces', {
        title: space?.title ? `${space.title} board` : 'My widget board',
        kind: 'widget_board',
        widgetBlocks: pickedWidgets.map((kind) => ({ kind })),
      })) as AgentSpaceListItem;
      await loadAgentSpaces();
      setOpenAgentSpaceId(created.id);
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Space could not be created.' });
    }
  }, [loadAgentSpaces, pickedWidgets, space?.title, toast]);

  const createAgentSimulator = useCallback(async () => {
    const template = SIMULATOR_TEMPLATES.find((t) => t.id === pickedTemplate) || SIMULATOR_TEMPLATES[0];
    if (!template) return;
    try {
      const created = (await apiPost('/api/agent/spaces', {
        title: template.title,
        kind: 'live_simulator',
        simulatorCode: template.code,
      })) as AgentSpaceListItem;
      await loadAgentSpaces();
      setOpenAgentSpaceId(created.id);
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Simulator could not be created.' });
    }
  }, [loadAgentSpaces, pickedTemplate, toast]);

  if (openAgentSpaceId) {
    return <SpaceSplitCanvas spaceId={openAgentSpaceId} onBack={() => { setOpenAgentSpaceId(null); void loadAgentSpaces(); }} />;
  }
  if (loading) return <p className="muted">Loading studio…</p>;
  if (!space) {
    return (
      <div className="space-studio">
        <Empty title="Space not found" text="It may have been deleted, or you may no longer be a member." action={<Button variant="secondary" onClick={onBack}>All missions</Button>} />
      </div>
    );
  }

  const weak = [
    ...((dashboard?.misconceptions || []) as Array<Record<string, any>>).slice(0, 2).map((m) => String(m.title || m.concept || 'Focus area')),
    ...((dashboard?.weakPrerequisites || []) as Array<Record<string, any>>).slice(0, 2).map((w) => String(w.title || w.topicId || '')),
  ].filter(Boolean);

  const widgetBody = (key: SpaceWidgetKey) => {
    switch (key) {
      case 'goal':
        return (
          <>
            <p>{space.goal}</p>
            <p className="muted">{space.domains.join(' · ')}</p>
            <p className="muted">{space.level} · {space.weeklyMinutes} min/week · v{space.version}</p>
          </>
        );
      case 'due':
        return <p><b>{dashboard?.dueReviews || 0}</b> reviews due · <b>{dashboard?.mistakes || 0}</b> mistakes queued. <button type="button" className="link" onClick={() => navigate('practice')}>Practice now</button></p>;
      case 'missions':
        return missionLines.length ? <ul>{missionLines.map((line, i) => <li key={i}>{line}</li>)}</ul> : <p className="muted">No missions in this space yet — plan one from Quests.</p>;
      case 'sources':
        return <p>{space.sourceIds.length} source(s) linked. <button type="button" className="link" onClick={() => navigate('sources')}>Open the Source Library</button></p>;
      case 'builds':
        return buildLines.length ? <ul>{buildLines.map((line, i) => <li key={i}>{line}</li>)}</ul> : <p className="muted">No builds yet — create one in Craft → Build.</p>;
      case 'weak':
        return weak.length ? <ul>{weak.map((w, i) => <li key={i}>{w}</li>)}</ul> : <p className="muted">No weak spots flagged — keep practicing to surface them.</p>;
      default: return null;
    }
  };

  return (
    <div className="space-studio">
      <header className="space-studio-top">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack} aria-label="Back to missions">
          <ArrowLeft size={15} /> Quests
        </button>
        <div className="space-studio-title">
          <h2>{space.title}</h2>
          <span className="muted">{kind === 'live_simulator' ? 'Live simulator' : 'Widget board'} · {space.role} · v{space.version}</span>
        </div>
        <Button variant="secondary" icon={<MessageCircle size={15} />} onClick={askCompanion}>Ask companion</Button>
      </header>

      <div className="space-studio-kind" role="tablist" aria-label="Studio kind">
        <button type="button" role="tab" aria-selected={kind === 'widget_board'} className={cx('space-studio-kind-tab', kind === 'widget_board' && 'active')} disabled={!canEdit || saving} onClick={() => void patch({ kind: 'widget_board' })}>
          <LayoutGrid size={15} /> Widget board
        </button>
        <button type="button" role="tab" aria-selected={kind === 'live_simulator'} className={cx('space-studio-kind-tab', kind === 'live_simulator' && 'active')} disabled={!canEdit || saving} onClick={() => void patch({ kind: 'live_simulator', simulatorPreset: normalizeSimulatorPreset(space.simulatorPreset) })}>
          <FlaskConical size={15} /> Live simulator
        </button>
      </div>

      <section className="agent-spaces-panel" aria-label="Interactive Spaces">
        <h3>Interactive Spaces</h3>
        {agentSpaces.length ? (
          <ul className="agent-spaces-list">
            {agentSpaces.map((item) => (
              <li key={item.id}>
                <button type="button" className="agent-space-row" onClick={() => setOpenAgentSpaceId(item.id)}>
                  <span>{item.title}</span>
                  <span className="muted">{item.kind === 'live_simulator' ? 'Live simulator' : 'Widget board'} · v{item.version}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No interactive Spaces yet — compose a board from the 90+ native labs, or start a simulator.</p>
        )}
        <div className="agent-spaces-create">
          <div>
            <b>Widget board</b>
            <div className="agent-widget-picker" role="group" aria-label="Lab widgets">
              {WIDGET_CATALOG.slice(0, 24).map((entry) => (
                <label key={entry.kind} className="agent-widget-chip">
                  <input
                    type="checkbox"
                    checked={pickedWidgets.includes(entry.kind)}
                    onChange={(e) => setPickedWidgets((prev) => (e.target.checked ? [...prev, entry.kind] : prev.filter((k) => k !== entry.kind)))}
                  /> {entry.label}
                </label>
              ))}
            </div>
            <Button variant="secondary" size="sm" disabled={!pickedWidgets.length} onClick={() => void createAgentBoard()}>Create board ({pickedWidgets.length})</Button>
          </div>
          <div>
            <b>Live simulator</b>
            <label className="field">
              <span className="field-label">Template</span>
              <select className="oc-input" value={pickedTemplate} onChange={(e) => setPickedTemplate(e.target.value)} aria-label="Simulator template">
                {SIMULATOR_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
            </label>
            <Button variant="secondary" size="sm" onClick={() => void createAgentSimulator()}>Create simulator</Button>
          </div>
        </div>
      </section>

      {kind === 'widget_board' ? (
        <>
          <div className="space-studio-grid">
            {visibleWidgets.map((key) => (
              <Card key={key} className="space-studio-widget">
                <header>
                  <b>{WIDGET_LABELS[key]}</b>
                  {canEdit ? (
                    <span className="space-studio-widget-actions">
                      <button type="button" className="icon-btn" aria-label={`Move ${WIDGET_LABELS[key]} up`} disabled={saving} onClick={() => moveWidget(key, -1)}><ArrowUp size={14} /></button>
                      <button type="button" className="icon-btn" aria-label={`Move ${WIDGET_LABELS[key]} down`} disabled={saving} onClick={() => moveWidget(key, 1)}><ArrowDown size={14} /></button>
                      <button type="button" className="icon-btn" aria-label={`Hide ${WIDGET_LABELS[key]}`} disabled={saving} onClick={() => void patch({ studioWidgets: visibleWidgets.filter((w) => w !== key) })}><EyeOff size={14} /></button>
                    </span>
                  ) : null}
                </header>
                {widgetBody(key)}
              </Card>
            ))}
          </div>
          {canEdit && hiddenWidgets.length ? (
            <p className="muted">
              Hidden: {hiddenWidgets.map((key) => (
                <button key={key} type="button" className="link" disabled={saving} onClick={() => void patch({ studioWidgets: [...visibleWidgets, key] })}>
                  <Eye size={13} /> {WIDGET_LABELS[key]}
                </button>
              ))}
            </p>
          ) : null}
        </>
      ) : (
        <LiveSimulator
          preset={normalizeSimulatorPreset(space.simulatorPreset)}
          canEdit={canEdit}
          saving={saving}
          onPreset={(preset) => void patch({ simulatorPreset: preset })}
        />
      )}
    </div>
  );
}

/* ---------------------------------------------------------- simulators */

function useStepper(length: number) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { setStep(0); setPlaying(false); }, [length]);
  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      setStep((value) => {
        if (value >= length) { setPlaying(false); return value; }
        return value + 1;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [length, playing]);
  const reset = () => { setStep(0); setPlaying(false); };
  return { step, setStep, playing, setPlaying, reset, done: step >= length };
}

function SimulatorControls({ onStep, onPlay, onReset, playing, done }: { onStep: () => void; onPlay: () => void; onReset: () => void; playing: boolean; done: boolean }) {
  return (
    <div className="sim-controls">
      <Button variant="secondary" size="sm" icon={<StepForward size={14} />} onClick={onStep} disabled={done}>Step</Button>
      <Button variant="primary" size="sm" icon={<Play size={14} />} onClick={onPlay} disabled={done || playing}>{playing ? 'Playing…' : 'Play'}</Button>
      <Button variant="ghost" size="sm" icon={<RotateCcw size={14} />} onClick={onReset}>Reset</Button>
    </div>
  );
}

function BinarySearchSim() {
  const arr = [3, 7, 11, 18, 25, 34, 42, 51, 63, 78];
  const [target, setTarget] = useState(34);
  const frames = useMemo(() => {
    const out: Array<{ lo: number; hi: number; mid: number; note: string }> = [];
    let lo = 0; let hi = arr.length - 1;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      out.push({ lo, hi, mid, note: `mid=${arr[mid]} vs target ${target}` });
      if (arr[mid] === target) break;
      if (arr[mid] < target) lo = mid + 1; else hi = mid - 1;
    }
    return out;
  }, [target]);
  const sim = useStepper(frames.length);
  const frame = frames[Math.min(sim.step, frames.length - 1)] || frames[0];
  return (
    <div className="sim-body">
      <p className="muted">Predict: is 34 left or right of the first mid? The invariant: the target is always inside [lo, hi].</p>
      <label className="field"><span className="field-label">Target: {target}</span><input type="range" min={3} max={78} step={1} value={target} onChange={(e) => setTarget(Number(e.target.value))} aria-label="Target value" /></label>
      <div className="sim-array" role="img" aria-label={`Binary search step ${Math.min(sim.step + 1, frames.length)} of ${frames.length}: ${frame?.note || ''}`}>
        {arr.map((value, i) => (
          <span key={i} className={cx('sim-cell', frame && i === frame.mid && 'is-mid', frame && i >= frame.lo && i <= frame.hi && i !== frame.mid && 'is-range')}>{value}</span>
        ))}
      </div>
      <p role="status">{frame?.note} · step {Math.min(sim.step + 1, frames.length)}/{frames.length}</p>
      <SimulatorControls onStep={() => sim.setStep((v) => Math.min(v + 1, frames.length))} onPlay={() => sim.setPlaying(true)} onReset={sim.reset} playing={sim.playing} done={sim.done} />
    </div>
  );
}

function SortingSim() {
  const initial = [42, 11, 63, 7, 25, 51, 18, 34];
  const frames = useMemo(() => {
    const out: Array<{ arr: number[]; compare: [number, number] | null; note: string }> = [{ arr: [...initial], compare: null, note: 'Start: bubble the largest element right each pass.' }];
    const arr = [...initial];
    for (let end = arr.length - 1; end > 0; end -= 1) {
      for (let i = 0; i < end; i += 1) {
        out.push({ arr: [...arr], compare: [i, i + 1], note: `Compare ${arr[i]} and ${arr[i + 1]}` });
        if (arr[i] > arr[i + 1]) { [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]]; out.push({ arr: [...arr], compare: [i, i + 1], note: `Swap → ${arr.join(', ')}` }); }
      }
    }
    out.push({ arr: [...arr], compare: null, note: `Sorted: ${arr.join(', ')}` });
    return out;
  }, []);
  const sim = useStepper(frames.length - 1);
  const frame = frames[Math.min(sim.step, frames.length - 1)];
  const max = Math.max(...initial);
  return (
    <div className="sim-body">
      <p className="muted">Predict before each swap: which pair is out of order? Invariant: after each pass, the largest unsorted element sits at the end.</p>
      <div className="sim-bars" role="img" aria-label={frame.note}>
        {frame.arr.map((value, i) => (
          <span key={i} className={cx('sim-bar', frame.compare?.includes(i) && 'is-compare')} style={{ height: `${Math.max(12, Math.round((value / max) * 120))}px` }}><i>{value}</i></span>
        ))}
      </div>
      <p role="status">{frame.note} · step {sim.step + 1}/{frames.length}</p>
      <SimulatorControls onStep={() => sim.setStep((v) => Math.min(v + 1, frames.length - 1))} onPlay={() => sim.setPlaying(true)} onReset={sim.reset} playing={sim.playing} done={sim.done} />
    </div>
  );
}

const BFS_EDGES: Record<string, string[]> = {
  A: ['B', 'C'], B: ['A', 'D', 'E'], C: ['A', 'F'], D: ['B', 'G'], E: ['B'], F: ['C', 'G'], G: ['D', 'F'],
};
const BFS_POS: Record<string, [number, number]> = {
  A: [8, 50], B: [30, 22], C: [30, 78], D: [55, 12], E: [55, 45], F: [55, 82], G: [82, 50],
};

function BfsSim() {
  const frames = useMemo(() => {
    const out: Array<{ queue: string[]; visited: string[]; current: string | null; note: string }> = [];
    const visited = new Set<string>(['A']);
    const queue = ['A'];
    out.push({ queue: [...queue], visited: [...visited], current: null, note: 'Start at A. Queue holds the frontier; visited prevents re-queueing.' });
    while (queue.length) {
      const current = queue.shift()!;
      for (const next of BFS_EDGES[current]) {
        if (!visited.has(next)) { visited.add(next); queue.push(next); }
      }
      out.push({ queue: [...queue], visited: [...visited], current, note: `Expand ${current} → queue [${queue.join(', ')}]` });
    }
    out.push({ queue: [], visited: [...visited], current: null, note: `Done. Order: ${[...visited].join(' → ')}` });
    return out;
  }, []);
  const sim = useStepper(frames.length - 1);
  const frame = frames[Math.min(sim.step, frames.length - 1)];
  return (
    <div className="sim-body">
      <p className="muted">Predict which node leaves the queue next. Invariant: nodes enter `visited` when enqueued — never twice.</p>
      <svg viewBox="0 0 100 100" className="sim-graph" role="img" aria-label={frame.note}>
        {Object.entries(BFS_EDGES).flatMap(([from, tos]) => tos.map((to) => (
          <line key={`${from}-${to}`} x1={BFS_POS[from][0]} y1={BFS_POS[from][1]} x2={BFS_POS[to][0]} y2={BFS_POS[to][1]} className="sim-edge" />
        )))}
        {Object.entries(BFS_POS).map(([node, [x, y]]) => (
          <g key={node}>
            <circle cx={x} cy={y} r={6.5} className={cx('sim-node', frame.visited.includes(node) && 'is-visited', frame.current === node && 'is-current')} />
            <text x={x} y={y + 1.6} textAnchor="middle" className="sim-node-label">{node}</text>
          </g>
        ))}
      </svg>
      <p role="status">{frame.note} · queue [{frame.queue.join(', ')}]</p>
      <SimulatorControls onStep={() => sim.setStep((v) => Math.min(v + 1, frames.length - 1))} onPlay={() => sim.setPlaying(true)} onReset={sim.reset} playing={sim.playing} done={sim.done} />
    </div>
  );
}

function LossCurveSim() {
  const [rate, setRate] = useState(0.35);
  const points = useMemo(() => {
    const out: number[] = [];
    let loss = 2.4;
    for (let i = 0; i < 40; i += 1) { out.push(loss); loss *= (1 - rate * 0.55); if (loss < 0.02) loss = 0.02; }
    return out;
  }, [rate]);
  const sim = useStepper(points.length - 1);
  const shown = points.slice(0, Math.min(sim.step + 1, points.length));
  const maxLoss = 2.6;
  const path = shown.map((v, i) => `${(i / (points.length - 1)) * 100},${100 - (v / maxLoss) * 92}`).join(' ');
  return (
    <div className="sim-body">
      <p className="muted">Predict: what happens when the learning rate is too high? Loss falls fastest with a well-chosen rate — too high oscillates, too low crawls.</p>
      <label className="field"><span className="field-label">Learning rate: {rate.toFixed(2)}</span><input type="range" min={0.05} max={0.9} step={0.05} value={rate} onChange={(e) => { setRate(Number(e.target.value)); }} aria-label="Learning rate" /></label>
      <svg viewBox="0 0 100 100" className="sim-chart" role="img" aria-label={`Training loss after ${shown.length} epochs: ${shown[shown.length - 1]?.toFixed(2)}`}>
        <polyline points={path} className="sim-line" fill="none" />
      </svg>
      <p role="status">Epoch {shown.length} · loss {shown[shown.length - 1]?.toFixed(3)}</p>
      <SimulatorControls onStep={() => sim.setStep((v) => Math.min(v + 1, points.length - 1))} onPlay={() => sim.setPlaying(true)} onReset={sim.reset} playing={sim.playing} done={sim.done} />
    </div>
  );
}

function LiveSimulator({ preset, canEdit, saving, onPreset }: { preset: SimulatorPreset; canEdit: boolean; saving: boolean; onPreset: (preset: SimulatorPreset) => void }) {
  return (
    <Card className="space-studio-simulator">
      <header>
        <b><FlaskConical size={15} aria-hidden /> Live simulator</b>
        <label className="field sim-preset">
          <span className="field-label">Preset</span>
          <select className="oc-input" value={preset} disabled={!canEdit || saving} onChange={(e) => onPreset(e.target.value as SimulatorPreset)} aria-label="Simulator preset">
            <option value="binary-search">Binary search</option>
            <option value="sorting">Bubble sort</option>
            <option value="bfs-graph">BFS graph walk</option>
            <option value="loss-curve">Training loss curve</option>
          </select>
        </label>
      </header>
      {preset === 'binary-search' ? <BinarySearchSim /> : preset === 'sorting' ? <SortingSim /> : preset === 'bfs-graph' ? <BfsSim /> : <LossCurveSim />}
    </Card>
  );
}

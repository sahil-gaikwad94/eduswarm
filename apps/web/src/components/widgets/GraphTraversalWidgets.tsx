import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type Algo = 'bfs' | 'dfs';
type Preset = 'small' | 'cycle';

const LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];
const POS = [
  { x: 54, y: 108 }, { x: 138, y: 44 }, { x: 138, y: 168 },
  { x: 228, y: 48 }, { x: 228, y: 160 }, { x: 308, y: 104 },
];
const GRAPHS: Record<Preset, { edges: Array<[number, number]>; start: number }> = {
  small: {
    edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [4, 5]],
    start: 0,
  },
  cycle: {
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 4]],
    start: 0,
  },
};

type Frame = {
  visited: number[];
  frontier: number[];
  current: number | null;
  order: number[];
  dist: number[];
  note: string;
};

function adjacency(preset: Preset): number[][] {
  const adj: number[][] = LABELS.map(() => []);
  for (const [a, b] of GRAPHS[preset].edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj.map((row) => row.slice().sort((x, y) => x - y));
}

function buildFrames(preset: Preset, algo: Algo): Frame[] {
  const adj = adjacency(preset);
  const start = GRAPHS[preset].start;
  const seen = new Set<number>();
  const order: number[] = [];
  const dist = LABELS.map(() => -1);
  const frames: Frame[] = [];
  if (algo === 'bfs') {
    const queue = [start];
    seen.add(start);
    dist[start] = 0;
    frames.push({ visited: [...seen], frontier: [...queue], current: null, order: [], dist: [...dist], note: `Start at ${LABELS[start]}. Put it in the queue and mark it discovered.` });
    while (queue.length) {
      const u = queue.shift()!;
      order.push(u);
      frames.push({ visited: [...seen], frontier: [...queue], current: u, order: [...order], dist: [...dist], note: `Dequeue ${LABELS[u]} and visit it. Its neighbours are scanned now.` });
      const added: string[] = [];
      for (const v of adj[u]) {
        if (!seen.has(v)) {
          seen.add(v);
          dist[v] = dist[u] + 1;
          queue.push(v);
          added.push(`${LABELS[v]} (distance ${dist[v]})`);
        }
      }
      frames.push({
        visited: [...seen], frontier: [...queue], current: u, order: [...order], dist: [...dist],
        note: added.length
          ? `Discover ${added.join(', ')} and append them to the queue. Marking on enqueue fixes each distance once.`
          : `All neighbours of ${LABELS[u]} were already discovered, so the queue is unchanged.`,
      });
    }
    frames.push({ visited: [...seen], frontier: [], current: null, order: [...order], dist: [...dist], note: 'The queue is empty. Every reachable vertex has been visited in non-decreasing distance order.' });
  } else {
    const stack = [start];
    frames.push({ visited: [], frontier: [...stack], current: null, order: [], dist: [...dist], note: `Push ${LABELS[start]} on the stack.` });
    while (stack.length) {
      const u = stack.pop()!;
      if (seen.has(u)) {
        frames.push({ visited: [...seen], frontier: [...stack], current: null, order: [...order], dist: [...dist], note: `${LABELS[u]} was already visited, so this stack copy is skipped.` });
        continue;
      }
      seen.add(u);
      order.push(u);
      frames.push({ visited: [...seen], frontier: [...stack], current: u, order: [...order], dist: [...dist], note: `Pop and visit ${LABELS[u]}. Dive deeper from this vertex before returning.` });
      const next = adj[u].filter((v) => !seen.has(v)).reverse();
      for (const v of next) stack.push(v);
      if (next.length) {
        frames.push({
          visited: [...seen], frontier: [...stack], current: u, order: [...order], dist: [...dist],
          note: `Push unvisited neighbours in reverse order so ${LABELS[next[next.length - 1]]} is explored first.`,
        });
      }
    }
    frames.push({ visited: [...seen], frontier: [], current: null, order: [...order], dist: [...dist], note: 'The stack is empty. Every reachable vertex has been visited depth-first.' });
  }
  return frames;
}

/* ================================================================ widget */

export function TraversalLab({ spec }: { spec: WidgetSpec }) {
  const initialPreset: Preset = spec.preset === 'cycle' ? 'cycle' : 'small';
  const initialAlgo: Algo = spec.algo === 'dfs' ? 'dfs' : 'bfs';
  const [preset, setPreset] = useState<Preset>(initialPreset);
  const [algo, setAlgo] = useState<Algo>(initialAlgo);
  const [step, setStep] = useState(0);
  const frames = useMemo(() => buildFrames(preset, algo), [preset, algo]);
  const frame = frames[Math.min(step, frames.length - 1)];
  const visited = new Set(frame.visited);
  const frontier = new Set(frame.frontier);
  const last = step >= frames.length - 1;
  const edges = GRAPHS[preset].edges;

  const reset = () => setStep(0);
  const choosePreset = (value: Preset) => { setPreset(value); setStep(0); };
  const chooseAlgo = (value: Algo) => { setAlgo(value); setStep(0); };

  return (
    <WidgetShell
      tag="BFS / DFS"
      title="Walk the graph one decision at a time"
      subtitle="BFS keeps a queue so nearest vertices come first. DFS keeps a stack so one branch runs to its end. Step through both on the same graph and watch the frontier."
      onReset={reset}
    >
      <div className="lw-action-row">
        <Seg label="Graph" value={preset} options={[{ value: 'small', label: 'Two branches' }, { value: 'cycle', label: 'Cycle + chord' }]} onChange={choosePreset} />
        <Seg label="Traversal" value={algo} options={[{ value: 'bfs', label: 'BFS (queue)' }, { value: 'dfs', label: 'DFS (stack)' }]} onChange={chooseAlgo} />
      </div>

      <div className="lw-lab-panels">
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Graph</b><span className="lw-mono-hint">start = A</span></div>
          <svg className="lw-traverse-svg" viewBox="0 0 360 220" role="img" aria-label={`Graph traversal illustration. Visited: ${frame.order.map((i) => LABELS[i]).join(', ') || 'none'}.`}>
            {edges.map(([a, b], i) => (
              <line key={i} x1={POS[a].x} y1={POS[a].y} x2={POS[b].x} y2={POS[b].y} className={cx('lw-tr-edge', visited.has(a) && visited.has(b) && 'seen')} />
            ))}
            {LABELS.map((label, i) => (
              <g key={label}>
                <circle cx={POS[i].x} cy={POS[i].y} r={20} className={cx('lw-tr-node', visited.has(i) && 'visited', frontier.has(i) && 'frontier', frame.current === i && 'current')} />
                <text x={POS[i].x} y={POS[i].y + 4} textAnchor="middle" className="lw-tr-label">{label}</text>
                {frame.dist[i] >= 0 && <text x={POS[i].x + 20} y={POS[i].y - 14} textAnchor="middle" className="lw-tr-badge">{frame.dist[i]}</text>}
              </g>
            ))}
          </svg>
          <div className="lw-legend">
            <span><i className="lw-key visited" />visited</span>
            <span><i className="lw-key frontier" />in {algo === 'bfs' ? 'queue' : 'stack'}</span>
            <span><i className="lw-key current" />current</span>
            <span><i className="lw-key badge" />BFS distance</span>
          </div>
        </div>

        <div className="lw-panel">
          <div className="lw-panel-head"><b>{algo === 'bfs' ? 'Queue (front → back)' : 'Stack (bottom → top)'}</b><span className="lw-mono-hint">step {step + 1}/{frames.length}</span></div>
          <div className="lw-array">
            {frame.frontier.length === 0
              ? <span className="lw-lab-empty">empty</span>
              : frame.frontier.map((v, i) => <span key={`${v}-${i}`} className="lw-cell">{LABELS[v]}</span>)}
          </div>
          <div className="lw-panel-head lw-panel-head-gap"><b>Visit order</b><span className="lw-mono-hint">{frame.order.length} vertices</span></div>
          <div className="lw-array">
            {frame.order.length === 0
              ? <span className="lw-lab-empty">none yet</span>
              : frame.order.map((v, i) => <span key={`${v}-${i}`} className="lw-cell hit">{LABELS[v]}</span>)}
          </div>
          {algo === 'bfs' && (
            <>
              <div className="lw-panel-head lw-panel-head-gap"><b>Distance from A</b><span className="lw-mono-hint">edges</span></div>
              <div className="lw-array">
                {LABELS.map((label, i) => <span key={label} className={cx('lw-cell', frame.dist[i] < 0 && 'muted')}>{label}:{frame.dist[i] < 0 ? '–' : frame.dist[i]}</span>)}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))} disabled={last}>Next step</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(frames.length - 1)} disabled={last}>Finish</button>
      </div>

      <StatusLine tone={last ? 'good' : 'info'}>{frame.note}</StatusLine>

      <p className="lw-note">
        BFS answers “fewest edges from the start” because it finishes every distance layer before the next. DFS answers “what is reachable on this branch” and builds the recursion tree used for cycle detection, topological order and components. Both visit each vertex once and scan each edge once: O(V + E) with adjacency lists.
      </p>
    </WidgetShell>
  );
}

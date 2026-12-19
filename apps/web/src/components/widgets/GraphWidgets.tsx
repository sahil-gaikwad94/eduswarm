import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, Minus, Play, Plus, RotateCcw, Search } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, Seg, StatusLine, WidgetShell, comb } from './shared';

/* ================================================================== shared helpers */

const LETTERS = 'ABCDEFGH'.split('');

type Point = { id: string; x: number; y: number };

function edgeKey(a: string, b: string): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

function parseEdge(key: string): [string, string] {
  const [a, b] = key.split('-');
  return [a, b];
}

function neighborsOf(n: number, edges: string[]): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  LETTERS.slice(0, n).forEach((id) => { map[id] = []; });
  edges.forEach((key) => {
    const [a, b] = parseEdge(key);
    map[a]?.push(b);
    map[b]?.push(a);
  });
  Object.keys(map).forEach((id) => map[id].sort());
  return map;
}

/* ================================================================== graph playground */

type GraphPreset = {
  id: string;
  label: string;
  n: number;
  layout: 'circle' | 'wheel' | 'bipartite';
  edges: string[];
  note: string;
};

const GRAPH_PRESETS: GraphPreset[] = [
  {
    id: 'c5', label: 'C₅ · 5-cycle', n: 5, layout: 'circle',
    edges: ['A-B', 'B-C', 'C-D', 'D-E', 'A-E'],
    note: 'Every vertex has degree 2 — an odd cycle: not bipartite, yet it has an Euler circuit and a Hamiltonian cycle (itself).',
  },
  {
    id: 'wheel', label: 'Wheel W₅', n: 6, layout: 'wheel',
    edges: ['A-B', 'B-C', 'C-D', 'D-E', 'A-E', 'A-F', 'B-F', 'C-F', 'D-F', 'E-F'],
    note: 'A 5-cycle rim plus a hub F joined to every rim vertex. Five rim vertices and the hub all have odd degree, so no Euler trail exists.',
  },
  {
    id: 'k4', label: 'K₄', n: 4, layout: 'circle',
    edges: ['A-B', 'A-C', 'A-D', 'B-C', 'B-D', 'C-D'],
    note: 'Complete graph on 4 vertices: degree 3 is odd for every vertex, so no Euler trail; it is Hamiltonian and not bipartite.',
  },
  {
    id: 'k33', label: 'K₃,₃', n: 6, layout: 'bipartite',
    edges: ['A-D', 'A-E', 'A-F', 'B-D', 'B-E', 'B-F', 'C-D', 'C-E', 'C-F'],
    note: 'Every vertex has degree 3, so six odd degrees rule out an Euler trail. It is bipartite with equal parts 3 and 3, so it is Hamiltonian: A–D–B–E–C–F–A alternates sides and visits all six vertices.',
  },
  {
    id: 'prism', label: 'Triangular prism', n: 6, layout: 'circle',
    edges: ['A-B', 'B-C', 'A-C', 'D-E', 'E-F', 'D-F', 'A-D', 'B-E', 'C-F'],
    note: 'Two triangles joined by a matching. Every degree is 3, so no Euler trail; trace 1-2-3-6-5-4-1 around the side rectangles for a Hamiltonian cycle.',
  },
  {
    id: 'path', label: 'Path P₆', n: 6, layout: 'circle',
    edges: ['A-B', 'B-C', 'C-D', 'D-E', 'E-F'],
    note: 'A tree: 5 edges, exactly two odd-degree endpoints A and F, so an Euler trail exists (the path itself) and it is Hamiltonian as a path, though not as a cycle.',
  },
];

function positionsFor(preset: Pick<GraphPreset, 'n' | 'layout'>): Point[] {
  const ids = LETTERS.slice(0, preset.n);
  if (preset.layout === 'bipartite') {
    const yList = [62, 150, 238];
    return ids.map((id, index) => (
      index < 3
        ? { id, x: 58, y: yList[index] ?? 150 }
        : { id, x: 242, y: yList[index - 3] ?? 150 }
    ));
  }
  if (preset.layout === 'wheel') {
    const rim = ids.slice(0, 5);
    const points: Point[] = rim.map((id, index) => {
      const angle = (-90 + index * 72) * (Math.PI / 180);
      return { id, x: 150 + Math.cos(angle) * 104, y: 150 + Math.sin(angle) * 104 };
    });
    if (ids[5]) points.push({ id: ids[5], x: 150, y: 150 });
    return points;
  }
  return ids.map((id, index) => {
    const angle = (-90 + (index * 360) / preset.n) * (Math.PI / 180);
    const radius = preset.n <= 4 ? 92 : 104;
    return { id, x: 150 + Math.cos(angle) * radius, y: 150 + Math.sin(angle) * radius };
  });
}

type Traversal = { order: string[]; parent: Record<string, string | null> };

function bfsTraverse(start: string, neighbors: Record<string, string[]>): Traversal {
  const order: string[] = [];
  const parent: Record<string, string | null> = { [start]: null };
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const current = queue.shift()!;
    order.push(current);
    for (const next of neighbors[current] ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      parent[next] = current;
      queue.push(next);
    }
  }
  return { order, parent };
}

function dfsTraverse(start: string, neighbors: Record<string, string[]>): Traversal {
  const order: string[] = [];
  const parent: Record<string, string | null> = { [start]: null };
  const seen = new Set<string>();
  const walk = (current: string) => {
    if (seen.has(current)) return;
    seen.add(current);
    order.push(current);
    for (const next of neighbors[current] ?? []) {
      if (seen.has(next)) continue;
      parent[next] = current;
      walk(next);
    }
  };
  walk(start);
  return { order, parent };
}

function graphAnalysis(n: number, edges: string[], neighbors: Record<string, string[]>) {
  const ids = LETTERS.slice(0, n);
  const degree = Object.fromEntries(ids.map((id) => [id, neighbors[id]?.length ?? 0]));
  const seen = new Set<string>();
  let components = 0;
  for (const id of ids) {
    if (seen.has(id)) continue;
    components += 1;
    const stack = [id];
    seen.add(id);
    while (stack.length) {
      const current = stack.pop()!;
      for (const next of neighbors[current] ?? []) {
        if (!seen.has(next)) { seen.add(next); stack.push(next); }
      }
    }
  }
  const color: Record<string, number> = {};
  let bipartite = true;
  for (const id of ids) {
    if (color[id] !== undefined) continue;
    color[id] = 0;
    const stack = [id];
    while (stack.length) {
      const current = stack.pop()!;
      for (const next of neighbors[current] ?? []) {
        if (color[next] === undefined) {
          color[next] = 1 - color[current];
          stack.push(next);
        } else if (color[next] === color[current]) {
          bipartite = false;
        }
      }
    }
  }
  const active = ids.filter((id) => (degree[id] ?? 0) > 0);
  let connectedNonIsolated = active.length > 0;
  if (active.length > 1) {
    const reached = new Set<string>([active[0]]);
    const stack = [active[0]];
    while (stack.length) {
      const current = stack.pop()!;
      for (const next of neighbors[current] ?? []) {
        if (!reached.has(next)) { reached.add(next); stack.push(next); }
      }
    }
    connectedNonIsolated = active.every((id) => reached.has(id));
  }
  const oddCount = ids.filter((id) => (degree[id] ?? 0) % 2 === 1).length;
  const tree = edges.length === n - 1 && components === 1;
  const eulerCircuit = edges.length > 0 && connectedNonIsolated && oddCount === 0;
  const eulerTrail = edges.length > 0 && connectedNonIsolated && (oddCount === 0 || oddCount === 2);

  let hamCycle = false;
  if (n >= 3) {
    const visited = new Set<string>(['A']);
    const walk = (current: string): boolean => {
      if (visited.size === n) return Boolean(neighbors[current]?.includes('A'));
      for (const next of neighbors[current] ?? []) {
        if (visited.has(next)) continue;
        visited.add(next);
        if (walk(next)) return true;
        visited.delete(next);
      }
      return false;
    };
    hamCycle = walk('A');
  }

  return { degree, components, bipartite, tree, eulerCircuit, eulerTrail, oddCount, connectedNonIsolated, hamCycle, active };
}

const GRAPH_VIEW = 300;

export function GraphLab({ spec }: { spec: WidgetSpec }) {
  const initialPreset = GRAPH_PRESETS.find((p) => p.id === spec.preset) ?? GRAPH_PRESETS[0];
  const [presetId, setPresetId] = useState<string>(initialPreset.id);
  const [n, setN] = useState(initialPreset.n);
  const [layout, setLayout] = useState<GraphPreset['layout']>(initialPreset.layout);
  const [edges, setEdges] = useState<string[]>(initialPreset.edges);
  const [mode, setMode] = useState<'edit' | 'bfs' | 'dfs'>('edit');
  const [selectedVertex, setSelectedVertex] = useState<string | null>(null);
  const [start, setStart] = useState('A');
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [message, setMessage] = useState('Click a vertex, then another, to toggle the edge between them. Try toggling an edge off and watch the properties change.');

  const neighbors = useMemo(() => neighborsOf(n, edges), [n, edges]);
  const analysis = useMemo(() => graphAnalysis(n, edges, neighbors), [n, edges, neighbors]);
  const points = useMemo(() => positionsFor({ n, layout }), [n, layout]);
  const traversal = useMemo(
    () => (mode === 'edit' ? null : mode === 'bfs' ? bfsTraverse(start, neighbors) : dfsTraverse(start, neighbors)),
    [mode, start, neighbors],
  );
  const visited = traversal ? traversal.order.slice(0, cursor) : [];
  const visitedSet = useMemo(() => new Set(visited), [visited]);
  const currentVertex = cursor > 0 && traversal ? traversal.order[cursor - 1] : null;

  useEffect(() => {
    if (!playing || !traversal) return undefined;
    if (cursor >= traversal.order.length) {
      setPlaying(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setCursor((value) => value + 1), 520);
    return () => window.clearTimeout(timer);
  }, [playing, cursor, traversal]);

  const applyPreset = (preset: GraphPreset) => {
    setPresetId(preset.id);
    setN(preset.n);
    setLayout(preset.layout);
    setEdges(preset.edges);
    setMode('edit');
    setSelectedVertex(null);
    setStart('A');
    setCursor(0);
    setPlaying(false);
    setMessage(preset.note);
  };

  const toggleEdge = (a: string, b: string) => {
    if (a === b) return;
    const key = edgeKey(a, b);
    setEdges((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key].sort()));
    setPresetId('custom');
    setMode('edit');
    setCursor(0);
    setPlaying(false);
    setMessage(`${currentEdgeLabel(key)} ${edges.includes(key) ? 'added to' : 'removed from'} the graph. Degrees and properties update live.`);
  };

  const handleVertex = (id: string) => {
    if (mode !== 'edit') {
      setStart(id);
      setCursor(0);
      setPlaying(false);
      setMessage(`Start vertex set to ${id}. Press Play or Step to run ${mode.toUpperCase()}.`);
      return;
    }
    if (!selectedVertex) {
      setSelectedVertex(id);
      setMessage(`Vertex ${id} selected. Click a second vertex to add or remove the edge between them.`);
      return;
    }
    if (selectedVertex === id) {
      setSelectedVertex(null);
      setMessage('Selection cleared.');
      return;
    }
    const a = selectedVertex;
    const had = edges.includes(edgeKey(a, id));
    toggleEdge(a, id);
    setSelectedVertex(null);
    setMessage(`${had ? 'Removed' : 'Added'} edge ${edgeKey(a, id)}.`);
  };

  const switchMode = (next: 'edit' | 'bfs' | 'dfs') => {
    setMode(next);
    setCursor(0);
    setPlaying(false);
    setSelectedVertex(null);
    if (next === 'edit') {
      setMessage('Edit mode. Click vertex A, then vertex B, to toggle the edge between them.');
    } else {
      setMessage(`${next === 'bfs' ? 'Breadth-first search' : 'Depth-first search'} from ${start}. Press Play to reveal vertices one at a time, or Step through manually.`);
    }
  };

  const reset = () => applyPreset(initialPreset);

  const clearEdges = () => {
    setEdges([]);
    setPresetId('custom');
    setMode('edit');
    setCursor(0);
    setPlaying(false);
    setSelectedVertex(null);
    setMessage('All edges removed. Click two vertices to build your own graph and watch Euler, bipartite and Hamiltonian checks recompute.');
  };

  const edgePoints = edges
    .map((key) => {
      const [a, b] = parseEdge(key);
      const pa = points.find((p) => p.id === a);
      const pb = points.find((p) => p.id === b);
      if (!pa || !pb) return null;
      const walked = traversal && traversal.parent[b] === a && visitedSet.has(a) && visitedSet.has(b)
        || traversal && traversal.parent[a] === b && visitedSet.has(a) && visitedSet.has(b);
      return { key, pa, pb, walked: Boolean(walked) };
    })
    .filter(Boolean) as Array<{ key: string; pa: Point; pb: Point; walked: boolean }>;

  const currentEdgeLabel = (key: string) => `Edge ${key}`;

  const selectedId = mode === 'edit' ? selectedVertex : start;

  return (
    <WidgetShell
      tag="graph playground"
      title="Build a graph, then interrogate it"
      subtitle="Click two vertices to toggle an edge. Live checks report Euler trails, bipartiteness, trees and Hamiltonian cycles; switch to BFS or DFS to watch a traversal spread."
      onReset={reset}
    >
      <div className="lw-chip-row">
        {GRAPH_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={cx('lw-chip', presetId === preset.id && 'active')}
            onClick={() => applyPreset(preset)}
          >
            {preset.label}
          </button>
        ))}
        <button type="button" className="lw-chip lw-chip-ghost" onClick={clearEdges}>Empty graph</button>
      </div>

      <div className="lw-graph-layout">
        <div className="lw-graph-canvas">
          <svg viewBox={`0 0 ${GRAPH_VIEW} ${GRAPH_VIEW}`} role="img" aria-label={`Graph on ${n} vertices`}>
            {edgePoints.map(({ key, pa, pb, walked }) => (
              <line
                key={key}
                x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
                className={cx('lw-graph-edge', walked && 'walked', mode === 'edit' && 'editable')}
              />
            ))}
            {points.map((point) => {
              const activeSelection = selectedId === point.id;
              const isVisited = visitedSet.has(point.id);
              const isCurrent = currentVertex === point.id;
              return (
                <g
                  key={point.id}
                  className={cx('lw-graph-node', activeSelection && 'selected', isVisited && 'visited', isCurrent && 'current')}
                  role="button"
                  tabIndex={0}
                  aria-label={`Vertex ${point.id}, degree ${analysis.degree[point.id] ?? 0}${activeSelection ? ', selected' : ''}`}
                  onClick={() => handleVertex(point.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleVertex(point.id);
                    }
                  }}
                >
                  <circle cx={point.x} cy={point.y} r={18} />
                  <text x={point.x} y={point.y + 5} textAnchor="middle">{point.id}</text>
                  {isVisited && <text x={point.x + 19} y={point.y - 13} className="lw-graph-order" textAnchor="middle">{traversal?.order.indexOf(point.id)! + 1}</text>}
                </g>
              );
            })}
          </svg>
          <div className="lw-graph-legend">
            <Pill tone="neutral">{n} vertices</Pill>
            <Pill tone="neutral">{edges.length} edges</Pill>
            <Pill tone="warm">start {start}</Pill>
          </div>
        </div>

        <div className="lw-graph-side">
          <Seg
            label="Graph interaction mode"
            value={mode}
            onChange={(value) => switchMode(value as 'edit' | 'bfs' | 'dfs')}
            options={[
              { value: 'edit', label: 'Edit' },
              { value: 'bfs', label: 'BFS' },
              { value: 'dfs', label: 'DFS' },
            ]}
          />

          {mode !== 'edit' ? (
            <div className="lw-graph-traversal">
              <div className="lw-action-row">
                <button
                  type="button"
                  className="lw-btn lw-btn-primary"
                  onClick={() => {
                    if (!traversal) return;
                    if (cursor >= traversal.order.length) setCursor(0);
                    setPlaying((value) => (cursor >= traversal.order.length ? true : !value));
                  }}
                  disabled={!traversal || traversal.order.length === 0}
                >
                  <Play size={13} /> {playing ? 'Pause' : cursor >= (traversal?.order.length ?? 0) ? 'Replay' : 'Play'}
                </button>
                <button
                  type="button"
                  className="lw-btn"
                  onClick={() => { setPlaying(false); setCursor((value) => Math.min((traversal?.order.length ?? 0), value + 1)); }}
                  disabled={!traversal || cursor >= traversal.order.length}
                >
                  Step
                </button>
                <button type="button" className="lw-btn lw-btn-ghost" onClick={() => { setCursor(0); setPlaying(false); }}>
                  <RotateCcw size={13} /> Rewind
                </button>
              </div>
              <div className="lw-start-picker" role="group" aria-label="Start vertex">
                <span className="lw-mini-label">Start</span>
                {LETTERS.slice(0, n).map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={cx('lw-mini-pick', start === id && 'active')}
                    onClick={() => { setStart(id); setCursor(0); setPlaying(false); }}
                    aria-pressed={start === id}
                  >
                    {id}
                  </button>
                ))}
              </div>
              <StatusLine tone={cursor === (traversal?.order.length ?? 0) && Boolean(traversal?.order.length) ? 'good' : 'info'}>
                {traversal && cursor > 0
                  ? `Visited ${cursor} of ${traversal.order.length}: ${traversal.order.slice(0, cursor).join(' → ')}${cursor < traversal.order.length ? ' …' : ' · complete'}.${traversal.order.length < n ? ` The other ${n - traversal.order.length} vertices sit in unreachable components.` : ''}`
                  : `${mode === 'bfs' ? 'BFS visits all neighbours of a vertex before moving a level deeper' : 'DFS follows one branch as far as possible before backtracking'}. Press Play or Step.`}
              </StatusLine>
              <small className="lw-muted-line">
                In {mode === 'bfs' ? 'BFS' : 'DFS'} mode, click a vertex to restart from it. The number badge is discovery order.
              </small>
            </div>
          ) : (
            <>
              <div className="lw-start-picker" role="group" aria-label="Quick edge toggle with keyboard">
                <span className="lw-mini-label">Toggle edge</span>
                <button type="button" className="lw-mini-pick" onClick={() => toggleEdge('A', 'B')}>A–B</button>
                <button type="button" className="lw-mini-pick" onClick={() => toggleEdge('B', 'C')}>B–C</button>
                <button type="button" className="lw-mini-pick" onClick={() => toggleEdge('C', 'D')}>C–D</button>
                <button type="button" className="lw-mini-pick" onClick={() => toggleEdge('D', 'E')}>D–E</button>
              </div>
              <StatusLine tone={selectedVertex ? 'warm' : 'info'}>{message}</StatusLine>
            </>
          )}

          <div className="lw-graph-facts">
            <span className="lw-mini-label">Live properties</span>
            <div className="lw-stat-grid">
              <div className={cx('lw-stat', analysis.components === 1 && 'good')}>
                <small>Connected?</small>
                <b>{analysis.components === 1 ? 'Yes' : `No · ${analysis.components} parts`}</b>
              </div>
              <div className={cx('lw-stat', analysis.bipartite && 'good')}>
                <small>Bipartite?</small>
                <b>{analysis.bipartite ? 'Yes · no odd cycle' : 'No · odd cycle'}</b>
              </div>
              <div className={cx('lw-stat', analysis.tree && 'good')}>
                <small>Tree?</small>
                <b>{analysis.tree ? 'Yes · n−1 edges' : edges.length === n - 1 ? 'No · disconnected' : edges.length < n - 1 ? 'No · too few edges' : 'No · has a cycle'}</b>
              </div>
              <div className={cx('lw-stat', analysis.eulerCircuit ? 'good' : analysis.eulerTrail ? 'warm' : '')}>
                <small>Euler trail?</small>
                <b>
                  {edges.length === 0
                    ? 'No edges'
                    : !analysis.connectedNonIsolated
                      ? 'No · disconnected'
                      : analysis.oddCount === 0
                        ? 'Circuit · 0 odd'
                        : analysis.oddCount === 2
                          ? 'Trail · 2 odd'
                          : `No · ${analysis.oddCount} odd`}
                </b>
              </div>
              <div className={cx('lw-stat', analysis.hamCycle && 'good')}>
                <small>Hamiltonian cycle?</small>
                <b>{analysis.hamCycle ? 'Yes · visits all once' : 'None found'}</b>
              </div>
              <div className="lw-stat">
                <small>Odd-degree vertices</small>
                <b>{analysis.oddCount === 0 ? 'None' : LETTERS.slice(0, n).filter((id) => (analysis.degree[id] ?? 0) % 2 === 1).join(', ')}</b>
              </div>
            </div>
            <div className="lw-degree-list">
              {LETTERS.slice(0, n).map((id) => (
                <span key={id} className="lw-degree-chip"><b>{id}</b> deg {analysis.degree[id] ?? 0}</span>
              ))}
            </div>
            <p className="lw-muted-line lw-graph-note">
              Euler: a trail uses every edge once (0 or 2 odd degrees, all edges in one piece). Hamiltonian: a cycle visits every vertex once. Both tests recompute from your edges.
            </p>
          </div>
        </div>
      </div>
    </WidgetShell>
  );
}

/* ============================================================ matching, Hall & König */

const MATCH_PRESETS: Array<{ id: string; label: string; pairs: Array<[number, number]>; note: string }> = [
  {
    id: 'bottleneck', label: 'Bottleneck', pairs: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2]],
    note: 'A, B and C all want only project 1: their Hall set has 3 students fighting over 1 project.',
  },
  {
    id: 'tight', label: 'Tight Hall', pairs: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1], [3, 0], [3, 1], [3, 2], [3, 3]],
    note: 'A, B and C share only projects {1, 2}; matching can reach size 3 when D takes 3 or 4, but never 4.',
  },
  {
    id: 'short', label: 'One short', pairs: [[0, 0], [1, 1], [2, 0], [2, 1], [3, 2]],
    note: 'A, B and C together see only projects {1, 2}; D sees only project 3. Maximum matching has size 3, one short of perfect.',
  },
  {
    id: 'perfect', label: 'Perfect', pairs: [[0, 0], [0, 1], [1, 0], [1, 1], [1, 2], [2, 1], [2, 2], [3, 2], [3, 3]],
    note: 'A chain of overlapping choices still has a matching saturating all four students: A→1, B→2, C→? try it.',
  },
];

type MatchStage = {
  matchL: number[];
  matchR: number[];
  log: string;
};

function buildMatchStages(matrix: boolean[][]): MatchStage[] {
  const matchL = [-1, -1, -1, -1];
  const matchR = [-1, -1, -1, -1];
  const stages: MatchStage[] = [{
    matchL: [...matchL],
    matchR: [...matchR],
    log: 'No edges matched yet.',
  }];
  const tryAugment = (u: number, seen: boolean[]): boolean => {
    for (let v = 0; v < 4; v += 1) {
      if (!matrix[u][v] || seen[v]) continue;
      seen[v] = true;
      if (matchR[v] === -1 || tryAugment(matchR[v], seen)) {
        matchR[v] = u;
        matchL[u] = v;
        return true;
      }
    }
    return false;
  };
  for (let u = 0; u < 4; u += 1) {
    const before = matchL.filter((v) => v !== -1).length;
    const ok = tryAugment(u, [false, false, false, false]);
    const after = matchL.filter((v) => v !== -1).length;
    stages.push({
      matchL: [...matchL],
      matchR: [...matchR],
      log: ok && after > before
        ? `Processed ${LETTERS[u]}: an augmenting path was found, raising the matching to ${after}.`
        : `Processed ${LETTERS[u]}: no augmenting path from ${LETTERS[u]} with the current matching; size stays ${after}.`,
    });
  }
  return stages;
}

function hallWorst(matrix: boolean[][]): { mask: number; sSize: number; nSize: number; defect: number } {
  let best = { mask: 0, sSize: 0, nSize: 0, defect: 0 };
  for (let mask = 1; mask < 16; mask += 1) {
    const sSet = [0, 1, 2, 3].filter((u) => (mask & (1 << u)) !== 0);
    const nCols = new Set<number>();
    sSet.forEach((u) => { for (let v = 0; v < 4; v += 1) if (matrix[u][v]) nCols.add(v); });
    const defect = sSet.length - nCols.size;
    if (defect > best.defect || (defect === best.defect && sSet.length > best.sSize)) {
      best = { mask, sSize: sSet.length, nSize: nCols.size, defect };
    }
  }
  return best;
}

function konigCover(matrix: boolean[][], matchL: number[], matchR: number[]): { left: number[]; right: number[] } {
  const reachL = [false, false, false, false];
  const reachR = [false, false, false, false];
  const queue: number[] = [];
  for (let u = 0; u < 4; u += 1) {
    if (matchL[u] === -1) { reachL[u] = true; queue.push(u); }
  }
  while (queue.length) {
    const u = queue.shift()!;
    for (let v = 0; v < 4; v += 1) {
      if (!matrix[u][v] || reachR[v]) continue;
      reachR[v] = true;
      if (matchR[v] !== -1 && !reachL[matchR[v]]) {
        reachL[matchR[v]] = true;
        queue.push(matchR[v]);
      }
    }
  }
  return {
    left: [0, 1, 2, 3].filter((u) => !reachL[u]),
    right: [0, 1, 2, 3].filter((v) => reachR[v]),
  };
}

function matrixFromPairs(pairs: Array<[number, number]>): boolean[][] {
  const matrix = Array.from({ length: 4 }, () => [false, false, false, false]);
  pairs.forEach(([u, v]) => { matrix[u][v] = true; });
  return matrix;
}

export function MatchingLab({ spec }: { spec: WidgetSpec }) {
  const initialPreset = MATCH_PRESETS.find((p) => p.id === spec.preset) ?? MATCH_PRESETS[0];
  const [presetId, setPresetId] = useState(initialPreset.id);
  const [matrix, setMatrix] = useState<boolean[][]>(() => matrixFromPairs(initialPreset.pairs));
  const [subsetMask, setSubsetMask] = useState<number>(0b0111);
  const [stage, setStage] = useState(4);
  const [revealCover, setRevealCover] = useState(true);

  const stages = useMemo(() => buildMatchStages(matrix), [matrix]);
  const final = stages[stages.length - 1];
  const viewStage = stages[Math.max(0, Math.min(stage, stages.length - 1))];
  const matchingSize = final.matchL.filter((v) => v !== -1).length;
  const worst = useMemo(() => hallWorst(matrix), [matrix]);
  const cover = useMemo(() => konigCover(matrix, final.matchL, final.matchR), [matrix, final]);

  const sStudents = [0, 1, 2, 3].filter((u) => (subsetMask & (1 << u)) !== 0);
  const nsProjects = useMemo(() => {
    const set = new Set<number>();
    sStudents.forEach((u) => { for (let v = 0; v < 4; v += 1) if (matrix[u][v]) set.add(v); });
    return Array.from(set).sort();
  }, [matrix, subsetMask]); // eslint-disable-line react-hooks/exhaustive-deps
  const hallBad = nsProjects.length < sStudents.length;

  const applyPreset = (preset: typeof MATCH_PRESETS[number]) => {
    setPresetId(preset.id);
    setMatrix(matrixFromPairs(preset.pairs));
    setStage(4);
    setSubsetMask(0b0111);
    setRevealCover(true);
  };

  const reset = () => applyPreset(initialPreset);

  const toggleCell = (u: number, v: number) => {
    setMatrix((current) => current.map((row, r) => row.map((value, c) => (r === u && c === v ? !value : value))));
    setPresetId('custom');
    setStage(4);
  };

  const resetStage = () => setStage(4);

  const flipSubset = (u: number) => {
    setSubsetMask((mask) => mask ^ (1 << u));
  };

  const leftPositions = [0, 1, 2, 3].map((i) => ({ x: 54, y: 50 + i * 68 }));
  const rightPositions = [0, 1, 2, 3].map((i) => ({ x: 266, y: 50 + i * 68 }));

  const coverSetL = new Set(cover.left);
  const coverSetR = new Set(cover.right);
  const coverSize = cover.left.length + cover.right.length;

  return (
    <WidgetShell
      tag="matching · Hall · König"
      title="When can every student get a project?"
      subtitle="This is a bipartite graph: students A–D on the left, projects 1–4 on the right. Toggle edges in the grid or click a student to add/remove them from the Hall subset S."
      onReset={reset}
    >
      <div className="lw-chip-row">
        {MATCH_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={cx('lw-chip', presetId === preset.id && 'active')}
            onClick={() => applyPreset(preset)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="lw-match-layout">
        <div className="lw-match-canvas">
          <svg viewBox="0 0 320 292" role="img" aria-label="Bipartite graph of students and projects">
            {matrix.map((row, u) => row.map((present, v) => {
              if (!present) return null;
              const l = leftPositions[u];
              const r = rightPositions[v];
              const matched = viewStage.matchL[u] === v;
              const inS = Boolean(subsetMask & (1 << u));
              return (
                <line
                  key={`${u}-${v}`}
                  x1={l.x} y1={l.y} x2={r.x} y2={r.y}
                  className={cx('lw-match-edge', matched && 'matched', inS && 'from-s')}
                />
              );
            }))}
            {leftPositions.map((pos, u) => {
              const inS = Boolean(subsetMask & (1 << u));
              const covered = revealCover && coverSetL.has(u);
              return (
                <g
                  key={`l-${u}`}
                  className={cx('lw-match-node', inS && 'in-s', covered && 'covered')}
                  role="button"
                  tabIndex={0}
                  aria-label={`Student ${LETTERS[u]}${inS ? ', in subset S' : ''}${covered ? ', in vertex cover' : ''}`}
                  onClick={() => flipSubset(u)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); flipSubset(u); }
                  }}
                >
                  <circle cx={pos.x} cy={pos.y} r={20} />
                  <text x={pos.x} y={pos.y + 5} textAnchor="middle">{LETTERS[u]}</text>
                </g>
              );
            })}
            {rightPositions.map((pos, v) => {
              const inN = nsProjects.includes(v);
              const covered = revealCover && coverSetR.has(v);
              return (
                <g
                  key={`r-${v}`}
                  className={cx('lw-match-node right', inN && 'in-ns', covered && 'covered')}
                >
                  <circle cx={pos.x} cy={pos.y} r={20} />
                  <text x={pos.x} y={pos.y + 5} textAnchor="middle">{v + 1}</text>
                </g>
              );
            })}
          </svg>
          <div className="lw-graph-legend">
            <Pill tone="neutral">matching size {matchingSize}</Pill>
            <Pill tone={worst.defect > 0 ? 'bad' : 'good'}>max shortfall {worst.defect}</Pill>
            <Pill tone="warm">|L| − defect = {4 - worst.defect}</Pill>
          </div>
        </div>

        <div className="lw-match-side">
          <div className="lw-match-matrix-block">
            <span className="lw-mini-label">Edges · click a cell to toggle</span>
            <div className="lw-match-grid" role="grid" aria-label="Student to project edges">
              <span className="lw-match-corner" />
              {[0, 1, 2, 3].map((v) => <span key={v} className="lw-match-col-head">{v + 1}</span>)}
              {[0, 1, 2, 3].map((u) => (
                <div key={u} className="lw-match-row">
                  <span className="lw-match-row-head">{LETTERS[u]}</span>
                  {[0, 1, 2, 3].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={cx('lw-match-cell', matrix[u][v] && 'on')}
                      aria-label={`Edge from ${LETTERS[u]} to project ${v + 1}: ${matrix[u][v] ? 'present' : 'absent'}`}
                      aria-pressed={matrix[u][v]}
                      onClick={() => toggleCell(u, v)}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="lw-hall-panel">
            <span className="lw-mini-label">Hall check · choose S ⊆ {'{A,B,C,D}'}</span>
            <div className="lw-subset-row" role="group" aria-label="Hall subset S">
              {[0, 1, 2, 3].map((u) => (
                <button
                  key={u}
                  type="button"
                  className={cx('lw-mini-pick', Boolean(subsetMask & (1 << u)) && 'active')}
                  aria-pressed={Boolean(subsetMask & (1 << u))}
                  onClick={() => flipSubset(u)}
                >
                  {LETTERS[u]}
                </button>
              ))}
            </div>
            <StatusLine tone={sStudents.length === 0 ? 'neutral' : hallBad ? 'bad' : 'good'}>
              {sStudents.length === 0
                ? 'S is empty. Add at least one student to test their collective neighbourhood N(S).'
                : `S = {${sStudents.map((u) => LETTERS[u]).join(', ')}} has |S| = ${sStudents.length}. Its neighbours N(S) = {${nsProjects.map((v) => v + 1).join(', ') || '∅'}} has size ${nsProjects.length}. ${hallBad ? `Hall FAILS: ${sStudents.length} students share only ${nsProjects.length} project${nsProjects.length === 1 ? '' : 's'}.` : nsProjects.length === sStudents.length ? 'Hall is tight here: just enough projects for this subset.' : 'Hall condition passes for this subset.'}`}
            </StatusLine>
          </div>
        </div>
      </div>

      <div className="lw-formula-grid">
        <div className={cx('lw-formula-card', worst.defect > 0 ? 'lw-warn' : 'lw-good')}>
          <span>Hall defect certificate</span>
          <b>max shortfall = max<sub>S</sub> (|S| − |N(S)|) = {worst.defect}</b>
          <small>
            {worst.mask === 0
              ? 'Every subset satisfies |N(S)| ≥ |S|, so a perfect matching exists.'
              : `Worst set S = {${[0, 1, 2, 3].filter((u) => (worst.mask & (1 << u)) !== 0).map((u) => LETTERS[u]).join(', ')}}: |S| = ${worst.sSize}, |N(S)| = ${worst.nSize}. Defect form: maximum matching = |L| − shortfall = 4 − ${worst.defect} = ${4 - worst.defect}.`}
          </small>
        </div>
        <div className="lw-formula-card">
          <span>König: matching = cover</span>
          <b>maximum matching {matchingSize} = minimum vertex cover {coverSize}</b>
          <small>
            {revealCover
              ? `Cover: ${cover.left.length ? `students {${cover.left.map((u) => LETTERS[u]).join(', ')}}` : ''}${cover.left.length && cover.right.length ? ' + ' : ''}${cover.right.length ? `projects {${cover.right.map((v) => v + 1).join(', ')}}` : ''}${coverSize === 0 ? '(empty)' : ''}. Every edge touches at least one selected vertex.`
              : 'Cover hidden — press reveal to see the minimum vertex cover from alternating reachability.'}
          </small>
        </div>
      </div>

      <div className="lw-stage-row">
        <div className="lw-stage-controls">
          <span className="lw-mini-label">Augmenting-path stages</span>
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStage(0)} disabled={stage === 0}>Start empty</button>
            <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStage((v) => Math.max(0, v - 1))} disabled={stage === 0}>−1</button>
            <Pill tone="neutral">after {stage} / {stages.length - 1} students</Pill>
            <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStage((v) => Math.min(stages.length - 1, v + 1))} disabled={stage >= stages.length - 1}>+1</button>
            <button type="button" className="lw-btn" onClick={resetStage}>Show maximum</button>
          </div>
        </div>
        <StatusLine tone={stage === stages.length - 1 ? 'good' : 'info'}>
          {viewStage.log} {stage < stages.length - 1 ? `Final maximum is ${matchingSize}.` : `Matching shown: ${viewStage.matchL.map((v, u) => (v === -1 ? null : `${LETTERS[u]}→${v + 1}`)).filter(Boolean).join(', ') || 'none'}.`}
        </StatusLine>
      </div>

      <div className="lw-action-row">
        <button type="button" className="lw-btn" onClick={() => setRevealCover((value) => !value)}>
          <Eye size={13} /> {revealCover ? 'Hide cover' : 'Reveal minimum vertex cover'}
        </button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => { setStage(4); setSubsetMask(0b0111); }}>
          <RotateCcw size={13} /> Reset stage & S
        </button>
      </div>
    </WidgetShell>
  );
}

/* ============================================================ graph colouring studio */

type ColorPreset = {
  id: string;
  label: string;
  n: number;
  layout: 'circle' | 'wheel';
  edges: string[];
  note: string;
};

const COLOR_PRESETS: ColorPreset[] = [
  { id: 'c5', label: 'C₅', n: 5, layout: 'circle', edges: ['A-B', 'B-C', 'C-D', 'D-E', 'A-E'], note: 'Odd cycle: clique number is 2, but alternating two colours around an odd ring forces the closing edge to clash, so χ = 3.' },
  { id: 'wheel', label: 'Wheel W₅', n: 6, layout: 'wheel', edges: ['A-B', 'B-C', 'C-D', 'D-E', 'A-E', 'A-F', 'B-F', 'C-F', 'D-F', 'E-F'], note: 'Rim needs 3 colours; the hub touches all three, so it needs a fourth. Largest clique is a triangle, so ω = 3 < χ = 4.' },
  { id: 'k4', label: 'K₄', n: 4, layout: 'circle', edges: ['A-B', 'A-C', 'A-D', 'B-C', 'B-D', 'C-D'], note: 'Complete graph: every pair is adjacent, so every vertex needs a separate colour. ω = χ = 4.' },
  { id: 'prism', label: 'Triangular prism', n: 6, layout: 'circle', edges: ['A-B', 'B-C', 'A-C', 'D-E', 'E-F', 'D-F', 'A-D', 'B-E', 'C-F'], note: 'Two triangles force 3 colours, and 3 suffice by permuting the colour pattern on the opposite triangle so matched vertices differ. ω = χ = 3.' },
  { id: 'c6', label: 'C₆', n: 6, layout: 'circle', edges: ['A-B', 'B-C', 'C-D', 'D-E', 'E-F', 'A-F'], note: 'Even cycle: alternate two colours around and the last edge closes cleanly. Bipartite means χ = 2.' },
];

const COLOR_CLASSES = ['c1', 'c2', 'c3', 'c4'];
const COLOR_SYMBOLS = ['●', '▲', '■', '◆'];
const COLOR_NAMES = ['Circle', 'Triangle', 'Square', 'Diamond'];

function colorPositions(preset: Pick<ColorPreset, 'n' | 'layout'>): Point[] {
  const ids = LETTERS.slice(0, preset.n);
  if (preset.layout === 'wheel') {
    const points = ids.slice(0, 5).map((id, index) => {
      const angle = (-90 + index * 72) * (Math.PI / 180);
      return { id, x: 150 + Math.cos(angle) * 104, y: 150 + Math.sin(angle) * 104 };
    });
    if (ids[5]) points.push({ id: ids[5], x: 150, y: 150 });
    return points;
  }
  return ids.map((id, index) => {
    const angle = (-90 + (index * 360) / preset.n) * (Math.PI / 180);
    const radius = preset.n <= 4 ? 92 : 104;
    return { id, x: 150 + Math.cos(angle) * radius, y: 150 + Math.sin(angle) * radius };
  });
}

function chromaticNumber(n: number, neighbors: Record<string, string[]>): { chi: number; witness: number[] } {
  const ids = LETTERS.slice(0, n);
  for (let k = 1; k <= 4; k += 1) {
    const colors = Array.from({ length: n }, () => -1);
    const walk = (index: number): boolean => {
      if (index === n) return true;
      const id = ids[index];
      for (let color = 0; color < k; color += 1) {
        const clash = (neighbors[id] ?? []).some((other) => colors[ids.indexOf(other)] === color);
        if (clash) continue;
        colors[index] = color;
        if (walk(index + 1)) return true;
        colors[index] = -1;
      }
      return false;
    };
    if (walk(0)) return { chi: k, witness: colors };
  }
  return { chi: n, witness: Array.from({ length: n }, (_, i) => i) };
}

function cliqueNumber(n: number, neighbors: Record<string, string[]>): number {
  const ids = LETTERS.slice(0, n);
  let best = 1;
  for (let mask = 1; mask < (1 << n); mask += 1) {
    const members = ids.filter((_, index) => (mask & (1 << index)) !== 0);
    if (members.length <= best) continue;
    const isClique = members.every((id) => members.every((other) => other === id || (neighbors[id] ?? []).includes(other)));
    if (isClique) best = members.length;
  }
  return best;
}

function greedyColoring(n: number, neighbors: Record<string, string[]>): number[] {
  const ids = LETTERS.slice(0, n);
  const colors = Array.from({ length: n }, () => -1);
  ids.forEach((id, index) => {
    const used = new Set<number>();
    (neighbors[id] ?? []).forEach((other) => {
      const otherIndex = ids.indexOf(other);
      if (colors[otherIndex] >= 0) used.add(colors[otherIndex]);
    });
    for (let color = 0; color < 4; color += 1) {
      if (!used.has(color)) { colors[index] = color; break; }
    }
    if (colors[index] === -1) colors[index] = 0;
  });
  return colors;
}

export function ColoringLab({ spec }: { spec: WidgetSpec }) {
  const initialPreset = COLOR_PRESETS.find((p) => p.id === spec.preset) ?? COLOR_PRESETS[0];
  const [presetId, setPresetId] = useState(initialPreset.id);
  const [n, setN] = useState(initialPreset.n);
  const [layout, setLayout] = useState<ColorPreset['layout']>(initialPreset.layout);
  const [edges, setEdges] = useState<string[]>(initialPreset.edges);
  const [colors, setColors] = useState<number[]>(() => Array.from({ length: initialPreset.n }, () => -1));
  const [activeColor, setActiveColor] = useState(0);
  const [note, setNote] = useState('Pick a colour, then click vertices to paint. Adjacent vertices must get different colours.');

  const neighbors = useMemo(() => neighborsOf(n, edges), [n, edges]);
  const points = useMemo(() => colorPositions({ n, layout }), [n, layout]);
  const optimal = useMemo(() => chromaticNumber(n, neighbors), [n, neighbors]);
  const omega = useMemo(() => cliqueNumber(n, neighbors), [n, neighbors]);
  const degrees = Object.values(neighbors).map((list) => list.length);
  const maxDegree = degrees.length ? Math.max(...degrees) : 0;
  const greedy = useMemo(() => greedyColoring(n, neighbors), [n, neighbors]);
  const greedyUsed = new Set(greedy).size;

  const conflicts = edges.filter((key) => {
    const [a, b] = parseEdge(key);
    const ia = LETTERS.indexOf(a);
    const ib = LETTERS.indexOf(b);
    return colors[ia] >= 0 && colors[ia] === colors[ib];
  });
  const coloredCount = colors.filter((c) => c >= 0).length;
  const usedColors = new Set(colors.filter((c) => c >= 0)).size;
  const complete = coloredCount === n;
  const proper = complete && conflicts.length === 0;

  const applyPreset = (preset: ColorPreset) => {
    setPresetId(preset.id);
    setN(preset.n);
    setLayout(preset.layout);
    setEdges(preset.edges);
    setColors(Array.from({ length: preset.n }, () => -1));
    setActiveColor(0);
    setNote(preset.note);
  };

  const reset = () => applyPreset(initialPreset);

  const paint = (index: number) => {
    setColors((current) => {
      const next = current.slice();
      next[index] = next[index] === activeColor ? -1 : activeColor;
      return next;
    });
    setNote('');
  };

  const runGreedy = () => {
    setColors(greedy);
    setNote(`Greedy colouring in order A, B, C, … used ${greedyUsed} colour${greedyUsed === 1 ? '' : 's'}. That is an upper bound; the optimal χ for this graph is ${optimal.chi}.`);
  };

  const showOptimal = () => {
    setColors(optimal.witness);
    setNote(`Optimal colouring with χ = ${optimal.chi} colour${optimal.chi === 1 ? '' : 's'} shown. ω = ${omega} is the clique lower bound.`);
  };

  const st = (u: number) => LETTERS[u];

  return (
    <WidgetShell
      tag="graph colouring"
      title="Colour every vertex, beat the conflict edges"
      subtitle="Pick a colour and click vertices. Red glowing edges connect equal-coloured neighbours. The live bounds show why some graphs resist fewer colours."
      onReset={reset}
    >
      <div className="lw-chip-row">
        {COLOR_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={cx('lw-chip', presetId === preset.id && 'active')}
            onClick={() => applyPreset(preset)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="lw-color-layout">
        <div className="lw-color-canvas">
          <div className="lw-palette" role="group" aria-label="Palette">
            {COLOR_CLASSES.map((cls, index) => (
              <button
                key={cls}
                type="button"
                className={cx('lw-swatch', cls, activeColor === index && 'active')}
                onClick={() => setActiveColor(index)}
                aria-pressed={activeColor === index}
                aria-label={`Colour ${index + 1}: ${COLOR_NAMES[index]}`}
              >
                <span aria-hidden>{COLOR_SYMBOLS[index]}</span> {index + 1}
              </button>
            ))}
            <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => { setColors(Array.from({ length: n }, () => -1)); setNote('Palette cleared. Paint again or try greedy / optimal.'); }}>
              Clear
            </button>
          </div>
          <svg viewBox="0 0 300 300" role="img" aria-label={`Colouring canvas for ${presetId}`}>
            {edges.map((key) => {
              const [a, b] = parseEdge(key);
              const pa = points.find((p) => p.id === a);
              const pb = points.find((p) => p.id === b);
              if (!pa || !pb) return null;
              const conflict = conflicts.includes(key);
              return <line key={key} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} className={cx('lw-color-edge', conflict && 'conflict')} />;
            })}
            {points.map((point, index) => {
              const color = colors[index];
              return (
                <g
                  key={point.id}
                  className={cx('lw-color-node', color >= 0 ? COLOR_CLASSES[color] : 'empty', activeColor >= 0 && color === activeColor && 'active-color')}
                  role="button"
                  tabIndex={0}
                  aria-label={`Vertex ${point.id}${color >= 0 ? `, colour ${color + 1} ${COLOR_NAMES[color]}` : ', uncoloured'}`}
                  onClick={() => paint(index)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); paint(index); }
                  }}
                >
                  <circle cx={point.x} cy={point.y} r={20} />
                  <text x={point.x} y={point.y + 5} textAnchor="middle">{point.id}</text>
                  {color >= 0 && (
                    <text x={point.x + 16} y={point.y - 14} textAnchor="middle" className="lw-color-glyph" aria-hidden>{COLOR_SYMBOLS[color]}</text>
                  )}
                </g>
              );
            })}
          </svg>
          <div className="lw-graph-legend">
            <Pill tone="neutral">{coloredCount} / {n} coloured</Pill>
            <Pill tone={conflicts.length > 0 ? 'bad' : 'good'}>{conflicts.length} conflict edge{conflicts.length === 1 ? '' : 's'}</Pill>
            <Pill tone="warm">{usedColors} colour{usedColors === 1 ? '' : 's'} used</Pill>
          </div>
        </div>

        <div className="lw-color-side">
          <div className="lw-formula-card">
            <span>Chromatic sandwich</span>
            <b>ω = {omega} ≤ χ = {optimal.chi} ≤ Δ + 1 = {maxDegree + 1}</b>
            <small>
              ω (largest clique) is a lower bound: every clique member needs its own colour. Δ + 1 is the greedy upper bound. Here greedy in alphabetical order uses {greedyUsed} colour{greedyUsed === 1 ? '' : 's'}.
            </small>
          </div>
          <StatusLine tone={proper ? (usedColors === optimal.chi ? 'good' : 'warm') : conflicts.length > 0 ? 'bad' : 'info'}>
            {proper
              ? usedColors === optimal.chi
                ? `Optimal! A proper colouring with χ = ${optimal.chi} colours. ${omega === optimal.chi ? 'Here the clique bound is tight.' : 'Notice ω < χ: the clique bound alone cannot prove optimality — a structural argument like an odd cycle or wheel hub is needed.'}`
                : `Proper colouring, but uses ${usedColors} colours while χ = ${optimal.chi}. Try repainting to merge colours.`
              : conflicts.length > 0
                ? `Not proper: edge${conflicts.length === 1 ? '' : 's'} ${conflicts.slice(0, 4).join(', ')} join two vertices of the same colour.`
                : coloredCount === 0
                  ? 'No colours yet. Try C₅ with two colours first, then see why three are necessary.'
                  : `${coloredCount} of ${n} vertices coloured with no conflicts so far — an uncoloured vertex can still force a new colour.`}
          </StatusLine>
          {note && <StatusLine tone="neutral">{note}</StatusLine>}
          <div className="lw-action-row">
            <button type="button" className="lw-btn" onClick={runGreedy}><Play size={13} /> Run greedy</button>
            <button type="button" className="lw-btn lw-btn-primary" onClick={showOptimal}><Check size={13} /> Show optimal χ colouring</button>
          </div>
          <div className="lw-color-key">
            <span className="lw-mini-label">Colour key</span>
            <div className="lw-color-key-row">
              {COLOR_CLASSES.map((cls, index) => (
                <span key={cls} className={cx('lw-key-chip', cls)}><b aria-hidden>{COLOR_SYMBOLS[index]}</b> {COLOR_NAMES[index]}</span>
              ))}
            </div>
            <small className="lw-muted-line">Shapes distinguish colours without relying on hue alone.</small>
          </div>
        </div>
      </div>
    </WidgetShell>
  );
}

/* ============================================================ Euler & planarity bounds */

type PlanarPreset = {
  id: string;
  label: string;
  V: number;
  E: number;
  triangleFree: boolean;
  planar: boolean;
  witness: boolean;
  note: string;
};

const PLANAR_PRESETS: PlanarPreset[] = [
  { id: 'k4', label: 'K₄', V: 4, E: 6, triangleFree: false, planar: true, witness: false, note: 'Tetrahedron graph: 4 triangular faces. Euler: 4 − 6 + 4 = 2, and E = 6 = 3·4 − 6 hits the bound.' },
  { id: 'cube', label: 'Cube Q₃', V: 8, E: 12, triangleFree: true, planar: true, witness: false, note: 'All faces are squares: 6 faces, 8 − 12 + 6 = 2. Triangle-free bound 2V − 4 = 12 is tight.' },
  { id: 'wheel', label: 'Wheel W₅', V: 6, E: 10, triangleFree: false, planar: true, witness: false, note: 'Five triangular faces plus the outer face: F = 6, 6 − 10 + 6 = 2. Bound 3V − 6 = 12 passes.' },
  { id: 'k5', label: 'K₅', V: 5, E: 10, triangleFree: false, planar: false, witness: false, note: 'K₅ needs 10 edges, but any simple planar graph on 5 vertices has at most 3·5 − 6 = 9. Forced nonplanar.' },
  { id: 'k33', label: 'K₃,₃', V: 6, E: 9, triangleFree: true, planar: false, witness: false, note: 'Bipartite, so every face has ≥ 4 edges: E ≤ 2·6 − 4 = 8, yet K₃,₃ has 9. Forced nonplanar.' },
  { id: 'subdiv', label: 'Subdivided K₅', V: 6, E: 11, triangleFree: false, planar: false, witness: true, note: 'Split one edge of K₅ by a degree-2 vertex: V = 6, E = 11 ≤ 3·6 − 6 = 12 passes the bound, yet the graph still contains a K₅ subdivision, so Kuratowski says nonplanar.' },
];

export function PlanarityLab({ spec }: { spec: WidgetSpec }) {
  const initialPreset = PLANAR_PRESETS.find((p) => p.id === spec.preset) ?? PLANAR_PRESETS[0];
  const [presetId, setPresetId] = useState(initialPreset.id);
  const [v, setV] = useState(initialPreset.V);
  const [e, setE] = useState(initialPreset.E);
  const [triangleFree, setTriangleFree] = useState(initialPreset.triangleFree);
  const [knownNonplanar, setKnownNonplanar] = useState(initialPreset.witness || !initialPreset.planar);
  const [knownPlanar, setKnownPlanar] = useState(initialPreset.planar);
  const [note, setNote] = useState(initialPreset.note);

  const maxEdges = triangleFree ? Math.floor((v * v) / 4) : comb(v, 2);
  const bound = triangleFree ? 2 * v - 4 : 3 * v - 6;
  const failsBound = e > bound;
  const applies = v >= 3;
  const eulerF = e - v + 2;
  const barMax = Math.max(maxEdges, bound, 1);

  const applyPreset = (preset: PlanarPreset) => {
    setPresetId(preset.id);
    setV(preset.V);
    setE(preset.E);
    setTriangleFree(preset.triangleFree);
    setKnownPlanar(preset.planar);
    setKnownNonplanar(preset.witness || !preset.planar);
    setNote(preset.note);
  };

  const reset = () => applyPreset(initialPreset);

  const changeV = (nextV: number) => {
    const vv = Math.max(3, Math.min(8, nextV));
    setV(vv);
    const cap = triangleFree ? Math.floor((vv * vv) / 4) : comb(vv, 2);
    setE((current) => Math.min(current, cap));
    setPresetId('custom');
    setKnownPlanar(false);
    setKnownNonplanar(false);
    setNote('Custom parameters. Change V, E or the triangle-free switch to test the Euler bound.');
  };

  const changeE = (nextE: number) => {
    const cap = triangleFree ? Math.floor((v * v) / 4) : comb(v, 2);
    setE(Math.max(0, Math.min(cap, nextE)));
    setPresetId('custom');
    setKnownPlanar(false);
    setKnownNonplanar(false);
    setNote('Custom parameters. The barrier shows E compared with the bound derived from Euler formula.');
  };

  const toggleTriangleFree = () => {
    const next = !triangleFree;
    setTriangleFree(next);
    const cap = next ? Math.floor((v * v) / 4) : comb(v, 2);
    setE((current) => Math.min(current, cap));
    setPresetId('custom');
    setKnownPlanar(false);
    setKnownNonplanar(false);
    setNote(next
      ? 'Triangle-free (bipartite) mode: every face has at least 4 edges, tightening the bound to E ≤ 2V − 4.'
      : 'General simple graph mode: every face has at least 3 edges, giving E ≤ 3V − 6.');
  };

  let verdict: { tone: 'good' | 'bad' | 'warm' | 'info'; title: string; body: string };
  if (!applies) {
    verdict = { tone: 'info', title: 'Need V ≥ 3', body: 'The face-counting bound assumes a simple graph with at least 3 vertices.' };
  } else if (failsBound) {
    verdict = {
      tone: 'bad',
      title: `Nonplanar — bound violated (E = ${e} > ${bound})`,
      body: `Every face needs at least ${triangleFree ? 4 : 3} edge-sides and each edge borders at most 2 faces, so ${triangleFree ? '4' : '3'}F ≤ 2E. Substitute F = 2 − V + E from Euler: ${triangleFree ? 'E ≤ 2V − 4' : 'E ≤ 3V − 6'} = ${bound}. This graph exceeds it, so no crossing-free drawing exists.`,
    };
  } else if (knownNonplanar) {
    verdict = {
      tone: 'bad',
      title: 'Bound passes — yet the graph is nonplanar',
      body: 'Euler bounds are necessary, not sufficient. This graph contains a subdivision of K₅ or K₃,₃, so Kuratowski theorem forbids a planar drawing despite passing the edge-count test.',
    };
  } else if (knownPlanar) {
    verdict = {
      tone: 'good',
      title: `Planar — Euler checks: ${v} − ${e} + ${eulerF} = 2`,
      body: `A crossing-free drawing exists with F = E − V + 2 = ${eulerF} faces (including the outer face). The edge bound E ≤ ${bound} is satisfied (passing alone would not prove planarity, but here a planar drawing is known).`,
    };
  } else {
    verdict = {
      tone: 'warm',
      title: 'Bound passes — inconclusive',
      body: `E = ${e} ≤ ${bound} does not prove planarity. You still need a crossing-free drawing (for planar) or a K₅ / K₃,₃ subdivision (for nonplanar). Try toggling the Kuratowski witness check to see the difference.`,
    };
  }

  return (
    <WidgetShell
      tag="planarity & Euler"
      title="Crossing-free or not? Let Euler count the faces"
      subtitle="For a connected planar drawing V − E + F = 2. Recounting face-sides gives E ≤ 3V − 6 (or 2V − 4 when triangle-free). Slide V and E to test when the bound forces nonplanarity."
      onReset={reset}
    >
      <div className="lw-chip-row">
        {PLANAR_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={cx('lw-chip', presetId === preset.id && 'active')}
            onClick={() => applyPreset(preset)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="lw-planar-layout">
        <div className="lw-planar-side">
          <div className="lw-planar-controls">
            <div className="lw-stepper">
              <span className="lw-mini-label">Vertices V</span>
              <div className="lw-stepper-row">
                <button type="button" className="lw-mini-btn" onClick={() => changeV(v - 1)} disabled={v <= 3} aria-label="Decrease vertices"><Minus size={13} /></button>
                <b>{v}</b>
                <button type="button" className="lw-mini-btn" onClick={() => changeV(v + 1)} disabled={v >= 8} aria-label="Increase vertices"><Plus size={13} /></button>
              </div>
            </div>
            <div className="lw-stepper lw-stepper-wide">
              <span className="lw-mini-label">Edges E = {e} · possible max {maxEdges}</span>
              <div className="lw-stepper-row">
                <button type="button" className="lw-mini-btn" onClick={() => changeE(e - 1)} disabled={e <= 0} aria-label="Decrease edges"><Minus size={13} /></button>
                <input
                  type="range"
                  className="lw-range"
                  min={0}
                  max={maxEdges}
                  value={Math.min(e, maxEdges)}
                  onChange={(event) => changeE(Number(event.target.value))}
                  aria-label="Number of edges E"
                />
                <button type="button" className="lw-mini-btn" onClick={() => changeE(e + 1)} disabled={e >= maxEdges} aria-label="Increase edges"><Plus size={13} /></button>
              </div>
            </div>
          </div>

          <div className="lw-switch-row">
            <button type="button" role="switch" aria-checked={triangleFree} className={cx('lw-switch', triangleFree && 'on')} onClick={toggleTriangleFree}>
              <span>Triangle-free (bipartite)?</span><b>{triangleFree ? 'faces ≥ 4 edges' : 'faces ≥ 3 edges'}</b><i aria-hidden />
            </button>
          </div>

          <div className="lw-formula-card">
            <span className="lw-formula-kicker">Euler face count if planar</span>
            <b>V − E + F = 2  ⇒  F = 2 − {v} + {e} = {eulerF}</b>
            <p>
              Face-side count: {triangleFree ? '4F ≤ 2E' : '3F ≤ 2E'} ⇒ {triangleFree ? 'E ≤ 2V − 4' : 'E ≤ 3V − 6'} = <strong>{bound}</strong>. {failsBound ? `But E = ${e} violates it.` : `E = ${e} satisfies the inequality.`}
            </p>
            <small>{note}</small>
          </div>
        </div>

        <div className="lw-planar-visual">
          <div className="lw-planar-bars" role="img" aria-label={`Edges ${e} compared with planar bound ${bound}`}>
            <div className="lw-bar-compare">
              <span className="lw-mini-label">Edges E = {e}</span>
              <div className="lw-compare-track"><div className={cx('lw-compare-fill', failsBound && 'over')} style={{ width: `${Math.min(100, (e / barMax) * 100)}%` }} /></div>
            </div>
            <div className="lw-bar-compare">
              <span className="lw-mini-label">Planar bound = {bound}</span>
              <div className="lw-compare-track"><div className="lw-compare-fill bound" style={{ width: `${Math.min(100, (Math.max(0, bound) / barMax) * 100)}%` }} /></div>
            </div>
            <div className="lw-graph-legend">
              <Pill tone="neutral">V = {v}</Pill>
              <Pill tone="neutral">E = {e}</Pill>
              <Pill tone={failsBound ? 'bad' : 'good'}>{failsBound ? `${e - bound} over bound` : `${bound - e} below bound`}</Pill>
              {knownPlanar && !failsBound && <Pill tone="info">F = {eulerF} faces</Pill>}
            </div>
          </div>

          <div className={cx('lw-planar-verdict', `tone-${verdict.tone}`)} role="status" aria-live="polite">
            <span className="lw-mini-label">Verdict</span>
            <strong>{verdict.title}</strong>
            <p>{verdict.body}</p>
          </div>

          {knownNonplanar && !failsBound && (
            <div className="lw-action-row">
              <button type="button" className="lw-btn" onClick={() => setKnownNonplanar(false)}>
                <Search size={13} /> Hide Kuratowski witness
              </button>
            </div>
          )}
        </div>
      </div>
    </WidgetShell>
  );
}

/* ============================================================ tree & Prüfer code */

function treePositions(n: number): Point[] {
  return Array.from({ length: n }, (_, index) => {
    const angle = (-90 + (index * 360) / n) * (Math.PI / 180);
    const radius = n <= 4 ? 96 : 106;
    return { id: String(index + 1), x: 150 + Math.cos(angle) * radius, y: 150 + Math.sin(angle) * radius };
  });
}

function decodePrufer(sequence: number[], n: number): { edges: Array<[number, number]>; steps: string[] } {
  const degree = Array.from({ length: n + 1 }, () => 1);
  sequence.forEach((value) => { degree[value] += 1; });
  const remaining = sequence.slice();
  const edges: Array<[number, number]> = [];
  const steps: string[] = [];
  while (remaining.length) {
    let leaf = 1;
    while (degree[leaf] !== 1) leaf += 1;
    const parent = remaining.shift()!;
    edges.push([leaf, parent]);
    steps.push(`Smallest degree-1 label is ${leaf}; connect ${leaf}–${parent} and remove ${leaf} and the first code entry ${parent}.`);
    degree[leaf] -= 1;
    degree[parent] -= 1;
  }
  const last: number[] = [];
  for (let label = 1; label <= n; label += 1) if (degree[label] === 1) last.push(label);
  edges.push([last[0], last[1]]);
  steps.push(`Two labels remain: connect ${last[0]}–${last[1]}. The tree is complete.`);
  return { edges, steps };
}

export function TreePruferLab({ spec }: { spec: WidgetSpec }) {
  const initialN = typeof spec.n === 'number' && spec.n >= 3 && spec.n <= 6 ? spec.n : 4;
  const [n, setN] = useState(initialN);
  const [sequence, setSequence] = useState<number[]>([]);
  const [step, setStep] = useState(0);
  const [source, setSource] = useState<'manual' | 'star' | 'path'>('manual');

  const codeLength = n - 2;
  const complete = sequence.length === codeLength;
  const decoded = useMemo(() => (complete ? decodePrufer(sequence, n) : null), [complete, sequence, n]);
  const points = useMemo(() => treePositions(n), [n]);
  const totalTrees = Math.pow(n, n - 2);
  const revealed = decoded ? Math.min(step, decoded.edges.length) : 0;

  const reset = () => {
    setN(initialN);
    setSequence([]);
    setStep(0);
    setSource('manual');
  };

  const changeN = (next: number) => {
    setN(next);
    setSequence([]);
    setStep(0);
    setSource('manual');
  };

  const pushValue = (value: number) => {
    if (sequence.length >= codeLength) return;
    setSequence([...sequence, value]);
    setStep(0);
    setSource('manual');
  };

  const popValue = () => {
    if (!sequence.length) return;
    setSequence(sequence.slice(0, -1));
    setStep(0);
    setSource('manual');
  };

  const setExample = (kind: 'star' | 'path') => {
    setSource(kind);
    setStep(0);
    if (kind === 'star') setSequence(Array.from({ length: codeLength }, () => 1));
    else setSequence(Array.from({ length: codeLength }, (_, index) => index + 1));
  };

  const counts = useMemo(() => {
    const map = Array.from({ length: n + 1 }, () => 0);
    sequence.forEach((value) => { map[value] += 1; });
    return map;
  }, [sequence, n]);

  return (
    <WidgetShell
      tag="trees · Prüfer code"
      title="Type a Prüfer sequence, watch the labelled tree grow"
      subtitle="Cayley says there are n^(n−2) labelled trees on n vertices, and there are exactly n^(n−2) Prüfer sequences of length n−2. Decode one step at a time to see the bijection."
      onReset={reset}
    >
      <div className="lw-chip-row">
        {[3, 4, 5, 6].map((value) => (
          <button
            key={value}
            type="button"
            className={cx('lw-chip', n === value && 'active')}
            onClick={() => changeN(value)}
          >
            n = {value} vertices
          </button>
        ))}
      </div>

      <div className="lw-prufer-layout">
        <div className="lw-prufer-canvas">
          <svg viewBox="0 0 300 300" role="img" aria-label={`Decoded labelled tree on ${n} vertices`}>
            {decoded?.edges.map(([a, b], index) => {
              if (index >= revealed) return null;
              const pa = points.find((p) => p.id === String(a));
              const pb = points.find((p) => p.id === String(b));
              if (!pa || !pb) return null;
              return (
                <line
                  key={`${a}-${b}-${index}`}
                  x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
                  className={cx('lw-prufer-edge', index === revealed - 1 && 'fresh')}
                />
              );
            })}
            {points.map((point) => (
              <g key={point.id} className="lw-prufer-node">
                <circle cx={point.x} cy={point.y} r={19} />
                <text x={point.x} y={point.y + 5} textAnchor="middle">{point.id}</text>
              </g>
            ))}
          </svg>
          <div className="lw-graph-legend">
            <Pill tone="neutral">n = {n}</Pill>
            <Pill tone="warm">{n}^{n - 2} = {totalTrees} labelled trees</Pill>
            <Pill tone={complete && revealed === n - 1 ? 'good' : 'info'}>{revealed} / {n - 1} edges decoded</Pill>
          </div>
        </div>

        <div className="lw-prufer-side">
          <div className="lw-prufer-code">
            <span className="lw-mini-label">Prüfer sequence · length n − 2 = {codeLength}</span>
            <div className="lw-prufer-slots" aria-label="Prüfer sequence slots">
              {Array.from({ length: codeLength }, (_, index) => (
                <span key={index} className={cx('lw-prufer-slot', sequence[index] !== undefined && 'filled')}>
                  {sequence[index] ?? '·'}
                </span>
              ))}
            </div>
            <div className="lw-prufer-picker" role="group" aria-label="Append a label to the Prüfer sequence">
              {Array.from({ length: n }, (_, index) => index + 1).map((label) => (
                <button
                  key={label}
                  type="button"
                  className="lw-mini-pick"
                  onClick={() => pushValue(label)}
                  disabled={sequence.length >= codeLength}
                  aria-label={`Append ${label} to code`}
                >
                  {label}
                </button>
              ))}
              <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={popValue} disabled={!sequence.length}>⌫ Back</button>
              <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => { setSequence([]); setStep(0); setSource('manual'); }} disabled={!sequence.length}>Clear</button>
            </div>
            <div className="lw-action-row">
              <button type="button" className="lw-btn" onClick={() => setExample('star')}>Star code</button>
              <button type="button" className="lw-btn" onClick={() => setExample('path')}>Path code</button>
            </div>
          </div>

          {!complete ? (
            <StatusLine tone="info">
              Entry {sequence.length} of {codeLength} recorded. Every sequence of length {codeLength} over labels 1–{n} decodes to exactly one tree — there are {n}^{codeLength} = {totalTrees} sequences and {totalTrees} labelled trees.
            </StatusLine>
          ) : (
            <>
              <div className="lw-action-row">
                <button
                  type="button"
                  className="lw-btn lw-btn-primary"
                  onClick={() => setStep((value) => Math.min(n - 1, value + 1))}
                  disabled={revealed >= n - 1}
                >
                  <Play size={13} /> Decode next edge
                </button>
                <button type="button" className="lw-btn" onClick={() => setStep(n - 1)} disabled={revealed >= n - 1}>Decode all</button>
                <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStep(0)} disabled={revealed === 0}>
                  <RotateCcw size={13} /> Restart decoding
                </button>
              </div>
              <StatusLine tone={revealed === n - 1 ? 'good' : 'info'}>
                {revealed === 0
                  ? `Code (${sequence.join(', ')}) read. Press Decode next edge: find the smallest label that does not appear in the remaining code, and connect it to the first code entry.`
                  : decoded?.steps[revealed - 1]}
              </StatusLine>
              <div className="lw-prufer-steps">
                <span className="lw-mini-label">Decoding log</span>
                <ol>
                  {decoded?.steps.slice(0, revealed).map((line, index) => (
                    <li key={index}>{line}</li>
                  ))}
                </ol>
              </div>
              <div className="lw-degree-list">
                {Array.from({ length: n }, (_, index) => index + 1).map((label) => (
                  <span key={label} className="lw-degree-chip">
                    <b>{label}</b> occurs {counts[label]}× → deg {1 + counts[label]}
                  </span>
                ))}
              </div>
              <small className="lw-muted-line">Degree formula: deg(v) = 1 + (number of times v appears in the Prüfer code). Check it against the tree.</small>
            </>
          )}
          {source !== 'manual' && complete && (
            <StatusLine tone="neutral">
              {source === 'star' ? 'Star example: repeating one label builds a star centred at 1.' : 'Path example: the increasing sequence 1, 2, …, n−2 builds a path.'}
            </StatusLine>
          )}
        </div>
      </div>
    </WidgetShell>
  );
}

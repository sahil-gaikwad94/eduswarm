import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

const LABELS = ['A', 'B', 'C', 'D', 'E'];
const POS = [
  { x: 58, y: 58 },
  { x: 262, y: 58 },
  { x: 298, y: 140 },
  { x: 160, y: 190 },
  { x: 22, y: 140 },
];
const PAIRS: Array<[number, number]> = [
  [0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4],
];
const edgeKey = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;
const keyOf = (a: number, b: number) => edgeKey(a, b);

type Preset = { label: string; edges: Array<[number, number]> };

const PRESETS: Record<string, Preset> = {
  tree: { label: 'Tree (path)', edges: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  cycle: { label: 'Odd cycle C5', edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] },
  k23: { label: 'Complete bipartite K₂,₃', edges: [[0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4]] },
  split: { label: 'Disconnected', edges: [[0, 1], [1, 2], [3, 4]] },
};

const PRESET_ALIASES: Record<string, keyof typeof PRESETS> = {
  '': 'tree', tree: 'tree', path: 'tree', cycle: 'cycle', c5: 'cycle', odd: 'cycle',
  bipartite: 'k23', k23: 'k23', disconnected: 'split', split: 'split',
};

function edgesToSet(list: Array<[number, number]>): Set<string> {
  return new Set(list.map(([a, b]) => keyOf(a, b)));
}

/* ================================================================ widget */

export function GraphBuildLab({ spec }: { spec: WidgetSpec }) {
  const specPreset = typeof spec.preset === 'string' ? spec.preset.toLowerCase() : '';
  const initialKey = PRESET_ALIASES[specPreset] ?? 'tree';
  const [presetKey, setPresetKey] = useState<keyof typeof PRESETS>(initialKey);
  const [edges, setEdges] = useState<Set<string>>(() => edgesToSet(PRESETS[initialKey].edges));

  const adj = useMemo(() => {
    const rows: number[][] = LABELS.map(() => []);
    for (const [a, b] of PAIRS) {
      if (edges.has(keyOf(a, b))) {
        rows[a].push(b);
        rows[b].push(a);
      }
    }
    return rows.map((row) => row.slice().sort((x, y) => x - y));
  }, [edges]);

  const degree = adj.map((row) => row.length);
  const edgeCount = degree.reduce((sum, value) => sum + value, 0) / 2;

  const visitAll = (): { components: number; componentOf: number[] } => {
    const componentOf = LABELS.map(() => -1);
    let components = 0;
    for (let start = 0; start < LABELS.length; start += 1) {
      if (componentOf[start] !== -1) continue;
      const queue = [start];
      componentOf[start] = components;
      while (queue.length) {
        const u = queue.shift()!;
        for (const v of adj[u]) {
          if (componentOf[v] === -1) {
            componentOf[v] = components;
            queue.push(v);
          }
        }
      }
      components += 1;
    }
    return { components, componentOf };
  };
  const { components, componentOf } = visitAll();
  const hasCycle = edgeCount > LABELS.length - components;

  const colour = LABELS.map(() => -1);
  let bipartite = true;
  for (let start = 0; start < LABELS.length; start += 1) {
    if (colour[start] !== -1) continue;
    colour[start] = 0;
    const queue = [start];
    while (queue.length && bipartite) {
      const u = queue.shift()!;
      for (const v of adj[u]) {
        if (colour[v] === -1) {
          colour[v] = 1 - colour[u];
          queue.push(v);
        } else if (colour[v] === colour[u]) {
          bipartite = false;
          break;
        }
      }
    }
  }

  const bfsOrder: number[] = [];
  {
    const seen = new Set<number>([0]);
    const queue = [0];
    while (queue.length) {
      const u = queue.shift()!;
      bfsOrder.push(u);
      for (const v of adj[u]) {
        if (!seen.has(v)) {
          seen.add(v);
          queue.push(v);
        }
      }
    }
  }

  const choosePreset = (key: keyof typeof PRESETS) => {
    setPresetKey(key);
    setEdges(edgesToSet(PRESETS[key].edges));
  };

  const toggleEdge = (a: number, b: number) => {
    const key = keyOf(a, b);
    setEdges((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const presetMatches = PRESETS[presetKey] && edges.size === PRESETS[presetKey].edges.length
    && PRESETS[presetKey].edges.every(([a, b]) => edges.has(keyOf(a, b)));

  return (
    <WidgetShell
      tag="graph explorer"
      title="Build a graph and watch its properties change"
      subtitle="Toggle edges and watch the adjacency matrix, degrees, components, cycles and bipartiteness update. One extra edge can turn a tree into a cyclic graph or break a bipartite colouring."
      onReset={() => choosePreset(initialKey)}
    >
      <div className="lw-chip-row">
        {(Object.keys(PRESETS) as Array<keyof typeof PRESETS>).map((key) => (
          <button key={key} type="button" className={cx('lw-chip', presetMatches && presetKey === key && 'active')} onClick={() => choosePreset(key)}>
            {PRESETS[key].label}
          </button>
        ))}
      </div>

      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox="0 0 320 220" role="img" aria-label={`Graph on five vertices with ${edgeCount} edges. Components: ${components}. ${hasCycle ? 'Contains a cycle.' : 'Acyclic.'} ${bipartite ? 'Bipartite.' : 'Not bipartite.'}`}>
            {PAIRS.map(([a, b]) => {
              const key = keyOf(a, b);
              const present = edges.has(key);
              return (
                <line
                  key={key}
                  x1={POS[a].x}
                  y1={POS[a].y}
                  x2={POS[b].x}
                  y2={POS[b].y}
                  className={cx('lw-gp-edge', present ? 'present' : 'absent')}
                  onClick={() => toggleEdge(a, b)}
                />
              );
            })}
            {LABELS.map((label, i) => (
              <g key={label}>
                <circle cx={POS[i].x} cy={POS[i].y} r={19} className={cx('lw-tr-node', 'gp-node')} />
                <text x={POS[i].x} y={POS[i].y + 4} textAnchor="middle" className="lw-tr-label">{label}</text>
                <text x={POS[i].x + 18} y={POS[i].y - 14} textAnchor="middle" className="lw-tr-badge">{degree[i]}</text>
              </g>
            ))}
          </svg>
          <div className="lw-legend">
            <span><i className="lw-key" style={{ background: 'var(--accent-strong)' }} />edge</span>
            <span><i className="lw-key lw-gp-key-off" />dim line: no edge</span>
            <span>number = degree</span>
          </div>
        </div>

        <div className="lw-side">
          <div className="lw-mono-hint">toggle an edge</div>
          <div className="lw-gp-chips">
            {PAIRS.map(([a, b]) => {
              const key = keyOf(a, b);
              return (
                <button
                  key={key}
                  type="button"
                  className={cx('lw-chip lw-gp-chip', edges.has(key) && 'active')}
                  aria-pressed={edges.has(key)}
                  onClick={() => toggleEdge(a, b)}
                >
                  {LABELS[a]}{LABELS[b]}
                </button>
              );
            })}
          </div>
          <div className="lw-stat-grid lw-gp-stats">
            <div className="lw-stat"><span>V · E</span><b>{LABELS.length} · {edgeCount}</b></div>
            <div className="lw-stat"><span>components</span><b>{components}</b></div>
            <div className="lw-stat"><span>cycle?</span><b>{hasCycle ? 'Yes' : 'No'}</b></div>
            <div className="lw-stat"><span>bipartite?</span><b>{bipartite ? 'Yes' : 'No'}</b></div>
          </div>
        </div>
      </div>

      <div className="lw-lab-panels">
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Adjacency matrix</b><span className="lw-mono-hint">{LABELS.length} × {LABELS.length} = {LABELS.length * LABELS.length} entries</span></div>
          <div className="lw-matrix-wrap">
            <table className="lw-table lw-gp-matrix" aria-label="Adjacency matrix of the current graph">
              <thead>
                <tr><th />{LABELS.map((label) => <th key={label}>{label}</th>)}</tr>
              </thead>
              <tbody>
                {LABELS.map((rowLabel, r) => (
                  <tr key={rowLabel}>
                    <th>{rowLabel}</th>
                    {LABELS.map((colLabel, c) => (
                      <td key={colLabel} className={cx(edges.has(keyOf(r, c)) && r !== c && 'hit', r === c && 'diag')}>
                        {r === c ? 0 : edges.has(keyOf(r, c)) ? 1 : 0}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Adjacency list</b><span className="lw-mono-hint">2E = {2 * edgeCount} entries</span></div>
          <ul className="lw-gp-list">
            {LABELS.map((label, i) => (
              <li key={label}><b>{label}</b><span>{adj[i].length ? adj[i].map((v) => LABELS[v]).join(', ') : '— (isolated)'}</span></li>
            ))}
          </ul>
          <div className="lw-mono-hint">BFS from A visits: {bfsOrder.map((v) => LABELS[v]).join(' → ')}</div>
        </div>
      </div>

      <StatusLine tone={components === 1 && !hasCycle ? 'good' : hasCycle && !bipartite ? 'bad' : 'info'}>
        {components === 1 && !hasCycle
          ? `A connected graph with E = V − 1 = ${LABELS.length - 1} and no cycle: this is a tree. Removing any edge would disconnect it; adding any edge creates exactly one cycle.`
          : !bipartite
            ? 'Bipartite colouring failed: an odd cycle forces two adjacent vertices into the same colour class. An undirected graph is bipartite exactly when it has no odd cycle.'
            : hasCycle
              ? `E = ${edgeCount} > V − components = ${LABELS.length - components}, so a cycle exists${bipartite ? '. It is an even cycle, so the graph is still bipartite.' : '.'}`
              : `The graph is acyclic (a forest). It has ${components} components, and every component is a tree.`}
      </StatusLine>

      <p className="lw-note">
        A simple undirected graph is a tree exactly when it is connected and E = V − 1. A cycle appears as soon as E exceeds V − components. Bipartiteness is a 2-colouring question, and one odd cycle is enough to make it fail. The matrix stores V² entries whether edges exist or not; the adjacency list stores only 2E entries and is the right choice for sparse graphs.
      </p>
    </WidgetShell>
  );
}

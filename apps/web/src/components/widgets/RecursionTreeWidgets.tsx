import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type FnKind = 'fib' | 'fact';

type RTNode = {
  id: number;
  arg: number;
  depth: number;
  parent: number | null;
  children: number[];
  /** A memoised call whose argument is already in the cache: it does not expand. */
  cached: boolean;
  /** A later call with an argument seen earlier (naive mode): the subtree is redone. */
  repeat: boolean;
};

type RTTree = {
  nodes: RTNode[];
  edges: Array<[number, number]>;
  unique: number;
  /** Number of frames on the deepest root-to-leaf path (root depth = 1). */
  maxDepth: number;
};

function buildTree(kind: FnKind, n: number, memo: boolean): RTTree {
  const nodes: RTNode[] = [];
  const seen = new Set<number>();
  const subcalls = (value: number): number[] => {
    if (kind === 'fact') return value <= 1 ? [] : [value - 1];
    return value < 2 ? [] : [value - 1, value - 2];
  };
  const walk = (value: number, depth: number, parent: number | null): number => {
    const cached = memo && seen.has(value);
    const repeat = !cached && seen.has(value);
    const id = nodes.length;
    nodes.push({ id, arg: value, depth, parent, children: [], cached, repeat });
    if (cached) return id;
    seen.add(value);
    nodes[id].children = subcalls(value).map((child) => walk(child, depth + 1, id));
    return id;
  };
  walk(n, 0, null);
  return {
    nodes,
    edges: nodes.flatMap((node) => (node.parent === null ? [] : [[node.parent, node.id] as [number, number]])),
    unique: seen.size,
    maxDepth: nodes.reduce((max, node) => Math.max(max, node.depth + 1), 0),
  };
}

/* =============================================================== layout */

const NODE_W = 40;
const NODE_H = 30;
const COL = 46;
const ROW = 52;
const PAD = 10;
const PALETTE = 6;

function layout(tree: RTTree) {
  const xs = new Array<number>(tree.nodes.length).fill(0);
  let next = 0;
  const place = (id: number): number => {
    const node = tree.nodes[id];
    if (!node.children.length) {
      xs[id] = next;
      next += 1;
      return xs[id];
    }
    const positions = node.children.map(place);
    xs[id] = (positions[0] + positions[positions.length - 1]) / 2;
    return xs[id];
  };
  if (tree.nodes.length) place(0);
  const columns = Math.max(1, next);
  const content = (columns - 1) * COL + NODE_W;
  // A stable minimum keeps a single-path tree (fact) from stretching absurdly.
  const width = Math.max(360, content + 2 * PAD);
  const offset = (width - content) / 2;
  const points = new Map(tree.nodes.map((node) => [node.id, {
    x: offset + xs[node.id] * COL + NODE_W / 2,
    y: PAD + node.depth * ROW + NODE_H / 2,
  }]));
  return { points, width, height: 2 * PAD + (tree.maxDepth - 1) * ROW + NODE_H };
}

/* =============================================================== presets */

const PRESETS: Array<{ id: string; label: string; kind: FnKind; n: number }> = [
  { id: 'fib5', label: 'fib(5)', kind: 'fib', n: 5 },
  { id: 'fact4', label: 'fact(4)', kind: 'fact', n: 4 },
];

/* ================================================================ widget */

export function RecursionTreeLab({ spec }: { spec: WidgetSpec }) {
  const presetKey = String(spec.preset ?? '');
  const initial = PRESETS.find((preset) => preset.id === presetKey || preset.label === presetKey) ?? PRESETS[0];
  const initialMemo = spec.memo === true || spec.memo === 'on';
  const [presetId, setPresetId] = useState(initial.id);
  const [memo, setMemo] = useState(initialMemo);
  // null means "fully revealed"; a number is an explicit pre-order position.
  const [step, setStep] = useState<number | null>(null);

  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0];
  const fn = preset.kind;
  const naive = useMemo(() => buildTree(preset.kind, preset.n, false), [preset.kind, preset.n]);
  const memoTree = useMemo(() => buildTree(preset.kind, preset.n, true), [preset.kind, preset.n]);
  const tree = memo ? memoTree : naive;
  const { points, width, height } = useMemo(() => layout(tree), [tree]);

  const index = step === null ? tree.nodes.length - 1 : Math.min(step, tree.nodes.length - 1);
  const current = tree.nodes[index];

  const pathIds: number[] = [];
  for (let id: number | null = current.id; id !== null; id = tree.nodes[id].parent) pathIds.push(id);
  const pathSet = new Set(pathIds);
  const pathLabel = pathIds.slice().reverse().map((id) => `${fn}(${tree.nodes[id].arg})`).join(' → ');

  const earlier = tree.nodes.filter((node) => node.id < current.id && node.arg === current.arg).length;
  const avoided = naive.nodes.length - memoTree.nodes.length;
  const repeats = naive.nodes.length - naive.unique;
  const baseCase = current.arg <= 1;
  const status = current.cached
    ? `${fn}(${current.arg}) is a cache hit at depth ${current.depth + 1}: the value is already stored, so the subtree is skipped.`
    : earlier > 0
      ? `${fn}(${current.arg}) was already computed ${earlier} time${earlier === 1 ? '' : 's'} earlier: naive recursion redoes the whole subtree.`
      : `${fn}(${current.arg}) at depth ${current.depth + 1}: ${baseCase
        ? `base case returns ${fn === 'fib' ? current.arg : 1}`
        : fn === 'fib'
          ? `branches into fib(${current.arg - 1}) + fib(${current.arg - 2})`
          : `needs fact(${current.arg - 1}) before it can multiply`}.`;

  const choose = (id: string) => { setPresetId(id); setStep(null); };
  const toggleMemo = (value: string) => { setMemo(value === 'on'); setStep(null); };

  return (
    <WidgetShell
      tag="recursion tree"
      title="The same subproblem, called again and again"
      subtitle="Every node is one call and colour marks its argument. Step in pre-order to see fib reuse the same work, then switch memoisation on and watch repeats collapse into cache hits."
      onReset={() => { setPresetId(initial.id); setMemo(initialMemo); setStep(null); }}
    >
      <div className="lw-chip-row">
        {PRESETS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === presetId && 'active')} onClick={() => choose(item.id)}>{item.label}</button>
        ))}
        <Seg
          label="Memoise"
          value={memo ? 'on' : 'off'}
          options={[{ value: 'off', label: 'memoise off' }, { value: 'on', label: 'memoise on' }]}
          onChange={toggleMemo}
        />
      </div>

      <div className="lw-rt-figure">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Call tree of ${preset.label}${memo ? ' with memoisation' : ''}, ${tree.nodes.length} calls`}>
          {tree.edges.map(([from, to]) => {
            if (to > index) return null;
            const a = points.get(from)!;
            const b = points.get(to)!;
            return (
              <line
                key={`${from}-${to}`}
                x1={a.x}
                y1={a.y + NODE_H / 2}
                x2={b.x}
                y2={b.y - NODE_H / 2}
                className={cx('lw-rt-edge', pathSet.has(from) && pathSet.has(to) && 'on-path')}
              />
            );
          })}
          {tree.nodes.map((node) => {
            if (node.id > index) return null;
            const point = points.get(node.id)!;
            return (
              <g key={node.id}>
                <rect
                  x={point.x - NODE_W / 2}
                  y={point.y - NODE_H / 2}
                  width={NODE_W}
                  height={NODE_H}
                  rx={7}
                  className={cx(
                    'lw-rt-node',
                    `t${node.arg % PALETTE}`,
                    node.repeat && 'repeat',
                    node.cached && 'cached',
                    pathSet.has(node.id) && 'on-path',
                    node.id === current.id && 'current',
                  )}
                />
                <text x={point.x} y={point.y - 2} textAnchor="middle" className="lw-rt-fn">{fn}</text>
                <text x={point.x} y={point.y + 10} textAnchor="middle" className="lw-rt-label">({node.arg})</text>
                {node.cached && <text x={point.x} y={point.y + NODE_H / 2 + 9} textAnchor="middle" className="lw-rt-tag">cached</text>}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="lw-action-row">
        <button type="button" className="lw-btn" onClick={() => setStep(Math.max(0, index - 1))} disabled={index === 0}><ChevronLeft size={12} /> back</button>
        <button type="button" className="lw-btn lw-btn-primary" onClick={() => setStep(Math.min(tree.nodes.length - 1, index + 1))} disabled={index >= tree.nodes.length - 1}>step <ChevronRight size={12} /></button>
        <button type="button" className="lw-btn" onClick={() => setStep(tree.nodes.length - 1)}>run all</button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStep(0)}><RotateCcw size={12} /> replay</button>
      </div>

      <div className="lw-stat-grid">
        <div className="lw-stat"><span>calls</span><b>{tree.nodes.length}</b></div>
        <div className="lw-stat"><span>distinct args</span><b>{tree.unique}</b></div>
        <div className="lw-stat"><span>max depth</span><b>{tree.maxDepth}</b></div>
        {memo
          ? <div className="lw-stat"><span>avoided</span><b>{avoided}</b></div>
          : <div className="lw-stat"><span>repeated</span><b>{repeats}</b></div>}
      </div>

      <StatusLine tone={current.cached ? 'good' : earlier > 0 && !memo ? 'warm' : 'info'}>{status}</StatusLine>
      <p className="lw-mono-hint">path: {pathLabel} · step {index + 1} / {tree.nodes.length}</p>

      <p className="lw-note">
        Colour marks the argument, so equal colours are the same subproblem. Naive fib(5) makes 15 calls for 6 distinct arguments; memoisation expands each argument once and turns later calls into O(1) cache hits, dropping the tree to 9 calls. fact(4) is a single path: every argument is distinct, so there is nothing to memoise.
      </p>
    </WidgetShell>
  );
}

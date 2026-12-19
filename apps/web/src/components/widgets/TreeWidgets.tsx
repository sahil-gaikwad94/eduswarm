import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type TreeNode = { value: number; left: TreeNode | null; right: TreeNode | null };

const PRESETS: Array<{ label: string; values: number[] }> = [
  { label: 'Balanced', values: [50, 30, 70, 20, 40, 60, 80] },
  { label: 'Sorted (worst BST)', values: [10, 20, 30, 40, 50, 60] },
  { label: 'Classic', values: [8, 3, 10, 1, 6, 14, 4, 7, 13] },
  { label: 'Heap build', values: [9, 4, 7, 1, 3, 6, 2] },
];

function bstInsert(root: TreeNode | null, value: number): TreeNode {
  if (!root) return { value, left: null, right: null };
  if (value < root.value) root.left = bstInsert(root.left, value);
  else if (value > root.value) root.right = bstInsert(root.right, value);
  return root;
}

function bstSearchPath(root: TreeNode | null, value: number): number[] {
  const path: number[] = [];
  let node = root;
  while (node) {
    path.push(node.value);
    if (value === node.value) break;
    node = value < node.value ? node.left : node.right;
  }
  return path;
}

function height(node: TreeNode | null): number {
  if (!node) return 0;
  return 1 + Math.max(height(node.left), height(node.right));
}

function traversal(node: TreeNode | null, order: 'in' | 'pre' | 'post' | 'level'): number[] {
  if (!node) return [];
  if (order === 'in') return [...traversal(node.left, order), node.value, ...traversal(node.right, order)];
  if (order === 'pre') return [node.value, ...traversal(node.left, order), ...traversal(node.right, order)];
  if (order === 'post') return [...traversal(node.left, order), ...traversal(node.right, order), node.value];
  const out: number[] = [];
  const queue = [node];
  while (queue.length) {
    const current = queue.shift()!;
    out.push(current.value);
    if (current.left) queue.push(current.left);
    if (current.right) queue.push(current.right);
  }
  return out;
}

function heapPush(heap: number[], value: number): { heap: number[]; path: number[] } {
  const next = [...heap, value];
  const path: number[] = [next.length - 1];
  let i = next.length - 1;
  while (i > 0) {
    const parent = Math.floor((i - 1) / 2);
    if (next[parent] >= next[i]) break;
    [next[parent], next[i]] = [next[i], next[parent]];
    i = parent;
    path.push(i);
  }
  return { heap: next, path };
}

function heapFrom(values: number[]): { heap: number[]; path: number[] } {
  let heap: number[] = [];
  let path: number[] = [];
  for (const value of values) {
    const out = heapPush(heap, value);
    heap = out.heap;
    path = out.path;
  }
  return { heap, path };
}

function heapTree(heap: number[], index = 0): TreeNode | null {
  if (index >= heap.length) return null;
  return { value: heap[index], left: heapTree(heap, 2 * index + 1), right: heapTree(heap, 2 * index + 2) };
}

function layout(root: TreeNode | null): { nodes: Array<{ id: number; value: number; x: number; y: number; parent?: number }>; edges: Array<[number, number]> } {
  const nodes: Array<{ id: number; value: number; x: number; y: number; parent?: number }> = [];
  let counter = 0;
  let nextId = 0;
  const walk = (node: TreeNode | null, depth: number, parent?: number) => {
    if (!node) return;
    const id = nextId++;
    walk(node.left, depth + 1, id);
    nodes.push({ id, value: node.value, x: counter++, y: depth, parent });
    walk(node.right, depth + 1, id);
  };
  walk(root, 0);
  const edges = nodes.filter((node) => node.parent !== undefined).map((node) => [node.parent!, node.id] as [number, number]);
  return { nodes, edges };
}

function TreeFigure({ root, highlight, tone, label, badges }: { root: TreeNode | null; highlight: Set<number>; tone: 'bst' | 'heap' | 'avl'; label: string; badges?: Map<number, string> }) {
  const { nodes, edges } = layout(root);
  const depth = nodes.reduce((max, node) => Math.max(max, node.y), 0);
  const treeWidth = (Math.max(2, nodes.length) - 1) * 46 + 48;
  const width = Math.max(320, treeWidth);
  const height = (depth + 1) * 52 + 16;
  const dx = 46;
  const dy = 52;
  const xOffset = (width - treeWidth) / 2 + 24;
  const pos = new Map(nodes.map((node) => [node.id, { x: xOffset + node.x * dx, y: 26 + node.y * dy }]));
  return (
    <div className="lw-tree-figure" aria-label={label}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        {edges.map(([from, to], i) => {
          const a = pos.get(from)!;
          const b = pos.get(to)!;
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="lw-tree-edge" />;
        })}
        {nodes.map((node) => {
          const p = pos.get(node.id)!;
          return (
            <g key={node.id}>
              <circle cx={p.x} cy={p.y} r={16} className={cx('lw-tree-node', tone, highlight.has(node.value) && 'hit')} />
              <text x={p.x} y={p.y + 4} textAnchor="middle" className="lw-tree-value">{node.value}</text>
              {badges?.has(node.value) && <text x={p.x + 19} y={p.y - 11} textAnchor="middle" className="lw-tree-badge">{badges.get(node.value)}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ================================================================ widget */

export function TreeLab({ spec }: { spec: WidgetSpec }) {
  const initial = PRESETS.find((preset) => preset.label.toLowerCase() === String(spec.preset || '').toLowerCase()) ?? PRESETS[0];
  const [values, setValues] = useState<number[]>(initial.values);
  const [query, setQuery] = useState<number | null>(initial.values[2]);
  const [candidate, setCandidate] = useState(45);

  const bst = useMemo(() => values.reduce<TreeNode | null>((root, value) => bstInsert(root, value), null), [values]);
  const heap = useMemo(() => heapFrom(values), [values]);
  const path = query === null ? [] : bstSearchPath(bst, query);
  const found = path.length > 0 && path[path.length - 1] === query;
  const bstHeight = height(bst);
  const ideal = Math.ceil(Math.log2(values.length + 1));
  const heapRoot = heapTree(heap.heap);

  return (
    <WidgetShell
      tag="trees"
      title="Grow a BST and a heap from the same data"
      subtitle="Insert the same values into both structures. The search tree's shape depends on insertion order; the heap is always complete and only keeps the parent-child order."
      onReset={() => { setValues(initial.values); setQuery(initial.values[2]); setCandidate(45); }}
    >
      <div className="lw-chip-row">
        {PRESETS.map((preset) => (
          <button key={preset.label} type="button" className={cx('lw-chip', values.join() === preset.values.join() && 'active')} onClick={() => { setValues(preset.values); setQuery(preset.values[2]); }}>
            {preset.label}
          </button>
        ))}
        <button type="button" className="lw-chip lw-chip-ghost" onClick={() => setValues([])}>clear</button>
      </div>
      <div className="lw-action-row">
        <div className="lw-field lw-num-field">
          <span className="lw-mini-label">value</span>
          <div className="lw-stepper">
            <button type="button" className="lw-mini-btn" onClick={() => setCandidate((v) => Math.max(1, v - 1))} aria-label="Decrease value"><Minus size={11} /></button>
            <b>{candidate}</b>
            <button type="button" className="lw-mini-btn" onClick={() => setCandidate((v) => Math.min(99, v + 1))} aria-label="Increase value"><Plus size={11} /></button>
          </div>
        </div>
        <button type="button" className="lw-btn lw-btn-primary" onClick={() => { if (!values.includes(candidate)) setValues((current) => [...current, candidate]); }}>insert {candidate}</button>
        <button type="button" className="lw-btn" onClick={() => setQuery(candidate)}>search {candidate}</button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setValues((current) => current.slice(0, -1))} disabled={!values.length}>undo</button>
      </div>
      <div className="lw-tree-grid">
        <div className="lw-tree-card">
          <header><b>Binary search tree</b><span>height {bstHeight} · ideal ⌈log₂(n+1)⌉ = {ideal}</span></header>
          <TreeFigure root={bst} highlight={new Set(path)} tone="bst" label="Binary search tree" />
          <p className="lw-mono-hint">search {query ?? '–'}: {path.length ? path.join(' → ') : '–'} {found ? '· found' : query !== null ? '· not found' : ''}</p>
          <div className="lw-traversals">
            <span>in-order (sorted): {traversal(bst, 'in').join(' ')}</span>
            <span>pre-order: {traversal(bst, 'pre').join(' ')}</span>
            <span>post-order: {traversal(bst, 'post').join(' ')}</span>
            <span>level-order: {traversal(bst, 'level').join(' ')}</span>
          </div>
        </div>
        <div className="lw-tree-card">
          <header><b>Max-heap</b><span>height {Math.floor(Math.log2(Math.max(1, heap.heap.length)))} · complete</span></header>
          <TreeFigure root={heapRoot} highlight={new Set(heap.path.map((i) => heap.heap[i]))} tone="heap" label="Max-heap" />
          <div className="lw-heap-array" aria-label="Heap array">
            {heap.heap.map((value, i) => (
              <span key={i} className={cx('lw-heap-cell', heap.path.includes(i) && 'hit')}><small>{i}</small>{value}</span>
            ))}
          </div>
          <p className="lw-mono-hint">parent of i = ⌊(i−1)/2⌋ · children 2i+1, 2i+2 · root {heap.heap[0] ?? '–'} is the maximum</p>
        </div>
      </div>
      <StatusLine tone={bstHeight <= ideal ? 'good' : 'warm'}>
        {bstHeight <= ideal
          ? 'The BST is balanced: its height is at most the ideal. A heap is always complete, so its height is ⌊log₂ n⌋ regardless of values.'
          : `The BST is skewed: height ${bstHeight} versus the ideal ${ideal}. Inserting sorted data into a plain BST is the classic worst case; AVL/red-black trees rebalance. The heap does not care about order for shape, only for the parent ≥ child rule.`}
      </StatusLine>
      <p className="lw-note">BST: left subtree &lt; node &lt; right subtree, so in-order is sorted and search is O(height). Heap: complete shape plus parent ≥ children, so the max is at the root and insert/extract are O(log n). A heap is not sorted: only the root is guaranteed extremal.</p>
    </WidgetShell>
  );
}

/* ================================================================== AVL */

type AvlNode = { value: number; left: AvlNode | null; right: AvlNode | null; height: number };

const avlHeight = (node: AvlNode | null): number => (node ? node.height : 0);
const avlUpdate = (node: AvlNode) => { node.height = 1 + Math.max(avlHeight(node.left), avlHeight(node.right)); };
const avlBalance = (node: AvlNode): number => avlHeight(node.left) - avlHeight(node.right);

function rotateRight(y: AvlNode): AvlNode {
  const x = y.left!;
  y.left = x.right;
  x.right = y;
  avlUpdate(y);
  avlUpdate(x);
  return x;
}

function rotateLeft(x: AvlNode): AvlNode {
  const y = x.right!;
  x.right = y.left;
  y.left = x;
  avlUpdate(x);
  avlUpdate(y);
  return y;
}

function avlInsert(node: AvlNode | null, value: number, log: string[]): AvlNode {
  if (!node) return { value, left: null, right: null, height: 1 };
  if (value < node.value) node.left = avlInsert(node.left, value, log);
  else if (value > node.value) node.right = avlInsert(node.right, value, log);
  else return node;
  avlUpdate(node);
  const bf = avlBalance(node);
  if (bf > 1 && value < node.left!.value) { log.push(`LL at ${node.value} (bf ${bf}) → rotate right`); return rotateRight(node); }
  if (bf < -1 && value > node.right!.value) { log.push(`RR at ${node.value} (bf ${bf}) → rotate left`); return rotateLeft(node); }
  if (bf > 1 && value > node.left!.value) { log.push(`LR at ${node.value} (bf ${bf}) → rotate left on ${node.left!.value}, then right`); node.left = rotateLeft(node.left!); return rotateRight(node); }
  if (bf < -1 && value < node.right!.value) { log.push(`RL at ${node.value} (bf ${bf}) → rotate right on ${node.right!.value}, then left`); node.right = rotateRight(node.right!); return rotateLeft(node); }
  return node;
}

function avlToTree(node: AvlNode | null): TreeNode | null {
  return node ? { value: node.value, left: avlToTree(node.left), right: avlToTree(node.right) } : null;
}

function avlBadges(node: AvlNode | null, map = new Map<number, string>()): Map<number, string> {
  if (!node) return map;
  const bf = avlBalance(node);
  map.set(node.value, bf > 0 ? `+${bf}` : String(bf));
  avlBadges(node.left, map);
  avlBadges(node.right, map);
  return map;
}

const AVL_PRESETS: Array<{ label: string; values: number[] }> = [
  { label: 'LR case', values: [30, 10, 20] },
  { label: 'RR case', values: [10, 20, 30] },
  { label: 'RL case', values: [10, 30, 20] },
  { label: 'LL case', values: [30, 20, 10] },
  { label: 'Mixed', values: [50, 30, 70, 20, 40, 60, 80, 10] },
];

export function AvlLab({ spec }: { spec: WidgetSpec }) {
  const initial = AVL_PRESETS.find((preset) => preset.label.toLowerCase().replace(/\s+/g, '-') === String(spec.preset || '').toLowerCase()) ?? AVL_PRESETS[0];
  const [values, setValues] = useState<number[]>(initial.values);
  const [candidate, setCandidate] = useState(25);
  const built = useMemo(() => {
    let root: AvlNode | null = null;
    const log: string[] = [];
    for (const value of values) root = avlInsert(root, value, log);
    return { root, log };
  }, [values]);
  const height = avlHeight(built.root);
  const ideal = Math.ceil(Math.log2(values.length + 1));
  const lastRotation = built.log[built.log.length - 1];

  return (
    <WidgetShell
      tag="AVL"
      title="Rotate the moment it tilts"
      subtitle="Each insertion rebalances on the way back up: a node whose balance factor leaves −1, 0, 1 triggers one of four rotations. Badges show the balance factor."
      onReset={() => { setValues(initial.values); setCandidate(25); }}
    >
      <div className="lw-chip-row">
        {AVL_PRESETS.map((preset) => (
          <button key={preset.label} type="button" className={cx('lw-chip', values.join() === preset.values.join() && 'active')} onClick={() => setValues(preset.values)}>{preset.label}</button>
        ))}
      </div>
      <div className="lw-action-row">
        <div className="lw-field lw-num-field">
          <span className="lw-mini-label">value</span>
          <div className="lw-stepper">
            <button type="button" className="lw-mini-btn" onClick={() => setCandidate((v) => Math.max(1, v - 1))} aria-label="Decrease value"><Minus size={11} /></button>
            <b>{candidate}</b>
            <button type="button" className="lw-mini-btn" onClick={() => setCandidate((v) => Math.min(99, v + 1))} aria-label="Increase value"><Plus size={11} /></button>
          </div>
        </div>
        <button type="button" className="lw-btn lw-btn-primary" onClick={() => { if (!values.includes(candidate)) setValues((current) => [...current, candidate]); }}>insert {candidate}</button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setValues((current) => current.slice(0, -1))} disabled={!values.length}>undo</button>
      </div>
      <TreeFigure root={avlToTree(built.root)} highlight={new Set()} tone="avl" label="AVL tree with balance factors" badges={avlBadges(built.root)} />
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>nodes</span><b>{values.length}</b></div>
        <div className="lw-stat"><span>height</span><b>{height}</b></div>
        <div className="lw-stat"><span>ideal</span><b>{ideal}</b></div>
        <div className="lw-stat"><span>rotations so far</span><b>{built.log.length}</b></div>
      </div>
      <StatusLine tone={height <= ideal + 1 ? 'good' : 'warm'}>
        {values.length < 2
          ? 'Insert a few values (or pick a preset) to see the rotations.'
          : lastRotation
            ? `Last rotation: ${lastRotation}. Height ${height} versus ideal ${ideal}: the AVL invariant keeps it within a constant of optimal.`
            : `No rotation needed for this insertion: every balance factor already lies in −1..1 (height ${height}, ideal ${ideal}).`}
      </StatusLine>
      <p className="lw-note">Four cases at the unbalanced node: LL (left-left) → one right rotation; RR → one left; LR → left on the child then right on the node; RL → right then left. Insertion needs at most one rebalancing (single or double rotation); deletion can cascade upward.</p>
    </WidgetShell>
  );
}

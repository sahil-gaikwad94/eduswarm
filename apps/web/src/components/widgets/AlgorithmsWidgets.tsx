import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ sorting */

type SortAlgo = 'bubble' | 'insertion' | 'selection';
type SortFrame = { array: number[]; active: number[]; sorted: number[]; comparisons: number; swaps: number; note: string };

function sortFrames(input: number[], algo: SortAlgo): SortFrame[] {
  const a = input.slice();
  const frames: SortFrame[] = [];
  let comparisons = 0;
  let swaps = 0;
  const push = (active: number[], sorted: number[], note: string) => {
    frames.push({ array: a.slice(), active, sorted, comparisons, swaps, note });
  };
  if (algo === 'bubble') {
    for (let end = a.length - 1; end > 0; end -= 1) {
      let swapped = false;
      for (let j = 0; j < end; j += 1) {
        comparisons += 1;
        push([j, j + 1], Array.from({ length: a.length - end }, (_, k) => a.length - 1 - k), `Compare a[${j}] = ${a[j]} with a[${j + 1}] = ${a[j + 1]}.`);
        if (a[j] > a[j + 1]) {
          [a[j], a[j + 1]] = [a[j + 1], a[j]];
          swaps += 1;
          swapped = true;
          push([j, j + 1], Array.from({ length: a.length - end }, (_, k) => a.length - 1 - k), `${a[j + 1]} > ${a[j]}, so swap. The largest remaining value bubbles to the end.`);
        }
      }
      if (!swapped) break;
    }
  } else if (algo === 'insertion') {
    for (let i = 1; i < a.length; i += 1) {
      const key = a[i];
      let j = i - 1;
      push([i], Array.from({ length: i }, (_, k) => k), `Take key = ${key} and grow the sorted prefix a[0..${i - 1}].`);
      while (j >= 0) {
        comparisons += 1;
        push([j, j + 1], Array.from({ length: i }, (_, k) => k), `Compare ${a[j]} with key ${key}.`);
        if (a[j] <= key) break;
        a[j + 1] = a[j];
        swaps += 1;
        j -= 1;
        push([j + 1], Array.from({ length: i }, (_, k) => k), `Shift ${a[j + 2]} right to make room for ${key}.`);
      }
      a[j + 1] = key;
      push([j + 1], Array.from({ length: i + 1 }, (_, k) => k), `Place ${key} at index ${j + 1}. The prefix is sorted again.`);
    }
  } else {
    for (let i = 0; i < a.length - 1; i += 1) {
      let min = i;
      for (let j = i + 1; j < a.length; j += 1) {
        comparisons += 1;
        push([min, j], Array.from({ length: i }, (_, k) => k), `Compare current minimum ${a[min]} with a[${j}] = ${a[j]}.`);
        if (a[j] < a[min]) min = j;
      }
      if (min !== i) {
        [a[i], a[min]] = [a[min], a[i]];
        swaps += 1;
      }
      push([i, min], Array.from({ length: i + 1 }, (_, k) => k), `Put the smallest remaining value ${a[i]} at index ${i}.`);
    }
  }
  push([], a.map((_, i) => i), 'Sorted. Notice how many comparisons and swaps the algorithm spent to get here.');
  return frames;
}

const SORT_INPUT = [5, 2, 9, 1, 6, 3];

export function SortLab({ spec }: { spec: WidgetSpec }) {
  const allowed: SortAlgo[] = ['bubble', 'insertion', 'selection'];
  const initial = allowed.includes(spec.algo as SortAlgo) ? (spec.algo as SortAlgo) : 'bubble';
  const [algo, setAlgo] = useState<SortAlgo>(initial);
  const [step, setStep] = useState(0);
  const frames = useMemo(() => sortFrames(SORT_INPUT, algo), [algo]);
  const frame = frames[Math.min(step, frames.length - 1)];
  const max = Math.max(...frame.array);
  const last = step >= frames.length - 1;
  const change = (value: SortAlgo) => { setAlgo(value); setStep(0); };

  return (
    <WidgetShell
      tag="sorting"
      title="Watch comparisons and swaps move the bars"
      subtitle="All three algorithms sort the same six numbers in place. Step through them and compare how much work each one does."
      onReset={() => setStep(0)}
    >
      <Seg label="Sorting algorithm" value={algo} options={[{ value: 'bubble', label: 'Bubble' }, { value: 'insertion', label: 'Insertion' }, { value: 'selection', label: 'Selection' }]} onChange={change} />
      <div className="lw-sort-bars" aria-label={`Array ${frame.array.join(', ')}`}>
        {frame.array.map((value, i) => (
          <div key={i} className={cx('lw-sort-col', frame.active.includes(i) && 'active', frame.sorted.includes(i) && 'sorted')}>
            <span className="lw-sort-value">{value}</span>
            <div className="lw-sort-bar" style={{ height: `${18 + (value / max) * 74}px` }} />
            <small>{i}</small>
          </div>
        ))}
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))} disabled={last}>Next step</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(frames.length - 1)} disabled={last}>Finish</button>
      </div>
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>comparisons</span><b>{frame.comparisons}</b></div>
        <div className="lw-stat"><span>swaps / shifts</span><b>{frame.swaps}</b></div>
        <div className="lw-stat"><span>step</span><b>{step + 1}/{frames.length}</b></div>
      </div>
      <StatusLine tone={last ? 'good' : 'info'}>{frame.note}</StatusLine>
      <p className="lw-note">Bubble and insertion sort stop early on nearly sorted data (best case O(n)); selection sort always scans the rest of the array, so it always makes about n(n−1)/2 comparisons but at most n−1 swaps. All three are O(n²) in the worst case and in-place.</p>
    </WidgetShell>
  );
}

/* ================================================================ growth */

function growthRows(n: number) {
  const log = Math.log2(Math.max(2, n));
  return [
    { name: 'log₂ n', value: log, tone: 'a' },
    { name: 'n', value: n, tone: 'b' },
    { name: 'n log₂ n', value: n * log, tone: 'c' },
    { name: 'n²', value: n * n, tone: 'd' },
    { name: '2ⁿ', value: n > 50 ? 1e15 : 2 ** n, tone: 'e' },
  ];
}

export function GrowthLab({ spec }: { spec: WidgetSpec }) {
  const start = typeof spec.n === 'number' ? Math.max(2, Math.min(64, Math.round(spec.n))) : 16;
  const [n, setN] = useState(start);
  const rows = growthRows(n);
  const max = Math.max(...rows.map((row) => row.value));
  return (
    <WidgetShell tag="growth" title="How fast does work grow?" subtitle="Move n and compare the exact number of steps each function predicts. Bars use a logarithmic scale so even 2ⁿ stays visible." onReset={() => setN(start)}>
      <label className="lw-slider-row">
        <span>input size n</span>
        <input className="lw-range" type="range" min={2} max={64} value={n} onChange={(event) => setN(Number(event.target.value))} />
        <b>{n}</b>
      </label>
      <div className="lw-growth-list">
        {rows.map((row) => (
          <div key={row.name} className="lw-growth-row">
            <span className="lw-growth-name">{row.name}</span>
            <div className="lw-growth-track"><i className={row.tone} style={{ width: `${Math.max(4, (Math.log10(1 + row.value) / Math.log10(1 + max)) * 100)}%` }} /></div>
            <b className="lw-growth-value">{row.value >= 1e12 ? `${(row.value / 1e12).toFixed(1)}T` : Math.round(row.value).toLocaleString()}</b>
          </div>
        ))}
      </div>
      <StatusLine tone="info">At n = {n}, doubling the input multiplies n² work by 4 and 2ⁿ work by a factor of 2ⁿ — exponential growth is why brute-force search is hopeless beyond small inputs.</StatusLine>
      <p className="lw-note">Big-O describes the shape of growth, not a stopwatch reading: constants and lower-order terms are dropped. For large n, log n &lt; n &lt; n log n &lt; n² &lt; n³ &lt; 2ⁿ &lt; n!.</p>
    </WidgetShell>
  );
}

/* ================================================================ DP grid */

type DpMode = 'lcs' | 'edit';

function dpTable(a: string, b: string, mode: DpMode): { table: number[][]; note: string; path: Array<[number, number]> } {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const table = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
  for (let i = 1; i < rows; i += 1) table[i][0] = mode === 'edit' ? i : 0;
  for (let j = 1; j < cols; j += 1) table[0][j] = mode === 'edit' ? j : 0;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      if (a[i - 1] === b[j - 1]) table[i][j] = table[i - 1][j - 1] + 1;
      else if (mode === 'lcs') table[i][j] = Math.max(table[i - 1][j], table[i][j - 1]);
      else table[i][j] = 1 + Math.min(table[i - 1][j - 1], table[i - 1][j], table[i][j - 1]);
    }
  }
  const path: Array<[number, number]> = [];
  let i = a.length;
  let j = b.length;
  while (i > 0 && j > 0) {
    path.push([i, j]);
    if (a[i - 1] === b[j - 1]) { i -= 1; j -= 1; }
    else if (mode === 'lcs') {
      if (table[i - 1][j] >= table[i][j - 1]) i -= 1; else j -= 1;
    } else if (table[i][j] === 1 + table[i - 1][j - 1]) { i -= 1; j -= 1; }
    else if (table[i][j] === 1 + table[i - 1][j]) i -= 1;
    else j -= 1;
  }
  return { table, path, note: mode === 'lcs' ? 'LCS fills each cell from the left, above, and diagonal: match → diagonal + 1, mismatch → larger of left and above.' : 'Edit distance uses unit cost: match → diagonal, mismatch → 1 + minimum of diagonal (replace), above (delete), left (insert).' };
}

export function DpLab({ spec }: { spec: WidgetSpec }) {
  const initial: DpMode = spec.variant === 'edit' ? 'edit' : 'lcs';
  const [mode, setMode] = useState<DpMode>(initial);
  const a = mode === 'lcs' ? 'ABCBDAB' : 'kitten';
  const b = mode === 'lcs' ? 'BDCABA' : 'sitting';
  const { table, note, path } = useMemo(() => dpTable(a, b, mode), [mode]);
  const cells: Array<{ i: number; j: number }> = [];
  for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) cells.push({ i, j });
  const [step, setStep] = useState(cells.length);
  const visible = new Set(cells.slice(0, step).map((cell) => `${cell.i},${cell.j}`));
  const pathSet = new Set(path.map(([i, j]) => `${i},${j}`));
  const last = step >= cells.length;
  const current = cells[Math.max(0, step - 1)];

  return (
    <WidgetShell
      tag="DP table"
      title="Fill the table, then read the answer back"
      subtitle="Every cell is one smaller subproblem. Step through cell by cell and see how the recurrence uses only cells that are already known."
      onReset={() => { setMode(initial); setStep(cells.length); }}
    >
      <div className="lw-action-row">
        <Seg label="Problem" value={mode} options={[{ value: 'lcs', label: 'Longest common subsequence' }, { value: 'edit', label: 'Edit distance' }]} onChange={(value) => { setMode(value); setStep(0); }} />
        <span className="lw-mono-hint">A = “{a}” · B = “{b}”</span>
      </div>
      <div className="lw-table-wrap">
        <table className="lw-table lw-dp-table">
          <thead>
            <tr><th> </th><th>ε</th>{b.split('').map((ch, j) => <th key={j}>{ch}</th>)}</tr>
          </thead>
          <tbody>
            {Array.from({ length: a.length + 1 }, (_, i) => (
              <tr key={i}>
                <th>{i === 0 ? 'ε' : a[i - 1]}</th>
                {Array.from({ length: b.length + 1 }, (_, j) => {
                  const shown = i === 0 || j === 0 || visible.has(`${i},${j}`);
                  const isCurrent = current && current.i === i && current.j === j && !last;
                  return <td key={j} className={cx(shown && 'hit', pathSet.has(`${i},${j}`) && step === cells.length && 'trace', isCurrent && 'focus')}>{shown ? table[i][j] : '·'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(cells.length, s + 1))} disabled={last}>Next cell</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(cells.length)} disabled={last}>Fill all</button>
      </div>
      <StatusLine tone={last ? 'good' : 'info'}>
        {last
          ? `${mode === 'lcs' ? 'Longest common subsequence' : 'Minimum edit distance'} = ${table[a.length][b.length]}. The highlighted cells show one valid traceback path.`
          : `Cell (${current?.i}, ${current?.j}) compares A[${(current?.i ?? 1) - 1}] = ${a[(current?.i ?? 1) - 1]} with B[${(current?.j ?? 1) - 1}] = ${b[(current?.j ?? 1) - 1]}.`}
      </StatusLine>
      <p className="lw-note">{note} Time and space are both O(|A|·|B|); the traceback reads the answer by walking from bottom-right back to an edge.</p>
    </WidgetShell>
  );
}

/* ================================================================ greedy */

type Activity = { name: string; start: number; end: number };
const ACTIVITIES: Activity[] = [
  { name: 'A1', start: 1, end: 4 }, { name: 'A2', start: 3, end: 5 }, { name: 'A3', start: 0, end: 6 },
  { name: 'A4', start: 5, end: 7 }, { name: 'A5', start: 3, end: 9 }, { name: 'A6', start: 8, end: 11 },
  { name: 'A7', start: 8, end: 12 }, { name: 'A8', start: 2, end: 14 }, { name: 'A9', start: 12, end: 16 },
];

export function GreedyLab({ spec }: { spec: WidgetSpec }) {
  const sorted = useMemo(() => ACTIVITIES.slice().sort((x, y) => x.end - y.end || x.start - y.start), []);
  const [step, setStep] = useState(0);
  const chosen: string[] = [];
  let lastEnd = -1;
  const decisions: Array<{ activity: Activity; take: boolean; why: string }> = [];
  for (const activity of sorted) {
    const take = activity.start >= lastEnd;
    decisions.push({ activity, take, why: take ? `starts at ${activity.start} ≥ last end ${lastEnd < 0 ? '−∞' : lastEnd}` : `starts at ${activity.start} < last end ${lastEnd}` });
    if (take) { chosen.push(activity.name); lastEnd = activity.end; }
  }
  const shown = decisions.slice(0, step);
  const selected = shown.filter((d) => d.take).map((d) => d.activity.name);
  const last = step >= decisions.length;
  const current = step > 0 ? decisions[step - 1] : null;
  const maxCount = chosen.length;
  const _spec = spec;
  return (
    <WidgetShell
      tag="greedy"
      title="Earliest finish wins: activity selection"
      subtitle="Each bar is a class with a start and end time. The greedy rule sorts by end time and accepts the next class that starts after the last accepted one ends."
      onReset={() => setStep(0)}
      >
      <div className="lw-array">
        {sorted.map((activity) => {
          const isChosen = selected.includes(activity.name);
          const isCurrent = current?.activity.name === activity.name;
          return <span key={activity.name} className={cx('lw-cell', isChosen && 'hit', isCurrent && 'focus')}>{activity.name} ({activity.start}–{activity.end})</span>;
        })}
      </div>
      <div className="lw-gantt-track" aria-label="Activity intervals">
        {sorted.map((activity) => (
          <div key={activity.name} className={cx('lw-gantt-line', selected.includes(activity.name) && 'take', current?.activity.name === activity.name && 'focus')} style={{ left: `${(activity.start / 18) * 100}%`, width: `${((activity.end - activity.start) / 18) * 100}%` }}>
            <span>{activity.name}</span>
          </div>
        ))}
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(decisions.length, s + 1))} disabled={last}>Next decision</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(decisions.length)} disabled={last}>Finish</button>
      </div>
      <StatusLine tone={last ? 'good' : current?.take ? 'good' : 'warm'}>
        {current ? `${current.activity.name}: ${current.take ? 'TAKE' : 'SKIP'} because it ${current.why}.` : 'Press “Next decision” to inspect the earliest ending activity first.'}
      </StatusLine>
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>accepted so far</span><b>{selected.length}</b></div>
        <div className="lw-stat"><span>optimal maximum</span><b>{maxCount}</b></div>
        <div className="lw-stat"><span>step</span><b>{step}/{decisions.length}</b></div>
      </div>
      <p className="lw-note">Why it works: the earliest-finishing activity leaves at least as much room for later activities as any other choice. An exchange argument swaps the first activity of an optimal solution for this one without reducing the count. Greedy fails when choices have different values (use weighted DP) or when a local choice can hurt the future (like general knapsack).</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ MST / SSSP */

type GraphMode = 'mst' | 'dijkstra';
type Edge = [number, number, number];
const NODES = ['A', 'B', 'C', 'D', 'E'];
const NODE_POS = [{ x: 60, y: 96 }, { x: 150, y: 30 }, { x: 240, y: 70 }, { x: 230, y: 170 }, { x: 100, y: 170 }];
const EDGES: Edge[] = [[0, 1, 2], [0, 2, 3], [1, 2, 1], [1, 3, 4], [2, 3, 5], [3, 4, 6], [2, 4, 7]];

type GraphFrame = { chosen: Edge[]; visited: number[]; note: string; dist?: number[] };

function mstFrames(algorithm: 'prim' | 'kruskal'): GraphFrame[] {
  const frames: GraphFrame[] = [];
  if (algorithm === 'prim') {
    const visited = new Set<number>([0]);
    const chosen: Edge[] = [];
    frames.push({ chosen: [], visited: [...visited], note: 'Start Prim at A. The tree grows by adding the cheapest edge from a visited vertex to an unvisited one.' });
    while (visited.size < NODES.length) {
      let best: Edge | null = null;
      for (const edge of EDGES) {
        const [u, v, w] = edge;
        const crossing = (visited.has(u) && !visited.has(v)) || (visited.has(v) && !visited.has(u));
        if (crossing && (!best || w < best[2])) best = edge;
      }
      if (!best) break;
      const [u, v, w] = best;
      const next = visited.has(u) ? v : u;
      visited.add(next);
      chosen.push(best);
      frames.push({ chosen: chosen.slice(), visited: [...visited], note: `Add lightest crossing edge ${NODES[u]}–${NODES[v]} (weight ${w}); ${NODES[next]} joins the tree.` });
    }
    frames.push({ chosen: chosen.slice(), visited: [...visited], note: `Done. Total MST weight = ${chosen.reduce((sum, edge) => sum + edge[2], 0)} across ${chosen.length} edges.` });
  } else {
    const parent = NODES.map((_, i) => i);
    const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const chosen: Edge[] = [];
    frames.push({ chosen: [], visited: [], note: 'Sort all edges by weight, then scan from cheapest to most expensive.' });
    for (const edge of EDGES.slice().sort((a, b) => a[2] - b[2])) {
      const [u, v, w] = edge;
      if (find(u) !== find(v)) {
        parent[find(u)] = find(v);
        chosen.push(edge);
        frames.push({ chosen: chosen.slice(), visited: [], note: `Edge ${NODES[u]}–${NODES[v]} (${w}) joins two different components, so keep it.` });
      } else {
        frames.push({ chosen: chosen.slice(), visited: [], note: `Edge ${NODES[u]}–${NODES[v]} (${w}) would create a cycle, so skip it.` });
      }
    }
    frames.push({ chosen: chosen.slice(), visited: [], note: `Done. Total MST weight = ${chosen.reduce((sum, edge) => sum + edge[2], 0)}. Kruskal stops naturally after n − 1 accepted edges.` });
  }
  return frames;
}

function dijkstraFrames(): GraphFrame[] {
  const dist = NODES.map((_, i) => (i === 0 ? 0 : Infinity));
  const done = new Set<number>();
  const chosen: Edge[] = [];
  const frames: GraphFrame[] = [{ chosen: [], visited: [], dist: dist.slice(), note: 'Start at A with distances A = 0 and every other vertex = ∞.' }];
  while (done.size < NODES.length) {
    let u = -1;
    for (let i = 0; i < NODES.length; i += 1) if (!done.has(i) && (u === -1 || dist[i] < dist[u])) u = i;
    if (u === -1 || dist[u] === Infinity) break;
    done.add(u);
    frames.push({ chosen: chosen.slice(), visited: [...done], dist: dist.slice(), note: `Settle ${NODES[u]} at distance ${dist[u]}. Its shortest distance is now final.` });
    for (const [x, y, w] of EDGES) {
      const v = x === u ? y : y === u ? x : -1;
      if (v < 0 || done.has(v)) continue;
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        chosen.push([u, v, w]);
        frames.push({ chosen: chosen.slice(), visited: [...done], dist: dist.slice(), note: `Relax ${NODES[u]}–${NODES[v]}: new tentative distance of ${NODES[v]} is ${dist[v]}.` });
      }
    }
  }
  frames.push({ chosen: chosen.slice(), visited: [...done], dist: dist.slice(), note: `Done. Shortest distances from A: ${NODES.map((name, i) => `${name}=${Number.isFinite(dist[i]) ? dist[i] : '∞'}`).join(', ')}.` });
  return frames;
}

export function GraphAlgoLab({ spec }: { spec: WidgetSpec }) {
  const initialMode: GraphMode = spec.variant === 'dijkstra' ? 'dijkstra' : 'mst';
  const initialAlgo = spec.algorithm === 'kruskal' ? 'kruskal' : 'prim';
  const [mode, setMode] = useState<GraphMode>(initialMode);
  const [algo, setAlgo] = useState<'prim' | 'kruskal'>(initialAlgo);
  const frames = useMemo(() => (mode === 'dijkstra' ? dijkstraFrames() : mstFrames(algo)), [mode, algo]);
  const [step, setStep] = useState(0);
  const frame = frames[Math.min(step, frames.length - 1)];
  const selected = new Set(frame.chosen.map(([u, v]) => `${Math.min(u, v)}-${Math.max(u, v)}`));
  const visited = new Set(frame.visited);
  const last = step >= frames.length - 1;
  const resetState = () => setStep(0);
  const pickMode = (value: GraphMode) => { setMode(value); setStep(0); };
  const pickAlgo = (value: 'prim' | 'kruskal') => { setAlgo(value); setStep(0); };

  return (
    <WidgetShell
      tag={mode === 'mst' ? 'minimum spanning tree' : 'shortest paths'}
      title={mode === 'mst' ? 'Connect every vertex for the least total weight' : 'Settle the nearest vertex first'}
      subtitle="One weight-5 graph, two classic algorithms. MST chooses edges for a spanning tree; Dijkstra finds shortest path distances from A. They answer different questions."
      onReset={resetState}
    >
      <div className="lw-action-row">
        <Seg label="Problem" value={mode} options={[{ value: 'mst', label: 'MST' }, { value: 'dijkstra', label: 'Dijkstra from A' }]} onChange={pickMode} />
        {mode === 'mst' && <Seg label="MST algorithm" value={algo} options={[{ value: 'prim', label: 'Prim' }, { value: 'kruskal', label: 'Kruskal' }]} onChange={pickAlgo} />}
      </div>
      <div className="lw-lab-panels">
        <div className="lw-panel">
          <svg className="lw-graph-svg" viewBox="0 0 300 210" role="img" aria-label="Weighted graph with five vertices">
            {EDGES.map(([u, v, w]) => {
              const key = `${Math.min(u, v)}-${Math.max(u, v)}`;
              const active = selected.has(key);
              return (
                <g key={key}>
                  <line x1={NODE_POS[u].x} y1={NODE_POS[u].y} x2={NODE_POS[v].x} y2={NODE_POS[v].y} className={cx('lw-ga-edge', active && 'active')} />
                  <text x={(NODE_POS[u].x + NODE_POS[v].x) / 2} y={(NODE_POS[u].y + NODE_POS[v].y) / 2 - 5} textAnchor="middle" className="lw-ga-weight">{w}</text>
                </g>
              );
            })}
            {NODES.map((name, i) => (
              <g key={name}>
                <circle cx={NODE_POS[i].x} cy={NODE_POS[i].y} r={18} className={cx('lw-ga-node', visited.has(i) && 'visited')} />
                <text x={NODE_POS[i].x} y={NODE_POS[i].y + 4} textAnchor="middle" className="lw-ga-node-label">{name}</text>
                {frame.dist && <text x={NODE_POS[i].x} y={NODE_POS[i].y - 24} textAnchor="middle" className="lw-ga-dist">{Number.isFinite(frame.dist[i]) ? frame.dist[i] : '∞'}</text>}
              </g>
            ))}
          </svg>
          <div className="lw-legend">
            {NODES.map((name, i) => frame.dist ? <span key={name}>{name} = {Number.isFinite(frame.dist[i]) ? frame.dist[i] : '∞'}</span> : null)}
          </div>
        </div>
        <div className="lw-panel">
          <div className="lw-panel-head"><b>{mode === 'mst' ? 'Accepted edges' : 'Relaxed edges'}</b><span className="lw-mono-hint">{frame.chosen.length}</span></div>
          <div className="lw-array">
            {frame.chosen.length === 0
              ? <span className="lw-lab-empty">none yet</span>
              : frame.chosen.map(([u, v, w], i) => <span key={i} className="lw-cell hit">{NODES[u]}–{NODES[v]} ({w})</span>)}
          </div>
          <div className="lw-stat-grid lw-stat-grid-tight">
            <div className="lw-stat"><span>edges in tree/relaxed</span><b>{frame.chosen.length}</b></div>
            <div className="lw-stat"><span>step</span><b>{step + 1}/{frames.length}</b></div>
          </div>
        </div>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))} disabled={last}>Next step</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(frames.length - 1)} disabled={last}>Finish</button>
      </div>
      <StatusLine tone={last ? 'good' : 'info'}>{frame.note}</StatusLine>
      <p className="lw-note">Dijkstra needs non-negative weights: once the nearest unsettled vertex is chosen, no later path can undercut it. Prim and Kruskal both build an MST; Prim grows one tree from a start vertex, Kruskal merges components by sorted edges with a disjoint-set structure. The MST is not generally a shortest-path tree.</p>
    </WidgetShell>
  );
}

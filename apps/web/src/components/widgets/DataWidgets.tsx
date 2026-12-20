import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ relational algebra */

type Table = { name: string; cols: string[]; rows: string[][] };
const STUDENTS: Table = {
  name: 'Students', cols: ['sid', 'name', 'dept'],
  rows: [['1', 'Asha', 'CS'], ['2', 'Bilal', 'ME'], ['3', 'Chen', 'CS'], ['4', 'Dina', 'EE']],
};
const ENROLLS: Table = {
  name: 'Enrolls', cols: ['sid', 'course', 'grade'],
  rows: [['1', 'DBMS', 'A'], ['2', 'DBMS', 'B'], ['3', 'OS', 'A'], ['3', 'DBMS', 'B']],
};

function TableView({ table }: { table: Table }) {
  return (
    <div className="lw-table-wrap">
      <table className="lw-table">
        <thead><tr><th>{table.name}</th>{table.cols.map((col) => <th key={col}>{col}</th>)}</tr></thead>
        <tbody>{table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className={cx(j === 0 && 'hit')}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function RelationalAlgebraLab({ spec }: { spec: WidgetSpec }) {
  const [op, setOp] = useState<'select' | 'project' | 'join' | 'difference'>('select');
  const _spec = spec;
  const result: Table = useMemo(() => {
    if (op === 'select') return { name: 'σ dept = CS (Students)', cols: STUDENTS.cols, rows: STUDENTS.rows.filter((row) => row[2] === 'CS') };
    if (op === 'project') return { name: 'π name, dept (Students)', cols: ['name', 'dept'], rows: STUDENTS.rows.map((row) => [row[1], row[2]]) };
    if (op === 'join') {
      return {
        name: 'Students ⋈ Enrolls', cols: ['sid', 'name', 'dept', 'course', 'grade'],
        rows: STUDENTS.rows.flatMap((s) => ENROLLS.rows.filter((e) => e[0] === s[0]).map((e) => [s[0], s[1], s[2], e[1], e[2]])),
      };
    }
    return { name: 'π sid (Enrolls) − π sid (CS Students)', cols: ['sid'], rows: ENROLLS.rows.filter((e, i, rows) => rows.findIndex((x) => x[0] === e[0]) === i && !STUDENTS.rows.some((s) => s[0] === e[0] && s[2] === 'CS')).map((e) => [e[0]]) };
  }, [op]);
  const formulas: Record<string, string> = {
    select: 'σ_condition(R): keep only the rows where condition is true. No columns are removed.',
    project: 'π_columns(R): keep only the listed columns and remove duplicate result rows.',
    join: 'R ⋈ S: match rows where the common attribute sid is equal, then merge them into one wider row.',
    difference: 'R − S: rows in R that do not also appear in S. Both inputs must be union-compatible (same number and types of columns).',
  };
  return (
    <WidgetShell tag="relational algebra" title="Query tables without touching SQL" subtitle="Relational algebra is the maths behind every SQL query. Pick an operator and see the input tables and the exact result relation." onReset={() => setOp('select')}>
      <div className="lw-array">
        {STUDENTS.rows.map((row) => <span key={row[0]} className="lw-cell">{row[1]} · {row[2]}</span>)}
      </div>
      <div className="lw-lab-panels">
        <div className="lw-panel"><div className="lw-panel-head"><b>Students</b><span className="lw-mono-hint">4 rows</span></div><TableView table={STUDENTS} /></div>
        <div className="lw-panel"><div className="lw-panel-head"><b>Enrolls</b><span className="lw-mono-hint">4 rows</span></div><TableView table={ENROLLS} /></div>
      </div>
      <Seg label="Operator" value={op} options={[{ value: 'select', label: 'σ select' }, { value: 'project', label: 'π project' }, { value: 'join', label: '⋈ join' }, { value: 'difference', label: '− difference' }]} onChange={setOp} />
      <StatusLine tone="info">{formulas[op]}</StatusLine>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Result</b><span className="lw-mono-hint">{result.rows.length} row{result.rows.length === 1 ? '' : 's'}</span></div>
        <TableView table={result} />
      </div>
      <p className="lw-note">Select σ filters rows (horizontal), project π filters columns (vertical), join ⋈ combines related rows, and set operators need union-compatible schemas. SQL adds duplicate handling, NULLs, and ordering on top of this core.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ FD closure */

const FD_ATTRS = ['A', 'B', 'C', 'D', 'E'];
const FDS: Array<[string, string]> = [['A', 'B'], ['B', 'C'], ['CD', 'E'], ['E', 'A']];

function closure(attrs: string[], fds: Array<[string, string]>): { result: string; steps: string[] } {
  const set = new Set(attrs);
  const steps: string[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const [left, right] of fds) {
      if (left.split('').every((ch) => set.has(ch))) {
        const added = right.split('').filter((ch) => !set.has(ch));
        if (added.length) {
          added.forEach((ch) => set.add(ch));
          steps.push(`${left} → ${right} adds ${added.join(', ')}`);
          changed = true;
        }
      }
    }
  }
  return { result: FD_ATTRS.filter((ch) => set.has(ch)).join(''), steps };
}

function allCandidateKeys(): string[] {
  const keys: string[] = [];
  const subsets: string[] = [];
  for (let mask = 1; mask < (1 << FD_ATTRS.length); mask += 1) {
    const attrs = FD_ATTRS.filter((_, i) => mask & (1 << i));
    if (closure(attrs, FDS).result.length === FD_ATTRS.length) subsets.push(attrs.join(''));
  }
  subsets.sort((a, b) => a.length - b.length || a.localeCompare(b));
  for (const candidate of subsets) {
    if (!keys.some((key) => key.split('').every((ch) => candidate.includes(ch)))) keys.push(candidate);
  }
  return keys;
}

export function FdClosureLab({ spec }: { spec: WidgetSpec }) {
  const [chosen, setChosen] = useState<string[]>(['A']);
  const _spec = spec;
  const { result, steps } = useMemo(() => closure(chosen, FDS), [chosen]);
  const keys = useMemo(() => allCandidateKeys(), []);
  const prime = new Set(keys.join('').split(''));
  const superKey = result.length === FD_ATTRS.length;
  const candidate = superKey && keys.includes(chosen.slice().sort().join(''));
  const toggle = (attr: string) => setChosen((list) => (list.includes(attr) ? list.filter((item) => item !== attr) : [...list, attr].sort()));
  const violating = FDS.filter(([left, right]) => {
    const isSuper = closure(left.split(''), FDS).result.length === FD_ATTRS.length;
    const rightPrime = right.split('').every((ch) => prime.has(ch));
    return !isSuper && !rightPrime;
  });
  const bcnfViolations = FDS.filter(([left, right]) => closure(left.split(''), FDS).result.length !== FD_ATTRS.length && right.length > 0);
  return (
    <WidgetShell
      tag="attribute closure"
      title="What does a set of attributes determine?"
      subtitle="Pick attributes on the left. Follow the arrows greedily: any FD whose left side is already known adds its right side. Closure tells you whether your set is a superkey."
      onReset={() => setChosen(['A'])}
    >
      <div className="lw-array">
        {FD_ATTRS.map((attr) => <button key={attr} type="button" className={cx('lw-chip', chosen.includes(attr) && 'active')} onClick={() => toggle(attr)}>{attr}</button>)}
        <button type="button" className="lw-chip lw-chip-ghost" onClick={() => setChosen([])}>clear</button>
      </div>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Given functional dependencies</b><span className="lw-mono-hint">R(A, B, C, D, E)</span></div>
        <div className="lw-array">{FDS.map(([left, right]) => <span key={`${left}-${right}`} className="lw-cell">{left} → {right}</span>)}</div>
      </div>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Closure of {'{'}{chosen.join(', ') || '∅'}{'}'}</b><span className="lw-mono-hint">step by step</span></div>
        {steps.length === 0 ? <p className="lw-note lw-note-tight">No new attribute is added. Add another attribute or an FD whose left side is already covered.</p> : (
          <ol className="lw-log">{steps.map((line, i) => <li key={i}>{line}</li>)}</ol>
        )}
        <div className="lw-array"><span className="lw-cell hit">result = {'{'}{result || '∅'}{'}'}</span></div>
      </div>
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>superkey?</span><b>{superKey ? 'Yes' : 'No'}</b></div>
        <div className="lw-stat"><span>candidate key?</span><b>{candidate ? 'Yes' : 'No'}</b></div>
        <div className="lw-stat"><span>all candidate keys</span><b>{keys.join(', ')}</b></div>
      </div>
      <StatusLine tone={superKey ? 'good' : 'info'}>
        {candidate ? `{${chosen.join(', ')}} is a candidate key: it determines every attribute and no proper subset can.` : superKey ? 'This set is a superkey, but it contains a smaller candidate key, so it is not minimal.' : 'This set is not a superkey: its closure is missing at least one attribute.'}
      </StatusLine>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Normal-form check</b><span className="lw-mono-hint">prime attributes: {[...prime].sort().join(', ') || 'none'}</span></div>
        <p className="lw-note lw-note-tight">BCNF violated by: {bcnfViolations.length ? bcnfViolations.map(([l, r]) => `${l} → ${r}`).join(', ') : 'none — every nontrivial determinant is a superkey.'}</p>
        <p className="lw-note lw-note-tight">3NF violated by: {violating.length ? violating.map(([l, r]) => `${l} → ${r}`).join(', ') : 'none — each determinant is a superkey or its right side is prime.'}</p>
      </div>
      <p className="lw-note">A candidate key is a minimal superkey. A FD X → Y violates BCNF when X is not a superkey; it violates 3NF only when X is not a superkey and Y contains a non-prime attribute. BCNF is stricter, so a relation can be in 3NF but not BCNF.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ serializability */

type Operation = { t: string; op: 'R' | 'W'; item: string };
const SCHEDULES: Record<string, { label: string; ops: Operation[] }> = {
  cycle: {
    label: 'Interleaved (cycle)',
    ops: [{ t: 'T1', op: 'R', item: 'A' }, { t: 'T2', op: 'R', item: 'A' }, { t: 'T1', op: 'W', item: 'A' }, { t: 'T2', op: 'W', item: 'A' }],
  },
  serial: { label: 'Serial T1 → T2', ops: [{ t: 'T1', op: 'R', item: 'A' }, { t: 'T1', op: 'W', item: 'A' }, { t: 'T2', op: 'R', item: 'A' }, { t: 'T2', op: 'W', item: 'A' }] },
  cross: {
    label: 'Cross items (cycle)',
    ops: [{ t: 'T1', op: 'R', item: 'A' }, { t: 'T2', op: 'W', item: 'A' }, { t: 'T2', op: 'R', item: 'B' }, { t: 'T1', op: 'W', item: 'B' }],
  },
};

function conflictGraph(ops: Operation[]): { edges: Array<[string, string, string]>; acyclic: boolean; order: string[] } {
  const edgeMap = new Map<string, [string, string, string]>();
  for (let i = 0; i < ops.length; i += 1) {
    for (let j = i + 1; j < ops.length; j += 1) {
      const a = ops[i];
      const b = ops[j];
      if (a.t !== b.t && a.item === b.item && (a.op === 'W' || b.op === 'W')) {
        edgeMap.set(`${a.t}->${b.t}`, [a.t, b.t, `${a.t} ${a.op}(${a.item}) before ${b.t} ${b.op}(${b.item})`]);
      }
    }
  }
  const edges = [...edgeMap.values()];
  const nodes = [...new Set(ops.map((op) => op.t))];
  const adj = new Map<string, string[]>(nodes.map((node) => [node, []]));
  const indeg = new Map<string, number>(nodes.map((node) => [node, 0]));
  for (const [from, to] of edges) { adj.get(from)!.push(to); indeg.set(to, (indeg.get(to) ?? 0) + 1); }
  const queue = nodes.filter((node) => (indeg.get(node) ?? 0) === 0);
  const order: string[] = [];
  while (queue.length) {
    const node = queue.shift()!;
    order.push(node);
    for (const next of adj.get(node) ?? []) {
      indeg.set(next, (indeg.get(next) ?? 0) - 1);
      if (indeg.get(next) === 0) queue.push(next);
    }
  }
  return { edges, acyclic: order.length === nodes.length, order };
}

export function SerializabilityLab({ spec }: { spec: WidgetSpec }) {
  const initial = spec.preset === 'serial' || spec.preset === 'cross' ? spec.preset : 'cycle';
  const [preset, setPreset] = useState(initial);
  const _spec = spec;
  const schedule = SCHEDULES[preset];
  const graph = useMemo(() => conflictGraph(schedule.ops), [schedule]);
  const [hover, setHover] = useState<number | null>(null);
  return (
    <WidgetShell
      tag="serializability"
      title="Build the precedence graph"
      subtitle="Two operations conflict when they touch the same item, come from different transactions, and at least one is a write. A cycle means no serial schedule can produce the same result."
      onReset={() => setPreset(initial)}
    >
      <Seg label="Schedule" value={preset} options={Object.entries(SCHEDULES).map(([value, item]) => ({ value, label: item.label }))} onChange={setPreset} />
      <div className="lw-array">
        {schedule.ops.map((op, i) => (
          <span key={i} className={cx('lw-cell', hover === i && 'focus')} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <small>{op.t}</small> {op.op}({op.item})
          </span>
        ))}
      </div>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Conflict edges</b><span className="lw-mono-hint">{graph.edges.length} edge{graph.edges.length === 1 ? '' : 's'}</span></div>
        {graph.edges.length === 0 ? <p className="lw-note lw-note-tight">No conflicting pairs: the schedule is trivially conflict-serializable.</p> : (
          <ul className="lw-path">{graph.edges.map(([from, to, why], i) => <li key={i}><b>{from} → {to}</b>: {why}</li>)}</ul>
        )}
      </div>
      <StatusLine tone={graph.acyclic ? 'good' : 'bad'}>
        {graph.acyclic ? `Acyclic → conflict-serializable. One equivalent serial order is ${graph.order.join(' → ')}.` : `Cycle detected → NOT conflict-serializable. The schedule swaps the order of conflicting operations between transactions.`}
      </StatusLine>
      <p className="lw-note">Conflict equivalence preserves the relative order of every conflicting pair. Acyclic precedence graph ⇒ conflict-serializable. View-serializability is weaker: a schedule may match some serial schedule on actual reads/writes without being conflict-serializable.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ B+ tree search */

type BNode = { id: string; keys: number[]; children?: string[] };
const B_LEAVES: Record<string, number[]> = { L1: [1, 2, 3], L2: [4, 5, 6], L3: [7, 8, 9], L4: [10, 11, 12], L5: [13, 14, 15], L6: [16, 17, 18] };
const B_NODES: Record<string, BNode> = {
  root: { id: 'root', keys: [10], children: ['I1', 'I2'] },
  I1: { id: 'I1', keys: [4, 7], children: ['L1', 'L2', 'L3'] },
  I2: { id: 'I2', keys: [13, 16], children: ['L4', 'L5', 'L6'] },
  L1: { id: 'L1', keys: B_LEAVES.L1 }, L2: { id: 'L2', keys: B_LEAVES.L2 }, L3: { id: 'L3', keys: B_LEAVES.L3 },
  L4: { id: 'L4', keys: B_LEAVES.L4 }, L5: { id: 'L5', keys: B_LEAVES.L5 }, L6: { id: 'L6', keys: B_LEAVES.L6 },
};
const B_POS: Record<string, { x: number; y: number }> = {
  root: { x: 210, y: 28 }, I1: { x: 110, y: 84 }, I2: { x: 310, y: 84 },
  L1: { x: 42, y: 150 }, L2: { x: 112, y: 150 }, L3: { x: 182, y: 150 },
  L4: { x: 250, y: 150 }, L5: { x: 316, y: 150 }, L6: { x: 382, y: 150 },
};

function bSearch(key: number): { path: string[]; comparisons: string[]; found: boolean } {
  const path = ['root'];
  const comparisons = [`At root [10]: ${key} < 10 → go to left child I1.`];
  let node = B_NODES.root;
  let branch = key < node.keys[0] ? 0 : 1;
  if (branch === 1) comparisons[0] = `At root [10]: ${key} ≥ 10 → go to right child I2.`;
  const internalId = node.children![branch];
  path.push(internalId);
  const internal = B_NODES[internalId];
  let childIndex = internal.keys.findIndex((separator) => key < separator);
  if (childIndex < 0) childIndex = internal.keys.length;
  comparisons.push(`At ${internalId} [${internal.keys.join(', ')}]: follow child ${childIndex} (${internal.children![childIndex]}).`);
  const leafId = internal.children![childIndex];
  path.push(leafId);
  const leaf = B_NODES[leafId];
  const found = leaf.keys.includes(key);
  comparisons.push(`At leaf ${leafId} [${leaf.keys.join(', ')}]: ${found ? `found ${key}` : `${key} is not present`}.${found ? ' Leaves are linked left to right, so a range scan continues to the next leaf.' : ''}`);
  return { path, comparisons, found };
}

export function BTreeLab({ spec }: { spec: WidgetSpec }) {
  const [key, setKey] = useState(11);
  const [step, setStep] = useState(0);
  const _spec = spec;
  const search = useMemo(() => bSearch(key), [key]);
  const path = new Set(search.path.slice(0, Math.min(step + 1, search.path.length)));
  const edges: Array<[string, string]> = [['root', 'I1'], ['root', 'I2'], ['I1', 'L1'], ['I1', 'L2'], ['I1', 'L3'], ['I2', 'L4'], ['I2', 'L5'], ['I2', 'L6']];
  const changeKey = (value: number) => { setKey(Math.max(1, Math.min(18, value))); setStep(0); };
  return (
    <WidgetShell
      tag="B+ tree lookup"
      title="Follow one key from root to leaf"
      subtitle="Order-4 B+ tree with keys 1–18. Internal nodes hold routing separators only; every real key lives in a leaf, and leaves are linked in sorted order."
      onReset={() => { setKey(11); setStep(0); }}
    >
      <div className="lw-array">
        {[1, 4, 7, 10, 13, 16, 18].map((value) => <button key={value} type="button" className={cx('lw-chip', key === value && 'active')} onClick={() => changeKey(value)}>search {value}</button>)}
        <label className="lw-slider-row lw-inline-field"><span>key</span><input className="lw-text-input lw-text-input-sm" type="number" min={1} max={18} value={key} onChange={(event) => changeKey(Number(event.target.value))} /></label>
      </div>
      <div className="lw-table-wrap">
        <svg className="lw-btree-svg" viewBox="0 0 420 190" role="img" aria-label={`B plus tree search for ${key}. Path: ${search.path.join(' to ')}.`}>
          {edges.map(([from, to]) => <line key={`${from}-${to}`} x1={B_POS[from].x} y1={B_POS[from].y + 12} x2={B_POS[to].x} y2={B_POS[to].y - 12} className={cx('lw-bt-edge', path.has(from) && path.has(to) && 'active')} />)}
          {Object.values(B_NODES).map((node) => {
            const pos = B_POS[node.id];
            const width = node.keys.length * 30 + 14;
            const leaf = !node.children;
            return (
              <g key={node.id}>
                <rect x={pos.x - width / 2} y={pos.y - 13} width={width} height={26} rx={7} className={cx('lw-bt-node', leaf && 'leaf', path.has(node.id) && 'active')} />
                {node.keys.map((value, i) => (
                  <text key={value} x={pos.x - width / 2 + 21 + i * 30} y={pos.y + 4} textAnchor="middle" className="lw-bt-key">{value}</text>
                ))}
                {leaf && <text x={pos.x} y={pos.y + 28} textAnchor="middle" className="lw-bt-label">{node.id}</text>}
              </g>
            );
          })}
          <text x={210} y={184} textAnchor="middle" className="lw-bt-label">leaves linked: L1 ↔ L2 ↔ L3 ↔ L4 ↔ L5 ↔ L6</text>
        </svg>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(search.comparisons.length - 1, s + 1))} disabled={step >= search.comparisons.length - 1}>Next level</button>
      </div>
      <StatusLine tone={step >= search.comparisons.length - 1 ? (search.found ? 'good' : 'warm') : 'info'}>{search.comparisons[Math.min(step, search.comparisons.length - 1)]}</StatusLine>
      <p className="lw-note">A B+ tree stores all keys in leaves and copies separator keys into internal nodes. Every root-to-leaf path has the same length, so lookup is O(log n) with few disk reads. Because leaves are linked, range queries scan leaves sequentially instead of re-traversing the tree.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type Op = 'access' | 'insert' | 'delete' | 'front' | 'search';

const OPS: Array<{ value: Op; label: string }> = [
  { value: 'access', label: 'access a[i]' },
  { value: 'insert', label: 'insert at i' },
  { value: 'delete', label: 'delete at i' },
  { value: 'front', label: 'insert at front' },
  { value: 'search', label: 'search value' },
];

const VALUES = [10, 20, 30, 40, 50, 60, 70, 80];

function costs(op: Op, n: number, i: number): { array: number; list: number; arrayUnit: string; listUnit: string; arrayBig: string; listBig: string } {
  if (op === 'access') return { array: 1, list: i + 1, arrayUnit: 'direct index', listUnit: 'hops from head', arrayBig: 'O(1)', listBig: `O(i) = O(n)` };
  if (op === 'search') return { array: i + 1, list: i + 1, arrayUnit: 'comparisons', listUnit: 'visits', arrayBig: 'O(n)', listBig: 'O(n)' };
  if (op === 'front') return { array: n, list: 2, arrayUnit: 'elements shifted', listUnit: 'pointer writes', arrayBig: 'O(n)', listBig: 'O(1)' };
  if (op === 'insert') return { array: n - i, list: i + 3, arrayUnit: 'elements shifted', listUnit: 'hops + pointer writes', arrayBig: 'O(n)', listBig: `O(i) = O(n)` };
  return { array: n - i - 1, list: i + 2, arrayUnit: 'elements shifted', listUnit: 'hops + pointer writes', arrayBig: 'O(n)', listBig: `O(i) = O(n)` };
}

/* ================================================================ widget */

export function OperationArena({ spec }: { spec: WidgetSpec }) {
  const [op, setOp] = useState<Op>(OPS.some((item) => item.value === spec.op) ? (spec.op as Op) : 'insert');
  const [n, setN] = useState(6);
  const [i, setI] = useState(3);
  const index = Math.min(i, n - 1);
  const c = costs(op, n, index);
  const values = VALUES.slice(0, n);

  const arrayCells: Array<{ value: number | null; label: string; state: string }> = [];
  if (op === 'insert') {
    for (let k = 0; k < n + 1; k += 1) {
      if (k === index) arrayCells.push({ value: 99, label: `new at ${k}`, state: 'new' });
      else if (k > index) arrayCells.push({ value: values[k - 1], label: `from ${k - 1}`, state: 'affected' });
      else arrayCells.push({ value: values[k], label: `${k}`, state: '' });
    }
  } else if (op === 'delete') {
    for (let k = 0; k < n - 1; k += 1) {
      if (k >= index) arrayCells.push({ value: values[k + 1], label: `from ${k + 1}`, state: 'affected' });
      else arrayCells.push({ value: values[k], label: `${k}`, state: '' });
    }
    arrayCells.push({ value: values[index], label: 'removed', state: 'removed' });
  } else if (op === 'front') {
    arrayCells.push({ value: 99, label: 'new', state: 'new' });
    values.forEach((value, k) => arrayCells.push({ value, label: `from ${k}`, state: 'affected' }));
  } else {
    values.forEach((value, k) => arrayCells.push({ value, label: `${k}`, state: k === index ? 'affected' : '' }));
  }

  return (
    <WidgetShell
      tag="operations"
      title="Same operation, two representations"
      subtitle="Pick an operation, an index and a size. Arrays pay in shifting (but index in one step); linked lists pay in walking (but splice in constant time once there)."
      onReset={() => { setOp('insert'); setN(6); setI(3); }}
    >
      <div className="lw-chip-row">
        {OPS.map((item) => (
          <button key={item.value} type="button" className={cx('lw-chip', op === item.value && 'active')} onClick={() => setOp(item.value)}>{item.label}</button>
        ))}
      </div>
      <div className="lw-chip-row">
        {[4, 5, 6, 7, 8].map((value) => (
          <button key={value} type="button" className={cx('lw-chip', n === value && 'active')} onClick={() => setN(value)}>n = {value}</button>
        ))}
        <span className="lw-mini-label">i = {index}</span>
        <input className="lw-range lw-range-inline" type="range" min={0} max={n - 1} value={index} onChange={(event) => setI(Number(event.target.value))} aria-label="Index i" />
      </div>
      <div className="lw-arena">
        <div className="lw-arena-panel">
          <header><b>Array</b><span className="lw-pill lw-pill-info">{c.arrayBig}</span></header>
          <div className="lw-array-row">
            {arrayCells.map((cell, k) => (
              <div key={k} className={cx('lw-array-cell', cell.state)}>
                <small>{cell.label}</small>
                <b>{cell.value}</b>
              </div>
            ))}
          </div>
          <p className="lw-count"><b>{c.array}</b> {c.arrayUnit}</p>
          <small className="lw-mono-hint">Contiguous: a[i] is base + i × element size, one address computation.</small>
        </div>
        <div className="lw-arena-panel">
          <header><b>Linked list</b><span className="lw-pill lw-pill-warm">{c.listBig}</span></header>
          <div className="lw-list-row">
            <span className="lw-list-head">head</span>
            {values.map((value, k) => (
              <span key={k} className={cx('lw-node', k <= index && op !== 'front' && 'traversed')}>
                <small>{k}</small>
                <b>{value}</b>
                <i aria-hidden>→</i>
              </span>
            ))}
            <span className="lw-node lw-node-null"><b>NULL</b></span>
          </div>
          <p className="lw-count"><b>{c.list}</b> {c.listUnit}</p>
          <small className="lw-mono-hint">Scattered: follow the next pointers; splicing is O(1) once the position is reached.</small>
        </div>
      </div>
      <StatusLine tone="info">
        {op === 'access'
          ? `Access: the array jumps to index ${index} in one step; the list must follow ${index} pointers. That is why stacks and queues over arrays are common.`
          : op === 'search'
            ? 'Search unsorted: both are O(n). The array wins on constants (contiguous, cache-friendly); the list has no shifting to worry about.'
            : op === 'front'
              ? `Insert at the front: the array shifts all ${n} elements; the list rewrites the head pointer. This is the list's signature win.`
              : op === 'insert'
                ? `Insert at ${index}: the array shifts ${n - index}; the list walks ${index} nodes, then splices with two pointer writes.`
                : `Delete at ${index}: the array shifts ${n - index - 1}; the list walks ${index} nodes and rewrites one pointer.`}
      </StatusLine>
      <p className="lw-note">Asymptotically, arrays favour random access and lists favour insertion/deletion at a known position (and at the ends). Stacks (one end) and queues (two ends) are special cases where the right representation keeps both cheap: a circular buffer does enqueue and dequeue in O(1).</p>
    </WidgetShell>
  );
}

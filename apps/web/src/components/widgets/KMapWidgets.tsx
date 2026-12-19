import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ helpers */

type Cell = 0 | 1 | 'x';
type VarCount = 2 | 3 | 4;

const VARS: Record<VarCount, string[]> = {
  2: ['A', 'B'],
  3: ['A', 'B', 'C'],
  4: ['A', 'B', 'C', 'D'],
};

const PRESETS: Array<{ label: string; n: VarCount; ones: number[]; xs?: number[] }> = [
  { label: 'Σm(0, 2, 5, 7)', n: 3, ones: [0, 2, 5, 7] },
  { label: 'Majority', n: 3, ones: [3, 5, 6, 7] },
  { label: 'Wrap corners', n: 4, ones: [0, 2, 8, 10] },
  { label: "Don't cares", n: 4, ones: [1, 3, 7, 11, 15], xs: [0, 2, 5, 9] },
  { label: 'XOR of 2', n: 2, ones: [1, 2] },
];

function cellsFrom(n: VarCount, ones: number[], xs: number[] = []): Cell[] {
  const out: Cell[] = Array.from({ length: 2 ** n }, () => 0);
  ones.forEach((m) => { if (m < out.length) out[m] = 1; });
  xs.forEach((m) => { if (m < out.length) out[m] = 'x'; });
  return out;
}

function coversOf(pattern: string): number[] {
  let out = [0];
  for (let k = 0; k < pattern.length; k += 1) {
    const bit = 1 << (pattern.length - 1 - k);
    if (pattern[k] === '-') out = out.flatMap((v) => [v, v | bit]);
    else if (pattern[k] === '1') out = out.map((v) => v | bit);
  }
  return out;
}

/** Quine–McCluskey prime implicants over minterms plus don't-cares. */
function primeImplicants(ones: number[], dontCares: number[], n: number): string[] {
  const seeds = [...new Set([...ones, ...dontCares])].map((m) => m.toString(2).padStart(n, '0'));
  let current = new Set(seeds);
  const primes = new Set<string>();
  while (current.size) {
    const arr = [...current];
    const next = new Set<string>();
    const combined = new Set<string>();
    for (let i = 0; i < arr.length; i += 1) {
      for (let j = i + 1; j < arr.length; j += 1) {
        const a = arr[i];
        const b = arr[j];
        let diff = -1;
        let ok = true;
        for (let k = 0; k < n; k += 1) {
          if (a[k] !== b[k]) {
            if (diff !== -1) { ok = false; break; }
            diff = k;
          }
        }
        if (ok && diff !== -1) {
          next.add(`${a.slice(0, diff)}-${a.slice(diff + 1)}`);
          combined.add(a);
          combined.add(b);
        }
      }
    }
    for (const term of current) if (!combined.has(term)) primes.add(term);
    current = next;
  }
  return [...primes];
}

/** Exact minimum cover: try every subset by increasing size. */
function minimalCover(primes: string[], needed: number[]): string[] {
  if (!needed.length) return [];
  const covers = new Map(primes.map((p) => [p, new Set(coversOf(p))]));
  const ordered = [...primes].sort((a, b) => {
    const size = (x: string) => covers.get(x)!.size;
    return size(b) - size(a) || a.localeCompare(b);
  });
  for (let size = 1; size <= ordered.length; size += 1) {
    const choose = (start: number, picked: string[]): string[] | null => {
      if (picked.length === size) {
        const covered = new Set(picked.flatMap((p) => [...covers.get(p)!]));
        return needed.every((m) => covered.has(m)) ? picked : null;
      }
      for (let i = start; i < ordered.length; i += 1) {
        const found = choose(i + 1, [...picked, ordered[i]]);
        if (found) return found;
      }
      return null;
    };
    const found = choose(0, []);
    if (found) return found;
  }
  return [];
}

function termExpr(pattern: string, vars: string[]): string {
  const parts = pattern.split('').map((ch, i) => (ch === '-' ? null : ch === '1' ? vars[i] : `${vars[i]}′`)).filter(Boolean);
  return parts.length ? parts.join('') : '1';
}

function posFactor(pattern: string, vars: string[]): string {
  const parts = pattern.split('').map((ch, i) => (ch === '-' ? null : ch === '0' ? vars[i] : `${vars[i]}′`)).filter(Boolean);
  return parts.length ? `(${parts.join(' + ')})` : '(0)';
}

function literals(patterns: string[]): number {
  return patterns.reduce((sum, p) => sum + p.split('').filter((ch) => ch !== '-').length, 0);
}

/* ================================================================== widget */

export function KMapLab({ spec }: { spec: WidgetSpec }) {
  const initialPreset = PRESETS.find((preset) => preset.label === spec.preset) ?? PRESETS[0];
  const [n, setN] = useState<VarCount>(initialPreset.n);
  const [cells, setCells] = useState<Cell[]>(() => cellsFrom(initialPreset.n, initialPreset.ones, initialPreset.xs));
  const [focus, setFocus] = useState(0);
  const vars = VARS[n];
  const layout = useMemo(() => {
    if (n === 2) return { rowVals: [0, 1], colVals: [0, 1], rowLabel: 'A', colLabel: 'B' };
    if (n === 3) return { rowVals: [0, 1], colVals: [0, 1, 3, 2], rowLabel: 'A', colLabel: 'BC' };
    return { rowVals: [0, 1, 3, 2], colVals: [0, 1, 3, 2], rowLabel: 'AB', colLabel: 'CD' };
  }, [n]);
  const index = (row: number, col: number) => (n === 2 ? row * 2 + col : row * 4 + col);
  const ones = cells.map((v, i) => (v === 1 ? i : -1)).filter((i) => i >= 0);
  const xs = cells.map((v, i) => (v === 'x' ? i : -1)).filter((i) => i >= 0);
  const zeros = cells.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  const sop = useMemo(() => minimalCover(primeImplicants(ones, xs, n), ones), [cells.join(''), n]);
  const pos = useMemo(() => minimalCover(primeImplicants(zeros, xs, n), zeros), [cells.join(''), n]);
  const focusGroup = sop[focus] ?? sop[0];
  const focusCells = focusGroup ? new Set(coversOf(focusGroup)) : new Set<number>();
  const groupsFor = (m: number) => sop.map((term, i) => (coversOf(term).includes(m) ? i : -1)).filter((i) => i >= 0);

  const toggle = (m: number) => {
    setCells((current) => current.map((value, i) => (i === m ? (value === 0 ? 1 : value === 1 ? 'x' : 0) : value)));
    setFocus(0);
  };
  const load = (preset: typeof PRESETS[number]) => {
    setN(preset.n);
    setCells(cellsFrom(preset.n, preset.ones, preset.xs));
    setFocus(0);
  };
  const changeN = (next: VarCount) => {
    setN(next);
    setCells(Array.from({ length: 2 ** next }, () => 0 as Cell));
    setFocus(0);
  };

  return (
    <WidgetShell
      tag="K-map"
      title="Click cells, watch the algebra collapse"
      subtitle="Each click cycles 0 → 1 → don't-care. The map groups adjacent 1s in rectangles of 1, 2, 4, 8 or 16, wrapping at the edges, and the minimal expression updates live."
      onReset={() => load(initialPreset)}
    >
      <div className="lw-chip-row">
        <Seg label="Variables" value={String(n)} options={[{ value: '2', label: '2' }, { value: '3', label: '3' }, { value: '4', label: '4' }]} onChange={(value) => changeN(Number(value) as VarCount)} />
        {PRESETS.map((preset) => (
          <button key={preset.label} type="button" className="lw-chip" onClick={() => load(preset)}>{preset.label}</button>
        ))}
      </div>
      <div className="lw-kmap-wrap">
        <table className="lw-kmap">
          <thead>
            <tr>
              <th className="corner"><span>{layout.rowLabel} \ {layout.colLabel}</span></th>
              {layout.colVals.map((col) => <th key={col}>{layout.colLabel.length === 1 ? String(col) : col.toString(2).padStart(layout.colLabel.length, '0')}</th>)}
            </tr>
          </thead>
          <tbody>
            {layout.rowVals.map((row) => (
              <tr key={row}>
                <th>{layout.rowLabel.length === 1 ? String(row) : row.toString(2).padStart(layout.rowLabel.length, '0')}</th>
                {layout.colVals.map((col) => {
                  const m = index(row, col);
                  const cell = cells[m];
                  const memberships = groupsFor(m);
                  const focused = focusCells.has(m);
                  return (
                    <td key={col}>
                      <button
                        type="button"
                        className={cx('lw-kcell', focused && cell !== 0 && 'focused', cell === 'x' && 'dc')}
                        onClick={() => toggle(m)}
                        aria-label={`Minterm ${m}, currently ${cell}`}
                        aria-pressed={focused}
                      >
                        <small>{m}</small>
                        <b>{cell === 'x' ? '×' : cell}</b>
                        <span className="lw-kdots">
                          {memberships.slice(0, 3).map((g) => <i key={g} className={`lw-gdot g${g % 6}`} />)}
                        </span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="lw-kmap-side">
          <div className="lw-bool-card">
            <span className="lw-mini-label">minimal SOP</span>
            <b className="lw-bool-expr">F = {sop.length ? sop.map((term) => termExpr(term, vars)).join(' + ') : '0'}</b>
            <small className="lw-mono-hint">{sop.length} product term{sop.length === 1 ? '' : 's'} · {literals(sop)} literal{literals(sop) === 1 ? '' : 's'}</small>
          </div>
          <div className="lw-bool-card">
            <span className="lw-mini-label">minimal POS</span>
            <b className="lw-bool-expr">F = {pos.length ? pos.map((term) => posFactor(term, vars)).join('') : '1'}</b>
            <small className="lw-mono-hint">from the zeros{pos.length ? ` · ${pos.length} sum term${pos.length === 1 ? '' : 's'}` : ''}</small>
          </div>
          <div className="lw-mono-hint">Σm({ones.join(',') || '∅'}){xs.length ? ` · d(${xs.join(',')})` : ''} · ΠM({zeros.join(',') || '∅'})</div>
        </div>
      </div>
      {sop.length > 0 && (
        <div className="lw-group-list" aria-label="Chosen implicants">
          {sop.map((term, i) => (
            <button key={term} type="button" className={cx('lw-group-chip', (focus === i || (!focusGroup && i === 0)) && 'active')} onClick={() => setFocus(i)}>
              <i className={`lw-gdot g${i % 6}`} />
              <b>{termExpr(term, vars)}</b>
              <small>{coversOf(term).join(', ')}</small>
            </button>
          ))}
        </div>
      )}
      <StatusLine tone={ones.length === 0 ? 'info' : sop.length <= 2 ? 'good' : 'info'}>
        {ones.length === 0
          ? 'All zeros: F = 0. Toggle a cell to start.'
          : `A group of ${2 ** (n - 1)} adjacent cells drops ${n - 1} variables; the cover uses ${sop.length} group${sop.length === 1 ? '' : 's'}. Every 1 must be covered at least once, and don't-cares may be covered for free.`}
      </StatusLine>
      <p className="lw-note">Grouping rule: rectangles of size 1, 2, 4, 8 or 16 whose cells are 1 or ×; edges wrap around (left with right, top with bottom), and the four corners form one group on a 4-variable map. Bigger groups mean fewer literals.</p>
    </WidgetShell>
  );
}

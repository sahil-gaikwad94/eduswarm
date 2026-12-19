import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, RotateCcw, X } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Pill, Seg, StatusLine, WidgetShell, comb, fact, gcd, lcm, toggleNumber, useUniqueId } from './shared';

/* ------------------------------------------------------------------ sets */

const VENN_CIRCLES = [
  { cx: 135, cy: 115, r: 80 },
  { cx: 225, cy: 115, r: 80 },
  { cx: 180, cy: 185, r: 80 },
];

const VENN_ZONES = [
  { mask: 0, code: '∅', label: 'outside all', x: 48, y: 270 },
  { mask: 1, code: 'A', label: 'A only', x: 107, y: 92 },
  { mask: 2, code: 'B', label: 'B only', x: 253, y: 92 },
  { mask: 3, code: 'AB', label: 'A ∩ B only', x: 180, y: 88 },
  { mask: 4, code: 'C', label: 'C only', x: 180, y: 232 },
  { mask: 5, code: 'AC', label: 'A ∩ C only', x: 131, y: 162 },
  { mask: 6, code: 'BC', label: 'B ∩ C only', x: 229, y: 162 },
  { mask: 7, code: 'ABC', label: 'A ∩ B ∩ C', x: 180, y: 135 },
];

const SET_EXPRS: Array<{ id: string; label: string; fn: (mask: number) => boolean }> = [
  { id: 'union', label: 'A ∪ B', fn: (m) => Boolean(m & 1) || Boolean(m & 2) },
  { id: 'inter', label: 'A ∩ B', fn: (m) => Boolean(m & 1) && Boolean(m & 2) },
  { id: 'triple', label: 'A ∩ B ∩ C', fn: (m) => (m & 7) === 7 },
  { id: 'diff', label: 'A − B', fn: (m) => Boolean(m & 1) && !(m & 2) },
  { id: 'symdiff', label: 'A ⊕ B', fn: (m) => Boolean(m & 1) !== Boolean(m & 2) },
  { id: 'inter-complement', label: '(A ∩ B)′', fn: (m) => !(Boolean(m & 1) && Boolean(m & 2)) },
  { id: 'union-cap-c', label: '(A ∪ B) ∩ C', fn: (m) => (Boolean(m & 1) || Boolean(m & 2)) && Boolean(m & 4) },
  { id: 'deMorgan', label: '(A ∪ B ∪ C)′', fn: (m) => m === 0 },
];

export function VennLab({ spec }: { spec: WidgetSpec }) {
  const uid = useUniqueId('venn');
  const [exprId, setExprId] = useState(typeof spec.expr === 'string' && SET_EXPRS.some((e) => e.id === spec.expr) ? spec.expr : 'union');
  const [selected, setSelected] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const expr = SET_EXPRS.find((item) => item.id === exprId) || SET_EXPRS[0];
  const expected = useMemo(() => VENN_ZONES.filter((zone) => expr.fn(zone.mask)).map((zone) => zone.mask), [expr]);

  const toggleZone = (mask: number) => {
    setChecked(false);
    setRevealed(false);
    setSelected((current) => toggleNumber(current, mask));
  };

  const reset = () => { setSelected([]); setChecked(false); setRevealed(false); };

  const check = () => {
    setChecked(true);
    setRevealed(false);
  };

  const reveal = () => {
    setSelected(expected);
    setChecked(true);
    setRevealed(true);
  };

  const missed = revealed || checked ? expected.filter((mask) => !selected.includes(mask)) : [];
  const wrong = checked ? selected.filter((mask) => !expected.includes(mask)) : [];
  const exact = checked && missed.length === 0 && wrong.length === 0;

  const zoneClass = (mask: number) => {
    const isSelected = selected.includes(mask);
    const isExpected = expected.includes(mask);
    return cx(
      'lw-venn-zone',
      isSelected && 'selected',
      checked && isSelected && isExpected && 'correct',
      checked && !revealed && isSelected && !isExpected && 'wrong',
      checked && !revealed && !isSelected && isExpected && 'missed',
    );
  };

  return (
    <WidgetShell
      tag="sets"
      title="Shade the set, then check the logic"
      subtitle="Pick an expression, then click regions of the Venn diagram (or the region chips) to shade every element that belongs."
      onReset={reset}
      caption={<>The shaded overlay is the truth set of the chosen expression. Region ∅ means outside A, B and C — complements include it.</>}
    >
      <div className="lw-control-row">
        <label className="lw-field">
          <span className="lw-mini-label">Target expression</span>
          <select
            className="lw-select"
            value={exprId}
            onChange={(event) => { setExprId(event.target.value); setSelected([]); setChecked(false); setRevealed(false); }}
          >
            {SET_EXPRS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <div className="lw-venn-key" aria-hidden>
          <span><i className="lw-dot lw-dot-a" /> A</span>
          <span><i className="lw-dot lw-dot-b" /> B</span>
          <span><i className="lw-dot lw-dot-c" /> C</span>
        </div>
      </div>

      <div className="lw-venn-layout">
        <div className="lw-venn-canvas">
          <svg viewBox="0 0 360 300" role="img" aria-label={`Venn diagram for ${expr.label}`}>
            <defs>
              {VENN_ZONES.map((zone) => (
                <mask key={zone.mask} id={`${uid}-mask-${zone.mask}`} maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="300">
                  {zone.mask === 0
                    ? <rect x="0" y="0" width="360" height="300" fill="white" />
                    : <rect x="0" y="0" width="360" height="300" fill="black" />}
                  {VENN_CIRCLES.map((circle, index) => {
                    const present = Boolean(zone.mask & (1 << index));
                    if (zone.mask === 0) return <circle key={index} cx={circle.cx} cy={circle.cy} r={circle.r} fill="black" />;
                    return present
                      ? <circle key={index} cx={circle.cx} cy={circle.cy} r={circle.r} fill="white" />
                      : <circle key={index} cx={circle.cx} cy={circle.cy} r={circle.r} fill="black" />;
                  })}
                </mask>
              ))}
            </defs>
            <rect x="0" y="0" width="360" height="300" className="lw-venn-paper" rx="16" />
            {VENN_ZONES.map((zone) => (
              <rect
                key={`z-${zone.mask}`}
                x="0"
                y="0"
                width="360"
                height="300"
                className={zoneClass(zone.mask)}
                mask={`url(#${uid}-mask-${zone.mask})`}
                onClick={() => toggleZone(zone.mask)}
              />
            ))}
            {VENN_CIRCLES.map((circle, index) => (
              <circle
                key={`c-${index}`}
                cx={circle.cx}
                cy={circle.cy}
                r={circle.r}
                className={cx('lw-venn-ring', `ring-${index}`)}
              />
            ))}
            <text x="80" y="68" className="lw-venn-set">A</text>
            <text x="272" y="68" className="lw-venn-set">B</text>
            <text x="180" y="266" className="lw-venn-set">C</text>
            {VENN_ZONES.map((zone) => (
              <g
                key={`l-${zone.mask}`}
                className={cx('lw-venn-label', selected.includes(zone.mask) && 'selected', checked && expected.includes(zone.mask) && 'expected')}
                onClick={() => toggleZone(zone.mask)}
                style={{ cursor: 'pointer' }}
              >
                <circle cx={zone.x} cy={zone.y} r="15" />
                <text x={zone.x} y={zone.y + 4} textAnchor="middle">{zone.code}</text>
              </g>
            ))}
          </svg>
        </div>

        <div className="lw-venn-side">
          <div className="lw-zone-grid">
            {VENN_ZONES.map((zone) => (
              <button
                key={zone.mask}
                type="button"
                className={cx(
                  'lw-zone-btn',
                  selected.includes(zone.mask) && 'selected',
                  checked && selected.includes(zone.mask) && expected.includes(zone.mask) && 'correct',
                  checked && !revealed && selected.includes(zone.mask) && !expected.includes(zone.mask) && 'wrong',
                  checked && !revealed && !selected.includes(zone.mask) && expected.includes(zone.mask) && 'missed',
                )}
                aria-pressed={selected.includes(zone.mask)}
                onClick={() => toggleZone(zone.mask)}
              >
                <b>{zone.code}</b>
                <small>{zone.label}</small>
              </button>
            ))}
          </div>
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={check}><Check size={13} /> Check</button>
            <button type="button" className="lw-btn" onClick={reveal}><Eye size={13} /> Reveal</button>
            <button type="button" className="lw-btn lw-btn-ghost" onClick={reset}><RotateCcw size={13} /> Clear</button>
          </div>
          {checked && (
            <StatusLine tone={exact ? 'good' : 'bad'}>
              {exact
                ? `Correct — those ${expected.length} region${expected.length === 1 ? '' : 's'} are exactly ${expr.label}.`
                : `${missed.length} missed, ${wrong.length} wrong. ${revealed ? `Revealed shading for ${expr.label}.` : 'Look at the marked regions and try again.'}`}
            </StatusLine>
          )}
        </div>
      </div>
    </WidgetShell>
  );
}

/* ------------------------------------------------------------- relations */

const REL_ELEMENTS = ['1', '2', '3', '4'];

type RelProp = { key: string; name: string; ok: boolean; note: string; cells: number[] };

function relationLogic(m: boolean[]) {
  const at = (i: number, j: number) => m[i * 4 + j];
  const props: RelProp[] = [];

  let cell = -1;
  for (let i = 0; i < 4; i += 1) if (!at(i, i)) { cell = i; break; }
  props.push({
    key: 'reflexive',
    name: 'Reflexive',
    ok: cell === -1,
    note: cell === -1 ? 'every diagonal cell is present' : `missing (${REL_ELEMENTS[cell]}, ${REL_ELEMENTS[cell]})`,
    cells: cell === -1 ? [] : [cell * 4 + cell],
  });

  cell = -1;
  for (let i = 0; i < 4; i += 1) if (at(i, i)) { cell = i; break; }
  props.push({
    key: 'irreflexive',
    name: 'Irreflexive',
    ok: cell === -1,
    note: cell === -1 ? 'no diagonal cell is present' : `(${REL_ELEMENTS[cell]}, ${REL_ELEMENTS[cell]}) is present`,
    cells: cell === -1 ? [] : [cell * 4 + cell],
  });

  let symCells: number[] = [];
  let symNote = 'every pair occurs with its reverse';
  let symOk = true;
  for (let i = 0; i < 4 && symOk; i += 1) {
    for (let j = i + 1; j < 4; j += 1) {
      if (at(i, j) !== at(j, i)) {
        symOk = false;
        const present = at(i, j) ? [i, j] : [j, i];
        const absent = at(i, j) ? [j, i] : [i, j];
        symCells = [present[0] * 4 + present[1], absent[0] * 4 + absent[1]];
        symNote = `(${REL_ELEMENTS[present[0]]}, ${REL_ELEMENTS[present[1]]}) present but (${REL_ELEMENTS[absent[0]]}, ${REL_ELEMENTS[absent[1]]}) absent`;
        break;
      }
    }
  }
  props.push({ key: 'symmetric', name: 'Symmetric', ok: symOk, note: symNote, cells: symCells });

  let antiCells: number[] = [];
  let antiNote = 'no pair is present in both directions';
  let antiOk = true;
  for (let i = 0; i < 4 && antiOk; i += 1) {
    for (let j = i + 1; j < 4; j += 1) {
      if (at(i, j) && at(j, i)) {
        antiOk = false;
        antiCells = [i * 4 + j, j * 4 + i];
        antiNote = `both (${REL_ELEMENTS[i]}, ${REL_ELEMENTS[j]}) and (${REL_ELEMENTS[j]}, ${REL_ELEMENTS[i]}) present`;
        break;
      }
    }
  }
  props.push({ key: 'antisymmetric', name: 'Antisymmetric', ok: antiOk, note: antiNote, cells: antiCells });

  let transCells: number[] = [];
  let transNote = 'whenever (a,b) and (b,c) are present, (a,c) is too';
  let transOk = true;
  for (let i = 0; i < 4 && transOk; i += 1) {
    for (let j = 0; j < 4 && transOk; j += 1) {
      if (!at(i, j)) continue;
      for (let k = 0; k < 4; k += 1) {
        if (at(j, k) && !at(i, k)) {
          transOk = false;
          transCells = [i * 4 + j, j * 4 + k, i * 4 + k];
          transNote = `(${REL_ELEMENTS[i]},${REL_ELEMENTS[j]}) and (${REL_ELEMENTS[j]},${REL_ELEMENTS[k]}) present, but (${REL_ELEMENTS[i]},${REL_ELEMENTS[k]}) missing`;
          break;
        }
      }
    }
  }
  props.push({ key: 'transitive', name: 'Transitive', ok: transOk, note: transNote, cells: transCells });

  const prop = (key: string) => props.find((item) => item.key === key)?.ok ?? false;
  const reflexive = prop('reflexive');
  const symmetric = prop('symmetric');
  const antisymmetric = prop('antisymmetric');
  const transitive = prop('transitive');
  const equivalence = reflexive && symmetric && transitive;
  const partialOrder = reflexive && antisymmetric && transitive;
  const totalOrder = partialOrder && REL_ELEMENTS.every((_, i) => REL_ELEMENTS.every((__, j) => i === j || at(i, j) || at(j, i)));

  let summary = '';
  if (equivalence) {
    const seen = new Set<number>();
    const classes: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      if (seen.has(i)) continue;
      const members = [0, 1, 2, 3].filter((j) => at(i, j));
      members.forEach((j) => seen.add(j));
      classes.push(`{${members.map((j) => REL_ELEMENTS[j]).join(', ')}}`);
    }
    summary = `Equivalence classes partition the set: ${classes.join('  ')}.`;
  } else if (partialOrder) {
    const minimal = [0, 1, 2, 3].filter((i) => ![0, 1, 2, 3].some((j) => j !== i && at(j, i))).map((i) => REL_ELEMENTS[i]);
    const maximal = [0, 1, 2, 3].filter((i) => ![0, 1, 2, 3].some((j) => j !== i && at(i, j))).map((i) => REL_ELEMENTS[i]);
    summary = `Partial order — minimal: {${minimal.join(', ')}}; maximal: {${maximal.join(', ')}}${totalOrder ? '; every pair is comparable, so it is a total order.' : '; some pairs are incomparable.'}`;
  } else {
    const good = props.filter((item) => ['reflexive', 'symmetric', 'transitive'].includes(item.key) && item.ok).map((item) => item.name.toLowerCase());
    summary = `Neither an equivalence relation nor a partial order${good.length ? ` (it is ${good.join(', ')})` : ''}.`;
  }

  return { props, equivalence, partialOrder, totalOrder, summary };
}

function relationMatrixFromPreset(name: string): boolean[] {
  const out: boolean[] = [];
  const at = (i: number, j: number) => {
    if (name === 'le') return i <= j;
    if (name === 'eq') return i === j;
    if (name === 'parity') return i % 2 === j % 2;
    if (name === 'divides') return (j + 1) % (i + 1) === 0;
    if (name === 'universal') return true;
    return false;
  };
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) out.push(at(i, j));
  return out;
}

function reflectClosure(name: string, current: boolean[]): { next: boolean[]; added: number[] } {
  const next = [...current];
  const added: number[] = [];
  if (name === 'reflexive') {
    for (let i = 0; i < 4; i += 1) {
      if (!next[i * 4 + i]) { next[i * 4 + i] = true; added.push(i * 4 + i); }
    }
  } else if (name === 'symmetric') {
    for (let i = 0; i < 4; i += 1) {
      for (let j = 0; j < 4; j += 1) {
        if (next[i * 4 + j] && !next[j * 4 + i]) {
          next[j * 4 + i] = true;
          added.push(j * 4 + i);
        }
      }
    }
  } else if (name === 'transitive') {
    const reach = [...next];
    for (let k = 0; k < 4; k += 1) {
      for (let i = 0; i < 4; i += 1) {
        if (!reach[i * 4 + k]) continue;
        for (let j = 0; j < 4; j += 1) {
          if (reach[k * 4 + j]) reach[i * 4 + j] = true;
        }
      }
    }
    for (let index = 0; index < 16; index += 1) {
      if (reach[index] && !next[index]) { next[index] = true; added.push(index); }
    }
  }
  return { next, added };
}

export function RelationLab({ spec }: { spec: WidgetSpec }) {
  const initialPreset = typeof spec.preset === 'string' ? spec.preset : 'le';
  const [preset, setPreset] = useState(initialPreset);
  const [matrix, setMatrix] = useState<boolean[]>(() => relationMatrixFromPreset(initialPreset));
  const [inspect, setInspect] = useState<string | null>(null);
  const [recent, setRecent] = useState<number[]>([]);
  const [message, setMessage] = useState('Click any matrix cell to toggle an ordered pair. Click a property to highlight its witness.');

  useEffect(() => {
    if (!recent.length) return undefined;
    const timer = window.setTimeout(() => setRecent([]), 850);
    return () => window.clearTimeout(timer);
  }, [recent]);

  const logic = useMemo(() => relationLogic(matrix), [matrix]);
  const activeProp = logic.props.find((item) => item.key === inspect);

  const reset = () => {
    const nextPreset = typeof spec.preset === 'string' ? spec.preset : 'le';
    setPreset(nextPreset);
    setMatrix(relationMatrixFromPreset(nextPreset));
    setInspect(null);
    setRecent([]);
    setMessage('Reset. Click any matrix cell to toggle an ordered pair.');
  };

  const choosePreset = (name: string) => {
    setPreset(name);
    setMatrix(relationMatrixFromPreset(name));
    setInspect(null);
    setRecent([]);
    setMessage(`Loaded preset. Inspect the live properties — every claim is recomputed from the matrix.`);
  };

  const toggleCell = (i: number, j: number) => {
    setPreset('custom');
    setInspect(null);
    setMatrix((current) => current.map((value, index) => (index === i * 4 + j ? !value : value)));
    setMessage('Custom relation — property checks and witnesses update immediately.');
  };

  const runClosure = (name: 'reflexive' | 'symmetric' | 'transitive') => {
    const { next, added } = reflectClosure(name, matrix);
    if (!added.length) {
      setMessage(`Already ${name}-closed: no pair needs to be added.`);
      return;
    }
    setPreset('custom');
    setInspect(null);
    setMatrix(next);
    setRecent(added);
    const pairs = added.map((index) => `(${REL_ELEMENTS[Math.floor(index / 4)]},${REL_ELEMENTS[index % 4]})`).join(', ');
    setMessage(`${name[0].toUpperCase()}${name.slice(1)} closure added ${added.length} pair${added.length === 1 ? '' : 's'}: ${pairs}.`);
  };

  return (
    <WidgetShell
      tag="relations"
      title="A relation is just a matrix you can edit"
      subtitle="Rows and columns are labelled 1–4. A lit cell means the ordered pair (row, column) belongs to R. Every property updates as you edit."
      onReset={reset}
    >
      <div className="lw-chip-row">
        {[
          ['le', 'x ≤ y'],
          ['eq', 'x = y'],
          ['parity', 'same parity'],
          ['divides', 'x divides y'],
          ['empty', 'empty'],
          ['universal', 'all pairs'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={cx('lw-chip', preset === value && 'active')}
            aria-pressed={preset === value}
            onClick={() => choosePreset(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="lw-rel-layout">
        <div>
          <div className="lw-matrix-wrap">
            <div className="lw-matrix" style={{ gridTemplateColumns: '28px repeat(4, minmax(40px, 1fr))' }}>
              <span className="lw-matrix-corner">R</span>
              {REL_ELEMENTS.map((label) => <span key={`h-${label}`} className="lw-matrix-head">{label}</span>)}
              {REL_ELEMENTS.map((rowLabel, i) => (
                <div key={`row-${rowLabel}`} className="lw-matrix-row">
                  <span className="lw-matrix-head lw-matrix-row-head">{rowLabel}</span>
                  {REL_ELEMENTS.map((_, j) => {
                    const index = i * 4 + j;
                    const on = matrix[index];
                    const witness = Boolean(activeProp?.cells.includes(index));
                    return (
                      <button
                        key={`c-${i}-${j}`}
                        type="button"
                        className={cx(
                          'lw-matrix-cell',
                          on && 'on',
                          recent.includes(index) && 'recent',
                          witness && 'witness',
                        )}
                        aria-label={`(${REL_ELEMENTS[i]}, ${REL_ELEMENTS[j]}) ${on ? 'in R' : 'not in R'}`}
                        aria-pressed={on}
                        onClick={() => toggleCell(i, j)}
                      >
                        {on ? '1' : '0'}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="lw-closure-row">
            <span className="lw-mini-label">Build a closure</span>
            <div className="lw-chip-row">
              {(['reflexive', 'symmetric', 'transitive'] as const).map((name) => (
                <button key={name} type="button" className="lw-chip" onClick={() => runClosure(name)}>
                  {name} closure
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lw-rel-side">
          <div className="lw-prop-list">
            {logic.props.map((item) => (
              <button
                key={item.key}
                type="button"
                className={cx('lw-prop', item.ok ? 'ok' : 'fail', inspect === item.key && 'active')}
                aria-pressed={inspect === item.key}
                onClick={() => setInspect(inspect === item.key ? null : item.key)}
              >
                <span className="lw-prop-icon" aria-hidden>{item.ok ? <Check size={12} /> : <X size={12} />}</span>
                <span className="lw-prop-copy">
                  <b>{item.name}</b>
                  <small>{item.note}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="lw-result-row">
        <Pill tone={logic.equivalence ? 'good' : 'neutral'}>equivalence {logic.equivalence ? '✓' : '✗'}</Pill>
        <Pill tone={logic.partialOrder ? 'good' : 'neutral'}>partial order {logic.partialOrder ? '✓' : '✗'}</Pill>
        {logic.totalOrder && <Pill tone="good">total order</Pill>}
      </div>
      <StatusLine tone={logic.equivalence || logic.partialOrder ? 'info' : 'neutral'}>{logic.summary}</StatusLine>
      <StatusLine tone="neutral">{message}{activeProp && activeProp.cells.length > 0 ? ' Highlighted cells form the witness for the selected property.' : ''}</StatusLine>
    </WidgetShell>
  );
}

/* ------------------------------------------------------------- functions */

const FUNC_DOMAIN = ['A', 'B', 'C', 'D'];

function surjectionCount(m: number, n: number): number {
  let total = 0;
  for (let i = 0; i <= n && i <= m; i += 1) {
    // Inclusion-exclusion over the n codomain elements, not the m domain ones.
    const term = comb(n, i) * Math.pow(n - i, m);
    total += i % 2 ? -term : term;
  }
  return total;
}

export function FunctionLab({ spec }: { spec: WidgetSpec }) {
  const initialM = spec.m === 3 ? 3 : 4;
  const initialN = spec.n === 3 ? 3 : 4;
  const [m, setM] = useState(initialM);
  const [n, setN] = useState(initialN);
  const [map, setMap] = useState<number[]>(() => Array.from({ length: initialM }, (_, i) => i % initialN));
  const [message, setMessage] = useState('Click an input node or use the selectors to change where each input points.');

  const reset = () => {
    setM(initialM);
    setN(initialN);
    setMap(Array.from({ length: initialM }, (_, i) => i % initialN));
    setMessage('Reset to the identity-like mapping. Click an input or a selector to edit.');
  };

  const changeSizes = (nextM: number, nextN: number) => {
    setM(nextM);
    setN(nextN);
    setMap(Array.from({ length: nextM }, (_, i) => i % nextN));
    setMessage(`Now exploring functions from a ${nextM}-element domain to a ${nextN}-element codomain.`);
  };

  const assign = (input: number, output: number) => {
    setMap((current) => current.map((value, index) => (index === input ? output : value)));
    setMessage(`Set f(${FUNC_DOMAIN[input]}) = ${output + 1}. Watch injectivity and surjectivity react.`);
  };

  const cycle = (input: number) => assign(input, (map[input] + 1) % n);

  const counts = useMemo(() => {
    const raw = Array.from({ length: n }, () => 0);
    map.forEach((target) => { raw[target] += 1; });
    return raw;
  }, [map, n]);

  const injective = counts.every((count) => count <= 1);
  const surjective = counts.every((count) => count >= 1);
  const bijective = injective && surjective;
  const collisions = counts.map((count, target) => ({ count, target })).filter((item) => item.count > 1);
  const missed = counts.map((count, target) => ({ count, target })).filter((item) => item.count === 0);

  const rows = Math.max(m, n);
  const height = Math.max(220, rows * 54 + 54);
  const leftX = 62;
  const rightX = 298;
  const yFor = (index: number, count: number) => {
    const total = Math.max(1, count);
    const gap = total === 1 ? 0 : Math.min(56, (height - 74) / (total - 1));
    const start = height / 2 - (gap * (total - 1)) / 2;
    return start + index * gap;
  };
  const domainY = Array.from({ length: m }, (_, i) => yFor(i, m));
  const codomainY = Array.from({ length: n }, (_, i) => yFor(i, n));
  const injectCount = m <= n ? fact(n) / fact(n - m) : 0;
  const ontoCount = surjectionCount(m, n);

  const preset = (kind: 'identity' | 'constant' | 'collide') => {
    let next: number[];
    if (kind === 'identity') next = Array.from({ length: m }, (_, i) => i % n);
    else if (kind === 'constant') next = Array.from({ length: m }, () => 0);
    else next = Array.from({ length: m }, (_, i) => (i === 0 ? 0 : Math.min(i, n - 1)));
    setMap(next);
    setMessage(
      kind === 'identity' ? 'Loaded the natural spread mapping.'
        : kind === 'constant' ? 'Constant mapping: every input lands on output 1.'
          : 'Loaded a collision-heavy mapping.',
    );
  };

  return (
    <WidgetShell
      tag="functions"
      title="Map every input, watch collisions"
      subtitle="A function gives each input exactly one arrow. Click an input node (or use a selector) to redirect it; collisions and missed outputs light up."
      onReset={reset}
    >
      <div className="lw-control-row">
        <div>
          <span className="lw-mini-label">Domain size</span>
          <Seg
            label="Domain size"
            value={String(m)}
            onChange={(value) => changeSizes(Number(value), n)}
            options={[{ value: '3', label: '3' }, { value: '4', label: '4' }]}
          />
        </div>
        <div>
          <span className="lw-mini-label">Codomain size</span>
          <Seg
            label="Codomain size"
            value={String(n)}
            onChange={(value) => changeSizes(m, Number(value))}
            options={[{ value: '3', label: '3' }, { value: '4', label: '4' }]}
          />
        </div>
        <div>
          <span className="lw-mini-label">Quick mappings</span>
          <div className="lw-chip-row">
            <button type="button" className="lw-chip" onClick={() => preset('identity')}>spread</button>
            <button type="button" className="lw-chip" onClick={() => preset('constant')}>constant</button>
            <button type="button" className="lw-chip" onClick={() => preset('collide')}>collide</button>
          </div>
        </div>
      </div>

      <div className="lw-func-layout">
        <div className="lw-func-canvas">
          <svg viewBox={`0 0 360 ${height}`} role="img" aria-label="Function mapping diagram">
            {map.map((target, input) => {
              const x1 = leftX + 22;
              const y1 = domainY[input];
              const x2 = rightX - 22;
              const y2 = codomainY[target];
              const bend = 70 + ((input * 19) % 44);
              return (
                <path
                  key={`${input}-${target}`}
                  d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`}
                  className={cx('lw-map-edge', `e${input % 4}`, counts[target] > 1 && 'collision')}
                />
              );
            })}
            {Array.from({ length: m }, (_, input) => (
              <g
                key={`d-${input}`}
                className="lw-map-node domain"
                role="button"
                tabIndex={0}
                aria-label={`Input ${FUNC_DOMAIN[input]} maps to ${map[input] + 1}. Activate to redirect.`}
                onClick={() => cycle(input)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); cycle(input); } }}
              >
                <circle cx={leftX} cy={domainY[input]} r="22" />
                <text x={leftX} y={domainY[input] + 5} textAnchor="middle">{FUNC_DOMAIN[input]}</text>
              </g>
            ))}
            {Array.from({ length: n }, (_, output) => (
              <g key={`o-${output}`} className={cx('lw-map-node codomain', counts[output] === 0 && 'missed', counts[output] > 1 && 'collision')}>
                <circle cx={rightX} cy={codomainY[output]} r="22" />
                <text x={rightX} y={codomainY[output] + 5} textAnchor="middle">{output + 1}</text>
                {counts[output] === 0 && <text x={rightX} y={codomainY[output] + 38} textAnchor="middle" className="lw-map-miss-note">missed</text>}
              </g>
            ))}
          </svg>
          <div className="lw-map-selects">
            {Array.from({ length: m }, (_, input) => (
              <label key={input} className="lw-map-select-row">
                <span>{FUNC_DOMAIN[input]}</span>
                <i aria-hidden>→</i>
                <select className="lw-select lw-select-sm" value={map[input]} onChange={(event) => assign(input, Number(event.target.value))} aria-label={`Output for input ${FUNC_DOMAIN[input]}`}>
                  {Array.from({ length: n }, (_, output) => <option key={output} value={output}>{output + 1}</option>)}
                </select>
              </label>
            ))}
          </div>
        </div>

        <div className="lw-func-side">
          <div className="lw-badge-stack">
            <Pill tone={injective ? 'good' : 'bad'}>injective {injective ? '✓' : '✗'}</Pill>
            <Pill tone={surjective ? 'good' : 'bad'}>surjective {surjective ? '✓' : '✗'}</Pill>
            <Pill tone={bijective ? 'good' : 'neutral'}>bijective {bijective ? '✓' : '✗'}</Pill>
          </div>
          <div className="lw-preimage-list">
            {counts.map((count, output) => (
              <div key={output} className={cx('lw-preimage', count === 0 && 'missed', count > 1 && 'collision')}>
                <b>{output + 1}</b>
                <span>{count === 0 ? 'hit by nobody' : `hit ${count}×`}</span>
              </div>
            ))}
          </div>
          <StatusLine tone={bijective ? 'good' : injective || surjective ? 'warm' : 'bad'}>
            {bijective
              ? 'Bijection: every input has a unique partner and every output is used. The function is invertible.'
              : injective && !surjective
                ? `Injective but not surjective: no collisions, yet ${missed.map((item) => item.target + 1).join(', ')} never ${missed.length === 1 ? 'is' : 'are'} hit. Possible only when the codomain is larger than the domain.`
                : surjective && !injective
                  ? `Surjective but not injective: every output is hit, but ${collisions.map((item) => `output ${item.target + 1}`).join(', ')} ${collisions.length === 1 ? 'has' : 'have'} multiple arrows. Possible only when the domain is larger than the codomain.`
                  : `Neither: collisions at ${collisions.map((item) => item.target + 1).join(', ') || '—'}; missed outputs ${missed.map((item) => item.target + 1).join(', ') || '—'}.`}
          </StatusLine>
          <p className="lw-note">For equal finite sets, injective ⇔ surjective ⇔ bijective. Pigeonhole is why.</p>
        </div>
      </div>

      <div className="lw-stat-grid lw-stat-grid-4">
        <div><span>all functions</span><b>{n}<sup>{m}</sup> = {Math.pow(n, m)}</b><small>n^m</small></div>
        <div><span>injections</span><b>{injectCount}</b><small>P(n,m)</small></div>
        <div><span>surjections</span><b>{ontoCount}</b><small>inclusion–exclusion</small></div>
        <div><span>bijections</span><b>{m === n ? fact(m) : 0}</b><small>{m === n ? 'm!' : 'only if m = n'}</small></div>
      </div>
      <StatusLine tone="neutral">{message}</StatusLine>
    </WidgetShell>
  );
}

/* --------------------------------------------------------------- lattice */

const LATTICE_NS = [6, 8, 12, 18, 30];

function divisorsOf(n: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= n; d += 1) if (n % d === 0) out.push(d);
  return out;
}

function omega(n: number): number {
  let value = n;
  let factors = 0;
  let divisor = 2;
  while (divisor * divisor <= value) {
    while (value % divisor === 0) { value /= divisor; factors += 1; }
    divisor += 1;
  }
  if (value > 1) factors += 1;
  return factors;
}

function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d += 1) if (n % d === 0) return false;
  return true;
}

export function LatticeLab({ spec }: { spec: WidgetSpec }) {
  const preferred = typeof spec.n === 'number' && LATTICE_NS.includes(spec.n) ? spec.n : 12;
  const [n, setN] = useState(preferred);
  const [selected, setSelected] = useState<number[]>([]);

  const divisors = useMemo(() => divisorsOf(n), [n]);
  const ranks = divisors.map(omega);
  const maxRank = Math.max(...ranks);
  const levels: number[][] = Array.from({ length: maxRank + 1 }, () => []);
  divisors.forEach((d, index) => levels[ranks[index]].push(d));
  const width = 400;
  const height = 62 + maxRank * 78;
  const positions = new Map<number, { x: number; y: number }>();
  levels.forEach((level, rank) => {
    const sorted = [...level].sort((a, b) => a - b);
    sorted.forEach((d, index) => {
      const x = sorted.length === 1 ? width / 2 : 68 + (index * (width - 136)) / (sorted.length - 1);
      positions.set(d, { x, y: 42 + rank * 78 });
    });
  });
  const covers: Array<[number, number]> = [];
  divisors.forEach((upper) => divisors.forEach((lower) => {
    if (upper > lower && upper % lower === 0 && isPrime(upper / lower)) covers.push([lower, upper]);
  }));

  const reset = () => { setN(preferred); setSelected([]); };

  const pick = (d: number) => {
    setSelected((current) => {
      if (current.includes(d)) return current.filter((item) => item !== d);
      if (current.length === 2) return [d];
      return [...current, d];
    });
  };

  const complementOf = (d: number) => divisors.filter((x) => gcd(d, x) === 1 && lcm(d, x) === n);
  const missingComplements = divisors.filter((d) => complementOf(d).length === 0);
  const isBoolean = missingComplements.length === 0;
  const selectedPair = selected.length === 2 ? [...selected].sort((a, b) => a - b) : null;
  const meet = selectedPair ? gcd(selectedPair[0], selectedPair[1]) : null;
  const join = selectedPair ? lcm(selectedPair[0], selectedPair[1]) : null;

  return (
    <WidgetShell
      tag="lattices"
      title="Meet, join and complements in a divisor lattice"
      subtitle="Nodes are divisors of n, ordered by divisibility (smaller below). Click one or two nodes to test meet = gcd, join = lcm, and complements."
      onReset={reset}
      caption={<>Cover edges join d to d·p for a prime p: all transitive divisibility links are omitted. In this lattice 1 is the bottom, n is the top, meet is gcd and join is lcm.</>}
    >
      <div className="lw-control-row">
        <div>
          <span className="lw-mini-label">Choose n</span>
          <div className="lw-chip-row">
            {LATTICE_NS.map((value) => (
              <button
                key={value}
                type="button"
                className={cx('lw-chip', n === value && 'active')}
                aria-pressed={n === value}
                onClick={() => { setN(value); setSelected([]); }}
              >
                n = {value}
              </button>
            ))}
          </div>
        </div>
        <div className="lw-lattice-facts">
          <Pill tone="neutral">{divisors.length} divisors</Pill>
          <Pill tone={isBoolean ? 'good' : 'warm'}>{isBoolean ? 'Boolean algebra ✓' : 'not Boolean'}</Pill>
        </div>
      </div>

      <div className="lw-lattice-layout">
        <div className="lw-lattice-canvas">
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Hasse diagram of divisors of ${n}`}>
            {covers.map(([lower, upper]) => {
              const a = positions.get(lower)!;
              const b = positions.get(upper)!;
              const hot = selected.length === 2 && (selected.includes(lower) || selected.includes(upper)) && meet !== null && join !== null && (lower === meet || lower === join || upper === meet || upper === join);
              return (
                <line
                  key={`${lower}-${upper}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  className={cx('lw-lattice-edge', hot && 'hot')}
                />
              );
            })}
            {divisors.map((d) => {
              const pos = positions.get(d)!;
              const isSelected = selected.includes(d);
              const isMeet = meet === d && selected.includes(d);
              const isJoin = join === d && selected.includes(d);
              return (
                <g
                  key={d}
                  className={cx('lw-lattice-node', isSelected && 'selected', isMeet && 'meet', isJoin && 'join')}
                  role="button"
                  tabIndex={0}
                  aria-label={`Divisor ${d}${isSelected ? ', selected' : ''}. Activate to select.`}
                  aria-pressed={isSelected}
                  onClick={() => pick(d)}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(d); } }}
                >
                  <circle cx={pos.x} cy={pos.y} r="22" />
                  <text x={pos.x} y={pos.y + 5} textAnchor="middle">{d}</text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="lw-lattice-side">
          <div className="lw-mini-label">Selected elements</div>
          <div className="lw-badge-stack">
            {selected.length === 0 && <span className="lw-placeholder">Click a divisor to inspect it, then a second one to compare.</span>}
            {selected.map((d) => <Pill key={d} tone="warm">{d}</Pill>)}
          </div>

          {selected.length === 1 && (() => {
            const d = selected[0];
            const comps = complementOf(d);
            return (
              <div className="lw-result-card lw-pop">
                <b>Complement check for {d}</b>
                <p>Need x with gcd({d}, x) = 1 and lcm({d}, x) = {n}.</p>
                {comps.length
                  ? <p>Complement: <b>{comps.join(', ')}</b> — {d} ∧ {comps[0]} = 1 and {d} ∨ {comps[0]} = {n}.</p>
                  : <p>No divisor x satisfies both equations — <b>{d} has no complement</b>.</p>}
              </div>
            );
          })()}

          {selectedPair && meet !== null && join !== null && (
            <div className="lw-result-card lw-pop">
              <b>{selectedPair[0]} and {selectedPair[1]}</b>
              <div className="lw-result-lines">
                <span><em>meet</em> = gcd({selectedPair[0]}, {selectedPair[1]}) = <b>{meet}</b></span>
                <span><em>join</em> = lcm({selectedPair[0]}, {selectedPair[1]}) = <b>{join}</b></span>
              </div>
              <small>Meet is the greatest common lower bound; join is the least common upper bound.</small>
            </div>
          )}

          {selected.length !== 2 && (
            <div className="lw-result-card">
              <b>{isBoolean ? 'Why this lattice is Boolean' : 'Why this lattice is not Boolean'}</b>
              {isBoolean ? (
                <p>
                  {n} is squarefree, so the divisor lattice is isomorphic to the power set of its {Math.round(Math.log2(divisors.length))} prime factors.
                  Every element has a complement — try 2 or {divisors.at(-2) ?? 1}.
                </p>
              ) : (
                <p>
                  No complement exists for <b>{missingComplements.slice(0, 4).join(', ')}</b>.
                  Bounded and distributive is not enough: a Boolean algebra needs a complement for every element.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </WidgetShell>
  );
}

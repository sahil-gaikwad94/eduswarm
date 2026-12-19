import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell, useUniqueId } from './shared';

/* ================================================================ helpers */

type Mat = number[][];

const EPS = 1e-9;

const clone = (m: Mat): Mat => m.map((row) => row.slice());
const clean = (v: number): number => (Math.abs(v) < 1e-10 ? 0 : v);

/** Compact exact-looking display: small fractions when they exist, else decimals. */
function frac(x: number): string {
  if (!Number.isFinite(x)) return '∞';
  if (Math.abs(x) < 1e-9) return '0';
  const sign = x < 0 ? '−' : '';
  const v = Math.abs(x);
  for (let q = 1; q <= 12; q += 1) {
    const p = Math.round(v * q);
    if (Math.abs(v - p / q) < 1e-7) return `${sign}${p}${q === 1 ? '' : `/${q}`}`;
  }
  return sign + v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

function det2(a: number, b: number, c: number, d: number): number {
  return a * d - b * c;
}

/** Eigenvalues of [[a, b], [c, d]]: real values, or a complex conjugate pair. */
function eig2(a: number, b: number, c: number, d: number) {
  const tr = a + d;
  const det = det2(a, b, c, d);
  const disc = tr * tr - 4 * det;
  if (disc >= -1e-9) {
    const root = Math.sqrt(Math.max(0, disc));
    const l1 = (tr + root) / 2;
    const l2 = (tr - root) / 2;
    return { real: true as const, l1, l2, disc, tr, det };
  }
  return { real: false as const, re: tr / 2, im: Math.sqrt(-disc) / 2, disc, tr, det };
}

function eigStr(a: number, b: number, c: number, d: number): string {
  const e = eig2(a, b, c, d);
  if (!e.real) return `${frac(e.re)} ± ${frac(e.im)}i`;
  if (Math.abs(e.l1 - e.l2) < 1e-7) return `${frac(e.l1)} (double)`;
  return `${frac(e.l1)}, ${frac(e.l2)}`;
}

/** One eigenvector for a real eigenvalue λ of [[a, b], [c, d]]. */
function eigVec(a: number, b: number, c: number, d: number, lambda: number): [number, number] | null {
  if (Math.abs(b) > EPS) return [b, lambda - a];
  if (Math.abs(c) > EPS) return [lambda - d, c];
  if (Math.abs(a - lambda) < EPS) return [1, 0];
  if (Math.abs(d - lambda) < EPS) return [0, 1];
  return null;
}

/** Full Gauss–Jordan trace: every elementary step with a plain-word reason. */
function rrefTrace(input: Mat): { steps: Array<{ op: string; rows: Mat }>; pivots: number[]; rref: Mat } {
  const rows = input.map((row) => row.map(Number));
  const m = rows.length;
  const n = rows[0]?.length ?? 0;
  const steps: Array<{ op: string; rows: Mat }> = [{ op: 'Start: the matrix as given.', rows: clone(rows) }];
  const pivots: number[] = [];
  let pivotRow = 0;
  for (let col = 0; col < n && pivotRow < m; col += 1) {
    let pick = -1;
    for (let r = pivotRow; r < m; r += 1) {
      if (Math.abs(rows[r][col]) > 1e-9) { pick = r; break; }
    }
    if (pick === -1) continue;
    if (pick !== pivotRow) {
      [rows[pivotRow], rows[pick]] = [rows[pick], rows[pivotRow]];
      steps.push({ op: `Swap R${pivotRow + 1} ↔ R${pick + 1}: bring a nonzero entry into the pivot position.`, rows: clone(rows) });
    }
    const pivot = rows[pivotRow][col];
    if (Math.abs(pivot - 1) > 1e-9) {
      rows[pivotRow] = rows[pivotRow].map((v) => clean(v / pivot));
      steps.push({ op: `R${pivotRow + 1} ← R${pivotRow + 1} / (${frac(pivot)}): make the pivot 1.`, rows: clone(rows) });
    }
    for (let r = 0; r < m; r += 1) {
      if (r === pivotRow) continue;
      const factor = rows[r][col];
      if (Math.abs(factor) <= 1e-9) continue;
      rows[r] = rows[r].map((v, j) => clean(v - factor * rows[pivotRow][j]));
      steps.push({ op: `R${r + 1} ← R${r + 1} − (${frac(factor)})·R${pivotRow + 1}: clear column ${col + 1} above and below the pivot.`, rows: clone(rows) });
    }
    pivots.push(col);
    pivotRow += 1;
  }
  return { steps, pivots, rref: rows };
}

/* ============================================================ shared bits */

function MatrixTable({ rows, pivotCells = [], caption }: { rows: Mat; pivotCells?: Array<[number, number]>; caption?: string }) {
  return (
    <div className="lw-matrix-wrap">
      <table className="lw-table lw-matrix" aria-label={caption || 'Matrix'}>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((value, c) => (
                <td key={c} className={cx(pivotCells.some(([pr, pc]) => pr === r && pc === c) && 'pivot')}>{frac(value)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {caption && <small className="lw-mono-hint">{caption}</small>}
    </div>
  );
}

function NumberField({ label, value, onChange, min = -4, max = 4, step = 1 }: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, clean(next))));
  return (
    <div className="lw-field lw-num-field">
      <span className="lw-mini-label">{label}</span>
      <div className="lw-stepper">
        <button type="button" className="lw-mini-btn" onClick={() => set(value - step)} aria-label={`Decrease ${label}`} disabled={value <= min}><Minus size={11} /></button>
        <b aria-live="polite">{frac(value)}</b>
        <button type="button" className="lw-mini-btn" onClick={() => set(value + step)} aria-label={`Increase ${label}`} disabled={value >= max}><Plus size={11} /></button>
      </div>
    </div>
  );
}

function Matrix2Fields({ m, onChange }: { m: [number, number, number, number]; onChange: (next: [number, number, number, number]) => void }) {
  const labels = ['a₁₁', 'a₁₂', 'a₂₁', 'a₂₂'];
  return (
    <div className="lw-matrix-fields">
      {m.map((value, i) => (
        <NumberField key={labels[i]} label={labels[i]} value={value} step={0.5} onChange={(next) => {
          const copy = [...m] as [number, number, number, number];
          copy[i] = next;
          onChange(copy);
        }} />
      ))}
    </div>
  );
}

function Arrow({ from, to, color, label }: { from: { x: number; y: number }; to: { x: number; y: number }; color: string; label?: string }) {
  const id = useUniqueId('arrow');
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const head = 7;
  const h1 = { x: to.x - head * Math.cos(angle - 0.45), y: to.y - head * Math.sin(angle - 0.45) };
  const h2 = { x: to.x - head * Math.cos(angle + 0.45), y: to.y - head * Math.sin(angle + 0.45) };
  return (
    <g>
      <defs>
        <marker id={id} markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
          <path d="M0,0 L7,3.5 L0,7 z" fill={color} />
        </marker>
      </defs>
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={color} strokeWidth={2.2} markerEnd={`url(#${id})`} />
      {label && <text x={to.x + 6} y={to.y - 6} fontSize="10.5" fontWeight="700" fill={color}>{label}</text>}
    </g>
  );
}

function Grid({ size = 320, step = 40 }: { size?: number; step?: number }) {
  const mid = size / 2;
  const lines = [];
  for (let x = mid % step; x <= size; x += step) lines.push(<line key={`v${x}`} x1={x} y1={0} x2={x} y2={size} className="lw-grid-line" />);
  for (let y = mid % step; y <= size; y += step) lines.push(<line key={`h${y}`} x1={0} y1={y} x2={size} y2={y} className="lw-grid-line" />);
  return (
    <g>
      {lines}
      <line x1={mid} y1={0} x2={mid} y2={size} className="lw-axis-line" />
      <line x1={0} y1={mid} x2={size} y2={mid} className="lw-axis-line" />
    </g>
  );
}

/* ================================================================ 1. matrix */

const MAT_PRESETS: Array<{ label: string; m: [number, number, number, number]; note: string }> = [
  { label: 'Identity', m: [1, 0, 0, 1], note: 'Does nothing: det = 1, both eigenvalues 1.' },
  { label: 'Rotate 90°', m: [0, -1, 1, 0], note: 'Turns the plane: det = 1 keeps area, eigenvalues ±i (no real direction is fixed).' },
  { label: 'Reflect', m: [1, 0, 0, -1], note: 'Flips one axis: det = −1, so orientation reverses while area is preserved.' },
  { label: 'Shear', m: [1, 1, 0, 1], note: 'Slides the top of the plane right: det = 1, eigenvalue 1 repeated but only one eigenvector.' },
  { label: 'Scale 2', m: [2, 0, 0, 2], note: 'Doubles every vector: det = 4, so area scales by 4.' },
  { label: 'Project', m: [1, 0, 0, 0], note: 'Squashes onto the x-axis: det = 0, rank 1, not invertible.' },
  { label: 'Squeeze', m: [1, 0, 0, 0.5], note: 'Halves heights: det = 1/2, area shrinks but nothing collapses.' },
];

export function MatrixMapLab({ spec }: { spec: WidgetSpec }) {
  const initial = useMemo<[number, number, number, number]>(() => {
    const raw = spec.matrix;
    if (Array.isArray(raw) && raw.length === 4 && raw.every((v) => typeof v === 'number')) return raw as [number, number, number, number];
    return [1, 1, 0, 1];
  }, [spec.matrix]);
  const [m, setM] = useState<[number, number, number, number]>(initial);
  const [a, b, c, d] = m;
  const det = det2(a, b, c, d);
  const rank = Math.abs(det) > 1e-9 ? 2 : m.some((v) => Math.abs(v) > 1e-9) ? 1 : 0;
  const eig = eig2(a, b, c, d);
  const S = 40;
  const O = { x: 160, y: 160 };
  const P = (x: number, y: number) => ({ x: O.x + x * S, y: O.y - y * S });
  const apply = (x: number, y: number) => ({ x: a * x + b * y, y: c * x + d * y });
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => { const q = apply(x, y); return P(q.x, q.y); });
  const ellipse = Array.from({ length: 73 }, (_, i) => {
    const t = (i / 72) * Math.PI * 2;
    const q = apply(Math.cos(t), Math.sin(t));
    return P(q.x, q.y);
  });
  const imgE1 = apply(1, 0);
  const imgE2 = apply(0, 1);
  const e1 = P(imgE1.x, imgE1.y);
  const e2 = P(imgE2.x, imgE2.y);

  return (
    <WidgetShell
      tag="matrix map"
      title="One matrix, one moving picture of the plane"
      subtitle="Change the four entries. The dashed square is the unit square; the filled shape is where the matrix sends it, and the two arrows are the images of the basis vectors."
      onReset={() => setM(initial)}
    >
      <div className="lw-chip-row">
        {MAT_PRESETS.map((preset) => (
          <button key={preset.label} type="button" className={cx('lw-chip', m.join(',') === preset.m.join(',') && 'active')} onClick={() => setM(preset.m)}>
            {preset.label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox="0 0 320 320" role="img" aria-label="Unit square and its image under the matrix">
            <Grid />
            <polygon points={corners.map((p) => `${p.x},${p.y}`).join(' ')} className="lw-map-image" />
            <polygon points={[P(0, 0), P(1, 0), P(1, 1), P(0, 1)].map((p) => `${p.x},${p.y}`).join(' ')} className="lw-map-unit" />
            <polyline points={ellipse.map((p) => `${p.x},${p.y}`).join(' ')} className="lw-map-circle" />
            <Arrow from={O} to={P(1, 0)} color="var(--lw-bad)" label="" />
            <Arrow from={O} to={P(0, 1)} color="var(--lw-info)" label="" />
            <Arrow from={O} to={e1} color="var(--lw-bad)" label="Ae₁" />
            <Arrow from={O} to={e2} color="var(--lw-info)" label="Ae₂" />
            <circle cx={O.x} cy={O.y} r={3} className="lw-origin-dot" />
          </svg>
        </div>
        <div className="lw-side">
          <Matrix2Fields m={m} onChange={setM} />
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>determinant</span><b>{frac(det)}</b></div>
            <div className="lw-stat"><span>rank</span><b>{rank}</b></div>
            <div className="lw-stat"><span>invertible?</span><b>{rank === 2 ? 'Yes' : 'No'}</b></div>
            <div className="lw-stat"><span>eigenvalues</span><b>{eigStr(a, b, c, d)}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={rank === 2 ? 'good' : 'bad'}>
        {rank === 2
          ? `det = ${frac(det)} ≠ 0: area scales by |det| = ${frac(Math.abs(det))}${det < 0 ? ' and orientation flips' : ''}. Distinct directions stay distinct, so the matrix is invertible.`
          : rank === 1
            ? 'det = 0: the whole plane is squashed onto one line. Many vectors collapse to the same image, so there is no inverse.'
            : 'The zero matrix sends every vector to the origin: rank 0, det 0, no inverse.'}
      </StatusLine>
      <p className="lw-note">{MAT_PRESETS.find((preset) => preset.m.join(',') === m.join(','))?.note || 'Try a matrix with det = 0 and watch the square flatten into a segment.'}</p>
    </WidgetShell>
  );
}

/* ================================================================== 2. rref */

const RREF_PRESETS: Array<{ label: string; matrix: Mat; note: string }> = [
  { label: 'Rank 2', matrix: [[1, 2, -1], [2, 4, 0], [3, 6, 1]], note: 'Column 2 is twice column 1, so one direction is dependent: rank 2, nullity 1.' },
  { label: 'Full rank', matrix: [[1, 2, 0], [0, 1, 3], [2, 1, 1]], note: 'Three pivots means rank 3: the only solution of Ax = 0 is x = 0.' },
  { label: 'Rank 1', matrix: [[1, 2, 3], [2, 4, 6], [3, 6, 9]], note: 'Every row is a multiple of the first: one pivot, nullity 2.' },
  { label: 'Augmented', matrix: [[1, 1, 2, 5], [2, 3, 1, 9], [0, 1, -3, -1]], note: 'The last column is b in Ax = b; a pivot in it means the system is inconsistent.' },
];

export function RrefLab({ spec }: { spec: WidgetSpec }) {
  const initial = useMemo<Mat>(() => {
    const raw = spec.matrix;
    if (Array.isArray(raw) && raw.every((row) => Array.isArray(row) && row.every((v) => typeof v === 'number'))) return raw as Mat;
    return RREF_PRESETS[0].matrix;
  }, [spec.matrix]);
  const [matrix, setMatrix] = useState<Mat>(initial);
  const [step, setStep] = useState(0);
  const trace = useMemo(() => rrefTrace(matrix), [matrix]);
  const shown = trace.steps[Math.min(step, trace.steps.length - 1)];
  const done = step >= trace.steps.length - 1;
  const n = matrix[0]?.length ?? 0;
  const rank = trace.pivots.length;
  const preset = RREF_PRESETS.find((item) => JSON.stringify(item.matrix) === JSON.stringify(matrix));

  const load = (next: Mat) => { setMatrix(next.map((row) => row.slice())); setStep(0); };

  return (
    <WidgetShell
      tag="row reduction"
      title="Eliminate one row operation at a time"
      subtitle="Each click performs exactly one elementary row operation. The pivots never change the solution set, so the final reduced matrix answers every question about Ax = 0 and Ax = b."
      onReset={() => { load(initial); }}
    >
      <div className="lw-chip-row">
        {RREF_PRESETS.map((item) => (
          <button key={item.label} type="button" className={cx('lw-chip', preset?.label === item.label && 'active')} onClick={() => load(item.matrix)}>
            {item.label}
          </button>
        ))}
      </div>
      <MatrixTable rows={shown.rows} pivotCells={trace.pivots.map((col, row) => [row, col] as [number, number])} caption={done ? 'Reduced row echelon form (RREF)' : 'Current matrix'} />
      <div className="lw-action-row">
        <button type="button" className="lw-btn" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}><Minus size={12} /> Previous</button>
        <button type="button" className="lw-btn lw-btn-primary" onClick={() => setStep((s) => Math.min(trace.steps.length - 1, s + 1))} disabled={done}><Plus size={12} /> Next step</button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStep(trace.steps.length - 1)} disabled={done}>Show RREF</button>
      </div>
      <StatusLine tone={done ? 'good' : 'info'}>
        <b>Step {Math.min(step, trace.steps.length - 1)} / {trace.steps.length - 1}:</b> {shown.op}
      </StatusLine>
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>rank (pivots)</span><b>{rank}</b></div>
        <div className="lw-stat"><span>nullity = n − rank</span><b>{n - rank}</b></div>
        <div className="lw-stat"><span>Ax = 0</span><b>{rank === n ? 'only x = 0' : 'infinitely many'}</b></div>
        <div className="lw-stat"><span>pivot columns</span><b>{trace.pivots.length ? trace.pivots.map((c) => c + 1).join(', ') : 'none'}</b></div>
      </div>
      <p className="lw-note">{preset?.note || 'Row operations replace the matrix by an equivalent one: same solutions, same rank.'}</p>
    </WidgetShell>
  );
}

/* ================================================================ 3. system */

const SYSTEM_PRESETS: Array<{ label: string; v: [number, number, number, number, number, number]; note: string }> = [
  { label: 'Unique', v: [1, 1, 2, 1, -1, 0], note: 'Two lines meeting once: det = −2 ≠ 0.' },
  { label: 'Parallel', v: [1, 1, 2, 1, 1, 4], note: 'Same left side, different right side: no point lies on both lines.' },
  { label: 'Coincident', v: [1, 1, 2, 2, 2, 4], note: 'The second equation is 2× the first: the same line twice, infinitely many points.' },
  { label: 'Vertical', v: [1, 0, 2, 0, 1, 1], note: 'x = 2 and y = 1: the intersection is (2, 1).' },
];

export function SystemLab({ spec }: { spec: WidgetSpec }) {
  const initial = useMemo<[number, number, number, number, number, number]>(() => {
    const raw = spec.system;
    if (Array.isArray(raw) && raw.length === 6 && raw.every((v) => typeof v === 'number')) return raw as [number, number, number, number, number, number];
    return SYSTEM_PRESETS[0].v;
  }, [spec.system]);
  const [v, setV] = useState<[number, number, number, number, number, number]>(initial);
  const [a, b, e, c, d, f] = v;
  const det = det2(a, b, c, d);
  const point = Math.abs(det) > 1e-9
    ? { x: (e * d - b * f) / det, y: (a * f - e * c) / det }
    : null;
  const S = 40;
  const O = { x: 160, y: 160 };
  const P = (x: number, y: number) => ({ x: O.x + x * S, y: O.y - y * S });
  const line = (coefA: number, coefB: number, rhs: number) => {
    if (Math.abs(coefB) > 1e-9) {
      const p1 = P(-4, (rhs - coefA * -4) / coefB);
      const p2 = P(4, (rhs - coefA * 4) / coefB);
      return [p1, p2];
    }
    if (Math.abs(coefA) > 1e-9) {
      const x = rhs / coefA;
      return [P(x, -4), P(x, 4)];
    }
    return null;
  };
  const l1 = line(a, b, e);
  const l2 = line(c, d, f);
  const rref = useMemo(() => rrefTrace([[a, b, e], [c, d, f]]), [a, b, c, d, e, f]);
  const rankA = rref.pivots.filter((col) => col < 2).length;
  const rankAug = rref.pivots.length;
  const kind = rankA === rankAug ? (rankA === 2 ? 'unique' : 'infinite') : 'none';
  const set = (index: number, next: number) => {
    const copy = [...v] as typeof v;
    copy[index] = next;
    setV(copy);
  };

  return (
    <WidgetShell
      tag="linear systems"
      title="Two equations, two lines, three possible stories"
      subtitle="Every 2×2 system is a pair of lines. Tune the six numbers and watch the intersection appear, disappear, or become the whole line."
      onReset={() => setV(initial)}
    >
      <div className="lw-chip-row">
        {SYSTEM_PRESETS.map((preset) => (
          <button key={preset.label} type="button" className={cx('lw-chip', v.join(',') === preset.v.join(',') && 'active')} onClick={() => setV(preset.v)}>
            {preset.label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox="0 0 320 320" role="img" aria-label="Two lines and their intersection">
            <Grid />
            {l1 && <line x1={l1[0].x} y1={l1[0].y} x2={l1[1].x} y2={l1[1].y} className="lw-line-bad" />}
            {l2 && <line x1={l2[0].x} y1={l2[0].y} x2={l2[1].x} y2={l2[1].y} className="lw-line-info" />}
            {point && (Math.abs(point.x) <= 4 && Math.abs(point.y) <= 4) && (
              <g>
                <circle cx={P(point.x, point.y).x} cy={P(point.x, point.y).y} r={5} className="lw-solution-dot" />
                <text x={P(point.x, point.y).x + 8} y={P(point.x, point.y).y - 8} fontSize="10.5" fontWeight="700" className="lw-solution-label">({frac(point.x)}, {frac(point.y)})</text>
              </g>
            )}
          </svg>
        </div>
        <div className="lw-side">
          <div className="lw-matrix-fields">
            <NumberField label="a · x, eq 1" value={a} onChange={(next) => set(0, next)} />
            <NumberField label="b · y, eq 1" value={b} onChange={(next) => set(1, next)} />
            <NumberField label="e, rhs 1" value={e} onChange={(next) => set(2, next)} />
            <NumberField label="c · x, eq 2" value={c} onChange={(next) => set(3, next)} />
            <NumberField label="d · y, eq 2" value={d} onChange={(next) => set(4, next)} />
            <NumberField label="f, rhs 2" value={f} onChange={(next) => set(5, next)} />
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>det(A)</span><b>{frac(det)}</b></div>
            <div className="lw-stat"><span>rank A</span><b>{rankA}</b></div>
            <div className="lw-stat"><span>rank [A|b]</span><b>{rankAug}</b></div>
            <div className="lw-stat"><span>solutions</span><b>{kind === 'unique' ? 'exactly 1' : kind === 'infinite' ? 'infinitely many' : 'none'}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={kind === 'unique' ? 'good' : kind === 'infinite' ? 'warm' : 'bad'}>
        {kind === 'unique'
          ? `det = ${frac(det)} ≠ 0: the lines meet exactly once at (${frac(point!.x)}, ${frac(point!.y)}). rank A = rank [A|b] = 2 = number of unknowns.`
          : kind === 'infinite'
            ? 'rank A = rank [A|b] < 2: the equations describe the same line, so every point on it solves both. Free variable available.'
            : 'rank A < rank [A|b]: the equations are incompatible (parallel lines). No point satisfies both.'}
      </StatusLine>
      <p className="lw-note">{SYSTEM_PRESETS.find((preset) => preset.v.join(',') === v.join(','))?.note || 'Consistency is exactly rank A = rank [A|b]; uniqueness additionally needs rank = number of unknowns.'}</p>
    </WidgetShell>
  );
}

/* ================================================================== 4. eigen */

const EIG_PRESETS: Array<{ label: string; m: [number, number, number, number]; note: string }> = [
  { label: 'Symmetric', m: [2, 1, 1, 2], note: 'Real symmetric: two perpendicular eigenvectors (here (1, 1) and (1, −1)) with eigenvalues 3 and 1.' },
  { label: 'Rotation', m: [0, -1, 1, 0], note: 'A 90° rotation fixes no real direction: eigenvalues ±i. Over the reals it is not diagonalisable.' },
  { label: 'Shear', m: [1, 1, 0, 1], note: 'Eigenvalue 1 is repeated but only one eigenvector exists: defective, not diagonalisable.' },
  { label: 'Projection', m: [1, 0, 0, 0], note: 'Eigenvalues 1 and 0: directions kept by the projection and directions killed by it.' },
  { label: 'Stretch', m: [3, 0, 0, 1], note: 'Diagonal: eigenvectors are the axes, eigenvalues 3 and 1.' },
];

export function EigenLab({ spec }: { spec: WidgetSpec }) {
  const initial = useMemo<[number, number, number, number]>(() => {
    const raw = spec.matrix;
    if (Array.isArray(raw) && raw.length === 4 && raw.every((v) => typeof v === 'number')) return raw as [number, number, number, number];
    return [2, 1, 1, 2];
  }, [spec.matrix]);
  const [m, setM] = useState<[number, number, number, number]>(initial);
  const [angle, setAngle] = useState(30);
  const [a, b, c, d] = m;
  const eig = eig2(a, b, c, d);
  const theta = (angle * Math.PI) / 180;
  const v = { x: Math.cos(theta), y: Math.sin(theta) };
  const av = { x: a * v.x + b * v.y, y: c * v.x + d * v.y };
  const cross = v.x * av.y - v.y * av.x;
  const isEig = Math.abs(cross) < 1e-6 && (Math.abs(av.x) + Math.abs(av.y)) > 1e-9;
  const ratio = isEig ? (Math.abs(v.x) > 1e-6 ? av.x / v.x : av.y / v.y) : null;
  const S = 40;
  const O = { x: 160, y: 160 };
  const P = (x: number, y: number) => ({ x: O.x + x * S, y: O.y - y * S });
  const realVecs = eig.real && Math.abs(eig.l1 - eig.l2) > 1e-7
    ? [eigVec(a, b, c, d, eig.l1), eigVec(a, b, c, d, eig.l2)].filter((vec): vec is [number, number] => Boolean(vec))
    : eig.real
      ? [eigVec(a, b, c, d, eig.l1)].filter((vec): vec is [number, number] => Boolean(vec))
      : [];
  const diagonalisable = eig.real && (Math.abs(eig.l1 - eig.l2) > 1e-7 || (Math.abs(b) < 1e-9 && Math.abs(c) < 1e-9));

  return (
    <WidgetShell
      tag="eigen"
      title="Find the directions a matrix only stretches"
      subtitle="Sweep the probe vector. When Av stays parallel to v, you have found an eigenvector and the scale factor is its eigenvalue."
      onReset={() => { setM(initial); setAngle(30); }}
    >
      <div className="lw-chip-row">
        {EIG_PRESETS.map((preset) => (
          <button key={preset.label} type="button" className={cx('lw-chip', m.join(',') === preset.m.join(',') && 'active')} onClick={() => setM(preset.m)}>
            {preset.label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox="0 0 320 320" role="img" aria-label="Probe vector and its image under the matrix">
            <Grid />
            {realVecs.map((vec, i) => {
              const len = Math.hypot(vec[0], vec[1]) || 1;
              const p1 = P(-vec[0] / len * 3.4, -vec[1] / len * 3.4);
              const p2 = P(vec[0] / len * 3.4, vec[1] / len * 3.4);
              return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} className="lw-eig-line" />;
            })}
            <Arrow from={O} to={P(v.x * 2, v.y * 2)} color="var(--lw-info)" label="v" />
            <Arrow from={O} to={P(av.x, av.y)} color={isEig ? 'var(--lw-good)' : 'var(--lw-warm)'} label="Av" />
          </svg>
        </div>
        <div className="lw-side">
          <Matrix2Fields m={m} onChange={setM} />
          <div className="lw-field">
            <span className="lw-mini-label">probe direction θ = {angle}°</span>
            <input className="lw-range" type="range" min={0} max={180} step={1} value={angle} onChange={(event) => setAngle(Number(event.target.value))} aria-label="Probe vector angle" />
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>trace a₁₁ + a₂₂</span><b>{frac(eig.tr)}</b></div>
            <div className="lw-stat"><span>det</span><b>{frac(eig.det)}</b></div>
            <div className="lw-stat"><span>eigenvalues</span><b>{eigStr(a, b, c, d)}</b></div>
            <div className="lw-stat"><span>diagonalisable over ℝ?</span><b>{diagonalisable ? 'Yes' : 'No'}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={isEig ? 'good' : 'info'}>
        {isEig
          ? `Av = ${frac(ratio ?? 0)}·v: this direction is an eigenvector with eigenvalue ${frac(ratio ?? 0)}. The matrix only scales it.`
          : `Av = (${frac(av.x)}, ${frac(av.y)}) is not parallel to v = (${frac(v.x)}, ${frac(v.y)}). Keep sweeping: the parallel direction is the eigenvector.`}
      </StatusLine>
      <p className="lw-note">Characteristic polynomial: λ² − {frac(eig.tr)}λ + {frac(eig.det)} = 0. {EIG_PRESETS.find((preset) => preset.m.join(',') === m.join(','))?.note || 'Trace = sum of eigenvalues, determinant = product of eigenvalues.'}</p>
    </WidgetShell>
  );
}

/* ===================================================================== 5. lu */

type LuSnapshot = { op: string; A: Mat; L: Mat; P: Mat };

function luTrace(input: Mat, pivoting: boolean): LuSnapshot[] {
  const n = input.length;
  const A = input.map((row) => row.slice());
  const L: Mat = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  const P: Mat = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  const snap = (op: string) => ({ op, A: clone(A), L: clone(L), P: clone(P) });
  const steps: LuSnapshot[] = [snap('Start: L = I, P = I, and the working matrix is A.')];
  for (let k = 0; k < n - 1; k += 1) {
    if (pivoting) {
      let best = k;
      for (let r = k + 1; r < n; r += 1) if (Math.abs(A[r][k]) > Math.abs(A[best][k])) best = r;
      if (best !== k) {
        [A[k], A[best]] = [A[best], A[k]];
        [P[k], P[best]] = [P[best], P[k]];
        for (let j = 0; j < k; j += 1) [L[k][j], L[best][j]] = [L[best][j], L[k][j]];
        steps.push(snap(`Swap R${k + 1} ↔ R${best + 1} (and the same rows of P and of the multipliers already stored in L).`));
      }
    }
    for (let r = k + 1; r < n; r += 1) {
      if (Math.abs(A[k][k]) < 1e-12) continue;
      const factor = A[r][k] / A[k][k];
      if (Math.abs(factor) < 1e-12) continue;
      for (let j = k; j < n; j += 1) A[r][j] = clean(A[r][j] - factor * A[k][j]);
      L[r][k] = clean(factor);
      steps.push(snap(`R${r + 1} ← R${r + 1} − (${frac(factor)})·R${k + 1}; store the multiplier ${frac(factor)} at L[${r + 1},${k + 1}].`));
    }
    if (Math.abs(A[k][k]) < 1e-12) steps.push(snap(`R${k + 1} has a zero pivot in column ${k + 1}: this matrix needs a row swap.`));
  }
  steps.push(snap('Done: the upper entries form U, the stored multipliers form L, and PA = LU.'));
  return steps;
}

const LU_PRESETS: Array<{ label: string; matrix: Mat; b: number[] }> = [
  { label: 'Classic 3×3', matrix: [[2, 1, 1], [4, 3, 3], [8, 7, 9]], b: [4, 10, 22] },
  { label: 'Needs a swap', matrix: [[0, 2, 1], [1, 1, 0], [2, 0, 1]], b: [3, 2, 3] },
  { label: 'Symmetric', matrix: [[4, 2, 2], [2, 5, 1], [2, 1, 3]], b: [10, 11, 9] },
];

function forwardSub(L: Mat, b: number[]): number[] {
  const n = b.length;
  const y = Array.from({ length: n }, () => 0);
  for (let i = 0; i < n; i += 1) {
    let sum = b[i];
    for (let j = 0; j < i; j += 1) sum -= L[i][j] * y[j];
    y[i] = sum / (L[i][i] || 1);
  }
  return y;
}

function backSub(U: Mat, y: number[]): number[] {
  const n = y.length;
  const x = Array.from({ length: n }, () => 0);
  for (let i = n - 1; i >= 0; i -= 1) {
    let sum = y[i];
    for (let j = i + 1; j < n; j += 1) sum -= U[i][j] * x[j];
    x[i] = Math.abs(U[i][i]) < 1e-12 ? 0 : sum / U[i][i];
  }
  return x;
}

export function LuLab({ spec }: { spec: WidgetSpec }) {
  const initialIndex = useMemo(() => {
    const label = typeof spec.preset === 'string' ? spec.preset.trim().toLowerCase() : '';
    if (!label) return 0;
    const found = LU_PRESETS.findIndex((preset) => preset.label.toLowerCase().includes(label));
    return found >= 0 ? found : 0;
  }, [spec.preset]);
  const [presetIndex, setPresetIndex] = useState(initialIndex);
  const [pivoting, setPivoting] = useState(false);
  const [step, setStep] = useState(0);
  const preset = LU_PRESETS[presetIndex];
  const trace = useMemo(() => luTrace(preset.matrix, pivoting), [preset.matrix, pivoting]);
  const shown = trace[Math.min(step, trace.length - 1)];
  const done = step >= trace.length - 1;
  const n = preset.matrix.length;
  const U = shown.A.map((row, i) => row.map((value, j) => (j >= i ? value : 0)));
  const x = done ? backSub(U, forwardSub(shown.L, shown.P.map((row) => row.reduce((sum, value, j) => sum + value * preset.b[j], 0)))) : null;
  const product = shown.P.map((prow, i) => Array.from({ length: n }, (_, j) => prow.reduce((sum, value, k) => sum + value * preset.matrix[k][j], 0)));
  const lu = shown.L.map((lrow, i) => Array.from({ length: n }, (_, j) => lrow.reduce((sum, value, k) => sum + value * U[k][j], 0)));
  const matches = product.every((row, i) => row.every((value, j) => Math.abs(value - lu[i][j]) < 1e-7));

  return (
    <WidgetShell
      tag="LU"
      title="Record elimination once, then reuse it"
      subtitle="Each step stores one multiplier in L instead of throwing it away. At the end U is the echelon matrix, L holds the steps, and PA = LU solves every right-hand side cheaply."
      onReset={() => { setStep(0); setPivoting(false); setPresetIndex(initialIndex); }}
    >
      <div className="lw-chip-row">
        {LU_PRESETS.map((item, i) => (
          <button key={item.label} type="button" className={cx('lw-chip', i === presetIndex && 'active')} onClick={() => { setPresetIndex(i); setStep(0); }}>
            {item.label}
          </button>
        ))}
        <button type="button" className={cx('lw-chip', pivoting && 'active')} aria-pressed={pivoting} onClick={() => { setPivoting((value) => !value); setStep(0); }}>
          Partial pivoting
        </button>
      </div>
      <div className="lw-triple">
        <MatrixTable rows={shown.A} caption={done ? 'U (upper part)' : 'Working matrix'} />
        <MatrixTable rows={shown.L} caption="L (multipliers)" />
        <MatrixTable rows={shown.P} caption="P (row swaps)" />
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}><Minus size={12} /> Previous</button>
        <button type="button" className="lw-btn lw-btn-primary" onClick={() => setStep((s) => Math.min(trace.length - 1, s + 1))} disabled={done}><Plus size={12} /> Next step</button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStep(trace.length - 1)} disabled={done}>Run to end</button>
      </div>
      <StatusLine tone={done ? 'good' : 'info'}>{shown.op}</StatusLine>
      {done && (
        <div className="lw-stat-grid">
          <div className="lw-stat"><span>PA = LU verified</span><b>{matches ? 'Yes' : 'Check pending'}</b></div>
          <div className="lw-stat"><span>Solve Ax = b, b = ({preset.b.join(', ')})</span><b>x = ({x?.map(frac).join(', ')})</b></div>
        </div>
      )}
      <p className="lw-note">Cost: about n³/3 multiplications for the factors, then only O(n²) for each new right-hand side. Without pivoting, a zero pivot stops the process; with pivoting, rows are exchanged and P records the swaps.</p>
    </WidgetShell>
  );
}

/* ================================================================= 6. markov */

const MARKOV_PRESETS: Array<{ label: string; a: number; b: number; note: string }> = [
  { label: 'Weather', a: 0.3, b: 0.2, note: 'The chain mixes quickly: after a few steps the distribution is almost stationary.' },
  { label: 'Sticky', a: 0.05, b: 0.05, note: 'Small off-diagonal mass: slow mixing, but still a regular chain.' },
  { label: 'Absorbing', a: 0, b: 0, note: 'Identity transition: nothing moves, and every distribution is stationary.' },
  { label: 'Drift', a: 0.8, b: 0.2, note: 'Strong drift toward state 1: the stationary distribution leans there.' },
];

export function MarkovLab({ spec }: { spec: WidgetSpec }) {
  const initial = useMemo<[number, number]>(() => {
    const raw = spec.markov;
    if (Array.isArray(raw) && raw.length === 2 && raw.every((v) => typeof v === 'number')) return raw as [number, number];
    return [MARKOV_PRESETS[0].a, MARKOV_PRESETS[0].b];
  }, [spec.markov]);
  const [ab, setAb] = useState<[number, number]>(initial);
  const [x, setX] = useState<[number, number]>([1, 0]);
  const [steps, setSteps] = useState(0);
  const [a, b] = ab;
  const P: Mat = [[1 - a, b], [a, 1 - b]];
  const step = (count: number) => {
    setX((current) => {
      let vec = current;
      for (let i = 0; i < count; i += 1) vec = [P[0][0] * vec[0] + P[0][1] * vec[1], P[1][0] * vec[0] + P[1][1] * vec[1]];
      return vec;
    });
    setSteps((s) => s + count);
  };
  const stationary: [number, number] | null = a + b > 1e-12 ? [b / (a + b), a / (a + b)] : null;
  const lambda2 = 1 - a - b;
  const regular = a > 0 && b > 0;

  return (
    <WidgetShell
      tag="Markov"
      title="Push a distribution forward until it stops moving"
      subtitle="P keeps total mass at 1 (each column sums to 1). Repeated multiplication pulls almost every starting vector toward the stationary distribution."
      onReset={() => { setAb(initial); setX([1, 0]); setSteps(0); }}
    >
      <div className="lw-chip-row">
        {MARKOV_PRESETS.map((preset) => (
          <button key={preset.label} type="button" className={cx('lw-chip', Math.abs(a - preset.a) < 1e-9 && Math.abs(b - preset.b) < 1e-9 && 'active')} onClick={() => { setAb([preset.a, preset.b] as [number, number]); setX([1, 0]); setSteps(0); }}>
            {preset.label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <div className="lw-side">
          <div className="lw-field">
            <span className="lw-mini-label">a = P(state 1 → state 0) = {a.toFixed(2)}</span>
            <input className="lw-range" type="range" min={0} max={1} step={0.05} value={a} onChange={(event) => { setAb([Number(event.target.value), b] as [number, number]); setSteps(0); }} aria-label="Transition from state 1 to state 0" />
          </div>
          <div className="lw-field">
            <span className="lw-mini-label">b = P(state 0 → state 1) = {b.toFixed(2)}</span>
            <input className="lw-range" type="range" min={0} max={1} step={0.05} value={b} onChange={(event) => { setAb([a, Number(event.target.value)] as [number, number]); setSteps(0); }} aria-label="Transition from state 0 to state 1" />
          </div>
          <MatrixTable rows={P} caption="P (columns sum to 1)" />
        </div>
        <div className="lw-side">
          {[0, 1].map((state) => (
            <div key={state} className="lw-bar-row">
              <span className="lw-mini-label">state {state}</span>
              <div className="lw-bar-track"><i className={state === 0 ? 'lw-bar-a' : 'lw-bar-b'} style={{ width: `${Math.round(x[state] * 100)}%` }} /></div>
              <b>{x[state].toFixed(3)}</b>
            </div>
          ))}
          <div className="lw-action-row">
            <button type="button" className="lw-btn lw-btn-primary" onClick={() => step(1)}>Step</button>
            <button type="button" className="lw-btn" onClick={() => step(5)}>+5 steps</button>
            <button type="button" className="lw-btn lw-btn-ghost" onClick={() => { setX([1, 0]); setSteps(0); }}>Reset vector</button>
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>steps</span><b>{steps}</b></div>
            <div className="lw-stat"><span>stationary π</span><b>{stationary ? `(${stationary[0].toFixed(3)}, ${stationary[1].toFixed(3)})` : 'any vector'}</b></div>
            <div className="lw-stat"><span>other eigenvalue</span><b>{frac(lambda2)}</b></div>
            <div className="lw-stat"><span>converges?</span><b>{regular ? 'Yes (regular)' : Math.abs(lambda2) < 1 ? 'Yes' : 'Not necessarily'}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={regular ? 'good' : 'warm'}>
        {regular
          ? `a, b > 0 makes the chain regular, so Pⁿ converges to the rank-one matrix with every column equal to π. The error shrinks like |1 − a − b|ⁿ = ${Math.abs(lambda2).toFixed(2)}ⁿ.`
          : a + b === 0
            ? 'With a = b = 0 nothing changes: P = I and every distribution is stationary. There is no unique limit from repeated multiplication.'
            : `One direction has no escape (a = 0 or b = 0): the limit can depend on the starting vector, even though π remains a fixed point.`}
      </StatusLine>
      <p className="lw-note">{MARKOV_PRESETS.find((preset) => Math.abs(a - preset.a) < 1e-9 && Math.abs(b - preset.b) < 1e-9)?.note || 'Stationary means Pπ = π: π is an eigenvector with eigenvalue 1. Convergence needs the other eigenvalue |1 − a − b| < 1.'}</p>
    </WidgetShell>
  );
}

import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell, useUniqueId } from './shared';

/* ================================================================ helpers */

type Vec2 = { x: number; y: number };
type Mat2 = [number, number, number, number];

const EPS = 1e-9;

/** Compact decimal: at most three places, trailing zeros removed, true minus sign. */
function fmt(x: number): string {
  if (!Number.isFinite(x)) return '∞';
  if (Math.abs(x) < 5e-4) return '0';
  const sign = x < 0 ? '−' : '';
  return sign + Math.abs(x).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

function normalize(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y);
  return len > EPS ? { x: v.x / len, y: v.y / len } : { x: 1, y: 0 };
}

/**
 * SVD of a 2x2 matrix from A^T A alone: its eigenvalues are the squared
 * singular values and its eigenvectors are the right singular vectors V.
 * U follows from A v_i = sigma_i u_i, with u_2 = 0 when sigma_2 = 0.
 */
function svd2(m: Mat2) {
  const [a, b, c, d] = m;
  const det = a * d - b * c;
  const fro2 = a * a + b * b + c * c + d * d; // trace of A^T A
  const disc = Math.sqrt(Math.max(0, fro2 * fro2 - 4 * det * det));
  const l1 = Math.max(0, (fro2 + disc) / 2);
  const s1 = Math.sqrt(l1);
  const l2 = l1 > 1e-12 ? Math.max(0, (det * det) / l1) : 0; // l1 l2 = det(A)^2
  const s2 = Math.sqrt(l2);

  // A^T A = [[p, q], [q, r]]; (q, l1 - p) is an eigenvector for l1 when q != 0.
  const p = a * a + c * c;
  const q = a * b + c * d;
  const r = b * b + d * d;
  let v1: Vec2;
  if (Math.abs(q) > 1e-12) v1 = normalize({ x: q, y: l1 - p });
  else if (p >= r) v1 = { x: 1, y: 0 };
  else v1 = { x: 0, y: 1 };
  // Fix the sign so the drawing is stable: point right, or up when vertical.
  if (v1.x < -1e-12 || (Math.abs(v1.x) <= 1e-12 && v1.y < 0)) v1 = { x: -v1.x, y: -v1.y };
  const v2: Vec2 = { x: -v1.y, y: v1.x };
  const u1 = s1 > EPS ? { x: (a * v1.x + b * v1.y) / s1, y: (c * v1.x + d * v1.y) / s1 } : null;
  const u2 = s2 > EPS ? { x: (a * v2.x + b * v2.y) / s2, y: (c * v2.x + d * v2.y) / s2 } : null;
  const rank = s2 > 1e-7 ? 2 : s1 > 1e-7 ? 1 : 0;
  const kappa = s2 > 1e-7 ? s1 / s2 : Infinity;
  return { s1, s2, v1, v2, u1, u2, det, rank, kappa };
}

/* ============================================================ shared bits */

function Arrow({ from, to, color, label, dashed = false }: {
  from: Vec2;
  to: Vec2;
  color: string;
  label?: string;
  dashed?: boolean;
}) {
  const id = useUniqueId('svd-arrow');
  const nearRight = to.x > 244;
  const labelY = Math.min(306, Math.max(13, to.y - 6));
  return (
    <g>
      <defs>
        <marker id={id} markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
          <path d="M0,0 L7,3.5 L0,7 z" fill={color} />
        </marker>
      </defs>
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke={color}
        strokeWidth={2.1}
        strokeDasharray={dashed ? '4 4' : undefined}
        markerEnd={`url(#${id})`}
      />
      {label && (
        <text x={nearRight ? to.x - 6 : to.x + 6} y={labelY} textAnchor={nearRight ? 'end' : 'start'} className="lw-svd-label" fill={color}>
          {label}
        </text>
      )}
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

function EntryField({ label, value, onChange }: { label: string; value: number; onChange: (next: number) => void }) {
  const set = (next: number) => onChange(Math.min(2, Math.max(-2, Math.round(next * 2) / 2)));
  return (
    <div className="lw-field lw-num-field">
      <span className="lw-mini-label">{label}</span>
      <div className="lw-stepper">
        <button type="button" className="lw-mini-btn" onClick={() => set(value - 0.5)} aria-label={`Decrease ${label}`} disabled={value <= -2}><Minus size={11} /></button>
        <b aria-live="polite">{fmt(value)}</b>
        <button type="button" className="lw-mini-btn" onClick={() => set(value + 0.5)} aria-label={`Increase ${label}`} disabled={value >= 2}><Plus size={11} /></button>
      </div>
    </div>
  );
}

/* ================================================================== widget */

const PRESETS: Array<{ label: string; m: Mat2; note: string }> = [
  { label: 'Identity', m: [1, 0, 0, 1], note: 'σ₁ = σ₂ = 1: the circle is fixed, so κ₂ = 1.' },
  { label: 'Rotation', m: [0, -1, 1, 0], note: 'A 90° rotation is orthogonal: both singular values are 1 and the circle maps to itself.' },
  { label: 'Squeeze', m: [2, 0, 0, 0.5], note: 'σ₁ = 2, σ₂ = 0.5: κ₂ = 4, while |det| = 1 keeps the area unchanged.' },
  { label: 'Symmetric', m: [2, 1, 1, 2], note: 'Symmetric: singular values are |eigenvalues| = 3 and 1, and U = V up to signs.' },
  { label: 'Singular', m: [1, 1, 1, 1], note: 'Rank 1: σ₁ = 2, σ₂ = 0, κ₂ = ∞. The kernel is the direction (1, −1).' },
];

const ENTRY_LABELS = ['a₁₁', 'a₁₂', 'a₂₁', 'a₂₂'];

export function SvdLab({ spec }: { spec: WidgetSpec }) {
  const initial = useMemo<Mat2>(() => {
    const raw = spec.matrix;
    if (Array.isArray(raw) && raw.length === 4 && raw.every((v) => typeof v === 'number')) {
      return raw.map((v) => Math.min(2, Math.max(-2, Math.round(v * 2) / 2))) as Mat2;
    }
    return [2, 1, 1, 2];
  }, [spec.matrix]);
  const [m, setM] = useState<Mat2>(initial);
  const [showV, setShowV] = useState<'u' | 'uv'>('u');
  const s = useMemo(() => svd2(m), [m]);
  const [a, b, c, d] = m;

  const O: Vec2 = { x: 160, y: 160 };
  const S = 140 / Math.max(1, s.s1); // keep the ellipse inside the 320 viewBox
  const P = (x: number, y: number): Vec2 => ({ x: O.x + x * S, y: O.y - y * S });
  const ellipse = Array.from({ length: 97 }, (_, i) => {
    const t = (i / 96) * Math.PI * 2;
    return P(a * Math.cos(t) + b * Math.sin(t), c * Math.cos(t) + d * Math.sin(t));
  });
  const preset = PRESETS.find((item) => item.m.join(',') === m.join(','));

  return (
    <WidgetShell
      tag="SVD"
      title="The unit circle, seen through a matrix"
      subtitle="Every 2×2 matrix turns the unit circle into an ellipse. The semi-axis lengths are the singular values σ₁ ≥ σ₂ and their directions are the columns of U; the pre-images that produce them are the columns of V."
      onReset={() => { setM(initial); setShowV('u'); }}
    >
      <div className="lw-chip-row">
        {PRESETS.map((item) => (
          <button key={item.label} type="button" className={cx('lw-chip', preset?.label === item.label && 'active')} onClick={() => setM(item.m)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox="0 0 320 320" role="img" aria-label="Unit circle and its image ellipse under the matrix, with singular axes">
            <Grid />
            <circle cx={O.x} cy={O.y} r={S} className="lw-svd-circle" />
            <polyline points={ellipse.map((p) => `${p.x},${p.y}`).join(' ')} className="lw-svd-ellipse" />
            <Arrow from={O} to={P(a, c)} color="var(--lw-bad)" label="Ae₁" />
            <Arrow from={O} to={P(b, d)} color="var(--lw-info)" label="Ae₂" />
            {s.u1 && <Arrow from={O} to={P(s.s1 * s.u1.x, s.s1 * s.u1.y)} color="var(--accent-strong)" label="σ₁u₁" />}
            {s.u2 && <Arrow from={O} to={P(s.s2 * s.u2.x, s.s2 * s.u2.y)} color="var(--lw-warm)" label="σ₂u₂" />}
            {showV === 'uv' && (
              <>
                <Arrow from={O} to={P(s.v1.x, s.v1.y)} color="var(--accent-strong)" label="v₁" dashed />
                <Arrow from={O} to={P(s.v2.x, s.v2.y)} color="var(--lw-warm)" label="v₂" dashed />
              </>
            )}
            <circle cx={O.x} cy={O.y} r={3} className="lw-origin-dot" />
          </svg>
          <div className="lw-svd-legend">
            <span><i className="lw-svd-key ellipse" />A(unit circle)</span>
            <span><i className="lw-svd-key circle" />unit circle</span>
            <span><i className="lw-svd-key axis1" />σ₁u₁</span>
            <span><i className="lw-svd-key axis2" />σ₂u₂</span>
            {showV === 'uv' && <span><i className="lw-svd-key pre" />pre-images vᵢ</span>}
          </div>
        </div>
        <div className="lw-side">
          <div className="lw-matrix-fields">
            {m.map((value, i) => (
              <EntryField
                key={ENTRY_LABELS[i]}
                label={ENTRY_LABELS[i]}
                value={value}
                onChange={(next) => {
                  const copy = [...m] as Mat2;
                  copy[i] = next;
                  setM(copy);
                }}
              />
            ))}
          </div>
          <Seg
            label="Show singular vectors"
            value={showV}
            options={[{ value: 'u', label: 'Images U' }, { value: 'uv', label: 'U + pre-images V' }]}
            onChange={setShowV}
          />
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>σ₁</span><b>{fmt(s.s1)}</b></div>
            <div className="lw-stat"><span>σ₂</span><b>{fmt(s.s2)}</b></div>
            <div className="lw-stat"><span>rank</span><b>{s.rank}</b></div>
            <div className="lw-stat"><span>κ₂ = σ₁/σ₂</span><b>{fmt(s.kappa)}</b></div>
            <div className="lw-stat"><span>det</span><b>{fmt(s.det)}</b></div>
            <div className="lw-stat"><span>area scale |det|</span><b>{fmt(Math.abs(s.det))}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={s.rank === 2 ? 'good' : s.rank === 1 ? 'warm' : 'bad'}>
        {s.rank === 2
          ? Math.abs(s.s1 - s.s2) < 1e-9
            ? `σ₁ = σ₂ = ${fmt(s.s1)}: the ellipse is a circle, κ₂ = 1, and A is a scalar multiple of an orthogonal matrix. Area scales by |det| = ${fmt(Math.abs(s.det))}.`
            : `Semi-axes σ₁ = ${fmt(s.s1)} and σ₂ = ${fmt(s.s2)}, so κ₂ = ${fmt(s.kappa)}. Area scales by σ₁σ₂ = |det| = ${fmt(Math.abs(s.det))}${s.det < 0 ? ', and orientation reverses because det < 0' : ''}.`
          : s.rank === 1
            ? `σ₂ = 0: the ellipse collapses to a segment of length 2σ₁ = ${fmt(2 * s.s1)} along u₁. The kernel is the v₂ direction, rank = 1, and κ₂ = ∞.`
            : 'A = 0: both singular values are 0, rank = 0, and κ₂ = ∞. Every vector maps to the origin.'}
      </StatusLine>
      <p className="lw-note">
        {preset?.note ?? 'The singular values are √(eigenvalues of AᵀA); their product is |det A| and their ratio is the 2-norm condition number.'}
      </p>
    </WidgetShell>
  );
}

import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell, useUniqueId } from './shared';

/* ================================================================ helpers */

type Vec = { x: number; y: number };

function frac(x: number): string {
  if (!Number.isFinite(x)) return '∞';
  if (Math.abs(x) < 1e-9) return '0';
  const sign = x < 0 ? '−' : '';
  const v = Math.abs(x);
  for (let q = 1; q <= 12; q += 1) {
    const p = Math.round(v * q);
    if (Math.abs(v - p / q) < 1e-6) return `${sign}${p}${q === 1 ? '' : `/${q}`}`;
  }
  return sign + v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

const rad = (degrees: number) => (degrees * Math.PI) / 180;

function vecAt(angle: number, length: number): Vec {
  return { x: Math.cos(rad(angle)) * length, y: Math.sin(rad(angle)) * length };
}

function cross(a: Vec, b: Vec): number {
  return a.x * b.y - a.y * b.x;
}

function Grid() {
  const size = 320;
  const mid = 160;
  const lines = [];
  for (let x = mid % 32; x <= size; x += 32) lines.push(<line key={`v${x}`} x1={x} y1={0} x2={x} y2={size} className="lw-grid-line" />);
  for (let y = mid % 32; y <= size; y += 32) lines.push(<line key={`h${y}`} x1={0} y1={y} x2={size} y2={y} className="lw-grid-line" />);
  return (
    <g>
      {lines}
      <line x1={mid} y1={0} x2={mid} y2={size} className="lw-axis-line" />
      <line x1={0} y1={mid} x2={size} y2={mid} className="lw-axis-line" />
    </g>
  );
}

function Arrow({ from, to, color, label }: { from: Vec; to: Vec; color: string; label?: string }) {
  const id = useUniqueId('span-arrow');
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
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={color} strokeWidth={2.4} markerEnd={`url(#${id})`} />
      {label && (
        <text x={to.x + 7} y={to.y - 7} fontSize="11" fontWeight="700" fill={color}>{label}</text>
      )}
    </g>
  );
}

/* ================================================================ presets */

type Preset = { label: string; a1: number; a2: number; target: number };

const PRESETS: Preset[] = [
  { label: 'Independent', a1: 20, a2: 110, target: 300 },
  { label: 'Collinear', a1: 30, a2: 30, target: 30 },
  { label: 'Opposite', a1: 30, a2: 210, target: 60 },
  { label: 'Reach check', a1: 0, a2: 90, target: 200 },
];

/* ================================================================= widget */

export function SpanLab({ spec }: { spec: WidgetSpec }) {
  const specPreset = typeof spec.preset === 'string' ? spec.preset.toLowerCase() : '';
  const initial = PRESETS.find((item) => item.label.toLowerCase().includes(specPreset)) ?? PRESETS[0];
  const [a1, setA1] = useState(initial.a1);
  const [a2, setA2] = useState(initial.a2);
  const [ta, setTa] = useState(initial.target);

  const v1 = vecAt(a1, 2);
  const v2 = vecAt(a2, 1.7);
  const target = vecAt(ta, 2.4);
  const det = cross(v1, v2);
  const rank = Math.abs(det) > 1e-6 ? 2 : 1;
  const targetParallel = Math.abs(cross(v1, target)) < 1e-6;
  const inSpan = rank === 2 || targetParallel;
  const c1 = rank === 2 ? cross(target, v2) / det : NaN;
  const c2 = rank === 2 ? cross(v1, target) / det : NaN;

  const S = 36;
  const O = { x: 160, y: 160 };
  const P = (v: Vec) => ({ x: O.x + v.x * S, y: O.y - v.y * S });
  const e1 = P(v1);
  const e2 = P(v2);
  const et = P(target);
  const combo1 = rank === 2 ? P({ x: c1 * v1.x, y: c1 * v1.y }) : null;
  // Long dashed line through the origin along v1, used when the span collapses to a line.
  const lineP = P({ x: -v1.x / 2 * 3.2, y: -v1.y / 2 * 3.2 });
  const lineQ = P({ x: v1.x / 2 * 3.2, y: v1.y / 2 * 3.2 });

  const pickPreset = (preset: Preset) => {
    setA1(preset.a1);
    setA2(preset.a2);
    setTa(preset.target);
  };

  return (
    <WidgetShell
      tag="span and rank"
      title="Can you reach the target with two arrows?"
      subtitle="A linear combination scales each arrow and adds them. Turn the two arrows and the target. When the arrows point in different directions they fill the whole plane; when they line up, the reachable set shrinks to a single line."
      onReset={() => pickPreset(initial)}
    >
      <div className="lw-chip-row">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={cx('lw-chip', a1 === preset.a1 && a2 === preset.a2 && ta === preset.target && 'active')}
            onClick={() => pickPreset(preset)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox="0 0 320 320" role="img" aria-label={`Two vectors v1 and v2, a target vector, and whether the target lies in their span. Rank is ${rank}.`}>
            <Grid />
            {rank === 1 && <line x1={lineP.x} y1={lineP.y} x2={lineQ.x} y2={lineQ.y} className="lw-span-ray" />}
            {rank === 2 && combo1 && (
              <polyline points={`${O.x},${O.y} ${combo1.x},${combo1.y} ${et.x},${et.y}`} className="lw-span-combo" />
            )}
            <Arrow from={O} to={e1} color="var(--lw-bad)" label="v1" />
            <Arrow from={O} to={e2} color="var(--lw-info)" label="v2" />
            <Arrow from={O} to={et} color={inSpan ? 'var(--lw-good)' : 'var(--lw-warm)'} label="target" />
            <circle cx={O.x} cy={O.y} r={3} className="lw-origin-dot" />
          </svg>
        </div>

        <div className="lw-side">
          <div className="lw-field">
            <span className="lw-mini-label">direction of v1: {a1}°</span>
            <input className="lw-range" type="range" min={0} max={355} step={5} value={a1} onChange={(event) => setA1(Number(event.target.value))} aria-label="Direction of first vector" />
          </div>
          <div className="lw-field">
            <span className="lw-mini-label">direction of v2: {a2}°</span>
            <input className="lw-range" type="range" min={0} max={355} step={5} value={a2} onChange={(event) => setA2(Number(event.target.value))} aria-label="Direction of second vector" />
          </div>
          <div className="lw-field">
            <span className="lw-mini-label">direction of target: {ta}°</span>
            <input className="lw-range" type="range" min={0} max={355} step={5} value={ta} onChange={(event) => setTa(Number(event.target.value))} aria-label="Direction of target vector" />
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>det[v1 v2]</span><b>{frac(det)}</b></div>
            <div className="lw-stat"><span>rank</span><b>{rank}</b></div>
            <div className="lw-stat"><span>span is</span><b>{rank === 2 ? 'the whole plane' : 'a line'}</b></div>
            <div className="lw-stat"><span>target reachable?</span><b>{inSpan ? 'Yes' : 'No'}</b></div>
          </div>
        </div>
      </div>

      {rank === 2 ? (
        <StatusLine tone={inSpan ? 'good' : 'info'}>
          v1 and v2 are independent, so their span is every point in the plane. The target is the combination{' '}
          <b>{frac(c1)}·v1 + {frac(c2)}·v2</b>. Those two numbers are the coordinates of the target in the basis (v1, v2).
        </StatusLine>
      ) : (
        <StatusLine tone={inSpan ? 'warm' : 'bad'}>
          v1 and v2 point along the same line, so det = 0 and the rank is 1. The span is only that line.{' '}
          {inSpan
            ? 'The target happens to lie on the line, but the combination is not unique: many pairs of coefficients work.'
            : 'The target leaves the line, so no mixture of v1 and v2 can ever reach it. This is the geometric meaning of an inconsistent system.'}
        </StatusLine>
      )}

      <p className="lw-note">
        Rank counts the independent directions. Two arrows on different lines carry two independent pieces of information (rank 2). Line them up and one direction is redundant (rank 1). Stretch a vector (change its length) and the span does not change; only its direction matters.
      </p>
    </WidgetShell>
  );
}

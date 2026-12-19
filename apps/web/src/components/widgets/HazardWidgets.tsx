import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ helpers */

const STEPS = 16;
const LABEL_W = 74;
const TIME_W = 246;

type Row = { label: string; values: number[]; tone: string };

function delayed(values: number[], delay: number, fallback = 0): number[] {
  return Array.from({ length: STEPS }, (_, t) => (t - delay >= 0 ? values[t - delay] : fallback));
}

function and(a: number[], b: number[]): number[] {
  return a.map((v, i) => v & b[i]);
}

function or(...rows: number[][]): number[] {
  return rows[0].map((_, i) => (rows.some((row) => row[i]) ? 1 : 0));
}

function not(values: number[]): number[] {
  return values.map((v) => 1 - v);
}

function Waveform({ row, index }: { row: Row; index: number }) {
  const cell = TIME_W / STEPS;
  const y = index * 26;
  const segments: Array<{ start: number; end: number; value: number }> = [];
  row.values.forEach((value, t) => {
    const last = segments[segments.length - 1];
    if (last && last.value === value && last.end === t) last.end = t + 1;
    else segments.push({ start: t, end: t + 1, value });
  });
  return (
    <g>
      <text x={0} y={y + 15} className="lw-wave-label">{row.label}</text>
      <line x1={LABEL_W} y1={y + 20} x2={LABEL_W + TIME_W} y2={y + 20} className="lw-wave-base" />
      {segments.map((segment, i) => (
        segment.value ? (
          <rect key={i} x={LABEL_W + segment.start * cell} y={y + 6} width={(segment.end - segment.start) * cell - 1} height={13} className={cx('lw-wave-high', row.tone)} />
        ) : null
      ))}
      {segments.some((segment) => segment.value === 0) && (
        <line x1={LABEL_W} y1={y + 20} x2={LABEL_W + TIME_W} y2={y + 20} className={cx('lw-wave-low', row.tone)} />
      )}
    </g>
  );
}

/* ================================================================= widget */

export function HazardLab({ spec }: { spec: WidgetSpec }) {
  const [direction, setDirection] = useState<'fall' | 'rise'>(spec.direction === 'rise' ? 'rise' : 'fall');
  const [invDelay, setInvDelay] = useState(2);
  const [andDelay, setAndDelay] = useState(1);
  const [consensus, setConsensus] = useState(false);
  const A = Array.from({ length: STEPS }, (_, t) => (direction === 'fall' ? (t < 2 ? 1 : 0) : t < 2 ? 0 : 1));
  const C = Array.from({ length: STEPS }, () => 1);
  const B = Array.from({ length: STEPS }, () => 1);
  const Ainv = delayed(not(A), invDelay);
  const path1 = delayed(and(A, C), andDelay);
  const path2 = delayed(and(Ainv, B), andDelay);
  const bridge = and(B, C);
  const F = delayed(or(path1, path2, ...(consensus ? [bridge] : [])), 1);
  const rows: Row[] = [
    { label: 'A', values: A, tone: 'ink' },
    { label: 'A′', values: Ainv, tone: 'info' },
    { label: 'AC', values: path1, tone: 'warm' },
    { label: 'A′B', values: path2, tone: 'info' },
    ...(consensus ? [{ label: 'BC', values: bridge, tone: 'good' }] : []),
    { label: 'F', values: F, tone: 'accent' },
  ];
  const steady = F[STEPS - 1];
  const glitchSteps = F.map((v, t) => (t >= 2 && v !== steady ? t : -1)).filter((t) => t >= 0);
  const glitch = glitchSteps.length > 0;
  const height = rows.length * 26 + 14;

  return (
    <WidgetShell
      tag="hazard"
      title="Watch a glitch appear and disappear"
      subtitle="F = AC + A′B with B = C = 1 while A changes. The two paths have different delays, so the OR can dip to 0 even though F must stay 1. Add the consensus term to bridge it."
      onReset={() => { setDirection('fall'); setInvDelay(2); setAndDelay(1); setConsensus(false); }}
    >
      <div className="lw-chip-row">
        <button type="button" className={cx('lw-chip', direction === 'fall' && 'active')} onClick={() => setDirection('fall')}>A: 1 → 0</button>
        <button type="button" className={cx('lw-chip', direction === 'rise' && 'active')} onClick={() => setDirection('rise')}>A: 0 → 1</button>
        <button type="button" className={cx('lw-chip', consensus && 'active')} aria-pressed={consensus} onClick={() => setConsensus((value) => !value)}>Add consensus BC</button>
      </div>
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox={`0 0 320 ${height}`} role="img" aria-label="Timing diagram of a static hazard">
            {rows.map((row, index) => <Waveform key={row.label} row={row} index={index} />)}
            {glitchSteps.map((t) => (
              <rect key={t} x={LABEL_W + t * (TIME_W / STEPS)} y={0} width={TIME_W / STEPS - 1} height={height - 6} className="lw-glitch-mark" />
            ))}
            {Array.from({ length: STEPS / 2 + 1 }, (_, i) => (
              <text key={i} x={LABEL_W + i * 2 * (TIME_W / STEPS)} y={height - 2} className="lw-wave-tick">{i * 2}</text>
            ))}
          </svg>
        </div>
        <div className="lw-side">
          <div className="lw-field">
            <span className="lw-mini-label">inverter delay = {invDelay}</span>
            <input className="lw-range" type="range" min={0} max={4} step={1} value={invDelay} onChange={(event) => setInvDelay(Number(event.target.value))} aria-label="Inverter delay" />
          </div>
          <div className="lw-field">
            <span className="lw-mini-label">AND gate delay = {andDelay}</span>
            <input className="lw-range" type="range" min={0} max={3} step={1} value={andDelay} onChange={(event) => setAndDelay(Number(event.target.value))} aria-label="AND gate delay" />
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>glitch?</span><b>{glitch ? `Yes · ${glitchSteps.length} time unit${glitchSteps.length === 1 ? '' : 's'}` : 'No'}</b></div>
            <div className="lw-stat"><span>steady F</span><b>{steady}</b></div>
            <div className="lw-stat"><span>path skew</span><b>{invDelay}</b></div>
            <div className="lw-stat"><span>consensus term</span><b>{consensus ? 'BC = 1' : 'absent'}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={glitch ? 'bad' : 'good'}>
        {glitch
          ? `F dips to 0 for ${glitchSteps.length} time unit(s) while both AC and A′B are 0. In hardware this is a static-1 hazard: the output should stay ${steady}.`
          : invDelay === 0
            ? 'With no inverter delay both product terms switch at the same moment, so the OR never dips: the hazard is delay-dependent.'
            : 'The consensus term BC is 1 throughout the transition and holds the OR at 1: the hazard is removed (at the cost of one extra AND gate).'}
      </StatusLine>
      <p className="lw-note">A static-1 hazard exists exactly when two adjacent 1s of F belong to different groups with no shared group on the K-map. The consensus term is algebraically redundant (AC + A′B + BC = AC + A′B) but electrically necessary for a glitch-free path.</p>
    </WidgetShell>
  );
}

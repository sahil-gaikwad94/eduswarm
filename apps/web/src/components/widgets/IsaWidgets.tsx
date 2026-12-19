import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ helpers */

type Mode = 'immediate' | 'direct' | 'indirect' | 'register' | 'regindirect' | 'indexed' | 'pcrelative' | 'base' | 'autoincrement';

const MODES: Array<{ value: Mode; label: string; syntax: string }> = [
  { value: 'immediate', label: 'Immediate', syntax: '#25' },
  { value: 'direct', label: 'Direct', syntax: '100' },
  { value: 'indirect', label: 'Indirect', syntax: '@100' },
  { value: 'register', label: 'Register', syntax: 'R2' },
  { value: 'regindirect', label: 'Register indirect', syntax: '(R2)' },
  { value: 'indexed', label: 'Indexed', syntax: '100(R2)' },
  { value: 'pcrelative', label: 'PC-relative', syntax: '20(PC)' },
  { value: 'base', label: 'Base + offset', syntax: '100(R3)' },
  { value: 'autoincrement', label: 'Autoincrement', syntax: '(R2)+' },
];

const memory = (address: number) => (address * 3 + 5) % 256;

function Bits({ value }: { value: number }) {
  return <>{value}</>;
}

/* ================================================================ widget */

export function AddressingLab({ spec }: { spec: WidgetSpec }) {
  const initial: Mode = MODES.some((mode) => mode.value === spec.mode) ? (spec.mode as Mode) : 'indexed';
  const [mode, setMode] = useState<Mode>(initial);
  const [r2, setR2] = useState(40);
  const [r3, setR3] = useState(60);
  const pc = 150;
  const A = 100;
  const disp = 20;
  const immediate = 25;

  let ea: number | null = null;
  let operand = immediate;
  let accesses = 0;
  let formula = '';
  let pointerCell: number | null = null;

  if (mode === 'immediate') {
    formula = 'operand = #25, embedded in the instruction';
  } else if (mode === 'register') {
    formula = `operand = R2 = ${r2}`;
    operand = r2;
  } else if (mode === 'direct') {
    ea = A;
    operand = memory(ea);
    accesses = 1;
    formula = `EA = A = ${A}`;
  } else if (mode === 'indirect') {
    pointerCell = A;
    ea = memory(A);
    operand = memory(ea);
    accesses = 2;
    formula = `EA = M[A] = M[${A}] = ${ea}`;
  } else if (mode === 'regindirect') {
    ea = r2;
    operand = memory(ea);
    accesses = 1;
    formula = `EA = R2 = ${r2}`;
  } else if (mode === 'indexed') {
    ea = A + r2;
    operand = memory(ea);
    accesses = 1;
    formula = `EA = A + R2 = ${A} + ${r2} = ${ea}`;
  } else if (mode === 'pcrelative') {
    ea = pc + disp;
    operand = memory(ea);
    accesses = 1;
    formula = `EA = PC + disp = ${pc} + ${disp} = ${ea}`;
  } else if (mode === 'base') {
    ea = A + r3;
    operand = memory(ea);
    accesses = 1;
    formula = `EA = base R3 + offset A = ${r3} + ${A} = ${ea}`;
  } else {
    ea = r2;
    operand = memory(ea);
    accesses = 1;
    formula = `EA = R2 = ${r2}, then R2 ← R2 + 1 = ${r2 + 1}`;
  }

  const addresses = new Set<number>();
  if (ea !== null) for (let d = -4; d <= 4; d += 1) addresses.add((ea + d + 256) % 256);
  if (pointerCell !== null) {
    addresses.add(pointerCell);
    addresses.add(memory(pointerCell));
  }
  addresses.add(r2);
  const tape = [...addresses].sort((a, b) => a - b).slice(0, 16);
  const syntax = MODES.find((item) => item.value === mode)?.syntax ?? '';

  return (
    <WidgetShell
      tag="addressing"
      title="Follow the operand home"
      subtitle="Pick a mode and move the registers. The instruction field is one number; the effective address is another; the operand is what finally gets loaded."
      onReset={() => { setMode(initial); setR2(40); setR3(60); }}
    >
      <div className="lw-chip-row">
        {MODES.map((item) => (
          <button key={item.value} type="button" className={cx('lw-chip', item.value === mode && 'active')} onClick={() => setMode(item.value)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lw-isa-instruction" aria-label="Current instruction">
        <span className="lw-mono-hint">LOAD R1, </span>
        <b>{syntax}</b>
        <span className="lw-isa-arrow" aria-hidden>→</span>
        <b className="lw-isa-operand">{operand}</b>
      </div>
      <div className="lw-split">
        <div className="lw-side">
          <div className="lw-isa-formula">{formula}</div>
          <div className="lw-matrix-fields">
            <div className="lw-field lw-num-field">
              <span className="lw-mini-label">R2</span>
              <div className="lw-stepper">
                <button type="button" className="lw-mini-btn" onClick={() => setR2((v) => Math.max(0, v - 5))} aria-label="Decrease R2"><Minus size={11} /></button>
                <b><Bits value={r2} /></b>
                <button type="button" className="lw-mini-btn" onClick={() => setR2((v) => Math.min(255, v + 5))} aria-label="Increase R2"><Plus size={11} /></button>
              </div>
            </div>
            <div className="lw-field lw-num-field">
              <span className="lw-mini-label">R3 (base)</span>
              <div className="lw-stepper">
                <button type="button" className="lw-mini-btn" onClick={() => setR3((v) => Math.max(0, v - 5))} aria-label="Decrease R3"><Minus size={11} /></button>
                <b><Bits value={r3} /></b>
                <button type="button" className="lw-mini-btn" onClick={() => setR3((v) => Math.min(255, v + 5))} aria-label="Increase R3"><Plus size={11} /></button>
              </div>
            </div>
            <div className="lw-field lw-num-field">
              <span className="lw-mini-label">PC (next)</span>
              <div className="lw-stepper"><b>{pc}</b></div>
            </div>
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>effective address</span><b>{ea === null ? 'none' : ea}</b></div>
            <div className="lw-stat"><span>operand</span><b>{operand}</b></div>
            <div className="lw-stat"><span>memory accesses</span><b>{accesses}</b></div>
            <div className="lw-stat"><span>mode</span><b>{MODES.find((item) => item.value === mode)?.label}</b></div>
          </div>
        </div>
        <div className="lw-side">
          <span className="lw-mini-label">memory window (address: value)</span>
          <div className="lw-memory-tape">
            {tape.map((address) => (
              <div key={address} className={cx('lw-mem-cell', address === ea && 'ea', address === pointerCell && 'ptr')}>
                <small>{address}</small>
                <b>{memory(address)}</b>
                {address === ea && <span className="lw-mem-tag">EA</span>}
                {address === pointerCell && <span className="lw-mem-tag">A</span>}
              </div>
            ))}
          </div>
          <p className="lw-note">
            The EA cell holds the operand{pointerCell !== null ? '; the A cell holds the pointer that became the EA' : ''}.
            {mode === 'immediate' || mode === 'register' ? ' No memory access at all: the operand is already in the instruction or a register.' : ''}
          </p>
        </div>
      </div>
      <StatusLine tone={accesses === 0 ? 'good' : accesses === 2 ? 'warm' : 'info'}>
        {accesses === 0
          ? 'Zero memory accesses: fastest, and the operand is fixed by the instruction or register contents.'
          : accesses === 1
            ? 'One memory access: compute the EA, then read M[EA].'
            : 'Two memory accesses: first the pointer M[A], then the operand M[EA]. Indirect addressing buys flexibility with a slower instruction.'}
      </StatusLine>
      <p className="lw-note">In a load–store ISA, only LOAD and STORE touch memory; arithmetic uses registers. The addressing mode is the bridge between the instruction's fields and the memory address it names.</p>
    </WidgetShell>
  );
}

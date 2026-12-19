import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type Control = {
  RegWrite: 0 | 1;
  RegDst: 0 | 1;
  ALUSrc: 0 | 1;
  MemRead: 0 | 1;
  MemWrite: 0 | 1;
  MemToReg: 0 | 1;
  Branch: 0 | 1;
  ALUOp: 'ADD' | 'SUB';
};

type Preset = {
  id: string;
  label: string;
  asm: string;
  rs: number;
  rt: number;
  rd?: number;
  imm?: number;
  control: Control;
  effect: string;
};

const REG = [0, 5, 7, 9];
const MEM: Record<number, number> = { 15: 42, 16: 99, 100: 1 };
const PC = 100;

const PRESETS: Preset[] = [
  {
    id: 'add', label: 'ADD', asm: 'ADD R1, R2, R3', rs: 2, rt: 3, rd: 1,
    control: { RegWrite: 1, RegDst: 1, ALUSrc: 0, MemRead: 0, MemWrite: 0, MemToReg: 0, Branch: 0, ALUOp: 'ADD' },
    effect: 'R1 receives R2 + R3 = 16.',
  },
  {
    id: 'addi', label: 'ADDI', asm: 'ADDI R1, R2, 8', rs: 2, rt: 1, imm: 8,
    control: { RegWrite: 1, RegDst: 0, ALUSrc: 1, MemRead: 0, MemWrite: 0, MemToReg: 0, Branch: 0, ALUOp: 'ADD' },
    effect: 'R1 receives R2 + 8 = 15; the immediate comes from sign-extend.',
  },
  {
    id: 'load', label: 'LOAD', asm: 'LOAD R1, 8(R2)', rs: 2, rt: 1, imm: 8,
    control: { RegWrite: 1, RegDst: 0, ALUSrc: 1, MemRead: 1, MemWrite: 0, MemToReg: 1, Branch: 0, ALUOp: 'ADD' },
    effect: 'Address R2 + 8 = 15, so R1 receives M[15] = 42.',
  },
  {
    id: 'store', label: 'STORE', asm: 'STORE R1, 8(R2)', rs: 2, rt: 1, imm: 8,
    control: { RegWrite: 0, RegDst: 0, ALUSrc: 1, MemRead: 0, MemWrite: 1, MemToReg: 0, Branch: 0, ALUOp: 'ADD' },
    effect: 'Address R2 + 8 = 15, and M[15] receives R1 = 5.',
  },
  {
    id: 'beq', label: 'BEQ', asm: 'BEQ R1, R2, 2', rs: 1, rt: 2, imm: 2,
    control: { RegWrite: 0, RegDst: 0, ALUSrc: 0, MemRead: 0, MemWrite: 0, MemToReg: 0, Branch: 1, ALUOp: 'SUB' },
    effect: 'R1 − R2 = −2 ≠ 0, so the branch is not taken and PC becomes 104.',
  },
];

const STAGES = ['Fetch', 'Decode', 'Execute', 'Memory', 'Writeback'];
const SIGNALS: Array<keyof Control> = ['RegWrite', 'RegDst', 'ALUSrc', 'MemRead', 'MemWrite', 'MemToReg', 'Branch', 'ALUOp'];

/* ================================================================ widget */

export function DatapathLab({ spec }: { spec: WidgetSpec }) {
  const initial = PRESETS.find((preset) => preset.id === spec.instruction) ?? PRESETS[0];
  const [id, setId] = useState(initial.id);
  const [stage, setStage] = useState(-1);
  const preset = PRESETS.find((item) => item.id === id) ?? PRESETS[0];
  const c = preset.control;
  const rsValue = REG[preset.rs];
  const rtValue = REG[preset.rt];
  const aluB = c.ALUSrc ? (preset.imm ?? 0) : rtValue;
  const alu = c.ALUOp === 'SUB' ? rsValue - rtValue : rsValue + aluB;
  const address = alu;
  const writeReg = c.RegDst ? preset.rd ?? 0 : preset.rt;
  const memoryValue = MEM[address] ?? 0;
  const writeData = c.MemToReg ? memoryValue : alu;
  const zero = alu === 0;
  const nextPc = c.Branch && zero ? PC + 4 + (preset.imm ?? 0) * 4 : PC + 4;

  const details = [
    `PC = ${PC} reads the instruction from memory (IR ← ${preset.asm}); PC becomes ${PC + 4}.`,
    `Register file reads R${preset.rs} = ${rsValue} and R${preset.rt} = ${rtValue}; sign-extend turns the immediate into ${preset.imm ?? '–'}.`,
    c.ALUOp === 'SUB'
      ? `ALU subtracts: ${rsValue} − ${rtValue} = ${alu}; zero = ${zero ? 1 : 0}.`
      : `ALU ${c.ALUSrc ? 'adds the immediate' : 'adds the register'}: ${rsValue} + ${aluB} = ${alu}.`,
    c.MemRead
      ? `Data memory reads M[${address}] = ${memoryValue}.`
      : c.MemWrite
        ? `Data memory writes M[${address}] ← ${rsValue}.`
        : c.Branch
          ? `The branch decision uses zero = ${zero ? 1 : 0}; PC source selects ${zero ? 'the branch target' : 'PC + 4'}.`
          : 'No memory operation; the memory stage is idle.',
    c.RegWrite
      ? `Register file writes R${writeReg} ← ${writeData} (${c.MemToReg ? 'from memory' : 'from the ALU'}).`
      : 'No register write: RegWrite = 0.',
  ];

  const activeParts = [
    ['PC', 'IM'],
    ['RF', 'SE'],
    ['ALU', 'ALUSrc', 'Branch'],
    ['DM', 'PCSrc'],
    ['RF', 'MemToReg'],
  ];

  return (
    <WidgetShell
      tag="datapath"
      title="Follow one instruction through the CPU"
      subtitle="Pick an instruction, then step through the five stages. The highlighted blocks are the ones doing work, and the control signals show what the control unit asserts."
      onReset={() => { setId(initial.id); setStage(-1); }}
    >
      <div className="lw-chip-row">
        {PRESETS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => { setId(item.id); setStage(-1); }}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lw-isa-instruction">
        <b>{preset.asm}</b>
        <span className="lw-isa-arrow" aria-hidden>·</span>
        <span className="lw-isa-operand">PC = {PC}</span>
      </div>
      <div className="lw-datapath-stages">
        {STAGES.map((name, index) => (
          <button key={name} type="button" className={cx('lw-stage', index === stage && 'active', index < stage && 'past')} onClick={() => setStage(index)} aria-pressed={index === stage}>
            <small>{index + 1}</small>
            <b>{name}</b>
            <span>{activeParts[index].join(' · ')}</span>
          </button>
        ))}
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn" onClick={() => setStage((s) => Math.max(-1, s - 1))} disabled={stage < 0}>previous</button>
        <button type="button" className="lw-btn lw-btn-primary" onClick={() => setStage((s) => Math.min(STAGES.length - 1, s + 1))} disabled={stage >= STAGES.length - 1}>next stage</button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStage(STAGES.length - 1)}>run to end</button>
      </div>
      <div className="lw-signal-grid" aria-label="Control signals for this instruction">
        {SIGNALS.map((signal) => (
          <div key={signal} className={cx('lw-signal', c[signal] === 0 && 'off')}>
            <span>{signal}</span>
            <b>{String(c[signal])}</b>
          </div>
        ))}
      </div>
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>ALU result</span><b>{alu}</b></div>
        <div className="lw-stat"><span>memory address</span><b>{address}</b></div>
        <div className="lw-stat"><span>value written</span><b>{c.RegWrite ? `R${writeReg} ← ${writeData}` : 'none'}</b></div>
        <div className="lw-stat"><span>next PC</span><b>{nextPc}</b></div>
      </div>
      <StatusLine tone={stage < 0 ? 'info' : 'good'}>
        {stage < 0
          ? `${preset.effect} Press "next stage" to start the cycle.`
          : `Stage ${stage + 1} (${STAGES[stage]}): ${details[stage]}`}
      </StatusLine>
      <p className="lw-note">In the single-cycle design every instruction takes one clock, so the clock period is set by the slowest one. Multi-cycle and pipelined designs reuse these blocks across phases to shorten the clock.</p>
    </WidgetShell>
  );
}

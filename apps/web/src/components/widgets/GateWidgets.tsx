import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ netlist */

type GateType = 'AND' | 'OR' | 'XOR' | 'NAND' | 'NOR' | 'NOT' | 'MUX';

type GateNode = { id: string; gate: GateType; ins: string[]; x: number; y: number };

type Circuit = {
  id: string;
  label: string;
  inputs: string[];
  nodes: GateNode[];
  outputs: Array<{ label: string; wire: string }>;
  height: number;
  note: string;
};

const CIRCUITS: Circuit[] = [
  {
    id: 'half',
    label: 'Half adder',
    inputs: ['A', 'B'],
    nodes: [
      { id: 'sum', gate: 'XOR', ins: ['A', 'B'], x: 140, y: 50 },
      { id: 'carry', gate: 'AND', ins: ['A', 'B'], x: 140, y: 118 },
    ],
    outputs: [{ label: 'Sum', wire: 'sum' }, { label: 'Carry', wire: 'carry' }],
    height: 160,
    note: 'Sum is XOR (exactly one input), carry is AND (both inputs).',
  },
  {
    id: 'mux',
    label: '2:1 MUX',
    inputs: ['I0', 'I1', 'S'],
    nodes: [{ id: 'y', gate: 'MUX', ins: ['I0', 'I1', 'S'], x: 150, y: 80 }],
    outputs: [{ label: 'Y', wire: 'y' }],
    height: 170,
    note: 'The selector S chooses I0 when 0 and I1 when 1: Y = S′I0 + SI1.',
  },
  {
    id: 'nandxor',
    label: 'XOR from NAND',
    inputs: ['A', 'B'],
    nodes: [
      { id: 't1', gate: 'NAND', ins: ['A', 'B'], x: 100, y: 60 },
      { id: 't2', gate: 'NAND', ins: ['A', 't1'], x: 190, y: 30 },
      { id: 't3', gate: 'NAND', ins: ['B', 't1'], x: 190, y: 100 },
      { id: 'y', gate: 'NAND', ins: ['t2', 't3'], x: 280, y: 65 },
    ],
    outputs: [{ label: 'Y', wire: 'y' }],
    height: 150,
    note: 'Four NANDs make XOR: t1 = (AB)′, t2 = A NAND t1, t3 = B NAND t1, Y = t2 NAND t3.',
  },
  {
    id: 'full',
    label: 'Full adder',
    inputs: ['A', 'B', 'Cin'],
    nodes: [
      { id: 'x1', gate: 'XOR', ins: ['A', 'B'], x: 120, y: 40 },
      { id: 'a1', gate: 'AND', ins: ['A', 'B'], x: 120, y: 100 },
      { id: 's', gate: 'XOR', ins: ['x1', 'Cin'], x: 230, y: 40 },
      { id: 'a2', gate: 'AND', ins: ['x1', 'Cin'], x: 230, y: 100 },
      { id: 'cout', gate: 'OR', ins: ['a1', 'a2'], x: 330, y: 70 },
    ],
    outputs: [{ label: 'Sum', wire: 's' }, { label: 'Cout', wire: 'cout' }],
    height: 160,
    note: 'Sum is parity of the three inputs; Cout is their majority.',
  },
];

function gateValue(gate: GateType, ins: number[]): number {
  const [a = 0, b = 0, c = 0] = ins;
  if (gate === 'AND') return a && b;
  if (gate === 'OR') return a || b;
  if (gate === 'XOR') return a ^ b;
  if (gate === 'NAND') return Number(!(a && b));
  if (gate === 'NOR') return Number(!(a || b));
  if (gate === 'NOT') return Number(!a);
  return c ? b : a; // MUX: ins = [I0, I1, S]
}

function evaluate(circuit: Circuit, inputBits: Record<string, number>): Record<string, number> {
  const wire: Record<string, number> = { ...inputBits };
  const pending = [...circuit.nodes];
  const done = new Set<string>();
  while (pending.length) {
    let progress = false;
    for (let i = pending.length - 1; i >= 0; i -= 1) {
      const node = pending[i];
      if (node.ins.every((name) => name in wire)) {
        wire[node.id] = gateValue(node.gate, node.ins.map((name) => wire[name]));
        done.add(node.id);
        pending.splice(i, 1);
        progress = true;
      }
    }
    if (!progress) break;
  }
  return wire;
}

/* ================================================================ drawing */

function GateShape({ gate }: { gate: GateType }) {
  const bubble = gate === 'NAND' || gate === 'NOR' || gate === 'NOT';
  if (gate === 'MUX') {
    return (
      <g>
        <polygon points="-18,-22 18,-14 18,14 -18,22" className="lw-gate-body" />
        <text x="0" y="4" textAnchor="middle" className="lw-gate-label">MUX</text>
      </g>
    );
  }
  if (gate === 'AND' || gate === 'NAND') {
    return (
      <g>
        <path d="M-16,-14 L0,-14 A14,14 0 0 1 0,14 L-16,14 Z" className="lw-gate-body" />
        {bubble && <circle cx="18" cy="0" r="4" className="lw-gate-bubble" />}
        <text x="-3" y="4" textAnchor="middle" className="lw-gate-label">{gate === 'AND' ? '&' : '↑'}</text>
      </g>
    );
  }
  if (gate === 'OR' || gate === 'NOR' || gate === 'XOR') {
    return (
      <g>
        <path d="M-16,-14 Q2,-14 16,0 Q2,14 -16,14 Q-6,0 -16,-14 Z" className="lw-gate-body" />
        {gate === 'XOR' && <path d="M-21,-14 Q-11,0 -21,14" className="lw-gate-extra" />}
        {gate === 'NOR' && <circle cx="20" cy="0" r="4" className="lw-gate-bubble" />}
        <text x="-4" y="4" textAnchor="middle" className="lw-gate-label">{gate === 'XOR' ? '⊕' : '≥1'}</text>
      </g>
    );
  }
  return (
    <g>
      <polygon points="-14,-13 12,0 -14,13" className="lw-gate-body" />
      {bubble && <circle cx="16" cy="0" r="4" className="lw-gate-bubble" />}
      <text x="-3" y="4" textAnchor="middle" className="lw-gate-label">1</text>
    </g>
  );
}

function gatePorts(gate: GateType): Array<[number, number]> {
  if (gate === 'NOT') return [[-14, 0]];
  if (gate === 'MUX') return [[-18, -12], [-18, 0], [-18, 12]];
  return [[-16, -8], [-16, 8]];
}

function outputPort(gate: GateType): number {
  if (gate === 'NOT' || gate === 'NAND' || gate === 'NOR') return 20;
  if (gate === 'MUX') return 18;
  return 16;
}

/* ================================================================ widget */

export function GatesLab({ spec }: { spec: WidgetSpec }) {
  const initial = CIRCUITS.find((circuit) => circuit.id === spec.circuit) ?? CIRCUITS[0];
  const [id, setId] = useState(initial.id);
  const circuit = CIRCUITS.find((item) => item.id === id) ?? CIRCUITS[0];
  const [bits, setBits] = useState<Record<string, number>>({ A: 1, B: 0, Cin: 1, I0: 1, I1: 0, S: 1 });
  const wire = evaluate(circuit, bits);
  const toggle = (name: string) => setBits((current) => ({ ...current, [name]: current[name] ? 0 : 1 }));
  const inputY = (name: string) => 40 + circuit.inputs.indexOf(name) * 34;
  const sourcePos = (name: string): { x: number; y: number } => {
    const inputIndex = circuit.inputs.indexOf(name);
    if (inputIndex >= 0) return { x: 34, y: inputY(name) };
    const node = circuit.nodes.find((item) => item.id === name);
    return node ? { x: node.x + outputPort(node.gate), y: node.y } : { x: 0, y: 0 };
  };
  const outputY = (index: number, total: number) => (circuit.height / (total + 1)) * (index + 1);

  return (
    <WidgetShell
      tag="gate circuit"
      title="Flip inputs, follow the wires"
      subtitle="Every wire shows its live value. Switch circuits to see how the same gates compose into an adder, a multiplexer or a NAND-only XOR."
      onReset={() => { setId(initial.id); setBits({ A: 1, B: 0, Cin: 1, I0: 1, I1: 0, S: 1 }); }}
    >
      <div className="lw-chip-row">
        {CIRCUITS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => setId(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lw-circuit">
        <svg viewBox={`0 0 500 ${circuit.height}`} role="img" aria-label={`${circuit.label} circuit with live values`}>
          {circuit.inputs.map((name) => (
            <g key={name}>
              <circle cx={22} cy={inputY(name)} r={11} className={cx('lw-switch-dot', bits[name] ? 'on' : 'off')} />
              <text x={22} y={inputY(name) + 4} textAnchor="middle" className="lw-switch-text">{bits[name]}</text>
              <text x={4} y={inputY(name) + 4} className="lw-wire-label bold">{name}</text>
              <line x1={33} y1={inputY(name)} x2={44} y2={inputY(name)} className={cx('lw-wire', bits[name] ? 'hot' : 'cold')} />
              <rect x={0} y={inputY(name) - 15} width={42} height={30} className="lw-switch-hit" onClick={() => toggle(name)} role="button" tabIndex={0}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(name); } }} aria-label={`Toggle input ${name}`} />
            </g>
          ))}
          {circuit.nodes.map((node) => {
            const ports = gatePorts(node.gate);
            return (
              <g key={node.id}>
                {node.ins.map((source, index) => {
                  const from = sourcePos(source);
                  const [dx, dy] = ports[index] ?? ports[0];
                  const to = { x: node.x + dx, y: node.y + dy };
                  const midX = from.x + 22 + index * 9;
                  const hot = wire[source];
                  return (
                    <g key={index}>
                      <path d={`M${from.x},${from.y} H${midX} V${to.y} H${to.x}`} className={cx('lw-wire', hot ? 'hot' : 'cold')} />
                    </g>
                  );
                })}
                <g transform={`translate(${node.x},${node.y})`}>
                  <GateShape gate={node.gate} />
                </g>
                <text x={node.x} y={node.y + 32} textAnchor="middle" className="lw-wire-label">{node.id} = {wire[node.id]}</text>
              </g>
            );
          })}
          {circuit.outputs.map((out, index) => {
            const from = sourcePos(out.wire);
            const y = outputY(index, circuit.outputs.length);
            const value = wire[out.wire];
            return (
              <g key={out.label}>
                <path d={`M${from.x},${from.y} H${420} V${y} H${444}`} className={cx('lw-wire', value ? 'hot' : 'cold')} />
                <circle cx={456} cy={y} r={10} className={cx('lw-lamp', value ? 'on' : 'off')} />
                <text x={456} y={y + 4} textAnchor="middle" className="lw-switch-text">{value}</text>
                <text x={470} y={y + 4} className="lw-wire-label bold">{out.label}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <StatusLine tone="info">
        {circuit.outputs.map((out) => `${out.label} = ${wire[out.wire]}`).join(' · ')} for ({circuit.inputs.map((name) => `${name} = ${bits[name]}`).join(', ')}).
      </StatusLine>
      <p className="lw-note">{circuit.note}</p>
    </WidgetShell>
  );
}

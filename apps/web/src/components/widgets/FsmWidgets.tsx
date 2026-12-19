import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell, useUniqueId } from './shared';

/* ================================================================ models */

type State = { id: string; x: number; y: number };
type Transition = { from: string; to: string; on: string };
type Machine = {
  id: string;
  label: string;
  alphabet: string[];
  states: State[];
  start: string;
  transitions: Transition[];
  accepts: string[];
  outputNote: string;
  note: string;
};

const MACHINES: Machine[] = [
  {
    id: 'detector',
    label: '1011 detector',
    alphabet: ['0', '1'],
    start: 'S0',
    states: [
      { id: 'S0', x: 44, y: 104 },
      { id: 'S1', x: 122, y: 48 },
      { id: 'S2', x: 122, y: 160 },
      { id: 'S3', x: 206, y: 104 },
      { id: 'S4', x: 286, y: 104 },
    ],
    transitions: [
      { from: 'S0', to: 'S0', on: '0' },
      { from: 'S0', to: 'S1', on: '1' },
      { from: 'S1', to: 'S1', on: '1' },
      { from: 'S1', to: 'S2', on: '0' },
      { from: 'S2', to: 'S0', on: '0' },
      { from: 'S2', to: 'S3', on: '1' },
      { from: 'S3', to: 'S2', on: '0' },
      { from: 'S3', to: 'S4', on: '1' },
      { from: 'S4', to: 'S1', on: '1' },
      { from: 'S4', to: 'S2', on: '0' },
    ],
    accepts: ['S4'],
    outputNote: 'Moore output 1 in S4: the last four bits were 1011.',
    note: 'The overlap transitions matter: after 1011 a 0 goes back to S2, because the tail "10" is already a prefix of the pattern.',
  },
  {
    id: 'mod3',
    label: 'Mod-3 counter',
    alphabet: [],
    start: '0',
    states: [
      { id: '0', x: 90, y: 60 },
      { id: '1', x: 210, y: 60 },
      { id: '2', x: 150, y: 160 },
    ],
    transitions: [
      { from: '0', to: '1', on: 'tick' },
      { from: '1', to: '2', on: 'tick' },
      { from: '2', to: '0', on: 'tick' },
    ],
    accepts: ['0'],
    outputNote: 'The count is the state itself; the output pulses in state 0.',
    note: 'Three states need 2 flip-flops; the unused code 11 must be handled (usually reset to 00) or the counter can lock up.',
  },
  {
    id: 'parity',
    label: 'Even-parity checker',
    alphabet: ['0', '1'],
    start: 'Even',
    states: [
      { id: 'Even', x: 92, y: 104 },
      { id: 'Odd', x: 240, y: 104 },
    ],
    transitions: [
      { from: 'Even', to: 'Even', on: '0' },
      { from: 'Even', to: 'Odd', on: '1' },
      { from: 'Odd', to: 'Odd', on: '0' },
      { from: 'Odd', to: 'Even', on: '1' },
    ],
    accepts: ['Odd'],
    outputNote: 'Output 1 means an odd number of 1s seen so far.',
    note: 'Two states, and the transition on 1 always flips. This is the simplest useful FSM.',
  },
];

/* ================================================================ drawing */

function edge(from: State, to: State, offset: number): { path: string; label: { x: number; y: number } } {
  const R = 22;
  if (from.id === to.id) {
    return {
      path: `M ${from.x - 9} ${from.y - 20} C ${from.x - 34} ${from.y - 58}, ${from.x + 34} ${from.y - 58}, ${from.x + 9} ${from.y - 20}`,
      label: { x: from.x, y: from.y - 46 },
    };
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const sx = from.x + ux * R;
  const sy = from.y + uy * R;
  const ex = to.x - ux * R;
  const ey = to.y - uy * R;
  const mx = (sx + ex) / 2 - uy * offset;
  const my = (sy + ey) / 2 + ux * offset;
  return { path: `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`, label: { x: mx, y: my - 3 } };
}

/* ================================================================ widget */

export function FsmLab({ spec }: { spec: WidgetSpec }) {
  const initial = MACHINES.find((machine) => machine.id === spec.machine) ?? MACHINES[0];
  const [id, setId] = useState(initial.id);
  const [current, setCurrent] = useState(initial.start);
  const [history, setHistory] = useState<Array<{ state: string; symbol: string; output: number }>>([]);
  const [fed, setFed] = useState('');
  const machine = MACHINES.find((item) => item.id === id) ?? MACHINES[0];
  const arrowId = useUniqueId('fsm');
  const output = machine.accepts.includes(current) ? 1 : 0;

  const choose = (next: Machine) => {
    setId(next.id);
    setCurrent(next.start);
    setHistory([]);
    setFed('');
  };

  const step = (symbol: string) => {
    const transition = machine.transitions.find((item) => item.from === current && item.on === symbol);
    if (!transition) return;
    const nextOutput = machine.accepts.includes(transition.to) ? 1 : 0;
    setHistory((past) => [...past, { state: current, symbol, output: nextOutput }]);
    setCurrent(transition.to);
    setFed((text) => (symbol === 'tick' ? text : text + symbol));
  };

  const undo = () => {
    if (!history.length) return;
    const last = history[history.length - 1];
    setCurrent(last.state);
    setHistory((past) => past.slice(0, -1));
    if (last.symbol !== 'tick') setFed((text) => text.slice(0, -1));
  };

  const transitionPairs = useMemo(() => {
    const groups = new Map<string, Transition[]>();
    for (const transition of machine.transitions) {
      const key = `${transition.from}->${transition.to}`;
      groups.set(key, [...(groups.get(key) ?? []), transition]);
    }
    const offsets = new Map<Transition, number>();
    for (const group of groups.values()) {
      group.forEach((transition, index) => offsets.set(transition, (index - (group.length - 1) / 2) * 14));
    }
    return offsets;
  }, [machine]);

  const activeTransition = history.length
    ? machine.transitions.find((item) => item.from === history[history.length - 1].state && item.to === current && item.on === history[history.length - 1].symbol)
    : undefined;

  return (
    <WidgetShell
      tag="FSM"
      title="Feed a machine and watch its state move"
      subtitle="Click a symbol to step the machine. The highlighted circle is the current state; the output lights when the machine accepts."
      onReset={() => choose(initial)}
    >
      <div className="lw-chip-row">
        {MACHINES.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => choose(item)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lw-split">
        <div className="lw-figure">
          <svg viewBox="0 0 330 210" role="img" aria-label={`State diagram of ${machine.label}, current state ${current}`}>
            <defs>
              <marker id={arrowId} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 z" className="lw-fsm-arrowhead" />
              </marker>
            </defs>
            <path d={`M ${machine.states.find((state) => state.id === machine.start)!.x - 36} ${machine.states.find((state) => state.id === machine.start)!.y} L ${machine.states.find((state) => state.id === machine.start)!.x - 24} ${machine.states.find((state) => state.id === machine.start)!.y}`} className="lw-fsm-edge" markerEnd={`url(#${arrowId})`} />
            <text x={2} y={machine.states.find((state) => state.id === machine.start)!.y - 7} className="lw-wire-label bold">start</text>
            {machine.transitions.map((transition, index) => {
              const from = machine.states.find((state) => state.id === transition.from)!;
              const to = machine.states.find((state) => state.id === transition.to)!;
              const geo = edge(from, to, transitionPairs.get(transition) ?? 0);
              const isActive = transition === activeTransition;
              return (
                <g key={`${transition.from}-${transition.to}-${transition.on}-${index}`}>
                  <path d={geo.path} className={cx('lw-fsm-edge', isActive && 'active')} markerEnd={`url(#${arrowId})`} />
                  <text x={geo.label.x} y={geo.label.y} textAnchor="middle" className={cx('lw-fsm-label', isActive && 'active')}>{transition.on}</text>
                </g>
              );
            })}
            {machine.states.map((state) => (
              <g key={state.id}>
                <circle cx={state.x} cy={state.y} r={21} className={cx('lw-fsm-state', state.id === current && 'current', machine.accepts.includes(state.id) && 'accept')} />
                <text x={state.x} y={state.y + 4} textAnchor="middle" className="lw-fsm-name">{state.id}</text>
              </g>
            ))}
          </svg>
        </div>
        <div className="lw-side">
          <div className="lw-action-row">
            {machine.alphabet.length ? machine.alphabet.map((symbol) => (
              <button key={symbol} type="button" className="lw-btn lw-btn-primary" onClick={() => step(symbol)}>feed {symbol}</button>
            )) : (
              <button type="button" className="lw-btn lw-btn-primary" onClick={() => step('tick')}>tick</button>
            )}
            <button type="button" className="lw-btn" onClick={undo} disabled={!history.length}>undo</button>
            <button type="button" className="lw-btn lw-btn-ghost" onClick={() => choose(machine)}>reset</button>
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>current state</span><b>{current}</b></div>
            <div className="lw-stat"><span>output now</span><b>{output}</b></div>
            <div className="lw-stat"><span>input fed</span><b>{fed || '–'}</b></div>
            <div className="lw-stat"><span>accepted</span><b>{history.filter((item) => item.output).length}</b></div>
          </div>
          <div className="lw-mono-hint">output sequence: {history.map((item) => item.output).join(' ') || '–'}</div>
        </div>
      </div>
      <div className="lw-matrix-wrap">
        <table className="lw-table">
          <thead>
            <tr>
              <th>state</th>
              {machine.alphabet.length ? machine.alphabet.map((symbol) => <th key={symbol}>{symbol}</th>) : <th>tick</th>}
              <th>output</th>
            </tr>
          </thead>
          <tbody>
            {machine.states.map((state) => (
              <tr key={state.id} className={cx(state.id === current && 'lw-row-current')}>
                <td>{state.id}</td>
                {(machine.alphabet.length ? machine.alphabet : ['tick']).map((symbol) => (
                  <td key={symbol}>{machine.transitions.find((item) => item.from === state.id && item.on === symbol)?.to ?? state.id}</td>
                ))}
                <td>{machine.accepts.includes(state.id) ? 1 : 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <StatusLine tone={output ? 'good' : 'info'}>
        {output ? `Accepted in ${current}: ${machine.outputNote}` : `State ${current}, output 0. ${machine.note}`}
      </StatusLine>
      <p className="lw-note">A Moore machine labels outputs on states; a Mealy machine labels them on transitions. Every Moore machine is also a Mealy machine with outputs moved to the incoming edges, and the state table above is the machine in tabular form.</p>
    </WidgetShell>
  );
}

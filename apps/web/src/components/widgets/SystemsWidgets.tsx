import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ process states */

type ProcState = 'New' | 'Ready' | 'Running' | 'Blocked' | 'Terminated';
const PROC_STATES: ProcState[] = ['New', 'Ready', 'Running', 'Blocked', 'Terminated'];
const PROC_MOVES: Array<{ label: string; from: ProcState; to: ProcState; why: string }> = [
  { label: 'admit', from: 'New', to: 'Ready', why: 'The long-term scheduler admits the process into ready queue memory.' },
  { label: 'dispatch', from: 'Ready', to: 'Running', why: 'The short-term scheduler gives the CPU to this process.' },
  { label: 'preempt', from: 'Running', to: 'Ready', why: 'The timer interrupt or a higher-priority process takes the CPU back.' },
  { label: 'I/O request', from: 'Running', to: 'Blocked', why: 'The process waits for a slow device, so the CPU is given to someone else.' },
  { label: 'I/O done', from: 'Blocked', to: 'Ready', why: 'The device interrupt moves the waiting process back to the ready queue.' },
  { label: 'exit', from: 'Running', to: 'Terminated', why: 'The process finishes or is killed; its PCB and resources are released.' },
];

export function ProcessLab({ spec }: { spec: WidgetSpec }) {
  const [state, setState] = useState<ProcState>('New');
  const [log, setLog] = useState<string[]>(['A fresh process sits in New. It is not yet competing for the CPU.']);
  const move = (m: typeof PROC_MOVES[number]) => {
    if (state !== m.from) {
      setLog((items) => [`Cannot ${m.label}: process is ${state}, not ${m.from}.`, ...items].slice(0, 5));
      return;
    }
    setState(m.to);
    setLog((items) => [`${m.from} → ${m.to}: ${m.why}`, ...items].slice(0, 5));
  };
  const _spec = spec;
  return (
    <WidgetShell tag="process lifecycle" title="Follow one process through the five states" subtitle="Every process is in exactly one state. Pick a legal transition and watch how the operating system moves it; illegal transitions are rejected." onReset={() => { setState('New'); setLog(['A fresh process sits in New. It is not yet competing for the CPU.']); }}>
      <div className="lw-state-flow" aria-label={`Current process state: ${state}`}>
        {PROC_STATES.map((name, i) => (
          <div key={name} className="lw-state-item">
            <span className={cx('lw-state-chip', state === name && 'active')}>{name}</span>
            {i < PROC_STATES.length - 1 && <i className="lw-state-arrow">→</i>}
          </div>
        ))}
      </div>
      <div className="lw-action-row">
        {PROC_MOVES.map((m) => (
          <button key={m.label} type="button" className={cx('lw-btn lw-btn-sm', state === m.from && 'lw-btn-primary')} onClick={() => move(m)} disabled={state === 'Terminated'}>{m.label}</button>
        ))}
      </div>
      <StatusLine tone={state === 'Terminated' ? 'good' : 'info'}>Current state: <b>{state}</b>. Only transitions whose source matches this state can fire.</StatusLine>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Recent transitions</b><span className="lw-mono-hint">newest first</span></div>
        <ol className="lw-log">{log.map((line, i) => <li key={i}>{line}</li>)}</ol>
      </div>
      <p className="lw-note">A process is a program in execution plus its state: program counter, registers, stack, open files, and memory. A thread is a smaller scheduling unit inside one process, sharing the process's address space and open files.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ CPU scheduling */

type SchedAlgo = 'fcfs' | 'sjf' | 'rr';
type Proc = { id: string; arrival: number; burst: number };
const PROCS: Proc[] = [
  { id: 'P1', arrival: 0, burst: 5 },
  { id: 'P2', arrival: 1, burst: 3 },
  { id: 'P3', arrival: 2, burst: 8 },
  { id: 'P4', arrival: 3, burst: 2 },
];
type Segment = { id: string; start: number; end: number; idle?: boolean };

function schedule(algo: SchedAlgo, quantum: number): { segments: Segment[]; finish: Record<string, number> } {
  const finish: Record<string, number> = {};
  const segments: Segment[] = [];
  const sorted = PROCS.slice().sort((a, b) => a.arrival - b.arrival || a.id.localeCompare(b.id));
  if (algo === 'fcfs') {
    let time = 0;
    for (const p of sorted) {
      if (time < p.arrival) { segments.push({ id: 'idle', start: time, end: p.arrival, idle: true }); time = p.arrival; }
      segments.push({ id: p.id, start: time, end: time + p.burst });
      time += p.burst;
      finish[p.id] = time;
    }
  } else if (algo === 'sjf') {
    let time = 0;
    const remaining = new Set(sorted.map((p) => p.id));
    while (remaining.size) {
      const ready = sorted.filter((p) => remaining.has(p.id) && p.arrival <= time).sort((a, b) => a.burst - b.burst || a.id.localeCompare(b.id));
      if (!ready.length) {
        const next = sorted.filter((p) => remaining.has(p.id)).sort((a, b) => a.arrival - b.arrival)[0];
        segments.push({ id: 'idle', start: time, end: next.arrival, idle: true });
        time = next.arrival;
        continue;
      }
      const p = ready[0];
      segments.push({ id: p.id, start: time, end: time + p.burst });
      time += p.burst;
      finish[p.id] = time;
      remaining.delete(p.id);
    }
  } else {
    const rem: Record<string, number> = Object.fromEntries(PROCS.map((p) => [p.id, p.burst]));
    const queue: string[] = [];
    let index = 0;
    let time = 0;
    let done = 0;
    while (done < PROCS.length) {
      if (!queue.length && index < sorted.length && time < sorted[index].arrival) time = sorted[index].arrival;
      while (index < sorted.length && sorted[index].arrival <= time) queue.push(sorted[index++].id);
      const id = queue.shift()!;
      const run = Math.min(quantum, rem[id]);
      segments.push({ id, start: time, end: time + run });
      time += run;
      rem[id] -= run;
      while (index < sorted.length && sorted[index].arrival <= time) queue.push(sorted[index++].id);
      if (rem[id] > 0) queue.push(id);
      else { finish[id] = time; done += 1; }
    }
  }
  return { segments, finish };
}

export function SchedulerLab({ spec }: { spec: WidgetSpec }) {
  const initial: SchedAlgo = spec.algo === 'sjf' || spec.algo === 'rr' ? spec.algo : 'fcfs';
  const [algo, setAlgo] = useState<SchedAlgo>(initial);
  const [quantum, setQuantum] = useState(2);
  const _spec = spec;
  const { segments, finish } = useMemo(() => schedule(algo, quantum), [algo, quantum]);
  const end = segments.length ? segments[segments.length - 1].end : 1;
  const metrics = PROCS.map((p) => {
    const finishTime = finish[p.id];
    const turnaround = finishTime - p.arrival;
    const waiting = turnaround - p.burst;
    return { ...p, finish: finishTime, turnaround, waiting };
  });
  const avgWait = metrics.reduce((sum, p) => sum + p.waiting, 0) / PROCS.length;
  const avgTurn = metrics.reduce((sum, p) => sum + p.turnaround, 0) / PROCS.length;

  return (
    <WidgetShell
      tag="CPU scheduling"
      title="Draw the Gantt chart, then read the averages"
      subtitle="Four processes arrive at different times. Compare FCFS, shortest-job-first (non-preemptive), and round robin with a quantum you choose."
      onReset={() => { setAlgo(initial); setQuantum(2); }}
    >
      <div className="lw-action-row">
        <Seg label="Scheduler" value={algo} options={[{ value: 'fcfs', label: 'FCFS' }, { value: 'sjf', label: 'SJF' }, { value: 'rr', label: 'Round Robin' }]} onChange={setAlgo} />
        {algo === 'rr' && <Seg label="Quantum" value={String(quantum)} options={[1, 2, 3].map((q) => ({ value: String(q), label: `q = ${q}` }))} onChange={(value) => setQuantum(Number(value))} />}
      </div>
      <div className="lw-gantt" aria-label="Gantt chart">
        {segments.map((segment, i) => (
          <div key={i} className={cx('lw-gantt-seg', segment.idle && 'idle')} style={{ width: `${((segment.end - segment.start) / end) * 100}%` }} title={`${segment.id}: ${segment.start} to ${segment.end}`}>
            <b>{segment.idle ? 'idle' : segment.id}</b>
            <small>{segment.start}–{segment.end}</small>
          </div>
        ))}
      </div>
      <div className="lw-table-wrap">
        <table className="lw-table">
          <thead><tr><th>process</th><th>arrival</th><th>burst</th><th>finish</th><th>turnaround</th><th>waiting</th></tr></thead>
          <tbody>
            {metrics.map((p) => (
              <tr key={p.id}><th>{p.id}</th><td>{p.arrival}</td><td>{p.burst}</td><td>{p.finish}</td><td>{p.turnaround}</td><td className="hit">{p.waiting}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>average waiting</span><b>{avgWait.toFixed(2)}</b></div>
        <div className="lw-stat"><span>average turnaround</span><b>{avgTurn.toFixed(2)}</b></div>
        <div className="lw-stat"><span>total time</span><b>{end}</b></div>
      </div>
      <StatusLine tone="info">turnaround = finish − arrival · waiting = turnaround − burst. SJF minimises average waiting for non-preemptive jobs but can starve long jobs. Round robin improves response time; a smaller quantum gives more switches.</StatusLine>
      <p className="lw-note">Watch what happens when a short job arrives just after a long one in FCFS: everyone waits behind it. The convoy effect is why schedulers consider burst length or time slices instead of arrival order alone.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ race / locks */

type RaceFrame = { counter: number; a: number | null; b: number | null; lock: 'A' | 'B' | null; note: string; done: boolean };

function raceFrames(locked: boolean): RaceFrame[] {
  if (locked) {
    return [
      { counter: 0, a: null, b: null, lock: null, note: 'Two threads each want to increment the shared counter once. Start at 0.', done: false },
      { counter: 0, a: null, b: null, lock: 'A', note: 'A acquires the mutex. B cannot enter the critical section.', done: false },
      { counter: 0, a: 0, b: null, lock: 'A', note: 'A reads counter = 0 into its local register.', done: false },
      { counter: 1, a: 0, b: null, lock: 'A', note: 'A writes 0 + 1 = 1 back to the counter.', done: false },
      { counter: 1, a: 0, b: null, lock: null, note: 'A releases the mutex.', done: false },
      { counter: 1, a: 0, b: null, lock: 'B', note: 'B acquires the mutex and now sees the updated value.', done: false },
      { counter: 1, a: 0, b: 1, lock: 'B', note: 'B reads counter = 1.', done: false },
      { counter: 2, a: 0, b: 1, lock: 'B', note: 'B writes 1 + 1 = 2.', done: false },
      { counter: 2, a: 0, b: 1, lock: null, note: 'B releases. Final counter = 2 — both increments survived.', done: true },
    ];
  }
  return [
    { counter: 0, a: null, b: null, lock: null, note: 'Same two increments, but no lock guards the critical section.', done: false },
    { counter: 0, a: 0, b: null, lock: null, note: 'A reads counter = 0 into its local register.', done: false },
    { counter: 0, a: 0, b: 0, lock: null, note: 'Before A writes, B also reads counter = 0. Both threads now hold a stale copy.', done: false },
    { counter: 1, a: 0, b: 0, lock: null, note: 'A writes 0 + 1 = 1.', done: false },
    { counter: 1, a: 0, b: 0, lock: null, note: 'B writes 0 + 1 = 1 on top of A’s write. One update is lost: final counter = 1 instead of 2.', done: true },
  ];
}

export function RaceLab({ spec }: { spec: WidgetSpec }) {
  const initial = spec.mode === 'unlocked' ? 'unlocked' : 'locked';
  const [mode, setMode] = useState<'locked' | 'unlocked'>(initial);
  const [step, setStep] = useState(0);
  const frames = useMemo(() => raceFrames(mode === 'locked'), [mode]);
  const frame = frames[Math.min(step, frames.length - 1)];
  const last = frame.done;
  const change = (value: 'locked' | 'unlocked') => { setMode(value); setStep(0); };
  return (
    <WidgetShell
      tag="synchronisation"
      title="Why a critical section needs a lock"
      subtitle="Increment is three steps: read, add, write. Interleave two threads and watch a lost update appear. Then add a mutex and run the same work safely."
      onReset={() => { setMode(initial); setStep(0); }}
    >
      <Seg label="Mode" value={mode} options={[{ value: 'locked', label: 'With mutex' }, { value: 'unlocked', label: 'No lock' }]} onChange={change} />
      <div className="lw-lab-panels">
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Shared counter</b><span className="lw-mono-hint">expected 2</span></div>
          <div className="lw-race-counter">{frame.counter}</div>
          <div className="lw-array">
            <span className={cx('lw-cell', frame.lock === 'A' && 'hit')}>lock: {frame.lock === 'A' ? 'held by A' : 'free'}</span>
            {frame.lock === 'B' && <span className="lw-cell hit">lock: held by B</span>}
          </div>
        </div>
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Thread registers</b><span className="lw-mono-hint">local copies</span></div>
          <div className="lw-array">
            <span className={cx('lw-cell', frame.a !== null && 'hit')}>A local: {frame.a ?? '–'}</span>
            <span className={cx('lw-cell', frame.b !== null && 'hit')}>B local: {frame.b ?? '–'}</span>
          </div>
          <p className="lw-note lw-note-tight">A context switch can happen between any two instructions, including between the read and the write.</p>
        </div>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))} disabled={last}>Next step</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(frames.length - 1)} disabled={last}>Finish</button>
      </div>
      <StatusLine tone={last ? (mode === 'locked' ? 'good' : 'bad') : 'info'}>{frame.note}</StatusLine>
      <p className="lw-note">A mutex makes the read–modify–write block atomic: only one thread may be inside at a time. Semaphores generalise the idea to counting permits. Every solution must guarantee mutual exclusion, progress, and bounded waiting (no starvation).</p>
    </WidgetShell>
  );
}

/* ================================================================ Banker */

const BANK_ALLOC = [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]];
const BANK_MAX = [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]];
const BANK_INIT_WORK = [3, 3, 2];
const BANK_NAMES = ['P0', 'P1', 'P2', 'P3', 'P4'];

export function BankerLab({ spec }: { spec: WidgetSpec }) {
  const [work, setWork] = useState<number[]>(BANK_INIT_WORK);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [sequence, setSequence] = useState<string[]>([]);
  const [message, setMessage] = useState('Available = (3, 3, 2). Pick a process whose remaining Need is at most Work in every resource.');
  const _spec = spec;
  const tryRun = (i: number) => {
    if (done.has(i)) return;
    const need = BANK_MAX[i].map((value, j) => value - BANK_ALLOC[i][j]);
    const can = need.every((value, j) => value <= work[j]);
    if (!can) {
      setMessage(`${BANK_NAMES[i]} cannot finish yet: Need (${need.join(', ')}) is not ≤ Work (${work.join(', ')}). Try another order — if none works, the state is unsafe.`);
      return;
    }
    const nextWork = work.map((value, j) => value + BANK_ALLOC[i][j]);
    const nextDone = new Set(done);
    nextDone.add(i);
    const nextSequence = [...sequence, BANK_NAMES[i]];
    setWork(nextWork);
    setDone(nextDone);
    setSequence(nextSequence);
    setMessage(`${BANK_NAMES[i]} needs (${need.join(', ')}) ≤ Work, so it finishes and releases Allocation (${BANK_ALLOC[i].join(', ')}). Work becomes (${nextWork.join(', ')}).${nextDone.size === 5 ? ' All processes finish → SAFE state.' : ''}`);
  };
  const reset = () => { setWork(BANK_INIT_WORK); setDone(new Set()); setSequence([]); setMessage('Available = (3, 3, 2). Pick a process whose remaining Need is at most Work in every resource.'); };
  return (
    <WidgetShell
      tag="Banker’s algorithm"
      title="Find a safe sequence by hand"
      subtitle="Work starts at Available. A process may run only if every remaining Need ≤ Work; it then finishes and releases its Allocation back to Work. Click rows in a safe order."
      onReset={reset}
    >
      <div className="lw-table-wrap">
        <table className="lw-table">
          <thead><tr><th>process</th><th>Allocation A B C</th><th>Max A B C</th><th>Need A B C</th><th>status</th></tr></thead>
          <tbody>
            {BANK_NAMES.map((name, i) => {
              const need = BANK_MAX[i].map((value, j) => value - BANK_ALLOC[i][j]);
              const feasible = !done.has(i) && need.every((value, j) => value <= work[j]);
              return (
                <tr key={name} className={cx('lw-click-row', feasible && 'feasible', done.has(i) && 'lw-row-done')} onClick={() => tryRun(i)}>
                  <th>{name}</th><td>{BANK_ALLOC[i].join(' ')}</td><td>{BANK_MAX[i].join(' ')}</td><td className={cx(feasible && 'hit')}>{need.join(' ')}</td><td>{done.has(i) ? 'finished' : feasible ? 'can run' : 'wait'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="lw-array">
        <span className="lw-cell hit">Work = ({work.join(', ')})</span>
        <span className="lw-cell">safe sequence: {sequence.length ? sequence.join(' → ') : '–'}</span>
      </div>
      <StatusLine tone={done.size === 5 ? 'good' : 'info'}>{message}</StatusLine>
      <p className="lw-note">Banker’s algorithm is avoidance, not prevention: before granting a request, pretend to grant it and check whether a safe sequence still exists. A state with no safe sequence is unsafe — it may not deadlock immediately, but it has lost the guarantee.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

/* ================================================================ page replacement */

type ReplaceAlgo = 'fifo' | 'lru' | 'optimal';
type PageFrame = { frames: Array<number | null>; ref: number; hit: boolean; faults: number; evicted: number | null; note: string };
const REFERENCE = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];

function pageFrames(capacity: number, algo: ReplaceAlgo): PageFrame[] {
  const frames: Array<number | null> = Array(capacity).fill(null);
  const lastUsed = Array(capacity).fill(-1);
  let pointer = 0;
  let faults = 0;
  const output: PageFrame[] = [];
  REFERENCE.forEach((page, index) => {
    const hitIndex = frames.indexOf(page);
    if (hitIndex >= 0) {
      lastUsed[hitIndex] = index;
      output.push({ frames: frames.slice(), ref: page, hit: true, faults, evicted: null, note: `Page ${page} is already in frame ${hitIndex}: hit. No page fault.` });
      return;
    }
    faults += 1;
    let slot = frames.indexOf(null);
    let evicted: number | null = null;
    if (slot < 0) {
      if (algo === 'fifo') {
        slot = pointer;
        pointer = (pointer + 1) % capacity;
      } else if (algo === 'lru') {
        slot = 0;
        for (let i = 1; i < capacity; i += 1) if (lastUsed[i] < lastUsed[slot]) slot = i;
      } else {
        slot = 0;
        let farthest = -1;
        for (let i = 0; i < capacity; i += 1) {
          let nextUse = Infinity;
          for (let j = index + 1; j < REFERENCE.length; j += 1) if (REFERENCE[j] === frames[i]) { nextUse = j; break; }
          if (nextUse > farthest) { farthest = nextUse; slot = i; }
        }
      }
      evicted = frames[slot];
    }
    frames[slot] = page;
    lastUsed[slot] = index;
    output.push({ frames: frames.slice(), ref: page, hit: false, faults, evicted, note: evicted === null ? `Page ${page} is missing: fault. A free frame is available, so place it in frame ${slot}.` : `Page ${page} is missing: fault. Replace page ${evicted} in frame ${slot} using ${algo === 'fifo' ? 'the oldest loaded page' : algo === 'lru' ? 'the least recently used page' : 'the page used farthest in the future'}.` });
  });
  return output;
}

export function PageReplaceLab({ spec }: { spec: WidgetSpec }) {
  const initialAlgo: ReplaceAlgo = spec.algo === 'lru' || spec.algo === 'optimal' ? spec.algo : 'fifo';
  const initialCap = spec.frames === 4 ? 4 : 3;
  const [algo, setAlgo] = useState<ReplaceAlgo>(initialAlgo);
  const [capacity, setCapacity] = useState(initialCap);
  const [step, setStep] = useState(0);
  const frames = useMemo(() => pageFrames(capacity, algo), [capacity, algo]);
  const frame = frames[Math.min(step, frames.length - 1)];
  const last = step >= frames.length - 1;
  const reset = () => { setAlgo(initialAlgo); setCapacity(initialCap); setStep(0); };
  const changeAlgo = (value: ReplaceAlgo) => { setAlgo(value); setStep(0); };
  const changeCap = (value: number) => { setCapacity(value); setStep(0); };
  return (
    <WidgetShell
      tag="page replacement"
      title="Count page faults on a real reference string"
      subtitle="Frames hold the pages currently in memory. Step through the reference string for FIFO, LRU and optimal replacement, and compare total faults."
      onReset={reset}
    >
      <div className="lw-action-row">
        <Seg label="Algorithm" value={algo} options={[{ value: 'fifo', label: 'FIFO' }, { value: 'lru', label: 'LRU' }, { value: 'optimal', label: 'Optimal' }]} onChange={changeAlgo} />
        <Seg label="Frames" value={String(capacity)} options={[{ value: '3', label: '3 frames' }, { value: '4', label: '4 frames' }]} onChange={(value) => changeCap(Number(value))} />
      </div>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Reference string</b><span className="lw-mono-hint">step {step + 1}/{frames.length}</span></div>
        <div className="lw-array">
          {REFERENCE.map((page, i) => <span key={i} className={cx('lw-cell', i < step && 'muted', i === step && 'focus')}>{page}</span>)}
        </div>
      </div>
      <div className="lw-lab-panels">
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Physical frames</b><span className="lw-mono-hint">C = {capacity}</span></div>
          <div className="lw-array">
            {frame.frames.map((page, i) => <span key={i} className={cx('lw-frame-cell', page === frame.ref && 'hit')}><small>frame {i}</small><b>{page ?? '–'}</b></span>)}
          </div>
        </div>
        <div className="lw-panel">
          <div className="lw-panel-head"><b>Current reference</b><span className="lw-mono-hint">{frame.hit ? 'HIT' : 'FAULT'}</span></div>
          <div className="lw-race-counter">{frame.ref}</div>
          <div className="lw-stat-grid lw-stat-grid-tight">
            <div className="lw-stat"><span>faults so far</span><b>{frame.faults}</b></div>
            <div className="lw-stat"><span>hit rate</span><b>{Math.round(((step + 1 - frame.faults) / (step + 1)) * 100)}%</b></div>
          </div>
        </div>
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))} disabled={last}>Next reference</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(frames.length - 1)} disabled={last}>Finish</button>
      </div>
      <StatusLine tone={frame.hit ? 'good' : 'warm'}>{frame.note}</StatusLine>
      <p className="lw-note">Belady’s anomaly: with FIFO, adding frames can increase faults. LRU approximates optimal using only the past (the page unused for longest is evicted). Optimal is a benchmark, not implementable online because it needs the future. Stack algorithms such as LRU never suffer Belady’s anomaly.</p>
    </WidgetShell>
  );
}

/* ================================================================ disk scheduling */

type DiskAlgo = 'fcfs' | 'sstf' | 'scan' | 'cscan';
const DISK_REQUESTS = [98, 183, 37, 122, 14, 124, 65, 67];
const DISK_HEAD = 53;
const DISK_END = 199;

function diskOrder(algo: DiskAlgo): { order: number[]; path: number[] } {
  if (algo === 'fcfs') return { order: DISK_REQUESTS.slice(), path: DISK_REQUESTS.slice() };
  if (algo === 'sstf') {
    let current = DISK_HEAD;
    const remaining = DISK_REQUESTS.slice();
    const order: number[] = [];
    while (remaining.length) {
      remaining.sort((a, b) => Math.abs(a - current) - Math.abs(b - current) || a - b);
      const next = remaining.shift()!;
      order.push(next);
      current = next;
    }
    return { order, path: order };
  }
  const high = DISK_REQUESTS.filter((value) => value >= DISK_HEAD).sort((a, b) => a - b);
  const low = DISK_REQUESTS.filter((value) => value < DISK_HEAD).sort((a, b) => a - b);
  if (algo === 'scan') return { order: [...high, ...low.slice().reverse()], path: [...high, DISK_END, ...low.slice().reverse()] };
  return { order: [...high, ...low], path: [...high, DISK_END, 0, ...low] };
}

export function DiskLab({ spec }: { spec: WidgetSpec }) {
  const allowed: DiskAlgo[] = ['fcfs', 'sstf', 'scan', 'cscan'];
  const initial: DiskAlgo = allowed.includes(spec.algo as DiskAlgo) ? (spec.algo as DiskAlgo) : 'fcfs';
  const [algo, setAlgo] = useState<DiskAlgo>(initial);
  const { order, path } = useMemo(() => diskOrder(algo), [algo]);
  const points = [DISK_HEAD, ...path];
  const total = points.slice(1).reduce((sum, value, i) => sum + Math.abs(value - points[i]), 0);
  const _spec = spec;
  return (
    <WidgetShell
      tag="disk scheduling"
      title="Move the disk arm with the least travel"
      subtitle="One read/write head starts at track 53. Compare how four policies serve the same eight requests on a 0–199 track disk."
      onReset={() => setAlgo(initial)}
    >
      <Seg label="Disk scheduler" value={algo} options={[{ value: 'fcfs', label: 'FCFS' }, { value: 'sstf', label: 'SSTF' }, { value: 'scan', label: 'SCAN ↑' }, { value: 'cscan', label: 'C-SCAN ↑' }]} onChange={setAlgo} />
      <div className="lw-disk-track" aria-label="Disk track 0 to 199">
        <div className="lw-disk-line" />
        {DISK_REQUESTS.map((track) => <span key={track} className="lw-disk-req" style={{ left: `${(track / DISK_END) * 100}%` }} title={`track ${track}`} />)}
        <span className="lw-disk-head" style={{ left: `${(DISK_HEAD / DISK_END) * 100}%` }} title="initial head 53">53</span>
        <span className="lw-disk-end left">0</span><span className="lw-disk-end right">199</span>
      </div>
      <div className="lw-panel">
        <div className="lw-panel-head"><b>Service order</b><span className="lw-mono-hint">from head 53</span></div>
        <div className="lw-array">
          {order.map((track, i) => <span key={`${track}-${i}`} className="lw-cell hit">{i > 0 && <i className="lw-hop">→</i>}{track}</span>)}
        </div>
      </div>
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>total head movement</span><b>{total}</b></div>
        <div className="lw-stat"><span>requests</span><b>{order.length}</b></div>
        <div className="lw-stat"><span>avg seek per request</span><b>{(total / order.length).toFixed(1)}</b></div>
      </div>
      <StatusLine tone="info">SCAN moves upward to 199, then reverses to serve lower tracks. C-SCAN wraps back to 0 and serves lower tracks upward, giving more uniform wait time. Both add boundary travel even when no request is waiting there.</StatusLine>
      <p className="lw-note">SSTF always picks the nearest request, which minimises movement greedily but can starve far-away tracks. FCFS is fair and simple but moves the head back and forth. Disk-scheduling movement is separate from rotational latency and transfer time.</p>
      <span className="lw-sr-only">{String(_spec.kind)}</span>
    </WidgetShell>
  );
}

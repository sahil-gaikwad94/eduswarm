import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type Mode = 'count' | 'slot';

const CAPACITIES = [4, 5, 6, 8];
const VALUES = [10, 20, 30, 40, 50, 60, 70, 80];

type LogKind = 'enq' | 'deq' | 'reject' | 'sys';
type LogEntry = { id: number; kind: LogKind; text: string };

type QueueState = {
  capacity: number;
  mode: Mode;
  slots: Array<number | null>;
  front: number;
  rear: number;
  count: number;
  next: number;
  serial: number;
  log: LogEntry[];
};

function startState(capacity: number, mode: Mode): QueueState {
  return {
    capacity,
    mode,
    slots: Array.from({ length: capacity }, () => null),
    front: 0,
    rear: 0,
    count: 0,
    next: 0,
    serial: 1,
    log: [{ id: 0, kind: 'sys', text: `capacity ${capacity} · ${mode === 'count' ? 'count' : 'sacrificed-slot'} mode` }],
  };
}

function usableSlots(mode: Mode, capacity: number): number {
  return mode === 'count' ? capacity : capacity - 1;
}

function isFull(state: QueueState): boolean {
  return state.mode === 'count' ? state.count === state.capacity : state.count >= state.capacity - 1;
}

/** A bare front/rear pair cannot tell empty from full; only history (count) can. */
function isAmbiguous(state: QueueState): boolean {
  return state.mode === 'slot' && state.front === state.rear && state.count > 0;
}

function pushLog(state: QueueState, id: number, kind: LogKind, text: string): LogEntry[] {
  return [{ id, kind, text }, ...state.log].slice(0, 6);
}

/** Writes the next value at rear and advances the pointer; the caller checked fullness. */
function write(state: QueueState): QueueState {
  const value = VALUES[state.next % VALUES.length];
  const slots = state.slots.slice();
  slots[state.rear] = value;
  return {
    ...state,
    slots,
    rear: (state.rear + 1) % state.capacity,
    count: state.count + 1,
    next: state.next + 1,
  };
}

function enqueue(state: QueueState): QueueState {
  const value = VALUES[state.next % VALUES.length];
  const serial = state.serial + 1;
  if (isFull(state)) {
    const why = state.mode === 'count'
      ? `count ${state.count} = capacity ${state.capacity}`
      : `(rear + 1) mod ${state.capacity} = front = ${state.front}`;
    return { ...state, serial, log: pushLog(state, serial, 'reject', `enqueue ${value} rejected · full: ${why}`) };
  }
  const next = write({ ...state, serial });
  return { ...next, log: pushLog(state, serial, 'enq', `enqueue ${value} → slot ${state.rear} · rear ${state.rear} → ${next.rear}`) };
}

function dequeue(state: QueueState): QueueState {
  const serial = state.serial + 1;
  if (state.count === 0) {
    return { ...state, serial, log: pushLog(state, serial, 'reject', `dequeue rejected · empty: front = rear = ${state.front}`) };
  }
  const value = state.slots[state.front] ?? '?';
  const slots = state.slots.slice();
  slots[state.front] = null;
  const front = (state.front + 1) % state.capacity;
  return {
    ...state,
    slots,
    front,
    count: state.count - 1,
    serial,
    log: pushLog(state, serial, 'deq', `dequeue ${value} ← slot ${state.front} · front ${state.front} → ${front}`),
  };
}

function fill(state: QueueState): QueueState {
  const serial = state.serial + 1;
  if (isFull(state)) {
    return { ...state, serial, log: pushLog(state, serial, 'reject', 'fill · already full') };
  }
  let next = state;
  let added = 0;
  while (!isFull(next)) {
    next = write(next);
    added += 1;
  }
  return { ...next, serial, log: pushLog(state, serial, 'enq', `fill · ${added} enqueued → full at count ${next.count}`) };
}

function drain(state: QueueState): QueueState {
  const serial = state.serial + 1;
  if (state.count === 0) {
    return { ...state, serial, log: pushLog(state, serial, 'reject', 'drain · already empty') };
  }
  const removed = state.count;
  return {
    ...state,
    slots: state.slots.map(() => null),
    front: state.rear,
    count: 0,
    serial,
    log: pushLog(state, serial, 'deq', `drain · ${removed} dequeued → empty at front = rear = ${state.rear}`),
  };
}

function changeMode(state: QueueState, mode: Mode): QueueState {
  if (mode === state.mode) return state;
  const serial = state.serial + 1;
  const ambiguous = mode === 'slot' && state.front === state.rear && state.count > 0;
  const text = mode === 'count'
    ? 'mode count · all capacity slots usable'
    : ambiguous
      ? `mode sacrificed slot · front = rear = ${state.front} with ${state.count} items: ambiguous`
      : 'mode sacrificed slot · one slot stays reserved';
  return { ...state, mode, serial, log: pushLog(state, serial, 'sys', text) };
}

function changeCapacity(state: QueueState, capacity: number): QueueState {
  return capacity === state.capacity ? state : startState(capacity, state.mode);
}

function statusCopy(state: QueueState): { tone: 'neutral' | 'good' | 'warm' | 'bad' | 'info'; text: string } {
  const { capacity, mode, front, rear, count } = state;
  if (isAmbiguous(state)) {
    return {
      tone: 'bad',
      text: `front = rear = ${front} with ${count} items: the pointers read as “empty” while the contents are full. This is the ambiguity a bare front/rear pair cannot resolve; dequeue once to restore the sacrificed-slot invariant.`,
    };
  }
  if (count === 0) {
    return {
      tone: 'neutral',
      text: mode === 'count'
        ? `Empty: count = 0, so rear = front = ${front}. Next enqueue writes slot ${front}; dequeue is rejected.`
        : `Empty: front = rear = ${front}. Next enqueue writes slot ${front}; dequeue is rejected.`,
    };
  }
  if (isFull(state)) {
    return {
      tone: 'warm',
      text: mode === 'count'
        ? `Full: count = ${capacity}. rear wrapped back onto front = ${front}, and only the count distinguishes this from empty. Next enqueue is rejected; dequeue reads slot ${front}.`
        : `Full: (rear + 1) mod ${capacity} = ${front} = front. One slot is reserved, so front = rear keeps meaning empty. Next enqueue is rejected; dequeue reads slot ${front}.`,
    };
  }
  return {
    tone: 'good',
    text: `${count} of ${usableSlots(mode, capacity)} usable slots occupied. Next enqueue writes slot ${rear}; next dequeue reads slot ${front}.`,
  };
}

/* ================================================================ ring */

const RING_SIZE = 280;
const RING_C = RING_SIZE / 2;
const RING_R = 80;
const SLOT_R = 20;
const TAG_R = 112;

function ringPoint(slot: number, capacity: number, radius: number): { x: number; y: number } {
  const angle = (-90 + (360 / capacity) * slot) * (Math.PI / 180);
  return { x: RING_C + radius * Math.cos(angle), y: RING_C + radius * Math.sin(angle) };
}

/* ================================================================ widget */

export function CircularQueueLab({ spec }: { spec: WidgetSpec }) {
  const specCapacity = CAPACITIES.includes(Number(spec.capacity)) ? Number(spec.capacity) : 4;
  const specMode: Mode = spec.mode === 'slot' || spec.mode === 'sacrifice' ? 'slot' : 'count';
  const [state, setState] = useState<QueueState>(() => startState(specCapacity, specMode));

  const { capacity, mode, slots, front, rear, count } = state;
  const full = isFull(state);
  const ambiguous = isAmbiguous(state);
  const status = statusCopy(state);
  const reserveSlot = mode === 'slot' && full && !ambiguous ? rear : -1;

  return (
    <WidgetShell
      tag="circular queue"
      title="Wrap the indices, not the data"
      subtitle="front is the next dequeue slot, rear the next enqueue slot. Enqueue, dequeue and watch both indices move modulo C; compare a count with the sacrificed-slot policy."
      onReset={() => setState(startState(specCapacity, specMode))}
    >
      <div className="lw-cq-controls">
        <Seg
          label="Capacity"
          value={String(capacity)}
          options={CAPACITIES.map((value) => ({ value: String(value), label: `C = ${value}` }))}
          onChange={(value) => setState((current) => changeCapacity(current, Number(value)))}
        />
        <Seg
          label="Fullness policy"
          value={mode}
          options={[
            { value: 'count', label: 'count' },
            { value: 'slot', label: 'sacrificed slot', hint: 'One slot stays empty so rear can never equal front while full.' },
          ]}
          onChange={(value) => setState((current) => changeMode(current, value))}
        />
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setState(enqueue)}>
          Enqueue {VALUES[state.next % VALUES.length]}
        </button>
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setState(dequeue)}>Dequeue</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setState(fill)}>Fill</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setState(drain)}>Drain</button>
      </div>

      <div className="lw-cq-stage">
        <div className="lw-cq-panel">
          <div className="lw-cq-card-head"><b>ring</b><span className="lw-mono-hint">indices mod {capacity}</span></div>
          <svg
            className="lw-cq-ring"
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            role="img"
            aria-label={`Circular queue, capacity ${capacity}, ${count} items. front at slot ${front}, rear at slot ${rear}.`}
          >
            <circle className="lw-cq-track" cx={RING_C} cy={RING_C} r={RING_R} />
            {slots.map((value, i) => {
              const point = ringPoint(i, capacity, RING_R);
              const isFront = i === front;
              const isRear = i === rear;
              return (
                <g key={i} className={cx('lw-cq-slot', value != null && 'filled', i === reserveSlot && 'reserved')}>
                  {isRear && <circle className="lw-cq-halo rear" cx={point.x} cy={point.y} r={SLOT_R + (isFront ? 7 : 4)} />}
                  {isFront && <circle className="lw-cq-halo front" cx={point.x} cy={point.y} r={SLOT_R + 4} />}
                  <circle className="lw-cq-disc" cx={point.x} cy={point.y} r={SLOT_R} />
                  {value != null ? (
                    <>
                      <text className="lw-cq-value" x={point.x} y={point.y - 1} textAnchor="middle">{value}</text>
                      <text className="lw-cq-index" x={point.x} y={point.y + 11} textAnchor="middle">{i}</text>
                    </>
                  ) : (
                    <text className="lw-cq-index empty" x={point.x} y={point.y + 3} textAnchor="middle">{i}</text>
                  )}
                </g>
              );
            })}
            {slots.map((_, i) => {
              const isFront = i === front;
              const isRear = i === rear;
              if (!isFront && !isRear) return null;
              const point = ringPoint(i, capacity, TAG_R);
              const both = isFront && isRear;
              const width = both ? 32 : 16;
              return (
                <g key={`tag-${i}`} className={cx('lw-cq-tag', both ? 'both' : isFront ? 'front' : 'rear')}>
                  <rect x={point.x - width / 2} y={point.y - 7} width={width} height={14} rx={7} />
                  <text x={point.x} y={point.y + 3} textAnchor="middle">{both ? 'F R' : isFront ? 'F' : 'R'}</text>
                </g>
              );
            })}
          </svg>
          <div className="lw-cq-legend">
            <span><i className="f" />front</span>
            <span><i className="r" />rear</span>
            <span><i className="filled" />occupied</span>
            <span><i className="reserved" />reserved</span>
          </div>
        </div>

        <div className="lw-cq-panel">
          <div className="lw-cq-card-head"><b>linear view</b><span className="lw-mono-hint">indices 0…{capacity - 1}</span></div>
          <div className="lw-cq-array" aria-label="Linear array view of the circular buffer">
            {slots.map((value, i) => (
              <div
                key={i}
                className={cx('lw-cq-cell', value != null && 'filled', i === front && 'front', i === rear && 'rear', i === reserveSlot && 'reserved')}
              >
                <small>{i}</small>
                <b>{value ?? '·'}</b>
                <span className="lw-cq-cell-tags">
                  {i === front && <i className="f">F</i>}
                  {i === rear && <i className="r">R</i>}
                </span>
              </div>
            ))}
          </div>
          <div className="lw-cq-stats">
            <span className="lw-cq-stat"><small>front</small><b>{front}</b></span>
            <span className="lw-cq-stat"><small>rear</small><b>{rear}</b></span>
            <span className="lw-cq-stat"><small>count</small><b>{count}</b></span>
            <span className="lw-cq-stat"><small>usable</small><b>{usableSlots(mode, capacity)}</b></span>
          </div>
          <p className="lw-mono-hint lw-cq-formula">
            {mode === 'count'
              ? `rear = (front + count) mod C = (${front} + ${count}) mod ${capacity} = ${(front + count) % capacity}`
              : `count = (rear − front + C) mod C = (${rear} − ${front} + ${capacity}) mod ${capacity} = ${(rear - front + capacity) % capacity}`}
          </p>
        </div>
      </div>

      <StatusLine tone={status.tone}>{status.text}</StatusLine>

      <div className="lw-cq-logcard">
        <div className="lw-cq-card-head"><b>log</b><span className="lw-mono-hint">newest first · last {state.log.length}</span></div>
        <ol className="lw-cq-log" aria-label="Operation log">
          {state.log.map((entry) => (
            <li key={entry.id} className={cx('lw-cq-log-item', entry.kind)}>
              <i aria-hidden>{entry.kind === 'enq' ? '+' : entry.kind === 'deq' ? '−' : entry.kind === 'reject' ? '×' : '·'}</i>
              <span>{entry.text}</span>
            </li>
          ))}
        </ol>
      </div>

      <p className="lw-note">
        Two indices alone cannot separate empty from full once rear wraps onto front: with C slots and no count,
        C enqueues bring rear back to front. Keep a count and all C slots stay usable, or reserve one slot so
        rear can never equal front while full and only C − 1 are usable. That is the whole trade.
      </p>
    </WidgetShell>
  );
}

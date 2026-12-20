import { useMemo, useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

const N = 8;
const CACHE_LINES = 4;
const INT_BYTES = 4;

type Order = 'row' | 'col';
type BlockSize = 16 | 32 | 64;

type Access = {
  index: number;
  row: number;
  col: number;
  block: number;
  hit: boolean;
  cache: number[];
  evicted: number | null;
};

function simulate(order: Order, blockBytes: BlockSize): Access[] {
  const indices: number[] = [];
  if (order === 'row') {
    for (let r = 0; r < N; r += 1) for (let c = 0; c < N; c += 1) indices.push(r * N + c);
  } else {
    for (let c = 0; c < N; c += 1) for (let r = 0; r < N; r += 1) indices.push(r * N + c);
  }
  const cache: number[] = [];
  const events: Access[] = [];
  for (const index of indices) {
    const block = Math.floor((index * INT_BYTES) / blockBytes);
    const position = cache.indexOf(block);
    const hit = position >= 0;
    let evicted: number | null = null;
    if (hit) {
      cache.splice(position, 1);
    } else if (cache.length === CACHE_LINES) {
      evicted = cache[0];
      cache.shift();
    }
    cache.push(block);
    events.push({ index, row: Math.floor(index / N), col: index % N, block, hit, cache: cache.slice(), evicted });
  }
  return events;
}

function elementLabel(index: number): string {
  const row = Math.floor(index / N);
  const col = index % N;
  return `a[${row}][${col}]`;
}

function blockMembers(block: number, blockBytes: BlockSize): string {
  const per = blockBytes / INT_BYTES;
  const first = block * per;
  const firstRow = Math.floor(first / N);
  const rows = per / N;
  if (rows >= 1) {
    return rows === 1 ? `row ${firstRow}, cols 0..7` : `rows ${firstRow}..${firstRow + rows - 1}`;
  }
  const startCol = first % N;
  return `row ${firstRow}, cols ${startCol}..${startCol + per - 1}`;
}

/* ================================================================= widget */

export function LocalityLab({ spec }: { spec: WidgetSpec }) {
  const specOrder = spec.order === 'col' ? 'col' : 'row';
  const specBlock = spec.blockBytes === 32 || spec.blockBytes === 64 ? (spec.blockBytes as BlockSize) : 16;
  const [order, setOrder] = useState<Order>(specOrder);
  const [blockBytes, setBlockBytes] = useState<BlockSize>(specBlock);
  const [step, setStep] = useState(0);

  const events = useMemo(() => simulate(order, blockBytes), [order, blockBytes]);
  const totalMisses = events.filter((event) => !event.hit).length;
  const done = events.slice(0, Math.min(step, events.length));
  const current = step > 0 ? events[Math.min(step, events.length) - 1] : null;
  const hits = done.filter((event) => event.hit).length;
  const misses = done.length - hits;
  const visited = new Map<number, 'hit' | 'miss'>();
  for (const event of done) visited.set(event.index, event.hit ? 'hit' : 'miss');

  const chooseOrder = (value: Order) => { setOrder(value); setStep(0); };
  const chooseBlock = (value: BlockSize) => { setBlockBytes(value); setStep(0); };

  return (
    <WidgetShell
      tag="cache locality"
      title="Same matrix, same cache, opposite speed"
      subtitle="An 8×8 int matrix (256 bytes) is summed with a 4-line cache. Switch between row-major and column-major order. Each block holds 4, 8 or 16 ints depending on its size."
      onReset={() => { setOrder(specOrder); setBlockBytes(specBlock); setStep(0); }}
    >
      <div className="lw-action-row">
        <Seg label="Traversal order" value={order} options={[{ value: 'row', label: 'Row-major: a[i][j]' }, { value: 'col', label: 'Column-major: a[j][i]' }]} onChange={chooseOrder} />
        <Seg label="Block size" value={String(blockBytes) as '16' | '32' | '64'} options={[{ value: '16', label: '16 B' }, { value: '32', label: '32 B' }, { value: '64', label: '64 B' }]} onChange={(value) => chooseBlock(Number(value) as BlockSize)} />
      </div>

      <div className="lw-loc-grid" role="img" aria-label={`8 by 8 matrix showing which accesses hit or missed for ${order === 'row' ? 'row-major' : 'column-major'} order with ${blockBytes} byte blocks.`}>
        {Array.from({ length: N * N }, (_, index) => {
          const state = visited.get(index);
          const isCurrent = current?.index === index;
          return (
            <div
              key={index}
              className={cx('lw-loc-cell', state, isCurrent && 'current')}
              title={`${elementLabel(index)} (${state ?? 'not visited yet'})`}
            >
              <i>{Math.floor(index / N)},{index % N}</i>
            </div>
          );
        })}
      </div>
      <div className="lw-legend">
        <span><i className="lw-key loc-hit" />hit</span>
        <span><i className="lw-key loc-miss" />miss</span>
        <span><i className="lw-key loc-current" />current access</span>
      </div>

      <div className="lw-panel">
        <div className="lw-panel-head"><b>Cache lines (oldest → newest, capacity {CACHE_LINES})</b><span className="lw-mono-hint">LRU replacement</span></div>
        <div className="lw-loc-lines">
          {current && current.cache.length > 0
            ? current.cache.map((block) => (
              <span key={block} className={cx('lw-loc-line', current.block === block && 'active')}>
                blk {block}<small>{blockMembers(block, blockBytes)}</small>
              </span>
            ))
            : <span className="lw-lab-empty">empty — press Next or Run all</span>}
        </div>
      </div>

      <div className="lw-action-row">
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0}>Back</button>
        <button type="button" className="lw-btn lw-btn-primary lw-btn-sm" onClick={() => setStep((value) => Math.min(events.length, value + 1))} disabled={step >= events.length}>Next access</button>
        <button type="button" className="lw-btn lw-btn-sm" onClick={() => setStep(events.length)}>Run all</button>
        <button type="button" className="lw-btn lw-btn-ghost lw-btn-sm" onClick={() => setStep(0)}>Reset</button>
      </div>

      <div className="lw-stat-grid">
        <div className="lw-stat"><span>full sweep misses</span><b>{totalMisses} / {events.length}</b><small>{order === 'row' ? 'row-major' : 'column-major'}, {blockBytes} B block</small></div>
        <div className="lw-stat"><span>full sweep hit rate</span><b>{(((events.length - totalMisses) / events.length) * 100).toFixed(1)}%</b></div>
        <div className="lw-stat"><span>shown: hits / misses</span><b>{hits} / {misses}</b><small>step {Math.min(step, events.length)} of {events.length}</small></div>
        <div className="lw-stat"><span>elements per block</span><b>{blockBytes / INT_BYTES}</b><small>{blockBytes} B ÷ 4 B per int</small></div>
      </div>

      <StatusLine tone={!current ? 'info' : current.hit ? 'good' : 'warm'}>
        {!current
          ? 'Press Next access or Run all to load the matrix into the cache one block at a time.'
          : `Step ${Math.min(step, events.length)}: a[${current.row}][${current.col}] is at byte address 0x${(current.index * INT_BYTES).toString(16).toUpperCase()}, block ${current.block}. ${current.hit ? 'HIT — the block is already in the cache.' : `MISS — the cache fetches the whole block${current.evicted !== null ? ` and evicts block ${current.evicted}` : ''}.`}`}
      </StatusLine>

      <p className="lw-note">
        Row-major walks memory in order and uses every element of a loaded block before moving on. Column-major jumps a whole row (32 bytes) between consecutive accesses, so the lines it needs do not fit with 16-byte blocks and get evicted before the next column reuses them. The fix is usually to change the loop order or tile the loop, not to buy a bigger cache.
      </p>
    </WidgetShell>
  );
}

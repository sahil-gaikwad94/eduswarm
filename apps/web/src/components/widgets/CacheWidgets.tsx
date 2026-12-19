import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, RotateCcw } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type Policy = 'LRU' | 'FIFO';
type Block = { tag: number; lastUsed: number; inserted: number } | null;
type Access = {
  address: number;
  tag: number;
  index: number;
  offset: number;
  hit: boolean;
  compulsory: boolean;
  victim: number;
  sets: Block[][];
};

const ADDRESS_BITS = 8;

const PRESET_TRACES: Array<{ label: string; trace: string }> = [
  { label: 'Conflict demo', trace: '0x00 0x40 0x00 0x40 0x00 0x40' },
  { label: 'Looping set', trace: '0x00 0x10 0x20 0x30 0x00 0x10 0x20 0x30' },
  { label: 'Capacity thrash', trace: '0x00 0x10 0x20 0x30 0x40 0x00 0x10 0x20 0x30 0x40' },
  { label: 'Mixed', trace: '0x00 0x04 0x10 0x00 0x40 0x10 0x04 0x20' },
];

function parseTrace(text: string): number[] {
  return text
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean)
    .map((token) => {
      const value = token.startsWith('0x') || token.startsWith('0X') ? parseInt(token.slice(2), 16) : parseInt(token, 10);
      return Number.isFinite(value) ? Math.max(0, Math.min(2 ** ADDRESS_BITS - 1, value)) : -1;
    })
    .filter((value) => value >= 0);
}

function simulate(trace: number[], numSets: number, assoc: number, offsetBits: number, indexBits: number, policy: Policy): Access[] {
  const sets: Block[][] = Array.from({ length: numSets }, () => Array.from({ length: assoc }, () => null));
  const seen = new Set<number>();
  const out: Access[] = [];
  let clock = 0;
  for (const address of trace) {
    clock += 1;
    const blockAddress = address >> offsetBits;
    const index = blockAddress & (numSets - 1);
    const tag = blockAddress >> indexBits;
    const set = sets[index];
    let way = set.findIndex((block) => block && block.tag === tag);
    const hit = way >= 0;
    let victim = -1;
    if (hit) {
      set[way]!.lastUsed = clock;
    } else {
      const empty = set.findIndex((block) => !block);
      if (empty >= 0) {
        victim = empty;
      } else {
        let best = 0;
        for (let i = 1; i < set.length; i += 1) {
          const key = policy === 'LRU' ? set[i]!.lastUsed : set[i]!.inserted;
          const champion = policy === 'LRU' ? set[best]!.lastUsed : set[best]!.inserted;
          if (key < champion) best = i;
        }
        victim = best;
      }
      set[victim] = { tag, lastUsed: clock, inserted: clock };
      way = victim;
    }
    const compulsory = !seen.has(blockAddress);
    seen.add(blockAddress);
    out.push({
      address,
      tag,
      index,
      offset: address & ((1 << offsetBits) - 1),
      hit,
      compulsory,
      victim: hit ? -1 : victim,
      sets: sets.map((row) => row.map((block) => (block ? { ...block } : null))),
    });
  }
  return out;
}

function bits(value: number, width: number): string {
  return value.toString(2).padStart(width, '0').slice(-width);
}

/* ================================================================ widget */

export function CacheLab({ spec }: { spec: WidgetSpec }) {
  const initialCache = typeof spec.cacheSize === 'number' ? spec.cacheSize : 64;
  const initialBlock = typeof spec.blockSize === 'number' ? spec.blockSize : 16;
  const initialAssoc = typeof spec.assoc === 'number' ? spec.assoc : 1;
  const [cacheSize, setCacheSize] = useState(initialCache);
  const [blockSize, setBlockSize] = useState(initialBlock);
  const [assoc, setAssoc] = useState(initialAssoc);
  const [policy, setPolicy] = useState<Policy>(spec.policy === 'FIFO' ? 'FIFO' : 'LRU');
  const [traceText, setTraceText] = useState(PRESET_TRACES[0].trace);
  const [step, setStep] = useState(PRESET_TRACES[0].trace.split(/\s+/).length);
  const trace = useMemo(() => parseTrace(traceText), [traceText]);

  const numBlocks = Math.max(1, Math.floor(cacheSize / blockSize));
  const ways = Math.min(assoc, numBlocks);
  const numSets = Math.max(1, Math.floor(numBlocks / ways));
  const offsetBits = Math.round(Math.log2(blockSize));
  const indexBits = Math.round(Math.log2(numSets));
  const tagBits = ADDRESS_BITS - indexBits - offsetBits;
  const results = useMemo(() => simulate(trace, numSets, ways, offsetBits, indexBits, policy), [trace, numSets, ways, offsetBits, indexBits, policy]);
  // Fully associative run of the same capacity, to separate conflict from capacity misses.
  const fully = useMemo(() => simulate(trace, 1, numBlocks, offsetBits, 0, policy), [trace, numBlocks, offsetBits, policy]);
  const done = results.slice(0, Math.min(step, results.length));
  const current = done.length ? done[done.length - 1] : null;
  const hits = done.filter((item) => item.hit).length;
  const misses = done.length - hits;
  const hitRate = done.length ? hits / done.length : 0;
  const missPenalty = 50;
  const hitTime = 1;
  const amat = hitTime + (1 - hitRate) * missPenalty;
  const classes = done.map((item, i) => {
    if (item.compulsory) return 'compulsory';
    if (item.hit) return 'hit';
    return fully[i]?.hit ? 'conflict' : 'capacity';
  });
  const count = (name: string) => classes.filter((item) => item === name).length;
  const setsShown = current ? current.sets : results[Math.min(step, results.length) - 1]?.sets ?? Array.from({ length: numSets }, () => Array.from({ length: ways }, () => null));
  const shown = current ?? results[0] ?? null;

  const changeTrace = (text: string) => {
    setTraceText(text);
    const parsed = parseTrace(text);
    setStep(parsed.length);
  };

  return (
    <WidgetShell
      tag="cache"
      title="Build a cache and trace its misses"
      subtitle="Set the size, block and associativity, then step the address stream. The address splits into tag, index and offset, and each set fills or replaces a block according to the policy."
      onReset={() => { setCacheSize(initialCache); setBlockSize(initialBlock); setAssoc(initialAssoc); setPolicy('LRU'); setTraceText(PRESET_TRACES[0].trace); setStep(PRESET_TRACES[0].trace.split(/\s+/).length); }}
    >
      <div className="lw-chip-row">
        <button type="button" className={cx('lw-chip', cacheSize === 64 && 'active')} onClick={() => setCacheSize(64)}>64 B cache</button>
        <button type="button" className={cx('lw-chip', cacheSize === 128 && 'active')} onClick={() => setCacheSize(128)}>128 B cache</button>
        <button type="button" className={cx('lw-chip', blockSize === 16 && 'active')} onClick={() => setBlockSize(16)}>16 B block</button>
        <button type="button" className={cx('lw-chip', blockSize === 32 && 'active')} onClick={() => setBlockSize(32)}>32 B block</button>
        {[1, 2, 4].map((value) => (
          <button key={value} type="button" className={cx('lw-chip', assoc === value && 'active')} onClick={() => setAssoc(value)}>{value === 1 ? 'direct-mapped' : `${value}-way`}</button>
        ))}
        <button type="button" className={cx('lw-chip', policy === 'LRU' && 'active')} onClick={() => setPolicy('LRU')}>LRU</button>
        <button type="button" className={cx('lw-chip', policy === 'FIFO' && 'active')} onClick={() => setPolicy('FIFO')}>FIFO</button>
      </div>
      <div className="lw-field">
        <span className="lw-mini-label">address trace (byte addresses, decimal or 0x hex)</span>
        <input className="lw-input" value={traceText} onChange={(event) => changeTrace(event.target.value)} spellCheck={false} aria-label="Address trace" />
      </div>
      <div className="lw-chip-row">
        {PRESET_TRACES.map((preset) => (
          <button key={preset.label} type="button" className={cx('lw-chip', traceText === preset.trace && 'active')} onClick={() => changeTrace(preset.trace)}>{preset.label}</button>
        ))}
      </div>

      {shown && (
        <div className="lw-address-split" aria-label="Address bit fields">
          <div className="lw-addr-seg tag"><span>tag · {tagBits}</span><b>{bits(shown.address >> (indexBits + offsetBits), tagBits)}</b></div>
          <div className="lw-addr-seg index"><span>index · {indexBits}</span><b>{bits(shown.index, indexBits)}</b></div>
          <div className="lw-addr-seg offset"><span>offset · {offsetBits}</span><b>{bits(shown.offset, offsetBits)}</b></div>
          <div className="lw-addr-full">address 0x{shown.address.toString(16).toUpperCase().padStart(2, '0')} = {bits(shown.address, ADDRESS_BITS)}</div>
        </div>
      )}

      <div className="lw-set-grid" style={{ gridTemplateColumns: `auto repeat(${ways}, minmax(52px, 1fr))` }}>
        <span className="lw-set-head">set</span>
        {Array.from({ length: ways }, (_, i) => <span key={i} className="lw-set-head">way {i}</span>)}
        {Array.from({ length: numSets }, (_, setIndex) => (
          <SetRow key={setIndex} index={setIndex} blocks={setsShown[setIndex]} active={current?.index === setIndex} hitWay={current && current.hit && current.index === setIndex ? current.sets[setIndex].findIndex((b) => b && b.tag === current.tag) : -1} victim={current && !current.hit && current.index === setIndex ? current.victim : -1} />
        ))}
      </div>

      <div className="lw-trace-row" aria-label="Address stream">
        {results.map((item, i) => (
          <button key={`${item.address}-${i}`} type="button" className={cx('lw-trace-chip', i < done.length && (item.hit ? 'hit' : 'miss'), i === done.length - 1 && 'current')} onClick={() => setStep(i + 1)} aria-label={`Access ${i + 1}: 0x${item.address.toString(16)}, ${item.hit ? 'hit' : 'miss'}`}>
            0x{item.address.toString(16).toUpperCase().padStart(2, '0')}
          </button>
        ))}
      </div>

      <div className="lw-action-row">
        <button type="button" className="lw-btn" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0}><ChevronLeft size={12} /> back</button>
        <button type="button" className="lw-btn lw-btn-primary" onClick={() => setStep((value) => Math.min(results.length, value + 1))} disabled={step >= results.length}>step <ChevronRight size={12} /></button>
        <button type="button" className="lw-btn" onClick={() => setStep(results.length)}><Play size={12} /> run all</button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStep(0)}><RotateCcw size={12} /> from start</button>
      </div>

      <div className="lw-stat-grid">
        <div className="lw-stat"><span>sets × ways</span><b>{numSets} × {ways}</b></div>
        <div className="lw-stat"><span>accesses</span><b>{done.length}</b></div>
        <div className="lw-stat"><span>hits / misses</span><b>{hits} / {misses}</b></div>
        <div className="lw-stat"><span>hit rate</span><b>{(hitRate * 100).toFixed(1)}%</b></div>
        <div className="lw-stat"><span>AMAT</span><b>{amat.toFixed(2)} cycles</b></div>
        <div className="lw-stat"><span>compulsory / conflict / capacity</span><b>{count('compulsory')} / {count('conflict')} / {count('capacity')}</b></div>
      </div>

      <StatusLine tone={current?.hit ? 'good' : current ? 'bad' : 'info'}>
        {!current
          ? `Empty cache: ${numBlocks} blocks in ${numSets} sets of ${ways}. Press step.`
          : current.hit
            ? `Hit: 0x${current.address.toString(16).toUpperCase()} → set ${current.index}, tag ${current.tag} is present.`
            : `Miss: 0x${current.address.toString(16).toUpperCase()} → set ${current.index}, tag ${current.tag}; ${current.victim >= 0 ? `way ${current.victim} was replaced` : 'an empty way was filled'} (${classes[done.length - 1]} miss).`}
      </StatusLine>
      <p className="lw-note">AMAT = hit time + miss rate × miss penalty = {hitTime} + {(1 - hitRate).toFixed(3)} × {missPenalty} = {amat.toFixed(2)} cycles. Conflict = a miss that a fully associative cache of the same size would hit; capacity = a miss even there; compulsory = the first touch of the block.</p>
    </WidgetShell>
  );
}

function SetRow({ index, blocks, active, hitWay, victim }: {
  index: number;
  blocks: Block[];
  active: boolean;
  hitWay: number;
  victim: number;
}) {
  return (
    <>
      <span className={cx('lw-set-index', active && 'active')}>{index}</span>
      {blocks.map((block, way) => (
        <span key={way} className={cx('lw-cache-block', block && 'filled', active && 'active', way === hitWay && 'hit', way === victim && 'victim')}>
          {block ? `t${block.tag}` : '–'}
        </span>
      ))}
    </>
  );
}

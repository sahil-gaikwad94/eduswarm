import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type Scenario = {
  id: string;
  label: string;
  va: number;
  note: string;
};

const SCENARIOS: Scenario[] = [
  { id: 'hit', label: 'TLB hit', va: 0x12345678, note: 'The VPN is in the TLB, so translation costs one lookup.' },
  { id: 'miss', label: 'TLB miss, page resident', va: 0x00002450, note: 'The TLB misses, the page table has the entry, so the walk costs an extra access.' },
  { id: 'fault', label: 'Page fault', va: 0x00003450, note: 'The page table entry is invalid: the OS must load the page before execution continues.' },
];

const TLB: Array<{ vpn: number; ppn: number; valid: boolean }> = [
  { vpn: 0x12345, ppn: 0xABCDE, valid: true },
  { vpn: 0x00001, ppn: 0x0000A, valid: true },
  { vpn: 0x00002, ppn: 0x00007, valid: false },
  { vpn: 0x00009, ppn: 0x00003, valid: false },
];

const PAGE_TABLE: Record<number, number | 'invalid'> = {
  0x12345: 0xABCDE,
  0x00002: 0x00007,
  0x00001: 0x0000A,
  0x00003: 'invalid',
};

// L1: 32 KiB, 4-way, 64 B blocks -> 128 sets.
const CACHE = { offsetBits: 6, indexBits: 7 };

/* ================================================================ widget */

export function TlbLab({ spec }: { spec: WidgetSpec }) {
  const initial = SCENARIOS.find((scenario) => scenario.id === spec.scenario) ?? SCENARIOS[0];
  const [id, setId] = useState(initial.id);
  const [pageBits, setPageBits] = useState(12);
  const scenario = SCENARIOS.find((item) => item.id === id) ?? SCENARIOS[0];
  const offsetBits = pageBits;
  const vpnBits = 32 - offsetBits;
  const vpn = Math.floor(scenario.va / 2 ** offsetBits);
  const offset = scenario.va % 2 ** offsetBits;
  const tlbEntry = TLB.find((entry) => entry.valid && entry.vpn === vpn);
  const pageEntry = PAGE_TABLE[vpn];
  const pageFault = !tlbEntry && pageEntry === 'invalid';
  const ppn = tlbEntry ? tlbEntry.ppn : typeof pageEntry === 'number' ? pageEntry : null;
  const pa = ppn === null ? null : ppn * 2 ** offsetBits + offset;
  const cacheOffset = pa === null ? null : pa % 2 ** CACHE.offsetBits;
  const cacheIndex = pa === null ? null : Math.floor(pa / 2 ** CACHE.offsetBits) % 2 ** CACHE.indexBits;
  const cacheTag = pa === null ? null : Math.floor(pa / 2 ** (CACHE.offsetBits + CACHE.indexBits));
  const accesses = tlbEntry ? 2 : pageFault ? 2 : 3;

  const hex = (value: number) => `0x${value.toString(16).toUpperCase()}`;
  const bits = (value: number, width: number) => value.toString(2).padStart(width, '0');
  const fmt = (value: number) => value.toString(16).toUpperCase().padStart(Math.ceil(32 / 4), '0');

  return (
    <WidgetShell
      tag="translation"
      title="One address, three lookups"
      subtitle="A virtual address becomes physical through the TLB and the page table, then splits again for the cache. Change the scenario or the page size and follow the bits."
      onReset={() => { setId(initial.id); setPageBits(12); }}
    >
      <div className="lw-chip-row">
        {SCENARIOS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => setId(item.id)}>{item.label}</button>
        ))}
        {[12, 14].map((value) => (
          <button key={value} type="button" className={cx('lw-chip', pageBits === value && 'active')} onClick={() => setPageBits(value)}>{2 ** value / 1024} KiB page</button>
        ))}
      </div>
      <div className="lw-addr-diagram">
        <div className="lw-addr-strip" aria-label="Virtual address fields">
          <span className="lw-addr-title">VA {hex(scenario.va)}</span>
          <span className="lw-addr-field vpn" style={{ flexGrow: vpnBits }}><small>VPN · {vpnBits}</small><b>{hex(vpn)}</b></span>
          <span className="lw-addr-field off" style={{ flexGrow: offsetBits }}><small>offset · {offsetBits}</small><b>{bits(offset, offsetBits)}</b></span>
        </div>
        {pa !== null && (
          <div className="lw-addr-strip" aria-label="Physical address fields">
            <span className="lw-addr-title">PA {hex(pa)}</span>
            <span className="lw-addr-field tag" style={{ flexGrow: 32 - CACHE.indexBits - CACHE.offsetBits }}><small>cache tag</small><b>{cacheTag}</b></span>
            <span className="lw-addr-field index" style={{ flexGrow: CACHE.indexBits }}><small>index · {CACHE.indexBits}</small><b>{cacheIndex}</b></span>
            <span className="lw-addr-field off" style={{ flexGrow: CACHE.offsetBits }}><small>offset · {CACHE.offsetBits}</small><b>{cacheOffset}</b></span>
          </div>
        )}
      </div>
      <div className="lw-split">
        <div className="lw-side">
          <span className="lw-mini-label">TLB ({TLB.length} entries, fully associative)</span>
          <table className="lw-table">
            <thead><tr><th>#</th><th>VPN</th><th>PPN</th><th>V</th></tr></thead>
            <tbody>
              {TLB.map((entry, i) => (
                <tr key={i} className={cx(tlbEntry === entry && 'lw-row-current')}>
                  <td>{i}</td><td className="lw-mono-cell">{hex(entry.vpn)}</td><td className="lw-mono-cell">{hex(entry.ppn)}</td><td>{entry.valid ? 1 : 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <span className="lw-mini-label">Page table entry for VPN {hex(vpn)}</span>
          <div className="lw-pte">
            {pageEntry === undefined ? 'not mapped (page fault)' : pageEntry === 'invalid' ? 'present bit 0 (page fault)' : `PPN ${hex(pageEntry)} · present`}
          </div>
        </div>
        <div className="lw-side">
          <ol className="lw-path">
            <li className={cx('done')}><b>Split</b> VA = VPN {hex(vpn)} | offset {offset}</li>
            <li className={cx(tlbEntry ? 'done' : 'fail')}><b>TLB</b> {tlbEntry ? `hit: PPN ${hex(tlbEntry.ppn)}` : 'miss: walk the page table'}</li>
            {!tlbEntry && <li className={cx(pageFault ? 'fail' : 'done')}><b>Walk</b> {pageFault ? 'invalid PTE → page fault trap' : `PTE gives PPN ${hex(Number(pageEntry))}`}</li>}
            {pa !== null && <li className="done"><b>Assemble</b> PA = PPN {hex(ppn!)} × 2^{offsetBits} + offset = {hex(pa)}</li>}
            {pa !== null && <li className="done"><b>Cache</b> tag {cacheTag} · index {cacheIndex} · offset {cacheOffset}</li>}
          </ol>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>TLB hit?</span><b>{tlbEntry ? 'Yes' : 'No'}</b></div>
            <div className="lw-stat"><span>page fault?</span><b>{pageFault ? 'Yes' : 'No'}</b></div>
            <div className="lw-stat"><span>accesses incl. cache</span><b>{accesses}</b></div>
            <div className="lw-stat"><span>cache set</span><b>{cacheIndex ?? '–'}</b></div>
          </div>
        </div>
      </div>
      <StatusLine tone={pageFault ? 'bad' : tlbEntry ? 'good' : 'warm'}>
        {scenario.note} {pa !== null ? `Physical address ${hex(pa)} lands in cache set ${cacheIndex}.` : 'No physical address until the page is mapped.'}
      </StatusLine>
      <p className="lw-note">A TLB miss is not a page fault: the TLB is only a cache of page-table entries. The page table decides validity, and the cache sees only the physical address (in a physically tagged cache).</p>
    </WidgetShell>
  );
}

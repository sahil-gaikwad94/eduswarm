import { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type Box = {
  id: string;
  name: string;
  address: number;
  kind: 'int' | 'ptr' | 'array' | 'heap';
  value?: string;
  cells?: string[];
  pointsTo?: string | null;
  freed?: boolean;
};

type Step = { line: number; note: string; boxes: Box[]; error?: boolean };
type Preset = { id: string; label: string; lines: string[]; steps: Step[] };

const hex = (address: number) => `0x${address.toString(16).toUpperCase()}`;

const PRESETS: Preset[] = [
  {
    id: 'ptr',
    label: 'Pointing at an int',
    lines: ['int x = 5;', 'int *p = &x;', '*p = 7;', 'x = x + 1;'],
    steps: [
      { line: 0, note: 'A 4-byte int x is allocated at 0x1000 and initialised to 5.', boxes: [{ id: 'x', name: 'x', address: 0x1000, kind: 'int', value: '5' }] },
      { line: 1, note: '&x is the address of x. p is a separate 8-byte pointer object holding that address: p points at x.', boxes: [{ id: 'x', name: 'x', address: 0x1000, kind: 'int', value: '5' }, { id: 'p', name: 'p', address: 0x1008, kind: 'ptr', value: hex(0x1000), pointsTo: 'x' }] },
      { line: 2, note: '*p dereferences: it names the object p points to, so *p = 7 is exactly x = 7.', boxes: [{ id: 'x', name: 'x', address: 0x1000, kind: 'int', value: '7' }, { id: 'p', name: 'p', address: 0x1008, kind: 'ptr', value: hex(0x1000), pointsTo: 'x' }] },
      { line: 3, note: 'Changing x directly is visible through p: there is only one object, two names for it.', boxes: [{ id: 'x', name: 'x', address: 0x1000, kind: 'int', value: '8' }, { id: 'p', name: 'p', address: 0x1008, kind: 'ptr', value: hex(0x1000), pointsTo: 'x' }] },
    ],
  },
  {
    id: 'array',
    label: 'Array decay and pointer arithmetic',
    lines: ['int a[4] = {10, 20, 30, 40};', 'int *p = a;', 'p++;', '*p = 25;', 'int y = p[2];'],
    steps: [
      { line: 0, note: 'The array a is four consecutive ints at 0x1000 (4 bytes each). a itself names the first element.', boxes: [{ id: 'a', name: 'a[4]', address: 0x1000, kind: 'array', cells: ['10', '20', '30', '40'] }] },
      { line: 1, note: 'In most expressions the array decays to a pointer to its first element, so p holds 0x1000 and points at a[0].', boxes: [{ id: 'a', name: 'a[4]', address: 0x1000, kind: 'array', cells: ['10', '20', '30', '40'] }, { id: 'p', name: 'p', address: 0x1010, kind: 'ptr', value: hex(0x1000), pointsTo: 'a[0]' }] },
      { line: 2, note: 'p++ adds sizeof(int) = 4 bytes, not 1: p moves to 0x1004, i.e. a[1].', boxes: [{ id: 'a', name: 'a[4]', address: 0x1000, kind: 'array', cells: ['10', '20', '30', '40'] }, { id: 'p', name: 'p', address: 0x1010, kind: 'ptr', value: hex(0x1004), pointsTo: 'a[1]' }] },
      { line: 3, note: '*p names a[1], so a[1] becomes 25.', boxes: [{ id: 'a', name: 'a[4]', address: 0x1000, kind: 'array', cells: ['10', '25', '30', '40'] }, { id: 'p', name: 'p', address: 0x1010, kind: 'ptr', value: hex(0x1004), pointsTo: 'a[1]' }] },
      { line: 4, note: 'p[2] is *(p + 2): two elements past a[1], so a[3] = 40. Pointer indexing is arithmetic plus dereference.', boxes: [{ id: 'a', name: 'a[4]', address: 0x1000, kind: 'array', cells: ['10', '25', '30', '40'] }, { id: 'p', name: 'p', address: 0x1010, kind: 'ptr', value: hex(0x1004), pointsTo: 'a[1]' }, { id: 'y', name: 'y', address: 0x1018, kind: 'int', value: '40' }] },
    ],
  },
  {
    id: 'heap',
    label: 'Malloc, free and a use-after-free',
    lines: ['int *p = malloc(sizeof(int));', '*p = 42;', 'free(p);', '*p = 7;', 'p = NULL;'],
    steps: [
      { line: 0, note: 'malloc returns the address of an uninitialised 4-byte heap block. p stores that address; the block itself has no name until p points at it.', boxes: [{ id: 'p', name: 'p', address: 0x2008, kind: 'ptr', value: hex(0x2000), pointsTo: 'h' }, { id: 'h', name: 'heap block', address: 0x2000, kind: 'heap', value: 'uninitialised' }] },
      { line: 1, note: '*p writes 42 into the heap block.', boxes: [{ id: 'p', name: 'p', address: 0x2008, kind: 'ptr', value: hex(0x2000), pointsTo: 'h' }, { id: 'h', name: 'heap block', address: 0x2000, kind: 'heap', value: '42' }] },
      { line: 2, note: 'free(p) releases the block. It does not change p: p still holds 0x2000, now a dangling pointer.', boxes: [{ id: 'p', name: 'p', address: 0x2008, kind: 'ptr', value: hex(0x2000), pointsTo: 'h' }, { id: 'h', name: 'heap block', address: 0x2000, kind: 'heap', value: 'freed', freed: true }] },
      { line: 3, note: 'Use after free: *p writes to memory the allocator owns. Undefined behaviour: it may corrupt the allocator, another object, or crash. A double free (free(p) twice) is the same family.', boxes: [{ id: 'p', name: 'p', address: 0x2008, kind: 'ptr', value: hex(0x2000), pointsTo: 'h' }, { id: 'h', name: 'heap block', address: 0x2000, kind: 'heap', value: 'freed', freed: true }], error: true },
      { line: 4, note: 'Setting p to NULL makes the dangling state explicit: a later free(NULL) is harmless and a dereference is at least an obvious crash.', boxes: [{ id: 'p', name: 'p', address: 0x2008, kind: 'ptr', value: 'NULL', pointsTo: null }, { id: 'h', name: 'heap block', address: 0x2000, kind: 'heap', value: 'freed', freed: true }] },
    ],
  },
];

/* ================================================================ widget */

export function CMemoryLab({ spec }: { spec: WidgetSpec }) {
  const initial = PRESETS.find((preset) => preset.id === spec.preset) ?? PRESETS[0];
  const [id, setId] = useState(initial.id);
  const [step, setStep] = useState(0);
  const preset = PRESETS.find((item) => item.id === id) ?? PRESETS[0];
  const current = preset.steps[Math.min(step, preset.steps.length - 1)];
  const targets = new Set(current.boxes.map((box) => box.pointsTo).filter(Boolean) as string[]);

  return (
    <WidgetShell
      tag="C memory"
      title="Watch memory change as C runs"
      subtitle="Step through a snippet. Boxes are objects with addresses; a pointer stores an address and points at another box; arrays are consecutive cells."
      onReset={() => { setId(initial.id); setStep(0); }}
    >
      <div className="lw-chip-row">
        {PRESETS.map((item) => (
          <button key={item.id} type="button" className={cx('lw-chip', item.id === id && 'active')} onClick={() => { setId(item.id); setStep(0); }}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lw-c-code" aria-label="Current C snippet">
        {preset.lines.map((line, i) => (
          <div key={i} className={cx('lw-c-line', i === current.line && 'active')}>
            <span className="lw-c-num">{i + 1}</span>
            <code>{line}</code>
          </div>
        ))}
      </div>
      <div className="lw-c-memory" aria-label="Memory diagram">
        {current.boxes.map((box) => (
          <div key={box.id} className={cx('lw-c-box', box.kind, box.freed && 'freed', targets.has(box.id) && 'targeted')}>
            <header>
              <b>{box.name}</b>
              <small>{hex(box.address)}</small>
            </header>
            {box.kind === 'array' ? (
              <div className="lw-c-cells">
                {box.cells?.map((cell, i) => (
                  <span key={i} className={cx('lw-c-cell', targets.has(`a[${i}]`) && 'targeted')}>
                    <small>[{i}]</small>{cell}
                  </span>
                ))}
              </div>
            ) : (
              <div className="lw-c-value">
                {box.kind === 'ptr' ? <span className="lw-c-ptr">{box.value}{box.pointsTo ? ` → ${box.pointsTo}` : ''}</span> : box.value}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="lw-action-row">
        <button type="button" className="lw-btn" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0}><ChevronLeft size={12} /> back</button>
        <button type="button" className="lw-btn lw-btn-primary" onClick={() => setStep((value) => Math.min(preset.steps.length - 1, value + 1))} disabled={step >= preset.steps.length - 1}>step <ChevronRight size={12} /></button>
        <button type="button" className="lw-btn lw-btn-ghost" onClick={() => setStep(0)}><RotateCcw size={12} /> start</button>
        <span className="lw-mono-hint">step {step + 1} / {preset.steps.length}</span>
      </div>
      <StatusLine tone={current.error ? 'bad' : 'info'}>{current.note}</StatusLine>
      <p className="lw-note">Pointers are ordinary objects: they live at their own address and hold another object's address. Arrays are contiguous cells, and pointer arithmetic moves in units of the element size, not bytes.</p>
    </WidgetShell>
  );
}

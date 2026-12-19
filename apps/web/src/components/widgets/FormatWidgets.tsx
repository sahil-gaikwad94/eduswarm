import { Fragment, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ helpers */

type Format = 'R' | 'I' | 'J';
type FieldKey = 'opcode' | 'rs' | 'rt' | 'rd' | 'shamt' | 'funct' | 'imm' | 'target';
type Values = Record<FieldKey, number>;

type FieldDef = {
  key: FieldKey;
  label: string;
  width: number;
  hi: number;
  lo: number;
  role: string;
};

/** Lay fields out from bit 31 down, so [hi:lo] is always derived from the widths. */
function stack(seeds: Array<Omit<FieldDef, 'hi' | 'lo'>>): FieldDef[] {
  let hi = 31;
  return seeds.map((seed) => {
    const lo = hi - seed.width + 1;
    const field: FieldDef = { ...seed, hi, lo };
    hi = lo - 1;
    return field;
  });
}

const LAYOUTS: Record<Format, { name: string; short: string; fields: FieldDef[] }> = {
  R: {
    name: 'R-type · register',
    short: 'register–register',
    fields: stack([
      { key: 'opcode', label: 'opcode', width: 6, role: 'Operation class. Opcode 0 selects the arithmetic and shift instructions that funct then narrows down.' },
      { key: 'rs', label: 'rs', width: 5, role: 'First source register. Five bits address the 32-entry register file.' },
      { key: 'rt', label: 'rt', width: 5, role: 'Second source register, or the value shifted by shift instructions.' },
      { key: 'rd', label: 'rd', width: 5, role: 'Destination register that receives the result.' },
      { key: 'shamt', label: 'shamt', width: 5, role: 'Shift amount, 0 to 31. Ignored when the instruction does not shift.' },
      { key: 'funct', label: 'funct', width: 6, role: 'Function selector: 64 variants inside opcode 0.' },
    ]),
  },
  I: {
    name: 'I-type · immediate',
    short: 'immediate',
    fields: stack([
      { key: 'opcode', label: 'opcode', width: 6, role: 'Selects the operation: ALU immediate, load/store, branch, or LUI.' },
      { key: 'rs', label: 'rs', width: 5, role: 'Base register for loads/stores, first source for ALU, first compared register for branches.' },
      { key: 'rt', label: 'rt', width: 5, role: 'Destination (loads, ALU) or second source (branches, stores).' },
      { key: 'imm', label: 'immediate', width: 16, role: 'Constant, memory offset, or branch displacement. Signed or unsigned depending on the opcode, and sign-extended when it feeds a 32-bit adder.' },
    ]),
  },
  J: {
    name: 'J-type · jump',
    short: 'jump',
    fields: stack([
      { key: 'opcode', label: 'opcode', width: 6, role: 'Jump class: 2 is J, 3 is JAL.' },
      { key: 'target', label: 'target', width: 26, role: 'Low 26 bits of the jump address divided by 4. The upper 4 bits come from PC + 4.' },
    ]),
  },
};

const FORMAT_ORDER: Format[] = ['R', 'I', 'J'];

const ZERO: Values = { opcode: 0, rs: 0, rt: 0, rd: 0, shamt: 0, funct: 0, imm: 0, target: 0 };

const DEFAULTS: Record<Format, Values> = {
  R: { ...ZERO, rs: 2, rt: 1, rd: 3, funct: 0x20 },
  I: { ...ZERO, opcode: 0x08, rs: 2, rt: 3, imm: 0xfffb },
  J: { ...ZERO, opcode: 0x02, target: 0x100004 },
};

const EXAMPLES: Record<Format, Array<{ label: string; values: Partial<Values> }>> = {
  R: [
    { label: 'ADD R3, R2, R1', values: { opcode: 0, rs: 2, rt: 1, rd: 3, shamt: 0, funct: 0x20 } },
    { label: 'SUB R5, R3, R4', values: { opcode: 0, rs: 3, rt: 4, rd: 5, shamt: 0, funct: 0x22 } },
    { label: 'SLL R6, R1, 4', values: { opcode: 0, rs: 0, rt: 1, rd: 6, shamt: 4, funct: 0x00 } },
  ],
  I: [
    { label: 'ADDI R3, R2, −5', values: { opcode: 0x08, rs: 2, rt: 3, imm: 0xfffb } },
    { label: 'LW R4, 8(R2)', values: { opcode: 0x23, rs: 2, rt: 4, imm: 8 } },
    { label: 'ANDI R5, R1, 0xF00F', values: { opcode: 0x0c, rs: 1, rt: 5, imm: 0xf00f } },
  ],
  J: [
    { label: 'J 0x00400010', values: { opcode: 0x02, target: 0x100004 } },
    { label: 'JAL 0x00400120', values: { opcode: 0x03, target: 0x100048 } },
  ],
};

const hex = (value: number, digits: number) => value.toString(16).toUpperCase().padStart(digits, '0');
const hex32 = (value: number) => `0x${(value >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
const signed16 = (value: number) => (value >= 0x8000 ? value - 0x10000 : value);
const groupedBinary = (value: number, width: number) =>
  value.toString(2).padStart(width, '0').replace(/(.{4})(?=.)/g, '$1 ');

const R_FUNCTS: Record<number, { name: string; form: 'three' | 'shift' | 'jr' | 'syscall' }> = {
  0x00: { name: 'SLL', form: 'shift' },
  0x02: { name: 'SRL', form: 'shift' },
  0x08: { name: 'JR', form: 'jr' },
  0x0c: { name: 'SYSCALL', form: 'syscall' },
  0x20: { name: 'ADD', form: 'three' },
  0x21: { name: 'ADDU', form: 'three' },
  0x22: { name: 'SUB', form: 'three' },
  0x24: { name: 'AND', form: 'three' },
  0x25: { name: 'OR', form: 'three' },
  0x26: { name: 'XOR', form: 'three' },
  0x27: { name: 'NOR', form: 'three' },
  0x2a: { name: 'SLT', form: 'three' },
};

const I_OPS: Record<number, { name: string; form: 'alu' | 'load' | 'store' | 'branch' | 'lui' }> = {
  0x04: { name: 'BEQ', form: 'branch' },
  0x05: { name: 'BNE', form: 'branch' },
  0x08: { name: 'ADDI', form: 'alu' },
  0x09: { name: 'ADDIU', form: 'alu' },
  0x0a: { name: 'SLTI', form: 'alu' },
  0x0c: { name: 'ANDI', form: 'alu' },
  0x0d: { name: 'ORI', form: 'alu' },
  0x0f: { name: 'LUI', form: 'lui' },
  0x23: { name: 'LW', form: 'load' },
  0x2b: { name: 'SW', form: 'store' },
};

function decode(format: Format, v: Values, wordHex: string): { asm: string; note: string; known: boolean } {
  if (format === 'R') {
    const entry = R_FUNCTS[v.funct];
    if (!entry) {
      return { asm: `.word ${wordHex}`, note: `funct 0x${hex(v.funct, 2)} is outside the teaching subset; the word is still a legal encoding.`, known: false };
    }
    let asm: string;
    let detail: string;
    switch (entry.form) {
      case 'three':
        asm = `${entry.name} R${v.rd}, R${v.rs}, R${v.rt}`;
        detail = 'rd receives the result; rs and rt are read.';
        break;
      case 'shift':
        asm = `${entry.name} R${v.rd}, R${v.rt}, ${v.shamt}`;
        detail = 'rt is shifted by shamt and written to rd; rs is ignored.';
        break;
      case 'jr':
        asm = `JR R${v.rs}`;
        detail = 'the jump goes to the address in rs; rd, rt and shamt are ignored.';
        break;
      case 'syscall':
        asm = 'SYSCALL';
        detail = 'only funct matters; every register field is ignored.';
        break;
    }
    const opcodeNote = v.opcode === 0 ? '' : ` Opcode is 0x${hex(v.opcode, 2)}, not 0, so a real decoder would not classify this as R-type.`;
    return { asm, note: `funct 0x${hex(v.funct, 2)} selects ${entry.name}: ${detail}${opcodeNote}`, known: true };
  }

  if (format === 'I') {
    const entry = I_OPS[v.opcode];
    const immU = v.imm;
    const immS = signed16(immU);
    if (!entry) {
      return { asm: `.word ${wordHex}`, note: `opcode 0x${hex(v.opcode, 2)} is outside the teaching subset; the immediate is then just data.`, known: false };
    }
    let asm: string;
    let detail: string;
    switch (entry.form) {
      case 'alu': {
        const zeroExtend = entry.name === 'ANDI' || entry.name === 'ORI';
        asm = `${entry.name} R${v.rt}, R${v.rs}, ${zeroExtend ? `0x${hex(immU, 4)}` : immS}`;
        detail = zeroExtend
          ? `a logical opcode zero-extends imm: 0x${hex(immU, 4)} → ${hex32(immU)}.`
          : `imm is sign-extended: 0x${hex(immU, 4)} → ${hex32(immS)}.`;
        break;
      }
      case 'load':
      case 'store':
        asm = `${entry.name} R${v.rt}, ${immS}(R${v.rs})`;
        detail = `effective address = R${v.rs} + sign-extended imm (${immS}); rt is the ${entry.form === 'load' ? 'destination' : 'source'} data register.`;
        break;
      case 'branch':
        asm = `${entry.name} R${v.rs}, R${v.rt}, ${immS}`;
        detail = `imm is a word offset: target = PC + 4 + 4 × (${immS}) = PC + 4 ${immS < 0 ? '−' : '+'} ${Math.abs(immS * 4)}.`;
        break;
      case 'lui':
        asm = `LUI R${v.rt}, 0x${hex(immU, 4)}`;
        detail = 'imm becomes bits 31:16 of rt; bits 15:0 are cleared.';
        break;
    }
    return { asm, note: `opcode 0x${hex(v.opcode, 2)} = ${entry.name}: ${detail}`, known: true };
  }

  const address = (v.target << 2) >>> 0;
  if (v.opcode === 0x02 || v.opcode === 0x03) {
    const name = v.opcode === 0x02 ? 'J' : 'JAL';
    return {
      asm: `${name} 0x${hex(address, 8)}`,
      note: `target × 4 gives the low 28 bits of the address; bits 31:28 come from PC + 4.${name === 'JAL' ? ' JAL also writes PC + 8 to R31.' : ''}`,
      known: true,
    };
  }
  return { asm: `.word ${wordHex}`, note: `opcode 0x${hex(v.opcode, 2)} is neither J (2) nor JAL (3); the 26-bit target field is then just data.`, known: false };
}

/* ================================================================= widget */

export function InstructionFormatLab({ spec }: { spec: WidgetSpec }) {
  const requested = typeof spec.format === 'string' ? spec.format.toUpperCase() : '';
  const initialFormat: Format = requested === 'I' || requested === 'J' ? requested : 'R';
  const [format, setFormat] = useState<Format>(initialFormat);
  const [store, setStore] = useState<Record<Format, Values>>(() => ({
    R: { ...DEFAULTS.R },
    I: { ...DEFAULTS.I },
    J: { ...DEFAULTS.J },
  }));
  const [selected, setSelected] = useState<FieldKey>(LAYOUTS[initialFormat].fields[0].key);

  const layout = LAYOUTS[format];
  const values = store[format];

  const word = layout.fields.reduce(
    (acc, field) => (acc | ((values[field.key] & ((1 << field.width) - 1)) << field.lo)) >>> 0,
    0,
  );
  const wordHex = `0x${hex(word, 8)}`;
  const bitAt = (position: number) => (word >>> position) & 1;
  const fieldBits = (field: FieldDef) => Array.from({ length: field.width }, (_, i) => bitAt(field.hi - i));
  const grouped = layout.fields.map((field) => fieldBits(field).join('')).join(' ');
  const decoded = decode(format, values, wordHex);
  const widths = layout.fields.map((field) => field.width).join(' + ');

  const immU = values.imm;
  const immS = signed16(immU);

  const selectedIndex = Math.max(0, layout.fields.findIndex((field) => field.key === selected));
  const selectedField = layout.fields[selectedIndex];

  const setField = (key: FieldKey, raw: number) => {
    const field = layout.fields.find((item) => item.key === key);
    if (!field) return;
    const max = 2 ** field.width - 1;
    const next = Math.min(max, Math.max(0, Math.round(raw)));
    setStore((current) => ({ ...current, [format]: { ...current[format], [key]: next } }));
    setSelected(key);
  };

  const changeFormat = (next: Format) => {
    setFormat(next);
    setSelected(LAYOUTS[next].fields[0].key);
  };

  const loadExample = (example: { values: Partial<Values> }) => {
    setStore((current) => ({ ...current, [format]: { ...current[format], ...example.values } }));
  };

  const reset = () => {
    setFormat(initialFormat);
    setStore({ R: { ...DEFAULTS.R }, I: { ...DEFAULTS.I }, J: { ...DEFAULTS.J } });
    setSelected(LAYOUTS[initialFormat].fields[0].key);
  };

  let statusTone: 'good' | 'info' | 'warm' = decoded.known ? 'good' : 'warm';
  let statusText: string;
  if (!decoded.known) {
    statusText = `No mnemonic in the teaching subset, but the encoding is still legal: ${widths} = 32 bits.`;
  } else if (format === 'I' && immU >= 0x8000 && (values.opcode === 0x0c || values.opcode === 0x0d)) {
    statusTone = 'info';
    statusText = `Bit 15 is set, but this logical opcode zero-extends: 0x${hex(immU, 4)} becomes ${hex32(immU)}, not ${hex32(immS)}.`;
  } else if (format === 'I' && immU >= 0x8000 && values.opcode === 0x0f) {
    statusTone = 'info';
    statusText = `Bit 15 is set, and LUI places these bits in 31:16: the loaded constant is 0x${hex(immU, 4)}0000.`;
  } else if (format === 'I' && immU >= 0x8000) {
    statusTone = 'info';
    statusText = `imm16 = 0x${hex(immU, 4)} has bit 15 set: signed it is ${immS}, and sign extension copies that 1 into the upper 16 bits (${hex32(immS)}).`;
  } else if (format === 'R' && values.opcode !== 0) {
    statusTone = 'warm';
    statusText = `funct decodes as ${decoded.asm.split(' ')[0]}, but opcode 0x${hex(values.opcode, 2)} is non-zero, so a real decoder would not treat this as R-type.`;
  } else {
    statusText = `${decoded.asm} · ${widths} = 32 bits, so every bit has exactly one owner.`;
  }

  return (
    <WidgetShell
      tag="instruction format"
      title="Build a 32-bit instruction, field by field"
      subtitle="Pick a format, click a field, and change its value. The bit strip, the hex word and the decoded assembly line update together."
      onReset={reset}
    >
      <div className="lw-if-top">
        <Seg
          label="Instruction format"
          value={format}
          options={FORMAT_ORDER.map((item) => ({ value: item, label: `${item}-type`, hint: LAYOUTS[item].name }))}
          onChange={changeFormat}
        />
        <div className="lw-if-examples">
          {EXAMPLES[format].map((example) => (
            <button key={example.label} type="button" className="lw-chip lw-if-example" onClick={() => loadExample(example)}>
              {example.label}
            </button>
          ))}
        </div>
      </div>

      <div className="lw-if-strip" role="group" aria-label="32-bit instruction word, grouped by field">
        {layout.fields.map((field, index) => (
          <button
            key={field.key}
            type="button"
            className={cx('lw-if-field', `f${index}`, selected === field.key && 'active')}
            aria-pressed={selected === field.key}
            aria-label={`${field.label}, bits ${field.hi} to ${field.lo}, width ${field.width}, value ${values[field.key]}`}
            onClick={() => setSelected(field.key)}
          >
            <span className="lw-if-field-head">
              <i className={cx('lw-if-dot', `f${index}`)} aria-hidden />
              <b>{field.label}</b>
              <small>[{field.hi}:{field.lo}]</small>
            </span>
            <span className="lw-if-bits" aria-hidden>
              {fieldBits(field).map((value, i) => (
                <i key={i} className={cx('lw-if-bit', value === 1 && 'one')}>{value}</i>
              ))}
            </span>
          </button>
        ))}
      </div>

      <div className="lw-if-detail">
        <div className="lw-if-detail-head">
          <i className={cx('lw-if-dot', `f${selectedIndex}`)} aria-hidden />
          <b>{selectedField.label}</b>
          <span className="lw-pill lw-pill-neutral">bits [{selectedField.hi}:{selectedField.lo}] · {selectedField.width} wide</span>
          <span className="lw-pill lw-pill-neutral">{values[selectedField.key]} = 0x{hex(values[selectedField.key], Math.ceil(selectedField.width / 4))}</span>
        </div>
        <p>{selectedField.role}</p>
      </div>

      <div className="lw-if-ctls">
        {layout.fields.map((field) => {
          const value = values[field.key];
          const max = 2 ** field.width - 1;
          return (
            <div key={field.key} className={cx('lw-if-ctl', selected === field.key && 'active')}>
              <div className="lw-if-ctl-head">
                <span className="lw-mini-label">{field.label}</span>
                <small>[{field.hi}:{field.lo}]</small>
                <b className="lw-if-ctl-hex">0x{hex(value, Math.ceil(field.width / 4))}</b>
              </div>
              <div className="lw-stepper">
                <button
                  type="button"
                  className="lw-mini-btn"
                  onClick={() => setField(field.key, value - 1)}
                  disabled={value <= 0}
                  aria-label={`Decrease ${field.label}`}
                >
                  <Minus size={11} />
                </button>
                <b>{value}</b>
                <button
                  type="button"
                  className="lw-mini-btn"
                  onClick={() => setField(field.key, value + 1)}
                  disabled={value >= max}
                  aria-label={`Increase ${field.label}`}
                >
                  <Plus size={11} />
                </button>
              </div>
              {field.width >= 6 && (
                <input
                  className="lw-range"
                  type="range"
                  min={0}
                  max={max}
                  value={value}
                  aria-label={`${field.label} value`}
                  onChange={(event) => setField(field.key, Number(event.target.value))}
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="lw-if-readout">
        <div className="lw-if-word">
          <span className="lw-mini-label">word</span>
          <b className="lw-if-hex">{wordHex}</b>
          <span className="lw-mono-hint">{layout.name}</span>
        </div>
        <div className="lw-if-bin" aria-hidden>{grouped}</div>
        <div className="lw-if-asm">
          <b>{decoded.asm}</b>
          <span className={cx('lw-if-badge', decoded.known ? 'ok' : 'warn')}>{decoded.known ? 'decoded' : 'raw word'}</span>
        </div>
        <p className="lw-if-decode-note">{decoded.note}</p>
      </div>

      {format === 'I' && (
        <div className="lw-if-sign">
          <span className="lw-mini-label">the same 16 immediate bits, four readings</span>
          <div className="lw-if-sign-grid">
            <div className="lw-if-sign-cell">
              <span>unsigned</span>
              <b>{immU}</b>
              <small>0x{hex(immU, 4)}</small>
            </div>
            <div className="lw-if-sign-cell">
              <span>signed</span>
              <b>{immS}</b>
              <small>two's complement</small>
            </div>
            <div className="lw-if-sign-cell wide">
              <span>sign-extended to 32 bits</span>
              <b>{hex32(immS)}</b>
              <small>upper 16 bits = bit 15</small>
            </div>
            <div className="lw-if-sign-cell">
              <span>zero-extended</span>
              <b>{hex32(immU)}</b>
              <small>upper 16 bits = 0</small>
            </div>
          </div>
          <div className="lw-mono-hint">
            {groupedBinary(immU, 16)}₂ → {groupedBinary(immS >>> 0, 32)}₂
          </div>
        </div>
      )}

      <div className="lw-if-budget">
        <span className="lw-mini-label">bit budget</span>
        <div className="lw-if-budget-bar" aria-hidden>
          {layout.fields.map((field, index) => (
            <i key={field.key} className={`f${index}`} style={{ flexGrow: field.width, flexBasis: 0 }} />
          ))}
        </div>
        <div className="lw-if-budget-chips">
          {layout.fields.map((field, index) => (
            <Fragment key={field.key}>
              {index > 0 && <span className="lw-if-budget-plus" aria-hidden>+</span>}
              <span className="lw-if-budget-chip">
                <i className={cx('lw-if-dot', `f${index}`)} aria-hidden />
                {field.label} <b>{field.width}</b>
              </span>
            </Fragment>
          ))}
          <span className="lw-if-budget-total">= 32 bits</span>
        </div>
      </div>

      <StatusLine tone={statusTone}>{statusText}</StatusLine>
      <p className="lw-note">
        Fixed-width encoding is a budget: widen the immediate and some other field must shrink. Five-bit register fields exist because the register file holds 32 registers; a six-bit opcode leaves 64 base opcodes, and funct adds 64 more inside opcode 0.
      </p>
    </WidgetShell>
  );
}

import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ helpers */

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

function bitString(value: number, width: number): string {
  return (value >>> 0).toString(2).padStart(width, '0').slice(-width);
}

function groupBits(bits: string, size = 4): string {
  const out: string[] = [];
  for (let i = bits.length; i > 0; i -= size) out.unshift(bits.slice(Math.max(0, i - size), i));
  return out.join(' ');
}

function Stepper({ label, value, min, max, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="lw-field lw-num-field">
      <span className="lw-mini-label">{label}</span>
      <div className="lw-stepper">
        <button type="button" className="lw-mini-btn" onClick={() => onChange(clamp(value - 1, min, max))} disabled={value <= min} aria-label={`Decrease ${label}`}><Minus size={11} /></button>
        <b>{value}</b>
        <button type="button" className="lw-mini-btn" onClick={() => onChange(clamp(value + 1, min, max))} disabled={value >= max} aria-label={`Increase ${label}`}><Plus size={11} /></button>
      </div>
    </div>
  );
}

/* ================================================================= 1. bases */

const PLACE_VALUES = [128, 64, 32, 16, 8, 4, 2, 1];

export function BasesLab({ spec }: { spec: WidgetSpec }) {
  const initialValue = typeof spec.value === 'number' && spec.value >= 0 && spec.value <= 255 ? Math.floor(spec.value) : 42;
  const [value, setValue] = useState(initialValue);
  const bits = PLACE_VALUES.map((place) => (value & place) !== 0);
  const toggle = (index: number) => setValue((current) => current ^ PLACE_VALUES[index]);

  return (
    <WidgetShell
      tag="bases"
      title="The same eight lights, four different names"
      subtitle="Click a bit to flip it. Each position is worth a power of 2, and the same bit pattern is read as binary, octal, decimal and hexadecimal."
      onReset={() => setValue(initialValue)}
    >
      <div className="lw-bit-row" role="group" aria-label="Eight bits, most significant first">
        {bits.map((on, index) => (
          <button key={PLACE_VALUES[index]} type="button" className={cx('lw-bit', on && 'on')} aria-pressed={on} onClick={() => toggle(index)} aria-label={`Bit worth ${PLACE_VALUES[index]}, currently ${on ? 1 : 0}`}>
            <small>{PLACE_VALUES[index]}</small>
            <b>{on ? 1 : 0}</b>
          </button>
        ))}
      </div>
      <div className="lw-base-grid">
        <div className="lw-base-cell"><span>binary</span><b>{groupBits(bitString(value, 8))}</b></div>
        <div className="lw-base-cell"><span>octal</span><b>{value.toString(8).padStart(3, '0')}</b></div>
        <div className="lw-base-cell"><span>decimal</span><b>{value}</b></div>
        <div className="lw-base-cell"><span>hexadecimal</span><b>0x{value.toString(16).toUpperCase().padStart(2, '0')}</b></div>
        <div className="lw-base-cell"><span>as an ASCII byte</span><b>{value >= 32 && value <= 126 ? `'${String.fromCharCode(value)}'` : 'not printable'}</b></div>
      </div>
      <div className="lw-action-row">
        <Stepper label="decimal value" value={value} min={0} max={255} onChange={setValue} />
        {[0, 42, 127, 170, 255].map((preset) => (
          <button key={preset} type="button" className={cx('lw-chip', value === preset && 'active')} onClick={() => setValue(preset)}>{preset}</button>
        ))}
      </div>
      <StatusLine tone="info">
        {value} = {bits.map((on, index) => on ? PLACE_VALUES[index] : null).filter(Boolean).join(' + ') || '0'}.
        Grouping bits by four gives one hex digit each: {groupBits(bitString(value, 8), 4)} ↔ 0x{value.toString(16).toUpperCase().padStart(2, '0')}.
      </StatusLine>
      <p className="lw-note">Place values are powers of the base: 2⁷, 2⁶, …, 2⁰ for binary; 8², 8¹, 8⁰ for octal; 16¹, 16⁰ for hex. Octal groups bits by 3, hex by 4.</p>
    </WidgetShell>
  );
}

/* ================================================================== 2. twos */

type Width = 4 | 8 | 16;

function signedRange(width: Width): { min: number; max: number; unsignedMax: number } {
  return { min: -(2 ** (width - 1)), max: 2 ** (width - 1) - 1, unsignedMax: 2 ** width - 1 };
}

function signMagnitude(value: number, width: Width): string | null {
  if (value < -(2 ** (width - 1) - 1)) return null;
  const sign = value < 0 ? '1' : '0';
  const magnitude = Math.abs(value).toString(2).padStart(width - 1, '0');
  return sign + magnitude;
}

function onesComplement(value: number, width: Width): string | null {
  if (value < -(2 ** (width - 1) - 1)) return null;
  return value < 0 ? bitString(~(-value) & (2 ** width - 1), width) : bitString(value, width);
}

function twosComplement(value: number, width: Width): string {
  return bitString(value & (2 ** width - 1), width);
}

export function TwosLab({ spec }: { spec: WidgetSpec }) {
  const initialWidth: Width = spec.width === 16 ? 16 : spec.width === 4 ? 4 : 8;
  const [width, setWidth] = useState<Width>(initialWidth);
  const [mode, setMode] = useState<'represent' | 'add'>(spec.variant === 'add' ? 'add' : 'represent');
  const range = signedRange(width);
  const [value, setValue] = useState(-37);
  const [a, setA] = useState(90);
  const [b, setB] = useState(70);
  const shownValue = clamp(value, range.min, range.max);
  const shownA = clamp(a, range.min, range.max);
  const shownB = clamp(b, range.min, range.max);
  const mask = 2 ** width - 1;
  const sumBits = (shownA + shownB) & mask;
  const sumSigned = sumBits >= 2 ** (width - 1) ? sumBits - 2 ** width : sumBits;
  const carryOut = shownA + shownB > mask || shownA + shownB < 0 ? 1 : 0;
  // Overflow: the carry into the sign bit differs from the carry out of it.
  const aBits = twosComplement(shownA, width);
  const bBits = twosComplement(shownB, width);
  const signCarryIn = Number(aBits[0]) + Number(bBits[0]) + (Number(aBits.slice(1)) && 0);
  let carry = 0;
  let carryIntoSign = 0;
  for (let i = width - 1; i >= 0; i -= 1) {
    const total = Number(aBits[i]) + Number(bBits[i]) + carry;
    if (i === 1) carryIntoSign = Math.floor(total / 2);
    carry = Math.floor(total / 2);
  }
  const overflow = Number(aBits[0]) === Number(bBits[0]) && Number(aBits[0]) !== Number(bitString(sumBits, width)[0]);
  void signCarryIn;
  void carryOut;
  void carryIntoSign;

  return (
    <WidgetShell
      tag="signed"
      title="Negative numbers, three encodings"
      subtitle="Flip between sign-magnitude, one's complement and two's complement. Then add two signed numbers and see when the result silently wraps."
      onReset={() => { setWidth(initialWidth); setValue(-37); setA(90); setB(70); setMode(spec.variant === 'add' ? 'add' : 'represent'); }}
    >
      <div className="lw-chip-row">
        <Seg label="Width" value={String(width)} options={[{ value: '4', label: '4-bit' }, { value: '8', label: '8-bit' }, { value: '16', label: '16-bit' }]} onChange={(next) => setWidth(Number(next) as Width)} />
        <Seg label="Mode" value={mode} options={[{ value: 'represent', label: 'Represent' }, { value: 'add', label: 'Add' }]} onChange={setMode} />
      </div>
      {mode === 'represent' ? (
        <>
          <div className="lw-action-row">
            <Stepper label={`signed value (${width}-bit)`} value={shownValue} min={range.min} max={range.max} onChange={setValue} />
            <button type="button" className="lw-chip" onClick={() => setValue(range.min)}>min {range.min}</button>
            <button type="button" className="lw-chip" onClick={() => setValue(-1)}>−1</button>
            <button type="button" className="lw-chip" onClick={() => setValue(range.max)}>max {range.max}</button>
          </div>
          <div className="lw-signed-strip" aria-hidden>
            <span>{range.min}</span>
            <div className="lw-strip-track">
              <i className="lw-strip-zero" style={{ left: `${((0 - range.min) / (range.max - range.min)) * 100}%` }} />
              <i className="lw-strip-marker" style={{ left: `${((shownValue - range.min) / (range.max - range.min)) * 100}%` }} />
            </div>
            <span>{range.max}</span>
          </div>
          <div className="lw-matrix-wrap">
            <table className="lw-table">
              <thead><tr><th>encoding</th><th>bits ({width})</th><th>value read</th></tr></thead>
              <tbody>
                <tr><td>sign-magnitude</td><td className="lw-mono-cell">{signMagnitude(shownValue, width) ? groupBits(signMagnitude(shownValue, width)!, 4) : 'not representable'}</td><td className="lw-mono-cell">{shownValue}</td></tr>
                <tr><td>one's complement</td><td className="lw-mono-cell">{onesComplement(shownValue, width) ? groupBits(onesComplement(shownValue, width)!, 4) : 'not representable'}</td><td className="lw-mono-cell">{shownValue}</td></tr>
                <tr><td>two's complement</td><td className="lw-mono-cell">{groupBits(twosComplement(shownValue, width), 4)}</td><td className="lw-mono-cell">{shownValue}</td></tr>
              </tbody>
            </table>
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>signed range</span><b>{range.min} … {range.max}</b></div>
            <div className="lw-stat"><span>unsigned range</span><b>0 … {range.unsignedMax}</b></div>
            <div className="lw-stat"><span>two's complement hex</span><b>0x{((shownValue & mask) >>> 0).toString(16).toUpperCase().padStart(width / 4, '0')}</b></div>
            <div className="lw-stat"><span>as unsigned</span><b>{shownValue & mask}</b></div>
          </div>
          <StatusLine tone="info">
            Negation in two's complement is <b>flip every bit, then add 1</b>: {groupBits(twosComplement(shownValue, width), 4)} ↔ {groupBits(twosComplement(-shownValue, width), 4)}.
            Sign-magnitude and one's complement each have two zeros; two's complement has one, which is why it is the standard.
          </StatusLine>
        </>
      ) : (
        <>
          <div className="lw-action-row">
            <Stepper label="A" value={shownA} min={range.min} max={range.max} onChange={setA} />
            <Stepper label="B" value={shownB} min={range.min} max={range.max} onChange={setB} />
            {[[90, 70], [-90, -70], [100, 20], [-100, -20], [127, 1]].map(([x, y]) => (
              <button key={`${x}+${y}`} type="button" className={cx('lw-chip', shownA === x && shownB === y && 'active')} onClick={() => { setA(x); setB(y); }}>{x} + {y}</button>
            ))}
          </div>
          <div className="lw-matrix-wrap">
            <table className="lw-table lw-add-table">
              <tbody>
                <tr><td>A</td><td className="lw-mono-cell">{groupBits(aBits, 4)}</td><td className="lw-mono-cell">{shownA}</td></tr>
                <tr><td>B</td><td className="lw-mono-cell">{groupBits(bBits, 4)}</td><td className="lw-mono-cell">{shownB}</td></tr>
                <tr><td>sum bits</td><td className="lw-mono-cell">{groupBits(bitString(sumBits, width), 4)}</td><td className="lw-mono-cell">{sumSigned}</td></tr>
                <tr><td>true sum</td><td className="lw-mono-cell">—</td><td className="lw-mono-cell">{shownA + shownB}</td></tr>
              </tbody>
            </table>
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>signed interpretation</span><b>{sumSigned}</b></div>
            <div className="lw-stat"><span>unsigned interpretation</span><b>{sumBits}</b></div>
            <div className="lw-stat"><span>overflow?</span><b>{overflow ? 'Yes' : 'No'}</b></div>
            <div className="lw-stat"><span>carry out</span><b>{shownA + shownB > mask || shownA + shownB < 0 ? 1 : 0}</b></div>
          </div>
          <StatusLine tone={overflow ? 'bad' : 'good'}>
            {overflow
              ? `Overflow: ${shownA} + ${shownB} = ${shownA + shownB} is outside [${range.min}, ${range.max}], so the ${width}-bit signed result ${sumSigned} is wrong. Signed overflow happens exactly when both operands have the same sign and the result's sign differs.`
              : `No signed overflow: ${shownA} + ${shownB} = ${shownA + shownB} fits in [${range.min}, ${range.max}] and the bits read ${sumSigned}. A carry out of the top bit can still occur in unsigned arithmetic; it is not the same as signed overflow.`}
          </StatusLine>
        </>
      )}
      <p className="lw-note">Two's complement works because the width is a modulus: {width} bits count modulo 2^{width} = {2 ** width}, and {range.unsignedMax} + 1 ≡ 0. Subtraction is addition of the negation.</p>
    </WidgetShell>
  );
}

/* ================================================================== 3. ieee */

function encode32(x: number): number {
  const buffer = new ArrayBuffer(4);
  const view = new DataView(buffer);
  view.setFloat32(0, x);
  return view.getUint32(0);
}

function decode32(bits: number): number {
  const buffer = new ArrayBuffer(4);
  const view = new DataView(buffer);
  view.setUint32(0, bits);
  return view.getFloat32(0);
}

const IEEE_PRESETS = [
  { label: '13.25', value: 13.25 },
  { label: '−0.1', value: -0.1 },
  { label: '0.15625', value: 0.15625 },
  { label: '2⁻¹³⁰', value: 2 ** -130 },
  { label: 'largest finite', value: 3.4028234663852886e38 },
  { label: '+∞', value: Infinity },
  { label: 'NaN', value: NaN },
];

export function IeeeLab({ spec }: { spec: WidgetSpec }) {
  const initialValue = typeof spec.value === 'number' ? spec.value : 13.25;
  const [bits, setBits] = useState(() => encode32(initialValue));
  const [text, setText] = useState(String(initialValue));
  const sign = bits >>> 31;
  const exponent = (bits >>> 23) & 0xff;
  const fraction = bits & 0x7fffff;
  const decoded = decode32(bits);
  const classification = exponent === 0xff
    ? fraction === 0 ? (sign ? '−∞' : '+∞') : 'NaN'
    : exponent === 0 ? (fraction === 0 ? (sign ? '−0' : '+0') : 'subnormal') : 'normal';
  const signString = bitString(bits, 32);
  const exponentField = signString.slice(1, 9);
  const fractionField = signString.slice(9);
  const unbiased = exponent - 127;
  const significand = exponent === 0 ? fraction / 2 ** 23 : 1 + fraction / 2 ** 23;
  const ulp = exponent === 0 ? 2 ** -149 : 2 ** (unbiased - 23);
  const value = text.trim() === '' ? NaN : Number(text.trim().replace('−', '-'));
  const relative = Number.isFinite(value) && Number.isFinite(decoded) && value !== 0 ? Math.abs((decoded - value) / value) : 0;

  const applyBits = (next: number) => {
    const clean = next >>> 0;
    setBits(clean);
    setText(String(decode32(clean)));
  };
  const flip = (index: number) => applyBits(bits ^ (1 << (31 - index)));
  const typeValue = (raw: string) => {
    setText(raw);
    const parsed = Number(raw.trim().replace('−', '-'));
    if (raw.trim() !== '' && !Number.isNaN(parsed)) setBits(encode32(parsed));
  };

  return (
    <WidgetShell
      tag="IEEE 754"
      title="Flip one bit, break the number"
      subtitle="Every bit is a button. Click any of the 32 bits of a binary32 value and watch the decoded number jump: sign, exponent and fraction each change it in a different way."
      onReset={() => { setBits(encode32(initialValue)); setText(String(initialValue)); }}
    >
      <div className="lw-field">
        <span className="lw-mini-label">decimal value</span>
        <input className="lw-input" value={text} onChange={(event) => typeValue(event.target.value)} aria-label="Decimal value to encode" spellCheck={false} />
      </div>
      <div className="lw-chip-row">
        {IEEE_PRESETS.map((preset) => (
          <button key={preset.label} type="button" className={cx('lw-chip', bits === encode32(preset.value) && 'active')} onClick={() => applyBits(encode32(preset.value))}>{preset.label}</button>
        ))}
      </div>
      <div className="lw-ieee-bits" role="group" aria-label="binary32 bits, click to flip">
        <button type="button" className={cx('lw-ieee-bit s', sign ? 'on' : '')} onClick={() => flip(0)} aria-label={`Sign bit, currently ${sign}`}><small>31</small>{signString[0]}</button>
        {exponentField.split('').map((bit, i) => (
          <button key={`e${i}`} type="button" className={cx('lw-ieee-bit e', bit === '1' && 'on')} onClick={() => flip(1 + i)} aria-label={`Exponent bit ${30 - i}, currently ${bit}`}><small>{30 - i}</small>{bit}</button>
        ))}
        {fractionField.split('').map((bit, i) => (
          <button key={`f${i}`} type="button" className={cx('lw-ieee-bit f', bit === '1' && 'on')} onClick={() => flip(9 + i)} aria-label={`Fraction bit ${22 - i}, currently ${bit}`}><small>{22 - i}</small>{bit}</button>
        ))}
      </div>
      <div className="lw-ieee-legend">
        <span><i className="lw-swatch lw-swatch-sign" /> sign · 1</span>
        <span><i className="lw-swatch lw-swatch-exp" /> exponent · 8, bias 127</span>
        <span><i className="lw-swatch lw-swatch-frac" /> fraction · 23</span>
      </div>
      <div className="lw-stat-grid">
        <div className="lw-stat"><span>sign</span><b>{sign} ({sign ? 'negative' : 'positive'})</b></div>
        <div className="lw-stat"><span>exponent field</span><b>{exponent} = 0b{exponentField}</b></div>
        <div className="lw-stat"><span>unbiased exponent</span><b>{exponent === 0 ? '−126 (subnormal)' : exponent === 255 ? 'special' : unbiased}</b></div>
        <div className="lw-stat"><span>significand</span><b>{significand.toFixed(9)}</b></div>
        <div className="lw-stat"><span>class</span><b>{classification}</b></div>
        <div className="lw-stat"><span>hex</span><b>0x{(bits >>> 0).toString(16).toUpperCase().padStart(8, '0')}</b></div>
        <div className="lw-stat"><span>decoded value</span><b>{String(decoded)}</b></div>
        <div className="lw-stat"><span>ULP here</span><b>{ulp.toExponential(3)}</b></div>
        <div className="lw-stat"><span>relative rounding error</span><b>{relative.toExponential(2)}</b></div>
      </div>
      <StatusLine tone={classification === 'normal' ? 'info' : 'warm'}>
        {classification === 'normal'
          ? `value = (−1)^${sign} × ${significand.toFixed(9)} × 2^${unbiased}. The hidden leading 1 is not stored: 24 bits of precision from 23 stored bits.`
          : classification === 'subnormal'
            ? 'Exponent field 0 with a nonzero fraction: the leading bit is 0, so precision degrades as the value approaches the smallest subnormal 2⁻¹⁴⁹ ≈ 1.4 × 10⁻⁴⁵.'
            : exponent === 0xff
              ? 'Exponent field 255 is reserved for infinities and NaN (fraction 0 for infinity, nonzero for NaN). Arithmetic overflow produces ±∞.'
              : 'Zero has exponent and fraction both 0; the sign bit still distinguishes +0 and −0.'}
      </StatusLine>
      <p className="lw-note">Try flipping only the sign bit (value negates), then only the last fraction bit (value changes by one ULP), then a high exponent bit (value explodes). binary64 uses 1 sign, 11 exponent bits with bias 1023 and 52 fraction bits.</p>
    </WidgetShell>
  );
}

import { useState } from 'react';
import { cx } from '../../lib/format';
import type { WidgetSpec } from './types';
import { Seg, StatusLine, WidgetShell } from './shared';

/* ================================================================ model */

type Base = 'int' | 'char';

type Step =
  | { op: 'pointer'; isConst?: boolean }
  | { op: 'array'; length: number }
  | { op: 'function'; params: string[] };

type Decl = {
  base: Base;
  baseConst?: boolean;
  name: string;
  steps: Step[];
};

/** A highlight target: a step by position (0 = nearest the identifier), the name, or the base type. */
type Level = number | 'name' | 'base';

type Token = { text: string; level: Level; kind: 'op' | 'punct' | 'name' | 'base' };

type Preset = { id: string; label: string; decl: Decl; note: string };

const PRESETS: Preset[] = [
  {
    id: 'ptr-array',
    label: 'int *a[3]',
    decl: { base: 'int', name: 'a', steps: [{ op: 'array', length: 3 }, { op: 'pointer' }] },
    note: 'Three pointers: sizeof(a) is 24 bytes on LP64. a[0] is an int *, and in most expressions a decays to int **.',
  },
  {
    id: 'array-ptr',
    label: 'int (*a)[3]',
    decl: { base: 'int', name: 'a', steps: [{ op: 'pointer' }, { op: 'array', length: 3 }] },
    note: 'One pointer: sizeof(a) is 8 bytes, but *a is a whole 12-byte array. a + 1 skips 12 bytes, and (*a)[i] is an int.',
  },
  {
    id: 'fn-ptr',
    label: 'int (*f)(int)',
    decl: { base: 'int', name: 'f', steps: [{ op: 'pointer' }, { op: 'function', params: ['int'] }] },
    note: 'A function pointer: f holds a code address. Call it as f(x) or (*f)(x); sizeof(f) is 8 and sizeof(*f) is not defined.',
  },
  {
    id: 'const-ptr',
    label: 'char * const p',
    decl: { base: 'char', name: 'p', steps: [{ op: 'pointer', isConst: true }] },
    note: "const binds to the pointer, not the char: p = q is rejected, *p = 'x' is allowed.",
  },
  {
    id: 'ptr-const',
    label: 'const char *p',
    decl: { base: 'char', baseConst: true, name: 'p', steps: [{ op: 'pointer' }] },
    note: "const binds to the char, not the pointer: *p = 'x' is rejected, p = q is allowed. The mirror image of char * const p.",
  },
  {
    id: 'fn-ret-ptr',
    label: 'int *f(int)',
    decl: { base: 'int', name: 'f', steps: [{ op: 'function', params: ['int'] }, { op: 'pointer' }] },
    note: 'A function returning a pointer: f is not an object, so sizeof(f) is invalid; the returned int * is 8 bytes.',
  },
  {
    id: 'fn-ptr-ret-ptr-array',
    label: 'int (*(*g)(int))[3]',
    decl: {
      base: 'int',
      name: 'g',
      steps: [
        { op: 'pointer' },
        { op: 'function', params: ['int'] },
        { op: 'pointer' },
        { op: 'array', length: 3 },
      ],
    },
    note: 'g is a function pointer whose return value points at int[3]: g(7) yields the pointer and (*g(7))[i] is an int.',
  },
];

/* ------------------------------------------------------------- rendering */

/**
 * Print a declarator from its inside-out chain and tag every token with the
 * level it belongs to, so the text and the tree stay in sync.
 */
function renderDecl(decl: Decl): Token[] {
  let tokens: Token[] = [{ text: decl.name, level: 'name', kind: 'name' }];
  let startsWithPointer = false;
  decl.steps.forEach((step, level) => {
    if (step.op === 'pointer') {
      const prefix: Token[] = [{ text: '*', level, kind: 'op' }];
      if (step.isConst) prefix.push({ text: 'const', level, kind: 'op' });
      tokens = [...prefix, ...tokens];
      startsWithPointer = true;
      return;
    }
    if (startsWithPointer) {
      tokens = [
        { text: '(', level, kind: 'punct' },
        ...tokens,
        { text: ')', level, kind: 'punct' },
      ];
      startsWithPointer = false;
    }
    tokens.push(step.op === 'array'
      ? { text: `[${step.length}]`, level, kind: 'op' }
      : { text: `(${step.params.join(', ')})`, level, kind: 'op' });
  });
  const base: Token[] = [];
  if (decl.baseConst) base.push({ text: 'const', level: 'base', kind: 'base' });
  base.push({ text: decl.base, level: 'base', kind: 'base' });
  return [...base, ...tokens];
}

/** English for each level, in reading order (identifier outward). */
function describeSteps(steps: Step[]): string[] {
  let pluralPointers = false;
  return steps.map((step, index) => {
    const prev = steps[index - 1];
    if (step.op === 'array') {
      pluralPointers = false;
      return `an array of ${step.length}`;
    }
    if (step.op === 'function') {
      pluralPointers = false;
      return `a function taking ${step.params.join(', ')} and returning`;
    }
    const plural = prev?.op === 'array' || (prev?.op === 'pointer' && pluralPointers);
    pluralPointers = plural;
    const head = step.isConst
      ? plural ? 'const pointers' : 'a const pointer'
      : plural ? 'pointers' : 'a pointer';
    return `${head} to`;
  });
}

function stepGlyph(step: Step): string {
  if (step.op === 'array') return `[${step.length}]`;
  if (step.op === 'function') return `(${step.params.join(', ')})`;
  return step.isConst ? '* const' : '*';
}

function stepSummary(step: Step): string {
  if (step.op === 'array') return `an array of ${step.length} element${step.length === 1 ? '' : 's'}`;
  if (step.op === 'function') return `a function taking ${step.params.join(', ')}`;
  return step.isConst ? 'a const pointer' : 'a pointer';
}

/* ----------------------------------------------------------------- sizes */

type Size = number | 'function';

/** Fold the chain from the base outward on LP64: int 4, char 1, pointer 8. */
function sizeOf(base: Base, steps: Step[]): { size: Size; trace: string } {
  let size: Size = base === 'int' ? 4 : 1;
  const trace: string[] = [`${base} ${size}`];
  for (const step of [...steps].reverse()) {
    if (step.op === 'pointer') size = 8;
    else if (step.op === 'array') size = size === 'function' ? 'function' : size * step.length;
    else size = 'function';
    trace.push(step.op === 'array' ? `[${step.length}] ${size}` : step.op === 'pointer' ? `* ${size}` : '() fn');
  }
  return { size, trace: trace.join(' · ') };
}

function sizeLabel(size: Size): string {
  return size === 'function' ? 'not defined (function)' : `${size} B`;
}

function customNote(decl: Decl): string {
  const outer = decl.steps[decl.steps.length - 1];
  if (!outer) return 'No operators: the declaration is the base type itself, so sizeof is exactly the base size.';
  if (outer.op === 'array') return 'The outermost operator is an array: the object is inline storage, so sizeof counts every element and the array does not decay inside sizeof or &.';
  if (outer.op === 'pointer') return 'The outermost operator is a pointer: the object is one 8-byte address on LP64 whatever it points to, and pointer arithmetic scales by the pointee size.';
  return 'The outermost operator is a function: a function type has no size and cannot be assigned; only a pointer to it is an object.';
}

/* ================================================================== widget */

export function DeclaratorLab({ spec }: { spec: WidgetSpec }) {
  const initial = PRESETS.find((preset) => preset.id === spec.preset) ?? PRESETS[0];
  const [source, setSource] = useState(initial.id);
  const [decl, setDecl] = useState<Decl>(initial.decl);
  const [active, setActive] = useState<Level | null>(0);

  const tokens = renderDecl(decl);
  const phrases = describeSteps(decl.steps);
  const reading = [decl.name, 'is', ...phrases, `${decl.baseConst ? 'const ' : ''}${decl.base}`].join(' ');
  const outer = sizeOf(decl.base, decl.steps);
  const inner = sizeOf(decl.base, decl.steps.slice(1));
  const note = source === 'custom' ? customNote(decl) : PRESETS.find((preset) => preset.id === source)?.note ?? '';

  const choose = (preset: Preset) => {
    setSource(preset.id);
    setDecl(preset.decl);
    setActive(0);
  };
  const mutate = (next: Decl, focus: Level | null) => {
    setSource('custom');
    setDecl(next);
    setActive(focus);
  };
  const addStep = (step: Step) => mutate({ ...decl, steps: [...decl.steps, step] }, decl.steps.length);
  const undo = () => {
    if (!decl.steps.length) return;
    const steps = decl.steps.slice(0, -1);
    mutate({ ...decl, steps }, steps.length ? steps.length - 1 : 'base');
  };
  const toggle = (level: Level) => setActive((current) => (current === level ? null : level));

  const status = (() => {
    if (active === null) return 'Start at the identifier and read outward: [] and () bind tighter than *, so apply the nearest operator first; parentheses override that order.';
    if (active === 'name') return `Start at ${decl.name}: the identifier is the innermost name, and every operator is read outward from it.`;
    if (active === 'base') return `${decl.baseConst ? 'const ' : ''}${decl.base} is the base object type: ${decl.base === 'int' ? '4 bytes' : '1 byte'} on LP64.`;
    const step = decl.steps[active];
    if (!step) return 'Select a level of the declaration.';
    return `Level ${active + 1} of ${decl.steps.length}: ${stepSummary(step)}. ${active === 0 ? 'This operator is closest to the identifier, so it is applied first.' : 'Read it after the levels inside it.'}`;
  })();

  return (
    <WidgetShell
      tag="declarators"
      title="Read C declarations inside-out"
      subtitle="Click a token or a level. The chain starts at the identifier and moves outward, and sizeof is folded from the base type back out on LP64."
      onReset={() => choose(initial)}
    >
      <div className="lw-chip-row lw-decl-presets">
        {PRESETS.map((preset) => (
          <button key={preset.id} type="button" className={cx('lw-chip', source === preset.id && 'active')} onClick={() => choose(preset)}>
            {preset.label}
          </button>
        ))}
      </div>
      <div className="lw-decl-code" role="group" aria-label={`Tokens of ${decl.name}'s declaration, click to inspect`}>
        {tokens.map((token, index) => {
          const isActive = active === token.level;
          const className = cx('lw-decl-tok', token.kind, isActive && 'active');
          if (token.kind === 'punct') {
            return <span key={index} className={className}>{token.text}</span>;
          }
          return (
            <button key={index} type="button" className={className} aria-pressed={isActive} onClick={() => toggle(token.level)}>
              {token.text}
            </button>
          );
        })}
      </div>
      <div className="lw-decl-grid">
        <div className="lw-decl-tree">
          <span className="lw-mini-label">inside → out</span>
          <button type="button" className={cx('lw-decl-level', active === 'name' && 'active')} aria-pressed={active === 'name'} onClick={() => toggle('name')}>
            <span className="lw-decl-ord">id</span>
            <b>{decl.name}</b>
            <span>identifier</span>
          </button>
          {decl.steps.map((step, index) => (
            <button key={index} type="button" className={cx('lw-decl-level', active === index && 'active')} aria-pressed={active === index} onClick={() => toggle(index)}>
              <span className="lw-decl-ord">{index + 1}</span>
              <b>{stepGlyph(step)}</b>
              <span>{phrases[index]}</span>
            </button>
          ))}
          <button type="button" className={cx('lw-decl-level base', active === 'base' && 'active')} aria-pressed={active === 'base'} onClick={() => toggle('base')}>
            <span className="lw-decl-ord">T</span>
            <b>{decl.base}</b>
            <span>base type{decl.baseConst ? ' · const' : ''}</span>
          </button>
        </div>
        <div className="lw-decl-side">
          <div className="lw-decl-reading">
            <span className="lw-mini-label">plain English</span>
            <b>{reading}</b>
          </div>
          <div className="lw-stat-grid">
            <div className="lw-stat"><span>sizeof({decl.name})</span><b>{sizeLabel(outer.size)}</b></div>
            <div className="lw-stat"><span>sizeof(*{decl.name})</span><b>{sizeLabel(inner.size)}</b></div>
            <div className="lw-stat"><span>operators</span><b>{decl.steps.length}</b></div>
          </div>
          <div className="lw-decl-trace">LP64 fold: {outer.trace}</div>
          <p className="lw-decl-why">{note}</p>
        </div>
      </div>
      <div className="lw-chip-row lw-decl-build">
        <span className="lw-mini-label">build</span>
        <Seg label="Base type" value={decl.base} options={[{ value: 'int', label: 'int' }, { value: 'char', label: 'char' }]} onChange={(base) => mutate({ ...decl, base }, active)} />
        <button type="button" className="lw-chip" onClick={() => addStep({ op: 'pointer' })}>* pointer</button>
        <button type="button" className="lw-chip" onClick={() => addStep({ op: 'array', length: 3 })}>[3] array</button>
        <button type="button" className="lw-chip" onClick={() => addStep({ op: 'function', params: ['int'] })}>(int) function</button>
        <button type="button" className="lw-chip lw-chip-ghost" onClick={undo} disabled={!decl.steps.length}>undo</button>
      </div>
      <StatusLine tone={outer.size === 'function' ? 'warm' : 'info'}>{status}</StatusLine>
      <p className="lw-note">LP64 assumptions: int 4 bytes, char 1 byte, every pointer 8 bytes. sizeof follows the outermost operator: an array multiplies its element size by its length, a pointer is 8 bytes regardless of the pointee, and a function type has no size.</p>
    </WidgetShell>
  );
}

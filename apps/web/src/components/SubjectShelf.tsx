/**
 * The shelf — every subject is a book you can pull off it.
 *
 * A cover is an edition, not a thumbnail: subject-aware geometric art printed
 * in two spot inks (ink + one stock accent), a misregistered overprint layer,
 * halftone grain, a paper band carrying the title, a spine and a page block.
 * The composition is type-led and reads at 60px (2026 jacket direction:
 * geometry as the anchor, type as the structure, made for two sizes).
 *
 * Stable identity: the module name picks the stock, the art family and the
 * seed, so a subject keeps the same face on the shelf, the opened book, the
 * chapter spine and the landing fan.
 */
import { useId } from 'react';
import type React from 'react';
import type { Topic } from '../app/types';
import { cx, formatMinutes } from '../lib/format';
import { SubjectIcon } from './SubjectIcon';

export type ShelfSubject = {
  module: string;
  topics: Topic[];
  done: number;
  total: number;
  score: number;
  minutes: number;
};

/** Group places by subject, in the order the syllabus introduces them. */
export function buildSubjects(
  topics: Topic[],
  completed: Set<string>,
  mastery: Map<string, { score: number }>,
): ShelfSubject[] {
  const order: string[] = [];
  const groups = new Map<string, Topic[]>();
  for (const topic of topics) {
    if (!groups.has(topic.module)) {
      groups.set(topic.module, []);
      order.push(topic.module);
    }
    groups.get(topic.module)!.push(topic);
  }
  return order.map((module) => {
    const list = groups.get(module)!;
    const done = list.filter((topic) => completed.has(topic.id)).length;
    const score = Math.round(list.reduce((sum, topic) => sum + (mastery.get(topic.id)?.score ?? 0), 0) / Math.max(1, list.length));
    const minutes = list.reduce((sum, topic) => sum + (topic.minutes || 0), 0);
    return { module, topics: list, done, total: list.length, score, minutes };
  });
}

/** Stable cover identity per subject: same name, same cover, on every screen.
 *  FNV-1a spreads similar names apart; stock and seed come from different
 *  bits, so two subjects on the same stock still differ. */
function hashOf(module: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < module.length; i += 1) {
    hash ^= module.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function editionFor(module: string): number {
  return hashOf(module) % 8;
}

export function motifFor(module: string): number {
  return hashOf(`motif:${module}`) % 6;
}

/** Twelve art families, mapped by what the subject is about. A reader should
 *  be able to guess "networks" or "databases" from the jacket alone. */
export function artFor(module: string): number {
  const m = module.toLowerCase();
  if (/(compiler|parsing|lexer|grammar)/.test(m)) return 7;
  if (/(digital logic|logic gate|boolean|digital circuit)/.test(m)) return 10;
  if (/(network|tcp|internet|socket|distributed|protocol)/.test(m)) return 1;
  if (/(dbms|database|sql|storage|index)/.test(m)) return 2;
  if (/(theory|automata|computation|turing|complexity)/.test(m)) return 3;
  if (/(data structure|algorithm|dsa|array|linked|tree|graph|sort|search)/.test(m)) return 4;
  if (/(machine learning|deep learning|neural|artificial intelligence|\bai\b|\bml\b|transformer)/.test(m)) return 5;
  if (/(discrete|set theory|lattice|combinator|mathematical logic)/.test(m)) return 6;
  if (/(operating|process|thread|memory|scheduling|deadlock|file system)/.test(m)) return 0;
  if (/(calculus|signal|wave|physics|probability|statistic|linear algebra)/.test(m)) return 8;
  if (/(chemistry|biology|botany|organic|molecule)/.test(m)) return 9;
  if (/(computer organization|architecture|digital|circuit|hardware|electronic|microprocessor)/.test(m)) return 10;
  return hashOf(`art:${module}`) % 12;
}

const volOf = (index: number) => String(index + 1).padStart(2, '0');
const bit = (seed: number, index: number) => ((seed >>> index) & 1) === 1;
const mod = (seed: number, n: number) => ((seed % n) + n) % n;

/* --------------------------------------------------------------- artwork */

type ArtProps = { seed: number; initial: string; arrow: string; accentArrow: string };

/** Printer's marks live outside the rotating plate: crop marks, an edition
 *  slug and a plate number. They are what make the cover read as a print. */
function Marks({ seed }: { seed: number }) {
  return (
    <g className="cover-marks" aria-hidden>
      <path className="reg" d="M24 30h9M28.5 25.5v9" />
      <path className="reg" d="M267 30h9M271.5 25.5v9" />
      <path className="reg" d="M24 214h9M28.5 209.5v9" />
      <path className="reg" d="M267 214h9M271.5 209.5v9" />
      <text className="mark" x="24" y="234" fontSize="7">EDU/SWARM · ED. {volOf(seed % 12)}</text>
      <text className="mark" x="276" y="234" textAnchor="end" fontSize="7">PLATE {String((seed % 90) + 10)}</text>
    </g>
  );
}

/**
 * One family of jacket art, drawn on a 300 × 400 field.
 *
 * Composition rules: one large silhouette, one construction (orbit, grid,
 * route, wave) and one or two small annotations. The seed shifts positions,
 * fills and counts so two books on the same plate are still different
 * editions — while the family stays recognisable at a glance.
 */
function ArtLayer({ variant, seed, initial, arrow, accentArrow }: ArtProps & { variant: number }) {
  switch (variant) {
    case 1: { // SIGNAL — a packet leaving the host, crossing to a receiver
      const r = 30 + mod(seed, 10);
      return (
        <>
          <circle className="accent" cx="246" cy={64 + mod(seed, 12)} r={r} />
          <circle className="line" cx="246" cy="70" r={r + 20} opacity="0.4" strokeDasharray="2 6" />
          <circle className="ink" cx="58" cy="190" r="12" />
          <circle className="line" cx="58" cy="190" r="27" opacity="0.8" />
          <circle className="line" cx="58" cy="190" r="44" opacity="0.45" strokeDasharray="3 6" />
          {[70, 96, 122].map((radius, i) => (
            <path key={radius} className={i === 1 ? 'accent-line' : 'line'} d={`M ${58 + radius} 190 A ${radius} ${radius} 0 0 1 58 ${190 - radius}`} opacity={0.75 - i * 0.18} strokeWidth={i === 1 ? 2.6 : 1.8} />
          ))}
          <path className="line" d="M72 180c44-26 82-46 124-66" strokeDasharray="3 8" opacity="0.5" />
          {[0, 1, 2].map((i) => (
            <rect key={i} className={i === 1 ? 'accent' : 'ink'} x={98 + i * 46} y={160 - i * 30} width="16" height="9" rx="1.5" transform={`rotate(-28 ${106 + i * 46} ${164 - i * 30})`} />
          ))}
          <line className="line" x1="246" y1={r + 78} x2="246" y2="218" strokeDasharray="2 7" opacity="0.35" />
          <circle className="ink" cx="246" cy="222" r="4" />
          <text className="mark" x="30" y="224" fontSize="8">PING / 24 MS</text>
        </>
      );
    }
    case 2: { // STACK — strata you can read like a table
      const flip = bit(seed, 4);
      return (
        <>
          <rect className="line" x="34" y="32" width="232" height="30" rx="2" />
          <rect className={flip ? 'ink' : 'accent'} x="50" y="72" width="216" height="30" rx="2" />
          <rect className={flip ? 'accent' : 'ink'} x="34" y="112" width="232" height="30" rx="2" />
          <rect className="line" x="50" y="152" width="216" height="30" rx="2" />
          <rect className="line" x="34" y="192" width="232" height="18" rx="2" opacity="0.5" />
          <circle className="paper" cx="200" cy="87" r="5" />
          <circle className="paper" cx="86" cy="127" r="5" />
          <circle className="ink" cx="216" cy="161" r="5" />
          {[32, 72, 112, 152, 192].map((y) => (
            <line key={y} className="line" x1="20" y1={y + 15} x2="28" y2={y + 15} strokeWidth="2" />
          ))}
          <line className="accent-line" x1="266" y1="26" x2="266" y2="214" strokeDasharray="2 6" opacity="0.55" />
          <circle className="accent" cx="266" cy="26" r="4.5" />
          <text className="mark" x="34" y="228" fontSize="8">ROWS / PAGES</text>
          <text className="mark" x="276" y="228" textAnchor="end" fontSize="8">{bit(seed, 2) ? 'B+TREE' : 'HEAP'}</text>
        </>
      );
    }
    case 3: { // AUTOMATA — states and a path through them
      const y = 86 + mod(seed, 14);
      return (
        <>
          <circle className="ink" cx="78" cy={y} r="34" />
          <text className="paper-mark" x="78" y={y + 4} textAnchor="middle" fontSize="15">q0</text>
          <circle className="line" cx="210" cy="82" r="38" />
          <circle className="line" cx="210" cy="82" r="45" opacity="0.55" />
          <text className="mark" x="210" y="87" textAnchor="middle" fontSize="14">q1</text>
          <circle className="accent" cx="150" cy="194" r="27" />
          <text className="paper-mark" x="150" y="198" textAnchor="middle" fontSize="13">q2</text>
          <path className="line" d="M106 68c26-18 54-20 76-8" markerEnd={`url(#${arrow})`} />
          <path className="line" d="M204 122c-4 30-18 46-38 54" markerEnd={`url(#${arrow})`} />
          <path className="accent-line" d="M126 178c-26 8-40 0-48-20" markerEnd={`url(#${accentArrow})`} strokeDasharray="5 6" />
          <path className="line" d="M40 116c-10 26-4 54 14 70" markerEnd={`url(#${arrow})`} opacity="0.65" />
          <circle className="accent" cx="40" cy="116" r="4" />
          <text className="mark" x="30" y="228" fontSize="8">δ(q, σ) → q′</text>
        </>
      );
    }
    case 4: { // ARRAY — cells, one outlier, one pointer
      return (
        <>
          {Array.from({ length: 12 }, (_, i) => {
            const x = 56 + (i % 4) * 50;
            const yy = 40 + Math.floor(i / 4) * 50;
            const state = i === 6 ? 'accent' : bit(seed, i) ? 'ink' : 'line';
            return <rect key={i} className={state} x={x} y={yy} width="42" height="42" rx="2" />;
          })}
          <path className="line" d="M44 40v142M48 40h-8M48 182h-8" strokeWidth="1.4" />
          <line className="line" x1="26" y1="196" x2="274" y2="196" strokeWidth="1.4" opacity="0.35" />
          {[0, 1, 2, 3].map((i) => (
            <text key={i} className="mark" x={77 + i * 50} y="210" textAnchor="middle" fontSize="8">{i}</text>
          ))}
          <circle className="accent" cx="227" cy="91" r="6" />
          <path className="accent-line" d="M227 97v28m0 28 30 18" strokeWidth="2" />
          <text className="mark" x="258" y="176" fontSize="8">a[i]</text>
          <line className="line" x1="30" y1="232" x2="270" y2="30" strokeDasharray="3 8" opacity="0.35" />
          <text className="mark" x="56" y="228" fontSize="8">{bit(seed, 7) ? 'O(1)' : 'O(log n)'}</text>
        </>
      );
    }
    case 5: { // LAYERS — a network finding one answer
      const cols = [64, 118, 176, 236];
      const rows = [4, 5, 5, 3];
      return (
        <>
          {cols.map((x, col) => {
            const count = rows[col];
            return Array.from({ length: count }, (_, i) => {
              const yy = 112 - ((count - 1) * 21) / 2 + i * 21;
              const hot = (col === 1 && i === 2) || (col === 2 && i === 1);
              return <circle key={`${x}-${i}`} className={hot ? 'accent' : col === 0 ? 'ink' : 'line'} cx={x} cy={yy} r={col === 0 ? 5 : 4} />;
            });
          })}
          {cols.slice(0, 3).map((x, col) => {
            const count = rows[col];
            const nextCount = rows[col + 1];
            return Array.from({ length: count }, (_, i) => {
              const y1 = 112 - ((count - 1) * 21) / 2 + i * 21;
              return Array.from({ length: nextCount }, (_, j) => {
                const y2 = 112 - ((nextCount - 1) * 21) / 2 + j * 21;
                const hot = (col === 1 && i === 2 && j === 1) || (col === 2 && i === 1);
                if (!hot && !bit(seed, i * 3 + j + col)) return null;
                return <line key={`e-${col}-${i}-${j}`} className={hot ? 'accent-line' : 'line'} x1={x + 6} y1={y1} x2={cols[col + 1] - 5} y2={y2} opacity={hot ? 0.9 : 0.22} strokeWidth={hot ? 2 : 1} />;
              });
            });
          })}
          <path className="line" d="M258 96v32M262 96h-8M262 128h-8" strokeWidth="1.4" />
          <circle className="accent" cx="272" cy="112" r="6" />
          <text className="mark" x="54" y="210" fontSize="9">σ(Wx + b)</text>
          <text className="mark" x="276" y="210" textAnchor="end" fontSize="8">ŷ</text>
        </>
      );
    }
    case 6: { // LATTICE — a proof you can see
      return (
        <>
          {Array.from({ length: 9 }, (_, i) => (
            <line key={`h${i}`} className="line" x1="16" y1={30 + i * 23} x2="284" y2={30 + i * 23} opacity="0.18" strokeWidth="1" />
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <line key={`v${i}`} className="line" x1={26 + i * 31} y1="18" x2={26 + i * 31} y2="230" opacity="0.18" strokeWidth="1" />
          ))}
          <polygon className="accent" points="150,34 254,198 46,198" fillOpacity="0.15" />
          <polygon className="accent-line" points="150,34 254,198 46,198" strokeWidth="2.4" />
          <line className="line" x1="150" y1="34" x2="150" y2="198" strokeDasharray="3 6" opacity="0.55" />
          <circle className="ink" cx="150" cy="34" r="8" />
          <circle className="ink" cx="46" cy="198" r="8" />
          <circle className="accent" cx="254" cy="198" r="8" />
          <circle className="line" cx="150" cy="198" r="5" />
          <text className="mark" x="168" y="142" fontSize="11">a² + b²</text>
          <text className="mark" x="28" y="224" fontSize="8">∀x ∈ S</text>
          <text className="mark" x="272" y="224" textAnchor="end" fontSize="8">Q.E.D.</text>
        </>
      );
    }
    case 7: { // PIPELINE — three stages, one direction
      return (
        <>
          <path className="line" d="M28 58h62l30 32-30 32H28l30-32z" />
          <path className="accent" d="M92 58h62l30 32-30 32H92l30-32z" />
          <path className="ink" d="M156 58h62l30 32-30 32h-62l30-32z" />
          <circle className="paper" cx="54" cy="90" r="4" />
          <circle className="paper" cx="118" cy="90" r="4" />
          <circle className="accent" cx="182" cy="90" r="4" />
          {[34, 96, 158, 220].map((x) => (
            <line key={x} className="line" x1={x} y1="142" x2={x} y2="152" strokeWidth="1.5" opacity="0.6" />
          ))}
          <line className="line" x1="26" y1="152" x2="248" y2="152" strokeWidth="1.5" opacity="0.55" />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} className={i === 2 ? 'accent' : i === 4 ? 'ink' : 'line'} x={32 + i * 44} y="166" width="30" height="18" rx="2" opacity={0.9 - i * 0.08} />
          ))}
          <text className="mark" x="28" y="204" fontSize="8">LEX → PARSE → EMIT</text>
          <text className="mark" x="272" y="204" textAnchor="end" fontSize="8">.o</text>
        </>
      );
    }
    case 8: { // WAVE — one curve, one tangent
      return (
        <>
          <circle className="accent" cx="66" cy="52" r="27" />
          <path className="accent" d="M16 164c30-74 62-74 92 0s62 74 92 0 56-68 88-30v54H16z" fillOpacity="0.13" />
          <line className="line" x1="20" y1="176" x2="280" y2="176" strokeWidth="1.5" />
          {[20, 60, 100, 140, 180, 220, 260].map((x) => (
            <line key={x} className="line" x1={x} y1="176" x2={x} y2={x % 80 === 20 ? 186 : 181} strokeWidth="1.3" opacity="0.55" />
          ))}
          <path className="line" d={`M20 ${152 + mod(seed, 8)}c30-68 62-68 92 0s62 68 92 0 56-62 88-26`} strokeWidth="3.6" />
          <path className="accent-line" d="M152 104l66 44" strokeDasharray="5 6" opacity="0.75" />
          <circle className="accent" cx="152" cy="104" r="6" />
          <circle className="paper" cx="152" cy="104" r="2.5" />
          <circle className="line" cx="248" cy="52" r="21" opacity="0.45" />
          <line className="line" x1="248" y1="52" x2="248" y2="31" opacity="0.55" />
          <text className="mark" x="216" y="158" fontSize="9">d/dx</text>
          <text className="mark" x="28" y="214" fontSize="8">∫ f(x) dx</text>
        </>
      );
    }
    case 9: { // BLOOM — a molecule with a centre
      return (
        <>
          {[0, 60, 120, 180, 240, 300].map((angle, i) => (
            <ellipse key={angle} className={i % 2 ? 'line' : 'accent-line'} cx="150" cy="92" rx="22" ry="56" transform={`rotate(${angle + mod(seed, 12)} 150 148)`} opacity={i % 2 ? 0.55 : 0.4} strokeWidth={i % 2 ? 1.6 : 1.2} />
          ))}
          <circle className="line" cx="150" cy="148" r="58" opacity="0.35" />
          <circle className="accent" cx="150" cy="148" r="20" />
          <circle className="paper" cx="150" cy="148" r="5" />
          <path className="line" d="M150 168v26m0 0-30 22m30-22 30 22" strokeWidth="1.6" opacity="0.6" />
          <circle className="line" cx="120" cy="216" r="12" />
          <circle className="ink" cx="180" cy="216" r="9" />
          <circle className="accent" cx="150" cy="216" r="4" />
          <text className="mark" x="28" y="228" fontSize="8">C₆H₆</text>
          <text className="mark" x="272" y="228" textAnchor="end" fontSize="8">BOND / 1.4</text>
        </>
      );
    }
    case 10: { // CIRCUIT — a die and its traces
      return (
        <>
          <rect className="line" x="104" y="54" width="92" height="92" rx="6" />
          <rect className="accent" x="126" y="76" width="48" height="48" rx="3" />
          <rect className="line" x="138" y="88" width="24" height="24" rx="2" opacity="0.55" />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <line className="line" x1={122 + i * 28} y1="54" x2={122 + i * 28} y2="42" strokeWidth="2" />
              <line className="line" x1={122 + i * 28} y1="146" x2={122 + i * 28} y2="158" strokeWidth="2" />
              <line className="line" x1="104" y1={72 + i * 28} x2="92" y2={72 + i * 28} strokeWidth="2" />
              <line className="line" x1="196" y1={72 + i * 28} x2="208" y2={72 + i * 28} strokeWidth="2" />
            </g>
          ))}
          <path className="line" d="M104 72H64V48m0 0h-18m18 0v18M92 128H58v30H34m58-84h54V48m0 0h32m-32 0v-14M208 100h36v48h20" fill="none" />
          <path className="accent-line" d="M196 100h28v-18h26" fill="none" />
          <circle className="ink" cx="46" cy="48" r="5" />
          <circle className="ink" cx="34" cy="158" r="5" />
          <circle className="ink" cx="176" cy="34" r="5" />
          <circle className="ink" cx="208" cy="34" r="5" />
          <circle className="ink" cx="264" cy="148" r="5" />
          <circle className="accent" cx="250" cy="82" r="5" />
          <circle className="ink" cx="150" cy="170" r="4" />
          <text className="mark" x="120" y="196" fontSize="9">0101</text>
          <text className="mark" x="28" y="228" fontSize="8">ALU / 8-BIT</text>
        </>
      );
    }
    case 11: { // TYPE — the title is the image
      return (
        <>
          <text x="154" y="214" textAnchor="middle" className="type-mark ghost" fontSize="210" fillOpacity="0.16">{initial}</text>
          <text x="150" y="214" textAnchor="middle" className="type-mark" fontSize="210">{initial}</text>
          <line className="line" x1="28" y1="34" x2="272" y2="34" strokeWidth="2" />
          <line className="line" x1="28" y1="230" x2="272" y2="230" strokeWidth="2" />
          <circle className="accent" cx="248" cy="34" r="7" />
          {Array.from({ length: 11 }, (_, i) => (
            <line key={i} className="line" x1={44 + i * 20} y1="24" x2={44 + i * 20} y2={i % 5 === 0 ? 16 : 19} strokeWidth="1.2" opacity="0.5" />
          ))}
          <text className="mark" x="30" y="22" fontSize="8">EDITION / {volOf(seed % 12)}</text>
          <text className="mark" x="270" y="252" textAnchor="end" fontSize="8">SERIES A</text>
        </>
      );
    }
    default: { // ORBITS — a body, its paths, its satellites
      return (
        <>
          <circle className="accent" cx="150" cy={106 + mod(seed, 10)} r={52 + mod(seed, 3) * 6} />
          <circle className="line" cx="150" cy="110" r="78" opacity="0.65" />
          <ellipse className="line" cx="150" cy="110" rx="116" ry="35" transform={`rotate(${-24 + mod(seed, 6) * 4} 150 110)`} />
          <ellipse className="line" cx="150" cy="110" rx="134" ry="54" transform={`rotate(${20 - mod(seed, 4) * 3} 150 110)`} opacity="0.32" />
          <circle className="ink" cx="248" cy="74" r="9" />
          <circle className="line" cx="248" cy="74" r="18" opacity="0.4" />
          <circle className="accent" cx="46" cy="158" r="6" />
          <line className="line" x1="150" y1="190" x2="150" y2="218" strokeDasharray="2 7" opacity="0.5" />
          <circle className="line" cx="150" cy="224" r="4" />
          <line className="line" x1="24" y1="224" x2="276" y2="224" strokeWidth="1.2" opacity="0.4" />
          <text className="mark" x="24" y="214" fontSize="8">FIG. A — BODY / ORBIT</text>
        </>
      );
    }
  }
}

/** The printed plate: a misregistered accent pass under the key-ink pass,
 *  with printer's marks and a seed-tilted plate so two editions never sit
 *  exactly the same on the shelf. */
function CoverPlate({ variant, seed, module }: { variant: number; seed: number; module: string }) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const arrow = `ca-${uid}`;
  const accentArrow = `ca-${uid}-a`;
  const initial = (module.match(/[A-Za-z0-9]/)?.[0] || 'E').toUpperCase();
  const props: ArtProps = { seed, initial, arrow, accentArrow };
  const tilt = (mod(seed, 5) - 2) * 0.8;
  return (
    <span className="cover-art" aria-hidden>
      <svg className="cover-art-svg" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <marker id={arrow} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0l10 5-10 5z" fill="var(--c-ink)" />
          </marker>
          <marker id={accentArrow} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0l10 5-10 5z" fill="var(--c-accent)" />
          </marker>
        </defs>
        <g transform={`rotate(${tilt.toFixed(2)} 150 126)`}>
          <g className="cover-art-reg">
            <ArtLayer variant={variant} {...props} />
          </g>
          <g className="cover-art-key">
            <ArtLayer variant={variant} {...props} />
          </g>
        </g>
        <Marks seed={seed} />
      </svg>
      <span className="cover-halftone" />
      <span className="cover-grain" />
    </span>
  );
}

/**
 * The cover itself. `size` only changes type scale and ornament density —
 * the composition is identical, which is what makes a shelf read as a set.
 */
/** Resolve a distinct (motif, paper stock) pair for every sibling on one shelf.
 *  The module keeps its stable base identity unless another book on the same
 *  shelf would otherwise share its plate, palette or exact cover face. */
export function shelfCoverIdentities(subjects: Array<{ module: string }>): Array<{ motif: number; edition: number }> {
  const usedMotifs = new Set<number>();
  const usedEditions = new Set<number>();
  const usedPairs = new Set<string>();
  return subjects.map((subject) => {
    const baseMotif = artFor(subject.module);
    const baseEdition = editionFor(subject.module);
    let motif = baseMotif;
    for (let step = 0; step < 12; step += 1) {
      const candidate = (baseMotif + step) % 12;
      if (!usedMotifs.has(candidate)) { motif = candidate; break; }
    }
    if (usedMotifs.has(motif)) {
      for (let step = 0; step < 12; step += 1) {
        const candidate = (baseMotif + step) % 12;
        if (!usedPairs.has(`${candidate}:${baseEdition}`)) { motif = candidate; break; }
      }
    }
    let edition = baseEdition;
    for (let step = 0; step < 12; step += 1) {
      const candidate = (baseEdition + step) % 12;
      if (!usedEditions.has(candidate)) { edition = candidate; break; }
    }
    if (usedPairs.has(`${motif}:${edition}`)) {
      for (let step = 0; step < 12; step += 1) {
        const candidate = (baseEdition + step) % 12;
        if (!usedPairs.has(`${motif}:${candidate}`)) { edition = candidate; break; }
      }
    }
    usedMotifs.add(motif);
    usedEditions.add(edition);
    usedPairs.add(`${motif}:${edition}`);
    return { motif, edition };
  });
}

export function BookCover({
  module, index, glyph: _glyph, universe, total, done = 0, size = 'md', motif, edition,
}: {
  module: string;
  index: number;
  glyph: string;
  universe: string;
  total?: number;
  done?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  motif?: number;
  edition?: number;
}) {
  const chapters = Math.max(1, Math.min(12, total ?? 9));
  const lit = Math.max(0, Math.min(chapters, done));
  const resolvedMotif = motif ?? artFor(module);
  const resolvedEdition = edition ?? editionFor(module);
  return (
    <span className={cx('cover', size !== 'md' && `cover-${size}`)} data-ed={resolvedEdition} data-mt={resolvedMotif} data-art={resolvedMotif}>
      <CoverPlate variant={resolvedMotif} seed={hashOf(module)} module={module} />
      <span className="cover-frame" aria-hidden />
      <span className="cover-kicker">
        <SubjectIcon module={module} className="cover-glyph" />
        <span className="cover-kicker-text">{universe}</span>
      </span>
      <span className="cover-num" aria-hidden>{volOf(index)}</span>
      <span className="cover-band">
        <span className="cover-ticks" aria-hidden>
          {Array.from({ length: chapters }, (_, i) => (
            <i key={i} className={i < lit ? 'lit' : i === lit ? 'next' : undefined} />
          ))}
        </span>
        <span className="cover-title">{module}</span>
        <span className="cover-foot">
          <span>Vol. {volOf(index)}</span>
          <span>{typeof total === 'number' ? `${lit}/${total} lit` : `${chapters} ch.`}</span>
        </span>
      </span>
      <span className="cover-spine" aria-hidden />
      <span className="cover-pages" aria-hidden />
    </span>
  );
}

export function Book({
  subject, index, glyph, universe, open, onOpen, motif, edition,
}: {
  subject: ShelfSubject; index: number; glyph: string; universe: string; open?: boolean; onOpen: () => void; motif?: number; edition?: number;
}) {
  const pct = Math.round((subject.done / Math.max(1, subject.total)) * 100);
  return (
    <button
      type="button"
      className={cx('book', open && 'open')}
      style={{ '--i': index } as React.CSSProperties}
      onClick={onOpen}
      aria-pressed={Boolean(open)}
    >
      <span className="book-cover">
        <BookCover module={subject.module} index={index} glyph={glyph} universe={universe} total={subject.total} done={subject.done} motif={motif} edition={edition} />
        {open && <span className="book-ribbon" aria-hidden>Open</span>}
      </span>
      <span className="book-meta">
        <span className="book-sub">{subject.done}/{subject.total} lit · {formatMinutes(subject.minutes)}</span>
        <span className="book-track" aria-hidden><i style={{ width: `${pct}%` }} /></span>
      </span>
      {/* The cover prints the name; this adds the progress a reader cannot see. */}
      <span className="sr-only"> — {subject.done} of {subject.total} chapters lit, {formatMinutes(subject.minutes)}</span>
    </button>
  );
}

export function SubjectShelf({
  subjects, active, glyph, universe, onSelect,
}: {
  subjects: ShelfSubject[]; active?: string; glyph: string; universe: string; onSelect: (module: string) => void;
}) {
  const identities = shelfCoverIdentities(subjects);
  return (
    <div className="shelf" role="list">
      {subjects.map((subject, i) => (
        <div role="listitem" key={subject.module}>
          <Book
            subject={subject}
            index={i}
            glyph={glyph}
            universe={universe}
            open={active === subject.module}
            motif={identities[i]?.motif}
            edition={identities[i]?.edition}
            onOpen={() => onSelect(subject.module)}
          />
        </div>
      ))}
    </div>
  );
}

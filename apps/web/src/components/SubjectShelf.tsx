/**
 * The shelf — every subject is a book you can pull off it.
 *
 * A subject is not a filter chip: it has a printed cover, a volume number, a
 * spine and a page block. Covers are generated, not drawn per subject: the
 * module name picks a stable edition (stock + motif) so a subject keeps the
 * same face everywhere it appears — shelf, opened contents, chapter spine.
 */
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
 *  FNV-1a spreads similar names apart; stock (palette) and motif come from
 *  different bits, so two subjects on the same stock still differ. */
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
  // Its own seed, so a shared stock does not imply a shared pattern.
  return hashOf(`motif:${module}`) % 6;
}

const volOf = (index: number) => String(index + 1).padStart(2, '0');

/**
 * The cover itself. `size` only changes type scale and ornament density —
 * the composition is identical, which is what makes a shelf read as a set.
 */
export function BookCover({
  module, index, glyph: _glyph, universe, total, size = 'md',
}: {
  module: string;
  index: number;
  glyph: string;
  universe: string;
  total?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const squares = Math.min(9, total ?? 9);
  return (
    <span className={cx('cover', size !== 'md' && `cover-${size}`)} data-ed={editionFor(module)} data-mt={motifFor(module)}>
      <span className="cover-art" aria-hidden />
      <span className="cover-frame" aria-hidden />
      <span className="cover-num" aria-hidden>{volOf(index)}</span>
      <span className="cover-inner">
        <span className="cover-kicker">
          <SubjectIcon module={module} className="cover-glyph" />
          <span>{universe}</span>
        </span>
        <span className="cover-title">{module}</span>
        <span className="cover-squares" aria-hidden>
          {Array.from({ length: squares }, (_, i) => (
            <i key={i} className={i === squares - 1 ? 'hot' : undefined} />
          ))}
        </span>
        <span className="cover-foot">
          <span>Vol. {volOf(index)}</span>
          {typeof total === 'number' && <span>{total} ch.</span>}
        </span>
      </span>
      <span className="cover-spine" aria-hidden />
      <span className="cover-pages" aria-hidden />
    </span>
  );
}

export function Book({
  subject, index, glyph, universe, open, onOpen,
}: {
  subject: ShelfSubject; index: number; glyph: string; universe: string; open?: boolean; onOpen: () => void;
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
        <BookCover module={subject.module} index={index} glyph={glyph} universe={universe} total={subject.total} />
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
            onOpen={() => onSelect(subject.module)}
          />
        </div>
      ))}
    </div>
  );
}

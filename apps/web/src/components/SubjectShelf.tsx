/**
 * The shelf — every subject is a book you can pull off it.
 *
 * A subject is not a filter chip: it has a cover, a volume number, a spine and
 * a progress bar at the foot. Opening one shows its contents page instead of
 * dumping ninety chapter rows onto the camp screen.
 */
import type { Topic } from '../app/types';
import { cx, formatMinutes } from '../lib/format';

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

export function Book({
  subject, index, glyph, open, onOpen,
}: {
  subject: ShelfSubject; index: number; glyph: string; open?: boolean; onOpen: () => void;
}) {
  const pct = Math.round((subject.done / Math.max(1, subject.total)) * 100);
  return (
    <button
      type="button"
      className={cx('book', open && 'open')}
      onClick={onOpen}
      aria-pressed={Boolean(open)}
    >
      <span className="book-cover" data-cover={index % 6}>
        <span className="book-art" aria-hidden />
        <span className="book-spine" aria-hidden />
        <span className="book-face">
          <span className="book-top">
            <span className="book-code">Vol. {String(index + 1).padStart(2, '0')}</span>
            <span className="book-glyph" aria-hidden>{glyph}</span>
          </span>
          <span className="book-title">{subject.module}</span>
          <span className="book-foot">
            <span>{subject.total} chapters</span>
            <span>{pct}%</span>
          </span>
          <span className="book-bar" aria-hidden><i style={{ width: `${pct}%` }} /></span>
        </span>
        {open && <span className="book-ribbon" aria-hidden>Open</span>}
      </span>
      <span className="book-meta">
        <span>{subject.done}/{subject.total} lit</span>
        <span className="book-dot" aria-hidden />
        <span>{formatMinutes(subject.minutes)}</span>
      </span>
      {/* The visible cover is the name; this only adds the progress a screen
          reader cannot infer from the printed numbers. */}
      <span className="sr-only"> — {subject.done} of {subject.total} chapters lit</span>
    </button>
  );
}

export function SubjectShelf({
  subjects, active, glyph, onSelect,
}: {
  subjects: ShelfSubject[]; active?: string; glyph: string; onSelect: (module: string) => void;
}) {
  return (
    <div className="shelf" role="list">
      {subjects.map((subject, i) => (
        <div role="listitem" key={subject.module}>
          <Book
            subject={subject}
            index={i}
            glyph={glyph}
            open={active === subject.module}
            onOpen={() => onSelect(subject.module)}
          />
        </div>
      ))}
    </div>
  );
}

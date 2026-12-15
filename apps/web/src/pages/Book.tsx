/**
 * <BookPage> — one subject, opened (6.0 finalised composition).
 *
 * Plain numbered contents on paper: header, gold progress bar, then rows —
 * done gets an ink check, the current chapter an Open chip, a weak chapter
 * a gold Repair chip. Every row opens the reader.
 */
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { Topic } from '../app/types';
import { BAND_LABEL, masteryBand } from '../lib/format';
import { Button } from '../components/primitives';
import { SubjectIcon } from '../components/SubjectIcon';
import type { ShelfSubject } from '../components/SubjectShelf';

const PAGE = 8;

export function BookPage({
  subject,
  index,
  glyph,
  universe,
  resumeId,
  completed,
  mastery,
  onOpen,
  onBack,
}: {
  subject: ShelfSubject;
  index: number;
  glyph: string;
  universe: string;
  resumeId?: string;
  completed: Set<string>;
  mastery: Map<string, { score: number }>;
  onOpen: (topic: Topic) => void;
  onBack: () => void;
}) {
  const [cap, setCap] = useState(PAGE);
  const next = subject.topics.find((topic) => !completed.has(topic.id)) || subject.topics[0];
  const shown = subject.topics.slice(0, cap);
  const pct = subject.total ? Math.round((subject.done / subject.total) * 100) : 0;
  const pace = subject.score >= 55 ? 'Solid pace' : subject.score >= 25 ? 'Learning pace' : 'Finding pace';

  return (
    <>
      <section aria-labelledby="book-title">
        <div className="book6-top">
          <button type="button" className="book6-back" onClick={onBack} aria-label="Back to shelf">
            <ArrowLeft size={17} />
          </button>
          <span className="eyebrow">Subject book · {universe} · Vol. {String(index + 1).padStart(2, '0')}</span>
        </div>
        <h1 id="book-title" className="book6-title">{subject.module}</h1>
        <p className="book6-sub">
          {subject.total} chapters · {subject.done} lit · at a {pace.toLowerCase()}
        </p>
        <div className="book6-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${subject.done} of ${subject.total} chapters lit`}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <div style={{ marginTop: 16 }}>
          <Button iconRight={<ArrowRight size={16} />} onClick={() => next && onOpen(next)}>
            {subject.done ? 'Continue reading' : 'Start chapter 1'}
          </Button>
        </div>
      </section>

      <ol className="book6-list">
        {shown.map((topic) => {
          const done = completed.has(topic.id);
          const score = Math.round(mastery.get(topic.id)?.score ?? 0);
          const band = masteryBand(score);
          const here = topic.id === resumeId;
          const weak = !done && !here && score > 0 && score < 55;
          const number = subject.topics.indexOf(topic) + 1;
          const status = done
            ? `Done · ${topic.minutes} min`
            : here
              ? `Now · ${topic.minutes} min`
              : score > 0
                ? `${BAND_LABEL[band]} · ${score}% mastery`
                : `${topic.minutes} min`;
          return (
            <li key={topic.id}>
              <button type="button" className={`book6-row${here ? ' here' : ''}`} onClick={() => onOpen(topic)}>
                <span className="book6-num" aria-hidden>{String(number).padStart(2, '0')}</span>
                <span className="book6-icon" aria-hidden="true"><SubjectIcon module={subject.module} title={topic.title} /></span>
                <span className="book6-copy">
                  <b>{topic.title}</b>
                  <small>{status}</small>
                </span>
                {done ? (
                  <span className="book6-check" aria-label="Lit"><Check size={13} /></span>
                ) : here ? (
                  <span className="book6-chip">Open</span>
                ) : weak ? (
                  <span className="book6-chip gold">Repair</span>
                ) : (
                  <span className="book6-chev" aria-hidden><ArrowRight size={16} /></span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      {subject.topics.length > shown.length && (
        <button type="button" className="module-more" onClick={() => setCap((value) => value + PAGE)}>
          Show {Math.min(PAGE, subject.topics.length - shown.length)} more chapters
        </button>
      )}
      <span className="sr-only">{glyph}</span>
    </>
  );
}

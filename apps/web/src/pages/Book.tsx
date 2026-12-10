/**
 * <BookPage> — one subject, opened.
 *
 * Pulling a book off the shelf leaves the shelf: this is its own screen, with
 * a printed header (the volume's own cover on a rendered backdrop), the book's
 * numbers, and its contents laid out as a real table of contents. Every chapter
 * row opens the reader; the aside answers "where am I in this book" without
 * making the reader count.
 */
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Circle, Clock, Sparkles, Target } from 'lucide-react';
import type { Topic } from '../app/types';
import { BAND_LABEL, cx, formatMinutes, masteryBand } from '../lib/format';
import { Bar, Ring } from '../motion/primitives';
import { Button, Card } from '../components/primitives';
import { BookCover, type ShelfSubject } from '../components/SubjectShelf';
import { artSrc } from '../components/ArtStage';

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

  const terms = useMemo(() => {
    const words = subject.topics
      .map((topic) => topic.title.replace(/[?:].*$/, '').trim())
      .filter((title) => title.length > 3);
    return [...new Set(words)].slice(0, 6);
  }, [subject.topics]);

  return (
    <>
      <section className="book-hero" aria-labelledby="book-title">
        <div className="stage-bg" style={{ backgroundImage: `url("${artSrc('books')}")` }} aria-hidden="true" />
        <div className="book-hero-copy">
          <button type="button" className="book-back" onClick={onBack}>
            <ArrowLeft size={15} /> All books
          </button>
          <p className="eyebrow">{universe} · volume {String(index + 1).padStart(2, '0')}</p>
          <h1 id="book-title">{subject.module}</h1>
          <p className="book-lead">
            {next ? next.description : `${subject.total} chapters in this volume.`}
          </p>
          <div className="book-chips">
            <span className="pill">{subject.total} chapters</span>
            <span className="pill">{formatMinutes(subject.minutes)}</span>
            <span className="pill">{subject.done}/{subject.total} lit</span>
            <span className={cx('pill', subject.score >= 55 ? 'pill-lime' : '')}>{subject.score}% mastery</span>
          </div>
          <div className="book-actions">
            <Button iconRight={<ArrowRight size={16} />} onClick={() => next && onOpen(next)}>
              {subject.done ? 'Continue reading' : 'Start chapter 1'}
            </Button>
            <Button variant="ghost" onClick={onBack}>Back to shelf</Button>
          </div>
        </div>
        <div className="book-hero-object">
          <BookCover module={subject.module} index={index} glyph={glyph} universe={universe} total={subject.total} size="lg" />
        </div>
      </section>

      <div className="book-body">
        <Card className="contents-card sky-book-plate">
          <header className="contents-head">
            <div>
              <p className="eyebrow">Contents</p>
              <h2>{subject.total} chapters</h2>
            </div>
            <div className="contents-progress">
              <Bar value={subject.done / Math.max(1, subject.total)} label={`${subject.done} of ${subject.total} chapters lit`} />
              <small>{subject.done} of {subject.total} lit · {formatMinutes(subject.minutes)} to read</small>
            </div>
          </header>

          <ol className="contents-list">
            {shown.map((topic) => {
              const done = completed.has(topic.id);
              const score = Math.round(mastery.get(topic.id)?.score ?? 0);
              const band = masteryBand(score);
              const here = topic.id === resumeId;
              const number = subject.topics.indexOf(topic) + 1;
              return (
                <li key={topic.id}>
                  <button
                    type="button"
                    className={cx('contents-row', done && 'done', here && 'here')}
                    onClick={() => onOpen(topic)}
                  >
                    <span className="contents-num" aria-hidden>{String(number).padStart(2, '0')}</span>
                    <span className="contents-copy">
                      <b>{topic.title}</b>
                      <small>{topic.description}</small>
                      <span className="contents-tags">
                        <span className="contents-tag"><Clock size={12} /> {topic.minutes} min</span>
                        <span className={cx('contents-tag', done ? 'ok' : here ? 'now' : '')}>
                          {done ? <><Check size={12} /> Lit</> : here ? <><Sparkles size={12} /> You are here</> : score > 0 ? `${BAND_LABEL[band]} · ${score}%` : 'Not started'}
                        </span>
                      </span>
                    </span>
                    <span className="contents-go"><ArrowRight size={17} /></span>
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
        </Card>

        <aside className="book-aside">
          <Card className="book-facts">
            <div className="book-fact-top">
              <Ring value={subject.score / 100} size={64} stroke={7} tone={masteryBand(subject.score)} label={`${subject.score}% mastery`}>
                <b>{subject.score}</b>
              </Ring>
              <div>
                <p className="eyebrow">Mastery</p>
                <b>{subject.score >= 80 ? 'Mastered' : subject.score >= 55 ? 'Solid' : subject.score >= 25 ? 'Learning' : 'Nascent'}</b>
                <small>{subject.done} of {subject.total} chapters lit</small>
              </div>
            </div>
            <dl className="book-stats">
              <div><dt>Reading time</dt><dd>{formatMinutes(subject.minutes)}</dd></div>
              <div><dt>Chapters</dt><dd>{subject.total}</dd></div>
              <div><dt>Longest</dt><dd>{Math.max(...subject.topics.map((topic) => topic.minutes))} min</dd></div>
            </dl>
          </Card>

          <Card className="book-facts">
            <p className="eyebrow">What this book covers</p>
            <ul className="book-terms">
              {terms.map((term) => (
                <li key={term}><Circle size={7} /> {term}</li>
              ))}
            </ul>
            <p className="book-note">
              <Target size={14} /> Finish a chapter, then strike it in Practice — the book tracks both.
            </p>
          </Card>
        </aside>
      </div>
    </>
  );
}

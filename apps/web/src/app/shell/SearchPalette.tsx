/** ⌘K palette: one input that searches places, questions and saved lessons. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Bookmark, BookOpen, CircleHelp, Library, Search } from 'lucide-react';
import { useApp } from '../store';
import type { Page, Topic } from '../types';
import { apiGet } from '../../lib/api';
import { cx } from '../../lib/format';
import { EASE_OUT, useLockBody } from '../../motion/primitives';

type Hit = { key: string; group: string; title: string; meta: string; icon: React.ReactNode; run: () => void };
type SearchData = { topics: Topic[]; questions: Array<{ id: string; question: string; subject: string; topic: string; difficulty: string }>; lessons: Array<{ topicId: string; title: string; savedAt?: string }> };

const EMPTY: SearchData = { topics: [], questions: [], lessons: [] };

export function SearchPalette() {
  const { palette, openPalette, navigate, goal, selected } = useApp();
  const [query, setQuery] = useState('');
  const [data, setData] = useState<SearchData>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useLockBody(palette);

  useEffect(() => {
    if (!palette) return;
    setQuery('');
    setData(EMPTY);
    setActive(0);
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [palette]);

  useEffect(() => {
    if (!palette || query.trim().length < 2) { setData(EMPTY); setBusy(false); return undefined; }
    setBusy(true);
    const timer = window.setTimeout(() => {
      apiGet(`/api/search?q=${encodeURIComponent(query)}&goal=${encodeURIComponent(goal)}`)
        .then((result) => setData({ topics: result.topics || [], questions: result.questions || [], lessons: result.lessons || [] }))
        .catch(() => setData(EMPTY))
        .finally(() => setBusy(false));
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query, goal, palette]);

  const go = (page: Page, topicId?: string) => { openPalette(false); navigate(page, topicId); };

  const hits = useMemo<Hit[]>(() => {
    const jump = (key: string, title: string, meta: string, page: Page): Hit => ({
      key, group: 'Jump to', title, meta, icon: <ArrowRight />, run: () => go(page),
    });
    if (query.trim().length < 2) {
      const list: Hit[] = [];
      if (selected) list.push({ key: `continue-${selected.id}`, group: 'Jump to', title: `Continue: ${selected.title}`, meta: selected.module, icon: <BookOpen />, run: () => go('lesson', selected.id) });
      list.push(
        jump('mission', 'Today’s quest', 'Time-boxed plan', 'plan'),
        jump('practice', 'Arena', 'Skirmishes and boss fights', 'practice'),
        jump('cards', 'Loot', 'Spaced repetition', 'flashcards'),
        jump('discover', 'Discover', 'Your personalized edition', 'discover'),
        { key: 'sources', group: 'Jump to', title: 'Source Library', meta: 'Import a source and learn from it', icon: <Library />, run: () => go('sources') },
        jump('dean', 'Ask the Dean', 'Chat with files and tutorials', 'chat'),
        jump('progress', 'Journey', 'Mastery, XP and medals', 'progress'),
      );
      return list;
    }
    return [
      ...data.topics.slice(0, 6).map((topic): Hit => ({
        key: `topic-${topic.id}`, group: 'Places', title: topic.title, meta: `${topic.module} · ${topic.minutes} min`, icon: <BookOpen />, run: () => go('lesson', topic.id),
      })),
      ...data.questions.slice(0, 5).map((question): Hit => ({
        key: `question-${question.id}`, group: 'Questions', title: question.question, meta: `${question.subject} · ${question.topic} · ${question.difficulty}`, icon: <CircleHelp />, run: () => go('practice'),
      })),
      ...data.lessons.slice(0, 4).map((lesson): Hit => ({
        key: `lesson-${lesson.topicId}`, group: 'Saved lessons', title: lesson.title, meta: lesson.savedAt ? `Saved ${new Date(lesson.savedAt).toLocaleDateString()}` : 'Saved', icon: <Bookmark />, run: () => go('lesson', lesson.topicId),
      })),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, data, selected]);

  useEffect(() => { setActive(0); }, [hits.length, query]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { openPalette(false); return; }
    if (!hits.length) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive((value) => (value + 1) % hits.length); }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActive((value) => (value - 1 + hits.length) % hits.length); }
    if (event.key === 'Enter') { event.preventDefault(); hits[active]?.run(); }
  };

  let lastGroup = '';

  return (
    <AnimatePresence>
      {palette && (
        <motion.div
          className="backdrop palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => openPalette(false)}
        >
          <motion.div
            className="palette"
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={onKeyDown}
            initial={{ opacity: 0, scale: 0.96, y: -14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
          >
            <div className="palette-input">
              <Search size={18} />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search topics, questions, saved lessons…"
                aria-label="Search"
                autoComplete="off"
                spellCheck={false}
              />
              {busy && <span className="spinner" aria-hidden />}
              <kbd className="kbd">Esc</kbd>
            </div>

            <div className="palette-list" role="listbox" aria-label="Results">
              {hits.map((hit, index) => {
                const header = hit.group !== lastGroup ? <p className="palette-group" key={`group-${hit.group}`}>{hit.group}</p> : null;
                lastGroup = hit.group;
                return (
                  <div key={hit.key}>
                    {header}
                    <button
                      type="button"
                      role="option"
                      aria-selected={index === active}
                      className={cx('palette-hit', index === active && 'active')}
                      onMouseEnter={() => setActive(index)}
                      onClick={hit.run}
                    >
                      {hit.icon}
                      <span className="grow">
                        <b className="clamp-2">{hit.title}</b>
                        <small>{hit.meta}</small>
                      </span>
                      <ArrowRight className="palette-go" size={15} />
                    </button>
                  </div>
                );
              })}
              {!busy && query.trim().length >= 2 && !hits.length && (
                <p className="palette-empty">No matches. Try “scheduling”, “joins” or “attention”.</p>
              )}
            </div>

            <div className="palette-foot">
              <span><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> navigate</span>
              <span><kbd className="kbd">↵</kbd> open</span>
              <span><kbd className="kbd">Esc</kbd> close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

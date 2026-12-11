/**
 * ⌘K — the command palette. Local commands (destinations, universes, actions)
 * fuzzy-filtered instantly, plus server search (chapters, questions, saved
 * lessons) once the query is long enough. Keyboard-first: ↑/↓ · ↵ · Esc,
 * focus trapped inside, focus returned to the trigger on close.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, Bookmark, CircleHelp, Compass, EyeOff, Home, Layers, Moon, RefreshCw, Search, Sparkles, User, Volume2, Zap,
} from 'lucide-react';
import { preselectPractice, useApp } from '../store';
import type { Page, Topic } from '../types';
import { apiGet } from '../../lib/api';
import { UNIVERSES, useTheme } from '../../lib/theme';
import { cx } from '../../lib/format';
import { SPRING } from '../../motion/primitives';

type Hit = {
  key: string; group: string; title: string; meta: string; icon: React.ReactNode;
  hint?: string; keywords?: string; run: () => void;
};
type SearchData = {
  topics: Topic[];
  questions: Array<{ id: string; question: string; subject: string; topic: string; difficulty: string }>;
  lessons: Array<{ topicId: string; title: string; savedAt?: string }>;
};

const EMPTY: SearchData = { topics: [], questions: [], lessons: [] };

function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  let qi = 0;
  let score = 0;
  for (let i = 0; i < t.length && qi < q.length; i += 1) {
    if (t[i] === q[qi]) {
      score += i === 0 || t[i - 1] === ' ' ? 3 : 1;
      qi += 1;
    }
  }
  if (qi < q.length) return -Infinity;
  if (t.startsWith(q)) score += 10;
  if (t.includes(q)) score += 5;
  return score;
}

export function SearchPalette() {
  const { palette, openPalette, navigate, goal, selected, switchUniverse, refresh, openChat, dashboard, sound, setSound, zen, setZen } = useApp();
  const { theme, setMode } = useTheme();
  const reduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const [data, setData] = useState<SearchData>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<Element | null>(null);

  useEffect(() => {
    if (!palette) { document.body.style.overflow = ''; return undefined; }
    triggerRef.current = document.activeElement;
    setQuery('');
    setData(EMPTY);
    setActive(0);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const node = panelRef.current;
      if (!node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
      (triggerRef.current as HTMLElement | null)?.focus?.({ preventScroll: true });
    };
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
  const due = dashboard?.dueReviews || 0;

  const commands = useMemo<Hit[]>(() => {
    const nav = (key: string, title: string, meta: string, page: Page, icon: React.ReactNode, keywords?: string): Hit => (
      { key, group: 'Destinations', title, meta, icon, keywords, run: () => go(page) }
    );
    const list: Hit[] = [];
    if (selected) {
      list.push({
        key: `continue-${selected.id}`, group: 'Destinations', title: `Continue: ${selected.title}`,
        meta: selected.module, icon: <Layers size={15} />, hint: 'Chapter', keywords: 'continue chapter read',
        run: () => go('lesson', selected.id),
      });
    }
    list.push(
      nav('orbit', 'Orbit', 'Your sky and today’s plan', 'dashboard', <Home size={15} />, 'orbit home sky today dashboard'),
      nav('practice', 'Practice', 'Sprint, cards and timed exams', 'practice', <Zap size={15} />, 'practice lab sprint quiz cards exam mock flashcards'),
      nav('reads', 'Reads', 'Signal, briefs and saved reading', 'discover', <Compass size={15} />, 'reads discover feed briefs saved'),
      nav('you', 'You', 'Instruments, badges and settings', 'profile', <User size={15} />, 'you profile progress settings achievements'),
      nav('swarm', 'Swarm', 'Think it through with your agents', 'chat', <Sparkles size={15} />, 'swarm agent chat dean tutor ask'),
    );
    UNIVERSES.forEach((universe) => {
      list.push({
        key: `universe-${universe.id}`, group: 'Universes', title: `Enter ${universe.title}`,
        meta: universe.blurb, icon: <span aria-hidden style={{ fontFamily: 'var(--font-display)' }}>{universe.glyph}</span>,
        hint: universe.id === goal ? 'Active' : universe.short, keywords: `universe ${universe.id}`,
        run: () => { openPalette(false); void switchUniverse(universe.id); },
      });
    });
    list.push(
      {
        key: 'action-cards', group: 'Actions', title: due ? `Review ${due} due card${due === 1 ? '' : 's'}` : 'Open flashcards',
        meta: 'FSRS recall queue', icon: <Layers size={15} />, hint: due ? String(due) : 'Cards', keywords: 'due review cards fsrs',
        run: () => go('flashcards'),
      },
      {
        key: 'action-sprint', group: 'Actions', title: 'Start a sprint',
        meta: 'Adaptive practice from the question bank', icon: <Zap size={15} />, hint: 'Practice', keywords: 'sprint practice start',
        run: () => { openPalette(false); preselectPractice('drills'); navigate('practice'); },
      },
      {
        key: 'action-swarm', group: 'Actions', title: 'Ask the swarm',
        meta: selected ? `About ${selected.title}` : 'From anywhere', icon: <Sparkles size={15} />, hint: '⌘J', keywords: 'swarm agent ask chat',
        run: () => { openPalette(false); openChat({ topicId: selected?.id }); },
      },
      {
        key: 'action-theme', group: 'Actions', title: `Switch to ${theme === 'dark' ? 'light' : 'dark'}`,
        meta: `Currently ${theme}`, icon: <Moon size={15} />, hint: 'Theme', keywords: 'theme dark light mode',
        run: () => { openPalette(false); setMode(theme === 'dark' ? 'light' : 'dark'); },
      },
      {
        key: 'action-sound', group: 'Atmosphere', title: sound ? 'Mute the instrument' : 'Unmute the instrument',
        meta: sound ? 'Correct answers, misses and levels have a voice' : 'Silent — haptics only', icon: <Volume2 size={15} />,
        hint: sound ? 'On' : 'Off', keywords: 'sound audio mute volume chime sfx',
        run: () => { openPalette(false); setSound(!sound); },
      },
      {
        key: 'action-zen', group: 'Atmosphere', title: zen ? 'Leave zen mode' : 'Enter zen mode',
        meta: zen ? 'Show the rail captions and dock labels again' : 'Hide everything that is not the page', icon: <EyeOff size={15} />,
        hint: 'Quiet', keywords: 'zen focus quiet minimal distraction',
        run: () => { openPalette(false); setZen(!zen); },
      },
      {
        key: 'action-refresh', group: 'Actions', title: 'Refresh your sky',
        meta: 'Re-sync progress and dashboard', icon: <RefreshCw size={15} />, hint: 'Sync', keywords: 'refresh sync reload',
        run: () => { openPalette(false); void refresh(); },
      },
    );
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, goal, theme, due, sound, zen, setSound, setZen]);

  const hits = useMemo<Hit[]>(() => {
    const q = query.trim();
    const commandHits = q
      ? commands
        .map((hit) => ({ hit, score: fuzzyScore(q, `${hit.title} ${hit.meta} ${hit.keywords || ''}`) }))
        .filter((entry) => entry.score > -Infinity)
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.hit)
      : commands;
    if (q.length < 2) return commandHits;
    const serverHits: Hit[] = [
      ...data.topics.slice(0, 6).map((topic): Hit => ({
        key: `topic-${topic.id}`, group: 'Chapters', title: topic.title, meta: `${topic.module} · ${topic.minutes} min`, icon: <Layers size={15} />, run: () => go('lesson', topic.id),
      })),
      ...data.questions.slice(0, 5).map((question): Hit => ({
        key: `question-${question.id}`, group: 'Questions', title: question.question, meta: `${question.subject} · ${question.topic} · ${question.difficulty}`, icon: <CircleHelp size={15} />, run: () => { preselectPractice('drills'); go('practice'); },
      })),
      ...data.lessons.slice(0, 4).map((lesson): Hit => ({
        key: `lesson-${lesson.topicId}`, group: 'Saved', title: lesson.title, meta: lesson.savedAt ? `Saved ${new Date(lesson.savedAt).toLocaleDateString()}` : 'Saved', icon: <Bookmark size={15} />, run: () => go('lesson', lesson.topicId),
      })),
    ];
    return [...commandHits.slice(0, 5), ...serverHits];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, data, commands]);

  useEffect(() => { setActive(0); }, [query, hits.length]);
  useEffect(() => { panelRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active]);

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
          className="palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => openPalette(false)}
        >
          <motion.div
            ref={panelRef}
            className="palette"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={onKeyDown}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -6 }}
            transition={reduced ? { duration: 0.12 } : SPRING.snappy}
          >
            <div className="palette-input">
              <Search size={18} />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Where to?  Try “scheduling”, “cards”, “swarm”…"
                aria-label="Command palette"
                role="combobox"
                aria-expanded="true"
                aria-controls="palette-list"
                aria-activedescendant={hits[active] ? `palette-hit-${hits[active].key}` : undefined}
                autoComplete="off"
                spellCheck={false}
              />
              {busy && <span className="btn-spinner" aria-hidden />}
              <kbd className="kbd">Esc</kbd>
            </div>

            <div className="palette-list" role="listbox" aria-label="Commands and results" id="palette-list">
              {hits.map((hit, index) => {
                const header = hit.group !== lastGroup ? <p className="palette-group" key={`group-${hit.group}-${index}`}>{hit.group}</p> : null;
                lastGroup = hit.group;
                return (
                  <div key={hit.key}>
                    {header}
                    <button
                      type="button"
                      role="option"
                      id={`palette-hit-${hit.key}`}
                      data-idx={index}
                      aria-selected={index === active}
                      data-active={index === active ? 'true' : undefined}
                      className={cx('palette-row')}
                      onMouseEnter={() => setActive(index)}
                      onClick={hit.run}
                    >
                      {hit.icon}
                      <span className="grow" style={{ minWidth: 0 }}>
                        <b className="truncate" style={{ display: 'block', fontWeight: 540 }}>{hit.title}</b>
                        <small className="truncate" style={{ display: 'block' }}>{hit.meta}</small>
                      </span>
                      {hit.hint
                        ? <span className="chip chip-outline">{hit.hint}</span>
                        : <ArrowRight size={15} style={{ color: 'var(--ink-3)' }} />}
                    </button>
                  </div>
                );
              })}
              {!busy && query.trim().length >= 2 && !hits.length && (
                <p style={{ padding: 16, fontSize: 14, color: 'var(--ink-2)' }}>No matches. Try “practice”, “scheduling” or “joins”.</p>
              )}
            </div>

            <div style={{ display: 'flex', gap: 16, padding: '10px 16px', borderTop: '1px solid var(--line)', fontSize: 11, color: 'var(--ink-3)', flexWrap: 'wrap' }}>
              <span><kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> move</span>
              <span><kbd className="kbd">↵</kbd> open</span>
              <span><kbd className="kbd">Esc</kbd> close</span>
              <span style={{ marginLeft: 'auto' }}><kbd className="kbd">⌘J</kbd> swarm</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

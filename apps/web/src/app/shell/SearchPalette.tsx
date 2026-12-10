/** ⌘K command palette (2026-12-09 upgrade of SearchPalette).
 *  Grouped commands — Navigate / Universes / Actions — fuzzy-filtered locally,
 *  plus server search hits (places, questions, saved lessons) once the query
 *  is long enough. Keyboard-first: ↑/↓ + Enter + Esc, Tab trapped inside,
 *  focus returned to the trigger on close. Opened from the topbar search
 *  trigger and the global ⌘K/Ctrl+K listener in the app store. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, BookOpen, Bookmark, CircleHelp, Compass, FolderOpen, GraduationCap, Home, Layers,
  Library, Moon, Plus, RefreshCw, Search, Sparkles, Target, Trophy, User, Wrench, Zap,
} from 'lucide-react';
import { useApp } from '../store';
import type { Page, Topic } from '../types';
import { apiGet } from '../../lib/api';
import { UNIVERSES } from '../../lib/theme';
import { useTheme } from '../../lib/theme';
import { cx } from '../../lib/format';
import { SPRING, useLockBody } from '../../motion/primitives';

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

/** Subsequence fuzzy score: -Infinity if `query` is not a subsequence. */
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
  const { palette, openPalette, navigate, goal, selected, switchUniverse, refresh, openChat } = useApp();
  const { theme, setMode } = useTheme();
  const reduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const [data, setData] = useState<SearchData>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<Element | null>(null);
  useLockBody(palette);

  useEffect(() => {
    if (!palette) return;
    triggerRef.current = document.activeElement;
    setQuery('');
    setData(EMPTY);
    setActive(0);
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      // Tab trap: focus stays inside the panel while it is open.
      if (event.key !== 'Tab') return;
      const node = panelRef.current;
      if (!node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ));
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

  const commands = useMemo<Hit[]>(() => {
    const nav = (key: string, title: string, meta: string, page: Page, icon: React.ReactNode, keywords?: string): Hit => ({
      key, group: 'Navigate', title, meta, icon, keywords, run: () => go(page),
    });
    const list: Hit[] = [];
    if (selected) {
      list.push({
        key: `continue-${selected.id}`, group: 'Navigate', title: `Continue: ${selected.title}`,
        meta: selected.module, icon: <BookOpen />, hint: 'Lesson', keywords: 'continue lesson',
        run: () => go('lesson', selected.id),
      });
    }
    list.push(
      nav('home', 'Home', 'Overview and today’s plan', 'dashboard', <Home />, 'camp dashboard home'),
      nav('arena', 'Arena', 'Practice, quests and community', 'agora', <Zap />, 'arena agora quest practice plan mission kit-practice'),
      nav('plan', 'Study plan', 'Today’s time-boxed mission', 'plan', <Target />, 'quest plan mission today'),
      nav('practice', 'Practice drills', 'Skirmishes and boss fights', 'practice', <Zap />, 'arena practice drills mock quiz'),
      nav('flashcards', 'Flashcards', 'Spaced repetition', 'flashcards', <Layers />, 'loot flashcards spaced repetition review'),
      nav('mistakes', 'Mistakes', 'Rematches for missed questions', 'mistakes', <Wrench />, 'mistakes rematch weak'),
      nav('discover', 'Discover', 'Your personalized edition', 'discover', <Compass />, 'discover feed explore'),
      nav('sources', 'Source Library', 'Import a source and learn from it', 'sources', <Library />, 'sources library import upload'),
      nav('spaces', 'Spaces', 'Goals, missions and sources in one place', 'spaces', <FolderOpen />, 'spaces goal missions sources'),
      nav('missions', 'Missions', 'Outcome journeys with evidence steps', 'missions', <Target />, 'missions outcome plan steps evidence'),
      nav('chat', 'Ask the Dean', 'Chat with files and tutorials', 'chat', <Sparkles />, 'dean chat ask tutor',),
      nav('progress', 'Progress', 'Mastery, XP and medals', 'progress', <Trophy />, 'progress journey xp mastery'),
      nav('profile', 'Profile', 'You and your settings', 'profile', <User />, 'profile hero you settings'),
    );
    UNIVERSES.forEach((universe) => {
      list.push({
        key: `universe-${universe.id}`, group: 'Universes', title: `Switch to ${universe.title}`,
        meta: universe.blurb, icon: <span aria-hidden>{universe.glyph}</span>,
        hint: universe.id === goal ? 'Active' : universe.short, keywords: `universe ${universe.id} ${universe.world}`,
        run: () => { openPalette(false); void switchUniverse(universe.id); },
      });
    });
    list.push(
      {
        key: 'action-theme', group: 'Actions', title: `Toggle ${theme === 'dark' ? 'light' : 'dark'} theme`,
        meta: `Currently ${theme}`, icon: theme === 'dark' ? <Moon /> : <Sparkles />, hint: 'Theme',
        keywords: 'theme dark light mode',
        run: () => { openPalette(false); setMode(theme === 'dark' ? 'light' : 'dark'); },
      },
      {
        key: 'action-refresh', group: 'Actions', title: 'Refresh data',
        meta: 'Re-sync progress and dashboard', icon: <RefreshCw />, hint: 'Sync', keywords: 'refresh sync reload',
        run: () => { openPalette(false); void refresh(); },
      },
      {
        key: 'action-new-space', group: 'Actions', title: 'New Space', meta: 'Describe a goal or start from a template', icon: <Plus />, hint: 'Create',
        keywords: 'new space create goal template',
        run: () => {
          openPalette(false);
          try { sessionStorage.setItem('eduswarm.newSpace', '1'); } catch { /* private mode */ }
          navigate('spaces');
        },
      },
      {
        key: 'action-dean', group: 'Actions', title: 'Ask the Dean drawer',
        meta: 'Quick questions from anywhere', icon: <GraduationCap />, hint: '⌘J', keywords: 'dean drawer chat quick',
        run: () => { openPalette(false); openChat({ topicId: selected?.id }); },
      },
    );
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, goal, theme]);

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
        key: `topic-${topic.id}`, group: 'Places', title: topic.title, meta: `${topic.module} · ${topic.minutes} min`, icon: <BookOpen />, run: () => go('lesson', topic.id),
      })),
      ...data.questions.slice(0, 5).map((question): Hit => ({
        key: `question-${question.id}`, group: 'Questions', title: question.question, meta: `${question.subject} · ${question.topic} · ${question.difficulty}`, icon: <CircleHelp />, run: () => go('practice'),
      })),
      ...data.lessons.slice(0, 4).map((lesson): Hit => ({
        key: `lesson-${lesson.topicId}`, group: 'Saved lessons', title: lesson.title, meta: lesson.savedAt ? `Saved ${new Date(lesson.savedAt).toLocaleDateString()}` : 'Saved', icon: <Bookmark />, run: () => go('lesson', lesson.topicId),
      })),
    ];
    return [...commandHits.slice(0, 5), ...serverHits];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, data, commands]);

  useEffect(() => { setActive(0); }, [query, hits.length]);

  useEffect(() => {
    panelRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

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
            ref={panelRef}
            className="palette"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={onKeyDown}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -8 }}
            transition={reduced ? { duration: 0.12 } : SPRING.snappy}
          >
            <div className="palette-input">
              <Search size={18} />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Type a command or search…"
                aria-label="Command palette"
                role="combobox"
                aria-expanded="true"
                aria-controls="palette-list"
                aria-activedescendant={hits[active] ? `palette-hit-${hits[active].key}` : undefined}
                autoComplete="off"
                spellCheck={false}
              />
              {busy && <span className="spinner" aria-hidden />}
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
                      className={cx('palette-hit', index === active && 'active')}
                      onMouseEnter={() => setActive(index)}
                      onClick={hit.run}
                    >
                      <span className="palette-icon" aria-hidden>{hit.icon}</span>
                      <span className="grow">
                        <b className="clamp-2">{hit.title}</b>
                        <small>{hit.meta}</small>
                      </span>
                      {hit.hint ? <span className="palette-hint">{hit.hint}</span> : <ArrowRight className="palette-go" size={15} />}
                    </button>
                  </div>
                );
              })}
              {!busy && query.trim().length >= 2 && !hits.length && (
                <p className="palette-empty">No matches. Try “arena”, “scheduling” or “joins”.</p>
              )}
            </div>

            <div className="palette-foot">
              <span><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> navigate</span>
              <span><kbd className="kbd">↵</kbd> open</span>
              <span><kbd className="kbd">Esc</kbd> close</span>
              <span><kbd className="kbd">⌘K</kbd> commands</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}


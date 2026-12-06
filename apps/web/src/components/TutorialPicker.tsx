/**
 * Tutorial picker (§7.1): universe tabs over GET /api/curriculum/:goal
 * (lazy + cached per goal), client search, rows grouped by module,
 * multi-select up to 3. Esc closes and returns focus to the attach button.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Search, X } from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet } from '../lib/api';
import { UNIVERSES, type UniverseId } from '../lib/theme';
import { cx } from '../lib/format';
import { MAX_TUTORIALS_PER_MESSAGE, type DeanTutorialRef } from '../lib/chatFiles';

type CurriculumTopic = { id: string; module: string; title: string; minutes: number };

export function TutorialPicker({ open, onClose, onConfirm, initialSelected }: {
  open: boolean;
  onClose: () => void;
  onConfirm: (tutorials: DeanTutorialRef[]) => void;
  initialSelected?: DeanTutorialRef[];
}) {
  const { goal } = useApp();
  const [tab, setTab] = useState<UniverseId>(goal);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<DeanTutorialRef[]>(initialSelected || []);
  const [cache, setCache] = useState<Record<string, CurriculumTopic[]>>({});
  const [loadingGoal, setLoadingGoal] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const restoreFocusTo = useRef<HTMLElement | null>(null);

  // Fresh selection + default tab (the active goal) every time it opens.
  useEffect(() => {
    if (!open) return undefined;
    setTab(goal);
    setSelected(initialSelected || []);
    setQuery('');
    restoreFocusTo.current = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => searchRef.current?.focus(), 30);
    return () => {
      window.clearTimeout(timer);
      restoreFocusTo.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || cache[tab]) return undefined;
    let alive = true;
    setLoadingGoal(tab);
    setLoadFailed(false);
    apiGet(`/api/curriculum/${encodeURIComponent(tab)}`)
      .then((data) => {
        if (!alive) return;
        setCache((prev) => ({ ...prev, [tab]: data.topics || [] }));
      })
      .catch(() => { if (alive) setLoadFailed(true); })
      .finally(() => { if (alive) setLoadingGoal(null); });
    return () => { alive = false; };
  }, [open, tab, cache, refreshTick]);

  // Esc closes; Tab stays inside the picker while it is open.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); return; }
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = [...panel.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
      )].filter((node) => node.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    // Capture phase: Esc closes the picker first, not the drawer behind it.
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const topics = cache[tab] || [];
  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? topics.filter((topic) => `${topic.title} ${topic.module}`.toLowerCase().includes(needle))
      : topics;
    const byModule = new Map<string, CurriculumTopic[]>();
    for (const topic of filtered) {
      const list = byModule.get(topic.module || 'Chapters') || [];
      list.push(topic);
      byModule.set(topic.module || 'Chapters', list);
    }
    return [...byModule.entries()];
  }, [topics, query]);

  const isSelected = (id: string) => selected.some((item) => item.topicId === id);
  const toggle = (topic: CurriculumTopic) => {
    setSelected((prev) => {
      if (prev.some((item) => item.topicId === topic.id)) {
        return prev.filter((item) => item.topicId !== topic.id);
      }
      if (prev.length >= MAX_TUTORIALS_PER_MESSAGE) return prev;
      return [...prev, { topicId: topic.id, title: topic.title, module: topic.module }];
    });
  };

  if (!open) return null;

  const loading = loadingGoal === tab && !cache[tab];

  return (
    <div className="tutorial-picker" ref={panelRef} role="dialog" aria-label="Attach a tutorial">
      <div className="tutorial-picker-head">
        <div className="tutorial-tabs" role="tablist" aria-label="Universe">
          {UNIVERSES.map((universe) => (
            <button
              key={universe.id}
              type="button"
              role="tab"
              aria-selected={tab === universe.id}
              className={cx('chip chip-sm tutorial-tab', tab === universe.id && 'active')}
              onClick={() => setTab(universe.id)}
            >
              {universe.short}
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close tutorial picker">
          <X size={14} />
        </button>
      </div>

      <div className="input-icon tutorial-search">
        <Search size={14} />
        <input
          ref={searchRef}
          className="input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
          placeholder="Search chapters…"
          aria-label="Search tutorials"
        />
      </div>

      <div className="tutorial-list">
        {loading && (
          <p className="muted tutorial-picker-note"><span className="spinner" aria-hidden /> Loading topics…</p>
        )}
        {!loading && loadFailed && (
          <p className="muted tutorial-picker-note">
            Those chapters could not be loaded.{' '}
            <button type="button" className="link" onClick={() => { setCache((prev) => { const next = { ...prev }; delete next[tab]; return next; }); setRefreshTick((tick) => tick + 1); }}>
              Retry
            </button>
          </p>
        )}
        {!loading && !loadFailed && !groups.length && (
          <p className="muted tutorial-picker-note">
            {query ? 'No topics match — try a shorter search.' : 'No topics here yet.'}
          </p>
        )}
        {groups.map(([module, items]) => (
          <div key={module} className="tutorial-group">
            <p className="tutorial-group-title">{module}</p>
            {items.map((topic) => {
              const chosen = isSelected(topic.id);
              const atCap = !chosen && selected.length >= MAX_TUTORIALS_PER_MESSAGE;
              return (
                <button
                  key={topic.id}
                  type="button"
                  className={cx('tutorial-row', chosen && 'selected')}
                  aria-pressed={chosen}
                  disabled={atCap}
                  onClick={() => toggle(topic)}
                >
                  <span className="tutorial-row-check" aria-hidden>{chosen ? <Check size={13} /> : null}</span>
                  <span className="tutorial-row-main">
                    <span className="tutorial-row-title">{topic.title}</span>
                    <small>{module}{topic.minutes ? ` · ${topic.minutes} min` : ''}</small>
                  </span>
                  <BookOpen size={13} aria-hidden />
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="tutorial-picker-foot">
        <small className="muted">
          {selected.length >= MAX_TUTORIALS_PER_MESSAGE
            ? `You can attach at most ${MAX_TUTORIALS_PER_MESSAGE} tutorials.`
            : `${selected.length} of ${MAX_TUTORIALS_PER_MESSAGE} attached`}
        </small>
        <span className="tutorial-picker-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!selected.length}
            onClick={() => { onConfirm(selected); onClose(); }}
          >
            Attach
          </button>
        </span>
      </div>
    </div>
  );
}

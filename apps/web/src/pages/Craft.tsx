/**
 * Craft — the Read | Build workspace.
 *
 * Read merges the three streams (public feed, jobs, personal Field Notes) into
 * one editorial edition: temporal buckets, a filter rail, save / less-like /
 * undo, natural-language instructions, and a responsive reader. Build stages a
 * blueprint from any card and runs the code the article already carries.
 *
 * Guests read the public streams for free; only personalized writes raise the
 * existing sign-in sheet. Nothing here is a "sign in to read" wall.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, RefreshCw, Sparkles } from 'lucide-react';
import { useApp } from '../app/store';
import { apiGet, apiPost, apiPut, MODEL_TIMEOUT_MS } from '../lib/api';
import { cx, newIdempotencyKey } from '../lib/format';
import { universeById } from '../lib/theme';
import { Button, Empty, useToast } from '../components/primitives';
import { CraftHeader, type CraftMode } from '../components/CraftHeader';
import { FeedCard } from '../features/craft/read/FeedCard';
import { FeedInstructionsModal } from '../features/craft/read/FeedInstructionsModal';
import { ArticleReaderSheet } from '../features/craft/read/ArticleReaderSheet';
import { BuildStudio, type BuildPlanStep, type StarterAskContext } from '../features/craft/build/BuildStudio';
import { BuildHome } from '../features/craft/build/BuildHome';
import { BuildWorkspace } from '../features/craft/build/BuildWorkspace';
import { usePullToRefresh } from '../features/craft/read/usePullToRefresh';
import {
  articleCard, feedCard, groupByBucket, isRenderableCard, jobCard, matchesFilter, savedCard, sortCards,
  type CraftCard, type CraftFilterId,
} from '../features/craft/read/model';

type StreamCache = {
  feed: CraftCard[];
  jobs: CraftCard[];
  fieldNotes: CraftCard[];
  nextFeed: string | null;
  nextJobs: string | null;
  savedAt: number;
};

const CACHE_TTL_MS = 5 * 60_000;
const BUILD_KEY = 'eduswarm.craft.build';

/** The open project survives hopping to Ask and back (or a reload). */
function readBuildCard(): CraftCard | null {
  try {
    const raw = sessionStorage.getItem(BUILD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && typeof parsed.id === 'string' ? parsed as CraftCard : null;
  } catch { return null; }
}
function rememberBuildCard(card: CraftCard | null): void {
  try {
    if (card) sessionStorage.setItem(BUILD_KEY, JSON.stringify(card));
    else sessionStorage.removeItem(BUILD_KEY);
  } catch { /* private mode */ }
}
const STREAMS = new Map<string, StreamCache>();
// Owner-scoped: a shared browser must never paint one account's Field Notes or
// instructions for another. Guests get their own throwaway namespace.
const instructionsKey = (goal: string, owner: string) => `eduswarm.craft.instructions.${owner}.${goal}`;

function cachedInstructions(goal: string, owner: string): string {
  try { return localStorage.getItem(instructionsKey(goal, owner)) || ''; } catch { return ''; }
}
function rememberInstructions(goal: string, owner: string, value: string): void {
  try { localStorage.setItem(instructionsKey(goal, owner), value); } catch { /* private mode */ }
}

function mergeUnique(previous: CraftCard[], incoming: CraftCard[]): CraftCard[] {
  const map = new Map(previous.map((item) => [item.id, item]));
  for (const item of incoming) if (!map.has(item.id)) map.set(item.id, item);
  return [...map.values()];
}

function applySavedTo(items: CraftCard[], id: string, saved: boolean): CraftCard[] {
  return items.map((item) => (item.id === id ? { ...item, saved } : item));
}

export function Craft() {
  const {
    guest, guestNote, goal, topics, requireAccount, openChat, openSignIn, user,
    setImmersive, navigate,
  } = useApp();
  const { toast } = useToast();
  const universe = universeById(goal);

  const [mode, setMode] = useState<CraftMode>(() => (readBuildCard() ? 'build' : 'read'));
  const [filter, setFilter] = useState<CraftFilterId>('all');
  const [feed, setFeed] = useState<CraftCard[]>([]);
  const [jobs, setJobs] = useState<CraftCard[]>([]);
  const [fieldNotes, setFieldNotes] = useState<CraftCard[]>([]);
  const [savedCards, setSavedCards] = useState<CraftCard[]>([]);
  const [nextFeed, setNextFeed] = useState<string | null>(null);
  const [nextJobs, setNextJobs] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);
  const [error, setError] = useState('');
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [collapsing, setCollapsing] = useState<Set<string>>(new Set());
  const [reader, setReader] = useState<CraftCard | null>(null);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const ownerKey = guest ? 'guest' : (user?.id || 'anon');
  const [instructions, setInstructions] = useState(() => cachedInstructions(goal, ownerKey));
  const [savingInstructions, setSavingInstructions] = useState(false);
  const [instructionsError, setInstructionsError] = useState('');
  const [buildCard, setBuildCard] = useState<CraftCard | null>(() => readBuildCard());
  const [buildHomeOpen, setBuildHomeOpen] = useState(false);
  const [buildWorkspaceId, setBuildWorkspaceId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const requestSeq = useRef(0);
  const loadAbort = useRef<AbortController | null>(null);
  const collapseTimers = useRef(new Map<string, number>());
  const saveInFlight = useRef(new Set<string>());
  // Latest stream rows for the loader: keeps `load` stable across card updates
  // instead of capturing a stale render.
  const streamRows = useRef({ feed, jobs, fieldNotes });
  streamRows.current = { feed, jobs, fieldNotes };

  useEffect(() => () => {
    collapseTimers.current.forEach((timer) => window.clearTimeout(timer));
    loadAbort.current?.abort();
  }, []);
  useEffect(() => { rememberBuildCard(buildCard); }, [buildCard]);

  // Cross-surface "Build This": Source cards (and other surfaces) dispatch
  // this event; the Craft build mode opens with the matching card.
  // Phase 2 focus immersion: the Build home/workspace hide the sidebar rail
  // and dock so the three-pane cockpit owns the screen.
  useEffect(() => {
    setImmersive(mode === 'build');
    return () => { setImmersive(false); };
  }, [mode, setImmersive]);

  const cardsRef = useRef<CraftCard[] | null>(null);
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as { sourceId?: string; id?: string } | undefined;
      const id = detail?.sourceId || detail?.id;
      if (!id) return;
      setMode('build');
      setBuildHomeOpen(true);
      setBuildCard((prev) => prev ?? ((cardsRef.current || []).find((card) => card.id === id)) ?? null);
    };
    window.addEventListener('eduswarm:build-this', handler);
    return () => { window.removeEventListener('eduswarm:build-this', handler); };
  }, []);
  useEffect(() => { setInstructions(cachedInstructions(goal, ownerKey)); }, [goal, ownerKey]);

  /* ------------------------------------------------------------- loading */

  const load = useCallback(async (opts: { silent?: boolean } = {}) => {
    // A newer filter/goal supersedes the in-flight request: abort it so a
    // slow edition cannot hold the socket open after the user moved on.
    loadAbort.current?.abort();
    const controller = new AbortController();
    loadAbort.current = controller;
    const seq = ++requestSeq.current;
    const get = (path: string) => apiGet(path, { signal: controller.signal });
    const cacheKey = `${ownerKey}:${goal}:${filter}`;
    const cached = STREAMS.get(cacheKey);
    if (cached && !opts.silent && Date.now() - cached.savedAt < CACHE_TTL_MS) {
      setFeed(cached.feed);
      setJobs(cached.jobs);
      setFieldNotes(cached.fieldNotes);
      setNextFeed(cached.nextFeed);
      setNextJobs(cached.nextJobs);
      setLoading(false);
    } else if (!opts.silent) {
      setLoading(true);
    }
    setError('');

    if (filter === 'saved') {
      if (guest) { setLoading(false); return; }
      try {
        const data = await get(`/api/craft/read/saved?goal=${encodeURIComponent(goal)}`);
        if (seq !== requestSeq.current) return;
        setSavedCards((data.items || []).map(savedCard));
      } catch (caught: any) {
        if (seq === requestSeq.current) setError(String(caught?.message || 'Your saved edition could not be loaded.'));
      } finally {
        if (seq === requestSeq.current) setLoading(false);
      }
      return;
    }

    const params = new URLSearchParams({ limit: '30', goal });
    const tasks: Array<Promise<unknown>> = [
      get(`/api/craft/read/feed?${params.toString()}`),
      get(`/api/craft/read/jobs?${params.toString()}`),
      guest ? Promise.resolve(null) : get(`/api/craft/read/field-notes?limit=20&goal=${encodeURIComponent(goal)}`),
    ];
    const [feedResult, jobsResult, notesResult] = await Promise.allSettled(tasks);
    if (seq !== requestSeq.current) return;

    let failed = false;
    let nextFeedValue: string | null = cached?.nextFeed || null;
    let nextJobsValue: string | null = cached?.nextJobs || null;
    let nextFeedCards: CraftCard[] | null = null;
    let nextJobCards: CraftCard[] | null = null;
    let nextNotes: CraftCard[] | null = null;

    if (feedResult.status === 'fulfilled') {
      const data = (feedResult.value as any) || {};
      nextFeedCards = (data.items || []).map(feedCard);
      nextFeedValue = data.nextCursor || null;
    } else failed = true;
    if (jobsResult.status === 'fulfilled') {
      const data = (jobsResult.value as any) || {};
      nextJobCards = (data.items || []).map(jobCard);
      nextJobsValue = data.nextCursor || null;
    } else failed = true;
    if (notesResult.status === 'fulfilled' && notesResult.value) {
      nextNotes = ((notesResult.value as any).items || []).map(articleCard);
    }

    if (nextFeedCards) { setFeed(nextFeedCards); setNextFeed(nextFeedValue); }
    if (nextJobCards) { setJobs(nextJobCards); setNextJobs(nextJobsValue); }
    if (nextNotes) setFieldNotes(nextNotes);
    if (nextFeedCards && nextJobCards) {
      if (!STREAMS.has(cacheKey) && STREAMS.size >= 24) {
        const oldest = STREAMS.keys().next().value;
        if (oldest) STREAMS.delete(oldest);
      }
      STREAMS.set(cacheKey, {
        feed: nextFeedCards,
        jobs: nextJobCards,
        fieldNotes: nextNotes || streamRows.current.fieldNotes,
        nextFeed: nextFeedValue,
        nextJobs: nextJobsValue,
        savedAt: Date.now(),
      });
    }
    if (failed && !streamRows.current.feed.length && !streamRows.current.jobs.length) {
      setError('The edition could not be reached. Check your connection and retry.');
    }
    setLoading(false);
  }, [filter, goal, guest, ownerKey]);

  useEffect(() => { void load({}); }, [load]);

  const refresh = useCallback(async () => {
    await load({ silent: true });
  }, [load]);

  const { pull, refreshing, threshold } = usePullToRefresh(
    refresh,
    mode === 'read' && !reader && !instructionsOpen,
  );

  const loadMore = async () => {
    if (loadingMoreRef.current || (!nextFeed && !nextJobs)) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({ limit: '30', goal });
      const [feedPage, jobsPage] = await Promise.all([
        nextFeed ? apiGet(`/api/craft/read/feed?${params.toString()}&cursor=${encodeURIComponent(nextFeed)}`) : null,
        nextJobs ? apiGet(`/api/craft/read/jobs?${params.toString()}&cursor=${encodeURIComponent(nextJobs)}`) : null,
      ]);
      if (feedPage) {
        setFeed((prev) => mergeUnique(prev, (feedPage.items || []).map(feedCard)));
        setNextFeed(feedPage.nextCursor || null);
      }
      if (jobsPage) {
        setJobs((prev) => mergeUnique(prev, (jobsPage.items || []).map(jobCard)));
        setNextJobs(jobsPage.nextCursor || null);
      }
    } catch (caught: any) {
      toast({ text: String(caught?.message || 'Could not load more of the edition.'), tone: 'error' });
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  };

  /* ------------------------------------------------------------ actions */

  const applySaved = useCallback((id: string, saved: boolean) => {
    setFeed((prev) => applySavedTo(prev, id, saved));
    setJobs((prev) => applySavedTo(prev, id, saved));
    setFieldNotes((prev) => applySavedTo(prev, id, saved));
    setSavedCards((prev) => (saved
      ? prev.map((item) => (item.id === id ? { ...item, saved } : item))
      : prev.filter((item) => item.id !== id)));
    setReader((prev) => (prev && prev.id === id ? { ...prev, saved } : prev));
    setBuildCard((prev) => (prev && prev.id === id ? { ...prev, saved } : prev));
  }, []);

  const toggleSave = async (card: CraftCard) => {
    if (!requireAccount()) return;
    if (saveInFlight.current.has(card.id)) return;
    saveInFlight.current.add(card.id);
    const next = !card.saved;
    applySaved(card.id, next);
    if (next && filter === 'saved') {
      setSavedCards((prev) => (prev.some((item) => item.id === card.id) ? prev : [{ ...card, saved: true }, ...prev]));
    }
    try {
      await apiPost('/api/craft/read/feedback', { signal: next ? 'save' : 'unsave', itemId: card.id, goal }, {
        headers: { 'Idempotency-Key': newIdempotencyKey('craft-save') },
      });
    } catch (caught: any) {
      applySaved(card.id, !next);
      if (!next && filter === 'saved') {
        // The card was filtered out optimistically; put it back on rollback.
        setSavedCards((prev) => (prev.some((item) => item.id === card.id) ? prev : [{ ...card, saved: true }, ...prev]));
      }
      toast({ text: String(caught?.message || 'That save could not be updated.'), tone: 'error' });
    } finally {
      saveInFlight.current.delete(card.id);
    }
  };

  const undoHide = (card: CraftCard) => {
    const timer = collapseTimers.current.get(card.id);
    if (timer) { window.clearTimeout(timer); collapseTimers.current.delete(card.id); }
    setCollapsing((prev) => { const next = new Set(prev); next.delete(card.id); return next; });
    setHidden((prev) => { const next = new Set(prev); next.delete(card.id); return next; });
    void apiPost('/api/craft/read/feedback', { signal: 'more', itemId: card.id, goal }, {
      headers: { 'Idempotency-Key': newIdempotencyKey('craft-undo') },
    }).catch(() => undefined);
  };

  /** Returns false when a guest must sign in first (the card stays put). */
  const hideCard = (card: CraftCard): boolean => {
    if (!requireAccount()) return false;
    setCollapsing((prev) => new Set(prev).add(card.id));
    const timer = window.setTimeout(() => {
      collapseTimers.current.delete(card.id);
      setCollapsing((prev) => { const next = new Set(prev); next.delete(card.id); return next; });
      setHidden((prev) => new Set(prev).add(card.id));
    }, 260);
    collapseTimers.current.set(card.id, timer);
    void apiPost('/api/craft/read/feedback', { signal: 'less', itemId: card.id, goal }, {
      headers: { 'Idempotency-Key': newIdempotencyKey('craft-less') },
    }).catch(() => undefined);
    toast({
      text: 'Fewer cards like this',
      durationMs: 6000,
      action: { label: 'Undo', onClick: () => undoHide(card) },
    });
    return true;
  };

  const openInstructions = () => {
    if (!requireAccount()) return;
    setInstructionsError('');
    setInstructionsOpen(true);
  };

  const saveInstructions = async (text: string) => {
    if (!requireAccount()) return;
    setSavingInstructions(true);
    setInstructionsError('');
    try {
      const result = await apiPut('/api/craft/read/instructions', { instructions: text, goal }, {
        headers: { 'Idempotency-Key': newIdempotencyKey('craft-instructions') },
      });
      const stored = String(result?.instructions ?? text);
      setInstructions(stored);
      rememberInstructions(goal, ownerKey, stored);
      setInstructionsOpen(false);
      toast({ text: 'Feed instructions saved', tone: 'success' });
      await load({ silent: true });
    } catch (caught: any) {
      setInstructionsError(String(caught?.message || 'Your instructions could not be saved.'));
    } finally {
      setSavingInstructions(false);
    }
  };

  const generateFieldNote = async () => {
    if (!requireAccount() || generating) return;
    setGenerating(true);
    try {
      const result = await apiPost('/api/craft/read/field-notes', { goal, depth: 'standard' }, {
        headers: { 'Idempotency-Key': newIdempotencyKey('craft-note') },
        timeoutMs: MODEL_TIMEOUT_MS,
      });
      const article = result?.article ? articleCard(result.article) : null;
      if (article) {
        setFieldNotes((prev) => [article, ...prev.filter((item) => item.id !== article.id)]);
        setReader(article);
        toast({
          text: result?.created ? 'Your Field Note is ready' : result?.reason === 'exists' ? 'Today’s Field Note is ready' : 'Field Note queued',
          tone: 'success',
        });
      }
    } catch (caught: any) {
      toast({ text: String(caught?.message || 'The Field Note could not be written.'), tone: 'error' });
    } finally {
      setGenerating(false);
    }
  };

  const discuss = (card: CraftCard) => {
    setReader(null);
    const passage = (card.content || card.summary || '').slice(0, 1200);
    openChat({
      passage: passage || undefined,
      craft: {
        source: 'craft',
        itemId: card.id,
        kind: card.kind,
        title: card.title,
        summary: card.summary.slice(0, 600),
        url: card.url,
        tags: card.tags.slice(0, 8),
      },
    });
  };

  const openBuild = (card: CraftCard) => {
    setReader(null);
    if (guest) { openSignIn(true); return; }
    setBuildCard(card);
    setMode('build');
    window.scrollTo({ top: 0, behavior: 'smooth' as ScrollBehavior });
  };

  /** A build step as companion context: the step, its code and its checkpoint. */
  const askBuildStep = (card: CraftCard, step: BuildPlanStep, index: number) => {
    const passage = [
      `Build step ${index + 1}: ${step.title}`,
      step.why ? `Why: ${step.why}` : '',
      `Task: ${step.task}`,
      step.code ? `Code:\n${step.code.slice(0, 900)}` : '',
      step.checkpoint ? `Checkpoint: ${step.checkpoint}` : '',
    ].filter(Boolean).join('\n').slice(0, 1800);
    openChat({
      passage,
      craft: {
        source: 'craft',
        itemId: card.id,
        kind: 'build',
        title: `Build: ${card.title}`,
        summary: step.title.slice(0, 600),
        url: card.url,
        tags: card.tags.slice(0, 8),
      },
    });
  };

  /** Starter workbench handoff: active file, code and the last failure. */
  const askStarterBuild = (context: StarterAskContext) => {
    const passage = [
      `Starter build: ${context.title}`,
      `Active file: ${context.file}`,
      context.code ? `Code:\n${context.code.slice(0, 1200)}` : '',
      context.error ? `Error traceback:\n${context.error.slice(0, 800)}` : '',
      context.output ? `Last output:\n${context.output.slice(0, 600)}` : '',
    ].filter(Boolean).join('\n').slice(0, 2000);
    openChat({
      passage,
      craft: {
        source: 'craft',
        itemId: context.id,
        kind: 'build',
        title: `Build: ${context.title}`,
        summary: `Starter help · ${context.file}`.slice(0, 600),
        tags: ['starter', 'build'],
      },
    });
  };

  /* -------------------------------------------------------------- render */

  const cards = useMemo(() => {
    const source = filter === 'saved'
      ? savedCards
      : [...fieldNotes, ...feed, ...jobs].filter((card) => matchesFilter(card, filter));
    return sortCards(source).filter((card) => !hidden.has(card.id) && isRenderableCard(card));
  }, [feed, fieldNotes, jobs, savedCards, filter, hidden]);

  cardsRef.current = cards;

  const groups = useMemo(() => groupByBucket(cards), [cards]);
  const gated = guest && (filter === 'field_notes' || filter === 'saved');
  const showGenerateStrip = !guest && filter === 'field_notes';

  return (
    <div className="page craft-page">
      <h1 className="sr-only">Craft · {universe.title}</h1>
      <CraftHeader
        mode={mode}
        onModeChange={setMode}
        worldName={universe.title}
        onOpenInstructions={openInstructions}
        filter={filter}
        onFilterChange={setFilter}
        guest={guest}
      />

      {mode === 'read' ? (
        <>
          <div
            className={cx('craft-pull', refreshing && 'is-refreshing')}
            hidden={!pull && !refreshing}
            style={{ height: refreshing ? threshold : pull }}
            aria-hidden={!pull && !refreshing}
          >
            <RefreshCw size={16} style={{ transform: `rotate(${refreshing ? 360 : pull * 4}deg)` }} className={refreshing ? 'craft-pull-spin' : undefined} />
            <span>{refreshing ? 'Refreshing…' : pull >= threshold ? 'Release to refresh' : 'Pull to refresh'}</span>
          </div>

          {guest && !guestNote && (
            <div className="craft-guest-strip">
              <Compass size={15} aria-hidden />
              <p><b>Reading is free.</b> Sign in to save cards, tune the edition and take a card to your companion.</p>
              <Button size="sm" variant="secondary" onClick={() => openSignIn(true)}>Sign in</Button>
            </div>
          )}

          {error && (
            <div className="craft-error" role="alert">
              <span>{error}</span>
              <Button size="sm" variant="secondary" onClick={() => void load({})}>Retry</Button>
            </div>
          )}

          {showGenerateStrip && (
            <div className="craft-generate-strip">
              <div>
                <b><Sparkles size={14} aria-hidden /> Today’s Field Note</b>
                <small>A briefing written from your progress, mistakes and the current world.</small>
              </div>
              <Button size="sm" onClick={() => void generateFieldNote()} disabled={generating}>
                {generating ? 'Writing…' : 'Generate'}
              </Button>
            </div>
          )}

          {gated ? (
            <Empty
              icon={<Compass size={26} />}
              title={filter === 'saved' ? 'Sign in to keep your shelf' : 'Field Notes are written for you'}
              text={filter === 'saved'
                ? 'Saves stay with your account across devices. The public edition stays open without one.'
                : 'Field Notes turn your progress, mistakes and world into a short briefing. Reading the public edition is free without an account.'}
              action={<Button size="sm" onClick={() => openSignIn(true)}>Sign in free</Button>}
            />
          ) : loading && !cards.length ? (
            <div className="craft-skeleton-list" role="status" aria-label="Loading the edition">
              {[0, 1, 2].map((index) => (
                <div className="craft-skeleton-card" key={index}>
                  <div className="sk-line sk-w-30" />
                  <div className="sk-line sk-w-90" />
                  <div className="sk-line sk-w-70" />
                  <div className="sk-line sk-w-40" />
                </div>
              ))}
            </div>
          ) : !cards.length ? (
            <Empty
              icon={filter === 'jobs' ? <Compass size={26} /> : <Sparkles size={26} />}
              title={
                filter === 'jobs' ? 'No open roles in this world yet'
                  : filter === 'field_notes' ? 'Your first Field Note is one tap away'
                    : filter === 'saved' ? 'Nothing saved yet'
                      : 'The edition is being assembled'
              }
              text={
                filter === 'jobs' ? 'Job sources refresh on their own schedule. Check back after the next sweep.'
                  : filter === 'field_notes' ? 'Generate today’s note above and it will land here, written from your live progress.'
                    : filter === 'saved' ? 'Tap the bookmark on any card and it waits here.'
                      : 'Fresh reading lands as sources publish. Pull to refresh or try again in a moment.'
              }
              action={!guest && filter === 'field_notes'
                ? <Button size="sm" onClick={() => void generateFieldNote()} disabled={generating}>{generating ? 'Writing…' : 'Generate a Field Note'}</Button>
                : <Button size="sm" variant="secondary" onClick={() => void refresh()}>Refresh</Button>}
            />
          ) : (
            <div className="craft-feed">
              {groups.map((group) => (
                <section className="craft-bucket" key={group.bucket} aria-label={group.bucket}>
                  <h2 className="craft-bucket-title"><span>{group.bucket}</span><i>{group.items.length}</i></h2>
                  {group.items.map((card) => (
                    <FeedCard
                      key={card.id}
                      card={card}
                      topics={topics}
                      universeTitle={universe.title}
                      onOpen={setReader}
                      onSave={(target) => void toggleSave(target)}
                      onLess={hideCard}
                      onDiscuss={discuss}
                      onBuild={openBuild}
                    />
                  ))}
                </section>
              ))}
              {(nextFeed || nextJobs) && filter !== 'saved' && (
                <div className="craft-more">
                  <Button variant="secondary" size="sm" onClick={() => void loadMore()} disabled={loadingMore}>
                    {loadingMore ? 'Loading…' : 'Load more of the edition'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      ) : buildWorkspaceId ? (
        <BuildWorkspace
          projectId={buildWorkspaceId}
          onBack={() => setBuildWorkspaceId(null)}
        />
      ) : buildCard ? (
        <BuildStudio
          cards={[...feed, ...fieldNotes]}
          card={buildCard}
          goal={goal}
          guest={guest}
          onSelect={setBuildCard}
          onClear={() => setBuildCard(null)}
          onOpenRead={(target) => { setMode('read'); setReader(target); }}
          onAskStep={askBuildStep}
          onAskStarter={askStarterBuild}
          ownerKey={user?.id || 'guest'}
          onSignIn={() => openSignIn(true)}
        />
      ) : (
        <BuildHome
          goal={goal}
          onOpenWorkspace={(id) => { setBuildHomeOpen(false); setBuildWorkspaceId(id); }}
          onOpenProfile={() => navigate('profile')}
        />
      )}

      <ArticleReaderSheet
        card={reader}
        saved={Boolean(reader?.saved)}
        onClose={() => setReader(null)}
        onSave={(card) => void toggleSave(card)}
        onDiscuss={discuss}
        onBuild={openBuild}
      />

      <FeedInstructionsModal
        open={instructionsOpen}
        initialValue={instructions}
        saving={savingInstructions}
        error={instructionsError}
        goalLabel={universe.title}
        onClose={() => setInstructionsOpen(false)}
        onSave={(text) => void saveInstructions(text)}
      />
    </div>
  );
}

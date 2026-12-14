/**
 * Discover — finite personalized editions (For You), people/places you follow,
 * your saved library, and open-ended Explore. Warm reads come from the last
 * built edition; refresh is an explicit bounded run that is polled to done.
 * Provider coverage states (ok/failed/not_configured) are shown honestly.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark, Compass, ExternalLink, History, Library, RefreshCw, Search, ShieldAlert, SlidersHorizontal, Sparkles, Trash2, Users, WifiOff,
} from 'lucide-react';
import { buildSubjects } from '../components/SubjectShelf';
import { SubjectIcon } from '../components/SubjectIcon';
import { useApp } from '../app/store';
import { ApiError, MODEL_TIMEOUT_MS, apiDelete, apiGet, apiPost } from '../lib/api';
import { migrateLegacySaves } from '../lib/discoverMigration';
import { humanDate, newIdempotencyKey, safeExternalHref, timeAgo } from '../lib/format';
import { haptic } from '../lib/haptics';
import { loadDiscoverSnapshot, saveDiscoverSnapshot } from '../lib/offline';
import { universeById } from '../lib/theme';
import { Tabs } from '../motion/primitives';
import { Banner, Button, Card, Empty, Skeleton, useToast } from '../components/primitives';
import { FeedCard } from '../components/discover/FeedCard';
import { PreferencesPanel } from '../components/discover/PreferencesPanel';
import type {
  DiscoverSnapshot, ExplainCacheEntry, ExploreResponse, FeedCard as FeedCardData, FeedResponse, FollowingResponse,
  SavedItem, StoredEdition, StoredFollow, StoredRun,
} from '../components/discover/types';

type Tab = 'for-you' | 'following' | 'saved' | 'explore';
type ReadyFeed = Extract<FeedResponse, { status: 'ready' | 'stale' }>;

const PROVIDER_LABEL: Record<string, string> = {
  curated: 'Curated catalog', rss: 'RSS feeds', github: 'GitHub', arxiv: 'arXiv',
  youtube: 'YouTube', search: 'Web search',
};

const POLL_CAP_MS = 150_000;

function coveragePillClass(status: string): string {
  if (status === 'ok') return 'pill pill-success';
  if (status === 'failed' || status === 'quota') return 'pill pill-warning';
  return 'pill';
}

function coverageLabel(status: string): string {
  if (status === 'ok') return 'connected';
  if (status === 'failed') return 'unavailable';
  if (status === 'quota') return 'quota reached';
  return 'not configured';
}

function insertAt<T>(list: T[], item: T, index: number): T[] {
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

export function Discover() {
  const { goal, guest, user, openSignIn, navigate, topics, completed, mastery } = useApp();
  const { toast } = useToast();
  const universe = universeById(goal);
  const subjects = buildSubjects(topics, completed, mastery);
  const [tab, setTab] = useState<Tab>('for-you');
  const [showPrefs, setShowPrefs] = useState(false);

  // ---- For You edition state
  const [edition, setEdition] = useState<StoredEdition | null>(null);
  const [cards, setCards] = useState<FeedCardData[]>([]);
  const [feedState, setFeedState] = useState<'loading' | 'building' | 'ready' | 'error' | 'auth'>('loading');
  const [feedError, setFeedError] = useState('');
  const [offlineSnapshot, setOfflineSnapshot] = useState<DiscoverSnapshot | null>(null);
  const [freshness, setFreshness] = useState<ReadyFeed['freshness'] | null>(null);
  const [feedCursor, setFeedCursor] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [runNote, setRunNote] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [migrationNotice, setMigrationNotice] = useState<{ tone: 'success' | 'warning'; text: string; canRetry: boolean } | null>(null);
  const [announcer, setAnnouncer] = useState('');
  const [explainCache, setExplainCache] = useState<Map<string, ExplainCacheEntry>>(new Map());

  // ---- Saved / following / explore state
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [savedIds, setSavedIds] = useState<ReadonlySet<string>>(new Set());
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedError, setSavedError] = useState('');
  const [savedCursor, setSavedCursor] = useState<string | null>(null);
  const [savedOffline, setSavedOffline] = useState(false);

  const [followingItems, setFollowingItems] = useState<FeedCardData[]>([]);
  const [follows, setFollows] = useState<StoredFollow[]>([]);
  const [followingLoading, setFollowingLoading] = useState(false);
  const [followingError, setFollowingError] = useState('');

  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreItems, setExploreItems] = useState<FeedCardData[] | null>(null);
  const [exploreCoverage, setExploreCoverage] = useState<Record<string, string> | null>(null);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [exploreError, setExploreError] = useState('');

  const pollTimer = useRef<number | undefined>(undefined);
  const pollingRun = useRef<string | null>(null);
  const migratedRef = useRef(false);
  const feedRef = useRef<ReadyFeed | null>(null);
  const savedRef = useRef<SavedItem[] | null>(null);
  const ownerRef = useRef<string | undefined>(user?.id);
  ownerRef.current = user?.id;
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const busyRef = useRef<Set<string>>(new Set());
  const announceTimer = useRef<number | undefined>(undefined);

  const announce = useCallback((message: string) => {
    window.clearTimeout(announceTimer.current);
    setAnnouncer('');
    announceTimer.current = window.setTimeout(() => setAnnouncer(message), 30);
  }, []);

  /** Stable focus target after the focused control unmounts (hide/remove/mute). */
  const focusHeading = useCallback(() => {
    window.requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: false }));
  }, []);

  const cacheExplain = useCallback((candidateId: string, entry: ExplainCacheEntry) => {
    setExplainCache((prev) => {
      const next = new Map(prev);
      next.set(candidateId, entry);
      return next;
    });
  }, []);

  const persistSnapshot = useCallback((feed: ReadyFeed | null, saved: SavedItem[] | null) => {
    if (feed) feedRef.current = feed;
    if (saved) savedRef.current = saved;
    if (!ownerRef.current) return;
    if (!feedRef.current && !savedRef.current) return;
    void saveDiscoverSnapshot({
      ownerId: ownerRef.current,
      feed: feedRef.current,
      saved: savedRef.current,
      savedAt: Date.now(),
    } satisfies DiscoverSnapshot, ownerRef.current);
  }, []);

  // Complete saved-id set (server-side cap), used for badges/button states.
  const loadSavedIds = useCallback(async () => {
    try {
      const data = (await apiGet('/api/discover/saved?fields=ids')) as { ids: string[] };
      setSavedIds(new Set((data.ids || []).filter((id) => typeof id === 'string')));
    } catch { /* button states reconcile on the next successful load */ }
  }, []);

  const loadSaved = useCallback(async (cursor?: string | null) => {
    if (busyRef.current.has('saved-load')) return [];
    busyRef.current.add('saved-load');
    setSavedLoading(true);
    setSavedError('');
    try {
      const path = cursor
        ? `/api/discover/saved?limit=30&cursor=${encodeURIComponent(cursor)}`
        : '/api/discover/saved?limit=30';
      const data = (await apiGet(path)) as { items: SavedItem[]; nextCursor: string | null };
      const items = data.items || [];
      setSavedOffline(false);
      setSavedItems((prev) => (cursor ? [...prev, ...items] : items));
      setSavedCursor(data.nextCursor || null);
      savedRef.current = cursor ? [...(savedRef.current || []), ...items] : items;
      persistSnapshot(null, savedRef.current);
      return items;
    } catch (e) {
      setSavedError((e as Error)?.message || 'Saved items could not be loaded.');
      // Offline: render the owner-checked IDB snapshot with an honest banner.
      if (!cursor) {
        const snap = await loadDiscoverSnapshot<DiscoverSnapshot>(ownerRef.current || 'guest').catch(() => null);
        if (snap?.saved && snap.ownerId && snap.ownerId === ownerRef.current) {
          setSavedItems(snap.saved);
          setSavedCursor(null);
          setSavedOffline(true);
        }
      }
      return [];
    } finally {
      busyRef.current.delete('saved-load');
      setSavedLoading(false);
    }
  }, [persistSnapshot]);

  // ------------------------------------------------------------ feed + runs

  const stopPolling = useCallback(() => {
    window.clearTimeout(pollTimer.current);
    pollingRun.current = null;
    setRunId(null);
    setRefreshing(false);
  }, []);

  const loadFeed = useCallback(async (cursor?: string | null) => {
    try {
      const path = cursor
        ? `/api/discover/feed?view=for-you&cursor=${encodeURIComponent(cursor)}`
        : '/api/discover/feed?view=for-you';
      const data = (await apiGet(path)) as FeedResponse;
      if (data.status === 'building') {
        setFeedState((prev) => (prev === 'ready' ? prev : 'building'));
        setRunNote('Building your edition…');
        return data.runId;
      }
      if (data.status === 'failed') {
        setFeedError('The last build did not finish. Press Refresh to try again.');
        setFeedState('error');
        setRunNote('');
        return null;
      }
      setEdition(data.edition);
      setCards(data.cards || []);
      setFreshness(data.freshness || null);
      setFeedCursor(data.nextCursor || null);
      setFeedState('ready');
      setFeedError('');
      setRunNote(data.status === 'stale' && data.runId ? 'Showing previous edition — refreshing in the background.' : '');
      setOfflineSnapshot(null);
      feedRef.current = data;
      persistSnapshot(data, null);
      return data.runId || null;
    } catch (e) {
      const err = e as ApiError;
      if (err?.status === 401) { stopPolling(); setFeedState('auth'); return null; }
      // Network/server failure with a snapshot: render the last edition offline.
      const snap = await loadDiscoverSnapshot<DiscoverSnapshot>(ownerRef.current || 'guest').catch(() => null);
      if (snap?.feed && snap.ownerId && snap.ownerId === ownerRef.current) {
        setOfflineSnapshot(snap);
        setEdition(snap.feed.edition);
        setCards(snap.feed.cards || []);
        setFreshness(snap.feed.freshness || null);
        setFeedCursor(snap.feed.nextCursor || null);
        setFeedState('ready');
        return null;
      }
      setFeedError(err?.message || 'Your edition could not be loaded — please retry.');
      setFeedState('error');
      return null;
    }
  }, [persistSnapshot, stopPolling]);

  const loadFeedRef = useRef(loadFeed);
  loadFeedRef.current = loadFeed;

  const startPolling = useCallback((id: string) => {
    if (!id || pollingRun.current === id) return;
    stopPolling();
    pollingRun.current = id;
    setRunId(id);
    setRefreshing(true);
    let startedAt = Date.now();
    let delay = 2000;
    const tick = async () => {
      if (pollingRun.current !== id) return;
      // Hidden tabs pause polling (M7): skip this tick without burning the
      // cap — push the deadline out by the wait and try again shortly.
      if (typeof document !== 'undefined' && document.hidden) {
        startedAt += 2000;
        pollTimer.current = window.setTimeout(() => void tick(), 2000);
        return;
      }
      if (Date.now() - startedAt > POLL_CAP_MS) {
        stopPolling();
        setRunNote('Still building in the background — press Refresh to check again.');
        return;
      }
      try {
        const run = (await apiGet(`/api/discover/runs/${encodeURIComponent(id)}`)) as StoredRun;
        if (pollingRun.current !== id) return;
        if (run.status === 'completed') {
          stopPolling();
          setRunNote('');
          const nextRun = await loadFeedRef.current();
          if (nextRun) startPolling(nextRun);
          return;
        }
        if (run.status === 'failed' || run.status === 'cancelled') {
          stopPolling();
          setRunNote('');
          setFeedError('The last refresh did not finish. Your previous edition stays available — try Refresh again.');
          setFeedState((prev) => (prev === 'ready' ? prev : 'error'));
          return;
        }
        setRunNote('Building your edition…');
      } catch (e) {
        if (pollingRun.current !== id) return;
        const status = (e as ApiError)?.status;
        if (status === 401) {
          stopPolling();
          setRunNote('Your session expired — sign in again, then press Refresh.');
          setFeedState((prev) => (prev === 'ready' ? prev : 'auth'));
          return;
        }
        if (status === 404) {
          stopPolling();
          setRunNote('');
          setFeedError('That build could not be found. Press Refresh to start a new one.');
          setFeedState((prev) => (prev === 'ready' ? prev : 'error'));
          return;
        }
        // Network/server errors: keep polling until the wall-clock cap.
        if (Date.now() - startedAt > POLL_CAP_MS) {
          stopPolling();
          setRunNote('Still building in the background — press Refresh to check again.');
          return;
        }
      }
      if (Date.now() - startedAt > POLL_CAP_MS) {
        stopPolling();
        setRunNote('Still building in the background — press Refresh to check again.');
        return;
      }
      delay = Math.min(Math.round(delay * 1.5), 10000);
      pollTimer.current = window.setTimeout(() => void tick(), delay);
    };
    pollTimer.current = window.setTimeout(() => void tick(), 2000);
  }, [stopPolling]);

  const refreshFeed = useCallback(async () => {
    if (busyRef.current.has('refresh')) return;
    busyRef.current.add('refresh');
    haptic('select');
    setRefreshing(true);
    setFeedError('');
    try {
      const data = (await apiPost('/api/discover/refresh', {
        view: 'for-you',
        idempotencyKey: newIdempotencyKey(),
      })) as { runId: string; status: string };
      setRefreshing(false);
      if (data.runId) { setRunNote('Building your edition…'); startPolling(data.runId); }
    } catch (e) {
      setRefreshing(false);
      const err = e as ApiError;
      const cooldownRun = err?.code === 'REFRESH_COOLDOWN' ? (err.body?.runId as string | undefined) : undefined;
      if (cooldownRun) {
        setRunNote('A refresh is already running — waiting for it to finish.');
        startPolling(cooldownRun);
        return;
      }
      setFeedError(err?.message || 'The refresh could not be started — please retry.');
    } finally {
      busyRef.current.delete('refresh');
    }
  }, [startPolling]);

  const retryMigration = useCallback(async () => {
    if (!user?.id) return;
    setMigrationNotice(null);
    const outcome = await migrateLegacySaves(user.id);
    if (outcome.kind === 'migrated' && outcome.migrated > 0) {
      setMigrationNotice({
        tone: 'success',
        text: `Imported ${outcome.migrated} saved ${outcome.migrated === 1 ? 'read' : 'reads'} from this device${outcome.skipped ? `; ${outcome.skipped} ${outcome.skipped === 1 ? 'was' : 'were'} unavailable` : ''}.`,
        canRetry: false,
      });
      void loadSavedIds();
    } else if (outcome.kind === 'error') {
      setMigrationNotice({ tone: 'warning', text: outcome.message, canRetry: true });
    }
  }, [user?.id, loadSavedIds]);

  // Initial load + preloads (saved ids, follows) + legacy migration (per user).
  useEffect(() => {
    if (guest || !user?.id) return;
    let alive = true;
    void (async () => {
      const nextRun = await loadFeed();
      if (alive && nextRun) startPolling(nextRun);
      void loadSavedIds();
      apiGet('/api/discover/following')
        .then((data: FollowingResponse) => { if (alive) setFollows(data.follows || []); })
        .catch(() => { /* the Following tab surfaces its own error */ });
      if (migratedRef.current) return;
      migratedRef.current = true;
      const outcome = await migrateLegacySaves(user.id);
      if (!alive) return;
      if (outcome.kind === 'migrated' && outcome.migrated > 0) {
        setMigrationNotice({
          tone: 'success',
          text: `Imported ${outcome.migrated} saved ${outcome.migrated === 1 ? 'read' : 'reads'} from this device${outcome.skipped ? `; ${outcome.skipped} ${outcome.skipped === 1 ? 'was' : 'were'} unavailable` : ''}.`,
          canRetry: false,
        });
        void loadSavedIds();
      } else if (outcome.kind === 'error') {
        setMigrationNotice({ tone: 'warning', text: outcome.message, canRetry: true });
      }
    })();
    return () => { alive = false; };
    // Initial load runs once per user; later loads go through Refresh/polling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest, user?.id]);

  useEffect(() => () => { stopPolling(); window.clearTimeout(announceTimer.current); }, [stopPolling]);

  const loadFollowing = useCallback(async () => {
    if (busyRef.current.has('following-load')) return;
    busyRef.current.add('following-load');
    setFollowingLoading(true);
    setFollowingError('');
    try {
      const data = (await apiGet('/api/discover/following')) as FollowingResponse;
      setFollowingItems(data.items || []);
      setFollows(data.follows || []);
    } catch (e) {
      setFollowingError((e as Error)?.message || 'Following could not be loaded.');
    } finally {
      busyRef.current.delete('following-load');
      setFollowingLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab !== 'following' || guest) return;
    void loadFollowing();
  }, [tab, guest, loadFollowing]);

  useEffect(() => {
    if (tab !== 'saved' || guest) return;
    void loadSaved();
  }, [tab, guest, loadSaved]);

  // -------------------------------------------------------------- card actions

  const removeFromLists = useCallback((candidateId: string) => {
    setCards((prev) => prev.filter((c) => c.candidateId !== candidateId));
    setFollowingItems((prev) => prev.filter((c) => c.candidateId !== candidateId));
    setExploreItems((prev) => (prev ? prev.filter((c) => c.candidateId !== candidateId) : prev));
  }, []);

  const toggleSave = useCallback(async (card: FeedCardData, next: boolean) => {
    const wasSaved = savedIds.has(card.candidateId);
    setSavedIds((prev) => {
      const copy = new Set(prev);
      if (next) copy.add(card.candidateId); else copy.delete(card.candidateId);
      return copy;
    });
    try {
      if (next) await apiPost(`/api/discover/items/${encodeURIComponent(card.candidateId)}/save`);
      else await apiDelete(`/api/discover/items/${encodeURIComponent(card.candidateId)}/save`);
      announce(next ? 'Saved to your library.' : 'Removed from your library.');
    } catch (e) {
      setSavedIds((prev) => {
        const copy = new Set(prev);
        if (wasSaved) copy.add(card.candidateId); else copy.delete(card.candidateId);
        return copy;
      });
      toast({ text: (e as Error)?.message || 'That change could not be saved — try again.', tone: 'error' });
      throw e;
    }
    // No fabricated saved fragments: the Saved tab refetches truth on open.
  }, [savedIds, announce, toast]);

  const hideCard = useCallback(async (card: FeedCardData, reason?: string) => {
    const cardsIdx = cards.findIndex((c) => c.candidateId === card.candidateId);
    const followingIdx = followingItems.findIndex((c) => c.candidateId === card.candidateId);
    const exploreIdx = exploreItems ? exploreItems.findIndex((c) => c.candidateId === card.candidateId) : -1;
    removeFromLists(card.candidateId);
    try {
      await apiPost(`/api/discover/items/${encodeURIComponent(card.candidateId)}/hide`, reason ? { reason } : {});
      announce('Hidden. It will not appear in future editions.');
      focusHeading();
    } catch (e) {
      // Re-insert only the hidden card, at its original index in each list.
      if (cardsIdx >= 0) setCards((prev) => (prev.some((c) => c.candidateId === card.candidateId) ? prev : insertAt(prev, card, cardsIdx)));
      if (followingIdx >= 0) setFollowingItems((prev) => (prev.some((c) => c.candidateId === card.candidateId) ? prev : insertAt(prev, card, followingIdx)));
      if (exploreIdx >= 0) setExploreItems((prev) => (prev && !prev.some((c) => c.candidateId === card.candidateId) ? insertAt(prev, card, exploreIdx) : prev));
      toast({ text: (e as Error)?.message || 'That card could not be hidden — try again.', tone: 'error' });
      throw e;
    }
  }, [cards, followingItems, exploreItems, removeFromLists, announce, focusHeading, toast]);

  const mutePublisher = useCallback(async (card: FeedCardData) => {
    await apiPost('/api/discover/mutes', { publisher: card.publisher });
    const publisher = card.publisher;
    setCards((prev) => prev.filter((c) => c.publisher !== publisher));
    setFollowingItems((prev) => prev.filter((c) => c.publisher !== publisher));
    setExploreItems((prev) => (prev ? prev.filter((c) => c.publisher !== publisher) : prev));
    toast({ text: `Muted ${publisher}. Change this in Preferences.` });
    announce(`Muted ${publisher}.`);
    focusHeading();
  }, [announce, focusHeading, toast]);

  const followIdFor = useCallback((kind: string, target: string) => {
    const lower = target.toLowerCase();
    return follows.find((f) => f.kind === kind && f.target.toLowerCase() === lower)?.id;
  }, [follows]);

  const toggleFollow = useCallback(async (card: FeedCardData, kind: 'publisher' | 'creator', target: string) => {
    const existingId = followIdFor(kind, target);
    if (existingId) {
      const previous = follows;
      setFollows((prev) => prev.filter((f) => f.id !== existingId));
      try {
        await apiDelete(`/api/discover/follows/${encodeURIComponent(existingId)}`);
        announce(`Unfollowed ${target}.`);
      } catch (e) {
        setFollows((prev) => {
          if (prev.some((f) => f.id === existingId)) return prev;
          const restored = previous.find((f) => f.id === existingId);
          return restored ? [restored, ...prev] : prev;
        });
        toast({ text: (e as Error)?.message || 'That follow could not be removed — try again.', tone: 'error' });
      }
      return;
    }
    const tempId = `temp-${Date.now()}`;
    setFollows((prev) => [...prev, { id: tempId, ownerId: user?.id || '', kind, target, createdAt: new Date().toISOString() }]);
    try {
      const created = (await apiPost('/api/discover/follows', { kind, target })) as StoredFollow;
      setFollows((prev) => {
        const withoutTemp = prev.filter((f) => f.id !== tempId);
        return withoutTemp.some((f) => f.id === created.id) ? withoutTemp : [...withoutTemp, created];
      });
      announce(kind === 'publisher' ? `Following ${target}.` : `Following author ${target}.`);
    } catch (e) {
      setFollows((prev) => prev.filter((f) => f.id !== tempId));
      toast({ text: (e as Error)?.message || 'That follow could not be saved — try again.', tone: 'error' });
    }
    void card;
  }, [followIdFor, follows, user?.id, announce, toast]);

  const unfollow = useCallback(async (follow: StoredFollow) => {
    if (busyRef.current.has(`unfollow:${follow.id}`)) return;
    busyRef.current.add(`unfollow:${follow.id}`);
    const prev = follows;
    setFollows((cur) => cur.filter((f) => f.id !== follow.id));
    try {
      await apiDelete(`/api/discover/follows/${encodeURIComponent(follow.id)}`);
      announce(`Unfollowed ${follow.target}.`);
      focusHeading();
    } catch (e) {
      setFollows((cur) => (cur.some((f) => f.id === follow.id) ? cur : [follow, ...cur]));
      toast({ text: (e as Error)?.message || 'That follow could not be removed — try again.', tone: 'error' });
      void prev;
    } finally {
      busyRef.current.delete(`unfollow:${follow.id}`);
    }
  }, [follows, announce, focusHeading, toast]);

  const removeSaved = useCallback(async (item: SavedItem) => {
    if (busyRef.current.has(`unsave:${item.candidateId}`)) return;
    busyRef.current.add(`unsave:${item.candidateId}`);
    const index = savedItems.findIndex((i) => i.candidateId === item.candidateId);
    setSavedItems((cur) => cur.filter((i) => i.candidateId !== item.candidateId));
    setSavedIds((cur) => { const copy = new Set(cur); copy.delete(item.candidateId); return copy; });
    try {
      await apiDelete(`/api/discover/items/${encodeURIComponent(item.candidateId)}/save`);
      announce('Removed from your library.');
      focusHeading();
    } catch (e) {
      setSavedItems((cur) => (cur.some((i) => i.candidateId === item.candidateId) ? cur : insertAt(cur, item, index >= 0 ? index : cur.length)));
      setSavedIds((cur) => new Set(cur).add(item.candidateId));
      toast({ text: (e as Error)?.message || 'That saved item could not be removed — try again.', tone: 'error' });
    } finally {
      busyRef.current.delete(`unsave:${item.candidateId}`);
    }
  }, [savedItems, announce, focusHeading, toast]);

  const runExploreQuery = useCallback(async (query: string) => {
    const clean = query.trim();
    if (clean.length < 2) return;
    if (busyRef.current.has('explore')) {
      // Item 25: single-flight was a silent drop — say so.
      toast({ text: 'Please wait… an Explore search is already running.' });
      return;
    }
    busyRef.current.add('explore');
    setExploreLoading(true);
    setExploreError('');
    try {
      const data = (await apiPost('/api/discover/explore', { query: clean }, { timeoutMs: MODEL_TIMEOUT_MS })) as ExploreResponse;
      setExploreItems(data.items || []);
      setExploreCoverage(data.providerCoverage || {});
    } catch (e) {
      setExploreError((e as Error)?.message || 'Explore failed — please retry.');
      setExploreItems(null);
      setExploreCoverage(null);
    } finally {
      busyRef.current.delete('explore');
      setExploreLoading(false);
    }
  }, [toast]);

  const runExplore = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();
    await runExploreQuery(exploreQuery);
  }, [exploreQuery, runExploreQuery]);

  const exploreTopic = useCallback((topic: string) => {
    setTab('explore');
    setExploreQuery(topic);
    void runExploreQuery(topic);
  }, [runExploreQuery]);

  const loadOlder = useCallback(async () => {
    if (!feedCursor) return;
    const nextRun = await loadFeed(feedCursor);
    if (nextRun) startPolling(nextRun);
  }, [feedCursor, loadFeed, startPolling]);

  const resetFeedState = useCallback(() => {
    stopPolling();
    setEdition(null);
    setCards([]);
    setFeedState('loading');
    setFeedError('');
    setFreshness(null);
    setFeedCursor(null);
    setOfflineSnapshot(null);
    void loadSavedIds();
    void (async () => {
      const nextRun = await loadFeed();
      if (nextRun) startPolling(nextRun);
    })();
  }, [loadFeed, loadSavedIds, startPolling, stopPolling]);

  // -------------------------------------------------------------------- render

  const leadIndex = cards.findIndex((c) => c.isLead);
  const leadCard = cards.length ? cards[leadIndex >= 0 ? leadIndex : 0] : null;
  const restCards = leadCard ? cards.filter((c) => c !== leadCard) : [];
  const stale = freshness ? freshness.stale : (edition ? Date.now() - new Date(edition.createdAt).getTime() >= 6 * 60 * 60 * 1000 : false);
  const running = Boolean(runId || refreshing);
  const notConfigured = Object.entries(exploreCoverage || {}).filter(([, s]) => s === 'not_configured').map(([p]) => p);

  const cardProps = (card: FeedCardData) => ({
    saved: savedIds.has(card.candidateId),
    publisherFollowId: followIdFor('publisher', card.publisher),
    creatorFollowId: card.author ? followIdFor('creator', card.author) : undefined,
    explainCache: explainCache.get(card.candidateId),
    onExplainCached: cacheExplain,
    onToggleSave: toggleSave,
    onHide: hideCard,
    onFollow: (c: FeedCardData) => toggleFollow(c, 'publisher', c.publisher),
    onFollowCreator: (c: FeedCardData) => toggleFollow(c, 'creator', c.author || ''),
    onMute: mutePublisher,
    onTopicClick: exploreTopic,
  });

  if (guest) {
    return (
      <Card>
        <Empty
          icon={<ShieldAlert size={26} />}
          title="Sign in to read"
          text="Your edition, saved reads and follows live on your account. Sign in to see what the tide brings in."
          action={<Button onClick={() => openSignIn(true)}>Sign in</Button>}
        />
      </Card>
    );
  }

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">{announcer}</div>

      <div className="animate-rise">
        <p className="eyebrow">Reads · {universe.short} syllabus</p>
        <h1 className="h6-title" tabIndex={-1} ref={headingRef} data-discover-heading>Explore the coast</h1>
        <p className="h6-sub">A short edition matched to your syllabus, each with its reason attached.</p>
        <button type="button" className="h6-cmd" onClick={() => setTab('explore')} aria-label="Search topics, chapters and PYQs">
          <Search size={15} aria-hidden /> <span>Search topics, chapters, PYQs…</span> <span className="chip" style={{ marginLeft: 'auto' }}>{topics.length} topics</span>
        </button>
        <div className="tide-actions" style={{ marginTop: 12 }}>
          <Button
            variant="secondary"
            icon={<SlidersHorizontal size={16} aria-hidden />}
            onClick={() => setShowPrefs((value) => !value)}
            aria-expanded={showPrefs}
          >
            Feed settings
          </Button>
          <Button
            icon={<RefreshCw size={16} aria-hidden />}
            disabled={running || tab !== 'for-you'}
            onClick={() => void refreshFeed()}
          >
            {running ? 'Building…' : 'Refresh edition'}
          </Button>
        </div>
      </div>

      <button type="button" className="tide-gate" onClick={() => navigate('sources')} style={{ marginTop: 14 }}>
        <span className="tg-icon" aria-hidden><Library size={20} /></span>
        <span><b>Source Library</b><small>Your own uploads and saved sources, transformed by the swarm into lessons, decks and maps.</small></span>
        <span className="tg-code" aria-hidden>SL-01</span>
      </button>

      {subjects.length > 0 && (
        <section aria-label="Explore the syllabus" style={{ marginTop: 24 }}>
          <p className="eyebrow">Reads · {universe.short} syllabus</p>
          <h2 className="h6-title" style={{ fontSize: '1.7rem', marginTop: 8 }}>Explore the coast</h2>
          <div className="disc-bento" style={{ marginTop: 14 }}>
            {subjects.slice(0, 4).map((s, i) => (
              <button key={s.module} type="button" className={`disc-tile${i === 0 ? ' ink' : ''}`} onClick={() => navigate('dashboard')}>
                <span className="disc-icon" aria-hidden="true"><SubjectIcon module={s.module} /></span>
                <span className="lbl" style={i === 0 ? { color: 'rgba(251,250,246,.55)' } : undefined}>{s.module}</span>
                <span className="disc-tile-n">{s.total} chapters</span>
                <span className="disc-tile-s">{s.done} lit · {s.score}% mastery</span>
                <span className="bar gold" aria-hidden="true"><i style={{ width: `${s.total ? Math.round((s.done / s.total) * 100) : 0}%` }} /></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {migrationNotice && (
        <Banner
          tone={migrationNotice.tone === 'success' ? 'success' : 'warning'}
          icon={migrationNotice.tone === 'success' ? <History size={16} aria-hidden /> : <ShieldAlert size={16} aria-hidden />}
          title={migrationNotice.tone === 'success' ? 'Saved reads imported' : 'Saved import needs attention'}
          action={migrationNotice.canRetry ? <Button variant="secondary" size="sm" onClick={() => void retryMigration()}>Retry import</Button> : undefined}
        >
          {migrationNotice.text}
        </Banner>
      )}

      {showPrefs && (
        <PreferencesPanel
          onRecommendationsReset={resetFeedState}
          onAccountDataDeleted={() => {
            setSavedIds(new Set());
            setSavedItems([]);
            setFollows([]);
            setShowPrefs(false);
            resetFeedState();
          }}
        />
      )}

      <div className="discover-morphbar" data-state={tab === 'explore' ? 'expanded' : 'collapsed'}>
        {tab !== 'explore' && (
          <Button
            variant="secondary"
            className="discover-morph-trigger"
            icon={<Search size={16} aria-hidden />}
            onClick={() => {
              setTab('explore');
              window.setTimeout(() => document.getElementById('discover-explore-input')?.focus(), 60);
            }}
          >
            Search the catalog
          </Button>
        )}
      <Tabs
        id="discover-tabs"
        label="Discover views"
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        items={[
          { id: 'for-you', label: 'For You', icon: <Sparkles size={16} aria-hidden /> },
          { id: 'following', label: 'Following', icon: <Users size={16} aria-hidden /> },
          { id: 'saved', label: 'Saved', icon: <Bookmark size={16} aria-hidden />, count: savedIds.size },
          { id: 'explore', label: 'Explore', icon: <Search size={16} aria-hidden /> },
        ]}
      />
      </div>

      {tab === 'for-you' && (
        <div role="tabpanel" id="discover-tabs-panel-for-you" aria-labelledby="discover-tabs-tab-for-you">
          {offlineSnapshot && feedState === 'ready' && (
            <Banner tone="warning" icon={<WifiOff size={16} aria-hidden />} title="Offline — showing your last edition">
              Saved {humanDate(new Date(offlineSnapshot.savedAt).toISOString())}. Reconnect to refresh.
            </Banner>
          )}
          {stale && edition && !offlineSnapshot && (
            <Banner tone="warning" icon={<RefreshCw size={16} aria-hidden />} title={runId ? 'Showing previous edition — refreshing' : 'Showing a previous edition'}>
              {runId ? 'This edition is older than its freshness window. A new one is building.' : 'Press Refresh to update.'}
            </Banner>
          )}
          {feedState === 'auth' && !edition && (
            <Card>
              <Empty
                icon={<ShieldAlert size={26} />}
                title="Sign in to see your edition"
                text="Discover needs your account so your edition, saves and follows stay yours."
                action={<Button onClick={() => openSignIn(true)}>Sign in</Button>}
              />
            </Card>
          )}
          {feedState === 'loading' && (
            <div aria-busy="true" aria-label="Loading your edition">
              <Skeleton kind="card" className="discover-skeleton-lead" />
              <div className="resource-grid">
                <Skeleton kind="card" /><Skeleton kind="card" /><Skeleton kind="card" />
              </div>
            </div>
          )}
          {feedState === 'building' && !edition && (
            <Card>
              <Empty
                icon={<RefreshCw size={26} aria-hidden />}
                title="Building your edition…"
                text="Gathering the catalog and ranking a short set for you. This usually takes a few seconds."
                action={<Button variant="secondary" icon={<RefreshCw size={15} aria-hidden />} disabled>Building…</Button>}
              />
            </Card>
          )}
          {feedState === 'error' && !edition && (
            <Card>
              <Empty
                icon={<ShieldAlert size={26} />}
                title="Your edition could not be loaded"
                text={feedError || 'Please retry in a moment.'}
                action={<Button variant="secondary" onClick={() => void refreshFeed()}>Retry</Button>}
              />
            </Card>
          )}
          {edition && (
            <>
              <Card className="discover-head">
                <p className="sky-masthead">Morning edition · Printed {new Date(edition.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {cards.length} sources on board</p>
                <div className="discover-head-main">
                  <b>{humanDate(edition.createdAt, { weekday: true, year: false })}</b>
                  <span className="muted">
                    {cards.length} {cards.length === 1 ? 'card' : 'cards'} · built {timeAgo(edition.createdAt)}
                  </span>
                  {edition.status === 'partial' && <span className="pill pill-warning">Partial edition</span>}
                </div>
                <div className="coverage-chips" aria-label="Provider coverage">
                  {Object.entries(edition.providerCoverage || {}).map(([provider, status]) => (
                    <span key={provider} className={coveragePillClass(status)}>
                      {PROVIDER_LABEL[provider] || provider}: {coverageLabel(status)}
                    </span>
                  ))}
                </div>
                {edition.notes?.map((note, i) => <p key={`${i}-${note}`} className="muted discover-note">{note}</p>)}
                {cards.length > 0 && cards.length < 5 && (
                  <p className="muted discover-note">
                    A shorter edition than usual — shown short because little else cleared the quality bar this round, rather than padded with weak picks.
                  </p>
                )}
                {runNote && <p className="discover-run-note" role="status">{runNote}</p>}
                {feedError && <p className="composer-notice" role="alert">{feedError}</p>}
              </Card>

              {cards.length === 0 ? (
                <Card>
                  <Empty
                    icon={<Compass size={26} />}
                    title="This edition is intentionally empty"
                    text="Nothing cleared the quality bar right now. Refresh in a little while, or try Explore."
                    action={<Button variant="secondary" icon={<RefreshCw size={15} aria-hidden />} disabled={running} onClick={() => void refreshFeed()}>Refresh</Button>}
                  />
                </Card>
              ) : (
                <>
                  {leadCard && (
                    <FeedCard
                      key={leadCard.cardId}
                      card={leadCard}
                      lead
                      index={0}
                      {...cardProps(leadCard)}
                    />
                  )}
                  {restCards.length > 0 && (
                    <div className="discover-grid">
                      {restCards.map((card, i) => (
                        <FeedCard
                          key={card.cardId}
                          card={card}
                          index={i + 1}
                          {...cardProps(card)}
                        />
                      ))}
                    </div>
                  )}
                  {feedCursor && (
                    <div className="discover-more">
                      <Button variant="secondary" disabled={running} onClick={() => void loadOlder()}>
                        Open previous edition
                      </Button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
          {!edition && (feedState === 'ready' || feedState === 'building') && runNote && (
            <p className="discover-run-note" role="status">{runNote}</p>
          )}
        </div>
      )}

      {tab === 'following' && (
        <div role="tabpanel" id="discover-tabs-panel-following" aria-labelledby="discover-tabs-tab-following">
          {followingLoading ? (
            <div className="resource-grid" aria-busy="true" aria-label="Loading following">
              <Skeleton kind="card" /><Skeleton kind="card" />
            </div>
          ) : followingError ? (
            <Card>
              <Empty
                icon={<ShieldAlert size={26} />}
                title="Following could not be loaded"
                text={followingError}
                action={<Button variant="secondary" onClick={() => void loadFollowing()}>Retry</Button>}
              />
            </Card>
          ) : follows.length === 0 && followingItems.length === 0 ? (
            <Card>
              <Empty
                icon={<Users size={26} />}
                title="You are not following anyone yet"
                text="Follow a publisher from any card and their new pieces will appear here."
              />
            </Card>
          ) : (
            <>
              {follows.length > 0 && (
                <Card className="following-list">
                  <b>Following</b>
                  <div className="following-chips">
                    {follows.map((follow) => (
                      <span key={follow.id} className="pill following-pill">
                        {follow.kind === 'publisher' ? follow.target : `${follow.kind}: ${follow.target}`}
                        <button
                          type="button"
                          className="prefs-chip-x"
                          aria-label={`Unfollow ${follow.target}`}
                          onClick={() => void unfollow(follow)}
                        >
                          <Trash2 size={13} aria-hidden />
                        </button>
                      </span>
                    ))}
                  </div>
                </Card>
              )}
              {followingItems.length === 0 ? (
                <Card>
                  <Empty
                    icon={<Users size={26} />}
                    title="Nothing from your follows yet"
                    text="New pieces from the publishers you follow will gather here as they are cataloged."
                  />
                </Card>
              ) : (
                <div className="discover-grid">
                  {followingItems.map((card, i) => (
                    <FeedCard
                      key={card.cardId}
                      card={card}
                      index={i}
                      {...cardProps(card)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'saved' && (
        <div role="tabpanel" id="discover-tabs-panel-saved" aria-labelledby="discover-tabs-tab-saved">
          {savedOffline && savedItems.length > 0 && (
            <Banner tone="warning" icon={<WifiOff size={16} aria-hidden />} title="Offline — showing saved items from this device">
              Reconnect to sync your saved library.
            </Banner>
          )}
          {savedLoading && savedItems.length === 0 ? (
            <div className="resource-grid" aria-busy="true" aria-label="Loading saved items">
              <Skeleton kind="card" /><Skeleton kind="card" />
            </div>
          ) : savedError && savedItems.length === 0 ? (
            <Card>
              <Empty
                icon={<ShieldAlert size={26} />}
                title="Saved items could not be loaded"
                text={savedError}
                action={<Button variant="secondary" onClick={() => void loadSaved()}>Retry</Button>}
              />
            </Card>
          ) : savedItems.length === 0 ? (
            <Card>
              <Empty
                icon={<Bookmark size={26} />}
                title="No saved items yet"
                text="Save any card and it waits here, on your account, across devices."
              />
            </Card>
          ) : (
            <>
              {savedError && (
                <div role="alert" className="discover-inline-error">
                  <p className="composer-notice">{savedError}</p>
                  <Button variant="secondary" size="sm" disabled={savedLoading} onClick={() => void loadSaved(savedCursor)}>Retry loading more</Button>
                </div>
              )}
              <div className="saved-list">
                {savedItems.map((item) => {
                  const candidate = item.candidate;
                  return (
                    <div className="link-row" key={item.id}>
                      <span className="link-icon"><Bookmark size={18} aria-hidden /></span>
                      <span className="link-copy">
                        {candidate ? (
                          <>
                            <b>{candidate.title}</b>
                            <small>
                              {candidate.publisher}
                              {(candidate.publishedAt || candidate.updatedAt) ? ` · ${humanDate(candidate.publishedAt || candidate.updatedAt)}` : ''}
                            </small>
                          </>
                        ) : (
                          <>
                            <b>Saved item unavailable</b>
                            <small>This source is no longer in the catalog.</small>
                          </>
                        )}
                      </span>
                      {candidate && (
                        <a className="link" href={safeExternalHref(candidate.canonicalUrl)} target="_blank" rel="noopener noreferrer">
                          Open <ExternalLink size={13} aria-hidden />
                        </a>
                      )}
                      <button type="button" className="link" onClick={() => void removeSaved(item)} aria-label={`Remove ${candidate?.title || 'saved item'} from Saved`}>
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
              {savedCursor && (
                <div className="discover-more">
                  <Button variant="secondary" disabled={savedLoading} onClick={() => void loadSaved(savedCursor)}>
                    {savedLoading ? 'Loading…' : 'Load more saved'}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'explore' && (
        <div role="tabpanel" id="discover-tabs-panel-explore" aria-labelledby="discover-tabs-tab-explore">
          <Card className="discover-explore-box">
            <form onSubmit={(event) => void runExplore(event)} className="discover-explore-form">
              <div className="input-icon room-search">
                <Search size={17} aria-hidden />
                <input
                  id="discover-explore-input"
                  className="input input-pill"
                  value={exploreQuery}
                  onChange={(event) => setExploreQuery(event.target.value)}
                  placeholder="Explore a topic, tool or paper…"
                  aria-label="Explore query"
                  type="search"
                  maxLength={200}
                />
              </div>
              <Button type="submit" disabled={exploreLoading || exploreQuery.trim().length < 2}>
                {exploreLoading ? 'Exploring…' : 'Explore'}
              </Button>
            </form>
            <p className="muted discover-note">
              Explore searches configured providers live and matches the curated catalog. Results are ranked the same way as your edition.
            </p>
          </Card>

          {exploreLoading ? (
            <div className="resource-grid" aria-busy="true" aria-label="Exploring">
              <Skeleton kind="card" /><Skeleton kind="card" /><Skeleton kind="card" />
            </div>
          ) : exploreError ? (
            <Card>
              <Empty
                icon={<ShieldAlert size={26} />}
                title="Explore failed"
                text={exploreError}
                action={<Button variant="secondary" onClick={() => void runExploreQuery(exploreQuery)}>Retry</Button>}
              />
            </Card>
          ) : exploreItems !== null ? (
            <>
              {notConfigured.length > 0 && (
                <Banner tone="warning" icon={<ShieldAlert size={16} aria-hidden />} title="Some providers are not configured">
                  Running on the curated catalog plus configured feeds only — {notConfigured.map((p) => PROVIDER_LABEL[p] || p).join(', ')} not configured yet.
                </Banner>
              )}
              {exploreItems.length < 3 && (
                <p className="muted discover-note" role="status">
                  Only {exploreItems.length} {exploreItems.length === 1 ? 'match cleared' : 'matches cleared'} the quality bar — shown short rather than padded. Try a broader phrase.
                </p>
              )}
              {exploreItems.length === 0 ? (
                <Card>
                  <Empty icon={<Search size={26} />} title="No matches yet" text="Try a broader phrase, or a tool, paper or publisher name." />
                </Card>
              ) : (
                <div className="discover-grid">
                  {exploreItems.map((card, i) => (
                    <FeedCard
                      key={card.cardId}
                      card={card}
                      index={i}
                      {...cardProps(card)}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <Card>
              <Empty icon={<Compass size={26} />} title="Explore anything" text="Search by topic, tool, paper or publisher. Honest coverage notes appear when providers are not configured." />
            </Card>
          )}
        </div>
      )}
    </>
  );
}

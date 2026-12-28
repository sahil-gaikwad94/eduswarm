/**
 * App store — one context that owns session, universe, navigation and the
 * learner's server state. Pages are pure views over `useApp()`; the API
 * contracts are untouched.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { API, apiGet, apiPatch, apiPost, clearTokens, getRefreshToken, setRefreshToken, setToken } from '../lib/api';
import type { StoredSpace } from '../lib/missions';
import { clearSignOutCaches, loadPack, savePack } from '../lib/offline';
import { streamGet } from '../lib/sse';
import { companionOf, type CompanionPreference } from '../lib/companion';
import { applyUniverse, readUniverse, universeById } from '../lib/theme';
import type {
  AuthStatus, Dashboard, Job, OnboardingPayload, Pack, Page, ProgressRow, StudyPlan, Topic, TopicMastery, UniverseId, User,
} from './types';

export type View = 'landing' | 'onboarding' | 'app';
type Status = 'booting' | 'ready' | 'error';

const GUEST_PAGES = new Set<Page>(['dashboard', 'lesson', 'practice', 'discover', 'chat']);
const GUEST_USER: User = {
  id: 'guest', name: 'Explorer', skillLevel: 'beginner', dailyMinutes: 60,
  avatar: { base: 'owl', color: 'ember', accessory: 'glasses' }, goals: [],
  createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
};

const PAGE_KEY = 'eduswarm.page';
const TOPIC_KEY = 'eduswarm.topic';
const ONBOARDED_KEY = 'eduswarm.onboarded';
const ONBOARDING_KEY = 'eduswarm.onboarding';
const GUEST_KEY = 'eduswarm.guest';
const CHAT_SESSION_KEY = 'eduswarm.chat.session';
const SPACE_KEY = 'eduswarm.activeSpaceId';

/** Reading surfaces where the companion drawer is allowed. */
const CHAT_PAGES = new Set<Page>(['dashboard', 'lesson', 'practice', 'mistakes', 'discover', 'progress', 'chat']);

/** Practice tab preselect (sessionStorage): deep links land on a specific tab
 *  of the ONE Practice page. Read-but-not-consumed on mount by the page, then
 *  cleared in an effect so a later plain visit opens the default tab. */
export const PRACTICE_TAB_KEY = 'eduswarm.practice.tab';
export const PRACTICE_RUNNER_KEY = 'eduswarm.practice.runner';
export type PracticeTabId = 'quests' | 'drills' | 'challenges' | 'community';
export function preselectPractice(tab: PracticeTabId, runner = false): void {
  try {
    sessionStorage.setItem(PRACTICE_TAB_KEY, tab);
    if (runner) sessionStorage.setItem(PRACTICE_RUNNER_KEY, '1');
    else sessionStorage.removeItem(PRACTICE_RUNNER_KEY);
  } catch { /* private mode: page opens on its default tab */ }
}
export function readPracticePreselect(): { tab: PracticeTabId | null; runner: boolean } {
  try {
    const raw = sessionStorage.getItem(PRACTICE_TAB_KEY);
    const tab = raw === 'quests' || raw === 'drills' || raw === 'challenges' || raw === 'community' ? raw : null;
    return { tab, runner: sessionStorage.getItem(PRACTICE_RUNNER_KEY) === '1' };
  } catch { return { tab: null, runner: false }; }
}
export function clearPracticePreselect(): void {
  try {
    sessionStorage.removeItem(PRACTICE_TAB_KEY);
    sessionStorage.removeItem(PRACTICE_RUNNER_KEY);
  } catch { /* private mode */ }
}

/** A Craft card handed to Ask: bounded, text-only, never markup. */
export type CraftChatContext = {
  source: 'craft';
  itemId?: string;
  kind?: string;
  title?: string;
  summary?: string;
  url?: string;
  tags?: string[];
};
export type ChatContext = {
  topicId?: string; passage?: string; tutorialIds?: string[]; craft?: CraftChatContext;
  /** Phase 2/3: bounded build/space workspace packet forwarded as `workspace_context`. */
  workspace?: Record<string, unknown>;
};

/** Bounded workspace packet: only `surface` + `build`/`space` survive; size-capped. */
function cleanWorkspaceContext(input?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const surface = input.surface === 'build' || input.surface === 'space' ? input.surface : undefined;
  const section = surface === 'build' ? input.build : surface === 'space' ? input.space : undefined;
  if (!surface || !section || typeof section !== 'object' || Array.isArray(section)) return undefined;
  try {
    const encoded = JSON.stringify({ surface, [surface]: section });
    if (encoded.length > 12_000) return undefined;
    return JSON.parse(encoded) as Record<string, unknown>;
  } catch { return undefined; }
}

const PENDING_CHAT_KEY = 'eduswarm.chat.pending';

/** Handoff survives a Google round-trip: the redirect reloads the app, so the
 *  pending context rides in sessionStorage until a signed-in boot resumes it. */
function readPendingChat(): ChatContext | null {
  try {
    const raw = sessionStorage.getItem(PENDING_CHAT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    // Storage is untrusted input: normalise before it reaches React state.
    const passage = typeof parsed.passage === 'string' ? parsed.passage.slice(0, 3000) : undefined;
    const tutorialIds = Array.isArray(parsed.tutorialIds)
      ? parsed.tutorialIds.filter((id: unknown): id is string => typeof id === 'string').slice(0, 3)
      : undefined;
    const topicId = typeof parsed.topicId === 'string' ? parsed.topicId.slice(0, 200) : undefined;
    const craft = cleanCraftContext(parsed.craft);
    const workspace = cleanWorkspaceContext(parsed.workspace as Record<string, unknown> | undefined);
    if (!passage && !tutorialIds?.length && !topicId && !craft && !workspace) return null;
    return { passage, tutorialIds, topicId, craft, workspace };
  } catch { return null; }
}
function rememberPendingChat(context: ChatContext | null): void {
  try {
    if (context) sessionStorage.setItem(PENDING_CHAT_KEY, JSON.stringify(context));
    else sessionStorage.removeItem(PENDING_CHAT_KEY);
  } catch { /* private mode: the in-memory handoff still works */ }
}
function cleanChatText(value: unknown, max: number): string | undefined {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, max) : undefined;
}
function cleanCraftContext(input?: CraftChatContext): CraftChatContext | undefined {
  if (!input || input.source !== 'craft') return undefined;
  const tags = Array.isArray(input.tags)
    ? input.tags.map((tag) => cleanChatText(tag, 40)).filter((tag): tag is string => Boolean(tag)).slice(0, 8)
    : [];
  return {
    source: 'craft',
    itemId: cleanChatText(input.itemId, 120),
    kind: cleanChatText(input.kind, 32),
    title: cleanChatText(input.title, 300),
    summary: cleanChatText(input.summary, 800),
    url: cleanChatText(input.url, 2048),
    ...(tags.length ? { tags } : {}),
  };
}

function stored(key: string, fallback = ''): string {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
function remember(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* private mode */ }
}

function isUnauthorized(error: unknown): boolean {
  const e = error as { status?: number; message?: string };
  return e?.status === 401 || String(e?.message || '').includes('401');
}

function withStatus(topics: Topic[], progress: ProgressRow[]): Topic[] {
  const done = new Set(progress.filter((row) => row.completed).map((row) => row.topicId));
  return topics.map((topic) => ({ ...topic, status: done.has(topic.id) ? 'complete' : 'available' }));
}

export type AppState = {
  status: Status;
  error: string;
  view: View;
  user: User | null;
  guest: boolean;
  auth: AuthStatus | null;
  goal: UniverseId;
  /** A universe chosen on the landing page, before onboarding confirms it. */
  preferred: UniverseId | null;
  page: Page;
  topics: Topic[];
  progress: ProgressRow[];
  dashboard: Dashboard | null;
  plan: StudyPlan | null;
  selected: Topic | null;
  pack: Pack | null;
  job: Job | null;
  jobError: string;
  switching: boolean;
  palette: boolean;
  signInOpen: boolean;
  guestNote: boolean;
  /** Ask (companion) page state — chat is a full page, not a popup. */
  chatOpen: boolean;
  chatContext: ChatContext | null;
  chatSessionId: string | null;
  /** Phase 2 focus immersion (Build workspace): sidebar rail + dock hidden. */
  immersive: boolean;
  setImmersive: (value: boolean) => void;
  /** Phase 1: the learner-named companion (null until named) + orb nudge. */
  companion: CompanionPreference | null;
  companionName: string;
  setCompanion: (name: string, shellId: CompanionPreference['shellId']) => Promise<void>;
  companionNudge: boolean;
  setCompanionNudge: (value: boolean) => void;
  completed: Set<string>;
  mastery: Map<string, TopicMastery>;
  /** Learning Spaces (Part III): persisted active space, validated on boot. */
  spaces: StoredSpace[];
  activeSpaceId: string | null;
  setActiveSpace: (id: string | null) => void;
  refreshSpaces: () => Promise<StoredSpace[]>;
  // actions
  retry: () => void;
  navigate: (page: Page, topicId?: string) => void;
  choose: (topic: Topic) => void;
  start: (topic: Topic, regenerate?: boolean) => Promise<void>;
  /** Roll the topic back/forward to a stored edition (authored baseline included). */
  activateEdition: (topic: Topic, editionId: string) => Promise<void>;
  complete: (topic: Topic) => Promise<void>;
  switchUniverse: (id: string) => Promise<void>;
  preferUniverse: (id: string) => void;
  refresh: () => Promise<void>;
  requireAccount: () => boolean;
  openPalette: (open: boolean) => void;
  openSignIn: (open: boolean) => void;
  openChat: (context?: ChatContext) => void;
  closeChat: () => void;
  backFromChat: () => void;
  clearChatPassage: () => void;
  clearChatContext: () => void;
  clearChatCraft: () => void;
  setChatTutorials: (ids: string[]) => void;
  setChatSession: (id: string) => void;
  dismissGuestNote: () => void;
  signIn: () => void;
  proceed: () => void;
  signOut: () => Promise<void>;
  enterGuest: () => Promise<void>;
  enterApp: () => void;
  beginOnboarding: () => void;
  finishOnboarding: (payload: OnboardingPayload) => Promise<void>;
  setUser: (user: User) => void;
  clearJobError: () => void;
};

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('booting');
  const [error, setError] = useState('');
  const [view, setView] = useState<View>('app');
  const [user, setUser] = useState<User | null>(null);
  const [guest, setGuest] = useState(false);
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [goal, setGoalState] = useState<UniverseId>(readUniverse);
  const [preferred, setPreferred] = useState<UniverseId | null>(null);
  const [page, setPageState] = useState<Page>(() => {
    // Deep links /archive and /library land on Discover at '/'.
    try {
      const path = window.location.pathname;
      if (path === '/archive' || path === '/library') {
        window.history.replaceState(null, '', '/');
        remember(PAGE_KEY, 'discover');
        return 'discover';
      }
    } catch { /* non-browser boot */ }
    const raw = stored(PAGE_KEY, 'dashboard');
    if (raw === 'discussions') { preselectPractice('community'); remember(PAGE_KEY, 'practice'); return 'practice'; }
    if (raw === 'library') { remember(PAGE_KEY, 'discover'); return 'discover'; }
    // Practice merge (2026-12-10): legacy practice page values boot-alias to
    // the ONE Practice destination ('practice') with a tab preselect matching
    // the old surface. 'plan' (Today/Mission) is deliberately NOT aliased.
    // Stored 'practice' is canonical now, so it boots with no preselect.
    const PRACTICE_BOOT_ALIASES: Record<string, { tab: PracticeTabId; runner?: boolean }> = {
      agora: { tab: 'community' },
      quest: { tab: 'quests' },
      arena: { tab: 'challenges' },
      'kit-practice': { tab: 'quests', runner: true },
    };
    const bootAlias = PRACTICE_BOOT_ALIASES[raw];
    if (bootAlias) {
      preselectPractice(bootAlias.tab, Boolean(bootAlias.runner));
      remember(PAGE_KEY, 'practice');
      return 'practice';
    }
    return (raw as Page) || 'dashboard';
  });
  const [topics, setTopics] = useState<Topic[]>([]);
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [selected, setSelected] = useState<Topic | null>(null);
  const [pack, setPack] = useState<Pack | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [jobError, setJobError] = useState('');
  const [switching, setSwitching] = useState(false);
  const [palette, setPalette] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [guestNote, setGuestNote] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [companionNudge, setCompanionNudge] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const chatBackRef = useRef<Page>('dashboard');
  const [chatContext, setChatContext] = useState<ChatContext | null>(null);
  const [chatSessionId, setChatSessionIdState] = useState<string | null>(() => stored(CHAT_SESSION_KEY) || null);
  const [spaces, setSpaces] = useState<StoredSpace[]>([]);
  const [activeSpaceId, setActiveSpaceIdState] = useState<string | null>(() => stored(SPACE_KEY) || null);

  const goalRef = useRef(goal);
  goalRef.current = goal;
  const guestRef = useRef(guest);
  guestRef.current = guest;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const pageRef = useRef(page);
  pageRef.current = page;
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  /** IDB packs are owner-partitioned (item 1); guests share the guest key. */
  const packOwnerId = useCallback(() => userRef.current?.id || 'guest', []);
  const packTopic = useRef('');
  const stream = useRef<AbortController | null>(null);
  const booting = useRef(false);

  const setPage = useCallback((next: Page) => {
    remember(PAGE_KEY, next);
    setPageState(next);
  }, []);

  const setActiveSpace = useCallback((id: string | null) => {
    setActiveSpaceIdState(id);
    remember(SPACE_KEY, id);
  }, []);

  /** Load the user's spaces; validate the persisted active id against this list. */
  const refreshSpaces = useCallback(async (): Promise<StoredSpace[]> => {
    try {
      const data = await apiGet('/api/spaces?limit=100');
      const items: StoredSpace[] = Array.isArray(data?.items) ? data.items : [];
      setSpaces(items);
      setActiveSpaceIdState((prev) => {
        const keep = prev && items.some((s) => s.id === prev) ? prev : null;
        const next = keep || items.find((s) => s.status === 'active')?.id || items[0]?.id || null;
        if (next !== prev) remember(SPACE_KEY, next);
        return next;
      });
      return items;
    } catch {
      return [];
    }
  }, []);

  /** Everything that isn't needed to draw the universe streams in behind it. */
  const hydrate = useCallback(async (activeGoal: string, list: Topic[]) => {
    const results = await Promise.allSettled([
      apiGet('/api/learning/content'),
      apiGet(`/api/dashboard?goal=${encodeURIComponent(activeGoal)}`),
      apiGet(`/api/study-plan?goal=${encodeURIComponent(activeGoal)}`, { timeoutMs: 60_000 }),
    ]);
    const learning = results[0].status === 'fulfilled' ? results[0].value : { content: [], progress: [] };
    const rows: ProgressRow[] = learning.progress || [];
    setProgress(rows);
    setTopics(withStatus(list, rows));
    if (results[1].status === 'fulfilled') {
      setDashboard(results[1].value);
      if (Array.isArray((results[1].value as any)?.nudges) && (results[1].value as any).nudges.length) setCompanionNudge(true);
    }
    if (results[2].status === 'fulfilled') setPlan(results[2].value);

    const savedTopic = stored(TOPIC_KEY);
    if (!savedTopic) return;
    const restored = list.find((topic) => topic.id === savedTopic);
    if (!restored) return;
    setSelected((prev) => prev || restored);
    const saved = (learning.content || []).find((item: { topicId: string }) => item.topicId === savedTopic);
    if (saved) {
      packTopic.current = savedTopic;
      setPack((prev) => prev || saved.package);
      return;
    }
    // No AI kit saved yet — pull the authored chapter so the lesson is
    // instantly studyable instead of showing "Not generated".
    apiGet(`/api/learning/content/${encodeURIComponent(savedTopic)}`)
      .then((baseline) => {
        void savePack(packOwnerId(), savedTopic, baseline);
        if (packTopic.current === savedTopic || !packTopic.current) { packTopic.current = savedTopic; setPack((prev) => prev || baseline); }
      })
      .catch(async () => {
        const cached = await loadPack(packOwnerId(), savedTopic);
        if (cached && (packTopic.current === savedTopic || !packTopic.current)) { packTopic.current = savedTopic; setPack((prev) => prev || cached); }
      });
  }, []);

  const refresh = useCallback(async () => {
    const activeGoal = goalRef.current;
    const [learning, dash] = await Promise.allSettled([
      apiGet('/api/learning/content'),
      apiGet(`/api/dashboard?goal=${encodeURIComponent(activeGoal)}`),
    ]);
    if (learning.status === 'fulfilled') {
      const rows: ProgressRow[] = learning.value.progress || [];
      setProgress(rows);
      setTopics((prev) => withStatus(prev, rows));
    }
    if (dash.status === 'fulfilled') {
      setDashboard(dash.value);
      if (Array.isArray((dash.value as any)?.nudges) && (dash.value as any).nudges.length) setCompanionNudge(true);
    }
  }, []);

  const boot = useCallback(async (activeGoal: string) => {
    setStatus('booting');
    setError('');

    // A Google sign-in lands here with a single-use code. Exchange it for a
    // Bearer token — cookies are blocked as third-party on Safari/Firefox.
    const params = new URLSearchParams(window.location.search);
    const loginCode = params.get('loginCode');
    if (loginCode) {
      params.delete('loginCode');
      const clean = `${window.location.pathname}${params.toString() ? `?${params}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', clean);
      try {
        const data = await apiPost('/api/auth/exchange', { code: loginCode });
        setToken(data.accessToken || data.token);
        if (data.refreshToken) setRefreshToken(data.refreshToken);
      } catch (e) {
        clearTokens();
        void clearSignOutCaches().catch(() => undefined);
        setError((e as Error)?.message || 'That sign-in link expired. Please sign in again.');
      }
    }
    const wantLanding = params.has('landing');

    let session: { user: User } | null = null;
    try {
      session = await apiGet('/api/session');
    } catch (e) {
      if (!isUnauthorized(e)) throw new Error('EduSwarm services are waking up or unavailable. Please wait a few seconds and try again.');
      clearTokens();
      void clearSignOutCaches().catch(() => undefined);
    }
    apiGet('/api/auth/status').then(setAuth).catch(() => {});

    // Signed out (401) or a session without a user: the landing door decides next.
    if (!session?.user) {
      setUser(null);
      setGuest(false);
      setView('landing');
      setStatus('ready');
      return;
    }

    const me = session.user;
    setUser(me);
    setGuest(false);
    remember(GUEST_KEY, null);

    const serverGoal = (me.activeGoal || activeGoal || 'gate-cs') as UniverseId;
    if (serverGoal !== activeGoal) {
      setGoalState(serverGoal);
      applyUniverse(serverGoal);
    }

    const curriculum = await apiGet(`/api/curriculum/${serverGoal}`).catch(() => null);
    if (!curriculum?.topics?.length) throw new Error('The map service is still waking up. Please try again in a few seconds.');
    setTopics(curriculum.topics);
    // Spaces are organizational context (Part III); a failure here must never block boot.
    void refreshSpaces();

    const hasGoals = Boolean(me.goals?.length);
    const onboarded = stored(ONBOARDED_KEY) === '1';
    if (!hasGoals && !onboarded) {
      setView('landing');
    } else if (!hasGoals && onboarded) {
      // The server forgot (demo store restarted): replay the saved choices.
      const saved = stored(ONBOARDING_KEY);
      if (saved) {
        try { setUser(await apiPost('/api/onboarding', JSON.parse(saved))); } catch { /* the local flag still stands */ }
      }
      setView(wantLanding ? 'landing' : 'app');
    } else {
      setView(wantLanding ? 'landing' : 'app');
    }
    setStatus('ready');
    void hydrate(serverGoal, curriculum.topics);
  }, [hydrate]);

  useEffect(() => {
    if (booting.current) return;
    booting.current = true;
    boot(goalRef.current)
      .catch((e: Error) => { setError(e.message); setStatus('error'); })
      .finally(() => { booting.current = false; });
    return () => { stream.current?.abort(); stream.current = null; };
    // Boot runs once; universe switches go through switchUniverse().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!guestRef.current) setPalette((open) => !open);
      }
      // Ctrl/⌘+J summons the companion from anywhere, carrying the
      // highlighted passage (or the open lesson) as context. Guests land on
      // the interactive preview; their context parks through sign-in.
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault();
        const selection = String(window.getSelection()?.toString() || '').trim().slice(0, 3000);
        if (guestRef.current) {
          rememberPendingChat({ passage: selection || undefined, topicId: selectedRef.current?.id });
          setChatContext({ passage: selection || undefined, topicId: selectedRef.current?.id });
          if (pageRef.current !== 'chat') chatBackRef.current = pageRef.current;
          setPage('chat');
          return;
        }
        if (pageRef.current === 'chat') { setPage(chatBackRef.current === 'chat' ? 'dashboard' : chatBackRef.current); return; }
        if (!CHAT_PAGES.has(pageRef.current)) return;
        setChatContext({ passage: selection || undefined, topicId: selectedRef.current?.id });
        chatBackRef.current = pageRef.current;
        setChatOpen(false);
        setPage('chat');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // A Craft card (or passage) parked before sign-in resumes here once the
  // learner is really signed in — including after a Google round-trip reload.
  useEffect(() => {
    // Wait for a real signed-in app surface: a parked handoff must not jump
    // ahead of onboarding or a landing screen.
    if (guest || !user || view !== 'app') return;
    const pending = readPendingChat();
    if (!pending) return;
    rememberPendingChat(null);
    setChatContext(pending);
    if (pageRef.current !== 'chat') chatBackRef.current = pageRef.current;
    setPage('chat');
  }, [guest, user, view, setPage]);

  /** Closing the sign-in sheet without signing in drops a parked handoff. */
  const openSignIn = useCallback((open: boolean) => {
    setSignInOpen(open);
    if (!open) rememberPendingChat(null);
  }, []);

  const retry = useCallback(() => { void boot(goalRef.current); }, [boot]);

  /** Guests may read; any write raises the sign-in sheet. */
  const requireAccount = useCallback(() => {
    if (guestRef.current) { setSignInOpen(true); return false; }
    return true;
  }, []);

  const choose = useCallback((topic: Topic) => {
    stream.current?.abort();
    stream.current = null;
    remember(TOPIC_KEY, topic.id);
    setSelected(topic);
    setPack(null);
    setJob(null);
    setError('');
    setJobError('');
    setPage('lesson');
    packTopic.current = topic.id;
    apiGet(`/api/learning/content/${encodeURIComponent(topic.id)}`)
      .then((next: Pack) => {
        void savePack(packOwnerId(), topic.id, next);
        if (packTopic.current === topic.id) setPack(next);
      })
      .catch(async () => {
        const cached = await loadPack(packOwnerId(), topic.id);
        if (cached && packTopic.current === topic.id) setPack(cached);
      });
  }, [packOwnerId, setPage]);

  const navigate = useCallback((next: Page, topicId?: string) => {
    // Legacy alias: 'kit-practice' deep links (Lesson "Quiz this place", kit
    // "Start quiz") land on the Practice page's Quests tab with the quiz
    // runner open. Normalized before the guest gate so guests keep the
    // place-quiz runner (server-graded for guests).
    let target: Page = next;
    if (target === 'kit-practice') {
      preselectPractice('quests', true);
      target = 'practice';
    }
    if (guestRef.current && !GUEST_PAGES.has(target)) { setSignInOpen(true); return; }
    if (target !== 'chat') chatBackRef.current = pageRef.current;
    if (topicId) {
      const found = topics.find((topic) => topic.id === topicId);
      if (found && target === 'lesson') { choose(found); return; }
      if (found) setSelected(found);
    }
    setPage(target);
  }, [choose, setPage, topics]);

  const switchUniverse = useCallback(async (next: string) => {
    if (next === goalRef.current || switching) return;
    stream.current?.abort();
    stream.current = null;
    setSwitching(true);
    remember(TOPIC_KEY, null);
    setGoalState(next as UniverseId);
    applyUniverse(next);
    setSelected(null);
    setPack(null);
    setJob(null);
    setDashboard(null);
    setPlan(null);
    packTopic.current = '';
    setPage('dashboard');
    if (!guestRef.current) {
      try { setUser(await apiPatch('/api/me', { activeGoal: next })); }
      catch { /* the local switch still works; it just will not persist */ }
    }
    setSwitching(false);
    const curriculum = await apiGet(`/api/curriculum/${next}`).catch(() => null);
    if (curriculum?.topics?.length) {
      setTopics(curriculum.topics);
      if (guestRef.current) setTopics(curriculum.topics.map((topic: Topic) => ({ ...topic, status: 'available' })));
      else void hydrate(next, curriculum.topics);
    }
  }, [hydrate, setPage, switching]);

  /** Ask the swarm to research and publish a fresh kit for a topic. */
  const start = useCallback(async (topic: Topic, regenerate = false) => {
    if (!requireAccount()) return;
    stream.current?.abort();
    stream.current = null;
    setSelected(topic);
    setPage('lesson');
    setError('');
    setJobError('');
    // Keep the local chapter on screen while the optional AI expansion runs.
    setJob({
      id: '', topicId: topic.id, status: 'queued', stage: 'Companion',
      generationMode: 'complete_chapter', readingLevel: 'beginner',
      message: regenerate ? 'The party is re-researching this place…' : 'The party is setting out…',
    });
    let created: Job;
    try {
      // One generation type: exhaustive complete chapter, beginner-friendly
      // explanations. No small/mid/high or level choice is sent.
      created = await apiPost('/api/jobs', { topicId: topic.id, generationMode: 'complete_chapter', readingLevel: 'beginner', regenerate });
    } catch (e) {
      setJob(null);
      setJobError((e as Error)?.message || 'Unable to open this place.');
      return;
    }
    setJob(created);

    let finished = false;
    const finish = async (state: Job) => {
      finished = true;
      stream.current?.abort();
      stream.current = null;
      if (state.status === 'failed') {
        setJob(null);
        setJobError(state.message || 'The party could not finish this place.');
        void refresh().catch(() => {});
        return;
      }
      try {
        const next = await apiGet(`/api/content/${created.id}`);
        void savePack(packOwnerId(), topic.id, next);
        if (packTopic.current === topic.id || !packTopic.current) { packTopic.current = topic.id; setPack(next); }
      } catch { /* the job view keeps polling state */ }
      setJob(null);
      await refresh().catch(() => {});
    };

    // Item 23: fetch-stream with the Authorization header — the bearer
    // token no longer rides in a `?token=` URL (EventSource cannot send
    // headers, which is why the old code needed it).
    const controller = new AbortController();
    stream.current = controller;
    let recovered = false;
    const recover = () => {
      if (recovered || finished || controller.signal.aborted) return;
      recovered = true;
      let checks = 0;
      const attempt = async () => {
        if (finished || controller.signal.aborted) return;
        checks += 1;
        let state: Job | null = null;
        try {
          state = await apiGet(`/api/jobs/${created.id}`, { signal: controller.signal });
        } catch (e) {
          if (finished || controller.signal.aborted || (e as any)?.name === 'AbortError') return;
          const status = (e as { status?: number })?.status;
          if (status === 401 || status === 404) {
            setJob(null);
            setJobError(status === 401 ? 'Your session expired — sign in again, then try again.' : 'That chapter could not be found. Reopen the place to check its latest state.');
            return;
          }
          state = null;
        }
        if (finished || controller.signal.aborted) return;
        if (state?.status === 'completed' && (state as any).package) { await finish(state); return; }
        if (state?.status === 'failed') { await finish(state); return; }
        if (checks < 3600) { setJob(state || created); window.setTimeout(attempt, 1000); }
        else {
          setJob(state || created);
          setJobError('This chapter is taking longer than usual. Keep this place open or return later — the job is still saved and will continue safely.');
        }
      };
      void attempt();
    };
    void streamGet(`/api/jobs/${created.id}/events`, ({ event, data }) => {
      if (event !== 'message' && event !== 'job') return;
      const state = (typeof data === 'string' ? JSON.parse(data) : data) as Job;
      if (!state || typeof state !== 'object') return;
      setJob(state);
      if (state.status === 'completed' || state.status === 'failed') void finish(state);
    }, controller.signal).then(() => {
      // Clean EOF without a terminal event is a stall, not completion.
      if (!finished && !controller.signal.aborted) recover();
    }).catch((error: any) => {
      if (error?.name === 'AbortError' || controller.signal.aborted) return;
      recover();
    });
  }, [packOwnerId, refresh, requireAccount, setPage]);

  const activateEdition = useCallback(async (topic: Topic, editionId: string) => {
    await apiPost(`/api/learning/editions/${encodeURIComponent(topic.id)}/${encodeURIComponent(editionId)}/activate`, {});
    const next: Pack = await apiGet(`/api/learning/content/${encodeURIComponent(topic.id)}`);
    void savePack(packOwnerId(), topic.id, next);
    if (packTopic.current === topic.id) setPack(next);
  }, [packOwnerId]);

  const complete = useCallback(async (topic: Topic) => {
    if (!requireAccount()) return;
    try {
      await apiPost('/api/learning/progress', { topicId: topic.id, completed: true });
      setProgress((prev) => [...prev.filter((row) => row.topicId !== topic.id), { topicId: topic.id, completed: true }]);
      setTopics((prev) => prev.map((item) => (item.id === topic.id ? { ...item, status: 'complete' } : item)));
      const data = await apiGet(`/api/dashboard?goal=${encodeURIComponent(goalRef.current)}`).catch(() => null);
      if (data) {
        setDashboard(data);
        if (Array.isArray((data as any)?.nudges) && (data as any).nudges.length) setCompanionNudge(true);
      }
    } catch (e) {
      setError((e as Error)?.message || 'Could not light this place.');
    }
  }, [requireAccount]);

  /** Signed-in learners go straight in; first-timers meet the onboarding stepper. */
  const proceed = useCallback((nextUser?: User | null) => {
    setSignInOpen(false);
    const person = nextUser ?? userRef.current;
    const ready = Boolean(person?.goals?.length) || stored(ONBOARDED_KEY) === '1';
    setView(ready ? 'app' : 'onboarding');
  }, []);

  const signIn = useCallback(() => {
    const mode = auth?.mode || auth?.authMode;
    if (mode === 'demo') {
      if (guestRef.current) {
        // A guest is a local reading shell; "sign in" swaps in the real demo
        // session before continuing so gated writes (and a parked chat
        // handoff) work afterwards.
        setGuest(false);
        remember(GUEST_KEY, null);
        apiGet('/api/session')
          .then((session) => {
            const me = (session?.user as User) || null;
            if (me) setUser(me);
            proceed(me);
          })
          .catch(() => proceed());
        return;
      }
      proceed();
      return;
    }
    remember('eduswarm.auth.attemptedAt', String(Date.now()));
    window.location.assign(`${API}/auth/google`);
  }, [auth, proceed]);

  const signOut = useCallback(async () => {
    const refreshToken = getRefreshToken();
    // Revoke server-side first (bearer + refresh session), then drop local copies.
    try { await apiPost('/auth/logout', { refreshToken }); } catch { /* cookie clearing is best-effort */ }
    await clearSignOutCaches().catch(() => undefined);
    clearTokens();
    // A shared browser must not hand the next account the previous one's
    // parked companion context or chat session.
    rememberPendingChat(null);
    setChatContext(null);
    setChatSessionIdState(null);
    setCompanionNudge(false);
    remember(CHAT_SESSION_KEY, null);
    setUser(null);
    setDashboard(null);
    setPlan(null);
    setProgress([]);
    setSpaces([]);
    setActiveSpaceIdState(null);
    remember(SPACE_KEY, null);
    setGuest(false);
    remember(GUEST_KEY, null);
    remember(PAGE_KEY, 'dashboard');
    remember('eduswarm.auth.attemptedAt', null);
    setPageState('dashboard');
    setView('landing');
  }, []);

  const enterGuest = useCallback(async () => {
    if (user) return;
    const activeGoal = goalRef.current;
    const curriculum = await apiGet(`/api/curriculum/${activeGoal}`).catch(() => null);
    if (!curriculum?.topics?.length) { setError('The map service is still waking up. Please try again in a few seconds.'); return; }
    remember(GUEST_KEY, '1');
    setGuest(true);
    setUser(GUEST_USER);
    setProgress([]);
    setDashboard(null);
    setPlan(null);
    setTopics(curriculum.topics.map((topic: Topic) => ({ ...topic, status: 'available' })));
    setPage('dashboard');
    setView('app');
  }, [setPage, user]);

  /** The landing page's universe cards: tint the page and remember the pick. */
  const preferUniverse = useCallback((next: string) => {
    const safe = universeById(next).id;
    setPreferred(safe);
    setGoalState(safe);
    applyUniverse(safe);
  }, []);

  const enterApp = useCallback(() => setView('app'), []);
  const beginOnboarding = useCallback(() => setView('onboarding'), []);

  const finishOnboarding = useCallback(async (payload: OnboardingPayload) => {
    const updated: User = await apiPost('/api/onboarding', payload);
    remember(ONBOARDING_KEY, JSON.stringify(payload));
    remember(ONBOARDED_KEY, '1');
    remember(TOPIC_KEY, null);
    setUser(updated);
    setGoalState(payload.goal);
    applyUniverse(payload.goal);
    setSelected(null);
    setPack(null);
    setDashboard(null);
    setPlan(null);
    packTopic.current = '';
    setPage('dashboard');
    setView('app');
    const curriculum = await apiGet(`/api/curriculum/${payload.goal}`).catch(() => null);
    if (curriculum?.topics?.length) {
      setTopics(curriculum.topics);
      void hydrate(payload.goal, curriculum.topics);
    }
  }, [hydrate, setPage]);

  /** Summon the companion (Ctrl+J). Guests open the interactive preview
   *  with their context parked; it resumes after sign-in instead of being
   *  dropped. */
  const openChat = useCallback((context?: ChatContext) => {
    const passage = context?.passage ? context.passage.slice(0, 3000) : undefined;
    // Tutorial ids are deduped and capped client-side as UX only; the server
    // re-validates count and existence on the message POST.
    const tutorialIds = context?.tutorialIds?.length
      ? [...new Set(context.tutorialIds)].slice(0, 3)
      : undefined;
    const next: ChatContext = {
      passage,
      tutorialIds,
      topicId: context?.topicId || selectedRef.current?.id,
      craft: cleanCraftContext(context?.craft),
      workspace: cleanWorkspaceContext(context?.workspace),
    };
    if (guestRef.current) {
      rememberPendingChat(next);
      setChatContext(next);
      if (pageRef.current !== 'chat') chatBackRef.current = pageRef.current;
      setPage('chat');
      return;
    }
    rememberPendingChat(null);
    setChatContext(next);
    if (pageRef.current !== 'chat') chatBackRef.current = pageRef.current;
    setChatOpen(false);
    setPage('chat');
  }, []);

  const closeChat = useCallback(() => setChatOpen(false), []);
  const backFromChat = useCallback(() => { setPage(chatBackRef.current === 'chat' ? 'dashboard' : chatBackRef.current); }, []);

  const clearChatPassage = useCallback(() => {
    setChatContext((prev) => (prev ? { ...prev, passage: undefined } : prev));
  }, []);

  /** Staged passage + tutorials clear together on send (the chip lifecycle). */
  const clearChatContext = useCallback(() => {
    setChatContext((prev) => (prev ? { ...prev, passage: undefined, tutorialIds: undefined, craft: undefined } : prev));
  }, []);

  const clearChatCraft = useCallback(() => {
    setChatContext((prev) => (prev ? { ...prev, craft: undefined } : prev));
  }, []);

  const setChatTutorials = useCallback((ids: string[]) => {
    const tutorialIds = [...new Set(ids || [])].slice(0, 3);
    setChatContext((prev) => ({ ...prev, tutorialIds: tutorialIds.length ? tutorialIds : undefined }));
  }, []);

  const setChatSession = useCallback((id: string) => {
    setChatSessionIdState(id || null);
    remember(CHAT_SESSION_KEY, id || null);
  }, []);

  /** Name (or rename) the companion; optimistic locally, persisted on the user row. */
  const setCompanion = useCallback(async (name: string, shellId: CompanionPreference['shellId']) => {
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!clean || !userRef.current) return;
    const person = userRef.current;
    setUser({
      ...person,
      preferences: { ...(person.preferences || {}), companion: { name: clean, shellId } },
    });
    try {
      setUser(await apiPatch('/api/me', { preferences: { companion: { name: clean, shellId } } }));
    } catch {
      /* the local name still stands for this session; server truth re-syncs on reload */
    }
  }, []);

  const companion = companionOf(user);
  const companionNameValue = companion?.name || 'Companion';

  const completed = useMemo(() => new Set(progress.filter((row) => row.completed).map((row) => row.topicId)), [progress]);
  const mastery = useMemo(
    () => new Map<string, TopicMastery>((dashboard?.topicMastery || []).map((item) => [item.topicId, item])),
    [dashboard],
  );

  const value = useMemo<AppState>(() => ({
    status, error, view, user, guest, auth, goal, preferred, page, topics, progress, dashboard, plan, selected, pack, job, jobError,
    switching, palette, signInOpen, guestNote, chatOpen, chatContext, chatSessionId, immersive, setImmersive, companion, companionName: companionNameValue, setCompanion, companionNudge, setCompanionNudge, completed, mastery,
    spaces, activeSpaceId, setActiveSpace, refreshSpaces,
    retry, navigate, choose, start, activateEdition, complete, switchUniverse, preferUniverse, refresh, requireAccount,
    openPalette: setPalette, openSignIn, openChat, closeChat, backFromChat, clearChatPassage, clearChatContext, clearChatCraft, setChatTutorials, setChatSession,
    dismissGuestNote: () => setGuestNote(false),
    signIn, proceed, signOut, enterGuest, enterApp, beginOnboarding, finishOnboarding, setUser,
    clearJobError: () => setJobError(''),
  }), [
    status, error, view, user, guest, auth, goal, preferred, page, topics, progress, dashboard, plan, selected, pack, job, jobError,
    switching, palette, signInOpen, guestNote, chatOpen, chatContext, chatSessionId, immersive, setImmersive, companion, companionNameValue, setCompanion, companionNudge, setCompanionNudge, completed, mastery,
    spaces, activeSpaceId, setActiveSpace, refreshSpaces,
    retry, navigate, choose, start, activateEdition, complete, switchUniverse, preferUniverse, refresh, requireAccount,
    openChat, openSignIn, closeChat, backFromChat, clearChatPassage, clearChatContext, clearChatCraft, setChatTutorials, setChatSession,
    signIn, proceed, signOut, enterGuest, enterApp, beginOnboarding, finishOnboarding,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside <AppProvider>');
  return value;
}

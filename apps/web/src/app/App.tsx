/** Root: boot → landing / onboarding / app shell, with overlays on top. */
import { useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './store';
import { PageTransition } from '../motion/primitives';
import { ToastProvider } from '../components/primitives';
import { BootScreen, ErrorScreen } from './shell/Screens';
import { Shell } from './shell/Shell';
import { SignInSheet } from './shell/SignInSheet';
import { SearchPalette } from './shell/SearchPalette';
import { Pages } from '../pages/Pages';
import { Landing } from '../pages/Landing';
import { Onboarding } from '../pages/Onboarding';
import { KitGallery } from '../pages/KitGallery';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useVisualViewport } from '../lib/useVisualViewport';
import { DuelArena } from '../features/arena/DuelArena';
import { parseDuelParams, stripDuelParam } from '../features/arena/duelParams';
import { CosmeticSvgDefs } from '../features/profile/CosmeticSvgDefs';
import { UnlockToastProvider, useUnlockToasts } from '../features/profile/UnlockToast';
import { ClaimPage, claimDuelToken, clearPendingClaim, DUEL_ITEM_LABELS, readPendingClaim } from '../features/profile/DuelClaimGate';
import { PublicProfile } from '../features/profile/PublicProfile';

function readClaimToken(): string | null {
  try {
    const url = new URL(window.location.href);
    // Scope: `/claim?t=` or an explicit `?claim=`. A stray `t` on another page
    // (a lesson deep link, a search) must never hijack the route.
    const explicit = url.searchParams.get('claim');
    const onClaimPath = /^\/claim\/?$/.test(url.pathname);
    const token = explicit || (onClaimPath ? url.searchParams.get('t') : null);
    if (!token) return null;
    return token.length > 10 && token.length < 8192 ? token : null;
  } catch { return null; }
}

function readPublicHandle(): string | null {
  try {
    const match = window.location.pathname.match(/^\/u\/([a-zA-Z0-9_]{3,24})\/?$/);
    return match ? match[1].toLowerCase() : null;
  } catch { return null; }
}

function stripRoute(): void {
  try { window.history.replaceState(null, '', '/'); } catch { /* non-browser */ }
}

function Root() {
  useVisualViewport();
  const { status, view, page, selected, navigate, user, guest } = useApp();
  const { pushUnlocks } = useUnlockToasts();
  const kitLandedRef = useRef(false);
  useEffect(() => {
    if (kitLandedRef.current || view !== 'app') return;
    if (new URLSearchParams(window.location.search).has('kitSlug')) {
      kitLandedRef.current = true;
      navigate('practice');
    }
  }, [view, navigate]);
  // Incoming Friendly Duel links land on the full-bleed duel shell BEFORE
  // boot or Landing. useState (never useMemo): stripping the query with
  // history.replaceState does not re-render, so the exit must set state.
  const [duelParam, setDuelParam] = useState(() => parseDuelParams(window.location.search));
  // In-app duel launcher (Arena → Contests): the studio dispatches the invite
  // instead of opening a second tab, so the duel shell mounts in this scope.
  useEffect(() => {
    const onOpenDuel = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail !== 'string') return;
      const params = parseDuelParams(`?${detail.replace(/^\?/, '')}`);
      if (params) setDuelParam(params);
    };
    window.addEventListener('eduswarm:open-duel', onOpenDuel);
    return () => window.removeEventListener('eduswarm:open-duel', onOpenDuel);
  }, []);
  // Claim links and public dossiers are SPA paths, not react-router routes:
  // parse once in a state initializer, strip with history.replaceState, and
  // clear the state on exit so the change re-renders.
  const [claimToken, setClaimToken] = useState(() => readClaimToken());
  const [publicHandle, setPublicHandle] = useState(() => readPublicHandle());
  const pendingClaimRef = useRef(false);

  // A claim saved before Google OAuth finishes here: the user just became
  // authenticated, so redeem once, toast the unlocks and open the profile.
  useEffect(() => {
    if (pendingClaimRef.current || !user || guest) return;
    const pending = readPendingClaim();
    if (!pending) return;
    pendingClaimRef.current = true;
    claimDuelToken(pending)
      .then((result) => {
        clearPendingClaim();
        if (Array.isArray(result.unlocks) && result.unlocks.length) pushUnlocks(result.unlocks);
        else if (Array.isArray(result.items)) {
          pushUnlocks(result.items.map((id) => ({
            id,
            name: DUEL_ITEM_LABELS[id] || id,
            kind: id.startsWith('frame') ? 'frame' : id.startsWith('title') ? 'title' : undefined,
          })));
        }
        setClaimToken(null);
        stripRoute();
        navigate('profile');
      })
      .catch((error: { status?: number }) => {
        // Expired or already-used tokens are dead weight; a network error keeps it.
        if (error?.status === 400 || error?.status === 409) clearPendingClaim();
        pendingClaimRef.current = false;
      });
  }, [user, guest, navigate, pushUnlocks]);

  // Dev-only living style guide: /?kit
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('kit')) return <KitGallery />;
  if (claimToken) {
    return (
      <>
        <ClaimPage token={claimToken} onDone={() => { stripRoute(); setClaimToken(null); }} />
        <SignInSheet />
      </>
    );
  }
  if (publicHandle) {
    return (
      <>
        <PublicProfile handle={publicHandle} onExit={() => { stripRoute(); setPublicHandle(null); }} />
        <SignInSheet />
      </>
    );
  }
  if (duelParam) {
    return (
      <>
        <DuelArena
          params={duelParam}
          onExitToApp={() => {
            stripDuelParam();
            setDuelParam(null);
          }}
        />
        <SignInSheet />
      </>
    );
  }
  if (status === 'booting') return <BootScreen />;
  if (status === 'error') return <ErrorScreen />;
  return (
    <>
      {view === 'landing' && <Landing />}
      {view === 'onboarding' && <Onboarding />}
      {view === 'app' && (
        <Shell>
          {/* Entrance-only page transition: AnimatePresence kept completed
              exits mounted (the exiting wrapper re-rendered the NEW page and
              never unmounted), so every navigation left an invisible duplicate
              page with live effects. The keyed remount still plays the spring
              entrance; the outgoing page unmounts synchronously. */}
          <PageTransition key={page === 'lesson' ? `lesson:${selected?.id || ''}` : page}>
            <Pages />
          </PageTransition>
        </Shell>
      )}
      <SignInSheet />
      <SearchPalette />
    </>
  );
}

export function App() {
  return (
    <ToastProvider>
      <UnlockToastProvider>
        <AppProvider>
          <ErrorBoundary>
            <CosmeticSvgDefs />
            <Root />
          </ErrorBoundary>
        </AppProvider>
      </UnlockToastProvider>
    </ToastProvider>
  );
}

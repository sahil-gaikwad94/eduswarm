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

function Root() {
  useVisualViewport();
  const { status, view, page, selected, navigate } = useApp();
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
  // Dev-only living style guide: /?kit
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('kit')) return <KitGallery />;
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
      <AppProvider>
        <ErrorBoundary>
          <Root />
        </ErrorBoundary>
      </AppProvider>
    </ToastProvider>
  );
}

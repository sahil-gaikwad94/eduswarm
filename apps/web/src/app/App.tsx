/** Root: boot → landing / onboarding / app shell, with overlays on top. */
import { useEffect, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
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
import { SwarmChatDrawer } from '../components/SwarmChatDrawer';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useVisualViewport } from '../lib/useVisualViewport';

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
  // Dev-only living style guide: /?kit
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('kit')) return <KitGallery />;
  if (status === 'booting') return <BootScreen />;
  if (status === 'error') return <ErrorScreen />;
  return (
    <>
      {view === 'landing' && <Landing />}
      {view === 'onboarding' && <Onboarding />}
      {view === 'app' && (
        <Shell>
          {/* mode="sync" (5.0): "wait" could strand an entering lazy page at
              its exit values (opacity 0) when the chunk resolved after the
              exit completed. Sync crossfades and mounts immediately. */}
          <AnimatePresence mode="sync" initial={false}>
            <PageTransition key={page === 'lesson' ? `lesson:${selected?.id || ''}` : page}>
              <Pages />
            </PageTransition>
          </AnimatePresence>
        </Shell>
      )}
      <SignInSheet />
      <SearchPalette />
      {view === 'app' && <SwarmChatDrawer />}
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

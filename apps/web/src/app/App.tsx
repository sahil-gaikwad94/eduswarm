/** Root: boot → landing / onboarding / app shell, with overlays on top. */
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

function Root() {
  const { status, view, page, selected } = useApp();
  if (status === 'booting') return <BootScreen />;
  if (status === 'error') return <ErrorScreen />;
  return (
    <>
      {view === 'landing' && <Landing />}
      {view === 'onboarding' && <Onboarding />}
      {view === 'app' && (
        <Shell>
          <AnimatePresence mode="wait" initial={false}>
            <PageTransition key={page === 'lesson' ? `lesson:${selected?.id || ''}` : page}>
              <Pages />
            </PageTransition>
          </AnimatePresence>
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
        <Root />
      </AppProvider>
    </ToastProvider>
  );
}

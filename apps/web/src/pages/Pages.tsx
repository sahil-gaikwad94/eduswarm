/** Page router. Each destination is a pure view over the store.
 *  Item 17: in-app pages are React.lazy code-split chunks (Landing stays
 *  eager in App.tsx — it is the front door, not an in-app page). Deep-link
 *  page aliases (library/discussions/quest/agora/kit-practice…) are
 *  normalized in store.tsx before they reach here. 'practice' is the ONE
 *  Practice destination; 'plan' stays the Today/Mission page. */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useApp } from '../app/store';
import { Skeleton } from '../components/primitives';
import { ErrorBoundary } from '../components/ErrorBoundary';

const Flashcards = lazy(() => import('./Flashcards').then((m) => ({ default: m.Flashcards })));
const Home = lazy(() => import('./Home').then((m) => ({ default: m.Home })));
const SwarmChatPage = lazy(() => import('./Chat').then((m) => ({ default: m.SwarmChatPage })));
const Lesson = lazy(() => import('./Lesson').then((m) => ({ default: m.Lesson })));
const Mission = lazy(() => import('./Mission').then((m) => ({ default: m.Mission })));
const Mistakes = lazy(() => import('./Mistakes').then((m) => ({ default: m.Mistakes })));
const Practice = lazy(() => import('./Practice').then((m) => ({ default: m.Practice })));
const Profile = lazy(() => import('./Profile').then((m) => ({ default: m.Profile })));
const Progress = lazy(() => import('./Progress').then((m) => ({ default: m.Progress })));
const Discover = lazy(() => import('./Discover').then((m) => ({ default: m.Discover })));
const Sources = lazy(() => import('./Sources').then((m) => ({ default: m.Sources })));
const Agora = lazy(() => import('./Agora').then((m) => ({ default: m.Agora })));
const Spaces = lazy(() => import('./Spaces').then((m) => ({ default: m.Spaces })));
const MissionsPage = lazy(() => import('./Missions').then((m) => ({ default: m.MissionsPage })));

function PageSkeleton() {
  return (
    <div className="page-skeleton" aria-hidden>
      <Skeleton kind="title" />
      <Skeleton kind="line" />
      <Skeleton kind="line" />
      <Skeleton kind="card" />
    </div>
  );
}

let pageMountSeen = false;

/** Focus + announce AFTER the routed page has mounted (H2). Mounted inside
 *  Suspense, so a lazy chunk has resolved and its <h1> exists — the old
 *  Shell effect raced the chunk and read the previous page. Keyed by
 *  page+selected in App.tsx (PageTransition key), so this runs on page
 *  changes only; the palette keeps its own focus management meanwhile. */
function PageMount({ children }: { children: React.ReactNode }) {
  const { palette } = useApp();
  const [announce, setAnnounce] = useState('');
  const first = useRef(!pageMountSeen);
  useEffect(() => {
    if (first.current) { pageMountSeen = true; first.current = false; return undefined; }
    const main = document.getElementById('main');
    if (!main) return undefined;
    const heading = main.querySelector('h1')?.textContent?.trim();
    if (heading) setAnnounce(heading);
    if (!palette) main.focus({ preventScroll: true });
    return undefined;
    // Mount-only by design: this instance mounts once per page change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">{announce}</div>
      {children}
    </>
  );
}

export function Pages() {
  const { page, selected, navigate } = useApp();
  const resetKey = page === 'lesson' ? `lesson:${selected?.id || ''}` : page;
  return (
    <ErrorBoundary resetKey={resetKey} onHome={() => navigate('dashboard')}>
      <Suspense fallback={<PageSkeleton />}>
        <PageMount>
          <RoutedPage page={page} />
        </PageMount>
      </Suspense>
    </ErrorBoundary>
  );
}

function RoutedPage({ page }: { page: ReturnType<typeof useApp>['page'] }) {
  switch (page) {
    case 'dashboard': return <Home />;
    case 'plan': return <Mission />;
    case 'lesson': return <Lesson />;
    case 'kit-practice': return <Practice />;
    case 'flashcards': return <Flashcards />;
    case 'mistakes': return <Mistakes />;
    case 'discover':
    case 'library': return <Discover />;
    case 'sources': return <Sources />;
    case 'chat': return <SwarmChatPage />;
    case 'progress': return <Progress />;
    case 'profile': return <Profile />;
    case 'practice': return <Agora />;
    case 'spaces': return <Spaces />;
    case 'missions': return <MissionsPage />;
    // A stale stored page from an older build lands on Home, never a blank screen.
    default: return <Home />;
  }
}

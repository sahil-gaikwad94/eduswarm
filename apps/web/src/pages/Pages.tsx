/**
 * Page router — five destinations plus the reading surface.
 * Orbit · Practice · Reads · You · Swarm (+ Chapter). Legacy page values are
 * normalized in store.tsx (agora/arena/quest → practice, progress → you,
 * library → reads, sources/missions/spaces/plan → practice's deeper stations).
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useApp } from '../app/store';
import { Skeleton } from '../components/ui';
import { ErrorBoundary } from '../components/ErrorBoundary';

const Orbit = lazy(() => import('./Orbit').then((m) => ({ default: m.Orbit })));
const Practice = lazy(() => import('./Practice').then((m) => ({ default: m.Practice })));
const Reads = lazy(() => import('./Reads').then((m) => ({ default: m.Reads })));
const You = lazy(() => import('./You').then((m) => ({ default: m.You })));
const Agent = lazy(() => import('./Agent').then((m) => ({ default: m.Agent })));
const Chapter = lazy(() => import('./Chapter').then((m) => ({ default: m.Chapter })));
const Flashcards = lazy(() => import('./Flashcards').then((m) => ({ default: m.Flashcards })));

function PageSkeleton() {
  return (
    <div className="stack" style={{ gap: 14 }}>
      <Skeleton kind="title" />
      <Skeleton kind="line" />
      <Skeleton kind="line" style={{ width: '72%' }} />
      <Skeleton kind="card" style={{ marginTop: 10 }} />
      <div className="grid-2">
        <Skeleton kind="card" />
        <Skeleton kind="card" />
      </div>
    </div>
  );
}

let pageMountSeen = false;

/** Focus + announce AFTER the routed page mounts (inside Suspense), so the
 *  heading is real even when a lazy chunk resolved late. */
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
    case 'dashboard': return <Orbit />;
    case 'practice':
    case 'kit-practice': return <Practice />;
    case 'discover':
    case 'library': return <Reads />;
    case 'profile':
    case 'progress': return <You />;
    case 'chat': return <Agent />;
    case 'lesson': return <Chapter />;
    case 'flashcards': return <Flashcards />;
    // Legacy destinations that now live inside the five worlds.
    case 'sources':
    case 'spaces':
    case 'missions':
    case 'plan':
    case 'mistakes': return <Practice />;
    default: return <Orbit />;
  }
}

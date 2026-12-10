/** Page router. Each destination is a pure view over the store.
 *  Item 17: in-app pages are React.lazy code-split chunks (Landing stays
 *  eager in App.tsx — it is the front door, not an in-app page). Deep-link
 *  page aliases (library/discussions/quest…) are normalized in store.tsx
 *  before they reach here, so the switch below is unchanged. */
import { Suspense, lazy } from 'react';
import { useApp } from '../app/store';
import { Skeleton } from '../components/primitives';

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

export function Pages() {
  const { page } = useApp();
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RoutedPage page={page} />
    </Suspense>
  );
}

function RoutedPage({ page }: { page: ReturnType<typeof useApp>['page'] }) {
  switch (page) {
    case 'dashboard': return <Home />;
    case 'plan': return <Mission />;
    case 'lesson': return <Lesson />;
    case 'practice':
    case 'kit-practice': return <Practice />;
    case 'flashcards': return <Flashcards />;
    case 'mistakes': return <Mistakes />;
    case 'discover':
    case 'library': return <Discover />;
    case 'sources': return <Sources />;
    case 'chat': return <SwarmChatPage />;
    case 'progress': return <Progress />;
    case 'profile': return <Profile />;
    case 'agora': return <Agora />;
    case 'spaces': return <Spaces />;
    case 'missions': return <MissionsPage />;
    // A stale stored page from an older build lands on Home, never a blank screen.
    default: return <Home />;
  }
}

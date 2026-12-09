/** Page router. Each destination is a pure view over the store. */
import { useApp } from '../app/store';
import { Flashcards } from './Flashcards';
import { Home } from './Home';
import { SwarmChatPage } from './Chat';
import { Lesson } from './Lesson';
import { Mission } from './Mission';
import { Mistakes } from './Mistakes';
import { Practice } from './Practice';
import { Profile } from './Profile';
import { Progress } from './Progress';
import { Discover } from './Discover';
import { Sources } from './Sources';
import { Agora } from './Agora';

export function Pages() {
  const { page } = useApp();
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
    // A stale stored page from an older build lands on Home, never a blank screen.
    default: return <Home />;
  }
}

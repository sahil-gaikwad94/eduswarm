/** App shell: sidebar + top bar + page frame + dock, plus the guest banner. */
import { useEffect } from 'react';
import { GraduationCap, X } from 'lucide-react';
import { useApp } from '../store';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { Dock } from './Dock';

function GuestBar() {
  const { dismissGuestNote, signIn } = useApp();
  return (
    <div className="guest-bar" role="status">
      <p>
        <b>Guest mode</b> — reading is free, progress isn’t saved.{' '}
        <button type="button" onClick={signIn}>Sign in free</button>
      </p>
      <button type="button" className="icon-btn" onClick={dismissGuestNote} aria-label="Dismiss guest notice">
        <X size={16} />
      </button>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { guest, guestNote, page, selected, chatOpen, openChat, dismissGuestNote, signIn } = useApp();

  // Scroll-to-top on page change stays here. Focus + heading announce moved
  // to PageMount (pages/Pages.tsx): the routed page must be mounted first,
  // otherwise a lazy chunk races this effect and the old heading is read.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [page, selected?.id]);

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <Sidebar />
      <div className="main">
        <Topbar />
        {guest && guestNote && <GuestBar />}
        <main id="main" tabIndex={-1}>{children}</main>
      </div>
      {!chatOpen && page !== 'chat' && page !== 'lesson' && (
        <button
          type="button"
          className="dean-fab"
          onClick={() => openChat({ topicId: selected?.id })}
          aria-label="Ask the Dean (Ctrl+J)"
          title="Ask the Dean · Ctrl+J"
        >
          <GraduationCap size={18} />
          <span>Ask the Dean</span>
        </button>
      )}
      <Dock />
    </div>
  );
}

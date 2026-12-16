/** App shell: sidebar + top bar + page frame + dock, plus the guest banner. */
import { useEffect } from 'react';
import { X } from 'lucide-react';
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
  const { guest, guestNote, page, selected, dismissGuestNote, signIn } = useApp();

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
        {page !== 'chat' && <Topbar />}
        {guest && guestNote && <GuestBar />}
        <main id="main" tabIndex={-1}>{children}</main>
      </div>
      {/* The centre agent badge in the dock (and rail card on desktop) is the
          one agent affordance since 5.0 — the old floating FAB is retired. */}
      <Dock />
    </div>
  );
}

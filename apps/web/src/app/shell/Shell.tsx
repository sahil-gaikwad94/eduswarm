/** App shell: sidebar + top bar + page frame + dock, plus the guest banner. */
import { useEffect, useRef, useState } from 'react';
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
  const [announce, setAnnounce] = useState('');
  const firstPage = useRef(true);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    // Item 12 (a11y): a page switch must move focus to <main> and announce
    // the new page heading, or keyboard/screen-reader users stay stranded
    // on the nav control that triggered the change. Skipped on first paint.
    if (firstPage.current) { firstPage.current = false; return; }
    const main = document.getElementById('main');
    if (!main) return;
    main.focus({ preventScroll: true });
    const heading = main.querySelector('h1')?.textContent?.trim();
    if (heading) setAnnounce(heading);
  }, [page, selected?.id]);

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="sr-only" role="status" aria-live="polite">{announce}</div>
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

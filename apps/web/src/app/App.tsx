/** Root: boot → landing / onboarding / shell. Overlays sit on top. */
import { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { AppProvider, useApp } from './store';
import { PageTransition } from '../motion/primitives';
import { ToastProvider } from '../components/ui';
import { BootScreen, ErrorScreen } from './shell/Screens';
import { Shell } from './shell/Shell';
import { SignInSheet } from './shell/SignInSheet';
import { SearchPalette } from './shell/SearchPalette';
import { Pages } from '../pages/Pages';
import { Landing } from '../pages/Landing';
import { Onboarding } from '../pages/Onboarding';
import { PublicProfileRoute } from '../pages/PublicProfile';
import { ArmillaryMark } from './shell/Mark';
import { Orb } from '../components/noosphere';
import { Button, Chip, Input, Notice, Segmented, Select, Skeleton, Status, Switch, TabsLine } from '../components/ui';
import { Pulse, RingLabel } from '../components/noosphere';
import { SwarmDrawer } from '../components/SwarmDrawer';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useVisualViewport } from '../lib/useVisualViewport';
import { massBurst } from '../motion/burst';

/**
 * Egg — type `moon` anywhere and the sky answers. A gift for the people who
 * read footers; it gives nothing and takes nothing, it just turns the orb
 * charged and says goodnight.
 */
function useMoonEgg(): void {
  useEffect(() => {
    let buffer = '';
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.length !== 1) return;
      buffer = (buffer + event.key.toLowerCase()).slice(-8);
      if (!buffer.endsWith('moon')) return;
      buffer = '';
      const at = { x: window.innerWidth / 2, y: window.innerHeight * 0.4 };
      massBurst(at, 'gold');
      window.setTimeout(() => massBurst({ x: at.x - 90, y: at.y + 30 }, 'good'), 160);
      window.setTimeout(() => massBurst({ x: at.x + 90, y: at.y + 30 }, 'good'), 260);
      document.documentElement.dataset.moon = 'on';
      window.setTimeout(() => { delete document.documentElement.dataset.moon; }, 2600);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

function Root() {
  useVisualViewport();
  useMoonEgg();
  const { status, view, page, selected } = useApp();
  // Dev-only living style guide: /?kit
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('kit')) return <StyleGuide />;
  if (status === 'booting') return <BootScreen />;
  if (status === 'error') return <ErrorScreen />;
  return (
    <>
      {/* A shared profile is its own page: no shell, no session needed. */}
      <PublicProfileRoute />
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
      {view === 'app' && <SwarmDrawer />}
    </>
  );
}

/** The dev style guide: every primitive the app is built from, one page. */
function StyleGuide() {
  const [tab, setTab] = useState('one');
  return (
    <div className="kit" style={{ padding: 'clamp(20px,4vw,48px)', display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 1080, marginInline: 'auto' }}>
      <header className="row" style={{ gap: 14 }}>
        <ArmillaryMark size={34} />
        <div><p className="mono">dev · /?kit</p><h1>Noösphere kit</h1></div>
      </header>

      <section className="card card-pad stack" style={{ gap: 10 }}>
        <p className="mono">type</p>
        <h1 style={{ fontSize: 'clamp(2rem,5vw,3.4rem)' }}>Fraunces display, 500</h1>
        <h2>Geist UI, second level</h2>
        <p className="dim">Body copy for long reading. <a className="link" href="#top">A link</a> · <span className="mono">mono eyebrow</span></p>
      </section>

      <section className="grid-2">
        <div className="card card-pad stack" style={{ gap: 10, alignItems: 'center' }}>
          <p className="mono" style={{ alignSelf: 'flex-start' }}>orb</p>
          <Orb size={140} dots={[{ id: 'a' }, { id: 'b', due: true }, { id: 'c', due: true }, { id: 'd' }]} />
          <div className="row" style={{ gap: 6 }}><Chip tone="outline">idle</Chip><Chip tone="accent">thinking</Chip></div>
        </div>
        <div className="card card-pad stack" style={{ gap: 10 }}>
          <p className="mono">buttons + chips</p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Button variant="primary">Primary</Button>
            <Button variant="ink">Ink</Button>
            <Button variant="soft">Soft</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="primary" loading>Loading</Button>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Chip>neutral</Chip><Chip tone="accent">accent</Chip><Chip tone="moss">moss</Chip><Chip tone="signal">signal</Chip><Chip tone="citron">citron</Chip>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Chip tone="outline">outline</Chip><Status tone="moss">live</Status><Status tone="signal">due</Status>
          </div>
        </div>
      </section>

      <section className="grid-2">
        <div className="card card-pad stack" style={{ gap: 10 }}>
          <p className="mono">fields</p>
          <Input label="Email" placeholder="you@example.com" />
          <Select label="Universe" defaultValue="gate-cs"><option value="gate-cs">GATE CS</option><option value="web-dev">Full-stack</option></Select>
          <Switch label="Private" checked onChange={() => {}} />
        </div>
        <div className="card card-pad stack" style={{ gap: 12 }}>
          <p className="mono">switches</p>
          <Segmented label="Station" value={tab} onChange={setTab} items={[{ id: 'one', label: 'Train' }, { id: 'two', label: 'Cards' }, { id: 'three', label: 'Exam' }]} />
          <TabsLine label="View" value={tab} onChange={setTab} items={[{ id: 'one', label: 'Edition' }, { id: 'two', label: 'Briefs', count: 3 }]} />
          <div className="row" style={{ gap: 8 }}><Skeleton kind="pill" /><Skeleton kind="line" /></div>
          <Notice tone="moss">Authored chapter, verified.</Notice>
        </div>
      </section>

      <section className="card card-pad stack" style={{ gap: 10 }}>
        <p className="mono">instruments</p>
        <div className="row" style={{ gap: 20, flexWrap: 'wrap' }}>
          <RingLabel value={72} size={64} />
          <Pulse days={[{ value: 0.4 }, { value: 0.8 }, { value: 0.2 }, { value: 1 }, { value: 0.6 }, { value: 0.9 }, { value: 0.3, today: true }]} mini />
        </div>
      </section>
    </div>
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

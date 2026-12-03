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

/* Landing and onboarding arrive in phase 6; until then they are simple doors. */
function Door({ title, text, action }: { title: string; text: string; action: React.ReactNode }) {
  return (
    <main className="screen">
      <div className="screen-card card">
        <h1>{title}</h1>
        <p>{text}</p>
        {action}
      </div>
    </main>
  );
}

function Landing() {
  const { user, proceed, signIn, enterGuest, auth } = useApp();
  const signedOut = (
    <div className="col">
      <button type="button" className="btn btn-ink btn-lg" onClick={signIn}>
        {auth?.mode === 'demo' ? 'Continue' : 'Sign in with Google'}
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => { void enterGuest(); }}>
        Explore without an account
      </button>
    </div>
  );
  const signedIn = (
    <button type="button" className="btn btn-primary btn-lg" onClick={proceed}>Start learning</button>
  );
  return (
    <Door
      title="eduSwarm"
      text="The study operating system. Landing page arrives in phase 6."
      action={user ? signedIn : signedOut}
    />
  );
}

function Onboarding() {
  const { finishOnboarding, user } = useApp();
  return (
    <Door
      title="Set up your universe"
      text="Onboarding arrives in phase 6. For now, start with GATE CSE and 60 minutes a day."
      action={(
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={() => {
            void finishOnboarding({
              name: user?.name || 'Learner', goal: 'gate-cs', goalTitle: 'Clear GATE CS', skillLevel: user?.skillLevel || 'beginner',
              dailyMinutes: user?.dailyMinutes || 60, targetDate: null, avatar: user?.avatar || { base: 'owl', color: 'ember', accessory: 'glasses' },
            });
          }}
        >
          Launch
        </button>
      )}
    />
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

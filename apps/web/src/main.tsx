import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './design/fonts.css';
import './design/tokens.css';
import './design/base.css';
import './design/ui.css';
import './design/noosphere.css';
import './design/shell.css';
import './design/boot.css';
import './design/orbit.css';
import './design/practice.css';
import './design/reads.css';
import './design/you.css';
import './design/cover.css';
import './design/profile.css';
import './design/studio.css';
import './design/agent.css';
import './design/chapter.css';
import './design/landing.css';
import './design/onboarding.css';
import './design/flashcards.css';
import './design/legacy.css';
import './design/workspace.css';
import './design/dean.css';

// The two latin variable fonts that paint first are preloaded statically
// from index.html (/fonts/preload-*.woff2, stable public copies that are
// also the latin @font-face srcs in fonts.css) — no runtime injection.

if ('serviceWorker' in navigator) {
  // Auto-update (no refresh banner: registerType 'autoUpdate' never fires
  // onNeedRefresh, and the toast system lives inside the React tree).
  // vite.config sets workbox skipWaiting+clientsClaim, so a deployed update
  // activates at once; reload ONCE into the new precache. Guards: skip the
  // reload on first install (no prior controller) and dedupe the
  // controllerchange + onNeedReload events so it cannot loop.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  const reloadOnce = () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  };
  if (hadController) {
    navigator.serviceWorker.addEventListener('controllerchange', reloadOnce);
  }
  import('virtual:pwa-register')
    .then(({ registerSW }) =>
      registerSW({ immediate: true, onNeedReload: reloadOnce }),
    )
    .catch(() => { /* offline support is progressive enhancement */ });
}

createRoot(document.getElementById('root')!).render(<App />);

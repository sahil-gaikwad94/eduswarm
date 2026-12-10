import { createRoot } from 'react-dom/client';
import bricolageLatinUrl from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2?url';
import instrumentLatinUrl from '@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2?url';
import { App } from './app/App';
import './design/fonts.css';
import './design/tokens.css';
import './design/base.css';
import './design/components.css';
import './design/kit.css';
import './design/shell.css';
import './design/pages.css';
import './design/spaces.css';
import './design/chat.css';
import './design/landing.css';

// Item 20: preload the two latin variable fonts that paint first
// (Bricolage display + Instrument interface; unicode-range in fonts.css
// already gates the rest). ?url imports hash correctly in build.
for (const href of [bricolageLatinUrl, instrumentLatinUrl]) {
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'font';
  link.type = 'font/woff2';
  link.crossOrigin = 'anonymous';
  link.href = href;
  document.head.appendChild(link);
}

if ('serviceWorker' in navigator) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => registerSW({ immediate: true }))
    .catch(() => { /* offline support is progressive enhancement */ });
}

createRoot(document.getElementById('root')!).render(<App />);

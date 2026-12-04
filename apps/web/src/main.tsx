import { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './design/fonts.css';
import './design/tokens.css';
import './design/base.css';
import './design/components.css';
import './design/shell.css';
import './design/pages.css';
import './design/landing.css';

// The previous front end stays reachable at /?legacy until every page has
// been rebuilt; it is removed in the cleanup phase.
const Legacy = lazy(() => import('./legacy/LegacyApp').then((module) => ({ default: module.App })));
const legacy = new URLSearchParams(window.location.search).has('legacy');

createRoot(document.getElementById('root')!).render(
  legacy ? <Suspense fallback={null}><Legacy /></Suspense> : <App />,
);

import { JSDOM } from 'jsdom';

const page = process.env.SMOKE_PAGE || 'dashboard';
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: process.env.SMOKE_HASH ? `http://localhost:5173/${process.env.SMOKE_HASH}` : 'http://localhost:5173/',
  pretendToBeVisual: true,
});
const { window: win } = dom;
const g = globalThis as any;

g.window = win;
g.document = win.document;
Object.defineProperty(g, 'navigator', { value: win.navigator, configurable: true });
g.HTMLElement = win.HTMLElement;
g.Element = win.Element;
g.Node = win.Node;
g.SVGElement = win.SVGElement;
g.HTMLCanvasElement = win.HTMLCanvasElement;
g.CanvasRenderingContext2D = win.CanvasRenderingContext2D || class {};
win.HTMLCanvasElement.prototype.getContext = function () { return null; };
g.Event = win.Event;
g.CustomEvent = win.CustomEvent;
g.MouseEvent = win.MouseEvent;
g.KeyboardEvent = win.KeyboardEvent;
g.PointerEvent = win.PointerEvent || win.MouseEvent;
g.getComputedStyle = win.getComputedStyle.bind(win);
g.matchMedia = win.matchMedia || ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
win.matchMedia = g.matchMedia;
g.requestAnimationFrame = (cb: any) => win.setTimeout(() => cb(Date.now()), 0);
g.cancelAnimationFrame = (id: any) => win.clearTimeout(id);
class RO { observe() {} unobserve() {} disconnect() {} }
class IO { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
g.ResizeObserver = RO; g.IntersectionObserver = IO;
win.ResizeObserver = RO; win.IntersectionObserver = IO;
g.localStorage = win.localStorage;
win.localStorage.setItem('eduswarm.probe', '1');
if (g.localStorage.getItem('eduswarm.probe') !== '1') { g.localStorage = win.localStorage; }
g.sessionStorage = win.sessionStorage;

const errors: string[] = [];
const origError = console.error.bind(console);
console.error = (...args: any[]) => { errors.push(args.map(String).join(' ').slice(0, 300)); };

const realFetch = globalThis.fetch;
g.fetch = async (input: any, init?: any) => {
  const url = typeof input === 'string' ? input : input.url;
  // SMOKE_ANON: pretend nobody is signed in, so the landing / onboarding views
  // are reachable at all (they are session-driven).
  if (process.env.SMOKE_ANON === '1' && process.env.SMOKE_VIEW !== 'onboarding' && /\/api\/(session|me)$/.test(url)) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { 'content-type': 'application/json' } });
  }
  const absolute = url.startsWith('http') ? url : `http://localhost:4000${url}`;
  const res = await realFetch(absolute, init);
  const text = await res.clone().text();
  console.log(`FETCH ${res.status} ${absolute} :: ${text.slice(0, 120)}`);
  return res;
};

win.localStorage.setItem('eduswarm.view', process.env.SMOKE_VIEW || 'app');
win.localStorage.setItem('eduswarm.page', page);
win.localStorage.setItem('eduswarm.guest', 'false');

if (process.env.SMOKE_VIEW === 'onboarding') {
  // No flag, no goals -> the server answers a fresh account and the app shows
  // onboarding. Clearing the cache keeps the harness stateless between runs.
  win.localStorage.removeItem('eduswarm.onboarded');
  win.localStorage.removeItem('eduswarm.onboarding');
}
if (process.env.SMOKE_TOPIC) win.localStorage.setItem('eduswarm.topic', process.env.SMOKE_TOPIC);

const { createRoot } = await import('react-dom/client');
const React = await import('react');
const { App } = await import('./src/app/App');

const root = createRoot(win.document.getElementById('root')!);
root.render(React.createElement(App));

await new Promise((r) => setTimeout(r, 4500));

// SMOKE_CLICK: walk a real path instead of forcing view state. Landing's
// primary CTA calls proceed(), which routes a goal-less account to onboarding.
if (process.env.SMOKE_CLICK) {
  const find = () => Array.from(win.document.querySelectorAll('button, a')) as HTMLElement[];
  const label = process.env.SMOKE_CLICK;
  const target = find().find((el) => (el.textContent || '').trim().toLowerCase() === label.toLowerCase())
    || find().find((el) => (el.textContent || '').toLowerCase().includes(label.toLowerCase()));
  if (target) { target.click(); console.log('CLICKED', label); }
  else console.log('CLICK_MISS', label);
  await new Promise((r) => setTimeout(r, 2500));
}
const html = win.document.getElementById('root')!.innerHTML;
require('fs').writeFileSync(`/tmp/smoke-${process.env.SMOKE_NAME || page}.html`, html);
console.log('HTML LENGTH', html.length);
console.log('SAMPLE', html.slice(0, 320));
console.log('HAS_DOCK', html.includes('dock-inner'));
console.log('HAS_MAIN', /id="main"[^>]*>(.{0})/.test(html) && html.includes('id="main"'));
console.log('MAIN_HTML', (html.match(/id="main"[\s\S]{0,120}/) || [''])[0].replace(/\n/g, ' '));
console.log('ERRBOUND', /Something went wrong|Try again/i.test(html));
console.log('ERRORS', errors.length);
errors.slice(0, 6).forEach((e) => console.log('  !', e));
process.exit(0);

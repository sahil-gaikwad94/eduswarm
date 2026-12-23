import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Dev server accepts any preview host and proxies API traffic to the local
// Express server, so browser code uses relative URLs (set VITE_API_URL='' to
// enable same-origin mode).

const pwa = VitePWA({
  registerType: 'autoUpdate',
  injectRegister: false,
  manifestFilename: 'site.webmanifest',
  includeAssets: ['favicon.svg', 'brand/icon-180.png', 'brand/icon-32.png', 'fonts/preload-bricolage-latin.woff2', 'fonts/preload-instrument-latin.woff2'],
  manifest: {
    name: 'eduSwarm',
    short_name: 'eduSwarm',
    description: 'A game world for serious learners: GATE CSE, full-stack engineering and AI/ML.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F1F0EA',
    theme_color: '#F1F0EA',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  },
  workbox: {
    // Activate a new SW immediately on deploy. Explicit here because
    // injectRegister:false (manual registration in main.tsx) disables the
    // plugin's autoUpdate injection of these two (vite-plugin-pwa only adds
    // them when injectRegister is auto/null) — without them the new SW sat
    // in `waiting` and phones kept serving the old precache indefinitely.
    skipWaiting: true,
    clientsClaim: true,
    // Precache the app shell only: Shiki grammars, KaTeX fonts and Mermaid
    // chunks load lazily on demand (446 asset files would otherwise precache
    // ~16 MB before first paint settles). noto-sans-math is unicode-range
    // gated in fonts.css but sits in the woff2 glob — exclude it (item 20).
    globPatterns: ['index.html', 'assets/index-*.js', 'assets/react-*.js', 'assets/motion-*.js', 'assets/icons-*.js', 'assets/*.css', 'assets/*.woff2'],
    globIgnores: ['**/KaTeX_*', '**/noto-sans-math*'],
    maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/api\//, /^\/auth\//],
    // Item 1/SECURITY: NO runtime caching for authenticated learner
    // endpoints (lesson packs, due queue, learner snapshots). Workbox keys
    // responses by URL, not Authorization, so a shared browser would serve
    // account A's pack/queue to account B after sign-out/sign-in.
    // Offline fallbacks live in the owner-keyed IDB store (lib/offline.ts)
    // instead. Only the public curriculum catalog stays runtime-cached.
    runtimeCaching: [
      {
        urlPattern: ({ url }) => url.pathname.includes('/api/curriculum/'),
        handler: 'CacheFirst',
        options: {
          cacheName: 'curriculum',
          expiration: { maxEntries: 8, maxAgeSeconds: 7 * 24 * 60 * 60 },
          cacheableResponse: { statuses: [200] },
        },
      },
      // /api/discover/feed is likewise NOT runtime-cached (same reason).
      // Same-origin JS chunks (lazy pages): CacheFirst so repeat visits
      // survive a chunk invalidation offline / on a flaky network (H1).
      {
        urlPattern: ({ url, request }) => url.pathname.includes('/assets/') && request.destination === 'script',
        handler: 'CacheFirst',
        options: {
          // v2: bumped to evict the stale 30-day chunk caches on next activate.
          cacheName: 'page-chunks-v2',
          expiration: { maxAgeSeconds: 30 * 24 * 60 * 60, maxEntries: 60 },
          cacheableResponse: { statuses: [200] },
        },
      },
    ],
  },
  devOptions: { enabled: false },
});

// Security headers for dev/preview parity (audit header items). A full CSP
// header is NOT set here: it must be applied at the production static host,
// and the assembled policy is documented (disabled) in index.html — enabling
// it blind in dev would break the Vite HMR client (eval/ws) and the inline
// boot script. These three are safe everywhere. X-Frame-Options DENY also
// covers clicks on the youtube-nocookie embeds' parent page framing.
const securityHeaders = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export default defineConfig({
  plugins: [react(), pwa],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    headers: securityHeaders,
    proxy: {
      // Model calls legitimately run minutes: http-proxy defaults (~30s)
      // would kill them in dev exactly like the old client aborts did.
      '/api': { target: 'http://localhost:4000', changeOrigin: true, proxyTimeout: 300_000, timeout: 300_000 },
      '/auth': { target: 'http://localhost:4000', changeOrigin: true },
      '/d': { target: 'http://localhost:4000', changeOrigin: true },
      '/health': { target: 'http://localhost:4000', changeOrigin: true },
      '/ready': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
  preview: {
    headers: securityHeaders,
  },
  build: {
    rollupOptions: {
      output: {
        // Vendor code that never changes is cached separately from app code.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (/node_modules\/(framer-motion|motion-dom|motion-utils)\//.test(id)) return 'motion';
          if (id.includes('node_modules/lucide-react/')) return 'icons';
          return undefined;
        },
      },
    },
  },
});

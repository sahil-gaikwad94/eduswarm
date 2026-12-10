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
  includeAssets: ['favicon.svg', 'brand/icon-180.png', 'brand/icon-32.png'],
  manifest: {
    name: 'eduSwarm',
    short_name: 'eduSwarm',
    description: 'A game world for serious learners: GATE CSE, full-stack engineering and AI/ML.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f3f5fb',
    theme_color: '#191622',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  },
  workbox: {
    // Precache the app shell only: Shiki grammars, KaTeX fonts, Mermaid and
    // Three chunks load lazily on demand (446 asset files would otherwise
    // precache ~16 MB before first paint settles).
    globPatterns: ['index.html', 'assets/index-*.js', 'assets/react-*.js', 'assets/motion-*.js', 'assets/icons-*.js', 'assets/*.css', 'assets/*.woff2'],
    globIgnores: ['**/KaTeX_*'],
    maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/api\//, /^\/auth\//],
    runtimeCaching: [
      {
        // Network-first: a CacheFirst pack would shadow a freshly generated AI
        // kit (and guest packs could shadow a signed-in learner's saved kit).
        // Offline, the last good pack per topic serves from cache.
        urlPattern: ({ url }) => url.pathname.includes('/api/learning/content/'),
        handler: 'NetworkFirst',
        options: {
          cacheName: 'lesson-packs',
          networkTimeoutSeconds: 4,
          expiration: { maxEntries: 340, maxAgeSeconds: 30 * 24 * 60 * 60 },
          cacheableResponse: { statuses: [200] },
        },
      },
      {
        urlPattern: ({ url }) => url.pathname.includes('/api/curriculum/'),
        handler: 'CacheFirst',
        options: {
          cacheName: 'curriculum',
          expiration: { maxEntries: 8, maxAgeSeconds: 7 * 24 * 60 * 60 },
          cacheableResponse: { statuses: [200] },
        },
      },
      {
        // The due queue must survive a tunnel: network first, snapshot offline.
        urlPattern: ({ url }) => url.pathname.includes('/api/flashcards/due'),
        handler: 'NetworkFirst',
        options: {
          cacheName: 'due-queue',
          networkTimeoutSeconds: 5,
          expiration: { maxEntries: 4, maxAgeSeconds: 24 * 60 * 60 },
          cacheableResponse: { statuses: [200] },
        },
      },
      {
        urlPattern: ({ url }) => /\/api\/(dashboard|learner\/state|study-plan|reader)/.test(url.pathname),
        handler: 'NetworkFirst',
        options: {
          cacheName: 'learner-snapshots',
          networkTimeoutSeconds: 6,
          expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 },
          cacheableResponse: { statuses: [200] },
        },
      },
      // /api/discover/feed is intentionally NOT runtime-cached: Workbox keys
      // by URL, not Authorization, so a shared browser could leak one
      // account's edition to another. Offline Discover uses the
      // owner-checked IDB snapshot in lib/offline.ts instead.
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
        // three.js stays inside the lazily loaded Stage chunk.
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

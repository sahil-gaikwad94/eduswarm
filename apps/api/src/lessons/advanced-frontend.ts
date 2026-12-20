import type { TopicLesson } from "../topicLessons.js";

/**
 * Advanced Frontend — 8 authored topic lessons.
 *
 * Rewritten with problem-solving mental models, diagnostic prerequisite tables,
 * scannable prose, embedded interactive labs, common-trap callouts, worked
 * production traces, scenario practice, and visual architecture diagrams.
 */
export const advancedFrontend: Record<string, TopicLesson> = {
  "web-dev-advanced-frontend-progressive-web-apps": {
    intro: `Imagine a hotel concierge who has memorised the building plan, keeps copies of tomorrow's newspaper and spare keys in a back room, and can keep serving guests when the street outside is cut off. A Progressive Web App (PWA) puts a similar concierge in the browser: a service worker, which is a small script that runs between your page and the network, remembers the app shell, serves copies instantly, and quietly refreshes them. The result is a web application that opens fast, keeps working offline for what the data allows, can be installed to a home screen, and receives push notifications — all through open standards, with no app store review gate.

The discipline is not the icon or the install banner. The discipline is deciding, resource by resource, what may be copied, how stale a copy may be, and what must always come fresh from the server.`,
    prereq: `This chapter begins the Advanced Frontend module, so it assumes no earlier chapter here. Recall one idea from Performance and Scaling: storing a copy near the user can answer repeat visits without a full network trip. If browser caching, HTTPS, or page loading feel unfamiliar, revisit Performance and Scaling and open a simple page twice while watching its network panel. With fast repeat loads in mind, this chapter adds a worker that remembers the app shell offline.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Service Worker | Background proxy thread intercepts \`fetch\` events | Requires HTTPS (or localhost) |
| Lifecycle | Install → Waiting → Activate; beware stale caches | Clean old cache versions on activate |
| Manifest | Name, icons, \`display: standalone\`, theme color | Enables home-screen install |`,
    foundations: `Three pieces make a PWA installable and resilient. First, a web app manifest: a JSON file linked from the page that declares the short name shown on a home screen, a set of icons including a maskable icon that Android can crop into an adaptive shape, a display mode such as standalone, a start URL, a scope that bounds which pages belong to the app, and theme and background colours for the splash screen. Second, a service worker registered from a script served over HTTPS: it is event-driven, it cannot touch the page document directly, and it can intercept fetch requests, receive push messages, and run background sync tasks.

Third, storage that outlives a page load: the Cache Storage API for request and response pairs, and IndexedDB for structured records the app itself manages. Service workers are versioned by their script bytes: when the deployed script changes, the browser installs a new worker in the background, it waits while the old one still controls open pages, and it activates on the next navigation unless the app deliberately asks it to take over sooner with a skip-waiting message and then claims existing clients. That waiting state is a safety feature for single-page apps, because swapping the worker mid-session can mix old page code with new cached assets.

Caching is therefore not one switch but a routing table: fingerprinted static assets are safe to serve cache-first because their URL changes when their content changes; navigations prefer the network with a cached shell as fallback; ordinary API reads often use stale-while-revalidate so the screen paints instantly and refreshes just after; mutations are network-only and are queued deliberately when offline rather than silently replayed. Installability follows from the manifest plus a service worker with a fetch handler plus HTTPS, but good PWAs earn the install prompt by demonstrating value first and only then asking to be added to the home screen. Push builds on the Notification and Push APIs with a VAPID public key identifying your server, and it works only after explicit permission.

Every claim in this chapter has a limit attached: storage can be evicted under pressure, iOS offers no programmatic install prompt, background sync is uneven across browsers, and a careless cache-first rule for HTML is the classic way to serve a stale app forever. Version every cache name, clean old caches on activation, and test in airplane mode on a real phone before you call the work done.`,
    concepts: [
      {
        title: "Registration, scope, and the exact service worker lifecycle",
        body: `Registration is one call from page code: navigator.serviceWorker.register with the script URL and an options object whose scope is the deepest path the worker may control, defaulting to the script location. Serve the worker from the site root if it must control the whole origin, because a worker cannot control pages outside its scope. The lifecycle then runs through installing, waiting (also called installed), activating, and activated, with a redundant state for workers being replaced.

Installation is where you precache the app shell: open a versioned cache, add the shell URLs, and if any add fails the whole install fails, which is the atomicity you want. Activation is where you delete caches whose names do not match the current version and claim existing clients. The fetch, push, sync, and message events are the worker's entire job surface; it has no window, no document, and no layout work, and the browser may terminate it when idle, restarting it for the next event.

Updates are detected by byte comparison of the script, so a one-byte change in the worker or any script it imports triggers a new installation. The safe update protocol for a single-page app is: let the new worker wait, tell the user a new version is ready, and only on the user's confirmation post the skip-waiting message, then reload once the new worker controls the page. Calling skipWaiting unconditionally during install feels magical in a demo and breaks real sessions when a half-filled form is discarded or old and new assets interleave.

Finally, remember that the first visit is never controlled by the worker that the page just registered, because control begins only for navigations after activation or after a claim.`,
      },
      {
        title: "Cache Storage, used precisely",
        body: `The Cache Storage API, reached through the caches global inside a worker, stores pairs of requests and responses under a cache name you choose. The everyday operations are open a named cache, match a request against stored entries (with an options object that can, for example, ignore the query string), put a response, add or addAll for fetching and storing URLs during install, keys to list entries, and delete to remove them; caches.keys lists cache names and caches.delete removes a whole obsolete version. Two rules prevent the common self-inflicted wounds.

First, only GET requests belong in the cache: responses to POST, PUT, and DELETE must never be cached or replayed blindly, because mutations are not safely repeatable without idempotency handled by the server. Second, a response body can be consumed once, so when you fetch from the network and also want to store the result you must clone the response before reading one copy and putting the other. Store full responses only when their freshness semantics are yours to define: fingerprinted assets with hashed filenames are immutable, so cache-first is exact; HTML and API JSON change without their URLs changing, so they need the strategies in the next concept.

Opaque responses from no-cors requests cannot be inspected and should be treated as write-once assets, not data. Version cache names with the build, for example by appending the release identifier, and delete every other cache during activation; an unversioned cache name is a promise to serve stale content after the next deploy.

\`\`\`widget
{"kind":"pwaoffline","preset":"sw"}
\`\`\`

**Try it.** Switch between \`cache-first\`, \`network-first\`, and \`stale-while-revalidate\` and toggle Network Online/Offline to see how each asset type should behave.`,
      },
      {
        title: "Caching strategies matched to resource classes",
        body: `A strategy is a decision about ordering: which source answers first, and when the other source is consulted. Cache-first answers from storage and only touches the network on a miss; it suits immutable fingerprinted scripts, styles, fonts, and images, including runtime-cached images with an expiration policy such as a maximum entry count and a maximum age in seconds. Network-first tries the network with a short timeout, commonly a few seconds implemented with an AbortController, and falls back to the cached copy when the network fails or times out; it suits navigations, where offline should show the last shell rather than an error, and critical reads that must be fresh when online.

Stale-while-revalidate answers instantly from cache if present and always revalidates in the background, updating the cache so the next visit is fresh; it suits API reads that tolerate one-view staleness and static assets whose URLs are not fingerprinted. Network-only never touches the cache; it suits mutations, analytics beacons, and any request whose response must not be replayed. Cache-only is the offline end of cache-first for precached shell assets.

Route order matters as much as strategy choice: the most specific rule must be tested first, because a generic cache-first rule for the origin will swallow API traffic that a later stale-while-revalidate rule was meant to handle. State the routing table out loud in a review: this class, this strategy, this fallback, this cache name, this expiration. If a row cannot be stated, the rule is a guess.`,
      },
      {
        title: "Precaching the app shell and shipping updates safely",
        body: `Precaching means deciding the minimal set of URLs that makes the app boot offline: the HTML entry, the main script and style bundles, and the icons or fonts on the critical path. Tools such as Workbox generate a precache manifest pairing each URL with a revision hash, so a changed asset is refetched during install while unchanged ones are reused. Keep the precache lean: every precached megabyte is download cost on first visit and eviction risk later, and a bloated shell makes installation slower and more likely to be purged under storage pressure.

During activation, delete caches from older revisions so storage does not accumulate a museum of previous releases. The update conversation with the user is part of the design: when registration reports a waiting worker, show a non-destructive banner offering reload, post the skip-waiting message only when the user accepts or when your product genuinely prefers next-navigation activation, and listen for the controller change to reload exactly once. Test the update path deliberately by serving version one, registering, then serving a byte-different version two and confirming the banner, the claim, and the cleanup of old caches.

The failure you are preventing is mixed-version execution: old page code requesting a hashed asset URL that the new worker has already deleted, or new code reading a cache written in an older shape.`,
      },
      {
        title: "Offline data with IndexedDB, outbox queues, and honest staleness",
        body: `Offline capability is a product behaviour, not a network trick. The shell renders from cache, but user data should live in IndexedDB as the offline source of truth, stamped with when it was fetched so the interface can say last synced at a human time. Here last synced matters more than any badge colour: a nurse checking yesterday's orders on a ward with dead Wi-Fi needs to know the data may be stale.

Reads follow a simple contract: show the IndexedDB copy immediately, label its age, and refresh from the network when reachable. Writes follow the outbox pattern: when a mutation cannot reach the server, append an intent record to an IndexedDB outbox containing the operation, its payload, and a client-generated idempotency key; when connectivity returns, replay the queue in order and let the server deduplicate by that key, because a retry after an ambiguous timeout must not create a duplicate order. Background Sync can schedule that replay in browsers that support it, but support is uneven — Chromium-family browsers implement the one-off sync event, while Safari and Firefox have historically lacked it — so pair it with a plain online-event flush and a manual retry button. navigator.onLine is advisory only; a true offline signal is a failed fetch to your own API.

Conflicts need a stated policy per entity: last-write-wins for low-stakes fields such as a draft title, server-wins with a visible notice for regulated records, and explicit merge UI for anything a human would be surprised to lose. Measure the offline completion rate of key tasks; if users cannot finish offline, the PWA is theatre.`,
      },
      {
        title: "Manifest, install prompts, and push done respectfully",
        body: `The manifest declares a name and short name, the start URL (append a source parameter so installs are attributable in analytics), the scope, a display mode such as standalone or minimal-ui, icon entries at 192 and 512 pixel sizes with a maskable purpose entry so Android adaptive icons do not clip your artwork, theme and background colours, and optionally shortcuts and related applications. Installability criteria in Chromium centre on HTTPS, a manifest with qualifying icons and a name, and a service worker with a fetch handler; other browsers apply their own heuristics, so treat the prompt as earned rather than guaranteed. Capture the beforeinstallprompt event, call its preventDefault method to stop the automatic mini-infobar, store the deferred event, and present your own prompt on a user gesture after value is demonstrated — for example after a second successful visit or after the user saves something worth returning to. iOS Safari offers no programmatic install prompt at all: the user adds the app through the share menu, so your copy must teach that path in words and pictures at the right moment.

Push permission follows the same respect rule: ask for notification permission in context, after the user enables order alerts, never cold on first load. Subscription uses the push manager with your VAPID public key converted to bytes as the application server key; the server stores each endpoint per user per device, sends small JSON payloads well under the few-kilobyte limit browsers impose, and the worker shows the notification and handles clicks by focusing an existing client or opening the deep link. Include quiet hours and per-category preferences, and measure opt-in and click-through so push stays a service rather than spam.`,
      },
      {
        title: "Storage quotas, eviction, and asking to persist",
        body: `Cache Storage and IndexedDB both live inside a per-origin quota, and the browser may evict best-effort data when storage pressure rises or the user is inactive; iOS is famously ready to purge website data after a period without use. Read the current position honestly with the storage estimate API, which reports usage and quota in bytes, and budget your caches against it. Request persistent storage with navigator.storage.persist when the app genuinely needs durability, such as an offline-first field tool, knowing the browser grants it by heuristics — engagement, installed status, notification permission — and may refuse.

The persisted check tells you the current mode. Design for eviction anyway: the app shell should be re-downloadable, critical user records should be encrypted or minimal on device, and an eviction event should degrade to a normal online app rather than corrupt state. Partitioned storage in embedded contexts and opaque origins further shrink what you may keep, so test the embedded webview case separately if you ship one.

Set alarms on precache size and runtime cache growth in continuous integration: a cache that grows by a megabyte per release eventually becomes the release that fails to install on a low-end phone. Watched budgets are a PWA feature, not a DevOps afterthought.`,
      },
      {
        title: "Testing, platform limits, and distribution reality",
        body: `Test the three lives of the app: first visit online, return visit offline, and update from yesterday's version to today's. Lighthouse audits installability, offline rendering, and manifest completeness, but it cannot replace airplane mode on a mid-range Android phone with throttled CPU, because cache behaviour interacts with real storage pressure and real radios. Automated coverage should include an offline navigation test, an update test that serves two worker versions in sequence, and an assertion that mutations are never answered from cache.

Know the platform seams before promising them in a roadmap: there is no programmatic install prompt on iOS, Web Push on iOS requires the app to be added to the home screen and arrived in iOS 16.4, background sync and periodic sync are Chromium-centric, and file-system and Bluetooth access differ sharply across engines. PWAs reach users without store review, which is distribution freedom and also the loss of a store listing's trust signals; if an app-store presence matters, a Trusted Web Activity wrapping on Android or a native shell elsewhere is a packaging decision with its own maintenance cost, not a free conversion. None of these limits invalidate the approach; they define which features may be load-bearing.

Build the core offline shell and data story on the common denominator, layer push and sync as enhancements, and never let a Chromium-only API become the only path a Safari user can take to finish a purchase.

> **Common traps.** Using \`Cache-First\` for \`index.html\` or calling \`skipWaiting()\` mid-session without refreshing — users stay stuck on a broken mix of old HTML requesting deleted new JS chunks.

**Quick self-check.** Which Service Worker caching strategy fits content-hashed \`app.9a2f.js\` bundles versus live \`/api/account/balance\` JSON?`,
      },
    ],
    worked: [
      {
        title: "Routing table as a pure function, traced",
        body: `The fastest way to review caching rules is to write the classifier as a pure function and trace it. Code: function strategyFor(request) { if (request.method !== 'GET') return 'network-only'; const path = request.url.pathname; if (path.indexOf('/api/') === 0) return 'stale-while-revalidate'; if (request.mode === 'navigate') return 'network-first'; if (path.indexOf('/assets/') === 0) return 'cache-first'; return 'network-only'; } Trace four requests. A POST to the orders API returns network-only, so a mutation can never be replayed blindly.

A GET to the orders API returns stale-while-revalidate, so the screen paints from cache and refreshes behind the scenes. A navigation to the shell returns network-first, so online users get fresh HTML and offline users get the cached shell. A fingerprinted script under the assets path returns cache-first, because its URL already encodes its version.

The ordering is the lesson: the method check comes first, the API prefix before any generic rule, and the navigation check before static assets, so no broad rule swallows a specific one. In production this function decides and a small set of strategy handlers execute; in review you can unit-test the routing table without a browser. The wider the app grows, the more value this little table carries, because cache bugs are routing bugs almost every time.`,
      },
      {
        title: "Precache, version, and clean up on activation",
        body: `A complete install and activate pair looks like this in plain JavaScript. Code: var CACHE = 'shell-v3'; var CORE = ['/', '/index.html', '/app.js', '/styles.css']; self.addEventListener('install', function (event) { event.waitUntil(caches.open(CACHE).then(function (cache) { return cache.addAll(CORE); })); }); self.addEventListener('activate', function (event) { event.waitUntil(caches.keys().then(function (names) { return Promise.all(names.filter(function (name) { return name !== CACHE; }).map(function (name) { return caches.delete(name); })); }).then(function () { return self.clients.claim(); })); }); Trace a release bump from v2 to v3. The new script bytes trigger install, which opens shell-v3 and addAll fetches every core URL; if one URL 404s, addAll rejects and the old worker keeps serving, which is the correct failure.

On activation the worker lists all cache names, deletes shell-v2, and claims clients so open pages are controlled immediately. The claim is safe here because the release shipped matching HTML and assets together and the page was told to reload; without that coordination, claiming mid-session is the mixed-version risk described earlier. Storing the version in one constant at the top of the worker file makes the whole protocol auditable in a five-second review.`,
      },
      {
        title: "Network-first navigation with a timeout fallback",
        body: `Navigations should be fresh when online and available when offline, and a timeout decides between patience and fallback. Code: async function navigation(event) { const cache = await caches.open('pages-v3'); try { const signal = AbortSignal.timeout(3000); const response = await fetch(event.request, { signal: signal }); const copy = response.clone(); event.waitUntil(cache.put(event.request, copy)); return response; } catch (error) { const cached = await cache.match('/index.html'); if (cached) return cached; throw error; } } Trace the online path: the fetch begins, the three-second abort signal is armed, a clone of the fresh HTML is stored for later, and the real response renders. Trace a slow train tunnel: the abort fires at three seconds, the catch branch returns the cached shell, and the user sees the app instead of a browser error page.

Trace a first visit with no cache and no network: the match returns nothing and the error propagates, which is honest, because there is nothing to show. Two details matter: cloning before putting, because a body consumed once cannot be read twice, and keeping the timeout short enough that offline is fast but long enough that a merely slow connection wins. Tune that number from field data, not taste.`,
      },
      {
        title: "Stale-while-revalidate for API reads, step by step",
        body: `Stale-while-revalidate trades instant paint against brief staleness, which is the right trade for most read data. Code: async function staleWhileRevalidate(event) { const cache = await caches.open('api-v3'); const cached = await cache.match(event.request); const network = fetch(event.request).then(function (response) { if (response.ok) { cache.put(event.request, response.clone()); } return response; }).catch(function () { return cached; }); return cached || network; } Trace a repeat visit to the orders list. The cache match succeeds, so the cached copy returns immediately; the fetch already in flight completes a moment later, stores a fresh copy, and the interface updates when the page re-reads or is notified.

Trace the network-failure path: the fetch rejects, the catch returns the cached copy, and the user keeps working with labelled stale data. Trace a first visit: no cached copy exists, so the handler returns the network promise and the screen waits for real data. The status check before putting prevents caching a 500 error page as if it were data.

The visible contract with the user is a staleness label fed by the fetch timestamp stored alongside; without the label, the strategy feels like a bug on the one occasion the refresh loses a race with the user's next click.`,
      },
      {
        title: "Offline outbox replay with idempotency keys",
        body: `Offline writes need a queue, a key, and a replay rule. Code: function enqueue(outbox, op) { const record = { clientMutationId: 'mut-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6), type: op.type, payload: op.payload, queuedAt: Date.now() }; outbox.push(record); return record; } async function flush(outbox, send) { while (outbox.length > 0) { const next = outbox[0]; await send(next); outbox.shift(); } } Trace a courier confirming three deliveries in a dead zone. Each confirmation is enqueued with a unique client mutation identifier and removed only after the send resolves, oldest first.

When connectivity returns, flush sends the head record; if the acknowledgement is lost and the record is resent, the server sees the same identifier and returns the previous result instead of creating a duplicate delivery. The while loop stops at the first rejection, leaving the failed record and everything behind it queued, which preserves ordering. This is exactly the logic that can run as pure code in a test harness with a fake send function, and it should: queue, acknowledge, and deduplicate are deterministic behaviours that deserve unit tests long before they meet a real radio.

Background sync, where available, is merely a scheduler that calls flush when the browser decides the network is back.`,
      },
      {
        title: "Update prompt without discarding half-written work",
        body: `The update protocol protects in-progress work by separating detection from activation. Code: function watchForUpdate(registration, onWaiting) { registration.addEventListener('updatefound', function () { const worker = registration.installing; if (!worker) return; worker.addEventListener('statechange', function () { if (worker.state === 'installed' && navigator.serviceWorker.controller) { onWaiting(); } }); }); } function applyUpdate(registration) { const waiting = registration.waiting; if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' }); } Trace the sequence. A new worker installs in the background; because an existing controller still runs the page, the new worker parks in the waiting state and the statechange listener fires the callback.

The app shows a banner saying a new version is ready and offering reload, without touching the half-filled form underneath. Only when the user accepts does applyUpdate post the skip-waiting message; the worker activates, claims clients, and the page reloads once on the controller change. If the user ignores the banner, the new version simply activates on the next natural navigation.

The guard that a controller exists distinguishes a first install from an update, which is why first-time users are never nagged about a version they never had.`,
      },
    ],
    exam: [
      {
        question: "Practice: Why must mutations stay network-only, and what replaces caching for offline writes?",
        answer: `A cached or replayed mutation can duplicate a real-world effect, because POST and similar requests are not safely repeatable and their bodies carry intent that a cache cannot revalidate. The replacement is an outbox: record the intent with a client-generated idempotency key in IndexedDB, replay it deliberately when connectivity returns, and let the server deduplicate repeated keys. Background Sync may schedule the replay where supported, but the queue and the key are the mechanism, and they must exist on every browser.`,
      },
      {
        question: "Practice: A user reports the app never updates after deploys. Name the likely cause and the fix sequence.",
        answer: `The likely cause is an unversioned or HTML-caching rule: cache-first applied to navigations, or a cache name that never changes across releases, so old HTML and old hashed assets keep answering. The fix is to version every cache name per build, use network-first for navigations and cache-first only for fingerprinted assets, delete obsolete caches during activation, and ship a worker whose byte change triggers the update flow. Verify with an offline revisit and a two-version update test before calling it resolved.`,
      },
      {
        question: "Practice: skipWaiting is available — why not always call it during install?",
        answer: `Immediate activation swaps the worker under open pages, so old page code can request assets the new worker has already purged, and an in-progress form can be discarded by the reload that follows. The well-behaved protocol lets the new worker wait, notifies the user, and takes over with consent or on the next navigation. Reserve unconditional skipWaiting for moments where the product has explicitly chosen forced refresh over session continuity, and even then coordinate the reload so it happens once.`,
      },
      {
        question: "Practice: What does the prompt-before-value rule mean for beforeinstallprompt?",
        answer: `The event can be captured and its default behaviour prevented, which lets the app present its own install invitation at a moment of demonstrated value, triggered by a user gesture. Prompting on first load spends goodwill before the user knows whether the app is worth a home-screen slot, and automatic browser prompts are heuristics you do not control. On iOS there is no programmatic prompt at all, so the same moment must carry clear manual instructions through the share flow.`,
      },
      {
        question: "Practice: Storage is best-effort. How should a field-service PWA design around eviction?",
        answer: `Assume caches and IndexedDB can be purged under pressure or inactivity. Keep the shell re-downloadable, request persistent storage when the use case justifies it, read the storage estimate to budget usage, and treat eviction as degradation to an online app rather than corruption. User records created offline belong in a server-replicated outbox with idempotency keys, so a purge loses speed and convenience rather than the only copy of a delivery confirmation.`,
      },
      {
        question: "Practice: Which cache strategy belongs to fingerprinted assets, navigations, API reads, and analytics beacons?",
        answer: `Fingerprinted assets belong to cache-first because the URL changes when content changes. Navigations belong to network-first with a short timeout and a cached shell fallback, so online users see fresh HTML and offline users still boot. Ordinary API reads commonly use stale-while-revalidate for instant paint with background refresh, escalating to network-first when freshness is critical. Analytics beacons are network-only or bypassed entirely, since caching telemetry distorts measurement and serves no user need.`,
      },
    ],
    cheat: [
      "Manifest plus worker plus HTTPS makes it installable; icons include a maskable 512 entry.",
      "Lifecycle: install precaches, waiting parks the update, activate cleans and claims.",
      "Byte-diff triggers updates; prompt the user before skip-waiting a single-page app.",
      "Cache API stores GET request-response pairs; clone before putting a consumed body.",
      "Cache-first fingerprinted assets; network-first navigations; API reads stale-while-revalidate.",
      "Mutations are network-only; offline writes go to an IndexedDB outbox with idempotency keys.",
      "Route specificity first: method, then API prefix, then navigation, then static assets.",
      "Offline reads show IndexedDB data with an honest last-synced label.",
      "navigator.onLine is advisory; a failed call to your own API is the real signal.",
      "Capture beforeinstallprompt and prompt on a gesture after demonstrated value.",
      "iOS: manual add only, push only for home-screen apps; sync APIs are Chromium-centric.",
      "Version every cache name, budget storage, and test in airplane mode on a real phone.",
    ],
    recap: `A Progressive Web App is a web app with a disciplined memory: a manifest for identity and installation, a service worker that routes every request through a stated strategy, versioned caches that are cleaned on activation, IndexedDB holding offline reads and an idempotency-keyed outbox for writes, and push requested only in context. The failure modes are equally concrete — stale HTML served forever, mid-session forced updates, duplicated mutations, and evicted storage discovered too late — and each has a named guard. Ship the routing table, the version discipline, and the offline test ritual together, and the install icon becomes the least interesting thing about the app.`,
    code: {
      title: "Service worker: precache, cleanup, cache-first assets, network-first pages",
      language: "javascript",
      code: `var CACHE = 'shell-v3';
var CORE = ['/', '/index.html', '/app.js', '/styles.css'];
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(CORE); })
  );
});
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.filter(function (name) { return name !== CACHE; }).map(function (name) { return caches.delete(name); }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(function (response) {
      var copy = response.clone();
      caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
      return response;
    }).catch(function () { return caches.match('/index.html'); }));
    return;
  }
  event.respondWith(caches.match(request).then(function (cached) {
    if (cached) return cached;
    return fetch(request).then(function (response) {
      var copy = response.clone();
      caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
      return response;
    });
  }));
});`,
      explanation: `Install precaches the shell atomically, activation deletes every cache that is not the current version and claims clients, navigations are network-first with the cached shell as fallback, and other same-origin GET requests are cache-first. Non-GET requests are never intercepted, so mutations always reach the network or the outbox queue. This file is syntax-checked with node; the browser APIs it names are exercised only in a real browser.`,
    },
    diagram: {
      title: "Service worker lifecycle and update flow",
      caption: "A new worker installs beside the old one, waits for consent or the next navigation, then cleans up and claims.",
      mermaid: `flowchart TD
 R[Page registers worker] --> I[Installing: precache shell]
 I --> W[Waiting: old worker still controls]
 W -->|user accepts update| A[Activating: delete old caches]
 A --> C[Activated: claim clients]
 C --> F[Fetch events: strategy routing]`,
    },
  },
  "web-dev-advanced-frontend-micro-frontends-and-web-components": {
    intro: `Picture a food court: independent stalls, each with its own kitchen and team, sharing one seating area, one entrance, and one set of house rules. Micro-frontends build a large interface the same way — several independently built and deployed front-end pieces, owned by different teams, composed at runtime into one product — while Web Components are the standardised plugs and sockets that let a piece built by one stall work in another stall's seating area. The subject of this chapter is the honest trade: you buy parallel delivery and team autonomy, and you pay with runtime integration risk, shared-dependency discipline, and contracts that must be versioned like APIs.

The technology is never the hard part; the hard part is that the seams between pieces become public interfaces that other teams build against, break, and must negotiate. This chapter covers module federation, the browser-native component model of custom elements and shadow DOM, the ownership contracts that make composition survivable, and the conditions under which a disciplined monorepo is simply the better answer.`,
    prereq: `This chapter assumes Progressive Web Apps. Recall one idea from that chapter: one shell controls scope, routing, and cached assets while pages beneath it change independently. If controlling scope, versioned assets, or shared versus private storage feel unfamiliar, revisit Progressive Web Apps. With a single controlling shell in mind, this chapter splits one page among independently owned pieces and defines the contracts between them.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Org-driven choice | Micro-frontends solve multi-team deployment bottlenecks, not small-app code structure | High coordination tax |
| CSS isolation | Shadow DOM scopes styles cleanly without \`!important\` | Tokens still pierce via CSS vars |
| Shared contracts | Version event buses and shared React singletons strictly | Never ship 3 copies of React |`,
    foundations: `Composition has a spectrum from hardest isolation to deepest integration. An iframe gives total isolation — separate document, separate origin if you choose, crash and style containment — at the cost of duplicated application runtimes, clumsy sizing and scrolling, and no shared state or routing. Server-side composition assembles fragments before delivery, which is fast to paint but couples release timing.

Web Components are native browser primitives: a custom element is a class extending the built-in element base, registered under a hyphenated tag name the browser then upgrades wherever it appears; it may attach a shadow root, a separate tree whose styles are encapsulated; it receives light-DOM children through slots; it observes attributes; and it can even participate in native forms. Module federation, a webpack 5 and Vite-era build capability, goes further: a host application loads remoteEntry scripts from independently deployed builds at runtime and imports their exposed modules as if they were local, while declaring shared dependencies such as the framework runtime as singletons so only one copy executes. Islands architecture is the adjacent idea of hydrating isolated interactive regions inside otherwise static pages.

Every approach answers the same four questions differently: who owns the route, who owns shared state and authentication context, how version mismatches fail, and how a broken piece degrades. Team boundaries should follow domain ownership — catalogue, cart, checkout — mirroring the organisation, because Conway's observation that systems mirror communication structures is a design input here, not trivia. Adopt nothing from this chapter until you can name the coordination pain it removes and the integration tests you will run nightly across the seams.`,
    concepts: [
      {
        title: "The composition spectrum: iframes, fragments, components, federation",
        body: `Choose by isolation need first and integration need second. If the content is untrusted, legacy, or must never share an origin with your shell — a third-party widget, a vendor admin console with conflicting globals, a regulated flow — an iframe is the honest tool, accepting its costs: the embedded app boots its own runtime, the user sees seams in focus and scrolling behaviour, and communication shrinks to documented postMessage messages whose origin you must verify on every receipt. Server-side fragment composition, whether through edge includes or server-rendered islands, paints fast and keeps one document, but couples deployment and makes client-side state sharing awkward.

Web Components integrate one element at a time with native semantics and framework neutrality, which makes them ideal for design-system primitives and embeddable widgets, but they do not by themselves solve routing, shared stores, or independent deployment of whole pages. Module federation integrates whole applications: routes, stores, and build pipelines per remote, shared at runtime. The mistake is reaching for the deepest integration by default; match the seam to the trust level and the release independence you actually need, and expect a mature estate to use several points on the spectrum at once — an iframe for the payment provider, federation for checkout, web components for the toast system.`,
      },
      {
        title: "Module federation precisely: hosts, remotes, exposes, and shared singletons",
        body: `In webpack module federation the host declares remotes as name-at-URL entries pointing at each remote's remoteEntry script, and the remote declares exposes mapping public module paths to its internal files. At runtime the host fetches the remoteEntry, initialises the shared scope, and dynamically imports the exposed module through a generated container API. Shared configuration is the load-bearing piece: declaring the framework and its renderer as singletons with a required semantic-version range tells the runtime to negotiate one copy across host and remotes, preferring a compatible already-loaded version and warning loudly on mismatch.

Without that, each remote bundles its own framework copy — hundreds of kilobytes of duplication, and worse, broken identity for hooks and context, because two framework instances cannot recognise each other's component trees. Federation is a same-trust technology: remote code executes with full privileges in the host origin, so a compromised or buggy remote is not contained the way an iframe would contain it; treat remotes as first-party code published separately, with signing or integrity practices and a rollback lever, typically a configuration value that repoints the host at the previous remote version. Independent deployment is the payoff — the checkout team ships without a host release — and the price is you must run integration smoke tests against the live combination, because the composition that users see is assembled at runtime and no single build proves it works.

\`\`\`widget
{"kind":"pwaoffline","preset":"wasm"}
\`\`\`

**Try it.** Evaluate organizational vs technical boundaries: Shadow DOM isolates CSS, while Module Federation shares runtime dependencies across independent teams.`,
      },
      {
        title: "Custom elements: lifecycle callbacks and upgrade timing, exactly",
        body: `A custom element class extends the native element base class; you register it with the custom elements registry under a name containing a hyphen, such as org-toast, and the browser upgrades matching nodes in the document to instances of your class. Four callbacks define the lifecycle. The constructor runs at upgrade or creation: it may attach a shadow root and set initial internal state, but it must not read children or attributes, because at construction time the parser may not have supplied them yet. connectedCallback runs when the element enters the document, and is the right place to render, attach listeners, and start timers — remembering it also reruns after a move in the DOM, so setup must be idempotent and teardown symmetric. disconnectedCallback runs when the element leaves the document, and is where you remove listeners and cancel timers; the adoptedCallback fires when an element moves to a new document, which matters in multi-document or iframe-free embedding scenarios and is safely ignored by most components. attributeChangedCallback fires for every name listed in the static observedAttributes array whenever an attribute is set, changed, or removed, before and after connection; it is the reactive input channel for string-valued configuration.

Properties — real JavaScript fields and accessors on the instance — carry rich values such as objects and functions that attributes cannot express, so mature components expose both: attributes for declarative, serialisable, styleable state, properties for programmatic use. Calling the define step before the markup arrives avoids a flash of unstyled unknown element; guard against duplicate registration when bundles can load twice.`,
      },
      {
        title: "Shadow DOM: style encapsulation, slots, and event retargeting",
        body: `Attaching a shadow root with mode open creates a separate tree hanging off the host element; styles declared inside that tree are scoped to it, page styles do not leak in, and component styles do not leak out, with two deliberate bridges: CSS custom properties inherit through the boundary so the host page themes the component, and the host pseudo-class selector lets the component style itself differently in context. Light-DOM children are not rendered where they sit; they are projected into the shadow tree at slot elements, and the slot assignment APIs let you inspect which nodes landed in which slot. Events behave in ways that surprise newcomers: an event dispatched inside the shadow tree is retargeted so listeners outside see the host element as the target, which protects encapsulation but hides internal structure by design.

Events cross the boundary only when their bubbles and composed flags are set, so a custom event that must reach application code should be created with bubbles true and composed true, while purely internal clicks may deliberately stop at the boundary. Keyboard focus similarly enters the shadow tree as a unit from outside, which is a feature for composite widgets. Closed shadow roots hide the tree from page scripts, useful for hardening embeds, at the cost of debuggability.

Declarative shadow DOM lets a server emit the shadow tree as markup so first paint already contains the encapsulated content, improving the server-rendering story that was historically web components' weak point. Know what shadow DOM does not give you: it is not a security sandbox, and code inside still runs with page privileges in the same origin.`,
      },
      {
        title: "Form-associated custom elements with ElementInternals",
        body: `A custom element can become a real form participant by opting in with the static formAssociated flag set to true and calling attachInternals in its constructor to obtain an ElementInternals object. Through that object the component sets its form value, which is what form submission and the FormData API will read under the element's name; reports validity by setting custom validity messages that integrate with native constraint validation; exposes labels when associated; and participates in form reset and autofocus behaviour through callbacks the browser invokes. The practical payoff is a design-system input — a rating control, a tokenised tag editor, a masked currency field — that behaves like a native input in every form it joins: it is submitted, validated, reset, and found by assistive technology under the same rules.

Without this opt-in, a custom element near a form is a decorative island whose value must be synchronised by hand into a hidden input, the fragile pattern this API exists to replace. The contract to document for consumers is small and native-feeling: the name attribute, the value property, required and disabled reflected state, and the events emitted on change. Test the component inside a real form element first and in a framework wrapper second; frameworks come and go, the form contract is the durable interface.`,
      },
      {
        title: "Contracts, ownership, and the shell's remaining jobs",
        body: `Federation removes build coupling and replaces it with contract coupling, which must be managed explicitly. The shell retains four jobs: routing ownership, so each URL space belongs to exactly one remote and deep links survive independent deploys; authentication context, delivered as an HttpOnly cookie the browser sends automatically or as a shell-provided session object, never as a long-lived token handed to remotes to store; global chrome such as navigation and banners, so users experience one product; and the design-token package — colours, spacing, typography as CSS custom properties — that keeps independently shipped pieces visually coherent. Cross-piece communication should travel on versioned channels: custom events with a namespaced type and a payload carrying a schema version, or callback props agreed in the federation contract.

Breaking changes require a major version of the contract and a migration window where the shell supports both shapes, exactly as with a public API. Analytics events deserve the same discipline, because a renamed event silently destroys dashboards owned by other teams. Ownership means each remote team owns its bundle budget, its error reporting slice, its accessibility audit, and its on-call for its routes; a slow remote pinned on the shared dashboard is what aligns incentives better than any architecture review.

Strangler migration is the adoption path: extract one bounded route behind the existing shell, verify it in production, then repeat, deleting monolith code only after its replacement carries real traffic.`,
      },
      {
        title: "Performance budgets and failure isolation across pieces",
        body: `Duplication is the tax collector at this border. Every remote that bundles its own framework copy, its own utility library, or its own icon set pays download and parse cost on the user's device, and the host pays again by orchestrating them. Enforce per-remote bundle budgets in continuous integration, share the framework as a singleton, and preload only the shell's critical path while lazy-loading remotes per route.

Failure isolation must be designed, not assumed: load each remote behind a timeout and an error boundary so a slow or broken remote renders a contained fallback — a message, a retry, degraded content — rather than a blank product. Serve remoteEntry assets with immutable caching keyed by deploy hash and keep the previous version addressable, because rollback by configuration is your fastest incident lever. Attribute field performance per remote: largest contentful paint and interaction latency broken down by route owner turn the shared dashboard into an honest conversation about which piece is slow.

Hydration cost multiplies across boundaries when several frameworks hydrate neighbouring regions, which is why the islands style of shipping static markup with small interactive enhancements pairs well with composition. Measure total page weight as users receive it, not as each team hopes; the assembled page is the product, and budgets that ignore assembly are wishes.`,
      },
      {
        title: "When micro-frontends are the wrong answer",
        body: `If your teams are not actually blocked by each other's release trains, federation buys complexity without relief. Small organisations — as a heuristic, well under a dozen front-end engineers — usually get more from a monorepo with strict module boundaries, a shared component package, feature flags, and fast continuous integration than from runtime composition with its version negotiation, duplicated-runtime risks, and multi-team debugging sessions. The warning signs that the monolith is fine are boring: deploys are frequent, conflicts are rare, and the painful bugs are product bugs rather than coordination bugs.

The warning signs it is not fine are equally concrete: teams queue releases behind one another weekly, a twelve-file change needs four approvals, and nobody can state which build of which piece a user saw during an incident. Web Components deserve a separate judgement from federation: adopting them for design-system primitives and third-party embeds is cheap, standardised, and reversible, and needs no organisational upheaval. Federation and whole-page micro-frontends should follow the organisation's shape — split the code when the teams have already split, in that causal order.

Architecture imposed ahead of communication reality produces integration meetings about the seams instead of product work inside the pieces.

> **Common traps.** Adopting micro-frontends for a 4-person startup team — paying distributed build, version skew, and bundle-duplication taxes with zero organizational benefit.

**Quick self-check.** What is the #1 performance risk of combining independently built micro-frontends on one page, and how does Module Federation mitigate it?`,
      },
    ],
    worked: [
      {
        title: "A toast element with lifecycle, shadow rendering, and a composed event",
        body: `Design the component around its lifecycle before touching markup. Code: class OrgToast extends HTMLElement { static get observedAttributes() { return ['variant', 'message']; } constructor() { super(); this.attachShadow({ mode: 'open' }); this.timer = null; } connectedCallback() { this.render(); } attributeChangedCallback() { if (this.isConnected) this.render(); } render() { const variant = this.getAttribute('variant') || 'info'; const message = this.getAttribute('message') || ''; const style = document.createElement('style'); style.textContent = ':host{display:block} .box{padding:8px 12px;border-radius:8px} .success{background:#e6f4ea} .error{background:#fde8e8}'; const box = document.createElement('div'); box.className = 'box ' + variant; box.setAttribute('role', 'status'); box.textContent = message; this.shadowRoot.textContent = ''; this.shadowRoot.append(style, box); } dismiss() { this.dispatchEvent(new CustomEvent('org-toast-dismissed', { bubbles: true, composed: true })); this.remove(); } } if (!customElements.get('org-toast')) { customElements.define('org-toast', OrgToast); } Trace the flow. Creation attaches the shadow root in the constructor and nothing else, because attributes may not be present yet.

When the element connects, render reads the current attributes and paints the shadow tree; changing the variant attribute later re-enters through attributeChangedCallback and re-renders. The dismiss method dispatches a custom event flagged to bubble and cross the shadow boundary, so a shell-level listener receives it with the host as target. The escape hatch for untrusted message text is textContent rather than innerHTML assignment, which the production version should use for the message node.

One class, three frameworks, zero duplicated implementations — that is the entire sales pitch, earned.`,
      },
      {
        title: "Killing duplicate framework copies with shared singletons",
        body: `The symptom is a page that downloads the framework three times and throws invalid-hook errors at piece boundaries. The cause is each remote bundling its own copy because nothing declared the runtime shared. Code: const shared = { react: { singleton: true, import: 'react', requiredVersion: '^18.2.0' }, 'react-dom': { singleton: true, import: 'react-dom', requiredVersion: '^18.2.0' } }; Declare the same shared block in host and every remote.

Trace the fix: at runtime the federation share scope negotiates one React instance satisfying every consumer's range; the webpack stats output then shows near-zero framework bytes inside each remote bundle, which is the verifiable proof rather than a hope. A version outside the range fails loudly at load with a console error and the host error boundary shows the fallback, which beats the silent corruption of two runtimes. Rollback discipline completes the picture: remotes are addressed by configuration, so pointing the host at the previous remoteEntry URL restores the previous build without a host deploy.

Measure page weight before and after; in the scenario this worked example is drawn from, several hundred kilobytes and a whole class of boundary bugs disappeared in one configuration change.`,
      },
      {
        title: "Theming through the shadow boundary with CSS custom properties",
        body: `Encapsulation without theming produces a component each product area restyles by forking. The bridge is custom properties, which inherit across the shadow boundary by design. Code: const style = document.createElement('style'); style.textContent = ':host { --tone: var(--org-tone, #2563eb); } .box { background: var(--tone); color: #ffffff; padding: var(--org-pad, 8px); }'; const box = document.createElement('div'); box.className = 'box'; box.appendChild(document.createElement('slot')); this.shadowRoot.append(style, box); Trace the projection.

The host page sets the tone custom property on a wrapper; the value inherits into the shadow tree and the internal box uses it; where no page sets it, the fallback keeps the component presentable standalone. Light-DOM children of the element are projected at the slot, so consumer markup stays ordinary page markup while its rendering position is governed inside the shadow tree. Document the custom property names as part of the component contract, version them with the component, and never let consumers reach past the boundary with descendant selectors — that coupling is the leak encapsulation exists to prevent.

The diagram for this chapter draws exactly this tree: host, shadow root, internal box, and projected children.`,
      },
      {
        title: "Guarded remote loading with a timeout and fallback",
        body: `A remote that hangs must degrade in seconds, not spin forever. Code: function loadRemote(load, timeoutMs) { return Promise.race([ load(), new Promise(function (resolve, reject) { setTimeout(function () { reject(new Error('remote timeout')); }, timeoutMs); }) ]); } async function mountRemote(load) { try { const remote = await loadRemote(load, 4000); return remote; } catch (error) { return { fallback: true, reason: error.message }; } } Trace the three paths. The remote resolves within four seconds and the host mounts it normally.

The remoteEntry fetch hangs on a sick CDN; the timer rejects first, the catch returns a fallback descriptor, and the error boundary renders a retry message in that route owned area while the rest of the shell stays alive. The remote throws during evaluation; the same path handles it, because a rejected load and a rejected promise are indistinguishable to the guard. The pure logic here — race, timeout, fallback — runs anywhere, including a unit test with a fake loader that never resolves, and it should be tested that way before it meets production traffic.

Note what the guard cannot do: it cannot make a half-initialised remote safe in the same origin, which is why federation remains a same-trust architecture and rollback by configuration stays in the runbook.`,
      },
      {
        title: "A form-associated rating element end to end",
        body: `Make the custom control a citizen of the form it sits in. Code: class OrgRating extends HTMLElement { static formAssociated = true; constructor() { super(); this.internals = this.attachInternals(); this.value = 0; } setValue(next) { this.value = next; this.internals.setFormValue(String(next)); this.internals.setValidity(next > 0, null, this); } } customElements.define('org-rating', OrgRating); Trace a submission. The user picks four stars; setValue stores the number and hands its string form to the form value API, so constructing form data from the enclosing form yields the rating under the element's name with no hidden-input synchronisation.

Clearing the value sets validity false with a message, and the browser's own validation reporting surfaces it like a native control. Resetting the form invokes the reset callback, where the component returns to its initial value and refreshes its internal stars. The consumer contract stays tiny and native: a name, a value property, a required flag.

Framework wrappers become thin adapters over that contract. Accessibility inherits the form-element patterns, which is the point: the API exists so custom controls stop being second-class in the one place semantics matter most.`,
      },
      {
        title: "Strangling checkout out of a monolith, one route at a time",
        body: `Federate checkout as the first extraction because its boundary is the cleanest — a session-scoped flow with a defined completion event. Trace the migration in order. First, the shell gains route ownership for the checkout path and a configuration map naming the remote URL per environment, still pointing at the monolith implementation behind the same interface.

Second, the checkout remote is built with the shared framework singleton and exposes its panel; the shell provides customer context through a versioned custom event and listens for the completion event it emits. Third, traffic shifts by configuration percentage while the monolith path remains deployable, so rollback is a pointer change measured in seconds. Fourth, analytics parity is verified — every event the monolith emitted is emitted by the remote — before the old code is deleted.

Fifth, the checkout team begins shipping independently, which is the payoff that justifies the ceremony for the next extraction. Each step ships user-visible safety rather than big-bang risk. The organisation lesson rides along: extraction follows the team boundary the company already drew, and the weekly integration smoke test becomes the permanent tax collector that keeps the seams honest.`,
      },
    ],
    exam: [
      {
        question: "Practice: What does shadow DOM guarantee, and what does it pointedly not guarantee?",
        answer: `It guarantees style scoping: page styles do not leak into the shadow tree and component styles do not leak out, with custom properties as the deliberate bridge. It does not guarantee security isolation, because shadow code runs with full page privileges in the same origin, and it does not stop events unless they are created without the composed flag. Retargeting also means outside listeners see the host as the target. For hard isolation between mutually distrustful parties, an iframe or a separate origin remains the tool.`,
      },
      {
        question: "Practice: Why must the framework and renderer be singletons in module federation?",
        answer: `Hooks, context, and rendering identity are scoped to a framework instance. Two copies produce invalid-hook errors at boundaries and silently sad component trees, plus duplicated bundle weight on every page. Declaring the dependencies as singletons with a required version range makes the runtime negotiate exactly one instance and fail loudly on incompatible ranges. The stats output proving near-zero framework bytes in remotes is the acceptance test.`,
      },
      {
        question: "Practice: Which lifecycle callback should read attributes, and which must not?",
        answer: `The constructor must not read children or attributes, because during parser-driven upgrade they may not exist yet; it should only attach the shadow root and initialise internal state. connectedCallback is the place to render and start work, reading current attributes safely, and attributeChangedCallback delivers later changes. disconnectedCallback mirrors setup by removing listeners and stopping timers. Components that violate the constructor rule work in demos and fail intermittently in real documents.`,
      },
      {
        question: "Practice: A remote hangs at runtime. What three host behaviours protect the product?",
        answer: `First, load the remote behind a timeout so a hung entry degrades to a fallback within seconds. Second, mount it inside an error boundary so evaluation or render failures are contained to that route area. Third, keep rollback by configuration: the host points at a versioned remoteEntry URL, so repointing at the previous build restores service without a host deployment. None of these contain a malicious remote — federation is same-trust — but together they make ordinary failure boring.`,
      },
      {
        question: "Practice: When is an iframe preferable to a federated remote?",
        answer: `When hard isolation matters more than integration: untrusted third-party content, legacy applications with unfixable global conflicts, regulatory separation, or crash containment requirements. The price is a separate runtime, sizing and focus seams, and communication reduced to verified postMessage messages. Federation code runs in the host origin with full privileges, so using it for untrusted content is a category error that no error boundary can repair.`,
      },
      {
        question: "Practice: Your six-person team proposes whole-page federation. Argue the decision both ways.",
        answer: `For: anticipation of growth, team autonomy, independent deploys per domain. Against: at that size a monorepo with strict boundaries, a shared component package, and feature flags delivers the same shipping speed without runtime version negotiation, duplicated-dependency risk, or multi-team incident debugging. The deciding evidence is coordination pain measured in the present: queued releases and blocked teams justify federation; imagined future pain does not. Web Components for primitives remain worthwhile either way because they are cheap and reversible.`,
      },
    ],
    cheat: [
      "Spectrum: iframe for isolation, components for primitives, federation for trusted whole apps.",
      "Federation: host loads remoteEntry, remotes expose modules, shell owns routes and auth context.",
      "Framework and renderer are singletons with a required version range — or hooks explode.",
      "Federation is same-trust: remote code runs in the host origin; rollback by config pointer.",
      "Custom element constructor attaches shadow only; connectedCallback renders and starts.",
      "observedAttributes drives attributeChangedCallback; properties carry rich values.",
      "Shadow DOM scopes styles; custom properties are the theming bridge; slots project children.",
      "Cross-boundary events need bubbles and composed set true; targets retarget to the host.",
      "formAssociated plus attachInternals makes a custom input a real form citizen.",
      "Version every cross-piece event payload; breaking contracts get a migration window.",
      "Budgets per remote, timeouts and error boundaries on loads, vitals attributed per owner.",
      "Strangle one route at a time; small teams usually win with a monorepo and flags first.",
    ],
    recap: `Micro-frontends and Web Components solve adjacent problems. Components standardise encapsulation in the browser itself — lifecycle callbacks, shadow trees, slots, composed events, and even form participation — making framework-neutral primitives durable across stack changes. Federation composes whole independently deployed applications at runtime, trading a shared singleton runtime and versioned contracts for parallel delivery.

Both fail the same way when adopted as fashion: unbudgeted duplication, unversioned seams, and no integration testing of the assembled product. Adopt the component layer early and cheaply; adopt federation only when release trains, not slide decks, demand it.`,
    code: {
      title: "Toast custom element: lifecycle, shadow render, composed dismissal event",
      language: "javascript",
      code: `class OrgToast extends HTMLElement {
  static get observedAttributes() { return ['variant']; }
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.timer = null;
  }
  connectedCallback() { this.render(); }
  disconnectedCallback() { if (this.timer) { clearTimeout(this.timer); this.timer = null; } }
  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'variant' && this.isConnected) this.render();
  }
  render() {
    var variant = this.getAttribute('variant') || 'info';
    var box = document.createElement('div');
    box.setAttribute('role', 'status');
    box.className = 'box ' + variant;
    box.textContent = this.getAttribute('message') || '';
    var style = document.createElement('style');
    style.textContent = ':host{display:block}.box{padding:8px 12px;border-radius:8px}.success{background:#e6f4ea}.error{background:#fde8e8}.info{background:#e8effd}';
    this.shadowRoot.textContent = '';
    this.shadowRoot.appendChild(style);
    this.shadowRoot.appendChild(box);
    var self = this;
    this.timer = setTimeout(function () { self.dismiss(); }, 4000);
  }
  dismiss() {
    this.dispatchEvent(new CustomEvent('org-toast-dismissed', { bubbles: true, composed: true }));
    this.remove();
  }
}
if (!customElements.get('org-toast')) {
  customElements.define('org-toast', OrgToast);
}`,
      explanation: `The constructor only attaches the shadow root; connectedCallback renders; attribute changes re-render; disconnect clears the auto-dismiss timer. The message is assigned through textContent, never parsed as markup, and the dismissal event is flagged bubbles plus composed so shell listeners outside the shadow tree receive it. Syntax-checked with node; the DOM APIs run only in a browser.`,
    },
    diagram: {
      title: "Shadow tree with projected light-DOM children",
      caption: "Page styles stop at the shadow root; custom properties pass through; light children render at the slot.",
      mermaid: `flowchart TD
 H[Host element org-toast] --> SR[Shadow root]
 SR --> ST[Internal style]
 SR --> BOX[Internal box]
 SR --> SL[Slot]
 L[Light DOM children] -->|assigned to| SL
 P[Page CSS custom properties] -->|inherit through| SR`,
    },
  },
  "web-dev-advanced-frontend-realtime-ui-with-websockets": {
    intro: `Imagine a village notice board next to the town archive. The board is fast — pin a note and everyone passing sees it in seconds — but nobody's legal rights depend on the board, because the archive holds the durable record. Realtime user interfaces make the same separation: a live connection delivers change announcements quickly enough that the product feels alive, while the database and durable event log remain the source of truth that makes recovery possible after any disconnect.

The subject here is building that system honestly — choosing among polling, server-sent events, and WebSockets from the shape of the interaction; authenticating long-lived connections and authorising every subscription; reconnecting with jittered backoff and resuming from a stable cursor; keeping presence cheap and ephemeral; bounding what a slow client can force the server to buffer; and scaling fan-out across instances through a broker rather than hope. The socket handshake is the easiest ten percent. Correctness under disconnects, deploys, revocations, and slow devices is the product.`,
    prereq: `This chapter assumes Progressive Web Apps and Micro-frontends and Web Components. Recall one idea from Progressive Web Apps: a worker can receive push and background events while pages are closed, separate from what the page requested. If push permission, subscriptions, or shell control feel unfamiliar, revisit Progressive Web Apps. With background announcements in mind, this chapter chooses transports that keep screens live without making sockets the source of truth.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Heartbeat | Detect silent half-open TCP drops with ping/pong | Wi-Fi switches rarely send TCP FIN |
| Reconnect backoff | Exponential backoff + jitter on disconnect | Avoids server thundering herd on restart |
| Optimistic + reconcile | Render local action immediately; reconcile on server ack | Deduplicate by client \`opId\` |`,
    foundations: `Four ways a browser can learn about change, in ascending commitment. Polling asks repeatedly on ordinary HTTP: simple, proxy-friendly, wasteful when nothing changes, and late by up to the interval. Long polling holds a request open until an event or timeout, then immediately re-asks: fewer empty responses, still one request lifecycle per event.

Server-Sent Events (SSE) keep one HTTP response open as a text event stream: one-way server-to-browser, auto-reconnecting in the browser's EventSource API, resumable through the Last-Event-ID mechanism when the server persists identifiers. WebSockets upgrade an HTTP handshake into a persistent bidirectional frame channel: both sides send whenever they wish, text or binary, and you own reconnection, heartbeats, and flow control yourself. Socket.IO is not the WebSocket protocol but a library protocol layered over transports, adding rooms, namespaces, acknowledgements, and adapters; its client and server must match each other and cannot talk to a raw WebSocket endpoint.

Real-time in web products means fresh quickly enough to feel live, almost never hard millisecond deadlines. Two guarantees must be kept separate in every design review: ordering, which sequence delivered messages are observed in, and delivery, whether a message arrives at all. A transport can preserve order across a connection and still lose events during a disconnect.

The durable pattern that survives all transports is: commit the business change and an outbox event in one transaction, publish the transient announcement after commit, let connected clients update or refetch authorised state, and let reconnecting clients replay by cursor from the durable log. Every later concept — envelopes with stable event identifiers and resource revisions, server-derived room names, bounded outbound queues, broker-backed fan-out — is machinery in service of that pattern.`,
    concepts: [
      {
        title: "Choosing the transport from the interaction, not the fashion",
        body: `Ask six questions before naming a technology. Does the browser need to send frequent messages over the same connection, or is server push enough? What delay can the user tolerate — badge counts every thirty seconds, or cursors at sixty frames? Must every event arrive, or can the client refetch current state cheaply?

How many simultaneous connections will exist at peak, and through which proxies must they pass? What happens at deploy time and across instances? The answers sort cleanly. One-way feeds — export progress, notification badges, metrics streams, AI token streaming — belong on SSE over HTTP, with commands sent as ordinary requests, because EventSource reconnects automatically and sends the last event identifier the server can use for replay when events were persisted.

True duplex needs — chat, collaborative editing, presence with client-originated awareness, interactive control channels — earn WebSockets or Socket.IO. Infrequent status checks stay on polling, which is not a failure of ambition but correct sizing. Durable audit and financial events belong in a database, queue, or event log first; no transport makes a transient emit into a record.

The hybrid that covers most products is SSE or sockets for freshness plus a cursor-paginated fetch API for recovery, so the transport choice stops being load-bearing for correctness.`,
      },
      {
        title: "Connection lifecycle, authentication, and heartbeats that prove less than you think",
        body: `A socket is a long-lived resource, not a request: it holds a file descriptor, buffers, subscription metadata, and a place in load-balancer tables for minutes or hours, and ten thousand such connections are a different operational shape from ten thousand requests per second. The handshake begins as HTTP and upgrades; authenticate it with the session the browser already carries — an HttpOnly cookie validated server-side, or a short-lived ticket exchanged in the first application message — and never place long-lived bearer tokens in the URL, because URLs are logged, copied, and stored by intermediaries. Validate the origin on the handshake and derive the trusted principal server-side; a user identifier supplied by the client is a claim, not a fact.

Heartbeats, whether protocol ping and pong frames or application-level pings, prove only that the peer process is reachable; they do not prove the user saw, processed, or persisted any business event. Treat disconnects as weather: Wi-Fi to cellular handoffs, laptop sleep, tab suspension, proxy idle timeouts, and page reloads are normal lifecycle events to be resumed from, not exceptions to be alarmed by. Graceful shutdown must drain: stop accepting new connections, mark unready, notify clients where the protocol allows, close within a deadline, and let clients reconnect with jitter to healthy replicas and refetch or replay durable state.

\`\`\`widget
{"kind":"pwaoffline","preset":"fsm"}
\`\`\`

**Try it.** Step through an explicit connection state machine (\`idle → connecting → open → reconnecting\`) so duplicate sockets and stale handlers never pile up.`,
      },
      {
        title: "Reconnect discipline: jittered backoff, close codes, and resume by cursor",
        body: `When a socket closes, immediate retry from thousands of clients is a self-inflicted denial-of-service, especially when the close came from a deploy. Exponential backoff spreads retries over time: delay grows as base times two to the attempt power, capped at a ceiling such as thirty seconds, and full jitter multiplies the result by a random factor so clients do not synchronise. The cap matters because a network outage far longer than any single delay still needs a bounded retry rhythm.

Some close codes should stop the loop entirely: policy-violation closes such as 1008 mean authentication or authorisation failed, so retrying unchanged only repeats the refusal until the user re-authenticates, while server-error closes such as 1011 and normal closes such as 1000 after a network drop merit retry. On reconnect, resume deterministically: send the last processed event cursor or per-resource sequence, have the server replay durable events after it, ignore identifiers already applied, and fetch a snapshot when the gap is too large or revision arithmetic shows missing steps. Browser sleep and OS network changes make resume the hot path, not the cold one.

Give the user an honest reconnecting indicator fed by the same state machine, and alert operationally on reconnect rate, because a storm is visible in that one metric before users report it.`,
      },
      {
        title: "Event envelopes, ordering versus delivery, and the durable outbox",
        body: `Design the announcement before the transport. A small versioned envelope carries a stable event identifier, a type string, a schema version, an occurrence timestamp, tenant scope, the resource identifier, a monotonic per-resource revision when the client needs gap detection, and a minimal payload. Broadcasting whole database documents wastes bandwidth and leaks fields the recipient should not see; send the minimum that identifies what changed, then let the authorised API return current representation.

Ordering and delivery are separate promises. Socket libraries may preserve order for delivered messages on a connection, yet default delivery is at-most-once: an event in flight during a disconnect may vanish without either side knowing. At-least-once designs add acknowledgements and retries, which buy possible duplicates that consumers must absorb with stable identifiers and idempotent handling.

Exactly-once is not a transport checkbox across independent systems; practical systems combine retryable delivery, stable identifiers, durable state, and replay. The outbox pattern supplies durability: write the domain change and the notification intent in one transaction, publish after commit so clients never announce state that rolled back, and persist notifications per recipient so offline users still receive them at next sign-in. A socket emit is a fast signal riding on a durable record, never the record itself.`,
      },
      {
        title: "Presence and awareness: ephemeral, loss-tolerant, and separate from documents",
        body: `Presence — who is here, where their cursor is, what they have selected — is awareness traffic, and it obeys different rules from document state. It is ephemeral and last-writer-wins: only the newest position per user matters, older updates may be dropped freely, and nothing needs persistence. Throttle client sends to a humane rate such as twenty updates per second per cursor; render remote cursors on a composited overlay layer so movement never blocks layout; and expire entries by time-to-live refreshed by heartbeat, so a crashed tab vanishes from the room within seconds rather than haunting it.

Server-side cleanup matters as much: when a connection dies, remove or expire its presence and notify the room, because clients trust the roster they are given. Collaborative document state is the opposite profile — durable, convergent, mergeable offline — which is why serious editors use CRDT libraries whose operations commute without a central sequencer, with awareness layered separately over the same connection. Undo must be scoped per user in such systems.

Never hand-roll a CRDT, and never let presence traffic share a queue with durable edits where a cursor flood could delay a keystroke's persistence.`,
      },
      {
        title: "Rooms, authorisation, and revocation while a connection lives",
        body: `Rooms are server-managed broadcast groups — a per-user room for a person's tabs and devices, a project room, a tenant announcement room — and the naming is a security boundary. The client must never choose an arbitrary room name to join, because a guessed string could subscribe one tenant to another's events. The safe flow is: client proposes a resource identifier, the server checks membership with the trusted principal, derives the room name itself from tenant and resource, joins the socket, and acknowledges success or denial.

Authenticate the handshake once, then authorise continuously: a session or membership revoked at ten-oh-five must not keep feeding events to a socket joined at ten-oh-zero. Propagate revocation by removing sockets from rooms or disconnecting them, revalidating before sensitive deliveries, and capping maximum connection lifetimes so re-authentication happens naturally. Rate-limit and count-limit joins, subscriptions, and connections per user and per address, and keep room names free of emails, tokens, or other personal data, since they appear in logs and metrics.

Test cross-tenant denial as a first-class case in the failure matrix; a realtime leak is a confidentiality incident that arrived as a feature.`,
      },
      {
        title: "Scaling fan-out across instances with a broker",
        body: `One process knows only its own sockets. The moment two API instances run, a broadcast on instance one must reach clients connected to instance two, which requires a backplane: a Redis pub/sub adapter or equivalent broker forwards packets between instances, each instance delivers to its local matching sockets, and presence lives in a shared store with expirations rather than in process memory. Two cautions from production lore.

First, the standard Redis adapter forwards packets without signing or encrypting them and persists nothing; protect Redis as trusted internal infrastructure with authentication, ACLs, TLS, and private networking, and build replay independently from durable storage, because a Redis outage pauses cross-instance fan-out while local delivery continues. Second, session routing still matters when clients begin on polling transports: follow-up polling requests must reach the instance owning the session unless the deployment is configured otherwise, so sticky sessions remain part of the design even with an adapter. Load balancers need drain awareness so deploys close connections gradually, and hot rooms — a stadium-scale chat — may need dedicated sharding before they need bigger boxes.

The four operational charts remain connected sockets, messages in and out per second, fan-out latency, and reconnect rate; most realtime incidents announce themselves on one of them.`,
      },
      {
        title: "Backpressure, slow consumers, and bounded everything",
        body: `A server can produce faster than a client can consume — a dashboard emitting hundreds of updates to a phone rendering dozens of frames, a suspended tab, a hostile flooder — and unbounded buffering converts that mismatch into server memory exhaustion that takes healthy clients down with it. Bound every queue: maximum payload bytes, maximum events per second per connection and per user, maximum concurrent connections, maximum room size, maximum outbound queue length. Then choose a policy per event class.

Coalescing is safe for progress percentages, presence heartbeats, and metric snapshots, where only the latest value matters. Dropping silently is never safe for durable business events; persist those and let clients replay by cursor. For a consumer that cannot keep up even after coalescing, disconnect with a stated reason and let reconnect-with-replay recover it; stale data in a buffer nobody will read is pure risk.

On the browser side, monitor the socket's buffered amount where relevant, because the native API provides no backpressure signal, and throttle what the client itself sends. Socket.IO libraries include acknowledgement and recovery options, but none repeals physics: if production outpaces consumption indefinitely, something must be dropped, coalesced, or disconnected by design rather than by outage.

> **Common traps.** Reconnecting immediately inside \`onclose\` with a fixed \`setTimeout(connect, 1000)\` — when a server restarts and drops 50,000 sockets, all 50,000 clients slam it in lockstep every second.

**Quick self-check.** Why does a WebSocket client need application-level heartbeats even though TCP has keepalive?`,
      },
    ],
    worked: [
      {
        title: "Jittered backoff and cursor resume as running pure logic",
        body: `Reconnect math and gap replay are deterministic, so they should be unit-tested as pure functions. Code: function backoffDelay(attempt, random) { const capped = Math.min(30000, 250 * Math.pow(2, attempt)); return Math.floor(capped * (0.5 + random * 0.5)); } function replaySince(events, cursor) { return events.filter(function (event) { return event.id > cursor; }); } Trace the backoff values with a fixed random source returning one half: attempt zero gives 187 milliseconds, attempt one gives 375, attempt two gives 750, attempt four gives 3000, and attempt eight hits the thirty-second cap scaled by the jitter factor to about 22.5 seconds, so a deploy-wide outage retries spread across a wide window instead of colliding. Trace the replay: the durable log holds identifiers 41 through 60 and the client cursor sits at 47; replaySince returns 48 through 60 in order, the client applies each once by identifier, and its cursor advances to 60.

If the server's retained log now starts at 55, the gap is unrecoverable by replay, so the client fetches a fresh snapshot and jumps its cursor — a stated branch, not a hope. This pair of functions is the code-field snippet for this chapter and runs in a plain node test harness, which is exactly where reconnect storms should first be rehearsed.`,
      },
      {
        title: "Dedupe and stale-revision rejection on the client",
        body: `Duplicates and late arrivals are normal after resume, so the client needs an apply gate. Code: function shouldApply(state, event) { if (state.seen[event.eventId]) return false; if (event.revision !== undefined && event.revision <= state.revision) return false; return true; } function applyEvent(state, event) { if (!shouldApply(state, event)) return false; state.seen[event.eventId] = true; if (event.revision !== undefined) state.revision = event.revision; return true; } Trace a reconnect: the client sits at revision 10 having processed event A. The replay delivers revision 11, which applies and advances the gate.

A duplicate of revision 11 arrives from a retry; its identifier is already seen, so it is ignored. A delayed revision 9 announcement, overtaken by events, fails the revision check and cannot regress the view. A revision 13 notification arrives while revision 12 was never seen: the revision check passes but the gap matters, so the surrounding logic treats a jump greater than one as a snapshot trigger rather than applying a fragment it cannot reconstruct.

Bounded memory matters too — prune the seen set periodically, keeping identifiers only within the replay window. The gate converts at-least-once delivery into an effectively once-applied user experience, which is the honest version of exactly-once for interface state.`,
      },
      {
        title: "Presence roster with heartbeat expiry",
        body: `Presence is a map with a clock. Code: function prunePresence(roster, now, ttlMs) { return roster.filter(function (entry) { return now - entry.lastSeen <= ttlMs; }); } function touchPresence(roster, userId, now) { const existing = roster.find(function (entry) { return entry.userId === userId; }); if (existing) { existing.lastSeen = now; return roster; } roster.push({ userId: userId, lastSeen: now }); return roster; } Trace with a ten-second time-to-live. User Ana touches at time zero and every three seconds thereafter; her entry always satisfies the prune test and stays listed.

User Ben's laptop sleeps at time five with his last heartbeat at time four; at time fifteen the prune removes him, and the room is notified of the departure. User Cy reconnects from a phone; touch finds no entry and adds one, so exactly one roster row per user exists per room. In production the roster lives server-side in a shared store with the same expiry arithmetic, clients receive join and leave announcements, and cursor positions ride along as separate throttled updates that never extend the record's meaning.

The pure functions above run in a node harness with a fake clock, which is how expiry races should be tested — deterministically, without sleeping real seconds.`,
      },
      {
        title: "Optimistic edits reconciled against the server echo",
        body: `Instant feel requires applying intent before confirmation, and correctness requires reconciling after it. Code: function applyOptimistic(tasks, task) { const pending = { id: task.id, title: task.title, pending: true }; tasks[pending.id] = pending; return pending; } function confirmTask(tasks, tempId, serverTask) { delete tasks[tempId]; tasks[serverTask.id] = Object.assign({}, serverTask, { pending: false }); } Trace a rename. The user edits a title; the UI immediately shows the pending record under a temporary identifier with a subtle pending marker.

The mutation travels to the server, which assigns the authoritative identifier and sequence. On the echo, confirmTask removes the temporary entry and stores the server record under its real identifier, so lists re-sort without duplication. On failure the inverse path removes the pending record, restores the previous value, and shows a retry affordance with the queued intent preserved in the outbox.

Remote edits arriving meanwhile are applied by revision gate as in the previous example, and pending local work rebases above them rather than overwriting silently. The answers to the two design questions are fixed: the server is the ordering authority for durable state, and unconfirmed state is shown only to its author. Teams that skip the pending marker discover both facts from user bug reports instead.`,
      },
      {
        title: "SSE export progress with resume, heartbeat, and proxy awareness",
        body: `An export progress stream is the canonical SSE shape: one-way, text, resumable. The browser side is small. Code: const source = new EventSource('/api/exports/exp-42/events', { withCredentials: true }); source.addEventListener('export.progress', function (event) { const payload = JSON.parse(event.data); setProgress(payload.percent); }); source.addEventListener('export.snapshot', function (event) { setStatus(JSON.parse(event.data)); }); source.onerror = function () { showReconnecting(); }; Trace the lifecycle.

The server opens the stream with the text event-stream content type, disables caching and transforming intermediaries, sends an initial snapshot so late joiners see current progress, then writes named events carrying stable identifiers. A colon-prefixed comment line every fifteen seconds keeps idle proxies from closing the connection. The laptop lid closes; EventSource notices, reconnects automatically, and presents the last event identifier, from which the server replays missed progress or sends a fresh snapshot.

The stream ends when the export reaches a terminal state. Production gotchas are named in the failure matrix: reverse proxies that buffer the route, compression middleware holding small writes, unbounded per-connection queues, and missing cleanup when the request closes. Commands such as cancel still travel as ordinary requests, which is SSE's simplicity advantage kept intact.`,
      },
      {
        title: "Authorising a room join and revoking it mid-connection",
        body: `The room flow is a security protocol wearing a convenience feature's clothes. Trace it. A client asks to join the project room for project P-107. The server takes the trusted principal from the authenticated handshake — never a user identifier supplied in the join message — checks current membership through its project service, and on success derives the room name itself from tenant and project identifiers before joining the socket.

Tenant A requesting a project that exists under tenant B receives not-found, because existence itself is not disclosed across tenants. Minutes later an administrator removes the user from P-107. The revocation path publishes a control event across instances; every gateway holding that socket removes it from the room or disconnects it, and subsequent sensitive deliveries revalidate membership rather than trusting the join.

If instead the session expires, the same machinery closes the connection at its maximum lifetime. The client observes a clean denial or disconnect and re-authenticates, while the durable notification log still holds anything addressed to the user for later fetch. Tests assert the cross-tenant denial, the revocation timing, and the duplicate-event handling as first-class cases.

A room joined is a subscription decision with a lifetime, and lifetimes need owners.`,
      },
    ],
    exam: [
      {
        question: "Practice: Ordering is promised by your socket library. Can an event still be lost?",
        answer: `Yes, because ordering constrains the sequence of delivered messages, while delivery asks whether a message arrives at all. Default socket delivery is at-most-once: an event sent during a disconnect can vanish while the connection's other messages remain perfectly ordered. Ordering across a reconnect needs stable identifiers and cursor-based replay or refetch on top. Designs that need durable semantics persist events before announcing them and treat the socket as a fast signal, never the record.`,
      },
      {
        question: "Practice: Why does a deploy restart cause a reconnect storm, and which two mechanisms prevent it?",
        answer: `Thousands of clients notice the close within the same second and retry on identical schedules, colliding on auth and subscription work. Jittered exponential backoff spreads retries across a wide window, and graceful drain closes connections gradually while clients pend reconnects to healthy replicas. Rolling restarts with limited unavailable replicas remove the synchronised trigger. Reconnect rate is the metric that proves the fix: staging should rehearse a full-fleet reconnect before production learns the lesson.`,
      },
      {
        question: "Practice: A token in the socket URL handshakes fine in development. Why is it still wrong?",
        answer: `URLs are routinely logged by servers, proxies, and analytics, copied into bug reports, and retained in browser history, so a long-lived bearer token in the query string becomes a durable credential distributed through log pipelines. The replacements are an HttpOnly session cookie validated server-side on the handshake, or a short-lived single-purpose ticket exchanged for the connection. Origin checks apply in both cases, and the principal is always derived server-side rather than trusted from client-supplied fields.`,
      },
      {
        question: "Practice: Progress hits 35, 36, 37, 38 percent in one second on a slow phone. What does backpressure policy do?",
        answer: `It coalesces: progress is a latest-value signal, so intermediate values may be collapsed to the newest before sending, keeping queues bounded and rendering at display rate. The same treatment fits presence heartbeats and metric snapshots. Durable business events get the opposite policy — persist first, replay by cursor, never silently drop. If even coalesced traffic outpaces the consumer, the server disconnects the slow client with a reason and lets reconnect-replay recover it.`,
      },
      {
        question: "Practice: Redis pub/sub forwards broadcasts between instances. Why is a Redis outage still an incident for recovery?",
        answer: `The adapter is a forwarding backplane, not a durable log: messages published while it is down are not retained for disconnected instances, and the standard adapter does not sign or encrypt packets, so the network itself must be trusted private infrastructure. Recovery comes from the durable notification store and cursor replay, which is why correctness is designed against database state and the broker only accelerates the happy path. Local delivery on the surviving instance continues, defining the blast radius precisely.`,
      },
      {
        question: "Practice: Choose transports: unread badge every thirty seconds, collaborative task board, export progress stream.",
        answer: `The badge is adequately served by polling or SSE; SSE removes empty requests and delivers instantly with automatic reconnect, while polling remains acceptable at that cadence. The collaborative board needs bidirectional exchange — client awareness up, edits and presence down — so WebSockets or Socket.IO with rooms, plus CRDT-backed document state where editing merges offline. Export progress is server-to-client only, so SSE with snapshot-on-connect, heartbeat comments, and Last-Event-ID replay where durable; cancel and retry stay ordinary requests. In all three, durable notifications are persisted so any transport failure degrades to fetch-and-replay.`,
      },
    ],
    cheat: [
      "Polling for rare checks, SSE for one-way push, WebSockets only for true duplex work.",
      "Socket.IO is its own protocol with rooms and adapters — not raw WebSocket compatible.",
      "Persist business events first; the socket is a fast signal, never the record.",
      "Envelope: stable event id, schema version, tenant scope, resource id, monotonic revision.",
      "Ordering is not delivery: default delivery is at-most-once without acks and replay.",
      "Authenticate the handshake; authorise every subscription; derive room names server-side.",
      "Revocation must reach open sockets: leave rooms, disconnect, or revalidate.",
      "Backoff with full jitter and a cap; resume by cursor; snapshot when the gap is unrecoverable.",
      "Close code 1008 means stop and re-authenticate; do not retry into a policy wall.",
      "Presence is ephemeral last-writer-wins with heartbeat expiry; documents are separate.",
      "Scale with a broker backplane and sticky routing where polling begins; protect the broker.",
      "Bound queues and payloads; coalesce latest-value events; disconnect hopeless slow consumers.",
    ],
    recap: `Realtime UI is a delivery system wrapped around a durable truth. Choose the transport by direction and latency — polling, server-sent events, or WebSockets — then do the unglamorous work that makes any of them correct: authenticate the handshake, authorise subscriptions with server-derived rooms, publish versioned envelopes after committing an outbox record, reconnect with jittered backoff and cursor replay, dedupe by identifier and revision, expire presence by heartbeat, revoke access on live sockets, fan out through a broker, and bound every buffer. When those pieces hold, users feel instant collaboration while the system quietly survives disconnects, deploys, and slow devices.`,
    code: {
      title: "Backoff delay and cursor replay (pure logic, runnable)",
      language: "javascript",
      code: `function backoffDelay(attempt, random) {
  var capped = Math.min(30000, 250 * Math.pow(2, attempt));
  return Math.floor(capped * (0.5 + random * 0.5));
}
function replaySince(events, cursor) {
  return events.filter(function (event) { return event.id > cursor; });
}
function shouldApply(state, event) {
  if (state.seen[event.eventId]) return false;
  if (event.revision !== undefined && event.revision <= state.revision) return false;
  return true;
}
var demo = [];
for (var attempt = 0; attempt < 6; attempt++) {
  demo.push(backoffDelay(attempt, 0.5));
}
var missed = replaySince([{ id: 46 }, { id: 47 }, { id: 48 }, { id: 49 }], 47);`,
      explanation: `attempts produce 187, 375, 750, 1500, 3000 and 6000 milliseconds at a fixed random factor of one half, before the thirty-second cap binds. replaySince returns only events after the client's cursor, and shouldApply rejects duplicates and stale revisions. All three functions are plain JavaScript and run unchanged in a node harness; wiring them to a real socket is the thin transport shell around this logic.`,
    },
    diagram: {
      title: "Presence and broadcast flow across two gateways",
      caption: "Durable state commits first; the broker fans the announcement out; presence expires by heartbeat.",
      mermaid: `flowchart LR
 DB[(Database plus outbox)] --> P[Publisher after commit]
 P --> R[Redis pub sub backplane]
 R --> G1[Gateway one]
 R --> G2[Gateway two]
 G1 --> C1[Client with cursor]
 G2 --> C2[Client reconnecting]
 C1 -->|awareness heartbeat| G1
 C2 -->|resume by cursor| DB`,
    },
  },
  "web-dev-advanced-frontend-webassembly-introduction": {
    intro: `Picture a restaurant where the waiter talks to the dining room in sentences, but the kitchen runs heavy equipment — ovens, mixers, knives — that the waiter never touches. In the browser, JavaScript is the waiter: it owns the document, the events, and every conversation with the user. WebAssembly, usually shortened to Wasm, is kitchen equipment: a portable binary instruction format that compiles code written in languages such as Rust or C++ into something the browser can run fast inside a sandbox.

It wins when the work is a hot numerical or algorithmic kernel over large buffers — decoding an image, parsing a huge file, compressing data, running physics — and loses when the work is touching the document many times, because every trip between waiter and kitchen costs a handoff. This chapter is about making that decision with measurements instead of enthusiasm: how the toolchains work, what the boundary costs, where threads and SIMD genuinely help, how honest benchmark claims are framed, and how such a module is loaded, optimised, debugged, and allowed to fail gracefully back to plain JavaScript.`,
    prereq: `This chapter assumes Progressive Web Apps. Recall one idea from that chapter: code running outside the page finishes work elsewhere and hands results back across a boundary you must design. If workers, separate contexts, or message passing feel unfamiliar, revisit Progressive Web Apps. With boundary costs in mind, this chapter moves hot numeric kernels into a sandboxed binary format that JavaScript calls for suitable heavy work.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Linear memory | WASM operates on a contiguous \`ArrayBuffer\` | No direct DOM access |
| Streaming compile | Use \`WebAssembly.instantiateStreaming(fetch(url))\` | Compiles while downloading |
| Boundary cost | Batch data across JS↔WASM instead of tiny per-item calls | Measure before rewriting |`,
    foundations: `WebAssembly is a compilation target, not a language you write by hand: you write Rust, C++, C, AssemblyScript, or another source language, compile it to a binary module, and the browser validates the module, then executes it at speeds close to native code for suitable kernels. The sandbox is strict in useful ways. A module's memory is a single linear array of bytes that it can read and write freely, but it cannot reach outside that memory, cannot touch the DOM, cannot allocate host objects, and cannot make system calls except through functions the embedding JavaScript explicitly imports.

Safety comes from validation before execution, which is why browsers accept code from origins they do not trust inside the sandbox model. The embedding JavaScript instantiates the module with an imports object wiring host functions and memory, and receives exports to call. Two facts govern every design.

First, the boundary is priced per crossing: a single call that processes a megabyte makes the crossing fee irrelevant, while a million tiny calls are dominated by marshalling, at which point the JavaScript engine's own optimisation often wins outright. Second, Wasm does not replace the document model; results return to JavaScript, which renders, responds, and orchestrates. Modern engines also offer 128-bit SIMD instructions in Wasm where supported for vectorisable kernels, and multi-threaded Wasm over shared memory, which requires the page to be cross-origin isolated through Cross-Origin-Opener-Policy set to same-origin and Cross-Origin-Embedder-Policy set to require-corp, because shared memory was restricted after the Spectre class of attacks.

The component model and interface types are the ongoing standardisation of richer cross-language composition; treat them as evolving infrastructure to check against your target browsers rather than a settled promise.`,
    concepts: [
      {
        title: "When Wasm wins, when it loses, and how to frame benchmarks honestly",
        body: `Start from a profiler, not a preference. Find the hot kernel — the small fraction of code consuming most of the time — and ask three questions. Is it already available as a mature native library that can be compiled, such as a codec, a compression library, or a database engine?

Is it a branchy, loop-heavy algorithm over large homogeneous buffers where predictable execution beats dynamic optimisation? Does JavaScript already have an excellent built-in for it, the way the engine's sort or its typed-array operations are heavily optimised? Wasm tends to win the first two and lose the third.

Honest benchmark framing is a professional obligation: report the device class, the engine, the input size, whether download and compile time are included, and the comparison implementation's quality, because a naive JavaScript baseline flatters anything. Ranges like two-to-ten-times faster on a decode kernel are plausible for some workloads and meaningless as a general claim; what transfers across machines is the shape of the win — large batched buffers, existing native code, SIMD-friendly loops — not a multiplier. Apply the ceiling arithmetic too: if the kernel is twenty percent of total time, halving it improves the total by roughly eleven percent, whatever the kernel benchmark says.

Teams that publish only kernel multipliers ship Wasm for applause and maintain it forever.`,
      },
      {
        title: "The Rust toolchain: wasm-pack and wasm-bindgen in practice",
        body: `For Rust, the sane default path is a library crate compiled with the cdylib crate type, then built with wasm-pack targeting the web. wasm-pack emits the binary module plus generated JavaScript bindings produced by wasm-bindgen, which maps Rust values to JavaScript values for exported functions: numbers, strings, booleans automatically; byte arrays as typed arrays with copy semantics unless you reach for shared-memory patterns. The generated module can be imported on first use, so the initialiser loads the binary and hands you plain functions. Keep the exported surface tiny and batch-oriented — one function that processes a whole buffer beats a hundred per-element accessors, both for crossing cost and for API clarity.

Futures from Rust can be exposed as JavaScript promises through wasm-bindgen-futures when the work is genuinely asynchronous. Error handling crosses as exceptions or result-style returns according to your binding choices; decide it deliberately rather than letting panics surface as opaque traps. C and C++ typically travel through Emscripten, which produces a module plus a JavaScript runtime that emulates the expected environment; it is battle-tested for large native codebases such as codecs and engines, at the price of a larger glue layer.

Go can compile to Wasm for the js target, but carries its full runtime, which is rarely the right trade for small kernels. AssemblyScript compiles a TypeScript-like language directly and suits small numeric kernels already drafted in TypeScript syntax.

\`\`\`widget
{"kind":"pwaoffline","preset":"wasm"}
\`\`\`

**Try it.** Compare workloads where WebAssembly wins (codecs, SQLite, physics) against DOM/JSON glue where JS wins due to boundary marshaling overhead.`,
      },
      {
        title: "Linear memory, ArrayBuffer views, and the copy-versus-share decision",
        body: `A Wasm module's memory is exposed to JavaScript as an ArrayBuffer, and typed-array views over slices of it are how data crosses without copies: JavaScript writes bytes into the shared buffer, calls the export, reads results from the same buffer. The lifecycle hazards are specific. When memory grows, the underlying buffer is detached and replaced, so any views created before the grow are invalidated and must be recreated — a classic bug that presents as mysteriously empty typed arrays after large allocations.

Strings cross as UTF-8 bytes that JavaScript must decode, and JavaScript strings going the other way are encoded; conversion cost is real, so pass identifiers as numbers where possible and keep the string API at the edges. Copying a small array is often simpler and fast enough; sharing is worth its lifetime complexity when buffers are large or touched repeatedly. Ownership discipline mirrors native code: decide who allocates, who frees, and export explicit allocator functions if JavaScript must allocate inside the module.

For very large transfers to workers, transferable objects can move ownership without copying. Model the crossing with the same accounting you would apply to a network hop: bytes moved, crossings made, conversions performed. Most boundary bugs are accounting bugs first and memory bugs second.`,
      },
      {
        title: "Loading, compiling, and delivering a module like a professional",
        body: `Streaming instantiation overlaps download with compilation: WebAssembly.instantiateStreaming takes the fetch response directly, requires the server to send the correct application/wasm MIME type, and falls back to buffering bytes and calling instantiate when streaming is unavailable, for example for older Safari versions. Precompilation APIs exist for caching compiled modules in engines that support them, but treat them as progressive enhancement, not a plan. Lazy-load the module when the feature activates — a dynamic import on first decode, first parse, first export — so Wasm weight never taxes the critical path; code-split it into its own chunk with immutable, versioned caching, and serve it compressed with brotli or gzip, since binary modules compress well.

Run Binaryen's wasm-opt in continuous integration: dead-code elimination, inlining, and size-oriented passes commonly shrink modules meaningfully with no semantic change, and skipping it is the Wasm equivalent of shipping unminified JavaScript. Feature-detect with WebAssembly.validate or a capability probe and keep a JavaScript fallback for the paths that matter; universal browser support for basic Wasm is now broad, but support for threads and SIMD varies and must be probed rather than assumed. Content-Security-Policy needs the wasm-unsafe-eval directive where a strict policy would otherwise block compilation.

Budget the module like any other asset: bytes on the wire, compile time on a mid-range phone, and peak memory during execution.`,
      },
      {
        title: "SIMD and threads: real gains with deployment prerequisites",
        body: `Two extensions change the ceiling for suitable kernels. The fixed-width SIMD extension exposes 128-bit vector registers — sixteen bytes at a time — for operations such as parallel byte processing, image filters, and swizzled data movement; compilers can often auto-vectorise simple loops for it, and hand-written intrinsics exist in Rust and C++ toolchains where supported. Gains are kernel-specific and must be measured; a memory-bound kernel gains little from wider registers.

Threaded Wasm splits work across worker threads over shared memory using atomic operations, which suits embarrassingly parallel stages such as chunked parsing or image tiles — and is gated by the cross-origin isolation headers named in the foundations, Cross-Origin-Opener-Policy same-origin together with Cross-Origin-Embedder-Policy require-corp, because SharedArrayBuffer is only exposed to isolated contexts. Verify those headers survive your CDN and any embedding context before promising parallelism in a roadmap; an iframe embed without isolation quietly removes the feature. Worker-based execution also keeps heavy kernels off the main thread regardless of threading inside the module, which for responsiveness is often the larger win.

Choose parallelism only when the kernel's share of total time justifies coordination cost, and measure end-to-end on the target device class, not on the developer's workstation.`,
      },
      {
        title: "Where Wasm has earned its place: pattern recognition",
        body: `The proven deployments share a silhouette: an existing mature native library, a CPU-bound kernel over big buffers, and a user-visible payoff. Codecs and media tooling compile libraries such as ffmpeg to Wasm so transcoding previews and trimming happen client-side without server cost, accepting that browser execution trails native binaries and wins on distribution economics rather than raw speed. SQLite compiled to Wasm puts a real relational engine in the tab for notebooks, offline prototypes, and local-first data tools, with storage adapters persisting through browser APIs.

Compression formats such as zstd and brotli implementations move bytes at rates JavaScript struggles to match on large payloads. Incremental parsers such as tree-sitter compile to Wasm to power web-based editors, and geometry kernels such as OpenCascade bring CAD-class modelling to browser tools. Game engines export to Wasm for distribution reach.

Cryptography libraries are compiled for auditability with established implementations rather than fresh JavaScript. The transferable lesson is the pattern, not the acronyms: if your hot path is an algorithm with a respected native implementation and data that already arrives as bytes, Wasm distributes that capability; if your hot path is the document, the network, or business rules, stay in JavaScript and spend the effort on caching and architecture instead.`,
      },
      {
        title: "Debugging, profiling, and knowing when to walk away",
        body: `Debug builds first: wasm-pack's dev target and Rust source maps let the browser devtools show original source and stack frames, DWARF debug info surfaces in supporting engines, and logging from inside the module routes through the generated bindings. Profile with the performance panel and call-tree views that understand Wasm frames, sampling both the JavaScript orchestration and the kernel, because the crossing itself shows up as time. Watch compile time separately from run time on low-end devices; a module that compiles for two seconds before a fifty-millisecond win is a regression in disguise.

Continuous integration should run the module's tests in a headless browser so regressions are caught where the code actually runs. And keep the walk-away criterion written down before the port starts: the measured end-to-end improvement required to justify maintaining a second implementation, the bundle and memory budgets that must hold, and the JavaScript fallback that remains if targets regress. Periodically re-run the comparison, because JavaScript engines improve and yesterday's justified port can become today's unnecessary dependency.

The teams that regret Wasm rarely regret the technology; they regret skipping the measurement that would have told them to stay.

> **Common traps.** Rewriting a DOM-heavy React list in Rust/WASM expecting a speedup — every DOM call still crosses back into JavaScript, often making it *slower* than plain JS.

**Quick self-check.** Why does SQLite or image compression run dramatically faster in WebAssembly while DOM manipulation does not?`,
      },
    ],
    worked: [
      {
        title: "Pricing the boundary with an honest little model",
        body: `Before porting, model the crossing with arithmetic you can defend. A pure-logic estimator captures the shape. Code: function crossingCost(calls, elementsPerCall) { const callFee = 0.000002; const perElement = 0.000000005; return calls * callFee + calls * elementsPerCall * perElement; } Trace two designs with the illustrative fees in the code, labelled as a model rather than a measurement.

Design A makes one million tiny calls of one element each: the call fees alone sum to two full seconds in the model, dwarfing any kernel win. Design B makes ten calls carrying one hundred thousand elements each: identical total elements, but call fees collapse to a negligible twenty microseconds and the element term dominates at a few milliseconds. The ratios, not the constants, are the lesson: batching converts boundary-dominated work into compute-dominated work, and the model tells you the batch size where the kernel becomes the argument.

Then replace the model constants with measurements on your device, your engine, and your kernel before committing. A team that ran this exercise on a sort proposal found the engine's built-in sort already winning at that granularity and correctly declined to port it, while a neighbour-search kernel over one hundred thousand points justified the port easily. Honest framing is arithmetic plus a device class and a baseline, every time.`,
      },
      {
        title: "Batch API design: one call processes the chunk",
        body: `API shape determines boundary cost more than implementation language does. Code: function processChunk(bytes, state) { let sum = 0; for (let i = 0; i < bytes.length; i++) { sum += bytes[i] * state.gain; } state.rows++; return sum; } Trace the usage pattern this function invites: JavaScript reads a sixty-four kilobyte slice from a file stream, makes exactly one call, and receives one number back. A two-hundred-megabyte CSV arrives as roughly three thousand such calls instead of hundreds of millions of per-value crossings, and the loop inside the boundary is where speed lives.

The state object carries running context so per-chunk calls stay stateless about arguments while the computation stays continuous. Return summaries, not intermediate collections, across the boundary; let the kernel accumulate. Progress reporting throttles to a few updates per second at the JavaScript layer, since rendering is again the waiter's job.

The same shape serves image tiles, audio frames, and log scanning. When a proposed Wasm API has a method per field or per row, redesign it before writing any Rust: the boundary design is the performance design.`,
      },
      {
        title: "Lazy streaming instantiation with a buffered fallback",
        body: `Loading code sets the ceiling the kernel must then justify. Code: async function loadKernel() { const response = await fetch('/kernel-v4.wasm'); if (response.headers.get('content-type') === 'application/wasm' && WebAssembly.instantiateStreaming) { const result = await WebAssembly.instantiateStreaming(response, {}); return result.instance; } const bytes = await response.arrayBuffer(); const result = await WebAssembly.instantiate(bytes, {}); return result.instance; } Trace the paths. The module is fetched only when the feature first activates, through a dynamic import in the calling code, so no user pays for a kernel they never trigger.

On a modern engine with the correct MIME type, compilation streams alongside download and the first call happens sooner. Where streaming is unavailable, the buffered path produces the identical instance a moment later. The imports object is empty here because the kernel imports nothing from the host; a kernel needing callbacks declares them there and the design review counts them, since every import is a design-surface decision.

Versioned filenames make the chunk immutable-cacheable, and wasm-opt runs before this file ever reaches the server. If instantiation throws, the caller falls back to the JavaScript implementation and reports the event; graceful degradation is part of the loading contract, not an afterthought.`,
      },
      {
        title: "Image decode case: measurement protocol before and after",
        body: `A medical image viewer stalled for nine hundred milliseconds per frame in pure JavaScript — trace the protocol that justified the port rather than the anecdote. Step one: profile the page and confirm decode dominates the frame budget on the slowest target device, a mid-range Android phone, not the team's flagships. Step two: port the existing decoder — a mature native algorithm — behind a single batch call receiving the file's bytes once and returning pixels.

Step three: measure end to end on the same device and same corpus, including download of the lazy-loaded module on first use and its cached cost afterwards; the reported result in this scenario was roughly sixty milliseconds of decode, with the module near one hundred forty kilobytes compressed and loaded on route entry. Step four: confirm memory stays flat by chunking large frames, and keep the JavaScript path behind a feature flag for engines or devices where the measurement regresses. The walk-away criterion was written before the port: decode must fall below a frame-friendly threshold on the target device or the port is deleted.

That criterion, not the headline multiplier, is what made the decision reversible and therefore easy to defend in review.`,
      },
      {
        title: "Streaming CSV parse in chunks without melting memory",
        body: `Large-file parsing fails in JavaScript through allocation churn as often as through raw speed. Trace the chunked design. The file is read as a stream of sixty-four kilobyte slices; each slice crosses the boundary once into a parser compiled from Rust, which validates UTF-8 and splits rows inside the kernel, returning only completed row summaries per chunk.

JavaScript appends those summaries to its result list and throttles table rendering to four updates per second regardless of parse rate. Memory stays flat because neither the whole file nor per-character strings accumulate unboundedly. In the scenario this example is drawn from, a two-hundred-megabyte parse dropped from roughly fourteen seconds with GC thrash in JavaScript to about three and a half seconds, and the feature moved from power-user beta to default.

The honest framing travels with the numbers: device class, file corpus, and baseline implementation are attached wherever the figures are quoted, and the chunk-crossing count is reported alongside the wall time so reviewers can see the shape. If a future engine closes the gap, the fallback and the criterion make retreat cheap.`,
      },
      {
        title: "The sort that should not be ported, and the search that should",
        body: `Two proposals, one afternoon of measurement, opposite verdicts. Proposal one: sort a million records in Wasm. The micro-benchmark shows the count of crossings and the copy of the array into linear memory eating the kernel gain, while the engine's built-in sort — decades of optimisation behind it — wins end to end at this granularity.

Verdict: do not build; call the built-in and spend effort on data layout instead. Proposal two: nearest-neighbour search over one hundred thousand points with a kd-tree structure the team already maintains in a native-capable form. The kernel is branchy, pointer-heavy, and repeated per interaction frame; batched queries cross once per frame with plain numeric arrays.

Measurement on the target device shows a large, consistent win over the team's JavaScript version. Verdict: port it, behind a flag, with the fallback retained. The pair is the chapter in miniature: benchmarks are run on the actual kernel and crossing pattern, baselines are the best available alternative rather than a straw man, and the decision is recorded with its numbers so the next team inherits evidence instead of folklore.`,
      },
    ],
    exam: [
      {
        question: "Practice: Why can a Wasm module not touch the document directly?",
        answer: `By design the module is a sandboxed compute container whose entire world is its linear memory plus the host functions JavaScript explicitly imports. It has no reference to the DOM, no host object access, and validation enforces that isolation before execution. Every visible effect therefore crosses to JavaScript, which renders and responds. That crossing cost is precisely why compute-then-return batch shapes win and per-node document loops inside Wasm would lose catastrophically to native document APIs.`,
      },
      {
        question: "Practice: What headers unlock threads, and what silently removes them?",
        answer: `Cross-origin isolation: Cross-Origin-Opener-Policy set to same-origin and Cross-Origin-Embedder-Policy set to require-corp, which gates SharedArrayBuffer after the Spectre-class mitigations. Anything that breaks isolation — a CDN stripping headers, an embedding iframe without the right policies, mixed content — removes shared memory and threads with no code change on your side. Probe capability at runtime and design the single-threaded or worker fallback before promising parallelism.`,
      },
      {
        question: "Practice: A colleague cites a ten-times speedup from a blog benchmark. What do you ask before approving a port?",
        answer: `Which device class and engine, which input size and corpus, whether download and compile time are included, and how good the JavaScript baseline was — a naive baseline manufactures multipliers. Ask for the crossing pattern and batch size, whether SIMD or threads were used, and the end-to-end effect through the Amdahl ceiling given the kernel's share of total time. Then re-run the comparison on your slowest target device with your data. Evidence travels; multipliers do not.`,
      },
      {
        question: "Practice: Typed-array views over Wasm memory go mysteriously empty after large allocations. Why?",
        answer: `When the module's memory grows, the browser detaches the old ArrayBuffer and exposes a new one; views created against the old buffer are invalidated. The fix is to recreate views after any call that may grow memory, or size memory up front for known workloads, and to treat view lifetime as ending at any crossing that may grow memory. This is the most common shared-memory bug because it only appears past the initial allocation size.`,
      },
      {
        question: "Practice: When does staying in JavaScript beat a Wasm port even for numeric code?",
        answer: `When calls are frequent and tiny so marshalling dominates, when data must be copied across in volumes that erase kernel gains, and when the pattern matches something the engine has already optimised heavily, such as built-in sorting or typed-array kernels. JavaScript JIT compilation is excellent for straight-line scalar code. Wasm earns its keep on branchy algorithms, vectorisable loops, and — most reliably — pre-existing native libraries with no good JavaScript equivalent.`,
      },
      {
        question: "Practice: List the delivery checklist for shipping a Wasm module.",
        answer: `Lazy-load on feature activation as its own versioned chunk; run wasm-opt in continuous integration; serve with the application/wasm MIME type and compression, with immutable caching under versioned names; feature-detect streaming, SIMD, and threads rather than assuming them, with a JavaScript fallback on load failure; set the Content-Security-Policy allowance for compilation where strict policies require it; budget wire bytes, compile time, and peak memory on the slowest target device; and test in a headless browser in continuous integration. A module failing any item is not ready, however fast its kernel benchmarks.`,
      },
    ],
    cheat: [
      "Wasm computes; JavaScript converses with the document — the boundary is the budget.",
      "Profile first: port the hot kernel, not the codebase, and apply the Amdahl ceiling.",
      "Benchmarks need device, engine, corpus, and baseline attached — multipliers alone are marketing.",
      "Batch APIs: one crossing per chunk beats a million per-element crossings.",
      "Rust via wasm-pack and wasm-bindgen; C and C++ via Emscripten; keep exports tiny.",
      "Memory growth detaches ArrayBuffers — recreate views after growth.",
      "Strings cross as UTF-8 conversions; keep identifiers numeric at the boundary.",
      "Stream instantiation needs the application/wasm MIME type, with a buffered fallback.",
      "Threads and SharedArrayBuffer require cross-origin isolation headers — verify before promising.",
      "Run wasm-opt in CI, compress, version, and lazy-load on feature activation.",
      "Proven shapes: codecs, parsers, compression, databases, engines — existing native libraries.",
      "Keep a JavaScript fallback and a written walk-away criterion measured on target devices.",
    ],
    recap: `WebAssembly brings near-native computation into the sandbox for the kernels that deserve it: mature native libraries and hot loops over large buffers, crossed in batches, loaded lazily, optimised by wasm-opt, and measured end to end on real target devices against honest baselines. It does not touch the document, it does not repeal crossing costs, and its threads demand cross-origin isolation. The professional skill is the decision — profile, model the boundary, benchmark the actual kernel, publish the framing with the numbers — and the discipline to keep the JavaScript fallback alive when the evidence changes.`,
    code: {
      title: "Instantiate with streaming, fall back to buffered, call in batches",
      language: "javascript",
      code: `async function loadKernel(url) {
  var response = await fetch(url);
  var imports = {};
  var instance = null;
  if (response.headers.get('content-type') === 'application/wasm' && WebAssembly.instantiateStreaming) {
    var streamed = await WebAssembly.instantiateStreaming(response, imports);
    instance = streamed.instance;
  } else {
    var bytes = await response.arrayBuffer();
    var buffered = await WebAssembly.instantiate(bytes, imports);
    instance = buffered.instance;
  }
  return instance;
}
async function decodeIntoViews(instance, bytes) {
  var memory = instance.exports.memory;
  var view = new Uint8Array(memory.buffer);
  var ptr = instance.exports.alloc(bytes.length);
  view.set(bytes, ptr);
  var written = instance.exports.decode(ptr, bytes.length);
  var outView = new Uint8Array(memory.buffer);
  var result = outView.slice(written, written + bytes.length);
  return result;
}`,
      explanation: `Streaming instantiation overlaps download with compilation when the server sends the application/wasm MIME type; the buffered path covers engines without streaming. Data is written into the shared linear memory in one batch, one export call processes it, and results are read back from a fresh view — fresh because memory growth may have detached earlier views. Syntax-checked with node; no Wasm binary is bundled here, so execution is demonstrated by the boundary model in the worked examples rather than claimed.`,
    },
    diagram: {
      title: "The JavaScript-Wasm boundary",
      caption: "JavaScript orchestrates and renders; Wasm computes over shared linear memory in batches.",
      mermaid: `flowchart LR
 JS[JavaScript: DOM events render] -->|one batched call with buffer| WA[Wasm kernel]
 WA -->|writes results into linear memory| M[(Shared linear memory)]
 M -->|fresh typed view reads| JS
 JS -->|feature missing or load fails| FB[JavaScript fallback]`,
    },
  },
  "web-dev-advanced-frontend-accessibility-auditing-in-practice": {
    intro: `Imagine a building whose step-free entrance is around the back, unsigned, past the bins, while the grand front steps have no handrail. By the letter of an inspection checklist the building might pass a casual glance; for a wheelchair user, a parent with a pram, or a courier with a trolley, it does not work. Accessibility auditing is the disciplined version of trying the front door yourself, with every kind of body and tool your users bring: keyboard only, screen reader speaking, vision reduced or magnified, motion sensitivities honoured.

The subject is a verification loop with three layers that cannot substitute for one another — automated scanning for objective document faults, manual keyboard passes for interaction correctness, and screen-reader walkthroughs for whether the experience reads as a coherent narrative. The standard most teams adopt is WCAG 2.1 level AA: success criteria with numbers, from 1.4.3 Contrast at four-and-a-half to one for ordinary text, through 2.1.1 Keyboard and 2.4.7 Focus Visible, to 4.1.3 Status Messages. This chapter treats those numbers as testable claims, names the screen-reader combinations and interface patterns accurately, and ends with the process habits that keep an audit from being a one-season project.`,
    prereq: `This chapter assumes Micro-frontends and Web Components and Progressive Web Apps. Recall one idea from Micro-frontends and Web Components: names, roles, focus, and events must survive composition, because keyboards and assistive tools meet the assembled page rather than each piece alone. If shadow boundaries, labelling, or focus order feel unfamiliar, revisit Micro-frontends and Web Components. With assembled responsibility in mind, this chapter audits by keyboard and screen reader together.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Automated limit | Tools like axe catch ~30–40% of issues automatically | Manual keyboard + SR testing is mandatory |
| Focus management | Move focus into opened modals; restore to trigger on close | Use \`inert\` on background |
| Live regions | Announce async toast/status updates with \`aria-live="polite"\` | Never steal focus for passive toasts |`,
    foundations: `WCAG organises requirements into four principles. Perceivable: content must be presentable to senses users have — text alternatives for non-text content under 1.1.1, information and relationships conveyed structurally under 1.3.1, colour never the only means of conveying information under 1.4.1, contrast of at least 4.5 to 1 for normal text and 3 to 1 for large text under 1.4.3 at level AA, non-text contrast of at least 3 to 1 for interface components and meaningful graphics under 1.4.11, content that reflows at 320 CSS pixels width without loss under 1.4.10, and text spacing that survives author-set overrides under 1.4.12. Operable: everything works by keyboard under 2.1.1, without traps under 2.1.2, with bypass blocks such as a skip link under 2.4.1, focus order that preserves meaning under 2.4.3, descriptive headings and labels under 2.4.6, a visible focus indicator under 2.4.7, flashing content limited under 2.3.1, and in WCAG 2.2 a minimum target size of 24 by 24 CSS pixels under 2.5.8 at level AA.

Understandable: labels or instructions for input under 3.3.2, errors identified in text under 3.3.1 at level A, suggestions offered under 3.3.3 at AA, consistent identification and navigation under 3.2.3 and 3.2.4. Robust: name, role, and value programmatically determinable under 4.1.2, and status messages presented through live regions without stealing focus under 4.1.3 at AA. Levels matter: A is the floor, AA is the common legal and procurement bar, AAA is aspirational and rarely required wholesale.

Tooling mirrors the layers: axe-core and Pa11y run rule-based checks in continuous integration and component tests, Lighthouse bundles a subset, and browsers render forced-colours mode and reduced-motion preferences. None of the tools operates a keyboard or listens to a screen reader for you.`,
    concepts: [
      {
        title: "Automated audits: a powerful minority, wired into CI",
        body: `Automated rule engines such as axe-core inspect the rendered document for objective, decidable faults: images and icon controls without accessible names, form controls without programmatic labels, duplicate identifiers, invalid or incomplete ARIA usage, missing document language, landmark and heading-structure defects, and measured contrast below the thresholds in 1.4.3. Wire them where they compound: component tests in Storybook or unit suites so primitives are audited before assembly, page-level runs against key routes in continuous integration where violations fail the build, and scheduled full-site crawls for drift on rarely touched pages. Configure by impact and rule so failures are signalled by severity rather than noise, and treat each new violation class as a design-token or component fix, not a page patch.

The limits are structural, not a configuration gap. Automation cannot judge whether tab order follows meaning, whether a custom widget traps focus, whether an announcement is confusing or merely present, whether error text helps recovery, or whether a label describes the destination. Practitioner estimates commonly put the automatically decidable share at roughly a third of issues, and the honest sentence in any audit report is that a clean automated pass means no detected objective faults — nothing more.

Budget the manual layers accordingly: a team that automation-funds the first layer and starves the other two has purchased a false sense of completion.`,
      },
      {
        title: "The keyboard pass: operability you can verify with your eyes shut",
        body: `Put the mouse away and start at the address bar. The first tab stop should be a skip link whose activation moves focus — and the reading position — past repeated navigation to the main content, satisfying 2.4.1 Bypass Blocks. Tab order must then follow visual and logical order without positive tabindex values hijacking the sequence; the only sanctioned tabindex values in application code are zero for inclusion in natural order and minus one for programmatically focused targets.

Every control must be reachable and operable: native buttons, links, and inputs give this for free, which is why the first repair in most audits is replacing clickable containers with real buttons. Custom composite widgets follow the Authoring Practices patterns: tabs, radio groups, menus, and toolbars use roving tabindex so one member is tabbable and arrow keys move within the widget, with documented activation rules for tabs. Escape closes popovers and dialogs.

Focus must be visible at all times under 2.4.7 — a strong outline or ring, never outline removal without replacement — and focus must never be lost to the document body after an interaction. Single-character shortcuts must not fire while the user is typing, per 2.1.4 in WCAG 2.1, and must be remappable or disableable where they exist. A complete keyboard-only run of the three core journeys takes under an hour and finds the majority of operability defects in typical products.

\`\`\`widget
{"kind":"csslayout","preset":"a11y"}
\`\`\`

**Try it.** Test native semantics vs generic divs, then pair automated axe-core checks with a 60-second keyboard-only Tab/Escape audit.`,
      },
      {
        title: "Modal focus management: initial, trapped, escapable, restored",
        body: `Dialogs are where focus bugs cluster, and the correct flow has five named steps. One, when the dialog opens, move focus into it — to its first focusable control, or to the dialog container itself with a tabindex of minus one when the heading should be read first. Two, label the dialog for assistive technology with an accessible name from its heading and mark it modal so background content is presented as inert; the inert attribute, where supported, also removes the background from tab order and assistive-technology browsing.

Three, trap tabbing inside the dialog by cycling from the last control back to the first, and shift-tab symmetrically; the pure index arithmetic for this cycle is the code-field example for this chapter and is directly unit-testable. Four, Escape closes the dialog. Five, on close, restore focus to the element that opened it, stored at open time, because focus falling to the page top strands keyboard and screen-reader users mid-journey.

Route changes in single-page applications need the cognate pattern: update the document title, move focus to the new main heading, and let the skip link resynchronise. Test the full cycle with keyboard alone, then with a screen reader confirming that background content is neither reachable nor announced as current.`,
      },
      {
        title: "Screen-reader walkthroughs and the first rule of ARIA",
        body: `Screen readers are not document inspectors; they are narrators with navigation strategies. Users jump by headings, by landmarks such as navigation and main, by lists of links, and through interactive elements one by one — VoiceOver provides a rotor for jumping among these, NVDA and JAWS provide element lists and single-key navigation, and all of them switch between browse-style reading and forms interaction when focus lands on a control. Audit with the real combinations: NVDA with Firefox or Chrome on Windows, JAWS with Chrome on Windows, VoiceOver with Safari on macOS and iOS, TalkBack with Chrome on Android; behaviour differs enough that one combination is a sample, not a verdict.

The walkthrough checks: the page title announces the route; heading navigation reveals a sensible outline; landmarks map the regions; every control announces an accurate name, role, and value or state under 4.1.2; images carry meaningful alternatives or empty text when decorative; icon-only controls carry names. The first rule of ARIA governs repairs: do not use ARIA where a native element already provides the semantics, because native buttons, headings, lists, and inputs carry keyboard behaviour and platform announcements for free, while hand-built ARIA usually re-implements them worse. ARIA earns its place for the gaps — live regions, dialog labelling, composite widget roles following the named patterns — not as decoration on working markup.`,
      },
      {
        title: "Forms, errors, and status messages people can recover from",
        body: `Forms concentrate the cognitive and programmatic requirements. Every control needs a programmatic label visible in the interface and matching its accessible name under 2.5.3 Label in Name, instructions for unexpected formats under 3.3.2, and required state conveyed in text rather than colour alone under 1.4.1. On failed submission, three criteria engage: 3.3.1 Error Identification requires errors described in text and programmatically associated, typically with aria-invalid on the field and aria-describedby pointing at the error and hint text; 3.3.3 Error Suggestion at level AA requires corrective guidance where known; and focus should move to an error summary at the top whose links jump to each field, so recovery is a guided loop rather than a hunt.

Dynamic updates that are not focus changes use live regions under 4.1.3: polite regions announce toasts and save confirmations without interrupting, while assertive regions and the alert role reserve interruption for errors and confirmations that demand attention. Live-region text must be inserted or changed by script for the announcement to fire; pre-rendered empty regions that later receive text are the reliable pattern. Test recovery end to end with a screen reader: submit empty, hear the summary, follow a link, hear the field label, hint, and error together, fix, succeed, hear confirmation.

That journey, not the presence of attributes, is the criterion.`,
      },
      {
        title: "Vision, zoom, forced colours, and motion in the audit matrix",
        body: `Visual auditing is measurement plus hostile conditions. Contrast ratios come from relative luminance: each sRGB channel is linearised, combined with standard weights, and the ratio of lighter to darker luminance plus a small flare constant is compared against 4.5 to 1 for normal text and 3 to 1 for large text under 1.4.3, and 3 to 1 for essential interface boundaries and graphics under 1.4.11. The well-known boundary grey on white sits just above the AA line at about 4.5 to 1, which is why token-level fixes — darkening a muted text token once — outperform per-page patches.

Disabled controls are exempt from contrast minima technically but still need a non-colour cue so state survives greyscale printing and low vision. Reflow under 1.4.10 demands no loss or two-dimensional scrolling at 320 CSS pixels — equivalent to a 400 percent zoom on a desktop-width layout — and text-spacing overrides under 1.4.12 must not clip content. Windows forced-colours mode strips author colours, so states conveyed by background alone vanish; verify essential indicators use borders, outlines, or text that the mode preserves.

Honour prefers-reduced-motion by disabling parallax and large transitions, limit flashing under 2.3.1, and remember target size: 24 by 24 CSS pixels minimum under WCAG 2.2 criterion 2.5.8 at AA, with the older 44-pixel guidance living at AAA under 2.5.5 in WCAG 2.1. Run the matrix: keyboard track, screen-reader track, 200 and 400 percent zoom, forced colours, reduced motion.`,
      },
      {
        title: "Patterns worth naming: the Authoring Practices repertoire",
        body: `Most interface widgets have a named, tested pattern in the WAI Authoring Practices Guide, and audits go faster when the expected pattern is stated before testing. Dialog (Modal) prescribes the focus flow in the third concept. Tabs prescribes arrow-key navigation between tabs, Home and End keys, a single tabbable tab via roving tabindex, and either automatic or manual activation — the choice announced by testing both.

Disclosure navigation and accordion prescribe button semantics with expanded state. Menu button and listbox patterns prescribe popup focus, arrow and type-ahead behaviour, and selection announcements. Combobox prescribes text entry with a popup suggestion list whose value and expanded state are programmatically available.

Toolbar prescribes roving tabindex across grouped controls. Naming the pattern converts a vague complaint — this widget feels broken — into a checklist with keystrokes. It also disciplines implementation: build the widget from the pattern's keyboard interaction map first, then style it, rather than bolting keys onto a mouse-first widget afterwards.

Where a product deliberately deviates from a pattern, the audit records the deviation and the user research justifying it. Deviations without records are bugs with excuses.`,
      },
      {
        title: "Process: definition of done, audits, and users with disabilities",
        body: `Accessibility decays by default because every layer of the stack — resets that remove outlines, icon fonts without names, design tokens below contrast — can reintroduce it silently. The countermeasures are process-shaped. Definition of done includes a keyboard pass on new interactive UI, zero automated violations in continuous integration, a screen-reader sanity check on changed flows, contrast verified at token level, and a reduced-motion path.

Design review checks focus states as drawn artefacts, error and empty states as written copy, and heading structure as content hierarchy before build. Bugs live in the same backlog and severity scheme as other defects; a separate accessibility backlog becomes a ghetto where critical blockers wait behind cosmetic preferences. Schedule rotating internal audits or an external audit on a cadence — quarterly is a common rhythm for large estates — and include users with disabilities in testing core journeys, because lived feedback catches narration quality problems no checklist anticipates.

For procurement contexts, document conformance claims honestly against the criteria tested and the assistive-technology combinations used; an Accessibility Conformance Report that overclaims is a liability dressed as paperwork. The goal state is boring: accessibility regressions caught as ordinary defects by ordinary gates, most weeks.

> **Common traps.** Closing an accessibility ticket just because Lighthouse Accessibility scored 100 — automated tools cannot tell if a modal traps keyboard focus or if a custom tab order makes sense.

**Quick self-check.** When a user opens a modal dialog and presses \`Escape\` to close it, where must keyboard focus return?`,
      },
    ],
    worked: [
      {
        title: "Focus-cycle arithmetic for a modal trap, traced",
        body: `The trap is index arithmetic before it is DOM code. Code: function nextFocusIndex(current, count, shiftKey) { if (count <= 0) return -1; if (shiftKey) { return current <= 0 ? count - 1 : current - 1; } return current >= count - 1 ? 0 : current + 1; } Trace a dialog with three controls indexed zero, one, two. Tab from index two wraps to index zero; shift-tab from index zero wraps to index two; tab from index zero advances to one.

With zero controls the function returns minus one and the caller focuses the dialog container instead, which is the correct fallback rather than trapping into nothing. In the browser the caller gathers the dialog's focusable descendants in document order, computes this index on keydown for the tab key, prevents the default move, and focuses the chosen element. Escape closes and the stored trigger receives focus.

This function is the chapter's code-field centrepiece and runs in a node harness with a table of cases — wrap forward, wrap backward, single element, empty dialog — which is where trap regressions should be caught, before any browser is involved.`,
      },
      {
        title: "Keyboard-auditing a checkout flow and fixing the blockers",
        body: `Trace the pass honestly. Tabbing from the top reaches the promo field, then order summary links, then a pay control rendered as a clickable container — unreachable, because containers are not focusable or operable. Fix one: replace it with a real button, which restores reachability, keyboard activation, and screen-reader naming in one change.

Continuing, the saved-card picker opens a popup whose options respond only to the mouse. Fix two: implement the listbox pattern with arrow keys, Enter to choose, and Escape to close, using roving tabindex so the widget contributes one tab stop. Opening the card modal traps focus correctly but closing it drops focus to the document root.

Fix three: store the invoking element at open time and restore focus on close. The page has no skip link. Fix four: add one targeting the main region. Re-run the whole journey from browser chrome to confirmation with keyboard alone and time it; the scenario's ninety-minute audit unblocked every keyboard-reliant user from completing purchase at all.

Follow with a screen-reader pass over the same flow, because operable and narratable are different claims, and both must be earned.`,
      },
      {
        title: "Announcing errors and confirmations through live regions",
        body: `A small announcer makes status-message semantics reusable. Code: function announce(region, message, assertive) { region.setAttribute('aria-live', assertive ? 'assertive' : 'polite'); region.setAttribute('role', assertive ? 'alert' : 'status'); region.textContent = ''; requestAnimationFrame(function () { region.textContent = message; }); } Trace a failed submit: the error summary receives focus and lists each problem with jump links, satisfying the identification and suggestion criteria; the summary itself is announced assertively since it demands attention. Trace a successful save: the polite status region receives the confirmation text and is spoken after current speech, interrupting nothing.

The clear-then-set pattern exists because some screen readers ignore a region whose text is replaced with identical content, and because a region must exist — empty — before its first announcement for the change to register. Pre-render both regions in the page shell so timing never races first use. The failure this prevents is the classic silent one: a toast that sighted users see and screen-reader users never hear, discovered only when support staff act out the flow with headphones on.

Status messages under 4.1.3 are about programmatic availability without focus theft; the announcer is the whole mechanism.`,
      },
      {
        title: "Contrast rescue at the token level",
        body: `Automated scan reports a settings panel failing in fourteen places: muted labels, disabled-looking secondary text, and a selected-row tint all below the AA thresholds. The repair is token surgery, not page editing. The muted text token darkens from a mid-grey to a value whose measured ratio on the surface passes 4.5 to 1 for normal text — the familiar boundary that greys just above that line pass and just below fail, which is why tools, not eyes, set the new value.

The selected state stops relying on tint alone: it gains a bold weight, a leading border, and a check indicator, satisfying the rule that colour is never the only carrier and the 3-to-1 non-text expectation for the indicator. Disabled appearance keeps its reduced emphasis but adds a text cue so state survives forced-colours mode. Re-scan shows zero violations, and the token change is recorded in the design system so every future consumer inherits the fix.

Verify outdoors mentally as well as in the lab: a panel passing at 4.6 to 1 in a dim office is marginal in daylight glare, which is an argument for designing comfortably above minima where brand allows. The audit artifact is the token diff plus the scan delta.`,
      },
      {
        title: "Screen-reader narration walkthrough of a dashboard",
        body: `Walk the page as its narrator hears it. The title announces the route; heading navigation lists sections in a sensible outline, so the user can jump straight to incidents. Landmarks announce navigation, main, and complementary regions once, orienting the listener.

A data table exposes proper header associations, so cells are read with their row and column context under 1.3.1 rather than as a stream of numbers. Charts carry text alternatives summarising the trend plus access to the underlying data table, since an image of numbers serves no one under 1.1.1. Icon-only refresh and settings controls announce names like Refresh data and Settings, not button alone.

A filter change updates results and announces the new count through a polite live region under 4.1.3 without moving focus. The defects this walkthrough typically surfaces are narrative ones automation cannot see: a heading outline written as visual sizes, an aria-label that contradicts the visible label, a status that changes silently. Fix order is semantic HTML first — real headings, lists, and tables — then the minimal ARIA for live regions and widget state.

Listen once with each major combination before signing off a core journey; narration quality is the deliverable.`,
      },
      {
        title: "Tabs pattern with roving tabindex, keystroke by keystroke",
        body: `Implement the tabs pattern to its keyboard map. Code: function tabIndexFor(activeIndex, itemIndex) { return activeIndex === itemIndex ? 0 : -1; } function moveTab(activeIndex, count, key) { if (key === 'ArrowRight') return (activeIndex + 1) % count; if (key === 'ArrowLeft') return (activeIndex - 1 + count) % count; if (key === 'Home') return 0; if (key === 'End') return count - 1; return activeIndex; } Trace with three tabs and automatic activation: the first tab is the sole tab stop; ArrowRight moves both focus and selection to the second tab and its panel is shown; ArrowRight again reaches the third; a further ArrowRight wraps to the first; Home and End jump to the ends; ArrowLeft from the first wraps to the last while staying inside the widget. With manual activation the same movement moves focus only, and Enter or Space selects — the pattern allows either, but the choice must be consistent and tested with a screen reader announcing selected state.

The pure functions run in a node harness, and the browser layer only wires focus and panel visibility. Pattern-first implementation is why this widget passes its audit in minutes while mouse-first widgets fail for hours.`,
      },
    ],
    exam: [
      {
        question: "Practice: Why does a clean automated scan not mean the page is accessible?",
        answer: `Automated engines decide objective document properties — names, labels, measured contrast, duplicate identifiers, landmark presence — and catch a minority of barriers, commonly estimated around a third. They cannot judge tab order, focus traps, announcement quality, error recovery, or whether a label matches its destination. A clean scan proves the absence of detected objective faults only. Keyboard passes cover operability and screen-reader walkthroughs cover narrative; all three layers are required, and reports should state combinations tested rather than claiming conformance from scans alone.`,
      },
      {
        question: "Practice: State the modal focus flow and the defect each step prevents.",
        answer: `Initial focus moves into the dialog, preventing users from sitting on background controls. Labelling plus modal semantics present the background as inert, preventing announcement confusion. The trap cycles tabbing within the dialog, preventing escape behind the overlay.

Escape closes it, preventing a keyboard dead end. Focus restores to the stored trigger on close, preventing loss to the page top. Together with route-title updates in single-page apps, these steps make dialogs operable and narratable rather than visual overlays only.`,
      },
      {
        question: "Practice: What is the first rule of ARIA, and what often goes wrong without it?",
        answer: `Do not use ARIA where a native element provides the semantics. Native controls carry name, role, value, and keyboard behaviour battle-tested across platforms; ARIA layered on containers usually duplicates or contradicts those semantics, producing widgets that look right and announce wrongly. Repairs therefore run semantic HTML first, minimal ARIA second for genuine gaps such as live regions and composite patterns, and styling last. Fewer, correct ARIA uses consistently outperform decorative ARIA density in screen-reader testing.`,
      },
      {
        question: "Practice: Name the contrast thresholds and where each applies.",
        answer: `Under WCAG 2.1 level AA criterion 1.4.3, normal text needs at least 4.5 to 1 and large text at least 3 to 1, where large means roughly eighteen points regular or fourteen points bold. Under 1.4.11, meaningful interface component boundaries and graphics need at least 3 to 1 against adjacent colours. Colour alone never carries meaning under 1.4.1. Incidental text, logotypes, and disabled controls sit under stated exceptions, but designing only to the minimum leaves glare and ageing vision unbudgeted, so tokens should clear thresholds with margin where brand allows.`,
      },
      {
        question: "Practice: A form fails silently for screen-reader users though sighted users see errors. Diagnose and fix.",
        answer: `The errors are visual only: no programmatic association, no focus management, no announcement. Fix by giving each field a label, hint, and error text wired through described-by relationships with invalid state exposed, moving focus to an error summary whose links jump to fields under criteria 3.3.1 and 3.3.3, and announcing confirmations through polite live regions under 4.1.3. Then test the recovery loop with a screen reader: submit, hear the summary, jump to a field, hear label, hint, and error together, correct, and hear success. Attributes present without that journey are decoration.`,
      },
      {
        question: "Practice: Which combinations and conditions make a credible audit matrix?",
        answer: `Assistive combinations: NVDA with Chrome or Firefox and JAWS with Chrome on Windows, VoiceOver with Safari on macOS and iOS, TalkBack with Chrome on Android — sampled across core journeys because behaviour differs. Conditions: full keyboard-only runs, 200 and 400 percent zoom or 320-pixel reflow, forced-colours mode, reduced-motion preference, and text-spacing overrides. Record browser, screen reader, and condition per finding. A credible matrix states what was tested; an unexplored cell is an unknown, not a pass, and reports should say so plainly.`,
      },
    ],
    cheat: [
      "WCAG 2.1 AA is the working bar; criteria have numbers — cite them in findings.",
      "Automation finds the objective minority; keyboard and screen-reader passes find the rest.",
      "Native elements beat ARIA: first rule of ARIA, use it only for genuine gaps.",
      "Keyboard: skip link first, logical order, no positive tabindex, visible focus always.",
      "Composite widgets use roving tabindex and arrow keys per the named patterns.",
      "Modals: focus in, inert background, trap cycle, Escape closes, restore to trigger.",
      "1.4.3 contrast: 4.5 to 1 normal text, 3 to 1 large; 1.4.11 non-text 3 to 1.",
      "Name, role, value under 4.1.2; status messages via live regions under 4.1.3.",
      "Errors: identify in text, suggest fixes, focus the summary, link to fields.",
      "Polite live regions for toasts, assertive for demanded attention — never steal focus.",
      "Test matrix: keyboard, screen readers, zoom and reflow, forced colours, reduced motion.",
      "Definition of done plus CI gates plus disabled-user testing keep regressions ordinary bugs.",
    ],
    recap: `Accessibility auditing verifies the product as actually used: automated scans for objective faults against numbered WCAG criteria, keyboard passes for operability including modal focus flows and composite-widget patterns, screen-reader narration across real combinations for coherence, and visual checks at measured contrast with zoom, forced colours, and reduced motion. Repairs run semantic HTML first and minimal ARIA second. The process — continuous-integration gates, definition of done, scheduled audits, and testing with disabled users — is what converts a one-off audit into the ordinary experience of simply being able to use the product.`,
    code: {
      title: "Focus cycle and roving-tabindex arithmetic (pure logic, runnable)",
      language: "javascript",
      code: `function nextFocusIndex(current, count, shiftKey) {
  if (count <= 0) return -1;
  if (shiftKey) {
    return current <= 0 ? count - 1 : current - 1;
  }
  return current >= count - 1 ? 0 : current + 1;
}
function tabIndexFor(activeIndex, itemIndex) {
  return activeIndex === itemIndex ? 0 : -1;
}
function moveTab(activeIndex, count, key) {
  if (key === 'ArrowRight') return (activeIndex + 1) % count;
  if (key === 'ArrowLeft') return (activeIndex - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return activeIndex;
}
function announceRegion(region, message, assertive) {
  region.setAttribute('aria-live', assertive ? 'assertive' : 'polite');
  region.setAttribute('role', assertive ? 'alert' : 'status');
  region.textContent = '';
  region.textContent = message;
}`,
      explanation: `nextFocusIndex wraps forward and backward for a modal trap and returns minus one for an empty dialog so the caller focuses the container. tabIndexFor implements roving tabindex and moveTab the tabs-pattern arrow, Home, and End keys. announceRegion sets live-region semantics and re-assigns text so the change registers. The arithmetic functions run unchanged in a node harness; the DOM wiring around them is the thin browser shell.`,
    },
    diagram: {
      title: "Modal focus flow",
      caption: "Open stores the trigger, focus enters, tab cycles inside, Escape closes and restores.",
      mermaid: `flowchart TD
 T[Trigger activated] --> S[Store trigger element]
 S --> I[Initial focus enters dialog]
 I --> C[Tab cycles within dialog]
 C -->|Escape or close| R[Restore focus to trigger]
 R --> T`,
    },
  },
  "web-dev-advanced-frontend-client-state-at-scale": {
    intro: `Imagine a busy kitchen with unlabeled containers. The salt lives where the sugar was, yesterday's soup is mixed into today's, and every cook keeps private notes that contradict each other. Most large-front-end state problems are exactly this: not a missing library, but unlabeled placement — server truth copied into component state, shareable view choices trapped in memory, derived numbers stored and allowed to drift, multi-step flows encoded as a thicket of booleans.

Client state at scale is the discipline of labeling every container before choosing tools: server-owned data belongs to a query cache that fetches, deduplicates, and invalidates; shareable view state belongs in the URL; app-wide client preferences belong in a store; component-local scratch belongs near the leaves; derived values belong in selectors and are never stored at all. Around that taxonomy sit three load-bearing techniques — normalising shared entity graphs so updates touch one record, modelling multi-step flows as explicit state machines where illegal combinations are unrepresentable, and making the whole system inspectable with devtools and pure, testable transitions. This chapter builds each piece with runnable logic you can trace step by step.`,
    prereq: `This chapter assumes Progressive Web Apps and Realtime UI with WebSockets. Recall one idea from Progressive Web Apps: offline reads live in IndexedDB with a last-synced label, while the server remains the durable source of truth. If query caching, freshness labels, or local persistence feel unfamiliar, revisit Progressive Web Apps. With server truth separated from scratch state, this chapter gives every value one labelled home and forbids storing derived copies.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| State taxonomy | Server cache · URL · Local UI · Finite State Machines | Don't force everything into one store |
| Normalized entities | Store by ID (\`Record<Id, Item>\`) for relational client graphs | Single update fixes every view |
| Impossible states | Replace 4 booleans with 1 discriminated status union | 16 combinations → 4 valid states |`,
    foundations: `Begin with an inventory, not a dependency list. For every piece of state on a screen, answer five questions in order. Is it owned by the server and shared — then it is server state, and the query cache pattern applies: keyed queries that deduplicate concurrent fetches, a staleness window during which data is trusted without refetch, garbage collection of unused entries after a configurable time, background refetch on focus or reconnect, and invalidation by key when mutations land.

Does it describe the current view in a way worth bookmarking, sharing, or restoring on refresh — active tab, filters, search text, page cursor, selected entity? Then it is URL state, parsed defensively with defaults, clamps, and whitelists because URLs are user input. Is it client-owned, app-wide, and infrequent — authenticated user profile, theme, feature flags, consent choices?

Then a global store or context split by volatility is appropriate. Does it live and die inside one component subtree — hover, local draft text, an open section? Keep it local with useState, resisting premature lifting. Is it computable from other state — cart totals, visible rows, formatted counts?

It is derived: compute it in a selector or memoised function and store nothing. Normalisation then organises entity collections: records keyed by identifier in a map, plus ordered identifier arrays and relation indexes, so any record is reachable in roughly constant time without walking trees. State machines organise flows: named states, events, guarded transitions, actions, and invoked services, replacing flag combinations whose eight-state explosion hides illegal states.

Selectors complete the picture: pure functions from state plus arguments to view models, memoised on input identity so unchanged inputs skip recomputation and components re-render only when their selected slice actually changes.`,
    concepts: [
      {
        title: "Classification first: five homes, decided in order",
        body: `The taxonomy is a decision procedure. Server state is identified by ownership and ephemerality: the server owns the truth, multiple clients need it fresh, and fetching logic — loading, error, retry, staleness — is the hard part, which is precisely what a query cache library exists to absorb. Copying server data into a hand-rolled store reimplements that cache badly: no dedupe, manual invalidation, stale closures, and every component inventing its own freshness rule.

URL state is identified by shareability: if a support engineer, a refresh, or a forwarded link should reproduce the view, the URL is the cheapest correct store ever built — persistent, collaborative, server-renderable, and free of sync code. Global client state is identified by frequency and ownership: needed app-wide, changed rarely, owned by the user rather than the network — session profile, theme, locale, flags. Local state is identified by lifespan: created, used, and discarded inside a subtree.

Derived state is identified by provenance: anything recomputable must never be stored, because stored derivations drift. Audit an existing page by writing each state variable into the five columns; misfiled variables are the bug list. Most sprawling stores shrink dramatically under this exercise before any library decision is reached, because the largest column — server data copied into the store — simply moves home.`,
      },
      {
        title: "Query caches own server state; stores must not impersonate them",
        body: `A query cache entry is defined by a serialised key describing the resource and its parameters — the orders list for a given filter set, a single order by identifier — and the cache manages its lifecycle: pending, fetching, success with a data-updated timestamp, error with retry policy. Staleness is explicit: within the stale time, consumers read the entry without refetching; beyond it, the next mount or focus triggers background refetch while old data keeps rendering. Garbage collection removes entries unused for a configured duration, bounding memory.

Mutations declare which keys they invalidate or optimistically update, and optimistic updates snapshot and roll back on failure, which is the same reconcile logic as realtime editing applied to ordinary requests. Dependent queries chain identifiers from parent results. Infinite lists model pages as flattened arrays with a page-parameter cursor.

The discipline that makes this work is key design: keys must capture every input that changes the result and nothing that does not, because key collisions serve wrong data silently while over-specific keys defeat sharing. Never mirror query results into a global store by hand; if a component needs the data, it subscribes to the query. The store is for what the user owns, the cache is for what the server owns, and confusing the two is the single most expensive placement error in large front ends.

\`\`\`widget
{"kind":"pwaoffline","preset":"fsm"}
\`\`\`

**Try it.** Click through \`FETCH → RESOLVE / REJECT / CANCEL\` in the Finite State Machine to see how explicit states make impossible boolean combinations unrepresentable.`,
      },
      {
        title: "Normalisation: entity tables, relations, and selector views",
        body: `Denormalised nesting duplicates shared entities and makes updates nonlocal: fixing one comment means walking posts to find it, then replies beneath it, while the same comment rendered in a notification and a thread view can silently disagree. Normalised state separates identity from arrangement. Entities live once in maps keyed by identifier — users by user identifier, comments by comment identifier — each record carrying its foreign keys such as parent and post identifiers.

Arrangement lives in index structures: ordered identifier arrays for lists, and relation maps such as post identifier to its comment identifiers. Updates become single-record writes reachable in roughly constant time regardless of graph size. Views are reassembled by selectors: pure functions taking state and arguments, returning denormalised view models, memoised so identical inputs return identical references and subscribers skip re-rendering.

Entity adapter utilities in Redux Toolkit package the map, ordering, and CRUD reducers; GraphQL clients normalise automatically from typed responses; query caches can hold normalised shapes when the domain demands it. The cost is indirection and the discipline of never writing denormalised copies back into the tables. Pay it when entities are shared across views, nested beyond a couple of levels, or updated from multiple surfaces.

Below that threshold, plain nested data with a selector is simpler and perfectly respectable — normalisation is a scaling tool, not a virtue.`,
      },
      {
        title: "State machines: flows where illegal states cannot be expressed",
        body: `Multi-step flows — checkout, uploads, verification, wizards — are state machines whether or not they are modelled as such, and unmodelled machines hide their transitions in conditionals. An explicit machine names states such as editing, validating, processing, succeeded, and failed; events such as SUBMIT, VALIDATION_OK, GATEWAY_ERROR, and RETRY; transitions mapping state-plus-event to a next state with optional guards — boolean conditions evaluated against context, such as attempts below a limit — actions that mutate context, and invoked actors for asynchronous services whose completion dispatches success or failure events back into the machine. Entry and exit actions attach side effects to states rather than scattering them across handlers.

Parallel regions model orthogonal dimensions, such as upload progress running beside form validity. The payoff over flag soups is exact: three booleans a developer juggles by hand encode eight combinations, seven of them bugs currently wearing names like loading-and-error; a machine permits only the transitions drawn, visualises the whole flow for review, and tests as pure transitions without rendering. Library ecosystems such as XState provide interpreters, visualisers, and actor models; the pure transition function in this chapter's worked examples is the same idea minus framework, which is the right way to learn it.

When a support ticket arrives mid-flow, quoting the exact machine state ends triage guesswork.`,
      },
      {
        title: "URL state with typed parsing: shareable, refreshable, server-renderable",
        body: `Anything a user might bookmark, forward, or expect to survive refresh belongs in the URL search parameters: active tab, filter selections, search text, sort order, pagination cursor, selected entity for a detail pane. The URL then becomes the single source of truth for view state, readable identically by client code and by server rendering, navigable with back and forward buttons, and reproducible in a support ticket by pasting a link. Parsing is a trust boundary and must be written like one: read parameters with URLSearchParams, coerce types explicitly, apply defaults for absence, clamp page numbers to sane ranges, whitelist enum values against the known set, cap search text length, and ignore unknown parameters rather than honouring them.

Writing uses history replacement for transient changes such as typing in a filter box, so each keystroke does not mint a history entry, and history push for discrete navigation choices the back button should revisit. Delete any store that mirrors these parameters; a mirror is a second source of truth guaranteed to drift at the worst moment — during a support call. Schema libraries can formalise the parse, but thirty lines of explicit coercion in a pure function, unit-tested with hostile inputs, carry the same weight and zero dependencies.

The pure parser in the worked examples is intentionally boring; boring is the feature.`,
      },
      {
        title: "Stores, atoms, and context: matching the tool to the volatility",
        body: `Global client state deserves a home matched to its change frequency and consumer granularity. A single context carrying the whole session object re-renders every consumer whenever any field changes, because context propagation is by value identity; splitting contexts by volatility — stable identity separate from frequently changing preferences — or adopting an external store with selective subscriptions fixes the render storm. Zustand-style stores give a single mutable-feeling store with selector-based subscriptions and minimal boilerplate; atom-based stores such as Jotai invert the model, with composable atoms ranging from primitives to derived values that compute from other atoms, which suits fine-grained independent pieces.

Redux Toolkit with slices and Immer-powered draft mutation suits teams wanting a strict action log, mature devtools time travel, and enforceable architecture, at the price of more ceremony. None of these tools should hold server data, URL-mirrored view state, or derived values — the taxonomy from the first concept decides placement before the catalogue is opened. Persistence adds its own rules: version the persisted shape, migrate explicitly on rehydrate, validate before trusting stored data, and never persist credentials or tokens in web storage, where any script on the origin can read them.

A store is a cache of user-owned preferences with a subscription mechanism; keeping its job description that small is what makes it trustworthy at scale.`,
      },
      {
        title: "Derived state, memoised selectors, and render discipline",
        body: `Derived values are computed, never stored: cart totals from line items, visible rows from filters, formatted dates from timestamps. Store them and they will disagree with their inputs during the exact race conditions users notice. Selectors express derivations as pure functions of state and arguments; memoisation caches the last inputs and result, returning the identical reference while inputs are unchanged, which lets subscribers bail out of re-rendering with a cheap reference comparison.

Selector composition builds complex views from simple ones — filtered identifiers from entities plus filter state, then hydrated rows from identifiers — each layer memoised independently. Equality customisation, such as shallow comparison for freshly built arrays, prevents memoisation defeat without hiding real changes. The anti-patterns to audit for: storing a filtered copy beside the source list, computing totals in event handlers and scattering them, and selectors that construct new object literals on every call without memoisation, causing render storms that profile as mysterious slowness.

Measure with render-profiling tooling before optimising; most apparent state problems are either placement errors from the taxonomy or unmemoised derivations, and both yield to the same treatment. A healthy codebase can answer what is this value derived from in one hop, every time.`,
      },
      {
        title: "Debugging, testing, and evolving state over years",
        body: `State at scale must be inspectable or it will be haunted. Redux-style devtools provide an action log with state diffs and time travel for reproducing bugs statelessly; atom and store devtools integrations cover the lighter ecosystems; machine visualisers render flow diagrams from the same definitions that execute. The testing pyramid for state is mostly pure functions: reducers and transition functions tested with event sequences and expected states, selectors tested with fixture state, URL parsers tested with hostile inputs, normalisation tested with shared-entity updates.

Side effects live at the edges — actors, mutation callbacks, persistence layers — behind interfaces the pure core calls, so the core remains deterministic. Snapshots attached to bug reports must redact secrets and personal data by construction, selecting only the slices needed for diagnosis. Evolution rules complete the discipline: schema-version persisted state and URL parameters with explicit migrations, treat breaking selector contracts like API changes, and delete dead slices ruthlessly when features retire, because orphaned state is storage and confusion kept on retainer.

Journal the placement decisions somewhere reviewers can find them; future engineers forgive missing features faster than missing rationale. The system that survives years is the one whose state story can be retold accurately by someone who did not build it.

> **Common traps.** Tracking an async workflow with four independent booleans (\`isLoading\`, \`isError\`, \`isSuccess\`, \`isRetrying\`) — creating $2^4 = 16$ possible combinations when only 4 are valid.

**Quick self-check.** How many combinations can 4 independent booleans produce, and how does a finite state machine eliminate bugs like showing a spinner AND an error simultaneously?`,
      },
    ],
    worked: [
      {
        title: "Normalising comments and selecting a thread view",
        body: `Start from the nested tangle: posts containing comments containing replies, with the same people appearing everywhere. Code: function upsertComment(state, comment) { state.commentsById[comment.id] = comment; const siblings = state.commentIdsByPost[comment.postId] || []; if (siblings.indexOf(comment.id) === -1) { siblings.push(comment.id); state.commentIdsByPost[comment.postId] = siblings; } return state; } function selectComments(state, postId) { const ids = state.commentIdsByPost[postId] || []; return ids.map(function (id) { return state.commentsById[id]; }).filter(Boolean); } Trace an edit: the update writes one record in the map, and every view selecting that post — thread page, notification preview, search result — reads the fresh copy through its selector, with no tree walk and no second copy to reconcile. Trace a delete: remove the map entry and the identifier from the index; selectors filter the missing reference defensively while the sweep completes.

Trace memoisation: with unchanged inputs the selector returns the prior array reference, so subscribed components skip rendering. This pair of functions is the chapter's code field in fuller dress and runs in a node harness against fixture data, including the shared-entity case where one user record updates every avatar on screen at once.`,
      },
      {
        title: "A checkout machine traced through failure and retry",
        body: `Model the payment flow as a pure transition function first. Code: function transition(machine, event) { const table = { editing: { SUBMIT: 'validating' }, validating: { VALID: 'processing', INVALID: 'editing' }, processing: { APPROVED: 'succeeded', DECLINED: 'failed' }, failed: { RETRY: 'editing', GIVE_UP: 'abandoned' } }; const row = table[machine.state]; if (!row || !row[event.type]) return machine; if (event.type === 'RETRY' && machine.context.attempts >= 3) return machine; return { state: row[event.type], context: { attempts: machine.context.attempts + (event.type === 'RETRY' ? 1 : 0) } }; } Trace the happy path: editing accepts SUBMIT to validating, VALID advances to processing, APPROVED reaches succeeded. Trace failure: DECLINED lands in failed, RETRY returns to editing with the attempt counter incremented, and the guard refuses a fourth retry by returning the machine unchanged — an event the UI can disable against rather than discover.

Trace an illegal event: SUBMIT arriving while processing finds no row entry and is ignored, which is the impossible-state property boolean flags cannot offer. The production version wraps this core with actors for the gateway call and actions for analytics; the core stays testable in node with event sequences exactly like this trace.`,
      },
      {
        title: "Typed URL parsing for dashboard filters",
        body: `Filters that belong in the URL deserve a parser written as a trust boundary. Code: function parseFilters(search) { const params = new URLSearchParams(search); const statusOptions = ['open', 'pending', 'closed']; const rawStatus = params.get('status'); const status = statusOptions.indexOf(rawStatus) !== -1 ? rawStatus : 'open'; let page = parseInt(params.get('page') || '1', 10); if (isNaN(page) || page < 1) page = 1; if (page > 500) page = 500; const query = (params.get('q') || '').slice(0, 80); return { status: status, page: page, query: query }; } Trace hostile inputs: a missing status defaults to open; a forged status of admin falls back through the whitelist; page of minus four clamps to one; page of ninety-nine thousand clamps to five hundred; an overlong query truncates at eighty characters. Serialising back uses URLSearchParams with history replacement during typing and push for discrete tab changes.

The payoff narrated in the scenario: support pastes links into tickets and the exact filtered view reproduces; saved views are bookmarks; the local state slice holding filters is deleted outright. The function is pure and runs against an input table in a node harness — defaults, whitelist rejection, and both clamps each get a case.`,
      },
      {
        title: "Evicting server data from a hand-rolled store",
        body: `The audit finds a global store holding three hundred lines of orders data fetched by hand, with per-component loading flags and manual refresh calls. Trace the migration column by column. Orders list and detail move to the query cache under keys capturing status filter and order identifier; components subscribe to queries and lose their fetch effects.

Derived counts — open order totals per status — become selectors over cache data rather than stored fields updated by hand. The selected order for a detail drawer moves to the URL as a parameter, so refresh and deep links restore it. Genuinely global remnants — the current user's warehouse assignment and theme — stay in the store, now a fraction of its former size.

Loading and error states come from query state per subscription, deleting the flag thicket. Invalidation replaces manual refresh: completing an order invalidates the list key and the detail key, and every subscriber refetches coherently. The measurable outcomes in such migrations are unglamorous and decisive: duplicate-fetch storms disappear through dedupe, staleness becomes a configured number instead of a rumour, and the store file shrinks to what its job description always should have been.`,
      },
      {
        title: "Memoised cart totals with recomputation accounting",
        body: `Derived totals are the daily exercise of selector discipline. Code: function memoizeLast(fn) { let lastArgs = null; let lastResult = null; return function () { const args = Array.prototype.slice.call(arguments); const same = lastArgs && args.length === lastArgs.length && args.every(function (value, index) { return value === lastArgs[index]; }); if (same) return lastResult; lastArgs = args; lastResult = fn.apply(null, args); return lastResult; }; } const selectTotals = memoizeLast(function (items) { let count = 0; let cents = 0; items.forEach(function (item) { count += item.quantity; cents += item.priceCents * item.quantity; }); return { count: count, cents: cents }; }); Trace the accounting: identical item array references return the identical totals object without recomputation, so subscribers comparing by reference skip rendering; a new array — from an immutable update that changed one line — recomputes once. The money rule rides along: integer minor units in state, formatting only at display, so floating drift never enters stored or derived values.

The memoise-last helper is deliberately small; production selector libraries generalise it with per-argument caches. What matters is the contract: derivation pure, inputs referenced, outputs stable while inputs are. Render profiles confirm the rest.`,
      },
      {
        title: "Versioned persistence with migration on rehydrate",
        body: `Persisted preferences outlive deploys, so rehydration is a migration boundary. Code: function migratePersisted(raw) { if (!raw) return { version: 2, theme: 'system', density: 'comfortable' }; if (raw.version === 1) { return { version: 2, theme: raw.darkMode ? 'dark' : 'light', density: 'comfortable' }; } if (raw.version === 2) { return { version: 2, theme: raw.theme || 'system', density: raw.density || 'comfortable' }; } return { version: 2, theme: 'system', density: 'comfortable' }; } Trace upgrades: a version-one record with a boolean dark-mode flag becomes version two with an explicit theme string and a default density; a version-two record is validated field by field with fallbacks; a future version three or corrupt JSON falls back to safe defaults rather than trusting unknown shapes. Credentials never enter the persisted object by construction — the slice simply has no field for them — and unknown keys are dropped on every pass, which also evicts leftovers from retired features.

Test the migration table in node: absent, version one both ways, version two partial, future version, and malformed input each produce a stated outcome. Persistence bugs otherwise surface as every user's settings resetting on deploy day, the most avoidable incident in this chapter.`,
      },
    ],
    exam: [
      {
        question: "Practice: What decides between the query cache and a global store for a piece of data?",
        answer: `Ownership and lifecycle. Data the server owns, other clients need fresh, and whose freshness must be managed belongs in the query cache, where dedupe, staleness windows, invalidation, and background refetch are solved problems. Data the user owns locally, changed rarely and needed app-wide — profile, theme, flags — belongs in a store. Mirroring server data into the store reimplements the cache by hand, badly, and the bugs arrive as stale screens and duplicate fetches.`,
      },
      {
        question: "Practice: Derive the state-count argument for replacing booleans with a machine in a payment flow.",
        answer: `Hand-managed flags such as loading, error, and done combine into eight states, of which most are illegal yet representable — loading and done simultaneously, error with no attempt, succeeded while processing. Each combination needs defensive handling everywhere it is read. A machine enumerates only legal states and legal transitions between them, so illegal combinations cannot be constructed, guards encode retry limits, and the transition table doubles as the test plan. The flow also becomes drawable for reviewers and quotable in incident triage.`,
      },
      {
        question: "Practice: When does normalisation pay for itself, and what does it cost?",
        answer: `It pays when entities are shared across views, nested beyond a couple of levels, or updated from multiple surfaces: one map write replaces tree walks, and every view reads the same record through selectors. It costs indirection — identifier indexes, selector discipline, and the rule against writing denormalised copies back. Shallow, single-view data does not need it; a selector over nested data is simpler and honest. Normalise at the pain threshold, not by fashion, and let entity adapters carry the boilerplate.`,
      },
      {
        question: "Practice: Why is the URL the right home for filter state, and how is it written safely?",
        answer: `Because shareability is the defining trait: refresh, back and forward navigation, forwarded links, support reproduction, and server rendering all work for free when the URL is the source of truth, with zero synchronisation code. Safe writing means typed parsing at the boundary — defaults for absence, clamps for numbers, whitelists for enums, length caps for text, unknown parameters ignored — and history replacement for transient typing versus push for discrete navigation. Any store mirroring the parameters is a second truth that will drift.`,
      },
      {
        question: "Practice: A selector returns a fresh object every call and the screen re-renders constantly. Diagnose.",
        answer: `Subscribers compare by reference, so a new object identity each time defeats memoisation and forces renders even when nothing changed. The fixes are memoising the selector on its input references so unchanged inputs return the identical output, composing selectors so expensive layers cache independently, and applying shallow equality where array construction is unavoidable. Stored derivations compound the problem by drifting; compute in the selector instead. Confirm with a render profile that recomputation and renders actually fell.`,
      },
      {
        question: "Practice: How should persisted client state evolve across releases?",
        answer: `Version the persisted shape explicitly and migrate on rehydrate through a pure function with a stated outcome per input class: current version validated field by field, older versions mapped forward, unknown future versions and corrupt data falling back to safe defaults. Drop unknown keys so retired features evict themselves, and never persist credentials or tokens into web storage. Test the migration table — absent, each historical version, partial, future, malformed — in a fast harness, because deploy-day settings resets are otherwise the most predictable incident in the system.`,
      },
    ],
    cheat: [
      "Classify first: server to query cache, shareable to URL, global client to store, local to component.",
      "Derived values are computed by selectors, never stored where they can drift.",
      "Server data in a manual store reimplements the cache badly — subscribe to queries instead.",
      "Query keys must capture exactly the inputs that change the result, nothing more.",
      "Normalise shared entities: by-id maps plus relation indexes; selectors reassemble views.",
      "Machines over flag soups: legal transitions only, guards for limits, actors for services.",
      "URL parse defensively: defaults, clamps, whitelists, caps; unknown params ignored.",
      "Replace history while typing filters; push for discrete navigation choices.",
      "Split context by volatility or select atomically; whole-object context re-renders everyone.",
      "Money and identity stay exact: integer minor units, stable references, memoised outputs.",
      "Persisted state is versioned and migrated on rehydrate; credentials never persist.",
      "Test transitions, selectors, and parsers as pure functions; snapshot with secrets redacted.",
    ],
    recap: `Client state at scale is placement discipline executed with three mechanisms. The taxonomy assigns every value a home — query cache for server truth, URL for shareable view state, store for user-owned global client state, local state for component scratch, selectors for everything derived. Normalisation gives shared entity graphs single-record updates and selector-reassembled views.

Explicit state machines give multi-step flows legal transitions only, with guards and testable traces. Around those sit memoised derivations, versioned persistence, and devtools-grade inspectability. Libraries then become interchangeable servants of the taxonomy rather than substitutes for thinking, which is why the system stays debuggable years after its authors move on.`,
    code: {
      title: "Normalised entities: upsert, relation index, and selector view",
      language: "javascript",
      code: `function upsertEntity(tables, kind, record) {
  tables[kind][record.id] = record;
  return tables;
}
function indexRelation(relation, fromId, toId) {
  var list = relation[fromId] || [];
  if (list.indexOf(toId) === -1) list.push(toId);
  relation[fromId] = list;
  return relation;
}
function selectCommentsForPost(tables, relations, postId) {
  var ids = relations[postId] || [];
  var result = [];
  ids.forEach(function (id) {
    var comment = tables.comments[id];
    if (comment) result.push(comment);
  });
  return result;
}
function selectCartTotals(items) {
  var count = 0;
  var cents = 0;
  items.forEach(function (item) {
    count += item.quantity;
    cents += item.priceCents * item.quantity;
  });
  return { count: count, cents: cents };
}`,
      explanation: `Entities are written once into by-id tables, relations map a post to its comment identifiers without duplication, and the selector reassembles a view while skipping dangling references. selectCartTotals derives money totals in integer minor units from line items, demonstrating the derived-never-stored rule. All four functions are plain JavaScript and run unchanged in a node harness with fixture tables.`,
    },
    diagram: {
      title: "State placement decision flow",
      caption: "Five homes decided in order: server, URL, global client, local, derived.",
      mermaid: `flowchart TD
 S[State on the page] -->|server owns truth| Q[Query cache]
 S -->|worth sharing or refreshing| U[URL parameters]
 S -->|app-wide user owned| G[Store or split context]
 S -->|lives in one subtree| L[Local component state]
 S -->|computable from others| D[Selector derivation]`,
    },
  },
  "web-dev-advanced-frontend-webassembly-in-practice-calling-wasm-from-javascript": {
    intro: `A browser photo editor can feel fluent while dragging a slider, then freeze for seconds when a heavy filter runs over a large image, even though the arithmetic itself is well understood. The mismatch is familiar from any workshop: borrowing a powerful saw for one screw wastes setup time, while turning screws by hand on a whole deck wastes the afternoon. JavaScript handles interface work and orchestration well, yet dense numeric kernels over megabytes of pixels or samples can outgrow its budget on the main thread.

This topic moves those kernels across a designed boundary, formally called calling WebAssembly, usually shortened to Wasm, from JavaScript. You will load and instantiate a compiled module, share work through its linear memory without copying more than necessary, batch calls so transfer cost stays negligible, marshal text and numbers at sensible granularity, detect optional accelerator features honestly, and measure the whole journey from download to pixels so adoption rests on evidence rather than on a flattering kernel benchmark alone.`,
    prereq: `This lesson assumes WebAssembly Introduction and Progressive Web Apps. Recall one idea from WebAssembly Introduction: a module runs inside a sandbox with one linear memory, reaches the host only through imported functions, and pays a price for every crossing between JavaScript and Wasm. If linear memory, imports and exports, or sandbox limits feel unfamiliar, revisit WebAssembly Introduction before continuing. With the boundary priced in mind, this lesson makes that crossing practical: loading real modules, viewing shared bytes safely, batching work into few calls, and proving with measurement whether the heavy kernel earns its transfer and compile costs.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| WASM intro | Linear memory & streaming instantiation | Review WebAssembly Introduction |
| Web Workers | Run heavy WASM compute inside a Worker | Keeps main thread 60fps |
| Memory safety | Free WASM-allocated buffers explicitly or use \`wasm-bindgen\` | Prevent silent linear-memory leaks |`,
    foundations: `A Wasm module M is a compiled binary file; instantiating M creates a running instance with its own linear memory, meaning one contiguous array of bytes the module may read and write, plus exports for JavaScript to call and imports for the module to call back. Memory grows in pages, where one page holds 65,536 bytes, and a 32-bit module can address at most 4,294,967,296 bytes because 2 raised to the power 32 equals that count. Notation: mem is the instance memory, ptr is a byte offset into mem, len is a byte count, n is an element count, and b is bytes per element, so a buffer holding n elements needs n times b bytes, and consuming it with a pointer plus length means passing the pair ptr and len.

A typed array view is a JavaScript window over a byte range; new views must be created after memory growth, because growth detaches the old buffer and invalidates earlier views. Numbers in memory here follow little-endian byte order, meaning the least significant byte sits at the lowest address, shared by current engines as a stated assumption to confirm per toolchain. Alignment requires an address to be a multiple of the element size, such as 4 for a 32-bit float.

A trap is a runtime abort, for instance on out-of-bounds access beyond len. Threaded Wasm over shared memory additionally requires cross-origin isolation through Cross-Origin-Opener-Policy same-origin and Cross-Origin-Embedder-Policy require-corp response headers. Assumptions: the module is first-party or integrity-checked, JavaScript remains responsible for the document and user input, and large results return as bytes JavaScript renders.

Edge cases include empty buffers, growth during a call, 32-bit overflow, unsupported SIMD features, and instantiateStreaming rejection when content type or engine support differs.`,
    concepts: [
      {
        title: "One batched call over a large buffer beats many tiny calls because boundary crossing and marshalling dominate small kernels",
        body: `Mental model: one truck carrying a full load beats thousands of bicycle trips carrying single bricks, even when the truck driver is no faster per trip. Formal rule: move data into linear memory once, invoke the exported kernel once with ptr and len, and read results back in bulk; marshalling, meaning conversion between JavaScript values and raw bytes, is charged per crossing and per byte, not per element inside the kernel. Derivation with a stated exercise assumption: if one crossing plus argument handling costs an assumed 1 microsecond of overhead, then 12,000,000 single-pixel calls pay 12,000,000 times 1 microsecond, which is 12 seconds of overhead before any kernel work, while one batched call pays that microsecond once and spends the rest inside the loop over pixels.

The arithmetic changes the design conclusion even when the assumed microsecond is rough, because the call count differs by seven orders of magnitude. Trap: exposing a tidy per-row or per-pixel API because it mirrors the JavaScript original, then concluding Wasm is slow. The kernel was never given a large enough unit of work to amortize the boundary.`,
      },
      {
        title: "Passing a pointer and length into shared linear memory avoids copies only while views, growth, and alignment are respected",
        body: `Mental model: two offices share one whiteboard through a window cut at agreed coordinates, and either side must redraw its viewing frame after the board is extended. Formal rule: agree a buffer contract of ptr, where bytes begin, len, how many bytes follow, plus element type and alignment; JavaScript writes bytes through a typed array view over mem buffer, calls the kernel, then reads results through a fresh view because memory growth can detach the previous buffer and all views onto it. Derivation: a buffer of n elements at b bytes each occupies n times b bytes, so an image of width w and height h with 4 bytes per pixel needs w times h times 4 bytes, and any ptr plus len beyond current memory size traps instead of extending silently.

Growth therefore happens before creating the view used for transfer, never while a view is held for later reads. Trap: caching a Uint8Array view across a grow call and reading zeros or detached content afterward. Unaligned access, such as reading 32-bit floats at odd offsets, is the companion trap: keep element starts at multiples of the element size so both sides agree on layout.

\`\`\`widget
{"kind":"pwaoffline","preset":"wasm"}
\`\`\`

**Try it.** Inspect the JS↔WASM crossover rule: allocate one shared typed-array buffer in linear memory and pass pointer + length instead of copying objects per call.`,
      },
      {
        title: "Streaming compile, feature detection, and honest fallback decide whether Wasm helps or harms first paint",
        body: `Mental model: a power tool delivered in parts reaches the bench sooner when assembly overlaps shipping, and a workshop without the right outlet needs a hand tool ready rather than a locked door. Formal rule: fetch the module bytes, prefer streaming instantiation so compilation overlaps download where the server content type and engine support allow, otherwise fall back to array-buffer instantiation, and gate SIMD, meaning single instruction operating on multiple data values, or threaded shared memory behind explicit capability checks plus cross-origin isolation headers. Derivation: total ready time equals download time plus compile time minus overlapped time, so overlapping compile with transfer shrinks the exposed wait without changing kernel speed, while gating prevents a trap-or-blank-screen outcome on engines lacking the feature.

Versioning matters equally: serve modules with hashed names or strong cache validators so a stale worker or HTTP cache cannot pair new JavaScript glue with an old binary forever. Trap: blocking first interactive paint on a large module download for a feature below the fold. Loading lazily at the moment the heavy tool opens, showing progress, and keeping a JavaScript fallback for unsupported engines preserves both speed and reach.`,
      },
      {
        title: "Keeping objects in JavaScript and bytes in Wasm keeps the boundary cheap, because strings and objects marshal expensively",
        body: `Mental model: the kitchen receives ingredients in bulk pans with labels, prepares in bulk, and returns finished dishes in bulk, while the waiter never translates every pea across the counter. Formal rule: represent bulk data as bytes, encode text as UTF-8, meaning the variable-length byte encoding of Unicode characters, before storing it at ptr with len, and decode returned byte ranges in JavaScript; pass scalars such as numbers and lengths by value, keep rich objects, DOM nodes, and arrays of objects on the JavaScript side, and define ownership for Wasm allocations with exported allocate and free functions or one pinned scratch buffer reused per call. Derivation: a result of n rows returned as n JavaScript strings pays n crossings plus n allocations, while the same result returned once as ptr and len pays one crossing and one bulk decode, so cost follows call count and object count rather than byte count alone.

Trap: inventing a per-object bridge that mirrors a JavaScript class API inside Wasm, which recreates object identity problems the sandbox forbids and pays conversion on every element. Bulk bytes in, bulk bytes out, scalars in the argument list, and rendering back in JavaScript is the durable shape.`,
      },
      {
        title: "End-to-end measurement including download, compile, transfer, and kernel decides adoption, because microbenchmarks hide boundary fees",
        body: `Mental model: timing only the saw cut, while ignoring carrying lumber, setting the blade, and cleaning up, declares a winner the workshop never experiences. Formal rule: benchmark the user-visible operation end to end, include fetch and compile on cold load, transfer into memory, kernel execution, transfer back, and rendering handoff, warm up before timing, report medians over repeated runs, and segment field telemetry by device class and feature tier; speedup is bounded by the fraction left in JavaScript, an intuition often named after Amdahl, where accelerating one stage cannot accelerate stages it never touched. Derivation: if a kernel stage takes 100 milliseconds in JavaScript and 10 milliseconds in Wasm, while transfer and compile add an assumed 40 milliseconds once per operation, end-to-end time moves from 100 to 50 milliseconds, a twofold gain rather than the tenfold kernel gain a microbenchmark advertises.

Trap: timing a hot loop after warm-up on a developer laptop and shipping to mid-range phones where compile and copy dominate. The gate for adoption is measured relief at the operation users wait for, with fallback retained when the gate fails.

> **Common traps.** Running a 400 ms WASM image filter synchronously on the browser main thread — WASM is fast, but it still freezes clicks and animations unless executed inside a Web Worker.

**Quick self-check.** Why should large binary arrays (like image pixels) be written directly into \`wasm.memory.buffer\` instead of passed element-by-element across the JS↔WASM boundary?`,
      },
    ],
    worked: [
      {
        title: "Worked: sum a million-element buffer through one batched call, step by step",
        body: `Setup: exported functions are alloc(bytes) returning ptr, sum(ptr, count) returning a 64-bit integer handled as two numbers or a BigInt per engine rules, and memory exported as mem. Input holds n equals 1,000,000 integers at b equals 4 bytes each, needing n times b, which is 4,000,000 bytes. Step 1, call alloc(4000000) and record ptr, asserting ptr plus 4000000 stays within memory size before any growth.

Step 2, if memory must grow, grow first, then create a fresh Int32Array view over the whole buffer because any earlier view detached at growth. Step 3, write source values into the view in one bulk loop on the JavaScript side, or copy from the source typed array with set, keeping the write count equal to element count. Step 4, call sum(ptr, 1000000) once; the kernel reads bytes at ptr as little-endian 32-bit integers and returns the total.

Step 5, read the returned scalar, free the allocation if the contract requires it, and render the total. Step 6, verify against a pure JavaScript sum on a small prefix of the same data in tests. Contrast: one call replaced 1,000,000 crossings, so boundary design, not kernel cleverness, carried the first order of improvement.`,
      },
      {
        title: "Worked: price copy, batched, and per-pixel strategies for a large image kernel from stated exercise assumptions",
        body: `Setup with explicit assumptions for arithmetic practice, not measurements: image is 4000 by 3000 pixels, 4 bytes per pixel, so bytes per image equal 4000 times 3000 times 4, giving 48,000,000 bytes, about 48 MB. Copy volume for one round trip equals input 48 MB plus output 48 MB if a separate output buffer is used, totaling 96 MB moved across the boundary. Strategy A, per-pixel calls: calls equal 4000 times 3000, giving 12,000,000 crossings; at an assumed 1 microsecond overhead per crossing, overhead equals 12,000,000 microseconds, which is 12 seconds, before kernel work.

Strategy B, one batched call over views: crossings equal 1, overhead becomes negligible in the same model, and cost concentrates in the 96 MB of transfers plus kernel time. Strategy C, view in place: JavaScript writes or wraps the pixel bytes directly into linear memory where the source already lives as bytes, removing one 48 MB copy from the round trip when layout allows. Decision from the arithmetic: batching is mandatory, sharing beats copying where layout permits, and any remaining kernel claim must be measured end to end on target devices.`,
      },
      {
        title: "Worked: load a module with streaming where supported and fall back without breaking the editor",
        body: `Trace the load path for a filter module. Step 1, request the hashed module URL with the document credentials the deployment uses; the server must send a JavaScript MIME type for streaming compilation to engage, a deployment requirement checked in staging, not discovered by users. Step 2, where WebAssembly.instantiateStreaming exists, start it with the fetch promise and the imports object wiring host functions such as logging and time; compilation overlaps download.

Step 3, if streaming rejects, catch, fetch the array buffer, and call instantiate on the bytes with the same imports, producing the same instance shape. Step 4, probe optional features before enabling accelerated kernels: test SIMD support with the engine validation entry point where available, and enable threads only when crossOriginIsolated is true, meaning the isolation headers arrived. Step 5, expose a JavaScript filter with identical signature behind a flag; engines failing any check keep the fallback path.

Step 6, cache the compiled instance or bytes under a versioned service-worker cache and delete old versions on activation. Failure at any step degrades to the fallback editor, never to a blank canvas.`,
      },
    ],
    exam: [
      {
        question: "Practice: production scenario — a kernel benchmark shows a tenfold Wasm gain, yet users report the photo filter still janks. Diagnose the gap and prescribe the redesign, including why adding threads alone fails.",
        answer: `Diagnosis: the benchmark timed the kernel after warm-up with data already resident, while users pay per-operation download or compile on cold opens, copies of tens of megabytes into and out of linear memory, and a per-pixel or per-row call pattern that multiplies boundary fees until they dwarf kernel savings; rendering then waits on the main thread for all stages together. Redesign: batch the whole image into one call over shared views, grow memory before viewing, return bulk bytes once, keep objects and DOM work in JavaScript, move the wait off the critical interaction with progress UI, and measure end to end by device class including cold load. Why threads alone fails: parallel workers multiply throughput only after data reaches them, so per-element crossings and bulk copies still precede the parallel section, and threaded shared memory also demands cross-origin isolation that many deployments lack. Fix granularity and transfer first, then parallelize the kernel that remains.`,
      },
      {
        question: "Practice: interview scenario — design the JavaScript glue for a Wasm text codec that encodes and decodes user documents. Specify ownership, encoding, and the call shape, and explain why returning one JavaScript string per line fails at scale.",
        answer: `Design: JavaScript encodes each document once as UTF-8 bytes, writes them into Wasm memory at ptr with len, calls encode(ptr, len) or decode(ptr, len) in bulk, reads the output byte range once, and decodes UTF-8 back to a JavaScript string for rendering; allocation follows an explicit contract, either exported alloc and free bracketing each call or a pinned scratch buffer grown deliberately and never held across calls that may grow memory. Lengths travel as numbers, text travels as bytes, and errors return as a status code plus an error byte range rather than thrown host objects. Why per-line string returns fail: n lines pay n crossings, n allocations, and n decode operations, so overhead grows with line count and swamps codec gains on document-sized inputs. Bulk transfer keeps crossing count at one per document while byte volume, the honest cost driver, stays visible in the contract.`,
      },
      {
        question: "Practice: after a deploy, the editor opens blank in an older browser while the development browser works. Give the triage order and the durable fix, including why pinning development Chromium behaviour fails in production.",
        answer: `Triage in order: confirm the module URL, content type, and cache headers the older engine received, because streaming instantiation rejects wrong MIME types and stale versioned caches pair new glue with old binaries; check feature gates for SIMD and threads, including whether cross-origin isolation headers actually arrived; verify imports match exports after the deploy, since a renamed host function fails instantiation outright; then reproduce with the JavaScript fallback enabled to isolate loading from kernels. Durable fix: capability-detect every optional feature, keep instantiate and instantiateStreaming behind one loader with catch-and-fallback, version module bytes by content hash, clean old caches on activation, and ship a tested JavaScript path with the same interface. Pinning to development Chromium behaviour fails because engines differ in streaming rules, SIMD availability, isolation enforcement, and cache lifetimes; production correctness comes from detection and fallback, not from one engine tolerance.`,
      },
    ],
    cheat: [
      "Instance equals module plus linear memory plus exports; JavaScript owns DOM, Wasm owns bulk numeric kernels.",
      "Buffer contract is ptr plus len with element size b; bytes needed equal n times b.",
      "Grow memory before creating views; growth detaches old buffers and invalidates earlier views.",
      "One batched call beats millions of tiny calls: overhead follows crossing count, not only bytes.",
      "Keep objects and DOM nodes in JavaScript; move bytes and scalars across the boundary.",
      "Encode text as UTF-8 bytes in bulk; return ptr plus len once per document or image.",
      "Prefer streaming compile where supported, fall back to buffer instantiation on rejection.",
      "Gate SIMD by detection and threads by crossOriginIsolated plus COOP and COEP headers.",
      "Trap means abort: bound-check ptr plus len against memory size before every call.",
      "Measure download plus compile plus both transfers plus kernel plus render, median by device class.",
    ],
    recap: `Calling Wasm is boundary engineering. A module instance exposes linear memory where bulk bytes live under pointer and length contracts. JavaScript creates fresh views after growth, and kernels run in few batched calls large enough to amortize crossing fees. Text crosses as UTF-8 bytes, objects stay in JavaScript, allocation ownership is explicit.

Loading overlaps compile with download where engines allow, SIMD and threads sit behind detection and isolation headers, and versioned caching keeps glue and binary aligned. Adoption follows end-to-end measurement on real devices, with a JavaScript fallback covering every browser.`,
    code: {
      title: "Module loading and one batched call",
      language: "javascript",
      code: `async function loadSumModule(url, imports) {
  var response = await fetch(url);
  var result;
  try {
    result = await WebAssembly.instantiateStreaming(response, imports);
  } catch (error) {
    var bytes = await response.arrayBuffer();
    result = await WebAssembly.instantiate(bytes, imports);
  }
  return result.instance;
}
function sumInt32(instance, values) {
  var memory = instance.exports.memory;
  var alloc = instance.exports.alloc;
  var sum = instance.exports.sum;
  var bytes = values.length * 4;
  var ptr = alloc(bytes);
  var view = new Int32Array(memory.buffer);
  view.set(values, ptr / 4);
  return sum(ptr, values.length);
}`,
      explanation: `The loader tries streaming instantiation so compilation overlaps download, then falls back to buffer instantiation with identical imports when streaming rejects. sumInt32 allocates one bulk buffer, writes all values through a fresh typed view, and makes exactly one kernel call with ptr and count. Production glue adds bounds checks against memory size, free discipline, error bytes, and feature gates around optional exports.`,
    },
    diagram: {
      title: "Wasm load and call flow",
      caption: "Streaming compile with fallback, then bulk bytes through shared memory in few calls.",
      mermaid: `flowchart TD
 F[Fetch hashed module] --> D{Feature gates pass}
 D -->|yes| S[Streaming instantiate]
 S -->|rejects| B[Buffer instantiate fallback]
 D -->|no| J[JavaScript fallback kernel]
 B --> I[Instance with linear memory]
 I --> C[Allocate ptr and len, one bulk call]
 C --> R[Read result bytes, render in JavaScript]`,
    },
  },
  "web-dev-advanced-frontend-offline-first-apps-sync-engines-and-conflict-resolution": {
    intro: `A field technician repairing equipment in a basement plant room, a clinician documenting rounds through hospital dead zones, and a traveller annotating a trip offline all share one expectation: work typed now must survive now, without a spinner promising that a distant server agrees. When connectivity returns hours later, those edits must merge with changes made meanwhile, neither lost nor duplicated, and deletions must stay deleted even on a device that has not reconnected since Monday. Picture a traveller notebook carried through regions without post offices: entries are written locally at once, copied to the outbox at each town, and reconciled against the head-office ledger when routes converge.

This topic builds that notebook as software, formally called an offline-first sync engine with a local replica, a durable operation outbox, cursor-based push and pull, and per-field conflict policies. You will apply writes locally first, queue them idempotently, transfer only missed gaps on reconnect, resolve conflicts where users can understand the outcome, and retain tombstones long enough that old replicas cannot resurrect finished work.`,
    prereq: `This lesson assumes Progressive Web Apps and Client State at Scale. Recall one idea from Progressive Web Apps: offline reads live in IndexedDB with an honest last-synced label, offline writes wait in an outbox carrying idempotency keys, and the server deduplicates replays by those keys. If outbox replay, storage eviction, or server state versus local state feel unfamiliar, revisit Progressive Web Apps before continuing.

With durable local queues in mind, Client State at Scale placement rules also apply here: server-owned records belong to caches and replicas with explicit freshness, while user-owned intent belongs in versioned local storage. This lesson connects those pieces into a complete sync protocol.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| IndexedDB | Durable async local storage survives tab closes | Review Browser Storage in Depth |
| Outbox queue | Every local edit carries a client UUID for idempotent replay | Survives flaky retries |
| Conflict rules | Field-level merge / CRDTs / explicit user resolution | Avoid blind whole-row LWW |`,
    foundations: `A replica is one copy of shared data; L denotes the local replica on a device and S denotes the server replica, and either side may diverge during a network partition, meaning a period where messages cannot flow between them. An operation o is a small described change such as set field f of entity e to a value, carrying a unique op_id for deduplication, a base version v naming the state the author saw, and a hybrid logical clock value h, written as physical time plus a logical counter so causality survives modest clock skew. The outbox is the durable local queue of not-yet-acknowledged operations; an inbox on the server records op_id values already applied.

A cursor c is the last server sequence a client has applied for one stream, so pull transfers only changes after c. A tombstone is retained metadata marking entity e as deleted at a version. Planning estimate to validate: 100,000 field workers each create 50 operations per day, giving 100,000 times 50, which is 5,000,000 operations per day; at an estimated 500 bytes per operation including metadata, daily push volume equals 5,000,000 times 500 bytes, which is 2,500,000,000 bytes, about 2.5 GB per day before batching gains.

Assumptions: one account may hold several devices, users tolerate labelled staleness, attachments transfer as resumable chunks, meaning independently retryable pieces, and clocks may skew by minutes. Edge cases include duplicate delivery, out-of-order arrival, revoked sharing mid-outage, storage eviction before sync, very large attachments, and edits to entities another user deleted, each handled by deduplication, causal ordering, server authorisation, durable queues, chunked transfer, and tombstone-aware merging.`,
    concepts: [
      {
        title: "Local-first writes succeed against the local replica first, with the server as a replica that converges later rather than as a gatekeeper on every keystroke",
        body: `Mental model: the traveller writes in the notebook immediately, inks the entry, and trusts the town outbox later; refusing to write until reaching an office would lose the journey itself. Formal rule: apply each user operation to the local database inside one transaction that also appends the operation to the outbox, render from the local replica with a last-synced label, and let synchronisation converge replicas afterward rather than gating the keystroke on a network round trip. Derivation: local application costs disk and render work only, so typing latency stays identical online and offline, while a network-first write adds round-trip variance and fails outright in dead zones where field work concentrates.

Atomic local commit matters because a crash between applying the edit and queueing it would strand visible work with no replay path. Trap: treating the server copy as the only truth and fetching before writing makes the application unusable exactly where offline-first promises help. The companion trap is local-only storage without a queue: the edit survives on one device yet can never converge, so local-first always means local application plus queued replication, labelled honestly until acknowledgement arrives.`,
      },
      {
        title: "A durable outbox with idempotent operations makes push retries safe across lost acknowledgements",
        body: `Mental model: numbered parcels wait in the town outbox, the head office stamps each number on arrival, and a parcel resent after a lost receipt is stamped already received instead of delivered twice. Formal rule: store pending operations in the outbox with stable op_id values, send oldest first, delete a queued entry only after the server acknowledgement naming that op_id, and record applied op_id values in a server inbox so duplicate deliveries return the previous result without reapplying effects. Derivation: a timeout after the server commits leaves the client unsure whether the operation happened, the classic unknown-outcome window; retrying with the same op_id collapses both branches into one outcome, because the first branch deduplicates and the second applies normally.

Stores such as IndexedDB provide the durability that keeps the queue across crashes and browser restarts, subject to eviction budgeting handled in the Progressive Web Apps chapter. Trap: deleting the local entry when the request is sent converts an ambiguous timeout into silent loss. The mirror trap is reissuing a fresh op_id per retry, which defeats deduplication and duplicates orders, payments, and messages with mechanical reliability.

\`\`\`widget
{"kind":"pwaoffline","preset":"sync"}
\`\`\`

**Try it.** Trace the local-first loop: write to IndexedDB → enqueue idempotent mutation → replay on reconnect → resolve conflicts cleanly.`,
      },
      {
        title: "Push-pull sync with per-stream cursors transfers only gaps, so reconnect cost follows changes missed rather than total data size",
        body: `Mental model: returning to the head office, the traveller hands over new notebook pages and receives only pages written since the last visit, not a reprint of the entire ledger. Formal rule: push queued operations in batches, then pull the server change feed for entries after cursor c, where c is the last applied server sequence for that stream; advance c only after applying each pulled entry durably, and keep cursors per stream, such as per workspace or per entity collection, because streams progress independently. Derivation with stated numbers: if missed changes total 10 operations at an estimated 1 KB each, pull volume equals 10 times 1 KB, about 10 KB, while a full collection snapshot of 10 MB would move about a thousand times more data for the same reconnect.

Cost therefore scales with absence duration multiplied by change rate, not with corpus size, which is what makes long-offline devices affordable. Trap: uploading and downloading full state on every reconnect, which melts servers when a whole fleet returns after an outage, a synchronised retry storm sometimes called a thundering herd. Per-stream cursors, batch limits, and randomised backoff keep the returning fleet smooth.`,
      },
      {
        title: "Conflict resolution belongs per entity and per field, because last-write-wins, merge, and server-wins protect different user promises",
        body: `Mental model: two editors annotating different margins of one page rarely conflict, while two editors rewriting the same sentence need a visible rule, and a bank ledger needs a stricter rule than either. Formal rule: choose a policy per entity and field: last-write-wins keeps the operation with the greatest hybrid logical clock value for low-stakes fields, field-level merge keeps concurrent changes to different fields, commutative structures such as add-only sets or counters merge by construction, server-wins protects regulated fields, and manual merge surfaces both versions for human choice. Derivation: if device A renames a job title at hybrid time 100 and device B changes its status at hybrid time 90, field merge keeps both changes because fields differ, whereas whole-entity last-write-wins keeps only the rename and silently drops the status edit.

Hybrid logical clocks order events causally despite skew better than raw device time, yet they still need a deterministic tie-break, such as op_id order, when values equal. Trap: one global policy for the whole application. Global last-write-wins destroys distinct-field work, while global merging corrupts regulated records that must never fork.

\`\`\`widget
{"kind":"distributedsim","preset":"crdt"}
\`\`\`

**Try it.** Compare CRDT convergence against Last-Write-Wins when two offline devices edit the same record.`,
      },
      {
        title: "Tombstones and version metadata must be retained until every replica passes the collection horizon, or deleted data resurrects",
        body: `Mental model: a cancelled order keeps a stub in the ledger until every branch confirms the cancellation, because a branch still holding the old slip would otherwise resell the goods. Formal rule: record deletion as a tombstone carrying the entity identifier and version, replicate the tombstone like any other operation, and garbage-collect tombstones plus superseded versions only behind the collection horizon, meaning the minimum cursor across all known replicas, so no replica can still upload the pre-deletion copy. Derivation with a stated estimate: at 5,000,000 operations per day in the foundations estimate, if deletions are 2 percent, tombstones accrue at 5,000,000 times 0.02, giving 100,000 tombstones per day; retaining them 30 days holds 100,000 times 30, giving 3,000,000 tombstones, a bounded cost paid to prevent resurrection.

Snapshot-plus-tail storage applies the same horizon to old versions. Trap: hard-deleting rows at delete time, after which a long-offline device pushes its surviving copy and the entity returns as if never deleted. The opposite trap is retaining tombstones forever, which grows storage without bound; the horizon, driven by replica cursors, is the disciplined middle path.

> **Common traps.** Syncing entire JSON records on reconnect with Last-Write-Wins — Device A edits the title while Device B edits the due date, and whichever syncs second silently wipes the other's change.

**Quick self-check.** Why does an offline mutation outbox require client-generated UUIDs and idempotent server endpoints?`,
      },
    ],
    worked: [
      {
        title: "Worked: merge two offline devices field by field, with hybrid clock values shown",
        body: `Shared job entity starts at version 1 with title Pump repair and status open. Device A, offline, renames title to Pump repair west at hybrid logical clock 100, op_id A:41. Device B, offline, changes status to closed at hybrid clock 90, op_id B:17, and also renames title to Pump repair east at hybrid clock 95, op_id B:18.

Server holds version 1. Step 1, A reconnects and pushes A:41; the server bases it on version 1, finds no intervening change to title, applies it, and advances the title field version. Step 2, B pushes B:17 for status; the title merge does not touch status, so status becomes closed while title stays Pump repair west.

Step 3, B pushes B:18 for title; the server sees title already moved past B base version, declares a same-field conflict, and applies the stated policy for titles, last-write-wins by hybrid clock. Clock 100 from A exceeds clock 95 from B, so Pump repair west wins, and B entry is preserved in history with a conflict notice rather than vanishing silently. Step 4, both devices pull entries after their cursors and converge on title Pump repair west with status closed.

Different fields merged, same field resolved by rule, and every step left an auditable operation.`,
      },
      {
        title: "Worked: replay an outbox through a lost acknowledgement without duplicating an order",
        body: `Setup: offline queue holds order operations A:1 create order, A:2 add line, and A:3 confirm address, in that order, each with its payload and base version. Step 1, connectivity returns and the flusher sends A:1; the server applies it, records A:1 in its inbox, and begins the acknowledgement, which is lost when the radio drops. Step 2, the client still holds all three entries because deletion waits for acknowledgement.

Step 3, retry sends A:1 again with the identical op_id; the inbox lookup hits, the server returns the original acknowledgement without creating a second order, and the client deletes A:1 locally. Step 4, the flusher sends A:2 and A:3 in order, each acknowledged and removed from the queue head only after its reply arrives. Step 5, an application restart mid-flush reloads the surviving queue from IndexedDB and resumes at the correct head.

Final state: one order exists server-side, the local queue is empty, and no step depended on guessing whether the lost acknowledgement meant failure. Idempotence turned an unknown outcome into routine bookkeeping.`,
      },
      {
        title: "Worked: size daily push volume, a long-offline pull, and tombstone retention from stated estimates",
        body: `Planning estimates: 100,000 workers, 50 operations per worker per day, 500 bytes per operation including metadata, deletions at 2 percent of operations, tombstone retention 30 days, and one device returning after 7 days away during which its shared collection gained 200,000 operations at an estimated 1 KB each. Step 1, operations per day equal 100,000 times 50, giving 5,000,000. Step 2, push volume per day equals 5,000,000 times 500 bytes, giving 2,500,000,000 bytes, about 2.5 GB per day, before batching compression that the deployment must measure rather than assume.

Step 3, pull for the returning device equals 200,000 times 1 KB, giving about 200,000 KB, roughly 200 MB, transferred from cursor to head in resumable batches; a full snapshot alternative would be quoted separately from collection size. Step 4, tombstones per day equal 5,000,000 times 0.02, giving 100,000 per day. Step 5, retained over 30 days equals 100,000 times 30, giving 3,000,000 tombstones before horizon-based collection.

Conclusion: cursors bound reconnect cost by absence, batching bounds request count, and the horizon bounds metadata growth with a number the storage budget can defend.`,
      },
    ],
    exam: [
      {
        question: "Practice: production incident — customers receive duplicate orders after a flaky-network weekend, and engineers report the app deletes queue entries when requests are sent. Diagnose and fix, including why fresh identifiers per retry cannot work.",
        answer: `Diagnosis: sending removes the only evidence needed to recover from unknown outcomes, and assigning a new identifier per attempt presents each retry as a genuinely new order, so server-side deduplication has nothing stable to match. Fix: keep operations in a durable outbox until an acknowledgement naming the stable op_id arrives, record applied op_id values in a server inbox with the resulting order identifier, return that identifier on duplicate delivery, flush oldest first with bounded batches, and surface stuck entries with manual retry. Attachments move as resumable chunks keyed by operation, so a failed chunk retries without resending the whole payload.

Why fresh identifiers fail: deduplication is equality matching on identity, and minting a new identity per attempt destroys equality by construction. The repair is therefore protocol-level, combining durable local retention, stable identity, and server memory, verified by a lost-acknowledgement test that asserts exactly one order after two deliveries of the same operation.`,
      },
      {
        question: "Practice: interview scenario — design offline-first shared notes with offline editing, deletions, and simultaneous edits to the same note on two devices. Lay out local storage, sync, conflicts, and deletions, and state where global last-write-wins breaks.",
        answer: `Design: store notes and outbox in IndexedDB inside single transactions per operation; sync pushes queued operations in batches with stable op_id values and pulls change-feed entries after per-workspace cursors, advancing cursors only after durable local application; authorise sharing on the server at apply time so revoked access stops queued edits from landing. Conflicts resolve per field: distinct fields such as title and body merge, same-field text uses the stated policy for the product, such as hybrid-clock last-write-wins with visible history or a commutative text structure when character-level merging is promised, and regulated metadata stays server-wins. Deletions replicate as tombstones retained until every known replica cursor passes them, preventing a week-offline device from resurrecting the note.

Global last-write-wins breaks twice: whole-note replacement discards concurrent edits to different fields, and hard deletion plus later upload resurrects removed notes. Per-field policies and horizon-bound tombstones keep promises users can reason about.`,
      },
      {
        question: "Practice: after a regional outage, 100,000 field devices reconnect at once, upload full collections, and overwhelm the sync service while queues grow for hours. Design the recovery behaviour and explain why immediate full sync per device is the failure, not the cure.",
        answer: `Recovery design: push only queued operations in small batches and pull only entries after each per-stream cursor, so returning devices transfer gaps proportional to their absence; add randomised backoff with jitter between attempts, server-driven batch limits and retry-after signalling, resumable chunked attachments, and priority for small operations over bulk media. Cache-friendly immutable assets stay out of the sync path entirely, and devices with empty queues only advance cursors. Why immediate full sync fails: synchronised demand multiplies collection size by fleet size at the same instant, a thundering herd, so servers queue authentication, authorisation, and transfer work behind one another while clients time out and retry into the same wave. Gap-based transfer with jitter spreads load over time and bounds bytes by missed changes, turning recovery into a schedulable drain measured by queue age and cursor lag rather than by hope.`,
      },
    ],
    cheat: [
      "Local-first: apply locally plus enqueue outbox atomically; render replica with last-synced label.",
      "Outbox entries delete only after acknowledgement naming the same stable op_id.",
      "Server inbox records applied op_id values; duplicate delivery returns the prior result.",
      "Push batches oldest-first; pull entries after cursor c per stream, advancing durably.",
      "Reconnect cost follows missed operations times size, not total collection size.",
      "Hybrid logical clock orders causally under skew; tie-break equal values by op_id.",
      "Merge different fields, resolve same field by stated policy, keep regulated fields server-wins.",
      "Deletions replicate as tombstones until the collection horizon passes on every replica.",
      "Attachments move as resumable chunks keyed by operation; assets stay off the sync path.",
      "Randomised backoff plus batch limits stop a returning fleet becoming a thundering herd.",
    ],
    recap: `An offline-first sync engine makes local work durable and convergence routine. Writes apply to the local replica and enter a transactional outbox in the same commit; push retries stay safe through stable operation identifiers and server inbox deduplication; pull advances per-stream cursors so reconnect transfers gaps rather than whole collections. Conflicts resolve per entity and field under predictable policies, from merging distinct fields to server authority for regulated values. Tombstones persist until every replica cursor passes the collection horizon, attachments move in resumable chunks, and backoff stops a returning fleet overwhelming the service.`,
    code: {
      title: "Outbox flush and cursor advance sketch",
      language: "javascript",
      code: `async function flushOutbox(db, send) {
  var pending = await db.readOutbox();
  for (var i = 0; i < pending.length; i++) {
    var op = pending[i];
    var ack = await send(op);
    if (ack && ack.opId === op.opId) {
      await db.deleteOutbox(op.opId);
    } else {
      break;
    }
  }
}
async function applyPulled(db, entries, cursor) {
  for (var i = 0; i < entries.length; i++) {
    await db.applyOnce(entries[i]);
  }
  await db.setCursor(cursor);
}`,
      explanation: `flushOutbox sends oldest operations first and deletes each entry only after an acknowledgement naming the same op_id, stopping at the first failure so ordering survives retries. applyPulled applies each server entry once through the deduplicating local apply, then advances the cursor durably, so a crash mid-pull resumes from the last safe sequence instead of reapplying history blindly.`,
    },
    diagram: {
      title: "Offline-first push and pull sync flow",
      caption: "Local transactions feed the outbox, batches converge replicas, and cursors bound every reconnect gap.",
      mermaid: `flowchart LR
 U[User edit] --> L[Local replica plus outbox transaction]
 L --> P[Push batch with stable op_id]
 P --> S[Server apply with inbox dedupe]
 S --> F[Change feed after cursor]
 F --> Q[Pull gap and advance cursor durably]
 Q --> L
 L -. tombstones until horizon .-> S`,
    },
  },
};

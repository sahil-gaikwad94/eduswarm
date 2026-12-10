# EduSwarm — De-Sticker Rebuild (2026-12-10): why the user saw no redesign

- On 2026-12-10 the user reported (with phone screenshots): no visible redesign; saturated purple buttons, thick ink outlines, hard offset shadows, and THREE practice dock items (Quest, Arena, Agora) still separate. Demanded: copy recent.design-level patterns properly (user: "Copy it, it's free"), distinct modern layouts per page, bold new look.

## Diagnosis (verified 2026-12-10 by chief-of-staff)

1. **Stale deployed build.** Screenshots show 7-item dock (Camp/Quest/Arena/Discover/Library/Dean/Agora) + sticker chrome. Current code (since `fc561e7` pushed): 5-item dock (`Dock.tsx:15-20`: Home/Arena/Discover/Library/Dean), single Arena nav entry, soft shadows. Causes: Render static web service build (`npm install` in apps/web subdir instead of repo-root workspace install) unreliable, and PWA SW registered with `{immediate:true}` and NO skipWaiting/clientsClaim → phones pinned to old sw.js/precache indefinitely.
2. **Redesign was token-level only.** `design/kit.css`/`components.css`/`chat.css` still carry literal `2px solid var(--ink)` borders + hard shadows + saturated fills that override the softened tokens (screenshot: purple "Refresh edition", black offset shadows on every pill). Token tweaks cannot fix literal-value CSS. Fix = teardown those files' values to the new system (1px hairlines, soft shadows, desaturated fills, no ink outlines), not another token pass.

## New direction (2026-12-10, user>ordered)

- **Kill the sticker book everywhere**: 1px warm hairlines (ink at 8-14% alpha), soft ambient shadows only, radius 14-20, fills = surface tints, accent = desaturated universe tone used sparingly (text/links/small marks), primary button = ink-solid (no purple fills), chips = tinted surface + ink text.
- **One Practice destination**: Quest + Agora + Arena fully merged into ONE page "Practice" (tabs: Quests / Challenges / Community) — single dock/sidebar/palette entry; legacy page values (`agora`, `practice`, `kit-practice`, `plan`) boot-alias into it; NO separate Quest/Agora entries anywhere (nav, dock, palette, page titles, button copy).
- **Layout-level distinctness per page** (not recolors): Landing = editorial atlas hero w/ big type + cover postcards; Home = today-board (continue hero + due rail + week skyline); Today = itinerary rows; Lesson = book-spread reading (chapter spine left rail on desktop, stacked on mobile); Practice = gate-board quiz; Discover = newspaper grid; Sources = catalogue drawers; Spaces = atlas tiles; Missions = route-map dossier; Chat = radio slips; Progress/Profile = logbook instruments; Mistakes = repair bench. Books/covers untouched.
- **Motion:** springs on state changes only (verdicts, completions, tab switches, sheet/palette), flight-path draws once on Home/Today mount, stamp-ins. No entrance choreography on repeat visits, no confetti-for-answers, reduced-motion static. No hover-only affordances on touch.
- **Deploy fix:** repo-root `npm ci` build for web, explicit autoDeploy, skipWaiting+clientsClaim SW + controllerchange reload-once, no-cache headers for index.html/sw.js, immutable for hashed assets, page-chunk cache version bump.

Sources: user screenshots + instruction 2026-12-10; recent.design patterns (fetched earlier).

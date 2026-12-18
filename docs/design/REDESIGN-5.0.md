# EduSwarm — Redesign 5.0: "Tide"

**Status:** implemented this pass. Supersedes REDESIGN-3.0/4.0 and the Sky
Library skin. Backend, API contracts, store, and every feature route are
untouched; this is a frontend IA + visual-system rebuild.

## 1. Why four skins died (read this before proposing a fifth)

Wayfinder (beige editorial) → Playdeck (pastel game world) → Sticker Arcade
(books/stickers) → Sky Library (cream/gold flight). Each pass changed paint,
not structure: same sidebar groups, same hero-card-then-card-stack page
skeleton, same buttons. The metaphor was decoration. This pass therefore
starts from information architecture and lets the concept *generate* each
page's structure. Guardrail, adopted from the discarded Murmuration draft's
failure: **every visual must encode real learner data, or it does not ship.**

## 2. The concept: you don't learn once, you learn in tides

Heraclitus: you cannot step into the same river twice — and you cannot learn
a topic once. EduSwarm's engine is already tidal, which is why this metaphor
is product truth rather than decoration:

- **Forgetting is the ebb.** Mastery drains on a curve whether you like it or not.
- **Spaced repetition is the returning tide.** FSRS-5 schedules the water's
  return; what survives each ebb, held in **rockpools**, is what you own.
- **Prerequisites are currents.** Weak foundations pull later topics sideways;
  the next-action ranker is reading the current.
- **The swarm is the crew + the current itself.** The agent crew scouts, writes,
  drills, fact-checks and publishes — they move material the way a current moves
  a vessel: constantly, mostly unseen, decisive over time.
- **Reads are what the tide brings in.** A finite edition, washed up today,
  each item carrying *why the current brought it to you* (`whyHere`, verbatim
  from the API) — flotsam with provenance, never debris.
- **A mock exam is open water.** Weather (clock, negative marking) is real;
  you cross or you don't, and the log records both.

The three universes are **seas by depth zone**: GATE CSE = the Atlantic
(open-ocean exam weather), Full-stack = the Reef (build in the shallows),
AI/ML = the Twilight Zone (deep, strange, technical). Switching universe
re-tints the whole product — the water changes colour.

### Alternatives argued and rejected (research: 15 component sites, 35+ apps, 21 edtech teardowns)

| Candidate | Verdict |
|---|---|
| Murmuration (first 5.0 draft, discarded by user) | Generic particle-field AI look; formations were cosmetic, structure unchanged. Discarded. |
| Signal / Tuning | Strongest runner-up: evidence-gate = noise filtering, vacant territory. Lost on feel: radio/lab-instrument reads clinical for a daily habit app, and the audience's emotional loop is *returning*, not *receiving*. Chosen by neither tide's author… kept documented here. |
| Orbit / orbital mechanics | Vacant as a system, but space-nebula is the most saturated AI visual alive; evidence-gating maps poorly. |
| True cartography | Best data fit (contours = difficulty), but too close to the rejected Sky Library flight/atlas skin. |
| Workshop / bench | Open territory, but GATE theory is solved, not built; a master craftsman contradicts swarm equality. |
| Ecology / garden | Saturated by Forest/Flora in the focus niche; subject-ecosystem angle is real but slower to read than tide. |
| **Tide / ocean currents** | **Chosen.** Completely vacant in edtech (zero of 21 products use it as identity), maps 1:1 onto the forgetting curve + FSRS + finite edition, and gives every page a different structural skeleton (below). |

Saturated edtech wallpaper this design deliberately avoids: linear node
paths, mascots, streak/XP economies as identity, flashcard-flip as hero,
blank-chat-as-tutor, teacher-face grids, mock-rank dashboards (teardown §).

## 3. Information architecture — four pages, one Ask

Primary navigation is now exactly four destinations plus one action,
mirroring Material 3 (3–5 destinations) and the TikTok/Popl centre-action
pattern (raised, filled, **never selected** — it is a verb, not a place):

`[Home] [Practice] (⬤ Ask) [Reads] [Profile]`

- **Home** (`dashboard`) — tide table for today: what's returning (due),
  the one primary Continue card, ranked next actions as "returning tides",
  this week's tidal range, worlds, shelf/graph syllabus.
- **Practice** (`practice`) — open water: Quests / Drills / Challenges /
  Community tabs unchanged; flashcards ("rockpool checks") and mistakes
  ("undertow repairs") gated under the hero.
- **Reads** (`discover`, renamed in UI) — what the tide brought in: finite
  agent-ranked edition with `whyHere` provenance, Following, Saved,
  Explore, plus a Source Library gate. Guests can open it (sign-in state
  in-page, per Airbnb signed-out tab rule).
- **Profile** (`profile`) — your shoreline: identity, proof strip (streak,
  XP/level, mastery), week tidal range, medals as charted landmarks,
  settings, saved reads, and a Collections gate to Progress / Spaces /
  Missions / Flashcards / Mistakes so no route is orphaned.
- **Ask** (centre) — opens the Dean chat drawer (`openChat`, Ctrl+J) from
  anywhere; the current tab stays selected behind it. Label is the verb
  "Ask" (research: verb beats agent name/noun); the Dean is named in the
  sheet header. Signed-out: profile tab reads "Log in", Ask prompts
  sign-in inside the sheet.

Secondary routes (`lesson`, `plan`, `flashcards`, `mistakes`, `progress`,
`sources`, `spaces`, `missions`, full-screen `chat`) keep working and stay
reachable from the four homes above + ⌘K palette; they are no longer
dock/sidebar peers.

## 4. Visual system — "Harbour"

No neon, no cream. Cool lagoon-mist ground, abyss ink, petrol/green/twilight
water per universe, one coral spark reserved for Ask/streak/live dots.

- **Light:** ground `#E6EFF2`, surface `#FFFFFF`, ink `#0E2634` (≈13:1).
  GATE Atlantic `#075E75` (white ≈6.9:1), Reef `#14705A` (≈5.9:1),
  Twilight `#5B3A8E` (≈7.5:1). Coral spark `#D1541E` is graphic-only;
  text uses flame-ink `#9A3B0E`.
- **Dark:** abyss `#07131D`, surface `#0E2233`, accents lifted with dark ink.
- **Card tints** (ink text on all): lagoon, foam, kelp, sea-glass, coral
  tint, shell pink, twilight lilac, pearl. Colour = which sea/state, never
  decoration behind body copy.
- **Type:** Bricolage Grotesque (display + numerals), Instrument Sans (UI +
  reading), JetBrains Mono promoted for tide-table data, timers and
  annotations — tide tables *are* mono tabular data.
- **Tokens:** Geist-style step ladder kept (`--accent` light fill ·
  `--accent-strong` · `--accent-text` AA text · `--cta` fill) so every
  legacy page upgrades in place; `--sky-*` aliases resolve into the harbour
  palette. Static SVG grain only (Grainient DIY lesson); no animated
  gradient behind text, ever.
- **Motion:** existing framer-motion kit (springs, `layoutId` dock/nav
  pills). New ambient motion is trigger-scoped and pausable; hover effects
  gated to `(hover: hover) and (pointer: fine)`; press feedback on
  `:active`; reduced-motion renders one static tide frame (3.0 rule kept).

## 5. The 3D system — one ocean, four states

`src/three/TideSurface.tsx` (lazy `three` chunk): a subdivided plane with
vertex-wave displacement, fog-softened, lit from the surface — the same
water rendered four ways, one per page, and **data-driven where it counts**:

- **Home — Swell:** gentle long waves. Wave *height* encodes this week's XP
  amplitude (tidal range from `dashboard.week`), so the sea itself is the chart.
- **Practice — Chop:** shorter, faster waves + drift particles (spray).
  Amplitude encodes session pressure (deadline proximity in mocks).
- **Reads — Current:** directional flow bands carrying drifting specks
  (flotsam); speed encodes edition freshness window.
- **Profile — Calm:** near-flat deep plane, slow breathing swell; amplitude
  encodes lifetime mastery density (completed/total).

One canvas per hero, mounted only when visible (IntersectionObserver),
paused in background tabs, DPR ≤ 1.75, `powerPreference: low-power`.
Poster fallback is layered CSS sea-light gradients — WebGL failure shows
the poster, never a hole. Landing hero reuses Swell.

Component-library research (15 sites) applied as *logic references*, none
installed (all assume Tailwind/shadcn classes): Cult Dynamic Island →
practice feedback morph states (existing feedback block, restyled);
Magic UI CSS-var keyframe contract → marquee/orbit loops; Geist ladder →
tokens; Motion `layoutId` → dock/nav/flashcard. `@base-ui/react` was
evaluated and **not** adopted this pass: our Sheet/Tabs/Drawer already pass
the same axe gates, and swapping primitives mid-redesign risks regressions
for no user-visible gain. Revisit if overlays grow.

## 6. Per-page composition

- **Home:** TideStage (swell) with greeting, universe-as-sea title, XP
  ticker, streak/due chips, Continue + Today's plan → "Returning tide"
  ranked-actions rail (`dashboard.nextActions`) → week tidal-range bars
  (tap-a-day sheet kept) → Worlds (three seas) → shelf/graph syllabus
  (books kept; covers re-tinted by sea) → Spaces shortcut.
- **Practice:** TideStage (chop) with due/mistakes/streak chips → gates to
  Rockpools (flashcards) + Undertow (mistakes) → tabs → existing runners.
  Drills hub interior swaps its clay-art hero for a still-water header
  (one canvas per screen rule).
- **Reads:** TideStage (current) "What the tide brought in" + edition
  actions → tabs → Source Library gate → existing edition/feed machinery
  (`whyHere` provenance already renders verbatim on every card).
- **Profile:** TideStage (calm) with avatar, shoreline identity line,
  proof strip, level ring → tabs (Overview week-tides/medals/photo,
  Settings, Saved) → Collections gate.

## 7. Verification

Web lint (`tsc`) + production build; API suite untouched (`npm test`).
Headless screenshots landing/Home/Practice/Reads/Profile at 1440 + 390,
light/dark, guest + signed-in demo; no horizontal overflow. axe on the
four pages + landing. Mobile hardware checks (safe-area, keyboard,
sticky hover) still require a real phone — flagged in the handoff.

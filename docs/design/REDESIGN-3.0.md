# EduSwarm — Redesign 3.0: "A living study world"

> **Historical record.** This document describes an earlier design. It is
> superseded by [REDESIGN-5.0.md](REDESIGN-5.0.md); counts, product names and
> asset references below belong to that era.


**Status:** approved direction, implementation in progress.
**Mandate (user, 2026-12-03):** "redesign the complete eduSwarm UI/UX and whole experience… modern, layered, great art & visual direction, great animations, great motions, great components, best interface, great 3d assets (use three.js), great graphics, perfect color palette (selection/theme)… take more time to explore, research, gather data, think, brainstorm and plan the build, then implement everything end-to-end one by one."

---

## 1. What we are designing

EduSwarm is not a content library with a chatbot attached. It is a **study operating system**:

- a Dean-led agent team (Dean → Researcher → Notes → Practice → Fact-Checker → Publisher) writes evidence-gated kits,
- a deterministic intelligence engine tracks mastery, schedules SM-2 reviews, ranks the next action, plans the day and grades mocks,
- three learning universes (GATE CSE · Full-stack · AI/ML), 259 authored topics, a PYQ bank, mocks, a Reading Room and a public discussion feed,
- a guest reverse-trial: everything is readable without an account.

The redesign must make that intelligence **visible, tactile and beautiful** — without becoming a circus.

### Design principles (order of precedence)

1. **One screen, one job.** Every page answers "what am I doing right now?" Secondary goals live one tap away.
2. **Read like a magazine, act like a game.** Editorial lesson typography; a game loop of streak → XP → mastery.
3. **Color is information.** One accent per universe, one spark (flame), one reward (lime). Never color alone. AA everywhere.
4. **Depth is layered, not decorated.** A vivid *stage* (gradient + 3D), *glass* cards over it, crisp *surface* cards below. Three layers, no more.
5. **Motion confirms, never performs.** Springs on things the user moves; 150–250 ms on state changes; nothing plays without a trigger. `prefers-reduced-motion` is a first-class path.
6. **3D is a hero, never a toll.** One shared WebGL renderer, lazy-loaded, DPR-capped, paused off-screen, with a CSS poster fallback.
7. **Zero orphaned states.** Every empty state teaches, every loading state has shape, every error has a next step.
8. **A11y is correctness.** Keyboard, focus rings, 44 px targets, labels, contrast, reduced motion.

---

## 2. Research inputs

| Source | What we took |
|---|---|
| **User's reference screens** (rewards app, blue gradient + 3D objects) | Vivid gradient stage with glossy 3D objects, big white numerals, glass pills, overlapping content cards, floating white dock with an active tab, dark CTA card, filter chips |
| **recent.design — Interface** (60+ items reviewed) | Liquid steppers & pill buttons, physics-based motion, hold-to-confirm, morphing controls, bending nav indicator, mood-reactive border beam, flip cards, route-map cards, 3D bar charts, interactive empty states, onboarding card flows, processing-state cards, dark-mode toggle as a moment |
| **2026 UI trend reports** | Prompt-bar AI surfaces, trust states for AI output (source, confidence, undo, graceful failure), liquid glass control layers, progressive blur, expressive shapes, view transitions, dark-first tokens, component states designed up-front |
| **Three.js practice guides (2026)** | Single hero-scale asset, one key light + environment map, render-on-demand, DPR cap, lazy init, poster first, reduced-motion gate, WebGL fallback, a11y text beside the canvas |
| **Color research (Pantone Cloud Dancer, 2026 palettes)** | Warm/soft off-whites instead of pure white, gradients as *ambient light* not decoration, saturation inversion in dark mode, neon only as micro-accents |
| **EdTech teardown** (Duolingo, Brilliant, Khan, DataCamp, Linear, Ramp) | Mascot as emotional engine, streak loss-aversion, one-question-one-action rhythm, progress baked into layout, dopamine hierarchy of three, neutral-derivative premium register |

---

## 3. Art direction

**Concept: "A living study world."** Each universe is a *world* with its own sky (gradient), its own objects (3D), and its own accent — while the brand's constants (the flame spark, lime rewards, crisp white surfaces) keep the product recognizable. Switching universe visibly changes the world.

**Voice:** vivid calm. Saturated skies, quiet surfaces, confident numerals, soft clay 3D.

### 3.1 Palette (contrast-verified)

**Constants — light** (`data-theme="light"`)

| Token | Value | Notes |
|---|---|---|
| `--bg` | `#F3F5FB` | cool cloud, never pure white |
| `--surface` / `--surface-2` / `--surface-3` | `#FFFFFF` / `#F8FAFF` / `#EDF1FA` | card, inset, pressed |
| `--ink` / `--ink-2` / `--ink-3` | `#0C1222` / `#434D68` / `#636D88` | 18.7 : 1 · 8.4 : 1 · 5.2 : 1 on surface |
| `--line` / `--line-2` | `rgba(12,18,34,.09)` / `rgba(12,18,34,.16)` | hairline workhorse |
| `--flame` / `--flame-deep` / `--flame-soft` | `#FF5B2E` / `#D93F14` / `#FFE9E0` | spark, streak, mascot. Deep = small text (4.5 : 1) |
| `--lime` / `--lime-ink` / `--lime-soft` | `#B9F440` / `#1B2A05` / `#EEFBD0` | XP, earned, correct (14.3 : 1 with lime-ink) |
| `--gold` / `--gold-soft` | `#FFC53D` / `#FFF4D6` | achievements only |
| success / warning / error / info | `#18B76B`·`#0E7A45` / `#F5A524`·`#B54708` / `#F04438`·`#B42318` / `#0EA5E9`·`#0369A1` | fill · text |

**Universe accents** — each sets `--accent`, `--accent-strong`, `--accent-soft`, `--accent-on-soft`, `--stage-1..3`, `--glow`

| Universe | World | Accent (white text) | Stage gradient |
|---|---|---|---|
| `gate-cs` | **Azure** — exam sky | `#2563FF` (4.88 : 1) | `#1746D9 → #2E6BFF → #5AA2FF` |
| `web-dev` | **Aqua** — build flow | `#087A8C` (5.03 : 1) | `#00718A → #0A9DB5 → #3CC8D8` |
| `ai-ml` | **Violet** — neural dusk | `#7A3CF0` (5.63 : 1) | `#4B22C9 → #7A3CF0 → #A970FF` |

Stage rule: text sits on the dark end of the gradient (≥ 4.5 : 1); the light end is reserved for 3D objects. Small stage text always lives in a glass chip.

**Dark — "night study"** (`data-theme="dark"`)

`--bg #060A14` · `--surface #0D1322` · `--surface-2 #131B2E` · `--surface-3 #1B2540` · `--ink #EDF1FF` · `--ink-2 #A7B2CF` · `--ink-3 #7C88A8`; accents lift and de-saturate (`#5C8DFF` / `#2FD3E0` / `#A27BFF`) with dark ink on accent fills; stage gradients deepen and gain a glow. Authored, never inverted.

**Theme selection:** Light · Dark · System, persisted, FOUC-free boot script, and a view-transition circle reveal when the browser supports it.

### 3.2 Typography

| Role | Family | Use |
|---|---|---|
| Display | **Bricolage Grotesque** (variable, optical size) | headlines, big numerals, section titles; tracking −0.03 → −0.045em |
| UI / body | **Plus Jakarta Sans** (variable) | interface, long-form reading (72ch measure, 1.7 line-height) |
| Editorial accent | **Instrument Serif** italic | one or two words per headline — the "magazine" voice |
| Code / data | **JetBrains Mono** (variable) | code, timers, keyboard hints, tabular data |

All self-hosted via Fontsource (latin subsets, woff2) — no third-party requests. Numerals use `tabular-nums` wherever they tick.

### 3.3 Shape, depth, motion

- **Radii:** 10 inner · 16 card · 24 stage · 32 sheet · pill. **Shadows:** ink-tinted, three levels, plus an accent glow for primary actions.
- **Layers:** `stage` (gradient mesh + grain + 3D) → `glass` (blur + saturate, hairline highlight) → `surface` cards.
- **Springs:** `snappy` (400/30) for controls, `bouncy` (300/18) for rewards, `gentle` (160/26) for layout. Durations 150 / 250 / 400 / 700 ms.
- **Signature motions:** liquid tab indicator (shared layout), staggered card reveals, number tickers, 3D card flip, draggable sheets, swipe-to-grade flashcards, hold-to-submit mocks, XP pop + confetti on milestones, page crossfade with a 12 px rise, pointer-reactive 3D parallax.

---

## 4. The 3D system (three.js)

**Architecture:** one persistent `WebGLRenderer` (singleton) whose canvas is re-parented into whichever `Stage` is mounted — one WebGL context for the whole app, one environment map, shaders compiled once. Render-on-demand: pauses when the stage is off-screen, the tab is hidden, or the user prefers reduced motion (static pose, re-rendered on resize).

- Neutral tone mapping (keeps brand colors true), sRGB output, MSAA, DPR ≤ 2 (≤ 1.75 on phones), adaptive quality that steps DPR down if frames run long.
- `RoomEnvironment` PMREM for reflections + one key light + a colored rim light from the universe hue.
- Pointer parallax: the whole composition tilts a few degrees toward the cursor; objects bob on independent sine phases.
- Lazy chunk: three.js never enters the main bundle; a CSS gradient poster shows until the first frame.
- Everything is **procedural** (no external models): rounded boxes, lathes, capsules, extrusions, instancing.

**Object library:** Doddly the flame (3D mascot with tracking eyes, blink, arms, feet, gradient body) · book · flashcard stack · pencil · graduation cap · trophy · lightbulb · atom · neural cluster · tensor cube grid · code brackets · browser window · cursor · sparkle star · coin.

**Scenes:** landing hero (Doddly + orbit) · universe stage ×3 (objects per world) · universe preview switcher (onboarding + landing) · loader (Doddly) · job pipeline (agent orbs, optional).

---

## 5. Information architecture

**Primary (dock + sidebar):** Home (universe syllabus) · Mission (today) · Practice · Reading · Discuss.
**Practice modes:** Sprint (PYQ) · Mocks · Cards (SRS) · Mistakes.
**You (sidebar / avatar menu):** Progress · Mistake notebook · Profile.
**Contextual:** Lesson, Search palette (⌘K), Sign-in sheet, Guest banner.

Guests can read Home, Lesson, Practice (Sprint), Reading and Discussions; any write raises the sign-in sheet.

---

## 6. Screen specs

1. **Landing** — hero: display headline with serif-italic rotating word, Doddly 3D with orbiting study objects and floating proof chips; stats ticker; topic marquee; feature bento; "how the swarm works" pipeline; three universe cards with a live 3D preview; Reading Room shelf; CTA.
2. **Onboarding** — three-step stepper: name → universe (3D preview reacts to selection) → daily budget (slider), target date, level (optional 60-second diagnostic) → launch.
3. **App shell** — desktop sidebar with universe switcher + progress; top bar with search pill, streak, XP, theme, avatar; mobile floating glass dock with a liquid indicator; route transitions; toasts; guest banner.
4. **Home** — stage with universe 3D, greeting, XP numeral, level bar, stat chips; overlapping glass "Continue" card; universe switcher cards; syllabus with search, module cards (mastery bar, done/total), topic rows; shortcut bento.
5. **Mission** — time-boxed plan timeline with a working focus timer per block; ranked next actions; daily challenge MCQ; mastery map; insights; weekly momentum.
6. **Lesson** — scroll-progress bar, verification stamp, numbered section spine, code blocks with copy, diagrams, checkable cheat sheet, "Ask the swarm" doubt box with prompt chips and brain attribution, auto-saving notes, sticky rail (section spy, AI expansion, depth picker), prev/next pager, complete → XP pop + confetti.
7. **Practice** — Sprint: filter panel, keyboard 1–4 options, instant feedback, adaptive "next best question", session streak. Mocks: timer ring, palette, flags, hold-to-submit, score ring + review. Mistakes: notebook + repair lesson.
8. **Flashcards** — 3D flip card, swipe or 1–4 to grade, interval hints, progress, session summary.
9. **Reading Room** — search, module chips, resource cards, in-app reader sheet with progress and type size.
10. **Discussions** — composer, kind tabs, search, feed with streak badges and topic anchors, replies, resolve; rail with rules and trending topics.
11. **Progress** — stat bento, weekly chart, achievements grid, solved questions with step-by-step solutions.
12. **Profile** — 3D cover, avatar customizer, level ring, stats, tabs, settings sheet.
13. **Search palette**, **Sign-in sheet**, **Loading**, **Error** — designed states.

---

## 7. Frontend architecture

```
apps/web/src
  design/      tokens.css · base.css · components.css · shell.css · stage.css   (@layer)
  three/       engine.ts · materials.ts · objects/*.ts · scenes.ts · Stage.tsx
  motion/      primitives.tsx · celebrate.ts
  components/  primitives · overlays · feedback · Brand · RichText · Mermaid · Reader · SwarmPipeline …
  app/         store.tsx (context + actions) · shell/{Sidebar,Topbar,Dock,AvatarMenu}.tsx
  pages/       landing · onboarding · home · mission · lesson · practice · flashcards · library · discussions · progress · profile  (+ co-located CSS)
  lib/         api.ts (unchanged contracts) · theme.ts · format.ts · haptics.ts
```

- API contracts stay backward compatible; the redesign is frontend-first. Server-side touches so far are small and additive: the landing page is the front door in demo mode too (a fresh demo learner sees Landing → Onboarding → App); `POST /api/learning/progress` keeps stored fields the client omits; a re-opened or re-submitted mock returns fully graded review rows and mock mistakes carry their real `topicId`; `GET /api/practice/adaptive` accepts an optional `exclude` list.
- State stays in React context (`useApp()`); pages are pure views over it.
- Iconography: **Lucide** (tree-shaken). The 2D Doddly SVG stays for avatars and small moments; the 3D Doddly stars on stages.

## 8. Build order (each phase ends with a green build + screenshots)

| Phase | Scope | Status |
|---|---|---|
| 0 | Deps, tokens, base, fonts, theme + universe system, primitives, motion kit | shipped `d88f404` |
| 1 | three.js engine, object library, scenes, Stage with fallback — verified in headless Chromium | shipped `d88f404` |
| 2 | App store, shell (sidebar, topbar, dock), loading, toasts, sign-in sheet, palette | shipped `d88f404` |
| 3 | Home → Mission → Lesson | shipped `d88f404` |
| 4 | Practice (sprint, mocks, mistakes) → Flashcards | shipped `7a7ad8d` |
| 5 | Reading Room + Reader → Discussions → Progress → Profile | shipped `76c5534` |
| 6 | Landing → Onboarding | shipped |
| 7 | Polish: 390 / 768 / 1440 passes, dark mode, a11y, perf, docs, cleanup of legacy files | shipped |

### Phase 6 notes (Landing → Onboarding)

- **Landing** (`pages/Landing.tsx`, `design/landing.css`): nav, 3D hero with a rotating promise, proof chips, live stat ticker fed by `GET /api/universes` (with fallbacks), marquee, feature bento, three-step explainer, universe cards with a live 3D preview, Reading Room shelf, finale CTA and footer. Section anchors: `#why`, `#how`, `#universes`, `#reading`.
- **Onboarding** (`pages/Onboarding.tsx`): three steps — name + Doddly look, universe, plan (daily budget, optional target date, level, optional 3-question diagnostic). Finishes through `POST /api/onboarding` and lands in the app on the chosen universe.
- **One canvas, many stages**: `three/engine.ts` became a registry. Each stage observes its own intersection ratio; `elect()` hands the single WebGL canvas to the most visible stage, so the hero and the universe preview can both be live without a second context. Accent colours resolve from the nearest `[data-universe]` ancestor, which is why universe tokens now apply to any element, not only `<html>`.
- **Routing**: `View = landing | onboarding | app`. A signed-out visitor sees Landing; "Start learning free" opens the sign-in sheet, the guest link goes straight to the app, and a signed-in learner without goals is sent through Onboarding. A returning learner skips both.
- Verified headless at 1440 / 768 / 390, light + dark, reduced-motion and animated, guest and fresh-learner sessions: no horizontal overflow, the canvas follows the visible stage, and a full onboarding run switches the learner to the chosen universe.

### Phase 7 notes (polish, a11y, perf, docs, cleanup)

- **Legacy removed.** `/?legacy` and `src/legacy/` are gone; `main.tsx` renders the app directly.
- **Accessibility.** Every screen was audited with axe-core (WCAG 2 A/AA rules) at 1440 and 390 in light and dark, plus landing and onboarding in guest and fresh-learner sessions — all clean. Fixes along the way: flame and accent text darkened to the 4.5:1 floor, locked badges no longer dim their own text, heading levels made sequential, side rails and the sidebar labelled as distinct landmarks, scrollable code blocks focusable, and buttons whose `aria-label` hid their visible text rewritten so speech input still matches what is on screen.
- **Performance.** Vendor code is split into cached chunks (the entry dropped from 625 kB to about 210 kB); three.js stays in the lazily loaded Stage chunk. The stage engine now steps its render scale down on high-density screens that cannot hold ~30 fps, and never below 1x.
- **Docs.** `README.md` describes the new front end, the local run and the quality gates; `docs/PLATFORM.md` links the design plan.
- **Small fixes.** Progress footer pluralises active days; the Doddly SVG ref no longer needs a cast.

## 9. Skin: Playdeck (replaces the first pass)

The first skin (beige "Wayfinder", atlas lines, dashed rules) was rejected: too editorial, too flat, nothing to hold in your hands. The reference boards set a different target — a light canvas, chunky pastel cards with muted dusty gradients, and glossy toy-like 3D props rendered as still images. That is the skin that shipped, and everything below follows from it.

- **Canvas and cards.** `--bg #f3f4f9`, white surfaces, ink `#1d2133`. Each card owns one colour world (`--grad-sky/sage/peach/rose/lilac/butter/mint`); no card mixes two. Gradients are low-contrast on purpose, so the prop is the loudest thing on the card.
- **Type.** Fredoka Variable for display (giant numerals, short titles), Nunito Variable for body, JetBrains Mono for code, Noto Sans Math for the maths in lessons. Hero numerals run to `clamp(3rem, 6vw, 4.5rem)`.
- **One bright CTA per screen.** `.btn-primary` uses the world's `--cta` on `--cta-ink`; everything else is secondary, soft or ghost.
- **Game mechanics as UI.** Streak and XP chips live in the top bar, the party dock sits in the sidebar, the mission's next stop rides up over the hero like the top of a deck, and every page opens on a poster-scale hero card.
- **Static art, not a live canvas.** `components/ArtStage.tsx` renders one matted WebP per screen (`view="right"` keeps half the card for copy). Every `Stage3D` call site was replaced; the three.js scenes now only run in the dev gallery.

### Art pipeline

Renders land in `apps/web/art-src/` (git-ignored) and are turned into alpha-matted props by `apps/web/scripts/art-matte.py` (Pillow + numpy):

1. flat-field the near-white studio backdrop (plane + radial clamped to the backdrop's first percentile);
2. split backdrop / shadow / prop by chroma and brightness, closing small gaps so eye whites and glasses survive, then flood-fill the backdrop from the border and take back the pale pockets it encloses;
3. inpaint a rim a few pixels past the silhouette so no white halo shows on a pastel card, blur the alpha, and paint the contact shadow as translucent black;
4. crop to the prop, feather the shadow at the crop edge, and write WebP (≤1040 px, q92).

Renders whose shadow is tinted by the prop itself (the cream scroll) cannot be matted by colour alone; they ship as `*.multiply.png`, keep their white behind them, and are blended with `mix-blend-mode: multiply`. A per-image `FLOOR_BOUNCE` table covers the one render whose floor caught so much bounce light that no colour rule could reach it.

**Still to render:** `landing`, `tidewater`, `grove`, `dusk`, `win`, `retreat`, `trail`, `party`. Until they exist, `ArtStage` substitutes the closest prop (`welcome → campfire`, `trail → quest`, `win → medal`, `retreat → rematch`, `tidewater → arena`, `grove → books`, `dusk → journey`).

### Screens

`docs/design/shots/` — Camp, Arena and the landing page at 1440×900 (light).

### Verification

- `npm run lint`, `npm test` (59) and `vite build` green.
- Headless Chromium: 1440 / 768 / 390, light and dark, reduced motion; no horizontal overflow at any width (`docW === vw` after the top-bar fix).
- axe-core: app (12 views), landing (7), onboarding (4) and mobile (8) — zero violations in light and dark.
- Fixed during this pass: success/warning pills and accent text below 4.5:1 (deepened `--success`/`--warning`, text now uses the theme-aware `--link`), avatar initials on dark hues (pastel tile + dark ink), a `⌘K` badge leaking out of the phone search button (`.kbd` lived in `@layer utilities`, which beat every component rule), the top bar overflowing the viewport by 23 px on tablets, the landing proof chips colliding with the headline, band sections starting on a different left edge than the tinted ones, the finale mascot standing in for a render, the onboarding prop covering its own chip, and the native range track rendering a dark remainder.

## 10. Risks

| Risk | Mitigation |
|---|---|
| WebGL perf on low-end phones | Lazy chunk, DPR cap, adaptive quality, pause off-screen, CSS poster fallback |
| Glass + 3D + motion cost | Glass only on stage-overlap and chrome; one blur layer per surface; no animated blur |
| Three universes × two themes | Tokens are data-driven; QA matrix scripted with headless screenshots |
| Scope | API untouched; pages are rebuilt one at a time behind a green build |
| "Circus" | Dopamine hierarchy of three: streak, XP, mastery |

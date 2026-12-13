# EduSwarm 5.0 — **Noösphere**

*The sphere of thought. A study world where every idea is a place with mass, orbit and gravity.*

---

## 0. Why this exists

The product is already a study operating system (agents write evidence-gated lessons,
FSRS schedules recall, mocks grade server-side). The interface kept wearing costumes:
"Playdeck", "Sticker Arcade", "Sky Library". Each was a skin over the same dashboard
grammar — a header picture, a stack of cards, a list of rows.

5.0 is not a reskin. It is a different **model of the learner's world**:

> Knowledge is not a shelf of documents. It is a **sky of ideas** with mass you can feel.
> You do not "open a lesson" — you **bring an idea into orbit**.

Everything in the new interface derives from that one sentence.

---

## 1. The concept — Noösphere

The **noösphere** (Teilhard de Chardin / Vernadsky) is the sphere of human thought that
wraps the planet: ideas have their own layer of reality. In EduSwarm that layer is *yours*.

Three physics laws drive every screen:

| Law | Meaning in the product | Where you feel it |
| --- | --- | --- |
| **Mass** | An idea gets heavier as you touch it. 0% mastery = weightless dust, 100% = a dense orb. | node sizes, rings, the sky map |
| **Orbit** | Ideas you have met stay in orbit and decay outward (FSRS). Reviews pull them back in. | due counts, the orbit dial, "decaying" states |
| **Gravity** | A strong idea pulls its prerequisites and neighbours with it. Mastery is a field, not a checklist. | constellation paths, "next idea" predictions |

**Voice.** Quiet, confident, a little cosmic. Never gamified ("XP", "streak" stay, but as
*instruments*, not confetti). Copy is short and editorial: "Nothing is due. The sky is yours
tonight." "3 ideas are drifting out of orbit."

**The one object.** A single **orb** — a glass sphere of your own mind — appears on every
page in a different role. Home: the whole sky. Practice: the trial sphere you spin to start
a sprint. Reads: the lens that catches new signal. You: the aura around your portrait.
Agent: the swarm, alive with ripples while it thinks. One object, four jobs → the app reads
as one world, not four sections.

---

## 2. Design language — "Inkwash & Cobalt"

No neon. No cream. No beige paper. No sticker outlines. No thick black borders.

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--canvas` | `#F2F5F8` | `#080A0F` | the void behind everything |
| `--ground` | `#FFFFFF` | `#11141B` | cards, sheets |
| `--ground-2` | `#E9EEF3` | `#171B24` | recessed wells, inputs |
| `--ink` | `#0B0E13` | `#F3F5F8` | type |
| `--ink-2` | `#3B4552` | `#C3CBD6` | secondary |
| `--ink-3` | `#66717F` | `#8A94A3` | captions (AA on both) |
| `--line` | `rgba(11,14,19,.075)` | `rgba(243,245,248,.09)` | hairlines |
| `--cobalt` | `#2C41E0` | `#5B6CFF` | primary / "your mind" |
| `--violet` | `#6A4BE6` | `#9A82FF` | the swarm's voice |
| `--signal` | `#CF3B24` | `#FF7A5E` | decay, mistakes, honest alarm |
| `--moss` | `#2F7A5B` | `#66C49B` | mastery, success |
| `--citron` | `#C8D84A` | `#D9E86B` | *accent ink only* — the "new idea" glint |

Universes re-tint the primary: **GATE CSE → cobalt**, **Full-stack → verdigris `#1E8273`**,
**AI/ML → aubergine `#7A3BA6`**. Everything else is shared.

**Surfaces.** Ink-wash gradients: layered radial/conic blends at low chroma
(cobalt → violet → slate) with a fine grain and optional 4×4 **dither** texture
(grainient.supply's core idea, rebuilt in pure CSS). Hairline separators, radii 14/20/28,
two-stage soft tinted shadows (`0 1px 2px`, `0 24px 60px -24px`). Glass only where it earns
it: the floating dock, the agent composer, the header orb.

**Type.**
- **Fraunces Variable** (`opsz`, `SOFT`, `WONK`) — headlines, numerals, pull quotes. A soft,
  expensive editorial serif; at 64–96px it is unmistakably not a template.
- **Geist** — UI, body, buttons. Tight, neutral, modern.
- **JetBrains Mono** — data, labels, coordinates, the agent's trace.

**Motion.** Springs (`stiffness 320–420, damping 30–34`), interruptible, transform/opacity
only. Shared-element orb transitions between pages. Scroll-linked parallax on hero layers.
Word-by-word blur-fade on titles (desktop only). Nothing loops except the orb's 24s drift
and the agent's thinking ripples; everything honours `prefers-reduced-motion`.

---

## 3. Research → build map (125 references studied)

Fetched and read: **ui.watermelon.sh** (component/blocks index, micro-interaction set),
**cult-ui.com** (component catalogue + Dynamic Island anatomy/API, folded cards, shadow
cards, fluted glass, direction-aware tabs, kanban, security checkpoint, collab toolbar),
**magicui.design** (full component index + docs: dock, bento, orbiting circles, icon cloud,
dotted map, blur-fade, text animate, number ticker, shine/border beam, particles, meteors,
progressive blur, light rays, dither, noise texture, animated list, marquee, terminal,
avatar circles), **grainient.supply** (noisy/smooth/animated/dither gradient taxonomy and
grain application), **recent.design** (feed + interface/motion: dashboard banners, bending
nav indicator, morphing tooltips, coin flip, worm/path motion, variable-font motion, moody
status badges, route map, fabric map, security checks, immersive seat view, micro-AI cards,
outcome profile plates, folders, film-peel save, kinetic/helix type, icon animations).
Additional product patterns from the wider 2024–26 startup field: Linear (command menu,
keyboard-first, hairline density), Vercel Geist (type system, monochrome + one accent),
Arc (soft gradient windows), Raycast (floating capsule input), Perplexity (answer surfaces),
Notion AI (inline agent trace), Duolingo/Finch (progress identity, but de-gamified),
Strava/Apple Fitness (rings & instruments), Are.na/Cosmos/Read.cv (editorial feed, archives),
Spotify/Apple Music (coverflow & now-playing morph), Family/Tabbo (wallet-like stacked cards),
Pitch/Framer (scroll-linked storytelling), Things/Amie (calm task surfaces),
Dynamic Island + Live Activities (ambient state), Genie/Widgetsmith (orb identity),
Nike/Offcourt (kinetic display type), Oura/Whoop (recovery analogies → "orbit decay").

Each of the 125 informed one of the concrete decisions below rather than being decoration:

| Reference pattern | Where it lands |
| --- | --- |
| Cult UI **Dynamic Island** (morphing size presets) | the **Today capsule** on Orbit — idle → expanded plan in place |
| Magic UI **Dock** magnification | the five-item floating dock, centre agent orb |
| Magic UI **Orbiting circles / icon cloud** | the header orb's idea dots and the subject orbit rings |
| Magic UI **Blur-fade / text animate** | page headers (word stagger + blur), card entrances |
| Magic UI **Number ticker** | XP, accuracy, mastery, due counts |
| Magic UI **Progressive blur / dotted map** | sky constellation backdrop, feed masthead fade |
| Magic UI **Animated list** | the agent's thought trace; adaptive queue rows |
| Magic UI **Marquee** | the "signal" strip in Reads (publishers seen this week) |
| Grainient **dither + grain** | every hero surface, the orb, empty states |
| Recent **Bending nav indicator** | dock active pill with a bending morph |
| Recent **Morphing tooltips** | icon buttons grow a label capsule |
| Recent **Coin flip / prismatic forms** | flashcard flip + "new idea" reveal |
| Recent **Worm / route motion** | the chapter path on the subject sheet |
| Recent **Moody status badges** | mastery bands as dot + word, tone by hue only |
| Recent **Outcome profile plates** | the You page identity plate (stacked glass plates) |
| Recent **Micro AI cards** | in-line agent suggestion cards (expand in place) |
| Recent **Dashboard banners** | "orbit decay" banner on Orbit, honest and calm |
| Recent **Film-peel save** | save buttons lift a corner before committing |
| Recent **Variable font motion** | Fraunces `opsz/SOFT` responding to scroll on Chapter titles |
| Watermelon **morphing buttons / knob sliders** | send button morph; effort selector in Practice |
| Watermelon **AI agent chip** | the dock's agent state chip ("thinking…") |
| Cult UI **Fluted / fluted glass** | the agent composer and the dock surface |
| Cult UI **Direction-aware tabs** | Practice stations, Reads lanes |
| Linear/Raycast **command palette** | ⌘K palette, hairline rows, keyboard-first |
| Apple Fitness **rings** | mastery rings, orbit dial |
| Spotify **coverflow** | the subject carousel on Orbit |
| Cosmos/Are.na **editorial feed** | Reads lead story + lane grid |
| Read.cv **quiet profile** | You page structure |

---

## 4. Structure — five destinations

The dock holds four worlds and one mind:

```
        Orbit            Practice         ⬤ Swarm         Reads            You
   (your sky today)   (the laboratory)  (the agent)   (signal & briefs)  (the archive)
```

The centre button is not a tab: it is a **live orb** that lifts out of the dock, shows a
ripple when the swarm is working, and opens the agent as a full page (with a mini dock that
keeps the four worlds one tap away). Agents are not a "chatbot destination" bolted on —
they are the **fifth element of the shell**.

### 4.1 Orbit (`dashboard`)
1. **Sky header** — greeting, universe chip, live orb with orbit rings + idea dots; ink-wash
   dither wash; parallax.
2. **Today capsule** — dynamic island: idle (`3 due · 12 min`) → expands into the day's plan
   with three real actions.
3. **Focus card** — the one chapter to continue, with an orbit dial (mastery), est. minutes,
   and one primary action ("Enter orbit").
4. **Courses** — horizontal 3D coverflow of subjects: numeral, mastery ring, chapter count,
   tilted plate, snap scroll. Tap → subject sheet with the chapter path (vertical worm line,
   mastery dots, "open" rows).
5. **Your sky** — a constellation map (SVG): nodes by prerequisite depth, radius by mastery,
   decay ring for due ideas, pan/drag, tap to open. Replaces both the old graph and the list.
6. **Instruments** — streak, XP/level, 7-day pulse, accuracy (hairline instrument strip).
7. **Ask the swarm** — a fake-input capsule that opens the agent pre-seeded with context.
Desktop: 12-col asymmetric split; the right rail is sticky (orb + due + instruments), the
left is the day.

### 4.2 Practice (`practice`) — the laboratory
Header with a **live reading** (accuracy of the last 10) and station tabs
*Train · Cards · Exam*.
- **Launch pads** — a 3-up carousel of the modes that actually exist server-side: Sprint
  (adaptive bank), Flashcards (FSRS), Mock exam (timed, −⅓). Each is a different shape:
  a tall plate, a stacked deck, a sealed paper.
- **Adaptive queue** — `/api/practice/adaptive` rows: topic, reason, difficulty pips, start.
- **Pulse** — 28-day attempt grid, tappable.
- **Runner** (own surface, not a modal): keyboard-first A–D, combo counter, verdict panel
  with explanation, next; posts `quiz/grade` + `practice/attempts`.
- **Cards**: full-bleed 3D flip deck, drag/swipe, four FSRS grades, due queue count.
- **Exam**: pick subject + count + minutes → real paper via `mock-exams`, timer, question
  palette, submit, autopsy numbers (server-graded).

### 4.3 Reads (`discover`)
An editorial reading room, not an infinite feed.
- **Masthead** — "Reads", edition date, "built by the swarm" + signal orb mini, lane chips
  (For you · Explore · Following · Saved · Briefs), and a marquee of publishers seen.
- **Lead story** — the top-ranked card as a magazine hero (kicker, serif headline,
  publisher, why-here, save, read-in-app).
- **Swarm briefs** — the agent writes a 5-minute brief for the chapter you're in, streamed
  into a reading sheet and kept in your archive (`chat` SSE, real model). Empty state shows
  three seed prompts.
- **Lanes** — cards grouped by the API's own lanes, each with a distinct card anatomy
  (article / video / paper / repo / release). Save, hide, mute publisher, open in the
  existing in-app reader.
- **Saved** — a quiet archive grid.

### 4.4 You (`profile`)
- **Identity plate** — stacked glass plates: portrait (upload or monogram) inside an aura
  orb, name, handle, universe, level ring, "since" date; parallax tilt.
- **Instruments** — XP, streak, mastery average, chapters lit, accuracy; the last 7 days as a
  pulse row.
- **Constellation of badges** — every achievement as an orbit dot: unlocked = dense cobalt,
  locked = hairline outline with a progress tick.
- **The archive** — saved reads, mastered subjects, recent chapters.
- **Settings** — name/handle/bio/skill/rhythm/target date/private/photo, theme, universe,
  sign out. Grouped hairline rows, one save action.

### 4.5 Swarm (`chat`)
- **Head** — orb with ripple (listening/thinking), mode pills (Coach · Solve · Quiz),
  new-thread control, history drawer.
- **Thread** — user messages as glass capsules; the swarm's answer as editorial prose with a
  collapsible **thought trace** (steps check off as tools run) and real widgets
  (sources, flashcards, plan proposals) reusing the existing widget renderers.
- **Composer** — floating capsule: attach, select chapter, dictate, send morph; stops
  mid-stream; retry/regenerate.
- **Empty state** — "What are we pulling into orbit tonight?" with three contextual prompts
  from the current chapter.

### 4.6 Chapter (`lesson`)
- Hairline reading header (back · subject · progress rule).
- Title block: subject kicker, Fraunces display title, abstract, meta (minutes, parts,
  mastery), orb dial, "Ask the swarm about this".
- Contents drawer (numbered, scroll-spy) as a bottom sheet on mobile, sticky rail on desktop.
- Prose composed from the existing authored blocks (`StudyText` + `RichText` + `FlowDiagram`
  + `CodeBlock`), with an editorial measure and margin notes for key terms.
- End: "Light this idea" (complete, XP), practice CTA, next chapter plate.
- Selection → "ask the swarm" floater.

### 4.7 Landing + Onboarding
Landing: the concept itself — "Every idea becomes a place." Orb hero with orbit labels,
three universe cards, product proof sections, sign in / guest.
Onboarding: three quiet steps (identity + portrait → universe → rhythm), one idea per screen.

---

## 5. What was removed

Sticker outlines, hard offset shadows, cream paper, mascot leftovers, the desktop sidebar's
five nav groups, the "Ask the Dean" FAB (the dock orb replaces it), duplicated Home/Today/
Progress stats, Agora/Arena/Quest as separate destinations, art-backdrop headers (a picture
per page is not a system), the bookshelf metaphor and all 48 book liveries, Sky Library
motifs (stamps, boarding passes, flight paths).

## 6. Ledger (as shipped)

```
apps/web/src/
  design/tokens.css        · palette, type, motion, elevation, universes (only hex file)
  design/fonts.css         · Fraunces Variable, Geist Variable, JetBrains Mono, Noto Sans Math
  design/base.css          · reset, document, focus, scrollbars, ink-wash + grain, utilities
  design/ui.css            · buttons, cards, chips, fields, seg/tabs, sheets, menus, toasts,
                             skeletons, radio groups, in-page reader frame
  design/noosphere.css     · orb, orbit rig, pulse, constellation, coverflow plates, capsule
  design/shell.css         · frame, rail, topbar, dock, palette, boot + error screens
  design/orbit.css         · Orbit (sky head, swarm-ask, Today capsule, focus/decay, plates)
  design/practice.css      · Practice (lab head, stations, sprint runner, cards, exam)
  design/reads.css         · Reads (masthead, lead story, lanes, swarm briefs, saved)
  design/you.css           · You (identity plate, instruments, badges, mastery, settings)
  design/agent.css         · Agent page, thought trace, composer, threads, drawer
  design/chapter.css       · Chapter (spine, rail, reading column, desk, pager)
  design/landing.css       · Landing (hero orb, three laws, worlds, shipped, finale)
  design/onboarding.css    · Onboarding (stage + panel)
  design/flashcards.css    · Recall hall (flip card, grades)
  design/legacy.css        · bridge skin for components/primitives.tsx (hold button,
                             banners, options, review lists, stages) — tokenised, no new nouns
  design/workspace.css     · long-form prose, code, diagrams, Reader, discovery cards
  design/dean.css          · the swarm conversation surface used in Chapter's Studio

  components/ui.tsx        · the kit: Button, Chip, Status, Field/Input/Textarea/Select,
                             Segmented, TabsLine, Sheet, ReaderFrame, Toast, Skeleton,
                             EmptyState, Notice, RadioGroup, Switch, IconButton
  components/noosphere.tsx · Orb, OrbitRig, Pulse, RingLabel, Constellation, Dither, ArtPlate
  components/Portrait.tsx  · avatar + photo picker
  components/Brand.tsx     · wordmark
  components/SwarmAsk.tsx  · the ask capsule
  components/SwarmDrawer.tsx · dock-anchored swarm sheet (hosts pages/Agent)
  app/shell/{Shell,Mark,SearchPalette,Screens,SignInSheet}.tsx
  pages/{Pages,Orbit,Practice,Reads,You,Agent,Chapter,Flashcards,Landing,Onboarding}.tsx

apps/web/public/art3d/  · six studio renders of the system's objects (110 KB total,
                          WebP @1100px): orb, prism, gyroscope, lens, aura, ripple
```

Deleted with the 4.x skins: `kit.css`, `components.css`, `pages.css`, `sky.css`, `chat.css`,
`spaces.css`, `landing.css` (4.x), `gallery.css`, `ArtStage`, `SubjectShelf`, the old pages
(`Home`, `Agora`, `Discover`, `Profile`, `Lesson`, `Chat`, `Progress`, `Sources`, `Spaces`,
`Missions`, `Mission`, `Book`, `Mistakes`, `KitGallery`), the old shell parts (`Sidebar`,
`Dock`, `Topbar`, `ThemeToggle`, `AvatarMenu`, `SpaceSwitcher`, `SwarmChatDrawer`) and the
orphaned 4.x components (`ArtStage`, `SubjectShelf`, `KnowledgeGraph`, `UserAvatar`,
`components/sources/*`, `components/discover/{FeedCard,PreferencesPanel}`).

### 6.1 Rendered objects

The orb is drawn in CSS everywhere it must be live (dots are real due-dates). Where a page
has room for a hero, a photoreal render of the same family of objects sits behind the copy:
Landing gets the satellite **orb**, Orbit's sky map gets the **gyroscope** (a body held in
three rings), Practice's lab head gets the **prism** (pressure splitting into stations),
Reads' masthead gets the **lens** stack, You's identity plate gets the **aura** torus, and
Chapter's spine plate gets the **ripple** disc.

`ArtPlate` is the only entry point. The renders are shot on `#f2f5f8`, so in daylight they
blend with `multiply` (edge rectangles disappear against `--canvas`) and at night the image
is inverted, hue-rotated and screened at 0.6 brightness; the edge is always feathered with a
radial mask. Every host card sets `isolation: isolate` so the blend stops at the card, and
the copy in each host is lifted to `z-index: 1`. All plates are `aria-hidden` and
`pointer-events: none`; below 780–900 px they are dropped entirely.

Reused untouched: `RichText` (+ MathTex/CodeBlock/Mermaid), `StudyText`, `FlowDiagram`,
`Reader` (now hosted by `ReaderFrame`), `ChatWidgets`, `ChatAttachments`, `FeynmanPanel`,
`StudioDrawer` (hosts `SwarmChat`), `TutorialPicker`, `KnowledgeGraph`, `app/store.tsx`,
`app/types.ts` and every API contract. `app/App.tsx` owns boot → landing / onboarding /
shell, plus the dev `/?kit` style guide.

## 7. Verification

**Static**

- `npx tsc --noEmit` → 0 errors (whole app, strict).
- `npx vite build` → `✓ built in ~34 s`, PWA precache regenerated, `art3d/*.webp` emitted
  to `dist/art3d/`.
- `grep` sweep: no reference to a deleted module, no `:global(` left in any sheet, no
  duplicate `@layer` order. Hex survives only in `tokens.css`, as *structural* black/white
  in masks, shadows and gradients (never as a palette colour), and inside the six renders;
  every applied colour including on-solid text now goes through a token
  (`--on-accent`, `--moss`, `--violet`, …).

**Runtime (DOM level)**

No headless browser can be installed in this environment, so each route was rendered for
real in JSDOM against the live demo API (a throwaway esbuild bundle of `<App />` with the
browser globals stubbed and `fetch` proxied to `:4000`), then the emitted markup was
checked for the page's own root class and for the absence of the error boundary:

| route | root | emitted HTML |
| --- | --- | --- |
| `/` landing | `.front-*` | 49 KB |
| dashboard | `.orbit` | 49 KB |
| practice | `.lab` | 12 KB |
| discover | `.reads` | 29 KB |
| profile | `.you` | 85 KB |
| chat | `.agent` | 6 KB |
| flashcards | `.recall` | 12 KB |
| lesson | `.chapter` | 119 KB |

Numbers above are `<main>` payload after the shell (rail, topbar, dock) was stripped; the
full document is ~160–270 KB once the frame and the swarm drawer are included. The run is
now a committed harness (`apps/web/smoke-entry.tsx`) rather than a scratch file.

All eight render their 5.0 surfaces with no error boundary and no fetch failures. The dock
(`.dock-inner`, `.dock-label`) is present on every signed-in route — note it is a sibling of
`<main>`, so grepping `<main>` for it gives a false negative. Two console messages remain
and are both JSDOM artefacts, not app code: `Window's scrollTo()` is unimplemented, and the
chat page's `activeElement.attachEvent` call comes from a transitive DOM shim.

**Not verified:** pixel-level appearance in a real browser (no screenshot tool available);
the art plates' blend and the page geometry were reasoned from the compositing rules and
spot-checked as standalone composites, not in-page.

## 7b. Fixes from the review (the honest list)

Three things were shipped broken or thin. Each is now a real surface:

**The profile was not customisable.** The API has always stored an avatar spec
(`base · color · accessory · photo`) and nothing ever drew it. `Portrait` now renders
it natively — eight marks, six fields, five accessories, all drawn in CSS, no images —
and `AvatarStudio` is a live-preview picker inside a new **Your identity** sheet. The
same sheet owns display name, handle (with the public address shown as you type), bio
with a counter, and a *Private profile* switch. The avatar in the identity plate is now
a button: clicking your own face customises it. "Share profile" copies or shares the
public URL.

**There was no public profile.** `GET /api/u/:handle` (new, session-free) returns only
what a learner chose to show: name, handle, bio, drawn avatar, universe, level, XP,
streak, accuracy, module bars, lit chapters and achievements. `private` profiles answer
403 with a reason, never a leak. `#/u/<handle>` is a full page outside the shell —
`pages/PublicProfile.tsx` — with the identity hero, five instruments, module bars, a
lit-chapter list that deep-links into the lesson, the badge grid, and Share (Web Share
API, clipboard fallback). Unknown handles get their own empty state.

**The sky map was fake.** It drew columns by prerequisite depth in SVG — a chart, not a
map. It is now **`react-force-graph-2d` (MIT, v1.29.3)**: real d3-force physics, canvas
rendering, hand-painted nodes whose radius carries mastery, moss for lit, citron for due,
hover-to-focus with labels, drag and zoom, `zoomToFit` on mount, and a List toggle that
carries the same data for keyboard and screen readers. If a browser refuses a 2D canvas
context the component falls back to that list rather than throwing (the smoke harness
caught exactly this: `Cannot read properties of null (reading 'scale')`).

**Blogs opened empty.** Not a UI bug: `postSse` hit a provider error with no model
configured, and the brief composer only saved when the stream produced text. Two fixes.
Server: `chat.ts` now builds a **local answer from the authored lesson** before it ever
reaches for a model — definition, the idea that unlocks the chapter, three traps from
the lesson's own cheat sheet, the recap and a self-check question, tagged
`authored-curriculum`. A brief can no longer come back empty because a provider is down.
Client: a failed stream or an empty body now says so instead of leaving a blank sheet.

Component sources, as asked: `react-force-graph-2d` (MIT) for the map. The rest of the
kit is hand-built on the design tokens — no other runtime UI dependency was added.

## 8. Play — the layer that makes it fun

A serious product still needs a pulse. Five additions, each built on the same physics
rather than bolted on as decoration:

**Instrument (sound).** `lib/sound.ts` synthesises every cue with oscillators — nothing is
sampled, so there are no files to load and no licence to carry. One palette, a low bell:
`tap`, `pick`, `correct`, `wrong`, `streak`, `level`, `complete`, `swarm`, `modal`. Correct
answers climb a pentatonic ladder with the streak, so a run sounds like a phrase and never
like a wrong note. The graph is created lazily on the first gesture (browsers warn about a
context that boots without one) and the whole layer is a no-op until the learner opts in.
Off by default? No — **on**, with a switch in You and a ⌘K command, because a study app that
sounds good when you get it right is worth the two lines of permission. `prefers-reduced-
motion` silences haptics but not the instrument: a sound is not motion.

**Mass burst.** `motion/burst.ts` throws seven grams of the idea off the control you touched
and pulls them back into the page. It mutates the DOM and dies in 1.1 s, so it costs no
re-render. It fires on a correct sprint answer (moss), a miss (signal), a Good/Easy card
(moss/citron), a chapter lit (citron) and the egg.

**The orb has moods.** `charged` is new: after a hit the glass takes on a citron core, turns
faster and throws one ring of light, then settles on its own — the runner's 30 px orb in the
progress bar does exactly this, so the header tells you how it went before the verdict text
does.

**Blitz.** The sprint runner has a 20-second heat (`runner-blitz`, persisted per question).
It counts down in the header with a mono timer that thumps under 5 s, and a timeout is filed
as a real miss — same attempt, same repair queue — with the explanation "the clock graded
this one". A streak of five fires `celebrate('streak')` on top of the ladder.

**Moon and tide.** `components/SkyMoon.tsx` puts tonight's *actual* lunar phase on the Orbit
plate, computed from the synodic month and a known new moon, so the same date shows the same
moon to everyone. Under it, the tide is the learner's own: chapters lit today, high at night.
It refreshes once a minute and needs no network.

**Zen.** A comfort mode, not a theme. `/zen` collapses the rail to icons, fades the captions,
topbar actions and dock labels, and leaves only the page — with a ⌘K command and a switch in
You. Nothing on the page changes.

**The sky leans.** Orbit's plate tracks the pointer through two CSS variables (14 px of
parallax) and carries a slow band of weather light. Both are `useReducedMotion`-aware.

**Egg.** Type `moon` anywhere outside an input and every orb on screen takes on mass for a
couple of seconds. It gives nothing and takes nothing.

### Level-up

`complete()` in the store compares the level before and after the dashboard refresh; when it
climbs, the shell drops a `levelup` banner from the top with a charged 38 px orb and a citron
sweep, `sfx('level')` plays a four-note chord and confetti fires. This is the only place the
product raises its voice, and it can only happen once per level.

### Verification of this layer

`tsc --noEmit` clean · `vite build` ✓ 34 s · all eight routes re-rendered through the
harness with `ERRBOUND false` and exactly one console line each (`Window's scrollTo()`, the
known JSDOM gap). The moon's live output on the smoke run: `--phase: 0.067`, "Waxing
crescent", tide bar at 6 % — correct for the date, which is the point: it is a fact, not an
ornament.

**Known gaps.** The Blitz timeout path and the level-up banner need a click to reach, so they
were reasoned from the state machine and compiled, not exercised; the audio graph cannot be
heard in a headless run at all.

---

## 8. §7c — the cascade pass (the formatting complaint, actually solved)

Everything in §6–§7 was tuned against a stylesheet that was not in control.

`design/legacy.css` was authored in `@layer ui` and imported **after** `ui.css`
in `main.tsx`. Within a layer the later file wins, so the legacy bridge — the
skin kept only for the few primitives the kit has not replaced yet — was
overriding the kit on **24 class names**:

| class | legacy (was winning) | kit (intended) |
| --- | --- | --- |
| `.btn` | 48px | 40px |
| `.btn-sm` / `.btn-lg` | 38 / 60px | 36 / 52px |
| `.icon-btn` | 42px + 1px border | 38px + hairline shadow |
| `.input`, `.field`, `.select` | legacy metrics | §3 field metrics |
| `.card`, `.chip`, `.sheet`, `.menu`, `.switch`, `.toast` | legacy skin | §4 surfaces |

That single ordering mistake is the mechanical explanation for "sizes that are
wrong, small or big" on every page at once, and no amount of re-tuning tokens
could have fixed it.

**The rule now:** `@layer reset, base, ui-legacy, ui, shell, page, motion;`
declared once in `tokens.css`. Legacy can still style anything nothing else
claims; it cannot win a fight it should not be in. Verified by grepping the
built bundle for the emitted `@layer` statement.

### 8.1 The rest of the cascade audit

- `.btn-secondary` existed **only** in legacy — promoted into the kit so the
  variant survives demotion.
- `.backdrop` had `position: fixed; inset: 0` but no `display`, so the sheet it
  carries was never centred. Now `display: grid; place-items: end center`.
- `.icon-btn` lost its surface and focus ring when legacy stopped applying;
  both are back, and the duplicated `:hover` was collapsed.

### 8.2 Weight, not just size

A 1600px / 0.82-quality cover became a **118 KB data URL** in every
`/api/session` and `/api/me` payload — and three times over inside the studio,
where cover, stage and preview all render it. Covers now encode at 1200px / 0.72.
Identical on screen; roughly a quarter of the bytes.

### 8.3 How this pass is verified

There is no working headless browser in this environment (recorded under
Errors & Dead Ends), so verification is: `tsc --noEmit` on both workspaces,
`vite build` with zero CSS warnings, JSDOM smoke renders of landing /
dashboard / profile / public profile / studio / onboarding, and `audit.mjs`
over the emitted HTML (expect `PROBLEMS 0`). `audit.mjs` no longer
false-positives on `NaN` inside base64 image data.

---

## 9. §7d — the first-party journal (Reads)

The Reading Room aggregated the open web. In any environment without egress —
a sandbox, a locked-down corporate network, an offline workshop — that means
**every reader click dead-ends** and the feed sits at `building` forever.

Treating that as an error state to style was the wrong instinct. An aggregator
being unreachable is not an edge case; it is a normal Tuesday. So the app now
ships reading material instead of only fetching it.

**`apps/api/src/journal.ts`** holds five complete essays written for this
curriculum: memory and the forgetting curve, cache coherence and false sharing,
asymptotic complexity versus real constants, undecidability, and B+ trees with
low selectivity. Each is ~900–1,100 words with real headings, tables, code and
worked reasoning — not placeholder prose.

| route | behaviour |
| --- | --- |
| `GET /api/journal` | public; entries as feed-shaped cards; outside the discovery pipeline |
| `GET /api/reader?url=…journal.noosphere.dev/<slug>` | intercepted before any network call; served from memory |

The interception happens **before** `readArticle`, so the journal does not
depend on the SSRF allowlist, the fetch guard, the cache, or the extractor. It
cannot 404 and it cannot be slow.

### 9.1 Shelf order is an honesty decision

The Journal is now the **default tab** in Reads, ahead of the Edition. The
Edition is an aggregation and can legitimately be empty; a learner should not
land on an empty shelf because a third party is down. The journal is always
there.

Visually the shelf is typed as a publication — ruled standfirst, dek, byline,
one lead story with editorial weight, then "Also this month" — rather than
another card grid, because that is what a publication looks like.

### 9.2 The landing shelf was lying

`SHELF` on the landing page advertised *Lil' Log*, *Josh W Comeau* and *OSTEP*.
All real, all good, and the app could not open one of them. Three fake book
spines were shipped on the front door. The shelf now shows three journal pieces
the reader genuinely opens, with their real read times.

---

## 10. §7e — profile: removing furniture

The complaint was "make it better, don't get irrelevant stuff". The screenshot
showed a 132px purple orb rendering **in the same grid cell as the avatar**, so
a sphere appeared to leak out from behind an initial letter.

| was | now |
| --- | --- |
| Orb + initials stacked in one cell | `Portrait` component; the halo is a ring *on* the avatar |
| 19 grey badges at 0% | earned badges as cards; one sentence when none; the 19 dark ones behind `<details>`, leading with the closest at 20% |
| empty pulse tile wedged into a 4-up counter grid | its own week strip: total XP + "0 of 7 days active" |
| mastery ring duplicating the level bar | removed |
| "Customise / Share profile / Sign out" all equal weight | Customise is primary; Share is soft; Sign out is ghost |

The rule this codifies: **a panel must earn its place by containing something
true right now.** An empty 0% badge grid is not a display of progress, it is a
display of the absence of progress, and it should not occupy the largest block
on the page.

---

## 11. §7f — the cinematic layer

"Code better cinematic intros, animations, videos & visuals — don't rely on
image generation."

**`apps/web/src/components/NoosphereField.tsx`** is a real n-body simulation on
a canvas, not a video, Lottie file or generated image:

- inverse-square attraction between bodies, softened (`d² + 900`) so nothing
  diverges, with drag
- a stable hash seeds positions on a jittered golden-angle spiral, so the sky is
  the *same* sky on every visit rather than random noise
- the pointer adds a gravity well; the field leans toward the cursor
- DPR-aware, `ResizeObserver` for size, `IntersectionObserver` to stop
  integrating offscreen, `visibilitychange` to stop in a hidden tab
- `prefers-reduced-motion` renders **one** static frame after 40 sub-steps

Why a simulation and not a loop: it reacts, it weighs nothing, and it is the
product's own model. Thought has mass here — ideas attract each other and heavy
ones pull light ones into orbit. The background is a picture of what the app
does, not decoration behind it.

It runs behind the landing hero, the home clock and the boot screen, so those
three surfaces are visibly the same room.

### 11.1 Masked line reveal

`LineReveal` in `motion/primitives.tsx` clips each line in its own
`overflow: hidden` box and lifts it in. Glyphs are **revealed** as they rise
rather than faded in place. That distinction is the whole difference between
type that feels authored and type that feels like a CSS transition. Reduced
motion collapses to opacity with no mask, because a text rise is exactly the
motion vestibular users opt out of.

### 11.2 Continuity

The hero had a moving sky and everything below it was flat, so the page read as
one good screen followed by four panels. Added: a fixed low-opacity ambient wash
behind the whole page, `RuleDraw` hairlines under each section head, and a
falling (not bouncing) scroll cue at the fold.

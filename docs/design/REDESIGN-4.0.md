# EduSwarm — Redesign 4.0: "Sticker Arcade"

> **Historical record.** This document describes an earlier design. It is
> superseded by [REDESIGN-5.0.md](REDESIGN-5.0.md); counts, product names and
> asset references below belong to that era.


The Playdeck skin was correct in colour but polite: soft shadows, uniform pills, one rhythm everywhere. It reads as a tidy dashboard, not as a place you want to spend an evening in. 4.0 keeps the pastel 3D props (they are the toy box) and rebuilds the *interface* around them with a harder, more physical language — and rebuilds the chapter page as an editorial object rather than a document dump.

Two rules govern every decision below:

1. **Everything that can be touched looks touchable.** Interactive surfaces carry an ink outline and a hard offset shadow; pressing one moves it into its own shadow.
2. **Reading is laid out, not poured.** Long-form content is composed (spine, sticky contents, break-out cards, margin notes), never a single 68ch column of paragraphs.

---

## 1. References studied

`recent.design` (Web · Interface · Motion feeds). The feed is poster-first, so what follows is the *pattern* each post is named for, and where it lands in EduSwarm:

| Post | Pattern | Where it goes |
|---|---|---|
| Pool — Hold To Confirm | press-and-hold commit action | "Set out", "Light this place", practice submit |
| Morphing Tooltips | label collapses/expands into a detail card | rail + toolbar icon buttons, stat chips |
| Micro AI Cards | small cards that expand in place | doubt chips, party cards |
| Fabric Map Component | draggable canvas of nodes | world map (phase 4) |
| Moody Status Badges | dot + label, tone via hue only | mastery bands, streak, verification stamps |
| Aave Website Navigation | mega-menu with staggered reveal | command palette |
| Variable Font Motion Studies | weight/width shifts under scroll | chapter titles, numerals |
| Coin Flip / Prismatic Forms | physical 3D motion on small objects | flashcard flip, XP pop |
| Helix Type Animation | display type as the hero | landing + chapter hero |
| Outcome Profile Cards | profile as a stack of plates | hero page |
| AI Face cursor interaction | cursor-driven attention | spotlight cards |

## 2. Design tokens

- **Type.** *Bricolage Grotesque* (variable, quirky grotesque) for display and numerals; *Instrument Sans* for UI and long-form; JetBrains Mono and Noto Sans Math unchanged. Latin + latin-ext so diacritics and `₹` never fall back.
- **Ink.** `#191622` on `#f6f4ee` paper (light) and `#15131c` (dark). Cards stay light in both themes.
- **Pop palette** (used as stickers, markers, focus, never as page background): lime `#d8f36b`, blue `#4b5ef2`, coral `#ff6f4d`, sun `#ffc83d`, violet `#8b6cf6`, mint `#59d3ab`.
- **Physicality.** `--outline` (ink), `--lift` = `5px 5px 0 var(--outline)`, `--lift-lg` = `8px 8px 0`. Hover lifts by 2px and grows the shadow; active drops into it.
- **Texture.** A 3.5% grain over the paper plus two soft mesh blobs behind the shell — both static, no animation cost.
- **Motion.** `--ease-out` for layout, `--ease-spring` for small objects. Nothing animates for longer than 420 ms except marquees and the loader.

## 3. Component kit v2 (`design/kit.css`)

| Component | Structure change |
|---|---|
| `Button` | label + icon slots, `lift`/`flat`/`ghost` physicality, `hold` mode for commit actions, icon slides on hover |
| `IconButton` | circle with ink outline, tooltip on hover/focus |
| `Card` | `plate` (default, soft), `pop` (ink outline + lift), `spotlight` (cursor radial), `sticker` (rotated tag) |
| `Chip` | uppercase micro type, pressed state sinks |
| `Pill` / `StatusDot` | tone via dot + tint, text always ink |
| `Field` | floating label, focus grows a 2px ink ring |
| `Segmented` | inset track, active plate with lift |
| `Tooltip` | morphing card: one line → detail |
| `Marquee` | CSS-only infinite strip, pauses on hover |
| `ScrollProgress` | 3px lime rule pinned to the top of the reading column |
| `Sticker` | rotated call-out used for asides and "new" marks |

## 4. Chapter page (the notes/tutorial object)

The chapter stops being `header + sections + widgets`. New composition:

```
┌ chapter spine ──────────────────────────────────────────────┐
│ kicker · region · depth        large title (variable)       │
│ lead paragraph (larger, 2–3 lines)        mastery ring · CTA│
├───────────────┬─────────────────────────────────────────────┤
│ sticky        │  § 01 heading                               │
│ contents      │  prose (66ch) with margin notes             │
│ ▸ 01 …        │  ┌ break-out: concept card / diagram ┐      │
│ ▸ 02 …        │  ┌ callout (insight / pitfall / exam)┐      │
│ progress ring │  § 02 …                                     │
│ mastery       │  cheat-sheet as tickable sticker grid       │
│               │  notes · doubts · pager                     │
└───────────────┴─────────────────────────────────────────────┘
```

- **Spine**: chapter number in outline type behind the title, mastery ring, estimated read, "light this place" hold button.
- **Contents**: scroll-spy with a lime progress rail and numbered ticks; collapses to a "contents" pill on phones.
- **Prose**: 66ch measure, 1.75 line-height, drop-cap on the lead, `::marker` colour, underlined links with a marker swipe, pull quotes in Bricolage.
- **Break-outs**: cards that bleed wider than the measure (concept grid, diagram frame with caption, annotated code, formula plate).
- **Callouts**: `insight`, `pitfall`, `exam`, `aside` — pastel plate + ink icon + label.
- **Reading aids**: key-term chips, margin notes on wide screens, "recall this" sticker at section end.

## 5. Phases

| Phase | Scope | Gate |
|---|---|---|
| A | Tokens, type, texture, base layer | build + screenshots at 1440/390 |
| B | Kit v2 + `/kit.html` gallery | gallery screenshots, axe clean |
| C | Shell: rail, top bar, dock, palette | 1440/1024/768/390 |
| D | Chapter page composition | lesson screenshots, axe, 390 reflow |
| E | Remaining pages adopt the kit | full flow + axe |

Each phase ships complete: lint, tests, build, screenshots, axe, and a commit.

---

## 6. The shelf — subjects as books

Status: **built** (`src/components/SubjectShelf.tsx`, `pages/Home.tsx`, `.shelf` in `pages.css`).

A subject used to be an accordion row. It is now a book you pull off a shelf:

- **Cover.** A printed 3:4 hardback: 2 px ink chassis, 5 px hard shadow, a 15 px printed
  spine, a 7 px page block on the fore edge, and a `rotateY(-15deg)` tilt inside a 780 px
  perspective so the shelf reads as objects rather than cards. On the plate: the universe
  kicker, an outline volume numeral watermark (`01`…`12`), a coloured title rule, the
  subject name in Bricolage, `Vol. 02 · 7 ch.` in mono, and an `OPEN` ribbon on the book
  you are reading.
- **Cover identity.** Eight printed stocks (cream, cobalt, coral, lime, violet, ink, sky,
  sun) crossed with six motifs (dots, checker, grid, waves, rings, hatch) = 48 liveries.
  The stock comes from an FNV-1a hash of the module name and the motif from its own seed,
  so a subject keeps the same face on the shelf, in the opened book and on the chapter
  spine, while neighbours stay distinct. `BookCover` is shared by all three; sizes `md`
  (shelf), `sm`, `xs` (chapter crumb, 44 px).
- **Object rules.** Covers carry their own ink (`--card-ink`) and a hard shadow, so they
  stay physical in dark mode; hover picks the book up (`translate + rotate`), and the
  open volume gets a coral bookmark ribbon.
- **Pulling a book is a screen change.** Clicking a cover no longer drops a panel under
  the shelf. The shelf gives way and the volume opens as its own page (`pages/Book.tsx`):
  a printed header with the book's own cover standing on a rendered backdrop, the volume's
  numbers as chips, *Continue reading* / *Back to shelf*, then a real table of contents —
  outline numerals that fill in as chapters are lit, a one-line description, reading time,
  state and mastery per row, plus *Show more chapters*. The aside holds mastery, reading
  time, chapter count and the book's working vocabulary.
- **Search** filters the shelf; the book page lists the whole volume.
- **Everywhere a module is named** it keeps its book: the chapter crumb carries the
  miniature, and the mastery map on Quest shows each region as a 34 px cover beside its
  score, so the shelf, the reader and the map agree at a glance.

Reference: [fanout.sh](https://fanout.sh) — course covers as a grid of printed objects with
a title, three promises and a `modules · lessons` line. EduSwarm keeps the object-ness and
drops the marketing copy; the meta line is real progress.

## 7. Chapter page — reading as composition

Status: **built** (`src/pages/Lesson.tsx`, lesson block in `pages.css`).

- **Spine** (`.chapter-spine`): outline chapter numeral, title, lead, stamp + mastery mood +
  minutes/parts/depth, a mini cover with `Vol. · Ch. x of y`, a mastery ring, and a
  **hold-to-light** commit button.
- **Contents rail**: numbered scroll-spy with an ink active plate, progress ring, and the AI
  expansion panel. Sticky, internally scrollable, collapses to a card at ≤1080 px.
- **Reading size**: `TEXT aa aa-sm|md|lg` in the rail sets prose to 0.98/1.0/1.16 rem and
  remembers the choice in `localStorage['eduswarm.read']`.
- **Prose is blocked, not poured** (`lib/study.ts` + `components/StudyText.tsx`). Authored
  chapters are dense prose, so each section is split into typed blocks: a display lead for
  the opening, paragraphs capped at three sentences / 70 words, example cards for
  "for example…" sentences, and note / exam-tip / watch-out callouts for sentences that
  start that way. Ordinal runs become numbered points. Authored markdown (headings, lists,
  quotes, tables, code fences) is detected and handed to `RichText` untouched, so real
  structure is never flattened — its long paragraphs are still split at sentence
  boundaries (`RichText` does this for every authored paragraph over ~55 words), so heading +
  example sections read as example cards rather than slabs. Nothing is invented: the blocks
  are the author's sentences.
- **Landing points**: the subject of each definition sentence is bolded at render time
  ("**A set** is…"), and the section header carries its *key terms* as chips — the same
  words the reader just met, which double as "explain this" buttons in the Socratic pane.
- **Measure**: 68ch, 17 px/1.75 with 16 px between blocks, a dashed rule between parts.
- **Break-outs**: worked code, diagram plates, a two-column tickable cheat sheet, "Elsewhere"
  link plates, recap and key-terms strips.
- **Derived depth** (no invented content): per-part reading time from the word count, a
  one-line recap built from each part's opening sentence, and a key-terms strip built from
  the chapter's own bolded terms.
- **End matter**: next/previous plates with the chapter numeral between them, then the
  end-of-chapter plate with the second hold-to-light.

**Diagrams are drawn in-app.** The authored chapters describe diagrams as Mermaid
flowcharts, but Mermaid's runtime layout turns a nine-node chart into a 3400 × 5300 canvas
with 4 px type. `components/FlowDiagram.tsx` parses the same source (the tokenizer in
`lib/mermaid.ts` rebuilds statements from the single-line authoring style) and lays it out
itself — layered rows, barycentre pass to untangle crossings, ink-outlined boxes, lime
entry nodes, gold decision diamonds, coral exits, arrowheads in the app's own grey. 235 of
237 authored charts render this way; the state diagram (and one nested-bracket edge case)
still falls through to Mermaid, which keeps `suppressErrorRendering` and a labelled source
fallback. On phones the plate keeps a 460 px floor and pans inside the card rather than
shrinking the type away.

### Screens
the Arcade screenshots that illustrated this document were removed from the
repository (product screenshots are not kept in-tree); the live app is the
reference.

## 8. Headers are pictures; the avatar is yours

Status: **built** (`components/ArtStage.tsx`, `pages/Book.tsx`, `Lesson.tsx`, `UserAvatar.tsx`).

- **Every page header is an image.** Ten wide matte-clay renders backed the page
  surfaces: camp, quest, arena, boss, loot, medal, journey, books, campfire, win.
  (Superseded by REDESIGN-5.0: headers are flat paper now and the unused
  renders were removed from the repository; only the loader and practice art
  remain.) `ArtStage` maps the page's art key to its backdrop and lays
  a paper scrim over it — a horizontal fade on `view="right"` headers so copy sits on paper
  while the picture stays readable on the other side, a bottom fade on `view="full"`, and a
  vertical fade on phones (`data-scrim="left|bottom|top"`; onboarding asks for `top` because
  its copy sits at the top). The old pastel gradient stays underneath as the paint before the
  image decodes and as the only thing that shows if an image ever fails.
- **Chapter and book headers follow the same rule**, so the shell, the reader and the book
  page all open on a picture; the mastery plate on the spine sits on its own paper card so
  it never lands on a bookshelf.
- **The mascot is gone.** Doddly, the colour/accessory picker and the sign-in mascot were
  removed from the UI, the 3D object library and the scenes. An account now shows a
  **profile picture the learner uploads** (`PhotoPicker`): drag-drop or pick, cropped square
  and re-encoded in the browser to a 512 px JPEG (~40 KB) before it is saved to
  `avatar.photo`; without one we show a monogram disc in a stable pastel tone.

## 9. The mark

Status: **built** (`components/Brand.tsx`, `public/brand/*`, `public/favicon.svg`, `index.html`).

- The wordmark's flame is retired. The logo supplied for eduSwarm — a head with an asterisk
  where the thinking goes — is now the mark. It is drawn as **paper on ink**: a `#191622`
  tile (the fixed card ink, so it stays dark in both themes), a 1.5 px paper hairline so the
  tile still reads on the dark theme, and the head knocked out in `#fdfbf6` with the asterisk
  as negative space. The rail shows a 40 px tile; the phone topbar shows a 44 px tile so it
  sits at the same height as the round controls beside it (`align-self: center` — the rail's
  `flex-start` used to pin the tile to the top edge of the bar).
- The artwork ships once as an **alpha mask** (`brand/logo-mark.png`, 482×512, trimmed). CSS
  paints it with `mask-image`, so the mark takes its colour from the stylesheet instead of
  being baked into a bitmap — no second asset for dark mode, and it stays crisp at 24 px.
- It appears wherever the product introduces itself: the sidebar rail, the mobile topbar, the
  landing nav, the boot splash and the error card. `Brand` owns all of them, so there is one
  mark to change. The tile gives a small 4° tilt on hover — the only motion, matching the
  sticker kit.
- Icons: `brand/icon-{32,192,512}.png` (supersampled from a 512 tile, so the asterisk hole
  survives at 32 px), `brand/icon-180.png` for iOS, an SVG favicon that wraps the mark, and
  `site.webmanifest` for an installed instance. Theme colour is the tile ink.

## 10. Verification (this pass)

- `tsc` clean · 59/59 tests · `vite build` ✓ 18.1 s.
- axe **0 violations**: app 12 views light + dark, mobile 8 views, onboarding 4, landing 7,
  book page + contents, chapter top/mid/end light + dark.
- `docW == vw` at 390 / 768 / 1024 / 1280 / 1440.
- Fixed on the way: the mark's tile was pinned to the top of the phone topbar (the rail's
  `align-self: flex-start` leaked into the bar) and read one size smaller than the controls
  it sits between; a file input with no label and an avatar button whose accessible name
  dropped its monogram; lime `pop` stamps and monogram discs used theme ink and failed
  contrast in dark mode; `ArtStage` kept the prop `<img>` after the switch to backdrops.
  Previously fixed: mastery percentages were multiplied by 100 (`1400%` on the chapter
  plate) — the API's score is already 0–100; the hold-to-light buttons exposed a label that
  dropped their visible text; `.crumb-fact` and the dark TOC pill failed contrast; the dock
  covered page ends at 1024.
- Dev style guide at `/?kit` (dev builds only).

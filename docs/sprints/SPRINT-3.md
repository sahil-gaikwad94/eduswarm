# Sprint 3 — The Agora & Executable 3-Pane Studio

Implemented end-to-end (master spec §8.3, Sprint 3 row).

## Executable studio
- **Client sandbox** (`apps/web/src/lib/sandbox.ts`): persistent Web Worker,
  JavaScript via worker eval, Python via lazily-loaded Pyodide WASM (pinned
  CDN, loaded once per worker, stdin via `input()` / `STDIN`). Runs are
  serialized; a 5s timeout terminates and recreates the worker. $0 server
  CPU, no server-side code execution anywhere.
- **Every code block is runnable** (`RichText.CodeBlock`): ▶ Run shows
  stdout/stderr + duration inline; ⚡ Adversarial Test calls
  `POST /api/code/verify` (runtime `/v1/evaluate-code`, now also returning
  `adversarial_inputs`) and executes each proposed input in the sandbox.
  Degrades honestly (`degraded: true`) when the runtime is asleep.
- **3-pane Lesson studio**: existing TOC rail + canvas, plus a right
  **Studio drawer** (Dean chat inline · Peer Notes · Scratchpad bound to the
  same notes state) that becomes a bottom sheet on ≤1080px. Section margin
  pills (💬 n) open peer notes at that part.

## Feynman Teach-Back
- `POST /api/feynman` + runtime `/v1/feynman`: strong-tier rubric grader
  (Accuracy 40 / Invariant 30 / Edge 30, two junior-peer follow-ups) with a
  deterministic local-rubric fallback shared by both tiers. ≥60 lights the
  place (+60 XP gate) via the merged completion path; missed items file
  into the Misconception Ledger. Web panel supports dictation (Web Speech).

## The Agora (`/api/agora/*`, new page, sidebar + dock)
- **Spot-the-Flaw**: 9 seeded trap cards (3/universe) rotated daily by date;
  answer keys never ship pre-attempt; first tap only counts (+15 XP);
  peers-caught % after revealing. Chat-drafted flaw widgets publish in one
  click; a composer publishes hand-made cards.
- **Daily Concept Blitz**: 3 trap PYQs + 1 flaw, server-graded, one scored
  run per day; ghost pace = median cumulative splits of today's finishers,
  shown live during the run; scorecard reports "% of today's finishers beaten".
- **Inline annotations**: lesson margin notes (anchored per section) and
  blog peer notes from the reader's select-to-learn bar; owner-only deletes;
  author mastery badges on every surface.
- **Code Duels**: post a claim + runnable Python/JS; peers attack with stdin
  inputs executed in their sandbox; error/timeout or expected≠observed is a
  verified counterexample (+25 XP, once per learner per duel).
- **Forkable kits**: share a topic's flashcards as a slug-addressable kit;
  forking mints cards into the forker's FSRS deck idempotently.
- **Ask + bounties**: questions with 0/20/50 XP bounties; marking the best
  reply pays the bounty exactly once. All Agora XP flows into the derived
  dashboard XP via an activity whitelist (no double-counting).

## Verification
- `npm run lint && npm test && npm run build && npm run check:lessons` — 135 TS tests green.
- `pytest` — 93 green (Feynman clamp/fallback, adversarial prompt, endpoint shapes).
- `node scripts/api-smoke.mjs` — includes Agora list endpoints.
- Browser-only checks (Pyodide load latency, 390px studio sheet) are manual:
  the sandbox is lazy (first Python run pays the WASM download, later runs
  are in-worker), and the drawer collapses to a bottom sheet under 1080px.

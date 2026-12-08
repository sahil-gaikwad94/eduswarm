# Sprint 4 — Knowledge Graph, Offline PWA & Eval Harness

Implemented end-to-end (master spec §8.3, Sprint 4 row).

## Prerequisite Mastery Graph (Home)
- `KnowledgeGraph.tsx`: the syllabus DAG laid out by prerequisite depth
  (cycle-safe topological layering), edges coloured by blocked state
  (dashed red when a prerequisite is incomplete).
- Node state at a glance: **emerald** mastered (≥80% or completed),
  **amber** FSRS-due (decaying — topics with due cards), **sky** in
  progress, grey untouched, red-rimmed prerequisite-blocked. Click or
  Enter opens the place; a Shelf ⇄ Graph `Segmented` toggle lives in the
  Home syllabus header (list view untouched).

## Offline PWA
- `vite-plugin-pwa` (generateSW, autoUpdate): precaches the app shell;
  runtime caching serves lesson packs **NetworkFirst** (4s timeout →
  cached pack offline; avoids shadowing freshly generated AI kits),
  curriculum CacheFirst, the FSRS due queue and learner snapshots
  NetworkFirst. Navigation fallback to `index.html` with `/api` denylisted.
- Manifest reuses the existing `site.webmanifest` + brand icons.
- **IndexedDB mirror** (`lib/offline.ts`, dependency-free): last-good pack
  per topic and the due-queue snapshot are written on every successful
  fetch (store `choose`/hydrate/job-finish) and read back when the network
  fails — Flashcards grades from the snapshot offline.
- The action-first Ctrl+K palette predates this sprint and is unchanged.

## Golden eval harness (`tests/evaluation/eval_suite.py`)
30 deterministic offline cases wired into CI:
- **18 retrieval** queries (6/GATE/Web/AI-ML) → recall@3 against the real
  FTS5 corpus: **18/18**.
- **6 tool-routing** intents through the bounded ReAct loop: **6/6**.
- **6 structured-JSON fixtures** through `check_lesson_shape`: **6/6**
  (JSON pass rate 100% ≥ 98% gate).
- CI now runs the full Python suite (`pytest services/agent-runtime`, not
  just `test_main.py`) plus the eval suite on every push/PR.

## Verification
- `npm run lint && npm test && npm run build && npm run check:lessons`
- `python -m pytest services/agent-runtime` (93)
- `python tests/evaluation/eval_suite.py` (30/30)
- `node scripts/api-smoke.mjs`
- Lighthouse PWA/A11y ≥95 remains a deployment-side measurement (needs a
  served build + Chrome); the manifest, theme-color, offline shell, and
  labelled interactive graph are the in-repo prerequisites.

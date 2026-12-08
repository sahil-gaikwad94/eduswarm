# Sprint 5 — Full Audit & Completion Pass

There is no Sprint 5 in the master spec (Sprints 1–4 shipped). This pass was
scoped from the spec's own unfinished threads plus a line-by-line audit of
everything Sprints 1–4 delivered. Every item below is implemented and gated.

## Completion items (spec threads finished)
- **KaTeX math** in RichText: `$…$`/`$$…$$` segmentation (pure, unit-tested
  in `apps/api/src/math.test.ts` via cross-workspace import), lazy KaTeX
  render with literal fallback, currency/escape guardrails.
- **Shiki highlighting** in CodeBlock: lazy `shiki` highlighter (11 grammars,
  light/dark themes follow the app theme), plain-text fallback.
- **Zoomable Mermaid** diagrams (+/−/reset controls, pan via scroll viewport).
- **Agora flaw threads**: per-card intuition comments with mastery badges
  (`agora_flaw_comments`), web thread UI under every flaw card.
- **Reader syllabus bridge**: articles map to their two best-matching
  syllabus topics with weak-spot labelling, one click into the lesson studio.
- **Swarm Chat voice input**: shared typed `useDictation` hook (also retrofitted
  into Feynman, removing all `any` speech casts) + mic button in the composer.
- **Kit slug landing**: `/?kitSlug=…` deep-links into the Agora with the kit
  highlighted; per-kit copy-link button.
- **Live eval mode**: `EDU_EVAL_LIVE=1` adds real-provider tool-selection and
  KELE L1 sentinel-leakage checks to `eval_suite.py` (skips cleanly offline).
- **PWA precache discipline**: shell-only glob (was 414 entries / 16.5 MB with
  Shiki+KaTeX assets; now 20 entries / 1.6 MB).

## Audit fixes (bugs & poor-work found by sweeping Sprints 1–4)
- **Unbounded fetches**: OAuth token/profile and `/ready` now carry timeouts.
- **Opt-in runtime auth**: `RUNTIME_SECRET`/`AGENT_RUNTIME_SECRET` gates all
  `/v1/*` endpoints behind a constant-time header check (Express sends it via
  `runtimeFetch`); unset keeps local dev/tests open. Health stays open.
- **Chat transcript growth**: persisted sessions cap at 300 messages (older
  folds into the rolling summary first) and shed extracted-text/image payloads
  beyond the last 50 turns — no more unbounded document growth.
- **Curriculum parser drift**: runtime catalog regexes tolerate escaped
  quotes and now fail loudly below 200 topics instead of silently resolving
  topics to placeholders.
- **Typed API errors**: `ApiError` replaces `(error as any)` casts in the web
  API/SSE clients.
- **Deterministic IDs**: Mermaid chart ids use `useId`, not `Math.random`.
- Regression tests: math splitter (3), flaw threads, session capping,
  runtime-secret gate (4), curriculum count — `test_audit.py` + API suite.

## Verification
- `npm run lint && npm test && npm run build && npm run check:lessons`
  — 140 TS tests, PWA precache 20 entries.
- `python -m pytest services/agent-runtime` — 97 tests.
- `python tests/evaluation/eval_suite.py` — 30/30 (live section skipped offline).
- `node scripts/api-smoke.mjs` — OK.

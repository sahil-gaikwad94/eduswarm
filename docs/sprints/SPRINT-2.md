# Sprint 2 — Learner State, FSRS-5, Full 6-Tool Chat & Reading Studio

Implemented end-to-end (see the master spec §8.3, Sprint 2 row).

## What shipped

**Centralized learner state (`learner_profiles`)**
- `apps/api/src/learnerState.ts` is the single-writer reducer: mastery per
  topic, weak prerequisites traced transitively up the curriculum DAG,
  the misconception/explanation ledger (recomputed idempotently from the
  mistake notebook, status reconciled from current mastery), and the
  FSRS summary. Persisted per owner+universe; refreshed by the turn
  snapshot, `/api/learner/state`, the dashboard, and plan overrides.
- New Mongo collections: `learner_profiles`, `pending_chat_actions`
  (TTL), `reader_cache` (7-day TTL), `reading_state`.

**FSRS-5 memory engine** (`intelligence.ts`, pure + unit-tested)
- Difficulty/Stability/retrievability `R=(1+t/9S)^-1`, same-day short-term
  rule for learning cards, legacy SM-2 rows migrated on first FSRS review.
- Target retention 0.90 → 0.93 within 30 days of the exam date.
- Exam-Day Recall Forecast: projected exam-day recall, and the same number
  if today's due cards are cleared (simulated Good grades). Surfaced on
  Home, Flashcards, and `/api/learner/state`.
- Auto-minted repair cloze proposals on every missed PYQ
  (`proposedCard` → 1-click `POST /api/flashcards/mint`), plus
  select-to-learn minting from reading highlights.

**Swarm Chat: write tools + KELE + 3-tier memory**
- Six ACI tools in the runtime: new `propose_flashcards` and
  `propose_plan_update` render confirmable widgets; Express intercepts
  them, mints signed owner-scoped single-use `pendingActionId`s
  (15-minute TTL), and commits only via
  `POST /api/chat/actions/:actionId/confirm` (422/409/410 on invalid,
  consumed, expired). Dismiss consumes without applying.
- Confirmed plans persist as today's `planOverride` (study-plan owns the
  day, focus topics bias the deterministic planner afterwards).
- KELE L1–L4 ladder enforced identically in the runtime and the direct-model
  fallback (L1 strict non-leakage; L4 full derivation on request).
- Memory: last-10 working turns, rolling summary every 8 turns,
  episodic 3-bullet session digests in the learner profile.

**Zero-Redirect Reading Studio**
- 4 extraction tiers: Defuddle → RSS/Atom full-text match → regex →
  Trafilatura (`POST /v1/reader/extract`, lazy import + stdlib fallback).
- Curated/official-docs/arXiv-HTML allowlist, robots.txt respect, SSRF
  guards, per-route rate limits, 7-day Mongo cache.
- JSON-LD author/publisher/date + canonical URL on every tier; prominent
  "Originally authored by" provenance bar.
- SSRF-safe image proxy serving only images registered from allowlisted
  articles (4 MB cap, image content-type enforced).
- Stacked in-app article links, select-to-learn bar (Ask Dean with
  passage / Mint FSRS card / Highlight with note), persisted scroll %,
  highlights, and saved state (`reading_state`).

**Exam Autopsy**
- Per-question `timeSpentSec` captured in timed mocks; 4-quadrant
  Fast/Slow × Right/Wrong matrix, negative-leakage quantification,
  repair topics, deterministic recommendations.
- `GET /api/mock-exams/:id/autopsy` (computed for legacy papers) and
  `POST /api/mock-exams/:id/rebalance` — runtime `/v1/mock-analysis`
  narrative (best-effort) + persisted plan override (1-click).

## Verification gates

- `npm run lint && npm test && npm run build && npm run check:lessons`
- `cd services/agent-runtime && python -m pytest` (84 tests)
- `node scripts/api-smoke.mjs`
- `python tests/evaluation/eval_sprint2.py` — KELE L1 contract 20/20,
  tool routing 10/10 (live-model accuracy still needs a provider key).

## Audit addendum (post-Sprint-1+2 review)

Findings fixed after a line-by-line audit of the Sprint 1/2 surfaces:

- **P0 (production crash):** Mongo `listChatSessions` projected `messages`
  out while `publicSession` dereferenced `session.messages.length` — every
  chat-list request in production 500'd (invisible to memory-store tests).
  Fixed with a server-side aggregation deriving `messageCount`/`preview`,
  a matching memory-store contract, and defensive `publicSession`.
- **Citation gate:** claims citing *three* independent sources still failed
  the indexed tier (`len(sources) != 2`); now `>= 2` passes.
- **Pending actions:** payloads are validated *before* consumption, so a
  422 no longer burns the learner's proposal.
- **Reader:** streamed byte caps (article/image/feed — no more unbounded
  `arrayBuffer()`), robots.txt re-checked on redirected final URLs and
  fetched through the SSRF gate, credentialed URLs rejected up front,
  balanced-tag article containers for the regex tier, canonical-link
  attribute order, canonical reading-state keys across redirects.
- **Learner state:** mastered prerequisites are no longer flagged weak;
  repaired misconceptions reactivate on fresh mistakes and lose the status
  when accuracy collapses; unchanged profiles are not rewritten per turn.
- **Practice integrity:** a correct retry flags `repairedFromWrong`
  (comeback achievement was unreachable under latest-attempt dedupe) and
  closes the rematch; mock answers are sanitized to in-range integers.
- **Runtime:** the KELE consultant's diagnosis now actually reaches the
  teacher prompt; confirmable proposals must be described as proposals,
  never as saved; off-topic drills error instead of substituting content.
- **Auth/session:** production refuses to boot without `SESSION_SECRET`;
  signed tokens reject extra `.segment` malleability; rate-limit identity
  ignores the spoofable demo header in production; malformed cookies can't
  500 auth resolution.
- **Web Reader:** provenance links aren't intercepted into the stack,
  typing a highlight note no longer clears the selection bar, scroll
  restore waits for the article render, and state saves are serialized.

# EduSwarm Platform Blueprint

How EduSwarm goes from "AI demo" to an intelligent learning platform: the agent
system, the evidence contract, the offline-first intelligence engine, and the
roadmap ahead.

## 1. Product vision

Most learning apps are content libraries with a chatbot taped on. EduSwarm is a
**study operating system**: it decides what to learn next, generates the
material with cited evidence, drills recall on a forgetting-curve schedule,
tests under exam conditions, and coaches with specialists — while every signal
(mastery, streaks, mistakes, mocks) compounds into the next decision.

Design principles:

1. **Intelligence must degrade, never disappear.** Every LLM feature has a
   deterministic floor (curated local kits, guided doubt ladders, planner
   fallback). Offline still teaches.
2. **Evidence before eloquence.** Generated lessons publish only with
   claim-level citations against retrieved sources. Fallback kits are labeled
   as such — never silently passed off as verified.
3. **The browser is untrusted.** Correctness, grading, XP, and scheduling are
   computed server-side. Answer keys never ship before submission.
4. **Every action feeds the model.** Attempts, reviews, mocks, lesson
   completions, and community help all flow into mastery, XP, streaks, and plans.

## 2. The agent team

### Lesson pipeline (LangGraph, checkpointed)

```
Dean → Researcher (per section/objective) → Notes Author (bounded batches) → Practice Team → Fact-Checker → Publisher
```

- **Dean** plans the product's one generation type: the exhaustive complete
  chapter, explained beginner-first. The app always requests
  `generationMode: complete_chapter` with `readingLevel: beginner`, so there is
  no small/mid/high or level picker in the interface. The API still accepts the
  legacy ELI5/Standard/Deep control and explicit mode/level values for older
  clients (`eli5 → quick_revision`, `standard → complete_chapter`, `deep →
  deep_mastery`); an explicit invalid value is a 400, never a silent downgrade.
  The Dean then loads the authored chapter manifest (stable section and
  objective ids, per-section word targets, source queries, required terms and
  components) and derives the word budget from source parity instead of a fixed
  six-section / 900-word contract.
- **Researcher** researches each section objective, not just the topic title.
  It combines heading-aware overlapping chunks from the authored FTS5 corpus
  (all 299 chapters, prerequisite bridges included, offsets preserved) with
  optional Qdrant hits, dedupes by chunk id, seeds source diversity, and keeps
  a per-section evidence map. Qdrant stays an optimisation: an unreachable
  index is reported and the authored corpus still grounds the chapter.
- **Notes Author** writes sections in bounded batches (2-4) against explicit
  contracts. Every section is checkpointed immediately with an idempotency key
  in `EDUSWARM_STATE_DIR`, so a mid-job restart resumes only the missing or
  failed sections and never rewrites approved work. Thin placeholder bodies,
  missing contract sections, or a provider `finish_reason=length` are rejected
  (the truncated reply is continued on the next model attempt); token ceilings
  are 4096 normally and 9000 for long/deep batches.
- **Practice Team** is a deterministic curator: it keeps claim-linked generated
  recall items and fills gaps from verified claims. Practice items carry
  explicit provenance: `generated_practice` (labelled, no year) or
  `verified_pyq` only when paper, exam, year, session, question number, marks,
  source URL and evidence are all present. A generated question never gets the
  current year stamped on it.
- **Fact-Checker** runs independent gates and reports structured issues:
  citation integrity (evidence ids exist, enough distinct sources), claim
  support (claim text overlaps its cited passages), technical correctness
  (code/math shape checks), coverage (every required section id and objective),
  pedagogy (undefined jargon, empty or repetitive sections), and practice
  provenance. Blockers prevent publication; up to two bounded repair rounds
  patch only the failing sections and claims, then the job fails closed with
  the remaining issues. Citations are never invented locally.
- **Publisher** emits a versioned package with manifest, generation mode,
  reading level, source edition id, prompt version, word/section counts,
  quality report, generation metadata, and explicit empty `videos` (no
  fabricated Trusted lecture objects or `00:00` timestamps). State checkpoints
  (`EDUSWARM_STATE_DIR`) plus job leases make execution resumable (`/resume`).

### Model routing (`app/llm_gateway.py` + `app/llm_router.py`, mirrored in `apps/api/src/llm.ts`)

Bring your own OpenAI-compatible provider via `LLM_BASE_URL` + `LLM_API_KEY` +
`LLM_STRONG_MODEL` / `LLM_FAST_MODEL` (legacy `OPENROUTER_*` names are aliases).
Two chain modes share one gateway:

- **BYO provider (default for custom base URLs).** Configured strong/fast/
  fallback ids lead; whatever the provider's `/models` advertises follows.
  Eligibility never requires OpenRouter `pricing` metadata, `openrouter/free`
  is never appended, and the OpenRouter-only `reasoning` field is never sent.
- **OpenRouter.** Free model ids churn, so the chain is discovered from the
  live catalogue: env hints that still exist → last-known-good → curated list →
  up to 8 newest eligible free models → `openrouter/free` → optional paid tier.

Shared behaviour in both modes:

- **Catalogue.** `GET {base}/models` is cached for 20 minutes; a failed fetch
  keeps the previous cache and retries after 60s. Generation never blocks on it,
  and `/health` reads the cache only (`model_chain(fetch=False)`) so Render's
  health check cannot be slowed by a provider incident.
- **Eligibility (OpenRouter).** Free (prompt and completion priced at 0), text-only output,
  not expired, ≥32k context, ≥20B parameters when the size is discoverable, and
  the id must not look like a guard/embedding/media/tiny model. Models that
  advertise `response_format` or `structured_outputs` are preferred, then newest.
- **Cool-down ledger:** 404/410 → 6h, 400/422 → 1h, 402/403 → 1h, 429 → 2m
  (3h for a per-day limit), 5xx/timeout → 2m, empty or invalid output → 15m.
  Cooled models move to the end rather than being removed, so a total outage
  still has something to attempt. Only a 401 aborts the chain.
- **Per-model request policy.** JSON mode when the model accepts it (capability
  cached after the first rejection, then bare resends); on OpenRouter only,
  `reasoning: {enabled: false}` first and one `{effort: "low"}` retry on an
  empty reply; an HTTP 200 carrying an `error` body is an error;
  a `content` that is null, a list, or drained into `message.reasoning`/`reasoning_content` is handled.
- **Budgets are fixed constants**, not settings: `max_tokens` 4096 (9000 for a
  long/deep lesson batch), 6 attempts,
  600s per attempt and 1,800s total for a lesson (1,400s / 75s / 200s for chat) —
  comfortably inside `AGENT_RUNTIME_MAX_WAIT_MS` (one hour in production). Nothing about model
  behaviour is read from the environment, so no deployment can mistune it and a
  stale variable left over from an older deploy is inert.
- **Tolerant parsing.** `<think>` blocks and Markdown fences are stripped, the
  parser starts at the first `{` and uses `raw_decode` (so trailing prose is
  ignored), trailing commas are removed, and a reply truncated by the token limit
  is repaired by dropping the dangling tail and closing open quotes/brackets. A
  repaired reply is only accepted when the validator passes.

Regression coverage lives in `services/agent-runtime/test_llm_router.py`,
`services/agent-runtime/test_sprint1.py` and `apps/api/src/llm.test.ts`, all
driven by fake OpenAI-compatible providers on localhost. Retrieval grounding
comes from the SQLite FTS5 authored corpus (`app/fts_rag.py`); Qdrant is an
optional, lazily-imported acceleration tier.

### Offline lesson path: authored curriculum chapters only

When every model fails, `buildLocalPack` still has to hand back a real lesson — and the only local lesson that exists is the authored one. As of the Sprint 1.5 rework: every one of the 299 curriculum topics has an individually authored chapter (`apps/api/src/lessons/<module>.ts`, curated into `TOPIC_LESSONS` in `topicLessons.ts`). `buildLocalPack` renders exactly that chapter and **throws a clear error when no authored lesson is registered** for a topic id. There is no seeded-kit tier, no curated-profile fallback, no module-level essay, and no composed offline lesson anywhere in the product.

`npm run check:lessons` (wired into CI) is the content contract: it verifies every curriculum topic id resolves to an authored lesson with valid structure and exits non-zero on any miss. Authored lessons live in `apps/api/src/lessons/` and are registered through `apps/api/src/topicLessons.ts`.

### Doubt solver (ambient, stateless Q&A)

The swarm is invisible infrastructure, not a destination — learners never chat
with "agents", they ask the lesson a question and get an answer. `POST
/api/doubt` builds one prompt in `apps/api/src/doubtBrain.ts` — universe, open
lesson, learner level — then tries, in order:

1. **Agent runtime** (`/v1/doubt-solve`): the same prompt plus Qdrant retrieval
   and lesson context.
2. **Direct model from the API** (`apps/api/src/llm.ts`): walks the chain
   discovered from OpenRouter's live catalogue, so an asleep or misconfigured
   runtime cannot silently downgrade the answer.
3. **Curriculum brain** (`localDoubtReply`): not a canned paragraph — a pasted
   PYQ is matched against the question bank and answered with its real
   explanation and option eliminations; pasted code gets a structural review;
   common stuck-points (recursion blow-up, Master theorem, Belady, BCNF,
   self-attention, stale closures…) get their actual mechanism.

It does not fall back to one canned paragraph, and every reply carries the
brain that produced it. `GET /api/auth/status` reports the live path.

### Intelligence endpoints (structured JSON)

`/v1/doubt-solve` (evidence + lesson context), `/v1/study-plan`,
`/v1/mock-analysis` (strengths/weaknesses/next steps). The API calls these with
timeouts and always keeps a local equivalent.

## 3. The mastery model

Per topic (0–100):

```
score = round(accuracy(last 10) × 72 + completed×14 + min(reviews,10) + min(attempts,10)×0.4)
band  = nascent <25 · developing <55 · strong <80 · mastered ≥80
```

Modules average their topics for the dashboard heatmap. XP is
difficulty-weighted (easy 10 / medium 15 / hard 25, wrong 3 for effort) plus
completion/review/mock/helpful-upvote bonuses across 11 levels. Streaks derive from the
union of attempts, completions, and activity dates — no separate tracking table
to drift.

## 4. Memory: FSRS-6 scheduling

Reviews carry FSRS state `{difficulty, stability, state, lastReviewAt,
elapsedDays, nextDueAt, lapses, fsrsVersion}` alongside the legacy SM-2 mirrors
`{efactor, intervalDays, repetitions}` so older rows and clients keep working.
Grades map Again=1, Hard=3, Good=4, Easy=5 into FSRS grades 1–4; pre-FSRS rows
are migrated on their first review by seeding stability from the old interval.
The scheduler is pinned explicitly to FSRS-6 (21 parameters, ts-fsrs's
`FSRS6Model`), never FSRS-7's defaults, with a target retention of 0.90
normally and 0.93 inside 30 days of the learner's exam date. Again is a
10-minute relearning step so repair loops stay tight. The due queue merges
overdue reviews with fresh cards from saved kits, so new lessons automatically
enter the rotation, and the dashboard carries a memory forecast rather than a
bare count.

## 5. Assessment integrity

- Question bank (200+ items, MCQ + MSQ) is canonical; the API re-derives correctness.
- Diagnostics and mocks ship **answer-stripped** questions (including MSQ keys
  and per-distractor notes); grading happens server-side with GATE negative
  marking (MSQs never score negative).
- Mock wrong answers auto-create mistake-notebook entries with explanations.
- Adaptive ranking (repeated misses → unseen → level-matched) powers
  "next best question" and weak-topic drills.

## 6. Community: the Agora (Sprint 3)

The Agora replaced the old Discussions and Clubs silos with practice-shaped
community surfaces. Writes require an account and are owner-scoped:

- **Spot the flaw** (`/api/agora/flaws`): seeded and user-authored buggy
  snippets; the answer stays hidden until an attempt; comments and mastery
  badges follow. Seeded daily flaws insert-if-missing, so redeploys never
  clobber user rows.
- **Daily blitz** (`/api/agora/blitz`): one graded set per goal per day,
  idempotent, feeding a ghost pack for replay.
- **Code duels** (`/api/agora/duels`): self-reported test results with a
  verified count; unverified claims earn no XP.
- **Shared kits** (`/api/agora/kits`): forkable decks; a fork mints
  each card into the forker's deck exactly once.
- **Q&A posts** (`/api/agora/posts`): titled posts with comments and a
  best-reply bounty paid exactly once.
- **Reading annotations** (`/api/agora/annotations`): anchored to a lesson or
  blog passage, listed publicly, deletable only by their owner.

Legacy discussion rows are read only by the XP backfill and the privacy wipe;
their write path is gone.

## 7. Data model (Mongo/Redis, memory fallback)

`users · sessions · jobs · contents · editions(+edition_pointers) ·
progress(+attempts) · agora_flaws/duels/kits/posts · annotations · mistakes ·
reviews · mocks · activities` — user data is owner-scoped; community rows are
public by design (authors and topic anchors are public). Redis pub/sub
(`eduswarm:job:*`) streams job events to SSE. MemoryStore mirrors the full
interface so tests and demos run dependency-free.

## 7b. Sessions, the Reading Room, and switching universes

**Front end.** The browser app is a single-page React application described in
`docs/design/REDESIGN-5.0.md`: landing → onboarding → the study shell (Home,
Practice, Ask, Reads, Profile, with Mission, Lesson and Progress plus the
Source Library behind them). It
owns no intelligence of its own — every number it shows comes from the
endpoints above — and it degrades to a CSS poster when WebGL is unavailable.

**Token sessions.** The web app and API are on different domains, so a session
cookie is third-party and gets blocked by Safari/Firefox/Chrome — the cause of
the repeated "sign in with Google" loop. `apps/api/src/auth.ts` signs a
single-use login code at the end of OAuth; the SPA exchanges it for a
short-lived (two-hour) HMAC Bearer access token plus a rotating refresh token
(30-day server-side session row). The access token rides in the `Authorization`
header; when it expires the client refreshes once and replays the request.
Refresh tokens rotate on every use, and replaying a rotated token is treated as
theft: the whole family is revoked by bumping the user's token version. Cookies
stay as a same-origin fallback. The job stream is consumed with fetch-streaming
so the token travels in the Authorization header, never in a URL.

The Bearer lives in localStorage, so any same-origin script execution could read
it. The documented threat model therefore pairs it with a short access-token
lifetime, rotating refresh tokens with reuse detection, logout/revocation via
`tokenVersion`, a rule that tokens never enter URLs, logs or analytics, and the
web origin's security headers. The CSP is assembled (and deliberately not
guessed) in `apps/web/index.html`; the host must enable it as a response header
after verifying the policy against the deployed bundle, because inline boot
code, the Pyodide CDN worker and per-deployment API origins each need an
explicit allowance.

**Reading Room.** The former Clubs section is now a curated library of popular,
genuinely insightful *free* blogs and reading lists. `apps/api/src/resources.ts`
stores a shelf per learning universe, each resource tagged with the exact
syllabus modules of that universe, so `GET /api/resources?goal=&module=&q=`
returns a list that changes when the learner switches universe — fully dynamic.

**Topic regeneration.** A fresh topic may still fall back to the local kit when
the agent runtime is offline, so learning never stops. But a **regeneration**
(`POST /api/jobs` with `regenerate: true`) records that the learner already has
a saved kit (`hadContent`); if the runtime or LLM is unreachable, the job
*fails loudly* and keeps the existing kit byte-for-byte instead of overwriting
it with another placeholder. When the AI team comes back, regenerating produces
the full evidence-backed kit. The runtime also receives `force_research: true`
on regeneration so it re-runs research rather than replaying a cached artifact.

**Editions.** The authored chapter is an immutable baseline edition
(`authored:<topicId>:v1`). Every AI or local publication appends a new versioned
edition (parent pointer, generation mode, reading level, model, prompt version,
quality report) and moves an active-edition pointer instead of overwriting the
saved chapter. The API exposes history, per-edition reads, compare and
activate/rollback under `/api/learning/editions/...`; content reads follow the
active pointer. The web stores the same edition metadata in IndexedDB under
edition keys, so an offline rollback cannot mix one version's body with
another's metadata.

**Active universe.** `PATCH /api/me { activeGoal }` persists the learner's
universe on the account (and adds the matching goal), so switching from GATE CSE
to AI/ML survives reloads and devices. Home renders that universe's complete
syllabus; everything else — today's mission, daily challenge, insights, weekly
XP — lives on the Today's mission page.

## 8. Roadmap

- **Now:** seed Qdrant in production (`seed_knowledge.py`), add provider
  fallback models, per-subject mock blueprints.
- **Next:** group study rooms + shared mocks, flexible rubric evaluations for
  subjective answers, voice doubt input, PWA offline kits.
- **Later:** paid INR 99/199 tiers (Practice Pass / Agent Swarm Pro) with
  Razorpay UPI Autopay, HD Kokoro neural voices, forkable shared study kits,
  friends + study pods with 1:1 chat, regional-language lesson variants.

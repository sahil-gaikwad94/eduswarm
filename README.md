# EduSwarm — the multi-agent AI learning platform

EduSwarm turns exam syllabi and engineering roadmaps into an **intelligent study
operating system**: a Dean-led agent team generates evidence-gated study kits,
while a deterministic learning-intelligence engine tracks mastery, schedules
spaced reviews, plans each day, and runs timed mocks — with or without the LLM
runtime online.

**Universes:** GATE CSE (PYQ-first) · Full-stack Web Development · AI/ML Engineering.

## Why it stands out

| Pillar | What learners get |
|---|---|
| **Command center** | XP + levels, streaks, mastery map per module, ranked next actions, insights, weekly momentum, and a time-boxed *Today's Mission* |
| **Evidence-gated chapters** | LangGraph pipeline (Dean → per-section Researcher → batched Notes Author → Practice curator → independent gates → Publisher) follows the authored chapter manifest for the exhaustive complete chapter, always explained beginner-first. The API accepts legacy quick/deep values from older clients; the app offers no smaller option. Sections checkpoint as they are written, and coverage/claim-support/pedagogy gates block publication until repaired |
| **Topic regeneration + editions** | One generation type: the exhaustive complete chapter, always explained beginner-first with every term defined. The API still accepts legacy ELI5/Standard/Deep values from older clients, but the app never offers a small/mid/high choice. Every version is an immutable edition with history, compare and rollback; if the AI team is offline, the active edition is kept byte-for-byte |
| **Spaced repetition** | FSRS-5 scheduler across every saved flashcard (legacy SM-2 fields kept and migrated on first review) — Again/Hard/Good/Easy grades set the next review, and the due queue merges overdue cards with fresh ones from saved kits |
| **Adaptive practice** | IRT-lite ranking repairs repeated misses first, tuned to the learner's level |
| **Mock exams** | Timed papers with GATE negative marking (−⅓), question palette, flags, auto-filed mistakes, per-question review |
| **Community (the Agora)** | Spot-the-flaw arena with hidden answers, server-graded daily blitz, self-reported code duels, forkable shared kits, bounty Q&A posts, and per-lesson annotations |
| **Guest reverse-trial** | Anyone can read the full curated curriculum, PYQ lab, and community feed — no sign-in — and convert when they're ready to save progress |
| **Study OS** | Multi-goal tracking, diagnostic calibration, global search (Ctrl+K), achievements, weekly analytics, streaks |
| **Discover** | A finite personalized edition (For You / Following / Explore / Saved) of free reads, videos and repos matched to your goal, with account saves, follows and mutes |

## Architecture

```mermaid
flowchart LR
  Web[apps/web<br/>React + Vite] -->|REST + SSE| API[apps/api<br/>Express + Mongo/Redis]
  API -->|topic jobs, chat, plans| Runtime[services/agent-runtime<br/>FastAPI + LangGraph]
  Runtime -->|retrieval + evidence| Qdrant[(Qdrant · optional)]
  Runtime -->|SQLite FTS5 BM25| FTS[(Authored corpus<br/>299 chapters)]
  Runtime -->|generation| LLM[Your LLM provider<br/>OpenAI-compatible]
  API -.->|outage?| Fallback[Local fallback kits<br/>same contract]
```

- `apps/web`: React app with a token-driven design system (`src/design`), a
  code-rendered three.js tide system (`src/three/TideSurface.tsx` — one ocean
  in four states, amplitude driven by real learner data), a motion kit
  (`src/motion`) and the 5.0 Tide IA (`src/pages`): landing → onboarding →
  four destinations — Home (today's tide table + courses) · Practice
  (quizzes, drills, mocks, flashcards, mistake notebook) · Reads (the finite
  agent-ranked edition + in-app reader) · Profile (your shoreline) — plus a
  raised centre **Ask** button on the dock that opens the Dean chat from
  anywhere. Lesson, Today's plan, Progress, Spaces, Missions and the Source
  Library keep their routes behind those four homes. Below 1080px the
  sidebar becomes the dock: Home · Practice · Ask · Reads · Profile.
- `apps/api`: Express API — Google OAuth + signed sessions, curriculum, **question
  bank**, jobs + SSE, content/progress, **dashboard, study plans, SRS, mocks,
  doubts (three-tier: runtime RAG → direct model → curriculum), diagnostics,
  analytics, achievements**, goals, and the community API (the Agora).
- `services/agent-runtime`: FastAPI + LangGraph — checkpointed topic jobs, SQLite
  FTS5 BM25 retrieval over all 299 authored chapters (Qdrant optional), structured
  generation, evidence gating, plus doubt-solving, study-plan and Swarm Chat
  (`/v1/chat`) endpoints.
- `packages/contracts`: shared TypeScript contracts for every API shape.
- `docs/design/REDESIGN-5.0.md`: the current front-end design — the Tide
  concept, research synthesis, palette/type/motion tokens, the WebGL tide
  system, and per-screen specs.
- `infra`: Docker Compose topology + Render Blueprint (`render.yaml`).
- `services/agent-runtime/seed_knowledge.py`: seeds Qdrant with curated briefs; its opt-in, robots-aware reference mode ingests permitted public source text for every live curriculum topic.

The runtime talks to **your own OpenAI-compatible provider** (DeepSeek, Groq,
NVIDIA NIM, Together, Fireworks, Cerebras, Ollama, vLLM, OpenRouter…). Retrieval
runs on a local SQLite FTS5 index over the authored curriculum, so it works with
Qdrant entirely absent. The API stores users, sessions, jobs, reviews, mocks, and
activities in MongoDB; Redis carries cross-instance job events. Runtime graph
checkpoints use `EDUSWARM_STATE_DIR`.

## The front end

A signed-out visitor lands on a marketing page with a live 3D hero; "Start
learning free" opens sign-in, the guest link drops straight into the app, and a
signed-in learner without a goal is walked through a three-step onboarding
(name and Doddly look → universe → daily budget, target date and an optional
diagnostic). Returning learners skip both.

| Layer | Where | Notes |
|---|---|---|
| Tokens | `src/design/tokens.css` | Every colour, radius, shadow, font and duration. Light and dark are authored siblings; each universe re-tints the accent through `[data-universe]`. |
| Components | `src/design/components.css`, `src/components/primitives.tsx` | Buttons, cards, chips, fields, sheets, toasts, empty states. |
| Motion | `src/motion/primitives.tsx` | `Reveal`, `Stagger`, `PageTransition`, `NumberTicker`, `HoldButton`… every one honours `prefers-reduced-motion`. |
| 3D | `src/three/` | One WebGL context for the whole app. Stages register with the engine; the most visible one gets the canvas, the rest show a CSS poster. Rendering pauses off-screen and in background tabs, and the render scale steps down on slow high-density screens. |
| Shell | `src/app/shell/` | Sidebar, top bar, dock, command palette (Ctrl/⌘ K), avatar menu. |

`apps/web/stage-gallery.html` (dev only) renders every 3D scene in isolation.

## The intelligence engine (works offline)

`apps/api/src/intelligence.ts` is pure and provider-independent:

- **Mastery** — per-topic 0–100 from recent accuracy, completions, and recall volume.
- **FSRS-5** — flashcard stability/difficulty from Again→Easy grades, with legacy SM-2 rows migrated on first review (Again resurfaces in minutes).
- **XP/levels/streaks** — difficulty-weighted XP, 11 levels, calendar streaks.
- **Adaptive rank** — repeated misses → unseen → level-matched difficulty.
- **Study plans** — review → repair → new kit → drill → mock, fit to the daily budget
  and target-date intensity (steady/focused/sprint). The agent runtime can upgrade
  the plan when online; the deterministic plan is always the floor.
- **Mock grading** — GATE scheme (+marks / −marks/3 / 0 on skip).
- **Achievements** — 19 badges from first steps to rank material.

See [`docs/PLATFORM.md`](docs/PLATFORM.md) for the agent design, evidence gating,
mastery math, and roadmap.

## Local run

1. `cp .env.example .env`
2. `npm install`
3. `npm run dev:api` (port 4000)
4. In another terminal: `npm run dev:web` (port 5173)
5. Open `http://localhost:5173` — the landing page; pick a universe and onboarding creates your first goal. "Explore without an account" enters guest mode.

Local development defaults to `AUTH_MODE=demo`. Production requires
`AUTH_MODE=google`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`OAUTH_REDIRECT_URI`, and `SESSION_SECRET`.

**Sign-in is token-based, not cookie-based.** The web app and the API live on
different domains, so the session cookie is a *third-party* cookie that Safari,
Firefox and Chrome block — which used to bounce new phones back to Google in a
loop. The OAuth callback now redirects to the web app with a single-use
`loginCode`; the app exchanges it at `POST /api/auth/exchange` for a short-lived
(two-hour) signed Bearer access token plus a rotating refresh token, held in
localStorage and sent as an `Authorization` header. Expired access tokens are
refreshed once and the request replayed; replaying an already-rotated refresh
token revokes the family. Cookies remain a same-origin fallback; the job
stream is consumed with fetch-streaming so tokens never ride in URLs.

Optional full stack (Mongo + Redis + Qdrant + runtime):

```bash
docker compose -f infra/docker-compose.yml up --build
cd services/agent-runtime && python seed_knowledge.py   # seed curated Qdrant briefs
# Optional: index publicly accessible reference text for every curriculum topic.
# This respects each publisher's robots.txt and never stores downloaded pages in Git.
python seed_knowledge.py --fetch-references
```

## Render deployment

The repository includes `render.yaml`: API + agent runtime as web services, the
frontend as a static site, plus managed Redis/Mongo. Set the `sync: false` secret
values (MongoDB, Redis, Google, your LLM provider, Qdrant) before the first deploy.

Default URLs: `https://eduswarm-web.onrender.com`,
`https://eduswarm-api.onrender.com`, `https://eduswarm-agent.onrender.com`.
Keep `CORS_ORIGINS`, `VITE_API_URL`, `AGENT_RUNTIME_URL`, `PUBLIC_API_URL`,
`WEB_URL`, and `OAUTH_REDIRECT_URI` in sync for custom domains.

**Bring your own provider.** Set the same values on BOTH the API and the agent
runtime (`render.yaml` ships a placeholder base URL — replace it):

```bash
LLM_BASE_URL=https://api.your-provider.com/v1
LLM_API_KEY=sk-your-key
LLM_STRONG_MODEL=deepseek-chat            # lesson authoring, chat answers
LLM_FAST_MODEL=qwen-2.5-32b-instruct      # query expansion, chat planning, triage
LLM_FALLBACK_MODELS=meta-llama/llama-3.3-70b-instruct
```

The runtime is the preferred brain (it adds FTS5 grounding), but it is a
separate service: when it is asleep or erroring, the API calls your provider
directly so doubts and Swarm Chat still answer with a real model instead of
degrading silently. The legacy `OPENROUTER_*` names remain accepted as aliases.

**Provider rules enforced by the gateway** (`app/llm_gateway.py`, mirrored in
`apps/api/src/llm.ts`): OpenRouter-only fields (`reasoning`) are sent only when
the base URL actually is OpenRouter; `openrouter/free` is appended only there;
eligibility never requires OpenRouter's `pricing` metadata (which most
providers omit); and per-model capability flags are cached after the first
rejection. Against OpenRouter specifically, the chain also *discovers* live
free models from its catalogue (env hints → last-known-good → curated → newest
→ `openrouter/free`), because free-tier ids churn constantly. Failures feed a
cool-down ledger either way (404 → 6h, 402/403 → 1h, 429 → 2m, empty output →
15m), so a dead model sinks to the back instead of wasting the first attempt
of every job. Token budgets, timeouts and retries are code constants — there is
nothing model-related to tune in the dashboard.

A lesson walks up to six models within a 1,800-second budget (600s per attempt),
parses replies tolerantly (`<think>` blocks, Markdown fences, surrounding prose,
trailing commas, and truncated JSON are all recovered), and rejects a model whose
output fails the lesson shape check so the next one is tried. The API keeps the
learner's streamed job active for up to an hour before local recovery. Topic jobs use SSE (`/api/jobs/:id/events`) for live browser-facing
progress and keep-alive heartbeats. Bring your own key — the repo ships none.

## API surface

| Area | Endpoints |
|---|---|
| Session/auth | `GET /api/session`, `GET /api/me`, `PATCH /api/me`, OAuth `/auth/*` |
| Curriculum | `GET /api/curriculum/:goal`, `GET /api/quiz/catalog` (both public), `GET /api/universes`, `GET /api/resources` |
| Jobs | `POST /api/jobs`, `GET /api/jobs/:id`, SSE `GET /api/jobs/:id/events`, `GET /api/content/:jobId` |
| Learning | `GET/POST /api/learning/*`, `GET /api/learning/editions/:topicId` (+ `/:editionId`, `/compare`, `/:editionId/activate`), `GET/POST /api/practice/*`, `GET /api/practice/adaptive`, `GET/DELETE /api/mistakes`, `POST /api/mistakes/:id/repair` |
| Intelligence | `GET /api/dashboard`, `GET /api/search`, `GET/POST /api/study-plan` |
| Memory | `GET /api/flashcards/due`, `POST /api/flashcards/review` |
| Exams | `POST/GET /api/mock-exams`, `GET /api/mock-exams/:id`, `POST /api/mock-exams/:id/submit` |
| Community | `GET/POST /api/agora/flaws`, `POST /api/agora/flaws/:id/attempt`, `GET/POST /api/agora/blitz`, `GET/POST /api/agora/duels`, `GET/POST /api/agora/kits`, `GET/POST /api/agora/posts`, `GET/POST/DELETE /api/agora/annotations` |
| Growth | `POST /api/doubt`, `GET/POST /api/diagnostic`, `GET /api/analytics/weekly`, `GET /api/achievements`, goals CRUD |
| Swarm Chat | `POST/GET /api/chat/sessions`, `GET/PATCH/DELETE /api/chat/sessions/:id`, `POST /api/chat/sessions/:id/messages` (SSE stream of the Dean: consultant → tool → widget → text deltas) |
| Discover | `GET /api/discover/feed|saved|following|preferences`, `POST /refresh|explore|items/:id/save|hide|report|transform`, follows/mutes, privacy export/reset/delete; legacy `GET /api/resources` kept for compat |
| Guest access | `GET /api/learning/content/:topicId` serves the curated local kit to anonymous readers (never persisted); guests also browse the PYQ catalog, diagnostic, daily challenge, and community feed |
| Auth | `POST /api/auth/exchange` (login code → access + refresh token), `POST /api/auth/refresh` (rotate), `POST /auth/logout` (revoke), `GET /api/auth/status` |
| Ops | `GET /health`, `GET /ready`, `GET /api/metrics`, `GET /api/config/effective` (redacted) |

Runtime: `POST /v1/topic-jobs`, `GET /v1/topic-jobs/:id`, `/trace`, `/resume`,
`POST /v1/doubt-solve`, `POST /v1/study-plan`,
`POST /v1/knowledge/documents`, `GET /v1/knowledge/search`.

## Quality gates

```bash
npm test                                   # API test suite (jobs, editions, SRS, mocks, doubts, auth, community, guest reads)
npm run check:lessons                      # every curriculum topic has an authored lesson
npm run build                              # API + web production builds
npm run lint                               # strict TypeScript everywhere
cd services/agent-runtime && ALLOW_OPEN_RUNTIME=1 python -m pytest  # runtime suite
python tests/evaluation/eval_suite.py       # deterministic golden eval gates
node scripts/api-smoke.mjs                 # end-to-end API smoke (uses dist/)
docker compose -f infra/docker-compose.yml config            # topology check
```

CI (`.github/workflows/ci.yml`) runs all of the above on every push/PR.

## Security notes

- Community writes (the Agora: flaws, duels, kits, posts, blitz, annotations)
  require an account, are owner-scoped, and are rate-limited. Duel results are
  self-reported and never claim verification or XP.
- Quiz/mock correctness is derived server-side from the bank — the browser is
  never trusted. Mock answers stay server-side until submission.
- Rate limits guard jobs, community writes, refresh, and the API; learner data
  is strictly owner-scoped. Never commit `.env` files or provider credentials.

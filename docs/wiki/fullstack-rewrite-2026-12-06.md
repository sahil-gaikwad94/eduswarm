# FullStack Universe rewrite + Campfire → Agent — 2026-12-06

Baseline: GATE CSE rewrite committed and pushed 2026-12-06 at
`eduswarm@39a6934` (48 chapters, verified green). On 2026-12-06 the user
directed the same treatment for the FullStack (web-dev) universe, plus
replacing Campfire with a complete Agent chat.

## FullStack content rewrite — decided 2026-12-06

- Scope: all 83 web-dev topics in 11 modules (Engineering Foundations 3,
  Web Foundations 11, JavaScript and TypeScript 9, Design for Engineers 5,
  React Ecosystem 8, Backend with Node.js 10, Data and Persistence 7,
  Production Engineering 9, System Design 10, Advanced Frontend 6,
  Testing and Delivery 5), as of `eduswarm@39a6934`.
- Baseline audit 2026-12-06 (chief, strict-prose count): every topic
  974–1,680 words — all below the GATE post-fill floor.
- Notion source: SDE! (`4286ffce-7995-81c3-80a2-d35e6df8eb6d`) tracks are
  AdvancedBackEnd (42 numbered tutorials 01–42, index page
  `4286ffce-7995-8166-b21f-eca79ef8a434`), AdvancedFrontEnd (**blank
  folder**, verified by fetch 2026-12-06), DB & INFRA and realWorld.
  Backend/data/production/testing/system-design enrichment draws on the
  appropriate AdvancedBackEnd chapters; frontend modules enrich from the
  current files + thorough subject research (no Notion source exists).
- Structure: keep all 83 topic IDs/titles stable (tests and runtime pin
  e.g. `web-dev-backend-with-node-js-node-js-runtime`); depth lands as
  concepts/worked/practice inside existing lessons, Notion-only topics
  absorbed into closest chapters.
- Standard (post-Sprint-1.5, same as GATE after 2026-12-06): completeness,
  depth, intuition-first simple explanations, execution-verified code
  (web-dev: JS/TS/HTML/SQL only), strict-prose target ≥2,400 words/topic,
  cheat 11–13 lines, ≥5 worked, ≥5 practice items. One subagent per module,
  end-to-end per module, chief verification per wave.

## Campfire → Agent — decided 2026-12-06

- Campfire today (as of `eduswarm@39a6934`): the Discussions community page
  (`apps/web/src/pages/Discussions.tsx`, route `discussions`, nav labels in
  Dock/Sidebar/SearchPalette, campfire art/copy in Landing/Onboarding).
  A separate agent chat already exists: `SwarmChatPage`
  (`apps/web/src/pages/Chat.tsx`), `DeanChat` (`components/SwarmChat.tsx`),
  session CRUD + SSE in `apps/api/src/chat.ts` proxying runtime `/v1/chat`.
- Decision 2026-12-06: remove Campfire entirely; the Agent becomes the
  chat surface with complete general agent-chat features — persistent
  sessions (list/search/pin/rename/delete/new), streaming replies,
  file uploads attached to messages (validated, capped), tutorial sharing
  (attach a universe tutorial as chat context, incl. share-from-lesson),
  suggested prompts, copy/retry/stop where the stack supports them,
  drag-drop/paste attach, attachment preview/removal.
- Design/build sequencing: design doc first (existing theme tokens, no
  visual identity change), then API contract (attachments + tutorial
  context), then frontend build, then full verification (tests, build,
  browser check). Security: upload allowlists + size caps, owner-scoped
  attachments, text-only rendering of file content, secrets never stored.

## Outcome — 2026-12-06

All 11 FullStack modules rewritten/deepened (strict words/topic: Backend
4,171–4,732 · Data 3,221–3,419 · JS/TS 4,238–4,816 · Web Foundations
3,583–4,673 · Production 2,794–4,010 · System Design 3,417–3,969 · Testing
4,651–4,954 · React 3,738–4,298 · Eng. Foundations 4,163–4,469 · Design
3,836–4,045 · Advanced Frontend 3,757–4,418; chief audit 2026-12-06:
83/83 topics ≥2,794). Notion AdvancedBackEnd 42 absorbed into
Backend/Data/Production/System-Design/Testing; frontend modules deepened
by research (AdvancedFrontEnd blank, disclosed). One Python-corpus parser
breakage fixed chief-side 2026-12-06: a mermaid string concatenation in
`advanced-frontend.ts` rewritten as a single template literal.

Agent chat built end-to-end per `agent-chat-design-2026-12-06.md`:
Phase 1 API (attachments staging with allowlists/magic-bytes/caps,
tutorialIds server-built excerpts, regenerate, real stop-abort, runtime
fields), Phases 2+3 frontend (composer attach/drag-drop/paste, tutorial
picker, share-from-Lesson, rail pin/rename/confirm/groups, retry/copy/
stopped labelling, aria-live announcer, mobile collapsed rail), Phase 4
Campfire removal (Discussions page/routes/seeds/contracts deleted,
`discussions`→`chat` stored-page normalisation, XP freeze via dormant
store, routes 404 test-verified). Chief verification 2026-12-06:
`check:lessons` 214/214, api `tsc` clean, API tests 79/79, Python tests
72/72, web+api build pass, live HTTP checks (curriculum web=83/gate=48 via
Vite proxy, `/api/discussions` 404). Browser-driven UI check was not
possible in the agent environment (no controllable browser client);
build/lint gates stand in. Committed locally on top of `eduswarm@39a6934`;
push pending a fresh PAT (previous PAT pasted in chat, advised revoke).

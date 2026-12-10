# EduSwarm 2.0 — UI Redesign + Timeout Fix + Nav Merge (2026-12-09)

- On 2026-12-09, the user reported: the model still fails around 1m30s; too many nav options (merge Arena/Agora/Quest — all practice-focused); and ordered a complete UI redesign: better theme (no neon, no extreme saturation), great animations/motions, trendy components, modern look. The earlier Sticker Arcade preservation ruling is superseded by this instruction for visual language (product architecture unchanged).

## Design direction (principal designer call, 2026-12-09)

- **Palette:** evolved warm paper refined to calm warm neutrals — off-white `#FAF8F4` light / deep warm charcoal dark; ink stone-900; universe accents kept but desaturated ~35%; hairline stone borders; soft layered ambient shadows replacing hard offset lifts (sticker lift survives only on primary CTAs). No neon, no purple/blue gradients, anywhere.
- **Type:** Bricolage Grotesque display (tight tracking), Instrument Sans body, JetBrains Mono for data/citations; tabular numerals for stats.
- **Shape:** rounded-2xl cards, pill controls, floating mobile dock with blur; focus rings 2px accent offset.
- **Motion:** spring-eased (`cubic-bezier(0.22,1,0.36,1)`) fade+rises, staggered lists, hover lifts, page transitions, shimmer skeletons, save/pop micro-interactions; everything gated by `prefers-reduced-motion`. Framer Motion (existing dep) for layout/presence.
- **Components (shadcn-grade, hand-built on tokens, no new deps):** Button (variant/size/loading), Input/Textarea/Select, Card, Badge, Tabs, Sheet/Dialog, Toast, Skeleton, Empty, progress rails; SearchPalette elevated to a true ⌘K command palette (grouped, fuzzy, keyboard-first); slim collapsible sidebar.
- **Nav merge:** Arena + Agora + Quest collapse into ONE destination "Arena" (today's Agora page extended with quest/practice-kit entry points; single nav entry in Sidebar/Dock/SearchPalette; legacy page values boot-aliased like `library`→`discover` before).

## Timeout investigation brief (model fails ~90s)

- Inventory every timeout on the LLM paths (web `api.ts` 20s abort, Express→runtime dispatch/poll, `llm.ts` per-call/total budgets, Python gateway httpx/openai timeouts, chat/study-plan/doubt/feynman/code-verify sync endpoints, Render/vite proxy timeouts). Fix so no user-visible model request dies at ~90s: align budgets (per-call ≥180s where the provider allows), stream/heartbeat keepalives on long responses, async-job pattern for anything that can exceed ~20s, client retry-with-backoff on idempotent reads, honest progress instead of silent aborts.

## Delegation order (2026-12-09)

1. Timeout fix subagent (diagnose constants, fix end-to-end, tests).
2. Design-system + shell subagent (research trendy modern UI/component references, tokens, primitives, motion, command palette, dock/sidebar).
3. Page redesign batches (core learning pages; Discover/Sources/Chat; merged Arena).
4. Adversarial re-verification (build/lint/smoke + timeout probes).

## Outcome 2026-12-09 (same day, uncommitted on top of pushed 62df7fe)

- Timeout fix (`ses_da2e94d16ffe66VO6Rty4bs0dP`): root causes were stacked ceilings — web 20s abort on all POSTs, chat 120s turn abort + silent stream during model wait, job-dispatch window exactly 90s, 75s provider attempt caps (Python retries stacked fresh timeouts), 10–60s API→runtime fuses silently degrading. Aligned end-to-end: 180s/call, 300s chain, 300s client for model POSTs, chat `: connected` first byte + 10s heartbeats, Python deadline-shared retries. 246 API tests + 102 Python tests pass; 45s-delay probe succeeds (was abort at 20s).
- Redesign R1 (`ses_da2da15a0ffe4kscuFPfUvhYOC`): calm warm tokens (desaturated ~35%, AA-verified pairs), soft ambient shadows replacing hard lifts globally, fluid type, spring motion tokens, new Input/Textarea/Select/Badge + loading Button, collapsible slim sidebar, floating blur dock (5 items, ≥56px, safe-area), ⌘K command palette (grouped/shortcuts/fuzzy), single Arena shell entry.
- Redesign R2A (`ses_da2d3e79cffeeNIn8ubr91Kqt0`): Home/Lesson+Reader/Practice/Flashcards/Today/Mistakes/Progress/Profile/Onboarding/Landing/Book/KitGallery restyled mobile-first (360px browser-checked: no h-overflow, 44px targets, animate-rise stagger, 68ch reading measure).
- Redesign R2B (`ses_da2cc505cffevFPdU9cqdIBqzt` cancelled mid-work, completed by `ses_da2b277d9ffef7rElhysEzI6dM`): Discover/Sources/Chat restyled; Arena page merged (Challenges|Quests|Community tabs, kitSlug→Quests, visible Agora/Quest copy removed); cover stocks re-inked to tokens; stage subtitles clamp-shown on mobile.
- Verifier (`ses_da2ac8266ffeG4d8F5GmK1uRxN`): SHIP-WITH-FIXES (2 tiny doc fixes applied). npm test 246/246, API+web lint/build, pytest 102. Live probes: doubt 25s-slow → 200; chat first byte ≤35ms + heartbeats. Residuals: no screenshot QA in sandbox (pages code-read only — needs human 360px/dark pass), Render edge ceiling unfixable in code (chat mitigated by heartbeats), probes shortened (25s/12s, not full 180s), Segmented tablist semantics + dead .lift-sticker utility minor debt.
- Note: 3 full-system audit subagents from 2026-12-09 (API/web/perf, `ses_da33f8ab*`) never reported (superseded by events; security audit did report and its fixes landed in 2 rounds). Their un-surfaced findings remain an open gap — re-run audit delegation if desired.

Sources: user instruction 2026-12-09; frontend-design + chief-of-staff skills invoked by user.

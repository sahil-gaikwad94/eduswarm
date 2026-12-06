# Local pack architecture — as of 2026-12-06

Verified by reading the tree on 2026-12-06 (working tree at `/root/eduS`).

- One topic = one authored `TopicLesson` in `apps/api/src/lessons/<module>.ts`,
  spread into `TOPIC_LESSONS` in `apps/api/src/topicLessons.ts`. `buildLocalPack`
  (`apps/api/src/localPack.ts`) throws when a lesson is missing; there is no fallback essay.
- Schema (`topicLessons.ts`): `intro`, `foundations`, `concepts[]`, `worked[]`,
  `exam[]`, `cheat[]`, `recap`, optional `code`, optional `diagram` (mermaid).
  Rendered by `apps/api/src/authoredPack.ts` in that order, revision schedule last.
- Coverage gate: `apps/api/scripts/check-lesson-coverage.ts` (`npm run check:lessons`)
  requires intro/foundations ≥40 chars, ≥3 concepts (each ≥80 chars), ≥1 worked,
  ≥2 exam, ≥3 cheat lines, recap ≥40. `server.test.ts` additionally requires
  every pack cheat sheet ≥6 lines.
- Lesson standards (`docs/sprints/sprint1.5-contents-standards.md`): 1,200+ words
  per lesson (target 1,400–1,900), 6–10 concepts, 4–6 worked, ≥4 exam,
  6–9 cheat lines, runnable language-appropriate code (GATE: Python for
  algorithms, C/C++ where exam-relevant), first sentence teaches the subject.
- Hard-wired legacy topic IDs `algo-complexity`, `algo-sorting`, `algo-graphs`
  are referenced from TS tests, Python runtime tests, `flagshipKnowledge.ts`,
  `discussionSeeds.ts`, frontend defaults, and smoke scripts. Any curriculum
  restructure must preserve these IDs or update every reference.
- The Python runtime does not copy the curriculum: `services/agent-runtime/app/curriculum.py`
  parses `apps/api/src/curriculum.ts` with line regexes
  (`['Module', [` and `['Title', 'Description', 'kind', minutes]`).
  Titles/descriptions containing a straight apostrophe (`'`) silently fail to
  parse. Its `LEGACY` map mirrors `legacyGateIds` in `curriculum.ts`.
- `flagshipKnowledge.ts` and `discussionSeeds.ts` key content by topic ID;
  renaming topics requires remapping those keys to the new chapter IDs.

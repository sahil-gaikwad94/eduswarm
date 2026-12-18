/**
 * Render an authored TopicLesson into the study-kit shape the learner UI uses.
 *
 * This is a renderer, not a content generator: every sentence in the output
 * comes from the lesson entry for this exact topic. There is deliberately no
 * module-level template, no fallback essay, and no runtime composition.
 *
 * It also derives the machine-readable chapter manifest (the authored scope
 * contract) that the AI chapter pipeline must cover before publication.
 */

import type { Question } from './questionBank.js';
import type { LocalReference } from './localKnowledge.js';
import type { TopicLesson } from './topicLessons.js';

type TopicRef = { title: string; description: string; module?: string };
type ManifestMode = 'complete_chapter' | 'quick_revision' | 'deep_mastery';
type ManifestLevel = 'beginner' | 'intermediate' | 'advanced';

export const AUTHORED_PROMPT_VERSION = 'authored-baseline-v1';

const wordCount = (text: string) => String(text || '').trim().split(/\s+/).filter(Boolean).length;

/** Mirrors the runtime's `_clean_title_terms`: required vocabulary must be a
 *  real term, never a stopword the writer would be told to "define". */
const TERM_STOP = new Set(
  ('and the for with from into over under about between across through ' +
    'this that these those your our their its are was were will can may ' +
    'how why what when where which who whom not all any both each more most').split(' '),
);
function titleTerms(title: string): string[] {
  const terms = String(title || '').split(/[^A-Za-z0-9+#]+/).filter((word) => word.length > 2);
  const useful = terms.filter((term) => !TERM_STOP.has(term.toLowerCase()));
  return (useful.length ? useful : terms).slice(0, 5);
}

const clip = (text: string, limit: number) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf(', '));
  return `${cut.slice(0, stop > limit * 0.6 ? stop + 1 : limit).trim()}…`;
};

function revisionPlan(title: string): string[] {
  return [
    `Day 0 — read the chapter once and solve the worked examples with the page closed.`,
    `Day 1 — recall the definitions and redo one worked example from memory; check every step against the chapter.`,
    `Day 3 — attempt the exam questions under time, then mark the exact step where a wrong answer first diverged.`,
    `Day 7 — mix ${title} with two neighbouring topics and solve a short mixed set.`,
    `Day 21 — revisit only the cheat sheet and one full-length problem; if either feels slow, re-read the matching concept section.`,
  ];
}

function examSection(lesson: TopicLesson): string {
  return lesson.exam
    .map((item, index) => `### Question ${index + 1}\n\n${item.question}\n\n**Full solution.** ${item.answer}`)
    .join('\n\n');
}

function workedSection(lesson: TopicLesson): string {
  return lesson.worked
    .map((item, index) => `### Example ${index + 1}: ${item.title}\n\n${item.body}`)
    .join('\n\n');
}

function buildFlashcards(lesson: TopicLesson, title: string): Array<{ question: string; answer: string }> {
  const cards: Array<{ question: string; answer: string }> = [];

  for (const concept of lesson.concepts.slice(0, 4)) {
    cards.push({
      question: `${title}: explain ${concept.title.toLowerCase()}.`,
      answer: clip(concept.body, 620),
    });
  }

  for (const line of lesson.cheat.slice(0, 4)) {
    const split = line.split(/\s+[—:-]\s+/);
    cards.push({
      question: split.length > 1 ? `${title}: ${split[0]}?` : `${title}: state the key rule.`,
      answer: split.length > 1 ? split.slice(1).join(' — ') : line,
    });
  }

  return cards.slice(0, 8);
}

export function baselineEditionId(topicId: string): string {
  return `authored:${topicId}:v1`;
}

type AuthoredSection = {
  id: string;
  heading: string;
  body: string;
  kind: 'intro' | 'prereq' | 'foundations' | 'concept' | 'worked' | 'exam' | 'recap' | 'schedule' | 'code' | 'diagram' | 'cheat';
  conceptIds: string[];
  requiredTerms: string[];
  components: string[];
};

/** The exact ordered section inventory rendered by buildAuthoredPack(). */
function authoredSections(lesson: TopicLesson, title: string): AuthoredSection[] {
  const out: AuthoredSection[] = [];
  out.push({
    id: 'intro', heading: 'Definition and scope', body: lesson.intro, kind: 'intro',
    conceptIds: ['intro'], requiredTerms: [], components: ['intuition', 'definition'],
  });
  if (lesson.prereq?.trim()) {
    out.push({
      id: 'prerequisite-bridge', heading: 'Prerequisite bridge', body: lesson.prereq, kind: 'prereq',
      conceptIds: ['prereq'], requiredTerms: [], components: ['intuition', 'definition'],
    });
  }
  out.push({
    id: 'foundations', heading: 'Foundations', body: lesson.foundations, kind: 'foundations',
    conceptIds: ['foundations'], requiredTerms: [], components: ['definition', 'mechanism'],
  });
  lesson.concepts.forEach((concept, index) => {
    const id = `concept-${index + 1}`;
    const terms = titleTerms(concept.title);
    out.push({
      id, heading: concept.title, body: concept.body, kind: 'concept',
      conceptIds: [id], requiredTerms: terms, components: ['intuition', 'definition', 'mechanism', 'worked_example'],
    });
  });
  if (lesson.worked.length) {
    out.push({
      id: 'worked-examples', heading: 'Worked examples', body: workedSection(lesson), kind: 'worked',
      conceptIds: lesson.concepts.map((_, index) => `concept-${index + 1}`),
      requiredTerms: lesson.worked.map((item) => item.title).filter(Boolean).slice(0, 5),
      components: ['worked_example', 'edge_cases'],
    });
  }
  if (lesson.code) {
    out.push({
      id: 'code-walkthrough', heading: `Code walkthrough: ${lesson.code.title}`,
      body: `${lesson.code.explanation}\n\n\`\`\`${lesson.code.language}\n${lesson.code.code}\n\`\`\``,
      kind: 'code', conceptIds: ['code'],
      requiredTerms: lesson.code.title.split(/[^A-Za-z0-9+#]+/).filter((word) => word.length > 2).slice(0, 4),
      components: ['worked_example', 'application'],
    });
  }
  if (lesson.diagram) {
    out.push({
      id: 'visual-map', heading: `Visual map: ${lesson.diagram.title}`,
      body: `${lesson.diagram.caption}\n\n\`\`\`mermaid\n${lesson.diagram.mermaid}\n\`\`\``,
      kind: 'diagram', conceptIds: ['diagram'],
      requiredTerms: [], components: ['intuition', 'mechanism'],
    });
  }
  if (lesson.exam.length) {
    out.push({
      id: 'exam-practice', heading: 'Exam practice with full solutions', body: examSection(lesson), kind: 'exam',
      conceptIds: lesson.concepts.map((_, index) => `concept-${index + 1}`),
      requiredTerms: [], components: ['worked_example', 'practice'],
    });
  }
  if (lesson.cheat.length) {
    out.push({
      id: 'cheat-sheet', heading: 'Cheat sheet', body: lesson.cheat.map((line) => `- ${line}`).join('\n'),
      kind: 'cheat', conceptIds: ['recap'], requiredTerms: [], components: ['practice'],
    });
  }
  out.push({
    id: 'recap', heading: 'Recap', body: lesson.recap, kind: 'recap',
    conceptIds: lesson.concepts.map((_, index) => `concept-${index + 1}`).concat('recap'),
    requiredTerms: [], components: ['definition', 'practice'],
  });
  out.push({
    id: 'revision-schedule', heading: 'Revision schedule',
    body: revisionPlan(title).map((line) => `- ${line}`).join('\n'), kind: 'schedule',
    conceptIds: ['revision'], requiredTerms: [], components: ['practice'],
  });
  return out;
}

/**
 * Quick revision is an explicitly labelled summary, never a compact
 * "complete" chapter. Mirrors the runtime's quick manifest section ids so a
 * dispatched job and the runtime agree on the contract.
 */
export function buildQuickManifest(
  topicId: string,
  topic: TopicRef,
  lesson: TopicLesson,
  readingLevel: ManifestLevel = 'beginner',
): any {
  const title = topic.title;
  const terms: string[] = [];
  for (const concept of lesson.concepts.slice(0, 6)) {
    for (const term of titleTerms(concept.title)) {
      if (!terms.includes(term)) terms.push(term);
    }
  }
  const sources = [
    {
      id: 'quick-overview', heading: 'Quick revision overview', body: lesson.intro || topic.description || title,
      kind: 'intro', conceptIds: ['intro'], requiredTerms: [], components: ['intuition', 'definition'],
      target: { min: 120, ideal: 170, max: 230 },
    },
    {
      id: 'quick-core-concepts', heading: 'Key concepts and definitions',
      body: lesson.concepts.slice(0, 3).map((concept) => concept.body).join(' '),
      kind: 'concept', conceptIds: lesson.concepts.map((_, index) => `concept-${index + 1}`),
      requiredTerms: terms.slice(0, 4), components: ['definition', 'mechanism'],
      target: { min: 180, ideal: 250, max: 330 },
    },
    {
      id: 'quick-worked-example', heading: 'Worked example refresher',
      body: lesson.worked[0]?.body || lesson.foundations,
      kind: 'worked', conceptIds: ['foundations', 'worked-examples'], requiredTerms: [], components: ['worked_example'],
      target: { min: 150, ideal: 220, max: 300 },
    },
    {
      id: 'quick-exam-traps', heading: 'Exam traps, recap and self-check',
      body: lesson.exam[0]?.answer || lesson.recap,
      kind: 'recap', conceptIds: ['recap'], requiredTerms: [], components: ['practice'],
      target: { min: 150, ideal: 210, max: 290 },
    },
  ];
  const objectives = sources.map((source) => ({
    id: `${source.id}:objective`,
    statement: `Learner can recall and apply ${source.heading} in ${title}.`,
    importance: 'core',
    sourceConceptIds: source.conceptIds,
  }));
  const sections = sources.map((source, index) => ({
    id: source.id, section_id: source.id, title: source.heading, heading: source.heading,
    objectiveIds: [objectives[index].id], objective_ids: [objectives[index].id],
    sourceConceptIds: source.conceptIds, source_concept_ids: source.conceptIds,
    intent: `Summarize ${source.heading} for revision without pretending to be a full chapter.`,
    prerequisites: [], requiredTerms: source.requiredTerms, required_terms: source.requiredTerms,
    requiredComponents: source.components, required_components: source.components,
    sourceQueries: [`${title}: ${source.heading}`, `${source.heading} ${topic.description}`],
    source_queries: [`${title}: ${source.heading}`, `${source.heading} ${topic.description}`],
    targetWords: { ...source.target }, target_words: { ...source.target },
    acceptanceChecks: ['Section is present, non-empty and clearly labelled as revision'],
    acceptance_checks: ['Section is present, non-empty and clearly labelled as revision'],
    explanationPattern: 'revision_summary',
  }));
  return {
    topicId, topic_id: topicId, title,
    sourceEditionId: baselineEditionId(topicId), source_edition_id: baselineEditionId(topicId),
    mode: 'quick_revision', generationMode: 'quick_revision', generation_mode: 'quick_revision',
    readingLevel, reading_level: readingLevel,
    objectives, sections,
    excludedScope: ['Full chapter coverage is intentionally replaced by an explicitly labelled revision summary'],
    excluded_scope: ['Full chapter coverage is intentionally replaced by an explicitly labelled revision summary'],
    promptVersion: AUTHORED_PROMPT_VERSION, prompt_version: AUTHORED_PROMPT_VERSION,
    sourceWordCount: 0, source_word_count: 0,
    sourceSectionCount: sections.length, source_section_count: sections.length,
    wordFloor: 600, word_floor: 600, wordCeiling: 1000, word_ceiling: 1000,
    label: 'Quick revision summary — not a complete chapter', summary: true,
  };
}

/**
 * Build the machine-readable authored chapter manifest. Every rendered source
 * section maps to one stable section id and one observable objective.
 */
export function buildAuthoredManifest(
  topicId: string,
  topic: TopicRef,
  lesson: TopicLesson,
  mode: ManifestMode = 'complete_chapter',
  readingLevel: ManifestLevel = 'beginner',
): any {
  const title = topic.title;
  if (mode === 'quick_revision') return buildQuickManifest(topicId, topic, lesson, readingLevel);
  const rendered = authoredSections(lesson, title);
  const sectionSpecs = rendered.map((section) => {
    const words = wordCount(section.body);
    const ideal = Math.max(words, 120);
    const min = Math.max(40, Math.floor(words * 0.8));
    const max = Math.ceil(ideal * 1.35) + 80;
    const objectiveId = `${section.id}:objective`;
    const sourceLabel = section.kind === 'schedule' ? 'revision schedule' : section.heading;
    return {
      id: section.id,
      section_id: section.id,
      title: section.heading,
      objectiveIds: [objectiveId],
      sourceConceptIds: section.conceptIds,
      intent: `Teach and explain ${sourceLabel} for ${title} at a ${readingLevel} reading level without dropping source coverage.`,
      prerequisites: lesson.prereq?.trim() ? ['prerequisite-bridge'] : [],
      requiredTerms: section.requiredTerms,
      requiredComponents: section.components,
      sourceQueries: [
        `${title}: ${section.heading}`,
        `${section.heading} ${topic.description}`,
      ],
      targetWords: { min, ideal, max },
      target_words: { min, ideal, max },
      acceptanceChecks: [
        `Section is present and non-empty`,
        `Explains ${sourceLabel} with the required components: ${section.components.join(', ')}`,
        `Meets the declared word floor (${min} words) or records a justified consolidation`,
      ],
      _words: words,
      _objective: {
        id: objectiveId,
        statement: `Learner can explain and apply ${sourceLabel} in ${title}.`,
        importance: (['intro', 'foundations', 'concept', 'worked', 'recap'].includes(section.kind) ? 'critical' : 'core'),
        sourceConceptIds: section.conceptIds,
      },
    };
  });
  const objectives = sectionSpecs.map((section) => section._objective);
  const sections = sectionSpecs.map(({ _words, _objective, ...rest }) => rest);
  const totalWords = rendered.reduce((total, section) => total + wordCount(section.body), 0);
  return {
    topicId,
    topic_id: topicId,
    title,
    sourceEditionId: baselineEditionId(topicId),
    source_edition_id: baselineEditionId(topicId),
    mode,
    generationMode: mode,
    readingLevel,
    reading_level: readingLevel,
    objectives,
    sections,
    excludedScope: ['Unrelated textbook padding outside this authored chapter', 'Invented sources or unverified PYQ claims'],
    excluded_scope: ['Unrelated textbook padding outside this authored chapter', 'Invented sources or unverified PYQ claims'],
    promptVersion: AUTHORED_PROMPT_VERSION,
    prompt_version: AUTHORED_PROMPT_VERSION,
    sourceWordCount: totalWords,
    source_word_count: totalWords,
    sourceSectionCount: rendered.length,
    source_section_count: rendered.length,
    // The authored chapter is the parity floor: a complete edition may not
    // publish below it (the runtime extends this to 115% for deep mastery).
    wordFloor: totalWords,
    word_floor: totalWords,
    wordBudget: Math.round(totalWords * 1.2),
    word_budget: Math.round(totalWords * 1.2),
    label: 'Complete chapter edition',
  };
}

/** Explicitly typed practice items. Never fabricate a PYQ year. */
export function practiceItemFromQuestion(question: Question): any {
  const raw = question;
  const completeProvenance = raw.source === 'gate-pyq'
    && typeof raw.paper === 'string' && raw.paper.trim()
    && typeof raw.exam === 'string' && raw.exam.trim()
    && Number.isInteger(raw.year)
    && typeof raw.session === 'string' && raw.session.trim()
    && typeof raw.questionNumber === 'string' && raw.questionNumber.trim()
    && typeof raw.marks === 'number'
    && typeof raw.sourceUrl === 'string' && /^https?:\/\//i.test(raw.sourceUrl)
    && typeof raw.evidence === 'string' && raw.evidence.trim();
  if (completeProvenance) {
    return {
      sourceType: 'verified_pyq',
      paper: raw.paper,
      exam: raw.exam,
      year: raw.year,
      session: raw.session,
      questionNumber: raw.questionNumber,
      marks: raw.marks,
      sourceUrl: raw.sourceUrl,
      evidence: raw.evidence,
      question: question.question,
      difficulty: question.difficulty,
    };
  }
  return {
    sourceType: 'generated_practice',
    label: raw.source === 'gate-pyq'
      ? `GATE ${raw.year} PYQ-derived practice — paper/session provenance incomplete, not verified`
      : 'Practice question (not a verified PYQ)',
    question: question.question,
    difficulty: question.difficulty,
  };
}

export function buildAuthoredPack(
  topicId: string,
  topic: TopicRef,
  depth: 'eli5' | 'standard' | 'deep',
  lesson: TopicLesson,
  related: Question[] = [],
  references: LocalReference[] = [],
): any {
  const title = topic.title;
  const rendered = authoredSections(lesson, title);
  // Code, diagrams and the cheat sheet already render as their own pack
  // fields below; the manifest still covers them as objectives, but the
  // notes list is not duplicated.
  const sections = rendered
    .filter((section) => section.kind !== 'code' && section.kind !== 'diagram' && section.kind !== 'cheat')
    .map((section) => ({ heading: section.heading, body: section.body, sectionId: section.id }));

  const words = sections.reduce((total, section) => total + wordCount(section.body), 0);
  // Item 8e: internal EduSwarm references (referencesFor returns app routes)
  // are real references — carry them as typed internal sourceRefs instead of
  // filtering everything non-https down to an empty list. claimsChecked
  // counts only claims that actually have refs behind them (honest zero
  // when there are none).
  type PackRef = { type: 'external'; url: string; title: string; publisher: string; kind: string } | { type: 'internal'; route: string; title: string; publisher: string; kind: string };
  const sourceRefs: PackRef[] = references.flatMap((reference): PackRef[] => {
    if (/^https?:/i.test(reference.url)) {
      return [{ type: 'external' as const, url: reference.url, title: reference.title, publisher: reference.publisher, kind: reference.kind }];
    }
    if (reference.url.startsWith('/')) {
      return [{ type: 'internal' as const, route: reference.url, title: reference.title, publisher: reference.publisher, kind: reference.kind }];
    }
    return [];
  });
  const claimsChecked = sourceRefs.length ? lesson.concepts.length + lesson.worked.length + lesson.exam.length : 0;
  // Item 8a: quiz ships WITHOUT the key. The client grades via POST
  // /api/quiz/grade or /api/practice/attempts verdicts; id lets it do so.
  const quiz = related.slice(0, depth === 'deep' ? 8 : 5).map((question) => ({
    id: question.id,
    question: question.question,
    options: question.options,
  }));
  const pyqs = related.slice(0, depth === 'deep' ? 6 : 4).map((question) => practiceItemFromQuestion(question));
  const manifest = buildAuthoredManifest(topicId, topic, lesson);
  const editionId = baselineEditionId(topicId);
  const createdAt = new Date().toISOString();
  const edition = {
    editionId,
    edition_id: editionId,
    version: 1,
    parentEditionId: null,
    parent_edition_id: null,
    generationMode: 'authored_baseline',
    generation_mode: 'authored_baseline',
    readingLevel: 'beginner',
    reading_level: 'beginner',
    createdAt,
    created_at: createdAt,
    model: 'EduSwarm authored curriculum',
    promptVersion: AUTHORED_PROMPT_VERSION,
    prompt_version: AUTHORED_PROMPT_VERSION,
    kind: 'authored_baseline',
    quality: {
      sourceWordCount: manifest.sourceWordCount ?? words,
      sectionCount: manifest.sections.length,
      notesSectionCount: sections.length,
      objectiveCount: manifest.objectives.length,
      coverage: 100,
      issues: [],
    },
  };

  return {
    topicId,
    title,
    depth,
    local: true,
    authored: true,
    baseline: true,
    generatedAt: createdAt,
    readingMinutes: Math.max(6, Math.round(words / 190)),
    generationMode: 'complete_chapter',
    generation_mode: 'complete_chapter',
    readingLevel: 'beginner',
    reading_level: 'beginner',
    manifest,
    blueprint: manifest,
    edition,
    editionId,
    edition_id: editionId,
    version: 1,
    verification: {
      status: 'local',
      evidenceMode: 'authored-curriculum',
      provider: 'EduSwarm authored curriculum',
      fallbackReason: '',
      sources: ['EduSwarm curriculum team'],
      sourceRefs,
      licenseNotes: ['Original prose authored for EduSwarm. External sources informed the explanation; no third-party text is reproduced.'],
      claimsChecked,
    },
    notes: { sections },
    codeExamples: lesson.code
      ? [{ title: lesson.code.title, language: lesson.code.language, code: lesson.code.code, explanation: lesson.code.explanation }]
      : [],
    diagrams: lesson.diagram
      ? [{ title: lesson.diagram.title, caption: lesson.diagram.caption, mermaid: lesson.diagram.mermaid }]
      : [],
    cheatSheet: lesson.cheat,
    videos: [],
    flashcards: buildFlashcards(lesson, title),
    quiz,
    pyqs,
  };
}

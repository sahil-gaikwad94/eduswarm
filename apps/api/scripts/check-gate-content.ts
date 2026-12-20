/**
 * GATE CSE content gate.
 *
 * Every chapter shown in the GATE CSE catalog must read like published
 * material: substantial prose, worked examples, exam practice, and at least
 * one interactive lab whose widget kind is actually registered in the web app.
 * The script also rejects scaffolding phrases and placeholder text that make
 * a chapter feel machine-assembled.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogs } from '../src/curriculum.js';
import { lessonFor } from '../src/topicLessons.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const widgetRegistry = path.resolve(here, '../../web/src/components/widgets/LessonWidget.tsx');

const MIN_WORDS = 3000;
const MIN_CONCEPTS = 7;
const MIN_WORKED = 4;
const MIN_EXAM = 5;
const MIN_CHEAT = 8;

const BANNED: Array<[string, RegExp]> = [
  ['meta audience framing', /principal engineer|for beginners|beginners? to advanced|AI[- ]generated|as an AI|AI slop/i],
  ['audience label in body', /\b(?:from|for) (?:a )?(?:beginner|junior|senior|principal)\b/i],
  ['quick self-check label', /Quick self-check/i],
  ['lesson label', /\*\*Lesson\.\*\*/],
  ['trap variants label', /Trap variants?/i],
  ['trap list label', /(?:a|the) trap list/i],
  ['mini-example label', /Mini-example/i],
  ['definition label', /\bDefinition:/],
  ['why it matters label', /\bWhy it matters:/],
  ['edge case label', /\bEdge case:/],
  ['correct answer label', /\bCorrect answer:/],
  ['start here label', /\bStart here:/],
  ['answer trap label', /\bTrap:/],
  ['placeholder', /\b(?:TODO|TBD|FIXME|lorem ipsum)\b|\?\?\?/i],
  ['double-escaped LaTeX', /\\\\[A-Za-z]/],
];

const registrySource = fs.readFileSync(widgetRegistry, 'utf8');
const knownKinds = new Set([...registrySource.matchAll(/case '([a-z0-9]+)':/g)].map((m) => m[1]));

const topics = catalogs['gate-cs'];
if (!topics?.length) {
  console.error('FAIL: gate-cs catalog is empty or missing.');
  process.exit(1);
}

let failures = 0;
const fail = (id: string, message: string) => {
  failures += 1;
  console.error(`FAIL ${id}: ${message}`);
};

let totalWords = 0;
let totalLabs = 0;
let minWords = Infinity;
let minWordId = '';
let subjects = new Set<string>();

for (const topic of topics) {
  const lesson = lessonFor(topic.id);
  if (!lesson) {
    fail(topic.id, 'lesson is missing');
    continue;
  }
  subjects.add(topic.subject);

  const prose = [
    lesson.intro,
    lesson.foundations,
    ...lesson.concepts.map((c) => `${c.title} ${c.body}`),
    ...lesson.worked.map((w) => `${w.title} ${w.body}`),
    ...lesson.exam.map((e) => `${e.question} ${e.answer}`),
    ...lesson.cheat,
    lesson.recap,
  ].join('\n');

  const words = prose.split(/\s+/).filter(Boolean).length;
  totalWords += words;
  if (words < minWords) {
    minWords = words;
    minWordId = topic.id;
  }
  if (words < MIN_WORDS) fail(topic.id, `too short: ${words} words (minimum ${MIN_WORDS})`);

  if (!lesson.intro || lesson.intro.trim().length < 100) fail(topic.id, 'intro is missing or too short');
  if (!lesson.foundations || lesson.foundations.trim().length < 100) fail(topic.id, 'foundations is missing or too short');
  if (!lesson.recap || lesson.recap.trim().length < 100) fail(topic.id, 'recap is missing or too short');
  if (lesson.concepts.length < MIN_CONCEPTS) fail(topic.id, `too few concepts: ${lesson.concepts.length} (minimum ${MIN_CONCEPTS})`);
  if (lesson.worked.length < MIN_WORKED) fail(topic.id, `too few worked examples: ${lesson.worked.length} (minimum ${MIN_WORKED})`);
  if (lesson.exam.length < MIN_EXAM) fail(topic.id, `too few exam questions: ${lesson.exam.length} (minimum ${MIN_EXAM})`);
  if (lesson.cheat.length < MIN_CHEAT) fail(topic.id, `cheat sheet too thin: ${lesson.cheat.length} lines (minimum ${MIN_CHEAT})`);

  const seenTitles = new Set<string>();
  for (const concept of lesson.concepts) {
    if (!concept.title?.trim()) fail(topic.id, 'concept with empty title');
    else if (seenTitles.has(concept.title)) fail(topic.id, `duplicate concept title: ${concept.title}`);
    else seenTitles.add(concept.title);
    if (!concept.body || concept.body.trim().length < 100) fail(topic.id, `concept "${concept.title}" is too short`);
  }
  for (const item of lesson.exam) {
    if (!item.question?.trim()) fail(topic.id, 'exam question is empty');
    if (!item.answer?.trim()) fail(topic.id, 'exam answer is empty');
  }
  for (const item of lesson.worked) {
    if (!item.title?.trim() || !item.body?.trim()) fail(topic.id, 'worked example is incomplete');
  }

  for (const [label, pattern] of BANNED) {
    const match = prose.match(pattern);
    if (match) fail(topic.id, `${label}: "${match[0]}"`);
  }

  const fences = [...prose.matchAll(/```widget\s*\n([\s\S]*?)\n```/g)];
  const openingFences = (prose.match(/```widget/g) ?? []).length;
  const closingFences = (prose.match(/```/g) ?? []).length;
  if (openingFences !== fences.length) fail(topic.id, `malformed widget fence: ${openingFences} openings, ${fences.length} parsed`);
  if (closingFences % 2 !== 0) fail(topic.id, 'unbalanced code fence');
  if (fences.length === 0) fail(topic.id, 'no interactive lab in the chapter');

  const kinds = new Set<string>();
  for (const fence of fences) {
    let spec: { kind?: string };
    try {
      spec = JSON.parse(fence[1]);
    } catch {
      fail(topic.id, `widget JSON does not parse: ${fence[1].slice(0, 80).replace(/\s+/g, ' ')}`);
      continue;
    }
    if (!spec.kind) {
      fail(topic.id, 'widget spec has no kind');
      continue;
    }
    kinds.add(spec.kind);
    if (!knownKinds.has(spec.kind)) fail(topic.id, `widget kind "${spec.kind}" is not registered in LessonWidget.tsx`);
  }
  totalLabs += fences.length;
  if (kinds.size === 0) fail(topic.id, 'no valid widget kinds in the chapter');
}

console.log(`GATE CSE chapters: ${topics.length}`);
console.log(`total words:       ${totalWords}`);
console.log(`interactive labs:  ${totalLabs}`);
console.log(`shortest chapter:  ${minWords} words (${minWordId})`);
console.log(`registered kinds:  ${knownKinds.size}`);
console.log(`content failures:  ${failures}`);

if (failures) {
  console.error('\nGATE CONTENT CHECK FAILED.');
  process.exit(1);
}
console.log('GATE content check passed.');

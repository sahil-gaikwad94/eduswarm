/**
 * Chapter bodies are authored as dense prose: one paragraph per idea, all the
 * way down. Read on a screen that is a wall of text — every section looks the
 * same, nothing is scannable, and the only landmark is the heading.
 *
 * `studyBlocks` turns that prose into typed blocks without inventing a word of
 * it: sentences are split, the opening is promoted to a lead, exam/note/trap
 * markers become callouts, "for example" sentences become example cards and
 * ordinal runs become numbered points. Authored markdown (headings, lists,
 * quotes, tables, code) is left alone: it is already structured, so the caller
 * falls back to RichText.
 */

export type StudyBlock =
  | { kind: 'lead'; text: string }
  | { kind: 'para'; text: string }
  | { kind: 'callout'; tone: 'note' | 'exam' | 'trap'; label: string; text: string }
  | { kind: 'example'; text: string }
  | { kind: 'points'; items: string[] };

/** "e.g." and friends must not end a sentence. */
const ABBREV = /(?:^|\s)(?:e\.g|i\.e|etc|vs|cf|resp|approx|Eq|Fig|No|Dr|Mr|Ms|St)\.$/i;

/** Sentences that start with one of these become callouts. */
const MARKERS: Array<{ re: RegExp; tone: 'note' | 'exam' | 'trap'; label: string }> = [
  { re: /^(?:common mistake|common trap|pitfall|gotcha|watch out|careful)\s*[:,—-]?\s*/i, tone: 'trap', label: 'Watch out' },
  { re: /^(?:exam tip|for the exam|in the exam|gate loves|exam)\s*[:,—-]?\s*/i, tone: 'exam', label: 'Exam tip' },
  { re: /^(?:note|remember|keep in mind|rule of thumb|key idea)\s*[:,—-]?\s*/i, tone: 'note', label: 'Note' },
];

const EXAMPLE = /^(?:for example|for instance|e\.g\.|example|say|consider)\b[\s,:—-]/i;

/** Ordinal openers that mark a run of steps. */
const ORDINAL = /^(?:first|second|third|fourth|finally|next|then)\b/i;

const MARKDOWN_BLOCK = /^(?:#{1,6}\s|\s*[-*•]\s|\s*\d+[.)]\s|>|\||```)/m;

/** True when the body already carries authored structure. */
export function hasAuthoredBlocks(body: string): boolean {
  return MARKDOWN_BLOCK.test(String(body || '').replace(/\r/g, ''));
}

export function splitSentences(body: string): string[] {
  const text = String(body || '').replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    // Sentence boundaries never live inside math: \cdot, decimals, or a
    // period at the end of a formula must not cut a formula in half.
    if (char === '\\' && text[i + 1] === '$') { i += 1; continue; }
    if (char === '$') {
      if (text[i + 1] === '$') {
        const close = text.indexOf('$$', i + 2);
        if (close > i) { i = close + 1; continue; }
      } else {
        let j = i + 1;
        while (j < text.length) {
          if (text[j] === '\\' && text[j + 1] === '$') { j += 2; continue; }
          if (text[j] === '$') break;
          j += 1;
        }
        if (j < text.length) { i = j; continue; }
      }
    }
    if (char !== '.' && char !== '!' && char !== '?') continue;
    const next = text[i + 1];
    if (next && !/\s/.test(next)) continue;
    const chunk = text.slice(start, i + 1).trim();
    if (!chunk) { start = i + 1; continue; }
    if (ABBREV.test(chunk)) continue;
    out.push(chunk);
    start = i + 1;
  }
  const tail = text.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

/**
 * The thing being defined leads its sentence ("A set is…", "The power set P(A)
 * is…"). Bolding just that phrase gives the eye a landing point every couple of
 * lines, and it is the author's own wording — nothing is added.
 */
const NOT_A_SUBJECT = /\b(which|that|those|these|there|they|them|it|we|you|order|case|reason|result|point|answer)\b/i;

function emphasize(sentence: string): string {
  if (sentence.includes('**')) return sentence;
  const led = sentence.match(/^(A|An|The)\s+([A-Za-z][\w()\-−']{0,20}(?:\s[A-Za-z][\w()\-−']{0,20}){0,2})\s+(?:is|are|means|denotes|refers to)\s/);
  if (led && NOT_A_SUBJECT.test(led[2])) return sentence;
  if (led) {
    const subject = `${led[1]} ${led[2]}`;
    return `**${subject}**${sentence.slice(subject.length)}`;
  }
  const proper = sentence.match(/^([A-Z][\w()\-]{1,28})\s+(?:is|are|means|denotes)\s/);
  if (proper) return `**${proper[1]}**${sentence.slice(proper[1].length)}`;
  return sentence;
}

/**
 * Blocks for one section, or `null` when the body is authored markdown and
 * should go through RichText untouched.
 */
export function studyBlocks(body: string): StudyBlock[] | null {
  const source = String(body || '').replace(/\r/g, '').trim();
  if (!source) return null;
  if (hasAuthoredBlocks(source)) return null;

  const sentences = splitSentences(source);
  if (sentences.length < 3) return null;

  const blocks: StudyBlock[] = [];
  let run: string[] = [];
  let runWords = 0;
  let leadDone = false;

  const flush = () => {
    if (!run.length) return;
    const text = run.map(emphasize).join(' ');
    if (!leadDone) {
      blocks.push({ kind: 'lead', text });
      leadDone = true;
    } else {
      blocks.push({ kind: 'para', text });
    }
    run = [];
    runWords = 0;
  };

  let i = 0;
  while (i < sentences.length) {
    const sentence = sentences[i];

    // A run of ordinal sentences ("First…, Second…, Finally…") is a procedure.
    if (ORDINAL.test(sentence)) {
      let end = i;
      while (end < sentences.length && (end === i || ORDINAL.test(sentences[end]))) end += 1;
      if (end - i >= 2) {
        flush();
        const items = sentences.slice(i, end).map((item) => emphasize(item.replace(/^(?:first|second|third|fourth|finally|next|then)\b[\s,:—-]*/i, '')));
        blocks.push({ kind: 'points', items });
        i = end;
        continue;
      }
    }

    const marker = MARKERS.find((entry) => entry.re.test(sentence));
    if (marker) {
      flush();
      blocks.push({ kind: 'callout', tone: marker.tone, label: marker.label, text: emphasize(sentence.replace(marker.re, '')) });
      i += 1;
      continue;
    }

    if (EXAMPLE.test(sentence)) {
      flush();
      // An example that spills into the next sentence stays together.
      const next = sentences[i + 1];
      const text = next && next.length < 180 && !MARKERS.some((entry) => entry.re.test(next))
        ? `${sentence} ${next}`
        : sentence;
      blocks.push({ kind: 'example', text: emphasize(text) });
      i += next && text.length > sentence.length ? 2 : 1;
      continue;
    }

    // Paragraphs breathe: at most three sentences and ~70 words.
    if (runWords + words(sentence) > 70 && run.length >= 2) flush();
    run.push(sentence);
    runWords += words(sentence);
    if (run.length >= 3) flush();
    i += 1;
  }
  flush();

  // Nothing but one long paragraph? Force it into readable chunks.
  if (blocks.length === 1 && blocks[0].kind === 'lead' && words(blocks[0].text) > 90) {
    const chunks: StudyBlock[] = [];
    let buffer: string[] = [];
    let count = 0;
    sentences.forEach((sentence) => {
      buffer.push(sentence);
      count += words(sentence);
      if (count > 45) {
        chunks.push({ kind: chunks.length ? 'para' : 'lead', text: buffer.map(emphasize).join(' ') });
        buffer = [];
        count = 0;
      }
    });
    if (buffer.length) chunks.push({ kind: 'para', text: buffer.map(emphasize).join(' ') });
    return chunks;
  }

  return blocks.length >= 2 ? blocks : null;
}

/**
 * The bolded subjects of a section — its working vocabulary. Used for the
 * chips under a section heading and for the "check yourself" row, so both read
 * from the same words the reader just met.
 */
export function sectionTerms(body: string, limit = 6): string[] {
  const blocks = studyBlocks(body);
  const text = blocks
    ? blocks.map((block) => (block.kind === 'points' ? block.items.join(' ') : block.text)).join(' ')
    : String(body || '');
  const found = [...text.matchAll(/\*\*([^*\n]{2,42})\*\*/g)].map((match) => match[1].trim());
  return [...new Set(found)].slice(0, limit);
}

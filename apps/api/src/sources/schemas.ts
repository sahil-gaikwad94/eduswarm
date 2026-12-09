/**
 * EduSwarm 2.0 Part II — Learn From Anything: shared types, budgets and
 * transform-output validation. Models never own state: every transform
 * artifact is schema-validated and every claimRef must resolve to a
 * retrieved chunk anchor before it may be published as ready.
 */
import { sanitizeText } from '../discovery/schemas.js';

export const SOURCES_WORKFLOW_VERSION = 'sources-v1';
export const SOURCES_PROMPT_VERSION = 'prompt-sources-v1';
export const MAX_JOB_MS_IMPORT = 120_000;
export const MAX_JOB_MS_TRANSFORM = 90_000;
export const MAX_LLM_CALLS = 2;
export const MAX_CHUNKS_RETRIEVED = 12;
export const MAX_ARTIFACT_BYTES = 200_000;
export const MAX_ATTEMPTS = 3;
/** Lexical relevance floor for ask-source abstention (see retrieval.ts). */
export const RELEVANCE_FLOOR = 2;
export const TRANSFORM_READY_DEDUPE_MS = 24 * 60 * 60 * 1000;
export const TRANSFORM_NEEDS_ATTENTION_DEDUPE_MS = 5 * 60 * 1000;

export type SourceKind =
  | 'web' | 'pdf' | 'docx' | 'pptx' | 'markdown' | 'text' | 'code' | 'image' | 'repo' | 'video' | 'arxiv';

export type SourceStatus =
  | 'created' | 'validating' | 'queued' | 'fetching' | 'extracting' | 'normalizing' | 'indexing'
  | 'ready' | 'needs_attention' | 'failed' | 'cancelled' | 'deleting' | 'deleted';

export type SourceCoverage = {
  pages?: number;
  pagesWithText?: number;
  charsPerPageEst?: number;
  sections?: number;
  chunks?: number;
  hasTranscript?: boolean;
  truncated?: boolean;
  [key: string]: unknown;
};

export type StoredSource = {
  id: string;
  ownerId: string;
  kind: SourceKind;
  /** Per-owner identity for dedupe (canonical URL / sha256 / repo / videoId / arXiv id). */
  identityKey: string;
  canonicalUrl?: string;
  title: string;
  status: SourceStatus;
  currentVersionId?: string;
  failureClass?: string;
  failureReason?: string;
  warnings: string[];
  metadata: Record<string, unknown>;
  etag?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
};

export type StoredSourceVersion = {
  id: string;
  sourceId: string;
  ownerId: string;
  versionNumber: number;
  contentHash: string;
  mime: string;
  sizeBytes: number;
  storageKey?: string;
  extractedKey?: string;
  etag?: string;
  coverage?: SourceCoverage;
  warnings?: string[];
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type SectionLocator = {
  headingPath?: string[];
  paragraphIndex?: number;
  page?: number;
  /** Alias of `page` for PDF sections (kept alongside the legacy field). */
  pdf_page?: number;
  slide?: number;
  part?: string;
  lineStart?: number;
  lineEnd?: number;
  filePath?: string;
  startSec?: number;
};

/** One extracted section (pre-chunking). `kind` drives chunk sizing. */
export type SectionDraft = {
  title: string;
  text: string;
  locator: SectionLocator;
  kind?: 'prose' | 'code' | 'table';
};

export type StoredSection = SectionDraft & {
  id: string;
  sourceId: string;
  ownerId: string;
  versionId: string;
  index: number;
  createdAt: string;
};

export type StoredChunk = {
  id: string;
  sourceId: string;
  ownerId: string;
  versionId: string;
  index: number;
  text: string;
  locator: SectionLocator;
  sectionPath: string[];
  sectionIndex: number;
  prevId?: string;
  nextId?: string;
  tokenEst: number;
  hash: string;
  createdAt: string;
};

export type SourceJobKind = 'import' | 'transform' | 'ask';
export type SourceJobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export type StoredSourceJob = {
  id: string;
  ownerId: string;
  kind: SourceJobKind;
  status: SourceJobStatus;
  stage?: string;
  sourceId?: string;
  sourceVersionId?: string;
  artifactId?: string;
  transformType?: string;
  attempt: number;
  leaseOwner?: string;
  leaseExpiresAt?: string;
  fencingToken: number;
  idempotencyKey?: string;
  payload: Record<string, unknown>;
  errorCode?: string;
  retryable?: boolean;
  transitions: Array<{ stage: string; status: string; at: string }>;
  createdAt: string;
  updatedAt: string;
};

export type StoredLearningAttempt = {
  id: string;
  ownerId: string;
  artifactId: string;
  kind: 'quiz' | 'flashcards';
  score: number;
  total: number;
  results: Array<Record<string, unknown>>;
  createdAt: string;
};

export type ArtifactMode = 'source_faithful' | 'tutor' | 'synthesis';

export const TRANSFORM_TYPES = [
  'explain', 'lesson', 'brief', 'repoTour', 'videoGuide', 'conceptMap',
  'quiz', 'flashcards', 'challenge', 'compare', 'experiment', 'ask',
] as const;
export type TransformType = (typeof TRANSFORM_TYPES)[number];

export const TRANSFORM_MODES: Record<string, ArtifactMode> = {
  explain: 'source_faithful',
  brief: 'source_faithful',
  repoTour: 'source_faithful',
  videoGuide: 'source_faithful',
  conceptMap: 'source_faithful',
  quiz: 'source_faithful',
  flashcards: 'source_faithful',
  experiment: 'source_faithful',
  lesson: 'tutor',
  challenge: 'tutor',
  compare: 'synthesis',
  ask: 'source_faithful',
};

export const VISUAL_MODELS = ['simulation', 'chart', 'diagram', 'graph', 'timeline'] as const;
export const EXPERIMENT_CONTROL_KINDS = ['slider', 'toggle', 'select', 'stepper'] as const;

export type ExperimentSpec = {
  controls: Array<{ id: string; kind: string; label: string; min?: number; max?: number; step?: number }>;
  visualModel: string;
  initialState: Record<string, string | number | boolean>;
  transitions: Array<{ controlId: string; when?: string; effect: string }>;
  observations: string[];
  assessment: string;
};

export const ID_PATTERN = /^[A-Za-z0-9:_-]{1,128}$/;
export function isValidId(value: unknown): value is string {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

export function cleanText(value: unknown, maxLength: number): string {
  return sanitizeText(value, maxLength);
}

/** Remove control characters (except tab/newline) from extracted text. */
export function sanitizeExtractedText(text: string): string {
  return String(text || '')
    .replace(/ /g, ' ')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function encodeCursor(payload: { createdAt: string; id: string }): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}
export function decodeCursor(raw: string | undefined | null): { createdAt: string; id: string } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(String(raw), 'base64url').toString('utf8'));
    if (typeof parsed?.createdAt === 'string' && typeof parsed?.id === 'string') {
      return { createdAt: parsed.createdAt.slice(0, 64), id: parsed.id.slice(0, 128) };
    }
  } catch { /* invalid cursor */ }
  return null;
}

// ------------------------------------------------------- transform validation

export type ValidationResult = { ok: boolean; issues: string[]; content?: Record<string, unknown> };

function str(value: unknown, max: number): string {
  return typeof value === 'string' ? cleanText(value, max) : '';
}
function refsOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}
function checkRefs(refs: string[], allowed: Set<string>, issues: string[], where: string, requireAny = true): string[] {
  if (requireAny && !refs.length) issues.push(`${where}: at least one claimRef is required`);
  const bad = refs.filter((r) => !allowed.has(r));
  if (bad.length) issues.push(`${where}: claimRefs not in retrieved anchors: ${bad.slice(0, 3).join(', ')}`);
  return refs.filter((r) => allowed.has(r));
}
function unknownKeys(obj: Record<string, unknown>, allowed: string[], issues: string[], where: string) {
  for (const k of Object.keys(obj)) if (!allowed.includes(k)) issues.push(`${where}: unknown key "${k}"`);
}

const BLOCK_TYPES = new Set(['explain', 'lesson', 'brief', 'repoTour', 'videoGuide', 'compare']);

/**
 * Validate + sanitize one LLM transform payload. `allowed` is the exact set
 * of chunk anchors the model was shown; any other claimRef fails validation.
 */
export function validateTransformContent(
  type: string,
  parsed: unknown,
  allowed: Set<string>,
  opts: { requireRefs?: boolean } = {},
): ValidationResult {
  const issues: string[] = [];
  const requireRefs = opts.requireRefs !== false;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, issues: ['output is not a JSON object'] };
  }
  const root = parsed as Record<string, unknown>;
  const title = str(root.title, 200);
  if (title.length < 3) issues.push('title is missing or too short');
  const bytes = Buffer.byteLength(JSON.stringify(root), 'utf8');
  if (bytes > MAX_ARTIFACT_BYTES) issues.push(`artifact exceeds ${MAX_ARTIFACT_BYTES} bytes`);
  const content: Record<string, unknown> = { title };

  if (BLOCK_TYPES.has(type)) {
    const blocksRaw = Array.isArray(root.blocks) ? root.blocks : [];
    if (!blocksRaw.length || blocksRaw.length > 12) issues.push('blocks must contain 1-12 items');
    const blocks: Array<Record<string, unknown>> = [];
    blocksRaw.forEach((b, i) => {
      if (!b || typeof b !== 'object') { issues.push(`blocks[${i}] is not an object`); return; }
      const blk = b as Record<string, unknown>;
      const text = str(blk.text, 2000);
      if (text.length < 10) issues.push(`blocks[${i}].text is too short`);
      const refs = checkRefs(refsOf(blk.claimRefs), allowed, issues, `blocks[${i}]`, requireRefs);
      blocks.push({ text, claimRefs: refs });
    });
    content.blocks = blocks;
    if (typeof root.summary === 'string') content.summary = str(root.summary, 2000);
  } else if (type === 'quiz') {
    const qs = Array.isArray(root.questions) ? root.questions : [];
    if (qs.length < 4) issues.push('quiz needs at least 4 questions');
    if (qs.length > 20) issues.push('quiz has more than 20 questions');
    const questions: Array<Record<string, unknown>> = [];
    const seenIds = new Set<string>();
    qs.forEach((q, i) => {
      if (!q || typeof q !== 'object') { issues.push(`questions[${i}] is not an object`); return; }
      const qu = q as Record<string, unknown>;
      const id = str(qu.id, 80) || `q${i + 1}`;
      if (seenIds.has(id)) issues.push(`questions[${i}].id is duplicated`);
      seenIds.add(id);
      const prompt = str(qu.prompt, 600);
      if (prompt.length < 5) issues.push(`questions[${i}].prompt is too short`);
      const options = (Array.isArray(qu.options) ? qu.options : []).map((o) => str(o, 300));
      if (options.length < 2 || options.length > 6 || options.some((o) => !o)) issues.push(`questions[${i}] needs 2-6 non-empty options`);
      const ci = qu.correctIndex;
      if (typeof ci !== 'number' || !Number.isInteger(ci) || ci < 0 || ci >= options.length) issues.push(`questions[${i}].correctIndex is invalid`);
      const refs = checkRefs(refsOf(qu.claimRefs), allowed, issues, `questions[${i}]`, requireRefs);
      questions.push({ id, prompt, options, correctIndex: ci, claimRefs: refs });
    });
    content.questions = questions;
  } else if (type === 'flashcards') {
    const cardsRaw = Array.isArray(root.cards) ? root.cards : [];
    if (!cardsRaw.length || cardsRaw.length > 50) issues.push('cards must contain 1-50 items');
    const cards: Array<Record<string, unknown>> = [];
    cardsRaw.forEach((c, i) => {
      if (!c || typeof c !== 'object') { issues.push(`cards[${i}] is not an object`); return; }
      const ca = c as Record<string, unknown>;
      const front = str(ca.front, 600);
      const back = str(ca.back, 1200);
      if (!front || !back) issues.push(`cards[${i}] needs front and back`);
      const refs = checkRefs(refsOf(ca.claimRefs), allowed, issues, `cards[${i}]`, requireRefs);
      cards.push({ front, back, claimRefs: refs });
    });
    content.cards = cards;
  } else if (type === 'conceptMap') {
    const nodesRaw = Array.isArray(root.nodes) ? root.nodes : [];
    if (nodesRaw.length < 2 || nodesRaw.length > 40) issues.push('nodes must contain 2-40 items');
    const nodeIds = new Set<string>();
    const nodes: Array<Record<string, unknown>> = [];
    nodesRaw.forEach((n, i) => {
      if (!n || typeof n !== 'object') { issues.push(`nodes[${i}] is not an object`); return; }
      const nd = n as Record<string, unknown>;
      const id = str(nd.id, 80);
      const label = str(nd.label, 160);
      if (!id || !label) issues.push(`nodes[${i}] needs id and label`);
      if (id && nodeIds.has(id)) issues.push(`nodes[${i}].id is duplicated`);
      if (id) nodeIds.add(id);
      nodes.push({ id, label });
    });
    const edgesRaw = Array.isArray(root.edges) ? root.edges : [];
    if (!edgesRaw.length || edgesRaw.length > 60) issues.push('edges must contain 1-60 items');
    const edges: Array<Record<string, unknown>> = [];
    edgesRaw.forEach((e, i) => {
      if (!e || typeof e !== 'object') { issues.push(`edges[${i}] is not an object`); return; }
      const ed = e as Record<string, unknown>;
      const from = str(ed.from, 80);
      const to = str(ed.to, 80);
      if (!nodeIds.has(from) || !nodeIds.has(to)) issues.push(`edges[${i}] endpoints must be node ids`);
      const refs = checkRefs(refsOf(ed.claimRefs), allowed, issues, `edges[${i}]`, requireRefs);
      edges.push({ from, to, ...(typeof ed.label === 'string' ? { label: str(ed.label, 160) } : {}), claimRefs: refs });
    });
    content.nodes = nodes;
    content.edges = edges;
  } else if (type === 'challenge') {
    const stepsRaw = Array.isArray(root.steps) ? root.steps : [];
    if (!stepsRaw.length || stepsRaw.length > 12) issues.push('steps must contain 1-12 items');
    const steps: Array<Record<string, unknown>> = [];
    stepsRaw.forEach((s, i) => {
      if (!s || typeof s !== 'object') { issues.push(`steps[${i}] is not an object`); return; }
      const st = s as Record<string, unknown>;
      const text = str(st.text, 1500);
      if (text.length < 5) issues.push(`steps[${i}].text is too short`);
      const refs = checkRefs(refsOf(st.claimRefs), allowed, issues, `steps[${i}]`, requireRefs);
      steps.push({ text, claimRefs: refs });
    });
    content.steps = steps;
    if (typeof root.summary === 'string') content.summary = str(root.summary, 2000);
  } else if (type === 'experiment') {
    const specRaw = (root.spec && typeof root.spec === 'object' && !Array.isArray(root.spec)) ? root.spec as Record<string, unknown> : null;
    if (!specRaw) {
      issues.push('spec is required');
    } else {
      unknownKeys(specRaw, ['controls', 'visualModel', 'initialState', 'transitions', 'observations', 'assessment'], issues, 'spec');
      const controlsRaw = Array.isArray(specRaw.controls) ? specRaw.controls : [];
      if (!controlsRaw.length || controlsRaw.length > 12) issues.push('spec.controls must contain 1-12 items');
      const controlIds = new Set<string>();
      const controls: Array<Record<string, unknown>> = [];
      controlsRaw.forEach((c, i) => {
        if (!c || typeof c !== 'object' || Array.isArray(c)) { issues.push(`spec.controls[${i}] is not an object`); return; }
        const ct = c as Record<string, unknown>;
        unknownKeys(ct, ['id', 'kind', 'label', 'min', 'max', 'step'], issues, `spec.controls[${i}]`);
        const id = str(ct.id, 80);
        const label = str(ct.label, 160);
        const kind = str(ct.kind, 40);
        if (!id || !label) issues.push(`spec.controls[${i}] needs id and label`);
        if (!(EXPERIMENT_CONTROL_KINDS as readonly string[]).includes(kind)) issues.push(`spec.controls[${i}].kind is not allowed`);
        if (id) controlIds.add(id);
        const out: Record<string, unknown> = { id, kind, label };
        for (const k of ['min', 'max', 'step'] as const) {
          if (ct[k] !== undefined) {
            if (typeof ct[k] !== 'number' || !Number.isFinite(ct[k] as number)) issues.push(`spec.controls[${i}].${k} must be a number`);
            else out[k] = ct[k];
          }
        }
        controls.push(out);
      });
      const visualModel = str(specRaw.visualModel, 40);
      if (!(VISUAL_MODELS as readonly string[]).includes(visualModel)) issues.push(`spec.visualModel must be one of ${VISUAL_MODELS.join(', ')}`);
      const initRaw = (specRaw.initialState && typeof specRaw.initialState === 'object' && !Array.isArray(specRaw.initialState)) ? specRaw.initialState as Record<string, unknown> : null;
      const initialState: Record<string, string | number | boolean> = {};
      if (!initRaw) issues.push('spec.initialState must be an object');
      else {
        const keys = Object.keys(initRaw);
        if (keys.length > 20) issues.push('spec.initialState has too many keys');
        for (const k of keys) {
          const v = initRaw[k];
          if (typeof v === 'string') initialState[k] = cleanText(v, 200);
          else if (typeof v === 'number' && Number.isFinite(v)) initialState[k] = v;
          else if (typeof v === 'boolean') initialState[k] = v;
          else issues.push(`spec.initialState.${k} must be a string, number or boolean (no code/nested values)`);
        }
      }
      const transRaw = Array.isArray(specRaw.transitions) ? specRaw.transitions : [];
      if (!transRaw.length || transRaw.length > 20) issues.push('spec.transitions must contain 1-20 items');
      const transitions: Array<Record<string, unknown>> = [];
      transRaw.forEach((t, i) => {
        if (!t || typeof t !== 'object' || Array.isArray(t)) { issues.push(`spec.transitions[${i}] is not an object`); return; }
        const tr = t as Record<string, unknown>;
        unknownKeys(tr, ['controlId', 'when', 'effect'], issues, `spec.transitions[${i}]`);
        const controlId = str(tr.controlId, 80);
        if (!controlIds.has(controlId)) issues.push(`spec.transitions[${i}].controlId is not a control`);
        const effect = str(tr.effect, 500);
        if (effect.length < 3) issues.push(`spec.transitions[${i}].effect is too short`);
        transitions.push({ controlId, ...(tr.when !== undefined ? { when: str(tr.when, 200) } : {}), effect });
      });
      const observations = (Array.isArray(specRaw.observations) ? specRaw.observations : []).map((o) => str(o, 500)).filter(Boolean);
      if (!observations.length) issues.push('spec.observations needs at least one item');
      const assessment = str(specRaw.assessment, 1000);
      if (assessment.length < 10) issues.push('spec.assessment is too short');
      content.spec = { controls, visualModel, initialState, transitions, observations, assessment };
    }
    const refs = checkRefs(refsOf(root.claimRefs), allowed, issues, 'experiment', requireRefs);
    if (root.spec) content.claimRefs = refs;
    if (typeof root.summary === 'string') content.summary = str(root.summary, 2000);
  } else if (type === 'ask') {
    const answer = str(root.answer, 4000);
    if (answer.length < 10) issues.push('answer is too short');
    const refs = checkRefs(refsOf(root.claimRefs), allowed, issues, 'ask', requireRefs);
    content.answer = answer;
    content.claimRefs = refs;
    content.abstained = false;
  } else {
    issues.push(`unknown transform type ${type}`);
  }
  return { ok: issues.length === 0, issues, content: issues.length ? undefined : content };
}

/** JSON schema hint handed to the model per transform type (prompt text only). */
export function transformOutputHint(type: string): string {
  switch (type) {
    case 'quiz': return '{"title": string, "questions": [{"id": string, "prompt": string, "options": [string], "correctIndex": number, "claimRefs": [anchorId]}]} — at least 4 questions.';
    case 'flashcards': return '{"title": string, "cards": [{"front": string, "back": string, "claimRefs": [anchorId]}]}.';
    case 'conceptMap': return '{"title": string, "nodes": [{"id": string, "label": string}], "edges": [{"from": nodeId, "to": nodeId, "label"?: string, "claimRefs": [anchorId]}]}.';
    case 'challenge': return '{"title": string, "summary"?: string, "steps": [{"text": string, "claimRefs": [anchorId]}]}.';
    case 'experiment': return '{"title": string, "summary"?: string, "claimRefs": [anchorId], "spec": {"controls": [{"id": string, "kind": "slider|toggle|select|stepper", "label": string, "min"?: number, "max"?: number, "step"?: number}], "visualModel": "simulation|chart|diagram|graph|timeline", "initialState": {string: string|number|boolean}, "transitions": [{"controlId": string, "when"?: string, "effect": string}], "observations": [string], "assessment": string}}. No JavaScript anywhere.';
    case 'ask': return '{"title": string, "answer": string, "claimRefs": [anchorId]}.';
    default: return '{"title"?: string, "summary"?: string, "blocks": [{"text": string, "claimRefs": [anchorId]}]}.';
  }
}

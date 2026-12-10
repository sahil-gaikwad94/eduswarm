/**
 * Web mirror of the Part II sources API contracts
 * (apps/api/src/sources/{schemas,routes,service}.ts). Web does not import
 * the API at runtime, so shapes are mirrored here and kept honest:
 * fields the API does not return (e.g. a version count in the list
 * response) are optional and only rendered when present.
 */
import { apiGet, ApiError } from '../../lib/api';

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
  files?: number;
  hasTranscript?: boolean;
  truncated?: boolean;
  [key: string]: unknown;
};

export type StoredSource = {
  id: string;
  ownerId: string;
  kind: SourceKind;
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
  /** Not returned by GET /api/sources today; rendered only when present. */
  versionCount?: number;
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
  slide?: number;
  part?: string;
  lineStart?: number;
  lineEnd?: number;
  filePath?: string;
  startSec?: number;
};

export type StoredSection = {
  id: string;
  sourceId: string;
  ownerId: string;
  versionId: string;
  index: number;
  title: string;
  text: string;
  locator: SectionLocator;
  kind?: 'prose' | 'code' | 'table';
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
  fencingToken: number;
  idempotencyKey?: string;
  payload: Record<string, unknown>;
  errorCode?: string;
  retryable?: boolean;
  transitions: Array<{ stage: string; status: string; at: string }>;
  createdAt: string;
  updatedAt: string;
};

export type ArtifactMode = 'source_faithful' | 'tutor' | 'synthesis';

export type TransformType =
  | 'explain' | 'lesson' | 'brief' | 'repoTour' | 'videoGuide' | 'conceptMap'
  | 'quiz' | 'flashcards' | 'challenge' | 'compare' | 'experiment' | 'ask';

/** Content shapes exactly as validated by apps/api/src/sources/schemas.ts. */
export type ArtifactBlock = { text: string; claimRefs: string[] };
export type QuizQuestion = {
  id: string; prompt: string; options: string[];
  /** Stripped by the API on every read until an attempt is graded. */
  correctIndex?: number;
  claimRefs: string[];
};
export type Flashcard = { front: string; back: string; claimRefs: string[] };
export type ConceptNode = { id: string; label: string };
export type ConceptEdge = { from: string; to: string; label?: string; claimRefs: string[] };
export type ExperimentControl = {
  id: string; kind: 'slider' | 'toggle' | 'select' | 'stepper' | string;
  label: string; min?: number; max?: number; step?: number;
};
export type ExperimentSpec = {
  controls: ExperimentControl[];
  visualModel: string;
  initialState: Record<string, string | number | boolean>;
  transitions: Array<{ controlId: string; when?: string; effect: string }>;
  observations: string[];
  assessment: string;
};

export type ArtifactContent = {
  title?: string;
  summary?: string;
  blocks?: ArtifactBlock[];
  questions?: QuizQuestion[];
  cards?: Flashcard[];
  nodes?: ConceptNode[];
  edges?: ConceptEdge[];
  steps?: ArtifactBlock[];
  spec?: ExperimentSpec;
  claimRefs?: string[];
  answer?: string;
  abstained?: boolean;
  extractive?: boolean;
  [key: string]: unknown;
};

export type PublicArtifact = {
  id: string;
  ownerId?: string;
  candidateId?: string;
  type: string;
  kind?: string;
  status: 'ready' | 'needs_attention';
  reason?: string;
  summary: string;
  summaryMode?: 'llm' | 'extractive';
  sourceRefs: string[];
  idempotencyKey?: string;
  createdAt: string;
  mode?: ArtifactMode;
  workflowVersion?: string;
  promptVersion?: string;
  validation?: { issues: string[]; llmCalls?: number; extractive?: boolean };
  content?: ArtifactContent;
  sourceId?: string;
  sourceVersionId?: string;
  sourceIds?: string[];
  paramsHash?: string;
  hasAnswers?: boolean;
  [key: string]: unknown;
};

export type SourceDetailResponse = {
  source: StoredSource;
  currentVersion: StoredSourceVersion | null;
  versions: StoredSourceVersion[];
  outline: StoredSection[];
  outlineTotal: number;
  artifacts: PublicArtifact[];
  jobs: StoredSourceJob[];
};

export type SectionsResponse = { items: StoredSection[]; total: number; nextCursor: string | null };
export type SourcesListResponse = { items: StoredSource[]; nextCursor: string | null };

export type DeletePreview = {
  sourceId: string;
  counts: {
    versions: number; sections: number; chunks: number;
    artifacts: number; attempts: number; jobs: number; storageObjects: number;
    [key: string]: number;
  };
};

export type ImportJobResponse = {
  jobId?: string; sourceId: string; status: string; deduplicated?: boolean; versionId?: string;
};
export type TransformJobResponse = ImportJobResponse & { artifactId?: string; type?: string; reason?: string };

export type QuizAttemptResponse = {
  attemptId: string; score: number; total: number;
  results: Array<{ questionId?: string; correct?: boolean; correctIndex?: number; pickedIndex?: number | null; index?: number; known?: boolean; front?: string; [key: string]: unknown }>;
  feedback: string;
};

/** IDB snapshot of the library list (lib/offline.ts), owner-checked by the page. */
export type SourcesSnapshot = { ownerId?: string; items: StoredSource[]; savedAt: number };

export type SourceAnchor = { sectionId?: string; claimRef?: string } | null;

// ------------------------------------------------------------ plain labels

export const KIND_STAMP: Record<string, string> = {
  web: 'Web', pdf: 'PDF', docx: 'DOCX', pptx: 'PPTX', markdown: 'Markdown',
  text: 'Text', code: 'Code', image: 'Image', repo: 'Repository', video: 'Video', arxiv: 'Paper',
};

const PROCESSING_STATUSES = new Set<string>(['created', 'validating', 'queued', 'fetching', 'extracting', 'normalizing', 'indexing']);

export function isProcessingStatus(status?: string): boolean {
  return Boolean(status && PROCESSING_STATUSES.has(status));
}

export function sourceStatusLabel(source: Pick<StoredSource, 'status'>): string {
  if (source.status === 'ready') return 'Ready';
  if (source.status === 'needs_attention') return 'Needs attention';
  if (source.status === 'failed') return 'Failed';
  if (source.status === 'cancelled') return 'Cancelled';
  if (isProcessingStatus(source.status)) return 'Processing';
  return 'Processing';
}

export function sourceStatusClass(status: SourceStatus): string {
  if (status === 'ready') return 'pill pill-success src-status-ready';
  if (status === 'needs_attention') return 'pill pill-warning src-status-attention';
  if (status === 'failed') return 'pill src-status-failed';
  return 'pill src-status-processing';
}

/** Job stage enum -> plain words; never surface the raw enum to learners. */
export const STAGE_LABEL: Record<string, string> = {
  queued: 'Queued',
  validating: 'Checking the link',
  fetching: 'Fetching',
  extracting: 'Reading it',
  normalizing: 'Organizing',
  indexing: 'Organizing',
  ready: 'Ready',
  running: 'Working',
};

export function stageLabel(stage?: string): string {
  if (!stage) return 'Working';
  return STAGE_LABEL[stage] || 'Working';
}

/** Index into the human progress rail: Checking → Fetching → Reading → Organizing → Ready. */
export function railIndexForStage(stage?: string, status?: string): number {
  if (status === 'completed' || stage === 'ready') return 4;
  switch (stage) {
    case 'validating': return 0;
    case 'fetching': return 1;
    case 'extracting': return 2;
    case 'normalizing':
    case 'indexing': return 3;
    default: return status === 'running' ? 2 : 0;
  }
}

export const MODE_INFO: Record<ArtifactMode, { label: string; explainer: string }> = {
  source_faithful: { label: 'Source-faithful', explainer: 'Sticks to what this source says. Missing material is left out, not invented.' },
  tutor: { label: 'Tutor', explainer: 'Teaches around the source and labels any invented example as an example.' },
  synthesis: { label: 'Synthesis', explainer: 'Combines sources and background, keeping claims tied to where they came from.' },
};

export const TRANSFORM_LABEL: Record<string, string> = {
  explain: 'Explain this',
  lesson: 'Guided lesson',
  brief: 'Research brief',
  repoTour: 'Repository tour',
  videoGuide: 'Video guide',
  conceptMap: 'Concept map',
  quiz: 'Quiz',
  flashcards: 'Flashcards',
  challenge: 'Practical challenge',
  compare: 'Compare sources',
  experiment: 'Interactive experiment',
  ask: 'Ask this source',
};

/** Known API warning codes -> plain sentences. Unknown warnings render verbatim. */
export const WARNING_LABEL: Record<string, string> = {
  stored_only_no_ocr: 'This image is stored only. No text was extracted from it, so search and transforms cannot read it yet.',
  paywall_or_login: 'This page looks like it sits behind a paywall or login, so only a thin excerpt could be read.',
  partial_coverage_truncated_at_index_cap: 'Only part of this source was indexed (size cap). The rest is not searchable yet.',
  scan_only: 'This PDF has no extractable text (likely scanned pages). Text reading is not available for it.',
};

export function warningLabel(warning: string): string {
  return WARNING_LABEL[warning] || warning;
}

/** Publisher/author line derived only from fields the API actually returns. */
export function sourceCredit(source: StoredSource): string {
  const meta = source.metadata || {};
  const authors = meta.authors;
  if (Array.isArray(authors) && authors.length) return authors.filter((a) => typeof a === 'string').join(', ');
  if (typeof meta.channelTitle === 'string' && meta.channelTitle) return meta.channelTitle;
  if (typeof meta.fullName === 'string' && meta.fullName) return meta.fullName;
  if (typeof meta.filename === 'string' && meta.filename) return meta.filename;
  if (source.canonicalUrl) {
    try { return new URL(source.canonicalUrl).hostname.replace(/^www\./, ''); } catch { return ''; }
  }
  return '';
}

export function sourcePublishedAt(source: StoredSource): string | undefined {
  const meta = source.metadata || {};
  return typeof meta.publishedAt === 'string' ? meta.publishedAt : undefined;
}

const YOUTUBE_ID_RE = /^[\w-]{6,20}$/;

export function youtubeVideoId(source: StoredSource): string | undefined {
  // Item 22: the id lands in an embed URL at both call sites — validate the
  // shape before it is interpolated, whatever the metadata claims.
  const valid = (value: unknown): string | undefined =>
    (typeof value === 'string' && YOUTUBE_ID_RE.test(value) ? value : undefined);
  const meta = source.metadata || {};
  const fromMeta = valid(meta.videoId);
  if (fromMeta) return fromMeta;
  if (!source.canonicalUrl) return undefined;
  try {
    const url = new URL(source.canonicalUrl);
    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host === 'youtu.be') return valid(url.pathname.split('/').filter(Boolean)[0]);
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const fromQuery = valid(url.searchParams.get('v'));
      if (fromQuery) return fromQuery;
      const parts = url.pathname.split('/').filter(Boolean);
      if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) return valid(parts[1]);
    }
  } catch { /* not a URL */ }
  return undefined;
}

export function hasTranscript(source: StoredSource, version?: StoredSourceVersion | null): boolean {
  if ((source.metadata || {}).hasTranscript === true) return true;
  return version?.coverage?.hasTranscript === true;
}

/** Upload allowlist mirrored from apps/api/src/sources/policy.ts. */
export const UPLOAD_ACCEPT = [
  '.pdf', '.docx', '.pptx', '.md', '.txt', '.json', '.png', '.jpg', '.jpeg', '.gif', '.webp',
  '.html', '.htm', '.ts', '.tsx', '.js', '.jsx', '.py', '.java', '.c', '.h', '.cpp', '.hpp',
  '.cs', '.go', '.rs', '.sql', '.css', '.sh', '.yaml', '.yml', '.toml', '.xml',
].join(',');
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export function formatBytes(bytes?: number): string {
  if (bytes === undefined || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Short mono label for a claimRef/chunk anchor id (`<versionId>-c12` -> `c12`). */
export function shortAnchor(ref: string): string {
  const match = /-c(\d+)$/.exec(ref);
  if (match) return `c${match[1]}`;
  const section = /-s(\d+)$/.exec(ref);
  if (section) return `s${section[1]}`;
  return ref.length > 14 ? `${ref.slice(0, 8)}…` : ref;
}

/**
 * Map a chunk claimRef to its section by replaying the API chunker
 * (apps/api/src/sources/chunking.ts) over the stored sections. Chunk ids
 * are `<versionId>-c<index>` in order, so the replay is deterministic for
 * the current backend; when it cannot resolve, callers say so honestly
 * instead of guessing a section.
 */
export function sectionIndexForClaimRef(ref: string, sections: StoredSection[]): number | null {
  const match = /-c(\d+)$/.exec(ref);
  if (!match) {
    const sectionMatch = /-s(\d+)$/.exec(ref);
    if (sectionMatch) {
      const wanted = Number(sectionMatch[1]);
      return sections.some((s) => s.index === wanted) ? wanted : null;
    }
    return null;
  }
  const target = Number(match[1]);
  const ordered = [...sections].sort((a, b) => a.index - b.index);
  let chunkIndex = 0;
  let totalChars = 0;
  for (const section of ordered) {
    const pieces = chunkPieceLengths(section.text || '', section.kind === 'code');
    for (const len of pieces) {
      if (totalChars + len > 5 * 1024 * 1024) return chunkIndex === target ? section.index : null;
      totalChars += len;
      if (chunkIndex === target) return section.index;
      chunkIndex += 1;
    }
  }
  return null;
}

function chunkPieceLengths(text: string, isCode: boolean): number[] {
  if (isCode) return splitCodePieces(text, 8000).map((p) => p.length);
  return splitProsePieces(text, 3000, 200).map((p) => p.length);
}

// Mirrors chunking.ts splitProse/splitCode (lengths only matter here).
function splitProsePieces(text: string, maxChars: number, overlap: number): string[] {
  if (text.length <= maxChars) return [text];
  const out: string[] = [];
  let start = 0;
  for (;;) {
    let end = Math.min(text.length, start + maxChars);
    if (end < text.length) {
      const window = text.slice(start, end);
      const paraBreak = window.lastIndexOf('\n\n');
      const sentenceBreak = Math.max(window.lastIndexOf('. '), window.lastIndexOf('? '), window.lastIndexOf('! '));
      const cut = paraBreak >= maxChars * 0.4 ? paraBreak : sentenceBreak >= maxChars * 0.4 ? sentenceBreak + 1 : end;
      end = start + cut;
    }
    const piece = text.slice(start, end).trim();
    if (piece) out.push(piece);
    if (end >= text.length) break;
    let nextStart = Math.max(start + 1, end - overlap);
    const space = text.indexOf(' ', nextStart);
    if (space > 0 && space < end) nextStart = space + 1;
    start = nextStart;
  }
  return out;
}

function splitCodePieces(text: string, maxChars: number): string[] {
  const lines = text.split('\n');
  const out: string[] = [];
  let cur: string[] = [];
  let curLen = 0;
  for (const line of lines) {
    if (line.length > maxChars) {
      if (cur.length) { out.push(cur.join('\n')); cur = []; curLen = 0; }
      for (let i = 0; i < line.length; i += maxChars) out.push(line.slice(i, i + maxChars));
      continue;
    }
    if (curLen + line.length + 1 > maxChars && cur.length) { out.push(cur.join('\n')); cur = []; curLen = 0; }
    cur.push(line);
    curLen += line.length + 1;
  }
  if (cur.length) out.push(cur.join('\n'));
  return out;
}

// ------------------------------------------------------------ job polling

export type PollResult = StoredSourceJob & { timedOut?: boolean };

const POLL_CAP_MS = 150_000;

/**
 * Poll a source job to a terminal state (Discover pattern: exponential
 * backoff from 2s capped at 10s, ~150s wall-clock cap, 401/404 stop with
 * an explanation, other errors keep polling until the cap).
 */
export async function pollSourceJob(
  jobId: string,
  opts: { onStage?: (job: StoredSourceJob) => void; capMs?: number; signal?: AbortSignal } = {},
): Promise<PollResult> {
  const startedAt = Date.now();
  const cap = opts.capMs ?? POLL_CAP_MS;
  const signal = opts.signal;
  let delay = 2000;
  let last: StoredSourceJob | null = null;
  const abortError = () => new DOMException('Aborted', 'AbortError');
  const sleep = (ms: number) => new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(abortError()); return; }
    const timer = window.setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    const onAbort = () => { window.clearTimeout(timer); reject(abortError()); };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
  for (;;) {
    if (signal?.aborted) throw abortError();
    if (Date.now() - startedAt > cap) {
      if (last) return { ...last, timedOut: true };
      throw new Error('Still working in the background — reopen this source in a little while to check again.');
    }
    try {
      const job = (await apiGet(`/api/sources/jobs/${encodeURIComponent(jobId)}`, { signal })) as StoredSourceJob;
      last = job;
      opts.onStage?.(job);
      if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') return job;
    } catch (error) {
      if ((error as any)?.name === 'AbortError' || signal?.aborted) throw abortError();
      const status = (error as ApiError)?.status;
      if (status === 401) throw new Error('Your session expired — sign in again, then try again.');
      if (status === 404) throw new Error('That job could not be found. Open the source again to check its latest state.');
      if (Date.now() - startedAt > cap) {
        if (last) return { ...last, timedOut: true };
        throw new Error('Still working in the background — reopen this source in a little while to check again.');
      }
    }
    if (Date.now() - startedAt > cap) {
      if (last) return { ...last, timedOut: true };
      throw new Error('Still working in the background — reopen this source in a little while to check again.');
    }
    await sleep(delay);
    delay = Math.min(Math.round(delay * 1.5), 10000);
  }
}

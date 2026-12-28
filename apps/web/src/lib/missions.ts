/**
 * Web mirror of Part III contracts (apps/api/src/spaces/* +
 * apps/api/src/missions/*). Fields the API does not return are optional and
 * only rendered when present — never invented.
 */
import { ApiError, apiGet } from './api';

export type SpaceLevel = 'beginner' | 'intermediate' | 'advanced';
export type SpaceRole = 'owner' | 'editor' | 'viewer';
export type SpaceStatus = 'draft' | 'active' | 'archived' | 'deleting' | 'deleted';

export type SpaceKind = 'widget_board' | 'live_simulator';
export type SimulatorPreset = 'binary-search' | 'sorting' | 'bfs-graph' | 'loss-curve';
export type SpaceWidgetKey = 'goal' | 'due' | 'missions' | 'sources' | 'builds' | 'weak';

export type SpaceConfig = {
  title: string;
  goal: string;
  domains: string[];
  level: SpaceLevel;
  weeklyMinutes: number;
  templateId?: string;
  /** Phase 3 studio kind (absent = widget_board). */
  kind?: SpaceKind;
  studioWidgets?: SpaceWidgetKey[];
  simulatorPreset?: SimulatorPreset;
};

export type StoredSpace = SpaceConfig & {
  id: string;
  ownerId: string;
  sourceIds: string[];
  status: SpaceStatus;
  version: number;
  goalText?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
};

export type SpaceTemplate = {
  templateId: string;
  title: string;
  goal: string;
  goalText: string;
  config: SpaceConfig;
};

export type SpaceMember = {
  id: string;
  spaceId: string;
  userId: string;
  role: SpaceRole;
  createdAt: string;
  updatedAt: string;
};

export type SpaceDetail = StoredSpace & { role: SpaceRole; members: SpaceMember[] };

export type SpaceJob = {
  id: string;
  ownerId: string;
  kind: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  attempt?: number;
  result?: {
    draftConfig: SpaceConfig;
    draftHash: string;
    source: 'llm' | 'template_fallback';
    templateId?: string;
    note?: string;
  };
  errorCode?: string;
  retryable?: boolean;
  createdAt: string;
  updatedAt: string;
};

/* --------------------------------------------------------------- missions */

export type StepKind =
  | 'learn' | 'retrieve' | 'explain' | 'implement' | 'debug'
  | 'read' | 'discover' | 'practice' | 'assess' | 'review';
export type ValidationType = 'quiz' | 'artifact_schema' | 'teach_back' | 'manual_ack' | 'linked_artifact';

export type PlanStep = {
  stepId: string;
  kind: StepKind;
  title: string;
  outcome: string;
  rationale?: string;
  conceptIds: string[];
  customConcepts?: Array<{ id: string; label?: string; custom: true }>;
  prerequisites: string[];
  sourceRefs: string[];
  expectedOutputs: { accepts: Array<'text' | 'artifact' | 'source'>; minChars?: number; maxChars?: number };
  validation: {
    type: ValidationType;
    params?: { questionCount?: number; passPct?: number; minChars?: number; rubricThreshold?: number; requireArtifact?: boolean; humanAck?: boolean };
  };
  effort: { minMinutes: number; maxMinutes: number; confidence: number };
  hintPolicy?: string;
  optional?: boolean;
};

export type MissionPlan = { outcome: string; successCriteria: string[]; steps: PlanStep[] };

export type ValidationIssue = { severity: 'error' | 'warning'; code: string; stepId?: string; message: string };
export type PlanDiff = { added: string[]; removed: string[]; reordered: boolean; changed: Array<{ stepId: string; fields: string[] }> };

export type PlanVersionPublic = {
  id: string;
  version: number;
  plan: MissionPlan;
  payloadHash: string;
  workflowVersion?: string;
  status: 'draft' | 'approved' | 'superseded' | 'needs_revision';
  source?: string;
  issues?: ValidationIssue[];
  diff?: PlanDiff;
  approval?: { by: string; at: string; hash: string };
  createdAt?: string;
};

export type MissionStatus =
  | 'draft' | 'awaiting_approval' | 'ready' | 'active' | 'paused'
  | 'evaluating' | 'needs_revision' | 'completed' | 'cancelled';
export type EvidenceLevel = 'verified' | 'mixed' | 'self_acknowledged';

export type StoredMission = {
  id: string;
  spaceId: string;
  ownerId: string;
  createdBy: string;
  outcome: string;
  status: MissionStatus;
  preEvaluationStatus?: MissionStatus;
  version: number;
  currentPlanVersion: number;
  pendingPlanVersion?: number;
  templateId?: string;
  constraints?: { deadline?: string; weeklyMinutes?: number };
  completion?: { evidenceLevel?: EvidenceLevel; gaps?: Array<{ stepId: string; reason: string }>; completedAt?: string; by?: string };
  adaptationSuggested?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StepState =
  | 'locked' | 'ready' | 'in_progress' | 'awaiting_submission' | 'submitted'
  | 'passed' | 'needs_revision' | 'skipped_with_reason' | 'blocked' | 'cancelled';

export type StepAssessment = {
  kind: 'deterministic' | 'llm_advisory' | 'manual_ack' | 'owner_confirmed';
  passed: boolean;
  advisoryPassed?: boolean;
  score?: number | null;
  threshold?: number;
  feedback?: string;
  details?: Record<string, unknown> & { perQuestion?: Array<{ id: string; correct: boolean }>; correct?: number; total?: number; label?: string };
  checkedAt: string;
};

export type PublicStep = {
  id: string;
  missionId: string;
  ownerId: string;
  planVersion: number;
  stepId: string;
  order: number;
  kind: StepKind;
  title: string;
  outcome: string;
  rationale?: string;
  conceptIds: string[];
  customConcepts?: Array<{ id: string; label?: string; custom: true }>;
  prerequisites: string[];
  sourceRefs: string[];
  expectedOutputs: PlanStep['expectedOutputs'];
  validation: PlanStep['validation'];
  effort: PlanStep['effort'];
  hintPolicy?: string;
  optional: boolean;
  state: StepState;
  output?: { text?: string; artifactId?: string; sourceId?: string; submittedBy?: string; submittedAt?: string };
  assessment?: StepAssessment;
  awaitingConfirm?: { score: number | null; feedback?: string; at: string };
  issuedQuestions?: Array<{ id: string; question: string; options: string[] }>;
  skippedReason?: string;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type Progress = { passed: number; total: number; requiredPassed: number; requiredTotal: number };

export type MissionListItem = StoredMission & {
  progress?: Progress;
  nextStep?: { stepId: string; title: string; kind: StepKind; state: StepState } | null;
};

export type MissionEvent = {
  id: string;
  missionId?: string;
  spaceId?: string;
  sequence: number;
  type: string;
  actorId: string;
  stepId?: string;
  payload?: Record<string, unknown>;
  createdAt: string;
};

export type MissionDetail = {
  mission: StoredMission;
  planVersion: PlanVersionPublic | null;
  pendingPlanVersion?: PlanVersionPublic | null;
  steps: PublicStep[];
  progress: Progress;
  adaptationSuggested?: boolean;
  events: MissionEvent[];
};

export type MissionJob = {
  id: string;
  ownerId: string;
  kind: string;
  workflowType?: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  result?: Record<string, unknown> & {
    outcome?: string;
    needsRevision?: boolean;
    evidenceLevel?: EvidenceLevel;
    gaps?: Array<{ stepId: string; reason: string }>;
    diff?: PlanDiff;
    score?: number | null;
    reason?: string;
  };
  errorCode?: string;
  retryable?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AttemptResponse = {
  step: PublicStep;
  score: number | null;
  correct: number;
  total: number;
  passed: boolean;
  threshold: number | null;
  deduplicated?: boolean;
};

/* ---------------------------------------------------------------- helpers */

export function apiErrorText(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message || fallback;
  const message = (error as Error)?.message;
  return message ? message : fallback;
}

/** Any 409 is a conflict for the UI banner (the server code stays in the
 *  error payload for detail); narrower codes must not suppress the banner. */
export function isVersionConflict(error: unknown): boolean {
  const e = error as ApiError;
  return e?.status === 409;
}

export const isConflict = isVersionConflict;

export function shortHash(hash?: string): string {
  if (!hash) return '—';
  return hash.length > 14 ? `${hash.slice(0, 12)}…` : hash;
}

export function shortId(id?: string): string {
  if (!id) return '—';
  return id.length > 10 ? `${id.slice(0, 8)}…` : id;
}

const POLL_CAP_MS = 150_000;

/**
 * Shared job polling (Discover taxonomy): exponential backoff 2s→10s,
 * ~150s cap, 401 stops with a sign-in explanation, 404 stops, network
 * errors keep polling until the cap. The cap counts only visible time:
 * while the tab is hidden, ticks are skipped and hidden spans don't burn
 * the budget (M7). `signal` aborts the loop (unmount / superseded work).
 */
export async function pollJob<T extends { status: string }>(
  path: string,
  opts: { onTick?: (job: T) => void; capMs?: number; signal?: AbortSignal } = {},
): Promise<T & { timedOut?: boolean }> {
  const signal = opts.signal;
  const cap = opts.capMs ?? POLL_CAP_MS;
  const startedAt = Date.now();
  let hiddenMs = 0;
  let hiddenSince: number | null = typeof document !== 'undefined' && document.hidden ? startedAt : null;
  const onVisibility = () => {
    if (document.hidden) { if (hiddenSince === null) hiddenSince = Date.now(); }
    else if (hiddenSince !== null) { hiddenMs += Date.now() - hiddenSince; hiddenSince = null; }
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
  const visibleElapsed = () => Date.now() - startedAt - hiddenMs - (hiddenSince !== null ? Date.now() - hiddenSince : 0);
  const abortError = () => new DOMException('Aborted', 'AbortError');
  const sleep = (ms: number) => new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(abortError()); return; }
    const timer = window.setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    const onAbort = () => { window.clearTimeout(timer); reject(abortError()); };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
  const waitWhileHidden = async () => {
    while (typeof document !== 'undefined' && document.hidden) {
      if (signal?.aborted) throw abortError();
      await sleep(1000);
    }
  };
  let delay = 2000;
  let last: T | null = null;
  try {
    for (;;) {
      if (signal?.aborted) throw abortError();
      await waitWhileHidden();
      if (visibleElapsed() > cap) {
        if (last) return { ...(last as object), timedOut: true } as T & { timedOut?: boolean };
        throw new Error('Still working in the background — reopen this page in a little while to check again.');
      }
      try {
        const job = (await apiGet(path, { signal })) as T;
        last = job;
        opts.onTick?.(job);
        if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') return job;
      } catch (error) {
        if ((error as any)?.name === 'AbortError' || signal?.aborted) throw abortError();
        const status = (error as ApiError)?.status;
        if (status === 401) throw new Error('Your session expired — sign in again, then try again.');
        if (status === 404) throw new Error('That job could not be found. Reopen the page to check its latest state.');
        if (visibleElapsed() > cap) {
          if (last) return { ...(last as object), timedOut: true } as T & { timedOut?: boolean };
          throw new Error('Still working in the background — reopen this page in a little while to check again.');
        }
      }
      if (visibleElapsed() > cap) {
        if (last) return { ...(last as object), timedOut: true } as T & { timedOut?: boolean };
        throw new Error('Still working in the background — reopen this page in a little while to check again.');
      }
      await sleep(delay);
      delay = Math.min(Math.round(delay * 1.5), 10000);
    }
  } finally {
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
  }
}

export const pollSpaceJob = (jobId: string, opts?: { onTick?: (job: SpaceJob) => void; signal?: AbortSignal }) =>
  pollJob<SpaceJob>(`/api/spaces/jobs/${encodeURIComponent(jobId)}`, opts);
export const pollMissionJob = (jobId: string, opts?: { onTick?: (job: MissionJob) => void; signal?: AbortSignal }) =>
  pollJob<MissionJob>(`/api/missions/jobs/${encodeURIComponent(jobId)}`, opts);

export const KIND_LABEL: Record<StepKind, string> = {
  learn: 'Learn', retrieve: 'Retrieve', explain: 'Explain', implement: 'Implement', debug: 'Debug',
  read: 'Read', discover: 'Discover', practice: 'Practice', assess: 'Assess', review: 'Review',
};

export const VALIDATION_LABEL: Record<ValidationType, string> = {
  quiz: 'Quiz check', artifact_schema: 'Artifact check', teach_back: 'Teach-back rubric',
  manual_ack: 'Self-acknowledged', linked_artifact: 'Linked artifact',
};

export const MISSION_STATUS_LABEL: Record<string, string> = {
  draft: 'Draft plan', awaiting_approval: 'Awaiting approval', ready: 'Ready', active: 'Active',
  paused: 'Paused', evaluating: 'Evaluating', needs_revision: 'Needs revision', completed: 'Completed', cancelled: 'Cancelled',
};

export const STEP_STATE_LABEL: Record<string, string> = {
  locked: 'Locked', ready: 'Ready', in_progress: 'In progress', awaiting_submission: 'Awaiting answers',
  submitted: 'Submitted', passed: 'Passed', needs_revision: 'Needs revision',
  skipped_with_reason: 'Skipped', blocked: 'Blocked', cancelled: 'Cancelled',
};

export const EVIDENCE_EXPLAINER: Record<EvidenceLevel, string> = {
  verified: 'Verified — every required step passed a deterministic check (quiz, artifact presence or schema).',
  mixed: 'Mixed evidence — some required steps passed deterministic checks and others rest on self-acknowledgement or an owner-confirmed teach-back.',
  self_acknowledged: 'Self-acknowledged — completion rests on manual acknowledgements rather than deterministic checks. Those steps are labelled unverified.',
};

export function evidenceForStep(step: PublicStep): string {
  const kind = step.assessment?.kind;
  if (step.state === 'passed') {
    if (kind === 'deterministic') return 'Deterministic check passed';
    if (kind === 'manual_ack') return 'Self-acknowledged (unverified)';
    if (kind === 'owner_confirmed') return 'Owner-confirmed teach-back';
    if (kind === 'llm_advisory') return 'Teach-back rubric passed';
    return 'Passed';
  }
  if (step.state === 'skipped_with_reason') return step.skippedReason ? `Skipped: ${step.skippedReason}` : 'Skipped';
  return STEP_STATE_LABEL[step.state] || step.state;
}

export const GAP_REASON_LABEL: Record<string, string> = {
  missing: 'no step record', not_passed: 'not passed yet', needs_revision: 'needs revision',
  blocked: 'blocked by a deleted source', skipped_required: 'skipped, but this step is required',
};

export function jobFailureText(job: { errorCode?: string; retryable?: boolean }): string {
  const code = job.errorCode || 'job_failed';
  const known: Record<string, string> = {
    model_unavailable: 'No model is configured, so this could not be drafted yet. Start from a template, or try again when a model is available.',
    dispatch_failed: 'This could not be started. Please retry.',
    cancelled: 'This was cancelled.',
  };
  return known[code] || `This did not finish (${code}). Please retry.`;
}

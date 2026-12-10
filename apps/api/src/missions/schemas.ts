/**
 * EduSwarm 2.0 Part III — Mission Engine: shared types, enums and budgets.
 * The engine owns mission/step state deterministically; models propose
 * plan JSON that validators check and a user approves by payload hash.
 */
import { canonicalHash } from '../spaces/schemas.js';

export { canonicalHash };

export const MISSIONS_WORKFLOW_VERSION = 'missions-v1';
export const MAX_ATTEMPTS = 3;
export const MAX_JOB_MS = 120_000;
export const MAX_PLAN_STEPS = 15;
export const MIN_PLAN_STEPS = 3;
export const MAX_EFFORT_TOTAL_WEEKS = 16;

/** Step kinds. implement/debug run in Build Studio (Part IV); until then they
 *  complete via artifact/manual evidence — validator enforces that. */
export const STEP_KINDS = [
  'learn', 'retrieve', 'explain', 'implement', 'debug',
  'read', 'discover', 'practice', 'assess', 'review',
] as const;
export type StepKind = (typeof STEP_KINDS)[number];

export const VALIDATION_TYPES = ['quiz', 'artifact_schema', 'teach_back', 'manual_ack', 'linked_artifact'] as const;
export type ValidationType = (typeof VALIDATION_TYPES)[number];

export type ValidationContract = {
  type: ValidationType;
  params?: {
    questionCount?: number;
    passPct?: number;
    minChars?: number;
    rubricThreshold?: number;
    requireArtifact?: boolean;
    humanAck?: boolean;
  };
};

export type OutputContract = {
  accepts: Array<'text' | 'artifact' | 'source'>;
  minChars?: number;
  maxChars?: number;
  /** Item 7h: when named, the submitted artifact/source must be one of
   *  these specific refs — any artifact no longer satisfies the step. */
  artifactIds?: string[];
  sourceIds?: string[];
};
export const OUTPUT_ACCEPTS = ['text', 'artifact', 'source'] as const;

export type EffortEstimate = { minMinutes: number; maxMinutes: number; confidence: number };

export type PlanStep = {
  stepId: string;
  kind: StepKind;
  title: string;
  outcome: string;
  rationale?: string;
  conceptIds: string[];
  /** Concepts not in the catalog, explicitly flagged (validator requires it). */
  customConcepts?: Array<{ id: string; label?: string; custom: true }>;
  /** StepIds this step depends on (DAG edges). */
  prerequisites: string[];
  sourceRefs: string[];
  expectedOutputs: OutputContract;
  validation: ValidationContract;
  effort: EffortEstimate;
  hintPolicy?: string;
  optional?: boolean;
};

export type MissionPlan = {
  outcome: string;
  successCriteria: string[];
  steps: PlanStep[];
};

export type PlanDiff = {
  added: string[];
  removed: string[];
  reordered: boolean;
  changed: Array<{ stepId: string; fields: string[] }>;
};

export type PlanVersionStatus = 'draft' | 'approved' | 'superseded' | 'needs_revision';
export type PlanSource = 'llm' | 'template' | 'fallback';

export type StoredPlanVersion = {
  id: string;
  missionId: string;
  version: number;
  plan: MissionPlan;
  payloadHash: string;
  workflowVersion: string;
  status: PlanVersionStatus;
  source: PlanSource;
  issues?: ValidationIssue[];
  diff?: PlanDiff;
  /** Immutable once approved: restating the hash is the approval itself. */
  approval?: { by: string; at: string; hash: string };
  createdBy: string;
  /** H3: job that produced this version (winner-return context, when present). */
  createdByJobId?: string;
  createdAt: string;
};

export type ValidationIssue = {
  severity: 'error' | 'warning';
  code: string;
  stepId?: string;
  message: string;
};

export type MissionStatus =
  | 'draft' | 'awaiting_approval' | 'ready' | 'active' | 'paused'
  | 'evaluating' | 'needs_revision' | 'completed' | 'cancelled';

export type EvidenceLevel = 'verified' | 'mixed' | 'self_acknowledged';

export type StoredMission = {
  id: string;
  spaceId: string;
  /** Accountable owner = space owner; `createdBy` records the actual actor. */
  ownerId: string;
  createdBy: string;
  outcome: string;
  status: MissionStatus;
  /** Status to restore after an evaluating completeness check ends in gaps. */
  preEvaluationStatus?: MissionStatus | null;
  version: number;
  currentPlanVersion: number;
  /** Draft adaptation awaiting owner approval, when one exists. */
  pendingPlanVersion?: number | null;
  templateId?: string;
  constraints?: { deadline?: string; weeklyMinutes?: number };
  completion?: {
    evidenceLevel?: EvidenceLevel;
    gaps?: Array<{ stepId: string; reason: string }>;
    completedAt?: string;
    by?: string;
  };
  adaptationSuggested?: boolean;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
};

export type StepState =
  | 'locked' | 'ready' | 'in_progress' | 'awaiting_submission' | 'submitted'
  | 'passed' | 'needs_revision' | 'skipped_with_reason' | 'blocked' | 'cancelled';

export type StepOutput = {
  text?: string;
  artifactId?: string;
  sourceId?: string;
  idempotencyKey?: string;
  submittedBy?: string;
  submittedAt?: string;
};

export type StepAssessment = {
  /** How the pass/fail was decided. `llm_advisory` is never final authority
   *  for an assess-kind step without owner confirmation. */
  kind: 'deterministic' | 'llm_advisory' | 'manual_ack' | 'owner_confirmed';
  passed: boolean;
  /** Teach-back rubric: advisory pass awaiting owner confirmation. */
  advisoryPassed?: boolean;
  score?: number | null;
  threshold?: number;
  feedback?: string;
  details?: Record<string, unknown>;
  checkedAt: string;
};

/** Server-held issued quiz questions. `answer`/`explanation` NEVER leave the
 *  API before grading (public projection strips them). */
export type IssuedQuestion = {
  id: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
};

export type StoredMissionStep = {
  id: string;
  missionId: string;
  ownerId: string;
  planVersion: number;
  stepId: string;
  order: number;
  kind: StepKind;
  title: string;
  outcome: string;
  rationale?: string | null;
  conceptIds: string[];
  customConcepts?: Array<{ id: string; label?: string; custom: true }> | null;
  prerequisites: string[];
  sourceRefs: string[];
  expectedOutputs: OutputContract;
  validation: ValidationContract;
  effort: EffortEstimate;
  hintPolicy?: string | null;
  optional: boolean;
  state: StepState;
  output?: StepOutput | null;
  assessment?: StepAssessment | null;
  issuedQuestions?: IssuedQuestion[] | null;
  lastAttemptHash?: string | null;
  awaitingConfirm?: { score: number | null; feedback?: string; at: string } | null;
  skippedReason?: string | null;
  /** Lazy source-deleted guard: block once + event once per block episode. */
  sourceBlockedSourceId?: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type MissionEventType =
  | 'mission_created' | 'plan_requested' | 'plan_proposed' | 'plan_needs_revision'
  | 'plan_approved' | 'step_started' | 'step_submitted' | 'step_passed'
  | 'step_needs_revision' | 'step_skipped' | 'step_blocked' | 'step_unlocked'
  | 'step_confirmed' | 'mission_paused' | 'mission_resumed' | 'mission_cancelled'
  | 'adaptation_proposed' | 'adaptation_approved' | 'evaluation_completed' | 'mission_completed';

export type StoredMissionEvent = {
  id: string;
  missionId: string;
  spaceId: string;
  ownerId: string;
  sequence: number;
  type: MissionEventType | string;
  actorId: string;
  stepId?: string;
  payload?: Record<string, unknown>;
  idempotencyKey?: string;
  createdAt: string;
};

export type MissionJobKind = 'mission_plan' | 'mission_adaptation' | 'mission_evaluation';
export type MissionJobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export type StoredMissionJob = {
  id: string;
  ownerId: string;
  spaceId: string;
  missionId?: string;
  stepId?: string;
  kind: MissionJobKind;
  /** plan / adaptation / assess / complete_review */
  workflowType: string;
  workflowVersion: string;
  status: MissionJobStatus;
  attempt: number;
  leaseOwner?: string;
  leaseExpiresAt?: string;
  fencingToken: number;
  idempotencyKey?: string;
  payload: Record<string, unknown>;
  result?: Record<string, unknown>;
  errorCode?: string;
  retryable?: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Deterministic diff between two plans, keyed by stepId. */
export function diffPlans(oldPlan: MissionPlan, newPlan: MissionPlan): PlanDiff {
  const oldById = new Map(oldPlan.steps.map((s) => [s.stepId, s]));
  const newIds = new Set(newPlan.steps.map((s) => s.stepId));
  const added = newPlan.steps.filter((s) => !oldById.has(s.stepId)).map((s) => s.stepId);
  const removed = oldPlan.steps.filter((s) => !newIds.has(s.stepId)).map((s) => s.stepId);
  const oldCommonOrder = oldPlan.steps.filter((s) => newIds.has(s.stepId)).map((s) => s.stepId);
  const newCommonOrder = newPlan.steps.filter((s) => oldById.has(s.stepId)).map((s) => s.stepId);
  const reordered = oldCommonOrder.join(',') !== newCommonOrder.join(',');
  const changed: PlanDiff['changed'] = [];
  for (const step of newPlan.steps) {
    const prev = oldById.get(step.stepId);
    if (!prev) continue;
    const fields: string[] = [];
    const keys: Array<keyof PlanStep> = ['kind', 'title', 'outcome', 'conceptIds', 'prerequisites', 'sourceRefs', 'expectedOutputs', 'validation', 'effort', 'optional'];
    for (const key of keys) {
      if (canonicalHash(prev[key]) !== canonicalHash(step[key])) fields.push(key);
    }
    if (fields.length) changed.push({ stepId: step.stepId, fields });
  }
  return { added, removed, reordered, changed };
}

/** Hash of the canonical plan payload an approval binds to. */
export function planPayloadHash(plan: MissionPlan): string {
  return canonicalHash({
    outcome: plan.outcome,
    successCriteria: plan.successCriteria,
    steps: plan.steps,
  });
}

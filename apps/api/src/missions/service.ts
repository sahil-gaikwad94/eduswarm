/**
 * Mission Engine service: plan jobs (LLM propose → deterministic validators
 * → one repair → needs_revision), hash-bound approvals, step execution
 * (submit/assess/attempt/confirm/skip), adaptation with deterministic diffs,
 * and completion review. The engine owns state; the model never grades a
 * final assess step on its own authority (teach-back there is advisory
 * until the space owner confirms).
 */
import { randomUUID } from 'node:crypto';
import { catalogs, getTopic } from '../curriculum.js';
import { completeChat, llmConfigured } from '../llm.js';
import { buildEpisodicBullets, buildRollingSummary } from '../chat.js';
import { sanitizeText, systemClock, type Clock } from '../discovery/schemas.js';
import type { Store } from '../store.js';
import type { SourcesRepository } from '../sources/repository.js';
import type { SpacesService } from '../spaces/service.js';
import { roleAtLeast } from '../spaces/permissions.js';
import type { SpaceRole } from '../spaces/schemas.js';
import { buildStarterMissionPlan, getTemplate, goalForTopic } from '../spaces/templates.js';
import { claimJob, JobCancelledError, LEASE_MS, makeJob, publishJob, recoverStaleJobs } from './jobs.js';
import {
  MemoryMissionsRepository, MongoMissionsRepository, type MissionsRepository,
} from './repository.js';
import {
  MAX_JOB_MS, MISSIONS_WORKFLOW_VERSION, diffPlans, planPayloadHash,
  type EvidenceLevel, type MissionPlan, type PlanStep, type StoredMission, type StoredMissionEvent,
  type StoredMissionJob, type StoredMissionStep, type StoredPlanVersion, type StepAssessment,
} from './schemas.js';
import { dependencySatisfied, assertMissionTransition, assertStepTransition, InvalidTransitionError } from './state-machine.js';
import { adaptationPrompt, buildContextSnapshot, parseJsonObject, pickQuizQuestions, planPrompt, teachBackPrompt, type ContextSnapshot } from './planner.js';
import { hasErrors, sanitizePlan, validatePlan, type PlanValidationContext } from './validators.js';

export class MissionsError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly retryable = false,
    readonly extra?: Record<string, unknown>,
  ) { super(message); this.name = 'MissionsError'; }
}

export type LlmFn = (messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>, opts?: { json?: boolean; budgetMs?: number }) => Promise<{ text: string }>;

export type MissionsServiceDeps = {
  store: Store;
  repository?: MissionsRepository;
  spacesService?: SpacesService;
  sourcesService?: { repository: () => Promise<SourcesRepository> };
  discoveryService?: {
    setAccountDataCascade?: (fn: (ownerId: string) => Promise<Record<string, number>>) => void;
    registerAccountDataCascade?: (fn: (ownerId: string) => Promise<Record<string, number>>) => void;
  };
  llm?: LlmFn | null;
  llmConfigured?: () => boolean;
  clock?: Clock;
};

const TERMINAL_STEP_STATES = new Set(['passed', 'skipped_with_reason', 'cancelled']);
const ACTIONABLE_STEP_STATES = new Set(['ready', 'in_progress', 'needs_revision', 'awaiting_submission', 'submitted']);
const ALL_TOPIC_IDS = new Set(Object.values(catalogs).flat().map((t) => t.id));

export function publicStep(step: StoredMissionStep): Record<string, unknown> {
  const pub: Record<string, unknown> = { ...step };
  if (step.issuedQuestions) {
    pub.issuedQuestions = step.issuedQuestions.map((q) => ({ id: q.id, question: q.question, options: q.options }));
  }
  delete pub.lastAttemptHash;
  delete pub.sourceBlockedSourceId;
  return pub;
}

export class MissionsService {
  private store: Store;
  private repoOverride?: MissionsRepository;
  private repoPromise: Promise<MissionsRepository> | null = null;
  private clock: Clock;
  private llm: LlmFn | null;
  private llmConfiguredFn: () => boolean;
  private spacesService?: SpacesService;
  private sourcesService?: { repository: () => Promise<SourcesRepository> };
  private mutationChain: Promise<void> = Promise.resolve();

  constructor(deps: MissionsServiceDeps) {
    this.store = deps.store;
    this.repoOverride = deps.repository;
    this.clock = deps.clock || systemClock;
    this.llm = deps.llm !== undefined ? deps.llm : null;
    this.llmConfiguredFn = deps.llmConfigured || llmConfigured;
    this.spacesService = deps.spacesService;
    this.sourcesService = deps.sourcesService;
    try {
      const register = deps.discoveryService?.registerAccountDataCascade || deps.discoveryService?.setAccountDataCascade;
      register?.call(deps.discoveryService, (ownerId) => this.deleteAllForOwner(ownerId));
    } catch { /* account wipe then covers spaces via their own hook */ }
    // Space deletion cascades missions (sources/artifacts untouched).
    try {
      this.spacesService?.setMissionCascade?.((spaceId) => this.deleteForSpace(spaceId));
    } catch { /* spaces service without the hook: missions die with account wipe */ }
  }

  setLlm(llm: LlmFn | null, configured?: () => boolean) {
    this.llm = llm;
    if (configured) this.llmConfiguredFn = configured;
  }

  private async repo(): Promise<MissionsRepository> {
    if (this.repoOverride) return this.repoOverride;
    if (!this.repoPromise) {
      this.repoPromise = (async () => {
        const getDb = (this.store as any).getDatabase?.bind(this.store);
        const db = typeof getDb === 'function' ? getDb() : null;
        const repo = db ? new MongoMissionsRepository(db as any) : new MemoryMissionsRepository();
        await repo.init();
        return repo;
      })().catch((error) => { this.repoPromise = null; throw error; });
    }
    return this.repoPromise;
  }

  private initPromise: Promise<MissionsRepository> | null = null;
  /** Memoized init (item 7a): see spaces/service — index creation runs once. */
  async init(): Promise<MissionsRepository> {
    if (!this.initPromise) {
      this.initPromise = (async () => {
        const repo = await this.repo();
        if (this.repoOverride) await repo.init().catch(() => undefined);
        return repo;
      })().catch((error) => { this.initPromise = null; throw error; });
    }
    return this.initPromise;
  }

  async repository(): Promise<MissionsRepository> { return this.repo(); }

  private nowIso() { return this.clock.nowIso(); }
  private nowMs() { return this.clock.nowMs(); }
  private publish = (channel: string, event: unknown) => this.store.publish(channel, event);

  private withLock<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.mutationChain.then(fn, fn);
    this.mutationChain = result.then(() => undefined, () => undefined);
    return result;
  }

  private async callLlm(messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>): Promise<{ text: string }> {
    if (this.llm) return this.llm(messages, { json: true, budgetMs: 90_000 });
    const out = await completeChat(messages, { json: true, tier: 'fast', maxModels: 2, budgetMs: 90_000 });
    return { text: out.text };
  }

  private llmAvailable(): boolean {
    try { return this.llmConfiguredFn(); } catch { return false; }
  }

  // ------------------------------------------------------------ space access

  private async spaceContext(spaceId: string, actorId: string) {
    if (!this.spacesService) throw new MissionsError('Learning spaces are unavailable right now.', 503, 'SPACES_UNAVAILABLE', true);
    const found = await this.spacesService.getSpaceWithRole(spaceId, actorId);
    if (!found) throw new MissionsError('Space not found.', 404, 'NOT_FOUND');
    return found;
  }

  private requireRole(found: { role: SpaceRole }, minimum: SpaceRole) {
    if (!roleAtLeast(found.role, minimum)) {
      throw new MissionsError('You do not have permission to do that in this space.', 403, 'FORBIDDEN');
    }
  }

  private async missionContext(missionId: string, actorId: string, minimum: SpaceRole) {
    const repo = await this.repo();
    const mission = await repo.getMission(missionId);
    if (!mission) throw new MissionsError('Mission not found.', 404, 'NOT_FOUND');
    // H7: a missing mission and a mission in a space the actor cannot see
    // are INDISTINGUISHABLE — same message, same code (no existence oracle
    // via a divergent 'Space not found.'). A member with an insufficient
    // role still gets the honest 403.
    let found: Awaited<ReturnType<SpacesService['getSpaceWithRole']>>;
    try {
      found = await this.spaceContext(mission.spaceId, actorId);
    } catch (error) {
      if (error instanceof MissionsError && error.code === 'NOT_FOUND') {
        throw new MissionsError('Mission not found.', 404, 'NOT_FOUND');
      }
      throw error;
    }
    this.requireRole(found!, minimum);
    return { mission, space: found!.space, role: found!.role };
  }

  private async sourcesRepo(): Promise<SourcesRepository | null> {
    if (!this.sourcesService) return null;
    try { return await this.sourcesService.repository(); } catch { return null; }
  }

  private validationCtx(spaceId: string, weeklyMinutes: number, sourceIds: string[], userCustomConceptIds?: Set<string>): PlanValidationContext {
    void spaceId;
    return { knownTopicIds: ALL_TOPIC_IDS, ownedSourceIds: new Set(sourceIds), weeklyMinutes, userCustomConceptIds: userCustomConceptIds ?? new Set() };
  }

  /** Item 7d: custom concepts only from the ORIGINAL user request payload. */
  private userCustomConceptIdsFrom(raw: unknown): Set<string> {
    const out = new Set<string>();
    if (!Array.isArray(raw)) return out;
    for (const entry of raw.slice(0, 12)) {
      const id = typeof entry === 'string' ? entry : (entry && typeof entry === 'object' && typeof (entry as any).id === 'string' ? (entry as any).id : null);
      if (id) {
        const clean = sanitizeText(id, 80);
        if (clean) out.add(clean);
      }
    }
    return out;
  }

  private async buildSnapshot(space: import('../spaces/schemas.js').StoredSpace, mission: StoredMission | null, extra: { outcome?: string; constraints?: StoredMission['constraints']; chatSummary?: string }): Promise<ContextSnapshot> {
    const [progress, reviews] = await Promise.all([
      this.store.listProgress(space.ownerId).catch(() => [] as any[]),
      this.store.listReviews(space.ownerId).catch(() => [] as any[]),
    ]);
    const srcRepo = await this.sourcesRepo();
    const sources: Array<{ id: string; title: string }> = [];
    if (srcRepo) {
      for (const sid of space.sourceIds.slice(0, 20)) {
        const row = await srcRepo.getOwnedSource(space.ownerId, sid).catch(() => null);
        if (row) sources.push({ id: row.id, title: row.title });
      }
    }
    return buildContextSnapshot({
      space,
      mission,
      outcome: extra.outcome,
      constraints: extra.constraints,
      progress: progress as any[],
      reviews: reviews as any[],
      sources,
      nowIso: this.nowIso(),
      chatSummary: extra.chatSummary,
    });
  }

  private async appendEvent(mission: StoredMission, type: string, actorId: string, opts: { stepId?: string; payload?: Record<string, unknown>; idempotencyKey?: string } = {}): Promise<StoredMissionEvent> {
    const repo = await this.repo();
    return repo.appendEvent({
      id: randomUUID(),
      missionId: mission.id,
      spaceId: mission.spaceId,
      ownerId: mission.ownerId,
      type,
      actorId,
      stepId: opts.stepId,
      payload: opts.payload,
      idempotencyKey: opts.idempotencyKey,
      createdAt: this.nowIso(),
    });
  }

  private async updateMission(mission: StoredMission, patch: Partial<StoredMission>): Promise<StoredMission> {
    const repo = await this.repo();
    const result = await repo.updateMissionAtomic(mission.id, mission.version, { ...patch, updatedAt: this.nowIso() });
    if ('missing' in result) throw new MissionsError('Mission not found.', 404, 'NOT_FOUND');
    if ('conflict' in result) {
      throw new MissionsError('This mission changed since you loaded it — reload and retry.', 409, 'VERSION_CONFLICT', false, { currentVersion: result.currentVersion });
    }
    return result.mission;
  }

  private assertVersion(mission: StoredMission, expectedVersion: unknown, required: boolean): void {
    if (expectedVersion === undefined || expectedVersion === null) {
      if (required) throw new MissionsError('Send the mission version you are acting on (expectedVersion).', 400, 'EXPECTED_VERSION_REQUIRED');
      return;
    }
    if (typeof expectedVersion !== 'number' || !Number.isInteger(expectedVersion)) {
      throw new MissionsError('expectedVersion must be an integer.', 400, 'BAD_EXPECTED_VERSION');
    }
    if (expectedVersion !== mission.version) {
      throw new MissionsError('This mission changed since you loaded it — reload and retry.', 409, 'VERSION_CONFLICT', false, { currentVersion: mission.version });
    }
  }

  private transitionMission(mission: StoredMission, to: StoredMission['status']): void {
    try {
      assertMissionTransition(mission.status, to);
    } catch (error) {
      if (error instanceof InvalidTransitionError) throw new MissionsError(error.message, 409, 'INVALID_TRANSITION');
      throw error;
    }
  }

  // --------------------------------------------------------------- plan jobs

  async requestPlan(actorId: string, input: { spaceId?: unknown; outcome?: unknown; constraints?: unknown; customConcepts?: unknown }, idempotencyKey?: string, opts: { chatSummary?: string } = {}): Promise<{ mission: StoredMission; job: StoredMissionJob; deduplicated: boolean }> {
    if (typeof input.spaceId !== 'string' || !input.spaceId) throw new MissionsError('Give the space id for this mission.', 400, 'BAD_SPACE_ID');
    if (typeof input.outcome !== 'string') throw new MissionsError('Describe the mission outcome in a sentence or two.', 400, 'BAD_OUTCOME');
    const outcome = sanitizeText(input.outcome, 1000);
    if (outcome.length < 10) throw new MissionsError('Describe the mission outcome in a sentence or two.', 400, 'BAD_OUTCOME');
    const constraints = sanitizeConstraints(input.constraints);
    return this.withLock(async () => {
      const found = await this.spaceContext(input.spaceId as string, actorId);
      this.requireRole(found, 'editor');
      const repo = await this.init();
      if (idempotencyKey) {
        const existingJob = await repo.findJobByIdempotency(actorId, idempotencyKey).catch(() => null);
        if (existingJob?.missionId) {
          const mission = await repo.getMission(existingJob.missionId);
          if (mission) return { mission, job: existingJob, deduplicated: true };
        }
      }
      await this.sweepOwner(actorId);
      const now = this.nowIso();
      const mission: StoredMission = {
        id: randomUUID(),
        spaceId: found.space.id,
        ownerId: found.space.ownerId,
        createdBy: actorId,
        outcome,
        status: 'draft',
        version: 1,
        currentPlanVersion: 0,
        ...(constraints ? { constraints } : {}),
        ...(idempotencyKey ? { idempotencyKey } : {}),
        createdAt: now,
        updatedAt: now,
      };
      const storedMission = await repo.createMission(mission);
      const job = makeJob({
        ownerId: actorId,
        spaceId: found.space.id,
        missionId: storedMission.id,
        kind: 'mission_plan',
        workflowType: 'plan',
        idempotencyKey,
        payload: {
          outcome, ...(constraints ? { constraints } : {}),
          ...(opts.chatSummary ? { chatSummary: opts.chatSummary.slice(0, 1200) } : {}),
          ...(Array.isArray(input.customConcepts) && input.customConcepts.length ? { customConcepts: [...this.userCustomConceptIdsFrom(input.customConcepts)] } : {}),
        },
        nowIso: now,
      });
      const storedJob = await repo.createJob(job);
      if (storedJob.id !== job.id && storedJob.missionId && storedJob.missionId !== storedMission.id) {
        const winner = await repo.getMission(storedJob.missionId);
        if (winner) return { mission: winner, job: storedJob, deduplicated: true };
      }
      await this.appendEvent(storedMission, 'mission_created', actorId, { payload: { jobId: storedJob.id, via: 'plan' } });
      await this.appendEvent(storedMission, 'plan_requested', actorId, { payload: { jobId: storedJob.id } });
      this.dispatch(storedJob.id);
      return { mission: storedMission, job: storedJob, deduplicated: storedJob.id !== job.id };
    });
  }

  async createFromTemplate(actorId: string, input: { spaceId?: unknown; templateId?: unknown }, idempotencyKey?: string): Promise<{ mission: StoredMission; planVersion: StoredPlanVersion }> {
    if (typeof input.spaceId !== 'string' || !input.spaceId) throw new MissionsError('Give the space id for this mission.', 400, 'BAD_SPACE_ID');
    if (typeof input.templateId !== 'string' || !input.templateId) throw new MissionsError('Give a template id.', 400, 'BAD_TEMPLATE_ID');
    const template = getTemplate(input.templateId);
    if (!template) throw new MissionsError('Unknown space template.', 400, 'UNKNOWN_TEMPLATE');
    return this.withLock(async () => {
      const found = await this.spaceContext(input.spaceId as string, actorId);
      this.requireRole(found, 'editor');
      const repo = await this.init();
      if (idempotencyKey) {
        const existing = await repo.findMissionByIdempotency(found.space.ownerId, idempotencyKey).catch(() => null);
        if (existing?.templateId === template.templateId && existing.spaceId === found.space.id) {
          const pv = await repo.getPlanVersion(existing.id, existing.currentPlanVersion);
          if (pv) return { mission: existing, planVersion: pv };
        }
      }
      const progress = await this.store.listProgress(found.space.ownerId).catch(() => [] as any[]);
      const completedTopicIds = (progress as any[]).filter((p) => p?.completed && typeof p.topicId === 'string').map((p) => p.topicId as string);
      const plan = buildStarterMissionPlan(template, { completedTopicIds });
      const issues = validatePlan(plan, this.validationCtx(found.space.id, found.space.weeklyMinutes, found.space.sourceIds));
      if (hasErrors(issues)) {
        throw new MissionsError('The template starter plan failed validation.', 500, 'TEMPLATE_INVALID', true);
      }
      const now = this.nowIso();
      const mission: StoredMission = {
        id: randomUUID(),
        spaceId: found.space.id,
        ownerId: found.space.ownerId,
        createdBy: actorId,
        outcome: plan.outcome,
        status: 'awaiting_approval',
        version: 1,
        currentPlanVersion: 1,
        templateId: template.templateId,
        ...(idempotencyKey ? { idempotencyKey } : {}),
        createdAt: now,
        updatedAt: now,
      };
      const storedMission = await repo.createMission(mission);
      const pv: StoredPlanVersion = {
        id: randomUUID(),
        missionId: storedMission.id,
        version: 1,
        plan,
        payloadHash: planPayloadHash(plan),
        workflowVersion: MISSIONS_WORKFLOW_VERSION,
        status: 'draft',
        source: 'template',
        ...(issues.length ? { issues } : {}),
        createdBy: actorId,
        createdAt: now,
      };
      const storedPv = await repo.createPlanVersion(pv);
      await this.appendEvent(storedMission, 'mission_created', actorId, { payload: { templateId: template.templateId, via: 'template' } });
      await this.appendEvent(storedMission, 'plan_proposed', actorId, { payload: { planVersion: storedPv.version, payloadHash: storedPv.payloadHash, source: 'template' } });
      return { mission: storedMission, planVersion: storedPv };
    });
  }

  // ------------------------------------------------------------------- adapt

  async requestAdaptation(actorId: string, missionId: string, input: { reason?: unknown; customConcepts?: unknown }, idempotencyKey?: string): Promise<{ job: StoredMissionJob; deduplicated: boolean }> {
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'editor');
      if (typeof input.reason !== 'string') throw new MissionsError('Tell us why the plan should adapt.', 400, 'BAD_REASON');
      const reason = sanitizeText(input.reason, 1000);
      if (reason.length < 3) throw new MissionsError('Tell us why the plan should adapt.', 400, 'BAD_REASON');
      if (!['active', 'paused', 'ready', 'needs_revision'].includes(mission.status)) {
        throw new MissionsError('This mission cannot be adapted right now.', 409, 'INVALID_TRANSITION');
      }
      const repo = await this.init();
      if (idempotencyKey) {
        const existing = await repo.findJobByIdempotency(actorId, idempotencyKey).catch(() => null);
        if (existing) return { job: existing, deduplicated: true };
      }
      await this.sweepOwner(actorId);
      const job = makeJob({
        ownerId: actorId,
        spaceId: mission.spaceId,
        missionId: mission.id,
        kind: 'mission_adaptation',
        workflowType: 'adaptation',
        idempotencyKey,
        payload: {
          reason,
          ...(Array.isArray(input.customConcepts) && input.customConcepts.length ? { customConcepts: [...this.userCustomConceptIdsFrom(input.customConcepts)] } : {}),
        },
        nowIso: this.nowIso(),
      });
      const stored = await repo.createJob(job);
      this.dispatch(stored.id);
      return { job: stored, deduplicated: stored.id !== job.id };
    });
  }

  // ------------------------------------------------------------------ assess

  async requestAssessment(actorId: string, missionId: string, stepId: string, idempotencyKey?: string): Promise<{ job: StoredMissionJob; deduplicated: boolean }> {
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'editor');
      const repo = await this.init();
      const step = await repo.getStep(mission, stepId);
      if (!step) throw new MissionsError('Step not found.', 404, 'STEP_NOT_FOUND');
      if (step.state === 'awaiting_submission') {
        throw new MissionsError('This step is waiting for your attempt answers — submit them instead of re-assessing.', 409, 'STEP_AWAITING_ATTEMPT');
      }
      if (step.state !== 'submitted') {
        throw new MissionsError(`This step cannot be assessed from ${step.state} — submit work first.`, 409, 'INVALID_TRANSITION');
      }
      if (idempotencyKey) {
        const existing = await repo.findJobByIdempotency(actorId, idempotencyKey).catch(() => null);
        if (existing) return { job: existing, deduplicated: true };
      }
      await this.sweepOwner(actorId);
      const job = makeJob({
        ownerId: actorId,
        spaceId: mission.spaceId,
        missionId: mission.id,
        stepId,
        kind: 'mission_evaluation',
        workflowType: 'assess',
        idempotencyKey,
        payload: { stepId },
        nowIso: this.nowIso(),
      });
      const stored = await repo.createJob(job);
      this.dispatch(stored.id);
      return { job: stored, deduplicated: stored.id !== job.id };
    });
  }

  async requestCompleteReview(actorId: string, missionId: string, idempotencyKey?: string): Promise<{ job: StoredMissionJob; deduplicated: boolean }> {
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'owner');
      if (!['active', 'paused', 'ready', 'needs_revision'].includes(mission.status)) {
        throw new MissionsError('This mission cannot be reviewed for completion right now.', 409, 'INVALID_TRANSITION');
      }
      const repo = await this.init();
      if (idempotencyKey) {
        const existing = await repo.findJobByIdempotency(actorId, idempotencyKey).catch(() => null);
        if (existing?.workflowType === 'complete_review') return { job: existing, deduplicated: true };
      }
      await this.sweepOwner(actorId);
      const job = makeJob({
        ownerId: actorId,
        spaceId: mission.spaceId,
        missionId: mission.id,
        kind: 'mission_evaluation',
        workflowType: 'complete_review',
        idempotencyKey,
        payload: { preState: mission.status },
        nowIso: this.nowIso(),
      });
      const stored = await repo.createJob(job);
      if (stored.id === job.id) {
        this.transitionMission(mission, 'evaluating');
        await this.updateMission(mission, { status: 'evaluating', preEvaluationStatus: mission.status });
      }
      this.dispatch(stored.id);
      return { job: stored, deduplicated: stored.id !== job.id };
    });
  }

  // -------------------------------------------------------------------- jobs

  async getJob(actorId: string, jobId: string): Promise<StoredMissionJob | null> {
    const repo = await this.init();
    const job = await repo.getJob(jobId);
    if (!job) return null;
    const found = await this.spacesService?.getSpaceWithRole(job.spaceId, actorId).catch(() => null);
    if (!found) return null;
    await this.sweepOwner(job.ownerId);
    return repo.getJob(jobId);
  }

  async cancelJob(actorId: string, jobId: string) {
    const repo = await this.init();
    const job = await repo.getJob(jobId);
    if (!job) return null;
    const found = await this.spacesService?.getSpaceWithRole(job.spaceId, actorId).catch(() => null);
    if (!found) return null;
    this.requireRole(found, 'editor');
    if (job.status !== 'queued' && job.status !== 'running') return job;
    const cancelled = await repo.updateJob(jobId, {
      status: 'cancelled', errorCode: 'cancelled', retryable: false, updatedAt: this.nowIso(),
    }, job.fencingToken, true);
    const next = cancelled || job;
    if (cancelled) await publishJob(this.publish, cancelled).catch(() => undefined);
    if (job.workflowType === 'complete_review' && job.missionId) {
      await this.restoreAfterEvaluation(job.missionId).catch(() => undefined);
    }
    return next;
  }


  /** Item 4: background-sweeper entry — recover stale jobs for ALL owners
   *  (bounded), reusing the owner-scoped sweeper+dispatch per owner found. */
  async sweepStaleOnce(limit = 10): Promise<number> {
    try {
      const repo = await this.repo();
      const stale = await repo.listStaleJobs(this.nowIso(), limit);
      const owners = [...new Set(stale.map((j) => j.ownerId))].slice(0, limit);
      for (const ownerId of owners) await this.sweepOwner(ownerId);
      return owners.length;
    } catch (error) {
      console.error('[missions] global stale sweep failed', String((error as Error)?.message || error).slice(0, 200));
      return 0;
    }
  }

  private async sweepOwner(ownerId: string): Promise<void> {
    try {
      const repo = await this.repo();
      const { recovered, requeueIds } = await recoverStaleJobs(repo, ownerId, this.publish, this.nowMs());
      for (const job of recovered) {
        if (job.workflowType === 'complete_review' && job.missionId) {
          await this.restoreAfterEvaluation(job.missionId).catch(() => undefined);
        }
      }
      for (const id of requeueIds) this.dispatch(id);
    } catch (error) {
      console.error('[missions] stale sweep failed', String((error as Error)?.message || error).slice(0, 200));
    }
  }

  private async restoreAfterEvaluation(missionId: string): Promise<void> {
    const repo = await this.repo();
    const mission = await repo.getMission(missionId);
    if (!mission || mission.status !== 'evaluating') return;
    const restore = mission.preEvaluationStatus && mission.preEvaluationStatus !== 'evaluating'
      ? mission.preEvaluationStatus : 'active';
    await repo.updateMissionAtomic(mission.id, mission.version, {
      status: restore, preEvaluationStatus: null, updatedAt: this.nowIso(),
    }).catch(() => undefined);
  }

  private dispatch(jobId: string) {
    void this.executeJob(jobId).catch(async (error) => {
      console.error('[missions] job dispatch failed', String((error as Error)?.message || error).slice(0, 200));
      try {
        const repo = await this.repo();
        const cur = await repo.getJob(jobId);
        if (cur && (cur.status === 'queued' || cur.status === 'running')) {
          const failed = await repo.updateJob(jobId, { status: 'failed', errorCode: 'dispatch_failed', retryable: true, updatedAt: this.nowIso() }, cur.fencingToken, true).catch(() => null);
          if (failed) await publishJob(this.publish, failed).catch(() => undefined);
          if (cur.workflowType === 'complete_review' && cur.missionId) await this.restoreAfterEvaluation(cur.missionId).catch(() => undefined);
        }
      } catch { /* logged above */ }
    });
  }

  private async executeJob(jobId: string): Promise<void> {
    const repo = await this.repo();
    let claimed: StoredMissionJob | null = null;
    try {
      claimed = await claimJob(repo, jobId, this.nowIso(), this.nowMs());
    } catch (error) {
      console.error('[missions] job claim failed', { missions: true, jobId, error: String((error as Error)?.message || error).slice(0, 200) });
      return;
    }
    if (!claimed) return;
    const token = claimed.fencingToken;
    const deadlineAt = this.nowMs() + MAX_JOB_MS;
    const heartbeat = setInterval(() => {
      void repo.updateJob(jobId, { leaseExpiresAt: new Date(this.nowMs() + LEASE_MS).toISOString(), updatedAt: this.nowIso() }, token).catch(() => undefined);
    }, 20_000);
    (heartbeat as { unref?: () => void }).unref?.();
    const assertActive = async () => {
      const cur = await repo.getJob(jobId).catch(() => null);
      if (!cur || cur.fencingToken !== token || cur.status === 'cancelled' || cur.status === 'completed' || cur.status === 'failed') throw new JobCancelledError();
      if (this.nowMs() > deadlineAt) throw new MissionsError('The job exceeded its time budget.', 504, 'JOB_TIMEOUT', true);
    };
    try {
      await publishJob(this.publish, claimed);
      let result: Record<string, unknown>;
      if (claimed.kind === 'mission_plan') result = await this.runPlanJob(claimed, assertActive);
      else if (claimed.kind === 'mission_adaptation') result = await this.runAdaptationJob(claimed, assertActive);
      else if (claimed.workflowType === 'complete_review') result = await this.runCompleteReviewJob(claimed, assertActive);
      else result = await this.runAssessJob(claimed, assertActive);
      await assertActive();
      const done = await repo.updateJob(jobId, { status: 'completed', result, updatedAt: this.nowIso() }, token);
      if (done) await publishJob(this.publish, done);
    } catch (error) {
      if (error instanceof JobCancelledError) {
        if (claimed.workflowType === 'complete_review' && claimed.missionId) await this.restoreAfterEvaluation(claimed.missionId).catch(() => undefined);
        return;
      }
      const cur = await repo.getJob(jobId).catch(() => null);
      if (cur?.status === 'cancelled') {
        if (claimed.workflowType === 'complete_review' && claimed.missionId) await this.restoreAfterEvaluation(claimed.missionId).catch(() => undefined);
        return;
      }
      console.error('[missions] job failed', { missions: true, jobId, kind: claimed.kind, error: String((error as Error)?.message || error).slice(0, 300) });
      const failed = await repo.updateJob(jobId, {
        status: 'failed',
        errorCode: error instanceof MissionsError ? error.code : 'job_failed',
        retryable: true,
        updatedAt: this.nowIso(),
      }, token).catch(() => null);
      if (failed) await publishJob(this.publish, failed).catch(() => undefined);
      if (claimed.workflowType === 'complete_review' && claimed.missionId) await this.restoreAfterEvaluation(claimed.missionId).catch(() => undefined);
    } finally {
      clearInterval(heartbeat);
    }
  }

  private async askModelPlan(messages: Array<{ role: 'system' | 'user'; content: string }>, userCustomConceptIds?: Set<string>): Promise<MissionPlan | null> {
    const out = await this.callLlm(messages);
    const parsed = parseJsonObject(out.text);
    return parsed ? sanitizePlan(parsed, { userCustomConceptIds }) : null;
  }

  private async nextPlanVersion(missionId: string): Promise<number> {
    // Item 7f: atomic counter ($inc) — concurrent plan jobs can no longer
    // compute the same next version from a stale list.
    const repo = await this.repo();
    return repo.nextPlanVersion(missionId);
  }

  private async runPlanJob(job: StoredMissionJob, assertActive: () => Promise<void>): Promise<Record<string, unknown>> {
    const repo = await this.repo();
    const mission = job.missionId ? await repo.getMission(job.missionId) : null;
    if (!mission) throw new MissionsError('Mission not found for plan job.', 404, 'NOT_FOUND');
    const spacesRepo = await this.spacesService!.repository();
    const space = await spacesRepo.getSpace(job.spaceId);
    if (!space) throw new MissionsError('Space not found for plan job.', 404, 'NOT_FOUND');
    const outcome = String(job.payload?.outcome || mission.outcome);
    const constraints = (job.payload?.constraints || undefined) as StoredMission['constraints'];
    const chatSummary = typeof job.payload?.chatSummary === 'string' ? job.payload.chatSummary : undefined;
    const snapshot = await this.buildSnapshot(space, mission, { outcome, constraints, chatSummary });
    const userCustomIds = this.userCustomConceptIdsFrom(job.payload?.customConcepts);
    const ctx = this.validationCtx(space.id, constraints?.weeklyMinutes || space.weeklyMinutes, space.sourceIds, userCustomIds);

    let plan: MissionPlan | null = null;
    let issues: ReturnType<typeof validatePlan> = [];
    let source: StoredPlanVersion['source'] = 'llm';
    if (this.llmAvailable()) {
      try {
        plan = await this.askModelPlan(planPrompt(snapshot), userCustomIds);
        if (plan) {
          issues = validatePlan(plan, ctx);
          if (hasErrors(issues)) {
            const repairMessages = issues.filter((i) => i.severity === 'error').map((i) => `${i.code}${i.stepId ? ` (${i.stepId})` : ''}: ${i.message}`);
            const repaired = await this.askModelPlan(planPrompt(snapshot, repairMessages), userCustomIds);
            if (repaired) { plan = repaired; issues = validatePlan(plan, ctx); }
          }
        }
      } catch (error) {
        if (error instanceof JobCancelledError) throw error;
        console.error('[missions] plan LLM failed', String((error as Error)?.message || error).slice(0, 200));
        plan = null;
      }
    }
    if (!plan) {
      // Honest deterministic fallback: template starter when the space has one,
      // otherwise a needs_revision draft carrying a model_unavailable issue.
      const template = space.templateId ? getTemplate(space.templateId) : null;
      if (template) {
        plan = buildStarterMissionPlan(template, { outcome });
        issues = validatePlan(plan, ctx);
        source = 'fallback';
      } else {
        plan = { outcome, successCriteria: [], steps: [] };
        issues = [{ severity: 'error', code: 'MODEL_UNAVAILABLE', message: 'No model is configured, so a plan cannot be drafted yet. Configure an LLM or start from a template mission.' }];
        source = 'fallback';
      }
    }
    await assertActive();
    const fresh = await repo.getMission(mission.id);
    if (!fresh || fresh.status === 'cancelled') throw new JobCancelledError();
    const version = await this.nextPlanVersion(mission.id);
    const needsRevision = hasErrors(issues);
    const pv: StoredPlanVersion = {
      id: randomUUID(),
      missionId: mission.id,
      version,
      plan,
      payloadHash: planPayloadHash(plan),
      workflowVersion: MISSIONS_WORKFLOW_VERSION,
      status: needsRevision ? 'needs_revision' : 'draft',
      source,
      ...(issues.length ? { issues } : {}),
      createdBy: job.ownerId,
      createdByJobId: job.id,
      createdAt: this.nowIso(),
    };
    const stored = await repo.createPlanVersion(pv);
    await this.appendEvent(fresh, needsRevision ? 'plan_needs_revision' : 'plan_proposed', job.ownerId, {
      payload: { planVersion: stored.version, payloadHash: stored.payloadHash, source, issueCodes: issues.filter((i) => i.severity === 'error').map((i) => i.code) },
    });
    return { missionId: mission.id, planVersion: stored.version, payloadHash: stored.payloadHash, needsRevision, source };
  }

  private async runAdaptationJob(job: StoredMissionJob, assertActive: () => Promise<void>): Promise<Record<string, unknown>> {
    const repo = await this.repo();
    const mission = job.missionId ? await repo.getMission(job.missionId) : null;
    if (!mission) throw new MissionsError('Mission not found for adaptation job.', 404, 'NOT_FOUND');
    const current = await repo.getPlanVersion(mission.id, mission.currentPlanVersion);
    if (!current) throw new MissionsError('Current approved plan not found.', 404, 'NOT_FOUND');
    const spacesRepo = await this.spacesService!.repository();
    const space = await spacesRepo.getSpace(job.spaceId);
    if (!space) throw new MissionsError('Space not found for adaptation job.', 404, 'NOT_FOUND');
    const reason = String(job.payload?.reason || '');
    const snapshot = await this.buildSnapshot(space, mission, {});
    const userCustomIds = this.userCustomConceptIdsFrom(job.payload?.customConcepts);
    const ctx = this.validationCtx(space.id, space.weeklyMinutes, space.sourceIds, userCustomIds);

    let plan: MissionPlan | null = null;
    let issues: ReturnType<typeof validatePlan> = [];
    let source: StoredPlanVersion['source'] = 'llm';
    if (this.llmAvailable()) {
      try {
        plan = await this.askModelPlan(adaptationPrompt(snapshot, current.plan, reason), userCustomIds);
        if (plan) {
          issues = validatePlan(plan, ctx);
          if (hasErrors(issues)) {
            const repairMessages = issues.filter((i) => i.severity === 'error').map((i) => `${i.code}${i.stepId ? ` (${i.stepId})` : ''}: ${i.message}`);
            const repaired = await this.askModelPlan(adaptationPrompt(snapshot, current.plan, reason, repairMessages), userCustomIds);
            if (repaired) { plan = repaired; issues = validatePlan(plan, ctx); }
          }
        }
      } catch (error) {
        if (error instanceof JobCancelledError) throw error;
        console.error('[missions] adaptation LLM failed', String((error as Error)?.message || error).slice(0, 200));
        plan = null;
      }
    }
    if (!plan) {
      plan = current.plan;
      issues = [{ severity: 'error', code: 'MODEL_UNAVAILABLE', message: 'No model is configured, so an adaptation cannot be drafted yet.' }];
      source = 'fallback';
    }
    await assertActive();
    const fresh = await repo.getMission(mission.id);
    if (!fresh || fresh.status === 'cancelled') throw new JobCancelledError();
    const needsRevision = hasErrors(issues);
    const diff = diffPlans(current.plan, plan);
    const version = await this.nextPlanVersion(mission.id);
    const pv: StoredPlanVersion = {
      id: randomUUID(),
      missionId: mission.id,
      version,
      plan,
      payloadHash: planPayloadHash(plan),
      workflowVersion: MISSIONS_WORKFLOW_VERSION,
      status: needsRevision ? 'needs_revision' : 'draft',
      source,
      ...(issues.length ? { issues } : {}),
      diff,
      createdBy: job.ownerId,
      createdByJobId: job.id,
      createdAt: this.nowIso(),
    };
    const stored = await repo.createPlanVersion(pv);
    if (!needsRevision) {
      await this.updateMission(fresh, { pendingPlanVersion: stored.version });
    }
    await this.appendEvent(fresh, 'adaptation_proposed', job.ownerId, {
      payload: { planVersion: stored.version, payloadHash: stored.payloadHash, needsRevision, diff },
    });
    return { missionId: mission.id, planVersion: stored.version, payloadHash: stored.payloadHash, needsRevision, diff, source };
  }

  // ------------------------------------------------------------- job runners

  private async findArtifactFor(ownerId: string, actorId: string, artifactId: string) {
    const srcRepo = await this.sourcesRepo();
    if (!srcRepo) return null;
    const byOwner = await srcRepo.getArtifact(ownerId, artifactId).catch(() => null);
    if (byOwner) return byOwner;
    if (actorId !== ownerId) return srcRepo.getArtifact(actorId, artifactId).catch(() => null);
    return null;
  }

  private async sourceExists(sourceId: string, ownerId: string, actorId: string): Promise<boolean> {
    const srcRepo = await this.sourcesRepo();
    if (!srcRepo) return false;
    const byOwner = await srcRepo.getOwnedSource(ownerId, sourceId).catch(() => null);
    if (byOwner && byOwner.status !== 'deleted') return true;
    if (actorId !== ownerId) {
      const byActor = await srcRepo.getOwnedSource(actorId, sourceId).catch(() => null);
      return !!byActor && byActor.status !== 'deleted';
    }
    return false;
  }

  private async applyStepPass(mission: StoredMission, step: StoredMissionStep, assessment: StepAssessment, actorId: string): Promise<StoredMissionStep> {
    // Item 7b: illegal pass transitions throw (surfaced as the job error)
    // instead of silently forcing state.
    try {
      assertStepTransition(step.state, 'passed');
    } catch (error) {
      if (error instanceof InvalidTransitionError) throw new MissionsError(error.message, 409, 'INVALID_TRANSITION');
      throw error;
    }
    const repo = await this.repo();
    const updated = await repo.updateStep(step.id, {
      state: 'passed', assessment, awaitingConfirm: null, version: step.version + 1, updatedAt: this.nowIso(),
    });
    const next = updated || step;
    await this.appendEvent(mission, 'step_passed', actorId, { stepId: step.stepId, payload: { kind: assessment.kind, score: assessment.score ?? null } });
    await this.unlockDependents(mission, actorId);
    return next;
  }

  private async applyStepNeedsRevision(mission: StoredMission, step: StoredMissionStep, assessment: StepAssessment, actorId: string): Promise<StoredMissionStep> {
    const repo = await this.repo();
    let state: StoredMissionStep['state'] = 'needs_revision';
    try { assertStepTransition(step.state, state); } catch { state = step.state === 'passed' ? 'passed' : 'needs_revision'; }
    const updated = await repo.updateStep(step.id, {
      state, assessment, awaitingConfirm: null, version: step.version + 1, updatedAt: this.nowIso(),
    });
    const next = updated || step;
    await this.appendEvent(mission, 'step_needs_revision', actorId, { stepId: step.stepId, payload: { kind: assessment.kind, score: assessment.score ?? null, feedback: assessment.feedback } });
    // Item 7c: a quiz-diagnose attempt informs dependents even on failure.
    await this.unlockDependents(mission, actorId).catch(() => undefined);
    return next;
  }

  /** M12: first missing sourceRef for a step (owned+alive), or null. */
  private async missingSourceRef(step: StoredMissionStep, mission: StoredMission, actorId: string): Promise<string | null> {
    for (const ref of step.sourceRefs || []) {
      if (!(await this.sourceExists(ref, mission.ownerId, actorId))) return ref;
    }
    return null;
  }

  /** M12: source vanished mid-flight — needs_revision assessment, then blocked. */
  private async blockForMissingSource(mission: StoredMission, step: StoredMissionStep, ref: string, actorId: string): Promise<Record<string, unknown>> {
    const assessment: StepAssessment = {
      kind: 'deterministic', passed: false, score: null, checkedAt: this.nowIso(),
      details: { reason: 'source_missing', sourceId: ref },
      feedback: 'A source linked to this step was deleted — the step is blocked until the plan is adapted.',
    };
    const revised = await this.applyStepNeedsRevision(mission, step, assessment, actorId);
    const repo = await this.repo();
    await repo.updateStep(revised.id, {
      state: 'blocked', sourceBlockedSourceId: ref, version: revised.version + 1, updatedAt: this.nowIso(),
    });
    await this.appendEvent(mission, 'step_blocked', actorId, { stepId: step.stepId, payload: { sourceId: ref } });
    return { outcome: 'needs_revision', stepId: step.stepId, reason: 'source_missing', sourceId: ref };
  }

  private async runAssessJob(job: StoredMissionJob, assertActive: () => Promise<void>): Promise<Record<string, unknown>> {
    const repo = await this.repo();
    const mission = job.missionId ? await repo.getMission(job.missionId) : null;
    if (!mission) throw new MissionsError('Mission not found for assess job.', 404, 'NOT_FOUND');
    const stepId = String(job.payload?.stepId || job.stepId || '');
    const step = await repo.getStep(mission, stepId);
    if (!step) throw new MissionsError('Step not found for assess job.', 404, 'STEP_NOT_FOUND');
    await assertActive();
    const actorId = job.ownerId;
    // M12: assess-time sourceRefs recheck for EVERY validation type — a
    // source deleted mid-flight blocks the step before any pass/issue
    // branch (quiz/manual_ack/teach_back included), matching the lazy
    // ensureSourceBlocks guard on read paths.
    const missingRef = await this.missingSourceRef(step, mission, actorId);
    if (missingRef) return this.blockForMissingSource(mission, step, missingRef, actorId);
    const output = step.output;
    if (!output) {
      const assessment: StepAssessment = {
        kind: 'deterministic', passed: false, score: null, checkedAt: this.nowIso(),
        details: { reason: 'no_output' },
      };
      await this.applyStepNeedsRevision(mission, step, assessment, actorId);
      return { outcome: 'needs_revision', stepId, reason: 'no_output' };
    }
    const type = step.validation.type;
    if (type === 'quiz') {
      const count = step.validation.params?.questionCount ?? 5;
      // M7: seed carries the attempt ordinal (step.version, bumped every
      // assess/submit cycle) + a fresh assessment id, so each attempt draws
      // a different selection from the full pool (see pickQuizQuestions).
      const assessmentId = randomUUID();
      const picks = pickQuizQuestions({ conceptIds: step.conceptIds, questionCount: count, seedKey: `${step.id}:${step.version}:${step.updatedAt}:${assessmentId}` });
      if (!picks.length) {
        const assessment: StepAssessment = {
          kind: 'deterministic', passed: false, score: null, checkedAt: this.nowIso(),
          details: { reason: 'no_questions_available' },
          feedback: 'No practice questions are available for these concepts yet — pick catalog concepts or adapt the plan.',
        };
        await this.applyStepNeedsRevision(mission, step, assessment, actorId);
        return { outcome: 'needs_revision', stepId, reason: 'no_questions_available' };
      }
      const updated = await repo.updateStep(step.id, {
        state: 'awaiting_submission',
        issuedQuestions: picks.map((q) => ({ id: q.id, question: q.question, options: [...q.options], answer: q.answer, explanation: q.explanation })),
        assessment: null, awaitingConfirm: null, lastAttemptHash: null,
        version: step.version + 1, updatedAt: this.nowIso(),
      });
      void updated;
      await this.appendEvent(mission, 'questions_issued', actorId, { stepId, payload: { questionCount: picks.length } });
      return { outcome: 'awaiting_submission', stepId, questionCount: picks.length };
    }
    await assertActive();
    if (type === 'manual_ack') {
      const assessment: StepAssessment = {
        kind: 'manual_ack', passed: true, score: null, checkedAt: this.nowIso(),
        details: { label: 'unverified' },
        feedback: 'Accepted on your acknowledgement — this evidence is labelled unverified.',
      };
      const passed = await this.applyStepPass(mission, step, assessment, actorId);
      return { outcome: 'passed', stepId, stepState: passed.state };
    }
    if (type === 'linked_artifact') {
      const artifact = output.artifactId ? await this.findArtifactFor(mission.ownerId, actorId, output.artifactId) : null;
      const assessment: StepAssessment = {
        kind: 'deterministic', passed: !!artifact, score: artifact ? 100 : 0, checkedAt: this.nowIso(),
        details: { artifactId: output.artifactId || null, found: !!artifact },
        ...(artifact ? {} : { feedback: 'The linked artifact was not found — attach an existing artifact and resubmit.' }),
      };
      if (artifact) await this.applyStepPass(mission, step, assessment, actorId);
      else await this.applyStepNeedsRevision(mission, step, assessment, actorId);
      return { outcome: artifact ? 'passed' : 'needs_revision', stepId };
    }
    if (type === 'artifact_schema') {
      // Item 7h: named refs in the plan contract are enforced — when
      // expectedOutputs names artifactIds/sourceIds, only those specific
      // refs satisfy the step. Text passes only with a positive minChars
      // actually specified in the plan (no silent minChars=0 free pass).
      const minChars = step.validation.params?.minChars ?? step.expectedOutputs.minChars ?? 0;
      const textOk = minChars > 0 && typeof output.text === 'string' && output.text.length >= minChars;
      const namedArtifacts = step.expectedOutputs.artifactIds || [];
      const namedSources = [...new Set([...(step.expectedOutputs.sourceIds || []), ...step.sourceRefs])];
      const artifactNamed = !!output.artifactId && (namedArtifacts.length === 0 || namedArtifacts.includes(output.artifactId));
      const artifact = artifactNamed && output.artifactId ? await this.findArtifactFor(mission.ownerId, actorId, output.artifactId) : null;
      const sourceNamed = !!output.sourceId && (namedSources.length === 0 || namedSources.includes(output.sourceId));
      const sourceOk = sourceNamed && output.sourceId ? await this.sourceExists(output.sourceId, mission.ownerId, actorId) : false;
      const passed = textOk || !!artifact || sourceOk;
      const assessment: StepAssessment = {
        kind: 'deterministic', passed, score: passed ? 100 : 0, checkedAt: this.nowIso(),
        details: { minChars, textChars: typeof output.text === 'string' ? output.text.length : 0, hasArtifact: !!artifact, hasSource: sourceOk, namedArtifacts, namedSources },
        ...(passed ? {} : { feedback: `Evidence does not meet the schema (needs at least ${minChars} characters of text${namedArtifacts.length ? ', one of the named artifacts' : ''}${namedSources.length ? ', or one of the named sources' : ''}).` }),
      };
      if (passed) await this.applyStepPass(mission, step, assessment, actorId);
      else await this.applyStepNeedsRevision(mission, step, assessment, actorId);
      return { outcome: passed ? 'passed' : 'needs_revision', stepId };
    }
    // teach_back — LLM rubric is advisory; a final assess step still needs
    // the space owner's confirmation before it counts as passed.
    const learnerText = typeof output.text === 'string' ? output.text : '';
    const threshold = step.validation.params?.rubricThreshold ?? 70;
    if (!this.llmAvailable()) {
      const assessment: StepAssessment = {
        kind: 'llm_advisory', passed: false, score: null, threshold, checkedAt: this.nowIso(),
        details: { reason: 'model_unavailable' },
        feedback: 'No model is configured to judge this teach-back yet — it will be marked as soon as one is available.',
      };
      await this.applyStepNeedsRevision(mission, step, assessment, actorId);
      return { outcome: 'needs_revision', stepId, reason: 'model_unavailable' };
    }
    let score: number | null = null;
    let feedback: string | undefined;
    try {
      const out = await this.callLlm(teachBackPrompt({
        stepTitle: step.title, stepOutcome: step.outcome, conceptIds: step.conceptIds, learnerText,
      }));
      const parsed = parseJsonObject(out.text);
      if (parsed && typeof parsed.score === 'number' && Number.isFinite(parsed.score)) {
        score = Math.max(0, Math.min(100, Math.round(parsed.score)));
        feedback = typeof parsed.feedback === 'string' ? sanitizeText(parsed.feedback, 1000) : undefined;
      }
    } catch (error) {
      console.error('[missions] teach-back judge failed', String((error as Error)?.message || error).slice(0, 200));
    }
    if (score === null) {
      const assessment: StepAssessment = {
        kind: 'llm_advisory', passed: false, score: null, threshold, checkedAt: this.nowIso(),
        details: { reason: 'rubric_unavailable' },
        feedback: 'The teach-back rubric could not be produced — please resubmit.',
      };
      await this.applyStepNeedsRevision(mission, step, assessment, actorId);
      return { outcome: 'needs_revision', stepId, reason: 'rubric_unavailable' };
    }
    await assertActive();
    const advisoryPassed = score >= threshold;
    if (!advisoryPassed) {
      const assessment: StepAssessment = {
        kind: 'llm_advisory', passed: false, score, threshold, checkedAt: this.nowIso(), feedback,
      };
      await this.applyStepNeedsRevision(mission, step, assessment, actorId);
      return { outcome: 'needs_revision', stepId, score };
    }
    // Item 7g: ALL kinds require owner confirm — the old non-assess
    // auto-pass let an LLM rubric alone complete a step.
    const assessment: StepAssessment = {
      kind: 'llm_advisory', passed: false, advisoryPassed: true, score, threshold, checkedAt: this.nowIso(), feedback,
    };
    await repo.updateStep(step.id, {
      assessment,
      awaitingConfirm: { score, feedback, at: this.nowIso() },
      version: step.version + 1, updatedAt: this.nowIso(),
    });
    await this.appendEvent(mission, 'step_advisory_passed', actorId, { stepId, payload: { score, threshold } });
    return { outcome: 'passed_advisory', stepId, score, threshold };
  }

  private async runCompleteReviewJob(job: StoredMissionJob, assertActive: () => Promise<void>): Promise<Record<string, unknown>> {
    const repo = await this.repo();
    const mission = job.missionId ? await repo.getMission(job.missionId) : null;
    if (!mission) throw new MissionsError('Mission not found for complete-review job.', 404, 'NOT_FOUND');
    const preState = (job.payload?.preState as StoredMission['status']) || mission.preEvaluationStatus || 'active';
    const plan = await repo.getPlanVersion(mission.id, mission.currentPlanVersion);
    if (!plan) throw new MissionsError('Approved plan not found for complete review.', 404, 'NOT_FOUND');
    const gaps: Array<{ stepId: string; reason: string }> = [];
    const passedKinds: string[] = [];
    for (const planStep of plan.plan.steps) {
      if (planStep.optional) continue;
      const record = await repo.getStep(mission, planStep.stepId);
      if (!record) { gaps.push({ stepId: planStep.stepId, reason: 'missing' }); continue; }
      if (record.state !== 'passed') {
        const reason = record.state === 'skipped_with_reason' ? 'skipped_required'
          : record.state === 'needs_revision' ? 'needs_revision'
          : record.state === 'blocked' ? 'blocked'
          : 'not_passed';
        gaps.push({ stepId: planStep.stepId, reason });
      } else {
        passedKinds.push(record.assessment?.kind || 'deterministic');
      }
    }
    // M6: zero REQUIRED steps can never complete vacuously.
    const requiredTotal = plan.plan.steps.filter((s) => !s.optional).length;
    if (requiredTotal === 0) gaps.push({ stepId: '', reason: 'no_required_steps' });
    await assertActive();
    const fresh = await repo.getMission(mission.id);
    if (!fresh) throw new MissionsError('Mission not found for complete review.', 404, 'NOT_FOUND');
    if (gaps.length) {
      await this.appendEvent(fresh, 'evaluation_completed', job.ownerId, { payload: { outcome: 'needs_revision', gaps } });
      const restore = preState === 'evaluating' ? 'active' : preState;
      await repo.updateMissionAtomic(fresh.id, fresh.version, {
        status: restore, preEvaluationStatus: null,
        completion: { gaps },
        updatedAt: this.nowIso(),
      }).catch(async () => {
        const again = await repo.getMission(fresh.id);
        if (again) await repo.updateMissionAtomic(again.id, again.version, { status: restore, preEvaluationStatus: null, completion: { gaps }, updatedAt: this.nowIso() });
      });
      return { outcome: 'needs_revision', gaps };
    }
    const deterministic = passedKinds.filter((k) => k === 'deterministic').length;
    const evidenceLevel: EvidenceLevel = passedKinds.length === 0 ? 'self_acknowledged'
      : deterministic === passedKinds.length ? 'verified'
      : deterministic > 0 ? 'mixed'
      : 'self_acknowledged';
    await this.appendEvent(fresh, 'evaluation_completed', job.ownerId, { payload: { outcome: 'completed', evidenceLevel } });
    await repo.updateMissionAtomic(fresh.id, fresh.version, {
      status: 'completed', preEvaluationStatus: null,
      completion: { evidenceLevel, completedAt: this.nowIso(), by: job.ownerId },
      updatedAt: this.nowIso(),
    }).catch(async () => {
      const again = await repo.getMission(fresh.id);
      if (again) await repo.updateMissionAtomic(again.id, again.version, {
        status: 'completed', preEvaluationStatus: null,
        completion: { evidenceLevel, completedAt: this.nowIso(), by: job.ownerId }, updatedAt: this.nowIso(),
      });
    });
    await this.appendEvent(fresh, 'mission_completed', job.ownerId, { payload: { evidenceLevel } });
    return { outcome: 'completed', evidenceLevel };
  }

  // -------------------------------------------------------------- approvals

  async approvePlan(actorId: string, missionId: string, input: { planVersion?: unknown; payloadHash?: unknown; expectedVersion?: unknown }) {
    return this.withLock(async () => {
      const { mission, space } = await this.missionContext(missionId, actorId, 'owner');
      if (typeof input.planVersion !== 'number' || !Number.isInteger(input.planVersion)) {
        throw new MissionsError('Give the plan version to approve.', 400, 'BAD_PLAN_VERSION');
      }
      if (typeof input.payloadHash !== 'string' || !input.payloadHash) {
        throw new MissionsError('Give the payload hash of the plan you reviewed.', 400, 'BAD_PAYLOAD_HASH');
      }
      const planVersion = input.planVersion;
      const payloadHash = input.payloadHash;
      void payloadHash;
      this.assertVersion(mission, input.expectedVersion, true);
      const repo = await this.repo();
      const pv = await repo.getPlanVersion(mission.id, planVersion);
      if (!pv) throw new MissionsError('Plan version not found.', 404, 'PLAN_NOT_FOUND');
      if (pv.payloadHash !== input.payloadHash) {
        throw new MissionsError('This plan changed since you reviewed it — reload the latest draft and approve that exact payload.', 409, 'PAYLOAD_CHANGED', false, { currentPayloadHash: pv.payloadHash });
      }
      // Idempotent replay: same version already approved and materialized.
      if (pv.status === 'approved' && mission.currentPlanVersion === pv.version && pv.approval?.hash === input.payloadHash) {
        return { mission, planVersion: pv, deduplicated: true };
      }
      if (pv.status !== 'draft') {
        throw new MissionsError('Only a draft plan can be approved.', 409, 'PLAN_NOT_APPROVABLE');
      }
      if (!['draft', 'awaiting_approval'].includes(mission.status)) {
        throw new MissionsError('This mission is not awaiting plan approval.', 409, 'INVALID_TRANSITION');
      }
      this.transitionMission(mission, 'ready');
      // M4: materialize steps BEFORE flipping the mission. If materialize
      // throws, the mission stays draft/awaiting_approval with no
      // currentPlanVersion pointing at unmaterialized steps (partial step
      // rows are harmless: createStep is idempotent per (mission, plan
      // version, stepId), so an approval retry converges).
      await this.materializeSteps(mission, pv, actorId);
      const updated = await this.updateMission(mission, { status: 'ready', currentPlanVersion: pv.version });
      const approved = await repo.updatePlanVersion(pv.id, {
        status: 'approved',
        approval: { by: actorId, at: this.nowIso(), hash: input.payloadHash },
      });
      await this.appendEvent(updated, 'plan_approved', actorId, { payload: { planVersion: pv.version, payloadHash: pv.payloadHash } });
      void space;
      return { mission: updated, planVersion: approved || pv, deduplicated: false };
    });
  }

  private stepRecordFromPlan(mission: StoredMission, pv: StoredPlanVersion, step: PlanStep, order: number): StoredMissionStep {
    const now = this.nowIso();
    return {
      id: randomUUID(),
      missionId: mission.id,
      ownerId: mission.ownerId,
      planVersion: pv.version,
      stepId: step.stepId,
      order,
      kind: step.kind,
      title: step.title,
      outcome: step.outcome,
      ...(step.rationale ? { rationale: step.rationale } : {}),
      conceptIds: [...(step.conceptIds || [])],
      ...(step.customConcepts?.length ? { customConcepts: step.customConcepts } : {}),
      prerequisites: [...(step.prerequisites || [])],
      sourceRefs: [...(step.sourceRefs || [])],
      expectedOutputs: step.expectedOutputs,
      validation: step.validation,
      effort: step.effort,
      ...(step.hintPolicy ? { hintPolicy: step.hintPolicy } : {}),
      optional: step.optional === true,
      state: (step.prerequisites || []).length ? 'locked' : 'ready',
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
  }

  private async materializeSteps(mission: StoredMission, pv: StoredPlanVersion, _actorId: string): Promise<StoredMissionStep[]> {
    const repo = await this.repo();
    const created: StoredMissionStep[] = [];
    for (let i = 0; i < pv.plan.steps.length; i += 1) {
      const record = this.stepRecordFromPlan(mission, pv, pv.plan.steps[i], i);
      created.push(await repo.createStep(record));
    }
    return created;
  }

  async approveAdaptation(actorId: string, missionId: string, input: { payloadHash?: unknown; expectedVersion?: unknown }) {
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'owner');
      if (typeof input.payloadHash !== 'string' || !input.payloadHash) {
        throw new MissionsError('Give the payload hash of the adaptation you reviewed.', 400, 'BAD_PAYLOAD_HASH');
      }
      this.assertVersion(mission, input.expectedVersion, true);
      if (!mission.pendingPlanVersion) throw new MissionsError('There is no adaptation waiting for approval.', 409, 'NO_PENDING_ADAPTATION');
      const repo = await this.repo();
      const pv = await repo.getPlanVersion(mission.id, mission.pendingPlanVersion);
      if (!pv) throw new MissionsError('Pending adaptation plan not found.', 404, 'PLAN_NOT_FOUND');
      if (pv.status === 'approved' && pv.approval?.hash === input.payloadHash && mission.currentPlanVersion === pv.version) {
        return { mission, planVersion: pv, deduplicated: true };
      }
      if (pv.payloadHash !== input.payloadHash) {
        throw new MissionsError('This adaptation changed since you reviewed it — reload the latest draft and approve that exact payload.', 409, 'PAYLOAD_CHANGED', false, { currentPayloadHash: pv.payloadHash });
      }
      if (pv.status !== 'draft') throw new MissionsError('Only a draft adaptation can be approved.', 409, 'PLAN_NOT_APPROVABLE');
      const oldPv = await repo.getPlanVersion(mission.id, mission.currentPlanVersion);
      const updated = await this.updateMission(mission, { currentPlanVersion: pv.version, pendingPlanVersion: null });
      // Swap step materialization (H2/H4 retention honesty):
      //  - passed/skipped steps are retained ONLY when the deterministic
      //    diff shows ZERO changed fields for that stepId (kind/title/
      //    outcome/validation/outputs/concepts/deps/sourceRefs/...);
      //  - a CHANGED passed/skipped step resets: state by NEW deps
      //    (locked if unmet else ready), assessment/output/issued/skipped
      //    state cleared (there is no stored attemptCount — lastAttemptHash
      //    is the dedupe ledger and is cleared with the assessment);
      //  - a BLOCKED step recomputes: every NEW sourceRef owned+alive →
      //    unblock (ready/locked by deps); still missing → stays blocked
      //    on the first missing ref;
      //  - awaiting_submission with a validation change → ready/locked +
      //    issued questions cleared; a ready step gaining unmet deps →
      //    locked. unlockDependents below re-derives the rest.
      const existing = await repo.listSteps(mission.id);
      const byStepId = new Map<string, StoredMissionStep>();
      for (const rec of existing) {
        const cur = byStepId.get(rec.stepId);
        if (!cur || (cur.state === 'cancelled' && rec.state !== 'cancelled')) byStepId.set(rec.stepId, rec);
      }
      const diff = pv.diff || (oldPv ? diffPlans(oldPv.plan, pv.plan) : undefined);
      const changedFields = new Map<string, string[]>((diff?.changed || []).map((c) => [c.stepId, c.fields]));
      const depsMetBySnapshot = (prereqs: string[]): boolean =>
        prereqs.every((depId) => { const d = byStepId.get(depId); return d ? this.depSatisfied(d) : false; });
      const newIds = new Set(pv.plan.steps.map((s) => s.stepId));
      const now = this.nowIso();
      // Process in dependency order over the NEW plan's prerequisites so
      // the projected snapshot (above) is final for every dep before a
      // dependent's locked/ready recompute — plan array order alone is
      // not guaranteed topological. `order` still stores the plan index.
      const processOrder: number[] = [];
      {
        const done = new Set<string>();
        const remaining = new Set(pv.plan.steps.map((_, idx) => idx));
        while (remaining.size) {
          let progressed = false;
          for (const idx of [...remaining]) {
            const prereqs = pv.plan.steps[idx].prerequisites || [];
            if (prereqs.every((d) => !newIds.has(d) || done.has(d))) {
              processOrder.push(idx);
              done.add(pv.plan.steps[idx].stepId);
              remaining.delete(idx);
              progressed = true;
            }
          }
          if (!progressed) { processOrder.push(...[...remaining].sort((a, b) => a - b)); break; }
        }
      }
      for (const i of processOrder) {
        const step = pv.plan.steps[i];
        const prev = byStepId.get(step.stepId);
        const changed = changedFields.has(step.stepId);
        if (prev && (prev.state === 'passed' || prev.state === 'skipped_with_reason') && !changed) {
          continue; // H4: unchanged terminal step retained with its version stamp
        }
        if (prev) {
          const patch: Partial<StoredMissionStep> = {
            planVersion: pv.version, order: i, kind: step.kind, title: step.title, outcome: step.outcome,
            rationale: step.rationale ?? null,
            conceptIds: [...(step.conceptIds || [])],
            customConcepts: step.customConcepts?.length ? step.customConcepts : null,
            prerequisites: [...(step.prerequisites || [])],
            sourceRefs: [...(step.sourceRefs || [])],
            expectedOutputs: step.expectedOutputs, validation: step.validation, effort: step.effort,
            hintPolicy: step.hintPolicy ?? null, optional: step.optional === true,
            version: prev.version + 1, updatedAt: now,
          };
          if (prev.state === 'passed' || prev.state === 'skipped_with_reason') {
            // H4: changed terminal step resets — the old pass was earned
            // against the OLD contract, not this one.
            patch.state = depsMetBySnapshot(step.prerequisites || []) ? 'ready' : 'locked';
            patch.assessment = null;
            patch.output = null;
            patch.issuedQuestions = null;
            patch.awaitingConfirm = null;
            patch.lastAttemptHash = null;
            patch.skippedReason = null;
            patch.sourceBlockedSourceId = null;
          } else if (prev.state === 'blocked') {
            // H2: recompute from the NEW sourceRefs.
            let missing: string | null = null;
            for (const ref of step.sourceRefs || []) {
              if (!(await this.sourceExists(ref, mission.ownerId, actorId))) { missing = ref; break; }
            }
            if (!missing) {
              patch.sourceBlockedSourceId = null;
              patch.state = depsMetBySnapshot(step.prerequisites || []) ? 'ready' : 'locked';
            } else {
              patch.sourceBlockedSourceId = missing;
              patch.state = 'blocked';
            }
          } else if (prev.state === 'awaiting_submission' && (changedFields.get(step.stepId) || []).includes('validation')) {
            patch.state = depsMetBySnapshot(step.prerequisites || []) ? 'ready' : 'locked';
            patch.issuedQuestions = null;
            patch.assessment = null;
            patch.awaitingConfirm = null;
            patch.lastAttemptHash = null;
          } else if (prev.state === 'ready' && changed && !depsMetBySnapshot(step.prerequisites || [])) {
            patch.state = 'locked';
          }
          await repo.updateStep(prev.id, patch);
          // Project the NEW state/contract into the snapshot so a later
          // step's dep check sees this step's post-adaptation state (a
          // just-reset passed dep must not satisfy its dependents), while
          // the prerequisite LIST checked is already the NEW plan's.
          byStepId.set(step.stepId, { ...prev, ...patch } as StoredMissionStep);
        } else {
          const record = this.stepRecordFromPlan(updated, pv, step, i);
          await repo.createStep(record);
          byStepId.set(step.stepId, record);
        }
      }
      for (const rec of existing) {
        if (newIds.has(rec.stepId)) continue;
        if (TERMINAL_STEP_STATES.has(rec.state)) continue;
        const cur = await repo.getStepRecord(rec.id);
        if (!cur || TERMINAL_STEP_STATES.has(cur.state)) continue;
        await repo.updateStep(rec.id, { state: 'cancelled', version: cur.version + 1, updatedAt: now });
        await this.appendEvent(updated, 'step_cancelled', actorId, { stepId: rec.stepId, payload: { reason: 'adaptation_removed', fromPlanVersion: rec.planVersion } });
      }
      if (oldPv && oldPv.id !== pv.id) await repo.updatePlanVersion(oldPv.id, { status: 'superseded' });
      const approved = await repo.updatePlanVersion(pv.id, {
        status: 'approved',
        approval: { by: actorId, at: this.nowIso(), hash: input.payloadHash },
      });
      await this.appendEvent(updated, 'adaptation_approved', actorId, { payload: { planVersion: pv.version, payloadHash: pv.payloadHash, diff: pv.diff } });
      await this.unlockDependents(updated, actorId);
      return { mission: updated, planVersion: approved || pv, deduplicated: false };
    });
  }

  // -------------------------------------------------------------- step engine

  private async pickActiveSteps(mission: StoredMission): Promise<StoredMissionStep[]> {
    const repo = await this.repo();
    const all = await repo.listSteps(mission.id);
    const byStepId = new Map<string, StoredMissionStep>();
    for (const rec of all) {
      const cur = byStepId.get(rec.stepId);
      if (!cur) { byStepId.set(rec.stepId, rec); continue; }
      if (cur.planVersion !== mission.currentPlanVersion && rec.planVersion === mission.currentPlanVersion) byStepId.set(rec.stepId, rec);
      else if (cur.state === 'cancelled' && rec.state !== 'cancelled') byStepId.set(rec.stepId, rec);
    }
    return [...byStepId.values()].filter((s) => s.state !== 'cancelled')
      .sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
  }

  private progressOf(steps: StoredMissionStep[]) {
    const passed = steps.filter((s) => s.state === 'passed').length;
    const required = steps.filter((s) => !s.optional);
    return {
      passed,
      total: steps.length,
      requiredPassed: required.filter((s) => s.state === 'passed').length,
      requiredTotal: required.length,
    };
  }

  /** Item 7c: a quiz-diagnose step that was ATTEMPTED (needs_revision with
   *  an assessment recorded) satisfies LEARN-step dependencies — the
   *  diagnostic informs the plan, it does not gate it. Passed/optional-skip
   *  keep their existing meaning via dependencySatisfied. */
  private depSatisfied(dep: StoredMissionStep): boolean {
    if (dependencySatisfied(dep.state, dep.optional)) return true;
    return dep.stepId === 'diagnose'
      && dep.kind === 'assess'
      && dep.validation.type === 'quiz'
      && dep.state === 'needs_revision'
      && Boolean(dep.assessment || dep.lastAttemptHash);
  }

  private async unlockDependents(mission: StoredMission, actorId: string): Promise<void> {
    const repo = await this.repo();
    const steps = await this.pickActiveSteps(mission);
    const byStepId = new Map(steps.map((s) => [s.stepId, s]));
    for (const step of steps) {
      if (step.state !== 'locked') continue;
      const satisfied = step.prerequisites.every((depId) => {
        const dep = byStepId.get(depId);
        return dep ? this.depSatisfied(dep) : false;
      });
      if (satisfied && step.prerequisites.length >= 0) {
        await repo.updateStep(step.id, { state: 'ready', version: step.version + 1, updatedAt: this.nowIso() });
        await this.appendEvent(mission, 'step_unlocked', actorId, { stepId: step.stepId, payload: { prerequisites: step.prerequisites } });
      }
    }
  }

  private async depsSatisfied(mission: StoredMission, step: StoredMissionStep): Promise<boolean> {
    const repo = await this.repo();
    for (const depId of step.prerequisites) {
      const dep = await repo.getStep(mission, depId);
      if (!dep || !this.depSatisfied(dep)) return false;
    }
    return true;
  }

  /** Lazy source-deleted guard: block referencing steps once (record + event). */
  private async ensureSourceBlocks(mission: StoredMission, actorId: string): Promise<StoredMissionStep[]> {
    const srcRepo = await this.sourcesRepo();
    if (!srcRepo) return [];
    const repo = await this.repo();
    const steps = await this.pickActiveSteps(mission);
    const blocked: StoredMissionStep[] = [];
    let suggested = mission.adaptationSuggested === true;
    for (const step of steps) {
      if (TERMINAL_STEP_STATES.has(step.state) || step.state === 'blocked') {
        if (step.state === 'blocked') blocked.push(step);
        continue;
      }
      let missing: string | null = null;
      for (const ref of step.sourceRefs) {
        const row = await srcRepo.getOwnedSource(mission.ownerId, ref).catch(() => null);
        if (!row || row.status === 'deleted') { missing = ref; break; }
      }
      if (missing && step.sourceBlockedSourceId !== missing) {
        const updated = await repo.updateStep(step.id, {
          state: 'blocked', sourceBlockedSourceId: missing, version: step.version + 1, updatedAt: this.nowIso(),
        });
        await this.appendEvent(mission, 'step_blocked', actorId, { stepId: step.stepId, payload: { sourceId: missing } });
        suggested = true;
        if (updated) blocked.push(updated);
      }
    }
    if (suggested && !mission.adaptationSuggested) {
      const fresh = await repo.getMission(mission.id);
      if (fresh) await repo.updateMissionAtomic(fresh.id, fresh.version, { adaptationSuggested: true, updatedAt: this.nowIso() }).catch(() => undefined);
    }
    return blocked;
  }

  private async activateMissionIfReady(mission: StoredMission): Promise<StoredMission> {
    if (mission.status !== 'ready') return mission;
    this.transitionMission(mission, 'active');
    return this.updateMission(mission, { status: 'active' });
  }

  async startStep(actorId: string, missionId: string, stepId: string) {
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'editor');
      if (!['ready', 'active'].includes(mission.status)) {
        throw new MissionsError('This mission is not active — resume it before working on steps.', 409, 'INVALID_TRANSITION');
      }
      const repo = await this.repo();
      let step = await repo.getStep(mission, stepId);
      if (!step) throw new MissionsError('Step not found.', 404, 'STEP_NOT_FOUND');
      await this.ensureSourceBlocks(mission, actorId);
      step = (await repo.getStep(mission, stepId)) || step;
      if (step.state === 'blocked') {
        throw new MissionsError('This step is blocked because a linked source was deleted — adapt the plan to continue.', 409, 'STEP_BLOCKED', false, { sourceId: step.sourceBlockedSourceId });
      }
      if (TERMINAL_STEP_STATES.has(step.state)) throw new MissionsError(`This step is already ${step.state}.`, 409, 'INVALID_TRANSITION');
      if (!(await this.depsSatisfied(mission, step))) {
        throw new MissionsError('Earlier steps must pass before this one unlocks.', 409, 'STEP_LOCKED');
      }
      const active = await this.activateMissionIfReady(mission);
      void active;
      if (step.state === 'locked') {
        step = (await repo.updateStep(step.id, { state: 'ready', version: step.version + 1, updatedAt: this.nowIso() })) || step;
        await this.appendEvent(mission, 'step_unlocked', actorId, { stepId, payload: { prerequisites: step.prerequisites } });
      }
      try { assertStepTransition(step.state, 'in_progress'); } catch (e) {
        if (e instanceof InvalidTransitionError) throw new MissionsError(e.message, 409, 'INVALID_TRANSITION');
        throw e;
      }
      const updated = await repo.updateStep(step.id, { state: 'in_progress', version: step.version + 1, updatedAt: this.nowIso() });
      const next = updated || step;
      await this.appendEvent(mission, 'step_started', actorId, { stepId });
      return publicStep(next);
    });
  }

  async submitStep(actorId: string, missionId: string, stepId: string, input: { output?: unknown; idempotencyKey?: string }) {
    const outputRaw = (input.output && typeof input.output === 'object' && !Array.isArray(input.output))
      ? input.output as Record<string, unknown> : {};
    const key = input.idempotencyKey;
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'editor');
      const repo = await this.repo();
      let step = await repo.getStep(mission, stepId);
      if (!step) throw new MissionsError('Step not found.', 404, 'STEP_NOT_FOUND');
      if (key && step.output?.idempotencyKey === key) {
        return { step: publicStep(step), deduplicated: true };
      }
      if (!['ready', 'active'].includes(mission.status)) {
        throw new MissionsError('This mission is not active — resume it before submitting step work.', 409, 'INVALID_TRANSITION');
      }
      if (TERMINAL_STEP_STATES.has(step.state)) throw new MissionsError(`This step is already ${step.state}.`, 409, 'INVALID_TRANSITION');
      if (step.state === 'locked' && !(await this.depsSatisfied(mission, step))) {
        throw new MissionsError('Earlier steps must pass before this one unlocks.', 409, 'STEP_LOCKED');
      }
      await this.ensureSourceBlocks(mission, actorId);
      step = (await repo.getStep(mission, stepId)) || step;
      if (step.state === 'blocked') {
        throw new MissionsError('This step is blocked because a linked source was deleted — adapt the plan to continue.', 409, 'STEP_BLOCKED', false, { sourceId: step.sourceBlockedSourceId });
      }
      const text = typeof outputRaw.text === 'string' ? outputRaw.text.slice(0, 200_000) : undefined;
      const artifactId = typeof outputRaw.artifactId === 'string' && outputRaw.artifactId ? sanitizeText(outputRaw.artifactId, 128) : undefined;
      const sourceId = typeof outputRaw.sourceId === 'string' && outputRaw.sourceId ? sanitizeText(outputRaw.sourceId, 128) : undefined;
      const provided = [
        ...(text !== undefined ? ['text' as const] : []),
        ...(artifactId ? ['artifact' as const] : []),
        ...(sourceId ? ['source' as const] : []),
      ];
      const accepts = step.expectedOutputs.accepts;
      if (provided.length === 0 && step.validation.type !== 'quiz') {
        throw new MissionsError('Attach evidence for this step: text, an artifact, or a source.', 400, 'OUTPUT_REQUIRED');
      }
      for (const kind of provided) {
        if (!accepts.includes(kind)) throw new MissionsError(`This step does not accept ${kind} evidence.`, 400, 'OUTPUT_NOT_ACCEPTED');
      }
      if (text !== undefined) {
        const minChars = step.expectedOutputs.minChars ?? 0;
        if (text.length < minChars) throw new MissionsError(`This step needs at least ${minChars} characters of text.`, 400, 'OUTPUT_TOO_SHORT');
        if (step.expectedOutputs.maxChars !== undefined && text.length > step.expectedOutputs.maxChars) {
          throw new MissionsError(`This step accepts at most ${step.expectedOutputs.maxChars} characters of text.`, 400, 'OUTPUT_TOO_LONG');
        }
      }
      if (artifactId) {
        const artifact = await this.findArtifactFor(mission.ownerId, actorId, artifactId);
        if (!artifact) throw new MissionsError('Artifact not found.', 400, 'ARTIFACT_NOT_FOUND');
      }
      if (sourceId) {
        if (!(await this.sourceExists(sourceId, mission.ownerId, actorId))) {
          throw new MissionsError('Source not found.', 400, 'SOURCE_NOT_FOUND');
        }
      }
      // Item 7b: assert transition legality. Direct submitted is legal from
      // awaiting_submission/submitted (resubmit); ready/in_progress/
      // needs_revision/locked-unlocked reach it through legal intermediate
      // states (locked->ready->awaiting_submission->submitted).
      if (step.state === 'locked') {
        step = (await repo.updateStep(step.id, { state: 'ready', version: step.version + 1, updatedAt: this.nowIso() })) || step;
      }
      if (step.state !== 'submitted') {
        try {
          assertStepTransition(step.state, 'submitted');
        } catch {
          try {
            assertStepTransition(step.state, 'awaiting_submission');
          } catch (error) {
            if (error instanceof InvalidTransitionError) throw new MissionsError(error.message, 409, 'INVALID_TRANSITION');
            throw error;
          }
          step = (await repo.updateStep(step.id, { state: 'awaiting_submission', version: step.version + 1, updatedAt: this.nowIso() })) || step;
        }
      }
      await this.activateMissionIfReady(mission);
      const updated = await repo.updateStep(step.id, {
        state: 'submitted',
        output: {
          ...(text !== undefined ? { text } : {}),
          ...(artifactId ? { artifactId } : {}),
          ...(sourceId ? { sourceId } : {}),
          ...(key ? { idempotencyKey: key } : {}),
          submittedBy: actorId,
          submittedAt: this.nowIso(),
        },
        assessment: null,
        awaitingConfirm: null,
        issuedQuestions: null,
        lastAttemptHash: null,
        version: step.version + 1,
        updatedAt: this.nowIso(),
      });
      const next = updated || step;
      await this.appendEvent(mission, 'step_submitted', actorId, {
        stepId,
        payload: { hasText: text !== undefined, ...(artifactId ? { artifactId } : {}), ...(sourceId ? { sourceId } : {}) },
        idempotencyKey: key ? `submit:${key}` : undefined,
      });
      return { step: publicStep(next), deduplicated: false };
    });
  }

  async attemptStep(actorId: string, missionId: string, stepId: string, input: { answers?: unknown }) {
    return this.withLock(async () => {
      // Authz first: foreign users must see 404, never a validation 400.
      const { mission } = await this.missionContext(missionId, actorId, 'editor');
      const repo = await this.repo();
      const step = await repo.getStep(mission, stepId);
      if (!step) throw new MissionsError('Step not found.', 404, 'STEP_NOT_FOUND');
      const answersRaw = input.answers;
      if (!answersRaw || typeof answersRaw !== 'object' || Array.isArray(answersRaw)) {
        throw new MissionsError('Send your answers as an object mapping question id to option index.', 400, 'BAD_ANSWERS');
      }
      const answers: Record<string, number | null> = {};
      for (const [qid, v] of Object.entries(answersRaw as Record<string, unknown>)) {
        if (v !== null && (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 5)) {
          throw new MissionsError('Each answer must be an option index or null.', 400, 'BAD_ANSWERS');
        }
        answers[sanitizeText(qid, 128)] = v as number | null;
      }
      const hash = JSON.stringify(Object.fromEntries(Object.entries(answers).sort(([a], [b]) => a.localeCompare(b))));
      if (step.lastAttemptHash === hash && step.assessment) {
        return {
          step: publicStep(step),
          score: step.assessment.score ?? null,
          correct: (step.assessment.details?.correct as number) || 0,
          total: (step.assessment.details?.total as number) || 0,
          passed: step.assessment.passed,
          threshold: step.assessment.threshold ?? null,
          deduplicated: true,
        };
      }
      if (step.state !== 'awaiting_submission' || !step.issuedQuestions?.length) {
        throw new MissionsError('No questions have been issued for this step — assess a submission first.', 409, 'NO_QUESTIONS_ISSUED');
      }
      const total = step.issuedQuestions.length;
      let correct = 0;
      const perQuestion = step.issuedQuestions.map((q) => {
        const ok = answers[q.id] === q.answer;
        if (ok) correct += 1;
        return { id: q.id, correct: ok };
      });
      const score = Math.round((correct / total) * 100);
      const threshold = step.validation.params?.passPct ?? 70;
      const passed = score >= threshold;
      const assessment: StepAssessment = {
        kind: 'deterministic', passed, score, threshold, checkedAt: this.nowIso(),
        details: { correct, total, perQuestion },
      };
      const updated = passed
        ? await this.applyStepPass(mission, step, { ...assessment }, actorId).then(async (s) => {
            const withHash = await repo.updateStep(s.id, { lastAttemptHash: hash });
            return withHash || s;
          })
        : await this.applyStepNeedsRevision(mission, step, assessment, actorId).then(async (s) => {
            const withHash = await repo.updateStep(s.id, { lastAttemptHash: hash });
            return withHash || s;
          });
      return { step: publicStep(updated), score, correct, total, passed, threshold, deduplicated: false };
    });
  }

  async confirmStep(actorId: string, missionId: string, stepId: string, input: { confirm?: unknown }) {
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'owner');
      if (input.confirm !== true) throw new MissionsError('Send {"confirm":true} to confirm this teach-back.', 400, 'CONFIRM_REQUIRED');
      const repo = await this.repo();
      const step = await repo.getStep(mission, stepId);
      if (!step) throw new MissionsError('Step not found.', 404, 'STEP_NOT_FOUND');
      if (!step.awaitingConfirm || !step.assessment?.advisoryPassed) {
        throw new MissionsError('This step is not waiting for owner confirmation.', 409, 'NOT_AWAITING_CONFIRMATION');
      }
      const assessment: StepAssessment = {
        kind: 'owner_confirmed', passed: true, score: step.awaitingConfirm.score,
        threshold: step.assessment.threshold, feedback: step.awaitingConfirm.feedback,
        checkedAt: this.nowIso(),
        details: { advisoryScore: step.awaitingConfirm.score },
      };
      const updated = await repo.updateStep(step.id, {
        state: 'passed', assessment, awaitingConfirm: null, version: step.version + 1, updatedAt: this.nowIso(),
      });
      const next = updated || step;
      await this.appendEvent(mission, 'step_confirmed', actorId, { stepId, payload: { score: assessment.score } });
      await this.unlockDependents(mission, actorId);
      return publicStep(next);
    });
  }

  async skipStep(actorId: string, missionId: string, stepId: string, input: { reason?: unknown }) {
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'editor');
      if (typeof input.reason !== 'string') throw new MissionsError('Give a short reason for skipping this step.', 400, 'BAD_REASON');
      const reason = sanitizeText(input.reason, 500);
      if (reason.length < 3) throw new MissionsError('Give a short reason for skipping this step.', 400, 'BAD_REASON');
      const repo = await this.repo();
      const step = await repo.getStep(mission, stepId);
      if (!step) throw new MissionsError('Step not found.', 404, 'STEP_NOT_FOUND');
      if (TERMINAL_STEP_STATES.has(step.state)) throw new MissionsError(`This step is already ${step.state}.`, 409, 'INVALID_TRANSITION');
      try { assertStepTransition(step.state, 'skipped_with_reason'); } catch (e) {
        if (e instanceof InvalidTransitionError) throw new MissionsError(e.message, 409, 'INVALID_TRANSITION');
        throw e;
      }
      const updated = await repo.updateStep(step.id, {
        state: 'skipped_with_reason', skippedReason: reason, version: step.version + 1, updatedAt: this.nowIso(),
      });
      const next = updated || step;
      await this.appendEvent(mission, 'step_skipped', actorId, { stepId, payload: { reason, optional: step.optional } });
      await this.unlockDependents(mission, actorId);
      return publicStep(next);
    });
  }

  // ------------------------------------------------------------ mission ctrl

  async pauseMission(actorId: string, missionId: string, expectedVersion?: unknown) {
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'editor');
      this.assertVersion(mission, expectedVersion, false);
      this.transitionMission(mission, 'paused');
      const updated = await this.updateMission(mission, { status: 'paused' });
      await this.appendEvent(updated, 'mission_paused', actorId, {});
      return updated;
    });
  }

  async resumeMission(actorId: string, missionId: string, expectedVersion?: unknown) {
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'editor');
      this.assertVersion(mission, expectedVersion, false);
      this.transitionMission(mission, 'active');
      const updated = await this.updateMission(mission, { status: 'active' });
      await this.appendEvent(updated, 'mission_resumed', actorId, {});
      return updated;
    });
  }

  async cancelMission(actorId: string, missionId: string, expectedVersion?: unknown) {
    return this.withLock(async () => {
      const { mission } = await this.missionContext(missionId, actorId, 'owner');
      this.assertVersion(mission, expectedVersion, false);
      this.transitionMission(mission, 'cancelled');
      const updated = await this.updateMission(mission, { status: 'cancelled', preEvaluationStatus: null, pendingPlanVersion: null });
      const repo = await this.repo();
      const steps = await repo.listSteps(mission.id);
      let cancelledSteps = 0;
      for (const step of steps) {
        if (TERMINAL_STEP_STATES.has(step.state)) continue;
        await repo.updateStep(step.id, { state: 'cancelled', version: step.version + 1, updatedAt: this.nowIso() });
        cancelledSteps += 1;
      }
      const activeJobs = await repo.listActiveJobs(mission.ownerId).catch(() => [] as StoredMissionJob[]);
      for (const job of activeJobs) {
        if (job.missionId !== mission.id) continue;
        await repo.updateJob(job.id, { status: 'cancelled', errorCode: 'cancelled', retryable: false, updatedAt: this.nowIso() }, job.fencingToken, true).catch(() => null);
      }
      await this.appendEvent(updated, 'mission_cancelled', actorId, { payload: { cancelledSteps } });
      return updated;
    });
  }

  async deleteMission(actorId: string, missionId: string) {
    return this.withLock(async () => {
      await this.missionContext(missionId, actorId, 'owner');
      const repo = await this.repo();
      return repo.deleteMissionCascade(missionId);
    });
  }

  // ------------------------------------------------------------------- reads

  async getMission(actorId: string, missionId: string) {
    const { mission } = await this.missionContext(missionId, actorId, 'viewer');
    await this.ensureSourceBlocks(mission, actorId);
    const repo = await this.repo();
    const fresh = (await repo.getMission(missionId)) || mission;
    const steps = await this.pickActiveSteps(fresh);
    // Draft missions have no approved version yet: surface the latest draft
    // plan version so the client can review + approve it by hash.
    let planVersion = fresh.currentPlanVersion > 0 ? await repo.getPlanVersion(fresh.id, fresh.currentPlanVersion) : null;
    if (!planVersion) {
      const all = await repo.listPlanVersions(fresh.id);
      planVersion = all.length ? all[all.length - 1] : null;
    }
    let pendingPlan: StoredPlanVersion | null = null;
    if (fresh.pendingPlanVersion) pendingPlan = await repo.getPlanVersion(fresh.id, fresh.pendingPlanVersion);
    const events = await repo.listEvents(fresh.id, { limit: 200 });
    return {
      mission: fresh,
      planVersion: planVersion ? {
        id: planVersion.id, version: planVersion.version, plan: planVersion.plan,
        payloadHash: planVersion.payloadHash, status: planVersion.status,
        workflowVersion: planVersion.workflowVersion, source: planVersion.source,
        ...(planVersion.issues ? { issues: planVersion.issues } : {}),
        ...(planVersion.diff ? { diff: planVersion.diff } : {}),
        ...(planVersion.approval ? { approval: planVersion.approval } : {}),
        createdAt: planVersion.createdAt,
      } : null,
      pendingPlanVersion: pendingPlan ? {
        id: pendingPlan.id, version: pendingPlan.version, plan: pendingPlan.plan,
        payloadHash: pendingPlan.payloadHash, status: pendingPlan.status,
        ...(pendingPlan.diff ? { diff: pendingPlan.diff } : {}),
        ...(pendingPlan.issues ? { issues: pendingPlan.issues } : {}),
      } : null,
      steps: steps.map(publicStep),
      progress: this.progressOf(steps),
      adaptationSuggested: fresh.adaptationSuggested === true || steps.some((s) => s.state === 'blocked'),
      events: events.slice(-20),
    };
  }

  async listMissions(actorId: string, opts: { spaceId?: string; status?: string; cursor: { updatedAt: string; id: string } | null; limit: number }) {
    const repo = await this.init();
    let spaceIds: string[] | undefined;
    if (opts.spaceId) {
      const found = await this.spacesService?.getSpaceWithRole(opts.spaceId, actorId).catch(() => null);
      if (!found) return { items: [] as any[], nextCursor: null };
      spaceIds = [opts.spaceId];
    } else if (this.spacesService) {
      const spacesRepo = await this.spacesService.repository();
      const page = await spacesRepo.listSpacesForUser(actorId, { limit: 100 });
      spaceIds = page.items.map((s) => s.id);
    }
    const page = await repo.listMissions({
      ownerId: actorId,
      spaceIds,
      status: opts.status,
      cursor: opts.cursor,
      limit: opts.limit,
    });
    const items = [];
    for (const mission of page.items) {
      const steps = await this.pickActiveSteps(mission).catch(() => [] as StoredMissionStep[]);
      const next = steps.find((s) => ACTIONABLE_STEP_STATES.has(s.state));
      items.push({
        ...mission,
        progress: this.progressOf(steps),
        nextStep: next ? { stepId: next.stepId, title: next.title, kind: next.kind, state: next.state } : null,
      });
    }
    return { items, nextCursor: page.nextCursor };
  }

  async listEvents(actorId: string, missionId: string, afterSequence: number | undefined, limit: number) {
    const { mission } = await this.missionContext(missionId, actorId, 'viewer');
    const repo = await this.repo();
    return repo.listEvents(mission.id, { afterSequence, limit });
  }

  async listPlanVersions(actorId: string, missionId: string) {
    const { mission } = await this.missionContext(missionId, actorId, 'viewer');
    const repo = await this.repo();
    const versions = await repo.listPlanVersions(mission.id);
    return versions.map((pv) => ({
      id: pv.id, version: pv.version, payloadHash: pv.payloadHash, status: pv.status,
      source: pv.source, workflowVersion: pv.workflowVersion, plan: pv.plan,
      ...(pv.issues ? { issues: pv.issues } : {}),
      ...(pv.diff ? { diff: pv.diff } : {}),
      ...(pv.approval ? { approval: pv.approval } : {}),
      createdAt: pv.createdAt,
    }));
  }

  async exportMission(actorId: string, missionId: string) {
    const detail = await this.getMission(actorId, missionId);
    const { role } = await this.spaceContext(detail.mission.spaceId, actorId);
    if (role !== 'owner') throw new MissionsError('Only the space owner can export a mission.', 403, 'FORBIDDEN');
    const repo = await this.repo();
    const events = await repo.listEvents(missionId, { limit: 200 });
    return {
      exportedAt: this.nowIso(),
      mission: detail.mission,
      planVersion: detail.planVersion,
      steps: detail.steps,
      progress: detail.progress,
      events,
      note: 'Quiz answers are server-held and excluded from exports.',
    };
  }

  // ----------------------------------------------------------- turn into a mission

  async turnIntoMission(actorId: string, input: { chatSessionId?: unknown }, idempotencyKey?: string) {
    if (typeof input.chatSessionId !== 'string' || !input.chatSessionId) {
      throw new MissionsError('Give the chat session id to turn into a mission.', 400, 'BAD_CHAT_SESSION_ID');
    }
    const session = await this.store.getChatSession(actorId, input.chatSessionId).catch(() => null);
    if (!session) throw new MissionsError('Chat session not found.', 404, 'NOT_FOUND');
    if (!this.spacesService) throw new MissionsError('Learning spaces are unavailable right now.', 503, 'SPACES_UNAVAILABLE', true);
    // Bounded summary only — the rolling summary + episodic bullets already
    // exported by chat.ts. Full transcripts never enter the planner.
    const summary = [buildRollingSummary(session as any), ...buildEpisodicBullets(session as any)]
      .filter(Boolean).join(' · ').slice(0, 1200);
    const firstAsk = (session.messages || []).find((m: any) => m.role === 'user' && typeof m.content === 'string' && m.content.trim())?.content as string | undefined;
    const topic = session.topicId ? getTopic(session.topicId) : undefined;
    const goal = (session.topicId ? goalForTopic(session.topicId) : null) || topic?.id.split('-')[0];
    const user = await this.store.getUser(actorId).catch(() => null);
    // M1/M2: validated fallback chain — topic goal, then stored user goal(s)
    // (first VALID catalog value), gate-cs only as the legacy last resort.
    const validGoal = (v: unknown): v is string => typeof v === 'string' && Boolean(catalogs[v as keyof typeof catalogs]);
    let goalSlug: string | undefined = validGoal(goal) ? goal : undefined;
    if (!goalSlug && validGoal(user?.activeGoal)) goalSlug = user!.activeGoal;
    if (!goalSlug) {
      for (const g of user?.goals || []) { const t = (g as any)?.type; if (validGoal(t)) { goalSlug = t; break; } }
    }
    if (!goalSlug) goalSlug = 'gate-cs';
    const templateId = goalSlug === 'web-dev' ? 'tpl-fullstack' : goalSlug === 'ai-ml' ? 'tpl-ai-ml' : 'tpl-gate-cs';
    // M5: the space carries the SAME idempotency key (namespaced), so a
    // retry returns the same space — and requestPlan below returns the
    // same mission/job — instead of minting a fresh space per attempt.
    const { space } = await this.spacesService.createSpace(actorId, {
      templateId,
      ...(idempotencyKey ? { idempotencyKey: `turn:${idempotencyKey}` } : {}),
    });
    const outcome = sanitizeText(
      `Turn this chat session into a guided mission${session.title ? `: ${session.title}` : ''}${firstAsk ? ` — ${firstAsk}` : ''}`,
      1000,
    );
    const constraints = user?.dailyMinutes ? { weeklyMinutes: Math.min(Math.max(Math.floor(user.dailyMinutes) * 7, 30), 10_000) } : undefined;
    const { mission, job } = await this.requestPlan(actorId, { spaceId: space.id, outcome, constraints }, idempotencyKey, { chatSummary: summary || undefined });
    return { spaceId: space.id, missionId: mission.id, jobId: job.id, status: job.status };
  }

  // --------------------------------------------------------------- cascades

  async deleteForSpace(spaceId: string): Promise<Record<string, number>> {
    const repo = await this.init();
    return repo.deleteMissionsForSpace(spaceId);
  }

  async deleteAllForOwner(ownerId: string): Promise<Record<string, number>> {
    const repo = await this.init();
    let ownedSpaceIds: string[] = [];
    if (this.spacesService) {
      try {
        const spacesRepo = await this.spacesService.repository();
        ownedSpaceIds = await spacesRepo.listOwnedSpaceIds(ownerId);
      } catch { /* fall through with owner-only deletion */ }
    }
    return repo.deleteByOwner(ownerId, ownedSpaceIds);
  }

  async exportData(ownerId: string) {
    const repo = await this.init();
    const page = await repo.listMissions({ ownerId, limit: 100 });
    return {
      exportedAt: this.nowIso(),
      missions: page.items.map((m) => ({
        id: m.id, spaceId: m.spaceId, outcome: m.outcome, status: m.status,
        currentPlanVersion: m.currentPlanVersion,
        completion: m.completion ?? null,
        createdAt: m.createdAt, updatedAt: m.updatedAt,
      })),
      note: 'Quiz answers are server-held and excluded from exports.',
    };
  }
}

function sanitizeConstraints(raw: unknown): StoredMission['constraints'] | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const out: { deadline?: string; weeklyMinutes?: number } = {};
  if (typeof obj.deadline === 'string' && obj.deadline) out.deadline = sanitizeText(obj.deadline, 32);
  if (obj.weeklyMinutes !== undefined) {
    const n = Number(obj.weeklyMinutes);
    if (Number.isFinite(n) && n >= 30 && n <= 10_000) out.weeklyMinutes = Math.floor(n);
  }
  return Object.keys(out).length ? out : undefined;
}

export { MISSIONS_WORKFLOW_VERSION };

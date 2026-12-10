/**
 * Mission/step state machines. Illegal transitions are 409 INVALID_TRANSITION
 * (asserted in services; every legal transition appends a mission event).
 */
import type { MissionStatus, StepState } from './schemas.js';

export const MISSION_TRANSITIONS: Record<MissionStatus, MissionStatus[]> = {
  draft: ['awaiting_approval', 'ready', 'cancelled'],
  awaiting_approval: ['draft', 'ready', 'cancelled'],
  ready: ['active', 'paused', 'evaluating', 'cancelled'],
  active: ['paused', 'evaluating', 'needs_revision', 'completed', 'cancelled'],
  paused: ['active', 'evaluating', 'cancelled'],
  evaluating: ['active', 'paused', 'ready', 'needs_revision', 'completed', 'cancelled'],
  needs_revision: ['active', 'paused', 'evaluating', 'cancelled'],
  completed: [],
  cancelled: [],
};

export const STEP_TRANSITIONS: Record<StepState, StepState[]> = {
  locked: ['ready', 'blocked', 'skipped_with_reason', 'cancelled'],
  ready: ['in_progress', 'awaiting_submission', 'skipped_with_reason', 'blocked', 'cancelled'],
  in_progress: ['awaiting_submission', 'skipped_with_reason', 'blocked', 'cancelled'],
  awaiting_submission: ['submitted', 'passed', 'needs_revision', 'skipped_with_reason', 'blocked', 'cancelled'],
  submitted: ['passed', 'needs_revision', 'awaiting_submission', 'skipped_with_reason', 'blocked', 'cancelled'],
  passed: [],
  needs_revision: ['ready', 'in_progress', 'awaiting_submission', 'skipped_with_reason', 'blocked', 'cancelled'],
  skipped_with_reason: [],
  blocked: ['ready', 'in_progress', 'skipped_with_reason', 'cancelled'],
  cancelled: [],
};

export class InvalidTransitionError extends Error {
  readonly code = 'INVALID_TRANSITION';
  constructor(
    readonly entity: 'mission' | 'step',
    readonly from: string,
    readonly to: string,
  ) {
    super(`Cannot move ${entity} from ${from} to ${to}.`);
    this.name = 'InvalidTransitionError';
  }
}

export function assertMissionTransition(from: MissionStatus, to: MissionStatus): void {
  if (!MISSION_TRANSITIONS[from]?.includes(to)) throw new InvalidTransitionError('mission', from, to);
}

export function assertStepTransition(from: StepState, to: StepState): void {
  if (!STEP_TRANSITIONS[from]?.includes(to)) throw new InvalidTransitionError('step', from, to);
}

export function canStepTransition(from: StepState, to: StepState): boolean {
  return (STEP_TRANSITIONS[from] || []).includes(to);
}

/** A dependency is satisfied when passed, or skipped while the step is optional.
 *  A skipped required step never unlocks dependents — completion review or an
 *  adaptation must resolve the gap instead of silently pretending progress. */
export function dependencySatisfied(depState: StepState, depOptional: boolean): boolean {
  return depState === 'passed' || (depState === 'skipped_with_reason' && depOptional);
}

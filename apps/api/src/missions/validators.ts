/**
 * Deterministic mission-plan validation. The planner LLM proposes; this
 * validator disposes — an invalid plan is repaired once, then stored as
 * needs_revision with every issue attached (never auto-approved).
 */
import { sanitizeText } from '../discovery/schemas.js';
import {
  MAX_EFFORT_TOTAL_WEEKS, MAX_PLAN_STEPS, MIN_PLAN_STEPS, OUTPUT_ACCEPTS, STEP_KINDS, VALIDATION_TYPES,
  type MissionPlan, type PlanStep, type ValidationIssue,
} from './schemas.js';

export type PlanValidationContext = {
  knownTopicIds: Set<string>;
  ownedSourceIds: Set<string>;
  weeklyMinutes: number;
  /** Item 7d: custom concepts are accepted ONLY from the original
   *  user-supplied planner input. Production ctx always provides this set
   *  (possibly empty); a custom id outside it is a validation error. */
  userCustomConceptIds?: Set<string>;
};

const STEP_ID_PATTERN = /^[A-Za-z0-9:_-]{1,64}$/;
const PART_IV_KINDS = new Set(['implement', 'debug']);
const PART_IV_VALIDATIONS = new Set(['artifact_schema', 'manual_ack', 'linked_artifact']);

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function err(issues: ValidationIssue[], code: string, message: string, stepId?: string) {
  issues.push({ severity: 'error', code, ...(stepId ? { stepId } : {}), message });
}
function warn(issues: ValidationIssue[], code: string, message: string, stepId?: string) {
  issues.push({ severity: 'warning', code, ...(stepId ? { stepId } : {}), message });
}

/**
 * Best-effort coercion of untrusted model JSON into a MissionPlan shape.
 * Deliberately preserves likely-invalid enum values (as '') so the validator
 * — not the sanitizer — is the authority that rejects them.
 */
export function sanitizePlan(raw: unknown, opts: { userCustomConceptIds?: Set<string> } = {}): MissionPlan {
  const userCustomIds = opts.userCustomConceptIds;
  let customBudget = 12;
  const root: Record<string, unknown> = isObj(raw) ? raw : {};
  const stepsRaw = Array.isArray(root.steps) ? root.steps : [];
  const steps: PlanStep[] = stepsRaw.slice(0, 40).map((s, i) => {
    const step: Record<string, unknown> = isObj(s) ? s : {};
    const kindRaw = String(step.kind || '').toLowerCase();
    const kind = kindRaw === 'diagnose' || kindRaw === 'mock' ? 'assess' : kindRaw;
    const valRaw: Record<string, unknown> = isObj(step.validation) ? step.validation : {};
    const valTypeRaw = String(valRaw.type || '').toLowerCase();
    const valType = valTypeRaw === 'explain_teachback' ? 'teach_back' : valTypeRaw;
    const paramsRaw: Record<string, unknown> = isObj(valRaw.params) ? valRaw.params : {};
    const params: Record<string, unknown> = {};
    for (const k of ['questionCount', 'passPct', 'minChars', 'rubricThreshold']) {
      if (paramsRaw[k] !== undefined) params[k] = paramsRaw[k];
    }
    if (paramsRaw.requireArtifact !== undefined) params.requireArtifact = paramsRaw.requireArtifact;
    if (paramsRaw.humanAck !== undefined) params.humanAck = paramsRaw.humanAck;
    const outputsRaw: Record<string, unknown> = isObj(step.expectedOutputs) ? step.expectedOutputs : {};
    const effortRaw: Record<string, unknown> = isObj(step.effort) ? step.effort : {};
    const strArr = (v: unknown, max: number, len: number): string[] =>
      Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string').map((x) => sanitizeText(x, len)).filter(Boolean))].slice(0, max) : [];
    // Item 7d: the sanitizer must NOT auto-stamp concepts the LLM invented.
    // A custom concept survives only when its id was in the ORIGINAL
    // user-supplied planner input (opts) — capped at 12 per plan, <=80 chars.
    const custom = Array.isArray(step.customConcepts)
      ? (step.customConcepts as unknown[]).flatMap((c) => {
          const rawId = typeof c === 'string' ? c : (isObj(c) && typeof c.id === 'string' ? c.id : null);
          if (!rawId) return [];
          const id = sanitizeText(rawId, 80);
          if (!id || !userCustomIds?.has(id)) return [];
          if (customBudget <= 0) return [];
          customBudget -= 1;
          return [{ id, ...(isObj(c) && typeof c.label === 'string' ? { label: sanitizeText(c.label, 160) } : {}), custom: true as const }];
        }).filter((c) => c.id)
      : [];
    const out: PlanStep = {
      stepId: typeof step.stepId === 'string' && step.stepId ? sanitizeText(step.stepId, 64) : `step-${i + 1}`,
      kind: kind as PlanStep['kind'],
      title: typeof step.title === 'string' ? sanitizeText(step.title, 200) : '',
      outcome: typeof step.outcome === 'string' ? sanitizeText(step.outcome, 500) : '',
      ...(typeof step.rationale === 'string' ? { rationale: sanitizeText(step.rationale, 500) } : {}),
      conceptIds: strArr(step.conceptIds, 12, 128),
      ...(custom.length ? { customConcepts: custom } : {}),
      prerequisites: strArr(step.prerequisites, 15, 64),
      sourceRefs: strArr(step.sourceRefs, 10, 128),
      expectedOutputs: {
        // Item 7e/13: accepts deduped, enum-filtered, sliced to <=4.
        accepts: [...new Set((Array.isArray(outputsRaw.accepts) ? outputsRaw.accepts.filter((x): x is string => typeof x === 'string' && (OUTPUT_ACCEPTS as readonly string[]).includes(x)) : []))].slice(0, 4) as PlanStep['expectedOutputs']['accepts'],
        ...(outputsRaw.minChars !== undefined ? { minChars: outputsRaw.minChars as number } : {}),
        ...(outputsRaw.maxChars !== undefined ? { maxChars: outputsRaw.maxChars as number } : {}),
        ...(Array.isArray(outputsRaw.artifactIds) ? { artifactIds: [...new Set(outputsRaw.artifactIds.filter((x): x is string => typeof x === 'string').map((x) => sanitizeText(x, 128)).filter(Boolean))].slice(0, 8) } : {}),
        ...(Array.isArray(outputsRaw.sourceIds) ? { sourceIds: [...new Set(outputsRaw.sourceIds.filter((x): x is string => typeof x === 'string').map((x) => sanitizeText(x, 128)).filter(Boolean))].slice(0, 8) } : {}),
      },
      validation: { type: valType as PlanStep['validation']['type'], ...(Object.keys(params).length ? { params: params as PlanStep['validation']['params'] } : {}) },
      // Item 7e: missing effort is a VALIDATION error, never invented
      // numbers — non-finite values coerce to 0 so validatePlan's
      // EFFORT_RANGE check fires AND canonicalJson payload hashing stays
      // total (L2: canonicalJson rejects non-finite numbers; callers
      // sanitize first). 0 < 5 still fails EFFORT_RANGE.
      effort: {
        minMinutes: Number.isFinite(Number(effortRaw.minMinutes)) ? Number(effortRaw.minMinutes) : 0,
        maxMinutes: Number.isFinite(Number(effortRaw.maxMinutes)) ? Number(effortRaw.maxMinutes) : 0,
        confidence: Number.isFinite(Number(effortRaw.confidence ?? 0.5)) ? Number(effortRaw.confidence ?? 0.5) : 0.5,
      },
      ...(typeof step.hintPolicy === 'string' ? { hintPolicy: sanitizeText(step.hintPolicy, 200) } : {}),
      ...(step.optional === true ? { optional: true } : {}),
    };
    return out;
  });
  return {
    outcome: typeof root.outcome === 'string' ? sanitizeText(root.outcome, 1000) : '',
    successCriteria: Array.isArray(root.successCriteria)
      ? (root.successCriteria as unknown[]).filter((x): x is string => typeof x === 'string').map((x) => sanitizeText(x, 500)).filter(Boolean).slice(0, 10)
      : [],
    steps,
  };
}

export function validatePlan(rawPlan: unknown, ctx: PlanValidationContext): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!isObj(rawPlan)) {
    err(issues, 'PLAN_NOT_OBJECT', 'Plan must be a JSON object.');
    return issues;
  }
  const plan = rawPlan as unknown as MissionPlan;
  if (typeof plan.outcome !== 'string' || plan.outcome.trim().length < 10) {
    err(issues, 'OUTCOME_INVALID', 'Plan outcome must be at least 10 characters.');
  } else if (plan.outcome.trim().length > 1000) {
    err(issues, 'OUTCOME_INVALID', 'Plan outcome is too long.');
  }
  if (!Array.isArray(plan.successCriteria) || plan.successCriteria.length === 0) {
    err(issues, 'SUCCESS_CRITERIA_EMPTY', 'Plan needs at least one success criterion.');
  } else {
    // Item 7e/13: entries non-empty trimmed, each <=500 chars.
    for (const criterion of plan.successCriteria) {
      if (typeof criterion !== 'string' || !criterion.trim() || criterion.trim().length !== criterion.length || criterion.length > 500) {
        err(issues, 'SUCCESS_CRITERIA_INVALID', 'Each success criterion must be a trimmed non-empty string of at most 500 characters.');
        break;
      }
    }
  }
  const steps = Array.isArray(plan.steps) ? plan.steps : [];
  if (steps.length < MIN_PLAN_STEPS || steps.length > MAX_PLAN_STEPS) {
    err(issues, 'STEP_COUNT', `Plan must contain ${MIN_PLAN_STEPS}-${MAX_PLAN_STEPS} steps (got ${steps.length}).`);
  }
  const stepIds = new Set<string>();
  const titles = new Map<string, string>();
  let totalMaxMinutes = 0;
  let totalCustomConcepts = 0;

  for (const step of steps) {
    const sid = typeof step?.stepId === 'string' ? step.stepId : '';
    const where = sid || '(missing stepId)';
    if (!STEP_ID_PATTERN.test(sid)) err(issues, 'STEP_ID_INVALID', `Step id "${sid}" is invalid.`, sid || undefined);
    if (sid && stepIds.has(sid)) err(issues, 'DUPLICATE_STEP_ID', `Duplicate step id "${sid}".`, sid);
    if (sid) stepIds.add(sid);

    if (typeof step.title !== 'string' || step.title.trim().length < 3 || step.title.trim().length > 200) {
      err(issues, 'STEP_TITLE_INVALID', 'Step title must be 3-200 characters.', where);
    } else {
      const key = step.title.trim().toLowerCase();
      if (titles.has(key)) warn(issues, 'DUPLICATE_TITLE', `Step title duplicates "${titles.get(key)}".`, where);
      else titles.set(key, sid);
    }
    if (typeof step.outcome !== 'string' || step.outcome.trim().length < 3 || step.outcome.trim().length > 500) {
      err(issues, 'STEP_OUTCOME_INVALID', 'Step outcome must be 3-500 characters.', where);
    }
    if (!(STEP_KINDS as readonly string[]).includes(step.kind)) {
      err(issues, 'BAD_STEP_KIND', `Step kind "${String(step.kind)}" is not allowed.`, where);
    }

    const custom = new Set((step.customConcepts || []).filter((c) => c && (c as { custom?: unknown }).custom === true).map((c) => c.id));
    totalCustomConcepts += custom.size;
    // Item 7d: LLM-invented customs are errors (repair loop can fix them);
    // only user-supplied ids from the original planner input are accepted.
    if (ctx.userCustomConceptIds) {
      for (const cid of custom) {
        if (!ctx.userCustomConceptIds.has(cid)) {
          err(issues, 'CUSTOM_CONCEPT_NOT_USER_SUPPLIED', `Custom concept "${cid}" was not supplied by the user.`, where);
        }
      }
    }
    if (custom.size > 12) err(issues, 'CUSTOM_CONCEPTS_CAP', 'A step may declare at most 12 custom concepts.', where);
    // Item 7c: a diagnose step informs the plan; it must never gate it.
    if (step.stepId === 'diagnose' && step.kind === 'assess' && step.optional !== true) {
      err(issues, 'DIAGNOSE_MUST_BE_OPTIONAL', 'The diagnose step must be optional — diagnostics inform, they do not gate.', where);
    }
    if (!Array.isArray(step.conceptIds)) {
      err(issues, 'CONCEPTS_INVALID', 'conceptIds must be a list.', where);
    } else {
      for (const cid of step.conceptIds) {
        if (typeof cid !== 'string' || (!ctx.knownTopicIds.has(cid) && !custom.has(cid))) {
          err(issues, 'UNKNOWN_CONCEPT', `Concept "${String(cid)}" is not in the catalog and is not flagged custom.`, where);
        }
      }
    }

    if (!Array.isArray(step.prerequisites)) {
      err(issues, 'PREREQUISITES_INVALID', 'prerequisites must be a list of step ids.', where);
    } else {
      if (new Set(step.prerequisites).size !== step.prerequisites.length) {
        err(issues, 'DUPLICATE_DEPENDENCY', 'Prerequisites must not contain duplicates.', where);
      }
      for (const dep of step.prerequisites) {
        if (dep === sid) err(issues, 'SELF_DEPENDENCY', 'A step cannot depend on itself.', where);
      }
    }

    if (!Array.isArray(step.sourceRefs)) {
      err(issues, 'SOURCE_REFS_INVALID', 'sourceRefs must be a list.', where);
    } else {
      if (new Set(step.sourceRefs).size !== step.sourceRefs.length) {
        err(issues, 'DUPLICATE_SOURCE_REF', 'sourceRefs must not contain duplicates.', where);
      }
      for (const ref of step.sourceRefs) {
        if (typeof ref !== 'string' || !ctx.ownedSourceIds.has(ref)) {
          err(issues, 'FOREIGN_SOURCE', `Source "${String(ref)}" is not owned by the space owner.`, where);
        }
      }
    }

    const outputs = step.expectedOutputs;
    if (!outputs || !Array.isArray(outputs.accepts) || outputs.accepts.length === 0) {
      err(issues, 'OUTPUT_CONTRACT_INVALID', 'expectedOutputs.accepts must be a non-empty list.', where);
    } else {
      for (const a of outputs.accepts) {
        if (!(OUTPUT_ACCEPTS as readonly string[]).includes(a)) {
          err(issues, 'OUTPUT_CONTRACT_INVALID', `Accepts value "${String(a)}" is not allowed.`, where);
        }
      }
      if (outputs.minChars !== undefined && (!Number.isFinite(outputs.minChars) || outputs.minChars < 0 || outputs.minChars > 100_000)) {
        err(issues, 'OUTPUT_CONTRACT_INVALID', 'expectedOutputs.minChars is out of range.', where);
      }
      if (outputs.maxChars !== undefined && (!Number.isFinite(outputs.maxChars) || outputs.maxChars <= 0 || outputs.maxChars > 200_000)) {
        err(issues, 'OUTPUT_CONTRACT_INVALID', 'expectedOutputs.maxChars is out of range.', where);
      }
      if (outputs.accepts.length > 4) {
        err(issues, 'OUTPUT_CONTRACT_INVALID', 'expectedOutputs.accepts must contain at most 4 entries.', where);
      }
      if (outputs.minChars !== undefined && outputs.maxChars !== undefined && outputs.minChars > outputs.maxChars) {
        err(issues, 'OUTPUT_CONTRACT_INVALID', 'expectedOutputs.minChars exceeds maxChars.', where);
      }
      for (const ref of outputs.artifactIds || []) {
        if (typeof ref !== 'string' || !ref.trim() || ref.length > 128) err(issues, 'OUTPUT_CONTRACT_INVALID', 'expectedOutputs.artifactIds entries must be non-empty ids.', where);
      }
      for (const ref of outputs.sourceIds || []) {
        if (typeof ref !== 'string' || !ctx.ownedSourceIds.has(ref)) err(issues, 'FOREIGN_SOURCE', `Named source "${String(ref)}" is not owned by the space owner.`, where);
      }
    }

    const validation = step.validation;
    if (!validation || !(VALIDATION_TYPES as readonly string[]).includes(validation.type)) {
      err(issues, 'BAD_VALIDATION_TYPE', `Validation type "${String(validation?.type)}" is not allowed.`, where);
    } else {
      const params = validation.params || {};
      if (validation.type === 'quiz') {
        if (params.questionCount !== undefined && (!Number.isInteger(params.questionCount) || params.questionCount < 3 || params.questionCount > 20)) {
          err(issues, 'VALIDATION_PARAMS_INVALID', 'quiz questionCount must be an integer 3-20.', where);
        }
        if (params.passPct !== undefined && (!Number.isFinite(params.passPct) || params.passPct < 1 || params.passPct > 100)) {
          err(issues, 'VALIDATION_PARAMS_INVALID', 'quiz passPct must be 1-100.', where);
        }
      }
      if (validation.type === 'teach_back' && params.rubricThreshold !== undefined
        && (!Number.isFinite(params.rubricThreshold) || params.rubricThreshold < 0 || params.rubricThreshold > 100)) {
        err(issues, 'VALIDATION_PARAMS_INVALID', 'teach_back rubricThreshold must be 0-100.', where);
      }
      if (validation.type === 'artifact_schema' && params.minChars !== undefined
        && (!Number.isFinite(params.minChars) || params.minChars < 0 || params.minChars > 100_000)) {
        err(issues, 'VALIDATION_PARAMS_INVALID', 'artifact_schema minChars is out of range.', where);
      }
      // Item 7h: an artifact_schema step with no positive minChars and no
      // named artifact requirement can pass on any stray text/artifact.
      if (validation.type === 'artifact_schema') {
        const minChars = params.minChars ?? step.expectedOutputs?.minChars ?? 0;
        const named = (step.expectedOutputs?.artifactIds?.length || 0) > 0;
        if (!(minChars > 0) && !named) {
          warn(issues, 'ARTIFACT_SCHEMA_WEAK', 'artifact_schema has no positive minChars and no named artifact — specify one so the check is meaningful.', where);
        }
      }
    }

    if (PART_IV_KINDS.has(step.kind)) {
      if (!PART_IV_VALIDATIONS.has(validation?.type)) {
        err(issues, 'PART_IV_VALIDATION', `Step kind "${step.kind}" runs in Build Studio (Part IV) and needs artifact_schema, manual_ack or linked_artifact validation until then.`, where);
      } else {
        warn(issues, 'PART_IV_PENDING', `Step kind "${step.kind}" runs in Build Studio (Part IV); complete it via artifact upload/manual acknowledgement until then.`, where);
      }
    }

    const effort = step.effort;
    if (!effort || !Number.isFinite(effort.minMinutes) || !Number.isFinite(effort.maxMinutes)
      || effort.minMinutes < 5 || effort.maxMinutes < effort.minMinutes || effort.maxMinutes > 4000) {
      err(issues, 'EFFORT_RANGE', 'Effort minutes must satisfy 5 <= min <= max <= 4000.', where);
    } else {
      totalMaxMinutes += effort.maxMinutes;
      if (effort.confidence !== undefined && (!Number.isFinite(effort.confidence) || effort.confidence < 0 || effort.confidence > 1)) {
        err(issues, 'EFFORT_RANGE', 'Effort confidence must be 0-1.', where);
      }
    }
  }

  // Dependencies must reference real step ids (checked after collecting ids).
  for (const step of steps) {
    if (!Array.isArray(step.prerequisites)) continue;
    for (const dep of step.prerequisites) {
      if (typeof dep !== 'string' || !stepIds.has(dep)) {
        err(issues, 'MISSING_DEPENDENCY', `Prerequisite "${String(dep)}" is not a step in this plan.`, step.stepId);
      }
    }
  }

  // DAG acyclicity (DFS with colors).
  const byId = new Map(steps.filter((s) => s.stepId).map((s) => [s.stepId, s]));
  const color = new Map<string, 0 | 1 | 2>();
  let cycleFound: string | null = null;
  const visit = (id: string): void => {
    if (cycleFound) return;
    color.set(id, 1);
    for (const dep of byId.get(id)?.prerequisites || []) {
      if (!byId.has(dep)) continue;
      if (color.get(dep) === 1) { cycleFound = dep; return; }
      if (!color.get(dep)) visit(dep);
      if (cycleFound) return;
    }
    color.set(id, 2);
  };
  for (const step of steps) {
    if (step.stepId && !color.get(step.stepId)) visit(step.stepId);
    if (cycleFound) break;
  }
  if (cycleFound) err(issues, 'CYCLE', `Step dependencies contain a cycle involving "${cycleFound}".`);

  // Final step must be an evidence-bearing assess/review.
  const final = steps[steps.length - 1];
  if (final) {
    // M6: an OPTIONAL final step lets a mission complete with zero required
    // steps passed — the evidence-bearing final step must be REQUIRED.
    if (final.optional === true) {
      err(issues, 'FINAL_STEP_OPTIONAL', 'The final step must be required — it carries the completion evidence.', final.stepId);
    }
    if (final.kind !== 'assess' && final.kind !== 'review') {
      err(issues, 'FINAL_STEP_INVALID', 'The final step must be an assess or review step with evidence.', final.stepId);
    } else if (final.validation?.type === 'teach_back') {
      warn(issues, 'FINAL_TEACH_BACK_ADVISORY', 'Final assess uses an LLM teach-back rubric: an advisory pass still needs owner confirmation (deterministic evidence is preferred).', final.stepId);
    }
  }

  if (totalCustomConcepts > 12) err(issues, 'CUSTOM_CONCEPTS_CAP', 'A plan may declare at most 12 custom concepts in total.');

  const weekly = ctx.weeklyMinutes > 0 ? ctx.weeklyMinutes : 300;
  const cap = weekly * MAX_EFFORT_TOTAL_WEEKS;
  if (totalMaxMinutes > cap) {
    warn(issues, 'EFFORT_TOTAL_EXCEEDS_CAP', `Total max effort (${totalMaxMinutes} min) exceeds ${MAX_EFFORT_TOTAL_WEEKS} weeks at the weekly budget (${cap} min).`);
  }

  return issues;
}

export function hasErrors(issues: ValidationIssue[]): boolean {
  return issues.some((i) => i.severity === 'error');
}

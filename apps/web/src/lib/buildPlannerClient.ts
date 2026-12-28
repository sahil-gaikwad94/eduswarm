/**
 * Direct runtime planner client (Phase 2): POSTs to the agent runtime's
 * `/v1/craft/build-project` when a runtime URL is available (e.g. exposed
 * on the auth status for same-origin deployments). Returns null on any
 * failure so callers fall back to the API propose/expand routes, which are
 * themselves runtime-first with deterministic local templates offline.
 * Never throws; never sends a secret (the API proxy carries it).
 */
import type { BuildMilestoneDetail, BuildMilestoneOutline } from './agentAwarenessTypes';

export interface PlannerProposal {
  title: string;
  pitch: string;
  runtime: 'typescript' | 'python';
  inspectorMode: 'api_db' | 'metrics' | 'protocol' | 'preview' | 'none';
  architectureMd?: string;
  mermaidDiagram?: string;
  milestones: BuildMilestoneOutline[];
  firstMilestone: BuildMilestoneDetail;
}

export interface PlannerExpandResult {
  detail: BuildMilestoneDetail;
}

export interface RuntimePlannerPayload {
  mode: 'propose' | 'expand';
  prompt?: string;
  goal?: string;
  awareness?: Record<string, unknown>;
  catalogSeed?: Record<string, unknown>;
  sourceRef?: Record<string, unknown> | null;
  milestone?: Record<string, unknown>;
  adrs?: unknown;
  vfsManifest?: unknown;
  misconceptions?: unknown;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

const RUNTIMES = new Set(['typescript', 'python']);
const INSPECTORS = new Set(['api_db', 'metrics', 'protocol', 'preview', 'none']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isDetail(value: unknown): value is BuildMilestoneDetail {
  if (!isRecord(value)) return false;
  const files = value.files;
  return Array.isArray(files) && files.length > 0 && typeof value.entryFile === 'string' && typeof value.testCode === 'string';
}

export function normalizePlannerProposal(raw: unknown): PlannerProposal | null {
  if (!isRecord(raw)) return null;
  if (!RUNTIMES.has(String(raw.runtime)) || !INSPECTORS.has(String(raw.inspectorMode))) return null;
  if (!Array.isArray(raw.milestones) || raw.milestones.length < 2) return null;
  if (!isDetail(raw.firstMilestone)) return null;
  return raw as unknown as PlannerProposal;
}

export function normalizePlannerExpand(raw: unknown): PlannerExpandResult | null {
  if (!isRecord(raw)) return null;
  const detail = isRecord(raw.detail) ? raw.detail : raw;
  return isDetail(detail) ? { detail } : null;
}

/** POST one planner request. Resolves null (never rejects) on any failure. */
export async function callRuntimePlanner<T>(
  runtimeUrl: string | null | undefined,
  payload: RuntimePlannerPayload,
  opts: { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<T | null> {
  const base = String(runtimeUrl || '').trim().replace(/\/$/, '');
  if (!base || !/^https?:\/\//i.test(base)) return null;
  const fetchImpl = (opts.fetchImpl || fetch) as FetchLike;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? globalThis.setTimeout(() => controller.abort(), opts.timeoutMs ?? 30_000) : null;
  try {
    const response = await fetchImpl(`${base}/v1/craft/build-project`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data as T;
  } catch {
    return null;
  } finally {
    if (timer !== null) globalThis.clearTimeout(timer);
  }
}

export async function proposeWithRuntimePlanner(
  runtimeUrl: string | null | undefined,
  payload: Omit<RuntimePlannerPayload, 'mode'>,
  opts: { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<PlannerProposal | null> {
  const raw = await callRuntimePlanner<unknown>(runtimeUrl, { ...payload, mode: 'propose' }, opts);
  return normalizePlannerProposal(raw);
}

export async function expandWithRuntimePlanner(
  runtimeUrl: string | null | undefined,
  payload: Omit<RuntimePlannerPayload, 'mode'>,
  opts: { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<PlannerExpandResult | null> {
  const raw = await callRuntimePlanner<unknown>(runtimeUrl, { ...payload, mode: 'expand' }, opts);
  return normalizePlannerExpand(raw);
}

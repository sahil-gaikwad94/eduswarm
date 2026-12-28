/**
 * AskOrb completion bubbles (Phase 3): polls unseen detached jobs and holds
 * the one bubble every AskOrb instance renders. Tapping marks the job seen
 * and jumps to its chat session; dismissal marks seen too. The bubble
 * auto-collapses after 8s to the quiet gold dot (the job stays unseen
 * server-side until tapped/dismissed so the dot persists).
 */
import { useSyncExternalStore } from 'react';
import { apiGet, apiPost } from './api';

export interface JobBubble {
  jobId: string;
  sessionId?: string;
  kind: string;
  summary: string;
}

interface BubbleState {
  bubble: JobBubble | null;
  visible: boolean;
}

let state: BubbleState = { bubble: null, visible: false };
const listeners = new Set<() => void>();
let started = false;
let timer: number | null = null;

function emit() { listeners.forEach((fn) => fn()); }
function set(next: Partial<BubbleState>) {
  state = { ...state, ...next };
  emit();
}

async function poll() {
  try {
    const data = (await apiGet('/api/agent/jobs?unseen=1&limit=5')) as { items?: Array<{ id: string; kind: string; summary?: string; statusLabel?: string; sessionId?: string }> };
    const job = (data.items || []).find((item) => item.summary);
    if (!job) return;
    if (state.bubble?.jobId === job.id) return;
    set({
      bubble: { jobId: job.id, kind: job.kind, summary: job.summary || job.statusLabel || 'Done', sessionId: job.sessionId },
      visible: true,
    });
    window.setTimeout(() => {
      if (state.bubble?.jobId === job.id) set({ visible: false });
    }, 8000);
  } catch (error) {
    // A signed-out or expired session must never keep showing the last
    // account's completion bubble.
    if ((error as { status?: number })?.status === 401 && state.bubble) {
      set({ bubble: null, visible: false });
    }
    /* otherwise: offline — next poll retries */
  }
}

export function ensureJobBubblePolling() {
  if (started || typeof window === 'undefined') return;
  started = true;
  void poll();
  timer = window.setInterval(() => { void poll(); }, 15_000);
  void timer;
}

export async function dismissJobBubble(): Promise<void> {
  const jobId = state.bubble?.jobId;
  set({ bubble: null, visible: false });
  if (jobId) {
    try { await apiPost(`/api/agent/jobs/${encodeURIComponent(jobId)}/seen`, {}); } catch { /* additive */ }
  }
}

export function useJobBubble(): BubbleState {
  return useSyncExternalStore(
    (onChange) => { listeners.add(onChange); return () => { listeners.delete(onChange); }; },
    () => state,
    () => state,
  );
}

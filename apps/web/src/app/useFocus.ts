/**
 * Focus timer for a mission block. State lives in localStorage with an
 * absolute deadline, so the countdown keeps its place if the learner wanders
 * off to a lesson and comes back.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export type Focus = { key: string; total: number; remaining: number; running: boolean; endsAt: number | null };

const KEY = 'eduswarm.focus';

function read(): Focus | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Focus;
    if (!value?.key || !value.total) return null;
    if (value.running && value.endsAt && value.endsAt <= Date.now()) return null;
    return value;
  } catch { return null; }
}

function write(value: Focus | null): void {
  try {
    if (value) localStorage.setItem(KEY, JSON.stringify(value));
    else localStorage.removeItem(KEY);
  } catch { /* private mode */ }
}

export function useFocus(onDone: (key: string) => void) {
  const [focus, setFocus] = useState<Focus | null>(read);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => { write(focus); }, [focus]);

  useEffect(() => {
    if (!focus?.running || !focus.endsAt) return undefined;
    const deadline = focus.endsAt;
    const key = focus.key;
    const tick = () => {
      const remaining = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      if (remaining <= 0) { done.current(key); setFocus(null); return; }
      setFocus((prev) => (prev && prev.key === key ? { ...prev, remaining } : prev));
    };
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [focus?.key, focus?.running, focus?.endsAt]);

  const start = useCallback((key: string, minutes: number) => {
    const total = Math.max(1, Math.round(minutes)) * 60;
    setFocus({ key, total, remaining: total, running: true, endsAt: Date.now() + total * 1000 });
  }, []);

  const toggle = useCallback(() => {
    setFocus((prev) => {
      if (!prev) return prev;
      if (prev.running) return { ...prev, running: false, endsAt: null };
      return { ...prev, running: true, endsAt: Date.now() + prev.remaining * 1000 };
    });
  }, []);

  const reset = useCallback(() => {
    setFocus((prev) => (prev ? { ...prev, remaining: prev.total, running: false, endsAt: null } : prev));
  }, []);

  const stop = useCallback(() => setFocus(null), []);

  return { focus, start, toggle, reset, stop };
}

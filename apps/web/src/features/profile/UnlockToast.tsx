/**
 * FIFO unlock toasts: one card at a time, "1 of N", a live mini-preview of the
 * item, 6.5s auto-advance that pauses while touched or hovered, and swipe/tap
 * dismissal.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import { customizeCosmetics, invalidateCosmetics } from './cosmeticsStore';
import { FramedAvatar, CornerStampArt } from './FramedAvatar';
import { TitlePlaque } from './TitlePlaque';
import { LivingCover } from './LivingCover';
import type { UnlockEvent } from './types';
import { cx } from '../../lib/format';

type QueueEntry = UnlockEvent & { key: string };

type UnlockToastApi = { pushUnlocks: (events: UnlockEvent[]) => void };

const UnlockToastContext = createContext<UnlockToastApi | null>(null);

const EQUIP_FIELD: Record<string, string> = {
  frame: 'pfpFrame',
  cover: 'cover',
  cover_frame: 'coverFrame',
  title: 'titlePlaque',
  stamp: 'cornerStamp',
};

function UnlockArt({ event }: { event: UnlockEvent }) {
  switch (event.kind) {
    case 'frame':
      return <FramedAvatar size={36} frameId={event.id} label={event.name || event.id} />;
    case 'title':
      return <TitlePlaque titleId={event.id} label={event.name} silhouette={event.silhouette} compact />;
    case 'stamp':
      return <CornerStampArt id={event.id} size={24} />;
    case 'cover':
      return <span className="pf-unlock-cover"><LivingCover id={event.id} name={event.name || 'EduSwarm'} /></span>;
    case 'cover_frame':
      return <span className="pf-unlock-cover"><LivingCover frameId={event.id} name={event.name || 'EduSwarm'} /></span>;
    default:
      return <Sparkles size={18} />;
  }
}

export function UnlockToastProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [paused, setPaused] = useState(false);
  const [equipping, setEquipping] = useState(false);
  const counter = useRef(0);

  const pushUnlocks = useCallback((events: UnlockEvent[]) => {
    const clean = (Array.isArray(events) ? events : [])
      .filter((event) => event && typeof event.id === 'string' && event.id)
      .map((event) => ({ ...event, key: `${event.id}:${counter.current++}` }));
    if (clean.length) {
      // The wallet (sparks, owned ids) changed server-side; let mounted
      // consumers refetch instead of showing a stale balance.
      invalidateCosmetics();
      setQueue((prev) => [...prev, ...clean]);
    }
  }, []);

  const api = useMemo(() => ({ pushUnlocks }), [pushUnlocks]);
  const current = queue[0];

  useEffect(() => {
    if (!current || paused) return undefined;
    const timer = window.setTimeout(() => setQueue((prev) => prev.slice(1)), 6500);
    return () => window.clearTimeout(timer);
  }, [current, paused]);

  const dismiss = () => setQueue((prev) => prev.slice(1));

  const equipNow = async () => {
    if (!current || equipping) return;
    const field = EQUIP_FIELD[current.kind || ''];
    if (!field) { dismiss(); return; }
    setEquipping(true);
    try {
      await customizeCosmetics({ equipped: { [field]: current.id } });
    } catch { /* keep the toast: the item is still owned */ }
    finally { setEquipping(false); dismiss(); }
  };

  return (
    <UnlockToastContext.Provider value={api}>
      {children}
      {current && (
        <div className="pf-unlock-anchor">
          <motion.div
            key={current.key}
            className="pf-unlock-toast"
            role="status"
            aria-live="polite"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.18}
            onDragEnd={(_event, info) => { if (Math.abs(info.offset.x) > 64) dismiss(); }}
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
            onTouchStart={() => setPaused(true)}
            onTouchEnd={() => setPaused(false)}
          >
            <span className="pf-unlock-art" aria-hidden><UnlockArt event={current} /></span>
            <div className="pf-unlock-copy">
              <span className="pf-unlock-eyebrow">
                Unlocked {queue.length > 1 ? <b>{`1 of ${queue.length}`}</b> : null}
              </span>
              <b className="pf-unlock-name">{current.name || current.id}</b>
              {current.description && <small>{current.description}</small>}
            </div>
            {EQUIP_FIELD[current.kind || ''] && (
              <button type="button" className="pf-unlock-equip" onClick={() => void equipNow()} disabled={equipping}>
                {equipping ? '…' : 'Equip now'}
              </button>
            )}
            <button type="button" className="pf-unlock-close" aria-label="Dismiss" onClick={dismiss}><X size={14} /></button>
            <span className="pf-unlock-timer" aria-hidden>
              <i style={{ animationPlayState: paused ? 'paused' : 'running' }} />
            </span>
          </motion.div>
        </div>
      )}
    </UnlockToastContext.Provider>
  );
}

export function useUnlockToasts(): UnlockToastApi {
  return useContext(UnlockToastContext) || { pushUnlocks: () => undefined };
}

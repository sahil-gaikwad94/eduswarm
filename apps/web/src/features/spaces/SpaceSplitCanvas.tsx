/**
 * Split canvas (Phase 3): full-bleed ~70% live Space + ~30% collapsible
 * companion strip. Conversational iteration bumps the simulator version
 * (v1 → v2 → v3) through the agent-spaces PATCH; pinning keeps the Space
 * one tap away in the sidebar list.
 */
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Pin, PinOff, Send } from 'lucide-react';
import { apiGet, apiPatch } from '../../lib/api';
import { Button, Card, useToast } from '../../components/primitives';
import { DeanChat } from '../../components/SwarmChat';
import { SimulatorFrame, type SimulatorCode } from './SimulatorFrame';
import { LessonWidget } from '../../components/widgets/LessonWidget';
import { spaceWorkspaceContext } from '../../lib/spaceAwarenessPacket';
import { widgetCatalogEntry } from '../../components/widgets/LessonWidget';
import type { WidgetSpec } from '../../components/widgets/types';

export interface AgentSpaceView {
  id: string;
  title: string;
  icon?: string;
  pinned: boolean;
  kind: 'widget_board' | 'live_simulator';
  widgetBlocks?: Array<{ id: string; kind: string; title?: string; config?: Record<string, unknown> }>;
  simulatorCode?: SimulatorCode & { version: number };
  sourceSessionId?: string;
  version: number;
  updatedAt: string;
}

type Props = { spaceId: string; onBack: () => void };

export function SpaceSplitCanvas({ spaceId, onBack }: Props) {
  const { toast } = useToast();
  const [space, setSpace] = useState<AgentSpaceView | null>(null);
  const [instruction, setInstruction] = useState('');
  const [queuedPrompt, setQueuedPrompt] = useState<{ text: string; tick: number } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const data = (await apiGet(`/api/agent/spaces/${encodeURIComponent(spaceId)}`)) as AgentSpaceView;
        if (alive) setSpace(data);
      } catch (e) {
        toast({ text: (e as Error)?.message || 'Space could not be loaded.' });
      }
    })();
    return () => { alive = false; };
  }, [spaceId, toast]);

  const patch = useCallback(async (fields: Record<string, unknown>) => {
    if (!space || busy) return null;
    setBusy(true);
    try {
      const updated = (await apiPatch(`/api/agent/spaces/${encodeURIComponent(space.id)}`, fields)) as AgentSpaceView;
      setSpace(updated);
      return updated;
    } catch (e) {
      toast({ text: (e as Error)?.message || 'Space could not be updated.' });
      return null;
    } finally {
      setBusy(false);
    }
  }, [busy, space, toast]);

  const mutate = useCallback(() => {
    const text = instruction.trim();
    if (!space || !text) return;
    // Conversational iteration: the instruction goes to the embedded
    // companion WITH the live space packet. The companion replies with an
    // updated demo in-chat; saving it as the next simulator version is the
    // explicit learner step (no silent fake version bumps).
    setQueuedPrompt({
      text: `Iterate this ${space.kind === 'live_simulator' ? 'live simulator' : 'widget board'} Space ("${space.title}", v${space.version}): ${text}. Reply with the complete updated <sandbox_demo> for the new version and one line on what changed.`,
      tick: Date.now(),
    });
    setInstruction('');
  }, [instruction, space]);

  if (!space) return <p className="muted">Loading Space…</p>;
  const packet = {
    spaceId: space.id,
    title: space.title,
    kind: space.kind,
    version: space.version,
  };

  return (
    <div className="space-split">
      <header className="space-split-top">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack} aria-label="Back to spaces">
          <ArrowLeft size={15} /> Spaces
        </button>
        <div className="space-studio-title">
          <h2>{space.title}</h2>
          <span className="muted">
            {space.kind === 'live_simulator' ? 'Live simulator' : 'Widget board'} · v{space.version}
            {space.simulatorCode ? ` · code v${space.simulatorCode.version}` : ''}
          </span>
        </div>
        <Button
          variant="secondary"
          icon={space.pinned ? <PinOff size={15} /> : <Pin size={15} />}
          disabled={busy}
          onClick={() => void patch({ pinned: !space.pinned })}
        >
          {space.pinned ? 'Unpin' : 'Pin to sidebar'}
        </Button>
      </header>

      <div className="space-split-body">
        <section className="space-split-stage" aria-label="Live Space">
          {space.kind === 'live_simulator' && space.simulatorCode ? (
            <SimulatorFrame code={space.simulatorCode} title={space.title} height={520} />
          ) : (
            <div className="space-split-widgets">
              {(space.widgetBlocks || []).map((block) => (
                <Card key={block.id} className="space-split-widget">
                  <b>{block.title || widgetCatalogEntry(block.kind)?.label || block.kind}</b>
                  <LessonWidget spec={{ kind: block.kind, ...(block.config || {}) } as WidgetSpec} />
                </Card>
              ))}
              {!(space.widgetBlocks || []).length ? <p className="muted">This board is empty — add labs from the Studio catalog.</p> : null}
            </div>
          )}
          {space.kind === 'live_simulator' ? (
            <form className="space-split-iterate" onSubmit={(e) => { e.preventDefault(); void mutate(); }}>
              <input
                className="oc-input"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Ask for a tweak (e.g. add a reset button)…"
                aria-label="Tweak instruction"
              />
              <Button variant="primary" icon={<Send size={14} />} disabled={busy || !instruction.trim()} type="submit">
                Ask companion to iterate
              </Button>
            </form>
          ) : null}
        </section>

        <aside className="space-split-companion" aria-label="Companion">
          <DeanChat
            sessionId={space.sourceSessionId || undefined}
            workspaceContext={spaceWorkspaceContext(packet)}
            queuedPrompt={queuedPrompt}
            className="space-split-chat"
          />
        </aside>
      </div>
    </div>
  );
}

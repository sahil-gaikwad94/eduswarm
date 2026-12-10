/**
 * Interactive prerequisite mastery graph (Sprint 4): the syllabus DAG laid
 * out by prerequisite depth. Node colour is learner state at a glance —
 * emerald mastered, amber FSRS-due (decaying), sky in-progress, red-rimmed
 * prerequisite-blocked, grey untouched. Clicking a node opens the place.
 */
import { useMemo } from 'react';
import type { Topic } from '../lib/api';
import { cx } from '../lib/format';

type NodeState = 'mastered' | 'decaying' | 'progress' | 'blocked' | 'fresh';

const NODE_W = 168;
const NODE_H = 36;
const COL_GAP = 36;
const ROW_GAP = 14;

// Theme tokens (applied via style: presentation attributes cannot take var()).
const STATE_FILL: Record<NodeState, string> = {
  mastered: 'var(--success)',
  decaying: 'var(--warning)',
  progress: 'var(--info)',
  blocked: 'var(--surface-3)',
  fresh: 'var(--surface-3)',
};
const STATE_TEXT: Record<NodeState, string> = {
  mastered: 'var(--solid-ink)',
  decaying: 'var(--solid-ink)',
  progress: 'var(--solid-ink)',
  blocked: 'var(--ink-2)',
  fresh: 'var(--ink-2)',
};

export function KnowledgeGraph({
  topics, completed, mastery, dueTopicIds, onOpen,
}: {
  topics: Topic[];
  completed: Set<string>;
  mastery: Map<string, { score: number; attempts: number }>;
  dueTopicIds?: Set<string>;
  onOpen: (topic: Topic) => void;
}) {
  const layout = useMemo(() => {
    const byId = new Map(topics.map((t) => [t.id, t]));
    const depthMemo = new Map<string, number>();
    const depthOf = (id: string, seen: Set<string>): number => {
      if (depthMemo.has(id)) return depthMemo.get(id) as number;
      if (seen.has(id)) return 0; // cycle guard: break the loop
      seen.add(id);
      const topic = byId.get(id);
      const prereqs = (topic?.prerequisites || []).filter((p) => byId.has(p));
      const depth = prereqs.length ? 1 + Math.max(...prereqs.map((p) => depthOf(p, seen))) : 0;
      seen.delete(id);
      depthMemo.set(id, depth);
      return depth;
    };
    const columns = new Map<number, Topic[]>();
    for (const topic of topics) {
      const d = depthOf(topic.id, new Set());
      const col = columns.get(d) || [];
      col.push(topic);
      columns.set(d, col);
    }
    const depths = [...columns.keys()].sort((a, b) => a - b);
    const positions = new Map<string, { x: number; y: number }>();
    let maxRows = 1;
    for (const d of depths) {
      const col = (columns.get(d) || []).slice().sort((a, b) => a.module.localeCompare(b.module) || a.title.localeCompare(b.title));
      maxRows = Math.max(maxRows, col.length);
      col.forEach((topic, i) => {
        positions.set(topic.id, { x: d * (NODE_W + COL_GAP) + 8, y: 8 + i * (NODE_H + ROW_GAP) });
      });
    }
    const width = Math.max(320, depths.length * (NODE_W + COL_GAP) + 16);
    const height = Math.max(160, maxRows * (NODE_H + ROW_GAP) + 16);
    return { positions,Ys: positions, width, height };
  }, [topics]);

  const stateOf = (topic: Topic): NodeState => {
    const score = mastery.get(topic.id)?.score ?? 0;
    if (score >= 80 || completed.has(topic.id)) return 'mastered';
    const prereqs = (topic.prerequisites || []).filter((p) => topics.some((t) => t.id === p));
    const blocked = prereqs.length > 0 && prereqs.some((p) => !completed.has(p));
    if (dueTopicIds?.has(topic.id)) return 'decaying';
    if (score > 0 || completed.has(topic.id)) return 'progress';
    return blocked ? 'blocked' : 'fresh';
  };

  const edges = useMemo(() => {
    const out: Array<{ from: string; to: string; x1: number; y1: number; x2: number; y2: number; blocked: boolean }> = [];
    for (const topic of topics) {
      const to = layout.positions.get(topic.id);
      if (!to) continue;
      for (const prereqId of topic.prerequisites || []) {
        const from = layout.positions.get(prereqId);
        if (!from) continue;
        out.push({
          from: prereqId, to: topic.id,
          x1: from.x + NODE_W, y1: from.y + NODE_H / 2,
          x2: to.x, y2: to.y + NODE_H / 2,
          blocked: !completed.has(prereqId),
        });
      }
    }
    return out;
  }, [topics, layout, completed]);

  if (!topics.length) return <p className="muted">No places match this filter.</p>;

  return (
    <div className="knowledge-graph-wrap">
      <div className="knowledge-graph-legend" aria-hidden>
        <span><i className="kg-swatch mastered" /> Mastered</span>
        <span><i className="kg-swatch decaying" /> FSRS due — decaying</span>
        <span><i className="kg-swatch progress" /> In progress</span>
        <span><i className="kg-swatch blocked" /> Prerequisite-blocked</span>
        <span><i className="kg-swatch fresh" /> Untouched</span>
      </div>
      <div className="knowledge-graph-scroll" role="region" aria-label="Prerequisite mastery graph">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          width={layout.width}
          height={layout.height}
          role="group"
          aria-label={`${topics.length} places and their prerequisite links`}
        >
          {edges.map((edge, i) => {
            const bend = Math.max(24, (edge.x2 - edge.x1) / 2);
            return (
              <path
                key={i}
                d={`M ${edge.x1} ${edge.y1} C ${edge.x1 + bend} ${edge.y1}, ${edge.x2 - bend} ${edge.y2}, ${edge.x2} ${edge.y2}`}
                fill="none"
                style={{ stroke: edge.blocked ? 'var(--error)' : 'var(--ink-3)' }}
                strokeOpacity={edge.blocked ? 0.55 : 0.4}
                strokeWidth={edge.blocked ? 1.4 : 1}
                strokeDasharray={edge.blocked ? '4 3' : undefined}
              />
            );
          })}
          {topics.map((topic) => {
            const pos = layout.positions.get(topic.id);
            if (!pos) return null;
            const state = stateOf(topic);
            const score = mastery.get(topic.id)?.score ?? 0;
            const label = topic.title.length > 24 ? `${topic.title.slice(0, 23)}…` : topic.title;
            return (
              <g
                key={topic.id}
                transform={`translate(${pos.x} ${pos.y})`}
                className={cx('kg-node', `kg-${state}`)}
                role="button"
                tabIndex={0}
                aria-label={`${topic.title}, ${state}, mastery ${Math.round(score)} percent`}
                onClick={() => onOpen(topic)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onOpen(topic);
                  }
                }}
              >
                <title>{`${topic.title} — ${Math.round(score)}% mastery (${state})`}</title>
                <rect width={NODE_W} height={NODE_H} rx={9} style={{ fill: STATE_FILL[state], stroke: state === 'blocked' ? 'var(--error)' : 'transparent' }} strokeWidth={state === 'blocked' ? 1.6 : 0} />
                <text x={10} y={NODE_H / 2 + 1} dominantBaseline="middle" style={{ fill: STATE_TEXT[state] }} fontSize={12} fontWeight={600}>
                  {label}
                </text>
                <text x={NODE_W - 10} y={NODE_H / 2 + 1} dominantBaseline="middle" textAnchor="end" style={{ fill: STATE_TEXT[state] }} fontSize={11} opacity={0.85}>
                  {score > 0 ? `${Math.round(score)}%` : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

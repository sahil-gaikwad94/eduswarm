import { useId, useMemo } from 'react';
import { splitFlowchart } from '../lib/mermaid';

/**
 * Authored chapters describe their diagrams as a Mermaid flowchart. Mermaid's
 * runtime layout turns those into a huge, sparse canvas that is unreadable at
 * reading width, so plain `flowchart` sources are laid out here instead: a
 * layered chart in the app's own ink, sized to the column, with real type.
 * Anything else (state diagrams, future sources) still goes to Mermaid.
 */

type Shape = 'box' | 'diamond' | 'round';

type FlowNode = { id: string; label: string; shape: Shape };
type FlowEdge = { from: string; to: string; label?: string };

export type Flowchart = { dir: 'TB' | 'LR'; nodes: FlowNode[]; edges: FlowEdge[] };

const SOURCE = String.raw`([A-Za-z_][\w-]*)(\[[^\]]*\]|\{[^}]*\}|\([^)]*\))?`;
const NODE_RE = new RegExp(`^${SOURCE}$`);

function wrap(text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (!line) line = word;
    else if (`${line} ${word}`.length <= max) line = `${line} ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [text];
}

/** Parse a Mermaid flowchart. Returns null for anything we should not draw. */
export function parseFlowchart(source: string): Flowchart | null {
  const src = source.trim();
  if (/\b(subgraph|classDef|style|click|linkStyle)\b/.test(src)) return null;
  // Dotted links carry no layout meaning here; draw them as plain links.
  const split = splitFlowchart(src.replace(/-\.+[^>]*?->/g, ' --> '));
  if (!split) return null;

  const dir: 'TB' | 'LR' = /\s(LR|RL)$/.test(split.header) ? 'LR' : 'TB';
  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];

  const addNode = (text: string): string | null => {
    const match = NODE_RE.exec(text.trim());
    if (!match) return null;
    const [, id, raw] = match;
    let shape: Shape = 'box';
    let label = id;
    if (raw) {
      label = raw.slice(1, -1).trim().replace(/^"(.*)"$/, '$1').replace(/\\"/g, '"') || id;
      if (raw.startsWith('{')) shape = 'diamond';
      else if (raw.startsWith('(')) shape = 'round';
    }
    const known = nodes.get(id);
    if (!known) nodes.set(id, { id, label, shape });
    else if (known.label === id && label !== id) nodes.set(id, { id, label, shape });
    return id;
  };

  for (const statement of split.statements) {
    const trimmed = statement.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(/-{2,}>/);
    let prev: string | null = null;
    for (let i = 0; i < parts.length; i += 1) {
      let segment = parts[i].trim();
      let label: string | undefined;
      if (i > 0) {
        const inline = /^\|([^|]*)\|/.exec(segment);
        if (inline) {
          label = inline[1].trim();
          segment = segment.slice(inline[0].length).trim();
        }
      }
      const id = addNode(segment);
      if (!id) return null;
      if (prev && prev !== id) edges.push({ from: prev, to: id, label });
      prev = id;
    }
  }

  if (!nodes.size || nodes.size > 26) return null;
  return { dir, nodes: [...nodes.values()], edges };
}

/** Longest-path levels, then a couple of barycentre passes to untangle rows. */
function layout(flow: Flowchart) {
  const levels = new Map<string, number>();
  flow.nodes.forEach((node) => levels.set(node.id, 0));
  for (let pass = 0; pass < flow.nodes.length; pass += 1) {
    let moved = false;
    for (const edge of flow.edges) {
      const next = (levels.get(edge.from) ?? 0) + 1;
      if (next > (levels.get(edge.to) ?? 0)) {
        levels.set(edge.to, next);
        moved = true;
      }
    }
    if (!moved) break;
  }

  const rows: FlowNode[][] = [];
  flow.nodes.forEach((node) => {
    const level = levels.get(node.id) ?? 0;
    (rows[level] ||= []).push(node);
  });

  const parents = new Map<string, string[]>();
  flow.edges.forEach((edge) => {
    const list = parents.get(edge.to) ?? [];
    list.push(edge.from);
    parents.set(edge.to, list);
  });

  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 1; i < rows.length; i += 1) {
      const above = new Map((rows[i - 1] ?? []).map((node, index) => [node.id, index]));
      rows[i] = [...(rows[i] ?? [])].sort((a, b) => {
        const score = (node: FlowNode) => {
          const list = (parents.get(node.id) ?? []).filter((id) => above.has(id));
          if (!list.length) return 0;
          return list.reduce((sum, id) => sum + (above.get(id) ?? 0), 0) / list.length;
        };
        return score(a) - score(b);
      });
    }
  }
  return { rows, levels };
}

const FONT = 13;
const LINE = 17;
const PAD_X = 16;
const PAD_Y = 11;
const GAP_X = 26;
const GAP_Y = 46;
const MAX_CHARS = 22;
const CHAR = 7.1;

export function FlowDiagram({ chart, title }: { chart: string; title?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const data = useMemo(() => parseFlowchart(chart), [chart]);
  const geometry = useMemo(() => {
    if (!data) return null;
    const { rows } = layout(data);
    const measured = new Map<string, { w: number; h: number; lines: string[] }>();
    data.nodes.forEach((node) => {
      const lines = wrap(node.label, MAX_CHARS);
      const widest = lines.reduce((max, line) => Math.max(max, line.length), 0);
      // A diamond needs room for the inset text, so it is padded further out.
      const wide = node.shape === 'diamond' ? 1.5 : 1;
      const tall = node.shape === 'diamond' ? 1.55 : 1;
      const w = Math.max(node.shape === 'diamond' ? 130 : 84, Math.round(widest * CHAR) + PAD_X * 2) * wide;
      const h = Math.max(38, lines.length * LINE + PAD_Y * 2) * tall;
      measured.set(node.id, { w, h, lines });
    });

    const horizontal = data.dir === 'LR';
    const boxes = new Map<string, { x: number; y: number; w: number; h: number; lines: string[] }>();

    if (!horizontal) {
      const rowHeights = rows.map((row) => Math.max(40, ...row.map((node) => measured.get(node.id)!.h)));
      const rowWidths = rows.map((row) => row.reduce((sum, node) => sum + measured.get(node.id)!.w, 0) + GAP_X * Math.max(0, row.length - 1));
      const width = Math.max(200, ...rowWidths);
      let y = 0;
      rows.forEach((row, index) => {
        const height = rowHeights[index] ?? 40;
        let x = (width - (rowWidths[index] ?? width)) / 2;
        row.forEach((node) => {
          const size = measured.get(node.id)!;
          boxes.set(node.id, { x, y: y + (height - size.h) / 2, w: size.w, h: size.h, lines: size.lines });
          x += size.w + GAP_X;
        });
        y += height + GAP_Y;
      });
      return { width, height: y - GAP_Y, boxes, horizontal };
    }

    const colWidths = rows.map((row) => Math.max(90, ...row.map((node) => measured.get(node.id)!.w)));
    const colHeights = rows.map((row) => row.reduce((sum, node) => sum + measured.get(node.id)!.h, 0) + GAP_Y * Math.max(0, row.length - 1));
    const height = Math.max(160, ...colHeights);
    let x = 0;
    rows.forEach((row, index) => {
      const colWidth = colWidths[index] ?? 90;
      let y = (height - (colHeights[index] ?? height)) / 2;
      row.forEach((node) => {
        const size = measured.get(node.id)!;
        boxes.set(node.id, { x: x + (colWidth - size.w) / 2, y, w: size.w, h: size.h, lines: size.lines });
        y += size.h + GAP_Y;
      });
      x += colWidth + GAP_X + 22;
    });
    return { width: x - GAP_X - 22, height, boxes, horizontal };
  }, [data]);

  if (!data || !geometry) return null;
  const { width, height, boxes, horizontal } = geometry;

  const first = new Set(data.nodes.filter((node) => !data.edges.some((edge) => edge.to === node.id)).map((node) => node.id));
  const last = new Set(data.nodes.filter((node) => !data.edges.some((edge) => edge.from === node.id)).map((node) => node.id));

  return (
    <svg
      className="flow-svg"
      viewBox={`0 0 ${Math.round(width)} ${Math.round(height)}`}
      role="img"
      aria-label={title ? `${title} — flow diagram` : 'Flow diagram'}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <marker id={`fd-arrow-${uid}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0.6 L10 5 L0 9.4 z" fill="currentColor" />
        </marker>
      </defs>
      <g className="fd-edges">
        {data.edges.map((edge, index) => {
          const a = boxes.get(edge.from);
          const b = boxes.get(edge.to);
          if (!a || !b) return null;
          const x1 = horizontal ? a.x + a.w : a.x + a.w / 2;
          const y1 = horizontal ? a.y + a.h / 2 : a.y + a.h;
          const x2 = horizontal ? b.x - 8 : b.x + b.w / 2;
          const y2 = horizontal ? b.y + b.h / 2 : b.y - 8;
          const d = horizontal
            ? `M ${x1} ${y1} C ${x1 + 34} ${y1} ${x2 - 34} ${y2} ${x2} ${y2}`
            : `M ${x1} ${y1} C ${x1} ${y1 + 30} ${x2} ${y2 - 30} ${x2} ${y2}`;
          return (
            <g key={`${edge.from}-${edge.to}-${index}`}>
              <path className="fd-edge" d={d} markerEnd={`url(#fd-arrow-${uid})`} />
              {edge.label ? (
                <text className="fd-edge-label" x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle">
                  {edge.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>
      <g className="fd-nodes">
        {data.nodes.map((node) => {
          const box = boxes.get(node.id);
          if (!box) return null;
          const tone = first.has(node.id) ? 'entry' : last.has(node.id) ? 'exit' : node.shape === 'diamond' ? 'decision' : 'plain';
          const cx = box.x + box.w / 2;
          const startY = box.y + box.h / 2 - ((box.lines.length - 1) * LINE) / 2;
          return (
            <g key={node.id} className={`fd-node ${tone}`}>
              {node.shape === 'diamond' ? (
                <path
                  className="fd-shape"
                  d={`M ${cx} ${box.y} L ${box.x + box.w} ${box.y + box.h / 2} L ${cx} ${box.y + box.h} L ${box.x} ${box.y + box.h / 2} z`}
                />
              ) : (
                <rect
                  className="fd-shape"
                  x={box.x}
                  y={box.y}
                  width={box.w}
                  height={box.h}
                  rx={node.shape === 'round' ? box.h / 2 : 9}
                />
              )}
              <text className="fd-label" x={cx} y={startY} textAnchor="middle" dominantBaseline="middle">
                {box.lines.map((line, index) => (
                  <tspan key={line + index} x={cx} y={startY + index * LINE}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

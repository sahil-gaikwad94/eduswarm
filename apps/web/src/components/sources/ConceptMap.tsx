/** Deterministic radial concept map (SVG) with a text fallback list. No physics, no layout randomness. */
import { CitationChips } from './shared';
import type { PublicArtifact } from './types';

const W = 680;
const H = 440;

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function ConceptMap({ artifact, onCitation }: {
  artifact: PublicArtifact;
  onCitation?: (ref: string) => void;
}) {
  const nodes = artifact.content?.nodes || [];
  const edges = artifact.content?.edges || [];
  const labelById = new Map(nodes.map((n) => [n.id, n.label]));
  if (nodes.length < 2) {
    return <p className="muted">This map does not have enough linked ideas to draw. Open the source to read it in prose.</p>;
  }
  const cx = W / 2;
  const cy = H / 2;
  const radius = nodes.length === 2 ? 170 : Math.min(250, 120 + nodes.length * 9);
  const pos = new Map<string, { x: number; y: number }>();
  nodes.forEach((node, i) => {
    if (nodes.length === 2) {
      pos.set(node.id, { x: i === 0 ? cx - radius : cx + radius, y: cy });
      return;
    }
    const angle = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
    pos.set(node.id, { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius * 0.72 });
  });
  const allRefs = [...new Set(edges.flatMap((e) => e.claimRefs || []))];

  return (
    <div className="src-concept">
      <svg viewBox={`0 0 ${W} ${H}`} className="src-concept-svg" role="img" aria-label={`Concept map with ${nodes.length} ideas and ${edges.length} links`}>
        {edges.map((edge, i) => {
          const a = pos.get(edge.from);
          const b = pos.get(edge.to);
          if (!a || !b) return null;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          return (
            <g key={`${edge.from}-${edge.to}-${i}`}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="src-concept-edge" />
              {edge.label && (
                <text x={mx} y={my - 4} textAnchor="middle" className="src-concept-edge-label">{truncate(edge.label, 26)}</text>
              )}
            </g>
          );
        })}
        {nodes.map((node) => {
          const p = pos.get(node.id) || { x: cx, y: cy };
          const label = truncate(node.label, 22);
          const width = Math.max(84, label.length * 8 + 20);
          const clampedX = Math.min(W - width / 2 - 4, Math.max(width / 2 + 4, p.x));
          const clampedY = Math.min(H - 20, Math.max(20, p.y));
          return (
            <g key={node.id} transform={`translate(${clampedX - width / 2} ${clampedY - 16})`}>
              <rect width={width} height={32} rx={16} className="src-concept-node" />
              <text x={width / 2} y={21} textAnchor="middle" className="src-concept-node-text">{label}</text>
            </g>
          );
        })}
      </svg>
      {!!allRefs.length && (
        <p className="src-concept-refs">
          <span className="muted">Links cite:</span> <CitationChips refs={allRefs} onCitation={onCitation} />
        </p>
      )}
      <h3 className="src-concept-list-title">Links as text</h3>
      <ul className="src-concept-list">
        {edges.map((edge, i) => (
          <li key={`${edge.from}-${edge.to}-${i}`}>
            {labelById.get(edge.from) || edge.from}
            {edge.label ? ` — ${edge.label} → ` : ' → '}
            {labelById.get(edge.to) || edge.to}
          </li>
        ))}
      </ul>
    </div>
  );
}

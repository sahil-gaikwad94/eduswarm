/**
 * Art-crafted side-to-name title plaques.
 *
 * Two layers keep overflowing micro-illustrations unclipped: the body draws
 * the silhouette (SVG edges for notched tickets/receipts so WebKit and Canvas
 * match), and the ornament sits outside that box. Labels come from the server
 * catalog; this file owns the shapes.
 */
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../../lib/format';

export type TitleMeta = { id: string; label: string; silhouette: string };

export const TITLE_META: Record<string, TitleMeta> = {
  title_3am_demon: { id: 'title_3am_demon', label: '3AM Demon', silhouette: 'sil_redacted' },
  title_works_on_my_machine: { id: 'title_works_on_my_machine', label: 'Works On My Machine', silhouette: 'sil_receipt' },
  title_segfault_survivor: { id: 'title_segfault_survivor', label: 'Segfault Survivor', silhouette: 'sil_glitch_bite' },
  title_shipped_on_phone: { id: 'title_shipped_on_phone', label: 'Shipped On Phone', silhouette: 'sil_receipt' },
  title_off_by_one: { id: 'title_off_by_one', label: 'Off-By-One', silhouette: 'sil_glitch_bite' },
  title_edge_case_menace: { id: 'title_edge_case_menace', label: 'Edge Case Menace', silhouette: 'sil_specimen' },
  title_caffeine_compiler: { id: 'title_caffeine_compiler', label: 'Caffeine Compiler', silhouette: 'sil_dog_ear' },
  title_undefined_behavior: { id: 'title_undefined_behavior', label: 'Undefined Behavior', silhouette: 'sil_glitch_bite' },
  title_no_docs_needed: { id: 'title_no_docs_needed', label: 'No Docs Needed', silhouette: 'sil_dog_ear' },
  title_duel_ruiner: { id: 'title_duel_ruiner', label: 'Duel Ruiner', silhouette: 'sil_ticket' },
  title_duel_challenger: { id: 'title_duel_challenger', label: 'First Blood', silhouette: 'sil_ticket' },
  title_paper_eater: { id: 'title_paper_eater', label: 'Paper Eater', silhouette: 'sil_dog_ear' },
  title_zero_latency: { id: 'title_zero_latency', label: 'Zero Latency', silhouette: 'sil_hanko' },
  title_silent_killer: { id: 'title_silent_killer', label: 'Silent Killer', silhouette: 'sil_redacted' },
  title_first_principles: { id: 'title_first_principles', label: 'First Principles', silhouette: 'sil_specimen' },
  title_founding_fossil: { id: 'title_founding_fossil', label: 'Founding Fossil', silhouette: 'sil_wax_ribbon' },
  title_touch_grass: { id: 'title_touch_grass', label: 'Touch Grass?', silhouette: 'sil_hanko' },
  title_raw_metal: { id: 'title_raw_metal', label: 'Bare Metal', silhouette: 'sil_wax_ribbon' },
};

const NOTCHED = new Set(['sil_ticket']);

function silhouettePath(silhouette: string): ReactNode {
  switch (silhouette) {
    case 'sil_receipt': {
      // Sawtooth bottom, drawn as a plain SVG background (never a CSS mask).
      let d = 'M2 3H98V24';
      for (let x = 98; x > 6; x -= 8) d += `L${x - 4} 30L${x - 8} 24`;
      d += 'H2Z';
      return <path d={d} fill="currentColor" />;
    }
    case 'sil_glitch_bite':
      return (
        <>
          <path d="M2 4h96v7h-6v6h6v7H70v6H2z" fill="currentColor" />
          <path d="M2 4h5v26H2z" fill="#B8332A" />
        </>
      );
    case 'sil_dog_ear':
      return (
        <>
          <path d="M2 4h84l12 12v12H2z" fill="currentColor" />
          <path d="M86 4l12 12H86z" fill="var(--pf-canvas, #FAF9F6)" opacity="0.55" />
          <path d="M86 4l12 12" stroke="var(--pf-canvas, #FAF9F6)" strokeWidth="0.8" />
        </>
      );
    case 'sil_wax_ribbon':
      return (
        <>
          <path d="M2 5h84v22H2z" fill="currentColor" />
          <path d="M86 5l12 11-12 11z" fill="currentColor" />
        </>
      );
    case 'sil_specimen':
      return (
        <>
          <path d="M2 4h96v24H2z" fill="currentColor" />
          <path d="M9 12h58M9 16h46M9 20h52" stroke="var(--pf-canvas, #FAF9F6)" strokeWidth="0.6" opacity="0.35" fill="none" />
          <circle cx="14" cy="9" r="1.6" fill="var(--pf-canvas, #FAF9F6)" opacity="0.7" />
          <circle cx="86" cy="9" r="1.6" fill="var(--pf-canvas, #FAF9F6)" opacity="0.7" />
        </>
      );
    case 'sil_hanko':
      return (
        <>
          <rect x="2" y="4" width="96" height="24" fill="none" stroke="currentColor" strokeWidth="3" />
          <rect x="7" y="9" width="86" height="14" fill="none" stroke="currentColor" strokeWidth="0.8" />
        </>
      );
    case 'sil_redacted':
      return (
        <>
          <path d="M2 6h96v20H2z" fill="currentColor" />
          <rect x="2" y="6" width="96" height="20" fill="url(#pf-cross-hatch)" />
        </>
      );
    default:
      return <path d="M2 4h96v24H2z" fill="currentColor" />;
  }
}

function Edge({ side }: { side: 'left' | 'right' }) {
  return (
    <svg className={cx('pf-plaque-edge', side)} viewBox={side === 'left' ? '0 0 12 32' : '12 0 12 32'} preserveAspectRatio="none" aria-hidden="true">
      {side === 'left' ? (
        <>
          <path d="M0 0h12v32H0z" fill="currentColor" />
          <circle cx="12" cy="16" r="5" fill="var(--pf-canvas, #FAF9F6)" />
        </>
      ) : (
        <>
          <path d="M12 0h12v32H12z" fill="currentColor" />
          <circle cx="12" cy="16" r="5" fill="var(--pf-canvas, #FAF9F6)" />
        </>
      )}
    </svg>
  );
}

function PlaqueBackdrop({ silhouette }: { silhouette: string }) {
  if (NOTCHED.has(silhouette)) {
    return (
      <>
        <Edge side="left" />
        <span className="pf-plaque-mid">{silhouette === 'sil_receipt' && <span className="pf-plaque-barcode" aria-hidden />}</span>
        <Edge side="right" />
      </>
    );
  }
  return (
    <svg className="pf-plaque-bg" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      {silhouettePath(silhouette)}
    </svg>
  );
}

/** 16×16 unclipped micro-illustration, one per title. */
export function TitleOrnament({ titleId }: { titleId: string }) {
  const common = { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true as const };
  switch (titleId) {
    case 'title_3am_demon':
      return <svg {...common}><path d="M9 1a5.5 5.5 0 1 0 5 8A4.5 4.5 0 0 1 9 1z" fill="#C89B3C" /><circle cx="12.5" cy="3.5" r="0.9" fill="#F2EFE9" /></svg>;
    case 'title_works_on_my_machine':
      return <svg {...common}><path d="M2 5l3 3 5-5" fill="none" stroke="#1E5C5E" strokeWidth="1.6" strokeLinecap="round" /><g fill="#1C1917"><rect x="2" y="10" width="1" height="4" /><rect x="4" y="9" width="1" height="5" /><rect x="6" y="11" width="1" height="3" /><rect x="8" y="8" width="1" height="6" /><rect x="10" y="10" width="1" height="4" /></g></svg>;
    case 'title_segfault_survivor':
      return <svg {...common}><path d="M3 3h10v10H3z" fill="none" stroke="#B8332A" strokeWidth="1.1" /><path d="M6 6l4 4M10 6l-4 4" stroke="#B8332A" strokeWidth="1" /><path d="M8 1v2M8 13v2M1 8h2M13 8h2" stroke="#1C1917" strokeWidth="0.9" /></svg>;
    case 'title_shipped_on_phone':
      return <svg {...common}><rect x="4" y="1.5" width="7" height="12" rx="1.4" fill="none" stroke="#1C1917" strokeWidth="1.1" /><path d="M6.5 11.5h2" stroke="#1C1917" strokeWidth="0.9" /><path d="M12 3l1 2 2 .5-2 .8-1 2-.8-2-2-.8 2-.5z" fill="#C89B3C" /></svg>;
    case 'title_off_by_one':
      return <svg {...common}><path d="M2 4h4v8M2 12h4" fill="none" stroke="#1C1917" strokeWidth="1.2" /><text x="7" y="12" fontSize="8" fontFamily="monospace" fill="#B8332A">+1</text></svg>;
    case 'title_edge_case_menace':
      return <svg {...common}><path d="M2 14L8 2l6 12z" fill="none" stroke="#8A6414" strokeWidth="1.2" /><path d="M8 6v4M8 12h.01" stroke="#8A6414" strokeWidth="1.3" strokeLinecap="round" /></svg>;
    case 'title_caffeine_compiler':
      return <svg {...common}><path d="M3 5h7v5a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="none" stroke="#1C1917" strokeWidth="1.1" /><path d="M10 6h1.5a1.8 1.8 0 0 1 0 3.6H10" fill="none" stroke="#1C1917" strokeWidth="1" /><path d="M5 3c0-1 .8-1 .8-2M7.5 3c0-1 .8-1 .8-2" stroke="#8A6414" strokeWidth="0.8" fill="none" /></svg>;
    case 'title_undefined_behavior':
      return <svg {...common}><text x="1" y="12" fontSize="8" fontFamily="monospace" fontWeight="700" fill="#B8332A">NaN</text><path d="M12 2l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#C89B3C" /></svg>;
    case 'title_no_docs_needed':
      return <svg {...common}><path d="M3 2h8l3 3v9H3z" fill="none" stroke="#1C1917" strokeWidth="1" /><path d="M10 11l-3-3 1-1 2 2 3-4" fill="none" stroke="#1E5C5E" strokeWidth="1.2" strokeLinecap="round" /><path d="M8 1l2 4H8z" fill="#C89B3C" /></svg>;
    case 'title_duel_ruiner':
      return <svg {...common}><path d="M2 13L13 2" stroke="#B8332A" strokeWidth="2.2" strokeLinecap="round" /><path d="M3 3l10 10" stroke="#1C1917" strokeWidth="0.8" opacity="0.6" /></svg>;
    case 'title_duel_challenger':
      return <svg {...common}><path d="M2 13L11 4M14 13L5 4" stroke="#1C1917" strokeWidth="1.2" /><path d="M11 4l2-2M5 4l-2-2" stroke="#C89B3C" strokeWidth="1.6" strokeLinecap="round" /><circle cx="8" cy="8" r="1.2" fill="#B8332A" /></svg>;
    case 'title_paper_eater':
      return <svg {...common}><path d="M2 3h11v10H2z" fill="none" stroke="#1C1917" strokeWidth="1" /><path d="M4 6h7M4 8.5h5M4 11h6" stroke="#57534E" strokeWidth="0.7" /><path d="M10 1c0 3-3 4-5 3 2 3 6 2 5-3z" fill="#8A6414" /></svg>;
    case 'title_zero_latency':
      return <svg {...common}><path d="M9 1L3 9h4l-1 6 7-9H9z" fill="#B8332A" /><rect x="1" y="1" width="14" height="14" fill="none" stroke="#B8332A" strokeWidth="0.7" opacity="0.6" /></svg>;
    case 'title_silent_killer':
      return <svg {...common}><circle cx="8" cy="8" r="4.5" fill="none" stroke="#C89B3C" strokeWidth="1" /><path d="M8 1v4M8 11v4M1 8h4M11 8h4" stroke="#C89B3C" strokeWidth="1" /><circle cx="8" cy="8" r="1.1" fill="#1C1917" /></svg>;
    case 'title_first_principles':
      return <svg {...common}><path d="M2 14L8 2l6 12zM8 5v9" fill="none" stroke="#8A6414" strokeWidth="1.1" /><circle cx="8" cy="10" r="1.4" fill="#1C1917" /></svg>;
    case 'title_founding_fossil':
      return <svg {...common}><circle cx="8" cy="8" r="6" fill="#B8332A" /><circle cx="8" cy="8" r="3.4" fill="none" stroke="#F2EFE9" strokeWidth="0.8" /><text x="8" y="10" textAnchor="middle" fontSize="4.6" fontFamily="monospace" fill="#F2EFE9">26</text></svg>;
    case 'title_touch_grass':
      return <svg {...common}><path d="M8 14V8" stroke="#1E5C5E" strokeWidth="1.2" /><path d="M8 10C4 10 4 5 7 5c1 1 1 3 1 5zM8 9c4 0 4-4 1-4-1 1-1 2-1 4z" fill="#1E5C5E" /></svg>;
    case 'title_raw_metal':
      return <svg {...common}><rect x="3" y="3" width="10" height="10" rx="1" fill="none" stroke="#8A6414" strokeWidth="1.1" /><g stroke="#8A6414" strokeWidth="0.8"><path d="M5 3v10M8 3v10M11 3v10M3 5h10M3 8h10M3 11h10" /></g></svg>;
    default:
      return <svg {...common}><circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" /></svg>;
  }
}

export function TitlePlaque({
  titleId, label, silhouette, ornamentId, onAdd, className, style, compact = false,
}: {
  titleId?: string | null;
  label?: string;
  silhouette?: string;
  ornamentId?: string;
  onAdd?: () => void;
  className?: string;
  style?: CSSProperties;
  compact?: boolean;
}) {
  if (!titleId && !label) {
    if (!onAdd) return null;
    return (
      <button type="button" className={cx('pf-plaque-ghost', className)} onClick={onAdd} style={style}>
        <span aria-hidden>+</span> Add title
      </button>
    );
  }
  const meta = titleId ? TITLE_META[titleId] : undefined;
  const resolvedLabel = label || meta?.label || 'Untitled';
  const resolvedSilhouette = silhouette || meta?.silhouette || 'sil_specimen';
  const resolvedId = ornamentId || titleId || '';
  return (
    <span className={cx('pf-plaque-wrap', compact && 'pf-plaque-compact', className)} data-silhouette={resolvedSilhouette} style={style}>
      <span className="pf-plaque-body">
        <PlaqueBackdrop silhouette={resolvedSilhouette} />
        <span className="pf-plaque-label">{resolvedLabel}</span>
      </span>
      <span className="pf-plaque-ornament" aria-hidden="true"><TitleOrnament titleId={resolvedId} /></span>
    </span>
  );
}

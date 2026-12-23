/**
 * Evolving medals: one glyph per achievement, four material tiers.
 *
 * Tier 1 pencil sketch → Tier 2 inked stamp → Tier 3 brushed brass →
 * Tier 4 obsidian prism. The tier is server-decided; this file only draws it.
 */
import type { MedalState } from './types';

function Glyph({ id, tier }: { id: string; tier: number }) {
  const stroke = tier >= 4 ? '#F2EFE9' : tier === 3 ? '#1C1917' : tier === 2 ? 'var(--pf-canvas, #FAF9F6)' : 'currentColor';
  const accent = tier >= 4 ? '#45B7B8' : tier >= 3 ? '#6B4D0E' : 'currentColor';
  switch (id) {
    case 'medal_night_owl':
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round">
          <path d="M20 34c0-9 7-16 12-16s12 7 12 16c0 8-5 13-12 13s-12-5-12-13z" />
          <path d="M24 22l4 5M40 22l-4 5" />
          <circle cx="27" cy="32" r="2.4" fill={accent} stroke="none" />
          <circle cx="37" cy="32" r="2.4" fill={accent} stroke="none" />
          <path d="M32 36l-2 3h4z" fill={accent} stroke="none" />
        </g>
      );
    case 'medal_exterminator':
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.3" strokeLinecap="round">
          <ellipse cx="32" cy="33" rx="8" ry="11" />
          <path d="M32 22V16M32 44v5M24 28l-6-4M24 36l-6 4M40 28l6-4M40 36l6 4" />
          <circle cx="32" cy="33" r="2.2" fill={accent} stroke="none" />
          <path d="M27 44c-4 3-7 3-9 6M37 44c4 3 7 3 9 6" strokeWidth="1" />
        </g>
      );
    case 'medal_duelist':
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round">
          <path d="M18 46L42 22M46 46L22 22" />
          <path d="M42 22l4-5M22 22l-4-5" stroke={accent} strokeWidth="2" />
          <circle cx="32" cy="34" r="3" fill={accent} stroke="none" />
        </g>
      );
    case 'medal_shipper':
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.3" strokeLinejoin="round">
          <path d="M18 38l28-12-14 22-4-8z" />
          <path d="M28 40l4 8" />
          <path d="M20 22h8M16 27h6" stroke={accent} strokeWidth="1" strokeDasharray="2 2" />
        </g>
      );
    case 'medal_unbreakable':
      return (
        <g>
          <path d="M32 16c7 7 11 12 11 18a11 11 0 0 1-22 0c0-6 4-11 11-18z" fill="none" stroke={stroke} strokeWidth="1.4" />
          <path d="M32 40c4-4 6-7 6-10 0-3-2-6-6-10-4 4-6 7-6 10 0 3 2 6 6 10z" fill={accent} opacity="0.85" />
        </g>
      );
    default:
      return (
        <g fill="none" stroke={stroke} strokeWidth="1.3" strokeLinejoin="round">
          <path d="M22 19h14l6 6v20H22z" />
          <path d="M36 19v6h6" />
          <path d="M32 29v8M32 41h.01" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );
  }
}

export function EvolvingMedal({ medal, size = 64, className }: { medal: MedalState; size?: number; className?: string }) {
  const tier = Math.max(1, Math.min(4, Number(medal.tier) || 1));
  const tierName = medal.tierName || (medal.tier > 0 ? `Tier ${medal.tier}` : 'Unearned');
  const label = `${medal.name} · ${tierName} · ${medal.value}${medal.nextThreshold ? ` of ${medal.nextThreshold}` : ''}`;
  return (
    <svg
      className={`pf-medal pf-medal-t${tier}${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
      {tier === 1 && (
        <>
          <circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.8" />
          <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.4" />
          <path d="M32 1v8M32 55v8M1 32h8M55 32h8" stroke="currentColor" strokeWidth="0.8" opacity="0.5" />
        </>
      )}
      {tier === 2 && (
        <>
          <circle cx="32" cy="32" r="27" fill="var(--pf-ink, #1C1917)" />
          <circle cx="32" cy="32" r="23" fill="none" stroke="var(--pf-canvas, #FAF9F6)" strokeWidth="1.1" opacity="0.75" />
          <circle cx="32" cy="32" r="19.5" fill="none" stroke="var(--pf-canvas, #FAF9F6)" strokeWidth="0.5" opacity="0.5" />
          <text x="48" y="20" fontFamily="monospace" fontSize="6" fill="var(--pf-canvas, #FAF9F6)" opacity="0.8">II</text>
        </>
      )}
      {tier === 3 && (
        <>
          <circle cx="32" cy="32" r="27" fill="url(#pf-brushed-brass)" />
          <circle cx="32" cy="32" r="23" fill="rgba(28,25,23,0.18)" />
          <circle cx="32" cy="32" r="23" fill="none" stroke="#6B4D0E" strokeWidth="0.9" />
          <g stroke="#6B4D0E" strokeWidth="0.8" opacity="0.8">
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i * Math.PI) / 6;
              return <path key={i} d={`M${32 + Math.cos(a) * 24.5} ${32 + Math.sin(a) * 24.5}L${32 + Math.cos(a) * 26.5} ${32 + Math.sin(a) * 26.5}`} />;
            })}
          </g>
          <path d="M12 20c6-8 16-12 26-10" fill="none" stroke="#FFF6D8" strokeWidth="1.4" opacity="0.5" strokeLinecap="round" />
          <circle cx="32" cy="32" r="27" fill="url(#pf-brass-brush)" opacity="0.55" />
        </>
      )}
      {tier === 4 && (
        <>
          <path d="M32 3l25 14v30L32 61 7 47V17z" fill="#141413" />
          <path d="M32 3l25 14v30L32 61 7 47V17z" fill="none" stroke="url(#pf-brushed-brass)" strokeWidth="1.2" />
          <path d="M32 8l20 12v24L32 56 12 44V20z" fill="none" stroke="#C89B3C" strokeWidth="0.5" opacity="0.7" />
          <g stroke="#2E2C28" strokeWidth="0.7" opacity="0.9">
            <path d="M32 3v58M7 17l50 30M57 17L7 47" />
          </g>
          <path d="M50 22l3 5-4 3" fill="none" stroke="#45B7B8" strokeWidth="1" opacity="0.9" />
        </>
      )}
      <g transform="translate(0 0)"><Glyph id={medal.id} tier={tier} /></g>
      {tier >= 3 && <circle cx="32" cy="32" r="27" fill="url(#pf-halftone-dot)" opacity="0.35" />}
    </svg>
  );
}

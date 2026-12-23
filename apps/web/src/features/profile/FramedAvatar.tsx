/**
 * Circular PFP frames and the evolving streak totems.
 *
 * The frame is a five-layer sandwich (back art, avatar mask, specular rim,
 * front art, corner slot) so ornaments can break outside the circle without
 * clipping the face. Three size tiers keep a 34px Topbar avatar cheap: full
 * dual-layer art at >= 64, front-only between 40 and 63, and a single crisp
 * ring below that.
 */
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../../lib/format';
import type { StreakTotemId } from './types';

export type FramedAvatarProps = {
  src?: string | null;
  faceId?: string;
  fallback?: ReactNode;
  size: number;
  frameId: string;
  streakTotem?: StreakTotemId;
  streakDays?: number;
  peakStreak?: number;
  streakFrozen?: boolean;
  cornerStampId?: string | null;
  vibeText?: string;
  interactiveCorner?: boolean;
  onAvatarClick?: () => void;
  onCornerClick?: () => void;
  className?: string;
  style?: CSSProperties;
  label?: string;
};

export type TotemTier = 1 | 2 | 3 | 4 | 5;

export function totemTier(days: number): TotemTier {
  if (days >= 100) return 5;
  if (days >= 50) return 4;
  if (days >= 21) return 3;
  if (days >= 7) return 2;
  return 1;
}

const FRAME_ACCENT: Record<string, string> = {
  frame_ink_brush: '#1C1917',
  frame_drafting_compass: '#57534E',
  frame_postage_ring: '#B8332A',
  frame_pcb_halo: '#8A6414',
  frame_wax_coronet: '#B8332A',
  frame_kintsugi_ring: '#C89B3C',
  frame_saturn_double: '#8A6414',
  frame_crt_reticle: '#45B7B8',
  frame_duel_ticket: '#C89B3C',
  frame_git_graph: '#1E5C5E',
  frame_eclipse_zero: '#C89B3C',
  frame_founding_26: '#8A6414',
  streak_totem: '#1E5C5E',
};

function frameAccent(frameId: string): string {
  return FRAME_ACCENT[frameId] || '#8A6414';
}

/* ------------------------------------------------------------------ totems */

function TotemIcon({ totem, days, frozen }: { totem: StreakTotemId; days: number; frozen?: boolean }) {
  const tier = totemTier(days);
  const accent = frozen ? '#6EA0C9' : '#C89B3C';
  if (totem === 'alchemy') {
    return (
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <circle cx="10" cy="10" r={5 + Math.min(4, tier)} fill="none" stroke="currentColor" strokeWidth="1.1"
          strokeDasharray={tier === 1 ? '4 2 2 1' : tier === 2 ? '2 1' : undefined} />
        {tier >= 2 && <><circle cx="14.5" cy="5" r="0.9" fill={accent} /><circle cx="5" cy="14" r="0.7" fill={accent} /><circle cx="15" cy="14" r="0.6" fill={accent} /></>}
        {tier >= 3 && <circle cx="10" cy="10" r="7" fill="none" stroke={accent} strokeWidth="1.3" />}
        {tier >= 4 && <path d="M5 5l3 2-2 3M15 15l-3-2 2-3" stroke={accent} strokeWidth="0.8" fill="none" />}
        {tier >= 5 && <path d="M10 1.5l1 2 2-1-1 2 2 1-2 1 1 2-2-1-1 2-1-2-2 1 1-2-2-1 2-1-1-2 2 1z" fill={accent} opacity="0.9" />}
      </svg>
    );
  }
  if (totem === 'orrery') {
    return (
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <circle cx="10" cy="10" r="2.2" fill="currentColor" />
        <ellipse cx="10" cy="10" rx={6 + Math.min(3, tier)} ry={3 + tier * 0.4} fill="none" stroke="currentColor" strokeWidth="0.9"
          strokeDasharray={tier === 1 ? '1 4' : undefined} transform="rotate(-18 10 10)" />
        {tier >= 2 && <circle cx="15.6" cy="7.4" r="1" fill={accent} />}
        {tier >= 3 && <path d="M10 2v2M10 16v2M2 10h2M16 10h2" stroke={accent} strokeWidth="1" />}
        {tier >= 4 && <ellipse cx="10" cy="10" rx="8" ry="4.4" fill="none" stroke={accent} strokeWidth="0.8" transform="rotate(28 10 10)" strokeDasharray="2 2" />}
        {tier >= 5 && <g fill={accent}><circle cx="4" cy="4" r="0.6" /><circle cx="16" cy="5" r="0.5" /><circle cx="17" cy="15" r="0.6" /></g>}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
      <path d="M10 18V9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      {tier >= 2 && <path d="M10 13c-2.5-1.5-4-3.5-3-5.5 2 0 3.5 1.5 3 5.5z" fill="currentColor" />}
      {tier >= 2 && <path d="M10 11c2-1 3.5-3 2.5-5-2 0-3 2-2.5 5z" fill="currentColor" />}
      {tier >= 3 && <><circle cx="14" cy="5" r="1.1" fill={accent} /><circle cx="6" cy="4" r="0.9" fill={accent} /></>}
      {tier >= 4 && <path d="M10 9c-3 0-5-2-6-4M10 8c3 0 5-1 6-3" stroke="currentColor" strokeWidth="1" fill="none" strokeLinecap="round" />}
      {tier >= 5 && <><path d="M4 7c2-2 5-3 6-2 1-1 4 0 6 2-1 2-4 3-6 2-2 1-5 0-6-2z" fill="currentColor" opacity="0.9" /><circle cx="16" cy="11" r="0.8" fill={accent} /><circle cx="4" cy="12" r="0.7" fill={accent} /></>}
    </svg>
  );
}

/** The always-on 20×20 totem that lives inside the streak pill. */
export function StreakTotemIcon({
  totem = 'bonsai', days = 0, frozen = false, size = 20, className,
}: { totem?: StreakTotemId; days?: number; frozen?: boolean; size?: number; className?: string }) {
  return (
    <span className={cx('pf-totem-icon', frozen && 'pf-frozen', className)} style={{ width: size, height: size }} title={frozen ? 'Streak Shield saved your run!' : `${days}-day streak`}>
      <TotemIcon totem={totem} days={days} frozen={frozen} />
    </span>
  );
}

/* ------------------------------------------------------- streak totem frame */

function TotemFrame({ totem, days, layer, frozen }: { totem: StreakTotemId; days: number; layer: 'back' | 'front'; frozen?: boolean }) {
  const tier = totemTier(days);
  const accent = frozen ? '#6EA0C9' : '#C89B3C';
  const ink = frozen ? '#6EA0C9' : '#1C1917';
  if (totem === 'bonsai') {
    return (
      <g fill="none" strokeLinecap="round">
        {layer === 'back' && tier >= 4 && <path d="M70 128c-18-8-28-24-24-42 4-16 18-24 34-22" stroke={ink} strokeWidth="2.2" opacity="0.7" />}
        {layer === 'back' && tier >= 5 && <path d="M46 62c-10-6-12-18-4-26" stroke={ink} strokeWidth="1.5" opacity="0.5" />}
        {layer === 'front' && (
          <>
            <path d="M70 126c0-10-2-20-6-28" stroke={ink} strokeWidth={tier >= 4 ? 2.6 : 1.8} />
            {tier >= 2 && <path d="M70 126c6-8 9-20 6-30" stroke={ink} strokeWidth="1.4" opacity="0.8" />}
            {tier >= 2 && <path d="M72 104c-8-2-14-8-14-16 8 0 14 7 14 16z" fill={ink} opacity="0.75" />}
            {tier >= 3 && <path d="M76 92c10-4 14-12 12-22-10 2-14 12-12 22z" fill={ink} opacity="0.7" />}
            {tier >= 3 && <><circle cx="86" cy="72" r="2.2" fill={accent} /><circle cx="58" cy="90" r="1.7" fill={accent} /><circle cx="80" cy="106" r="1.5" fill={accent} /></>}
            {tier >= 4 && <path d="M64 98c-10-2-18-10-20-20M78 88c8-6 12-14 10-24" stroke={ink} strokeWidth="1.6" />}
            {tier >= 5 && <path d="M44 70c8-10 20-12 28-6 8-6 20-4 26 6-6 10-18 12-26 6-8 6-20 4-28-6z" fill={ink} opacity="0.85" />}
            {tier >= 5 && <><ellipse cx="90" cy="84" rx="2" ry="1" fill={accent} transform="rotate(24 90 84)" /><ellipse cx="50" cy="82" rx="1.8" ry="0.9" fill={accent} transform="rotate(-18 50 82)" /></>}
          </>
        )}
      </g>
    );
  }
  if (totem === 'alchemy') {
    return (
      <g fill="none">
        {layer === 'back' && tier >= 4 && <circle cx="70" cy="70" r="65" stroke={accent} strokeWidth="1" strokeDasharray="3 6" opacity="0.7" />}
        {layer === 'front' && (
          <>
            <circle cx="70" cy="70" r="64" stroke={ink} strokeWidth={tier >= 3 ? 3 : 1.4}
              strokeDasharray={tier === 1 ? '4 2 2 1' : tier === 2 ? '7 3 2 2' : undefined}
              opacity={tier >= 3 ? 0.95 : 0.65} />
            {tier >= 2 && <g fill={accent}><circle cx="112" cy="34" r="1.8" /><circle cx="28" cy="98" r="1.4" /><circle cx="104" cy="104" r="1.2" /></g>}
            {tier >= 3 && <circle cx="70" cy="70" r="59" stroke="url(#pf-brushed-brass)" strokeWidth="1.6" />}
            {tier >= 4 && <path d="M38 38l8 8-4 6M104 100l-8-8 4-6M42 104l8-8-6-5" stroke={accent} strokeWidth="1.3" />}
            {tier >= 5 && <path d="M70 5l4 10 10-6-4 10 10 4-10 4 4 10-10-6-4 10-4-10-10 6 4-10-10-4 10-4-4-10 10 6z" fill={accent} opacity="0.85" />}
          </>
        )}
      </g>
    );
  }
  return (
    <g fill="none">
      {layer === 'back' && tier >= 4 && <ellipse cx="70" cy="70" rx="64" ry="24" stroke={accent} strokeWidth="1.4" transform="rotate(-28 70 70)" strokeDasharray="4 3" />}
      {layer === 'front' && (
        <>
          <circle cx="70" cy="70" r="62" stroke={ink} strokeWidth="1.2" strokeDasharray={tier === 1 ? '1 5' : undefined} opacity="0.8" />
          {tier >= 2 && <circle cx="116" cy="38" r="3" fill={accent} />}
          {tier >= 3 && <><path d="M70 4v8M70 128v8M4 70h8M128 70h8" stroke={accent} strokeWidth="1.2" /><circle cx="70" cy="70" r="66" stroke={accent} strokeWidth="0.8" strokeDasharray="2 4" /></>}
          {tier >= 4 && <ellipse cx="70" cy="70" rx="60" ry="20" stroke="url(#pf-brushed-brass)" strokeWidth="1.1" transform="rotate(22 70 70)" />}
          {tier >= 5 && <g stroke={accent} strokeWidth="0.8" opacity="0.9"><path d="M70 0v10M70 130v10M0 70h10M130 70h10M22 22l7 7M118 118l-7-7M118 22l-7 7M22 118l7-7" /></g>}
        </>
      )}
    </g>
  );
}

/* -------------------------------------------------------------- frame art */

function FrameArt({ id, layer, totem, days, frozen }: { id: string; layer: 'back' | 'front'; totem: StreakTotemId; days: number; frozen?: boolean }) {
  if (id === 'streak_totem') return <TotemFrame totem={totem} days={days} layer={layer} frozen={frozen} />;
  const brass = 'url(#pf-brushed-brass)';
  switch (id) {
    case 'frame_ink_brush':
      return layer === 'back' ? (
        <g fill="none" stroke="#1C1917" opacity="0.14"><path d="M24 84c2-28 24-48 50-50" strokeWidth="7" strokeLinecap="round" /></g>
      ) : (
        <g fill="none" stroke="#1C1917" strokeLinecap="round">
          <path d="M18 92c-4-22 8-44 28-54" strokeWidth="5.2" opacity="0.92" />
          <path d="M50 36c20-8 44-2 56 14" strokeWidth="4.4" opacity="0.92" />
          <path d="M110 54c6 12 8 26 2 38" strokeWidth="5" opacity="0.9" />
          <path d="M106 96c-8 10-20 16-32 17" strokeWidth="3.6" opacity="0.85" />
          <g fill="#1C1917" stroke="none"><circle cx="118" cy="30" r="2.6" /><circle cx="124" cy="38" r="1.6" /><circle cx="113" cy="22" r="1.2" /></g>
        </g>
      );
    case 'frame_drafting_compass':
      return layer === 'back' ? (
        <g stroke="#57534E" opacity="0.3" strokeDasharray="1 4"><circle cx="70" cy="70" r="66" fill="none" /><path d="M70 2v8M70 130v8M2 70h8M130 70h8" /></g>
      ) : (
        <g fill="none" stroke="#57534E">
          <circle cx="70" cy="70" r="60" strokeWidth="1.1" />
          <circle cx="70" cy="70" r="55.5" strokeWidth="0.5" opacity="0.7" />
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i * Math.PI) / 12;
            const inner = i % 6 === 0 ? 53 : 56;
            return <path key={i} d={`M${70 + Math.cos(a) * inner} ${70 + Math.sin(a) * inner}L${70 + Math.cos(a) * 60} ${70 + Math.sin(a) * 60}`} strokeWidth={i % 6 === 0 ? 1.1 : 0.6} opacity={i % 6 === 0 ? 0.9 : 0.5} />;
          })}
          {[0, 90, 180, 270].map((deg) => {
            const a = (deg * Math.PI) / 180;
            return <circle key={deg} cx={70 + Math.cos(a) * 60} cy={70 + Math.sin(a) * 60} r="1.7" fill="#FAF9F6" stroke="#57534E" strokeWidth="0.9" />;
          })}
          <path d="M70 8l3 10-3 4-3-4z" fill="#8A6414" stroke="none" />
          <path d="M70 8v10" strokeWidth="0.8" />
        </g>
      );
    case 'frame_postage_ring':
      return layer === 'back' ? (
        <circle cx="70" cy="70" r="61" fill="none" stroke="#B8332A" strokeWidth="7" strokeDasharray="1 5.6" strokeLinecap="round" opacity="0.9" />
      ) : (
        <g fill="none" stroke="#B8332A">
          <circle cx="70" cy="70" r="56" strokeWidth="0.7" opacity="0.8" />
          <circle cx="70" cy="70" r="65" strokeWidth="0.5" opacity="0.5" />
          <g strokeWidth="0.9" opacity="0.75">
            <path d="M104 44c10 2 16 6 20 10" />
            <path d="M100 52c10 2 18 6 24 10" />
            <path d="M106 60c8 2 14 5 18 9" />
          </g>
          <circle cx="118" cy="52" r="7" strokeWidth="0.8" opacity="0.7" />
          <text x="114" y="54" fontSize="4.5" fill="#B8332A" stroke="none" fontFamily="monospace">AIR</text>
        </g>
      );
    case 'frame_pcb_halo':
      return layer === 'back' ? (
        <circle cx="70" cy="70" r="61" fill="none" stroke="#1E1D1B" strokeWidth="9" opacity="0.55" />
      ) : (
        <g fill="none" stroke="#8A6414" strokeWidth="1.2">
          <path d="M18 54h14l10 10v18l8 8" opacity="0.85" />
          <path d="M122 58h-12l-9 9v22l-7 7" opacity="0.85" />
          <path d="M52 14v12l9 9h16l9 9" opacity="0.8" />
          <path d="M60 126v-12l10-10h16l8-8" opacity="0.8" />
          <path d="M24 88h10l8 8v14" opacity="0.7" strokeDasharray="8 6" className="pf-pcb-pulse" />
          <g fill="#FAF9F6" stroke="#8A6414" strokeWidth="1"><circle cx="42" cy="54" r="2.5" /><circle cx="94" cy="22" r="2.5" /><circle cx="121" cy="89" r="2.5" /><circle cx="78" cy="116" r="2.5" /></g>
        </g>
      );
    case 'frame_wax_coronet':
      return layer === 'back' ? (
        <path d="M98 106l18 6-6 14-14-8z" fill="#B8332A" opacity="0.8" />
      ) : (
        <g>
          <path
            d="M70 8c10 0 15 8 22 11s17 2 20 11 2 16 6 23-6 14-9 21 0 17-8 21-15 1-22 5-14 8-21 4-12-10-19-13-17-3-19-12 2-15-1-22-9-13-4-21 12-9 16-16 5-15 13-18 12-2 16-5z"
            fill="#B8332A" stroke="#7A1E18" strokeWidth="0.8"
          />
          <path d="M38 52c6-16 20-26 36-28" fill="none" stroke="#E05A4E" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
          <path d="M100 94c-6 12-18 18-30 18" fill="none" stroke="#6B1410" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          <circle cx="70" cy="70" r="49" fill="none" stroke="#C89B3C" strokeWidth="0.7" strokeDasharray="2 2" opacity="0.7" />
        </g>
      );
    case 'frame_kintsugi_ring':
      return layer === 'back' ? (
        <circle cx="71" cy="72" r="62" fill="none" stroke="#0E0E0E" strokeWidth="6" opacity="0.18" />
      ) : (
        <g fill="none">
          <circle cx="70" cy="70" r="61" stroke="#1E1D1B" strokeWidth="7" />
          <circle cx="70" cy="70" r="64.4" stroke="#57534E" strokeWidth="0.8" opacity="0.6" />
          <g stroke="#C89B3C" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M30 50l6 5-3 7 8 4-4 8" />
            <path d="M104 32l-5 8 6 5-3 8" />
            <path d="M96 108l-7-6 3-8-8-5" />
            <path d="M44 106l5-7-5-6 4-6" />
          </g>
          <path d="M120 88l6 4-2 6 7 3" stroke="#C89B3C" strokeWidth="0.9" opacity="0.8" />
          <path d="M22 78l-5 4 2 5" stroke="#C89B3C" strokeWidth="0.8" opacity="0.7" />
        </g>
      );
    case 'frame_saturn_double':
      return (
        <g fill="none" stroke={brass} strokeWidth="2.2">
          {layer === 'back' ? (
            <path d="M12 82C20 52 44 32 70 32c12 0 22 4 30 10" />
          ) : (
            <>
              <path d="M130 58C122 88 98 108 70 108c-12 0-22-4-30-10" />
              <circle className="pf-orbit-moon" cx="112" cy="46" r="3.4" fill="#C89B3C" stroke="none" />
            </>
          )}
        </g>
      );
    case 'frame_crt_reticle':
      return layer === 'back' ? (
        <g fill="none" strokeWidth="1" opacity="0.6">
          <circle cx="69" cy="70" r="62" stroke="#45B7B8" strokeDasharray="2 6" />
          <circle cx="71" cy="70" r="62" stroke="#B8332A" strokeDasharray="2 6" strokeDashoffset="4" />
        </g>
      ) : (
        <g fill="none" stroke="#F2EFE9">
          {[45, 135, 225, 315].map((deg) => {
            const a = (deg * Math.PI) / 180;
            const x = 70 + Math.cos(a) * 62;
            const y = 70 + Math.sin(a) * 62;
            return <path key={deg} d={`M${x - 8} ${y}h6M${x} ${y}v6`} strokeWidth="1.4" opacity="0.85" />;
          })}
          <g fontFamily="monospace" fontSize="4.6" fill="#45B7B8" stroke="none" opacity="0.9">
            <text x="92" y="16">N-01</text>
            <text x="116" y="98">E-02</text>
          </g>
          <circle cx="70" cy="70" r="58" stroke="#F2EFE9" strokeWidth="0.4" strokeDasharray="1 5" opacity="0.5" />
        </g>
      );
    case 'frame_duel_ticket':
      return layer === 'back' ? (
        <g fill="none" stroke={brass} strokeWidth="2" opacity="0.6"><path d="M22 54c8-16 24-28 44-30" /><path d="M118 88c-8 16-24 26-42 28" /></g>
      ) : (
        <g fill="none">
          <path d="M14 70c0-14 6-26 14-34" stroke="#C89B3C" strokeWidth="5" strokeDasharray="2 4" strokeLinecap="round" />
          <path d="M126 70c0 14-6 26-14 34" stroke="#C89B3C" strokeWidth="5" strokeDasharray="2 4" strokeLinecap="round" />
          <g stroke="#1C1917" strokeWidth="1.4">
            <path d="M62 16c4-8 12-8 16 0" />
            <path d="M64 14l12 8M76 14l-12 8" />
          </g>
          <circle cx="70" cy="12" r="2" fill="#B8332A" stroke="none" />
          <path d="M20 70h-6M120 70h6" stroke="#C89B3C" strokeWidth="1" />
        </g>
      );
    case 'frame_git_graph':
      return layer === 'back' ? (
        <path d="M40 104c-8-10-8-22 0-32" fill="none" stroke="#1E5C5E" strokeWidth="2" opacity="0.4" />
      ) : (
        <g fill="none" stroke="#1E5C5E">
          <circle cx="70" cy="70" r="60" strokeWidth="1.2" opacity="0.8" />
          {[0, 72, 144, 216, 288].map((deg, i) => {
            const a = ((deg - 90) * Math.PI) / 180;
            const x = 70 + Math.cos(a) * 60;
            const y = 70 + Math.sin(a) * 60;
            return i % 2 === 0
              ? <circle key={deg} cx={x} cy={y} r="3.2" fill="#1E5C5E" />
              : <circle key={deg} cx={x} cy={y} r="3.2" fill="#FAF9F6" strokeWidth="1.2" />;
          })}
          <path d="M106 34c10 6 14 16 12 26" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="118" cy="60" r="2.6" fill="#C89B3C" stroke="none" />
        </g>
      );
    case 'frame_eclipse_zero':
      return layer === 'back' ? (
        <g>
          <circle cx="70" cy="70" r="64" fill="#0E0E0E" />
          <g stroke="#C89B3C" strokeWidth="1.2" opacity="0.55" fill="none">
            <path d="M70 6c-6-4-12-4-18-2M70 6c6-4 12-4 18-2M70 6c-2-6-6-8-10-10M70 6c2-6 6-8 10-10" />
            <path d="M52 10c-8-2-14 0-20 4M88 10c8-2 14 0 20 4" />
          </g>
        </g>
      ) : (
        <g fill="none">
          <path d="M70 12a58 58 0 0 1 0 116" stroke="#C89B3C" strokeWidth="1.8" opacity="0.9" />
          <path d="M70 12a58 58 0 0 0-40 16" stroke="#F2EFE9" strokeWidth="0.7" opacity="0.5" />
          <g fill="#F2EFE9" stroke="none"><circle cx="118" cy="34" r="1.1" /><circle cx="24" cy="44" r="0.8" /><circle cx="120" cy="104" r="0.9" /><circle cx="44" cy="122" r="0.7" /></g>
        </g>
      );
    case 'frame_founding_26':
      return layer === 'back' ? (
        <circle cx="70" cy="70" r="63" fill="none" stroke={brass} strokeWidth="9" />
      ) : (
        <g fill="none">
          <circle cx="70" cy="70" r="58" stroke="#8A6414" strokeWidth="1" />
          <circle cx="70" cy="70" r="54.4" stroke="#8A6414" strokeWidth="0.5" opacity="0.7" />
          <g fill="#8A6414" stroke="none">
            <circle cx="41.2" cy="41.2" r="2.2" /><circle cx="98.8" cy="41.2" r="2.2" /><circle cx="41.2" cy="98.8" r="2.2" /><circle cx="98.8" cy="98.8" r="2.2" />
          </g>
          <text x="70" y="124" textAnchor="middle" fontFamily="monospace" fontSize="4.6" letterSpacing="1.2" fill="#C89B3C" stroke="none">EST. 2026</text>
        </g>
      );
    default:
      return layer === 'front' ? <circle cx="70" cy="70" r="59" fill="none" stroke="#8A6414" strokeWidth="1.2" strokeDasharray="2 3" /> : null;
  }
}

function frameRatio(id: string): number {
  switch (id) {
    case 'frame_saturn_double':
    case 'frame_eclipse_zero':
    case 'streak_totem': return 1.32;
    case 'frame_ink_brush':
    case 'frame_drafting_compass':
    case 'frame_postage_ring':
    case 'frame_pcb_halo':
    case 'frame_wax_coronet':
    case 'frame_kintsugi_ring':
    case 'frame_crt_reticle':
    case 'frame_duel_ticket':
    case 'frame_git_graph':
    case 'frame_founding_26': return 1.24;
    default: return 1.28;
  }
}

function MiniRing({ frameId, size }: { frameId: string; size: number }) {
  const accent = frameAccent(frameId);
  const crest = frameId === 'streak_totem' ? <path d="M70 10l4 8 8-4-4 8 8 4-8 4 4 8-8-4-4 8-4-8-8 4 4-8-8-4 8-4-4-8 8 4z" fill={accent} transform="scale(0.46) translate(82 82)" /> : <circle cx="70" cy="12" r="4" fill={accent} />;
  return (
    <svg className="pf-frame-mini" viewBox="0 0 140 140" width={size} height={size} aria-hidden="true">
      <circle cx="70" cy="70" r="58" fill="none" stroke={accent} strokeWidth="2.4" opacity="0.9" />
      {crest}
    </svg>
  );
}

export function FramedAvatar({
  src, faceId, fallback, size, frameId, streakTotem = 'bonsai', streakDays = 0,
  peakStreak = 0, streakFrozen, cornerStampId, vibeText, interactiveCorner,
  onAvatarClick, onCornerClick, className, style, label,
}: FramedAvatarProps) {
  const ratio = frameRatio(frameId);
  const offset = (1 - ratio) * 50;
  const svgStyle: CSSProperties = { width: `${ratio * 100}%`, height: `${ratio * 100}%`, left: `${offset}%`, top: `${offset}%` };
  const full = size >= 64;
  const mid = size >= 40 && size < 64;
  const dormant = streakDays <= 1 && peakStreak >= 7;
  const tier = totemTier(streakDays);
  const avatar = (
    <div className="pf-avatar-mask">
      {src
        ? <img src={src} alt="" draggable={false} />
        : faceId
          ? <span className="pf-face-fallback" data-face={faceId}>{fallback || <span className="pf-mono">{initialsOf(label || faceId)}</span>}</span>
          : fallback || <span className="pf-mono">{initialsOf(label || 'E')}</span>}
    </div>
  );
  const avatarLayer = onAvatarClick ? (
    <button type="button" className="pf-avatar-hit" onClick={onAvatarClick} aria-label="Customize avatar">
      {avatar}
    </button>
  ) : avatar;
  const inner = (
    <>
      {full && (
        <svg className="pf-frame-back" viewBox="0 0 140 140" style={svgStyle} aria-hidden="true">
          <FrameArt id={frameId} layer="back" totem={streakTotem} days={streakDays} frozen={streakFrozen} />
        </svg>
      )}
      {avatarLayer}
      <span className="pf-avatar-rim" aria-hidden="true" />
      {size > 39 && (
        <svg className={cx('pf-frame-front', mid && 'pf-frame-mid')} viewBox="0 0 140 140" style={mid ? undefined : svgStyle} aria-hidden="true">
          <FrameArt id={frameId} layer="front" totem={streakTotem} days={streakDays} frozen={streakFrozen} />
        </svg>
      )}
      {size <= 39 && <MiniRing frameId={frameId} size={size} />}
      {cornerStampId && size >= 40 && (
        interactiveCorner
          ? <button type="button" className="pf-corner-slot" onClick={onCornerClick} aria-label={vibeText ? `Corner badge: ${vibeText}` : 'Change corner badge'}><CornerStampArt id={cornerStampId} size={size >= 64 ? 28 : 24} /></button>
          : <span className="pf-corner-slot" aria-hidden="true"><CornerStampArt id={cornerStampId} size={size >= 64 ? 28 : 24} /></span>
      )}
      {streakFrozen && size >= 40 && <span className="pf-freeze-pip" aria-label="Streak frozen" title="Streak Shield saved your run!" />}
    </>
  );
  const classes = cx(
    'pf-avatar', `pf-tier-${tier}`,
    streakFrozen && 'pf-frozen', dormant && 'pf-dormant',
    size <= 39 && 'pf-avatar-mini', className,
  );
  return (
    <span data-frame={frameId} className={classes} style={{ width: size, height: size, ...style }}>
      {inner}
    </span>
  );
}

function initialsOf(text: string): string {
  return text.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('') || 'E';
}

/* -------------------------------------------------------------- stamp art */

function CornerStampArt({ id, size = 28 }: { id: string; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 28 28', 'aria-hidden': true as const };
  switch (id) {
    case 'stamp_smile_classic':
      return <svg {...common}><circle cx="14" cy="14" r="11" fill="none" stroke="currentColor" strokeWidth="1.4" /><circle cx="10.5" cy="12" r="1.1" fill="currentColor" /><circle cx="17.5" cy="12" r="1.1" fill="currentColor" /><path d="M9.5 16.5c2.5 2.6 6.5 2.6 9 0" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>;
    case 'stamp_chai_cup':
      return <svg {...common}><path d="M7 11h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M19 12h2a2.5 2.5 0 0 1 0 5h-2" fill="none" stroke="currentColor" strokeWidth="1.2" /><path d="M11 8c0-2 1-2 1-4M14 8c0-2 1-2 1-4" stroke="currentColor" strokeWidth="1" fill="none" strokeLinecap="round" /></svg>;
    case 'stamp_lightning':
      return <svg {...common}><path d="M16 3L8 15h5l-2 10 9-13h-5z" fill="currentColor" /></svg>;
    case 'stamp_hanko_ok':
      return <svg {...common}><rect x="4.5" y="4.5" width="19" height="19" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M9 14.5l3.4 3.4L19.5 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
    case 'stamp_peeking_cat':
      return <svg {...common}><path d="M6 22V13a8 8 0 0 1 16 0v9" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M9 8l1.5-4 3 3M19 8l-1.5-4-3 3" fill="none" stroke="currentColor" strokeWidth="1.2" /><circle cx="11.5" cy="14" r="1" fill="currentColor" /><circle cx="16.5" cy="14" r="1" fill="currentColor" /><path d="M13.5 17h1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>;
    case 'stamp_skull_pixel':
      return <svg {...common}><path d="M8 12a6 6 0 0 1 12 0v5l-2 2v4h-8v-4l-2-2z" fill="none" stroke="currentColor" strokeWidth="1.3" /><rect x="10.5" y="12" width="2.4" height="2.4" fill="currentColor" /><rect x="15.1" y="12" width="2.4" height="2.4" fill="currentColor" /><path d="M12 22v-3M14 22v-3M16 22v-3" stroke="currentColor" strokeWidth="1" /></svg>;
    case 'stamp_cassette':
      return <svg {...common}><rect x="3.5" y="8" width="21" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" /><rect x="8" y="11.5" width="12" height="4" rx="1" fill="none" stroke="currentColor" strokeWidth="1" /><circle cx="10" cy="18.5" r="1.8" fill="none" stroke="currentColor" strokeWidth="1" /><circle cx="18" cy="18.5" r="1.8" fill="none" stroke="currentColor" strokeWidth="1" /><path d="M6 8l1.5-3h13L22 8" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>;
    case 'stamp_wax_dot':
      return <svg {...common}><circle cx="14" cy="14" r="8" fill="currentColor" opacity="0.85" /><circle cx="14" cy="14" r="5" fill="none" stroke="var(--pf-surface, #F4F4F2)" strokeWidth="1" /><path d="M14 10.5v7M10.5 14h7" stroke="var(--pf-surface, #F4F4F2)" strokeWidth="1.1" /></svg>;
    case 'stamp_terminal_cursor':
      return <svg {...common}><rect x="3" y="5" width="22" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M7 10l4 4-4 4M13 18h7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>;
    case 'stamp_duel_crown':
      return <svg {...common}><path d="M5 19l-1-9 5 3 5-7 5 7 5-3-1 9z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /><path d="M6 21h16" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /><circle cx="14" cy="14" r="1.2" fill="currentColor" /></svg>;
    default:
      return <svg {...common}><circle cx="14" cy="14" r="10" fill="none" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2 2" /></svg>;
  }
}

export { CornerStampArt };

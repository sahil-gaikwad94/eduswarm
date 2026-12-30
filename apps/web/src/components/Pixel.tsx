/**
 * Pix pixel stickers — the desk's sticker sheet (pixel emojis, hands,
 * reward glyphs). Artwork is vendored in `pixelArt.ts` (MIT © Aditya
 * Chaure, pixicons.xyz; subset only, so the full 592-icon registry never
 * bloats the bundle). Static color render; `animated` is accepted for API
 * compatibility and intentionally ignored — one looping sprite is charming,
 * twenty are noise.
 */
import { PIXEL_ART } from './pixelArt';
import { cx } from '../lib/format';

export type PixelProps = {
  name: string;
  size?: number;
  /** Accepted for compatibility with the upstream Pix API; color art ships. */
  variant?: string;
  animated?: boolean;
  speed?: number;
  /** Recolors monochrome (`currentColor`) layers when set. */
  color?: string;
  faceColor?: string;
  className?: string;
  label?: string;
};

export function Pixel({ name, size = 20, color, className, label }: PixelProps) {
  const art = PIXEL_ART[name] || PIXEL_ART['emoji-smile'];
  if (!art) return null;
  return (
    <span
      className={cx('pixel-icon', className)}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox={`0 0 ${art.grid} ${art.grid}`} width="100%" height="100%" shapeRendering="crispEdges" focusable="false" aria-hidden="true">
        {art.layers.map(([fill, d], i) => (
          <path key={i} fill={fill === 'currentColor' && color ? color : fill} d={d} />
        ))}
      </svg>
    </span>
  );
}

/**
 * Shared Phase 3 SVG resources, mounted once at the app shell root.
 *
 * Every id here is referenced by `url(#…)` from cosmetic renderers, so this
 * component must stay single-instance: duplicate ids make Safari resolve the
 * first (possibly unmounted) definition.
 */
export function CosmeticSvgDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true" focusable="false">
      <defs>
        <pattern id="pf-halftone-dot" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <circle cx="1.6" cy="1.6" r="0.9" fill="#C89B3C" opacity="0.22" />
        </pattern>
        <pattern id="pf-cross-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V5" stroke="#57534E" strokeWidth="0.6" opacity="0.18" />
        </pattern>
        <pattern id="pf-blueprint-grid" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M0 0H32M0 0V32" stroke="#8A6414" strokeWidth="0.4" opacity="0.08" />
          <path d="M8 0V32M16 0V32M24 0V32M0 8H32M0 16H32M0 24H32" stroke="#8A6414" strokeWidth="0.4" opacity="0.05" />
          <path d="M0 0H32M0 0V32" stroke="#8A6414" strokeWidth="0.8" opacity="0.16" />
        </pattern>
        <linearGradient id="pf-brushed-brass" x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0" stopColor="#E2C170" />
          <stop offset="0.36" stopColor="#C89B3C" />
          <stop offset="0.7" stopColor="#8A6414" />
          <stop offset="1" stopColor="#6B4D0E" />
        </linearGradient>
        <pattern id="pf-brass-brush" width="8" height="2" patternUnits="userSpaceOnUse">
          <path d="M0 1H8" stroke="#FFF6D8" strokeWidth="0.5" opacity="0.10" />
        </pattern>
        <filter id="pf-deckle-edge" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04 0.12" numOctaves="3" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <radialGradient id="pf-vignette" cx="0.5" cy="0.42" r="0.72">
          <stop offset="0.6" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
    </svg>
  );
}

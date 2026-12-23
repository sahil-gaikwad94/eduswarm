/**
 * The six living profile covers and their 9-slice frame overlays.
 *
 * Five plates stay intentionally dark in both themes so the frosted SINCE pill
 * and the monochrome PFP always pop against warm paper; the Classified Lab
 * Dossier is the one archival light-stock option. Every animation is
 * compositor-only and falls back to a static drawing under reduced motion.
 */
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useId } from 'react';
import { cx } from '../../lib/format';

export type LivingCoverStats = {
  chapters_lit?: number;
  commits_shipped?: number;
  accuracy?: number;
  peak_streak?: number;
  handle?: string;
};

const DEFAULT_COVER = 'cover_living_constellation';

function hashSeed(...parts: Array<string | number>): number {
  let hash = 2166136261 >>> 0;
  const text = parts.join('|');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------------------------------------- constellation */

function ConstellationCover({ handle, stats }: { handle: string; stats: LivingCoverStats }) {
  const chapters = Math.min(45, Math.max(0, Number(stats.chapters_lit) || 0));
  const commits = Math.min(15, Math.max(0, Number(stats.commits_shipped) || 0));
  const random = mulberry32(hashSeed(handle || 'eduswarm', 'cover_living_constellation'));
  const stars: Array<{ x: number; y: number; r: number; bright: boolean }> = [];
  const inDeadZone = (x: number, y: number) => (x < 0.34 && y > 0.62) || (x > 0.76 && y < 0.32);
  const place = (bright: boolean) => {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const x = 0.05 + random() * 0.9;
      const y = 0.1 + random() * 0.8;
      if (inDeadZone(x, y)) continue;
      if (stars.some((star) => Math.hypot(star.x - x, star.y - y) < 0.045)) continue;
      stars.push({ x, y, r: bright ? 2.1 : 0.8 + random() * 1.1, bright });
      return;
    }
  };
  for (let i = 0; i < chapters; i += 1) place(false);
  for (let i = 0; i < commits; i += 1) place(true);
  const links: Array<[number, number]> = [];
  stars.forEach((star, i) => {
    const near = stars
      .map((other, j) => ({ j, d: Math.hypot((other.x - star.x) * 900, (other.y - star.y) * 300) }))
      .filter((entry) => entry.j !== i && entry.d < 130)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    for (const entry of near) if (i < entry.j) links.push([i, entry.j]);
  });
  const empty = chapters === 0 && commits === 0;
  return (
    <svg viewBox="0 0 900 300" preserveAspectRatio="xMidYMid slice" className="pf-cover-svg" aria-hidden="true">
      <rect width="900" height="300" fill="#0E0E0E" />
      <rect width="900" height="300" fill="url(#pf-halftone-dot)" color="#F2EFE9" opacity="0.25" />
      <g className="pf-cover-rings" stroke="#C89B3C" fill="none" opacity="0.32">
        <ellipse cx="450" cy="150" rx="360" ry="118" strokeWidth="0.6" strokeDasharray="3 7" />
        <ellipse cx="450" cy="150" rx="262" ry="84" strokeWidth="0.5" strokeDasharray="1 6" transform="rotate(-9 450 150)" />
        <circle cx="450" cy="150" r="200" strokeWidth="0.4" strokeDasharray="2 9" />
      </g>
      {links.map(([a, b], i) => (
        <path
          key={i}
          d={`M${stars[a].x * 900} ${stars[a].y * 300}L${stars[b].x * 900} ${stars[b].y * 300}`}
          stroke="#F2EFE9"
          strokeWidth="0.65"
          opacity="0.28"
        />
      ))}
      {stars.map((star, i) => star.bright ? (
        <g key={i} transform={`translate(${star.x * 900} ${star.y * 300})`} fill="#C89B3C">
          <path d="M0-7L1.4-1.4 7 0 1.4 1.4 0 7-1.4 1.4-7 0-1.4-1.4z" />
          <circle r="1.2" fill="#F2EFE9" />
        </g>
      ) : (
        <circle key={i} cx={star.x * 900} cy={star.y * 300} r={star.r} fill="#F2EFE9" opacity={0.6 + (i % 4) * 0.08} />
      ))}
      {empty && (
        <>
          <g transform="translate(648 132)" fill="#C89B3C">
            <path d="M0-13L2.6-2.6 13 0 2.6 2.6 0 13-2.6 2.6-13 0-2.6-2.6z" />
            <circle r="2.4" fill="#F2EFE9" />
          </g>
          <text x="450" y="228" textAnchor="middle" fontFamily="monospace" fontSize="8.5" letterSpacing="2.4" fill="#B5B0A6" opacity="0.8">
            LIGHT YOUR FIRST CHAPTER TO GROW YOUR SKY
          </text>
        </>
      )}
      <rect width="900" height="300" fill="url(#pf-vignette)" />
    </svg>
  );
}

/* -------------------------------------------------------------- 3AM desk */

function DeskCover({ name }: { name: string }) {
  const [hour] = useState(() => new Date().getHours());
  const night = hour < 6 || hour >= 18;
  const windowSky = night ? '#101018' : '#5C7182';
  return (
    <svg viewBox="0 0 900 300" preserveAspectRatio="xMidYMid slice" className="pf-cover-svg" aria-hidden="true">
      <rect width="900" height="300" fill="#0E0E0E" />
      <rect x="330" y="0" width="570" height="300" fill="#141413" />
      {/* rain window */}
      <g>
        <rect x="356" y="34" width="196" height="126" rx="4" fill={windowSky} opacity="0.9" />
        <g stroke="#B5B0A6" strokeWidth="0.7" opacity="0.45">
          {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${366 + i * 16} ${40 + (i % 4) * 12}l-6 26`} />)}
          {Array.from({ length: 9 }, (_, i) => <path key={`b${i}`} d={`M${374 + i * 20} ${96 + (i % 3) * 9}l-5 22`} />)}
        </g>
        <path d="M356 97h196M454 34v126" stroke="#0E0E0E" strokeWidth="3" />
        {night && <circle cx="520" cy="58" r="9" fill="#F2EFE9" opacity="0.7" />}
      </g>
      {/* banker's lamp */}
      <g stroke="#F2EFE9" strokeWidth="1.2" fill="none" strokeLinecap="round">
        <path d="M622 132h34l-7-18h-20z" fill={night ? '#C89B3C' : '#57534E'} opacity="0.9" />
        <path d="M639 132v78M619 214h40" />
        {night && <path d="M628 132l-46 96h106l-46-96z" fill="#C89B3C" opacity="0.14" stroke="none" />}
      </g>
      {/* laptop */}
      <g stroke="#F2EFE9" strokeWidth="1.2" fill="none">
        <path d="M700 158l14-52h96l14 52" />
        <rect x="706" y="110" width="112" height="46" rx="2" fill="#0E0E0E" />
        <path d="M688 158h148l10 10H678z" fill="#1E1D1B" />
        <path d="M722 128h22M722 138h40" stroke="#57534E" strokeWidth="1" />
        <path d="M752 128h8" stroke="#C89B3C" strokeWidth="2" className="pf-blink" />
      </g>
      {/* mug + steam */}
      <g stroke="#F2EFE9" strokeWidth="1.2" fill="none" strokeLinecap="round">
        <path d="M812 170h34v22a10 10 0 0 1-10 10h-14a10 10 0 0 1-10-10z" />
        <path d="M846 176h6a7 7 0 0 1 0 14h-6" />
        <g className="pf-steam" stroke="#B5B0A6" strokeWidth="1" opacity="0.65">
          <path d="M822 164c-4-8 4-10 0-18" />
          <path d="M834 164c-4-8 4-10 0-18" />
        </g>
      </g>
      {/* notebooks */}
      <g stroke="#F2EFE9" strokeWidth="1" fill="none" opacity="0.85">
        <rect x="546" y="196" width="82" height="12" rx="2" />
        <rect x="552" y="184" width="82" height="12" rx="2" />
        <rect x="548" y="172" width="76" height="12" rx="2" />
        <path d="M558 178h34M558 190h26" stroke="#57534E" strokeWidth="0.8" />
      </g>
      {/* desk line + name plate */}
      <path d="M300 224h600" stroke="#57534E" strokeWidth="1" />
      <text x="330" y="262" fontFamily="monospace" fontSize="8" letterSpacing="2.6" fill="#57534E">{night ? '03:00 · STILL SHIPPING' : 'DAYLIGHT · STILL SHIPPING'}</text>
      <text x="330" y="278" fontFamily="monospace" fontSize="7" letterSpacing="1.8" fill="#57534E" opacity="0.8">@{name.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 18).toLowerCase() || 'learner'}</text>
    </svg>
  );
}

/* ------------------------------------------------------- CRT oscilloscope */

function CrtCover({ stats }: { stats: LivingCoverStats }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const freqA = 2 + ((Number(stats.peak_streak) || 0) % 4);
  const freqB = 3 + (Math.floor((Number(stats.accuracy) || 0) / 20) % 3);
  const phase = (hashSeed(String(stats.handle || 'eduswarm')) % 628) / 100;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reduced) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    let raf = 0;
    let last = 0;
    let visible = true;
    let onScreen = true;
    const draw = (time: number) => {
      raf = requestAnimationFrame(draw);
      if (!visible || !onScreen) return;
      if (time - last < 1000 / 30) return;
      last = time;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgba(14,14,14,0.28)';
      ctx.fillRect(0, 0, width, height);
      const t = time / 1000;
      ctx.beginPath();
      for (let i = 0; i <= 180; i += 1) {
        const angle = (i / 180) * Math.PI * 2;
        const x = width / 2 + (width * 0.34) * Math.sin(freqA * angle + t * 0.7 + phase);
        const y = height / 2 + (height * 0.32) * Math.sin(freqB * angle);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#4ADE80';
      ctx.shadowColor = '#4ADE80';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#F59E0B';
      ctx.globalAlpha = 0.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(draw);
    const onVisibility = () => { visible = document.visibilityState !== 'hidden'; };
    document.addEventListener('visibilitychange', onVisibility);
    let observer: IntersectionObserver | null = null;
    if (wrapRef.current && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver((entries) => { onScreen = entries[0]?.isIntersecting ?? true; }, { threshold: 0.05 });
      observer.observe(wrapRef.current);
    }
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
    };
  }, [freqA, freqB, phase, reduced]);

  const staticPath = Array.from({ length: 181 }, (_, i) => {
    const angle = (i / 180) * Math.PI * 2;
    return `${i === 0 ? 'M' : 'L'}${450 + 306 * Math.sin(freqA * angle + phase)} ${150 + 96 * Math.sin(freqB * angle)}`;
  }).join('');

  return (
    <div ref={wrapRef} className="pf-cover-crt">
      <svg viewBox="0 0 900 300" preserveAspectRatio="none" className="pf-cover-svg" aria-hidden="true">
        <rect width="900" height="300" fill="#0E0E0E" />
        <g stroke="#F2EFE9" opacity="0.08" strokeWidth="0.7">
          {Array.from({ length: 10 }, (_, i) => <path key={`v${i}`} d={`M${i * 100} 0v300`} />)}
          {Array.from({ length: 6 }, (_, i) => <path key={`h${i}`} d={`M0 ${i * 60}h900`} />)}
        </g>
        <g stroke="#F2EFE9" opacity="0.16" strokeWidth="1">
          {Array.from({ length: 10 }, (_, i) => <path key={`vt${i}`} d={`M${i * 100} 146v8`} />)}
          {Array.from({ length: 6 }, (_, i) => <path key={`ht${i}`} d={`M446 ${i * 60}h8`} />)}
        </g>
        <path d={staticPath} fill="none" stroke="#4ADE80" strokeWidth="1.4" opacity={reduced ? 0.9 : 0.25} />
        <text x="24" y="32" fontFamily="monospace" fontSize="8" letterSpacing="2" fill="#4ADE80" opacity="0.7">CH-2 · {String(freqA).padStart(2, '0')}Hz / {String(freqB).padStart(2, '0')}Hz</text>
        <text x="780" y="280" fontFamily="monospace" fontSize="7" letterSpacing="1.6" fill="#4ADE80" opacity="0.55">PHOSPHOR P7</text>
      </svg>
      {!reduced && <canvas ref={canvasRef} className="pf-cover-canvas" aria-hidden="true" />}
    </div>
  );
}

/* -------------------------------------------------------- ukiyo-e circuit */

function UkiyoeCover() {
  return (
    <svg viewBox="0 0 900 300" preserveAspectRatio="xMidYMid slice" className="pf-cover-svg" aria-hidden="true">
      <rect width="900" height="300" fill="#0E0E0E" />
      <rect width="900" height="300" fill="url(#pf-halftone-dot)" color="#6EA0C9" opacity="0.3" />
      <g fill="none" strokeLinecap="round">
        <path d="M240 300c20-70 90-110 170-96 60 10 90 44 160 40 80-4 120-48 200-30 50 12 80 44 90 86" stroke="#1A3657" strokeWidth="34" opacity="0.85" />
        <path d="M250 300c26-52 84-82 146-72 56 9 86 38 148 34 74-4 112-44 186-28 44 10 70 38 78 66" stroke="#264A73" strokeWidth="18" opacity="0.9" />
        <path d="M280 300c30-36 76-56 124-48 46 8 70 30 118 28 58-2 90-34 146-22 34 8 54 28 62 42" stroke="#6EA0C9" strokeWidth="2" />
        <g stroke="#EFEAE0" strokeWidth="1.5">
          <path d="M300 282c12-16 30-22 46-14-8 10-22 16-46 14z" />
          <path d="M420 266c14-14 32-16 46-6-10 8-24 12-46 6z" />
          <path d="M560 276c12-16 30-20 44-10-8 10-22 14-44 10z" />
          <path d="M690 258c14-12 30-12 42-2-10 8-22 10-42 2z" />
        </g>
      </g>
      {/* PCB traces emerging from the trough */}
      <g fill="none" stroke="#C89B3C" strokeWidth="1.1" opacity="0.9">
        <path d="M560 300v-34l20-20h70l18-18h46" />
        <path d="M650 300v-22l16-16h58l16-16h36" />
        <path d="M740 300v-40l-18-18h-44" opacity="0.75" />
        <path d="M560 268h44l14 14" opacity="0.7" />
        <path d="M592 226h52l18 18h40" strokeDasharray="10 8" className="pf-trace-pulse" />
        <g fill="#0E0E0E" stroke="#C89B3C" strokeWidth="1"><circle cx="714" cy="228" r="3" /><circle cx="750" cy="208" r="3" /><circle cx="790" cy="244" r="3" /><circle cx="618" cy="244" r="3" /></g>
      </g>
      <text x="770" y="282" fontFamily="monospace" fontSize="7" letterSpacing="1.8" fill="#6EA0C9" opacity="0.7">波 × TRACE</text>
    </svg>
  );
}

/* -------------------------------------------------------- redacted dossier */

function DossierCover({ handle, name }: { handle: string; name: string }) {
  const clean = (handle || name || 'learner').replace(/^@/, '').toUpperCase();
  return (
    <svg viewBox="0 0 900 300" preserveAspectRatio="xMidYMid slice" className="pf-cover-svg" aria-hidden="true">
      <rect width="900" height="300" fill="#ECEAE4" />
      <rect width="900" height="300" fill="url(#pf-blueprint-grid)" color="#1C1917" />
      <g stroke="#1C1917" fill="none" strokeWidth="0.9" opacity="0.75">
        <path d="M560 96l54-30 54 30v64l-54 30-54-30z" />
        <path d="M560 96l54 30 54-30M614 126v64" />
        <path d="M614 126l-54-30M614 126l54-30" opacity="0.4" />
        <path d="M614 126v-60M614 126l-46 27M614 126l46 27" strokeDasharray="2 3" opacity="0.5" />
        <path d="M588 96l26-15 26 15-26 15z" fill="#ECEAE4" />
      </g>
      <g fill="none" stroke="#B8332A" strokeWidth="1" opacity="0.8">
        <ellipse cx="612" cy="126" rx="86" ry="52" transform="rotate(-8 612 126)" strokeDasharray="3 5" />
        <path d="M536 156c-8-10-6-22 4-28" />
      </g>
      <g fontFamily="monospace" fontSize="6.5" fill="#57534E" letterSpacing="1.2">
        <text x="536" y="176">FIG. 3 · POLYHEDRON</text>
        <text x="700" y="90">SECTION A-A</text>
        <text x="60" y="280">ARCHIVE COPY · DO NOT CIRCULATE</text>
      </g>
      <g stroke="#1C1917" strokeWidth="0.8" opacity="0.5">
        <path d="M60 60h190M60 60v14M250 60v14" />
        <path d="M60 232h140" strokeDasharray="3 4" />
      </g>
      <circle cx="760" cy="230" r="54" fill="none" stroke="#8A6414" strokeWidth="7" opacity="0.09" />
      <circle cx="760" cy="230" r="48" fill="none" stroke="#8A6414" strokeWidth="2" opacity="0.06" />
      <g transform="rotate(-7 140 190)">
        <rect x="48" y="164" width="168" height="30" fill="none" stroke="#B8332A" strokeWidth="3" opacity="0.85" />
        <text x="132" y="182" textAnchor="middle" fontFamily="monospace" fontSize="10" letterSpacing="1.4" fill="#B8332A" fontWeight="700">SUBJECT // @{clean.slice(0, 16)}</text>
        <text x="132" y="191" textAnchor="middle" fontFamily="monospace" fontSize="5.4" letterSpacing="1.8" fill="#B8332A">EYES ONLY · 2026</text>
      </g>
      <g fill="#1C1917">
        <rect x="62" y="104" width="150" height="9" />
        <rect x="62" y="120" width="104" height="9" />
        <rect x="174" y="120" width="58" height="9" opacity="0.75" />
        <rect x="62" y="136" width="128" height="9" />
      </g>
      <g fill="#F2EFE9" fontFamily="monospace" fontSize="5.5" letterSpacing="0.8">
        <text x="70" y="111">REDACTED FIELD / 01</text>
        <text x="70" y="127">REDACTED / 02</text>
      </g>
    </svg>
  );
}

/* ----------------------------------------------------------- ink monolith */

function MonolithCover({ handle }: { handle: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bathId = `pf-mono-bath-${uid}`;
  const prismId = `pf-mono-prism-${uid}`;
  const random = mulberry32(hashSeed(handle || 'eduswarm', 'monolith'));
  const specks = Array.from({ length: 16 }, () => ({ x: 40 + random() * 820, y: 30 + random() * 240, r: 0.6 + random() * 1.3, o: 0.4 + random() * 0.5 }));
  return (
    <svg viewBox="0 0 900 300" preserveAspectRatio="xMidYMid slice" className="pf-cover-svg" aria-hidden="true">
      <defs>
        <linearGradient id={bathId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0E0E0E" />
          <stop offset="0.55" stopColor="#111816" />
          <stop offset="1" stopColor="#0A1414" />
        </linearGradient>
        <linearGradient id={prismId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2E2C28" />
          <stop offset="0.5" stopColor="#141413" />
          <stop offset="1" stopColor="#0A0A09" />
        </linearGradient>
      </defs>
      <rect width="900" height="300" fill={`url(#${bathId})`} />
      <g stroke="#45B7B8" fill="none" opacity="0.2">
        <ellipse cx="450" cy="230" rx="280" ry="36" strokeWidth="0.7" />
        <ellipse cx="450" cy="230" rx="200" ry="24" strokeWidth="0.6" />
        <ellipse cx="450" cy="230" rx="120" ry="14" strokeWidth="0.5" />
      </g>
      <g className="pf-monolith-bob">
        <path d="M432 78l70 34-40 96-70-34z" fill={`url(#${prismId})`} stroke="#3A3833" strokeWidth="0.8" />
        <path d="M432 78l70 34-16 8-70-34z" fill="#45423B" opacity="0.9" />
        <path d="M502 112l-40 96-14-6 40-96z" fill="#0A0A09" opacity="0.85" />
        <path d="M432 78l-70 34 70 34" fill="none" stroke="#45B7B8" strokeWidth="0.7" opacity="0.5" />
      </g>
      {specks.map((speck, i) => <circle key={i} cx={speck.x} cy={speck.y} r={speck.r} fill="#45B7B8" opacity={speck.o} />)}
      <rect width="900" height="300" fill="url(#pf-vignette)" />
    </svg>
  );
}

/* ---------------------------------------------------------------- covers */

export function LivingCover({
  id, name, handle, stats, className, frameId,
}: {
  id?: string | null;
  name: string;
  handle?: string;
  stats?: LivingCoverStats;
  className?: string;
  frameId?: string | null;
}) {
  const coverId = id || DEFAULT_COVER;
  const resolvedStats = stats || {};
  return (
    <div className={cx('pf-cover', `pf-cover-${coverId.replace(/^cover_/, '')}`, className)}>
      {coverId === 'cover_3am_desk' && <DeskCover name={name} />}
      {coverId === 'cover_crt_oscilloscope' && <CrtCover stats={resolvedStats} />}
      {coverId === 'cover_ukiyoe_circuit' && <UkiyoeCover />}
      {coverId === 'cover_redacted_dossier' && <DossierCover handle={handle || ''} name={name} />}
      {coverId === 'cover_ink_monolith' && <MonolithCover handle={handle || name} />}
      {coverId !== 'cover_3am_desk' && coverId !== 'cover_crt_oscilloscope' && coverId !== 'cover_ukiyoe_circuit' && coverId !== 'cover_redacted_dossier' && coverId !== 'cover_ink_monolith' && (
        <ConstellationCover handle={handle || name} stats={resolvedStats} />
      )}
      {frameId && <CoverFrame id={frameId} />}
    </div>
  );
}

/* ----------------------------------------------------------- cover frames */

export function CoverFrame({ id }: { id: string }) {
  if (!id || id === 'cframe_none') return null;
  const accent = id === 'cframe_blueprint' ? '#F2EFE9' : id === 'cframe_cracked_obsidian' ? '#C89B3C' : '#C89B3C';
  const corner = (() => {
    switch (id) {
      case 'cframe_exlibris':
        return <><path d="M2 26V2h24" strokeWidth="2" /><path d="M7 26V7h19" strokeWidth="0.75" /><path d="M7 7l7 7-7 7-7-7z" fill="currentColor" stroke="none" opacity="0.85" /></>;
      case 'cframe_press_proof':
        return <><circle cx="14" cy="14" r="6" strokeWidth="0.9" /><circle cx="14" cy="14" r="2.4" fill="currentColor" stroke="none" /><path d="M14 2v7M14 19v7M2 14h7M19 14h7" strokeWidth="0.7" /></>;
      case 'cframe_taped_deckle':
        return <><path d="M2 26V2h24" strokeWidth="0.8" filter="url(#pf-deckle-edge)" opacity="0.8" /><rect className="pf-cframe-tape" x="2" y="4" width="22" height="7" fill="currentColor" opacity="0.22" transform="rotate(-14 13 7)" /><path d="M2 26V2" strokeWidth="0.5" opacity="0.5" /></>;
      case 'cframe_filmstrip':
        return <><rect x="0" y="0" width="28" height="9" fill="currentColor" opacity="0.9" /><g fill="var(--pf-surface, #F4F4F2)"><rect x="3" y="3" width="4" height="3" /><rect x="11" y="3" width="4" height="3" /><rect x="19" y="3" width="4" height="3" /></g></>;
      case 'cframe_cracked_obsidian':
        return <><path d="M2 26V2h24" strokeWidth="1" /><path d="M2 14l8-4 5 6 7-3 6 5" strokeWidth="1.2" /><path d="M8 2l3 7 6-2" strokeWidth="0.8" opacity="0.7" /></>;
      default:
        return <><path d="M2 26V2h24" strokeWidth="1" opacity="0.7" /><path d="M8 2v4M2 8h4" strokeWidth="1" /><circle cx="2" cy="2" r="1.4" fill="currentColor" stroke="none" /></>;
    }
  })();
  return (
    <span className={cx('pf-cover-frame', `pf-${id}`)} style={{ color: accent }} aria-hidden="true">
      <svg className="pf-cframe-corner tl" viewBox="0 0 28 28" width="28" height="28">{corner}</svg>
      <svg className="pf-cframe-corner tr" viewBox="0 0 28 28" width="28" height="28">{corner}</svg>
      <svg className="pf-cframe-corner bl" viewBox="0 0 28 28" width="28" height="28">{corner}</svg>
      <svg className="pf-cframe-corner br" viewBox="0 0 28 28" width="28" height="28">{corner}</svg>
      <span className="pf-cframe-edge top" />
      <span className="pf-cframe-edge bottom" />
      <span className="pf-cframe-edge left" />
      <span className="pf-cframe-edge right" />
      {id === 'cframe_filmstrip' && (
        <>
          <span className="pf-cframe-strip top" aria-hidden />
          <span className="pf-cframe-strip bottom" aria-hidden />
        </>
      )}
      {id === 'cframe_press_proof' && (
        <span className="pf-cframe-cmyk" aria-hidden>
          <i style={{ background: '#22A7C8' }} /><i style={{ background: '#D63384' }} /><i style={{ background: '#E8C21A' }} /><i style={{ background: '#111' }} />
        </span>
      )}
      {id === 'cframe_filmstrip' && <span className="pf-cframe-code">▸ 01A ISO 400</span>}
      {id === 'cframe_blueprint' && <span className="pf-cframe-code">FIG. 01</span>}
    </span>
  );
}

/**
 * 1080×1350 (2×) canvas share card for a profile.
 *
 * Inline SVG cannot resolve CSS custom properties once serialized, so the
 * drawing reads concrete hex values from `themeTokens.ts`. The cover motif,
 * frame crest and title silhouette mirror the DOM cosmetics; fonts are awaited
 * first so the exported card matches what the reader sees.
 */
import { API } from '../../lib/api';
import { getResolvedProfileTokens, type ProfileTheme } from './themeTokens';

export type ProfileCardInput = {
  name: string;
  handle?: string;
  titleLabel?: string | null;
  titleId?: string | null;
  titleSilhouette?: string | null;
  frameId?: string;
  frameAccent?: string;
  coverId?: string;
  coverAccent?: string;
  streak?: number;
  sparks?: number;
  stats: Array<{ label: string; value: string }>;
  avatarUrl?: string | null;
  theme?: ProfileTheme;
};

const W = 1080;
const H = 1350;
const S = 2;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function proxyUrl(raw: string): string {
  if (!raw || raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
  return `${API}/api/avatar-proxy?url=${encodeURIComponent(raw)}`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashText(text: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/* ------------------------------------------------------------ cover motif */

function drawCoverMotif(
  ctx: CanvasRenderingContext2D,
  id: string,
  w: number,
  bandH: number,
  accent: string,
  handle: string,
): void {
  const random = seeded(hashText(`${handle}|${id}`));
  const ink = '#F2EFE9';
  if (id === 'cover_crt_oscilloscope') {
    ctx.save();
    ctx.strokeStyle = 'rgba(242,239,233,0.10)';
    ctx.lineWidth = 0.7;
    for (let x = 0; x < w; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, bandH); ctx.stroke(); }
    for (let y = 0; y < bandH; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = '#4ADE80';
    ctx.shadowColor = '#4ADE80';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 180; i += 1) {
      const angle = (i / 180) * Math.PI * 2;
      const x = w * 0.62 + w * 0.3 * Math.sin(3 * angle + 0.7);
      const y = bandH * 0.5 + bandH * 0.34 * Math.sin(4 * angle);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (id === 'cover_ukiyoe_circuit') {
    ctx.save();
    const waves = [
      { y: bandH + 16, amp: 30, color: '#1A3657', width: 30, phase: 0 },
      { y: bandH + 2, amp: 22, color: '#264A73', width: 16, phase: 1.2 },
      { y: bandH - 10, amp: 15, color: '#6EA0C9', width: 1.6, phase: 2.1 },
    ];
    for (const wave of waves) {
      ctx.strokeStyle = wave.color;
      ctx.lineWidth = wave.width;
      ctx.beginPath();
      for (let x = w * 0.28; x <= w; x += 6) {
        const y = wave.y - Math.sin((x / w) * 7 + wave.phase) * wave.amp;
        if (x === w * 0.28) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = '#C89B3C';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.52, bandH * 0.42);
    ctx.lineTo(w * 0.62, bandH * 0.42);
    ctx.lineTo(w * 0.68, bandH * 0.58);
    ctx.lineTo(w * 0.8, bandH * 0.58);
    ctx.stroke();
    ctx.fillStyle = '#0E0E0E';
    ctx.strokeStyle = '#C89B3C';
    for (const [x, y] of [[w * 0.62, bandH * 0.42], [w * 0.8, bandH * 0.58]]) {
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (id === 'cover_3am_desk') {
    ctx.save();
    ctx.fillStyle = '#5C7182';
    ctx.fillRect(w * 0.42, 18, w * 0.2, bandH * 0.52);
    ctx.strokeStyle = 'rgba(242,239,233,0.45)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 10; i += 1) {
      const x = w * 0.43 + i * (w * 0.018);
      ctx.beginPath(); ctx.moveTo(x, 22 + (i % 4) * 10); ctx.lineTo(x - 5, 42 + (i % 4) * 10); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(200,155,60,0.16)';
    ctx.beginPath();
    ctx.moveTo(w * 0.62, bandH * 0.42);
    ctx.lineTo(w * 0.5, bandH);
    ctx.lineTo(w * 0.78, bandH);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.63, bandH * 0.42); ctx.lineTo(w * 0.66, bandH * 0.3); ctx.lineTo(w * 0.7, bandH * 0.3); ctx.lineTo(w * 0.73, bandH * 0.42);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 0.79, bandH * 0.52); ctx.lineTo(w * 0.87, bandH * 0.52); ctx.lineTo(w * 0.87, bandH * 0.7); ctx.lineTo(w * 0.79, bandH * 0.7); ctx.stroke();
    ctx.restore();
    return;
  }
  if (id === 'cover_redacted_dossier') {
    ctx.save();
    ctx.strokeStyle = 'rgba(28,25,23,0.16)';
    ctx.lineWidth = 0.6;
    for (let x = 0; x < w; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, bandH); ctx.stroke(); }
    for (let y = 0; y < bandH; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(28,25,23,0.55)';
    ctx.lineWidth = 1;
    const px = w * 0.62;
    const py = bandH * 0.48;
    ctx.beginPath();
    ctx.moveTo(px, py - 34); ctx.lineTo(px + 38, py - 14); ctx.lineTo(px + 38, py + 26); ctx.lineTo(px, py + 46); ctx.lineTo(px - 38, py + 26); ctx.lineTo(px - 38, py - 14); ctx.closePath();
    ctx.moveTo(px, py - 34); ctx.lineTo(px, py + 46);
    ctx.moveTo(px - 38, py - 14); ctx.lineTo(px + 38, py - 14);
    ctx.stroke();
    ctx.fillStyle = '#1C1917';
    ctx.fillRect(w * 0.08, 40, 120, 8);
    ctx.fillRect(w * 0.08, 56, 86, 8);
    ctx.save();
    ctx.translate(w * 0.18, bandH * 0.72);
    ctx.rotate(-0.1);
    ctx.strokeStyle = '#B8332A';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-70, -14, 140, 28);
    ctx.fillStyle = '#B8332A';
    ctx.font = '700 10px "JetBrains Mono Variable", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SUBJECT // ARCHIVE', 0, 3);
    ctx.restore();
    ctx.restore();
    return;
  }
  if (id === 'cover_ink_monolith') {
    ctx.save();
    ctx.strokeStyle = 'rgba(69,183,184,0.22)';
    ctx.lineWidth = 0.8;
    for (const rx of [120, 82, 44]) {
      ctx.beginPath(); ctx.ellipse(w * 0.62, bandH * 0.82, rx, rx * 0.14, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#1E1D1B';
    ctx.strokeStyle = '#3A3833';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * 0.6, bandH * 0.22);
    ctx.lineTo(w * 0.68, bandH * 0.38);
    ctx.lineTo(w * 0.64, bandH * 0.8);
    ctx.lineTo(w * 0.56, bandH * 0.64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#45B7B8';
    for (let i = 0; i < 16; i += 1) {
      ctx.globalAlpha = 0.3 + random() * 0.55;
      ctx.beginPath(); ctx.arc(w * 0.4 + random() * w * 0.55, 10 + random() * (bandH - 14), 0.7 + random() * 1.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    return;
  }
  // Default: the living constellation, seeded and data-shaped.
  ctx.save();
  ctx.strokeStyle = 'rgba(200,155,60,0.3)';
  ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.ellipse(w * 0.62, bandH * 0.55, w * 0.28, bandH * 0.34, -0.12, 0, Math.PI * 2); ctx.stroke();
  const stars: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 42; i += 1) {
    const x = 24 + random() * (w - 48);
    const y = 12 + random() * (bandH - 24);
    stars.push({ x, y });
  }
  for (const star of stars) {
    ctx.fillStyle = isBeacon(star) ? '#C89B3C' : ink;
    ctx.globalAlpha = 0.35 + random() * 0.6;
    ctx.beginPath(); ctx.arc(star.x, star.y, random() > 0.85 ? 1.9 : 0.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = ink;
  for (let i = 1; i < stars.length; i += 1) {
    if (Math.hypot(stars[i].x - stars[i - 1].x, stars[i].y - stars[i - 1].y) > 120) continue;
    ctx.beginPath(); ctx.moveTo(stars[i - 1].x, stars[i - 1].y); ctx.lineTo(stars[i].x, stars[i].y); ctx.stroke();
  }
  ctx.restore();
}

// Tiny deterministic predicate so the constellation mixes bright beacons.
function isBeacon(star: { x: number; y: number }): boolean {
  return Math.round(star.x + star.y) % 7 === 0;
}

/* ------------------------------------------------------------- title plaque */

function drawPlaque(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  silhouette: string,
  ink: string,
  paper: string,
  brass: string,
  vermilion: string,
): number {
  ctx.save();
  ctx.font = '700 11px "JetBrains Mono Variable", monospace';
  const text = label.toUpperCase();
  const textW = ctx.measureText(text).width;
  const height = 24;
  const width = Math.min(240, textW + 24);
  const top = y;
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;

  if (silhouette === 'sil_receipt') {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + width, top);
    ctx.lineTo(x + width, top + height - 5);
    const teeth = 10;
    for (let i = teeth; i >= 0; i -= 1) {
      const px = x + (width * i) / teeth;
      ctx.lineTo(px - width / teeth / 2, top + height);
      ctx.lineTo(px - width / teeth, top + height - 5);
    }
    ctx.closePath();
    ctx.fill();
  } else if (silhouette === 'sil_ticket') {
    roundRect(ctx, x, top, width, height, 4);
    ctx.fill();
    ctx.fillStyle = paper;
    ctx.beginPath(); ctx.arc(x, top + height / 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + width, top + height / 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
  } else if (silhouette === 'sil_glitch_bite') {
    ctx.beginPath();
    ctx.moveTo(x, top); ctx.lineTo(x + width, top); ctx.lineTo(x + width, top + 7); ctx.lineTo(x + width - 6, top + 7); ctx.lineTo(x + width - 6, top + 13); ctx.lineTo(x + width, top + 13); ctx.lineTo(x + width, top + height); ctx.lineTo(x + 8, top + height); ctx.lineTo(x + 8, top + height - 6); ctx.lineTo(x, top + height - 6); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = vermilion;
    ctx.fillRect(x, top, 4, height - 6);
  } else if (silhouette === 'sil_dog_ear') {
    ctx.beginPath();
    ctx.moveTo(x, top); ctx.lineTo(x + width - 10, top); ctx.lineTo(x + width, top + 10); ctx.lineTo(x + width, top + height); ctx.lineTo(x, top + height); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = paper;
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.moveTo(x + width - 10, top); ctx.lineTo(x + width, top + 10); ctx.lineTo(x + width - 10, top + 10); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  } else if (silhouette === 'sil_wax_ribbon') {
    ctx.fillRect(x + 8, top + 2, width - 8, height - 4);
    ctx.beginPath(); ctx.moveTo(x + width, top + 2); ctx.lineTo(x + width + 8, top + height / 2); ctx.lineTo(x + width, top + height - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = vermilion;
    ctx.beginPath(); ctx.arc(x + 6, top + height / 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
  } else if (silhouette === 'sil_specimen') {
    ctx.fillRect(x, top, width, height);
    ctx.fillStyle = paper;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x + 8, top + 8, width - 30, 0.7);
    ctx.fillRect(x + 8, top + 13, width - 44, 0.7);
    ctx.globalAlpha = 1;
    ctx.fillStyle = brass;
    ctx.beginPath(); ctx.arc(x + 6, top + 6, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + width - 6, top + 6, 1.6, 0, Math.PI * 2); ctx.fill();
  } else if (silhouette === 'sil_hanko') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x + 1, top + 1, width - 2, height - 2);
    ctx.lineWidth = 0.7;
    ctx.strokeRect(x + 5, top + 5, width - 10, height - 10);
  } else if (silhouette === 'sil_redacted') {
    ctx.translate(x + width / 2, top + height / 2);
    ctx.rotate(-0.014);
    ctx.translate(-(x + width / 2), -(top + height / 2));
    ctx.fillRect(x, top, width, height);
    ctx.strokeStyle = paper;
    ctx.globalAlpha = 0.22;
    for (let i = x; i < x + width; i += 5) { ctx.beginPath(); ctx.moveTo(i, top); ctx.lineTo(i + 6, top + height); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } else {
    ctx.fillRect(x, top, width, height);
  }

  ctx.fillStyle = silhouette === 'sil_hanko' ? ink : paper;
  ctx.font = '700 11px "JetBrains Mono Variable", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 11, top + height / 2 + 0.5, width - 20);
  ctx.restore();
  return width;
}

/* ------------------------------------------------------------------ render */

export async function renderProfileCard(input: ProfileCardInput): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  try { await document.fonts?.ready; } catch { /* fonts are best effort */ }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const theme = input.theme || 'light';
  const tokens = getResolvedProfileTokens(theme);
  const ink = tokens['--pf-ink'];
  const ink2 = tokens['--pf-ink-2'];
  const brass = tokens['--pf-brass'];
  const rule = tokens['--pf-rule'];
  const surface = tokens['--pf-surface'];
  const canvasBg = tokens['--pf-canvas'];
  const vermilion = tokens['--pf-vermilion'];
  const accent = input.frameAccent || brass;
  const coverId = input.coverId || 'cover_living_constellation';
  const coverAccent = input.coverAccent || (coverId === 'cover_redacted_dossier' ? '#ECEAE4' : '#0E0E0E');

  ctx.scale(S, S);
  const w = W / S;
  const h = H / S;

  // Paper ground.
  ctx.fillStyle = canvasBg;
  ctx.fillRect(0, 0, w, h);

  // Cover plate.
  const bandH = 178;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, bandH);
  ctx.clip();
  ctx.fillStyle = coverAccent;
  ctx.fillRect(0, 0, w, bandH);
  drawCoverMotif(ctx, coverId, w, bandH, accent, input.handle || input.name);
  ctx.restore();
  // Bottom hairline of the plate.
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, bandH); ctx.lineTo(w, bandH); ctx.stroke();

  // Avatar medallion.
  const ax = 58;
  const ay = 152;
  const ar = 46;
  const avatarSrc = input.avatarUrl ? proxyUrl(input.avatarUrl) : '';
  const image = avatarSrc ? await loadImage(avatarSrc) : null;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.clip();
  if (image) {
    const scale = Math.max((ar * 2) / image.width, (ar * 2) / image.height);
    ctx.drawImage(image, ax - (image.width * scale) / 2, ay - (image.height * scale) / 2, image.width * scale, image.height * scale);
  } else {
    ctx.fillStyle = ink;
    ctx.font = '700 34px "Bricolage Grotesque Variable", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((input.name || 'E').trim().slice(0, 1).toUpperCase(), ax, ay + 2);
  }
  ctx.restore();

  // Frame sandwich: outer accent, paper cutout, specular hairline, crest.
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(ax, ay, ar + 4, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = canvasBg;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ax, ay, ar + 6.4, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = rule;
  ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.arc(ax, ay, ar + 8, 0, Math.PI * 2); ctx.stroke();
  if (input.frameId === 'streak_totem' || input.frameId === 'frame_saturn_double') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(ax, ay, ar + 10, (ar + 10) * 0.34, -0.42, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = accent;
  ctx.save();
  ctx.translate(ax + Math.cos(-0.85) * (ar + 5), ay + Math.sin(-0.85) * (ar + 5));
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
  ctx.restore();

  // Identity.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink;
  ctx.font = '700 34px "Bricolage Grotesque Variable", system-ui, sans-serif';
  ctx.fillText((input.name || 'Learner').slice(0, 24), 124, 150);
  ctx.fillStyle = ink2;
  ctx.font = '600 14px "JetBrains Mono Variable", monospace';
  ctx.fillText(`@${(input.handle || 'learner').replace(/^@/, '')}`, 124, 172);
  if (input.titleLabel) {
    drawPlaque(ctx, 124, 184, input.titleLabel, input.titleSilhouette || 'sil_specimen', ink, canvasBg, brass, vermilion);
  }

  // Chips.
  let chipX = 58;
  const chipY = 228;
  const chip = (text: string) => {
    ctx.font = '700 12px "JetBrains Mono Variable", monospace';
    const cw = ctx.measureText(text).width + 22;
    ctx.fillStyle = surface;
    roundRect(ctx, chipX, chipY, cw, 26, 13);
    ctx.fill();
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.fillText(text, chipX + 11, chipY + 17);
    chipX += cw + 8;
  };
  chip(`${input.streak || 0}-day streak`);
  if (input.sparks !== undefined) chip(`⚡ ${input.sparks}`);

  // Stats 2×2.
  const stats = (input.stats || []).slice(0, 4);
  const gridY = 282;
  const cellW = (w - 58 * 2 - 12) / 2;
  const cellH = 76;
  stats.forEach((stat, i) => {
    const x = 58 + (i % 2) * (cellW + 12);
    const y = gridY + Math.floor(i / 2) * (cellH + 12);
    ctx.fillStyle = surface;
    roundRect(ctx, x, y, cellW, cellH, 10);
    ctx.fill();
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = '700 26px "Bricolage Grotesque Variable", system-ui, sans-serif';
    ctx.fillText(stat.value, x + 14, y + 34);
    ctx.fillStyle = ink2;
    ctx.font = '600 10px "JetBrains Mono Variable", monospace';
    ctx.fillText(stat.label.toUpperCase().slice(0, 22), x + 14, y + 54);
  });

  // Editorial rule + wax seal.
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(58, 478);
  ctx.lineTo(w - 58, 478);
  ctx.stroke();
  ctx.fillStyle = vermilion;
  ctx.beginPath();
  ctx.arc(w - 82, 478, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = canvasBg;
  ctx.font = '700 8px "JetBrains Mono Variable", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('EST', w - 82, 476);
  ctx.fillText('2026', w - 82, 484);

  // Footer.
  ctx.textAlign = 'left';
  ctx.fillStyle = ink;
  ctx.font = '700 15px "Bricolage Grotesque Variable", system-ui, sans-serif';
  ctx.fillText('EduSwarm', 58, 524);
  ctx.fillStyle = ink2;
  ctx.font = '400 11px "Instrument Serif", Georgia, serif';
  ctx.fillText('Learn in swarms · duel a friend in 60 seconds', 58, 542);
  ctx.textAlign = 'right';
  ctx.font = '600 9px "JetBrains Mono Variable", monospace';
  ctx.fillStyle = brass;
  ctx.fillText('EDUSWARM.APP', w - 58, 542);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export function downloadProfileCard(blob: Blob, handle: string): void {
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eduswarm-${(handle || 'profile').replace(/[^a-z0-9_-]/gi, '') || 'profile'}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch { /* download unsupported */ }
}

/** Native file share on mobile, download on desktop. Returns what happened. */
export async function shareProfileCard(input: ProfileCardInput): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await renderProfileCard(input);
  if (!blob) return 'failed';
  const file = new File([blob], `eduswarm-${(input.handle || 'profile').replace(/[^a-z0-9_-]/gi, '')}.png`, { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'My EduSwarm profile', text: `@${input.handle || 'learner'} on EduSwarm` });
      return 'shared';
    }
  } catch {
    return 'failed';
  }
  downloadProfileCard(blob, input.handle || 'profile');
  return 'downloaded';
}

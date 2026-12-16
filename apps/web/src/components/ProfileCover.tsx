/**
 * Profile cover — a printed plate, or the learner's own photograph.
 *
 * Art covers are drawn on one 900×300 field with the same paper/ink/gold
 * palette as the book jackets, so the profile reads as another edition in the
 * same series. Uploaded photos are cropped wide and re-encoded in the browser
 * before they reach `/api/me` (a 12 MP phone photo becomes ~120 KB).
 */
import type React from 'react';
import { cx } from '../lib/format';
import { monogram } from './UserAvatar';

export type ProfileCoverId =
  | 'ink' | 'sand' | 'orbit' | 'grid' | 'wave' | 'bloom' | 'type' | 'constellation';

export type ProfileCoverValue =
  | { kind: 'art'; id: ProfileCoverId }
  | { kind: 'photo'; photo: string };

export const PROFILE_COVERS: Array<{ id: ProfileCoverId; label: string }> = [
  { id: 'ink', label: 'Ink' },
  { id: 'sand', label: 'Sand' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'grid', label: 'Grid' },
  { id: 'wave', label: 'Wave' },
  { id: 'bloom', label: 'Bloom' },
  { id: 'type', label: 'Initial' },
  { id: 'constellation', label: 'Stars' },
];

const IDS = new Set<string>(PROFILE_COVERS.map((cover) => cover.id));

export function parseProfileCover(raw?: string | null): ProfileCoverValue {
  if (!raw) return { kind: 'art', id: 'ink' };
  if (raw.startsWith('photo:')) return { kind: 'photo', photo: raw.slice(6) };
  const id = raw.startsWith('art:') ? raw.slice(4) : raw;
  return IDS.has(id) ? { kind: 'art', id: id as ProfileCoverId } : { kind: 'art', id: 'ink' };
}

export function serializeProfileCover(value: ProfileCoverValue): string {
  return value.kind === 'photo' ? `photo:${value.photo}` : `art:${value.id}`;
}

/** Cover uploads are wide: 1280×480, centre-cropped, JPEG q0.8. */
const COVER_W = 1280;
const COVER_H = 480;

export function readCoverPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('That file is not an image.'));
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = COVER_W;
      canvas.height = COVER_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('The browser could not read that image.'));
        return;
      }
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#12110f';
      ctx.fillRect(0, 0, COVER_W, COVER_H);
      const scale = Math.max(COVER_W / image.width, COVER_H / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      ctx.drawImage(image, (COVER_W - width) / 2, (COVER_H - height) / 2, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That image could not be opened.'));
    };
    image.src = url;
  });
}

/* --------------------------------------------------------------- artwork */

function Art({ id, name }: { id: ProfileCoverId; name: string }) {
  const initial = monogram(name).slice(0, 1) || 'E';
  switch (id) {
    case 'sand':
      return (
        <>
          <rect width="900" height="300" fill="#e7dfc8" />
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M-20 ${78 + i * 44}c130-54 220 46 350 2s218-62 322-10 192 38 268 4`} fill="none" stroke="#171512" strokeWidth={i === 1 ? 2.6 : 1.4} opacity={i === 1 ? 0.9 : 0.4} />
          ))}
          <circle cx="760" cy="236" r="92" fill="#d9a62e" opacity="0.92" />
          <circle cx="760" cy="236" r="66" fill="none" stroke="#171512" strokeWidth="1.6" />
          <path d="M96 54l10 24 24 10-24 10-10 24-10-24-24-10 24-10z" fill="#171512" />
        </>
      );
    case 'orbit':
      return (
        <>
          <rect width="900" height="300" fill="#f1f0ea" />
          <g fill="none" stroke="#171512" strokeWidth="1.6">
            <ellipse cx="646" cy="150" rx="246" ry="76" transform="rotate(-12 646 150)" opacity="0.65" />
            <circle cx="646" cy="150" r="128" opacity="0.45" />
            <circle cx="646" cy="150" r="170" opacity="0.22" />
          </g>
          <circle cx="646" cy="150" r="62" fill="#171512" />
          <circle cx="786" cy="92" r="15" fill="#d9a62e" />
          <circle cx="440" cy="196" r="7" fill="#171512" />
          <circle cx="850" cy="220" r="5" fill="#171512" />
          <path d="M70 232h210M70 232v-18M130 232v-10M190 232v-14M250 232v-8" stroke="#171512" strokeWidth="1.6" opacity="0.5" />
        </>
      );
    case 'grid':
      return (
        <>
          <rect width="900" height="300" fill="#f4f4f2" />
          <g stroke="#171512" strokeWidth="1" opacity="0.2">
            {Array.from({ length: 16 }, (_, i) => <line key={`v${i}`} x1={i * 60} y1="0" x2={i * 60} y2="300" />)}
            {Array.from({ length: 6 }, (_, i) => <line key={`h${i}`} x1="0" y1={i * 60} x2="900" y2={i * 60} />)}
          </g>
          <rect x="606" y="62" width="172" height="172" fill="#171512" />
          <rect x="620" y="76" width="144" height="144" fill="none" stroke="#f1f0ea" strokeWidth="1.6" />
          <circle cx="692" cy="148" r="36" fill="#d9a62e" />
          <path d="M52 228h340M52 228l24-24M52 228l24 24" stroke="#171512" strokeWidth="2.4" fill="none" />
          <circle cx="52" cy="72" r="28" fill="none" stroke="#171512" strokeWidth="2" />
        </>
      );
    case 'wave':
      return (
        <>
          <rect width="900" height="300" fill="#b8c6c9" />
          <circle cx="742" cy="76" r="54" fill="#d9a62e" />
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M-20 ${146 + i * 26}c110-64 180 64 290 0s180-64 290 0 180 64 360 0`} fill="none" stroke="#171512" strokeWidth={i === 0 ? 3.2 : 1.4} opacity={i === 0 ? 0.95 : 0.42} />
          ))}
          <line x1="0" y1="146" x2="900" y2="146" stroke="#171512" strokeWidth="1.2" strokeDasharray="4 8" opacity="0.55" />
        </>
      );
    case 'bloom':
      return (
        <>
          <rect width="900" height="300" fill="#e0c3c7" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <ellipse key={angle} cx="700" cy="106" rx="32" ry="88" fill="none" stroke="#171512" strokeWidth="1.8" transform={`rotate(${angle} 700 154)`} opacity="0.78" />
          ))}
          <circle cx="700" cy="154" r="34" fill="#d9a62e" />
          <circle cx="700" cy="154" r="10" fill="#171512" />
          <path d="M700 196v82m0 0-40 26m40-26 40 26" fill="none" stroke="#171512" strokeWidth="1.8" opacity="0.6" />
          <circle cx="118" cy="88" r="9" fill="#171512" />
          <circle cx="170" cy="132" r="5" fill="#171512" opacity="0.55" />
        </>
      );
    case 'type':
      return (
        <>
          <rect width="900" height="300" fill="#e3d6ab" />
          <text x="690" y="262" textAnchor="middle" fill="#d9a62e" fontSize="330" fontFamily="var(--font-display)" fontWeight="800" letterSpacing="-0.08em" transform="translate(7 -5)">{initial}</text>
          <text x="690" y="262" textAnchor="middle" fill="#171512" fontSize="330" fontFamily="var(--font-display)" fontWeight="800" letterSpacing="-0.08em">{initial}</text>
          <line x1="54" y1="42" x2="360" y2="42" stroke="#171512" strokeWidth="2" />
          <line x1="54" y1="258" x2="360" y2="258" stroke="#171512" strokeWidth="2" />
          <text x="54" y="240" fill="#171512" fontSize="16" fontFamily="var(--font-mono)" letterSpacing="3">EDU/SWARM EDITIONS</text>
          <circle cx="54" cy="42" r="7" fill="#171512" />
        </>
      );
    case 'constellation':
      return (
        <>
          <rect width="900" height="300" fill="#12110f" />
          <g fill="none" stroke="#f1f0ea" strokeWidth="1" opacity="0.4">
            <path d="M88 208l126-88 118 34 98-88 128 102 124-38" />
            <path d="M214 120v-52m216 86 52-70m-52 70 88 92" />
            <ellipse cx="620" cy="150" rx="250" ry="94" transform="rotate(-10 620 150)" />
          </g>
          {[[88, 208], [214, 120], [332, 154], [430, 66], [558, 168], [682, 130], [470, 206], [266, 58]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i === 4 ? 7 : 3.5} fill={i === 4 ? '#d9a62e' : '#f1f0ea'} />
          ))}
          <path d="M430 24l6 15 15 6-15 6-6 15-6-15-15-6 15-6z" fill="#f1f0ea" />
        </>
      );
    default: // ink
      return (
        <>
          <rect width="900" height="300" fill="#12110f" />
          <circle cx="742" cy="148" r="162" fill="#f1f0ea" />
          <circle cx="742" cy="148" r="196" fill="none" stroke="#f1f0ea" strokeWidth="1.4" opacity="0.28" />
          <circle cx="700" cy="126" r="16" fill="#12110f" />
          <circle cx="786" cy="126" r="16" fill="#12110f" />
          <circle cx="742" cy="188" r="10" fill="#12110f" />
          <circle cx="640" cy="240" r="6" fill="#d9a62e" />
          <path d="M44 246h320M44 246v-22M104 246v-12M164 246v-16M224 246v-9" stroke="#f1f0ea" strokeWidth="1.4" opacity="0.35" />
        </>
      );
  }
}

export function ProfileCoverArt({
  value, name,
}: { value: ProfileCoverValue; name: string }) {
  if (value.kind === 'photo') {
    return (
      <span className="pcover pcover-photo">
        <img src={value.photo} alt="" />
        <span className="pcover-scrim" aria-hidden />
      </span>
    );
  }
  return (
    <span className={cx('pcover', `pcover-${value.id}`)} aria-hidden>
      <svg viewBox="0 0 900 300" preserveAspectRatio="xMidYMid slice" focusable="false">
        <Art id={value.id} name={name} />
      </svg>
      <span className="pcover-halftone" />
      <span className="pcover-grain" />
    </span>
  );
}

/** A wide preview tile for the cover sheet (same art, shorter frame). */
export function ProfileCoverPreview({ value, name, className }: {
  value: ProfileCoverValue; name: string; className?: string;
}) {
  return <span className={cx('pcover-preview', className)}><ProfileCoverArt value={value} name={name} /></span>;
}

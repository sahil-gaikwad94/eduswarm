/**
 * The learner's picture — a real photo, uploaded by them.
 *
 * Everything here is local-first: the file is cropped square and re-encoded in
 * the browser (canvas, 512 px, JPEG) before it ever reaches the profile API, so
 * a 6 MB phone photo becomes ~40 KB. Without a photo we show the learner's
 * chosen face (`face:<id>`), the egg, or finally a monogram disc.
 */
import { useRef, useState } from 'react';
import { Camera, Trash2, UserRound } from 'lucide-react';
import { cx } from '../lib/format';
import { EggArt, FaceArt, faceById } from './AvatarFaces';
import { Peep, peepIdFromAvatar } from './Peep';
import { TranshumanAvatar, transIdFromAvatar } from './Transhuman';
import { Pixel } from './Pixel';
import { PIXEL_ART } from './pixelArt';

const PIX_AVATARS = Object.keys(PIXEL_ART).filter((k) => k.startsWith('avatar-'));

/** Deterministic Pix avatar per person — the monogram is retired. */
export function pixAvatarFor(seed?: string | null): string {
  const text = seed || 'learner';
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PIX_AVATARS.length ? PIX_AVATARS[h % PIX_AVATARS.length] : 'avatar-ember';
}
import type { AvatarSpec } from '../app/types';

const MAX_PX = 512;

/** Crop to a centred square and re-encode in the browser. */
export function readPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('That file is not an image.'));
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = MAX_PX;
      canvas.height = MAX_PX;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('The browser could not read that image.'));
        return;
      }
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#fdfbf6';
      ctx.fillRect(0, 0, MAX_PX, MAX_PX);
      const scale = Math.max(MAX_PX / image.width, MAX_PX / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      ctx.drawImage(image, (MAX_PX - width) / 2, (MAX_PX - height) / 2, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That image could not be opened.'));
    };
    image.src = url;
  });
}

/** Two letters at most: "Ada Lovelace" → "AL", "cx" → "CX". */
export function monogram(name?: string): string {
  const words = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2);
  return letters.toUpperCase();
}

const MONOGRAM_TONES = ['#cfe4c0', '#f6cbb2', '#cdc1ec', '#b9d8f0', '#f4dfa2', '#b5e1d5'];

/** Stable tone per person, so the monogram keeps its colour between visits. */
function toneFor(name?: string): string {
  let hash = 0;
  for (const char of name || '') hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return MONOGRAM_TONES[hash % MONOGRAM_TONES.length];
}

export function UserAvatar({
  avatar,
  name,
  size = 34,
  className,
}: {
  avatar?: AvatarSpec;
  name?: string;
  size?: number;
  className?: string;
}) {
  if (avatar?.photo) {
    return (
      <img
        className={cx('user-avatar has-photo', className)}
        src={avatar.photo}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        alt=""
      />
    );
  }
  if (avatar?.base?.startsWith('pix:')) {
    const pixName = avatar.base.slice(4);
    if (PIXEL_ART[pixName]) {
      return (
        <span
          className={cx('user-avatar', className)}
          style={{ width: size, height: size, background: toneFor(name), display: 'grid', placeItems: 'center' }}
          aria-hidden="true"
        >
          <Pixel name={pixName} size={Math.round(size * 0.82)} />
        </span>
      );
    }
  }
  const transId = transIdFromAvatar(avatar?.base);
  if (transId) {
    return <TranshumanAvatar id={transId} size={size} crop={avatar?.crop} className={className} />;
  }
  const peepId = peepIdFromAvatar(avatar?.base);
  if (peepId) {
    return <Peep id={peepId} size={size} variant="badge" tape={false} className={className} />;
  }
  const faceId = avatar?.base?.startsWith('face:') ? avatar.base.slice(5) : undefined;
  if (faceId && faceById(faceId)) {
    return (
      <span
        className={cx('user-avatar has-face', className)}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <FaceArt id={faceId} crop />
      </span>
    );
  }
  if (avatar?.base === 'egg') {
    return (
      <span
        className={cx('user-avatar has-face', className)}
        style={{ width: size, height: size, padding: Math.round(size * 0.14) }}
        aria-hidden="true"
      >
        <EggArt />
      </span>
    );
  }
  return (
    <span
      className={cx('user-avatar', className)}
      style={{ width: size, height: size, background: toneFor(name), display: 'grid', placeItems: 'center' }}
      aria-hidden="true"
    >
      <Pixel name={pixAvatarFor(name)} size={Math.round(size * 0.82)} />
    </span>
  );
}

/**
 * <PhotoPicker> — drop a photo, or pick one. Used on the profile and in
 * onboarding; both save the same `avatar.photo` data URL.
 */
export function PhotoPicker({
  value,
  name,
  onChange,
  onError,
}: {
  value?: string;
  name?: string;
  onChange: (photo: string | undefined) => void;
  onError?: (message: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const take = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await readPhoto(file));
    } catch (error) {
      onError?.(error instanceof Error ? error.message : 'That photo could not be used.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={cx('photo-pick', over && 'over', busy && 'busy')}
      onDragOver={(event) => { event.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        void take(event.dataTransfer.files?.[0]);
      }}
    >
      <button
        type="button"
        className="photo-slot"
        onClick={() => input.current?.click()}
        aria-label={value ? 'Change your photo' : 'Upload a photo'}
      >
        {value ? <img src={value} alt="" /> : <UserRound size={34} />}
        <span className="photo-slot-badge" aria-hidden="true"><Camera size={13} /></span>
      </button>
      <div className="photo-copy">
        <b>{value ? 'Looking sharp' : 'Add your photo'}</b>
        <small>
          {busy ? 'Cropping…' : 'Drop an image here or pick a file. Cropped square and saved to your profile only.'}
        </small>
        <div className="photo-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => input.current?.click()}>
            <Camera size={15} /> {value ? 'Change photo' : 'Upload photo'}
          </button>
          {value && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(undefined)}>
              <Trash2 size={15} /> Remove
            </button>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Upload your profile picture"
        className="photo-input"
        onChange={(event) => {
          void take(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </div>
  );
}

/**
 * Portrait — the learner's face on the You page and in the topbar.
 * Uploads are cropped square and re-encoded to a 512 px JPEG in the browser
 * (the API only ever stores a small data URL).
 */
import { useRef, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { cx, initials } from '../lib/format';
import type { User } from '../app/types';
import { Button } from './ui';

/* --------------------------------------------------------------- identity
   The avatar spec the API has always stored (base · colour · accessory) is
   drawn here: a field in the learner's colour, a constellation mark for the
   base, one accessory. Photos win when there is one, but nobody is forced to
   upload a face to have an identity. */

export const AVATAR_BASES = [
  { id: 'owl', label: 'Owl', glyph: '◉' },
  { id: 'fox', label: 'Fox', glyph: '▲' },
  { id: 'cat', label: 'Cat', glyph: '◠' },
  { id: 'orbit', label: 'Orbit', glyph: '◎' },
  { id: 'comet', label: 'Comet', glyph: '✦' },
  { id: 'prism', label: 'Prism', glyph: '◈' },
  { id: 'wave', label: 'Wave', glyph: '∿' },
  { id: 'seed', label: 'Seed', glyph: '❋' },
] as const;

export const AVATAR_COLORS = [
  { id: 'ember', label: 'Ember', hex: '#c2381f' },
  { id: 'cobalt', label: 'Cobalt', hex: '#2c41e0' },
  { id: 'violet', label: 'Violet', hex: '#6a4be6' },
  { id: 'moss', label: 'Moss', hex: '#2a7156' },
  { id: 'citron', label: 'Citron', hex: '#c8d84a' },
  { id: 'slate', label: 'Slate', hex: '#4b5563' },
] as const;

export const AVATAR_ACCESSORIES = [
  { id: 'none', label: 'None' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'antenna', label: 'Antenna' },
  { id: 'ring', label: 'Ring' },
  { id: 'spark', label: 'Spark' },
] as const;

function specOf(user?: User | null) {
  const spec = user?.avatar || { base: 'owl', color: 'ember', accessory: 'none' };
  return {
    base: spec.base || 'owl',
    color: spec.color || 'ember',
    accessory: spec.accessory || 'none',
    photo: spec.photo,
  };
}

export function Portrait({ user, size = 36, className }: { user?: User | null; size?: number; className?: string }) {
  const spec = specOf(user);
  const color = AVATAR_COLORS.find((c) => c.id === spec.color)?.hex || AVATAR_COLORS[0].hex;
  const glyph = AVATAR_BASES.find((b) => b.id === spec.base)?.glyph || '◉';
  return (
    <span
      className={cx('avatar', 'avatar-spec', size > 44 && 'avatar-lg', className)}
      style={{ width: size, height: size, ['--avatar-c' as string]: color, fontSize: Math.round(size * 0.44) }}
      aria-hidden
    >
      {spec.photo
        ? <img src={spec.photo} alt="" />
        : (
          <>
            <span className="avatar-glyph">{glyph}</span>
            {spec.accessory === 'glasses' && <span className="avatar-acc acc-glasses" />}
            {spec.accessory === 'antenna' && <span className="avatar-acc acc-antenna" />}
            {spec.accessory === 'ring' && <span className="avatar-acc acc-ring" />}
            {spec.accessory === 'spark' && <span className="avatar-acc acc-spark" />}
          </>
        )}
    </span>
  );
}

/** The studio: base, colour, accessory, or a photo. Live preview, one save. */
export function AvatarStudio({ user, onSave }: { user: User; onSave: (avatar: User['avatar']) => Promise<void> | void }) {
  const starting = specOf(user);
  const [base, setBase] = useState(starting.base);
  const [color, setColor] = useState(starting.color);
  const [accessory, setAccessory] = useState(starting.accessory);
  const [photo, setPhoto] = useState<string | undefined>(starting.photo);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const next = { base, color, accessory, photo } as User['avatar'];
  const preview = { ...user, avatar: next, name: user.name };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    setBusy(true);
    try { setPhoto(await toSquareJpeg(file)); } catch { /* keep the drawn identity */ }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  };

  return (
    <div className="avatar-studio">
      <div className="avatar-studio-stage">
        <span className="avatar-studio-halo" aria-hidden />
        <Portrait user={preview} size={104} />
      </div>
      <div className="avatar-studio-controls">
        <div>
          <p className="mono field-cap">Mark</p>
          <div className="avatar-swatches" role="radiogroup" aria-label="Avatar mark">
            {AVATAR_BASES.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={base === item.id} aria-label={item.label} title={item.label}
                className={cx('avatar-swatch', base === item.id && 'on')} onClick={() => { setBase(item.id); setPhoto(undefined); }}>
                <span aria-hidden>{item.glyph}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mono field-cap">Field</p>
          <div className="avatar-swatches" role="radiogroup" aria-label="Avatar colour">
            {AVATAR_COLORS.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={color === item.id} aria-label={item.label} title={item.label}
                className={cx('avatar-swatch color', color === item.id && 'on')} style={{ ['--sw' as string]: item.hex }} onClick={() => setColor(item.id)}>
                <span className="sr-only">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mono field-cap">Accessory</p>
          <div className="avatar-swatches" role="radiogroup" aria-label="Avatar accessory">
            {AVATAR_ACCESSORIES.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={accessory === item.id}
                className={cx('avatar-chip', accessory === item.id && 'on')} onClick={() => { setAccessory(item.id); setPhoto(undefined); }}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Button size="sm" variant="soft" icon={busy ? <Loader2 size={13} className="spin" /> : <Camera size={13} />} onClick={() => input.current?.click()} disabled={busy}>
            {photo ? 'Replace photo' : 'Use a photo'}
          </Button>
          {photo && <Button size="sm" variant="ghost" onClick={() => setPhoto(undefined)}>Back to the mark</Button>}
          <span className="grow" />
          <Button size="sm" variant="primary" loading={busy} onClick={() => void onSave(next)}>Save identity</Button>
        </div>
        <input ref={input} type="file" accept="image/*" className="sr-only" aria-label="Upload a portrait" onChange={(event) => void pick(event.target.files?.[0])} />
      </div>
    </div>
  );
}

async function toSquareJpeg(file: File, max = 512): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  const target = Math.min(max, side);
  const canvas = document.createElement('canvas');
  canvas.width = target;
  canvas.height = target;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, target, target);
  return canvas.toDataURL('image/jpeg', 0.86);
}

export function PhotoPicker({ user, onSave }: { user: User; onSave: (photo: string | undefined) => Promise<void> | void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('That file is not an image.'); return; }
    setError('');
    setBusy(true);
    try {
      const photo = await toSquareJpeg(file);
      await onSave(photo);
    } catch {
      setError('That image could not be read — try a JPEG or PNG.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 14 }}>
        <Portrait user={user} size={64} />
        <div className="stack" style={{ gap: 6 }}>
          <div className="row" style={{ gap: 8 }}>
            <Button size="sm" variant="soft" icon={busy ? <Loader2 size={14} className="spin" /> : <Camera size={14} />} onClick={() => input.current?.click()} disabled={busy}>
              {user.avatar?.photo ? 'Change portrait' : 'Add a portrait'}
            </Button>
            {user.avatar?.photo && (
              <Button size="sm" variant="ghost" onClick={() => void onSave(undefined)} disabled={busy}>Remove</Button>
            )}
          </div>
          <small className="dim">A square crop, resized in your browser. Optional — a monogram works too.</small>
        </div>
      </div>
      {error && <p className="field-hint" style={{ color: 'var(--error)' }}>{error}</p>}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Upload a portrait"
        onChange={(event) => void pick(event.target.files?.[0])}
      />
    </div>
  );
}

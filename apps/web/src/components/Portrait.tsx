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

export function Portrait({ user, size = 36, className }: { user?: User | null; size?: number; className?: string }) {
  const photo = user?.avatar?.photo;
  return (
    <span className={cx('avatar', size > 44 && 'avatar-lg', className)} style={{ width: size, height: size }} aria-hidden>
      {photo ? <img src={photo} alt="" /> : initials(user?.name)}
    </span>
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

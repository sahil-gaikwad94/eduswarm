/**
 * Cover — the atmosphere behind a profile.
 *
 * A cover is never a card. It is a band of colour or a photograph that is
 * masked on every side by a radial falloff, so its edge is the page: the
 * background shows through the last 40% of it and there is no line to see.
 * That is the whole trick: `--cover` (the two colours) + `--cover-img` (an
 * uploaded banner) are painted on one element, and one multi-stop
 * `mask-image` dissolves the lot into `--ground`.
 *
 * Three exports:
 *  · `Cover`      — the painted layer (used by the private and public pages)
 *  · `CoverField` — just the generated field, for the studio's swatches
 *  · `CoverStudio`— pattern · two colours · photo, with a live preview
 */
import { useRef, useState } from 'react';
import { Camera, Check, Loader2 } from 'lucide-react';
import { cx } from '../lib/format';
import type { CoverPattern, CoverSpec, User } from '../app/types';
import { Button } from './ui';

export const COVER_PATTERNS: Array<{ id: CoverPattern; label: string; hint: string }> = [
  { id: 'aurora', label: 'Aurora', hint: 'Bands of light, low over the horizon' },
  { id: 'mesh', label: 'Mesh', hint: 'Two colour fields crossing' },
  { id: 'grain', label: 'Grain', hint: 'Paper tooth, almost invisible' },
  { id: 'rings', label: 'Rings', hint: 'Concentric orbits from one centre' },
  { id: 'orbit', label: 'Orbit', hint: 'A comet’s path through the dark' },
  { id: 'dawn', label: 'Dawn', hint: 'A warm horizon, bottom-lit' },
];

export const COVER_COLORS = [
  { id: 'cobalt', hex: '#2c41e0' },
  { id: 'violet', hex: '#6a4be6' },
  { id: 'ember', hex: '#c2381f' },
  { id: 'moss', hex: '#2a7156' },
  { id: 'citron', hex: '#c8d84a' },
  { id: 'sky', hex: '#4f8bd6' },
  { id: 'rose', hex: '#b8477c' },
  { id: 'slate', hex: '#4b5563' },
];

/** The two presets we ship — everything else is a custom pair. */
export const COVER_PRESETS: Array<{ id: string; label: string; a: string; b: string; pattern: CoverPattern }> = [
  { id: 'noosphere', label: 'Noösphere', a: '#2c41e0', b: '#6a4be6', pattern: 'aurora' },
  { id: 'ember', label: 'Ember', a: '#c2381f', b: '#6a4be6', pattern: 'dawn' },
  { id: 'moss', label: 'Moss', a: '#2a7156', b: '#4f8bd6', pattern: 'mesh' },
  { id: 'night', label: 'Night', a: '#4b5563', b: '#2c41e0', pattern: 'orbit' },
];

export const DEFAULT_COVER: CoverSpec = { source: 'field', pattern: 'aurora', a: '#2c41e0', b: '#6a4be6', blur: 0 };

export function coverOf(value?: CoverSpec | null): CoverSpec {
  if (!value) return DEFAULT_COVER;
  return {
    source: value.source === 'image' && value.image ? 'image' : 'field',
    image: value.image || '',
    pattern: (COVER_PATTERNS.some((item) => item.id === value.pattern) ? value.pattern : 'aurora') as CoverPattern,
    a: value.a || DEFAULT_COVER.a,
    b: value.b || DEFAULT_COVER.b,
    blur: Math.max(0, Math.min(24, Number(value.blur) || 0)),
  };
}

/**
 * The generated field on its own. Kept separate from `Cover` so the studio's
 * swatches and the live preview share one definition of what a cover looks like.
 */
export function CoverField({ spec, className }: { spec: CoverSpec; className?: string }) {
  const cover = coverOf(spec);
  if (cover.source === 'image' && cover.image) {
    return (
      <span
        className={cx('cover-field', 'cover-image', className)}
        style={{ backgroundImage: `url(${cover.image})`, filter: cover.blur ? `blur(${cover.blur}px)` : undefined }}
        aria-hidden
      />
    );
  }
  return (
    <span
      className={cx('cover-field', `cover-${cover.pattern}`, className)}
      style={{ ['--cover-a' as string]: cover.a, ['--cover-b' as string]: cover.b }}
      aria-hidden
    >
      <i className="cover-glow" />
      <i className="cover-bloom" />
      {cover.pattern === 'rings' && <i className="cover-rings" />}
      {cover.pattern === 'orbit' && <i className="cover-comet" />}
      {cover.pattern === 'grain' && <i className="cover-tooth" />}
    </span>
  );
}

/**
 * The painted cover behind a hero. `fade` is how much of the band is pure page:
 * 0.55 keeps the colour high and dissolves low; 0.25 lets it run longer.
 */
export function Cover({ spec, fade = 0.45, drift = true, className }: {
  spec?: CoverSpec | null;
  fade?: number;
  drift?: boolean;
  className?: string;
}) {
  const cover = coverOf(spec);
  return (
    <span
      className={cx('cover', drift && 'cover-drift', className)}
      style={{ ['--cover-fade' as string]: `${Math.round(Math.max(0.1, Math.min(0.8, fade)) * 100)}%` }}
      aria-hidden
    >
      <CoverField spec={cover} />
    </span>
  );
}

/* ------------------------------------------------------------------ studio */

/**
 * CoverStudio — classic Discord logic, ours in the details: pick a preset or
 * build a pair, or upload a photo. The preview is the real cover, dissolving
 * the real way, so nothing is a surprise after saving.
 */
export function CoverStudio({ value, onChange }: {
  value: CoverSpec;
  onChange: (next: CoverSpec) => void;
}) {
  const cover = coverOf(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('That file is not an image.'); return; }
    setError('');
    setBusy(true);
    try {
      const image = await toCoverJpeg(file);
      onChange({ ...cover, source: 'image', image });
    } catch {
      setError('That image could not be read — try a JPEG or PNG.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const presetFor = COVER_PRESETS.find((preset) => preset.a === cover.a && preset.b === cover.b && preset.pattern === cover.pattern && cover.source === 'field');

  return (
    <div className="cover-studio">
      {/* --- the preview: the same object the page will show --- */}
      <div className="cover-studio-stage">
        <Cover spec={cover} fade={0.5} />
        <div className="cover-studio-sample">
          <span className="cover-studio-avatar" />
          <div>
            <b>Your name</b>
            <small>@handle · the cover dissolves into the page</small>
          </div>
        </div>
      </div>

      <div className="cover-studio-controls">
        <div>
          <p className="mono field-cap">Presets</p>
          <div className="cover-presets" role="radiogroup" aria-label="Cover preset">
            {COVER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={presetFor?.id === preset.id}
                className={cx('cover-preset', presetFor?.id === preset.id && 'on')}
                onClick={() => onChange({ ...cover, source: 'field', image: '', a: preset.a, b: preset.b, pattern: preset.pattern })}
              >
                <CoverField spec={{ ...DEFAULT_COVER, a: preset.a, b: preset.b, pattern: preset.pattern }} />
                <span>{preset.label}</span>
                {presetFor?.id === preset.id && <Check size={11} className="cover-preset-tick" />}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mono field-cap">Pattern</p>
          <div className="cover-patterns" role="radiogroup" aria-label="Cover pattern">
            {COVER_PATTERNS.map((pattern) => (
              <button
                key={pattern.id}
                type="button"
                role="radio"
                aria-checked={cover.pattern === pattern.id && cover.source === 'field'}
                title={pattern.hint}
                className={cx('cover-chip', cover.pattern === pattern.id && cover.source === 'field' && 'on')}
                onClick={() => onChange({ ...cover, source: 'field', image: '', pattern: pattern.id, blur: 0 })}
              >
                {pattern.label}
              </button>
            ))}
          </div>
        </div>

        <div className="cover-color-row">
          <div>
            <p className="mono field-cap">First colour</p>
            <div className="cover-swatches" role="radiogroup" aria-label="First cover colour">
              {COVER_COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  role="radio"
                  aria-checked={cover.a.toLowerCase() === color.hex}
                  aria-label={color.id}
                  className={cx('cover-swatch', cover.a.toLowerCase() === color.hex && 'on')}
                  style={{ ['--sw' as string]: color.hex }}
                  onClick={() => onChange({ ...cover, source: 'field', image: '', a: color.hex })}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="mono field-cap">Second colour</p>
            <div className="cover-swatches" role="radiogroup" aria-label="Second cover colour">
              {COVER_COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  role="radio"
                  aria-checked={cover.b.toLowerCase() === color.hex}
                  aria-label={color.id}
                  className={cx('cover-swatch', cover.b.toLowerCase() === color.hex && 'on')}
                  style={{ ['--sw' as string]: color.hex }}
                  onClick={() => onChange({ ...cover, source: 'field', image: '', b: color.hex })}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Button
            size="sm"
            variant="soft"
            icon={busy ? <Loader2 size={13} className="spin" /> : <Camera size={13} />}
            onClick={() => input.current?.click()}
            disabled={busy}
          >
            {cover.source === 'image' ? 'Replace photo' : 'Use a photo'}
          </Button>
          {cover.source === 'image' && (
            <Button size="sm" variant="ghost" onClick={() => onChange({ ...cover, source: 'field', image: '' })}>Back to a field</Button>
          )}
          <span className="grow" />
          <small className="dim" style={{ fontSize: 11 }}>1600 px wide, cropped in your browser</small>
        </div>
        {error && <p className="field-hint" style={{ color: 'var(--error)' }}>{error}</p>}
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="Upload a cover photo"
          onChange={(event) => void pick(event.target.files?.[0])}
        />
      </div>
    </div>
  );
}

/** A wide crop (16:6), re-encoded to a bounded JPEG. Covers are bigger than faces. */
async function toCoverJpeg(file: File, maxWidth = 1600): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const ratio = 16 / 6;
  let sw = bitmap.width;
  let sh = Math.round(bitmap.width / ratio);
  if (sh > bitmap.height) {
    sh = bitmap.height;
    sw = Math.round(bitmap.height * ratio);
  }
  const sx = (bitmap.width - sw) / 2;
  const sy = (bitmap.height - sh) / 2;
  const width = Math.min(maxWidth, sw);
  const height = Math.round(width / ratio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

/** Read a cover off a user or a public payload, always usable. */
export function userCover(user?: Pick<User, 'cover'> | null): CoverSpec {
  return coverOf(user?.cover || null);
}

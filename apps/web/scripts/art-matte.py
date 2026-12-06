#!/usr/bin/env python3
"""Turn a studio render on white into a hero prop for the Playdeck skin.

    python3 scripts/art-matte.py art-src public/art        # needs Pillow + numpy

The renders (public/art-src/*.png, git-ignored) are shot on a near-white
seamless backdrop with a soft contact shadow. The skin puts them on pastel
gradient cards, so each one is:

  1. flat-fielded  — the backdrop's lighting falloff is divided out, so the
     backdrop becomes pure white instead of a grey gradient;
  2. matted        — the backdrop and its shadow become alpha (the shadow as
     translucent black), the prop keeps its own colours;
  3. cropped       — to the prop's box, with the shadow feathered at the edge.

Renders whose shadows pick up too much colour from the prop (a cream scroll
tints the gap beside it) cannot be matted by colour alone; pass them with a
`multiply` suffix (`quest.multiply.png`) and they are only flat-fielded and
cropped — CSS blends those onto the card with mix-blend-mode: multiply.
"""
import glob
import os
import sys

import numpy as np
from PIL import Image, ImageFilter


def flat_field(a, strict):
    """Backdrop estimate: a plane plus a radial falloff, clamped to the range
    the backdrop actually shows, so the middle of the frame never extrapolates."""
    h, w = strict.shape
    ys, xs = np.nonzero(strict)
    rng = np.random.default_rng(7)
    idx = rng.choice(len(ys), size=min(60000, len(ys)), replace=False)
    y = ys[idx] / h - 0.5
    x = xs[idx] / w - 0.5

    def basis(x, y):
        return np.stack([np.ones_like(x), x, y, x * x + y * y], axis=1)

    A = basis(x, y)
    yy, xx = np.mgrid[0:h, 0:w]
    B = basis(xx / w - 0.5, yy / h - 0.5).reshape(-1, 4)
    field = np.zeros_like(a)
    for c in range(3):
        coef, *_ = np.linalg.lstsq(A, a[ys[idx], xs[idx], c], rcond=None)
        lo = float(np.percentile(a[ys[idx], xs[idx], c], 1))
        field[..., c] = np.clip((B @ coef).reshape(h, w), lo, 255)
    return field


def box_dilate(m, r):
    def d1(x):
        p = np.pad(x.astype(np.int32), ((r + 1, r), (0, 0)))
        c = np.cumsum(p, axis=0)
        return (c[2 * r + 1:] - c[:-2 * r - 1]) > 0
    return d1(d1(m).T).T


def box_erode(m, r):
    return ~box_dilate(~m, r)


def blur(arr, radius):
    im = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8), mode='L')
    return np.asarray(im.filter(ImageFilter.GaussianBlur(radius))).astype(np.float32) / 255.0


def flood_from_border(passable):
    seed = np.zeros_like(passable)
    seed[0] = seed[-1] = True
    seed[:, 0] = seed[:, -1] = True
    reach = seed & passable
    while True:
        grown = box_dilate(reach, 1) & passable
        if (grown == reach).all():
            return reach
        reach = grown


def inpaint_rim(rgb, interior, rim, iters=4):
    """Rim pixels are prop + white mixed by the renderer's anti-aliasing. Give
    them the colour of the nearest solid pixel so no pale halo survives."""
    filled = interior.copy()
    out = rgb.copy()
    for _ in range(iters):
        acc = np.zeros_like(out)
        cnt = np.zeros(filled.shape, np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx == 0 and dy == 0:
                    continue
                sh = np.roll(np.roll(filled, dy, 0), dx, 1)
                acc += np.roll(np.roll(out, dy, 0), dx, 1) * sh[..., None]
                cnt += sh
        new = rim & ~filled & (cnt > 0)
        out[new] = acc[new] / cnt[new][..., None]
        filled |= new
    return out


def flat(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    mx = a.max(axis=2)
    mn = a.min(axis=2)
    out = np.clip(a / flat_field(a, (mx - mn <= 12) & (mn >= 232)) * 255.0, 0, 255)
    out[out.min(axis=2) >= 250] = 255
    return out


# Filled in per render before matte() runs: the file's stem (minus .multiply).
TAG = ['']
FLOOR_BOUNCE = {'arena': [(392, 592, 664, 694)]}
FLOOR_BOUNCE_MIN = 208


def matte(out):
    ch = out.max(axis=2) - out.min(axis=2)
    mn = out.min(axis=2)
    solid = (ch > 11) | (mn < 150)
    closed = box_erode(box_dilate(solid, 8), 8)      # keeps eye whites, stripes
    passable = (~closed) & (ch <= 11) & (mn >= 150)
    region = flood_from_border(passable)             # backdrop + shadow outside the prop
    region |= (~closed) & (~region) & (ch <= 6) & (mn >= 200)   # pale pockets it encloses
    region |= (ch <= 8) & (mn >= 244)              # backdrop the closing swallowed (gaps at the feet)
    # Floor lit by the prop's own colour (a coral base pinks the white under it) is
    # neither neutral nor saturated enough to be the prop: take the near-white
    # fringe back, a few pixels at a time.
    for _ in range(2):
        region |= (mn >= 228) & (ch <= 30) & box_dilate(region, 3)
    # Hand-tuned floor bounce (see FLOOR_BOUNCE): some renders throw so much light
    # on the ground under the prop that the pale patch sits in a pocket no colour
    # rule reaches without eating real highlights. Pale pixels inside the rects
    # become backdrop, so they keep a light contact shadow instead of a white blot.
    for (x0, y0, x1, y1) in FLOOR_BOUNCE.get(TAG[0], ()):
        patch = np.zeros_like(region)
        patch[y0:y1, x0:x1] = True
        region |= patch & (mn >= FLOOR_BOUNCE_MIN) & (ch <= 32)
    obj = box_erode(~region, 1)
    interior = box_erode(obj, 3)
    # The alpha edge is blurred a little past the silhouette; give those backdrop
    # pixels the prop's colour too, or the white floor shows as a pale smear.
    rgb = inpaint_rim(out, interior, (obj & ~interior) | (region & box_dilate(obj, 3)), iters=7)
    obj_a = blur(obj.astype(np.float32), 0.9)
    shadow = np.where(region, np.clip((255.0 - mn) / 80.0, 0, 1) * 0.42, 0.0)
    shadow = blur(shadow.astype(np.float32), 1.6) * (1.0 - obj_a)
    alpha = obj_a + shadow
    straight = np.where(alpha[..., None] > 1e-4, rgb * obj_a[..., None] / np.maximum(alpha[..., None], 1e-4), 0.0)
    return np.dstack([np.clip(straight, 0, 255), np.clip(alpha, 0, 1) * 255]).astype(np.uint8)


def crop_box(arr, pad_x, pad_y, thresh):
    mask = arr[..., 3] > thresh
    rows = mask.sum(axis=1)
    cols = mask.sum(axis=0)
    ys = np.where(rows > 4)[0]
    xs = np.where(cols > 4)[0]
    h, w = mask.shape
    px = int(w * pad_x)
    py = int(h * pad_y)
    return max(0, xs[0] - px), max(0, ys[0] - py), min(w, xs[-1] + px + 1), min(h, ys[-1] + py + 1)


def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    for f in sorted(glob.glob(os.path.join(src, '*.png'))):
        stem = os.path.splitext(os.path.basename(f))[0]
        multiply = stem.endswith('.multiply')
        name = stem[: -len('.multiply')] if multiply else stem
        TAG[0] = name
        out = flat(Image.open(f))
        if multiply:
            # No alpha: the crop box comes from how far each pixel is from white.
            rgba = np.dstack([out, np.clip((255.0 - out).max(axis=2) * 20.0, 0, 255)]).astype(np.uint8)
            box = crop_box(rgba, 0.03, 0.04, 12)
            crop = Image.fromarray(rgba[box[1]:box[3], box[0]:box[2]], mode='RGBA').convert('RGB')
            crop.save(os.path.join(dst, f'{name}.webp'), 'WEBP', quality=90, method=6)
        else:
            rgba = matte(out)
            box = crop_box(rgba, 0.02, 0.025, 20)
            crop = rgba[box[1]:box[3], box[0]:box[2]].astype(np.float32)
            ch, cw = crop.shape[:2]
            yy, xx = np.mgrid[0:ch, 0:cw]
            d = np.minimum(np.minimum(xx, cw - 1 - xx), np.minimum(yy, ch - 1 - yy)).astype(np.float32)
            t = np.clip(d / 26.0, 0, 1)
            t = t * t * (3 - 2 * t)
            crop[..., 3] = np.where(crop[..., 3] < 150, crop[..., 3] * t, crop[..., 3])
            image = Image.fromarray(crop.astype(np.uint8), mode='RGBA')
            scale = min(1.0, 1040 / cw)
            if scale < 1:
                image = image.resize((round(cw * scale), round(ch * scale)), Image.LANCZOS)
            image.save(os.path.join(dst, f'{name}.webp'), 'WEBP', quality=92, method=6, alpha_quality=100, exact=True)
        print(f'{name:10s} {"multiply" if multiply else "alpha   "} {image.size if not multiply else crop.size} '
              f'{os.path.getsize(os.path.join(dst, f"{name}.webp")) // 1024} KB')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])

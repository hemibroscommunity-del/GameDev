#!/usr/bin/env python3
"""v2.3.7165: a run drawn as a GRID on white made into one see-through strip
for ./newbro-strip.py (card ART; ?newbro=1).

The owner's running right came as twelve frames in two rows of six, each
under a "Frame N" label, a title over all, on a white ground (2026-12-09:
"Try this instead for east run").  ./newbro-strip.py reads one row of
figures on a see-through ground; this makes that row:

  - the white ground cut out: the white joined to the picture's edge, and
    any white pocket shut in by his limbs bigger than HOLE (the white of
    his eye, smaller, stays); a band round each unmixed from white (colour
    to alpha), so his dark outline keeps its soft edge and no white rim;
  - the rows found by what is drawn in them: a band of rows with anything
    solid, the short ones (the title, the labels) cleared;
  - in each row the figures cut apart by their columns, as ./newbro-strip.py
    does;
  - every row stood on one ground: a row's ground is the median of its
    figures' lowest rows (most frames have a boot down), so the head's rise
    and fall and the feet stay as drawn from row to row;
  - laid side by side in reading order (the first row left to right, then
    the next), a clear gap between them.

  python3 tools/art/figure-render/grid-strip.py GRID.jpg STRIP.png
"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LIGHT = 238        # the least of R, G, B at or over this is the white ground
HOLE = 60          # a white pocket shut in by his limbs, at least this many px, is ground too (v2.3.7165: the gaps between arm and body in running right were 90-346 px, the white of his eye 23 at most)
BAND = 3           # px round the ground unmixed from white
GAP = 24           # clear px between figures in the strip
SHORT = 0.4        # a band of rows shorter than this of the tallest is words, not a figure


def runs(idx, gap):
    """runs of indices, a break where the next is more than `gap` on."""
    if len(idx) == 0:
        return []
    out, s, p = [], idx[0], idx[0]
    for v in idx[1:]:
        if v > p + gap:
            out.append((int(s), int(p)))
            s = v
        p = v
    out.append((int(s), int(p)))
    return out


def key_out(rgb):
    """RGBA from a picture on white: see module notes."""
    h, w, _ = rgb.shape
    light = rgb.min(axis=2) >= LIGHT
    m = Image.fromarray(np.where(light, 255, 0).astype(np.uint8), 'L').copy()
    ground = np.zeros((h, w), bool)
    holes = []
    while True:
        left = np.array(m) == 255
        if not left.any():
            break
        y, x = np.unravel_index(int(np.argmax(left)), left.shape)
        ImageDraw.floodfill(m, (int(x), int(y)), 100)
        arr = np.array(m)
        part = arr == 100
        n = int(part.sum())
        edge = part[0].any() or part[-1].any() or part[:, 0].any() or part[:, -1].any()
        if edge or n >= HOLE:
            ground |= part
            if not edge:
                holes.append(n)
        arr[part] = 50
        m = Image.fromarray(arr, 'L').copy()
    near = np.array(Image.fromarray((ground * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * BAND + 1))) > 0
    band = near & ~ground
    rgbf = rgb.astype(np.float32)
    a = np.ones((h, w), np.float32)
    a[ground] = 0
    a[band] = ((255 - rgbf) / 255.0).max(axis=2)[band]
    col = rgbf.copy()
    unmix = 255 - (255 - rgbf) / np.maximum(a, 1e-3)[..., None]
    col[band] = np.clip(unmix[band], 0, 255)
    col[ground] = 0
    rgba = np.concatenate([col, (a * 255)[..., None]], axis=2).round().astype(np.uint8)
    return rgba, sorted(holes, reverse=True)


def main(argv):
    if len(argv) != 2:
        sys.exit(__doc__)
    src, out = argv
    rgba, holes = key_out(np.array(Image.open(src).convert('RGB')))
    solid = rgba[..., 3] > 127
    bands = runs(np.nonzero(solid.any(axis=1))[0], 3)
    tall = max(b1 - b0 + 1 for b0, b1 in bands)
    rows = [(b0, b1) for b0, b1 in bands if b1 - b0 + 1 >= SHORT * tall]
    keep = np.zeros(len(rgba), bool)
    for b0, b1 in rows:
        keep[b0:b1 + 1] = True
    rgba[~keep] = 0   # the words (a title, the labels) gone: a figure's window reaches up past them
    figs = []
    for r, (b0, b1) in enumerate(rows):
        row = []
        for x0, x1 in runs(np.nonzero(solid[b0:b1 + 1].any(axis=0))[0], 8):
            ys = np.nonzero(solid[b0:b1 + 1, x0:x1 + 1].any(axis=1))[0]
            row.append({'row': r, 'x0': x0, 'x1': x1, 'top': b0 + int(ys.min()), 'bot': b0 + int(ys.max())})
        ground = int(round(float(np.median([f['bot'] for f in row]))))
        for f in row:
            f['ground'] = ground
        figs += row
    above = max(f['ground'] - f['top'] for f in figs) + GAP
    below = max(f['bot'] - f['ground'] for f in figs) + GAP
    height = above + below + 1
    width = sum(f['x1'] - f['x0'] + 1 + GAP for f in figs) + GAP
    strip = np.zeros((height, width, 4), np.uint8)
    x = GAP
    for f in figs:
        w = f['x1'] - f['x0'] + 1
        strip[:, x:x + w] = rgba[f['ground'] - above:f['ground'] + below + 1, f['x0']:f['x1'] + 1]
        x += w + GAP
    Image.fromarray(strip, 'RGBA').save(out)
    print(f'{out}: {len(figs)} figures from {len(rows)} rows (bands {bands}), {width}x{height}; '
          f'white pockets cut out: {holes or "none"}')
    for i, f in enumerate(figs):
        print(f"  frame {i + 1}: row {f['row'] + 1}, head {f['ground'] - f['top']} px over the ground, "
              f"lowest {f['ground'] - f['bot']} px over it")


if __name__ == '__main__':
    main(sys.argv[1:])

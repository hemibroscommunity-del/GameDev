#!/usr/bin/env python3
"""v2.3.7165: the picture the mannequin page's step 8 hands the owner to
attach in Gemini for his SWORD SWING, one facing at a time (card ART;
?newbro=1; the prompt is public/tools/mannequin/app.js p-swing):

  - public/tools/mannequin/swing-guide-<dir>.png, the motion: today's swing
    that way round (public/sprites/player/sword-<dir>.png, the plain strips,
    whose sword is the stand-in's flat magenta), PICK of its frames evenly
    picked (the first and the last kept; south has 14, east 11, north 9:
    Gemini keeps 8 in a row, as his run's 8), cut to the rows and columns
    any of them uses, scaled with hard pixels to about GUIDE_H px tall, in
    one row on white.  The stand-in's cyan crossguard is painted magenta:
    the prompt asks for the WHOLE sword magenta, so the cut keys one colour.

The look (picture 1) is step 7's hit-look-<dir>.png, his own standing figure
that way round: the page saves it under a swing name.  Guides for the three
facings today's swing is drawn in (south, east, north; effectsRenderer
_swordFacing: the south strip serves south-west and, mirrored, south-east;
north serves north-east and, mirrored, north-west; east, mirrored, west).
The page asks for all five (the owner wanted "sword swings per 5
directional angles"): south-west takes the south guide and north-east the
north one, and the words ask Gemini to turn him (app.js SWING_GUIDE,
SWING_SEEN).

All 256 colours (the asset door's bar).  The page never makes them.

  python3 tools/art/figure-render/swing-prompt-pictures.py
"""
import colorsys
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
SRC = os.path.join(REPO, 'public', 'sprites', 'player')
OUT = os.path.join(REPO, 'public', 'tools', 'mannequin')
# frame widths as stored on disk (south and east half-res: effectsRenderer
# _swordCfg fw 320 / 402, nearest-upscaled in the loader; north full)
FW = {'south': 160, 'east': 201, 'north': 340}
PICK = 8
GUIDE_H, GUIDE_GAP = 330, 24


def q256(im):
    return im.convert('RGB').quantize(colors=256, method=Image.Quantize.MEDIANCUT,
                                      dither=Image.Dither.NONE)


def magenta_guard(a):
    """The stand-in's cyan crossguard painted magenta at its own lightness."""
    rgb = a[..., :3].astype(np.float32) / 255
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(axis=-1), rgb.min(axis=-1)
    cyan = (a[..., 3] > 0) & (mx - mn > 0.25) & (r < g * 0.6) & (r < b * 0.6) & (np.abs(g - b) < 0.35)
    light = (mx + mn) / 2
    out = a.copy()
    # magenta at that lightness: (1, 0, 1) scaled, a touch of white above 0.5
    hi = np.clip((light - 0.5) * 2, 0, 1)
    lo = np.clip(light * 2, 0, 1)
    m = np.stack([lo, hi * 0.9, lo], axis=-1)
    out[cyan, :3] = (m[cyan] * 255).round().astype(np.uint8)
    return out, int(cyan.sum())


def guide(d):
    a = np.array(Image.open(os.path.join(SRC, f'sword-{d}.png')).convert('RGBA'))
    a, guard = magenta_guard(a)
    fw = FW[d]
    n = a.shape[1] // fw
    pick = sorted({round(k * (n - 1) / (PICK - 1)) for k in range(PICK)})
    cells = [a[:, i * fw:(i + 1) * fw] for i in pick]
    solid = np.zeros(cells[0].shape[:2], bool)
    for c in cells:
        solid |= c[..., 3] > 127
    ys, xs = np.nonzero(solid.any(axis=1))[0], np.nonzero(solid.any(axis=0))[0]
    y0, y1 = max(0, int(ys.min()) - 3), min(solid.shape[0], int(ys.max()) + 4)
    x0, x1 = max(0, int(xs.min()) - 3), min(solid.shape[1], int(xs.max()) + 4)
    k = max(1, round(GUIDE_H / (y1 - y0)))
    w, h = (x1 - x0) * k, (y1 - y0) * k
    out = Image.new('RGBA', (len(cells) * w + (len(cells) + 1) * GUIDE_GAP, h + 2 * GUIDE_GAP), (255, 255, 255, 255))
    for j, c in enumerate(cells):
        big = Image.fromarray(c[y0:y1, x0:x1]).resize((w, h), Image.NEAREST)
        out.alpha_composite(big, (GUIDE_GAP + j * (w + GUIDE_GAP), GUIDE_GAP))
    return q256(out), n, pick, k, guard


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else OUT
    for d in FW:
        im, n, pick, k, guard = guide(d)
        name = f'swing-guide-{d}.png'
        im.save(os.path.join(out, name), optimize=True)
        print(f'{name}: {im.size[0]}x{im.size[1]}, frames {pick} of {n}, x{k}, {guard} guard px made magenta')

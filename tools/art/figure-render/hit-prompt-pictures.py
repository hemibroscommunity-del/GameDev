#!/usr/bin/env python3
"""v2.3.7165: the pictures the mannequin page's step 7 hands the owner to
attach in Gemini for his GETTING HIT, one facing at a time (card ART;
?newbro=1; the prompt is public/tools/mannequin/app.js p-hit):

  - public/tools/mannequin/hit-look-<dir>.png, how he looks that way round:
    his own standing figure for the facing, cut from the owner's standing
    picture (docs/design/owner-2026-12-08-mannequin/stand-gemini.png, by
    ./newbro-stand.py placements), LOOK_H px tall, on white;
  - public/tools/mannequin/hit-guide-<dir>.png, the motion: today's six
    frames of getting hit that way round (public/sprites/player/
    hit-<dir>.png, 128 px cells), cut to the rows any of them uses, GUIDE_K x
    with hard pixels, in one row on white.

All 256 colours (the asset door's bar).  The page never makes them.

  python3 tools/art/figure-render/hit-prompt-pictures.py
"""
import importlib.util
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
FR = HERE


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(FR, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


STAND = _load('newbro_stand', 'newbro-stand.py')   # placements(), ORDER
SHEET = os.path.join(REPO, 'docs', 'design', 'owner-2026-12-08-mannequin', 'stand-gemini.png')
HIT = os.path.join(REPO, 'public', 'sprites', 'player')
OUT = os.path.join(REPO, 'public', 'tools', 'mannequin')
CELL, FRAMES = 128, 6
LOOK_H, LOOK_PAD = 420, 40
GUIDE_K, GUIDE_GAP = 3, 24


def q256(im, dither):
    return im.convert('RGB').quantize(colors=256, method=Image.Quantize.MEDIANCUT,
                                      dither=Image.Dither.FLOYDSTEINBERG if dither else Image.Dither.NONE)


def look(src, p):
    fig = Image.fromarray(src[p['top']:p['bot'] + 1, p['x0']:p['x1'] + 1])
    fig = fig.resize((round(fig.width * LOOK_H / fig.height), LOOK_H), Image.LANCZOS)
    out = Image.new('RGBA', (fig.width + 2 * LOOK_PAD, LOOK_H + 2 * LOOK_PAD), (255, 255, 255, 255))
    out.alpha_composite(fig, (LOOK_PAD, LOOK_PAD))
    return q256(out, True)


def guide(d):
    a = np.array(Image.open(os.path.join(HIT, f'hit-{d}.png')).convert('RGBA'))
    cells = [a[:, i * CELL:(i + 1) * CELL] for i in range(FRAMES)]
    solid = np.zeros((CELL, CELL), bool)
    for c in cells:
        solid |= c[..., 3] > 127
    ys, xs = np.nonzero(solid.any(axis=1))[0], np.nonzero(solid.any(axis=0))[0]
    y0, y1 = max(0, int(ys.min()) - 4), min(CELL, int(ys.max()) + 5)
    x0, x1 = max(0, int(xs.min()) - 4), min(CELL, int(xs.max()) + 5)
    w, h = (x1 - x0) * GUIDE_K, (y1 - y0) * GUIDE_K
    out = Image.new('RGBA', (FRAMES * w + (FRAMES + 1) * GUIDE_GAP, h + 2 * GUIDE_GAP), (255, 255, 255, 255))
    for i, c in enumerate(cells):
        big = Image.fromarray(c[y0:y1, x0:x1]).resize((w, h), Image.NEAREST)
        out.alpha_composite(big, (GUIDE_GAP + i * (w + GUIDE_GAP), GUIDE_GAP))
    return q256(out, False)


if __name__ == '__main__':
    src = np.array(Image.open(SHEET).convert('RGBA'))
    for d, p in STAND.placements(src, SHEET):
        for name, im in ((f'hit-look-{d}.png', look(src, p)), (f'hit-guide-{d}.png', guide(d))):
            im.save(os.path.join(OUT, name), optimize=True)
            print(f'{name}: {im.size[0]}x{im.size[1]}')

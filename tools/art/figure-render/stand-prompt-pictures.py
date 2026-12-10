#!/usr/bin/env python3
"""v2.3.7165: the two pictures the mannequin page's step 5 hands the owner to
attach in Gemini for his standing pose (card ART; ?newbro=1; the owner:
"yes let's do standing next"; the prompt is public/tools/mannequin/app.js
p-stand):

  - public/tools/mannequin/his-run-look.png, how he looks: from each of the
    owner's five run strips (docs/design/owner-2026-12-08-mannequin/
    run-<dir>-gemini.png, see-through), its narrowest figure (the frame
    nearest standing: legs under him), each made LOOK_H px tall, in the
    game's five facings left to right, on white;
  - public/tools/mannequin/stand-guide.png, the pose and the turn: today's
    standing figure (public/sprites/player/stand-<dir>.png, one 256 frame a
    facing), the five cut to the rows any of them uses, GUIDE_K x with hard
    pixels, on white.

And step 6's (v2.3.7165; the owner: "Beard needs replaced to fit new
character and be occluded in frame 4 and 5"; the prompt app.js p-beard):

  - public/tools/mannequin/his-standing.png, his own standing as he was cut
    from the owner's picture (docs/design/owner-2026-12-08-mannequin/
    stand-gemini.png), on white, at HALF_K of its size: Gemini edits a beard
    into it, and ./newbro-beard.py cuts the beard out as the difference
    between this file and the edit (so this file is what it compares with:
    re-make it and an edit made from the old one no longer lines up).

All three 256 colours (the asset door's bar).  The page never makes them: they
are files, as its painted bro is.

  python3 tools/art/figure-render/stand-prompt-pictures.py
"""
import os

import numpy as np
from PIL import Image

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
DIRS = ['south', 'southwest', 'east', 'northeast', 'north']
STRIPS = os.path.join(REPO, 'docs', 'design', 'owner-2026-12-08-mannequin')
STAND = os.path.join(REPO, 'public', 'sprites', 'player')
OUT = os.path.join(REPO, 'public', 'tools', 'mannequin')
LOOK_H, LOOK_GAP = 420, 60
GUIDE_K, GUIDE_GAP = 3, 30
HALF_K = 0.5


def runs(idx, gap):
    out, s, p = [], idx[0], idx[0]
    for v in idx[1:]:
        if v > p + gap:
            out.append((int(s), int(p)))
            s = v
        p = v
    out.append((int(s), int(p)))
    return out


def look():
    figs = []
    for d in DIRS:
        a = np.array(Image.open(os.path.join(STRIPS, f'run-{d}-gemini.png')).convert('RGBA'))
        solid = a[..., 3] > 127
        best = None
        for x0, x1 in runs(np.nonzero(solid.any(axis=0))[0], 8):
            ys = np.nonzero(solid[:, x0:x1 + 1].any(axis=1))[0]
            w, h = x1 - x0 + 1, int(ys.max() - ys.min() + 1)
            if h < 0.3 * a.shape[0]:
                continue   # a speck, not a figure
            if best is None or w / h < best[0]:
                best = (w / h, x0, x1, int(ys.min()), int(ys.max()))
        _, x0, x1, y0, y1 = best
        f = Image.fromarray(a[y0:y1 + 1, x0:x1 + 1])
        figs.append(f.resize((round(f.width * LOOK_H / f.height), LOOK_H), Image.LANCZOS))
    out = Image.new('RGBA', (sum(f.width for f in figs) + LOOK_GAP * (len(figs) + 1), LOOK_H + 2 * LOOK_GAP), (255, 255, 255, 255))
    x = LOOK_GAP
    for f in figs:
        out.alpha_composite(f, (x, LOOK_GAP))
        x += f.width + LOOK_GAP
    return out.convert('RGB').quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)


def guide():
    fr = [np.array(Image.open(os.path.join(STAND, f'stand-{d}.png')).convert('RGBA')) for d in DIRS]
    solid = np.zeros(fr[0].shape[:2], bool)
    for f in fr:
        solid |= f[..., 3] > 127
    ys = np.nonzero(solid.any(axis=1))[0]
    y0, y1 = int(ys.min()) - 8, int(ys.max()) + 8
    cells = []
    for f in fr:
        xs = np.nonzero((f[..., 3] > 127).any(axis=0))[0]
        cx = (int(xs.min()) + int(xs.max())) // 2
        cells.append(Image.fromarray(f[y0:y1 + 1, max(0, cx - 60):cx + 60]))
    out = Image.new('RGBA', (sum(c.width * GUIDE_K for c in cells) + GUIDE_GAP * (len(cells) + 1),
                             (y1 - y0 + 1) * GUIDE_K + 2 * GUIDE_GAP), (255, 255, 255, 255))
    x = GUIDE_GAP
    for c in cells:
        big = c.resize((c.width * GUIDE_K, c.height * GUIDE_K), Image.NEAREST)
        out.alpha_composite(big, (x, GUIDE_GAP))
        x += big.width + GUIDE_GAP
    return out.convert('RGB').quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)


def his_standing():
    a = Image.open(os.path.join(STRIPS, 'stand-gemini.png')).convert('RGBA')
    out = Image.new('RGBA', a.size, (255, 255, 255, 255))
    out.alpha_composite(a)
    out = out.convert('RGB').resize((round(a.width * HALF_K), round(a.height * HALF_K)), Image.LANCZOS)
    return out.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)


if __name__ == '__main__':
    for name, im in (('his-run-look.png', look()), ('stand-guide.png', guide()), ('his-standing.png', his_standing())):
        im.save(os.path.join(OUT, name), optimize=True)
        print(f'public/tools/mannequin/{name}: {im.size[0]}x{im.size[1]}')

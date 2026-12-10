#!/usr/bin/env python3
"""v2.3.7165: his STANDING laid into the game behind ?newbro=1 (card ART;
docs/CHARACTER-REMAKE-PLAN.md, method C).

After his run, the owner: "yes let's do standing next".  The mannequin
page's step 5 asked Gemini for his standing in the game's five facings, one
row, his run's look and today's standing as the guide; the owner sent it
back (2026-12-10: "How about this"), five figures on a grey ground, and
./grid-strip.py cut it out (docs/design/owner-2026-12-08-mannequin/
stand-gemini.png).  This lays the five in, ONE frame a facing (today's
standing is one), in place of today's public/sprites/player/stand-<dir>.png:

  - the figures in the prompt's order: facing you (south), three-quarters
    to your left (south-west), profile facing right (east), three-quarters
    away to the right (north-east), his back (north); west, north-west and
    south-east are the game's mirrors;
  - each as tall as today's standing in that facing (tables/look.js
    BODY_ROWS.stand x BODY_DIR_SCALE.stand: 200 game px in every facing),
    at the new bro's one scale (newBroRun.js SCALE), as his run was sized
    against today's run;
  - his head's middle on the frame's middle (today's standing figures sit
    so: their heads' middles at 124-129 of 256), his lowest row on
    ./newbro-strip.py's FEET_AT, as his run;
  - made small and hard-edged as his run (./newbro-strip.py sample), 255
    colours plus one see-through a sheet (palette_png);
  - measured as his run is: the crown (tools/derive_body_tops.py top_xy),
    the head box (./newbro-strip.py head_box_drawn: facing you his neck
    shows; in profile and three-quarters his head is as tall as facing
    you), the crown and feet rows, the neck row (his swim's waterline);
  - his fists FOUND, not carried: his run's fists came from today's run's
    (a drawing has no skeleton), moved with his head; standing, his fists
    are the skin below his belt (he wears no shirt and his trousers cover
    his legs), so each is the middle of a patch of skin there (fists()),
    his right one on your left facing you, on your right from behind;
    in profile his far fist is hidden, so it sits where today's sits from
    his near one;
  - a head piece's fit (HEAD_FIT): his standing head's width over today's
    standing head's (head_box_drawn on both): a hat, hair, a beard, glasses
    are fitted to today's standing head, facing by facing, and the game
    sizes them by this on him (newBro.js newBroHeadFit).

Writes public/sprites/newbro/stand-<dir>.png and src/rendering/newBroStand.js
(never edit that file by hand), and public/sprites/newbro/portrait/
stand-<dir>.png: the menus' copy (characterPortrait.js), the same box made
at the 256 frame's own size, so the figure on the login screen and in the
Bro window is drawn from twice the pixels the world's 128 has (as the menus
draw today's traits from their `hi/` art: a canvas, nothing on the graphics
chip), the measures the same (256 units, one to one), its measures under keys of their own,
`newstand-<dir>-0` and `newstand-<dir>`: today's `stand-<dir>` keys are the
reference other poses read while today's art is drawn (newBro.js
newBroKeyPose).

  python3 tools/art/figure-render/newbro-stand.py STRIP.png [--preview OUT.png]
"""
import argparse
import importlib.util
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, os.path.join(REPO, 'tools'))
sys.path.insert(0, HERE)
from derive_body_anchors import ALPHA_THRESHOLD  # noqa: E402
from derive_body_tops import top_xy  # noqa: E402


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


STRIP = _load('newbro_strip', 'newbro-strip.py')   # his run's lay-in: the same cut, the same measures
GRID = _load('grid_strip', 'grid-strip.py')         # components()
CELL, UP, FEET_AT, HEAD_ROWS = STRIP.CELL, STRIP.UP, STRIP.FEET_AT, STRIP.HEAD_ROWS
ORDER = ['south', 'southwest', 'east', 'northeast', 'north']
RIGHT_ON_LEFT = {'south', 'southwest'}   # facing you, his right fist is on your left
FIST_MIN = 0.004   # a patch of skin below his belt smaller than this share of his figure is not a fist (a speck of shading)
# v2.3.7165: a found fist moved, 256 units, by the owner's eye.  Facing right the
# middle of his skin below the belt is his wrist's end of his fist, so a held
# handle covered half his hand; the owner, of the menus' figure there: "Move
# frame 3 to Show blade handle slightly overlapping his hand".  Up and back, 5
# units square to the greatsword's carried slant (40 degrees): the handle
# crosses the top of his fist, the rest of his hand showing.
HAND_NUDGE = {'east': (-3.2, -3.9)}
JS = os.path.join(REPO, 'src', 'rendering', 'newBroStand.js')
PORTRAIT = os.path.join(REPO, 'public', 'sprites', 'newbro', 'portrait')   # the menus' copy, 256 a facing


def look_tables():
    """today's standing tables (tables/look.js), read by node: the one copy."""
    src = ("import('./src/rendering/tables/look.js').then((m) => console.log(JSON.stringify("
           "{scale: m.BODY_DIR_SCALE.stand, rows: m.BODY_ROWS.stand})))")
    return json.loads(subprocess.check_output(['node', '-e', src], cwd=REPO))


def fists(rgba):
    """his fists in a figure (its own box, full size): the middles of the
    patches of skin below his belt, left to right.  Skin: red well over
    green and blue (his trousers are olive, green over red; his boots and
    outline grey and dark).  His belt: the first row, down from his crown,
    with his trousers' olive across a fifth of his width."""
    f = rgba.astype(np.int32)
    on = f[..., 3] > 127
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    skin = on & (r - g > 30) & (r - b > 70)
    olive = on & (g >= r - 10) & (g - b > 25)
    width = on.any(axis=0).sum()
    belt = next((y for y in range(len(olive)) if olive[y].sum() >= 0.2 * width), None)
    if belt is None:
        return [], None
    below = skin.copy()
    below[:belt] = False
    lab, n = GRID.components(below)
    sizes = np.bincount(lab.ravel(), minlength=n + 1)
    out = []
    for i in range(1, n + 1):
        if sizes[i] >= FIST_MIN * on.sum():
            ys, xs = np.nonzero(lab == i)
            out.append((float(xs.mean()), float(ys.mean()), int(sizes[i])))
    return sorted(out), belt


def placements(src, name='the picture'):
    """each facing's figure in his standing picture (see-through, as
    ./grid-strip.py cut it) and the box its cell is cut by, in strip px: a
    list of (dir, {x0, x1, top, bot, k, sx, sy, span, want_units}) in ORDER.
    ./newbro-beard.py cuts his beard by the same boxes, so it sits on his
    face as drawn (v2.3.7165)."""
    runs = STRIP.figures(src[..., 3])
    if len(runs) != len(ORDER):
        sys.exit(f'{name}: {len(runs)} figures found; his standing is {len(ORDER)}, in the order {ORDER}')
    solid = src[..., 3] > 127
    run_tables, _ = STRIP.read_run()
    scale_new = run_tables['SCALE']
    look = look_tables()
    out = []
    for (x0, x1), d in zip(runs, ORDER):
        rows = np.nonzero(solid[:, x0:x1 + 1].any(axis=1))[0]
        top, bot = int(rows.min()), int(rows.max())
        hrows = solid[top:top + max(8, int((bot - top) * HEAD_ROWS)), x0:x1 + 1]
        cx = x0 + STRIP.head_mid(hrows)
        old = look['rows'][d]
        want_units = (old['feet'] - old['crown'] + 1) * look['scale'][d] / scale_new
        k = want_units / UP / (bot - top + 1)                 # strip px -> 128-cell px
        span = CELL / k
        sx, sy = cx - (CELL / 2) / k, bot + 1 - FEET_AT / k
        if x0 < sx or x1 + 1 > sx + span or top < sy:
            sys.exit(f'{d}: the figure runs off the {CELL} px cell')
        out.append((d, {'x0': x0, 'x1': x1, 'top': top, 'bot': bot, 'k': k, 'sx': sx, 'sy': sy, 'span': span,
                        'want_units': want_units}))
    return out


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('strip')
    ap.add_argument('--preview', help='also write the laid-in frames, big, with his fists marked, to this PNG')
    o = ap.parse_args(argv)

    src = np.array(Image.open(o.strip).convert('RGBA'))
    places = placements(src, o.strip)
    run_tables, _ = STRIP.read_run()
    scale_new = run_tables['SCALE']
    look = look_tables()
    old_hands = json.load(open(os.path.join(REPO, 'public', 'sprites', 'player', 'anchors.json')))
    a = src[..., 3:4].astype(np.float32) / 255
    pre_all = np.concatenate([src[..., :3] * a, a * 255], axis=2).astype(np.float32)

    out = {'ROWS': {}, 'NECK_ROWS': {}, 'BODY_ANCHORS': {}, 'BODY_TOPS': {}, 'HANDS': {}, 'HEAD_FIT': {}}
    notes, frames, marks = [], [], []
    expect = None
    for d, p in places:
        x0, x1, top, bot, k, sx, sy, span = (p[n] for n in ('x0', 'x1', 'top', 'bot', 'k', 'sx', 'sy', 'span'))
        want_units = p['want_units']
        gx0, gy0 = int(np.floor(sx)) - 4, int(np.floor(sy)) - 4
        gx1, gy1 = int(np.ceil(sx + span)) + 4, int(np.ceil(sy + span)) + 4
        pre = np.zeros((gy1 - gy0, gx1 - gx0, 4), np.float32)
        cx0, cx1 = max(gx0, x0 - 6), min(gx1, x1 + 7, src.shape[1])
        cy0, cy1 = max(gy0, 0), min(gy1, src.shape[0])
        pre[cy0 - gy0:cy1 - gy0, cx0 - gx0:cx1 - gx0] = pre_all[cy0:cy1, cx0:cx1]
        box = (sx - gx0, sy - gy0, sx - gx0 + span, sy - gy0 + span)
        cell = STRIP.sample(pre, box, (CELL, CELL))
        cell, colours = STRIP.palette_png(cell, os.path.join(REPO, 'public', 'sprites', 'newbro', f'stand-{d}.png'))
        frames.append(cell)
        os.makedirs(PORTRAIT, exist_ok=True)   # the menus' copy: the same box at the 256 frame's size
        STRIP.palette_png(STRIP.sample(pre, box, (CELL * UP, CELL * UP)), os.path.join(PORTRAIT, f'stand-{d}.png'))

        big = np.repeat(np.repeat(cell, UP, axis=0), UP, axis=1)
        hb = STRIP.head_box_drawn(big, expect)
        if hb is None:
            sys.exit(f'{d}: no head found')
        if d == STRIP.REF:
            expect = hb['height']
        key = f'newstand-{d}-0'   # his own keys: today's stand-<dir> stay the reference other poses read (newBro.js newBroKeyPose)
        out['BODY_ANCHORS'][key] = {'head': hb}
        out['BODY_TOPS'][key] = top_xy(big)
        on = np.nonzero((big[..., 3] > ALPHA_THRESHOLD).any(axis=1))[0]
        out['ROWS'][d] = {'crown': int(on.min()), 'feet': int(on.max())}
        out['NECK_ROWS'][d] = hb['bottom'][1]
        today = STRIP.head_box_drawn(np.array(Image.open(os.path.join(
            REPO, 'public', 'sprites', 'player', f'stand-{d}.png')).convert('RGBA')))
        out['HEAD_FIT'][d] = round(hb['width'] / today['width'], 3)

        # his fists, from the strip to the 256 frame
        to256 = lambda p: [round((p[0] + x0 - sx) * k * UP, 1), round((p[1] + top - sy) * k * UP, 1)]  # noqa: E731
        fs, belt = fists(src[top:bot + 1, x0:x1 + 1])
        if not fs:
            sys.exit(f'{d}: no fists found below his belt')
        nx, ny = HAND_NUDGE.get(d, (0, 0))
        pts = [[round(p[0] + nx, 1), round(p[1] + ny, 1)] for p in (to256(p) for p in fs)]
        if len(pts) >= 2:
            left, right = pts[0], pts[-1]
            r, l = (left, right) if d in RIGHT_ON_LEFT else (right, left)
        else:
            # in profile his far fist is behind him: where today's sits from his near one
            ob = old_hands[f'stand-{d}'][0]
            resize = look['scale'][d] / scale_new
            r = pts[0]
            l = [round(r[0] + (ob['l'][0] - ob['r'][0]) * resize, 1), round(r[1] + (ob['l'][1] - ob['r'][1]) * resize, 1)]
        head = [hb['center'][0], hb['top'][1] + round(0.3 * hb['height'])]
        out['HANDS'][f'newstand-{d}'] = [{'r': r, 'l': l, 'head': head}]
        marks.append((r, l, hb))
        notes.append(f'/*   {d}: {colours} colours, {want_units * scale_new:.1f} game px tall (x{k:.4f}), '
                     f'{len(fs)} fist{"s" if len(fs) != 1 else ""} found below his belt'
                     + (f' (moved {HAND_NUDGE[d][0]:+g}, {HAND_NUDGE[d][1]:+g}: HAND_NUDGE)' if d in HAND_NUDGE else '')
                     + f', head fit {out["HEAD_FIT"][d]} */\n')
        print(f'stand-{d}.png: rows {out["ROWS"][d]}, neck {out["NECK_ROWS"][d]}, head {hb["width"]}x{hb["height"]} '
              f'(today {today["width"]}: fit {out["HEAD_FIT"][d]}), fists r {r} l {l}')

    with open(JS, 'w') as f:
        f.write('/* v2.3.7165: MADE by tools/art/figure-render/newbro-stand.py from the owner\'s\n'
                '   standing picture (card ART): the new bro standing, one frame a facing,\n'
                '   measured -- never edit by hand.  Read by ./newBro.js only while ?newbro=1\n'
                '   is on.  No imports. */\n')
        f.write(f'/* from {os.path.basename(o.strip)}: */\n')
        f.writelines(notes)
        for key, v in out.items():
            f.write(f'export const {key} = {json.dumps(v, separators=(",", ":"))};\n')

    if o.preview:
        k3 = 3
        strip = np.concatenate(frames, axis=1)
        big = np.repeat(np.repeat(strip, k3, axis=0), k3, axis=1)
        bg = Image.new('RGBA', (big.shape[1], big.shape[0]), (226, 222, 205, 255))
        bg.alpha_composite(Image.fromarray(big, 'RGBA'))
        from PIL import ImageDraw
        dr = ImageDraw.Draw(bg)
        for i, (r, l, hb) in enumerate(marks):
            ox = i * CELL * k3
            for p, c in ((r, (220, 30, 30)), (l, (30, 90, 220))):
                x, y = ox + p[0] / UP * k3, p[1] / UP * k3
                dr.ellipse((x - 5, y - 5, x + 5, y + 5), outline=c, width=2)
            dr.rectangle((ox + hb['left'][0] / UP * k3, hb['top'][1] / UP * k3,
                          ox + hb['right'][0] / UP * k3, hb['bottom'][1] / UP * k3), outline=(0, 160, 0))
        bg.save(o.preview)


if __name__ == '__main__':
    main(sys.argv[1:])

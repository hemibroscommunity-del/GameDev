#!/usr/bin/env python3
"""v2.3.7165: his GETTING HIT laid into the game behind ?newbro=1 (card ART;
docs/CHARACTER-REMAKE-PLAN.md, method C).

After his run, his standing and his beard, the mannequin page's step 7
asked Gemini for his getting hit, one picture a direction: 6 frames in a
row, his own standing figure that way round as the look, today's six hit
frames that way round as the poses (app.js hitPrompt).  The owner sent the
five back (2026-12-10), on grounds ./grid-strip.py cut away
(docs/design/owner-2026-12-08-mannequin/hit-<dir>-gemini.png).  This lays
one in, in place of today's public/sprites/player/hit-<dir>.png (6 frames
of 128, 250 ms: playerSprites.js HIT_FRAMES, HIT_DURATION_MS):

  - the six figures are the strip's six largest solid pieces, left to
    right (the cut packs them close: a hand of one can come within a few
    pixels of the next, so never by clear columns, as a run's are found);
  - one size for the six: the first frame's head as wide as his standing
    head that way round (newBroStand.js; ./newbro-strip.py head_box_drawn
    on both).  A head keeps its size however he flinches, and the first
    frame is the guide's first, his head still upright; never by height:
    down-left starts bent over (as today's does), and today's hit frames
    are no guide either (drawn 9% bigger than today's standing facing you,
    and running right shorter than its own standing);
  - the first frame placed as his standing is (his head's middle on the
    frame's middle, his lowest row on ./newbro-strip.py's FEET_AT), and
    every frame after it with its boots where the first frame's are (the
    middle of the solid columns in the bottom quarter of the figure) and
    its lowest row on FEET_AT: he flinches where he stands, never slides;
  - made small and hard-edged as his run and standing (./newbro-strip.py
    sample), 255 colours plus one see-through a sheet (palette_png);
  - his HEAD found in each frame (track_head): his standing head, moved
    and turned (to 90 degrees either way), matched with the clear ground
    round it, by FFT over every place at each turn.  He turns his head up
    to 65 degrees as he flinches, and a raised fist is often his highest
    point, so the crown is never the topmost pixel here (tools/
    derive_body_tops.py top_xy put a hat on his fist): his standing crown,
    head box and head point are carried with his head instead, and the
    game carries his head pieces the same way (newBro.js newBroHitHead,
    the roll's way: entityRenderer _placeTrait, flipHead.js);
  - and NO fists: today's hit has none (a weapon is drawn where it is today
    while he flinches).

Writes public/sprites/newbro/hit-<dir>.png and src/rendering/newBroHit.js
(never edit that file by hand: a facing's run rewrites its own rows and
keeps the others'; FACINGS lists the facings laid in, and the game draws
his getting hit only with all five).  About 15 s a facing (the turns).

  python3 tools/art/figure-render/newbro-hit.py STRIP.png --dir east [--preview OUT.png]
"""
import argparse
import importlib.util
import json
import os
import re
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, os.path.join(REPO, 'tools'))
sys.path.insert(0, HERE)
from derive_body_anchors import ALPHA_THRESHOLD  # noqa: E402


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


STRIP = _load('newbro_strip', 'newbro-strip.py')   # his run's lay-in: the same cut, the same measures
GRID = _load('grid_strip', 'grid-strip.py')         # components()
CELL, UP, FEET_AT, HEAD_ROWS = STRIP.CELL, STRIP.UP, STRIP.FEET_AT, STRIP.HEAD_ROWS
ORDER = ['south', 'southwest', 'east', 'northeast', 'north']
FRAMES = 6            # today's hit (playerSprites.js HIT_FRAMES)
BOOTS = 0.25          # the bottom of a figure its boots are read in (of its height)
EDGE = 3              # px of a figure's soft edge kept round its solid piece
JS = os.path.join(REPO, 'src', 'rendering', 'newBroHit.js')
STAND_JS = os.path.join(REPO, 'src', 'rendering', 'newBroStand.js')


def read_tables(path):
    """a made table file's tables, in order (`export const NAME = <json>;` a
    line) and its notes (the comment lines before them)."""
    tables, notes = {}, []
    if not os.path.exists(path):
        return tables, notes
    for line in open(path):
        m = re.match(r'export const (\w+) = (.*);\s*$', line)
        if m:
            tables[m.group(1)] = json.loads(m.group(2))
        elif not tables:
            notes.append(line)
    return tables, notes


def pieces(src, n):
    """the strip's n figures: its n largest solid pieces, left to right, each
    as (x0, x1, top, bot, mask) with its soft edge (EDGE px round it)."""
    solid = src[..., 3] > 127
    lab, count = GRID.components(solid)
    sizes = np.bincount(lab.ravel(), minlength=count + 1)
    sizes[0] = 0
    big = [int(i) for i in np.argsort(sizes)[::-1][:n] if sizes[i]]
    if len(big) < n:
        return None
    out = []
    for i in big:
        ys, xs = np.nonzero(lab == i)
        out.append((int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max()), i))
    out.sort()
    figs = []
    for x0, x1, top, bot, i in out:
        m = lab[max(0, top - EDGE):bot + EDGE + 1, max(0, x0 - EDGE):x1 + EDGE + 1] == i
        grown = m.copy()
        for _ in range(EDGE):   # a pixel's grow, 4 ways
            g = grown.copy()
            g[1:] |= grown[:-1]
            g[:-1] |= grown[1:]
            g[:, 1:] |= grown[:, :-1]
            g[:, :-1] |= grown[:, 1:]
            grown = g
        figs.append({'x0': x0, 'x1': x1, 'top': top, 'bot': bot, 'mask': grown,
                     'mx': max(0, x0 - EDGE), 'my': max(0, top - EDGE)})
    return figs


def boots_mid(solid):
    """the middle, across, of the solid columns in a figure's bottom quarter
    (its boots and shins: a boot lifted off the line still counts)."""
    h = solid.shape[0]
    cols = np.nonzero(solid[h - max(4, int(h * BOOTS)):].any(axis=0))[0]
    return (int(cols.min()) + int(cols.max()) + 1) / 2


def big256(sheet, i):
    """frame i of a sheet of 128 cells, at the game's 256 units."""
    return np.repeat(np.repeat(sheet[:, i * CELL:(i + 1) * CELL], UP, axis=0), UP, axis=1)


def premult(rgba):
    """premultiplied colour and the alpha, float."""
    f = rgba.astype(np.float64)
    return np.concatenate([f[..., :3] * f[..., 3:4] / 255, f[..., 3:4]], axis=2)


def _fft_corr(a, b, shape):
    """the sum of a under b at every place b fits inside a (by FFT)."""
    full = np.fft.irfft2(np.fft.rfft2(a, shape) * np.fft.rfft2(b[::-1, ::-1], shape), shape)
    return full[b.shape[0] - 1:a.shape[0], b.shape[1] - 1:a.shape[1]]


def track_head(ref, frame, box, turns=np.arange(-90, 90.1, 2.5)):
    """his head (ref's box x0, y0, x1, y1: premultiplied, 256 units) found
    in frame, turned: (dx, dy, degrees, miss), the box's middle moved by dx,
    dy and the box turned by degrees (anticlockwise on screen, as PIL turns)
    at the best match.  The whole turned box must match, his head AND the
    clear ground round it: by his head's pixels alone it slid onto his chest
    and back (the same skin)."""
    x0, y0, x1, y1 = box
    patch = ref[y0:y1, x0:x1].astype(np.float32)
    shape = (frame.shape[0] + patch.shape[0], frame.shape[1] + patch.shape[1])
    fsq = (frame ** 2).sum(axis=2)
    best = None
    for t in turns:
        rot = np.stack([np.array(Image.fromarray(patch[..., c], 'F').rotate(float(t), Image.BILINEAR, expand=True))
                        for c in range(4)], axis=2).astype(np.float64)
        m = (np.array(Image.fromarray(np.ones(patch.shape[:2], np.float32), 'F').rotate(
            float(t), Image.BILINEAR, expand=True)) > 0.5).astype(np.float64)
        ssd = (_fft_corr(fsq, m, shape) - 2 * sum(_fft_corr(frame[..., c], m * rot[..., c], shape) for c in range(4))
               + (m[..., None] * rot ** 2).sum()) / m.sum()
        y, x = np.unravel_index(np.argmin(ssd), ssd.shape)
        if best is None or ssd[y, x] < best[3]:
            best = (x + rot.shape[1] / 2 - (x0 + x1) / 2, y + rot.shape[0] / 2 - (y0 + y1) / 2, float(t), float(ssd[y, x]))
    return best


def lay(src, pre_all, figs, k, d):
    """the six frames at size k (strip px -> cell px): the first with its
    head's middle on the frame's middle, the rest with their boots where
    its boots are, each with its lowest row on FEET_AT."""
    span = CELL / k
    f0 = figs[0]
    boots_at = CELL / 2 + (f0['boots'] - f0['head']) * k        # the first frame's boots, cell px
    sheet = np.zeros((CELL, CELL * FRAMES, 4), np.uint8)
    for i, f in enumerate(figs):
        sx, sy = f['boots'] - boots_at / k, f['bot'] + 1 - FEET_AT / k
        if f['x0'] < sx or f['x1'] + 1 > sx + span or f['top'] < sy:
            sys.exit(f'{d} frame {i}: the figure runs off the {CELL} px cell')
        gx0, gy0 = int(np.floor(sx)) - 4, int(np.floor(sy)) - 4
        gx1, gy1 = int(np.ceil(sx + span)) + 4, int(np.ceil(sy + span)) + 4
        pre = np.zeros((gy1 - gy0, gx1 - gx0, 4), np.float32)
        m, mx, my = f['mask'], f['mx'], f['my']
        ys = slice(my, min(my + m.shape[0], src.shape[0]))
        xs = slice(mx, min(mx + m.shape[1], src.shape[1]))
        piece = pre_all[ys, xs] * m[:ys.stop - ys.start, :xs.stop - xs.start, None]   # this figure alone
        pre[my - gy0:ys.stop - gy0, mx - gx0:xs.stop - gx0] = piece
        box = (sx - gx0, sy - gy0, sx - gx0 + span, sy - gy0 + span)
        sheet[:, i * CELL:(i + 1) * CELL] = STRIP.sample(pre, box, (CELL, CELL))
    return sheet


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('strip')
    ap.add_argument('--dir', required=True, choices=ORDER)
    ap.add_argument('--preview', help='also write the laid-in frames, big, over his standing, to this PNG')
    o = ap.parse_args(argv)
    d = o.dir

    src = np.array(Image.open(o.strip).convert('RGBA'))
    figs = pieces(src, FRAMES)
    if figs is None:
        sys.exit(f'{o.strip}: fewer than {FRAMES} figures; a hit strip has {FRAMES}')
    stand, _ = read_tables(STAND_JS)
    sh = stand['BODY_ANCHORS'][f'newstand-{d}-0']['head']   # his standing head (256 units)
    expect = stand['BODY_ANCHORS']['newstand-south-0']['head']['height']   # facing you, his neck always shows
    solid = src[..., 3] > 127
    for f in figs:   # each figure's boots and head, across (strip px)
        box = solid[f['top']:f['bot'] + 1, f['x0']:f['x1'] + 1]
        f['boots'] = f['x0'] + boots_mid(box)
        f['head'] = f['x0'] + STRIP.head_mid(box[:max(8, int(box.shape[0] * HEAD_ROWS))])
    a = src[..., 3:4].astype(np.float32) / 255
    pre_all = np.concatenate([src[..., :3] * a, a * 255], axis=2).astype(np.float32)

    # his size: the first frame's head as wide as his standing head (a head
    # keeps its size however he flinches; the first frame is the guide's
    # first, his head still upright), from a first guess (his tallest frame
    # as tall as his standing), three rounds
    k = (stand['ROWS'][d]['feet'] - stand['ROWS'][d]['crown'] + 1) / UP / max(f['bot'] - f['top'] + 1 for f in figs)
    for _ in range(3):
        first = STRIP.head_box_drawn(big256(lay(src, pre_all, figs, k, d), 0), expect)
        if not first:
            sys.exit(f'{d}: no head found in the first frame')
        k *= sh['width'] / first['width']
    sheet = lay(src, pre_all, figs, k, d)
    out_dir = os.path.join(REPO, 'public', 'sprites', 'newbro')
    sheet, colours = STRIP.palette_png(sheet, os.path.join(out_dir, f'hit-{d}.png'))

    # his head in each frame: his standing head found there, moved and
    # turned (head pieces are placed on it as they sit on his standing,
    # then carried: newBro.js newBroHitHead, the roll's way); the crown,
    # the head box and the head's point carried with it
    ref = premult(big256(np.array(Image.open(os.path.join(out_dir, f'stand-{d}.png')).convert('RGBA')), 0))
    box = (sh['left'][0] - 2, sh['top'][1] - 2, sh['right'][0] + 3, sh['bottom'][1] + 2)
    sx, sy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    crown = stand['BODY_TOPS'][f'newstand-{d}-0']
    point = stand['HANDS'][f'newstand-{d}'][0]['head']
    tables, notes = read_tables(JS)
    for name in ('HEAD', 'ROWS', 'NECK_ROWS', 'BODY_ANCHORS', 'BODY_TOPS', 'HANDS'):
        tables.setdefault(name, {})
    frames, crowns, feet, necks, points, misses = [], [], [], [], [], []
    for i in range(FRAMES):
        big = big256(sheet, i)
        dx, dy, deg, miss = track_head(ref, premult(big), box)
        turn = -np.radians(deg)                           # clockwise on screen, as the roll's (flipHead.js)
        x, y = sx + dx, sy + dy
        carry = lambda p: [round(x + (p[0] - sx) * np.cos(turn) - (p[1] - sy) * np.sin(turn), 1),   # noqa: E731
                           round(y + (p[0] - sx) * np.sin(turn) + (p[1] - sy) * np.cos(turn), 1)]
        frames.append([round(x, 1), round(y, 1), round(float(turn), 3)])
        misses.append(miss)
        c = carry(crown)
        tables['BODY_TOPS'][f'hit-{d}-{i}'] = [int(round(c[0])), int(round(c[1]))]
        mv = lambda p: [int(round(p[0] + dx)), int(round(p[1] + dy))]   # noqa: E731
        tables['BODY_ANCHORS'][f'hit-{d}-{i}'] = {'head': {**{n: mv(sh[n]) for n in ('top', 'bottom', 'left', 'right', 'center')},
                                                           'width': sh['width'], 'height': sh['height']}}
        points.append({'head': carry(point)})
        on = np.nonzero((big[..., 3] > ALPHA_THRESHOLD).any(axis=1))[0]
        crowns.append(int(on.min()))
        feet.append(int(on.max()))
        necks.append(mv(sh['bottom'])[1])
    tables['HEAD'][d] = {'stand': [round(sx, 1), round(sy, 1)], 'frames': frames}
    tables['HANDS'][f'hit-{d}'] = points   # his head's point; no fists (today's hit has none)
    tables['ROWS'][d] = {'crown': int(round(np.median(crowns))), 'feet': int(round(np.median(feet)))}
    tables['NECK_ROWS'][d] = int(round(np.median(necks)))
    tables['FACINGS'] = [x for x in ORDER if x in tables['ROWS']]

    turns = ', '.join(f'{np.degrees(-f[2]):+.0f}' for f in frames)
    lines = [ln for ln in notes if ln.startswith('/*   ') and not ln.startswith(f'/*   {d}: ')]
    lines.append(f'/*   {d}: {os.path.basename(o.strip)}, {colours} colours, x{k:.4f} (his first head as wide as'
                 f' standing, {sh["width"]}), his head turned {turns} degrees (anticlockwise +) */\n')
    lines.sort(key=lambda ln: ORDER.index(ln[5:].split(':')[0]))
    with open(JS, 'w') as fh:
        fh.write('/* v2.3.7165: MADE by tools/art/figure-render/newbro-hit.py from the owner\'s\n'
                 '   getting-hit strips (card ART): the new bro getting hit, 6 frames a facing,\n'
                 '   measured -- never edit by hand.  Read by ./newBro.js only while ?newbro=1\n'
                 '   is on.  No imports.  HEAD, a facing: his standing head\'s centre (`stand`,\n'
                 '   256 units) and in each frame [x, y, turn]: where it moved and how far it\n'
                 '   turned (radians, clockwise on screen, the unmirrored sheet), as\n'
                 '   ../rendering/flipHead.js records the roll\'s. */\n')
        fh.writelines(lines)
        for key in ('FACINGS', 'HEAD', 'ROWS', 'NECK_ROWS', 'BODY_ANCHORS', 'BODY_TOPS', 'HANDS'):
            fh.write(f'export const {key} = {json.dumps(tables[key], separators=(",", ":"))};\n')

    if o.preview:
        k3 = 3
        st = np.array(Image.open(os.path.join(out_dir, f'stand-{d}.png')).convert('RGBA'))
        row = np.concatenate([st] + [sheet[:, i * CELL:(i + 1) * CELL] for i in range(FRAMES)], axis=1)
        bigs = np.repeat(np.repeat(row, k3, axis=0), k3, axis=1)
        bg = Image.new('RGBA', (bigs.shape[1], bigs.shape[0]), (226, 222, 205, 255))
        bg.alpha_composite(Image.fromarray(bigs, 'RGBA'))
        from PIL import ImageDraw
        dr = ImageDraw.Draw(bg)
        hw, hh = (box[2] - box[0]) / 2, (box[3] - box[1]) / 2
        for i in range(FRAMES + 1):
            ox = i * CELL * k3
            dr.line((ox, FEET_AT * k3, ox + CELL * k3, FEET_AT * k3), fill=(150, 150, 150))
            x, y, t = (sx, sy, 0.0) if not i else frames[i - 1]
            c, s_ = np.cos(t), np.sin(t)
            pts = [(ox + (x + u * c - v * s_) / UP * k3, (y + u * s_ + v * c) / UP * k3)
                   for u, v in ((-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh))]
            dr.polygon(pts, outline=(220, 0, 0))
            cr = crown if not i else tables['BODY_TOPS'][f'hit-{d}-{i - 1}']
            dr.ellipse((ox + cr[0] / UP * k3 - 4, cr[1] / UP * k3 - 4, ox + cr[0] / UP * k3 + 4, cr[1] / UP * k3 + 4),
                       outline=(0, 120, 220), width=2)
        bg.save(o.preview)
    print(f'hit-{d}.png: {FRAMES} frames from {o.strip} (x{k:.4f}), {colours} colours; rows {tables["ROWS"][d]}, '
          f'neck {tables["NECK_ROWS"][d]}, head turned {turns}, misses {", ".join(f"{m:.0f}" for m in misses)}')


if __name__ == '__main__':
    main(sys.argv[1:])

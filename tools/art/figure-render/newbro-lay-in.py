#!/usr/bin/env python3
"""v2.3.7165: the new bro's run laid into the game behind ?newbro=1 (card ART;
docs/CHARACTER-REMAKE-PLAN.md part 5 step 5, part 9 job 5).

The render (./render.mjs --views ...) leaves his run in five facings, 12
frames of 128 px a facing, and the points of every frame.  The game needs,
besides the pictures, what it measures off today's run per frame, so the
pieces worn over him (hair, hats, beards, a weapon in his fist) ride the NEW
frames and not today's:

  - the head box per frame (tools/derive_body_anchors.py's own head_box)
    and the crown per frame (tools/derive_body_tops.py's own top_xy):
    body-anchors.json and body-tops.json's `jog-<dir>-<n>` entries;
  - his fists and head per frame (anchors.json's `jog-<dir>` lists), from
    the render's points (the built figure's fist bones);
  - each facing's crown and feet rows and neck row, the cycle's median
    (tables/look.js BODY_ROWS.jog, NECK_ROWS.jog);
  - the frames his boots land on (JOG_FOOT_FRAMES: the moments ./build.js
    finds a new boot planted, its `landings`; without them, the stride's
    phase 0 and 1/2);
  - his size: ONE scale for every facing (his figure is the same height in
    each; today's run needed a scale a facing because its art did not), the
    scale that makes him as tall as today's bro standing south;
  - his loop at the walk: the ground's pace under his planted boot (the
    build's strideOverHeight).

Writes public/sprites/newbro/run-<dir>.png (each a 256-colour picture with
one see-through colour) and src/rendering/newBroRun.js (made here: never
edit it by hand).

  python3 tools/art/figure-render/newbro-lay-in.py RENDER_FOLDER [--over-drawn]
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, os.path.join(REPO, 'tools'))
from derive_body_anchors import head_box  # noqa: E402  the same measure as today's run
from derive_body_tops import top_xy  # noqa: E402

DIRS = ['south', 'southwest', 'east', 'northeast', 'north']
CELL = 128
UP = 2                      # the game's frames are 256 a side (playerSprites.js upscaleToFrameHeight)
# today's bro standing south, as tall as the game draws him: tables/look.js
# BODY_ROWS.stand.south (crown 33, feet 221) x BODY_DIR_SCALE.stand.south 1.061
STAND_SOUTH_UNITS = (221 - 33 + 1) * 1.061
WALK = 150                  # world px a second (src/game/legSync.js LEG_WALK_SPEED)
LOCAL_SCALE, SIZE_MULT = 0.421875, 1.25   # tables/look.js LOCAL_BODY_SCALE, PLAYER_SIZE_MULT


def palette_png(rgba, path):
    """An RGBA picture of at most 256 colours (one of them see-through) as an
    8-bit palette picture: a byte a pixel on disk."""
    flat = rgba.reshape(-1, 4)
    flat = np.where(flat[:, 3:4] == 0, 0, flat)          # every clear pixel one colour
    cols, idx = np.unique(flat, axis=0, return_inverse=True)
    if len(cols) > 256:
        sys.exit(f'{path}: {len(cols)} colours, over 256')
    im = Image.fromarray(idx.reshape(rgba.shape[:2]).astype(np.uint8), 'P')
    im.putpalette([int(v) for c in cols for v in c[:3]] + [0] * (3 * (256 - len(cols))))
    im.info['transparency'] = bytes(int(c[3]) for c in cols)
    im.save(path, optimize=True, transparency=bytes(int(c[3]) for c in cols))


def main(argv):
    if not argv:
        sys.exit(__doc__)
    src = argv[0]
    # v2.3.7165: a facing laid in from a drawing (./newbro-strip.py) is never
    # overwritten by the render: the owner chose the drawings
    js = os.path.join(REPO, 'src', 'rendering', 'newBroRun.js')
    drawn = [ln.split(':')[0].strip('/* ') for ln in open(js) if ln.startswith('/*   ')] if os.path.exists(js) else []
    if drawn and '--over-drawn' not in argv:
        sys.exit(f'newBroRun.js has DRAWN facings ({", ".join(drawn)}): this would put the render over them. '
                 'Pass --over-drawn to mean it, then lay the drawings in again (./newbro-strip.py).')
    points = json.load(open(os.path.join(src, 'points.json')))['Run']
    marks = json.load(open(os.path.join(src, 'landmarks.json')))
    report = json.load(open(os.path.join(src, 'report.json')))
    out_dir = os.path.join(REPO, 'public', 'sprites', 'newbro')
    os.makedirs(out_dir, exist_ok=True)

    height_units = 94 * UP                               # the render's --height, in the game's units
    scale = STAND_SOUTH_UNITS / height_units
    anchors, tops, hands, rows, necks, n_frames = {}, {}, {}, {}, {}, None
    for d in DIRS:
        strip = np.array(Image.open(os.path.join(src, f'Run-{d}.png')).convert('RGBA'))
        n = strip.shape[1] // CELL
        n_frames = n if n_frames is None else n_frames
        if n != n_frames:
            sys.exit(f'Run-{d}.png: {n} frames, the others {n_frames}')
        palette_png(strip, os.path.join(out_dir, f'run-{d}.png'))
        crowns, feet, hand_list = [], [], []
        for k in range(n):
            cell = strip[:, k * CELL:(k + 1) * CELL]
            big = np.repeat(np.repeat(cell, UP, axis=0), UP, axis=1)
            hb = head_box(big)
            if hb:
                anchors[f'jog-{d}-{k}'] = {'head': hb}
            t = top_xy(big)
            if t:
                tops[f'jog-{d}-{k}'] = t
            solid = np.nonzero(big[..., 3] > 32)[0]
            crowns.append(int(solid.min()))
            feet.append(int(solid.max()))
            p = points[d][k]
            fist = lambda q: [round(q[0] * UP, 1), round(q[1] * UP, 1)]  # noqa: E731
            head = [hb['center'][0], hb['top'][1] + round(0.3 * hb['height'])] if hb else fist(p['head'])
            hand_list.append({'r': fist(p['fistR']), 'l': fist(p['fistL']), 'head': head})
        hands[f'jog-{d}'] = hand_list
        rows[d] = {'crown': int(np.median(crowns)), 'feet': int(np.median(feet))}
        necks[d] = int(round(np.median([q['neck'][1] for q in points[d]]) * UP))

    stride_px = marks['strideOverHeight'] * height_units * scale * LOCAL_SCALE * SIZE_MULT
    loop_ms = int(round(stride_px / WALK * 1000))
    feet_frames = (sorted({round(ph * n_frames) % n_frames for ph in marks['landings']})
                   if marks.get('landings') else [0, n_frames // 2])
    data = {
        # v2.3.7165: by facing (a drawn one, ./newbro-strip.py, has its own);
        # the game's mirrored facings read their source's landings
        'FRAMES': {d: n_frames for d in DIRS}, 'SCALE': round(scale, 4), 'LOOP_MS': loop_ms,
        'FOOT_FRAMES': {d: feet_frames for d in DIRS + ['west', 'northwest', 'southeast']},
        'ROWS': rows, 'NECK_ROWS': necks,
        'BODY_ANCHORS': anchors, 'BODY_TOPS': tops, 'HANDS': hands,
    }
    with open(js, 'w') as f:
        f.write('/* v2.3.7165: MADE by tools/art/figure-render/newbro-lay-in.py from the figure\n'
                '   render (card ART): the new bro\'s run, measured per frame -- never edit by\n'
                '   hand.  Read by ./newBro.js only while ?newbro=1 is on.  No imports. */\n')
        f.write(f'/* the render: {report["colours"]} colours, {n_frames} frames a facing, a stride '
                f'{marks["strideOverHeight"]} of his height ({round(stride_px)} world px a loop); '
                f'the motion: {json.dumps(marks.get("motion", "made here"))} */\n')
        for k, v in data.items():
            f.write(f'export const {k} = {json.dumps(v, separators=(",", ":"))};\n')
    print(f'{out_dir}: run-<dir>.png x5 ({n_frames} frames); {js}: scale {scale:.4f}, loop {loop_ms} ms at the walk, '
          f'rows {rows}')


if __name__ == '__main__':
    main(sys.argv[1:])

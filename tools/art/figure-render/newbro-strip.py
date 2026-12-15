#!/usr/bin/env python3
"""v2.3.7165: a DRAWN run strip laid into the game behind ?newbro=1 (card ART;
docs/CHARACTER-REMAKE-PLAN.md, method C).

The owner chose drawn frames over the 3D figure (2026-12-08: "This 3d still
doesn't look very good ... I'm thinking nano banana 3 sprite sheets in 2d
would just be better").  An image maker draws one facing's run as a strip:
one row of frames, the same man, a see-through ground (the mannequin page's
step 4, today's run for that facing as the guide).  This lays ONE facing in,
in place of whatever ./newbro-lay-in.py laid in for it; the other facings
stay as they are:

  - the figures are found by their columns (anything solid) and cut apart;
  - ONE size for every frame: the cycle's median height made as tall as
    today's run in that facing (tables/look.js BODY_ROWS.jog x
    BODY_DIR_SCALE.jog), at the new bro's one scale (newBroRun.js SCALE);
  - each frame centred on its head (running toward you or away, the head is
    what holds still), the head alone: the run under the crown, never a
    fist swung up beside it (head_mid); the strip's own rows kept, one
    shift for all, so the head's bob and the feet are as drawn;
  - made small (premultiplied, so no dark fringe), its edge made hard (the
    game's sheets have no half-clear pixels), and 255 colours plus one
    see-through for the whole sheet;
  - measured as ./newbro-lay-in.py measures: the crown per frame
    (tools/derive_body_tops.py top_xy), the facing's crown, feet and neck
    rows (the cycle's median); and the head box per frame in
    tools/derive_body_anchors.py's form, by its own measure here
    (head_box_drawn): today's head_box takes the widest row in his top 90
    as the head's, right for today's bro, whose head IS his widest part,
    but on a man of a man's build that row is his shoulders, and it boxed
    his head and chest together (the chin read at his navel); in profile
    or three-quarters, where his shoulder meets his jaw with no pinch, his
    head as tall as facing you (REF, laid in first);
  - his fists: a drawing carries no skeleton, so today's run's fists for
    the frame the drawing was made from (the guide: today's run from its
    first landing, one cycle in as many frames), moved with his head, sized
    from today's scale to his, and put on him where they miss (a weapon in
    his hand follows them);
  - a bounce (--bounce, cell px): his head's whole rise and fall in the
    run, the same in every facing: what the drawing carries, topped up by a
    lift lowest just after a boot lands and highest with both feet off the
    ground (top_up(), bounce()); the rows the game stands him on measured
    without the lift;
  - the frames a boot lands on: --feet, read off the strip (a drawing has
    no ground to measure them on): the frame a boot comes down after he
    was off the ground (his lowest point back on the line).

Writes public/sprites/newbro/run-<dir>.png and rewrites that facing's rows
in src/rendering/newBroRun.js (never edit that file by hand).

  python3 tools/art/figure-render/newbro-strip.py STRIP.png --dir south --feet 2,6
"""
import argparse
import json
import os
import re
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

CELL, UP = 128, 2           # a sheet's frame, and the game's 256-unit frame over it
FEET_AT = 112               # the cycle's median lowest row in the 128 cell
BOUNCE = 5                  # his head's whole rise and fall in a run, cell px (see top_up()); v2.3.7165: 8 tried ("Try bigger bob"), then "Go back to the 5 point bob"
HEAD_ROWS = 0.16            # the top of a figure the head's centre is read in (of its height)
REF = 'south'               # the facing whose head the others' measure falls back to: facing you, his neck always shows
MIRRORS = {'west': 'east', 'northwest': 'northeast', 'southeast': 'southwest'}
JS = os.path.join(REPO, 'src', 'rendering', 'newBroRun.js')


def look_tables():
    """today's jog tables (tables/look.js), read by node: the one copy."""
    src = ("import('./src/rendering/tables/look.js').then((m) => console.log(JSON.stringify("
           "{scale: m.BODY_DIR_SCALE.jog, rows: m.BODY_ROWS.jog, feet: m.JOG_FOOT_FRAMES})))")
    return json.loads(subprocess.check_output(['node', '-e', src], cwd=REPO))


def read_run():
    """newBroRun.js's tables, in order: `export const NAME = <json>;` a line."""
    tables, notes = {}, []
    for line in open(JS):
        m = re.match(r'export const (\w+) = (.*);\s*$', line)
        if m:
            tables[m.group(1)] = json.loads(m.group(2))
        elif not tables:
            notes.append(line)
    return tables, notes


def figures(alpha):
    """the strip's figures: runs of columns with anything solid, a gap of
    a few clear columns allowed inside one (a hand held apart from him)."""
    cols = (alpha > 127).any(axis=0)
    runs, start, gap = [], None, 0
    for x, on in enumerate(cols):
        if on:
            start = x if start is None else start
            gap = 0
        elif start is not None:
            gap += 1
            if gap > 12:
                runs.append((start, x - gap))
                start, gap = None, 0
    if start is not None:
        runs.append((start, len(cols) - 1 - gap))
    return [r for r in runs if r[1] - r[0] > 20]


def head_mid(rows):
    """the middle of his head across, in the rows under his crown: row by
    row the run of solid pixels through it, from the crown down.  v2.3.7165:
    never every solid column in those rows: the owner, *"Southwest frame
    character jumps around the time of the arm backswing"*: running
    down-left, his back fist swings up beside his head in frame 8, was
    counted as head, and that frame was centred 17 strip px (5 cell px) off."""
    xs = np.nonzero(rows[0])[0]
    cx, lo, hi = (int(xs.min()) + int(xs.max())) // 2, None, None
    for line in rows:
        if not line[cx]:
            continue
        a = b = cx
        while a > 0 and line[a - 1]:
            a -= 1
        while b < len(line) - 1 and line[b + 1]:
            b += 1
        lo, hi = (a, b) if lo is None else (min(lo, a), max(hi, b))
        cx = (a + b) // 2
    return (lo + hi) / 2


def bounce(n, landings, top):
    """his lift in each frame, cell px: a cosine a step, lowest a quarter
    step after a boot lands (the foot flat under him, his knee bent), his
    highest three quarters on (both feet off the ground), half way at the
    landing itself and at the push-off.  v2.3.7165: the owner, "maybe a
    slight bounce when the leg lifts off the ground? It's perfectly straight
    when running like the character glides around": the strips carry only
    the bob the image maker drew (none running away, 5 px running right),
    so this lift tops each up to the same rise and fall (top_up(); a
    fraction of a pixel is fine: each frame is resampled onto the cell to
    the sub-pixel).  First
    lowest ON the landing frame; moved a quarter step when the owner's new
    running-right strip showed him in the air the frame before each landing
    (a runner is highest in the air, lowest over his planted foot)."""
    out = []
    for k in range(n):
        last = max([L for L in landings if L <= k] or [landings[-1] - n])
        nxt = min([L for L in landings if L > k] or [landings[0] + n])
        p = (k - last) / (nxt - last)
        out.append(round(float(top * (1 - np.cos(2 * np.pi * (p - 0.25))) / 2), 3))
    return out


def top_up(drawn, landings, total):
    """the lift (bounce()'s top) that makes his head's whole rise and fall
    `total` cell px, given the crown the drawing has in each frame (cell px,
    down): the least that does.  v2.3.7165: 4 px added to every facing bobbed
    him from 4 px (running away: that strip is drawn level) to 8 (running
    right: that strip already rises 5 px into its two frames in the air);
    the world's up and down is the same whichever way he faces, so the
    bounce is set by its sum, 5 px (south 1 drawn and 4 added, southwest 2
    and 3, east 5 and none, northeast 5 and 1, north none and 5)."""
    drawn = np.asarray(drawn, float)
    best = (abs(float(np.ptp(drawn)) - total), 0.0)
    for top in np.arange(0.05, 2 * total + 0.001, 0.05):
        miss = abs(float(np.ptp(drawn - np.array(bounce(len(drawn), landings, top)))) - total)
        if miss < best[0] - 1e-9:
            best = (miss, round(float(top), 2))
    return best[1]


def sample(pre, box, size):
    """premultiplied pixels (float) of the strip's box, resampled to size
    (PIL's area-aware Lanczos, to the sub-pixel), then a hard edge: the colour
    of a pixel half clear is its solid part's, never its mix with the clear
    ground (the game's sheets have no half-clear pixels)."""
    out = np.stack([np.array(Image.fromarray(pre[..., c], 'F').resize(size, Image.LANCZOS, box=box))
                    for c in range(4)], axis=2)
    al = np.clip(out[..., 3], 0, 255)
    keep = al >= 128
    rgb = np.where(keep[..., None], out[..., :3] / np.maximum(al[..., None], 1e-6) * 255, 0)
    return np.concatenate([np.clip(rgb, 0, 255), keep[..., None] * 255.0], axis=2).round().astype(np.uint8)


def head_box_drawn(big, expect=None):
    """the head box (tools/derive_body_anchors.py's form) of a figure whose
    shoulders are wider than his head: down from the crown, the run of
    solid pixels under it widens to the head's widest, narrows past the jaw
    (under 0.8 of that), and the head ends at the narrowest row there, the
    neck, where the run starts to widen again into the shoulders.  Above
    the neck a side that jumps out more than 6 px in a row is something
    beside his head, not head (a raised fist), and is cut back."""
    solid = big[..., 3] > ALPHA_THRESHOLD
    rows = np.nonzero(solid.any(axis=1))[0]
    if not len(rows):
        return None
    top = int(rows[0])
    xs = np.nonzero(solid[top])[0]
    cx = (int(xs.min()) + int(xs.max())) // 2
    spans, widest, neck = [], 0, None
    for r in range(top, min(big.shape[0], top + 120)):
        line = solid[r]
        if not line[cx]:
            break
        x0 = x1 = cx
        while x0 > 0 and line[x0 - 1]:
            x0 -= 1
        while x1 < len(line) - 1 and line[x1 + 1]:
            x1 += 1
        if neck is None and len(spans) >= 4:
            # v2.3.7165: a fist raised beside his head (Gemini's running
            # down-left, frame 8) joins the run: the head's edge moves a few
            # px a row, so a sudden jump on one side is not head
            if x0 < spans[-1][2] - 6:
                x0 = spans[-1][2]
            if x1 > spans[-1][3] + 6:
                x1 = spans[-1][3]
        w = x1 - x0 + 1
        if neck is None and widest and w < 0.8 * widest:
            neck = (r, w)
        if neck is not None:
            if w > neck[1] + 6:
                break
            if w <= neck[1]:
                neck = (r, w)
        else:
            widest = max(widest, w)
        spans.append((r, w, x0, x1))
        cx = (x0 + x1) // 2
    if expect and (neck is None or not 0.75 * expect <= neck[0] - top + 1 <= 1.3 * expect):
        # in profile or three-quarters his shoulder meets his jaw with no
        # pinch between (the run above ends at his waist): his head as tall
        # as facing you (REF's), as wide as its top four fifths
        bottom = top + int(round(expect)) - 1
        head = [s for s in spans if s[0] <= top + 0.8 * expect]
        if not head:
            return None
        left, right = min(s[2] for s in head), max(s[3] for s in head)
    elif neck is None:
        return None
    else:
        head = [s for s in spans if s[0] <= neck[0]]
        left, right, bottom = min(s[2] for s in head), max(s[3] for s in head), neck[0]
    mid = (left + right) // 2
    return {'top': [mid, top], 'bottom': [mid, bottom], 'left': [left, (top + bottom) // 2],
            'right': [right, (top + bottom) // 2], 'center': [mid, (top + bottom) // 2],
            'width': right - left + 1, 'height': bottom - top + 1}


def head_fit(tables):
    """v2.3.7165: his head on his run against his head standing, a facing
    (the owner: "East run still looks a little weird I think objects like
    hats sit a little small on it?").  A hat, hair, a beard, glasses and eyes
    are fitted to today's STANDING head, and on his run the game sizes them
    as standing times this (newBro.js newBroHeadFit): the run's head's width
    (the median of its frames' head boxes, head_box_drawn) over the standing
    figure's (today's stand-<dir>.png, by the same measure), both in the
    256 frame, so each sits on his running head as it sits standing."""
    fit = {}
    for f in ['south', 'southwest', 'east', 'northeast', 'north']:
        run = [a['head']['width'] for k, a in tables['BODY_ANCHORS'].items()
               if k.startswith(f'jog-{f}-') and a.get('head')]
        stand = head_box_drawn(np.array(Image.open(os.path.join(
            REPO, 'public', 'sprites', 'player', f'stand-{f}.png')).convert('RGBA')))
        if run and stand:
            fit[f] = round(float(np.median(run)) / stand['width'], 3)
    return fit


def onto(q, solid):
    """a point moved onto the figure if it is off him: the nearest solid
    pixel (today's fists, moved onto his frame, can land in the air beside
    an arm drawn a little differently; a weapon in his fist would float)."""
    y, x = int(round(q[1])), int(round(q[0]))
    if 0 <= y < UP * CELL and 0 <= x < UP * CELL and ((solid[:, 0] == y) & (solid[:, 1] == x)).any():
        return q
    k = int(np.argmin((solid[:, 0] - q[1]) ** 2 + (solid[:, 1] - q[0]) ** 2))
    return [float(solid[k, 1]), float(solid[k, 0])]


def palette_png(rgba, path):
    """the sheet as 255 colours (one set for all its frames) plus one clear."""
    solid = rgba[..., 3] > 0
    px = rgba[solid][:, :3]
    q = Image.fromarray(px.reshape(1, -1, 3), 'RGB').quantize(255, method=Image.Quantize.MEDIANCUT,
                                                               dither=Image.Dither.NONE)
    pal = np.array(q.getpalette()[:255 * 3], dtype=np.uint8).reshape(-1, 3)
    idx = np.zeros(rgba.shape[:2], np.uint8)
    idx[solid] = np.array(q).reshape(-1) + 1
    im = Image.fromarray(idx, 'P')
    im.putpalette([0, 0, 0] + [int(v) for v in pal.reshape(-1)] + [0] * (3 * (256 - 1 - len(pal))))
    trans = bytes([0] + [255] * 255)
    im.save(path, optimize=True, transparency=trans)
    out = np.zeros_like(rgba)
    out[solid, :3] = pal[idx[solid] - 1]
    out[solid, 3] = 255
    return out, len(pal) + 1


def placements(src, d, feet, lift_px, tables=None):
    """v2.3.7165: where each frame of a drawn run strip goes in its cell (main's
    own measure, kept in one place so his run's ARMOUR, cut from Gemini's edits
    of the same strip, lands texel for texel on the frame it was cut from:
    ./newbro-gear.py --run).  `src` the strip (RGBA, a see-through ground),
    `feet` the frames a boot lands on, `lift_px` the bounce (cell px).  Returns
    (boxes, k, base, lift, added): a figure each, its columns, rows, head's
    middle and its cell's top-left in strip px (`sx`, `sy`; the cell CELL / k
    strip px square); k strip px -> cell px; base the cycle's median foot row;
    lift each frame's rise (cell px); added the bounce topped up"""
    runs = figures(src[..., 3])
    n = len(runs)
    if n < 4:
        sys.exit(f'{n} figures found; a run strip has 6 to 12')
    solid = src[..., 3] > 127
    boxes = []
    for x0, x1 in runs:
        rows = np.nonzero(solid[:, x0:x1 + 1].any(axis=1))[0]
        top, bot = int(rows.min()), int(rows.max())
        hrows = solid[top:top + max(8, int((bot - top) * HEAD_ROWS)), x0:x1 + 1]
        boxes.append({'x0': x0, 'x1': x1, 'top': top, 'bot': bot, 'cx': x0 + head_mid(hrows)})
    tables = tables or read_run()[0]
    look = look_tables()
    # as tall as today's run in this facing, at his one scale (256 units)
    old = look['rows'][d]
    want_units = (old['feet'] - old['crown'] + 1) * look['scale'][d] / tables['SCALE']
    heights = [b['bot'] - b['top'] + 1 for b in boxes]
    k = want_units / UP / float(np.median(heights))          # strip px -> 128-cell px
    base = float(np.median([b['bot'] for b in boxes]))
    added = top_up([(b['top'] - base) * k for b in boxes], feet, lift_px)
    lift = bounce(n, feet, added)
    for i, b in enumerate(boxes):
        # the cell over the strip: its head's centre on the cell's middle, the
        # cycle's median foot on FEET_AT, to the sub-pixel
        b['sx'], b['sy'] = b['cx'] - (CELL / 2) / k, base - FEET_AT / k + lift[i] / k
    return boxes, k, base, lift, added


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('strip')
    ap.add_argument('--dir', required=True, choices=['south', 'southwest', 'east', 'northeast', 'north'])
    ap.add_argument('--feet', required=True, help='the frames a boot lands on, e.g. 2,6')
    ap.add_argument('--bounce', type=float, default=BOUNCE, help=f"his head's whole rise and fall, cell px (default {BOUNCE})")
    ap.add_argument('--preview', help='also write the laid-in frames, big, to this PNG')
    o = ap.parse_args(argv)
    d = o.dir

    src = np.array(Image.open(o.strip).convert('RGBA'))
    tables, notes = read_run()
    feet_new = sorted({int(v) % max(1, len(figures(src[..., 3]))) for v in o.feet.split(',')})
    boxes, k, base, lift, added = placements(src, d, feet_new, o.bounce, tables)
    n = len(boxes)
    a = src[..., 3:4].astype(np.float32) / 255
    pre_all = np.concatenate([src[..., :3] * a, a * 255], axis=2).astype(np.float32)
    span = CELL / k                                           # a cell, in strip px
    sheet = np.zeros((CELL, CELL * n, 4), np.uint8)
    for i, b in enumerate(boxes):
        sx, sy = b['sx'], b['sy']
        if b['x0'] < sx or b['x1'] + 1 > sx + span or b['top'] < sy or b['bot'] + 1 > sy + span:
            sys.exit(f'frame {i}: the figure runs off the {CELL} px cell')
        # this figure alone, on clear ground (the cell is wider than its slot)
        gx0, gy0 = int(np.floor(sx)) - 4, int(np.floor(sy)) - 4
        gx1, gy1 = int(np.ceil(sx + span)) + 4, int(np.ceil(sy + span)) + 4
        pre = np.zeros((gy1 - gy0, gx1 - gx0, 4), np.float32)
        cx0, cx1 = max(gx0, b['x0'] - 6), min(gx1, b['x1'] + 7, src.shape[1])
        cy0, cy1 = max(gy0, 0), min(gy1, src.shape[0])
        pre[cy0 - gy0:cy1 - gy0, cx0 - gx0:cx1 - gx0] = pre_all[cy0:cy1, cx0:cx1]
        box = (sx - gx0, sy - gy0, sx - gx0 + span, sy - gy0 + span)
        sheet[:, i * CELL:(i + 1) * CELL] = sample(pre, box, (CELL, CELL))

    out_dir = os.path.join(REPO, 'public', 'sprites', 'newbro')
    sheet, colours = palette_png(sheet, os.path.join(out_dir, f'run-{d}.png'))

    look = look_tables()
    scale_new = tables['SCALE']
    # what the game measures off a run (as ./newbro-lay-in.py does)
    anchors = json.load(open(os.path.join(REPO, 'public', 'sprites', 'player', 'anchors.json')))[f'jog-{d}']
    old_heads = json.load(open(os.path.join(REPO, 'public', 'sprites', 'player', 'body-anchors.json')))
    resize = look['scale'][d] / scale_new                   # today's units -> his
    crowns, feet, necks, hands = [], [], [], []
    for key in list(tables['BODY_ANCHORS']):
        if key.startswith(f'jog-{d}-'):
            del tables['BODY_ANCHORS'][key]
    for key in list(tables['BODY_TOPS']):
        if key.startswith(f'jog-{d}-'):
            del tables['BODY_TOPS'][key]
    m = len(anchors)
    # today's run as the guide showed it (the mannequin page's step 4, the
    # guide strips): its frames from its first landing over one cycle, two
    # steps (south-west's loop is two cycles: JOG_FOOT_FRAMES has 4 landings)
    old_feet = look['feet'][d]
    span = (old_feet[2] - old_feet[0]) if len(old_feet) >= 4 else m
    expect = None
    if d != REF:
        hs = [v['head']['height'] for k, v in tables['BODY_ANCHORS'].items() if k.startswith(f'jog-{REF}-')]
        drawn_ref = any(ln.startswith(f'/*   {REF}: ') for ln in notes)
        expect = float(np.median(hs)) if hs and drawn_ref else None
    for i in range(n):
        big = np.repeat(np.repeat(sheet[:, i * CELL:(i + 1) * CELL], UP, axis=0), UP, axis=1)
        hb = head_box_drawn(big, expect)
        if hb:
            tables['BODY_ANCHORS'][f'jog-{d}-{i}'] = {'head': hb}
            necks.append(hb['bottom'][1] + lift[i] * UP)
        t = top_xy(big)
        if t:
            tables['BODY_TOPS'][f'jog-{d}-{i}'] = t
        rows = np.nonzero(big[..., 3] > 32)[0]
        crowns.append(int(rows.min()) + lift[i] * UP)     # the rows on the ground: without the lift,
        feet.append(int(rows.max()) + lift[i] * UP)       # which the game must never stand him on
        # today's frame this one was drawn from: frame i of the guide
        j = (old_feet[0] + int(round(i * span / n))) % m
        # moved with his head: across from its centre line, down from its
        # crown (today's head is twice his, so its centre sits far lower on
        # the body: by the centre, his fists rode up to his collar)
        ob = old_heads[f'jog-{d}-{j}']['head']
        oc = [ob['center'][0], ob['top'][1] if isinstance(ob['top'], list) else ob['top']]   # a few old entries keep the top as a row alone
        nc = [hb['center'][0], hb['top'][1]] if hb else [CELL, crowns[-1]]
        mv = lambda q: [round(nc[0] + (q[0] - oc[0]) * resize, 1), round(nc[1] + (q[1] - oc[1]) * resize, 1)]  # noqa: E731
        head = [hb['center'][0], hb['top'][1] + round(0.3 * hb['height'])] if hb else mv(anchors[j]['head'])
        solid = np.argwhere(big[..., 3] > ALPHA_THRESHOLD)
        hands.append({'r': onto(mv(anchors[j]['r']), solid), 'l': onto(mv(anchors[j]['l']), solid), 'head': head})
    tables['HANDS'][f'jog-{d}'] = hands
    tables['ROWS'][d] = {'crown': int(round(np.median(crowns))), 'feet': int(round(np.median(feet)))}
    tables['NECK_ROWS'][d] = int(round(np.median(necks))) if necks else tables['NECK_ROWS'][d]

    # per facing: the frames and the landings (mirrored facings read their source's)
    fr, ff = tables['FRAMES'], tables['FOOT_FRAMES']
    fr = fr if isinstance(fr, dict) else {x: fr for x in tables['ROWS']}
    ff = ff if isinstance(ff, dict) else {x: ff for x in tables['ROWS']}
    fr[d] = n
    ff[d] = feet_new
    for mirror, source in MIRRORS.items():
        ff[mirror] = ff.get(source, ff['south'])
    tables['FRAMES'], tables['FOOT_FRAMES'] = fr, ff
    tables['HEAD_FIT'] = head_fit(tables)

    # the notes: the render's first, then a line a drawn facing
    lines = [ln for ln in notes if ln.startswith('/*   ') and not ln.startswith(f'/*   {d}: ')]
    lines.append(f'/*   {d}: {os.path.basename(o.strip)}, {n} frames, {colours} colours, '
                 f'boots down on {ff[d]}, a bounce of {o.bounce:g} px ({added:g} added) */\n')
    drawn = [ln for ln in notes if not ln.startswith('/* drawn: ') and not ln.startswith('/*   ')]
    drawn.append('/* drawn: the facings laid in from a drawn strip (./newbro-strip.py), in place of the render\'s */\n')
    drawn += sorted(lines, key=lambda ln: ['south', 'southwest', 'east', 'northeast', 'north'].index(ln[5:].split(':')[0]))
    with open(JS, 'w') as f:
        f.writelines(drawn)
        for key, v in tables.items():
            f.write(f'export const {key} = {json.dumps(v, separators=(",", ":"))};\n')

    if o.preview:
        bigs = np.repeat(np.repeat(sheet, 3, axis=0), 3, axis=1)
        bg = Image.new('RGBA', (bigs.shape[1], bigs.shape[0]), (226, 222, 205, 255))
        bg.alpha_composite(Image.fromarray(bigs, 'RGBA'))
        bg.save(o.preview)
    print(f'run-{d}.png: {n} frames from {o.strip} (x{k:.4f}), {colours} colours; '
          f'rows {tables["ROWS"][d]}, neck {tables["NECK_ROWS"][d]}, boots down on {ff[d]}')


if __name__ == '__main__':
    main(sys.argv[1:])

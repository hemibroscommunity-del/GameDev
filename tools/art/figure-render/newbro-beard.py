#!/usr/bin/env python3
"""v2.3.7165: his BEARD, cut from Gemini's edit of his own standing picture
(card ART; ?newbro=1).

The owner, of the menus' figure: "Beard needs replaced to fit new character
and be occluded in frame 4 and 5 (just doesn't exist)".  Today's beard
(public/sprites/traits/facialhair/beard/) is drawn for today's face and ships
three facings: on his face it sits wrong, and from behind there is none.  So
it is not drawn alone: the mannequin page's step 6 has Gemini EDIT his
standing picture (public/tools/mannequin/his-standing.png: ./grid-strip.py's
cut of the owner's standing sheet, on white, at half size), adding a beard
and changing nothing else, and this cuts the beard out as the difference:

  - the edit lined up with the picture figure by figure: Gemini gives an
    edit back at its own size and shape, its figures spread out (the
    owner's first came back 16:9 for a 1.6:1 picture, every figure at one
    scale, each moved sideways), so the scale is fitted from the figures'
    crowns and boots, and each figure's sideways place from its legs
    (fitted()); then each a few pixels each way over his body below the
    head, where nothing changed, and its colours matched there (a shift a
    channel: an edit often comes back a shade warmer or darker all over);
  - the beard: where the two differ (a colour distance over DIFF, each
    blurred a pixel first, so the edit's resampling is not counted) in the
    top of each figure (HEAD_SHARE of its height), the holes inside closed
    (the beard's dark lines sit on his old jaw and mouth lines, which match),
    only the patches touching his head kept (a beard grows from his face)
    and specks dropped; nothing found in a facing is a facing with no beard
    (his back, as the owner said: "just doesn't exist"); past his outline,
    less the pixels that are the edit's ground blended into the beard's edge
    (washed(): the owner saw "a small grayish outline on his beard");
  - laid into his standing's own cells by ./newbro-stand.py's placements
    (the same box a facing's figure was cut by), so it sits on his face as
    drawn, and from behind only what Gemini showed past his head: the world's
    128 frame (public/sprites/newbro/beard/<dir>.png) and the menus' 256
    (.../beard/hi/<dir>.png), hard-edged, 255 colours and one see-through;
  - placed as a trait is (meta.json: full frame, its anchor his standing
    crown, `scale` the inverse of his standing head fit, so newBro.js
    newBroHeadFit leaves it his size standing and sizes it by his running
    head on his run);
  - the facings it was found in, src/rendering/newBroBeard.js FACINGS (never
    edit by hand): the game wears it in place of today's beard only once
    that list has a facing (newBro.js newBroBeard).

  python3 tools/art/figure-render/newbro-beard.py EDIT.png [--preview OUT.png]
"""
import argparse
import importlib.util
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


STRIP = _load('newbro_strip', 'newbro-strip.py')   # sample(), palette_png()
STAND = _load('newbro_stand', 'newbro-stand.py')   # placements(), ORDER, his standing's tables
GRID = _load('grid_strip', 'grid-strip.py')        # components()
CELL, UP = STRIP.CELL, STRIP.UP
SHEET = os.path.join(REPO, 'docs', 'design', 'owner-2026-12-08-mannequin', 'stand-gemini.png')   # his standing, cut
BEFORE = os.path.join(REPO, 'public', 'tools', 'mannequin', 'his-standing.png')   # what Gemini was given
OUT = os.path.join(REPO, 'public', 'sprites', 'newbro', 'beard')
JS = os.path.join(REPO, 'src', 'rendering', 'newBroBeard.js')
DIFF = 45          # colour distance (RGB, each blurred a pixel) over which a pixel changed
HEAD_SHARE = 0.42  # the top of a figure a beard is looked for in (crown to the top of his chest)
SPECK = 0.08       # a changed patch under this share of a facing's largest is not beard (the edit's noise)
EDGE = 200         # a pixel of either picture darker than this (its darkest channel) is a figure's, finding them
NUDGE = 4          # a figure lined up on its own, this many pixels each way
TOUCH = 2          # a beard patch this near his head (the picture's px) is his
INK = 235          # a pixel of the picture darker than this (its darkest channel) is him, not the white
WASHED_LIGHT, WASHED_COLOUR = 0.85, 0.5   # past his outline, a pixel this much lighter AND greyer than his beard is the ground's (washed())


def rgb(path, size=None):
    im = Image.open(path).convert('RGB')
    if size and im.size != size:
        im = im.resize(size, Image.LANCZOS)
    return np.asarray(im, dtype=np.float32)


def figures_in(a):
    """the figures of a picture on white, left to right: (top, bottom + 1,
    legs' left, legs' right + 1), the legs the bottom 40% of each"""
    ink = a.min(axis=2) < EDGE
    cols = np.nonzero(ink.sum(axis=0) > 2)[0]
    runs, s, q = [], cols[0], cols[0]
    for v in cols[1:]:
        if v > q + 12:
            runs.append((s, q))
            s = v
        q = v
    runs.append((s, q))
    out = []
    for x0, x1 in (r for r in runs if r[1] - r[0] > 30):
        rows = np.nonzero(ink[:, x0:x1 + 1].sum(axis=1) > 1)[0]
        top, bot = int(rows.min()), int(rows.max())
        ly = int(top + 0.6 * (bot - top))
        lc = np.nonzero(ink[ly:bot + 1, x0:x1 + 1].any(axis=0))[0]
        out.append((top, bot + 1, int(x0 + lc.min()), int(x0 + lc.max()) + 1))
    return out


def fitted(edit_path, mine, size):
    """the edit, figure by figure, on the picture's pixels: `mine` is the
    picture's figures (as figures_in), `size` its (W, H).  One scale and one
    rise for all (fitted to the crowns and boots), each figure's own
    sideways shift (from its legs).  A list of (RGB, fit note) a figure."""
    im = (edit_path if isinstance(edit_path, Image.Image) else Image.open(edit_path)).convert('RGB')   # v2.3.7165: or a picture (newbro-gear.py prepared)
    theirs = figures_in(np.asarray(im, dtype=np.float32))
    if len(theirs) != len(mine):
        sys.exit(f'{edit_path}: {len(theirs)} figures found; his standing is {len(mine)}')
    m, t = np.array(mine, float), np.array(theirs, float)
    X, Y = m[:, :2].ravel(), t[:, :2].ravel()
    k, c = np.linalg.lstsq(np.vstack([X, np.ones_like(X)]).T, Y, rcond=None)[0]
    off = float(np.abs(Y - (k * X + c)).max())
    out = []
    for f, g in zip(m, t):
        cx = float(((g[2] - k * f[2]) + (g[3] - k * f[3])) / 2)
        warp = im.transform(size, Image.AFFINE, (k, 0, cx, 0, k, c), resample=Image.BICUBIC, fillcolor=(255, 255, 255))
        out.append((np.asarray(warp, dtype=np.float32), f'x{1 / k:.4f}, crowns and boots within {off:.1f} px'))
    return out


def moved(b, dy, dx):
    """b moved by (dy, dx), white where nothing came in"""
    out = np.full_like(b, 255)
    h, w = b.shape[:2]
    sy, ty = (slice(0, h - dy), slice(dy, h)) if dy >= 0 else (slice(-dy, h), slice(0, h + dy))
    sx, tx = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx))
    out[ty, tx] = b[sy, sx]
    return out


def blur(x):
    return np.asarray(Image.fromarray(x.astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)), dtype=np.float32)


def filled(mask):
    """the mask with its holes closed: clear patches touching no edge"""
    lab, n = GRID.components(~mask)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    out = mask.copy()
    for i in range(1, n + 1):
        if i not in edge:
            out |= lab == i
    return out


def kept(mask, head):
    """the mask's patches that touch his head (a beard grows from his face:
    a change anywhere else is the edit's noise), less its specks (patches
    under SPECK of the largest)"""
    lab, n = GRID.components(mask)
    if not n:
        return mask
    near = np.asarray(Image.fromarray(head.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(2 * TOUCH + 1))) > 0
    touching = set(np.unique(lab[near & mask]))
    sizes = np.bincount(lab.ravel(), minlength=n + 1)
    ok = [i for i in range(1, n + 1) if i in touching]
    if not ok:
        return np.zeros_like(mask)
    big = max(sizes[i] for i in ok)
    return np.isin(lab, [i for i in ok if sizes[i] >= SPECK * big])


def washed(mask, e, ground):
    """v2.3.7165: the beard's pixels past his outline that are Gemini's ground
    blended into its edge, not beard.  The owner, of the beard laid in:
    "There's still a small grayish outline on his beard": where it hangs past
    his face its outermost pixels were greys (lightness 140 to 225, hardly any
    colour) -- the edit's light ground mixed into the edge, and the change
    found a pixel past the edge besides (measured blurred).  Blending with a
    grey ground makes a pixel lighter AND greyer, by the same share, so one
    is dropped when both say it is under a share of beard: lighter than
    WASHED_LIGHT of the way from the ground to his beard's middle lightness,
    and under WASHED_COLOUR of his beard's colour (max - min channel).  His
    beard's dark lines (dark, hardly any colour) and its light strands (light,
    brown) each fail one test and stay; inside his outline nothing is touched."""
    inside = mask & ~ground
    if not (mask & ground).any() or not inside.any():
        return mask
    light = e.mean(axis=2)
    colour = e.max(axis=2) - e.min(axis=2)
    clear = ground & ~mask
    g = float(np.median(light[clear])) if clear.any() else 255.0
    b, c = float(np.median(light[inside])), max(1.0, float(np.median(colour[inside])))
    share_light = (g - light) / max(1.0, g - b)
    return mask & ~(ground & (share_light < WASHED_LIGHT) & (colour / c < WASHED_COLOUR))


def stand_tables():
    """his standing's crowns and head fits, as newbro-stand.py wrote them (src/rendering/newBroStand.js)"""
    out = {}
    for line in open(os.path.join(REPO, 'src', 'rendering', 'newBroStand.js')):
        for key in ('BODY_TOPS', 'HEAD_FIT'):
            if line.startswith(f'export const {key} = '):
                out[key] = json.loads(line.split(' = ', 1)[1].rstrip().rstrip(';'))
    return out


def lined_up(before, edit, box):
    """the edit moved, a few pixels each way, onto the picture over a figure's body below his head"""
    y0, y1, x0, x1 = box
    a = blur(before[y0:y1, x0:x1])
    best = None
    for ny in range(-NUDGE, NUDGE + 1):
        for nx in range(-NUDGE, NUDGE + 1):
            e = moved(edit, ny, nx)
            err = np.abs(blur(e[y0:y1, x0:x1]) - a).mean()
            if best is None or err < best[0]:
                best = (err, ny, nx)
    e = moved(edit, best[1], best[2])
    fig = before[y0:y1, x0:x1].min(axis=2) < INK          # his body, not the white
    shift = (before[y0:y1, x0:x1][fig] - e[y0:y1, x0:x1][fig]).mean(axis=0) if fig.any() else np.zeros(3)
    return np.clip(e + shift, 0, 255), best


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('edit', help="Gemini's edit of public/tools/mannequin/his-standing.png")
    ap.add_argument('--preview', help='also write the beard on his standing, big, to this PNG')
    o = ap.parse_args(argv)

    before = rgb(BEFORE)
    H, W = before.shape[:2]
    sheet = np.array(Image.open(SHEET).convert('RGBA'))
    scx, scy = sheet.shape[1] / W, sheet.shape[0] / H   # the sheet's pixels over the picture's
    tables = stand_tables()
    places = STAND.placements(sheet, SHEET)
    solid = sheet[..., 3] > 127
    mine = []                                     # the picture's figures, from the sheet's own cut (as figures_in)
    for _, p in places:
        ly = int(p['top'] + 0.6 * (p['bot'] - p['top']))
        lc = np.nonzero(solid[ly:p['bot'] + 1, p['x0']:p['x1'] + 1].any(axis=0))[0]
        mine.append((p['top'] / scy, (p['bot'] + 1) / scy, (p['x0'] + lc.min()) / scx, (p['x0'] + lc.max() + 1) / scx))
    edits = fitted(o.edit, mine, (W, H))
    M = 4 + int(np.ceil(max(max(-q['sx'] / scx, -q['sy'] / scy, (q['sx'] + q['span']) / scx - W,
                                (q['sy'] + q['span']) / scy - H) for _, q in places)))
    M = max(M, 4)                                 # a clear margin round the picture, for a cell's box past its edge
    meta = {'fullFrame': True, 'anchors': {}, 'scale': {}}
    found, previews = [], []
    os.makedirs(os.path.join(OUT, 'hi'), exist_ok=True)
    edges = [q['x0'] for _, q in places[1:]] + [sheet.shape[1] * 2]
    left = -sheet.shape[1]
    for (d, p), nxt, (edit, fit) in zip(places, edges, edits):
        # a beard may reach past his outline (in profile, forward of his face), never past halfway to the next figure
        bx0, bx1 = max(0, int((left + p['x0']) / 2 / scx)), min(W, int(np.ceil((p['x1'] + nxt) / 2 / scx)))
        left = p['x1']
        x0, x1 = int(p['x0'] / scx), int(np.ceil(p['x1'] / scx))
        top, bot = int(p['top'] / scy), int(np.ceil(p['bot'] / scy))
        head = top + int(HEAD_SHARE * (bot - top))
        e, (err, ny, nx) = lined_up(before, edit, (head, bot, x0, x1 + 1))
        dist = np.sqrt(((blur(e[top:head, bx0:bx1]) - blur(before[top:head, bx0:bx1])) ** 2).sum(axis=2))
        his = before[top:head, bx0:bx1].min(axis=2) < INK
        mask = kept(filled(dist > DIFF), his)
        was = int(mask.sum())
        mask = kept(washed(mask, e[top:head, bx0:bx1], ~his), his)   # v2.3.7165: less the ground blended into its edge
        n = int(mask.sum())
        found.append(f'{d}: {n} px changed (fitted {fit}, then {ny:+d}, {nx:+d}; body {err:.1f} apart; {was - n} washed edge px dropped)')
        for f in (os.path.join(OUT, f'{d}.png'), os.path.join(OUT, 'hi', f'{d}.png')):
            if os.path.exists(f):
                os.remove(f)
        if not n:
            continue                              # no beard this way round: his back (the owner: "just doesn't exist")
        pre = np.zeros((H + 2 * M, W + 2 * M, 4), np.float32)
        al = np.zeros((H, W), np.float32)
        al[top:head, bx0:bx1] = mask * 255.0
        pre[M:M + H, M:M + W, :3] = e * (al[..., None] / 255)
        pre[M:M + H, M:M + W, 3] = al
        box = (p['sx'] / scx + M, p['sy'] / scy + M, (p['sx'] + p['span']) / scx + M, (p['sy'] + p['span']) / scy + M)
        cell = STRIP.sample(pre, box, (CELL, CELL))
        if not (cell[..., 3] > 0).any():
            found[-1] += ': too little for a pixel of the frame, left out'
            continue
        STRIP.palette_png(cell, os.path.join(OUT, f'{d}.png'))
        hi = STRIP.sample(pre, box, (CELL * UP, CELL * UP))
        STRIP.palette_png(hi, os.path.join(OUT, 'hi', f'{d}.png'))
        meta['anchors'][d] = tables['BODY_TOPS'][f'newstand-{d}-0']
        meta['scale'][d] = round(1 / tables['HEAD_FIT'][d], 4)
        previews.append((d, hi))
    with open(os.path.join(OUT, 'meta.json'), 'w') as f:
        json.dump(meta, f, separators=(',', ':'))
        f.write('\n')
    with open(JS, 'w') as f:
        f.write('/* v2.3.7165: MADE by tools/art/figure-render/newbro-beard.py from Gemini\'s\n'
                '   edit of his standing picture (card ART): the facings his beard is drawn\n'
                '   in (public/sprites/newbro/beard/) -- never edit by hand.  Read by\n'
                '   ./newBro.js only while ?newbro=1 is on.  No imports. */\n')
        f.write(f'/* from {os.path.basename(o.edit)}: */\n')
        f.writelines(f'/*   {line} */\n' for line in found)
        f.write(f'export const FACINGS = {json.dumps(list(meta["anchors"]))};\n')
    for line in found:
        print(line)

    if o.preview:
        k = 2
        tiles = []
        for d in STAND.ORDER:
            body = np.array(Image.open(os.path.join(REPO, 'public', 'sprites', 'newbro', 'portrait', f'stand-{d}.png')).convert('RGBA'))
            t = Image.new('RGBA', body.shape[1::-1], (226, 222, 205, 255))
            t.alpha_composite(Image.fromarray(body, 'RGBA'))
            hi = dict(previews).get(d)
            if hi is not None:
                t.alpha_composite(Image.fromarray(hi, 'RGBA'))
            tiles.append(t.resize((t.width * k, t.height * k), Image.NEAREST))
        out = Image.new('RGBA', (sum(t.width for t in tiles), tiles[0].height))
        for i, t in enumerate(tiles):
            out.paste(t, (i * t.width, 0))
        out.save(o.preview)


if __name__ == '__main__':
    main(sys.argv[1:])

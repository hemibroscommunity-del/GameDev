#!/usr/bin/env python3
"""v2.3.7165: his SWORD SWING laid into the game behind ?newbro=1 (card ART;
docs/CHARACTER-REMAKE-PLAN.md, method C).

The owner: "The swing originally was in 3 directions. I want it in all 8
directions."  So the mannequin page's step 8 asked Gemini for ONE swing,
keyed on a plain figure and filmed from the five facings the game draws
(./swing-guide.mjs; the other three are their mirrors), 8 frames a facing,
his own figure as the look and the sword painted whole in magenta.  The
owner sent the five back (2026-12-10: "Ok here try these"), cut off their
ground by `./grid-strip.py SHEET OUT --whole`
(docs/design/owner-2026-12-08-mannequin/swing-<dir>-gemini.png).  This lays
one in:

  - his eight figures are found by their BODIES: the strip less its magenta
    (a blade reaches into the next figure's room, and blades cross, so the
    whole picture's pieces are no guide), the eight largest pieces, left to
    right, each a figure's seed; a body piece the blade cut off its seed (his
    face behind a blade held upright, his chest behind one held across) goes
    to the seed it is nearest;
  - a sword piece goes to the figure holding it: a piece of blade is long,
    one end its point and the other its hilt (or where his body hides the
    rest of it), and the hilt end is the WIDER end; the figure whose body is
    nearest the hilt end holds it.  By nearness alone a point that reached
    into the next figure's elbow went to that figure;  a small piece (a
    pommel, the grip between his fists) goes to the body nearest it;
  - one size for the eight: his head as wide as his standing head that way
    round (newBroStand.js; ./newbro-strip.py head_box_drawn), the median of
    the frames whose head is clear (a blade held upright before his face
    splits it: that frame is not read);
  - the first frame placed as his standing is (his head's middle on the
    standing frame's middle, his lowest row on FEET_AT) and every frame
    after it with its boots where the first frame's are, his lowest row on
    FEET_AT: he swings where he stands;
  - the sheet's frame is his standing's 128 grown to hold the sword's reach,
    the same for the eight (SHEET: its size and where his standing's frame
    sits in it), so his body is drawn exactly as big as standing;
  - made small and hard-edged as his run and standing, the body and the
    sword decided together (a pixel is solid where the two cover half of it
    between them, and is the sword's where the sword covers more of it), so
    no seam opens between them; the sword is made grey (SWORD_GREY), as
    today's blade strip is, for the game's metal tints (materialTints.js
    weaponTint), and is always drawn IN FRONT of him: its sheet has only
    what of the sword shows, and his body has nothing where it does;
  - his HEAD found in each frame as his getting hit's is (./newbro-hit.py
    track_head: his standing head, moved and turned, matched by FFT), on the
    body sheet: the crown carried with it is where the game puts his head
    pieces (newBroSwing.js CROWNS, in the effects' stand-in form);
  - which way his cut turns on screen (SWEEP: the blade's middle about his
    standing frame's middle, from its highest frame to its lowest after
    it), for the cut that follows the thumb (game/swordFeel.js: a cut the
    other way is his mirrored figure facing you or away, his frames run back
    otherwise, as today's);
  - the frames whose sword is before his head pieces (FRONT; the owner:
    "Sword needs to be in front of beard"): the sword drawn over his head
    (a blade before his face, or over his crown), or, facing you, down-left
    or right, over his chest under his chin where his beard hangs
    (before_him).  The game draws the sword over his hat, hair and beard in
    those frames and under them in the rest (a blade up behind his head
    goes under his hat).

Writes public/sprites/newbro/swing-<dir>.png and swing-<dir>-sword.png (the
8 frames in a row) and src/rendering/newBroSwing.js (never edit that file by
hand: a facing's run rewrites its own rows and keeps the others'; FACINGS
lists the facings laid in, and the game draws his swing only with all
five).  About 15 s a facing (the head's turns).

  python3 tools/art/figure-render/newbro-swing.py CUTOUT.png --dir east [--preview OUT.png]
"""
import argparse
import importlib.util
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, os.path.join(REPO, 'tools'))
sys.path.insert(0, HERE)


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


STRIP = _load('newbro_strip', 'newbro-strip.py')   # sample's resize, head_box_drawn, head_mid, palette_png
GRID = _load('grid_strip', 'grid-strip.py')         # components()
HIT = _load('newbro_hit', 'newbro-hit.py')          # read_tables, boots_mid, premult, track_head
CELL, UP, FEET_AT, HEAD_ROWS = STRIP.CELL, STRIP.UP, STRIP.FEET_AT, STRIP.HEAD_ROWS
ORDER = ['south', 'southwest', 'east', 'northeast', 'north']
FRAMES = 8            # the guide's swing (./swing-guide.mjs KEYS)
KEY = 25              # a sword pixel: red and blue each this far over green (magenta), a body pixel never
SMALL = 2500          # a sword piece this small (strip px) is a pommel or the grip between his fists
SPECK = 40            # a body piece this small and far from every figure is the ground's, not his
NEAR = 24             # ... far: this many strip px
EDGE = 3              # px of soft edge kept round the solid pixels
MARGIN = 2            # clear px round the sword's reach in the sheet's frame
CROSS = 32            # strip px: the next figure's blade this wide across him is a gap in him, filled
RIM = 3               # ... from this far in from its edge
TURNS = np.arange(-45, 45.1, 2.5)   # his head's turns looked for (a swing turns it less than a flinch)
FRONT_N = 4           # sword px over his head or his beard's place: the sword is before his head pieces that frame
FACE_ON = ('south', 'southwest', 'east')   # facings that show his chin and chest (where his beard hangs)
BEARD = (0.5, 2.2, 1.15)   # his beard's place: from half his head's half-height below its middle to 2.2 of it, 1.15 its half-width each side
JS = os.path.join(REPO, 'src', 'rendering', 'newBroSwing.js')
STAND_JS = os.path.join(REPO, 'src', 'rendering', 'newBroStand.js')
OUT = os.path.join(REPO, 'public', 'sprites', 'newbro')


def grow(mask, n):
    """a mask grown n px, 4 ways a step."""
    g = mask.copy()
    for _ in range(n):
        h = g.copy()
        h[1:] |= g[:-1]
        h[:-1] |= g[1:]
        h[:, 1:] |= g[:, :-1]
        h[:, :-1] |= g[:, 1:]
        g = h
    return g


def nearest_label(points, owners):
    """for each point (x, y), the figure whose body pixel is nearest, and how near."""
    out = []
    for x, y in points:
        best = (None, 1e18)
        for f, (ys, xs) in owners.items():
            d = float(((xs - x) ** 2 + (ys - y) ** 2).min())
            if d < best[1]:
                best = (f, d)
        out.append((best[0], best[1] ** 0.5))
    return out


def hilt_end(ys, xs):
    """a sword piece's hilt end (x, y): the wider of the two ends along its
    length (the point narrows to nothing; the other end is the cross-guard,
    or the blade's full width where his body hides the rest)."""
    pts = np.stack([xs, ys], axis=1).astype(np.float64)
    mid = pts.mean(axis=0)
    _, _, vt = np.linalg.svd(pts - mid, full_matrices=False)
    along, across = (pts - mid) @ vt[0], (pts - mid) @ vt[1]
    lo, hi = along.min(), along.max()
    cut = (hi - lo) * 0.15
    ends = []
    for sel in (along <= lo + cut, along >= hi - cut):
        width = np.ptp(across[sel]) if sel.any() else 0.0
        ends.append((width, pts[sel].mean(axis=0)))
    w0, w1 = ends[0][0], ends[1][0]
    return tuple(ends[0][1] if w0 >= w1 else ends[1][1])


def figures(src):
    """the strip's eight figures: a label image (0 none, 1..8 left to right)
    over every pixel with any alpha, and whether each is sword."""
    a = src[..., 3]
    solid = a > 127
    r, g, b = (src[..., c].astype(np.int32) for c in range(3))
    sword = solid & (r - g > KEY) & (b - g > KEY)
    body = solid & ~sword

    lab, n = GRID.components(body)
    sizes = np.bincount(lab.ravel(), minlength=n + 1)
    sizes[0] = 0
    seeds = [int(i) for i in np.argsort(sizes)[::-1][:FRAMES] if sizes[i]]
    if len(seeds) < FRAMES:
        sys.exit(f'fewer than {FRAMES} figures; a swing strip has {FRAMES}')
    seeds.sort(key=lambda i: np.nonzero(lab == i)[1].mean())
    fig = np.zeros(a.shape, np.int32)
    owners = {}
    for f, i in enumerate(seeds, 1):
        fig[lab == i] = f
        ys, xs = np.nonzero(lab == i)
        keep = np.arange(0, len(ys), 3)      # every third pixel: plenty for "nearest"
        owners[f] = (ys[keep], xs[keep])
    low = max(int(owners[f][0].max()) for f in owners)
    for f in owners:   # each seed stands on the ground (a body cut in two keeps its legs as the seed)
        if owners[f][0].max() < low - 0.06 * (low - owners[f][0].min()):
            sys.exit(f'figure {f}: its largest piece does not reach the ground (a figure cut in two?)')

    # the body's other pieces: to the nearest seed (a speck far from all, the ground's)
    for i in range(1, n + 1):
        if not sizes[i] or i in seeds:
            continue
        ys, xs = np.nonzero(lab == i)
        f, d = nearest_label([(xs.mean(), ys.mean())], owners)[0]
        if sizes[i] < SPECK:
            f2, d2 = nearest_label([(xs[0], ys[0])], owners)[0]
            if d2 > NEAR:
                continue
        fig[lab == i] = f

    # the sword's pieces: to the figure nearest the hilt end (a small piece: nearest its middle)
    slab, sn = GRID.components(sword)
    ssz = np.bincount(slab.ravel(), minlength=sn + 1)
    for i in range(1, sn + 1):
        if not ssz[i]:
            continue
        ys, xs = np.nonzero(slab == i)
        p = hilt_end(ys, xs) if ssz[i] > SMALL else (xs.mean(), ys.mean())
        f, d = nearest_label([p], owners)[0]
        if ssz[i] <= SMALL and d > NEAR:   # a pommel sits in his fists: a small piece away from all is a speck
            continue
        fig[slab == i] = f

    # the soft edge: each edge pixel to the solid pixel next to it (its figure, and sword or body)
    kind = np.where(sword, 2, np.where(body, 1, 0))
    for _ in range(EDGE):
        open_ = (fig == 0) & (a > 0)
        if not open_.any():
            break
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            src_f = np.roll(fig, (dy, dx), axis=(0, 1))
            src_k = np.roll(kind, (dy, dx), axis=(0, 1))
            take = open_ & (src_f > 0) & (fig == 0)
            fig[take] = src_f[take]
            kind[take] = src_k[take]
    return fig, kind == 2


def shrink(mask, n):
    """a mask shrunk n px, 4 ways a step (outside the picture counts as clear)."""
    pad = np.pad(~mask, n, constant_values=True)
    return ~grow(pad, n)[n:-n, n:-n]


def gaps(fig, sword, f):
    """where another figure's sword crosses figure f's body (Gemini laid the
    figures close, and a blade reaching out passes in front of the next
    figure's leg or arm): the pixels of it with f's body on both sides (the
    body closed by CROSS px), as a mask over the picture; f's own sword is
    drawn over him anyway."""
    ys, xs = np.nonzero((fig == f) & ~sword)
    y0, y1 = max(0, ys.min() - CROSS), min(fig.shape[0], ys.max() + CROSS + 1)
    x0, x1 = max(0, xs.min() - CROSS), min(fig.shape[1], xs.max() + CROSS + 1)
    sub = (slice(y0, y1), slice(x0, x1))
    body = (fig[sub] == f) & ~sword[sub]
    shut = shrink(grow(body, CROSS), CROSS)
    hole = shut & ~body & (fig[sub] > 0) & (fig[sub] != f) & sword[sub]
    if hole.any():   # and a rim of his own round it: the blade's edge blends magenta into him there
        hole = grow(hole, RIM) & (hole | body)
    out = np.zeros(fig.shape, bool)
    out[sub] = hole
    return out


def inpaint(rgb, known, hole):
    """the hole's colours from its known neighbours, in from its edge a
    pixel at a time (the mean of the known 4-neighbours)."""
    rgb = rgb.astype(np.float32).copy()
    known = known.copy()
    todo = hole & ~known
    while todo.any():
        acc = np.zeros(rgb.shape, np.float32)
        cnt = np.zeros(rgb.shape[:2], np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            k = np.roll(known, (dy, dx), axis=(0, 1))
            acc += np.roll(rgb, (dy, dx), axis=(0, 1)) * k[..., None]
            cnt += k
        step = todo & (cnt > 0)
        if not step.any():
            break
        rgb[step] = acc[step] / cnt[step][:, None]
        known = known | step
        todo = todo & ~step
    return rgb


def premult_of(src, keep):
    """premultiplied float pixels of src where keep, clear elsewhere."""
    a = (src[..., 3:4].astype(np.float32) / 255) * keep[..., None]
    return np.concatenate([src[..., :3] * a, a * 255], axis=2).astype(np.float32)


def resize(pre, box, size):
    """./newbro-strip.py sample's resize, before its hard edge (float)."""
    return np.stack([np.array(Image.fromarray(np.ascontiguousarray(pre[..., c]), 'F').resize(size, Image.LANCZOS, box=box))
                     for c in range(4)], axis=2)


def sword_grey(rgb):
    """the magenta sword as today's blade strip's greys (the game tints it to
    the weapon's metal): its magenta's brightness, red and blue, with green
    (white in a highlight) lifting it."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    v = np.clip(0.36 * (r + b) + 0.5 * g, 0, 255)
    return np.stack([v, v, v], axis=-1)


def track_head(ref, frame, hidden, box, turns=TURNS):
    """./newbro-hit.py track_head, less what his sword hides: `hidden` (the
    frame's sword pixels, 1) counts for nothing either way, so a blade held
    upright before his face no longer slides the match onto his shoulder
    (south's last frame did).  (dx, dy, degrees, miss) as there."""
    x0, y0, x1, y1 = box
    patch = ref[y0:y1, x0:x1].astype(np.float32)
    shape = (frame.shape[0] + patch.shape[0], frame.shape[1] + patch.shape[1])
    seen = 1.0 - hidden
    fsq = (frame ** 2).sum(axis=2) * seen
    best = None
    for t in turns:
        rot = np.stack([np.array(Image.fromarray(patch[..., c], 'F').rotate(float(t), Image.BILINEAR, expand=True))
                        for c in range(4)], axis=2).astype(np.float64)
        m = (np.array(Image.fromarray(np.ones(patch.shape[:2], np.float32), 'F').rotate(
            float(t), Image.BILINEAR, expand=True)) > 0.5).astype(np.float64)
        count = HIT._fft_corr(seen, m, shape)
        ssd = (HIT._fft_corr(fsq, m, shape)
               - 2 * sum(HIT._fft_corr(frame[..., c] * seen, m * rot[..., c], shape) for c in range(4))
               + HIT._fft_corr(seen, m * (rot ** 2).sum(axis=2), shape)) / np.maximum(count, 1)
        ssd[count < 0.6 * m.sum()] = np.inf   # most of his head must be in sight
        y, x = np.unravel_index(np.argmin(ssd), ssd.shape)
        if best is None or ssd[y, x] < best[3]:
            best = (x + rot.shape[1] / 2 - (x0 + x1) / 2, y + rot.shape[0] / 2 - (y0 + y1) / 2, float(t), float(ssd[y, x]))
    return best


def before_him(d, body, sword, head, stand, hd, at):
    """is the sword before his head pieces in this frame? (the owner,
    2026-12-10: "Sword needs to be in front of beard").  The sword's sheet
    holds only what of it shows, so a sword pixel over him is in front of
    him; Gemini drew it over his HEAD (his standing head moved and turned as
    the frame's HEAD says: a blade before his face, or over his crown in a
    swing up behind it), or, in a facing that shows his chin, over his body
    under his chin where his beard hangs (his body closed over the blade's
    cut).  Hands near his head are not his head: seen from behind, the
    sword in his fists beside his head stays under his hat.
    body, sword: the frame's sheet px (RGBA); head [cx, cy, turn] in 256
    units; stand: his standing frame (RGBA); hd: his standing head box (256
    units); at: (hx, hy) his standing head's middle in the sheet's 256
    units, (x, y) his standing frame's place in the sheet.  (over, n)."""
    (hx, hy), (x, y) = at
    s = sword[..., 3] > 0
    ys, xs = np.nonzero(s)
    if not len(ys):
        return False, 0
    cx, cy, turn = head[0] / UP, head[1] / UP, head[2]
    st = stand[..., 3] > 0
    hm = np.zeros_like(st)
    hm[int(np.floor(hd['top'][1] / UP)):int(np.ceil(hd['bottom'][1] / UP)) + 1,
       int(np.floor(hd['left'][0] / UP)):int(np.ceil(hd['right'][0] / UP)) + 1] = True
    hm &= shrink(st, 1)
    c, sn = np.cos(-turn), np.sin(-turn)   # back onto his standing: the turn undone about his head
    ix = np.round(c * (xs - cx) - sn * (ys - cy) + hx / UP - x).astype(int)
    iy = np.round(sn * (xs - cx) + c * (ys - cy) + hy / UP - y).astype(int)
    ok = (ix >= 0) & (iy >= 0) & (ix < st.shape[1]) & (iy < st.shape[0])
    n = int(hm[iy[ok], ix[ok]].sum())
    if d in FACE_ON:
        hw, hh = hd['width'] / 2 / UP, hd['height'] / 2 / UP
        zone = np.zeros_like(s)
        zone[max(0, int(cy + BEARD[0] * hh)):int(np.ceil(cy + BEARD[1] * hh)),
             max(0, int(cx - BEARD[2] * hw)):int(np.ceil(cx + BEARD[2] * hw))] = True
        n += int((s & zone & shrink(grow(body[..., 3] > 0, 3), 3)).sum())
    return n >= FRONT_N, n


class Swing:
    """a facing's eight figures and where each goes in the sheet."""

    def __init__(self, src, fig, sword):
        self.src = src
        self.figs = []
        for f in range(1, FRAMES + 1):
            ys, xs = np.nonzero(fig == f)
            y0, y1, x0, x1 = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
            sub = (slice(y0, y1 + 1), slice(x0, x1 + 1))
            mine = fig[sub] == f
            bod = mine & ~sword[sub]
            here = src[sub].copy()
            hole = gaps(fig, sword, f)[sub]
            if hole.any():   # another's blade across him: his body under it filled in, solid
                here[..., :3] = inpaint(here[..., :3], bod & (here[..., 3] > 127) & ~hole, hole).round().clip(0, 255).astype(np.uint8)
                here[..., 3][hole] = 255
                bod = bod | hole
                print(f'  frame {f - 1}: {int(hole.sum())} px of another\'s blade across him, filled')
            bsolid = bod & (here[..., 3] > 127)
            by, bx = np.nonzero(bsolid)
            top, bot, bx0, bx1 = int(by.min()), int(by.max()), int(bx.min()), int(bx.max())
            box = bsolid[top:bot + 1, bx0:bx1 + 1]
            self.figs.append({
                'x0': x0, 'y0': y0, 'x1': x1, 'y1': y1,
                'body': premult_of(here, bod), 'sword': premult_of(src[sub], mine & sword[sub]),
                'bot': y0 + bot, 'btop': y0 + top,
                'boots': x0 + bx0 + HIT.boots_mid(box),
                'head': x0 + bx0 + STRIP.head_mid(box[:max(8, int(box.shape[0] * HEAD_ROWS))]),
            })

    def origin(self, i, k):
        """the strip px at his standing frame's (0, 0) for frame i at size k."""
        f0, f = self.figs[0], self.figs[i]
        boots_at = CELL / 2 + (f0['boots'] - f0['head']) * k        # the first frame's boots, cell px
        return f['boots'] - boots_at / k, f['bot'] + 1 - FEET_AT / k

    def reach(self, k):
        """the union of the eight figures, sword and all, in his standing frame's px."""
        lo, hi = [1e9, 1e9], [-1e9, -1e9]
        for i, f in enumerate(self.figs):
            sx, sy = self.origin(i, k)
            lo = [min(lo[0], (f['x0'] - sx) * k), min(lo[1], (f['y0'] - sy) * k)]
            hi = [max(hi[0], (f['x1'] + 1 - sx) * k), max(hi[1], (f['y1'] + 1 - sy) * k)]
        return lo, hi

    def frame(self, i, k, sheet):
        """frame i at size k in a sheet frame {w, h, x, y} (his standing frame
        at x, y in it): (body, sword), each RGBA uint8, decided together."""
        f = self.figs[i]
        sx, sy = self.origin(i, k)
        span = 1 / k
        bx0, by0 = sx - sheet['x'] * span, sy - sheet['y'] * span
        size = (sheet['w'], sheet['h'])
        # a clear ground round the figure as big as the frame's box (PIL's
        # resize reads its box inside the picture)
        gx0, gy0 = int(np.floor(bx0)) - 4, int(np.floor(by0)) - 4
        gx1, gy1 = int(np.ceil(bx0 + sheet['w'] * span)) + 4, int(np.ceil(by0 + sheet['h'] * span)) + 4
        if f['x0'] < gx0 or f['y0'] < gy0 or f['x1'] >= gx1 or f['y1'] >= gy1:
            sys.exit(f'frame {i}: the figure runs off the sheet\'s frame')
        box = (bx0 - gx0, by0 - gy0, bx0 - gx0 + sheet['w'] * span, by0 - gy0 + sheet['h'] * span)
        layers = []
        for pre in (f['body'], f['sword']):
            g = np.zeros((gy1 - gy0, gx1 - gx0, 4), np.float32)
            g[f['y0'] - gy0:f['y0'] - gy0 + pre.shape[0], f['x0'] - gx0:f['x0'] - gx0 + pre.shape[1]] = pre
            layers.append(resize(g, box, size))
        b, s = layers
        ab, as_ = np.clip(b[..., 3], 0, 255), np.clip(s[..., 3], 0, 255)
        keep = ab + as_ >= 128
        is_sword = keep & (as_ >= ab)
        is_body = keep & ~is_sword
        out = []
        for pre, al, on, grey in ((b, ab, is_body, False), (s, as_, is_sword, True)):
            rgb = np.clip(pre[..., :3] / np.maximum(al[..., None], 1e-6) * 255, 0, 255)
            if grey:
                rgb = sword_grey(rgb)
            rgba = np.concatenate([np.where(on[..., None], rgb, 0), on[..., None] * 255.0], axis=2)
            out.append(rgba.round().astype(np.uint8))
        return out


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cutout')
    ap.add_argument('--dir', required=True, choices=ORDER)
    ap.add_argument('--preview', help='also write the laid-in frames, big, beside his standing, to this PNG')
    o = ap.parse_args(argv)
    d = o.dir

    src = np.array(Image.open(o.cutout).convert('RGBA'))
    fig, sword = figures(src)
    sw = Swing(src, fig, sword)
    stand, _ = HIT.read_tables(STAND_JS)
    sh = stand['BODY_ANCHORS'][f'newstand-{d}-0']['head']   # his standing head (256 units)
    expect = stand['BODY_ANCHORS']['newstand-south-0']['head']['height']
    rows = stand['ROWS'][d]

    # his size: his head as wide as standing, the median of the frames whose
    # head reads clear, from a first guess (his tallest body as tall as standing)
    k = (rows['feet'] - rows['crown'] + 1) / UP / max(f['bot'] - f['btop'] + 1 for f in sw.figs)
    read = []
    for _ in range(3):
        lo, hi = sw.reach(k)
        probe = {'w': int(np.ceil(max(hi[0], CELL) - min(lo[0], 0))) + 2, 'h': int(np.ceil(max(hi[1], CELL) - min(lo[1], 0))) + 2,
                 'x': max(0, int(np.ceil(-lo[0])) + 1), 'y': max(0, int(np.ceil(-lo[1])) + 1)}
        widths = []
        read = []
        for i in range(FRAMES):
            body, _ = sw.frame(i, k, probe)
            big = np.repeat(np.repeat(body, UP, axis=0), UP, axis=1)
            hb = STRIP.head_box_drawn(big, expect)
            if hb and 0.75 * expect <= hb['height'] <= 1.3 * expect:
                widths.append(hb['width'])
                read.append(i)
        if len(widths) < 3:
            sys.exit(f'{d}: his head read clear in {len(widths)} frames; at least 3 are needed')
        k *= sh['width'] / float(np.median(widths))

    # the sheet's frame: his standing's grown to hold the eight, sword and all
    lo, hi = sw.reach(k)
    x, y = max(0, int(np.ceil(-lo[0])) + MARGIN), max(0, int(np.ceil(-lo[1])) + MARGIN)
    w = max(CELL, int(np.ceil(hi[0])) + MARGIN) + x
    h = max(CELL, int(np.ceil(hi[1])) + MARGIN) + y
    w, h = w + (w & 1), h + (h & 1)
    sheet = {'w': w, 'h': h, 'x': x, 'y': y}
    bodies, swords = [], []
    for i in range(FRAMES):
        b, s = sw.frame(i, k, sheet)
        bodies.append(b)
        swords.append(s)
    body_sheet, colours = STRIP.palette_png(np.concatenate(bodies, axis=1), os.path.join(OUT, f'swing-{d}.png'))
    sword_sheet, sword_colours = STRIP.palette_png(np.concatenate(swords, axis=1), os.path.join(OUT, f'swing-{d}-sword.png'))

    # his head in each frame (./newbro-hit.py's way, on the body sheet), his
    # standing crown carried with it; in the sheet's 256 units
    stand_big = np.repeat(np.repeat(np.array(Image.open(os.path.join(OUT, f'stand-{d}.png')).convert('RGBA')), UP, axis=0), UP, axis=1)
    ref = np.zeros((h * UP, w * UP, 4), np.uint8)
    ref[y * UP:y * UP + CELL * UP, x * UP:x * UP + CELL * UP] = stand_big
    ref = HIT.premult(ref)
    ox, oy = x * UP, y * UP
    box = (sh['left'][0] - 2 + ox, sh['top'][1] - 2 + oy, sh['right'][0] + 3 + ox, sh['bottom'][1] + 2 + oy)
    hx, hy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    crown = stand['BODY_TOPS'][f'newstand-{d}-0']
    crown = (crown[0] + ox, crown[1] + oy)
    heads, crowns, misses = [], [], []
    for i in range(FRAMES):
        big = np.repeat(np.repeat(body_sheet[:, i * w:(i + 1) * w], UP, axis=0), UP, axis=1)
        hid = np.repeat(np.repeat(sword_sheet[:, i * w:(i + 1) * w, 3] > 0, UP, axis=0), UP, axis=1).astype(np.float64)
        dx, dy, deg, miss = track_head(ref, HIT.premult(big), hid, box)
        turn = -np.radians(deg)
        cx, cy = hx + dx, hy + dy
        c = (cx + (crown[0] - hx) * np.cos(turn) - (crown[1] - hy) * np.sin(turn),
             cy + (crown[0] - hx) * np.sin(turn) + (crown[1] - hy) * np.cos(turn))
        heads.append([round(cx, 1), round(cy, 1), round(float(turn), 3)])
        crowns.append([round(c[0] / UP, 1), round(c[1] / UP, 1)])   # the sheet's px, the stand-in crowns' form
        misses.append(miss)

    # the frames whose sword is before his head pieces (FRONT)
    stand_px = np.array(Image.open(os.path.join(OUT, f'stand-{d}.png')).convert('RGBA'))
    fronts = [before_him(d, body_sheet[:, i * w:(i + 1) * w], sword_sheet[:, i * w:(i + 1) * w], heads[i],
                         stand_px, sh, ((hx, hy), (x, y))) for i in range(FRAMES)]

    # which way the cut sweeps on screen (the game's cut that follows the
    # thumb plays the other way by the mirror or the frames run back:
    # effectsRenderer SWORD_FEEL_AUTHORED_DIR, today's -1): the blade's middle
    # about his standing frame's middle, from its highest frame to its lowest
    # after it; +1 clockwise (y down), as weaponFeel.js's arc.dir
    mids = []
    for i in range(FRAMES):
        ys_, xs_ = np.nonzero(sword_sheet[:, i * w:(i + 1) * w, 3] > 0)
        mids.append((xs_.mean(), ys_.mean()) if len(ys_) else None)
    seen = [i for i in range(FRAMES) if mids[i]]
    top = min(seen, key=lambda i: mids[i][1])
    after = [i for i in seen if i > top]
    low = max(after, key=lambda i: mids[i][1]) if after else top
    ang = np.unwrap([np.arctan2(mids[i][1] - (y + CELL / 2), mids[i][0] - (x + CELL / 2)) for i in seen])
    travel = ang[seen.index(low)] - ang[seen.index(top)]
    sweep = 1 if travel >= 0 else -1

    tables, notes = HIT.read_tables(JS)
    for name in ('SHEET', 'HEAD', 'CROWNS', 'SWEEP', 'FRONT'):
        tables.setdefault(name, {})
    tables['SHEET'][d] = {**sheet, 'n': FRAMES, 'mid': x + CELL // 2, 'foot': round(y + rows['feet'] / UP, 1),
                          'standH': rows['feet'] - rows['crown'] + 1}
    tables['HEAD'][d] = {'stand': [round(hx, 1), round(hy, 1)], 'frames': heads}
    tables['CROWNS'][d] = {'fw': w, 'fh': h, 'crowns': crowns}
    tables['SWEEP'][d] = sweep
    tables['FRONT'][d] = [int(f[0]) for f in fronts]
    tables['FACINGS'] = [f for f in ORDER if f in tables['SHEET']]

    turns = ', '.join(f'{np.degrees(-t[2]):+.0f}' for t in heads)
    lines = [ln for ln in notes if ln.startswith('/*   ') and not ln.startswith(f'/*   {d}: ')]
    lines.append(f'/*   {d}: {os.path.basename(o.cutout)}, {colours} + {sword_colours} colours, x{k:.4f} (his head as'
                 f' wide as standing, {sh["width"]}, read in frames {",".join(str(i) for i in read)}),'
                 f' his head turned {turns} degrees (anticlockwise +) */\n')
    lines.sort(key=lambda ln: ORDER.index(ln[5:].split(':')[0]))
    with open(JS, 'w') as fh:
        fh.write('/* v2.3.7165: MADE by tools/art/figure-render/newbro-swing.py from the owner\'s\n'
                 '   sword-swing strips (card ART): the new bro\'s swing, 8 frames a facing,\n'
                 '   measured -- never edit by hand.  Read by ./newBro.js only while ?newbro=1\n'
                 '   is on.  No imports.  SHEET, a facing: its frame (w, h: the sheet\'s px, his\n'
                 '   standing\'s 128 grown to hold the sword), where his standing frame sits in\n'
                 '   it (x, y), its middle across (mid) and his feet\'s row (foot), and his\n'
                 '   standing\'s crown-to-feet (standH, 256 units: his size).  HEAD: his\n'
                 '   head\'s centre standing and in each frame [x, y, turn] (the sheet\'s 256\n'
                 '   units; turn in radians, clockwise on screen).  CROWNS: his crown in each\n'
                 '   frame, the sheet\'s px, in the effects\' stand-in crowns\' form.  SWEEP:\n'
                 '   which way his cut turns on screen, +1 clockwise (y down).  FRONT: 1 in\n'
                 '   a frame whose sword is before his head pieces (drawn over them). */\n')
        fh.writelines(lines)
        for key in ('FACINGS', 'SHEET', 'HEAD', 'CROWNS', 'SWEEP', 'FRONT'):
            fh.write(f'export const {key} = {json.dumps(tables[key], separators=(",", ":"))};\n')

    if o.preview:
        k3 = 3
        st = np.zeros((h, w, 4), np.uint8)
        st[y:y + CELL, x:x + CELL] = np.array(Image.open(os.path.join(OUT, f'stand-{d}.png')).convert('RGBA'))
        both = []
        for i in range(FRAMES):
            fr = body_sheet[:, i * w:(i + 1) * w].copy()
            sw_ = sword_sheet[:, i * w:(i + 1) * w]
            on = sw_[..., 3] > 0
            fr[on] = (sw_[on].astype(np.int32) * np.array([0.85, 0.9, 1.0, 1.0])).astype(np.uint8)   # a steel-blue tint, as a metal would be
            both.append(fr)
        row = np.concatenate([st] + both, axis=1)
        bigs = np.repeat(np.repeat(row, k3, axis=0), k3, axis=1)
        bg = Image.new('RGBA', (bigs.shape[1], bigs.shape[0]), (226, 222, 205, 255))
        bg.alpha_composite(Image.fromarray(bigs, 'RGBA'))
        from PIL import ImageDraw
        dr = ImageDraw.Draw(bg)
        for i in range(FRAMES + 1):
            ox3 = i * w * k3
            dr.line((ox3, (y + FEET_AT) * k3, ox3 + w * k3, (y + FEET_AT) * k3), fill=(150, 150, 150))
            dr.rectangle((ox3 + x * k3, y * k3, ox3 + (x + CELL) * k3 - 1, (y + CELL) * k3 - 1), outline=(200, 200, 200))
            cr = (crown[0] / UP, crown[1] / UP) if not i else crowns[i - 1]
            dr.ellipse((ox3 + cr[0] * k3 - 4, cr[1] * k3 - 4, ox3 + cr[0] * k3 + 4, cr[1] * k3 + 4), outline=(0, 120, 220), width=2)
        bg.save(o.preview)
    print(f'swing-{d}.png: {FRAMES} frames of {w}x{h} from {o.cutout} (x{k:.4f}, head read in {read}), '
          f'the cut frame {top} to {low}, {np.degrees(travel):+.0f} degrees (sweep {sweep:+d}), '
          f'{colours} + {sword_colours} colours; his head turned {turns}, misses {", ".join(f"{m:.0f}" for m in misses)}; '
          f'the sword before his head pieces in frames {[i for i in range(FRAMES) if fronts[i][0]]} '
          f'({", ".join(str(f[1]) for f in fronts)} px)')


if __name__ == '__main__':
    main(sys.argv[1:])

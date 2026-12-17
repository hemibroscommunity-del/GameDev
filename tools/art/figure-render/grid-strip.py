#!/usr/bin/env python3
"""v2.3.7165: a run drawn as a GRID on white made into one see-through strip
for ./newbro-strip.py (card ART; ?newbro=1); and any row of figures on a
plain or textured GREY ground the same way (his standing, below).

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

His standing came as five figures in one row on a textured grey ground, no
words (2026-12-10: "How about this").  The ground is read off the picture's
edge (ground_look): white as above, or else a grey, cut out by key_grey:

  - the ground is what looks like the edge: grey (saturation at most the
    edge's most, plus a little) and as light as the edge's darkest to its
    lightest, widened; his outline and boots are darker, his skin and
    trousers coloured;
  - joined to the picture's edge it is ground; a pocket of it shut in by
    his limbs is ground too if it is as big as HOLE and looks like the
    edge's ground (its median lightness inside the edge's 1st to 99th
    percentile, widened by LUM_PAD; its median saturation at most the
    edge's 99th): the gaps between his arms and body (2,807-4,164 px, one
    sliver of 207 under an arm, lightness 128-158, saturation 11-19) go,
    the soles of his boots (darker grey: 83-94) and the whites of his eyes
    (warmer: saturation 23-28) stay;
  - the image maker's halo round him, warmed by his skin beside it (more
    saturated than the edge's ground), is ground where it joins the ground
    and is light (GROW_LUM) and not as saturated as his skin (GROW_SAT);
  - his figures are the big parts left; a speck of the ground's texture
    darker than the rest (under 1% of the biggest part) is ground;
  - a hard edge (his outline is dark and the ground is not white: nothing
    to unmix): ./newbro-strip.py makes him small, which softens it, then
    hardens it again as the game's sheets are.

His sword swing came as eight figures in a row on a grey ground (2026-12-10),
the blade of one reaching past the next figure's columns and the tallest
sword's tip near the picture's top: neither cut apart by columns nor laid
out with room above.  --whole writes the picture as keyed, the words
cleared, every figure where it was: ./newbro-swing.py finds them as pieces.

  python3 tools/art/figure-render/grid-strip.py GRID.jpg STRIP.png [--whole]
"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LIGHT = 238        # the least of R, G, B at or over this is the white ground
HOLE = 60          # a white pocket shut in by his limbs, at least this many px, is ground too (v2.3.7165: the gaps between arm and body in running right were 90-346 px, the white of his eye 23 at most)
BAND = 3           # px round the ground unmixed from white
GAP = 24           # clear px between figures in the strip
SHORT = 0.4        # a band of rows shorter than this of the tallest is words, not a figure
EDGE = 4           # px round the picture's edge its ground is read from
SAT_PAD = 2        # a grey ground: saturation this much over the edge's most is still ground
LUM_PAD = 10       # a grey ground: lightness this far past the edge's darkest and lightest is still ground (the lightness of a pocket's median, past its 1st and 99th percentiles)
SPECK = 0.01       # a grey ground: a part under this share of the biggest is the ground's texture, not a figure
GROW_LUM = 110     # a grey ground: its halo, warmed by his skin beside it, is ground if joined to it, this light at least ...
GROW_SAT = 70      # ... and at most this saturated (v2.3.7165, his standing: the halo 110-174 light, saturation 27-68; his trousers at most 100 light, his skin 119 saturated at least)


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


def components(mask):
    """the 4-connected parts of a mask, labelled 1.. (0: off), and how many:
    each row's runs, joined to the runs they touch in the row above."""
    h, w = mask.shape
    parent = []

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    rows = []
    for y in range(h):
        d = np.diff(np.concatenate([[0], mask[y].astype(np.int8), [0]]))
        cur = []
        for s0, e0 in zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]):
            parent.append(len(parent))
            cur.append((int(s0), int(e0), len(parent) - 1))
        if rows:
            prev, i, j = rows[-1], 0, 0
            while i < len(prev) and j < len(cur):
                ps, pe, pl = prev[i]
                cs, ce, cl = cur[j]
                if ps < ce and cs < pe:
                    a, b = find(pl), find(cl)
                    if a != b:
                        parent[max(a, b)] = min(a, b)
                if pe < ce:
                    i += 1
                else:
                    j += 1
        rows.append(cur)
    lab, roots = np.zeros((h, w), np.int32), {}
    for y, cur in enumerate(rows):
        for s0, e0, l0 in cur:
            lab[y, s0:e0] = roots.setdefault(find(l0), len(roots) + 1)
    return lab, len(roots)


def ground_look(rgb):
    """the ground, read off the picture's edge: None for white, else the
    grey's lightness (1st, 99th percentile, least, most) and saturation
    (99th percentile, most)."""
    e = np.concatenate([rgb[:EDGE].reshape(-1, 3), rgb[-EDGE:].reshape(-1, 3),
                        rgb[:, :EDGE].reshape(-1, 3), rgb[:, -EDGE:].reshape(-1, 3)]).astype(np.float32)
    if np.median(e.min(axis=1)) >= LIGHT:
        return None
    lum, sat = e.mean(axis=1), e.max(axis=1) - e.min(axis=1)
    return {'lum': [float(np.percentile(lum, 1)), float(np.percentile(lum, 99)), float(lum.min()), float(lum.max())],
            'sat': [float(np.percentile(sat, 99)), float(sat.max())]}


def key_grey(rgb, look):
    """RGBA from a picture on a grey ground: see module notes."""
    f = rgb.astype(np.float32)
    lum, sat = f.mean(axis=2), f.max(axis=2) - f.min(axis=2)
    lo, hi = look['lum'][2] - LUM_PAD, look['lum'][3] + LUM_PAD
    cand = (sat <= look['sat'][1] + SAT_PAD) & (lum >= lo) & (lum <= hi)
    lab, n = components(cand)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]).tolist())) - {0}
    sizes = np.bincount(lab.ravel(), minlength=n + 1)
    keep_lo, keep_hi = look['lum'][0] - LUM_PAD, look['lum'][1] + LUM_PAD
    ground = np.isin(lab, list(edge))
    holes, kept = [], []
    order = np.argsort(lab.ravel(), kind='stable')
    starts = np.concatenate([[0], np.cumsum(sizes)])
    for i in range(1, n + 1):
        if i in edge:
            continue
        idx = order[starts[i]:starts[i + 1]]
        if sizes[i] < HOLE:
            continue
        ml, ms = float(np.median(lum.ravel()[idx])), float(np.median(sat.ravel()[idx]))
        if keep_lo <= ml <= keep_hi and ms <= look['sat'][0]:
            ground.ravel()[idx] = True
            holes.append(int(sizes[i]))
        else:
            kept.append((int(sizes[i]), round(ml), round(ms)))
    halo, k = components((lum >= GROW_LUM) & (lum <= hi) & (sat <= GROW_SAT))
    joined = np.unique(halo[ground])
    grew = np.isin(halo, joined[joined > 0]) & ~ground
    ground |= grew
    parts, m = components(~ground)
    psz = np.bincount(parts.ravel(), minlength=m + 1)
    psz[0] = 0
    specks = [i for i in range(1, m + 1) if psz[i] < SPECK * psz.max()]
    ground |= np.isin(parts, specks)
    rgba = np.concatenate([np.where(ground[..., None], 0, rgb), np.where(ground, 0, 255)[..., None]], axis=2).astype(np.uint8)
    print(f'grey ground: lightness {lo:.0f}-{hi:.0f}, saturation to {look["sat"][1] + SAT_PAD:.0f}; '
          f'pockets kept as him (size, lightness, saturation): {sorted(kept, reverse=True)[:8]}; '
          f'{int(grew.sum())} px of its halo; {len(specks)} specks of the ground taken out')
    return rgba, sorted(holes, reverse=True)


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
    whole = '--whole' in argv
    argv = [a for a in argv if a != '--whole']
    if len(argv) != 2:
        sys.exit(__doc__)
    src, out = argv
    rgb = np.array(Image.open(src).convert('RGB'))
    look = ground_look(rgb)
    rgba, holes = key_out(rgb) if look is None else key_grey(rgb, look)
    solid = rgba[..., 3] > 127
    bands = runs(np.nonzero(solid.any(axis=1))[0], 3)
    tall = max(b1 - b0 + 1 for b0, b1 in bands)
    rows = [(b0, b1) for b0, b1 in bands if b1 - b0 + 1 >= SHORT * tall]
    keep = np.zeros(len(rgba), bool)
    for b0, b1 in rows:
        keep[b0:b1 + 1] = True
    rgba[~keep] = 0   # the words (a title, the labels) gone: a figure's window reaches up past them
    if whole:   # v2.3.7165: the swing's figures overlap in columns; they stay where they are
        Image.fromarray(rgba, 'RGBA').save(out)
        print(f'{out}: keyed whole, {rgba.shape[1]}x{rgba.shape[0]} (bands {bands}); '
              f'pockets of the ground cut out: {holes or "none"}')
        return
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
          f'pockets of the ground cut out: {holes or "none"}')
    for i, f in enumerate(figs):
        print(f"  frame {i + 1}: row {f['row'] + 1}, head {f['ground'] - f['top']} px over the ground, "
              f"lowest {f['ground'] - f['bot']} px over it")


if __name__ == '__main__':
    main(sys.argv[1:])

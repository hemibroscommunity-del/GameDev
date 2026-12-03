#!/usr/bin/env python3
"""v2.3.7081: THE BRO, CLEANED BY A TOOL -- choice (B) of the bro proof page.

Owner, 2026-12-02: "I wanted the players to look like high definition
characters in pixel art inspired style ... right now it's essentially a flat
basic cartoon".  Asked "a proof first, or regenerate everything?": "Proof
first".  The proof page (public/tools/bro-proof/) shows the bro four ways on
the same ground; this script makes way (B): TODAY's standing sprite, made
cleaner by a tool alone, with no new drawing.

It reads public/sprites/player/stand-south.png (the one-frame standing pose,
facing the camera, 256 x 256) and writes two pictures for the page ONLY --
nothing here enters the game, its loaders or its sprites:

  public/tools/bro-proof/tidy.png    B1 "tidied":
      - the edge made hard (a pixel is solid or gone, no half-see-through
        rim that the phone's filter turns to a soft halo);
      - his colours snapped to a few flat tones (PALETTE), the way pixel art
        is shaded, so the speckled noise inside the trousers, the skin and
        the boots becomes clean flat areas;
      - stray single pixels (a pixel none of its 8 neighbours shares) taken
        into the colour round them;

  public/tools/bro-proof/smooth.png  B2 "smoothed lines": B1 brought down to
      his own drawn pixels (2 x 2 blocks, the most common colour of each),
      then blown back up with Scale2x (EPX, written out below): the classic
      pixel-art scaler, which turns stair-steps into clean diagonals and
      round curves without blurring anything.

Both are palette PNGs of at most 256 colours (the art law), kept small.
Python 3 + Pillow only (no new dependency; the repo has no image library).

  python3 tools/art/bro-proof.py
"""
import os
import sys

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'public', 'sprites', 'player', 'stand-south.png')
OUT = os.path.join(ROOT, 'public', 'tools', 'bro-proof')

PALETTE = 20        # flat tones for the whole figure (skin, trousers, boots, eyes, outline)
SPECK = 4           # a patch of one colour this small or smaller is a speck, not a drawn shape
ALPHA_CUT = 128     # at or above: solid; below: gone


def load():
    im = Image.open(SRC).convert('RGBA')
    w, h = im.size
    px = im.load()
    return im, w, h, px


def tidy(im, w, h):
    src = im.load()
    solid = [[src[x, y][3] >= ALPHA_CUT for x in range(w)] for y in range(h)]
    # the figure's own colours, snapped to a few tones (median cut over the solid pixels only)
    rgb = Image.new('RGB', (w, h), (0, 0, 0))
    rp = rgb.load()
    for y in range(h):
        for x in range(w):
            if solid[y][x]:
                r, g, b, _ = src[x, y]
                rp[x, y] = (r, g, b)
    pts = [rp[x, y] for y in range(h) for x in range(w) if solid[y][x]]
    strip = Image.new('RGB', (len(pts), 1))
    strip.putdata(pts)
    pal_img = strip.quantize(colors=PALETTE, method=Image.Quantize.MAXCOVERAGE, kmeans=4, dither=Image.Dither.NONE)
    q = rgb.quantize(palette=pal_img, dither=Image.Dither.NONE)
    qi = q.load()
    pal = q.getpalette()[:PALETTE * 3]
    colours = [tuple(pal[i * 3:i * 3 + 3]) for i in range(PALETTE)]
    idx = [[qi[x, y] if solid[y][x] else -1 for x in range(w)] for y in range(h)]

    # specks: a patch of one colour no bigger than SPECK pixels (joined side
    # to side) takes the colour most common round it.  Drawn lines (the pecs,
    # the mouth, the outline) are long patches and stay; the noise inside the
    # trousers and the skin is small patches and goes.
    for _ in range(2):
        seen = [[False] * w for _ in range(h)]
        for y in range(h):
            for x in range(w):
                c = idx[y][x]
                if c < 0 or seen[y][x]:
                    continue
                patch, stack, edge = [], [(x, y)], []
                seen[y][x] = True
                while stack:
                    px_, py_ = stack.pop()
                    patch.append((px_, py_))
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = px_ + dx, py_ + dy
                        if not (0 <= nx < w and 0 <= ny < h):
                            continue
                        n = idx[ny][nx]
                        if n == c and not seen[ny][nx]:
                            seen[ny][nx] = True
                            stack.append((nx, ny))
                        elif n != c and n >= 0:
                            edge.append(n)
                if len(patch) <= SPECK and edge:
                    fill = max(set(edge), key=edge.count)
                    for px_, py_ in patch:
                        idx[py_][px_] = fill

    # the outline's own colour (the darkest tone): B2's shrink keeps it
    # wherever a block holds any of it.  (Forcing every edge pixel to it was
    # tried and blacked out his ears: the sprite's outline is already even.)
    dark = min(range(PALETTE), key=lambda i: sum(colours[i]))
    return idx, colours, dark


def down2(idx, w, h, dark):
    """His own drawn pixels: each 2 x 2 block becomes its most common colour
    (a block more than half see-through is see-through)."""
    W, H = w // 2, h // 2
    out = [[-1] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            blk = [idx[2 * y + j][2 * x + i] for j in (0, 1) for i in (0, 1)]
            solid = [c for c in blk if c >= 0]
            if len(solid) >= 2:
                out[y][x] = dark if dark in solid else max(set(solid), key=solid.count)
    return out, W, H


def scale2x(idx, w, h):
    """Scale2x / EPX (Andrea Mazzoleni's rules): each pixel P becomes four,
    and a corner takes a neighbour's colour only where two neighbours agree
    and the other two do not -- a stair-step becomes a diagonal, nothing is
    blended."""
    out = [[-1] * (w * 2) for _ in range(h * 2)]

    def at(x, y):
        x = min(max(x, 0), w - 1)
        y = min(max(y, 0), h - 1)
        return idx[y][x]

    for y in range(h):
        for x in range(w):
            p = idx[y][x]
            a, b, c, d = at(x, y - 1), at(x + 1, y), at(x - 1, y), at(x, y + 1)
            e0 = e1 = e2 = e3 = p
            if a != d and c != b:
                if c == a:
                    e0 = a
                if a == b:
                    e1 = b
                if d == c:
                    e2 = c
                if b == d:
                    e3 = d
            out[2 * y][2 * x] = e0
            out[2 * y][2 * x + 1] = e1
            out[2 * y + 1][2 * x] = e2
            out[2 * y + 1][2 * x + 1] = e3
    return out


def save(idx, colours, w, h, name):
    # index 0 is see-through; the figure's tones follow
    im = Image.new('P', (w, h), 0)
    flat = [0, 0, 0]
    for c in colours:
        flat += list(c)
    flat += [0] * (768 - len(flat))
    im.putpalette(flat)
    p = im.load()
    for y in range(h):
        for x in range(w):
            p[x, y] = idx[y][x] + 1 if idx[y][x] >= 0 else 0
    im.info['transparency'] = 0
    path = os.path.join(OUT, name)
    im.save(path, optimize=True, transparency=0)
    print(f'{os.path.relpath(path, ROOT)}  {w}x{h}  {len(colours) + 1} colours  {os.path.getsize(path)} bytes')


def main():
    os.makedirs(OUT, exist_ok=True)
    im, w, h, _ = load()
    idx, colours, dark = tidy(im, w, h)
    save(idx, colours, w, h, 'tidy.png')
    small, W, H = down2(idx, w, h, dark)
    save(scale2x(small, W, H), colours, w, h, 'smooth.png')
    return 0


if __name__ == '__main__':
    sys.exit(main())

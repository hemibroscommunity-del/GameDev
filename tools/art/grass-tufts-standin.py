#!/usr/bin/env python3
"""v2.3.7090 (card ART, part 7, job 2): THE GRASS TUFTS' STAND-IN, A TRIAL.

    python3 tools/art/grass-tufts-standin.py

The owner on the painted meadow, 2026-12-03: "Real grass would have blades
coming up to the feet in a hair like fashion."  Until his own painted tuft
sheet comes (about six tufts on flat magenta), the trial `?grasstufts=1`
draws these: six tufts of tapered blades drawn here in the greens of HIS
painted meadow (public/world/ground/commons-painted-A.png: its colours,
darkest at the root to lightest at the tip), each CELL_W x CELL_H px at the
game's 2 px a game px, side by side in one sheet, its foot at the cell's
bottom middle.  A palette PNG of a few dozen colours (the memory law's 256 at
most).  Clearly a stand-in: his sheet replaces the file, same cells.
"""
import math, random
from PIL import Image, ImageDraw

SRC = 'public/world/ground/commons-painted-A.png'
OUT = 'public/world/trial/grass-tufts-standin.png'
CELL_W, CELL_H, N = 64, 56, 6

pic = Image.open(SRC).convert('RGB')
cols = sorted({c for _, c in pic.getcolors(1 << 16)}, key=lambda c: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2])
greens = [c for c in cols if c[1] > c[0] and c[1] > c[2] + 60]   # greens only (no flower whites)
ramp = [greens[int(k * (len(greens) - 1) / 5)] for k in range(6)]   # dark root .. light tip
ramp[0] = tuple(int(v * 0.74) for v in ramp[0])   # a darker root, so a tuft reads as standing up off the grass
ramp[1] = tuple(int(v * 0.88) for v in ramp[1])

S = 4   # drawn at 4x, shrunk: soft blade edges, then hardened
sheet = Image.new('RGBA', (CELL_W * N * S, CELL_H * S), (0, 0, 0, 0))
d = ImageDraw.Draw(sheet)
rnd = random.Random(7090)
for t in range(N):
    ox = t * CELL_W * S + CELL_W * S // 2
    blades = rnd.randint(14, 22)
    order = sorted(range(blades), key=lambda b: rnd.random())
    for b in order:
        root = ox + rnd.uniform(-14, 14) * S
        h = rnd.uniform(26, 52) * S
        lean = rnd.uniform(-16, 16) * S
        w = rnd.uniform(2.0, 3.4) * S
        steps = 10
        for s in range(steps):
            u0, u1 = s / steps, (s + 1) / steps
            def at(u):
                return (root + lean * u * u, CELL_H * S - 1 - h * u)
            (x0, y0), (x1, y1) = at(u0), at(u1)
            w0, w1 = w * (1 - u0), w * (1 - u1)
            c = ramp[min(5, int((u0 + rnd.uniform(0, 0.15)) * 6))]
            d.polygon([(x0 - w0, y0), (x0 + w0, y0), (x1 + w1, y1), (x1 - w1, y1)], fill=c + (255,))
small = sheet.resize((CELL_W * N, CELL_H), Image.LANCZOS)
px = small.load()
for y in range(small.height):
    for x in range(small.width):
        r, g, b, a = px[x, y]
        px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
q = small.quantize(colors=48, method=Image.FASTOCTREE)
q.save(OUT, optimize=True, transparency=q.getpixel((0, 0)) if small.getpixel((0, 0))[3] == 0 else None)
print(OUT, small.size, 'ramp', ramp)

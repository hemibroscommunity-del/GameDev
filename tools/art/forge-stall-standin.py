#!/usr/bin/env python3
"""v2.3.7096 (card ART, part 11): THE FORGE STALL'S STAND-INS, A PREVIEW.

    python3 tools/art/forge-stall-standin.py

Until the owner's painted forge stall comes (docs/plan/census/
ART-forge-stall.md), the stall town's forge (`?stalltown`, src/game/
stallTown.js STALL_ART) draws these, at the paths his will take:
  public/sprites/props/stall-forge.png         the plain market stall
                                               (public/sprites/props/
                                               market-stall.png) at 320 px
                                               wide, 2 px a game px;
  public/sprites/props/stall-forge-banner.png  a strip of dark red canvas on a
                                               wooden rod with a black hammer
                                               and its foot cut in two points,
                                               drawn here, 80 px long (40 game
                                               px).
Both 256 colours or fewer.  tools/art/forge-stall.mjs lays his picture in
over them.
"""
from PIL import Image, ImageDraw

OUT_STALL = 'public/sprites/props/stall-forge.png'
OUT_BANNER = 'public/sprites/props/stall-forge-banner.png'

st = Image.open('public/sprites/props/market-stall.png').convert('RGBA')
w = 320
st = st.resize((w, round(st.height * w / st.width)), Image.LANCZOS)
st.quantize(colors=255, method=Image.FASTOCTREE, dither=Image.Dither.NONE).convert('RGBA').save(OUT_STALL, optimize=True)

S = 4
W, H = 52, 80
b = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))
d = ImageDraw.Draw(b)
rod = (112, 78, 44, 255)
d.rounded_rectangle((0, 0, W * S - 1, 6 * S), radius=2 * S, fill=rod)
red, dark = (128, 30, 34, 255), (88, 18, 22, 255)
x0, x1, top, foot = 5 * S, (W - 5) * S, 6 * S, (H - 12) * S
d.polygon([(x0, top), (x1, top), (x1, foot), ((x0 + x1) // 2 + 6 * S, (H - 4) * S), ((x0 + x1) // 2, foot), ((x0 + x1) // 2 - 6 * S, (H - 4) * S), (x0, foot)], fill=red)
d.line([(x0 + 2 * S, top), (x0 + 2 * S, foot)], fill=dark, width=S)
cx = (x0 + x1) // 2
d.rectangle((cx - 2 * S, 22 * S, cx + 2 * S, 52 * S), fill=(20, 18, 18, 255))
d.rectangle((cx - 10 * S, 18 * S, cx + 10 * S, 28 * S), fill=(20, 18, 18, 255))
small = b.resize((W, H), Image.LANCZOS)
px = small.load()
for y in range(H):
    for x in range(W):
        r, g, bl, a = px[x, y]
        px[x, y] = (r, g, bl, 255) if a >= 128 else (0, 0, 0, 0)
small.quantize(colors=64, method=Image.FASTOCTREE, dither=Image.Dither.NONE).convert('RGBA').save(OUT_BANNER, optimize=True)
print(OUT_STALL, st.size, OUT_BANNER, small.size)

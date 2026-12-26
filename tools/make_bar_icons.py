#!/usr/bin/env python3
"""v2.3.2822: the metal-bar bag icons, one per metal, from ONE grey bar.

Owner, 2026-09-24: "Add this for the metal bar (that you can recolor for
different metal tiers).  You can recolor this one to copper."

The source (assets/items/metal-bar.png) is a painted silver-grey ingot.  Each
metal is a GRADIENT MAP of that painting: every pixel's brightness is looked up
on the metal's own ramp (shadow -> mid -> light), so the painter's shading,
chips and highlights survive exactly and only the hue changes.  The dark
outline stays dark because it sits at the bottom of every ramp.

    python3 tools/make_bar_icons.py              # every metal
    python3 tools/make_bar_icons.py iron blacksteel   # just these

writes public/icons/items/bar-<metal>.webp at 256x256 (the size of every other
item icon, e.g. ore-copper.webp).  A new metal is one line in METALS.
"""
import sys

from PIL import Image

SRC = 'assets/items/metal-bar.png'
OUT = 'public/icons/items/bar-{}.webp'
SIZE = 256
PAD = 0.06  # breathing room around the ingot, as a fraction of the icon

# Ramp stops: (brightness 0..1, (r, g, b)).  Brightness is the source's own
# luminance, so 0 is the outline and 1 is the specular glint.
METALS = {
    'copper': [
        (0.00, (38, 16, 8)),
        (0.30, (110, 48, 22)),
        (0.55, (178, 92, 48)),
        (0.78, (226, 146, 92)),
        (1.00, (255, 226, 190)),
    ],
    # v2.3.3092: the bars armour is forged from (server/src/armorforge.js) --
    # iron a cool grey and black steel a blued near-black, the colours the
    # armour itself wears (src/rendering/traits/materialTints.js MATERIALS:
    # iron [198,206,218] at 0.80, blacksteel [73,78,97] at 0.38).  The file
    # names follow the metal ids: bar-iron.webp, bar-blacksteel.webp.
    'iron': [
        (0.00, (18, 20, 24)),
        (0.30, (66, 72, 80)),
        (0.55, (118, 126, 136)),
        (0.78, (168, 176, 187)),
        (1.00, (236, 241, 247)),
    ],
    'blacksteel': [
        (0.00, (6, 7, 10)),
        (0.30, (26, 28, 36)),
        (0.55, (50, 54, 68)),
        (0.78, (84, 90, 110)),
        (1.00, (168, 177, 206)),
    ],
    # v2.3.7387 (Batch D1): upper-tier metal bar icons matching FORGE_FINISHES
    # (src/data/forgeFinishes.js) so every metal tier in BLACKSMITH_TIERS has
    # its own smelted bar art.
    'titanium': [
        (0.00, (18, 32, 34)),
        (0.30, (64, 106, 110)),
        (0.55, (118, 178, 180)),
        (0.78, (168, 222, 222)),
        (1.00, (236, 252, 252)),
    ],
    'obsidian': [
        (0.00, (12, 13, 28)),
        (0.30, (38, 43, 88)),
        (0.55, (76, 84, 164)),
        (0.78, (124, 134, 212)),
        (1.00, (214, 219, 255)),
    ],
    'mythril': [
        (0.00, (12, 30, 48)),
        (0.30, (42, 102, 158)),
        (0.55, (97, 188, 255)),
        (0.78, (162, 220, 255)),
        (1.00, (236, 249, 255)),
    ],
    'diamond': [
        (0.00, (24, 46, 52)),
        (0.30, (92, 158, 170)),
        (0.55, (164, 232, 240)),
        (0.78, (214, 252, 255)),
        (1.00, (250, 255, 255)),
    ],
    'abyssal': [
        (0.00, (20, 8, 34)),
        (0.30, (66, 28, 104)),
        (0.55, (113, 58, 172)),
        (0.78, (168, 114, 224)),
        (1.00, (234, 210, 255)),
    ],
    'dragonbone': [
        (0.00, (46, 34, 18)),
        (0.30, (128, 102, 62)),
        (0.55, (198, 166, 112)),
        (0.78, (246, 213, 153)),
        (1.00, (255, 245, 220)),
    ],
    'shadowsteel': [
        (0.00, (16, 19, 28)),
        (0.30, (56, 64, 88)),
        (0.55, (108, 120, 158)),
        (0.78, (156, 170, 208)),
        (1.00, (224, 232, 250)),
    ],
    'bloodstone': [
        (0.00, (42, 8, 14)),
        (0.30, (126, 26, 42)),
        (0.55, (208, 54, 76)),
        (0.78, (244, 106, 124)),
        (1.00, (255, 206, 214)),
    ],
    'runestone': [
        (0.00, (12, 38, 26)),
        (0.30, (44, 118, 80)),
        (0.55, (97, 217, 150)),
        (0.78, (158, 240, 194)),
        (1.00, (230, 255, 240)),
    ],
    'sunstone': [
        (0.00, (48, 28, 4)),
        (0.30, (148, 92, 14)),
        (0.55, (236, 164, 34)),
        (0.78, (255, 206, 86)),
        (1.00, (255, 245, 196)),
    ],
    'demonite': [
        (0.00, (34, 8, 4)),
        (0.30, (108, 28, 10)),
        (0.55, (172, 52, 21)),
        (0.78, (224, 96, 52)),
        (1.00, (255, 196, 164)),
    ],
    'spiritforge': [
        (0.00, (8, 40, 36)),
        (0.30, (28, 134, 118)),
        (0.55, (64, 255, 220)),
        (0.78, (148, 255, 236)),
        (1.00, (232, 255, 250)),
    ],
    'starforged': [
        (0.00, (22, 16, 48)),
        (0.30, (76, 60, 148)),
        (0.55, (142, 120, 244)),
        (0.78, (192, 176, 255)),
        (1.00, (240, 234, 255)),
    ],
    'celestial': [
        (0.00, (50, 44, 18)),
        (0.30, (144, 132, 66)),
        (0.55, (224, 210, 124)),
        (0.78, (255, 246, 178)),
        (1.00, (255, 254, 232)),
    ],
    'antimatter': [
        (0.00, (44, 10, 32)),
        (0.30, (136, 36, 98)),
        (0.55, (232, 84, 172)),
        (0.78, (255, 148, 210)),
        (1.00, (255, 222, 242)),
    ],
    'worldbreaker': [
        (0.00, (34, 8, 48)),
        (0.30, (110, 28, 148)),
        (0.55, (192, 60, 244)),
        (0.78, (228, 132, 255)),
        (1.00, (248, 218, 255)),
    ],
}


def ramp(stops, t):
    t = max(0.0, min(1.0, t))
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            k = 0.0 if t1 == t0 else (t - t0) / (t1 - t0)
            return tuple(round(a + (b - a) * k) for a, b in zip(c0, c1))
    return stops[-1][1]


def main():
    src = Image.open(SRC).convert('RGBA')
    src = src.crop(src.getbbox())
    # Normalise brightness to the painting's own range so every ramp is used
    # end to end whatever the source's exposure.
    px = list(src.getdata())
    lums = [(0.299 * r + 0.587 * g + 0.114 * b) for r, g, b, a in px if a > 32]
    lo, hi = min(lums), max(lums)
    # v2.3.3092: name metals on the command line to write only those (the
    # copper bar already shipped and its file should not churn)
    only = set(sys.argv[1:])
    for name, stops in METALS.items():
        if only and name not in only:
            continue
        out = [(*ramp(stops, ((0.299 * r + 0.587 * g + 0.114 * b) - lo) / (hi - lo)), a) for r, g, b, a in px]
        im = Image.new('RGBA', src.size)
        im.putdata(out)
        side = round(max(im.size) / (1 - 2 * PAD))
        canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        canvas.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
        canvas = canvas.resize((SIZE, SIZE), Image.LANCZOS)
        canvas.save(OUT.format(name), 'WEBP', quality=90, method=6)
        print('wrote', OUT.format(name))


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""v2.3.7165: his COLOURS' ROLES, so the game can recolour him (card ART; ?newbro=1).

The owner, of the new bro: "this is the mannequin that can be recolored and
used with other art traits right?"  His sheets are drawn in his own colours
(an orange-tan skin, olive trousers, black boots), and today's recolour
(bodyRecolor.js) finds the skin, trousers and boots by today's frames (the
garment bands, the trouser judge, the eye masks): none of it fits his.

But every sheet of his is 255 colours and one see-through (./newbro-strip.py
palette_png: the sheet's ONE palette, every pixel opaque), so a look is the
same picture with its palette recoloured: this gives each palette entry its
ROLE, once, offline, and the game recolours the entries of a role
(src/rendering/newBroLook.js), never a pixel:

  0 keep   his outline and darkest lines (value under DARK), the light greys
           (the whites of his eyes, his teeth), any other hue (an iris);
  1 skin   a warm hue (red to orange, HUE_SKIN), saturated;
  2 pants  an olive hue (HUE_PANTS), a little saturated;
  3 boots  a grey (unsaturated) between his outline and the light greys, in
           the lower part of a frame (BOOT_ROWS of the figure's height: a grey
           as high as his face is his eye's, kept);
  4 eye    an eye's white (or a tooth): drawn as drawn in his own skin, a
           white at its own shading in any other (newBroLook.js EYE_WHITE).
           His whites are painted warm, a pale orange in the east facing's
           shade: kept as drawn they read as an orange eye on a dark skin (the
           owner: "Dark skin east still needs the whites of his eyes fixed").

An entry is one colour, so its role is one: but a grey's role also asks WHERE
its pixels are.  An entry whose pixels fall both in the boots and above them
takes the role most of its pixels have, and the rest are moved to the nearest
entry of their own role (`moved` below, a handful of pixels a sheet; the PNG
rewritten with them).

Each role's REF (the brightness that comes out as the picked colour) as
today's: today's refs (bodyRecolor.js SKIN_REF 149, PANTS_REF 112, SHOES_REF
75) over the median brightness of today's own pixels of that role
(public/sprites/player/stand-south.png), times his own median: so a picked
colour lands on his skin as it lands on today's, his shading kept.

Writes src/rendering/newBroRoles.js (never edit by hand): REFS, and for each
sheet its roles (a digit an entry) and its palette's hash (the game recolours
only the palette it was made for: a sheet laid in again and not this run after
it is drawn as drawn, and a warning said).

  python3 tools/art/figure-render/newbro-roles.py [--preview OUT.png]
"""
import argparse
import importlib.util
import os
import sys
import zlib

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
ART = os.path.join(REPO, 'public', 'sprites', 'newbro')
TODAY = os.path.join(REPO, 'public', 'sprites', 'player', 'stand-south.png')
JS = os.path.join(REPO, 'src', 'rendering', 'newBroRoles.js')
DIRS = ['south', 'southwest', 'east', 'northeast', 'north']
SHEETS = ([f'{p}-{d}' for p in ('stand', 'run', 'hit', 'swing') for d in DIRS]
          + [f'portrait/stand-{d}' for d in DIRS]
          # v2.3.7165: his bulked arms over his armour (newbro-gear.py --arms; the owner: "Arms look
          # too skinny"), worn in his look's skin as his body is: their skin entries only (gear_roles)
          + [f'gear/arms/{d}' for d in DIRS] + [f'gear/arms/hi/{d}' for d in DIRS]
          # ...and over it on his run (newbro-gear.py --run; the owner: "Run"), a facing once cut
          + [f'gear/arms/run-{d}' for d in DIRS]
          + [f'gear/arms/hit-{d}' for d in DIRS])
TODAY_REF = {1: 149, 2: 112, 3: 75}   # bodyRecolor.js SKIN_REF, PANTS_REF, SHOES_REF
EYE_TOP = 0.9      # an eye's white this share up its brightness comes out as newBroLook.js EYE_WHITE (the rest shaded under it)
DARK = 0.16        # a value under this is his outline: kept
GREY = 0.22        # a saturation under this is a grey
LIGHT = 0.5        # a grey this light or more is an eye's white or a tooth: kept
HUE_SKIN = (340, 45)
HUE_PANTS = (45, 100)
PANTS_SAT = 0.15
BOOT_ROWS = 0.45   # a boot is in a frame's figure below this share of its height
ISLAND = 6         # a patch of a role this small (px, a 128 cell) inside another is a stray
HEAD_ROWS = 0.4    # a frame's figure's top share his head is in (the swing's raised fists above it)
EYE_DARK = 0.3     # a pupil, an iris's dark: this dark...
PUPIL_SAT = 0.5    # ...and this grey (his outline, brows, lids, ears and nostrils are a dark red-brown)
EYE_SAT = 0.62     # an eye's white, a tooth: this unsaturated at most (his skin 0.66 and over)...
EYE_LUM = 140      # ...this light at least (his iris and the eye's shade under it)...
EYE_NEAR = 2       # ...within this many px of a pupil in its row (a 128 cell; 2 x on the 256 portrait; an olive this near is an iris's)...
EYE_TALL = 2       # ...or this many rows past its ends on the 256 portrait (its whites round them; none on a 128 cell)...
EYE_ROWS = 0.25    # ...in this top share of the figure (his face: the swing's fists are below it)
IRIS_V = 0.6       # the portrait's iris: this dark at most...
IRIS_SAT = 0.56    # ...and this grey or olive (its lid lines are red-brown, 0.65 and over)
FRONT = ('east',)  # a profile: its pupil at the eye's front, the white a row's run behind it (left; west is east
EYE_RUN = 3        #   mirrored), this many px at most (2 x on the portrait): in front and under it is his cheek's light
BACK = ('north', 'northeast')   # facings that show the back of his head: no eye there (a pupil-dark ear line is)
GLINT = 2 / 3      # a skin or trousers colour this share of whose pixels are on a boot (BOOT_NEAR px) is the boot's
BOOT_NEAR = 2
NAMES = {0: 'keep', 1: 'skin', 2: 'pants', 3: 'boots', 4: 'eye'}


def hsv(rgb):
    c = rgb.astype(float) / 255
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    mx, mn = c.max(-1), c.min(-1)
    d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    return h, s, mx


def colour_roles(rgb):
    """each colour's role by its colour alone (a grey: boots, kept where it is high)"""
    h, s, v = hsv(rgb)
    out = np.zeros(h.shape, np.uint8)
    lit = v >= DARK
    out[lit & (s >= GREY) & ((h >= HUE_SKIN[0]) | (h < HUE_SKIN[1]))] = 1
    out[lit & (s >= PANTS_SAT) & (h >= HUE_PANTS[0]) & (h <= HUE_PANTS[1])] = 2
    out[lit & (s < GREY) & (v < LIGHT) & (out == 0)] = 3
    return out


def lum(rgb):
    c = rgb.astype(float)
    return 0.299 * c[..., 0] + 0.587 * c[..., 1] + 0.114 * c[..., 2]


def cells(sheet, a):
    """the frames' boxes: a frame is a column run of the sheet's cell width (its height)"""
    h, w = a.shape
    cw = h if not sheet.startswith('swing-') else None
    if cw is None:   # the swing's frames are 8 a sheet (newBroSwing.js SHEET)
        cw = w // 8
    return [(x, min(w, x + cw)) for x in range(0, w, cw)]


def high(sheet, a, share=BOOT_ROWS):
    """pixels above the boots: the top BOOT_ROWS of each frame's figure (`share`: another top share)"""
    out = np.zeros(a.shape, bool)
    for x0, x1 in cells(sheet, a):
        rows = np.nonzero((a[:, x0:x1] != 0).any(axis=1))[0]
        if not len(rows):
            continue
        top, bot = rows.min(), rows.max()
        out[:int(top + share * (bot - top)), x0:x1] = True
    return out


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


GRID = _load('grid_strip', 'grid-strip.py')   # components()


def grown(m, n):
    for _ in range(n):
        o = m.copy()
        o[1:] |= m[:-1]; o[:-1] |= m[1:]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
        m = o
    return m


def eye_whites(sheet, a, pal):
    """the pixels of his eyes' whites (and teeth), and of his eyes (an olive
    iris in them): a white is light and less orange than his skin (EYE_SAT,
    EYE_LUM: his skin's lights are as light but more saturated) near a pupil
    (dark and grey: his other dark lines are red-brown) in its own row
    (EYE_NEAR: above and under it are his brow's and lids' lights; on the
    portrait a little past its ends, reached from it through the eye's white
    and iris, never over a lid line: EYE_TALL, IRIS_V, IRIS_SAT), in a
    profile only in a run behind it (FRONT, EYE_RUN: in front of it is his
    cheek's light), in his face (EYE_ROWS), off his outline, and
    never in a facing that shows the back of his head (BACK).  v2.3.7165: it was a pale colour
    touching any dark pixel, which missed the east facing's whites (two px
    from the pupil, warmer) and took a light on his brow's edge (touching
    the outline)."""
    if sheet.rsplit('-', 1)[-1] in BACK:
        return np.zeros(a.shape, bool), np.zeros(a.shape, bool)
    big = 2 if sheet.startswith('portrait/') else 1
    inner = (a != 0) & ~grown(a == 0, big) & high(sheet, a, EYE_ROWS)
    _, s, v = hsv(pal)
    c = pal.astype(int)
    white = ((s <= EYE_SAT) & (lum(pal) >= EYE_LUM) & (c[:, 0] >= c[:, 2]))[a] & inner
    pupil = ((v < EYE_DARK) & (s < PUPIL_SAT))[a] & inner
    iris = ((v < IRIS_V) & (s < IRIS_SAT))[a] & inner
    near = inner & grown(pupil, EYE_NEAR * big)
    if sheet.rsplit('-', 1)[-1] not in FRONT:
        beside = pupil.copy()   # in a pupil's own rows: above and under it are his brow's and lids' lights
        for d in range(1, EYE_NEAR * big + 1):
            beside[:, d:] |= pupil[:, :-d]
            beside[:, :-d] |= pupil[:, d:]
        if big == 1:   # a 128 cell's eye is two or three px: its iris's shade as red as a lid line, nothing to flood through
            return white & beside, near
        for d in range(1, EYE_TALL * (big - 1) + 1):   # the portrait's whites round past its pupil's ends...
            beside[d:] |= beside[:-d].copy()
            beside[:-d] |= beside[d:].copy()
        inside = beside & (white | iris)   # ...inside the eye: reached from the pupil through its white and iris, not over a lid line
        eye = pupil.copy()
        while True:
            more = grown(eye, 1) & inside
            if (more & ~eye).sum() == 0:
                break
            eye |= more
        return white & eye, near
    eye = np.zeros(a.shape, bool)
    run = pupil
    for _ in range(EYE_RUN * big):
        nxt = np.zeros(a.shape, bool)
        nxt[:, :-1] = run[:, 1:]
        run = nxt & white & ~pupil
        eye |= run
    return eye, near


def gear_roles(pal):
    """v2.3.7165: a sheet of his arms over his armour: its skin entries his skin (role 1), the rest
    kept (its outline, the shoulder guard's edge where they meet); nothing moved"""
    role = colour_roles(pal)
    role[role != 1] = 0
    role[0] = 0
    return role, 0


def decide(sheet, a, pal):
    """each entry's role, and the few pixels moved where their entry's role is
    wrong for where they are: moved to the nearest colour of a role that is
    right there (the PNG keeps its shape; a pixel changes colour by a shade).
    Returns (roles, how many moved).
      - a GREY most of whose pixels are above the boots is kept (an eye's grey),
        and a boots grey's pixels up there go to the nearest kept colour;
      - an EYE's white (eye_whites) is the eye's (role 4; the owner: a dark
        skin "has eyes getting recolored"), and an IRIS's olive (a trousers
        colour in an eye) kept (a player's red trousers never redden his
        eyes): split_off gives those pixels their role without changing a
        pixel's colour (a colour also used elsewhere, the light on his crown,
        a fold of his trousers, copied into a free palette entry);
      - a GLINT: a skin or trousers colour most of whose pixels (GLINT) are on
        a boot (within BOOT_NEAR px of its greys) is the boot's (the owner:
        "spot on south and southwest boot when jogging identified for
        recoloring"), its pixels off the boots moved to the nearest colour of
        its own first role;
      - an ISLAND of skin, trousers or boots (ISLAND px or fewer, the sheet's
        cell 128; 4 x that on the 256 portrait) whose neighbours are mostly
        another of the three: a fleck read as the wrong one.  It goes to the
        nearest kept colour or its surroundings' (a speck in an eye stays an
        eye's colour)."""
    role = colour_roles(pal)
    role[0] = 0   # entry 0 is the see-through
    first = role.copy()
    up, head = high(sheet, a), high(sheet, a, HEAD_ROWS)
    used = np.bincount(a.ravel(), minlength=256)
    on = lambda m: np.bincount(a[m], minlength=256)
    for i in np.nonzero(role == 3)[0]:
        if used[i] and on(up)[i] * 2 > used[i]:
            role[i] = 0
    eye, near_eye = eye_whites(sheet, a, pal)
    split = 0
    for mask, was, to in ((eye, (0, 1), 4), (near_eye & (role[a] == 2), (2,), 0)):
        n, used = split_off(a, pal, role, mask & np.isin(role[a], was), to, used)
        split += n
    c = pal.astype(int)
    boots = grown(role[a] == 3, BOOT_NEAR) & (a != 0)
    on_boots = on(boots)
    glints = [i for i in np.nonzero((role == 1) | (role == 2))[0] if used[i] and on_boots[i] >= GLINT * used[i]]
    role[glints] = 3

    def near(i, roles):
        cand = [k for k in range(1, 256) if role[k] in roles and used[k]]
        return min(cand, key=lambda k: int(((c[k] - c[i]) ** 2).sum()))
    moved = 0

    def move(mask, roles_of):
        nonlocal moved
        for yy, xx in zip(*np.nonzero(mask)):
            a[yy, xx] = near(int(a[yy, xx]), roles_of(int(a[yy, xx])))
            moved += 1
    R = np.where(a == 0, -1, role[a].astype(int))
    move((R == 3) & up, lambda i: (0,))
    move(np.isin(a, glints) & ~boots, lambda i: (int(first[i]),))
    big = 4 if sheet.startswith('portrait/') else 1
    R = np.where(a == 0, -1, role[a].astype(int))
    R[R == 4] = 0   # an eye's white is drawn as drawn here: a fleck beside it (an iris's) never becomes one
    for x in (1, 2, 3):
        lab, n = GRID.components(R == x)
        if not n:
            continue
        sizes = np.bincount(lab.ravel(), minlength=n + 1)
        for k in np.nonzero((sizes > 0) & (sizes <= ISLAND * big))[0]:
            if k == 0:
                continue
            m = lab == k
            ring = grown(m, 1) & ~m
            around = R[ring]
            around = around[around > 0]
            if not len(around):
                continue
            y = int(np.bincount(around, minlength=4).argmax())
            if y == x or (around == y).sum() * 2 < len(around):
                continue
            move(m, lambda i, y=y: (0, y))
    return role, moved + split


def split_off(a, pal, role, mask, to, used):
    """the pixels `mask` (an eye's white, an iris) given role `to` WITHOUT
    changing a pixel's colour: a colour all of whose pixels are in the mask
    takes the role; one with pixels elsewhere too (his eye's white is also a
    light on his crown, his iris a fold of his trousers) is COPIED into a free
    palette entry with the role, the mask's pixels moved to the copy.  No
    free entry: the two nearest skin colours outside the mask are made one
    (a shade no eye sees), freeing one.  Returns (pixels moved, used)."""
    n = 0
    for i in np.unique(a[mask]):
        here = mask & (a == i)
        if here.sum() == used[i]:
            role[i] = to
            continue
        free = [k for k in range(1, 256) if not used[k]]
        if not free:
            c = pal.astype(int)
            skin = [k for k in range(1, 256) if role[k] == 1 and used[k] and not (mask & (a == k)).any()]
            k, m = min(((k, m) for k in skin for m in skin if k < m), key=lambda p: int(((c[p[0]] - c[p[1]]) ** 2).sum()))
            if used[k] > used[m]:
                k, m = m, k
            a[a == k] = m
            n += int(used[k])
            used[m] += used[k]
            used[k] = 0
            free = [k]
        j = free[0]
        pal[j] = pal[i]
        role[j] = to
        a[here] = j
        used[j] = int(here.sum())
        used[i] -= used[j]
        n += used[j]
    return n, used


def plte(path):
    """the PNG's own PLTE chunk's bytes"""
    b = open(path, 'rb').read()
    p = 8
    while p < len(b):
        n = int.from_bytes(b[p:p + 4], 'big')
        if b[p + 4:p + 8] == b'PLTE':
            return b[p + 8:p + 8 + n]
        p += 12 + n
    sys.exit(path + ': no PLTE')


def plte_hash(pal):
    """the palette's bytes as the PNG holds them (PLTE): FNV-1a 32, as newBroLook.js reads it"""
    h = 0x811c9dc5
    for b in pal:
        h = ((h ^ b) * 0x01000193) & 0xffffffff
    return h


def today_medians():
    t = np.array(Image.open(TODAY).convert('RGBA'))
    solid = t[..., 3] > 200
    r = colour_roles(t[..., :3])
    L = lum(t[..., :3])
    return {k: float(np.median(L[solid & (r == k)])) for k in (1, 2, 3)}


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--preview', help='also write each sheet beside its roles, big, to this PNG')
    ap.add_argument('--only', metavar='PREFIX',
                    help="v2.3.7165: only the sheets whose name starts so (gear/: the arms); every other row and the "
                         "refs as the written table has them, their sheets untouched (a re-run moves a few pixels again)")
    o = ap.parse_args(argv)
    kept_rows, kept_refs = {}, None
    if o.only:
        import re
        src = open(JS).read()
        kept_refs = {k: float(v) for k, v in re.findall(r'(skin|pants|boots|eye): ([0-9.]+)', src.split('ROLES')[0])}
        kept_rows = {k: (r, int(h, 16)) for k, h, r in re.findall(r"'([^']+)': \{ hash: 0x([0-9a-f]+), roles: '([0-9]+)' \}", src)}

    rows, his = {}, {1: [], 2: [], 3: [], 4: []}
    previews = []
    for sheet in SHEETS:
        path = os.path.join(ART, sheet + '.png')
        if o.only and not sheet.startswith(o.only):
            if sheet in kept_rows:
                rows[sheet] = kept_rows[sheet]
            continue
        if sheet.startswith('gear/') and not os.path.exists(path):
            continue   # (no arms cut)
        im = Image.open(path)
        if im.mode != 'P':
            sys.exit(f'{sheet}: not a palette picture ({im.mode})')
        a = np.array(im)
        pal = np.array(im.getpalette()[:3 * 256] + [0] * max(0, 768 - len(im.getpalette())), np.uint8).reshape(256, 3)
        role, moved = gear_roles(pal) if sheet.startswith('gear/') else decide(sheet, a, pal)
        if moved:
            out = Image.fromarray(a, 'P')
            out.putpalette(pal.reshape(-1).tolist())
            out.save(path, optimize=True, transparency=im.info.get('transparency'))
            im = Image.open(path)
            back = np.array(im.getpalette()[:768] + [0] * max(0, 768 - len(im.getpalette())), np.uint8).reshape(256, 3)
            if not (np.array_equal(np.array(im), a) and np.array_equal(back[1:], pal[1:])):
                sys.exit(f'{sheet}: the saved PNG\'s indices or palette are not the ones decided')
        if not sheet.startswith(('portrait/', 'gear/')):   # his refs from his own world sheets
            L = lum(pal)
            for k in (1, 2, 3, 4):
                for i in np.nonzero(role == k)[0]:
                    his[k].append((float(L[i]), int((a == i).sum())))
        counts = {NAMES[k]: int(sum((a == i).sum() for i in np.nonzero(role == k)[0])) for k in (1, 2, 3, 4)}
        P = plte(path)
        rows[sheet] = (''.join(str(int(r)) for r in role[:len(P) // 3]), plte_hash(P))
        print(f'{sheet:24s} {counts}  moved {moved}')
        if o.preview:
            col = np.array([[230, 230, 230], [240, 120, 140], [60, 200, 60], [60, 120, 255], [0, 230, 230]], np.uint8)
            rgb = col[role[a]]
            rgb[(a != 0) & (role[a] == 0)] = (0, 0, 0)
            rgb[a == 0] = (230, 230, 230)
            src = np.array(im.convert('RGBA'))
            bg = np.full(src.shape[:2] + (3,), 230, np.uint8)
            m = src[..., 3:] > 0
            bg = np.where(m, src[..., :3], bg)
            previews.append(np.concatenate([bg[:, :1024], rgb[:, :1024]], 0))

    today = today_medians()
    refs = {}
    for k in ((1, 2, 3) if not o.only else ()):
        v = np.array(his[k])
        order = np.argsort(v[:, 0])
        cum = np.cumsum(v[order, 1])
        med = float(v[order[np.searchsorted(cum, cum[-1] / 2)], 0])
        refs[k] = round(TODAY_REF[k] / today[k] * med, 1)
        print(f'{NAMES[k]}: his median {med:.1f}, today\'s {today[k]:.1f} (ref {TODAY_REF[k]}) -> ref {refs[k]}')
    if o.only:
        refs = {1: kept_refs['skin'], 2: kept_refs['pants'], 3: kept_refs['boots'], 4: kept_refs['eye']}
    else:
        # an eye's white: its brightest (EYE_TOP of its pixels under it) comes out as EYE_WHITE itself
        v = np.array(his[4])
        order = np.argsort(v[:, 0])
        cum = np.cumsum(v[order, 1])
        refs[4] = round(float(v[order[np.searchsorted(cum, cum[-1] * EYE_TOP)], 0]), 1)
        print(f'eye: {int(cum[-1])} px, ref {refs[4]}')

    lines = [
        '/* v2.3.7165: GENERATED by tools/art/figure-render/newbro-roles.py -- never edit by hand.',
        '   His sheets\' palette entries, each given its role (0 keep, 1 skin, 2 trousers, 3 boots, 4 an',
        '   eye\'s white: a white in any skin but his own), and',
        '   each role\'s ref (the brightness that comes out as the picked colour, as today\'s refs land on',
        '   today\'s art): newBroLook.js recolours a look as a palette, never a pixel.  `hash`: the palette',
        '   it was made for (FNV-1a 32 of the PNG\'s PLTE bytes); another is drawn as drawn. */',
        f'export const REFS = Object.freeze({{ skin: {refs[1]}, pants: {refs[2]}, boots: {refs[3]}, eye: {refs[4]} }});',
        'export const ROLES = Object.freeze({',
    ]
    for sheet, (r, h) in rows.items():
        lines.append(f"  '{sheet}': {{ hash: 0x{h:08x}, roles: '{r}' }},")
    lines.append('});')
    with open(JS, 'w') as f:
        f.write('\n'.join(lines) + '\n')
    print('wrote', os.path.relpath(JS, REPO))
    if o.preview and previews:
        W = max(p.shape[1] for p in previews)
        big = np.concatenate([np.pad(p, ((0, 4), (0, W - p.shape[1]), (0, 0)), constant_values=255) for p in previews], 0)
        Image.fromarray(big).save(o.preview)
        print('preview', o.preview)


if __name__ == '__main__':
    main(sys.argv[1:])

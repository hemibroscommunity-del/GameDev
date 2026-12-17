#!/usr/bin/env python3
"""v2.3.7165: his ARMOUR and SHIRT, cut from Gemini's edits of his own standing
picture (card ART; ?newbro=1).

The owner, of today's armour on him: "This is an opportunity to much improve
the armor (and shirt) I don't want it looking like a badly drawn cartoon".
The mannequin page's step 10 has Gemini EDIT his standing picture
(public/tools/mannequin/his-standing.png) three times, in one chat:

  A  leg armour (greaves, knees, thighs) on his picture;
  B  chest armour (breastplate, shoulders, arms, a mail skirt) on A's picture,
     so B less A is the chest alone and the legs stay whole under its skirt;
  C  a plain light grey tee on his picture (the game tints it).

and this cuts each LAYER out as a difference, as ./newbro-beard.py cuts his
beard (its line-up, its cut and its laying in, reused):

  - each edit lined up with his picture figure by figure (newbro-beard.py
    fitted(): one scale from the figures' crowns and boots, each figure's
    sideways place from its legs), then a few pixels each way over his HEAD
    (the one part no edit touches) and its colours matched there;
  - a layer is where the edit differs from what it was made on (a colour
    distance over DIFF, each blurred a pixel): legs = A less his picture,
    chest = B less A, shirt = C less his picture; its small holes closed
    (HOLE), the edit's white ground never in it (a pixel of the ground can
    only show where his body was: a layer drawn OVER him cannot take him
    away), only the patches touching his body (newbro-beard.py kept(), past
    specks of SPECK picture px), the ground blended into its edge past his
    outline dropped (newbro-beard.py washed());
  - and where the layer is only HIM again (a skin or trousers colour over his
    own skin or trousers: the plain thigh above a greave, the arm between two
    plates) it is left out, so his own body shows there, in a player's own
    colours (his roles, ./newbro-roles.py), and never a copy of it in his;
  - laid into his standing's own cells by ./newbro-stand.py's placements:
    the world's 128 frame (public/sprites/newbro/gear/<layer>/<dir>.png) and
    the menus' 256 (.../<layer>/hi/<dir>.png), hard-edged, 255 colours and
    one see-through, each pixel exactly over the pixel of him it covers;
  - drawn by the game as today's pieces are (entityRenderer _placeGear, through
    ./newBroGearSheets.js; the menus' figure, characterPortrait.js): over his
    standing in the slots' order, the metal and the shirt's colour a MULTIPLY
    over the whole piece (traits/materialTints.js; the sprite's tint): the
    plates are a grey, so steel is the art as drawn and copper its multiply,
    and the tee is made a grey tint base as today's tee sheet is (its cloth a
    grey, its light WHITE_AT share white).  So a layer must hold no skin or
    trousers of his (they would be coppered): the cut leaves them to his own
    body, and a sheet that still has some is warned of;
  - written to src/rendering/newBroGear.js (never edit by hand): the facings
    each layer was found in.

The SECOND TRY (v2.3.7165; the owner, of the first: "I think the armor is too
small on the screen. It needs to be larger. I also done like the hole in the
back so you can see the pants of the character"): Gemini REDREW him rather
than edited his picture (his body re-proportioned, his arms elsewhere), gave
A2's five figures back in two pictures (the three facing you, the two from
behind) with its down-left figure facing down-RIGHT, and the chest as a
torso-only picture made on his own (not on A2).  So:

  - prepared(): the pictures joined, their stray bottom lines whitened, the
    turned figure flipped back (--flip legs:southwest);
  - --chest-on him: the chest is the torso picture less HIS picture;
  - --redrawn legs/chest: a difference finds Gemini's own body wherever it is
    not over his, so those layers keep only the armour's own colours
    (redrawn_only: no skin, trousers, head or boots of Gemini's; Gemini's
    pale haze by the legs is ground), the steel made one grey all round
    (steel_evened: its views from behind are bluer), and the legs a dark
    padding wherever his trousers would show.
  - the cleaner cut (the owner, of the first laying-in: "The cuts aren't very
    clean"): a piece is the SHAPE of its plates (joined over their seams, its
    spikes and slivers opened away, PIECE_CLOSE/PIECE_OPEN), never the
    pixels that happened to differ, so no white armpit sliver or red scrap of
    Gemini's arm is left at its edge; a light patch touching the ground is
    ground (SOFT_WHITE); inside, what is not armour is the padding's grey
    (dressed()); and round it a fresh outline of one colour, one pixel wide
    at each sheet's own size (outlined()), as his own outline is.
  - his feet (the owner, of the cleaner cut: "the feet stick out and aren't
    aligned"): Gemini's greaves flared over ITS boots, not his, so a greave
    now ends on his boot (on_his_feet(), legs_room()): no wider there than
    his boot's shaft and FOOT_SIDE, down over it FOOT_OVER of its height,
    its bottom smoothed; his own boots show whole below, and the padding
    keeps off them.

The THIRD TRY (v2.3.7165; the owner: "Use these instead. The armor cuts
looked really bad. These should be better"): three pictures, each a faithful
EDIT of his standing again (his picture's proportions, 2566x1600): the leg
armour alone (his chest bare, the greaves down over his boots), the chest
alone over his own trousers and boots, and the whole set (a reference).  So
the plain difference cut, no --redrawn: the chest against him (--chest-on
him), nothing of it below CHEST_ROWS (Gemini repainted his trousers darker
from behind) and no skin, trousers colour or green in any armour (an arm's
edge; the waistband's shade under the chest plate, which is drawn over the
hip plates); and an armour keeps Gemini's OWN colours (lined_up shifts an
edit's colours to match his skin, which turned the steel blue), its cut
judged in the matched ones.

The FOURTH TRY, in the game (v2.3.7165; the owner: "Actually I'd prefer if you
use this bulked up version. I don't like the dainty armor look", then, with
the armour alone: "Let me see if this works better. I had it extract just the
armor"): Gemini REDREW him bulkier on a wider picture (2576x1104), then gave
the armour alone, on white, standing exactly where it stands in those.  So:

  - --alone LAYER:PATH: a piece's shape and colours are its armour-only
    picture's (alone_cut: everything but its white ground; its own clean
    outline, no body to tell apart), laid on his figures as its bulked
    picture is (fitted_as: that picture's crowns and boots and legs), and
    where that picture shows Gemini's skin (his neck in the collar, his
    arm before the breastplate side on) it is taken out;
  - their_rooms(): a layer is looked for out to halfway to ITS picture's
    neighbouring figures (Gemini spaced its bulkier ones wider; at his
    midpoints their shoulders were cut off flat), his picture white past
    his own; and PAD_X white margins round his picture, as the end figures'
    plates reach past its edges;
  - the armoured feet cover his boots (a redrawn legs layer would end at
    them: --shod keeps them for one);
  - --arms (the owner, of it on him: "Arms look too skinny"): Gemini's
    bulked arms off the chest picture, their own layer (gear/arms/), each
    bent so its fist lands on HIS (the sword's grip is cut round his fist:
    NEWBRO_FISTS), drawn over the chest piece save their top (ARM_TUCK,
    under the shoulder guard), recoloured in the player's skin as his body
    (newbro-roles.py --only gear/).

  python3 tools/art/figure-render/newbro-gear.py --legs A.jpg --chest B.jpg --shirt C.jpg [--preview OUT.png] [--page]

  the fourth try, in the game (docs/design/owner-2026-12-08-mannequin/):
  python3 tools/art/figure-render/newbro-gear.py --legs gear-legs4-gemini.jpg --chest gear-chest4-gemini.jpg
      --chest-on him --alone legs:gear-legs5-gemini.jpg --alone chest:gear-chest5-gemini.jpg
      --arms --shirt gear-shirt-gemini.jpg
  then: python3 tools/art/figure-render/newbro-roles.py --only gear/   (the arms' skin rows)
  (side on, each alone piece squeezed front to back: side_squeezed, SIDE_SQUEEZE; the owner:
  "Actually east idle armor looks a bit fat. Like a rounded body")

  his run, a facing at a time (step 11; docs/design/owner-2026-12-08-mannequin/):
  python3 tools/art/figure-render/newbro-gear.py --run south --legs run-south-arm-a-gemini.jpg
      --chest run-south-arm-a-gemini.jpg --chest-on him --alone legs:run-south-arm-legs-gemini.jpg
      --alone chest:run-south-arm-chest-gemini.jpg --arms --shirt run-south-arm-shirt-gemini.jpg
  then newbro-roles.py --only gear/ as above (a frame nudged: RUN_NUDGE)

  the third try (docs/design/owner-2026-12-08-mannequin/):
  python3 tools/art/figure-render/newbro-gear.py --legs gear-legs3-gemini.jpg --chest gear-chest3-gemini.jpg
      --chest-on him --shirt gear-shirt-gemini.jpg

  the second try (docs/design/owner-2026-12-08-mannequin/):
  python3 tools/art/figure-render/newbro-gear.py --legs gear-legs2-gemini-front.jpg gear-legs2-gemini-back.jpg
      --flip legs:southwest --chest gear-torso2-gemini.jpg --chest-on him --redrawn legs --redrawn chest
      --shirt gear-shirt-gemini.jpg
"""
import argparse
import importlib.util
import json
import os
import re
import shutil
import sys
import zlib

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))


def _load(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


BEARD = _load('newbro_beard', 'newbro-beard.py')   # fitted(), lined_up(), blur(), kept(), washed(), stand_tables()
ROLES = _load('newbro_roles', 'newbro-roles.py')   # hsv(), colour_roles(), plte(), plte_hash()
STRIP, STAND, GRID = BEARD.STRIP, BEARD.STAND, BEARD.GRID
CELL, UP = STRIP.CELL, STRIP.UP
OUT = os.path.join(REPO, 'public', 'sprites', 'newbro', 'gear')
JS = os.path.join(REPO, 'src', 'rendering', 'newBroGear.js')
PAGE = os.path.join(REPO, 'public', 'tools', 'mannequin')   # --page: A and B for step 10's second try
# v2.3.7165 (--run; the owner, offered the run or the roll next: "Run"): his run strip as the owner's
# Gemini drew it (the picture newbro-strip.py laid his run in from; step 11 attaches it on white)
RUN_STRIP = os.path.join(REPO, 'docs', 'design', 'owner-2026-12-08-mannequin', 'run-{}-gemini.png')
LAYERS = ('shirt', 'legs', 'chest')   # the order the game draws them in, over him
DIFF = 45          # colour distance (RGB, each blurred a pixel) over which a pixel changed
CHROMA = 2         # a colour's colour (Cb, Cr) counts this many times its lightness in a distance
TEXTURE = 90       # a pixel's own distance (blurred after, so a line found a pixel off stays thin) over which it changed
HEAD_ROWS = 0.2    # the top share of a figure lined up on (his head: no edit touches it)
HOLE = 60          # a hole in a layer under this many picture px is closed (a highlight on a plate the same as his skin's)
SPECK = 40         # a patch of a layer under this many picture px is the edit's noise
WHITE = 236        # the edit's ground: lighter than this in every channel, reaching the figure's box edge
METAL_SAT = 0.2    # a plate, the mail and their outline: a grey, this unsaturated at most (the multiply darkens all of it, as today's tint)
CLOTH_V = 0.25     # the tee: a grey this light at least (its folds' shade; darker is its outline)
SKIN_V = 0.5       # his skin: a warm hue this light at least (the leather straps are a darker warm brown, kept)...
SKIN_S = 0.5       # ...and this saturated (a plate's warm glint is greyer; his skin is 0.66 and over)
PANTS_S = 0.3      # his trousers: an olive this saturated at least
CLOSE = 5          # a piece's notches and gaps narrower than this (picture px) are closed
EDGE_IN = 4        # the ground and a layer's light edge are looked for this far inside his outline too
PEEL, PEEL_LIGHT = 2, 160   # past his outline (or EDGE_IN inside it), a layer's edge pixel lighter than this (its darkest channel) is dropped, this many deep
THIN = 3           # a layer's lines thinner than this (picture px) are his outline found a pixel off, not a piece: opened away
WHITE_AT = 95      # the tee's cloth this share up its lightness made white (the tint base)
LEG_BAND = (0.65, 0.9)   # the rows, a share of the picture's figures' height, the figures are found by
LEG_GAP = 40       # columns closer than this in that band are one figure's (his two legs)
NECK_ROWS = (0.15, 0.4)   # his_rows(): his neck, the narrowest row of him in this share of his height
PANTS_V = 0.35     # redrawn_only(): Gemini's trousers this light at least (darker olive: the padding between plates, kept)
BOOT_V = 0.3       # ...its boots, in his boots' rows: a grey this dark at most (a plate there is lighter)...
BOOT_NEAR = 2      # ...kept within this many picture px of a plate's lighter pixels (the plate's outline)
GREEN_HUE, GREEN_SAT = (50, 165), 0.25   # an armour piece no colour this green and this saturated (trousers' shade)
CHEST_ROWS = 0.62  # ...a chest piece nothing below this share of his height (the torso-only picture's trousers)
OUTLINE_V = 0.25   # ...a plate a grey this light at least (darker: an outline, a seam)
STEEL_HUE, STEEL_SAT = (150, 260), 0.45   # steel(): a blue-grey, this hue and at most this saturated, is Gemini's steel too
EVEN_SAT = 0.15    # steel_evened(): a redrawn layer's steel this saturated at most (its views facing you: 0.14 the median)
PIECE_CLOSE, PIECE_OPEN = 9, 15  # redrawn_only(): a piece's plates joined over seams narrower than this, its spikes narrower than this dropped (picture px)
PIECE_RING = 3     # ...and its outline this wide (picture px: the menus' 1 px), one colour:
OUTLINE_RGB = (34, 32, 36)   # ...a near black, a touch warm as Gemini's (the metal's multiply darkens it alike)
FOOT_SIDE = 7      # on_his_feet(): a greave in his boots' rows this far past his boot at most (picture px: 2 of the menus', 1 of the world's)
FOOT_RISE = 20     # ...his boot's top looked for no higher than this above his_rows()'s (its top slants, side on)
FOOT_OVER = 0.3    # ...and down over his boot this share of the boot's height, from its top (his boot shows whole below)
FOOT_SMOOTH = 7    # ...its bottom edge's notches and spurs narrower than this closed and opened away (picture px)
PAD_K = 0.5        # a redrawn legs layer's padding where his trousers would show: their lightness times this, a grey
SOFT_WHITE = 175   # ground_of(anywhere): a redrawn picture's ground this light at least (its pale haze by the legs)
PAD_X = 200        # v2.3.7165 (the fourth try): white margins this wide each side of his picture (picture px): the bulky end figures' plates reach past it
ALONE_WHITE = 215  # alone_cut(): an armour-only picture's ground, this light at least in every channel, joined to the box's edge
# v2.3.7165 (the owner, of the bulked-up armour on him: "Arms look too skinny"): arms_of(), --arms
ARM_TOP = 0.2      # an arm: a patch of Gemini's skin starting below this share of the figure (its head and neck above)...
ARM_MIN = 0.18     # ...and this share of the figure tall at least (the neck in the collar is shorter)...
ARM_JOIN = 9       # ...its fist joined on across the finger lines (a gap this many px closed)
ARM_INK = 0.3      # a pixel this dark beside an arm is its outline (a value)
FIST_ROWS = 0.2    # an arm's bottom share its fist is found in (its middle bent onto his)
WAIST_PX = 20      # his waist: the first row with this many px of his trousers (his hands hang below it)...
HAND_PX = 20       # ...a hand: this many px of his skin below it at least
ARM_TUCK = 0.12    # an arm's top share drawn under the chest piece where they meet (the shoulder guard over it)
RUN_ARM_MIN = 0.08 # arms_run(): an arm on his run this share of the frame tall at least (bent, shorter than hanging)
# v2.3.7165 (the owner, of his run facing you: "Frame 8 of armor run might need nudged down a few
# pixels it armor covers his chin"): a frame's plate and the arms cut with it moved down this many
# game px (Gemini drew that frame's collar higher than the rest; 3 sits it as frame 4's)
RUN_NUDGE = {'south-7': 3}
# ...and in every facing that shows his face, a frame's plate and arms moved down as far as their collar
# rises over his chin (chin_nudge: Gemini drew it up over his chin in most frames running down-left)
CHIN_FACES, CHIN_MAX = ('south', 'southwest', 'east'), 6
# ...and a run frame's plate and arms without their loose specks, under this many px apart from the
# piece (the collar's top, cut round Gemini's neck: once lowered they read as stubble under his chin)
RUN_SPECK = 12
# v2.3.7165 (the owner, of the armour standing side on: "Actually east idle armor looks a bit fat. Like a
# rounded body"): side_squeezed(), an armour drawn alone made thinner front to back in a facing side on
SIDE_SQUEEZE = {'east': 0.78}   # its width this share, around his middle (Gemini's bulked figure is deeper than him)...
SIDE_COVER = 5     # ...but never so thin that what of him it covered shows: this many picture px past him each side
SIDE_SMOOTH = 0.03 # ...each row's share smoothed over this share of the figure's height (no kinks in its outline)
BAR_GAP, BAR_ROWS = 8, 6   # prepared(): ink rows past a white gap this tall, and this thin, along a picture's bottom are stray
NAMES = {0: 'keep', 1: 'skin', 2: 'pants', 5: 'metal', 6: 'cloth'}


def figures_by_legs(a, want=5):
    """newbro-beard.py figures_in, for an edit whose figures touch (B's shoulder
    plates and gauntlets reach the next figure's): the figures found by their
    legs (a band of rows low on them, LEG_BAND, where they never touch; a run
    of columns under LEG_GAP apart is one figure's two legs), each figure the
    columns halfway to its neighbours, its crown and boots the ink there, its
    legs' left and right as figures_in measures them"""
    ink = a.min(axis=2) < BEARD.EDGE
    rows = np.nonzero(ink.sum(axis=1) > 2)[0]
    t, b = int(rows.min()), int(rows.max())
    band = ink[int(t + LEG_BAND[0] * (b - t)):int(t + LEG_BAND[1] * (b - t))]
    cols = np.nonzero(band.sum(axis=0) > 2)[0]
    runs, s, q = [], cols[0], cols[0]
    for v in cols[1:]:
        if v > q + LEG_GAP:
            runs.append((s, q))
            s = v
        q = v
    runs.append((s, q))
    runs = [r for r in runs if r[1] - r[0] > 30]
    if len(runs) != want:
        return runs
    mids = [0] + [(runs[i][1] + runs[i + 1][0]) // 2 for i in range(len(runs) - 1)] + [a.shape[1]]
    out = []
    for i in range(len(runs)):
        x0, x1 = mids[i], mids[i + 1]
        rr = np.nonzero(ink[:, x0:x1].sum(axis=1) > 1)[0]
        top, bot = int(rr.min()), int(rr.max())
        ly = int(top + 0.6 * (bot - top))
        lc = np.nonzero(ink[ly:bot + 1, x0:x1].any(axis=0))[0]
        out.append((top, bot + 1, int(x0 + lc.min()), int(x0 + lc.max()) + 1))
    return out


def fitted_as(pic, alone, mine, size):
    """v2.3.7165 (the fourth try): an armour-only picture laid on his figures as its layer's
    picture is (BEARD.fitted: one scale and rise from that picture's crowns and boots, each
    figure's own shift from its legs); it has no heads or bodies to fit by itself.  A list,
    a figure each, of RGB at his picture's size"""
    a = np.asarray(pic, dtype=np.float32)
    theirs = BEARD.figures_in(a)
    m, t = np.array(mine, float), np.array(theirs, float)
    X, Y = m[:, :2].ravel(), t[:, :2].ravel()
    k, c = np.linalg.lstsq(np.vstack([X, np.ones_like(X)]).T, Y, rcond=None)[0]
    if alone.size != pic.size:
        sys.exit(f'an --alone picture is {alone.size}, its layer\'s {pic.size}: it must stand where the armour stands in it')
    out = []
    for f, g in zip(m, t):
        cx = float(((g[2] - k * f[2]) + (g[3] - k * f[3])) / 2)
        warp = alone.transform(size, Image.AFFINE, (k, 0, cx, 0, k, c), resample=Image.BICUBIC, fillcolor=(255, 255, 255))
        out.append(np.asarray(warp, dtype=np.float32))
    return out


def side_squeezed(pics, cover, share):
    """v2.3.7165 (the owner: "Actually east idle armor looks a bit fat. Like a rounded body"):
    an armour drawn alone, side on, made thinner front to back.  Gemini bulked his whole figure
    up for the armour, deeper side on than he is, and a piece fitted to that figure stands out
    a body's depth past his front and back (east: 56 menus' px of breastplate over his 34).
    Each row's two sides, front and back of his middle (the median middle of the rows of him
    it covers), are squeezed to `share` of their width, each less where that would bare what
    of him it covered (`cover`, out to SIDE_COVER past it: his boots under the sabatons), the
    shares smoothed down the figure.  The same squeeze for every picture in `pics` (the alone piece, and the edit
    its holes are judged in), the ground white"""
    h, w = cover.shape
    rows = np.nonzero(cover.any(axis=1))[0]
    if not len(rows):
        return pics
    ends = [(np.nonzero(cover[y])[0][[0, -1]]) for y in rows]
    mid = float(np.median([(a + b) / 2 for a, b in ends]))
    piece = alone_cut(pics[0])
    # each side its own share (the front's breastplate and greaves stand out further than the back)
    want = np.full((2, h), float(share))
    for y, (b0, b1) in zip(rows, ends):
        cols = np.nonzero(piece[y])[0]
        if not len(cols):
            continue
        a0, a1 = cols[0], cols[-1]
        if a0 < mid:
            want[0, y] = max(want[0, y], (mid - b0 + SIDE_COVER) / (mid - a0))
        if a1 > mid:
            want[1, y] = max(want[1, y], (b1 + SIDE_COVER - mid) / (a1 - mid))
    want = want.clip(share, 1)
    r = max(1, int(SIDE_SMOOTH * (rows[-1] - rows[0])))
    bell = np.exp(-0.5 * (np.arange(-2 * r, 2 * r + 1) / r) ** 2)
    for i in (0, 1):
        # the most any row near needs (so the smoothing never bares him), then a smooth bell over it
        near = np.lib.stride_tricks.sliding_window_view(np.pad(want[i], r, mode='edge'), 2 * r + 1).max(axis=1)
        want[i] = np.convolve(np.pad(near, 2 * r, mode='edge'), bell / bell.sum(), mode='valid')
    cx = np.arange(w)[None, :] - mid
    xs = mid + cx / np.where(cx < 0, want[0][:, None], want[1][:, None])
    x0 = np.floor(xs).astype(int)
    f = (xs - x0)[..., None]
    inside = ((xs >= 0) & (xs <= w - 1))[..., None]
    x0, x1 = x0.clip(0, w - 1), (x0 + 1).clip(0, w - 1)
    yy = np.arange(h)[:, None]
    return tuple(np.where(inside, p[yy, x0] * (1 - f) + p[yy, x1] * f, 255.0) for p in pics)


def alone_cut(e):
    """v2.3.7165 (the fourth try; the owner: "Let me see if this works better. I had it extract
    just the armor"): a piece from its armour-only picture, everything but its white ground
    (lighter than ALONE_WHITE, joined to the box's edge): its own outline, no body's colours
    or outline to tell apart.  What his skin covers in the layer's own picture (his neck in
    the collar, his waist in the greaves' top) is taken out after (main)"""
    light = e.min(axis=2) > ALONE_WHITE
    lab, n = GRID.components(light)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    return opened(~np.isin(lab, list(edge)))


def arms_of(e, his_rgb):
    """v2.3.7165 (the owner, of the bulked-up armour: "Arms look too skinny"): Gemini's bulked arms
    off its chest picture (lined up on him, his colours: e), each bent so its fist lands on his
    (the game cuts the sword's grip round HIS fist: newBro.js NEWBRO_FISTS), its top kept where
    Gemini put it (under the shoulder guard).  Returns the arms' mask and colours, and the rows
    each arm's top share covers (ARM_TUCK: drawn under the chest piece where they meet)."""
    n, w = e.shape[:2]
    skin = body_roles(e) == 1
    joined = np.asarray(Image.fromarray(skin.astype(np.uint8) * 255).filter(BEARD.ImageFilter.MaxFilter(ARM_JOIN))
                        .filter(BEARD.ImageFilter.MinFilter(ARM_JOIN))) > 0
    lab, cnt = GRID.components(joined)
    _, _, v = (x.reshape(n, w) for x in ROLES.hsv(e.reshape(-1, 3).clip(0, 255).astype(np.uint8)))
    hs = body_roles(his_rgb)
    rows = np.nonzero((hs == 2).sum(axis=1) >= WAIST_PX)[0]
    waist = int(rows.min()) if len(rows) else n // 2
    hlab, hn = GRID.components((hs == 1) & (np.arange(n)[:, None] > waist))
    hands = [h for h in (np.nonzero(hlab == j) for j in range(1, hn + 1)) if len(h[0]) >= HAND_PX]
    mask, out, tuck, info = np.zeros((n, w), bool), np.zeros_like(e), np.zeros((n, w), bool), []
    Y, X = np.mgrid[0:n, 0:w]
    for i in range(1, cnt + 1):
        ys, xs = np.nonzero(lab == i)
        t, gb = int(ys.min()), int(ys.max())
        if t < ARM_TOP * n or gb - t < ARM_MIN * n or not hands:
            continue
        arm = BEARD.filled(lab == i)
        arm |= (np.asarray(Image.fromarray(arm.astype(np.uint8) * 255).filter(BEARD.ImageFilter.MaxFilter(5))) > 0) & (v < ARM_INK)
        fh = FIST_ROWS * (gb - t)
        gx = float(xs[ys >= gb - fh].mean())
        hy, hx = min(hands, key=lambda h: abs(h[1].mean() - gx))   # his hand on its side
        hb = int(hy.max())
        dx, k = float(hx[hy >= hb - fh].mean()) - gx, (gb - t) / max(1, hb - t)
        # each of its rows from Gemini's: its top where it was, its fist's bottom on his, its
        # middle across by the fists' difference as it goes down
        sy = t + (Y - t) * k
        sx = X - dx * np.clip((sy - t) / max(1, gb - t), 0, 1)
        yi, xi = np.rint(sy).astype(int).clip(0, n - 1), np.rint(sx).astype(int).clip(0, w - 1)
        got = (Y >= t) & (sy < n) & (sx >= 0) & (sx < w) & arm[yi, xi]
        mask |= got
        out[got] = e[yi[got], xi[got]]
        tuck[t:int(t + ARM_TUCK * (hb - t)) + 1] = True
        info.append(f'top {t}, fist {gb} -> {hb}, across {dx:+.1f}')
    return mask, out, tuck, info


def chin_nudge(body, chest):
    """v2.3.7165: how far a run frame's chest piece must move down for its collar to sit under his chin:
    its top, in his head's middle half of columns, at most a row over his chin line (the dark outline
    closing his face, 12 to 31 rows under the top of his head); 0 if it already does"""
    a = body[..., 3] > 0
    if not a.any() or not (chest[..., 3] > 0).any():
        return 0
    top = int(np.nonzero(a.any(1))[0].min())
    xs = np.nonzero(a[top + 8])[0]
    x0, x1 = int(xs.min()), int(xs.max())
    mid = slice(x0 + (x1 - x0) // 4, x1 - (x1 - x0) // 4 + 1)
    dark = (ROLES.lum(body[..., :3].astype(np.float32)) < 70) & a
    chin = next((y for y in range(top + 12, top + 32) if dark[y, mid].mean() > 0.5), None)
    ct = np.nonzero((chest[:, mid, 3] > 0).any(1))[0]
    if chin is None or not len(ct):
        return 0
    return min(CHIN_MAX, max(0, chin - 1 - int(ct.min())))


def arms_run(e):
    """v2.3.7165 (--run): Gemini's bulked arms off its armoured run frame, as drawn.  The standing's
    arms are bent onto his fists (arms_of: Gemini re-proportioned that figure); step 11's edit
    keeps each frame's pose where his is (his run's fists, newBroRun.js HANDS, hold a weapon), so
    its arms are taken where they are: every patch of its skin below the head share ARM_TOP, its
    outline with it, and the rows of its top share ARM_TUCK under the shoulder guard.  As arms_of
    returns: the mask, the colours, the tucked rows, the notes"""
    n, w = e.shape[:2]
    skin = body_roles(e) == 1
    joined = np.asarray(Image.fromarray(skin.astype(np.uint8) * 255).filter(BEARD.ImageFilter.MaxFilter(ARM_JOIN))
                        .filter(BEARD.ImageFilter.MinFilter(ARM_JOIN))) > 0
    lab, cnt = GRID.components(joined)
    _, _, v = (x.reshape(n, w) for x in ROLES.hsv(e.reshape(-1, 3).clip(0, 255).astype(np.uint8)))
    mask, out, tuck, info = np.zeros((n, w), bool), np.zeros_like(e), np.zeros((n, w), bool), []
    for i in range(1, cnt + 1):
        ys, xs = np.nonzero(lab == i)
        t, gb = int(ys.min()), int(ys.max())
        if t < ARM_TOP * n or gb - t < RUN_ARM_MIN * n:
            continue
        arm = BEARD.filled(lab == i)
        arm |= (np.asarray(Image.fromarray(arm.astype(np.uint8) * 255).filter(BEARD.ImageFilter.MaxFilter(5))) > 0) & (v < ARM_INK)
        mask |= arm
        out[arm] = e[arm]
        tuck[t:int(t + ARM_TUCK * (gb - t)) + 1] = True
        info.append(f'rows {t} to {gb}, {int(arm.sum())} px')
    return mask, out, tuck, info


def their_rooms(pic, mine):
    """v2.3.7165 (the fourth try): for each figure of a picture, the columns of HIS picture
    (as BEARD.fitted lays that figure on his: one scale, each figure's own shift) halfway
    to the picture's neighbouring figures, each figure's whole width (its arms and
    plates, not only its legs); the picture's edges at the ends"""
    a = np.asarray(pic, dtype=np.float32)
    theirs = BEARD.figures_in(a)
    m, t = np.array(mine, float), np.array(theirs, float)
    X, Y = m[:, :2].ravel(), t[:, :2].ravel()
    k, c = np.linalg.lstsq(np.vstack([X, np.ones_like(X)]).T, Y, rcond=None)[0]
    ink = (a.min(axis=2) < BEARD.EDGE).sum(axis=0) > 2
    spans = []
    for g in t:
        x0, x1 = int(g[2]), int(g[3]) - 1
        while x0 > 0 and ink[x0 - 1]:
            x0 -= 1
        while x1 < len(ink) - 1 and ink[x1 + 1]:
            x1 += 1
        spans.append((x0, x1))
    mids = [0.0] + [(spans[i][1] + spans[i + 1][0]) / 2 for i in range(len(spans) - 1)] + [float(a.shape[1])]
    out = []
    for i, (f, g) in enumerate(zip(m, t)):
        cx = ((g[2] - k * f[2]) + (g[3] - k * f[3])) / 2
        out.append(((mids[i] - cx) / k, (mids[i + 1] - cx) / k))
    return out


def prepared(paths, flips=()):
    """v2.3.7165 (step 10's second try): Gemini's pictures made one edit: joined left
    to right (it split A2's five figures over two pictures, the three facing you and
    the two from behind), each one's stray dark lines along its bottom edge whitened
    (a thin run of ink rows under its figures past a white gap, BAR_GAP rows: they
    made each figure's boots reach the edge and the fit's scale 3% out), and each
    figure named in `flips` (STAND.ORDER's names) mirrored where it stands: Gemini
    drew A2's down-left figure facing down-RIGHT, and laid over his down-left figure
    it doubled his face (the owner: "It looks like you're confusing Southwest with
    southeast on some of your placeholders").  A PIL picture."""
    ims = []
    for p in paths:
        a = np.array(Image.open(p).convert('RGB'))
        rows = np.nonzero(((a.min(axis=2) < BEARD.EDGE).sum(axis=1) > 2))[0]
        gaps = np.nonzero(np.diff(rows) > BAR_GAP)[0]
        if len(gaps) and rows[-1] - rows[gaps[-1] + 1] < BAR_ROWS:
            a[rows[gaps[-1] + 1]:] = 255
        ims.append(a)
    h = max(a.shape[0] for a in ims)
    a = np.concatenate([np.pad(x, ((0, h - x.shape[0]), (0, 0), (0, 0)), constant_values=255) for x in ims], axis=1)
    if flips:
        figs = figures_by_legs(a.astype(np.float32))
        if len(figs) != len(STAND.ORDER):
            sys.exit(f'{paths}: {len(figs)} figures found to flip in; his standing is {len(STAND.ORDER)}')
        cuts = [0] + [(figs[i][3] + figs[i + 1][2]) // 2 for i in range(len(figs) - 1)] + [a.shape[1]]
        for d in flips:
            i = STAND.ORDER.index(d)
            a[:, cuts[i]:cuts[i + 1]] = a[:, cuts[i]:cuts[i + 1]][:, ::-1]
    return Image.fromarray(a)


def ground_of(e, his, anywhere=False):
    """the edit's white ground in a figure's box: near-white pixels joined to the box's
    edge, past his outline or within EDGE_IN of it (where his trousers are wider
    than the greave over them); never deeper in him (the mail's light links would
    join it through the gap by his arm).  v2.3.7165: `anywhere`, deeper too and
    lighter than SOFT_WHITE: a redrawn figure's ground is wherever Gemini's figure
    is narrower than his, with the pale haze it paints by a figure's legs"""
    inner = np.asarray(Image.fromarray(his.astype(np.uint8) * 255).filter(BEARD.ImageFilter.MinFilter(2 * EDGE_IN + 1))) > 0
    light = (e.min(axis=2) > SOFT_WHITE) if anywhere else (e.min(axis=2) > WHITE) & ~inner
    lab, n = GRID.components(light)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    return np.isin(lab, list(edge)) if edge else np.zeros_like(light)


def holes_closed(mask):
    """the mask with its small holes (under HOLE px) closed"""
    lab, n = GRID.components(~mask)
    if not n:
        return mask
    sizes = np.bincount(lab.ravel(), minlength=n + 1)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    small = [i for i in range(1, n + 1) if i not in edge and sizes[i] < HOLE]
    return mask | np.isin(lab, small)


def closed(mask):
    """the mask with its notches and gaps under CLOSE px closed (grown, then shrunk back)"""
    im = Image.fromarray(mask.astype(np.uint8) * 255)
    return np.asarray(im.filter(BEARD.ImageFilter.MaxFilter(CLOSE)).filter(BEARD.ImageFilter.MinFilter(CLOSE))) > 0


def peeled(mask, e, his):
    """the layer's edge past his outline less its light pixels, PEEL deep: a piece's
    edge is its dark outline, a light one there is the edit's ground blended in"""
    inner = np.asarray(Image.fromarray(his.astype(np.uint8) * 255).filter(BEARD.ImageFilter.MinFilter(2 * EDGE_IN + 1))) > 0
    light = (e.min(axis=2) > PEEL_LIGHT) & ~inner
    for _ in range(PEEL):
        inner = np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).filter(BEARD.ImageFilter.MinFilter(3))) > 0
        mask = mask & ~(light & ~inner)
    return mask


def opened(mask):
    """the mask less its lines under THIN px thick (eroded, then grown back where it was)"""
    im = Image.fromarray(mask.astype(np.uint8) * 255)
    return np.asarray(im.filter(BEARD.ImageFilter.MinFilter(THIN)).filter(BEARD.ImageFilter.MaxFilter(THIN))) > 0


def unspecked(mask, his):
    """the mask's patches touching his body, less those under SPECK px"""
    lab, n = GRID.components(mask)
    if not n:
        return mask
    sizes = np.bincount(lab.ravel(), minlength=n + 1)
    near = np.asarray(Image.fromarray(his.astype(np.uint8) * 255).filter(BEARD.ImageFilter.MaxFilter(5))) > 0
    touching = set(np.unique(lab[near & mask])) - {0}
    return np.isin(lab, [i for i in touching if sizes[i] >= SPECK])


def body_roles(rgb):
    """skin (1) and trousers (2) by colour alone, lit enough to be his (newbro-roles.py colour_roles, less its boots)"""
    r = ROLES.colour_roles(rgb.reshape(-1, 3).clip(0, 255).astype(np.uint8)).reshape(rgb.shape[:2])
    r[r == 3] = 0
    _, sat, v = (x.reshape(rgb.shape[:2]) for x in ROLES.hsv(rgb.reshape(-1, 3).clip(0, 255).astype(np.uint8)))
    r[(r == 1) & ((v < SKIN_V) | (sat < SKIN_S))] = 0
    r[(r == 2) & (sat < PANTS_S)] = 0
    return r


def ycc(rgb):
    """lightness and colour (Y, Cb, Cr), the colour weighed CHROMA times"""
    y = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    return np.stack([y, CHROMA * (rgb[..., 2] - y), CHROMA * (rgb[..., 0] - y)], axis=-1)


def his_rows(his_rgb, his):
    """v2.3.7165: where his head ends and his boots begin in a figure's box (rows):
    his neck, the narrowest row of him in NECK_ROWS of his height, and his boots'
    top, the first row low on him (past newbro-roles.py BOOT_ROWS) that is half boot"""
    n = his.shape[0]
    wide = his.sum(axis=1)
    a, b = int(NECK_ROWS[0] * n), int(NECK_ROWS[1] * n)
    neck = a + int(np.argmin(wide[a:b]))
    boot = ROLES.colour_roles(his_rgb.reshape(-1, 3).clip(0, 255).astype(np.uint8)).reshape(his.shape) == 3
    half = np.nonzero(boot.sum(axis=1) > 0.5 * np.maximum(1, wide))[0]
    half = half[half > int(ROLES.BOOT_ROWS * n)]
    return neck, int(half.min()) if len(half) else n


def steel(h, s):
    """v2.3.7165: Gemini's steel: a grey, or a blue-grey up to STEEL_SAT (its views from
    behind are bluer, 0.2 to 0.36, than those facing you)"""
    return (s < METAL_SAT) | ((h >= STEEL_HUE[0]) & (h <= STEEL_HUE[1]) & (s < STEEL_SAT))


def steel_evened(e, m):
    """v2.3.7165: a redrawn layer's blue-grey steel made as grey as its views facing you
    (its saturation at most EVEN_SAT, its lightness and hue kept), so a set is one steel
    all round and its metal's multiply (copper, ...) lands alike"""
    rgb = e.reshape(-1, 3).clip(0, 255)
    h, s, v = ROLES.hsv(rgb.astype(np.uint8))
    mx = rgb.max(axis=1, keepdims=True)
    k = np.where(steel(h, s) & (s > EVEN_SAT), EVEN_SAT / np.maximum(s, 1e-6), 1.0)[:, None]
    out = (mx - (mx - rgb) * k).reshape(e.shape)
    return np.where(m[..., None], out, e)


def redrawn_only(m, e, his_rgb, his, layer, shod=False):
    """v2.3.7165 (step 10's second try): a layer cut from a picture Gemini REDREW
    rather than edited (its body re-proportioned, its arms elsewhere): a
    difference finds Gemini's own body wherever it is not over his, so the layer
    keeps only the ARMOUR's colours: none of its skin or lit trousers anywhere
    (the dark olive padding between plates is the piece's shade, kept), nothing
    of its head (above his neck), its boots' dark greys not in his boots' rows
    (his own boots show there), a chest nothing under CHEST_ROWS of him (the
    torso-only picture's trousers); and of what is left, its plates' shape with a
    fresh outline round it (below)"""
    h, s, v = (x.reshape(e.shape[:2]) for x in ROLES.hsv(e.reshape(-1, 3).clip(0, 255).astype(np.uint8)))
    roles = body_roles(e)
    m = m & ~((roles == 1) | ((roles == 2) & (v >= PANTS_V)))
    # its pale ground left between an arm and its body once the arm is dropped (a light
    # patch touching what is not the piece; a plate's highlight is inside the plate)
    light = m & (e.min(axis=2) > SOFT_WHITE)
    lab, n = GRID.components(light)
    if n:
        edge = _morph(~m, 3, True) & light
        m = m & ~np.isin(lab, list(set(np.unique(lab[edge])) - {0}))
    neck, boot = his_rows(his_rgb, his)
    m[:neck] = False
    # its boots: in his boots' rows only a plate and its outline (its dark pixels
    # within BOOT_NEAR of a plate's lighter ones), and only what hangs from the
    # piece above them (a boot's lit lace or toe cap on its own is not the piece)
    plate = m & (v >= BOOT_V)
    near = np.asarray(Image.fromarray(plate.astype(np.uint8) * 255).filter(BEARD.ImageFilter.MaxFilter(2 * BOOT_NEAR + 1))) > 0
    m[boot:] &= (plate | near)[boot:]
    lab, n = GRID.components(m)
    if n:
        hang = set(np.unique(lab[:boot][m[:boot]])) - {0}
        m[boot:] &= np.isin(lab[boot:], list(hang))
    if layer == 'chest':
        m[int(CHEST_ROWS * his.shape[0]):] = False
    # v2.3.7165 (the owner, of the first cut of it: "The cuts aren't very clean"): Gemini's
    # outline is the same dark red-brown round a plate as round its arm, so no colour tells
    # them apart; the piece is its PLATES' shape instead (its steel, the gaps and seams
    # between plates closed, PIECE_CLOSE; its spikes, a strap or a scrap of an arm's
    # outline, opened away, PIECE_OPEN) and a fresh outline round it, PIECE_RING wide
    # (painted in main(): dressed())
    metal = m & (v >= OUTLINE_V) & steel(h, s)
    piece = BEARD.filled(_morph(_morph(metal, PIECE_CLOSE, True), PIECE_CLOSE, False))
    piece = _morph(_morph(piece, PIECE_OPEN, False), PIECE_OPEN, True)
    piece[:neck] = False
    if layer == 'chest':
        piece[int(CHEST_ROWS * his.shape[0]):] = False
    piece = _morph(piece, 2 * PIECE_RING + 1, True)
    # v2.3.7165 (the fourth try): armour with its own armoured feet (sabatons) covers his
    # boots, so it is not held to them (shod)
    return on_his_feet(piece, his_rgb, his) if layer == 'legs' and not shod else piece


def on_his_feet(piece, his_rgb, his):
    """v2.3.7165 (the owner, of the cleaner cut: "the feet stick out and aren't aligned"):
    Gemini's greaves flare out over ITS boots, which are not where his are, so a flare
    landed beside or across his feet.  A greave ends on HIS boot instead (legs_room()),
    its bottom edge smoothed (FOOT_SMOOTH: no notch where a flare was cut off), so his
    own boots show whole below it, in line in every facing"""
    room = legs_room(his_rgb, his)
    out = piece & room
    out = _morph(_morph(out, FOOT_SMOOTH, True), FOOT_SMOOTH, False) & room
    return _morph(_morph(out, FOOT_SMOOTH, False), FOOT_SMOOTH, True)


def legs_room(his_rgb, his):
    """v2.3.7165: where a redrawn legs layer may be (its plates and the padding alike): in
    his boots' rows (from his_rows()'s) no wider than his boot there and FOOT_SIDE px, and
    each column down to his boot's own top there and FOOT_OVER of his boot's height (a
    column further out than FOOT_SIDE from his boot's SHAFT, beside his sole's flare or
    his toe, ends at his boots' row); his boots whole below"""
    n, w = his.shape
    _, boot = his_rows(his_rgb, his)
    mine = ROLES.colour_roles(his_rgb.reshape(-1, 3).clip(0, 255).astype(np.uint8)).reshape(his.shape) == 3
    mine &= his
    mine[:max(0, boot - FOOT_RISE)] = False   # (a dark fold of his trousers reads as boot)
    room = np.ones_like(his)
    if not mine.any():
        return room
    rows = np.nonzero(mine.any(axis=1))[0]
    over = int(round(FOOT_OVER * (rows.max() - boot)))
    top = np.where(mine.any(axis=0), mine.argmax(axis=0), n)
    top[top >= boot + over] = n   # a column whose first boot is its sole's flare or toe: not the shaft
    near = np.array([top[max(0, x - FOOT_SIDE):x + FOOT_SIDE + 1].min() for x in range(w)])
    end = np.where(near < n, near + over, boot)
    room &= np.arange(n)[:, None] < end[None, :]
    room[boot:] &= _morph(his, 2 * FOOT_SIDE + 1, True)[boot:]
    return room


def _morph(mask, k, grow):
    """the mask grown (a max) or shrunk (a min) by a k x k square"""
    f = BEARD.ImageFilter.MaxFilter(k) if grow else BEARD.ImageFilter.MinFilter(k)
    return np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).filter(f)) > 0


def outlined(c):
    """v2.3.7165: a redrawn layer's sheet with its outline drawn AT ITS OWN SIZE: its edge
    pixels (a solid pixel beside a clear one, up, down, left or right) the outline colour,
    one pixel wide as his own outline is (PIECE_RING's, drawn at the picture's size, is
    half a pixel in the world's 128 frame and blurs away)"""
    a = c[..., 3] > 0
    inner = a.copy()
    inner[1:] &= a[:-1]
    inner[:-1] &= a[1:]
    inner[:, 1:] &= a[:, :-1]
    inner[:, :-1] &= a[:, 1:]
    out = c.copy()
    out[a & ~inner, :3] = OUTLINE_RGB
    return out


def dressed(e, m, his_rgb):
    """v2.3.7165: a redrawn layer's colours once its shape is cut (redrawn_only): its outer
    PIECE_RING px the one outline colour (OUTLINE_RGB), and inside it what is not the
    piece's (the white between two plates, a skin or trousers colour) a dark grey, its
    own lightness PAD_K times (the padding under the plates)"""
    ring = m & ~_morph(m, 2 * PIECE_RING + 1, False)
    roles = body_roles(e)
    _, _, v = (x.reshape(e.shape[:2]) for x in ROLES.hsv(e.reshape(-1, 3).clip(0, 255).astype(np.uint8)))
    odd = m & ~ring & ((roles == 1) | ((roles == 2) & (v >= PANTS_V)) | (e.min(axis=2) > WHITE))
    out = np.where(odd[..., None], ROLES.lum(e)[..., None] * PAD_K, e)
    return np.where(ring[..., None], np.array(OUTLINE_RGB, np.float32), out)


def cut(e, under, his_rgb, his, redrawn=None, shod=False):
    """a layer: where e differs from `under` (what it was made on), as a mask
    (v2.3.7165: `redrawn`, the layer's name if its picture was redrawn: redrawn_only)"""
    # the mail in shade is as light as his trousers in shade, a grey against an olive:
    # the distance weighs a colour's colour CHROMA times its lightness (Y, Cb, Cr)
    dist = np.sqrt(((ycc(BEARD.blur(e)) - ycc(BEARD.blur(under))) ** 2).sum(axis=2))
    # and its light and dark links, blurred, are one grey: a pixel's own distance,
    # blurred after, counts too (TEXTURE)
    each = np.sqrt(((ycc(e) - ycc(under)) ** 2).sum(axis=2))
    each = np.asarray(Image.fromarray(np.minimum(each, 255).astype(np.uint8)).filter(BEARD.ImageFilter.GaussianBlur(1)), np.float32)
    m = (dist > DIFF) | (each > TEXTURE)
    ground = ground_of(e, his, anywhere=bool(redrawn))
    # a piece is whole inside its outline: where it matches him beneath (a greave's
    # shade as dark as his boot) it is still the piece, so its notches are closed
    # (CLOSE) and its holes filled, and only what is him again is taken out after
    m = BEARD.filled(closed(m) & ~ground) & ~ground
    m = opened(m)
    m = unspecked(m, his)
    m = BEARD.washed(m, e, ~his)
    m = peeled(m, e, his)
    mine = body_roles(e)
    under_him = ROLES.colour_roles(his_rgb.reshape(-1, 3).clip(0, 255).astype(np.uint8)).reshape(his.shape)
    # only him again (skin on his skin, trousers on his trousers) is left to his own
    # body; and a skin or trousers colour on his boot is the edit's repaint of it
    m &= ~((mine > 0) & ((mine == body_roles(his_rgb)) | (under_him == 3)))
    if redrawn:
        m = opened(redrawn_only(m, e, his_rgb, his, redrawn, shod))
    return unspecked(m, his)


def layer_roles(layer, pal):
    """a layer sheet's palette roles, an entry each (its 255 colours after the see-through)"""
    h, s, v = ROLES.hsv(pal)
    role = body_roles(pal.reshape(1, -1, 3).astype(np.float32)).reshape(-1)
    grey = (role == 0) & (s < METAL_SAT)
    if layer == 'shirt':
        role[grey & (v >= CLOTH_V)] = 6
    else:
        role[grey] = 5
    return role


LOOK = {1: (92, 58, 40), 2: (58, 78, 140), 3: (60, 44, 36), 6: (176, 44, 44)}   # the preview's look: dark skin, blue trousers, brown boots, a red tee
COPPER = (166, 103, 57)   # traits/materialTints.js MATERIALS.copper


def tint_of(rgb, level=1.0):
    """traits/materialTints.js tintFromRgb, as three channels"""
    k = 255 / max(1, *rgb) * level
    return np.array([min(255, round(c * k)) for c in rgb], np.float32)


def his_roles():
    """his own sheets' roles and refs (src/rendering/newBroRoles.js, ./newbro-roles.py's)"""
    import re
    src = open(os.path.join(REPO, 'src', 'rendering', 'newBroRoles.js')).read()
    refs = {k: float(v) for k, v in re.findall(r'(skin|pants|boots|eye): ([0-9.]+)', src.split('ROLES')[0])}
    rows = {k: r for k, h, r in re.findall(r"'([^']+)': \{ hash: 0x([0-9a-f]+), roles: '([0-9]+)' \}", src)}
    return refs, rows


def multiplied(path, tint):
    """a piece as the game draws it: the sprite's tint, a multiply"""
    a = np.array(Image.open(path).convert('RGBA'), np.float32)
    a[..., :3] = np.round(a[..., :3] * np.array(tint, np.float32) / 255)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def recoloured(path, roles, refs, metal=None):
    """a palette sheet of his in the preview's look, as newBroLook.js draws it (a
    role's entries: target x lum / ref)"""
    im = Image.open(path)
    pal = np.array(im.getpalette()[:768], np.float32).reshape(-1, 3)
    lum = ROLES.lum(pal)
    for i, ch in enumerate(roles[:len(pal)]):
        r = int(ch)
        if r in LOOK and r in refs:
            pal[i] = np.minimum(255, np.round(np.array(LOOK[r]) * lum[i] / refs[r]))
        elif r == 4 and 1 in LOOK:
            pal[i] = np.minimum(255, np.round(np.array((240, 236, 228)) * lum[i] / refs[4]))
        elif r == 5 and metal is not None:
            pal[i] = np.round(pal[i] * metal / 255)
    im = im.copy()
    im.putpalette([int(v) for v in pal.reshape(-1)])
    return im.convert('RGBA')


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--legs', required=True, nargs='+',
                    help="A: Gemini's edit of his picture with leg armour (v2.3.7165: or its pictures, joined left to right)")
    ap.add_argument('--chest', required=True, help="B: Gemini's edit of A with chest armour")
    ap.add_argument('--chest-on', choices=('legs', 'him'), default='legs',
                    help="what B was made on: A (B less A is the chest), or v2.3.7165 his picture (a torso-only picture)")
    ap.add_argument('--flip', action='append', default=[], metavar='LAYER:DIR',
                    help="v2.3.7165: a figure Gemini drew the other way round, mirrored where it stands (legs:southwest)")
    ap.add_argument('--redrawn', action='append', default=[], choices=LAYERS,
                    help="v2.3.7165: a layer whose picture Gemini redrew, not edited: only the armour's colours kept (redrawn_only)")
    ap.add_argument('--alone', action='append', default=[], metavar='LAYER:PATH',
                    help="v2.3.7165: the layer's armour ALONE (Gemini's extraction of it, on white, where it stands in the layer's picture): "
                         "its shape and colours from this, its fit and his skin's holes from the layer's picture")
    ap.add_argument('--shod', action='store_true',
                    help="v2.3.7165: the leg armour has its own armoured feet over his boots: a redrawn legs layer not ended at his boots (on_his_feet)")
    ap.add_argument('--arms', action='store_true',
                    help="v2.3.7165: Gemini's bulked arms off the chest picture as their own layer, over the chest piece, "
                         "each bent so its fist lands on his (arms_of; the owner: \"Arms look too skinny\")")
    ap.add_argument('--shirt', required=True, help="C: Gemini's edit of his picture with a plain light grey tee")
    ap.add_argument('--preview', help='also write each layer on his standing, big, to this PNG')
    ap.add_argument('--debug', help='a folder for the cut masks at the picture size')
    ap.add_argument('--run', choices=('south', 'southwest', 'east', 'northeast', 'north'),
                    help="v2.3.7165: the edits are of his RUN in this facing (step 11: Gemini's edits of his own run strip, "
                         "RUN_STRIP), laid into his run's cells frame by frame (gear/<layer>/run-<dir>.png; the world's "
                         "128 only: the menus draw him standing)")
    ap.add_argument('--page', action='store_true',
                    help="also write A and B, as they are laid in, for the mannequin page's step 10 second try (PAGE)")
    o = ap.parse_args(argv)

    if o.run:
        # v2.3.7165 (--run): his run strip, on white as step 11 gave it to Gemini, is his picture,
        # and its own cut (see-through) the sheet its frames are placed from
        sheet = np.array(Image.open(RUN_STRIP.format(o.run)).convert('RGBA'))
        al = sheet[..., 3:4].astype(np.float32) / 255
        before = sheet[..., :3] * al + 255 * (1 - al)
    else:
        before = BEARD.rgb(BEARD.BEFORE)
        sheet = np.array(Image.open(BEARD.SHEET).convert('RGBA'))
    H, W = before.shape[:2]
    scx, scy = sheet.shape[1] / W, sheet.shape[0] / H
    # v2.3.7165 (the fourth try): his picture in white margins, PX each side (every x from the
    # sheet moved by PX), so a bulky end figure's plates past its edge are not lost
    PX = PAD_X
    before = np.pad(before, ((0, 0), (PX, PX), (0, 0)), constant_values=255)
    W = before.shape[1]
    if o.run:
        # each frame's cell, as newbro-strip.py laid his run in (placements(): the same boxes, so a
        # piece lands texel for texel on the frame it was cut from)
        tables, _ = STRIP.read_run()
        boxes, kr = STRIP.placements(sheet, o.run, tables['FOOT_FRAMES'][o.run], STRIP.BOUNCE, tables)[:2]
        places = [(f'{o.run}-{i}', dict(b, span=CELL / kr)) for i, b in enumerate(boxes)]
    else:
        places = STAND.placements(sheet, BEARD.SHEET)
    solid = sheet[..., 3] > 127
    mine = []
    for _, p in places:
        ly = int(p['top'] + 0.6 * (p['bot'] - p['top']))
        lc = np.nonzero(solid[ly:p['bot'] + 1, p['x0']:p['x1'] + 1].any(axis=0))[0]
        mine.append((p['top'] / scy, (p['bot'] + 1) / scy, (p['x0'] + lc.min()) / scx + PX, (p['x0'] + lc.max() + 1) / scx + PX))
    BEARD.figures_in = lambda a: figures_by_legs(a, len(places))   # v2.3.7165: B's figures touch (fitted() finds them through this); a run's 8 or 12
    if o.run:
        def run_figures(a, n=len(places), mine=tuple(mine)):
            """v2.3.7165 (running right: its 12 figures packed so close their legs overlap, 7 found):
            a run edit is Gemini's of his own strip, the frames where they were, so when its figures
            cannot be told apart by their legs they are his, scaled to the edit (one scale, as its width
            to his; lined_up() then fits each on his head)"""
            got = figures_by_legs(a, n)
            if len(got) == n:
                return got
            k = a.shape[1] / (W - 2 * PX)
            if abs(a.shape[0] / H - k) > 0.02 * k:
                return got
            return [(t * k, b * k, (l - PX) * k, (r - PX) * k) for t, b, l, r in mine]
        BEARD.figures_in = run_figures
    flips = {k: [f.split(':', 1)[1] for f in o.flip if f.split(':', 1)[0] == k] for k in LAYERS}
    for f in o.flip:
        if f.count(':') != 1 or f.split(':')[0] not in LAYERS or f.split(':')[1] not in STAND.ORDER:
            sys.exit(f'--flip {f}: a layer and a facing, e.g. legs:southwest')
    pics = {'legs': o.legs, 'chest': [o.chest], 'shirt': [o.shirt]}
    # v2.3.7165: a picture made one (prepared: joined, its stray bottom lines whitened, a figure flipped)
    preps = {k: prepared(pics[k], flips[k]) for k in ('legs', 'chest', 'shirt')}
    edits = {k: BEARD.fitted(preps[k], mine, (W, H)) for k in ('legs', 'chest', 'shirt')}
    rooms = {k: their_rooms(preps[k], mine) for k in ('legs', 'chest', 'shirt')}
    alone = {}
    for a in o.alone:
        k, _, path = a.partition(':')
        if k not in ('legs', 'chest') or not path:
            sys.exit(f'--alone {a}: an armour layer and its picture, e.g. legs:armour-legs.jpg')
        alone[k] = fitted_as(preps[k], prepared([path], flips[k]), mine, (W, H))
    M = 4 + int(np.ceil(max(max(-q['sx'] / scx - PX, -q['sy'] / scy, (q['sx'] + q['span']) / scx + PX - W,
                                (q['sy'] + q['span']) / scy - H) for _, q in places)))
    layers = LAYERS + (('arms',) if o.arms else ())   # v2.3.7165: the arms over the chest piece
    found = {k: [] for k in layers}
    notes = []
    sheets = {}
    edges = [q['x0'] for _, q in places[1:]] + [sheet.shape[1] * 2]
    cells = {}
    left = -sheet.shape[1]
    for fi, ((d, p), nxt) in enumerate(zip(places, edges)):
        bx0, bx1 = max(0, int((left + p['x0']) / 2 / scx) + PX), min(W, int(np.ceil((p['x1'] + nxt) / 2 / scx)) + PX)
        left = p['x1']
        x0, x1 = int(p['x0'] / scx) + PX, int(np.ceil(p['x1'] / scx)) + PX
        top, bot = int(p['top'] / scy), int(np.ceil(p['bot'] / scy))
        head = top + int(HEAD_ROWS * (bot - top))
        lined, own = {}, {}
        for k in ('legs', 'chest', 'shirt'):
            e, fit = edits[k][fi]
            lined[k], (err, ny, nx) = BEARD.lined_up(before, e, (top, head, x0, x1 + 1))
            # v2.3.7165 (the third try): lined_up also shifts the edit's colours by its head's
            # difference from his (so his skin cuts out cleanly), which turned Gemini's neutral
            # steel blue (blue less red 20 where Gemini's is 0); an armour keeps Gemini's OWN
            # colours, so the metal's multiply lands on a true grey
            own[k] = BEARD.moved(alone[k][fi] if k in alone else e, ny, nx)
            notes.append(f'{d} {k}: fitted {fit}, then {ny:+d}, {nx:+d}; head {err:.1f} apart')
        made_on = {'legs': before, 'chest': before if o.chest_on == 'him' else lined['legs'], 'shirt': before}
        for k in LAYERS:
            # v2.3.7165 (the fourth try, "bulked up"): a layer is looked for out to halfway to ITS
            # picture's neighbouring figures (their_rooms), not only to his: Gemini spaced its
            # bulkier figures wider, and their shoulders and hips were cut off flat at his
            # midpoints; past those his picture is white ground (his neighbours are not him)
            lo, hi = rooms[k][fi]
            kx0, kx1 = max(0, min(bx0, int(lo))), min(W, max(bx1, int(np.ceil(hi))))
            box = (slice(top, bot), slice(kx0, kx1))
            his_rgb = before[box].copy()
            his_rgb[:, :bx0 - kx0] = 255
            his_rgb[:, bx1 - kx0:] = 255
            his = his_rgb.min(axis=2) < BEARD.INK
            under = his_rgb if made_on[k] is before else made_on[k][box]
            e = lined[k][box]
            am = None
            if k == 'chest' and o.arms:
                am, ae, tuck, info = arms_run(e) if o.run else arms_of(e, his_rgb)
                notes.extend(f'{d} arms: {x}' for x in info)
            ob = own[k][box] if k in alone else None
            face = o.run or d   # (a run's frames are named <dir>-<i>)
            if ob is not None and face in SIDE_SQUEEZE:
                ob, e = side_squeezed((ob, e), alone_cut(ob) & his, SIDE_SQUEEZE[face])
                notes.append(f'{d} {k}: squeezed side on to {SIDE_SQUEEZE[face]} of its width')
            if ob is not None:
                m = alone_cut(ob)
            else:
                m = cut(e, under, his_rgb, his, k if k in o.redrawn else None, o.shod)
            if k == 'shirt':
                # v2.3.7165 (his run's tee, step 11): the tee only a grey (its cloth) or a dark (its
                # outline). Gemini drew his run at under half his strip's size, its edges by his ears,
                # neck and fists not quite his, and a warm light edge there was cut as tee (and took
                # the shirt's colour: a red speck on his ear)
                _, ts, tv = (x.reshape(e.shape[:2]) for x in ROLES.hsv(e.reshape(-1, 3).clip(0, 255).astype(np.uint8)))
                m = unspecked(m & ~((ts >= METAL_SAT) & (tv >= CLOTH_V)), his)
            if k == 'chest' and o.chest_on == 'him':
                # v2.3.7165 (the third try: its chest picture is an edit of HIS, trousers and boots
                # kept, but Gemini repainted them darker from behind): a chest nothing below
                # CHEST_ROWS of him, and no skin or trousers colour in any armour (an arm's edge,
                # the waistband under the chest plate: drawn over the leg armour's hip plates)
                m[int(CHEST_ROWS * his.shape[0]):] = False
            if k != 'shirt':
                bare = np.isin(body_roles(e), (1, 2))
                if k in alone:
                    # v2.3.7165 (the owner: "On east, behind the arm armor got erased"): Gemini's
                    # bulked-up arm is thicker than his, so cutting the armour wherever ITS arm hung
                    # left a hole behind his thinner one; an armour drawn alone is cut only where his
                    # own skin is there too (his arm in front of it), and fills in behind his arm
                    bare &= body_roles(his_rgb) == 1
                if am is not None and am.any():
                    # v2.3.7165 (--arms): the plate whole under Gemini's arms, drawn over it; its
                    # holes only above them (his neck in the collar)
                    bare[int(np.nonzero(am.any(axis=1))[0].min()):] = False
                m &= ~bare
                # ...nor a green (the waistband's shade, too dark to read as trousers): the steel
                # is a blue-grey, its straps brown (both judged in the colours matched to his:
                # in Gemini's own its dark lines read green, and their gaps showed his trousers)
                gh, gs, _ = (x.reshape(e.shape[:2]) for x in ROLES.hsv(e.reshape(-1, 3).clip(0, 255).astype(np.uint8)))
                m &= ~((gh >= GREEN_HUE[0]) & (gh <= GREEN_HUE[1]) & (gs > GREEN_SAT))
                m = unspecked(m, his)
                e = own[k][box] if ob is None else ob
            if k in o.redrawn:
                e = dressed(steel_evened(e, m), m, his_rgb)
            if k == 'legs' and (k in o.redrawn or k in alone):
                # v2.3.7165: none of his trousers between and around the plates (the owner: "I also
                # done like the hole in the back so you can see the pants of the character"): where
                # they would show, a dark padding under the plates, his trousers' own shading made a
                # dark grey (PAD_K of its lightness), the metal's multiply landing on it as on the plates
                pad = (body_roles(his_rgb) == 2) & ~m & legs_room(his_rgb, his)   # (not his boots' olive specks)
                e = np.where(pad[..., None], ROLES.lum(his_rgb)[..., None] * PAD_K, e)
                m = m | pad
            outs = [(k, m, e)]
            if am is not None:
                # ...each arm's top share under the chest piece where they meet (its shoulder guard over it)
                outs.append(('arms', am & ~(tuck & m), ae))
            for k, m, e in outs:
                if o.debug:
                    os.makedirs(o.debug, exist_ok=True)
                    v = np.where(m[..., None], e, e * 0.25 + 190).astype(np.uint8)
                    Image.fromarray(v).save(os.path.join(o.debug, f'{k}-{d}.png'))
                    Image.fromarray(np.concatenate([e, under], axis=1).clip(0, 255).astype(np.uint8)).save(
                        os.path.join(o.debug, f'{k}-{d}-pair.png'))
                    Image.fromarray((lined[k] if k in lined else lined['chest'])[box].clip(0, 255).astype(np.uint8)).save(os.path.join(o.debug, f'{k}-{d}-lined.png'))
                n = int(m.sum())
                notes.append(f'{d} {k}: {n} px')
                if not n:
                    continue   # (the next of outs)
                pre = np.zeros((H + 2 * M, W + 2 * M, 4), np.float32)
                al = np.zeros((H, W), np.float32)
                al[box] = m * 255.0
                full = np.zeros((H, W, 3), np.float32)
                full[box] = e
                pre[M:M + H, M:M + W, :3] = full * (al[..., None] / 255)
                pre[M:M + H, M:M + W, 3] = al
                cbox = (p['sx'] / scx + PX + M, p['sy'] / scy + M, (p['sx'] + p['span']) / scx + PX + M, (p['sy'] + p['span']) / scy + M)
                for size, sub in ((CELL, ''),) if o.run else ((CELL, ''), (CELL * UP, 'hi')):
                    c = STRIP.sample(pre, cbox, (size, size))
                    if k in o.redrawn or k in alone or k == 'arms':
                        c = outlined(c)
                    if not (c[..., 3] > 0).any():
                        continue
                    if o.run:
                        cells.setdefault(k, {})[fi] = c   # (one strip a layer, after: one palette)
                        continue
                    path = os.path.join(OUT, k, sub, f'{d}.png')
                    os.makedirs(os.path.dirname(path), exist_ok=True)
                    STRIP.palette_png(c, path)
                    sheets[(k, sub, d)] = path
                if (k, '', d) in sheets:
                    found[k].append(d)

    if o.run:
        # v2.3.7165 (--run): a layer's frames one strip, laid out as his run's (newbro-strip.py),
        # one palette for all its frames
        body = np.array(Image.open(os.path.join(REPO, 'public', 'sprites', 'newbro', f'run-{o.run}.png')).convert('RGBA'))
        nudge = {i: max(RUN_NUDGE.get(f'{o.run}-{i}', 0),
                        chin_nudge(body[:, i * CELL:(i + 1) * CELL], c) if o.run in CHIN_FACES else 0)
                 for i, c in cells.get('chest', {}).items()}
        for k, got in cells.items():
            strip = np.zeros((CELL, CELL * len(places), 4), np.uint8)
            for i, c in got.items():
                n = nudge.get(i, 0) if k in ('chest', 'arms') else 0
                if k in ('chest', 'arms'):
                    lab, m = GRID.components(c[..., 3] > 0)
                    sizes = np.bincount(lab.ravel(), minlength=m + 1)
                    loose = (lab > 0) & (sizes[lab] < RUN_SPECK)
                    if loose.any():
                        c = c.copy()
                        c[loose] = 0
                        notes.append(f'{o.run}-{i} {k}: {int(loose.sum())} px of loose specks dropped')
                strip[n:, i * CELL:(i + 1) * CELL] = c[:CELL - n]
                if n:
                    notes.append(f'{o.run}-{i} {k}: moved down {n} px')
            path = os.path.join(OUT, k, f'run-{o.run}.png')
            os.makedirs(os.path.dirname(path), exist_ok=True)
            STRIP.palette_png(strip, path)
            sheets[(k, '', f'run-{o.run}')] = path
            found[k].append(o.run)
            if len(got) < len(places):
                notes.append(f'  WARNING: {k} found in {len(got)} of the run\'s {len(places)} frames')

    # the tee made a GREY TINT BASE, as today's tee sheet is (gearSheets.js): its cloth
    # a grey, its lit part white, so the game's shirt colour (the sprite's multiply,
    # entityRenderer _placeGear) lands on it as on today's
    cloth = []
    for (k, sub, d), path in sheets.items():
        if k == 'shirt':
            pal = np.array(Image.open(path).getpalette()[:768], np.float32).reshape(-1, 3)[1:]
            used = np.bincount(np.array(Image.open(path)).ravel(), minlength=256)[1:len(pal) + 1]
            sel = layer_roles(k, pal[:len(used)]) == 6
            cloth.extend(np.repeat(ROLES.lum(pal[:len(used)])[sel], used[sel]).tolist())
    white = float(np.percentile(cloth, WHITE_AT)) if cloth else 255.0
    for (k, sub, d), path in sorted(sheets.items()):
        im = Image.open(path)
        pal = np.array(im.getpalette()[:768], np.float32).reshape(-1, 3)
        used = np.bincount(np.array(im).ravel(), minlength=256)
        role = np.zeros(256, int)
        role[1:] = layer_roles(k, pal[1:])
        if k == 'shirt':
            grey = np.minimum(255, np.round(ROLES.lum(pal) * 255 / white))
            # v2.3.7165: and any light colour (newbro-gear.test 4: over 100 is cloth to the eye), a
            # tee's edge blended with its warm dark outline in the shrink to the game's cell
            cl = (role == 6) | (ROLES.lum(pal) > 100)
            pal[cl] = grey[cl, None]
            im = im.copy()
            im.putpalette([int(v) for v in pal.reshape(-1)])
            im.save(path, optimize=True, transparency=bytes([0] + [255] * 255))
        counts = {NAMES[r]: int(used[role == r].sum()) for r in NAMES if used[role == r].sum() > 0 and r}
        notes.append(f'{k}/{sub + "/" if sub else ""}{d}: {counts}')
        body = int(used[(role == 1) | (role == 2)].sum())
        if body and k != 'arms':
            notes.append(f'  WARNING: {body} px of skin or trousers in it would take the piece\'s tint')
    # v2.3.7165 (--run): the standing's lines and the run's kept apart, each rewritten only by its own cut
    kept = open(JS).read() if os.path.exists(JS) else ''
    def kept_obj(name):
        m = re.search(rf'export const {name} = (\{{.*?\}});', kept)
        return json.loads(m.group(1)) if m else {}
    froms = [ln for ln in kept.splitlines() if ln.startswith('/* from ') or ln.startswith('/* run ')]
    picked = (f' from {" + ".join(os.path.basename(x) for x in o.legs)}, {os.path.basename(o.chest)}, {os.path.basename(o.shirt)}'
              + ''.join(f'; {a.split(":", 1)[0]} alone: {os.path.basename(a.split(":", 1)[1])}' for a in o.alone)
              + f'; the tee\'s white at {white:.1f} */')
    if o.run:
        facings, run = kept_obj('FACINGS'), kept_obj('RUN_FACINGS')
        for k in layers:
            run[k] = [x for x in run.get(k, []) if x != o.run] + ([o.run] if o.run in found[k] else [])
            run[k].sort(key=STAND.ORDER.index)
        froms = [ln for ln in froms if not ln.startswith(f'/* run {o.run} ')] + [f'/* run {o.run}{picked}']
    else:
        facings, run = found, kept_obj('RUN_FACINGS')
        froms = ['/*' + picked] + [ln for ln in froms if ln.startswith('/* run ')]
    every = [k for k in LAYERS + ('arms',) if k in facings or k in run]
    with open(JS, 'w') as f:
        f.write('/* v2.3.7165: MADE by tools/art/figure-render/newbro-gear.py from Gemini\'s\n'
                '   edits of his standing picture (card ART): his armour and shirt, and the\n'
                '   facings each is drawn in (public/sprites/newbro/gear/<layer>/) -- never\n'
                '   edit by hand.  Read by ./newBroGearSheets.js and ./characterPortrait.js\n'
                '   only while ?newbro=1 is on.  No imports.  RUN_FACINGS (--run): the\n'
                '   facings his RUN wears each in, from Gemini\'s edits of his run strip\n'
                '   (<layer>/run-<dir>.png, a frame for each of his run\'s). */\n')
        f.write(''.join(ln + '\n' for ln in froms))
        f.write(f'export const LAYERS = {json.dumps(every)};\n')
        f.write(f'export const FACINGS = {json.dumps(facings, separators=(",", ":"))};\n')
        f.write(f'export const RUN_FACINGS = {json.dumps(run, separators=(",", ":"))};\n')
    for line in notes:
        print(line)
    print(f'the tee\'s white: {white:.1f}')
    if o.page:
        # v2.3.7165: the owner, of the armour laid in: "I think the armor is too small on the screen. It
        # needs to be larger. I also done like the hole in the back so you can see the pants of the
        # character".  The page's second try edits A and B themselves (bigger, closed all round), so the
        # page hands back the two pictures the game's armour was cut from
        if len(o.legs) != 1 or o.chest_on != 'legs':
            sys.exit('--page: A and B as one edit each (B made on A)')
        for src, name in ((o.legs[0], 'armour-legs-now.jpg'), (o.chest, 'armour-full-now.jpg')):
            shutil.copyfile(src, os.path.join(PAGE, name))   # as Gemini gave them back (re-saved, a JPEG only grows)

    if o.preview and o.run:
        # v2.3.7165 (--run): his run's frames, then with the tee, the armour, and the armour in copper
        body = np.array(Image.open(os.path.join(REPO, 'public', 'sprites', 'newbro', f'run-{o.run}.png')).convert('RGBA'))
        got = {k: Image.open(path).convert('RGBA') for (k, sub, d), path in sheets.items()}
        tints = {k: (tint_of(COPPER) if k in ('legs', 'chest') else None) for k in got}
        rows = []
        for combo, copper in (((), False), (('shirt',), False), (('legs', 'chest', 'arms'), False), (('legs', 'chest', 'arms'), True)):
            t = Image.new('RGBA', (body.shape[1], body.shape[0]), (226, 222, 205, 255))
            t.alpha_composite(Image.fromarray(body, 'RGBA'))
            for k in ('shirt', 'legs', 'chest', 'arms'):
                if k in combo and k in got:
                    t.alpha_composite(multiplied(sheets[(k, '', f'run-{o.run}')], tints[k]) if copper and tints[k] is not None else got[k])
            rows.append(t.resize((t.width * 3, t.height * 3), Image.NEAREST))
        out = Image.new('RGBA', (rows[0].width, sum(r.height for r in rows)))
        for i, r in enumerate(rows):
            out.paste(r, (0, i * r.height))
        out.save(o.preview)
    elif o.preview:
        k2 = 2
        rows = []
        for combo in (('shirt',), ('legs',), ('chest',), ('legs', 'chest'), ('shirt', 'legs', 'chest')):
            tiles = []
            for d in STAND.ORDER:
                body = Image.open(os.path.join(REPO, 'public', 'sprites', 'newbro', 'portrait', f'stand-{d}.png')).convert('RGBA')
                t = Image.new('RGBA', body.size, (226, 222, 205, 255))
                t.alpha_composite(body)
                for k in layers:
                    if (k in combo or (k == 'arms' and 'chest' in combo)) and (k, 'hi', d) in sheets:
                        t.alpha_composite(Image.open(sheets[(k, 'hi', d)]).convert('RGBA'))
                tiles.append(t.resize((t.width * k2, t.height * k2), Image.NEAREST))
            row = Image.new('RGBA', (sum(t.width for t in tiles), tiles[0].height))
            for i, t in enumerate(tiles):
                row.paste(t, (i * t.width, 0))
            rows.append(row)
        # the same in a look: a dark skin, blue trousers (his roles, newBroLook.js), and the
        # pieces as the game draws them: the sprite's multiply (copper plates, a red tee)
        hrefs, hrows = his_roles()
        rr = {1: hrefs['skin'], 2: hrefs['pants'], 3: hrefs['boots'], 4: hrefs['eye']}
        for combo in (('shirt',), ('shirt', 'legs', 'chest')):
            tiles = []
            for d in STAND.ORDER:
                bp = os.path.join(REPO, 'public', 'sprites', 'newbro', 'portrait', f'stand-{d}.png')
                body = recoloured(bp, hrows[f'portrait/stand-{d}'], rr)
                t = Image.new('RGBA', body.size, (226, 222, 205, 255))
                t.alpha_composite(body)
                for k in layers:
                    if k == 'arms' and 'chest' in combo and (k, 'hi', d) in sheets:
                        # v2.3.7165: his arms in the look's skin, as his body (their skin entries recoloured)
                        apal = np.array(Image.open(sheets[(k, 'hi', d)]).getpalette()[:768], np.float32).reshape(-1, 3)
                        t.alpha_composite(recoloured(sheets[(k, 'hi', d)], ''.join('1' if r == 1 else '0' for r in body_roles(apal.reshape(1, -1, 3)).reshape(-1)), rr))
                    elif k in combo and (k, 'hi', d) in sheets:
                        t.alpha_composite(multiplied(sheets[(k, 'hi', d)], LOOK[6] if k == 'shirt' else tint_of(COPPER)))
                tiles.append(t.resize((t.width * k2, t.height * k2), Image.NEAREST))
            row = Image.new('RGBA', (sum(t.width for t in tiles), tiles[0].height))
            for i, t in enumerate(tiles):
                row.paste(t, (i * t.width, 0))
            rows.append(row)
        out = Image.new('RGBA', (rows[0].width, sum(r.height for r in rows)))
        for i, r in enumerate(rows):
            out.paste(r, (0, i * r.height))
        out.save(o.preview)


if __name__ == '__main__':
    main(sys.argv[1:])

"""A side-on run's second step as placeholders: its first step's four poses,
the limbs that change painted flat, the near ones blue, the far ones yellow,
for an image maker to redraw.

v2.3.7165 (card ART): the owner, after three strips of running right: "Is
there a way you can just take frames and stitch them together to make a full
run cycle with proper run pose with alternating arms and legs?"  Every strip
the image makers drew holds ONE step: frames 5-8 have frames 1-4's outlines
exactly (a side-on run's two steps do: only which arm and leg are nearer
changes), so no choice of frames makes a cycle.  Shading the far limbs to make
the second step was tried and turned down ("No the shadow doesn't look
right. Just try to continue the sequence with placeholders for what needs to
be redrawn").  So this keeps the strip's frames 1-4 as drawn and puts in
frames 5-8 the same four poses with the other arm and leg near: each limb
that changes is painted flat (near blue, far yellow, their boots darker), the
rest of him (head, chest, the outline) as drawn.  An image maker is then asked
to redraw only frames 5-8.

Which limbs the drawing has near (DRAWN), as the owner reads strip A: the
leg that swings through is the near one, so frame 4's forward leg is near and
comes down next ("Frame 4 in the placeholder sheet is drawn closest to what
the next frame should be with the blue leg coming down in the next frame";
the first sheet had read the overlaps at his hip the other way, the near leg
the one he lands on, and so painted frame 5's forward leg far).  Read so, the
near arm swings against the near leg in frames 1, 3 and 4: a run.  The second
step swaps both, so frame 5's forward leg is blue, coming down, and arms and
legs alternate from step to step.  Pose 2 (both fists at his belly) keeps its
arms as drawn.

Each limb is found in the pose by colour (trousers, boots, skin) and, where
it touches his body, by an outline the spec draws round it (SPEC, in the
pose's crop pixels).  Writes the eight-frame sheet on white, the frame
numbers above each figure:

  python3 tools/art/figure-render/step-placeholders.py STRIP.png OUT.png
"""
import argparse
import os
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import importlib.util  # noqa: E402

_spec = importlib.util.spec_from_file_location('newbro_strip', os.path.join(HERE, 'newbro-strip.py'))
_ns = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_ns)
figures = _ns.figures

CW, CH, TOP, LEFT = 400, 500, 120, 10   # a pose's crop: from 10 px left of its figure, rows 120-620
# the owner's strip A of running right (run-east-gemini-a.png), poses 1-4: each arm
# either the skin region holding a point (drawn apart from his body) or the skin
# inside an outline (where it joins his body); pose 2's legs share one outline:
# its kicked leg is the trousers behind x 100, low down; pose 3's front boot
# touches the other leg more than its own, so a point names it
SPEC = {
    0: dict(front=dict(poly=[(290, 134), (262, 140), (252, 180), (262, 196), (292, 242), (330, 250), (395, 205), (395, 140), (330, 140)]),
            back=dict(seed=(130, 195))),
    1: dict(kicked=dict(x_below=100, y_above=322)),
    2: dict(boots=dict(front=(150, 390)),
            front=dict(poly=[(222, 212), (305, 212), (305, 275), (222, 275)]),
            back=dict(poly=[(195, 135), (150, 172), (122, 200), (127, 250), (150, 282), (140, 312), (45, 312), (45, 128)])),
    3: dict(front=dict(poly=[(296, 134), (300, 160), (304, 205), (318, 255), (405, 255), (405, 128), (330, 132)]),
            back=dict(poly=[(222, 108), (205, 172), (185, 176), (150, 172), (130, 240), (45, 240), (45, 105)])),
}
# the near leg and arm as strip A draws them (the owner's reading), pose by pose
# (front = the one ahead of him): the near leg is the one swinging through
DRAWN = [('back', 'front'), ('back', None), ('front', 'back'), ('front', 'back')]
OTHER = {'front': 'back', 'back': 'front', None: None}
NEAR, NEAR_BOOT = (37, 104, 219), (22, 55, 130)
FAR, FAR_BOOT = (240, 196, 0), (165, 120, 0)   # yellow: orange read as his skin


def label(mask):
    """4-connected regions of a mask (no scipy here)"""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    n = 0
    for y0, x0 in zip(*np.nonzero(mask)):
        if lab[y0, x0]:
            continue
        n += 1
        lab[y0, x0] = n
        q = deque([(y0, x0)])
        while q:
            y, x = q.popleft()
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n
                    q.append((yy, xx))
    return lab, n


def regions(mask, least):
    lab, n = label(mask)
    sizes = np.bincount(lab.ravel(), minlength=n + 1)
    out = []
    for k in range(1, n + 1):
        if sizes[k] >= least:
            m = lab == k
            ys, xs = np.nonzero(m)
            out.append(dict(size=int(sizes[k]), cx=float(xs.mean()), cy=float(ys.mean()), mask=m))
    return out


def classes(f):
    r, g, b, al = [f[..., k].astype(int) for k in range(4)]
    lum = (r + g + b) / 3
    body = (al > 127) & (lum > 34)                       # not his dark outline
    olive = body & (g >= r - 14) & (g > b + 6)
    skin = body & ~olive & (r > g + 12) & (r > b + 30)
    grey = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b) < 30
    boot = body & ~olive & ~skin & grey
    return olive, skin, boot


def grow(m, px):
    for _ in range(px):
        m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    return m


def limbs(f, i):
    olive, skin, boot = classes(f)
    spec = SPEC[i]
    parts = {}
    if 'kicked' in spec:
        yy, xx = np.mgrid[:CH, :CW]
        legs = np.zeros_like(olive)                       # the trousers, not every olive speck (his eye's white)
        for p in regions(olive, 100):
            if p['cy'] > 200:
                legs |= p['mask']
        rear = legs & (xx < spec['kicked']['x_below']) & (yy > spec['kicked']['y_above'])
        parts['leg_back'], parts['leg_front'] = rear, legs & ~rear
    else:
        two = sorted(sorted(regions(olive, 1500), key=lambda p: -p['size'])[:2], key=lambda p: p['cx'])
        if len(two) < 2:
            sys.exit(f'pose {i + 1}: its two legs are one shape; give it a split in SPEC')
        parts['leg_back'], parts['leg_front'] = two[0]['mask'], two[1]['mask']
    for b in regions(boot, 150):                          # a boot goes with the leg it touches most
        g = grow(b['mask'], 8)
        tb, tf = (g & parts['leg_back']).sum(), (g & parts['leg_front']).sum()
        if not tb and not tf:
            continue                                      # grey, but no boot (the white of his eye)
        k = 'leg_back' if tb >= tf else 'leg_front'
        for side, (x, y) in spec.get('boots', {}).items():
            if b['mask'][y, x]:
                k = 'leg_' + side                         # a boot tucked against the other leg
        parts[k + '_boot'] = parts.get(k + '_boot', np.zeros_like(b['mask'])) | b['mask']
    for side in ('front', 'back'):
        s = spec.get(side)
        if not s:
            continue
        if 'poly' in s:
            pm = Image.new('L', (CW, CH), 0)
            ImageDraw.Draw(pm).polygon(s['poly'], fill=255)
            parts['arm_' + side] = skin & (np.array(pm) > 0)
        else:
            hit = [p for p in regions(skin, 50) if p['mask'][s['seed'][1], s['seed'][0]]]
            if not hit:
                sys.exit(f'pose {i + 1}: no arm at {s["seed"]}')
            parts['arm_' + side] = hit[0]['mask']
    return parts


def placeholder(f, parts, near_leg, near_arm):
    """the pose with its changing limbs flat: the near ones blue, the far yellow"""
    out = f.copy()
    for side in ('front', 'back'):
        near = side == near_leg
        for key, col in (('leg_' + side, NEAR if near else FAR), ('leg_' + side + '_boot', NEAR_BOOT if near else FAR_BOOT)):
            if key in parts:
                out[parts[key], :3] = col
        if near_arm and 'arm_' + side in parts:
            out[parts['arm_' + side], :3] = NEAR if side == near_arm else FAR
    return out


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('strip')
    ap.add_argument('out')
    o = ap.parse_args(argv)
    src = np.array(Image.open(o.strip).convert('RGBA'))
    runs = figures(src[..., 3])
    if len(runs) != 8:
        sys.exit(f'{o.strip}: {len(runs)} figures; this keeps the first 4 and makes 4 more')
    poses = [src[TOP:TOP + CH, x0 - LEFT:x0 - LEFT + CW] for x0, _ in runs[:4]]
    out = np.zeros_like(src)
    for k in range(4):                                    # frames 1-4: as drawn
        x0, x1 = runs[k]
        out[:, x0:x1 + 1] = src[:, x0:x1 + 1]
    for k in range(4):                                    # frames 5-8: pose k, the other side near
        nl, na = (OTHER[s] for s in DRAWN[k])
        x = runs[k + 4][0] - LEFT                         # at slot k+5's place
        ph = placeholder(poses[k], limbs(poses[k], k), nl, na)
        o_ = out[TOP:TOP + CH, x:x + CW]
        o_[ph[..., 3] > 0] = ph[ph[..., 3] > 0]
    sheet = Image.new('RGBA', (src.shape[1], src.shape[0]), (255, 255, 255, 255))
    sheet.alpha_composite(Image.fromarray(out))
    d = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype('DejaVuSans-Bold.ttf', 40)
    except OSError:
        font = ImageFont.load_default()
    for k, (x0, x1) in enumerate(runs):
        d.text(((x0 + x1) // 2 - 12, 14), str(k + 1), fill=(90, 90, 90), font=font)
    sheet.convert('RGB').save(o.out, optimize=True)
    print(f'{o.out}: frames 1-4 as drawn, 5-8 their poses with the other side near, painted flat')


if __name__ == '__main__':
    main(sys.argv[1:])

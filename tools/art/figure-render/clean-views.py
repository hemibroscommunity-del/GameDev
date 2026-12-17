#!/usr/bin/env python3
"""v2.3.7165: a view of the mannequin made ready for a web 3D tool (card ART;
docs/CHARACTER-REMAKE-PLAN.md part 3, A1 and A2).

The owner's first three views (2026-12-08: front, side, back, from an image
tool) came back two ways, and both would hurt the model:
  - the side and back on a see-through background, but the figure itself
    faintly see-through too (alpha 250 to 254, never 255) with red and
    yellow specks in a halo round him (alpha 1 to 15): a 3D tool can read
    the figure as glass and the specks as stray geometry;
  - the front on a plain light grey background, no alpha at all.
So a view is made SOLID: a pixel is his when it is at least half there
(alpha), or when it is not the background colour reachable from the
picture's border (a view with no alpha, keyed by its corner's colour, so
the whites of his eyes inside him are never keyed out); only the biggest
connected piece is kept (the specks go); holes inside him are filled; the
rest is fully see-through.  It reports where he stands (top, bottom,
height, middle) so the views can be checked to line up: a 3D tool reads
them as one figure at one scale.

  python3 tools/art/figure-render/clean-views.py IN.png OUT.png [--flip] [--tol 22]

--flip mirrors him left to right (his other side from his one side: the
mannequin page does the same in the browser).
"""
import sys
from collections import deque

import numpy as np
from PIL import Image

N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


def flood(open_, seeds):
    """Every pixel of `open_` reachable from `seeds` through `open_`."""
    h, w = open_.shape
    seen = np.zeros((h, w), bool)
    q = deque()
    for y, x in seeds:
        if open_[y, x] and not seen[y, x]:
            seen[y, x] = True
            q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in N4:
            yy, xx = y + dy, x + dx
            if 0 <= yy < h and 0 <= xx < w and open_[yy, xx] and not seen[yy, xx]:
                seen[yy, xx] = True
                q.append((yy, xx))
    return seen


def border(h, w):
    return [(y, x) for x in range(w) for y in (0, h - 1)] + [(y, x) for y in range(h) for x in (0, w - 1)]


def biggest_piece(solid):
    h, w = solid.shape
    done = np.zeros((h, w), bool)
    best = None
    for y0, x0 in zip(*np.nonzero(solid)):
        if done[y0, x0]:
            continue
        piece = flood(solid & ~done, [(y0, x0)])
        done |= piece
        if best is None or piece.sum() > best.sum():
            best = piece
    return best if best is not None else solid


def main(argv):
    if len(argv) < 2:
        sys.exit(__doc__)
    src, dst = argv[0], argv[1]
    flip = '--flip' in argv
    tol = int(argv[argv.index('--tol') + 1]) if '--tol' in argv else 22
    im = Image.open(src)
    a = np.array(im.convert('RGBA'))
    h, w = a.shape[:2]
    if a[..., 3].min() < 255:
        him = a[..., 3] >= 128
    else:
        corner = a[0, 0, :3].astype(int)
        near_bg = np.abs(a[..., :3].astype(int) - corner).max(-1) <= tol
        him = ~flood(near_bg, border(h, w))
    him = biggest_piece(him)
    him = ~flood(~him, border(h, w))            # fill holes inside him
    a[..., 3] = np.where(him, 255, 0)
    a[~him, :3] = 0
    if flip:
        a = a[:, ::-1].copy()
    Image.fromarray(a, 'RGBA').save(dst, optimize=True)
    ys, xs = np.nonzero(him)
    print(f'{dst}: {w}x{h}, him: top {ys.min()}, bottom {ys.max()}, height {ys.max() - ys.min()}, '
          f'middle {(xs.min() + xs.max()) // 2}{", flipped" if flip else ""}')


if __name__ == '__main__':
    main(sys.argv[1:])

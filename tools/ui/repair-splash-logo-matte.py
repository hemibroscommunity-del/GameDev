#!/usr/bin/env python3
"""v2.3.7501: remove the six missed white cut-outs of the owner's splash
logo. Run against the original #2734 plates (not a differently sized image).
Keep the VP8 color bitstream byte-identical; only replace its ALPH chunk.
The mask receives the same alpha subtraction at its original dimensions.
Needs Pillow and NumPy. See the fixed alpha samples in tools/qa/mp/mp-welcome.mjs.
"""
from collections import deque
from io import BytesIO
from pathlib import Path
from struct import pack, unpack
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2] / 'public/ui/welcome/splash'
SEEDS = ((135, 151), (215, 174), (305, 177), (653, 145), (362, 228), (235, 256))


def chunks(blob):
    assert blob[:4] == b'RIFF' and blob[8:12] == b'WEBP'
    i = 12
    while i < len(blob):
        size = unpack('<I', blob[i+4:i+8])[0]
        end = i + 8 + size + size % 2
        yield blob[i:i+4], blob[i:end]
        i = end


def replace_alpha(original, alpha):
    # Encoding alpha in a throwaway WebP permits replacing it without any
    # further lossy compression of the owner's gold artwork.
    new = Image.new('RGBA', alpha.size, (0, 0, 0, 255))
    new.putalpha(alpha)
    buf = BytesIO()
    new.save(buf, 'WEBP', quality=90, method=6, alpha_quality=100)
    alph = dict(chunks(buf.getvalue()))[b'ALPH']
    data = b'WEBP' + b''.join(alph if tag == b'ALPH' else item for tag, item in chunks(original))
    result = b'RIFF' + pack('<I', len(data)) + data
    old = np.asarray(Image.open(BytesIO(original)))
    out = np.asarray(Image.open(BytesIO(result)))
    assert np.array_equal(old[:, :, :3], out[:, :, :3]), 'RGB changed'
    assert np.array_equal(np.asarray(alpha), out[:, :, 3]), 'alpha roundtrip changed'
    return result


def fix(logo, mask):
    lb, mb = logo.read_bytes(), mask.read_bytes()
    im = np.array(Image.open(BytesIO(lb)))
    assert im.shape == (400, 1200, 4)
    rgb = im[:, :, :3].astype(np.int16)
    low, high = rgb.min(axis=2), rgb.max(axis=2)
    white = (low >= 190) & (high - low < 25) & (im[:, :, 3] > 200)
    selected = np.zeros(white.shape, dtype=bool)
    for x, y in SEEDS:
        if not white[y, x]:
            raise ValueError('Expected original matte at ' + str((x, y)))
        q = deque([(y, x)])
        selected[y, x] = True
        while q:
            yy, xx = q.popleft()
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                ny, nx = yy + dy, xx + dx
                if 0 <= ny < 400 and 0 <= nx < 1200 and white[ny, nx] and not selected[ny, nx]:
                    selected[ny, nx] = True
                    q.append((ny, nx))
    assert 5000 < selected.sum() < 6000, 'unexpected selected area'
    a = im[:, :, 3].copy()
    # Near-white flat matte is fully clear; transition pixels taper down to
    # retain the antialiased boundary. Bright gold elsewhere is untouched.
    a[selected] = np.clip((245 - low[selected]) * 1.3, 0, 255).astype(np.uint8)
    diff = (im[:, :, 3] - a).astype(np.uint8)
    ma = Image.open(BytesIO(mb)).getchannel('A')
    assert ma.size == (1000, 333)
    delta = np.asarray(Image.fromarray(diff).resize(ma.size, Image.Resampling.LANCZOS)).astype(np.int16)
    fixed_ma = np.clip(np.asarray(ma).astype(np.int16) - delta, 0, 255).astype(np.uint8)
    # Ensure pure holes also stay clear in the animated sheen mask.
    new_logo = replace_alpha(lb, Image.fromarray(a))
    new_mask = replace_alpha(mb, Image.fromarray(fixed_ma))
    logo.write_bytes(new_logo)
    mask.write_bytes(new_mask)
    print(f'{selected.sum()} matte pixels cleared/tapered; both original color streams unchanged.')


if __name__ == '__main__':
    fix(ROOT / 'layer5-logo.webp', ROOT / 'layer5-logo-mask.webp')

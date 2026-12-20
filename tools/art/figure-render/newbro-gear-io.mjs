/* Step 12 offline I/O for the owner's painted sets. Decode at source
   resolution and area-sample only the pixels that fall in this frame.
   Keep the asset door's indexed format and hard alpha for every layer. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { reduce256 } from '../../../public/tools/style/quant256.js';
import { encodeIndexedPng } from '../../../public/tools/world/core/png8.js';

const ART = 'public/sprites/newbro';
const SRC = 'docs/design/owner-2026-12-08-mannequin';

export function source(motion, dir, kind, fit) {
  const file = SRC + '/' + motion + '-' + dir + '-arm-' + kind + '-gemini.jpg';
  const bytes = execFileSync('magick', [file, '-depth', '8', 'ppm:-'], { maxBuffer: 24 << 20 });
  const match = /^P6\s+(\d+)\s+(\d+)\s+255\n/.exec(bytes.toString('ascii', 0, 64));
  if (!match) throw Error('Bad JPEG decode for ' + file);
  const w = +match[1], h = +match[2], data = bytes.subarray(match[0].length);
  const [width, height, k] = fit;
  if (data.length !== w * h * 3 || Math.abs(w * height / width - h) > 1) throw Error('Check aspect ratio of ' + file);
  return { data, w, h, sx: w / width, sy: h / height, k };
}

/* Reject paper and the shirt’s magenta sword key before averaging. */
export function sample(im, cx, cy, mode) {
  const { data, w, h, sx, sy, k } = im;
  const x0 = (cx - .5 / k) * sx, x1 = (cx + .5 / k) * sx;
  const y0 = (cy - .5 / k) * sy, y1 = (cy + .5 / k) * sy;
  let sum = 0, red = 0, green = 0, blue = 0;
  for (let y = Math.max(0, Math.floor(y0)); y < y1 && y < h; y++) {
    const dy = Math.min(y + 1, y1) - Math.max(y, y0);
    for (let x = Math.max(0, Math.floor(x0)); x < x1 && x < w; x++) {
      const p = 3 * (y * w + x), r = data[p], g = data[p + 1], b = data[p + 2];
      const weight = dy * (Math.min(x + 1, x1) - Math.max(x, x0));
      if (mode === 'skin') {
        if (r - g > 25 && r - b > 36) sum += weight;
        continue;
      }
      if (Math.min(r, g, b) > 235) continue;
      if (mode === 'shirt' && (Math.max(r, g, b) - Math.min(r, g, b) > 32 || r - g > 16)) continue;
      sum += weight;
      red += r * weight; green += g * weight; blue += b * weight;
    }
  }
  const cover = sum / ((x1 - x0) * (y1 - y0));
  if (mode === 'skin') return cover;
  if (cover < .43) return null;
  if (mode === 'shirt') {
    const v = Math.min(255, Math.round((red + 2 * green + blue) / (4 * sum) * 1.18));
    return [v, v, v];
  }
  return [red / sum, green / sum, blue / sum];
}

export async function writePiece(motion, layer, dir, cells, w, h, minimum = 180) {
  const n = cells.length;
  const rgba = new Uint8ClampedArray(w * n * h * 4);
  cells.forEach((c, i) => {
    if (c[layer].filter(Boolean).length < minimum) throw Error('Missing ' + layer + ' at ' + dir + ' frame ' + i);
    c[layer].forEach((rgb, q) => {
      if (rgb) rgba.set([...rgb, 255], 4 * (Math.floor(q / w) * w * n + i * w + q % w));
    });
  });
  const { idx, pal } = reduce256(rgba, w * n, h);
  const bytes = await encodeIndexedPng(idx, pal, w * n, h);
  const file = ART + '/gear/' + layer + '/' + motion + '-' + dir + '.png';
  if (process.argv.includes('--check')) {
    if (!readFileSync(file).equals(bytes)) throw Error('Stale ' + file);
  } else writeFileSync(file, bytes);
  console.log(file, bytes.length);
}

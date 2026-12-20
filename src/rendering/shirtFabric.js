// A shared 192 x 64 map holds front, three-quarter and back. Sample it
// once per outfit, then let the normal sheet cache own the dressed frames.
import { assetUrl } from '../game/assetUrl.js';
import { numbersOfPixels, pixelsOfNumbers } from './heldNumbers.js';
import { loadTraitImg } from './traits/traitImg.js';
import { shirtStyle } from './traits/shirtStyles.js';

const maps = new Map();
export function shirtFabric(id) {
  if (!shirtStyle(id)) return null;
  if (!maps.has(id)) {
    const url = assetUrl('/sprites/traits/shirt/' + id + '/fabric.png');
    const ready = loadTraitImg(url).then(img => {
      const cv = document.createElement('canvas');
      cv.width = 192;
      cv.height = 64;
      try {
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const pixels = ctx.getImageData(0, 0, 192, 64).data;
        // Keep only a compact palette between bakes. An opaque 256-colour
        // fabric can fill the reserved transparent index, so keep its bytes.
        return numbersOfPixels(pixels, 192, 64) || pixels;
      } finally {
        cv.width = cv.height = 0;
      }
    }).catch(err => {
      maps.delete(id);
      throw err;
    });
    maps.set(id, ready);
  }
  return maps.get(id).then(p => p.idx ? pixelsOfNumbers(p, 0, 0, 192, 64) : p.slice());
}

// Use the actual visible cloth of each frame for placement. Never write
// alpha, the silhouette or dark seams. Tint only the linen, preserving
// the metal, dyed panels and leather. The player print goes on last.
export function dressFabric(data, base, width, height, step, cloth, dir, tint, pieces) {
  const offset = dir === 'south' ? 0 : dir === 'north' || dir === 'northeast' || dir === 'northwest' ? 128 : 64;
  const profile = dir === 'east';
  for (let start = 0; start < width; start += step) {
    const end = Math.min(start + step, width);
    let left = end, right = start, top = height, bottom = 0;
    for (const piece of pieces(start, end)) {
      for (const i of piece) {
        if (base[i * 4 + 3] < 96) continue;
        const x = i % width, y = Math.floor(i / width);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    if (left > right || top > bottom) continue;
    for (let y = top; y <= bottom; ++y) {
      const v = (y - top + .5) / (bottom - top + 1);
      for (let x = left; x <= right; ++x) {
        const p = (y * width + x) * 4;
        if (base[p+3] < 32 || base[p] < 43) continue;
        let u = (x - left + .5) / (right - left + 1);
        // The rear diagonal exposes the right shoulder. East faces right
        // while the angled painting faces left.
        if (dir === 'northeast') u = u * .83;
        if (dir === 'northwest') u = (1 - u) * .83;
        if (dir === 'southeast') u = 1 - u;
        if (profile) u = .97 - .75 * u;
        if (dir === 'west') u = .22 + .75 * u;
        const k = 4 * (Math.floor(v * 64) * 192 + offset + Math.floor(u * 64));
        const r = cloth[k], g = cloth[k+1], b = cloth[k+2];
        if (!cloth[k+3]) continue;
        const neutral = Math.max(r,g,b) - Math.min(r,g,b) < 28;
        const light = Math.min(1.17, base[p] / 194);
        for (let c = 0; c < 3; c++) {
          const dye = neutral && tint ? tint[c] / 223 : 1;
          data[p+c] = cloth[k+c] * light * dye;
        }
      }
    }
  }
}

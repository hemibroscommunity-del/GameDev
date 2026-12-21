// A shared 192 x 64 map holds front, three-quarter and back. Sample it
// once per outfit, then let the normal sheet cache own the dressed frames.
import { assetUrl } from '../game/assetUrl.js';
import { numbersOfPixels, pixelsOfNumbers } from './heldNumbers.js';
import { loadTraitImg } from './traits/traitImg.js';
import { shirtStyle } from './traits/shirtStyles.js';
import { sideForDir } from './traits/playerArt.js';

const maps = new Map();
const FABRIC_LIMIT = 24;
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
      if (maps.get(id) === ready) maps.delete(id);
      throw err;
    });
    if (maps.size >= FABRIC_LIMIT) maps.delete(maps.keys().next().value);
    maps.set(id, ready);
  }
  return maps.get(id).then(p => p.idx ? pixelsOfNumbers(p, 0, 0, 192, 64) : p.slice());
}

// The source map has lightning baked into all three panels. Keep its
// cuffs and draw the bolt only once, from the front panel inside the
// editor's print box. As with a custom print, counter-flip just the logo.
const slate = [85, 86, 98];
function boltPixel(cloth, k, u, v, dir, mirror, print) {
  if (cloth[k + 1] > cloth[k] + 30 && cloth[k + 2] > cloth[k] + 30) return k;
  if (dir !== 'south' && dir !== 'southwest' && dir !== 'southeast') return -1;
  const cx = dir === 'south' ? .5 : dir === 'southwest' ? .34 : .66;
  const w = print.width * (dir === 'south' ? 1 : .75);
  const x = .5 + (u - cx) / w * (mirror ? -1 : 1);
  const y = .5 + (v - print.center) / print.height;
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return -1;
  const mark = 4 * (Math.floor(y * 64) * 192 + Math.floor(x * 64));
  return cloth[mark] > cloth[mark + 2] + 12 ? mark : -1;
}

// Which 64px panel, and which edge of it lies at each edge of the
// silhouette. The source angles are SW, E and NE. Some action strips
// supply their opposite angle directly instead of mirroring a sprite.
function shirtPanel(style, dir, mirror) {
  const sash = style === 'duelist';
  const back = sideForDir(dir) === 'back';
  const opposite = dir === 'southeast' || dir === 'west' || dir === 'northwest';
  const turn = opposite !== !!mirror;
  let panel, left, right;
  if (dir === 'north' || dir === 'south') {
    panel = back ? 128 : 0;
    left = sash && mirror ? 1 : 0;
    right = 1 - left;
  } else if (back) {
    // NE exposes the right sleeve, placing the spine and crossed
    // suspenders left of centre. The sash stays on his right shoulder.
    panel = 128;
    left = sash && turn ? .80 : .20;
    right = sash && turn ? 0 : 1;
  } else if (dir === 'east' || dir === 'west') {
    // The angled panel faces left. In profile only the near strap
    // comes over the shoulder, with the bib at the front edge.
    const straps = style === 'overalls' || style === 'smith' || style === 'ranger';
    if (sash && !turn) [panel, left, right] = [0, .02, .57];
    else [panel, left, right] = straps ? [64, .96, .30] : [64, .97, .22];
  } else if (sash && turn) {
    // SE reveals the buckle, which the SW sheet hides at the far edge.
    [panel, left, right] = [0, .90, -.14];
  } else {
    [panel, left, right] = [64, 0, 1];
  }
  return opposite ? [panel, right, left] : [panel, left, right];
}

// Use the actual visible cloth of each frame for placement. Never write
// alpha, the silhouette or dark seams. Tint only the linen, preserving
// the metal, dyed panels and leather. The player print goes on last.
export function dressFabric(data, base, width, height, step, look, pieces, print) {
  const { fabric: cloth, dir, tint, style, mirror } = look;
  const [offset, first, last] = shirtPanel(style, dir, mirror);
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
    const w = right - left + 1, h = bottom - top + 1;
    // Follow the waist under the shoulders when the body leans. Measure
    // below the swinging sleeves, like the editor's torso anchors.
    let sx = 0, n = 0;
    for (let y = top + Math.floor(h * .68); y < top + h * .91; y++) {
      for (let x = left; x <= right; x++) {
        if (base[(y * width + x) * 4 + 3] < 96) continue;
        sx += x - left + .5;
        n++;
      }
    }
    const lean = n ? Math.max(-.15, Math.min(.15, sx / n / w - .5)) : 0;
    for (let y = top; y <= bottom; ++y) {
      const v = (y - top + .5) / h;
      const shift = lean * Math.min(1, Math.max(0, (v - .25) / .55));
      for (let x = left; x <= right; ++x) {
        const p = (y * width + x) * 4;
        if (base[p+3] < 32 || base[p] < 43) continue;
        const across = (x - left + .5) / w;
        const u = first + (across - shift) * (last - first);
        const col = Math.min(63, Math.max(0, Math.floor(u * 64)));
        let k = 4 * (Math.floor(v * 64) * 192 + offset + col);
        if (!cloth[k+3]) continue;
        // A printed emblem moves with the chest as a single patch.
        if (style === 'bolt') k = boltPixel(cloth, k, across - lean * .5, v, dir, mirror, print);
        const rgb = k < 0 ? slate : cloth;
        if (k < 0) k = 0;
        const r = rgb[k], g = rgb[k+1], b = rgb[k+2];
        const neutral = Math.max(r,g,b) - Math.min(r,g,b) < 28;
        const dyed = style?.startsWith('shirts-') && tint && r+g+b > 115 && r+g+b < 605;
        const light = Math.min(1.17, base[p] / 194);
        for (let c = 0; c < 3; c++) {
          if (dyed) {
            const luma = .299*r + .587*g + .114*b;
            data[p+c] = light * (tint[c] * Math.min(1, luma/135) + Math.max(0, luma-135) * .55);
            continue;
          }
          const dye = neutral && tint && !style?.startsWith('shirts-') ? tint[c] / 223 : 1;
          data[p+c] = rgb[k+c] * light * dye;
        }
      }
    }
  }
}

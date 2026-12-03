/* ═══ v2.3.7121 (card LIT, PR 20): HOW SOFT A CARRIED BLADE IS, ONE PLACE ═══
 *
 * weaponSprites.js softens each carried blade once behind the loading screen
 * (v2.3.2927, the owner's "Try softening blade work now": down to twice the
 * body's detail and smoothly back up, on a canvas).  A phone that draws the
 * characters with the look program now draws the carried kit from 256-colour
 * twins with their shapes, lit (p256.js `lit-kit`), and colour numbers cannot
 * be softened on a canvas: so a blade's twin is baked from the SOFTENED blade
 * (tools/art/reduce256.mjs `soft`), and the page's softness and the twin's
 * are worked out here, by the same numbers.
 *
 * No imports (node reads it: reduce256.mjs, lit-kit-phone.test).
 */

/** v2.3.2927: twice the body's detail (picked by looking, mp-bladesoft) */
export const BLADE_DETAIL = 2;
/** ~0.9 world px per body display texel (2 x 0.421875 x 1.06) */
export const BODY_TEXEL_WORLD = 2 * 0.421875 * 1.06;

/** The scale a blade is resampled down to (and back up from), 0..1; 1 is
 *  untouched.  `e` its row of weaponSprites.js SHEETS (carryH, fitH, lenMul),
 *  `texH` its picture's height, `mul` the detail (BLADE_DETAIL). */
export function bladeSoftK(e, texH, mul) {
  const sheetH = ((e && e.fitH) || texH) / ((e && e.lenMul) || 1);
  return Math.min(1, ((e && e.carryH) / sheetH) / BODY_TEXEL_WORLD * (mul || BLADE_DETAIL));
}

/** The blades whose twins are baked softened, by file (under public/), and
 *  the row of weaponSprites.js SHEETS each is carried by (lit-kit-phone.test
 *  holds them to that table).  Sword1-256 is the sword's AND the bare
 *  greatsword's file (the sheathed or another player's carry, 36 px): its twin
 *  is softened as the sword's (26 px), the one a phone shows most. */
export const BLADE_TWIN_SOFT = Object.freeze({
  'sprites/weapons/swords/Sword1-256.webp': Object.freeze({ key: 'sword', carryH: 26 }),
  'sprites/weapons/swords/Bamboo-256.webp': Object.freeze({ key: 'sword:wood', carryH: 45 }),
  'sprites/weapons/swords/greatsword-south.webp': Object.freeze({ key: 'greatsword-south', carryH: 48, fitH: 200, lenMul: 1.2 }),
  'sprites/weapons/swords/greatsword-southwest.webp': Object.freeze({ key: 'greatsword-southwest', carryH: 48, fitH: 200, lenMul: 1.2 }),
  'sprites/weapons/swords/greatsword-east.webp': Object.freeze({ key: 'greatsword-east', carryH: 48, fitH: 200, lenMul: 1.2 }),
  'sprites/weapons/swords/greatsword-northeast.webp': Object.freeze({ key: 'greatsword-northeast', carryH: 48, fitH: 200, lenMul: 1.2 }),
  'sprites/weapons/swords/greatsword-north.webp': Object.freeze({ key: 'greatsword-north', carryH: 48, fitH: 200, lenMul: 1.2 }),
});

/** The page's soften (a canvas drawn down and smoothly back up, 'high' both
 *  ways) done on straight RGBA for the offline bake: an area average down to
 *  round(w k) x round(h k), then a bilinear read back up to w x h, both in
 *  premultiplied colour (as a canvas holds it).  Not the browser's exact
 *  filter (each browser's 'high' is its own; an iPhone's is WebKit's): the
 *  same detail, read by looking (mp-litlook kit-phone). */
export function softenRgba(w, h, d, k) {
  if (!(k > 0 && k < 1)) return d;
  const sw = Math.max(1, Math.round(w * k)), sh = Math.max(1, Math.round(h * k));
  const P = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3] / 255;
    P[i * 4] = d[i * 4] * a; P[i * 4 + 1] = d[i * 4 + 1] * a; P[i * 4 + 2] = d[i * 4 + 2] * a; P[i * 4 + 3] = d[i * 4 + 3];
  }
  /* down: each small texel the area-weighted mean of the source it covers */
  const S = new Float32Array(sw * sh * 4);
  const fx = w / sw, fy = h / sh;
  for (let y = 0; y < sh; y++) {
    const y0 = y * fy, y1 = y0 + fy;
    for (let x = 0; x < sw; x++) {
      const x0 = x * fx, x1 = x0 + fx;
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let sy = Math.floor(y0); sy < Math.min(h, Math.ceil(y1)); sy++) {
        const wy = Math.min(y1, sy + 1) - Math.max(y0, sy);
        for (let sx = Math.floor(x0); sx < Math.min(w, Math.ceil(x1)); sx++) {
          const wt = wy * (Math.min(x1, sx + 1) - Math.max(x0, sx));
          const o = (sy * w + sx) * 4;
          r += P[o] * wt; g += P[o + 1] * wt; b += P[o + 2] * wt; a += P[o + 3] * wt; n += wt;
        }
      }
      const o = (y * sw + x) * 4;
      S[o] = r / n; S[o + 1] = g / n; S[o + 2] = b / n; S[o + 3] = a / n;
    }
  }
  /* up: bilinear, texel centres on texel centres, edges held */
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = Math.min(sh - 1, Math.max(0, (y + 0.5) * sh / h - 0.5));
    const v0 = Math.floor(v), v1 = Math.min(sh - 1, v0 + 1), tv = v - v0;
    for (let x = 0; x < w; x++) {
      const u = Math.min(sw - 1, Math.max(0, (x + 0.5) * sw / w - 0.5));
      const u0 = Math.floor(u), u1 = Math.min(sw - 1, u0 + 1), tu = u - u0;
      const o = (y * w + x) * 4;
      const c = [0, 0, 0, 0];
      for (let ch = 0; ch < 4; ch++) {
        const top = S[(v0 * sw + u0) * 4 + ch] * (1 - tu) + S[(v0 * sw + u1) * 4 + ch] * tu;
        const bot = S[(v1 * sw + u0) * 4 + ch] * (1 - tu) + S[(v1 * sw + u1) * 4 + ch] * tu;
        c[ch] = top * (1 - tv) + bot * tv;
      }
      const a = c[3];
      out[o + 3] = Math.round(a);
      if (a > 0.5) { const m = 255 / a; out[o] = Math.min(255, Math.round(c[0] * m)); out[o + 1] = Math.min(255, Math.round(c[1] * m)); out[o + 2] = Math.min(255, Math.round(c[2] * m)); }
    }
  }
  return out;
}

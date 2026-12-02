/* === v2.3.6943: THE SHAPE PICTURE, MADE FROM THE ART ALONE (card OG part 23) ===

   Owner, 2026-12-02: "I want to convert my entire game to higher graphics
   using "lit 2d" where objects appear 3 dimensional through use of lighting
   and I don't know if I need to reprocess all of the game art".  The light
   table (index.html beside this) answers that by making every picture's
   shape at load, from the picture alone, so the owner sees whether automatic
   is good enough before any art is redone.

   PURE FUNCTIONS ON PIXEL ARRAYS: no page, no canvas, no WebGL, so a later
   offline bake (node) can import this file as it is.

   THE METHOD, two heights per pixel, kept apart so the page's sliders mix
   them live without redoing this work:
     1. ROUNDNESS, from the silhouette: the distance from each solid pixel to
        the nearest see-through one (an exact distance transform), turned
        into a pillow -- a quarter circle rising from the edge to the
        thickest part.  A thing bulges toward you like a cushion.
     2. DETAIL, from the picture's own light and dark: brightness minus its
        own blur (a high-pass), so a bright spot reads as raised and a dark
        crease as sunk, while a picture's overall dark side is not mistaken
        for a slope.
   Each height's slope (Sobel) is what lighting needs; the page stores the
   two slopes in one RGBA picture and adds them with the sliders' weights.
   The ground has no silhouette: detail only.

   Everything is in picture pixels.  Alpha at or over ALPHA_CUT counts as
   solid. */

export const ALPHA_CUT = 128;

/* Rec. 601 brightness, 0..1, of an RGBA array; see-through pixels read 0. */
export function luma(rgba, w, h) {
  const out = new Float32Array(w * h);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) / 255;
  }
  return out;
}

/* 1 for a solid pixel, 0 for a see-through one. */
export function solidMask(rgba, w, h, cut = ALPHA_CUT) {
  const m = new Uint8Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = rgba[i * 4 + 3] >= cut ? 1 : 0;
  return m;
}

/* One row of Felzenszwalb and Huttenlocher's exact squared distance transform. */
function edt1(f, n, d, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s;
    for (;;) {
      const r = v[k];
      s = ((f[q] + q * q) - (f[r] + r * r)) / (2 * q - 2 * r);
      if (s <= z[k]) { k--; if (k < 0) { k = 0; break; } } else break;
    }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    d[q] = (q - r) * (q - r) + f[r];
  }
}

/* Distance (picture px) from every solid pixel to the nearest see-through
   one; 0 on see-through pixels.  The picture's border counts as see-through,
   so a thing cut off at its frame's edge still rounds there. */
export function insideDistance(mask, w, h) {
  const INF = 1e12;
  const W = w + 2, H = h + 2;            /* a see-through border of one pixel */
  const g = new Float64Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const inside = x > 0 && y > 0 && x <= w && y <= h && mask[(y - 1) * w + (x - 1)];
      g[y * W + x] = inside ? INF : 0;
    }
  }
  const n = Math.max(W, H);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) f[y] = g[y * W + x];
    edt1(f, H, d, v, z);
    for (let y = 0; y < H; y++) g[y * W + x] = d[y];
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) f[x] = g[y * W + x];
    edt1(f, W, d, v, z);
    for (let x = 0; x < W; x++) g[y * W + x] = d[x];
  }
  const out = new Float32Array(w * h);
  let max = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dd = Math.sqrt(g[(y + 1) * W + (x + 1)]);
      out[y * w + x] = dd;
      if (dd > max) max = dd;
    }
  }
  out.max = max;
  return out;
}

/* The pillow: height rises as a quarter circle of radius R from the edge,
   flat on top past R.  R defaults to the thickest part, so the whole thing
   is one rounded body (a pole a cylinder, a bush a dome). */
export function pillowHeight(dist, w, h, R) {
  const r = Math.max(1, R || dist.max || 1);
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) {
    const t = Math.min(dist[i] / r, 1);
    out[i] = dist[i] > 0 ? r * Math.sqrt(1 - (1 - t) * (1 - t)) : 0;
  }
  return out;
}

/* A box blur of radius r (two passes, separable), counting only the
   pixels `weight` marks, so a thing's edge does not borrow the see-through
   black beside it.  weight may be null (every pixel counts). */
export function boxBlur(src, w, h, r, weight, wrap = false) {
  const tmp = new Float32Array(w * h), tw = new Float32Array(w * h);
  const out = new Float32Array(w * h), ow = new Float32Array(w * h);
  const wt = (i) => (weight ? weight[i] : 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0, c = 0;
      for (let k = -r; k <= r; k++) {
        let xx = x + k;
        if (wrap) xx = (xx + w) % w; else if (xx < 0 || xx >= w) continue;
        const i = y * w + xx, a = wt(i);
        s += src[i] * a; c += a;
      }
      tmp[y * w + x] = s; tw[y * w + x] = c;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0, c = 0;
      for (let k = -r; k <= r; k++) {
        let yy = y + k;
        if (wrap) yy = (yy + h) % h; else if (yy < 0 || yy >= h) continue;
        const i = yy * w + x;
        s += tmp[i]; c += tw[i];
      }
      out[y * w + x] = c > 0 ? s / c : 0;
      ow[y * w + x] = c;
    }
  }
  return out;
}

/* Detail height: brightness minus its blur, times `scale` picture px per
   unit of brightness.  Only solid pixels count (mask may be null). */
export function detailHeight(lum, w, h, mask, { radius = 3, scale = 12, wrap = false } = {}) {
  const blur = boxBlur(lum, w, h, radius, mask, wrap);
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = mask && !mask[i] ? 0 : (lum[i] - blur[i]) * scale;
  return out;
}

/* Slope of a height (Sobel, per picture px).  Outside the mask is height 0
   for the pillow (its edge falls away) and the pixel's own height for the
   detail (so a thing's edge is not an invented cliff): pass edgeHold. */
export function slopes(height, w, h, { mask = null, edgeHold = false, wrap = false } = {}) {
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (mask && !mask[i]) continue;
      const at = (dx, dy) => {
        let xx = x + dx, yy = y + dy;
        if (wrap) { xx = (xx + w) % w; yy = (yy + h) % h; }
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) return edgeHold ? height[i] : 0;
        const j = yy * w + xx;
        if (mask && !mask[j]) return edgeHold ? height[i] : 0;
        return height[j];
      };
      const a = at(-1, -1), b = at(0, -1), c = at(1, -1);
      const d = at(-1, 0), f = at(1, 0);
      const g = at(-1, 1), k = at(0, 1), l = at(1, 1);
      gx[i] = ((c + 2 * f + l) - (a + 2 * d + g)) / 8;
      gy[i] = ((g + 2 * k + l) - (a + 2 * b + c)) / 8;
    }
  }
  return { gx, gy };
}

/* A slope fits a byte as atan(g) / (pi/2): fine near flat, still finite at
   a cliff.  The page's shader undoes it with tan(). */
export function encodeSlope(g) {
  return Math.max(0, Math.min(255, Math.round((Math.atan(g) / (Math.PI / 2) * 0.5 + 0.5) * 255)));
}

/* THE ONE CALL.  rgba: a picture's pixels (Uint8ClampedArray, w*h*4).
   Returns an RGBA byte array: R,G the roundness slope (x, y), B,A the detail
   slope (x, y), each through encodeSlope.  ground: no silhouette (detail
   only, and the picture tiles, so its edges wrap). */
export function makeShape(rgba, w, h, { ground = false, detailRadius = 3, detailScale = 12 } = {}) {
  const lum = luma(rgba, w, h);
  const out = new Uint8Array(w * h * 4);
  let rs = null;
  let mask = null;
  if (!ground) {
    mask = solidMask(rgba, w, h);
    const dist = insideDistance(mask, w, h);
    const pil = pillowHeight(dist, w, h);
    rs = slopes(pil, w, h, { mask });
  }
  const det = detailHeight(lum, w, h, mask, { radius: detailRadius, scale: detailScale, wrap: ground });
  const ds = slopes(det, w, h, { mask, edgeHold: true, wrap: ground });
  const flat = encodeSlope(0);
  for (let i = 0, p = 0; i < w * h; i++, p += 4) {
    out[p] = rs ? encodeSlope(rs.gx[i]) : flat;
    out[p + 1] = rs ? encodeSlope(rs.gy[i]) : flat;
    out[p + 2] = encodeSlope(ds.gx[i]);
    out[p + 3] = encodeSlope(ds.gy[i]);
  }
  return out;
}

/* For a later bake that wants a classic shape picture: one normal per pixel
   from the two slopes and the two weights, as 0..255 RGB (x right, y UP as
   the usual shape pictures have it, z toward you). */
export function normalsFrom(shape, w, h, roundness = 0.7, detail = 0.5) {
  const out = new Uint8Array(w * h * 4);
  const dec = (b) => Math.tan((b / 255 - 0.5) * 2 * (Math.PI / 2) * 0.999);
  for (let p = 0; p < out.length; p += 4) {
    const gx = roundness * dec(shape[p]) + detail * dec(shape[p + 2]);
    const gy = roundness * dec(shape[p + 1]) + detail * dec(shape[p + 3]);
    const n = Math.hypot(gx, gy, 1);
    out[p] = Math.round((-gx / n * 0.5 + 0.5) * 255);
    out[p + 1] = Math.round((gy / n * 0.5 + 0.5) * 255);   /* facing up (height rising downward) is green */
    out[p + 2] = Math.round((1 / n * 0.5 + 0.5) * 255);
    out[p + 3] = 255;
  }
  return out;
}

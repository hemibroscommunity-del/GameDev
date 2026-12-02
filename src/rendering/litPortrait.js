/* ═══ v2.3.6967: THE PORTRAITS LIT AS THE BRO IS IN THE WORLD (card LIT, PR 8) ═══
 *
 * The owner, 2026-12-02, on an iPhone (docs/design/owner-2026-12-02-lit-bro/
 * IMG_3501.png): "I don't see lit 2d effect on my bro character yet and the
 * lit effect also needs to apply to the portraits."
 *
 * Every portrait of a character -- the head beside the bars, the Bro button,
 * the Bro window's figure, the creator, the inspect card, the friends and the
 * ranks -- is ONE compositor's picture (characterPortrait.js
 * drawCharacterPortrait: 2D canvases, no Pixi program), so the light is put
 * on there, once, on the finished figure, and every caller gets it.
 *
 * THE SAME LOOK AS THE WORLD'S, BY DAY:
 *   - the light's numbers and its rule are litShape.js's, imported, never
 *     copied: the sun (LIT.SUN, from the upper left), the bands
 *     (st = clamp(floor(d x BAND_K + 0.5), -2, 1), x (1 + LIFT) lit,
 *     x (1 - SINK) / (1 - 2 SINK) shaded) and the slope with no staircase
 *     (slope9).  So a strength LIT part 7 tunes moves the portraits with it.
 *     The sun alone at full weight: never night's tint, never a lamp;
 *   - the SHAPE is the bake's rule for a character (tools/art/shape-bake.mjs
 *     lookShapeOf), made from the finished figure's own silhouette: a dome
 *     from the edge (RISE x R x a quarter circle, R the figure's widest),
 *     the art's own light and dark as fine relief (GRAIN, not on the
 *     brightest), averaged into a byte a 4 x 4 block of the figure's art
 *     pixels.  The bake shapes a layer worn over the body by the body and
 *     the layer together (the tee, the armour); the portrait's one
 *     silhouette is that union for every layer: the hair, the hat, the fur,
 *     the cape and the weapon included (the world shapes the hair, hats and
 *     weapons by their own: the FLAG in docs/plan/census/LIT-8.md);
 *   - the grid is the figure's ART pixels (a stand sheet's display texel:
 *     two of the 256 frame's), wherever the portrait's zoom and scale put
 *     them, so a band's edge falls where the world's would.
 *
 * NOTHING LOADED, NOTHING KEPT: the shape is made from the picture itself
 * (no file, so nothing to preload: PRELOADING IS LAW has nothing to hold),
 * on the compositor's own offscreen canvas (no canvas made: the memory law's
 * canvas rule has nothing new), the arrays let go when the draw ends.
 *
 * THE THREAD: five steps (the canvas read, the grid, the shape, the colours,
 * the canvas written), each a piece of the compositor's own slicing
 * (`_turn`: in play a frame is let in between); the shape over the figure's
 * box only.
 * Measured in docs/plan/census/LIT-8.md.
 *
 * THE SWITCHES: `?lit=0` (the world flat) gives today's flat portraits
 * exactly: no read, no write.  `?litportrait=0` the portraits alone flat.
 * Lit on every device, a computer and a software chip too: the canvas work
 * asks nothing of the graphics chip.
 *
 * Pure but for the switches: node tests it (server/test/lit-portrait.test.mjs).
 * Probe: window.__btLitPortrait().
 */
import { LIT, slope9 } from './litShape.js';
import { sw, swValue } from '../game/switches.js';

/* The bake's numbers for a character's shape (shape-bake.mjs LOOK_SHAPE, and
   SHAPE.CELL / GRAIN_R): held equal to the bake's by lit-portrait.test §1, so
   a re-tuned bake fails the suite until these follow (the bake is a node tool
   that reads files: the page cannot import it). */
export const PORTRAIT_SHAPE = Object.freeze({
  RISE: 0.5, GRAIN: 1, GLOW: 0.62, R_MIN: 5, R_MAX: 24,
  CELL: 4, GRAIN_R: 6,
});

/* ── the switch ── */
/** {on, by}: lit unless `?lit=0` or `?litportrait=0`.  Pure for given values. */
export function litPortraitChoice(litV = swValue('lit'), off = sw('litportrait')) {
  if (litV === '0') return { on: false, by: 'lit' };
  if (off) return { on: false, by: 'litportrait' };
  return { on: true, by: 'default' };
}
let _choice = null;
let _force = null;   /* QA only (characterPortrait.js __btLitPortraitAB): true / false for one draw, null the page's choice */
export function litPortraitOn() {
  if (_force !== null) return _force;
  if (!_choice) _choice = litPortraitChoice();
  return _choice.on;
}
/** QA only: the next draws lit (true), flat (false), or as the page chose (null). */
export function litPortraitForce(v) { _force = v === true || v === false ? v : null; }

/* ── the light: litShape.js's sun and bands ── */
const _sun = (() => { const v = LIT.SUN, l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })();
/** The program's litShade by day (the sun alone at weight 1, no lamp), in
 *  JS: (gx, gy) the height's slope in art px a px, the picture's own way
 *  (x right, y DOWN); the multiplier of the colour.  An upright picture's
 *  screen slope is (gx, -gy) (litShade's gs for a sprite drawn unflipped). */
export function bandOf(gx, gy) {
  const nx = -gx, ny = gy, nz = 1;
  const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
  const d = (nx * _sun[0] + ny * _sun[1] + nz * _sun[2]) / l - _sun[2];
  const st = Math.max(-2, Math.min(1, Math.floor(d * LIT.BAND_K + 0.5)));
  return 1 + st * (st > 0 ? LIT.LIFT : LIT.SINK);
}

/* ── the shape: the bake's own steps (shape-bake.mjs dt1, distanceOf,
   boxBlur; lit-portrait.test §1 holds them to the bake's on the same mask) ── */
function dt1(f, n, d, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s;
    for (;;) {
      const p = v[k];
      s = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p);
      if (s <= z[k]) { k--; if (k < 0) { k = 0; break; } } else break;
    }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const p = v[k];
    d[q] = (q - p) * (q - p) + f[p];
  }
}
export function distanceOf(mask, w, h) {
  const BIG = 1e12;
  const W = w + 2, H = h + 2;
  const g = new Float64Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const inside = x > 0 && y > 0 && x <= w && y <= h && mask[(y - 1) * w + (x - 1)];
    g[y * W + x] = inside ? BIG : 0;
  }
  const n = Math.max(W, H);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) f[y] = g[y * W + x];
    dt1(f, H, d, v, z);
    for (let y = 0; y < H; y++) g[y * W + x] = d[y];
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) f[x] = g[y * W + x];
    dt1(f, W, d, v, z);
    for (let x = 0; x < W; x++) g[y * W + x] = d[x];
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = Math.sqrt(g[(y + 1) * W + (x + 1)]);
  return out;
}
export function boxBlur(a, w, h, r) {
  const S = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) { row += a[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row; }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    const s = S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0];
    out[y * w + x] = s / ((x1 - x0) * (y1 - y0));
  }
  return out;
}

/* ═══ THE THREE STEPS ═══ */

/** 1. READ: the picture (`data` RGBA, straight alpha, W x H canvas px) as a
 *  grid of the figure's art pixels, `P` canvas px each (a fraction is fine):
 *  each cell's mean alpha (0..1) and its alpha-weighted brightness (0..1).
 *  In three parts so the compositor can read it a band of rows at a time
 *  (portraitGridRows between portraitGridStart and portraitGridEnd). */
export function portraitGridStart(W, H, P) {
  const p = Math.max(1, +P || 1);
  const gw = Math.max(1, Math.ceil(W / p)), gh = Math.max(1, Math.ceil(H / p));
  const colOf = new Int32Array(W);
  for (let x = 0; x < W; x++) colOf[x] = Math.min(gw - 1, Math.floor(x / p));
  return { gw, gh, p, colOf, alpha: new Float32Array(gw * gh), lum: new Float32Array(gw * gh), n: new Float32Array(gw * gh) };
}
export function portraitGridRows(grid, data, W, y0, y1) {
  const { gw, gh, p, colOf, alpha: a, lum: l, n } = grid;
  for (let y = y0; y < y1; y++) {
    const row = Math.min(gh - 1, Math.floor(y / p)) * gw;
    let i = y * W * 4;
    for (let x = 0; x < W; x++, i += 4) {
      const c = row + colOf[x];
      n[c]++;
      const al = data[i + 3];
      if (!al) continue;
      a[c] += al;
      l[c] += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * al;
    }
  }
}
export function portraitGridEnd(grid) {
  const { alpha: a, lum: l, n } = grid;
  for (let c = 0; c < a.length; c++) {
    l[c] = a[c] > 0 ? l[c] / a[c] / 255 : 0;
    a[c] = n[c] > 0 ? a[c] / n[c] / 255 : 0;
  }
  grid.n = null;
  return grid;
}
export function portraitGrid(data, W, H, P) {
  const g = portraitGridStart(W, H, P);
  portraitGridRows(g, data, W, 0, H);
  return portraitGridEnd(g);
}
/** Rows a band of the read and of the write, for a picture `W` px wide: a
 *  256 portrait in one, the Bro window's 3x figure in nine. */
export function portraitBandRows(W) { return Math.max(16, Math.floor(65536 / Math.max(1, W))); }

/** 2. SHAPE: the bake's height for a character over the grid, its bytes a
 *  4 x 4 block, and each cell's multiplier by the sun (Float32Array, 1 =
 *  its own colour).  `stats` (optional) gets the radius and the count of
 *  cells in each band. */
export function portraitBands(grid, stats) {
  const { alpha: A0 } = grid;
  const K = PORTRAIT_SHAPE, C = K.CELL;
  /* only the figure's box, a block of clear round it and its corner on the
     whole grid's blocks: the same heights, slopes and bands as over the whole
     grid (all that is cut is clear: no distance, no grain, a zero block),
     a third of the cells for a standing figure */
  let x0 = grid.gw, y0 = grid.gh, x1 = -1, y1 = -1;
  for (let y = 0; y < grid.gh; y++) for (let x = 0; x < grid.gw; x++) {
    if (!(A0[y * grid.gw + x] > 0)) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const kAll = new Float32Array(grid.gw * grid.gh).fill(1);
  if (x1 < 0) { if (stats) { stats.R = 0; stats.cells = 0; stats.lit = stats.shade = stats.deep = 0; } return kAll; }
  const ox = Math.max(0, (Math.floor(x0 / C) - 1) * C), oy = Math.max(0, (Math.floor(y0 / C) - 1) * C);
  const gw = Math.min(grid.gw, (Math.floor(x1 / C) + 2) * C) - ox, gh = Math.min(grid.gh, (Math.floor(y1 / C) + 2) * C) - oy;
  const N = gw * gh;
  const alpha = new Float32Array(N), lum = new Float32Array(N);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const s = (y + oy) * grid.gw + x + ox;
    alpha[y * gw + x] = A0[s]; lum[y * gw + x] = grid.lum[s];
  }
  const mask = new Uint8Array(N);
  for (let c = 0; c < N; c++) if (alpha[c] >= 0.5) mask[c] = 1;
  const dist = distanceOf(mask, gw, gh);
  let most = 0;
  for (let c = 0; c < N; c++) if (dist[c] > most) most = dist[c];
  const R = Math.max(K.R_MIN, Math.min(K.R_MAX, most));
  /* the figure's own light and dark, its neighbourhood's mean (solid cells only) */
  const lm = new Float32Array(N), own = new Float32Array(N);
  for (let c = 0; c < N; c++) if (mask[c]) { lm[c] = lum[c]; own[c] = 1; }
  const bl = boxBlur(lm, gw, gh, K.GRAIN_R), bm = boxBlur(own, gw, gh, K.GRAIN_R);
  const field = new Float32Array(N);
  for (let c = 0; c < N; c++) {
    if (!mask[c]) continue;
    const t = Math.min(1, dist[c] / R);
    let hh = K.RISE * R * Math.sqrt(1 - (1 - t) * (1 - t));
    const L0 = lm[c], mean = bm[c] > 0 ? bl[c] / bm[c] : L0;
    if (L0 < K.GLOW) hh += K.GRAIN * (L0 - mean) * Math.min(1, dist[c] / 3);
    field[c] = Math.max(0, hh);
  }
  /* a byte a block, as the world's shape is stored (litLayout.js) */
  const qw = Math.ceil(gw / C), qh = Math.ceil(gh / C);
  const q = new Uint8Array(qw * qh);
  for (let qy = 0; qy < qh; qy++) for (let qx = 0; qx < qw; qx++) {
    let s = 0;
    for (let y = qy * C; y < qy * C + C && y < gh; y++) for (let x = qx * C; x < qx * C + C && x < gw; x++) s += field[y * gw + x];
    q[qy * qw + qx] = Math.max(0, Math.min(255, Math.round((s / (C * C)) * LIT.UNIT)));
  }
  /* each cell's slope, read as the program reads it (litGrad: the 3 x 3
     blocks round the nearest block's middle, slope9), and its band */
  const k = new Float32Array(N).fill(1);
  const nine = new Float64Array(9), tt = [0, 0];
  const toPx = 1 / LIT.UNIT / C;
  let lit = 0, sh1 = 0, sh2 = 0;
  for (let cy = 0; cy < gh; cy++) {
    const py = (cy + 0.5) / C - 0.5, by = Math.floor(py + 0.5);
    for (let cx = 0; cx < gw; cx++) {
      const c = cy * gw + cx;
      if (!(alpha[c] > 0)) continue;
      const px = (cx + 0.5) / C - 0.5, bx = Math.floor(px + 0.5);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const X = Math.max(0, Math.min(qw - 1, bx + i - 1)), Y = Math.max(0, Math.min(qh - 1, by + j - 1));
        nine[j * 3 + i] = q[Y * qw + X];
      }
      tt[0] = px - bx; tt[1] = py - by;
      const g = slope9(nine, tt);
      const m = bandOf(g[0] * toPx, g[1] * toPx);
      k[c] = m;
      if (m > 1) lit++; else if (m < 1 - LIT.SINK * 1.5) sh2++; else if (m < 1) sh1++;
    }
  }
  for (let y = 0; y < gh; y++) kAll.set(k.subarray(y * gw, y * gw + gw), (y + oy) * grid.gw + ox);
  if (stats) { stats.R = +R.toFixed(2); stats.cells = N; stats.lit = lit; stats.shade = sh1; stats.deep = sh2; }
  return kAll;
}

/** 3. WRITE: each pixel's colour times its cell's multiplier (alpha never
 *  changed: the world's rule), rows y0..y1 (all by default); the count of
 *  pixels changed. */
export function portraitApply(data, W, H, grid, k, y0 = 0, y1 = H) {
  const { gw, gh, p, colOf } = grid;
  let changed = 0;
  for (let y = y0; y < y1; y++) {
    const row = Math.min(gh - 1, Math.floor(y / p)) * gw;
    let i = y * W * 4;
    for (let x = 0; x < W; x++, i += 4) {
      if (!data[i + 3]) continue;
      const m = k[row + colOf[x]];
      if (m === 1) continue;
      data[i] = Math.min(255, Math.round(data[i] * m));
      data[i + 1] = Math.min(255, Math.round(data[i + 1] * m));
      data[i + 2] = Math.min(255, Math.round(data[i + 2] * m));
      changed++;
    }
  }
  return changed;
}

/** The three in one go (the tests; a caller with no slicing). */
export function lightPortrait(data, W, H, P, stats) {
  const g = portraitGrid(data, W, H, P);
  const k = portraitBands(g, stats);
  return portraitApply(data, W, H, g, k);
}

/* ── the probe's numbers (characterPortrait.js writes them) ── */
/* in play (the compositor's slicing on): worstMs the longest step, worst
   each step's longest, over the steps over the thread's 12 ms line; out of
   play (behind a loading screen, drawn in one go): worstAway */
const STEPS = Object.keys({ get: 0, grid: 0, shape: 0, apply: 0, put: 0 });   /* grid and apply: the longest band of rows */
const _stats = { draws: 0, skipped: 0, worstMs: 0, worst: Object.fromEntries(STEPS.map((k) => [k, 0])), over: 0, worstAway: 0, last: null };
export function notePortraitLit(ms, info, inPlay) {
  _stats.draws++;
  const r = {};
  for (const k of STEPS) {
    const v = r[k] = +(ms[k] || 0).toFixed(2);
    if (!inPlay) { if (v > _stats.worstAway) _stats.worstAway = v; continue; }
    if (v > _stats.worst[k]) _stats.worst[k] = v;
    if (v > _stats.worstMs) _stats.worstMs = v;
    if (v > 12) _stats.over++;
  }
  _stats.last = { ...info, inPlay: !!inPlay, ms: r };
}
export function notePortraitFlat() { _stats.skipped++; }
if (typeof window !== 'undefined') {
  window.__btLitPortrait = () => ({ on: litPortraitOn(), by: (_choice || litPortraitChoice()).by, ..._stats, worst: { ..._stats.worst } });
}

/* ═══ v2.3.6948: THE OWNER'S TRAY (card OG part 28) ═══
 *
 * The owner, about 11:00 UTC 2026-12-02, with two pictures: "Use these two
 * controller silhouettes for normal and extended version."  Kept byte for
 * byte in docs/design/owner-2026-12-02-controller-tray/ (never shipped):
 *   tray-2  the NORMAL controller: the shorter right panel, its top row
 *           close under the rim (about 3.07 as wide as tall);
 *   tray-1  the EXTENDED one: the right panel taller, empty leather over
 *           its top row (about 2.5 as wide as tall): what the code calls
 *           the TIER (padSkin.js specialLayout), the right lobe drawn
 *           `rise` px taller while Whirlwind or Shield Bash shows.
 * Each is one stitched-leather tray with its wells PAINTED in: the stick's
 * big one, three on the rail, three over two on the right panel.  The two
 * paint their wells in different places (the stick's well 2.05 a small
 * well's size in one, 2.24 in the other; the big pair 330 apart in one, 352
 * in the other), and neither where the game's buttons are (padSkin.js
 * REF_SLOTS: the owner's layout of 2026-11-25, its touch boxes held by
 * pad-skin.test).  So the plate is the tray with its wells LIFTED OUT and
 * the leather laid back over them (repaint), bent into the reference's 920 x
 * 280 like part 21's plate (bend), and ONE well, the tray's own, is cut out
 * whole (`well`) and drawn under every button by PadHousings.jsx: a well
 * always exactly under its button, at every width, round.  The extended
 * state is the same plate's right lobe drawn taller (the tier's band of
 * plain leather stretched: tray-1's shape), so nothing under a button moves
 * or flashes when the tier comes; tray-1 lends the leather that fills the
 * lifted wells (DONOR: its plain band over the top row).
 */
export const TRAY_DIR = 'docs/design/owner-2026-12-02-controller-tray';
export const TRAY_NORMAL = 'tray-2-second-sent.png';
export const TRAY_TALL = 'tray-1-first-sent.png';
/* tray-2's painted wells: [centre x, centre y, the ring's outer radius],
   read off the light of their rims (each ring's box: its middle and half
   its height, the lip under each ring a little taller than wide); the
   stick's by its width (its shadow longer) */
export const TRAY_WELLS = Object.freeze([
  [265, 483, 165],
  [612.5, 576.5, 76.5], [809, 576.5, 76.5], [1008, 576.5, 76.5],
  [1304, 294.5, 74], [1495, 294.5, 74], [1688, 294.5, 74],
  [1293, 523.5, 131.5], [1645, 523.5, 131.5],
]);
/* THE WELL cut whole: the attack's (the right big one), [centre x, centre
   y, half its side].  Its ring's outside is 130 px from the centre, its
   hole 116 to 122 (the lip under it a little lower): a button's face covers
   the hole and the ring's inner half (FACE_R), so the piece is drawn
   WELL_K a face's size and its ring shows WELL_RING round the face */
export const WELL_CUT = Object.freeze([1646, 524, 132]);
const RING_R = 130, FACE_R = 123;
export const WELL_K = Math.round(WELL_CUT[2] / FACE_R * 1000) / 1000;
export const WELL_RING = Math.round(RING_R / FACE_R * 1000) / 1000;
/* drawn at most about 70 CSS px (the big wells, WELL_K over 65) at 2 px a
   CSS px; Attack grown (bigHud) is drawn bigger, a little soft */
export const WELL_PX = 144;
/* tray-1's plain leather over its top row: [x, y, w, h] */
const DONOR = [1130, 185, 550, 70];
/* the leather free to repaint: this far in from the tray's edge (its rolled
   rim and the groove inside it are about 44 px; the stitch a few more) */
const FREE_IN = 50, FREE_SOFT = 4;
/* THE BEND, [reference, the picture's]: across, the rim's 33 px on 16, the
   stick's well centre on the stick's (118), the rail's flat from 520 to 1025 inside the cuts'
   flat (255 to 505; the right lobe starts at 500: a stretched rail never
   smears the shoulder's foot), the right panel 0.486 of the picture.
   Down, two ways: the stick's lobe stands lower in the owner's tray than the
   game's stick (its base is 178 of the reference, the lobe's inside 170 at
   one scale), so the LEFT (lobe and rail) is drawn 0.545 a px from the
   lobe's top to the stick's centre, its inside's top on the reference's
   67 (the stick's base reaches 70); the
   RIGHT panel's top part 0.431 (a little squat) down to the rail's top,
   where the two agree, and both the same under it */
export const TRAY_X = Object.freeze([[0, 39], [16, 72], [118, 265], [255, 520], [505, 1030], [920, 1884]]);
export const TRAY_Y_LEFT = Object.freeze([[0, 126], [44, 273], [67, 316], [159, 483], [260, 684], [280, 731]]);
const SPLIT_X = 1010, RAIL_TOP = 440;
function lerpKnots(K, v, from, to) {
  if (v <= K[0][from]) return K[0][to] + (v - K[0][from]) * (K[1][to] - K[0][to]) / (K[1][from] - K[0][from]);
  for (let i = 1; i < K.length; i++) {
    if (v <= K[i][from] || i === K.length - 1) {
      const a = K[i - 1], b = K[i];
      return a[to] + (v - a[from]) * (b[to] - a[to]) / (b[from] - a[from]);
    }
  }
  return v;
}
const railRef = lerpKnots(TRAY_Y_LEFT, RAIL_TOP, 1, 0);
export const TRAY_Y_RIGHT = Object.freeze([[0, 126], [railRef, RAIL_TOP]].concat(TRAY_Y_LEFT.filter((k) => k[1] > RAIL_TOP)));
const xPic = (rx) => lerpKnots(TRAY_X, rx, 0, 1);
const xRef = (px) => lerpKnots(TRAY_X, px, 1, 0);
const yKnots = (px) => (px < SPLIT_X ? TRAY_Y_LEFT : TRAY_Y_RIGHT);
const yPic = (K, ry) => lerpKnots(K, ry, 0, 1);
const yRef = (K, py) => lerpKnots(K, py, 1, 0);

/** px from the tray's edge (outside it: 0), a two-pass chamfer */
function edgeDistance(pic) {
  const { w, h, d } = pic, D = new Float32Array(w * h), BIG = 1e6, R2 = Math.SQRT2;
  for (let p = 0; p < w * h; p++) D[p] = d[p * 4 + 3] < 128 ? 0 : BIG;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (!D[p]) continue;
    let v = D[p];
    if (x > 0) v = Math.min(v, D[p - 1] + 1);
    if (y > 0) { v = Math.min(v, D[p - w] + 1); if (x > 0) v = Math.min(v, D[p - w - 1] + R2); if (x < w - 1) v = Math.min(v, D[p - w + 1] + R2); }
    D[p] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const p = y * w + x;
    if (!D[p]) continue;
    let v = D[p];
    if (x < w - 1) v = Math.min(v, D[p + 1] + 1);
    if (y < h - 1) { v = Math.min(v, D[p + w] + 1); if (x < w - 1) v = Math.min(v, D[p + w + 1] + R2); if (x > 0) v = Math.min(v, D[p + w - 1] + R2); }
    D[p] = v;
  }
  return D;
}

/** the donor leather's grain: the picture less its own blur (box, `r` px),
 *  grey (one number a px: the leather is near neutral) */
function grain(src, [x0, y0, w, h], r) {
  const L = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y0 + y) * src.w + x0 + x) * 4;
    L[y * w + x] = (src.d[i] + src.d[i + 1] + src.d[i + 2]) / 3;
  }
  const G = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let v = Math.max(0, y - r); v <= Math.min(h - 1, y + r); v++) for (let u = Math.max(0, x - r); u <= Math.min(w - 1, x + r); u++) { s += L[v * w + u]; n++; }
    G[y * w + x] = L[y * w + x] - s / n;
  }
  return { w, h, g: G };
}
const mirror = (v, n) => { const m = ((v % (2 * n)) + 2 * n) % (2 * n); return m < n ? m : 2 * n - 1 - m; };

/** the tray with its painted wells lifted out (all but the stick's: the
 *  bend lays it on the stick's own well, the stick's base drawn over it):
 *  each well's disc (its ring, the shadow under it, a margin) repainted as
 *  the leather's light round it (a membrane: the disc's edge held to the
 *  blurred leather outside it, smoothed in on a coarse grid) plus the
 *  donor's grain; the disc's last FEATHER px blended into what was there.
 *  Every disc sits FREE_IN in from the rim (checked: a throw). */
export function repaint(src, donorPic) {
  const { w, h } = src, d = new Uint8Array(src.d), D = edgeDistance(src);
  const tex = grain(donorPic, DONOR, 10);
  const MARGIN = 12, FEATHER = 8, SHADOW = 4, F = 3, CLAMP = 14;
  const discs = TRAY_WELLS.slice(1).map(([cx, cy, r]) => [cx, cy + SHADOW / 2, r + MARGIN + SHADOW / 2]);
  const inDisc = (x, y, grow) => discs.some(([cx, cy, R]) => (x - cx) ** 2 + (y - cy) ** 2 < (R + grow) ** 2);
  /* the leather outside every disc, blurred (box 4): the membrane's edge */
  const lum = (x, y, c) => {
    let s = 0, n = 0;
    for (let v = y - 4; v <= y + 4; v++) for (let u = x - 4; u <= x + 4; u++) {
      if (u < 0 || v < 0 || u >= w || v >= h || inDisc(u, v, 0) || src.d[(v * w + u) * 4 + 3] < 250) continue;
      s += src.d[(v * w + u) * 4 + c]; n++;
    }
    return n ? s / n : null;
  };
  discs.forEach(([cx, cy, R], k) => {
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      if (Math.hypot(x - cx, y - cy) <= R && D[y * w + x] < FREE_IN - 3) throw new Error('cut-padart: well ' + (k + 1) + ' reaches the rim at ' + x + ',' + y);
    }
    /* the coarse grid over the disc and a border of cells round it */
    const gx0 = Math.floor((cx - R) / F) - 3, gy0 = Math.floor((cy - R) / F) - 3, n = Math.ceil(2 * R / F) + 7;
    const fields = [0, 1, 2].map((c) => {
      const G = new Float32Array(n * n), fixed = new Uint8Array(n * n);
      let sum = 0, cnt = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = (gx0 + i) * F + F / 2, y = (gy0 + j) * F + F / 2;
        if (inDisc(x, y, 0)) continue;
        const v = lum(Math.round(x), Math.round(y), c);
        if (v != null) { G[j * n + i] = v; fixed[j * n + i] = 1; sum += v; cnt++; }
      }
      const mean = cnt ? sum / cnt : 40;
      for (let p = 0; p < n * n; p++) if (!fixed[p]) G[p] = mean;
      for (let it = 0; it < 2500; it++) {
        for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
          const p = j * n + i;
          if (!fixed[p]) G[p] = (G[p - 1] + G[p + 1] + G[p - n] + G[p + n]) / 4;
        }
      }
      return G;
    });
    const at = (G, x, y) => {
      const fx = x / F - 0.5 - gx0, fy = y / F - 0.5 - gy0;
      const i = Math.max(0, Math.min(n - 2, Math.floor(fx))), j = Math.max(0, Math.min(n - 2, Math.floor(fy)));
      const u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fy - j));
      return (G[j * n + i] * (1 - u) + G[j * n + i + 1] * u) * (1 - v) + (G[(j + 1) * n + i] * (1 - u) + G[(j + 1) * n + i + 1] * u) * v;
    };
    const ox = 37 * k, oy = 53 * k;
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const q = Math.hypot(x - cx, y - cy);
      if (q > R) continue;
      const t = Math.max(0, Math.min(1, (R - q) / FEATHER));
      const g = Math.max(-CLAMP, Math.min(CLAMP, tex.g[mirror(y + oy, tex.h) * tex.w + mirror(x + ox, tex.w)]));
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const v = at(fields[c], x, y) + g;
        d[i + c] = Math.round(d[i + c] * (1 - t) + Math.max(0, Math.min(255, v)) * t);
      }
    }
  });
  return { w, h, d, dist: D };
}

/** THE BEND: the repainted tray into W x H (the reference's 920 x 280 at
 *  W / 920 a px), each output px the area of the picture it covers */
export function bend(src, W, H) {
  const out = new Uint8Array(W * H * 4), kx = W / 920, ky = H / 280;
  for (let X = 0; X < W; X++) {
    const fx0 = Math.max(0, xPic(X / kx)), fx1 = Math.min(src.w, xPic((X + 1) / kx));
    const K = yKnots((fx0 + fx1) / 2);
    for (let Y = 0; Y < H; Y++) {
      const fy0 = Math.max(0, yPic(K, Y / ky)), fy1 = Math.min(src.h, yPic(K, (Y + 1) / ky));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = Math.floor(fy0); y < Math.ceil(fy1); y++) {
        const wy = Math.min(fy1, y + 1) - Math.max(fy0, y);
        for (let x = Math.floor(fx0); x < Math.ceil(fx1); x++) {
          const wx = Math.min(fx1, x + 1) - Math.max(fx0, x), k = wx * wy, i = (y * src.w + x) * 4, al = src.d[i + 3] / 255;
          r += src.d[i] * al * k; g += src.d[i + 1] * al * k; b += src.d[i + 2] * al * k; a += al * k; n += k;
        }
      }
      const o = (Y * W + X) * 4, A = n > 0 ? a / n : 0;
      if (a > 0) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); }
      out[o + 3] = Math.round(A * 255);
    }
  }
  return { w: W, h: H, d: out };
}

/** the plate's inside in the reference's units (cut-pad.mjs inside()'s
 *  shape: padSkin.js insideShell reads it), measured on the picture before
 *  the bend (the leather FREE_IN - FREE_SOFT in from the edge: the groove's
 *  inner side) and carried through it */
export function trayInside(dist, w, h, step) {
  const IN = FREE_IN - FREE_SOFT;
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && dist[y * w + Math.round(x)] >= IN;
  const r1 = (v) => Math.round(v * 10) / 10;
  const top = [];
  for (let rx = 0; rx <= 920; rx += step) {
    const px = Math.round(xPic(rx)), K = yKnots(px);
    let y = 0;
    while (y < h && !at(px, y)) y++;
    top.push(y >= h ? null : r1(yRef(K, y)));
  }
  /* left and right at the rows of the circles that reach them (insideShell
     holds every circle to one line each side): the stick's centre (159)
     and Attack's (183); cut-pad's rail row (0.8 of the height) is under
     the owner's round lobe, which curls in there */
  const rowAt = (K, ry) => Math.round(yPic(K, ry));
  let L = 0; const yl = rowAt(TRAY_Y_LEFT, 159);
  while (L < w && !at(L, yl)) L++;
  let R = w - 1; const yr = rowAt(TRAY_Y_RIGHT, 183);
  while (R >= 0 && !at(R, yr)) R--;
  const mid = Math.round(xPic(460));
  let B = h - 1;
  while (B >= 0 && !at(mid, B)) B--;
  const left = r1(xRef(L)), right = r1(920 - xRef(R));
  for (let i = 0; i < top.length; i++) if (i * step < left || i * step > 920 - right) top[i] = null;
  return { step, top, left, right, bottom: r1(280 - yRef(yKnots(mid), B)) };
}

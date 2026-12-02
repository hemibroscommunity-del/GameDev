#!/usr/bin/env node
/* ═══ v2.3.6960: THE WORLD'S OBJECTS GAIN A SHAPE (card LIT, PR 1) ═══
 *
 *   node tools/art/shape-bake.mjs           writes public/world/shapes/*.png
 *   node tools/art/shape-bake.mjs --check   makes them again in memory: fails if a file on disk differs
 *
 * The owner, 2026-12-02: "I want to convert my entire game to higher graphics
 * using "lit 2d" where objects appear 3 dimensional through use of lighting
 * and I don't know if I need to reprocess all of the game art" -- and, told
 * what it costs: "It needs to be done and efficiently".  No picture is
 * redrawn.  Each keeps its art and gains a SHAPE: a height above the ground
 * for every few of its pixels, from which the sprite program works out which
 * way each pixel faces and how the light falls on it (src/rendering/litShape.js).
 *
 * WHAT A SHAPE IS (one file a picture, a quarter of its size each way):
 *   - every 4 x 4 block of the picture is ONE byte: its height in half art
 *     px (0 the ground, 255 = 127.5 art px up), the mean of its 16 pixels;
 *   - the grid is the picture's WebGL rows (paletteStride: the width rounded
 *     up to 4) over 4 wide, and the height over 4 rounded up -- so the game
 *     lays it under the picture's own rows with no arithmetic but a shift
 *     (litShape.js shapeRowsFor);
 *   - written as a palette PNG of greys whose colour number IS the height
 *     (png8.js encodeIndexedPng), read by the game's own reader
 *     (png8Decode.js) as the numbers themselves: 256 colours or fewer, as
 *     the memory law asks of anything that loads.
 *
 * HOW THE HEIGHT IS FOUND (offline, never on the page: the one-thread law):
 *   1. the silhouette: every pixel whose colour is more than half solid;
 *   2. its distance to the nearest clear pixel (the exact Euclidean distance
 *      transform, Felzenszwalb and Huttenlocher), a frame at a time (a
 *      frame's own rectangle: what lies outside it counts as clear);
 *   3. a rounded rise from the edge: a quarter circle of radius R, so a
 *      thing reads as round where it is thin and its middle as a dome or a
 *      plateau -- R is 0.28 of the frame's shorter side (8 to 64 art px) for
 *      a tree, rock or prop, and 12 for a building, whose walls are flat and
 *      whose eaves and corners only turn (a dome of a saloon looks like a
 *      pillow);
 *   4. the picture's own light and dark as fine relief: each pixel's
 *      brightness above or below its neighbourhood's (a 13 px box) lifts or
 *      lowers it a little, so bark, roof tiles and stone keep their grain
 *      under the light.  Only the fine part: the painter's own big light
 *      (bright at the upper left) made a height would tilt every surface
 *      AWAY from the sun that painted it.
 *
 * OG part 23 was to write the method as pure functions in
 * public/tools/lit/shape.js (branch claude/og-lit); that branch was not on
 * the remote when this was made, so the method is written here.  A later PR
 * may move it there and re-make these files with `--check` to show nothing
 * moved.
 */
import fs from 'node:fs';
import path from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { encodeIndexedPng } from '../../public/tools/world/core/png8.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'public/world/shapes');
const CHECK = process.argv.includes('--check');

/* what is baked: every object page of the Wheel (its manifest), the woods'
   five trees and the five metals' rocks (paletteLoad.js reads both) */
function sources() {
  const list = [];
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/world/objects/manifest.json'), 'utf8'));
  for (const a of man.atlases) {
    if (a.palette === false) continue;
    const sheet = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/world/objects', a.sheet), 'utf8'));
    const frames = Object.values(sheet.frames).map((f) => f.frame);
    list.push({ name: a.name, png: path.join(ROOT, 'public/world/objects', a.image), frames, building: a.group === 'buildings' });
  }
  for (const dir of ['trees', 'ore']) {
    for (const f of fs.readdirSync(path.join(ROOT, 'public/sprites', dir)).sort()) {
      if (!/^(wood|ore)-[a-z]+\.png$/.test(f)) continue;
      list.push({ name: f.replace(/\.png$/, ''), png: path.join(ROOT, 'public/sprites', dir, f), frames: null, building: false });
    }
  }
  /* v2.3.6961 (card LIT, PR 2): every monster strip the game ships, its
     frames each its own shape (monsterSources, below) */
  return list.concat(monsterSources());
}

/* ═══ v2.3.6961: THE MONSTERS (card LIT, PR 2) ═══
   Every 256-colour strip under public/sprites/monsters whose frames are its
   height square (every strip the strip door loads: 256 px, the slime's and
   the snowman's 128): a shape the same size as the FILE, a quarter each way,
   each frame's height from that frame's own silhouette -- never one dome
   across the strip.  The game crops and packs the strip's frames on the
   reader's worker (stripPack.js); every crop's edge is a multiple of 8
   (trimRules.js ALIGN), so the shape's 4 x 4 blocks are packed with them,
   block for block, there (png8Worker.js packShape).  Written to
   public/world/shapes/monsters/<the strip's path under monsters/>.  Not
   shaped: the 1254 px goblin sheets (no strip of the game's), the snowball
   and its burst (full colour).  The remnants and the fireball are shaped
   but never asked for: they load whole through Assets, not the strip door,
   and are drawn flat. */
const MONSTERS = path.join(ROOT, 'public/sprites/monsters');
function pngHead(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colourType: b[25] };
}
function monsterSources() {
  const list = [];
  const walk = (d) => fs.readdirSync(d).sort().flatMap((f) => {
    const p = path.join(d, f);
    return fs.statSync(p).isDirectory() ? walk(p) : [p];
  });
  for (const file of walk(MONSTERS)) {
    if (!/\.png$/.test(file)) continue;
    const { w, h, colourType } = pngHead(file);
    if (colourType !== 3 || (h !== 128 && h !== 256) || w % h !== 0) continue;
    const rel = path.relative(MONSTERS, file).split(path.sep).join('/').replace(/\.png$/, '');
    const frames = [];
    for (let i = 0; i < w / h; i++) frames.push({ x: i * h, y: 0, w: h, h });
    list.push({ name: 'monsters/' + rel, png: file, frames, building: false, monster: true });
  }
  return list;
}

/* the exact squared distance transform of one line (Felzenszwalb) */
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
/* distance (art px) from each solid pixel of the w x h mask to the nearest
   clear one, the frame's border counting as clear */
function distanceOf(mask, w, h) {
  const BIG = 1e12;
  const W = w + 2, H = h + 2;   /* a clear ring round it */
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

/* a box blur of radius r over the frame (summed-area table) */
function boxBlur(a, w, h, r) {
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

export const SHAPE = Object.freeze({
  CELL: 4,             /* art px a byte, each way */
  UNIT: 2,             /* bytes an art px of height */
  RISE: 0.75,          /* the dome's height over its radius (a flattened round) */
  R_MIN: 8, R_MAX: 64, R_FRAC: 0.28,
  R_BUILDING: 12,
  GRAIN: 5,            /* art px of height for a pixel a whole step brighter than its neighbourhood */
  GRAIN_R: 6,
  /* v2.3.6961: a monster's dome.  Its radius is the strip's own: the median
     over its frames of the widest a frame's body gets (the largest distance
     from its edge), so the middle of the body is the top of the dome (the
     demo's builder: "the rotcap's cap reads as a dome") and every frame of
     one strip rises the same way (a walk's dome does not breathe frame to
     frame); M_MIN..M_MAX art px. */
  M_MIN: 6, M_MAX: 48,
  /* v2.3.6961: tuned on a CPU copy of the program over the goblin, the
     snowman, the rotcap and the frog: the objects' rise (0.75) and grain (5)
     put two dark bands over half of a monster's body (the snowman's lower
     ball a staircase of 4 px steps) and blotched its fire with olive; a
     flatter dome keeps the shaded band to the lower right rim, a little grain
     keeps the hide's texture, and the brightest parts (lum M_GLOW and over:
     fire, glowing eyes, snow) take none */
  M_RISE: 0.5, M_GRAIN: 2, M_GLOW: 0.62,
});

/* one frame's height (art px) into the page-sized field */
function frameHeight(dec, fr, building, field, pw, Rgiven, mon) {
  const { idx, stride, alpha, rgb } = dec;
  const { x: fx, y: fy, w, h } = fr;
  const mask = new Uint8Array(w * h);
  const lum = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = idx[(fy + y) * stride + fx + x];
    const a = alpha[c];
    if (a >= 128) {
      mask[y * w + x] = 1;
      lum[y * w + x] = (0.299 * rgb[c * 3] + 0.587 * rgb[c * 3 + 1] + 0.114 * rgb[c * 3 + 2]) / 255;
    }
  }
  const dist = distanceOf(mask, w, h);
  const R = Rgiven > 0 ? Rgiven : building ? SHAPE.R_BUILDING : Math.max(SHAPE.R_MIN, Math.min(SHAPE.R_MAX, SHAPE.R_FRAC * Math.min(w, h)));
  /* the neighbourhood's brightness, over solid pixels only */
  const blurL = boxBlur(lum, w, h, SHAPE.GRAIN_R), blurM = boxBlur(Float32Array.from(mask), w, h, SHAPE.GRAIN_R);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!mask[i]) continue;
    const t = Math.min(1, dist[i] / R);
    let hh = (mon ? mon.rise : SHAPE.RISE) * R * Math.sqrt(1 - (1 - t) * (1 - t));
    const mean = blurM[i] > 0 ? blurL[i] / blurM[i] : lum[i];
    const grain = mon ? (lum[i] >= mon.glowL ? 0 : mon.grain) : SHAPE.GRAIN;
    hh += grain * (lum[i] - mean) * Math.min(1, dist[i] / 3);   /* no grain on the very edge */
    field[(fy + y) * pw + fx + x] = Math.max(0, hh);
  }
}

/* v2.3.6961: the widest a frame's body gets (art px from its edge), 0 for an empty frame */
function frameDepth(dec, fr) {
  const { idx, stride, alpha } = dec;
  const { x: fx, y: fy, w, h } = fr;
  const mask = new Uint8Array(w * h);
  let any = false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (alpha[idx[(fy + y) * stride + fx + x]] >= 128) { mask[y * w + x] = 1; any = true; }
  }
  if (!any) return 0;
  const dist = distanceOf(mask, w, h);
  let m = 0;
  for (let i = 0; i < dist.length; i++) if (dist[i] > m) m = dist[i];
  return m;
}

/** A palette PNG's bytes -> its shape: { qw, qh, bytes } (qw x qh, a byte a cell) */
export async function shapeOf(pngBytes, frames, building, monster, monOpt) {
  const dec = await decodePng8(pngBytes, async (z) => new Uint8Array(inflateSync(z)), 4);
  if (!dec) throw new Error('not a palette PNG');
  const pw = dec.stride, ph = dec.h;
  const field = new Float32Array(pw * ph);
  const list = frames || [{ x: 0, y: 0, w: dec.w, h: dec.h }];
  /* v2.3.6961: a monster strip's one radius (SHAPE.M_MIN..M_MAX) */
  let R = 0;
  if (monster) {
    const d = list.map((fr) => frameDepth(dec, fr)).filter((v) => v > 0).sort((a, b) => a - b);
    R = d.length ? Math.max(SHAPE.M_MIN, Math.min(SHAPE.M_MAX, d[d.length >> 1])) : SHAPE.M_MIN;
  }
  const mon = monster ? Object.assign({ rise: SHAPE.M_RISE, grain: SHAPE.M_GRAIN, glowL: SHAPE.M_GLOW }, monOpt || {}) : null;
  for (const fr of list) frameHeight(dec, fr, building, field, pw, R, mon);
  const C = SHAPE.CELL;
  const qw = pw / C, qh = Math.ceil(ph / C);
  const out = new Uint8Array(qw * qh);
  for (let qy = 0; qy < qh; qy++) for (let qx = 0; qx < qw; qx++) {
    let s = 0;
    for (let y = qy * C; y < qy * C + C; y++) {
      if (y >= ph) continue;   /* below the picture: the ground */
      for (let x = qx * C; x < qx * C + C; x++) s += field[y * pw + x];
    }
    out[qy * qw + qx] = Math.max(0, Math.min(255, Math.round((s / (C * C)) * SHAPE.UNIT)));
  }
  return { qw, qh, bytes: out, w: dec.w, h: dec.h, stride: dec.stride };
}

const GREYS = (() => {
  const p = new Uint8Array(256 * 4);
  for (let k = 0; k < 256; k++) { p[k * 4] = p[k * 4 + 1] = p[k * 4 + 2] = k; p[k * 4 + 3] = 255; }
  return p;
})();

async function main() {
  if (!CHECK) fs.mkdirSync(OUT, { recursive: true });
  let bytes = 0, cells = 0, bad = 0;
  for (const s of sources()) {
    const sh = await shapeOf(fs.readFileSync(s.png), s.frames, s.building, s.monster);
    /* a palette of 256 greys: its numbers ARE the heights */
    const png = await encodeIndexedPng(sh.bytes, GREYS, sh.qw, sh.qh);
    if (!png) throw new Error('no CompressionStream: Node 18 or later');
    /* read back by the game's own reader: the very numbers */
    const back = await decodePng8(png, async (z) => new Uint8Array(inflateSync(z)), 1);
    if (!back || back.w !== sh.qw || back.h !== sh.qh) throw new Error(s.name + ': did not read back');
    for (let i = 0; i < sh.bytes.length; i++) if (back.idx[i] !== sh.bytes[i]) throw new Error(s.name + ': a height did not read back');
    const file = path.join(OUT, s.name + '.png');
    if (CHECK) {
      const was = fs.existsSync(file) ? fs.readFileSync(file) : null;
      if (!was || Buffer.compare(was, Buffer.from(png)) !== 0) { console.log('differs:', s.name); bad++; }
    } else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, png); }
    bytes += png.length; cells += sh.bytes.length;
  }
  console.log(`${CHECK ? 'checked' : 'wrote'} ${sources().length} shapes: ${(cells / 1048576).toFixed(2)} MB of heights (a byte a cell), ${(bytes / 1024).toFixed(0)} KB of files`);
  if (bad) { console.log(bad + ' differ: run node tools/art/shape-bake.mjs'); process.exit(1); }
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });

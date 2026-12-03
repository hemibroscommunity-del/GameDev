#!/usr/bin/env node
/* ═══ v2.3.6960: THE WORLD'S OBJECTS GAIN A SHAPE (card LIT, PR 1) ═══
 *
 *   node tools/art/shape-bake.mjs           writes public/world/shapes/*.png
 *   node tools/art/shape-bake.mjs --check   makes them again in memory: fails if a file on disk differs
 *   (v2.3.6962: and the characters' look sets, public/world/shapes/look/<set>.png --
 *   re-run it after a role bake changes a look sheet; --verbose names each set)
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
  return list.concat(monsterSources(), petSources());
}

/* ═══ v2.3.6969: THE PETS (card LIT, PR 10) ═══
   The pet sheet (petSprites.js; made from the monsters' own walk art by
   tools/make_pet_sheet.py) is read whole as its 256-colour twin (p256.js,
   `?petsheet=0` keeps it a picture, drawn flat): its shape is baked over the
   TWIN, a cell (64 px, src/data/petSheet.js) a frame, each from its own
   silhouette with the monsters' dome, as the monsters it was cut from.
   (The smith's anvil rides with it: the one solid effect on 256 colours.) */
function petSources() {
  const twin = path.join(ROOT, 'public/sprites/pets/pet-sheet.p256.png');
  if (!fs.existsSync(twin)) return [];
  const { w, h, colourType } = pngHead(twin);
  const C = 64;
  if (colourType !== 3 || w % C || h % C) return [];
  const frames = [];
  for (let y = 0; y < h; y += C) for (let x = 0; x < w; x += C) frames.push({ x, y, w: C, h: C });
  const list = [{ name: 'pets/pet-sheet', png: twin, frames, building: false, monster: true }];
  /* and the smith's anvil (effectsRenderer.js SMITH_ANVIL; its twin read whole, p256.js `fx-made`): one frame,
     an object's dome, as the town's props */
  const anvil = path.join(ROOT, 'public/sprites/fx/smith-anvil.p256.png');
  if (fs.existsSync(anvil) && pngHead(anvil).colourType === 3) list.push({ name: 'fx/smith-anvil', png: anvil, frames: null, building: false });
  /* v2.3.6970 (card LIT, PR 11): the snowman's thrown snowball (snowmanSprites.js), its 256-colour twin read through
     the strip door: one 36 px frame, the monsters' dome (a ball: the dome IS its shape) */
  const ball = path.join(ROOT, 'public/sprites/monsters/snowman/snowball.p256.png');
  if (fs.existsSync(ball) && pngHead(ball).colourType === 3) list.push({ name: 'monsters/snowman/snowball', png: ball, frames: null, building: false, monster: true });
  /* v2.3.6973 (card LIT, PR 14): the bow's pine arrow (a thin shaft: the object's rounded rise across it, a rod)
     and the box trap (a crate: the object's dome, as the town's props), their twins read whole (p256.js) */
  for (const [name, rel] of [['fx/arrow-pine', 'sprites/projectiles/arrow-pine.p256.png'], ['fx/trap-box', 'icons/items/trap-box.p256.png']]) {
    const f = path.join(ROOT, 'public', rel);
    if (fs.existsSync(f) && pngHead(f).colourType === 3) list.push({ name, png: f, frames: null, building: false });
  }
  return list.concat(kitSources());
}

/* ═══ v2.3.7121 (card LIT, PR 20): WHAT HE CARRIES, ON A PHONE ═══
   Every carried weapon's picture and the shield's three views, their 256-colour twins read whole (p256.js `lit-kit`,
   where the look program draws): a shape each over the TWIN (a padded twin's see-through columns shape nothing),
   from its own silhouette with the objects' rounded rise, as the arrow's (a blade, a bow's limb, a staff: a rod; the
   shield: a dome).  Written to public/world/shapes/kit/<the file's name, lower case, a space a dash>.png
   (litLayout.js shapeFileFor, kitShapeName). */
const KIT_TWINS = [
  ...['Sword1-256', 'Bamboo-256', 'greatsword-south', 'greatsword-southwest', 'greatsword-east', 'greatsword-northeast', 'greatsword-north'].map((n) => 'sprites/weapons/swords/' + n),
  ...['Bow2', 'bow-south', 'bow-southwest', 'bow-east', 'bow-northeast', 'bow-north'].map((n) => 'sprites/weapons/bows/' + n),
  'sprites/weapons/staffs/Wizard Staff2',
  ...['front', '3q', 'side'].map((v) => 'sprites/shields/wood-shield-' + v),
];
function kitSources() {
  const list = [];
  for (const rel of KIT_TWINS) {
    const f = path.join(ROOT, 'public', rel + '.p256.png');
    if (fs.existsSync(f) && pngHead(f).colourType === 3) list.push({ name: 'kit/' + path.basename(rel).replace(/ /g, '-').toLowerCase(), png: f, frames: null, building: false });
  }
  return list;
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
  /* v2.3.6964 (card LIT, PR 5): THE TREES' STAR RIDGES.  The distance to the
     edge of a lobed crown is a star: it peaks along a ridge down the middle
     of every lobe and meets in the centre, and the light drew each ridge as a
     hard line, lit on one side and shaded on the other.  An object's (not a
     building's, not a monster's) distance is now held under its own mean
     over a box of RIDGE_K of the radius, twice (a tent): the ridges round
     off and the middle swells to one crown, the edge keeps its fall */
  RIDGE_K: 0.45,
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
  let dist = distanceOf(mask, w, h);
  const R = Rgiven > 0 ? Rgiven : building ? SHAPE.R_BUILDING : Math.max(SHAPE.R_MIN, Math.min(SHAPE.R_MAX, SHAPE.R_FRAC * Math.min(w, h)));
  if (!building && !mon) dist = ridgesRounded(dist, mask, w, h, Math.max(2, Math.round(R * SHAPE.RIDGE_K)));   /* v2.3.6964 */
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

/* v2.3.6964 (card LIT, PR 5): the distance held under its mean over the
   solid pixels of a box of radius r, twice (SHAPE.RIDGE_K) */
function ridgesRounded(dist, mask, w, h, r) {
  const m = boxBlur(Float32Array.from(mask), w, h, r);
  let d = dist;
  for (let pass = 0; pass < 2; pass++) {
    const b = boxBlur(d, w, h, r);
    const out = new Float32Array(w * h);
    for (let i = 0; i < out.length; i++) out[i] = mask[i] ? Math.min(dist[i], m[i] > 0 ? b[i] / m[i] : 0) : 0;
    d = out;
  }
  return d;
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

/* ═══ v2.3.6962: THE CHARACTERS (card LIT, PR 3) ═══
   Every look set (public/sprites/look/<set>/roles.json: the bro's body in
   every pose, the shirt, the hair and hats, the heads drawn over armour, the
   armour walking and fighting, the stand-ins, the farmer's and cook's
   figures, the weapons) gains a shape a SHEET, each frame's own, in the
   sheet's DISPLAY texels (a stand sheet's four source pixels are one: what
   the look program reads, lookPalette.js), a byte a 4 x 4 block -- and the
   game lays it in rows of the sheet's own texture (lookUnpack.js
   lookSheetRows), so no texture slot is added to the look program.

   ONE READING A POSE (the card: "one shape a body pose shared by what is
   worn over it, not one a piece").  A layer drawn over the body in the same
   frames (the tee, the walking chest and greaves, a stand-in's torso over its
   body, the jog's legs under a torso) is shaped by the dome of the BODY and
   the layer together (their silhouettes' union) with the body's own radius:
   where the layer lies on the body the height is the body's, so a chest
   plate does not round off at its own hem into a dark band over the belly;
   where it stands out (a pauldron) it carries the body's rise on.  A layer
   whose frames do not match a body sheet's (the hair and hats: one frame a
   facing, worn on every pose; the fighting armour, cut to its own frames;
   the weapons) is shaped by its own silhouette.

   Written one file a SET, public/world/shapes/look/<set>.png: the sheets'
   shapes one after another in the manifest's own order (each qw x qh bytes,
   qw = ceil(display width / 4), qh = ceil(display height / 4)), LOOK_W bytes
   a row -- one fetch a set, read on the reader's worker (stripRead.js
   readLookShapes), never on the page. */
export const LOOK_SHAPE = Object.freeze({
  W: 1024,            /* bytes a row of the set's file (lookUnpack.js LOOK_SHAPE_FILE_W) */
  RISE: 0.5,          /* as the monsters' (SHAPE.M_RISE): two dark bands over half a body otherwise */
  GRAIN: 1,           /* half the monsters': at 2 the eyes' white and dark blotched the face in 4 px blocks (mp-litlook's A/B) */
  GLOW: 0.62,
  R_MIN: 5, R_MAX: 24,
});
const LOOK = path.join(ROOT, 'public/sprites/look');
/* the body sheet (or the stand-in body) a layer's frames are drawn over */
function lookBaseOf(set, sheet) {
  if (set === 'shirt') return ['body', sheet];
  if (set === 'gearwalk') return ['body', sheet.replace(/^(chest|legs|fullset)-/, '')];
  if (set === 'bodyheads') return ['body', sheet.replace(/-head$/, '')];
  if (set === 'standin' && /-torso$/.test(sheet)) return ['standin', sheet.replace(/-torso$/, '-body')];
  if (set === 'standin' && /-legs$/.test(sheet)) return ['body', sheet.replace(/-legs$/, '')];
  return null;
}
let _decodeRgba = null;
async function rgbaOf(file) {
  if (!_decodeRgba) _decodeRgba = (await import('../png_raw.mjs')).decodePng;
  return _decodeRgba(file);
}
/* a look sheet read as the game reads it: each DISPLAY texel's alpha and
   luminance (0..1; a ds 2 sheet's four source pixels averaged, as the
   look program's box) */
async function lookSheetRead(set, sheet) {
  const dir = set === 'body' ? LOOK : path.join(LOOK, set);
  const man = JSON.parse(fs.readFileSync(path.join(dir, 'roles.json'), 'utf8'));
  const e = man.sheets[sheet];
  if (!e) return null;
  const ds = e.ds || 1, W = e.w, n = e.h, bits = (e.bits != null ? e.bits : man.bits) === 8 ? 8 : 16;
  const png = await rgbaOf(path.join(dir, sheet + '.png'));
  if (png.width !== W) throw new Error(set + '/' + sheet + ': ' + png.width + ' wide, the manifest says ' + W);
  const px = png.data;
  const A = new Uint8Array(256 * 256), L = new Float32Array(65536);
  const E = e.entries;
  for (let k = 0; k < E; k++) {
    const s0 = (W * n + 2 * k) * 4, s1 = s0 + 4;
    A[k] = px[s1 + 1];
    L[k] = (0.299 * px[s0] + 0.587 * px[s0 + 1] + 0.114 * px[s1]) / 255;
  }
  const dW = W / ds, dN = n / ds;
  const alpha = new Float32Array(dW * dN), lum = new Float32Array(dW * dN);
  for (let y = 0; y < dN; y++) for (let x = 0; x < dW; x++) {
    let a = 0, l = 0;
    for (let j = 0; j < ds; j++) for (let i = 0; i < ds; i++) {
      const q = ((y * ds + j) * W + x * ds + i) * 4;
      let k = bits === 8 ? px[q] : px[q] + 256 * px[q + 1];
      if (man.kind === 'shirt') k &= 255;   /* the tee's number: its entry in the low byte, its print's cell above (lookShirt.js lookKind_shirt) */
      if (k >= E) continue;
      a += A[k]; l += L[k] * A[k];
    }
    alpha[y * dW + x] = a / (ds * ds * 255);
    lum[y * dW + x] = a > 0 ? l / a : 0;
  }
  const fw = e.fw || man.fw || 128, fh = e.fh || man.fh || 128;
  return { set, sheet, ds, W, n, dW, dN, alpha, lum, cells: e.cells, fw, fh, sheets: Object.keys(man.sheets) };
}
/* frame i of a sheet as a mask in its whole frame (fw x fh), and where each
   of the frame's texels came from in the sheet */
function lookFrameMask(S, i) {
  const [ax, ay, tx, ty, w, h] = S.cells[i];
  const ox = tx < 0 ? 0 : tx, oy = ty < 0 ? 0 : ty;
  const FW = tx < 0 ? w : S.fw, FH = ty < 0 ? h : S.fh;
  const mask = new Uint8Array(FW * FH);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = ox + x, fy = oy + y, sx = ax + x, sy = ay + y;
    if (fx >= FW || fy >= FH || sx >= S.dW || sy >= S.dN) continue;
    if (S.alpha[sy * S.dW + sx] >= 0.5) mask[fy * FW + fx] = 1;
  }
  return { mask, FW, FH, ox, oy, ax, ay, w, h };
}
function maxOf(a) { let m = 0; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; }
function lookRadius(S) {
  const d = [];
  for (let i = 0; i < S.cells.length; i++) {
    const f = lookFrameMask(S, i);
    let any = false;
    for (let k = 0; k < f.mask.length; k++) if (f.mask[k]) { any = true; break; }
    if (any) d.push(maxOf(distanceOf(f.mask, f.FW, f.FH)));
  }
  d.sort((a, b) => a - b);
  return d.length ? Math.max(LOOK_SHAPE.R_MIN, Math.min(LOOK_SHAPE.R_MAX, d[d.length >> 1])) : LOOK_SHAPE.R_MIN;
}
/** One look sheet's shape: { qw, qh, bytes, base } (base: the sheet whose
 *  body it shares, or null: its own). */
export async function lookShapeOf(set, sheet, cache, opts = {}) {   /* opts.own: its own silhouette only (lit-preview.mjs --own, to compare) */
  const get = async (st, sh) => {
    const k = st + '/' + sh;
    if (!cache.has(k)) cache.set(k, await lookSheetRead(st, sh));
    return cache.get(k);
  };
  const S = await get(set, sheet);
  const bref = lookBaseOf(set, sheet);
  let B = !opts.own && bref && (bref[0] !== set || bref[1] !== sheet) ? await get(bref[0], bref[1]).catch(() => null) : null;
  /* only a body drawn in the same frames, the same size */
  if (B && (B.cells.length !== S.cells.length || B.fw !== S.fw || B.fh !== S.fh || B.cells.some((c, i) => (c[2] < 0) !== (S.cells[i][2] < 0)))) B = null;
  const rk = 'R:' + (B ? B.set + '/' + B.sheet : set + '/' + sheet);
  if (!cache.has(rk)) cache.set(rk, lookRadius(B || S));
  const R = cache.get(rk);
  const field = new Float32Array(S.dW * S.dN);
  for (let i = 0; i < S.cells.length; i++) {
    const f = lookFrameMask(S, i);
    if (!f.w || !f.h) continue;
    const m = f.mask.slice();
    if (B) {
      const b = lookFrameMask(B, i);
      if (b.FW === f.FW && b.FH === f.FH) for (let k = 0; k < m.length; k++) if (b.mask[k]) m[k] = 1;
    }
    const dist = distanceOf(m, f.FW, f.FH);
    /* the layer's own light and dark, its neighbourhood's mean (solid texels only) */
    const lum = new Float32Array(f.FW * f.FH), own = new Float32Array(f.FW * f.FH);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const fx = f.ox + x, fy = f.oy + y, sx = f.ax + x, sy = f.ay + y;
      if (fx >= f.FW || fy >= f.FH || sx >= S.dW || sy >= S.dN) continue;
      if (!f.mask[fy * f.FW + fx]) continue;
      lum[fy * f.FW + fx] = S.lum[sy * S.dW + sx]; own[fy * f.FW + fx] = 1;
    }
    const bl = boxBlur(lum, f.FW, f.FH, SHAPE.GRAIN_R), bm = boxBlur(own, f.FW, f.FH, SHAPE.GRAIN_R);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const fx = f.ox + x, fy = f.oy + y, sx = f.ax + x, sy = f.ay + y;
      if (fx >= f.FW || fy >= f.FH || sx >= S.dW || sy >= S.dN) continue;
      const q = fy * f.FW + fx;
      if (!f.mask[q]) continue;
      const t = Math.min(1, dist[q] / R);
      let hh = LOOK_SHAPE.RISE * R * Math.sqrt(1 - (1 - t) * (1 - t));
      const L0 = lum[q], mean = bm[q] > 0 ? bl[q] / bm[q] : L0;
      if (L0 < LOOK_SHAPE.GLOW) hh += LOOK_SHAPE.GRAIN * (L0 - mean) * Math.min(1, dist[q] / 3);
      field[sy * S.dW + sx] = Math.max(0, hh);
    }
  }
  const C = SHAPE.CELL;
  const qw = Math.ceil(S.dW / C), qh = Math.ceil(S.dN / C);
  const bytes = new Uint8Array(qw * qh);
  for (let qy = 0; qy < qh; qy++) for (let qx = 0; qx < qw; qx++) {
    let s = 0;
    for (let y = qy * C; y < qy * C + C && y < S.dN; y++) for (let x = qx * C; x < qx * C + C && x < S.dW; x++) s += field[y * S.dW + x];
    bytes[qy * qw + qx] = Math.max(0, Math.min(255, Math.round((s / (C * C)) * SHAPE.UNIT)));
  }
  return { qw, qh, bytes, base: B ? B.set + '/' + B.sheet : null };
}
/** Every look set's shapes, one buffer a set (the manifest's order). */
export async function lookSetShapes() {
  const sets = [['body', path.join(LOOK, 'roles.json')]];
  for (const d of fs.readdirSync(LOOK).sort()) {
    const f = path.join(LOOK, d, 'roles.json');
    if (fs.existsSync(f)) sets.push([d, f]);
  }
  const cache = new Map();
  const out = [];
  for (const [set, f] of sets) {
    const man = JSON.parse(fs.readFileSync(f, 'utf8'));
    const parts = [];
    let total = 0, shared = 0;
    for (const sheet of Object.keys(man.sheets)) {
      const sh = await lookShapeOf(set, sheet, cache);
      parts.push(sh.bytes); total += sh.bytes.length;
      if (sh.base) shared++;
    }
    const rows = Math.max(1, Math.ceil(total / LOOK_SHAPE.W));
    const buf = new Uint8Array(rows * LOOK_SHAPE.W);
    let o = 0;
    for (const p of parts) { buf.set(p, o); o += p.length; }
    out.push({ name: 'look/' + set, bytes: buf, qw: LOOK_SHAPE.W, qh: rows, sheets: parts.length, shared, used: total });
    /* the set's sheets read: let them go (the next set's are new) */
    for (const k of [...cache.keys()]) if (k.startsWith(set + '/') && set !== 'body' && set !== 'standin') cache.delete(k);
  }
  return out;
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
  /* v2.3.6962 (card LIT, PR 3): the characters, a file a look set */
  let lookN = 0;
  for (const s of await lookSetShapes()) {
    const png = await encodeIndexedPng(s.bytes, GREYS, s.qw, s.qh);
    const back = await decodePng8(png, async (z) => new Uint8Array(inflateSync(z)), 1);
    if (!back || back.w !== s.qw || back.h !== s.qh) throw new Error(s.name + ': did not read back');
    for (let i = 0; i < s.bytes.length; i++) if (back.idx[i] !== s.bytes[i]) throw new Error(s.name + ': a height did not read back');
    const file = path.join(OUT, s.name + '.png');
    if (CHECK) {
      const was = fs.existsSync(file) ? fs.readFileSync(file) : null;
      if (!was || Buffer.compare(was, Buffer.from(png)) !== 0) { console.log('differs:', s.name); bad++; }
    } else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, png); }
    if (process.argv.includes('--verbose')) console.log(`  ${s.name}: ${s.sheets} sheets (${s.shared} sharing the body's), ${(s.used / 1024).toFixed(1)} KB of heights, ${(png.length / 1024).toFixed(1)} KB file`);
    bytes += png.length; cells += s.used; lookN++;
  }
  console.log(`${CHECK ? 'checked' : 'wrote'} ${sources().length} shapes and ${lookN} look sets: ${(cells / 1048576).toFixed(2)} MB of heights (a byte a cell), ${(bytes / 1024).toFixed(0)} KB of files`);
  if (bad) { console.log(bad + ' differ: run node tools/art/shape-bake.mjs'); process.exit(1); }
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });

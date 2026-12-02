#!/usr/bin/env node
/* ═══ v2.3.7085 (card ART, part 5): DOES A SHARED PALETTE A GROUND KEEP THE PIECES CHEAP? ═══
 *
 *   node tools/art/ground-pair-measure.mjs [--pieces 300] [--seed 7085] [--out file.json]
 *
 * The owner, 2026-12-02, chose *"Shared 128"* for the remade grounds; shown
 * what this measured, *"Ok do 96"*.  The Ground Studio cuts a ground's A and
 * B to ONE palette of PIXEL.groundPairColours (96; `--pair N` another) (style/
 * process.js pairPalette).  The game lays the ground in pieces of 192 game
 * px (402 x 402 px with their apron, ground-worker.js chunk) and sends a
 * piece to the graphics chip as colour numbers (one byte a pixel, 162 KB)
 * only while it holds 256 colours or fewer (core/piecePalette.js); past
 * that as full colour (four bytes a pixel, 646 KB).  This lays random land
 * pieces of the LIVE long Wheel (plan.js PLAN5) with the game's own composer
 * (composeGround, scale 3, the worker's) from the game's real pictures
 * (public/world/ground/), cut each way:
 *
 *   today      the files as they are (64 of their own each);
 *   own64      each picture softened back toward full colour (two 3 x 3 box
 *              blurs, wrapping) and cut again to 64 of its own -- today's
 *              rule on a "new" picture, the fair baseline;
 *   own128     the same, each picture on 128 of its own (no sharing);
 *   pair       the same, A and B cut together to one shared palette (the new rule);
 *   mixA       A remade (softened) against B as it is: B's own colours kept,
 *              A given the rest of the shared palette (the Studio's rule when only one
 *              version is made again).
 *
 * and counts, for each, the pieces that fit in 256 colours, the median
 * colours a piece, and what the misses cost on a phone (about 28 pieces
 * held standing, about 48 on the move: rendering/wheelGround.js), each
 * piece sent as full colour 484 KB more.  Reads only; writes nothing in
 * the repository (the JSON goes to --out, by default tools/qa/out/).
 * About a minute and 2 GB on a session's box.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PLAN5 } from '../../public/tools/world/plan.js';
import { buildBlueprint } from '../../public/tools/world/core/layout.js';
import { materialMap, composeGround, swatchesUnder } from '../../public/tools/world/core/ground.js';
import { piecePalette } from '../../public/tools/world/core/piecePalette.js';
import { ownPalette, pairPalette, mapPixels, coloursOf } from '../../public/tools/style/process.js';
import { PIXEL } from '../../public/tools/style/bible.js';
import { mulberry32 } from '../../public/tools/world/core/rng.js';
import { decodePNG } from '../world/png.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const N_PIECES = +arg('--pieces', '300');
const SEED = +arg('--seed', '7085');
const OUT = arg('--out', path.join(ROOT, 'tools/qa/out/ground-pair-measure.json'));
const PAIR = +arg('--pair', String(PIXEL.groundPairColours || 128));   /* --pair 96: another size to weigh */
const OWN = PIXEL.ownColours || 64;

const PLAN = PLAN5;
const K = Math.round(PLAN.worldPxPerArtPx / PIXEL.gamePxPerArtPx);   /* 3, as the worker */
const CHUNK = 128, APRON = 3;                                         /* the worker's */
const STAND = 28, MOVE = 48, EXTRA_KB = (4 - 1) * 402 * 402 / 1024;  /* ~473 KiB = 484 KB */

const t0 = Date.now();
const bp = buildBlueprint(PLAN);
const mm = materialMap(PLAN, bp);
const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/world/ground/manifest.json'), 'utf8'));

/* the real pictures */
const files = Object.create(null);
for (const s of man.swatches || []) {
  for (const v of ['A', 'B']) {
    if (!(s.versions || []).includes(v)) continue;
    const img = decodePNG(fs.readFileSync(path.join(ROOT, 'public/world/ground', `${s.id}-${v}.png`)));
    (files[s.id] = files[s.id] || {})[v] = { w: img.w, h: img.h, data: new Uint8ClampedArray(img.data) };
  }
}

/* softened back toward full colour: two 3 x 3 box blurs, wrapping (a swatch tiles) */
function soften(t) {
  let src = t.data;
  const { w, h } = t;
  for (let pass = 0; pass < 2; pass++) {
    const out = new Uint8ClampedArray(src.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let r = 0, g = 0, b = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = (y + dy + h) % h;
          for (let dx = -1; dx <= 1; dx++) {
            const i = (yy * w + ((x + dx + w) % w)) * 4;
            r += src[i]; g += src[i + 1]; b += src[i + 2];
          }
        }
        const o = (y * w + x) * 4;
        out[o] = Math.round(r / 9); out[o + 1] = Math.round(g / 9); out[o + 2] = Math.round(b / 9); out[o + 3] = 255;
      }
    }
    src = out;
  }
  return { w, h, data: src };
}
const soft = Object.create(null);
for (const id of Object.keys(files)) {
  soft[id] = {};
  for (const v of Object.keys(files[id])) soft[id][v] = soften(files[id][v]);
}

const cutTo = (t, pal) => { const d = new Uint8ClampedArray(t.data); mapPixels(d, t.w, t.h, pal); return { w: t.w, h: t.h, data: d }; };
const pic = (t) => ({ d: t.data, w: t.w, h: t.h });
const SCEN = {
  today: (id) => files[id],
  own64: (id) => { const o = {}; for (const v in soft[id]) { const t = soft[id][v]; o[v] = cutTo(t, ownPalette(t.data, t.w, t.h, OWN)); } return o; },
  own128: (id) => { const o = {}; for (const v in soft[id]) { const t = soft[id][v]; o[v] = cutTo(t, ownPalette(t.data, t.w, t.h, 2 * OWN)); } return o; },
  pair: (id) => {
    const vs = Object.keys(soft[id]);
    const pal = pairPalette(vs.map((v) => pic(soft[id][v])), PAIR);
    const o = {};
    for (const v of vs) o[v] = cutTo(soft[id][v], pal);
    return o;
  },
  mixA: (id) => {
    const f = files[id];
    if (!f.A || !f.B) return SCEN.pair(id);
    const pal = pairPalette([pic(soft[id].A)], PAIR, coloursOf(f.B.data, 256));
    return { A: cutTo(soft[id].A, pal), B: f.B };
  },
};

/* the pieces: random squares of the Wheel's frame, kept if any land is under them */
const rnd = mulberry32(SEED);
const S = bp.scale;
const cols = Math.floor(bp.w * S / CHUNK), rows = Math.floor(bp.h * S / CHUNK);
const water = new Set(['water', 'sea', 'shallows', 'deep']);
const pieces = [];
let tries = 0;
while (pieces.length < N_PIECES && tries++ < N_PIECES * 200) {
  const i = Math.floor(rnd() * cols), j = Math.floor(rnd() * rows);
  const rect = { x: bp.x0 + i * CHUNK - APRON, y: bp.y0 + j * CHUNK - APRON, w: CHUNK + 2 * APRON, h: CHUNK + 2 * APRON };
  const ids = [...swatchesUnder(bp, mm, rect)].filter((id) => files[id]);
  if (!ids.length || ids.every((id) => water.has(id) || /^(sea|shallows|fresh)$/.test(id))) continue;
  pieces.push({ i, j, rect, ids });
}

const table = {};
const ONLY = arg('--only', '');   /* --only pair,mixA: just those */
for (const [name, cut] of Object.entries(SCEN)) {
  if (ONLY && !ONLY.split(',').includes(name)) continue;
  const cache = Object.create(null);
  const tilesFor = (id) => {
    if (!cache[id]) { const t = cut(id); cache[id] = { A: t.A || t.B, B: t.A && t.B ? t.B : null }; }
    return cache[id];
  };
  let fit = 0;
  const counts = [];
  for (const p of pieces) {
    const tiles = Object.create(null);
    for (const id of p.ids) tiles[id] = tilesFor(id);
    const out = composeGround(PLAN, bp, mm, p.rect, tiles, { scale: K });
    if (piecePalette(out.data, out.w, out.h)) fit++;
    const seen = new Set();
    const px = new Uint32Array(out.data.buffer, out.data.byteOffset, out.w * out.h);
    for (let q = 0; q < px.length; q++) seen.add(px[q]);
    counts.push(seen.size);
  }
  counts.sort((a, b) => a - b);
  const miss = pieces.length - fit, share = miss / pieces.length;
  /* each picture's own colours, and each pair's, as cut */
  let pairMax = 0, picMax = 0;
  for (const id of Object.keys(files)) {
    const t = tilesFor(id), u = new Set();
    for (const v of ['A', 'B']) {
      const q = t[v];
      if (!q) continue;
      const c = coloursOf(q.data, 4096) || [];
      picMax = Math.max(picMax, c.length);
      for (const x of c) u.add(x.join());
    }
    pairMax = Math.max(pairMax, u.size);
  }
  table[name] = {
    fit, of: pieces.length, medianColours: counts[counts.length >> 1], maxColours: counts[counts.length - 1],
    fullColourShare: +(share * 100).toFixed(1),
    mbStanding: +(share * STAND * EXTRA_KB / 1024).toFixed(2), mbMoving: +(share * MOVE * EXTRA_KB / 1024).toFixed(2),
    picMax, pairMax,
  };
  console.log(name.padEnd(8), JSON.stringify(table[name]));
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ plan: 'PLAN5 (the live long Wheel)', seed: SEED, pieces: pieces.length, pair: PAIR, own: OWN, ms: Date.now() - t0, table }, null, 1));
console.log(`${pieces.length} pieces, ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${path.relative(ROOT, OUT)}`);

#!/usr/bin/env node
/* ═══ v2.3.6972: THE SPECIES' FACE PIECES AS COLOUR NUMBERS, ONCE, OFFLINE (card LIT, PR 13) ═══
 *
 * The monkey's face piece (and the alien's) was the last flat piece on a lit
 * bro on a phone: a recoloured full-colour copy per skin (speciesArt.js
 * _compose: the piece, its fur twin recoloured by the body's own
 * retintSkinPixels, drawn over it), drawn by Pixi's flat program, which the
 * light never reaches (docs/plan/census/LIT-12.md, left flat 1).  This keeps
 * each species' art ONCE as colour numbers (the set 'species',
 * public/sprites/look/species/), so the LIT look program draws it on the
 * bro's face, lit, its fur coloured by the chip with the wearer's skin:
 *
 *   <id>            the piece's facings side by side (south, southwest, east,
 *                   northeast, north), each cropped to its art with two
 *                   see-through texels round it, on even texels; a cell's
 *                   whole frame is the picture's own (256), so the game
 *                   places it exactly as the copy (_placeTrait)
 *   <id>@<pose-dir> a per-frame overlay strip (frames/<pose>-<dir>.png, drawn
 *                   in body space instead of the piece on those frames): the
 *                   strip as it is, each frame's rectangle (meta.frameOverlays)
 *                   a cell of its own, untrimmed (the texture is the rectangle,
 *                   as the copy's frame texture was); `frames` names the
 *                   overlay frame each cell is
 *
 * THE ROLES (two, the bodyheads set's): a pixel the fur twin covers is the
 * fur's (opaque, over the piece: measured, every fur pixel of both species);
 * a fur pixel the GAME'S OWN retintSkinPixels recolours (asked with a probe
 * colour no skin pixel has, never re-implemented) is 'skin' (entry 1, ref
 * 149: the body's skin role, so the wearer's skin row colours it exactly as
 * it colours the body); every other pixel (the muzzle, the ears, the eyes,
 * the outline) is kept as drawn.  A sheet has a few dozen colours at most:
 * 8 bits, nothing cut.
 *
 * It checks itself: for three skins and the default, every texel of every
 * facing and frame drawn from the numbers the way the chip will, against
 * speciesArt.js's own composition (the piece, the fur twin retinted by
 * retintSkinPixels over it).  `mp-litlook species` is the real picture.
 *
 *   node tools/art/species-bake.mjs            (writes public/sprites/look/species/)
 *   node tools/art/species-bake.mjs --check    (bakes in memory, compares with disk)
 *
 * Re-run it (and tools/art/shape-bake.mjs) when a species' art changes:
 * precheck's look-roles (role-bake.mjs --hashes) reads this set's artFiles and
 * codeFiles as it reads every set's.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { encode, decode } from '../png.mjs';
import { retintSkinPixels } from '../../src/rendering/bodyRecolor.js';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SRC = path.join(REPO, 'public/sprites/traits/species');
const OUT = path.join(REPO, 'public/sprites/look/species');
const CHECK = process.argv.includes('--check');
const VERSION = 'v2.3.6972';
const DIRS = ['south', 'southwest', 'east', 'northeast', 'north'];
/* the body's skin role (bodyheads, standin: entry 1, ref 149 = bodyRecolor.js SKIN_REF) */
const SKIN = Object.freeze({ name: 'skin', entry: 1, ref: 149, under: 0 });
const CODE_FILES = ['src/rendering/bodyRecolor.js', 'tools/art/species-bake.mjs'];
/* a probe no skin pixel has: green over red (a skin pixel is r > g) */
const PROBE = [3, 250, 7];

function hashFiles(files) {
  const h = crypto.createHash('sha1');
  for (const f of files) {
    const full = path.join(REPO, f);
    if (fs.existsSync(full)) h.update(fs.readFileSync(full));
  }
  return h.digest('hex').slice(0, 16);
}
const rel = (f) => path.relative(REPO, f);
function readPng(f) {
  const p = decode(fs.readFileSync(f));
  return { w: p.width, h: p.height, d: new Uint8Array(p.data.buffer, p.data.byteOffset, p.data.byteLength) };
}

/* one picture and its fur twin as role + colour a pixel: { w, h, role, rgba } */
function rolesOf(file, furFile) {
  const P = readPng(file);
  const n = P.w * P.h;
  const rgba = new Uint8Array(P.d);
  const role = new Uint8Array(n);
  if (furFile && fs.existsSync(furFile)) {
    const F = readPng(furFile);
    if (F.w !== P.w || F.h !== P.h) throw new Error(rel(furFile) + ': ' + F.w + 'x' + F.h + ', its piece ' + P.w + 'x' + P.h);
    const probe = new Uint8ClampedArray(F.d);
    retintSkinPixels(probe, PROBE);
    for (let p = 0; p < n; p++) {
      const i = p * 4;
      if (!F.d[i + 3]) continue;
      /* the fur is drawn over the piece (source-over): opaque, it replaces it */
      if (F.d[i + 3] !== 255) throw new Error(rel(furFile) + ': a fur pixel at alpha ' + F.d[i + 3] + ' (the bake takes opaque fur only)');
      rgba.set(F.d.subarray(i, i + 4), i);
      if (probe[i] !== F.d[i] || probe[i + 1] !== F.d[i + 1] || probe[i + 2] !== F.d[i + 2]) role[p] = 1;
    }
  }
  return { w: P.w, h: P.h, role, rgba };
}

/* the colours of a sheet's pictures, keyed role x RGBA, numbered role by role */
function tableOf(pics) {
  const keys = new Set();
  for (const P of pics) for (let p = 0; p < P.w * P.h; p++) if (P.rgba[p * 4 + 3]) keys.add(keyOf(P, p));
  const sorted = [...keys].sort((a, b) => a - b);
  if (sorted.length > 255) throw new Error(sorted.length + ' colours (the bake takes 255 at most, nothing cut)');
  const num = new Map();
  const table = new Uint8Array((sorted.length + 1) * 4);
  let skin0 = sorted.length + 1;
  sorted.forEach((k, i) => {
    num.set(k, i + 1);
    const r = Math.floor(k / 4294967296), v = k - r * 4294967296;
    if (r && skin0 > i + 1) skin0 = i + 1;
    table.set([(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255], (i + 1) * 4);
  });
  return { num, table, entries: sorted.length + 1, ends: [skin0, sorted.length + 1] };
}
function keyOf(P, p) {
  const i = p * 4, d = P.rgba;
  return P.role[p] * 4294967296 + ((d[i] << 24) >>> 0) + (d[i + 1] << 16) + (d[i + 2] << 8) + d[i + 3];
}

/* the PNG: numbers on top (red), the table under them, two pixels an entry,
   every pixel opaque (head-bake.mjs's form, 8 bits) */
function sheetPng(w, h, nums, T) {
  const tableRows = Math.ceil((T.entries * 2) / w);
  const H = h + tableRows;
  const px = new Uint8Array(w * H * 4);
  for (let q = 0; q < w * H; q++) px[q * 4 + 3] = 255;
  for (let q = 0; q < w * h; q++) px[q * 4] = nums[q];
  for (let e = 0; e < T.entries; e++) {
    const o = (w * h + 2 * e) * 4;
    px.set([T.table[e * 4], T.table[e * 4 + 1], 0, 255, T.table[e * 4 + 2], T.table[e * 4 + 3], 0, 255], o);
  }
  return { png: encode({ width: w, height: H, data: Buffer.from(px.buffer) }), tableRows };
}

/* the facings: cropped to the art, two see-through texels round, every cell on even texels */
function baseSheet(id, meta) {
  const pics = [];
  for (const d of DIRS) {
    if (!meta.anchors || !meta.anchors[d]) continue;
    const f = path.join(SRC, id, d + '.png');
    if (!fs.existsSync(f)) continue;
    const fur = (meta.fur && meta.fur.base || []).includes(d) ? path.join(SRC, id, d + '.fur.png') : null;
    const P = rolesOf(f, fur);
    let x0 = P.w, y0 = P.h, x1 = -1, y1 = -1;
    for (let p = 0; p < P.w * P.h; p++) {
      if (!P.rgba[p * 4 + 3]) continue;
      const x = p % P.w, y = (p / P.w) | 0;
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }
    if (x1 < 0) continue;
    const cx0 = Math.max(0, (x0 - 2) & ~1), cy0 = Math.max(0, (y0 - 2) & ~1);
    P.crop = [cx0, cy0, Math.min(P.w, x1 + 3) - cx0, Math.min(P.h, y1 + 3) - cy0];
    P.dir = d;
    P.files = [rel(f)].concat(fur ? [rel(fur)] : []);
    pics.push(P);
  }
  const fw = pics.length ? pics[0].w : 256, fh = pics.length ? pics[0].h : 256;
  if (pics.some((P) => P.w !== fw || P.h !== fh)) throw new Error(id + ': facings of different sizes');
  let W = 0, H = 0;
  for (const P of pics) { P.ax = W; W = (W + P.crop[2] + 2 + 1) & ~1; H = Math.max(H, P.crop[3]); }
  H = (H + 2 + 1) & ~1;
  const T = tableOf(pics);
  const nums = new Uint8Array(W * H);
  const cells = [];
  for (const P of pics) {
    const [cx, cy, w, h] = P.crop;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (cy + y) * P.w + cx + x;
      if (P.rgba[p * 4 + 3]) nums[y * W + P.ax + x] = T.num.get(keyOf(P, p));
    }
    cells.push([P.ax, 0, cx, cy, w, h, 0]);
  }
  return { w: W, h: H, fw, fh, nums, T, cells, dirs: pics.map((P) => P.dir), artFiles: pics.flatMap((P) => P.files), pics };
}

/* an overlay strip: as it is (even), each frame's rectangle a cell, untrimmed */
function stripSheet(id, meta, key) {
  const f = path.join(SRC, id, 'frames', key + '.png');
  if (!fs.existsSync(f)) return null;
  const fur = (meta.fur && meta.fur.frames || []).includes(key) ? path.join(SRC, id, 'frames', key + '.fur.png') : null;
  const P = rolesOf(f, fur);
  const W = (P.w + 1) & ~1, H = (P.h + 1) & ~1;
  const T = tableOf([P]);
  const nums = new Uint8Array(W * H);
  for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
    const p = y * P.w + x;
    if (P.rgba[p * 4 + 3]) nums[y * W + x] = T.num.get(keyOf(P, p));
  }
  const rects = (meta.frameOverlays || {})[key] || {};
  const frames = Object.keys(rects).sort((a, b) => Number(a) - Number(b));
  const cells = frames.map((fr) => { const [sx, sy, w, h] = rects[fr]; return [sx, sy, -1, -1, w, h, 0]; });
  return { w: W, h: H, nums, T, cells, frames: frames.map(Number), artFiles: [rel(f)].concat(fur ? [rel(fur)] : []), pics: [P] };
}

/* ── the self-check: the numbers drawn as the chip will (lookPalette.js
   entry/recol), against speciesArt.js's composition, every texel ── */
function chipColour(S, n, T) {
  if (!n) return [0, 0, 0, 0];
  const o = n * 4, a = S.T.table[o + 3];
  let c = [S.T.table[o], S.T.table[o + 1], S.T.table[o + 2]];
  if (n >= S.T.ends[0] && T) {
    const k = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / SKIN.ref;
    c = [0, 1, 2].map((q) => Math.min(255, Math.floor(T[q] * k + 0.5)));
  }
  return [c[0], c[1], c[2], a];
}
function compose(file, furFile, T) {
  const P = readPng(file);
  const out = new Uint8Array(P.d);
  if (furFile && fs.existsSync(furFile)) {
    const F = new Uint8ClampedArray(readPng(furFile).d);
    if (T) retintSkinPixels(F, T);
    for (let i = 0; i < F.length; i += 4) if (F[i + 3]) out.set(F.subarray(i, i + 4), i);
  }
  return { w: P.w, h: P.h, d: out };
}
function selfCheck(S, files, place) {
  const check = { texels: 0, off: 0 };
  const LOOKS = [null, [196, 64, 50], [74, 96, 200], [40, 28, 22]];
  for (const T of LOOKS) {
    files.forEach(([file, fur], i) => {
      const want = compose(file, fur, T);
      for (let y = 0; y < want.h; y++) for (let x = 0; x < want.w; x++) {
        const j = (y * want.w + x) * 4;
        const at = place(i, x, y);
        const got = at < 0 ? [0, 0, 0, 0] : chipColour(S, S.nums[at], T);
        const w = want.d[j + 3] ? [want.d[j], want.d[j + 1], want.d[j + 2], want.d[j + 3]] : [0, 0, 0, 0];
        check.texels++;
        if (got.some((v, k) => v !== w[k])) check.off++;
      }
    });
  }
  return check;
}

function main() {
  const out = { v: 1, version: VERSION, set: 'species', kind: 'body', bits: 8, refScale: 1, fw: 256, fh: 256,
    roles: ['keep', 'skin'], roleDefs: [SKIN], code: hashFiles(CODE_FILES), codeFiles: CODE_FILES, sheets: {} };
  const files = Object.create(null);
  let bad = 0, bytes = 0, chip = 0;
  for (const id of fs.readdirSync(SRC).sort()) {
    const mf = path.join(SRC, id, 'meta.json');
    if (!fs.existsSync(mf)) continue;
    const meta = JSON.parse(fs.readFileSync(mf, 'utf8'));
    const sheets = [];
    const B = baseSheet(id, meta);
    const baseFiles = B.dirs.map((d) => [path.join(SRC, id, d + '.png'), (meta.fur && meta.fur.base || []).includes(d) ? path.join(SRC, id, d + '.fur.png') : null]);
    const bc = selfCheck(B, baseFiles, (i, x, y) => {
      const [cx, cy, w, h] = B.pics[i].crop;
      if (x < cx || y < cy || x >= cx + w || y >= cy + h) return -1;
      return (y - cy) * B.w + B.pics[i].ax + x - cx;
    });
    sheets.push([id, B, { fw: B.fw, fh: B.fh, dirs: B.dirs }, bc]);
    for (const key of Object.keys(meta.frameOverlays || {}).sort()) {
      const S = stripSheet(id, meta, key);
      if (!S) continue;
      const fur = (meta.fur && meta.fur.frames || []).includes(key) ? path.join(SRC, id, 'frames', key + '.fur.png') : null;
      const sc = selfCheck(S, [[path.join(SRC, id, 'frames', key + '.png'), fur]], (i, x, y) => y * S.w + x);
      sheets.push([id + '@' + key, S, { frames: S.frames }, sc]);
    }
    for (const [name, S, extra, ck] of sheets) {
      const { png, tableRows } = sheetPng(S.w, S.h, S.nums, S.T);
      const ok = !ck.off && S.cells.length;
      if (!ok) bad++;
      const skinN = S.T.entries - S.T.ends[0];
      console.log(`${ok ? 'ok  ' : 'BAD '} ${name.padEnd(28)} ${String(S.w).padStart(4)}x${S.h}+${tableRows}  ${String(S.T.entries - 1).padStart(3)} colours (${skinN} skin)  ${S.cells.length} cells  check ${ck.texels} texels, ${ck.off} off`);
      out.sheets[name] = { ds: 1, bits: 8, w: S.w, h: S.h, tableRows, entries: S.T.entries, ends: S.T.ends, cells: S.cells, ...extra,
        artFiles: S.artFiles, art: hashFiles(S.artFiles), bytes: png.length };
      files[name] = png;
      bytes += png.length; chip += S.w * (S.h + tableRows);
    }
  }
  if (CHECK) {
    const file = path.join(OUT, 'roles.json');
    const on = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (on !== JSON.stringify(out) + '\n') { console.log(`  STALE: ${rel(file)} differs from a fresh bake`); bad++; }
    for (const [name, png] of Object.entries(files)) {
      const f = path.join(OUT, name + '.png');
      const a = fs.existsSync(f) ? decode(fs.readFileSync(f)) : null, b = decode(png);
      if (!a || a.width !== b.width || a.height !== b.height || Buffer.compare(Buffer.from(a.data), Buffer.from(b.data))) { console.log(`  STALE: ${rel(f)} differs from a fresh bake`); bad++; }
    }
  } else {
    fs.mkdirSync(OUT, { recursive: true });
    for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png')) fs.unlinkSync(path.join(OUT, f));
    for (const [name, png] of Object.entries(files)) fs.writeFileSync(path.join(OUT, name + '.png'), png);
    fs.writeFileSync(path.join(OUT, 'roles.json'), JSON.stringify(out) + '\n');
  }
  console.log(`${Object.keys(files).length} sheets, ${(bytes / 1024).toFixed(0)} KB of PNG, ${(chip / 1024).toFixed(0)} KB on the chip (a byte a texel)`);
  console.log(bad ? `${bad} sheet(s) failed` : (CHECK ? 'the numbers on disk are a fresh bake' : `wrote ${rel(OUT)}/`));
  process.exit(bad ? 1 : 0);
}

main();

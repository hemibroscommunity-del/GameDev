#!/usr/bin/env node
/* ═══ v2.3.7087: THE PAINTED BRO, ONE POSE, PREPARED FOR THE GAME'S OWN BAKES (card ART) ═══
 *
 * The owner, 2026-12-02, on the one-pose remake test (/tools/bro-test/):
 * "Yes the digitally painted version I liked and it passed", then, asked
 * whether to see it in the game first: "See first".  This puts that ONE
 * picture (the bro standing, facing the camera) through the bakes the game's
 * own body goes through, so `?paintedbro=1` can show it in BroTown: lit,
 * recoloured, in armour.  Notes: docs/plan/census/ART-painted.md.
 *
 *   node tools/art/painted-bro.mjs --from <picture.png>   the owner's picture
 *   node tools/art/painted-bro.mjs --stand-in             a painted-like stand-in
 *                                                          made from today's frame
 * then (each prints what it found):
 *   node tools/art/role-bake.mjs --set paintedbody       the colour numbers
 *   node tools/art/shape-bake.mjs                        the light's shapes
 *
 * WHAT IT WRITES: assets/painted-bro/stand-south.png, the picture on the
 * game's 256 x 256 frame, full colour (a supplied source, outside public/:
 * the game loads only what the role bake makes of it, 255 colours at most),
 * and assets/painted-bro/report.json (what was done to it).
 *
 * THE CUT AND THE GRID: the test page's (public/tools/bro-test/app.js): the
 * background's colour is the commonest round the border, a pixel within 60
 * of it is cut (a soft edge between 60 and 120, as process.js keyOut); the
 * whole square scaled to 256 (a box filter: each 256 pixel the mean of its
 * block, colours weighted by alpha).
 *
 * HELD TO TODAY'S OUTLINE.  Everything fitted to the body -- the armour's
 * masks, the gear's per-frame fit, the head pieces' anchors, the look
 * sheet's cells -- was measured on today's silhouette.  The picture passed
 * the test within 2 px, so its colours are kept and its silhouette is
 * today's: a pixel today's frame does not draw is dropped, one it draws and
 * the picture left clear takes the colour of the picture's nearest drawn
 * pixel, and today's edge alpha (its soft rim) is kept.  The report says how
 * many of each: the honest size of the change.
 */
import fs from 'node:fs';
import path from 'node:path';
import { decode, encode } from '../png.mjs';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const TODAY = path.join(REPO, 'public/sprites/player/stand-south.png');
const OUT_DIR = path.join(REPO, 'assets/painted-bro');
const F = 256;
const argOf = (n) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : null; };

const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

/* ── the owner's picture: cut, then to the grid ── */
function cutOut(img) {
  const { width: w, height: h } = img;
  const d = new Uint8ClampedArray(img.data);
  let clear = 0, n = 0;
  for (let i = 3; i < d.length; i += 4 * 97) { n++; if (d[i] < 250) clear++; }
  if (n && clear / n > 0.05) return { d, w, h, keyed: false };
  const counts = new Map();
  let best = 0, bestN = 0;
  const bucket = (i) => ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
  const border = [];
  for (let x = 0; x < w; x += 2) border.push((0 * w + x) * 4, ((h - 1) * w + x) * 4);
  for (let y = 0; y < h; y += 2) border.push((y * w) * 4, (y * w + w - 1) * 4);
  for (const i of border) { const b = bucket(i); const m = (counts.get(b) || 0) + 1; counts.set(b, m); if (m > bestN) { bestN = m; best = b; } }
  let br = 0, bg = 0, bb = 0, bn = 0;
  for (const i of border) if (bucket(i) === best) { br += d[i]; bg += d[i + 1]; bb += d[i + 2]; bn++; }
  br /= bn; bg /= bn; bb /= bn;
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i] - br, d[i + 1] - bg, d[i + 2] - bb);
    if (dist < 60) d[i + 3] = 0;
    else if (dist < 120) d[i + 3] = Math.round(d[i + 3] * (dist - 60) / 60);
  }
  return { d, w, h, keyed: true, bg: [br, bg, bb].map(Math.round) };
}

function toGrid({ d, w, h }) {
  const s = Math.min(w, h), ox = (w - s) >> 1, oy = (h - s) >> 1;
  const out = new Uint8ClampedArray(F * F * 4);
  const k = s / F;
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
    const x0 = ox + Math.floor(x * k), x1 = ox + Math.max(Math.floor(x * k) + 1, Math.floor((x + 1) * k));
    const y0 = oy + Math.floor(y * k), y1 = oy + Math.max(Math.floor(y * k) + 1, Math.floor((y + 1) * k));
    let r = 0, g = 0, b = 0, a = 0, c = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      const i = (yy * w + xx) * 4, al = d[i + 3];
      r += d[i] * al; g += d[i + 1] * al; b += d[i + 2] * al; a += al; c++;
    }
    const o = (y * F + x) * 4;
    if (a > 0) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; }
    out[o + 3] = a / c;
  }
  return out;
}

/* ── held to today's outline ── */
function holdToOutline(p, t) {
  const N = F * F;
  const out = new Uint8ClampedArray(N * 4);
  /* the picture's drawn pixels, and for each pixel the nearest of them (a
     breadth-first sweep: a few pixels at most, the test held him within 2) */
  const src = new Int32Array(N).fill(-1);
  const q = [];
  for (let i = 0; i < N; i++) if (p[i * 4 + 3] > 128) { src[i] = i; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % F, y = (i / F) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= F || ny >= F) continue;
      const j = ny * F + nx;
      if (src[j] < 0) { src[j] = src[i]; q.push(j); }
    }
  }
  let dropped = 0, filled = 0, kept = 0, farthest = 0;
  for (let i = 0; i < N; i++) {
    const ta = t[i * 4 + 3], pa = p[i * 4 + 3];
    if (!ta) { if (pa > 128) dropped++; continue; }
    const s = pa > 128 ? i : src[i];
    if (s < 0) continue;
    if (s !== i) { filled++; farthest = Math.max(farthest, Math.abs((s % F) - (i % F)) + Math.abs(((s / F) | 0) - ((i / F) | 0))); } else kept++;
    out[i * 4] = p[s * 4]; out[i * 4 + 1] = p[s * 4 + 1]; out[i * 4 + 2] = p[s * 4 + 2];
    out[i * 4 + 3] = ta;   /* today's alpha: his rim exactly as the masks know it */
  }
  return { out, dropped, filled, kept, farthest };
}

/* ── the stand-in: today's frame, softened and shaded like a painting ── */
function standIn(t) {
  const N = F * F;
  const fam = new Uint8Array(N);   /* 0 clear, 1 outline/dark, 2 skin, 3 trousers, 4 other */
  for (let i = 0; i < N; i++) {
    const o = i * 4, r = t[o], g = t[o + 1], b = t[o + 2], a = t[o + 3];
    if (!a) continue;
    if (lum(t, o) < 45) fam[i] = 1;
    else if (r > g && g >= b && r - b > 30 && r > 90 && r - g > 25 && g < 0.8 * r) fam[i] = 2;
    else if (g >= r - 10 && g > b + 8 && r < 150) fam[i] = 3;
    else fam[i] = 4;
  }
  /* the distance to his edge: a dome to light */
  const D = new Float32Array(N).fill(1e9);
  for (let i = 0; i < N; i++) if (!t[i * 4 + 3]) D[i] = 0;
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) { const i = y * F + x; if (x) D[i] = Math.min(D[i], D[i - 1] + 1); if (y) D[i] = Math.min(D[i], D[i - F] + 1); }
  for (let y = F - 1; y >= 0; y--) for (let x = F - 1; x >= 0; x--) { const i = y * F + x; if (x < F - 1) D[i] = Math.min(D[i], D[i + 1] + 1); if (y < F - 1) D[i] = Math.min(D[i], D[i + F] + 1); }
  const H = (i) => Math.sqrt(Math.min(D[i], 9) / 9);
  const out = new Uint8ClampedArray(t);
  const R = 2;
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
    const i = y * F + x, f = fam[i];
    if (f <= 1) continue;
    /* soften: the mean of its own family within R (the painting's blend) */
    let r = 0, g = 0, b = 0, c = 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= F || ny >= F) continue;
      const j = ny * F + nx;
      if (fam[j] !== f) continue;
      const w = 1 / (1 + dx * dx + dy * dy);
      r += t[j * 4] * w; g += t[j * 4 + 1] * w; b += t[j * 4 + 2] * w; c += w;
    }
    r /= c; g /= c; b /= c;
    /* light from the upper left on the dome, in smooth steps (a painting) */
    const hx = (x > 0 && x < F - 1) ? H(i + 1) - H(i - 1) : 0;
    const hy = (y > 0 && y < F - 1) ? H(i + F) - H(i - F) : 0;
    const shade = 1 + 0.5 * (-hx * 0.7 - hy * 0.7) + 0.14 * (H(i) - 0.5) - 0.08 * (y / F - 0.5);
    out[i * 4] = r * shade; out[i * 4 + 1] = g * shade; out[i * 4 + 2] = b * shade;
  }
  return out;
}

function countColours(d) {
  const s = new Set();
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) s.add((d[i] << 24 | d[i + 1] << 16 | d[i + 2] << 8 | d[i + 3]) >>> 0);
  return s.size;
}

function main() {
  const today = decode(fs.readFileSync(TODAY));
  if (today.width !== F || today.height !== F) throw new Error('stand-south.png is not 256 x 256');
  const t = today.data;
  let pic, report;
  if (process.argv.includes('--stand-in')) {
    pic = standIn(t);
    report = { source: 'stand-in: today\'s stand-south.png, softened (a 5 x 5 mean within each colour family) and shaded by a dome lit from the upper left (tools/art/painted-bro.mjs standIn)', standIn: true };
  } else {
    const file = argOf('--from');
    if (!file) { console.log('usage: --from <picture.png> | --stand-in'); process.exit(2); }
    const raw = fs.readFileSync(file);
    const img = decode(raw);
    const cut = cutOut(img);
    const grid = toGrid(cut);
    const held = holdToOutline(grid, t);
    pic = held.out;
    report = { source: path.basename(file), bytes: raw.length, size: [img.width, img.height], keyed: cut.keyed, background: cut.bg || null,
      outline: { kept: held.kept, filled: held.filled, dropped: held.dropped, farthestFill: held.farthest } };
  }
  report.colours = countColours(pic);
  report.todayColours = countColours(t);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'stand-south.png'), encode({ width: F, height: F, data: pic }));
  fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 1) + '\n');
  console.log(JSON.stringify(report));
}
main();

/* Import one painted 6 × 6 source sheet into the field and its Codex.
 * node tools/art/elemental-poses.mjs M024 Thunderbird.png
 * Rows S, SE, E, NE, N hold four travel poses then wind-up and release.
 * The final row is the collapse and remains. Reuse the same palette for
 * all headings and the existing combat clocks, including hit reactions. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { encodePng, verifyPng } from '../assets/finish.mjs';
import { reduce256 } from '../../public/tools/style/quant256.js';
import { decode, encode } from '../png.mjs';
import { BESTIARY } from '../../src/data/fieldArt.js';

const [id, path] = process.argv.slice(2);
const index = BESTIARY.findIndex(a => a.id === id);
assert(['M014', 'M024', 'M028'].includes(id) && index >= 0 && path, 'Expected M014, M024 or M028 and a source PNG');
const entry = BESTIARY[index], dir = 'public/sprites/field/';
const pic = decode(readFileSync(path));
const { width: w, height: h, data } = pic;
const N = 96, tile = N * N, sheetWidth = 9 * N, sheetHeight = 8 * N;
const cells = Array.from({ length: 36 }, () => []);
const label = new Uint8Array(w * h);

// A tip can reach across the nominal grid. Split by connected silhouette
// first, then assign each complete shape to the cell containing its centre.
for (let p = 0; p < label.length; p++) {
  if (label[p] || data[p * 4 + 3] < 60) continue;
  const queue = [p];
  label[p] = 255;
  let l = w, t = h, r = 0, b = 0;
  for (const i of queue) {
    const x = i % w, y = Math.floor(i / w);
    l = Math.min(l, x); r = Math.max(r, x);
    t = Math.min(t, y); b = Math.max(b, y);
    for (const j of [i - 1, i + 1, i - w, i + w]) {
      if (j < 0 || j >= label.length || label[j] || Math.abs(j % w - x) > 1 || data[4 * j + 3] < 60) continue;
      label[j] = 255;
      queue.push(j);
    }
  }
  if (queue.length < 22) continue;
  const n = Math.floor((l + r) * 3 / w) + 6 * Math.floor((t + b) * 3 / h);
  cells[n].push({ l, r, t, b, area: queue.length });
  for (const i of queue) label[i] = n + 1;
}
const frames = cells.map((parts, n) => {
  const body = parts.sort((a, b) => b.area - a.area)[0];
  assert(body && body.area > (n < 30 ? 4000 : 250), 'Missing pose ' + n);
  return body;
});
const scale = 85 / Math.max(...frames.map(f => Math.max(f.r - f.l + 1, f.b - f.t + 1)));
const pixels = new Uint8Array(36 * tile * 4);
for (const [n, f] of frames.entries()) {
  const cx = (f.l + f.r + 1) / 2;
  const cy = (f.t + f.b + 1) / 2;
  // The bird's feet stay steady while the wings rise. Foam and smoke
  // settle to the ground as the silhouette gets smaller.
  const base = n >= 30 ? 91 : id === 'M024' ? 89 : 0;
  const y0 = base ? f.b + 1 - base / scale : cy - 48 / scale;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 0, red = 0, green = 0, blue = 0;
    for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) {
      const sx = Math.floor(cx + (x - 48 + (j + .5) / 3) / scale);
      const sy = Math.floor(y0 + (y + (k + .5) / 3) / scale);
      const i = sy * w + sx;
      if (sx < 0 || sx >= w || label[i] !== n + 1) continue;
      const v = data[4 * i + 3];
      a += v; red += v * data[4 * i]; green += v * data[4 * i + 1]; blue += v * data[4 * i + 2];
    }
    if (a < 9 * 24) continue;
    pixels.set([Math.round(red / a), Math.round(green / a), Math.round(blue / a), Math.round(a / 9)], (n * tile + y * N + x) * 4);
  }
}
const { idx, pal } = reduce256(pixels, N, 36 * N);
const faces = {};
const rows = { S: 0, SE: 1, E: 2, NE: 3, N: 4, NW: 3, W: 2, SW: 1 };
const move = id === 'M024' ? [1, 0, 2, 3, 1, 0, 2, 3] : [0, 1, 2, 3, 0, 1, 2, 3];
const idle = id === 'M024' ? [0, 2, 3, 2] : [0, 1, 0, 3];
const release = [0, 1, 4, 5, 5, 3, 0]; // frame three is the worker's contact
const flinch = [0, 3, 1, 0];
const sword = [0, 3, 1, 2, 3, 0], bow = [0, 1, 3, 3, 1, 0], staff = [0, 2, 1, 4, 1, 0];
const heavy = [0, 1, 3, 3, 2, 0], arrow = [0, 3, 2, 3, 1, 0], spell = [0, 1, 4, 2, 3, 0];
let top = N;
for (const [face, row] of Object.entries(rows)) {
  const mirror = face.includes('W'), page = new Uint8Array(sheetWidth * sheetHeight);
  const local = pose => row * 6 + pose;
  const poses = [...[...idle, ...move, ...release, ...flinch].map(local),
    local(0), local(3), 30, 31, 32, 33, 34, 35,
    ...[...sword, ...bow, ...staff, ...heavy, ...arrow, ...spell].map(local), 35];
  assert.equal(poses.length, 68);
  for (const [f, pose] of poses.entries()) {
    const x0 = f % 9 * N, y0 = Math.floor(f / 9) * N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = idx[pose * tile + y * N + (mirror && pose < 30 ? N - x - 1 : x)];
      if (f < 12 && pal[c * 4 + 3] > 128) top = Math.min(top, y);
      page[(y0 + y) * sheetWidth + x0 + x] = c;
    }
  }
  const png = await encodePng(page, pal, sheetWidth, sheetHeight);
  await verifyPng(png, page, pal, sheetWidth, sheetHeight, face);
  faces[face] = id + '-' + face + '-' + createHash('sha256').update(png).digest('hex').slice(0, 10) + '.png';
  writeFileSync(dir + faces[face], png);
}
const file = 'src/data/fieldArt.js', orig = readFileSync(file, 'utf8');
assert(orig.includes(JSON.stringify(entry)));
const next = { ...entry, faces, head: (N - top) / N };
writeFileSync(file, orig.replace(JSON.stringify(entry), JSON.stringify(next)));
const portrait = 'public/sprites/bestiary/portraits.png';
const atlas = decode(readFileSync(portrait));
assert.equal(atlas.width, 6 * N);
const start = (Math.floor(index / 6) * N * atlas.width + index % 6 * N) * 4;
for (let y = 0; y < N; y++) {
  atlas.data.set(pixels.subarray(y * N * 4, (y + 1) * N * 4), start + y * atlas.width * 4);
}
writeFileSync(portrait + '.tmp', encode(atlas));
renameSync(portrait + '.tmp', portrait);
for (const old of Object.values(entry.faces)) if (!Object.values(faces).includes(old)) unlinkSync(dir + old);
console.log(id, entry.name, Object.keys(faces).length, 'directions,', pal.length / 4, 'colors');

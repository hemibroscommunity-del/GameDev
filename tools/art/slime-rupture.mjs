/* node tools/art/slime-rupture.mjs
 * A blue slime under pressure. No external images or packages. Bake the
 * liquid surface and its lighting map together so even the largest pose
 * on a phone is a single indexed sprite, with no filter or per-kill bake.
 */
import { writeFileSync } from 'node:fs';
import { encodeIndexedPng } from '../../public/tools/world/core/png8.js';
import { shapeOf } from './shape-bake.mjs';

const W = 256, N = 16;
const { sin, cos, exp, abs, sqrt, max, min, PI } = Math;
const clip = x => min(1, max(0, x));
const sq = x => x * x;
const TAU = 2 * PI;
const light = a => exp(-sq(a));
const dist = (x, y) => sqrt(x * x + y * y);
const join = (a, b, r) => min(a, b) - sq(max(r - abs(a - b), 0)) / (4 * r);
const noise = (x, y) => sin(x * 1.53 + cos(y * 1.95)) * cos(y + x * .97) + .55 * sin(y * 2.88 - x * 1.67) * cos(x * 2.17 + y * .49);
const sky = ['041436', '052957', '073f87', '075cbb', '1688dc', '27beee', '61e1ff', 'b8f9ff', 'f9ffff'];
const amber = ['953b26', 'ff964c', 'ffdb88', 'ffffd5'];
function colour(stops, k, a = 255) {
  const t = clip(k) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(t));
  const c = (n, o) => parseInt(stops[n].slice(o, o + 2), 16);
  return [...[0, 2, 4].map(o => Math.round(c(i, o) * (1 - t + i) + c(i + 1, o) * (t - i))), a];
}
const pal = [[0, 0, 0, 0]];
for (let i = 0; i < 176; ++i) pal.push(colour(sky, i / 175));
for (let i = 0; i < 15; ++i) pal.push(colour(amber, i / 14));
for (let a = 1; a <= 8; ++a) for (let i = 0; i < 8; ++i) pal.push(colour(sky, i / 7, a * 28));
const ink = (v, a, warm) => a < 0.05 ? 0 : a < .945 ? 192 + Math.max(0, Math.round(a * 9) - 1) * 8 + Math.round(clip(v) * 7) :
  warm > .34 ? 177 + Math.round(clip(warm + v * .23 - .24) * 14) : 1 + Math.round(clip(v) * 175);

// The skirt lifts into a sphere as the surface tenses. The high-frequency
// highlights follow the changing surface normals rather than camera space.
function inflate(t) {
  const xRadius = 97 - 16 * t, yRadius = 63 + 17 * t;
  const wobble = sin(3 * PI * t), cy = 220 - yRadius;
  const pearls = [];
  for (let i = 0; i < 29; i++) {
    const x = 0.77 * sin(i * 37.2 + 1.8);
    const z = ((i * .619 + .1 + .31 * t) % 1);
    pearls.push([x + .044 * sin(7 * z + i), (0.8 - 1.6 * z) * sqrt(1 - x * x), 1.5 + 3.6 * sq(sin(i * 11))]);
  }
  function surface(x, y) {
    const v = (y - cy) / yRadius;
    const u = (x + wobble * 3 * (1 - v) + 2 * sin(v * 5 - 5 * t)) / (xRadius * (1 + v * .24 * (1 - t)));
    let d = (dist(u, v) - 1) * yRadius;
    for (let j = -2; j <= 2; j++) {
      const r = (1 - t) * (21 + 4 * sin(j * 1.8 + t * 8));
      if (r) d = join(d, dist((x - j * 40 * (1 - t)) * .79, y - (218 - r - j * j * 5)) - r, 17 * (1 - t));
    }
    const wave = noise(x / 18 + t, y / 19 + t * 2) + .3 * noise(x / 8, y / 9 - t * 3);
    return d + wave * (1.4 - t) + .19 * noise(x / 2, y / 2);
  }
  return (x, y) => {
    const d = surface(x, y);
    if (d > .9) return 0;
    const u = x / xRadius, v = (y - cy) / yRadius;
    const r = dist(u, v);
    const a = Math.atan2(v, u);
    const dx = surface(x + 1.3, y) - surface(x - 1.3, y);
    const dy = surface(x, y + 1.3) - surface(x, y - 1.3);
    const z = sqrt(max(0, 1 - sq(clip(1 + d / yRadius))));
    const glare = clip((-.47 * dx - .84 * dy) * r / 2.4 + z * .9);
    const vein = noise(u * 4 - t, v * 5 - 1.5 * t) + .27 * noise(u * 12, v * 13 - t);
    const grit = noise(x * .55, y * .53 - t * 3) * .018;
    const rim = light((d + 3) / 2.2), arc = light((d + 10 + vein * 1.7) / 5);
    const window = (u + .37) * .82 - (v + .55) * .57;
    const side = (u + .37) * .57 + (v + .55) * .82;
    const gleam = light(window / .27) * light((side + vein * .019) / .087);
    const gleam2 = light((window + .17) / .071) * light((side + .12) / .042);
    const swirl = sin(19 * (1 - z) + a * 2 - 5 * t + 1.8 * vein);
    let l = .29 + .11 * (1 - r) - .093 * v + .055 * vein + .043 * swirl + grit;
    l += .13 * glare ** 5 + .15 * glare ** 10 + .42 * gleam + .69 * gleam2;
    l += .34 * rim + .135 * arc + .13 * light((d + 6 + 2 * swirl) / 1.6) - .16 * light(d);
    l += .25 * light((r - .83 - .035 * vein) / .05) * clip(v * 1.7);
    l += .69 * (t ** 2.7) * light(r / .53) + (t ** 4) * .3 * light(sin(8 * a + 2 * r + .4 * vein) / .19) * (1 - r);
    for (const [px, py, rad] of pearls) {
      const xx = (u - px) * xRadius, yy = (v - py) * yRadius;
      if (abs(xx) > 7 || abs(yy) > 7) continue;
      const q = dist(xx, yy) / rad;
      if (q < 1.3) {
        l += .19 * light((q - .88) / .16) + .6 * light(dist(xx / rad + .32, yy / rad + .44) / .29) - .13 * light(q / .9);
      }
    }
    const warm = clip(u * 1.5) * light((v + .26) / .29) * (.8 * rim + .5 * arc + .2 * vein);
    return ink(l, clip(.55 - d * .75), warm);
  };
}

// A shell tearing from the middle. Separate the beads from the flukes
// before the filaments snap. All follow one ballistic arc per direction.
function burst(t) {
  const s = 1 - (1 - t) ** 3;
  const drops = [];
  for (let i = 0; i < 44; i++) {
    const a = TAU * (i / 44 + .018 * sin(i * 2.8));
    const r = (61 + 53 * s) * (.78 + .22 * sin(i * 21.69));
    const major = i % 4 === 0;
    const size = (major ? 10 + sin(i * 2.1) * 4 : 1.7 + 4.8 * sq(sin(i * 5.6))) * (1 - .7 * t);
    const travel = r + 6 * sin(i * 9) * t;
    const phi = a + .14 * s * sin(i * 15);
    const x = travel * cos(phi), y = travel * sin(phi) * .84 + 46 * t * t - 31 * t;
    const back = max(0, 1 - t * 1.47);
    drops.push({ x, y, dx: cos(phi), dy: sin(phi), size, len: major ? back * (54 + 19 * cos(i * 1.2)) + 3 : back * 6 });
  }
  const radius = 82 * clip(1 - t * 2.4);
  const core = 1 - clip(t * 2.5);
  return (x, v) => {
    const y = v - 130, u = dist(x, y), a = Math.atan2(y, x);
    const grain = noise(x / 10, y / 13 - t * 2) * .65 + noise(x / 3, y / 3) * .24;
    const spikes = .5 + .5 * sin(11 * a + .6 * sin(17 * a) + .7 * sin(7 * a) + u * .013);
    const flare = .5 + .5 * cos(9 * a + .43 * sin(21 * a));
    const star = (.48 + .35 * spikes ** 5 + .2 * flare ** 4) * radius;
    let d = radius ? u - radius * (.94 + spikes * .45 * sin(t * PI * 2.38)) : 99;
    let edge = 0;
    for (const p of drops) {
      const xx = x - p.x, yy = y - p.y;
      const along = -(xx * p.dx + yy * p.dy);
      if (along < -p.size - 4 || along > p.len + p.size + 4) continue;
      const cross = xx * p.dy - yy * p.dx;
      const k = clip(along / p.len);
      const w = p.size * (1 - .84 * k + .11 * sin(9 * k));
      const off = cross + .11 * p.len * sin(k * PI);
      const q = dist(off, along - k * p.len) - w;
      if (q < d) edge = clip(1 - abs(q) / (w + .1)) * (.63 - .3 * (xx + yy < 0 ? -1 : 1));
      d = join(d, q, max(.25, core * 7));
    }
    d += .43 * grain * (1 - .8 * t);
    if (d > .9) return 0;
    let l = .22 + .11 * grain + .2 * spikes + .35 * edge;
    l += .42 * light((d + 1.65) / 1.13) + .2 * light((d + 4 + grain) / 2);
    if (core > 0) {
      l += core * (1.15 * light(u / (24 + star * .35)) + .53 * light((u - star) / 2.8));
      if (u < star * .83) l = 1;
    }
    return ink(l, clip(.57 - d * .78), 0);
  };
}

const w = W * N, arr = new Uint8Array(w * W), frames = [];
for (let i = 0; i < N; i++) {
  const sample = i < 7 ? inflate(i / 6) : burst((i - 6.5) / 9);
  frames.push({ x: i * W, y: 0, w: W, h: W });
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    arr[y * w + i * W + x] = sample(x + .5 - W / 2, y + .5);
  }
}
// Two joining fingers can surround a few pixels of solvent. Fill these
// pockets with pale translucent-looking (but fully opaque) liquid. Only
// the free outer edge can have partial alpha (TRAPS section 246).
const flooded = new Uint8Array(arr.length), todo = [0];
while (todo.length) {
  const k = todo.pop();
  if (flooded[k] || pal[arr[k]][3] === 255) continue;
  flooded[k] = 1;
  if (k >= w) todo.push(k - w);
  if (k < arr.length - w) todo.push(k + w);
  if (k % w > 0) todo.push(k - 1);
  if (k % w < w - 1) todo.push(k + 1);
}
for (let i = 0; i < arr.length; i++) if (!flooded[i] && pal[arr[i]][3] < 255) arr[i] = 126;
const sheet = await encodeIndexedPng(arr, new Uint8Array(pal.flat()), w, W);
const shape = await shapeOf(sheet, frames, false, true);
const grey = Uint8Array.from({ length: 1024 }, (_, k) => k % 4 === 3 ? 255 : k >> 2);
const heights = await encodeIndexedPng(shape.bytes, grey, shape.qw, shape.qh);
for (const [path, data] of [['sprites', sheet], ['world/shapes', heights]]) {
  writeFileSync(new URL('../../public/' + path + '/monsters/slime-rupture-v1.png', import.meta.url), data);
}

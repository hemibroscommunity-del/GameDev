/*
 * Re-pose the painted 12-frame profile run. West uses its mirror.
 *
 *   node tools/art/figure-render/newbro-east.mjs [--check]
 *
 * Source files in assets/character animations/newbro-east are the registered
 * strips and head measurements before this pass (newbro-strip + newbro-gear).
 * Rebuild from those, never from an already posed public sheet. All coordinates
 * here are 128px cell coordinates. newBroRun uses doubled coordinates.
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodePng8 } from '../../../src/rendering/png8Decode.js';
import { encodeIndexedPng } from '../../../public/tools/world/core/png8.js';

const root = new URL('../../../', import.meta.url);
const source = new URL('assets/character animations/newbro-east/', root);
const target = new URL('public/sprites/newbro/', root);
const tables = new URL('src/rendering/newBroRun.js', root);
const anchors = JSON.parse(readFileSync(new URL('anchors.json', source), 'utf8'));
const check = process.argv.includes('--check');
const cell = 128, frames = 12, width = cell * frames;

// Register both limbs independently on each drawing. In each pair, the
// first leg lands at the beginning of this step, the second swings through.
// The first arm is the one coming forward as the first leg lands.

// Source hip centers.
const hips = [[55, 74], [55, 77], [55, 76], [56, 70], [55, 70], [55, 70], [55, 74], [55, 77], [55, 76], [55, 76], [55, 70], [55, 70]];

// Knee, ankle, toe.
const legs = [
  [[72,86,80,104,92,102], [45,87,25,86,22,95]],
  [[72,88,70,104,80,109], [48,95,31,95,29,105]],
  [[66,91,61,104,71,109], [53,93,34,93,32,103]],
  [[57,88,53,104,63,109], [65,85,48,92,51,101]],
  [[47,87,31,101,37,110], [73,74,67,93,76,98]],
  [[42,85,25,90,24,100], [78,80,84,97,96,95]],
  [[72,86,80,104,92,102], [46,87,26,85,21,94]],
  [[72,88,70,104,80,109], [48,95,31,95,29,105]],
  [[66,91,61,104,71,109], [51,92,34,91,30,100]],
  [[58,88,53,104,63,109], [64,86,43,91,42,101]],
  [[47,87,31,101,37,110], [73,74,67,93,76,98]],
  [[42,85,25,90,24,100], [78,80,84,97,96,95]]
];

// Shoulder, elbow, grip.
const arms = [
  [[58,47,73,57,85,50], [56,46,40,49,33,62]],
  [[58,51,71,61,85,57], [56,51,43,54,36,64]],
  [[57,51,62,63,76,68], [54,51,48,61,48,68]],
  [[56,45,52,57,62,67], [62,46,63,56,64,64]],
  [[56,44,43,50,46,65], [62,46,69,55,81,57]],
  [[56,43,40,46,29,56], [61,46,77,53,86,45]],
  [[60,47,79,56,87,49], [56,46,37,49,29,60]],
  [[58,51,74,61,84,55], [55,51,42,53,36,64]],
  [[58,51,67,64,78,67], [55,51,43,56,42,69]],
  [[57,51,56,65,68,71], [55,52,50,60,51,65]],
  [[55,44,44,50,44,62], [60,46,70,56,83,52]],
  [[56,44,39,45,30,54], [61,46,77,50,87,41]]
];

// A single leg over one loop. Contact, load, pass, toe-off, flight,
// heel recovery and a bent-knee approach. The ankle tracks back about
// nine pixels per frame during stance.
const stride = [
  [70,86,72,102.7,83,106.6],
  [71,88,63,104,73,109],
  [67,91,54,104,64,109],
  [57,91,45,104,55,109],
  [47,88,36,100,43,110.5],
  [41,85,27,92,28,103],
  [43,86,26,86,23,96],
  [49,90,30,86,26,96],
  [56,91,36,84,31,94],
  [63,87,42,84,38,94],
  [71,84,58,94,65,102],
  [72,81,69,97,80,102]
];

// The opposite elbow and grip. The arm folds as the heel lifts.
const swing = [
  [70,59,82,48],
  [69,63,82,55],
  [63,65,77,62],
  [52,62,65,66],
  [43,56,48,68],
  [40,51,38,64],
  [40,52,37,65],
  [43,56,44,69],
  [47,60,55,70],
  [56,62,69,66],
  [66,59,79,55],
  [70,56,82,46]
];

// Vertical motion repeats once per footfall.
const crown = [16, 18, 16, 14, 13, 14];
const pelvis = [72, 74, 73, 71, 69, 70];

function armPose(i, side) {
  // At the crossing, the far wrist is occluded in the source drawing.
  if (i === 3 && side) return [63,56,64,63];
  if (i === 8 && side) return [43,55,46,66];
  if (i === 9) return side ? [48,60,51,65] : [57,59,70,63];
  return swing[i % 6 + 6 * side];
}

function bind(i, recoveryOnly = false) {
  const step = i % 6;
  const lift = crown[step] - anchors[i].head.top[1] / 2;
  const pins = [];
  const pin = (x, y, u, v, weight = 1) => pins.push([u, v, x, y, weight]);
  function bone(x, y, u, v, x2, y2, u2, v2, weight = 1) {
    pin(x, y, u, v, weight);
    pin((x + x2) / 2, (y + y2) / 2, (u + u2) / 2, (v + v2) / 2, weight);
    pin(x2, y2, u2, v2, weight);
  }

  for (let side = recoveryOnly ? 1 : 0; side < 2; side++) {
    const [x, y, ax, ay, tx, ty] = legs[i][side];
    const [kx, ky, ankleX, ankleY, toeX, toeY] = stride[step + 6 * side];
    // The far sole is one pixel thinner at contact and toe-off.
    const sole = !side && (i === 6 || i === 10) ? 0.8 : 0;
    bone(...hips[i], 55, pelvis[step], x, y, kx, ky);
    bone(x, y, kx, ky, ax, ay, ankleX, ankleY + sole, 1.7);
    bone(ax, ay, ankleX, ankleY + sole, tx, ty, toeX, toeY + sole, 2);

    // Hold the boot's width as it rolls. Its two edges rotate around
    // the ankle-to-toe axis independently of the angle of the shin.
    const before = Math.atan2(ty - ay, tx - ax);
    const after = Math.atan2(toeY - ankleY, toeX - ankleX);
    for (const t of [0, 0.5, 1]) for (const d of [-3.5, 3.5]) {
      pin(ax + t * (tx - ax) - d * Math.sin(before),
          ay + t * (ty - ay) + d * Math.cos(before),
          ankleX + t * (toeX - ankleX) - d * Math.sin(after),
          ankleY + sole + t * (toeY - ankleY) + d * Math.cos(after), 1.3);
    }

    const [sx, sy, ex, ey, mx, my] = arms[i][side];
    const [u, v, gx, gy] = armPose(i, side);
    bone(sx, sy, sx + 2, sy + lift, ex, ey, u, v);
    bone(ex, ey, u, v, mx, my, gx, gy);
    if (step !== 3 || !side) {
      for (const d of [3, -3]) pin(mx + d, my, gx + d, gy, 1.5);
      for (const d of [3, -3]) pin(mx, my + d, gx, gy + d, 1.5);
    }
  }

  // Neck, belt and the outside of the raised thigh at toe-off.
  for (const y of [23, 35, 39]) for (const x of [52, 59, 66, 71]) pin(x, y - lift, x, y, 2);
  pin(52, hips[i][1] - 10, 53, pelvis[step] - 10, 2);
  pin(65, hips[i][1] - 10, 66, pelvis[step] - 10, 2);
  if (step === 4) {
    pin(70, 69, 70, 76, 1.8);
    pin(77, 71, 76, 80, 2);
  }
  return { pins, lift };
}

// Inverse rigid moving least squares. Fit a local rotation and translation
// to nearby bone pins at the destination pixel center. Inverse sampling
// leaves no gaps. Every layer then uses the very same source pixel.
function inverse(x, y, { pins, lift }) {
  const collar = Math.max(26, 39 - Math.max(0, x - 74) * 2);
  if (y <= collar) return [x, y - lift];  // translate the entire head intact
  let u = 0, v = 0, a = 0, b = 0, dot = 0, cross = 0, total = 0;
  for (const [tx, ty, sx, sy, bias] of pins) {
    const d = (tx - x) ** 2 + (ty - y) ** 2 + 8;
    const weight = bias / (d * d);
    u += tx * weight;
    v += ty * weight;
    a += sx * weight;
    b += sy * weight;
    total += weight;
    dot += weight * (tx * sx + ty * sy);
    cross += weight * (tx * sy - ty * sx);
  }
  u /= total;
  v /= total;
  a /= total;
  b /= total;
  dot -= total * (u * a + v * b);
  cross -= total * (u * b - v * a);
  const length = Math.sqrt(dot * dot + cross * cross) || 1;
  const cos = dot / length, sin = cross / length;
  const sx = a + cos * (x - u) - sin * (y - v);
  const sy = b + sin * (x - u) + cos * (y - v);
  const blend = Math.min(1, (y - collar) / 5);
  return [x + (sx - x) * blend, y - lift + (sy - y + lift) * blend];
}

const rig = Array.from({ length: frames }, (_, i) => bind(i));
const recovery = bind(3, true);

function sourcePixel(i, x, y) {
  // In frame 3 the drawings of both feet touch. Lifting the near boot
  // reveals the hidden planted shin. Frame 9 has the same contact and
  // shows that shin, including its matching greave, unobscured.
  const pass = i === 3 && y >= 80;
  let [sx, sy] = inverse(x + 0.5, y + 0.5, pass ? recovery : rig[i]);
  if (pass) {
    const boot = sy < 104 && sx < (sy > 103 ? 53 : 54);
    const shin = sy <= 96 - (sx - 54) * 0.5;
    if (!boot && !shin) {
      if ((y < 97 && x < 46) || (y < 100 && x < 41)) return -1;
      i = 9;
      [sx, sy] = inverse(x + 0.5, y + 0.5, rig[i]);
    }
  }
  if (sx < 0 || sy < 0 || sx >= cell || sy >= cell) return -1;
  return width * Math.floor(sy) + cell * i + Math.floor(sx);
}

const layers = [];
for (const name of ['body', 'legs', 'chest', 'arms', 'shirt']) {
  const original = await decodePng8(readFileSync(new URL(name + '.png', source)), inflateSync);
  assert(original && original.w === width && original.h === cell && original.alpha[0] === 0, name);
  const palette = new Uint8Array(4 * original.n);
  for (let i = 0; i < original.n; i++) {
    palette.set(original.rgb.subarray(i * 3, i * 3 + 3), i * 4);
    palette[i * 4 + 3] = original.alpha[i];
  }
  const file = new URL((name === 'body' ? '' : 'gear/' + name + '/') + 'run-east.png', target);
  layers.push({ name, file, original, palette, out: new Uint8Array(width * cell) });
}

for (let i = 0; i < frames; i++) {
  for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
    const sample = sourcePixel(i, x, y);
    if (sample < 0) continue;
    for (const layer of layers) {
      // The original shirt cut includes a few white flecks on the scalp.
      if (layer.name === 'shirt' && y < 30) continue;
      layer.out[y * width + i * cell + x] = layer.original.idx[sample];
    }
  }
}

// Measure in the renderer's logical 256px cells, as in newbro-strip.
// Only the east entries change. Keep the other facings byte-for-byte.
const input = readFileSync(tables, 'utf8');
const fields = {};
for (const [, name, data] of input.matchAll(/^export const (\w+) = (.+);$/gm)) {
  fields[name] = JSON.parse(data);
}
assert.equal(fields.FRAMES.east, frames);
assert.deepEqual(fields.FOOT_FRAMES.east, [0, 6]);
assert.deepEqual(fields.FOOT_FRAMES.west, [0, 6]);

const feet = [], neck = [], grips = [];
const body = layers[0].out;
for (let i = 0; i < frames; i++) {
  const key = 'jog-east-' + i;
  const shift = ([x, y]) => [x, y + 2 * rig[i].lift];
  const head = { ...anchors[i].head };
  for (const point of ['top', 'bottom', 'left', 'right', 'center']) head[point] = shift(head[point]);
  fields.BODY_ANCHORS[key] = { head };
  fields.BODY_TOPS[key] = shift(anchors[i].crown);
  neck.push(head.bottom[1]);

  // Keep each grip on its own arm across the wrap. In drawing 9 the
  // near arm has already passed the far one. The renderer selects the
  // forward grip before mirroring west.
  const hand = side => armPose(i, side).slice(2).map(p => p * 2);
  const right = i < 6 || i === 9 ? 0 : 1;
  const r = hand(right), l = hand(1 - right);
  grips.push({ r, l, head: shift(anchors[i].aim) });
  const pixel = (x, y) => body[y * width + i * cell + x];
  for (const [x, y] of [r, l]) assert(pixel(x / 2, y / 2), 'Detached grip at ' + i);

  let top = cell, bottom = -1;
  for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
    if (!pixel(x, y)) continue;
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  assert.equal(top * 2, head.top[1], 'Detached head at ' + i);
  assert(i % 6 === 5 ? bottom >= 104 && bottom <= 107 : bottom === 111, 'Bad contact at ' + i);
  feet.push(2 * bottom + 1);
}

const median = rows => {
  const sorted = [...rows].sort((a, b) => a - b);
  return (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
};
fields.HANDS['jog-east'] = grips;
fields.ROWS.east = { crown: 2 * median(crown), feet: median(feet) };
fields.NECK_ROWS.east = median(neck);

let output = input.replace(/^\/\*   east: .*$/m,
  '/*   east: newbro-east.mjs, 12 frames, 256 colours, boots down on [0, 6], a bounce of 5 px */');
for (const name of ['BODY_ANCHORS', 'BODY_TOPS', 'HANDS', 'ROWS', 'NECK_ROWS']) {
  output = output.replace(new RegExp('^export const ' + name + ' = .+;$', 'm'),
    'export const ' + name + ' = ' + JSON.stringify(fields[name]) + ';');
}

for (const { file, original, palette, out } of layers) {
  if (check) {
    // Ignore harmless differences in the zlib stream between Node versions.
    const png = await decodePng8(readFileSync(file), inflateSync);
    assert(png && png.w === width && png.h === cell &&
      Buffer.from(png.rgb).equals(original.rgb) && Buffer.from(png.alpha).equals(original.alpha) &&
      Buffer.from(png.idx).equals(out), 'Rebuild ' + file.pathname);
  } else {
    writeFileSync(file, await encodeIndexedPng(out, palette, width, cell));
  }
}
if (check) assert(output === input, 'Rebuild ' + tables.pathname);
else writeFileSync(tables, output);
console.log('East run ' + (check ? 'verified' : 'baked') + '. Lowest rows:', feet.map(n => n >> 1).join(' '));

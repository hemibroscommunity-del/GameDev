/*
 * v2.3.7087: Painted east run with the classic Hemi Bro's running form.
 *   node tools/art/figure-render/newbro-east.mjs [--check]
 *
 * The classic east jog repeats a half-stride. Trace its motion, not its
 * handedness. Give each shoulder, elbow, glove, knee and boot a full cycle
 * with a fixed depth. No two passing arms ever share a source drawing.
 * West mirrors the same sheet. No rig or extra layers at runtime.
 *
 * Pieces use the original registered painted strips, in 128px cell space.
 * newBroRun.js uses double that. Never sample the shipped output.
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodePng8 } from '../../../src/rendering/png8Decode.js';
import { encodeIndexedPng } from '../../../public/tools/world/core/png8.js';
import { ROLES } from '../../../src/rendering/newBroRoles.js';

const root = new URL('../../../', import.meta.url);
const source = new URL('assets/character animations/newbro-east/', root);
const target = new URL('public/sprites/newbro/', root);
const tables = new URL('src/rendering/newBroRun.js', root);
const anchors = JSON.parse(readFileSync(new URL('anchors.json', source), 'utf8'));
const check = process.argv.includes('--check');
const cell = 128, frames = 20, half = frames / 2, width = cell * frames;

// From classic player/jog-east cells 6,8,10,13,1,4 on either support leg.
// Retargeted to the painted head, longer limbs and 0.9 profile width.
// Knee, ankle, boot pitch (degrees). The support ankle travels back
// 9.6 px/key, matching world speed. Sole height is registered below.
const leg = [
  [70,87,72,104,-4], [67,88,62.4,104,0], [61,89,52.8,103.5,0],
  [53,87,40,98,34], [45,85,30,94,70], [42,85,25,85,98],
  [45,89,29,80,110], [52,91,36,81,108], [60,89,43,86,85],
  [71,81,57,91,62], [75,76,69,92,19], [73,81,81,97,-19]
];
// Opposite arm. Shoulder, elbow, fist. Keep some bend through the
// backswing, tuck on the way forward, then drive past the ribs.
const arm = [
  [64,48,75,60,89,54], [64,50,70,65,84,63], [62,49,62,65,75,71],
  [59,46,51,59,59,71], [57,45,44,52,46,66], [57,46,41,51,40,65],
  [58,48,43,55,42,69], [59,50,46,60,49,73], [61,49,54,64,64,74],
  [63,46,66,62,80,63], [65,45,75,57,88,50], [65,46,77,57,91,49]
];
// Belt and crown, per footfall. A level gaze through the lean.
const bodyTrack = [[68,15],[70,17],[69,16],[66,13],[65,12],[66,13]];

// Cyclic Hermite interpolation for the in-betweens, including loop wrap.
function pose(track, frame) {
  const u = frame * 6 / half;
  const at = k => track[(Math.floor(u) + k + track.length) % track.length];
  const t = u - Math.floor(u);
  return at(0).map((b, j) => {
    const a = at(-1)[j], c = at(1)[j], d = at(2)[j];
    return b + 0.5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*(b-c) + d-a)));
  });
}

const layers = [];
for (const name of ['body', 'legs', 'chest', 'arms', 'shirt']) {
  const original = await decodePng8(readFileSync(new URL(name + '.png', source)), inflateSync);
  assert(original && original.w === cell * anchors.length && original.h === cell && original.alpha[0] === 0, name);
  const palette = new Uint8Array(4 * original.n);
  for (let i = 0; i < original.n; i++) {
    palette.set(original.rgb.subarray(i * 3, i * 3 + 3), i * 4);
    palette[i * 4 + 3] = original.alpha[i];
  }
  const file = new URL((name === 'body' ? '' : 'gear/' + name + '/') + 'run-east.png', target);
  layers.push({ name, file, original, palette, out: new Uint8Array(width * cell) });
}

// Move the far side into shadow without leaving the source palette or
// changing the recolour role of a pixel (pants, skin, boot or ink).
function shade(layer) {
  const { name, original: { rgb, alpha, n } } = layer;
  const roles = ROLES[name === 'body' ? 'run-east' : 'gear/' + name + '/run-east']?.roles;
  return Uint8Array.from({ length: n }, (_, i) => {
    let best = i, error = Infinity;
    for (let j = 1; i && j < n; j++) {
      if (roles?.[i] !== roles?.[j] || alpha[i] !== alpha[j]) continue;
      let e = 0;
      for (let k = 0; k < 3; k++) e += (0.76 * rgb[3*i+k] - rgb[3*j+k]) ** 2;
      if (e < error) { best = j; error = e; }
    }
    return best;
  });
}
for (const layer of layers) layer.shade = shade(layer);

// Cut each piece once. Auxiliary masks are in the same coordinates
// as the body, including the chest plate and the separate sleeve.
function piece(frame, bounds, keep, slots) {
  const lookup = new Int32Array(cell * cell).fill(-1);
  const [l, t, r, b] = bounds;
  for (let y = t; y < b; y++) for (let x = l; x < r; x++) {
    if (keep(x + .5, y + .5)) lookup[y * cell + x] = y * layers[0].original.w + frame * cell + x;
  }
  return { lookup, slots };
}
const pants = ['body', 'legs'], sleeve = ['body', 'shirt', 'chest'], skin = ['body', 'arms'];
const head = piece(6, [50,12,79,45], (x,y) => y < 39 || x > 56 && x < 65 && y < 43, ['body']);
const trunk = piece(6, [46,36,72,73], (x,y) => (y >= 39 && x >= 55 - (y-39)*1.2) &&
  x > 47 + Math.max(0, 51-y)*.24 && x < Math.min(70, 66+(y-42)*.55, 64+(68-y)*.55), sleeve);
const hips = piece(6, [42,63,67,83], (x,y) => y > 66+(x-46)*.16 &&
  Math.hypot((x-54)*.86, y-72) < 11, pants);
const thigh = piece(5, [46,62,88,91], (x,y) => y > 63+(x-47)*.15 &&
  (x < 77 && y < 79+(x-55)*.42 && y > 63+(x-55)*.46 ||
    Math.hypot(x-77,y-81)<6.7), pants);
const shin = piece(1, [62,80,80,109], (x,y) => (Math.hypot(x-72,y-88) <= 5.8 ||
  y > 88 && Math.abs(x-72+(y-88)*.18)<6) && y < 107, pants);
const boot = piece(1, [60,99,85,116], (x,y) => y >= 101, pants);
const upper = piece(0, [48,36,81,67], (x,y) => Math.hypot(x-58,y-47) < 7.3 ||
  x > 57 && Math.abs(y-47-(x-58)*.68) < 5.8 && (x-73)+.68*(y-57)<3.8, sleeve);
const fore = piece(0, [66,41,93,66], (x,y) => x >= 74 || Math.hypot(x-73,y-57) < 4.9, skin);

// Place a painted bone between its two joints, preserving transverse
// thickness. The topmost visible surface owns its clothing masks, so
// the near forearm can cover both a shirt and a breastplate.
function draw(frame, part, from, to, far = false) {
  const [sx,sy,ex,ey] = from, [x,y,u,v] = to;
  const a = Math.atan2(ey-sy,ex-sx), b = Math.atan2(v-y,u-x);
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  const scale = Math.hypot(ex-sx,ey-sy) / Math.hypot(u-x,v-y);
  for (let py = Math.max(0, Math.floor(y)-36); py < Math.min(cell,y+38); py++) {
    for (let px = Math.max(0, Math.floor(x)-36); px < Math.min(cell,x+38); px++) {
      const dx = px+.5-x, dy = py+.5-y;
      const along = (dx*cb + dy*sb)*scale, across = dy*cb-dx*sb;
      const ix = Math.floor(sx + ca*along - sa*across);
      const iy = Math.floor(sy + sa*along + ca*across);
      const index = part.lookup[iy*cell+ix];
      if (!(index >= 0)) continue;
      const p = py * width + frame * cell + px;
      const opaque = layers[0].original.idx[index];
      // v2.3.7480: the trunk cut includes the waistband. Carry its
      // matching greaves there, or drawing the trunk erases the hip
      // plate. Limit this to trousers so bare skin stays bare.
      const waistband = part === trunk && ROLES['run-east'].roles[opaque] === '2';
      for (const layer of layers) {
        const wear = part.slots.includes(layer.name) || (waistband && layer.name === 'legs');
        const c = wear ? layer.original.idx[index] : 0;
        if (opaque || c) layer.out[p] = far ? layer.shade[c] : c;
      }
    }
  }
}

function drawLeg(frame, phase, hip, far) {
  const [x,y,u,ankle,angle] = pose(leg, phase);
  // Compensate for the last planted toe pixel as the boot rolls.
  const v = ankle + (phase % frames === 6 ? 1 : 0);
  const theta = angle * Math.PI / 180;
  draw(frame, shin, [72,88,69,104], [x,y,u,v], far);
  draw(frame, boot, [69,104,79,104], [u,v,u+10*Math.cos(theta),v+10*Math.sin(theta)], far);
  draw(frame, thigh, [55,71,77,81], [...hip,x,y], far);
}
function drawArm(frame, phase, far) {
  const [x,y,u,v,g,h] = pose(arm, phase);
  draw(frame, upper, [58,47,73,57], [x,y,u,v], far);
  draw(frame, fore, [73,57,85,50], [u,v,g,h], far);
  return [g,h].map(k => Math.round(k*2));
}

const crown = [], feet = [], neck = [], grips = [];
const body = layers[0].out;
const input = readFileSync(tables, 'utf8');
const fields = {};
for (const [, name, data] of input.matchAll(/^export const (\w+) = (.+);$/gm)) {
  fields[name] = JSON.parse(data);
}
fields.FRAMES.east = frames;
fields.FOOT_FRAMES.east = fields.FOOT_FRAMES.west = [0, half];

for (let i = 0; i < frames; i++) {
  const [belt, top] = pose(bodyTrack,i).map(Math.round);
  crown.push(top);
  const hip = [54,belt+5];
  const l = drawArm(i, i+half, true);
  drawLeg(i, i, hip, true);
  draw(i, hips, [54,72,54,77], [...hip,54,hip[1]+5]);
  drawLeg(i, i+half, hip, false);
  draw(i, trunk, [55,68,60,39], [55,belt,66,top+24]);
  draw(i, head, [64,15,64,38], [72,top,72,top+23]);
  const r = drawArm(i, i, false);

  // Remove isolated bits of a cuff or greave left by the rotating cuts.
  for (const { out } of layers.slice(1)) {
    const seen = new Set();
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const p = y*width + i*cell + x;
      if (!out[p] || seen.has(p)) continue;
      const region = [p];
      seen.add(p);
      for (const q of region) for (const d of [-width-1,-width,-width+1,-1,1,width-1,width,width+1]) {
        if (out[q+d] && !seen.has(q+d)) { seen.add(q+d); region.push(q+d); }
      }
      if (region.length <= 3) for (const q of region) out[q] = 0;
    }
  }
  // Ink the cut contours using the original palette. Keep the face
  // untouched. Exposed seams pick up the same rim as the painted foot.
  const ink = layers[0].shade;
  for (let y = top+24; y < 118; y++) for (let x = 10; x < 108; x++) {
    const p = y*width+i*cell+x;
    if (!body[p]) continue;
    if (!body[p-1] || !body[p+1] || !body[p-width] || !body[p+width]) {
      body[p] = ink[ink[ink[ink[body[p]]]]];
    }
  }

  const key = 'jog-east-' + i;
  const shift = ([x,y]) => [x+16, y+2*(top-15)];
  const headBox = { ...anchors[6].head };
  for (const point of ['top','bottom','left','right','center']) headBox[point] = shift(headBox[point]);
  fields.BODY_ANCHORS[key] = { head: headBox };
  fields.BODY_TOPS[key] = shift(anchors[6].crown);
  neck.push(headBox.bottom[1]);
  grips.push({ r, l, head: shift(anchors[6].aim) });
  const pixel = (x,y) => body[y*width+i*cell+x];
  let bottom = -1;
  for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) if (pixel(x,y)) bottom = y;
  for (const [x,y] of [r,l]) assert(pixel(x >> 1,y >> 1), 'Grip outside body at ' + i);
  assert(i % half <= 6 ? bottom === 111 : bottom < 111, 'Bad plant at ' + i + ': ' + bottom);
  feet.push(2*bottom+1);
}
const median = rows => {
  const sorted = [...rows].sort((a, b) => a - b);
  return (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
};
fields.HANDS['jog-east'] = grips;
fields.ROWS.east = { crown: 2 * median(crown), feet: median(feet) };
fields.NECK_ROWS.east = median(neck);

let output = input.replace(/^\/\*   east: .*$/m,
  '/*   east: newbro-east.mjs, 20 frames, 256 colours, boots down on [0, 10], a bounce of 5 px */');
for (const name of ['FRAMES', 'FOOT_FRAMES', 'BODY_ANCHORS', 'BODY_TOPS', 'HANDS', 'ROWS', 'NECK_ROWS']) {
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

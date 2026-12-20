#!/usr/bin/env node
/* v2.3.7169 • Step 12. Run from the repository root with Node and
   ImageMagick 7. --check compares the 20 indexed game sheets byte for
   byte. Follow a new bake with newbro-roles.py --only gear/arms/hit-
   to update the skin palette metadata. No fitting runs on the client. */
import { readFileSync } from 'node:fs';
import { FACINGS, HEAD } from '../../../src/rendering/newBroHit.js';
import { ROLES } from '../../../src/rendering/newBroRoles.js';
import { decodePng8 } from '../../../src/rendering/png8Decode.js';
import { labelMask } from '../../../public/tools/style/process.js';
import { source, sample, writePiece } from './newbro-gear-io.mjs';

/* Template dimensions, original scale (newbro-hit.py) and points in
   hit-grid-<dir>.jpg registered to (64,112) on the existing body. A
   crouch or lifted foot must not recenter the figure. One transform
   per pose, shared by all the paintings, even the smaller NE figures. */
const FIT = {
  south: [2400, 2400, 0.0950, [[398.75,1094.25],[1198.25,1094.25],[1960.75,1094],[401.25,2294],[1243.25,2294.25],[2059.25,2294.25]]],
  southwest: [2400, 2400, 0.0860, [[363.75,1036.75],[1169.75,1037],[1977.75,1037.25],[361,2237.5],[1151.75,2237.5],[1956.75,2236.75]]],
  east: [2400, 2400, 0.0929, [[421.5,1060.25],[1240.75,1059.75],[2041,1060],[438.25,2259.75],[1246.5,2259.75],[2077,2260]]],
  northeast: [2400, 2400, 0.1576, [[425.25,883.75],[1220.5,884],[2009.5,884],[414.25,2084],[1211,2084],[1946,2084]]],
  north: [2400, 2400, 0.1149, [[398,972],[1238.5,971.75],[2047,972],[468.5,2171.5],[1263.5,2171.75],[2063.5,2171.75]]],
};
const W = 128, H = 128, N = 6;
const near = [-W - 1, -W, -W + 1, -1, 0, 1, W - 1, W, W + 1];

function cell(dir, i, src, body) {
  const [, , k, anchors] = FIT[dir], [cx, cy] = anchors[i];
  const [hx, hy] = HEAD[dir].frames[i];
  const roles = ROLES['hit-' + dir].roles;
  const layers = { chest: [], legs: [], arms: [], shirt: [] };
  const role = [], full = [], skin = [], head = [], arm = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const q = y * W + x, index = body.idx[y * W * N + i * W + x];
    role[q] = body.alpha[index] ? +roles[index] : -1;
    const X = cx + (x + .5 - 64) / k, Y = cy + (y + .5 - 112) / k;
    if (Math.floor(X / 800) !== i % 3 || Math.floor(Y / 1200) !== Math.floor(i / 3)) continue;
    full[q] = sample(src.a, X, Y);
    skin[q] = full[q] && sample(src.a, X, Y, 'skin') >= .38;
    layers.chest[q] = sample(src.chest, X, Y);
    layers.legs[q] = sample(src.legs, X, Y);
    layers.shirt[q] = sample(src.shirt, X, Y, 'shirt');
  }
  /* A tells which side of the steel the skin is on. Keep the original
     head and its expression, hats and beard. Put the exposed forearms
     on the same independent, skin-coloured layer as the running arms. */
  const { lab, parts } = labelMask(skin, W, H);
  const face = parts.map(p => Math.hypot(p.x0 + p.x1 + 1 - hx, p.y0 + p.y1 + 1 - hy) < 19);
  for (let q = 0; q < W * H; q++) {
    head[q] = skin[q] && face[lab[q]];
    arm[q] = skin[q] && !head[q] && parts[lab[q]].n > 4;
  }
  for (let q = 0; q < W * H; q++) {
    const a = full[q];
    if (!a) continue;
    const edge = a[0] < 117 && a[1] < 70 && a[2] < 72;
    if (arm[q] || (edge && near.some(d => arm[q + d]))) layers.arms[q] = a;
  }
  for (const metal of [layers.chest, layers.legs]) {
    const holes = Uint8Array.from(role, (_, q) => !metal[q]);
    const air = labelMask(holes, W, H);
    for (let q = 0; q < holes.length; q++) {
      if (holes[q] && air.parts[air.lab[q]].n <= 6) metal[q] = [240, 240, 238];
      if ((head[q] || (metal === layers.legs && arm[q])) && role[q] === 1) metal[q] = null;
    }
    const solid = labelMask(metal, W, H);
    for (let q = 0; q < holes.length; q++) if (metal[q] && solid.parts[solid.lab[q]].n < 10) metal[q] = null;
  }
  /* Keep light cloth and its outline. Discard white teeth, eyes and
     the small grey highlights on the boots in the full D painting. */
  const cloth = Uint8Array.from(role, (_, q) => layers.shirt[q]?.[0] > 90);
  for (let q = 0; q < W * H; q++) {
    if (role[q] === 3 || !near.some(d => cloth[q + d])) layers.shirt[q] = null;
  }
  const tee = labelMask(layers.shirt, W, H);
  for (let q = 0; q < W * H; q++) {
    if (layers.shirt[q] && tee.parts[tee.lab[q]].n < 20) layers.shirt[q] = null;
  }
  /* The front plate moves the hanging fists apart. Seat the painted
     forearms over the body's fists, keeping their tops under the cuffs.
     Without a plate the original fists must stay in front of the skirt. */
  if (dir === 'south' && i < 2) {
    const wide = layers.arms;
    layers.arms = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = y * W + x;
      const shift = Math.min(5, Math.max(1, Math.round((y - 53) / 2)));
      layers.arms[q] = wide[q + (x < 64 ? -shift : shift)];
      if (y >= 57 && y <= 77 && (x <= 53 || x >= 74) && role[q] === 1) layers.legs[q] = null;
    }
  }
  /* Hide the original trousers and boots including their coloured rims
     even when the user has picked very bright dyes. */
  for (let q = 0; q < W * H; q++) {
    if (role[q] === 2 || role[q] === 3) layers.legs[q] ??= [34, 31, 39];
  }
  return layers;
}

for (const dir of FACINGS) {
  const body = await decodePng8(readFileSync('public/sprites/newbro/hit-' + dir + '.png'));
  if (!body || body.w !== W * N || body.h !== H || FIT[dir][3].length !== N) throw Error('Check hit sheet ' + dir);
  const kinds = ['a', 'chest', 'legs', 'shirt'];
  const src = Object.fromEntries(kinds.map(kind => [kind, source('hit', dir, kind, FIT[dir])]));
  const cells = Array.from({ length: N }, (_, i) => cell(dir, i, src, body));
  for (const layer of ['chest', 'legs', 'arms', 'shirt']) await writePiece('hit', layer, dir, cells, W, H, layer === 'arms' ? 40 : 180);
}

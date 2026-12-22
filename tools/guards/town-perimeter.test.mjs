/* v2.3.7177: the roads are the obvious exits, but the low fence must
   join even at the last corner behind a farm. Exercise both placements
   with the same shorter market table and fitted feet as the worker. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAN, PLAN5 } from '../../public/tools/world/plan.js';
import { planFeatures } from '../../public/tools/world/core/layout.js';
import { decodePlaced } from '../../public/tools/world/core/placedfile.js';
import { objectFootprints, porchRows } from '../../public/tools/world/core/placing.js';
import { dressMarket } from '../../public/tools/world/core/marketOverlay.js';
import { joinCommonsFences, fitFenceFeet } from '../../public/tools/world/core/commonsFences.js';
import { encloseTown, fitTownRails } from '../../public/tools/world/core/townPerimeter.js';
import { digBit, digCellRect } from '../../src/game/townPlots.js';
import { startJump } from '../../src/game/jump.js';
import { feetStepBlocked } from '../../src/game/townRailStep.js';
import * as long from '../../server/src/wheelspawns.js';
import * as short from '../../server/src/wheelspawns1.js';

const read = file => readFileSync(new URL('../../public/world/' + file, import.meta.url));
const art = JSON.parse(read('objects/manifest.json'));
const buildings = new Set(art.objects.filter(p => p.kind === 'building').map(p => p.id));
const touches = (b, l, t, r, d) => b.x0 < r && b.y0 < d && b.x1 > l && b.y1 > t;

/* Merge intervals on each edge, including the closing edge, so even a
   gap between two samples (or a missing last panel) fails the test. */
function checkLoop(path, rails, world) {
  const [cx, cy] = world.WHEEL_CENTRE;
  assert.ok(path.length >= 4);
  for (const [i, [x, y]] of path.entries()) {
    const [u, v] = path[(i + 1) % path.length];
    assert.notEqual(x === u, y === v, 'each edge has length and follows one axis');
    assert.ok(Math.hypot(x - cx, y - cy) <= world.WHEEL_SAFE_R - 400, 'safe landing beyond every corner');
    const side = x === u;
    const pieces = rails.filter(b => side ? b.x0 <= x && b.x1 >= x : b.y0 <= y && b.y1 >= y)
      .map(b => side ? [b.y0, b.y1] : [b.x0, b.x1]).sort((a, b) => a[0] - b[0]);
    let end = side ? Math.min(y, v) : Math.min(x, u);
    for (const [lo, hi] of pieces) {
      if (lo > end) break;
      end = Math.max(end, hi);
    }
    assert.ok(end >= (side ? Math.max(y, v) : Math.max(x, u)), 'gap in edge ' + i + ' at ' + end);
  }
}

function checkRoads(boxes, cx, cy) {
  for (const [name, dx, dy] of [
    ['North', 0, -1953], ['South', 0, 1980], ['West', -1984, 0], ['East', 2112, 0],
  ]) {
    const x = cx + dx, y = cy + dy;
    const lane = boxes.filter(b => touches(b, x - 54, y - 54, x + 54, y + 54));
    assert.ok(lane.length && lane.every(b => b.townRail && b.gate), name + ' gate has only low rails');
    for (const direction of [-1, 1]) {
      const vx = direction * Math.sign(dx), vy = direction * Math.sign(dy);
      const step = [x - 30 * vx, y - 30 * vy, x, y, 10];
      assert.equal(feetStepBlocked({}, lane, ...step), true, name + ' stops walking');
      const s = { player: { vx: 2.5 * vx, vy: 2.5 * vy } };
      startJump(s, Date.now() - 120, vx, vy);
      assert.equal(feetStepBlocked(s, lane, ...step), false, name + ' allows a running jump');
    }
  }
}

for (const [plan, dir, world] of [[PLAN5, 'placed5', long], [PLAN, 'placed', short]]) {
  const f = planFeatures(plan), [cx, cy] = world.WHEEL_CENTRE;
  const bytes = read(dir + '/objects.bin');
  for (const painted of [false, true]) {
    const o = decodePlaced(bytes);
    if (painted) dressMarket(o, { x: cx, y: cy }, porchRows(o));
    encloseTown(o, joinCommonsFences(o, f.decks, f.S * plan.worldPxPerArtPx));
    const foot = objectFootprints(o, art);
    fitFenceFeet(o, foot);
    fitTownRails(o, foot);
    const boxes = [], rails = [];
    for (let i = 0; i < o.n; i++) {
      const rail = o.rails[i], id = o.kinds[o.kind[i]];
      if (!rail && (Math.abs(o.x[i] - cx) > 3200 || Math.abs(o.y[i] - cy) > 3200)) continue;
      if (rail && !rail.arch) assert.equal(foot.boxOf[i + 1] - foot.boxOf[i], 1, 'one footprint per panel');
      for (let j = foot.boxOf[i]; j < foot.boxOf[i + 1]; j++) {
        const rect = foot.boxes.subarray(4 * j, 4 * j + 4);
        const [x0, y0, x1, y1] = rect;
        const b = { id, x0, y0, x1, y1, townRail: !!rail && !rail.arch, gate: rail?.gate };
        boxes.push(b);
        if (!b.townRail) continue;
        assert.deepEqual(rect, Float32Array.from(rail.box), 'worker publishes the fitted panel');
        rails.push(b);
      }
    }
    checkLoop(o.fencePath, rails, world);
    checkRoads(boxes, cx, cy);
    const clear = (l, t, r, d, label) => assert.ok(!rails.some(b => touches(b, l, t, r, d)), label);
    for (const b of boxes) if (buildings.has(b.id)) clear(b.x0, b.y0, b.x1, b.y1, b.id);
    for (const [, x, y] of world.WHEEL_NODES.commons) clear(x - 30, y - 30, x + 30, y + 30, 'gathering spot');
    const dig = world.WHEEL_DIG;
    for (let i = 0; i < dig.rows * dig.cols; i++) if (digBit(dig, i)) {
      const [l, t, r, d] = digCellRect(dig, world.WHEEL_CENTRE, i);
      clear(l - 24, t - 24, r + 24, d + 24, 'farm plot');
    }
  }
}
console.log('Town perimeter, four two-way jumps and farm, harvest and building clearances pass on both maps.');

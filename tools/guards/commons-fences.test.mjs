/* v2.3.7177: fit the shipped fence rows, including the painted market's
   shorter table. Read the actual art anchors, walk boxes and dig masks.
   Break proof, 2026-12-21: adding 4 px between bays fails the dry
   bridge approach and shared-post checks. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAN, PLAN5 } from '../../public/tools/world/plan.js';
import { planFeatures } from '../../public/tools/world/core/layout.js';
import { decodePlaced } from '../../public/tools/world/core/placedfile.js';
import { objectFootprints, porchRows } from '../../public/tools/world/core/placing.js';
import { dressMarket } from '../../public/tools/world/core/marketOverlay.js';
import { joinCommonsFences, fitFenceFeet } from '../../public/tools/world/core/commonsFences.js';
import { digBit, digCellRect } from '../../src/game/townPlots.js';
import * as long from '../../server/src/wheelspawns.js';
import * as short from '../../server/src/wheelspawns1.js';

const read = path => readFileSync(new URL('../../public/world/' + path, import.meta.url));
const art = JSON.parse(read('objects/manifest.json'));
const panels = art.objects.find(o => o.id === 'fence').pieces;
const overlaps = ([a, b, c, d], [x, y, u, v]) => a < u && c > x && b < v && d > y;

for (const [plan, dir, world] of [[PLAN5, 'placed5', long], [PLAN, 'placed', short]]) {
  const F = planFeatures(plan), cell = F.S * plan.worldPxPerArtPx;
  const [cx, cy] = world.WHEEL_CENTRE;
  const mill = F.decks.find(d => d.kind === 'bridge' && d.road === 'west');
  const keepClear = world.WHEEL_NODES.commons.map(([, x, y]) => [x - 30, y - 30, x + 30, y + 30]);
  const dig = world.WHEEL_DIG;
  for (let c = 0; c < dig.rows * dig.cols; c++) if (digBit(dig, c)) {
    const [x, y, r, b] = digCellRect(dig, world.WHEEL_CENTRE, c);
    keepClear.push([x - 24, y - 24, r + 24, b + 24]);
  }
  for (const painted of [false, true]) {
    const o = decodePlaced(read(dir + '/objects.bin'));
    if (painted) dressMarket(o, { x: cx, y: cy }, porchRows(o));
    const before = o.kind.slice(), xs = o.x.slice(), ys = o.y.slice();
    const runs = joinCommonsFences(o, F.decks, cell);
    const foot = objectFootprints(o, art);
    fitFenceFeet(o, foot);
    assert.deepEqual(o.kind, before);
    const across = [], down = [];
    for (let i = 0; i < o.n; i++) {
      const kind = o.kinds[o.kind[i]];
      if (kind === 'fence') across.push(i);
      else if (kind === 'fence-down') down.push(i);
      else {
        assert.equal(o.x[i], xs[i]);
        assert.equal(o.y[i], ys[i]);
        continue;
      }
      assert.equal(foot.boxOf[i + 1] - foot.boxOf[i], 1);
      const box = foot.boxes.subarray(4 * foot.boxOf[i], 4 * foot.boxOf[i + 1]);
      assert.equal(box[3], o.y[i]);
      assert.ok(!keepClear.some(rect => overlaps(box, rect)), 'keep farms and resources clear');
      if (kind === 'fence-down') assert.equal(box[3] - box[1], 84);
    }
    const sw = runs.filter(r => r.right < cx && r.y > cy && r.left > mill.x1 * cell);
    assert.equal(sw.length, 1, 'one straight pasture run southeast of Mill Bridge');
    const west = runs.filter(r => r.left < mill.x0 * cell);
    assert.equal(west.length, 2);
    assert.ok(west.every(r => r.right + 16 <= (mill.x0 - 2) * cell), 'both verges leave a dry approach');
    for (const run of runs) {
      const row = across.filter(i => o.y[i] === run.y && o.x[i] > run.left && o.x[i] < run.right)
        .sort((a, b) => o.x[a] - o.x[b]);
      assert.ok(row.length >= 2);
      if (run === sw[0]) assert.deepEqual(row.map(i => o.piece[i]), [0, 2, 0]);
      let post = run.left;
      for (const i of row) {
        const k = o.piece[i], pc = panels[k];
        const x = o.x[i] - pc.foot[0] / 2;
        /* End post centres measured in town-4 source pixels. */
        assert.equal(x + [32, 23, 33][k] / 2, post);
        post = x + [293, 286, 338][k] / 2;
      }
      assert.equal(post, run.right);
    }
    for (const i of down) {
      assert.ok(down.some(j => Math.abs(o.x[j] - o.x[i]) === 15 && Math.abs(o.y[j] - o.y[i]) === 75));
    }
  }
}
console.log('Commons gates, shared posts, Mill approach and farm clearances pass on both maps.');

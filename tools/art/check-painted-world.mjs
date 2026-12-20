/* Run from the repo root with node tools/art/check-painted-world.mjs.
 * No rendering device or server, no writes. Uses the game's own PNG reader. */
import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { BESTIARY, CLOCKS } from '../../src/data/fieldArt.js';
import { applyFieldMaterial } from '../../src/rendering/fieldMaterials.js';
import { paintedWorldOn } from '../../src/game/paintedWorld.js';
import { readerFor } from '../../src/game/switches.js';
import { MARKET_VIEWS } from '../../src/data/marketViews.js';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { paintedItems, paintedFaces, paintedTraitId, frontOnly, shadeItemPixels } from '../../src/rendering/traits/paintedItems.js';
import { decodePlaced } from '../../public/tools/world/core/placedfile.js';
import { porchRows, mayorSpot } from '../../public/tools/world/core/placing.js';
import { planFeatures } from '../../public/tools/world/core/layout.js';
import { wheelSized } from '../../public/tools/world/plan.js';
import { marketPlan, dressMarket } from '../../public/tools/world/core/marketOverlay.js';
import { itemKind, landsAt, holdsFor } from '../../src/ui/reveal/identify.js';

const rows = JSON.parse(read('tools/assets/shipped.json')).rows;
const tracked = new Map(rows.map(r => [r.path, r]));
assert.equal(tracked.size, rows.length);
function asset(path) {
  const data = read(path);
  const r = tracked.get(path);
  assert(r && data.length === r.bytes, path);
  assert.equal(createHash('sha256').update(data).digest('hex'), r.sha256, path);
  return data;
}
assert.equal(BESTIARY.length, 33);
assert.equal(new Set(BESTIARY.map(a => a.id)).size, 33);
const original = { M008: 'fireGoblin', M010: 'snowman', M020: 'rockmonster', M022: 'stormEye' };
const portraits = asset('public/sprites/bestiary/portraits.png');
assert.equal(portraits.readUInt32BE(16), 576);
assert.equal(portraits.readUInt32BE(20), 576);
let pages = 0;
for (const a of BESTIARY) {
  assert.equal(a.native, original[a.id], a.id);
  if (a.native) {
    assert(!a.faces, a.id);
    continue;
  }
  const radial = a.id === 'M000' || a.id === 'M015';
  assert.equal(Object.keys(a.faces).length, radial ? 1 : 8, a.id);
  assert.equal(!!a.faces.ANY, radial, a.id);
  assert.equal(Object.values(a.times).reduce((v, k) => v + CLOCKS[k].length, 0), 67, a.id);
  let palette = null;
  for (const file of Object.values(a.faces)) {
    const p = await decodePng8(asset('public/sprites/field/' + file), inflateSync);
    assert.equal(p.w, 864);
    assert.equal(p.h, 768);
    assert(p.n <= 256 && p.alpha[0] === 0, file);
    const before = Uint8Array.from(p.rgb), mask = Uint8Array.from(p.alpha);
    applyFieldMaterial('/sprites/field/' + file + '?v=1', p.rgb, p.alpha);
    assert.deepEqual(Uint8Array.from(p.alpha), mask, file);
    if (['M014', 'M015', 'M024', 'M028'].includes(a.id)) assert.deepEqual(Uint8Array.from(p.rgb), before, file);
    else assert.notDeepEqual(Uint8Array.from(p.rgb), before, file);
    const colors = Buffer.concat([p.rgb, p.alpha]);
    if (palette) assert(palette.equals(colors), file);
    palette = colors;
    for (let i = 0; i < 68; i++) {
      const base = Math.floor(i / 9) * 96 * p.w + (i % 9) * 96;
      let visible = false;
      for (let y = 0; !visible && y < 96; y++) {
        for (let x = 0; x < 96; x++) {
          if (p.alpha[p.idx[base + y * p.w + x]] > 0) { visible = true; break; }
        }
      }
      assert(visible, file + ' empty frame ' + i);
    }
    pages++;
  }
}
assert.equal(pages, 27 * 8 + 2);
let traits = 0;
for (const [group, ids] of [...Object.entries(paintedItems), ...Object.entries(paintedFaces)]) {
  for (const id of ids) {
    const source = paintedTraitId(group, id, true);
    const root = 'public/sprites/traits/' + group + '/' + source + '/';
    const meta = JSON.parse(asset(root + 'meta.json'));
    const facings = ['south', 'southwest', 'east'];
    if (!frontOnly(group, source)) facings.push('northeast', 'north');
    assert.deepEqual(Object.keys(meta.anchors).sort(), [...facings].sort());
    for (const face of facings) {
      const p = await decodePng8(asset(root + face + '.png'), inflateSync);
      const [x, y] = meta.anchors[face];
      assert(x >= 0 && y >= 0 && x < p.w && y < p.h, root + face);
      if (group === 'headwear' && meta.clipsHair) asset(root + 'hairmask/' + face + '.png');
    }
    asset(root + 'thumb.png');
    asset(root + 'thumb-sw.png');
    // Use its actual pigments. For example, the red cap deliberately
    // leaves its neutral trim unchanged, and the goggles tint lenses only.
    const p = await decodePng8(asset(root + 'south.png'), inflateSync);
    const pixels = new Uint8ClampedArray(p.idx.length * 4);
    for (let i = 0; i < p.idx.length; i++) {
      const k = p.idx[i];
      pixels.set([p.rgb[k*3], p.rgb[k*3+1], p.rgb[k*3+2], p.alpha[k]], i*4);
    }
    const q = pixels.slice();
    shadeItemPixels(q, id, [21, 219, 185]);
    let tinted = 0;
    for (let i = 0; i < q.length; i += 4) {
      assert.equal(q[i+3], pixels[i+3]);
      if (q[i+3] && q[i+1] !== pixels[i+1]) tinted++;
    }
    assert(tinted >= 10, id);
    traits++;
  }
}
assert.equal(traits, 74);
const booths = Object.values(MARKET_VIEWS);
assert.equal(new Set(booths.map(e => e.face)).size, 8);
assert.equal(new Set(booths.map(e => e.cell)).size, 12);
const page = await decodePng8(asset('public/world/objects/market-stalls.png'), inflateSync);
for (const b of booths) {
  const [x, y, w, h] = b.frame;
  assert(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= page.w && y + h <= page.h, b.key);
}
for (const scale of [1, 5]) {
  const base = wheelSized(scale);
  assert.equal(marketPlan(base, ''), base); // cached page with no decision
  for (const [search, enabled] of [
    ['', true], ['?trial=wheel', true], ['?paintedworld', true], ['?paintedworld=1', true],
    ['?paintedworld=0', false], ['?trial=wheel&paintedworld=0', false],
    ['?paintedwild', false], ['?newbro=1', false], ['?plaintown', false],
    ['?bigtown', false], ['?placing=2', false], ['?stalltown', false]
  ]) {
    const painted = paintedWorldOn(readerFor(search));
    assert.equal(painted, enabled, search);
    assert.equal(!!marketPlan(base, search, painted).town.stalls, enabled, search);
  }
  const m = marketPlan(base, '?paintedworld');
  assert(m.town.stalls && !base.town.stalls);
  const f = planFeatures(m);
  const centre = mayorSpot(m, { ...f, w: f.bw, h: f.bh, scale: f.S });
  const before = decodePlaced(new Uint8Array(read('public/world/' + (scale === 5 ? 'placed5' : 'placed') + '/objects.bin')).buffer);
  const o = structuredClone(before);
  const end = porchRows(o);
  const former = new Set(Array.from({ length: end }, (_, i) => o.kinds[o.kind[i]]).filter(k => /townhall|guildhall|blacksmith|bank|saloon|post|hotel|gambling|auction|sheriff|cookhouse|gemcutter|feedseed|store|landoffice|woodworker/.test(k)));
  assert.equal(former.size, before.buildings);
  dressMarket(o, centre, end);
  assert.equal(o.buildings, 0);
  assert.equal(o.n - o.town, before.n - before.town);
  for (let i = 0; i < o.town; i++) assert(!former.has(o.kinds[o.kind[i]]));
  for (const k of ['kind', 'piece', 'flip', 'x', 'y']) {
    assert.deepEqual(o[k].subarray(o.town), before[k].subarray(before.town));
  }
}
for (const g of ['rare', 'elite', 'godly']) assert(landsAt(g) + holdsFor(g) < 9);
for (const k of ['armor', 'legs', 'sword', 'bow', 'staff', 'greatsword']) assert(!/iron|godly|elite|rare/i.test(itemKind(k)));
console.log('PASS', { pages, traits, animatedCells: pages * 67, remains: pages, marketScales: [1, 5] });

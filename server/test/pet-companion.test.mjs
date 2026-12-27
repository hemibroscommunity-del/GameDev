/* v2.3.7472. Stay inside the existing pet's reach. A route moves the pet,
 * never the loot, and a recommendation never selects a pet on its own. */
import assert from 'node:assert/strict';
import { petsLanding, petsOwned } from '../../src/game/petPages.js';
import { PET_FETCH, petFetchState, petFetchStep, petFetchHolds } from '../../src/game/petFetch.js';
import { poseCompanion } from '../../src/rendering/petMotion.js';

const snow = { id: 'a', kind: 'snowling', lv: 32 };
const cap = { id: 'b', kind: 'lurkling', lv: 10 };
const spore = { id: 'c', kind: 'wisplet', lv: 28 };
const all = [snow, cap, spore];
const f = { live: true, wards: true, T: 20, land: 'mist', list: all,
  book: { active: snow.id, list: all }, active: snow };
const m = petsLanding(f);
assert.equal(m.local.id, spore.id);
assert.equal(m.local.ward.pct, 34, 'a traded pet works at the trapping cap');
assert.equal(m.local.ward.what, 'poison');
assert.equal(petsOwned(f).local.id, spore.id);
assert.equal(m.actions[1].target, spore.id);
assert.equal(m.actions[0].id, 'away');
assert.equal(m.actions[2].id, 'rename');
assert.equal(f.book.active, snow.id);
assert.equal(petsLanding({ ...f, hiddenId: spore.id }).local.id, cap.id);
assert.equal(petsLanding({ ...f, active: null }).actions[0].target, spore.id);
const tie = petsLanding({ ...f, list: [spore, cap], active: cap, T: 8 });
assert.equal(tie.local.id, cap.id);
assert.deepEqual(tie.actions.map(a => a.id), ['away', 'rename']);
for (const extra of [{ land: 'town' }, { land: 'frost' }, { land: 'tidal' }, { who: 'Ana' },
  { wards: false }, { live: false }, { book: null }, { book: { unavailable: true } }]) {
  assert.ok(!petsLanding({ ...f, ...extra }).actions.some(a => a.id === 'ward'));
}
console.log('PASS strongest relevant ward, ties, hidden catches, caps, other players and empty choices');

const pile = (lootId, x, y = 0, opts = {}) => ({ lootId, x, y, _serverLoot: true, recipients: ['me'], ...opts });
const nearby = [
  pile('1', 250), pile('2', 370), pile('3', 370, 145), pile('4', 370, -130),
  pile('death', 251, 0, { isDeathDrop: true }), pile('mine', 252, 0, { dropped: true }),
  pile('other', 253, 0, { recipients: ['you'] }), pile('asking', 254, 0, { _petPickupPending: true }),
  pile('late', 255, 0, { _pickupPending: true }), pile('gone', 256, 0, { _expired: true }),
  pile('far', 451),
];
function testRun(piles, options = {}) {
  const F = petFetchState(), order = [];
  const c = { now: 1000, me: 'me', zone: 'wheel', px: 0, py: 0, petX: 0, petY: 0,
    stepPx: 7, piles: piles.map(p => ({ ...p })), ...options };
  for (let i = 0; i < 400; i++, c.now += 16) {
    const p = petFetchStep(F, c);
    if (!p) return { F, order };
    c.petX = p.x;
    c.petY = p.y;
    if (F.phase !== 'go') continue;
    assert.equal(petFetchHolds(F, F.lootId), !F.atPile);
    if (F.atPile) {
      order.push(F.lootId);
      const found = c.piles.find(v => v.lootId === F.lootId);
      if (options.ackFirst) {
        (F.credited ||= []).push(found.lootId);
        c.piles = c.piles.filter(v => v !== found);
      } else found._petPickupPending = true;
    }
  }
  assert.fail('pet did not return home');
}
const route = testRun(nearby);
assert.deepEqual(route.order, ['1', '2', '4']);
assert.equal(route.F.got, PET_FETCH.MAX_STOPS);
assert.equal(route.F.phase, null);
assert.ok(!nearby[0]._petPickupPending, 'the simulation only uses copies');
assert.deepEqual(testRun(nearby, { ackFirst: true }).order, route.order);
assert.deepEqual(testRun([pile('A', 395), pile('B', 451)]).order, ['A'], 'a chain cannot extend the owner radius');
assert.deepEqual(testRun([pile('A', 200), pile('B', -250)]).order, ['A'], 'no long detour');
assert.deepEqual(testRun([pile('A', 200), pile('B', 368)], { waterAt: x => x > 220 && x < 290 }).order,
  ['A'], 'water checked from each pile');
assert.deepEqual(testRun([pile('A', 200), pile('B', 350), pile('C', -220)]).order, ['A', 'B'], 'next leg starts at the pet');
console.log('PASS multi-stop fetch, nearest eligible pile, limits, quick credit, water and return');

const d = { _sprite: {}, _shadow: {}, _side: true, _goesEast: true, x: 100, y: 120 };
function pose(run, now, id = 'one') {
  Object.assign(d._sprite, { y: 0, scale: { x: -1, y: 1 } });
  d._shadow.scale = { x: 2, y: 1 };
  poseCompanion(d, run, id, now);
  const { y, rotation, scale } = d._sprite;
  assert.ok(Number.isFinite(y + rotation + scale.x + scale.y));
  assert.ok(scale.x < 0 && scale.y > 0 && d._shadow.scale.x > 0);
  assert.deepEqual([d.x, d.y], [100, 120]);
  return { y, rotation, height: scale.y };
}
pose(null, 0);
assert.ok(pose(null, 130).y < -5);
assert.ok(pose({ phase: 'go', t0: 650 }, 750).rotation > 0);
assert.ok(pose({ phase: 'go', t0: 650, atPile: true }, 780).height < 1);
assert.ok(pose({ phase: 'back', touchAt: 800 }, 840).height < .9);
assert.ok(pose({ phase: 'back', touchAt: 800 }, 1000).y < -9);
assert.ok(pose(null, 1200).rotation === 0);
pose(null, 1400, 'other');
assert.ok(pose(null, 1530, 'other').y < -5);
console.log('PASS greeting, sprint, dip, pickup, return and switch retain the same feet and facing');

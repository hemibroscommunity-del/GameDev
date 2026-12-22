/* v2.3.7467. Test the final rounded CSS targets, including the left-anchored
   weapon slots, the right-anchored buttons and the temporary ability strip. */
import assert from 'node:assert/strict';
import { bigAttack, padFitOf } from '../../src/game/bigHud.js';
import { padLayout, padArtSet, padSpot, specialSpot } from '../../src/game/padSkin.js';
import { padTray } from '../../src/game/padTray.js';
import { housingBoxes } from '../../src/game/tutorClear.js';

function bounds(tray, name, shown) {
  const w = tray.wells[name], width = tray.shell.w;
  const button = { block: 'block', big: 'jump', attack: 'attack', special: 'special', skate: 'skate', charge: 'charge', sprint: 'sprint' }[name];
  const spot = button ? padSpot(button, tray) : specialSpot(name, tray, shown);
  const size = spot ? spot.size : w.box.size;
  const x = spot ? width - spot.edge - size : Math.round(w.x - size / 2);
  const height = w.box.height || size;
  const y = (spot ? spot.bottom : Math.round(w.y - size / 2)) - (height - size) / 2;
  assert.ok(size >= 44 && size >= w.d, name + ' has a full target');
  assert.ok(Math.abs(x + size / 2 - w.x) <= 0.51 && Math.abs(y + height / 2 - w.y) <= 0.51, name + ' is centred');
  return { name, x, y, end: x + size, top: y + height };
}

const ui = ['w1', 'w2', 'w3', 'block', 'jump', 'special', 'charge', 'bash', 'whirl', 'skate', 'sprint'];
let count = 0;
for (const width of [320, 321, 340, 354, 359, 360, 375, 389, 390, 393, 414, 430, 448, 450, 480, 667, 709, 710, 752, 844]) {
  const base = padLayout(width > 600, width);
  for (const L of [base, bigAttack(base, 2), ...[true, false].map(art => bigAttack(base, 2, padFitOf(padArtSet(art), true)))]) {
    const core = { w1: true, block: true, jump: true };
    const normal = padTray(L, core, null);
    assert.equal(normal.tray.ledge, null);
    assert.ok(normal.shell.h <= (width >= 710 ? 96 : width <= 393 ? 120 : 124));
    assert.deepEqual(Object.keys(normal.wells).sort(), ['attack', 'big', 'block', 'stick', 'w1']);
    const full = { ...core, special: true, w2: true, w3: true, skate: true };
    const ready = padTray(L, full, { whirl: true });
    const guard = padTray(L, { ...full, special: false }, { bash: true, whirl: true });
    assert.deepEqual(ready.wells.whirl, guard.wells.whirl);
    const all = Object.fromEntries(ui.map(key => [key, true]));
    const fullyEquipped = padTray(L, all, all);
    assert.equal(Object.keys(fullyEquipped.wells).length, ui.length + 2);
    assert.notDeepEqual(ready.wells.special, guard.wells.bash);
    assert.notDeepEqual(fullyEquipped.wells.skate, fullyEquipped.wells.charge);
    // v2.3.6654. The right thumb has a whole column. Hidden actions cannot
    // push it down. Only situational actions rise above the strip.
    const W = fullyEquipped.wells;
    // v2.3.6656. A safe-zone crossing cannot change the plate or the combat keys.
    const riding = padTray(L, { ...core, skate: true }, null);
    assert.deepEqual(riding.shell, normal.shell);
    assert.equal(riding.tray.ledge, null);
    assert.equal(padTray(L, { ...core, charge: true }, null).tray.ledge, null);
    assert.ok(Math.abs(W.skate.x - W.attack.x) <= 0.5);
    assert.equal(W.skate.y - W.skate.box.size / 2, normal.shell.h + 8);
    assert.ok(W.attack.box.size >= (width >= 420 ? 72 : width >= 390 ? 62 : 56));
    assert.ok(W.attack.box.size > W.big.box.size && W.attack.box.size > W.special.box.size);
    if (width < 710) {
      assert.ok(W.block.x < W.big.x && W.big.x < W.attack.x);
      assert.ok(W.block.x < W.big.x && Math.abs(W.block.y - W.big.y) <= .5);
      assert.ok(Math.abs(W.big.y - W.attack.y) <= .5 && W.special.y > W.attack.y);
      assert.ok(Math.abs(W.attack.y - normal.shell.h / 2) <= .5);
      if (width === 430) {
        assert.equal(W.attack.d, 68);
        assert.equal(W.attack.box.height, 108);
        assert.equal(W.big.box.height, 96);
        assert.equal(W.block.box.height, 96);
        for (const k of ['big', 'block']) assert.ok(W[k].box.size >= 54 && W[k].d >= 52);
      }
    }
    if (width >= 375) {
      for (const k of ['w1', 'w2', 'w3']) assert.ok(Math.abs(W[k].y - normal.shell.h / 2) <= .5);
    }
    if (width >= 710) assert.equal(fullyEquipped.tray.ledge, null);

    /* Every valid weapon set, including staff before bow, all visible
       action combinations and even the frame a held guard is released. */
    for (let mask = 1; mask < 1 << ui.length; mask += 2) {
      const active = Object.fromEntries(ui.map((k, i) => [k, !!(mask & (1 << i))]));
      const tray = padTray(L, active, active);
      assert.equal(tray.shell.h, normal.shell.h);
      assert.deepEqual(tray.tray.inactive.block, active.block ? undefined : W.block);
      assert.equal(tray.tray.inactive.special, undefined);
      assert.equal(!!tray.tray.ledge, width < 710 && (active.special || active.sprint || active.bash || active.whirl));
      const rects = [];
      const keep = housingBoxes(tray);
      for (const k of Object.keys(tray.wells)) {
        assert.deepEqual(tray.wells[k], fullyEquipped.wells[k], k + ' stays in its own place at ' + width);
        const r = bounds(tray, k, active);
        assert.ok(r.y >= 0 && r.x >= 0 && r.end <= width);
        assert.ok(r.top <= tray.tray.clearance, k + ' clear of monster actions');
        assert.ok(keep.some(b => b.l <= r.x && b.r >= r.end && b.hi >= r.top), k + ' under the rim');
        for (const q of rects) {
          assert.ok(r.end + 2 <= q.x || r.x >= q.end + 2 || r.top + 2 <= q.y || r.y >= q.top + 2, k + ' covers ' + q.name + ' at ' + width);
        }
        rects.push(r);
      }
      const lip = tray.tray.ledge;
      if (lip) {
        assert.ok(lip.rise > 0 && lip.rise <= 50);
        assert.ok(rects.some(r => r.top > tray.shell.h), 'only active controls may raise the rim');
      }
      count++;
    }
  }
}
console.log(count + ' controller layouts passed.');

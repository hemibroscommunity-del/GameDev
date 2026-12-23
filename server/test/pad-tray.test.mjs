/* v2.3.6658. Test Version 2 controller layouts (brushed-steel console bar,
   no Jump button, three raised 3D joysticks with matched Shield & Active
   Weapon sizes and even spacing, left-anchored EQUIP sockets, and optional ledge). */
import assert from 'node:assert/strict';
import { bigAttack, padFitOf } from '../../src/game/bigHud.js';
import { padLayout, padArtSet, padSpot, specialSpot } from '../../src/game/padSkin.js';
import { padTray } from '../../src/game/padTray.js';
import { housingBoxes } from '../../src/game/tutorClear.js';

function bounds(tray, name, shown) {
  const w = tray.wells[name], width = tray.shell.w;
  const button = { block: 'block', attack: 'attack', special: 'special', skate: 'skate', charge: 'charge', sprint: 'sprint' }[name];
  const spot = button ? padSpot(button, tray) : specialSpot(name, tray, shown);
  const size = spot ? spot.size : w.box.size;
  const x = spot ? width - spot.edge - size : Math.round(w.x - size / 2);
  const height = w.box.height || size;
  const y = (spot ? spot.bottom : Math.round(w.y - size / 2)) - (height - size) / 2;
  assert.ok(size >= 44 && size >= w.d, name + ' has a full target');
  assert.ok(Math.abs(x + size / 2 - w.x) <= 0.51 && Math.abs(y + height / 2 - w.y) <= 0.51, name + ' is centred');
  return { name, x, y, end: x + size, top: y + height };
}

const ui = ['w1', 'w2', 'w3', 'block', 'special', 'charge', 'bash', 'whirl', 'skate', 'sprint'];
let count = 0;
for (const width of [320, 321, 340, 354, 359, 360, 375, 389, 390, 393, 414, 430, 448, 450, 480, 667, 709, 710, 752, 844]) {
  const base = padLayout(width > 600, width);
  for (const L of [base, bigAttack(base, 2), ...[true, false].map(art => bigAttack(base, 2, padFitOf(padArtSet(art), true)))]) {
    const core = { w1: true, block: true };
    const normal = padTray(L, core, null);
    assert.equal(normal.tray.ledge, null);
    assert.ok(normal.shell.h <= (width < 360 ? 104 : 90));
    assert.deepEqual(Object.keys(normal.wells).sort(), ['attack', 'block', 'stick', 'w1']);
    assert.equal(normal.wells.big, undefined, 'no Jump well in Version 2 controller');
    const full = { ...core, special: true, w2: true, w3: true, skate: true };
    const ready = padTray(L, full, { whirl: true });
    const guard = padTray(L, { ...full, special: false }, { bash: true, whirl: true });
    assert.deepEqual(ready.wells.whirl, guard.wells.whirl);
    const all = Object.fromEntries(ui.map(key => [key, true]));
    const fullyEquipped = padTray(L, all, all);
    assert.equal(Object.keys(fullyEquipped.wells).length, ui.length + 2);
    assert.equal(fullyEquipped.wells.big, undefined);
    assert.notDeepEqual(ready.wells.special, guard.wells.bash);
    assert.notDeepEqual(fullyEquipped.wells.skate, fullyEquipped.wells.charge);

    const W = fullyEquipped.wells;
    // v2.3.6656: safe-zone crossings never shift the plate or combat joysticks.
    const riding = padTray(L, { ...core, skate: true }, null);
    assert.deepEqual(riding.shell, normal.shell);
    assert.equal(riding.tray.ledge, null);
    assert.equal(padTray(L, { ...core, charge: true }, null).tray.ledge, null);
    assert.ok(Math.abs(W.skate.x - W.attack.x) <= 0.5);
    assert.equal(W.skate.y - W.skate.box.size / 2, normal.shell.h + 8);

    // v2.3.6657: three modular round 3D joysticks with matched Shield & Active
    // Weapon sizes and even spacing on both sides of the Shield joystick.
    for (const j of ['stick', 'block', 'attack']) {
      assert.equal(W[j].joystick, true, j + ' marked as 3D joystick');
      assert.equal(W[j].box.height, undefined, j + ' stays circular');
    }
    assert.equal(W.block.box.size, W.attack.box.size, 'Shield and Active Weapon joysticks share the same size at ' + width);
    const joyGap = (W.attack.x - W.attack.box.size / 2) - (W.block.x + W.block.box.size / 2);
    assert.ok(joyGap >= 12, 'Shield and Active Weapon joysticks stay spaced apart at ' + width + ' (got ' + joyGap + ')');
    if (width >= 390) assert.ok(joyGap >= 20, 'generous Shield <-> Weapon gap at ' + width + ' (got ' + joyGap + ')');
    if (width >= 430) assert.ok(joyGap >= 28, 'generous Shield <-> Weapon gap at ' + width + ' (got ' + joyGap + ')');
    if (width <= 450) {
      const equipRight = (width < 360 ? W.w2 : W.w3).x + W.w1.box.size / 2;
      const equipGap = (W.block.x - W.block.box.size / 2) - equipRight;
      assert.ok(Math.abs(equipGap - joyGap) <= 1, 'Shield sits evenly between EQUIP (' + equipGap + ') and Weapon (' + joyGap + ') at ' + width);
    }
    assert.ok(W.attack.box.size >= (width >= 420 ? 62 : width >= 360 ? 58 : 54));
    assert.ok(W.stick.x < W.w1.x && W.w1.x < W.block.x && W.block.x < W.attack.x);
    assert.ok(Math.abs(W.block.y - W.attack.y) <= 0.5);
    if (width >= 360) {
      assert.ok(W.w1.x < W.w2.x && W.w2.x < W.w3.x && W.w3.x < W.block.x);
      assert.ok(Math.abs(W.w1.y - W.w2.y) <= 0.5 && Math.abs(W.w2.y - W.w3.y) <= 0.5);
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
        assert.ok(lip.rise > 0 && lip.rise <= 54);
        assert.ok(rects.some(r => r.top > tray.shell.h), 'only active controls may raise the rim');
      }
      count++;
    }
  }
}
console.log(count + ' Version 2 controller layouts passed.');

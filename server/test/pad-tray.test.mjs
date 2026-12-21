/* v2.3.7467. Test the final rounded CSS targets, including the left-anchored
   weapon slots, the right-anchored buttons and the temporary ability strip. */
import assert from 'node:assert/strict';
import { bigAttack, padFitOf } from '../../src/game/bigHud.js';
import { padLayout, padArtSet, padSpot, specialSpot } from '../../src/game/padSkin.js';
import { padTray } from '../../src/game/padTray.js';
import { housingBoxes } from '../../src/game/tutorClear.js';

function bounds(tray, name, shown) {
  const w = tray.wells[name], width = tray.shell.w;
  const button = { block: 'block', big: 'jump', attack: 'attack', special: 'special', mobility: 'charge' }[name];
  const spot = button ? padSpot(button, tray) : specialSpot(name, tray, shown);
  const size = spot ? spot.size : w.box.size;
  const x = spot ? width - spot.edge - size : Math.round(w.x - size / 2);
  const y = spot ? spot.bottom : Math.round(w.y - size / 2);
  assert.ok(size >= 44 && size >= w.d, name + ' has a full target');
  assert.ok(Math.abs(x + size / 2 - w.x) <= 0.51 && Math.abs(y + size / 2 - w.y) <= 0.51, name + ' is centred');
  return { name, x, y, end: x + size, top: y + size };
}

const ui = ['w1', 'w2', 'w3', 'block', 'jump', 'special', 'charge', 'bash', 'whirl'];
let count = 0;
for (const width of [320, 321, 340, 354, 360, 375, 390, 393, 414, 430, 448, 450, 480, 667, 752, 844]) {
  const base = padLayout(width > 600, width);
  for (const L of [base, bigAttack(base, 2), ...[true, false].map(art => bigAttack(base, 2, padFitOf(padArtSet(art), true)))]) {
    const core = { w1: true, special: true, block: true, jump: true };
    const normal = padTray(L, core, null);
    assert.equal(normal.tray.ledge, null);
    assert.ok(normal.shell.h < L.shell.h);
    assert.deepEqual(Object.keys(normal.wells).sort(), ['attack', 'big', 'block', 'special', 'stick', 'w1']);
    const full = { ...core, w2: true, w3: true, skate: true };
    const ready = padTray(L, full, { whirl: true });
    const guard = padTray(L, { ...full, special: false }, { bash: true, whirl: true });
    assert.deepEqual(ready.wells.whirl, guard.wells.whirl);
    assert.deepEqual(ready.wells.special, guard.wells.bash);
    assert.deepEqual(ready.wells.mobility, padTray(L, { ...full, skate: false, charge: true }, { whirl: true }).wells.mobility);
    if (width > 600) assert.equal(ready.tray.ledge, null);

    /* Every valid weapon set, including staff before bow, all visible
       action combinations and even the frame a held guard is released. */
    for (let mask = 1; mask < 512; mask += 2) {
      const active = Object.fromEntries(ui.map((k, i) => [k, !!(mask & (1 << i))]));
      const tray = padTray(L, active, active);
      const rects = [];
      const keep = housingBoxes(tray);
      for (const k of Object.keys(tray.wells)) {
        if (normal.wells[k] && ['attack', 'big', 'block', 'stick', 'special', 'w1'].includes(k)) {
          assert.deepEqual(tray.wells[k], normal.wells[k], k + ' stays under the thumb');
        }
        if (k === 'bash' && !active.special) assert.deepEqual(tray.wells[k], normal.wells.special);
        const r = bounds(tray, k, active);
        assert.ok(r.y >= 0 && r.x >= 0 && r.end <= width);
        assert.ok(keep.some(b => b.l <= r.x && b.r >= r.end && b.hi >= r.top), k + ' under the rim');
        for (const q of rects) {
          assert.ok(r.end <= q.x || r.x >= q.end || r.top <= q.y || r.y >= q.top, k + ' covers ' + q.name + ' at ' + width);
        }
        rects.push(r);
      }
      const lip = tray.tray.ledge;
      if (lip) {
        assert.ok(lip.rise > 0 && lip.rise <= 44);
        assert.ok(rects.some(r => r.top > tray.shell.h), 'only active controls may raise the rim');
      }
      count++;
    }
  }
}
console.log(count + ' controller layouts passed.');

/* ═══ v2.3.6929: GREEN FOR WORN (card OG part 8) ═══
 *
 * The owner, 2026-12-01: "a green border around each equipped item or a green
 * background for equipped items ... Probably green outline but I'd need to see
 * both".  src/game/wornLook.js gives a slot's marks; GearTab's cells and an
 * inspected player's (DashInspect) wear them.  Fails:
 *   W1  the green not the game's own "positive" (src/styles/game.css
 *       --ui-positive), or the fill not that same green;
 *   W2  the switch: anything but `fill` is the default outline;
 *   W3  an empty slot marked (it stays plain), or a worn one unmarked in
 *       either look; the grade's colour or the hand's place lost in the line;
 *   W4  a cell that does not ask: GearTab.jsx's GearCellView or
 *       DashInspect.jsx's known cell not calling wornMarks.
 * Run: node tools/guards/worn-look.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WORN_GREEN, WORN_FILL, wornLookOf, wornMarks } from '../../src/game/wornLook.js';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

ok('W1 the green is game.css --ui-positive, the fill the same green', () => {
  const m = read('src/styles/game.css').match(/--ui-positive:\s*(#[0-9A-Fa-f]{6})\s*;/);
  assert.ok(m, 'game.css defines --ui-positive');
  assert.equal(WORN_GREEN.toUpperCase(), m[1].toUpperCase());
  const h = WORN_GREEN.slice(1);
  const rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ');
  assert.ok(WORN_FILL.startsWith(`rgba(${rgb}, `), WORN_FILL + ' is not ' + WORN_GREEN);
});

ok('W2 only "fill" is the fill; anything else the default line', () => {
  assert.equal(wornLookOf('fill'), 'fill');
  assert.equal(wornLookOf(' FILL '), 'fill');
  for (const v of [null, undefined, '', 'line', '0', '1', 'green', '__proto__']) assert.equal(wornLookOf(v), 'line');
});

ok('W3 empty plain; worn green in both looks; grade and hand kept', () => {
  for (const look of ['line', 'fill']) {
    const e = wornMarks({ worn: false, look });
    assert.equal(e.border, null); assert.equal(e.background, null); assert.equal(e.insets.length, 0);
  }
  const l = wornMarks({ worn: true, look: 'line' });
  assert.equal(l.border, WORN_GREEN); assert.equal(l.background, null);
  const f = wornMarks({ worn: true, look: 'fill' });
  assert.equal(f.background, WORN_FILL); assert.equal(f.border, null);
  const g = wornMarks({ worn: true, look: 'line', grade: '#5B99DE' });
  assert.deepEqual(g.insets, ['inset 0 0 0 2px #5B99DE']);
  const gh = wornMarks({ worn: true, look: 'line', grade: '#5B99DE', held: true });
  assert.deepEqual(gh.insets, ['inset 0 0 0 4px #5B99DE'], 'the grade ring sits inside the hand\'s 2 px gold');
});

ok('W4 both grids ask wornMarks', () => {
  const gear = read('src/ui/mobile/dash/GearTab.jsx');
  const cell = gear.slice(gear.indexOf('const GearCellView'), gear.indexOf('const GearTabChoice'));
  assert.match(cell, /wornMarks\(\{ worn: filled && !tile0/);
  assert.match(cell, /wm\.background \|\|/);
  assert.match(cell, /wm\.border \?/);
  const insp = read('src/ui/mobile/dash/DashInspect.jsx');
  assert.match(insp, /wornMarks\(\{ worn: true \}\)/);
});

console.log(`worn-look: ${n} passed`);

/* ═══ v2.3.6929: GREEN FOR WORN (card OG part 8) ═══
 *
 * The owner, 2026-12-01: "a green border around each equipped item or a green
 * background for equipped items ... Probably green outline but I'd need to see
 * both".  src/game/wornLook.js gives a slot's marks; GearTab's cells and an
 * inspected player's (DashInspect) wear them.  Fails:
 *   W1  the green not the game's own "positive" (src/styles/game.css
 *       --ui-positive), or the fill not that same green;
 *   W2  (v2.3.6935, card OG part 15: the owner, "I like green background
 *       better") the `?wornlook` switch back, or the outline;
 *   W3  an empty slot marked (it stays plain), or a worn one without the
 *       green ground;
 *   W4  a cell that does not ask: GearTab.jsx's GearCellView or
 *       DashInspect.jsx's known cell not calling wornMarks.
 * Run: node tools/guards/worn-look.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as WL from '../../src/game/wornLook.js';
import { WORN_GREEN, WORN_FILL, wornMarks } from '../../src/game/wornLook.js';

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

ok('W2 one look, no switch: the green ground only', () => {
  assert.equal(WL.wornLook, undefined, 'the ?wornlook reader is gone');
  assert.equal(WL.wornLookOf, undefined);
  assert.doesNotMatch(read('src/game/switches.js'), /'wornlook'/, 'the switch is gone from the page\'s list');
  assert.doesNotMatch(read('tools/guards/lib/switches.mjs'), /'\?wornlook'/, 'and from the switch table');
});

ok('W3 empty plain; worn on the green ground, its own border kept', () => {
  const e = wornMarks({ worn: false });
  assert.equal(e.border, null); assert.equal(e.background, null); assert.equal(e.insets.length, 0);
  for (const m of [wornMarks({ worn: true }), wornMarks({ worn: true, held: true, grade: '#5B99DE' })]) {
    assert.equal(m.background, WORN_FILL); assert.equal(m.border, null); assert.equal(m.insets.length, 0);
  }
});

ok('W4 both grids ask wornMarks', () => {
  const gear = read('src/ui/mobile/dash/GearTab.jsx');
  const cell = gear.slice(gear.indexOf('const GearCellView'), gear.indexOf('const GearTabChoice'));
  assert.match(cell, /wornMarks\(\{ worn: filled && !tile0/);
  assert.match(cell, /wm\.background \|\|/);
  const insp = read('src/ui/mobile/dash/DashInspect.jsx');
  assert.match(insp, /wornMarks\(\{ worn: true \}\)/);
});

console.log(`worn-look: ${n} passed`);

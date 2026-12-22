// v2.3.6656. The nameplate must agree with the drop even before Pixi
// resolves a facing. All four Frost Ridge actors have snowman AI.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { loadSrc } from '../../tools/guards/lib/loadSrc.mjs';
import { fieldSkull, fieldRemains, remainsForKey } from '../../src/data/remains.js';

// No browser decoders in this test. Keep the art deliberately pending.
mock.timers.enable({ apis: ['setTimeout'] });
globalThis.Image = class {};
const { fieldDraw, fieldProfile, clearField } = await loadSrc('src/rendering/paintedWild.js');
const S = { currentZone: 'wheel', player: { x: 70, y: 120 }, rpg: { _quests: {} } };
const names = new Set();
for (let i = 0; i < 4; i++) {
  const m = { id: 'wm-frost-t2-' + i, arch: 'snowman', home: 'frost', x: 0, y: 0, alive: true };
  const d = { _spriteBody: {}, _size: 36 };
  const check = () => {
    fieldDraw(S, m, d, 1200);
    const skull = fieldSkull(m, S.rpg, 'snowman');
    const item = fieldRemains(skull) || remainsForKey(skull);
    const name = d._wildArt?.name || 'Snowman';
    assert.equal(name + ' Remains', item.name);
    assert.equal(fieldProfile(m, S.rpg._quests)?.name || 'Snowman', name);
    return name;
  };
  const name = check();
  names.add(name);
  S.rpg._quests.tut_2 = 'active';
  assert.equal(check(), 'Snowman');
  S.rpg._quests.tut_2 = 'turnedIn';
  assert.equal(check(), name);
}
clearField();
mock.timers.reset();
delete globalThis.Image;
assert.deepEqual([...names].sort(), ['Bell Yak', 'Mirror Fox', 'Rime Owl', 'Snowman']);
console.log('PASS Frost Ridge nameplates before first decode, during the Mayor job and after turn-in');

/* v2.3.7469: forged shields use one shared atlas in the world and portrait.
 * No DOM, Pixi or art tooling needed for these asset and direction checks. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLACKSMITH_TIERS } from '../../src/data/index.js';
import { SHIELD_ATLAS, SHIELD_CELL, SHIELD_ROWS, shieldCellFor, shieldFacing, shieldIconFor } from '../../src/rendering/metalShield.js';

const read = path => readFileSync(new URL('../../public' + path.split('?')[0], import.meta.url));
const atlas = read(SHIELD_ATLAS);
assert.equal(atlas.toString('ascii', 8, 12), 'WEBP');
function dimensions(file) {
  const type = file.toString('ascii', 12, 16);
  if (type === 'VP8X') return [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1];
  if (type === 'VP8L') return [1 + (file.readUInt16LE(21) & 16383), 1 + ((file.readUInt32LE(21) >>> 14) & 16383)];
  throw new Error('Expected a shield atlas with transparency');
}
assert.equal(SHIELD_ROWS.length, 19);
assert.deepEqual(dimensions(atlas), [3 * SHIELD_CELL, 19 * SHIELD_CELL]);
assert.equal(shieldIconFor(null), null);
for (const gearBase of ['wood', 'ww_pine', 'constructor', '__proto__', '../copper', '']) {
  assert.equal(shieldCellFor({ gearBase }, 'front'), null);
  assert.equal(shieldIconFor({ gearBase }), '/icons/items/shield.webp');
}
assert.equal(shieldIconFor('steel'), '/icons/items/shield-blacksteel.webp');
const icons = new Set();
for (const [row, gearBase] of SHIELD_ROWS.entries()) {
  const name = BLACKSMITH_TIERS[gearBase].label + ' Shield';
  const item = { gearBase, name };
  const icon = shieldIconFor(item);
  assert.equal(read(icon).toString('ascii', 8, 12), 'WEBP');
  assert.equal(icon, shieldIconFor({ shield: name }));
  assert.equal(icon, shieldIconFor({ shield: 'custom', shieldBase: gearBase }));
  assert.equal(icon, shieldIconFor(gearBase));
  icons.add(icon);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const { view, mirror } = shieldFacing(angle);
    assert.equal(mirror, [3, 4, 7].includes(i));
    assert.deepEqual(shieldFacing(angle - 2 * Math.PI), { view, mirror });
    const cell = shieldCellFor(item, view);
    assert.deepEqual(cell, { x: [2, 1, 0, 1][i % 4] * SHIELD_CELL, y: row * SHIELD_CELL });
    assert.equal(cell, shieldCellFor({ shieldBase: gearBase }, view));
    assert.equal(cell, shieldCellFor({ shield: name }, view));
  }
}
assert.equal(icons.size, 19);
console.log('19 forged shield icons and all atlas cells, eight directions, peer fallback and Pine passed.');

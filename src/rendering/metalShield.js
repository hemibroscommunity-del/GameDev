/* v2.3.7469: the smith's heater shields share one atlas. Each forge tier
   has one row in recipe order. Pine keeps its round art and its old icon. */
import { BLACKSMITH_TIERS } from '../data/gameSystems.js';
import { assetUrl } from '../game/assetUrl.js';
import { forgeMaterial } from './traits/materialTints.js';

export const SHIELD_ATLAS = '/ui/gear/metal-shields.webp?v=2.3.7469';
export const SHIELD_CELL = 96;
export const SHIELD_ROWS = Object.freeze(Object.keys(BLACKSMITH_TIERS).filter(key => key !== 'wood'));
const rowIndex = new Map(SHIELD_ROWS.map((base, row) => [base, row]));
const byName = new Map(SHIELD_ROWS.map(base => [BLACKSMITH_TIERS[base].label + ' Shield', base]));
const icons = SHIELD_ROWS.map(base => assetUrl('/icons/items/shield-' + forgeMaterial(base) + '.webp'));
const cells = SHIELD_ROWS.map((base, row) => Object.freeze({
  front: { x: 0, y: row * SHIELD_CELL },
  '3q': { x: SHIELD_CELL, y: row * SHIELD_CELL },
  side: { x: 2 * SHIELD_CELL, y: row * SHIELD_CELL },
}));

// Local item, inspect sheet, presence (including old name-only presence),
// or the smith's bare tier key. Never construct a path from a peer's string.
function rowFor(item) {
  if (!item) return undefined;
  const key = typeof item === 'string' ? item : item.gearBase || item.shieldBase || item.mat;
  if (key) return rowIndex.get(key === 'blacksteel' ? 'steel' : key);
  return rowIndex.get(byName.get(item.shield || item.name));
}

export function shieldIconFor(item) {
  if (!item) return null;
  return icons[rowFor(item)] || '/icons/items/shield.webp';
}

// A cell is shared by Pixi and the Canvas compositor. The latter copies from
// the sheet directly, so showing another metal needs no new decoded picture.
export function shieldCellFor(item, view) {
  const row = cells[rowFor(item)];
  return row && Object.hasOwn(row, view) ? row[view] : null;
}

// NE/NW use the opposite mirrors from SE/SW. N reuses the front.
const views = ['side', '3q', 'front', '3q', 'side', '3q', 'front', '3q'];
const mirrors = [false, false, false, true, true, false, false, true];
const directions = views.map((view, i) => ({ view, mirror: mirrors[i] }));
export function shieldFacing(angle) {
  const tau = Math.PI * 2;
  const a = ((angle % tau) + tau) % tau;
  return directions[Math.round(a / (Math.PI / 4)) % 8];
}

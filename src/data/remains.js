/* ═══ v2.3.3525: "REMAINS", NOT "REMNANTS" ═══
 *
 * The owner: "please change 'remnants' to 'remains' since it's a more common
 * term that won't confuse people."  What a slain monster leaves for the
 * Mayor's errands is called its REMAINS wherever a player reads it -- the bag,
 * the quests, the codex, the trade window, the market, the mail.
 *
 * THE KEYS STAY.  'slime-remnants' and the rest are in every saved bag, in the
 * worker's quest objectives and its loot rolls, and in the art's file names; a
 * key is an identifier, this is the label (the same rule as ITEM_NAMES'
 * 'whetstone' for the Fury Tonic).  The snowman's key is just 'snowman'.
 */
import { BESTIARY } from './fieldArt.js';
import { fieldSpecies } from './fieldIdentity.js';
import { assetUrl } from '../game/assetUrl.js';

const names = {
  'snowman': 'Snowman Remains',
  'slime-remnants': 'Slime Remains',
  'skeleton-remnants': 'Skeleton Remains',
  'fire-goblin-remnants': 'Fire Goblin Remains',
};
const original = {
  M000: ['slime-remnants', 'slime'],
  M008: ['fire-goblin-remnants', 'fire-goblin'],
  M010: ['snowman', 'snowman'],
};

// Mist's six recurring slots include two brutes without remains. These
// fractions describe eligible spawn sites in the full Wheel, not a roll.
// The field-loot test counts them directly across every tier and species.
const mistShare = { M029: 42 / 63, M030: 40 / 59, M031: 38 / 57, M032: 40 / 61 };
const byId = Object.create(null);
const byKey = Object.create(null);
for (const { id, name, land } of BESTIARY) {
  if (land === 'tidal' || land === 'hollows') continue;
  // Stable IDs survive future renames. Keep the Mayor's saved stacks.
  const [key, picture] = original[id] || [id.toLowerCase() + '-remnants', id];
  names[key] ||= name + ' Remains';
  byId[id] = byKey[key] = Object.freeze({
    key, name: names[key], icon: assetUrl('/icons/items/remnants-' + picture + '.webp'),
    chance: mistShare[id] || 1,
  });
}
export const REMAINS_NAMES = Object.freeze(names);
export function fieldRemains(id) { return byId[id] || null; }
export function remainsForKey(key) { return byKey[key] || null; }

// On the wire 'skull' is the drop's source. Use an M-number for new
// items, keeping the old sources for quests and all non-field encounters.
// Eligibility is fixed by the original spawn. This never rolls a bonus.
export function fieldSkull(m, player, source) {
  if (!source) return null;
  const id = fieldSpecies(m, player);
  if (!id || original[id]) return source;
  return byId[id] && !(mistShare[id] && (source === 'brute' || source === 'bogLurker')) ? id : null;
}

/** A remains key's words, or null for any other key. */
export function remainsName(key) {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(REMAINS_NAMES, key) ? REMAINS_NAMES[key] : null;
}

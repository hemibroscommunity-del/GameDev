/* ═══ v2.3.6985: POWER'S PARTNER, "A WEAPON OF YOUR LEVEL" (card PTS PR 6) ═══
 *
 * The tierMult of the best rung a lane's skill may wear, up to the forge's
 * top rung today (partners.js PARTNERS.TOP_RUNG: obsidian / ironbark), asked
 * of the page's own equip gate (gameSystems.js canEquipItem, the mirror of
 * gear.js _prog3EquipOk) exactly as the worker's partners.js
 * _partnerWeaponAtLevel asks its gate.  Its own file, handed to partners.js
 * by setPartnerRungWant when this loads (data/index.js loads it for the
 * game; a node suite imports it): partners.js is read by prog3.js, which
 * gameSystems.js reads, so partners.js importing the gate would be a cycle;
 * and gameSystems.js is at its statement line (four-lines). */
import { canEquipItem, BLACKSMITH_TIERS, WOODWORKING_TIERS } from './gameSystems.js';
import { setPartnerRungWant, PARTNERS } from './partners.js';

export function partnerRungWant(rpg, lane) {
  const wood = lane === 'bow' || lane === 'staff';
  const table = wood ? WOODWORKING_TIERS : BLACKSMITH_TIERS;
  const keys = Object.keys(table);
  let want = table[keys[0]].tierMult;
  for (let i = Math.min(PARTNERS.TOP_RUNG, keys.length - 1); i >= 0; i--) {
    const probe = { type: wood ? lane : 'sword', gearBase: (wood ? 'ww_' : '') + keys[i], tierMult: table[keys[i]].tierMult };
    if (canEquipItem(rpg, probe, 'weapon')) { want = table[keys[i]].tierMult; break; }
  }
  return want;
}
setPartnerRungWant(partnerRungWant);

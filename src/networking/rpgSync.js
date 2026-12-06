/* ═══ v2.3.7181 (card PERF PR 2): COALESCED RPG STATE SYNC & LOOP HELPERS ═══
 *
 * 1. syncRpgState(setRpgState, rpg): coalesces multiple `setRpgState({ ...rpg })`
 *    triggers fired within the same WebSocket message / microtask (e.g. a tick
 *    carrying multiple combat / loot / skill events) into ONE React transition
 *    using the latest state snapshot, preventing burst re-renders of BroTown.
 * 2. statsUpdateSig(rpgState): computes the exact mutation-safe stats_update
 *    dedupe signature out-of-line so BroTown.jsx stays well under four-lines.
 * 3. findClosestGatherNode(S, hasGatherTool, nodeReachDist): distance-first
 *    proximity scan with hoisted tool checks and frame clock.
 */
import { startTransition } from 'react';
import { _objectSpread } from '@/lib/babelHelpers.js';

export function syncRpgState(setRpgState, rpg) {
  if (typeof setRpgState !== 'function' || !rpg) return;
  const pending = syncRpgState._pending || (syncRpgState._pending = new WeakMap());
  const slot = pending.get(setRpgState);
  if (slot) {
    slot.rpg = rpg;
    return;
  }
  const entry = { rpg };
  pending.set(setRpgState, entry);
  queueMicrotask(() => {
    pending.delete(setRpgState);
    const snap = _objectSpread({}, entry.rpg);
    startTransition(() => {
      setRpgState(snap);
    });
  });
}

function _flatSig(obj, empty) {
  if (!obj) return empty;
  let out = '';
  for (const k in obj) {
    const v = obj[k];
    if (v && typeof v === 'object') return JSON.stringify(obj);
    out += k + '=' + v + ';';
  }
  return out;
}

export function statsUpdateSig(rpgState) {
  const amuBon = rpgState._amuletBonus || null;
  const amuletHpRegen = (amuBon && amuBon.stat === 'hpRegen') ? (amuBon.value || 0) : 0;
  const amuletStaminaRegen = (amuBon && amuBon.stat === 'staminaRegen') ? (amuBon.value || 0) : 0;
  return [
    0, amuletHpRegen, amuletStaminaRegen,
    rpgState.power || 0, rpgState.vitality || 0, rpgState.endurance || 0,
    rpgState.agility || 0, rpgState.mind || 0,
    rpgState.armor ? JSON.stringify(rpgState.armor) : 'noarmor',
    _flatSig(rpgState.weaponSpecs, 'nospecs'),
    _flatSig(rpgState.weaponSkills, 'noskills'),
    _flatSig(rpgState.weaponUnspent, 'nounspent'),
    _flatSig(rpgState.defenseSkill, 'nodef'),
    typeof rpgState.defenseUnspent === 'number' ? ('du' + rpgState.defenseUnspent) : 'nodu',
    _flatSig(rpgState.defenseSpec, 'nodspec'),
    _flatSig(rpgState.hpSpec, 'nohp'),
    typeof rpgState.hpUnspent === 'number' ? ('hu' + rpgState.hpUnspent) : 'nohu',
    _flatSig(rpgState.enduranceSpec, 'noen'),
    typeof rpgState.enduranceUnspent === 'number' ? ('eu' + rpgState.enduranceUnspent) : 'noeu',
  ].join('|');
}

export function findClosestGatherNode(S, hasGatherTool, nodeReachDist) {
  const nodes = S.gatherNodes;
  const P = S.player;
  let best = null;
  let closestDist = Infinity;
  if (nodes && nodes.length && P) {
    const now = Date.now();
    const rpg = S.rpg;
    const px = P.x, py = P.y;
    const hasTree = hasGatherTool(rpg, 'tree');
    const hasFish = hasGatherTool(rpg, 'fishSpot');
    const hasOre = hasGatherTool(rpg, 'oreVein');
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n || !n.alive || (n.respawnAt && now < n.respawnAt)) continue;
      /* Cheap AABB pre-filter (max tall-tree reach is < 350 px) before tool check & hypot */
      if (Math.abs(n.x - px) > 360 || Math.abs(n.y - py) > 360) continue;
      const nt = n.nodeType;
      if (nt && !(nt === 'tree' ? hasTree : nt === 'fishSpot' ? hasFish : nt === 'oreVein' ? hasOre : hasGatherTool(rpg, nt))) continue;
      const nd = nodeReachDist(S, n);
      if (nd != null && nd < closestDist) { closestDist = nd; best = n; }
    }
  }
  if (S._campfire && S._campfire.alive) {
    const cfd = nodeReachDist(S, S._campfire);
    if (cfd != null && cfd < closestDist) { closestDist = cfd; best = S._campfire; }
  }
  return best;
}

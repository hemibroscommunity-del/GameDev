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
 *
 * v2.3.7191, on 1 (the review of 2026-12-07; by reading, not counted on a
 * page): the root is React 18's createRoot, which already draws ONCE for
 * every set made in one message, so there were no "burst re-renders" to
 * prevent.  What this helper changes is PRIORITY: the redraw is a
 * transition (cut into slices, behind anything urgent) where it was a
 * blocking redraw, which is the page's-one-thread law's saving; the
 * microtask saves the extra copies of the character a message made.  So
 * startTransition is the point, not noise: do not take it out, and do not
 * send a site that must be drawn at once through here.  One state now has
 * writers at two priorities: a direct set made while a transition waits is
 * committed first and the older copy can be the one left on screen until
 * the next set (the clan panel is such a writer: it sets a copy of the
 * React copy, `rpgState`, to force a redraw).  S.rpg itself is written at
 * once, as before.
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

/* v2.3.7191: WHY EACH THING IS IN THIS LIST, AND WHY THREE ARE NOT.  The notes
   below stood on these lines in BroTown.jsx (the stats_update effect) until
   v2.3.7181 moved the list here and left them behind; they are back in their
   own words, with only "below" and "this effect" re-pointed.  The list is the
   stats_update's dedupe: BroTown.jsx sends one only when this string changes
   (its note there: "Signature dedupe").  What is NOT in it matters as much as
   what is, and nothing but these notes said so. */
export function statsUpdateSig(rpgState) {
  const amuBon = rpgState._amuletBonus || null;
  const amuletHpRegen = (amuBon && amuBon.stat === 'hpRegen') ? (amuBon.value || 0) : 0;
  const amuletStaminaRegen = (amuBon && amuBon.stat === 'staminaRegen') ? (amuBon.value || 0) : 0;
  return [
    /* v2.3.1158: maxHp/maxStamina/maxMana are OUT of the dedupe
       signature (they stay in the payload for old-worker compat).
       The worker ignores and recomputes them, then echoes ITS values
       back -- so any coefficient skew between client and worker made
       the signature flip on every recalcDerived, re-emitting
       stats_update in a loop (the "coins flashing" storm when a
       cached pre-1156 client met the 1156 worker).  Locally-derived
       values the server overwrites must never re-trigger the effect
       that sends stats_update (BroTown.jsx). */
    /* v2.3.7191: the 0 that leads is where `def` stood: the old
       damage-reduction number, 0 on the wire since v2.3.227 (BroTown.jsx still
       sends it, `var def = 0`, with why).  It never changes, so it decides
       nothing. */
    0, amuletHpRegen, amuletStaminaRegen,
    rpgState.power || 0, rpgState.vitality || 0, rpgState.endurance || 0,
    rpgState.agility || 0, rpgState.mind || 0,
    /* v2.3.1155: the five retired T2 stats left the signature with
       the wire fields (the stats_update payload, BroTown.jsx). */
    /* v2.3.236: include armor in the dedupe so armor swaps trigger
       a fresh stats_update -- otherwise the worker's view of armor
       goes stale and its echoed player_state silently re-equips. */
    rpgState.armor ? JSON.stringify(rpgState.armor) : 'noarmor',
    /* v2.3.912: include the weapon build channels so spending a point
       actually changes the signature and re-emits stats_update (otherwise
       the worker never learns and channel damage stays client-only). */
    _flatSig(rpgState.weaponSpecs, 'nospecs'),
    /* v2.3.1021: weapon/defense SKILL track in the signature so a kill that
       only levels a weapon skill (or a Tier-2 spend) re-emits stats_update
       and the worker persists it -- without this a level-up never reaches
       the server (the sig wouldn't change) and resets on reconnect. */
    _flatSig(rpgState.weaponSkills, 'noskills'),
    _flatSig(rpgState.weaponUnspent, 'nounspent'),
    _flatSig(rpgState.defenseSkill, 'nodef'),
    typeof rpgState.defenseUnspent === 'number' ? ('du' + rpgState.defenseUnspent) : 'nodu',
    _flatSig(rpgState.defenseSpec, 'nodspec'),
    /* v2.3.1154: HP/Endurance grid track in the signature so a grid
       spend (or point grant) re-emits stats_update. */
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
      /* v2.3.7181: a cheap box first, before the tool check and the reach
         test's square root.
         v2.3.7191: WHAT THE 360 HOLDS TO.  (This note said only "max tall-tree
         reach is < 350 px": true up to gathering level 60, and the tables go
         to 96.)  A node is in reach up to NODE_REACH_PAD, 56 px, outside its
         reach box (BroTown.jsx nodeReachDist), and the box that goes furthest
         from the node's point is a tree's, straight up from it:
         168 x (1 + (step - 1) x 0.15) px (game/tierTrees.js treeReachBox; a
         step is ten gathering levels).  With the pad that is 274 px for the
         tallest tree planted today (level 21: WHEEL.NODE_TIERS,
         server/src/wheelzone.js), 350 for levels 51 to 60, 375 for 61 to 70
         and 451 at the top step.  So 360 is right up to level 60 and WRONG
         from 61: a player standing above such a tree, in the last of its reach
         (15 px of it at 61, 91 at the top step), would have it passed over
         here before the exact test saw it, and the harvest button would not
         light, with nothing to say why.  Whoever plants a tree past level 60
         makes this number that tree's reach, or works it out from
         treeReachBox, in the same change.  The other kinds are far inside it:
         a rock at most 166 px (game/tierOre.js oreGeom), a fishing spot 211 at
         the top step (BroTown.jsx nodeWorldBox). */
      if (Math.abs(n.x - px) > 360 || Math.abs(n.y - py) > 360) continue;
      const nt = n.nodeType;
      /* v2.3.3145: one you hold no tool for is not drawn, so it is not
         in reach either -- it was, and a hidden copper vein nearer than
         the pine beside it took this, and the gate after this scan
         (BroTown.jsx, S._nearNode) then offered NOTHING: no harvest of the
         tree you can see (TRAPS §140).
         v2.3.7191: this note and the ones in statsUpdateSig came across from
         BroTown.jsx, where v2.3.7181's move had left them. */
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

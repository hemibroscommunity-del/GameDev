import { bronzeObserver } from '../../../rendering/bronze/feed.mjs';
/* v2.3.1330 (owner: one-tap Unequip in the Equipped tab's display
   pane): the four unequip flows, hoisted OUT of ItemDetailPopup's
   component closure into this shared module so the pane button and
   the popup's Unequip action run ONE implementation — the
   load-bearing details (weapon server-sync + active-slot repair
   v2.3.1159, the HP-neutral armor recalc + stats_update push
   v2.3.236, gearStash round-trip v2.3.685) live exactly once.
   A separate module (not exports on ItemDetailPopup) because the
   popup already imports thumbFor/iconFor/classify FROM
   InventoryPanel — importing back would create a cycle. */

import { getState } from './common.js';
import { gearRoom } from '@/game/gearAdopt.js';
import { BT_AUDIO } from '@/data/index.js'; /* v2.3.2638: the equip tick */
import { t1StatsPayload } from '@/game/t1Sync.js'; /* v2.3.1633: one gate, every sender */
import { GEAR_CATALOG, getEquip, setEquip, syncArmorLayers } from '../../../rendering/gearCatalog.js';
import { recalcDerived, WEAPON_STASH_MAX, canEquipItem, getEquipReqLabel } from '../../../data/gameSystems.js'; /* v2.3.2664: + the armour Defense gate */
import { pushDmgPopup } from '@/game/combatHelpers.js'; /* v2.3.2123: say why a refusal happened */
import { prog3Live } from '@/data/prog3.js'; /* v2.3.4386: the weapon gate asks only whom the worker asks */
import { syncShieldWorn } from '@/game/shieldWear.js'; /* v2.3.3091: the worker learns the arm */
import { sendReveal, isUnrevealed, pieceOfTarget } from '@/game/revealBag.js'; /* v2.3.4012: a mystery piece's Reveal */
import { act } from '@/game/actions.js';   /* v2.3.5191: the page's requests leave through the action door (card K PR 7) */

function persist(R) {
  try { if (typeof window !== 'undefined') localStorage.setItem('bt_rpg', JSON.stringify(R)); } catch (e) {}
}

/* v2.3.1159: mirror weapon equip/unequip/slot changes to the worker —
   local mutation is prediction; the worker echo is authoritative.
   Gate on _serverMonsters (offline/legacy solo has no worker). */
/* v2.3.1687: `_serverMonsters` removed — see the long note on the twin of
   this helper in ItemDetailPopup.jsx.  Short version: it is false in town,
   these are town screens, so every loadout change made here was applied
   locally and told the worker nothing. */
function syncWeaponSlot(msg) {
  const S = getState();
  if (S && S.channel) {
    try { act(msg.type, msg.payload); } catch (e) {}   /* v2.3.5191: through the action door (actions.js) */
  }
}

function gearName(slot, gearId) {
  const c = (GEAR_CATALOG[slot] || []).find((g) => g.id === gearId);
  return (c && c.name) || 'Armor';
}

/* ═══ v2.3.2638: THE EQUIP TICK, AT THE SHARED CORE ═══
   Owner: "When I equipped and unequipped it didn't make a sound."

   v2.3.2637 put the ui-equip sound on toggleGearSlot and on ItemDetailPopup's
   own inline gear branch, and missed THIS FILE -- which is where the real
   work happens. These seven functions are the shared cores that both the
   dashboard InventoryPanel and ItemDetailPopup call, so unequipping a weapon,
   a shield, armour, legs or a gear slot, and equipping armour or legs back
   out of the stash, were all silent.

   The lesson is the one v2.3.2637 applied to ui-close and failed to apply
   here: wire the CHOKEPOINT, not a caller. One helper, called by each of the
   seven entry points.

   NOT in syncArmorChange -- that is an internal helper the others call, so
   the sound would fire twice for one gesture. */
function _equipTick() {
  BT_AUDIO.uiEquip();   /* v2.3.2639: deduped -- see uiTick.  v2.3.2659: gain + offset live in uiEquip */
}

export function unequipWeaponSlot(slot /* 'weapon' | 'ranged' | 'staff' */) {
  _equipTick();
  const S = getState();
  if (!S || !S.rpg) return;
  const R = S.rpg;
  const slotProp = slot === 'ranged' ? 'rangedWeapon'
                 : slot === 'staff'  ? 'staffWeapon'
                 : 'weapon';
  const cur = R[slotProp];
  if (!cur) return;
  if (!R.weaponStash) R.weaponStash = [];
  /* ═══ v2.3.2123: THE BAG HAS A LID, AND THE CLIENT HAS TO KNOW IT ═══
     Demo chat, Alix: "Just lost my magic stick ... Changed to the bow and cant
     find it back again", and Mudokan checking the obvious places: "It's not in
     inventory or in weapon equip character slot?"  "Nop sir i verify."

     This pushed UNCONDITIONALLY while the worker refuses the same request
     outright at the cap (gear.js _handleUnequipRequest: "stash full --
     reject").  So at eight weapons the client emptied the slot and grew its
     stash to nine, the worker kept the weapon equipped and its stash at eight,
     and the next player_state — which adopts weaponStash wholesale — replaced
     the client's nine with the worker's eight.  The ninth was the one the
     player had just taken off.  Measured in mp-weaponloss: a weapon the client
     holds and the worker does not is destroyed by the next echo, silently.

     Refusing here is what makes the two agree, and it is the same answer the
     worker already gives — so nothing is lost and nothing has to be merged
     back (merging a client-held weapon into an authoritative store is the
     duplication engine trade.js exists to avoid).  It is SAID OUT LOUD
     because "I pressed unequip and nothing happened" is the other half of the
     feedback (Excalibur: "I go to dashboard and select a weapon like sword and
     nothing happens"). */
  if (R.weaponStash.length >= WEAPON_STASH_MAX) {
    try {
      const P = S.player;
      if (P) pushDmgPopup(S, P.x, P.y - 40, 'WEAPON BAG FULL', '#D8A94D');
    } catch (e) { /* the refusal matters, the popup does not */ }
    return;
  }
  R.weaponStash.push(cur);
  R[slotProp] = null;
  syncWeaponSlot({ type: 'unequip_request', payload: { slot: slotProp } });
  if ((slotProp === 'rangedWeapon' && R.activeSlot === 'ranged')
      || (slotProp === 'staffWeapon' && R.activeSlot === 'staff')) {
    if (typeof bronzeObserver !== 'undefined') bronzeObserver?.intent(R, 'melee'); R.activeSlot = 'melee';
    syncWeaponSlot({ type: 'set_active_slot', payload: { slot: 'melee' } });
  }
  persist(R);
}

/* v2.3.7472: the full bag stays full on the server too. Don't put
   the piece in a local 49th place or play the success sound. */
function gearBagFull(S, slot) {
  if (gearRoom(S, slot)) return false;
  const P = S.player;
  if (P) pushDmgPopup(S, P.x, P.y - 40, 'GEAR BAG FULL', '#D8A94D');
  return true;
}

export function unequipShieldDirect() {
  const S = getState();
  if (!S || !S.rpg) return;
  const R = S.rpg;
  if (!R.shield || gearBagFull(S, 'shield')) return;
  _equipTick();
  if (!R.shieldStash) R.shieldStash = [];
  R.shieldStash.push(R.shield);
  R.shield = null;
  persist(R);
  syncShieldWorn(S);   /* v2.3.3091: so No man's land knows it is a spare now */
}

/* Direct stats_update push — these flows mutate S.rpg without going
   through setRpgState, so BroTown's React-driven stats_update
   useEffect doesn't fire on its own.  Send the armor change (with
   current raw stats) so the server recomputes maxes correctly. */
/* v2.3.1701: `opts.legs` adds the LEGS piece to the push.  It is opt-in
   rather than always-on for the reason spelled out in t1Sync.js: a field
   this client has not learned yet must be OMITTED, not reported as null —
   `_handleStatsUpdate` skips absent keys, so a chest swap made before the
   first player_state echo cannot wipe a legs piece the server is holding.
   Only the legs flows, which by definition know what they just equipped,
   send it. */
export function syncArmorChange(R, opts) {
  const S = getState();
  if (S && S.channel) {
    try {
      /* v2.3.1633: the five raw stats ride the SHARED gate now.  This
         push is a second, direct sender (these flows mutate S.rpg
         without setRpgState, so BroTown's React-driven stats_update
         never fires for them) and it reported the stats unconditionally
         -- so a client that had not yet learned them wiped the character
         by doing nothing more than unequipping a piece of armour, on any
         worker without the v2.3.1624 server-side guard.  See
         src/game/t1Sync.js. */
      /* ═══ v2.3.2535: NAME THE PIECE INSTEAD OF DESCRIBING IT ═══
         The worker now records every piece of gear it mints and gives it an
         id (`gid`).  When it advertises `caps.gearRef` we send the ID and
         nothing else, so the piece that gets equipped is the worker's own
         copy rather than this blob -- there is no quality or tierMult on the
         wire for anything to inflate.

         THREE cases, and all three have to work:
           - worn piece HAS an id -> send `<slot>Ref: '<gid>'`;
           - nothing worn        -> send `<slot>Ref: null` (unequip);
           - worn piece has NO id (every piece minted before v2.3.2534,
             which is most of what anybody owns today) -> send the OBJECT,
             exactly as before.  The worker cannot look up a piece it never
             recorded, so the describe path has to stay for legacy gear.

         Deploy-order safety (handoff rule 19): against a worker that has
         NOT advertised the flag we send the object for everything, which is
         byte-for-byte what this function did before.  Against a new worker
         an old client likewise only ever sends the object, and the worker
         still accepts it.  Safe in both directions. */
      const _byRef = !!(S._serverCaps && S._serverCaps.gearRef);
      const _ref = (slotVal) => (slotVal && typeof slotVal.gid === 'string' && slotVal.gid) ? slotVal.gid : null;
      const _armorField = (_byRef && (!R.armor || _ref(R.armor)))
        ? { armorRef: _ref(R.armor) }
        : { armor: R.armor || null };
      const _legsField = (_byRef && (!R.legsArmor || _ref(R.legsArmor)))
        ? { legsArmorRef: _ref(R.legsArmor) }
        : { legsArmor: R.legsArmor || null };
      act('stats_update', {   /* v2.3.5191: through the action door (actions.js) */
        ..._armorField,
        maxHp: R.maxHp || 100,
        ...(opts && opts.legs ? _legsField : null),
        ...t1StatsPayload(S, R),
        /* v2.3.1155: the five retired T2 stats are off the wire. */
      });
    } catch (e) {}
  }
}

export function unequipArmorDirect() {
  const S = getState();
  if (!S || !S.rpg) return;
  const R = S.rpg;
  if (!R.armor || gearBagFull(S, 'armor')) return;
  _equipTick();
  if (!R.armorStash) R.armorStash = [];
  R.armorStash.push(R.armor);
  R.armor = null;
  recalcDerived(R);
  R.hp = Math.min(R.maxHp, R.hp);  // cap only, no delta-subtract (v2.3.236)
  syncArmorLayers(R); /* v2.3.1703: the plate comes OFF the character too */
  persist(R);
  syncArmorChange(R);
}

/* v2.3.1703: the LEGS twin.  There was no unequip for a stat legs piece at
   all — v2.3.1701 shipped the equip side only, because the loadout cell's
   legs button was toggling the COSMETIC layer and looked like it already
   worked.  With the layer derived from this field, that button has to move
   the field, so the flow has to exist.  Mirrors unequipArmorDirect exactly,
   including the `legs: true` push without which the worker keeps the piece
   and the next full player_state puts it back on. */
export function unequipLegsDirect() {
  const S = getState();
  if (!S || !S.rpg) return;
  const R = S.rpg;
  if (!R.legsArmor || gearBagFull(S, 'legsArmor')) return;
  _equipTick();
  if (!R.legsStash) R.legsStash = [];
  R.legsStash.push(R.legsArmor);
  R.legsArmor = null;
  recalcDerived(R);
  R.hp = Math.min(R.maxHp, R.hp);
  syncArmorLayers(R);
  persist(R);
  syncArmorChange(R, { legs: true });
}

/* ═══ v2.3.1762: PUTTING A STAT PIECE ON, FROM ONE PLACE ═══
   Owner: "Unequipping the copper torso plate armor doesn't remove it from the
   equipped status on character chest piece and also still keeps the mitigation
   percentage of wearing the plate active."

   The loadout picker's row was toggling the COSMETIC layer only — it pushed a
   {slot, gearId} entry into gearStash and called setEquip(slot,'none').  Since
   v2.3.1703 that layer is DERIVED from the stat piece, so the row took the art
   off while the piece stayed worn: the worker kept mitigating, the cell kept
   reading equipped (it counts R.armor), and the next armour echo put the art
   straight back.

   The equip half lived as a closure inside ItemDetailPopup, bound to the card's
   own target, so the picker could not reuse it.  Both halves live here now and
   both callers share them — the alternative is a second copy of "wear a piece"
   that drifts from this one the first time either is touched. */
/* ═══ v2.3.2664: THE ARMOUR LADDER'S DEFENSE REQUIREMENT, ASKED FIRST ═══
   Owner: "Yeah I'll go with your defense requirements for next tiers" —
   5 Defense for tier 3, 10 for tier 4, 15 for tier 5 (gameSystems.js
   armorDefReq, the worker's own number).  Asked HERE, before the piece
   leaves the bag, because the worker's refusal is silent: without this the
   piece would go on, come straight back off on the next echo and land in the
   bag with a bare "BAG:" popup (wsClient.js v2.3.2122) — the "nothing
   happens" report again.  Said out loud instead, in the WEAPON BAG FULL
   posture, and no equip tick for an equip that did not happen. */
function _armorBlocked(S, R, piece, slot = 'armor') {
  if (canEquipItem(R, piece, slot)) return false;
  try {
    const req = getEquipReqLabel(piece, slot, R);
    const P = S.player;
    /* v2.3.3544: "NEEDS LEVEL 5" where armour asks your level (gear.js
       _gearOnLevel), "NEEDS 5 DEFENSE" against an older worker */
    const n = (req && req.req) || '';
    if (P) pushDmgPopup(S, P.x, P.y - 40, req && req.stat === 'level' ? 'NEEDS LEVEL ' + n : 'NEEDS ' + n + ' DEFENSE', '#D8A94D');
  } catch (e) { /* the refusal matters, the popup does not */ }
  return true;
}

/* v2.3.4012: a "?" from ANY caller (the card, the loadout picker) is revealed
   first and put on once its grade has landed (game/revealBag.js);
   `opts.revealed` is that second call, so a reveal is asked for once. */
function _revealFirst(S, kind, piece, opts, again) {
  if ((opts && opts.revealed) || !isUnrevealed(piece)) return false;
  return sendReveal(S, { kind, armor: piece }, again);
}

export function equipArmorFromStash(piece, opts) {
  const S = getState();
  if (!S || !S.rpg || !piece) return false;
  const R = S.rpg;
  if (_armorBlocked(S, R, piece)) return false;
  if (_revealFirst(S, 'stashArmor', piece, opts, () => equipArmorFromStash(piece, { revealed: true }))) return true;
  _equipTick();
  if (!R.armorStash) R.armorStash = [];
  const idx = R.armorStash.indexOf(piece);
  if (idx >= 0) R.armorStash.splice(idx, 1);
  if (R.armor) R.armorStash.push(R.armor);
  R.armor = piece;
  recalcDerived(R);
  R.hp = Math.min(R.maxHp, R.hp);  /* cap only, no delta-heal */
  syncArmorLayers(R);
  persist(R);
  syncArmorChange(R);
  return true;
}

export function equipLegsFromStash(piece, opts) {
  const S = getState();
  if (!S || !S.rpg || !piece) return false;
  const R = S.rpg;
  if (_armorBlocked(S, R, piece)) return false;  /* v2.3.2664: same gate, same slot key */
  if (_revealFirst(S, 'stashLegs', piece, opts, () => equipLegsFromStash(piece, { revealed: true }))) return true;   /* v2.3.4012 */
  _equipTick();
  if (!R.legsStash) R.legsStash = [];
  const idx = R.legsStash.indexOf(piece);
  if (idx >= 0) R.legsStash.splice(idx, 1);
  if (R.legsArmor) R.legsStash.push(R.legsArmor);
  R.legsArmor = piece;
  recalcDerived(R);
  R.hp = Math.min(R.maxHp, R.hp);
  syncArmorLayers(R);
  persist(R);
  /* `legs: true` or the worker never learns and the next echo takes it off. */
  syncArmorChange(R, { legs: true });
  return true;
}

export function unequipGearDirect(slot) {
  _equipTick();
  const S = getState();
  if (!S || !S.rpg) return;
  const R = S.rpg;
  const gearId = getEquip(slot);
  if (!gearId || gearId === 'none') return;
  if (!R.gearStash) R.gearStash = [];
  R.gearStash.push({ slot, gearId, name: gearName(slot, gearId) });
  setEquip(slot, 'none');
  persist(R);
}

/* ═══ v2.3.4151: THE THREE EQUIPS THAT LIVED INSIDE THE ITEM CARD ═══
   The Gear tab (GearTab.jsx) equips a bag piece from its middle panel, and
   the item card (ItemDetailPopup) from its own button -- one shared action
   list (itemActions.js) runs both, so these three left the card's component
   closure for this file, the way the armour pair did at v2.3.1762.  Bodies
   unchanged except where marked. */

/* v2.3.2341 (moved from ItemDetailPopup.jsx at v2.3.4151): find a bag weapon
   after the array was replaced under it.  Every player_state that carries
   weaponStash replaces the client array wholesale (wsClient.js), so an object
   a card or picker row captured on open stops being IN the bag by identity
   the moment one lands -- even though the weapon itself is still sitting
   there at the same index.  Identity first; then the index the tile was
   opened from, accepted only if the entry there is the same weapon by
   signature.  Anything else is -1: the caller must then do NOTHING, because
   the equip_request is what moves the weapon on the worker. */
export function sameWeapon(a, b) {
  return !!a && !!b && a.name === b.name && a.type === b.type
    && a.gearBase === b.gearBase && a.quality === b.quality;
}
export function resolveStashIdx(stash, wpn, hintIdx) {
  if (!Array.isArray(stash) || !wpn) return -1;
  const byRef = stash.indexOf(wpn);
  if (byRef >= 0) return byRef;
  const i = Number.isInteger(hintIdx) ? hintIdx : -1;
  if (i >= 0 && i < stash.length && sameWeapon(stash[i], wpn)) return i;
  return -1;
}

/* Which weapon slot does a `type` belong in. */
export function weaponSlotFor(type) {
  if (type === 'bow')   return 'rangedWeapon';
  if (type === 'staff') return 'staffWeapon';
  return 'weapon'; /* sword, greatsword */
}
const ACTIVE_FOR = { weapon: 'melee', rangedWeapon: 'ranged', staffWeapon: 'staff' };

/* A bag weapon into its slot (the old one back into the bag).  v2.3.2341's
   rule: a weapon the stash no longer holds is NOT equipped, before any local
   move or send.
   v2.3.4151: `opts.activate` -- the item card puts the weapon in your hand as
   it always has (the default); the Gear tab passes false, the brief's "which
   weapon is in hand stays the server's call": the slot fills, the hand stays
   where it was, unless the hand is EMPTY (an activeSlot pointing at a slot
   with nothing in it -- fists), where the new weapon is taken up so an equip
   never leaves you swinging nothing. */
/* ═══ v2.3.4386: A WEAPON ABOVE YOUR TRAINED LEVEL STAYS IN THE BAG ═══
   The state-machine sweep (V9b S7-12): every bag weapon's card offers Equip,
   and a bought or traded one above your trained level went into your hand
   here while the worker refused it (gear.js _prog3EquipOk), so the hand
   showed a weapon the worker was not swinging until the next join.  Asked
   the worker's way (prog3 only, as _prog3EquipOk passes everyone else) and
   said out loud, _armorBlocked's posture.  Shared with the Hero page's
   weapon picker (ItemDetailPopup). */
export function weaponBlocked(S, R, wpn) {
  if (!R || !wpn || !prog3Live(R) || canEquipItem(R, wpn, 'weapon')) return false;
  try {
    const req = getEquipReqLabel(wpn, 'weapon', R);
    const P = S && S.player;
    if (P) pushDmgPopup(S, P.x, P.y - 40, 'NEEDS ' + String((req && req.label) || 'LEVEL').toUpperCase() + ' ' + ((req && req.req) || ''), '#D8A94D');
  } catch (e) { /* the refusal matters, the popup does not */ }
  return true;
}
/* v2.3.4386: ...and a full weapon bag refuses an unequip, unequipWeaponSlot's
   v2.3.2123 answer, for the picker that never asked it (V9b M2-1). */
export function weaponBagFull(S, R) {
  if (!R || !Array.isArray(R.weaponStash) || R.weaponStash.length < WEAPON_STASH_MAX) return false;
  try {
    const P = S && S.player;
    if (P) pushDmgPopup(S, P.x, P.y - 40, 'WEAPON BAG FULL', '#D8A94D');
  } catch (e) { /* the refusal matters, the popup does not */ }
  return true;
}

export function equipStashWeapon(wpn, hintIdx, opts) {
  const S = getState();
  if (!S || !S.rpg || !wpn) return false;
  const R = S.rpg;
  const slot = weaponSlotFor(wpn.type);
  if (!R.weaponStash) R.weaponStash = [];
  const idx = resolveStashIdx(R.weaponStash, wpn, hintIdx);
  if (idx < 0) return false;
  if (weaponBlocked(S, R, R.weaponStash[idx])) return false;   /* v2.3.4386 */
  _equipTick();
  const live = R.weaponStash[idx];
  R.weaponStash.splice(idx, 1);
  const cur = R[slot];
  if (cur) R.weaponStash.push(cur);
  R[slot] = live;
  const activate = !opts || opts.activate !== false;
  const handField = { melee: 'weapon', ranged: 'rangedWeapon', staff: 'staffWeapon' }[R.activeSlot || 'melee'] || 'weapon';
  const handEmpty = !R[handField];
  /* v2.3.1159: server-sync -- pre-splice index, InventoryPanel convention;
     the slot activation must reach the worker too or its
     _computeAttackDamage keeps resolving the previous slot. */
  /* v2.3.5196 (the gatekeeper, sitting 30): the weapon's id taken from the
     weapon itself -- the stash above has already moved, so the action door's
     lookup by place would name the NEXT weapon */
  syncWeaponSlot({ type: 'equip_request', payload: { stashIdx: idx, slot, ...(live && typeof live.gid === 'string' ? { gid: live.gid } : {}) } });
  if (activate || handEmpty) {
    if (typeof bronzeObserver !== 'undefined') bronzeObserver?.intent(R, ACTIVE_FOR[slot]); R.activeSlot = ACTIVE_FOR[slot];
    syncWeaponSlot({ type: 'set_active_slot', payload: { slot: R.activeSlot } });
  }
  persist(R);
  return true;
}

export function equipStashShield(shield) {
  const S = getState();
  if (!S || !S.rpg || !shield) return false;
  const R = S.rpg;
  if (shield.slot === 'shield' && shield.mat && _armorBlocked(S, R, shield, 'shield')) return false;
  if (!R.shieldStash) R.shieldStash = [];
  const idx = R.shieldStash.indexOf(shield);
  if (idx < 0) return false;
  R.shieldStash.splice(idx, 1);
  if (R.shield) R.shieldStash.push(R.shield);
  R.shield = shield;
  BT_AUDIO.uiEquip();   /* v2.3.2877: the equip sample, not the generic click */
  persist(R);
  syncShieldWorn(S);   /* v2.3.3091: the worker learns the arm (No man's land's spares) */
  return true;
}

/* v2.3.685: worn gear (rendered steel chest/legs) back on from rpg.gearStash,
   any piece worn there going into the stash; setEquip drives the renderer. */
export function equipStashGear(g) {
  const S = getState();
  if (!S || !S.rpg || !g) return false;
  const R = S.rpg;
  if (!R.gearStash) R.gearStash = [];
  const idx = R.gearStash.indexOf(g);
  if (idx >= 0) R.gearStash.splice(idx, 1);
  const cur = getEquip(g.slot);
  if (cur && cur !== 'none') {
    R.gearStash.push({ slot: g.slot, gearId: cur, name: gearName(g.slot, cur) });
  }
  setEquip(g.slot, g.gearId);
  persist(R);
  return true;
}

/* ═══ v2.3.4012: REVEAL, AND "EQUIP REVEALS FIRST" ═══
   The owner: "Mystery item launched automatically. Should go to inventory
   then have reveal option."  The item card's Reveal (game/revealBag.js): ask
   the worker to open the piece; its ceremony plays, and `then` -- the equip,
   when Equip was pressed on a "?" -- runs once the grade has landed.  True
   when the ask went.  One entry of the card's action list, beside Equip. */
export function revealFromBag(target, then) {
  return sendReveal(getState(), target, then);
}

/* Is the card's piece still a "?" (Equip must reveal it first)? */
export function targetUnrevealed(target) {
  return isUnrevealed(pieceOfTarget(target));
}

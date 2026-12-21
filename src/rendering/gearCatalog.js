/* Equipment slots + per-slot selection store (localStorage).
 *
 * Mirrors the shirt/skin stores.  An equip is just an item id per slot (or
 * 'none').  The renderer stacks the matching gear sheet (gearSheets.js) above
 * the body.  See docs/archive/root/gear-layer-spec.md.
 */

import { onShirtChange } from './traits/shirtCatalog.js';
import { gearIdFor } from './gearVariants.js'; /* v2.3.1758: material -> art */
import { MATERIALS } from './traits/materialTints.js';
import { swValue } from '../game/switches.js';   /* v2.3.7165: ?tryon (below) */

export const GEAR_SLOTS = ['shirt', 'legs', 'chest', 'shoulders'];

/* Per-slot catalog.  v2.3.503 seeded a throwaway 'testplate' chest piece to
   prove the layered renderer; v2.3.1029 removed it (steelplate is the only
   chest armour now).
   v2.3.613: helmet/head slot removed -- the head/face is always shown (player
   identity) and only chest + legs plate are equippable. */
/* v2.3.748: 'shirt' slot (PoC) -- the t-shirt as a LAYERED overlay drawn under
   the armour, replacing the baked torso-retint shirt ("working terribly" per
   the owner).  The sheet is stored as a WHITE-BASE garment and tinted at
   render time to the picked shirt colour, like hats/hair.  South-only sheets
   so far (stand + jog); other dirs render no layer until their sheets exist. */
/* v2.3.1757: the copper set is the steel art in a different metal — see
   gearVariants.js.  It sits in the catalog so every existing path (the equip
   store, the preload sweep, the `gear` dev command) reaches it with no special
   casing, and it costs the loading screen nothing because preloadGear resolves
   it back to the steel sheets. */
/* ═══ v2.3.1761: ONE TIER IN THE GAME AT A TIME ═══
   Owner: "remove the steel or iron armor from the game until I add it in
   later.  It's appearing in player inventories who now also have the copper."

   They were right, and the mechanism is the loadout picker: once you own ANY
   stat piece for a slot it offers every CATALOGUED id for that slot
   (ItemDetailPopup, the v2.3.1750 ownership gate).  Adding copper beside steel
   therefore handed everyone who earned the copper a steel set as well.

   So the steel entries come out.  The ART stays exactly where it is — copper
   is drawn with it (gearVariants) — this list is only what the game OFFERS.
   Put a row back when the steel/iron tier is real and earnable. */
export const GEAR_CATALOG = {
  shirt: [{ id: 'none', name: 'None' }, { id: 'tshirt', name: 'T-Shirt' }],
  legs: [{ id: 'none', name: 'None' }, { id: 'coppergreaves', name: 'Copper Greaves' }],
  chest: [{ id: 'none', name: 'None' }, { id: 'copperplate', name: 'Copper Plate' }],
  shoulders: [{ id: 'none', name: 'None' }],
};

function makeSlotStore(slot, defId) {
  /* v2.3.538: key bumped to -v2 so any previously-saved steelplate/greaves
     equip is ignored and the new 'none' default wins (lets the bare,
     scale-normalized body show without stale localStorage overriding it). */
  /* v2.3.1665: bumped -v2 -> -v3.  The chest/legs defaults below changed
     from the steel set to 'none' (armor is EARNED now, from the tutorial
     arc), and without a key bump every existing tester keeps the steel
     they were silently given for testing.  Same reason v2.3.538 bumped
     -v1 -> -v2. */
  const key = 'bt-gear-v3-' + slot;
  let active = defId;
  try { const s = typeof localStorage !== 'undefined' && localStorage.getItem(key); if (s) active = s; } catch (e) { /* ignore */ }
  const listeners = new Set();
  return {
    get: () => active,
    set: (id) => {
      if (id === active) return;
      active = id;
      try { localStorage.setItem(key, id); } catch (e) { /* ignore */ }
      listeners.forEach(fn => { try { fn(id); } catch (e) { /* ignore */ } });
    },
    on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

/* v2.3.546: re-enable the existing steel set (covers jog+stand all 5 dirs,
   aligned to the current bodies) so the armored character is visible again
   over the now size-normalized body.  Bulk still varies per direction (old
   per-dir scale_mul) until the uniform re-extraction; alignment is already
   good.  Key stays bt-gear-v2-* (no stale equips under it, so this default
   wins). */
/* v2.3.1665: NEW PLAYERS START BARE.  chest/legs defaulted to the steel
   set, which was a TESTING shortcut that made every character begin the
   game already armoured — there was nothing to earn and no visible reward
   for the tutorial arc to pay.
   v2.3.1703: 'none' is now the ONLY authored value for these two — the
   layer is derived from the worn stat piece by syncArmorLayers below, so
   the default is simply "no stat armour yet".
   SHIRT STAYS 'tshirt' on purpose: isWearingArmor() deliberately excludes
   the shirt slot (see its comment), and the character-creator sync depends
   on it — defaulting it to 'none' would leave the body bare-chested and
   break the bare-hit sound logic in the other direction. */
const _stores = {
  /* v2.3.748 PoC: t-shirt layer ON by default so the preview shows it. */
  shirt: makeSlotStore('shirt', 'tshirt'),
  legs: makeSlotStore('legs', 'none'),
  chest: makeSlotStore('chest', 'none'),
  shoulders: makeSlotStore('shoulders', 'none'),
};

/* v2.3.604: build inventory items for the real armor gear (chest/legs), one per
   catalog entry (excluding 'none').  The inventory UI shows these in the
   chest/legs equip slots; equipping one calls setEquip(slot, gearId) via the
   GameApp bridge, which the renderer reads. */
export function gearInventoryItems() {
  const out = [];
  for (const slot of ['chest', 'legs']) {
    for (const c of (GEAR_CATALOG[slot] || [])) {
      if (c.id === 'none') continue;
      out.push({
        id: 'gear_' + slot + '_' + c.id, type: 'armor', slot, gearId: c.id,
        name: c.name, tier: 1, quality: 'normal', acquiredAt: 0,
        hardness: 0, temper: 0, count: null, gems: [], gemSlots: 0,
        stats: { def: 5 }, isNew: false,
      });
    }
  }
  return out;
}

/* v2.3.756: the character-creator's shirt picker drives the LAYER now (the
   baked shirt is retired): picking a shirt style equips it, picking None
   removes it.  Sync runs on CHANGE only, so a creator default of 'none'
   never strips the new-player default tshirt.  (shirtCatalog has no
   imports, so this static import cannot form a cycle.) */
onShirtChange((id) => setEquip('shirt', id === 'none' ? 'none' : 'tshirt'));

export function getEquip(slot) { return _stores[slot] ? _stores[slot].get() : 'none'; }
/* v2.3.1598: "is the player wearing a piece of armour?" — the test that picks
   the metallic armor-hit clang over the bare-flesh thud (BT_AUDIO.monsterHitHero).
   It was written out longhand at five call sites in monsterCombat.js and
   projectiles.js, and the server-authoritative hit path needed a sixth.  One
   definition instead, because the subtlety is easy to get wrong when copying:
   SHIRT IS DELIBERATELY EXCLUDED.  It is in GEAR_SLOTS and is worn by every
   new player by default (the tshirt above), so including it would make every
   character permanently "armoured" and the bare-hit sound unreachable. */
export function isWearingArmor() {
  return getEquip('chest') !== 'none'
    || getEquip('legs') !== 'none'
    || getEquip('shoulders') !== 'none';
}
export function setEquip(slot, id) { if (_stores[slot]) _stores[slot].set(id); }
/* v2.3.1757: QA hook, same shape as traits/headwearCatalog's __btSetHeadwear —
   the material pipeline has to be drivable from a test without a quest chain. */
if (typeof window !== 'undefined') window.__btSetGear = setEquip;
/* v2.3.2067: and the READ side, for the same reason.  qa-gear-smoke verified
   "the equip stuck" by reading the store's localStorage key directly, so the
   v2.3.1665 key bump (-v2 -> -v3) turned every one of its equip assertions
   into a silent false FAIL that outlived the reason for the bump.  A test that
   asks the module what is equipped cannot go stale when the key moves again. */
if (typeof window !== 'undefined') window.__btGetGear = getEquip;
/* v2.3.1758: QA hook — re-derive the worn layers after a test wears a piece,
   which is what every real equip path does (equipActions, ItemDetailPopup). */
if (typeof window !== 'undefined') window.__btSyncArmorLayers = (R) => syncArmorLayers(R);
/* v2.3.1761: what the game OFFERS per slot — the list the loadout picker
   builds from, so a test can pin that a retired tier is really gone. */
if (typeof window !== 'undefined') {
  window.__btGearCatalog = () => ({
    chest: (GEAR_CATALOG.chest || []).map((c) => c.id),
    legs: (GEAR_CATALOG.legs || []).map((c) => c.id),
    /* v2.3.2278: what is WORN, not just what exists.  A scenario that sets a
       slot with __btGearSet and then asserts a rendering outcome has to be
       able to prove the slot really took -- mp-fishhand's greaves case passes
       for the wrong reason if the tee is still on, because the shirt reaches
       the same branch by a different road. */
    worn: { chest: getEquip('chest'), legs: getEquip('legs'), shirt: getEquip('shirt') },
  });
}
export function onEquipChange(slot, fn) { return _stores[slot] ? _stores[slot].on(fn) : () => {}; }

/* ═══ v2.3.1703: THE STAT PIECE DRIVES THE RENDERED LAYER ═══
   Owner: "when you equip iron greaves it doesn't show on your character."

   There have been two armour systems side by side.  This module's
   chest/legs slots are the COSMETIC layer the renderer stacks over the
   body (steelplate / steelgreaves art).  `R.armor` and `R.legsArmor` are
   the STAT pieces the worker owns and the server's per-hit reduction
   reads (`_armorDrMult`).  Nothing connected them, so equipping the Iron
   Greaves the fire-goblin quest pays out moved the numbers and left the
   character bare — while the cosmetic set arrived, unrelated, on the
   tut_2 turn-in (a quest that since v2.3.1692 grants no armour at all).
   Armour you can see and armour that does something were two different
   things, which is exactly the confusion the owner hit.

   So the layer is DERIVED now: worn stat piece -> its art, no piece ->
   bare.  One writer, and "equipped" means one thing.  The cosmetic-only
   set is retired with it — reconcileGearStash purges any copy rather
   than issuing one, because a steel plate that reduces no damage is a
   costume the loadout screen would still call armour. */
/* ═══ v2.3.7165 (card ART): `?tryon=copper` -- A SET'S LOOK WITHOUT OWNING IT ═══
   The owner, 2026-12-11, after the Test panel's armour never came (its key
   refused): "Is there a better way to do this? Feels like wasting time".
   With `?tryon=copper` (or any metal through worldbreaker) in the address the bro
   is DRAWN in that metal's plate and greaves, nothing in the bag: the look
   only.  Here, in the one writer of the drawn layers, so the world, the
   menus' figure and other phones (the move's eqc/eql, a look) all agree; the
   stat pieces, their damage reduction and the bag are not touched, and the
   worker is asked nothing.  Gone from the address, the next sync (every
   load's reconcileGearStash) puts back what is really worn. */
const TRYON_MATS = Object.freeze(Object.keys(MATERIALS));
export const TRYON = (() => { try { const v = swValue('tryon'); return TRYON_MATS.includes(v) ? v : null; } catch (e) { return null; } })();

export function syncArmorLayers(R) {
  if (!R) return;
  if (TRYON) {
    const m = TRYON === 'steel' ? null : TRYON;   /* steel is the art with no metal (gearIdFor's default) */
    setEquip('chest', gearIdFor('chest', m));
    setEquip('legs', gearIdFor('legs', m));
    return;
  }
  /* v2.3.1758: ...and the piece's MATERIAL decides which art, so the copper
     tier the mining quest now pays out renders as copper without a second
     equip system.  A piece with no material is steel, which is every save
     written before this. */
  setEquip('chest', R.armor ? gearIdFor('chest', R.armor.mat) : 'none');
  setEquip('legs', R.legsArmor ? gearIdFor('legs', R.legsArmor.mat) : 'none');
}

/* ═══ v2.3.1758: COPPER REPLACES IRON AS TIER ONE ═══
   Owner: "I'd like for copper to be the first armor in the game (you mine
   copper ore) so this should replace the iron armor.  The second tier of
   armor will be iron."

   The two tier-one pieces shipped as "Iron Torso" / "Iron Greaves", so a
   player who already earned them holds a record with the old name and no
   material.  Renaming only the quest table would leave those players wearing
   iron-named steel forever while new players got copper — the same piece under
   two identities.

   So the saved record is REWRITTEN once, by exact name.  Rewriting (rather
   than mapping the old name to copper at read time) is what keeps the coming
   IRON tier honest: once this migration has run, "Iron Torso" is a free name
   again for the real tier two, and nothing downstream has to know which era a
   piece came from.  Returns true when something changed (caller persists). */
const _TIER1_RENAME = {
  'Iron Torso': { name: 'Copper Torso', mat: 'copper' },
  'Iron Greaves': { name: 'Copper Greaves', mat: 'copper' },
};
export function migrateTier1Armor(R) {
  if (!R) return false;
  let changed = false;
  const fix = (piece) => {
    if (!piece || piece.mat) return piece;
    const to = _TIER1_RENAME[piece.name];
    if (!to) return piece;
    piece.name = to.name;
    piece.mat = to.mat;
    changed = true;
    return piece;
  };
  fix(R.armor); fix(R.legsArmor);
  for (const key of ['armorStash', 'legsStash']) {
    if (Array.isArray(R[key])) R[key].forEach(fix);
  }
  return changed;
}

/* v2.3.1665 issued the steel set on the tut_2 turn-in and kept it
   indestructible (worn XOR in the bag).  v2.3.1703 retires it: the layer
   is derived from the stat piece above, so a second, parallel copy of
   "am I wearing armour" can only disagree with it.  This now purges the
   cosmetic duplicates from an existing save and re-derives the layers.
   Returns true when R.gearStash was changed (caller persists). */
const DEFAULT_GEAR_SET = [
  { slot: 'chest', gearId: 'steelplate', name: 'Steel Plate' },
  { slot: 'legs', gearId: 'steelgreaves', name: 'Steel Greaves' },
];
export function reconcileGearStash(R) {
  if (!R) return false;
  if (!R.gearStash) R.gearStash = [];
  let changed = false;
  for (const piece of DEFAULT_GEAR_SET) {
    for (;;) {
      const idx = R.gearStash.findIndex((g) => g && g.slot === piece.slot && g.gearId === piece.gearId);
      if (idx < 0) break;
      R.gearStash.splice(idx, 1);
      changed = true;
    }
  }
  syncArmorLayers(R);
  return changed;
}

/* v2.3.1815 dev probe, house style (__btWorldProps): what the figure on the
   equip screen is reading.  The panel draws from the trait catalogs AND the
   gear slots, and the two both have a "shirt" — telling them apart from
   outside is otherwise guesswork. */
if (typeof window !== 'undefined') {
  /* v2.3.1815: and a SETTER, so a scenario can put armour on and watch the
     figure change.  Equipping through the real store is the point — poking
     the canvas would prove the canvas draws, not that it follows your gear. */
  window.__btGearSet = (slot, id) => setEquip(slot, id);
  window.__btWardrobe = () => ({
    gearShirt: getEquip('shirt'), gearChest: getEquip('chest'),
    gearLegs: getEquip('legs'), gearShoulders: getEquip('shoulders'),
  });
}

import { shieldIconFor } from '@/rendering/metalShield.js';
import { calcDisplayDmgRange, calcDisplayDps, getArmorPieceDr, getArmorDrPct } from '../../../data/gameSystems.js';
import { BLACKSMITH_TIERS, WOODWORKING_TIERS, WEAPON_TYPES, SWING_RANGE, bowRangeMult, meleeRangeMult, staffRangeMult } from '../../../data/gameSystems.js'; /* v2.3.1845: item naming; v2.3.1846: the stat rows; v2.3.2592: every lane's reach */
import { gemElementName } from '../../../data/gems.js';
import { TILE } from '../../../data/constants.js'; /* v2.3.1846: range, in tiles */
import { displayWeapon } from './statPreview.js'; /* v2.3.1766: one weapon-for-display rule */
import { gearIdIcon, armorIconFor } from '@/rendering/gearVariants.js'; /* v2.3.1758: one armour art table */
import { weaponMaterial, metalIconPath } from '@/rendering/traits/materialTints.js'; /* v2.3.1760 */
import { getShieldStats, getAmuletBonus } from '../../../data/items.js';
import { isBlockByHitOn, shieldOrdinaryCost, shieldSavingPct } from '../../../data/blockByHit.js';   /* v2.3.6987 */
import { say } from '../../../game/say.js';   /* v2.3.6987: the shield's new words, in the one table */
import { SAY as SAY_C } from '../../../data/say/compare.js';
import { getEquip } from '../../../rendering/gearCatalog.js';
import { getCape, CAPE_CATALOG } from '@/rendering/traits/capeCatalog.js'; /* v2.3.2105 */
import { assetUrl } from '@/game/assetUrl.js';   /* v2.3.6743: an icon built from parts gets its file's version (card KEEP PR 3b) */

/* v2.3.1285: the six equipped positions in the nav-system spec's FIXED
   order — Weapon, Shield, Chest, Legs, Cape, Amulet.  Resolution
   extracted from the retired Loadout column (BottomDashboard
   v2.3.1069..1281 lineage) so BagCompact and the expanded InventoryPanel
   share one source.

   Each entry: { slot, label, item, iconSrc, ghost, quality, pickerSlot }
   - iconSrc: the real item art when equipped, else null.
   - ghost:   true when the slot renders its empty-state pictogram.
   - pickerSlot: itemDetailBus loadout-picker slot id (null = no picker
     yet — cape has no data field, amulet uses its own popup kind). */

/* Ghost pictograms (spec: 25-30% opacity, low-contrast).  No dedicated
   silhouette assets exist yet — weapon/shield/chest/legs reuse the real
   item art grayscaled; cape and amulet get inline SVGs until the owner
   generates art (flagged in the PR notes). */
/* v2.3.1312 (round-8): the owner's painted slot-silhouette set replaces
   the mixed bag of borrowed item art + inline SVG line drawings — all
   six slots share one optical scale now, and the cape/amulet ghosts
   finally have real contrast. */
export const GHOST_SRC = {
  weapon: '/icons/bag/slot-weapon.webp?v=2.3.1312',
  shield: '/icons/bag/slot-shield.webp?v=2.3.1312',
  chest:  '/icons/bag/slot-chest.webp?v=2.3.1312',
  legs:   '/icons/bag/slot-legs.webp?v=2.3.1312',
  cape:   '/icons/bag/slot-cape.webp?v=2.3.1312',
  amulet: '/icons/bag/slot-amulet.webp?v=2.3.1312',
};

/* v2.3.1325 (owner icon sheets): equipped slots use the painted item
   set — one consistent style with the stash and inventory tiles.
   Weapon art keys off wpn.type (greatsword vs sword are distinct drop
   types that shared one icon since v2.3.173). */
/* v2.3.6743: the hand key ITEMS_V ('?v=2.3.4222') is gone (card KEEP PR 3b):
   a written-out icon is stamped with its file's version by the build, one
   built from parts asks assetUrl (InventoryPanel.jsx says more). */
/* v2.3.1845: THE ICON IS THE WEAPON'S, NOT THE SLOT'S.
   Owner: "when you only have sword (no bow or staff) it still shows bow icon
   when you double tap to switch weapons on the character's weapon slot."

   This used to read `slot === 'ranged'` as a second way to reach the bow art,
   and that is a different question from "what is in your hand".  activeSlot
   can be 'ranged' with an EMPTY ranged slot — the weapon cycle would rotate
   into it whether or not you owned a bow (fixed the same version in
   BroTown's _desktopCycleWeapon) and the server persists the slot across
   sessions.  displayWeapon then falls back to the sword you do own, so the
   cell drew a bow over a sword's stats: art and numbers describing different
   weapons.

   The weapon's own `type` is the whole answer, and it is always set — every
   mint path writes it (server quests.js `_grantQuestItem`, the forge, drops).
   No fallback is needed, and one that guesses from the slot is exactly the
   bug. */
/* v2.3.3005: exported for the weapon button under the movement stick
   (WeaponSwapButton.jsx), so the button and the Weapon cell draw the same
   picture for the same weapon, metal and cache version included. */
export const wpnIconSrc = (R, wpn) => {
  if (!wpn) return null;
  /* v2.3.1760: a melee weapon's icon takes its METAL (metalIconPath); a bow or
     a staff never does — owner: "only for metals though not staff or bow". */
  const metal = weaponMaterial(wpn.type, wpn.gearBase);
  /* v2.3.3571: a bow here (the Equipment slot, the weapon button and the
     player card) wears the owner's card 11 bow, T3.3, its own file now: the
     owner, "I only wanted it to replace the menu art for the bow" -- v2.3.3526
     had written it over the bag's bow.webp, which is the pine bow again. */
  return wpn.type === 'bow' ? '/icons/ui/equip-bow.webp?v=2.3.3571'
    : wpn.type === 'staff' ? '/icons/items/staff.webp'
    : wpn.type === 'greatsword' ? assetUrl(metalIconPath('/icons/items/great-sword.webp', metal))
      : assetUrl(metalIconPath('/icons/items/sword.webp', metal));
};

/* ═══ v2.3.1845: ONE NAME FOR A WEAPON ═══
 * Owner: "refer to it as copper greatsword, pine bow, and pine staff in the
 * character equip menu.  Right now it's not that way."
 *
 * It was not, because the card title was `wpn.type.toUpperCase()` — the
 * TYPE, which knows nothing about what the thing is made of.  So the starter
 * kit read GREATSWORD / BOW / STAFF and the copper and the pine, which are
 * the parts that change as you play, were nowhere on the screen.
 *
 * Composed from the tier and the type rather than taken from `wpn.name`,
 * for two reasons.  The stored name is what the SERVER minted ("Copper Great
 * Sword") and is not what the owner asked to read; and it is a free-text
 * label that a forge or a future rename can put anything into, while
 * gearBase is the field the stats already come from — so a composed name
 * cannot drift from the item's real tier.  `wpn.name` is still the fallback
 * when the tier is unknown, because a name we cannot verify beats no name.
 *
 * NOT used for shields.  The starter shield is `gearBase:'wood'` and named
 * "Pine Shield" on purpose (server data.js: the wood tier is what carries its
 * stats, so renaming the base would blank them).  Composing there would print
 * WOOD SHIELD over an item the rest of the game calls a Pine Shield — so the
 * shield card uses its own `name`, which is right for the same reason
 * composing is right for weapons: use the field that is true. */
const TYPE_WORD = {
  /* One word, per the owner's own spelling — WEAPON_TYPES.greatsword.label is
     'Great Sword' and stays that way for the surfaces that already use it. */
  greatsword: 'Greatsword', sword: 'Sword', bow: 'Bow', staff: 'Staff',
};

export function weaponTierLabel(w) {
  if (!w || !w.gearBase) return '';
  const base = String(w.gearBase);
  /* Woodworking gearBases carry a 'ww_' prefix that the tier table's own keys
     do not — the same strip `gemExtractCost` does.  Without it a Pine Bow
     resolves to no tier at all and falls through to printing the raw
     'ww_pine' at the player, which is what the old tierLabel in
     ItemDetailPopup did. */
  const ww = base.indexOf('ww_') === 0 ? base.slice(3) : null;
  const tier = ww ? WOODWORKING_TIERS[ww]
    : (BLACKSMITH_TIERS[base] || WOODWORKING_TIERS[base]);
  return tier && tier.label ? tier.label : '';
}

export function weaponDisplayName(w) {
  if (!w) return '';
  const word = TYPE_WORD[w.type]
    || (WEAPON_TYPES[w.type] && WEAPON_TYPES[w.type].label)
    || w.type || 'Weapon';
  const tier = weaponTierLabel(w);
  // v2.3.7431. Preserve the worker's shard mark even on the composed name.
  if (tier && w.shardLand && w.element1) {
    const element = gemElementName(w.element1) + (w.element2 || '');
    return `${tier} ${element} Shard ${word}`;
  }
  return tier ? `${tier} ${word}` : (w.name || word);
}

/* v2.3.1758: armour art comes from ONE table (gearVariants) so a tier's icon
   cannot drift from the metal it renders in.  The shirt keeps its own line —
   it is not a metal and has no material variants. */
const gearIconSrc = (id) =>
  id === 'tshirt' ? '/icons/items/cloth-shirt.webp'
    : gearIdIcon(id) ? gearIdIcon(id) : null;

export function getEquippedSlots(R) {
  /* v2.3.1766: displayWeapon here too, so the weapon CELL and the DPS cell
     agree.  Using the active-slot weapon for the icon and a fallback weapon
     for the number would put a DPS figure next to an empty weapon slot, which
     is a worse answer than either one alone. */
  const wpn = R ? displayWeapon(R) : null;
  const gearChestId = getEquip('chest');
  const gearShirtId = getEquip('shirt');
  const gearLegsId = getEquip('legs');
  const chestEquipped = gearChestId !== 'none' || gearShirtId !== 'none' || !!R.armor;
  /* v2.3.1710: ...and if NEITHER cosmetic layer is on, fall back to the
     STAT-BEARING piece's art (R.armor — the Iron Torso the life_2 quest pays
     out).  Found while fixing the owner's "iron torso icon is an emoji vest"
     report: chestEquipped has always counted R.armor, so a player wearing
     only the quest torso got a NON-ghosted cell with iconSrc null — an
     empty box, neither art nor silhouette.  Exactly the hole v2.3.1701
     closed one entry down for legs; the chest half was missed then.
     Ordering is deliberately unchanged — the two cosmetic layers still win,
     because this cell shows what you are WEARING and v2.3.1703 already
     derives the steelplate render layer from a worn torso, so the normal
     equip path resolves to chest-plate.webp through gearIconSrc above.
     This branch is the bare-cosmetics case that path does not cover. */
  const chestIcon = gearChestId !== 'none' ? gearIconSrc(gearChestId)
    : gearShirtId !== 'none' ? gearIconSrc(gearShirtId)
    : R && R.armor ? armorIconFor('chest', R.armor.mat) : null; /* v2.3.1758 */
  return [
    { slot: 'weapon', label: 'Weapon', item: wpn, iconSrc: wpnIconSrc(R, wpn),
      ghost: !wpn, quality: wpn && wpn.quality, pickerSlot: 'weapon' },
    { slot: 'shield', label: 'Shield', item: R.shield,
      iconSrc: shieldIconFor(R.shield),
      ghost: !R.shield, pickerSlot: 'shield' },
    { slot: 'chest', label: 'Chest', item: chestEquipped ? { gearChestId, gearShirtId } : null,
      iconSrc: chestIcon, ghost: !chestEquipped, pickerSlot: 'chest' },
    /* v2.3.1701: the LEGS cell counts the stat-bearing piece too, exactly as
       the chest cell counts R.armor above.  R.legsArmor is what the server's
       damage reduction reads, so a worn greave that leaves this cell empty
       is the UI disagreeing with the fight. */
    { slot: 'legs', label: 'Legs',
      item: (gearLegsId !== 'none' || R.legsArmor) ? { gearLegsId, legsArmor: R.legsArmor } : null,
      iconSrc: gearLegsId !== 'none' ? gearIconSrc(gearLegsId)
        : R.legsArmor ? armorIconFor('legs', R.legsArmor.mat) : null, /* v2.3.1758 */
      ghost: gearLegsId === 'none' && !R.legsArmor, pickerSlot: 'legs' },
    /* ═══ v2.3.2105: THE CAPE SHOWS IN THE CAPE SLOT ═══
       Owner: "make the cape go into the cape slot after being equipped on
       character menu too."

       The slot has existed since the sheet was built and was hardcoded
       `item: null, ghost: true` -- "Phase-2, no data field yet". There IS a
       data field now: the worker echoes `player_state.cape` from the contest
       LEDGER and wsClient feeds it to capeCatalog (v2.3.2023), so a winner has
       been wearing their prize in the world while their character sheet showed
       an empty hanger. That is the whole gap.

       READ FROM capeCatalog, not from R. The cape is deliberately NOT on the
       rpg blob: ownership is a server fact about the persistent `bp_`
       identity, and capeCatalog's own header is emphatic that this module must
       not become a picker -- "a picker is how a contest prize ends up on
       everybody". Reading the active id here displays what the server granted
       and offers no way to choose it, which keeps that property.

       v2.3.2106: the owner's own cape art ("Use this for the inventory art for
       cape"), imported by tools/import_item_icon.py. The first cut borrowed
       the renderer's south-facing WORLD frame -- correct, and wrong for a
       slot: that sprite is drawn to hang off a 200px character at world
       scale, so in a 44px tile it is a small red smudge. An inventory icon is
       its own drawing of the garment, which is what arrived. */
    (function () {
      const capeId = getCape();
      const worn = capeId && capeId !== 'none';
      const entry = worn ? CAPE_CATALOG.find((c) => c.id === capeId) : null;
      return {
        slot: 'cape',
        label: 'Cape',
        item: worn ? { capeId, name: (entry && entry.name) || 'Cape' } : null,
        iconSrc: worn ? assetUrl(`/icons/items/cape-${capeId}.webp`) : null,
        ghost: !worn,
        pickerSlot: null,
        /* v2.3.2143: the slot card grows its own REMOVE button when a cape is
           on.  It has to: the bag item used to be the only unequip control,
           and the same version hides that item while the cape is worn (see
           bagModel.js).  Deliberately NOT `pickerSlot` -- that opens the
           loadout picker, and a cape must never be pickable (capeCatalog's
           header: "a picker is how a contest prize ends up on everybody").
           This is one button that sends `cape_equip { worn: false }`; the
           server keeps the ledger and only flips ps.capeOff. */
        unequipCape: worn ? capeId : null,
      };
    }()),
    /* v2.3.1325: an equipped amulet finally shows real art instead of
       staying on the ghost pictogram. */
    { slot: 'amulet', label: 'Amulet', item: R.amulet || null,
      iconSrc: R.amulet ? '/icons/items/amulet.webp' : null,
      ghost: !R.amulet, pickerSlot: null },
  ];
}

/* ═══ v2.3.2926: THE SAME SIX CELLS, FOR SOMEBODY ELSE ═══
   The Inspect card (PlayerProfilePanel) shows another player's equipment as
   the owner's mockup draws it -- a strip of sprites, no words -- and the
   answer has to come from what their 2s relay actually carries, because none
   of the stores getEquippedSlots reads (getEquip, getCape, R) are theirs.
   What the relay carries, and how each cell reads it:
     weapon  wpnType + wpnMat (the relay always sends a type -- 'greatsword'
             when the hand is empty -- and names an empty hand 'Fists' in
             rpgData.weapon, so that is the empty test, and no rpgData yet
             means an empty cell, not a guess)
     shield  rpgData.shield, a name or null
     chest   equip.chest / equip.shirt, the gear ids the renderer dresses them
             in; else a stat torso (rpgData.armor, 'Rags' when none)
     legs    equip.legs
     cape    cape, the id the WORKER stamps (eventcapes.js _capeStamp -- a
             client cannot grant itself one); an old worker's boolean is not
             an id and reads as no cape
     amulet  rpgData.amulet, a name or null
   Same order, same art rules (wpnIconSrc / gearIconSrc / armorIconFor) and
   same ghost silhouettes as the player's own sheet, so one item can never
   look different on the two.  `name` is the item's own name where the relay
   has one, for the tooltip the owner has asked for later. */
export function peerEquippedSlots(o) {
  const c = o || {};
  const rd = (c.rpgData && typeof c.rpgData === 'object') ? c.rpgData : null;
  const eq = (c.equip && typeof c.equip === 'object') ? c.equip : {};
  const worn = (id) => (typeof id === 'string' && id && id !== 'none') ? id : null;
  /* needs the blob: wpnType alone cannot tell a greatsword from an empty hand,
     so until rpgData lands the cell stays an empty slot rather than guessing */
  const wpn = (rd && typeof c.wpnType === 'string' && c.wpnType && rd.weapon !== 'Fists')
    ? { type: c.wpnType, gearBase: c.wpnMat } : null;
  const chestId = worn(eq.chest);
  const shirtId = worn(eq.shirt);
  const legsId = worn(eq.legs);
  const legsIcon = legsId ? gearIconSrc(legsId) : null;
  const statTorso = !!(rd && rd.armor && rd.armor !== 'Rags');
  const capeId = worn(c.cape);
  const shield = rd && typeof rd.shield === 'string' && rd.shield ? rd.shield : null;
  const amulet = rd && typeof rd.amulet === 'string' && rd.amulet ? rd.amulet : null;
  const chestIcon = chestId ? gearIconSrc(chestId)
    : shirtId ? gearIconSrc(shirtId)
    : statTorso ? armorIconFor('chest') : null;
  return [
    { slot: 'weapon', label: 'Weapon', iconSrc: wpnIconSrc(null, wpn), ghost: !wpn,
      name: wpn && rd && typeof rd.weapon === 'string' ? rd.weapon : null },
    { slot: 'shield', label: 'Shield', iconSrc: shield ? shieldIconFor(rd) : null,
      ghost: !shield, name: shield },
    { slot: 'chest', label: 'Chest', iconSrc: chestIcon, ghost: !chestIcon,
      name: statTorso ? rd.armor : null },
    { slot: 'legs', label: 'Legs', iconSrc: legsIcon, ghost: !legsIcon, name: null },
    { slot: 'cape', label: 'Cape', iconSrc: capeId ? assetUrl(`/icons/items/cape-${capeId}.webp`) : null,
      ghost: !capeId, name: null },
    { slot: 'amulet', label: 'Amulet', iconSrc: amulet ? '/icons/items/amulet.webp' : null,
      ghost: !amulet, name: amulet },
  ];
}

/* v2.3.1328 (owner mockup: Equipped redesign): per-item stat
   CONTRIBUTIONS + loadout totals for the Equipped tab's cards and the
   EQUIPPED TOTAL panel.  Every value is real item data — the mockup's
   DEF numbers were illustrative; damage-reduction DEF retired in
   v2.3.1153-era balance (armor buys HP, shields buy Block%), so the
   honest core rows are DMG / DPS / BLOCK / HP / GEM.  Display mirrors
   only — the server-echoed player_state is the truth (CLAUDE.md).

   v2.3.1697: the mockup's DEF number is no longer illustrative — armor
   reduces damage for real (server `_armorDrMult`, v2.3.1679) — and the
   HP it used to buy is GONE (owner directive; the maxHp fold left both
   sides this version).  So the chest/legs cards and the sixth total show
   DAMAGE REDUCTION, and continuing to print "+40 HP" would have been the
   only genuinely false number on this screen.

   Cards carry at most primary + secondary (brief: two stats max; the
   item modal keeps full details).  Cosmetic-only pieces (steel legs,
   shirt-only chest) contribute nothing and honestly show NO stat
   lines — never zero-value filler. */

const GEM_SHORT = {
  /* amulet gems */
  elemDmg: 'ELEM', maxMana: 'MANA', hpRegen: 'REGEN', maxHp: 'HP',
  atkSpd: 'ATK', elemResist: 'RESIST', moveSpd: 'SPD', critDmg: 'CRIT',
  staminaRegen: 'STAM',
  /* shield gems */
  blockReduc: 'BLOCK', thornsDmg: 'THORNS', hpOnBlock: 'HP/BLK',
  poisonResist: 'RESIST', counterDmg: 'CNTR', flatDmgReduc: 'REDUC',
  dodgeDist: 'DODGE',
};

const fmt1 = (n) => {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};

export function getEquipContribs(R) {
  /* v2.3.1766 (owner: "if there's an overall DPS when nothing is active
     (tapped) on the character equip menu it should show DPS — they'll have a
     primary active weapon equipped if nothing else").
     getActiveWeapon returns null when the ACTIVE SLOT is empty, which is the
     right answer for combat and the wrong one for a readout: a player holding
     a bow with an empty melee slot saw the DMG and DPS cells fall back to
     their '—' placeholder, which reads as "you have no damage".  displayWeapon
     keeps the active slot's weapon when there is one and otherwise speaks for
     whatever IS worn.  The fallback lives in the display layer on purpose —
     getActiveWeapon also drives swing sfx and combat, and widening it there
     would change what the game DOES, not just what it says. */
  const wpn = R ? displayWeapon(R) : null;
  const range = wpn ? calcDisplayDmgRange(R, wpn) : null;
  const dps = range ? calcDisplayDps(R, wpn) : 0;
  const ss = R && R.shield ? getShieldStats(R.shield) : null;
  const byHit = isBlockByHitOn();   /* v2.3.6987: caps.blockByHit */
  const blockCost = ss && byHit ? shieldOrdinaryCost(R.shield) : null;
  const blockSave = ss && byHit ? shieldSavingPct(R.shield) : 0;
  /* v2.3.1697: each worn piece's OWN reduction for its card, and the
     multiplicatively-stacked total for the totals grid — the same split
     the server makes inside _armorDrMult. */
  const chestDr = R ? getArmorPieceDr(R.armor, 'chest') : 0;
  const legsDr = R ? getArmorPieceDr(R.legsArmor, 'legs') : 0;
  const armorDr = getArmorDrPct(R);
  const am = R && R.amulet ? getAmuletBonus(R.amulet) : null;

  const dmgText = range ? range.text.replace('-', '–') : null;
  const gemOf = (b) => ({ k: GEM_SHORT[b.stat] || 'GEM', v: '+' + fmt1(b.value) + (b.unit || '') });

  /* ═══ v2.3.1846: THE ROWS ON AN ITEM CARD ═══
   * Owner mockup: name and CHANGE on the frame, the rarity under the name,
   * the item's picture beside a LABEL/VALUE list, and the item's bonuses on
   * a strip along the bottom.  ("You can ignore the irrelevant test data" —
   * so this fills the shape with the stats this game actually has, rather
   * than reproducing the mockup's placeholder numbers.)
   *
   * WHAT IS REAL, and what was left out.  Every row here is a number the
   * fight uses:
   *   DAMAGE / DPS  — calcDisplayDmgRange + calcDisplayDps, the same pair
   *                   the totals grid shows.
   *   SPEED         — swings per second, from that range's own `cdMs`
   *                   (600ms × the attack-speed allocation).  NOT
   *                   WEAPON_TYPES.speed: that field reads like the answer
   *                   (0.7 for a greatsword, 1.4 for a sword) and is DEAD —
   *                   nothing in combat or in the damage math consumes it,
   *                   so printing it would put a number on the card that
   *                   describes nothing that happens.
   *   RANGE         — WEAPON_TYPES.range, which combat DOES use
   *                   (monsterCombat's swing envelope), through the same
   *                   bow multiplier and 250px clamp the attack applies, and
   *                   divided into TILEs because "50" means nothing to a
   *                   player standing on a 32px grid.
   * A weapon's `speed` word from the mockup is therefore absent by choice,
   * not by omission. */
  const cdMs = range && range.cdMs ? range.cdMs : 0;
  const rangePx = wpn && WEAPON_TYPES[wpn.type]
    ? Math.min(250, Math.round((WEAPON_TYPES[wpn.type].range || SWING_RANGE)
      * (WEAPON_TYPES[wpn.type].type === 'ranged' ? bowRangeMult(R)
        : wpn.type === 'staff' ? staffRangeMult(R) : meleeRangeMult(R)))) /* v2.3.2592: the card's RANGE row reads the lane's stat */
    : 0;

  /* The bottom strip: what this ONE item adds beyond its base numbers.
     Empty for every starter item, and the card drops the strip entirely
     rather than drawing an empty band — a row of nothing reads as a stat
     with no value rather than as an item with no affixes. */
  const wpnBonuses = [];
  if (wpn) {
    if (wpn.reforgeBonus && wpn.reforgeBonus.label) {
      wpnBonuses.push(`+${fmt1(wpn.reforgeBonus.value)}${wpn.reforgeBonus.unit || ''} ${wpn.reforgeBonus.label}`);
    }
    if (wpn.hardenBonus && wpn.hardenBonus.label) {
      wpnBonuses.push(`+${fmt1(wpn.hardenBonus.value)}${wpn.hardenBonus.unit || ''} ${wpn.hardenBonus.label}`);
    }
    /* Elements are the weapon's identity, not a stat line — one word each. */
    for (const el of [wpn.element1, wpn.element2]) {
      if (el) wpnBonuses.push(String(el).charAt(0).toUpperCase() + String(el).slice(1));
    }
  }

  const cards = {
    weapon: range ? {
      /* v2.3.1845: COPPER GREATSWORD, not GREATSWORD — see weaponDisplayName. */
      title: weaponDisplayName(wpn).toUpperCase(),
      primary: { k: 'DMG', v: dmgText },
      secondary: { k: 'DPS', v: fmt1(dps) },
      rows: [
        { k: 'DAMAGE', v: dmgText },
        { k: 'DPS', v: fmt1(dps) },
        cdMs ? { k: 'SPEED', v: fmt1(1000 / cdMs) + '/s' } : null,
        rangePx ? { k: 'RANGE', v: fmt1(rangePx / TILE) } : null,
      ].filter(Boolean),
      bonuses: wpnBonuses,
    } : null,
    /* v2.3.6987 (card PTS, part 9): against a worker that prices a block by
       the hit (caps.blockByHit), the card says what an ordinary blocked hit
       of your level costs with this shield, and what it saves when it saves
       anything -- never the BLOCK % and DEFENCE nothing in a fight reads
       (data/blockByHit.js) */
    shield: ss && byHit ? {
      title: String((R.shield && R.shield.name) || 'Shield').toUpperCase(),
      primary: { k: say(SAY_C, 'compare.blockCostRowCaps'), v: blockCost + ' ⚡' },
      secondary: ss.gemBonus ? gemOf(ss.gemBonus) : { k: 'STAM', v: '+' + ss.staminaBonus },
      rows: [
        { k: say(SAY_C, 'compare.blockCostRowCaps'), v: say(SAY_C, 'compare.blockCostValue', { n: blockCost }) },
        blockSave > 0 ? { k: say(SAY_C, 'compare.blockSavesCaps'), v: blockSave + '%' } : null,
        { k: 'STAMINA', v: '+' + ss.staminaBonus },
      ].filter(Boolean),
      bonuses: ss.gemBonus ? [`+${fmt1(ss.gemBonus.value)}${ss.gemBonus.unit || ''} ${GEM_SHORT[ss.gemBonus.stat] || 'GEM'}`] : [],
    } : ss ? {
      /* v2.3.1845: the shield's own name (PINE SHIELD), not the bare slot
         word.  Its `gearBase` is 'wood' by design, so composing from the tier
         the way weapons do would print WOOD SHIELD — see weaponDisplayName. */
      title: String((R.shield && R.shield.name) || 'Shield').toUpperCase(),
      primary: { k: 'BLOCK', v: '+' + fmt1(ss.blockBonus) + '%' },
      secondary: ss.gemBonus ? gemOf(ss.gemBonus) : { k: 'STAM', v: '+' + ss.staminaBonus },
      rows: [
        { k: 'BLOCK', v: '+' + fmt1(ss.blockBonus) + '%' },
        { k: 'STAMINA', v: '+' + ss.staminaBonus },
        ss.flatDef ? { k: 'DEFENCE', v: '+' + fmt1(ss.flatDef) } : null,
      ].filter(Boolean),
      bonuses: ss.gemBonus ? [`+${fmt1(ss.gemBonus.value)}${ss.gemBonus.unit || ''} ${GEM_SHORT[ss.gemBonus.stat] || 'GEM'}`] : [],
    } : null,
    chest: chestDr ? { title: 'CHEST', primary: { k: 'DMG RED', v: fmt1(chestDr * 100) + '%' }, secondary: null,
      rows: [{ k: 'DMG RED', v: fmt1(chestDr * 100) + '%' }], bonuses: [] } : null,
    /* v2.3.1697: legs are no longer stat-less.  The old note ("steel
       greaves are cosmetic") described the gearCatalog cosmetic, but
       R.legsArmor is a real worn piece cutting 20%+ of every hit since
       v2.3.1679 — cosmetic greaves with no armour piece still show
       nothing, which is the honest reading. */
    legs: legsDr ? { title: 'LEGS', primary: { k: 'DMG RED', v: fmt1(legsDr * 100) + '%' }, secondary: null,
      rows: [{ k: 'DMG RED', v: fmt1(legsDr * 100) + '%' }], bonuses: [] } : null,
    cape: null,   /* Phase-2: no data field */
    amulet: am ? { title: 'AMULET', primary: gemOf(am), secondary: null,
      rows: [gemOf(am)], bonuses: [] } : null,
  };

  /* Fixed order + fixed labels; '—' for absent (brief: cells never
     move).  v2.3.1329 (widget grid, 2-col x 3-row): pairs DMG|DPS,
     BLOCK|HP, GEM|STAM.  The feedback's SPD cell has no equipment
     source in this game's data — STAM (the shield's real stamina
     bonus) takes the sixth cell instead.
     v2.3.1697: the HP cell became ARMOUR — same position, same worn
     pieces feeding it, but the number armour actually pays out now. */
  const D = '—';
  const totals = [
    { k: 'DMG',   v: dmgText || D },
    { k: 'DPS',   v: range ? fmt1(dps) : D },
    byHit ? { k: say(SAY_C, 'compare.blockCostRowCaps'), v: ss ? blockCost + ' ⚡' : D } : { k: 'BLOCK', v: ss ? '+' + fmt1(ss.blockBonus) + '%' : D },   /* v2.3.6987 */
    { k: 'ARMOUR', v: armorDr ? fmt1(armorDr * 100) + '%' : D },
    { k: 'GEM',   v: am ? '+' + fmt1(am.value) + (am.unit || '') : D },
    { k: 'STAM',  v: ss ? '+' + ss.staminaBonus : D },
  ];
  return { cards, totals };
}

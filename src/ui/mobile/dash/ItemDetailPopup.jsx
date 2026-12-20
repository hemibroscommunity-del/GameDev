import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BT_AUDIO, COOKING_RECIPES } from '@/data/index.js'; /* v2.3.2637: ui-equip tick; v2.3.3130: the recipe rows (caps.cookRows) */
import { SMELT_RECIPES, smeltRecipe } from '@/data/items.js';   /* v2.3.2822; v2.3.3981: smeltRecipe */
import { essenceInfo } from '@/data/salvage.js';   /* v2.3.3141: what an essence does */
import { HARDENED_WOOD_RECIPES, HARDENED_WOOD_BY_LOG, hardenedWoodRecipe, logWord } from '@/data/hardenedWood.js';   /* v2.3.3139; v2.3.3981: the cap's rows */
import { dishFor } from '@/data/dishes.js';   /* v2.3.3130: the Cookhouse's meals and brews */
import { farmCropHeal } from '@/data/farmCrops.js';   /* v2.3.3537: every crop is food */
import { parseGemKey, gemElementName } from '@/data/gems.js';   /* v2.3.3516: gems are bag items */
import { isBlockByHitOn, shieldSavingPct } from '@/data/blockByHit.js';   /* v2.3.6987: a block priced by the hit (card PTS, part 9) */
import { ShardWeaponPicker } from './ShardWeaponPicker.jsx';
import { canUseWeaponShard } from '@/game/weaponGem.js';
import { SHARD_GEM_ELEMENT, RAW_PER_GEM, shardByKey, shardCrackChance, shardWeaponElement } from '@/data/shards.js';   /* v2.3.3516: a shard may hold its land's raw gem */
import { isWeaponGem, weaponGemEffect, weaponGemEdge } from '@/data/weaponGems.js';   /* v2.3.3516: what a gem does on a weapon; v2.3.3518: + what it beats */
/* v2.3.4151: fightFood's one-bite rule, the firemaking, eat and chest buses
   went with Light / Eat / Drink / Claim to itemActions.js */
import { offlineRefused /* v2.3.3473: Drop never into a dead socket */ } from '@/game/combatHelpers.js'; /* v2.3.3133: ...and say how long */
import { cue } from '@/game/eventSounds.js'; /* v2.3.3343: a listing heard */
import { dropSupported, dropBlockedWhy, sendItemDrop } from '@/game/itemDrop.js'; /* v2.3.3473: Drop */
import { ITEM_NAMES, isTicketKey, isCapeItemKey, isPotionKey, isChestKey } from './InventoryPanel.jsx';   /* v2.3.2820: + isChestKey */   /* v2.3.2054; isTicketKey v2.3.2103; isCapeItemKey v2.3.2107 */
import { gearIdIcon, armorIconFor } from '@/rendering/gearVariants.js'; /* v2.3.1758: one armour art table */
import { weaponMaterial, metalIconPath } from '@/rendering/traits/materialTints.js'; /* v2.3.1760 */
import { COL, getState } from './common.js';
import { itemDetailBus } from './itemDetailBus.js';
import { swallowTapClick } from '../../swallowTapClick.js';   /* v2.3.3560 */
import { weaponTierLabel } from '../sheet/equipModel.js'; /* v2.3.1845: one tier lookup */
import {
  lock as lockItem,
  unlock as unlockItem,
  isLocked as itemIsLocked,
  subscribe as subscribeLocks,
} from './inventoryLocks.js';
import { thumbFor, iconFor, classify } from './InventoryPanel.jsx';
import { lifeKindFor } from './bagLife.js'; /* v2.3.2815: the portrait's small motion */
import { storeEnabled, storeGearEnabled, storeGearRefEnabled, storeList } from '@/ui/storeApi.js'; /* v2.3.2476: the auction house; v2.3.2531: gear; v2.3.2551: naming a piece by its id */
import { CATEGORIES } from './bagFilterBus.js';   /* v2.3.3130: the caption is the chip's own word */
import { GEAR_CATALOG, getEquip, setEquip, syncArmorLayers } from '../../../rendering/gearCatalog.js';
import { GEAR_SELL, removeGearLocal } from './gearSellLocal.js'; /* v2.3.2531: which stash a gear card sells out of; v2.3.2532: and taking it out of ours */
import { gearSellCheck, gearSellReasonText, gearSellGid } from './gearSellReason.js'; /* v2.3.2551: and WHY it cannot be sold */
import { unequipArmorDirect, unequipLegsDirect, syncArmorChange, equipArmorFromStash, equipLegsFromStash } from './equipActions.js'; /* v2.3.1330: shared unequip cores; v2.3.1703 adds the legs twin */
import { resolveStashIdx } from './equipActions.js';   /* v2.3.4151: moved there, with the three equips */
import { weaponBlocked, weaponBagFull } from './equipActions.js';   /* v2.3.4386: the worker's two weapon refusals, asked first */
import { itemActionList, runItemAction } from './itemActions.js';   /* v2.3.4151: the one action list, shared with the Gear tab */
import { cardAnswer, STORE_UNSURE_WORDS, sellLockKey, claimSell, releaseSell } from '@/game/storeAnswer.js';   /* v2.3.4412: "not sure" keeps the card locked; a late answer stays on its card; v2.3.4442: the lock stays with the item */
import { deskWords } from '@/game/deskWords.js';
import { revealCardFor } from '@/game/revealBag.js'; /* v2.3.4012: a mystery piece's card */
import { UnrevealedMark } from '@/ui/reveal/UnrevealedMark.jsx'; /* v2.3.4012: its "?" */
import { setShirtWorn } from '../../../rendering/traits/shirtCatalog.js';
import { syncShieldWorn } from '@/game/shieldWear.js'; /* v2.3.3091: the worker learns which shield is on the arm */
import { playVw } from '../playViewport.js';
import { fixedBox } from '@/ui/fixedBox.js'; /* v2.3.3470: the card layer's box -- a computer's is the game's column (TRAPS §232) */
import { WindowShell, shellWanted, useShellMode, useShellTyping } from '@/ui/kit/WindowShell.jsx';   /* v2.3.7340: the window shell (card SHL PR 1) */
import { SHELL, shellMode, shellSize, shellPlace } from '@/game/shellLayout.js';   /* v2.3.7340: its rules: which way it lies, its size, its place */
import { canInspectFish } from '@/game/fishWeigh.js'; /* v2.3.4036: Inspect weighs a fish (server fishlog.js); v2.3.4151: itemActions.js asks it */
import {
  WEAPON_TYPES,
  calcDisplayDmgRange,
  calcDisplayDps,
  calcDisplayHeal,
  toDisplayDamage, /* v2.3.2520: the display damage scale */
  getArmorPieceDr, /* v2.3.1697: replaced calcDisplayArmorHp — armor buys mitigation, not HP */
  getEquipReqLabel, /* v2.3.2664: the armour ladder's Defense requirement, on the card */
  calcBlockReduction,
  /* v2.3.1845: the two tier tables left with tierLabel — weaponTierLabel
     (equipModel) owns that lookup now. */
  recalcDerived,
} from '../../../data/gameSystems.js';
/* v2.3.6321: the device profile's fineInput is asked by say.js now (the block hint's { phone, desk } row) */
import { act } from '@/game/actions.js';   /* v2.3.5191: the page's requests leave through the action door (card K PR 7) */
import { SAY } from '@/data/say/itemDetail.js';   /* v2.3.6321: its words, in the one table (docs/specs/player-words.md, W1) */
import { say } from '@/game/say.js';
import { assetUrl } from '../../../game/assetUrl.js';   /* v2.3.6743: an icon built from parts gets its file's version (card KEEP PR 3b) */

/* v2.3.3516: the card's line for a gem, a shard with a gem in it, or the Rare
   Gem -- null for anything else */
function gemCardInfo(key, SR) {
  const caps = (SR && SR._serverCaps) || {};
  const crack = !!caps.shardcrack;
  const g = parseGemKey(key);
  if (g && g.raw) {
    return crack ? say(SAY, 'itemDetail.rawMakes', { n: RAW_PER_GEM, element: gemElementName(g.element) })
      : say(SAY, 'itemDetail.rawCut', { element: gemElementName(g.element) });
  }
  if (g) {
    /* v2.3.3518: what the worker does: water's softer blows, storm's spark,
       and the matchup (weaponGems.js) */
    const has = !!(SR && SR._serverCaps);
    const weight = { elemup: has && !!SR._serverCaps.elemup, soakhit: has && !!SR._serverCaps.soakhit, shockspark: has && !!SR._serverCaps.shockspark };
    const does = isWeaponGem(g.element) ? weaponGemEffect(g.element, !!caps.monsterhold, weight) : '';
    const edge = isWeaponGem(g.element) ? weaponGemEdge(g.element, weight) : '';
    return say(SAY, 'itemDetail.gemSet') + (does ? say(SAY, 'itemDetail.gemOnWeapon', { does: does.charAt(0).toLowerCase() + does.slice(1) }) : '')
      + (edge ? ' · ' + edge : '');
  }
  if (canUseWeaponShard(SR) && key?.startsWith('shard_') && shardWeaponElement(key.slice(6))) {
    return say(SAY, 'itemDetail.directShard', { element: gemElementName(shardWeaponElement(key.slice(6))) });
  }
  if (crack && typeof key === 'string' && key.indexOf('shard_') === 0 && Object.prototype.hasOwnProperty.call(SHARD_GEM_ELEMENT, key.slice(6))) {
    const ls = SR && SR.rpg && SR.rpg.lifeSkills && SR.rpg.lifeSkills.gemCutting;
    const lvl = ls && typeof ls === 'object' ? ls.level : 1;
    return say(SAY, 'itemDetail.shardCrack', { chance: shardCrackChance(lvl), element: gemElementName(SHARD_GEM_ELEMENT[key.slice(6)]) });
  }
  if (crack && key === 'rare_gem') return say(SAY, 'itemDetail.rareGem');
  return null;
}

/* v2.3.2822: ore key -> the bar it smelts into, derived from the one table. */
const SMELT_ORE_TO_BAR = Object.create(null);
for (const _b of Object.keys(SMELT_RECIPES)) SMELT_ORE_TO_BAR[SMELT_RECIPES[_b].ore] = _b;

/* ═══ v2.3.2664: THE CARD SAYS WHAT THE GATE WILL ASK ═══
   Owner: "Yeah I'll go with your defense requirements for next tiers" — 5
   Defense for tier 3, 10 for tier 4, 15 for tier 5.  Nothing for copper and
   iron (getEquipReqLabel returns null), so today's cards are unchanged; a
   tier-3 piece reads "Needs 5 Defense", plus what you have when it is short,
   because equipArmorFromStash will refuse it with the same number. */
function armorReqText(ar, S) {
  const req = getEquipReqLabel(ar, 'armor', S && S.rpg);
  if (!req) return '';
  /* v2.3.3544: "Needs level 5" where armour asks your level (gear.js
     _gearOnLevel); Defense points against an older worker */
  if (req.stat === 'level') return say(SAY, 'itemDetail.needsLevel', { req: req.req }) + (req.met ? '' : say(SAY, 'itemDetail.youAre', { have: req.have }));
  return say(SAY, 'itemDetail.needsDefense', { req: req.req }) + (req.met ? '' : say(SAY, 'itemDetail.youHave', { have: req.have }));
}

/* v2.3.1313 (ChatGPT round-8 §8): comparison line for stash cards —
   the delta vs the currently equipped counterpart ("+2.4 DPS vs
   equipped"), so upgrade decisions don't require memorizing numbers
   and flipping between two cards.  Positive = green, negative = red;
   no counterpart equipped = no line (the base stat line already says
   everything).  Uses the SAME display formulas as the stat line, so
   the two can never disagree. */
function statDelta(d, unit, decimals) {
  if (!isFinite(d)) return null;
  const rounded = decimals ? Number(d.toFixed(decimals)) : Math.round(d);
  const sep = unit.startsWith('%') ? '' : ' '; /* "+5% Block", "+2.4 DPS" */
  if (rounded === 0) return { text: say(SAY, 'itemDetail.sameAs', { unit: unit.replace(/^% /, '').trim() }), tone: 0 };
  const mag = decimals ? Math.abs(rounded).toFixed(decimals) : Math.abs(rounded);
  return {
    text: say(SAY, 'itemDetail.vsEquipped', { sign: rounded > 0 ? '+' : '−', mag, sep, unit }),
    tone: rounded > 0 ? 1 : -1,
  };
}

/* Damage range + DPS for a weapon.
   v2.3.1206: was a "stat-free" local copy (wType.base × tierMult only) —
   it read NO allocations, so spending crit/damage-channel points moved
   the dashboard readout but not this popup (the reported bug), and it
   also ignored quality/hardness.  Now delegates to the shared
   calcDisplayDmgRange/calcDisplayDps (gameSystems.js), the dashboard's
   exact math, with the caller's live S.rpg threaded in.  A null rpg
   degrades gracefully (stat 0, channels 0, crit fold 1×). */
function weaponDmgRange(rpg, wpn) {
  const range = calcDisplayDmgRange(rpg, wpn);
  if (!range) return null;
  return { dmgText: range.text, dps: calcDisplayDps(rpg, wpn).toFixed(1) };
}

/* v2.3.1845: one tier lookup, shared with the equip screen (equipModel).
   The local one this replaces looked up a woodworking gearBase by its RAW
   key — but those carry a 'ww_' prefix the tier table's own keys do not, so
   a Pine Bow found no tier and this function's last line printed the raw
   'ww_pine' at the player, in the same picker the owner asked to read "pine
   bow".  It also only reached the woodworking table for `type === 'bow'`,
   leaving every staff looking in the metals. */
const tierLabel = (wpn) => weaponTierLabel(wpn);

/* Pick a thumb URL for a weapon based on type.
   v2.3.1325 (owner icon sheets): painted item set — greatsword and
   sword split after sharing one icon since v2.3.210. */
/* v2.3.6743: the hand key ITEMS_V ('?v=2.3.4222') is gone from every line
   but the bow's (card KEEP PR 3b): a written-out icon is stamped with its
   file's version by the build, one built from parts asks assetUrl
   (InventoryPanel.jsx says more).  The bow's line stays as it was because
   server/test/owner-icons.test.mjs 8g reads its text, and a server file is
   not this card's (keep-sfx.test.mjs LEFT lists it). */
const ITEMS_V = '?v=2.3.4222';
function weaponThumb(wpn) {
  if (!wpn || !wpn.type) return null;
  if (wpn.type === 'bow')        return `/icons/items/bow.webp${ITEMS_V}`;
  if (wpn.type === 'staff')      return '/icons/items/staff.webp';
  const metal = weaponMaterial(wpn.type, wpn.gearBase); /* v2.3.1760 */
  if (wpn.type === 'greatsword') return assetUrl(metalIconPath('/icons/items/great-sword.webp', metal));
  return assetUrl(metalIconPath('/icons/items/sword.webp', metal));
}

function shieldThumb(shield) {
  /* v2.3.1325: every shield tier shows the painted shield (was
     wood-only + glyph fallback). */
  return shield ? '/icons/items/shield.webp' : null;
}

/* v2.3.3481: the 2026-10-19 UI review -- a shield card said "Hold to block",
   which a phone never does: there the Block button is a TOGGLE, one tap
   raises the shield and the next lowers it, and it is shown only in a fight
   (ShieldButton.jsx, shieldToggle.js shieldButtonLive).  On a computer that
   button is hidden (game.css .bt-desktop-hide, pointer:fine) and Q is held
   (desktopControls.js: down raises, up lowers).  Asked by the same
   (pointer:fine) test that hides the button, so the card names the control
   that is really there. */
/* v2.3.3711: on a computer the guard is the RIGHT MOUSE BUTTON held now (the
   owner's layout: BroTown onMouseDown; Q is the special), so the card says so */
/* v2.3.6321: a { phone, desk } row of the words table now: say.js asks the
   same (pointer:fine) through deskWords.js's onComputer (the device profile's
   fineInput), so the card names the same control on each */
function shieldBlockHint() {
  return say(SAY, 'itemDetail.blockHint');
}

/* Which weapon slot does a `type` belong in. */
function slotFor(type) {
  if (type === 'bow')   return 'rangedWeapon';
  if (type === 'staff') return 'staffWeapon';
  return 'weapon'; /* sword, greatsword */
}

/* v2.3.2109: is the cape on the character right now?  Read from the RENDERER's
   active cape (capeCatalog), which wsClient feeds from the worker's echo -- so
   this is the server's answer, not a local guess that could disagree with what
   every other player sees.  Synchronous and defensive: the module is a lazy
   split chunk elsewhere, and a popup must not throw if it has not landed. */
function capeIsWorn() {
  try {
    const S = getState();
    return !!(S && S.rpg && S.rpg._capeWorn);
  } catch (e) { return false; }
}

/* v2.3.4151: exported as resolveItemCard -- the Gear tab's middle panel shows
   the same card (its name, its line, its actions) without opening this one. */
/* v2.3.4151: the Gear tab's card, with v2.3.4012's "?" card over it, as the
   item card itself draws it -- a mystery piece shows no grade on either */
export function resolveItemCard(target) { return revealCardFor(target, resolveTarget(target), getState()); }

function resolveTarget(target) {
  if (!target) return null;
  if (target.kind === 'inventory') {
    const key = target.key;
    const count = target.count || 0;
    const cat = classify(key);
    const isRawFish = /^fish_/.test(key);
    const isCookedFish = /^cooked_fish_/.test(key);
    const isBurnt = /^burnt_/.test(key);
    const isLog = /^wood_/.test(key);
    let info = null;
    /* v2.3.3260: the same heal in any fight (one formula; the first cut of this
       version printed a quarter-size bite for a fight with a player here) */
    const healLine = (heal) => say(SAY, 'itemDetail.healLine', { hp: toDisplayDamage(heal) });
    /* v2.3.1207: calcDisplayHeal (getFishHealAmount × HP-grid Recovery,
       ceil'd) — the server's _handleEatRequest math, so the promised
       number matches the heal the player_state echo delivers. */
    const SR = getState();
    const isTicket = isTicketKey(key);
    const isPotion = isPotionKey(key);            /* v2.3.2127 */
    /* v2.3.3130: a Cookhouse dish -- a meal is eaten, a brew drunk.  Both are
       the worker's (cooking.js), and an OLD worker eats or drinks neither, so
       both buttons need caps.meals (read directly: caps-audit). */
    const dish = dishFor(key);
    /* ...and a worker that KNOWS dishes eats and drinks them with its kill
       switch thrown: `meals: false` makes caps.meals false (a live flag may
       be a number too), while a worker from before dishes sends no
       caps.meals at all.  The switch stops cooking into the bag, never the
       food already in it (cooking.js _mealsOff) -- gating on true hid Eat and
       Drink from everyone who joined while it was thrown (found by the
       review). */
    /* ...and only a dish whose recipe the worker has (caps.cookRows): an older
       worker, after a rollback, ignores a newer dish's Eat (review). */
    const dishRow = dish ? COOKING_RECIPES.findIndex((r) => r.makes === key) : -1;
    const cookRows = SR && SR._serverCaps && typeof SR._serverCaps.cookRows === 'number' ? SR._serverCaps.cookRows : 3;
    const dishesKnown = !!(SR && SR._serverCaps && typeof SR._serverCaps.meals !== 'undefined') && dishRow >= 0 && dishRow < cookRows;
    const isCape = isCapeItemKey(key);
    const isChest = isChestKey(key);              /* v2.3.2820 */
    /* v2.3.3537: EVERY CROP IS FOOD -- eaten raw for half what a fish heals at
       its level (farmCrops.js CROP_HEAL), only against a worker that eats it
       (caps.cropeat, read directly: caps-audit) */
    const cropHeal = (SR && SR._serverCaps && SR._serverCaps.cropeat) ? farmCropHeal(key) : 0;
    if (isTicket) info = say(SAY, 'itemDetail.ticket');
    else if (isChest) info = say(SAY, 'itemDetail.prizeChest');
    /* v2.3.2109: it IS a control now (owner: "I wanted ability to equip and
       unequip the cape"). Ownership is still the ledger's answer -- the worker
       refuses a toggle from anyone who did not win one -- but whether it is on
       your back is yours. The line reports the live state so the button below
       is never the only thing saying which way round it is. */
    else if (isCapeItemKey(key)) {
      info = capeIsWorn() ? say(SAY, 'itemDetail.capeWorn') : say(SAY, 'itemDetail.capeInBag');
    }
    else if (isCookedFish) info = healLine(calcDisplayHeal(SR && SR.rpg, key));   /* v2.3.2520: display scale; v2.3.3260: and in a fight with a player */
    /* v2.3.3130: what eating or drinking it does, and the one-of-each rule.
       v2.3.3131: a dish eaten at once (the Garden Stew) is a heal, said the
       cooked fish's way. */
    else if (dish && dish.buff === 'heal') info = healLine(calcDisplayHeal(SR && SR.rpg, key));
    else if (dish) info = say(SAY, dish.slot === 'meal' ? 'itemDetail.replacesMeal' : 'itemDetail.replacesBrew', { desc: dish.desc });
    else if (cropHeal > 0) info = healLine(cropHeal);   /* v2.3.3537 */
    else if (isRawFish) info = say(SAY, 'itemDetail.rawFish');
    else if (isBurnt) info = say(SAY, 'itemDetail.burnt');
    /* v2.3.3139: a log the Woodworker hardens says so, as ore says where it
       smelts -- and hardened wood says what it is for */
    else if (isLog && SR && SR._serverCaps && SR._serverCaps.hardenedwood && HARDENED_WOOD_BY_LOG[key]) {
      /* v2.3.3981: one log a piece with caps.onetoone, five without */
      const hw = hardenedWoodRecipe(HARDENED_WOOD_BY_LOG[key], !!SR._serverCaps.onetoone);
      info = say(SAY, 'itemDetail.logHarden', { n: hw.logCost, name: hw.name });
    }
    else if (isLog) info = say(SAY, 'itemDetail.log');
    else if (Object.prototype.hasOwnProperty.call(HARDENED_WOOD_RECIPES, key)) {
      const hw = hardenedWoodRecipe(key, !!(SR && SR._serverCaps && SR._serverCaps.onetoone));   /* v2.3.3981 */
      info = (SR && SR._serverCaps && SR._serverCaps.hardenmats)
        ? say(SAY, 'itemDetail.hardens', { log: hw.logName.replace(/ (Log|Wood)$/, '').toLowerCase() })
        : say(SAY, 'itemDetail.madeFrom', { n: hw.logCost, log: logWord(hw, hw.logCost) });
    }
    /* v2.3.2822: say where the ore goes and where the bar came from -- the
       smelt lives in the Blacksmith, which nothing in the bag pointed at. */
    else if (SR && SR._serverCaps && SR._serverCaps.smelting && SMELT_ORE_TO_BAR[key]) {
      const r = smeltRecipe(SMELT_ORE_TO_BAR[key], !!SR._serverCaps.onetoone);   /* v2.3.3981: one ore a bar with the cap */
      info = say(SAY, 'itemDetail.smelt', { n: r.oreCost, name: r.name });
    }
    /* v2.3.3092: and where a bar goes -- the Blacksmith's Armor tab */
    else if (SMELT_RECIPES[key] && SR && SR._serverCaps && SR._serverCaps.armorforge) info = say(SAY, 'itemDetail.forge');
    else if (SMELT_RECIPES[key]) { const r = smeltRecipe(key, !!(SR && SR._serverCaps && SR._serverCaps.onetoone)); info = say(SAY, 'itemDetail.smeltedFrom', { n: r.oreCost, ore: r.oreName }); }   /* v2.3.3981 */
    /* v2.3.3141: an essence -- where it is used, and on what */
    else if (essenceInfo(key) && SR && SR._serverCaps && SR._serverCaps.salvage) info = essenceInfo(key);
    /* v2.3.3516: what a shard, a raw gem, a gem and the Rare Gem are for --
       the Gem Works, which nothing in the bag pointed at (data/gems.js,
       data/shards.js; the crack's words only against a worker that cracks) */
    else if (gemCardInfo(key, SR)) info = gemCardInfo(key, SR);
    else if (count > 0) info = say(SAY, 'itemDetail.quantity', { n: count });
    return {
      lockKey: key,
      thumb: thumbFor(key),
      glyph: iconFor(key),
      name: prettyName(key),
      info,
      /* v2.3.3130: the chip's own word ('Consumable' for the bottle chip's
         'potion', which now holds a meal or a cooked fish too -- the caption
         said POTION on a Herb Bread, found by the review). */
      desc: ((CATEGORIES.find((c) => c.id === cat) || {}).label) || (cat.charAt(0).toUpperCase() + cat.slice(1)),
      /* v2.3.2103: `open` needs the worker to be able to SETTLE it -- the
         redeem is server-only (a client-side open is the firemaking
         duplication bug wearing a hat, cooking.js:71). Gated on the same
         caps.eventCapes flag the older panel uses, read DIRECTLY rather than
         through an alias so the caps-audit can see the gate. */
      actions: {
        applyShard: count > 0 && key.startsWith('shard_') && !!shardWeaponElement(key.slice(6)) && canUseWeaponShard(SR),
        light: isLog && count > 0,
        eat: (isCookedFish && count > 0) || (!!dish && (dish.slot === 'meal' || dish.slot === 'now') && count > 0 && dishesKnown)
          || (cropHeal > 0 && count > 0),   /* v2.3.3537: a crop, raw */
        open: isTicket && count > 0
          && !!(SR && SR._serverCaps && SR._serverCaps.eventCapes),
        /* v2.3.2109: gated on the same cap as the redeem -- against an old
           worker the type would be relayed to the room as an unknown
           broadcast, so no button and nothing sent (deploy-order safety). */
        capeOn: isCape && !capeIsWorn()
          && !!(SR && SR._serverCaps && SR._serverCaps.eventCapes),
        capeOff: isCape && capeIsWorn()
          && !!(SR && SR._serverCaps && SR._serverCaps.eventCapes),
        /* v2.3.2127: Drink. Gated on `potionBag` because BOTH halves of this
           feature are the worker's -- it is the worker that puts the bottle in
           the bag on purchase and the worker that applies the effect on the
           drink. Against an old worker a staple still fires at the counter, so
           there is no bottle here to press this on; sending the type anyway
           would have it relayed to the room as an unknown broadcast (TRAPS
           #18). Read directly off _serverCaps rather than through an alias so
           the caps-audit suite can see the gate. */
        /* v2.3.2820: the daily chest.  Gated on caps.dailyChest, read directly
           (caps-audit): the worker rolls and credits, so against a worker that
           cannot, no button and nothing sent. */
        openChest: isChest && count > 0
          && !!(SR && SR._serverCaps && SR._serverCaps.dailyChest),
        drink: isPotion && count > 0
          && !!(SR && SR._serverCaps && SR._serverCaps.potionBag)
          && (!dish || dishesKnown),   /* v2.3.3130: a brew needs a worker that drinks it */
        /* v2.3.2476: Sell -- put this up in the auction house at your own
           price.  Gated on the store cap (storeApi.storeEnabled reads
           _serverCaps.store) because an older worker has no /api/store
           route at all: the button would post into a 404 and the item
           would look like it had vanished.  Same shape as `open` and
           `drink` above -- the worker takes the goods out of ITS copy of
           the bag and holds them, so nothing here is credited locally. */
        /* v2.3.4036: Inspect -- one catch of this fish weighed (game/fishWeigh.js,
           caps.fishweigh read there); raw or cooked */
        inspect: count > 0 && canInspectFish(SR, key),
        sell: count > 0 && storeEnabled(),
        /* v2.3.3473: Drop -- out of the bag and onto the ground at your feet,
           yours alone for a minute, then anyone's (server itemdrop.js).  Gated
           on caps.itemdrop (read in itemDrop.js dropSupported): against an
           older worker the ask would go nowhere and nothing would happen. */
        drop: count > 0 && dropSupported(SR),
      },
      /* ...greyed, with the reason, where no pile is ever kept: today's town
         and the farm (the worker's own rule, itemdrop.js NO_DROP_ZONES) */
      dropWhy: dropBlockedWhy(SR),
    };
  }
  if (target.kind === 'weapon') {
    const wpn = target.wpn;
    if (!wpn) return null;
    /* v2.3.1206: live S.rpg (same source the armor branch reads) so the
       range reflects the player's stats + channel allocations. */
    const SW = getState();
    const range = weaponDmgRange(SW && SW.rpg, wpn);
    const lockKey = target.slot === 'ranged' ? 'rangedWeapon'
                  : target.slot === 'staff'  ? 'staffWeapon'
                  : 'weapon';
    return {
      lockKey,
      thumb: weaponThumb(wpn),
      glyph: null,
      name: wpn.name || say(SAY, 'itemDetail.weapon'),
      info: range ? say(SAY, 'itemDetail.damage', { dmg: range.dmgText, dps: range.dps }) : null,
      desc: tierLabel(wpn) + ' · ' + (wpn.type || '').charAt(0).toUpperCase() + (wpn.type || '').slice(1),
      actions: { unequip: true },
    };
  }
  if (target.kind === 'shield') {
    const sh = target.shield;
    if (!sh) return null;
    return {
      lockKey: 'shield',
      thumb: shieldThumb(sh),
      glyph: '\u{1F6E1}',
      name: sh.name || say(SAY, 'itemDetail.shield'),
      info: shieldBlockHint(),   /* v2.3.3481: was 'Hold to block' (see shieldBlockHint) */
      desc: say(SAY, 'itemDetail.shieldDesc', { tier: sh.gearBase === 'wood' ? say(SAY, 'itemDetail.wooden') : tierLabel(sh) }),
      actions: { unequip: true },
    };
  }
  if (target.kind === 'stashWeapon') {
    const wpn = target.wpn;
    if (!wpn) return null;
    /* v2.3.1206: live S.rpg — stash previews price the STASHED weapon's
       own category channels (a stash bow reads AGI + bow channels even
       while a sword is equipped), so compares are apples-to-apples. */
    const SW = getState();
    const range = weaponDmgRange(SW && SW.rpg, wpn);
    /* v2.3.1313: DPS delta vs the weapon equipped in this stash
       weapon's OWN slot (a stash bow compares to the equipped bow even
       while a sword is active) — same slot the Equip button swaps. */
    const eqWpn = SW && SW.rpg && SW.rpg[slotFor(wpn.type)];
    const delta = eqWpn
      ? statDelta(calcDisplayDps(SW.rpg, wpn) - calcDisplayDps(SW.rpg, eqWpn), say(SAY, 'itemDetail.unitDps'), 1)
      : null;
    return {
      lockKey: 'stashWeapon_' + (target.index || 0),
      thumb: weaponThumb(wpn),
      glyph: null,
      name: wpn.name || say(SAY, 'itemDetail.weapon'),
      info: range ? say(SAY, 'itemDetail.damage', { dmg: range.dmgText, dps: range.dps }) : null,
      delta,
      desc: tierLabel(wpn) + ' · ' + (wpn.type || '').charAt(0).toUpperCase() + (wpn.type || '').slice(1),
      /* v2.3.2476: a stash weapon is the other half of what the store can
         hold -- the worker takes it out of its own weaponStash by this
         index (handoff rule 16), which is why the index rides along. */
      actions: { equip: true, sell: storeEnabled() },
    };
  }
  if (target.kind === 'stashShield') {
    const sh = target.shield;
    if (!sh) return null;
    /* v2.3.1313: block-reduction delta in percentage points vs the
       equipped shield (calcBlockReduction ignores its legacy first
       arg; only the shields' blockBonus differs). */
    const SS = getState();
    const eqSh = SS && SS.rpg && SS.rpg.shield;
    /* v2.3.6987 (card PTS, part 9): against a worker that prices a block by
       the hit, the delta is how much cheaper (or dearer) its blocks are --
       not a Block % nothing in a fight reads (data/blockByHit.js) */
    const delta = !eqSh ? null : isBlockByHitOn()
      ? statDelta(shieldSavingPct(sh) - shieldSavingPct(eqSh), say(SAY, 'itemDetail.unitBlockSave'), 0)
      : statDelta((calcBlockReduction(0, sh) - calcBlockReduction(0, eqSh)) * 100, say(SAY, 'itemDetail.unitBlock'), 0);
    return {
      lockKey: 'stashShield_' + (target.index || 0),
      thumb: shieldThumb(sh),
      glyph: '\u{1F6E1}',
      name: sh.name || say(SAY, 'itemDetail.shield'),
      info: shieldBlockHint(),   /* v2.3.3481: was 'Hold to block' (see shieldBlockHint) */
      delta,
      desc: say(SAY, 'itemDetail.shieldDesc', { tier: sh.gearBase === 'wood' ? say(SAY, 'itemDetail.wooden') : tierLabel(sh) }),
      /* v2.3.2531: Sell -- the store can take gear now (store phase 3,
         server/src/storegear.js).  Its OWN cap, not the store's: an older
         worker refuses `kind: 'gear'`, so an ungated button would take the
         piece off this card and put it nowhere.  v2.3.2532: the piece IS
         spliced out of our own list once the worker confirms -- this
         client never reads the gear stashes off the player_state echo,
         so nothing else would take it off the card (gearSellLocal.js).
         v2.3.2551: ...and the button now SAYS WHY when it cannot work --
         see gearSellAffordance above. */
      ...gearSellCard(target),
    };
  }
  if (target.kind === 'armor') {
    const ar = target.armor;
    if (!ar) return null;
    /* v2.3.228: HP contribution at the player's current Vitality.
       v2.3.1207: × HP-grid Vigor (calcDisplayArmorHp).
       v2.3.1697: BOTH retired — armor adds no maxHp on either side now
       (owner directive).  What it does add is per-hit damage reduction
       (server _armorDrMult since v2.3.1679), so that is what the card
       says.  Piece-only, not the stacked total: this popup is about the
       one item you tapped. */
    const dr = getArmorPieceDr(ar, 'chest');
    return {
      lockKey: 'armor',
      /* v2.3.1710: the EQUIPPED half of the owner's "iron torso icon is an
         emoji vest" report — the card you get by tapping the worn piece read
         🦺 while the worn greaves card below it read real painted art.  Same
         chest-plate.webp as the stash card; the glyph stays only as the
         img-fails fallback the popup already renders.
         v2.3.1758: through the material table, so a copper torso's card shows
         the copper torso. */
      thumb: armorIconFor('chest', ar && ar.mat),
      glyph: '\u{1F9BA}',
      name: ar.name || say(SAY, 'itemDetail.armor'),
      info: say(SAY, 'itemDetail.drLine', { pct: Math.round(dr * 100) }),
      desc: say(SAY, 'itemDetail.chestDesc', { tier: ar.gearBase === 'wood' ? say(SAY, 'itemDetail.leather') : tierLabel(ar) }),
      actions: { unequip: true },
    };
  }
  if (target.kind === 'stashArmor') {
    const ar = target.armor;
    if (!ar) return null;
    const reqText = armorReqText(ar, getState());   /* v2.3.2664 */
    /* v2.3.1697: damage reduction, same as the equipped-armor card above. */
    const S = getState();
    const dr = getArmorPieceDr(ar, 'chest');
    /* v2.3.1313: delta vs the equipped chest armor — mitigation now, not
       Max HP.  One decimal: the tier step is 5 points of a percent, so
       whole numbers would render a real upgrade as "+0%". */
    const eqAr = S && S.rpg && S.rpg.armor;
    const delta = eqAr
      ? statDelta((dr - getArmorPieceDr(eqAr, 'chest')) * 100, say(SAY, 'itemDetail.unitDr'), 1)
      : null;
    return {
      lockKey: 'stashArmor_' + (target.index || 0),
      /* v2.3.1710: the item card the owner sees when they tap the Iron Torso
         in the bag.  Matched to the stashLegs card 25 lines down, which has
         carried `thumb: greaves.webp` since v2.3.1701 — the pair are one
         armour set and must read as one.
         v2.3.1758: ...and both read the piece's own metal. */
      thumb: armorIconFor('chest', ar && ar.mat),
      glyph: '\u{1F9BA}',
      name: ar.name || say(SAY, 'itemDetail.armor'),
      info: say(SAY, 'itemDetail.drLine', { pct: Math.round(dr * 100) }),
      delta,
      desc: say(SAY, 'itemDetail.chestDesc', { tier: ar.gearBase === 'wood' ? say(SAY, 'itemDetail.leather') : tierLabel(ar) }) + reqText,
      /* v2.3.2531: Sell -- the store can take gear now (store phase 3,
         server/src/storegear.js).  Its OWN cap, not the store's: an older
         worker refuses `kind: 'gear'`, so an ungated button would take the
         piece off this card and put it nowhere.  v2.3.2532: the piece IS
         spliced out of our own list once the worker confirms -- this
         client never reads the gear stashes off the player_state echo,
         so nothing else would take it off the card (gearSellLocal.js).
         v2.3.2551: ...and the button now SAYS WHY when it cannot work --
         see gearSellAffordance above. */
      ...gearSellCard(target),
    };
  }
  /* v2.3.1701: the LEGS twin of stashArmor.  Same card, but every number is
     read for the legs slot — base 20% instead of the torso's 30% — and the
     Equip action lands in R.legsArmor.  A shared card keyed on target.kind
     was rejected: the two slots have different bases and different worn
     pieces to compare against, and one branchy card is how the piece ended
     up in the wrong slot in the first place. */
  if (target.kind === 'stashLegs') {
    const ar = target.armor;
    if (!ar) return null;
    const reqText = armorReqText(ar, getState());   /* v2.3.2664 */
    const S = getState();
    const dr = getArmorPieceDr(ar, 'legs');
    const eqLegs = S && S.rpg && S.rpg.legsArmor;
    const delta = eqLegs
      ? statDelta((dr - getArmorPieceDr(eqLegs, 'legs')) * 100, say(SAY, 'itemDetail.unitDr'), 1)
      : null;
    return {
      lockKey: 'stashLegs_' + (target.index || 0),
      thumb: armorIconFor('legs', ar && ar.mat), /* v2.3.1758 */
      glyph: '\u{1F456}',
      name: ar.name || say(SAY, 'itemDetail.greaves'),
      info: say(SAY, 'itemDetail.drLine', { pct: Math.round(dr * 100) }),
      delta,
      /* Quest armour carries no gearBase, so tierLabel is empty for it —
         don't render a leading separator for a tier it does not have. */
      desc: (tierLabel(ar) ? tierLabel(ar) + ' · ' : '') + say(SAY, 'itemDetail.legsDesc') + reqText,
      /* v2.3.2531: Sell -- the store can take gear now (store phase 3,
         server/src/storegear.js).  Its OWN cap, not the store's: an older
         worker refuses `kind: 'gear'`, so an ungated button would take the
         piece off this card and put it nowhere.  v2.3.2532: the piece IS
         spliced out of our own list once the worker confirms -- this
         client never reads the gear stashes off the player_state echo,
         so nothing else would take it off the card (gearSellLocal.js).
         v2.3.2551: ...and the button now SAYS WHY when it cannot work --
         see gearSellAffordance above. */
      ...gearSellCard(target),
    };
  }
  /* v2.3.685: worn gear (the rendered steel chest/legs, gearCatalog slots) in
     the Loadout -- unequip drops it into the bag (rpg.gearStash), mirroring
     the weapon/shield flow. */
  if (target.kind === 'gear') {
    return {
      lockKey: 'gear_' + target.slot,
      thumb: gearThumb(target.gearId),
      glyph: target.slot === 'chest' ? '\u{1F9BA}' : '\u{1F456}',
      name: gearName(target.slot, target.gearId),
      info: say(SAY, 'itemDetail.wornArmor'),
      desc: say(SAY, 'itemDetail.steelDesc', { slot: say(SAY, target.slot === 'chest' ? 'itemDetail.slotChest' : 'itemDetail.slotLegs') }),
      actions: { unequip: true },
    };
  }
  if (target.kind === 'stashGear') {
    const g = target.gear;
    if (!g) return null;
    return {
      lockKey: 'stashGear_' + (target.index || 0),
      thumb: gearThumb(g.gearId),
      glyph: g.slot === 'chest' ? '\u{1F9BA}' : '\u{1F456}',
      name: g.name || gearName(g.slot, g.gearId),
      info: say(SAY, 'itemDetail.inBag'),
      desc: say(SAY, 'itemDetail.steelDesc', { slot: say(SAY, g.slot === 'chest' ? 'itemDetail.slotChest' : 'itemDetail.slotLegs') }),
      /* v2.3.2531: Sell -- the store can take gear now (store phase 3,
         server/src/storegear.js).  Its OWN cap, not the store's: an older
         worker refuses `kind: 'gear'`, so an ungated button would take the
         piece off this card and put it nowhere.  v2.3.2532: the piece IS
         spliced out of our own list once the worker confirms -- this
         client never reads the gear stashes off the player_state echo,
         so nothing else would take it off the card (gearSellLocal.js).
         v2.3.2551: ...and the button now SAYS WHY when it cannot work --
         see gearSellAffordance above. */
      ...gearSellCard(target),
    };
  }
  return null;
}

/* ═══ v2.3.2551: THE SELL BUTTON, AND WHY IT MIGHT NOT WORK ═══
   Four gear cards all want the same answer, and before this they all
   spelled the same `sell: storeGearEnabled()` — which says "this worker
   runs gear listings" and nothing at all about THIS piece.  So a plate
   the worker will refuse got a hopeful button and an "Invalid item" after
   the tap, and an outfit layer — which can never be sold, by design — got
   the same.

   Now one helper answers both halves for every card:
     `sell`     — is the surface available at all (the worker's cap)?
     `sellWhy`  — a sentence, when this browser can already tell the piece
                  will be refused.  Empty means "nothing we know rules it
                  out", NOT "the worker will say yes".

   Only the two PERMANENT answers are decided here (`cosmetic`, `legacy`);
   worn / in-the-post / already-on-the-shelf depend on state only the
   worker has, and guessing at those would hide sales a player could
   really make.  See gearSellReason.js. */
function gearSellCard(target) {
  if (!storeGearEnabled()) return { actions: { equip: true, sell: false }, sellWhy: '' };
  const g = GEAR_SELL.get(target.kind);
  if (!g) return { actions: { equip: true, sell: false }, sellWhy: '' };
  const chk = gearSellCheck(g.field, target[g.prop]);
  return { actions: { equip: true, sell: true }, sellWhy: chk.ok ? '' : chk.text };
}

/* Catalog display name for a gear slot item id. */
function gearName(slot, gearId) {
  const c = (GEAR_CATALOG[slot] || []).find((g) => g.id === gearId);
  return (c && c.name) || say(SAY, 'itemDetail.armor');
}
/* v2.3.1325: painted item set for the worn-gear pieces. */
function gearThumb(gearId) {
  /* v2.3.1758: armour resolves through the one table; the shirt is not a metal. */
  return gearId === 'tshirt' ? '/icons/items/cloth-shirt.webp'
    : gearIdIcon(gearId) ? gearIdIcon(gearId)
    : null;
}

function prettyName(key) {
  if (!key) return '';
  const shard = shardByKey(key);
  if (shard?.label) return shard.label;
  /* v2.3.2054: an explicit label wins over the key-derived one. */
  if (ITEM_NAMES[key]) return ITEM_NAMES[key];
  /* v2.3.2103: the prize of a public contest read as "Goldticket Crimson"
     out of the key-derived branch below -- which is what the owner was
     looking at when he had to ask whether an item in his own bag was it. */
  if (isTicketKey(key)) return say(SAY, 'itemDetail.goldenTicket');
  /* v2.3.2107: 'cape_crimson' out of the key-derived branch reads "Cape
     Crimson". The catalog already names it properly for the character sheet;
     the bag says the same thing. */
  if (isCapeItemKey(key)) {
    const id = String(key).slice('cape_'.length);
    return say(SAY, 'itemDetail.capeName', { colour: id.charAt(0).toUpperCase() + id.slice(1) });
  }
  return key
    .replace(/^cooked_fish_/, 'Cooked ')
    .replace(/^burnt_/, 'Burnt ')
    .replace(/^fish_/, '')
    .replace(/^wood_/, '')
    .replace(/^ore_/, '')
    .replace(/^shard_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/* v2.3.1232: Lantern Slate button ladder — brass primary (#D8A85F on
   #20170D; the ONE brass action per popup state), raised secondary
   (gradient + hairline + text-1), destructive #7C3431/#FFF1EE with the
   #C7655F edge.  44pt targets, radius 11 per the spec. */
/* v2.3.1332 (owner: chiseled frames everywhere): the ladder's colors
   now come from the .bt-chisel classes (game.css) — brass primary /
   red danger faces inside the owner's 9-sliced frame; layout only
   here.  buttonClass pairs with buttonStyle at every call site. */
const buttonClass = (variant) =>
  'bt-chisel' + (variant === 'primary' ? ' bt-chisel--brass'
    : variant === 'danger' ? ' bt-chisel--danger' : '');
const buttonStyle = (_variant) => ({
  flex: 1,
  minHeight: 44,
  padding: '4px 0',
  fontSize: 12,
  fontWeight: 700,
});

/* v2.3.2476: the quantity steppers on the sell sheet.  44px is the touch
   floor everywhere else in this card; these sit on one row with the count
   between them, so they are square rather than flexed. */
const stepStyle = {
  width: 36, minHeight: 36, padding: 0, borderRadius: 8,
  fontSize: 15, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
  border: '1px solid rgba(238,242,235,.20)', background: '#2B3940', color: '#F7F2E7',
  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
};

/* v2.3.7340: the three pickers (the loadout, the chest's layers, the legs)
   keep their own small card; the item's card is the one in the window shell */
const PICKER_KINDS = new Set(['loadout', 'chestLayers', 'legsArmor', 'shardWeapon']);

/* Compute an anchored position for the tooltip.
   Prefer right-of-anchor; flip to left if no room.  Clamp the whole
   popup inside the bottom dashboard rect when possible, otherwise
   inside the viewport. */
function positionFor(rawAnchor, popupW, popupH, box) {
  const GAP = 8;
  const MARGIN = 4;
  /* ═══ v2.3.3470: IN THE CARD LAYER'S OWN BOX ═══
     The tile's rect is the WINDOW's (getBoundingClientRect), and the card is
     absolute in a `position: fixed; inset: 0` layer, which on a computer
     measures from the game's column (#root's contain:paint) -- while the clamp
     below was already the column's (playVw).  So the card was placed from a
     tile x the column's left edge too far right, always flipped, and clamped
     to the column's right edge: never beside the tile, over it when the tile
     sat in the right half (mp-deskplace).  `box` is fixedBox(layer)
     (src/ui/fixedBox.js); every rect is taken into it first.  On a phone the
     box is the window: nothing moves.  TRAPS §232. */
  const bx = box ? box.x : 0, by = box ? box.y : 0;
  const into = (r) => (r ? { left: r.left - bx, right: r.right - bx, top: r.top - by, bottom: r.bottom - by } : null);
  const anchor = into(rawAnchor);
  const vw = box && box.w > 0 ? box.w : playVw();   /* v2.3.1715: the shell, not the window */
  const vh = box && box.h > 0 ? box.h : ((typeof window !== 'undefined') ? window.innerHeight : 768);
  /* Try to locate the bottom dashboard root for clamping. */
  let dashRect = null;
  try {
    const el = document.querySelector('[data-dashboard-root]')
            || document.querySelector('.bottom-dashboard')
            || document.querySelector('[data-dash]');
    if (el && el.getBoundingClientRect) dashRect = into(el.getBoundingClientRect());
  } catch (_e) {}
  const clampLeft = dashRect ? dashRect.left + MARGIN : MARGIN;
  const clampRight = dashRect ? dashRect.right - MARGIN : vw - MARGIN;
  const clampTop = dashRect ? dashRect.top + MARGIN : MARGIN;
  const clampBottom = dashRect ? dashRect.bottom - MARGIN : vh - MARGIN;

  if (!anchor) {
    /* No anchor -- center inside the dashboard (or viewport). */
    return {
      left: Math.max(clampLeft, ((clampLeft + clampRight) / 2) - popupW / 2),
      top:  Math.max(clampTop,  ((clampTop + clampBottom) / 2) - popupH / 2),
    };
  }

  /* Prefer right-of-anchor. */
  let left = anchor.right + GAP;
  if (left + popupW > clampRight) {
    /* Flip to left. */
    left = anchor.left - GAP - popupW;
  }
  /* Clamp horizontally. */
  if (left < clampLeft) left = clampLeft;
  if (left + popupW > clampRight) left = Math.max(clampLeft, clampRight - popupW);

  /* Vertical: top-align with anchor, shift up if needed. */
  let top = anchor.top;
  if (top + popupH > clampBottom) top = clampBottom - popupH;
  if (top < clampTop) top = clampTop;

  return { left, top };
}

export const ItemDetailPopup = ({ stateRef }) => {
  const [, force] = useState(0);
  const cardRef = useRef(null);
  const [pos, setPos] = useState(null);
  /* v2.3.2476: the Sell step lives INSIDE this card rather than opening a
     second sheet over it.  The card is already anchored to the tile you
     tapped and already knows which item it is about; a separate modal
     would have to be told both, and would put a second dismiss layer over
     a band that already has two. */
  const [sellOpen, setSellOpen] = useState(false);
  const [sellPrice, setSellPrice] = useState('');
  const [sellQty, setSellQty] = useState(1);
  const [sellBusy, setSellBusy] = useState(false);
  const [sellErr, setSellErr] = useState('');
  /* v2.3.2507: a REF, not the busy flag, is what stops a double tap.
     `setSellBusy(true)` disables the button on the next render, and on a
     phone the normal way to press something once is to press it twice --
     two pointerups inside one frame both get through, and the worker
     honours both: two listings, two escrows, one intended sale.  Nothing
     is lost (each can be taken down) but the seller did not ask for it.
     Raised as finding #3 on PR #615's review, which names this button. */
  const sellInFlight = useRef(false);
  /* v2.3.4412: which card this is.  The card stays mounted across a close and
     another open, so a late listing answer checks this before it touches
     the card (game/storeAnswer.js cardAnswer; the sweep's V8a M2-3). */
  const sellCard = useRef(0);
  /* v2.3.3473: Drop's own step, in the card like Sell's: how many, then the
     drop.  The ref is the one tap, one drop rule (sellInFlight's reason). */
  const [dropOpen, setDropOpen] = useState(false);
  const [dropQty, setDropQty] = useState(1);
  const dropInFlight = useRef(false);
  /* ═══ v2.3.7340: THE CARD IN THE WINDOW SHELL (card SHL PR 1; the menu review's screen 137) ═══
     On a 390 px-tall sideways phone the price sheet ran from y 364 to 400 and
     Put it up and Back fell off the screen.  In the shell (src/ui/kit/
     WindowShell.jsx, its rules src/game/shellLayout.js) the actions are pinned
     at the card's foot and never leave the screen: upright the card stands
     where it always did, beside its tile; sideways it is two columns in the
     middle of the screen (the picture and how many left, the price, the terms
     and the two 44 px actions right); typing the price on a touch screen it is
     one bar at the top of what the keyboard leaves (the name, the price, Put
     it up, Back).  What is sent is exactly as before: only where the parts sit
     changed.  `?shell=0`: the card as it was. */
  const shellOn = shellWanted();
  const typer = useShellTyping();
  const shellActive = shellOn && !!itemDetailBus.state.open && !!itemDetailBus.state.target && !PICKER_KINDS.has(itemDetailBus.state.target.kind);
  const shell = useShellMode(shellActive, typer.typing);
  /* v2.3.7340 (the audit): the mode the card is DRAWN in, which knows whether
     its right slot has anything (shellMode's `split`; set where the card's
     parts are made, below); the placing effect reads it from here */
  const shellModeRef = useRef('stacked');

  useEffect(() => {
    const u1 = itemDetailBus.subscribe(() => force((v) => v + 1));
    const u2 = subscribeLocks(() => force((v) => v + 1));
    return () => { u1(); u2(); };
  }, []);

  /* A half-typed price belongs to the item it was typed for: opening the
     card on something else (or closing it) starts over. */
  useEffect(() => {
    /* v2.3.4151: `flow` opens the card straight onto its Sell or Drop sheet --
       the Gear tab's Sell and Drop buttons hand over to this card (the price
       and the how-many live here, itemActions.js) */
    const flow = itemDetailBus.state.open && itemDetailBus.state.target ? itemDetailBus.state.target.flow : null;
    setSellOpen(flow === 'sell'); setSellPrice(''); setSellQty(1); setSellErr(''); setSellBusy(false);
    sellInFlight.current = false;
    sellCard.current += 1;   /* v2.3.4412: an answer still out belongs to the card before */
    setDropOpen(flow === 'drop'); setDropQty(1); dropInFlight.current = false;   /* v2.3.3473 */
    typer.reset();   /* v2.3.7340: a new card is not being typed in */
  }, [itemDetailBus.state.open, itemDetailBus.state.target]);

  /* Measure popup size after render, then reposition.  setLayoutEffect
     so we don't flash at the unmeasured position. */
  /* ═══ v2.3.2612: THE CARD IS RE-PLACED WHEN IT GROWS ═══
   *
   * Owner: "tapping 'sell' on an item currently goes nowhere (the button just
   * does nothing)."
   *
   * It goes somewhere.  Sell sets `sellOpen`, the price sheet expands INSIDE
   * this card, and the card gets about 215px taller -- but `pos` was computed
   * once, from the height the card had while COLLAPSED, and this effect's
   * dependencies are only open/target.  So the extra 215px grew downward from
   * a top that was chosen for a shorter card, straight off the bottom of the
   * screen.  The card carries `maxHeight: 60vh` and no `overflow`, so the
   * sheet does not even get clipped into something a player might notice --
   * it spills out of the card and off the viewport, silently.
   *
   * MEASURED, before the fix (mp-sellsheet, real finger per TRAPS §67): in
   * landscape the sheet ended at y 543 on a 390-tall screen and y 537 on a
   * 360-tall one -- 153px and 177px below the fold -- with NO scroll container
   * anywhere above it to bring it back.  Portrait fitted with room to spare
   * (-81px, -66px), which is why this reads as "sometimes it just does
   * nothing": the state flipped every time, and whether you saw anything
   * depended on the shape of your screen and how low the card was anchored.
   *
   * A ResizeObserver rather than adding `sellOpen` to the array above: the
   * price sheet is not the only thing that can change this card's height (the
   * quantity stepper appears only for a stack, an error sentence appears on a
   * refusal), and a dependency list is a list of the growths somebody
   * remembered.  Observing the box covers the ones nobody has written yet.
   *
   * Guarded against re-entry: `positionFor` moves left/top and never changes
   * the card's SIZE, so it cannot feed itself -- and the equality check makes
   * that a property of the code rather than of the reasoning. */
  useLayoutEffect(() => {
    if (!itemDetailBus.state.open) { setPos(null); return; }
    const el = cardRef.current;
    if (!el) return undefined;
    const place = () => {
      const w = el.offsetWidth || 280;
      /* offsetHeight is CLAMPED BY maxHeight, and the card's content routinely
         exceeds it -- so the old reading told positionFor the card was 60vh
         when it was drawing half as much again, and it placed a box it had the
         wrong size for.  scrollHeight is what is actually being drawn. */
      const oh = el.offsetHeight || 0;   /* v2.3.7340: kept, the shell places by it (one read, as before) */
      const h = Math.max(oh, el.scrollHeight || 0) || 240;
      const box = fixedBox(el.parentElement);   /* v2.3.3470: the layer's box */
      let next = positionFor(itemDetailBus.state.target && itemDetailBus.state.target.anchor, w, h, box);
      /* v2.3.7340: in the shell its size is capped to the box, so it is its
         drawn height (offsetHeight) that is placed: beside the tile upright,
         wholly inside the box; sideways in the middle; typing, the top of
         what the keyboard leaves (shellLayout.js shellPlace) */
      if (shellActive) {
        next = shellPlace(shellModeRef.current, { w, h: oh || h }, box && box.w > 0 ? box.w : shell.w,
          box && box.h > 0 ? box.h : shell.h, next, shell.visTop - (box ? box.y : 0));
      }
      setPos((prev) => (prev && prev.left === next.left && prev.top === next.top) ? prev : next);
    };
    place();
    /* Older WebViews without ResizeObserver keep exactly the behaviour they
       had before this version -- placed once, on open. */
    if (typeof ResizeObserver !== 'function') return undefined;
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [itemDetailBus.state.open, itemDetailBus.state.target, shellActive && shell.mode, shellActive && shell.visTop,
    shellActive && sellOpen, shellActive && dropOpen]);   /* v2.3.7340: the shell's mode and the bar's top place it again; a sheet opening or closing turns it between stacked and columns */

  if (!itemDetailBus.state.open) return null;
  const target = itemDetailBus.state.target;
  if (target?.kind === 'shardWeapon') {
    return <ShardWeaponPicker key={target.key} itemKey={target.key} stateRef={stateRef} onClose={itemDetailBus.close} />;
  }

  /* v2.3.1024: unified LOADOUT picker for every equip slot (weapon / shield /
     chest / legs).  Lists the items you own for that slot as equip/unequip
     rows; shows the top 2 and a "▼ N more" toggle to reveal the rest so a big
     stash never overflows the card.  Stays open so you can swap freely; tap
     outside / Escape closes.  Supersedes the chestLayers/legsArmor blocks below
     (now unreachable — the chest/legs cells open this instead). */
  if (target && target.kind === 'loadout') {
    const S2 = getState();
    const R2 = S2 && S2.rpg;
    if (!R2) return null;
    const slot = target.slot;
    const refresh = () => force((v) => v + 1);
    const rows = [];
    let title = '';

    if (slot === 'weapon') {
      const active = R2.activeSlot || 'melee';
      title = say(SAY, 'itemDetail.pickWeapon'); /* melee/ranged/staff all share this slot */
      const prop = active === 'ranged' ? 'rangedWeapon' : active === 'staff' ? 'staffWeapon' : 'weapon';
      /* ═══ v2.3.1687: ALL THREE WEAPONS, NOT JUST THE ACTIVE SLOT'S ═══
         Owner: "the old behavior of choosing among the 3 primary weapons
         from the weapon slot in the character equip menu no longer works."
         This list was filtered to the types the ACTIVE slot accepts — from
         melee you saw swords only, so the bow and staff you own were
         invisible and the one card labelled WEAPON could not switch weapon.
         Switching was possible only through the separate cycle gesture,
         which is not what the card promises.
         The filter is gone: every weapon you own is listed, each row equips
         into ITS OWN slot and makes that slot active (slotFor + set_active_
         slot), so picking the bow here arms the bow.  `prop`/`active` still
         decide which row renders as the currently-equipped one. */
      if (!R2.weaponStash) R2.weaponStash = [];
      const mkRow = (w, on) => {
        const dr = weaponDmgRange(R2, w); /* v2.3.1206: R2 = live S.rpg */
        const wIdx = R2.weaponStash.indexOf(w); /* v2.3.2341: the row's own bag index, for resolveStashIdx */
        const base = [tierLabel(w), (WEAPON_TYPES[w.type] && WEAPON_TYPES[w.type].label) || w.type].filter(Boolean).join(' ');
        return {
          key: 'w' + (w.name || w.type || '') + R2.weaponStash.indexOf(w) + (on ? 'E' : ''),
          name: w.name || ((tierLabel(w) || '') + ' ' + (w.type || say(SAY, 'itemDetail.weaponWord'))).trim(),
          sub: [base, dr ? say(SAY, 'itemDetail.dmgRow', { dmg: dr.dmgText, dps: dr.dps }) : null].filter(Boolean).join(' · '),
          iconSrc: weaponThumb(w), glyph: '⚔️', on,
          toggle: () => {
            /* v2.3.1687: three cases now that every weapon is listed, not
               just the active slot's.  Tapping the weapon you are HOLDING
               unequips it (unchanged); tapping one you own but are not
               holding just makes its slot active — that is the "switch
               between your three weapons" the card is for, and re-equipping
               an already-equipped weapon would have pushed it into the bag
               and handed back a duplicate. */
            const ownProp = slotFor(w.type);
            const ownActive = ownProp === 'rangedWeapon' ? 'ranged'
              : ownProp === 'staffWeapon' ? 'staff' : 'melee';
            const isEquipped = R2[ownProp] === w;
            if (isEquipped && ownActive !== active) {
              R2.activeSlot = ownActive;
              syncWeaponSlot({ type: 'set_active_slot', payload: { slot: ownActive } });
              persist(R2); refresh();
              return;
            }
            if (on) {
              /* v2.3.4386: the bag's lid, as unequipWeaponSlot asks it --
                 at eight the worker refuses, and the weapon taken off here
                 vanished from the phone on the next echo (V9b M2-1) */
              if (weaponBagFull(getState(), R2)) { refresh(); return; }
              R2.weaponStash.push(w); R2[prop] = null;
              /* v2.3.1159: server-sync + active-slot repair (see
                 syncWeaponSlot).  Emptying the ranged/staff slot drops
                 the hand back to melee/fists on BOTH sides so the
                 character isn't left swinging a phantom weapon. */
              syncWeaponSlot({ type: 'unequip_request', payload: { slot: prop } });
              if (active !== 'melee') {
                R2.activeSlot = 'melee';
                syncWeaponSlot({ type: 'set_active_slot', payload: { slot: 'melee' } });
              }
            }
            else {
              /* v2.3.1687: the weapon decides its own slot, not the slot
                 that happens to be active — that is what lets this one card
                 arm a bow while melee is up. */
              const destProp = slotFor(w.type);
              const destActive = destProp === 'rangedWeapon' ? 'ranged'
                : destProp === 'staffWeapon' ? 'staff' : 'melee';
              /* v2.3.2341: same hole as onEquipStashWeapon -- `w` is the
                 object this row was BUILT from, and a full player_state
                 echo since then replaced the array under it.  Resolve by
                 identity, then by the row's index + signature; a row that
                 resolves to nothing only redraws the picker off the live
                 bag instead of arming a stale copy the worker never hears
                 about. */
              const i = resolveStashIdx(R2.weaponStash, w, wIdx);
              if (i < 0) { refresh(); return; }
              /* v2.3.4386: above your trained level the worker refuses it */
              if (weaponBlocked(getState(), R2, R2.weaponStash[i])) { refresh(); return; }
              const live = R2.weaponStash[i];
              R2.weaponStash.splice(i, 1);
              if (R2[destProp]) R2.weaponStash.push(R2[destProp]);
              R2[destProp] = live; R2.activeSlot = destActive;
              /* v2.3.1159: pre-splice stash index, InventoryPanel's
                 equip_request convention — the worker swaps its own
                 stash entry and the player_state echo reconciles any
                 order drift. */
              /* v2.3.5196 (sitting 30): the id from the weapon itself: the stash above already moved */
              syncWeaponSlot({ type: 'equip_request', payload: { stashIdx: i, slot: destProp, ...(live && typeof live.gid === 'string' ? { gid: live.gid } : {}) } });
              /* The worker resolves damage from ITS activeSlot, so a swap
                 that only moved the slot locally would keep swinging the
                 old weapon server-side. */
              syncWeaponSlot({ type: 'set_active_slot', payload: { slot: destActive } });
            }
            persist(R2); refresh();
          },
        };
      };
      /* Every weapon you own: the three equipped slots (each marked as
         equipped) then everything in the bag, unfiltered. */
      for (const p of ['weapon', 'rangedWeapon', 'staffWeapon']) {
        if (R2[p]) rows.push(mkRow(R2[p], p === prop));
      }
      for (const w of R2.weaponStash) { if (w) rows.push(mkRow(w, false)); }
    } else if (slot === 'shield') {
      title = say(SAY, 'itemDetail.pickShield');
      if (!R2.shieldStash) R2.shieldStash = [];
      const mkRow = (sh, on) => ({
        key: 'sh' + (sh.name || '') + R2.shieldStash.indexOf(sh) + (on ? 'E' : ''),
        name: sh.name || say(SAY, 'itemDetail.shieldName', { tier: tierLabel(sh) || say(SAY, 'itemDetail.wood') }),
        sub: say(SAY, 'itemDetail.shieldSub', { tier: tierLabel(sh) || say(SAY, 'itemDetail.wood') }).trim(), iconSrc: shieldThumb(sh), glyph: '🛡️', on,
        toggle: () => {
          /* v2.3.2877: owner -- "the shield needs the same 'equip' sound as
             when you equip things like sword and bow.  Right now it just makes
             the generic click sound."  Weapons get it from the equip_request
             send and the gear rows below call it themselves; the shield is
             client-side state, so it has to ask here.  Any named sound
             cancels the delegated ui-click (uiTick), so this replaces it. */
          BT_AUDIO.uiEquip();
          if (on) { R2.shieldStash.push(sh); R2.shield = null; }
          else {
            const i = R2.shieldStash.indexOf(sh); if (i >= 0) R2.shieldStash.splice(i, 1);
            if (R2.shield) R2.shieldStash.push(R2.shield);
            R2.shield = sh;
          }
          persist(R2); refresh();
          syncShieldWorn(getState());   /* v2.3.3091: the worker learns the arm (No man's land's spares) */
        },
      });
      if (R2.shield) rows.push(mkRow(R2.shield, true));
      for (const sh of R2.shieldStash) rows.push(mkRow(sh, false));
    } else if (slot === 'chest' || slot === 'legs') {
      title = say(SAY, slot === 'chest' ? 'itemDetail.pickChest' : 'itemDetail.pickLegs');
      if (!R2.gearStash) R2.gearStash = [];
      const sub = say(SAY, slot === 'chest' ? 'itemDetail.chestSub' : 'itemDetail.legsSub');
      const mkGearRow = (gearId, on, stashObj) => ({
        key: slot + gearId + (on ? 'E' : 's' + (stashObj ? R2.gearStash.indexOf(stashObj) : 'c')),
        name: gearName(slot, gearId), sub, iconSrc: gearThumb(gearId), on,
        toggle: () => {
          /* ═══ v2.3.1762: THIS ROW MOVES THE REAL PIECE ═══
             Owner: "Unequipping the copper torso plate armor doesn't remove it
             from the equipped status on character chest piece and also still
             keeps the mitigation percentage of wearing the plate active."

             It used to move only the COSMETIC mirror below — push a gearStash
             entry, setEquip(slot,'none') — which was correct when the layer was
             its own wardrobe.  Since v2.3.1703 the layer is DERIVED from the
             stat piece, so for chest and legs that made the row a lie: the art
             came off, R.armor stayed worn (so the cell still read equipped and
             the worker still mitigated), and the next armour echo re-derived
             the layer and put the art back.
             Chest and legs therefore route to the stat flows, which move the
             field, tell the worker, and let syncArmorLayers re-derive the art.
             Everything else — the shirt, shoulders, and a legacy cosmetic-only
             save with no stat piece — keeps the mirror path underneath. */
          const statSlot = slot === 'chest' || slot === 'legs';
          const wornStat = slot === 'chest' ? R2.armor : R2.legsArmor;
          const bag = slot === 'chest' ? (R2.armorStash || []) : (R2.legsStash || []);
          if (statSlot && on && wornStat) {
            if (slot === 'chest') unequipArmorDirect(); else unequipLegsDirect();
            refresh();
            return;
          }
          if (statSlot && !on && !wornStat && bag.length) {
            if (slot === 'chest') equipArmorFromStash(bag[0]); else equipLegsFromStash(bag[0]);
            refresh();
            return;
          }
          /* v2.3.2637: the dashboard's own equip/unequip -- the same one
             sample as the inventory toggle, because to the player it is the
             same gesture whichever screen it happens on. */
          BT_AUDIO.uiEquip();   /* v2.3.2639: deduped.  v2.3.2659: gain + offset in uiEquip */
          if (on) {
            R2.gearStash.push({ slot, gearId, name: gearName(slot, gearId) });
            setEquip(slot, 'none');
          } else {
            if (stashObj) { const i = R2.gearStash.indexOf(stashObj); if (i >= 0) R2.gearStash.splice(i, 1); }
            const prev = getEquip(slot);
            if (prev !== 'none') R2.gearStash.push({ slot, gearId: prev, name: gearName(slot, prev) });
            setEquip(slot, gearId);
          }
          persist(R2); refresh();
        },
      });
      const curId = getEquip(slot);
      if (curId !== 'none') rows.push(mkGearRow(curId, true, null));
      /* v2.3.1413 (owner: after unequipping the chest plate with a shirt
         on, the chest slot "only shows shirt with blank stats" — no way
         to re-equip).  Two hardening moves:
         1. SANITIZE the stash: older saves accumulated malformed entries
            (missing/unknown gearId) that rendered as a blank row that
            couldn't equip anything — and, being a row, SUPPRESSED the
            rows.length-gated catalog fallback that would have offered
            the real plate.  Unknown-id entries are dropped from the
            save (self-healing), duplicates collapse to one row.
         2. ALWAYS offer every catalog item for the slot: presence is
            checked per gear id, not via rows.length, so the plate can
            always be re-equipped from the loadout no matter what state
            an old save is in. */
      const _valid = new Set((GEAR_CATALOG[slot] || []).map((c) => c && c.id).filter((id) => id && id !== 'none'));
      const _stash = R2.gearStash.filter((g) => g && g.slot === slot);
      let _stashDirty = false;
      for (const g of _stash) {
        if (!_valid.has(g.gearId)) {
          const i = R2.gearStash.indexOf(g);
          if (i >= 0) { R2.gearStash.splice(i, 1); _stashDirty = true; }
        }
      }
      if (_stashDirty) persist(R2);
      const _seen = new Set([curId]);
      for (const g of _stash) {
        if (!_valid.has(g.gearId) || _seen.has(g.gearId)) continue;
        _seen.add(g.gearId);
        rows.push(mkGearRow(g.gearId, false, g));
      }
      /* ═══ v2.3.1750: YOU HAVE TO EARN IT ═══
         Owner: "you can access iron torso and iron greaves through the
         character equip menu even before completing the quest that gives you
         these.  They still gave a 0% armor bonus but remove them from the game
         until they get the quest reward for it."
         This loop used to offer EVERY catalog id unconditionally.  It was
         added in v2.3.1413 as hardening — after a save-shape bug left a player
         unable to re-equip a plate they owned, "always offer everything" made
         that unreachable state impossible.  It also handed a brand-new
         character the full armour set, wearing art for gear they had never
         been given, which is why it read as 0%: the CELL is cosmetic and the
         damage reduction comes from the stat-bearing piece the worker knows
         about (R.armor / R.legsArmor), which they did not have.
         So the fallback is kept and narrowed to OWNERSHIP.  A catalog piece is
         offered when the player has actually got one:
           - it is in gearStash (they own the cosmetic layer), or
           - they are wearing it right now (handled above), or
           - they hold the stat-bearing piece for this slot — the quest payout
             itself (R.armor / R.legsArmor, or its bag: armorStash/legsStash).
         The last clause is what preserves v2.3.1413's intent: a player who
         earned the torso can always get its art back, whatever shape their
         save is in.  A player who never did the quest sees an empty picker,
         which is the truth. */
      const _ownsStat = slot === 'chest'
        ? !!(R2.armor || (R2.armorStash && R2.armorStash.length))
        : !!(R2.legsArmor || (R2.legsStash && R2.legsStash.length));
      if (_ownsStat) {
        for (const id of _valid) {
          if (!_seen.has(id)) { _seen.add(id); rows.push(mkGearRow(id, false, null)); }
        }
      }
      /* Chest also carries the optional t-shirt under-layer. */
      if (slot === 'chest') {
        const shirtOn = getEquip('shirt') !== 'none';
        rows.push({
          key: 'shirt', name: say(SAY, 'itemDetail.shirt'), sub: say(SAY, 'itemDetail.shirtSub'),
          iconSrc: '/icons/items/cloth-shirt.webp', on: shirtOn, /* v2.3.1325 */
          /* v2.3.1070: drive the MASTER shirt store (setShirt) so the swing
             renderer -- which reads getShirt() -- sees the change; setEquip
             keeps the gear mirror in lockstep even when setShirt dedupes. */
          toggle: () => { setShirtWorn(!shirtOn); setEquip('shirt', shirtOn ? 'none' : 'tshirt'); persist(R2); refresh(); },
        });
      }
    }

    /* v2.3.1037: one item per "page".  The card is a fixed-height flex column
       (title / scrolling list / cue); the list takes the leftover space via
       flex:1, and each row is height:100% of that list -- so a row is exactly
       one viewport tall regardless of the title/cue size (no fragile pixel
       math), the whole card border shows at rest, and a swipe snaps to the next
       item.  Name + Equip/Unequip pinned; description fills the middle. */
    /* v2.3.1235: correction pass §7 — the narrow BUILD-column dock
       truncated its contents.  Each row is now HORIZONTAL: icon + name
       + stats on the left, the action on the right.  Unequip is a
       routine action → compact secondary button (was destructive red);
       Equip stays the gold primary. */
    const row = (r) => (
      <div key={r.key} style={{
        flex: '0 0 auto',
        display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', borderRadius: 8,
        background: r.on ? 'var(--ui-card)' : 'var(--ui-well-soft)',
        border: `1px solid ${r.on ? 'var(--ui-brass)' : 'var(--ui-line)'}`,
        boxSizing: 'border-box', overflow: 'hidden',
      }}>
        {r.iconSrc
          ? <img src={r.iconSrc} alt={r.name} draggable={false} style={{ width: 28, height: 28, objectFit: 'contain', imageRendering: 'pixelated', filter: r.on ? 'none' : 'grayscale(1) brightness(.7)', userSelect: 'none', flex: '0 0 auto' }} />
          : <span style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19, opacity: r.on ? 1 : 0.6, flex: '0 0 auto', userSelect: 'none' }}>{r.glyph || '▫'}</span>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ui-text)', lineHeight: 1.15, overflowWrap: 'anywhere' }}>{r.name}</div>
          {/* v2.3.1235: QA — hyphens swapped for non-breaking hyphens so a
              damage range ("8-13") can never wrap mid-number. */}
          {r.sub && <div style={{ fontSize: 11, lineHeight: 1.3, color: 'var(--ui-text-muted)', fontVariantNumeric: 'tabular-nums', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{String(r.sub).replace(/-/g, '‑')}</div>}
        </div>
        <button type="button" onPointerUp={(e) => { e.stopPropagation(); r.toggle(); }}
          style={{
            flex: '0 0 auto', minWidth: 76, minHeight: 44, padding: '0 10px', fontSize: 12, fontWeight: 700, borderRadius: 10,
            border: r.on ? '1px solid var(--ui-line-strong)' : '1px solid #EAC675',
            background: r.on ? 'var(--ui-raised)' : 'linear-gradient(180deg, #E2B765, #D2A14D)',
            color: r.on ? 'var(--ui-text)' : '#172126',
            boxShadow: r.on ? 'none' : 'inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 6px rgba(0,0,0,0.22)',
            fontFamily: 'inherit',
            cursor: 'pointer', WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
          }}>{say(SAY, r.on ? 'itemDetail.unequip' : 'itemDetail.equip')}</button>
      </div>
    );

    /* Dock the panel over the BUILD column (target.panel rect) -- a fixed,
       consistent, rounded card to the RIGHT of the loadout cells.  Capped to
       the column's own height (== inside the dashboard, never taller), so the
       row list scrolls internally.  The dismiss layer stops ABOVE the dashboard
       so the loadout cells stay tappable: tapping another cell switches the
       picker's slot in place; tapping the play area closes it. */
    /* v2.3.1232: Lantern Slate world card (was the legacy indigo gradient) —
       rgba(17,25,29,.94) card gradient, strong border, radius 12. */
    const cardCommon = {
      background: 'var(--ui-sheet)',
      border: '1px solid var(--ui-line-strong)',
      borderRadius: 12, padding: 8,
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.045), 0 14px 36px rgba(3,8,10,0.30)',
      fontFamily: 'Source Sans 3, sans-serif',
      display: 'flex', flexDirection: 'column', boxSizing: 'border-box', overflow: 'hidden', zIndex: 51,
    };
    /* v2.3.1235: §7 — a 320px-max horizontal popover centered 8px above
       the dashboard (replaces the BUILD-column dock whose narrow column
       truncated names and clipped buttons on small phones).  The
       dismiss layer still stops at the band so loadout cells stay
       tappable to switch slots. */
    const cardStyle = {
      position: 'fixed',
      left: '50%',
      transform: 'translateX(-50%)',
      bottom: 'calc(var(--dash-h) + 8px)',
      width: 'min(320px, calc(100vw - 24px))',
      maxHeight: '36vh',
      ...cardCommon,
    };
    return (
      <div onPointerDown={() => itemDetailBus.close()}
        className="bt-noselect"
        style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 'var(--dash-h)', background: 'transparent', zIndex: 50, pointerEvents: 'auto' }}>
        <div ref={cardRef} onPointerDown={(e) => e.stopPropagation()} style={cardStyle}>
          {/* v2.3.1232: 11/600 uppercase section header + raised hairline close chip */}
          <div style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 5 }}>
            <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#96A2A0' }}>{title}</span>
            <button type="button" aria-label={say(SAY, 'itemDetail.close')} onPointerUp={(e) => { e.stopPropagation(); swallowTapClick(e); itemDetailBus.close(); }}
              /* v2.3.3560: ...and the tap's click, sent once the card is gone,
                 is eaten: it landed on the world under the ✕ (swallowTapClick.js) */
              /* v2.3.3407: Esc presses it -- by pointerup, its own gesture
                 ("up", game/deskKeys.js pressControl) */
              data-esc="up" data-key="Esc" data-key-at="hang"
              style={{
                position: 'relative',   /* its key cap's anchor */
                flex: '0 0 auto', width: 28, height: 28, lineHeight: '26px', textAlign: 'center', padding: 0,
                fontSize: 13, fontWeight: 700, borderRadius: 8, border: '1px solid rgba(238, 242, 235, .14)',
                background: 'linear-gradient(180deg, #304047 0%, #2B3940 100%)', color: '#F7F2E7', cursor: 'pointer',
                fontFamily: 'inherit',
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}>✕</button>
          </div>
          {rows.length === 0
            ? <div style={{ fontSize: 11, color: '#96A2A0', padding: '4px 2px' }}>{say(SAY, 'itemDetail.nothing')}</div>
            : <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', overflowX: 'hidden', WebkitOverflowScrolling: 'touch', scrollSnapType: 'y mandatory' }}>
                {rows.map(row)}
              </div>}
          {rows.length > 1 && (
            <div style={{ flex: '0 0 auto', marginTop: 4, textAlign: 'center', fontSize: 11, fontWeight: 600, letterSpacing: 0.4, color: '#96A2A0', pointerEvents: 'none', userSelect: 'none' }}>{say(SAY, 'itemDetail.swipe', { n: rows.length })}</div>
          )}
        </div>
      </div>
    );
  }

  /* v2.3.756: the CHEST loadout slot holds TWO layers -- armour worn OVER the
     t-shirt.  Tapping it opens this two-row picker instead of a single-item
     card: each layer equips/unequips independently (armour to/from the bag,
     the shirt simply on/off), and the popup stays open so both can be set in
     one visit.  Armour always renders above the shirt in-game. */
  if (target && target.kind === 'chestLayers') {
    const shirtId = getEquip('shirt');
    const S2 = getState();
    const R2 = S2 && S2.rpg;
    /* v2.3.1703: this row used to add/remove a COSMETIC steel plate from
       gearStash while R.armor — the piece that actually reduces damage —
       sat untouched, so the loadout screen could say "armour on" for a
       character taking full hits.  The layer is derived from R.armor now
       (gearCatalog.syncArmorLayers), so the row moves the real piece:
       off into R.armorStash, or the first piece from the bag back on. */
    const stashedChest = R2 && R2.armorStash && R2.armorStash[0];
    const toggleArmor = () => {
      if (!R2) return;
      if (R2.armor) {
        unequipArmorDirect();
      } else if (stashedChest) {
        R2.armorStash.splice(0, 1);
        R2.armor = stashedChest;
        recalcDerived(R2);
        R2.hp = Math.min(R2.maxHp, R2.hp);
        syncArmorLayers(R2);
        persist(R2);
        syncArmorChange(R2);
      }
      force((v) => v + 1);
    };
    const toggleShirt = () => {
      /* v2.3.1070: see note above -- master setShirt() drives the renderer,
         setEquip() mirrors into the gear store. */
      const nv = shirtId !== 'none' ? 'none' : 'tshirt';
      setShirtWorn(nv !== 'none');
      setEquip('shirt', nv);
      force((v) => v + 1);
    };
    const armorOn = !!(R2 && R2.armor); /* v2.3.1703: the stat piece, not the layer */
    const shirtOn = shirtId !== 'none';
    /* v2.3.1232: Lantern Slate layer row — 44pt action row; equipped =
       occupied-slot surface + 1px brass edge; Equip = brass primary,
       Unequip = destructive, disabled = raised + #687575. */
    const layerRow = (key, iconSrc, name, sub, on, canEquip, onToggle) => (
      <div key={key} style={{
        display: 'flex', alignItems: 'center', gap: 6, minHeight: 44,
        padding: '5px 6px', borderRadius: 8,
        background: on ? '#243137' : '#19252A',
        border: `1px solid ${on ? '#D8A85F' : 'rgba(238, 242, 235, .14)'}`,
      }}>
        <img src={iconSrc} alt={name} draggable={false}
          style={{ width: 24, height: 24, imageRendering: 'pixelated',
            filter: on ? 'none' : 'grayscale(1) brightness(.6)', userSelect: 'none' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: on ? '#F7F2E7' : '#B9C1BF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
          <div style={{ fontSize: 11, color: '#96A2A0' }}>{sub}</div>{/* v2.3.1239: 10px font floor (was 9) */}
        </div>
        <button type="button"
          onPointerUp={(e) => { e.stopPropagation(); if (on || canEquip) onToggle(); }}
          disabled={!on && !canEquip}
          style={{
            minHeight: 44, padding: '4px 10px', fontSize: 11, fontWeight: 700, borderRadius: 11,
            border: on ? '1px solid #C7655F' : (canEquip ? 'none' : '1px solid rgba(238, 242, 235, .14)'),
            background: on ? '#7C3431' : (canEquip ? '#D8A85F' : '#2B3940'),
            color: on ? '#FFF1EE' : (canEquip ? '#20170D' : '#687575'),
            fontFamily: 'inherit',
            cursor: (on || canEquip) ? 'pointer' : 'default',
            WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
          }}>{say(SAY, on ? 'itemDetail.unequip' : 'itemDetail.equip')}</button>
      </div>
    );
    return (
      <div onPointerDown={() => itemDetailBus.close()}
        className="bt-noselect"
        style={{ position: 'fixed', inset: 0, background: 'transparent', zIndex: 50, pointerEvents: 'auto' }}>
        <div ref={cardRef} onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            left: pos ? pos.left : -9999,
            top: pos ? pos.top : -9999,
            width: 200,
            background: '#2B3940',
            border: '1px solid rgba(238, 242, 235, 0.14)',
            borderRadius: 10,
            padding: 8,
            fontFamily: 'Source Sans 3, sans-serif',
            boxShadow: '0 14px 30px rgba(4,7,9,.38)',
          }}>
          {/* v2.3.1232: 11/600 uppercase section header */}
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#96A2A0', marginBottom: 5 }}>
            {say(SAY, 'itemDetail.chestLayers')}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {/* v2.3.1758: the metal of whichever piece this row is about —
                the worn one, or the one waiting in the bag. */}
            {layerRow('armor', armorIconFor('chest', (armorOn ? R2.armor : stashedChest) && (armorOn ? R2.armor : stashedChest).mat),
              armorOn ? ((R2.armor && R2.armor.name) || say(SAY, 'itemDetail.armor')) : (stashedChest ? (stashedChest.name || say(SAY, 'itemDetail.armor')) : say(SAY, 'itemDetail.noChest')),
              say(SAY, 'itemDetail.armorTop'), armorOn, !!stashedChest, toggleArmor)}
            {layerRow('shirt', '/icons/items/cloth-shirt.webp',
              say(SAY, 'itemDetail.shirt'), say(SAY, 'itemDetail.shirtUnder'), shirtOn, true, toggleShirt)}
          </div>
        </div>
      </div>
    );
  }

  /* v2.3.1016: LEGS picker — mirrors the chest-layers popup but single-layer,
     so legs can be equipped/unequipped straight from the loadout cell, even
     when empty.  Equip pulls the unequipped greaves back from the bag if it's
     there, else equips the catalog default so the button always works. */
  if (target && target.kind === 'legsArmor') {
    const S2 = getState();
    const R2 = S2 && S2.rpg;
    /* v2.3.1703: the legs twin of the chest row above — and the one the
       owner actually hit ("when you equip iron greaves it doesn't show on
       your character").  This button used to toggle the cosmetic greaves
       layer and had a final `else setEquip('legs','steelgreaves')` branch
       that painted steel plate onto a character wearing nothing at all, so
       the cell and the stats disagreed in BOTH directions.  It moves
       R.legsArmor now, and the art follows the piece. */
    const stashedLegs = R2 && R2.legsStash && R2.legsStash[0];
    const on = !!(R2 && R2.legsArmor);
    const toggleLegs = () => {
      if (!R2) return;
      if (on) {
        unequipLegsDirect();
      } else if (stashedLegs) {
        R2.legsStash.splice(0, 1);
        R2.legsArmor = stashedLegs;
        recalcDerived(R2);
        R2.hp = Math.min(R2.maxHp, R2.hp);
        syncArmorLayers(R2);
        persist(R2);
        syncArmorChange(R2, { legs: true });
      }
      force((v) => v + 1);
    };
    return (
      <div onPointerDown={() => itemDetailBus.close()}
        className="bt-noselect"
        style={{ position: 'fixed', inset: 0, background: 'transparent', zIndex: 50, pointerEvents: 'auto' }}>
        <div ref={cardRef} onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            left: pos ? pos.left : -9999,
            top: pos ? pos.top : -9999,
            width: 200,
            background: '#2B3940',
            border: '1px solid rgba(238, 242, 235, 0.14)',
            borderRadius: 10,
            padding: 8,
            fontFamily: 'Source Sans 3, sans-serif',
            boxShadow: '0 14px 30px rgba(4,7,9,.38)',
          }}>
          {/* v2.3.1232: 11/600 uppercase section header */}
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#96A2A0', marginBottom: 5 }}>
            {say(SAY, 'itemDetail.legsTitle')}
          </div>
          {/* v2.3.1232: same Lantern row language as the chest-layers picker —
              44pt action row, brass Equip / destructive Unequip. */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6, minHeight: 44,
            padding: '5px 6px', borderRadius: 8,
            background: on ? '#243137' : '#19252A',
            border: `1px solid ${on ? '#D8A85F' : 'rgba(238, 242, 235, .14)'}`,
          }}>
            <img src={armorIconFor('legs', (on ? (R2 && R2.legsArmor) : stashedLegs) && (on ? (R2 && R2.legsArmor) : stashedLegs).mat)} alt={say(SAY, 'itemDetail.greaves')} draggable={false} /* v2.3.1758 */
              style={{ width: 24, height: 24, imageRendering: 'pixelated',
                filter: on ? 'none' : 'grayscale(1) brightness(.6)', userSelect: 'none' }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: on ? '#F7F2E7' : '#B9C1BF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{on ? ((R2 && R2.legsArmor && R2.legsArmor.name) || say(SAY, 'itemDetail.greaves')) : (stashedLegs ? (stashedLegs.name || say(SAY, 'itemDetail.greaves')) : say(SAY, 'itemDetail.noGreaves'))}</div>
              <div style={{ fontSize: 11, color: '#96A2A0' }}>{say(SAY, 'itemDetail.armorLegs')}</div>{/* v2.3.1239: 10px font floor (was 9) */}
            </div>
            <button type="button"
              onPointerUp={(e) => { e.stopPropagation(); toggleLegs(); }}
              style={{
                minHeight: 44, padding: '4px 10px', fontSize: 11, fontWeight: 700, borderRadius: 11,
                border: on ? '1px solid #C7655F' : 'none',
                background: on ? '#7C3431' : '#D8A85F',
                color: on ? '#FFF1EE' : '#20170D',
                fontFamily: 'inherit',
                cursor: 'pointer',
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}>{say(SAY, on ? 'itemDetail.unequip' : 'itemDetail.equip')}</button>
          </div>
        </div>
      </div>
    );
  }

  /* v2.3.4012: a piece still a "?" gets its own card (game/revealBag.js) */
  const resolved = revealCardFor(target, resolveTarget(target), getState());
  if (!resolved) return null;
  const { lockKey, thumb, glyph, name, info, delta, desc, actions, sellWhy, dropWhy } = resolved;
  const locked = itemIsLocked(lockKey);
  /* v2.3.2815: the portrait lives the way the item does in the bag -- a potion
     sloshes, metal glints, a log lies still (bagLife.js) */
  const cardLife = target.kind === 'inventory'
    ? lifeKindFor(target.key, classify(target.key))
    : ((target.gearId === 'tshirt' || (target.gear && target.gear.gearId === 'tshirt')) ? null : 'glint');

  /* ═══ v2.3.4151: THE BUTTONS RUN FROM THE ONE LIST ═══
     Light, Eat, Open, Claim, Drink, the cape's Equip/Unequip, Equip and
     Unequip moved, bodies and notes unchanged, to itemActions.js (and the
     three equips to equipActions.js), where the Gear tab's middle panel runs
     the very same code.  This card keeps its own Sell and Drop sheets; the
     list's sell and drop entries open them. */
  const actionList = itemActionList(target, resolved).filter((x) => x.id !== 'lock');
  const runAction = (id) => runItemAction(id, target, resolved, {
    close: () => itemDetailBus.close(),
    sell: () => { setSellOpen(true); setSellErr(''); },
    drop: () => { setDropOpen(true); setSellOpen(false); },
  });
  const onToggleLock = () => {
    if (locked) unlockItem(lockKey);
    else        lockItem(lockKey);
  };

  /* ═══ v2.3.2476: SELL IT IN THE AUCTION HOUSE ═══
     The bag is half of every shop in this game already (shopBus v2.3.2059,
     tradeBagBus v2.3.2149); this is the same move for the store.

     NOTHING IS APPLIED HERE.  The worker takes the stack or the weapon out
     of ITS OWN copy of your bag and holds it in escrow -- what this sends
     only NAMES which one (an inventory key, or a stash index), because a
     client that hands over the item itself is a client that can hand over
     an item it does not have (handoff rule 16).  The bag redraws off the
     player_state echo that follows, never off a local splice: that is the
     difference between this and the self-credit hole the old Exchange had.

     The stash index is re-resolved against the LIVE stash right before it
     is sent, for the reason v2.3.2341 records on the Equip button -- a
     player_state echo can replace the array under a card that is already
     open, and the index that was right when the card was built would then
     list a different weapon. */
  const sellMax = (target && target.kind === 'inventory')
    ? Math.max(1, Math.floor(target.count || 1)) : 1;
  /* ═══ v2.3.3473: DROP ═══
     The worker takes it out of ITS bag and lays the pile (itemdrop.js); the
     bag here moves on the player_state that comes back, and a refusal is said
     over your head (game/itemDrop.js).  So nothing is taken out of the bag
     here, and the card closes at once: the answer is on the ground, not in
     the card. */
  const dropN = Math.max(1, Math.min(sellMax, Math.floor(Number(dropQty)) || 1));
  const onDropConfirm = () => {
    if (dropInFlight.current) return;
    const S4 = getState();
    if (offlineRefused(S4)) return;   /* "Reconnecting…", nothing sent */
    if (!sendItemDrop(S4, target.key, dropN)) return;
    dropInFlight.current = true;
    itemDetailBus.close();
  };
  const onSellConfirm = async () => {
    if (sellInFlight.current) return;   /* v2.3.2507: one tap, one listing */
    const price = Math.floor(Number(sellPrice) || 0);
    if (!(price >= 1)) { setSellErr(say(SAY, 'itemDetail.noPrice')); return; }
    let body;
    /* ═══ v2.3.2531: A GEAR PIECE IS NAMED, NOT INDEXED ═══
       The weapon branch below sends an index because `weaponStash` is the
       WORKER's list and this client mirrors it off the echo.  The gear
       stashes are not that yet: the client is still the authority for its
       own (gear-stash.md, "What this does NOT solve") and the worker's
       copy is a snapshot in its own order, so an index would name a
       different piece on its side.  So the piece's identifying fields go
       up as a selector, the worker derives the lookup key with its own
       signature function, and our index rides along only as a tie-break
       between two identical pieces -- believed only if the worker's own
       entry there agrees.

       `sel` is NEVER the goods.  What is escrowed is the worker's own
       object (handoff rule 16); everything here is only a way of saying
       WHICH one.  Nothing is applied locally BEFORE the answer comes
       back, so a Sell that is refused leaves the bag exactly as it was;
       on success the piece is spliced out below. */
    const gearSell = GEAR_SELL.get(target.kind);
    if (gearSell) {
      const g = gearSell;
      const piece = target[g.prop];
      if (!piece) { setSellErr(say(SAY, 'itemDetail.pieceMoved')); return; }
      /* v2.3.2551: refuse locally for the two answers we can be SURE of,
         so an outfit layer or a pre-receipts plate never travels only to
         come back refused.  The worker checks this again and is the truth
         -- this is the same posture as the price check above. */
      const pre = gearSellCheck(g.field, piece);
      if (!pre.ok) { setSellErr(pre.text); return; }
      /* ═══ v2.3.2551: NAME IT BY ITS ID WHEN THE WORKER UNDERSTANDS ONE ═══
         An id finds the worker's receipt directly -- including for a piece
         its own stash snapshot has not adopted yet, which a selector
         cannot find at all.  Against a worker that has not advertised
         `storeGearRef` the selector below still goes up and is resolved
         against its own list exactly as it always was; a `gid` sent to
         that worker would simply be an unknown field and the request would
         come back "Invalid item" (storeApi.js).  The id is not a secret
         and not a claim: it is only usable by the player whose receipt
         book holds it, and the worker rebuilds the piece from ITS copy. */
      const gid = storeGearRefEnabled() ? gearSellGid(piece) : null;
      body = gid
        ? { kind: 'gear', field: g.field, gid, price }
        : { kind: 'gear', field: g.field, sel: piece, hint: target.index || 0, price };
    } else if (target.kind === 'stashWeapon') {
      const S2 = getState();
      const stash = (S2 && S2.rpg && S2.rpg.weaponStash) || [];
      const idx = resolveStashIdx(stash, target.wpn, target.index);
      if (idx < 0) { setSellErr(say(SAY, 'itemDetail.weaponMoved')); return; }
      body = { kind: 'weapon', stashIndex: idx, price };
    } else {
      const qty = Math.max(1, Math.min(sellMax, Math.floor(Number(sellQty) || 1)));
      body = { kind: 'item', invKey: target.key, qty, price };
    }
    /* v2.3.4442: the same item reopened on a fresh card while its listing
       answer is still out: the card's own lock was reset by the reopen, the
       item's is not.  Send nothing; say "not sure" as the timed-out card does. */
    const lockKey = sellLockKey(body);
    if (!claimSell(lockKey, Date.now())) { setSellErr(deskWords(STORE_UNSURE_WORDS)); return; }
    sellInFlight.current = true;
    setSellBusy(true); setSellErr('');
    const sentCard = sellCard.current;
    const r = await storeList(body);
    releaseSell(lockKey);   /* v2.3.4442: answered (or not sure): the item is free */
    /* v2.3.4412: no answer is "not sure", never "no": the card STAYS LOCKED
       (the worker may have taken it, and a second tap would list it twice --
       the v2.3.2507 double listing).  An answer for a card that is no longer
       open touches no card: only its own item's bag entry, below. */
    const ans = cardAnswer(r, sentCard, sellCard.current);
    if (ans.kind === 'unsure') {
      if (ans.mine) setSellErr(deskWords(STORE_UNSURE_WORDS));
      return;
    }
    if (ans.mine) {
      sellInFlight.current = false;
      setSellBusy(false);
    }
    if (r && r.ok) {
      /* ═══ v2.3.2532: THE BAG STOPS SHOWING WHAT YOU NO LONGER OWN ═══
         v2.3.2531 closed the popup and left the piece on its card, on
         the strength of a comment saying the bag redraws off the
         player_state echo.  It does not -- this client has never read
         the gear stashes off that echo (gear-stash.md, "M3's first
         problem", still open) -- so a listed plate stayed in the bag,
         stayed in localStorage, and tapping Equip on it made the worker
         accept it through stats_update while the buyer held the escrowed
         one.  The real fix is reading the echo; this is the smaller one
         that stops the bleeding.  Only ever on `ok`: the worker took
         nothing when it refuses, so neither do we. */
      if (gearSell) {
        const S3 = getState();
        const R3 = S3 && S3.rpg;
        if (R3 && removeGearLocal(R3, gearSell.field, target[gearSell.prop], target.index)) persist(R3);
      }
      if (!ans.mine) return;   /* v2.3.4412: another card is open now: leave it be */
      cue('marketList');   /* v2.3.3343: the thing handed to the auction house is heard (the popup closed in silence; SOUND-GAPS) */
      itemDetailBus.close();
    } else if (ans.mine) {
      /* v2.3.2551: the worker answers a gear refusal with a STABLE reason
         string as well as a sentence.  Prefer this browser's own wording
         for a reason it knows, so the four cards say the same thing before
         and after a tap; fall back to the worker's sentence when it is
         newer than we are and knows a reason we do not. */
      const why = (r && r.reason) ? gearSellReasonText(r.reason) : '';
      setSellErr(why || (r && r.error) || say(SAY, 'itemDetail.storeRefused'));
    }
  };
  /* v2.3.2637: closing a window, which is the owner's other ui-close case.
     One definition, used by the backdrop tap and the X alike. */
  const onClose = () => {
    BT_AUDIO.uiTick('ui-close', 0.5);
    itemDetailBus.close();
  };

  /* ═══ v2.3.7340: THE CARD'S PARTS, NAMED ONCE ═══
     The same parts make the card as it was (`?shell=0`, the return at the
     end) and the card in the window shell (the return before it).  `big`:
     in the shell a field and a stepper are the 44 px touch floor (the
     review: "Use a 44 px field and 44 px buttons"); as it was, 36. */
  const big = shellActive;
  const step = big ? { ...stepStyle, width: SHELL.ACTION_MIN, minHeight: SHELL.ACTION_MIN } : stepStyle;
  /* v2.3.7340 (the audit of PR 1): the right slot (`b`, what to do) has
     something only with a sheet open or a greyed Sell or Drop's reason; with
     nothing there the card stays stacked beside its tile, even sideways (the
     axe's plain card was 540 x 246, nothing right of its picture) */
  const slotB = !!((actions.drop && dropOpen) || (actions.sell && sellOpen)
    || (actions.sell && !sellOpen && !!sellWhy) || (actions.drop && !sellOpen && !dropOpen && !!dropWhy));
  const shellModeNow = big ? shellMode({ w: shell.w, h: shell.h, typing: typer.typing, touch: shell.touch, split: slotB }) : 'stacked';
  shellModeRef.current = shellModeNow;
  /* sideways the picture is 64 px and the stat line 11 px (the review's card
     is about 540 x 210: the left column runs beside the footer, windowShell.css) */
  const cols = shellModeNow === 'columns';
  const artPx = cols ? 64 : 80;
  /* ═══ v2.3.2476: THE ANCHOR IS A HEADER ICON NOW ═══
      It used to be a full-width button in the action row, sitting
      among Equip / Eat / Sell as if it were the same kind of thing.
      It is not: anchoring only pins the item to the top-left of your
      own bag (inventoryLocks.js, an in-memory sort key) -- it moves
      nothing, costs nothing and tells nobody.  Demoted to a 26px chip
      in the card's own header, the pattern the loadout card's close
      chip already uses, so the action row is left for actions that
      actually do something.  Same toggle, same state; the ⚓ badge on
      the portrait below still says when it is on. */
  /* v2.3.3481: the 2026-10-19 UI review -- a 26 px chip is under the
      44 px touch floor.  .bt-card-pin (game.css) grows the PRESS to
      44 x 44 with an invisible ::before, inside the card's 10 px
      padding and clear of the portrait well, so it looks the same. */
  const pinChip = (
    <button type="button" className="bt-card-pin"
      aria-label={say(SAY, locked ? 'itemDetail.unpin' : 'itemDetail.pin')}
      title={say(SAY, locked ? 'itemDetail.unpin' : 'itemDetail.pin')}
      onPointerUp={(e) => { e.stopPropagation(); onToggleLock(); }}
      style={{
        position: 'relative',   /* v2.3.3481: holds the ::before tap ring */
        flex: '0 0 auto', width: 26, height: 26, lineHeight: '24px', textAlign: 'center', padding: 0,
        fontSize: 13, borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit',
        border: '1px solid ' + (locked ? '#F0C878' : 'rgba(238, 242, 235, .14)'),
        background: locked ? 'rgba(216,170,88,.15)' : 'linear-gradient(180deg, #304047 0%, #2B3940 100%)',
        color: locked ? '#F0C878' : '#B9C1BF',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}>⚓</button>
  );
  const portrait = (
    <div style={{ position: 'relative', width: artPx, height: artPx, alignSelf: 'center', ...(big ? { flex: 'none' } : null) }}>
      {/* v2.3.1232: portrait sits in a recessed well (#121B20, slot radius) */}
      {/* v2.3.2815: the portrait PRESENTS the item when the card opens
          (.bt-card-art, game.css) and then lives as it does in the bag --
          the scheduler in bagLife.js gives the open card half its turns.
          data-bag-key makes this well a "tile" for that CSS; 'card' is
          no bag entry's key, so nothing else ever finds it by key. */}
      <div data-bag-key="card" style={{
        position: 'relative',
        width: '100%', height: '100%',
        background: '#121B20',
        border: '1px solid ' + COL.divider,
        borderRadius: 8,
        boxShadow: 'inset 0 2px 4px rgba(0,0,0,.44), inset 0 1px 0 rgba(255,255,255,.035)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 40,
      }}>
        {thumb
          ? <img src={thumb} alt={name} draggable={false} className="bt-bag-art bt-card-art" data-life={cardLife || undefined}
              style={{ width: '94%', height: '94%', objectFit: 'contain', imageRendering: 'auto', /* v2.3.4222: the new item art fills the slot */
                /* v2.3.4012: a "?" is its silhouette, as in the reveal (RevealOverlay) */
                ...(resolved.unrevealed ? { filter: 'brightness(0) opacity(.55)' } : null) }} />
          : <span className="bt-bag-art bt-card-art" data-life={cardLife || undefined} style={{ display: 'inline-block' }}>{glyph}</span>}
        {resolved.unrevealed && <UnrevealedMark size={40} />}
        <span className="bt-bag-fx" aria-hidden="true" />
      </div>
      {locked && (
        /* v2.3.1070: ⚓ anchor glyph replaces the old "L" -- an anchored
           item stays pinned to the bag instead of scrolling off. */
        <div style={{
          position: 'absolute', top: 2, right: 2,
          width: 18, height: 18,
          background: 'rgba(9, 14, 17, 0.85)',
          border: '1px solid #F0C878', /* v2.3.1232: focus ring token (was legacy #f5c542) */
          borderRadius: 4,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 12, lineHeight: 1,
        }}>⚓</div>
      )}
    </div>
  );
  /* v2.3.1232: stat line lives in a recessed well-soft cell, tabular numerals */
  const infoEl = info ? (
    <div style={{
      fontSize: cols ? 11 : 12, color: resolved.infoColor || COL.text, fontVariantNumeric: 'tabular-nums',   /* v2.3.4012: a "?"'s "Rare or better" in the rare blue */
      textAlign: 'center',
      padding: cols ? '3px 4px' : '5px 0', ...(cols ? { lineHeight: 1.3 } : null),
      background: '#19252A',
      border: '1px solid ' + COL.divider,
      boxShadow: 'inset 0 2px 4px rgba(0,0,0,.44), inset 0 1px 0 rgba(255,255,255,.035)',
      borderRadius: 8,
    }}>{info}</div>
  ) : null;
  /* v2.3.1313 (round-8 §8): comparison vs equipped — green
      upgrade / red downgrade / muted tie.  Only stash cards set
      it (no counterpart -> no line). */
  const deltaEl = delta ? (
    <div style={{
      fontSize: 12, fontWeight: 700, fontVariantNumeric: 'tabular-nums',
      textAlign: 'center',
      /* Palette tokens: xp green for gains, danger red for losses
         (no off-palette colors — v2.3.1235 correction-pass rule). */
      color: delta.tone > 0 ? COL.xp : delta.tone < 0 ? COL.danger : COL.muted,
    }}>{delta.text}</div>
  ) : null;
  /* v2.3.1232: category caption — 10/600 uppercase metadata
      (v2.3.3130: data-item-caption, read by mp-meals) */
  const descEl = desc ? (
    <div data-item-caption={desc} style={{
      fontSize: 11, fontWeight: 600, color: COL.muted,
      textTransform: 'uppercase', letterSpacing: '0.08em',
      textAlign: 'center',
    }}>{desc}</div>
  ) : null;
  /* v2.3.4151: one list (itemActions.js), the Gear tab's too.  Sell and
      Drop hide while either sheet is open; a greyed one keeps its
      button and says why below (v2.3.2551, v2.3.3473). */
  const actionButtons = actionList.map((x) => {
    if ((x.id === 'sell' || x.id === 'drop') && (sellOpen || dropOpen)) return null;
    if (x.off) {
      return <button key={x.id} disabled aria-disabled="true" {...(x.attrs || {})}
        className={buttonClass(x.tone)} style={{ ...buttonStyle(x.tone), opacity: 0.45 }}>{x.label}</button>;
    }
    return <button key={x.id} onClick={() => runAction(x.id)} {...(x.attrs || {})}
      className={buttonClass(x.tone)} style={buttonStyle(x.tone)}>{x.label}</button>;
  });
  const sellWhyEl = actions.sell && !sellOpen && !!sellWhy ? (
    <div style={{ marginTop: 2, fontSize: 11, fontWeight: 600, color: COL.muted, lineHeight: 1.4, textAlign: 'center' }}>
      {sellWhy}
    </div>
  ) : null;
  const dropWhyEl = actions.drop && !sellOpen && !dropOpen && !!dropWhy ? (
    <div data-item-drop-why="" style={{ marginTop: 2, fontSize: 11, fontWeight: 600, color: COL.muted, lineHeight: 1.4, textAlign: 'center' }}>
      {dropWhy}
    </div>
  ) : null;
  /* ═══ v2.3.3473: THE DROP SHEET ═══
      How many (a stack), what happens to it, and the drop.  The owner:
      "After about a minute they become visible to other players. After
      2 minutes it begins flashing and disappears". */
  const dropShown = actions.drop && dropOpen;
  const sheetTitle = (words) => (
    <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em', color: COL.muted }}>
      {words}
    </div>
  );
  /* v2.3.7340 (the audit): the two sheets' how-many rows, made once.  In the
     shell "All" is the 44 px floor too (it was 31 x 44), and the row wraps as
     two whole pieces -- the words, then the steppers at the right -- where the
     218 px stacked column has no room for both ("How many" broke in two);
     sideways the left column (47%, windowShell.css) holds it on one line. */
  const qtyRow = (n, setQ, marks) => {
    const m = marks || {};
    const steppers = [
      <button key="less" type="button" {...(m.less || {})} onClick={() => setQ((q) => Math.max(1, (Math.floor(Number(q)) || 1) - 1))}
        style={step}>−</button>,
      <span key="n" {...(m.n || {})} style={{ minWidth: 34, textAlign: 'center', fontSize: 13, fontWeight: 700, color: '#F7F2E7', fontVariantNumeric: 'tabular-nums' }}>
        {n}
      </span>,
      <button key="more" type="button" {...(m.more || {})} onClick={() => setQ((q) => Math.min(sellMax, (Math.floor(Number(q)) || 1) + 1))}
        style={step}>+</button>,
      <button key="all" type="button" {...(m.all || {})} onClick={() => setQ(sellMax)}
        style={{ ...step, width: 'auto', padding: '0 8px', fontSize: 11, ...(big ? { minWidth: SHELL.ACTION_MIN } : null) }}>{say(SAY, 'itemDetail.all')}</button>,
    ];
    if (!big) {
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ flex: 1, fontSize: 12, color: COL.text }}>{say(SAY, 'itemDetail.howMany')}</span>
          {steppers}
        </div>
      );
    }
    return (
      <div data-qty-row="" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 6, rowGap: 4 }}>
        <span style={{ flex: '1 0 auto', fontSize: 12, color: COL.text, whiteSpace: 'nowrap' }}>{say(SAY, 'itemDetail.howMany')}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>{steppers}</span>
      </div>
    );
  };
  const dropQtyRow = sellMax > 1 ? qtyRow(dropN, setDropQty, {
    less: { 'data-drop-less': '' }, more: { 'data-drop-more': '' }, all: { 'data-drop-all': '' }, n: { 'data-drop-qty': dropN },
  }) : null;
  const dropRuleEl = (
    <div style={{ fontSize: 11, color: COL.muted, lineHeight: 1.4 }}>
      {say(SAY, 'itemDetail.dropRule')}
    </div>
  );
  const dropButtons = [
    <button key="drop" onClick={onDropConfirm} data-drop-confirm=""
      className={buttonClass('danger')} style={buttonStyle('danger')}>
      {dropN > 1 ? say(SAY, 'itemDetail.dropN', { n: dropN }) : say(SAY, 'itemDetail.dropIt')}
    </button>,
    <button key="back" onClick={() => setDropOpen(false)} className={buttonClass()} style={buttonStyle()}>{say(SAY, 'itemDetail.back')}</button>,
  ];
  /* ═══ v2.3.2476: THE PRICE SHEET ═══
      Your price, nobody else's -- the store has no suggested value and
      no floor beyond one gold, because the whole point of it is that
      the seller sets the price.  A stack asks how many as well, capped
      at what you are holding; the worker checks that again against its
      own copy, so a nudged number buys nothing. */
  const sellShown = actions.sell && sellOpen;
  const sellN = Math.max(1, Math.min(sellMax, Math.floor(Number(sellQty)) || 1));
  const sellQtyRow = sellMax > 1 ? qtyRow(sellN, setSellQty) : null;
  /* v2.3.7340: in the shell the field is the 44 px floor, reports its focus
     (the keyboard bar), and is marked to stay in the bar (data-shell-kbd) */
  const priceRow = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} {...(big ? { 'data-shell-kbd': '' } : null)}>
      <span style={{ flex: 1, fontSize: 12, color: COL.text }} {...(big ? { 'data-shell-kbd-label': '' } : null)}>{say(SAY, 'itemDetail.price')}</span>
      <input type="number" inputMode="numeric" value={sellPrice} placeholder="0"
        onChange={(e) => setSellPrice(e.target.value)}
        {...(big ? { onFocus: typer.onFocus, onBlur: typer.onBlur, 'data-sell-price': '', 'aria-label': say(SAY, 'itemDetail.price') } : null)}
        style={{
          width: big ? 96 : 84, minHeight: big ? SHELL.FIELD_MIN : 36, textAlign: 'right', padding: '0 7px',
          fontSize: big ? 16 : 13, fontWeight: 700, fontFamily: 'inherit', color: '#F7F2E7',   /* v2.3.7340: 16 px in the shell: iOS zooms the page into a smaller field */
          background: '#121B20', border: '1px solid rgba(238,242,235,.20)', borderRadius: 8,
        }} />
    </div>
  );
  const sellErrEl = sellErr ? <div style={{ fontSize: 11, fontWeight: 600, color: COL.danger }} {...(big ? { 'data-shell-kbd': '', 'data-sell-err': '' } : null)}>{sellErr}</div> : null;
  const sellRuleEl = (
    <div style={{ fontSize: 11, color: COL.muted, lineHeight: 1.4 }}>
      {say(SAY, 'itemDetail.sellRule')}
    </div>
  );
  const sellButtons = [
    <button key="put" onClick={onSellConfirm} disabled={sellBusy} {...(big ? { 'data-sell-put': '' } : null)}
      className={buttonClass('primary')} style={{ ...buttonStyle('primary'), opacity: sellBusy ? 0.5 : 1 }}>
      {say(SAY, sellBusy && !sellErr ? 'itemDetail.listing' : 'itemDetail.putUp')}
    </button>,
    /* v2.3.7340 (the audit's decision): Back clears the typed price -- it
       stayed in the field, so a "7", Back, Sell again put the caret before
       it and a "12" typed then listed the logs at 712 */
    <button key="back" onClick={() => { setSellOpen(false); setSellErr(''); setSellPrice(''); typer.reset(); }} {...(big ? { 'data-sell-back': '' } : null)}
      className={buttonClass()} style={buttonStyle()}>{say(SAY, 'itemDetail.back')}</button>,
  ];

  /* ═══ v2.3.7340: THE CARD IN THE SHELL ═══
     The header: the pin, the item's name, the ✕ (Esc).  `a`, what it is: the
     picture, its numbers, its caption (and, sideways, how many to sell or
     drop: the review's "art and quantity at left").  `b`, what to do: the
     sheet's price and terms, or why Sell or Drop is greyed.  The footer: the
     sheet's two actions, or the item's own (Equip, Eat, Sell, Drop...); the
     item's own come back with Back.  Typing the price on a touch screen, the
     bar: the name, the price, Put it up, Back (windowShell.css).  A tap on the
     world while typing puts the keyboard away and keeps the card; a tap
     inside never closes it. */
  if (shellActive) {
    const mode = shellModeNow;   /* v2.3.7340 (the audit): columns only with something on the right */
    const size = shellSize(mode, shell.w, shell.h, 240);
    const qtyLeft = mode === 'columns';
    const sheetQty = dropShown ? dropQtyRow : sellShown ? sellQtyRow : null;
    const a = (
      <>
        {portrait}
        {infoEl}
        {deltaEl}
        {descEl}
        {qtyLeft ? sheetQty : null}
      </>
    );
    const b = dropShown ? (
      <>
        <div data-drop-sheet="" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {sheetTitle(say(SAY, 'itemDetail.dropTitle'))}
          {qtyLeft ? null : dropQtyRow}
          {dropRuleEl}
        </div>
      </>
    ) : sellShown ? (
      <>
        {sheetTitle(say(SAY, 'itemDetail.sellTitle'))}
        {qtyLeft ? null : sellQtyRow}
        {priceRow}
        {sellErrEl}
        {sellRuleEl}
      </>
    ) : (
      <>
        {sellWhyEl}
        {dropWhyEl}
      </>
    );
    const foot = dropShown ? dropButtons : sellShown ? sellButtons : actionButtons.filter(Boolean);
    const onBackdrop = () => {
      if (mode === 'keyboard') {
        try { const ae = document.activeElement; if (ae && ae.blur) ae.blur(); } catch (e) { /* none */ }
        return;
      }
      onClose();
    };
    return (
      <div className="bt-noselect" onPointerDown={onBackdrop}
        style={{ position: 'fixed', inset: 0, background: 'transparent', zIndex: 50, pointerEvents: 'auto' }}>
        <WindowShell mode={mode} shellRef={cardRef}
          data-item-card=""   /* v2.3.3470: a test handle (mp-deskplace) */
          data-shell-card="item"
          title={name}
          lead={pinChip}
          onClose={onClose}
          closeLabel={say(SAY, 'itemDetail.closeAria')}
          a={a} b={b} foot={foot.length ? foot : null}
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            left: pos ? pos.left : -9999,
            top: pos ? pos.top : -9999,
            width: size.w,
            maxHeight: size.maxH == null ? undefined : size.maxH,
            background: '#2B3940',
            border: '1px solid ' + COL.border,
            borderRadius: 10,
            color: COL.text,
            fontFamily: 'Source Sans 3, sans-serif',
            boxShadow: '0 14px 30px rgba(4,7,9,.38)',
            opacity: pos ? 1 : 0,
            transition: 'opacity 140ms ease-out',
          }} />
      </div>
    );
  }

  /* v2.3.4151: v2.3.4012's Reveal and "Equip on a '?' reveals first" run
     from the one action list too (itemActions.js 'reveal' / 'equip') */
  return (
    <div
      className="bt-noselect"
      onPointerDown={onClose}
      style={{
        position: 'fixed', inset: 0,
        background: 'transparent',
        zIndex: 50,
        pointerEvents: 'auto',
      }}
    >
      <div
        ref={cardRef}
        data-item-card=""   /* v2.3.3470: a test handle (mp-deskplace) */
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: pos ? pos.left : -9999,
          top:  pos ? pos.top  : -9999,
          width: 240,
          maxHeight: '60vh',
          /* ═══ v2.3.2612: AND overflowY IS DELIBERATELY NOT SET ═══
             `overflowY: 'auto'` is the obvious partner to the re-placement
             above -- make the part past 60vh reachable instead of spilling --
             and it was written, measured, and taken back out, because it is a
             REGRESSION on this card.
             In landscape the card's own content is already taller than 60vh
             BEFORE the price sheet opens (60vh is 216px at 360x800 rotated).
             Today that content spills outside the card, which looks untidy and
             leaves every button on screen and tappable.  Clip it to a scroller
             and the action row goes below the card's visible box: measured at
             360-landscape, the Sell button then reported `coveredBy:
             DIV.bt-noselect` -- the backdrop -- so the tap landed on the
             backdrop and CLOSED the card.  That is the owner's exact
             complaint, manufactured by the fix for it.
             So the spill stays until this card is laid out to fit a short
             viewport, which is a different change.
             v2.3.7340: that change is the window shell (above): its actions
             are pinned OUTSIDE the scroller.  This is the card under
             `?shell=0`. */
          background: '#2B3940',
          border: '1px solid ' + COL.border,
          borderRadius: 10, /* v2.3.1232: card radius per Lantern Slate */
          padding: 10,
          display: 'flex', flexDirection: 'column', gap: 6,
          color: COL.text,
          fontFamily: 'Source Sans 3, sans-serif',
          boxShadow: '0 14px 30px rgba(4,7,9,.38)',
          opacity: pos ? 1 : 0,
          /* v2.3.2815: a quick fade rather than a pop.  Opacity only: the
             placement above measures this card, and a transform here would
             hand that measurement a scaled box. */
          transition: 'opacity 140ms ease-out',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, minHeight: 26 }}>
          <span style={{
            fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.12em',
            color: '#F0C878', opacity: locked ? 1 : 0,
          }}>{say(SAY, 'itemDetail.anchored')}</span>
          {pinChip}
        </div>

        {portrait}

        {/* v2.3.1232: item name 15/700 warm-white per Lantern Slate */}
        <div style={{
          fontSize: 15, fontWeight: 700, color: '#F7F2E7',
          textAlign: 'center',
          letterSpacing: '.02em',
        }}>{name}</div>

        {infoEl}
        {deltaEl}
        {descEl}

        <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
          {actionButtons}
          {/* v2.3.3407: Esc presses it, and on a computer it says so after its
              X (game/deskKeys.js; game.css [data-key]) */}
          <button onClick={onClose} className={buttonClass()} style={buttonStyle()}
            data-esc="" data-key="Esc" data-key-at="inline">{say(SAY, 'itemDetail.closeX')}</button>
        </div>

        {sellWhyEl}
        {dropWhyEl}

        {dropShown && (
          <div data-drop-sheet="" style={{
            marginTop: 6, padding: 8, borderRadius: 8,
            background: '#19252A', border: '1px solid ' + COL.divider,
            display: 'flex', flexDirection: 'column', gap: 6,
          }}>
            {sheetTitle(say(SAY, 'itemDetail.dropTitle'))}
            {dropQtyRow}
            {dropRuleEl}
            <div style={{ display: 'flex', gap: 6 }}>
              {dropButtons}
            </div>
          </div>
        )}

        {sellShown && (
          <div style={{
            marginTop: 6, padding: 8, borderRadius: 8,
            background: '#19252A', border: '1px solid ' + COL.divider,
            display: 'flex', flexDirection: 'column', gap: 6,
          }}>
            {sheetTitle(say(SAY, 'itemDetail.sellTitle'))}
            {sellQtyRow}
            {priceRow}
            {sellErrEl}
            {sellRuleEl}
            <div style={{ display: 'flex', gap: 6 }}>
              {sellButtons}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

function persist(R) {
  try { if (typeof window !== 'undefined') localStorage.setItem('bt_rpg', JSON.stringify(R)); } catch (e) {}
}

/* v2.3.1159: mirror weapon equip/unequip/slot changes to the worker.
   Every path in this popup used to mutate only S.rpg + localStorage —
   the server's ps.weapon/rangedWeapon/staffWeapon never heard about it,
   so an unequipped bow kept swinging server-side (_computeAttackDamage
   resolves from the SERVER slots) and the next player_state echo
   re-equipped it locally.  Local mutation stays as prediction (the
   InventoryPanel equip convention); the worker echo is authoritative.
   Gate on _serverMonsters like InventoryPanel — offline/legacy solo
   rendering has no worker to sync. */
/* ═══ v2.3.1687: THE GATE WAS `_serverMonsters`, WHICH IS FALSE IN TOWN ═══
   Owner: "Every time you turn in a quest it unequips all your weapons."
   It never unequipped anything — the equip had never reached the worker in
   the first place.  `_serverMonsters` means "this zone's monsters are
   server-driven" and is false in town (no monsters), and the character menu
   is a TOWN screen, so every equip / unequip / slot change made there was
   applied locally and sent nowhere.  Client and worker then disagreed
   silently until something made the worker restate the loadout — a quest
   turn-in does exactly that — and the client adopted the worker's empty
   slots.  The unequip was the two views finally being reconciled, with the
   client's side of the story never having been told.
   Same dead gate as the quest messages in v2.3.1684 (src/game/quests.js);
   gate on the CHANNEL, which is the only thing that was ever being asked. */
function syncWeaponSlot(msg) {
  /* v2.3.2638: the WEAPON half of the owner's equip sound goes out through
     here.  v2.3.2639 GATES IT BY MESSAGE TYPE, which 2638 did not: this
     function carries three kinds of message and four of its seven calls are
     `set_active_slot`, which is switching which weapon is in hand, not
     equipping anything.  Worse, ONE gesture sends two -- unequipping a ranged
     weapon sends unequip_request and then set_active_slot to drop the hand
     back to melee -- so the owner heard the sample twice, on top of itself.
     uiTick's window would collapse that anyway; the gate means the sound is
     also not simply WRONG on a slot switch. */
  if (msg && (msg.type === 'equip_request' || msg.type === 'unequip_request')) {
    BT_AUDIO.uiEquip();   /* v2.3.2659: gain + offset live in uiEquip, not here */
  }
  const S = getState();
  if (S && S.channel) {
    try { act(msg.type, msg.payload); } catch (e) {}   /* v2.3.5191: through the action door (actions.js) */
  }
}

/* v2.3.4151: sameWeapon and resolveStashIdx (v2.3.2341, "find a bag weapon
   after the array was replaced under it") moved to equipActions.js with the
   equips that use them. */


/* ═══ GAME SYSTEMS — Bulk extracted from index.html lines 2886-9050 ═══ */
/* This file contains: blacksmithing, woodworking, reforge/harden, pets,  */
/* furniture, clans, arena, guilds, diving, minigames, masks, stats,      */
/* map generation, RPG system, status effects, collision, encyclopedia,   */
/* marketplace, audio engine, NPC quests, and more.                       */
/* TODO: Further decompose into smaller modules as needed.                */

import { TILE } from './constants.js';
import { makeArmorForge } from './forgeMaterials.js';
import { ZONES } from './zones.js';
import { ELEMENTS } from './elements.js';
import { TOWN_BUILDINGS } from './buildings.js';
import { WHEEL_BUILDING_DOORS } from './wheelBuildingDoors.js'; /* v2.3.3032: the Wheel's doors count for the quests that need one */
/* v2.3.1972: the props ARE the doors — see questReachable below.  worldProps
   imports nothing, so this cannot make a cycle. */
import { WORLD_PROPS, propsForZone } from './worldProps.js';
import { TOWN_EXITS } from './effects.js';
/* v2.3.1189: DEPTH_TIERS…skillXpRequired were eslint-grandfathered
   globals (resolved via BroTown's Object.assign(globalThis, DATA) at
   runtime — latent ReferenceErrors under plain node / before boot).
   Now imported from where they live; the eslint LEGACY DEBT block for
   this file is gone. */
import { AMULET_TIERS, SALVAGE_RETURN_RATE, DEPTH_TIERS, ZONE_RESOURCES, getAmuletBonus, getShieldBonus, getShieldStats, skillXpRequired } from './items.js';
import { FISHING_TIERS, GATHER_NODE_HP, harvestBaseXp, gatherReqLvl } from './lifeSkills.js';   /* GATHER_NODE_HP, harvestBaseXp v2.3.3251 */
import { xpDecayMult, xpAfterDecay, xpDecayOn } from './xpDecay.js';   /* v2.3.3251 */
import { applyZoneVariant, hitShapeOf, variantForArchetype } from './monsterVariants.js';
/* v2.3.1660: the trained-skill combat rebuild's client mirror — every
   prog3Live(rpg) branch below keeps its legacy body for old workers
   (rule 19) and for any blob the v10 respec fail-opened on. */
/* v2.3.2212: mirrors server/src/combat.js CRIT_ANCHOR_MULT -- a crit pays
   at least this many times the top of the weapon's range.  The reasoning
   (and why anticheat does not move) lives on the SERVER copy, which is the
   source of truth. */
export const CRIT_ANCHOR_MULT = 2;

import {
  PROG3, prog3Live, prog3CharLevel, prog3SkillLevel, prog3Pts,
  prog3AtkPts, prog3CatFor, prog3DodgePct, prog3CritPct, prog3CritFlat,
  prog3CritMult, /* v2.3.2199: percent critDmg */
  prog3RangeMult, prog3SpecialMult, /* v2.3.2592: reach + special, client-consumed */
  prog3DmgTerm,
  prog3PowerMult, prog3AspdCut, /* v2.3.2680: Power is a multiplier; Speed reads the curve */
  prog3ElemPower, isProg3ElemEnabled, /* v2.3.2512: elem per weapon; max mana as a stat */
  legacyStaminaMult, prog3ManaPointWeight, statPartner, prog3RangedBasePx, /* v2.3.2662: the retired level-10 stamina rung, old workers only; v2.3.6984: a Max Mana point on the mana ladder (caps.manaRung); v2.3.6985: the bars' partners (partners.js, passed on by prog3.js); v2.3.6986: the bow's and staff's reach as this worker flies it (caps.shortRanged) */
} from './prog3.js';
/* v2.3.2662: staminaMilestoneMult left this import with the milestone
   ladder; the old-worker prediction is legacyStaminaMult (imported above). */
import { blocksAt } from './abilities.js';
import { raceLosses } from './raceTally.js';   /* v2.3.3583: Lil Bro's line after he beats you (lilBroRaceLine) */
/* v2.3.3260: one formula for every fight -- the bar, a monster's hit, the specials */
import { healthAt, monsterHitK, specialMultFor, isOneFormulaEnabled, isGearOnLevel } from './oneFormula.js';   /* v2.3.3544: + gear on level */

/* v2.3.1186: pure-display exports (BT_AUDIO, BT_ACHIEVEMENTS, MASKS,
   tile colors, generateZoneMap, emote/NPC tables) moved to
   gameDisplay.js and re-exported here so importers are untouched.
   This file now holds the ECONOMY MIRROR — the tables
   server/test/mirror-audit.test.mjs pins against server/src/data.js —
   plus game-logic helpers.  Keep display-only additions in
   gameDisplay.js so drift-sensitive diffs stay reviewable. */
export * from './gameDisplay.js';

/* ── Babel helper polyfills (from pre-transpiled source) ── */
function _slicedToArray(r, e) { if (Array.isArray(r)) return r; if (Symbol.iterator in Object(r)) { const a = []; let f = true; const t = r[Symbol.iterator](); for (let n; !(f = (n = t.next()).done) && (a.push(n.value), a.length !== e); f = true); return a; } }
function _toConsumableArray(r) { return Array.isArray(r) ? [...r] : Array.from(r); }
function _defineProperty(e, r, t) { return (r in e) ? Object.defineProperty(e, r, { value: t, enumerable: true, configurable: true, writable: true }) : e[r] = t, e; }

/* Calculate salvage returns for an amulet */
export function getAmuletSalvageReturns(amulet) {
  if (!amulet) return null;
  if (amulet.gem) return null; /* must extract gem first */
  var tier = AMULET_TIERS[amulet.tier];
  if (!tier) return null;
  var barReturn = Math.max(1, Math.floor(tier.bars * SALVAGE_RETURN_RATE));
  var goldReturn = Math.max(1, Math.floor(tier.goldCost * SALVAGE_RETURN_RATE));
  return [{
    key: '_goldBars',
    label: 'gold bars',
    qty: barReturn,
    type: 'goldBars'
  }, {
    key: '_gold',
    label: 'gold',
    qty: goldReturn,
    type: 'gold'
  }];
}

/* Blacksmithing tiers — one new material every 5 levels */
/* Equipment gated by Tier 1 stat: Greatsword=Power, Sword=Agility. statReq = tierIndex × 5 */
/* minLvl = crafting skill level needed. statReq = Tier 1 stat needed to EQUIP. */
/* All tiers have gem slots — gems gated by life skill progression, not material tier */
/* color = material display color for UI and sprite tinting */
/* Each tier spans 5 levels (20 tiers × 5 levels = level 1–100) */
export const BLACKSMITH_TIERS = {
  wood: {
    minLvl: 1,
    label: 'Wood',
    slots: 1,
    oreName: 'wood',
    /* v2.3.2123: mirrors server/src/data.js BLACKSMITH_TIERS.wood — the first
       melee tier is a WOODEN weapon and consumes wood_pine_log, the log the
       first tree drops.  Without this the key resolves to `ore_wood_ore`,
       which nothing produces, and the tier reads "Wood 0/3" with a bag full of
       logs (Alix's demo screenshot).  Same bug v2.3.1763 fixed for the
       woodworking bench and left live here. */
    wood: 'pine_log',
    oreCost: 3,
    goldCost: 8,
    tierMult: 1.00,
    statReq: 0,
    /* v2.3.3524: the owner's playtest notes -- "'wood greatsword' is not an
       actual weapon in the game.  Make the beginning weapon a copper
       greatsword".  Not forged against caps.forgeladder (data/forgeLadder.js,
       the Forge tab starts at copper); the row stays for the starter Pine
       Shield, old wooden weapons and every tier index after it.  Mirrors
       server/src/data.js BLACKSMITH_TIERS.wood (mirror-audit). */
    forge: false,
    color: '#6b4226',
    desc: 'Deep earthy brown, rough but workable'
  },
  /* v2.3.3141: copper, iron and black steel are forged from FOUR of their
     bars (the owner: "chest, legs, and sword each take 4 bars to make"), and
     pay the armour forge's XP for them.  Mirrors server/src/data.js
     BLACKSMITH_TIERS (mirror-audit); the worker settles, this draws the
     Forge tab's cost chip. */
  /* v2.3.3524: the forge's Smithing levels -- the owner: "Copper 1, iron 5,
     black steel 10 for smithing lvl req", every tier after five more (titanium
     15 ... worldbreaker 90; each was 6 more).  The levels before
     (`forgeladder: false`, or an older worker) are data/forgeLadder.js's
     FORGE_LADDER.OLD_LEVELS; from titanium on the old minLvl x 5 is pinned as
     `xp` so no tier's pay moves.  Mirrors server/src/data.js (mirror-audit). */
  /* v2.3.3525: and FIVE bars a piece, the XP with them (1,000 / 1,500 /
     2,000) -- as a bow or a staff takes five hardened wood, the owner's "It
     should mirror the cost of making armor" (server/src/data.js, the five-bar
     note). */
  copper: {
    minLvl: 1,
    label: 'Copper',
    slots: 1,
    oreName: 'copper',
    bar: 'bar_copper',
    bars: 5,
    xp: 1000,
    goldCost: 20,
    tierMult: 1.12,
    statReq: 10,
    color: '#c87533',
    desc: 'Warm reddish-orange'
  },
  iron: {
    minLvl: 5,
    label: 'Iron',
    slots: 1,
    oreName: 'iron',
    bar: 'bar_iron',
    bars: 5,
    xp: 1500,
    goldCost: 35,
    tierMult: 1.25,
    statReq: 20,
    color: '#8a8a8a',
    desc: 'Dull metallic gray'
  },
  /* v2.3.3012 (owner: "let's plan on 'black steel' in like level 10+ areas and
     have its own ore to mine"): the tier after iron is BLACK STEEL, made from
     the black steel ore the Wheel's levels 11-20 grow.  Mirrors server/src/
     data.js BLACKSMITH_TIERS.steel (mirror-audit).  The KEY stays `steel` --
     it is every minted piece's gearBase and the native art's material name
     (materialTints.js); only the name, the ore and the swatch move. */
  steel: {
    minLvl: 10,
    label: 'Black Steel',
    slots: 1,
    oreName: 'black_steel',
    bar: 'bar_black_steel',
    bars: 5,
    xp: 2000,
    goldCost: 55,
    tierMult: 1.40,
    statReq: 30,
    color: '#3b3f4a',
    desc: 'Dark blued steel'
  },
  titanium: {
    minLvl: 15,
    label: 'Titanium',
    slots: 1,
    oreName: 'titanium',
    bar: 'bar_titanium',
    bars: 5,
    xp: 2500,
    oreCost: 5,
    goldCost: 85,
    tierMult: 1.56,
    statReq: 40,
    color: '#9aaab8',
    desc: 'Brushed metallic gray with subtle blue tint'
  },
  obsidian: {
    minLvl: 20,
    label: 'Obsidian',
    slots: 1,
    oreName: 'obsidian',
    bar: 'bar_obsidian',
    bars: 6,
    xp: 3000,
    oreCost: 6,
    goldCost: 120,
    tierMult: 1.74,
    statReq: 50,
    color: '#1a1a2e',
    desc: 'Glossy jet black'
  },
  mythril: {
    minLvl: 25,
    label: 'Mythril',
    slots: 2,
    oreName: 'mythril',
    bar: 'bar_mythril',
    bars: 7,
    xp: 3500,
    oreCost: 7,
    goldCost: 170,
    tierMult: 1.94,
    statReq: 60,
    color: '#a8c8e8',
    desc: 'Luminous silver-blue'
  },
  diamond: {
    minLvl: 30,
    label: 'Diamond',
    slots: 2,
    oreName: 'diamond',
    bar: 'bar_diamond',
    bars: 8,
    xp: 4000,
    oreCost: 8,
    goldCost: 240,
    tierMult: 2.16,
    statReq: 70,
    color: '#e8f0ff',
    desc: 'Brilliant crystalline white'
  },
  abyssal: {
    minLvl: 35,
    label: 'Abyssal',
    slots: 2,
    oreName: 'abyssal',
    bar: 'bar_abyssal',
    bars: 9,
    xp: 4500,
    oreCost: 9,
    goldCost: 330,
    tierMult: 2.40,
    statReq: 80,
    color: '#1a0a2e',
    desc: 'Deep midnight purple-black'
  },
  dragonbone: {
    minLvl: 40,
    label: 'Dragonbone',
    slots: 2,
    oreName: 'dragonbone',
    bar: 'bar_dragonbone',
    bars: 10,
    xp: 5000,
    oreCost: 10,
    goldCost: 440,
    tierMult: 2.68,
    statReq: 90,
    color: '#f0e8c8',
    desc: 'Pale ivory with faint gold veins'
  },
  shadowsteel: {
    minLvl: 45,
    label: 'Shadowsteel',
    slots: 2,
    oreName: 'shadowsteel',
    bar: 'bar_shadowsteel',
    bars: 11,
    xp: 5500,
    oreCost: 11,
    goldCost: 570,
    tierMult: 2.98,
    statReq: 100,
    color: '#3a3a4a',
    desc: 'Dark smoky gunmetal'
  },
  bloodstone: {
    minLvl: 50,
    label: 'Bloodstone',
    slots: 2,
    oreName: 'bloodstone',
    bar: 'bar_bloodstone',
    bars: 12,
    xp: 6000,
    oreCost: 12,
    goldCost: 720,
    tierMult: 3.32,
    statReq: 110,
    color: '#8b1a1a',
    desc: 'Deep crimson with dark flecks'
  },
  runestone: {
    minLvl: 55,
    label: 'Runestone',
    slots: 2,
    oreName: 'runite',
    bar: 'bar_runestone',
    bars: 13,
    xp: 6500,
    oreCost: 13,
    goldCost: 900,
    tierMult: 3.70,
    statReq: 120,
    color: '#7a7a8a',
    desc: 'Carved gray with glowing etched lines'
  },
  sunstone: {
    minLvl: 60,
    label: 'Sunstone',
    slots: 2,
    oreName: 'sunstone',
    bar: 'bar_sunstone',
    bars: 14,
    xp: 7000,
    oreCost: 14,
    goldCost: 1100,
    tierMult: 4.12,
    statReq: 130,
    color: '#e8a830',
    desc: 'Warm radiant gold-orange'
  },
  demonite: {
    minLvl: 65,
    label: 'Demonite',
    slots: 2,
    oreName: 'demonite',
    bar: 'bar_demonite',
    bars: 15,
    xp: 7500,
    oreCost: 15,
    goldCost: 1350,
    tierMult: 4.58,
    statReq: 140,
    color: '#4a0a0a',
    desc: 'Sinister dark red-black'
  },
  spiritforge: {
    minLvl: 70,
    label: 'Spiritforge',
    slots: 2,
    oreName: 'spiritore',
    bar: 'bar_spiritforge',
    bars: 16,
    xp: 8000,
    oreCost: 16,
    goldCost: 1650,
    tierMult: 5.10,
    statReq: 150,
    color: '#c8d8f0',
    desc: 'Ghostly pale blue-white'
  },
  starforged: {
    minLvl: 75,
    label: 'Starforged',
    slots: 2,
    oreName: 'starite',
    bar: 'bar_starforged',
    bars: 18,
    xp: 8500,
    oreCost: 18,
    goldCost: 2000,
    tierMult: 5.68,
    statReq: 160,
    color: '#d0d8e8',
    desc: 'Shimmering silver with cosmic sparkle'
  },
  celestial: {
    minLvl: 80,
    label: 'Celestial',
    slots: 2,
    oreName: 'celestite',
    bar: 'bar_celestial',
    bars: 20,
    xp: 9000,
    oreCost: 20,
    goldCost: 2500,
    tierMult: 6.32,
    statReq: 170,
    color: '#f0e8d0',
    desc: 'Soft glowing platinum-gold'
  },
  antimatter: {
    minLvl: 85,
    label: 'Antimatter',
    slots: 2,
    oreName: 'antimatter',
    bar: 'bar_antimatter',
    bars: 22,
    xp: 9500,
    oreCost: 22,
    goldCost: 3200,
    tierMult: 7.04,
    statReq: 180,
    color: '#2a1a3a',
    desc: 'Flecks of red, green, and blue'
  },
  worldbreaker: {
    minLvl: 90,
    label: 'Worldbreaker',
    slots: 2,
    oreName: 'voidcrystal',
    bar: 'bar_worldbreaker',
    bars: 25,
    xp: 10000,
    oreCost: 25,
    goldCost: 4200,
    tierMult: 7.84,
    statReq: 190,
    color: '#3a0a4a',
    desc: 'Pulsing unstable dark violet'
  }
};

const bodyForge = makeArmorForge(BLACKSMITH_TIERS);
export const ARMOR_FORGE_RECIPES = bodyForge.RECIPES;

/* Stat that drives weapon damage by weapon type (v2.3.109+).
   POW scales melee (sword + greatsword), AGI scales bow,
   MIND scales staff. */
export const EQUIP_STAT_MAP = {
  greatsword: 'power',
  sword: 'power',     /* v2.3.109: was 'agility'; consolidates all melee onto POW */
  bow: 'agility',
  staff: 'mind'
};
export const SHIELD_EQUIP_STAT = 'endurance';
export const ARMOR_EQUIP_STAT = 'vitality';
export const AMULET_EQUIP_STAT = 'mind';

/* Check if player meets stat requirement for an item */
/* ═══ v2.3.2124: IRON IS FREE TO WEAR ═══
   Owner: "There should not be a 30 defense requirement on iron chest plate.
   Maybe an early build.  Remove any defense requirement for all iron."
   Matched on `mat` AND `gearBase`: a dropped piece names its metal in the
   first (MONSTER_ARMOR_DROPS mints {name, tierMult, slot, mat}) and a forged
   one in the second, and covering only one would make the rule true for loot
   and false for craft.
   v2.3.2125: applied to EVERY slot.  v2.3.2124 covered armour and shields
   alone, reading "remove any DEFENSE requirement for all iron" narrowly and
   leaving an iron weapon on its sword/bow/staff ladder; the owner then asked
   for those too — "Allow iron weapons to be equipped at any level.  Exempt
   iron weapons from requirement too."  Tiers ABOVE iron still gate.
   Server mirror: _isIronGear in server/src/gear.js — pinned by a test, because
   the two gates disagreeing is exactly what cost a player their chest plate
   (they equipped what this function allowed and the worker refused). */
export function isIronGear(item) {
  if (!item || typeof item !== 'object') return false;
  return item.mat === 'iron' || item.material === 'iron' || item.gearBase === 'iron';
}
/* ═══ v2.3.3525: AND SOFTWOOD, THE TIER AFTER PINE ═══
   The owner, for the tour's Woodworker Bro: "The tier after pine should still
   be wearable at lvl 1 magic/staff and lvl 1 bow but the gate to create those
   items is lvl 5 woodworking."  So a softwood bow or staff is free to wear,
   as iron is (his swap at wood_2's hand-in hands one to a new player).
   Server mirror: _isFreeTierGear in server/src/gear.js (mirror-audit's equip
   gate check runs every tier both ways). */
export function isFreeTierGear(item) {
  return isIronGear(item) || (!!item && typeof item === 'object' && item.gearBase === 'ww_softwood');
}

/* ═══ v2.3.2664: THE ARMOUR LADDER'S DEFENSE REQUIREMENT ═══
   Owner: "Yeah I'll go with your defense requirements for next tiers."
   Copper and iron ask nothing; each tier above asks 5 allocated Defense
   points more (tier 3: 5, tier 4: 10, tier 5: 15), the tier read on
   armour's own whole-step scale — round(tierMult), never × quality.
   EXACT mirror of server/src/data.js armorDefReq / isArmourLadderPiece,
   swept against the worker's own gate by mirror-audit.test.mjs.  Before
   this, canEquipItem waved every piece without a gearBase through while the
   worker priced it off the weapon table, which is how an iron torso was
   refused and eaten (v2.3.2122) — the gate and the card must read ONE
   number. */
export var ARMOR_FREE_TIERS = 2;
export var ARMOR_DEF_REQ_PER_TIER = 5;
export function isArmourLadderPiece(item) {
  return !!item && typeof item === 'object'
    && typeof item.gearBase !== 'string' && typeof item.type !== 'string';
}
export function armorDefReq(item) {
  if (!item || typeof item !== 'object') return 0;
  var rung = bodyForge.rung(item);
  return Math.max(0, rung - ARMOR_FREE_TIERS) * ARMOR_DEF_REQ_PER_TIER;
}

/* ═══ v2.3.2132: THE GATE AND THE BADGE NOW READ THE SAME NUMBER ═══
 *
 * Excalibur, on the demo: "select a weapon and nothing happens."
 *
 * They disagreed, in two ways, and both made the game tell a player they
 * could not use a weapon the game was perfectly willing to equip:
 *
 *   1. THE COPPER BASELINE.  v2.3.1765 made copper rung zero inside
 *      canEquipItem -- subtracting BLACKSMITH_TIERS.copper.statReq, after the
 *      owner reported an auto-unequip -- and getEquipReqLabel never learned
 *      it.  So the copper sword tut_1 hands you in the first five minutes
 *      passes the gate at trained level 0 while the badge on its card reads
 *      "Melee Lv 1/5 ✗", in red, on a fresh character.
 *   2. IRON.  v2.3.2124/2125 exempted iron from every requirement on the
 *      owner's instruction ("Allow iron weapons to be equipped at any
 *      level").  That went into canEquipItem only, so iron gear still
 *      advertises a requirement nothing enforces.
 *
 * Which is what "nothing happens" looks like from the outside: you tap a
 * weapon, a red cross tells you that you do not meet its requirement, and
 * you conclude the tap did nothing -- when in fact the gate would have let
 * you through the whole time.
 *
 * So the arithmetic lives in ONE function that both callers use.  Keeping two
 * copies level by hand is what produced this: the rule changed three times
 * (v2.3.1661, v2.3.1765, v2.3.2125) and the label was updated for one of
 * them.
 *
 * (The SERVER is not affected and is not changed: _prog3EquipOk in
 * server/src/gear.js reaches these numbers by tier index and is pinned by a
 * test.  This was only ever the client's label lying about the client's own
 * gate.) */
export function prog3EquipReq(tier, slotType, isWood) {
  if (!tier || !tier.statReq) return 0;
  /* Amulets are scored against AMULET_TIERS, a different table with its own
     scale, so the metal ladder's base does not apply to them. */
  if (slotType === 'amulet') return Math.max(0, Math.ceil((tier.statReq || 0) / 2));
  var baseTier = isWood ? WOODWORKING_TIERS.pine : BLACKSMITH_TIERS.copper;
  var baseReq = baseTier ? (baseTier.statReq || 0) : 0;
  return Math.max(0, Math.ceil(((tier.statReq || 0) - baseReq) / 2));
}

/* ═══ v2.3.3544: WHAT A PIECE YOU WEAR IS MEASURED AGAINST ═══
   Armour, shields and amulets ask the CHARACTER level (prog3CharLevel: under
   one level, the best weapon's) against a worker that advertises
   caps.gearlevel (oneFormula.js isGearOnLevel) -- "Level 5 to wear" -- else,
   as before, allocated Defense points (armour, shields) or the Magic level
   (amulets).  Weapons keep their own skill.  EXACT mirror of server gear.js
   _gearOnLevel / _prog3GearOk('level'), swept by mirror-audit. */
function wearHave(rpg, slotType) {
  if (isGearOnLevel()) return prog3CharLevel(rpg);
  return slotType === 'amulet' ? prog3SkillLevel(rpg, 'staff') : prog3Pts(rpg, 'def');
}
/* ...and how a requirement on one reads: {stat, label} */
function wearReqWords(slotType) {
  if (isGearOnLevel()) return { stat: 'level', label: 'Level' };
  return slotType === 'amulet' ? { stat: 'staff', label: 'Magic Lv' } : { stat: 'defensePts', label: 'Defense' };
}

// v2.3.7468. The metal shield forge only exists on trained-skill worlds.
// Its recipes can render before the first player_state supplies the skills.
// Never show the old 190 Endurance stat as a level or Defense requirement.
function trainedGate(rpg, item, slotType) {
  return prog3Live(rpg) || (slotType === 'shield' && item.slot === 'shield' && !!item.mat);
}

export function canEquipItem(rpg, item, slotType) {
  var _item$gearBase2;
  /* v2.3.2664: body armour is priced on its own ladder (armorDefReq), asked
     before the iron exemption exactly as the worker asks it — real iron is
     tier 2 and free either way.  Legacy (non-prog3) characters pass, as they
     do on the worker (_prog3GearOk). */
  if (slotType === 'armor' && isArmourLadderPiece(item)) {
    return !prog3Live(rpg) || wearHave(rpg, 'armor') >= armorDefReq(item);   /* v2.3.3544: the level, or Defense points */
  }
  /* v2.3.2125: every slot — see the note on isIronGear.  v2.3.2124 exempted
     the defence-gated slots only; the owner then asked for the weapons too
     ("Allow iron weapons to be equipped at any level"). */
  if (isFreeTierGear(item)) return true;   /* v2.3.3525: iron, and softwood */
  if (!item || !item.gearBase) return true; /* non-crafted items have no stat gate */
  var isWood = (_item$gearBase2 = item.gearBase) === null || _item$gearBase2 === void 0 ? void 0 : _item$gearBase2.startsWith('ww_');
  var tierKey = isWood ? item.gearBase.slice(3) : item.gearBase;
  var tierTable = isWood ? WOODWORKING_TIERS : BLACKSMITH_TIERS;
  var tier = tierTable[tierKey];
  /* Amulet uses AMULET_TIERS */
  if (slotType === 'amulet') tier = AMULET_TIERS[item.tier];
  if (!tier || !tier.statReq) return true;
  /* v2.3.1661 (prog3): tables carry statReq = tierIndex × 10, and the
     rebuild's requirement is tierIndex × 5 — statReq / 2 against the
     trained level (weapons/amulet) or defense points (armor/shield). */
  /* ═══ v2.3.1765: THE LADDER STARTS AT THE TIER THE GAME HANDS YOU ═══
     Owner, on the auto-unequip report: "Copper counts as rung zero."
     BLACKSMITH_TIERS still opens with the vestigial `wood` rung, so copper —
     the first metal weapon since v2.3.1760, and the sword tut_1 hands you in
     the first five minutes — carried statReq 10 and demanded trained sword
     level 5 from a level-1 character.  Measuring from the first tier the game
     actually starts you on restores the ladder's original shape: copper is
     rung 0 as iron used to be, and every rung above keeps its five-level step.
     WOODWORKING needs no shift of its own — v2.3.1763 already put pine first,
     so its base is 0 and this subtraction is a no-op there — but it is written
     per-table anyway so the two cannot drift if either gains a rung below.
     NOT applied to amulets: `tier` is replaced by an AMULET_TIERS entry below
     this point, a different table with its own scale.
     Server mirror: _prog3EquipOk in server/src/gear.js reaches the same
     numbers by tier INDEX rather than statReq — pinned by a test. */
  if (trainedGate(rpg, item, slotType)) {
    /* v2.3.2132: shared with getEquipReqLabel — see prog3EquipReq's note. */
    var p3req = prog3EquipReq(tier, slotType, isWood);
    if (slotType === 'armor' || slotType === 'shield' || slotType === 'amulet') return wearHave(rpg, slotType) >= p3req;   /* v2.3.3544 */
    var p3cat = item.type === 'bow' ? 'bow' : item.type === 'staff' ? 'staff' : 'sword';
    return prog3SkillLevel(rpg, p3cat) >= p3req;
  }
  var reqStat, playerVal;
  if (slotType === 'shield') {
    reqStat = SHIELD_EQUIP_STAT;
    playerVal = rpg[reqStat] || 0;
  } else if (slotType === 'amulet') {
    reqStat = AMULET_EQUIP_STAT;
    playerVal = rpg[reqStat] || 0;
  } else if (slotType === 'armor') {
    reqStat = ARMOR_EQUIP_STAT;
    playerVal = rpg[reqStat] || 0;
  } else {
    /* Weapon — stat depends on weapon type */
    reqStat = EQUIP_STAT_MAP[item.type] || 'power';
    playerVal = rpg[reqStat] || 0;
  }
  return playerVal >= tier.statReq;
}
export function getEquipReqLabel(item, slotType, rpg) {
  var _item$gearBase3;
  /* v2.3.2664: an armour-ladder piece's badge reads the gate's own number
     (armorDefReq) — and says nothing at all for copper and iron. */
  if (slotType === 'armor' && isArmourLadderPiece(item)) {
    var areq = armorDefReq(item);
    if (!(areq > 0)) return null;
    var ahave = rpg && prog3Live(rpg) ? wearHave(rpg, 'armor') : 0;   /* v2.3.3544: the level, or Defense points */
    var awords = wearReqWords('armor');
    return { stat: awords.stat, req: areq, label: awords.label, have: ahave, met: !(rpg && prog3Live(rpg)) || ahave >= areq, prog3: true };
  }
  if (!item || !item.gearBase) return null;
  /* v2.3.2132: iron is free in every slot (v2.3.2124/2125, owner) and
     canEquipItem returns true for it before looking at anything else.  A
     requirement badge on gear nothing gates is the label contradicting the
     gate, which is the whole fault this version fixes. */
  if (isFreeTierGear(item)) return null;   /* v2.3.3525: iron, and softwood */
  var isWood = (_item$gearBase3 = item.gearBase) === null || _item$gearBase3 === void 0 ? void 0 : _item$gearBase3.startsWith('ww_');
  var tierKey = isWood ? item.gearBase.slice(3) : item.gearBase;
  var tierTable = isWood ? WOODWORKING_TIERS : BLACKSMITH_TIERS;
  var tier = tierTable[tierKey];
  if (slotType === 'amulet') tier = AMULET_TIERS[item.tier];
  if (!tier || !tier.statReq) return null;
  /* v2.3.1661 (prog3): pass rpg to get the trained-skill requirement —
     `have`/`met` carried so callers stop reading rpg[stat] themselves. */
  if (trainedGate(rpg, item, slotType)) {
    /* v2.3.2132: the SAME number the gate uses.  This used to compute
       `statReq / 2` on its own and overstated every metal requirement by the
       copper baseline. */
    var p3q = prog3EquipReq(tier, slotType, isWood);
    /* v2.3.3544: what you wear asks the level (or Defense points / Magic) */
    if (slotType === 'armor' || slotType === 'shield' || (slotType === 'amulet' && isGearOnLevel())) {
      var wwords = wearReqWords(slotType), whave = wearHave(rpg, slotType);
      return { stat: wwords.stat, req: p3q, label: wwords.label, have: whave, met: whave >= p3q, prog3: true };
    }
    var p3cat = slotType === 'amulet' ? 'staff'
      : item.type === 'bow' ? 'bow' : item.type === 'staff' ? 'staff' : 'sword';
    var p3lbl = (p3cat === 'sword' ? 'Melee' : p3cat === 'bow' ? 'Bow' : 'Magic') + ' Lv';
    var p3have = prog3SkillLevel(rpg, p3cat);
    return { stat: p3cat, req: p3q, label: p3lbl, have: p3have, met: p3have >= p3q, prog3: true };
  }
  var reqStat;
  if (slotType === 'shield') reqStat = SHIELD_EQUIP_STAT;else if (slotType === 'amulet') reqStat = AMULET_EQUIP_STAT;else if (slotType === 'armor') reqStat = ARMOR_EQUIP_STAT;else reqStat = EQUIP_STAT_MAP[item.type] || 'power';
  return {
    stat: reqStat,
    req: tier.statReq,
    label: reqStat.charAt(0).toUpperCase() + reqStat.slice(1)
  };
}

/* §18 Woodworking — bows and staves. Equip stat: Bow=Agility, Staff=Mind. statReq = tierIndex * 10 */
export const WOODWORKING_TIERS = {
  /* v2.3.1763 (owner: "I also want the first wood tier for staffs and bows to
     be pine").  Mirrors server/src/data.js WOODWORKING_TIERS.pine exactly —
     including `wood: 'pine_log'`, which is the log the first tree drops.  A
     one-sided edit here would offer a craft the worker refuses. */
  /* ═══ v2.3.3525: A BOW OR A STAFF IS MADE OF HARDENED WOOD ═══
     Five of the tier's hardened wood (`hardened`, `hardenedCost`; four until
     the owner's "Bows/staffs should require 5 hard wood ... It should mirror
     the cost of making armor"), a sword's XP for the same work, each at the level its hardened wood is made at
     (Woodworking 1 / 5 / 10 / 15 / 20) -- the owner's "he gives you 5
     hardened wood, and you can make your own bow or staff", and "the gate to
     create those items is lvl 5 woodworking" for softwood.  Mirrors
     server/src/data.js WOODWORKING_TIERS (its long note); the woods past maple
     keep their logs.  Softwood is free to WEAR (isFreeTierGear). */
  pine: {
    minLvl: 1,
    label: 'Pine',
    slots: 1,
    wood: 'pine_log',
    woodCost: 3,
    hardened: 'hardened_pine',
    hardenedCost: 5,
    xp: 1000,
    goldCost: 8,
    tierMult: 1.00,
    statReq: 0,
    color: '#c8ab7a',
    desc: 'Pale, light and easy to work'
  },
  softwood: {
    minLvl: 5,
    label: 'Softwood',
    slots: 1,
    wood: 'softwood',
    woodCost: 3,
    hardened: 'hardened_softwood',
    hardenedCost: 5,
    xp: 1500,
    goldCost: 20,
    tierMult: 1.12,
    statReq: 10,
    color: '#a08050',
    desc: 'Smooth and flexible'
  },
  hardwood: {
    minLvl: 10,
    label: 'Hardwood',
    slots: 1,
    wood: 'hardwood',
    woodCost: 4,
    hardened: 'hardened_hardwood',
    hardenedCost: 5,
    xp: 2000,
    goldCost: 35,
    tierMult: 1.25,
    statReq: 20,
    color: '#7a5a30',
    desc: 'Dense and sturdy'
  },
  /* v2.3.1763: was 'pine' — the name moved DOWN to tier one (see above), so
     this tier is cedar.  Mirrors the server rename. */
  cedar: {
    minLvl: 15,
    label: 'Cedar',
    slots: 1,
    wood: 'cedar_wood',
    woodCost: 5,
    hardened: 'hardened_cedar',
    hardenedCost: 5,
    xp: 2500,
    goldCost: 55,
    tierMult: 1.40,
    statReq: 30,
    color: '#c8b080',
    desc: 'Lightweight and springy'
  },
  maple: {
    minLvl: 20,
    label: 'Maple',
    slots: 1,
    wood: 'maple_wood',
    woodCost: 5,
    hardened: 'hardened_maple',
    hardenedCost: 5,
    xp: 3000,
    goldCost: 85,
    tierMult: 1.56,
    statReq: 40,
    color: '#d0a060',
    desc: 'Rich golden grain'
  },
  ironbark: {
    minLvl: 26,
    label: 'Ironbark',
    slots: 1,
    wood: 'ironbark',
    woodCost: 6,
    hardened: 'hardened_ironbark',
    hardenedCost: 6,
    xp: 3500,
    goldCost: 120,
    tierMult: 1.74,
    statReq: 50,
    color: '#5a4a3a',
    desc: 'Iron-hard and unyielding'
  },
  crystalwood: {
    minLvl: 31,
    label: 'Crystal Wood',
    slots: 2,
    wood: 'crystal_wood',
    woodCost: 7,
    hardened: 'hardened_crystalwood',
    hardenedCost: 7,
    xp: 4000,
    goldCost: 170,
    tierMult: 1.94,
    statReq: 60,
    color: '#90b8d0',
    desc: 'Channels elemental energy'
  },
  elder: {
    minLvl: 36,
    label: 'Elder Wood',
    slots: 2,
    wood: 'elder_wood',
    woodCost: 8,
    hardened: 'hardened_elder',
    hardenedCost: 8,
    xp: 4500,
    goldCost: 240,
    tierMult: 2.16,
    statReq: 70,
    color: '#8a7a5a',
    desc: 'Ancient growth, deep resonance'
  },
  spiritwood: {
    minLvl: 41,
    label: 'Spirit Wood',
    slots: 2,
    wood: 'spirit_wood',
    woodCost: 9,
    hardened: 'hardened_spiritwood',
    hardenedCost: 9,
    xp: 5000,
    goldCost: 330,
    tierMult: 2.40,
    statReq: 80,
    color: '#b8c8e0',
    desc: 'Hums with latent power'
  },
  dragonwood: {
    minLvl: 46,
    label: 'Dragonwood',
    slots: 2,
    wood: 'dragon_wood',
    woodCost: 10,
    hardened: 'hardened_dragonwood',
    hardenedCost: 10,
    xp: 5500,
    goldCost: 440,
    tierMult: 2.68,
    statReq: 90,
    color: '#c8a060',
    desc: 'Scaled bark, fire-resistant'
  },
  shadowthorn: {
    minLvl: 51,
    label: 'Shadowthorn',
    slots: 2,
    wood: 'shadowthorn',
    woodCost: 11,
    hardened: 'hardened_shadowthorn',
    hardenedCost: 11,
    xp: 6000,
    goldCost: 570,
    tierMult: 2.98,
    statReq: 100,
    color: '#3a2a3a',
    desc: 'Thorns of pure shadow'
  },
  bloodoak: {
    minLvl: 56,
    label: 'Bloodoak',
    slots: 2,
    wood: 'bloodoak',
    woodCost: 12,
    hardened: 'hardened_bloodoak',
    hardenedCost: 12,
    xp: 6500,
    goldCost: 720,
    tierMult: 3.32,
    statReq: 110,
    color: '#7a2a1a',
    desc: 'Sap runs deep crimson'
  },
  runewood: {
    minLvl: 61,
    label: 'Runewood',
    slots: 2,
    wood: 'runewood',
    woodCost: 13,
    hardened: 'hardened_runewood',
    hardenedCost: 13,
    xp: 7000,
    goldCost: 900,
    tierMult: 3.70,
    statReq: 120,
    color: '#8a8a70',
    desc: 'Runes form naturally in the grain'
  },
  sunbark: {
    minLvl: 66,
    label: 'Sunbark',
    slots: 2,
    wood: 'sunbark',
    woodCost: 14,
    hardened: 'hardened_sunbark',
    hardenedCost: 14,
    xp: 7500,
    goldCost: 1100,
    tierMult: 4.12,
    statReq: 130,
    color: '#d8b040',
    desc: 'Warm to the touch, always'
  },
  demonwood: {
    minLvl: 71,
    label: 'Demonwood',
    slots: 2,
    wood: 'demonwood',
    woodCost: 15,
    hardened: 'hardened_demonwood',
    hardenedCost: 15,
    xp: 8000,
    goldCost: 1350,
    tierMult: 4.58,
    statReq: 140,
    color: '#4a1a1a',
    desc: 'Twisted, sinister grain'
  },
  ghostwood: {
    minLvl: 76,
    label: 'Ghostwood',
    slots: 2,
    wood: 'ghostwood',
    woodCost: 16,
    hardened: 'hardened_ghostwood',
    hardenedCost: 16,
    xp: 8500,
    goldCost: 1650,
    tierMult: 5.10,
    statReq: 150,
    color: '#d0d8e8',
    desc: 'Translucent, almost weightless'
  },
  starwood: {
    minLvl: 81,
    label: 'Starwood',
    slots: 2,
    wood: 'starwood',
    woodCost: 18,
    hardened: 'hardened_starwood',
    hardenedCost: 18,
    xp: 9000,
    goldCost: 2000,
    tierMult: 5.68,
    statReq: 160,
    color: '#c0c8e0',
    desc: 'Glimmers with trapped starlight'
  },
  worldtree: {
    minLvl: 86,
    label: 'Worldtree',
    slots: 2,
    wood: 'worldtree',
    woodCost: 20,
    hardened: 'hardened_worldtree',
    hardenedCost: 20,
    xp: 9500,
    goldCost: 2500,
    tierMult: 6.32,
    statReq: 170,
    color: '#a0c880',
    desc: 'From the roots of the World Tree'
  },
  voidtimber: {
    minLvl: 91,
    label: 'Void Timber',
    slots: 2,
    wood: 'void_timber',
    woodCost: 22,
    hardened: 'hardened_voidtimber',
    hardenedCost: 22,
    xp: 10000,
    goldCost: 3200,
    tierMult: 7.04,
    statReq: 180,
    color: '#2a1a3a',
    desc: 'Warps light around it'
  },
  worldbreaker: {
    minLvl: 96,
    label: 'Worldbreaker',
    slots: 2,
    wood: 'voidwood',
    woodCost: 25,
    hardened: 'hardened_worldbreaker',
    hardenedCost: 25,
    xp: 10500,
    goldCost: 4200,
    tierMult: 7.84,
    statReq: 190,
    color: '#3a0a4a',
    desc: 'Pulsing unstable dark violet'
  }
};

/* v2.3.1763: QA probe — the woodworking tier table as the CLIENT holds it, so a
   test can pin that the first tier is pine and that only one tier carries the
   name.  Same posture as the renderer's __bt* probes. */
if (typeof window !== 'undefined') window.__btWoodTiers = () => WOODWORKING_TIERS;


/* ═══ REFORGE + HARDEN SYSTEM — RNG crafting depth ═══ */
/* Reforge: re-roll a random bonus on crafted gear (replaces previous bonus). Costs materials. */
/* Harden: attempt to add a SECOND bonus. Risk of breaking the item on failure. */
export const REFORGE_BONUSES = [{
  id: 'atkSpd',
  label: 'Attack Speed',
  unit: '%',
  min: 1,
  max: 5,
  scale: 0.03
}, {
  id: 'critCh',
  label: 'Crit Chance',
  unit: '%',
  min: 1,
  max: 4,
  scale: 0.025
}, {
  id: 'critDmg',
  label: 'Crit Damage',
  unit: '%',
  min: 2,
  max: 8,
  scale: 0.04
}, {
  id: 'baseDmg',
  label: 'Base Damage',
  unit: '',
  min: 3,
  max: 15,
  scale: 0.8
}, {
  id: 'moveSpd',
  label: 'Move Speed',
  unit: '%',
  min: 1,
  max: 3,
  scale: 0.02
}, {
  id: 'hp',
  label: 'Max HP',
  unit: '',
  min: 5,
  max: 30,
  scale: 1.5
}, {
  id: 'mana',
  label: 'Max Mana',
  unit: '',
  min: 3,
  max: 20,
  scale: 1.0
}, {
  id: 'elemDmg',
  label: 'Elemental Dmg',
  unit: '%',
  min: 1,
  max: 5,
  scale: 0.03
}];

/* Roll a reforge bonus — higher tier items get better ranges */
export function rollReforgeBonus(tierMult) {
  var bonus = REFORGE_BONUSES[Math.floor(Math.random() * REFORGE_BONUSES.length)];
  var tierScale = Math.max(1, tierMult);
  var value = bonus.min + Math.floor(Math.random() * (bonus.max - bonus.min + 1));
  var scaled = Math.round(value * tierScale * 10) / 10;
  return {
    id: bonus.id,
    label: bonus.label,
    unit: bonus.unit,
    value: scaled
  };
}

/* Harden success chance — decreases with tier, increases with skill level */
export function hardenChance(tierMult, skillLevel) {
  var base = 0.75; /* 75% at tier 1 */
  var tierPenalty = Math.max(0, (tierMult - 1) * 0.08); /* -8% per tier mult above 1 */
  var skillBonus = skillLevel * 0.003; /* +0.3% per skill level */
  return Math.max(0.15, Math.min(0.90, base - tierPenalty + skillBonus));
}

/* Gem cutting tiers — quality of cut gems */
export const GEM_CUT_TIERS = {
  rough: {
    minLvl: 1,
    successRate: 0.6,
    label: 'Rough Cut'
  },
  fine: {
    minLvl: 15,
    successRate: 0.75,
    label: 'Fine Cut'
  },
  flawless: {
    minLvl: 35,
    successRate: 0.90,
    label: 'Flawless Cut'
  },
  perfect: {
    minLvl: 60,
    successRate: 0.98,
    label: 'Perfect Cut'
  }
};

/* Mining ore tiers — what ore you get at each mining level */
export const MINING_ORE_TIERS = {
  iron: {
    minLvl: 1,
    maxLvl: 5,
    label: 'Iron Ore',
    color: '#8a8a8a'
  },
  steel: {
    minLvl: 6,
    maxLvl: 10,
    label: 'Steel Ore',
    color: '#b0b0b0'
  }
};

/* Resource tier names */
export const RESOURCE_TIER_NAMES = ['', 'Rough', 'Refined', 'Pure', 'Resonant', 'Elemental Heart'];
export const RESOURCE_TIER_COLORS = ['', '#8B9695', '#3b82f6', '#a855f7', '#f5c542', '#ff5e6c'];

/* §18.2 Gathering node definition — placed in combat zones */
export function createGatheringNodes(zoneId, map) {
  var zone = ZONES[zoneId];
  if (!zone || !zone.element || zone.safe) return [];
  var nodes = [];
  var res = ZONE_RESOURCES[zone.element];
  if (!res) return [];
  var W = zone.w,
    H = zone.h;

  /* Place nodes on grass tiles, avoiding edges */
  var nodeCount = 8;
  var placed = 0;
  for (var attempt = 0; attempt < 200 && placed < nodeCount; attempt++) {
    var _map$ty;
    var tx = 3 + Math.floor(Math.random() * (W - 6));
    var ty = 3 + Math.floor(Math.random() * (H - 6));
    if (((_map$ty = map[ty]) === null || _map$ty === void 0 ? void 0 : _map$ty[tx]) === 0) {
      var _DEPTH_TIERS;
      /* grass only */
      /* Determine tier based on position (deeper = further from entrance) */
      var depthPct = Math.min(1, Math.sqrt(tx * tx + ty * ty) / Math.sqrt(W * W + H * H) * 1.5);
      var tier = Math.min(5, Math.max(1, Math.ceil(depthPct * 3)));
      var gatherLvlReq = ((_DEPTH_TIERS = DEPTH_TIERS[tier - 1]) === null || _DEPTH_TIERS === void 0 ? void 0 : _DEPTH_TIERS.gatherLvl) || 1;
      nodes.push({
        id: 'node-' + zoneId + '-' + placed,
        x: tx * TILE + TILE / 2,
        y: ty * TILE + TILE / 2,
        tier: tier,
        element: zone.element,
        resourceType: Math.random() < 0.5 ? 'crystal' : Math.random() < 0.5 ? 'ore' : 'herb',
        gatherLvlReq: gatherLvlReq,
        depleted: false,
        respawnAt: 0,
        respawnTime: 30000 + tier * 15000 /* higher tier = longer respawn */
      });
      placed++;
    }
  }
  return nodes;
}

/* §18.1 Cooking recipes — combine ingredients into food buffs
 *
 * ═══ v2.3.3130: A RECIPE MAKES SOMETHING YOU CARRY ═══
 * Mirror of server/src/data.js COOKING_RECIPES (mirror-audit, per index: the
 * index is the wire key, so rows are APPENDED, never reordered).  `makes` is
 * the bag item a cook puts in the bag on a worker with caps.meals; what that
 * item does is DISHES below (or the tonic's SHOP_ITEMS effect).
 * `buff` / `power` / `duration` on rows 0-2 are the OLD instant effect, and
 * are read only in front of an OLD worker (no caps.meals), which applies
 * them itself at the cook -- CookPanel's prediction then has to match it.
 * Rows 3-5 have none: an old worker has no such recipe, so they are hidden
 * there (CookPanel). */
export const COOKING_RECIPES = [{
  name: 'Herb Bread',
  tier: 1,
  ingredients: {
    herb_firebloom: 1
  },
  buff: 'regen',
  power: 0.02,
  duration: 60,
  cookLvl: 1,
  makes: 'meal_herb_bread',
  desc: 'Regen 2%/s for 60s'
}, {
  name: 'Root Stew',
  tier: 1,
  ingredients: {
    herb_rock_vine: 1,
    herb_cloudpetal: 1
  },
  buff: 'resist',
  power: 0.05,
  duration: 60,
  cookLvl: 3,
  makes: 'meal_root_stew',
  desc: '5% resist for 60s'
}, {
  name: 'Firebloom Tea',
  tier: 2,
  ingredients: {
    herb_firebloom: 2
  },
  buff: 'damage',
  power: 0.20,   /* v2.3.3127: was 0.05 under a "+5% dmg" card while the worker paid +20% (cooking.js reads this now) */
  duration: 90,
  cookLvl: 6,
  makes: 'brew_firebloom_tea',
  desc: '+20% dmg for 90s'
}, {
  /* v2.3.3130: the three tonics, brewed from the farm's herbs -- Diego no
     longer sells them (server data.js DIEGO_SHELF).  Same bag keys as his
     bottles, so one bought before the change still drinks. */
  name: 'Fury Tonic',
  tier: 3,
  ingredients: {
    herb_firebloom: 3
  },
  cookLvl: 10,
  makes: 'whetstone',
  desc: 'Double damage for 3 min'
}, {
  name: 'Mana Draught',
  tier: 3,
  ingredients: {
    herb_rock_vine: 2
  },
  cookLvl: 5,
  makes: 'manaShard',
  desc: 'Specials nonstop for 3 min'
}, {
  name: 'Swift Draught',
  tier: 3,
  ingredients: {
    herb_cloudpetal: 2
  },
  cookLvl: 5,
  makes: 'swiftDraught',
  desc: 'Run 1.5x as fast for 3 min'
}, {
  /* v2.3.3131: the potato and the pumpkin's dishes */
  name: 'Garden Stew',
  tier: 2,
  ingredients: {
    crop_carrot: 2,
    crop_potato: 1
  },
  cookLvl: 4,
  makes: 'meal_garden_stew',
  desc: 'Heals 150 HP at once'
}, {
  name: 'Pumpkin Pie',
  tier: 3,
  ingredients: {
    crop_pumpkin: 1,
    crop_potato: 2
  },
  cookLvl: 8,
  makes: 'meal_pumpkin_pie',
  desc: '+10% combat XP for 30 min'
}, {
  /* v2.3.3132: the Stamina Tonic -- the old Stamina Salts, brewed now that
     Diego sells no food or drink (server data.js COOKING_RECIPES row 8) */
  name: 'Stamina Tonic',
  tier: 1,
  ingredients: {
    crop_carrot: 2
  },
  cookLvl: 1,
  makes: 'staminaSalts',
  desc: 'Restores 60 stamina at once'
}, {
  /* v2.3.3525: ZOOM JUICE -- the owner: "get farm ingredients to make a food
     recipe item that gives you a boost (let's say a 25% speed boost for 5
     minutes)".  Three carrots (the tour's farm_1 grows them, farm_2 cooks
     this), a bottle the worker knows (server data.js SHOP_ITEMS zoomJuice:
     spdBuff x1.25, 300 s), drunk from the bag -- for Lil Bro's race.  Mirrors
     server/src/data.js COOKING_RECIPES row 9 (mirror-audit). */
  name: 'Zoom Juice',
  tier: 1,
  ingredients: {
    crop_carrot: 3
  },
  cookLvl: 1,
  makes: 'zoomJuice',
  desc: 'Run 25% faster for 5 min'
}];

/* v2.3.3130: what a dish does lives in its own small module (dishes.js), so
   the bag can read it without this whole file; re-exported here, where the
   recipes that make them are, and where mirror-audit looks. */
export { DISHES, dishFor } from './dishes.js';
import { dishFor as _dishFor } from './dishes.js';   /* v2.3.3131: calcDisplayHeal */
import { farmCropHeal as _farmCropHeal } from './farmCrops.js';   /* v2.3.3537: calcDisplayHeal */

/* §18 Fish Healing — fish must be COOKED via minigame to become edible */
/* Raw fish → cooking minigame → cooked fish (heals) or burnt fish (wasted) */
/* v2.3.4036: a LARGE fish heals double, raw or cooked, on either ladder
   (server cooking.js _fishHealAmount; mirror-audit) */
export function getFishHealAmount(fishKey) {
  var base = _fishHealBase(fishKey);
  return /^(cooked_)?fish_[a-z]+_large$/.test(fishKey) ? base * 2 : base;
}
function _fishHealBase(fishKey) {
  var name = fishKey.replace(/^(fish_|cooked_)/, '').toLowerCase();
  var tier = FISHING_TIERS.find(function (t) {
    return name.includes(t.name.toLowerCase().replace(/\s+/g, '_'));
  });
  /* v2.3.1765 (owner: "Fish heal needs to be closer to 100").  The base was
     15, so the first cooked fish healed 23 against a ~106 HP character — a
     bite, not a meal, which is why nobody ate.  The base is lifted so tier one
     lands on exactly 100; the PER-TIER slope (+8) is untouched, so the ladder
     above it keeps its shape.
     The unmapped default moves with it (it was 20, and it is the branch every
     fish key the table misses falls into — silently, which is how a heal
     nobody wanted outlived several passes).  Server mirror: cooking.js
     _fishHealAmount, which is authoritative; this copy only drives the
     client's own prediction. */
  if (!tier) return 100;
  /* v2.3.3260: the worker's new ladder (server data.js FISH_HEAL), once it
     says it heals by it (caps.fishheal) -- an older worker still heals by the
     old one, and this copy only predicts what it will do. */
  if (_fishHealLadder && Object.prototype.hasOwnProperty.call(FISH_HEAL, tier.name.toLowerCase())) return FISH_HEAL[tier.name.toLowerCase()];
  return Math.ceil(92 + tier.lvl * 8);
}
/* ═══ v2.3.3260: WHAT EACH FISH HEALS ═══
   Mirror of server/src/data.js FISH_HEAL (mirror-audit): about x1.5 a tier,
   20 / 30 / 45 / 65 / 95 on the game's screen (HP shows divided by
   DISPLAY_SCALE_K 5), where the old 92 + 8 x level flattened just as each
   tier came to cost twice the fishing.  Read only against a worker with
   caps.fishheal (wsClient: setFishHealEnabled). */
export const FISH_HEAL = Object.freeze({ minnow: 100, clownfish: 150, trout: 225, salmon: 325, pike: 475 });
var _fishHealLadder = false;
export function setFishHealEnabled(on) { _fishHealLadder = !!on; }
/* v2.3.3481: getFishTierLevel and getCookingSweetSpot (the Cookhouse fish
   game's tier lookup and green zone) are gone with that game -- the owner:
   "Remove cookhouse fish game".  Nothing else read them; fish are cooked at
   a campfire, settled by the worker (cook_request). */

/* §18.2 Farming — plant seeds, harvest after time */
export const FARM_GROWTH_TIMES = [0, 3600, 14400, 43200, 86400, 172800]; /* seconds per tier */

/* Create default life skills state */
export function createDefaultLifeSkills() {
  return {
    /* Harvesting skills */
    woodcutting: {
      level: 1,
      xp: 0
    },
    fishing: {
      /* v2.3.224: back to 0 -- tier progression is now the canonical
         path. New players must train fishing to unlock higher-tier
         fish spots. */
      level: 1,
      xp: 0
    },
    mining: {
      level: 1,
      xp: 0
    },
    /* Processing skills */
    cooking: {
      level: 1,
      xp: 0
    },
    blacksmithing: {
      level: 1,
      xp: 0
    },
    woodworking: {
      level: 1,
      xp: 0
    },
    gemCutting: {
      level: 1,
      xp: 0
    },
    enchanting: {
      level: 1,
      xp: 0
    },
    /* Utility skills */
    farming: {
      level: 1,
      xp: 0
    },
    trapping: {
      level: 1,
      xp: 0
    },
    /* Inventories */
    resources: {},
    /* element_type_tier → count (ore, herbs, crystals) */
    gems: {},
    /* raw_flame → count, polished_frost → count, etc */
    farmPlots: {},
    dungeonClears: {},
    /* Legacy compat — old gathering skill migrates to mining */
    gathering: null,
    /* Pet system */
    pets: [],
    activePet: null
  };
}

/* Migrate old saves — convert gathering → mining, ensure new skills exist */
export function migrateLifeSkills(sk) {
  if (!sk) return createDefaultLifeSkills();
  /* v2.3.767: heal saves corrupted by the pre-fix player_state merge, which
     object-spread ARRAYS into plain objects ({0:..}) and null into {}.
     pets must be an array; activePet must be an object-with-fields or null. */
  if (sk.pets && !Array.isArray(sk.pets) && typeof sk.pets === 'object') {
    sk.pets = Object.values(sk.pets);
  }
  if (sk.activePet && typeof sk.activePet === 'object' && Object.keys(sk.activePet).length === 0) {
    sk.activePet = null;
  }
  /* Migrate gathering → mining if old save */
  if (sk.gathering && sk.gathering.level && !sk.mining) {
    sk.mining = {
      level: sk.gathering.level,
      xp: sk.gathering.xp || 0
    };
    sk.gathering = null;
  }
  /* Ensure all new skills exist (v2.3.3041: at 1, as createDefaultLifeSkills -- the worker reads 0 as 1). */
  if (!sk.woodcutting) sk.woodcutting = {
    level: 1,
    xp: 0
  };
  if (!sk.fishing) sk.fishing = {
    level: 1,
    xp: 0
  };
  if (!sk.mining) sk.mining = {
    level: 1,
    xp: 0
  };
  if (!sk.blacksmithing) sk.blacksmithing = {
    level: 1,
    xp: 0
  };
  if (!sk.woodworking) sk.woodworking = {
    level: 1,
    xp: 0
  };
  if (!sk.gemCutting) sk.gemCutting = {
    level: 1,
    xp: 0
  };
  if (!sk.gems) sk.gems = {};
  if (!sk.resources) sk.resources = {};
  if (!sk.farmPlots) sk.farmPlots = {};
  if (!sk.dungeonClears) sk.dungeonClears = {};
  if (!sk.pets) sk.pets = [];
  /* v2.3.3041: heal a stored level 0 to 1 -- the worker already reads 0 as 1
     (`level || 1`), so a skill that showed "Lv 0" and then levelled to 2 now
     reads Lv 1 and levels to 2, the banner saying the level it really is */
  var _ls = ['woodcutting', 'fishing', 'mining', 'cooking', 'blacksmithing', 'woodworking', 'gemCutting', 'enchanting', 'farming', 'trapping'];
  for (var _i = 0; _i < _ls.length; _i++) {
    var _s = sk[_ls[_i]];
    if (_s && typeof _s === 'object' && !(Number(_s.level) >= 1)) _s.level = 1;
  }
  return sk;
}

/* §18.1 PET / TRAPPING SYSTEM */
export const PET_LOOT_RADIUS = 80; /* pixels — pet auto-collects loot within this range */
export const MAX_PET_SLOTS = 6;
export const TRAP_HP_THRESHOLD = 0.20; /* monster must be below 20% HP to trap */

/* ═══ PET EVOLUTION — merge two pets to create evolved form ═══ */
export const PET_EVOLUTION_TIERS = ['Base', 'Evolved', 'Ascended', 'Mythic'];
export const PET_EVOLVE_LEVEL_REQ = [1, 10, 25, 50]; /* min level for each tier */

export function evolvePet(pet1, pet2) {
  /* Both pets consumed, new evolved pet created */
  var higherLvl = Math.max(pet1.level, pet2.level);
  var tier = (pet1.evolutionTier || 0) >= (pet2.evolutionTier || 0) ? pet1.evolutionTier || 0 : pet2.evolutionTier || 0;
  var newTier = Math.min(tier + 1, PET_EVOLUTION_TIERS.length - 1);
  /* Inherit best traits */
  var names = ['Omega', 'Prime', 'Ultra', 'Mega', 'Nova', 'Rex', 'Alpha', 'Apex', 'Zenith', 'Arcane'];
  var prefix = PET_EVOLUTION_TIERS[newTier];
  return {
    id: 'pet-evo-' + Date.now() + '-' + Math.floor(Math.random() * 999),
    archetype: pet1.archetype,
    /* keep primary archetype */
    secondaryArchetype: pet2.archetype !== pet1.archetype ? pet2.archetype : null,
    element: pet1.element || pet2.element,
    secondaryElement: pet1.element && pet2.element && pet1.element !== pet2.element ? pet2.element : null,
    name: prefix + ' ' + names[Math.floor(Math.random() * names.length)],
    level: higherLvl + 2,
    /* evolution bonus */
    emoji: pet1.emoji,
    color: pet1.color,
    captured_at: Date.now(),
    personality: pet1.personality,
    evolutionTier: newTier,
    /* Combat stats scale with tier */
    combatPower: Math.ceil((higherLvl * 2 + newTier * 15) * (1 + newTier * 0.3)),
    /* Inherited element for enchanted attacks */
    enchantElement: null,
    /* set by enchantment system */
    enchantSlots: 1 + newTier /* higher tier = more enchant slots */
  };
}

/* ═══ PET ENCHANTMENT — slot elements for elemental attacks ═══ */
export const PET_ENCHANT_COST = {
  /* gem cost per enchant */
  common: {
    gem: 1,
    gold: 50
  },
  rare: {
    gem: 3,
    gold: 200
  },
  epic: {
    gem: 5,
    gold: 500
  }
};
export function enchantPet(pet, element, gemCount) {
  if (!pet || !element || !ELEMENTS[element]) return null;
  var maxSlots = pet.enchantSlots || 1;
  if (!pet._enchants) pet._enchants = [];
  if (pet._enchants.length >= maxSlots) return null;
  pet._enchants.push({
    element: element,
    power: 10 + (pet.level || 1) * 2 + (pet.evolutionTier || 0) * 15,
    ts: Date.now()
  });
  pet.enchantElement = element; /* primary attack element */
  return pet;
}

/* ═══ FURNITURE CRAFTING — woodworking expansion for farm house ═══ */
export const FURNITURE_RECIPES = [{
  id: 'bed',
  name: 'Wooden Bed',
  icon: '🛏️',
  woodCost: 5,
  goldCost: 30,
  wcLvl: 1,
  desc: 'Rest in style',
  statBuff: {
    wellRestedMult: 1.05
  }
}, {
  id: 'table',
  name: 'Oak Table',
  icon: '🪑',
  woodCost: 8,
  goldCost: 50,
  wcLvl: 5,
  desc: 'Organized workspace',
  statBuff: {
    craftSpeedMult: 1.1
  }
}, {
  id: 'bookshelf',
  name: 'Bookshelf',
  icon: '📚',
  woodCost: 12,
  goldCost: 80,
  wcLvl: 10,
  desc: 'Knowledge collection',
  statBuff: {
    xpMult: 1.03
  }
}, {
  id: 'forge_mini',
  name: 'Mini Forge',
  icon: '🔥',
  woodCost: 15,
  goldCost: 120,
  wcLvl: 15,
  desc: 'Forge at home',
  statBuff: {
    forgeCostMult: 0.9
  }
}, {
  id: 'trophy_case',
  name: 'Trophy Case',
  icon: '🏆',
  woodCost: 10,
  goldCost: 100,
  wcLvl: 12,
  desc: 'Display achievements',
  statBuff: {
    apMult: 1.05
  }
}, {
  id: 'enchant_table',
  name: 'Enchant Table',
  icon: '✨',
  woodCost: 20,
  goldCost: 200,
  wcLvl: 20,
  desc: 'Enchant at home',
  statBuff: {
    enchantBonus: 1
  }
}, {
  id: 'alchemy_set',
  name: 'Alchemy Set',
  icon: '⚗️',
  woodCost: 18,
  goldCost: 180,
  wcLvl: 18,
  desc: 'Brew potions',
  statBuff: {
    potionPower: 1.2
  }
}, {
  id: 'wardrobe',
  name: 'Wardrobe',
  icon: '👔',
  woodCost: 14,
  goldCost: 100,
  wcLvl: 14,
  desc: 'Cosmetic storage',
  statBuff: null
}, {
  id: 'pet_bed',
  name: 'Pet Bed',
  icon: '🐾',
  woodCost: 8,
  goldCost: 60,
  wcLvl: 8,
  desc: 'Pets recover faster',
  statBuff: {
    petPowerMult: 1.1
  }
}, {
  id: 'chandelier',
  name: 'Chandelier',
  icon: '💡',
  woodCost: 25,
  goldCost: 300,
  wcLvl: 25,
  desc: 'Brilliant illumination',
  statBuff: {
    luckMult: 1.02
  }
}, {
  id: 'weapon_rack',
  name: 'Weapon Rack',
  icon: '⚔️',
  woodCost: 16,
  goldCost: 150,
  wcLvl: 16,
  desc: 'Display weapons',
  statBuff: {
    stashSizeMult: 2
  }
}, {
  id: 'garden_box',
  name: 'Garden Box',
  icon: '🌱',
  woodCost: 6,
  goldCost: 40,
  wcLvl: 6,
  desc: 'Indoor growing',
  statBuff: {
    farmYieldMult: 1.1
  }
}];

/* Aggregate all owned furniture buffs into a single object */
export function getFurnitureBuffs(rpg) {
  var buffs = {
    wellRestedMult: 1,
    craftSpeedMult: 1,
    xpMult: 1,
    forgeCostMult: 1,
    apMult: 1,
    enchantBonus: 0,
    potionPower: 1,
    petPowerMult: 1,
    luckMult: 1,
    stashSizeMult: 1,
    farmYieldMult: 1
  };
  var owned = (rpg === null || rpg === void 0 ? void 0 : rpg._furniture) || {};
  FURNITURE_RECIPES.forEach(function (f) {
    if (owned[f.id] && f.statBuff) {
      Object.entries(f.statBuff).forEach(function (_ref) {
        var _ref2 = _slicedToArray(_ref, 2),
          k = _ref2[0],
          v = _ref2[1];
        if (typeof v === 'number') {
          if (k.includes('Mult')) buffs[k] = (buffs[k] || 1) * v;else buffs[k] = (buffs[k] || 0) + v;
        }
      });
    }
  });
  return buffs;
}

/* ═══ CLAN WARS — large-scale PvP territory system ═══ */
export const CLAN_WAR_DURATION = 1800000; /* 30 min */
export const CLAN_WAR_MIN_MEMBERS = 2; /* min clan members to start a war */
export const CLAN_WAR_ZONES = ['meadow', 'ember', 'mist', 'frost', 'thunder', 'hollows', 'sky', 'tidal'];
export const CLAN_WAR_REWARDS = {
  winner: {
    gold: 500,
    ap: 100
  },
  loser: {
    gold: 50,
    ap: 10
  },
  mvp: {
    gold: 200,
    ap: 50
  }
};
export function createClanWar(challengerClan, defenderClan, zoneId) {
  return {
    id: 'war-' + Date.now(),
    challenger: {
      tag: challengerClan.tag,
      name: challengerClan.name,
      score: 0,
      members: [],
      color1: challengerClan.color1
    },
    defender: {
      tag: defenderClan.tag,
      name: defenderClan.name,
      score: 0,
      members: [],
      color1: defenderClan.color1
    },
    zone: zoneId,
    status: 'active',
    startTime: Date.now(),
    endTime: Date.now() + CLAN_WAR_DURATION,
    killLog: [],
    winner: null
  };
}

/* ═══ GLADIATOR ARENA — cross-room single elimination tournament ═══ */
export const ARENA_ENTRY_FEE = 100; /* gold */
export const ARENA_CHAMPION_REWARD = {
  gold: 2000,
  ap: 500,
  title: 'Gladiator'
};
export const ARENA_WIN_REWARD = {
  gold: 50,
  ap: 10
}; /* per round win */
export const ARENA_POLL_INTERVAL = 3000; /* check server every 3s */
/* v2.3.1623: the IDLE background rate.  BroTown.jsx polls /api/arena/status
   from the 500 ms game loop for every player in the world, forever, whether
   or not they have ever touched the arena -- measured at 1,028 requests per
   player-hour, about a third of an idle player's entire request bill, and it
   is HTTP so it bills 1:1 with no WebSocket discount.
   Players who are actually involved (queued, in a live tournament, or
   holding a bet that hasn't paid out) keep the 3 s rate.  Everyone else
   drops to this, a ~95% cut.  It is a slow poll rather than none at all
   because the arena BET PAYOUT fires only from inside that poll's callback
   (BroTown.jsx §BET) -- a spectator who bet without entering would never be
   credited if the poll stopped entirely.  The panel itself stays live at the
   fast rate independently: PartyPanel polls on its own while it is open. */
/* v2.3.1635: 60s -> 5 min.  A player with NO arena involvement has
   nothing this poll can tell them -- entering the arena goes through the
   panel, which polls at the fast rate on its own, and anyone holding an
   unsettled bet counts as involved and stays on the 3 s path. */
export const ARENA_IDLE_POLL_INTERVAL = 300000; /* 5 min when uninvolved */

/* ═══ LIFE SKILL GUILDS — §GUILD ═══ */
/* Each life skill has its own guild with NPC guildmaster, rank progression, quests, titles */
export const SKILL_GUILDS = {
  woodcutting: {
    name: "Lumberjack's Lodge",
    icon: '🪓',
    color: '#8B6914',
    master: 'Guildmaster Oak',
    masterColor: '#6b4226'
  },
  fishing: {
    name: "Angler's Circle",
    icon: '🎣',
    color: '#3498DB',
    master: 'Guildmaster Marina',
    masterColor: '#2980B9'
  },
  mining: {
    name: "Stonecutter's Union",
    icon: '⛏️',
    color: '#795548',
    master: 'Guildmaster Flint',
    masterColor: '#5D4037'
  },
  farming: {
    name: "Grower's Guild",
    icon: '🌾',
    color: '#4CAF50',
    master: 'Guildmaster Sage',
    masterColor: '#2E7D32'
  },
  cooking: {
    name: "Chef's Academy",
    icon: '🍳',
    color: '#ea580c',
    master: 'Guildmaster Ember',
    masterColor: '#BF360C'
  },
  blacksmithing: {
    name: "Anvil Brotherhood",
    icon: '🔨',
    color: '#b0b0b0',
    master: 'Guildmaster Forge',
    masterColor: '#757575'
  },
  woodworking: {
    name: "Carpenter's Circle",
    icon: '🪚',
    color: '#A1887F',
    master: 'Guildmaster Cedar',
    masterColor: '#795548'
  },
  gemCutting: {
    name: "Jeweler's Eye",
    icon: '💎',
    color: '#a855f7',
    master: 'Guildmaster Prism',
    masterColor: '#7E57C2'
  },
  enchanting: {
    name: "Arcane Order",
    icon: '✨',
    color: '#9333ea',
    master: 'Guildmaster Rune',
    masterColor: '#6A1B9A'
  },
  trapping: {
    name: "Beastmaster's Lodge",
    icon: '🪤',
    color: '#f97316',
    master: 'Guildmaster Claw',
    masterColor: '#E65100'
  }
};
export const GUILD_RANKS = [{
  rank: 0,
  title: 'Novice',
  minLvl: 1,
  ap: 0,
  color: '#8B9695'
}, {
  rank: 1,
  title: 'Apprentice',
  minLvl: 10,
  ap: 25,
  color: '#8B9695'
}, {
  rank: 2,
  title: 'Journeyman',
  minLvl: 25,
  ap: 50,
  color: '#3b82f6'
}, {
  rank: 3,
  title: 'Adept',
  minLvl: 40,
  ap: 100,
  color: '#22c55e'
}, {
  rank: 4,
  title: 'Expert',
  minLvl: 55,
  ap: 150,
  color: '#a855f7'
}, {
  rank: 5,
  title: 'Master',
  minLvl: 70,
  ap: 250,
  color: '#f5c542'
}, {
  rank: 6,
  title: 'Grandmaster',
  minLvl: 85,
  ap: 400,
  color: '#ff5e6c'
}, {
  rank: 7,
  title: 'Legendary',
  minLvl: 100,
  ap: 500,
  color: '#F1C40F'
}, {
  rank: 8,
  title: 'Transcendent',
  minLvl: 150,
  ap: 750,
  color: '#00d4b8'
}];

/* Guild quest templates — each skill gets these at specific ranks */
export const GUILD_QUESTS = [{
  rankReq: 0,
  title: 'First Steps',
  desc: 'Reach Lv5 in this skill',
  checkLvl: 5,
  reward: {
    gold: 30,
    ap: 10
  }
}, {
  rankReq: 1,
  title: 'Finding Your Rhythm',
  desc: 'Reach Lv15 in this skill',
  checkLvl: 15,
  reward: {
    gold: 80,
    ap: 25
  }
}, {
  rankReq: 2,
  title: 'Dedicated Practice',
  desc: 'Reach Lv30 in this skill',
  checkLvl: 30,
  reward: {
    gold: 150,
    ap: 40
  }
}, {
  rankReq: 3,
  title: 'True Calling',
  desc: 'Reach Lv50 in this skill',
  checkLvl: 50,
  reward: {
    gold: 300,
    ap: 75
  }
}, {
  rankReq: 4,
  title: 'Master\'s Trial',
  desc: 'Reach Lv70 in this skill',
  checkLvl: 70,
  reward: {
    gold: 500,
    ap: 150
  }
}, {
  rankReq: 5,
  title: 'Beyond Mastery',
  desc: 'Reach Lv90 in this skill',
  checkLvl: 90,
  reward: {
    gold: 800,
    ap: 250
  }
}, {
  rankReq: 6,
  title: 'Legendary Artisan',
  desc: 'Reach Lv100 in this skill',
  checkLvl: 100,
  reward: {
    gold: 1200,
    ap: 400
  }
}, {
  rankReq: 7,
  title: 'Transcendence',
  desc: 'Reach Lv150 in this skill',
  checkLvl: 150,
  reward: {
    gold: 2000,
    ap: 750
  }
}];
export function getGuildRank(skillLevel) {
  var rank = GUILD_RANKS[0];
  for (var _i11 = 0, _GUILD_RANKS = GUILD_RANKS; _i11 < _GUILD_RANKS.length; _i11++) {
    var r = _GUILD_RANKS[_i11];
    if (skillLevel >= r.minLvl) rank = r;
  }
  return rank;
}
export function getGuildQuest(skillKey, rpg) {
  var _rpg$lifeSkills2;
  var skill = rpg === null || rpg === void 0 || (_rpg$lifeSkills2 = rpg.lifeSkills) === null || _rpg$lifeSkills2 === void 0 ? void 0 : _rpg$lifeSkills2[skillKey];
  if (!skill) return null;
  var guildProgress = rpg._guildProgress || {};
  var completed = guildProgress[skillKey] || 0; /* index of last completed quest */
  var quest = GUILD_QUESTS[completed];
  if (!quest) return null; /* all done */
  return { ...quest,
    skillKey: skillKey,
    currentLvl: skill.level,
    complete: skill.level >= quest.checkLvl
  };
}

/* ═══ UNDERWATER DIVING — §DIVE ═══ */
/* Tidal zone swimming becomes 2D side-scroller with air meter */
export const DIVE_MAX_AIR = 100; /* 100 units = ~20 seconds underwater */
export const DIVE_AIR_DRAIN = 0.08; /* per frame (~60fps) = ~20s of air */
export const DIVE_AIR_REFILL = 2.0; /* per frame at surface */
export const DIVE_DAMAGE_RATE = 2; /* HP per second when out of air */
export const DIVE_DEPTH_LAYERS = 3; /* visual parallax layers */
export const DIVE_TREASURE_CHANCE = 0.002; /* per frame, chance of finding underwater treasure */

/* ═══ ARENA SPECTATOR BETTING — §BET ═══ */
export const ARENA_BET_MIN = 10;
export const ARENA_BET_MAX = 5000;

/* ═══ COMMUNITY FEEDBACK — §FEED ═══ */
export const FEEDBACK_CATEGORIES = [{
  id: 'bug',
  label: '🐛 Bug',
  color: '#ff5e6c',
  desc: 'Something broken'
}, {
  id: 'balance',
  label: '⚖️ Balance',
  color: '#f5c542',
  desc: 'Too strong/weak'
}, {
  id: 'remove',
  label: '🗑️ Remove',
  color: '#8B9695',
  desc: 'Take this out'
}, {
  id: 'add',
  label: '➕ Add',
  color: '#3dd497',
  desc: 'New feature idea'
}, {
  id: 'qol',
  /* v2.3.3481: the 2026-10-19 UI review -- "QoL" is gamer shorthand a new
     player may not know; the chip says Improve.  The id stays 'qol' (the
     worker checks ids, feedback.js VALID_CATEGORIES), so old reports keep
     their kind and read Improve on the board. */
  label: '✨ Improve',
  color: '#a78bfa',
  desc: 'Quality of life'
}, {
  id: 'praise',
  label: '❤️ Praise',
  color: '#ea580c',
  desc: 'Something great'
}];
export const FEEDBACK_TOPICS = [{
  id: 'combat',
  label: '⚔️ Combat',
  desc: 'Fighting, weapons, elements'
}, {
  id: 'arena',
  label: '🏟️ Arena',
  desc: 'Gladiator tournament'
}, {
  id: 'guilds',
  label: '🏛️ Guilds',
  desc: 'Life skill guilds + ranks'
}, {
  id: 'pets',
  label: '🐾 Pets',
  desc: 'Capture, evolution, enchant'
}, {
  id: 'crafting',
  label: '🔨 Crafting',
  desc: 'Blacksmith, woodwork, cooking'
}, {
  id: 'marketplace',
  label: '🏪 Marketplace',
  desc: 'Trading, buy/sell orders'
}, {
  id: 'dungeons',
  label: '🐉 Dungeons',
  desc: 'Dungeons + custom workshop'
}, {
  id: 'clans',
  label: '🏰 Clans',
  desc: 'Clans + clan wars'
}, {
  id: 'pvp',
  label: '💀 PvP',
  desc: 'PvP and duels'
}, {
  id: 'zones',
  label: '🗺️ Zones',
  desc: 'Zones, biomes, diving'
}, {
  id: 'farm',
  label: '🌾 Farm',
  desc: 'Farm, house, furniture'
}, {
  id: 'ui',
  label: '🖥️ UI/Controls',
  desc: 'Interface, mobile, desktop'
}, {
  id: 'social',
  label: '👥 Social',
  desc: 'Chat, emotes, friends'
}, {
  id: 'progression',
  label: '📊 Progression',
  desc: 'Leveling, XP, achievements'
}, {
  id: 'other',
  label: '💭 Other',
  desc: 'Anything else'
}];

/* ═══ ANNIVERSARY ITEMS — §ANNIV ═══ */
/* Discontinued tradeable cosmetics. One per account. Drop on anniversary date. */
export const ANNIVERSARY_ITEMS = [{
  id: 'og_bro_cape',
  year: 1,
  name: 'OG Bro Cape',
  emoji: '🏴',
  desc: 'Black and gold cape — awarded to players present on the first anniversary.',
  colors: {
    primary: '#1a1a1a',
    accent: '#d4a030',
    trim: '#f5c542',
    glow: 'rgba(212,160,48,.3)'
  },
  type: 'cape',
  rarity: 'legendary',
  /* Drop window: anniversary date ± 24 hours */
  dropMonth: null,
  dropDay: null /* set to actual launch date when known */
}
/* Future years — add entries here */
/* { id:'year2_wings', year:2, name:'Celestial Wings', emoji:'🪽', ... }, */];

/* Check if an anniversary item should drop today */
export function checkAnniversaryDrop(rpg) {
  if (!rpg) return null;
  if (!rpg._anniversaryItems) rpg._anniversaryItems = [];
  var now = new Date();
  var _loop = function _loop() {
      var item = _ANNIVERSARY_ITEMS[_i12];
      /* Skip if already owned */
      if (rpg._anniversaryItems.find(function (a) {
        return a.id === item.id;
      })) return 0; // continue
      /* For Year 1: drop is always available until first anniversary passes */
      /* In production, check: now.getMonth()===item.dropMonth && now.getDate()===item.dropDay */
      /* For now: Year 1 cape drops for everyone (first launch period) */
      if (item.year === 1 && !rpg._anniversaryItems.find(function (a) {
        return a.id === item.id;
      })) {
        return {
          v: item
        };
      }
    },
    _ret;
  for (var _i12 = 0, _ANNIVERSARY_ITEMS = ANNIVERSARY_ITEMS; _i12 < _ANNIVERSARY_ITEMS.length; _i12++) {
    _ret = _loop();
    if (_ret === 0) continue;
    if (_ret) return _ret.v;
  }
  return null;
}

/* ═══ ELEMENTAL MINIGAMES — §MINI ═══ */
/* 2-4 player timed minigames on the farm, one theme per element */
export const MINIGAME_DURATION = 45000; /* 45 seconds */
export const MINIGAME_MIN_PLAYERS = 1; /* 1 for testing, 2 for production */
export const MINIGAME_MAX_PLAYERS = 4;
export const MINIGAME_ENTRY_FEE = 25; /* gold */

export const ELEMENTAL_MINIGAMES = [{
  id: 'flame_dodge',
  element: 'flame',
  name: 'Lava Dodge',
  icon: '🌋',
  color: '#C0392B',
  desc: 'Dodge falling lava rocks. Last one standing wins!',
  mechanic: 'dodge',
  /* timing-based dodge */
  spawnRate: 800,
  /* ms between hazards */
  scoreType: 'survival' /* score = time survived */
}, {
  id: 'frost_reflect',
  element: 'frost',
  name: 'Ice Deflect',
  icon: '❄️',
  color: '#2980B9',
  desc: 'Block incoming ice shards with precise timing.',
  mechanic: 'block',
  spawnRate: 600,
  scoreType: 'blocks' /* score = successful blocks */
}, {
  id: 'storm_strike',
  element: 'storm',
  name: 'Lightning Strike',
  icon: '⚡',
  color: '#8E44AD',
  desc: 'Hit targets when they flash. Speed and accuracy!',
  mechanic: 'attack',
  spawnRate: 700,
  scoreType: 'hits' /* score = targets hit */
}, {
  id: 'venom_rhythm',
  element: 'venom',
  name: 'Poison Pulse',
  icon: '🧪',
  color: '#27AE60',
  desc: 'Match the rhythm of poison pulses. Don\'t miss a beat!',
  mechanic: 'rhythm',
  spawnRate: 500,
  scoreType: 'streak' /* score = longest combo */
}, {
  id: 'stone_smash',
  element: 'stone',
  name: 'Rock Crusher',
  icon: '🪨',
  color: '#795548',
  desc: 'Smash rocks in order from smallest to largest.',
  mechanic: 'sequence',
  spawnRate: 900,
  scoreType: 'correct' /* score = correct sequences */
}, {
  id: 'wind_catch',
  element: 'wind',
  name: 'Gust Catcher',
  icon: '🌬️',
  color: '#7F8C8D',
  desc: 'Catch wind orbs as they fly across. Don\'t grab decoys!',
  mechanic: 'catch',
  spawnRate: 400,
  scoreType: 'caught' /* score = orbs caught minus decoys */
}, {
  id: 'water_dive',
  element: 'water',
  name: 'Pearl Diver',
  icon: '🫧',
  color: '#3498DB',
  desc: 'Dive for pearls. Surface for air before drowning!',
  mechanic: 'resource',
  /* manage air while collecting */
  spawnRate: 1000,
  scoreType: 'pearls' /* score = pearls collected */
}];
export function createMinigameInstance(gameId, hostId, hostName) {
  var game = ELEMENTAL_MINIGAMES.find(function (g) {
    return g.id === gameId;
  });
  if (!game) return null;
  return {
    id: 'mg-' + Date.now(),
    gameId: gameId,
    gameName: game.name,
    element: game.element,
    icon: game.icon,
    color: game.color,
    mechanic: game.mechanic,
    host: {
      id: hostId,
      name: hostName
    },
    players: [{
      id: hostId,
      name: hostName,
      score: 0,
      alive: true
    }],
    status: 'waiting',
    /* waiting | countdown | active | ended */
    startTime: null,
    endTime: null,
    hazards: [],
    /* active hazards/targets */
    _nextSpawn: 0,
    winner: null
  };
}


/* Create a pet from a defeated/weakened monster */
export function createPet(monster) {
  var names = ['Nibbles', 'Chompy', 'Sparky', 'Dusty', 'Wispy', 'Bubbles', 'Frosty', 'Ember', 'Shade', 'Glimmer', 'Mossy', 'Rocky', 'Zippy', 'Gloop', 'Rumble'];
  return {
    id: 'pet-' + Date.now() + '-' + Math.floor(Math.random() * 999),
    archetype: monster.archetype || monster.type || 'fodder',
    element: monster.element || null,
    name: names[Math.floor(Math.random() * names.length)],
    level: monster.level || 1,
    emoji: monster.emoji || '🟢',
    color: monster.color || '#3dd497',
    captured_at: Date.now(),
    /* Pet personality — affects idle behavior */
    personality: ['playful', 'lazy', 'curious', 'anxious', 'bold'][Math.floor(Math.random() * 5)]
  };
}

/* §18.3 Minigame system — timing bar used by gathering, cooking, enchanting, trapping */
/* Returns: 'perfect' (center), 'good' (near center), 'ok' (hit zone), 'miss' (outside) */
export function evaluateMinigame(progress, target, targetSize) {
  var dist = Math.abs(progress - target);
  if (dist <= targetSize * 0.2) return 'perfect';
  if (dist <= targetSize * 0.5) return 'good';
  if (dist <= targetSize) return 'ok';
  return 'miss';
}
export const MINIGAME_REWARDS = {
  perfect: {
    xpMult: 2.0,
    yieldMult: 2,
    label: 'PERFECT!',
    color: '#f5c542'
  },
  good: {
    xpMult: 1.5,
    yieldMult: 1,
    label: 'Good!',
    color: '#3dd497'
  },
  ok: {
    xpMult: 1.0,
    yieldMult: 1,
    label: 'OK',
    color: '#8B9695'
  },
  miss: {
    xpMult: 0.3,
    yieldMult: 0,
    label: 'Miss!',
    color: '#ff5e6c'
  }
};

/* ═══ EXTRACTION (v2.3.229+) ═══
   Replaces the modal minigames with an in-world windowed-swipe loop.
   Variable open delay creates the dynamic event window; high-level
   players see it compress, low-level players see it stretch. Jitter
   keeps the exact ms non-deterministic so the loop can't be cleanly
   timed by a bot. */
export const EXTRACT_WINDOW_MS = 3500;       /* phase-2 gesture window once cue appears
                                                (widened from 1500 for the sustained
                                                "keep the motion going" meter) */
export const EXTRACT_CANCEL_R  = 110;        /* px from node before walk-away cancel.
                                                v2.3.854: 90 -> 110 so the mining
                                                stance (~86px above the vein, to line
                                                the swing up with the ore) doesn't sit
                                                on the cancel boundary. Matches the
                                                server NODE_STRIKE_RANGE (110). */
export const EXTRACT_OPEN_MIN  = 2000;       /* floor at fully over-leveled */
export const EXTRACT_OPEN_MAX  = 10000;      /* ceiling at very under-leveled */
export const EXTRACT_OPEN_BASE = 4000;       /* level == tier */
export const EXTRACT_JITTER    = 0.15;       /* ±15% jitter on each open delay */
/* Phase-2 is a sustained gesture: the player repeats the skill motion to fill a
   meter. REPS_TARGET reps complete the extraction. Per-skill so each can be tuned
   independently (e.g. fishing reels feel right a touch shorter). */
/* v2.3.1915 (owner: "increase the speed of the fishing gesture a bit"):
   fishing 2 -> 1.5 full finger-circles.

   Expressed as the TARGET rather than as a gain on the accumulator, because
   the accumulator is also what drives the crank's rotation — one finger
   circle is one crank turn (ExtractionSwipeLayer's cueFrame01), and that
   1:1 mapping is what makes the reel follow the finger. Multiplying the
   accumulator would have sped the meter and spun the crank at the same time,
   so the handle would no longer track the hand turning it.

   Fishing is the only circular gesture, so lowering it does not touch the
   stroke skills' feel. 1.5 keeps a full turn plus a half — still plainly a
   cranking motion rather than a flick. */
export const EXTRACT_REPS_TARGET = { mining: 3, woodcutting: 3, fishing: 1.5, cooking: 1 };
export const EXTRACT_REPS_DEFAULT = 3;

/* ═══ v2.3.2956: GATHERING HITS — THE WIND-UP IS A RUN OF HITS ═══
   Owner: "the resource has something akin to an hp bar and the player ticks
   away at it and the tick range is determined by their skill level ... level
   1 would do 1 tick per second (or whatever interval makes the most sense)
   until the 10 ticks assigned to the resource are exhausted.  At that point
   the user would have to do the gesture."  "Just add it for every resource
   gathering process."

   Behind caps.gatherhits the worker rolls the hits (server/src/gathering.js
   GATHER_HITS) and this side PLAYS them: one hit per swing of the art, each
   landing on the blow the player watches -- which is why the interval is
   not the owner's placeholder second.  The swing loops are FREE-RUNNING on
   Date.now() (entityRenderer's mine pose, effectsRenderer's chopper), so a
   hit is simply scheduled on the next blow instant of that clock: no
   animation is restarted or retimed, and nothing pops when a plan arrives.

     mining       ms  650 = playerSprites MINE_DURATION_MS (the pose loop);
                  the pick lands ENTERING frame 4 of 14 (effectsRenderer's
                  `_crossedFrame(_mL, _mk, 4)`): 4/14 x 650 = 185.7 -> 186.
     woodcutting  ms  540 = 12 played frames x CHOP_FRAME_MS 45; the axe bites
                  on CHOP_STRIKE_K 9 (405 ms) and its sample + chips go 200 ms
                  later (`_chopLead`) -- 605 ms, i.e. 65 into the next loop.
     fishing      ms  650: the rod's sway has no blow, so a nibble on an even
                  beat, the pick's pace.  A nibble draws no splash and makes
                  no sound (owner: "reeling is the ONLY splash moment").
     cooking      ms  650 (owner: "Make it appear for cooking too"): the cook's
                  pan-shake has no blow either.  What the pan DOES have is its
                  grease, popping on a 650 ms beat through the wind-up
                  (effectsRenderer `_greaseGap`) -- so in a cook the grease
                  pops ON each hit instead of on its own clock, and the
                  number and the pop are one event whatever the phase.  The
                  fish has the hit points (the worker's _planCookHits).

   `ms` is mirrored by the worker (GATHER_HITS.MS), which validates the
   strike against (hits - 1) swings (a cook is not held to it -- see
   _planCookHits); mirror-audit.test.mjs pins the two
   together AND pins the renderer numbers quoted above, so a retimed
   animation cannot quietly slide the numbers off the blows. */
export const GATHER_SWING = {
  mining:      { ms: 650, blowAt: 186 },
  woodcutting: { ms: 540, blowAt: 65 },
  fishing:     { ms: 650, blowAt: 0 },
  cooking:     { ms: 650, blowAt: 0 },
};
/* How long a started harvest waits for the worker's plan before it gives up
   and runs the old timer (a refused start, a lost socket, a worker that
   stopped advertising the cap mid-session).  A plan normally lands in one
   round trip -- well inside the first swing. */
export const GATHER_HIT_PLAN_WAIT_MS = 2500;
/* The first hit never lands sooner than this after the plan does, so the
   number cannot pop before the swing that carries it has visibly started. */
export const GATHER_HIT_LEAD_MS = 90;
/* ...and the window opens this long AFTER the last hit, not on it.  At
   `ready` the body freezes on the raised pose (the owner's "stop animating
   until you perform the gesture", gesture-cue.md), so opening on the very
   frame of the last hit froze the pick a hair before it landed: the final
   number popped on a blow nobody saw, with no clink and no debris
   (mp-gatherhits measured the missing strike).  The pick's strike frames
   run 186-279 ms into its loop, so 220 ms lets the blow land and the debris
   fly before the cue takes over.  Only ever LATER than the worker's bound
   ((hits - 1) swings), so it costs the anticheat nothing. */
export const GATHER_HIT_SETTLE_MS = 220;

/* The worker's own HP per tier (GATHER_HITS.HP_PER_TIER x (tier + 1)), for
   the HP bar's denominator before a plan has said so.  Display only: the
   plan's `hp` is what is drawn the moment it arrives.
   v2.3.3251: by the node's TYPE and tier too -- each tier twice as long as
   the one before at the level it opens (lifeSkills.js GATHER_NODE_HP, the
   worker's gatherNodeHp, mirror-audit holding the two together); a type or
   tier not in the table, a cook's campfire, or `table` false (a worker
   without caps.nodehp: gatherNodeHpFor) keep 5 x (tier + 1). */
export function gatherNodeHp(tierLvl, nodeType, table) {
  var t = Math.max(1, Math.floor(Number(tierLvl) || 1));
  var has = Object.prototype.hasOwnProperty;
  var row = (table !== false && typeof nodeType === 'string' && has.call(GATHER_NODE_HP, nodeType)) ? GATHER_NODE_HP[nodeType] : null;
  if (row && has.call(row, t)) return row[t];
  return 5 * (t + 1);
}
/* ...as THIS worker rolls it: the table only against one that says so
   (caps.nodehp, v2.3.3251) -- an older worker's plans are 5 x (tier + 1). */
export function gatherNodeHpFor(S, tierLvl, nodeType) {
  return gatherNodeHp(tierLvl, nodeType, !!(S && S._serverCaps && S._serverCaps.nodehp));
}
/* v2.3.3251: what a harvest of `node` PAYS, as THIS worker pays it -- the
   game's "+N Mining XP".  The tier's XP (GATHER_TIER_XP with caps.tierxp, the
   old formula without), times the accuracy grade's `xpMult`, then faded when
   the resource's level is 5 or more below `level`, the skill's level BEFORE
   this harvest's XP lands (with caps.xpdecay).  The worker's
   gathering.js _harvestXpPaid; mirror-audit holds the two to each other. */
export function harvestXpFor(S, node, level, xpMult) {
  var caps = (S && S._serverCaps) || {};
  var tier = node && (node.gatherLvl || node.tierLvl);
  var xp = Math.ceil(harvestBaseXp(tier, !!caps.tierxp) * (Number(xpMult) || 1));
  if (!xpDecayOn(S)) return xp;
  var need = (node && node.reqLvl) || gatherReqLvl(node && node.nodeType, tier);
  return xpAfterDecay(xp, xpDecayMult(Math.max(1, Math.floor(Number(level) || 1)), need));
}
/* v2.3.3251: the longest plan the game plays (applyGatherHits); a longer one
   drops to the timer.  At least the worker's GATHER_HITS.MAX_HITS, which
   mirror-audit holds it to, so no plan the worker sends is refused. */
export var GATHER_PLAN_MAX = 200;

/* When each of `n` hits lands, on the blow instants of `skill`'s free-running
   swing, starting no sooner than GATHER_HIT_LEAD_MS after `fromMs`.  Pure, so
   the mirror audit can import it. */
export function gatherHitTimes(skill, fromMs, n) {
  var sw = GATHER_SWING[skill];
  if (!sw || !(n > 0)) return [];
  var t = fromMs + GATHER_HIT_LEAD_MS;
  var first = t + ((((sw.blowAt - t) % sw.ms) + sw.ms) % sw.ms);
  var out = [];
  for (var i = 0; i < n; i++) out.push(first + i * sw.ms);
  return out;
}

export function computeOpenDelay(skillLevel, nodeTier) {
  var lvl = Number(skillLevel) || 0;
  var tier = Number(nodeTier) || 1;
  var gap = tier - lvl;
  var base;
  if (gap > 0) {
    base = EXTRACT_OPEN_BASE + gap * 1200;
  } else if (gap < 0) {
    base = EXTRACT_OPEN_BASE + gap * 250;
  } else {
    base = EXTRACT_OPEN_BASE;
  }
  if (base < EXTRACT_OPEN_MIN) base = EXTRACT_OPEN_MIN;
  if (base > EXTRACT_OPEN_MAX) base = EXTRACT_OPEN_MAX;
  var j = 1 + (Math.random() * 2 - 1) * EXTRACT_JITTER;
  return Math.round(base * j);
}

/* Award life skill XP */
export function awardSkillXp(skills, skillName, amount) {
  var skill = skills[skillName];
  if (!skill) return false;
  skill.xp += amount;
  var leveled = false;
  /* ═══ v2.3.3041: THE SAME ARITHMETIC AS THE WORKER, LEVEL 0 INCLUDED ═══
     Owner: "The level up notification shows the wrong skill level (shows
     level 1 was you level up from 1 to 2)."  A new skill starts at level 0
     here (createDefaultLifeSkills) and the worker's _addLifeSkillXp reads it
     as 1 (`level || 1`): its first level costs 500 there and lands on 2.  This
     loop charged skillXpRequired(0) = 463 and landed on 1 -- so the banner,
     which fires from THIS prediction, said "Level 1" while the worker made it
     2, and the echo that followed could even roll the bar back and fire a
     second "Level 1" on the next harvest.  `level || 1` on both sides now
     (mirror-audit "life-skill levels" pins the pair), and migrateLifeSkills
     heals a stored 0 to 1, so a new skill reads Lv 1 and first levels to 2. */
  while (skill.xp >= skillXpRequired(skill.level || 1)) {
    skill.xp -= skillXpRequired(skill.level || 1);
    skill.level = (skill.level || 1) + 1;
    leveled = true;
  }
  return leveled;
}
export const addLifeSkillXp = awardSkillXp;

/* Add resource to inventory */
export function addResource(skills, element, type, tier, amount) {
  var key = element + '_' + type + '_' + tier;
  skills.resources[key] = (skills.resources[key] || 0) + (amount || 1);
}

/* Get resource count */
export function getResource(skills, element, type, tier) {
  return skills.resources[element + '_' + type + '_' + tier] || 0;
}

/* Check if player has cleared a dungeon depth for a zone */
export function hasDungeonClear(skills, zoneId, depthId) {
  return !!skills.dungeonClears[zoneId + '_' + depthId];
}

/* Get maximum accessible depth tier for a zone */
export function getMaxDepth(skills, zoneId) {
  for (var i = DEPTH_TIERS.length - 1; i >= 0; i--) {
    var dt = DEPTH_TIERS[i];
    if (!dt.gate) return i; /* shallow is always accessible */
    if (hasDungeonClear(skills, zoneId, dt.gate)) return i;
  }
  return 0;
}


export const TILE_SOLID = new Set([2, 3, 4, 7, 11, 13]); /* can't walk through (fence + house are solid) */

/* ═══ ZONE TRANSITION ═══ */
export function spawnMonstersForZone(zone, levelMod) {
  var monsters = [];
  if (!zone.spawns) return monsters;
  var W = zone.w * TILE,
    H = zone.h * TILE;
  var margin = 4 * TILE;
  var lm = levelMod || 0;
  var idx = 0;
  zone.spawns.forEach(function (_ref3) {
    var arch = _ref3.arch,
      count = _ref3.count;
    for (var i = 0; i < count; i++) {
      var x = margin + Math.random() * (W - margin * 2);
      var y = margin + Math.random() * (H - margin * 2);
      var depthPct = Math.max(0, Math.min(1, y / H));
      var baseLvl = (zone.level[0] || 1) + lm;
      var maxLvl = (zone.level[1] || 10) + lm;
      /* v2.3.1147: entrance ramp -- mirrors _spawnZoneMonsters in
         server/src/index.js (shallowest 15% spawns up to -4 below the
         band floor so zone entries aren't an instant wall). */
      var ramp = depthPct < 0.15 ? Math.round((1 - depthPct / 0.15) * 4) : 0;
      var lvl = Math.max(1, Math.round(baseLvl + depthPct * (maxLvl - baseLvl)) - ramp);
      var m = createMonster('m-' + zone.id + '-' + idx, arch, lvl, x, y, zone.element);
      m.curHp = m.hp;
      m.type = arch;
      /* Zone variant skin (e.g. fodder -> fireGoblin in ember).  Pure
         archetype-name swap; stats are already done by createMonster
         since the variant is also a real ARCHETYPES entry. */
      applyZoneVariant(m, zone.id);
      monsters.push(m);
      idx++;
    }
  });
  return monsters;
}

/* Legacy compat — old code references these */
export const SPEED = 2.5;
export const ANIM_LERP = 0.3;
export const SAFE_ZONE_RADIUS = 300;
export const RESPAWN_INVULN = 20000;
/* §5.5 Death penalty — escalating respawn + inventory scatter */
export const RESPAWN_BASE = 5000; /* 5s base respawn */
export const RESPAWN_ESCALATE = 2000; /* +2s per recent death */
export const RESPAWN_ESCALATE_WINDOW = 120000; /* 120s window for escalation */
export const RESPAWN_MAX = 15000; /* 15s max respawn */
export const DEATH_SCATTER_RECOVERY = 30000; /* 30s to recover scattered items */
export const DEATH_GOLD_PENALTY = 0.10; /* lose 10% gold */
/* §4 Weapon stash — hold dropped weapons for compare/swap */
export let WEAPON_STASH_MAX = 8; /* v2.3.4224: a LIVE binding -- the worker's caps.bagWeapons (140; an older worker says nothing, so 8) sets it, every importer follows */
export function setWeaponStashMax(n) { WEAPON_STASH_MAX = (typeof n === 'number' && n >= 1 && n <= 1000) ? Math.floor(n) : 8; }

/* Legacy BUILDINGS array mapped from TOWN_BUILDINGS for render code */
export const BUILDINGS = TOWN_BUILDINGS.map(function (b) {
  return { ...b };
});

/* ═══ CUSTOM DUNGEON CREATOR — §DNG ═══ */
/* Content packs — built-in catalog of monster skins, terrain themes, decorations */
export const DUNGEON_TERRAIN_PACKS = [{
  id: 'stone_halls',
  name: 'Stone Halls',
  free: true,
  icon: '🏰',
  ground: '#3a3a3a',
  path: '#5a5a5a',
  wall: '#2a2a2a',
  accent: '#6a5a4a',
  desc: 'Classic dungeon corridors'
}, {
  id: 'lava_pit',
  name: 'Lava Pit',
  free: true,
  icon: '🌋',
  ground: '#4a2a1a',
  path: '#6a4a2a',
  wall: '#2a1a0a',
  accent: '#c04020',
  desc: 'Molten rivers and charred stone',
  reqBoss: 'ember'
}, {
  id: 'ice_cavern',
  name: 'Ice Cavern',
  free: true,
  icon: '❄️',
  ground: '#4a5a6a',
  path: '#7a8a9a',
  wall: '#2a3a4a',
  accent: '#90c0e0',
  desc: 'Frozen crystalline caves',
  reqBoss: 'frost'
}, {
  id: 'toxic_swamp',
  name: 'Toxic Swamp',
  free: true,
  icon: '🧪',
  ground: '#2a3a1a',
  path: '#4a5a2a',
  wall: '#1a2a0a',
  accent: '#40a030',
  desc: 'Bubbling poison pools',
  reqBoss: 'mist'
}, {
  id: 'thunder_spire',
  name: 'Thunder Spire',
  free: true,
  icon: '⚡',
  ground: '#3a3a4a',
  path: '#5a5a6a',
  wall: '#2a2a3a',
  accent: '#8060c0',
  desc: 'Crackling storm energy',
  reqBoss: 'thunder'
}, {
  id: 'crystal_mine',
  name: 'Crystal Mine',
  free: true,
  icon: '💎',
  ground: '#3a3a3a',
  path: '#4a4a5a',
  wall: '#2a2a2a',
  accent: '#80a0c0',
  desc: 'Glittering gem deposits',
  reqBoss: 'hollows'
}, {
  id: 'sky_temple',
  name: 'Sky Temple',
  free: true,
  icon: '☁️',
  ground: '#5a6a7a',
  path: '#8a9aaa',
  wall: '#4a5a6a',
  accent: '#b0c0d0',
  desc: 'Floating island ruins',
  reqBoss: 'sky'
}, {
  id: 'coral_reef',
  name: 'Coral Reef',
  free: true,
  icon: '🐚',
  ground: '#2a4a5a',
  path: '#3a6a7a',
  wall: '#1a3a4a',
  accent: '#40a0c0',
  desc: 'Underwater caverns',
  reqBoss: 'tidal'
}, {
  id: 'void_realm',
  name: 'Void Realm',
  free: false,
  icon: '🕳️',
  ground: '#0a0a1a',
  path: '#1a1a2a',
  wall: '#050510',
  accent: '#4020a0',
  desc: 'Reality-warped dimension',
  cost: 500
}, {
  id: 'golden_palace',
  name: 'Golden Palace',
  free: false,
  icon: '👑',
  ground: '#5a4a2a',
  path: '#8a7a4a',
  wall: '#3a3018',
  accent: '#d4a030',
  desc: 'Opulent treasure vaults',
  cost: 800
}, {
  id: 'bone_crypt',
  name: 'Bone Crypt',
  free: false,
  icon: '💀',
  ground: '#2a2218',
  path: '#3a3228',
  wall: '#1a1a10',
  accent: '#a0906a',
  desc: 'Ossuary of fallen warriors',
  cost: 300
}];
export const DUNGEON_MONSTER_PACKS = [{
  id: 'basic_beasts',
  name: 'Basic Beasts',
  free: true,
  icon: '🐺',
  archetypes: ['fodder', 'swarm'],
  desc: 'Slimes and swarms'
}, {
  id: 'heavy_hitters',
  name: 'Heavy Hitters',
  free: true,
  icon: '🪨',
  archetypes: ['brute', 'sentinel'],
  desc: 'Brutes and sentinels'
}, {
  id: 'dark_arts',
  name: 'Dark Arts',
  free: true,
  icon: '🔮',
  archetypes: ['hexer', 'stalker'],
  desc: 'Hexers and stalkers'
}, {
  id: 'explosive_pack',
  name: 'Volatile Pack',
  free: true,
  icon: '💥',
  archetypes: ['volatile'],
  desc: 'Explosive enemies'
}, {
  id: 'flame_legion',
  name: 'Flame Legion',
  free: false,
  icon: '🔥',
  element: 'flame',
  cost: 200,
  desc: 'Fire-infused monsters',
  reqBoss: 'ember'
}, {
  id: 'frost_horde',
  name: 'Frost Horde',
  free: false,
  icon: '🧊',
  element: 'frost',
  cost: 200,
  desc: 'Ice-themed creatures',
  reqBoss: 'frost'
}, {
  id: 'venom_brood',
  name: 'Venom Brood',
  free: false,
  icon: '🐍',
  element: 'venom',
  cost: 200,
  desc: 'Poison monsters',
  reqBoss: 'mist'
}, {
  id: 'storm_legion',
  name: 'Storm Legion',
  free: false,
  icon: '🌩️',
  element: 'storm',
  cost: 200,
  desc: 'Lightning enemies',
  reqBoss: 'thunder'
}, {
  id: 'earth_golems',
  name: 'Earth Golems',
  free: false,
  icon: '🗿',
  element: 'stone',
  cost: 200,
  desc: 'Stone creatures',
  reqBoss: 'hollows'
}, {
  id: 'wind_spirits',
  name: 'Wind Spirits',
  free: false,
  icon: '🌬️',
  element: 'wind',
  cost: 200,
  desc: 'Air elementals',
  reqBoss: 'sky'
}, {
  id: 'deep_horrors',
  name: 'Deep Horrors',
  free: false,
  icon: '🐙',
  element: 'water',
  cost: 200,
  desc: 'Aquatic nightmares',
  reqBoss: 'tidal'
}, {
  id: 'boss_pack',
  name: 'Boss Blueprints',
  free: false,
  icon: '🐉',
  cost: 1000,
  desc: 'Design custom bosses with abilities'
}];

/* Dungeon Creator rules engine */
export function getDungeonCreatorUnlocks(rpg) {
  var _rpg$lifeSkills3;
  var unlocks = {
    terrains: [],
    /* unlocked terrain pack IDs */
    monsters: [],
    /* unlocked monster pack IDs */
    maxLevel: (rpg === null || rpg === void 0 ? void 0 : rpg.level) || 1,
    maxWaves: Math.min(10, 2 + Math.floor(((rpg === null || rpg === void 0 ? void 0 : rpg.level) || 1) / 10)),
    maxRooms: Math.min(5, 1 + Math.floor(((rpg === null || rpg === void 0 ? void 0 : rpg.level) || 1) / 15)),
    bossesDefeated: {} /* zoneId → true */
  };
  var clears = (rpg === null || rpg === void 0 || (_rpg$lifeSkills3 = rpg.lifeSkills) === null || _rpg$lifeSkills3 === void 0 ? void 0 : _rpg$lifeSkills3.dungeonClears) || (rpg === null || rpg === void 0 ? void 0 : rpg.dungeonClears) || {};

  /* Check which zone bosses have been beaten (any depth clear counts) */
  Object.keys(clears).forEach(function (key) {
    var zone = key.split('_')[0];
    if (clears[key]) unlocks.bossesDefeated[zone] = true;
  });

  /* Unlock terrains */
  DUNGEON_TERRAIN_PACKS.forEach(function (p) {
    var _rpg$_ownedPacks;
    var owned = rpg === null || rpg === void 0 || (_rpg$_ownedPacks = rpg._ownedPacks) === null || _rpg$_ownedPacks === void 0 ? void 0 : _rpg$_ownedPacks.includes(p.id);
    if (p.free && !p.reqBoss) unlocks.terrains.push(p.id);else if (p.free && p.reqBoss && unlocks.bossesDefeated[p.reqBoss]) unlocks.terrains.push(p.id);else if (!p.free && owned) unlocks.terrains.push(p.id);
  });

  /* Unlock monster packs */
  DUNGEON_MONSTER_PACKS.forEach(function (p) {
    var _rpg$_ownedPacks2;
    var owned = rpg === null || rpg === void 0 || (_rpg$_ownedPacks2 = rpg._ownedPacks) === null || _rpg$_ownedPacks2 === void 0 ? void 0 : _rpg$_ownedPacks2.includes(p.id);
    if (p.free) unlocks.monsters.push(p.id);else if (p.reqBoss && unlocks.bossesDefeated[p.reqBoss] && owned) unlocks.monsters.push(p.id);else if (!p.reqBoss && owned) unlocks.monsters.push(p.id);
  });
  return unlocks;
}

/* Validate a custom dungeon config against rules */
export function validateCustomDungeon(config, rpg) {
  var errors = [];
  var unlocks = getDungeonCreatorUnlocks(rpg);
  if (!config.terrain) errors.push('Select a terrain');else if (!unlocks.terrains.includes(config.terrain)) errors.push('Terrain not unlocked');
  if (!config.waves || config.waves < 1) errors.push('Need at least 1 wave');
  if (config.waves > unlocks.maxWaves) errors.push('Max ' + unlocks.maxWaves + ' waves at your level');
  if (config.monsterLevel > unlocks.maxLevel) errors.push('Monster level cannot exceed your level (' + unlocks.maxLevel + ')');
  if (config.monsters) {
    config.monsters.forEach(function (m) {
      var pack = DUNGEON_MONSTER_PACKS.find(function (p) {
        var _p$archetypes;
        return (_p$archetypes = p.archetypes) === null || _p$archetypes === void 0 ? void 0 : _p$archetypes.includes(m.archetype);
      });
      if (pack && !unlocks.monsters.includes(pack.id)) errors.push(m.archetype + ' requires ' + pack.name);
      if (m.element) {
        var elemPack = DUNGEON_MONSTER_PACKS.find(function (p) {
          return p.element === m.element;
        });
        if (elemPack && !unlocks.monsters.includes(elemPack.id)) errors.push(m.element + ' element requires ' + elemPack.name);
      }
    });
  }
  return errors;
}

/* Create default custom dungeon config */
export function createDefaultDungeonConfig() {
  return {
    name: 'My Dungeon',
    terrain: 'stone_halls',
    width: 25,
    height: 20,
    waves: 3,
    monsterLevel: 1,
    element: null,
    monsters: [/* per-wave monster configs */
    {
      archetype: 'fodder',
      count: 4,
      element: null
    }, {
      archetype: 'swarm',
      count: 3,
      element: null
    }],
    hasBoss: false,
    bossArchetype: 'brute',
    bossMultiplier: 4,
    /* HP multiplier */
    decorations: [],
    /* terrain features */
    created: Date.now()
  };
}
/* Legacy dimension compat — code throughout references these. They dynamically reflect current zone. */
/* These are functions disguised as constants via getter, but simpler to just set reasonable defaults */
/* and update them on zone transition. For now, default to town size. */
export let TOWN_W = ZONES.town.w * TILE;
export let TOWN_H = ZONES.town.h * TILE;
export let COLS = ZONES.town.w;
export let ROWS = ZONES.town.h;
export function updateZoneDimensions(zoneId) {
  var z = ZONES[zoneId];
  TOWN_W = z.w * TILE;
  TOWN_H = z.h * TILE;
  COLS = z.w;
  ROWS = z.h;
}

/* ═══ RPG SYSTEM ═══ */
/* ═══ GDD v8.0 — STAT SYSTEM ═══ */
/* Tier 1: Capacity (permanent) */
/* Tier 2: Technique (respecable) */
export const STAT_POINTS_PER_LEVEL = 10; /* 5 Tier1 + 5 Tier2 */
/* v2.3.910: combat level is now the SUM of the build-skill levels (the five
   use-trained stats), so it climbs ~5x faster than the old 5-build-point gate.
   Cap raised 100 -> 500 (≈ five skills × ~100) so a fully-built character
   isn't frozen. See docs/specs/build-skill-progression.md.
   v2.3.1342: level = total T2 points PLACED (owner directive 2026-07-16:
   every point spent = +1 combat level), so the cap rises to the
   1000-point COMBAT_BUILD_CEILING — max level 1000 IS a finished build. */
export const LEVEL_CAP = 1000;

/* ═══ GEAR STAT REQUIREMENTS — Tier 1 stat thresholds replace level gating ═══ */
/* Each gear type requires a specific Tier 1 stat. Threshold = tierIndex × 10. */
export const GEAR_STAT_REQ = {
  greatsword: 'power',
  /* Heavy hitter identity */
  sword: 'agility',
  /* Fast pressure identity */
  bow: 'agility',
  /* Ranged precision */
  staff: 'mind',
  /* Mana-dependent caster */
  shield: 'endurance',
  /* Stamina-based blocking */
  armor: 'vitality',
  /* HP-based survival */
  amulet: 'mind' /* Enhancement/utility */
};

/* ═══ v2.3.1661 (prog3 tier gates, PROGRESSION-REDESIGN §6) ═══
   Weapons gate on the matching TRAINED skill at tierIndex × 5 (20
   tiers → 0..95 against the level-100 cap) — this also FIXES the
   standing sword mismatch (GEAR_STAT_REQ said agility, EQUIP_STAT_MAP
   said power; both are Melee now).  Armor + shield gate on allocated
   DEFENSE POINTS (the owner's literal ask; the min(100, level)
   per-stat cap is what stops a fresh account outrunning its level).
   Amulets follow Magic.  SERVER LOCKSTEP: gear.js forge/equip gates +
   grids.js armor ingest apply the same rule — legacy tables carry
   statReq = tierIndex × 10, so the prog3 requirement is statReq / 2
   wherever only the table row is in hand. */
export function prog3GearReq(rpg, gearType, tierIndex) {
  var value = tierIndex * 5;
  /* v2.3.3544: what you wear asks the level (wearHave), else Defense points */
  if (gearType === 'armor' || gearType === 'shield' || (gearType === 'amulet' && isGearOnLevel())) {
    var wHave = wearHave(rpg, gearType), wWords = wearReqWords(gearType);
    return { stat: wWords.stat, label: wWords.label, value: value, have: wHave, met: wHave >= value, prog3: true };
  }
  var cat = gearType === 'bow' ? 'bow' : (gearType === 'staff' || gearType === 'amulet') ? 'staff' : 'sword';
  var label = (cat === 'sword' ? 'Melee' : cat === 'bow' ? 'Bow' : 'Magic') + ' Lv';
  var lvl = prog3SkillLevel(rpg, cat);
  return { stat: cat, label: label, value: value, have: lvl, met: lvl >= value, prog3: true };
}

/* Calculate the stat requirement for a given crafting tier */
/* tierIndex: 0-based position in the tier table (0=first tier, 19=last)
   v2.3.1661: pass rpg to get the prog3 requirement when the rebuild is
   live — the returned {label, value, met} drive both gate and display. */
export function getGearStatReq(gearType, tierIndex, rpg) {
  if (rpg && prog3Live(rpg)) return prog3GearReq(rpg, gearType, tierIndex);
  var stat = GEAR_STAT_REQ[gearType];
  if (!stat) return {
    stat: 'power',
    value: 0
  };
  return {
    stat: stat,
    value: tierIndex * 10,
    label: stat.charAt(0).toUpperCase() + stat.slice(1)
  };
}

/* Check if player meets the stat requirement for a piece of gear */
export function meetsGearReq(rpg, gearType, tierIndex) {
  var req = getGearStatReq(gearType, tierIndex, rpg);
  if (req.prog3) return req.met;
  return (rpg[req.stat] || 0) >= req.value;
}

/* Get the stat name for display.
   v2.3.910: the five use-trained stats are relabeled as the player-facing
   "build skills".  Internal keys are unchanged (power/vitality/agility/mind)
   to avoid a repo-wide rename + keep the forge stat-gates working; only the
   display labels move to Melee/Bow/Magic/HP. */
export const STAT_LABELS = {
  power: 'Melee',
  vitality: 'HP',
  endurance: 'Endurance',
  agility: 'Bow',
  mind: 'Magic'
};

/* Check stat requirement for a specific item (works with crafted gearBase or dropped tierMult) */
export function meetsStatReq(rpg, item, weaponType) {
  if (!item || !weaponType) return true;
  var gearType = GEAR_STAT_REQ[weaponType] ? weaponType : 'greatsword';
  var stat = GEAR_STAT_REQ[gearType];
  if (!stat) return true;

  /* For crafted items with gearBase — look up tier index */
  if (item.gearBase) {
    var isWW = item.gearBase.startsWith('ww_');
    var tierKey = isWW ? item.gearBase.slice(3) : item.gearBase;
    var table = isWW ? WOODWORKING_TIERS : BLACKSMITH_TIERS;
    var tierIdx = Object.keys(table).indexOf(tierKey);
    if (tierIdx < 0) return true;
    /* v2.3.1661 (prog3): trained level ≥ tierIndex × 5 (§6). */
    if (prog3Live(rpg)) return prog3GearReq(rpg, gearType, tierIdx).met;
    return (rpg[stat] || 0) >= tierIdx * 10;
  }

  /* For dropped items — estimate tier from tierMult */
  var tierMult = item.tierMult || 1;
  /* Approximate: tierMult 1.0=tier0, 1.5=tier5, 2.0=tier8, 3.0=tier12, 6.0=tier19 */
  var estIdx = Math.max(0, Math.round((tierMult - 1) * 6));
  /* v2.3.1661: capped at index 19 for prog3 — the raw curve reads 30
     at tierMult 6, demanding level 150 on a 100-cap skill (server
     mirror: gear.js _prog3EquipOk). */
  if (prog3Live(rpg)) return prog3GearReq(rpg, gearType, Math.min(19, estIdx)).met;
  return (rpg[stat] || 0) >= estIdx * 10;
}

/* §4.2 Weapon Types */
export const WEAPON_TYPES = {
  greatsword: {
    base: 10,
    speed: 0.7,
    range: 50,
    type: 'melee',
    arc: Math.PI * 0.85,
    label: 'Great Sword',
    emoji: '⚔️'
  },
  sword: {
    base: 6.67,
    speed: 1.4,
    range: 40,
    type: 'melee',
    arc: Math.PI * 0.6,
    label: 'Sword',
    emoji: '🗡️'
  },
  bow: {
    /* ═══ v2.3.2259: THE TWO RANGED WEAPONS START AT 80% OF MELEE ═══
       Owner: "Bump up the default weapon DPS of magic and bow.  They should
       both start roughly 20% lower than the default melee weapon DPS."

       THE DEFAULT MELEE WEAPON IS THE COPPER GREAT SWORD -- the thing Mayor
       Bro hands you on accepting tut_1 (server/src/data.js QUEST_REWARDS
       grantOnAccept).  The default ranged pair is the Pine Bow and Pine
       Staff from the same quest's turn-in.  So the comparison is between
       those three items on a fresh character, not between raw `base`
       numbers, and it has to carry the two things that make raw bases lie:

         TIER      greatsword is copper (tierMult 1.12); both pine are 1.00.
         VARIANCE  calcWeaponDmg's per-type band is not centred on 1 for
                   every weapon.  Melee rolls 0.75-1.25 (mean 1.00) and
                   staff 0.5-1.65 (mean 1.075 since v2.3.2383), but BOW
                   rolls 0.6-0.8 -- mean
                   0.70.  That 30% haircut is deliberate (v2.3.109 folded
                   the old flat 0.7x bow multiplier into the band) and it is
                   invisible in the table, so a bow "base" is not comparable
                   to anybody else's base.
         CADENCE   SWING_COOLDOWN is 600 ms for everything; the staff alone
                   pays +300 (monsterCombat's _staffCdExtra).  WEAPON_TYPES
                   `speed` is NOT cadence -- nothing in combat reads it (see
                   the note in ui/mobile/sheet/equipModel.js) -- so the
                   greatsword's 0.7 buys it nothing and the bow's 1.2 costs
                   it nothing.

       Where that left us, mean DPS on the starting kit:
         Copper Great Sword  10   x1.12 x1.00 / 0.6s = 18.67
         Pine Bow            7.29 x1.00 x0.70 / 0.6s =  8.51   (46% of melee)
         Pine Staff          8.54 x1.00 x1.00 / 0.9s =  9.49   (51% of melee)
       -- which is the owner's report, measured.  80% of 18.67 is 14.93, so
       the bases solve to bow 12.80 and staff 13.44.

       The BAND stays as it is on both: it is the weapon's feel (the bow is
       the predictable one, the staff the swingy one) and re-centring the
       bow's would have moved the same 30% under a different name.  `base`
       is the one tuning knob, and every consumer rides it -- the display
       range, the special, the anti-cheat ceiling (_maxWeaponDmg) and sell
       value all derive from this number on both sides, so nothing drifts.
       MIRROR-PINNED: server/src/gear.js _weaponBase carries the same pair. */
    base: 12.80,
    speed: 1.2,
    range: 200,
    type: 'ranged',
    label: 'Bow',
    emoji: '🏹'
  },
  staff: {
    /* v2.3.2259: 8.54 -> 13.44, the staff half of the 80%-of-melee retune
       above (the staff pays the +300 ms cast penalty, which is why its base
       lands higher than the bow's for the same DPS).  See the bow's note for
       the whole derivation.  Mirror: server/src/gear.js _weaponBase. */
    base: 13.44,
    speed: 1.0,
    /* v2.3.2243 (owner: "Magic attack radius will be nerfed to be same as
       bow"): 120 -> 200, the bow's.  This field is the PvP reach claim
       (monsterCombat player_attack) -- the splash radius is in projectiles. */
    range: 200,
    type: 'ranged',
    aoeCap: 3,
    aoeCone: Math.PI / 4,
    label: 'Staff',
    emoji: '🪄'
  }
};

/* ═══ v2.3.2387: HOW FAR A MAGIC ORB FLIES ═══
 *
 * Owner: "extend magic projectile range to what it was before (should be same
 * as arrow).  It just needs to travel further."
 *
 * WHY IT FELT SHORT, and it is not the number you would first reach for.
 * `staff.range` above is already 200, the bow's, and has been since v2.3.2243
 * ("Magic attack radius will be nerfed to be same as bow").  That field is the
 * PvP reach CLAIM; it has nothing to do with how far a projectile flies.  The
 * flight distance lives in projectiles.js, and the two weapons are bounded
 * there by DIFFERENT MECHANISMS, which is how they drifted apart unnoticed:
 *
 *   ARROW  8 px/frame, and it plants when it passes 675 px OR nears the screen
 *          edge -- `if (!a.isStaff && _released)`.
 *   STAFF  5 px/frame, and that guard EXCLUDES it, so nothing bounds an orb but
 *          running out of `life`.  At the v2.3.1335 value of 68 that is
 *          68 x 5 = 340 px, in every direction.
 *
 * 340 px does not reach the screen.  Measured on a 390x844 phone in a combat
 * zone (worldViewport at WORLD_ZOOM 3: scale 0.601, world view 649x1024):
 *   player -> side edge    301 px    (the arrow's real horizontal reach; the
 *                                     675 cap never binds on a phone)
 *   player -> top edge     488 px
 *   player -> CORNER       573 px    <- an orb died 233 px short of this
 * So you could see a monster, fire at it, and watch the orb expire in open
 * ground before arriving.  HORIZONTALLY magic already out-ranged the bow
 * (340 vs 301) -- the shortfall is vertical and diagonal, which is exactly
 * what "it just needs to travel further" feels like from the thumb.
 *
 * 675 IS THE ARROW'S OWN CAP, so "same as arrow" is literal rather than
 * approximate, and it clears the 573 px corner with room on every phone.
 *
 * SPEED IS DELIBERATELY UNTOUCHED.  An orb still flies at 5 px/frame against
 * the arrow's 8 -- magic drifts, and the special's three orbs are fast/medium/
 * slow by the owner's own request (v2.3.2262).  The ask was distance, so only
 * distance moved.  The cost is flight TIME: 675 px now takes 135 frames,
 * ~2.25 s at 60fps, against the arrow's ~1.4 s to the same distance.  If that
 * reads as floaty in the hand, the lever is the 5, not this.
 *
 * NO SERVER CHANGE, and that is checked rather than assumed: the worker's PvE
 * proximity gate is melee-only (`_effSlot === 'melee'`, combat.js, against
 * PVE_MELEE_RANGE 400) and its own comment says "Ranged/staff therefore get no
 * proximity gate at all"; PvP's RANGE_CAP already allows staff 950.  A longer
 * orb reports hits the worker was always willing to settle.
 *
 * FOUR CALL SITES SHARE THIS, and they are in four different modules -- the
 * basic shot (monsterCombat), the retreat shot (dodge), the special
 * (playerActions) and THE PEER MIRROR (networking/gameEvents).  That last one
 * is the one a change like this forgets: it is what YOU see of someone ELSE's
 * orb, so leaving it at 68 would have made a remote caster's orb die at 340 px
 * on your screen while it flew 675 on theirs.  One constant, so the next
 * retune cannot half-land. */
export const STAFF_RANGE_PX = 675;
/* ═══ v2.3.2842: THE STAFF SPECIAL IS ONE BIG BOLT ═══
   Owner: "Instead of the current special attack with 3 orbs I want to see what
   just one moderately larger bolt attack would look like."

   SCALE is how much bigger than the basic bolt it is drawn AND hit-tested: one
   number, read by the drawing (effectsRenderer) and the hit body
   (projectiles.js _projBody), so the bolt you see is the bolt that connects.
   1.7 puts it at about the old charged orb's size (0.18 x 1.7 = 0.31 against
   that art's 0.30): moderately larger than a basic bolt, not a boulder.

   ORBS is the damage it carries, counted in the old special's orb-hits.  The
   worker rolls every hit itself (2x per staff special hit), so a lone bolt
   would have been a third of the special.  The bolt says `orbs: 3` on its
   monster_damage and the worker rolls three and sums them into ONE hit and ONE
   number (combat.js), inside the same special lane that admitted the three
   orbs.  Gated on caps.bigorb: against an older worker the special stays the
   three-orb volley, because that worker would read one bolt as one orb. */
/* ═══ v2.3.3043: 50% BIGGER ═══
   Owner: "Increase the special magic projectile sprite size by 50%."  1.7 ->
   2.55.  One number on purpose, as above: the bolt is drawn this much bigger
   AND hit-tested this much bigger (projectiles.js PROJ_BODY.magicBig), so the
   bolt you see is still the bolt that connects -- a bigger picture over the
   old capsule would visibly pass through a monster's edge without touching
   it.  Client-only either way: the worker never simulates a projectile, and
   the burst's 90 px reach is its own.  Its halo, core and trail grow with it
   (staffCastFx.js BIG_HALO, the core, the trail's spread), and its additive
   glow is softer still (effectsRenderer), the 1.7x one having already washed
   out to white on light ground. */
export const STAFF_BIG_BOLT_SCALE = 2.55;
export const STAFF_BIG_BOLT_ORBS = 3;
/* ═══ v2.3.2849: ...AND IT IS ONE BIG ROLL, THEN IT EXPLODES ═══
   Owner, on rebalancing the specials: the staff should do the most damage to
   a single monster "but with high variance (can have lowest damage hits)".
   The worker rolls the bolt ONCE from this band (x the special's 2x x the
   three orbs) instead of summing three draws from the basic bolt's 0.5-1.65
   -- summing had made it swing LESS than one orb -- and then blasts every
   other monster within BLAST_PX (x Detonation) for a third of that roll.
   MIRROR of server/src/combat.js STAFF_BOLT: the worker's copy is the damage;
   this one is the local prediction (client-only zones, a duel's dmgBase) and
   the size of the blast ring the crash draws. */
export const STAFF_BIG_BOLT_BAND = [0.3, 2.5];
export const STAFF_BIG_BOLT_BLAST_PX = 90;
/* ═══ v2.3.2448: THE ARROW'S OWN CAP, NAMED ═══
   675 has been a literal in projectiles.js since v2.3.1335 ("bow range -25%,
   900 -> 675") and the paragraph above already leans on it ("675 IS THE
   ARROW'S OWN CAP, so 'same as arrow' is literal").  The bow's sight stream
   is now drawn to exactly this distance (owner: "lengthen it to how far the
   arrow shoots"), which makes a second copy of the number a promise waiting
   to break: retune the arrow, and a stale beam would point players at range
   they no longer have.  One constant, both call sites.
   PER-PLAYER REACH IS A MULTIPLIER ON TOP, not part of this: bowRangeMult
   (the bow's `range` channel, +1%/pt to +100%) scales the arrow's cap, so
   anything drawing the reach must apply it too. */
export const BOW_RANGE_PX = 675;
export const STAFF_ORB_SPEED_PX = 5;      /* projectiles.js: a.isStaff ? 5 : 8 */
export const STAFF_LIFE = Math.round(STAFF_RANGE_PX / STAFF_ORB_SPEED_PX);  /* 135 */

/* ═══ Tier-2 per-weapon-CATEGORY builds ═══
   Each item-level WEAPON_TYPES key maps to a category.  A category owns
   one skill level + one point pool shared by every weapon type inside it,
   so a fast `sword` and a heavy `greatsword` train the same Sword build
   while keeping their own base/speed/range combat math. */
export const WEAPON_CATEGORY = {
  greatsword: 'sword',
  sword: 'sword',
  bow: 'bow',
  staff: 'staff',
};
/* Stable category list for UI iteration. */
export const WEAPON_CATEGORIES = ['sword', 'bow', 'staff'];
/* v2.3.910: weapon categories are relabeled to match the build-skill names
   (Melee/Bow/Magic).  Internal category keys stay sword/bow/staff. */
export const WEAPON_CATEGORY_META = {
  sword: { label: 'Melee', emoji: '⚔️', blurb: 'Melee blades — fast sword + heavy greatsword.' },
  bow:   { label: 'Bow',   emoji: '🏹', blurb: 'Ranged physical — precision at distance.' },
  staff: { label: 'Magic', emoji: '✨', blurb: 'Magic — AoE detonation, high variance.' },
};

/* Points granted per weapon-skill level, and the per-channel cap.
   v2.3.910: 5 -> 1.  Each build-skill level now grants exactly ONE Tier-2
   point (and +1 combat level), so the per-category choice is meaningful. */
/* v2.3.1157: 1 -> 2 points per skill level — each skill earns up to
   200 lifetime (level cap 100), 1200 earnable across all six, against
   the 1000-point COMBAT_BUILD_CEILING below: the last 200 are the
   specialization squeeze (you cannot fully develop everything). */
export const WEAPON_PTS_PER_LEVEL = 2;
/* v2.3.1156: ONE allocation cap for every T2 channel in the game (owner
   design 2026-07-04).  The old 99/50 split was historical accident, and
   several coefficients hid silent traps (crit capped at 60 pts, tempo at
   80, cleave at 75 — points past those bought nothing).  Now every
   channel caps at 100 AND every cap-value lands at exactly 100 points
   (coefficients rescaled below; the sim's UN-04 gate proves it). */
export const T2_CHANNEL_CAP = 100;
export const WEAPON_CHANNEL_CAP = T2_CHANNEL_CAP;
/* v2.3.1157: THE COMBAT CEILING — total allocated T2 points across all
   six grids (30 channels × 100 = 3000 slots) cap at 1000: a finished
   build completes exactly one third of the grid.  Server-enforced
   (_clampBuildTotal, canonical grid order); the client blocks spends at
   the line and shows the build meter from combatBuildTotal below. */
export const COMBAT_BUILD_CEILING = 1000;
export function combatBuildTotal(rpg) {
  if (!rpg) return 0;
  var total = 0;
  var walk = function (spec, defs) {
    if (!spec) return;
    defs.forEach(function (ch) {
      if (typeof spec[ch.key] === 'number') total += Math.max(0, Math.min(T2_CHANNEL_CAP, Math.floor(spec[ch.key])));
    });
  };
  ['sword', 'bow', 'staff'].forEach(function (cat) {
    walk(rpg.weaponSpecs && rpg.weaponSpecs[cat], WEAPON_CHANNELS[cat] || []);
  });
  walk(rpg.defenseSpec, DEFENSE_CHANNELS);
  walk(rpg.hpSpec, HP_CHANNELS);
  walk(rpg.enduranceSpec, ENDURANCE_CHANNELS);
  return total;
}
/* v2.3.911: maps a dashboard build-skill stat key to its weapon-category
   point pool, so the dashboard can flash a skill that has unspent Tier-2
   points and open the Builds menu to the right tab. */
export const STAT_TO_WEAPON_CAT = { power: 'sword', agility: 'bow', mind: 'staff' };

/* Unspent Tier-2 points available for a dashboard build-skill cell.
   power/agility/mind -> weaponUnspent[cat]; defense -> defenseUnspent;
   v2.3.1154: vitality/endurance -> the HP/Endurance grid pools. */
export function buildSkillUnspent(rpg, statKey) {
  if (!rpg) return 0;
  if (statKey === 'defense') return rpg.defenseUnspent || 0;
  if (statKey === 'vitality') return rpg.hpUnspent || 0;
  if (statKey === 'endurance') return rpg.enduranceUnspent || 0;
  var cat = STAT_TO_WEAPON_CAT[statKey];
  if (!cat) return 0;
  return (rpg.weaponUnspent && rpg.weaponUnspent[cat]) || 0;
}
/* Weapon skill levels are damage-driven: each point of damage dealt by a
   weapon of the category adds this much XP to that category's skill.  1.0
   keeps "xp == damage dealt"; tune here without touching combat code. */
export const WEAPON_XP_PER_DMG = 1.0;
export const WEAPON_LEVEL_CAP = 100; /* v2.3.1156: 99 -> 100 (uniform round caps) */

/* XP to go from `level` to `level+1`.  Gentle geometric curve so the first
   few levels land within a handful of fights and later levels stretch out;
   ~99 levels fills the full 5×99 channel budget, matching the old T2 arc.
   Tunable in isolation. */
export function weaponXpRequired(level) {
  return Math.ceil(280 * Math.pow(1.16, level || 0));
}

/* v2.3.1153: damage channels were repriced flat-inside-tierMult -> a
   ×(1 + pts × 0.005) multiplier (the flat version was ~+725% DPS at
   99 pts mid-band).
   v2.3.1343 (owner directive 2026-07-16, kid-simple reprice): FLAT
   again, but added AFTER tier and variance, BEFORE crit — "+1 damage
   per point" is the sentence a 7-year-old understands, and post-roll
   flat can't compound with tier the way the pre-1153 version did.
   Imbalance is accepted by design (fun-first).  Mirrors server
   data.js DAMAGE_CHANNEL_FLAT — the mirror-audit suite compares them
   and ties the damage-role perPt below to this constant so the panel
   readout can't drift from the formula. */
export var DAMAGE_CHANNEL_FLAT = 1;
/* Legacy export kept at 0 so any stale reader adds nothing instead of
   double-pricing; deleted once nothing imports it. */
export var DAMAGE_CHANNEL_PCT = 0;

/* ═══ v2.3.1345 (owner round 2): ACCELERATING FLAT POINTS ═══
   "Each level should matter — about a 20% advantage over the previous
   level."  True ×1.2 compounding over 1000 levels overflows every
   number in the game, so growth is ACCELERATING-FLAT instead: point N
   in a channel is worth 2·UNIT·N — always bigger than the point before
   it — and a channel's cumulative value is UNIT · p · (p+1).  Early
   and mid points land ~20%+ relative jumps; late points are huge
   absolute chunks (edge point 100 alone is +202 damage).
   One helper both sides (server twin in data.js): strictly increasing
   per point, so the sim's UN-04 trap-free gate still holds. */
export function t2Accel(pts, unit) {
  var p = Math.max(0, Math.min(T2_CHANNEL_CAP, Math.floor(pts || 0)));
  return Math.round(unit * p * (p + 1));
}
/* What the NEXT point buys (the spend-confirm "After" delta). */
export function t2AccelNext(pts, unit) {
  var p = Math.max(0, Math.min(T2_CHANNEL_CAP - 1, Math.floor(pts || 0)));
  return Math.round(2 * unit * (p + 1));
}
/* Per-channel UNITs — the one tuning table (server data.js mirrors). */
export var T2_UNITS = {
  damage: 1,      /* edge/drawPower/spellPower: +10,100 dmg at 100   */
  /* v2.3.1415 (owner: "increasing base damage is way better than some
     of the other melee options — bring the other values up, don't
     nerf base damage").  critDmg 1.5 -> 4: at the full crit pair
     (100 counter + 100 critDmg = 200 pts, LUCKY every 2nd hit) the
     average is +40,400/2 = +20,200 per hit — 101 dmg per invested
     point, exact parity with the damage channel's 101/pt.  Applies to
     executioner/headshot/focus alike (shared unit).  Supersedes the
     BALANCE-PLAN §4c "imbalance accepted" posture for this channel;
     server data.js mirror updated in lockstep, and the server's
     critFlatCeil anticheat clamp derives from this same constant. */
  critDmg: 4,     /* executioner/headshot/focus: +40,400 on luckies  */
  ironskin: 0.5,  /* flat damage soak: −5,050 per hit at 100         */
  resilience: 1,  /* big-hit soak: −10,100 at 100                    */
  thorns: 1,      /* flat payback on block: 10,100 at 100            */
  secondwind: 2.5,/* flat heal on surviving: 25,250 at 100           */
  vigor: 2,       /* flat max HP: +20,200 at 100                     */
  recovery: 1,    /* flat bonus on every heal: +10,100 at 100        */
  lifeblood: 1.5, /* flat heal on kill: +15,150 at 100               */
  stamina: 1,     /* flat max energy: +10,100 at 100                 */
};
/* ═══ COUNTER SKILLS (owner round 2): crits and dodges are no longer
   dice — they are deterministic accumulators ("every Nth hit is
   LUCKY", "every Nth monster hit misses you").  rate = 0.005/pt; the
   accumulator adds `rate` per hit and fires when it crosses 1, i.e.
   exactly every ceil(1/rate)-ish hits — countable, never streaky, and
   strictly better every point (UN-04).  The SERVER owns the real
   counters (in-memory, rule 11); client math uses the same rate as an
   expected value for prediction/DPS displays. */
export function t2CounterRate(pts) {
  return Math.max(0, Math.min(T2_CHANNEL_CAP, Math.floor(pts || 0))) * 0.005;
}
export function t2CounterEvery(pts) {
  var r = t2CounterRate(pts);
  return r > 0 ? Math.max(2, Math.ceil(1 / r)) : 0; /* 0 = never */
}

/* ═══ v2.3.1451: BENCH-LOCKED T2 PRICING (owner directive 2026-07-24) ═══
   "Make the strength of that skill relative to current level monsters
   (and lower) with decaying power carried to the next level up...
   each stat point needs to offer an immediate noticeable improvement
   similar to an increase in base damage."

   The 10 FLAT channels (the T2_UNITS set) become BENCH-LOCKED: a
   point, at the moment it is spent, converts to a permanent flat
   amount sized as a percentage of the BENCHMARK MONSTER's stats at
   the buyer's level (a level-(combatLevel/10) sentinel).  The number
   never shrinks (owner: locked-in, no explicit decay) — monsters
   simply outgrow old points.  Flat PER POINT, not accelerating: the
   benchmark itself grows ~5%/monster-level, so later points are
   still bigger without the absurd absolute flats t2Accel produced.
   Mechanical channels and the counters are untouched; t2Accel /
   T2_UNITS stay as the legacy fallback until caps.t2bench flips the
   live paths (deploy-order safety).
   THE SERVER OWNS the accumulated values (ps.t2Flat, priced in
   grids.js from post-clamp spec diffs — the client's copy here is
   prediction only, corrected by every player_state echo).  MIRRORED
   in server/src/data.js; mirror-audit pins the tables and probes the
   functions at several benchmarks.
   NOTE: monsterStat / monsterHpFlat / MONSTER_HP_CURVE are declared
   further down this file (function declarations hoist; the const is
   initialized long before any runtime call). */
export function t2BenchLevel(playerLevel) {
  /* Combat level 1-1000 -> benchmark monster level 1-100.  CEIL: the
     yardstick monster grows a level exactly every 10 points placed. */
  return Math.max(1, Math.min(100, Math.ceil((playerLevel || 1) / 10)));
}
export function t2BenchStats(B) {
  /* Benchmark SENTINEL at level B — real spawn math (dmg curve
     constants match _spawnZoneMonsters / createMonster: base 12,
     ramps 1.045/1.025/1.018), so the benchmark can't drift from what
     actually spawns. */
  return {
    hp: Math.ceil(monsterStat(MONSTER_HP_CURVE.base, B, MONSTER_HP_CURVE.ramp, MONSTER_HP_CURVE.plateau, MONSTER_HP_CURVE.endgame)) + t2BenchFlat(B), /* v2.3.3055: frozen */
    dmg: Math.ceil(monsterStat(12, B, 1.045, 1.025, 1.018)), /* the pre-v2.3.3055 ramp, frozen with it */
  };
}
/* The one tuning table.  ref 'hp' = fraction of benchmark sentinel HP
   (offense = "bites out of the monster"); ref 'dmg' = fraction of its
   damage (defense/heals/pools = "monster hits soaked/healed/
   survived").  Tuned via tools/balance-sim.mjs --bench. */
export var T2_BENCH = {
  damage:     { ref: 'hp',  pct: 0.04 }, /* 1 pt = a 4% bite of today's monster, every swing */
  critDmg:    { ref: 'hp',  pct: 0.16 }, /* 4x the damage point — v2.3.1415 crit-pair parity kept */
  thorns:     { ref: 'hp',  pct: 0.05 },
  ironskin:   { ref: 'dmg', pct: 0.05 }, /* 20 at-level pts ≈ one sentinel hit fully soaked */
  resilience: { ref: 'dmg', pct: 0.08 },
  secondwind: { ref: 'dmg', pct: 0.15 },
  recovery:   { ref: 'dmg', pct: 0.05 },
  lifeblood:  { ref: 'dmg', pct: 0.10 },
  vigor:      { ref: 'dmg', pct: 0.25 }, /* 4 pts ≈ +1 enemy hit survived */
  stamina:    { ref: 'dmg', pct: 0.10 },
};
/* The 30 channels in THE canonical order (the server's
   _clampBuildTotal walk).  role = T2_BENCH entry for the 10
   bench-priced channels; null = mechanical (occupies a level slot,
   banks no flat).  Drives prediction AND the shared replay below —
   one order everywhere or client/server replays diverge. */
export var T2_BENCH_CANONICAL = [
  { grid: 'sword', key: 'edge',        role: 'damage' },
  { grid: 'sword', key: 'precision',   role: null },
  { grid: 'sword', key: 'executioner', role: 'critDmg' },
  { grid: 'sword', key: 'tempo',       role: null },
  { grid: 'sword', key: 'cleave',      role: null },
  { grid: 'bow',   key: 'drawPower',   role: 'damage' },
  { grid: 'bow',   key: 'marksmanship', role: null },
  { grid: 'bow',   key: 'headshot',    role: 'critDmg' },
  { grid: 'bow',   key: 'piercing',    role: null },
  { grid: 'bow',   key: 'longshot',    role: null },
  { grid: 'staff', key: 'spellPower',  role: 'damage' },
  { grid: 'staff', key: 'overload',    role: null },
  { grid: 'staff', key: 'detonation',  role: null },
  { grid: 'staff', key: 'attunement',  role: null },
  { grid: 'staff', key: 'focus',       role: 'critDmg' },
  { grid: 'defense', key: 'bulwark',    role: null },
  { grid: 'defense', key: 'ironskin',   role: 'ironskin' },
  { grid: 'defense', key: 'thorns',     role: 'thorns' },
  { grid: 'defense', key: 'secondwind', role: 'secondwind' },
  { grid: 'defense', key: 'poise',      role: null },
  { grid: 'hp', key: 'vigor',      role: 'vigor' },
  { grid: 'hp', key: 'recovery',   role: 'recovery' },
  { grid: 'hp', key: 'lifeblood',  role: 'lifeblood' },
  { grid: 'hp', key: 'resilience', role: 'resilience' },
  { grid: 'hp', key: 'laststand',  role: null },
  { grid: 'endurance', key: 'stamina',      role: 'stamina' },
  { grid: 'endurance', key: 'conditioning', role: null },
  { grid: 'endurance', key: 'swiftness',    role: null },
  { grid: 'endurance', key: 'evasion',      role: null },
  { grid: 'endurance', key: 'reflexes',     role: null },
];
export function emptyT2Flat() {
  var out = {};
  T2_BENCH_CANONICAL.forEach(function (ch) {
    if (!ch.role) return;
    if (!out[ch.grid]) out[ch.grid] = {};
    out[ch.grid][ch.key] = 0;
  });
  return out;
}
/* T2_BENCH role for a grid+key pair (null = mechanical channel).  The
   channel tables' own `role` strings (maxhp/dmgreduce/…) predate the
   bench table and stay untouched — this is the pricing-side mapping. */
export function t2BenchRoleOf(grid, key) {
  for (var i = 0; i < T2_BENCH_CANONICAL.length; i++) {
    if (T2_BENCH_CANONICAL[i].grid === grid && T2_BENCH_CANONICAL[i].key === key) return T2_BENCH_CANONICAL[i].role;
  }
  return null;
}
/* What ONE point buys at benchmark B.  CEIL (server twin has the full
   why): a point is always AT LEAST its promised fraction, making the
   4-vigor-points-per-enemy-hit / 20-ironskin-points-per-full-soak
   anchors hold by algebra at every benchmark (sim gates BN-03/04). */
export function t2PointValue(role, B) {
  var r = T2_BENCH[role];
  if (!r) return 0;
  var s = t2BenchStats(B);
  return Math.max(1, Math.ceil(r.pct * (r.ref === 'hp' ? s.hp : s.dmg)));
}
/* Level at spend time = level BEFORE the point lands = 1 + points
   already placed — derived from the build total on both sides. */
export function t2SpendLevel(buildTotalBefore) {
  return Math.min(1000, 1 + Math.max(0, buildTotalBefore || 0));
}
/* Safe accumulator read for all the consumption sites below. */
export function t2FlatOf(rpg, grid, key) {
  return (rpg && rpg.t2Flat && rpg.t2Flat[grid] && typeof rpg.t2Flat[grid][key] === 'number')
    ? rpg.t2Flat[grid][key] : 0;
}
/* Deploy-order gate (the setT2SimpleEnabled pattern): wsClient flips
   this from state_sync.caps.t2bench.  Against an old worker the flag
   is absent, the gate stays off, and every helper below keeps the
   legacy t2Accel math — matching that worker's authoritative rolls
   and echoes.  Defaults ON (offline/tests). */
var _t2BenchEnabled = true;
export function setT2BenchEnabled(on) { _t2BenchEnabled = !!on; }
export function isT2BenchEnabled() { return _t2BenchEnabled; }
/* PRESENCE-gated live check: the accumulator is only used when the
   worker claims the capability AND the echo has actually delivered
   rpg.t2Flat — the frames between join and the first player_state,
   and any fixture without an accumulator, fall back to legacy math
   instead of reading everything as zero. */
export function t2BenchLive(rpg) {
  return _t2BenchEnabled && !!(rpg && rpg.t2Flat && typeof rpg.t2Flat === 'object');
}
/* Banked weapon-channel flat by weapon TYPE (greatsword shares sword). */
var _T2_WPN_FLAT_KEYS = {
  damage:  { sword: 'edge',        bow: 'drawPower', staff: 'spellPower' },
  critDmg: { sword: 'executioner', bow: 'headshot',  staff: 'focus' },
};
export function t2WpnBankedFlat(rpg, weaponType, role) {
  var cat = WEAPON_CATEGORY[weaponType] || 'sword';
  var keys = _T2_WPN_FLAT_KEYS[role];
  return keys ? t2FlatOf(rpg, cat, keys[cat]) : 0;
}
/* Replay-at-benchmark (twin of server t2ReplayFlat — the v9 migration
   / boundary heal / fixture builder).  Purchase history was never
   stored, so each channel's p points are assumed uniformly
   interleaved across the N total purchases: point j prices at global
   position ceil((2j-1)·N/(2p)) (midpoint stratification — exact when
   one channel holds every point; order-independent; idempotent). */
export function t2ReplayFlat(blob) {
  var out = emptyT2Flat();
  if (!blob || typeof blob !== 'object') return out;
  var pts = function (ch) {
    var spec = (ch.grid === 'sword' || ch.grid === 'bow' || ch.grid === 'staff')
      ? (blob.weaponSpecs && blob.weaponSpecs[ch.grid])
      : ch.grid === 'defense' ? blob.defenseSpec
      : ch.grid === 'hp' ? blob.hpSpec
      : blob.enduranceSpec;
    var v = (spec && typeof spec[ch.key] === 'number') ? spec[ch.key] : 0;
    return Math.max(0, Math.min(100, Math.floor(v)));
  };
  var N = 0;
  T2_BENCH_CANONICAL.forEach(function (ch) { N += pts(ch); });
  if (N <= 0) return out;
  T2_BENCH_CANONICAL.forEach(function (ch) {
    if (!ch.role) return;
    var p = pts(ch);
    var v = 0;
    for (var j = 1; j <= p; j++) {
      var pos = Math.ceil(((2 * j - 1) * N) / (2 * p));
      v += t2PointValue(ch.role, t2BenchLevel(t2SpendLevel(pos - 1)));
    }
    out[ch.grid][ch.key] = v;
  });
  return out;
}

/* Per-category channel definitions.  `role` drives the combat wiring
   (damage/crit are LIVE this slice; the rest are `active:false` and shown
   as "Soon" in the UI so points are never wasted on inert channels).
   `perPt` is the live combat coefficient for the active channels.
   `derive(v)` returns a short readout for the allocation panel. */
/* v2.3.1343 (owner directive 2026-07-16): the KID-SIMPLE reprice.
   Every channel is one sentence a 7-year-old understands, every value
   is a chunky whole number, and every cap lands at exactly 100 points
   (or the round 25/50/75/100 pierce breakpoints) — the v2.3.1156
   "no silent traps" rule stands.  Imbalance is accepted by design
   (fun-first, not competitive); BALANCE-PLAN §4c documents the
   posture so nobody "fixes" it back.  Prior pricing history lives in
   git — the derive() strings below are the player-facing contract. */
/* v2.3.1345 (owner round 2): ALL-FLAT + ACCELERATING.  Every readout
   is a flat number (damage, HP, ms, degrees, hit-counts — no percent
   signs), and the free-running channels accelerate (each point worth
   more than the last, t2Accel above).  Mechanically-capped channels
   (tempo/cleave/longshot/piercing) stay linear but read in flat units.
   Crit channels are COUNTERS: "LUCKY hit every N hits". */
/* v2.3.1451 (bench-locked): every flat-role derive accepts an optional
   ctx = { flat, next, bench } — the BANKED total, the next point's
   value, and the benchmark monster level, built by T2Panel from the
   live rpg when caps.t2bench is on.  Without ctx (old worker, stale
   panel) the legacy t2Accel string renders unchanged. */
var _dmgDerive = function (v, ctx) {
  if (ctx) {
    return v > 0
      ? 'hits +' + ctx.flat + ' harder · next +' + ctx.next + ' (Lv-' + ctx.bench + ' monsters)'
      : 'first point: +' + ctx.next + ' damage — a bite of a Lv-' + ctx.bench + ' monster';
  }
  return v > 0
    ? 'hits +' + t2Accel(v, T2_UNITS.damage) + ' harder · next +' + t2AccelNext(v, T2_UNITS.damage)
    : 'first point: +' + t2AccelNext(0, T2_UNITS.damage) + ' damage';
};
var _critDerive = function (v) {
  var n = t2CounterEvery(v);
  return n > 0 ? 'LUCKY hit every ' + n + ' hits' + (v >= 100 ? ' (MAX)' : '') : 'first point starts the counter';
};
var _critDmgDerive = function (v, ctx) {
  if (ctx) {
    return v > 0
      ? 'LUCKY hits hit +' + ctx.flat + ' harder · next +' + ctx.next + ' (Lv-' + ctx.bench + ' monsters)'
      : 'first point: +' + ctx.next + ' on luckies — sized to Lv-' + ctx.bench + ' monsters';
  }
  return v > 0
    ? 'LUCKY hits hit +' + t2Accel(v, T2_UNITS.critDmg) + ' harder · next +' + t2AccelNext(v, T2_UNITS.critDmg)
    : 'first point: +' + t2AccelNext(0, T2_UNITS.critDmg) + ' on luckies';
};
export const WEAPON_CHANNELS = {
  sword: [
    { key: 'edge',        label: 'Sharpened Edge', role: 'damage',  active: true,  perPt: DAMAGE_CHANNEL_FLAT,
      blurb: 'Your sword hits harder — and every point is bigger than the last.',
      derive: _dmgDerive },
    { key: 'precision',   label: 'Precision',      role: 'crit',    active: true,  perPt: 0.5,
      blurb: 'A guaranteed LUCKY hit every few swings — count to it!',
      derive: _critDerive },
    { key: 'executioner', label: 'Executioner',    role: 'critDmg', active: true, perPt: 2,
      blurb: 'Your LUCKY hits hit WAY harder — every point bigger than the last.',
      derive: _critDmgDerive },
    /* Capped mechanic (server cadence floor) — linear, shown in ms. */
    { key: 'tempo',       label: 'Tempo',          role: 'atkspd',  active: true, perPt: 0.5,
      blurb: 'Swing sooner — twice as fast at max!',
      derive: (v) => 'swings ' + Math.min(300, v * 3) + 'ms sooner' + (v >= 100 ? ' (MAX — 2x speed!)' : '') },
    /* v2.3.1345: cap 100° -> 207° — a maxed swing is the FULL CIRCLE. */
    { key: 'cleave',      label: 'Cleave',         role: 'cleave',  active: true, perPt: 2.07,
      blurb: 'Swing wider — a full spin attack at max!',
      derive: (v) => v >= 100 ? 'FULL-CIRCLE SPIN (MAX)' : 'swing +' + Math.round(Math.min(207, v * 2.07)) + '° wider' },
  ],
  bow: [
    { key: 'drawPower',    label: 'Draw Power',    role: 'damage',  active: true,  perPt: DAMAGE_CHANNEL_FLAT,
      blurb: 'Your arrows hit harder — and every point is bigger than the last.',
      derive: _dmgDerive },
    { key: 'marksmanship', label: 'Marksmanship',  role: 'crit',    active: true,  perPt: 0.5,
      blurb: 'A guaranteed LUCKY hit every few shots — count to it!',
      derive: _critDerive },
    { key: 'headshot',     label: 'Headshot',      role: 'critDmg', active: true, perPt: 2,
      blurb: 'Your LUCKY hits hit WAY harder — every point bigger than the last.',
      derive: _critDmgDerive },
    /* v2.3.1345: +1 through every 10 points — 10 bad guys at max. */
    { key: 'piercing',     label: 'Piercing',      role: 'pierce',  active: true, perPt: 0,
      blurb: 'Arrows fly THROUGH bad guys (+1 every 10 pts, 10 at max).',
      derive: (v) => { var n = Math.min(10, Math.floor(v / 10)); return n > 0 ? 'flies through ' + n + ' bad guys' + (n >= 10 ? ' (MAX)' : '') : 'next at 10 pts'; } },
    { key: 'longshot',     label: 'Longshot',      role: 'range',   active: true, perPt: 1,
      blurb: 'Arrows fly farther and faster — twice as far at max.',
      derive: (v) => 'flies +' + Math.min(400, v * 4) + ' farther' + (v >= 100 ? ' (MAX — 2x range!)' : '') },
  ],
  staff: [
    { key: 'spellPower',  label: 'Spell Power',    role: 'damage',  active: true,  perPt: DAMAGE_CHANNEL_FLAT,
      blurb: 'Your spells hit harder — and every point is bigger than the last.',
      derive: _dmgDerive },
    { key: 'overload',    label: 'Overload',       role: 'crit',    active: true,  perPt: 0.5,
      blurb: 'A guaranteed LUCKY hit every few casts — count to it!',
      derive: _critDerive },
    { key: 'detonation',  label: 'Detonation',     role: 'aoe',     active: true, perPt: 1,
      blurb: 'BIGGER BOOM — double the blast at max.',
      derive: (v) => 'boom +' + Math.min(100, v) + ' bigger' + (v >= 100 ? ' (MAX — 2x blast!)' : '') },
    { key: 'attunement',  label: 'Attunement',     role: 'status',  active: true, perPt: 1,
      blurb: 'Fire and ice stick to bad guys longer — twice as long at max.',
      derive: (v) => 'fire & ice last +' + Math.round(Math.min(100, v) * 0.04 * 10) / 10 + 's longer' + (v >= 100 ? ' (MAX)' : '') },
    /* Key stays 'focus' — the server's stats_update clamp and _saveRpg
       already know it, so no wire/storage change. */
    { key: 'focus',       label: 'Arcane Focus',   role: 'critDmg', active: true, perPt: 2,
      blurb: 'Your LUCKY hits hit WAY harder — every point bigger than the last.',
      derive: _critDmgDerive },
  ],
};

/* The category whose build is currently in effect (resolved from the
   equipped weapon).  Falls back to 'sword'. */
export function activeWeaponCategory(rpg) {
  if (!rpg) return 'sword';
  var wpn = getActiveWeapon(rpg);
  return (wpn && WEAPON_CATEGORY[wpn.type]) || 'sword';
}

/* Look up the live spec point total for a channel role in a category. */
function weaponChannelValueByRole(rpg, category, role) {
  var defs = WEAPON_CHANNELS[category];
  if (!defs || !rpg || !rpg.weaponSpecs || !rpg.weaponSpecs[category]) return 0;
  for (var i = 0; i < defs.length; i++) {
    if (defs[i].role === role && defs[i].active) {
      return rpg.weaponSpecs[category][defs[i].key] || 0;
    }
  }
  return 0;
}

/* Damage-channel POINT total for a specific weapon type's CATEGORY
   (used inside calcWeaponDmg so per-weapon readouts are accurate).
   v2.3.1153: returns raw points, not pts×perPt — the reprice made the
   channel multiplicative, so callers apply ×(1 + pts × DAMAGE_CHANNEL_PCT)
   instead of adding a flat term.  Mirrors server _wpnDmgChannel. */
export function weaponDamageBonusFor(rpg, weaponType) {
  var cat = WEAPON_CATEGORY[weaponType] || 'sword';
  var defs = WEAPON_CHANNELS[cat];
  if (!defs || !rpg || !rpg.weaponSpecs || !rpg.weaponSpecs[cat]) return 0;
  for (var i = 0; i < defs.length; i++) {
    if (defs[i].role === 'damage' && defs[i].active) {
      return rpg.weaponSpecs[cat][defs[i].key] || 0;
    }
  }
  return 0;
}

/* Crit-channel point total for a specific weapon type's CATEGORY (parallel to
   weaponDamageBonusFor, so per-slot loadout readouts + the server resolve the
   same crit channel by weapon type rather than only the active weapon). */
export function weaponCritStatFor(rpg, weaponType) {
  var cat = WEAPON_CATEGORY[weaponType] || 'sword';
  return weaponChannelValueByRole(rpg, cat, 'crit');
}

/* v2.3.1133: crit-DAMAGE-channel point total by weapon type (Executioner /
   Headshot / Arcane Focus) — parallel to weaponCritStatFor, fed as the 2nd
   arg into calcCritMult (+0.8% per point). */
export function weaponCritDmgStatFor(rpg, weaponType) {
  var cat = WEAPON_CATEGORY[weaponType] || 'sword';
  return weaponChannelValueByRole(rpg, cat, 'critDmg');
}

/* Flat base-damage bonus from the equipped category's damage channel. */
export function getWeaponDamageBonus(rpg) {
  return weaponDamageBonusFor(rpg, (getActiveWeapon(rpg) || {}).type);
}

/* Crit-channel point total for the equipped category — fed as the T2 amp
   (2nd arg) into calcCritChance/calcCritMult, replacing the old generic
   Ferocity stat. */
export function getWeaponCritStat(rpg) {
  return weaponChannelValueByRole(rpg, activeWeaponCategory(rpg), 'crit');
}

/* v2.3.1133: crit-dmg channel total for the equipped category — 2nd arg
   of calcCritMult, the way getWeaponCritStat feeds calcCritChance. */
export function getWeaponCritDmgStat(rpg) {
  return weaponChannelValueByRole(rpg, activeWeaponCategory(rpg), 'critDmg');
}

/* v2.3.1134: Tempo — swing-cooldown multiplier from the equipped
   category's atkspd channel.  Reads by role so a future bow/staff
   cadence channel plugs in free.  v2.3.1343: cap -20% -> -50% (floor
   0.50, kid-simple reprice) — the worker's monster_damage cadence
   floor was RESIZED in lockstep (600 × 0.50 × lag headroom); see
   swingCooldownMultFor. */
export function swingCooldownMult(rpg) {
  var wpn = rpg && getActiveWeapon(rpg);
  return swingCooldownMultFor(rpg, wpn && wpn.type);
}
/* v2.3.1207: per-type twin (the weaponDamageBonusFor convention) so
   display previews price the PREVIEWED weapon's own Tempo — a stash
   sword reads sword Tempo even while a bow is active.  Same formula +
   -20% cap as the combat gates (playerActions.js tap gate,
   monsterCombat.js auto-attack); swingCooldownMult above delegates
   here, so the cadence and the display can never drift apart.  Only
   the sword category has an atkspd channel today — bow/staff resolve
   to 0 pts (mult 1), identical to before. */
export function swingCooldownMultFor(rpg, weaponType) {
  /* v2.3.1660 (prog3): the allocated attack-speed stat is GLOBAL
     (tempo was sword-only) — −0.35%/pt, cap −35% at 100 pts.  Stays
     INSIDE the worker's 210ms cadence floor (600 × 0.65 × 0.7 lag
     headroom = 273ms), so no server change was needed; raise the
     per-point value and the floor together or fast swings get
     rejected (the lockstep rule below). */
  /* v2.3.1668: attack speed is PER COMBAT TYPE, and this function is
     already called with the weaponType being previewed/swung — so it
     reads that type's block.  A stash bow's readout shows the Bow
     investment even while a sword is in hand, which is the same
     behaviour the legacy per-weapon Tempo channel had. */
  if (prog3Live(rpg)) return Math.max(0.50, 1 - prog3AspdCut(rpg, prog3CatFor(weaponType)));  /* v2.3.2680: the curve on a relative worker */
  /* v2.3.1343 (kid-simple reprice): -0.5%/pt, floor 0.50 — swing twice
     as fast at the 100-pt cap.  SERVER LOCKSTEP: the worker's
     monster_damage hit-cadence floor is sized to THIS cap (600 × 0.50
     × lag headroom) — change them together or legit fast swings get
     rejected. */
  var pts = weaponChannelValueByRole(rpg, WEAPON_CATEGORY[weaponType] || 'sword', 'atkspd');
  return Math.max(0.50, 1 - pts * 0.005);
}

/* v2.3.1135: Piercing — extra monsters a bow arrow passes through.
   v2.3.1156: breakpoints 34/67/100 (was /25, trap past 75) so the 3rd
   pierce lands at the 100-pt cap.  Special arrows keep their unlimited
   pierce (pierceLeft stays undefined on them). */
export function bowPierceCount(rpg) {
  /* v2.3.1345: +1 pierce every 10 points — 10 bad guys at the cap. */
  var pts = weaponChannelValueByRole(rpg, 'bow', 'pierce');
  return Math.min(10, Math.floor(pts / 10));
}

/* v2.3.1135: Longshot — arrow speed + max-flight multiplier.  +0.5%/pt,
   cap +50% at the 100-pt channel cap (v2.3.1156).  PvP reach is clamped
   to the server's 250px cap at the player_attack send site (and again
   server-side — belt and braces). */
export function bowRangeMult(rpg) {
  /* v2.3.2592: under prog3 the reach is the allocated RANGE stat of the Bow
     lane (+0.5%/pt, +50% at cap; 1 against a worker without it).  Same
     semantics the Longshot channel had — the arrow flies farther AND
     faster (projectiles.js reads _rangeMult for both), and the 675 × 2.0
     envelope that path was tested to is wider than this stat reaches. */
  if (prog3Live(rpg)) return prog3RangeMult(rpg, 'bow');
  /* v2.3.1343: +1%/pt — arrows fly twice as far/fast at the cap. */
  var pts = weaponChannelValueByRole(rpg, 'bow', 'range');
  return 1 + Math.min(100, pts) * 0.01;
}
/* ═══ v2.3.2592: REACH FOR THE OTHER TWO LANES ═══
   Melee's swing envelope (SWING_RANGE / GS_INNER_RADIUS / GS_OUTER_RADIUS —
   monsterCombat's hit test AND the renderer's reach ring, so what is drawn
   is what hits) and the staff orb's flight (STAFF_LIFE) multiply by their
   own lane's RANGE.  Legacy characters had no such channel: 1.  Server
   bounds, checked: the PvE melee gate is 400 px against 72 × 1.5 + body,
   and the staff has no PvE proximity gate at all (combat.js). */
export function meleeRangeMult(rpg) {
  return prog3Live(rpg) ? prog3RangeMult(rpg, 'sword') : 1;
}
export function staffRangeMult(rpg) {
  return prog3Live(rpg) ? prog3RangeMult(rpg, 'staff') : 1;
}
/* The staff orb's life in ticks for THIS character — STAFF_LIFE scaled by
   the Magic lane's reach.  One reader for the four spawn sites (basic
   shot, retreat shot, special, and the peer mirror via the payload's
   `life`), so a retune cannot half-land the way v2.3.2387 warned. */
export function staffOrbLife(rpg) {
  /* v2.3.6986: from the reach THIS worker flies (prog3RangedBasePx): 675 / 5 =
     135, STAFF_LIFE exactly, against a worker without caps.shortRanged; 300 / 5
     = 60 with it (data/rangedReach.js) */
  return Math.round(prog3RangedBasePx() / STAFF_ORB_SPEED_PX * staffRangeMult(rpg));
}

/* v2.3.1136: Detonation — staff bolt hit-radius multiplier.  +0.7%/pt,
   cap +70% at the 100-pt channel cap (v2.3.1156).  Applied to the
   per-archetype staff radii in projectiles (the ×3 special-radius
   multiplier stacks on top, as before). */
export function staffAoeMult(rpg) {
  /* v2.3.1343: +1%/pt — double the blast radius at the cap. */
  var pts = weaponChannelValueByRole(rpg, 'staff', 'aoe');
  return 1 + Math.min(100, pts) * 0.01;
}

/* v2.3.1136: Attunement point total — stamped onto S.player._rpgAttune
   (replacing the retired Influence stamp) so applyStatus scales status
   duration at +0.5%/pt.  Global across weapons, like Influence was. */
export function getAttunementPts(rpg) {
  return weaponChannelValueByRole(rpg, 'staff', 'status');
}

/* v2.3.1134: Cleave — extra radians on the melee forward swing arc.
   +0.6°/pt, cap +45° (on GS_FORWARD_ARC's 180°).  Shared by the hit test
   (monsterCombat) AND the aim indicator (effectsRenderer) so the preview
   keeps matching the damage — that pairing is a contract (v2.3.939). */
export function cleaveArcBonus(rpg) {
  /* v2.3.1345: +2.07°/pt, cap +207° — a maxed swing is the FULL
     CIRCLE (153° greatsword base + 207 = 360).  SERVER LOCKSTEP: the
     PvP melee-arc validation accepts 2π. */
  var pts = weaponChannelValueByRole(rpg, 'sword', 'cleave');
  return Math.min(207, pts * 2.07) * Math.PI / 180;
}

/* Award damage-proportional XP to the equipped category and resolve any
   weapon-skill level-ups (each grants WEAPON_PTS_PER_LEVEL into that
   category's pool).  Returns {cat, level, points} when a level-up fired,
   else null, so callers can surface a toast. */
export function awardWeaponXp(rpg, dmg) {
  if (!rpg || !(dmg > 0)) return null;
  /* v2.3.1660 (prog3): trained XP is SERVER-owned now — the worker
     awards it at hit time from credited damage (_prog3AwardXp) and
     announces level-ups via prog3_level.  A local award here would
     double-celebrate and desync the legacy track the server keeps
     frozen for rollback. */
  if (prog3Live(rpg)) return null;
  var cat = activeWeaponCategory(rpg);
  if (!rpg.weaponSkills) rpg.weaponSkills = {};
  var sk = rpg.weaponSkills[cat] || (rpg.weaponSkills[cat] = { level: 0, xp: 0 });
  if (sk.level >= WEAPON_LEVEL_CAP) return null;
  sk.xp += dmg * WEAPON_XP_PER_DMG;
  var gained = 0;
  while (sk.level < WEAPON_LEVEL_CAP && sk.xp >= weaponXpRequired(sk.level)) {
    sk.xp -= weaponXpRequired(sk.level);
    sk.level++;
    gained++;
    if (!rpg.weaponUnspent) rpg.weaponUnspent = {};
    rpg.weaponUnspent[cat] = (rpg.weaponUnspent[cat] || 0) + WEAPON_PTS_PER_LEVEL;
  }
  if (sk.level >= WEAPON_LEVEL_CAP) sk.xp = 0;
  /* v2.3.1414 (owner): a combat-skill level-up fully restores hp/stamina/
     mana.  Local for instant bars; the server mirrors authoritatively
     when the level lands via stats_update (grids._handleStatsUpdate). */
  if (gained > 0) restoreCombatResources(rpg);
  return gained > 0 ? { cat: cat, level: sk.level, points: gained * WEAPON_PTS_PER_LEVEL } : null;
}

/* v2.3.1414: full combat-resource restore — level-up reward + the shared
   helper for anything else that wants a clean top-off. */
export function restoreCombatResources(rpg) {
  if (!rpg) return;
  if (typeof rpg.maxHp === 'number') rpg.hp = rpg.maxHp;
  if (typeof rpg.maxStamina === 'number') rpg.stamina = rpg.maxStamina;
  if (typeof rpg.maxMana === 'number') rpg.mana = rpg.maxMana;
}

/* Fresh per-category skill/spec/pool scaffolding for a new character. */
export function createDefaultWeaponT2() {
  var skills = {}, specs = {}, unspent = {};
  WEAPON_CATEGORIES.forEach(function (cat) {
    skills[cat] = { level: 0, xp: 0 };
    unspent[cat] = 0;
    var s = {};
    WEAPON_CHANNELS[cat].forEach(function (ch) { s[ch.key] = 0; });
    specs[cat] = s;
  });
  return { weaponSkills: skills, weaponSpecs: specs, weaponUnspent: unspent };
}

/* Backfill the per-category fields on an existing save and WIPE the retired
   generic Tier-2 (per the redesign: defense/sustain/CC move to a future
   gear track, weapons stay pure offense).  Idempotent. */
export function migrateWeaponT2(rpg) {
  if (!rpg) return rpg;
  var def = createDefaultWeaponT2();
  if (!rpg.weaponSkills)  rpg.weaponSkills  = def.weaponSkills;
  if (!rpg.weaponSpecs)   rpg.weaponSpecs   = def.weaponSpecs;
  if (!rpg.weaponUnspent) rpg.weaponUnspent = def.weaponUnspent;
  /* Fill any missing per-category sub-objects / channel keys. */
  WEAPON_CATEGORIES.forEach(function (cat) {
    if (!rpg.weaponSkills[cat])  rpg.weaponSkills[cat]  = { level: 0, xp: 0 };
    if (rpg.weaponUnspent[cat] == null) rpg.weaponUnspent[cat] = 0;
    if (!rpg.weaponSpecs[cat])   rpg.weaponSpecs[cat]   = {};
    WEAPON_CHANNELS[cat].forEach(function (ch) {
      if (rpg.weaponSpecs[cat][ch.key] == null) rpg.weaponSpecs[cat][ch.key] = 0;
    });
  });
  /* Wipe-and-reset the old generic T2 unless it has already been retired. */
  if (!rpg._t2Retired) {
    rpg.ferocity = 0;
    rpg.elementalMastery = 0;
    rpg.fortification = 0;
    rpg.restoration = 0;
    rpg.influence = 0;
    rpg.unspentT2 = 0;
    rpg._t2Retired = true;
  }
  return rpg;
}

/* ═══════════════════════════════════════════════════════════════════════
   DEFENSE — a 4th Tier-2 build category (v2.3.693), parallel to the weapon
   categories but TRAINED BY DEFENSIVE PLAY rather than damage dealt.

   Design mandate (user): formulas an 8th grader can do in their head, and the
   value a point buys is visible in the panel.  So every ACTIVE channel uses a
   ROUND per-point number with a clear cap:
     • Bulwark  — +1% block per point  (base block 25% → 75% cap at 50 pts)
     • Iron Skin — −0.5% damage taken per point  (−25% cap at 50 pts)
   Thorns / Second Wind / Poise ship as "Soon" so points are never wasted.
   Monsters have NO defense stat — player damage stays raw; these channels are
   purely the PLAYER's mitigation. ═══════════════════════════════════════ */
export const DEFENSE_PTS_PER_LEVEL = WEAPON_PTS_PER_LEVEL;
/* v2.3.1156: 50 -> the uniform 100 cap; every per-point coefficient
   below HALVED so cap-values are identical (power-neutral — stored
   points were doubled by the uniform-t2-caps migration). */
export const DEFENSE_CHANNEL_CAP = T2_CHANNEL_CAP;
export const DEFENSE_LEVEL_CAP = WEAPON_LEVEL_CAP;           // 100
/* XP weighting at the damage-taken sites: a blocked/mitigated hit trains at
   full rate; an unblocked hit trains at a quarter (so active blocking is the
   fast path and you can't AFK-tank your way up).  The caller multiplies the
   damage amount by one of these before calling awardDefenseXp. */
export const DEFENSE_XP_BLOCKED = 1.0;
export const DEFENSE_XP_TAKEN = 0.25;

/* v2.3.1345 (owner round 2): all-flat + accelerating (see the
   WEAPON_CHANNELS header).  Iron Skin/Thorns/Second Wind are FLAT
   accelerating numbers now; Bulwark and Poise are capped mechanics
   shown in flat energy/ms.  Bulwark's floor: blocking always drains
   at least 1. */
export const DEFENSE_CHANNELS = [
  { key: 'bulwark',   label: 'Bulwark',     role: 'blockstam', active: true,  perPt: 1,
    blurb: 'Blocking costs less energy — only 1 per block at max.',
    derive: (v) => v >= 100 ? 'blocks cost only 1 energy (MAX)' : 'blocks cost −' + Math.round(Math.min(100, v) * 0.14) + ' energy' },
  { key: 'ironskin',  label: 'Iron Skin',   role: 'dmgreduce', active: true,  perPt: 0.5,
    blurb: 'Every hit on you does flat less — each point bigger than the last.',
    derive: (v, ctx) => ctx
      ? (v > 0 ? 'every hit does −' + ctx.flat + ' to you · next −' + ctx.next + ' (Lv-' + ctx.bench + ' monsters)' : 'first point: −' + ctx.next + ' per hit from Lv-' + ctx.bench + ' monsters')
      : (v > 0 ? 'every hit does −' + t2Accel(v, T2_UNITS.ironskin) + ' to you · next −' + t2AccelNext(v, T2_UNITS.ironskin) : 'first point: −' + t2AccelNext(0, T2_UNITS.ironskin) + ' per hit') },
  { key: 'thorns',    label: 'Thorns',      role: 'reflect',   active: true, perPt: 1,
    blurb: 'Blocked monsters hurt THEMSELVES — each point bigger than the last.',
    derive: (v, ctx) => ctx
      ? (v > 0 ? 'blocked monsters take ' + ctx.flat + ' back · next +' + ctx.next + ' (Lv-' + ctx.bench + ' monsters)' : 'first point: ' + ctx.next + ' payback — sized to Lv-' + ctx.bench + ' monsters')
      : (v > 0 ? 'blocked monsters take ' + t2Accel(v, T2_UNITS.thorns) + ' back · next +' + t2AccelNext(v, T2_UNITS.thorns) : 'first point: ' + t2AccelNext(0, T2_UNITS.thorns) + ' payback') },
  { key: 'secondwind', label: 'Second Wind', role: 'regen',    active: true, perPt: 1,
    blurb: 'Survive a hit, heal a flat chunk right back (every 10s).',
    derive: (v, ctx) => ctx
      ? (v > 0 ? 'survive a hit → heal +' + ctx.flat + ' HP · next +' + ctx.next + ' (Lv-' + ctx.bench + ' monsters)' : 'first point: +' + ctx.next + ' HP — sized to Lv-' + ctx.bench + ' monsters')
      : (v > 0 ? 'survive a hit → heal +' + t2Accel(v, T2_UNITS.secondwind) + ' HP · next +' + t2AccelNext(v, T2_UNITS.secondwind) : 'first point: +' + t2AccelNext(0, T2_UNITS.secondwind) + ' HP') },
  { key: 'poise',     label: 'Poise',       role: 'poise',     active: true, perPt: 1,
    blurb: 'Shrug off stuns — never stunned at max.',
    derive: (v) => v >= 100 ? 'NEVER stunned (MAX)' : 'stuns are ' + Math.min(300, v * 3) + 'ms shorter' },
];

/* Spend point total for a defense channel key. */
export function getDefenseSpec(rpg, key) {
  return (rpg && rpg.defenseSpec && rpg.defenseSpec[key]) || 0;
}
/* v2.3.1153: Bulwark no longer adds block % (see the channel entry) —
   this returns 0 so every legacy readout ("Block: X%") reports the real
   base+shield block figure without touching its call sites. */
export function getDefenseBlockBonus() { return 0; }
/* v2.3.1153: Bulwark — multiplier on block stamina costs (−1%/pt, cap
   −50%).  Mirror of server _blockStaminaMult; used by the legacy local
   shield-drain path (BroTown rAF loop) for prediction. */
export function getBlockStaminaMult(rpg) {
  /* v2.3.1343: -1%/pt, cap -100% — free blocking at max.  Safe ONLY
     because both stamina-cost sites keep their Math.max(1, …) floor
     (blocking always drains at least 1 — no permanent-invuln turtle). */
  return 1 - Math.min(1.00, getDefenseSpec(rpg, 'bulwark') * 0.01);
}
/* v2.3.1345: Iron Skin is a FLAT accelerating soak now — every hit
   does this much less (floor 1 at the apply sites).  −5,050 at 100. */
export function getIronSkinFlat(rpg) {
  /* v2.3.1451: bench-locked banked value when the worker + echo
     support it; legacy accelerating flat otherwise. */
  if (t2BenchLive(rpg)) return t2FlatOf(rpg, 'defense', 'ironskin');
  return t2Accel(getDefenseSpec(rpg, 'ironskin'), T2_UNITS.ironskin);
}
/* Legacy fraction shape kept at 0 for stale readers. */
export function getIronSkinReduction() { return 0; }
/* v2.3.1137: Poise — multiplier on player stun/stagger durations.
   Client-owned: _playerStunUntil only gates the local player's input,
   so there is nothing to mirror.
   v2.3.1343: -1%/pt, floor 0 — never stunned at the 100-pt cap. */
export function poiseStunMult(rpg) {
  return 1 - Math.min(1.00, getDefenseSpec(rpg, 'poise') * 0.01);
}
/* v2.3.1345: flat variant — milliseconds shaved off a stun (3ms/pt,
   300 at the cap; base stuns are 250-300ms so max = immune). */
export function poiseStunFlatMs(rpg) {
  return Math.min(300, getDefenseSpec(rpg, 'poise') * 3);
}

/* Award defense-skill XP (already weighted by the caller) and resolve
   level-ups; each level grants DEFENSE_PTS_PER_LEVEL into defenseUnspent.
   Returns {level, points} on a level-up (for a toast), else null. */
export function awardDefenseXp(rpg, weightedAmount) {
  if (!rpg || !(weightedAmount > 0)) return null;
  /* v2.3.1660 (prog3): tanking trains nothing under the rebuild
     (decision 6-A) — the defense SKILL retired into the allocation
     pool at respec time. */
  if (prog3Live(rpg)) return null;
  if (!rpg.defenseSkill) rpg.defenseSkill = { level: 0, xp: 0 };
  var sk = rpg.defenseSkill;
  if (sk.level >= DEFENSE_LEVEL_CAP) return null;
  sk.xp += weightedAmount;
  var gained = 0;
  while (sk.level < DEFENSE_LEVEL_CAP && sk.xp >= weaponXpRequired(sk.level)) {
    sk.xp -= weaponXpRequired(sk.level);
    sk.level++;
    gained++;
    rpg.defenseUnspent = (rpg.defenseUnspent || 0) + DEFENSE_PTS_PER_LEVEL;
  }
  if (sk.level >= DEFENSE_LEVEL_CAP) sk.xp = 0;
  /* v2.3.1414: combat-skill level-up = full resource restore (see
     awardWeaponXp / restoreCombatResources). */
  if (gained > 0) restoreCombatResources(rpg);
  return gained > 0 ? { level: sk.level, points: gained * DEFENSE_PTS_PER_LEVEL } : null;
}

/* Apply Iron Skin to a raw post-block damage number (flat % cut, integers
   in → integers out; identity when the player has 0 Iron Skin points). */
/* v2.3.1314: Resilience mirror for client-local damage paths (legacy
   zones) — the server applies the same cut in _applyDamage.  Only hits
   above 20% of max HP qualify. */
export function applyResilience(rpg, dmg) {
  /* v2.3.1345: FLAT accelerating soak on big hits (>20% max HP) —
     −10,100 at the cap, floor 1. */
  var pts = (rpg && rpg.hpSpec && rpg.hpSpec.resilience) || 0;
  var maxHp = (rpg && rpg.maxHp) || 100;
  if (!(pts > 0) || !(dmg > 0.20 * maxHp)) return dmg;
  /* v2.3.1451: bench-locked banked soak when live; legacy otherwise. */
  var soak = t2BenchLive(rpg) ? t2FlatOf(rpg, 'hp', 'resilience') : t2Accel(pts, T2_UNITS.resilience);
  return Math.max(1, Math.round(dmg - soak));
}

export function applyIronSkin(rpg, dmg) {
  if (!(dmg > 0)) return dmg;
  /* v2.3.1345: flat soak, floor 1. */
  return Math.max(1, Math.round(dmg - getIronSkinFlat(rpg)));
}

/* Train Defense from a damage event.  `prevented` = damage the block stopped
   (trains at full rate), `taken` = damage that still landed (quarter rate).
   Returns the awardDefenseXp result (level-up info) or null.
   v2.3.1342: the GDD §1.4 "valid threat" ±5-level gate is REMOVED —
   under level-is-build (level = T2 points placed, cap 1000) a player's
   level races far past every monster's, so the gate would permanently
   freeze defense training the moment you spent your first few dozen
   points.  Fun-first, owner-approved.  Signature keeps attackerLevel/
   isBoss so the call sites don't churn (and a future re-gate is easy). */
export function trainDefense(rpg, prevented, taken, attackerLevel, isBoss) {
  if (!rpg) return null;
  void attackerLevel; void isBoss;
  var amt = (prevented > 0 ? prevented * DEFENSE_XP_BLOCKED : 0)
          + (taken > 0 ? taken * DEFENSE_XP_TAKEN : 0);
  return awardDefenseXp(rpg, amt);
}

/* Fresh defense scaffolding for a new character. */
export function createDefaultDefenseT2() {
  var spec = {};
  DEFENSE_CHANNELS.forEach(function (ch) { spec[ch.key] = 0; });
  return { defenseSkill: { level: 0, xp: 0 }, defenseSpec: spec, defenseUnspent: 0 };
}

/* Backfill defense fields on an existing save.  Idempotent. */
export function migrateDefenseT2(rpg) {
  if (!rpg) return rpg;
  if (!rpg.defenseSkill)  rpg.defenseSkill  = { level: 0, xp: 0 };
  if (rpg.defenseUnspent == null) rpg.defenseUnspent = 0;
  if (!rpg.defenseSpec)   rpg.defenseSpec   = {};
  DEFENSE_CHANNELS.forEach(function (ch) {
    if (rpg.defenseSpec[ch.key] == null) rpg.defenseSpec[ch.key] = 0;
  });
  /* Hard cap the active channels so a tampered save can't exceed the
     advertised maxima (server re-validates too). */
  rpg.defenseSpec.bulwark = Math.min(DEFENSE_CHANNEL_CAP, rpg.defenseSpec.bulwark || 0);
  rpg.defenseSpec.ironskin = Math.min(DEFENSE_CHANNEL_CAP, rpg.defenseSpec.ironskin || 0);
  return rpg;
}

/* ═══ v2.3.1154: HP + ENDURANCE GRIDS (BALANCE-PLAN spec Phases 2/4) ═══
   The last two build skills get channels.  Points accrue +1 per stat
   level (vitality for HP, endurance for Endurance — WEAPON_PTS_PER_LEVEL
   parity, granted in addBuildProg at the stat-increment crossing) with a
   retroactive backfill for existing saves (migrateGrids + the server's
   backfill-grid-points migration).  Channel cap 50 like the Defense
   grid; the SERVER additionally budget-clamps sum(spec) <= stat.
   Consumption is server-authoritative for everything that touches the
   authoritative pools/damage (vigor, recovery, lifeblood, stamina,
   conditioning, evasion); swiftness is client-owned movement (safe under
   the worker's 500 px/s anti-teleport bound — +10% lifts max legit speed
   ~276 -> ~304 px/s).  resilience/reflexes ship "Soon": resilience has
   nothing to consume (monsters don't crit), reflexes waits for
   server-owned dodge-roll timing. */
/* v2.3.1156: 50 -> the uniform 100 cap; coefficients halved so
   cap-values are identical (points doubled by migration). */
export const GRID_CHANNEL_CAP = T2_CHANNEL_CAP;
/* v2.3.1345 (owner round 2): all-flat + accelerating (see the
   WEAPON_CHANNELS header).  Vigor/Recovery/Lifeblood/Resilience are
   FLAT accelerating numbers (armor HP still doesn't scale with Vigor);
   Last Stand keeps its flat-seconds cooldown. */
export const HP_CHANNELS = [
  { key: 'vigor',      label: 'Vigor',      role: 'maxhp',    active: true,  perPt: 2,
    blurb: 'More health — each point gives more HP than the last.',
    derive: (v, ctx) => ctx
      ? (v > 0 ? '+' + ctx.flat + ' HP · next +' + ctx.next + ' (Lv-' + ctx.bench + ' monsters)' : 'first point: +' + ctx.next + ' HP — sized to Lv-' + ctx.bench + ' monsters')
      : (v > 0 ? '+' + t2Accel(v, T2_UNITS.vigor) + ' HP · next +' + t2AccelNext(v, T2_UNITS.vigor) : 'first point: +' + t2AccelNext(0, T2_UNITS.vigor) + ' HP') },
  { key: 'recovery',   label: 'Recovery',   role: 'healboost', active: true, perPt: 1,
    blurb: 'Every heal gives a flat bonus on top — each point bigger than the last.',
    derive: (v, ctx) => ctx
      ? (v > 0 ? 'every heal gives +' + ctx.flat + ' extra HP · next +' + ctx.next + ' (Lv-' + ctx.bench + ' monsters)' : 'first point: +' + ctx.next + ' per heal — sized to Lv-' + ctx.bench + ' monsters')
      : (v > 0 ? 'every heal gives +' + t2Accel(v, T2_UNITS.recovery) + ' extra HP · next +' + t2AccelNext(v, T2_UNITS.recovery) : 'first point: +' + t2AccelNext(0, T2_UNITS.recovery) + ' per heal') },
  { key: 'lifeblood',  label: 'Lifeblood',  role: 'killheal', active: true,  perPt: 1.5,
    blurb: 'Beat a monster, heal a flat chunk — each point bigger than the last.',
    derive: (v, ctx) => ctx
      ? (v > 0 ? 'beat a monster → heal +' + ctx.flat + ' HP · next +' + ctx.next + ' (Lv-' + ctx.bench + ' monsters)' : 'first point: +' + ctx.next + ' HP — sized to Lv-' + ctx.bench + ' monsters')
      : (v > 0 ? 'beat a monster → heal +' + t2Accel(v, T2_UNITS.lifeblood) + ' HP · next +' + t2AccelNext(v, T2_UNITS.lifeblood) : 'first point: +' + t2AccelNext(0, T2_UNITS.lifeblood) + ' HP') },
  { key: 'resilience', label: 'Resilience', role: 'resilience', active: true, perPt: 1,
    blurb: 'REALLY big hits do flat less — each point bigger than the last.',
    derive: (v, ctx) => ctx
      ? (v > 0 ? 'big hits do −' + ctx.flat + ' to you · next −' + ctx.next + ' (Lv-' + ctx.bench + ' monsters)' : 'first point: −' + ctx.next + ' off big hits from Lv-' + ctx.bench + ' monsters')
      : (v > 0 ? 'big hits do −' + t2Accel(v, T2_UNITS.resilience) + ' to you · next −' + t2AccelNext(v, T2_UNITS.resilience) : 'first point: −' + t2AccelNext(0, T2_UNITS.resilience) + ' off big hits') },
  /* v2.3.1313: owner-named 5th Vitality category; server-authoritative
     (_applyDamage); T2Panel gates spending on caps.laststand. */
  { key: 'laststand', label: 'Last Stand', role: 'laststand', active: true, perPt: 1,
    blurb: 'A deadly hit leaves you at 1 HP instead — once per cooldown.',
    derive: (v) => 'survive at 1 HP · ready every ' + Math.max(20, Math.round(120 - Math.min(100, v))) + 's' + (v >= 100 ? ' (MAX)' : '') },
];
/* v2.3.1345 (owner round 2): all-flat + accelerating.  Deep Lungs is
   FLAT accelerating energy; Conditioning refills a flat amount more
   per tick; Swiftness reads in flat speed (capped mechanic — the
   anti-teleport audit in movement.js still clears 500 px/s: flat +2.0
   speed at max is LOWER than the old ×1.5 cap); Evasion is a COUNTER
   ("a monster hit misses you every N"); Reflexes stays flat ms. */
export const ENDURANCE_CHANNELS = [
  { key: 'stamina',      label: 'Deep Lungs',   role: 'maxstam',   active: true,  perPt: 1,
    blurb: 'More energy — each point gives more than the last.',
    derive: (v, ctx) => ctx
      ? (v > 0 ? '+' + ctx.flat + ' energy · next +' + ctx.next + ' (Lv-' + ctx.bench + ' monsters)' : 'first point: +' + ctx.next + ' energy — sized to Lv-' + ctx.bench + ' monsters')
      : (v > 0 ? '+' + t2Accel(v, T2_UNITS.stamina) + ' energy · next +' + t2AccelNext(v, T2_UNITS.stamina) : 'first point: +' + t2AccelNext(0, T2_UNITS.stamina) + ' energy') },
  { key: 'conditioning', label: 'Conditioning', role: 'stamregen', active: true,  perPt: 0.5,
    blurb: 'Energy refills faster — a flat chunk more every beat.',
    derive: (v) => 'energy refills +' + Math.floor(Math.min(100, v) / 2) + ' extra per beat' + (v >= 100 ? ' (MAX)' : '') },
  { key: 'swiftness',    label: 'Swiftness',    role: 'movespd',   active: true,  perPt: 0.02,
    blurb: 'Run faster everywhere — speed 5.0 to 7.0 at max.',
    derive: (v) => 'run +' + (Math.min(100, v) * 0.02).toFixed(1) + ' faster' + (v >= 100 ? ' (MAX — speed 7.0!)' : '') },
  { key: 'evasion',      label: 'Evasion',      role: 'dodge',     active: true,  perPt: 0.5,
    blurb: 'Monster hits MISS you on a counter — every 2nd at max!',
    derive: (v) => { var n = t2CounterEvery(v); return n > 0 ? 'a hit MISSES you every ' + n + ' hits' + (v >= 100 ? ' (MAX)' : '') : 'first point starts the counter'; } },
  { key: 'reflexes',     label: 'Reflexes',     role: 'reflexes',  active: true, perPt: 2,
    blurb: 'Your dodge-roll shield lasts longer.',
    derive: (v) => 'roll shield +' + Math.min(200, v * 2) + 'ms longer' + (v >= 100 ? ' (MAX)' : '') },
];

/* Fresh grid scaffolding for a new character. */
export function createDefaultGrids() {
  var hp = {}, en = {};
  HP_CHANNELS.forEach(function (ch) { hp[ch.key] = 0; });
  ENDURANCE_CHANNELS.forEach(function (ch) { en[ch.key] = 0; });
  return { hpSpec: hp, hpUnspent: 0, enduranceSpec: en, enduranceUnspent: 0 };
}

/* Backfill grid fields on an existing save.  Idempotent — only fills
   ABSENT pools; the retroactive grant is 1 point per stat level minus
   points already spent (mirror of the server's backfill-grid-points
   migration). */
export function migrateGrids(rpg) {
  if (!rpg) return rpg;
  if (!rpg.hpSpec) rpg.hpSpec = {};
  if (!rpg.enduranceSpec) rpg.enduranceSpec = {};
  var sum = function (spec, defs) {
    return defs.reduce(function (a, ch) {
      var v = spec[ch.key];
      return a + (typeof v === 'number' ? Math.max(0, Math.min(GRID_CHANNEL_CAP, Math.floor(v))) : 0);
    }, 0);
  };
  HP_CHANNELS.forEach(function (ch) {
    rpg.hpSpec[ch.key] = Math.max(0, Math.min(GRID_CHANNEL_CAP, Math.floor(rpg.hpSpec[ch.key] || 0)));
  });
  ENDURANCE_CHANNELS.forEach(function (ch) {
    rpg.enduranceSpec[ch.key] = Math.max(0, Math.min(GRID_CHANNEL_CAP, Math.floor(rpg.enduranceSpec[ch.key] || 0)));
  });
  if (rpg.hpUnspent == null) rpg.hpUnspent = Math.max(0, Math.floor(rpg.vitality || 0) - sum(rpg.hpSpec, HP_CHANNELS));
  if (rpg.enduranceUnspent == null) rpg.enduranceUnspent = Math.max(0, Math.floor(rpg.endurance || 0) - sum(rpg.enduranceSpec, ENDURANCE_CHANNELS));
  return rpg;
}

/* v2.3.1156: one-time LOCAL-save migration for the uniform-cap reprice
   (twin of the server's uniform-t2-caps registry migration — the client
   blob lives in localStorage and never passes through the server
   registry).  Gated on the _t2uniform flag so it runs exactly once:
   - doubles the formerly-50-cap grids (defense/HP/endurance) — power-
     neutral, since every coefficient halved;
   - refunds the materially-repriced weapon channels (crit trio, tempo,
     cleave, piercing) into weaponUnspent, matching the server refund
     so the echo and the local blob agree. */
export function migrateUniformT2(rpg) {
  if (!rpg || rpg._t2uniform) return rpg;
  var dbl = function (spec, defs) {
    if (!spec) return;
    defs.forEach(function (ch) {
      if (typeof spec[ch.key] === 'number' && spec[ch.key] > 0) {
        spec[ch.key] = Math.min(T2_CHANNEL_CAP, Math.floor(spec[ch.key]) * 2);
      }
    });
  };
  dbl(rpg.defenseSpec, DEFENSE_CHANNELS);
  dbl(rpg.hpSpec, HP_CHANNELS);
  dbl(rpg.enduranceSpec, ENDURANCE_CHANNELS);
  var REFUND = { sword: ['precision', 'tempo', 'cleave'], bow: ['marksmanship', 'piercing'], staff: ['overload'] };
  Object.keys(REFUND).forEach(function (cat) {
    var spec = rpg.weaponSpecs && rpg.weaponSpecs[cat];
    if (!spec) return;
    REFUND[cat].forEach(function (k) {
      var pts = (typeof spec[k] === 'number') ? Math.max(0, Math.min(T2_CHANNEL_CAP, Math.floor(spec[k]))) : 0;
      if (pts > 0) {
        if (!rpg.weaponUnspent) rpg.weaponUnspent = {};
        rpg.weaponUnspent[cat] = Math.min(999, (rpg.weaponUnspent[cat] || 0) + pts);
      }
      if (spec[k]) spec[k] = 0;
    });
  });
  /* v2.3.1157: pools recompute to the canonical earned − spent at the
     doubled earn rate (2/level, 200 lifetime per skill) — the twin of
     the server's uniform-t2-pools migration.  Every pre-fix character
     only GAINS here (old rate was 1/level). */
  var spent = function (spec, defs) {
    return defs.reduce(function (a, ch) {
      var v = spec && spec[ch.key];
      return a + (typeof v === 'number' ? Math.max(0, Math.min(T2_CHANNEL_CAP, Math.floor(v))) : 0);
    }, 0);
  };
  var pool = function (level, used) {
    return Math.max(0, Math.min(200, 2 * Math.max(0, Math.floor(level || 0))) - used);
  };
  if (!rpg.weaponUnspent) rpg.weaponUnspent = {};
  ['sword', 'bow', 'staff'].forEach(function (cat) {
    var lvl = rpg.weaponSkills && rpg.weaponSkills[cat] && rpg.weaponSkills[cat].level;
    rpg.weaponUnspent[cat] = pool(lvl, spent(rpg.weaponSpecs && rpg.weaponSpecs[cat], WEAPON_CHANNELS[cat] || []));
  });
  rpg.defenseUnspent = pool(rpg.defenseSkill && rpg.defenseSkill.level, spent(rpg.defenseSpec, DEFENSE_CHANNELS));
  rpg.hpUnspent = pool(rpg.vitality, spent(rpg.hpSpec, HP_CHANNELS));
  rpg.enduranceUnspent = pool(rpg.endurance, spent(rpg.enduranceSpec, ENDURANCE_CHANNELS));
  rpg._t2uniform = true;
  return rpg;
}

/* Deploy-order gate (the v2.3.1119 caps pattern): recalcDerived applies
   the grid pool multipliers only while the connected worker advertises
   caps.hpEndGrids — an old worker's player_state echo would stomp a
   locally-boosted maxHp/maxStamina every flush otherwise.  Defaults ON
   so offline tools (balance sim, tests) and the pre-join window compute
   full values; wsClient flips it from state_sync. */
var _gridCapsEnabled = true;
export function setGridCapsEnabled(on) { _gridCapsEnabled = !!on; }
export function isGridCapsEnabled() { return _gridCapsEnabled; }

/* v2.3.1342: same deploy-order gate for the level-is-build derivation
   (level = T2 points placed, cap 1000).  Against an old worker the
   client keeps the legacy stat-sum formula, because the worker's
   player_state echo carries ITS derivation verbatim (wsClient accepts
   server level as authoritative) and the two formulas fighting would
   make the level flicker every flush.  Defaults ON (offline/tests);
   wsClient flips it from state_sync.caps.t2simple. */
var _t2SimpleEnabled = true;
export function setT2SimpleEnabled(on) { _t2SimpleEnabled = !!on; }
export function isT2SimpleEnabled() { return _t2SimpleEnabled; }

/* Grid channel FLATS — mirror the server helpers in grids.js.
   v2.3.1345 (owner round 2): accelerating flat everywhere the number
   can run free; legacy multiplier shapes kept as identity for any
   stale reader. */
export function getVigorFlat(rpg) {
  /* v2.3.1451: bench-locked banked HP when live; legacy accelerating
     flat against an old worker (whose echo would stomp anything else). */
  if (t2BenchLive(rpg)) return t2FlatOf(rpg, 'hp', 'vigor');
  return t2Accel((rpg && rpg.hpSpec && rpg.hpSpec.vigor) || 0, T2_UNITS.vigor);
}
export function getVigorMult() { return 1; }
/* Recovery: FLAT bonus added to every discrete heal. */
export function getRecoveryFlat(rpg) {
  if (t2BenchLive(rpg)) return t2FlatOf(rpg, 'hp', 'recovery'); /* v2.3.1451 */
  return t2Accel((rpg && rpg.hpSpec && rpg.hpSpec.recovery) || 0, T2_UNITS.recovery);
}
export function getRecoveryMult() { return 1; }
/* Deep Lungs: FLAT max-energy add. */
export function getStaminaFlat(rpg) {
  if (t2BenchLive(rpg)) return t2FlatOf(rpg, 'endurance', 'stamina'); /* v2.3.1451 */
  return t2Accel((rpg && rpg.enduranceSpec && rpg.enduranceSpec.stamina) || 0, T2_UNITS.stamina);
}
export function getStaminaGridMult() { return 1; }
/* Conditioning: FLAT extra regen per beat (+50/beat at cap). */
export function getConditioningFlat(rpg) {
  return Math.floor(Math.min(100, ((rpg && rpg.enduranceSpec && rpg.enduranceSpec.conditioning) || 0)) / 2);
}
export function getConditioningMult() { return 1; }
export function getSwiftnessMult() { return 1; }
/* Swiftness: FLAT speed units (+0.02/pt, +2.0 at cap: 5.0 -> 7.0).
   Anti-teleport audit: LOWER than the retired ×1.5 cap, so the 500
   px/s bound clears with more margin than v2.3.1343. */
export function getSwiftnessFlat(rpg) {
  return Math.min(2.0, ((rpg && rpg.enduranceSpec && rpg.enduranceSpec.swiftness) || 0) * 0.02);
}
export function getEvasionPts(rpg) {
  return (rpg && rpg.enduranceSpec && rpg.enduranceSpec.evasion) || 0;
}

/* §4.6 Rarity Tiers */
export const RARITY_TIERS = {
  common: {
    mult: 1.00,
    /* v2.3.1233: was #8B9695 — the old navy palette's neutral, which
       reads as RARE-blue on Lantern Slate surfaces (QA caught "Common"
       rendered blue in the Enchanter). Lantern common grey instead. */
    color: '#8B9695',
    label: 'Common',
    elements: 0
  },
  elemental: {
    mult: 1.50,
    color: '#3b82f6',
    label: 'Elemental',
    elements: 1
  },
  fusion: {
    mult: 2.25,
    color: '#a855f7',
    label: 'Fusion',
    elements: 2
  },
  shift: {
    mult: 3.00,
    color: '#f5c542',
    label: 'Shift',
    elements: 'adaptive'
  }
};

/* §10.1 Nine Elements */

/* §9.2 Status Definitions */
export const STATUS_DEFS = {
  burn: {
    dur: 5.0,
    refresh: 1.0,
    maxDur: 7.0,
    tick: 0.5,
    type: 'dot'
  },
  freeze: {
    dur: 5.0,
    refresh: 0.5,
    maxDur: 7.0,
    tick: null,
    type: 'cc'
  },
  soak: {
    dur: 5.0,
    refresh: 1.0,
    maxDur: 7.0,
    tick: null,
    type: 'debuff'
  },
  root: {
    dur: 5.0,
    refresh: 0.5,
    maxDur: 7.0,
    tick: 1.0,
    type: 'cc_dot'
  },
  shock: {
    dur: 5.0,
    refresh: 0,
    maxDur: 5.0,
    tick: null,
    type: 'amplifier'
  },
  fracture: {
    dur: 6.0,
    refresh: 0,
    maxDur: 6.0,
    tick: null,
    type: 'stacking',
    maxStacks: 5
  },
  slow: {
    dur: 5.0,
    refresh: 1.0,
    maxDur: 7.0,
    tick: null,
    type: 'soft_cc'
  },
  curse: {
    dur: 6.0,
    refresh: 1.0,
    maxDur: 8.0,
    tick: null,
    type: 'force_mult'
  },
  reveal: {
    dur: 5.0,
    refresh: 1.0,
    maxDur: 7.0,
    tick: null,
    type: 'debuff_heal'
  },
  /* v2.3.1569: Thorn — the "fight back" status.  tick: null because it
     is NOT a passive DoT: the damage lands when the AFFLICTED MONSTER
     ATTACKS (server _tickMonsters), which is what "retaliatory" means
     in a game where statuses sit on monsters and the only thing hitting
     them is you.  A passive tick here would just be a weaker Burn. */
  thorn: {
    dur: 6.0,
    refresh: 1.0,
    maxDur: 8.0,
    tick: null,
    type: 'retaliate'
  }
};

/* §10.2 Effectiveness Circle */
/* v2.3.1569: Flora enters the wheel between Venom and Water (GDD §10.2).
   Replaces the venom>water link with venom>flora>water — mirror of
   server/src/elemental.js EFFECTIVENESS; the two MUST stay identical. */
export const EFFECTIVENESS = [['flame', 'frost'], ['frost', 'storm'], ['storm', 'stone'], ['stone', 'wind'], ['wind', 'venom'], ['venom', 'flora'], ['flora', 'water'], ['water', 'flame']];
export function getEffectiveness(attackElem, targetElem) {
  if (!attackElem || !targetElem || attackElem === targetElem) return 1.0;
  /* Dark <-> Light mutual bonus */
  if (attackElem === 'dark' && targetElem === 'light' || attackElem === 'light' && targetElem === 'dark') return 1.25;
  for (var _i27 = 0, _EFFECTIVENESS = EFFECTIVENESS; _i27 < _EFFECTIVENESS.length; _i27++) {
    var _EFFECTIVENESS$_i = _slicedToArray(_EFFECTIVENESS[_i27], 2),
      strong = _EFFECTIVENESS$_i[0],
      weak = _EFFECTIVENESS$_i[1];
    if (attackElem === strong && targetElem === weak) return 1.25;
    if (attackElem === weak && targetElem === strong) return 0.75;
  }
  return 1.0;
}

/* ═══ STATUS EFFECT SYSTEM — §9 ═══ */

/* Apply a status to a target. Returns true if applied. */
/* v2.3.2512: `cat` — which combat type applied this status.  Elemental power
   is per weapon now, so the DoT tick and the collision roll below have to know
   which lane's points priced it (mirror of the server, which snapshots the
   power at application time for exactly this reason).  Optional: a caller that
   does not name one leaves it undefined and the readers fall back to the slot
   the player is holding, which is what every existing caller means anyway. */
export function applyStatus(target, statusId, source, now, cat) {
  if (!target.statuses) target.statuses = Object.create(null);  /* v2.3.1569: null-proto per CLAUDE.md rule 4 — status ids come from a
     closed server table so there is no live exploit here, but the map is
     id-keyed and the rule exists because that assumption keeps breaking. */
  var def = STATUS_DEFS[statusId];
  if (!def) return false;
  var existing = target.statuses[statusId];
  if (existing) {
    /* Refresh — extend or reset duration */
    if (def.refresh > 0) {
      existing.remaining = Math.min(existing.remaining + def.refresh, def.maxDur);
    } else {
      existing.remaining = def.dur; /* reset */
    }
    /* Stack if applicable (Fracture) */
    if (def.maxStacks && existing.stacks < def.maxStacks) {
      existing.stacks++;
    }
    existing.lastRefresh = now;
    return true;
  }

  /* New application */
  /* v2.3.1136: Attunement channel scales status duration — the
     successor to the retired §2.6 Influence bonus.
     v2.3.1343: +1%/pt, cap ×2.0 — fire & ice last twice as long at
     the 100-pt cap.  Mirrors server _attuneMult / elemental durMult. */
  var attuneBonus = source !== null && source !== void 0 && source._rpgAttune ? Math.min(2.0, 1 + source._rpgAttune * 0.01) : 1.0;
  target.statuses[statusId] = {
    id: statusId,
    remaining: def.dur * attuneBonus,
    maxDur: (def.maxDur || def.dur) * attuneBonus,
    stacks: 1,
    source: source,
    appliedAt: now,
    lastRefresh: now,
    lastTick: now,
    element: Object.keys(ELEMENTS).find(function (e) {
      return ELEMENTS[e].status === statusId;
    }) || null,
    cat: (cat === 'bow' || cat === 'staff' || cat === 'sword') ? cat : undefined /* v2.3.2512 */
  };
  return true;
}

/* v2.3.2512: the combat type whose elemental power prices a status — the one
   it was stamped with, else the lane the player is currently holding.  ONE
   definition: the DoT tick and the collision roll must never disagree about
   which lane paid, or the same burn would read two different numbers. */
function elemCatOf(rpg, status) {
  if (status && status.cat) return status.cat;
  var slot = (rpg && rpg.activeSlot) || 'melee';
  return slot === 'ranged' ? 'bow' : slot === 'staff' ? 'staff' : 'sword';
}

/* Tick all statuses on a target. Applies DoT damage. Returns array of expired status IDs.
   v2.3.1114: opts.applyHp=false keeps duration bookkeeping + FX timing but
   skips the local curHp mutation and DoT popup -- used for SERVER-driven
   monsters now that the worker ticks authoritative DoT and its monster_hit
   events carry the damage (the local mutation was a misprediction the next
   tick overwrote, and would now double the popups). */
const _NO_EXPIRED = Object.freeze([]);
export function tickStatuses(target, dt, now, rpg, opts) {
  var stMap = target && target.statuses;
  if (!stMap) return _NO_EXPIRED;
  var expired = null;
  for (var id in stMap) {
    if (!Object.prototype.hasOwnProperty.call(stMap, id)) continue;
    var status = stMap[id];
    status.remaining -= dt;
    /* DoT ticking */
    var def = STATUS_DEFS[id];
    if (def.tick && now - status.lastTick >= def.tick * 1000) {
      status.lastTick = now;
      var _elemP = (rpg && rpg.prog3) ? prog3ElemPower(rpg, elemCatOf(rpg, status)) : (rpg ? rpg.power || 0 : 0);
      var dotDmg = (id === 'burn' ? (5 + _elemP * 0.3) : id === 'root' ? (3 + _elemP * 0.15) : 0) * (rpg ? 1 + (rpg.elementalMastery || 0) * 0.0015 : 1);
      if (dotDmg > 0 && (!opts || opts.applyHp !== false)) {
        var _rd = Math.round(dotDmg);
        target.curHp = (target.curHp || target.hp) - _rd;
        target._lastDotDmg = { amount: _rd, statusId: id, ts: now };
      }
    }
    if (status.remaining <= 0) {
      (expired || (expired = [])).push(id);
      delete stMap[id];
    }
  }
  return expired || _NO_EXPIRED;
}

/* Get the element of the oldest status on a target (for collision detection) */
export function getOldestStatusElement(target) {
  var stMap = target && target.statuses;
  if (!stMap) return null;
  var oldest = null, oldestTime = Infinity;
  for (var id in stMap) {
    if (!Object.prototype.hasOwnProperty.call(stMap, id)) continue;
    if (stMap[id].appliedAt < oldestTime) { oldestTime = stMap[id].appliedAt; oldest = stMap[id]; }
  }
  return oldest ? oldest.element : null;
}

/* ═══ COLLISION RESOLVER — §10.3 ═══ */

/* Collision lookup — maps "setupElement|triggerElement" to collision data */
export const COLLISION_TABLE = {
  /* v2.3.1569 Flora pairs (GDD §10.4 names).  Bases are calibrated
     against comparable existing entries, not invented: Flora's identity
     is sustain, so it sits low-to-mid on the curve, with Lightning Rod
     as its one burst outlier. */
  'flora|flame': {
    id: 'wildfire',
    name: 'Wildfire',
    base: 45,
    coeff: 0.8,
    stat: 'power',
    type: 'burst'
  },
  'flora|frost': {
    id: 'thaw_bloom',
    name: 'Thaw Bloom',
    base: 25,
    coeff: 0.5,
    stat: 'vitality',
    type: 'burst'
  },
  'flora|water': {
    id: 'overgrowth',
    name: 'Overgrowth',
    base: 30,
    coeff: 0.6,
    stat: 'vitality',
    type: 'burst'
  },
  'flora|venom': {
    id: 'blight_garden',
    name: 'Blight Garden',
    base: 40,
    coeff: 0.7,
    stat: 'mind',
    type: 'burst'
  },
  'flora|storm': {
    id: 'lightning_rod',
    name: 'Lightning Rod',
    base: 65,
    coeff: 1.1,
    stat: 'agility',
    type: 'burst'
  },
  'flora|stone': {
    id: 'petrified_wood',
    name: 'Petrified Wood',
    base: 30,
    coeff: 0.6,
    stat: 'vitality',
    type: 'burst'
  },
  'flora|wind': {
    id: 'scatter_seed',
    name: 'Scatter Seed',
    base: 30,
    coeff: 0.5,
    stat: 'agility',
    type: 'burst'
  },
  'flora|dark': {
    id: 'withering',
    name: 'Withering',
    base: 45,
    coeff: 0.8,
    stat: 'mind',
    type: 'burst'
  },
  'flora|light': {
    id: 'purifying_bloom',
    name: 'Purifying Bloom',
    base: 50,
    coeff: 0.9,
    stat: 'vitality',
    type: 'burst'
  },
  'flame|frost': {
    id: 'steam',
    name: 'Steam',
    base: 40,
    coeff: 0.8,
    stat: 'power',
    type: 'burst'
  },
  'flame|water': {
    id: 'quench',
    name: 'Quench',
    base: 45,
    coeff: 0.9,
    stat: 'power',
    type: 'burst'
  },
  'flame|venom': {
    id: 'toxic_fumes',
    name: 'Toxic Fumes',
    base: 30,
    coeff: 0.6,
    stat: 'power',
    type: 'dot'
  },
  'flame|storm': {
    id: 'overcharge',
    name: 'Overcharge',
    base: 70,
    coeff: 1.2,
    stat: 'agility',
    type: 'burst'
  },
  'flame|stone': {
    id: 'magma',
    name: 'Magma',
    base: 50,
    coeff: 1.0,
    stat: 'power',
    type: 'burst'
  },
  'flame|wind': {
    id: 'firestorm',
    name: 'Firestorm',
    base: 35,
    coeff: 0.7,
    stat: 'power',
    type: 'spread'
  },
  'frost|water': {
    id: 'flash_freeze',
    name: 'Flash Freeze',
    base: 25,
    coeff: 0.5,
    stat: 'vitality',
    type: 'cc'
  },
  'frost|venom': {
    id: 'shatter',
    name: 'Shatter',
    base: 70,
    coeff: 1.2,
    stat: 'agility',
    type: 'burst'
  },
  'frost|storm': {
    id: 'hailstorm',
    name: 'Hailstorm',
    base: 50,
    coeff: 0.8,
    stat: 'agility',
    type: 'aoe'
  },
  'frost|stone': {
    id: 'permafrost',
    name: 'Permafrost',
    base: 20,
    coeff: 0.4,
    stat: 'vitality',
    type: 'cc'
  },
  'frost|wind': {
    id: 'blizzard',
    name: 'Blizzard',
    base: 45,
    coeff: 0.7,
    stat: 'agility',
    type: 'aoe'
  },
  'water|venom': {
    id: 'dilute',
    name: 'Dilute',
    base: 30,
    coeff: 0.6,
    stat: 'vitality',
    type: 'heal'
  },
  'water|storm': {
    id: 'conduit',
    name: 'Conduit',
    base: 55,
    coeff: 1.0,
    stat: 'agility',
    type: 'chain'
  },
  'water|stone': {
    id: 'mudslide',
    name: 'Mudslide',
    base: 40,
    coeff: 0.7,
    stat: 'vitality',
    type: 'aoe'
  },
  'water|wind': {
    id: 'monsoon',
    name: 'Monsoon',
    base: 25,
    coeff: 0.5,
    stat: 'agility',
    type: 'spread'
  },
  'venom|storm': {
    id: 'blight',
    name: 'Blight',
    base: 60,
    coeff: 1.0,
    stat: 'mind',
    type: 'burst'
  },
  'venom|stone': {
    id: 'petrify',
    name: 'Petrify',
    base: 35,
    coeff: 0.6,
    stat: 'vitality',
    type: 'cc'
  },
  'venom|wind': {
    id: 'miasma',
    name: 'Miasma',
    base: 30,
    coeff: 0.5,
    stat: 'mind',
    type: 'dot'
  },
  'storm|stone': {
    id: 'seismic_pulse',
    name: 'Seismic Pulse',
    base: 55,
    coeff: 0.9,
    stat: 'power',
    type: 'aoe'
  },
  'storm|wind': {
    id: 'tempest',
    name: 'Tempest',
    base: 50,
    coeff: 0.8,
    stat: 'agility',
    type: 'chain'
  },
  'stone|wind': {
    id: 'erosion',
    name: 'Erosion',
    base: 20,
    coeff: 0.4,
    stat: 'vitality',
    type: 'debuff'
  },
  /* Dark pairs */
  'dark|flame': {
    id: 'hellfire',
    name: 'Hellfire',
    base: 65,
    coeff: 1.1,
    stat: 'power',
    type: 'burst'
  },
  'dark|frost': {
    id: 'dread',
    name: 'Dread',
    base: 40,
    coeff: 0.7,
    stat: 'vitality',
    type: 'cc'
  },
  'dark|water': {
    id: 'drown',
    name: 'Drown',
    base: 45,
    coeff: 0.8,
    stat: 'vitality',
    type: 'dot'
  },
  'dark|venom': {
    id: 'wither',
    name: 'Wither',
    base: 50,
    coeff: 0.9,
    stat: 'mind',
    type: 'dot'
  },
  'dark|storm': {
    id: 'hex',
    name: 'Hex',
    base: 60,
    coeff: 1.0,
    stat: 'mind',
    type: 'burst'
  },
  'dark|stone': {
    id: 'shackle',
    name: 'Shackle',
    base: 55,
    coeff: 0.9,
    stat: 'power',
    type: 'cc'
  },
  'dark|wind': {
    id: 'haunt',
    name: 'Haunt',
    base: 35,
    coeff: 0.6,
    stat: 'agility',
    type: 'debuff'
  },
  /* Light pairs */
  'light|flame': {
    id: 'radiant_fire',
    name: 'Radiant Fire',
    base: 50,
    coeff: 0.8,
    stat: 'mind',
    type: 'burst_heal'
  },
  'light|frost': {
    id: 'purify',
    name: 'Purify',
    base: 40,
    coeff: 0.7,
    stat: 'vitality',
    type: 'cleanse'
  },
  'light|water': {
    id: 'baptism',
    name: 'Baptism',
    base: 60,
    coeff: 1.0,
    stat: 'vitality',
    type: 'aoe_heal'
  },
  'light|venom': {
    id: 'cleansing_bloom',
    name: 'Cleansing Bloom',
    base: 45,
    coeff: 0.7,
    stat: 'vitality',
    type: 'cleanse'
  },
  'light|storm': {
    id: 'divine_strike',
    name: 'Divine Strike',
    base: 90,
    coeff: 1.4,
    stat: 'mind',
    type: 'burst'
  },
  'light|stone': {
    id: 'consecrate',
    name: 'Consecrate',
    base: 35,
    coeff: 0.6,
    stat: 'vitality',
    type: 'zone_heal'
  },
  'light|wind': {
    id: 'salvation',
    name: 'Salvation',
    base: 55,
    coeff: 0.9,
    stat: 'mind',
    type: 'aoe_heal'
  },
  /* Dark + Light capstone */
  'dark|light': {
    id: 'eclipse',
    name: 'Eclipse',
    base: 120,
    coeff: 1.8,
    stat: 'vitality',
    type: 'capstone'
  }
};

/* Make collision lookup bidirectional (setup+trigger order doesn't matter for lookup, but
   we always consume the SETUP status, which is the one already on the target) */
export function lookupCollision(setupElement, triggerElement) {
  return COLLISION_TABLE[setupElement + '|' + triggerElement] || COLLISION_TABLE[triggerElement + '|' + setupElement] || null;
}

/* §10.3 Resolve a collision. Returns collision damage dealt, or 0 if no collision. */
export function resolveCollision(target, triggerElement, source, rpg, now) {
  if (!target.statuses) return null;

  /* Find the oldest status with a different element than the trigger */
  var setupStatus = null,
    setupElement = null;
  var oldestTime = Infinity;
  for (var _i30 = 0, _Object$entries3 = Object.entries(target.statuses); _i30 < _Object$entries3.length; _i30++) {
    var _Object$entries3$_i = _slicedToArray(_Object$entries3[_i30], 2),
      id = _Object$entries3$_i[0],
      status = _Object$entries3$_i[1];
    if (status.element && status.element !== triggerElement && status.appliedAt < oldestTime) {
      oldestTime = status.appliedAt;
      setupStatus = status;
      setupElement = status.element;
    }
  }
  if (!setupElement) return null;
  var collision = lookupCollision(setupElement, triggerElement);
  if (!collision) return null;

  /* Calculate collision damage — §10.6.  v2.3.2199: prog3 players scale
     off the allocated `elem` stat (mirror of the server's elemAttackStat
     seam); legacy players keep the named T1 stat, byte for byte. */
  /* v2.3.2512: per weapon — one shared reader (prog3ElemPower) rather than a
     third inline copy of the same arithmetic. */
  var statValue = (rpg && rpg.prog3)
    ? prog3ElemPower(rpg, elemCatOf(rpg, setupStatus))
    : (rpg[collision.stat] || 0);
  var dmg = collision.base + statValue * collision.coeff;

  /* §5.7 Resonance — bonus damage if the consumed status was inside its
     final RESONANCE_WINDOW_RATIO of duration. Linear from
     RESONANCE_BONUS_BASE at window entry to RESONANCE_BONUS_PEAK at expiry. */
  var resonanceDepth = 0;
  var resonanceMult = 1;
  if (setupStatus && setupStatus.maxDur > 0) {
    var windowSize = setupStatus.maxDur * RESONANCE_WINDOW_RATIO;
    if (setupStatus.remaining <= windowSize) {
      var elapsedInWindow = windowSize - setupStatus.remaining;
      resonanceDepth = Math.max(0, Math.min(1, elapsedInWindow / windowSize));
      var bonus = RESONANCE_BONUS_BASE + resonanceDepth * (RESONANCE_BONUS_PEAK - RESONANCE_BONUS_BASE);
      resonanceMult = 1 + bonus;
      dmg *= resonanceMult;
    }
  }
  var resonating = resonanceMult > 1;

  /* Elemental Mastery multiplier — §2.2 */
  dmg *= 1 + (rpg.elementalMastery || 0) * 0.0015;

  /* Volatile bonus — §4.7 */
  var activeWpn = getActiveWeapon(rpg);
  if (activeWpn.isVolatile) dmg *= 1.30;

  /* Effectiveness — §10.2 */
  if (target.element) dmg *= getEffectiveness(triggerElement, target.element);

  /* Capture the consumed status's remaining duration before deletion — the
     §5.9.4 combo spread mechanic propagates the consumed status with a
     fraction of its remaining duration. */
  var consumedRemaining = setupStatus.remaining || 0;

  /* Consume setup status */
  delete target.statuses[setupStatus.id];

  /* §5.7.7 Resonance streak — increment on resonance-timed collisions
     within RESONANCE_STREAK_WINDOW_MS, otherwise reset. Mana restore
     scales with the streak count up to RESONANCE_STREAK_CAP. */
  if (!source._resonanceStreak) source._resonanceStreak = { count: 0, lastTs: 0 };
  var rs = source._resonanceStreak;
  var streakMult = 1;
  if (resonating) {
    if (now - rs.lastTs <= RESONANCE_STREAK_WINDOW_MS) {
      rs.count = Math.min(rs.count + 1, 5);
    } else {
      rs.count = 1;
    }
    rs.lastTs = now;
    streakMult = 1 + Math.min(rs.count * RESONANCE_STREAK_MANA_BONUS, RESONANCE_STREAK_CAP);
  } else {
    rs.count = 0;
  }

  /* §3.5 Mana restore.  v2.3.1155: restoration mult deleted with the
     stat (×1.0 for every live player; server mirror deleted in lockstep). */
  var manaRestored = 0;
  /* v2.3.4387: ...on a RESONATING collision only, as the worker pays it
     (server/src/combat.js _collisionResonance).  Paid on every collision
     here, the phone floated "+N MP" the worker never paid (its next mana
     update took it back) and stamped the 3 s throttle with it, so a
     resonating one right after showed nothing (VB-1 D1-1). */
  if (rpg && resonating && now - (source._lastCollisionMana || 0) >= 3000) {
    source._lastCollisionMana = now;
    var baseRestore = 0.04 * rpg.maxMana;
    manaRestored = Math.round(baseRestore * streakMult);
    rpg.mana = Math.min(rpg.maxMana, (rpg.mana || 0) + manaRestored);
  }
  return {
    collision: collision,
    damage: Math.round(dmg),
    setupElement: setupElement,
    triggerElement: triggerElement,
    manaRestored: manaRestored,
    consumed: setupStatus.id,
    consumedRemaining: consumedRemaining,
    resonating: resonating,
    resonanceDepth: resonanceDepth,
    resonanceMult: resonanceMult,
    streakCount: rs.count,
    streakMult: streakMult
  };
}

/* Discovered collisions tracker */
export const discoveredCollisions = new Set();
try {
  var saved = JSON.parse(localStorage.getItem('bt_codex'));
  if (saved) saved.forEach(function (c) {
    return discoveredCollisions.add(c);
  });
} catch (_unused) {}
export function discoverCollision(collisionId) {
  if (discoveredCollisions.has(collisionId)) return false;
  discoveredCollisions.add(collisionId);
  try {
    localStorage.setItem('bt_codex', JSON.stringify(_toConsumableArray(discoveredCollisions)));
  } catch (_unused2) {}
  return true; /* first discovery */
}

/* ═══ ENCYCLOPEDIA — discovered monsters, materials, zones ═══ */
export const discoveredMonsters = new Set();
try {
  var _saved = JSON.parse(localStorage.getItem('bt_bestiary'));
  if (_saved) _saved.forEach(function (c) {
    return discoveredMonsters.add(c);
  });
} catch (_unused3) {}
export function discoverMonster(archetype, zoneId) {
  var key = archetype + ':' + zoneId;
  if (discoveredMonsters.has(key)) return false;
  discoveredMonsters.add(key);
  try {
    localStorage.setItem('bt_bestiary', JSON.stringify(_toConsumableArray(discoveredMonsters)));
  } catch (_unused4) {}
  return true;
}
export const discoveredMaterials = new Set();
try {
  var _saved2 = JSON.parse(localStorage.getItem('bt_materials'));
  if (_saved2) _saved2.forEach(function (c) {
    return discoveredMaterials.add(c);
  });
} catch (_unused5) {}
export function discoverMaterial(skill, name) {
  var key = skill + ':' + name;
  if (discoveredMaterials.has(key)) return false;
  discoveredMaterials.add(key);
  try {
    localStorage.setItem('bt_materials', JSON.stringify(_toConsumableArray(discoveredMaterials)));
  } catch (_unused6) {}
  return true;
}
export const visitedZones = new Set();
try {
  var _saved3 = JSON.parse(localStorage.getItem('bt_zones'));
  if (_saved3) _saved3.forEach(function (c) {
    return visitedZones.add(c);
  });
} catch (_unused7) {}
export function discoverZone(zoneId) {
  if (visitedZones.has(zoneId)) return;
  visitedZones.add(zoneId);
  try {
    localStorage.setItem('bt_zones', JSON.stringify(_toConsumableArray(visitedZones)));
  } catch (_unused8) {}
}

/* §6.1 Monster Scaling — tri-phase */
/* v2.3.1140: BF-1 fix — monster HP compounded 1.065^level while player
   damage grows linearly, so HP outran damage across L25-L80 (L35 and L65
   INV-03 kill-time gates failed at 5 hits vs 2-3/3-4 targets).  Ramp
   flattened 1.065 -> 1.052, sim-verified: all four §6.5 audit points pass
   (tools/balance-sim.mjs --strict).  The curve now lives in this ONE
   exported object -- consumed by createMonster below, MIRRORED in
   server/src/data.js MONSTER_HP_CURVE (keep in sync), and IMPORTED by
   tools/balance-sim.mjs (which previously hardcoded a copy that could
   drift).  Damage/XP/gold curves are untouched (BF-1 is HP-only). */
export const MONSTER_HP_CURVE = { base: 12.5, ramp: 1.052, plateau: 1.035, endgame: 1.025, flat: 100, flatLow: 50, flatLowMaxLvl: 2,
  flatRamp: 1.10, flatPlateau: 1.035, flatEndgame: 1.025 }; /* v2.3.1346: owner — every monster +100 HP flat.  v2.3.1364: owner — Lv1-2 monsters carry 50 LESS of it (flatLow) so starter fights don't feel spongy.  v2.3.3055: the flat GROWS from Lv3 — the reasoning is on the SERVER copy (server/src/data.js) */
/* v2.3.3055: the damage curve, centralized beside the HP one (mirror of
   server/src/data.js MONSTER_DMG_CURVE; 1.065 was 1.045). */
export const MONSTER_DMG_CURVE = { base: 12, ramp: 1.065, plateau: 1.025, endgame: 1.018 };

/* v2.3.1364: level-aware flat HP term.  Use this instead of reading
   MONSTER_HP_CURVE.flat directly at spawn sites — Lv1-2 gets flatLow.
   MIRRORED in server/src/data.js monsterHpFlat (keep in sync). */
export function monsterHpFlat(level) {
  var low = MONSTER_HP_CURVE.flatLowMaxLvl || 0;
  if (level <= low) return MONSTER_HP_CURVE.flatLow || 0;
  var flat = MONSTER_HP_CURVE.flat || 0;
  if (!MONSTER_HP_CURVE.flatRamp) return flat;
  /* v2.3.3055: `flat` at the first level past flatLow, growing from there */
  return monsterStat(flat, level - low, MONSTER_HP_CURVE.flatRamp, MONSTER_HP_CURVE.flatPlateau, MONSTER_HP_CURVE.flatEndgame);
}
/* v2.3.3055: the retired T2 yardstick keeps its pre-growth flat (mirror of
   server/src/data.js t2BenchFlat). */
export function t2BenchFlat(level) {
  return level <= (MONSTER_HP_CURVE.flatLowMaxLvl || 0) ? (MONSTER_HP_CURVE.flatLow || 0) : (MONSTER_HP_CURVE.flat || 0);
}

export function monsterStat(base, level, rRamp, rPlateau, rEndgame) {
  if (level <= 30) return Math.ceil(base * Math.pow(rRamp, level - 1));
  var at30 = Math.ceil(base * Math.pow(rRamp, 29));
  if (level <= 65) return Math.ceil(at30 * Math.pow(rPlateau, level - 30));
  var at65 = Math.ceil(at30 * Math.pow(rPlateau, 35));
  return Math.ceil(at65 * Math.pow(rEndgame, level - 65));
}

/* §6.3 Enemy Archetypes */
export const ARCHETYPES = {
  fodder: {
    hpMult: 0.6,
    dmgMult: 0.8,
    spdMult: 1.0,
    emoji: '🟢',
    color: '#3dd497'
  },
  /* Fire goblin — Ember Fields variant.  HP/dmg mirror fodder so the
     server's authoritative scalars (which only know the base fodder
     archetype) stay in sync with the local view.  Toughness is
     delivered by a 1/4 incoming-damage scalar applied in the player
     hit paths instead of inflated HP -- this way solo and multiplayer
     both converge on 3-4 hits to kill.

     spdMult: 3.0 -- goblin chases ~3x faster than slime fodder
     (per user feedback v2.3.3).  Only affects single-player /
     client-spawned monsters; server-managed monsters move at the
     server's authoritative speed. */
  fireGoblin: {
    hpMult: 0.6,
    dmgMult: 0.8,
    spdMult: 3.0,
    emoji: '🔥',
    color: '#ea580c'
  },
  brute: {
    hpMult: 1.5,
    dmgMult: 1.3,
    spdMult: 0.7,
    emoji: '🪨',
    color: '#6b6b6b'
  },
  swarm: {
    hpMult: 0.4,
    dmgMult: 0.6,
    spdMult: 1.2,
    emoji: '🦇',
    color: '#9333ea'
  },
  sentinel: {
    hpMult: 1.0,
    dmgMult: 1.0,
    spdMult: 1.0,
    emoji: '🛡️',
    color: '#e8e8e8'
  },
  volatile: {
    hpMult: 0.8,
    dmgMult: 1.0,
    spdMult: 1.0,
    emoji: '💥',
    color: '#ea580c'
  },
  stalker: {
    hpMult: 0.7,
    dmgMult: 1.2,
    spdMult: 1.3,
    emoji: '👁️',
    color: '#2C3E50'
  },
  hexer: {
    hpMult: 0.9,
    dmgMult: 0.8,
    spdMult: 1.0,
    emoji: '💀',
    color: '#8E44AD'
  },
  snowman: {
    hpMult: 1.3,
    dmgMult: 1.1,
    spdMult: 0.8,
    emoji: '⛄',
    color: '#b0d8f0'
  }
};

/* Spawn a monster instance from archetype + zone level */
export function createMonster(id, archetype, level, x, y, element) {
  var a = ARCHETYPES[archetype];
  // baseline-10 rescale: 60 ÷ 4.8; curve constants centralized v2.3.1140 (BF-1)
  var baseHp = monsterStat(MONSTER_HP_CURVE.base, level, MONSTER_HP_CURVE.ramp, MONSTER_HP_CURVE.plateau, MONSTER_HP_CURVE.endgame);
  var baseDmg = monsterStat(MONSTER_DMG_CURVE.base, level, MONSTER_DMG_CURVE.ramp, MONSTER_DMG_CURVE.plateau, MONSTER_DMG_CURVE.endgame); /* v2.3.3055 */
  var baseXp = monsterStat(10, level, 1.045, 1.025, 1.018);
  var baseGold = monsterStat(5, level, 1.035, 1.020, 1.015);
  return {
    id: id,
    archetype: archetype,
    level: level,
    element: element || null,
    hp: Math.ceil(baseHp * a.hpMult) + monsterHpFlat(level), /* v2.3.1364: Lv1-2 -> flatLow */
    maxHp: Math.ceil(baseHp * a.hpMult) + monsterHpFlat(level),
    /* v2.3.3260: ONE FORMULA -- its hit scaled with the players' bigger bars,
       as the worker builds it (oneformula.js _monsterHitStamp) */
    dmg: Math.max(1, Math.ceil(Math.ceil(baseDmg * a.dmgMult) * monsterHitK(level))),
    xp: Math.ceil(baseXp),
    gold: Math.ceil(baseGold),
    spd: 0.5 * a.spdMult,
    emoji: a.emoji,
    color: a.color,
    x: x,
    y: y,
    spawnX: x,
    spawnY: y,
    alive: true,
    moveTimer: Math.random() * 3000,
    targetX: x,
    targetY: y,
    statuses: {},
    /* {statusId: {remaining, stacks, source}} */
    _hitThisSwing: false,
    _atkCd: 0,
    _stunUntil: 0,
    respawnAt: 0
  };
}

/* §3 Resource Formulas */
/* v2.3.910: combat level now climbs ~5x faster (it's the sum of the build-skill
   levels), so the flat per-combat-level HP drops 12 -> 2.5 to keep total HP in
   today's ballpark (12 ÷ 5 = 2.4).  Vitality (the "HP" build skill) still adds
   10/pt, and since each Vitality point also adds +1 combat level the per-HP-skill
   total stays ~+12.5, matching the old +10 direct + ⅕-of-a-level. */
export const HP_PER_COMBAT_LEVEL = 2.5;
export function calcMaxHp(level, vitality) {
  return Math.floor(100 + (level - 1) * HP_PER_COMBAT_LEVEL + vitality * 10);
}
export function calcMaxStam(endurance) {
  return 100 + endurance * 3.0;
}
export function calcMaxMana(mind) {
  return 100 + mind * 3.5;
}

/* v2.3.227 (Phase 1 stat redesign): armor contributed flat HP.
   Damage-reduction `def` retired.  Each tier's tierMult scaled the
   20 HP base, and Vitality acted as a 1%/point multiplier on top.

   RETIRED v2.3.1697 — no longer folded into maxHp anywhere (recalcDerived
   below dropped the term, as did the server's _recomputeMaxes and
   _prog3Recompute).  Owner: "It shouldn't add max hp contribution anymore,
   just surface real damage mitigation — that was an earlier build where
   armor increased hp, it doesn't anymore."  Kept exported because the
   conformance suite (server/test/display-dps.test.mjs) still pins the old
   formula's shape and an old rpg blob's maxHp can be reproduced from it.
   Do NOT re-wire it into a pool: armor pays out ONCE now, as mitigation. */
export const ARMOR_HP_BASE = 20;
export function getArmorHp(armor, vitality) {
  if (!armor) return 0;
  var tm = (typeof armor.tierMult === 'number') ? armor.tierMult : 1.0;
  return Math.floor(ARMOR_HP_BASE * tm * (1 + (vitality || 0) * 0.01));
}

/* ═══ v2.3.1697: THE ARMOR NUMBER THE PLAYER ACTUALLY FEELS ═══

   EXACT display mirror of server/src/combat.js `_armorDrMult` — the
   function _applyDamage runs on every incoming hit, and therefore the only
   armor number that means anything since v2.3.1679.

   Torso 30% / legs 20% at base tier, scaling +5% / +3.5% per tier STEP.
   Tier scaling is ADDITIVE on the base rather than multiplying it, because
   30% × an 8x tierMult lands at 240% and every value after that is a clamp
   doing the real work.  The two layers stack MULTIPLICATIVELY —
   1 − 0.7×0.8 = 44%, not the 50% additive would give — which is the only
   stacking that cannot reach 100% however many layers get added, and a hard
   75% cap sits on top as belt and braces.  tierMult is clamped to 8, the
   same ceiling the server's armor sanitizer (grids.js) enforces.

   Why it lives here and not in the Hero pane: heroModel's old note said
   "armor mitigation was never wired... placeholders must not masquerade as
   real values".  That was true when written and is now false — but the way
   it becomes false safely is ONE formula, next to the pools it replaced,
   that the server conformance suite can import and pin.  A second copy
   inside a component is how a readout and the server drift apart.
   Display-only: the server settles every hit. */
export const ARMOR_DR = {
  MAX: 0.75,
  /* v2.3.2664: a five-tier ladder on armour's own whole-step scale (copper
     1.0, iron 2.0, ...): +7.5 % chest / +5 % legs per tier — set 44 / 53.1 /
     61.5 / 69.1 / 75 %.  Each piece's grade RAISES the ceiling by LIFT (a
     full set: 75 % normal, 80 % rare, 85 % elite, 95 % godly) and a piece
     alone stops at MAX + its own lift.  Server: combat.js _armorDrMult;
     LIFT <-> data.js QUALITY_GRADES[*].armorLift (mirror-audit). */
  chest: { base: 0.30, perTier: 0.075 },
  legs: { base: 0.20, perTier: 0.05 },
  LIFT: { normal: 0, rare: 0.025, elite: 0.05, godly: 0.10 },
};
/* The retired steps, for a worker without caps.gearq (rule 19). */
export const ARMOR_DR_LEGACY = {
  MAX: 0.75,
  chest: { base: 0.30, perTier: 0.05 },
  legs: { base: 0.20, perTier: 0.035 },
};

/* One worn piece's own reduction, before stacking (for per-item cards). */
export function getArmorPieceDr(item, slot) {
  var cfg = (_gearQ ? ARMOR_DR : ARMOR_DR_LEGACY)[slot];
  if (!item || !cfg) return 0;
  /* v2.3.1925: quality multiplies the TIER, mirroring the server's
     _armorDrMult exactly — see the long note there for why it cannot
     multiply the reduction instead.  This pair has to agree to the digit:
     the server's number is what damage is actually computed with, and this
     one is what the item card promises. */
  var qm = _gearQ ? QUALITY_MULTS : QUALITY_MULTS_LEGACY;
  var q = Object.prototype.hasOwnProperty.call(qm, _armorGrade(item)) ? qm[_armorGrade(item)] : 1;
  var tm = Math.max(0, Math.min(8, bodyForge.rating(item, q)));
  var v = cfg.base + cfg.perTier * (tm - 1);
  return _gearQ ? Math.min(ARMOR_DR.MAX + _armorLift(item), v) : v;
}
/* v2.3.2664: how far one piece's grade raises the ceiling (server mirror:
   QUALITY_GRADES[*].armorLift).  hasOwnProperty so '__proto__' reads 0. */
function _armorLift(item) {
  var q = _armorGrade(item);
  return Object.prototype.hasOwnProperty.call(ARMOR_DR.LIFT, q) ? ARMOR_DR.LIFT[q] : 0;
}
/* v2.3.2664: the grade an armour piece is COUNTED at.  Godly needs proof on a
   caps.gearq worker: a piece the server did not mint (`prov` !== 'minted',
   the legacy lane — gear-provenance.md) counts as elite, exactly as
   combat.js _armorDrMult counts it.  Against an older worker the grade is
   read as-is, because that worker does too. */
function _armorGrade(item) {
  var q = item && item.quality;
  if (_gearQ && q === 'godly' && item.prov !== 'minted') return 'elite';
  return q;
}

/* Total incoming-damage reduction from worn armor, 0..0.75 (v2.3.2664: the
   grade of each worn piece raises that ceiling, up to 0.95 for a godly set,
   on a caps.gearq worker). */
export function getArmorDrPct(rpg) {
  if (!rpg) return 0;
  var chest = getArmorPieceDr(rpg.armor, 'chest');
  var legs = getArmorPieceDr(rpg.legsArmor, 'legs');
  if (chest <= 0 && legs <= 0) return 0;
  var max = _gearQ
    ? ARMOR_DR.MAX + (rpg.armor ? _armorLift(rpg.armor) : 0) + (rpg.legsArmor ? _armorLift(rpg.legsArmor) : 0)
    : ARMOR_DR_LEGACY.MAX;
  return Math.min(max, 1 - (1 - chest) * (1 - legs));
}

/* §4.4 Weapon Damage.  Second arg accepts either:
   - a number (the legacy stat value -- treated as raw input), OR
   - an rpg object (preferred) -- function picks the correct stat
     for weaponType via EQUIP_STAT_MAP (POW melee, AGI bow, MIND staff).
   v2.3.110: object form added because every legacy caller was passing
   rpg.power regardless of weapon type, which left bow + staff scaling
   off POW even after v2.3.109 mapped them to AGI/MIND in
   EQUIP_STAT_MAP.  Special attacks reading the wrong stat is what
   caused staff specials to land below the WeaponSwapBar's displayed
   range. */
export function calcWeaponDmg(weaponType, statValOrRpg, tierMult, wpn) {
  var w = WEAPON_TYPES[weaponType];
  var statVal;
  var dmgChannel = 0;
  if (statValOrRpg && typeof statValOrRpg === 'object') {
    var statKey = EQUIP_STAT_MAP[weaponType] || 'power';
    statVal = statValOrRpg[statKey] || 0;
    /* T2: the matching CATEGORY's damage-channel points (resolved by
       the passed weaponType so per-weapon readouts stay accurate). */
    dmgChannel = weaponDamageBonusFor(statValOrRpg, weaponType);
  } else {
    statVal = statValOrRpg || 0;
  }
  /* v2.3.1153: damage channel repriced flat-in-tierMult -> multiplier.
     v2.3.1343 (kid-simple reprice): FLAT +1/pt again, but added AFTER
     tier AND variance, before crit — "+N damage on every swing", the
     same number the panel promises, on every roll.  Mirrors server
     _computeAttackDamage / DAMAGE_CHANNEL_FLAT. */
  /* v2.3.1660 (prog3): trained level × K replaces stat × 0.1667, and
     the channel flat dies — mirrors server _computeAttackDamage's
     branch.  Only the rpg-object call shape can carry prog3; primitive
     callers keep legacy math (they are legacy-path readouts). */
  var _p3 = (statValOrRpg && typeof statValOrRpg === 'object' && prog3Live(statValOrRpg)) ? statValOrRpg : null;
  var statTerm = _p3 ? prog3DmgTerm(_p3, weaponType) : statVal * 0.1667;
  /* v2.3.2680: × the Power multiplier, pre-tier — the server roll's order
     (prog3PowerMult is 1 against a linear worker, which adds flat Power in
     prog3DmgTerm instead). */
  var base = (weaponEffBase(w.base, wpn) + statTerm) * (_p3 ? prog3PowerMult(_p3, prog3CatFor(weaponType)) : 1) * weaponTierFactor(tierMult) * weaponQualityMult(wpn); // baseline-10: 0.8 ÷ 4.8; v2.3.2664: tier factor + grade
  /* v2.3.1451: bench-locked banked flat when live (rpg object passed
     + worker capability); legacy accelerating flat otherwise. */
  var flat = _p3 ? 0
    : (statValOrRpg && typeof statValOrRpg === 'object' && t2BenchLive(statValOrRpg))
    ? t2WpnBankedFlat(statValOrRpg, weaponType, 'damage')
    : t2Accel(dmgChannel, T2_UNITS.damage);
  /* Per-type variance: staff widest, melee mid, bow tightest. */
  if (weaponType === 'staff')  return base * (0.5  + Math.random() * 1.15) + flat;
  if (weaponType === 'bow')    return base * (0.6  + Math.random() * 0.2) + flat;
  return base * (0.75 + Math.random() * 0.5) + flat;
}

/* v2.3.1131: §4.6b quality grades + §4.6c hardness — the two loot
   layers on EFFECTIVE WEAPON BASE (BALANCE-PLAN §4.4 order: pre-stat,
   pre-tierMult).  Mirrors server QUALITY_GRADES (data.js) and
   HARDEN.BASE_BONUS (hardening.js).  Both fields are SERVER-rolled
   (forge quality, harden_weapon ladder) and ride the weapon blob;
   absent fields = legacy weapon = identity, so every call site that
   doesn't pass the weapon computes exactly what it did before.
   NOTE: `hardness` (numeric 0-5) is NOT the legacy `hardenBonus`
   reforge affix — distinct systems, distinct fields. */
/* ═══ v2.3.2664: GEAR THAT MATTERS — caps.gearq ═══
   The server (data.js QUALITY_GRADES / weaponTierFactor, combat.js) now
   multiplies a weapon's WHOLE hit by its grade (normal 1 / rare 1.3 / elite
   1.75 / godly 5) and its tier factor (tierMult^1.5), and makes armour a
   five-tier ladder (+7.5 % / +5 % per whole tier) whose ceiling each piece's
   grade raises (ARMOR_DR.LIFT).  These are the mirrors.  Against a worker without caps.gearq every reader below predicts
   that worker's math instead — quality on the base at the old ×1.2/1.5/3,
   tierMult straight, the old armour steps — so a readout never promises a hit
   the connected worker will not roll (rule 19). */
var _gearQ = false;
export function setGearQEnabled(on) { _gearQ = !!on; }
export function isGearQEnabled() { return _gearQ; }
export var QUALITY_MULTS = { normal: 1.00, rare: 1.30, elite: 1.75, godly: 5.00 };
export var QUALITY_MULTS_LEGACY = { normal: 1.00, rare: 1.20, elite: 1.50, godly: 3.00 };
export var WEAPON_TIER_EXP = 1.5;
/* The damage factor a weapon's tier contributes (the server's weaponTierFactor). */
export function weaponTierFactor(tierMult) {
  var tm = Number(tierMult) || 1;
  if (!_gearQ) return tm;
  return tm > 0 ? Math.pow(tm, WEAPON_TIER_EXP) : 1;
}
/* The grade multiplier on a weapon's whole hit (the server's weaponQualityMult). */
export function weaponQualityMult(wpn) {
  if (!_gearQ || !wpn) return 1;
  return QUALITY_MULTS[wpn.quality] || 1;
}
export function weaponEffBase(rawBase, wpn) {
  if (!wpn) return rawBase;
  var h = typeof wpn.hardness === 'number' ? Math.max(0, Math.min(5, wpn.hardness)) : 0;
  /* v2.3.2664: on a gear-quality worker the grade rides the whole hit
     (weaponQualityMult), not the base; an old worker still puts it here. */
  var q = _gearQ ? 1 : (QUALITY_MULTS_LEGACY[wpn.quality] || 1);
  return (rawBase + h * 1.0417) * q;
}

/* §2.1 Crit
   v2.3.233 (Phase 3): Power owns the baseline crit identity; Ferocity
   stacks additively on top as a T2 amplifier.  Old signatures took
   (ferocity) only -- new signatures accept (power, ferocity) but tolerate
   a single-arg legacy call by treating it as Ferocity alone, which is the
   safer fallback (slightly lower crit than before, never higher). */
export function calcCritChance(power, ferocity) {
  /* Single-arg legacy support: caller passed Ferocity only. */
  if (arguments.length < 2) { ferocity = power || 0; power = 0; }
  var pow = power || 0;
  var fer = ferocity || 0;
  /* Power baseline: 40 * P / (P + 200).  0->0%, P100->13.3%, P500->28.6%. */
  var pCrit = 40 * pow / (pow + 200) / 100;
  /* v2.3.1345 (counter skills): the channel is a deterministic
     counter server-side ("LUCKY hit every N hits", accumulator in
     _computeAttackDamage); this expected-rate term keeps every
     client display/prediction at the same average.  t2CounterRate =
     0.005/pt (every 2nd hit at the 100-pt cap). */
  var fCrit = t2CounterRate(fer);
  /* v2.3.2210: the same flat 1% base the server's legacy branch now adds
     (combat.js), so a display fed by this path does not read 0% against a
     worker that will roll 1%. */
  return Math.max(0, Math.min(1, PROG3.ATK.luck.base + pCrit + fCrit)); /* v2.3.2592: the base lives on luck now */
}
export function calcCritMult(power, critDmgPts) {
  if (arguments.length < 2) { critDmgPts = 0; }
  void critDmgPts;
  /* Power: 1.5x at 0, +0.001 per pt (2.0x at 500).
     v2.3.1345 (accelerating flat): the crit-DMG channel is a FLAT
     accelerating bonus now (weaponCritFlatFor below, added ON TOP of
     this multiplier at the damage sites) — the 2nd arg is accepted
     for old call sites but ignored.  Mirrors the server. */
  return 1.5 + (power || 0) * 0.001;
}

/* v2.3.1345: the crit-DMG channel's FLAT accelerating bonus — added
   to a lucky hit AFTER the power multiplier.  +40,400 at the cap
   (v2.3.1415 critDmg unit buff). */
export function weaponCritFlatFor(rpg, weaponType) {
  /* v2.3.1451: banked bench-locked flat when live; legacy otherwise. */
  if (t2BenchLive(rpg)) return t2WpnBankedFlat(rpg, weaponType, 'critDmg');
  return t2Accel(weaponCritDmgStatFor(rpg, weaponType), T2_UNITS.critDmg);
}
export function getWeaponCritFlat(rpg) {
  return weaponCritFlatFor(rpg, (getActiveWeapon(rpg) || {}).type);
}

/* ═══ v2.3.2520: THE DISPLAY DAMAGE SCALE (§5.8 D1) ═══
 *
 * Owner ask, in their words: the combat numbers are too big to read at a
 * glance on a phone.  A level-1 monster has 58 HP and a level-1 sword hits
 * it for 5-8, so the first fight in the game is a wall of two-digit numbers
 * that mean nothing to a new player.
 *
 * The owner chose the DISPLAY-ONLY option over re-basing the game's actual
 * combat math (docs/specs/damage-scale-design.md argues the other side and
 * is deliberately left open for them to read).  So: nothing below this line
 * touches a single point of real damage.  The server, the wire protocol,
 * every roll, every cap, every HP pool and every stored character are
 * EXACTLY as they were.  This is a lens over the numbers on their way to
 * the screen, and nothing else.
 *
 * k IS THE WHOLE KNOB.  Set DISPLAY_SCALE_K = 1 and every number in the
 * game reads exactly as it did before this change — that is the property
 * that makes this safe, and it is pinned by server/test/display-dps.test.mjs
 * so it cannot rot.
 *
 * WHY 5.  k is the lowest damage roll a level-1 character can land, so that
 * the weakest hit in the game reads as "1" and nothing has to read as zero.
 * That roll is the SWORD's: base 6.67 × the melee variance band's 0.75 floor
 * = 5.0.  Not the bow's — the bow was re-based upward in v2.3.2259 and its
 * floor is now higher.  (docs/BALANCE-PLAN.md still carries the pre-2259
 * figures and is stale on this point; the WEAPON_TYPES table above is the
 * truth.)
 *
 * THE THREE HELPERS ARE ONE SYSTEM, and which one a call site wants is
 * decided by what the player is looking at:
 *
 *   toDisplayDamage(n)   round(n/k), floored at 1 for any real damage.  The
 *                        general one: a number standing on its own with no
 *                        HP bar behind it — damage taken, a peer's hit, a
 *                        heal, a damage range, a DPS readout.
 *
 *   toDisplayHp(n)       ceil(n/k).  Pools and bar labels.  CEIL, not round,
 *                        because a monster with 1 HP left is alive and must
 *                        not display 0 — the same reason the raw HP text has
 *                        always been Math.ceil.
 *
 *   toDisplayHitDamage() the consistency rule (below).
 *
 * ── THE CONSISTENCY RULE ──
 * Scaling a hit and the HP bar independently makes them disagree: three hits
 * of "1" against a bar that only drops by 2 looks broken, and it is the one
 * thing display-only rescaling can get visibly wrong.  So a NON-KILL popup
 * does not report the hit at all — it reports THE CHANGE IN DISPLAYED HP,
 * ceil(before/k) − ceil(after/k), which adds up to the bar the player is
 * watching by construction.
 *
 * A KILL is the exception, and has to be: the bar goes to 0 no matter how
 * hard the blow landed, so the displayed-HP delta would print the monster's
 * remaining sliver instead of the hit.  The killing blow therefore reports
 * round(rawDmg/k) — the roll BEFORE the server's overkill clamp, which rides
 * monster_hit as `rawDmg` (added by the kill-blow PR).  Against a worker that
 * does not send it we fall back to the credited damage, which is what the
 * player saw before this change.
 *
 * KNOWN AND ACCEPTED: the rule can produce a 0 when a hit is smaller than k
 * and does not cross a ceil boundary (before 12, after 11, k 5 → 3 − 3 = 0).
 * That is the rule being honest — the bar genuinely did not move a whole
 * point — and the alternative is a number that does not add up, which is the
 * failure this rule exists to prevent.  If the owner would rather see a 1
 * there, the fix is a Math.max(1, ...) on the return below and nothing else.
 *
 * NOT SCALED (§5.8's stated default): mana and stamina.  They are not combat
 * damage, they have their own bars and their own costs, and the owner's ask
 * was about damage.  Gold, XP and item prices are likewise untouched. */
export const DISPLAY_SCALE_K = 5;

export function toDisplayDamage(n) {
  var v = Number(n) || 0;
  if (v <= 0) return 0;
  /* Floor of 1: any real damage must read as at least one point, or a weak
     hit against a big target prints "-0" and looks like a miss. */
  return Math.max(1, Math.round(v / DISPLAY_SCALE_K));
}

export function toDisplayHp(n) {
  var v = Number(n) || 0;
  if (v <= 0) return 0;
  return Math.ceil(v / DISPLAY_SCALE_K);
}

/* The popup number for one landed hit — see THE CONSISTENCY RULE above.
   `rawDmg` is optional and only consulted on a kill (hpAfter <= 0); pass the
   monster_hit payload's rawDmg when it has one, and the credited damage or
   nothing when it does not. */
export function toDisplayHitDamage(hpBefore, hpAfter, rawDmg) {
  var after = Number(hpAfter) || 0;
  var before = Number(hpBefore) || 0;
  if (after <= 0) {
    var raw = Number(rawDmg);
    return toDisplayDamage(isFinite(raw) && raw > 0 ? raw : Math.max(0, before - after));
  }
  /* ═══ v2.3.2525: A LANDED HIT NEVER READS "0" (owner directive) ═══
     Owner: "I just want damage rendered during combat to be at least 1
     damage (no decimals)."  This is the owner exercising the choice the
     KNOWN AND ACCEPTED note above left them, so that note is now settled
     rather than open, and the trade it describes is the one they took.

     What it costs, stated plainly because it is a real cost: the displayed
     hits no longer always sum to the displayed bar.  A venom tick of 3 at
     k = 5 moved the bar by 0 whole points but now prints "1", so five such
     ticks can read 1+1+1+1+1 against a bar that fell by 3.  The owner's
     call is that a real hit reading "0" looks broken to a player, and a
     small rounding disagreement does not.

     ONLY when the hit actually took HP.  before === after is a hit that
     did nothing (fully absorbed), and that still reads 0 rather than being
     promoted to a phantom 1. */
  if (before > after) return Math.max(1, toDisplayHp(before) - toDisplayHp(after));
  return 0;
}

/* v2.3.1206: ONE display DMG/DPS formula for every readout.
   Three hand-rolled copies of this math existed (BottomDashboard
   loadout, ItemDetailPopup weaponDmgRange, InventoryPanel stash
   compare) and only the dashboard's folded in the stat driver, the
   damage channel AND the crit channels — so spending crit-channel
   points visibly moved one readout and not the others (the reported
   bug).  These two helpers are that dashboard math, extracted verbatim:

     base   = (weaponEffBase + stat×0.1667) × (1 + dmgPts×0.005) × tierMult
     range  = per-type variance band (bow 0.6-0.8, staff 0.5-1.65,
              melee 0.75-1.25 — mirrors calcWeaponDmg)
     period = SWING_COOLDOWN × Tempo mult (+300ms staff cast penalty,
              added AFTER the mult — matches monsterCombat's
              `effectiveSwingCd + _staffCdExtra`)
     DPS    = avg(range)/period × (1 + critChance×(critMult−1))

   Everything keys off wpn.type (stat via EQUIP_STAT_MAP, channels via
   the type's WEAPON_CATEGORY), so a stash bow previews with AGI + bow
   channels even while a sword is equipped.

   v2.3.1207: Tempo (atkspd channel) IS folded into the period now —
   swingCooldownMultFor, the exact mult (incl. the -20% cap) that both
   client swing gates apply (playerActions.js:18 tap, monsterCombat.js
   auto-attack).  It genuinely scales sustained cadence, so leaving it
   out made Tempo points invisible in every DPS readout.

   DELIBERATE exclusions — this is the SUSTAINED BASELINE, matching the
   loadout readout's long-standing semantics; transient/contextual
   layers are left out on purpose:
     - timed buffs (cooked-food/potion style) — too volatile to be a
       loadout number;
     - amulet elemDmg (FLAME-gem % on elemental weapons) and the hexer
       curse (-30% for 4s) — situational combat modifiers;
     - the amulet atkSpd mult (rpg._amuletBonus) — it only rides the
       auto-attack loop (monsterCombat.js:1159); the manual tap gate
       never applied it (playerActions.js v2.3.1134 note), so it is
       not a uniform cadence layer.  Fold it here only if/when both
       swing gates apply it.
   The authoritative per-hit roll is server/src/combat.js
   _computeAttackDamage; this is only its expected-value mirror for UI.

   Returns null / 0 for a missing or unknown weapon.

   ═══ v2.3.2520: RAW vs DISPLAYED ═══
   This function now comes in two halves, and the split is load-bearing.

   calcCombatDmgRange is the INTERNAL-UNIT range — the server-mirroring math
   that has always lived here, unchanged to the last decimal.  It has one
   consumer that is NOT a readout: monsterCombat.js reads its `max` as the
   crit ANCHOR for the local damage prediction (v2.3.2213), mirroring
   combat.js _critAnchor.  That number has to stay in the server's units or
   the client predicts a crit five times smaller than the one the worker
   pays, which is the lockstep class of bug v2.3.1144 cost us a week over.

   calcDisplayDmgRange is that range with the display scale applied, and is
   what every card, tooltip and dashboard already calls — so all of them
   convert without being touched (including BottomDashboard.jsx, which
   another lane is editing concurrently).  rawMin/rawMax ride along for any
   caller that needs the real figure. */
/* ═══ v2.3.2979: THE ROLL'S TWO INPUTS, AS FUNCTIONS ═══
   Owner, on the Points window's scene: "shows real simulation of the hits
   against a slime monster."  A simulated hit is the server's roll
   (combat.js _computeAttackDamage) done on the client: the PRE-VARIANCE base
   times one draw from the weapon's band.  Both halves already lived in
   calcCombatDmgRange below, written inline -- so the simulation either read
   them from here or became a second copy of the damage formula, which is the
   copy that drifts (the v2.3.1206 note above is that story).
   Extracted VERBATIM: calcCombatDmgRange now calls these two, its numbers are
   byte-identical (display-dps.test pins them), and the band table holds the
   same [floor, ceiling] pairs it always multiplied by.  The roll functions
   (calcWeaponDmg / calcSpecialDmg) keep their own literals, untouched. */
export function weaponVarBand(weaponType) {
  if (weaponType === 'bow') return [0.6, 0.8];
  if (weaponType === 'staff') return [0.5, 1.65];
  return [0.75, 1.25];
}
/* `mlvl` is the target's level, for the EDGE on Power (prog3PowerMult);
   omitted, the edge is 1, which is what every readout has always used.
   Returns { base, flat }: a hit is base x (one draw from the band) + flat. */
export function combatHitBase(rpg, wpn, mlvl) {
  var w = wpn && WEAPON_TYPES[wpn.type];
  if (!w) return null;
  var statVal = (rpg && rpg[EQUIP_STAT_MAP[wpn.type] || 'power']) || 0;   /* v2.3.6686: the stat's key read in place (four-lines) */
  /* Raw damage-channel POINTS for the weapon's category (edge /
     drawPower / spellPower) — v2.3.1343: flat +DAMAGE_CHANNEL_FLAT/pt
     added after tier and variance (mirrors calcWeaponDmg). */
  var dmgPts = weaponDamageBonusFor(rpg, wpn.type);
  /* v2.3.1451: banked bench-locked flat when live; legacy otherwise. */
  var flat = prog3Live(rpg) ? 0
    : t2BenchLive(rpg)
    ? t2WpnBankedFlat(rpg, wpn.type, 'damage')
    : t2Accel(dmgPts, T2_UNITS.damage);
  /* v2.3.1660 (prog3): trained level × K replaces the stat term —
     the readout mirrors the server roll it predicts. */
  /* v2.3.6686 (card UI2-combat, the stat tree): the five factors named in
     `parts`, each the same call as before, joined in the same order, so
     `base` is the same number to the last bit; `parts` rides along for the
     tree (src/game/metricTree.js) and no caller's arithmetic meets it. */
  var parts = { effBase: weaponEffBase(w.base, wpn), term: prog3Live(rpg) ? prog3DmgTerm(rpg, wpn.type) : statVal * 0.1667,
    powerMult: prog3Live(rpg) ? prog3PowerMult(rpg, prog3CatFor(wpn.type), mlvl) : 1, /* v2.3.2680: Power multiplies, pre-tier */
    tierFactor: weaponTierFactor(wpn.tierMult || 1), qualityMult: weaponQualityMult(wpn) }; /* v2.3.2664: tier factor + grade, the roll's order */
  var base = (parts.effBase + parts.term) * parts.powerMult * parts.tierFactor * parts.qualityMult;
  return { base: base, flat: flat, parts: parts };
}
export function calcCombatDmgRange(rpg, wpn) {
  var hb = combatHitBase(rpg, wpn);
  if (!hb) return null;
  var base = hb.base, flat = hb.flat;
  var band = weaponVarBand(wpn.type);   /* v2.3.2979: the table above, same pairs */
  /* v2.3.1207: Tempo folds into the period (see header); the staff's
     +300ms cast penalty is added AFTER the mult, unscaled, matching
     the auto-attack gate. */
  /* v2.3.6686: the swing's factors named in `sw` (the same calls, the same order) for the stat
     tree, and each end of the range rounded where it is worked out (the same numbers) */
  var sw = { swingMs: SWING_COOLDOWN, swingMult: swingCooldownMultFor(rpg, wpn.type), paceMult: weaponSwingMult(wpn.type), castMs: wpn.type === 'staff' ? 300 : 0 },   /* v2.3.2265: the bow's 25% */
    cdMs = SWING_COOLDOWN * sw.swingMult * sw.paceMult, dmgMin = Math.round(base * band[0] + flat), dmgMax = Math.round(base * band[1] + flat);
  if (wpn.type === 'staff') cdMs += 300;
  return {
    min: dmgMin,
    max: dmgMax,
    text: (dmgMin === dmgMax) ? String(dmgMin) : (dmgMin + '-' + dmgMax),
    cdMs: cdMs,
    /* v2.3.6686: the range's own inputs, for the stat tree (calcDisplayDps' `out`); no caller's sum reads them */
    parts: { hit: hb.parts, base: base, flat: flat, band: band, swingMs: sw.swingMs, swingMult: sw.swingMult, paceMult: sw.paceMult, castMs: sw.castMs },
  };
}
/* v2.3.2520: the player-facing half — see the RAW vs DISPLAYED note above. */
export function calcDisplayDmgRange(rpg, wpn) {
  var r = calcCombatDmgRange(rpg, wpn);
  if (!r) return null;
  var dMin = toDisplayDamage(r.min);
  var dMax = toDisplayDamage(r.max);
  return {
    min: dMin,
    max: dMax,
    text: (dMin === dMax) ? String(dMin) : (dMin + '-' + dMax),
    cdMs: r.cdMs,
    rawMin: r.min,
    rawMax: r.max,
  };
}
/* ═══ v2.3.6686: DPS AND ITS PARTS (card UI2-combat, the stat tree) ═══
   The owner's master specification, 4.2: "Tap a headline metric to see its
   breakdown ... Use authoritative existing combat calculations".  So the
   breakdown is THIS function's own lines, not a second sum beside them: an
   optional third argument `out` (no caller before 6686 passes one) is filled
   with each part, the total returned as it always was; the tree
   (src/game/metricTree.js dpsTree) reads `out`, and tools/guards/
   metric-tree.test.mjs joins it again and holds it to the total to the bit. */
export function calcDisplayDps(rpg, wpn, out) {
  /* v2.3.2520: folded from the RAW range on purpose.  Every term below --
     the crit anchor's `r.max * CRIT_ANCHOR_MULT` floor and the banked
     critFlat added on top of it -- is in server units, so mixing a scaled
     range with an unscaled flat would not be "DPS / k", it would be a
     different formula.  Scale once, at the end: DPS is linear in damage, so
     dividing the finished number by k is exact. */
  var r = calcCombatDmgRange(rpg, wpn);
  if (!r) return 0;
  /* Crit fold: chance × extra multiplier, both resolved for THIS
     weapon's category channels (Precision/Executioner etc.) on top of
     the Power baseline — same call pair as the loadout readout. */
  /* v2.3.1660 (prog3): crit is the allocated pair — chance crit×0.4%
     plus critDmg.  v2.3.2199: critDmg is a PERCENT on the multiplier
     against a prog3x worker; prog3CritMult/prog3CritFlat resolve the
     connected worker's semantics between them (exactly one is live),
     so this fold predicts whichever roll the wire will confirm. */
  /* v2.3.1668: this computes DPS for the weapon PASSED IN, which may be
     a stash item being previewed — so the crit pair must read that
     weapon's category, not whatever is currently in hand. */
  var critChance = prog3Live(rpg) ? prog3CritPct(rpg, prog3CatFor(wpn.type))
    : calcCritChance((rpg && rpg.power) || 0, weaponCritStatFor(rpg, wpn.type));
  var critMult = prog3Live(rpg) ? prog3CritMult(rpg, prog3CatFor(wpn.type)) : calcCritMult((rpg && rpg.power) || 0);
  /* v2.3.1345: crit-dmg channel is a FLAT bonus on lucky hits — fold
     its expected value on top of the power multiplier. */
  var critFlat = prog3Live(rpg) ? prog3CritFlat(rpg, prog3CatFor(wpn.type)) : weaponCritFlatFor(rpg, wpn.type);
  /* ═══ v2.3.2212: THE CRIT ANCHOR IS IN THE PREDICTION TOO ═══
     The server floors a crit at CRIT_ANCHOR_MULT x the top of the range
     (combat.js _critAnchor), so folding crits as `avg x critMult` would
     under-report DPS for exactly the builds the anchor exists to help --
     the ones whose critMult alone does not reach the floor.  Mirrored
     here so the readout predicts the roll the wire will confirm, which is
     the v2.3.1451 rule this whole function lives by.
     The average hit is avg on a normal swing and the anchored value on a
     crit, so the fold is avg + chance x (critHit - avg) rather than a
     multiplier on avg. */
  var avg = (r.min + r.max) / 2;
  /* Flat ON TOP of the floor, matching the server exactly (_critAnchor is
     applied to the multiplied part and the banked flat added after).  The
     first cut folded critFlat inside the max and would have under-reported
     every legacy crit-flat build by the part the floor swallowed. */
  var critHit = Math.max(avg * critMult, r.max * CRIT_ANCHOR_MULT) + critFlat;
  var critAdd = critChance * (critHit - avg);   /* v2.3.6686: what crits add, named; `out` the parts, each the very sum below (the file's line: four-lines) */
  if (out) Object.assign(out, { range: r, avg: avg, critChance: critChance, critMult: critMult, critFlat: critFlat, anchorMult: CRIT_ANCHOR_MULT, critHit: critHit, critAdd: critAdd, perSwing: avg + critAdd, secs: r.cdMs / 1000, scaleK: DISPLAY_SCALE_K });
  return ((avg + critAdd) / (r.cdMs / 1000)) / DISPLAY_SCALE_K;   /* v2.3.2520 */
}

/* v2.3.1207: ONE display heal formula for every fish readout — the
   expected-value mirror of server/src/cooking.js _handleEatRequest:
     heal = ceil(fishHealAmount × HP-grid Recovery mult)
   Raw getFishHealAmount displays under-promised by up to 50% for
   Recovery builds (the server folds _recoveryMult, v2.3.1154; no
   display did).  Works for raw fish_* keys too (pre-cook preview —
   both key shapes resolve the same tier).  The player_state echo
   after eat_request is the truth; this is prediction/labeling only. */
export function calcDisplayHeal(rpg, invKey) {
  /* v2.3.3263: a FIXED heal -- the owner, "A fish heals the same fixed amount
     always": against a worker that heals by the new ladder (caps.fishheal) a
     fish or the stew heals its own number and nothing on top (cooking.js);
     an older worker still adds the old HP grid's Recovery. */
  /* v2.3.3537: a crop, eaten raw, heals its own fixed number (the worker's
     farm.js CROP_HEAL: half a fish of its level), nothing on top */
  var _crop = _farmCropHeal(invKey);
  if (_crop > 0) return _crop;
  var _rec = _fishHealLadder ? 0 : getRecoveryFlat(rpg);
  /* v2.3.3131: a dish eaten at once (the Garden Stew) heals its own amount,
     the worker's cooking.js _applyDish -- plus the same Recovery. */
  var _dish = _dishFor(invKey);
  if (_dish && _dish.buff === 'heal') return Math.ceil(_dish.power) + _rec;
  /* v2.3.1345: Recovery is a flat bonus on every heal. */
  return Math.ceil(getFishHealAmount(invKey)) + _rec;
}

/* v2.3.1207: display twin of the server maxHp pool line
   (grids.js _recalcMaxes): Vigor multiplies the WHOLE pool INCLUDING
   armor HP, so an armor card's "+X Max HP" must carry the vigor mult
   or it under-reports for Vigor builds by up to 25%.  (A ±1 drift vs
   the exact pool delta is possible from the server's single outer
   floor; this is a preview — the recalc/echo product is the truth.)

   RETIRED v2.3.1697 alongside getArmorHp: armor contributes no maxHp on
   either side now, so this returns a pool delta that does not exist.  Every
   armor readout moved to getArmorDrPct / getArmorPieceDr above.  Kept
   exported only for the conformance suite that pins the old formula. */
export function calcDisplayArmorHp(rpg, armor) {
  /* v2.3.1343: Vigor is flat now, so armor HP no longer scales with
     it — the raw armor contribution IS the pool delta. */
  return Math.floor(getArmorHp(armor, (rpg && rpg.vitality) || 0));
}

/* §2.3 Block.  v2.3.1153: the Bulwark term is gone — Bulwark now buys
   block STAMINA efficiency (getBlockStaminaMult), not block %, because
   blocks have been full negation since v2.3.232 and a block-% channel
   had nothing to modify.  base 25% + the shield's own block bonus, cap
   75%.  First arg retained (ignored) so legacy call sites don't break;
   getDefenseBlockBonus now returns 0 for the same reason. */
export function calcBlockReduction(_legacyBulwark, shield) {
  var base = 0.25;
  /* Shield gear bonus */
  if (shield) {
    var ss = getShieldStats(shield);
    base += ss.blockBonus / 100;
  }
  return Math.min(0.75, base);
}

/* §2.5 Movement.
   v2.3.1154: optional swiftnessPts arg (Endurance grid, +0.2%/pt cap
   +10%) — a separate multiplicative layer, NOT inside agility's 60%
   cap, because move speed is client-owned and the combined ceiling
   still clears the worker's 500 px/s anti-teleport bound (~304 px/s
   max legit).  Legacy single-arg calls are unchanged. */
export function calcMoveSpeed(agility, swiftnessPts) {
  /* v2.3.1345: swiftness is FLAT +0.02/pt speed units (cap +2.0) —
     see getSwiftnessFlat's anti-teleport note. */
  return 5.0 * (1 + Math.min(agility * 0.0012, 0.60)) + Math.min(2.0, (swiftnessPts || 0) * 0.02);
}

/* v2.3.234 (Phase 4): all special attacks scale with Mind regardless of
   the equipped weapon type.  Keeps the weapon's base + tier as the
   anchor; Mind drives the linear scale.  Variance per weapon stays the
   same so staff specials still feel high-variance vs bow tight + sword
   medium. */
/* ═══ v2.3.1710: UNDER PROG3, A SPECIAL SCALES ON ITS OWN WEAPON ═══
   Owner, after a full playthrough: "I thought at one point I was shooting a
   bow at a fire goblin and it levelled up my magic combat skill instead."  It
   did, deliberately — §3 of progression-v3 had every special credit AND scale
   on Magic whatever you were holding.  Asked directly: "I want magic to keep
   its cross weapon purpose but also have specials belong to their weapon.
   Within the magic stat allocation is the only way to grow your mana that's
   required for special attacks."  So Magic's cross-weapon job is the MANA
   POOL every special spends (maxMana = 100 + magicLevel x 1.2), and the
   special's own damage follows the weapon — same prog3DmgTerm a normal hit
   uses, which is what keeps this prediction agreeing with the worker's
   _computeAttackDamage.  The legacy Mind branch stays for pre-prog3 saves. */
/* v2.3.2849: `band` -- draw from this [lo, hi] instead of the weapon's own
   (the big staff bolt's STAFF_BIG_BOLT_BAND); omitted, exactly as before. */
export function calcSpecialDmg(weaponType, rpg, tierMult, wpn, band) {
  var w = WEAPON_TYPES[weaponType];
  if (!w) return 0;
  var mind = (rpg && rpg.mind) || 0;
  var _p3s = (rpg && prog3Live(rpg)) ? rpg : null;
  var _term = _p3s ? prog3DmgTerm(_p3s, weaponType) : mind * 0.1667;
  var base = (weaponEffBase(w.base, wpn) + _term) * (_p3s ? prog3PowerMult(_p3s, prog3CatFor(weaponType)) : 1) * weaponTierFactor(tierMult || 1) * weaponQualityMult(wpn); // baseline-10: 0.8 ÷ 4.8; v2.3.2680: × Power; v2.3.2664: tier factor + grade
  if (band && band.length === 2) return base * (band[0] + Math.random() * (band[1] - band[0]));
  if (weaponType === 'staff') return base * (0.5 + Math.random() * 1.15);
  if (weaponType === 'bow')   return base * (0.6 + Math.random() * 0.2);
  return base * (0.75 + Math.random() * 0.5);
}

/* v2.3.234 (Phase 4): passive dodge chance.  Returns true if the
   incoming hit should be evaded entirely (0 dmg).  Cap at 30% so even
   pure-Agility builds still take some hits. */
/* v2.3.1154: the dodge fraction is factored out (the balance sim gates
   on it) and gains the Endurance-grid Evasion term (+0.2%/pt) INSIDE
   the shared 30% cap — the BALANCE-PLAN §4 hard rule for stacking
   sources.  Mirrors the server's _applyDamage dodge line. */
export function passiveDodgeChance(agility, evasionPts) {
  /* v2.3.1345 (counter skills): Evasion is a deterministic COUNTER
     server-side ("a hit misses you every N", accumulator in
     _applyDamage) stacked on the agility dice (agility alone still
     caps at 50%).  This expected-value form drives every display and
     client prediction; ceiling 95% so nothing shows 'immune'. */
  return Math.min(0.95, Math.min((agility || 0) * 0.0008, 0.50) + t2CounterRate(evasionPts));
}
export function rollPassiveDodge(agility, evasionPts) {
  return Math.random() < passiveDodgeChance(agility, evasionPts);
}

/* §6.2 XP Required — tri-phase */
export function xpRequired(level) {
  if (level <= 30) return Math.ceil(500 * Math.pow(1.10, level - 1));
  var at30 = Math.ceil(500 * Math.pow(1.10, 29));
  if (level <= 65) return Math.ceil(at30 * Math.pow(1.07, level - 30));
  var at65 = Math.ceil(at30 * Math.pow(1.07, 35));
  if (level <= 100) return Math.ceil(at65 * Math.pow(1.04, level - 65));
  /* Post-100: aggressive 8% per level — prestige territory */
  var at100 = Math.ceil(at65 * Math.pow(1.04, 35));
  return Math.ceil(at100 * Math.pow(1.08, level - 100));
}

/* §15.2 Special attack multiplier (no element = raw damage boost).
   Bumped 1.8 → 2.0 so a special does exactly 2× a normal hit.
   v2.3.1397 (owner): per-weapon — melee (sword/greatsword) and bow
   specials hit 3×; each staff special orb hits 2× (was 2×·0.6 = 1.2×
   per orb).  specialAtkMultFor is the one source of truth; the flat
   constant remains only for legacy imports.  SERVER MIRROR:
   server/src/combat.js _computeAttackDamage + _maxDmgForAttacker —
   change BOTH or the anticheat cap rejects legit specials. */
export const SPECIAL_ATK_MULT = 2.0;
/* v2.3.2592: × the allocated SPECIAL stat of the weapon's own lane when a
   character is passed (+1%/pt, +75% at cap; 1 for legacy characters and
   against a worker without the stat).  Callers that pass no rpg get the
   bare per-weapon multiplier, exactly as before.  SERVER MIRROR: combat.js
   _computeAttackDamage's `_prog3SpecialMult` term and _maxDmgForAttacker's
   specialMult — change all three together or the anticheat cap rejects
   legit specials. */
export function specialAtkMultFor(weaponType, rpg) {
  /* v2.3.3260: a sword's 4.5 under the one formula (oneFormula.js
     specialMultFor; the worker's _computeAttackDamage and its ceiling) */
  var base = specialMultFor(weaponType, isOneFormulaEnabled());
  return rpg ? base * prog3SpecialMult(rpg, prog3CatFor(weaponType)) : base;
}

/* Create a default player RPG state with the new stat system */
export function createDefaultRpg() {
  return {
    level: 1,
    /* v2.3.910: highest combat level a level-up banner has fired for.  Combat
       level is derived (sum of build-skill levels); the on-kill VFX loops
       advance this and celebrate each newly-reached level. */
    _lastShownLevel: 1,
    xp: 0,
    coins: 50,
    /* Tier 1 — use-trained stats (GDD §1.1).  Start at 0; lifetime
       budget is 5/level × 99 earned levels = 495 T1 points (GDD §1.4). */
    power: 0,
    vitality: 0,
    endurance: 0,
    agility: 0,
    mind: 0,
    /* Per-stat XP accumulator.  Resolved +1 stat per
       xpRequired(level)/5 threshold crossing inside addBuildProg(). */
    _buildProg: { power: 0, vitality: 0, endurance: 0, agility: 0, mind: 0 },
    /* Per-stat use-frequency tally for the current encounter (since the
       last kill).  distributeKillXpToBuild() reads this on kill, splits
       killXp proportionally, then resets. */
    _buildUse:  { power: 0, vitality: 0, endurance: 0, agility: 0, mind: 0 },
    /* GDD §1.5 stat locks.  Locked T1 stats freeze in place; their
       share of per-level T1 budget is burned, not redistributed. */
    _statLocks: { power: false, vitality: false, endurance: false, agility: false, mind: false },
    /* Build points earned since last combat level-up.  Combat level
       only rises when >= 5 (A1 gate).  Each +1 to any T1 stat in
       addBuildProg increments this; level-up loop subtracts 5 so any
       excess carries over to the next level. Existing saves with this
       undefined default to 0 via `|| 0` in the gate; their first new
       build point materialises the field. */
    _buildPointsThisLvl: 0,
    /* Tier 2 — RETIRED generic specs (v2.3.1155: every live read is now
       deleted client+server; the save/wire dropped the fields).  The
       pinned zeros + _t2Retired stay ONE more release as the boundary
       heal for pre-fix saves per docs/specs/migrations.md — client
       payloads are unmigrated writers. */
    ferocity: 0,
    elementalMastery: 0,
    fortification: 0,
    restoration: 0,
    influence: 0,
    unspentT2: 0,
    _t2Retired: true,
    /* Tier 2 — per-weapon-category skills / channels / point pools. */
    ...createDefaultWeaponT2(),
    /* Tier 2 — Defense category (trained by blocking / mitigating). */
    ...createDefaultDefenseT2(),
    /* v2.3.1154 — HP + Endurance grids (points from vitality/endurance levels). */
    ...createDefaultGrids(),
    /* Derived (recalculated) */
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    mana: 100,
    maxMana: 100,
    /* Equipment */
    /* v2.3.1676 (owner: "You'll need to start the game without a weapon and
       not be allowed to leave town without speaking to mayor bro first.  He'll
       give you the sword and shield").  All three slots start EMPTY.
       History, because this has swung before: v2.3.943 made the starter melee
       weapon a greatsword so the held art would show.  Handing a new player a
       full melee/ranged/magic loadout before they had met anyone left the
       tutorial with nothing to give and the weapon-swap bar with nothing to
       teach — every reward Mayor Bro hands over was already in the bag.
       The empty slots are what make the arc mean something: sword+shield on
       accepting his first quest, bow on turning it in, staff on the next.
       Safe to be null: calcWeaponDmg returns the unarmed base for a missing
       weapon (`if (!wpn) return rawBase`), the HUD already falls back to
       'Fists', and the town gate above stops anyone reaching a monster
       before the mayor arms them. */
    weapon: null,
    rangedWeapon: null,
    staffWeapon: null,
    /* v2.3.249: Leather Armor removed from the game entirely per
       user request.  Armor + stash both empty by default.  Players
       acquire armor through other paths (forge / drops / etc.). */
    armor: null,
    /* v2.3.188: default wood shield matches the other starter gear
       (bamboo stick, wood bow, wood staff, leather armor) so the
       v2.3.187 shield-on-back render has something to draw without
       requiring a pickup. Existing saves with shield=null get the
       same default via the migration in BroTown.jsx ~4352. */
    /* v2.3.1676: the shield comes from Mayor Bro with the sword, so it starts
       empty too — a shield you already own is not a reward. */
    shield: null,
    /* {tier, tierMult, gearBase, gem, name, reforgeBonus, hardenBonus} */
    /* v2.3.228: armor stash mirrors weaponStash/shieldStash so the
       chest slot supports equip/unequip via the item-detail popup. */
    armorStash: [],
    /* v2.3.1701: the LEGS half of the same pair.  Its own list, so a legs
       piece can never be swapped into the chest slot by the shared popup —
       which is exactly how "Iron Greaves" ended up on the torso. */
    legsStash: [],
    /* Active weapon slot: 'melee' or 'ranged' */
    activeSlot: 'melee'
  };
}

/* Recalculate derived stats from allocations */
export function recalcDerived(rpg) {
  /* v2.3.1660 (prog3): respecced characters derive level + every pool
     from the trained-skill track — the exact server _prog3Recompute
     formulas (prog3.js mirror), so the player_state echo lands on the
     number already showing.  Amulet maxHp/maxMana adds are deliberately
     NOT applied here: the server's recompute never included them, so
     adding them locally would flicker against every echo (they were
     already echo-stomped under the legacy path).  _amuletBonus /
     _shieldBonus caches still populate below for the point-of-use
     combat lookups. */
  if (prog3Live(rpg)) {
    var p3lvl = prog3CharLevel(rpg);
    rpg.level = p3lvl;
    /* v2.3.1697: the armor flat-HP term left this line (owner directive) —
       exact mirror of the server's _prog3Recompute, which dropped it in the
       same version.  Armor's payout is the per-hit damage reduction
       (getArmorDrPct / _armorDrMult), and it should not ALSO be a bigger
       health bar.  There are two maxHp formulas on each side; both lost the
       term together, or a respecced player would keep the old fold. */
    /* v2.3.3260: ONE FORMULA (oneFormula.js) -- 100 + 50 a level + 40 a point
       against a worker advertising caps.oneformula, the old 100 + 6 + 8 against
       any other: the worker's _prog3Recompute either way. */
    /* v2.3.6985: THE BARS' PARTNERS (partners.js; server _prog3Recompute,
       v2.3.6983): each point counts four fifths without its partner -- Max
       HP a meal running, Stamina a shield, Max Mana an amulet -- behind
       caps.partners (1 against any other worker).  Max Mana first, as the
       worker does: Special's partner reads the mana blocks. */
    var _manaPts = isProg3ElemEnabled() ? prog3Pts(rpg, 'mana') * statPartner(rpg, 'mana', null) : 0;
    rpg.maxHp = healthAt(p3lvl, prog3Pts(rpg, 'hp') * statPartner(rpg, 'hp', null), isOneFormulaEnabled());
    /* v2.3.1733: × the milestone multiplier (Second Wind, char 10, +25%) —
       exact mirror of the server's _prog3Recompute line.  Without it the
       bar would read 100 while the worker spent from 125 and every echo
       would snap it, which is the drift the mirror rule exists to stop.
       v2.3.2662: the ladder is gone; legacyStaminaMult is 1 against a worker
       advertising caps.milestonesRetired and x1.25 at 10+ against an older
       one, because that is what each of them actually settles. */
    rpg.maxStamina = Math.floor((100 + prog3Pts(rpg, 'stam') * statPartner(rpg, 'stam', null) * PROG3.BODY.stam.per)   /* v2.3.6985: the partner */
      * legacyStaminaMult(p3lvl));
    /* v2.3.2512: max mana is a stat now, ADDED to the Magic-level derivation
       (exact mirror of _prog3Recompute).  Gated on the caps flag so an old
       worker's pure-derivation pool is still what this predicts — its echo
       would take the difference back on the next flush either way, but the
       bar should not jump between the two. */
    rpg.maxMana = Math.floor(100 + prog3SkillLevel(rpg, 'staff') * PROG3.MANA_PER_MAGIC_LEVEL
      + _manaPts * (PROG3.BODY.mana ? PROG3.BODY.mana.per : 0));
    /* v2.3.2302: the block counts, mirroring _prog3Recompute exactly and from
       the same inputs -- Magic LEVEL for mana, allocated stam POINTS for
       stamina.  A server echo overwrites these; this is the local prediction
       so the bar and the charge pie are right between echoes. */
    /* v2.3.2512: ...and the ladder counts the allocated points alongside the
       Magic level, mirroring the server — without it, buying mana would make
       every special more expensive and buy zero extra casts. */
    rpg.manaBlocks = blocksAt(prog3SkillLevel(rpg, 'staff') + _manaPts * prog3ManaPointWeight());   /* v2.3.6984: a Max Mana point counts double behind caps.manaRung (server ptsnumbers.js) */
    rpg.stamBlocks = blocksAt(prog3Pts(rpg, 'stam') * statPartner(rpg, 'stam', null));   /* v2.3.6985: the partner's points, as the worker's ladder */
    rpg._amuletBonus = (rpg.amulet && rpg.amulet.gem) ? getAmuletBonus(rpg.amulet) : null;
    rpg._shieldBonus = (rpg.shield && rpg.shield.gem) ? getShieldBonus(rpg.shield) : null;
    rpg.hp = Math.min(rpg.hp, rpg.maxHp);
    rpg.stamina = Math.min(rpg.stamina, rpg.maxStamina);
    rpg.mana = Math.min(rpg.mana, rpg.maxMana);
    return rpg;
  }
  /* v2.3.910: combat level was DERIVED as the sum of the use-trained
     build-skill levels (v2.3.1138 added Defense as the 6th), cap 500.
     v2.3.1342: level = total T2 points PLACED, cap LEVEL_CAP=1000
     (owner directive 2026-07-16: every point spent = +1 combat level,
     so every level-up is a bought power gain; max level 1000).
     combatBuildTotal already applies the per-channel [0,100] clamp —
     one summation, mirrored by the server's computeBuildTotal.
     Gated on caps.t2simple (isT2SimpleEnabled): an old worker echoes
     ITS stat-sum level verbatim in player_state, and the two formulas
     fighting would flicker the level every flush — keep the legacy
     formula until the worker owns the new one. */
  rpg.level = isT2SimpleEnabled()
    /* The +1: fresh characters are level 1 (RPG floor), and the FIRST
       point spent must be +1 level like every other — level = points
       alone made point #1 a dud (1 -> 1).  Cap lands on point #1000. */
    ? Math.min(LEVEL_CAP, 1 + combatBuildTotal(rpg))
    : Math.max(1, Math.min(500,
      (rpg.power || 0) + (rpg.vitality || 0) + (rpg.endurance || 0)
      + (rpg.agility || 0) + (rpg.mind || 0)
      + ((rpg.defenseSkill && rpg.defenseSkill.level) || 0)));
  rpg.maxHp = calcMaxHp(rpg.level, rpg.vitality);
  /* v2.3.227: armor contributed flat HP scaled by Vitality (1% per pt).
     v2.3.1697: REMOVED (owner directive) — mirrors the server dropping
     _armorHp from _recomputeMaxes in the same version.  Worn armor is
     damage reduction now (getArmorDrPct), and paying it out as max HP as
     well was the earlier build's mechanic still running underneath.
     Existing characters LOSE this HP; that is the intended correction.
     Deploy-order safe with no caps flag: maxHp is server-computed and
     echoed in player_state, and the echo is the tiebreaker (handoff
     rule 20), so an old worker's number simply wins until it updates. */
  rpg.maxStamina = calcMaxStam(rpg.endurance);
  /* v2.3.1154: HP-grid Vigor and Endurance-grid Stamina adjust the
     pools (matching the server's _recomputeMaxes order: before the amulet
     flat bonus below — v2.3.1697 removed the armor term that used to sit
     ahead of them on both sides).  Gated on the worker's
     caps.hpEndGrids so an old worker's echo can't fight the local
     value — see setGridCapsEnabled.
     v2.3.1343: Vigor is FLAT +10 HP/pt now (kid-simple reprice). */
  if (isGridCapsEnabled()) {
    rpg.maxHp = Math.floor(rpg.maxHp + getVigorFlat(rpg));
    rpg.maxStamina = Math.floor(rpg.maxStamina + getStaminaFlat(rpg)); /* v2.3.1345: flat */
  }
  rpg.maxMana = calcMaxMana(rpg.mind);

  /* §4 Amulet stat bonuses — applied to derived stats */
  if (rpg.amulet && rpg.amulet.gem) {
    var bonus = getAmuletBonus(rpg.amulet);
    if (bonus) {
      if (bonus.stat === 'maxHp') rpg.maxHp += bonus.value;
      if (bonus.stat === 'maxMana') rpg.maxMana += bonus.value;
      /* Other amulet stats (elemDmg, atkSpd, moveSpd, hpRegen, staminaRegen, elemResist, critDmg) */
      /* are applied at point-of-use in combat code via rpg._amuletBonus cache */
    }
    rpg._amuletBonus = bonus; /* cache for combat lookups */
  } else {
    rpg._amuletBonus = null;
  }

  /* §4 Shield defensive gem bonus */
  if (rpg.shield && rpg.shield.gem) {
    rpg._shieldBonus = getShieldBonus(rpg.shield);
  } else {
    rpg._shieldBonus = null;
  }
  rpg.hp = Math.min(rpg.hp, rpg.maxHp);
  rpg.stamina = Math.min(rpg.stamina, rpg.maxStamina);
  rpg.mana = Math.min(rpg.mana, rpg.maxMana);
  return rpg;
}

/* Get the currently active weapon object */
export function getActiveWeapon(rpg) {
  if (rpg.activeSlot === 'ranged') return rpg.rangedWeapon || rpg.weapon;
  if (rpg.activeSlot === 'staff') return rpg.staffWeapon || rpg.weapon;
  return rpg.weapon;
}

/* ═══ v2.3.2231: THE WEAPON A COMBAT LANE IS ABOUT ═══
 * The Points screen lets you open ANY lane's stat rows while holding
 * something else -- buildCat is set by tapping a lane header, activeSlot by
 * swapping weapons -- so getActiveWeapon is the wrong question to ask when
 * the thing on screen is captioned "Crit chance · Ranged".  This answers the
 * lane's own question instead.  Null when that slot is empty, which is the
 * honest answer: you do not own a bow, and borrowing the sword you DO own
 * would put the contradiction straight back.
 * Categories are prog3's (prog3CatFor): sword covers greatsword too. */
export function weaponForCat(rpg, cat) {
  if (!rpg) return null;
  if (cat === 'bow') return rpg.rangedWeapon || null;
  if (cat === 'staff') return rpg.staffWeapon || null;
  return rpg.weapon || null;
}

/* v2.3.254: which swing SFX to play for the current melee weapon.
   Wood-tier sword (the bamboo stick) gets its own airier 'bamboo-swing'
   sample; everything else falls back to the canonical 'sword-swing'. */
export function meleeSwingSfx(rpg) {
  if (!rpg) return 'sword-swing';
  const wpn = getActiveWeapon(rpg);
  if (wpn && wpn.type === 'sword' && wpn.gearBase === 'wood') return 'bamboo-swing';
  return 'sword-swing';
}

/* ═══ LEGACY COMPAT — kept temporarily so existing render/UI code doesn't break ═══ */
/* Legacy constants removed — weapon system uses WEAPON_TYPES + RARITY_TIERS */
/* Monster system uses createMonster() with ARCHETYPES */
export const SWING_COOLDOWN = 600;
/* ═══ v2.3.2265: THE BOW DRAWS FASTER ═══
 * Owner: "increase the attack speed of bow by 25%?  It's underpowered due to
 * the more difficult mechanics."
 *
 * The mechanics he means are this session's.  v2.3.2258 took auto-targeting
 * away from bow and staff ("you must tap on the monster") and v2.3.2262 turned
 * the sight line off, so a bow now costs a deliberate tap per target and gives
 * no aim assist, while a sword acquires by walking up.  Base damage was
 * repriced for that in v2.3.2262 (7.29 -> 12.80); cadence is the other half and
 * was left at the universal 600ms.
 *
 * 0.75 is 25% faster -- a 450ms period -- applied as a MULTIPLIER on the shared
 * cooldown rather than as a bow-specific constant, so Tempo, the amulet and the
 * -20% cap all keep composing exactly as they do for every other weapon.  It is
 * read at the three places a cadence has to agree: the auto-attack loop, the
 * manual tap gate, and the DPS the item card promises.  A cadence that is fast
 * in two of them is a card that lies.
 *
 * NO SERVER CHANGE, checked rather than assumed: combat.js's hit-cadence floor
 * is 210ms per (player, monster), and 450ms clears it with room to spare, so
 * the worker accepts the faster shots without a mirrored table.  Client-only,
 * safe in either deploy order. */
/* ═══ v2.3.2449: -10% ATTACK SPEED ═══
   Owner: "Also slow bow attack speed 10%."  0.75 -> 0.825 is a 450ms period
   becoming 495ms: ten percent longer between shots, which is what "10% slower
   attack speed" means on a cadence.  The bow is still the fastest weapon in
   the game (17.5% under the universal 600ms rather than 25%).

   IT IS A REAL NERF AND THE CARD WILL SAY SO.  This multiplier is read by the
   DPS the item card promises as well as by the two fire gates, so a bow's
   listed damage per second drops ~9% with it and the card stays honest --
   which is the whole reason v2.3.2265 put the cadence here instead of
   hard-coding it in the loops.  Base bow DPS was tuned to ~80% of melee
   (v2.3.2262); it now sits near 73%, and if the owner wants that back it is
   damage, not cadence, that should move.

   STILL NO SERVER CHANGE: combat.js's hit-cadence floor is 210ms per
   (player, monster) and this is a SLOWER shot, so it clears the floor by more
   than before.  Client-only, safe in either deploy order. */
export const BOW_SWING_MULT = 0.825;
export function weaponSwingMult(slotOrType) {
  return (slotOrType === 'ranged' || slotOrType === 'bow') ? BOW_SWING_MULT : 1;
}
export const SWING_RANGE = 50;
export const SWING_ARC = Math.PI * 0.85;
/* ═══ v2.3.2242: THE TARGETING PERIMETER ═══
   Owner: "Monsters will have a circular perimeter around them for targeting
   zone. It'll be same for all weapon types."  A monster is engageable when
   the player stands inside this circle around it; the Attack button locks
   the nearest such monster.  220 world px is about the visible half-width of
   a phone in world units (390 CSS px / 0.8 world scale), so "in the
   perimeter" reads as "on screen and near me" -- comfortably inside bow
   flight (340-675) and outside melee reach (50-72).  One constant, one knob;
   see docs/specs/control-redesign.md §5.5. */
export const TARGET_PERIMETER_PX = 220;
/* v2.3.2243: a lock HOLDS out to this multiple of the perimeter ("otherwise
   the target stays locked on the same monster") -- the ring between 1.0 and
   1.25 is the hysteresis that keeps a target on the edge from flickering
   in and out of the lock every frame. */
export const TARGET_HYST = 1.25;
/* ═══ v2.3.2200: CONTACT-SYNCED MELEE ("floaty" fix #1) ═══
   The damage sweep used to run on frame 0 of the 300ms swing animation
   (entityRenderer SWORD_SWING_MS), so the popup/particles/knockback all
   landed while the blade was still winding up — feedback decoupled from
   visual contact is most of what "floaty" means.  120ms = 40% of the
   swing, where the blade visually crosses centre-frame.  Safe bounds:
   the fastest legal swing cadence is 200ms (the amulet-atkSpd floor in
   monsterCombat), so every swing gets its contact window before the
   next swing resets the timer, and the server's 210ms per-monster hit
   floor sees a phase shift, not a rate change.  Melee only — the bow
   already launches at its release frame and projectiles carry travel
   time, which is contact sync by construction. */
export const MELEE_CONTACT_MS = 120;
/* ═══ v2.3.1705: BLOCKING IS DIRECTIONAL AGAIN ═══
   Owner: "add a subtle cone of light effect while shield is held to show
   direction of where shield is pointed and where it protect you from damage",
   then, asked directly: "yes blocking should be directional."

   v2.3.1110 made the block OMNIDIRECTIONAL to unify the client with the
   server's rule of the day, and every arc test in the game was commented out
   rather than deleted (`isAttackInShieldArc` has sat unused in
   combatHelpers.js ever since).  This is the half-angle those tests use, and
   it is the SAME number the shield cone is drawn at (effectsRenderer) — the
   picture on screen IS the hitbox, which is the whole point of the owner
   asking for the cone.  Mirrored server-side in server/src/data.js; if you
   retune one, retune both or the prediction and the truth disagree.

   ±60° (a 120° facing wedge) rather than something tighter: this lands in a
   demo build the same day, alongside blocking becoming free, and a narrow arc
   would turn "hold shield" from a safety net into a precision minigame on a
   phone thumbstick.  Wide and forgiving first; tighten later with real
   playtest evidence. */
export const BLOCK_ARC_HALF = Math.PI / 3;
/* v2.3.939: greatsword "wild swing" hit shape -- a small 360° core around the
   player (catches anything beside/behind every swing) UNION a wide forward
   half-circle at a larger reach in the aim direction.  Shared by the hit
   detection (monsterCombat) and the aim indicator (effectsRenderer) so the
   preview matches the damage.  Sword keeps the narrow SWING_ARC cone. */
export const GS_INNER_RADIUS = 38;       // 360° core radius (any angle)
export const GS_OUTER_RADIUS = 72;       // forward reach inside the half-circle

/* ═══ v2.3.2465: HOW LONG THE FIRST SHOT OF A PRESS WAITS ═══
 * Owner, on a magic special: "When I swipe my finger the normal attack
 * (default) is leading" -- and then, asked how to fix it: "Slight delay
 * option."
 *
 * The special is a FLICK on the attack control, and a flick cannot be
 * recognised until the thumb lifts (BroTown's rE/bE classify it on touchend).
 * The auto-attack loop, meanwhile, fires as soon as the PRESS sets autoAttack.
 * So one gesture produced two attacks with the ordinary one in front, and no
 * amount of work inside specialAttack() can recall a bolt that has already
 * left.  The only place to stop it is before it is fired, and the only
 * information available then is "a press has just started".
 *
 * Hence a grace, and hence a number that is a judgement rather than a
 * derivation.  The gesture's own ceiling is 400ms on the last leg / 500ms
 * total, but a real thumb flick is far quicker than the ceiling that admits
 * it, and every millisecond here is input latency on a held attack.  200ms
 * covers an ordinary flick with room to spare while staying under the ~250ms
 * at which a delay stops reading as responsiveness and starts reading as lag.
 *
 * It is paid ONLY by a sustained hold, and only on its first shot:
 * handleRBtnRelease clears the stamp, so a tap fires on release instead of
 * serving out a window it can no longer use.  Raise it if a flick still leads;
 * lower it if a held attack feels sticky. */
export const ATK_PRESS_GRACE_MS = 200;
export const GS_FORWARD_ARC = Math.PI;   // 180° forward half-circle

/* v2.3.1747: the §5.9 Combo Chain constants (COMBO_BURST_BONUS,
   COMBO_SPREAD_RADIUS, COMBO_SPREAD_DURATION_MULT, COMBO_NEXT_DURATION_BONUS,
   COMBO_NEXT_WINDOW_MS, COMBO_GRACE_MULT) were removed with the mechanic —
   owner: "I think I want you to remove the combo (the x1, x2, x3) from the
   game".  Deleted rather than left dangling so nothing can quietly re-import
   a tuning number for a system that no longer exists. */

/* §5.7 Resonance Window — final 25% of a status duration is a "resonance
   window"; consuming the status during that window grants bonus collision
   damage (linear 1.10× → 1.30× across the window) and pulses the status
   icon. §5.7.7 streak adds a mana-restore bonus to consecutive resonance-
   timed collisions within RESONANCE_STREAK_WINDOW. */
export const RESONANCE_WINDOW_RATIO       = 0.25;
export const RESONANCE_BONUS_BASE         = 0.10; /* +10% at window entry */
export const RESONANCE_BONUS_PEAK         = 0.30; /* +30% at expiry */
export const RESONANCE_PULSE_BASE_HZ      = 1.5;
export const RESONANCE_PULSE_ACCEL_HZ     = 3.5;
export const RESONANCE_STREAK_WINDOW_MS   = 10000;
export const RESONANCE_STREAK_MANA_BONUS  = 0.10; /* per step */
export const RESONANCE_STREAK_CAP         = 0.50; /* 5 steps × 0.10 */

/* §5.8 Contextual Dodge — same input (swipe / Spacebar), three actions
   based on lock-on + direction + active weapon type. */
export const LUNGE_DIRECTION_THRESHOLD    = 0.707; /* cos(45°) */
export const LUNGE_STAMINA_FRACTION       = 0.25;  /* fraction of maxStamina */
export const LUNGE_DAMAGE_MULT            = 0.6;   /* fraction of weapon dmg */
export const LUNGE_DASH_FRAMES            = 8;     /* frames of dash motion */
export const LUNGE_DASH_PX_PER_FRAME      = 6;     /* total ≈ 48 px ≈ dodge dist */
export const LUNGE_IFRAMES_MS             = 150;
export const RETREAT_SHOT_STAMINA_FRACTION = 0.20;
export const RETREAT_SHOT_DAMAGE_MULT     = 0.5;
export const RETREAT_STAFF_CONE_RAD       = (25 * Math.PI) / 180;
/* RESPAWN_INVULN defined in zone system above */

/* Old BUILDINGS removed — now uses TOWN_BUILDINGS + legacy BUILDINGS compat from zone system */

export const SHOP_PRICES = {
  slime: 1,
  bat: 2,
  skeleton: 4,
  crab: 2,
  golem: 8,
  logs: 1,
  oakLogs: 3,
  magicLogs: 10,
  rawFish: 2,
  cookedFish: 5,
  burntFish: 0,
  rareFish: 15,
  npc: 3
};
export const SHOP_ITEMS_FOR_SALE = [{
  key: 'trap_basic',
  name: 'Basic Trap 🪤',
  cost: 20,
  desc: 'Capture weakened monsters'
}, {
  key: 'whetstone',
  name: 'Whetstone 🪨',
  cost: 50,
  desc: '+15% dmg for 60s'
}, {
  key: 'antidote',
  name: 'Antidote 🍃',
  cost: 30,
  desc: 'Clear all status effects'
}];

/* ═══ CROSS-ROOM MARKETPLACE — order book system ═══ */
export const MKT_CATEGORIES = {
  weapon: {
    label: 'Weapons',
    icon: '⚔️',
    /* v2.3.3895: 'sword' out -- the one-handed sword is retired, every old one
       a greatsword now (server/src/swordconvert.js), and an order for one is
       moved to 'greatsword' by the worker */
    subtypes: ['greatsword', 'bow', 'staff']
  },
  armor: {
    label: 'Armor',
    icon: '🛡️',
    subtypes: ['armor']
  },
  shield: {
    label: 'Shields',
    icon: '🛡️',
    subtypes: ['shield']
  },
  amulet: {
    label: 'Amulets',
    icon: '💍',
    subtypes: ['amulet']
  }
};
/* All craftable tiers serve as the "item grade" for marketplace listings */
export const MKT_TIERS = Object.entries(BLACKSMITH_TIERS).map(function (_ref4) {
  var _ref5 = _slicedToArray(_ref4, 2),
    k = _ref5[0],
    v = _ref5[1];
  return {
    id: k,
    label: v.label,
    color: v.color,
    tierMult: v.tierMult,
    minLvl: v.minLvl
  };
});
export const MKT_WOOD_TIERS = Object.entries(WOODWORKING_TIERS).map(function (_ref6) {
  var _ref7 = _slicedToArray(_ref6, 2),
    k = _ref7[0],
    v = _ref7[1];
  return {
    id: 'ww_' + k,
    label: v.label + ' (Wood)',
    color: v.color,
    tierMult: v.tierMult,
    minLvl: v.minLvl
  };
});

/* Order book — stored in rpg._mktOrders, broadcast via channel */
/* Order shape: {id, type:'buy'|'sell', category, subtype, tierKey, element1, element2, price, item (for sells), playerName, playerId, ts} */
export function createMktOrder(type, category, subtype, tierKey, element1, element2, price, item, playerName, playerId) {
  var _BLACKSMITH_TIERS$tie, _WOODWORKING_TIERS$ti;
  return {
    id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36),
    type: type,
    category: category,
    subtype: subtype,
    tierKey: tierKey,
    element1: element1 || null,
    element2: element2 || null,
    price: Math.max(1, Math.floor(price)),
    item: type === 'sell' ? item : null,
    /* actual item data for sells */
    tierLabel: ((_BLACKSMITH_TIERS$tie = BLACKSMITH_TIERS[tierKey]) === null || _BLACKSMITH_TIERS$tie === void 0 ? void 0 : _BLACKSMITH_TIERS$tie.label) || ((_WOODWORKING_TIERS$ti = WOODWORKING_TIERS[tierKey === null || tierKey === void 0 ? void 0 : tierKey.replace('ww_', '')]) === null || _WOODWORKING_TIERS$ti === void 0 ? void 0 : _WOODWORKING_TIERS$ti.label) || tierKey || '???',
    playerName: playerName,
    playerId: playerId,
    ts: Date.now(),
    expires: Date.now() + 3600000 /* 1 hour expiry */
  };
}
export function matchMktOrders(buyOrder, sellOrder) {
  /* Match if same category, subtype, tier, and buy price >= sell price */
  return buyOrder.category === sellOrder.category && buyOrder.subtype === sellOrder.subtype && buyOrder.tierKey === sellOrder.tierKey && (buyOrder.element1 || null) === (sellOrder.element1 || null) && (buyOrder.element2 || null) === (sellOrder.element2 || null) && buyOrder.price >= sellOrder.price;
}

/* Estimate fair price based on tier multiplier */
export function estimateMktPrice(tierKey, subtype) {
  var _WEAPON_TYPES$subtype;
  var bt = BLACKSMITH_TIERS[tierKey] || WOODWORKING_TIERS[tierKey === null || tierKey === void 0 ? void 0 : tierKey.replace('ww_', '')] || {};
  var base = ((_WEAPON_TYPES$subtype = WEAPON_TYPES[subtype]) === null || _WEAPON_TYPES$subtype === void 0 ? void 0 : _WEAPON_TYPES$subtype.base) || 30;
  return Math.ceil(base * (bt.tierMult || 1) * 2);
}



/* ═══ NPC QUEST SYSTEM — §19.1 Companion NPCs + Quest Chains ═══ */
export const QUEST_STATUS = {
  available: 'available',
  active: 'active',
  complete: 'complete',
  turnedIn: 'turnedIn'
};
/* ═══ v2.3.2820: A QUEST'S STEPS, READ OFF LIVE STATE ═══
   See life_1's `steps`.  Returns null for a quest without steps, otherwise
   [{ label, done, current }] where `current` marks the first step not done --
   the one thing to do next.  A quest whose check() already passes has every
   step but the hand-in done. */
export function questInvCount(inv, prefix) {
  var n = 0;
  for (var k in (inv || {})) if (k.indexOf(prefix) === 0) n += Number(inv[k]) || 0;
  return n;
}
export function questFireLit(S) {
  return !!(S && S._campfire && S._campfire.alive);
}
export function questSteps(quest, R, S) {
  if (!quest || !Array.isArray(quest.steps) || !quest.steps.length) return null;
  var inv = (R && R.inventory) || {};
  var whole = false;
  try { whole = typeof quest.check === 'function' && !!quest.check(R || {}, S); } catch (e) { whole = false; }
  var last = quest.steps.length - 1;
  var out = quest.steps.map(function (st, i) {
    var d = false;
    if (whole && i < last) d = true;
    else { try { d = !!st.done(inv, S); } catch (e) { d = false; } }
    /* v2.3.3012: + the node kind the step is done at, if any -- the Wheel's
       gold road leads to the nearest one (questRoute.js _wheelGatherPoint)
       v2.3.3522: + the step's `way` (a door, a land's monsters), for a step
       done at no resource: game/questWays.js */
    return { label: st.label, done: d, current: false, node: st.node || null, way: st.way || null };
  });
  /* The first undone step is "current" -- but a later step being done means
     every step before it is behind you, so the pointer never sits BEHIND
     progress (a fish already cooked means you clearly had a fire). */
  var lastDone = -1;
  for (var i = 0; i < out.length; i++) if (out[i].done) lastDone = i;
  /* v2.3.3525: the exception below was life_1's, written for every quest;
     it is the quest's own now (`stepsRedo`: life_1, the tour's fish_1, and
     beast_2, whose traps are needed again too), so a quest whose early steps
     are SPENT by a later one (farm_2's carrots go into the juice) keeps them
     ticked once the later one is done. */
  var redo = quest.stepsRedo || null;
  for (var j = 0; j < lastDone; j++) {
    /* ...except the two things you need AGAIN for the second fish.  Before
       the second fish is cooked, the fish / log / fire steps stay honest
       about what you are holding now. */
    if (redo && j <= redo.upTo && lastDone < redo.until) continue;
    out[j].done = true;
  }
  for (var c = 0; c < out.length; c++) if (!out[c].done) { out[c].current = true; break; }
  return out;
}

/* v2.3.3608: the level the Grotto is FOR, the owner's "recommended level ...
   lvl 10" (data/wheelDungeons.js WHEEL_DUNGEON_REC; its monsters stay the
   worker's 16) */
/* v2.3.3924: moved up here and exported -- the Mayor's "Dungeon Delver"
   (mayor_3) says it in its lines, which QUEST_CHAINS builds as the module
   loads (a `var` below it was still undefined then), and questRoute.js lets
   the tour's road lead past that quest to the town's below it (its
   `recLevel`) */
export const GROTTO_REC_LEVEL = 10;

export const QUEST_CHAINS = {
  /* ═══ v2.3.1665: THE TUTORIAL ARC — Mayor Bro walks you through it ═══
     Mirrors QUEST_REWARDS in server/src/data.js; the SERVER is what pays,
     so if these two disagree the turn-in silently refuses.  Change both.
     Accepted and turned in from the Quests panel (the town NPC entities
     are still disabled, v2.3.214), so the arc is reachable on a phone with
     no world dependency. */
  /* v2.3.1675 (owner: "the monster to kill should be blue slimes, snowmen,
     fire goblins, and mummies in separate quests.  No other monster types").
     One monster per step, still asking for the REMNANTS they drop rather than
     a kill count (v2.3.1673), ordered by the zones' own level bands so the
     arc climbs: frost [8,25] -> verdant [22,40] -> sky [38,58] -> ember
     [55,80].
     `check` reads the bag, mirroring the server's `collect` objective; the
     server still decides, and it CONSUMES the remnants on turn-in, which is
     what stops one stack clearing the whole arc.  Keep counts in lockstep
     with QUEST_REWARDS in server/src/data.js — a mismatch shows up as a Turn
     In button that refuses without saying why. */

  /* ═══ v2.3.1681: WHAT HE ACTUALLY HANDS YOU ═══
     Owner: "also thumbnail of the quest items (sword and shield)".
     `gives` is DISPLAY ONLY — the SERVER's QUEST_REWARDS entry is the sole
     authority on what is granted, so nothing here can conjure an item.  Its
     job is to show the player the picture of the thing before they commit.
     `when` mirrors the server's two payout moments: 'accept' = grantOnAccept
     (you get it for saying yes), 'complete' = reward.item (you get it for
     coming back).  mirror-audit.test.mjs asserts that a quest promising an
     'accept' icon really has a grantOnAccept server-side and likewise for
     'complete', so this can go stale loudly rather than quietly. */
  tut_1: {
    /* ═══ v2.3.1817: WHICH ZONE THIS STEP SENDS YOU TO ═══
       Owner, two requests that turned out to need the same missing fact:
       "make each zone open up only after a mayor bro quest requires that
       area", and "make star active quest mark marking portals that you're
       supposed to go to on minimap for next steps".

       Until now the destination existed only in `desc` PROSE — "from Frost
       Ridge" — which no gate and no map marker can read.  Naming it as data
       is what lets the lock and the star agree with the quest text instead of
       being a second, hand-maintained copy of it.

       Mirrored by QUEST_ZONE in server/src/data.js, which is what actually
       enforces the lock; this side drives the marker and the UI. */
    /* v2.3.3525: the SLIMES first -- the owner: "The slimes that blow up
       almost always get a good reaction from people" -- and the snowmen, the
       other showpiece, are the tour's finale (tut_2).  The whole tour is
       written out at the server's copy (server/src/data.js QUEST_REWARDS
       tut_1's header) and in docs/specs/demo-quest-line.md. */
    zone: 'verdant',   /* the Earth Forest (v2.3.3778: was the Verdant Wilds) */
    id: 'tut_1', npc: 'Mayor Bro', title: 'Into the Blue',
    desc: 'Bring 4 Slime Remains from the Earth Forest.',
    check: function (rpg) { return ((rpg.inventory || {})['slime-remnants'] || 0) >= 4; },
    /* v2.3.3481: the 2026-10-19 UI review -- what `check` counts, written as
       data, so the quest log, the quest's page and the pinned card can say how
       many you hold, "(2/4)" (questCountText).  Nothing printed a count before.
       The same bag key and number as `check` above and the server's collect
       objective (server/src/data.js tut_1): change all three together. */
    need: { key: 'slime-remnants', n: 4 },
    /* v2.3.3335 (owner: "Makes no sense to have to choose xp in something
       you've never used yet.  Just remove that little xp bonus"): no XP, so
       there is nothing to choose and QuestPanel pays it as the AUTO REWARD --
       no "Choose where to train it", no claim window.  Mirrors
       server/src/data.js tut_1 (mirror-audit §5). */
    reward: { gold: 25, xp: 0 },
    /* v2.3.3525: no `next` -- once this is handed in the WHOLE TOWN offers
       its quests at once (each giver's first is `after: 'tut_1'`: the tour's
       header above farm_1), and his own tut_2 waits for them all */
    next: null,
    gives: [
      /* great-sword, not sword: weaponType 'sword' at wood tier is the
         bamboo stick, and the server now grants a greatsword (see
         server/src/data.js tut_1) so bag, hand and dialogue agree. */
      /* v2.3.1772: these labels must match the names the SERVER grants
         (server/src/data.js tut_1), or the quest card promises one item and
         the bag shows another. */
      /* v2.3.1774 (owner: "The mayor bro thumbnail icon for the sword needs to
         be changed to the copper version ... on the first quest modal").  The
         card was still showing the STEEL great-sword next to a label that says
         Copper — the per-metal icon has existed since v2.3.1760
         (tools/gear/make-metal-icons.mjs writes it by the same rule the
         renderer tints by), it was simply never pointed at here. */
      { when: 'accept', icon: '/icons/items/great-sword-copper.webp', label: "Copper Great Sword" },
      /* v2.3.7386: all three combat styles + shield land on accepting Mayor Bro's first quest. */
      { when: 'accept', icon: '/icons/items/bow.webp',    label: "Pine Bow" },
      { when: 'accept', icon: '/icons/items/staff.webp',  label: "Pine Staff" },
      { when: 'accept', icon: '/icons/items/shield.webp', label: "Pine Shield" },
    ],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* ═══ v2.3.1831: HE HANDS YOU THE KIT, HE DOES NOT READ YOU THE MANUAL ═══
         Owner: "You can also remove the quest dialog from mayor bro about the
         instructions for how to swing your sword, etc.  That is all covered in
         the guided tutorial afterward."

         v2.3.1676 put the controls here because this is the moment the kit
         changes hands, and v2.3.1681/1681b then spent two rounds getting the
         wording of those three lines right.  Since then the teaching moved to
         where a control lesson belongs — beside the control, at the moment you
         need it — and every line he was reciting now has an owner:
             swing   -> ControlsTutorial 'Attack'
             special -> ControlsTutorial 'Attack' + QuestCoach 'special'
             shield  -> QuestCoach 'blockRanged'  (v2.3.2576: the Block
                        BUTTON, one tap.  This line said "double-tap and
                        HOLD, then turn" -- that gesture was retired at
                        v2.3.2472 and the lesson's own copy was wrong with
                        it until v2.3.2576.  See TRAPS §78.)
             swap    -> QuestCoach 'cycle', whose own comment already noted it
                        "lands on the same beat as the sentence" below
         So this was the same lesson twice, once as a wall of text you scroll
         past before you have the gear in your hands.  His two remaining chunks
         are the handover and the errand.

         THE WORDING ASSERTIONS DID NOT GO WITH IT.  mp-questcoach holds the
         v2.3.1681 corrections against the coach copy (quick SWIPE not "flick
         and let go"; the shield HOLD and the turn; the cycle gesture), and
         mp-questui now asserts the opposite of what it used to — that he is
         not reciting controls at all. */
      /* ═══ v2.3.3525: WHY YOU ARE DOING THIS, AND THE JOKE THE OWNER LIKED ═══
         The owner, planning the quest line for an exposé: "the quest dialog
         could be better.  Like why is the character doing this?  None of that
         is explained.  Keep the dialog witty and funny (it's an unserious game
         bro)."  So every giver on the tour says why he wants it, and hands you
         on by name.  The slimes' warning that comes too late (v2.3.2237, the
         owner's own idea, below) moved here with the slimes -- he must NOT
         mention the bursting in `start`, or the joke has nothing to land on. */
      /* ═══ v2.3.3591: ONE MESSAGE, A DRY LINE AND THE JOB ═══
         The owner: "I want just one message of dialog before the next quest
         triggers.  npc messages are too long.  I also still think the dialog
         is pretty corny so just a dry wisecrack while telling the character to
         do a quest task is better."  Every live quest's offer, progress line
         and hand-in is now ONE tap (no blank line inside: dialogueChunks
         splits on one), one deadpan line and the job, its counts, places and
         hand-overs unchanged; server/test/quest-lines.test.mjs holds it. */
      /* ═══ v2.3.3611: THE ZINGERS BACK, STILL ONE MESSAGE ═══
         The owner, 2026-10-26: "add back the clever zingers in the Npc dialog
         but still keep it to just one message before the next call to action.
         You should understand the npc's specific personality from just one
         message."  Every line of the tour (the Mayor, the Blacksmith, the
         Woodworker, Diego, Farmer Bro, Lil Bro, the Beastmaster) is one tap
         again with the joke that shows who he is -- the Mayor's elections and
         budgets, the Blacksmith's back and his protein, the Woodworker's
         research wall, Diego's cookbook, Farmer Bro's carrots, Lil Bro's
         trash talk, the Beastmaster's danger zone behind the bakery -- and the
         job in the same tap, its counts, places and hand-overs as before
         (quest-lines §5 checks every count is still said). */
      /* ═══ v2.3.4025: EVERY TOWNSPERSON SPEAKS PLAINLY ═══
         The owner: "Just make the characters (all of them all dialog) a
         simple and easy to understand personality and directions.  No
         cryptic jokes or anything that could confuse someone."  This undoes
         v2.3.3611's zingers (and v2.3.3570/3575's satire scripts) -- the
         owner's newer words win.  Each giver's first offer says who he is in
         ONE plain, friendly sentence ("I'm Farmer Bro. I grow the food for
         the whole town."), then the job as steps: what to get, how many,
         where, and who to bring it to; a hand-in says what you got and where
         to go next.  No riddles, puns, sarcasm, inside jokes or slang.
         Every count, place, hand-over, order and reward is as it was; still
         one tap each, 300 characters at most, "Remains", no "Wheel", ASCII
         (quest-lines §1-5).  The slimes' late warning stays (the owner's
         own, v2.3.2237): it is plain, and his first offer still never says
         it.  Diego's three lines and Farmer Bro's hand-in are PR G1's
         (v2.3.3924), word for word.  docs/specs/plain-words.md. */
      start: "Welcome to BroTown! I'm Mayor Bro, and I take care of this town and everyone in it. Take this sword, bow, staff, and shield to start you off. Go to the Earth Forest, defeat the blue slimes there, and bring me 4 Slime Remains.",
      /* v2.3.6621: this line can appear without a bag, in a speech
         bubble or the journal. Give the total, never a stale remainder. */
      progress: "Bring me 4 Slime Remains in total at the Town Hall. If you need more, defeat blue slimes in the Earth Forest.",
      /* v2.3.2237 (owner: "add something clever from mayor bro after
         finishing the quest ... watch out they explode ... then him
         acknowledging his advice was too late").  The chunks split on a
         blank line (dialogueChunks), so the beat lands as taps: the warning,
         and the moment he hears himself.  It needs the slimes to be the quest
         you just finished (v2.3.2224's bursting blue ones): since v2.3.3525
         that is this one. */
      /* v2.3.3533: the snowmen wait on two of them now (tut_2 `after`) */
      /* v2.3.3579: a getter, for the Goo Grotto's aside (grottoPartyAside,
         below): the owner's "Yes add mayors line pointing to grotto as a party
         challenge but keep the wittiness of the new dialog" -- said between
         the warning that came too late and the bow and staff, only while the
         worker plays the Grotto for a party */
      /* v2.3.3591: one tap -- the warning that came too late in a sentence,
         the bow and staff, the town's work, and the Grotto's sentence last */
      /* v2.3.3869: ...and the Grotto's sentence gone again.  The owner,
         playtesting on the morning of the showing: "remove mayor bro
         reference to 'the goo grotto is for level 10 and up...' after
         turning in the first quest. It has nothing to do with anything and
         it's confusing. Just remove that sentence."  A plain line, whatever
         the worker plays; grottoPartyAside (below) is kept, unused, for the
         owner to bring back. */
      complete: "You made it back! Sorry, I forgot to tell you that blue slimes explode. You handled yourself well out there. Next, visit the forge and the General Store: Blacksmith Bro and Diego have work for you.",
    },
  },
  tut_2: {
    /* v2.3.1817: the zone this step opens and points at — see tut_1. */
    /* v2.3.3525: the TOUR'S FINALE, the burrowing snowmen (tut_1's errand
       until now), after the Beastmaster's traps (`after`, below) -- by then
       you carry the gear the tour made you. */
    /* v2.3.3533: no longer the finale: the fifth step, after the ore and the
       fish (`after`, below), the rest of the town after it. */
    zone: 'frost',   /* Frost Ridge */
    id: 'tut_2', npc: 'Mayor Bro', title: 'Cold Reception',
    desc: 'Bring 4 Snowman Remains from Frost Ridge.',
    check: function (rpg) { return ((rpg.inventory || {}).snowman || 0) >= 4; },
    need: { key: 'snowman', n: 4 },   /* v2.3.3481: the count shown beside the errand -- see tut_1 */
    reward: { gold: 200, xp: 50 },
    /* v2.3.3525: the tour comes back to him here once the WHOLE TOWN is done:
       `after` lists every giver's last step (getNpcQuest, questAfterMet; the
       worker's _questBarred the same).
       v2.3.3533: once Blacksmith Bro's ore and Diego's fish are in -- the
       clownfish are the fight's food -- and the rest of the town after.
       v2.3.3924: and Farmer Bro's carrots (farm_1) -- the owner: "I wanna
       make sure the first play of the game includes an experience with
       farming."  The worker's tut_2 says the same (mirror-audit §5a). */
    after: ['smith_1', 'fish_1', 'farm_1'],
    tour: true,
    next: 'tut_3',
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3533: said after two townsfolk, not the whole town */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "Snowmen on Frost Ridge are scaring people away, and I want everyone to feel safe there. Go to Frost Ridge and bring me 4 Snowman Remains. Be careful: these snowmen hide under the snow, so if the snow under your feet starts to move, step away fast.",
      progress: "I still need 4 Snowman Remains from Frost Ridge. If the snow under your feet starts to move, a snowman is hiding there, so step away fast.",
      /* v2.3.3533: the rest of the town comes after him now */
      complete: "Four Snowman Remains! Thank you, Frost Ridge is safe again. I have another job for you in the Wind Dunes whenever you're ready. Woodworker Bro at the Woodworker has work for you too.",
    },
  },
  tut_3: {
    /* v2.3.1817: the zone this step opens and points at — see tut_1. */
    zone: 'sky',   /* Wind Dunes */
    id: 'tut_3', npc: 'Mayor Bro', title: 'Bad Wind',
    desc: 'Bring 5 Skeleton Remains from the Wind Dunes.',
    check: function (rpg) { return ((rpg.inventory || {})['skeleton-remnants'] || 0) >= 5; },
    need: { key: 'skeleton-remnants', n: 5 },   /* v2.3.3481: the count shown beside the errand -- see tut_1 */
    reward: { gold: 150, xp: 53 },
    next: 'tut_4',
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3525: "remains", and a reason, as the tour's lines have */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "The Wind Dunes are full of mummies. Hit a mummy hard and its wrappings fall off, and a faster skeleton comes out. Go to the Wind Dunes, defeat the skeletons, and bring me 5 Skeleton Remains.",
      progress: "I still need 5 Skeleton Remains from the Wind Dunes. Hit the mummies until their wrappings fall off, then defeat the skeletons inside.",
      complete: "Five Skeleton Remains, thank you! The Wind Dunes are safer now. I have one more land for you to help: the Flame Fields.",
    },
  },
  tut_4: {
    /* v2.3.1817: the zone this step opens and points at — see tut_1. */
    zone: 'ember',   /* Flame Fields */
    id: 'tut_4', npc: 'Mayor Bro', title: 'Bro Ascendant',
    desc: 'Bring 6 Fire Goblin Remains from the Flame Fields.',
    check: function (rpg) { return ((rpg.inventory || {})['fire-goblin-remnants'] || 0) >= 6; },
    need: { key: 'fire-goblin-remnants', n: 6 },   /* v2.3.3481: the count shown beside the errand -- see tut_1 */
    /* v2.3.1758 (owner: "copper to be the first armor in the game (you mine
       copper ore) so this should replace the iron armor.  The second tier of
       armor will be iron").  Mirrors server/src/data.js exactly — this row is
       only the client's PREVIEW of the server's reward, and a one-sided edit
       here promises armour the worker will not hand over. */
    reward: { gold: 400, xp: 105, item: "Copper Greaves" }, /* v2.3.1692 (owner): legs, not chest */
    next: null,
    gives: [{ when: 'complete', icon: '/icons/items/greaves-copper.webp', label: "Copper Greaves" }],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3336 (owner, playtesting: "he says 'last one from me' I don't
         think that's accurate"): it was not -- after this he still has the
         life-skill errands and the town's own quests (life_1, mayor_1..3).
         It is the last stop of the TOUR, which his `complete` line closes. */
      /* v2.3.3525: "remains", and a reason; "the tour" is the town's walk
         round its townsfolk now (tut_1 .. tut_2), so he no longer calls the
         lands that */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "The last land on my list is the Flame Fields. The fire goblins there are fast and never stand still, so keep moving too. Go to the Flame Fields and bring me 6 Fire Goblin Remains.",
      progress: "I still need 6 Fire Goblin Remains from the Flame Fields. Keep moving while you fight, because the goblins never stand still.",
      complete: "Six Fire Goblin Remains! Great work. Here are some Copper Greaves: wear them to protect your legs. I have two more jobs for you.",
    },
  },

  /* ═══ v2.3.1680: THE LIFESKILL CHAIN ═══
     Owner: "gate and hide resource extraction for woodcutting, fishing, and
     mining behind a mayor bro quest ... he wants you to bring him cooked
     fish.  After doing that he'll give you a pickaxe.  After bringing him ore
     he'll award you the upper and lower body armor."
     The nodes are HIDDEN until you hold the matching tool (see
     hasGatherTool), so accepting life_1 is the moment trees and fishing spots
     appear in the world at all.
     `check` counts a FAMILY of inventory keys, mirroring the server's
     invPrefix objective — cooked fish are cooked_fish_<species> and ore is
     ore_<name>, so a single key would mean picking a favourite species. */
  /* ═══ v2.3.2128: `anyZone` — WHERE THE MINIMAP STAR POINTS ═══
     Owner: "on the quest for 2 cooked fish show stars on all the zones on
     minimap — one of the people in demo got confused, there was no stars for
     that quest."

     `zone` above means "this quest happens THERE" and the star marks that one
     arch.  A quest with no `zone` got no star at all, which lumped two very
     different things together: "Forge a weapon at the Blacksmith" (a building
     twenty paces away — a star would be noise) and "Cook 2 fish" (out in the
     field, and there are no fishing holes in town — a star is the whole
     point).  `anyZone` separates them: it marks the second kind, and the map
     stars EVERY open spoke rather than none (src/game/questRoute.js).

     Set it when the objective needs a monster or a gathering node, since town
     has neither.  Leave it off for anything done at a town building, and off
     for mayor_3 — the dungeon entrance has been disabled since v2.3.54, so
     pointing at it would be selling a trip that goes nowhere.

     Client-only: it steers a marker, never a payout, so unlike the rest of
     this table it has no mirror in the server's QUEST_REWARDS. */
  life_1: {
    id: 'life_1', npc: 'Mayor Bro', title: 'Learn a Trade',
    /* v2.3.3525: RETIRED (server/src/data.js QUEST_RETIRED) -- the tour gives
       this errand and its tools to the men whose trades they are: the fish to
       Diego (fish_1), the axe to Woodworker Bro (wood_1), the pickaxe and the
       ore to Blacksmith Bro (smith_1).  Never offered again (getNpcQuest);
       one a save already holds stays on its list and can be handed in. */
    retired: true,
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    desc: 'Cook 2 fish and bring them to Mayor Bro.',
    check: function (rpg) {
      var inv = rpg.inventory || {};
      var n = 0;
      for (var k in inv) if (k.indexOf('cooked_fish_') === 0) n += inv[k] || 0;
      return n >= 2;
    },
    /* ═══ v2.3.2820: THE STEPS, SPELLED OUT ═══
       Owner: "a lot of people get stuck on the quest for cooking 2 fish.  It
       doesn't specify that you need to cut a tree from a zone, tap on the log
       to light fire, need to have a fish in your inventory, tap on the fire,
       cook it, then bring mayor bro 2 of those."
       One line of objective hid FIVE actions, two of them taps on things no
       other quest teaches (a log in the bag lights a fire; a fire in the world
       is what you cook at).  So the quest carries its own checklist, each step
       read off live state (questSteps below) -- the Quests panel ticks them
       off, and QuestStepNudge says the next one out loud as each is done.
       A step counts as done while ITS OWN fact holds or the whole quest does,
       so cooking the first fish, which spends the fire, does not un-tick the
       log and the fish for the second: the first step not done is always the
       honest next thing to do. */
    /* v2.3.3525: the fish, log and fire steps are needed AGAIN for the
       second fish (questSteps' `stepsRedo`, life_1's own rule until now) */
    stepsRedo: { upTo: 2, until: 4 },
    steps: [
      /* v2.3.3012: `node`, the kind of node the step is done at -- the
         Wheel's gold road leads to the nearest (questRoute.js) */
      { label: 'Catch a fish at a fishing spot in any zone', node: 'fishSpot',
        done: function (inv) { return questInvCount(inv, 'fish_') > 0; } },
      { label: 'Chop a tree in any zone to get a log', node: 'tree',
        done: function (inv, S) { return questInvCount(inv, 'wood_') > 0 || questFireLit(S); } },
      { label: 'Open your Bag and tap the log to light a campfire',
        done: function (inv, S) { return questFireLit(S); } },
      { label: 'Stand by the fire and tap it to cook your fish',
        done: function (inv) { return questInvCount(inv, 'cooked_fish_') > 0; } },
      { label: 'Cook 2 fish in total (fires burn out — light another if needed)',
        done: function (inv) { return questInvCount(inv, 'cooked_fish_') >= 2; } },
      { label: 'Bring the 2 cooked fish to Mayor Bro in town',
        done: function () { return false; } },
    ],
    reward: { gold: 60, xp: 28, item: 'Pickaxe' },
    next: 'life_2',
    /* No axe or pickaxe art exists in /icons/items, so those two go
       unillustrated rather than borrowing a picture of something else. */
    gives: [{ when: 'accept', icon: '/icons/items/fishing-pole.webp', label: 'Fishing Pole' }],
    dialogue: {
      start: "Take the axe and the pole — nobody's cutting or casting without them.\n\n"
        + '🎣 Catch a fish and 🪓 chop a tree — any zone has both.\n'
        + '🔥 Tap the log in your Bag to light a fire, then tap the fire to cook.\n'
        + 'Two cooked fish, back to me.',
      progress: 'Two cooked fish. Raw ones do not count — find a fire.',
      complete: "That's a trade. Here — a pickaxe. The rocks are yours now.",
    },
  },
  life_2: {
    id: 'life_2', npc: 'Mayor Bro', title: 'Rock Bottom',
    retired: true,   /* v2.3.3525: see life_1 */
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    node: 'oreVein',   /* v2.3.3012: the Wheel's gold road leads to the nearest vein (questRoute.js) */
    desc: 'Bring 5 Ore to Mayor Bro.',
    check: function (rpg) {
      var inv = rpg.inventory || {};
      var n = 0;
      for (var k in inv) if (k.indexOf('ore_') === 0) n += inv[k] || 0;
      return n >= 5;
    },
    /* v2.3.1704 (owner: "Prospectors vest and prospectors greaves are the wrong
       description of quest awards for iron torso and iron legs for mining
       quest.  Also the legs were an earlier reward already so it would just be
       torso").  Mirrors server/src/data.js life_2 — see the long note there for
       WHY (tut_4 already pays "Iron Greaves", so this was a second identical
       pair of legs, under a "Prospector's" family that matched nothing else).
       Every string a player can read about this reward changes together: the
       reward line, the thumbnail row, and the giver's own words.  The
       thumbnail is DISPLAY ONLY — mirror-audit.test.mjs asserts a
       when:'complete' chip really has a server-side reward.item behind it, so
       a one-sided edit here fails loudly instead of promising armour nobody
       will hand over. */
    reward: { gold: 200, xp: 70, item: 'Copper Torso' }, /* v2.3.1758: copper is tier one */
    next: null,
    gives: [
      { when: 'complete', icon: '/icons/items/chest-plate-copper.webp', label: 'Copper Torso' },
    ],
    dialogue: {
      start: 'Ore next. Five lumps, any kind — the rocks in every zone will do.',
      progress: 'Five ore. Swing the pickaxe.',
      complete: "Copper for the chest, to go with the greaves you already earned. That's real armor — it'll take the edge off a hit, not just pad your health. Iron comes later.",
    },
  },

  /* ═══ v2.3.3525: THE TOUR -- THE MAYOR FIRST, THEN THE WHOLE TOWN ═══
     The owner, a week before an exposé where reviewers give each game 20-30
     minutes: "my quest line is almost exclusively going to 4 zones to kill
     monsters and bring their remains back to mayor bro ... Mayor bro would
     hand off the quest to the next person etc."  The first cut was one line
     handed from giver to giver; then the owner: "Maybe mayor bro is the only
     quest available for the first quest then after completing that other NPCs
     begin having quest icons appear above their head".  So:
       tut_1 Mayor Bro (slimes) -- the only quest a new player is offered;
       then, at once, SIX townsfolk (`after: 'tut_1'`): farm_1 Farmer Bro
       (plant), smith_1 Blacksmith Bro (ore for bars), wood_1 Woodworker Bro
       (logs for hardened pine), fish_1 Diego (cook fish), race_1 Lil Bro
       (the race), beast_1 Beastmaster Bro (make traps);
       each giver's own next step after his first: smith_2 (forge), wood_2
       (a bow or staff and the softwood swap), beast_2 (spring the traps),
       and farm_2 (Zoom Juice) -- which waits for Diego's fish_1 too, where
       you learn to cook, so the carrots have grown by then;
       tut_2 Mayor Bro (the burrowing snowmen) once the whole town is done --
       v2.3.3533: once Blacksmith Bro's ore (smith_1) and Diego's fish (fish_1)
       are in, the rest of the town after (the owner: "SIMPLICITY and
       INTELLIGIBILITY"; ten quests and a six-minute carrot stood between a
       reviewer and the snowmen).
     QUEST_TOUR (beside getNpcQuest) is the order the gold road suggests them
     in, one giver at a time; nothing makes a player follow it.  The server's
     QUEST_REWARDS (server/src/data.js) is the authority and says the same,
     `after` included (mirror-audit §5).  Here:
       `after`  STOP a giver's line until that quest -- or every quest of a
                list -- is handed in (getNpcQuest, questAfterMet);
       `next`   only within a giver's own line: it opens his next step at
                the hand-in (and the worker's the same);
       `tour`   a step of the tour: the gold road leads to its giver while it
                is the first step of QUEST_TOUR on offer (game/questRoute.js
                tourOffer), as it leads to the Mayor for a new player;
       `opens`  the plot whose window the giver's "how's it going" line
                opens with a button (he stands at its steps): the forge, the
                bench, the Feed & Seed -- game/tour.js;
       `need.progress`  "(2/3)" from what the worker counted (questProgress).
     No combat XP on any of these (the worker's xp 0): they pay in the
     trade's own XP as you do them, so a hand-in is the AUTO REWARD
     (QuestPanel) -- except wood_2's, which asks which weapon you swap.
     docs/specs/demo-quest-line.md. */
  farm_1: {
    id: 'farm_1', npc: 'Farmer Bro', title: 'Carrot Comeback',
    after: 'tut_1', tour: true, opens: 'feedseed',
    desc: 'Plant and water 3 carrots on your farm.',
    check: function (rpg) { return questProgress(rpg, 'farm_1') >= 3; },
    need: { progress: true, n: 3 },
    steps: [
      /* v2.3.3525: each step's way (game/questWays.js): the Feed & Seed's
         door, whose Visit Your Farm takes you there -- on the farm no door
         draws a road, and the beds say their next step themselves */
      { label: 'Open the Feed & Seed and tap Visit Your Farm', way: 'door:feedseed',
        done: function (inv, S) { return !!(S && S.currentZone === 'farm_home') || questProgress(S && S.rpg, 'farm_1') > 0; } },
      { label: 'Dig a bed, plant a carrot seed, then water it', way: 'door:feedseed',
        done: function (inv, S) { return questProgress(S && S.rpg, 'farm_1') >= 1; } },
      { label: 'Water 3 planted carrots in all', way: 'door:feedseed',
        done: function (inv, S) { return questProgress(S && S.rpg, 'farm_1') >= 3; } },
      { label: 'Back to Farmer Bro at the Feed & Seed',
        done: function () { return false; } },
    ],
    reward: { gold: 40, xp: 0 },
    next: null,   /* v2.3.3525: farm_2 waits for Diego's fish_1 too (its `after`) */
    gives: [
      { when: 'accept', icon: '/icons/items/seed-carrot.webp', label: '3 Carrot Seeds' },
      /* v2.3.7005: + the shovel the worker grants since v2.3.7003 (server data.js farm_1 grantOnAccept, `max: 1`; card FRM) */
      { when: 'accept', icon: '/icons/items/compost.webp', label: '3 Compost' }, { when: 'accept', icon: '/ui/controls/farm-dig.webp', label: 'A Shovel' },
    ],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "Hi, I'm Farmer Bro! I grow the food for the whole town, but a slime ruined my carrots. Here are 3 carrot seeds, 3 compost and a shovel. Open my shop, the Feed & Seed, and tap Visit Your Farm. Then dig, plant and water 3 beds. Watered carrots grow in about six minutes.",
      progress: "Plant and water 3 carrots on your farm. To get there, open the Feed & Seed and tap Visit Your Farm. Then come back to me.",
      /* v2.3.3533: true whether or not Diego's fish_1 is in yet */
      /* v2.3.3924: farming comes before the snowmen now (tut_2's `after`),
         so his hand-in sends you back to the Mayor -- said plainly, one
         friendly sentence and then the next step (the owner's lane G) */
      complete: "Three carrots, planted and watered. Thank you, friend! They take a few minutes to grow, so come back later and I'll show you what to make with them. Next, go see Mayor Bro at the Town Hall. He has a job for you.",
    },
  },
  /* v2.3.4303 (owner): two copper ore, not five (server/src/data.js smith_1); the five bars stay, smith_2's forging costs five */
  smith_1: {
    id: 'smith_1', npc: 'Blacksmith Bro', title: 'Heavy Metal',
    after: 'tut_1', tour: true,
    anyZone: true,   /* the copper is out on the grass (questRoute.js leads to the nearest vein) */
    desc: 'Bring 2 Copper Ore to Blacksmith Bro.',
    check: function (rpg) { return ((rpg.inventory || {}).ore_copper_ore || 0) >= 2; },
    need: { key: 'ore_copper_ore', n: 2 },
    steps: [
      { label: 'Mine copper at the orange rocks outside town', node: 'oreVein',
        done: function (inv) { return (Number(inv.ore_copper_ore) || 0) >= 1; } },
      { label: 'Mine 2 Copper Ore in all', node: 'oreVein',
        done: function (inv) { return (Number(inv.ore_copper_ore) || 0) >= 2; } },
      { label: 'Back to Blacksmith Bro at the forge',
        done: function () { return false; } },
    ],
    reward: { gold: 20, xp: 0, item: '5 Copper Bars' },
    next: 'smith_2',
    gives: [
      { when: 'accept', icon: '/icons/items/mining-pickaxe.webp', label: 'Pickaxe' },
      { when: 'complete', icon: '/icons/items/bar-copper.webp', label: '5 Copper Bars' },
    ],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note; one ore a bar now (smelting.js) */
      start: "Hey, I'm Blacksmith Bro! I love lifting weights almost as much as I love making armor. Here's a pickaxe. Mine 2 Copper Ore from the orange rocks outside town and bring it to me, and I'll turn it into 5 Copper Bars.",
      progress: "I still need 2 Copper Ore. Mine the orange rocks outside town with your pickaxe, then bring the ore to me at the forge.",
      complete: "Great work! Here are your 5 Copper Bars, a few extra for the forge. Now let's make something with them at my forge.",
    },
  },
  smith_2: {
    id: 'smith_2', npc: 'Blacksmith Bro', title: 'Some Assembly Required',
    after: 'smith_1', tour: true, opens: 'blacksmith',
    way: 'door:blacksmith',   /* v2.3.3525: forged at the forge (game/questWays.js) */
    desc: 'Forge a greatsword, a chest plate or greaves at the forge.',   /* v2.3.3525: greatswords only since v2.3.3524 */
    check: function (rpg) { return questProgress(rpg, 'smith_2') >= 1; },
    reward: { gold: 60, xp: 0 },
    next: null,
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "Now let's get you some real gear. Use my forge to make a greatsword, a chest plate or greaves. Each one takes 5 Copper Bars, and you have exactly 5.",
      progress: "Use my forge to make one thing: a greatsword, a chest plate or greaves. Then come back and talk to me.",
      complete: "Looking strong! You made your first piece of gear. Next, go see Diego at the General Store. He has a job for you.",
    },
  },
  wood_1: {
    id: 'wood_1', npc: 'Woodworker Bro', title: 'Knock on Wood',
    after: 'tut_1', tour: true,
    anyZone: true,   /* the pines are out on the grass (questRoute.js leads to the nearest tree) */
    desc: 'Bring 5 Pine Logs to Woodworker Bro.',
    check: function (rpg) { return ((rpg.inventory || {}).wood_pine_log || 0) >= 5; },
    need: { key: 'wood_pine_log', n: 5 },
    steps: [
      { label: 'Chop a pine tree outside town', node: 'tree',
        done: function (inv) { return (Number(inv.wood_pine_log) || 0) >= 1; } },
      { label: 'Chop 5 Pine Logs in all', node: 'tree',
        done: function (inv) { return (Number(inv.wood_pine_log) || 0) >= 5; } },
      { label: 'Back to Woodworker Bro at the Woodworker',
        done: function () { return false; } },
    ],
    reward: { gold: 20, xp: 0, item: '5 Hardened Pine' },
    next: 'wood_2',
    gives: [
      { when: 'accept', icon: '/icons/items/woodcutting-axe.webp', label: 'Woodcutting Axe' },
      { when: 'complete', icon: '/icons/items/hardened-pine.webp', label: '5 Hardened Pine' },
    ],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "Hi, I'm Woodworker Bro! I study wood all day, and pine is my favorite. Here's an axe. Chop 5 Pine Logs from the trees outside town and bring them to me, and I'll make them into 5 Hardened Pine.",
      progress: "I still need 5 Pine Logs. Chop the pine trees outside town with your axe, then bring the logs to me at the Woodworker.",
      complete: "Thank you! Here are 5 Hardened Pine. Hardened wood is stronger, so it makes better weapons. Now let's use it at my bench.",
    },
  },
  wood_2: {
    id: 'wood_2', npc: 'Woodworker Bro', title: 'Branching Out',
    after: 'wood_1', tour: true, opens: 'woodworker',
    way: 'door:woodworker',   /* v2.3.3525: made at his bench (game/questWays.js) */
    desc: 'Make a bow or a staff at the Woodworker, then swap him a pine one for softwood.',
    check: function (rpg) { return questProgress(rpg, 'wood_2') >= 1; },
    /* the hand-in's trade (the worker's `trade`, quests.js _questTradePick):
       QuestPanel asks which of these the player swaps */
    trade: { from: 'pine', to: 'softwood', types: ['bow', 'staff'] },
    reward: { gold: 60, xp: 0, item: 'A Softwood Bow or Staff' },
    next: null,
    gives: [
      { when: 'complete', icon: '/icons/items/bow.webp', label: 'Softwood Bow' },
      { when: 'complete', icon: '/icons/items/staff.webp', label: 'or Softwood Staff' },
    ],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "Use my bench to make a Pine Bow or a Pine Staff with your 5 Hardened Pine. Then bring it to me, and I'll trade you a better Softwood one for it. I like to study what new makers build.",
      progress: "Make a Pine Bow or a Pine Staff at my bench, then bring it to me. I'll trade you a Softwood one for it.",
      complete: "Thank you! I'll study your pine weapon, and here's your new Softwood one. Next, go see Farmer Bro at the Feed & Seed. Your carrots should be ready to pick.",
    },
  },
  fish_1: {
    id: 'fish_1', npc: 'Diego', title: 'Something Fishy',
    after: 'tut_1', tour: true,
    anyZone: true,   /* out in the field: fish, then a log for the fire */
    desc: 'Cook 2 fish and bring them to Diego.',
    check: function (rpg) { return questInvCount(rpg.inventory, 'cooked_fish_') >= 2; },
    /* life_1's steps, which taught this before (v2.3.2820): the fish, a log,
       the fire from the Bag, the cook -- the first three needed again for
       the second fish */
    stepsRedo: { upTo: 2, until: 4 },
    steps: [
      { label: 'Catch a fish at a fishing spot', node: 'fishSpot',
        done: function (inv) { return questInvCount(inv, 'fish_') > 0; } },
      /* v2.3.3525: he hands you two logs (the town opens all at once, so
         the Woodworker's axe may not be yours yet) -- a tree only once
         they are burnt */
      { label: 'Get a log for the fire (Diego gave you two, or chop a tree)', node: 'tree',
        done: function (inv, S) { return questInvCount(inv, 'wood_') > 0 || questFireLit(S); } },
      { label: 'Open your Bag and tap the log to light a campfire',
        done: function (inv, S) { return questFireLit(S); } },
      { label: 'Stand by the fire and tap it to cook your fish',
        done: function (inv) { return questInvCount(inv, 'cooked_fish_') > 0; } },
      { label: 'Cook 2 fish in all (light another fire if it burns out)',
        done: function (inv) { return questInvCount(inv, 'cooked_fish_') >= 2; } },
      { label: 'Bring the 2 cooked fish to Diego at the General Store',
        done: function () { return false; } },
    ],
    reward: { gold: 40, xp: 0, item: '10 Cooked Clownfish' },
    next: null,   /* v2.3.3525: the Farmer's farm_2 names this in its `after` */
    gives: [
      { when: 'accept', icon: '/icons/items/fishing-pole.webp', label: 'Fishing Pole' },
      { when: 'accept', icon: '/icons/items/wood-log.webp', label: '2 Pine Logs' },
      { when: 'complete', icon: '/icons/items/cooked-clownfish.webp', label: '10 Cooked Clownfish' },
    ],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* ═══ v2.3.3924: DIEGO SAYS IT PLAINLY ═══
         The owner: "Diego quest line ... his dialog also doesn't make much
         sense either."  Who he is in one friendly sentence, then exactly what
         to do: the fish, the fire (a log tapped in the Bag), the cook, back
         to him.  "A fishing spot", as the steps say, not "the pond": the
         Wheel's town has none (plan.js), and a spot has no pond picture. */
      start: "Hi, I'm Diego! I run the General Store, and I'm writing a cookbook, but I've never cooked a fish. Here's a fishing rod and 2 pine logs. Catch 2 fish at a fishing spot, cook them on a campfire, and bring them to me. To light a campfire, tap a log in your Bag.",
      progress: "I still need 2 cooked fish, amigo. Catch 2 fish at a fishing spot, tap a log in your Bag to light a campfire, then tap the fire to cook them. Bring both to me.",
      /* v2.3.3533: the road leads to the Mayor's snowmen next */
      /* v2.3.3924: to Farmer Bro's carrots next (farming before the snowmen) */
      complete: "Two cooked fish, perfect! My cookbook finally has its first page. Here are 10 Cooked Clownfish: eat one from your Bag when you're hurt. Next, go see Farmer Bro at the Feed & Seed. He needs help with his crops.",
    },
  },
  farm_2: {
    id: 'farm_2', npc: 'Farmer Bro', title: 'Zoom Juice',
    /* v2.3.3525: after his own carrots AND Diego's fish_1 -- you have
       learned to cook, and the carrots have had time to grow */
    after: ['farm_1', 'fish_1'], tour: true, opens: 'feedseed',
    desc: 'Pick 3 carrots and cook Zoom Juice at the Cookhouse.',
    check: function (rpg) { return questProgress(rpg, 'farm_2') >= 1; },
    steps: [
      { label: 'Visit your farm and pick 3 ripe carrots', way: 'door:feedseed',
        done: function (inv) { return (Number(inv.crop_carrot) || 0) >= 3; } },
      /* v2.3.3525: cooked at the Cookhouse, not at its giver's: its way */
      { label: 'Cook Zoom Juice at the Cookhouse (3 carrots)', way: 'door:cookhouse',
        done: function (inv, S) { return questProgress(S && S.rpg, 'farm_2') >= 1; } },
      { label: 'Back to Farmer Bro at the Feed & Seed',
        done: function () { return false; } },
    ],
    reward: { gold: 60, xp: 0 },
    next: null,
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "Your carrots should be grown now! Visit your farm and pick all 3 carrots, then cook them into Zoom Juice at the Cookhouse. Zoom Juice makes you run 25% faster for 5 minutes.",
      progress: "Pick 3 carrots on your farm, then cook them into Zoom Juice at the Cookhouse. Then come back to me.",
      complete: "You made Zoom Juice! Drink it from your Bag right before you race Lil Bro, and it will help you win. Lil Bro is waiting for you on the town square.",
    },
  },
  race_1: {
    id: 'race_1', npc: 'Lil Bro', title: 'Race Day',
    after: 'tut_1', tour: true,
    /* the worker judges the race (server/src/race.js); his Race! button is
       game/race.js's, on his "how's it going" line */
    race: true,
    /* v2.3.3525: to Lil Bro while it runs, his Race! on his line; racing,
       the road is the race's own next flag (questRoute.js raceRoutePoint) */
    way: 'giver',
    desc: 'Beat Lil Bro round the town square: touch all 4 corner flags and get back first.',
    check: function (rpg) { return questProgress(rpg, 'race_1') >= 1; },
    reward: { gold: 50, xp: 0 },
    next: null,
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "Hi, I'm Lil Bro, and I'm the fastest kid in BroTown! Race me around the town square, and if you win, you get 50 gold. Touch all 4 corner flags, then get back here before me. Tip: sprint the whole way.",
      /* v2.3.3583: a getter -- once he has beaten you he says so and dares
         you again (lilBroRaceLine, below; the races lost: data/raceTally.js) */
      get progress() { return lilBroRaceLine(raceLosses()); },
      complete: "You beat me! Okay, you really are fast. Here's your 50 gold. Next, go see Beastmaster Bro by the Woodworker. He catches monsters with box traps.",
    },
  },

  /* ═══ v2.3.3121: BEASTMASTER BRO — the trapping line ═══
     docs/PET-TRAPPING-PLAN.md, Phase 2: "A Beastmaster beside the Woodworker
     with a short quest line the server checks: make traps, arm traps, reach
     Trapping 6" -- and "A `catch` quest goal".  He stands east of the
     Woodworker's steps in the Wheel's Brotown (gameDisplay.js NPC_DATA,
     wheelBuildingDoors.js WHEEL_TOWNSFOLK).

     EVERY STEP IS THE SERVER'S (server/src/data.js QUEST_REWARDS beast_1..4):
     traps made (`traps_made`, counted by trapping.js make_traps), traps sprung
     (`trap_roll`, one a roll at a kill), the Trapping level (`skill`, read at
     the hand-in) and a catch (`catch`).  The counters come back in
     `_questKills` like a kill quest's; `check` reads them, as mayor_2's does.
     No combat XP (`xp: 0`): what they pay is gold and box traps -- the
     Trapping XP is in the doing -- so a hand-in needs no Melee/Bow/Magic
     choice and is the auto reward (QuestPanel).

     `after: 'tut_1'` (getNpcQuest): his line waits until the Mayor's first
     quest is handed in, so a new player's first steps stay the Mayor's.
     v2.3.3525: beast_1 and beast_2 are steps of the TOUR now, offered with
     the rest of the town once the Mayor's first quest is in, and beast_3
     waits for the tour's finale, tut_2 -- the tour's header, above farm_1. */
  /* ═══ v2.3.3522: EVERY STEP HAS A WAY ═══
     The owner, playtesting: "I tapped track quest in quest menu but no golden
     stars were in minimap (I had two active quests - one from beast master
     and the other from mayor bro)."  None of this line, nor mayor_1..3
     below, led anywhere until handed in.  `way` (a quest's, or a step's) is
     where the Wheel's gold road and the minimap's star lead
     (game/questWays.js): 'door:<plot>' a building's door, 'monsters' where
     the nearest land's monsters begin, 'visit' a building not yet visited.
     server/test/quest-route.test.mjs holds every live quest to having one at
     every step but a few done anywhere (life_1's fire and cooking). */
  beast_1: {
    id: 'beast_1', npc: 'Beastmaster Bro', title: 'Box Traps',
    /* v2.3.3525: a step of the tour now, offered with the rest of the town
       (`after`), and the Woodworker's bench is right beside him (`opens`) */
    after: 'tut_1', tour: true, opens: 'woodworker',
    way: 'door:woodworker',   /* v2.3.3522: the traps are made at the Woodworker */
    desc: 'Make 3 box traps at the Woodworker.',
    check: function (rpg) { return ((rpg._questKills && rpg._questKills.beast_1) || 0) >= 3; },
    need: { progress: true, n: 3 },
    reward: { gold: 40, xp: 0, item: '2 Box Traps' },
    next: 'beast_2',
    gives: [
      { when: 'accept', icon: '/icons/items/wood-log.webp', label: '3 Pine Logs' },
      { when: 'complete', icon: '/icons/items/trap-box.webp', label: '2 Box Traps' },
    ],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "Hi, I'm Beastmaster Bro. I catch wild monsters and keep them as pets. Take these 3 Pine Logs to the Woodworker's bench next to me, open the Traps tab, and make 3 Box Traps.",
      progress: "Make 3 Box Traps at the Woodworker's bench, on the Traps tab. Then come back to me.",
      complete: "Nice traps! Here are 2 more from me. Now let's go and catch something.",
    },
  },
  beast_2: {
    id: 'beast_2', npc: 'Beastmaster Bro', title: 'Set and Spring',
    /* v2.3.3525: three springs, not five; the Mayor's finale (tut_2) waits
       for this with the rest of the town */
    after: 'beast_1', tour: true,
    anyZone: true,
    desc: 'Spring 3 traps: target a monster out in the lands, tap TRAP, then kill it.',
    check: function (rpg) { return ((rpg._questKills && rpg._questKills.beast_2) || 0) >= 3; },
    need: { progress: true, n: 3 },
    /* the traps are needed again for each spring (life_1's rule, which
       applied to every quest until v2.3.3525) */
    stepsRedo: { upTo: 2, until: 4 },
    steps: [
      /* v2.3.3522: each step's `way` (the note above beast_1) */
      { label: 'Carry a box trap (the Woodworker makes them)', way: 'door:woodworker',
        done: function (inv) { return (Number(inv.trap_box) || 0) > 0; } },
      { label: 'Out in the lands, target a monster and tap TRAP', way: 'monsters',
        done: function (inv, S) { return !!(S && S._trap && S._trap.mark) || ((S && S.rpg && S.rpg._questKills && S.rpg._questKills.beast_2) || 0) > 0; } },
      { label: 'Kill it within 15 seconds: the trap springs', way: 'monsters',
        done: function (inv, S) { return ((S && S.rpg && S.rpg._questKills && S.rpg._questKills.beast_2) || 0) > 0; } },
      { label: 'Spring 3 traps in all', way: 'monsters',
        done: function (inv, S) { return ((S && S.rpg && S.rpg._questKills && S.rpg._questKills.beast_2) || 0) >= 3; } },
      { label: 'Back to Beastmaster Bro by the Woodworker',
        done: function () { return false; } },
    ],
    reward: { gold: 100, xp: 0, item: '5 Box Traps' },
    next: null,
    gives: [{ when: 'complete', icon: '/icons/items/trap-box.webp', label: '5 Box Traps' }],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "Time to use your traps. Out in the lands, target a monster and tap TRAP to put a box under it, then defeat it within 15 seconds. Do this 3 times. Most boxes break, and that's okay.",
      progress: "Spring 3 traps: target a monster, tap TRAP, then defeat it within 15 seconds. Then come back to me.",
      complete: "Three traps sprung, well done! Here are 5 more Box Traps. Talk to me again when you want to learn more about trapping.",
    },
  },
  beast_3: {
    id: 'beast_3', npc: 'Beastmaster Bro', title: "A Trapper's Eye",
    /* v2.3.3525: his own line again once the tour is done (the Mayor's tut_2,
       its finale) */
    after: 'tut_2',
    anyZone: true,
    way: 'monsters',   /* v2.3.3522: traps spring on monsters */
    desc: 'Reach Trapping level 6.',
    check: function (rpg) {
      var s = rpg.lifeSkills && rpg.lifeSkills.trapping;
      return Math.floor((s && Number(s.level)) || 1) >= 6;
    },
    reward: { gold: 250, xp: 0, item: '10 Box Traps' },
    next: 'beast_4',
    gives: [{ when: 'complete', icon: '/icons/items/trap-box.webp', label: '10 Box Traps' }],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "A trap can't hold a monster whose level is higher than your Trapping level. Get your Trapping to level 6 by springing traps on monsters. Every trap you spring counts, even the ones that break.",
      progress: "Get your Trapping to level 6. Keep springing traps on monsters, then come back to me.",
      complete: "Trapping level 6, great job! Now your traps work on monsters up to level 6. Here are 10 more Box Traps.",
    },
  },
  beast_4: {
    id: 'beast_4', npc: 'Beastmaster Bro', title: 'Your Own Beast',
    anyZone: true,
    way: 'monsters',   /* v2.3.3522: a pet is a monster trapped */
    desc: 'Catch a pet.',
    check: function (rpg) { return ((rpg._questKills && rpg._questKills.beast_4) || 0) >= 1; },
    reward: { gold: 500, xp: 0, item: '15 Box Traps' },
    next: null,
    gives: [{ when: 'complete', icon: '/icons/items/trap-box.webp', label: '15 Box Traps' }],
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "Now let's catch you a pet. Only about 1 box in 100 holds a monster, so you'll need patience. The TRAP button shows your chance. Keep trapping until a box holds one, then come back to me.",
      progress: "Keep trapping monsters until a box holds one. Every box you spring still gives you Trapping XP.",
      complete: "You caught a pet! It grows stronger as your Trapping level goes up. Here is 500 gold, and 15 Box Traps too.",
    },
  },

  /* ═══ MAYOR BRO — World Progression Gates ═══ */
  mayor_1: {
    id: 'mayor_1',
    npc: 'Mayor Bro',
    title: 'Welcome Home',
    /* v2.3.3550: RETIRED (server/src/data.js QUEST_RETIRED) -- the owner:
       "Retire the old welcome home quest."  Offered after tut_4, long after
       the tour has had you through every door, it asked for nothing new.
       Never offered again (getNpcQuest skips it, so the Mayor offers
       mayor_2 next); a save holding it active can still hand it in. */
    retired: true,
    desc: 'Visit 3 buildings in town.',
    way: 'visit',   /* v2.3.3522: the nearest building not yet visited (beast_1's note) */
    /* v2.3.1972: this quest needs a DOOR, and town has had none since
       TOWN_PROPS_ENABLED went false (worldProps.js, v2.3.1813).  Declared as
       data so questReachable can hide it while that is true and un-hide it the
       day the props come back — see the long note on questReachable for why an
       unfinishable quest here stopped the whole rest of his chain.  The quest
       is left otherwise INTACT (check, reward, dialogue, `next`), because the
       fix for it is content — restore the buildings, or give him an errand the
       world can pay out on — and neither is a call to make from here.
       v2.3.2087: THREE, not `true`.  The check below wants three DISTINCT
       buildings and this asked whether ONE door existed, so with the forge and
       the auction house live the quest was offered and could not be finished —
       which stopped mayor_2 and mayor_3 behind it and left `zone_exits`
       locked. The number it needs is the number it asks for. */
    needsDoor: 3,
    check: function check(rpg, S) {
      var _S$stats;
      return (((_S$stats = S.stats) === null || _S$stats === void 0 || (_S$stats = _S$stats.visitedBuildings) === null || _S$stats === void 0 ? void 0 : _S$stats.size) || 0) >= 3;
    },
    reward: {
      gold: 50,
      xp: 10
    },
    next: 'mayor_2',
    unlocks: 'zone_exits',
    dialogue: {
      start: 'Welcome! Visit three buildings to learn the town.',
      progress: 'Keep exploring!',
      complete: 'Zone exits are now open! The world awaits.'
    }
  },
  mayor_2: {
    id: 'mayor_2',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    way: 'monsters',   /* v2.3.3522: where the nearest land's monsters begin (beast_1's note) */
    npc: 'Mayor Bro',
    title: 'Into the Wild',
    desc: 'Kill 5 monsters in any zone.',
    need: { progress: true, n: 5 },   /* v2.3.3918: the card's "3/5" (the worker's count, quests.js) */
    check: function check(rpg, S) {
      var _rpg$_questKills;
      return (((_rpg$_questKills = rpg._questKills) === null || _rpg$_questKills === void 0 ? void 0 : _rpg$_questKills.mayor_2) || 0) >= 5;
    },
    reward: {
      gold: 100,
      xp: 28
    },
    next: 'mayor_3',
    unlocks: 'skill_cap_10',
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.4025: said plainly -- tut_1's v2.3.4025 note */
      start: "BroTown needs brave heroes, and you're one of the best. Defeat 5 monsters, any kind, in any land. Then come back and tell me.",
      progress: "Defeat 5 monsters, any kind, in any land. Then come back to me at the Town Hall.",
      /* v2.3.3570: the owner asked to reword this: the script said "Life Skills are officially uncapped past Lv10!", which no code does */
      complete: "Five monsters defeated, great job! I have one last job for you.",
    }
  },
  mayor_3: {
    id: 'mayor_3',
    npc: 'Mayor Bro',
    title: 'Dungeon Delver',
    /* v2.3.3540: the Goo Grotto, the starter dungeon, named -- the owner: "I
       value SIMPLICITY and INTELLIGIBILITY" */
    /* v2.3.3924: the level it is for, on the quest itself -- the owner: "For
       the clear dungeon quest from mayor bro put a [lvl 10+ recommended] and
       direct players to other quests around town, starting with the
       woodworker quest" (its lines below; questRoute.js tourOffer leads the
       road there below that level: `recLevel`) */
    desc: 'Clear any dungeon. The nearest is the Goo Grotto, off the West Road. [Lv ' + GROTTO_REC_LEVEL + '+ recommended]',
    recLevel: GROTTO_REC_LEVEL,
    /* v2.3.3522: the Land Office's door -- your farm, and its Dungeon Workshop,
       are behind it (beast_1's note).  v2.3.3540: the Goo Grotto's mouth, the
       starter dungeon (game/questWays.js 'dungeon:<land>'), half a minute's
       walk from town -- and a clear there COUNTS: the worker records every
       clear in lifeSkills.dungeonClears (dungeon.js _dungeonComplete), which
       this quest's check reads and only the old phone-run dungeons wrote */
    way: 'dungeon:verdant',
    /* v2.3.1972: there is no way into a dungeon.  The depth-tier entrance has
       been hard off since v2.3.54 (`if (false && tile === 10)` in
       zoneTransitions.js — "the depth-tier dungeons aren't ready for play
       yet"), and the custom-dungeon workshop that replaced it stands in
       farm_home, which is reached only through the town Farm building's panel
       (FarmPanel's "visit your farm"; the World View has no farm trail-head).
       So the door this quest actually needs is the FARM's — named rather than
       asking "is there any door", because the four town props that exist are
       the forge, the bank, the enchanter and the auction house, and turning
       the props back on would otherwise un-hide this quest while the farm
       stayed shut.  NOTE if that door ever ships: the tile-10 half is still
       `false` and does not have to be re-enabled — the workshop route is a
       complete path on its own (workshop -> DungeonCreatorPanel -> Play ->
       dungeon_start -> dungeonWaves writes lifeSkills.dungeonClears). */
    needsDoor: 'farm',
    check: function check(rpg) {
      var _rpg$lifeSkills4;
      /* v2.3.4641: a clear the record holds as TRUE, as the worker counts it
         (quests.js _dungeonClearCount) -- this counted every key, so a map
         holding a dungeon as not-cleared offered a Claim the worker refused
         (quest-check-drift.test) */
      var _dc = ((_rpg$lifeSkills4 = rpg.lifeSkills) === null || _rpg$lifeSkills4 === void 0 ? void 0 : _rpg$lifeSkills4.dungeonClears) || {};
      return Object.keys(_dc).some(function (k) { return _dc[k] === true; });
    },
    reward: {
      gold: 300,
      xp: 70
    },
    next: null,
    unlocks: 'skill_cap_50',
    dialogue: {
      /* v2.3.3575: the owner's satire pass replaces v2.3.3570's script; the Life Skills lines stay reworded (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3570: the owner's rewrite -- each townsperson a sharper stereotype, every mechanic and number kept (docs/specs/npc-dialogue-v2.md) */
      /* v2.3.3924: "[Lv 10+ recommended]", and the town's quests first below
         it, starting with Woodworker Bro's (wood_1, the tour's next after
         the Mayor's snowmen) -- said plainly.  NOT on tut_1's hand-in: the
         owner had the Grotto's level sentence taken off there (v2.3.3869). */
      start: "You've made this town proud, so I saved my biggest job for last: clear a dungeon. [Lv " + GROTTO_REC_LEVEL + "+ recommended] The Goo Grotto is off the West Road in the Earth Forest. Not level " + GROTTO_REC_LEVEL + " yet? Do the town's quests first, starting with Woodworker Bro at the Woodworker.",
      progress: "Clear a dungeon, bro. [Lv " + GROTTO_REC_LEVEL + "+ recommended] The Goo Grotto is off the West Road in the Earth Forest. Not level " + GROTTO_REC_LEVEL + " yet? Do the town's quests first, starting with Woodworker Bro at the Woodworker.",
      /* v2.3.3570: reworded at the owner's ask, as mayor_2's: no life-skill cap exists to lift at Lv50 */
      complete: "You cleared a dungeon! That was the last job on my list. Thank you for everything you've done for BroTown. Keep exploring the world, and help the townsfolk whenever you can.",
    }
  },
  /* ═══ TRADER TIX — Economy Gates ═══ */
  trader_1: {
    id: 'trader_1',
    npc: 'Trader Tix',
    title: 'First Purchase',
    desc: 'Buy any item from the Vendor.',
    check: function check(rpg) {
      var _rpg$_questFlags;
      return (_rpg$_questFlags = rpg._questFlags) === null || _rpg$_questFlags === void 0 ? void 0 : _rpg$_questFlags.boughtItem;
    },
    reward: {
      gold: 25,
      xp: 8
    },
    next: 'trader_2',
    unlocks: 'marketplace',
    dialogue: {
      start: 'Buy something from the Vendor!',
      progress: 'Visit the shop.',
      complete: 'Marketplace now open — trade with players!'
    }
  },
  trader_2: {
    id: 'trader_2',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Trader Tix',
    title: 'Gather and Prosper',
    desc: 'Harvest 3 gathering nodes.',
    check: function check(rpg) {
      var _rpg$_questKills2;
      return (((_rpg$_questKills2 = rpg._questKills) === null || _rpg$_questKills2 === void 0 ? void 0 : _rpg$_questKills2.trader_2) || 0) >= 3;
    },
    /* v2.3.4025: the count on its card, "(1/3)" -- what the worker counts
       for it (`gather`, gathering.js), as `check` reads: lane F's quest card
       (PR #1359) left this one to the quest's words, below */
    need: { progress: true, n: 3 },
    reward: {
      gold: 75,
      xp: 18
    },
    next: 'trader_3',
    unlocks: 'farming',
    dialogue: {
      start: 'Gather from 3 resource nodes.',
      /* v2.3.4025: names its count (quest-lines §5a), plainly */
      progress: 'Gather 3 times: chop a tree, mine a rock or catch a fish.',
      complete: 'Farm building unlocked! Grow your own ingredients.'
    }
  },
  trader_3: {
    id: 'trader_3',
    npc: 'Trader Tix',
    title: 'Farm to Table',
    desc: 'Plant and harvest a crop.',
    check: function check(rpg) {
      var _rpg$_questFlags2;
      return (_rpg$_questFlags2 = rpg._questFlags) === null || _rpg$_questFlags2 === void 0 ? void 0 : _rpg$_questFlags2.harvestedCrop;
    },
    reward: {
      gold: 150,
      xp: 35
    },
    next: null,
    unlocks: 'cooking_buffs',
    dialogue: {
      start: 'Plant a seed and harvest it!',
      progress: 'Visit the Farm building.',
      complete: 'Herb buff recipes unlocked at the Kitchen!'
    }
  },
  /* ═══ ENCHANTRESS — Element/Enchanting Gates ═══ */
  enchant_1: {
    id: 'enchant_1',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Enchantress',
    title: 'First Spark',
    desc: 'Trigger an elemental collision.',
    check: function check(rpg, S) {
      return discoveredCollisions.size > 0;
    },
    reward: {
      gold: 50,
      xp: 15
    },
    next: 'enchant_2',
    unlocks: 'enchanting',
    dialogue: {
      start: 'Two elements on one enemy — make them collide!',
      progress: 'Auto-attack applies one element, swipe the other.',
      complete: 'Enchanter building now open!'
    }
  },
  enchant_2: {
    id: 'enchant_2',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Enchantress',
    title: 'Elemental Scholar',
    desc: 'Discover 5 different collisions.',
    check: function check() {
      return discoveredCollisions.size >= 5;
    },
    reward: {
      gold: 200,
      xp: 53
    },
    next: 'enchant_3',
    unlocks: 'gem_cutting',
    dialogue: {
      start: '36 collisions exist. Find 5.',
      progress: 'Try different element weapons.',
      complete: 'Gem Cutter building now open!'
    }
  },
  enchant_3: {
    id: 'enchant_3',
    npc: 'Enchantress',
    title: 'Master Enchanter',
    desc: 'Enchant a weapon at the Enchanter.',
    check: function check(rpg) {
      var _rpg$_questFlags3;
      return (_rpg$_questFlags3 = rpg._questFlags) === null || _rpg$_questFlags3 === void 0 ? void 0 : _rpg$_questFlags3.enchantedWeapon;
    },
    reward: {
      gold: 500,
      xp: 105
    },
    next: null,
    unlocks: 'amulet_shield_gems',
    dialogue: {
      start: 'Visit the Enchanter and add elements.',
      progress: 'Bring gold to the Enchanter.',
      complete: 'Amulet and shield gem slotting unlocked!'
    }
  },
  /* ═══ SCOUT — Zone Mechanic Gates ═══ */
  scout_1: {
    id: 'scout_1',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Scout',
    title: 'Zone Hopper',
    desc: 'Visit 3 different combat zones.',
    check: function check(rpg) {
      var _rpg$_questFlags4;
      return Object.keys(((_rpg$_questFlags4 = rpg._questFlags) === null || _rpg$_questFlags4 === void 0 ? void 0 : _rpg$_questFlags4.zonesVisited) || {}).length >= 3;
    },
    reward: {
      gold: 100,
      xp: 28
    },
    next: 'scout_2',
    unlocks: 'zone_mechanics',
    dialogue: {
      start: 'Each zone is unique. Explore at least 3!',
      progress: 'Use exits at the edge of town.',
      complete: 'Zone gadgets unlocked — sled, raft, torch!'
    }
  },
  scout_2: {
    id: 'scout_2',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Scout',
    title: 'Elemental Advantage',
    desc: 'Kill a monster using element effectiveness.',
    check: function check(rpg) {
      var _rpg$_questFlags5;
      return (_rpg$_questFlags5 = rpg._questFlags) === null || _rpg$_questFlags5 === void 0 ? void 0 : _rpg$_questFlags5.usedEffectiveness;
    },
    reward: {
      gold: 200,
      xp: 53
    },
    next: null,
    unlocks: 'deep_access',
    dialogue: {
      start: 'Use the effectiveness circle — 25% bonus damage.',
      progress: 'Flame > Frost > Storm > Stone...',
      complete: 'Deep and Abyss depths now accessible!'
    }
  },
  /* ═══ BLACKSMITH BRON — Crafting Gates ═══ */
  bron_1: {
    id: 'bron_1',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Blacksmith Bron',
    title: 'Raw Materials',
    desc: 'Mine 5 ore from any zone.',
    check: function check(rpg) {
      var inv = rpg.inventory || {};
      return Object.keys(inv).filter(function (k) {
        return k.startsWith('ore_');
      }).reduce(function (s, k) {
        return s + inv[k];
      }, 0) >= 5;
    },
    reward: {
      gold: 60,
      xp: 15
    },
    next: 'bron_2',
    unlocks: 'blacksmith',
    dialogue: {
      start: 'Mine 5 ore from combat zones.',
      progress: 'Look for rock veins.',
      complete: 'Blacksmith now open! Forge melee weapons.'
    }
  },
  bron_2: {
    id: 'bron_2',
    npc: 'Blacksmith Bron',
    title: 'First Forge',
    desc: 'Forge a weapon at the Blacksmith.',
    check: function check(rpg) {
      var _rpg$_questFlags6;
      return (_rpg$_questFlags6 = rpg._questFlags) === null || _rpg$_questFlags6 === void 0 ? void 0 : _rpg$_questFlags6.forgedWeapon;
    },
    reward: {
      gold: 120,
      xp: 28
    },
    next: 'bron_3',
    unlocks: 'woodworker_reforge',
    dialogue: {
      start: 'Bring ore to my workshop.',
      progress: 'Visit the Blacksmith.',
      complete: 'Woodworker + Reforging unlocked!'
    }
  },
  bron_3: {
    id: 'bron_3',
    npc: 'Blacksmith Bron',
    title: 'Woodcraft',
    desc: 'Craft a bow or staff at the Woodworker.',
    check: function check(rpg) {
      var _rpg$_questFlags7;
      return (_rpg$_questFlags7 = rpg._questFlags) === null || _rpg$_questFlags7 === void 0 ? void 0 : _rpg$_questFlags7.craftedWoodWeapon;
    },
    reward: {
      gold: 200,
      xp: 53
    },
    next: 'bron_4',
    unlocks: 'hardening',
    dialogue: {
      start: 'The Woodworker shapes bows and staves.',
      progress: 'Chop trees, then visit Woodworker.',
      complete: 'Hardening unlocked! Risk it for a second bonus.'
    }
  },
  bron_4: {
    id: 'bron_4',
    npc: 'Blacksmith Bron',
    title: 'Gem Setter',
    desc: 'Cut a gem and slot it into a weapon.',
    check: function check(rpg) {
      var _rpg$_questFlags8;
      return (_rpg$_questFlags8 = rpg._questFlags) === null || _rpg$_questFlags8 === void 0 ? void 0 : _rpg$_questFlags8.slottedGem;
    },
    reward: {
      gold: 400,
      xp: 88
    },
    next: null,
    unlocks: 'shield_craft_salvage',
    dialogue: {
      start: 'Cut a gem, slot it at the Enchanter.',
      progress: 'Gem Cutter then Enchanter.',
      complete: 'Shield crafting + Salvage Station unlocked!'
    }
  },
  /* ═══ HEALER LUNA — Survival Gates ═══ */
  luna_1: {
    id: 'luna_1',
    npc: 'Healer Luna',
    title: 'First Aid',
    desc: 'Cook a fish at the Kitchen.',
    check: function check(rpg) {
      var _rpg$_questFlags9;
      return (_rpg$_questFlags9 = rpg._questFlags) === null || _rpg$_questFlags9 === void 0 ? void 0 : _rpg$_questFlags9.cookedRecipe;
    },
    reward: {
      gold: 40,
      xp: 10
    },
    next: 'luna_2',
    unlocks: 'field_cooking',
    dialogue: {
      start: 'Cook a fish at the Kitchen!',
      progress: 'Catch fish, bring to Kitchen.',
      complete: 'Field cooking unlocked!'
    }
  },
  luna_2: {
    id: 'luna_2',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Healer Luna',
    title: 'Hold the Line',
    desc: 'Block 10 enemy attacks.',
    check: function check(rpg) {
      var _rpg$_questFlags0;
      return (((_rpg$_questFlags0 = rpg._questFlags) === null || _rpg$_questFlags0 === void 0 ? void 0 : _rpg$_questFlags0.blocksLanded) || 0) >= 10;
    },
    reward: {
      gold: 100,
      xp: 25
    },
    next: 'luna_3',
    unlocks: 'shield_equip',
    dialogue: {
      start: 'Block 10 attacks with your shield.',
      progress: 'Hold the shield button.',
      complete: 'Shield gear slot unlocked!'
    }
  },
  luna_3: {
    id: 'luna_3',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Healer Luna',
    title: 'Death and Taxes',
    desc: 'Die and recover scattered items.',
    check: function check(rpg) {
      var _rpg$_questFlags1;
      return (_rpg$_questFlags1 = rpg._questFlags) === null || _rpg$_questFlags1 === void 0 ? void 0 : _rpg$_questFlags1.recoveredDeathDrop;
    },
    reward: {
      gold: 250,
      xp: 63
    },
    next: null,
    unlocks: 'amulet_craft',
    dialogue: {
      start: 'Die and recover your items within 30s.',
      progress: 'Rush back to where you fell!',
      complete: 'Amulet crafting unlocked at the Blacksmith!'
    }
  },
  /* ═══ BEASTMASTER KAI — Pet Gates ═══ */
  kai_1: {
    id: 'kai_1',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Beastmaster Kai',
    title: 'The Weakened Prey',
    desc: 'Capture your first pet.',
    check: function check(rpg) {
      var _rpg$lifeSkills5;
      return (((_rpg$lifeSkills5 = rpg.lifeSkills) === null || _rpg$lifeSkills5 === void 0 || (_rpg$lifeSkills5 = _rpg$lifeSkills5.pets) === null || _rpg$lifeSkills5 === void 0 ? void 0 : _rpg$lifeSkills5.length) || 0) >= 1;
    },
    reward: {
      gold: 80,
      xp: 20
    },
    next: 'kai_2',
    unlocks: 'pet_combat',
    dialogue: {
      start: 'Weaken a monster below 20% HP, then trap it!',
      progress: 'Lock on and tap the trap.',
      complete: 'Pet combat unlocked! Your pet auto-attacks.'
    }
  },
  kai_2: {
    id: 'kai_2',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Beastmaster Kai',
    title: 'Growing Pack',
    desc: 'Capture 3 different pets.',
    check: function check(rpg) {
      var _rpg$lifeSkills6;
      return (((_rpg$lifeSkills6 = rpg.lifeSkills) === null || _rpg$lifeSkills6 === void 0 || (_rpg$lifeSkills6 = _rpg$lifeSkills6.pets) === null || _rpg$lifeSkills6 === void 0 ? void 0 : _rpg$lifeSkills6.length) || 0) >= 3;
    },
    reward: {
      gold: 200,
      xp: 43
    },
    next: 'kai_3',
    unlocks: 'pet_loot_upgrade',
    dialogue: {
      start: 'Catch 3 different pets!',
      progress: 'Try different zones.',
      complete: 'Pet loot radius doubled!'
    }
  },
  kai_3: {
    id: 'kai_3',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Beastmaster Kai',
    title: 'Pet Power',
    desc: 'Pet collects 20 loot drops.',
    check: function check(rpg) {
      var _rpg$_questFlags10;
      return (((_rpg$_questFlags10 = rpg._questFlags) === null || _rpg$_questFlags10 === void 0 ? void 0 : _rpg$_questFlags10.petLootCount) || 0) >= 20;
    },
    reward: {
      gold: 350,
      xp: 70
    },
    next: null,
    unlocks: 'trapping_cap_50',
    dialogue: {
      start: 'Let your pet collect 20 drops.',
      progress: 'Keep pet active while fighting.',
      complete: 'Trapping skill cap raised to Lv50!'
    }
  },
  /* ═══ VETERAN ASH — Combat Mastery Gates ═══ */
  ash_1: {
    id: 'ash_1',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Veteran Ash',
    title: 'Critical Moment',
    desc: 'Land 10 critical hits.',
    check: function check(rpg) {
      var _rpg$_questFlags11;
      return (((_rpg$_questFlags11 = rpg._questFlags) === null || _rpg$_questFlags11 === void 0 ? void 0 : _rpg$_questFlags11.critsLanded) || 0) >= 10;
    },
    reward: {
      gold: 100,
      xp: 28
    },
    next: 'ash_2',
    unlocks: 'reforge_expanded',
    dialogue: {
      start: 'Land 10 critical hits.',
      progress: 'Invest in Ferocity.',
      complete: 'Expanded reforge bonus pool!'
    }
  },
  ash_2: {
    id: 'ash_2',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Veteran Ash',
    title: 'Status Master',
    desc: 'Apply 5 different status effects.',
    check: function check(rpg) {
      var _rpg$_questFlags12;
      return Object.keys(((_rpg$_questFlags12 = rpg._questFlags) === null || _rpg$_questFlags12 === void 0 ? void 0 : _rpg$_questFlags12.statusesApplied) || {}).length >= 5;
    },
    reward: {
      gold: 250,
      xp: 63
    },
    next: 'ash_3',
    unlocks: 'skill_cap_100',
    dialogue: {
      start: 'Apply 5 different statuses.',
      progress: 'Use different element weapons.',
      complete: 'All life skill caps removed! Train to Lv100.'
    }
  },
  ash_3: {
    id: 'ash_3',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Veteran Ash',
    title: 'Collision Expert',
    desc: 'Discover 15 unique collisions.',
    check: function check() {
      return discoveredCollisions.size >= 15;
    },
    reward: {
      gold: 500,
      xp: 123
    },
    next: 'ash_4',
    unlocks: null,
    dialogue: {
      start: 'Find 15 of the 36 collisions.',
      progress: 'Experiment with every pair.',
      complete: '15 collisions mastered! True elemental warrior.'
    }
  },
  ash_4: {
    id: 'ash_4',
    anyZone: true,   /* v2.3.2128: out in the field, any zone will do */
    npc: 'Veteran Ash',
    title: 'Volatile Heart',
    desc: 'Trigger a Volatile weapon collision.',
    check: function check(rpg) {
      var _rpg$_questFlags13;
      return (_rpg$_questFlags13 = rpg._questFlags) === null || _rpg$_questFlags13 === void 0 ? void 0 : _rpg$_questFlags13.volatileCollision;
    },
    reward: {
      gold: 800,
      xp: 175
    },
    next: null,
    unlocks: null,
    dialogue: {
      start: 'Volatile weapons are unstable power. Use one.',
      progress: 'Equip a Volatile weapon and trigger a collision.',
      complete: 'Chaos refined into power. You\'ve mastered combat.'
    }
  }
};

/* Get the current active/available quest for an NPC */
/* Check if player has earned a specific quest unlock */
export function hasUnlock(rpg, unlockId) {
  if (!rpg || !rpg._quests) return false;
  for (var _i31 = 0, _Object$keys = Object.keys(QUEST_CHAINS); _i31 < _Object$keys.length; _i31++) {
    var qid = _Object$keys[_i31];
    var q = QUEST_CHAINS[qid];
    if (q.unlocks === unlockId && rpg._quests[qid] === QUEST_STATUS.turnedIn) return true;
  }
  return false;
}
/* ═══ v2.3.1773: DOES THIS NPC HAVE A QUEST CHAIN AT ALL? ═══
   getNpcQuest returns null for TWO different situations — "every quest of
   theirs is turned in" and "they have never had one" — and the marker code
   read both as the first, so the blacksmith (townsfolk, no chain) stood in
   the plaza wearing the green all-done tick as though you had cleared him
   out.  Distinguishing them needs the question this answers.
   Memoised because QUEST_CHAINS is a module constant: the answer cannot
   change at runtime, and this is called from the per-frame NPC loop. */
var _npcHasQuestCache = null;
export function npcHasQuestChain(npcName) {
  if (!npcName) return false;
  if (!_npcHasQuestCache) {
    _npcHasQuestCache = Object.create(null); /* id-keyed from data (CLAUDE.md) */
    for (var _qk in QUEST_CHAINS) {
      var _q = QUEST_CHAINS[_qk];
      if (_q && _q.npc) _npcHasQuestCache[_q.npc] = true;
    }
  }
  return !!_npcHasQuestCache[npcName];
}

/* ═══ v2.3.1914: ONE ANSWER TO "IS THIS OBJECTIVE DONE" ═══
 *
 * Owner: "After completing quest into the blue the quest reward doesn't pop up
 * by proximity to mayor bro. Same proximity turn in quest reward issue with
 * the next quest bro ascendant."
 *
 * It popped up. It just said the wrong thing. BroTown's proximity opener asks
 * check(S.rpg) — the LIVE rpg object — to decide whether a reward is claimable,
 * and opens the panel because it is. QuestPanel then asked check(rpgState) —
 * the React SNAPSHOT — to decide what to draw, and drew his progress line with
 * a Close button. Measured across all three later steps (mp-questchain): the
 * latch records ready=true in the same frame the panel renders "Six, from the
 * blue ones."
 *
 * The snapshot lags in-place S.rpg mutations — that is the documented
 * v2.3.1207 convention, and it is why InventoryPanel and StatScreenPanel both
 * read stateRef.current.rpg instead. Inventory arrives from player_state as an
 * in-place write, so "you picked up the sixth remnant" is exactly the kind of
 * change the snapshot has not seen yet.
 *
 * So the check gets ONE implementation that every caller shares, rather than
 * four hand-copies of `q.check(...)` that can disagree about which rpg they
 * mean. Wrapped, because check is quest-authored code running on live state
 * and some callers run it every frame; a throw must not take the render loop
 * down over a cosmetic readout.
 */
export function questObjectiveDone(quest, S, rpgFallback) {
  if (!quest || typeof quest.check !== 'function') return false;
  var rpg = (S && S.rpg) || rpgFallback || null;
  if (!rpg) return false;
  try { return !!quest.check(rpg, S); } catch (e) { return false; }
}

/* ═══ v2.3.3481: HOW MANY YOU HOLD ═══
 * The 2026-10-19 UI review: "Bring 4 Snowman Remnants", and nothing in the
 * game said how many were already in the bag -- not the quest log, not the
 * quest's page, not the pinned card.  A quest that names what it collects
 * (`need`: the bag key and the number, the same as its `check`) gets
 * " (2/4)" after its objective; any other quest gets nothing.  Pass the LIVE
 * rpg, as questObjectiveDone reads it, so the count and the green check never
 * disagree.  Never more than the number asked: at that point the quest is
 * ready, and a ready quest shows its objective alone. */
export function questCountText(quest, rpg) {
  var nd = quest && quest.need;
  if (!nd || !(nd.n > 0)) return '';
  var have;
  /* v2.3.3525: or what the WORKER counted for this quest (`progress`): beds
     watered, traps sprung -- the counters it sends back in _questKills */
  if (nd.progress) have = questProgress(rpg, quest.id);
  else if (nd.key) have = Number(((rpg && rpg.inventory) || {})[nd.key]) || 0;
  else return '';
  return ' (' + Math.max(0, Math.min(have, nd.n)) + '/' + nd.n + ')';
}
/* v2.3.3525: what the worker has counted toward a quest whose objective it
   counts (a farm act, a craft, a cook, a race, a trap...): its _questKills
   entry, sent back with the rest of the record */
export function questProgress(rpg, questId) {
  var k = rpg && rpg._questKills;
  return (k && Number(k[questId])) || 0;
}

/* ═══ v2.3.1972: A QUEST WHOSE TARGET IS NOT IN THE WORLD ═══
 *
 * questModel.js already refuses to show a quest whose GIVER left the world
 * (v2.3.1681, `giverExists`), on the reasoning that it "can never be accepted
 * OR turned in, so it has no business being displayed at all".  mayor_1
 * ("Visit 3 buildings in town") is the same fault one step further in: the
 * giver is standing right there, and the OBJECTIVE is what left.
 *
 * TOWN_PROPS_ENABLED is false (worldProps.js, v2.3.1813, owner: "you can just
 * keep the buildings and NPCS removed for now"), so propsForZone('town')
 * returns [], buildingPropNear finds no door, and BroTown's proximity scan
 * leaves S.nearBuilding null on every frame.  enterBuilding() is the ONLY
 * writer of S.stats.visitedBuildings and nothing can call it — so mayor_1's
 * `visitedBuildings.size >= 3` is false forever.
 *
 * WHY THAT WAS A DEAD END AND NOT MERELY A DEAD QUEST.  The log shows one
 * offer at a time (v2.3.1681, owner: "must finish one to begin another") and
 * getNpcQuest returns the FIRST incomplete quest in the chain.  mayor_1 sits
 * directly after life_2, so the moment a player finished the six-quest arc
 * the game handed them an errand it could never take back — and mayor_2 and
 * mayor_3, both of which ARE completable, were never offered again.
 * mp-questline's own closing assertion ("life_2: ...already offering his next
 * quest") was green because of it.  A gate whose key cannot be obtained is
 * not a gate, it is a wall (v2.3.1779, for the identical fault on the town
 * building doors themselves).
 *
 * mayor_3 IS THE SAME WALL ONE STEP FURTHER ON, which is why the field takes
 * a door NAME as well as `true`.  "Clear any dungeon" has exactly two
 * entrances and neither is open: the depth-tier tile-10 trigger has been hard
 * off since v2.3.54 (`if (false && tile === 10)`, zoneTransitions.js), and the
 * custom-dungeon workshop stands in farm_home, which a player reaches ONLY
 * through the town Farm building's panel.  So hiding mayor_1 on "is there any
 * door" and stopping there would have moved the dead end from the quest after
 * life_2 to the quest after mayor_2 and called it fixed — and worse, turning
 * the props back on would have un-hidden mayor_3 while the farm stayed
 * shut, because the four town props that exist are the forge, the bank, the
 * enchanter and the auction house.  There is no farm door in the table at all,
 * so mayor_3 names the one it needs.
 *
 * DERIVED, NOT HARDCODED, on purpose — same shape as LIVE_QUEST_GIVERS.  The
 * quest declares WHAT it needs (`needsDoor`) and this reads the same two
 * things the proximity scan reads (propsForZone + p.action), so the day a door
 * ships the quest comes back with it and nobody has to remember this function.
 * Memoised: both inputs are module constants, and this is called from the
 * per-frame NPC loop through getNpcQuest.  (v2.3.3029: and the zones closed by
 * setClosedDoorZones, which empties the memo.)
 */
var _doorCache = null;
var _doorCount = 0;
/* ═══ v2.3.3029: A DOOR YOU CANNOT WALK TO IS NOT A DOOR ═══
 * Owner, 2026-10-04: "there still a portal to the old town. Disable that."
 * With that marker gone (worldTrial.js, v2.3.3025) today's town is a stop on
 * the way into the Wheel, never a place you walk to -- so its forge, bank and
 * auction house are still in WORLD_PROPS, still placed, and out of reach.
 * Counted, they kept mayor_1 ("Visit 3 buildings in town") OFFERED to every
 * player the Wheel's Mayor Bro reached it with, an errand nothing in the world
 * can finish, and getNpcQuest stops at an active quest -- so mayor_2 and
 * mayor_3 behind it were never offered again: the very wall the guard above
 * was written for, put back by closing a road rather than removing a door.
 * worldTrial.js names the zones it closes (today's town, while the Wheel is
 * home and there is no way back), and their doors are not counted: mayor_1
 * hides itself, the Mayor offers mayor_2, and the day the Wheel's own
 * buildings get doors -- or the road comes back -- it is offered again.
 * (The worker takes any known quest from nothing; mayor_1 is no prerequisite
 * there.) */
var _closedDoorZones = null;
/** Zones whose doors cannot be reached this session (null: none). */
export function setClosedDoorZones(zones) {
  _closedDoorZones = zones && zones.length ? zones.slice() : null;
  _doorCache = null;
}
/* ═══ v2.3.3579: THE MAYOR POINTS AT THE GOO GROTTO, A PARTY'S JOB ═══
 * The owner: "Yes add mayors line pointing to grotto as a party challenge but
 * keep the wittiness of the new dialog."  Since v2.3.3573 the Grotto is level
 * 16 whoever comes in and its boss is sized for three (server wheeldungeon.js
 * WHEEL_DUNGEON.PARTY): a new player alone cannot clear it, and the slimes'
 * hand-in (tut_1 above) is where he first stands near it.  So the Mayor names
 * it there, in his satire-pass voice (docs/specs/npc-dialogue-v2.md), as the
 * one to come back to with friends -- one tap of its own, its level and party
 * read from the worker's own row, and only while the worker plays it so:
 * wsClient sets the row against caps.partydungeon (data/wheelDungeons.js
 * WHEEL_DUNGEON_PARTY.verdant); against an older worker, or with
 * `partydungeon: false`, the hand-in is as it was. */
var _grottoParty = null;
export function setGrottoParty(row) {
  _grottoParty = (row && row.level > 0 && row.size > 1) ? { level: row.level, size: row.size } : null;
}
/* v2.3.3608: the level the Grotto is FOR -- GROTTO_REC_LEVEL, declared above
   QUEST_CHAINS since v2.3.3924 (mayor_3's lines say it) */
/* ═══ v2.3.3583: LIL BRO, ONCE HE HAS BEATEN YOU ═══
 * The owner, 2026-10-23: "lil bro should also have dialog change to
 * acknowledge the race has been lost and to try again if you've lost already
 * (but said in his personality)".  His "how's it going" line (race_1's
 * `progress`, the one his Race! button sits on) by how many races he has won
 * off you this visit (data/raceTally.js, counted at the worker's race_end):
 * none is the owner's satire-pass line as it was; then a taunt and the dare
 * again, each still saying what to do (tap Race!, the 4 corner flags, back
 * to him) and what helps (sprinting, Farmer Bro's Zoom Juice: race_1's own
 * start line names both).
 * v2.3.4025: said plainly (the owner: "No cryptic jokes or anything that
 * could confuse someone"): he says he won, and how to try again -- tap
 * Race!, the 4 corner flags, sprinting and Zoom Juice -- with no slang. */
export function lilBroRaceLine(lost) {
  /* v2.3.3591: one tap each (the owner: "just one message"), still owning up */
  if (!(lost > 0)) return "Ready to race? Tap Race! Touch all 4 corner flags, then get back here before me. Sprint the whole way!";
  if (lost === 1) return "I won! Want a rematch? Tap Race! and touch all 4 corner flags, then get back here before me. Tip: sprint the whole way.";
  if (lost === 2) return "I won again! Tap Race! to try again. Farmer Bro's Zoom Juice makes you run faster, so drink some from your Bag first.";
  return "That's " + lost + " wins for me! Don't give up. Drink Zoom Juice from your Bag and sprint the whole way. Tap Race! to try again.";
}
/* v2.3.3869: no line asks for this any more -- tut_1's hand-in dropped the
   sentence (the owner: "Just remove that sentence").  Kept, with its row
   (setGrottoParty), for the owner to bring back. */
export function grottoPartyAside() {
  if (!_grottoParty) return '';
  /* v2.3.3591: a sentence at the end of the hand-in's one tap (it was a tap
     of its own between the warning and the bow and staff) */
  /* v2.3.3608: the level it is FOR, "level 10 and up" (it said its
     monsters' "level 16 inside") */
  return " The Goo Grotto is for level " + GROTTO_REC_LEVEL + " and up, so take "
    /* "2 or 3" held together (no-break spaces): it wrapped as "2 or / 3." */
    + (_grottoParty.size - 1) + "\u00a0or\u00a0" + _grottoParty.size + " friends. I'm out of eulogies.";
}
/* ═══ v2.3.3032: THE WHEEL'S BUILDINGS HAVE DOORS ═══
 * Owner, 2026-10-04: "Push to main. Then after that add doors."  The Wheel's
 * Brotown now opens the forge, the bank, the farm and the rest
 * (src/data/wheelBuildingDoors.js, game/wheelTownDoors.js), so while the
 * Wheel is the world they are doors again: counted here by the ACTION each
 * opens, exactly as the old town's props are, so mayor_1 ("Visit 3
 * buildings") comes back by itself and mayor_3 finds its Farm.  Set by
 * worldTrial.js with the zones it closes; null (the default) counts none. */
var _wheelDoorActions = null;
export function setWheelDoorsOpen(on) {
  if (!on) _wheelDoorActions = null;
  else {
    _wheelDoorActions = [];
    for (var _wk in WHEEL_BUILDING_DOORS) {
      if (!Object.prototype.hasOwnProperty.call(WHEEL_BUILDING_DOORS, _wk)) continue;
      var _wb = BUILDINGS.find(function (b) { return b.id === WHEEL_BUILDING_DOORS[_wk]; });
      if (_wb) _wheelDoorActions.push(_wb.action || _wb.id);
    }
  }
  _doorCache = null;
}
/** Is there a live, enterable door in the world?  `action` narrows it to one
 *  building (the Farm, say); a NUMBER asks whether at least that many distinct
 *  doors exist; true/undefined asks whether ANY door does.
 *
 * ═══ v2.3.2087: A COUNT, BECAUSE "ANY" WAS NOT WHAT THE QUEST NEEDED ═══
 * mayor_1 is "Visit 3 buildings in town" and declared `needsDoor: true`, so
 * this was asked whether ONE door existed.  Two did -- the forge and the
 * auction house -- so the quest was offered, and its own check wants
 * `visitedBuildings.size >= 3`, which two doors can never reach.  Offered and
 * impossible: exactly the dead end the note above was written to prevent,
 * reappearing one level down, in the guard itself.
 *
 * It matters more than one errand.  getNpcQuest returns the FIRST incomplete
 * quest in a chain and the log shows one at a time, so an uncompletable
 * mayor_1 stops mayor_2 and mayor_3 from ever being offered -- and mayor_1
 * `unlocks: 'zone_exits'`, so the whole world stayed shut behind it.
 *
 * v2.3.2086 put the bank and the enchanter back on the map, which takes the
 * count to four and makes the quest completable for the first time.  This
 * makes the GUARD honest as well, so the day a door is removed the quest
 * hides itself again instead of quietly walling the chain. */
function anyBuildingDoor(action) {
  if (!_doorCache) {
    _doorCache = Object.create(null);   /* action-keyed (CLAUDE.md rule 4) */
    _doorCount = 0;
    for (var _i34 = 0; _i34 < WORLD_PROPS.length; _i34++) {
      var p = WORLD_PROPS[_i34];
      if (!p || !p.action) continue;
      /* Through propsForZone, not straight off WORLD_PROPS: the enable flag
         lives in there, and reading the raw array would report doors the
         renderer and the proximity scan both agree do not exist. */
      if (propsForZone(p.zone).indexOf(p) < 0) continue;
      /* v2.3.3029: in a zone the player cannot walk to (setClosedDoorZones) */
      if (_closedDoorZones && _closedDoorZones.indexOf(p.zone) >= 0) continue;
      if (!_doorCache[p.action]) _doorCount++;   /* DISTINCT buildings */
      _doorCache[p.action] = true;
      _doorCache['*'] = true;
    }
    /* v2.3.3032: and the Wheel's, by the action each opens */
    if (_wheelDoorActions) {
      for (var _wi = 0; _wi < _wheelDoorActions.length; _wi++) {
        var _wa = _wheelDoorActions[_wi];
        if (!_doorCache[_wa]) _doorCount++;
        _doorCache[_wa] = true;
        _doorCache['*'] = true;
      }
    }
  }
  if (typeof action === 'number') return _doorCount >= action;
  return !!_doorCache[typeof action === 'string' ? action : '*'];
}

/** Can this quest's objective be met by anything currently in the world? */
export function questReachable(quest) {
  if (!quest) return false;
  if (quest.needsDoor && !anyBuildingDoor(quest.needsDoor)) return false;
  return true;
}

/* ═══ v2.3.3525: THE TOUR'S SUGGESTED ORDER ═══
   After the Mayor's first quest the whole town offers its quests at once (the
   tour's header above farm_1); this is the order the gold road suggests them
   in, one giver at a time (game/questRoute.js tourOffer), and the steps the
   Test panel's "Tour: jump to" knows.  It decides nothing a player may do --
   `after` does -- and every step's `after` comes before it.  Mirrors the
   worker's QUEST_TOUR (server/src/data.js; mirror-audit §5a).
   v2.3.3533: the snowmen fifth -- the Mayor, Blacksmith Bro's ore and forge,
   Diego's fish, the snowmen, then the rest of the town.
   v2.3.3924: Farmer Bro's carrots fifth and the snowmen sixth (the owner:
   "make them complete the farming quest first ... Then after that's done
   resume the snowman quest"); nothing else moves. */
export const QUEST_TOUR = Object.freeze(['tut_1', 'smith_1', 'smith_2', 'fish_1', 'farm_1', 'tut_2', 'wood_1', 'wood_2', 'farm_2', 'race_1', 'beast_1', 'beast_2']);

/* v2.3.3525: is a quest's `after` met -- one quest's id, or a list of them
   (the Mayor's tut_2 waits for the whole town), every one handed in?  The
   worker's _questBarred reads `after` the same way. */
export function questAfterMet(questState, after) {
  var list = Array.isArray(after) ? after : [after];
  for (var i = 0; i < list.length; i++) {
    if (typeof list[i] === 'string' && list[i] && (questState || {})[list[i]] !== QUEST_STATUS.turnedIn) return false;
  }
  return true;
}

/* ═══ v2.3.5010: EACH GIVER'S QUESTS, LISTED ONCE ═══
   getNpcQuest is asked for every townsperson every frame (the town's loop:
   a companion's follow, the "!" over a head), and by the quest card, the
   journal and the Mayor's tour offer as they draw.  It walked
   Object.entries(QUEST_CHAINS) each time: a fresh array of [id, quest] pairs
   for every quest in the game, to keep one giver's.  The page's allocation
   profile (heldsweep's stations with the heap sampler, 2026-11-13) put it
   first of everything the game makes: 16 MB of garbage in a 39 s ride
   through the town, 2.8 MB standing still for 10 s -- garbage the collector
   then stops the page to clear.  QUEST_CHAINS is a table nothing adds to or
   re-keys after load, so each giver's [id, quest] pairs are listed here once,
   in the table's own order (Object.entries'), the first time they are asked
   for; the quests are the table's own objects, so a field changed on one is
   seen as before. */
let _questsByNpc = null;
let _questEntries = null;
/** v2.3.5010: Object.entries(QUEST_CHAINS), made once (the quest log's walk,
 *  questModel.js deriveQuestLog, asked as the band draws).  Read only. */
export function questChainEntries() {
  if (!_questEntries) _questEntries = Object.freeze(Object.entries(QUEST_CHAINS));
  return _questEntries;
}
function questsOfNpc(npcName) {
  if (!_questsByNpc) {
    _questsByNpc = new Map();
    for (const [qid, quest] of questChainEntries()) {
      if (!quest) continue;
      let list = _questsByNpc.get(quest.npc);
      if (!list) _questsByNpc.set(quest.npc, (list = []));
      list.push([qid, quest]);
    }
  }
  return _questsByNpc.get(npcName) || NO_QUESTS;
}
const NO_QUESTS = Object.freeze([]);
export function getNpcQuest(rpg, npcName) {
  var questState = rpg._quests || {};
  /* Find first incomplete quest for this NPC (v2.3.5010: from its own list) */
  var mine = questsOfNpc(npcName);
  for (var _i32 = 0; _i32 < mine.length; _i32++) {
    var qid = mine[_i32][0],
      quest = mine[_i32][1];
    if (quest.npc !== npcName) continue;
    /* v2.3.1972: skip, do not stop.  `continue` is what keeps the rest of his
       chain reachable — a `return null` here would trade one unfinishable
       quest for a giver with nothing to say, which is the same wall wearing a
       politer face.  It also unsticks a save that already holds mayor_1
       'active': the state is simply passed over and he offers mayor_2. */
    if (!questReachable(quest)) continue;
    var state = questState[qid];
    /* v2.3.3121: a giver's whole line can wait on another quest being handed
       in (`after`: Beastmaster Bro's on the Mayor's first, so a new player's
       first steps stay the Mayor's).  STOP, not skip: every later quest of
       this giver is behind this one, and skipping would offer the next. */
    /* v2.3.3525: `after` may be a list -- the Mayor's tut_2 waits for the
       whole town -- every one handed in (questAfterMet) */
    if (quest.after && !state && !questAfterMet(questState, quest.after)) return null;
    /* ═══ v2.3.3525: A RETIRED QUEST IS NEVER OFFERED ═══
       life_1 and life_2 gave their errands and tools to the tour's givers
       (server/src/data.js QUEST_RETIRED; the worker refuses to accept them).
       SKIP, so the Mayor's line goes on past them; one a save already holds
       active is still his to take in. */
    if (quest.retired && state !== QUEST_STATUS.active && state !== QUEST_STATUS.complete) continue;
    if (!state || state === QUEST_STATUS.available) return {
      quest: quest,
      status: QUEST_STATUS.available
    };
    if (state === QUEST_STATUS.active) return {
      quest: quest,
      status: QUEST_STATUS.active
    };
    if (state === QUEST_STATUS.turnedIn) continue; /* done, check next */
  }
  return null; /* all quests done */
}

/* §19 PvP REPUTATION SYSTEM */
export const REPUTATION = {
  honored: {
    label: 'Honored',
    color: '#3dd497',
    pvpPenalty: 0
  },
  neutral: {
    label: 'Neutral',
    color: '#8B9695',
    pvpPenalty: 0
  },
  suspect: {
    label: 'Suspect',
    color: '#f5c542',
    pvpPenalty: 0.1
  },
  outlaw: {
    label: 'Outlaw',
    color: '#ff5e6c',
    pvpPenalty: 0.25
  }
};

/* PvP threat: when you attack another player, a threat counter starts */
/* §19 PvP THREAT SYSTEM — reworked */
export const PVP_DUEL_TIMEOUT = 30000; /* 30 seconds to accept duel */
export const PVP_THREAT_BASE_COUNTDOWN = 120000; /* 2 min base countdown for threatened player */
export const PVP_THREAT_LEVEL_BONUS = 120000; /* +2 min per level difference */
export const PVP_THREAT_COOLDOWN = 1800000; /* 30 min cooldown after issuing threat */
/* v2.3.1193: ignored/expired-threat fight window — mirrors the server's
   THREAT.CONSENT_MS (server/src/threat.js); keep in sync.  Drives the
   white-skull display window only (consent itself is server-side). */
export const PVP_THREAT_CONSENT_MS = 600000;
export const PVP_GUARD_CONFISCATE_TIME = 1800000; /* 30 min gear confiscation */
export const PVP_GUARD_GOLD_LEVY = 0.10; /* 10% gold levy when guards win */
export const PVP_THREAT_DURATION = PVP_THREAT_BASE_COUNTDOWN; /* compat */

/* Duplicate declarations + dead code removed — originals at line ~767 */

/* PLAYER_COLORS moved to constants.js */


/* v2.3.1111: SINGLE SOURCE for the monster body-centre Y offset.  Monster
   sprites are feet-anchored (entityRenderer anchor 0.5/1.0), so m.y is the
   FEET of a tall sprite and the visible body centre sits this many px
   above it.  Four hand-maintained copies of this table had drifted apart
   (tap-to-lock x2, projectile hit-test, melee hit) -- the tap handlers
   were missing the tall variants entirely (taps on a mummy's torso tested
   a circle at its feet and never locked), and projectile AIM used raw
   feet-level m.y while the HIT test used the body centre, making locked
   bow shots fly under the hitbox.  Every consumer now reads this. */
export function monsterBodyOffsetY(archOrType) {
  /* v2.3.1535: resolve reskins to the shape they actually render as, or a
     variant falls through to 0 = body centred on the FEET.  See hitShapeOf. */
  archOrType = hitShapeOf(archOrType);
  /* v2.3.1824: 40 -> 23.  The slime sprite is anchored on the blob's base
     row now (SLIME_BASE_ROW, entityRenderer), so m.y IS the bottom of the
     drawn blob and the body centre is half a blob above it: the blob is 41
     frame-px tall, drawn at 96/128 inside a container scaled by
     MONSTER_SIZE_MULT 1.5, so 41 * 0.75 * 1.5 / 2 = 23 world px.  The old 40
     was tuned against the old anchoring and was wrong even then — it is the
     reason "the hitbox is at their shadow" kept coming back. */
  if (archOrType === 'fodder') return 23;
  /* v2.3.2229: SPLIT FROM THE MUMMY -- the skeleton is drawn 1.25x
     (liveScalePx 96 -> 120), so its body centre and hit radii scale with
     it.  Leaving them at the mummy's numbers puts the aim point below the
     drawn chest, which is the v2.3.1111 failure ("rode below the hit
     circle") in a new place. */
  if (archOrType === 'mummy') return 48;
  if (archOrType === 'skeleton') return 60;   /* 120 / 2 */
  if (archOrType === 'fireGoblin') return 28;
  if (archOrType === 'snowman') return 19;
  /* v2.3.1536: every OTHER sprite-backed variant -- rockmonster, fishman,
     thornShambler, bogLurker -- fell through to 0 here, i.e. its hitbox sat
     at the feet exactly like the slime bug, and nobody had noticed because
     they only appear in zones nobody was shooting at.  Their sprites are
     anchored feet-to-the-circle and drawn liveScalePx tall, so the body
     centre is half that above m.y.  The rule reproduces the two hand-tuned
     96px cases above exactly (mummy/skeleton = 96/2 = 48), which is the
     check that it is the right rule and not a coincidence. */
  const v = variantForArchetype(archOrType);
  if (v && v.liveScalePx) return Math.round(v.liveScalePx / 2);
  return 0;
}
/* ═══ v2.3.2845: WHERE A SHOT GOES IN -- THE DRAWN TORSO ═══
   Owner, on v2.3.2844's shots that land in the body: "The arrows are grouping
   around the skeleton's knee. Center it on the torso."  They were landing
   round monsterBodyOffsetY, and for the tall figures that is not the torso.
   MEASURED on the drawn figures (the live game at phone size, one monster
   pinned beside the player, the frame diffed against the same frame without
   it; world px above m.y, i.e. above the feet):
     skeleton   knees ~42, pelvis 70-82, ribcage 95-118, skull to 147
     mummy      waist ~58, chest 60-88, head to 115
     fishman    shorts 28-50, chest 50-88, fin to 115    (bogLurker is its recolour)
     rock egg   0 to 128, eyes ~84                        (thornShambler is its recolour)
   The figures stand ~1.5x taller than the "liveScalePx / 2" rule above
   assumes -- the container is scaled by MONSTER_SIZE_MULT (entityRenderer),
   which that rule leaves out -- so its 60 is the skeleton's knees and its 48
   the mummy's and the fishman's thighs.  The slime (23), snowman (19) and fire
   goblin (28) are already centred on their bodies and keep that table's value.
   THAT TABLE STAYS.  It is the centre of the projectile HIT circle, the
   tap-to-lock circle and the melee reach, and moving it moves which shots
   hit.  This one is where a ranged shot is AIMED under a lock (combatHelpers
   lockShotPoint), the centre it LANDS round (projectiles _pickLanding), and
   -- for the one monster the shot was aimed at -- where that monster's hit
   circle is centred for it (projectiles _projCentreLift): same radius, so a
   torso shot has exactly the room to hit that a shot at the old centre had.
   Every value lies on the body the old circle covers (skeleton 100 vs 60 +/-
   50, mummy 74 vs 48 +/- 40, the 96px brutes vs 48 +/- 40).  mp-shotland. */
/* v2.3.4355: the `fishman` key is the water frog now (the bog lurker keeps
   the fishman's figure and its 66): a squat body from its feet to ~98 px up
   (140 of its cell's rows at liveScalePx 120 under the container's 1.5), its
   middle 54 above m.y -- the hit circle's centre is 60 (liveScalePx / 2). */
/* v2.3.4356: the storm eye floats: the middle of its ball is 48 above m.y
   (its cell's row 124 at liveScalePx 72, plus its hover) */
/* v2.3.4357: the rotcap, at its two sizes (the keys the Poison Forest's two
   had): a low wide cap, its middle 24 up at liveScalePx 66 and 44 at 104 */
const MONSTER_TORSO_Y = { skeleton: 100, mummy: 74, fishman: 54, bogLurker: 44, mireWisp: 24, rockmonster: 44 /* v2.3.4358: the rock golem, a low wide heap: its middle 44 up */, thornShambler: 44, stormEye: 48 };
export function monsterTorsoY(archOrType) {
  const shape = hitShapeOf(archOrType);
  const t = MONSTER_TORSO_Y[shape];
  return (typeof t === 'number') ? t : monsterBodyOffsetY(shape);
}
/* v2.3.1536: the on-screen RADIUS of a monster that has no sprite sheet and
 * renders as a bare Graphics circle -- brute / swarm / sentinel / volatile /
 * stalker / hexer, which is everything the dungeons spawn and nothing the
 * wilderness does (every wilderness archetype maps to a sprite-backed variant).
 *
 * Owner: "the special arrow correctly hits the slime but not the procedural
 * ones."  The circle is drawn at radius 32 inside a container scaled by
 * MONSTER_SIZE_MULT 1.5 = 48 world px, but the projectile hit test had no case
 * for these archetypes and fell to its bare default of 18 (54 for a special).
 * So the visible body was 48 px across the middle while only the inner 18 px
 * could be hit -- about an eighth of the area -- and a shot that visibly
 * connected passed straight through.  A special at 54 covered it only just,
 * and not once the arrow's own tip position is taken into account.
 *
 * Returns 0 for anything sprite-backed, whose radii are hand-tuned per
 * archetype at the hit sites and must not be overridden here.
 *
 * MIRROR: entityRenderer.getMonsterSize (the 32) and MONSTER_SIZE_MULT (the
 * 1.5).  Both live in the renderer because they are drawing constants; this is
 * the hit-side copy, and the two have to move together. */
/* v2.3.1822: the MELEE body radius, as one table instead of an inline chain.
 *
 * Owner: "The hit boxes on snowman for sword are inconsistent.  Make it so
 * that if the aim carat is touching the monster during midswing it counts as
 * a hit."  It was not inconsistent — it was ZERO.  monsterCombat's swing test
 * carried its own hand-written radius chain (fodder 20 / fireGoblin 14 /
 * mummy|skeleton 40 / else monsterProceduralRadius), and the snowman matched
 * no case; monsterProceduralRadius returns 0 for it precisely BECAUSE it is
 * sprite-backed and "hand-tuned per archetype at the hit sites" — except the
 * melee hit site never grew the case.  So a snowman had a point-sized hitbox
 * while its 64px body filled the caret.  This is the third time the same class
 * of bug has been fixed (v2.3.1535 slime-at-its-shadow, v2.3.1536 procedural
 * circles), and every one of them was a hand-maintained duplicate drifting, so
 * the melee copy becomes a shared function like monsterBodyOffsetY did.
 *
 * The melee numbers are deliberately NOT the projectile numbers: a swing
 * already brings GS_OUTER_RADIUS of reach with it, so its per-body bonus is
 * smaller.  The snowman is the exception and gets the drawn half-width (32,
 * its sprite is 64px) rather than a smaller nudge — the whole complaint is
 * that visibly-connecting swings miss it, and matching the art is the fix.
 *
 * MIRROR: projectiles.js has its own (wider) table for the same archetypes.
 * They are allowed to differ in VALUE; they must not differ in COVERAGE. */
export function monsterMeleeHitRadius(archOrType) {
  const shape = hitShapeOf(archOrType);
  /* v2.3.1824: the blob is 48 frame-px wide = 48 * 0.75 * 1.5 = 54 world px
     across, so its half-width is 27.  24 keeps the swing bonus a shade
     inside the drawn body (the swing brings GS_OUTER_RADIUS of its own
     reach) while still covering it. */
  if (shape === 'fodder') return 24;
  if (shape === 'fireGoblin') return 14;
  if (shape === 'snowman') return 32;
  if (shape === 'mummy') return 40;
  if (shape === 'skeleton') return 50;   /* v2.3.2229: 40 * 1.25, with the sprite */
  return monsterProceduralRadius(shape);
}

const PROCEDURAL_BODY_RADIUS = 32 * 1.5;
export function monsterProceduralRadius(archOrType) {
  const shape = hitShapeOf(archOrType);
  if (shape === 'fodder' || shape === 'snowman' || shape === 'fireGoblin'
      || shape === 'mummy' || shape === 'skeleton') return 0;
  /* v2.3.1536: a named variant renders from its own sheets, not a circle --
     but it still needs a hit radius that matches the figure it draws, or it
     keeps the bare 18 default.  Half its drawn height is the same rule
     monsterBodyOffsetY uses, capped at the 40 the hand-tuned 96px cases
     (mummy/skeleton) settled on so this can never make one LARGER than the
     tuned value it reproduces. */
  const v = variantForArchetype(shape);
  if (v) return v.liveScalePx ? Math.min(40, Math.round(v.liveScalePx / 2)) : 0;
  return PROCEDURAL_BODY_RADIUS;
}
export function monsterBodyY(m) {
  /* v2.3.3556: a dungeon's boss is drawn bossSizeK(m) times its size, its
     body centre with it (1 for every other monster) */
  return m.y - monsterBodyOffsetY(m.archetype || m.type) * bossSizeK(m);
}

/* ═══ v2.3.3556: A DUNGEON'S BOSS STANDS TWICE YOUR HEIGHT ═══
   The owner, of the first cut's boss, half again a slime's size: "Make boss
   slime huge".  Every boss is drawn so it stands about twice the bro's height
   (BOSS_STAND_H; he is 105.7 world px crown to boots), whatever it is: a slime
   about 4.6 times its size, a golem or a mummy about 2.2 -- held between
   BOSS_SIZE_MIN and BOSS_SIZE_MAX.  Its height is twice its body centre's
   lift (monsterBodyOffsetY: half the drawn height by that table's own rule),
   or for a shape drawn as a circle, its diameter.  Everything that measures
   its body measures it at that size -- the drawing (entityRenderer), the
   swing and the lunge (monsterCombat), arrows, bolts and the bow's line
   (projectiles, combatHelpers monsterDrawScale), a tap (monsterBodyY, the
   taps' radius) and the reach rings -- so a hit lands where it is drawn.
   `m.boss` is the worker's (server dungeon.js _dungeonSpawnBoss); for every
   other monster this is 1, and nothing about it moves. */
export const BOSS_STAND_H = 211;
export const BOSS_SIZE_MIN = 1.5;
export const BOSS_SIZE_MAX = 5;
/* ═══ v2.3.3558: THE GIANT SLIME SHRINKS A STEP AT EACH SPLIT ═══
   The owner: "a giant slime that explodes and spawns small (normal size
   slimes) ... but shrinks in size afterwards ... 3 rounds of that before it
   finally just becomes a normal slime".  The worker (server/src/slimeboss.js)
   says on a splitting boss its splits done (`bs`) and in all (`bn`); it is
   drawn k0^((bn - bs) / bn) times its size, k0 the whole boss's -- for the Goo
   Grotto's slime x4.59, x2.76, x1.66, then x1, a normal slime.  Every place
   that measures a boss's body measures it through here, so the swing, the
   shots, the taps and the rings shrink with it.  A boss with no `bn` (every
   other dungeon's, or an older worker's) is its whole size, as before. */
export function bossSizeK(m) {
  if (!m || !m.boss) return 1;
  const shape = m.archetype || m.type || m.arch;
  const off = monsterBodyOffsetY(shape) || 0;
  const h = off > 0 ? 2 * off : 2 * (monsterMeleeHitRadius(shape) || 24);
  const k0 = Math.max(BOSS_SIZE_MIN, Math.min(BOSS_SIZE_MAX, BOSS_STAND_H / h));
  const bn = Math.floor(Number(m.bn) || 0);
  if (!(bn > 0)) return k0;
  const bs = Math.max(0, Math.min(bn, Math.floor(Number(m.bs) || 0)));
  return Math.pow(k0, (bn - bs) / bn);
}
/* v2.3.3558: the health share (of its max) at which a splitting boss's split
   i of n comes -- every quarter for three.  The WORKER's rule
   (slimeboss.js splitShare; slime-boss.test holds the two together): the
   boss's bar marks where it will burst. */
export function bossSplitShare(i, n) {
  return (n - i) / (n + 1);
}

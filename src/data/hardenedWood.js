/* ═══ v2.3.3139: HARDENED WOOD -- THE GAME'S COPY ═══
 * The owner: "Maybe 5 logs of the raw material can make one 'hardened (name)
 * wood' raw material so it mirrors the same structure.  Also for the number
 * required and gold too".
 *
 * MIRROR of server/src/hardenedwood.js HARDENED_WOOD (mirror-audit pins every
 * field): the worker settles every make from its own copy; this one only
 * draws the Woodworker's Harden tab (logs, level, XP), names the bag's
 * pieces and tells the Harden rows which wood a bow takes.  `logName` is the
 * tree's own bag name (gathering.js TREE), for the rows' "5 Pine Logs each"
 * (v2.3.3981: logWord, "1 Pine Log").
 *
 * v2.3.3981: ONE LOG A PIECE (the owner: "still wood to hardened wood but
 * only require 5 instead of 25"), each piece's XP a fifth of the old.  Only
 * against a worker that says caps.onetoone: otherwise (an old worker, or
 * `onetoone: false`) the old five-to-one, HARDENED_WOOD_FIVE laid over the
 * table -- read every cost and XP through hardenedWoodRecipe(key,
 * caps.onetoone).
 *
 * No '@/' imports: mirror-audit loads this file in node.
 */
import { WOODWORKING_TIERS } from './gameSystems.js';
import { assetUrl } from '../game/assetUrl.js';   /* v2.3.6743: an icon built from parts gets its file's version (card KEEP PR 3b) */

export const HARDENED_WOOD_RECIPES = Object.freeze({
  hardened_pine:         Object.freeze({ log: 'wood_pine_log',     logCost: 1, minLvl: 1,  xp: 80,  tier: 'pine',         name: 'Hardened Pine Wood',         logName: 'Pine Log',     logPlural: 'Pine Logs' }),
  hardened_softwood:     Object.freeze({ log: 'wood_softwood',     logCost: 1, minLvl: 5,  xp: 120, tier: 'softwood',     name: 'Hardened Softwood',          logName: 'Softwood',     logPlural: 'Softwood' }),
  hardened_hardwood:     Object.freeze({ log: 'wood_hardwood',     logCost: 1, minLvl: 10, xp: 160, tier: 'hardwood',     name: 'Hardened Hardwood',          logName: 'Hardwood',     logPlural: 'Hardwood' }),
  hardened_cedar:        Object.freeze({ log: 'wood_cedar_wood',   logCost: 1, minLvl: 15, xp: 200, tier: 'cedar',        name: 'Hardened Cedar Wood',        logName: 'Cedar Wood',   logPlural: 'Cedar Wood' }),
  hardened_maple:        Object.freeze({ log: 'wood_maple_wood',   logCost: 1, minLvl: 20, xp: 240, tier: 'maple',        name: 'Hardened Maple Wood',        logName: 'Maple Wood',   logPlural: 'Maple Wood' }),
  hardened_ironbark:     Object.freeze({ log: 'wood_ironbark',     logCost: 1, minLvl: 26, xp: 280, tier: 'ironbark',     name: 'Hardened Ironbark',          logName: 'Ironbark',     logPlural: 'Ironbark' }),
  hardened_crystalwood:  Object.freeze({ log: 'wood_crystal_wood', logCost: 1, minLvl: 31, xp: 320, tier: 'crystalwood',  name: 'Hardened Crystal Wood',      logName: 'Crystal Wood', logPlural: 'Crystal Wood' }),
  hardened_elder:        Object.freeze({ log: 'wood_elder_wood',   logCost: 1, minLvl: 36, xp: 360, tier: 'elder',        name: 'Hardened Elder Wood',        logName: 'Elder Wood',   logPlural: 'Elder Wood' }),
  hardened_spiritwood:   Object.freeze({ log: 'wood_spirit_wood',  logCost: 1, minLvl: 41, xp: 400, tier: 'spiritwood',   name: 'Hardened Spirit Wood',       logName: 'Spirit Wood',  logPlural: 'Spirit Wood' }),
  hardened_dragonwood:   Object.freeze({ log: 'wood_dragon_wood',  logCost: 1, minLvl: 46, xp: 440, tier: 'dragonwood',   name: 'Hardened Dragonwood',        logName: 'Dragonwood',   logPlural: 'Dragonwood' }),
  hardened_shadowthorn:  Object.freeze({ log: 'wood_shadowthorn',  logCost: 1, minLvl: 51, xp: 480, tier: 'shadowthorn',  name: 'Hardened Shadowthorn',       logName: 'Shadowthorn',  logPlural: 'Shadowthorn' }),
  hardened_bloodoak:     Object.freeze({ log: 'wood_bloodoak',     logCost: 1, minLvl: 56, xp: 520, tier: 'bloodoak',     name: 'Hardened Bloodoak',          logName: 'Bloodoak',     logPlural: 'Bloodoak' }),
  hardened_runewood:     Object.freeze({ log: 'wood_runewood',     logCost: 1, minLvl: 61, xp: 560, tier: 'runewood',     name: 'Hardened Runewood',          logName: 'Runewood',     logPlural: 'Runewood' }),
  hardened_sunbark:      Object.freeze({ log: 'wood_sunbark',      logCost: 1, minLvl: 66, xp: 600, tier: 'sunbark',      name: 'Hardened Sunbark',           logName: 'Sunbark',      logPlural: 'Sunbark' }),
  hardened_demonwood:    Object.freeze({ log: 'wood_demonwood',    logCost: 1, minLvl: 71, xp: 640, tier: 'demonwood',    name: 'Hardened Demonwood',         logName: 'Demonwood',    logPlural: 'Demonwood' }),
  hardened_ghostwood:    Object.freeze({ log: 'wood_ghostwood',    logCost: 1, minLvl: 76, xp: 680, tier: 'ghostwood',    name: 'Hardened Ghostwood',         logName: 'Ghostwood',    logPlural: 'Ghostwood' }),
  hardened_starwood:     Object.freeze({ log: 'wood_starwood',     logCost: 1, minLvl: 81, xp: 720, tier: 'starwood',     name: 'Hardened Starwood',          logName: 'Starwood',     logPlural: 'Starwood' }),
  hardened_worldtree:    Object.freeze({ log: 'wood_worldtree',    logCost: 1, minLvl: 86, xp: 760, tier: 'worldtree',    name: 'Hardened Worldtree',         logName: 'Worldtree',    logPlural: 'Worldtree' }),
  hardened_voidtimber:   Object.freeze({ log: 'wood_void_timber',  logCost: 1, minLvl: 91, xp: 800, tier: 'voidtimber',   name: 'Hardened Void Timber',       logName: 'Void Timber',  logPlural: 'Void Timber' }),
  hardened_worldbreaker: Object.freeze({ log: 'wood_voidwood',     logCost: 1, minLvl: 96, xp: 840, tier: 'worldbreaker', name: 'Hardened Worldbreaker Wood', logName: 'Voidwood',     logPlural: 'Voidwood' }),
});
export const HARDENED_WOOD_MAX_PER_REQUEST = 50;
/* v2.3.3981: the old five-to-one (server hardenedwood.js HARDENED_WOOD.FIVE;
   mirror-audit) */
export const HARDENED_WOOD_FIVE = Object.freeze({
  hardened_pine:         Object.freeze({ logCost: 5, xp: 400 }),
  hardened_softwood:     Object.freeze({ logCost: 5, xp: 600 }),
  hardened_hardwood:     Object.freeze({ logCost: 5, xp: 800 }),
  hardened_cedar:        Object.freeze({ logCost: 5, xp: 1000 }),
  hardened_maple:        Object.freeze({ logCost: 5, xp: 1200 }),
  hardened_ironbark:     Object.freeze({ logCost: 5, xp: 1400 }),
  hardened_crystalwood:  Object.freeze({ logCost: 5, xp: 1600 }),
  hardened_elder:        Object.freeze({ logCost: 5, xp: 1800 }),
  hardened_spiritwood:   Object.freeze({ logCost: 5, xp: 2000 }),
  hardened_dragonwood:   Object.freeze({ logCost: 5, xp: 2200 }),
  hardened_shadowthorn:  Object.freeze({ logCost: 5, xp: 2400 }),
  hardened_bloodoak:     Object.freeze({ logCost: 5, xp: 2600 }),
  hardened_runewood:     Object.freeze({ logCost: 5, xp: 2800 }),
  hardened_sunbark:      Object.freeze({ logCost: 5, xp: 3000 }),
  hardened_demonwood:    Object.freeze({ logCost: 5, xp: 3200 }),
  hardened_ghostwood:    Object.freeze({ logCost: 5, xp: 3400 }),
  hardened_starwood:     Object.freeze({ logCost: 5, xp: 3600 }),
  hardened_worldtree:    Object.freeze({ logCost: 5, xp: 3800 }),
  hardened_voidtimber:   Object.freeze({ logCost: 5, xp: 4000 }),
  hardened_worldbreaker: Object.freeze({ logCost: 5, xp: 4200 }),
});
/* v2.3.3981: the row the worker will settle -- one log a piece against a
   worker that advertises caps.onetoone, five without it.  null for a key not
   the table's own. */
export function hardenedWoodRecipe(key, oneToOne) {
  if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(HARDENED_WOOD_RECIPES, key)) return null;
  return oneToOne ? HARDENED_WOOD_RECIPES[key] : { ...HARDENED_WOOD_RECIPES[key], ...HARDENED_WOOD_FIVE[key] };
}
/* v2.3.3981: "1 Pine Log", "5 Pine Logs" */
export const logWord = (r, n) => (r ? (n === 1 ? r.logName : r.logPlural) : '');

/* The hardened wood each WOODWORKING_TIERS wood takes, in that table's order
   (the worker's HARDEN_WOOD_BY_TIER): pine, softwood, hardwood, cedar, maple. */
export const HARDEN_WOOD_BY_TIER = Object.freeze(Object.keys(WOODWORKING_TIERS)
  .map((t) => Object.keys(HARDENED_WOOD_RECIPES).find((k) => HARDENED_WOOD_RECIPES[k].tier === t))
  .filter(Boolean));

/* key -> display name, for the bag (InventoryPanel's DISPLAY_NAMES) */
export const HARDENED_WOOD_NAMES = Object.freeze(Object.fromEntries(
  Object.keys(HARDENED_WOOD_RECIPES).map((k) => [k, HARDENED_WOOD_RECIPES[k].name])));

/* log key -> the hardened wood it makes, for the log's item card */
export const HARDENED_WOOD_BY_LOG = Object.freeze(Object.fromEntries(
  Object.keys(HARDENED_WOOD_RECIPES).map((k) => [HARDENED_WOOD_RECIPES[k].log, k])));

export const isHardenedWoodKey = (k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(HARDENED_WOOD_RECIPES, k);

/* The bag's picture: public/icons/items/hardened-<tier>.webp, made from the
   tree's own log picture by tools/make_hardened_wood_icons.py.  v2.3.3281:
   the owner's painted ones now, each in its log's colours with two riveted
   iron bands (tools/ui/cut-bag-icons.py; the same file names). */
export const hardenedWoodIcon = (k, v) => (isHardenedWoodKey(k) ? assetUrl('/icons/items/hardened-' + HARDENED_WOOD_RECIPES[k].tier + '.webp' + (v || '')) : null);   /* v2.3.6743: its file's version (card KEEP PR 3b) */

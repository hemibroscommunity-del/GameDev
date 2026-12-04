import { TILE } from './constants.js';
import { ZONES } from './zones.js';
import { flavorName, flavorSpotName } from './elements.js';
/* v2.3.1189: was an eslint-grandfathered global (globalThis-resolved). */
import { ZONE_RESOURCES, LIFE_SKILL_XP_BASE } from './items.js';
import { nodeSeen } from '../game/nodeSeen.js';   /* v2.3.7041: the pines round BroTown, seen by all (card TRE part 2) */
import { sw } from '../game/switches.js';   /* v2.3.7041: ?seenpines=0, through the page's one reader */
import { SAY as SEEN_PINES_SAY } from './say/seenPines.js';   /* v2.3.7041: the word a try at a seen pine with no axe floats */

/* ═══ LIFE SKILLS — §18 ═══ */
/* v2.3.3090: on LIFE_SKILL_XP_BASE (items.js), 1000 -- twice the old 500 */
export const LIFE_SKILL_XP = (level) => Math.ceil(LIFE_SKILL_XP_BASE * Math.pow(1.08, level - 1));
export const LIFE_SKILLS = ['woodcutting', 'fishing', 'mining', 'farming', 'cooking', 'blacksmithing', 'woodworking', 'gemCutting', 'enchanting', 'trapping'];

/* §18.2 Resource tiers by zone depth */
export const RESOURCE_TIERS = {
  1:  { gatherLvl: 1,  label: 'Rough',         color: '#8B9695' },
  2:  { gatherLvl: 6,  label: 'Common',        color: '#8B9695' },
  3:  { gatherLvl: 11, label: 'Refined',       color: '#3b82f6' },
  4:  { gatherLvl: 16, label: 'Quality',       color: '#3b82f6' },
  5:  { gatherLvl: 21, label: 'Fine',          color: '#22c55e' },
  6:  { gatherLvl: 26, label: 'Superior',      color: '#22c55e' },
  7:  { gatherLvl: 31, label: 'Rare',          color: '#a855f7' },
  8:  { gatherLvl: 36, label: 'Exotic',        color: '#a855f7' },
  9:  { gatherLvl: 41, label: 'Epic',          color: '#f5c542' },
  10: { gatherLvl: 46, label: 'Mythic',        color: '#f5c542' },
  11: { gatherLvl: 51, label: 'Legendary',     color: '#ff5e6c' },
  12: { gatherLvl: 56, label: 'Ancient',       color: '#ff5e6c' },
  13: { gatherLvl: 61, label: 'Primeval',      color: '#ff5e6c' },
  14: { gatherLvl: 66, label: 'Divine',        color: '#ff5e6c' },
  15: { gatherLvl: 71, label: 'Celestial',     color: '#ff5e6c' },
  16: { gatherLvl: 76, label: 'Astral',        color: '#ff5e6c' },
  17: { gatherLvl: 81, label: 'Shadow',        color: '#8E44AD' },
  18: { gatherLvl: 86, label: 'Radiant',       color: '#F1C40F' },
  19: { gatherLvl: 91, label: 'Eternal',       color: '#F1C40F' },
  20: { gatherLvl: 96, label: 'Transcendent',  color: '#F1C40F' },
};

/* ═══ v2.3.3038: A RESOURCE'S SKILL LEVEL IS A REAL REQUIREMENT ═══
   Owner: "black steel now requires a mining level of at least 5 ... Fishing
   clownfish required fishing level 5" ("in levels of 5", copper and iron both
   open at 1).  Keyed by node type and TIER (the .lvl below), and deliberately
   not the tier itself: the tier names the item, its art, HP and XP.  A tier
   not in a row needs level 1.  Mirror of server/src/gathering.js
   GATHER_REQ_LVL, pinned by mirror-audit.test.mjs; the worker enforces it
   (extraction_start, node_strike) only while it advertises caps.gatherreq. */
/* v2.3.3094: + the second stage's two tiers (gathering.js) */
export const GATHER_REQ_LVL = {
  oreVein:  { 1: 1, 6: 1, 11: 5, 16: 10, 21: 15 },
  fishSpot: { 1: 1, 6: 5, 11: 10, 16: 15, 21: 20 },
  tree:     { 1: 1, 6: 5, 11: 10, 16: 15, 21: 20 },
};

export function gatherReqLvl(nodeType, tierLvl) {
  const has = Object.prototype.hasOwnProperty;
  const row = has.call(GATHER_REQ_LVL, nodeType) ? GATHER_REQ_LVL[nodeType] : null;
  const t = Math.max(1, Math.floor(Number(tierLvl) || 1));
  const need = (row && has.call(row, t)) ? row[t] : 1;
  return Math.max(1, Math.floor(Number(need) || 1));
}

/* ═══ v2.3.3251: EACH TIER TAKES TWICE AS LONG AS THE ONE BEFORE ═══
   Owner: "I want each tiers unlocks (lvl 5 required, lvl 10 required, etc) to
   take about 2x longer on average than the previous tier's lowest level
   extraction time."  A resource's hit points by its type and tier, solved so
   that at the level it opens (GATHER_REQ_LVL) it takes 10, 20, 40, 80, then
   160 hits of the hit ladder on average.  Mirror of server/src/gathering.js
   GATHER_NODE_HP, pinned by mirror-audit.test.mjs.  The worker sends every
   plan's own hp, so the game reads this only for the HP bar before a plan
   lands, on the timer and on a locked try (gameSystems.js gatherNodeHp), and
   only against a worker that advertises caps.nodehp. */
export const GATHER_NODE_HP = {
  oreVein:  { 1: 10, 6: 20, 11: 80, 16: 440, 21: 1680 },
  tree:     { 1: 10, 6: 40, 11: 220, 16: 840, 21: 2480 },
  fishSpot: { 1: 10, 6: 40, 11: 220, 16: 840, 21: 2480 },
};

/* ═══ v2.3.3251: ...AND EACH TIER PAYS TWICE THE XP OF THE ONE BEFORE ═══
   The owner's "Yes adjust the xp": a harvest's base XP (before its accuracy
   grade) doubles a tier as the time does -- 163, 326, 652, 1304, 2608 (was
   163, 350, 538, 725, 913) -- so each tier pays about the same XP a second at
   the level it opens.  A tier not in the table keeps the old
   (tier x 1.5 + 5) x 25, as does `table` false (a worker without
   caps.tierxp).  Mirror of server/src/gathering.js GATHER_TIER_XP /
   harvestBaseXp, pinned by mirror-audit.  What is 5+ levels below you pays
   less on top (xpDecay.js; gameSystems.js harvestXpFor). */
export const GATHER_TIER_XP = { 1: 163, 6: 326, 11: 652, 16: 1304, 21: 2608 };

export function harvestBaseXp(tierLvl, table) {
  const t = Math.max(1, Math.floor(Number(tierLvl) || 1));
  if (table !== false && Object.prototype.hasOwnProperty.call(GATHER_TIER_XP, t)) return GATHER_TIER_XP[t];
  return Math.ceil(((t * 1.5) + 5) * 25);
}

/* v2.3.3038: the level to PRINT for a tier on a ladder (Skills' "next
   unlock", the Encyclopedia): its requirement where one is set, else the tier
   number as before -- the tiers past the third grow nowhere yet, and "Lv 1"
   on a Mithril Ore nobody can find would be a promise the world can't keep. */
export function gatherLadderLvl(nodeType, tierLvl) {
  const has = Object.prototype.hasOwnProperty;
  const row = has.call(GATHER_REQ_LVL, nodeType) ? GATHER_REQ_LVL[nodeType] : null;
  return (row && has.call(row, tierLvl)) ? row[tierLvl] : tierLvl;
}

/* v2.3.3038: the level a node asks of THIS player, and whether they have it.
   `null` when nothing is asked (the worker does not enforce a requirement --
   no caps.gatherreq -- or the node needs level 1), so a caller can draw and
   refuse only what the worker would refuse. */
export function gatherNeed(S, node) {
  if (!node || !(S && S._serverCaps && S._serverCaps.gatherreq)) return null;
  const need = node.reqLvl || gatherReqLvl(node.nodeType, node.gatherLvl);
  if (need <= 1) return null;
  const skill = node.skill || (node.nodeType === 'tree' ? 'woodcutting' : node.nodeType === 'fishSpot' ? 'fishing' : 'mining');
  const have = (S.rpg && S.rpg.lifeSkills && S.rpg.lifeSkills[skill] && S.rpg.lifeSkills[skill].level) || 1;
  return { need, have, skill, ok: have >= need };
}

/* ═══ v2.3.3229: THE HIT LADDER -- what one hit can be, at a skill level ═══
   Owner: "after the first level you get a 10% chance of hitting 1 number
   higher ... So lvl 2 has a 10% chance of hitting 2 otherwise 1. Lvl 3 has a
   10% chance of hitting 3 otherwise 1. Etc. the number 1 will eventually get
   replaced by the 2 as more 10% chances get added with each level."
   The WORKER rolls every hit of a harvest or a cook (server/src/gathering.js
   gatherHitRoll): a ten-sided die read down from the level, so level 3 hits 3
   or 2 on 10% each and 1 otherwise, and from level 11 the 1 is gone.  The
   game plays whatever plan it is sent, so this copy is for the Skills panel's
   "Each hit" line alone, and mirror-audit.test.mjs holds it to the worker's
   die face by face.  `ladder` false is the even 1..level a worker rolls
   without caps.hitladder (one older than this, or the kill switch). */
export const GATHER_HIT_LADDER = 10;

/** The chance of each number one hit can be, as [{ n, pct }] in rising n. */
export function gatherHitOdds(level, ladder) {
  const top = Math.max(1, Math.floor(Number(level) || 1));
  const faces = ladder ? GATHER_HIT_LADDER : top;
  const count = new Map();
  for (let f = 0; f < faces; f++) {
    const n = ladder ? Math.max(1, top - (GATHER_HIT_LADDER - 1) + f) : 1 + f;
    count.set(n, (count.get(n) || 0) + 1);
  }
  return [...count].sort((a, b) => a[0] - b[0]).map(([n, c]) => ({ n, pct: (100 * c) / faces }));
}

/** ...in words: "Always 1", "1 (80%) · 2–3 (10% each)", "2–11 (10% each)". */
export function gatherHitOddsText(level, ladder) {
  const odds = gatherHitOdds(level, ladder);
  if (odds.length === 1) return 'Always ' + odds[0].n;
  const pct = (p) => (Math.round(p * 10) / 10) + '%';
  const runs = [];
  for (const o of odds) {
    const last = runs[runs.length - 1];
    if (last && last.pct === o.pct && last.to === o.n - 1) last.to = o.n;
    else runs.push({ from: o.n, to: o.n, pct: o.pct });
  }
  return runs.map((r) => (r.from === r.to ? `${r.from} (${pct(r.pct)})` : `${r.from}–${r.to} (${pct(r.pct)} each)`)).join(' · ');
}

/* ═══ NODE TIER DEFINITIONS ═══ */
/* lvl drives which depth bucket each tier spawns in via getNodeTierForDepth.
   Shallow range is [1, 10] so Minnow (1) and Clownfish (6) are both
   eligible there; Trout was previously at 8 (also shallow), which let it
   spawn in zone-1 areas — bumped to 11 so it now belongs to mid depth
   and zone 1 only ever fishes up Minnow or Clownfish. */
export const FISHING_TIERS = [
  { lvl:  1, name: 'Minnow',    spot: 'Shallow Pool', size: 6,  waterColor: 'rgba(52,152,219,.35)',  hp: 2 },
  { lvl:  6, name: 'Clownfish', spot: 'Coral Patch',  size: 8,  waterColor: 'rgba(255,140, 60,.35)', hp: 3 },
  { lvl: 11, name: 'Trout',     spot: 'River Bend',   size: 10, waterColor: 'rgba(52,152,219,.4)',   hp: 3 },
  /* v2.3.3094: the Wheel's second stage (levels 21-30, 31-40).  Mirrors
     server/src/data.js FISH_TIERS (mirror-audit: the name lowercased) and
     gathering.js _harvestNameForTier. */
  { lvl: 16, name: 'Salmon',    spot: 'Cold Run',     size: 11, waterColor: 'rgba(240,138,120,.35)', hp: 4 },
  { lvl: 21, name: 'Pike',      spot: 'Reed Bed',     size: 12, waterColor: 'rgba(122,154,74,.35)',  hp: 4 },
];

export const WOODCUTTING_TIERS = [
  /* v2.3.1763 (owner: "changing 'log' or 'oak log' to 'pine log'").  The first
     tree is a Pine and drops a Pine Log — the same name the server builds the
     inventory key from (gathering.js _harvestNameForTier), and the same wood
     the first woodworking tier consumes.  Keep all three in step. */
  { lvl: 1, name: 'Pine Log', tree: 'Pine', trunkW: 3, canopyR: 5, trunkH: 6, canopyColor: '#3a8a2a', trunkColor: '#7a5a34', hp: 2 },
  { lvl: 6, name: 'Softwood', tree: 'Young Tree', trunkW: 4, canopyR: 7, trunkH: 8, canopyColor: '#2a7a1a', trunkColor: '#4a3018', hp: 3 },
  { lvl: 11, name: 'Hardwood', tree: 'Oak', trunkW: 5, canopyR: 10, trunkH: 10, canopyColor: '#1a6a10', trunkColor: '#3a2810', hp: 5 },
  /* v2.3.1763: renamed off 'Pine' — that name is tier one's now. */
  { lvl: 16, name: 'Cedar Wood', tree: 'Cedar', trunkW: 4, canopyR: 8, trunkH: 14, canopyColor: '#1a5a10', trunkColor: '#4a3018', hp: 6 },
  { lvl: 21, name: 'Maple Wood', tree: 'Maple', trunkW: 5, canopyR: 12, trunkH: 10, canopyColor: '#c06020', trunkColor: '#3a2810', hp: 8 },
  { lvl: 26, name: 'Dense Wood', tree: 'Ancient Oak', trunkW: 7, canopyR: 14, trunkH: 12, canopyColor: '#0d4a08', trunkColor: '#2a1a08', hp: 10 },
  { lvl: 31, name: 'Crystal Wood', tree: 'Crystal Tree', trunkW: 5, canopyR: 11, trunkH: 12, canopyColor: '#6080c0', trunkColor: '#4a5a6a', hp: 12 },
  { lvl: 36, name: 'Ironbark', tree: 'Iron Tree', trunkW: 6, canopyR: 10, trunkH: 14, canopyColor: '#4a6040', trunkColor: '#6a6a6a', hp: 14 },
  { lvl: 41, name: 'Elder Wood', tree: 'Elder Tree', trunkW: 8, canopyR: 16, trunkH: 14, canopyColor: '#1a5020', trunkColor: '#2a2018', hp: 16 },
  { lvl: 46, name: 'Spirit Wood', tree: 'Spirit Tree', trunkW: 6, canopyR: 13, trunkH: 14, canopyColor: '#80a0ff', trunkColor: '#6070a0', hp: 18 },
  { lvl: 51, name: 'Ancient Timber', tree: 'World Tree', trunkW: 8, canopyR: 16, trunkH: 16, canopyColor: '#10400a', trunkColor: '#1a1008', hp: 22 },
  { lvl: 56, name: 'Storm Wood', tree: 'Lightning Oak', trunkW: 6, canopyR: 12, trunkH: 14, canopyColor: '#6040a0', trunkColor: '#3a3050', hp: 24 },
  { lvl: 61, name: 'Petrified Wood', tree: 'Stone Tree', trunkW: 7, canopyR: 11, trunkH: 12, canopyColor: '#6a6a5a', trunkColor: '#5a5a4a', hp: 26 },
  { lvl: 66, name: 'Moon Wood', tree: 'Moon Tree', trunkW: 5, canopyR: 12, trunkH: 14, canopyColor: '#a0a8c0', trunkColor: '#6a7080', hp: 28 },
  { lvl: 71, name: 'Void Timber', tree: 'Void Tree', trunkW: 6, canopyR: 13, trunkH: 14, canopyColor: '#2a1040', trunkColor: '#0a0520', hp: 30 },
  { lvl: 76, name: 'Phoenix Wood', tree: 'Ember Tree', trunkW: 6, canopyR: 12, trunkH: 14, canopyColor: '#c04020', trunkColor: '#4a1a0a', hp: 32 },
  { lvl: 81, name: 'Shadowthorn', tree: 'Shadow Tree', trunkW: 5, canopyR: 11, trunkH: 14, canopyColor: '#1a0a30', trunkColor: '#0a0515', hp: 34 },
  { lvl: 86, name: 'Gleamwood', tree: 'Radiant Tree', trunkW: 6, canopyR: 13, trunkH: 14, canopyColor: '#d0b040', trunkColor: '#a08030', hp: 36 },
  { lvl: 91, name: 'Eternal Bark', tree: 'Eternal Tree', trunkW: 8, canopyR: 16, trunkH: 16, canopyColor: '#80c0a0', trunkColor: '#406050', hp: 38 },
  { lvl: 96, name: 'Origin Wood', tree: 'Origin Tree', trunkW: 9, canopyR: 18, trunkH: 18, canopyColor: '#ffd060', trunkColor: '#b09040', hp: 42 },
];

export const MINING_TIERS = [
  { lvl: 1, name: 'Copper Ore', vein: 'Dirt Mound', size: 8, rockColor: '#8a6a3a', streakColor: '#b08050', hp: 3 },
  { lvl: 6, name: 'Iron Ore', vein: 'Rock Vein', size: 10, rockColor: '#6a6a6a', streakColor: '#8a8a8a', hp: 4 },
  /* v2.3.3012: BLACK STEEL ORE -- the owner's ore after iron, grown at the
     Wheel's levels 11-20.  Mirrors gathering.js _harvestNameForTier (the
     worker names the item ore_black_steel_ore from this same string). */
  { lvl: 11, name: 'Black Steel Ore', vein: 'Black Steel Seam', size: 12, rockColor: '#3a3d48', streakColor: '#6f7a96', hp: 6 },
  /* v2.3.3094: TITANIUM and OBSIDIAN ORE (were Crystal Ore and Gold Ore, which
     grew nowhere): the Wheel's levels 21-30 and 31-40 grow them, and they are
     the forge's next two metals (BLACKSMITH_TIERS titanium / obsidian:
     ore_titanium_ore, ore_obsidian_ore).  Mirrors gathering.js
     _harvestNameForTier. */
  { lvl: 16, name: 'Titanium Ore', vein: 'Titanium Seam', size: 12, rockColor: '#4a4e58', streakColor: '#c8d0dc', hp: 7 },
  { lvl: 21, name: 'Obsidian Ore', vein: 'Obsidian Seam', size: 14, rockColor: '#1e1a2a', streakColor: '#7a55b5', hp: 9 },
  { lvl: 26, name: 'Mithril Ore', vein: 'Deep Vein', size: 14, rockColor: '#4a4a5a', streakColor: '#8060c0', hp: 11 },
  { lvl: 31, name: 'Gem Cluster', vein: 'Gem Deposit', size: 12, rockColor: '#5a4a5a', streakColor: '#c060a0', hp: 13 },
  /* v2.3.3094: was 'Obsidian', a second obsidian beside tier 21's; the forge's
     tier at 36 is diamond */
  { lvl: 36, name: 'Diamond Ore', vein: 'Diamond Seam', size: 14, rockColor: '#2a3040', streakColor: '#bfe8ff', hp: 15 },
  { lvl: 41, name: 'Ancient Ore', vein: 'Ancient Deposit', size: 16, rockColor: '#4a4a3a', streakColor: '#a0903a', hp: 18 },
  { lvl: 46, name: 'Prismatic Ore', vein: 'Prismatic Vein', size: 16, rockColor: '#5a5a5a', streakColor: '#ff80ff', hp: 20 },
  { lvl: 51, name: 'Abyssal Ore', vein: 'Abyssal Crack', size: 14, rockColor: '#2a2a3a', streakColor: '#4040a0', hp: 22 },
  { lvl: 56, name: 'Stormite', vein: 'Storm Deposit', size: 14, rockColor: '#4a3a5a', streakColor: '#9060d0', hp: 24 },
  { lvl: 61, name: 'Adamantine', vein: 'Deep Earth Vein', size: 16, rockColor: '#3a3a3a', streakColor: '#40c060', hp: 26 },
  { lvl: 66, name: 'Moonstone', vein: 'Lunar Deposit', size: 14, rockColor: '#5a5a6a', streakColor: '#c0c0e0', hp: 28 },
  { lvl: 71, name: 'Voidstone', vein: 'Void Crack', size: 16, rockColor: '#0a0a1a', streakColor: '#6020a0', hp: 30 },
  { lvl: 76, name: 'Embite', vein: 'Magma Vent', size: 16, rockColor: '#3a2a1a', streakColor: '#e06020', hp: 32 },
  { lvl: 81, name: 'Shadow Ore', vein: 'Shadow Deposit', size: 14, rockColor: '#0a0a15', streakColor: '#3a1a50', hp: 34 },
  { lvl: 86, name: 'Radiant Ore', vein: 'Radiant Deposit', size: 16, rockColor: '#6a6a4a', streakColor: '#f0d040', hp: 36 },
  { lvl: 91, name: 'Eternity Ore', vein: 'Eternity Vein', size: 18, rockColor: '#4a4a4a', streakColor: '#a0ffa0', hp: 38 },
  { lvl: 96, name: 'Origin Ore', vein: 'Origin Deposit', size: 20, rockColor: '#5a5a5a', streakColor: '#ffe080', hp: 42 },
];

/* Depth tiers per spoke */
export const DEPTH_CONFIG = {
  /* nodeCount lowered v2.3.54 -- the previous 8/7/6/5/4 felt
     cluttered in-game.  4/3/3/2/2 + the MAX_NODES_PER_ZONE cap
     in spawnGatherNodes keep zones airy. */
  shallow: { depthIdx: 0, levelMod: 0,  resTier: 1,  dungeonGate: null,      nodeCount: 4, lvlRange: [1, 10] },
  mid:     { depthIdx: 1, levelMod: 10, resTier: 3,  dungeonGate: 'shallow', nodeCount: 3, lvlRange: [11, 20] },
  deep:    { depthIdx: 2, levelMod: 20, resTier: 5,  dungeonGate: 'mid',     nodeCount: 3, lvlRange: [21, 40] },
  abyss:   { depthIdx: 3, levelMod: 40, resTier: 9,  dungeonGate: 'deep',    nodeCount: 2, lvlRange: [41, 60] },
  core:    { depthIdx: 4, levelMod: 60, resTier: 13, dungeonGate: 'abyss',   nodeCount: 2, lvlRange: [61, 80] },
};

export function getNodeTierForDepth(tiersArray, depth) {
  const depthLvlRanges = {
    shallow: [1, 10], mid: [11, 20], deep: [21, 40], abyss: [41, 60], core: [61, 80]
  };
  const range = depthLvlRanges[depth] || [1, 10];
  const eligible = tiersArray.filter(t => t.lvl >= range[0] && t.lvl <= range[1]);
  if (eligible.length === 0) return tiersArray[0];
  return eligible[Math.floor(Math.random() * eligible.length)];
}

export function canAccessDepth(rpg, zoneId, depth) {
  const dc = DEPTH_CONFIG[depth];
  if (!dc.dungeonGate) return true;
  const gateKey = zoneId + '_' + dc.dungeonGate;
  return rpg.lifeSkills?.dungeonClears?.[gateKey] === true || rpg.dungeonClears?.[gateKey] === true;
}

/* forcedTierLvl, when set, picks the tier whose .lvl matches instead
   of the random getNodeTierForDepth() roll.  Used by BroTown.jsx's
   state_sync / zone_nodes handlers to build local node objects from
   server-authoritative payloads so every client agrees on the tier
   per server node id (otherwise two clients each roll their own tier
   for the same server node id and diverge). */
export function createGatherNode(zoneId, depth, x, y, nodeType, forcedTierLvl) {
  const zone = ZONES[zoneId];
  const dc = DEPTH_CONFIG[depth];
  const elem = zone?.element;
  const res = elem ? (ZONE_RESOURCES[elem] || null) : null;

  const tiersTable = nodeType === 'tree' ? WOODCUTTING_TIERS : nodeType === 'fishSpot' ? FISHING_TIERS : MINING_TIERS;
  const tier = (forcedTierLvl != null && tiersTable.find(t => t.lvl === forcedTierLvl))
    || getNodeTierForDepth(tiersTable, depth);
  const skillName = nodeType === 'tree' ? 'woodcutting' : nodeType === 'fishSpot' ? 'fishing' : 'mining';
  const resType = nodeType === 'tree' ? 'wood' : nodeType === 'fishSpot' ? 'fish' : 'ore';

  const flavoredName = flavorName(tier.name, elem, resType);
  const baseSpot = tier.spot || tier.tree || tier.vein || 'Node';
  const flavoredSpot = flavorSpotName(baseSpot, elem, nodeType);

  /* v2.3.1435 (owner): life-skill XP rate x5. Server mirror:
     gathering.js _harvestXpForTier — keep in lockstep.
     v2.3.1765 (owner: "Lifeskills xp is far too slow"): x5 again -> 25x.
     v2.3.3251: the tier's own XP, doubling a tier (GATHER_TIER_XP) -- what a
     current worker pays at OK grade.  A harvest's "+N XP" is predicted by
     gameSystems.js harvestXpFor, which asks the worker's caps and the fade. */
  const xp = harvestBaseXp(tier.lvl, true);
  const respawnTime = 120000; /* 2 minutes after harvest the node revives in place */
  return {
    x, y, zoneId, depth,
    resTier: dc.resTier,
    nodeType: nodeType || 'oreVein',
    skill: skillName,
    resourceType: resType,
    name: flavoredName,
    spotName: flavoredSpot,
    baseName: tier.name,
    gatherLvl: tier.lvl,
    reqLvl: gatherReqLvl(nodeType || 'oreVein', tier.lvl),   /* v2.3.3038 */
    color: nodeType === 'tree' ? tier.canopyColor : nodeType === 'fishSpot' ? '#3498DB' : tier.streakColor,
    emoji: nodeType === 'tree' ? '🪓' : nodeType === 'fishSpot' ? '🎣' : '⛏️',
    hp: tier.hp, maxHp: tier.hp,
    respawnTime, alive: true, respawnAt: 0,
    xp, element: elem,
    gemName: res?.gem || null,
    gemColor: res?.gemColor || null,
    _tier: tier,
    _tierIdx: tiersTable.indexOf(tier),
  };
}

/* Hard cap on resource nodes per zone, applied AFTER the per-depth
   nodeCount.  v2.3.1346: 6 -> 9 — the uniform 3-of-each config below
   needs all nine slots. */
const MAX_NODES_PER_ZONE = 9;

/* v2.3.1346 (owner): EVERY resource appears 3 times in EVERY zone —
   mirrors the server's _getZoneNodeConfig (server/src/gathering.js);
   keep the two together. */
const ZONE_NODE_CONFIG = {};

export function spawnGatherNodes(zoneId, depth) {
  const zone = ZONES[zoneId];
  /* Defensive: never spawn nodes in town (already filtered via
     zone.safe) or any zone explicitly flagged no-resources.  The
     zone.safe check has been here since the original spawn logic;
     keep both for belt + suspenders. */
  if (!zone || zone.safe || zoneId === 'town') return [];
  /* v2.3.2978: nor in a zone of other zones' monsters (the Wheel, `homes`):
     the server spawns it no nodes, and this legacy layout would scatter a
     tree, a pool and a vein at random over 43,008 px of it, sea included.
     Fishing from its water is its own round. */
  if (Array.isArray(zone.homes)) return [];
  /* v2.3.1346 (owner): uniform 3-of-each for every combat zone. */
  /* v2.3.1592: one of each resource per zone (owner).  MIRROR of the server's
     gathering.js _getZoneNodeConfig — that one is authoritative for what
     actually spawns; this default only shapes the legacy client-local layout.
     Keep the two together. */
  const cfg = ZONE_NODE_CONFIG[zoneId] || { treeCt: 1, fishCt: 1, oreCt: 1 };
  const nodes = [];
  const W = zone.w * TILE, H = zone.h * TILE;
  /* 8-tile inset from every edge so harvestable resources stay
     comfortably inside the playable map and never appear in the
     out-of-bounds black border. */
  const margin = 8 * TILE;

  /* v2.3.1444 (owner): minimum gap between nodes so their prompt menus
     never stack — rejection-sample up to 40 rolls, keep the best-spread
     candidate as the fallback (mirror of the server's _spawnZoneNodes in
     server/src/gathering.js; keep the two together). */
  const MIN_NODE_GAP = 6 * TILE;
  const placeNode = (type, tierBias) => {
    const yCenter = H - margin - tierBias * (H - margin * 2);
    let x = 0, y = 0, bestD = -1;
    for (let att = 0; att < 40; att++) {
      const cy = Math.max(margin, Math.min(H - margin, yCenter + (Math.random() - 0.5) * TILE * 6));
      const cx = margin + Math.random() * (W - margin * 2);
      let dMin = Infinity;
      for (const o of nodes) dMin = Math.min(dMin, Math.hypot(o.x - cx, o.y - cy));
      if (dMin > bestD) { bestD = dMin; x = cx; y = cy; }
      if (dMin >= MIN_NODE_GAP) break;
    }
    /* Pin tier 1 to match the server's _spawnZoneNodes (entry-level
       zones are all tier 1 today).  Without the force, createGatherNode
       random-rolls the shallow tier set and a brief flash of the wrong
       tier appears before the server's zone_nodes replaces. */
    const _n = createGatherNode(zoneId, depth || 'shallow', x, y, type, 1);
    /* v2.3.253: assign a stable id so _startExtraction and the
       extraction tick can find this node again. Server-spawned nodes
       carry their own id; local-spawn nodes were missing it, which
       broke the v2.3.229 extraction loop in SP (the tick's
       find(n => n.id === undefined) matched node[0], not the tapped
       node, and the walk-away cancel fired instantly). */
    _n.id = `${zoneId}-${type}-${nodes.length}`;
    nodes.push(_n);
  };

  for (let i = 0; i < cfg.treeCt; i++) placeNode('tree', i / Math.max(1, cfg.treeCt - 1));
  for (let i = 0; i < cfg.fishCt; i++) placeNode('fishSpot', i / Math.max(1, cfg.fishCt - 1));
  for (let i = 0; i < cfg.oreCt; i++) placeNode('oreVein', i / Math.max(1, cfg.oreCt - 1));
  return nodes;
}

/* ZONE_RESOURCES is in items.js */

/* ═══ v2.3.1680: TOOLS GATE GATHERING ═══
 * Owner: "gate and hide resource extraction for woodcutting, fishing, and
 * mining behind a mayor bro quest where it only becomes visible after giving
 * you the quest and equipment."
 *
 * One tool per gathering skill, held as an ordinary inventory item.  MIRRORS
 * server/src/gathering.js _GATHER_TOOL_FOR_SKILL — the server refuses the
 * harvest, this decides whether the node is drawn or tappable at all.  Two
 * halves of one rule: hiding without refusing would be a lie a modified
 * client could walk through, and refusing without hiding would be a node that
 * looks harvestable and silently does nothing.
 *
 * Anything not listed is UNGATED, so a future gathering skill is not silently
 * locked out by omission. */
export const GATHER_TOOL_FOR_SKILL = {
  woodcutting: 'woodcutting_axe',
  fishing: 'fishing_pole',
  mining: 'mining_pickaxe',
};

/** Node type -> the skill that works it.  Mirrors the server's
 *  _harvestSkillName. */
export function gatherSkillForNodeType(nodeType) {
  if (nodeType === 'tree') return 'woodcutting';
  if (nodeType === 'fishSpot') return 'fishing';
  return 'mining';
}

/** Can this player work this node type yet?  True when the skill is not
 *  tool-gated at all. */
export function hasGatherTool(rpg, nodeType) {
  const skill = gatherSkillForNodeType(nodeType);
  const key = Object.prototype.hasOwnProperty.call(GATHER_TOOL_FOR_SKILL, skill)
    ? GATHER_TOOL_FOR_SKILL[skill] : null;
  if (!key) return true;
  return !!(rpg && rpg.inventory && (rpg.inventory[key] || 0) > 0);
}

/* v2.3.7041: `?seenpines=0` gives the old rule back (the commons' pines
   hidden without an axe); read once, as the page's other switches are */
const SEEN_PINES_ON = (() => { try { return !sw('seenpines'); } catch (e) { return true; } })();

/** v2.3.7041 (card TRE part 2; the owner: "Yes show pines"): is this node
 *  DRAWN and SOLID for this player?  Every node you hold the tool for, and,
 *  without it, the town's and the commons' pines (game/nodeSeen.js).  Being
 *  a target, a label or a mark is still hasGatherTool's. */
/** v2.3.7041: "You need the axe" (src/data/say/seenPines.js; no tap named,
 *  so the same on a computer: say() would change nothing), for BroTown's
 *  tap and Attack press (game/nodeSeen.js tryWithoutTool, pressWithoutTool) */
export const NEED_AXE_TEXT = SEEN_PINES_SAY['seenPines.needAxe'];
/* v2.3.7041 (after main's merge, 12-03): nodeSeen.js's two tries reach BroTown and
   desktopControls through @/data/index.js with the word -- an import line fewer
   in BroTown, whose statements are at their line (four-lines) */
export { tryWithoutTool, pressWithoutTool,
  setTownPinesCap /* v2.3.7042 (card TRE part 4): caps.townpines, for wsClient's state_sync */ } from '../game/nodeSeen.js';

export function nodeShown(rpg, node) {
  return nodeSeen(node, hasGatherTool(rpg, node && node.nodeType), SEEN_PINES_ON);
}

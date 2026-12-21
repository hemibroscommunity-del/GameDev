/* ═══ v2.3.6938: THE ZERO-SCROLL CODEX'S ENTRIES (card OG part 18) ═══
 *
 * The owner's wireframe (2026-12-01, "BroTown v9.5 (Zero-Scroll Codex:
 * Monsters, Loot Tables & NPCs)") has four folder tabs, Monsters | NPCs |
 * Gather | Items, each a list of entries with a tile (a picture and a small
 * badge) and a card.  This builds three of them FROM THE PAGE'S OWN TABLES,
 * never beside them (the fourth, the townsfolk, reads gameDisplay.js and is
 * dash/codexFolk.js):
 *
 *   monsters  the Codex's nine (src/data/monsterCodex.js), in its order: met
 *             (the game's rule, codexView.js codexMet: one kill) its name, its
 *             levels, land and type, its element and its status, your kills,
 *             and its LOOT TABLE (src/game/lootRows.js lootPage, the one drop
 *             table the mirror audit holds to the worker); not met "???", its
 *             land, "Not met yet", and no loot.  The wireframe's HP, ATK, DEF,
 *             XP and weakness are LEFT OUT: no monster has a health or damage
 *             number of its own on the page (its level is its land's), no
 *             kill's XP is held here and the game has no weaknesses.  Its tile
 *             badge is your kills, not "Lv N": every monster spans its land's
 *             levels (1-40), so a level would say the same on all nine;
 *   gather    the three gatherings the world grows, five tiers each (the
 *             tiers with a level in lifeSkills.js GATHER_REQ_LVL, the
 *             mirror-audited table): the level it asks, the XP a harvest
 *             starts from (GATHER_TIER_XP, also mirrored) and its YIELD, the
 *             tier's own item.  The wireframe's Respawn and bonus drops are
 *             LEFT OUT: neither is held on the page;
 *   items     every item the other two name, each once (the monsters' drops,
 *             then the gatherings' yields), with DROPPED BY / SOURCE turned
 *             round from them (one reverse index per open Codex). The
 *             wireframe's rarity word and sell price are LEFT OUT: a drop has
 *             no rarity of its own (a gear piece rolls its grade as it drops)
 *             and Diego's prices are the worker's.
 *
 * The caller hands in what only the page knows: each kind's kills and NEW,
 * the worker's caps for the loot (killroll, shardcrack), and the bag's own
 * readers for an item's name, picture and line (InventoryPanel.jsx,
 * itemPageOpen.js), so an item reads the same here as in the bag.
 *
 * No React and no game state (node tests it: tools/guards/codex-grid.test.mjs). */
import { CODEX_KINDS, CODEX_ENTRIES, CODEX_ELEMENTS } from '../data/monsterCodex.js';
import { codexDropsFor } from '../data/codexDrops.js';
import { MINING_TIERS, WOODCUTTING_TIERS, FISHING_TIERS, GATHER_REQ_LVL, harvestBaseXp } from '../data/lifeSkills.js';
import { landLevelsText } from '../data/wheelSignposts.js';
import { lootPage } from './lootRows.js';
import { codexMet, codexLandName } from './codexView.js';
import { say } from '../game/say.js';   /* spelt by its folder (guards/say.test reads the path) */
import { SAY } from '../data/say/codexGrid.js';
import { SAY as SAY_CX } from '../data/say/monsterCodex.js';

const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const fn = (f, d) => (typeof f === 'function' ? f : d);
const call = (f, a, d) => { try { const v = f(a); return v == null ? d : v; } catch (e) { return d; } };

/* the three gatherings, in the Skills tab's order */
const GATHERS = Object.freeze([
  Object.freeze({ node: 'oreVein', prefix: 'ore', tiers: MINING_TIERS }),
  Object.freeze({ node: 'tree', prefix: 'wood', tiers: WOODCUTTING_TIERS }),
  Object.freeze({ node: 'fishSpot', prefix: 'fish', tiers: FISHING_TIERS }),
]);
function skillWord(node) {
  switch (node) {
    case 'oreVein': return say(SAY, 'codexGrid.skillMining');
    case 'tree': return say(SAY, 'codexGrid.skillWoodcutting');
    default: return say(SAY, 'codexGrid.skillFishing');
  }
}
function kindWord(node) {
  switch (node) {
    case 'oreVein': return say(SAY, 'codexGrid.kindOre');
    case 'tree': return say(SAY, 'codexGrid.kindWood');
    default: return say(SAY, 'codexGrid.kindFish');
  }
}

/** A harvest's bag key, as the worker builds it from the tier's name
 *  (gathering.js _harvestNameForTier): "ore_black_steel_ore", "wood_pine_log". */
export function harvestKey(prefix, name) {
  return prefix + '_' + String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

/** The monsters' entries.  `opts`: countsOf(kind) [kills, ...], freshOf(kind),
 *  shared / crack (the worker's caps), nameOf(drop) (the one item page's namer). */
export function codexMonsters(opts) {
  const o = opts || {};
  const countsOf = fn(o.countsOf, () => [0, 0]);
  const freshOf = fn(o.freshOf, () => []);
  const out = [];
  for (const kind of CODEX_KINDS) {
    const e = CODEX_ENTRIES[kind];
    if (!e) continue;
    const kills = Math.max(0, Math.floor(Number(call(countsOf, kind, [0])[0]) || 0));
    const met = codexMet(kills);
    const land = codexLandName(e.home);
    if (!met) {
      out.push(Object.freeze({ id: kind, kind, met: false, name: say(SAY_CX, 'monsterCodex.unknownName'), badge: say(SAY_CX, 'monsterCodex.unknownName'),
        sub: Object.freeze([landLevelsText(), land, say(SAY_CX, 'monsterCodex.cardNotMet')]), hint: say(SAY_CX, 'monsterCodex.lockedHint'),
        chips: Object.freeze([]), loot: Object.freeze([]), fresh: false }));
      continue;
    }
    const el = has(CODEX_ELEMENTS, e.element) ? CODEX_ELEMENTS[e.element] : null;
    const chips = [];
    if (el) chips.push(Object.freeze({ id: 'element', text: el.name + ' · ' + el.status, icon: el.icon }));
    chips.push(Object.freeze({ id: 'kills', text: say(SAY, 'codexGrid.kills', { n: kills }) }));
    const page = lootPage(kind, { shared: !!o.shared, crack: !!o.crack, nameOf: o.nameOf });
    const fresh = call(freshOf, kind, []);
    out.push(Object.freeze({
      id: kind, kind, met: true, name: e.name, badge: '×' + kills,
      sub: Object.freeze([landLevelsText(), land, e.type]), hint: '',
      chips: Object.freeze(chips),
      loot: Object.freeze(page.rows.map((r) => Object.freeze({ id: r.key, key: r.key, name: r.name, art: r.art, chance: r.chance }))),
      fresh: Array.isArray(fresh) && fresh.length > 0,
    }));
  }
  return Object.freeze(out);
}

/** The gatherings' entries: each grown tier of each gathering. */
export function codexGathers(opts) {
  const o = opts || {};
  const artOf = fn(o.artOf, () => null);
  const nameOf = fn(o.nameOf, () => '');
  const out = [];
  for (const g of GATHERS) {
    const row = has(GATHER_REQ_LVL, g.node) ? GATHER_REQ_LVL[g.node] : null;
    if (!row) continue;
    for (const t of g.tiers) {
      if (!has(row, t.lvl)) continue;   /* a tier the world does not grow is not an entry */
      const need = Math.max(1, Math.floor(Number(row[t.lvl]) || 1));
      const key = harvestKey(g.prefix, t.name);
      const name = call(nameOf, key, '') || t.name;
      const skill = skillWord(g.node);
      out.push(Object.freeze({
        id: g.node + ':' + t.lvl, node: g.node, tier: t.lvl, key, name, art: call(artOf, key, null),
        level: need, badge: say(SAY, 'codexGrid.lvShort', { n: need }), skill,
        sub: Object.freeze([say(SAY, 'codexGrid.needs', { skill, n: need }), kindWord(g.node)]),
        chips: Object.freeze([Object.freeze({ id: 'xp', text: say(SAY, 'codexGrid.xp', { n: harvestBaseXp(t.lvl) }) })]),
        yields: Object.freeze([Object.freeze({ id: key, key, name, art: call(artOf, key, null), chance: say(SAY, 'codexGrid.everyHarvest') })]),
      }));
    }
  }
  return Object.freeze(out);
}

/** The items: every drop and yield the other tabs name, once, with their
 *  sources.  `opts` as codexMonsters' and codexGathers', and
 *  metOf(kind), descOf(key), typeOf(key), and the two lists already built
 *  (`monsters`, `gathers`; built here when not given). */
export function codexItems(opts) {
  const o = opts || {};
  const monsters = Array.isArray(o.monsters) ? o.monsters : codexMonsters(o);
  const gathers = Array.isArray(o.gathers) ? o.gathers : codexGathers(o);
  const descOf = fn(o.descOf, () => '');
  const metOf = fn(o.metOf, (k) => { const m = monsters.find((x) => x.kind === k); return !!(m && m.met); });
  const seen = new Map();
  const families = new Map();
  const fieldSources = new Map();
  /* every monster's whole table, met or not: an item's sources are the item's facts */
  for (const kind of CODEX_KINDS) {
    const page = lootPage(kind, { shared: !!o.shared, crack: !!o.crack, nameOf: o.nameOf });
    const met = !!metOf(kind);
    const name = met ? CODEX_ENTRIES[kind].name : say(SAY_CX, 'monsterCodex.unknownName');
    for (const r of page.rows) {
      if (!r.key) continue;
      if (!seen.has(r.key)) seen.set(r.key, { id: r.key, key: r.key, name: r.name, art: r.art, type: r.type, desc: r.desc || '', graded: r.graded });
      if (!families.has(r.key)) families.set(r.key, []);
      families.get(r.key).push(Object.freeze({ tab: 'monsters', id: kind, kind, name, chance: r.chance, met }));
    }
  }
  // The dashboard can open a species from its item. Index these tables
  // once, not once for every item times every species.
  for (const field of o.field || []) {
    for (const r of codexDropsFor(field.id, o) || []) {
      if (!seen.has(r.key)) seen.set(r.key, { id: r.key, key: r.key, name: r.name, art: r.icon, type: r.type, desc: r.desc, graded: !!r.graded });
      if (!fieldSources.has(r.key)) fieldSources.set(r.key, []);
      fieldSources.get(r.key).push(Object.freeze({
        tab: 'bestiary', id: field.id, kind: field.id, name: field.name, chance: r.pct, met: true,
      }));
    }
  }
  for (const g of gathers) {
    if (seen.has(g.key)) continue;
    seen.set(g.key, { id: g.key, key: g.key, name: g.name, art: g.art, type: kindWord(g.node), desc: '', graded: false });
  }
  const out = [];
  for (const it of seen.values()) {
    const sources = families.get(it.key) || [];
    for (const g of gathers) {
      if (g.key === it.key) sources.push(Object.freeze({ tab: 'gather', id: g.id, name: g.skill, art: g.art, chance: say(SAY, 'codexGrid.lv', { n: g.level }), met: true }));
    }
    const desc = it.desc || call(descOf, it.key, '') || '';
    // Preserve the native sources for family and quest links. The
    // dashboard item shows painted sources wherever the field has them.
    const field = fieldSources.has(it.key) ? Object.freeze(fieldSources.get(it.key)) : null;
    out.push(Object.freeze({ ...it, desc, sources: sources.length || !field ? Object.freeze(sources) : field, field }));
  }
  return Object.freeze(out);
}

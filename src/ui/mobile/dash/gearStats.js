/* ═══ v2.3.4151: THE GEAR TAB'S NUMBERS ═══
 *
 * The middle panel's STATS (GearTab.jsx): what one piece of gear is worth, a
 * comparison of a bag piece against what is in its slot now -- the owner's
 * "current versus prospective stats with green increases and red decreases
 * before equipping it" -- and your own numbers when nothing is picked.
 *
 * NOT A SECOND FORMULA.  Every number is read through the readers the item
 * card and the Character page already print with: calcDisplayDmgRange and
 * calcDisplayDps for a weapon (the item card's "vs equipped" DPS), the
 * weapon card's reach (equipModel getEquipContribs: WEAPON_TYPES.range
 * through the lane's multiplier, clamped at 250 px, in tiles), getArmorPieceDr
 * for armour (its damage cut) and calcBlockReduction for a shield (its block),
 * deriveHeroStats and combinedDamageCut for the character.  So the comparison and the card cannot
 * disagree about the same piece.
 *
 * Pure: relative imports of src/data and heroModel only, so a node test reads
 * it (server/test/gear-tab.test.mjs).  Never throws: a number it cannot read
 * is left out, never printed as NaN.
 */
import {
  calcDisplayDmgRange, calcDisplayDps, getArmorPieceDr, getArmorDrPct, calcBlockReduction,
  WEAPON_TYPES, SWING_RANGE, bowRangeMult, meleeRangeMult, staffRangeMult, toDisplayHp,
} from '../../../data/gameSystems.js';
import { getShieldStats } from '../../../data/items.js';
import { isBlockByHitOn, shieldOrdinaryCost, shieldSavingPct } from '../../../data/blockByHit.js';   /* v2.3.6987 */
import { say } from '../../../game/say.js';   /* v2.3.6987: the shield's new words, in the one table */
import { SAY as SAY_C } from '../../../data/say/compare.js';
import { TILE } from '../../../data/constants.js';
import { prog3Live, prog3MoveMult, prog3CharLevel } from '../../../data/prog3.js';
import { combinedDamageCut } from '../sheet/heroStatPills.js';
import { deriveHeroStats } from '../sheet/heroModel.js';

const fmt1 = (n) => {
  const r = Math.round((Number(n) || 0) * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};
const pct1 = (v) => {
  const n = (Number(v) || 0) * 100;
  return n > 0 && n < 10 ? n.toFixed(1) : String(Math.round(n));
};
const safe = (fn, dflt) => { try { const v = fn(); return v == null ? dflt : v; } catch (e) { return dflt; } };

/* v2.3.4151: the damage cut is heroStatPills' combinedDamageCut (PR #1350,
   v2.3.3896: what of a hit gets through your Defense -- never below
   PROG3.FLOOR of the base, the floor widened by Dodge -- and then your
   armour), imported, so the Gear tab and the Character page say one number. */

/* A weapon's reach in tiles, the weapon card's own rule (equipModel). */
function reachTiles(R, wpn) {
  const t = wpn && WEAPON_TYPES[wpn.type];
  if (!t) return 0;
  const mult = t.type === 'ranged' ? bowRangeMult(R) : wpn.type === 'staff' ? staffRangeMult(R) : meleeRangeMult(R);
  return Math.min(250, Math.round((t.range || SWING_RANGE) * mult)) / TILE;
}

/** A weapon's rows: Damage, DPS, Speed (swings a second), Range (tiles).
 *  Each row { k, v (what is printed), n (the number compared) }. */
export function weaponRows(R, wpn) {
  if (!wpn) return [];
  const range = safe(() => calcDisplayDmgRange(R || {}, wpn), null);
  if (!range) return [];
  const rows = [
    { k: 'Damage', v: String(range.text).replace('-', '–'), n: (range.min + range.max) / 2 },
    { k: 'DPS', v: fmt1(safe(() => calcDisplayDps(R || {}, wpn), 0)), n: Number(safe(() => calcDisplayDps(R || {}, wpn), 0)) || 0, d: 1 },
  ];
  if (range.cdMs) rows.push({ k: 'Speed', v: fmt1(1000 / range.cdMs) + '/s', n: 1000 / range.cdMs, d: 1, u: '/s' });
  const reach = safe(() => reachTiles(R || {}, wpn), 0);
  if (reach) rows.push({ k: 'Range', v: fmt1(reach), n: reach, d: 1 });
  return rows;
}

/** A shield's rows: Block (the share of a hit it stops), Stamina, Defence. */
export function shieldRows(sh) {
  if (!sh) return [];
  const ss = safe(() => getShieldStats(sh), null);
  /* ═══ v2.3.6987 (card PTS, part 9): WHAT A BLOCK COSTS, NOT A BLOCK % ═══
     The owner, 2026-12-02: "One bar" -- the Energy bar is the shield's hp, a
     blocked hit drains it by how hard it hits, a better shield loses less.
     Against a worker that says so (caps.blockByHit) the card shows what an
     ordinary blocked hit of your level costs with this shield (lower is
     better: `lo`), and what it saves against the full price when it saves
     anything -- never the Block % and Defence, which nothing in a fight
     reads (a blocked hit is stopped whole). */
  if (isBlockByHitOn()) {
    const cost = safe(() => shieldOrdinaryCost(sh), null);
    const save = safe(() => shieldSavingPct(sh), 0);
    const out = [];
    if (cost != null) out.push({ k: say(SAY_C, 'compare.blockCostRow'), v: say(SAY_C, 'compare.blockCostValue', { n: cost }), n: cost, lo: 1 });
    if (save > 0) out.push({ k: say(SAY_C, 'compare.blockSaves'), v: save + '%', n: save, u: '%' });
    if (ss && ss.staminaBonus) out.push({ k: 'Stamina', v: '+' + ss.staminaBonus, n: ss.staminaBonus });
    return out;
  }
  const block = safe(() => calcBlockReduction(0, sh), 0);
  const rows = [{ k: 'Block', v: Math.round(block * 100) + '%', n: Math.round(block * 100), u: '%' }];
  if (ss && ss.staminaBonus) rows.push({ k: 'Stamina', v: '+' + ss.staminaBonus, n: ss.staminaBonus });
  if (ss && ss.flatDef) rows.push({ k: 'Defence', v: '+' + fmt1(ss.flatDef), n: ss.flatDef, d: 1 });
  return rows;
}

/** A chest or legs piece's row: its damage cut (`slot` 'chest' or 'legs'). */
export function armourRows(piece, slot) {
  if (!piece) return [];
  const dr = safe(() => getArmorPieceDr(piece, slot), 0);
  return [{ k: 'Damage cut', v: fmt1(dr * 100) + '%', n: dr * 100, d: 1, u: '%' }];
}

/** The rows of whatever a Gear-tab target is.  `t` is one of
 *  { kind:'weapon', wpn } { kind:'shield', shield } { kind:'chest'|'legs', armor }. */
export function rowsFor(R, t) {
  if (!t) return [];
  if (t.kind === 'weapon') return weaponRows(R, t.wpn);
  if (t.kind === 'shield') return shieldRows(t.shield);
  if (t.kind === 'chest' || t.kind === 'legs') return armourRows(t.armor, t.kind);
  return [];
}

/** "old → new" for each stat, with the difference: { k, old, now, diff,
 *  tone } where tone is 1 (better: the new one is higher), -1 (worse) or 0.
 *  Every stat here is better higher.  A stat only one side has compares
 *  against nothing ('—'). */
/** v2.3.4191: the Gear tab's comparison -- compareRows, with a stat the worn
 *  piece lacks (or an empty slot) read as 0, so a gain over nothing shows as
 *  the gain it is ("+42%", green), never as no change.  The orchestrator's
 *  call (2026-11-04): "when the worn piece LACKS the stat, read it as 0 and
 *  SHOW the green ▲ +42%"; equal stays "=" ("--" on the pill). */
export function gainRows(oldRows, newRows) {
  const have = Object.create(null);
  for (const r of oldRows || []) have[r.k] = 1;
  const zeros = (newRows || []).filter((r) => !have[r.k] && Number.isFinite(r.n) && !r.lo).map((r) => ({ k: r.k, v: '0', n: 0, d: r.d, u: r.u }));
  return compareRows([...(oldRows || []), ...zeros], newRows);
}

export function compareRows(oldRows, newRows) {
  const by = Object.create(null);
  for (const r of oldRows || []) by[r.k] = r;
  const out = [];
  const seen = Object.create(null);
  for (const r of newRows || []) {
    seen[r.k] = 1;
    const o = by[r.k];
    const dec = r.d || (o && o.d) || 0;
    const step = dec ? 10 : 1;
    const diffN = o ? Math.round((r.n - o.n) * step) / step : null;
    const tone0 = diffN == null ? 0 : diffN > 0 ? 1 : diffN < 0 ? -1 : 0;
    const tone = (r.lo || (o && o.lo)) ? -tone0 : tone0;   /* v2.3.6987: a cost (`lo`) is better lower */
    /* v2.3.4191: the change reads like its value -- the value's own
       formatter (fmt1: no ".0") and its unit (`u`: '%', '/s'), so "42%"
       shows "+42%", never "+42.0" */
    const unit = r.u || (o && o.u) || '';
    const mag = diffN == null ? '' : (dec ? fmt1(Math.abs(diffN)) : String(Math.abs(diffN))) + unit;
    out.push({
      k: r.k, old: o ? o.v : '—', now: r.v,
      diff: diffN == null ? '' : diffN === 0 ? '=' : (diffN > 0 ? '+' : '−') + mag,
      tone,
    });
  }
  for (const o of oldRows || []) {
    if (seen[o.k]) continue;
    out.push({ k: o.k, old: o.v, now: '—', diff: '', tone: -1 });
  }
  return out;
}

/** Your own numbers, STATS with nothing picked: the damage cut, the three
 *  pools, the weapon in hand's damage, speed, range and crit, dodge and move
 *  speed.  [{ k, v, key }] */
export function myStatRows(R) {
  R = R || {};
  const d = safe(() => deriveHeroStats(R), {});
  const wr = d.wpn ? weaponRows(R, d.wpn) : [];
  const w = Object.create(null);
  for (const r of wr) w[r.k] = r.v;
  const cut = combinedDamageCut(d.defPct, d.armorDr != null ? d.armorDr : safe(() => getArmorDrPct(R), 0), d.dodge);
  const move = safe(() => (prog3Live(R) ? prog3MoveMult(R) : 1), 1);
  return [
    { key: 'cut', k: 'Damage cut', v: '−' + pct1(cut) + '%' },
    { key: 'hp', k: 'HP', v: String(toDisplayHp(Number(R.maxHp) || 100)) },
    { key: 'energy', k: 'Energy', v: String(Math.round(Number(R.maxStamina) || 100)) },
    { key: 'mana', k: 'Mana', v: String(Math.round(Number(R.maxMana) || 100)) },
    { key: 'damage', k: 'Damage', v: w.Damage || '—' },
    { key: 'speed', k: 'Speed', v: w.Speed || '—' },
    { key: 'range', k: 'Range', v: w.Range || '—' },
    { key: 'crit', k: 'Crit', v: pct1(d.crit) + '%' },
    { key: 'dodge', k: 'Dodge', v: pct1(d.dodge) + '%' },
    { key: 'move', k: 'Move', v: '+' + Math.round(((Number(move) || 1) - 1) * 100) + '%' },
  ];
}

/* v2.3.4151: the Gear tab's overview card heads itself "<name> Lv N". */
/** The character level: the worker's own rpg.level (prog3.js sets it to
 *  _prog3CharLevel), the number the status frame's badge shows, so the two
 *  never disagree; prog3CharLevel (its mirror) only for a blob without one. */
export function charLevel(R) {
  R = R || {};
  const own = Math.floor(Number(R.level) || 0);
  if (own >= 1) return own;
  return safe(() => (prog3Live(R) ? prog3CharLevel(R) : 1), 1);
}

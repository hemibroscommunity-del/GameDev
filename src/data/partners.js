/* ═══ v2.3.6985: EVERY STAT HAS A PARTNER -- THE PAGE'S COPY (card PTS PR 6) ═══
 *
 * MIRROR of server/src/partners.js (card PTS PR 4, v2.3.6983; mirror-audit
 * holds the share, the two numbers and the 13 rows' names).  The owner,
 * 2026-12-02: "each allocable skill should have a reason why it could be the
 * most preferred ... It could reach full synergy potential with certain items
 * equipped or combinations of things and remain somewhat underpowered until
 * then though"; "Go recommended build on the 6 points" (about 11:17 UTC).
 * The design: docs/specs/six-points.md (b), (c) and (g) 5.
 *
 * THE RULE.  Each of the 13 stats has ONE partner (a thing worn, or one
 * pairing).  Without it the stat buys FOUR FIFTHS of what it buys with it.
 * The worker rolls, cuts and fills its bars that way; the page's readers
 * (prog3.js, gameSystems.js recalcDerived) predict the same numbers, and the
 * Points window says each stat's partner and whether you have it.
 *
 * WHAT IT READS: the page's own copy of the character (`rpg`: the weapon of
 * the lane, its rung, hardness and gems; the chest piece, greaves, shield and
 * amulet; the mana bar's blocks) and two facts the page keeps beside it (a
 * meal running, a pet out), handed over by setPartnerWorld (BroTown.jsx).  A
 * page that knows neither (node, a test) reads no meal and no pet, as the
 * worker does for a character with none.
 *
 * GATED on caps.partners (rule 19): against an older worker, or one with
 * `partners: false` in its live flags (it then says nothing), every stat
 * reads full strength, as before; the Points window shows no partner line.
 * Display and prediction only: nothing is ever sent on it, and the worker's
 * honesty bounds read full strength whatever the page thinks.
 *
 * Imports only the elements' table: prog3.js and gameSystems.js read this
 * (no cycle).  Power's "weapon of your level" asks the page's own equip gate
 * (gameSystems.js canEquipItem, the worker's _prog3EquipOk's mirror), handed
 * over by setPartnerRungWant for the same reason. */
import { ELEMENTS } from './elements.js';

const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);

/** What a stat buys without its partner: four fifths (server PARTNER_SHARE). */
export const PARTNER_SHARE = 0.8;

export const PARTNERS = Object.freeze({
  SHARE: PARTNER_SHARE,
  /* Power's "weapon of your level": the best rung the skill may wear, never
     past the forge's top rung today (obsidian / ironbark, index 5) */
  TOP_RUNG: 5,
  /* Special's pairing: a mana bar of this many blocks */
  SPECIAL_BLOCKS: 6,
});

/* the 13, in the Points window's order of a lane (the weapon's six) and the body (the seven) */
export const PARTNER_STATS = Object.freeze(['dmg', 'luck', 'special', 'elem', 'aspd', 'range', 'hp', 'def', 'dodge', 'eres', 'stam', 'mana', 'move']);
/* the bars: a point counts four fifths (the recompute reads them) */
export const PARTNER_POOLS = Object.freeze(['hp', 'stam', 'mana']);

/* ── the switch: caps.partners (wsClient.js) ── */
var _on = false;
export function setPartnersEnabled(on) { _on = !!on; }
export function isPartnersEnabled() { return _on; }

/* ── the two facts the page keeps beside the character: () => { meal, pet } ── */
var _world = null;
export function setPartnerWorld(fn) { _world = typeof fn === 'function' ? fn : null; }
function worldFact(k) {
  if (!_world) return false;
  try { var w = _world(); return !!(w && w[k]); } catch (e) { return false; }
}
/* ── Power's rung: (rpg, lane) => the tierMult a weapon of your level carries ── */
var _rungWant = null;
export function setPartnerRungWant(fn) { _rungWant = typeof fn === 'function' ? fn : null; }

const LANE_SLOT = Object.freeze({ sword: 'weapon', bow: 'rangedWeapon', staff: 'staffWeapon' });
export function partnerLane(cat) { return (cat === 'bow' || cat === 'staff') ? cat : 'sword'; }
const piece = (v) => !!v && typeof v === 'object';
function weaponOf(rpg, cat) {
  var w = rpg && rpg[LANE_SLOT[partnerLane(cat)]];
  return piece(w) ? w : null;
}
/* the gems set in a weapon: its two elements, each a real element or nothing */
function gemsOf(w) {
  var out = [];
  for (var k of ['element1', 'element2']) {
    var e = w && w[k];
    if (typeof e === 'string' && own(ELEMENTS, e)) out.push(e);
  }
  return out;
}
function weaponAtLevel(rpg, cat) {
  var w = weaponOf(rpg, cat);
  if (!w) return false;
  if (!_rungWant) return true;   /* no gate known: never a cut the worker would not make for the rung */
  var want = _rungWant(rpg, partnerLane(cat));
  if (!(typeof want === 'number' && Number.isFinite(want))) return true;
  var tm = Number(w.tierMult);
  return (Number.isFinite(tm) ? tm : 1) >= want - 1e-9;
}

/* ═══ THE 13 ROWS (server STAT_PARTNERS): has(rpg, cat) asks the page's copy ═══ */
export const STAT_PARTNER_HAS = Object.freeze({
  dmg: (rpg, cat) => weaponAtLevel(rpg, cat),
  luck: (rpg, cat) => { var w = weaponOf(rpg, cat); return !!w && Number(w.hardness) >= 1; },
  special: (rpg) => Number(rpg && rpg.manaBlocks) >= PARTNERS.SPECIAL_BLOCKS,
  elem: (rpg, cat) => gemsOf(weaponOf(rpg, cat)).length > 0,
  aspd: (rpg, cat) => gemsOf(weaponOf(rpg, cat)).indexOf('storm') >= 0,
  range: (rpg, cat) => gemsOf(weaponOf(rpg, cat)).indexOf('wind') >= 0,
  hp: () => worldFact('meal'),
  def: (rpg) => piece(rpg && rpg.armor),
  dodge: (rpg) => !piece(rpg && rpg.shield),
  eres: () => worldFact('pet'),
  stam: (rpg) => piece(rpg && rpg.shield),
  mana: (rpg) => piece(rpg && rpg.amulet),
  move: (rpg) => piece(rpg && rpg.legsArmor),
});

/** Does `rpg` hold the partner of `stat` (on the lane `cat` for a weapon stat)?
 *  The fact alone, whatever the switch (the Points window asks it only while
 *  the worker says caps.partners). */
export function partnerHas(rpg, stat, cat) {
  if (!rpg || typeof stat !== 'string' || !own(STAT_PARTNER_HAS, stat)) return true;
  return !!STAT_PARTNER_HAS[stat](rpg, cat);
}

/** 1 with the partner, PARTNER_SHARE without; 1 for everyone while the worker
 *  does not say caps.partners, for a character without prog3, and for a name
 *  that is not one of the 13 (server _statPartner). */
export function statPartner(rpg, stat, cat) {
  if (!_on || !rpg || !rpg.prog3) return 1;
  if (typeof stat !== 'string' || !own(STAT_PARTNER_HAS, stat)) return 1;
  return partnerHas(rpg, stat, cat) ? 1 : PARTNER_SHARE;
}

/** A cut (Defense, Dodge, Resist, Speed) at `share` of the hits it saves
 *  (server partnerCut, line for line): a 38 % cut reads 33 %, not 30 %. */
export function partnerCut(c, share) {
  if (!(share < 1) || !(c > 0)) return c;
  if (c >= 1) return c;
  return 1 - 1 / (1 + share * (c / (1 - c)));
}

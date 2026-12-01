/* ═══ v2.3.6925: A PLAYER'S SHEET, ON THE PHONE (card OG part 4) ═══
 *
 * The owner, 2026-12-01: "I like the concept of ATK and DEF and ELO" and
 * "inspect" players just changes the dashboard"; "yes make elo be your
 * strength number".  The worker works the numbers out (server/src/sheet.js,
 * power.js sheetOf); this file KEEPS what arrived, for a screen to read.  It
 * draws nothing.
 *
 *   sheetOwn()     your own: { v, power, at, melee: {atk, def, elo}, bow,
 *                  magic } or null -- from `power_sheet` (the join, then a
 *                  change of your build);
 *   sheetPeer()    the LAST inspected player, one at a time: { id, name, v,
 *                  power, at, melee, bow, magic, wl: {sword, bow, staff},
 *                  skills: {<ten life skills>: level}, worn: {sword, bow,
 *                  staff, chest, legs, cape, shield, amulet, gem} } -- or
 *                  { id, refused: 'gone' | 'busy' | 'off' | 'self', at }, or null;
 *                  dropped when that player leaves (wsClient's player_leave)
 *                  and at every state_sync;
 *   askSheet(S, id)  asks for one player's (sheet_ask, through the action
 *                  door), only against a worker that says caps.sheet;
 *   subscribeSheet(fn)  a screen follows both: returns the unsubscribe.
 *
 * ELO is the power index's score (Ranks' "Power"), ATK what of a style's
 * damage lands on the control a second (x10), DEF the effective health in
 * the control's own health: docs/specs/player-sheet.md.
 *
 * Probe: window.__btSheet() on a QA page -> { own, peer }.
 * No imports but the action door: node tests read it. */

import { act } from './actions.js';

export const SHEET_STYLES = Object.freeze(['melee', 'bow', 'magic']);
export const SHEET_WEAPONS = Object.freeze(['sword', 'bow', 'staff']);
export const SHEET_SLOTS = Object.freeze(['sword', 'bow', 'staff', 'chest', 'legs', 'cape', 'shield', 'amulet', 'gem']);
export const SHEET_REFUSALS = Object.freeze(['gone', 'busy', 'off', 'self']);   /* v2.3.6925: 'self', your own id */

const has = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const whole = (v) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, Number.MAX_SAFE_INTEGER) : 0;
};
const word = (v, max) => (typeof v === 'string' ? v.slice(0, max || 48) : '');

let _own = null;
let _peer = null;
let _asked = null;   /* the id last asked for: an answer for another is not kept */

const listeners = new Set();
function emit() { for (const fn of listeners) { try { fn(); } catch (_e) { /* a screen's own */ } } }

/** A screen follows the sheets: returns the unsubscribe. */
export function subscribeSheet(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The worker works sheets out (caps.sheet, read directly: caps-audit). */
export function sheetLive(S) {
  return !!(S && S._serverCaps && S._serverCaps.sheet);
}

function styles(p) {
  const out = { v: whole(p.v), power: 0 };
  for (const s of SHEET_STYLES) {
    const r = has(p, s) ? p[s] : null;
    out[s] = { atk: whole(r && r.atk), def: whole(r && r.def), elo: whole(r && r.elo) };
    if (out[s].elo > out.power) out.power = out[s].elo;
  }
  return out;
}

function piece(x) {
  if (!x || typeof x !== 'object') return null;
  const out = {};
  for (const k of ['name', 'type', 'gearBase', 'mat', 'quality', 'tier', 'gem', 'element1', 'element2', 'id']) {
    if (typeof x[k] === 'string' && x[k]) out[k] = word(x[k]);
  }
  for (const k of ['tierMult', 'hardness']) {
    const n = Number(x[k]);
    if (has(x, k) && Number.isFinite(n)) out[k] = n;
  }
  if (x.unrevealed) out.unrevealed = true;
  if (Array.isArray(x.els)) {
    out.els = x.els.filter((e) => typeof e === 'string' && e).slice(0, 2).map((e) => word(e));
    if (typeof x.hand === 'string') out.hand = word(x.hand, 8);
  }
  return Object.keys(out).length ? out : null;
}

/** Your own sheet, or null. */
export function sheetOwn() { return _own; }
/** The last inspected player's sheet (or refusal), or null. */
export function sheetPeer() { return _peer; }

/** `power_sheet` from the worker (wsClient's direct switch). */
export function onPowerSheet(p) {
  if (!p || typeof p !== 'object') return;
  _own = Object.freeze({ ...styles(p), at: Date.now() });
  emit();
}

/** `player_sheet` from the worker (wsClient's direct switch). */
export function onPlayerSheet(p) {
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !p.id) return;
  if (_asked !== null && p.id !== _asked) return;   /* an answer to an earlier tap */
  if (typeof p.refused === 'string') {
    _peer = Object.freeze({ id: p.id, refused: SHEET_REFUSALS.includes(p.refused) ? p.refused : 'gone', at: Date.now() });
    emit();
    return;
  }
  const wl = {};
  for (const k of SHEET_WEAPONS) wl[k] = Math.max(1, whole(has(p.wl, k) ? p.wl[k] : 1));
  const skills = {};
  if (p.skills && typeof p.skills === 'object') {
    for (const k of Object.keys(p.skills)) if (/^[A-Za-z]{1,24}$/.test(k)) skills[k] = Math.max(1, whole(p.skills[k]));
  }
  const worn = {};
  for (const k of SHEET_SLOTS) worn[k] = piece(has(p.worn, k) ? p.worn[k] : null);
  _peer = Object.freeze({ id: p.id, name: word(p.name), ...styles(p), wl, skills, worn, at: Date.now() });
  emit();
}

/** Ask the worker for one player's sheet: true when the ask left. */
export function askSheet(S, id) {
  if (!sheetLive(S) || typeof id !== 'string' || !id) return false;
  _asked = id;
  try { return act('sheet_ask', { id }) !== false; } catch (_e) { return false; }
}

/** That player left the world: their sheet goes. */
export function sheetPeerGone(id) {
  if (_peer && _peer.id === id) { _peer = null; _asked = null; emit(); }
}

/** A new join (state_sync): the peer's sheet goes; your own comes again. */
export function sheetReset() {
  _own = null; _peer = null; _asked = null;
  emit();
}

/* the probe a test reads (precheck qa-handles) */
try {
  if (typeof window !== 'undefined') window.__btSheet = () => ({ own: _own, peer: _peer });
} catch (_e) { /* no window in node */ }

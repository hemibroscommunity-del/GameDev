/* ═══ v2.3.6925: A PLAYER'S SHEET -- ATK, DEF AND ELO, AND INSPECTING A PLAYER (card OG part 4) ═══
 *
 * The owner, 2026-12-01, of a dashboard prototype: "I really like the system
 * prototyped here where "bro" is consolidated into one menu and "inspect"
 * players just changes the dashboard instead of a new overlay menu. I like
 * the concept of ATK and DEF and ELO. Also the tab to change views to life
 * skills."  Asked whether ELO is the strength number or a rating from wins
 * and losses: "Build it and yes make elo be your strength number".
 *
 * This is the worker's half (the screen is another part's):
 *
 *   THE NUMBERS (power.js sheetOf): a style each (melee, bow, magic) --
 *     ELO the power index's score, unchanged; ATK your side of the same
 *     simulated fight against the control (what of your damage lands on it a
 *     second, x10); DEF the other side (your effective health, in the
 *     control's own health).  Derived, never saved: no storage key.
 *
 *   YOUR OWN, `power_sheet` {v, power, melee, bow, magic}: at the join and
 *     when your build can have changed -- worked out only when the build's
 *     FINGERPRINT (the three weapon levels, the points placed, the seven
 *     worn pieces: what sheetOf reads) differs from the one last worked out,
 *     and sent only when the numbers differ from the ones this session was
 *     last sent.  The check rides `_sendPlayerState` (persistence.js), which
 *     every handler that changes a build already calls (an equip, a point, a
 *     level); nothing on the tick sends it, and nothing is written.  A
 *     recompute is about 3 ms (nine sides of the fight); a fingerprint is one
 *     JSON of the build, beside the dozens player_state already makes.
 *
 *   ANOTHER'S, `sheet_ask {id}` -> `player_sheet`: one player in the world
 *     (a live session), on a tap -- the three styles' numbers, the three
 *     weapon levels (`wl`), the ten life skills' levels (`skills`), and the nine worn slots in
 *     a public form (names, kinds, materials, grade, the gems: no bag, no
 *     gold, no weapon id, nothing of a login).  Refused, with why, for an id
 *     that is not in the world (`gone`; a lingering body or a leaving session
 *     too), your own id (`self`: yours come as power_sheet), past the pace
 *     (`busy`, SHEET.PACE: the asker's) and under the switch (`off`).  A fetch on the tap, never a stamp on
 *     every peer's blob: messages cost money.
 *
 * KILL SWITCH `sheet: false` in the live flags: `caps.sheet` is not
 * advertised (the phone asks nothing), no `power_sheet` goes, and an ask is
 * answered `off`.  `caps.sheet` is the index's version (POWER.V), as
 * `caps.power`.  Spec: docs/specs/player-sheet.md.
 */
import { POWER, sheetOf } from './power.js';
import { LIFE_SKILL_KEYS } from './migrations.js';
import { isUnrevealed } from './revealbag.js';

export const SHEET = Object.freeze({
  /* the asks one player may make: a burst of 8, then one every 3 s (a
     player tapping through a crowd), past it `busy` */
  PACE: Object.freeze({ BURST: 8, REFILL_MS: 3000 }),
  /* a worn piece's words and numbers, as the phone draws and names them */
  ITEM_STR: Object.freeze(['name', 'type', 'gearBase', 'mat', 'quality', 'tier', 'gem', 'element1', 'element2']),
  ITEM_NUM: Object.freeze(['tierMult', 'hardness']),
  STR_MAX: 48,
  /* the nine slots, the screen's names, and the piece each is */
  SLOTS: Object.freeze({
    sword: 'weapon', bow: 'rangedWeapon', staff: 'staffWeapon',
    chest: 'armor', legs: 'legsArmor', shield: 'shield', amulet: 'amulet',
  }),
  /* the weapon cell of each hand (the worker's activeSlot) */
  HAND: Object.freeze({ melee: 'weapon', ranged: 'rangedWeapon', staff: 'staffWeapon' }),
});

const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const BUILD = ['weapon', 'rangedWeapon', 'staffWeapon', 'armor', 'legsArmor', 'shield', 'amulet'];

/** What sheetOf reads of a player, as one string (xp left out: it moves on
 *  every hit and changes no number until a level). */
export function sheetFingerprint(ps) {
  const p = ps && ps.prog3;
  if (!p || !p.sk) return '';
  const lv = {};
  for (const k of Object.keys(p.sk)) lv[k] = p.sk[k] && p.sk[k].level;
  const parts = [lv, p.alloc || null, p.atk || null];
  for (const k of BUILD) parts.push(ps[k] || null);
  try { return JSON.stringify(parts); } catch (e) { return ''; }
}

/** A worn piece in its public form, or null. */
export function publicPiece(it) {
  if (!it || typeof it !== 'object') return null;
  const out = {};
  for (const k of SHEET.ITEM_STR) {
    const v = it[k];
    if (typeof v === 'string' && v) out[k] = v.slice(0, SHEET.STR_MAX);
  }
  for (const k of SHEET.ITEM_NUM) {
    const v = Number(it[k]);
    if (has(it, k) && Number.isFinite(v)) out[k] = Math.round(v * 100) / 100;
  }
  /* a piece not yet revealed keeps its grade from everyone (revealbag.js) */
  if (isUnrevealed(it)) { delete out.quality; out.unrevealed = true; }
  return Object.keys(out).length ? out : null;
}

const styles = (s) => {
  const z = { atk: 0, def: 0, elo: 0 };
  const out = { v: POWER.V, power: s ? s.power : 0 };
  for (const k of POWER.STYLES) out[k] = s && s[k] ? { atk: s[k].atk, def: s[k].def, elo: s[k].elo } : { ...z };
  return out;
};

export const sheetMethods = {
  /* the kill switch, read the lower-case way (TRAPS §117): on unless written false */
  _sheetOn() {
    const f = this._liveFlags;
    return !(f && typeof f === 'object' && has(f, 'sheet') && !f.sheet);
  },
  /* caps.sheet: the index's version, or nothing under the switch */
  _sheetCap() { return this._sheetOn() ? POWER.V : undefined; },

  /* this player's numbers, worked out again only when the build moved */
  _sheetFor(ps) {
    if (!ps || typeof ps !== 'object') return null;
    const memo = this._sheetMemo || (this._sheetMemo = new WeakMap());
    const fp = sheetFingerprint(ps);
    const m = memo.get(ps);
    if (m && m.fp === fp) return m.sheet;
    let sheet = null;
    try { sheet = fp ? sheetOf(this, ps) : null; } catch (e) { sheet = null; }
    memo.set(ps, { fp, sheet });
    return sheet;
  },

  /* persistence.js _sendPlayerState: your own numbers when they changed.
     The last sent is kept on the SESSION (a fresh one each join), so a join
     always sends them, and a reconnect does again. */
  _sheetOwnSend(ws, pid, ps) {
    if (!ws || !ps || !this._sheetOn()) return;
    const session = this.sessions && this.sessions.get(ws);
    if (!session || session.id !== pid) return;
    const payload = styles(this._sheetFor(ps));
    const s = JSON.stringify(payload);
    if (session._sheetSent === s) return;
    session._sheetSent = s;
    this._send(ws, { type: 'power_sheet', payload });
  },

  /* ═══ sheet_ask {id} (index.js's router) ═══ */
  /* the router calls it with a joined session on its own socket */
  _handleSheetAsk(ws, session, p) {
    const pid = session.id;
    const id = p && typeof p.id === 'string' ? p.id : '';
    const no = (why) => this._send(ws, { type: 'player_sheet', payload: { id, refused: why } });
    if (!id) return no('gone');   /* deny by default: no id names no one in the world */
    if (!this._sheetOn()) return no('off');
    /* v2.3.6925 (the gatekeeper's sitting 78): the card's ask is ONE OTHER
       player; your own numbers come as power_sheet, so your own id is refused */
    if (id === pid) return no('self');
    /* the pace is the ASKER's (keyed by their id in flood.js's Map), never the target's */
    if (!this._paceTake('sheet', pid, SHEET.PACE)) return no('busy');
    /* in the world: a live session and its state (an own-key lookup on the
       room's records: the id is a client's, never a key into a plain object).
       v2.3.6925: LIVE -- a body left standing after its socket went (a
       linger, linger.js) or a session in the middle of its leave (phase
       'gone', leave.js) answers `gone`, as the player has left the world */
    const ps = this.playerState && has(this.playerState, id) ? this.playerState[id] : null;
    const tws = ps && !ps.lingering ? this._wsBySessionId(id) : null;
    const ts = tws && this.sessions.get(tws);
    if (!ts || ts.phase === 'gone') return no('gone');
    const payload = { id, name: String(this._laneNameOf ? this._laneNameOf(id) : (ps.name || 'Bro')).slice(0, SHEET.STR_MAX), ...styles(this._sheetFor(ps)) };
    const sk = ps.prog3 && ps.prog3.sk ? ps.prog3.sk : Object.create(null);
    payload.wl = Object.create(null);
    for (const cat of ['sword', 'bow', 'staff']) payload.wl[cat] = Math.max(1, Math.floor(Number(sk[cat] && sk[cat].level) || 1));
    /* the ten life skills' levels, named `skills` (`life` is the life phase's word: the life door) */
    const skills = Object.create(null);
    const ls = ps.lifeSkills && typeof ps.lifeSkills === 'object' ? ps.lifeSkills : Object.create(null);
    for (const k of LIFE_SKILL_KEYS) skills[k] = Math.max(1, Math.floor(Number(has(ls, k) && ls[k] && ls[k].level) || 1));
    payload.skills = skills;
    const worn = {};
    for (const [slot, key] of Object.entries(SHEET.SLOTS)) worn[slot] = publicPiece(ps[key]);
    const cape = typeof this._capeWornBy === 'function' ? this._capeWornBy(id) : null;
    worn.cape = typeof cape === 'string' && cape ? { id: cape.slice(0, SHEET.STR_MAX) } : null;
    /* the gem cell: what is set in the weapon in hand, as Gear's cell shows it */
    const hand = has(SHEET.HAND, ps.activeSlot) ? ps.activeSlot : 'melee';
    const w = ps[SHEET.HAND[hand]];
    const els = w && typeof w === 'object' ? [w.element1, w.element2].filter((e) => typeof e === 'string' && e).map((e) => e.slice(0, SHEET.STR_MAX)) : [];
    worn.gem = els.length ? { hand, els } : null;
    payload.worn = worn;
    this._send(ws, { type: 'player_sheet', payload });
  },
};

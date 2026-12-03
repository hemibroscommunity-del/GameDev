/* A player's sheet: ATK, DEF and ELO a style, and inspecting a player -- v2.3.6925 (card OG part 4)
 *
 * The owner, 2026-12-01: "I like the concept of ATK and DEF and ELO" ...
 * "Build it and yes make elo be your strength number".  server/src/power.js
 * sheetOf, server/src/sheet.js, src/game/playerSheet.js;
 * docs/specs/player-sheet.md.
 *
 *   1. THE NUMBERS: ELO is powerOf's score, style for style, over random
 *      builds; the odds are ATK/ATK0 x DEF/DEF0 (the three agree); the
 *      control reads its own (482/343/399, 1800 a style, 3000); ATK rises
 *      with damage (a better blade, more Damage points), DEF with health
 *      (Health points) and with defence (better armour, Defense points);
 *      no weapon in a hand: 0, 0, 0;
 *   2. YOUR OWN: `power_sheet` at the join; nothing again while nothing
 *      changed (a player_state for XP alone sends none and works nothing
 *      out); a better blade sends the new numbers; a new join sends again;
 *   3. INSPECTING: `sheet_ask {id}` answers one player in the world -- the
 *      three styles, weapon levels, the ten life skills, the nine slots in
 *      their public form (no bag, no gold, no gid); a stranger's id, an id
 *      of '__proto__' and no id: `gone`; past the pace `busy`; nothing stored;
 *      v2.3.6925 (the gatekeeper's sitting 78): the reply's keys EXACTLY, all
 *      nine slots in their public form, an unrevealed piece with no grade,
 *      your own id `self`, a lingering or leaving player `gone`, the pace the
 *      ASKER's (nine different players), the switch thrown after the join,
 *      the clock moving and the tick sending nothing, both protocols;
 *   4. THE SWITCH: caps.sheet at the index's version; `sheet: false`
 *      un-advertises it, sends no power_sheet, answers `off`;
 *   5. THE WIRE AND THE PHONE: the rows, the router, the action door, the
 *      direct switch, the cap's gate; the phone's keeper (one peer at a
 *      time, dropped when they leave, an answer to an older tap ignored).
 */
import { readFileSync } from 'node:fs';
import { filesOf } from '../../tools/guards/lib/filesOf.mjs';
import { GameRoom, PRIVILEGED_EVENTS } from '../src/index.js';
import { POWER, powerOf, sheetOf, controlBuild, SHEET_SCALE } from '../src/power.js';
import { SHEET, sheetFingerprint, publicPiece } from '../src/sheet.js';
import { REGEN_TICKS } from '../src/tick.js';
import { LIFE_SKILL_KEYS } from '../src/migrations.js';
import { makeRoom, seed, randomBuild } from './power-sim.mjs';
import * as DOOR from '../../src/game/actions.js';
import { sheetOwn, sheetPeer, onPowerSheet, onPlayerSheet, askSheet, sheetPeerGone, sheetReset, sheetLive, SHEET_SLOTS } from '../../src/game/playerSheet.js';

let failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('PASS', name); else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}
const src = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

// ── 1. the numbers ──
{
  const R = makeRoom();
  const c = sheetOf(R, controlBuild());
  check('1a. the control reads its own', c && c.melee.elo === 3000 && c.bow.elo === 3000 && c.magic.elo === 3000
    && c.melee.def === 1680 && c.bow.def === 1680 && c.magic.def === 1680 && c.power === 3000 && c.v === POWER.V, c);
  /* v2.3.6984 (card PTS PR 5): Luck's crit size to x3.0 (ptsnumbers.js
     `lucksize`) lowered the control's crits: 482 / 343 / 399 before (and
     again with the switch thrown, 1b2) */
  /* v2.3.6985 (card PTS PR 6): and the partners (partners.js) read in: the
     control carries what controlBuild gives it and no meal or pet, so its
     stats sit at four fifths where their partner is missing (ATK 435 / 305
     / 363 and DEF 1800 with `partners: false`, 1b3; the suite read them so
     until the page learnt the partners) */
  check('1b. the control\'s ATK, x10 its damage landed a second', c && c.melee.atk === 382 && c.bow.atk === 266 && c.magic.atk === 322 && SHEET_SCALE.ATK === 10, c);
  {
    const R2 = makeRoom();
    R2._liveFlags = { ...(R2._liveFlags || {}), lucksize: false, partners: false };
    const c2 = sheetOf(R2, controlBuild());
    check('1b2. ...and `lucksize: false` with `partners: false` reads today\'s 482 / 343 / 399', c2 && c2.melee.atk === 482 && c2.bow.atk === 343 && c2.magic.atk === 399, c2);
    const R3 = makeRoom();
    R3._liveFlags = { ...(R3._liveFlags || {}), partners: false };
    const c3 = sheetOf(R3, controlBuild());
    check('1b3. ...and `partners: false` alone reads 435 / 305 / 363, DEF 1800 (card PTS PR 5\'s)', c3 && c3.melee.atk === 435 && c3.bow.atk === 305 && c3.magic.atk === 363
      && c3.melee.def === 1800 && c3.power === 3000, c3);
  }
  seed(11);
  let same = 0, agree = 0, n = 0;
  const bad = [];
  for (let i = 0; i < 40; i++) {
    const ps = randomBuild(R);
    const s = sheetOf(R, ps), p = powerOf(R, ps);
    n++;
    if (POWER.STYLES.every((k) => s[k].elo === p[k]) && s.power === p.power) same++; else bad.push([s, p]);
    /* the odds from ATK and DEF give ELO back, within rounding */
    const ok = POWER.STYLES.every((k) => {
      if (!s[k].elo) return s[k].atk === 0 && s[k].def === 0;
      if (s[k].elo === 1) return true;   /* floored */
      const r = (s[k].atk / c[k].atk) * (s[k].def / c[k].def);
      const e = POWER.RATING.CONTROL + POWER.RATING.PER_TENFOLD * POWER.ALPHA * Math.log10(r);
      return Math.abs(e - s[k].elo) <= 6 || s[k].atk < 50 || s[k].def < 50;   /* small whole numbers round coarsely */
    });
    if (ok) agree++;
  }
  check('1c. ELO is powerOf\'s score, style for style (40 random builds)', same === n, bad.slice(0, 1));
  check('1d. the odds are ATK/ATK0 x DEF/DEF0: the three agree', agree === n, agree);

  const base = controlBuild();
  const s0 = sheetOf(R, base);
  const blade = controlBuild(); blade.weapon = { ...blade.weapon, tierMult: 1.8 };
  const sb = sheetOf(R, blade);
  check('1e. ATK rises with a better blade (and DEF stays)', sb.melee.atk > s0.melee.atk && sb.melee.def === s0.melee.def, [s0.melee, sb.melee]);
  const dmg = controlBuild(); dmg.prog3.atk.sword.dmg += 10;
  const sd = sheetOf(R, dmg);
  check('1f. ATK rises with Damage points', sd.melee.atk > s0.melee.atk, [s0.melee, sd.melee]);
  const hp = controlBuild(); hp.prog3.alloc.hp += 10;
  const sh = sheetOf(R, hp);
  check('1g. DEF rises with Health points (ATK stays)', POWER.STYLES.every((k) => sh[k].def > s0[k].def && sh[k].atk === s0[k].atk), [s0, sh]);
  const arm = controlBuild(); arm.prog3.alloc.def += 10;
  const sa = sheetOf(R, arm);
  check('1h. DEF rises with Defense points', POWER.STYLES.every((k) => sa[k].def > s0[k].def), [s0.melee, sa.melee]);
  const plate = controlBuild(); plate.armor = null; plate.legsArmor = null;
  const sp = sheetOf(R, plate);
  check('1i. DEF falls without armour (so armour raises it)', POWER.STYLES.every((k) => sp[k].def < s0[k].def), [s0.melee, sp.melee]);
  const bare = controlBuild(); bare.rangedWeapon = null;
  const sn = sheetOf(R, bare);
  check('1j. no bow: 0, 0, 0 in that style, the others as they were', sn.bow.atk === 0 && sn.bow.def === 0 && sn.bow.elo === 0
    && sn.melee.elo === s0.melee.elo && powerOf(R, bare).bow === 0, sn);
  check('1k. no trained skills: null, as powerOf', sheetOf(R, { weapon: base.weapon }) === null && powerOf(R, { weapon: base.weapon }) === null);
  /* the fingerprint: xp moves nothing, a level or a piece does */
  const fp = sheetFingerprint(base);
  const xpOnly = controlBuild(); xpOnly.prog3.sk.sword.xp = 999;
  const lvl = controlBuild(); lvl.prog3.sk.sword.level = 21;
  check('1l. the fingerprint: xp alone is the same build; a level or a blade is not',
    sheetFingerprint(xpOnly) === fp && sheetFingerprint(lvl) !== fp && sheetFingerprint(blade) !== fp && fp.length > 10);
}

// ── a room with players ──
function makeState() {
  const store = new Map();
  const puts = [];
  return {
    _store: store, _puts: puts,
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => { puts.push(k); store.set(k, typeof v === 'string' ? v : JSON.parse(JSON.stringify(v))); },
      list: async (o) => { const out = new Map(); for (const [k, v] of store) if (!o?.prefix || k.startsWith(o.prefix)) out.set(k, v); return out; },
      delete: async (k) => { for (const x of (Array.isArray(k) ? k : [k])) store.delete(x); },
    },
    getWebSockets: () => [], acceptWebSocket: () => {},
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => new Response(JSON.stringify({ ok: true, ids: [] })) }) } };
const fakeWs = () => ({ sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} });
let clock = 1800000000000;
const realNow = Date.now;
Date.now = () => clock;
const state = makeState();
const room = new GameRoom(state, mockEnv);
clearInterval(room.tickInterval); room.tickInterval = null;
const settle = () => new Promise((r) => setTimeout(r, 15));
async function join(id, name, ws0, extra) {
  const ws = ws0 || fakeWs();
  room.sessions.set(ws, { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
  await room.webSocketMessage(ws, JSON.stringify({
    ...(extra || {}),
    type: 'join', id, name: name || 'T', phrase: 'p-' + id, device: { id: 'dev' + id }, ws: [1, 5],
    data: { x: 0, y: 0, z: 'town', name: name || 'T', sk: 'tan', hr: 'mop' },
  }));
  await settle();
  return ws;
}
const sheets = (ws, type) => ws.sent.filter((m) => m.type === type);
const send = async (ws, m) => { await room.webSocketMessage(ws, JSON.stringify(m)); await settle(); };

// ── 2. your own ──
const a = await join('bp_sheet_a', 'Ada');
const b = await join('bp_sheet_b', 'Bea');
{
  const own = sheets(a, 'power_sheet');
  const p = own[0] && own[0].payload;
  check('2a. power_sheet at the join', own.length === 1 && p && p.v === POWER.V && POWER.STYLES.every((k) => p[k] && Number.isInteger(p[k].atk) && Number.isInteger(p[k].def) && Number.isInteger(p[k].elo)), own);
  const psA = room.playerState.bp_sheet_a;
  check('2b. ELO on the wire is powerOf\'s', p && POWER.STYLES.every((k) => p[k].elo === (powerOf(room, psA) || {})[k]), [p, powerOf(room, psA)]);
  /* nothing changed: a player_state sends no second sheet and works nothing out */
  let worked = 0;
  const memo = room._sheetMemo;
  const realFor = room._sheetFor;
  room._sheetFor = function (ps) { const m = memo && memo.get(ps); const fp = sheetFingerprint(ps); if (!m || m.fp !== fp) worked++; return realFor.call(this, ps); };
  room._sendPlayerState(a, 'bp_sheet_a');
  psA.prog3.sk.sword.xp = (psA.prog3.sk.sword.xp || 0) + 5;   /* XP alone */
  room._sendPlayerState(a, 'bp_sheet_a');
  check('2c. nothing new: no second power_sheet, nothing worked out (XP alone included)', sheets(a, 'power_sheet').length === 1 && worked === 0, [sheets(a, 'power_sheet').length, worked]);
  /* a better blade (the build moved) */
  psA.weapon = { type: 'greatsword', name: 'Black Steel Great Sword', gearBase: 'steel', tierMult: 1.4, quality: 'normal' };
  room._sendPlayerState(a, 'bp_sheet_a');
  const own2 = sheets(a, 'power_sheet');
  check('2d. a new blade sends the new numbers once', own2.length === 2 && worked === 1 && own2[1].payload.melee.atk > p.melee.atk, [own2.length, worked, own2[1] && own2[1].payload.melee, p && p.melee]);
  room._sendPlayerState(a, 'bp_sheet_a');
  check('2e. and not again', sheets(a, 'power_sheet').length === 2);
  /* v2.3.6925: the clock moving changes no number (no stamp in the payload) */
  clock += 60000;
  room._sendPlayerState(a, 'bp_sheet_a');
  check('2e2. the clock moved, no build change: still one sheet, not two', sheets(a, 'power_sheet').length === 2, sheets(a, 'power_sheet').length);
  room._sheetFor = realFor;
  /* v2.3.6925: N ticks with no change: the tick neither sends nor checks (it is player_state's, never the tick's).
     REGEN_TICKS + 1 of them, so the tick's every slot runs at least once (the regen slot first runs at tick
     REGEN_TICKS: twelve ticks missed a sheet sent from _tickPlayerRegen; the gatekeeper's re-check) */
  {
    let tickFn = null, ownCalls = 0;
    const realSI = globalThis.setInterval;
    globalThis.setInterval = (fn, ms) => { if (ms === room.TICK_RATE && !tickFn) { tickFn = fn; return 1; } return realSI(fn, ms); };
    try { room.startTickLoop(); } finally { globalThis.setInterval = realSI; }
    const realOwn = room._sheetOwnSend;
    room._sheetOwnSend = function (...args) { ownCalls++; return realOwn.apply(this, args); };
    const before = [sheets(a, 'power_sheet').length, sheets(b, 'power_sheet').length];
    const N = REGEN_TICKS + 1;
    for (let i = 0; i < N && tickFn; i++) { try { tickFn(); } catch (e) {} await settle(); clock += 100; }
    room._sheetOwnSend = realOwn;
    clearInterval(room.tickInterval); room.tickInterval = null;
    check('2e3. REGEN_TICKS + 1 ticks with no change (every slot of the tick, regen included): no power_sheet, no check on the tick', !!tickFn && REGEN_TICKS >= 1 && ownCalls === 0
      && sheets(a, 'power_sheet').length === before[0] && sheets(b, 'power_sheet').length === before[1], [!!tickFn, ownCalls, before]);
  }
  check('2f. the sheet goes to its own player only', sheets(b, 'power_sheet').every((m) => m.payload && m.payload.melee) && sheets(b, 'power_sheet').length === 1);
  check('2g. power_sheet and player_sheet are privileged', PRIVILEGED_EVENTS.has('power_sheet') && PRIVILEGED_EVENTS.has('player_sheet'));
  /* v2.3.6925: both protocols get their own numbers, before their player_state */
  const v1 = await join('bp_sheet_v1', 'One');
  const v2 = await join('bp_sheet_v2', 'Two', null, { protocolVersion: 2 });
  const order = (ws) => { const t = ws.sent.map((m) => m.type); return [t.indexOf('power_sheet'), t.indexOf('player_state'), t.filter((x) => x === 'power_sheet').length]; };
  const o1 = order(v1), o2 = order(v2);
  check('2h. a v1 join: one power_sheet, before player_state', o1[2] === 1 && o1[1] >= 0 && o1[0] < o1[1], o1);
  check('2i. a protocolVersion 2 join: one power_sheet, before player_state', o2[2] === 1 && o2[1] >= 0 && o2[0] < o2[1], o2);
}

// ── 3. inspecting ──
{
  const putsBefore = state._puts.length;
  room.playerState.bp_sheet_b.lifeSkills = { ...(room.playerState.bp_sheet_b.lifeSkills || {}), fishing: { level: 7, xp: 3 } };
  room.playerState.bp_sheet_b.weapon = { type: 'greatsword', name: 'Iron Great Sword', gearBase: 'iron', tierMult: 1.2, quality: 'rare', gid: 'w_secret', element1: 'fire', crafter: 'x' };
  room.playerState.bp_sheet_b.activeSlot = 'melee';
  /* v2.3.6925: every slot worn, each piece carrying what must not leave (a
     gid, a crafter, a secret), one not yet revealed */
  const extra = { gid: 'g_secret', crafter: 'x', secret: 1, coins: 9 };
  Object.assign(room.playerState.bp_sheet_b, {
    rangedWeapon: { type: 'bow', name: 'Yew Bow', gearBase: 'wood', tierMult: 1.1, quality: 'normal', ...extra },
    staffWeapon: { type: 'staff', name: 'Ash Staff', gearBase: 'wood', tierMult: 1, quality: 'normal', element1: 'ice', ...extra },
    armor: { type: 'armor', name: 'Iron Plate', mat: 'iron', hardness: 3, quality: 'rare', ...extra },
    legsArmor: { type: 'legs', name: 'Iron Greaves', mat: 'iron', hardness: 2, quality: 'normal', ...extra },
    shield: { type: 'shield', name: 'Odd Shield', mat: 'iron', hardness: 2, quality: 'elite', unrevealed: true, ...extra },
    amulet: { type: 'amulet', name: 'Charm', tier: 'II', quality: 'normal', ...extra },
  });
  const realCape = room._capeWornBy;
  room._capeWornBy = (id) => (id === 'bp_sheet_b' ? 'cape_spring' : null);
  await send(a, { type: 'sheet_ask', payload: { id: 'bp_sheet_b' } });
  room._capeWornBy = realCape;
  const r = sheets(a, 'player_sheet').pop();
  const p = r && r.payload;
  check('3a. sheet_ask answers player_sheet for one player in the world', p && p.id === 'bp_sheet_b' && p.name === 'Bea' && !p.refused, p);
  const KEYS = ['bow', 'id', 'magic', 'melee', 'name', 'power', 'skills', 'v', 'wl', 'worn'];
  check('3a2. the reply\'s keys EXACTLY (nothing more, under any name)', p && JSON.stringify(Object.keys(p).sort()) === JSON.stringify(KEYS), p && Object.keys(p));
  const PIECE = new Set([...SHEET.ITEM_STR, ...SHEET.ITEM_NUM, 'unrevealed']);
  const FORM = { cape: new Set(['id']), gem: new Set(['hand', 'els']) };
  const strays = [];
  for (const k of SHEET_SLOTS) {
    const w = p && p.worn && p.worn[k];
    if (!w || typeof w !== 'object') { strays.push(k + ':empty'); continue; }
    for (const key of Object.keys(w)) if (!(FORM[k] || PIECE).has(key)) strays.push(k + '.' + key);
  }
  check('3a3. all nine slots worn and each in its public form (no key outside the lists)', strays.length === 0, strays);
  check('3a4. the unrevealed piece: no grade, marked', p && p.worn.shield && !('quality' in p.worn.shield) && p.worn.shield.unrevealed === true
    && p.worn.chest && p.worn.chest.quality === 'rare', p && p.worn.shield);
  const want = sheetOf(room, room.playerState.bp_sheet_b);
  check('3b. the three styles\' ATK, DEF and ELO', p && POWER.STYLES.every((k) => p[k] && p[k].elo === want[k].elo && p[k].atk === want[k].atk && p[k].def === want[k].def), [p, want]);
  check('3c. the weapon levels', p && p.wl && ['sword', 'bow', 'staff'].every((k) => Number.isInteger(p.wl[k]) && p.wl[k] >= 1));
  check('3d. the ten life skills', p && p.skills && LIFE_SKILL_KEYS.length === 10 && LIFE_SKILL_KEYS.every((k) => Number.isInteger(p.skills[k])) && p.skills.fishing === 7, p && p.skills);
  check('3e. the nine slots', p && p.worn && SHEET_SLOTS.every((k) => Object.prototype.hasOwnProperty.call(p.worn, k)) && SHEET_SLOTS.length === 9, p && p.worn);
  check('3f. a piece in its public form: name, kind, material, grade, gem -- no gid, no crafter', p && p.worn.sword && p.worn.sword.name === 'Iron Great Sword'
    && p.worn.sword.quality === 'rare' && p.worn.sword.gearBase === 'iron' && !('gid' in p.worn.sword) && !('crafter' in p.worn.sword)
    && p.worn.gem && p.worn.gem.hand === 'melee' && p.worn.gem.els[0] === 'fire', p && p.worn);
  const blob = JSON.stringify(p || {});
  check('3g. nothing private: no bag, no gold, no token, no device', !/inventory|coins|httpToken|device|phrase|weaponStash/.test(blob), blob.slice(0, 200));
  const un = publicPiece({ name: 'x', quality: 'elite', unrevealed: true });
  check('3h. publicPiece hides a grade not yet revealed', !('quality' in un) && un.unrevealed === true, un);
  /* a stranger, '__proto__', no id */
  const nBefore = sheets(a, 'player_sheet').length;
  await send(a, { type: 'sheet_ask', payload: { id: 'bp_nobody' } });
  await send(a, { type: 'sheet_ask', payload: { id: '__proto__' } });
  const last2 = sheets(a, 'player_sheet').slice(nBefore);
  check('3i. a stranger\'s id and __proto__: refused gone', last2.length === 2 && last2.every((m) => m.payload.refused === 'gone'), last2);
  await send(a, { type: 'sheet_ask', payload: {} });
  check('3j. no id: refused gone (the phone keeps no answer without an id)', sheets(a, 'player_sheet').length === nBefore + 3 && sheets(a, 'player_sheet').pop().payload.refused === 'gone');
  check('3k. nothing stored by an ask', state._puts.length === putsBefore || state._puts.slice(putsBefore).every((k) => !/sheet/i.test(k)), state._puts.slice(putsBefore));
  /* v2.3.6925: your own id is not "one OTHER player" */
  await send(a, { type: 'sheet_ask', payload: { id: 'bp_sheet_a' } });
  const self = sheets(a, 'player_sheet').pop().payload;
  check('3k2. your own id: refused self, no sheet', self.refused === 'self' && self.id === 'bp_sheet_a' && !('melee' in self), self);
  /* v2.3.6925: a body left standing (socket gone, state held) and a session in its leave: gone */
  const e = await join('bp_sheet_e', 'Eve');
  const eSession = room.sessions.get(e);
  room.sessions.delete(e);
  room.playerState.bp_sheet_e.lingering = true;
  await send(a, { type: 'sheet_ask', payload: { id: 'bp_sheet_e' } });
  const lin = sheets(a, 'player_sheet').pop().payload;
  room.sessions.set(e, eSession); room.playerState.bp_sheet_e.lingering = false;
  check('3k3. a lingering player (socket gone, state held): gone', !!room.playerState.bp_sheet_e && lin.refused === 'gone', lin);
  eSession.phase = 'gone';
  await send(a, { type: 'sheet_ask', payload: { id: 'bp_sheet_e' } });
  const lv = sheets(a, 'player_sheet').pop().payload;
  eSession.phase = 'joined';
  check('3k4. a session in the middle of its leave (phase gone): gone', lv.refused === 'gone', lv);
  /* v2.3.6925: the pace is the ASKER's: nine DIFFERENT players asked, the ninth busy; another asker still answered */
  const many = [];
  for (let i = 1; i <= 9; i++) { many.push('bp_sheet_n' + i); await join('bp_sheet_n' + i, 'N' + i); }
  const g = await join('bp_sheet_g', 'Gus');
  for (const id of many) await send(g, { type: 'sheet_ask', payload: { id } });
  const gs = sheets(g, 'player_sheet').map((m) => m.payload.refused || 'ok');
  check('3k5. nine asks about nine different players: eight answered, the ninth busy', gs.length === 9 && gs.slice(0, 8).every((x) => x === 'ok') && gs[8] === 'busy', gs);
  const h = await join('bp_sheet_h', 'Hal');
  await send(h, { type: 'sheet_ask', payload: { id: 'bp_sheet_n9' } });
  check('3k6. a second asker is still answered about the ninth', (sheets(h, 'player_sheet').pop() || {}).payload?.id === 'bp_sheet_n9' && !sheets(h, 'player_sheet').pop().payload.refused);
  /* the pace: a burst, then busy */
  const c = await join('bp_sheet_c', 'Cy');
  for (let i = 0; i < SHEET.PACE.BURST + 2; i++) await send(c, { type: 'sheet_ask', payload: { id: 'bp_sheet_a' } });
  const cs = sheets(c, 'player_sheet');
  check('3l. past the pace: busy', cs.length === SHEET.PACE.BURST + 2 && cs.slice(0, SHEET.PACE.BURST).every((m) => !m.payload.refused) && cs.slice(-2).every((m) => m.payload.refused === 'busy'), cs.map((m) => m.payload.refused || 'ok'));
  clock += SHEET.PACE.REFILL_MS + 1;
  await send(c, { type: 'sheet_ask', payload: { id: 'bp_sheet_a' } });
  check('3m. and a token again after the refill', !sheets(c, 'player_sheet').pop().payload.refused);
}

// ── 4. the switch ──
{
  const sync = a.sent.find((m) => m.type === 'state_sync' && m.caps);
  check('4a. caps.sheet is advertised at the index\'s version', !!(sync && sync.caps && sync.caps.sheet === POWER.V), sync && sync.caps && sync.caps.sheet);
  room._liveFlags = { ...(room._liveFlags || {}), sheet: false };
  /* v2.3.6925: thrown AFTER a's join, then a's build changes: nothing goes */
  const nA = sheets(a, 'power_sheet').length;
  room.playerState.bp_sheet_a.weapon = { type: 'greatsword', name: 'Mithril Great Sword', gearBase: 'mithril', tierMult: 2.2, quality: 'normal' };
  room._sendPlayerState(a, 'bp_sheet_a');
  check('4a2. thrown after the join, then a new blade: no power_sheet', sheets(a, 'power_sheet').length === nA, sheets(a, 'power_sheet').length - nA);
  const d = await join('bp_sheet_d', 'Dee');
  const syncD = d.sent.find((m) => m.type === 'state_sync' && m.caps);
  check('4b. thrown: caps.sheet un-advertised, no power_sheet', syncD && syncD.caps && syncD.caps.sheet === undefined && sheets(d, 'power_sheet').length === 0, syncD && syncD.caps && syncD.caps.sheet);
  await send(d, { type: 'sheet_ask', payload: { id: 'bp_sheet_a' } });
  check('4c. thrown: an ask is answered off', (sheets(d, 'player_sheet').pop() || {}).payload?.refused === 'off');
  delete room._liveFlags.sheet;
}

// ── 5. the wire and the phone ──
{
  const idx = src('server/src/index.js'), jn = src('server/src/join.js'), dev = src('src/ui/panels/DevPanel.jsx'), ws = filesOf('wire').filter((f) => /^src\/networking\/.*Client\.js$/.test(f)).map(src).join('\n');
  check('5a. the router handles sheet_ask on purpose, awaited', /case 'sheet_ask':\s*\n\s*if \(session\.id\) await this\._handleSheetAsk\(ws, session, msg\.payload \|\| msg\);/.test(idx));
  check('5b. the cap on its own line in join.js', /^\s*sheet: this\._sheetCap\(\),\s*$/m.test(jn));
  check('5c. the cap in CAP_GATES', /const CAP_GATES = \[[\s\S]*'sheet'[\s\S]*\];/.test(dev));
  check('5d. the action door\'s row', DOOR.actionRow('sheet_ask') && DOOR.actionWay('sheet_ask') === 'alone');
  check('5e. the direct switch takes both, never a relayed copy', /case 'power_sheet':\s*\n\s*\{ if \(msg\.from\) break;/.test(ws) && /case 'player_sheet':\s*\n\s*\{ if \(msg\.from\) break;/.test(ws));
  check('5f. a peer\'s sheet goes when they leave; both at state_sync', /sheetPeerGone\(msg\.id\)/.test(ws) && /sheetReset\(\)/.test(ws));
  /* the keeper */
  sheetReset();
  check('5g. nothing kept at first', sheetOwn() === null && sheetPeer() === null);
  onPowerSheet({ v: 2, melee: { atk: 482, def: 1800, elo: 3000 }, bow: { atk: '5', def: -1, elo: 7 } });
  const o = sheetOwn();
  check('5h. your own kept, held to whole numbers, power the best', o && o.melee.atk === 482 && o.bow.def === 0 && o.magic.elo === 0 && o.power === 3000, o);
  check('5i. no ask without caps.sheet', askSheet({ _serverCaps: {} }, 'bp_x') === false && sheetLive({ _serverCaps: { sheet: 2 } }));
  check('5i2. the gate itself: sheetLive false without caps.sheet', sheetLive({ _serverCaps: {} }) === false && sheetLive({ _serverCaps: { sheet: 0 } }) === false
    && sheetLive({}) === false && sheetLive(null) === false && sheetLive({ _serverCaps: { sheet: POWER.V } }) === true);
  onPlayerSheet({ id: 'bp_me', refused: 'self' });
  check('5i3. the phone knows the refusal self', sheetPeer() && sheetPeer().refused === 'self');
  onPlayerSheet({ id: 'bp_x', name: 'Xi', v: 2, melee: { atk: 1, def: 2, elo: 3 }, wl: { sword: 4 }, skills: { fishing: 7, __proto__: 1 }, worn: { sword: { name: 'Blade', gid: 'no' }, bogus: {} } });
  const pe = sheetPeer();
  check('5j. a peer kept: the nine slots, a piece without its gid', pe && pe.id === 'bp_x' && pe.wl.sword === 4 && pe.wl.bow === 1 && pe.skills.fishing === 7
    && Object.keys(pe.worn).length === 9 && pe.worn.sword.name === 'Blade' && !('gid' in pe.worn.sword) && !('bogus' in pe.worn), pe);
  sheetPeerGone('bp_other');
  check('5k. another\'s leaving keeps it', sheetPeer() && sheetPeer().id === 'bp_x');
  sheetPeerGone('bp_x');
  check('5l. their leaving drops it', sheetPeer() === null);
  onPlayerSheet({ id: 'bp_y', refused: 'busy' });
  check('5m. a refusal kept as one', sheetPeer() && sheetPeer().refused === 'busy');
}

Date.now = realNow;
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);

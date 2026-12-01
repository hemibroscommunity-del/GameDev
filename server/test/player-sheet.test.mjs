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
    && c.melee.def === 1800 && c.bow.def === 1800 && c.magic.def === 1800 && c.power === 3000 && c.v === POWER.V, c);
  check('1b. the control\'s ATK, x10 its damage landed a second', c && c.melee.atk === 482 && c.bow.atk === 343 && c.magic.atk === 399 && SHEET_SCALE.ATK === 10, c);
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
async function join(id, name, ws0) {
  const ws = ws0 || fakeWs();
  room.sessions.set(ws, { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
  await room.webSocketMessage(ws, JSON.stringify({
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
  room._sheetFor = realFor;
  check('2f. the sheet goes to its own player only', sheets(b, 'power_sheet').every((m) => m.payload && m.payload.melee) && sheets(b, 'power_sheet').length === 1);
  check('2g. power_sheet and player_sheet are privileged', PRIVILEGED_EVENTS.has('power_sheet') && PRIVILEGED_EVENTS.has('player_sheet'));
}

// ── 3. inspecting ──
{
  const putsBefore = state._puts.length;
  room.playerState.bp_sheet_b.lifeSkills = { ...(room.playerState.bp_sheet_b.lifeSkills || {}), fishing: { level: 7, xp: 3 } };
  room.playerState.bp_sheet_b.weapon = { type: 'greatsword', name: 'Iron Great Sword', gearBase: 'iron', tierMult: 1.2, quality: 'rare', gid: 'w_secret', element1: 'fire', crafter: 'x' };
  room.playerState.bp_sheet_b.activeSlot = 'melee';
  await send(a, { type: 'sheet_ask', payload: { id: 'bp_sheet_b' } });
  const r = sheets(a, 'player_sheet').pop();
  const p = r && r.payload;
  check('3a. sheet_ask answers player_sheet for one player in the world', p && p.id === 'bp_sheet_b' && p.name === 'Bea' && !p.refused, p);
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
  check('3h. publicPiece hides a grade not yet revealed', publicPiece({ name: 'x', quality: 'elite', unrevealed: true }).quality === undefined || publicPiece({ name: 'x', quality: 'elite', unrevealed: true }).unrevealed === true);
  /* a stranger, '__proto__', no id */
  const nBefore = sheets(a, 'player_sheet').length;
  await send(a, { type: 'sheet_ask', payload: { id: 'bp_nobody' } });
  await send(a, { type: 'sheet_ask', payload: { id: '__proto__' } });
  const last2 = sheets(a, 'player_sheet').slice(nBefore);
  check('3i. a stranger\'s id and __proto__: refused gone', last2.length === 2 && last2.every((m) => m.payload.refused === 'gone'), last2);
  await send(a, { type: 'sheet_ask', payload: {} });
  check('3j. no id: refused gone (the phone keeps no answer without an id)', sheets(a, 'player_sheet').length === nBefore + 3 && sheets(a, 'player_sheet').pop().payload.refused === 'gone');
  check('3k. nothing stored by an ask', state._puts.length === putsBefore || state._puts.slice(putsBefore).every((k) => !/sheet/i.test(k)), state._puts.slice(putsBefore));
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

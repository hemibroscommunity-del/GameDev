/* THE NUMBERS OF SIX POINTS A LEVEL -- v2.3.6984 (card PTS PR 5;
 * docs/specs/six-points.md (d) 2 to 7 and (g) 4; server/src/ptsnumbers.js).
 *
 * The owner, 2026-12-02: "each allocable skill should have a reason why it
 * could be the most preferred.  I don't want anything to just be inherently
 * better than another thing."  "Go recommended build on the 6 points".
 *
 *   1. Elemental's scale: P x (the hit after Power / 80), through a real hit,
 *      a collision, and `elemscale: false` today's flat P.
 *   2. The smoulder: a hit that leaves no burn burns from Elemental (no
 *      element, no collision, four fifths without a gem), on a monster, from
 *      the lunge and on a player; `smoulder: false` nothing.
 *   3. Luck's size x3.0 (x3.5 with `lucksize: false`); the ceiling stays.
 *   4. The mana ladder: a Max Mana point counts double (`manarung`).
 *   5. Stamina: 7 % of the bar a tick, 7 for a new character (`stamregen`).
 *   6. The ranged default: 300 px, Range to +150 % on the bow's and staff's
 *      lanes; the worker's bounds allow either rule (`shortranged`).
 *   7. The caps and the switches: each its own, each off is today's.
 *
 * Planted faults, each turning this red (tried 2026-12-02, the census
 * docs/plan/census/PTS-numbers.md): ELEM_HIT_DIV 80 -> 40; the scale without
 * Power; the smoulder on a flame hit; the smoulder with the gem's 5; the
 * smoulder given an element; LUCK_DMG_MAX 1.5 -> 2.0; the ceiling reading the
 * new size; the ladder's weight on Magic levels too; stamina 0.07 of the bar
 * without the hundredths (a 100 bar refills 8); the bound at the short rule
 * alone; the sword's Range top at 1.5; a switch read the wrong way round. */
import { GameRoom } from '../src/index.js';
import { PTS_NUMBERS, PTS_SWITCHES } from '../src/ptsnumbers.js';
import { PROG3, prog3StatValue } from '../src/prog3.js';
import { elemAttackStat, applyElementStatus, tickElementStatuses, resolveElementCollision, SMOULDER } from '../src/elemental.js';
import { blocksAt } from '../src/abilities.js';
import { weaponTierFactor, weaponQualityMult, BLACKSMITH_TIERS, WOODWORKING_TIERS } from '../src/data.js';
import { HIT_PROOF } from '../src/hitproof.js';
import { WHEEL_ZONE } from '../src/wheelzone.js';

let NOW = 1_770_000_000_000;
Date.now = () => NOW;

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));

function makeState() {
  const store = new Map();
  return {
    storage: {
      get: async (k) => (Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, store.get(x)])) : store.get(k)),
      put: async (k, v) => {
        if (k && typeof k === 'object') { for (const [kk, vv] of Object.entries(k)) store.set(kk, JSON.parse(JSON.stringify(vv))); return; }
        store.set(k, JSON.parse(JSON.stringify(v)));
      },
      list: async () => new Map(), delete: async (k) => { store.delete(k); },
    },
    getWebSockets: () => [], acceptWebSocket: () => {},
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
const fakeWs = () => ({ sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} });

const room = new GameRoom(makeState(), mockEnv);
clearInterval(room.tickInterval); room.tickInterval = null;
room._liveFlags = {};
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
async function join(ws, id) {
  room.sessions.set(ws, baseSession());
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'T', phrase: 'p-' + id, protocolVersion: 2, ws: [1, 5], data: { x: -100000, y: -100000, z: WHEEL_ZONE } }));
}
const PID = 'bp_ptsnum_a', PID2 = 'bp_ptsnum_b';
const ws = fakeWs(), ws2 = fakeWs();
await join(ws, PID);
await join(ws2, PID2);
const ps = room.playerState[PID], ps2 = room.playerState[PID2];
check('(a joined character on prog3)', !!(ps && ps.prog3 && ps2 && ps2.prog3));

const TK = Object.keys(BLACKSMITH_TIERS), WK = Object.keys(WOODWORKING_TIERS);
const sword = (extra) => ({ type: 'greatsword', tier: 'common', tierMult: BLACKSMITH_TIERS[TK[4]].tierMult, gearBase: TK[4], name: 'test sword', hardness: 1, ...(extra || {}) });
/* a character: the sword at `L`, points only where asked */
function build(p, L, atk, body) {
  for (const k of PROG3.SKILLS) { p.prog3.sk[k].level = 1; p.prog3.atk[k] = {}; for (const s of Object.keys(PROG3.ATK)) p.prog3.atk[k][s] = 0; }
  p.prog3.alloc = {}; for (const s of Object.keys(PROG3.BODY)) p.prog3.alloc[s] = 0;
  p.prog3.sk.sword.level = L;
  for (const [s, v] of Object.entries(atk || {})) p.prog3.atk.sword[s] = v;
  for (const [s, v] of Object.entries(body || {})) p.prog3.alloc[s] = v;
  p.weapon = sword(); p.rangedWeapon = null; p.staffWeapon = null; p.activeSlot = 'melee';
  p.armor = null; p.legsArmor = null; p.shield = null; p.amulet = null;
  room._prog3Recompute(p);
}
/* the scale worked out here, from the pieces the hit is made of */
const hitAfterPower = (p, L, mlvl) => (room._weaponEffBase(p.weapon.type, p.weapon) + L * PROG3.DMG_PER_LEVEL.sword)
  * room._prog3PowerMult(p, 'sword', mlvl) * weaponTierFactor(p.weapon.tierMult) * weaponQualityMult(p.weapon);

const monsters = (room._ensureZoneMonsters(WHEEL_ZONE) || []).filter((m) => !m.tier);
let mi = 0;
const target = (level) => {
  const m = monsters[mi++ % monsters.length];
  m.alive = true; m.hp = 1e6; m.maxHp = 1e6; m.level = level; m.dmgByPlayer = Object.create(null); m.statuses = undefined;
  m._wanderPausedUntil = NOW + 600000; m._holdUntil = 0; m._holdImmuneUntil = 0; m.element = null;
  return m;
};
const hit = async (m) => {
  NOW += 1000;
  if (ps._monHitCad) ps._monHitCad.clear();
  ps.x = m.x; ps.y = m.y; ps.z = WHEEL_ZONE;
  await room.webSocketMessage(ws, JSON.stringify({ type: 'monster_damage', payload: { monsterId: m.id, zone: WHEEL_ZONE, slot: 'melee' } }));
};

/* ═══ 1. ELEMENTAL'S SCALE ═══ */
console.log('\n1. Elemental: P x (the hit after Power / 80)');
{
  const L = 20;
  build(ps, L, { elem: 10, dmg: 10 });
  const s = room._elemScale(ps, 'sword', L);
  check('1a. the scale is the lane\'s hit after Power / 80, from the hit\'s own pieces',
    near(s, hitAfterPower(ps, L, L) / PTS_NUMBERS.ELEM_HIT_DIV) && PTS_NUMBERS.ELEM_HIT_DIV === 80, { s, want: hitAfterPower(ps, L, L) / 80 });
  build(ps, L, { elem: 10 });
  const s0 = room._elemScale(ps, 'sword', L);
  build(ps, L, { elem: 10, dmg: 10 });
  const pm = room._prog3PowerMult(ps, 'sword', L);
  check('1b. Power grows the burn: 10 Power points raise the scale by Power\'s own multiple', pm > 1.2 && near(s / s0, pm), { ratio: s / s0, pm });
  build(ps, 5, { elem: 10 }); const lo = room._elemScale(ps, 'sword', 5);
  build(ps, 40, { elem: 10 }); const hi = room._elemScale(ps, 'sword', 40);
  check('1c. it grows with the level (a level-40 sword\'s scale over three times a level-5\'s)', hi / lo > 3, { lo, hi });
  build(ps, L, { elem: 10, dmg: 10 });
  const want = elemAttackStat(ps, 'power', 'sword', L, room._statPartner(ps, 'elem', 'sword')) * s;
  check('1d. Elemental\'s power is the stat (its edge, its partner) x the scale', near(room._elemPower(ps, 'sword', L), want), { got: room._elemPower(ps, 'sword', L), want });
  ps.weapon = sword({ element1: 'flame', tier: 'elemental' });
  room._prog3Recompute(ps);
  let m = target(L);
  await hit(m);
  const burn = m.statuses && m.statuses.burn;
  check('1e. a flame weapon\'s hit (monster_damage) burns at that power (x the attunement)',
    !!burn && near(burn.power, room._elemPower(ps, 'sword', L) * room._attuneMult(ps)), { burn: burn && burn.power, want: room._elemPower(ps, 'sword', L) });
  room._liveFlags = { elemscale: false };
  m = target(L);
  await hit(m);
  const flat = elemAttackStat(ps, 'power', 'sword', L, room._statPartner(ps, 'elem', 'sword')) * room._attuneMult(ps);
  check('1f. `elemscale: false`: today\'s flat power, bit for bit, and a scale of 1',
    !!(m.statuses && m.statuses.burn) && m.statuses.burn.power === flat && room._elemScale(ps, 'sword', L) === 1, { got: m.statuses && m.statuses.burn && m.statuses.burn.power, flat });
  room._liveFlags = {};
  /* a collision prices off the scaled stat, under its cap */
  const mk = () => { const t = { id: 'c', hp: 1e6, maxHp: 1e6, level: L, statuses: null }; applyElementStatus(t, 'frost', 'x', 1, NOW - 10, 1); return t; };
  const c1 = resolveElementCollision(mk(), 'flame', ps, false, NOW, 'sword', 1, 1);
  const cS = resolveElementCollision(mk(), 'flame', ps, false, NOW, 'sword', 1, s);
  check('1g. a collision prices off the scaled stat (steam: 40 + P x 0.8, P x the scale)',
    !!c1 && !!cS && cS.dmg > c1.dmg && Math.abs(cS.dmg - Math.round(40 + elemAttackStat(ps, 'steam', 'sword', L, 1) * s * 0.8)) <= 1, { c1: c1 && c1.dmg, cS: cS && cS.dmg });
}

/* ═══ 2. THE SMOULDER ═══ */
console.log('\n2. The smoulder: no burn, Elemental still burns');
{
  const L = 20;
  build(ps, L, { elem: 10 });
  let m = target(L);
  await hit(m);
  const sm = m.statuses && m.statuses[SMOULDER.ID];
  const pNo = room._elemPower(ps, 'sword', L);
  check('2a. a hit with no gem leaves a smoulder: no element, at Elemental\'s power (four fifths: no gem)',
    !!sm && sm.element === null && near(sm.power, pNo * room._attuneMult(ps)) && room._statPartner(ps, 'elem', 'sword') === 0.8 && !m.statuses.burn,
    { statuses: m.statuses && Object.keys(m.statuses), sm });
  NOW += 600;
  const evs = tickElementStatuses(m, 0.6, NOW);
  const ev = evs.find((e) => e.statusId === SMOULDER.ID);
  check('2b. it ticks every half second for 0.3 x its power (no gem\'s 5)', !!ev && ev.dmg === Math.round(sm.power * SMOULDER.PER_POWER) && SMOULDER.PER_POWER === 0.3, { evs, power: sm.power });
  check('2c. it is never a collision\'s setup (a flame hit after it finds none)', resolveElementCollision(m, 'flame', ps, false, NOW, 'sword', 1, 1) === null && !!m.statuses[SMOULDER.ID]);
  ps.weapon = sword({ element1: 'flame', tier: 'elemental' }); room._prog3Recompute(ps);
  m = target(L); await hit(m);
  check('2d. a flame gem burns, and no smoulder beside it', !!(m.statuses && m.statuses.burn) && !m.statuses[SMOULDER.ID], m.statuses && Object.keys(m.statuses));
  ps.weapon = sword({ element1: 'frost', tier: 'elemental' }); room._prog3Recompute(ps);
  m = target(L); await hit(m);
  const smF = m.statuses && m.statuses[SMOULDER.ID];
  check('2e. a frost gem: its freeze AND a smoulder, at full strength (the gem is Elemental\'s partner)',
    !!(m.statuses && m.statuses.freeze) && !!smF && near(smF.power / room._attuneMult(ps), pNo / 0.8), { smF: smF && smF.power, pNo });
  build(ps, L, {});
  m = target(L); await hit(m);
  check('2f. no Elemental points: nothing', !m.statuses || !m.statuses[SMOULDER.ID], m.statuses && Object.keys(m.statuses));
  build(ps, L, { elem: 10 });
  room._liveFlags = { smoulder: false };
  m = target(L); await hit(m);
  check('2g. `smoulder: false`: a hit with no gem carries nothing, as before', !m.statuses || Object.keys(m.statuses).length === 0, m.statuses && Object.keys(m.statuses));
  room._liveFlags = {};
  m = target(L);
  room._applyWeaponSmoulder(m, null, PID, ps, NOW, 'sword');
  check('2h. the lunge smoulders too (abilities.js)', !!(m.statuses && m.statuses[SMOULDER.ID]));
  /* on a player: a landed blow through the shared back half */
  build(ps2, L, {});
  ps2.hp = ps2.maxHp; ps2.z = WHEEL_ZONE; ps2._wst = null;
  room._pvpAfterBlow(PID, ps, PID2, ps2, { dodged: false, dmgTaken: 10 }, { slot: 'melee', cat: 'sword', smoulder: true }, NOW);
  const h = ps2._wst;
  check('2i. a player\'s landed blow leaves a smoulder on them (no element)', !!(h && h.statuses && h.statuses[SMOULDER.ID] && h.statuses[SMOULDER.ID].element === null), h && h.statuses);
  ps2._wst = null;
  room._pvpAfterBlow(PID, ps, PID2, ps2, { dodged: false, dmgTaken: 10 }, { slot: 'melee', cat: 'sword', smoulder: true, noStatus: true }, NOW);
  check('2j. ...but not a light free swing (noStatus)', !ps2._wst);
}

/* ═══ 3. LUCK'S SIZE ═══ */
console.log('\n3. Luck: crits head for x3.0');
{
  const L = 20;
  build(ps, L, { luck: 10 });
  const v = prog3StatValue(ps, 'luck', 'sword', L);
  check('3a. the crit size is 1.5 + 1.5 x the curve (a hardened weapon: full)',
    PTS_NUMBERS.LUCK_DMG_MAX === 1.5 && near(room._prog3CritMult(ps, 'sword', L), 1.5 + 1.5 * v), { got: room._prog3CritMult(ps, 'sword', L), v });
  const ceilOn = room._maxDmgForAttacker(ps, false);
  room._liveFlags = { lucksize: false };
  const ceilOff = room._maxDmgForAttacker(ps, false);
  check('3b. `lucksize: false`: today\'s 1.5 + 2.0 x the curve', near(room._prog3CritMult(ps, 'sword', L), 1.5 + PROG3.ATK.luck.dmgMax * v) && PROG3.ATK.luck.dmgMax === 2.0);
  room._liveFlags = {};
  /* the ceiling as it stood before this version: every Luck read at x3.5 */
  const own = Object.prototype.hasOwnProperty.call(room, '_luckDmgMax');
  room._luckDmgMax = () => PROG3.ATK.luck.dmgMax;
  const ceilToday = room._maxDmgForAttacker(ps, false);
  if (!own) delete room._luckDmgMax;
  check('3c. the anticheat ceiling stays at today\'s size whatever the switch', ceilOn === ceilOff && ceilOn === ceilToday && ceilOn > 0, { ceilOn, ceilOff, ceilToday });
  let over = 0;
  for (let i = 0; i < 400; i++) if (room._computeAttackDamage(ps, 'melee', i % 4 === 0, {}).dmg > room._maxDmgForAttacker(ps, i % 4 === 0) + 1e-9) over++;
  check('3d. ...and every roll stays under it', over === 0, over);
}

/* ═══ 4. THE MANA LADDER ═══ */
console.log('\n4. The mana ladder: a Max Mana point counts double');
{
  build(ps, 10, {}, { mana: 20 });
  ps.amulet = { tier: 'simple', gem: 'flame' }; room._prog3Recompute(ps);
  check('4a. Magic 1 and 20 Max Mana points (an amulet: full): 1 + 40 invested, 7 blocks', ps.manaBlocks === blocksAt(41) && ps.manaBlocks === 7, ps.manaBlocks);
  room._liveFlags = { manarung: false }; room._prog3Recompute(ps);
  check('4b. `manarung: false`: 1 + 20, 6 blocks, as before', ps.manaBlocks === 6, ps.manaBlocks);
  room._liveFlags = {};
  build(ps, 10, {}, {}); ps.prog3.sk.staff.level = 40; room._prog3Recompute(ps);
  check('4c. a Magic level still counts one (Magic 40, no points: 7 blocks either way)', ps.manaBlocks === blocksAt(40), ps.manaBlocks);
  build(ps, 10, {}, { mana: 20 }); room._prog3Recompute(ps);
  check('4d. without the amulet a point counts 0.8 x 2 (1 + 32 invested: 6 blocks)', ps.manaBlocks === blocksAt(1 + 32) && room._statPartner(ps, 'mana') === 0.8, ps.manaBlocks);
}

/* ═══ 5. STAMINA ═══ */
console.log('\n5. Stamina: 7 % of the bar a tick');
{
  build(ps, 10, {}, {});
  check('5a. a new character\'s bar of 100 refills exactly 7 (as today)', ps.maxStamina === 100 && room._staminaRegenBase(ps) === 7, room._staminaRegenBase(ps));
  build(ps, 10, {}, { stam: 40 });
  ps.shield = { type: 'shield', tier: 'common' }; room._prog3Recompute(ps);
  check('5b. a bar of 220 refills 15.4 a tick (7 %)', ps.maxStamina === 220 && near(room._staminaRegenBase(ps), 15.4), { max: ps.maxStamina, r: room._staminaRegenBase(ps) });
  const m = monsters[0];
  const tickGain = () => { ps.x = m.x; ps.y = m.y; ps.z = WHEEL_ZONE; ps.blocking = false; ps._sprintAt = 0; ps.stamina = 10; room._tickPlayerRegen(); return ps.stamina - 10; };
  const g = tickGain();
  check('5c. the regen tick pays it (ceil(15.4) = 16)', g === 16, g);
  room._liveFlags = { stamregen: false };
  check('5d. `stamregen: false`: a flat 7, as before', room._staminaRegenBase(ps) === 7 && tickGain() === 7);
  room._liveFlags = {};
}

/* ═══ 6. THE RANGED DEFAULT ═══ */
console.log('\n6. The bow and staff: 300 px, Range to +150 %');
{
  build(ps, 20, {}, {});
  ps.rangedWeapon = { type: 'bow', tier: 'common', tierMult: WOODWORKING_TIERS[WK[0]].tierMult, gearBase: 'ww_' + WK[0], name: 'b' };
  room._prog3Recompute(ps);
  check('6a. Range\'s top: +150 % for the bow and staff, +55 % for the sword',
    room._rangeTop('bow') === 1.5 && room._rangeTop('staff') === 1.5 && room._rangeTop('sword') === PROG3.ATK.range.max && PROG3.ATK.range.max === 0.55);
  check('6b. no Range points: the bow reaches 300 px', room._rangedReachPx(ps, 'bow') === PTS_NUMBERS.RANGED_PX && PTS_NUMBERS.RANGED_PX === 300, room._rangedReachPx(ps, 'bow'));
  let ok = true; const rows = [];
  for (const n of [0, 5, 20, 82, 300]) {
    ps.prog3.atk.bow.range = n; ps.prog3.atk.staff.range = n;
    for (const cat of ['bow', 'staff']) {
      const was = HIT_PROOF.ARROW_PX * room._prog3RangeMult(ps, cat, true, PROG3.ATK.range.max);
      const now = room._rangedReachPx(ps, cat, true);
      const bound = room._hitReachPx(ps, cat);
      const fast = room._hitRangeMult(ps, cat);
      rows.push({ n, cat, was, now, bound, fast });
      if (!(bound >= was - 1e-9 && bound >= now - 1e-9 && fast >= room._prog3RangeMult(ps, cat, true) - 1e-9 && fast >= room._prog3RangeMult(ps, cat, true, PROG3.ATK.range.max) - 1e-9)) ok = false;
    }
  }
  check('6c. the worker\'s bounds allow either rule: the reach at the larger, the arrow\'s speed at the faster (0 to 300 points)', ok, rows.filter((r) => r.n === 82));
  ps.prog3.atk.bow.range = 20;
  check('6d. 20 Range points: 300 x (1 + 1.5 x the curve) (a wind gem: full)', near(room._rangedReachPx(ps, 'bow', true), 300 * (1 + 1.5 * prog3StatValue(ps, 'range', 'bow', null))));
  room._liveFlags = { shortranged: false };
  check('6e. `shortranged: false`: 675 px and +55 %, and the bound today\'s',
    room._rangeTop('bow') === 0.55 && near(room._rangedReachPx(ps, 'bow', true), 675 * (1 + 0.55 * prog3StatValue(ps, 'range', 'bow', null)))
      && near(room._hitReachPx(ps, 'bow'), room._rangedReachPx(ps, 'bow', true)));
  room._liveFlags = {};
}

/* ═══ 7. THE CAPS AND THE SWITCHES ═══ */
console.log('\n7. the caps and the switches');
{
  const capsNow = async () => {
    const w = fakeWs();
    room.sessions.set(w, baseSession());
    await room.webSocketMessage(w, JSON.stringify({ type: 'join', id: 'bp_ptsnum_c' + (++mi), name: 'T', phrase: 'p' + mi, protocolVersion: 2, ws: [1, 5], data: { x: -100000, y: -100000, z: WHEEL_ZONE } }));
    const ss = w.sent.find((x) => x.type === 'state_sync');
    return (ss && (ss.caps || (ss.payload && ss.payload.caps))) || {};
  };
  const on = await capsNow();
  check('7a. the worker says luckSize, manaRung and shortRanged', on.luckSize === 1 && on.manaRung === 1 && on.shortRanged === 1, { luckSize: on.luckSize, manaRung: on.manaRung, shortRanged: on.shortRanged });
  room._liveFlags = { lucksize: false, manarung: false, shortranged: false };
  const off = await capsNow();
  check('7b. ...and each switch thrown un-says its own', off.luckSize === undefined && off.manaRung === undefined && off.shortRanged === undefined);
  room._liveFlags = {};
  check('7c. six switches, each lower case, each on unless thrown',
    PTS_SWITCHES.length === 6 && PTS_SWITCHES.every((n) => n === n.toLowerCase() && room._ptsOn(n)), PTS_SWITCHES);
  room._liveFlags = Object.fromEntries(PTS_SWITCHES.map((n) => [n, false]));
  check('7d. all six thrown: every number is today\'s', room._luckDmgMax() === 2.0 && room._manaPointWeight() === 1
    && room._rangeTop('bow') === 0.55 && room._staminaRegenBase(ps) === 7 && room._elemScale(ps, 'sword', 20) === 1
    && room._smoulderPower(ps, null, 'sword', 20) === 0);
  room._liveFlags = { lucksize: 'no' };
  check('7e. only `false` throws a switch (a truthy value leaves it on)', room._ptsOn('lucksize'));
  room._liveFlags = {};
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);

/* A BLOCK COSTS STAMINA BY THE HIT -- v2.3.6987 (card PTS, the PTS sessions'
 * part 9; server/src/blockhit.js; docs/specs/six-points.md, "Stamina and the
 * shield").
 *
 * The owner, 2026-12-02 UTC: Stamina is the "Shield fighter"'s stat; "I don't
 * want it to provide extra defense.  Maybe like a total "shield hp" with a
 * "shield hp generation" per second?"; and "One bar": the stamina bar IS the
 * shield's hp, a blocked hit drains it by HOW HARD it hits, a better shield
 * loses less per point.
 *
 *   1. off (`blockbyhit: false`): today's flat 10 (x Bulwark, at least 1),
 *      whatever the blow;
 *   2. on: an ordinary hit of your level costs 10 at every level, and the
 *      cost rises with the hit;
 *   3. the floor: a weak hit costs FLOOR (2), never nothing;
 *   4. the guard break: one blow takes at most half the bar (a full guard
 *      holds), the next one breaks it; a bar under half breaks on one;
 *   5. the shield's saving: the worker's own tier table by gearBase (Pine:
 *      the full price; iron 9; diamond 7; at most half off), never the
 *      piece's stored tierMult, never its gem;
 *   6. the rail and the free rows: a slam priced by the blow its rail leaves;
 *      a snowball still free; a parry still free and paid back;
 *   7. the duel: a player's blocked blow priced by the worker's own roll (the
 *      claim path) and by the raw an ability hands the door (_strikePlayer);
 *   8. the cap: caps.blockByHit at the join, gone with the switch thrown;
 *   9. the page's copy (src/data/blockByHit.js) prices as the worker does;
 *  10. nothing new is written: a blocked hit still rides the pools' save.
 *
 * Planted faults, each turning this red (tried 2026-12-02): BASE 10 -> 12
 * (2, 9); FLOOR 2 -> 1 (3); MAX_BAR_SHARE 0.5 -> 1 (4); shieldTierMult
 * reading the piece's own tierMult (5); the rail left out of _hitWouldBe (6);
 * the duel priced by the claim's dmgBase (7); the switch read the wrong way
 * round (1, 8); the page's SHIELD_EXP 0.5 -> 0.6 (9). */
import { GameRoom } from '../src/index.js';
import { BLOCK_HIT, blockRefHit, shieldBlockMult, shieldTierMult, blockCostByHit, stamBlockMult, blockSaveMult } from '../src/blockhit.js';
import { BLOCK_STAMINA_COST, BLACKSMITH_TIERS, WOODWORKING_TIERS } from '../src/data.js';
import * as PG from '../../src/data/blockByHit.js';
import { setOneFormulaEnabled } from '../../src/data/oneFormula.js';

let NOW = 1_770_000_000_000;
Date.now = () => NOW;
Math.random = () => 0.999;   /* sure hits: no Dodge, no crit */

let failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('PASS', name);
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

function makeState() {
  const store = new Map();
  return {
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => { if (k && typeof k === 'object') { for (const [kk, vv] of Object.entries(k)) store.set(kk, vv); return; } store.set(k, v); },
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
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'T', phrase: 'p-' + id, protocolVersion: 2, ws: [1, 5], data: { x: 200, y: 200, z: 'town' } }));
}
const PA = 'bp_bbh_a', PB = 'bp_bbh_b';
const wsA = fakeWs(), wsB = fakeWs();
await join(wsA, PA);
await join(wsB, PB);
const A = room.playerState[PA], B = room.playerState[PB];
check('(two joined characters on prog3)', !!(A && A.prog3 && B && B.prog3));

/* a character of level L (one weapon trained) */
function atLevel(ps, L) {
  ps.prog3.sk.sword.level = L; ps.prog3.sk.bow.level = 1; ps.prog3.sk.staff.level = 1;
  return room._prog3CharLevel(ps);
}
/* a monster's blow of `raw` on B, B's shield up facing it (raised long ago:
   no parry), through the one door */
const M = { id: 'bbh-m', arch: 'fodder', level: 1, hp: 50, maxHp: 50, dmg: 30, alive: true, x: 100, y: 200, statuses: {} };
function blow(raw, o) {
  o = o || {};
  B.z = 'town'; B.x = 140; B.y = 200;
  B.dead = false; B.dying = false; B.disconnected = false;
  B.hp = B.maxHp; B.stamina = o.stamina != null ? o.stamina : B.maxStamina;
  B.dodging = false; B._rollUntil = 0; B._zoneEntryGraceUntil = 0; B._guardBrokenUntil = 0;
  B.blocking = true; B.blockStartT = o.parry ? NOW - 50 : NOW - 5000; B.ba = Math.PI;
  const st0 = B.stamina, hp0 = B.hp;
  room.eventBuffer.length = 0;
  room._monsterHit({ src: o.src || 'pile', zoneId: 'town', pid: PB, m: M, mid: M.id, lvl: M.level, raw, at: { x: M.x, y: M.y }, from: o.from, now: NOW });
  const ev = room.eventBuffer.find((e) => e.type === 'monster_attack' && e.payload.targetId === PB);
  return { cost: st0 - B.stamina, hpLost: hp0 - B.hp, ev: ev && ev.payload, broke: B._guardBrokenUntil > NOW, up: B.blocking };
}
const ref = (ps) => room._blockRefHit(ps);

/* ── 1. off: today's flat cost exactly ── */
{
  room._liveFlags = { blockbyhit: false };
  atLevel(B, 1); B.shield = null;
  const weak = blow(3), hard = blow(500);
  check('1. `blockbyhit: false`: a weak and a hard blow both cost the flat BLOCK_STAMINA_COST (10), no HP', weak.cost === BLOCK_STAMINA_COST && hard.cost === BLOCK_STAMINA_COST && weak.hpLost === 0 && hard.hpLost === 0, { weak: weak.cost, hard: hard.cost });
  B.shield = { gearBase: 'diamond', name: 'x' };
  check('1. ...whatever shield is worn', blow(50).cost === BLOCK_STAMINA_COST);
  B.shield = null;
  check('1. ...and the price is Bulwark\'s, as before (1 on prog3)', room._blockHitCost(B, 999) === Math.max(1, Math.round(BLOCK_STAMINA_COST * room._blockStaminaMult(B))));
  room._liveFlags = {};
}

/* ── 2. on: an ordinary hit of your level costs 10; the cost rises with the hit ── */
{
  const bad = [];
  for (const L of [1, 5, 8, 15, 20, 30, 40, 60, 90]) {
    const lv = atLevel(B, L);
    const r = ref(B);
    const c = blow(r).cost;
    if (c !== BLOCK_HIT.BASE) bad.push({ L, lv, ref: r, cost: c });
  }
  check('2. on: an ordinary hit of your own level costs BASE (10) at every level -- what every block cost until now', bad.length === 0, bad);
  atLevel(B, 20);
  const r = ref(B);
  const costs = [0.25, 0.5, 1, 1.5, 2, 3].map((k) => blow(Math.round(r * k)).cost);
  check('2. ...and rises with the hit: a quarter, half, the same, 1.5x, 2x, 3x', costs.every((c, i) => i === 0 || c > costs[i - 1]) && costs[1] === 5 && costs[3] === 15 && costs[4] === 20 && costs[5] === 30, costs);
  /* the worker's own monster: a dmgMult-1.0 monster of level L hits ref(L) */
  const z = { level: [20, 20], element: null };
  const mm = room._makeZoneMonster('town', z, { arch: 'sentinel' }, 'bbh-ref', 0, 0, 20);
  check('2. the ordinary hit IS a dmgMult-1.0 monster of your level, as the worker builds it (sentinel, level 20)', mm.dmg === r, { monster: mm.dmg, ref: r });
}

/* ── 3. the floor ── */
{
  atLevel(B, 40);
  check('3. a weak blow (a level-1 slime\'s tap on a level-40 character) costs FLOOR (2), never nothing', blow(21).cost === BLOCK_HIT.FLOOR && BLOCK_HIT.FLOOR === 2);
  check('3. ...a blow of 1 too', blow(1).cost === BLOCK_HIT.FLOOR);
}

/* ── 4. the guard break ── */
{
  atLevel(B, 1); B.maxStamina = 100;
  const one = blow(ref(B) * 40);
  check('4. one huge blow on a full bar takes half of it (MAX_BAR_SHARE), and the guard holds', one.cost === 50 && one.up && !one.broke, one);
  const two = blow(ref(B) * 40, { stamina: 50 });
  check('4. ...the next one empties it and breaks the guard (3 s, the guard door)', two.cost === 50 && B.stamina === 0 && !two.up && two.broke, two);
  const low = blow(ref(B) * 3, { stamina: 25 });
  check('4. a bar under the blow\'s price breaks on one blow', low.cost === 25 && low.broke, low);
  B.maxStamina = 160;
  check('4. a bigger bar\'s half is bigger (Stamina points buy guard)', blow(ref(B) * 40).cost === 80);
  B.maxStamina = 100;
}

/* ── 5. the shield's saving ── */
{
  atLevel(B, 10);
  const r = ref(B);
  const wear = (gb, extra) => { B.shield = gb ? Object.assign({ gearBase: gb, name: 'test shield', tierMult: 1 }, extra || {}) : null; return blow(r).cost; };
  const pine = wear('wood'), none = wear(null);
  check('5. the Pine Shield (wood, 1.00) pays the full price -- as a guard with no shield the worker knows', pine === 10 && none === 10, { pine, none });
  const iron = wear('iron'), steel = wear('steel'), diamond = wear('diamond'), world = wear('worldbreaker');
  check('5. a better shield loses less per point: iron 9, black steel 8, diamond 7, worldbreaker at most half off (5)',
    iron === 9 && steel === 8 && diamond === 7 && world === 5, { iron, steel, diamond, world });
  check('5. a woodworking shield reads its own table', shieldTierMult({ gearBase: 'ww_ironbark' }) === WOODWORKING_TIERS.ironbark.tierMult);
  check('5. the worker reads its own tier table, never the piece\'s stored tierMult (a wood piece saying 8)', wear('wood', { tierMult: 8 }) === 10);
  check('5. ...nor its gem (the shield gems\' lines stay unused: TRAPS §305)', wear('iron', { gem: 'flame' }) === iron);
  check('5. ...and the saving scales a weak and a hard blow alike', (B.shield = { gearBase: 'diamond' }) && blow(r * 3).cost === Math.round(30 / Math.sqrt(BLACKSMITH_TIERS.diamond.tierMult)));
  B.shield = null;
}

/* ── 6. the rail and the free rows ── */
{
  atLevel(B, 1);
  const r = ref(B);
  const railed = Math.floor(B.maxHp * 0.5);
  const slam = blow(railed * 3, { src: 'kit' });
  check('6. a slam past its one-hit rail is priced by the blow the rail leaves (half your health), not its raw',
    slam.cost === Math.min(50, Math.round(10 * railed / r)) && slam.ev && slam.ev.staminaDrain === slam.cost, { cost: slam.cost, railed, ref: r });
  const ball = blow(r * 5, { src: 'snowball' });
  check('6. a snowball is still blocked free', ball.cost === 0 && ball.ev && ball.ev.blocked && !ball.ev.staminaDrain, ball);
  const parry = blow(r * 5, { parry: true, stamina: 50 });
  check('6. a parry is still free and pays its stamina back', parry.cost === -room.PARRY_STAMINA_REWARD && parry.ev && parry.ev.parried, parry);
  M.statuses = {};
}

/* ── 7. the duel ── */
{
  if (!room._pvpConsent) room._pvpConsent = new Map();
  room._pvpConsent.set(room._pvpPairKey(PA, PB), NOW + 600000);
  const swingAt = () => {
    room._pvpHitLanes = new Map();
    A.x = 0; A.y = 0; A.z = 'town'; A.dying = false; A.dead = false; A._staggerUntil = 0;
    B.x = 40; B.y = 0; B.z = 'town'; B.dodging = false; B._rollUntil = 0; B.dead = false; B.dying = false;
    B._zoneEntryGraceUntil = 0; B.maxHp = 5000; B.hp = 5000; B.maxStamina = 100; B.stamina = 100;
    B._guardBrokenUntil = 0; B.blocking = true; B.ba = Math.PI; B.blockStartT = NOW - 1000;
    room.stateHistory[PB] = [];
    room.eventBuffer.length = 0;
    NOW += 5000;
    room._resolvePvPAttack(room.sessions.get(wsA), { range: 200, arc: 3, angle: 0, dmgBase: 20, critChance: 0 });
    const hit = room.eventBuffer.find((e) => e.type === 'pvp_hit');
    return { cost: 100 - B.stamina, hit: hit && hit.payload };
  };
  atLevel(B, 10);
  room._liveFlags = { blockbyhit: false };
  atLevel(A, 2);
  const off = swingAt();
  check('7. off: a player\'s blocked swing costs the flat 10 (guard: it was blocked)', !!off.hit && off.hit.blocked && off.cost === BLOCK_STAMINA_COST, off);
  room._liveFlags = {};
  atLevel(A, 2);
  const weak = swingAt();
  atLevel(A, 40);
  const hard = swingAt();
  check('7. on: a weak player\'s blocked swing costs less than a strong one\'s, each the price the event names',
    !!weak.hit && weak.hit.blocked && !!hard.hit && hard.hit.blocked && weak.cost >= BLOCK_HIT.FLOOR && hard.cost > weak.cost
      && weak.hit.staminaDrain === weak.cost && hard.hit.staminaDrain === hard.cost && B.hp === 5000, { weak: weak.cost, hard: hard.cost });
  check('7. ...priced by the worker\'s own roll of the blow it stopped (the claim\'s dmgBase 20 reads nothing)',
    hard.cost === room._blockHitCost(B, hard.hit.dmgBase), { cost: hard.cost, roll: hard.hit.dmgBase, price: room._blockHitCost(B, hard.hit.dmgBase) });
  /* an ability's blow through the door for a server-rolled hit */
  const strike = (raw) => {
    B.stamina = 100; B.hp = 5000; B._guardBrokenUntil = 0; B.blocking = true; B.ba = Math.PI; B.blockStartT = NOW - 1000; B._rollUntil = 0;
    A._staggerUntil = 0; NOW += 5000;
    const r = room._strikePlayer(PA, A, PB, B, raw, { fromX: A.x, fromY: A.y });
    return { cost: 100 - B.stamina, blocked: !!(r && r.blocked) };
  };
  const r10 = ref(B);
  const sw = strike(Math.round(r10 / 2)), sh = strike(r10 * 2);
  check('7. an ability\'s blocked blow (_strikePlayer): half an ordinary hit 5, double 20', sw.blocked && sh.blocked && sw.cost === 5 && sh.cost === 20, { sw, sh });
  room._liveFlags = { blockbyhit: false };
  check('7. ...and the flat 10 with the switch thrown', strike(r10 * 2).cost === BLOCK_STAMINA_COST);
  room._liveFlags = {};
}

/* ── 8. the cap ── */
{
  const caps = (ws) => { const s = ws.sent.filter((m) => m.type === 'state_sync').pop(); return s && s.caps; };
  check('8. caps.blockByHit at the join', !!caps(wsA) && caps(wsA).blockByHit === 1, caps(wsA) && caps(wsA).blockByHit);
  room._liveFlags = { blockbyhit: false };
  const ws3 = fakeWs();
  await join(ws3, 'bp_bbh_c');
  check('8. ...and not with `blockbyhit: false`', !!caps(ws3) && caps(ws3).blockByHit === undefined, caps(ws3) && caps(ws3).blockByHit);
  room._liveFlags = {};
}

/* ── 9. the page's copy ── */
{
  const keys = Object.keys(BLOCK_HIT).sort();
  check('9. the page\'s BLOCK_HIT is the worker\'s, field for field', JSON.stringify(keys) === JSON.stringify(Object.keys(PG.BLOCK_HIT).sort()) && keys.every((k) => BLOCK_HIT[k] === PG.BLOCK_HIT[k]), { worker: BLOCK_HIT, page: PG.BLOCK_HIT });
  setOneFormulaEnabled(true);
  const refBad = [];
  for (let L = 1; L <= 100; L++) if (PG.blockRefHit(L) !== blockRefHit(L, room._monsterHitK(L))) refBad.push(L);
  check('9. the page\'s ordinary hit is the worker\'s at every level (1-100)', refBad.length === 0, refBad.slice(0, 5));
  const tiers = [...Object.keys(BLACKSMITH_TIERS), ...Object.keys(WOODWORKING_TIERS).map((k) => 'ww_' + k), 'nonsense', ''];
  const shBad = tiers.filter((gb) => PG.shieldBlockMult({ gearBase: gb }) !== shieldBlockMult({ gearBase: gb }));
  check('9. the page\'s shield multiplier is the worker\'s for every tier', shBad.length === 0, shBad);
  const samples = [[1, 26, 1, 1, 100], [5, 72, 0.9, 1, 100], [400, 26, 1, 1, 100], [90, 90, 0.5, 1, 130], [0, 10, 1, 0, 0]];
  const cBad = samples.filter(([hit, refHit, shieldMult, bulwark, maxStamina]) => PG.blockCostByHit({ hit, refHit, shieldMult, bulwark, maxStamina }) !== blockCostByHit({ hit, refHit, shieldMult, bulwark, maxStamina }));
  check('9. the page\'s price is the worker\'s', cBad.length === 0, cBad);
  check('9. the card\'s numbers: Pine 10 and saves 0; iron 9 and saves 11%; diamond 7 and saves 32%',
    PG.shieldOrdinaryCost({ gearBase: 'wood' }) === 10 && PG.shieldSavingPct({ gearBase: 'wood' }) === 0
      && PG.shieldOrdinaryCost({ gearBase: 'iron' }) === 9 && PG.shieldSavingPct({ gearBase: 'iron' }) === 11
      && PG.shieldOrdinaryCost({ gearBase: 'diamond' }) === 7 && PG.shieldSavingPct({ gearBase: 'diamond' }) === 32);
  PG.setBlockByHitEnabled(false);
  check('9. with no cap the page says the worker does not price by the hit', PG.isBlockByHitOn() === false);
}

/* ── 11. one name each: the bar's block (prog3.js _blockCost, a roll's and a
   special's price) is not this file's (the first cut named its price
   _blockCost and the mixin replaced prog3's: every roll and special priced
   as a blocked hit -- precheck's potions suite caught it) ── */
{
  const { prog3Methods } = await import('../src/prog3.js');
  check('11. GameRoom._blockCost is still prog3\'s (a roll and a special pay a block of the bar)', GameRoom.prototype._blockCost === prog3Methods._blockCost);
  const mine = ['_blockByHitOn', '_blockHitCost', '_blockRefHit'];
  check('11. ...and this file\'s three names are its own', mine.every((k) => typeof GameRoom.prototype[k] === 'function' && !Object.prototype.hasOwnProperty.call(prog3Methods, k)));
}

/* ── 12. v2.3.6988 (card PTS, part 10): Stamina's second job ──
   The owner, about 21:24 UTC 2026-12-02: "Go your picks including A" -- each
   Stamina point makes a blocked hit a little cheaper.  Off (`stamblock:
   false`): part 9's price exactly. */
{
  atLevel(B, 10);
  const r = ref(B);
  B.shield = { gearBase: 'wood', name: 'Pine Shield', tierMult: 1 };
  const withPts = (n) => { B.prog3.alloc.stam = n; return blow(r * 3).cost; };
  const c0 = withPts(0), c5 = withPts(5), c10 = withPts(10), c40 = withPts(40), c400 = withPts(400);
  check('12. a hard blow (3 ordinary hits, 30): 5 Stamina points 26, 10 points 24, 40 points 20 -- the first points buy most',
    c0 === 30 && c5 === 26 && c10 === 24 && c40 === 20 && c400 === Math.round(30 * stamBlockMult(400, 1)), { c0, c5, c10, c40, c400 });
  check('12. ...never more than STAM_SAVE_MAX (40 %) off, whatever the points', stamBlockMult(999, 1) > 1 - BLOCK_HIT.STAM_SAVE_MAX && stamBlockMult(999, 1) < 0.61);
  B.shield = null;
  const noShield = withPts(10);
  /* the partner as the worker reads it (partners.js; `partners: false`: every stat full) */
  const share = room._statPartner(B, 'stam');
  check('12. its partner is a shield: 10 points without one count as 8 (4/5) -- or 10 with the partners switched off',
    noShield === Math.round(30 * stamBlockMult(10 * share, 1)) && (share < 1 ? noShield > c10 : noShield === c10), { noShield, c10, share });
  B.shield = { gearBase: 'worldbreaker', name: 'x' };
  const both = withPts(400);
  check('12. with the best shield, the two savings together never go below SAVE_MIN (35 % of the price): a block is never nearly free',
    both === Math.round(30 * BLOCK_HIT.SAVE_MIN) && blockSaveMult(0.5, 0.6) === BLOCK_HIT.SAVE_MIN, { both });
  check('12. ...and the floor still holds under it (a tap costs 2)', (B.prog3.alloc.stam = 400, blow(1).cost === BLOCK_HIT.FLOOR));
  room._liveFlags = { stamblock: false };
  B.shield = { gearBase: 'wood', name: 'Pine Shield', tierMult: 1 };
  check('12. `stamblock: false`: 40 points save nothing -- part 9\'s price exactly', withPts(40) === 30);
  const ws4 = fakeWs();
  await join(ws4, 'bp_bbh_d');
  const caps4 = (ws4.sent.filter((m) => m.type === 'state_sync').pop() || {}).caps || {};
  check('12. ...and caps.stamBlock is off at the next join (caps.blockByHit stays)', caps4.stamBlock === undefined && caps4.blockByHit === 1, caps4);
  room._liveFlags = {};
  const caps1 = (wsA.sent.filter((m) => m.type === 'state_sync').pop() || {}).caps || {};
  check('12. caps.stamBlock at the join', caps1.stamBlock === 1, caps1.stamBlock);
  room._liveFlags = { blockbyhit: false };
  check('12. under `blockbyhit: false` Stamina saves nothing either (the flat 10)', withPts(40) === BLOCK_STAMINA_COST);
  room._liveFlags = {};
  B.prog3.alloc.stam = 0; B.shield = null;
  /* the page's copy */
  const samples = [[0, 1], [5, 1], [10, 0.8], [40, 1], [999, 1]];
  check('12. the page\'s Stamina saving is the worker\'s', samples.every(([p, sh]) => PG.stamBlockMult(p, sh) === stamBlockMult(p, sh)) && PG.blockSaveMult(0.5, 0.6) === blockSaveMult(0.5, 0.6));
}

/* ── 10. nothing new is written ── */
{
  atLevel(B, 5); B.z = 'town';
  let full = 0, pools = 0;
  const f0 = room._saveRpg, p0 = room._saveRpgPools;
  room._saveRpg = function () { full++; }; room._saveRpgPools = function () { pools++; };
  blow(ref(B) * 2);
  room._saveRpg = f0; room._saveRpgPools = p0;
  check('10. a blocked blow priced by the hit saves the pools once (coalesced) and nothing else, as before', full === 0 && pools === 1, { full, pools });
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL PASS');
process.exit(failures ? 1 : 0);

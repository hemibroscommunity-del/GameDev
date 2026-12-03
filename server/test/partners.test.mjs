/* EVERY STAT HAS A PARTNER -- v2.3.6983 (card PTS PR 4; docs/specs/six-points.md
 * (b), (c) and (g) 3; server/src/partners.js).
 *
 * The owner, 2026-12-02: "It could reach full synergy potential with certain
 * items equipped or combinations of things and remain somewhat underpowered
 * until then though."  Without its partner a stat buys four fifths of what it
 * buys with it.
 *
 *   1. The table: 13 rows, one a stat the worker allocates, each with its
 *      words; PARTNER_SHARE is 0.8; partnerCut is the hits-it-saves form.
 *   2. Each of the 13, with its partner and without, through the worker's own
 *      paths: the roll (_computeAttackDamage: Power, Special), the readers
 *      (Luck's chance and size, Range, Move), the burn's snapshot
 *      (_applyWeaponElementStatus: Elemental), the sword's cycle
 *      (_fsCycleMs: Speed), the sink (_applyDamage: Defense, Dodge, Resist)
 *      and the bars (_prog3Recompute: Max HP, Stamina, Max Mana).  The stat's
 *      OWN gain (its points against none, in the same kit) without its
 *      partner is 4/5 of its gain with it (a cut: of the hits it saves).
 *   3. Never above full: with every partner the gain is the full-strength
 *      reading's, and the `full` readings (the ceilings, the bounds) never
 *      change with a partner: the move bound (_moveSpeedK), the reach
 *      (_hitRangeMult), the swing allowance (_fsCycleMs(ps, true)), the
 *      hit ceiling (_maxWeaponDmg).
 *   4. The pairing: Special reads the mana bar's blocks, which Max Mana's own
 *      partner (an amulet) can make or break.
 *   5. The meal runs out: the regen tick's check derives the bars again (Max
 *      HP falls to its 4/5), and does nothing while nothing flips.
 *   6. The pet out is the pet book's (the worker's record), found by the
 *      player's session id.
 *   7. What the phone sends is not a partner: a join's data naming a meal's
 *      timer leaves Max HP at 4/5.
 *   8. The cap: caps.partners at a join; gone with the switch thrown.
 *   9. THE SWITCH `partners: false`: every one of the 13, in both kits, reads
 *      today's arithmetic (written out here as it stood before this
 *      version), and its gain is the same with or without the partner.
 *
 * Break proofs, tried by hand (each fails this suite; listed in the PR):
 *   - a partner that RAISES a stat (_statPartner returning 1.25)   -> 2, 3
 *   - the switch off leaving one reader cut (Defense's has() read
 *     straight from STAT_PARTNERS in _prog3DefMult)                  -> 9
 *   - a reader that skips _statPartner (Luck's size)                 -> 2
 *   - the partner taken from a field the phone sent (the meal read
 *     from `ps.data`)                                                -> 7
 *   - 0.8 applied twice on one path (Stamina's points in the
 *     recompute and again in its blocks)                             -> 2
 */
import { GameRoom } from '../src/index.js';
import { PROG3, prog3StatValue } from '../src/prog3.js';
import { STAT_PARTNERS, PARTNER_SHARE, PARTNERS, partnerCut } from '../src/partners.js';
import { healthAt } from '../src/oneformula.js';
import { blocksAt } from '../src/abilities.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail).slice(0, 700) : ''); }
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

function makeRoom() {
  const store = new Map();
  const state = {
    storage: { get: async (k) => store.get(k), put: async (k, v) => { store.set(k, JSON.parse(JSON.stringify(v))); }, list: async () => new Map(), delete: async (k) => { store.delete(k); } },
    getWebSockets: () => [], acceptWebSocket: () => {},
  };
  const env = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
  const room = new GameRoom(state, env);
  clearInterval(room.tickInterval); room.tickInterval = null;
  return room;
}
const room = makeRoom();
/* v2.3.6984 (card PTS PR 5): this suite holds the partners on today's
   numbers (Luck's x3.5, the ladder of 20, the 675 px reach, the flat burn):
   the five new numbers are pts-numbers.test's, each with its switch thrown
   here (ptsnumbers.js PTS_SWITCHES) */
const NUMBERS_OFF = Object.freeze({ elemscale: false, smoulder: false, lucksize: false, manarung: false, stamregen: false, shortranged: false });
room._liveFlags = { ...NUMBERS_OFF };

/* ═══ a character: every weapon at level 20; points only where asked ═══ */
const L = 20;
const LANES = ['sword', 'bow', 'staff'];
const ATK = Object.keys(PROG3.ATK), BODY = Object.keys(PROG3.BODY);
/* the full kit: every partner (but Stamina's shield, which is Dodge's
   loss: the shield fork) -- the best rung a level-20 skill wears
   (obsidian, ironbark: index 5), hardened, a storm and a wind gem */
function fullKit() {
  const blade = (type, base) => ({ type, gearBase: base, tierMult: 1.74, hardness: 1, element1: 'storm', element2: 'wind', quality: 'normal' });
  return {
    weapon: blade('greatsword', 'obsidian'),
    rangedWeapon: blade('bow', 'ww_ironbark'),
    staffWeapon: blade('staff', 'ww_ironbark'),
    armor: { name: 'Torso', mat: 'iron', tierMult: 2, quality: 'normal' },
    legsArmor: { name: 'Greaves', mat: 'iron', tierMult: 2, quality: 'normal' },
    shield: null,
    amulet: { tier: 'simple', gem: null, name: 'Gold Amulet' },
    meal: true, pet: true, staffLvl: L,
  };
}
/* each stat's partner taken away, and nothing else */
const STRIP = {
  dmg: (k) => { k.weapon = { ...k.weapon, gearBase: 'steel', tierMult: 1.4 }; },
  luck: (k) => { k.weapon = { ...k.weapon, hardness: 0 }; },
  special: (k) => { k.amulet = null; },
  elem: (k) => { k.weapon = { ...k.weapon, element1: null, element2: null }; },
  aspd: (k) => { k.weapon = { ...k.weapon, element1: 'flame' }; },
  range: (k) => { k.rangedWeapon = { ...k.rangedWeapon, element2: null }; },
  hp: (k) => { k.meal = false; },
  def: (k) => { k.armor = null; },
  dodge: (k) => { k.shield = { name: 'Pine Shield', gearBase: 'wood', tierMult: 1 }; },
  eres: (k) => { k.pet = false; },
  stam: () => {},            /* Stamina's partner is the shield: its kit WITH is below */
  mana: (k) => { k.amulet = null; },
  move: (k) => { k.legsArmor = null; },
};
const WITH = { stam: (k) => { k.shield = { name: 'Pine Shield', gearBase: 'wood', tierMult: 1 }; } };
let seq = 0;
function make(kit, pts) {
  const p3 = { sk: {}, alloc: {}, atk: {}, pool: 0, poolBy: { sword: 0, bow: 0, staff: 0 }, shared: 0, free: 0, freeBy: { sword: 0, bow: 0, staff: 0 } };
  for (const c of LANES) { p3.sk[c] = { level: c === 'staff' ? kit.staffLvl : L, xp: 0 }; p3.atk[c] = {}; for (const s of ATK) p3.atk[c][s] = 0; }
  for (const s of BODY) p3.alloc[s] = 0;
  for (const [s, n] of Object.entries(pts || {})) {
    if (PROG3.ATK[s]) for (const c of LANES) p3.atk[c][s] = n; else p3.alloc[s] = n;
  }
  const id = 'p' + (++seq);
  const ps = { x: 0, y: 0, z: 'town', prog3: p3, _buffs: {}, activeSlot: 'melee' };
  for (const k of ['weapon', 'rangedWeapon', 'staffWeapon', 'armor', 'legsArmor', 'shield', 'amulet']) ps[k] = kit[k];
  if (kit.meal) ps._buffs.rest = Date.now() + 3600e3;
  room.playerState[id] = ps;
  if (kit.pet) room._petbookMap().set(id, { rec: { active: 'pet1', list: [{ id: 'pet1', kind: 'dewdrop', lv: 1 }] } });
  room._prog3Recompute(ps);
  return { id, ps };
}
const withDice = (fn, dice) => { const r = Math.random; Math.random = dice; try { return fn(); } finally { Math.random = r; } };

/* ═══ the worker's number for each stat, and the GAIN its points buy ═══
   `gain(num0, num)`: a multiplier's bonus, or (a cut) the hits it saves */
const MID = () => 0.5;            /* the band's middle; no crit below 50 % */
const NEVER = () => 0.999999;     /* never dodged */
const hitOf = (ps, special) => withDice(() => room._computeAttackDamage(ps, 'melee', special, { targetLevel: L }).dmg, MID);
const takenOf = (ps, elemental) => withDice(() => room._applyDamage(ps, 10000, false, { attackerLevel: L, elemental }).dmgTaken, NEVER);
function dodgedShare(ps) {
  const N = 4000; let n = 0, i = 0;
  const dice = () => (i++ % N + 0.5) / N;
  for (let k = 0; k < N; k++) { i = k; if (withDice(() => room._applyDamage(ps, 100, false, { attackerLevel: L }).dodged, () => (k + 0.5) / N)) n++; }
  void dice;
  return n / N;
}
const rel = (a0, a) => a / a0 - 1;            /* a bonus: how much more */
const saved = (t0, t) => t0 / t - 1;          /* a cut: the extra hits survived */
const NUM = {
  dmg: { n: (ps) => hitOf(ps, false), gain: rel },
  special: { n: (ps) => hitOf(ps, true), gain: rel },
  luck: { n: (ps) => (room._prog3CritChance(ps, 'sword', L) - PROG3.ATK.luck.base) + (room._prog3CritMult(ps, 'sword', L) - 1.5) * 1000, gain: (a0, a) => a - a0,
    /* both halves at once, and each alone below (§2b) */ },
  elem: { n: (ps) => { const m = { id: 'm1', hp: 1e6, maxHp: 1e6, level: L, statuses: {} }; room._applyWeaponElementStatus(m, 'flame', 'x', ps, Date.now(), 'sword'); const st = Object.values(m.statuses)[0]; return st ? st.power : 0; }, gain: (a0, a) => a - a0 },
  aspd: { n: (ps) => room._fsCycleMs(ps), gain: (c0, c) => c0 / c - 1 },
  range: { n: (ps) => room._prog3RangeMult(ps, 'bow'), gain: (a0, a) => a - a0 },
  move: { n: (ps) => room._prog3MoveMult(ps), gain: (a0, a) => a - a0 },
  hp: { n: (ps) => ps.maxHp, gain: (a0, a) => a - a0 },
  stam: { n: (ps) => ps.maxStamina, gain: (a0, a) => a - a0 },
  mana: { n: (ps) => ps.maxMana, gain: (a0, a) => a - a0 },
  def: { n: (ps) => takenOf(ps, false), gain: saved },
  eres: { n: (ps) => takenOf(ps, true), gain: saved },
  dodge: { n: (ps) => dodgedShare(ps), gain: (d0, d) => (1 - d0) / (1 - d) - 1 },
};
const PTS = 20;
/* the points a stat's test holds: its own, and (Special) the Max Mana that
   makes the sixth block with an amulet (staff level 1: 1 + 20 = 21 invested)
   and not without one (1 + 16) */
function ptsFor(s) { return s === 'special' ? { special: PTS, mana: 20 } : { [s]: PTS }; }
function kitFor(s, wth) {
  const k = fullKit();
  if (s === 'special') k.staffLvl = 1;
  if (wth) { if (WITH[s]) WITH[s](k); } else STRIP[s](k);
  return k;
}
function gainOf(s, wth) {
  const k = kitFor(s, wth);
  const pts = ptsFor(s);
  const base = { ...pts }; base[s] = 0;
  const a = make(k, pts).ps, a0 = make(k, base).ps;
  return NUM[s].gain(NUM[s].n(a0), NUM[s].n(a));
}

/* ═══ 1. THE TABLE ═══ */
console.log('\n1. the table');
{
  const names = Object.keys(STAT_PARTNERS).sort();
  check('1a. one row for each of the 13 stats the worker allocates', JSON.stringify(names) === JSON.stringify([...ATK, ...BODY].sort()), names);
  check('1b. ...each with its player\'s words', names.every((s) => typeof STAT_PARTNERS[s].what === 'string' && STAT_PARTNERS[s].what.length > 4));
  check('1c. four fifths', PARTNER_SHARE === 0.8 && PARTNERS.SHARE === 0.8);
  check('1d. a 38 % cut at 4/5 of the hits it saves reads 33 %', near(partnerCut(0.38, 0.8), 0.329, 0.001), partnerCut(0.38, 0.8));
  check('1e. ...and at share 1 is itself, bit for bit', partnerCut(0.38, 1) === 0.38 && partnerCut(0, 0.8) === 0);
}

/* ═══ 2. EACH OF THE 13, WITH AND WITHOUT ═══ */
console.log('\n2. each stat\'s own gain without its partner, over its gain with it');
const RATIO = Object.create(null);
for (const s of [...ATK, ...BODY]) {
  const gW = gainOf(s, true), gO = gainOf(s, false);
  RATIO[s] = gO / gW;
  check(`2. ${STAT_PARTNERS[s].name}: its partner (${STAT_PARTNERS[s].what}) missing, it buys 4/5 (${gO.toFixed(4)} / ${gW.toFixed(4)})`,
    gW > 0 && near(gO / gW, 0.8, 0.02), { s, gW, gO, r: gO / gW });
}
{
  /* 2b. Luck's two halves, each 4/5 */
  const a = make(kitFor('luck', true), { luck: PTS }).ps, b = make(kitFor('luck', false), { luck: PTS }).ps;
  const ch = (ps) => room._prog3CritChance(ps, 'sword', L) - PROG3.ATK.luck.base, sz = (ps) => room._prog3CritMult(ps, 'sword', L) - 1.5;
  check('2b. Luck: its crit chance AND its crit size each 4/5', near(ch(b) / ch(a), 0.8, 1e-9) && near(sz(b) / sz(a), 0.8, 1e-9), [ch(a), ch(b), sz(a), sz(b)]);
  /* 2c. the bars' blocks: a point counts 4/5 there too, and ONCE (50
     Stamina points: their 40 without the shield, never 32) */
  const s1 = make({ ...fullKit(), shield: { name: 'Pine Shield', tierMult: 1 } }, { stam: 50 }).ps, s0 = make(fullKit(), { stam: 50 }).ps;
  check('2c. Stamina\'s blocks count its points at 4/5, once (50 points: ' + s1.stamBlocks + ' blocks with a shield, ' + s0.stamBlocks + ' without)', s1.stamBlocks === blocksAt(50) && s0.stamBlocks === blocksAt(40) && blocksAt(40) !== blocksAt(32), [s1.stamBlocks, s0.stamBlocks]);
}

/* ═══ 3. NEVER ABOVE FULL; THE CEILINGS AND BOUNDS NEVER MOVE ═══ */
console.log('\n3. never above full, and the bounds stand still');
{
  const a = make(fullKit(), { dmg: PTS, luck: PTS, special: PTS, range: PTS, aspd: PTS, move: PTS }).ps;
  check('3a. with its partner Power reads its full strength', room._prog3PowerMult(a, 'sword', L) === room._prog3PowerMult(a, 'sword', L, true));
  const bare = { weapon: { type: 'greatsword', gearBase: 'copper', tierMult: 1.12 }, rangedWeapon: null, staffWeapon: null, armor: null, legsArmor: null, shield: { name: 'Pine Shield', tierMult: 1 }, amulet: null, meal: false, pet: false, staffLvl: L };
  const all = {}; for (const s of [...ATK, ...BODY]) all[s] = PTS;
  const b = make(bare, all).ps, f = make(fullKit(), all).ps;
  let over = [];
  for (const s of ['dmg', 'luck', 'special', 'elem', 'aspd', 'range', 'hp', 'def', 'dodge', 'eres', 'stam', 'mana', 'move']) {
    const sh = room._statPartner(b, s, 'sword');
    if (!(sh === 1 || sh === PARTNER_SHARE)) over.push([s, sh]);
  }
  check('3b. a partner is 1 or 4/5, never more', over.length === 0, over);
  const k1 = room._moveSpeedK(b, {}), k2 = room._moveSpeedK(f, {});
  check('3c. the move bound is the same with greaves and without (full strength), though the move itself is not', k1.moveMult === k2.moveMult && room._prog3MoveMult(b) < room._prog3MoveMult(f), [k1, k2]);
  check('3d. the reach\'s bound is the same with a wind gem and without', room._hitRangeMult(b, 'bow') === room._hitRangeMult(f, 'bow') && room._hitRangeMult(b, 'bow') > 1);
  check('3e. the sword\'s swing allowance is the same with a storm gem and without', room._fsCycleMs(b, true) === room._fsCycleMs(f, true) && room._fsCycleMs(b) > room._fsCycleMs(f), [room._fsCycleMs(b, true), room._fsCycleMs(b), room._fsCycleMs(f)]);
  /* the ceilings (combat.js _maxDmgForAttacker: Power, Luck's size, Special)
     of a character missing every partner: the same with the partners on as
     with them off */
  const ceil = (ps) => [room._maxDmgForAttacker(ps, false), room._maxDmgForAttacker(ps, true)];
  const cOn = ceil(b); room._liveFlags = { partners: false, ...NUMBERS_OFF }; const cOff = ceil(b); room._liveFlags = { ...NUMBERS_OFF };
  check('3f. the hit ceilings are the same with the partners on and off (full strength)', JSON.stringify(cOn) === JSON.stringify(cOff), [cOn, cOff]);
  let under = true;
  for (let i = 0; i < 300; i++) {
    const sp = i % 3 === 0;
    const r = withDice(() => room._computeAttackDamage(b, 'melee', sp, {}), () => ((i * 7919) % 1000) / 1000);
    if (r.dmg > room._maxDmgForAttacker(b, sp) + 1e-9) { under = false; break; }
  }
  check('3g. ...and every roll stays under it', under);
}

/* ═══ 4. THE PAIRING ═══ */
console.log('\n4. Special\'s pairing: the mana bar\'s sixth block');
{
  const a = make(kitFor('special', true), ptsFor('special')).ps, b = make(kitFor('special', false), ptsFor('special')).ps;
  check('4a. 20 Max Mana points and Magic 1 with an amulet: 6 blocks, Special full', a.manaBlocks === 6 && room._statPartner(a, 'special', 'sword') === 1, a.manaBlocks);
  check('4b. ...without the amulet Max Mana counts 16: 5 blocks, Special 4/5', b.manaBlocks === 5 && room._statPartner(b, 'special', 'sword') === PARTNER_SHARE, b.manaBlocks);
}

/* ═══ 5. THE MEAL RUNS OUT ═══ */
console.log('\n5. the meal runs out');
{
  const { ps } = make(fullKit(), { hp: PTS });
  const full = ps.maxHp;
  check('5a. nothing flipped: the regen tick\'s check does nothing', room._partnerBarsCheck(ps) === false && ps.maxHp === full);
  ps._buffs.rest = Date.now() - 1;
  check('5b. the meal over: the check derives the bars again', room._partnerBarsCheck(ps) === true, ps._p3Bars);
  check('5c. ...Max HP at its 4/5 (' + full + ' -> ' + ps.maxHp + ')', full - ps.maxHp === Math.round(PTS * 0.2 * (healthAt(L, 1, true, true) - healthAt(L, 0, true, true))), [full, ps.maxHp]);
  check('5d. ...and once: the next check does nothing', room._partnerBarsCheck(ps) === false);
  check('5e. ...health over the new bar is cut to it', ps.hp <= ps.maxHp);
}

/* ═══ 6. THE PET OUT ═══ */
console.log('\n6. the pet out is the pet book\'s');
{
  const { id, ps } = make(fullKit(), { eres: PTS });
  check('6a. a pet out: Resist full', room._statPartner(ps, 'eres') === 1);
  room._petbookMap().get(id).rec.active = null;
  check('6b. the pet put away in the book: Resist 4/5', room._statPartner(ps, 'eres') === PARTNER_SHARE);
  const lone = { prog3: ps.prog3 };
  check('6c. a character the room does not hold (no session): no pet', room._statPartner(lone, 'eres') === PARTNER_SHARE);
}

/* ═══ 7. WHAT THE PHONE SENDS IS NOT A PARTNER ═══ */
console.log('\n7. the phone\'s claims');
{
  const { ps } = make({ ...fullKit(), meal: false }, { hp: PTS });
  const was = ps.maxHp;
  ps.data = { _buffs: { rest: Date.now() + 3600e3 }, meal: true, shield: { name: 'claimed' } };
  room._prog3Recompute(ps);
  check('7a. a meal named in what the phone sent: Max HP still 4/5', ps.maxHp === was && room._statPartner(ps, 'hp') === PARTNER_SHARE);
}

/* ═══ 8. THE CAP ═══ */
console.log('\n8. the cap');
{
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const fakeWs = () => ({ sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} });
  const join = async (id) => {
    const ws = fakeWs();
    room.sessions.set(ws, { id: null, name: 'Anon', data: {}, rtt: 0, lastPing: 0, lastRecv: Date.now() });
    await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id, phrase: 'p-' + id, protocolVersion: 2, ws: [1, 5], data: { x: 0, y: 0, z: 'town' } }));
    await settle();
    const sync = ws.sent.find((m) => m.type === 'state_sync');
    return sync && sync.payload && sync.payload.caps ? sync.payload.caps : (sync && sync.caps) || {};
  };
  const c1 = await join('cap_a');
  check('8a. caps.partners at a join', c1.partners === 1, c1.partners);
  room._liveFlags = { partners: false, ...NUMBERS_OFF };
  const c2 = await join('cap_b');
  check('8b. ...not with `partners: false`', !c2.partners, c2.partners);
  room._liveFlags = { ...NUMBERS_OFF };
}

/* ═══ 9. THE SWITCH: today's numbers, exactly ═══ */
console.log('\n9. `partners: false`: today\'s arithmetic, every stat, both kits');
{
  room._liveFlags = { partners: false, ...NUMBERS_OFF };
  /* the readers as they stood before this version (card PTS PR 4) */
  const v = (ps, s, cat, ml) => prog3StatValue(ps, s, cat, ml);
  const TODAY = {
    dmg: (ps) => 1 + PROG3.ATK.dmg.max * v(ps, 'dmg', 'sword', L),
    luck: (ps) => [PROG3.ATK.luck.base + PROG3.ATK.luck.max * v(ps, 'luck', 'sword', L), 1.5 + PROG3.ATK.luck.dmgMax * v(ps, 'luck', 'sword', L)],
    special: (ps) => 1 + PROG3.ATK.special.max * v(ps, 'special', 'sword', L),
    elem: (ps) => PROG3.ATK.elem.max * v(ps, 'elem', 'sword', L),
    aspd: (ps) => PROG3.ATK.aspd.max * v(ps, 'aspd', 'sword', null),
    range: (ps) => 1 + PROG3.ATK.range.max * v(ps, 'range', 'bow', null),
    move: (ps) => 1 + PROG3.BODY.move.max * v(ps, 'move', null, null),
    def: (ps) => 1 - PROG3.BODY.def.max * v(ps, 'def', null, L),
    dodge: (ps) => PROG3.BODY.dodge.max * v(ps, 'dodge', null, L),
    eres: (ps) => 1 - PROG3.BODY.eres.max * v(ps, 'eres', null, L),
    hp: (ps) => healthAt(ps.level, PTS, room._oneFormulaOn(), room._oneLevelOn()),
    stam: (ps) => [Math.floor(100 + PTS * PROG3.BODY.stam.per), blocksAt(PTS)],
    mana: (ps) => [Math.floor(100 + ps.prog3.sk.staff.level * PROG3.MANA_PER_MAGIC_LEVEL + PTS * PROG3.BODY.mana.per), blocksAt(ps.prog3.sk.staff.level + PTS)],
  };
  const NOW = {
    dmg: (ps) => room._prog3PowerMult(ps, 'sword', L),
    luck: (ps) => [room._prog3CritChance(ps, 'sword', L), room._prog3CritMult(ps, 'sword', L)],
    special: (ps) => room._prog3SpecialMult(ps, 'sword', L),
    elem: (ps) => { const m = { id: 'm1', hp: 1e6, maxHp: 1e6, level: L, statuses: {} }; room._applyWeaponElementStatus(m, 'flame', 'x', ps, Date.now(), 'sword'); return Object.values(m.statuses)[0].power / room._attuneMult(ps); },
    aspd: (ps) => room._prog3SpeedCut(ps, 'sword'),
    range: (ps) => room._prog3RangeMult(ps, 'bow'),
    move: (ps) => room._prog3MoveMult(ps),
    def: (ps) => room._prog3DefMult(ps, L),
    dodge: (ps) => room._prog3DodgePct(ps, L),
    eres: (ps) => room._prog3ElemResistMult(ps, L),
    hp: (ps) => ps.maxHp,
    stam: (ps) => [ps.maxStamina, ps.stamBlocks],
    mana: (ps) => [ps.maxMana, ps.manaBlocks],
  };
  let bad = [];
  for (const s of [...ATK, ...BODY]) {
    for (const wth of [true, false]) {
      const ps = make(kitFor(s, wth), { [s]: PTS }).ps;
      const a = JSON.stringify(NOW[s](ps)), b = JSON.stringify(TODAY[s](ps));
      if (a !== b) bad.push({ s, wth, now: a, today: b });
    }
  }
  check('9a. every one of the 13, with its partner and without, reads today\'s arithmetic bit for bit', bad.length === 0, bad);
  bad = [];
  for (const s of [...ATK, ...BODY]) {
    const gW = gainOf(s, true), gO = gainOf(s, false);
    /* the roll and the sink round to whole hit points, and a stripped kit's
       weapon or armour moves the base under them: within two hundredths (a
       partner's cut is a fifth) */
    if (!near(gO / gW, 1, 0.02)) bad.push({ s, gW, gO });
  }
  check('9b. ...and through the roll, the sink and the bars its gain is the same without its partner (to the two hundredths the rounding leaves)', bad.length === 0, bad);
  const ps = make(kitFor('hp', false), { hp: PTS }).ps;
  check('9c. ...and the regen tick\'s check never fires', room._partnerBarsCheck(ps) === false);
  room._liveFlags = { ...NUMBERS_OFF };
}

console.log(`\n${passes} passed, ${failures} failed`);
if (failures) process.exit(1);

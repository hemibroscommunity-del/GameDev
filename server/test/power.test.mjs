/* ═══ v2.3.5480: THE POWER INDEX (server/src/power.js) ═══
 * Card PW, docs/specs/power-index.md.
 *
 *   1. THE CONTROL: 3,000 in every style; its points within the deal its
 *      levels give, its gear through the worker's own equip gate; a build
 *      with no trained skills is not ranked; a hand with no weapon reads 0;
 *      the dice are given back; the phone's numbers it reads are the phone's.
 *   2. THE DICE: the index's mean blow -- the mean of the game's own roll and
 *      what lands of it -- is what 40,000 real blows through the PvP roll
 *      (pvpbalance.js _pvpRollFor) and THE door (combat.js _applyDamage) deal,
 *      within 2 %, for every style, plain and special.
 *   3. NEVER LOWERS: a point more in any stat, a level more in any skill, a
 *      better weapon, armour or grade never lowers a score.
 *   4. THE PREDICTION: random honest characters of levels 1-40 fight
 *      (power-sim.mjs: the worker's own roll, door and regen; positions left
 *      out).  The exponent is fitted on half the pairs; on the other half the
 *      index names the winner more often than today's "Total Power" (the
 *      three levels summed) by a clear margin.  The report prints the plain
 *      level (the highest skill) beside both.
 *   6. THE BOARDS (v2.3.5481, PR 2): a row keeps the index made safe; the
 *      Power board sorts by it and leaves off a row with none or another
 *      version's; the room's board report carries it, never sends a report
 *      for it alone, and goes without it when it fails; `power: false`.
 *   5. THE BREAK PROOFS (the plan's rule 8).  A score computed from a copied
 *      formula fails here: each of these bends the WORKER's code in this
 *      process and needs the index to move with it.  The one-line change
 *      that turns each red is named on its check.
 */
import { readFileSync } from 'node:fs';
import { PROG3, prog3RespecPoints } from '../src/prog3.js';
import { BLACKSMITH_TIERS, WOODWORKING_TIERS } from '../src/data.js';
import { POWER, powerOf, ratiosOf, sideOf, controlBuild, cycleMs, DICE_SEEN, cleanPowerIndex } from '../src/power.js';
import { GameRoom } from '../src/index.js';
import { Leaderboard } from '../src/leaderboard.js';
import { makeRoom, seed, rnd, randomBuild, duel } from './power-sim.mjs';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS ' + name); }
  else { failures++; console.log('FAIL ' + name + ' ' + JSON.stringify(detail === undefined ? {} : detail)); }
}
const room = makeRoom();
const ready = (b) => { const f = { ...b, _buffs: {} }; room._prog3Recompute(f); return f; };
const maxLv = (b) => Math.max(...PROG3.SKILLS.map((c) => b.prog3.sk[c].level));
const sumLv = (b) => PROG3.SKILLS.reduce((s, c) => s + b.prog3.sk[c].level, 0);

/* ═══ 1. THE CONTROL ═══ */
console.log('\n1. the control');
{
  const c = controlBuild();
  const p = powerOf(room, c);
  check('1a. the control reads 3,000 in every style, and its Power 3,000 (the rating, v2.3.5480)',
    p && p.melee === 3000 && p.bow === 3000 && p.magic === 3000 && p.power === 3000, p);
  check('1b. ...with the table\'s version on it', p && p.v === POWER.V && Number.isInteger(POWER.V) && POWER.V >= 1, p);
  /* its points: within the deal its levels give (the worker's own deal) */
  const deal = { sk: {} };
  for (const cat of PROG3.SKILLS) deal.sk[cat] = { level: POWER.CONTROL.sk[cat] };
  prog3RespecPoints(deal, false, 'power_control');   /* v2.3.5283: a road of the skill points' door */
  const shared = Object.values(POWER.CONTROL.shared).reduce((a, b) => a + b, 0);
  const lane = Object.values(POWER.CONTROL.lane).reduce((a, b) => a + b, 0);
  check('1c. its shared points are within the deal (3 a level past 1)', shared <= deal.shared, { shared, deal: deal.shared });
  check('1d. each lane\'s points are within that lane\'s deal', PROG3.SKILLS.every((cat) => lane <= deal.poolBy[cat]), { lane, deal: deal.poolBy });
  check('1e. every point names a stat the worker has', Object.keys(POWER.CONTROL.shared).every((k) => k in PROG3.BODY)
    && Object.keys(POWER.CONTROL.lane).every((k) => k in PROG3.ATK));
  const cf = ready(c);
  const slots = ['weapon', 'rangedWeapon', 'staffWeapon', 'armor', 'legsArmor', 'shield'];
  /* (the worker gates both body pieces through its 'armor' slot: grids.js) */
  const worn = slots.filter((s) => cf[s] && room._prog3EquipOk(cf, s === 'legsArmor' ? 'armor' : s, cf[s]));
  check('1f. it can wear everything it wears (gear.js _prog3EquipOk, its levels)', worn.length === slots.length, worn);
  check('1g. its blade, bow and staff are the forge\'s own rows', BLACKSMITH_TIERS[c.weapon.gearBase].tierMult === c.weapon.tierMult
    && WOODWORKING_TIERS[c.rangedWeapon.gearBase.slice(3)].tierMult === c.rangedWeapon.tierMult
    && WOODWORKING_TIERS[c.staffWeapon.gearBase.slice(3)].tierMult === c.staffWeapon.tierMult);
  check('1h. a player with no trained skills on file is not ranked (null)', powerOf(room, {}) === null && powerOf(room, null) === null && powerOf(room, { prog3: {} }) === null);
  const noStaff = controlBuild(); noStaff.staffWeapon = null;
  const pn = powerOf(room, noStaff);
  check('1i. no weapon in a hand: that style reads 0, the Power the best of the others', pn.magic === 0 && pn.melee === 3000 && pn.power === 3000, pn);
  const real = Math.random;
  powerOf(room, c);
  check('1j. the dice are the real ones again after a score', Math.random === real);
  const roll = room._rollHit;
  room._rollHit = function () { throw new Error('boom'); };
  let threw = false;
  try { powerOf(room, c); } catch (e) { threw = true; }
  room._rollHit = roll;
  check('1k. ...and after a roll that throws', threw && Math.random === real);
  /* the one number that is the phone's */
  const pa = readFileSync(new URL('../../src/game/playerActions.js', import.meta.url), 'utf8');
  check('1l. SPECIAL_GAP_MS is the phone\'s gap between specials (playerActions.js)',
    new RegExp('_lastSwipe \\|\\| 0\\) < ' + POWER.SPECIAL_GAP_MS + '\\)').test(pa), POWER.SPECIAL_GAP_MS);
  /* the held weapon's cycle with no Speed points: the phone's 600 ms swing, its
     bow at x0.825, its staff +300 (gameSystems.js; freeswing.js's mirrors) */
  const bare = ready(controlBuild());
  for (const cat of PROG3.SKILLS) bare.prog3 = { ...bare.prog3, atk: { ...bare.prog3.atk, [cat]: { ...bare.prog3.atk[cat], aspd: 0 } } };
  const cy = { melee: cycleMs(room, bare, 'melee'), bow: cycleMs(room, bare, 'bow'), magic: cycleMs(room, bare, 'magic') };
  check('1m. the held cycles at no Speed points: 600 / 495 / 900 ms', cy.melee === 600 && Math.abs(cy.bow - 495) <= 1.5 && cy.magic === 900, cy);
  /* v2.3.5650: the room's own CPU time, not the clock on the wall: this box is shared (a phone
     run beside the suite doubled a score's wall time once, 1n red), and what the line holds is
     what a score costs the room */
  /* v2.3.7104: a WARM score, the median of nine batches.  The 20 scores timed
     here were the first the process ran: about 9 ms of the ~10 ms each was V8
     compiling power.js (its helper threads count in cpuUsage), about 1.5 ms
     the score itself -- so the line sat on a box's compile speed, not the
     room's cost (17.05 ms on a loaded runner reddened a PR's `test`, 12-03,
     on main's own code), and a score three times dearer still passed.  The
     room scores once a board report in an isolate that stays warm
     (docs/specs/power-index.md: "about 2 ms"); that is what the line holds
     now, tighter: warmed first (untimed), then nine batches of ten, their
     median (a burst of a neighbour's work or a GC lands in one batch, not
     the middle one), against a YARDSTICK timed the same way between them:
     plain work of a score's kinds (objects made and read, a sort, a string
     round trip), so a slower box slows both and the ratio stays (0.42-0.47
     here, alone or twelve runs on four cores; GitHub's box is about twice
     as slow).  The line, 1.0: a score 2.3 times dearer fails.  The ms and
     the cold first batch are printed, never gated. */
  const cpuMs = (f, n) => { const a = process.cpuUsage(); for (let i = 0; i < n; i++) f(); const d = process.cpuUsage(a); return (d.user + d.system) / 1000 / n; };
  const score = () => powerOf(room, c);
  const yard = () => {
    let s = 0;
    for (let r = 0; r < 40; r++) {
      const o = JSON.parse(JSON.stringify(c)); const a = [];
      for (let i = 0; i < 400; i++) a.push({ v: Math.sin(i * r + s) * 1000, k: 'k' + (i % 37) });
      a.sort((x, y) => x.v - y.v); s += a[7].v + Object.keys(o).length;
    }
    return s;
  };
  const cold = cpuMs(score, 10);
  for (let i = 0; i < 30; i++) { score(); yard(); }
  const S = [], Y = [];
  for (let b = 0; b < 9; b++) { S.push(cpuMs(score, 10)); Y.push(cpuMs(yard, 10)); }
  const med = (x) => [...x].sort((p, q) => p - q)[4];
  const ms = med(S), ratio = ms / med(Y);
  console.log('     (one score: ' + ms.toFixed(2) + ' ms warm, ' + ratio.toFixed(2) + ' yardsticks, the medians of 9 batches of 10; ' + cold.toFixed(2) + ' ms cold, compiling)');
  check('1n. a score costs the room a few ms at most (once a board report): under one yardstick', ratio < 1, { ms, ratio, yard: med(Y) });
}

/* ═══ 2. THE DICE ═══ */
console.log('\n2. the dice: the index\'s mean blow is the game\'s');
const KIND = { melee: 'melee', bow: 'ranged', magic: 'staff' };
/* the mean of `n` real blows of `att` on a copy of `def` -- the PvP roll, the
   door -- per blow (a volley's three arrows summed) */
function realMean(att, def, style, special, n, bend) {
  const tgt = { ...def, _buffs: {} };
  room._prog3Recompute(tgt);
  const tLvl = room._prog3OpponentLevel(tgt), aLvl = room._prog3OpponentLevel(att);
  const real = Math.random;
  Math.random = rnd;
  let sum = 0;
  try {
    for (let i = 0; i < n; i++) {
      const parts = special ? (style === 'bow' ? [{ part: 3 }, { part: 3 }, { part: 3 }] : style === 'magic' ? [{ orbs: 3 }] : [{}]) : [{}];
      if (special) room._pvpSpecialPaid(att, Date.now());
      for (const pl of parts) {
        tgt.hp = 1e9;
        const r = room._pvpRollFor(att, KIND[style], special, pl, tLvl);
        const raw = bend ? r.dmg * bend : r.dmg;
        sum += room._applyDamage(tgt, raw, false, { attackerLevel: aLvl }).dmgTaken;
      }
    }
  } finally { Math.random = real; }
  return sum / n;
}
seed(4242);
const tough = controlBuild();
tough.prog3.alloc.dodge = 40; tough.prog3.alloc.def = 40;   /* the combined floor binds */
const CASES = [
  ['the control on the control', controlBuild(), controlBuild()],
  ['a level 35 on the control', randomBuild(room, { level: 35 }), controlBuild()],
  ['the control on a level 8', controlBuild(), randomBuild(room, { level: 8 })],
  ['the control on Dodge 40 + Defense 40', controlBuild(), tough],
];
DICE_SEEN.max = 0;
for (const [name, a, d] of CASES) {
  const A = ready(a), D = ready(d);
  for (const style of POWER.STYLES) {
    const side = sideOf(room, A, D, style);
    for (const special of [false, true]) {
      const want = special ? side.special : side.plain;
      const got = realMean(A, D, style, special, 40000);
      const off = Math.abs(got - want) / Math.max(1e-9, got);
      check('2. ' + name + ', ' + style + (special ? ' special' : ' plain') + ': the index ' + want.toFixed(2) + ' = the door ' + got.toFixed(2) + ' (within 2 %)', off < 0.02, { want, got, off });
    }
  }
}
check('2z. the roll draws its dice twice (the band, then the crit): the index walks both', DICE_SEEN.max === 2, DICE_SEEN.max);

/* ═══ 3. NEVER LOWERS ═══ */
console.log('\n3. never lowers');
{
  const clone = (b) => JSON.parse(JSON.stringify(b));
  const METALS = Object.keys(BLACKSMITH_TIERS), WOODS = Object.keys(WOODWORKING_TIERS);
  const nextTier = (w) => {
    if (!w) return w;
    const ww = w.gearBase.startsWith('ww_');
    const keys = ww ? WOODS : METALS, table = ww ? WOODWORKING_TIERS : BLACKSMITH_TIERS;
    const i = keys.indexOf(ww ? w.gearBase.slice(3) : w.gearBase);
    const k = keys[Math.min(keys.length - 1, i + 1)];
    return { ...w, gearBase: (ww ? 'ww_' : '') + k, tierMult: table[k].tierMult };
  };
  const GRADE = { normal: 'rare', rare: 'elite', elite: 'elite' };
  const CHANGES = [];
  for (const k of Object.keys(PROG3.BODY)) CHANGES.push(['+1 ' + k, (b) => { b.prog3.alloc[k] += 1; }]);
  for (const cat of PROG3.SKILLS) for (const k of Object.keys(PROG3.ATK)) CHANGES.push(['+1 ' + cat + ' ' + k, (b) => { b.prog3.atk[cat][k] += 1; }]);
  for (const cat of PROG3.SKILLS) CHANGES.push(['+1 ' + cat + ' level', (b) => { b.prog3.sk[cat].level = Math.min(PROG3.LEVEL_CAP, b.prog3.sk[cat].level + 1); }]);
  for (const s of ['weapon', 'rangedWeapon', 'staffWeapon']) {
    CHANGES.push(['a better ' + s, (b) => { b[s] = nextTier(b[s]); }]);
    CHANGES.push(['a finer ' + s, (b) => { if (b[s]) b[s].quality = GRADE[b[s].quality] || 'rare'; }]);
  }
  for (const s of ['armor', 'legsArmor']) {
    CHANGES.push(['better ' + s, (b) => { b[s] = b[s] ? { ...b[s], tierMult: Math.min(3, b[s].tierMult + 1) } : { name: 'x', mat: 'copper', tierMult: 1, quality: 'normal' }; }]);
  }
  seed(31337);
  const builds = [controlBuild()];
  for (let i = 0; i < 30; i++) builds.push(randomBuild(room));
  const bad = [];
  for (const b of builds) {
    const p0 = powerOf(room, b);
    for (const [name, fn] of CHANGES) {
      const b1 = clone(b);
      fn(b1);
      const p1 = powerOf(room, b1);
      for (const k of ['power', 'melee', 'bow', 'magic']) if (p1[k] < p0[k]) bad.push({ name, k, from: p0[k], to: p1[k], lv: maxLv(b) });
    }
  }
  check('3. ' + CHANGES.length + ' changes x ' + builds.length + ' builds: no score went down', bad.length === 0, bad.slice(0, 5));
}

/* ═══ 4. THE PREDICTION ═══ */
console.log('\n4. the prediction');
const R = 5;
/* `near`: B within five levels of A, the pairs No man's land lets fight
   (nomansland.js _nmlAllowed: the gap no wider than the ring's level) */
function sample(n, near, sd) {
  seed(sd);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = randomBuild(room);
    const b = near ? randomBuild(room, { level: Math.max(1, Math.min(40, maxLv(a) + Math.round((rnd() * 2 - 1) * 5))) }) : randomBuild(room);
    let w = 0;
    for (let k = 0; k < R; k++) w += duel(room, a, b);
    const ra = ratiosOf(room, a), rb = ratiosOf(room, b);
    out.push({ w: w / R, lr: Math.log(Math.max(ra.melee, ra.bow, ra.magic)) - Math.log(Math.max(rb.melee, rb.bow, rb.magic)),
      ds: sumLv(a) - sumLv(b), dm: maxLv(a) - maxLv(b), lv: [maxLv(a), maxLv(b)] });
  }
  return out;
}
/* how often a predictor names the winner of the pair's five duels (a pair
   whose duels split evenly is left out; a predictor's tie is half right) */
function acc(arr, f) {
  let c = 0, n = 0;
  for (const p of arr) {
    if (p.w === 0.5) continue;
    n++;
    const d = f(p);
    c += d === 0 ? 0.5 : ((d > 0) === (p.w > 0.5) ? 1 : 0);
  }
  return n ? c / n : 0;
}
/* Bradley-Terry: P(A wins) = OA / (OA + OB), O = r^alpha (the odds against
   the control; the rating is 3,000 + 400 log10 O) */
function logLoss(arr, a) {
  let s = 0;
  for (const p of arr) {
    const q = Math.min(1 - 1e-6, Math.max(1e-6, 1 / (1 + Math.exp(-a * p.lr))));
    s -= p.w * Math.log(q) + (1 - p.w) * Math.log(1 - q);
  }
  return s / arr.length;
}
function fitAlpha(arr) {
  let lo = 0.05, hi = 8;
  for (let i = 0; i < 90; i++) {
    const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
    if (logLoss(arr, m1) < logLoss(arr, m2)) hi = m2; else lo = m1;
  }
  return (lo + hi) / 2;
}
const pct = (x) => (x * 100).toFixed(1) + '%';
const t4 = performance.now();
const near = sample(1200, true, 2026);
const any = sample(600, false, 1999);
const train = near.slice(0, near.length / 2), test = near.slice(near.length / 2);
const alpha = fitAlpha(train);
console.log('     ' + (near.length + any.length) + ' pairs x ' + R + ' duels in ' + Math.round(performance.now() - t4) + ' ms');
console.log('     the fit (half the near pairs): alpha ' + alpha.toFixed(2) + ' (POWER.ALPHA ' + POWER.ALPHA + ')');
console.log('     on the other half: log-loss ' + logLoss(test, POWER.ALPHA).toFixed(3) + ' at POWER.ALPHA, ' + logLoss(test, 1).toFixed(3) + ' at 1');
const rows = [['within five levels (the other half)', test], ['any two, levels 1-40', any],
  ['  ...the same level', any.concat(test).filter((p) => p.dm === 0)],
  ['  ...one to three levels apart', any.concat(test).filter((p) => Math.abs(p.dm) >= 1 && Math.abs(p.dm) <= 3)],
  ['  ...four to eight apart', any.concat(test).filter((p) => Math.abs(p.dm) >= 4 && Math.abs(p.dm) <= 8)],
  ['  ...nine or more apart', any.concat(test).filter((p) => Math.abs(p.dm) >= 9)]];
console.log('     names the winner:                     index    sum of 3   level   (pairs)');
const ACC = {};
for (const [name, arr] of rows) {
  const r = { index: acc(arr, (p) => p.lr), sum: acc(arr, (p) => p.ds), level: acc(arr, (p) => p.dm) };
  ACC[name] = r;
  console.log('     ' + name.padEnd(38) + pct(r.index).padStart(6) + pct(r.sum).padStart(10) + pct(r.level).padStart(9) + '   (' + arr.filter((p) => p.w !== 0.5).length + ')');
}
const MARGIN = 0.08;
check('4a. within five levels: the index names the winner more often than the sum, by ' + pct(MARGIN) + ' at least',
  ACC['within five levels (the other half)'].index >= ACC['within five levels (the other half)'].sum + MARGIN, ACC['within five levels (the other half)']);
check('4b. any two, levels 1-40: the same', ACC['any two, levels 1-40'].index >= ACC['any two, levels 1-40'].sum + MARGIN, ACC['any two, levels 1-40']);
check('4c. the fitted exponent is POWER.ALPHA\'s (within a third): else refit it and bump POWER.V',
  Math.abs(alpha - POWER.ALPHA) <= POWER.ALPHA / 3, { alpha, ALPHA: POWER.ALPHA });
check('4d. POWER.ALPHA predicts the odds better than the plain time ratio (log-loss on the other half)',
  logLoss(test, POWER.ALPHA) <= logLoss(test, 1), { at: logLoss(test, POWER.ALPHA), at1: logLoss(test, 1) });
{
  /* the scale, for the spec: the median Power of random characters by level */
  seed(77);
  const line = [];
  for (const L of [1, 5, 10, 15, 20, 25, 30, 35, 40]) {
    const ps = [];
    for (let i = 0; i < 15; i++) ps.push(powerOf(room, randomBuild(room, { level: L })).power);
    ps.sort((x, y) => x - y);
    line.push('L' + L + ' ' + ps[7]);
  }
  console.log('     the median Power by level: ' + line.join(', '));
  /* the floor: a style the player can fight in reads at least 1 (a few
     level-1 staffs fall under 0 unfloored), so nobody leaves the board */
  seed(78);
  let atFloor = 0, off = 0;
  for (let i = 0; i < 300; i++) {
    const b = randomBuild(room, { level: 1 });
    const p = powerOf(room, b);
    if (!(p.power >= 1)) off++;
    for (const k of POWER.STYLES) if (p[k] === 1) atFloor++;
  }
  console.log('     300 level-1 characters: ' + atFloor + ' of their 900 styles at the floor of 1');
  check('4e. every honest level-1 character has a Power of at least 1: none leaves the board', off === 0, off);
}

/* ═══ 5. THE BREAK PROOFS ═══ */
console.log('\n5. the break proofs: the index moves with the worker');
{
  seed(9);
  const b = randomBuild(room, { level: 30, main: 'sword' });
  const p0 = powerOf(room, b);
  /* 5a. the trained level's damage (prog3.js PROG3.DMG_PER_LEVEL, read by the
     roll).  Red if power.js rolled its own hit: write sideOf's `plain` as
     `level * 1.5 * tierMult ** 1.5` and the melee score stays put. */
  /* v2.3.6983: on a level-20 build of its own.  The level-30 one moved by 2
     of its 4,290 (a rounding's width), and with the partners (partners.js)
     by none: the proof wants a build whose melee score feels its damage */
  seed(9);
  const b20 = randomBuild(room, { level: 20, main: 'sword' });
  const q0 = powerOf(room, b20);
  const k0 = PROG3.DMG_PER_LEVEL.sword;
  PROG3.DMG_PER_LEVEL.sword = k0 * 2;
  const p1 = powerOf(room, b20);
  PROG3.DMG_PER_LEVEL.sword = k0;
  check('5a. a sword\'s damage a level doubled in prog3.js: a level-20 sword\'s melee score moves', p1.melee !== q0.melee, [q0.melee, p1.melee]);
  check('5a. ...and only the melee score', p1.bow === q0.bow && p1.magic === q0.magic, [q0, p1]);
  /* 5b. armour (combat.js _armorDrMult).  Red if guardOf copied the armour
     arithmetic (0.30 + 0.075 per tier on the torso...) instead of calling it. */
  const dr = room._armorDrMult;
  room._armorDrMult = function () { return 1; };
  const p2 = powerOf(room, b);
  room._armorDrMult = dr;
  check('5b. armour taken away in combat.js: the scores move', p2.melee !== p0.melee && p2.bow !== p0.bow && p2.magic !== p0.magic, [p0, p2]);
  /* 5c. the roll itself (combat.js _rollHit), bent for this player alone.
     Red if meanHit rolled anything but room._rollHit. */
  const roll = room._rollHit;
  room._rollHit = function (ps, ...rest) {
    const r = roll.call(this, ps, ...rest);
    return ps.prog3 === b.prog3 ? { ...r, dmg: r.dmg * 2 } : r;
  };
  const p3 = powerOf(room, b);
  room._rollHit = roll;
  check('5c. this player\'s every hit doubled in the roll: every score goes up', p3.melee > p0.melee && p3.bow > p0.bow && p3.magic > p0.magic, [p0, p3]);
  /* 5d. the door.  §2 is the check that power.js's `landed` is
     _applyDamage's arithmetic: here the door is bent by a tenth and §2's
     comparison must fail.  Red if §2's tolerance were loose enough to pass a
     door a tenth off. */
  const A = ready(controlBuild()), D = ready(controlBuild());
  const want = sideOf(room, A, D, 'melee').plain;
  const bent = realMean(A, D, 'melee', false, 40000, 0.9);
  check('5d. a door a tenth off fails §2\'s 2 % (' + want.toFixed(2) + ' against ' + bent.toFixed(2) + ')', Math.abs(bent - want) / bent >= 0.02, { want, bent });
  /* 5e. the dice.  A roll that drew a third time would put the index's grid
     on the wrong draw; §2z says so. */
  const cad = room._computeAttackDamage;
  room._computeAttackDamage = function (...a) { Math.random(); return cad.apply(this, a); };
  DICE_SEEN.max = 0;
  powerOf(room, b);
  room._computeAttackDamage = cad;
  check('5e. a roll that draws a third time is seen (§2z would fail)', DICE_SEEN.max === 3, DICE_SEEN.max);
  DICE_SEEN.max = 0;
  /* 5f. the control.  Red if its numbers were edited without the version. */
  const sig = JSON.stringify([POWER.CONTROL, POWER.ALPHA, POWER.RATING, POWER.SPECIAL_GAP_MS]);
  const SIG_V2 = '[{"sk":{"sword":20,"bow":20,"staff":20},"shared":{"hp":15,"def":12,"dodge":12,"stam":6,"mana":6,"eres":3,"move":3},"lane":{"dmg":18,"luck":15,"aspd":12,"special":9,"range":3,"elem":0},"gear":{"weapon":{"type":"greatsword","name":"Black Steel Great Sword","gearBase":"steel","tierMult":1.4,"quality":"normal"},"rangedWeapon":{"type":"bow","name":"Hardwood Bow","gearBase":"ww_hardwood","tierMult":1.25,"quality":"normal"},"staffWeapon":{"type":"staff","name":"Hardwood Staff","gearBase":"ww_hardwood","tierMult":1.25,"quality":"normal"},"armor":{"name":"Black Steel Torso","mat":"blacksteel","tierMult":3,"quality":"normal"},"legsArmor":{"name":"Black Steel Greaves","mat":"blacksteel","tierMult":3,"quality":"normal"},"shield":{"name":"Pine Shield","gearBase":"wood","tierMult":1},"amulet":null}},2,{"CONTROL":3000,"PER_TENFOLD":400},1500]';
  check('5f. the control, the exponent and the rating are version 2\'s: a change to any bumps POWER.V and this line', POWER.V === 2 && sig === SIG_V2, [POWER.V, sig]);
}

/* ═══ 6. THE BOARDS CARRY IT (v2.3.5481, PR 2) ═══ */
console.log('\n6. the boards');
{
  const store = (seedRows) => {
    const m = new Map(seedRows || []);
    return { _store: m, storage: { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); },
      list: async (o) => { const out = new Map(); for (const [k, v] of m) if (!o || !o.prefix || k.startsWith(o.prefix)) out.set(k, v); return out; } },
      getWebSockets: () => [], acceptWebSocket: () => {} };
  };
  /* 6a-6c: the Leaderboard object keeps it and ranks by it */
  const L = new Leaderboard(store(), {});
  const t0 = Date.now();
  const ix = (power, v) => ({ power, melee: power, bow: 3, magic: 2, v: v === undefined ? POWER.V : v });
  await L.updatePlayer({ playerId: 'bp_pw_a', name: 'Ann', level: 20, series: { melee: 20 }, powerIndex: ix(1000), ts: t0 });
  await L.updatePlayer({ playerId: 'bp_pw_b', name: 'Bo', level: 30, series: { bow: 30 }, powerIndex: ix(52000), ts: t0 });
  await L.updatePlayer({ playerId: 'bp_pw_c', name: 'Cy', level: 9, series: { magic: 9 }, ts: t0 });                       /* no index yet */
  await L.updatePlayer({ playerId: 'bp_pw_d', name: 'Di', level: 12, series: { melee: 12 }, powerIndex: ix(7, POWER.V + 1), ts: t0 });   /* another version's */
  await L.updatePlayer({ playerId: 'bp_pw_e', name: 'Ed', level: 5, series: { melee: 5 },
    powerIndex: { power: 9e9, melee: -4, bow: 'x', magic: 12.7, v: POWER.V, junk: 1 }, ts: t0 });
  const rowE = JSON.parse(L.state.storage ? await L.state.storage.get('player:bp_pw_e') : '{}');
  check('6a. a row keeps the index made safe: whole numbers, the best style its power, nothing else',
    JSON.stringify(rowE.powerIndex) === JSON.stringify({ power: 12, melee: 0, bow: 0, magic: 12, v: POWER.V }), rowE.powerIndex);
  const top = await L.getTop('power', 50);
  check('6b. the Power board: by power, each value the index\'s power, its styles beside it',
    top.map((p) => p.id).join() === 'bp_pw_b,bp_pw_a,bp_pw_e' && top[0].value === 52000 && top[0].powerIndex.melee === 52000, top.map((p) => [p.id, p.value]));
  check('6c. a row with no index, or another version\'s, is not yet ranked: off the board, never a 0',
    !top.some((p) => p.id === 'bp_pw_c' || p.id === 'bp_pw_d') && top.every((p) => p.value > 0));
  const lv = await L.getTop('combat', 50);
  check('6c. ...and the other boards are as they were', lv.length === 5 && lv[0].id === 'bp_pw_b', lv.map((p) => p.id));
  await L.markGone({ playerId: 'bp_pw_a', ts: t0 });
  const after = await L.getTop('power', 50);
  check('6d. a deleted character\'s stand-in keeps the index it was retired with', after.some((p) => p.gone && p.value === 1000), after.map((p) => [p.id, p.value, !!p.gone]));

  /* 6e-6i: the room reports it, on the reports it already sends */
  const sent = [];
  const env = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async (req) => { sent.push(await req.clone().json().catch(() => null)); return new Response('{}'); } }) } };
  const R6 = new GameRoom(store(), env);
  clearInterval(R6.tickInterval); R6.tickInterval = null;
  const joinIn = async (rm, id) => {
    const ws = { sent: [], send(x) { this.sent.push(JSON.parse(x)); }, close() {} };
    rm.sessions.set(ws, { id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
    await rm.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'Pat', phrase: 'p-' + id, ws: [1, 5], data: { x: 0, y: 0, z: 'town', name: 'Pat' } }));
    await new Promise((r) => setTimeout(r, 15));
    return ws;
  };
  const ws = await joinIn(R6, 'bp_pw_p');
  const sync = ws.sent.find((m) => m.type === 'state_sync' && m.caps);
  check('6e. caps.power is the index\'s version', sync && sync.caps.power === POWER.V, sync && sync.caps.power);
  const ps = R6.playerState.bp_pw_p;
  const sess = R6._sessionById('bp_pw_p');
  Object.assign(ps, controlBuild());
  R6._prog3Recompute(ps);
  sent.length = 0;
  await R6.reportToLeaderboard(sess, true);
  const want = cleanPowerIndex(powerOf(R6, ps));
  check('6f. a board report carries the index of the build the worker holds', sent.length === 1 && JSON.stringify(sent[0].powerIndex) === JSON.stringify(want) && want.power === 3000, sent[0] && sent[0].powerIndex);
  /* no new write occasion: a better blade sends nothing by itself... */
  ps.weapon = { ...ps.weapon, gearBase: 'titanium', tierMult: BLACKSMITH_TIERS.titanium.tierMult };
  sent.length = 0;
  sess._lbAt = Date.now() - R6.LEADERBOARD_MIN_MS - 1000;
  await R6.reportToLeaderboard(sess);
  check('6g. a gear change alone sends no report (the index is not in the signature)', sent.length === 0, sent.length);
  sess._lbAt = Date.now() - R6.LEADERBOARD_HEARTBEAT_MS - 1000;
  await R6.reportToLeaderboard(sess);
  check('6h. ...the next report that goes (here the heartbeat) carries the build as it is then',
    sent.length === 1 && sent[0].powerIndex && sent[0].powerIndex.melee > want.melee, sent[0] && sent[0].powerIndex);
  const roll = R6._rollHit;
  R6._rollHit = function () { throw new Error('boom'); };
  sent.length = 0;
  await R6.reportToLeaderboard(sess, true);
  R6._rollHit = roll;
  check('6i. an index that fails never fails the report: it goes without one', sent.length === 1 && !('powerIndex' in sent[0]), sent);

  /* 6j: the kill switch */
  const R7 = new GameRoom(store(), env);
  clearInterval(R7.tickInterval); R7.tickInterval = null;
  R7._liveFlags = { power: false };
  const ws7 = await joinIn(R7, 'bp_pw_q');
  const sync7 = ws7.sent.find((m) => m.type === 'state_sync' && m.caps);
  Object.assign(R7.playerState.bp_pw_q, controlBuild());
  sent.length = 0;
  await R7.reportToLeaderboard(R7._sessionById('bp_pw_q'), true);
  check('6j. `power: false`: caps.power is not advertised and no report carries an index',
    sync7 && sync7.caps.power === undefined && sent.length === 1 && !('powerIndex' in sent[0]), [sync7 && sync7.caps.power, sent]);
  R7._liveFlags = {};
  check('6j. ...cleared, it is on again', R7._powerOn() && R7._powerCap() === POWER.V);
}

console.log('\n' + passes + ' passed, ' + failures + ' failed');
process.exit(failures ? 1 : 0);

#!/usr/bin/env node
/* points-sim -- card PTS part 1 (v2.3.6980): the referee for SIX POINTS A
 * LEVEL, each stat with a reason to come first and a partner that completes it.
 * Spec: docs/specs/six-points.md (its section (e) is this file's run).
 *
 * The owner, about 06:25 UTC 2026-12-02: "Also planning to allow 6 points per
 * combat level to allocate however you want between character and the
 * leveled up primary combat skill.  But each allocable skill should have a
 * reason why it could be the most preferred.  I don't want anything to just
 * be inherently better than another thing.  It could reach full synergy
 * potential with certain items equipped or combinations of things and remain
 * somewhat underpowered until then though."
 *
 *   node tools/balance/points-sim.mjs            the design (PTS), and today
 *   node tools/balance/points-sim.mjs --today    today's rule only
 *   node tools/balance/points-sim.mjs --json     the results as JSON (for a test)
 *   node tools/balance/points-sim.mjs --why bow 25 bal [typical]
 *                                                every stat's next 3 points, every situation
 *   PTS_TRY='{"LUCK_DMG_MAX":2}' node tools/balance/points-sim.mjs
 *                                                a variant of the design, no edit
 *
 * It plays 16 builds x 2 kits x 3 weapons x levels 10, 25, 40 in 12
 * situations: the grind in three lands (kills an hour), two Wheel dungeons
 * (clears an hour), a pack of six two levels up in two lands, a brute five
 * up, and duels against each weapon's balanced build and a staff leaning on
 * Elemental.  THE PASS RULE (the card's): every one of the 13 stats is the
 * best next point somewhere real; no build within 5 % of the best in every
 * situation; a stat without its partner 15 to 30 % under its completed self.
 *
 * No browser, under a few seconds.  Exit 1 when THE PASS RULE fails or when
 * the worker's arithmetic moved under the model (part 0).
 *
 * WHAT IS THE WORKER'S AND WHAT IS THE MODEL'S.  The curve, the edge, every
 * stat's max and k, the monsters' health and hits (and the one formula's
 * stamp), the forge's tiers and their damage factor, the weapon bases, the
 * hardening bonus, the special multipliers and the max-HP formula are IMPORTED
 * from server/src (nothing restated).  The fight itself (who stands where, how
 * often a blow lands, how much of a pack a swing catches, how a duel goes) is a
 * MODEL: expected values, written down in the spec's (e) with its assumptions.
 * Part 0 holds the model's hit to the worker's own roll: a real GameRoom rolls
 * 6,000 hits for a few builds through combat.js _computeAttackDamage and
 * _applyDamage, and the model must land within 3 % of the mean or this exits 1
 * (the check that fails when the worker's arithmetic changes).
 *
 * THE DESIGN'S NUMBERS are in PTS below, one place; a build PR copies them
 * into server/src/prog3.js and this file then reads them from there.
 * v2.3.6984 (card PTS PR 5): all of them are the worker's now (prog3.js,
 * abilities.js, partners.js, ptsnumbers.js); part 0 also holds the burn's
 * power, the smoulder's, the mana ladder, stamina's refill and the bow's
 * reach to the worker's own readers. */

process.removeAllListeners('warning');   // server/package.json has no "type"; the reparse warning is noise here
const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const P3 = await import(ROOT + '/server/src/prog3.js');
const D = await import(ROOT + '/server/src/data.js');
const OF = await import(ROOT + '/server/src/oneformula.js');
const AB = await import(ROOT + '/server/src/abilities.js');
const HD = await import(ROOT + '/server/src/hardening.js');
const WD = await import(ROOT + '/server/src/wheeldungeon.js');
/* v2.3.6983 (card PTS PR 4): the partners are the worker's now (partners.js):
   the share and Special's blocks are read from there, and left PTS below */
const PN = await import(ROOT + '/server/src/partners.js');
/* v2.3.6984 (card PTS PR 5): ...and the five numbers are the worker's too
   (ptsnumbers.js PTS_NUMBERS, each with its switch): read from there below */
const PX = await import(ROOT + '/server/src/ptsnumbers.js');
const PXN = PX.PTS_NUMBERS;
/* v2.3.6987 (card PTS, part 9): a blocked hit's price is by the hit now
   (blockhit.js, `blockbyhit`): read from there; 'today' keeps the flat 10 */
const BH = await import(ROOT + '/server/src/blockhit.js');
/* v2.3.6988 (card PTS, part 10): ...and Stamina's points make it cheaper
   (blockhit.js stamBlockMult, with its partner the shield: f.stam) */
const blockPrice = (ch, hit) => (ch.mode === 'today' ? BH.BLOCK_HIT.BASE
  : BH.blockCostByHit({ hit, refHit: BH.blockRefHit(ch.L, OF.monsterHitK(ch.L, true)), maxStamina: ch.stamMax,
    shieldMult: BH.blockSaveMult(1, BH.stamBlockMult((ch.pts.stam || 0), ch.f.stam)) }));
const HOLD_PER_BLOCK = 7.5;   // holding the shield up, a blocked blow's share of it (the model's 17.5 was 10 + this)
const { PROG3, prog3Curve, prog3Edge } = P3;
const ARGS = new Set(process.argv.slice(2));
const JSON_OUT = ARGS.has('--json');
const ONLY_TODAY = ARGS.has('--today');
const log = JSON_OUT ? () => {} : (...a) => console.log(...a);

/* ═══ THE DESIGN (card PTS) ═══ */
/* PTS_TRY='{"LUCK_DMG_MAX":1.5}' tries a variant without editing this file */
const TRY = process.env.PTS_TRY ? JSON.parse(process.env.PTS_TRY) : {};
/* v2.3.6984 (card PTS PR 5): every number of the design is the worker's now
   (prog3.js, abilities.js, ptsnumbers.js); this block only names them for
   the model, and PTS_TRY still tries a variant without an edit */
const LADDER_STEP = AB.BLOCKS.rungs[0];   // the mana and stamina ladders: a block every 20 invested
export const PTS = Object.freeze({ ...{
  PER_LEVEL: PROG3.FREE_POINTS_PER_LEVEL,  // points when your LEVEL rises, one pool (prog3.js, card PTS PR 2)
  OFF_WEAPON: PROG3.POINTS_PER_LEVEL,      // a weapon below your best: its own six stats only
  ELEM_HIT_DIV: PXN.ELEM_HIT_DIV,          // Elemental's P counts as P x (the hit after Power / this)
  SMOULDER: true,                          // no gem: Elemental's points still burn (ptsnumbers.js `smoulder`, on)
  MANA_RUNG: LADDER_STEP / PXN.MANA_POINT_WEIGHT,   // Max Mana points: a block every 10 (Magic levels every 20)
  STAM_RUNG: LADDER_STEP,                  // stamina unchanged
  LUCK_DMG_MAX: PXN.LUCK_DMG_MAX,          // Luck's crit size heads for x3.0 (today x3.5)
  STAM_REGEN: PXN.STAM_REGEN_SHARE,        // stamina comes back at 7 % of the bar a tick (today a flat 7)
  /* the owner, about 06:33 UTC 12-02 ("thinking of", not a go; "Go
     recommended" at 11:17): "limiting the range of the bow and staff default
     range by quite a lot ... considering players can add points to range" */
  RANGED_BASE: PXN.RANGED_PX,              // game px; today RANGED_PX_WAS
  RANGED_RANGE_MAX: PXN.RANGED_RANGE_MAX,  // Range's top for the bow and staff lanes (the sword keeps PROG3.ATK.range.max)
  ELEM_WITH_POWER: 1,                      // Elemental's burn counts the hit after Power (ptsnumbers.js _elemScale)
}, ...TRY });
/* built in the worker (partners.js): a stat without its partner buys PARTNER of
   what it buys with it; Special's partner is a bar of SPECIAL_BLOCKS blocks */
const PARTNER = TRY.PARTNER || PN.PARTNER_SHARE;
const SPECIAL_BLOCKS = TRY.SPECIAL_BLOCKS || PN.PARTNERS.SPECIAL_BLOCKS;

/* The partners: one row a stat (the spec's table (b)). `has(kit, w, b)` says
   whether this character, with this kit, weapon and build, holds it. */
const PARTNERS = {
  dmg:     { what: 'a weapon of your level (the best rung your skill wears)', has: (k) => !!k.weaponAtLevel },
  luck:    { what: 'a hardened weapon (H1 or more)', has: (k) => !!k.hardened },
  special: { what: 'a mana bar of 6 blocks (Magic levels + Max Mana points)', has: (k, w, b) => b.manaBlocks >= SPECIAL_BLOCKS },
  elem:    { what: 'a gem in the weapon', has: (k) => !!k.gem },
  aspd:    { what: 'a storm gem in the weapon', has: (k) => k.gem === 'storm' },
  range:   { what: 'a wind gem in the weapon', has: (k) => k.gem === 'wind' },
  hp:      { what: 'a meal eaten (its buff running)', has: (k) => !!k.meal },
  def:     { what: 'chest armour', has: (k) => !!k.chest },
  dodge:   { what: 'no shield (a free off hand)', has: (k) => !k.shield },
  eres:    { what: 'a pet out with you', has: (k) => !!k.pet },
  stam:    { what: 'a shield', has: (k) => !!k.shield },
  mana:    { what: 'an amulet', has: (k) => !!k.amulet },
  move:    { what: 'greaves (leg armour)', has: (k) => !!k.legs },
};
/* what a phone shows: an upright phone sees about 850 x 1330 game px (GDD 4.1,
   docs/specs/view-cap.md) and a shot stops 24 px short of the screen's edge,
   so from the middle a shot reaches about 400 px to the side and 640 up or
   down: 500 px is the model's "as far as you can aim on screen" */
const VIEW_REACH = 500;
const TODAY_RANGED = PXN.RANGED_PX_WAS;   /* v2.3.6984: the worker's */
/* 'design': the short default; 'today': 675 px and Range's +55 % (for the side-by-side) */
let RANGED_MODE = 'design';
const LANE = ['dmg', 'luck', 'special', 'elem', 'aspd', 'range'];
const BODY = ['hp', 'def', 'dodge', 'eres', 'stam', 'mana', 'move'];
const STATS = [...LANE, ...BODY];
const NAME = { dmg: 'Power', luck: 'Luck', special: 'Special', elem: 'Elemental', aspd: 'Speed', range: 'Range',
  hp: 'Max HP', def: 'Defense', dodge: 'Dodge', eres: 'Resist', stam: 'Stamina', mana: 'Max Mana', move: 'Move Speed' };

/* ═══ THE WORKER'S NUMBERS ═══ */
const WEAPON = {
  sword: { type: 'greatsword', slot: 'melee', band: [0.75, 1.25], perLvl: PROG3.DMG_PER_LEVEL.sword, wood: false },
  bow:   { type: 'bow', slot: 'ranged', band: [0.6, 0.8], perLvl: PROG3.DMG_PER_LEVEL.bow, wood: true },
  staff: { type: 'staff', slot: 'staff', band: [0.5, 1.65], perLvl: PROG3.DMG_PER_LEVEL.staff, wood: true },
};
const CRIT_ANCHOR = 2;           // combat.js CRIT_ANCHOR_MULT (checked by part 0's crit build)
const TIER_KEYS = Object.keys(D.BLACKSMITH_TIERS);
const WOOD_KEYS = Object.keys(D.WOODWORKING_TIERS);
const REACHABLE_RUNG = 5;        // obsidian / ironbark: the top rung with ore, trees and a recipe (GDD 5.2)
/* the best rung a skill wears: (rung - 1) x 5, copper and iron free (GDD 5.2) */
const rungFor = (L) => Math.min(REACHABLE_RUNG, Math.max(2, 1 + Math.floor(L / 5)));
const tierMult = (w, rung) => (WEAPON[w].wood ? D.WOODWORKING_TIERS[WOOD_KEYS[rung]] : D.BLACKSMITH_TIERS[TIER_KEYS[rung]]).tierMult;
const armourTM = (rung) => D.BLACKSMITH_TIERS[TIER_KEYS[rung]].tierMult;
const C = D.MONSTER_HP_CURVE, DC = D.MONSTER_DMG_CURVE;
function monster(arch, L) {
  const A = D.ARCHETYPES[arch];
  const hp = Math.max(1, Math.ceil(D.monsterStat(C.base, L, C.ramp, C.plateau, C.endgame) * A.hpMult) + D.monsterHpFlat(L));
  const raw = Math.ceil(D.monsterStat(DC.base, L, DC.ramp, DC.plateau, DC.endgame) * A.dmgMult);
  return { level: L, hp, dmg: Math.max(1, Math.ceil(raw * OF.monsterHitK(L, true))) };
}
const maxHpAt = (L, hpPts) => OF.healthAt(L, hpPts, true, true);
/* the armour cut, combat.js _armorDrMult for a normal-grade chest and legs */
function armourMult(kit, L) {
  const r = rungFor(L);
  const piece = (base, per) => Math.min(0.75, base + per * (armourTM(r) - 1));
  const chest = kit.chest ? piece(0.30, 0.075) : 0, legs = kit.legs ? piece(0.20, 0.05) : 0;
  return 1 - Math.min(0.75, 1 - (1 - chest) * (1 - legs));
}

/* ═══ A CHARACTER: points -> numbers ═══
   `pts` is { stat: points }.  mode 'today' has no partners (every stat full),
   Elemental flat and needing a gem, and today's ladders; mode 'pts' the design. */
function character(w, L, pts, kit, mode) {
  const today = mode === 'today';
  const magicLvl = w === 'staff' ? L : 1;
  const manaRung = today ? LADDER_STEP : PTS.MANA_RUNG;   // Max Mana points; Magic levels stay at LADDER_STEP
  const manaPts0 = pts.mana || 0;
  // the partner factor for a stat (today: always 1)
  const b = { manaBlocks: 0 };
  const fOf = (s) => (today ? 1 : (kit._off === s || !PARTNERS[s].has(kit, w, b)) ? PARTNER : 1);
  // mana first (Special's partner reads the blocks); smooth ladder = the expected rung
  const fMana = fOf('mana');
  b.manaBlocks = Math.min(10, 5 + magicLvl / 20 + fMana * manaPts0 / manaRung);
  const f = Object.create(null);
  for (const s of STATS) f[s] = fOf(s);
  const curve = (s) => {
    const d = PROG3.ATK[s] || PROG3.BODY[s];
    return prog3Curve(pts[s] || 0, d.k);
  };
  // "buys four fifths": a damage multiplier's bonus x f; a cut's hits survived x f
  const cutAt = (s, edge) => {
    const d = PROG3.BODY[s];
    const c = d.max * prog3Curve((pts[s] || 0) * edge, d.k);
    if (f[s] >= 1) return c;
    return 1 - 1 / (1 + f[s] * (c / (1 - c)));
  };
  const rung = kit.weaponAtLevel ? rungFor(L) : Math.max(1, rungFor(L) - 1);
  const hard = kit.hardened ? 1 : 0;
  const ch = {
    w, L, mode, kit, pts, f,
    magicLvl,
    hitBase: (( (w === 'sword' ? BASE.greatsword : w === 'bow' ? BASE.bow : BASE.staff) + hard * HD.HARDEN.BASE_BONUS) + L * WEAPON[w].perLvl)
      * D.weaponTierFactor(tierMult(w, rung)),
    power: (edge) => 1 + f.dmg * PROG3.ATK.dmg.max * prog3Curve((pts.dmg || 0) * edge, PROG3.ATK.dmg.k),
    critChance: (edge) => PROG3.ATK.luck.base + f.luck * PROG3.ATK.luck.max * prog3Curve((pts.luck || 0) * edge, PROG3.ATK.luck.k),
    critMult: (edge) => 1.5 + f.luck * (today ? PROG3.ATK.luck.dmgMax : PTS.LUCK_DMG_MAX) * prog3Curve((pts.luck || 0) * edge, PROG3.ATK.luck.k),
    special: (edge) => 1 + f.special * PROG3.ATK.special.max * prog3Curve((pts.special || 0) * edge, PROG3.ATK.special.k),
    elemP: (edge) => PROG3.ATK.elem.max * prog3Curve((pts.elem || 0) * edge, PROG3.ATK.elem.k),
    speedCut: (() => { const s = PROG3.ATK.aspd.max * curve('aspd'); return f.aspd >= 1 ? s : 1 - 1 / (1 + f.aspd * (1 / (1 - s) - 1)); })(),
    range: 1 + f.range * PROG3.ATK.range.max * curve('range'),
    /* the reach of a bow's arrow or a staff's bolt, px, and as far as the screen lets you aim */
    reach: (() => {
      if (w === 'sword') return 0;
      const short = !today && RANGED_MODE === 'design';
      const max = short ? PTS.RANGED_RANGE_MAX : PROG3.ATK.range.max;
      return (short ? PTS.RANGED_BASE : TODAY_RANGED) * (1 + f.range * max * curve('range'));
    })(),
    move: 1 + f.move * PROG3.BODY.move.max * curve('move'),
    maxHp: maxHpAt(L, f.hp * (pts.hp || 0)),
    stamMax: 100 + 3 * f.stam * (pts.stam || 0),
    stamBlocks: Math.min(10, 5 + f.stam * (pts.stam || 0) / (today ? LADDER_STEP : PTS.STAM_RUNG)),
    manaBlocks: b.manaBlocks,
    def: (edge) => cutAt('def', edge),
    dodge: (edge) => cutAt('dodge', edge),
    eres: (edge) => cutAt('eres', edge),
    armour: armourMult(kit, L),
  };
  // Elemental: the DOT a second on one target it keeps hitting
  ch.elemDot = (edge) => {
    const P = ch.elemP(edge);
    if (today) return kit.gem === 'flame' ? (5 + 0.3 * P) * 2 : 0;   // elemental.js burn: 5 + 0.3P every 0.5 s; no gem, nothing
    const scale = ch.hitBase * (PTS.ELEM_WITH_POWER ? ch.power(edge) : 1) / PTS.ELEM_HIT_DIV;
    const gemBase = kit.gem === 'flame' ? 5 * 2 : 0;
    if (!kit.gem) return PTS.SMOULDER ? 0.3 * P * scale * 2 * f.elem : 0;   // the smoulder, without its partner
    return gemBase + 0.3 * P * scale * 2 * f.elem;                        // the gem's burn (or the full smoulder beside another gem)
  };
  return ch;
}
const BASE = {};

/* ═══ ONE ATTACKER ON ONE TARGET: the expected hit and the rate ═══ */
function bandMean(w) { const [a, z] = WEAPON[w].band; return (a + z) / 2; }
/* E[max(v x m, anchor)] for v uniform on the band: combat.js crit with _critAnchor */
function critHitMean(w, m) {
  const [a, z] = WEAPON[w].band, A = CRIT_ANCHOR * z;
  const lo = a * m, hi = z * m;
  if (hi <= A) return A;
  if (lo >= A) return (lo + hi) / 2;
  const p = (A - lo) / (hi - lo);       // share of the band where the anchor wins
  return p * A + (1 - p) * (A + hi) / 2;
}
function periodS(ch) {
  const s = ch.speedCut;
  if (ch.w === 'sword') return Math.max(0.3, 0.6 * (1 - s));
  if (ch.w === 'bow') return Math.max(0.21, 0.75 * 0.495 * (1 - s));
  return 0.6 * (1 - s) + 0.3;            // the staff's +300 ms sits outside the cut (combat.js note)
}
/* the mean damage of a plain hit on a target `edge` sees, before the target's defences */
function plainHit(ch, edge) {
  const base = ch.hitBase * ch.power(edge);
  const c = Math.min(1, ch.critChance(edge));
  const plain = base * bandMean(ch.w);
  const crit = base * critHitMean(ch.w, ch.critMult(edge));
  return (1 - c) * plain + c * crit;
}
const SPECIAL_X = { sword: OF.specialMultFor('greatsword', true), bow: 3.0 * 3 * (2 / 3), staff: 2.0 * 3 * OF.ONE_FORMULA.STAFF_BOLT_K * 1.4 / 1.075 };

/* ═══ A FIGHT: one character against a group of monsters ═══
   Expected values; the assumptions are the spec's (e). */
/* a stat's win counts when its next 3 points gain at least 1 % and beat the
   runner-up by at least half a point (log scores) */
const REAL = { gain: 0.01, lead: 0.005 };
const AIM = 0.5;          // share of the blows an average player tries to block or roll
const stamRegenPerS = (ch) => (ch.mode === 'today' ? PXN.STAM_REGEN_WAS : PTS.STAM_REGEN * ch.stamMax) / 0.67;
function fight(ch, foe, n, opt = {}) {
  const w = ch.w;
  const edge = prog3Edge(ch.L, foe.level);
  const per = periodS(ch);
  const hit = plainHit(ch, edge);
  // how many of a pack one attack reaches (a sword's ring grows with Range, area as its square)
  const pack = n > 1;
  const reachN = w === 'sword' ? Math.min(n, pack ? 1 + 1.0 * ch.range * ch.range : 1)
    : w === 'staff' ? Math.min(n, 1 + (pack ? 0.5 * Math.min(n - 1, 1.5) : 0))
    : 1;
  const specN = w === 'sword' ? n : w === 'staff' ? 1 + (n - 1) * 0.8 / 3 : Math.min(n, 1.5);
  const perfectPerS = (w === 'staff' ? 0 : 0.5 / per) / 8;      // half the full attacks perfect, an eighth of a block each
  const regenIn = 0.007 / 0.67 * ch.manaBlocks;                // blocks a second in a fight (0.7 % of the bar a tick)
  const specHit = hit * SPECIAL_X[w] * ch.special(edge);
  const elemDot = ch.elemDot(edge) * Math.min(n, reachN);
  const bar0 = opt.bar == null ? ch.manaBlocks : opt.bar;
  const lunge = w === 'sword' ? hit : 0;
  /* the length of the fight with a whole number of blocks in the bar at the start */
  const solve = (bar) => {
    const castsBy = (T) => Math.max(0, Math.min(1 + T / 1.5, bar + (regenIn + perfectPerS) * T));
    const dealt = (T) => lunge + (hit / per) * reachN * T + elemDot * T + castsBy(T) * (specHit * specN - hit * reachN);
    let lo = 0, hi = 3600;
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (dealt(mid) >= n * foe.hp) hi = mid; else lo = mid; }
    const T = Math.max(per, hi);            // at least one attack after the opener
    return { T, casts: castsBy(T) };
  };
  /* a part-filled bar: the fights with a block and the fights without, mixed */
  const lowB = Math.floor(bar0), part = bar0 - lowB;
  const A = solve(lowB), B = part > 0 ? solve(lowB + 1) : A;
  const T = (1 - part) * A.T + part * B.T;
  const casts = (1 - part) * A.casts + part * B.casts;
  const bar = bar0;
  // contact: a sword stands in it (the lunge stuns 1.6 s); a bow or staff opens from afar and kites
  /* a bow or staff opens as far as it reaches and the screen shows (an arena: half) */
  const open = Math.min(ch.reach, VIEW_REACH) * (opt.arena ? 0.5 : 1);
  /* a pack is on you at once: the lunge's stun holds one of them only */
  const approach = w === 'sword' ? (pack ? 0 : 1.6) : Math.max(0, (open - 72) / foe.speed);
  const kiteV = 0.6 * 150 * ch.move;
  const kite = w === 'sword' ? 0 : Math.max(0, Math.min(0.9, (kiteV - foe.speed) / kiteV)) * (opt.arena ? 0.5 : 1);
  const Tc = Math.max(0, T - approach);
  // monsters alive on average: one at a time, or all at once when area damage does the killing
  const aoe = pack && w === 'sword' ? Math.min(1, (reachN - 1) / (n - 1) * 0.5 + 0.5 * Math.min(1, casts * 1.5 / T)) : 0;
  const alive = n === 1 ? 1 : (n + 1) / 2 + (n - (n + 1) / 2) * aoe;
  const blowsPerS = alive * (1 - kite) / 1.5;
  // blocks (a shield: the blow's price + holding it up) or rolls (one stamina block each)
  const shield = !!ch.kit.shield;
  const cost = shield ? HOLD_PER_BLOCK + blockPrice(ch, foe.dmg) : ch.stamMax / ch.stamBlocks;
  const regen = stamRegenPerS(ch) * (shield ? 0.5 : 1);
  const slipPerS = Math.min(AIM * blowsPerS, regen / cost + (ch.stamMax / cost) / Math.max(1, Tc));
  const landedPerS = blowsPerS - slipPerS;
  const dodge = ch.dodge(edge), def = ch.def(edge), eres = ch.eres(edge);
  const throughBase = Math.max((1 - dodge) * (1 - def), PROG3.FLOOR);
  const rider = (foe.rider || 0) * (1 - dodge) * (1 - eres);
  const perBlow = foe.dmg * ch.armour * (throughBase + rider);
  const dpsIn = landedPerS * perBlow;
  const tDie = approach + ch.maxHp / Math.max(1e-9, dpsIn);
  const barAfter = Math.max(0, Math.min(ch.manaBlocks, bar + (regenIn + perfectPerS) * T - casts));
  return { T, Tc, casts, barAfter, taken: dpsIn * Tc, dpsIn, perBlow, hitsSurvived: ch.maxHp / Math.max(1e-9, perBlow), tDie, approach };
}

/* ═══ THE SITUATIONS ═══ */
const LANDS = {
  // the Stone Hollows: rock golems (brute), 16 px/s, the daze rider (control only)
  stone: { arch: 'brute', speed: 16, rider: 0 },
  // the Flame Fields: fire goblins (fodder), 67 px/s, burn: 3 ticks of 20 % of a landed hit (elemental)
  flame: { arch: 'fodder', speed: 67, rider: 0.6 },
  // the Wind Dunes: skeletons (stalker 1.2x), 79 px/s
  dunes: { arch: 'stalker', speed: 79, rider: 0 },
};
/* kills an hour: the fight, the walk to the next (300 px), the rest (Wheel regen
   1 % of max a 0.67 s tick, after 6 s), a death's minute; a sword's killing blow
   gives back 90 % of what that monster dealt (GDD 5.9); the mana bar in its
   steady state (what one cycle gives back is what the next fight may spend) */
function grind(ch, land) {
  const m = monster(land.arch, ch.L);
  const foe = { ...m, speed: land.speed, rider: land.rider };
  let bar = ch.manaBlocks, r = null, cycle = 0;
  for (let it = 0; it < 6; it++) {
    r = fight(ch, foe, 1, { bar });
    const net = r.taken * (ch.w === 'sword' ? 0.1 : 1);
    const rest = restFor(ch, net);
    const walk = walkTime(ch, r.T + rest);
    const pDie = pDieOf(ch, r.taken);
    cycle = r.T + walk + rest + pDie * 60;
    const back = (cycle - r.T) * 0.018 / 0.67 * ch.manaBlocks + r.T * (0.007 / 0.67 * ch.manaBlocks);
    bar = Math.min(ch.manaBlocks, back);
  }
  return { score: 3600 / cycle, T: r.T, hitsSurvived: r.hitsSurvived };
}
/* a hard fight: margin = log(time to die / time to kill) */
function hard(ch, foe, n) {
  const r = fight(ch, foe, n);
  const net = r.taken * (ch.w === 'sword' ? 0.1 : 1);
  const rest = restFor(ch, net);
  return { score: 3600 / (r.T + walkTime(ch, r.T + rest) + rest + pDieOf(ch, r.taken) * 60), T: r.T, hitsSurvived: r.hitsSurvived };
}
/* a Wheel dungeon at your level (wheeldungeon.js): WAVES waves of the land's six,
   then its boss, BOSS_MULT times the health and half again the blow
   (dungeon.js _dungeonSpawnBoss); no rest between; the bar carries over; a
   sword's killing blows give back 90 % of what each monster dealt */
const bossOf = (land, L) => { const m = monster(land.arch, L); return { level: L, hp: m.hp * WD.WHEEL_DUNGEON.BOSS_MULT, dmg: Math.ceil(m.dmg * 1.5), speed: land.speed, rider: land.rider }; };
function dungeon(ch, land) {
  const m = monster(land.arch, ch.L);
  const foe = { ...m, speed: land.speed, rider: land.rider };
  let bar = ch.manaBlocks, T = 0, Tc = 0, taken = 0;
  for (let wave = 0; wave < WD.WHEEL_DUNGEON.WAVES; wave++) {
    const r = fight(ch, foe, 6, { bar, arena: true });
    bar = r.barAfter; T += r.T + 3; Tc += r.Tc; taken += r.taken * (ch.w === 'sword' ? 0.1 : 1);
  }
  const b = fight(ch, bossOf(land, ch.L), 1, { bar, arena: true });
  T += b.T; Tc += b.Tc; taken += b.taken * (ch.w === 'sword' ? 0.1 : 1);
  return { score: 3600 / (T + 30 + restFor(ch, taken) + pDieOf(ch, taken) * 120), T, taken };
}
/* the walk to the next monster (300 px), sprinting (x1.33, 11 stamina a second,
   no regen within a second of a sprint step) as far as the cycle's regen pays */
function walkTime(ch, otherT) {
  const walk = 300 / (150 * ch.move), R = stamRegenPerS(ch);
  const share = Math.min(1, R * Math.max(0, otherT + walk - 1) / (11 * walk + R * walk));
  return walk / (1 + 0.33 * share);
}
/* the rest a damage needs (Wheel regen: 1 % of max a 0.67 s tick, after 6 s) and the odds it killed you */
function restFor(ch, net) { return net > 0 ? net / (0.01 * ch.maxHp / 0.67) + 6 * Math.min(1, net / (0.5 * ch.maxHp)) : 0; }
function pDieOf(ch, taken) { return 1 / (1 + Math.exp(-(taken - ch.maxHp) / (0.15 * ch.maxHp))); }

/* ═══ THE DUEL: two characters of a level, the same arithmetic both ways ═══ */
function duelSide(a, b) {
  // a hits b: a's roll at edge 1 (same level), b's dodge/defense/armour; a's burn meets b's resist
  const per = periodS(a), hit = plainHit(a, 1);
  const dodge = b.dodge(1), def = b.def(1), eres = b.eres(1);
  const through = Math.max((1 - dodge) * (1 - def), PROG3.FLOOR) * b.armour;
  const specHit = hit * SPECIAL_X[a.w] * a.special(1);
  const castsPerS = 0.007 / 0.67 * a.manaBlocks + (a.w === 'staff' ? 0 : 0.5 / per / 8);
  const dps = (hit / per + Math.min(1 / 1.5, castsPerS) * (specHit - hit)) * through
    + a.elemDot(1) * (1 - eres) * b.armour;
  /* v2.3.6987: the average blow a shield meets, its specials in it (they
     replace plain hits at the rate the dps above counts them) -- what a
     block is priced by now (blockhit.js) */
  const blow = hit + Math.min(1, Math.min(1 / 1.5, castsPerS) * per) * (specHit - hit);
  return { dps, startCasts: a.manaBlocks, specHit: specHit * through, hit: blow };
}
function duel(a, b) {
  const ab = duelSide(a, b), ba = duelSide(b, a);
  // uptime: a sword chases a bow or staff; Move and Range decide how much it is in reach
  const up = (x, y) => {
    if (x.w !== 'sword' || y.w === 'sword') return 1;
    /* the sword's time in reach: 70 % against a bow or staff that reaches the
       screen's 500 px; less as it reaches further, more as it reaches less */
    const yr = Math.min(y.reach, VIEW_REACH) / VIEW_REACH;
    return Math.max(0.35, Math.min(1, 0.7 + 1.0 * (x.move - y.move) - 0.6 * (yr - 1) + 0.3 * (x.range - 1)));
  };
  // the guard: a shield takes up to half a player's hits, as far as stamina pays
  // (the blow's price + holding it up; the pool spread over a duel of about 12 s)
  const guard = (x, rate, hitIn) => (x.kit.shield ? 0.5 * Math.min(1, (stamRegenPerS(x) * 0.5 + x.stamMax / 12) / ((HOLD_PER_BLOCK + blockPrice(x, hitIn)) * Math.max(0.1, rate))) : 0);
  const rateA = up(a, b) / periodS(a), rateB = up(b, a) / periodS(b);
  const dA = ab.dps * up(a, b) * (1 - guard(b, rateA, ab.hit));
  const dB = ba.dps * up(b, a) * (1 - guard(a, rateB, ba.hit));
  // the opening bars: each side's start casts land early
  const tA = Math.max(0.5, (b.maxHp - Math.min(ab.startCasts, 3) * ab.specHit * 0.5) / Math.max(1e-6, dA));
  const tB = Math.max(0.5, (a.maxHp - Math.min(ba.startCasts, 3) * ba.specHit * 0.5) / Math.max(1e-6, dB));
  return Math.log(tB / tA);      // > 0: a wins
}

/* ═══ THE BUILDS ═══ */
const SPLIT = {
  dmg: { dmg: 0.3, luck: 0.25, aspd: 0.15, special: 0.1, elem: 0.2 },
  def: { def: 0.35, dodge: 0.25, hp: 0.25, eres: 0.15 },
};
function spread(total, frac) {
  const out = Object.create(null);
  let used = 0;
  const keys = Object.keys(frac);
  for (const k of keys) { out[k] = Math.floor(total * frac[k]); used += out[k]; }
  let i = 0;
  while (used < total) { out[keys[i % keys.length]]++; used++; i++; }
  return out;
}
function addPts(a, b) { const o = Object.create(null); for (const k of STATS) { const v = (a[k] || 0) + (b[k] || 0); if (v) o[k] = v; } return o; }
/* points a one-weapon character holds at level L (all of them spendable either way under PTS;
   under today's rule half are the weapon's and half the character's) */
function archetype(kind, L, mode) {
  const total = PTS.PER_LEVEL * (L - 1);
  const bal = (n) => addPts(spread(Math.ceil(n / 2), SPLIT.dmg), spread(Math.floor(n / 2), SPLIT.def));
  if (mode === 'today') {
    const lane = 3 * (L - 1), body = 3 * (L - 1);
    if (kind === 'dmg') return addPts(spread(lane, SPLIT.dmg), spread(body, { hp: 0.6, def: 0.4 }));
    if (kind === 'def') return addPts(spread(lane, { dmg: 0.6, luck: 0.4 }), spread(body, SPLIT.def));
    if (kind === 'bal') return addPts(spread(lane, SPLIT.dmg), spread(body, SPLIT.def));
    const s = kind.slice(5);
    const isLane = LANE.includes(s);
    const pool = isLane ? lane : body, other = isLane ? body : lane;
    const lean = Math.round(pool * 0.4);
    return addPts(addPts({ [s]: lean }, spread(pool - lean, isLane ? SPLIT.dmg : SPLIT.def)), spread(other, isLane ? SPLIT.def : SPLIT.dmg));
  }
  if (kind === 'dmg') return addPts(spread(Math.round(total * 0.8), SPLIT.dmg), spread(total - Math.round(total * 0.8), { hp: 0.5, def: 0.5 }));
  if (kind === 'def') return addPts(spread(Math.round(total * 0.75), SPLIT.def), spread(total - Math.round(total * 0.75), { dmg: 0.6, luck: 0.4 }));
  if (kind === 'bal') return bal(total);
  if (kind === 'even') return spread(total, Object.fromEntries(STATS.map((k) => [k, 1 / STATS.length])));
  const s = kind.slice(5);                       // 'lean-<stat>'
  const lean = Math.round(total * 0.35);
  /* Special leans on its pairing: enough Max Mana for the sixth block */
  const pair = (s === 'special') ? { mana: Math.min(total - lean, PTS.MANA_RUNG) } : {};   // Max Mana to the sixth block
  const used = lean + (pair.mana || 0);
  return addPts(addPts({ [s]: lean }, pair), bal(total - used));
}
/* a kit: what a character at level L wears.  'typical' is what most hold by then;
   'full' has every partner its build wants; partner-off strips one. */
function kitFor(kind, stat, w, L) {
  const typical = { weaponAtLevel: true, hardened: false, gem: 'flame', meal: false, chest: true, legs: true, shield: true, pet: false, amulet: false };
  if (kind === 'bare') return { weaponAtLevel: false, hardened: false, gem: null, meal: false, chest: false, legs: false, shield: true, pet: false, amulet: false };
  if (kind === 'typical') return typical;
  const full = { ...typical, hardened: true, meal: true, pet: true, amulet: true };
  if (stat === 'aspd') full.gem = 'storm';
  if (stat === 'range') full.gem = 'wind';
  if (stat === 'dodge') full.shield = false;
  return full;
}
/* ═══ SCORING: eight situations, each a number where more is better ═══ */
const SITS = ['grind-stone', 'grind-flame', 'grind-dunes', 'dungeon-stone', 'dungeon-flame', 'pack-stone-up2', 'pack-flame-up2', 'brute-up5', 'duel-sword', 'duel-bow', 'duel-staff', 'duel-burner'];
function opponents(L, mode) {
  const o = {};
  for (const w of Object.keys(WEAPON)) o[w] = character(w, L, archetype('bal', L, mode), kitFor('full', null, w, L), mode);
  /* the burner: a staff leaning on Elemental, a flame gem -- what Resist and a shield answer */
  o.burner = character('staff', L, archetype('lean-elem', L, mode), kitFor('full', 'elem', 'staff', L), mode);
  return o;
}
function scoreAll(ch, opp) {
  const s = {};
  s['grind-stone'] = grind(ch, LANDS.stone).score;
  s['grind-flame'] = grind(ch, LANDS.flame).score;
  s['grind-dunes'] = grind(ch, LANDS.dunes).score;
  s['dungeon-stone'] = dungeon(ch, LANDS.stone).score;
  s['dungeon-flame'] = dungeon(ch, LANDS.flame).score;
  s['pack-stone-up2'] = hard(ch, { ...monster(LANDS.stone.arch, ch.L + 2), speed: LANDS.stone.speed, rider: 0 }, 6).score;
  s['pack-flame-up2'] = hard(ch, { ...monster(LANDS.flame.arch, ch.L + 2), speed: LANDS.flame.speed, rider: LANDS.flame.rider }, 6).score;
  s['brute-up5'] = hard(ch, { ...monster('brute', ch.L + 5), speed: 16, rider: 0 }, 1).score;
  for (const w of Object.keys(WEAPON)) s['duel-' + w] = Math.exp(duel(ch, opp[w]));
  s['duel-burner'] = Math.exp(duel(ch, opp.burner));
  return s;
}
/* the worth of the next points in each stat: +3 (a level's worth) and the score's change */
function marginals(w, L, pts, kit, mode, opp) {
  const base = scoreAll(character(w, L, pts, kit, mode), opp);
  const out = {};
  for (const s of (mode === 'today' ? STATS : STATS)) {
    const p2 = { ...pts, [s]: (pts[s] || 0) + 3 };
    const sc = scoreAll(character(w, L, p2, kit, mode), opp);
    out[s] = {};
    for (const k of SITS) out[s][k] = Math.log(sc[k] / base[k]);
  }
  return { base, out };
}

/* ═══ 0. CALIBRATION: the model's roll against the worker's ═══ */
async function calibrate() {
  const { GameRoom } = await import(ROOT + '/server/src/index.js');
  const mockState = { storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
    getWebSockets: () => [], acceptWebSocket: () => {} };
  const room = new GameRoom(mockState, { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } });
  const ws = { send() {}, close() {} };
  room.sessions.set(ws, { id: null, name: 'Sim', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id: 'sim', name: 'Sim', protocolVersion: 2, ws: [1, 5], data: { x: 0, y: 0, z: 'meadow' } }));
  const ps = room.playerState.sim;
  if (!ps || !ps.prog3) throw new Error('calibration: the join did not seed prog3');
  ps._zoneEntryGraceUntil = 0; ps._godUntil = 0; ps._buffs = null; ps._cursedUntil = 0; ps.amulet = null;
  for (const t of ['greatsword', 'bow', 'staff']) BASE[t] = room._weaponBase(t);
  const rows = [];
  const cases = [
    { w: 'sword', L: 10, pts: { dmg: 10, luck: 8 } },
    { w: 'bow', L: 25, pts: { dmg: 20, luck: 30, special: 5 } },
    { w: 'staff', L: 40, pts: { dmg: 15, luck: 60 } },
    { w: 'sword', L: 25, pts: { def: 20, dodge: 10 }, sink: true },
  ];
  for (const c of cases) {
    for (const k of PROG3.SKILLS) { ps.prog3.sk[k].level = 1; for (const s of Object.keys(PROG3.ATK)) ps.prog3.atk[k][s] = 0; }
    for (const s of Object.keys(PROG3.BODY)) ps.prog3.alloc[s] = 0;
    const cat = c.w === 'sword' ? 'sword' : c.w;
    ps.prog3.sk[cat].level = c.L;
    for (const [s, v] of Object.entries(c.pts)) { if (PROG3.ATK[s]) ps.prog3.atk[cat][s] = v; else ps.prog3.alloc[s] = v; }
    const rung = rungFor(c.L);
    /* v2.3.6983: the worker reads the partners now (partners.js): it is given
       what the model's full strength assumes -- a weapon of its level (its
       gearBase, the rung the worker measures) and hardened (Luck's), with the
       hardening's base in the model too */
    const wpn = { type: WEAPON[c.w].type, tierMult: tierMult(c.w, rung), gearBase: (WEAPON[c.w].wood ? 'ww_' + WOOD_KEYS[rung] : TIER_KEYS[rung]), hardness: 1 };
    ps.weapon = c.w === 'sword' ? wpn : null; ps.rangedWeapon = c.w === 'bow' ? wpn : null; ps.staffWeapon = c.w === 'staff' ? wpn : null;
    ps.activeSlot = WEAPON[c.w].slot;
    /* v2.3.6984 (card PTS PR 5): the worker rolls the design's numbers now
       (ptsnumbers.js: Luck's x3.0), so the model it is held to is the
       design's, with the kit the worker is given (no shield: Dodge full) */
    const kit = { weaponAtLevel: true, hardened: true, gem: null, chest: !!c.sink, legs: !!c.sink, shield: false };
    if (c.sink) {
      ps.armor = { tierMult: armourTM(rung), gearBase: TIER_KEYS[rung] }; ps.legsArmor = { tierMult: armourTM(rung), gearBase: TIER_KEYS[rung] };
    } else { ps.armor = null; ps.legsArmor = null; }
    room._prog3Recompute(ps);
    const ch = character(c.w, c.L, c.pts, kit, 'pts');
    const N = 20000;
    if (!c.sink) {
      let sum = 0;
      for (let i = 0; i < N; i++) sum += room._computeAttackDamage(ps, WEAPON[c.w].slot, false, { targetLevel: c.L }).dmg;
      rows.push({ what: `${c.w} L${c.L} plain hit`, worker: sum / N, model: plainHit(ch, 1) });
    } else {
      const m = monster('brute', c.L);
      let sum = 0;
      for (let i = 0; i < N; i++) { ps.hp = ps.maxHp; sum += room._applyDamage(ps, m.dmg, false, { attackerLevel: c.L }).dmgTaken; }
      const d = ch.dodge(1), df = ch.def(1);
      /* the worker rounds after each cut (combat.js _applyDamage); the fights use the unrounded mean */
      const cut = Math.max(1 - df, PROG3.FLOOR / Math.max(0.01, 1 - d));
      rows.push({ what: `brute L${c.L} blow on a tank`, worker: sum / N, model: (1 - d) * Math.max(1, Math.round(Math.max(1, Math.round(m.dmg * cut)) * ch.armour)) });
      rows.push({ what: `max HP L${c.L}`, worker: ps.maxHp, model: ch.maxHp });
    }
  }
  /* v2.3.6984 (card PTS PR 5): the five numbers, the worker's own readers
     against the model's: Elemental's power (the scale with a flame gem, the
     smoulder at four fifths with none), the mana ladder, stamina's refill */
  const reset = () => {
    for (const k of PROG3.SKILLS) { ps.prog3.sk[k].level = 1; for (const s of Object.keys(PROG3.ATK)) ps.prog3.atk[k][s] = 0; }
    for (const s of Object.keys(PROG3.BODY)) ps.prog3.alloc[s] = 0;
    ps.armor = null; ps.legsArmor = null; ps.shield = null; ps.amulet = null;
  };
  for (const c of [{ w: 'staff', L: 25, gem: 'flame', pts: { dmg: 20, elem: 20 } }, { w: 'sword', L: 10, gem: null, pts: { dmg: 8, elem: 10 } }]) {
    reset();
    ps.prog3.sk[c.w].level = c.L;
    for (const [s, v] of Object.entries(c.pts)) ps.prog3.atk[c.w][s] = v;
    const rung = rungFor(c.L);
    const wpn = { type: WEAPON[c.w].type, tierMult: tierMult(c.w, rung), gearBase: (WEAPON[c.w].wood ? 'ww_' + WOOD_KEYS[rung] : TIER_KEYS[rung]), hardness: 1, element1: c.gem || undefined };
    ps.weapon = c.w === 'sword' ? wpn : null; ps.rangedWeapon = c.w === 'bow' ? wpn : null; ps.staffWeapon = c.w === 'staff' ? wpn : null;
    room._prog3Recompute(ps);
    const ch = character(c.w, c.L, c.pts, { weaponAtLevel: true, hardened: true, gem: c.gem, shield: false }, 'pts');
    const worker = c.gem ? room._elemPower(ps, c.w, c.L) : room._smoulderPower(ps, null, c.w, c.L);
    rows.push({ what: `${c.w} L${c.L} ${c.gem ? 'burn' : 'smoulder'}'s power`, worker, model: ch.elemP(1) * ch.f.elem * ch.hitBase * ch.power(1) / PTS.ELEM_HIT_DIV });
  }
  reset();
  ps.prog3.sk.staff.level = 25; ps.prog3.alloc.mana = 30; ps.prog3.alloc.stam = 30;
  room._prog3Recompute(ps);
  {
    const ch = character('staff', 25, { mana: 30, stam: 30 }, { shield: false }, 'pts');
    rows.push({ what: 'staff L25 mana blocks', worker: ps.manaBlocks, model: Math.min(10, Math.floor(ch.manaBlocks + 1e-9)) });
    rows.push({ what: 'stamina a regen tick', worker: room._staminaRegenBase(ps), model: PTS.STAM_REGEN * ch.stamMax });
  }
  /* the bow's reach with 20 Range points, no wind gem (four fifths) */
  reset();
  ps.prog3.sk.bow.level = 25; ps.prog3.atk.bow.range = 20;
  ps.rangedWeapon = { type: 'bow', tierMult: 1 }; ps.weapon = null; ps.staffWeapon = null;
  room._prog3Recompute(ps);
  rows.push({ what: 'bow L25 reach, 20 Range', worker: room._rangedReachPx(ps, 'bow'),
    model: character('bow', 25, { range: 20 }, { gem: null, shield: false }, 'pts').reach });
  for (const r of rows) r.off = Math.abs(r.model / r.worker - 1);
  return rows;
}

/* ═══ RUN ═══ */
const fmt = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '∞');
const pad = (s, n) => String(s).padStart(n);
const padR = (s, n) => String(s).padEnd(n);
const LEVELS = [10, 25, 40];
const WEAPONS = Object.keys(WEAPON);
const results = { calibration: null, pass: {}, best: {}, partner: {}, archetypes: [], today: {} };

const cal = await calibrate();
results.calibration = cal;
log('points-sim (card PTS) -- the worker\'s numbers from server/src, the fight a model (docs/specs/six-points.md (e))');
log('\n0. CALIBRATION -- the model against the worker\'s own roll and sink (20,000 each)');
let calOk = true;
for (const r of cal) {
  log(`   ${padR(r.what, 26)} worker ${pad(fmt(r.worker, 1), 8)}  model ${pad(fmt(r.model, 1), 8)}  ${(r.off * 100).toFixed(1)} %${r.off > 0.03 ? '  <-- OFF' : ''}`);
  if (r.off > 0.03) calOk = false;
}

function study(mode) {
  const kinds = ['dmg', 'def', 'bal', 'even', ...STATS.map((s) => 'lean-' + s)];
  const bestNext = Object.create(null);      // stat -> best case
  const wins = Object.create(null);          // stat -> how many cases it is the best next point
  for (const s of STATS) bestNext[s] = null;
  const buildBest = [];                      // per weapon+level: builds near best everywhere
  const arche = [];
  for (const L of LEVELS) {
    const opp = opponents(L, mode);
    for (const w of WEAPONS) {
      const scores = {};
      for (const kind of kinds) {
        const stat = kind.startsWith('lean-') ? kind.slice(5) : null;
        for (const kk of (mode === 'today' ? ['today'] : ['full', 'typical'])) {
          const kit = mode === 'today' ? { weaponAtLevel: true, gem: 'flame', chest: true, legs: true, shield: true } : kitFor(kk, stat, w, L);
          const pts = archetype(kind, L, mode);
          const { base, out } = marginals(w, L, pts, kit, mode, opp);
          if (kk === 'full' || mode === 'today') scores[kind] = base;
          for (const sit of SITS) {
            let top = null, second = -Infinity;
            for (const s of STATS) {
              const v = out[s][sit];
              if (!top || v > out[top][sit]) { if (top) second = Math.max(second, out[top][sit]); top = s; } else second = Math.max(second, v);
            }
            const lead = out[top][sit] - second;
            if (!(out[top][sit] >= REAL.gain) || !(lead >= REAL.lead)) continue;   // a win must be real
            wins[top] = (wins[top] || 0) + 1;
            const cur = bestNext[top];
            if (!cur || lead > cur.lead) bestNext[top] = { w, L, kind, kit: kk, sit, gain: out[top][sit], lead };
          }
          if ((kind === 'dmg' || kind === 'def' || kind === 'bal') && (kk === 'full' || mode === 'today')) {
            const ch = character(w, L, pts, kit, mode);
            const m = monster('brute', L);
            const r = fight(ch, { ...m, speed: 16, rider: 0 }, 1, { bar: 0 });
            const b = dungeon(ch, LANDS.stone);
            arche.push({ w, L, kind, ttk: r.T, hitsSurvived: r.hitsSurvived, bossT: b.T, bossDie: b.taken / ch.maxHp, duelVsBal: Object.fromEntries(WEAPONS.map((o) => [o, duel(ch, opp[o])])) });
          }
        }
      }
      // THE BEST-BUILD RULE: a build within 5 % of the best in every situation fails
      const near = [];
      for (const kind of kinds) {
        let all = true;
        for (const sit of SITS) {
          const best = Math.max(...kinds.map((k) => scores[k][sit]));
          if (scores[kind][sit] < 0.95 * best) { all = false; break; }
        }
        if (all) near.push(kind);
      }
      buildBest.push({ w, L, near });
    }
  }
  let cases = 0;
  for (const s of STATS) cases += wins[s] || 0;
  return { bestNext, buildBest, arche, wins, cases };
}

/* the partner's gap: the stat's OWN effect (its points against none), with
   its partner and without, on its best-pick build: damage a second on an
   at-level target (Power, Luck, Special, Elemental, Speed), the reach, the
   bar, the blows survived (Defense, Dodge, Resist: the share that gets
   through), the blocks or rolls a minute, the specials a minute, the pace */
function direct(ch, s) {
  const per = periodS(ch), hit = plainHit(ch, 1);
  switch (s) {
    case 'dmg': case 'luck': case 'special': case 'elem': case 'aspd': {
      const rate = Math.min(1 / 1.5, 0.007 / 0.67 * ch.manaBlocks + (ch.w === 'staff' ? 0 : 0.5 / per / 8));
      return hit / per + rate * (hit * SPECIAL_X[ch.w] * ch.special(1) - hit) + ch.elemDot(1);
    }
    case 'range': return ch.w === 'sword' ? ch.range : Math.min(ch.reach, VIEW_REACH);
    case 'hp': return ch.maxHp;
    case 'def': return 1 / Math.max(1 - ch.def(1), PROG3.FLOOR);
    case 'dodge': return 1 / Math.max(1 - ch.dodge(1), PROG3.FLOOR);
    case 'eres': return 1 / (1 - ch.eres(1));
    case 'stam': return ch.stamMax / 0.67 * (ch.mode === 'today' ? PXN.STAM_REGEN_WAS / ch.stamMax : PTS.STAM_REGEN) * 60 + ch.stamMax;   // stamina a minute: the bar and what comes back
    case 'mana': return ch.manaBlocks + 60 * 0.007 / 0.67 * ch.manaBlocks;
    case 'move': return ch.move;
  }
  return 1;
}
function partnerGap(best) {
  const rows = [];
  for (const s of STATS) {
    const b = best[s];
    if (!b) { rows.push({ s, ratio: NaN }); continue; }
    const { w, L, sit } = b;
    const kit = kitFor('full', s, w, L);
    const pts = archetype(b.kind, L, 'pts');
    const none = { ...pts, [s]: 0 };
    if (!(pts[s] > 0)) pts[s] = 3;   // a build with none of it: its first three
    if (s === 'special') {           // the pairing: Max Mana enough for the sixth block
      const need = Math.ceil(((SPECIAL_BLOCKS - 5) - (w === 'staff' ? L : 1) / 20) * PTS.MANA_RUNG);
      if ((pts.mana || 0) < need) { pts.mana = need; none.mana = need; }
    }
    /* only the partner flips: the item's own work (its armour, its guard,
       its gem's status) stays, so the gap is the stat's alone */
    const kitOff = { ...kit, _off: s };
    const g = (k) => direct(character(w, L, pts, k, 'pts'), s) / direct(character(w, L, none, k, 'pts'), s) - 1;
    const gOn = g(kit), gOff = g(kitOff);
    rows.push({ s, w, L, sit, gOn, gOff, ratio: gOff / gOn });
  }
  return rows;
}

/* --why <weapon> <level> <build> [full|typical]: every stat's next 3 points, every situation */
if (ARGS.has('--why')) {
  const a = process.argv.slice(process.argv.indexOf('--why') + 1);
  const [w, L, kind, kk] = [a[0], Number(a[1]), a[2], a[3] || 'full'];
  const stat = kind.startsWith('lean-') ? kind.slice(5) : null;
  const pts = archetype(kind, L, 'pts');
  const { base, out } = marginals(w, L, pts, kitFor(kk, stat, w, L), 'pts', opponents(L, 'pts'));
  console.log(JSON.stringify(pts));
  console.log('stat        ' + SITS.map((x) => pad(x, 12)).join(''));
  console.log('base        ' + SITS.map((x) => pad(fmt(base[x], 2), 12)).join(''));
  for (const s of STATS) console.log(padR(NAME[s], 12) + SITS.map((x) => pad((out[s][x] * 100).toFixed(2), 12)).join(''));
  process.exit(0);
}

let pass = calOk;
if (!ONLY_TODAY) {
  const S = study('pts');
  results.best = S.bestNext; results.buildBest = S.buildBest; results.archetypes = S.arche;
  log('\n1. THE ARCHETYPES (the design: 6 points a level, a full kit) -- an at-level brute, and the duel against each weapon\'s balanced build');
  log('   weapon level build | brute: s to kill | its blows you survive | dungeon (stone): to clear, HP lost | duel vs sword / bow / staff (> 0 wins)');
  for (const a of S.arche) {
    log(`   ${padR(a.w, 5)} ${pad(a.L, 3)}  ${padR(a.kind, 4)} | ${pad(fmt(a.ttk), 6)} | ${pad(fmt(a.hitsSurvived, 0), 5)} | ${pad(fmt(a.bossT, 0), 5)} s, ${pad(fmt(a.bossDie * 100, 0), 4)} % of the bar | ${WEAPONS.map((o) => pad(fmt(a.duelVsBal[o], 2), 6)).join(' ')}`);
  }
  log('\n2. EVERY STAT\'S BEST NEXT POINT -- where 3 more points in it beat 3 in any other stat by the widest margin');
  log('   stat        | weapon level build (kit)        | situation      | its gain | ahead by | cases it wins');
  let allBest = true;
  for (const s of STATS) {
    const b = S.bestNext[s];
    if (!b) { allBest = false; log(`   ${padR(NAME[s], 11)} | NEVER the best next point  <-- FAIL`); continue; }
    log(`   ${padR(NAME[s], 11)} | ${padR(`${b.w} ${b.L} ${b.kind} (${b.kit})`, 31)} | ${padR(b.sit, 14)} | ${pad((b.gain * 100).toFixed(1) + ' %', 8)} | ${pad((b.lead * 100).toFixed(1) + ' %', 8)} | ${S.wins[s] || 0}`);
  }
  log(`   (${S.cases} cases have a real winner: 16 builds x 2 kits x 12 situations x 3 weapons x 3 levels)`);
  results.wins = S.wins;
  log('\n3. NO BUILD BEST EVERYWHERE -- builds within 5 % of the best in all twelve situations (none is the pass)');
  let noneEverywhere = true;
  for (const r of S.buildBest) {
    if (r.near.length) noneEverywhere = false;
    log(`   ${padR(r.w, 5)} ${pad(r.L, 3)}: ${r.near.length ? r.near.join(', ') + '  <-- FAIL' : 'none'}`);
  }
  const G = partnerGap(S.bestNext);
  results.partner = G;
  log('\n4. THE PARTNER -- each stat\'s own effect from its points (against none), without its partner, as a share of with it');
  log('   stat        | where (its best-pick case)      | with   | without | without / with (pass: 0.70 to 0.85)');
  let gapOk = true;
  for (const g of G) {
    if (!Number.isFinite(g.ratio)) { gapOk = false; log(`   ${padR(NAME[g.s], 11)} | no gain anywhere  <-- FAIL`); continue; }
    const ok = g.ratio >= 0.70 && g.ratio <= 0.85;
    if (!ok) gapOk = false;
    log(`   ${padR(NAME[g.s], 11)} | ${padR(`${g.w} ${g.L} ${g.sit}`, 31)} | ${pad((g.gOn * 100).toFixed(1) + '%', 6)} | ${pad((g.gOff * 100).toFixed(1) + '%', 7)} | ${g.ratio.toFixed(2)}${ok ? '' : '  <-- FAIL'}`);
  }
  results.pass = { calibration: calOk, everyStatBest: allBest, noBuildEverywhere: noneEverywhere, partnerGap: gapOk };
  pass = pass && allBest && noneEverywhere && gapOk;
}

/* ═══ 6. THE BOW'S AND THE STAFF'S DEFAULT RANGE: short against today ═══ */
if (!ONLY_TODAY) {
  const rows = [];
  for (const mode of ['today', 'design']) {
    RANGED_MODE = mode;
    const S = study('pts');
    const row = { mode, rangeWins: S.wins.range || 0, moveWins: S.wins.move || 0, duel: {}, grind: {} };
    for (const L of LEVELS) {
      const opp = opponents(L, 'pts');
      for (const w of ['bow', 'staff']) {
        const ch = character(w, L, archetype('bal', L, 'pts'), kitFor('full', null, w, L), 'pts');
        row.duel[w + L] = duel(ch, opp.sword);
        row.grind[w + L] = grind(ch, LANDS.dunes).score;
        row['reach' + w + L] = ch.reach;
      }
    }
    rows.push(row);
  }
  RANGED_MODE = 'design';
  results.ranged = rows;
  const [T, Dn] = rows;
  log(`\n6. THE BOW'S AND THE STAFF'S DEFAULT RANGE -- today's ${TODAY_RANGED} px (Range to +${Math.round(PROG3.ATK.range.max * 100)} %) against the design's ${PTS.RANGED_BASE} px (Range to +${Math.round(PTS.RANGED_RANGE_MAX * 100)} %)`);
  log('   (a balanced build with no Range points, full kit; a shot stops at the screen, about 500 px; at-level skeletons die before they reach you either way)');
  log('   weapon level | reach px today -> design | duel vs a balanced sword today -> design | skeletons an hour today -> design');
  for (const L of LEVELS) for (const w of ['bow', 'staff']) {
    log(`   ${padR(w, 5)} ${pad(L, 3)}  | ${pad(fmt(T['reach' + w + L], 0), 6)} -> ${pad(fmt(Dn['reach' + w + L], 0), 4)}      | ${pad(fmt(T.duel[w + L], 2), 6)} -> ${pad(fmt(Dn.duel[w + L], 2), 5)}                        | ${pad(fmt(T.grind[w + L], 0), 5)} -> ${pad(fmt(Dn.grind[w + L], 0), 5)}`);
  }
  const reachAt = (n) => PTS.RANGED_BASE * (1 + PTS.RANGED_RANGE_MAX * prog3Curve(n, PROG3.ATK.range.k));
  log(`   Range points -> reach (design): 0: ${fmt(reachAt(0), 0)}, 5: ${fmt(reachAt(5), 0)}, 10: ${fmt(reachAt(10), 0)}, 20: ${fmt(reachAt(20), 0)}, 40: ${fmt(reachAt(40), 0)}, 82 (a level-40 build leaning 35 % on it): ${fmt(reachAt(82), 0)}`);
  log(`   cases Range wins: today ${T.rangeWins}, design ${Dn.rangeWins}`);
}

/* today's rule, for the spec's (d): which stats are never the best next point now */
{
  const T = study('today');
  const never = STATS.filter((s) => !T.bestNext[s]);
  results.today = { never, buildBest: T.buildBest };
  log(`\n5. TODAY (3 lane + 3 character points, no partners, Elemental flat and gem-bound, ladders of 20) for comparison`);
  log(`   never the best next point anywhere: ${never.length ? never.map((s) => NAME[s]).join(', ') : 'none'}`);
  log(`   a build within 5 % of the best in all twelve situations: ${T.buildBest.filter((r) => r.near.length).map((r) => `${r.w} ${r.L} (${r.near.join(', ')})`).join('; ') || 'none'}`);
}

results.ok = pass;
if (JSON_OUT) console.log(JSON.stringify(results, null, 1));
else log(`\n${pass ? 'PASS' : 'FAIL'} -- ${ONLY_TODAY ? 'calibration only (--today)' : 'every stat the best next point somewhere; no build best everywhere; partners 15 to 30 % under; the model on the worker\'s roll'}`);
process.exit(pass ? 0 : 1);

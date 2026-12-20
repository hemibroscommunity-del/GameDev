/* THE POINTS WINDOW'S SCENE IS THE WORKER'S FIGHT (v2.3.2979).
 *
 * Owner: "Make it so the preview of the combat skills stat allocation
 * confirmation window shows real simulation of the hits against a slime
 * monster."  The scene is driven by src/ui/mobile/sheet/statSim.js, a client
 * prediction -- and a prediction is only worth showing if it is the number the
 * worker would actually roll.  So this suite holds it to the worker's OWN code,
 * not to restated expectations:
 *
 *   1. THE SLIME   sceneSlime() against _makeZoneMonster for the meadow.
 *   2. THE ROLL    rollHit against _computeAttackDamage, dice for dice --
 *                  Math.random is rigged to the same two draws for both, over
 *                  a grid of builds (skill, Power, Luck, Special, grade, tier,
 *                  hardness, volatile, the flame amulet) and a grid of dice
 *                  that covers both ends of every band and both sides of the
 *                  crit roll.
 *   3. THE WIRE    landedDmg against _handleMonsterDamage end to end, for the
 *                  two specials it post-processes (the volley arrow's
 *                  part:3, the big bolt's orbs:3).
 *   4. ON YOU      takenOf / burstOf against _applyDamage.
 *   5. TIMING      the throw, burst and stamina constants statSim borrows,
 *                  read from the worker's tables or measured off its regen
 *                  tick -- they have no client copy anywhere else.
 *   6. THE SCENE   the properties the window leans on: the same dice give the
 *                  same scene, the live character is never written, the two
 *                  halves fight the same job.
 */
import { GameRoom } from '../src/index.js';
/* v2.3.6985 (card PTS PR 6): the page has learnt the partners (src/data/partners.js,
   behind caps.partners, which this worker says): its mirrors read them too, so
   the suite holds both at the partners' numbers (the line that held every stat
   at full strength, card PTS PR 4, is gone). */
import { setPartnersEnabled as setPagePartners, setPartnerWorld as setPagePartnerWorld } from '../../src/data/partners.js';
import '../../src/data/partnerRung.js';   /* Power's rung, as the game loads it */
setPagePartners(true);
import { STAFF_BOLT, BOW_VOLLEY_WORTH } from '../src/combat.js';
import { ZONES as SERVER_ZONES, BLOCK_STAMINA_COST } from '../src/data.js';
import { SLIME_BURST, TELEGRAPH, BASIC_WINDUP } from '../src/telegraph.js';
import { applyElementStatus, tickElementStatuses, elemAttackStat, ELEM_UP } from '../src/elemental.js';
import {
  setProg3Enabled, setProg3XEnabled, setProg3ElemEnabled, setProg3SharedEnabled,
  setProg3RelEnabled, setMilestonesRetired,
  setLuckSizeEnabled, setManaRungEnabled, prog3ManaPointWeight, /* v2.3.6984: the page's six-points caps */
} from '../../src/data/prog3.js';
import { setGearQEnabled, recalcDerived, STAFF_BIG_BOLT_BAND, toDisplayDamage } from '../../src/data/gameSystems.js';
import { setBlockScaleEnabled } from '../../src/data/abilities.js';
import { setOneFormulaEnabled } from '../../src/data/oneFormula.js'; /* v2.3.3260 */
import { BOW_VOLLEY } from '../../src/game/bowVolley.js';
import {
  sceneSlime, offenseOf, rollHit, landedDmg, takenOf, burstOf, simulateStatScene, prepareStatScene, slimeDamagePreview,
  DIRECT_ELEMENT_MULT, SLIME_THROW, SLIME_SWING, SERVER_TICK_MS, BLUE_BURST, GUARD, SIM_STATS, sceneDie, hitsToDown, killStats, dotOf, thornOf,
  guardHoldMs, walkPxPerSec, specialsOnABar, slimeSwingBlockCost /* v2.3.6987 */,
} from '../../src/ui/mobile/sheet/statSim.js';
import { rpgBlockSize } from '../../src/data/abilities.js';
import { setBlockByHitEnabled, setStamBlockEnabled } from '../../src/data/blockByHit.js';   /* v2.3.6987; v2.3.6988 */
import { getAmuletBonus } from '../../src/data/items.js';
import { withPoints, previewStatPoint, pooled, poolShown } from '../../src/ui/mobile/sheet/statPreview.js';   /* v2.3.3050: + the window's pool rows */

const mockState = {
  storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
  getWebSockets: () => [],
  acceptWebSocket: () => {},
};
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

/* The client's flags as a CURRENT worker sets them (join.js caps) -- the
   roll being checked is the one the live game predicts. */
setProg3Enabled(true); setProg3XEnabled(true); setProg3ElemEnabled(true);
setProg3SharedEnabled(true); setProg3RelEnabled(true); setMilestonesRetired(true);
setLuckSizeEnabled(true); setManaRungEnabled(true);   /* v2.3.6984: caps.luckSize, caps.manaRung (ptsnumbers.js) */
setGearQEnabled(true); setBlockScaleEnabled(true);
/* v2.3.3260: the worker below runs the one formula (oneformula.js), so the
   page's copy predicts with it, as wsClient sets it from caps.oneformula */
setOneFormulaEnabled(true);

const room = new GameRoom(mockState, mockEnv);
const origRandom = Math.random;
const rig = (seq) => { let n = 0; Math.random = () => seq[Math.min(n++, seq.length - 1)]; };
const unrig = () => { Math.random = origRandom; };

/* One character object serves BOTH sides: the worker reads ps.prog3 / weapon /
   amulet exactly where the client reads rpg.prog3 / weapon / amulet. */
function makeChar(over) {
  const c = {
    activeSlot: 'melee', power: 0, agility: 0, mind: 0, vitality: 0, endurance: 0,
    weapon: { type: 'greatsword', tierMult: 1.12, gearBase: 'copper', quality: 'normal', element1: null, hardness: 0 },
    rangedWeapon: { type: 'bow', tierMult: 1.0, gearBase: 'ww_pine', quality: 'normal', element1: null, hardness: 0 },
    staffWeapon: { type: 'staff', tierMult: 1.0, gearBase: 'ww_pine', quality: 'normal', element1: null, hardness: 0 },
    prog3: { sk: { sword: { level: 8, xp: 0 }, bow: { level: 6, xp: 0 }, staff: { level: 4, xp: 0 } }, atk: {}, alloc: {}, pool: 0 },
    hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, mana: 100, maxMana: 100,
  };
  const out = Object.assign(c, over || {});
  recalcDerived(out);
  return out;
}

/* ── 1. THE SLIME ─────────────────────────────────────────────────────── */
const slime = sceneSlime();
{
  const z = SERVER_ZONES.meadow;
  /* y = 0 is the zone's entrance, where the depth lerp sits at the band
     floor (and the entrance ramp only pulls it lower, clamped at 1). */
  const m = room._makeZoneMonster('meadow', z, z.spawns[0], 'sim-1', 100, 0);
  check('the scene\'s slime is the meadow\'s: same archetype', slime.arch === m.arch, { scene: slime.arch, worker: m.arch });
  check('...same level', slime.level === m.level, { scene: slime.level, worker: m.level });
  check('...same max HP', slime.hp === m.maxHp, { scene: slime.hp, worker: m.maxHp });
  check('...same damage per ball', slime.dmg === m.dmg, { scene: slime.dmg, worker: m.dmg });
}

/* ── 2. THE ROLL ──────────────────────────────────────────────────────── */
const BUILDS = [
  { label: 'fresh greatsword', slot: 'melee', c: () => makeChar() },
  { label: 'greatsword, Power/Luck/Special, rare, hardened', slot: 'melee', c: () => makeChar({
    weapon: { type: 'greatsword', tierMult: 1.25, gearBase: 'iron', quality: 'rare', element1: null, hardness: 2 },
    prog3: { sk: { sword: { level: 22, xp: 0 }, bow: { level: 1, xp: 0 }, staff: { level: 1, xp: 0 } },
      atk: { sword: { dmg: 5, luck: 10, special: 3 } }, alloc: {}, pool: 0 } }) },
  { label: 'sword (not great), volatile', slot: 'melee', c: () => makeChar({
    weapon: { type: 'sword', tierMult: 1.4, gearBase: 'steel', quality: 'elite', element1: 'storm', hardness: 0, isVolatile: true },
    prog3: { sk: { sword: { level: 40, xp: 0 }, bow: { level: 1, xp: 0 }, staff: { level: 1, xp: 0 } },
      atk: { sword: { dmg: 30, luck: 60 } }, alloc: {}, pool: 0 } }) },
  { label: 'bow, elite, Luck', slot: 'ranged', c: () => makeChar({
    activeSlot: 'ranged',
    rangedWeapon: { type: 'bow', tierMult: 1.25, gearBase: 'ww_oak', quality: 'elite', element1: null, hardness: 1 },
    prog3: { sk: { sword: { level: 1, xp: 0 }, bow: { level: 30, xp: 0 }, staff: { level: 1, xp: 0 } },
      atk: { bow: { dmg: 12, luck: 25, special: 8 } }, alloc: {}, pool: 0 } }) },
  { label: 'flame staff, mythic flame amulet, godly', slot: 'staff', c: () => makeChar({
    activeSlot: 'staff',
    staffWeapon: { type: 'staff', tierMult: 1.12, gearBase: 'ww_oak', quality: 'godly', element1: 'flame', hardness: 0, isVolatile: true },
    amulet: { tier: 'mythic', gem: 'flame' },
    prog3: { sk: { sword: { level: 1, xp: 0 }, bow: { level: 1, xp: 0 }, staff: { level: 50, xp: 0 } },
      atk: { staff: { dmg: 20, luck: 40, special: 10, elem: 9 } }, alloc: {}, pool: 0 } }) },
];
const VAR_DICE = [0, 0.13, 0.5, 0.87, 0.999999];
const CRIT_DICE = [0, 0.02, 0.2, 0.5, 0.999];
const SLOT_WPN = { melee: 'weapon', ranged: 'rangedWeapon', staff: 'staffWeapon' };
for (const b of BUILDS) {
  let n = 0, bad = null, crits = 0;
  for (const special of [false, true]) {
    for (const uV of VAR_DICE) {
      for (const uC of CRIT_DICE) {
        const ch = b.c();
        const off = offenseOf(ch, ch[SLOT_WPN[b.slot]], slime);
        rig([uV, uC]);
        const srv = room._computeAttackDamage(ch, b.slot, special, { targetLevel: slime.level });
        unrig();
        const cli = rollHit(off, uV, uC, special);
        n++;
        if (srv.isCrit) crits++;
        if (srv.dmg !== cli.dmg || srv.isCrit !== cli.isCrit) { bad = bad || { special, uV, uC, worker: srv, scene: cli }; }
      }
    }
  }
  check(`the scene's roll IS the worker's (${b.label}): ${n} rigged rolls agree`, !bad, bad);
  check(`...and the grid reached both sides of the crit roll (${b.label})`, crits > 0 && crits < n, { crits, n });
}
/* The big bolt draws from its own band; the anchor keeps the staff's. */
{
  const b = BUILDS[4];
  let bad = null;
  for (const uV of VAR_DICE) for (const uC of CRIT_DICE) {
    const ch = b.c();
    const off = offenseOf(ch, ch.staffWeapon, slime);
    rig([uV, uC]);
    const srv = room._computeAttackDamage(ch, 'staff', true, { targetLevel: slime.level, band: STAFF_BOLT.BAND });
    unrig();
    const cli = rollHit(off, uV, uC, true, STAFF_BIG_BOLT_BAND);
    if (srv.dmg !== cli.dmg || srv.isCrit !== cli.isCrit) bad = bad || { uV, uC, worker: srv, scene: cli };
  }
  check('the big bolt\'s roll (its own band, the staff\'s anchor) matches the worker', !bad, bad);
  check('...and the client\'s bolt band is the worker\'s STAFF_BOLT.BAND',
    STAFF_BIG_BOLT_BAND[0] === STAFF_BOLT.BAND[0] && STAFF_BIG_BOLT_BAND[1] === STAFF_BOLT.BAND[1], { STAFF_BIG_BOLT_BAND, BAND: STAFF_BOLT.BAND });
}

/* ── 3. THE WIRE ──────────────────────────────────────────────────────── */
{
  check('the volley\'s WORTH is the worker\'s', BOW_VOLLEY.WORTH === BOW_VOLLEY_WORTH, { client: BOW_VOLLEY.WORTH, worker: BOW_VOLLEY_WORTH });
  const sid = 'sim-wire';
  const caps = { weaponshard: 1, elemup: true, bigorb: true, bowvolley: true };
  check('the neutral direct-hit multiplier matches the worker', DIRECT_ELEMENT_MULT === ELEM_UP.DIRECT);
  const hitOnce = (ch, payload, dice) => {
    room.playerState[sid] = Object.assign(ch, { z: 'meadow', x: 500, y: 500, id: sid });
    const m = { id: 'sim-m', arch: 'fodder', level: slime.level, hp: 1e6, maxHp: 1e6, dmg: 10, alive: true, x: 520, y: 500, spawnX: 520, spawnY: 500, statuses: null };
    room.monsters.meadow = [m];
    room.eventBuffer = [];
    /* v2.3.3334: a special is paid for first, as the phone's swipe pays it (hitproof.js) */
    if (payload.special) room._pveSpecialPaid(room.playerState[sid], Date.now());
    rig(dice);
    room._handleMonsterDamage({ id: sid }, Object.assign({ monsterId: m.id, zone: 'meadow' }, payload));
    unrig();
    const ev = room.eventBuffer.find((e) => e.type === 'monster_hit' && e.payload && e.payload.monsterId === m.id);
    return ev ? ev.payload.dmg : null;
  };
  let badArrow = null, badBolt = null, badPlain = null;
  for (const uV of [0, 0.5, 0.999999]) for (const uC of [0, 0.999]) {
    const bow = BUILDS[3].c();
    const offB = offenseOf(bow, bow.rangedWeapon, slime, caps);
    const gotArrow = hitOnce(bow, { slot: 'ranged', special: true, part: 3 }, [uV, uC]);
    const wantArrow = landedDmg(rollHit(offB, uV, uC, true), 1, 3);
    if (gotArrow !== wantArrow) badArrow = badArrow || { uV, uC, worker: gotArrow, scene: wantArrow };

    const st = BUILDS[4].c();
    const offS = offenseOf(st, st.staffWeapon, slime, caps);
    const gotBolt = hitOnce(st, { slot: 'staff', special: true, orbs: 3 }, [uV, uC]);
    const wantBolt = landedDmg(rollHit(offS, uV, uC, true, STAFF_BIG_BOLT_BAND), 3, 1);
    if (gotBolt !== wantBolt) badBolt = badBolt || { uV, uC, worker: gotBolt, scene: wantBolt };

    const gs = BUILDS[1].c();
    const offG = offenseOf(gs, gs.weapon, slime, caps);
    const gotPlain = hitOnce(gs, { slot: 'melee', special: false }, [uV, uC]);
    const wantPlain = landedDmg(rollHit(offG, uV, uC, false), 1, 1);
    if (gotPlain !== wantPlain) badPlain = badPlain || { uV, uC, worker: gotPlain, scene: wantPlain };
  }
  check('an ordinary swing lands what the scene prints (end to end through monster_damage)', !badPlain, badPlain);
  check('a volley arrow (part: 3) lands what the scene prints', !badArrow, badArrow);
  check('the big bolt (orbs: 3) lands what the scene prints', !badBolt, badBolt);
  /* The volley lands on a single slime. Its first impact shoves, and
     projectiles.js marks the other two noKb. */
  for (let shot = 0; shot < 3; shot++) {
    const bow = BUILDS[3].c();
    Object.assign(bow.rangedWeapon, { element1: 'flame', shardLand: 'ember' });
    const off = offenseOf(bow, bow.rangedWeapon, slime, caps);
    const got = hitOnce(bow, { slot: 'ranged', special: true, part: 3, noKb: shot > 0 }, [0.5, 0.999]);
    const want = landedDmg(rollHit(off, 0.5, 0.999, true), 1, 3, shot);
    check(`a shard bow's volley arrow ${shot + 1} lands what the scene prints`, got === want, { worker: got, scene: want });
  }
  const hero = makeChar();
  Object.assign(hero.weapon, { element1: 'flame', shardLand: 'ember' });
  const firstHit = (flags) => prepareStatScene(hero, 'dmg', 'sword', 1, hero.weapon, false, flags)
    .play(42)[0].beats.find((b) => b.k === 'hit').raw;
  const oldHit = firstHit({ elemup: true });
  check('a scene without either capability keeps the original swing',
    firstHit({ weaponshard: 1, elemup: false }) === oldHit && firstHit({}) === oldHit);
  check('a shard sword gets the neutral bonus in the actual scene',
    firstHit(caps) === Math.max(oldHit + 1, Math.round(oldHit * ELEM_UP.DIRECT)));
  check('even a one-point direct hit earns the minimum bonus', landedDmg({ dmg: 1, direct: true }, 1, 1) === 2);
  delete room.playerState[sid];
  room.monsters.meadow = [];
}

/* ── 4. THE SLIME ON YOU ──────────────────────────────────────────────── */
{
  const DEF_BUILDS = [
    { label: 'no points, no armour', alloc: {} },
    { label: 'Defense 4', alloc: { def: 4 } },
    { label: 'Defense 20 + Dodge 20 (the combined floor binds)', alloc: { def: 20, dodge: 20 } },
    { label: 'Defense 3, iron chest + legs', alloc: { def: 3 },
      armor: { tierMult: 2, quality: 'normal' }, legsArmor: { tierMult: 2, quality: 'normal' } },
  ];
  for (const d of DEF_BUILDS) {
    const ch = makeChar({
      prog3: { sk: { sword: { level: 8, xp: 0 }, bow: { level: 6, xp: 0 }, staff: { level: 4, xp: 0 } }, atk: {}, alloc: d.alloc, pool: 0 },
      armor: d.armor || null, legsArmor: d.legsArmor || null,
    });
    const tk = takenOf(ch, slime);
    ch.hp = ch.maxHp;
    rig([0.999999]);   /* never dodged: the cut is what is under test */
    const res = room._applyDamage(ch, slime.dmg, false, { attackerLevel: slime.level });
    unrig();
    check(`a slime ball lands for what the scene says (${d.label})`, res.dmgTaken === tk.dmg, { worker: res.dmgTaken, scene: tk.dmg });
    check(`...and dodges at the worker's own chance (${d.label})`,
      Math.abs(tk.dodge - room._prog3DodgePct(ch, slime.level)) < 1e-12, { worker: room._prog3DodgePct(ch, slime.level), scene: tk.dodge });
    /* v2.3.7242: the compact DEF readout quotes a landed hit. Compare
       both ends of a staged batch with the worker, including armour. */
    const before = JSON.stringify(ch);
    const [now, after] = slimeDamagePreview(ch, 3);
    const planned = withPoints(ch, 'def', null, 3);
    recalcDerived(planned);
    planned.hp = planned.maxHp;
    rig([0.999999]);
    const hit = room._applyDamage(planned, slime.dmg, false, { attackerLevel: slime.level });
    unrig();
    check(`the Points demo and worker land the same hit before and after +3 DEF (${d.label})`,
      now === toDisplayDamage(res.dmgTaken) && after === toDisplayDamage(hit.dmgTaken) && JSON.stringify(ch) === before,
      { now, after, beforeHit: res.dmgTaken, afterHit: hit.dmgTaken });
    const down = hitsToDown(ch, slime);
    check(`...and "hits to drop you" is the pool over the hit (${d.label})`,
      Math.abs(down - Math.ceil(ch.maxHp / tk.dmg) / (1 - tk.dodge)) < 1e-9, { down });
  }
  /* the blue slime's burst: elemental, so Resist alone cuts it */
  for (const eres of [0, 3, 15]) {
    const ch = makeChar({ prog3: { sk: { sword: { level: 8, xp: 0 }, bow: { level: 6, xp: 0 }, staff: { level: 4, xp: 0 } }, atk: {}, alloc: { eres, def: 10, dodge: 10 }, pool: 0 } });
    /* v2.3.3260: the flat amount x the one formula's hit multiplier at the
       blue slime's level, as telegraph.js lands it */
    const raw = Math.min(Math.ceil(SLIME_BURST.DMG * room._monsterHitK(SERVER_ZONES.verdant.level[0])), Math.max(1, Math.floor(ch.maxHp * TELEGRAPH.MAX_HIT_PCT)));
    ch.hp = ch.maxHp;
    rig([0]);   /* a would-be dodge -- an elemental hit cannot be dodged */
    const res = room._applyDamage(ch, raw, false, { elemental: true, attackerLevel: SERVER_ZONES.verdant.level[0] });
    unrig();
    check(`the blue slime's burst lands for what the scene says (Resist ${eres}, with Defense and Dodge that must NOT count)`,
      res.dmgTaken === burstOf(ch) && !res.dodged, { worker: res.dmgTaken, scene: burstOf(ch) });
  }
}

/* ── 4b. THE ELEMENT A HIT LEAVES ─────────────────────────────────────── */
{
  /* The burn ticks for what the worker's own status machine ticks it for,
     off the power the worker's own resolver snapshots -- at 0, 4 and 12
     points of Element. */
  for (const elem of [0, 4, 12]) {
    const ch = makeChar({
      weapon: { type: 'greatsword', tierMult: 1.12, quality: 'normal', element1: 'flame', hardness: 0 },
      prog3: { sk: { sword: { level: 8, xp: 0 }, bow: { level: 6, xp: 0 }, staff: { level: 4, xp: 0 } }, atk: { sword: { elem } }, alloc: {}, pool: 0 },
    });
    const off = offenseOf(ch, ch.weapon, slime);
    const m = { hp: 1e6, maxHp: 1e6, level: slime.level, statuses: null };
    const t0 = 1000000;
    applyElementStatus(m, 'flame', 'p', elemAttackStat(ch, 'power', 'sword', slime.level), t0, 1);
    const ev = tickElementStatuses(m, 0.5, t0 + 500);
    const tick = ev[0] && ev[0].dmg;
    check(`a burn tick is the worker's (Element ${elem})`, !!dotOf(off) && dotOf(off).raw === tick, { scene: dotOf(off), worker: tick });
  }
  /* ...and it ticks as OFTEN as the worker's.  "Every 0.5s" is checked on the
     22ms heartbeat and re-stamped to the tick that fired, so a burn really
     ticks every 506ms and a root every 1012 -- a lone 4s burn 7 times, not
     the 8 the first cut drew (reviewer-found).  MEASURED: the worker's own
     tickElementStatuses on its own clock, from five different phases. */
  for (const [el, sid] of [['flame', 'burn'], ['venom', 'root']]) {
    const ch = makeChar({ weapon: { type: 'greatsword', tierMult: 1.12, quality: 'normal', element1: el, hardness: 0 } });
    const d = dotOf(offenseOf(ch, ch.weapon, slime));
    /* fightPass/killStats: a tick at hit + k x tickMs while it is <= until */
    const sceneTicks = d ? Math.floor(d.durMs / d.tickMs) : -1;
    const counts = new Set(), gaps = new Set();
    for (const phase of [1, 6, 11, 17, 22]) {
      const m = { hp: 1e6, maxHp: 1e6, level: slime.level, statuses: null };
      const t0 = 3000000;
      applyElementStatus(m, el, 'p', 0, t0, 1);
      let n = 0, last = null;
      for (let t = t0 + phase; m.statuses && m.statuses[sid] && t < t0 + 20000; t += room.TICK_RATE) {
        if (tickElementStatuses(m, room.TICK_RATE / 1000, t).length) { n++; if (last != null) gaps.add(t - last); last = t; }
      }
      counts.add(n);
    }
    check(`a lone ${sid} ticks as often as the worker's: ${sceneTicks} times, every ${d && d.tickMs}ms`,
      !!d && counts.size === 1 && counts.has(sceneTicks) && gaps.size === 1 && gaps.has(d.tickMs),
      { worker: { ticks: [...counts], every: [...gaps] }, scene: d && { ticks: sceneTicks, every: d.tickMs } });
  }
  /* Flora's thorn answers the slime's attacks off the same snapshot. */
  const fl = makeChar({
    weapon: { type: 'greatsword', tierMult: 1.12, quality: 'normal', element1: 'flora', hardness: 0 },
    prog3: { sk: { sword: { level: 8, xp: 0 }, bow: { level: 6, xp: 0 }, staff: { level: 4, xp: 0 } }, atk: { sword: { elem: 6 } }, alloc: {}, pool: 0 },
  });
  const offF = offenseOf(fl, fl.weapon, slime);
  check('a thorn recoil is priced off the worker\'s own snapshot (4 + power x 0.25)',
    thornOf(offF) === Math.round(4 + elemAttackStat(fl, 'power', 'sword', slime.level) * 0.25),
    { scene: thornOf(offF), power: elemAttackStat(fl, 'power', 'sword', slime.level) });
  /* v2.3.2979: the attack the thorn answers is the one this hero meets --
     a SWING at a sword (you stand inside its reach, where it never throws),
     a ball at a bow (index.js: the throw band starts past the melee ring) */
  const scF = simulateStatScene(fl, 'elem', 'sword', 5, fl.weapon, false, { bowvolley: true, bigorb: true }, 99);
  check('flora, sword: the slime SWINGS at arm\'s length (no ball), and the thorn answers it',
    scF.passes[0].beats.some((b) => b.k === 'swing') && !scF.passes[0].beats.some((b) => b.k === 'throw') && scF.passes[0].beats.some((b) => b.k === 'recoil'),
    scF.passes[0].beats.map((b) => b.k));
  /* v2.3.2987: a fight the slime answers is one your Dodge can roll out of,
     so the window takes the roll's frames for it (StatDemo, prep.rolls) */
  check('...and it is a fight he can roll in (rolls: true)', scF.rolls === true, { rolls: scF.rolls });
  /* a fresh bow (skill 1): a stronger one can put the slime down in three
     arrows before its first ball lands, and then nothing is thrown at all */
  const flB = makeChar({
    rangedWeapon: { type: 'bow', tierMult: 1.0, quality: 'normal', element1: 'flora', hardness: 0 },
    prog3: { sk: { sword: { level: 8, xp: 0 }, bow: { level: 1, xp: 0 }, staff: { level: 4, xp: 0 } }, atk: { bow: { elem: 6 } }, alloc: {}, pool: 0 },
  });
  const scFB = simulateStatScene(flB, 'elem', 'bow', 5, flB.rangedWeapon, false, { bowvolley: true, bigorb: true }, 99);
  check('flora, bow: the slime THROWS (you stand off), and the thorn answers it',
    scFB.passes[0].beats.some((b) => b.k === 'throw') && !scFB.passes[0].beats.some((b) => b.k === 'swing') && scFB.passes[0].beats.some((b) => b.k === 'recoil'),
    scFB.passes[0].beats.map((b) => b.k));
  const kF0 = killStats(offF, slime, { attacks: true });
  const fl5 = withPoints(fl, 'elem', 'sword', 10);
  const kF1 = killStats(offenseOf(fl5, fl5.weapon, slime), slime, { attacks: true });
  check('flora: the verdict counts the thorn, so Element moves it', kF1.hits <= kF0.hits && kF1.secs <= kF0.secs && (kF1.hits < kF0.hits || kF1.secs < kF0.secs),
    { now: kF0, after: kF1 });
}

/* ── 5. TIMING AND COSTS THE SCENE BORROWS ────────────────────────────── */
{
  const rc = room.MONSTER_RANGED_BY_ARCH.fodder;
  check('the slime\'s throw cooldown is the worker\'s', SLIME_THROW.CD_MS === rc.cd, { scene: SLIME_THROW.CD_MS, worker: rc.cd });
  check('...its melee swing\'s cooldown', SLIME_SWING.CD_MS === room.MONSTER_ATTACK_CD, { scene: SLIME_SWING.CD_MS, worker: room.MONSTER_ATTACK_CD });
  check('...and the swing\'s wind-up (fodder)', SLIME_SWING.WINDUP_MS === BASIC_WINDUP.MS.fodder, { scene: SLIME_SWING.WINDUP_MS, worker: BASIC_WINDUP.MS.fodder });
  check('the scene ticks statuses on the worker\'s heartbeat', SERVER_TICK_MS === room.TICK_RATE, { scene: SERVER_TICK_MS, worker: room.TICK_RATE });
  check('...its ball\'s flight', SLIME_THROW.FLIGHT_MS === rc.travelMs, { scene: SLIME_THROW.FLIGHT_MS, worker: rc.travelMs });
  check('...and the arm going back before it', SLIME_THROW.WINDUP_MS === BASIC_WINDUP.THROW_MS, { scene: SLIME_THROW.WINDUP_MS, worker: BASIC_WINDUP.THROW_MS });
  check('the burst\'s damage, cap and swell are the worker\'s',
    BLUE_BURST.DMG === SLIME_BURST.DMG && BLUE_BURST.MAX_HIT_PCT === TELEGRAPH.MAX_HIT_PCT && BLUE_BURST.SWELL_MS === SLIME_BURST.SWELL_MS,
    { scene: BLUE_BURST, worker: { DMG: SLIME_BURST.DMG, MAX: TELEGRAPH.MAX_HIT_PCT, SWELL: SLIME_BURST.SWELL_MS } });
  /* A ball that meets a raised shield: MEASURED off the worker's own in-flight
     ball, not pinned to a constant -- the first cut of this suite pinned
     GUARD.BLOCK_COST to BLOCK_STAMINA_COST and so agreed, wrongly, that a
     blocked ball cost 10.  It costs nothing: BLOCK_STAMINA_COST is charged on a
     blocked melee swing, and the ball's own branch drains no stamina. */
  {
    const sidB = 'sim-guard';
    const chB = makeChar();
    room.playerState[sidB] = Object.assign(chB, { z: 'meadow', x: 600, y: 600, id: sidB, blocking: true, ba: 0 /* v2.3.4605: facing the thrower, as a phone's shield says */, stamina: 50 });
    const mB = { id: 'sim-thrower', arch: 'fodder', level: slime.level, hp: 58, maxHp: 58, dmg: slime.dmg, alive: true,
      x: 760, y: 600, spawnX: 760, spawnY: 600, atkCd: Date.now() + 1e6,
      _projImpactAt: Date.now() - 1, _projTargetId: sidB, _projTx: 600, _projTy: 600, _projFromX: 760, _projFromY: 600 };
    room.monsters.meadow = [mB];
    room.eventBuffer = [];
    room._tickMonsters();
    const ev = room.eventBuffer.find((e) => e.type === 'monster_attack' && e.payload && e.payload.targetId === sidB);
    check('a slime ball caught on a raised shield is a block (guard: the worker resolved it)',
      !!(ev && ev.payload.blocked), ev && ev.payload);
    check('...and costs no stamina -- only holding the shield does (the scene charges no more)',
      chB.stamina === 50 && !(ev && ev.payload.staminaDrain), { stamina: chB.stamina, drain: ev && ev.payload.staminaDrain });
    check('...while a blocked melee SWING is what BLOCK_STAMINA_COST prices (not the scene\'s ball)', BLOCK_STAMINA_COST > 0, BLOCK_STAMINA_COST);
    delete room.playerState[sidB];
    room.monsters.meadow = [];
  }
  /* ...and the SWING a slime throws at a hero inside its reach, measured the
     same way: the worker's own resolution of a swing on a raised shield
     (blockStartT 0, so no parry window). */
  {
    const sidS = 'sim-guard-swing';
    const swingOnce = () => {
      const chS = makeChar();
      room.playerState[sidS] = Object.assign(chS, { z: 'meadow', x: 600, y: 600, id: sidS, blocking: true, ba: 0 /* v2.3.4605: facing it */, blockStartT: 0, stamina: 50 });
      const mS = { id: 'sim-swinger', arch: 'fodder', level: slime.level, hp: 58, maxHp: 58, dmg: slime.dmg, alive: true, x: 630, y: 600, spawnX: 630, spawnY: 600 };
      room.monsters.meadow = [mS];
      room.eventBuffer = [];
      room._resolveBasicSwingHit('meadow', mS, sidS, Date.now());
      const evS = room.eventBuffer.find((e) => e.type === 'monster_attack' && e.payload && e.payload.targetId === sidS);
      delete room.playerState[sidS];
      room.monsters.meadow = [];
      return { chS, evS };
    };
    /* v2.3.6987: the flat price is `blockbyhit: false`'s (and a page with no caps.blockByHit) */
    room._liveFlags = { blockbyhit: false };
    const { chS, evS } = swingOnce();
    check('a slime SWING caught on a raised shield is a block that costs SLIME_SWING.BLOCK_COST (the worker resolved it)',
      !!(evS && evS.payload.blocked) && 50 - chS.stamina === SLIME_SWING.BLOCK_COST && slimeSwingBlockCost(chS) === SLIME_SWING.BLOCK_COST,
      { stamina: chS.stamina, payload: evS && evS.payload, scene: SLIME_SWING.BLOCK_COST });
    /* v2.3.6987 (card PTS, part 9): priced by the hit, the scene's price for
       this character (level 8: the swing is a third of an ordinary hit) is the
       worker's */
    room._liveFlags = {};
    setBlockByHitEnabled(true);
    const on = swingOnce();
    const want = slimeSwingBlockCost(Object.assign(makeChar(), { level: room._prog3CharLevel(on.chS) }));
    check('`blockbyhit` on: the slime\'s blocked swing costs the scene\'s price, the worker\'s by the hit (and less than the flat 10 at level 8)',
      !!(on.evS && on.evS.payload.blocked) && 50 - on.chS.stamina === want && want < SLIME_SWING.BLOCK_COST && on.evS.payload.staminaDrain === want,
      { stamina: on.chS.stamina, want, payload: on.evS && on.evS.payload });
    /* v2.3.6988 (card PTS, part 10): and with Stamina's points, the Points
       window's price is still the worker's (caps.stamBlock): a level-1
       character (the swing is an ordinary hit's share) with 20 points */
    setStamBlockEnabled(true);
    const swingWith = () => {
      const chS = makeChar({ prog3: { sk: { sword: { level: 1, xp: 0 }, bow: { level: 1, xp: 0 }, staff: { level: 1, xp: 0 } }, atk: {}, alloc: { stam: 20 }, pool: 0 } });
      room.playerState[sidS] = Object.assign(chS, { z: 'meadow', x: 600, y: 600, id: sidS, blocking: true, ba: 0, blockStartT: 0, stamina: 50, shield: { gearBase: 'wood', name: 'Pine Shield', tierMult: 1 } });
      const mS = { id: 'sim-swinger', arch: 'fodder', level: slime.level, hp: 58, maxHp: 58, dmg: slime.dmg, alive: true, x: 630, y: 600, spawnX: 630, spawnY: 600 };
      room.monsters.meadow = [mS];
      room.eventBuffer = [];
      room._resolveBasicSwingHit('meadow', mS, sidS, Date.now());
      const ev = room.eventBuffer.find((e) => e.type === 'monster_attack' && e.payload && e.payload.targetId === sidS);
      delete room.playerState[sidS];
      room.monsters.meadow = [];
      return { chS, ev };
    };
    const st = swingWith();
    const want2 = slimeSwingBlockCost(Object.assign(makeChar(), { level: room._prog3CharLevel(st.chS), prog3: st.chS.prog3, shield: st.chS.shield }));
    check('`stamblock` on: 20 Stamina points on the scene\'s guard cost what the worker charges',
      !!(st.ev && st.ev.payload.blocked) && 50 - st.chS.stamina === want2 && st.ev.payload.staminaDrain === want2,
      { stamina: st.chS.stamina, want2, payload: st.ev && st.ev.payload });
    setStamBlockEnabled(false);
    setBlockByHitEnabled(false);
    room._liveFlags = { blockbyhit: false };
  }
  /* The guard verdict, on those numbers -- the long run over every phase of
     the regen tick (and of the swing), since neither lands at a fixed point
     after you raise the shield. */
  {
    const G = { maxStamina: 100 };
    check('the parry window the guard verdict starts after is the worker\'s', GUARD.PARRY_MS === room.PARRY_WINDOW_MS, { scene: GUARD.PARRY_MS, worker: room.PARRY_WINDOW_MS });
    /* balls: only the hold drains, 5 a tick, so the guard breaks on drain
       ceil(max/5), after a first tick that falls anywhere in the regen period */
    let first = 0; for (let a = 1; a <= 30; a++) first += a * room.TICK_RATE; first /= 30;
    const balls = first + (Math.ceil(100 / GUARD.HOLD_DRAIN) - 1) * GUARD.TICK_MS;
    check('against balls the guard holds ceil(max/5) regen ticks (100 stamina: ~12.9s)',
      Math.abs(guardHoldMs(G, true) - balls) < 1e-6, { scene: guardHoldMs(G, true), expect: balls });
    /* swings: DRIVEN THROUGH THE WORKER -- its own regen tick and its own swing
       resolution, in time order, at every phase the scene averages, until the
       worker itself drops the shield */
    const sidG = 'sim-guard-hold';
    const mG = { id: 'sim-hold-swinger', arch: 'fodder', level: slime.level, hp: 1e6, maxHp: 1e6, dmg: slime.dmg, alive: true, x: 630, y: 600, spawnX: 630, spawnY: 600 };
    room.monsters.meadow = [mG];
    let sum = 0, n = 0, stuck = 0;
    for (let a = 1; a <= 30; a++) {
      for (let b = 0; b < 30; b++) {
        const ch = makeChar();
        room.playerState[sidG] = Object.assign(ch, { z: 'meadow', x: 600, y: 600, id: sidG, blocking: true, ba: 0 /* v2.3.4605 */, blockStartT: 0, maxStamina: 100, stamina: 100, lastDamageAt: Date.now() });
        let tick = a * room.TICK_RATE, sw = room.PARRY_WINDOW_MS + b * (room.MONSTER_ATTACK_CD / 30), broke = -1;
        for (let i = 0; i < 400 && broke < 0; i++) {
          if (sw < tick) { room._resolveBasicSwingHit('meadow', mG, sidG, Date.now()); sw += room.MONSTER_ATTACK_CD; }
          else { room._tickPlayerRegen(); if (!ch.blocking) broke = tick; tick += GUARD.TICK_MS; }
        }
        room.eventBuffer = [];
        if (broke < 0) stuck++;
        sum += broke; n++;
      }
    }
    delete room.playerState[sidG];
    room.monsters.meadow = [];
    const worker = sum / n;
    check('against swings the guard holds what the WORKER holds it for (its own regen tick and swing, all 900 phases; ~7.2s on 100)',
      !stuck && Math.abs(guardHoldMs(G, false) - worker) < 1e-6, { scene: guardHoldMs(G, false), worker, stuck });
    check('...and against swings it breaks well before it does against balls', guardHoldMs(G, false) < guardHoldMs(G, true) - 4000,
      { swings: guardHoldMs(G, false), balls: guardHoldMs(G, true) });
    /* stamina counts in fives (every cost here is a multiple of 5): one more
       never shortens the hold, five more always lengthen it */
    let mono = true;
    for (let m = 90; m <= 140; m++) {
      for (const r of [true, false]) {
        const h0 = guardHoldMs({ maxStamina: m }, r);
        if (!(guardHoldMs({ maxStamina: m + 1 }, r) >= h0 && guardHoldMs({ maxStamina: m + 5 }, r) > h0)) mono = false;
      }
    }
    check('more stamina never shortens the guard, and five more always lengthen it', mono);
    /* v2.3.6987 (card PTS, part 9): priced by the hit, the scene's guard is
       still what the worker holds it for -- its own regen tick and its own
       swing resolution, at every phase -- for this character's level */
    room._liveFlags = {};
    setBlockByHitEnabled(true);
    room.monsters.meadow = [mG];
    let sumOn = 0, nOn = 0, stuckOn = 0, lvOn = 1;
    for (let a = 1; a <= 30; a++) {
      for (let b = 0; b < 30; b++) {
        const ch = makeChar();
        room.playerState[sidG] = Object.assign(ch, { z: 'meadow', x: 600, y: 600, id: sidG, blocking: true, ba: 0, blockStartT: 0, maxStamina: 100, stamina: 100, lastDamageAt: Date.now() });
        lvOn = room._prog3CharLevel(ch);
        let tick = a * room.TICK_RATE, sw = room.PARRY_WINDOW_MS + b * (room.MONSTER_ATTACK_CD / 30), broke = -1;
        for (let i = 0; i < 400 && broke < 0; i++) {
          if (sw < tick) { room._resolveBasicSwingHit('meadow', mG, sidG, Date.now()); sw += room.MONSTER_ATTACK_CD; }
          else { room._tickPlayerRegen(); if (!ch.blocking) broke = tick; tick += GUARD.TICK_MS; }
        }
        room.eventBuffer = [];
        if (broke < 0) stuckOn++;
        sumOn += broke; nOn++;
      }
    }
    delete room.playerState[sidG];
    room.monsters.meadow = [];
    const GL = { maxStamina: 100, level: lvOn };
    check('`blockbyhit` on: against swings the guard holds what the WORKER holds it for, at this character\'s level (all 900 phases)',
      !stuckOn && Math.abs(guardHoldMs(GL, false) - sumOn / nOn) < 1e-6, { scene: guardHoldMs(GL, false), worker: sumOn / nOn, level: lvOn });
    setBlockByHitEnabled(false);
    room._liveFlags = { blockbyhit: false };
  }
  check('the guard-break lockout is the worker\'s', GUARD.BREAK_MS === room.GUARD_BREAK_MS, { scene: GUARD.BREAK_MS, worker: room.GUARD_BREAK_MS });
  check('the regen tick is 30 worker ticks', GUARD.TICK_MS === room.TICK_RATE * 30, { scene: GUARD.TICK_MS, worker: room.TICK_RATE * 30 });
  /* the two per-tick numbers are literals inside _tickPlayerRegen, so they are
     MEASURED rather than imported: one tick holding a shield, one not */
  const sid = 'sim-regen';
  const ch = makeChar();
  room.playerState[sid] = Object.assign(ch, { z: 'meadow', x: 1, y: 1, id: sid, lastDamageAt: Date.now() });
  ch.stamina = 50; ch.blocking = true;
  room._tickPlayerRegen();
  check('holding the shield drains the worker\'s HOLD_DRAIN per tick', 50 - ch.stamina === GUARD.HOLD_DRAIN, { drained: 50 - ch.stamina, scene: GUARD.HOLD_DRAIN });
  ch.stamina = 50; ch.blocking = false;
  room._tickPlayerRegen();
  check('...and not holding it regenerates the worker\'s REGEN per tick', ch.stamina - 50 === GUARD.REGEN, { gained: ch.stamina - 50, scene: GUARD.REGEN });
  delete room.playerState[sid];
}

/* ── 6. THE SCENE ─────────────────────────────────────────────────────── */
{
  const R = BUILDS[1].c();
  const frozen = JSON.stringify(R);
  const caps = { bowvolley: true, bigorb: true };
  const lanes = { dmg: 'sword', aspd: 'sword', luck: 'sword', special: 'sword', elem: 'sword', range: 'sword' };
  let all = true;
  for (const stat of SIM_STATS) {
    if (stat === 'crit' || stat === 'critDmg') continue;   /* old-worker rows; this worker folded them into Luck */
    const sc = simulateStatScene(R, stat, lanes[stat] || 'sword', 2, R.weapon, false, caps, 4242);
    const ok = !!(sc && sc.passes && sc.passes[0] && sc.passes[0].beats.length && sc.passes[1] && sc.passes[1].end > 0);
    if (!ok) all = false;
    check(`${stat}: a scene with both halves`, ok, sc && { kind: sc.kind, note: sc.note });
  }
  check('the live character is never written by a scene', JSON.stringify(R) === frozen);
  /* a body stat has no lane: the slime meets what is in your hand */
  const hpSw = simulateStatScene(R, 'hp', 'sword', 1, R.weapon, false, caps, 5);
  const hpBw = simulateStatScene(R, 'hp', 'bow', 1, R.rangedWeapon, false, caps, 5);
  check('HP with a sword in hand: the slime swings (no ball); with a bow: it throws (no swing)',
    hpSw.passes[0].beats.some((b) => b.k === 'swing') && !hpSw.passes[0].beats.some((b) => b.k === 'throw')
      && hpBw.passes[0].beats.some((b) => b.k === 'throw') && !hpBw.passes[0].beats.some((b) => b.k === 'swing'),
    { sword: hpSw.passes[0].beats.map((b) => b.k), bow: hpBw.passes[0].beats.map((b) => b.k) });
  const stSw = simulateStatScene(R, 'stam', null, 1, R.weapon, true, caps, 5);
  const blk = stSw.passes[0].beats.filter((b) => b.k === 'land' && b.kind === 'blocked');
  check('Stamina, sword and board: each swing caught on the shield takes the block cost off the bar',
    blk.length > 0 && blk.every((b) => typeof b.stam === 'number'), blk);
  /* v2.3.2987: the window now plays the hero's OWN roll and jog, photographed
     off the world -- and it photographs only what a scene can play.  `rolls`
     says the slime attacks and your Dodge can answer; a roll beat carries the
     moment the attack lands (the tumble is centred on it); a trek beat
     carries its distance. */
  const stNo = simulateStatScene(R, 'stam', null, 1, R.weapon, false, caps, 5);
  const rollB = stNo.passes[0].beats.filter((b) => b.k === 'roll');
  const landT = new Set(stNo.passes[0].beats.filter((b) => b.k === 'land').map((b) => b.t));
  check('Stamina without a shield rolls (rolls: true), and each roll names the landing it dodges',
    stNo.rolls === true && rollB.length > 0 && rollB.every((b) => landT.has(b.land) && b.land > b.t),
    { rolls: stNo.rolls, rollB, lands: [...landT] });
  check('...and with a shield it holds its guard instead (rolls: false)', stSw.rolls === false, { rolls: stSw.rolls });
  /* the roll starts half the hero's roll window before the attack lands (his
     tumble meets it curled up), and the stamina goes as it starts -- so the
     regen ticks must be counted up to the roll, or the bar would show a tick
     landing before the cost it follows (caught in review of this change).
     Every roll length the world can produce, 250ms to 700ms. */
  let ordered = true, centred = true;
  const ordDetail = [];
  for (const rollMs of [undefined, 250, 400, 700]) {
    const sc = simulateStatScene(R, 'stam', null, 1, R.weapon, false, caps, 5, rollMs);
    for (const pass of sc.passes) {
      if (!pass) continue;
      const bar = pass.beats.filter((b) => b.k === 'stam' || b.k === 'roll');
      for (let i = 1; i < bar.length; i++) if (bar[i].t < bar[i - 1].t) { ordered = false; ordDetail.push({ rollMs, at: bar[i - 1], then: bar[i] }); }
      for (const b of pass.beats) if (b.k === 'roll' && Math.abs((b.land - b.t) - (rollMs ? rollMs / 2 : 260)) > 1e-9) centred = false;
    }
  }
  check('...each roll starts half his roll window before the landing (the old 260ms lead without one)', centred);
  check('...and the stamina bar\'s changes come in time order whatever the roll length', ordered, ordDetail.slice(0, 3));
  check('a defend scene can roll (your Dodge answers the slime)', hpSw.rolls === true, { rolls: hpSw.rolls });
  const pw = simulateStatScene(R, 'dmg', 'sword', 1, R.weapon, false, caps, 5);
  check('...and a fight the slime never answers does not (no frames taken for nothing)', !pw.rolls, { rolls: pw.rolls });
  const mv = simulateStatScene(R, 'move', null, 1, R.weapon, false, caps, 5);
  const trekB = mv.passes[0].beats.filter((b) => b.k === 'trek');
  check('Move Speed\'s trek says how far he walks out (and back)',
    trekB.length === 2 && trekB.every((b) => b.px === 64 && b.ms > 0), trekB);
  const a = simulateStatScene(R, 'luck', 'sword', 1, R.weapon, false, caps, 777);
  const b = simulateStatScene(R, 'luck', 'sword', 1, R.weapon, false, caps, 777);
  check('the same dice give the same scene', JSON.stringify(a.passes) === JSON.stringify(b.passes));
  /* the dice are a fair coin -- uniform, so a crit shows at the real rate */
  const bins = new Array(10).fill(0); let N = 0;
  for (let s = 1; s < 4000; s++) for (let i = 0; i < 6; i++) { bins[Math.floor(sceneDie(s, 2, i) * 10)]++; N++; }
  check('the scene\'s dice are uniform', bins.every((v) => Math.abs(v / N - 0.1) < 0.01), bins);
  /* the after half does the before half's job, so over many loops it is never slower */
  let slower = 0;
  for (let s = 1; s <= 200; s++) {
    const sc = simulateStatScene(R, 'dmg', 'sword', 3, R.weapon, false, caps, s);
    if (sc.passes[1].end > sc.passes[0].end) slower++;
  }
  check('Power: the after half never takes longer than the before half (200 loops)', slower === 0, { slower });
  /* ...and the same holds once an element ticks or answers.  A burn can
     finish a slime BETWEEN swings, so a point decides whether slime 1 falls
     to a tick or a swing; with pass-wide dice that handed every later slime
     the other half's rolls, and ~6% of Speed loops on a flame sword showed
     "+n" doing worse than "Now" (reviewer-found).  The dice are per slime
     now.  A before half that put nothing down is skipped: there the after
     half may finish the slime, and its death splat is time well spent. */
  {
    const ELEM_BUILDS = ['flame', 'venom', 'flora'].map((el) => [el, makeChar({
      weapon: { type: 'greatsword', tierMult: 1.12, quality: 'normal', element1: el, hardness: 0 },
      prog3: { sk: { sword: { level: 8, xp: 0 }, bow: { level: 6, xp: 0 }, staff: { level: 4, xp: 0 } }, atk: { sword: { elem: 5 } }, alloc: {}, pool: 0 },
    }), 'sword', 'weapon']);
    /* a flora BOW: the corpse case needs a hit landing inside the thorn's old
       60ms, which an arrow's 200ms flight reaches and a sword's swing did not */
    ELEM_BUILDS.push(['flora bow', makeChar({
      rangedWeapon: { type: 'bow', tierMult: 1.12, quality: 'normal', element1: 'flora', hardness: 0 },
      prog3: { sk: { sword: { level: 8, xp: 0 }, bow: { level: 8, xp: 0 }, staff: { level: 8, xp: 0 } }, atk: { bow: { elem: 3 } }, alloc: {}, pool: 0 },
    }), 'bow', 'rangedWeapon']);
    const late = [];
    /* nothing lands on a slime between its death and the next one's spawn --
       the thorn once did: computed at the ball's landing, drawn 60ms later,
       after an arrow that landed in between had already killed it */
    const corpse = [];
    const deadHits = (p) => {
      let alive = true, n = 0;
      for (const b of p.beats.slice().sort((x, y) => x.t - y.t)) {
        if (b.k === 'death') alive = false;
        else if (b.k === 'spawn') alive = true;
        else if (!alive && (b.k === 'hit' || b.k === 'tick' || b.k === 'recoil')) n++;
      }
      return n;
    };
    for (const [el, C, lane, slot] of ELEM_BUILDS) {
      for (const [stat, n] of [['aspd', 10], ['elem', 1], ['elem', 10], ['dmg', 1], ['luck', 1]]) {
        const prep = prepareStatScene(C, stat, lane, n, C[slot], false, caps);
        for (let s = 1; s <= 200; s++) {
          const [p0, p1] = prep.play(s * 7919 + 13);
          if (p0.kills > 0 && p1.end > p0.end) late.push({ el, stat, n, seed: s * 7919 + 13, now: p0.end, after: p1.end });
          const d = deadHits(p0) + deadHits(p1);
          if (d) corpse.push({ el, stat, n, seed: s * 7919 + 13, d });
        }
      }
    }
    check('flame/venom/flora: the after half never finishes the same job later (Speed, Element, Power, Luck; 200 loops each)',
      late.length === 0, late.slice(0, 3));
    check('...and nothing lands on a dead slime (no hit, tick or thorn between its death and the next spawn)',
      corpse.length === 0, corpse.slice(0, 3));
  }
  /* The verdict moves the right way.  A FRESH character for Power: the
     build above one-shots a 58-HP slime, and against a slime it already
     one-shots Power genuinely changes nothing about the kill -- which the
     scene says, and which is the point of simulating rather than drawing. */
  const F = BUILDS[0].c();
  const k0 = killStats(offenseOf(F, F.weapon, slime), slime);
  const F5 = withPoints(F, 'dmg', 'sword', 5);
  const k5 = killStats(offenseOf(F5, F5.weapon, slime), slime);
  check('Power: 5 points put the slime down in fewer hits on average', k5.hits < k0.hits, { now: k0, after: k5 });
  const FS = withPoints(F, 'aspd', 'sword', 5);
  const kS = killStats(offenseOf(FS, FS.weapon, slime), slime);
  check('Speed: the same hits, in less time', Math.abs(kS.hits - k0.hits) < 1e-9 && kS.secs < k0.secs, { now: k0, after: kS });
  const kO = killStats(offenseOf(R, R.weapon, slime), slime);
  const RS = withPoints(R, 'aspd', 'sword', 5);
  const kOS = killStats(offenseOf(RS, RS.weapon, slime), slime);
  check('Speed shows even for a character that one-shots the slime', kO.hits === 1 && kOS.secs < kO.secs, { now: kO, after: kOS });
  /* the walk is BroTown's finalSpd: the Move stat AND a moveSpd amulet
     (amuletSpdMult) -- the first cut left the amulet out (reviewer-found) */
  const W0 = makeChar();
  const W1 = makeChar({ amulet: { gem: 'wind', tier: 'ornate' } });
  const wab = getAmuletBonus(W1.amulet);
  check('a Move Speed amulet speeds the walk by its own bonus, as it does in play',
    !!(wab && wab.stat === 'moveSpd') && Math.abs(walkPxPerSec(W1) / walkPxPerSec(W0) - (1 + wab.value / 100)) < 1e-9,
    { bonus: wab, plain: walkPxPerSec(W0), amulet: walkPxPerSec(W1) });
  /* a lane with no weapon in it plays no fight -- it says so */
  const bare = makeChar({ rangedWeapon: null });
  const e = simulateStatScene(bare, 'dmg', 'bow', 1, null, false, caps, 1);
  check('an empty lane gets a line, not a fight with a weapon you do not own', e && e.kind === 'empty' && /bow/i.test(e.note || ''), e);
}

/* ── 7. MAX MP (v2.3.3008) ───────────────────────────────────────────── */
/* The owner: "add a max mp before and after for the simulation stat
   allocation confirmation window it's the only one missing one".  The bar is
   the scene: a special costs one block of it, so a lane casts until the bar
   cannot pay for another, a block lighter each cast; the "+n" lane's bar is
   the bigger one; a point that crosses a rung of the block ladder casts once
   more. */
{
  const caps = { bowvolley: true, bigorb: true };
  setBlockScaleEnabled(true);
  const R = BUILDS[1].c();
  const sc = simulateStatScene(R, 'mana', null, 4, R.weapon, false, caps, 77);
  const casts = (p) => p.beats.filter((b) => b.k === 'special').length;
  const bars = (p) => p.beats.filter((b) => b.k === 'mana').map((b) => b.cur);
  check('mana: a scene with the mana bar on both halves', sc && sc.kind === 'mana' && sc.passes[0].bar && sc.passes[0].bar.kind === 'mana' && sc.passes[1] && sc.passes[1].bar.kind === 'mana', sc && { kind: sc.kind });
  check(`mana: the "+n" bar is the bigger one (${sc.passes[0].bar.max} -> ${sc.passes[1].bar.max}), as the window's Max MP line says`,
    sc.passes[1].bar.max > sc.passes[0].bar.max && sc.verdict.label === 'Max MP' && sc.verdict.now === String(sc.passes[0].bar.max) && sc.verdict.after === String(sc.passes[1].bar.max), { bars: [sc.passes[0].bar.max, sc.passes[1].bar.max], verdict: sc.verdict });
  const R0 = (() => { const c = JSON.parse(JSON.stringify(R)); recalcDerived(c); return c; })();
  const cost0 = rpgBlockSize(R0, 'mana');
  const b0 = bars(sc.passes[0]);
  check(`mana: each special takes one block (${cost0}) off the bar`, b0.length > 0 && b0.every((v, i) => Math.abs((i ? b0[i - 1] : sc.passes[0].bar.max) - v - cost0) < 1e-9), { b0, cost0 });
  check(`mana: casts until the bar cannot pay for another (${casts(sc.passes[0])} casts, the bar's ${specialsOnABar(R0)} blocks), then says so`,
    casts(sc.passes[0]) === specialsOnABar(R0) && b0[b0.length - 1] < cost0 && sc.passes[0].beats.some((b) => b.k === 'nomana'), { casts: casts(sc.passes[0]), blocks: specialsOnABar(R0), last: b0[b0.length - 1] });
  check(`mana: the second line is the casts a full bar pays for (${sc.verdict2 && sc.verdict2.now} -> ${sc.verdict2 && sc.verdict2.after})`,
    !!sc.verdict2 && sc.verdict2.now === String(casts(sc.passes[0])) && sc.verdict2.after === String(casts(sc.passes[1])), sc.verdict2);
  /* across a rung: Magic level + Max MP points 19 -> 20 is a sixth block */
  const lvl = R.prog3.sk.staff.level;
  const Rr = BUILDS[1].c();
  /* v2.3.6984: a Max MP point counts prog3ManaPointWeight() on the ladder
     (two behind caps.manaRung, ptsnumbers.js): the last point under the rung */
  Rr.prog3.alloc = Object.assign({}, Rr.prog3.alloc, { mana: Math.floor((19 - lvl) / prog3ManaPointWeight()) });
  Rr.amulet = { id: 'am', tier: 'simple' };   /* v2.3.6985: Max Mana's partner (partners.js), so a point counts whole on the ladder */
  recalcDerived(Rr);
  const sr = simulateStatScene(Rr, 'mana', null, 1, Rr.weapon, false, caps, 77);
  check(`mana: a point that crosses a rung of the block ladder casts once more (${casts(sr.passes[0])} -> ${casts(sr.passes[1])})`,
    casts(sr.passes[1]) === casts(sr.passes[0]) + 1 && sr.verdict2.after === String(casts(sr.passes[0]) + 1), { now: casts(sr.passes[0]), after: casts(sr.passes[1]), v: sr.verdict2 });
  check('mana: the same dice both halves, cast for cast (the first cast pops the same numbers)',
    JSON.stringify(sc.passes[0].beats.filter((b) => b.k === 'hit').slice(0, 2).map((b) => b.text)) === JSON.stringify(sc.passes[1].beats.filter((b) => b.k === 'hit').slice(0, 2).map((b) => b.text)));
  const bare = makeChar({ weapon: null });
  const sb = simulateStatScene(bare, 'mana', null, 1, null, false, caps, 1);
  check('mana: nothing in hand -- the bars alone, both lengths, and a line saying what to equip',
    sb && sb.kind === 'mana' && sb.passes[0].bar.max < sb.passes[1].bar.max && /equip/i.test(sb.note || '') && !sb.verdict2, sb && { note: sb.note, v2: sb.verdict2 });
  setBlockScaleEnabled(false);
}

/* ── 9. THE WINDOW'S MAX HP IS THE SCENE'S AND THE WORKER'S (v2.3.3050) ──
   Owner: "Max hp in the stat confirmation preview window is showing 48hp for 6
   points but the preview animation shows the character with 37/37 points for
   HP if allocated those 6 points (I spent the points and it was actually
   37)."  The window's row printed the points' raw bonus (6 x 8 = 48); the
   scene and the worker show the TOTAL in display HP.  One number now, three
   readers: the window's "after", the scene's bar, the worker's recompute. */
{
  setProg3Enabled(true); setProg3XEnabled(true); setProg3SharedEnabled(true); setProg3RelEnabled(true); setProg3ElemEnabled(true);
  for (const lvl of [3, 6, 12]) {
    for (const n of [1, 6]) {
      const C = makeChar({ prog3: { sk: { sword: { level: lvl, xp: 0 }, bow: { level: 1, xp: 0 }, staff: { level: 1, xp: 0 } }, atk: {}, alloc: {}, pool: 0, shared: 20 } });
      const pv = previewStatPoint(C, 'hp', 'sword', n);
      const prep = prepareStatScene(C, 'hp', 'sword', n, C.weapon, false, {});
      const [p0, p1] = prep.play(7);
      /* the worker: the same character with the points spent, recomputed */
      const ps = JSON.parse(JSON.stringify(withPoints(C, 'hp', 'sword', n)));
      ps.z = 'town';
      room._prog3Recompute(ps);
      const workerShown = poolShown('hp', ps);
      check(`window Max HP (char level ${lvl + 2}, +${n}): ${pv && pv.statNow} -> ${pv && pv.statAfter}, the scene's bar ${p1 && p1.bar.max}, the worker's ${workerShown}`,
        !!pv && pv.pool === true && pv.statAfter === p1.bar.max && pv.statAfter === workerShown && pv.statNow === p0.bar.max,
        { pv, now: p0 && p0.bar, after: p1 && p1.bar, workerShown, raw: ps.maxHp });
    }
  }
  /* the owner's own case: six points, "37" -- a character whose level puts
     it there (then 100 + 6 x 6 = 136 raw, 28 shown; + 48 = 184 raw, 37 shown;
     v2.3.3260's one formula: 100 + 50 x 6 = 400 raw, 80 shown; + 6 x 40 =
     640 raw, 128 shown).  The window reads the POOL'S total, never the points'
     own bonus (6 x 40 = 240 raw, 48 shown -- by coincidence the old raw 48). */
  const C6 = makeChar({ prog3: { sk: { sword: { level: 4, xp: 0 }, bow: { level: 1, xp: 0 }, staff: { level: 1, xp: 0 } }, atk: {}, alloc: {}, pool: 0, shared: 20 } });
  const pv6 = previewStatPoint(C6, 'hp', 'sword', 6);
  check(`the owner's six points: the window reads ${pv6 && pv6.statNow} -> ${pv6 && pv6.statAfter} (was "0.0 -> 48.0")`,
    !!pv6 && pv6.statNow === poolShown('hp', pooled(C6)) && pv6.statAfter === poolShown('hp', pooled(withPoints(C6, 'hp', 'sword', 6)))
      && pv6.statNow === 80 && pv6.statAfter === 119, pv6);
  /* v2.3.6985 (card PTS PR 6): 119, not 128: with no meal running each Max HP
     point counts four fifths (its partner, partners.js: 6 x 40 x 0.8 = 192
     raw); with a meal, the whole 128, and the worker agrees both ways */
  setPagePartnerWorld(() => ({ meal: true, pet: false }));
  const pv6m = previewStatPoint(C6, 'hp', 'sword', 6);
  const ps6 = JSON.parse(JSON.stringify(withPoints(C6, 'hp', 'sword', 6)));
  ps6._buffs = { rest: Date.now() + 3600e3 };
  room._prog3Recompute(ps6);
  check(`...and with a meal running, ${pv6m && pv6m.statAfter}: the whole 128, the worker's ${poolShown('hp', ps6)}`,
    !!pv6m && pv6m.statNow === 80 && pv6m.statAfter === 128 && poolShown('hp', ps6) === 128, { pv6m, worker: ps6.maxHp });
  setPagePartnerWorld(null);
  /* stamina and mana read their pools too, and a non-pool stat is untouched */
  const pvS = previewStatPoint(C6, 'stam', 'sword', 3), pvM = previewStatPoint(C6, 'mana', 'sword', 3), pvD = previewStatPoint(C6, 'def', 'sword', 3);
  check('Stamina and Max Mana read their pools, Defense is still its own percentage',
    !!pvS && pvS.pool === true && pvS.statAfter > pvS.statNow && !!pvM && pvM.pool === true && pvM.statAfter > pvM.statNow && !!pvD && !pvD.pool && pvD.statAfter < 1,
    { pvS, pvM, pvD });
}

if (failures) { console.log(`\n${failures} FAILURE(S)`); process.exit(1); }
console.log('\nALL PASS');

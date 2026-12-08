/* ═══ v2.3.7191 (card PERF PR 12): ONE STUCK MONSTER LOOK DOES NOT HOLD EVERY OTHER BACK ═══
 *
 * v2.3.7186 starts one monster look at a time in the world
 * (src/rendering/wheelMonsterArt.js).  Its gate was "is any look loading?",
 * and nothing ends a 'loading' look but its own promise: with one strip's
 * download never answering, no other look was asked for, and every other
 * kind of monster near you went undrawn until you left the world.  Now a
 * look holds the line for LOOK_GATE.HOLD_MS and no longer
 * (src/game/lookGate.js).
 *
 *   1. HEALTHY LOADS ARE STILL ONE AT A TIME (v2.3.7186's saving): never two
 *      looks loading together, the nearest first, each started only when the
 *      one before is ready, and the line of them takes the sum of their
 *      loads (a look that is READY holds nobody).
 *   2. ONE LOOK STUCK: before the ceiling nothing else is asked (the rule
 *      still holds); at the ceiling the next nearest starts, and the other
 *      monsters are drawn (RED on v2.3.7186: the stuck look alone was asked
 *      for, for the whole minute).  Never more than the stuck one and one
 *      other loading.
 *   3. THE STUCK LOOK WENT ON LOADING: when its download answers at last it
 *      is ready and drawn; nothing was thrown away or asked twice.
 *   4. TWO STUCK: each holds the line once, for its own HOLD_MS.
 *   5. The rule itself (lookHolds), and that the loader asks it.
 * Break proofs (run in a copy, 2026-12-07): v2.3.7186's test back in the
 * loader (`e.state === 'loading'`) -> 2b, 2c, 2d, 4a, 5b red; HOLD_MS made
 * Infinity -> 2b, 2c, 2d, 4a, 5a red; lookHolds holding for a look that is
 * ready (the state not asked) -> 1b, 1c, 5a red; lookHolds answering false
 * always (no gate) -> 1a, 2a, 2b, 2d, 4a, 5a red; the ceiling a tick late
 * (`<=`) -> 5a red.
 *
 * TRAPS §123 (one case): one monster look whose download never answers holds the next back LOOK_GATE.HOLD_MS and no longer (the place this trap came back, v2.3.7186). Break: src/rendering/wheelMonsterArt.js: v2.3.7186's test back in the gate (`e.state === 'loading'`) -> FAIL (tried 2026-12-07).
 *
 * Pure node.  The loader imports the sprite modules, so its real TEXT is run
 * with stand-ins for them (a look's load is a promise this test settles on
 * its own clock); the rule is the real module. */
import { readFileSync } from 'node:fs';
import { lookHolds, LOOK_GATE } from '../../src/game/lookGate.js';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 700))); }
}

const SRC = readFileSync(new URL('../../src/rendering/wheelMonsterArt.js', import.meta.url), 'utf8');
const flush = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); };

/* The loader, from its own text.  `never`: looks whose load does not settle
   (until `late` ms on the game's clock, if given); every other look takes
   `takes` ms of it.  `gate`: the rule handed to it (the real one). */
function makeLoader({ never = [], late = null, takes = 1000, gate = lookHolds } = {}) {
  const src = SRC.replace(/^import .*$/gm, '').replace(/^const fx = .*$/m, 'const fx = () => Promise.resolve({});').replace(/^export /gm, '');
  const asked = [];      /* { k, at }: each look's load, when it was started */
  const open = [];       /* loads not yet settled: { k, at, done } */
  const clock = { now: 0 };
  const mk = (k) => ({
    load() {
      const at = clock.now;
      asked.push({ k, at });
      return new Promise((done) => { open.push({ k, at, done }); });
    },
    unload() {},
  });
  const deps = {
    MONSTER_VARIANTS: { fireGoblin: {}, mummy: {}, skeleton: {}, waterFrog: {} },
    ZONE_VARIANT_MAP: {}, variantsForZone: () => new Set(),
    ZONES: {}, zoneHomes: (z) => (z === 'wheel' ? ['ember', 'dunes', 'water'] : null), wheelLandAt: () => 'ember',
    loadSlimeSprites: () => Promise.resolve(), unloadSlimeSprites() {}, SLIME_WALK: false,
    VARIANT_SPRITES: { fireGoblin: mk('fireGoblin'), mummy: mk('mummy'), skeleton: mk('skeleton'), waterFrog: mk('waterFrog') },
    unloadVariantSprites: () => Promise.resolve([]), setVariantKicks() {},
    heldBySibling: () => false,
    lookHolds: gate,
    loadMonsterRecolor: () => Promise.resolve(), recolorFamilyOf: () => null, freeMonsterRecolor() {},
    loadSnowmanSprites: () => Promise.resolve(), unloadSnowmanSprites() {},
  };
  const M = new Function('deps', 'const {' + Object.keys(deps).join(',') + '} = deps;\n' + src + '\nreturn { wheelArtTick, wheelArtReady, wheelArtState };')(deps);
  /* settle the loads whose time has come */
  const pump = (now) => {
    for (let i = open.length - 1; i >= 0; i--) {
      const o = open[i];
      const due = never.includes(o.k) ? (late != null && now >= late) : now >= o.at + takes;
      if (due) { open.splice(i, 1); o.done(); }
    }
  };
  return { M, asked, clock, pump };
}

/* A fire goblin 500 px away, a mummy 800 (its look is two: the mummy and the
   skeleton it turns into), a water frog 1,200; all on the player's own land.
   The renderer's tick every 250 ms of the game's clock, from 1,000 to `until`. */
async function play(opts, until) {
  const L = makeLoader(opts);
  const S = { currentZone: 'wheel', player: { x: 0, y: 0 }, _viewW: 600, _viewH: 1200 };
  const monsters = [
    { archetype: 'fireGoblin', x: 500, y: 0, home: 'ember' },
    { archetype: 'mummy', x: 800, y: 0, home: 'ember' },
    { archetype: 'waterFrog', x: 1200, y: 0, home: 'ember' },
  ];
  let most = 0;
  const drawnAt = { fireGoblin: null, mummy: null, waterFrog: null };
  const overlaps = [];   /* a load started while an earlier one had not settled */
  for (let now = 1000; now <= until; now += 250) {
    L.clock.now = now;
    L.pump(now);
    await flush();
    L.M.wheelArtTick(S, monsters, now);
    await flush();
    const st = L.M.wheelArtState().looks;
    const loading = Object.keys(st).filter((k) => st[k] === 'loading');
    if (loading.length > most) most = loading.length;
    if (loading.length > 1) overlaps.push({ now, loading });
    for (const k of Object.keys(drawnAt)) if (drawnAt[k] == null && L.M.wheelArtReady(k)) drawnAt[k] = now;
  }
  return { asked: L.asked, most, overlaps, drawnAt, looks: L.M.wheelArtState().looks, ready: (k) => L.M.wheelArtReady(k) };
}

const T0 = 1000;                       /* the first tick: the nearest look is asked for */
const HOLD = LOOK_GATE.HOLD_MS;

/* ── 1. healthy loads: one at a time, as v2.3.7186 made them ── */
{
  const r = await play({ takes: 1000 }, 12000);
  const order = r.asked.map((a) => a.k);
  check('1a healthy loads: never two looks loading together', r.most === 1 && r.overlaps.length === 0, { most: r.most, overlaps: r.overlaps.slice(0, 3) });
  check('1b ...the nearest first (the fire goblin, the mummy and its skeleton, the water frog), each asked once',
    JSON.stringify(order) === JSON.stringify(['fireGoblin', 'mummy', 'skeleton', 'waterFrog']), order);
  /* four looks of 1,000 ms, one after another, on a 250 ms tick: about 4 to 5 s; held for HOLD_MS each it would be 24 s and more */
  check('1c ...and the line of them takes the sum of their loads: a look that is ready holds nobody (all drawn by ' + r.drawnAt.waterFrog + ' ms)',
    r.ready('fireGoblin') && r.ready('mummy') && r.ready('waterFrog') && r.drawnAt.waterFrog != null && r.drawnAt.waterFrog <= T0 + 6000, r.drawnAt);
}

/* ── 2. one look whose download never answers ── */
{
  const r = await play({ never: ['fireGoblin'], takes: 1000 }, 61000);
  const before = r.asked.filter((a) => a.at < T0 + HOLD).map((a) => a.k);
  const next = r.asked.find((a) => a.k !== 'fireGoblin');
  check('2a a stuck look: before the ceiling nothing else is asked for (it holds the line, as any look does)',
    JSON.stringify(before) === JSON.stringify(['fireGoblin']), before);
  check('2b ...at the ceiling the next nearest starts (RED on v2.3.7186: never)',
    !!next && next.k === 'mummy' && next.at >= T0 + HOLD && next.at <= T0 + HOLD + 250, { next, hold: HOLD });
  check('2c ...and the other monsters are drawn while it is still stuck (RED on v2.3.7186: none, for the whole minute)',
    r.ready('mummy') && r.ready('waterFrog') && !r.ready('fireGoblin') && r.looks.fireGoblin === 'loading',
    { drawnAt: r.drawnAt, looks: r.looks, asked: r.asked.map((a) => a.k) });
  check('2d ...never more than the stuck look and one other loading', r.most === 2, { most: r.most, overlaps: r.overlaps.slice(0, 3) });
}

/* ── 3. the stuck look went on loading ── */
{
  const r = await play({ never: ['fireGoblin'], late: 30000, takes: 1000 }, 40000);
  const goblin = r.asked.filter((a) => a.k === 'fireGoblin');
  check('3a when its download answers at last the stuck look is ready and drawn, and it was asked for once',
    r.ready('fireGoblin') && r.looks.fireGoblin === 'ready' && goblin.length === 1 && r.drawnAt.fireGoblin >= 30000, { drawnAt: r.drawnAt, goblin });
}

/* ── 4. two stuck looks: each holds the line once ── */
{
  const r = await play({ never: ['fireGoblin', 'mummy'], takes: 1000 }, 61000);
  const at = (k) => (r.asked.find((a) => a.k === k) || {}).at;
  check('4a two stuck looks: each holds the line for its own HOLD_MS, then the next starts; the water frog is drawn',
    at('mummy') >= T0 + HOLD && at('mummy') <= T0 + HOLD + 250 && at('skeleton') >= at('mummy') + HOLD && at('skeleton') <= at('mummy') + HOLD + 250
    && r.ready('waterFrog') && !r.ready('mummy') && !r.ready('fireGoblin'),
    { asked: r.asked, drawnAt: r.drawnAt, looks: r.looks });
}

/* ── 5. the rule, and that the loader asks it ── */
{
  check('5a lookHolds: a loading look holds until HOLD_MS (' + HOLD + ' ms) and not at it; a ready or a failed one never; a record with no time holds nothing',
    lookHolds({ state: 'loading', t0: 1000 }, 1000) === true && lookHolds({ state: 'loading', t0: 1000 }, 1000 + HOLD - 1) === true
    && lookHolds({ state: 'loading', t0: 1000 }, 1000 + HOLD) === false && lookHolds({ state: 'ready', t0: 1000 }, 1001) === false
    && lookHolds({ state: 'failed', t0: 1000 }, 1001) === false && lookHolds({ state: 'loading' }, 1001) === false
    && lookHolds(null, 1) === false && Number.isFinite(HOLD) && HOLD >= 2000 && HOLD <= 20000);
  const gates = SRC.split('\n').filter((l) => /for \(const e of _looks\.values\(\)\) if \(/.test(l) && /hasLoading = true/.test(l));
  check('5b the loader\'s gate asks the rule (RED on v2.3.7186: `e.state === \'loading\'`, with no end)',
    gates.length === 1 && /if \(lookHolds\(e, now\)\) \{ hasLoading = true; break; \}/.test(gates[0]), gates);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all look-gate checks passed');

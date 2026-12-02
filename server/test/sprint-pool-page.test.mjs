/* ═══ v2.3.7020: THE SPRINT'S OWN POOL, ON THE PAGE (card SPR, PR 1) ═══
 * (src/game/sprint.js; spec docs/specs/sprint.md, "The sprint's own pool";
 * the worker's half: sprint-pool.test.mjs)
 *
 * The phone PREDICTS the pool from the mirrored table, so the worker says
 * nothing while you stand, walk or sprint.  This suite holds the prediction:
 *
 *   1. THE ARITHMETIC: the page's poolAt and the worker's are one function
 *      (every phase, value, time on a grid), and the table is the worker's.
 *   2. AGAINST A POOL WORKER (caps.sprintpool): a sprint drains the pool by
 *      the clock and takes NO stamina; it ends 'empty' at zero; stamina's
 *      regen is not held; a new one is refused ('tired') under RESTART after
 *      running empty, and starts with any amount otherwise.
 *   3. AGAINST AN OLD WORKER (no cap), or the kill switch: stamina drains as
 *      before and the pool is not touched.
 *   4. THE WORKER'S WORD: state_sync's `sprintPool` (absent = full) and the
 *      `sprint_pool` correction set the prediction; a correction that says
 *      spent ends a sprint under way.  A word out of form is a full pool or
 *      ignored, never a throw.
 *   5. ONE PHASE, ONE WRITER: no write of `._poolPhase` in src/ outside
 *      poolTo (the phase table's guard: DOOR_SUITES).
 *   6. (THE WIRING is held where every wire type's is: wire-audit and
 *      wire-table hold the `sprint_pool` row to wsClient's direct switch; a
 *      new suite reads no big file by its path, tests-by-system.)
 *   7. THE HUD's READ: sprintPool(S, now) gives {on, ph, ms, frac}; nothing
 *      new is drawn in this PR (card SPR PR 3 draws it).
 *
 * Break proof, tried by hand: the stamina line left on the pool's path in
 * updateSprint -> FAIL 2 ("no stamina"); startSprint asking `p.ms > 0` only
 * -> FAIL 2 ("refused under RESTART"); `S._poolPhase = 'spent'` in
 * updateSprint -> FAIL 5.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import * as C from '../../src/game/sprint.js';
import { SPRINT_POOL as SRV, poolAt as srvPoolAt } from '../src/sprintpool.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS ' + name); }
  else { failures++; console.log('FAIL ' + name + ' ' + JSON.stringify(detail === undefined ? {} : detail)); }
}
const P = C.SPRINT_POOL;
const ROOT = new URL('../../', import.meta.url);
const src = (f) => readFileSync(new URL(f, ROOT), 'utf8');

// ── 1. THE ARITHMETIC ────────────────────────────────────────────────────
{
  const same = ['FULL_MS', 'REFILL_MS', 'WAIT_MS', 'RESTART'].every((k) => P[k] === SRV[k]);
  check('1. the page\'s table is the worker\'s (FULL_MS, REFILL_MS, WAIT_MS, RESTART)', same, { page: P, worker: SRV });
  const diff = [];
  for (const ph of [undefined, 'ready', 'draining', 'spent', 'refilling']) {
    for (const ms of [0, 1, 700, 1499, 1500, 3000, 5999, 6000, 9000, NaN, undefined]) {
      for (const at of [0, 1000, undefined]) {
        for (const now of [0, 500, 1000, 1001, 2000, 2500, 2501, 4000, 8000, 20000]) {
          const a = C.poolAt(ph, ms, at, now), b = srvPoolAt(ph, ms, at, now);
          if (a.ph !== b.ph || Math.abs(a.ms - b.ms) > 1e-9) diff.push({ ph, ms, at, now, a, b });
        }
      }
    }
  }
  check('1. the page\'s poolAt and the worker\'s agree on every phase, value and time of the grid', diff.length === 0, diff.slice(0, 3));
}

/* a page against a worker: `pool` true for caps.sprintpool */
function page(pool, stamina) {
  return {
    _serverCaps: pool ? { sprint: true, sprintpool: 1 } : { sprint: true },
    rpg: { stamina: stamina == null ? 100 : stamina, maxStamina: 100 },
    currentZone: 'wheel',
  };
}
/* `ms` of running, a frame every `frame` ms */
function runFor(S, t0, ms, frame) {
  let t = t0, ev = null, ended = null;
  for (let el = 0; el <= ms; el += frame) {
    t = t0 + el;
    ev = C.updateSprint(S, t, { moving: true, dtMs: frame });
    if (ev === 'stop') { ended = S._sprint.why; break; }
  }
  return { t, ended };
}

// ── 2. AGAINST A POOL WORKER ─────────────────────────────────────────────
{
  const S = page(true, 100);
  check('2. sprintPoolOn against caps.sprintpool', C.sprintPoolOn(S) === true);
  let t = 100000;
  check('2. a sprint starts on a full pool', C.startSprint(S, t, 'tap') === true);
  let r = runFor(S, t, 2000, 50);
  const p2 = C.sprintPool(S, r.t);
  check(`2. two seconds of running take two seconds off the pool (${P.FULL_MS - p2.ms})`, Math.abs((P.FULL_MS - p2.ms) - 2000) < 1 && p2.ph === 'draining', p2);
  check('2. ...and NO stamina', S.rpg.stamina === 100, S.rpg.stamina);
  check('2. stamina\'s regen is not held while sprinting on the pool', C.sprintHoldsRegen(S, r.t) === false);
  r = runFor(S, r.t, 6000, 50);
  check('2. at zero the sprint ends \'empty\' (the run-out\'s cue)', r.ended === 'empty', r);
  check('2. ...and the pool is spent', S._poolPhase === 'spent' && C.sprintPool(S, r.t).ms === 0);
  t = r.t + P.WAIT_MS + P.FULL_MS * P.RESTART - 100;
  check('2. refused under RESTART after running empty (\'tired\')', C.startSprint(S, t, 'tap') === false && S._sprint.why === 'tired');
  t += 200;
  check('2. at RESTART of full it starts again', C.startSprint(S, t, 'tap') === true);
  C.stopSprint(S, 'tap', t);
  /* never empty: any amount */
  const S2 = page(true, 100);
  let t2 = 200000;
  C.startSprint(S2, t2, 'tap');
  r = runFor(S2, t2, 5400, 50);
  C.stopSprint(S2, 'tap', r.t);
  t2 = r.t + P.WAIT_MS + 100;
  const low = C.sprintPool(S2, t2);
  check('2. a pool paid down but never empty, at 12%: refilling', low.ph === 'refilling' && low.frac < P.RESTART, low);
  check('2. ...starts a sprint with any amount', C.startSprint(S2, t2, 'tap') === true);
  /* a stop ends the run: standing still never bills */
  const S3 = page(true, 100);
  let t3 = 300000;
  C.startSprint(S3, t3, 'key');
  r = runFor(S3, t3, 1000, 50);
  C.updateSprint(S3, r.t + 50, { moving: false, key: true, dtMs: 50 });
  C.updateSprint(S3, r.t + 600, { moving: false, key: true, dtMs: 50 });
  const before = C.sprintPool(S3, r.t + 600).ms;
  C.updateSprint(S3, r.t + 650, { moving: true, key: true, dtMs: 50 });
  check('2. standing between two runs bills nothing (the first frame after a stop bills 0, as the worker\'s first step)', Math.abs(C.sprintPool(S3, r.t + 650).ms - before) < 1, { before, after: C.sprintPool(S3, r.t + 650).ms });
  /* a stalled frame bills no more than the worker's step */
  const S4 = page(true, 100);
  C.startSprint(S4, 400000, 'key');
  C.updateSprint(S4, 400000, { moving: true, key: true, dtMs: 16 });
  C.updateSprint(S4, 404000, { moving: true, key: true, dtMs: 100 });
  check('2. a 4 s stall bills at most the worker\'s STEP_MAX_MS (1000)', Math.abs(C.sprintPool(S4, 404000).ms - (P.FULL_MS - 1000)) < 1, C.sprintPool(S4, 404000));
}

// ── 3. AGAINST AN OLD WORKER ─────────────────────────────────────────────
{
  const S = page(false, 100);
  check('3. no cap: sprintPoolOn is false', C.sprintPoolOn(S) === false);
  C.startSprint(S, 500000, 'tap');
  const r = runFor(S, 500000, 1000, 50);
  check(`3. ...stamina drains as before (${(100 - S.rpg.stamina).toFixed(1)} of ${C.SPRINT_DRAIN_PER_S})`, Math.abs((100 - S.rpg.stamina) - C.SPRINT_DRAIN_PER_S) < 1.5, S.rpg.stamina);
  check('3. ...the pool is not touched', C.sprintPool(S, r.t).ph === 'ready');
  check('3. ...the regen is held as before', C.sprintHoldsRegen(S, r.t) === true);
  const S2 = page(false, 3);
  check('3. ...and a new sprint needs SPRINT_MIN_START stamina', C.startSprint(S2, 1, 'tap') === false && S2._sprint.why === 'tired');
  const S3 = page(true, 3);
  check('3. with the pool, low stamina does not stop a sprint', C.startSprint(S3, 1, 'tap') === true);
}

// ── 4. THE WORKER'S WORD ─────────────────────────────────────────────────
{
  const S = page(true, 100);
  C.sprintPoolSync(S, { ms: 1200, ph: 'spent', w: 400 }, 1000);
  check('4. state_sync\'s sprintPool sets the prediction', S._poolPhase === 'spent' && Math.abs(C.sprintPool(S, 1000).ms - 1200) < 1);
  check('4. ...its refill starts `w` later (400 ms)', Math.abs(C.sprintPool(S, 1400).ms - 1200) < 1 && Math.abs(C.sprintPool(S, 1500).ms - 1300) < 1, [C.sprintPool(S, 1400), C.sprintPool(S, 1500)]);
  C.sprintPoolSync(S, undefined, 2000);
  check('4. no sprintPool: full (a join makes the worker\'s player afresh)', S._poolPhase === 'ready' && C.sprintPool(S, 2000).ms === P.FULL_MS);
  for (const bad of [null, 7, 'x', { ms: 'a', ph: 'spent' }, { ms: 100, ph: 'nonsense' }, { ms: NaN, ph: 'spent' }]) C.sprintPoolSync(S, bad, 2000);
  check('4. a word out of form is a full pool, never a throw', S._poolPhase === 'ready');
  /* the correction ends a sprint under way */
  C.startSprint(S, 3000, 'tap');
  C.updateSprint(S, 3000, { moving: true, dtMs: 16 });
  check('4. a sprint under way', S._sprint.on === true);
  C.sprintPoolSay(S, { ms: 0, ph: 'spent', w: 1000 }, 3100);
  check('4. sprint_pool saying spent ends it (\'empty\')', S._sprint.on === false && S._sprint.why === 'empty' && S._poolPhase === 'spent');
  check('4. a correction out of form is ignored', C.sprintPoolSay(S, null, 3200) === false && C.sprintPoolSay(S, { ph: 'ready' }, 3200) === false);
  check('4. ms is clamped to the table', (C.sprintPoolSync(S, { ms: 99999, ph: 'refilling', w: 0 }, 4000), C.sprintPool(S, 4000).ms <= P.FULL_MS));
}

// ── 5. ONE PHASE, ONE WRITER ─────────────────────────────────────────────
{
  const files = [];
  (function walk(rel) {
    for (const n of readdirSync(new URL(rel, ROOT))) {
      const r = rel + n;
      if (statSync(new URL(r, ROOT)).isDirectory()) { if (n !== 'node_modules') walk(r + '/'); }
      else if (/\.(js|jsx|mjs)$/.test(n)) files.push(r);
    }
  })('src/');
  const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
  const WRITE = /(?:\._poolPhase\b|\[\s*['"]_poolPhase['"]\s*\])\s*(?:[-+*/]?=(?!=)|\+\+|--)|delete\s+[\w$.]+\._poolPhase\b|Object\.assign\(\s*[\w$.]+\s*,[^)]*\{[^}]*\b_poolPhase\s*:|\{\s*[^}]*\b_poolPhase\s*:/;
  const outside = [];
  let doorWrites = 0;
  for (const f of files) {
    const raw = src(f);
    if (!/_poolPhase/.test(raw)) continue;
    const lines = strip(raw).split('\n');
    let inDoor = false;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (f === 'src/game/sprint.js') {
        if (/^export function poolTo\(S, ph\) \{/.test(l)) inDoor = true;
        else if (inDoor && /^\}\s*$/.test(l)) inDoor = false;
      }
      if (!WRITE.test(l)) continue;
      if (inDoor) { doorWrites++; continue; }
      outside.push(f + ':' + (i + 1) + '  ' + l.trim().slice(0, 100));
    }
  }
  check('5. poolTo writes the page\'s pool phase (one write)', doorWrites === 1, doorWrites);
  check('5. no write of ._poolPhase in src/ outside poolTo', outside.length === 0, outside);
}

// ── 7. THE HUD's READ ────────────────────────────────────────────────────
{
  const S = page(true, 100);
  const a = C.sprintPool(S, 1);
  check('7. sprintPool: {on, ph, ms, frac}, full on a fresh page', a.on === true && a.ph === 'ready' && a.ms === P.FULL_MS && a.frac === 1, a);
  check('7. ...off against an old worker', C.sprintPool(page(false), 1).on === false);
  check('7. ...and safe with no page at all', C.sprintPool(null, 1).frac === 1);
}

console.log(`\n${passes} passed, ${failures} failed`);
if (failures) { console.log(`${failures} FAILED`); process.exit(1); }

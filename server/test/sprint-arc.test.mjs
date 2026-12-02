/* ═══ v2.3.7022: THE SPRINT'S POOL, DRAWN AS A THIN ARC ROUND THE LEFT STICK (card SPR, PR 3) ═══
 * (src/game/sprintArc.js, drawn by src/ui/panels/SprintArc.jsx; spec
 * docs/specs/sprint.md, "The pool's arc")
 *
 * Imports the page's rules only (src/game), never the worker: the fast
 * lane's kind of suite (docs/plan/finish.md part 8).
 *
 *   1. HIDDEN: a full pool while you are not sprinting; a worker without
 *      the pool (stamina pays there); a dead bro.
 *   2. RUNNING: a sprint shows the arc draining from its first frame (full),
 *      in SPRINT_ARC.STEPS steps.
 *   3. SPENT IS ITS OWN LOOK: run empty, the arc is 'spent' until RESTART of
 *      full, then 'refilling' (fainter), then gone at full.
 *   4. THE SPRINT BUTTON'S FADE reads the pool (sprintFuel): tired only while
 *      spent, its rim the pool's share; without the pool, the stamina.
 *   5. ONE PHASE (the sitting's hole, card SPR): after a whole run, empty,
 *      refill and rejoin played through the page's own functions, S holds no
 *      pool field but `_poolPhase`, and S._sprint no field beyond its first
 *      shape -- a `S._poolSpent = true` (or `S._sprint.spent`) beside the
 *      phase fails here, whoever writes it.
 *   6. DRAWN ONLY ON A CHANGE (drawOnChange.js; TRAPS 343): a 100 ms look for
 *      ten seconds of standing on a full pool draws once (the first look);
 *      a run to empty and back draws at most about 2 x STEPS times.
 *   7. THE GEOMETRY: the arc's radius clears the well by AIR.
 *
 * Break proof, tried by hand (each RED): the view shown while `ready` and
 * idle -> FAIL 1; sprintFuel reading stamina with the pool on -> FAIL 4;
 * `S._poolSpent = true` in sprint.js updateSprint's empty end -> FAIL 5;
 * the key carrying the unrounded share -> FAIL 6; 'spent' mapped to
 * 'refilling' in the view -> FAIL 3.
 */
import * as C from '../../src/game/sprint.js';
import { sprintArcView, sprintArcBox, sprintFuel, SPRINT_ARC } from '../../src/game/sprintArc.js';
import { drawStore, drawNow } from '../../src/game/drawOnChange.js';

let failures = 0, passes = 0;
function check(name, cond, detail) {
  if (cond) { passes++; console.log('PASS ' + name); }
  else { failures++; console.log('FAIL ' + name + ' ' + JSON.stringify(detail === undefined ? {} : detail)); }
}
const P = C.SPRINT_POOL;
function page(pool, stamina) {
  return {
    _serverCaps: pool ? { sprint: true, sprintpool: 1 } : { sprint: true },
    rpg: { stamina: stamina == null ? 100 : stamina, maxStamina: 100, hp: 50 },
    currentZone: 'wheel',
  };
}
function runFor(S, t0, ms, frame) {
  let t = t0, ended = null;
  for (let el = 0; el <= ms; el += frame) {
    t = t0 + el;
    if (C.updateSprint(S, t, { moving: true, dtMs: frame }) === 'stop') { ended = S._sprint.why; break; }
  }
  return { t, ended };
}

// ── 1. HIDDEN ────────────────────────────────────────────────────────────
{
  const S = page(true);
  const v = sprintArcView(S, 1000);
  check('1. a full pool, not sprinting: hidden (key off)', v.shown === false && v.key === 'off', v);
  const O = page(false);
  C.startSprint(O, 1000, 'tap');
  runFor(O, 1000, 1000, 50);
  check('1. a worker without the pool, sprinting: hidden (stamina pays)', sprintArcView(O, 2000).shown === false);
  check('1. a null state: hidden, no throw', sprintArcView(null, 0).shown === false);
  const D = page(true);
  C.startSprint(D, 1000, 'tap');
  runFor(D, 1000, 1000, 50);
  D.rpg.hp = 0;
  check('1. a dead bro: hidden', sprintArcView(D, 2100).shown === false);
}

// ── 2. RUNNING ───────────────────────────────────────────────────────────
{
  const S = page(true);
  C.startSprint(S, 10000, 'tap');
  const v0 = sprintArcView(S, 10000);
  check('2. a sprint on a full pool shows at once, draining, full', v0.shown && v0.ph === 'draining' && v0.frac === 1, v0);
  const r = runFor(S, 10000, 3000, 50);
  const v = sprintArcView(S, r.t);
  check(`2. three seconds in: draining, about half (${v.frac})`, v.ph === 'draining' && Math.abs(v.frac - 0.5) <= 1 / SPRINT_ARC.STEPS + 1e-9, v);
  check('2. the share is in STEPS steps', Math.abs(v.frac * SPRINT_ARC.STEPS - Math.round(v.frac * SPRINT_ARC.STEPS)) < 1e-9, v.frac);
}

// ── 3. SPENT IS ITS OWN LOOK ─────────────────────────────────────────────
{
  const S = page(true);
  C.startSprint(S, 20000, 'tap');
  const r = runFor(S, 20000, 8000, 50);
  check('3. run to empty: the sprint ends \'empty\'', r.ended === 'empty', r);
  const v = sprintArcView(S, r.t + 10);
  check('3. ...the arc is SPENT, at nothing', v.shown && v.ph === 'spent' && v.frac === 0, v);
  const under = sprintArcView(S, r.t + P.WAIT_MS + P.REFILL_MS * P.RESTART - 200);
  check(`3. just under the quarter: still spent (${under.frac})`, under.ph === 'spent' && under.frac > 0 && under.frac < P.RESTART + 1e-9, under);
  const past = sprintArcView(S, r.t + P.WAIT_MS + P.REFILL_MS * P.RESTART + 200);
  check('3. past the quarter: refilling, its own look', past.ph === 'refilling' && past.key !== under.key, past);
  const full = sprintArcView(S, r.t + P.WAIT_MS + P.REFILL_MS + 100);
  check('3. full again: hidden', full.shown === false && full.key === 'off', full);
  /* a pool paid down and never empty: refilling, never spent */
  const S2 = page(true);
  C.startSprint(S2, 40000, 'tap');
  const r2 = runFor(S2, 40000, 4000, 50);
  C.stopSprint(S2, 'tap', r2.t);
  const w = sprintArcView(S2, r2.t + P.WAIT_MS + 500);
  check('3. stopped short of empty: refilling, not spent', w.shown && w.ph === 'refilling', w);
}

// ── 4. THE SPRINT BUTTON'S FADE ──────────────────────────────────────────
{
  const S = page(true, 2);   /* stamina under SPRINT_MIN_START: the pool decides, not this */
  const f0 = sprintFuel(S, 1000);
  check('4. with the pool, full: not tired however low the stamina, rim full', f0.pool && !f0.tired && f0.frac === 1, f0);
  C.startSprint(S, 50000, 'tap');
  const r = runFor(S, 50000, 8000, 50);
  const f1 = sprintFuel(S, r.t + 10);
  check('4. with the pool spent: tired, rim empty', f1.tired && f1.frac === 0, f1);
  const f2 = sprintFuel(S, r.t + P.WAIT_MS + P.REFILL_MS * 0.5);
  check('4. past the quarter: not tired, the rim the pool\'s share', !f2.tired && Math.abs(f2.frac - 0.5) < 0.01, f2);
  const O = page(false, 3);
  const g = sprintFuel(O, 1000);
  check('4. without the pool: the stamina (3 of 100, tired under SPRINT_MIN_START)', !g.pool && g.tired && Math.abs(g.frac - 0.03) < 1e-9, g);
  const O2 = page(false, 60);
  check('4. without the pool, 60 stamina: not tired, rim 0.6', !sprintFuel(O2, 1000).tired && sprintFuel(O2, 1000).frac === 0.6);
}

// ── 5. ONE PHASE ─────────────────────────────────────────────────────────
{
  const S = page(true);
  C.sprintPool(S, 1);   /* the first shape */
  C.startSprint(S, 1, 'tap'); C.stopSprint(S, 'tap', 1);
  const shape = Object.keys(S._sprint).sort().join(',');
  /* the whole of a life: run, empty, refused, refill, run again, a correction, a rejoin */
  C.startSprint(S, 60000, 'tap');
  let r = runFor(S, 60000, 8000, 50);
  C.startSprint(S, r.t + 500, 'tap');
  C.updateSprint(S, r.t + 600, { moving: false, dtMs: 50 });
  const t2 = r.t + P.WAIT_MS + P.REFILL_MS * 0.6;
  C.sprintPool(S, t2);
  C.startSprint(S, t2, 'key');
  r = runFor(S, t2, 1000, 50);
  C.sprintPoolSay(S, { ms: 0, ph: 'spent', w: 0 }, r.t);
  sprintArcView(S, r.t + 100); sprintFuel(S, r.t + 100);
  C.sprintPoolSync(S, { ms: 3000, ph: 'refilling', w: 500 }, r.t + 200);
  C.sprintPoolSync(S, null, r.t + 300);
  const poolKeys = Object.keys(S).filter((k) => /pool|spent|empty|tired|lock/i.test(k));
  check('5. S holds one pool field, the phase (`_poolPhase`): no second boolean beside it', poolKeys.length === 1 && poolKeys[0] === '_poolPhase', poolKeys);
  const now = Object.keys(S._sprint).sort().join(',');
  check('5. S._sprint keeps its first shape (no pool field grown on it)', now === shape, { shape, now });
}

// ── 6. DRAWN ONLY ON A CHANGE ────────────────────────────────────────────
{
  const S = page(true);
  const st = drawStore();
  for (let t = 0; t < 10000; t += 100) drawNow(st, sprintArcView(S, 70000 + t).key, false);
  check(`6. ten seconds standing on a full pool, a look every 100 ms: drawn once (${st.draws} of ${st.looks})`, st.draws === 1, st);
  const S2 = page(true);
  const st2 = drawStore();
  C.startSprint(S2, 100000, 'tap');
  let t = 100000, ended = false;
  for (let el = 0; el < 20000; el += 50) {
    t = 100000 + el;
    if (!ended && C.updateSprint(S2, t, { moving: true, dtMs: 50 }) === 'stop') ended = true;
    if (ended && el % 100 === 0) C.updateSprint(S2, t, { moving: false, dtMs: 50 });
    if (el % 100 === 0) drawNow(st2, sprintArcView(S2, t).key, false);
  }
  check(`6. a run to empty and the refill to full (20 s, 200 looks): at most 2 x STEPS + 4 draws (${st2.draws})`, st2.draws <= 2 * SPRINT_ARC.STEPS + 4 && st2.draws > 10, st2);
  check('6. ...and it ends hidden', sprintArcView(S2, t).key === 'off');
}

// ── 7. THE GEOMETRY ──────────────────────────────────────────────────────
{
  const g = sprintArcBox(80);
  check('7. the arc\'s inside edge clears the well by AIR', Math.abs((g.r - SPRINT_ARC.W / 2) - (40 + SPRINT_ARC.AIR)) < 1e-9, g);
  check('7. the box holds the stroke', Math.abs(g.box - 2 * (g.r + SPRINT_ARC.W / 2)) < 1e-9, g);
}

console.log(`\n${passes} passed, ${failures} failed`);
if (failures) process.exit(1);

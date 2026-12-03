/* ═══ v2.3.7022: THE SPRINT'S POOL, DRAWN AS A THIN ARC ROUND THE LEFT STICK (card SPR, PR 3) ═══
 *
 * The owner, 2026-12-02 (06:43 UTC): *"Maybe a dedicated sprint resource
 * pool could work ?"*; offered "it shows as a thin arc around the left
 * stick, no fourth HUD bar": *"Go on both"* (06:45 UTC).  PR 1 (v2.3.7020)
 * gave the page the pool (sprint.js sprintPool); since the controller's last
 * change (#2491) nothing on the left stick shows a sprint, so this arc is
 * the one sign of it.
 *
 * What it shows (sprintArcView), read from sprintPool(S, now) alone:
 *   - NOTHING while the pool is full and no sprint is on (`ready`),
 *     and nothing against a worker without the pool (stamina pays there, as
 *     before: the Sprint button's own arc and the energy blocks say it);
 *   - draining (running): a bright arc, emptying clockwise from the top;
 *   - refilling (stopped or walking, about 6 s to full after a 1 s wait):
 *     the same arc, fainter, filling back;
 *   - SPENT (ran empty: a walk until it is RESTART full again, about a
 *     quarter): RED, with a small notch at the quarter it must reach -- so
 *     the locked-out stretch reads unlike a pool that merely refills.
 *
 * DRAWN ONLY ON A CHANGE (drawOnChange.js; TRAPS 343): the arc's key is its
 * phase and its share in ARC.STEPS steps, so a full, idle pool draws nothing
 * and a run or a refill draws at most STEPS times in its 6 s.
 *
 * The Sprint button (`Button` in Settings' Sprint, and `?rimsprint=0`) fades
 * on the same read (sprintFuel): with the pool, its rim is the pool and it is
 * `tired` only while the pool is spent; without, it is the stamina, as before.
 *
 * Its only import is sprint.js (no React, no DOM): node tests it
 * (server/test/sprint-arc.test.mjs).
 */
import { sprintPool, sprintPoolOn, isSprinting, sprintArmed, SPRINT_POOL, SPRINT_MIN_START } from './sprint.js';

export const SPRINT_ARC = Object.freeze({
  STEPS: 40,      /* the share drawn in 40ths: a redraw every ~150 ms of a 6 s run, none while it holds */
  W: 3,           /* the stroke, CSS px: "thin" */
  AIR: 2,         /* px between the stick's well and the arc's inside edge */
});

/* the arc's colours: a cool blue, never the stick's gold (it would vanish on
   the housing's ring) nor orange (the owner, card OG part 25: "there's a
   strange orangish effect after I use the left joystick remove that") */
export const ARC_COLOR = Object.freeze({
  draining: 'rgba(140,224,255,.95)',
  refilling: 'rgba(140,224,255,.6)',
  spent: 'rgba(232,78,62,.95)',
  track: 'rgba(8,12,16,.45)',
  spentTrack: 'rgba(232,78,62,.3)',
  notch: 'rgba(255,255,255,.9)',
});

/** What the arc draws, as plain data: { shown, ph, frac, key }.  `frac` in
 *  ARC.STEPS steps; `key` everything drawn ('off' while hidden). */
export function sprintArcView(S, now) {
  const p = sprintPool(S, now);
  const dead = !!(S && S.rpg && typeof S.rpg.hp === 'number' && S.rpg.hp <= 0);
  const shown = !!p.on && !dead && (p.ph !== 'ready' || sprintArmed(S) || isSprinting(S));
  if (!shown) return { shown: false, ph: p.ph, frac: 1, key: 'off' };
  const n = SPRINT_ARC.STEPS;
  const frac = Math.max(0, Math.min(1, Math.round(p.frac * n) / n));
  /* a sprint on a full pool, its first frame: draining, drawn full */
  const ph = p.ph === 'ready' ? 'draining' : p.ph;
  return { shown: true, ph, frac, key: ph + '|' + frac };
}

/** The arc's geometry round a well `d` px across: { r, box } -- the stroke's
 *  radius and the square box that holds it. */
export function sprintArcBox(d) {
  const A = SPRINT_ARC;
  const r = d / 2 + A.AIR + A.W / 2;
  return { r, box: 2 * (r + A.W / 2) };
}

/** The Sprint button's fuel: { frac, tired, pts }.  With the pool (PR 1),
 *  the pool's share, tired while it is spent (a tap would be refused);
 *  without, the stamina and SPRINT_MIN_START, as before. */
export function sprintFuel(S, now) {
  const on = sprintArmed(S);
  if (sprintPoolOn(S)) {
    const p = sprintPool(S, now);
    return { frac: p.frac, tired: !on && (p.ph === 'spent' || p.ms <= 0), pts: Math.round(p.frac * 100), pool: true };
  }
  const R = (S && S.rpg) || {};
  const max = R.maxStamina > 0 ? R.maxStamina : 100;
  const st = typeof R.stamina === 'number' ? Math.max(0, Math.min(max, R.stamina)) : 0;
  return { frac: st / max, tired: !on && st < SPRINT_MIN_START, pts: Math.round(st), pool: false };
}

/* the quarter a spent pool must reach, for the notch */
export const ARC_RESTART = SPRINT_POOL.RESTART;

/* ═══ v2.3.7165: THE NEW BRO'S FRAME TIMES (?newbro=1, card ART) ═══
 * The owner, of running right: "Can you slow down east jog a bit just the
 * frame to frame not the run speed. Maybe quicker transition specifically
 * for just when heel strikes ground and transitions to next frame where foot
 * is flat too", then "Just time the footsteps of east consistently with the
 * footsteps of south".  src/rendering/newBro.js gives every facing a loop of
 * one footstep's time (STEP_MS, south's) a boot it lands, and could give a
 * facing a short heel strike (HEEL_SHARE: the frames a boot lands on,
 * RUN.FOOT_FRAMES; running right had 0.6 until the owner: "Actually just
 * let each frame progress at the same speed on east"; the shares are still
 * held here, at 0.6, for a facing given one again).  This fails:
 *
 *   1. the frames' ends not rising to exactly 1 (a loop that skips or holds);
 *   2. a heel strike not shorter than every other frame, or the others not
 *      all alike;
 *   3. frameAt not walking every frame in order over one loop, nor the
 *      fraction of any loop share (a negative one: running backward);
 *   4. a share that makes no sense (none, all heels, an other frame of no
 *      time) taken: frameEnds gives null, the renderer's even frames stand;
 *   5. with the switch off (node: no page) anything but the even frame;
 *   6. a facing whose footsteps do not fall at south's pace (its loop over
 *      its landings not south's), times its FRAME_SLOW (v2.3.7166: the owner,
 *      "Try slowing down east frame speed by 50%": running right and left
 *      1.5, each frame as long as south's; no other facing slowed).
 * Break: newBro.js frameEnds `at += heels.includes(i) ? other : heel` ->
 * FAIL 2.
 */
import { jogPlant } from '../../src/rendering/jogPlant.js';
import { newBroSize, frameEnds, frameAt, newBroFrameAt, newBroLoopMs, STEP_MS, FRAME_SLOW } from '../../src/rendering/newBro.js';   /* v2.3.7166: + FRAME_SLOW */
import * as RUN from '../../src/rendering/newBroRun.js';

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600)));
};

check('profile keeps standing and hit size, trims the jog and preserves the shorter cut', ['east','west'].every(d =>
  newBroSize('stand',d) === 1 && newBroSize('jog',d) === 0.95 &&
  newBroSize('hit',d) === 1 && newBroSize('swing',d) === 1.13) && newBroSize('swing','northeast') === 1);
const heights = Object.entries(RUN.ROWS).map(([d, r]) => (r.feet - r.crown + 1) * newBroSize('jog',d));
check('all five running silhouettes fit within 7% of one another', Math.max(...heights) < 1.07 * Math.min(...heights), heights);
for (const [dir, fc] of Object.entries(RUN.FRAMES)) {
  const display = {};
  let t = 0;
  const step = (i, rev=false, air=false) => {
    const plant = jogPlant(display, RUN.FOOT_FRAMES[dir], dir, i, fc, rev, t += 10, 900, air);
    display._animPose = 'jog';
    display._animDir = dir;
    return plant;
  };
  const heard = Array.from({length:fc}, (_,i)=>i).filter(i=>step(i) && !step(i));
  check(dir + ' sounds only on planted frames', String(heard) === String(RUN.FOOT_FRAMES[dir]), heard);
  const f = RUN.FOOT_FRAMES[dir][0];
  check(dir + ' no midair or extra landing step', !step(f,true,true) && !step(f,true));
}
{
  const d = { _animPose:'jog', _animDir:'east' };
  const foot = (f, rev=false) => jogPlant(d, [0,6], 'east', f, 12, rev, t += 85, 1100, false);
  let t = 0;
  check('catch skipped plant, skip reversal seek', !foot(5) && foot(7) && !foot(9,true) && foot(5,true));
  d._animDir = 'north';
  check('turn cannot cross old sheet contacts', !foot(1,true));
  d._animDir = 'east'; d._animPose = 'stand';
  check('restart cannot cross stale contacts', !foot(11,true));
}
const heels = RUN.FOOT_FRAMES.east;
const ends = frameEnds(8, heels, 0.6);
check('1: the ends rise to exactly 1', !!ends && ends.length === 8 && ends[7] === 1 && ends.every((e, i) => i === 0 || e > ends[i - 1]), ends);
const len = ends.map((e, i) => e - (i ? ends[i - 1] : 0));
const others = len.filter((_, i) => !heels.includes(i));
check('2: a heel strike is shorter than every other frame', heels.every((h) => others.every((o) => len[h] < o)), len);
check('2: the other frames are alike', others.every((o) => Math.abs(o - others[0]) < 1e-9), others);
check('2: a heel strike is 0.6 of an even frame', heels.every((h) => Math.abs(len[h] - 0.6 / 8) < 1e-9), len);

const seen = [];
for (let k = 0; k < 400; k++) { const f = frameAt(ends, k / 400); if (seen[seen.length - 1] !== f) seen.push(f); }
check('3: one loop walks every frame in order', seen.join() === '0,1,2,3,4,5,6,7', seen);
check('3: the fraction of a loop share is read', frameAt(ends, 3.01) === frameAt(ends, 0.01) && frameAt(ends, -0.01) === 7, [frameAt(ends, 3.01), frameAt(ends, -0.01)]);

check('4: no heels: even frames stand', frameEnds(8, [], 0.6) === null);
check('4: all heels: even frames stand', frameEnds(2, [0, 1], 0.6) === null);
check('4: an other frame of no time: even frames stand', frameEnds(2, [0], 2) === null);
check('4: a heel out of the loop is not one', frameEnds(8, [9], 0.6) === null);

check('5: switch off, the even frame', newBroFrameAt('east', 0.01, 8, 5) === 5);
const SRC = { west: 'east', northwest: 'northeast', southeast: 'southwest' };
const pace = ['south', 'southwest', 'east', 'northeast', 'north', 'west', 'northwest', 'southeast'].map((d) => [d, newBroLoopMs(d) / RUN.FOOT_FRAMES[d].length / (FRAME_SLOW[SRC[d] || d] || 1)]);
check("6: every facing's footsteps at south's pace, times its FRAME_SLOW", pace.every(([, p]) => Math.abs(p - STEP_MS) < 1e-9) && Math.abs(STEP_MS - RUN.LOOP_MS / RUN.FOOT_FRAMES.south.length) < 1e-9, pace);
/* v2.3.7166: running right's frames as long as south's (12 over its loop against south's 8) */
const frameMs = (d) => newBroLoopMs(d) / RUN.FRAMES[SRC[d] || d];
check("6: running right's frames 1.5 x as long as before, as long as south's", FRAME_SLOW.east === 1.5 && Object.keys(FRAME_SLOW).join() === 'east'
  && Math.abs(frameMs('east') - frameMs('south')) < 0.5, [frameMs('east'), frameMs('south')]);
check('6: running right and left alike', newBroLoopMs('east') === newBroLoopMs('west'), [newBroLoopMs('east'), newBroLoopMs('west')]);

console.log(failed ? `\n${failed} FAIL` : '\nall ok');
process.exit(failed ? 1 : 0);

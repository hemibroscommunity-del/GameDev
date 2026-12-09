/* ═══ v2.3.7165: THE NEW BRO'S FRAME TIMES (?newbro=1, card ART) ═══
 * The owner, of running right: "Can you slow down east jog a bit just the
 * frame to frame not the run speed. Maybe quicker transition specifically
 * for just when heel strikes ground and transitions to next frame where foot
 * is flat too".  src/rendering/newBro.js gives a facing its own loop at the
 * walk (LOOP_AT_WALK) and a short heel strike (HEEL_SHARE: the frames a boot
 * lands on, RUN.FOOT_FRAMES).  This fails:
 *
 *   1. the frames' ends not rising to exactly 1 (a loop that skips or holds);
 *   2. a heel strike not shorter than every other frame, or the others not
 *      all alike;
 *   3. frameAt not walking every frame in order over one loop, nor the
 *      fraction of any loop share (a negative one: running backward);
 *   4. a share that makes no sense (none, all heels, an other frame of no
 *      time) taken: frameEnds gives null, the renderer's even frames stand;
 *   5. with the switch off (node: no page) anything but the even frame.
 * Break: newBro.js frameEnds `at += heels.includes(i) ? other : heel` ->
 * FAIL 2.
 */
import { frameEnds, frameAt, newBroFrameAt, newBroLoopMs } from '../../src/rendering/newBro.js';
import * as RUN from '../../src/rendering/newBroRun.js';

let failed = 0;
const check = (name, ok, detail) => {
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 600)));
};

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
check('5: switch off still knows the loop: east and its mirror alike', newBroLoopMs('east') === newBroLoopMs('west') && newBroLoopMs('north') === RUN.LOOP_MS, [newBroLoopMs('east'), newBroLoopMs('west'), newBroLoopMs('north')]);

console.log(failed ? `\n${failed} FAIL` : '\nall ok');
process.exit(failed ? 1 : 0);

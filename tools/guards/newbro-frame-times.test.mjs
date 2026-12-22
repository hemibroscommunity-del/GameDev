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
 *   5. a sheet with no heel adjustment overriding the renderer's frame;
 *   6. a facing whose footsteps do not fall at south's pace, including
 *      the longer east strip and its west mirror.
 * Break: newBro.js frameEnds `at += heels.includes(i) ? other : heel` ->
 * FAIL 2.
 */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { jumpFrame } from '../../src/game/jump.js';
import { jogPlant } from '../../src/rendering/jogPlant.js';
import { newBroSize, frameEnds, frameAt, newBroFrameAt, newBroLoopMs, STEP_MS } from '../../src/rendering/newBro.js';
import * as RUN from '../../src/rendering/newBroRun.js';
import { ROLES } from '../../src/rendering/newBroRoles.js';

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
// v2.3.7087: no hand-off at a passing pose or when wrapping. The
// opposite hand comes through half a cycle later on the same path.
const hands = RUN.HANDS['jog-east'];
const count = RUN.FRAMES.east;
check('each arm swings through both steps without changing sides', hands.length === count &&
  hands.every(({ r, l }, i) => {
    const next = hands[(i+1)%count].r;
    return String(hands[(i+count/2)%count].r) === String(l) &&
      Math.hypot(r[0]-next[0], r[1]-next[1]) < 26;
  }) && hands[0].r[0] > hands[0].l[0] && hands[count/2].r[0] < hands[count/2].l[0]);
check('jump moves from toe-off to the reaching heel on each profile sheet',
  [count,28].every((n,k) => [0,.2,.55,.9].map(t=>jumpFrame('east',n,t)).join() ===
    ['5,7,8,9','13,1,3,4'][k]));

// The glove above the steel must stay on the near hand throughout the
// crossing, including when the other hand passes behind the torso.
const strip = name => decodePng8(readFileSync(new URL('../../public/sprites/newbro/' + name + 'run-east.png', import.meta.url)), inflateSync);
const [body, arms] = await Promise.all([strip(''), strip('gear/arms/')]);
// v2.3.7480: west mirrors this same strip. Even without a chest plate
// every recolourable trouser pixel must sit behind opaque greaves.
const legs = await strip('gear/legs/');
const pants = ROLES['run-east'].roles;
check('all east and west stride frames cover the trousers through the hip',
  legs.w === body.w && legs.h === body.h && body.idx.some(c => pants[c] === '2') &&
  body.idx.every((c, i) => pants[c] !== '2' || legs.alpha[legs.idx[i]] === 255));
const visible = (image, i, [x, y]) => image.alpha[image.idx[(y >> 1)*image.w + i*128 + (x >> 1)]] > 127;
check('painted hands stay on the body, near fist in front of the breastplate', [body,arms].every(img =>
  img.w === count*128 && img.h === 128) && hands.every(({ r,l }, i) =>
    visible(body, i, r) && visible(body, i, l) && visible(arms, i, r)) &&
  [0,count/2].every(start => hands.slice(start,start+count/2).some(({ l }, j) => !visible(arms, j+start, l))));

// Exercise the optional heel timing on a real eight-frame strip.
const heels = RUN.FOOT_FRAMES.south;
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

check('5: keep the even frame', newBroFrameAt('east', 0.01, RUN.FRAMES.east, 5) === 5);
const pace = Object.entries(RUN.FOOT_FRAMES).map(([dir, contacts]) => [dir, newBroLoopMs(dir) / contacts.length]);
check("6: every facing averages one step per south step", pace.every(([, p]) => Math.abs(p - STEP_MS) < 1e-9)
  && Math.abs(STEP_MS - RUN.LOOP_MS / RUN.FOOT_FRAMES.south.length) < 1e-9, pace);

// Sample a complete south stride at phone frame rates. Both side views
// should show every drawing and land twice in that same span.
for (const dir of ['east', 'west']) for (const hz of [30, 60]) {
  const display = { _animPose: 'jog', _animDir: dir };
  const count = RUN.FRAMES.east;
  const cycle = newBroLoopMs(dir);
  const seen = new Set(), steps = [];
  for (let i = 0; i * 1000 / hz < RUN.LOOP_MS; i++) {
    const now = i * 1000 / hz;
    const phase = now / cycle;
    const frame = newBroFrameAt(dir, phase, count, Math.floor(phase * count) % count);
    seen.add(frame);
    if (jogPlant(display, RUN.FOOT_FRAMES[dir], dir, frame, count, false, now, cycle, false)) steps.push(now);
  }
  check(`6: ${dir} at ${hz} Hz shows all frames with two evenly spaced contacts`,
    seen.size === count && steps.length === 2 && Math.abs(steps[1] - steps[0] - STEP_MS) < 1000 / hz,
    { frames: [...seen], steps });
}

console.log(failed ? `\n${failed} FAIL` : '\nall ok');
process.exit(failed ? 1 : 0);

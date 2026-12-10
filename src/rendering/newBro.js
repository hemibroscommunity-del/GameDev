/* ═══ v2.3.7165: ?newbro=1, THE NEW BRO'S RUN IN THE GAME (card ART) ═══
 *
 * docs/CHARACTER-REMAKE-PLAN.md part 5, step 5 (part 9, job 5): the proof's
 * switch.  The owner's new mannequin was built in 3D from his own three views
 * and his run rendered in the game's five facings
 * (tools/art/figure-render/, `render.mjs --views`): a real runner's run,
 * motion capture put on his figure (`--motion`, ./mocap.js there; the owner
 * of the run first keyed by hand: "very very rough"), then laid in by
 * `newbro-lay-in.py`: public/sprites/newbro/run-<dir>.png (12 frames of 128,
 * 256 colours) and ./newBroRun.js (what the game measures off a run, per
 * frame: the head box, the crown, the fists, the rows, the feet's frames,
 * the loop).  Then the owner chose DRAWN frames (method C: "nano banana 3
 * sprite sheets in 2d would just be better"): a facing drawn as a strip by
 * an image maker is laid in by `newbro-strip.py` in place of its render:
 * all five now the owner's own, 8 frames a facing, running right 12
 * (v2.3.7165: "Try this instead for east run"; its frames show shorter,
 * its footsteps still at south's pace: newBroLoopMs) (the render's size and
 * loop kept: newBroRun.js SCALE, LOOP_MS): first from ChatGPT, then the
 * owner moved to Gemini ("Change of plan here's Geminis first south run
 * strip"), and all five are Gemini's now (newBroRun.js's notes name each
 * facing's strip).
 *
 * With the switch on, his run REPLACES today's, for everyone this page draws
 * (you, other players, townsfolk walking: they all walk on the bro's run),
 * and today's run is NEVER loaded beside it (the memory law): its sheets,
 * its colour-number sheets, its armour and head overlays are not asked for.
 * What the proof leaves out, on purpose (the owner judges the motion and the
 * look, not the dressing): no recolour (his own colours: skin, trousers,
 * boots), no shirt or armour over him while he runs, no drawings or eye
 * styles on him.  Hair, hats, beards and a weapon in his fist ride the new
 * frames' own measures.  Standing, the hit, the swing and the rest are
 * today's art: the run is the one motion the proof remakes.
 *
 * Off (the default), nothing here changes anything: every gate asks NEWBRO.
 */
import { sw } from '../game/switches.js';
import * as RUN from './newBroRun.js';

export const NEWBRO = (() => { try { return sw('newbro'); } catch (e) { return false; } })();

/** Is this pose the new run? (the jog, while the switch is on) */
export const newBroRun = (pose) => NEWBRO && pose === 'jog';
/** His run's sheet for a source facing (west, north-west and south-east are
 *  the game's mirrors, as today's). */
export const newBroRunUrl = (dir) => `/sprites/newbro/run-${dir}.png`;
/* ═══ v2.3.7165: A FACING'S OWN FRAME TIMES ═══
   The owner, of running right: "Can you slow down east jog a bit just the
   frame to frame not the run speed. Maybe quicker transition specifically
   for just when heel strikes ground and transitions to next frame where
   foot is flat too".  Only how long each drawn frame shows: his speed over
   the ground is the move's, untouched (the loop still follows it, as every
   facing's does: playerSprites jogCycle).  HEEL_SHARE is how long a frame a
   boot lands on (RUN.FOOT_FRAMES, the heel strike) shows against an even
   frame, the other frames sharing what it gives up.  West is east's mirror,
   so it runs the same.
   The loop: east's was made slower (900 ms, then 1100: "Slow down east
   frame to frame by about 50%"), then the owner: "Just time the footsteps
   of east consistently with the footsteps of south. Frames should be sped
   up a bit. It's hard for me to eyeball it."  So every facing's footsteps
   fall at south's pace: a loop is STEP_MS for each boot it lands
   (RUN.FOOT_FRAMES), south's loop over its two.
   Then, with running right's torso redrawn: "Actually just let each frame
   progress at the same speed on east. I want to see what that feels like
   now".  So no facing has a heel share (east's was 0.6): every frame shows
   alike, the footsteps still at south's pace.  The shares stay (frameEnds)
   for a facing given one again: a row here, e.g. `east: 0.6`. */
const MIRROR = Object.freeze({ west: 'east', northwest: 'northeast', southeast: 'southwest' });
const HEEL_SHARE = Object.freeze({});
const srcDir = (dir) => MIRROR[dir] || dir;
/** A footstep's time at the walk, ms: south's (its loop over its landings). */
export const STEP_MS = RUN.LOOP_MS / ((RUN.FOOT_FRAMES.south || [0, 0]).length || 2);

/** A facing's loop at the walk, ms: a footstep's time for each boot it
 *  lands, so its footsteps fall at south's pace. */
export const newBroLoopMs = (dir) => {
  const land = RUN.FOOT_FRAMES[srcDir(dir)];
  return land && land.length ? STEP_MS * land.length : RUN.LOOP_MS;
};

/** Where each frame of a loop of `n` ends, a 0..1 share of the loop: the
 *  frames in `heels` get `heel` of an even frame, the others the rest. */
export function frameEnds(n, heels, heel) {
  const h = heels.filter((i) => Number.isInteger(i) && i >= 0 && i < n).length;
  if (!(n > 0) || !(heel > 0) || !h || h >= n) return null;
  const other = (n - h * heel) / (n - h);
  if (!(other > 0)) return null;
  const ends = [];
  let at = 0;
  for (let i = 0; i < n; i++) { at += heels.includes(i) ? heel : other; ends.push(at / n); }
  ends[n - 1] = 1;
  return ends;
}
/** The frame a loop's share `t` (any real: its fraction is used) falls in. */
export function frameAt(ends, t) {
  const ph = ((t % 1) + 1) % 1;
  for (let i = 0; i < ends.length; i++) if (ph < ends[i]) return i;
  return ends.length - 1;
}
/* made once, frozen (never changed after: not the page's state) */
const ENDS = Object.freeze(Object.assign(Object.create(null), Object.fromEntries(Object.keys(HEEL_SHARE)
  .map((d) => [d, frameEnds(RUN.FRAMES[d], RUN.FOOT_FRAMES[d] || [], HEEL_SHARE[d])]).filter(([, e]) => e))));
/** His run's frame for a facing at loop share `t` (backward: the loop's
 *  share run back, so the heel strike stays short): a facing with frame
 *  times of its own, by them; any other (or the switch off, or a sheet of
 *  another count), `even`, the frame the renderer picked as before. */
export function newBroFrameAt(dir, t, fc, even) {
  if (!NEWBRO) return even;
  const ends = ENDS[srcDir(dir)];
  return ends && ends.length === fc ? frameAt(ends, t) : even;
}

/* The run's tables, his measures in place of today's run's (tables/look.js
   BODY_DIR_SCALE.jog, BODY_ROWS.jog, NECK_ROWS.jog, JOG_FOOT_FRAMES), asked
   where they are read (leaves/entity-look.js bodyRows, bodyDirScale,
   figureSwimLine; entityRenderer's footfalls): the tables themselves stay
   today's, untouched.  One scale for every facing: his figure is the same
   height in each, where today's art needed one a facing. */
/** His size, every facing. */
export const NEWBRO_SCALE = RUN.SCALE;
/** His crown and feet rows for a facing (256 units, the cycle's median). */
export const newBroRows = (dir) => RUN.ROWS[dir] || RUN.ROWS.south;
/** His neck rows by facing (the swim's waterline). */
export const NEWBRO_NECK_ROWS = RUN.NECK_ROWS;
/** The run's frames a boot lands on, in a facing: his with the switch on,
 *  today's (`table`, JOG_FOOT_FRAMES) without.  v2.3.7165: by facing, as
 *  today's: a drawn facing (./newbro-strip.py) has its own count of frames
 *  and its own landings, the rendered ones the render's. */
export const jogFootFrames = (table, dir) => (NEWBRO ? (RUN.FOOT_FRAMES[dir] || RUN.FOOT_FRAMES.south) : (table[dir] || table.south));

/* ═══ v2.3.7165: HIS HEAD PIECES ON HIS RUN ═══
   The owner: "East run still looks a little weird I think objects like hats
   sit a little small on it?".  A hat, hair, a beard, glasses and eyes were
   fitted to TODAY's run, facing by facing (scaleByPose.jog, poseNudge.jog,
   entity-look hatPoseTune, entityRenderer hairPoseTune, and the blanket 0.67
   running right and left that cancelled today's 1.25 body there): on his run
   they sat 13% small running right (21% on the worst hat) and 23% big
   running down-left, against how each sits standing.  On his run they are
   fitted as STANDING (that facing's own owner-dialled sizes, nudges and
   tunes), then sized by his running head over his standing head
   (newBroRun.js HEAD_FIT, measured by ./newbro-strip.py), and pinned to his
   run's crown as before. */
/** The pose a head piece is fitted as: standing, on his run; else its own. */
export const traitPose = (pose) => (newBroRun(pose) ? 'stand' : pose);
/** On his run, a head piece's size over its size standing in that facing
 *  (his running head over his standing head); 1 anywhere else. */
export const newBroHeadFit = (pose, dir) => (newBroRun(pose) ? ((RUN.HEAD_FIT && RUN.HEAD_FIT[srcDir(dir)]) || 1) : 1);

/** body-anchors.json as loaded, with his run's head boxes in it. */
export function newBroBodyAnchors(table) {
  if (NEWBRO && table) Object.assign(table, RUN.BODY_ANCHORS);
  return table;
}
/** body-tops.json as loaded, with his run's crowns in it. */
export function newBroBodyTops(table) {
  if (NEWBRO && table) Object.assign(table, RUN.BODY_TOPS);
  return table;
}
/** anchors.json as loaded, with his run's fists and head in it. */
export function newBroHands(table) {
  if (NEWBRO && table) Object.assign(table, RUN.HANDS);
  return table;
}

/* A colour-number set's sheets of today's run, never loaded with the switch
   on: the body's run (`jog-<dir>`), its head overlays (`jog-<dir>-head`), the
   walking armour's (`chest-jog-<dir>`, `legs-jog-<dir>`, ...).  The legs the
   sword and bow stand-ins wear while moving (`standinlegs`) are the swing's,
   a motion of their own: kept. */
const RUN_SETS = new Set(['body', 'bodyheads', 'gearwalk']);
/** A set's manifest as fetched, less today's run with the switch on. */
export function newBroLookManifest(setName, m) {
  if (!NEWBRO || !m || !m.sheets || !RUN_SETS.has(setName)) return m;
  const sheets = Object.create(null);
  for (const k of Object.keys(m.sheets)) if (!/(^|-)jog(-|$)/.test(k)) sheets[k] = m.sheets[k];
  return { ...m, sheets };
}

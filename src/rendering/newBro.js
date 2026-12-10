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
 * frames' own measures.  The hit, the swing and the rest are today's art:
 * his run and (v2.3.7165) his standing are what the proof remakes, his
 * standing on the same terms (HIS STANDING, below).
 *
 * Off (the default), nothing here changes anything: every gate asks NEWBRO.
 */
import { sw } from '../game/switches.js';
import * as RUN from './newBroRun.js';
import * as STAND from './newBroStand.js';   /* v2.3.7165: his standing (tools/art/figure-render/newbro-stand.py) */
import { FACINGS as BEARD_FACINGS } from './newBroBeard.js';   /* v2.3.7165: his beard (tools/art/figure-render/newbro-beard.py) */

export const NEWBRO = (() => { try { return sw('newbro'); } catch (e) { return false; } })();

/** Is this pose the new run? (the jog, while the switch is on) */
export const newBroRun = (pose) => NEWBRO && pose === 'jog';
/** His run's sheet for a source facing (west, north-west and south-east are
 *  the game's mirrors, as today's). */
export const newBroRunUrl = (dir) => `/sprites/newbro/run-${dir}.png`;
/* ═══ v2.3.7165: HIS STANDING ═══
   The owner, after his run: "yes let's do standing next"; then Gemini's
   five standing figures (2026-12-10: "How about this"), laid in by
   tools/art/figure-render/newbro-stand.py: public/sprites/newbro/
   stand-<dir>.png, one frame of 128 a facing as today's standing is one,
   and ./newBroStand.js (his rows, neck, head box, crown, fists, head fit).
   With the switch on his standing REPLACES today's as his run replaced
   today's run, and with the same terms: today's standing never loaded
   beside it, nothing fitted to today's standing frame drawn over him (no
   recolour, shirt, armour, drawings, eye styles), hair, hats, beards and a
   weapon in his fist riding his frame's own measures. */
/** Is this pose his standing? (the stand, while the switch is on) */
export const newBroStand = (pose) => NEWBRO && pose === 'stand';
/** Is this pose one of his drawn ones (his run or his standing)? */
export const newBroPose = (pose) => newBroRun(pose) || newBroStand(pose);
/** His standing's sheet for a source facing (the mirrors as today's). */
export const newBroStandUrl = (dir) => `/sprites/newbro/stand-${dir}.png`;
/** His sheet for a drawn pose and source facing. */
export const newBroUrl = (pose, dir) => (pose === 'stand' ? newBroStandUrl(dir) : newBroRunUrl(dir));
/** Is his drawn frame the one this figure shows in this pose: his run, or
 *  his standing AS DRAWN (not a pose that only borrows the standing's
 *  measures, as the roll's head pieces do: entityRenderer _placeTrait)? */
export const newBroDrawn = (pose, display) => newBroPose(pose) && !!display && display._animPose === pose;
/* His standing's measures are kept under keys of their own, `newstand-<dir>-0`
   (body-tops, body-anchors) and `newstand-<dir>` (anchors.json's fists):
   today's `stand-<dir>` keys are the reference other poses read while
   TODAY's art is drawn (the roll's head pieces placed as standing, then
   carried; a pose with no crown of its own, headCrowns.js; a cape's fit to
   today's standing crown; the menus' portrait), so they stay today's.  His
   run's frames had no such readers: his run's keys are `jog-<dir>-<i>`. */
const NEW_STAND = 'newstand';
/** The pose a figure's measures are looked up by: his standing's own keys
 *  while his standing is the frame drawn, else the pose. */
export const newBroKeyPose = (pose, display) => (newBroStand(pose) && newBroDrawn(pose, display) ? NEW_STAND : pose);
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
/** His crown and feet rows for a drawn pose and facing (256 units: his
 *  run's, the cycle's median; standing, his one frame's). */
export const newBroRows = (pose, dir) => (pose === 'stand'
  ? (STAND.ROWS[srcDir(dir)] || STAND.ROWS.south)
  : (RUN.ROWS[dir] || RUN.ROWS.south));
/** His neck rows by facing, for a drawn pose (the swim's waterline). */
export const newBroNeckRows = (pose) => (pose === 'stand' ? STAND.NECK_ROWS : RUN.NECK_ROWS);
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
/** On his run or his standing, a head piece's size over its size on
 *  today's standing in that facing (his head over today's standing head:
 *  newBroRun.js / newBroStand.js HEAD_FIT); 1 anywhere else.  v2.3.7165:
 *  standing too, now his standing is drawn (his head 0.74-0.86 of today's);
 *  `pose` is the key pose (newBroKeyPose): his standing's only while drawn,
 *  never the roll's borrowed standing. */
export const newBroHeadFit = (pose, dir) => {
  const fit = newBroRun(pose) ? RUN.HEAD_FIT : (NEWBRO && pose === NEW_STAND) ? STAND.HEAD_FIT : null;
  return (fit && fit[srcDir(dir)]) || 1;
};

/** body-anchors.json as loaded, with his run's and standing's head boxes in it. */
export function newBroBodyAnchors(table) {
  if (NEWBRO && table) Object.assign(table, RUN.BODY_ANCHORS, STAND.BODY_ANCHORS);
  return table;
}
/** body-tops.json as loaded, with his run's and standing's crowns in it. */
export function newBroBodyTops(table) {
  if (NEWBRO && table) Object.assign(table, RUN.BODY_TOPS, STAND.BODY_TOPS);
  return table;
}
/** anchors.json as loaded, with his run's and standing's fists and head in it. */
export function newBroHands(table) {
  if (NEWBRO && table) Object.assign(table, RUN.HANDS, STAND.HANDS);
  return table;
}

/* A colour-number set's sheets of today's run, never loaded with the switch
   on: the body's run (`jog-<dir>`), its head overlays (`jog-<dir>-head`), the
   walking armour's (`chest-jog-<dir>`, `legs-jog-<dir>`, ...).  The legs the
   sword and bow stand-ins wear while moving (`standinlegs`) are the swing's,
   a motion of their own: kept.  v2.3.7165: and today's standing's: the
   body's (`stand-<dir>`), the shirt's and the standing armour's
   (`chest-stand-<dir>`, ...); and the shirt's run (`shirt/jog-<dir>`),
   a shirt being one of the things never worn over his. */
const DRAWN_SETS = new Set(['body', 'bodyheads', 'gearwalk', 'shirt']);
const DRAWN_KEY = /(^|-)(jog|stand)(-|$)/;
/** A set's manifest as fetched, less today's run and standing with the switch on. */
export function newBroLookManifest(setName, m) {
  if (!NEWBRO || !m || !m.sheets || !DRAWN_SETS.has(setName)) return m;
  const sheets = Object.create(null);
  for (const k of Object.keys(m.sheets)) if (!DRAWN_KEY.test(k)) sheets[k] = m.sheets[k];
  return { ...m, sheets };
}

/* ═══ v2.3.7165: HIS STANDING IN THE MENUS ═══
   The owner, offered the menus' figure or the next motion: "Go recommended"
   (the figure first, so he looks the same everywhere you see him).  The
   figure the menus draw (characterPortrait.js: the login screen's creator,
   the Bro window, the Equipment screen, the stat explainer, the codex) is
   his standing as the world draws it: his own picture, his crown and his
   fist, the head pieces sized by his head (newBroHeadFit, his standing's
   key), and nothing fitted to today's standing frame on him (no recolour,
   shirt, armour, cape, drawings, eye style, species).  From the menus'
   copy, portrait/stand-<dir>.png (./newbro-stand.py): the same picture
   made at the 256 frame's own size, as the menus draw today's traits from
   their `hi/` art (a canvas: nothing on the graphics chip).  Not on the two
   drawing screens (PlayerPaint, BodyInk pass `todaysBody`): they paint on
   today's body, and the drawings are not worn over his. */
/** Does this menus' figure draw him? (the switch on, and not a drawing screen) */
export const newBroPortrait = (opts) => NEWBRO && !(opts && opts.todaysBody);
/** The menus' copy of his standing for a facing (the mirrors as today's). */
export const newBroPortraitUrl = (dir) => `/sprites/newbro/portrait/stand-${srcDir(dir)}.png`;
/** His standing's crown, 256 units, for a facing. */
export const newBroStandTop = (dir) => STAND.BODY_TOPS[`${NEW_STAND}-${srcDir(dir)}-0`] || null;
/** His standing's key pose (anchors.json's fists, newBroHeadFit). */
export const NEWBRO_STAND_KEY = NEW_STAND;

/* ═══ v2.3.7165: HIS BEARD ═══
   The owner, of the menus' figure: "Beard needs replaced to fit new
   character and be occluded in frame 4 and 5 (just doesn't exist)".
   Today's beard is drawn for today's face and has no back views.  His is
   cut by tools/art/figure-render/newbro-beard.py from Gemini's edit of his
   own standing picture (the mannequin page's step 6): it sits on his face
   as drawn, and a facing it is hidden in (his back) has no picture and no
   anchor, so the placing hides it there by design (_placeTrait's 'design').
   It is the beard id `newbro-beard`, worn in place of 'beard' wherever his
   body is drawn (newBroDrawn: his run and his standing; a pose still on
   today's art keeps today's beard, as its body is today's), its files in
   public/sprites/newbro/beard/ (traitDir) and its meta.json placing it as
   any beard: anchored at his standing crown, sized 1 on his standing head
   (meta `scale` x newBroHeadFit), by his running head on his run.  In its
   own colour for now: no beard colour on him yet (its colour numbers are
   not baked: tools/art/head-bake.mjs reads the catalog).  Until the edit
   is laid in (./newBroBeard.js FACINGS empty) nothing changes: 'beard'
   stays 'beard'. */
const NEW_BEARD = 'newbro-beard';
export const NEWBRO_BEARD = NEW_BEARD;
/** The beard id to draw: his in place of 'beard' when his body is drawn and his beard is laid in. */
export const newBroBeard = (id, drawn) => (drawn && id === 'beard' && BEARD_FACINGS.length ? NEW_BEARD : id);
/** A head piece's folder (his beard's is his own). */
export const traitDir = (cat, id) => (cat === 'facialhair' && id === NEW_BEARD ? '/sprites/newbro/beard' : `/sprites/traits/${cat}/${id}`);
/** For the loading screen's catalog walk: his beard, when laid in and the switch on (the preload law). */
export const NEWBRO_BEARD_CATALOG = Object.freeze(NEWBRO && BEARD_FACINGS.length ? [{ id: NEW_BEARD }] : []);

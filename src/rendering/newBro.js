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
 * His own sheets carry ink, patterns and eye colour (newBroDetails.js).  (v2.3.7165: standing, his own armour and
 * tee, Gemini's edits of his standing picture: ./newBroGearSheets.js; the
 * owner: "I don't want it looking like a badly drawn cartoon".)  (v2.3.7165: and his colours were his own
 * until the owner asked "this is the mannequin that can be recolored ...
 * right?": a player's skin, trousers and boots go on him now by his own
 * palette, ./newBroLook.js; townsfolk keep his.)  Hair, hats, beards and a weapon in his fist ride the new
 * frames' own measures.  The rest are today's art: his run, (v2.3.7165) his
 * standing, his getting hit and his sword swing are what the proof remakes,
 * on the same terms (HIS STANDING, HIS GETTING HIT, HIS SWORD SWING, below).
 *
 * Classic uses the original figure in the current world.
 */
import { paintedTraitId } from './traits/paintedItems.js';
import { sw } from '../game/switches.js';
import { getBroStyle, onBroStyleChange } from '../game/broStyle.js';
import { PAINTED_WORLD } from '../game/paintedWorld.js';
import * as RUN from './newBroRun.js';
import * as STAND from './newBroStand.js';   /* v2.3.7165: his standing (tools/art/figure-render/newbro-stand.py) */
import { FACINGS as BEARD_FACINGS } from './newBroBeard.js';   /* v2.3.7165: his beard (tools/art/figure-render/newbro-beard.py) */
import * as HIT from './newBroHit.js';   /* v2.3.7165: his getting hit (tools/art/figure-render/newbro-hit.py) */
import * as SWING from './newBroSwing.js';   /* v2.3.7165: his sword swing (tools/art/figure-render/newbro-swing.py) */

const paintedAvailable = (() => { try { return sw('newbro') || PAINTED_WORLD; } catch (e) { return false; } })();
export const paintedBroStyle = (style = getBroStyle()) => paintedAvailable && style !== 'classic';

// Both the picker and the game use the original, unmodified sheets in Classic.
// Keep these bindings live until the loading screen commits to one set of
// sprites, anchors and masks. Never swap the tables under an active renderer.
export let NEWBRO = paintedBroStyle();
export function lockBroStyle() { stopPickerChanges(); }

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
   beside it, with clothing and drawings fitted to his own pose, hair,
   hats, beards and a
   weapon in his fist riding his frame's own measures. */
/** Is this pose his standing? (the stand, while the switch is on) */
export const newBroStand = (pose) => NEWBRO && pose === 'stand';
/* ═══ v2.3.7165: HIS GETTING HIT ═══
   The mannequin page's step 7 asked Gemini for his getting hit, one picture
   a direction, six frames (today's hit: playerSprites.js HIT_FRAMES, 250 ms);
   the owner sent the five back, laid in by tools/art/figure-render/
   newbro-hit.py: public/sprites/newbro/hit-<dir>.png and ./newBroHit.js (his
   rows, neck, crown, head box, his head's point; no fists, as today's hit has
   none).  With the switch on it REPLACES today's hit on the same terms as his
   run and standing (today's never loaded beside it; nothing fitted to today's
   frames drawn over him), once all five facings are laid in (FACINGS).
   His head turns as he flinches (up to 65 degrees), so his head pieces are
   carried with it, as the roll carries them (entityRenderer _placeTrait,
   flipHead.js): placed as they sit on his standing, then moved from his
   standing head's centre to the frame's and turned by its turn (newBroHit.js
   HEAD, found by the tool: his standing head matched in each frame). */
/** Is this pose his getting hit? (the hit, while the switch is on and his five are laid in) */
export const newBroHit = (pose) => NEWBRO && pose === 'hit' && HIT.FACINGS.length === 5;
/** Is this pose one of his drawn ones (his run, his standing, his getting hit)? */
export const newBroPose = (pose) => newBroRun(pose) || newBroStand(pose) || newBroHit(pose);
/** His standing's sheet for a source facing (the mirrors as today's). */
export const newBroStandUrl = (dir) => `/sprites/newbro/stand-${dir}.png`;
/** His sheet for a drawn pose and source facing. */
export const newBroUrl = (pose, dir) => (pose === 'stand' ? newBroStandUrl(dir) : pose === 'hit' ? `/sprites/newbro/hit-${dir}.png` : newBroRunUrl(dir));
/** Is his drawn frame the one this figure shows in this pose: his run, or
 *  his standing AS DRAWN (not a pose that only borrows the standing's
 *  measures, as the roll's head pieces do: entityRenderer _placeTrait)? */
export const newBroDrawn = (pose, display) => newBroPose(pose) && !!display && display._animPose === pose;
/* v2.3.7166: NO COPY OF HIS BARE BODY OVER HIS ARMOUR.  Today's hand cap
   (a circle of the body's own pixels drawn over a sword's grip, so the fist
   wraps it; v2.3.185) and arm capsule (the body's arm drawn over a slung
   shield running right; v2.3.200) copy the BODY's picture, and his armour
   is layers over his bare body, as the tee is (the cap stays off under the
   tee: v2.3.749).  So over his plate the cap stamped a round patch of bare
   skin at the grip: the owner, his south run, sword out, red skin, dark
   plate: "a big reddish blob by his hand where he holds sword ... It's just
   a badly cropped hole for the hand holding the sword so it's showing
   through his armor".  Neither copy while a piece of his armour is drawn
   over him (entityRenderer handCapEligible, useArmCapsule); bare, as before. */
const ARMOUR_LAYERS = ['_gearLegs', '_gearChest', '_gearArms'];
/** Is his body drawn with a piece of his armour over it? */
export const newBroDressed = (display) => !!display && newBroDrawn(display._animPose, display) && ARMOUR_LAYERS.some((k) => !!(display[k] && display[k].visible));
/* His standing's measures are kept under keys of their own, `newstand-<dir>-0`
   (body-tops, body-anchors) and `newstand-<dir>` (anchors.json's fists):
   today's `stand-<dir>` keys are the reference other poses read while
   TODAY's art is drawn (the roll's head pieces placed as standing, then
   carried; a pose with no crown of its own, headCrowns.js; a cape's fit to
   today's standing crown; the menus' portrait), so they stay today's.  His
   run's frames had no such readers: his run's keys are `jog-<dir>-<i>`. */
const NEW_STAND = 'newstand';
/** The pose a figure's measures are looked up by: his standing's own keys
 *  while his standing is the frame drawn, else the pose.  v2.3.7165: and
 *  while his getting hit is: its head pieces are placed as standing (his),
 *  then carried with his head (newBroHitHead). */
export const newBroKeyPose = (pose, display) => (newBroStand(pose) && (newBroDrawn(pose, display) || newBroDrawn('hit', display)) ? NEW_STAND : pose);
/** His head on frame `f` of his getting hit, sheet facing `dir` (unmirrored),
 *  while his getting hit is drawn: { x, y, turn, sx, sy } as the roll's
 *  (flipHead.js flipHeadAt: the frame's head centre, its turn, radians
 *  clockwise, and his standing head's centre, 256 units); else null. */
export function newBroHitHead(pose, dir, f, display) {
  const t = newBroDrawn(pose, display) && pose === 'hit' ? HIT.HEAD[dir] : null;
  const r = t && t.frames[f | 0];
  return r ? { x: r[0], y: r[1], turn: r[2], sx: t.stand[0], sy: t.stand[1] } : null;
}
// A hood turns with the head while the two loose panels hang from the
// shoulders. The hood mask uses this same transform to clip long hair.
export function newBroSeatHood(s, sb, turn, mirror, nowTop, standTop, ds) {
  const m = mirror ? -1 : 1;
  s.anchor.set(standTop[0] / 256, standTop[1] / 256);
  s.x = sb.x + (nowTop[0] - 128) * Math.abs(sb.scale.x) * m / ds;
  s.y = sb.y + (nowTop[1] - 128) * Math.abs(sb.scale.y) / ds;
  s.rotation = turn.turn * m;
}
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
   for a facing given one again: a row here, e.g. `east: 0.6`.
   v2.3.7166: then, after it landed: "I think east jog can be better by just
   removing some frames from that run. It looks silly"; twelve frames cut to
   eight, then nine, and the owner: "No the before looks better ... I think
   the problem isn't with the animation I think it's with the speed it's set
   per frame. Try slowing down east frame speed by 50%".  Its twelve frames
   over two footsteps at south's pace each showed 62 ms, south's eight 92:
   FRAME_SLOW makes a facing's every frame that many times as long (its
   loop, so its footsteps too: his speed over the ground is still the
   move's).  Running right, 1.5: each frame 92 ms, as south's. */
const MIRROR = Object.freeze({ west: 'east', northwest: 'northeast', southeast: 'southwest' });
const HEEL_SHARE = Object.freeze({});
/** A facing's frames shown this many times as long (v2.3.7166: the owner's "slowing down east frame speed by 50%"). */
export const FRAME_SLOW = Object.freeze({ east: 1.5 });
const srcDir = (dir) => MIRROR[dir] || dir;
/** A footstep's time at the walk, ms: south's (its loop over its landings). */
export const STEP_MS = RUN.LOOP_MS / ((RUN.FOOT_FRAMES.south || [0, 0]).length || 2);

/** A facing's loop at the walk, ms: a footstep's time for each boot it
 *  lands, so its footsteps fall at south's pace; times its FRAME_SLOW
 *  (v2.3.7166: running right and left, 1.5). */
export const newBroLoopMs = (dir) => {
  const land = RUN.FOOT_FRAMES[srcDir(dir)];
  return (land && land.length ? STEP_MS * land.length : RUN.LOOP_MS) * (FRAME_SLOW[srcDir(dir)] || 1);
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
   today's, untouched. */
export const NEWBRO_SCALE = RUN.SCALE;

/* v2.3.7461: the side jog already averages 2,581 opaque pixels against
   1,982–2,242 in the other runs. Take the extra bulk out of both profiles
   around the planted foot. Standing art is exactly 94 px tall in all views.
   The shorter, 85 px sword swing still needs its own correction. */
// A side stride shows both legs in profile. Narrow its whole outfit around
// the centre line without changing height, foot contact or the nameplate.
export const profileWidth = (pose, dir) => NEWBRO && pose === 'jog' && srcDir(dir) === 'east' ? .9 : 1;
export const usePaintedHead = (pose, display) => newBroDrawn(pose,display)
  || (NEWBRO && (pose === 'fish' || pose === 'mine' || pose === 'pickup'));
export function newBroSize(pose, dir) {
  if (srcDir(dir) !== 'east') return 1;
  if (pose === 'swing') return 1.13;
  return pose === 'jog' ? 0.95 : 1;
}
/** His crown and feet rows for a drawn pose and facing (256 units: his
 *  run's, the cycle's median; standing, his one frame's). */
export const newBroRows = (pose, dir) => (pose === 'stand'
  ? (STAND.ROWS[srcDir(dir)] || STAND.ROWS.south)
  : pose === 'hit' ? (HIT.ROWS[srcDir(dir)] || HIT.ROWS.south)   /* v2.3.7165: his getting hit's */
    : (RUN.ROWS[srcDir(dir)] || RUN.ROWS.south));
/** His neck rows by facing, for a drawn pose (the swim's waterline). */
export const newBroNeckRows = (pose) => (pose === 'stand' ? STAND.NECK_ROWS : pose === 'hit' ? HIT.NECK_ROWS : RUN.NECK_ROWS);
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
/** The pose a head piece is fitted as: standing, on his run (v2.3.7165: and
 *  his getting hit, carried from there); else its own. */
export const traitPose = (pose) => (newBroRun(pose) || newBroHit(pose) ? 'stand' : pose);
/** On his run or his standing, a head piece's size over its size on
 *  today's standing in that facing (his head over today's standing head:
 *  newBroRun.js / newBroStand.js HEAD_FIT); 1 anywhere else.  v2.3.7165:
 *  standing too, now his standing is drawn (his head 0.74-0.86 of today's);
 *  `pose` is the key pose (newBroKeyPose): his standing's only while drawn,
 *  never the roll's borrowed standing. */
export const newBroHeadFit = (pose, dir, drawn = NEWBRO) => {
  const fit = newBroRun(pose) ? RUN.HEAD_FIT : (drawn && pose === NEW_STAND) ? STAND.HEAD_FIT : null;
  return (fit && fit[srcDir(dir)]) || 1;
};

/* v2.3.7165: his getting hit's measures, once laid in (`hit-<dir>-<i>`, today's keys, as his run's) */
const HIT_ON = HIT.FACINGS.length === 5;
/** body-anchors.json as loaded, with his run's, standing's and getting hit's head boxes in it. */
export function newBroBodyAnchors(table) {
  if (NEWBRO && table) Object.assign(table, RUN.BODY_ANCHORS, STAND.BODY_ANCHORS, HIT_ON ? HIT.BODY_ANCHORS : null);
  return table;
}
/** body-tops.json as loaded, with his run's, standing's and getting hit's crowns in it. */
export function newBroBodyTops(table) {
  if (NEWBRO && table) Object.assign(table, RUN.BODY_TOPS, STAND.BODY_TOPS, HIT_ON ? HIT.BODY_TOPS : null);
  return table;
}
/** anchors.json as loaded, with his run's and standing's fists and head in it (his getting hit's head). */
export function newBroHands(table) {
  if (NEWBRO && table) Object.assign(table, RUN.HANDS, STAND.HANDS, HIT_ON ? HIT.HANDS : null);
  return table;
}

/* A colour-number set's sheets of today's run, never loaded with the switch
   on: the body's run (`jog-<dir>`), its head overlays (`jog-<dir>-head`), the
   walking armour's (`chest-jog-<dir>`, `legs-jog-<dir>`, ...).  The legs the
   sword and bow stand-ins wear while moving (`standinlegs`) are the swing's,
   a motion of their own: kept.  v2.3.7165: and today's standing's: the
   body's (`stand-<dir>`), the shirt's and the standing armour's
   (`chest-stand-<dir>`, ...); and the shirt's run (`shirt/jog-<dir>`),
   a shirt being one of the things never worn over his.  And today's hit's,
   once his is laid in: the body's (`hit-<dir>`), its head overlays
   (`hit-<dir>-head`), the hit's armour (`chest-hit-<dir>`, ...). */
const DRAWN_SETS = new Set(['body', 'bodyheads', 'gearwalk', 'shirt']);
const DRAWN_KEY = HIT_ON ? /(^|-)(jog|stand|hit)(-|$)/ : /(^|-)(jog|stand)(-|$)/;
/* v2.3.7165: and today's swing's, once his is laid in (HIS SWORD SWING,
   below): its body and torso (`standin`: `sword-<dir>-body`, ...), its blade
   (`weapons`: `swing-<dir>`) and the swing's armour and shirt (`gear`:
   `chest-swing-<dir>`, `shirt-swing-<dir>`, ...).  The legs the stand-ins
   wear while moving (`standinlegs`) are the bow's too: kept. */
const SWING_SETS = new Set(['standin', 'weapons', 'gear']);
const SWING_SHEET = /(^|-)(sword|swing)(-|$)/;
/** A set's manifest as fetched, less today's run and standing (and swing) with the switch on. */
export function newBroLookManifest(setName, m) {
  const drop = [DRAWN_SETS.has(setName) && DRAWN_KEY, NEWBRO_SWING && SWING_SETS.has(setName) && SWING_SHEET].filter(Boolean);
  if (!NEWBRO || !m || !m.sheets || !drop.length) return m;
  const sheets = Object.create(null);
  for (const k of Object.keys(m.sheets)) if (!drop.some((re) => re.test(k))) sheets[k] = m.sheets[k];
  return { ...m, sheets };
}

/* ═══ v2.3.7165: HIS STANDING IN THE MENUS ═══
   The owner, offered the menus' figure or the next motion: "Go recommended"
   (the figure first, so he looks the same everywhere you see him).  The
   figure the menus draw (characterPortrait.js: the login screen's creator,
   the Bro window, the Equipment screen, the stat explainer, the codex) is
   his standing as the world draws it: his own picture, his crown and his
   fist, the head pieces sized by his head (newBroHeadFit, his standing's
   key), with tattoos, prints and species fitted to his own body. From the menus'
   copy, portrait/stand-<dir>.png (./newbro-stand.py): the same picture
   made at the 256 frame's own size, as the menus draw today's traits from
   their `hi/` art. The drawing screens use this same copy and its hit grids. */
/** Allow a caller to explicitly request the original body. */
export const newBroPortrait = (opts) => !opts?.todaysBody && (opts?.broStyle == null ? NEWBRO : paintedBroStyle(opts.broStyle));
/** The menus' copy of his standing for a facing (the mirrors as today's). */
export const newBroPortraitUrl = (dir) => `/sprites/newbro/portrait/stand-${srcDir(dir)}.png`;
/** His standing's crown, 256 units, for a facing. */
export const newBroStandTop = (dir) => STAND.BODY_TOPS[`${NEW_STAND}-${srcDir(dir)}-0`] || null;
/** His standing's key pose (anchors.json's fists, newBroHeadFit). */
export const NEWBRO_STAND_KEY = NEW_STAND;

/* ═══ v2.3.7165: HIS FIST OVER THE GRIP ═══
   The owner, of his greatsword: "I want to fix the way the sword fits in his
   hand. It's just resting on top of his wrist".  His standing's fist point
   was the middle of all his skin below the belt (his wrist), and the hole
   today's fist cuts in a held greatsword's handle (v2.3.2911: "The hand is
   actually supposed to rest over the grip, not beneath it") was off for him:
   cut to today's fists (fistMasks.js).  ./newbro-stand.py now finds the fist
   below his wrist, its middle the point (anchors), and writes its own
   pixels, skin and outline, as his hole, in fistMasks.js's form: FISTS the
   world's (his 128 frame), FISTS_HI the menus' (their 256 copy).  The world
   cuts it where today's is cut, standing (entity-combat.js gripHoleWanted),
   in the facings he holds it in front of him; the menus draw his fist again
   over the weapon (characterPortrait.js). */
/** His fists' holes, keyed as fistMasks.js's (`stand-<dir>`, `-l` the left hand). */
export const NEWBRO_FISTS = STAND.FISTS || {};
/** The menus' (256), keyed `stand-<dir>` (the sheet's right hand). */
export const NEWBRO_FISTS_HI = STAND.FISTS_HI || {};
const GRIP_KEYS = ['stand-east', 'stand-southwest-l', 'stand-south', 'stand-southwest'];   /* facing 0 E, 1 SE (south-west mirrored), 2 S, 3 SW */
/** Is his fist cut into a held greatsword in this pose and facing (0 east ... 7 north-east)? */
export const newBroGripHole = (pose, facingIdx) => NEWBRO && pose === 'stand' && !!NEWBRO_FISTS[GRIP_KEYS[facingIdx]];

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
const beardCatalog = () => Object.freeze(NEWBRO && BEARD_FACINGS.length ? [{ id: NEW_BEARD }] : []);
export let NEWBRO_BEARD_CATALOG = beardCatalog();

/* ═══ v2.3.7165: HIS SWORD SWING ═══
   The owner: "The swing originally was in 3 directions. I want it in all 8
   directions."  The mannequin page's step 8 asked Gemini for ONE swing,
   keyed on a plain figure (tools/art/figure-render/swing-guide.mjs) and
   filmed from the five facings, 8 frames each; the owner sent the five back
   ("Ok here try these"), laid in by tools/art/figure-render/newbro-swing.py:
   public/sprites/newbro/swing-<dir>.png (his body) and swing-<dir>-sword.png
   (the sword, grey for the game's metal tints, drawn in front of him), and
   ./newBroSwing.js (each facing's frame, his head and crown in each frame,
   which way the cut turns).  Today's swing is a stand-in drawn by the
   effects (effectsRenderer _updateSwordSwing: the real body hidden, a figure
   of its own in its place); with the switch on and his five laid in, his
   swing is drawn there instead (./newBroSwingFx.js), for you and for the
   other players this page draws, on the same terms as his run, standing and
   getting hit: today's swing never loaded beside it (its body, torso and
   blade strips). His own armour and shirt (v2.3.7169), look and beard
   travel with him, along with his cape and eye style. In all
   eight directions: the five drawn and three mirrors (west running right's,
   north-west north-east's, south-east south-west's), by the swing's own
   8-way facing, where today's chose one of three sheets by the aim's main
   axis. */
/** Is his swing drawn? (the switch on, and his five facings laid in) */
const swingReady = SWING.FACINGS.length === 5;
export let NEWBRO_SWING = NEWBRO && swingReady;
const SWING_FACING = Object.freeze({
  south: ['south', false], southwest: ['southwest', false], southeast: ['southwest', true], east: ['east', false],
  west: ['east', true], northeast: ['northeast', false], northwest: ['northeast', true], north: ['north', false],
});
/** His swing's sheet and mirror for an 8-way facing (else the 4-way swing
 *  direction's): [source facing, mirrored], or null. */
export const newBroSwingFacing = (facing, dir4) => SWING_FACING[facing] || SWING_FACING[dir4] || null;
/** His swing's frame for a source facing (newBroSwing.js SHEET), or null. */
export const newBroSwingSheet = (src) => SWING.SHEET[src] || null;
/** Which way his cut turns on screen in a source facing (+1 clockwise). */
export const newBroSwingSweep = (src) => SWING.SWEEP[src] || 1;
/** Is his sword before his head pieces in frame `fi` of a source facing (the
 *  owner: "Sword needs to be in front of beard"; newbro-swing.py before_him):
 *  drawn over his hat, hair and beard then, under them otherwise. */
export const newBroSwingFront = (src, fi) => !!(SWING.FRONT && SWING.FRONT[src] && SWING.FRONT[src][fi]);
/** The five source facings his swing is drawn from. */
export const NEWBRO_SWING_FACINGS = SWING.FACINGS;
/** His swing's body and sword sheets for a source facing. */
export const newBroSwingUrls = (src) => [`/sprites/newbro/swing-${src}.png`, `/sprites/newbro/swing-${src}-sword.png`];
const SWING_KEY = 'newswing-';
/** The effects' stand-in key his head pieces are placed by, a facing (crowns, trait size). */
export const newBroSwingKey = (src) => SWING_KEY + src;
/** The stand-in crowns his head pieces sit on (effectsRenderer _placeSkillTraitsOn's
 *  form: { fw, fh, crowns }, read off a sprite anchored at (fw / 2, fh) -- his
 *  standing's middle across, his feet's row -- as his swing's sprite is). */
export const NEWBRO_SWING_CROWNS = Object.freeze(swingReady ? Object.fromEntries(SWING.FACINGS.map((d) => [SWING_KEY + d,
  { fw: 2 * SWING.SHEET[d].mid, fh: SWING.SHEET[d].foot, crowns: SWING.CROWNS[d].crowns }])) : {});
/** Their size: a head piece sits on his swing as on his standing (his head
 *  fit; halved, the sheet's px being two of the 256 frame's units). */
export const NEWBRO_SWING_TRAIT_MUL = Object.freeze(swingReady ? Object.fromEntries(SWING.FACINGS.map((d) => [SWING_KEY + d,
  (STAND.HEAD_FIT[d] || 1) / 2])) : {});

const stopPickerChanges = onBroStyleChange(() => {
  NEWBRO = paintedBroStyle();
  NEWBRO_SWING = NEWBRO && swingReady;
  NEWBRO_BEARD_CATALOG = beardCatalog();
});

// Match gathering, shooting and smithing clothes to the current Bro style.
export function actionLook(l) {
  if (!NEWBRO) return l;
  return { ...l, facialhair: newBroBeard(l.facialhair, true),
    hair: paintedTraitId('hair', l.hair, true),
    headwear: paintedTraitId('headwear', l.headwear, true),
    eyeStyle: paintedTraitId('eyestyle', l.eyeStyle, true),
    eyewear: paintedTraitId('eyewear', l.eyewear, true) };
}

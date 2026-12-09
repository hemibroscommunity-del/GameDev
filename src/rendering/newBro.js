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
 * all five now the owner's own, 8 frames a facing (the render's size and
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
/** His loop at the walk, ms: the ground's pace under his planted boot. */
export const NEWBRO_LOOP_MS = RUN.LOOP_MS;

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

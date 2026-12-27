/* ═══ v2.3.7165: ?newbro=1, HIS ARMOUR AND SHIRT ON HIS STANDING (card ART) ═══
 *
 * The owner, of today's armour on him: "This is an opportunity to much
 * improve the armor (and shirt) I don't want it looking like a badly drawn
 * cartoon".  The mannequin page's step 10 had Gemini dress his own standing
 * picture three times (leg armour; chest armour over that; a plain light
 * grey tee), and tools/art/figure-render/newbro-gear.py cut each piece out
 * as what changed, laid into his standing's own cells
 * (public/sprites/newbro/gear/<layer>/<dir>.png; the menus' 256 copy in
 * <layer>/hi/; ./newBroGear.js the facings found).  The plan's test is his
 * STANDING first: if the pieces read well, each motion gets the same edits.
 *
 * So while his standing is the frame drawn, a worn greave, plate or tee is
 * his piece (entityRenderer _placeGear asks newBroGearFrame where today's
 * gearDrawFrame has none: never inside gearDrawFrame, which the masked bakes
 * read, so his body is never cut under a piece), placed as today's are (the
 * body's own transform, the slots' order, the shirt hidden under a plate as
 * the owner chose for today's) and coloured as today's are: the metal and
 * the shirt's colour a multiply over the piece (the sprite's tint: the plates
 * are a grey, the tee a grey tint base). His swing uses its own stand-in
 * and equipment loader in newBroSwingFx.js (v2.3.7169). His six hit poses
 * use the same loader and skin treatment as his run. Printed tees use the portrait compositor on the matching sheet.
 *
 * v2.3.7165: HIS RUN WEARS THEM TOO (the owner, of the standing: "Yeah those
 * look good", then offered the run or the roll next: "Run").  The mannequin
 * page's step 11 has Gemini dress his own run strip (the armour on him, then
 * the chest and the leg armour alone, and the tee), and newbro-gear.py --run
 * cuts each piece onto every frame of his run, laid out as his run's sheet
 * (<layer>/run-<dir>.png; ./newBroGear.js RUN_FACINGS the facings done).  On
 * his run (the jog) a worn piece is that frame's: the same frame index as
 * his body's, so it rides his stride and bob as drawn.  A facing not done yet
 * wears none on his run, as before.
 *
 * Loaded behind the loading screen (preloadAnimations.js, the preload law),
 * cut into frames by his standing's own steps (playerSprites.js framesOf),
 * so each piece sits on him texel for texel; held for the page's life, as
 * his standing is (15 pictures of 128).  With the switch off nothing here
 * loads or draws.
 */
import { NEWBRO, newBroSwingSheet } from './newBro.js';
import { LOOK_IDLE_MS } from './newBroLook.js';
import { shirtFabric } from './shirtFabric.js';
import { composeShirt } from './playerDecal.js';
import { artHash } from './traits/playerArt.js';
import { releaseFrames } from './releaseCanvasTexture.js';
import { FACINGS as HIT_FACINGS } from './newBroHit.js';
import { NEWBRO_RUN_REVISION } from './newBro.js';
import { LAYERS, FACINGS, RUN_FACINGS } from './newBroGear.js';
import { framesOf, SPRITE_VERSION } from './playerSprites.js';
import { loadWebpOrPng } from './webpImage.js';
import { gearArtSafe } from './gearVariants.js';
import { loadSetLater } from './loadSetLater.js';   /* a time limit, and a piece that failed asked again (picture-door.test) */
import { getNewBroLookArms } from './newBroLookSheets.js';   /* v2.3.7165: his arms in his body's look */

/* the gear slots his pieces stand in for (shoulders and a helmet: none of his yet) */
const SLOT_LAYER = Object.freeze({ shirt: 'shirt', legs: 'legs', chest: 'chest' });
const _got = Object.create(null);   /* 'layer-dir' -> his piece's frame (loadSetLater's slots) */
let _set = null;
const _stats = { drawn: 0, asked: 0 };

/** A piece's picture: the world's 128 frame, or the menus' 256 copy (`hi`). */
export const newBroGearUrl = (layer, dir, hi) => `/sprites/newbro/gear/${layer}/${hi ? 'hi/' : ''}${dir}.png`;

/** His run's piece for a layer in a source facing: a frame for each of his run's. */
export const newBroGearRunUrl = (layer, dir) => `/sprites/newbro/gear/${layer}/run-${dir}.png`;

/** Is his RUN's piece for this gear slot laid in, in this facing? (the switch on) */
export function newBroGearRunHas(slot, dir) {
  const layer = SLOT_LAYER[slot];
  return !!(NEWBRO && layer && RUN_FACINGS[layer] && RUN_FACINGS[layer].includes(dir));
}

/** A menu preview can switch figures before the world next loads its sheets. */
export function newBroGearHas(slot, dir, drawn = NEWBRO) {
  const layer = SLOT_LAYER[slot];
  return !!(drawn && layer && FACINGS[layer] && FACINGS[layer].includes(dir));
}

/* a piece's picture made into his standing's frame, marked as his piece */
function pieceOf(url) {
  const m = /\/gear\/([a-z]+)\/([a-z]+)\.png/.exec(url);
  return loadWebpOrPng(url).then((img) => {
    const t = m && framesOf(img, 'stand', m[2])[0];
    if (!t) return null;
    delete t._btNewBro;   /* framesOf marks his body's frames: this is a piece over it */
    t._btNewBroGear = m[1] + '-' + m[2];   /* QA: the piece drawn (mp-newbro) */
    return t;
  });
}

/* Cut run and hit layers with the same frame geometry as the body. */
function motionOf(url) {
  const m = /\/gear\/([a-z]+)\/(run|hit)-([a-z]+)\.png/.exec(url);
  return loadWebpOrPng(url).then((img) => {
    const out = m ? framesOf(img, m[2] === 'run' ? 'jog' : 'hit', m[3]) : null;
    if (!out || !out.length) return null;
    out.forEach((t, i) => {
      delete t._btNewBro;
      t._btNewBroGear = m[1] + '-' + m[2] + '-' + m[3] + '-' + i;   /* QA: the piece and its frame (mp-newbro) */
    });
    return out;
  });
}

/** Load his pieces behind the loading screen (preloadAnimations.js), as a
 *  loadSetLater set (picture-door.test): each picture 20 s at most, and one
 *  that failed asked again in later rounds where it is drawn
 *  (newBroGearFrame); the loading screen waits for every first try only. */
export function loadNewBroGear() {
  if (!NEWBRO) return Promise.resolve();
  if (!_set) {
    const files = Object.create(null);
    for (const layer of LAYERS) for (const dir of FACINGS[layer] || []) files[layer + '-' + dir] = `${newBroGearUrl(layer, dir)}?v=${SPRITE_VERSION}`;
    for (const layer of LAYERS) for (const dir of RUN_FACINGS[layer] || []) {
      // v2.3.7480: refresh just the repaired hip plate, shared by east and west.
      const revision = layer === 'arms' || dir === 'east' ? NEWBRO_RUN_REVISION : '';
      files[layer + '-run-' + dir] = `${newBroGearRunUrl(layer, dir)}?v=${SPRITE_VERSION}${revision}`;
    }
    for (const layer of LAYERS) for (const dir of HIT_FACINGS) files[layer + '-hit-' + dir] = '/sprites/newbro/gear/' + layer + '/hit-' + dir + '.png?v=' + SPRITE_VERSION;
    _set = loadSetLater({ files, into: _got, load: (url) => (/\/(run|hit)-/.test(url) ? motionOf(url) : pieceOf(url)) });
  }
  return _set.start();   /* the same promise each call: every first try settled */
}

/** His piece's frame for a worn gear slot (an item the game ships art for,
 *  gearArtSafe), on his standing in a source facing, or (v2.3.7165) on his
 *  run or hit frame `frameIdx`; null otherwise (and a piece not in yet asked for
 *  again, its round come). */
export function newBroGearFrame(slot, item, pose, dir, frameIdx) {
  if (!item || item === 'none') return null;
  const run = pose === 'jog', hit = pose === 'hit';
  if (hit) {
    if (!NEWBRO || !SLOT_LAYER[slot] || !HIT_FACINGS.includes(dir)) return null;
  } else if (run ? !newBroGearRunHas(slot, dir) : (pose !== 'stand' || !newBroGearHas(slot, dir))) return null;
  if (!gearArtSafe(slot, item)) return null;
  const key = (hit ? 'hit-' : run ? 'run-' : '') + dir;
  // Keep the original hands visible until the plate and its forearms are both ready.
  const ready = !hit || slot !== 'chest' || _got['arms-' + key];
  const got = (ready && _got[SLOT_LAYER[slot] + '-' + key]) || null;
  const t = (run || hit) && got ? got[(((frameIdx | 0) % got.length) + got.length) % got.length] : got;
  if (t) _stats.drawn++;
  else if (_set) { _stats.asked++; _set.ensure(); }
  return t;
}

/* ═══ v2.3.7165: HIS ARMS OVER HIS PLATE (the owner, of the bulked-up armour on
   him: "Arms look too skinny") ═══
   newbro-gear.py --arms cut Gemini's bulked arms off its chest picture, each bent
   so its fist lands on his (the sword's grip is cut round HIS fist: newBro.js
   NEWBRO_FISTS), as a layer of their own (<gear>/arms/): drawn over his chest
   piece wherever it is drawn (leaves/entity-look.js placeNewBroArms, the menus), in his
   body's look (skin: newBroLookSheets.js getNewBroLookArms, the frame his body is
   drawn from naming the look), never tinted by the metal.  Not a gear slot: no
   item asks for them, the plate does. */
/** Are his arms over his plate cut in this source facing? (the menus) */
export const newBroArmsHas = (dir, drawn = NEWBRO) => !!(drawn && FACINGS.arms && FACINGS.arms.includes(dir));
/** His arms' frame over his plate in a source facing: the look's (`look`, the
 *  key his body's frame carries) when in, else his own colours'; null where
 *  none is cut (and a picture not in yet asked for again, its round come).
 *  v2.3.7165: on his run, `dir` is the plate's run frame (`run-<dir>-<i>`, its
 *  mark's tail: leaves/entity-look.js placeNewBroArms), the arms its frame. */
export function newBroArmsFrame(dir, look) {
  const motion = /^(run|hit)-([a-z]+)-(\d+)$/.exec(dir);
  if (motion) {
    const dirs = motion[1] === 'hit' ? HIT_FACINGS : RUN_FACINGS.arms;
    if (!(NEWBRO && dirs && dirs.includes(motion[2]))) return null;
    const key = motion[1] + '-' + motion[2], i = +motion[3];
    const r = (look && getNewBroLookArms(look, key, i)) || _got['arms-' + key]?.[i] || null;
    if (!r && _set) _set.ensure();
    return r;
  }
  if (!newBroArmsHas(dir)) return null;
  const t = (look && getNewBroLookArms(look, dir)) || _got['arms-' + dir] || null;
  if (!t && _set) _set.ensure();
  return t;
}

if (typeof window !== 'undefined' && NEWBRO) {
  window.__btNewBroGear = () => ({ layers: LAYERS, facings: FACINGS, runFacings: RUN_FACINGS, hitFacings: HIT_FACINGS, held: Object.keys(_got), ..._stats });
}

// Printed tees are shared by design, facing and motion. A plain tee never
// allocates here. Keep active sheets while visible, just as for body looks.
const prints = new Map();
const PRINT_CAP = 160;
export function newBroShirtFrame(item, pose, dir, index, look, swing) {
  if (!item || item === 'none' || !look || (!look.art && !look.pattern && !look.style)) return null;
  const path = (pose === 'stand' ? '' : (pose === 'jog' ? 'run' : pose) + '-') + dir;
  const key = [path, look.style, look.art && artHash(look.art), look.pattern?.id, look.pattern?.colorIdx,
    look.tint, !!look.mirror].join('/');
  const now = performance.now();
  let entry = prints.get(key);
  if (!entry) {
    if (prints.size >= PRINT_CAP) {
      let oldest = null, oldestAny = null;
      for (const candidate of prints.values()) {
        if (!oldestAny || candidate.used < oldestAny.used) oldestAny = candidate;
        if (now - candidate.used > LOOK_IDLE_MS && (!oldest || candidate.used < oldest.used)) oldest = candidate;
      }
      const victim = oldest || (oldestAny && now - oldestAny.used > 50 ? oldestAny : null);
      if (!victim) return null;
      prints.delete(victim.key);
      if (victim.frames) setTimeout(() => releaseFrames(victim.frames), 10000);
    }
    entry = { key, used: now };
    prints.set(key, entry);
    entry.loader = loadSetLater({
      files: { frames: newBroGearUrl('shirt', path) + '?v=' + (swing ? swing.ver : SPRITE_VERSION) },
      into: entry,
      load: (url) => Promise.all([loadWebpOrPng(url), shirtFabric(look.style)]).then(([img, fabric]) => {
        if (prints.get(key) !== entry || entry.frames) return null;
        const sh = swing && newBroSwingSheet(dir);
        const cv = composeShirt(img, img.height, { ...look, fabric, dir, frameW: sh?.w });
        if (sh) return swing.slice(cv, sh.w, sh.h, sh.n, 'newswing-' + dir + '-print');
        const frames = framesOf(cv, pose, dir);
        cv.width = 0;
        frames.forEach((t, i) => {
          delete t._btNewBro;
          t._btNewBroGear = 'shirt-' + path + (pose === 'stand' ? '' : '-' + i);
        });
        return frames;
      }),
    });
  }
  entry.used = now;
  entry.loader.ensure();
  const frames = entry.frames;
  return frames?.length ? frames[((index % frames.length) + frames.length) % frames.length] : null;
}

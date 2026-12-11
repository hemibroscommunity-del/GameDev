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
 * are a grey, the tee a grey tint base).  His run, getting hit and swing
 * wear none yet, as before (their edits are the next step, if the owner
 * likes these).  A shirt's pattern or print is not on his tee yet: its
 * colour only.
 *
 * Loaded behind the loading screen (preloadAnimations.js, the preload law),
 * cut into frames by his standing's own steps (playerSprites.js framesOf),
 * so each piece sits on him texel for texel; held for the page's life, as
 * his standing is (15 pictures of 128).  With the switch off nothing here
 * loads or draws.
 */
import { NEWBRO } from './newBro.js';
import { LAYERS, FACINGS } from './newBroGear.js';
import { framesOf, SPRITE_VERSION } from './playerSprites.js';
import { loadWebpOrPng } from './webpImage.js';
import { gearArtSafe } from './gearVariants.js';
import { loadSetLater } from './loadSetLater.js';   /* a time limit, and a piece that failed asked again (picture-door.test) */

/* the gear slots his pieces stand in for (shoulders and a helmet: none of his yet) */
const SLOT_LAYER = Object.freeze({ shirt: 'shirt', legs: 'legs', chest: 'chest' });
const _got = Object.create(null);   /* 'layer-dir' -> his piece's frame (loadSetLater's slots) */
let _set = null;
const _stats = { drawn: 0, asked: 0 };

/** A piece's picture: the world's 128 frame, or the menus' 256 copy (`hi`). */
export const newBroGearUrl = (layer, dir, hi) => `/sprites/newbro/gear/${layer}/${hi ? 'hi/' : ''}${dir}.png`;

/** Is his piece for this gear slot laid in, in this facing? (the switch on) */
export function newBroGearHas(slot, dir) {
  const layer = SLOT_LAYER[slot];
  return !!(NEWBRO && layer && FACINGS[layer] && FACINGS[layer].includes(dir));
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

/** Load his pieces behind the loading screen (preloadAnimations.js), as a
 *  loadSetLater set (picture-door.test): each picture 20 s at most, and one
 *  that failed asked again in later rounds where it is drawn
 *  (newBroGearFrame); the loading screen waits for every first try only. */
export function loadNewBroGear() {
  if (!NEWBRO) return Promise.resolve();
  if (!_set) {
    const files = Object.create(null);
    for (const layer of LAYERS) for (const dir of FACINGS[layer] || []) files[layer + '-' + dir] = `${newBroGearUrl(layer, dir)}?v=${SPRITE_VERSION}`;
    _set = loadSetLater({ files, into: _got, load: pieceOf });
  }
  return _set.start();   /* the same promise each call: every first try settled */
}

/** His piece's frame for a worn gear slot (an item the game ships art for,
 *  gearArtSafe), on his standing in a source facing; null otherwise (and a
 *  piece not in yet asked for again, its round come). */
export function newBroGearFrame(slot, item, pose, dir) {
  if (pose !== 'stand' || !item || item === 'none' || !newBroGearHas(slot, dir) || !gearArtSafe(slot, item)) return null;
  const t = _got[SLOT_LAYER[slot] + '-' + dir] || null;
  if (t) _stats.drawn++;
  else if (_set) { _stats.asked++; _set.ensure(); }
  return t;
}

if (typeof window !== 'undefined' && NEWBRO) {
  window.__btNewBroGear = () => ({ layers: LAYERS, facings: FACINGS, held: Object.keys(_got), ..._stats });
}

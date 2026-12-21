/* Pine and forged shield sprite loader for the player block.  Three source views
 * (front, 3-quarter, side); the renderer picks one + a mirror flag
 * based on the shield's facing angle so we get 8-direction coverage
 * out of three PNGs.
 *
 *   front view → angle near +y (S, "down" toward camera) or -y (N)
 *   side view  → angle near +x (E) or -x (W) (mirrored for W)
 *   3q view    → diagonal angles (mirrored for the western half)
 */

import { Assets, Rectangle, Texture } from 'pixi.js';
import { decodedImage } from './paletteDraw.js';
import { SHIELD_ATLAS, SHIELD_CELL, shieldCellFor, shieldFacing } from './metalShield.js';
import { loadSetLater } from './loadSetLater.js';   /* v2.3.4452: a shield view that failed once is asked for again */
import { litDeskTagShield } from './litDesk.js';   /* v2.3.6979 (card LIT, PR 19): a computer's lit form finds each view's shape */

const SPRITE_VERSION = '2.3.1875'; /* v2.3.1875: halo peel — bumped so a cached
   shield with the grey rim is not served over the cleaned art (see BlockRing).
   v2.3.1774: pine repaint. */

const SHEETS = {
  front: { url: `/sprites/shields/wood-shield-front.png?v=${SPRITE_VERSION}`, tex: null },
  '3q':  { url: `/sprites/shields/wood-shield-3q.png?v=${SPRITE_VERSION}`,    tex: null },
  side:  { url: `/sprites/shields/wood-shield-side.png?v=${SPRITE_VERSION}`,  tex: null },
};

/** v2.3.6979: each view's file (the role bake reads the same, lookSets/shield.js). */
export const SHIELD_VIEW_URLS = Object.freeze(Object.fromEntries(Object.entries(SHEETS).map(([k, v]) => [k, v.url])));

let loadPromise = null;

/* v2.3.4452: each view was one Assets.load behind a promise kept for the
   page, so one failed or stalled request drew the procedural arc for the
   visit (state-machine sweep VC-1, R8-5).  Now a loadSetLater set: a time
   limit, then retryLooks.js's rounds (ten at most), asked only while a shield
   is drawn (getShieldFrame).  `?shieldretry=0` (or `?retrylooks=0`) is the
   game as it was. */
let _set = null;
const _got = Object.create(null);
const atlasFrames = new WeakMap();
export function loadShieldSprites() {
  if (loadPromise) return loadPromise;
  const files = Object.create(null);
  for (const view of Object.keys(SHEETS)) files[view] = SHEETS[view].url;
  files.metal = SHIELD_ATLAS;
  _set = loadSetLater({ files, into: _got, load: (u) => Assets.load(u), unload: (u) => Assets.unload(u),
    took: (view, tex) => { if (view !== 'metal' && !SHEETS[view].tex) SHEETS[view].tex = litDeskTagShield(tex, view); }, switchName: 'shieldretry' });   /* v2.3.6979: + its sheet in 'shield', for a computer's light (slung and held alike) */
  loadPromise = _set.start();
  return loadPromise;
}

/** The portrait copies a cell from the same single sheet as the world. */
export function getShieldArt(angle, item) {
  const facing = shieldFacing(angle);
  if (!facing) return null;
  const { view, mirror } = facing;
  const cell = shieldCellFor(item, view);
  // A menu opened after preload can reuse Pixi's decoded WebP, too. If
  // the bitmap has closed, use the portrait loader's normal URL cache.
  return { url: cell ? SHIELD_ATLAS : SHEETS[view].url, view, mirror, cell,
    image: cell ? decodedImage(_got.metal?.source) : null };
}

/** A frame shares its atlas source across every bro, direction and pose.
 *  While that sheet is retrying, keep showing Pine if it's available. */
export function getShieldFrame(angle, item) {
  if (_set) _set.ensure();
  const facing = shieldFacing(angle);
  if (!facing) return null;
  const { view, mirror } = facing;
  const cell = shieldCellFor(item, view);
  if (cell && _got.metal) {
    let tex = atlasFrames.get(cell);
    if (!tex) {
      tex = new Texture({ source: _got.metal.source, frame: new Rectangle(cell.x, cell.y, SHIELD_CELL, SHIELD_CELL) });
      atlasFrames.set(cell, tex);
    }
    return { tex, mirror, metal: true };
  }
  const tex = SHEETS[view].tex;
  return tex ? { tex, mirror } : null;
}

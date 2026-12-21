/* Warm the "Customize Your Bro" trait thumbnails so they don't pop in slowly
 * when the player opens a category tab.  The grid renders plain
 * <img src=/sprites/traits/<cat>/<id>/thumb.png?v=BUILD_INFO.version> on demand
 * (BroTown _thumbTile); we kick the same URLs into the browser cache up front
 * via new Image() while the welcome modal is showing, so the tiles are instant.
 * Only the thumb categories (the rest are color swatches). */

import { NEWBRO } from './newBro.js';
import { paintedTraitId } from './traits/paintedItems.js';
import { HEADWEAR_CATALOG } from './traits/headwearCatalog.js';
import { HAIR_CATALOG } from './traits/hairCatalog.js';
import { FACIALHAIR_CATALOG } from './traits/facialHairCatalog.js';
import { SHIRT_CATALOG } from './traits/shirtCatalog.js';
import { EYEWEAR_CATALOG } from './traits/eyewearCatalog.js';   /* v2.3.2361 */
import { EYE_STYLE_CATALOG } from './traits/eyeStyleCatalog.js';   /* v2.3.2643 */
import { SPECIES_CATALOG } from './traits/speciesCatalog.js';   /* v2.3.2682 */
import { assetUrl } from '../game/assetUrl.js';   /* v2.3.6745: was BUILD_INFO.version, package.json's hand-kept 2.3.2324, which no change of a thumbnail ever moved (card KEEP part 6) */

/* sprite folder -> catalog (matches the grid's spriteCat keys). */
const THUMB_CATS = [
  ['headwear', HEADWEAR_CATALOG],
  ['hair', HAIR_CATALOG],
  ['facialhair', FACIALHAIR_CATALOG],
  ['shirt', SHIRT_CATALOG],
  ['eyewear', EYEWEAR_CATALOG],   /* v2.3.2361: nothing to warm until the first pair lands; 'none' is skipped below */
  ['eyestyle', EYE_STYLE_CATALOG],   /* v2.3.2643: the tiles are faces wearing the style (tools/ui/make_eyestyle_thumbs.py) */
  ['species', SPECIES_CATALOG],   /* v2.3.2682: the monkey tile is the monkey's face (tools/ui/make_species_thumbs.py) */
];

let _warmed = false;
const _imgs = []; // hold in-flight refs so prefetch isn't GC'd mid-flight, then release on settle

export function preloadTraitThumbs() {
  if (_warmed) return;
  _warmed = true;
  try {
    for (const [cat, catalog] of THUMB_CATS) {
      for (const opt of (catalog || [])) {
        if (!opt || !opt.id || opt.id === 'none' || opt.onDemand) continue; // 'none' renders a dashed circle, no img
        const img = new Image();
        img.decoding = 'async';
        const idx = _imgs.length;
        _imgs.push(img);
        img.onload = img.onerror = () => { _imgs[idx] = null; };
        img.src = assetUrl('/sprites/traits/' + cat + '/' + paintedTraitId(cat, opt.id, NEWBRO) + '/thumb-sw.png');   /* v2.3.6745: at its file's version, not package.json's number (card KEEP part 6) */
      }
    }
  } catch (e) { /* warm-only; ignore */ }
}

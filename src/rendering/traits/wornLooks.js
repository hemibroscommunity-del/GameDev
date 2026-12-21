import { NEWBRO, NEWBRO_BEARD_CATALOG, newBroBeard } from '../newBro.js';
import { HEADWEAR_CATALOG } from './headwearCatalog.js';
import { FACIALHAIR_CATALOG } from './facialHairCatalog.js';
import { EYEWEAR_CATALOG } from './eyewearCatalog.js';
import { EYE_STYLE_CATALOG } from './eyeStyleCatalog.js';
import { HAIR_CATALOG } from './hairCatalog.js';
import { paintedTraitId } from './paintedItems.js';

// v2.3.7437: only the worn looks are needed. A new peer reaches this
// point after the zone, camera margin and crowd checks, even when still
// outside the viewport. Start the mask alongside its hat. The usual draw
// path handles later equipment changes and retries.
export function warmPeerTraits(other, load, mask) {
  const warm = (category, id, catalog) => {
    if (!id || id === 'none' || !catalog.some(entry => entry.id === id)) return;
    const worn = category === 'facialhair' ? newBroBeard(id, NEWBRO) : paintedTraitId(category, id, NEWBRO);
    load(category, worn);
    if (category === 'headwear' && other.hair && other.hair !== 'none') {
      mask(worn);
      if (worn !== id) mask(id);
    }
  };
  warm('headwear', other.headwear, HEADWEAR_CATALOG);
  warm('hair', other.hair, HAIR_CATALOG);
  warm('eyestyle', other.eyeStyle, EYE_STYLE_CATALOG);
  warm('eyewear', other.eyewear, EYEWEAR_CATALOG);
  warm('facialhair', other.facialhair, FACIALHAIR_CATALOG);
}

// Diagnostic rollback restores the pre-expansion preload list.
export function warmOriginalCatalog(load, urls) {
  for (const [category, catalog] of [
    ['headwear', HEADWEAR_CATALOG], ['hair', HAIR_CATALOG],
    ['facialhair', FACIALHAIR_CATALOG], ['facialhair', NEWBRO_BEARD_CATALOG],
    ['eyewear', EYEWEAR_CATALOG], ['eyestyle', EYE_STYLE_CATALOG],
  ]) {
    for (const entry of catalog) {
      if (!entry.id || entry.id === 'none' || entry.onDemand) continue;
      const e = load(category, entry.id);
      if (e && e.ready) urls.push(e.ready);
    }
  }
}

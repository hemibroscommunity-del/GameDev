/* ═══ v2.3.6745: A HEAD PIECE'S FILE, AT ITS FILE'S VERSION (card KEEP part 6) ═══
 *
 * The owner, 2026-11-26: "Keeping pictures a long time or indefinitely will
 * be a big boost how do I do that", and, told what it takes: "Yes do it".
 *
 * A trait's picture or meta.json, as the world's renderer asks for it
 * (entityRenderer.js _fetchTraitMeta, _loadTraitDir, the NFT set): its
 * folder (newBro.js traitDir: his beard's own, the rest under
 * /sprites/traits/), at its own file's version (src/game/assetUrl.js), so a
 * changed picture or placing is a new address and /sprites/traits/ is kept a
 * year (public/_headers).  It took the place of TRAIT_VER, a key kept by
 * hand.  A retry's bust rides after the version: `&r=<attempt>` (the same
 * round's second and third asks) and `&g=<round>` (a later round, past any
 * cache of a failed load), built by the caller as before.
 *
 * Here, not in entityRenderer.js: a big file gains calls, not logic (the
 * plan's rule 5; tools/guards/four-lines.test.mjs holds its statements).
 * Held by tools/guards/keep-sfx.test.mjs.
 */
import { assetUrl, withBust } from '../../game/assetUrl.js';
import { traitDir } from '../newBro.js';

/** '/sprites/traits/<category>/<id>/<file>?v=<10>', and a retry's bust after it ('&r=1&g=2': the caller's,
 *  written where it was: server/test/keep-as-image.test.mjs 7d reads `&g=${round}` in the renderer's loaders) */
export function traitFileUrl(category, id, file, bust = '') {
  return withBust(assetUrl(`${traitDir(category, id)}/${file}`), bust);
}

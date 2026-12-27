import { wardrobe } from '../../data/wardrobe.js';
/* ═══ v2.3.2424: EYEWEAR RECOLOUR ═══
 *
 * Owner: "Do you think recolor options would work well for the glasses?  I
 * like how you recolored the hats."
 *
 * Yes -- but NOT by simply pointing the hat rule at the eyewear folder, and
 * the measurement is why.  segmentMaterials was run over every eyewear piece,
 * pooled across all four facings, exactly as hatColorCatalog does.  The hat
 * rule recolours the BIGGEST material and leaves the rest.  On glasses that
 * lands somewhere different on half of them:
 *
 *     3d-glasses      light 38%   dark 36%   hue2 14%   hue233 11%
 *     eye-patch       dark 100%
 *     goggles         hue202 80%  dark 17%
 *     golden-glasses  hue49 80%   dark 18%
 *     golden-monocle  hue45 46%   dark 37%   hue199 14%
 *     laser-glasses   hue237 43%  dark 34%   hue352 20%
 *     thug-life       dark 84%    hue243 16%
 *     white-glass     light 60%   dark 40%
 *
 *   v2.3.3587, the two gold pieces drawn again in the Hemi Bros collection's
 *   design (tools/ui/make_collection_eyewear.py, the owner's "Game matches
 *   collection"), measured again the same way:
 *     golden-glasses  hue45 100%  (bar, side and see-through lens: one gold)
 *     golden-monocle  hue45 80%   light 20%  (the ring, then its clear glass)
 *
 * FOUR pieces (eye-patch, golden-glasses, golden-monocle, thug-life) have the
 * FRAME as their biggest material, which is what you would expect a swatch to
 * paint.  The other four have the LENS.  That is not a defect -- a coloured
 * lens is a real look, arguably a better one than a coloured frame -- but it
 * does mean the control paints a different PART depending on which pair you
 * are wearing, and a picker that does not say so is lying about what it does.
 * Hence PAINTS below: the row is labelled with the part, per piece.
 *
 * ── 3D GLASSES ARE DELIBERATELY NOT OFFERED ──
 * Two reasons, and the first alone is enough.  Their identity IS the red and
 * cyan lenses; recolouring either one destroys the thing that makes them 3D
 * glasses, and recolouring the frame instead leaves the pair looking untouched
 * at a glance.  And the decomposition is UNSTABLE: light 38% against dark 36%
 * is a two-point margin, so a small art edit could silently flip which part
 * the swatch paints -- the same control doing two different things across a
 * sprite revision, which reads as broken rather than as a change.
 *
 * ── WHY A PIN PER PIECE RATHER THAN "BIGGEST WINS" ──
 * mainMaterial already takes a per-trait override (traitMaterials.js
 * MAIN_MATERIAL), which is where these live.  Pinning by hue angle or by band
 * rather than leaning on "biggest" makes the choice survive an art edit: the
 * gold rim stays the gold rim even if the dark keyline grows past it.
 */

import { isPaintedItem, originalItemId, frontOnly } from './paintedItems.js';
import { Cache, Texture } from 'pixi.js';
import { releaseCanvasSource } from '../releaseCanvasTexture.js';   /* v2.3.3074 */
import { keepAsImage } from '../keepAsImage.js';   /* v2.3.3606 */
import { recolorHairToCanvas, shadePaintedItem } from '../characterPortrait.js';
import { HAT_COLOR_CATALOG } from './hatColorCatalog.js';
import { recolorEnabled } from './recolorOptions.js';
import { segmentMaterials, mainMaterial } from './traitMaterials.js';
import { assetUrl } from '../../game/assetUrl.js';   /* v2.3.6745: a trait picture at its file's version (card KEEP part 6) */
import { loadTraitImg } from './traitImg.js';   /* v2.3.3689: a stalled picture is asked for again */
import { headLookTextures, headLookReady, headLookAsDrawn } from './headLook.js';   /* v2.3.3753: drawn from the shared numbers; v2.3.6968: + as drawn, lit */
import { litDeskTagFacing } from '../litDesk.js';   /* v2.3.6968 (card LIT, PR 9) */

/* ONE palette, shared with hats on purpose.  A second copy of the same twelve
   swatches would drift the first time either is retuned, and "the blue on my
   hat is not the blue on my glasses" is exactly the kind of thing that gets
   reported as a bug six months later. */
export const EYEWEAR_COLOR_CATALOG = HAT_COLOR_CATALOG;

/* Which pieces offer the row at all.  An opt-IN rather than an opt-out: a new
   pair imported tomorrow gets no picker until somebody has looked at its
   decomposition and decided what a swatch should paint, which is the decision
   this file exists to record. */
export const EYEWEAR_PAINTS = Object.create(null);   /* rule 4: id-keyed map */
/* v2.3.3587: the collection's pair is ONE material (its lenses are pale gold,
   the frame's own hue), so the swatch paints the whole pair -- frame and
   lenses together, as coloured glasses -- and says so. */
for (const {id} of wardrobe.eyewear) EYEWEAR_PAINTS[id] = 'Glasses';
EYEWEAR_PAINTS['golden-glasses'] = 'Glasses';
EYEWEAR_PAINTS['golden-monocle'] = 'Frame';
EYEWEAR_PAINTS['thug-life'] = 'Frame';
EYEWEAR_PAINTS['eye-patch'] = 'Patch';      /* one material; the whole thing recolours */
EYEWEAR_PAINTS['3d-glasses'] = 'Frame';
EYEWEAR_PAINTS['goggles'] = 'Lens';
EYEWEAR_PAINTS['laser-glasses'] = 'Lens';
EYEWEAR_PAINTS['white-glass'] = 'Lens';
/* 3d-glasses: deliberately absent -- see the header. */

/** Does this pair offer a colour row, and what does the swatch paint? */
export function eyewearPaints(id) {
  return (id && EYEWEAR_PAINTS[id]) || null;
}

/* A colour a particular pair does not offer.  Same shape as the hat exclusion
   list and empty today: the measured pieces all read cleanly in all twelve.
   It exists so the first "that one looks wrong on the gold" has somewhere to
   go that is not a code change to the rule. */
const EYEWEAR_COLOR_EXCLUDE = Object.create(null);
EYEWEAR_COLOR_EXCLUDE['golden-glasses'] = ['yellow'];   /* it is already gold: the swatch would read as a control that does nothing */
EYEWEAR_COLOR_EXCLUDE['golden-monocle'] = ['yellow'];   /* same, and the same reasoning as the crown's yellow at v2.3.1927 */

export function eyewearColorExcluded(id, colorId) {
  const skip = id && EYEWEAR_COLOR_EXCLUDE[id];
  return !!(skip && skip.indexOf(colorId) >= 0);
}

export function eyewearColorsFor(id) {
  if (!eyewearPaints(id)) return null;   /* no row at all for an unlisted pair */
  const skip = EYEWEAR_COLOR_EXCLUDE[id];
  return skip ? EYEWEAR_COLOR_CATALOG.filter((c) => skip.indexOf(c.id) < 0) : EYEWEAR_COLOR_CATALOG;
}

export function eyewearColorTarget(colorId, id) {
  id = originalItemId(id);
  if (!recolorEnabled('eyewear')) return null;
  if (id && !eyewearPaints(id)) return null;
  if (eyewearColorExcluded(id, colorId)) return null;
  const e = EYEWEAR_COLOR_CATALOG.find((c) => c.id === colorId);
  return (e && e.target) || null;
}

/* ── selection store (localStorage), same shape as every other colour ── */
const STORAGE_KEY = 'bt-eyewearcolor';
let _active = 'default';
try {
  const saved = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY);
  if (saved) _active = saved;
} catch (e) { /* localStorage unavailable (private window) */ }

const _listeners = new Set();
export function getEyewearColor() { return _active; }
export function setEyewearColor(id) {
  if (id === _active) return;
  _active = id;
  try { localStorage.setItem(STORAGE_KEY, id); } catch (e) { /* ignore */ }
  _listeners.forEach((fn) => { try { fn(id); } catch (e) { /* ignore */ } });
}
export function onEyewearColorChange(fn) {
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}

/* ── in-game recoloured eyewear textures ── */
/* v2.3.2361: north is omitted from every eyewear sheet on purpose -- the piece
   is not visible from behind, so the renderer hides it (the beard precedent,
   v2.3.1530).  Loading it would 404 four times per pair per colour. */
const DIRS = ['east', 'northeast', 'south', 'southwest'];
/* v2.3.3587: facings a piece is not drawn from (no png, no anchor), so its
   colour bake does not ask for them: the collection's monocle is on the far
   side of the face from northeast.  A missing file only 404s, but once per
   colour. */
const OMITS = Object.create(null);   /* rule 4: id-keyed map */
OMITS['golden-monocle'] = ['northeast'];
const dirsFor = (id) => frontOnly('eyewear', id) ? ['east', 'south', 'southwest'] : isPaintedItem(id) ? [...DIRS, 'north'] : (OMITS[id] ? DIRS.filter((d) => OMITS[id].indexOf(d) < 0) : DIRS);
/* v2.3.6745 (card KEEP part 6): TRAIT_VER ('2.3.3590') went.  Every trait picture here is asked for
                                   through assetUrl (src/game/assetUrl.js), at its own file's version, so a changed picture or
                                   meta.json is a new address by itself, and /sprites/traits/ can be kept a year.  What the key was:
                                   the SIXTH copy of this key; all move together (grep TRAIT_VER).
                                   v2.3.3587: moved with them, for the two gold pieces redrawn in the
                                   collection's design (entityRenderer.js has the note). */

const _cache = {};

/* v2.3.3689: a stalled request is given up on and asked again (traitImg.js),
   so a recolour is never left in the native colour for one facing */
const loadImg = (url) => loadTraitImg(assetUrl(url));   /* v2.3.6745: the door -- every picture here at its file's version (card KEEP part 6) */

/* One shared recolour reference across a pair's facings, for the same reason
   the hat one is pooled (v2.3.1109): keyed per facing, the chosen colour lands
   on a different tone per angle and the glasses change as the head turns. */
function _pooledProfile(imgs, id) {
  const chunks = [];
  let sum = 0, n = 0, maxL = 1;
  for (const img of imgs) {
    if (!img) continue;
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
    chunks.push(d);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 30) {
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        sum += l; n++; if (l > maxL) maxL = l;
      }
    }
  }
  const mats = segmentMaterials(chunks);
  return { ref: Math.max(1, n ? (sum / n) * 1.15 : maxL), mats, main: mainMaterial(id, mats) };
}

const _refCache = Object.create(null);   /* rule 4: keyed by a trait id off a saved appearance */
export function getEyewearRef(id) {
  if (!id || id === 'none') return Promise.resolve(0);
  if (_refCache[id]) return Promise.resolve(_refCache[id]);
  return Promise.all(dirsFor(id).map((dir) =>
    loadImg(`/sprites/traits/eyewear/${id}/${dir}.png`).then((img) => img).catch(() => null)
  )).then((imgs) => (_refCache[id] = _pooledProfile(imgs, id)));
}

/* Bounded, like every other recolour cache (v2.3.1119): a crowded zone must not
   grow it without limit.  The 30s deferred destroy is so a texture still being
   drawn this frame is not pulled out from under the renderer. */
const _CACHE_CAP = 48;
function _capCache() {
  const keys = Object.keys(_cache);
  if (keys.length <= _CACHE_CAP) return;
  for (const k of keys) {
    const e = _cache[k];
    if (e === 'loading') continue;
    delete _cache[k];
    setTimeout(() => {
      try { for (const dir in e) { const t = e[dir]; if (t && t.source) releaseCanvasSource(t.source); } }   /* v2.3.3074: Cache entry and canvas too (TRAPS §139) */
      catch (err) { /* ignore */ }
    }, 30000);
    break;
  }
}

/* v2.3.4368: each build's promise while it runs (coloredEyewearReady), as the
   hat's, hair's and beard's have had since v2.3.3520 */
const _building = Object.create(null);
function build(id, colorId, prev) {
  const target = eyewearColorTarget(colorId, id);
  const key = id + '/' + colorId;
  if (!prev) _cache[key] = 'loading';
  const tex = prev ? { ...prev } : {};
  const dirs = dirsFor(id);
  const want = prev ? dirs.filter((dir) => !tex[dir]) : dirs;
  if (!want.length) return;
  _building[key] = Promise.all(want.map((dir) =>
    loadImg(`/sprites/traits/eyewear/${id}/${dir}.png`).then((img) => ({ dir, img })).catch(() => ({ dir, img: null }))
  )).then((loaded) => {
    /* v2.3.4368: the shared reference in a try too (a throw here sank every
       facing); without one each facing is recoloured on its own, as hair is */
    let prof;
    if (!isPaintedItem(id)) try { prof = _refCache[id] || (_refCache[id] = _pooledProfile(loaded.map((l) => l.img), id)); } catch (e) { prof = undefined; }
    let missing = 0;
    for (const { dir, img } of loaded) {
      if (!img) { missing++; continue; }   /* dir missing -> the renderer falls back to native art & retries */
      /* v2.3.4368: a try per facing, as hair and beard have: one facing that
         throws (iOS refusing a canvas) left the key 'loading' for the visit,
         never rebuilt or evicted, every facing in its native colour (sweep
         V18 R8-11) */
      try {
        const cv = isPaintedItem(id) ? shadePaintedItem(img, id, target) : recolorHairToCanvas(img, target, prof);
        const t = Texture.from(cv);
        if (t && t.source) { t.source.scaleMode = 'linear'; t.source.autoGenerateMipmaps = true; keepAsImage(t.source, Cache); }   /* v2.3.3606: kept as an image of itself (keepAsImage.js) */
        tex[dir] = litDeskTagFacing(t, 'eyewear', id, dir);   /* v2.3.6968: a computer's lit form finds its shape (litDesk.js) */
      } catch (e) { missing++; /* that facing falls back to native art */ }
    }
    if (missing > 0) Object.defineProperty(tex, '_retryAt', { value: Date.now() + 4000, configurable: true, writable: true });
    _cache[key] = tex;
    _capCache();
    delete _building[key];
  });
}

/** v2.3.4368: settles once (id, colorId)'s recolour is made (at once when
 *  there is none to make, or it is made) -- the loading screen waits for the
 *  local player's own eyewear colour (preloadTraits), which until now was first
 *  baked by the draw and showed native for its first frames (sweep V18 R8-11;
 *  the PRELOADING law, CLAUDE.md section 7). */
export function coloredEyewearReady(id, colorId) {
  return headLookReady().then(() => {
    getColoredEyewearTextures(id, colorId);
    const p = _building[id + '/' + colorId];
    return p ? p.catch(() => {}) : undefined;
  });
}

/** Recoloured texture map for (eyewearId, colorId), or null for the native
 *  colour / while baking -- the caller falls back to the native textures. */
export function getColoredEyewearTextures(id, colorId) {
  if (!id || id === 'none') return null;
  if (!colorId || colorId === 'default') return headLookAsDrawn('eyewear', id);   /* v2.3.6968 (card LIT, PR 9): in its own colours, while lit, from the numbers as drawn (headLook.js headLookAsDrawn); else null: the shipped picture */
  /* An unlisted pair, or a colour it does not offer, renders native -- so a
     saved appearance naming either falls back cleanly rather than showing
     something the picker no longer offers (the v2.3.1927 hat precedent). */
  if (!eyewearColorTarget(colorId, id)) return headLookAsDrawn('eyewear', id);   /* v2.3.6968: its own colours, lit */
  /* v2.3.3753: from the shared numbers when they can draw it (headLook.js) */
  const look = headLookTextures('eyewear', id, eyewearColorTarget(colorId, id));
  if (look) return look;
  const key = id + '/' + colorId;
  const e = _cache[key];
  if (e === undefined) { build(id, colorId); return null; }
  if (e === 'loading') return null;
  if (e._retryAt && Date.now() >= e._retryAt && !_building[key]) { e._retryAt = 0; build(id, colorId, e); }
  delete _cache[key]; _cache[key] = e;   /* LRU touch */
  return e;
}

/* QA hook, same shape as eyewearCatalog's __btSetEyewear (v2.3.2424).  The
   claim worth pinning is not "a swatch lit up" -- it is that the bake produces
   a real texture per facing, for the facings the art HAS, and that an excluded
   or unlisted pair falls back to native art instead.  None of that is visible
   in the DOM and none of it is reachable from a built bundle, so it is exposed
   here rather than by importing the source module (which only resolves in a
   dev server, not in the `dist/` the QA harness serves). */
if (typeof window !== 'undefined') {
  window.__btEyewearColor = {
    paints: eyewearPaints,
    colorsFor: eyewearColorsFor,
    excluded: eyewearColorExcluded,
    target: eyewearColorTarget,
    get: getEyewearColor,
    set: setEyewearColor,
    textures: getColoredEyewearTextures,
  };
}

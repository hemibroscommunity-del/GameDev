/* Hat-color catalog + selection store + in-game recolored-texture cache.
 *
 * Only offered for hats flagged `solid` in headwearCatalog (single-color
 * designs).  Recolor is a brightness-ratio retint of every opaque hat pixel
 * -- the same method as hair color, shared via recolorHairToCanvas -- so the
 * hat lands on the chosen tone with its shading preserved.
 *
 * `target` is the LIT hat color; null = the sprite's native color.
 */

import { isPaintedItem, originalItemId } from './paintedItems.js';
import { Cache, Texture } from 'pixi.js';
import { releaseCanvasSource } from '../releaseCanvasTexture.js';   /* v2.3.3074 */
import { keepAsImage } from '../keepAsImage.js';   /* v2.3.3606 */
import { recolorHairToCanvas, shadePaintedItem } from '../characterPortrait.js';
import { headwearIsSolid } from './headwearCatalog.js';
import { recolorEnabled, SOLID_ONLY_HAT_COLOR } from './recolorOptions.js';
import { segmentMaterials, mainMaterial } from './traitMaterials.js'; /* v2.3.1926 */
import { assetUrl } from '../../game/assetUrl.js';   /* v2.3.6745: a trait picture at its file's version (card KEEP part 6) */
import { loadTraitImg } from './traitImg.js';   /* v2.3.3689: a stalled picture is asked for again */
import { headLookTextures, headLookReady, headLookAsDrawn } from './headLook.js';   /* v2.3.3753: drawn from the shared numbers; v2.3.6968: + as drawn, lit */
import { litDeskTagFacing } from '../litDesk.js';   /* v2.3.6968 (card LIT, PR 9) */

export const HAT_COLOR_CATALOG = [
  { id: 'default', name: 'Default', swatch: '#7c6cff', target: null },
  { id: 'red',     name: 'Red',     swatch: '#c0392b', target: [196, 64, 50] },
  { id: 'orange',  name: 'Orange',  swatch: '#d97a1f', target: [214, 126, 40] },
  { id: 'yellow',  name: 'Yellow',  swatch: '#d9b53a', target: [220, 190, 70] },
  { id: 'green',   name: 'Green',   swatch: '#3a9a52', target: [70, 160, 86] },
  { id: 'teal',    name: 'Teal',    swatch: '#2aa9a0', target: [52, 178, 168] },
  { id: 'blue',    name: 'Blue',    swatch: '#3a5bd0', target: [74, 96, 200] },
  { id: 'purple',  name: 'Purple',  swatch: '#7c4bd0', target: [128, 80, 208] },
  { id: 'pink',    name: 'Pink',    swatch: '#d05a9a', target: [212, 110, 168] },
  { id: 'black',   name: 'Black',   swatch: '#2b2b30', target: [46, 46, 52] },
  { id: 'white',   name: 'White',   swatch: '#e6e6ec', target: [230, 230, 236] },
  { id: 'gray',    name: 'Gray',    swatch: '#8a8a92', target: [140, 140, 148] },
];

/* v2.3.1927: colours a particular hat does not offer.
 *
 * Owner, after reviewing all 39 hats in all 11 colours: "keep all of them
 * except the yellow recolor for crown (the default is already yellow)."  It is
 * not that yellow looks wrong on the crown -- it is that the crown IS gold, so
 * the swatch is a control that appears to do nothing, which reads as broken.
 *
 * The list is per hat rather than a rule, because that is the only thing that
 * can be right here: whether a colour is worth offering is a look at the art,
 * not something derivable from it.  Add ids as they are reviewed.
 *
 * Object.create(null): keyed by a trait id that arrives from a saved
 * appearance, and a plain {} silently no-ops on '__proto__' (CLAUDE.md rule 4). */
const HAT_COLOR_EXCLUDE = Object.create(null);
HAT_COLOR_EXCLUDE.crown = ['yellow'];

/** True if `colorId` is deliberately not offered on `hatId`. */
export function hatColorExcluded(hatId, colorId) {
  const skip = hatId && HAT_COLOR_EXCLUDE[hatId];
  return !!(skip && skip.indexOf(colorId) >= 0);
}

/** The colours a hat's picker should show. */
export function hatColorsFor(hatId) {
  const skip = hatId && HAT_COLOR_EXCLUDE[hatId];
  return skip ? HAT_COLOR_CATALOG.filter(c => skip.indexOf(c.id) < 0) : HAT_COLOR_CATALOG;
}

/* `hatId` is optional: without it no exclusion applies, so a caller that has
   no hat in hand keeps the behaviour it always had. */
export function hatColorTarget(id, hatId) {
  if (!recolorEnabled('hat')) return null;  /* v2.3.1494 */
  if (hatColorExcluded(originalItemId(hatId), id)) return null;
  const e = HAT_COLOR_CATALOG.find(c => c.id === id);
  return (e && e.target) || null;
}

/* ── selection store (localStorage) ── */
const STORAGE_KEY = 'bt-hatcolor';
let _active = 'default';
try {
  const saved = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY);
  if (saved) _active = saved;
} catch (e) { /* localStorage unavailable */ }

const _listeners = new Set();

/** Currently selected hat color id ('default' = sprite's native color). */
export function getHatColor() { return _active; }

/** Set + persist the active hat color.  Notifies listeners.  No-op if
 *  unchanged. */
export function setHatColor(id) {
  if (id === _active) return;
  _active = id;
  try { localStorage.setItem(STORAGE_KEY, id); } catch (e) { /* ignore */ }
  _listeners.forEach(fn => { try { fn(id); } catch (e) { /* ignore */ } });
}

/** Subscribe to selection changes.  Returns an unsubscribe fn. */
export function onHatColorChange(fn) {
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}

/* ── in-game recolored hat textures ── */
const DIRS = ['east', 'north', 'northeast', 'south', 'southwest'];
/* v2.3.6745 (card KEEP part 6): TRAIT_VER ('2.3.3590') went.  Every trait picture here is asked for
                                   through assetUrl (src/game/assetUrl.js), at its own file's version, so a changed picture or
                                   meta.json is a new address by itself, and /sprites/traits/ can be kept a year.  What the key was:
                                   v2.3.2174: de-fringe sweep across the trait sheets (tools/sprite-defringe.py); see playerSprites VERSION 101.
                                   v2.3.2386: BUMPED FOR THE EYEWEAR REDRAW, and this is the first time it has HAD to move.
                                   Every earlier eyewear commit ADDED art -- new URLs, nothing cached to go stale.  v2.3.2379 is the
                                   first that CHANGED art already on main: seven pairs redrawn under their existing paths, plus
                                   v2.3.2380's flip/scale and v2.3.2385's northeast restore.  A returning player holds
                                   `<id>/south.png?v=2.3.2174` in their browser cache, so without this they keep the exact art the
                                   owner replaced for looking bad.  Worse, meta.json rides the SAME key: art and meta can go stale
                                   independently, and new anchors over old art put the piece somewhere else on the face.
                                   The cost is one re-download of every trait sheet, once, for everyone -- which is what this
                                   constant is for.  Six copies, all six move together (grep TRAIT_VER).
                                   v2.3.2390: moved again, for the same reason and the second time it has ever had to.  The Thug Life
                                   south frame lost its raised temple wedges and its meta.json bbox changed with them, both under paths
                                   already on main -- exactly the shape of change this key exists for.
                                   v2.3.2395: and again, for meta.json ALONE this time -- no art byte changed.  The monocle's southwest
                                   nudge and the golden glasses' south scale are both placement numbers, and placement rides this same
                                   key: a returning player holding the old meta.json would wear the new art at the old anchors, which is
                                   the failure mode the v2.3.2386 note above already calls out.
                                   v2.3.2411: and again, meta.json alone again -- the golden monocle's SOUTH nudge (crownNudge.south
                                   x -12 -> -8, owner: "the south facing monocle needs to be nudged a bit to the right too").  Same
                                   reasoning as v2.3.2395 six lines up, and the fact that this is the THIRD placement-only bump is the
                                   point worth writing down: placement lives in meta.json, meta.json rides this key, so every by-eye
                                   correction the owner asks for costs one bump.  A returning player holding the old meta.json wears the
                                   art at the old anchors, i.e. sees the exact placement they just asked to have changed. */
/* `${hatId}/${colorId}` -> { east:Texture, ... } | 'loading' */
const _cache = {};

/* v2.3.3689: a stalled request is given up on and asked again (traitImg.js),
   so a recolour is never left in the native colour for one facing */
const loadImg = (url) => loadTraitImg(assetUrl(url));   /* v2.3.6745: the door -- every picture here at its file's version (card KEEP part 6) */

/* Mean luminance of opaque pixels across SEVERAL images (×1.15), so all of a
   hat's facings share ONE recolour reference. Keying every direction off the
   same ref makes the chosen hat colour land on the same tone per angle instead
   of drifting with each sheet's own outline-to-fabric pixel ratio. */
/* v2.3.1926: returns the MATERIAL PROFILE as well, from the same single read of
   the pixels -- which material is the hat's own colour, so a recolour can leave
   the eyes, the teeth, the band and the outline alone (traitMaterials.js).
   `ref` is byte-for-byte the number this function always returned; the recolour
   of the hat's own material is therefore unchanged, and the only difference
   anywhere is the materials that are now skipped. */
function _pooledProfile(imgs, hatId) {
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
  return { ref: Math.max(1, n ? (sum / n) * 1.15 : maxL), mats, main: mainMaterial(hatId, mats) };
}

/* hatId -> shared pooled recolour profile (reference luminance + the hat's
   materials), cached across colours and reused by the character-creator
   portrait so its hat shade matches the in-game one.
   Object.create(null): keyed by a trait id that reaches here from a saved
   appearance, and a plain {} silently no-ops on '__proto__' (CLAUDE.md rule 4). */
const _refCache = Object.create(null);
export function getHatRef(hatId) {
  if (!hatId || hatId === 'none') return Promise.resolve(0);
  if (_refCache[hatId]) return Promise.resolve(_refCache[hatId]);
  return Promise.all(DIRS.map(dir =>
    loadImg(`/sprites/traits/headwear/${hatId}/${dir}.png`).then(img => img).catch(() => null)
  )).then(imgs => (_refCache[hatId] = _pooledProfile(imgs, hatId)));
}

/* v2.3.1119: bound the recolor cache (see hairColorCatalog for rationale) --
   LRU cap with a 30s-deferred source destroy so a crowded zone can't grow it
   without limit. */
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

/* v2.3.3520: each build's promise while it runs (coloredHatReady) */
const _building = Object.create(null);
function build(hatId, colorId, prev) {
  const target = hatColorTarget(colorId);
  const key = hatId + '/' + colorId;
  if (!prev) _cache[key] = 'loading';
  const tex = prev ? { ...prev } : {};
  const want = prev ? DIRS.filter((dir) => !tex[dir]) : DIRS;
  if (!want.length) return;
  /* Load every facing FIRST, derive one shared reference, then recolour each
     with it -> identical tone per angle. */
  _building[key] = Promise.all(want.map(dir =>
    loadImg(`/sprites/traits/headwear/${hatId}/${dir}.png`).then(img => ({ dir, img })).catch(() => ({ dir, img: null }))
  )).then(loaded => {
    /* v2.3.4368: the shared reference in a try too (a throw here sank every
       facing); without one each facing is recoloured on its own, as hair is */
    let prof;
    if (!isPaintedItem(hatId)) try { prof = _refCache[hatId] || (_refCache[hatId] = _pooledProfile(loaded.map(l => l.img), hatId)); } catch (e) { prof = undefined; }
    let missing = 0;
    for (const { dir, img } of loaded) {
      if (!img) { missing++; continue; } /* dir missing -> renderer falls back & retries */
      /* v2.3.4368: a try per facing, as hair and beard have: one facing that
         throws (iOS refusing a canvas) left the key 'loading' for the visit,
         never rebuilt or evicted, every facing in its native colour (sweep
         V18 R8-11) */
      try {
        const cv = isPaintedItem(hatId) ? shadePaintedItem(img, hatId, target) : recolorHairToCanvas(img, target, prof);
        const t = Texture.from(cv);
        if (t && t.source) { t.source.scaleMode = 'linear'; t.source.autoGenerateMipmaps = true; keepAsImage(t.source, Cache); }   /* v2.3.3606: kept as an image of itself (keepAsImage.js) */
        tex[dir] = litDeskTagFacing(t, 'headwear', hatId, dir);   /* v2.3.6968: a computer's lit form finds its shape (litDesk.js) */
      } catch (e) { missing++; /* that facing falls back to native art */ }
    }
    if (missing > 0) Object.defineProperty(tex, '_retryAt', { value: Date.now() + 4000, configurable: true, writable: true });
    _cache[key] = tex;
    _capCache();
    delete _building[key];
  });
}

/** v2.3.3520: settles once (hatId, colorId)'s recolour is made (at once when
 *  there is none to make, or it is made) -- the loading screen waits for it. */
export function coloredHatReady(hatId, colorId) {
  /* v2.3.3753: the numbers first, so yours is drawn from them, not copied */
  return headLookReady().then(() => {
    getColoredHatTextures(hatId, colorId);
    const p = _building[hatId + '/' + colorId];
    return p ? p.catch(() => {}) : undefined;
  });
}

/** Recolored hat texture map for (hatId, colorId), or null for the default
 *  color / while baking (caller falls back to the native-color textures). */
export function getColoredHatTextures(hatId, colorId) {
  /* v2.3.1927: an excluded colour renders as the hat's native art, so a saved
     appearance that still names one falls back cleanly instead of showing a
     colour the picker no longer offers. */
  if (!hatId || hatId === 'none') return null;
  if (!colorId || colorId === 'default' || !hatColorTarget(colorId, hatId)) return headLookAsDrawn('headwear', hatId);   /* v2.3.6968 (card LIT, PR 9): in its own colours, while lit, from the numbers as drawn (headLook.js headLookAsDrawn); else null: the shipped picture */
  /* v2.3.1493: enforce what line 3 of this file has always claimed -- recolor
     is for `solid` hats only.  It was never checked anywhere, so the picker was
     offered on every hat, and the retint is a brightness-ratio pass over EVERY
     opaque pixel: on a multi-tone hat it flattens the accents it was written to
     preserve, and on the generated batch (v2.3.1488+), whose frames still carry
     the head they were drawn on, it repaints that head a flat color and turns a
     hidden passenger into a glaring second head.  Gating here rather than only
     in the picker matters: hatColor persists in localStorage, so a player who
     already chose one would keep seeing it long after the picker was hidden. */
  if (SOLID_ONLY_HAT_COLOR && !headwearIsSolid(hatId)) return headLookAsDrawn('headwear', hatId);   /* v2.3.6968: its own colours, lit */
  /* v2.3.3753: from the shared numbers when they can draw it (headLook.js) */
  const look = headLookTextures('headwear', hatId, hatColorTarget(colorId, hatId));
  if (look) return look;
  const key = hatId + '/' + colorId;
  const e = _cache[key];
  if (e === undefined) { build(hatId, colorId); return null; }
  if (e === 'loading') return null;
  if (e._retryAt && Date.now() >= e._retryAt && !_building[key]) { e._retryAt = 0; build(hatId, colorId, e); }
  /* LRU touch: keep actively-rendered hats out of the eviction front. */
  delete _cache[key]; _cache[key] = e;
  return e;
}

/* v2.3.3580: for tools/qa/npc-looks.mjs, which dresses a bro in each townsperson's creator look (as __btSetHair) */
if (typeof window !== 'undefined') window.__btSetHatColor = setHatColor;

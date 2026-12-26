/* Shirt color catalog + selection store + recolored-texture cache.
 *
 * Mirror of facialHairColorCatalog.js.  Shirt sprites are shirt-only, so a
 * recolor is a brightness-ratio retint of every opaque pixel (the shared
 * recolorHairToCanvas) -- the native blue becomes any chosen color while the
 * shading + black outline are preserved.
 *
 * `target` is the LIT shirt color; null = the sprite's native color.
 */

import { shirtStyle } from './shirtStyles.js';
import { Cache, Texture } from 'pixi.js';
import { releaseCanvasSource } from '../releaseCanvasTexture.js';   /* v2.3.3074 */
import { keepAsImage } from '../keepAsImage.js';   /* v2.3.3606 */
import { recolorHairToCanvas } from '../characterPortrait.js';
import { assetUrl } from '../../game/assetUrl.js';   /* v2.3.6745: a trait picture at its file's version (card KEEP part 6) */
import { loadTraitImg } from './traitImg.js';   /* v2.3.3689: a stalled picture is asked for again */

export const SHIRT_COLOR_CATALOG = [
  { id: 'default', name: 'Default', swatch: '#3a5bd0', target: null },
  { id: 'red',     name: 'Red',     swatch: '#b5402a', target: [185, 58, 46] },
  { id: 'orange',  name: 'Orange',  swatch: '#d97a1f', target: [212, 120, 42] },
  { id: 'yellow',  name: 'Yellow',  swatch: '#d9b53a', target: [216, 190, 72] },
  { id: 'green',   name: 'Green',   swatch: '#3a9a52', target: [70, 160, 84] },
  { id: 'teal',    name: 'Teal',    swatch: '#2aa9a0', target: [52, 172, 162] },
  { id: 'blue',    name: 'Blue',    swatch: '#3a5bd0', target: [72, 100, 200] },
  { id: 'navy',    name: 'Navy',    swatch: '#2a3470', target: [46, 56, 120] },
  { id: 'purple',  name: 'Purple',  swatch: '#7c4bd0', target: [126, 78, 200] },
  { id: 'pink',    name: 'Pink',    swatch: '#d05a9a', target: [214, 112, 168] },
  { id: 'white',   name: 'White',   swatch: '#e6e6ec', target: [224, 224, 230] },
  { id: 'gray',    name: 'Gray',    swatch: '#8a8a92', target: [140, 140, 148] },
  { id: 'black',   name: 'Black',   swatch: '#2c2c30', target: [46, 46, 52] },
];

export function shirtColorTarget(id) {
  const e = SHIRT_COLOR_CATALOG.find(c => c.id === id);
  return (e && e.target) || null;
}

/* The 'default' shirt color has target=null (it meant "native sprite blue" in
   the old overlay system).  The baked/procedural shirt has no sprite, so map
   default -> this concrete blue (== the #3a5bd0 swatch). */
export const SHIRT_DEFAULT_RGB = [58, 91, 208];

/** Resolve the LIT fill color for a shirt selection, or null when no shirt.
 *  Used by the baked torso-fill (playerSkins) and the login preview. */
export function shirtFill(shirtId, colorId) {
  if (!shirtId || shirtId === 'none') return null;
  // Painted fabrics already contain their original dye. Only the plain
  // tee needs the legacy default blue when no swatch has been selected.
  return shirtColorTarget(colorId) || (shirtStyle(shirtId) ? null : SHIRT_DEFAULT_RGB);
}

/* ── selection store (localStorage) ── */
const STORAGE_KEY = 'bt-shirtcolor';
let _active = 'default';
try {
  const saved = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY);
  if (saved) _active = saved;
} catch (e) { /* localStorage unavailable */ }

const _listeners = new Set();

/** Currently selected shirt color id ('default' = sprite's native color). */
export function getShirtColor() { return _active; }

/** Set + persist the active shirt color.  No-op if unchanged. */
export function setShirtColor(id) {
  if (id === _active) return;
  _active = id;
  try { localStorage.setItem(STORAGE_KEY, id); } catch (e) { /* ignore */ }
  _listeners.forEach(fn => { try { fn(id); } catch (e) { /* ignore */ } });
}

/** Subscribe to selection changes.  Returns an unsubscribe fn. */
export function onShirtColorChange(fn) {
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}

/* ── in-game recolored shirt textures ── */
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
                                   the failure mode the v2.3.2386 note above already calls out. */
/* `${shirtId}/${colorId}` -> { east:Texture, ... } | 'loading' */
const _cache = {};

/* v2.3.3689: a stalled request is given up on and asked again (traitImg.js),
   so a recolour is never left in the native colour for one facing */
const loadImg = (url) => loadTraitImg(assetUrl(url));   /* v2.3.6745: the door -- every picture here at its file's version (card KEEP part 6) */

/* ═══ v2.3.2122: THE FOURTH RECOLOUR CACHE GETS ITS CAP ═══
 * v2.3.1119 bounded the hair, beard and hat caches with this exact code and
 * this exact reason — "so a crowded multiplayer zone can't grow it without
 * bound (one ~1MB, 5-dir entry per unique appearance)".  Shirts were missed.
 *
 * Found while hunting the demo's slowdown ("gameplay slowed down significantly
 * like accumulation over time"), and it is honest to say what this is and is
 * not: the shirt key is `shirtId/colorId` over 2 styles and 12 colours, so the
 * ceiling is ~24 entries rather than unbounded, and neither soak
 * (tools/qa/mp/mp-soak, mp-crowdsoak) reproduced the slowdown at all.  So this
 * is NOT a proven cause — it is a real, bounded miss in a set of four caches
 * where the other three are capped at 12, fixed because a crowded room is
 * exactly where it fills and leaving one of four uncapped is the kind of
 * inconsistency the next person has to re-derive from scratch.
 *
 * LRU with a 30s-deferred source destroy, identical to its three siblings: the
 * getter re-touches its key so live appearances stay resident, and eviction
 * never kills an in-flight bake or a texture that might still be mid-frame. */
const _CACHE_CAP = 48;
function _capCache() {
  const keys = Object.keys(_cache);
  if (keys.length <= _CACHE_CAP) return;
  for (const k of keys) {
    const e = _cache[k];
    if (e === 'loading') continue;        // never evict an in-flight bake
    delete _cache[k];
    setTimeout(() => {
      try { for (const dir in e) { const t = e[dir]; if (t && t.source) releaseCanvasSource(t.source); } }   /* v2.3.3074: Cache entry and canvas too (TRAPS §139) */
      catch (err) { /* ignore */ }
    }, 30000);
    break;
  }
}

function build(shirtId, colorId, prev) {
  const target = shirtColorTarget(colorId);
  const key = shirtId + '/' + colorId;
  if (!prev) _cache[key] = 'loading';
  const tex = prev ? { ...prev } : {};
  const want = prev ? DIRS.filter((dir) => !tex[dir]) : DIRS;
  if (!want.length) return;
  let missing = 0;
  Promise.all(want.map(async dir => {
    try {
      const img = await loadImg(`/sprites/traits/shirt/${shirtId}/${dir}.png`);
      const cv = recolorHairToCanvas(img, target);
      const t = Texture.from(cv);
      if (t && t.source) { t.source.scaleMode = 'linear'; t.source.autoGenerateMipmaps = true; keepAsImage(t.source, Cache); }   /* v2.3.3606: kept as an image of itself (keepAsImage.js) */
      tex[dir] = t;
    } catch (e) { missing++; /* dir missing -> renderer falls back & retries */ }
  })).then(() => {
    if (missing > 0) Object.defineProperty(tex, '_retryAt', { value: Date.now() + 4000, configurable: true, writable: true });
    _cache[key] = tex; _capCache();
  });
}

/** Recolored shirt texture map for (shirtId, colorId), or null for the
 *  default color / while baking (caller falls back to native textures). */
export function getColoredShirtTextures(shirtId, colorId) {
  if (!shirtId || shirtId === 'none' || !colorId || colorId === 'default' || !shirtColorTarget(colorId)) return null;
  const key = shirtId + '/' + colorId;
  const e = _cache[key];
  if (e === undefined) { build(shirtId, colorId); return null; }
  if (e === 'loading') return null;
  if (e._retryAt && Date.now() >= e._retryAt) { e._retryAt = 0; build(shirtId, colorId, e); }
  /* LRU touch: move this key to newest so _capCache evicts a genuinely cold
     one — the appearance being rendered right now must never be the one
     thrown away. */
  delete _cache[key]; _cache[key] = e;
  return e;
}

/* v2.3.3580: for tools/qa/npc-looks.mjs, which dresses a bro in each townsperson's creator look (as __btSetHair) */
if (typeof window !== 'undefined') window.__btSetShirtColor = setShirtColor;

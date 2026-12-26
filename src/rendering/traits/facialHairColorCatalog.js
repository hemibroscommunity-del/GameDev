/* Facial-hair (beard) color catalog + selection store + recolored-texture
 * cache.  Beard sprites are beard-only, so recolor is a brightness-ratio
 * retint of every opaque pixel -- same method as hair color, shared via
 * recolorHairToCanvas.  Independent selection from hair color so a player
 * can mismatch beard and hair.
 *
 * `target` is the LIT beard color; null = the sprite's native color.
 */

import { paintedFace } from './paintedItems.js';
import { Cache, Texture } from 'pixi.js';
import { releaseCanvasSource } from '../releaseCanvasTexture.js';   /* v2.3.3074 */
import { keepAsImage } from '../keepAsImage.js';   /* v2.3.3606 */
import { recolorHairToCanvas, shadePaintedItem } from '../characterPortrait.js';
import { recolorEnabled } from './recolorOptions.js';
import { assetUrl } from '../../game/assetUrl.js';   /* v2.3.6745: a trait picture at its file's version (card KEEP part 6) */
import { loadTraitImg } from './traitImg.js';   /* v2.3.3689: a stalled picture is asked for again */
import { headLookTextures, headLookReady, headLookAsDrawn } from './headLook.js';   /* v2.3.3753: drawn from the shared numbers; v2.3.6968: + as drawn, lit */
import { litDeskTagFacing } from '../litDesk.js';   /* v2.3.6968 (card LIT, PR 9) */

export const FACIALHAIR_COLOR_CATALOG = [
  { id: 'default', name: 'Default', swatch: '#5a3a22', target: null },
  { id: 'black',   name: 'Black',   swatch: '#2b2420', target: [46, 40, 38] },
  { id: 'brown',   name: 'Brown',   swatch: '#6e4423', target: [112, 72, 40] },
  { id: 'auburn',  name: 'Auburn',  swatch: '#8a3a22', target: [140, 70, 44] },
  { id: 'blonde',  name: 'Blonde',  swatch: '#d4af5a', target: [212, 176, 96] },
  { id: 'gray',    name: 'Gray',    swatch: '#9a9a9e', target: [156, 156, 162] },
  { id: 'red',     name: 'Red',     swatch: '#b5402a', target: [170, 58, 42] },
  { id: 'white',   name: 'White',   swatch: '#e6e6ec', target: [228, 228, 234] },
];

export function facialHairColorTarget(id) {
  if (!recolorEnabled('beard')) return null;  /* v2.3.1494 */
  const e = FACIALHAIR_COLOR_CATALOG.find(c => c.id === id);
  return (e && e.target) || null;
}

/* ── selection store (localStorage) ── */
const STORAGE_KEY = 'bt-beardcolor';
let _active = 'default';
try {
  const saved = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY);
  if (saved) _active = saved;
} catch (e) { /* localStorage unavailable */ }

const _listeners = new Set();

/** Currently selected beard color id ('default' = sprite's native color). */
export function getFacialHairColor() { return _active; }

/** Set + persist the active beard color.  No-op if unchanged. */
export function setFacialHairColor(id) {
  if (id === _active) return;
  _active = id;
  try { localStorage.setItem(STORAGE_KEY, id); } catch (e) { /* ignore */ }
  _listeners.forEach(fn => { try { fn(id); } catch (e) { /* ignore */ } });
}

/** Subscribe to selection changes.  Returns an unsubscribe fn. */
export function onFacialHairColorChange(fn) {
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}

/* ── in-game recolored beard textures ── */
const DIRS = ['east', 'north', 'northeast', 'south', 'southwest'];
const FRONT = ['east', 'south', 'southwest'];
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
/* `${fhId}/${colorId}` -> { east:Texture, ... } | 'loading' */
const _cache = {};

/* v2.3.3689: a stalled request is given up on and asked again (traitImg.js),
   so a recolour is never left in the native colour for one facing */
const loadImg = (url) => loadTraitImg(assetUrl(url));   /* v2.3.6745: the door -- every picture here at its file's version (card KEEP part 6) */

/* v2.3.1119: bound the recolor cache (see hairColorCatalog for rationale) --
   LRU cap with a 30s-deferred source destroy. */
const _CACHE_CAP = 48;
const _RETRY_MS = 2500;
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

/* v2.3.3520: each build's promise while it runs (coloredFacialHairReady) */
const _building = Object.create(null);
function build(fhId, colorId, prev) {
  const target = facialHairColorTarget(colorId);
  const key = fhId + '/' + colorId;
  if (_building[key]) return;
  if (!prev) _cache[key] = 'loading';
  const tex = prev ? { ...prev } : {};
  const faces = fhId === 'newbro-beard' ? DIRS : FRONT;
  const need = faces.filter(d => !tex[d]);
  _building[key] = Promise.all(need.map(async dir => {
    try {
      const img = await loadImg(fhId === 'newbro-beard' ? `/sprites/newbro/beard/${dir}.png` : `/sprites/traits/facialhair/${fhId}/${dir}.png`);
      const cv = (fhId === 'newbro-beard' || paintedFace('facialhair', fhId)) ? shadePaintedItem(img, fhId, target) : recolorHairToCanvas(img, target);
      const t = Texture.from(cv);
      if (t && t.source) { t.source.scaleMode = 'linear'; t.source.autoGenerateMipmaps = true; keepAsImage(t.source, Cache); }   /* v2.3.3606: kept as an image of itself (keepAsImage.js) */
      tex[dir] = litDeskTagFacing(t, 'facialhair', fhId, dir);   /* v2.3.6968: a computer's lit form finds its shape (litDesk.js) */
    } catch (e) { /* dir missing -> renderer falls back */ }
  })).then(() => {
    const partial = faces.some(d => !tex[d]);
    if (partial) Object.defineProperty(tex, '_retryAt', { value: Date.now() + _RETRY_MS, enumerable: false, configurable: true });
    _cache[key] = tex; _capCache(); delete _building[key];
  });
}

/** v2.3.3520: settles once (fhId, colorId)'s recolour is made (at once when
 *  there is none to make, or it is made) -- the loading screen waits for it. */
export function coloredFacialHairReady(fhId, colorId) {
  /* v2.3.3753: the numbers first, so yours is drawn from them, not copied */
  return headLookReady().then(() => {
    getColoredFacialHairTextures(fhId, colorId);
    const p = _building[fhId + '/' + colorId];
    return p ? p.catch(() => {}) : undefined;
  });
}

/** Recolored beard texture map for (fhId, colorId), or null for the default
 *  color / while baking (caller falls back to the native-color textures). */
export function getColoredFacialHairTextures(fhId, colorId) {
  if (!fhId || fhId === 'none') return null;
  if (!colorId || colorId === 'default' || !facialHairColorTarget(colorId)) return headLookAsDrawn('facialhair', fhId);   /* v2.3.6968 (card LIT, PR 9): in its own colours, while lit, from the numbers as drawn (headLook.js headLookAsDrawn); else null: the shipped picture */
  /* v2.3.3753: from the shared numbers when they can draw it (headLook.js) */
  const look = headLookTextures('facialhair', fhId, facialHairColorTarget(colorId));
  if (look) return look;
  const key = fhId + '/' + colorId;
  const e = _cache[key];
  if (e === undefined) { build(fhId, colorId); return null; }
  if (e === 'loading') return null;
  if (e._retryAt && Date.now() >= e._retryAt && !_building[key]) build(fhId, colorId, e);
  /* LRU touch: keep actively-rendered beards out of the eviction front. */
  delete _cache[key]; _cache[key] = e;
  return e;
}

/* v2.3.3580: for tools/qa/npc-looks.mjs, which dresses a bro in each townsperson's creator look (as __btSetHair) */
if (typeof window !== 'undefined') window.__btSetFacialHairColor = setFacialHairColor;

/* Hair-color catalog + selection store + in-game recolored-texture cache.
 *
 * Hair sprites are hair-only (transparent elsewhere), so recoloring is just
 * a brightness-ratio retint of every opaque pixel -- the same method as the
 * skin recolor, shared with the login portrait (recolorHairToCanvas).  This
 * module owns the catalog + persisted selection AND the per-(hairId,colorId)
 * Pixi-texture cache the renderer pulls from.
 *
 * `target` is the LIT hair color for that choice; null = the sprite's
 * native color (no recolor).
 */

import { isPaintedItem } from './paintedItems.js';
import { Cache, Texture } from 'pixi.js';
import { releaseCanvasSource } from '../releaseCanvasTexture.js';   /* v2.3.3074 */
import { keepAsImage } from '../keepAsImage.js';   /* v2.3.3606 */
import { recolorHairToCanvas, shadePaintedItem } from '../characterPortrait.js';
import { recolorEnabled } from './recolorOptions.js';
import { assetUrl } from '../../game/assetUrl.js';   /* v2.3.6745: a trait picture at its file's version (card KEEP part 6) */
import { loadTraitImg } from './traitImg.js';   /* v2.3.3689: a stalled picture is asked for again */
import { headLookTextures, headLookReady, headLookAsDrawn } from './headLook.js';   /* v2.3.3753: drawn from the shared numbers; v2.3.6968: + as drawn, lit */
import { litDeskTagFacing } from '../litDesk.js';   /* v2.3.6968 (card LIT, PR 9) */

export const HAIR_COLOR_CATALOG = [
  { id: 'default', name: 'Default', swatch: '#5a3a22', target: null },
  { id: 'black',   name: 'Black',   swatch: '#2b2420', target: [46, 40, 38] },
  { id: 'brown',   name: 'Brown',   swatch: '#6e4423', target: [112, 72, 40] },
  { id: 'auburn',  name: 'Auburn',  swatch: '#8a3a22', target: [140, 70, 44] },
  { id: 'blonde',  name: 'Blonde',  swatch: '#d4af5a', target: [212, 176, 96] },
  { id: 'gray',    name: 'Gray',    swatch: '#9a9a9e', target: [156, 156, 162] },
  { id: 'red',     name: 'Red',     swatch: '#b5402a', target: [170, 58, 42] },
  { id: 'blue',    name: 'Blue',    swatch: '#3a5bd0', target: [74, 96, 200] },
  /* ═══ v2.3.2241: MORE HAIR COLOURS (owner: "I was looking for pink, it
     wasn't there") ═══
     Pink is the ask; the rest fill gaps the same look-and-not-find would hit
     next.  WHITE is the one that was arguably a bug rather than a gap: the
     beard catalog has had it since it was written and hair never did, so a
     player could give a character a white beard and not white hair.

     `target` is the LIT colour -- the recolor is a brightness-ratio retint of
     every opaque pixel, so a target that is too dark reads as mud on the
     sprite's shadowed side.  These sit in the same brightness band as the
     colours above (compare blonde [212,176,96] and blue [74,96,200]) rather
     than being picked off a colour wheel, which is why the swatches look
     more muted than a pure #FF00FF would.

     The row they live in already scrolls with a "more waiting" fade
     (NameModal's _colorRowRef), so a longer list needs no layout change.
     They also join the randomiser automatically (BroTown's rpick over this
     same catalog) -- which is the point: a random bro can now be pink.

     Deploy-order: hair colour is a pure client cosmetic relayed as `hc`
     (peerCosmetics) with no server validation, so a player on an older build
     who meets a pink-haired character simply renders them in the sprite's
     native colour rather than breaking -- hairColorTarget returns null for an
     id it does not know. */
  { id: 'pink',    name: 'Pink',    swatch: '#e86eaa', target: [232, 110, 170] },
  { id: 'purple',  name: 'Purple',  swatch: '#9a5ac8', target: [150, 90, 200] },
  { id: 'teal',    name: 'Teal',    swatch: '#46b4b4', target: [70, 180, 180] },
  { id: 'green',   name: 'Green',   swatch: '#5aaf5f', target: [90, 175, 95] },
  { id: 'orange',  name: 'Orange',  swatch: '#e18232', target: [225, 130, 50] },
  /* Matched to the beard catalog's white byte-for-byte, so a white beard and
     white hair are the same white. */
  { id: 'white',   name: 'White',   swatch: '#e6e6ec', target: [228, 228, 234] },
];

export function hairColorTarget(id) {
  if (!recolorEnabled('hair')) return null;  /* v2.3.1494 */
  const e = HAIR_COLOR_CATALOG.find(c => c.id === id);
  return (e && e.target) || null;
}

/* ── selection store (localStorage) ── */
const STORAGE_KEY = 'bt-haircolor';
let _active = 'default';
try {
  const saved = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY);
  if (saved) _active = saved;
} catch (e) { /* localStorage unavailable */ }

const _listeners = new Set();

/** Currently selected hair color id ('default' = sprite's native color). */
export function getHairColor() { return _active; }

/** Set + persist the active hair color.  Notifies listeners.  No-op if
 *  unchanged. */
export function setHairColor(id) {
  if (id === _active) return;
  _active = id;
  try { localStorage.setItem(STORAGE_KEY, id); } catch (e) { /* ignore */ }
  _listeners.forEach(fn => { try { fn(id); } catch (e) { /* ignore */ } });
}

/** Subscribe to selection changes.  Returns an unsubscribe fn. */
export function onHairColorChange(fn) {
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}

/* ── in-game recolored hair textures ── */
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
/* `${hairId}/${colorId}` -> { east:Texture, ... } | 'loading' */
const _cache = {};

/* v2.3.3689: a stalled request is given up on and asked again (traitImg.js),
   so a recolour is never left in the native colour for one facing */
const loadImg = (url) => loadTraitImg(assetUrl(url));   /* v2.3.6745: the door -- every picture here at its file's version (card KEEP part 6) */

/* v2.3.1119: cap the recolor cache so a crowded multiplayer zone can't grow it
   without bound (one ~1MB, 5-dir entry per unique hair+colour appearance).  LRU:
   the getter re-touches its key so active appearances stay resident; eviction
   takes the oldest cold entry and destroys its texture sources after 30s
   (deferred so an in-use texture is never killed mid-frame -- same guard as
   entityRenderer's masked-body cache). */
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

/* v2.3.3520: each build's promise while it runs, so the loading screen can
   wait for the local player's own recolour (coloredHairReady) instead of
   showing the hair in its native colour for its first frames */
const _building = Object.create(null);
function build(hairId, colorId, prev) {
  const target = hairColorTarget(colorId);
  const key = hairId + '/' + colorId;
  if (!prev) _cache[key] = 'loading';
  const tex = prev ? { ...prev } : {};
  const want = prev ? DIRS.filter((dir) => !tex[dir]) : DIRS;
  if (!want.length) return;
  let missing = 0;
  _building[key] = Promise.all(want.map(async dir => {
    try {
      const img = await loadImg(`/sprites/traits/hair/${hairId}/${dir}.png`);
      const cv = isPaintedItem(hairId) ? shadePaintedItem(img, hairId, target) : recolorHairToCanvas(img, target);
      const t = Texture.from(cv);
      if (t && t.source) { t.source.scaleMode = 'linear'; t.source.autoGenerateMipmaps = true; keepAsImage(t.source, Cache); }   /* v2.3.3606: kept as an image of itself (keepAsImage.js) */
      tex[dir] = litDeskTagFacing(t, 'hair', hairId, dir);   /* v2.3.6968: a computer's lit form finds its shape (litDesk.js) */
    } catch (e) { missing++; /* dir missing -> renderer falls back & retries */ }
  })).then(() => {
    if (missing > 0) Object.defineProperty(tex, '_retryAt', { value: Date.now() + 4000, configurable: true, writable: true });
    _cache[key] = tex; _capCache(); delete _building[key];
  });
}

/** v2.3.3520: a promise that settles once (hairId, colorId)'s recolour is
 *  made -- at once when there is none to make (the native colour, long hair)
 *  or it is already made.  Kicks the build if nothing has asked yet. */
export function coloredHairReady(hairId, colorId) {
  /* v2.3.3753: the numbers first, so yours is drawn from them, not copied */
  return headLookReady().then(() => {
    getColoredHairTextures(hairId, colorId);
    const p = _building[hairId + '/' + colorId];
    return p ? p.catch(() => {}) : undefined;
  });
}

/** Recolored hair texture map for (hairId, colorId), or null for the default
 *  color / while baking (caller falls back to the native-color textures). */
export function getColoredHairTextures(hairId, colorId) {
  /* The long-hair sprite is ~88% pure black; recoloring it over-processes the
     thin lit rim (a light color washes out, even "black" lifts to a brown-gray)
     while the NATIVE sprite is the truest black.  So long hair always renders
     native -- its picker only offers a single black swatch (see BroTown). */
  if (hairId === 'long') return headLookAsDrawn('hair', hairId);   /* v2.3.6968 (card LIT, PR 9): in its own colours, while lit, from the numbers as drawn (headLook.js headLookAsDrawn); else null: the shipped picture */
  if (!hairId || hairId === 'none') return null;
  if (!colorId || colorId === 'default' || !hairColorTarget(colorId)) return headLookAsDrawn('hair', hairId);
  /* v2.3.3753: from the shared numbers when they can draw it (headLook.js) */
  const look = headLookTextures('hair', hairId, hairColorTarget(colorId));
  if (look) return look;
  const key = hairId + '/' + colorId;
  const e = _cache[key];
  if (e === undefined) { build(hairId, colorId); return null; }
  if (e === 'loading') return null;
  if (e._retryAt && Date.now() >= e._retryAt && !_building[key]) { e._retryAt = 0; build(hairId, colorId, e); }
  /* LRU touch: move this key to newest so _capCache evicts a genuinely cold one. */
  delete _cache[key]; _cache[key] = e;
  return e;
}

/* v2.3.3580: for tools/qa/npc-looks.mjs, which dresses a bro in each townsperson's creator look (as __btSetHair) */
if (typeof window !== 'undefined') window.__btSetHairColor = setHairColor;

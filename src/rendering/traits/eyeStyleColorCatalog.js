import { wardrobe } from '../../data/wardrobe.js';
/* ═══ v2.3.2645: THE EYE STYLES TAKE THE EYE COLOUR ═══
 *
 * Owner: "None of the eyes are recolorable (don't know if they can be)."
 *
 * They can.  This is the bake that does it, and it is the smallest module of
 * its kind in the repo on purpose: NO PALETTE AND NO STORE.
 *
 * ── ONE CONTROL, NOT TWO ──
 * Every other recolourable trait owns three things: a swatch list, a
 * localStorage selection, and a texture bake.  An eye style needs only the
 * third, because the control already exists.  The Eyes tab has had a colour
 * row since v2.3.1928 and it means one thing -- "what colour are your eyes" --
 * so a style worn in that tab should answer to it.  A SECOND swatch row under
 * the same tab, with its own saved value, would ask the player to set their
 * eye colour twice and then watch the two disagree.
 *
 * That is also why this adds nothing to the wire and nothing to the server:
 * 'ec' has been relayed since v2.3.1930, so a peer wearing Demon Eyes in green
 * already arrives with everything needed to draw them.
 *
 * ── WHAT A SWATCH PAINTS, PER STYLE ──
 * The eyewear lesson (v2.3.2424) applies unchanged: the "biggest material"
 * rule lands on a different PART depending on the piece, so the part is pinned
 * per style and NAMED in the picker by eyeStylePaints below.  Measured with
 * segmentMaterials over the three shipped facings, pooled:
 *
 *     sleepy    hue230 42%   dark 32%   hue348 11%   hue278 7%   light 7%
 *     one-eye   light  86%   dark 10%   hue13 5%
 *     demon     hue38  86%   hue15 12%  light 2%
 *     wtf       light  72%   dark 28%
 *
 * SLEEPY pins its navy in traitMaterials.MAIN_MATERIAL (the lid IS its colour;
 * the dark is the outline and the pink inner-corner highlight must survive).
 * DEMON pins 'all' there, because a flame's two tones are one material to the
 * eye and sparing either leaves it half recoloured.
 *
 * ── ONE EYE AND WTF DO NOT FIT A PIN AT ALL, AND THAT IS THE BUG (v2.3.2646) ──
 * Owner, on the first cut: "the pupil for the one eye is only getting
 * recolored around a jagged edge not the whole pupil.  Also the wtf eye pupil
 * area isn't getting recolored."  Both were true, and both came from forcing
 * these two through machinery built for a hat.  Two faults, stacked:
 *
 * (1) THE PUPIL IS NOT ONE MATERIAL.  Pinning `dark` looks obviously right --
 *     it is the only non-white thing on the piece.  It is not: One Eye's pupil
 *     decomposes into the near-black band AND a dark red one, and on its
 *     southwest cell SIX of the nine pupil pixels are the red.  A positive pin
 *     paints part of a pupil and leaves the rest.  What these two pieces
 *     actually are is "the white, and everything that is not the white", so
 *     they SPARE the light material instead of pinning a dark one.
 *
 * (2) A RATIO CANNOT COLOUR A NEAR-BLACK MATERIAL, in either direction.
 *     recolorHairToCanvas multiplies the chosen colour by (pixel luminance /
 *     reference).  WTF's pupil core sits at luminance 1-8 against a material
 *     mean of 18, so red (178,58,48) came out (10,3,3) -- still black.  One
 *     Eye's pupil spans 10 to 104 about a mean of 14, so its core came out dark
 *     red while its rim multiplied past 255 on all three channels and blew out
 *     to WHITE.  A coloured jagged edge round a black pupil: exactly what was
 *     reported.
 *
 *     eyeColorCatalog.js reached this conclusion about the painted-in iris in
 *     v2.3.1928 and answered it by REPLACING the iris outright.  This file
 *     quoted that finding and then shipped a ratio pass anyway, with a better
 *     reference (`matRef`, below).  A better reference does not rescue a ratio
 *     -- the mean is dragged up by the anti-aliased rim, which is what pushed
 *     the core down and the rim through the ceiling.  So these two styles
 *     REPLACE: `flat`, the same answer and the same behaviour the real iris
 *     has had since v2.3.1928.
 *
 * ── matRef, FOR THE TWO THAT DO RETINT ──
 * Sleepy and Demon keep the ratio pass, because their colour carries real
 * shading that a flat fill would destroy.  The reference is still the mean
 * luminance of the pixels the swatch paints rather than of the whole sprite:
 * on a piece that is mostly something else, the sprite mean puts the painted
 * material far from k = 1 and the swatch stops meaning what it says.
 */

import { Cache, Texture } from 'pixi.js';
import { releaseCanvasSource } from '../releaseCanvasTexture.js';   /* v2.3.3074 */
import { keepAsImage } from '../keepAsImage.js';   /* v2.3.3606 */
import { paintedFace, originalItemId } from './paintedItems.js';
import { recolorHairToCanvas, shadePaintedItem } from '../characterPortrait.js';
import { EYE_COLOR_CATALOG, eyeColorTarget } from './eyeColorCatalog.js';
import { recolorEnabled } from './recolorOptions.js';
import { segmentMaterials, materialIndex, mainMaterial } from './traitMaterials.js';
import { assetUrl } from '../../game/assetUrl.js';   /* v2.3.6745: a trait picture at its file's version (card KEEP part 6) */
import { loadTraitImg } from './traitImg.js';   /* v2.3.3689: a stalled picture is asked for again */
import { headLookTextures, headLookReady, headLookAsDrawn } from './headLook.js';   /* v2.3.3753: drawn from the shared numbers; v2.3.6968: + as drawn, lit */
import { litDeskTagFacing } from '../litDesk.js';   /* v2.3.6968 (card LIT, PR 9) */

/* The Eyes tab's own palette, re-exported rather than copied -- see the
   header.  Named so a reader of the picker does not have to know that the two
   rows are the same row. */
export const EYE_STYLE_COLOR_CATALOG = EYE_COLOR_CATALOG;

/* Which styles offer the colour, and what the swatch paints.  An opt-IN, the
   same shape and for the same reason as EYEWEAR_PAINTS: a style imported
   tomorrow gets no colour until someone has looked at its decomposition and
   decided what a swatch should land on.  The MAIN_MATERIAL pin that carries
   out each decision is keyed 'eyes:<id>' -- namespaced because that table is
   keyed by bare trait id across every category, and 'demon' or 'wtf' is
   exactly the sort of id a hat could take later. */
export const EYE_STYLE_PAINTS = Object.create(null);   /* rule 4: id-keyed map */
/* `part` is the label.  With neither `spare` nor `flat`, the style takes the
   positive pin in MAIN_MATERIAL and the ratio retint -- the path every other
   recolourable trait uses. */
// Fitted painted eyes use an authored replacement ramp (not a ratio on near-black).
for (const {id} of wardrobe.eyes) EYE_STYLE_PAINTS[id] = { part: 'Eyes', flat: true };
EYE_STYLE_PAINTS['sleepy'] = { part: 'Lids' };
EYE_STYLE_PAINTS['fierce'] = { part: 'Iris' };
EYE_STYLE_PAINTS['happy'] = { part: 'Lids' };
EYE_STYLE_PAINTS['wink'] = { part: 'Iris' };
EYE_STYLE_PAINTS['feline'] = { part: 'Iris' };
EYE_STYLE_PAINTS['storm'] = { part: 'Bolts' };
EYE_STYLE_PAINTS['starlit'] = { part: 'Stars' };
EYE_STYLE_PAINTS['demon'] = { part: 'Flames' };
/* ...and these two spare the white and replace everything else outright, for
   the two reasons in the header. */
EYE_STYLE_PAINTS['one-eye'] = { part: 'Pupil', spare: 'light', flat: true };
EYE_STYLE_PAINTS['wtf'] = { part: 'Pupils', spare: 'light', flat: true };
/* v2.3.3589: the Alien's almonds were WTF's pupils grown to the whole eye --
   near-black, too dark for a ratio -- so the same rule.
   v2.3.3590: the Alien Eyes are the Hemi Bros collection's now (tools/
   species_alien.py): each a checker of the near-black and the SKIN'S OWN
   SHADOW, the same near-black drawn see-through (alpha 38) over whatever skin
   the player picked.  To the material segmentation both are one dark
   material, so `solid`: paint only the pixels drawn whole, and the shadow
   stays the skin's.  No glint and no white to spare. */
EYE_STYLE_PAINTS['alien'] = { part: 'Eyes', flat: true, solid: true };

/** The rule for a style, or null if it offers no colour. */
function paintRule(id) {
  id = originalItemId(id);
  return (id && id !== 'none' && EYE_STYLE_PAINTS[id]) || null;
}

/** What a swatch paints on this style, or null if it offers no colour. */
export function eyeStylePaints(id) {
  const r = paintRule(id);
  return r ? r.part : null;
}

/** The RGB a style's paintable part should take, or null for its own colours.
 *
 *  Delegates the palette lookup AND the recolorEnabled('eyes') gate to
 *  eyeColorTarget, so the style and the painted-in eyes can never disagree
 *  about what "Blue" is or about whether the feature is on at all. */
export function eyeStyleColorTarget(colorId, styleId) {
  if (!recolorEnabled('eyes')) return null;
  if (!eyeStylePaints(styleId)) return null;
  return eyeColorTarget(colorId);
}

/* ── in-game recoloured eye-style textures ── */
/* Three facings, like the art: north and northeast ship no frame, so loading
   them would 404 twice per style per colour (the eyewear note, v2.3.2361). */
const DIRS = ['east', 'south', 'southwest'];
/* v2.3.6745 (card KEEP part 6): TRAIT_VER ('2.3.3590') went.  Every trait picture here is asked for
                                   through assetUrl (src/game/assetUrl.js), at its own file's version, so a changed picture or
                                   meta.json is a new address by itself, and /sprites/traits/ can be kept a year.  What the key was:
                                   the EIGHTH copy of this key; all move together (grep TRAIT_VER).
                                   v2.3.3590: moved for the Alien Eyes redrawn (entityRenderer.js has the note). */

const _cache = {};

/* v2.3.3689: a stalled request is given up on and asked again (traitImg.js),
   so a recolour is never left in the native colour for one facing */
const loadImg = (url) => loadTraitImg(assetUrl(url));   /* v2.3.6745: the door -- every picture here at its file's version (card KEEP part 6) */

/* One shared profile across a style's facings, pooled for the reason the hat
   (v2.3.1109) and the glasses (v2.3.2424) are: keyed per facing, the chosen
   colour lands on a different tone per angle and the eyes change shade as the
   head turns. */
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
  const rule = paintRule(id) || {};
  /* Exactly one of the two is set.  `spare` names a material to LEAVE ALONE
     and paints the rest; otherwise the positive pin in MAIN_MATERIAL decides
     which single material is painted (-1 there means 'all'). */
  const spare = rule.spare ? mats.findIndex((m) => m.kind === rule.spare) : -1;
  const main = spare >= 0 ? -1 : mainMaterial('eyes:' + id, mats);
  /* matRef: the mean luminance of the PAINTED pixels only.  Unused under
     `flat`, and computed anyway so the QA probe can report it. */
  let mSum = 0, mN = 0;
  for (const d of chunks) {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] <= 30) continue;
      if (main >= 0 || spare >= 0) {
        const mi = materialIndex(d[i], d[i + 1], d[i + 2], mats);
        if (main >= 0 ? mi !== main : mi === spare) continue;
      }
      mSum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      mN++;
    }
  }
  return {
    ref: Math.max(1, n ? (sum / n) * 1.15 : maxL),
    matRef: Math.max(1, mN ? mSum / mN : 1),
    mats,
    main,
    spare,
    flat: !!rule.flat,
    solid: !!rule.solid,   /* v2.3.3590: paint only the pixels drawn whole (the Alien Eyes' shadow) */
  };
}

const _refCache = Object.create(null);   /* rule 4: keyed by a trait id off a saved appearance */
export function getEyeStyleRef(id) {
  if (!id || id === 'none') return Promise.resolve(0);
  if (_refCache[id]) return Promise.resolve(_refCache[id]);
  return Promise.all(DIRS.map((dir) =>
    loadImg(`/sprites/traits/eyestyle/${id}/${dir}.png`).then((img) => img).catch(() => null)
  )).then((imgs) => (_refCache[id] = _pooledProfile(imgs, id)));
}

/* Bounded, like every other recolour cache (v2.3.1119).  The 30s deferred
   destroy is so a texture still being drawn this frame is not pulled out from
   under the renderer. */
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

/* v2.3.4368: each build's promise while it runs (coloredEyeStyleReady), as the
   hat's, hair's and beard's have had since v2.3.3520 */
const _building = Object.create(null);
function build(id, colorId, prev) {
  const target = eyeStyleColorTarget(colorId, id);
  const key = id + '/' + colorId;
  if (!prev) _cache[key] = 'loading';
  const tex = prev ? { ...prev } : {};
  const want = prev ? DIRS.filter((dir) => !tex[dir]) : DIRS;
  if (!want.length) return;
  _building[key] = Promise.all(want.map((dir) =>
    loadImg(`/sprites/traits/eyestyle/${id}/${dir}.png`).then((img) => ({ dir, img })).catch(() => ({ dir, img: null }))
  )).then((loaded) => {
    /* v2.3.4368: the shared reference in a try too (a throw here sank every
       facing); without one each facing is recoloured on its own, as hair is */
    let prof;
    if (!paintedFace('eyestyle', id)) try { prof = _refCache[id] || (_refCache[id] = _pooledProfile(loaded.map((l) => l.img), id)); } catch (e) { prof = undefined; }
    let missing = 0;
    for (const { dir, img } of loaded) {
      if (!img) { missing++; continue; }   /* dir missing -> the renderer falls back to native art & retries */
      /* v2.3.4368: a try per facing, as hair and beard have: one facing that
         throws (iOS refusing a canvas) left the key 'loading' for the visit,
         never rebuilt or evicted, every facing in its native colour (sweep
         V18 R8-11) */
      try {
        const cv = paintedFace('eyestyle', id) ? shadePaintedItem(img, id, target) : recolorHairToCanvas(img, target, prof);
        const t = Texture.from(cv);
        if (t && t.source) { t.source.scaleMode = 'linear'; t.source.autoGenerateMipmaps = true; keepAsImage(t.source, Cache); }   /* v2.3.3606: kept as an image of itself (keepAsImage.js) */
        tex[dir] = litDeskTagFacing(t, 'eyestyle', id, dir);   /* v2.3.6968: a computer's lit form finds its shape (litDesk.js) */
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
 *  local player's own eye style colour (preloadTraits), which until now was first
 *  baked by the draw and showed native for its first frames (sweep V18 R8-11;
 *  the PRELOADING law, CLAUDE.md section 7). */
export function coloredEyeStyleReady(id, colorId) {
  return headLookReady().then(() => {
    getColoredEyeStyleTextures(id, colorId);
    const p = _building[id + '/' + colorId];
    return p ? p.catch(() => {}) : undefined;
  });
}

/** Recoloured texture map for (eyeStyleId, colorId), or null for the native
 *  colours / while baking -- the caller falls back to the native textures. */
export function getColoredEyeStyleTextures(id, colorId) {
  if (!id || id === 'none') return null;
  if (!colorId || colorId === 'default') return headLookAsDrawn('eyestyle', id);   /* v2.3.6968 (card LIT, PR 9): in its own colours, while lit, from the numbers as drawn (headLook.js headLookAsDrawn); else null: the shipped picture */
  /* An unlisted style, or the feature switched off, renders native -- so a
     saved appearance naming either falls back cleanly rather than showing
     something the picker no longer offers (the v2.3.1927 hat precedent). */
  if (!eyeStyleColorTarget(colorId, id)) return headLookAsDrawn('eyestyle', id);   /* v2.3.6968: its own colours, lit */
  /* v2.3.3753: from the shared numbers when they can draw it (headLook.js) */
  const look = headLookTextures('eyestyle', id, eyeStyleColorTarget(colorId, id));
  if (look) return look;
  const key = id + '/' + colorId;
  const e = _cache[key];
  if (e === undefined) { build(id, colorId); return null; }
  if (e === 'loading') return null;
  if (e._retryAt && Date.now() >= e._retryAt && !_building[key]) { e._retryAt = 0; build(id, colorId, e); }
  delete _cache[key]; _cache[key] = e;   /* LRU touch */
  return e;
}

/* QA hook, the same shape and the same argument as the eyewear one
   (v2.3.2424): the claim worth pinning is not "a swatch lit up" but that the
   bake produces a real texture per facing for the facings the art HAS, that it
   paints the PINNED material and not the biggest one, and that an unlisted
   style falls back to native art.  None of that is visible in the DOM and none
   of it is reachable from a built bundle. */
const _probeBakes = Object.create(null);   /* v2.3.3753: the QA probe's old-path answers (rule 4) */
if (typeof window !== 'undefined') {
  window.__btEyeStyleColor = {
    paints: eyeStylePaints,
    target: eyeStyleColorTarget,
    ref: (id) => getEyeStyleRef(id).then((p) => (p ? { matRef: p.matRef, ref: p.ref, main: p.main, spare: p.spare, flat: p.flat, solid: p.solid, mats: p.mats.map((m) => ({ kind: m.kind, hue: m.hue, share: m.share })) } : null)),
    textures: (id, colorId) => {
      const t = getColoredEyeStyleTextures(id, colorId);
      return t ? Object.keys(t).sort() : null;
    },
    /* v2.3.3590: what the bake did, per facing: every pixel with any alpha as
       [r, g, b, a] -- for the Alien Eyes, the solid squares painted and the
       see-through shadow left as drawn (mp-species §5) */
    pixels: (id, colorId) => {
      let t = getColoredEyeStyleTextures(id, colorId);
      if (!t) return null;
      /* v2.3.3753: drawn from the shared numbers (headLook.js) there is no
         bake to read: the old path's own recolour of it is made once, as the
         answer (mp-lookheads holds the numbers to it, pixel for pixel) --
         null until it is, so the caller asks again */
      const k0 = Object.keys(t)[0];
      if (k0 && t[k0] && t[k0].source && t[k0].source._btLook) {
        const key = id + '/' + colorId;
        if (!_probeBakes[key]) {
          _probeBakes[key] = 'loading';
          const target = eyeStyleColorTarget(colorId, id);
          Promise.all(DIRS.map((dir) => loadImg(`/sprites/traits/eyestyle/${id}/${dir}.png`).then((img) => ({ dir, img })).catch(() => ({ dir, img: null }))))
            .then((loaded) => {
              const prof = _refCache[id] || (_refCache[id] = _pooledProfile(loaded.map((l) => l.img), id));
              const out = {};
              for (const { dir, img } of loaded) if (img) out[dir] = { source: { resource: recolorHairToCanvas(img, target, prof) } };
              _probeBakes[key] = out;
            });
        }
        if (_probeBakes[key] === 'loading') return null;
        t = _probeBakes[key];
      }
      const out = {};
      for (const dir of Object.keys(t)) {
        const res = t[dir] && t[dir].source && t[dir].source.resource;
        /* v2.3.3606: the bake is kept as an image of itself (keepAsImage.js),
           so it is drawn out onto a canvas of its own to be read */
        const w = res && (res.naturalWidth || res.width), h = res && (res.naturalHeight || res.height);
        if (!res || !(w > 0) || !(h > 0)) continue;
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const g = cv.getContext('2d');
        g.drawImage(res, 0, 0);
        const d = g.getImageData(0, 0, w, h).data;
        cv.width = 0; cv.height = 0;
        const px = [];
        for (let i = 0; i < d.length; i += 4) if (d[i + 3]) px.push([d[i], d[i + 1], d[i + 2], d[i + 3]]);
        out[dir] = px;
      }
      return out;
    },
  };
}

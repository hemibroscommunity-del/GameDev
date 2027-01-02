/* Character portrait compositor.
 *
 * Builds a south-facing standing portrait of the player from the current
 * cosmetic selections (skin tone, hair style + color, facial hair,
 * headwear) by compositing the same sprite layers the in-game renderer
 * uses, with the SAME crown-anchored placement math (body-tops.json crown
 * + per-trait meta anchors / nudges / scale).  Output is an HTMLCanvasElement
 * the caller can show directly (login live-preview) or read as a data URL
 * (top-right profile picture).
 *
 * It mirrors entityRenderer._placeTrait for the single (pose=stand,
 * dir=south, frame=0, mirror=false) case -- see that function for the
 * authoritative version.  Skin recolor reuses playerSkins' tone + method;
 * hair recolor tints every opaque hair pixel by brightness ratio (the hair
 * sheet is hair-only, so no region isolation is needed).
 */

import { paintedTraitId, isPaintedItem, shadeItemPixels, paintedFace, paintedFaces, frontOnly, traitPlacementMeta } from './traits/paintedItems.js';
import { skinTarget, pantsTarget, shoesTarget, recolorBodyToCanvas } from './playerSkins.js';
import EYE_MASK from './eyeMask.json';                              /* v2.3.1928 */
import EYE_BLANK from './eyeBlankMask.json';                        /* v2.3.2643 */
import { eyeColorTarget } from './traits/eyeColorCatalog.js';
import { eyeStyleColorTarget, getEyeStyleRef } from './traits/eyeStyleColorCatalog.js';   /* v2.3.2645 */
/* v2.3.2193: the colour-id -> target maps, for portraitOptsFromPeer below. */
import { hairColorTarget } from './traits/hairColorCatalog.js';
import { hatColorTarget } from './traits/hatColorCatalog.js';
import { facialHairColorTarget } from './traits/facialHairColorCatalog.js';
import { shirtColorTarget } from './traits/shirtColorCatalog.js';
import {
  shirtArtForDir, headArtForDir, torsoArtForDir, pantsArtForDir,   /* v2.3.2467 */
  sanitizeShirtArt, inkedArt,
} from './traits/playerArt.js';   /* v2.3.1938; v2.3.1940 + pants/tattoo */
import { getPattern, parsePattern, sanitizePattern } from './traits/patternCatalog.js';   /* v2.3.1941 */
import { shirtFabric } from './shirtFabric.js';
import { shirtStyle } from './traits/shirtStyles.js';
import { composeShirt } from './playerDecal.js';   /* v2.3.1938; v2.3.1941 one compositor for colour + pattern + print */
import { SPRITE_VERSION } from './playerSprites.js';
import { getHatRef } from './traits/hatColorCatalog.js';
import { eyewearColorTarget, getEyewearRef } from './traits/eyewearColorCatalog.js';   /* v2.3.2424 */
import { materialIndex } from './traits/traitMaterials.js'; /* v2.3.1926 */
import { headwearIsSolid, headwearBehindBeard, headwearUnderHair } from './traits/headwearCatalog.js';
import { bandOffsetX } from './traits/bandFit.js';
import { hatHairFit, hairMaskApplies, hairUnderHat } from './traits/hatHairFit.js';   /* v2.3.1943 band refit + v2.3.1561 float lift, in one place since v2.3.1959 */
import { buildScale, getBuildHeight, getBuildFrame, DEFAULT_HEIGHT, DEFAULT_FRAME, PORTRAIT_FIT } from './traits/buildCatalog.js';   /* v2.3.1953 */
import { SOLID_ONLY_HAT_COLOR } from './traits/recolorOptions.js'; /* v2.3.1109: shared per-hat recolour reference (call-time use; cyclic import is safe) */
import { upscaleToFrameHeight } from './spriteScale.js'; /* v2.3.1110: restore downscaled shirt sheet to 256 frame */
/* v2.3.1815: worn armour in the portrait.  gearArt resolves a recoloured set
   to its DONOR sheet (copperplate -> steelplate) and materialRgb gives the
   metal to multiply it by — the same two-step the world renderer uses, so a
   copper plate cannot come out steel here while it is copper in play. */
import { gearArt, gearMaterial, gearArtSafe } from './gearVariants.js';
import { newBroGearHas, newBroGearUrl, newBroArmsHas } from './newBroGearSheets.js';   /* v2.3.7165: ?newbro=1, his armour and shirt in the menus (card ART) */
import { materialRgb, weaponMaterial } from './traits/materialTints.js'; /* v2.3.1842: weapons share the metals table */

import { weaponArtUrl, weaponFitH } from './weaponSprites.js';        /* v2.3.1841; weaponFitH v2.3.2910 */
import { paintedSwordFit } from './swordCarry.js';
import { SHIELD_CELL } from './metalShield.js';
import { getShieldArt } from './shieldSprites.js';        /* v2.3.1841 */
import { getCape } from './traits/capeCatalog.js';        /* v2.3.2516: the worn cape, in the preview */
import { speciesCanvases, loadSpeciesArt } from './traits/speciesArt.js';   /* v2.3.2682: the monkey, fur on the portrait's own skin */
import { getWeaponHandle, getAnchor } from './playerAnchors.js'; /* v2.3.1841 */
import { hemiBustUrl } from './hemiBust.js';   /* v2.3.3999: a headshot is a Hemi Bro */
import { playFrameMs } from './gearSheets.js';   /* v2.3.5042: in play, the figure drawn a few ms at a time */
import { witnessCanvas } from './canvasWitness.js';   /* v2.3.5042: a body kept between draws is witnessed (TRAPS §250) */
import { assetUrl } from '../game/assetUrl.js';   /* v2.3.6745: a trait picture at its file's version (card KEEP part 6) */
import { sw } from '../game/switches.js';   /* v2.3.5316: the page's one reader (card T) */
import { crispHeadOn } from '../game/crispHead.js';   /* v2.3.6959: the crisp head's switch (card OG part 38) */
import { detailBody } from './newBroDetails.js';
import { newBroBaseImage, newBroMenuImage, menuRoles } from './newBroLook.js';   /* v2.3.7165: ?newbro=1, his colours in the menus */
import { newBroPortrait, newBroPortraitUrl, newBroStandTop, newBroRows, newBroHeadFit, NEWBRO_STAND_KEY, NEWBRO_FISTS_HI, newBroBeard, traitDir } from './newBro.js';   /* v2.3.7165: ?newbro=1, his standing in the menus, his beard and his fist over the grip (card ART) */
import { litPortraitOn, litPortraitForce, portraitGridStart, portraitGridRows, portraitGridEnd, portraitBandRows, portraitBands, portraitApply, notePortraitLit, notePortraitFlat } from './litPortrait.js';   /* v2.3.6967: the portraits lit (card LIT, PR 8) */

const FRAME = 256;

/* ═══ v2.3.1841: THE KIT YOU ARE ACTUALLY HOLDING ═══
 *
 * Owner: "It should also reflect the currently equipped items (like sword and
 * shield) but right now it doesn't."
 *
 * The armour slots were already here (v2.3.1815) because armour ships as
 * body-ALIGNED sheets — draw them at (0,0,FRAME,FRAME) and they land on the
 * body by construction.  A weapon and a shield are not aligned sheets: the
 * world places them, one from a grip anchor and one from an offset off the
 * body's centre, and both are stated in WORLD pixels.
 *
 * So the numbers are converted rather than re-invented.  Everything below is
 * derived from constants that live in the modules that own them:
 *   - the ART comes from weaponArtUrl / getShieldArt, so the per-facing keys,
 *     gearBase variants, mirror rules and cache-busting versions stay in one
 *     place;
 *   - the HAND comes from getAnchor, the same per-frame anchor the world pins
 *     weapons to, and it is already in this 256 frame's coordinates;
 *   - the SHIELD's offset comes from backShield.js's own numbers.
 *
 * THE ONE CONVERSION, and where it comes from: the world renders the body at
 * paintedHeight * dirScale * LOCAL_SCALE, and v2.3.1836 measured
 * paintedHeight * dirScale to be 200.5 for every facing (that is what the
 * dir-scale is FOR).  With LOCAL_SCALE 0.421875 the body is 84.58 world px
 * tall, so any world size converts to a fraction of the body:
 *      fractionOfBody = worldPx / 84.58
 * and this canvas multiplies that by the figure's own painted height.  One
 * ratio, stated once, instead of a second placement table to keep in step. */
const WORLD_BODY_PX = 200.5 * 0.421875;   /* 84.58 — see above */
/* Held greatsword target height in world px (entityRenderer: 48 for the
   per-facing art).  Sheathed/other types differ; the equip screen shows the
   held pose, which is the one the player is looking at. */
const WORLD_WEAPON_PX = { greatsword: 48, sword: 26, 'sword:wood': 45, bow: 52, staff: 34 };
/* Lowest opaque row of each stand sheet — the same measured feet the ground
   shadow below uses, and the same rows entityRenderer's BODY_ROWS carries. */
const FOOT_ROW = { south: 221, north: 219, east: 223, northeast: 227, southwest: 234 };
const DEFAULT_LIT_LUM = 149;            // default lit-skin luminance (see playerSkins)
/* v2.3.6745 (card KEEP part 6): no trait address reads TRAIT_VER any more (each asks through assetUrl, at its own
   file's version); it stays for body-tops.json, under /sprites/player/, a family of its own. */
const TRAIT_VER = '2.3.3590';   /* v2.3.2174: de-fringe sweep across the trait sheets (tools/sprite-defringe.py); see playerSprites VERSION 101.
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
                                   the failure mode the v2.3.2386 note above already calls out. */            // cache-bust for body-tops.json (matches entityRenderer)
/* v2.3.1815: matches gearSheets.js GEAR_VERSION so the portrait and the world
   pull the SAME cached bytes rather than a second copy under a different
   query string. */
const GEAR_ART_VER = '2.3.1656';
/* v2.3.1995: the tee's own cache-bust.  It was the LITERAL '2.3.760' on the
   shirt URL below, so every re-bake of these sheets since — v2.3.1873's seal
   included — reached the world (gearSheets bumps GEAR_VERSION) and NOT the
   preview, which is the surface the owner reviews the shirt on.  Bump this
   with any shirt-sheet regen; it is separate from GEAR_ART_VER so re-baking
   the tee does not make every player re-download the armour art too. */
const SHIRT_ART_VER = '2.3.2769';   /* v2.3.2769: tee hugs the body's silhouette (hug-shirt-silhouette.mjs) */
/* ═══ v2.3.2516: THE CAPE'S OWN CACHE-BUST ═══
   Separate from the two above for the reason SHIRT_ART_VER is separate from
   GEAR_ART_VER: the cape is five stills that nothing else re-bakes, so a cape
   redraw should not make every player re-download the armour art.  Bump it with
   any change under public/sprites/traits/cape/. */
/* v2.3.6745 (card KEEP part 6): CAPE_ART_VER ('2.3.2023') went: a cape picture asks through assetUrl, at its
   own file's version, so a cape redrawn is a new address by itself (and /sprites/traits/cape/ is kept a year). */
/* The facings the cape art SPLITS across the body: a hood frame exists for
   these and for no others.  Kept as its own list rather than imported from
   capeSprites.js because that module is a Pixi Assets loader and this canvas
   fetches plain Images; a three-entry list copied with its reason beside it is
   cheaper than dragging the loader into the preview.  north / northeast are the
   BACK view, where the whole garment is between the camera and the character and
   correctly covers him, so it stays ONE layer drawn in front -- which is exactly
   what _placeCape does in the world. */
const CAPE_SPLIT_DIRS = ['south', 'southwest', 'east'];

/* v2.3.1579: the portrait prefers the 256px `hi/` art.
 *
 * v2.3.1526 halved every trait frame to 128 to save GPU texture memory, and
 * that saving is real — preloadTraits() puts every catalog entry x 5 dirs on
 * the Pixi startup gate, where a 256 frame costs 256KB of VRAM regardless of
 * the PNG size (48 ids: ~62MB at 256, ~15.7MB at 128).  On the iPhone this
 * game targets, that must not be undone.
 *
 * But THIS file is not part of that pipeline.  It is a 2D-canvas compositor
 * that builds a 256x256 bitmap which NameModal then CSS-upscales to fill the
 * stage with image-rendering: pixelated.  A 128px hat therefore gets enlarged
 * twice — 2x into the bitmap, then again to the stage, the second one
 * deliberately hard-edged — and sits next to a body drawn from 256-native art.
 * That mismatch is what reads as low quality on the login screen (owner).
 *
 * So the portrait loads `<id>/hi/<dir>.png` when it exists and falls back to
 * the shipped 128 otherwise.  Zero VRAM cost: nothing in the Pixi preload
 * path looks in `hi/`.  placeTrait already normalises by texture width
 * (`norm = FRAME / naturalWidth`), so 256 art needs no placement change — and
 * it also flips imageSmoothingEnabled back on, since norm becomes 1 and there
 * is no longer an upscale to keep crisp.  tools/restore-trait-hires.mjs
 * recovers the art from the commit before the halving. */
function traitUrl(cat, id, dir) {
  return assetUrl(`${traitDir(cat, id)}/${dir}.png`);   /* v2.3.7165: traitDir, his beard's own folder (newBro.js); v2.3.6745: at its file's version (card KEEP part 6) */
}
function traitUrlHi(cat, id, dir) {
  return assetUrl(`${traitDir(cat, id)}/hi/${dir}.png`);   /* v2.3.6745: a hi/ the build does not ship is asked for as written, and fails over to traitUrl */
}
/* Try hi-res, fall back to the shipped frame.  A missing hi/ file is an
   expected, silent outcome — not every id has one. */
function loadTraitBest(cat, id, dir) {
  // The original beard ends at the cheek. Only the painted Bro has
  // rear beard pictures. Omit both the hi-res request and its fallback.
  if (frontOnly(cat, id) && (dir === 'north' || dir === 'northeast')) return Promise.resolve(null);
  if (paintedFace(cat, id)) return loadImage(traitUrl(cat, id, dir)).catch(() => null);
  return loadImage(traitUrlHi(cat, id, dir)).catch(() => loadImage(traitUrl(cat, id, dir))).catch(() => null);
}

/* ── tiny async LRU caches (v2.3.7199: bounded caps prevent unbounded session growth) ── */
const _IMG_CAP = 96;
const _META_CAP = 96;
const _imgCache = new Map();            // url -> Promise<HTMLImageElement>
const _metaCache = new Map();           // 'cat/id' -> Promise<meta|null>
let _bodyTopsPromise = null;

function _lruTrim(map, cap) {
  while (map.size > cap) map.delete(map.keys().next().value);
}

function _imgReady(im) {
  return !!(im && ((im.naturalWidth || 0) > 0 || (im.width || 0) > 0));
}

function loadImage(url) {
  if (_imgCache.has(url)) {
    const p = _imgCache.get(url);
    _imgCache.delete(url);
    _imgCache.set(url, p);
    return p.then((im) => {
      if (_imgReady(im)) return im;
      if (_imgCache.get(url) === p) _imgCache.delete(url);
      return loadImage(url);
    });
  }
  const plain = () => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => { im.onload = im.onerror = null; res(im); };
    im.onerror = (err) => {
      im.onload = im.onerror = null;
      if (_imgCache.get(url) === p) _imgCache.delete(url);
      rej(err);
    };
    im.src = url;
  });
  const p = newBroBaseImage(url, plain).then((im) => (_imgReady(im) ? im : plain())).catch((err) => {
    if (_imgCache.get(url) === p) _imgCache.delete(url);
    throw err;
  });
  _imgCache.set(url, p);
  _lruTrim(_imgCache, _IMG_CAP);
  return p;
}

/* v2.3.7165: ?newbro=1 -- his standing for the menus in a look (skin,
   trousers, boots: newBroLook.js, his palette changed, the last few kept),
   his own colours when the look is his own or cannot be made */
function _newBroBody(DIR, skin, pants, shoes) {
  const url = newBroPortraitUrl(DIR);
  return newBroMenuImage(url, 'portrait/stand-' + DIR, skinTarget(skin), pantsTarget(pants), shoesTarget(shoes))
    .catch(() => null)
    .then((im) => (_imgReady(im) ? im : loadImage(url)))
    .catch(() => loadImage(`/sprites/player/stand-${DIR}.png?v=${SPRITE_VERSION}`).catch(() => null));
}

function loadMeta(cat, id) {
  const key = cat + '/' + id;
  if (_metaCache.has(key)) {
    const p = _metaCache.get(key);
    _metaCache.delete(key);
    _metaCache.set(key, p);
    return p;
  }
  const p = fetch(assetUrl(`${traitDir(cat, id)}/meta.json`))   /* v2.3.6745: its placing at its file's version, as its picture */
    .then(r => (r.ok ? r.json() : null))
    .then(meta => traitPlacementMeta(cat, id, meta))
    .catch(() => null);
  _metaCache.set(key, p);
  _lruTrim(_metaCache, _META_CAP);
  return p;
}

function loadBodyTops() {
  if (!_bodyTopsPromise) {
    _bodyTopsPromise = fetch(`/sprites/player/body-tops.json?v=${TRAIT_VER}`)
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null);
  }
  return _bodyTopsPromise;
}

/* ── recolor helpers (return a 256-canvas) ──
   Body (skin + pants + shoes) reuses playerSkins.recolorBodyToCanvas so the
   preview matches the in-game recolor exactly. */
// Use the same scratch canvas as the original recolour. The four in-game
// colour caches keep the resulting texture as an image, like the base art.
export function shadePaintedItem(img, id, target) {
  if (!target) return img;
  const cv = recolorHairToCanvas(img, null);
  const ctx = cv.getContext('2d');
  const p = ctx.getImageData(0, 0, cv.width, cv.height);
  // If this scratch canvas was lost, keep the original facing. Caching
  // an all-transparent recolour would hide even a healthy base picture.
  let a = 3;
  while (a < p.data.length && !p.data[a]) a += 4;
  if (a >= p.data.length) { cv.width = cv.height = 0; return img; }
  shadeItemPixels(p.data, id, target);
  ctx.putImageData(p, 0, 0);
  return cv;
}

export function recolorHairToCanvas(img, hairColor, refOverride) {
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  if (!hairColor) return cv;
  const data = ctx.getImageData(0, 0, cv.width, cv.height);
  const d = data.data;
  /* reference = ~mean luminance of the hair's own opaque pixels, so the chosen
     color lands on the lit strands and shadows scale down (keeping the near-
     black outline dark, consistent with the rest of the character's outline).
     NOTE: this collapses very dark sprites (the long-hair sheet is ~88% pure
     black) into a black band when given a light color -- that style restricts
     its color picker to dark options for this reason (see BroTown hair colors).
     v2.3.1109: refOverride lets the caller pass ONE shared reference for all of
     a multi-direction trait (e.g. a hat across its 5 facings) so the recoloured
     tone is identical per angle instead of drifting with each sheet's own
     outline-vs-fabric pixel mix. */
  /* v2.3.1926: refOverride is either a plain reference number (hair, beard,
     shirt — unchanged) or a MATERIAL PROFILE from traitMaterials.js, which
     carries the reference plus which material is the trait's own colour.  With
     a profile, only that material is recoloured and every other one — the
     Kermit hat's eyes, the shark's teeth, the black outline — keeps what it
     was drawn with.  A single-material trait recolours every pixel, so its
     output is identical either way. */
  const prof = (refOverride && typeof refOverride === 'object') ? refOverride : null;
  /* v2.3.2645: a profile may carry `matRef` -- the mean luminance of the pixels
     the chosen material actually covers -- and when it does, that is the
     reference instead of the sprite's.
     This is a RATIO retint, so the reference decides what the swatch means: the
     pixels at the reference come out AS the swatch and everything else keeps its
     relation to them.  Referencing the whole sprite is right while the recoloured
     part is most of it, which held for every caller until the eye styles.  One
     Eye is 86% white and its pupil is the part a swatch paints: 34 / (240 * 1.15)
     is 0.12, so every colour came out black -- the same wall eyeColorCatalog.js
     hit on the painted-in iris at v2.3.1928 and answered by replacing it
     outright.  A material-own reference gets that flat replacement for free (a
     flat material sits AT its own mean, k ~ 1) while keeping the shading a flat
     fill would have destroyed.  Only eyeStyleColorCatalog sets it. */
  let ref = prof ? (prof.matRef || prof.ref) : refOverride;
  if (!ref) {
    let sum = 0, n = 0, maxL = 1;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 30) {
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        sum += l; n++; if (l > maxL) maxL = l;
      }
    }
    ref = Math.max(1, n ? (sum / n) * 1.15 : maxL);
  }
  const tr = hairColor[0], tg = hairColor[1], tb = hairColor[2];
  /* main < 0 means "no material is special here" -- either the trait has none
     or its entry says 'all' -- so every pixel recolours, which is today's map. */
  const main = prof ? prof.main : -1;
  /* v2.3.2646: `spare` is the NEGATIVE of `main` -- paint every material except
     this one.  Some parts are not a material: One Eye is a white eye with a
     pupil in it, and the pupil decomposes into the near-black band PLUS a dark
     red one (6 of the 9 pupil pixels on its southwest cell are the red), so a
     single positive pin paints part of a pupil and leaves the rest.  What the
     piece actually is, is "the white, and everything that is not the white",
     and that is what this expresses.  Only eyeStyleColorCatalog sets it. */
  const spare = (prof && prof.spare >= 0) ? prof.spare : -1;
  const mats = (prof && (main >= 0 || spare >= 0)) ? prof.mats : null;
  /* v2.3.2646: `flat` replaces the painted material outright instead of
     scaling it.  A RATIO cannot express a near-black material in either
     direction, which is the whole of v2.3.1928's finding about the painted-in
     iris and is why that feature replaces rather than retints.  Measured on
     these two: WTF's pupil core sits at luminance 1-8 against a material mean
     of 18, so red (178,58,48) came out (10,3,3) -- still black; and One Eye's
     pupil spans 10 to 104 about a mean of 14, so its core came out dark red
     while its rim multiplied past 255 on all three channels and blew out to
     WHITE.  One control reading as "a jagged coloured edge round a black
     pupil", which is exactly what the owner reported. */
  const flat = !!(prof && prof.flat);
  /* v2.3.3590: `solid` paints only the pixels drawn whole.  The Alien Eyes are
     the collection's checker of near-black and the skin's own shadow, and the
     shadow is that same near-black drawn see-through over the player's skin:
     painted with the eye colour it would be a tinted veil, not a shadow.  Only
     eyeStyleColorCatalog sets it. */
  const solid = !!(prof && prof.solid);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] > 30) {
      if (solid && d[i + 3] < 255) continue;
      if (mats) {
        const mi = materialIndex(d[i], d[i + 1], d[i + 2], mats);
        if (main >= 0 ? mi !== main : mi === spare) continue;
      }
      if (flat) { d[i] = tr; d[i + 1] = tg; d[i + 2] = tb; continue; }
      const k = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / ref;
      d[i] = Math.min(255, Math.round(tr * k));
      d[i + 1] = Math.min(255, Math.round(tg * k));
      d[i + 2] = Math.min(255, Math.round(tb * k));
    }
  }
  ctx.putImageData(data, 0, 0);
  return cv;
}

/* v2.3.1561's local copy of the float-above-hair lift is GONE (v2.3.1959).
   This file deliberately re-implements the trait PLACEMENT math (see
   placeTrait below), and the lift followed that convention — but the lift is
   not placement math, it is a number derived from two meta.json files, and
   the same number has to reach the hat AND the hair mask the hat clips the
   hair to.  It reached only the hat here, exactly as it did in the world
   renderer, so both copies carried the same bug.  traits/hatHairFit.js is now
   the single source for it and for the v2.3.1943 band refit; the portrait
   passes DIR as both the direction and the screen direction because this
   canvas mirrors the whole composite rather than individual traits, which
   makes its answer identical to the world renderer's unmirrored one. */

/* Place one trait sprite (already recolored if needed) onto ctx using the
   stand/<dir> meta math.  Mirrors entityRenderer._placeTrait.
   v2.3.7165: `fit` the new bro's head over today's standing head
   (newBroHeadFit; 1 for today's), on the size as the world puts it. */
function placeTrait(ctx, traitImg, meta, crown, dir, liftY, mulX, fit) {
  if (!traitImg || !meta || !meta.fullFrame || !meta.anchors || !meta.anchors[dir]) return;
  const anchor = meta.anchors[dir];
  const cn = (meta.crownNudge && meta.crownNudge[dir]) || [0, 0];
  const pn = (meta.poseNudge && meta.poseNudge.stand && meta.poseNudge.stand[dir]) || [0, 0];
  const sc = (meta.scale && meta.scale[dir]) || 1;
  const sbp = (meta.scaleByPose && meta.scaleByPose.stand && meta.scaleByPose.stand[dir]) || 1;
  const dscale = sc * sbp * (fit || 1);
  /* v2.3.1943: `mulX` widens a trait without making it taller — the band refit,
     which depends on the hair worn under the hat and so cannot live in meta.
     Mirrors entityRenderer's tune.mulX so both renderers agree. */
  const dscaleX = dscale * (mulX || 1);
  const tx = crown[0] + cn[0] + pn[0] + bandOffsetX(meta, dir, mulX);
  const ty = crown[1] + cn[1] + pn[1] + (liftY || 0); /* v2.3.1561: float-above-hair clearance */
  /* v2.3.1526: same normalisation as entityRenderer._placeTrait. meta is in
     256-space; the texture is 128 now, so scale by 256/texWidth and offset the
     anchor in texture pixels. A trait still stored at 256 gets norm=1. */
  const norm = FRAME / ((traitImg.naturalWidth || traitImg.width) || FRAME);
  ctx.save();
  /* Nearest when we are enlarging: the trait is pixel art and the portrait is
     itself displayed smaller than this canvas, so a smoothed 2x upscale here
     only softens edges that the display-side downscale would have kept. */
  ctx.imageSmoothingEnabled = meta.painted || (!ctx.__btCrisp && norm <= 1);   /* v2.3.6959: a crisp head never smooths (crispHeadOn below) */
  /* v2.3.2363: the THIRD place a trait is drawn, and the third that has to read
     meta.alpha -- the login preview, the equip screen, the profile tile, the
     friends list and the inspect card all composite through here, so a pane the
     world draws at half opacity must not be solid on every portrait in the
     game.  ctx.save/restore above and below scope it to this one trait. */
  if (meta.alpha != null) ctx.globalAlpha = meta.alpha;
  ctx.translate(tx, ty);
  ctx.scale((meta.reflectArt === dir ? -dscaleX : dscaleX) * norm, dscale * norm);
  ctx.drawImage(traitImg, -anchor[0] / norm, -anchor[1] / norm);
  ctx.restore();
}

/* Render one trait to its own native FRAME canvas (used for hair so it can
   be mask-clipped before compositing).
   v2.3.1959: it forwards liftY/mulX now.  It took neither, which meant the
   hair MASK — the only other thing that goes through here — was placed as if
   the hat had no float lift and no band refit, while the hat itself was
   placed with both.  A canvas that cannot express the hat's own placement
   cannot hold the hat's own silhouette. */
function renderTraitCanvas(traitImg, meta, crown, dir, liftY, mulX, fit) {
  const cv = document.createElement('canvas');
  cv.width = FRAME; cv.height = FRAME;
  placeTrait(cv.getContext('2d'), traitImg, meta, crown, dir, liftY, mulX, fit);
  return cv;
}

/** Composite the portrait into `canvas` (sized to FRAME).  Layers, in
 *  order: skin-recolored body, hair (recolored), facial hair, species
 *  (v2.3.2682), eye style (v2.3.2643), eyewear (v2.3.2361), headwear.
 *  Unknown / 'none' / 'default' selections are skipped.  Resolves when the
 *  draw completes (after async asset loads).  Safe to call repeatedly. */
/* ═══ v2.3.5042: IN PLAY, THE FIGURE IS DRAWN A FEW MS AT A TIME ═══
   The figure on the Equipment screen (CharacterView) is drawn again as armour
   goes on or comes off, in ONE piece once its pictures are in (the body
   recoloured, the shirt, each armour layer, the weapon, the hair and the
   hat): 10 to 29 ms held on the QA box at the main tour's `armour` station,
   three runs.  The sweep names such a hold by the first family on its stack,
   so it was listed three ways: `portrait`, `gear-sheet` (the shirt:
   `drawCharacterPortrait > composeShirt`, 24.9 ms, the only gear-sheet hold
   left in the sample) and `body-bake` (the body: `> recolorBodyToCanvas`,
   28.8 ms).  And the Equipment screen draws at the screen's own scale
   (`scale`: 3 on an iPhone, nine times the pixels this box drew).  Now, while the world is in play
   (gearSheets.js playFrameMs: the same signal the gear and the monsters'
   strips are packed by), a draw lets the next frame in after each step that
   took PORTRAIT_SLICE_MS or more (_portraitAfterFrame: the gear pack's way, a
   frame then a task; a timer if no frame comes), so a piece is one step, and
   a draw that a newer one has replaced meanwhile stops there (it would have
   been thrown away at the end anyway: `__pseq`).  Timed on a quiet QA box
   (__btPortraitCompare's 'every'), every step is 0 to 5.7 ms and the whole
   figure about 10; in the sweep, on a page drawing the world in software,
   two or three steps run together were the 13 to 16 ms pieces of the first
   cut, which let a frame in only after 6 ms.
   The largest step, the body recoloured for the look (recolorBodyToCanvas, 2
   to 6 ms quiet), is KEPT for the look and facing (_bodyKeep): armour going
   on or off never changes it.  Four at most (a 256 x 256 canvas each, 1 MB
   in all, none on the graphics chip), the oldest let go and its canvas
   emptied (`width = 0`); not when the caller asks for the drawing grids (the
   body-ink designer reads them fresh).  Without it, a piece the body alone
   was 15 ms on the loaded page (three runs, the sweep's `armour`).  A kept
   canvas is a canvas Safari may empty while the tab is parked (TRAPS §250):
   each is witnessed at one solid pixel as it is made (canvasWitness.js, so
   the return-to-the-tab check counts it), and that pixel is read again before
   the body is used (one pixel, a few microseconds): read empty, the body is
   recoloured anew.  The finished picture is the same steps
   on the same canvas, only not in one go, and the old picture stays up until
   it is done, as since v2.3.715.  Measured (__btPortraitCompare, below, five
   figures): drawn twice the same way, and with the body kept against
   recoloured anew, the same byte for byte; drawn in pieces against in one
   go, 1 to 73 edge pixels of a figure (of 589,824 at 3x) differ by one step
   of 255 (up to 6 on a nearly see-through pixel, which is read back divided
   by its small alpha): Chrome rasterises draws onto a canvas it flushed
   between two tasks a hair differently from draws it replays in one go.
   Invisible, and not the game's.
   Not in play (the login screen and the creator, behind a loading screen) it
   draws in one go, as before: the creator turns the figure on every move of a
   finger, and a draw that took three frames would be replaced before it
   finished, every time.  `?portraitgentle=0`: one go everywhere, for one
   tab. */
const PORTRAIT_SLICE_MS = 4, PORTRAIT_SLICE_WAIT_MS = 120, PORTRAIT_BODY_KEEP = 4;
const _bodyKeep = new Map();   /* v2.3.5042: the body recoloured, by look and facing -> { cv, x, y } (a solid pixel); the newest last */
/* v2.3.5042: a solid pixel of a body just recoloured (a column through the
   middle), or null: a body with none in it is not kept */
function _solidOf(cv) {
  try {
    const x = cv.width >> 1;
    const col = cv.getContext('2d').getImageData(x, 0, 1, cv.height).data;
    for (let y = 0; y < cv.height; y++) if (col[y * 4 + 3] === 255) return { x, y };
  } catch (e) { /* no reading: not kept */ }
  return null;
}
function _stillThere(k) {
  try { return k.cv.width > k.x && k.cv.getContext('2d').getImageData(k.x, k.y, 1, 1).data[3] > 0; } catch (e) { return false; }
}
const _portraitGentleOff = sw('portraitgentle');
const _portraitAfterFrame = () => new Promise((res) => {
  let done = false;
  const go = () => { if (!done) { done = true; res(); } };
  try { requestAnimationFrame(() => setTimeout(go, 0)); } catch (e) { /* the timer below */ }
  setTimeout(go, PORTRAIT_SLICE_WAIT_MS);
});
const _portraitStats = { draws: 0, turns: 0, stopped: 0, longest: 0, bodyKept: 0, bodyMade: 0, bodyEmptied: 0, crispMade: 0, crispLast: null };   /* v2.3.6959: + the crisp heads (portraitDataUrl) */
let _portraitForce = null;   /* QA (__btPortraitCompare): 'flat' one go, 'every' a frame let in at every step, 'fresh' one go with the body recoloured anew (not _bodyKeep's) */
if (typeof window !== 'undefined') {
  window.__btPortraitTurns = () => ({ ..._portraitStats, off: _portraitGentleOff, kept: _bodyKeep.size, longest: Math.round(_portraitStats.longest * 10) / 10 });
  /* QA: the kept bodies emptied as Safari empties a parked tab's canvases
     (their pixels gone, their size kept: TRAPS §250); the next draw must
     recolour the body anew */
  window.__btPortraitEmptyKept = () => {
    let n = 0;
    for (const k of _bodyKeep.values()) { try { k.cv.getContext('2d').clearRect(0, 0, k.cv.width, k.cv.height); n++; } catch (e) { /* gone */ } }
    return n;
  };
  /* QA: one figure drawn twice, `a` and `b` each 'flat' (one go), 'every'
     (a frame let in at every step; the default b) or 'fresh' (one go, the
     body recoloured anew rather than kept), its bytes compared.  'flat'
     against 'flat' is the control: what two draws of one figure differ by
     anyway.  `most` is the largest difference in any value; `mostSolid` the
     same over pixels at least half opaque in both (a nearly see-through edge
     pixel read back is divided by its small alpha, which magnifies one step
     of the browser's own premultiplied numbers) */
  /* v2.3.7165: QA (mp-newbro): one figure drawn as the menus draw it ->
     its picture (portraitDataUrl's, the whole figure: no canvas of its own)
     and what the last figure drawn drew (_portraitStats.figure: his standing
     or today's, the facing, where its feet landed and how tall its body is) */
  window.__btPortraitFigure = async (opts) => ({ url: await portraitDataUrl(opts, false), ...(_portraitStats.figure || {}) });
  window.__btPortraitCompare = async (opts, a0, b0) => {
    const one = document.createElement('canvas'), slow = document.createElement('canvas');
    const t0 = performance.now();
    try { _portraitForce = a0 || 'flat'; await drawCharacterPortrait(one, opts); } finally { _portraitForce = null; }
    const t1 = performance.now(), turns0 = _portraitStats.turns;
    try { _portraitForce = b0 || 'every'; await drawCharacterPortrait(slow, opts); } finally { _portraitForce = null; }
    const t2 = performance.now();
    const a = one.getContext('2d').getImageData(0, 0, one.width, one.height).data;
    const b = slow.getContext('2d').getImageData(0, 0, slow.width, slow.height).data;
    let diff = 0, ink = 0, px = 0, most = 0, mostSolid = 0;
    for (let i = 0; i < a.length; i += 4) {
      let d = false;
      const solid = a[i + 3] >= 128 && b[i + 3] >= 128;
      for (let c = 0; c < 4; c++) {
        const e = Math.abs(a[i + c] - b[i + c]);
        if (!e) continue;
        diff++; d = true;
        if (e > most) most = e;
        if (solid && e > mostSolid) mostSolid = e;
      }
      if (d) px++;
      if (a[i + 3] > 0) ink++;
    }
    const out = { w: one.width, h: one.height, w2: slow.width, h2: slow.height, diff, px, most, mostSolid, ink, turns: _portraitStats.turns - turns0, flatMs: Math.round(t1 - t0), slowMs: Math.round(t2 - t1) };
    one.width = one.height = slow.width = slow.height = 0;
    return out;
  };
}

export async function drawCharacterPortrait(canvas, opts) {
  if (!canvas) return;
  const { skin, pants, shoes, hair: _hairWorn, hairColor, facialHair: _fhWorn, facialHairColor, headwear: _hatWorn, hatColor, eyewear: _ewWorn, eyewearColor, eyeStyle, species, shirt, shirtColor, dir, gear, weapon, shield } = opts || {};   /* v2.3.2361: + eyewear; v2.3.2424: + eyewearColor; v2.3.2643: + eyeStyle */
  /* v2.3.1580 (owner: traits still soft after the v2.3.1579 re-bake).
     OPT-IN supersampling.  This canvas has always composited at a fixed
     256 with no devicePixelRatio scaling -- the WORLD canvas is DPR-aware
     (BroTown.jsx) but this one never was.  On the login screen the result
     is then displayed through .bt-cc-col-left>.bt-cc-stage's scale(2), so
     a 3x phone browser-stretches the finished 256 composite by ~3.75x.
     That is TWO chained resamples of everything -- body, hair, shirt,
     hats -- and the body sprite is natively 256, so real detail was being
     thrown away before it ever reached the screen.

     Compositing at FRAME*scale instead makes it ONE resample.  It cannot
     invent detail in a 128px trait, but it stops the composite itself
     being blurred, which is why this sharpens the WHOLE character rather
     than only the hats.

     Deliberately opt-in and defaulted to 1: portraitDataUrl's headshot
     path crops with RAW PIXEL coordinates (HEAD_CROP), and the inspect
     panel, friend portraits and the dashboard profile picture all ride
     that path.  Scaling the canvas globally would silently crop the wrong
     region in three places.  Only the login preview passes a scale; every
     other caller keeps byte-identical behaviour. */
  const S = Math.max(1, Math.min(3, Math.round(Number(opts && opts.scale) || 1)));
  /* v2.3.715: composite OFFSCREEN and blit at the end.  This used to set
     canvas.width up front, which blanks the visible canvas synchronously --
     then the awaits below yield at least a frame, so every rotation /
     selection change flashed blank even with all assets cached.  The old
     frame now stays up until the new one is ready.  `__pseq` drops stale
     async draws that would land out of order during rapid rotation. */
  const seq = (canvas.__pseq = (canvas.__pseq || 0) + 1);
  const work = document.createElement('canvas');
  work.width = FRAME * S; work.height = FRAME * S;
  try {
  const ctx = work.getContext('2d');
  /* Every draw below stays in 256-space; the base transform rasterises it
     at device resolution.  Nothing in this file calls setTransform or
     resetTransform, and the save()/restore() pair around the figure
     preserves this, so the anchor/crown/zoom maths is untouched. */
  if (S !== 1) ctx.setTransform(S, 0, 0, S, 0, 0);
  if (typeof ctx.imageSmoothingQuality === 'string' || 'imageSmoothingQuality' in ctx) {
    ctx.imageSmoothingQuality = 'high';
  }
  /* v2.3.6959 (card OG part 38): `crisp` (portraitDataUrl's crisp head, S 2-3): every piece drawn NEAREST.
     The figure lands on this canvas at about 1.9 x S px an art pixel (the zoom, PORTRAIT_FIT, the build), never
     a whole number, so 'high' smoothing drew every line of the pixel art as a soft ramp, and the browser then
     stretched the 96 px crop about 3x on a phone: two blurs, the owner's "low definition".  Enlarged by S >= 2
     the pixels only ever grow (5 or 6 px an art pixel at 3), so nearest keeps each line a line, and LIT 8's
     grid (_artPx from the same transform) lies on the same pixels. */
  if (opts && opts.crisp && S > 1) { ctx.imageSmoothingEnabled = false; ctx.__btCrisp = true; }

  /* Preview angle -- any of the 8 compass directions (default southwest 3/4).
     The 3 mirrored views (west / northwest / southeast) reuse the opposite
     base sprite and flip the whole composite horizontally. */
  const _DMAP = { east: ['east', false], west: ['east', true], north: ['north', false],
    south: ['south', false], northeast: ['northeast', false], northwest: ['northeast', true],
    southwest: ['southwest', false], southeast: ['southwest', true] };
  const _dm = _DMAP[dir] || _DMAP.southwest;
  const DIR = _dm[0], _mirror = _dm[1];
  /* ═══ v2.3.7165: ?newbro=1, HIS STANDING (card ART; newBro.js newBroPortrait) ═══
     The figure is his standing as the world draws it: his own picture (the
     menus' 256 copy) on his crown and feet, the head pieces sized by his
     head, and the same eye, ink and clothing choices as the world. */
  const _nb = newBroPortrait(opts);
  const hair = paintedTraitId('hair', _hairWorn, _nb);
  const headwear = paintedTraitId('headwear', _hatWorn, _nb);
  const eyewear = paintedTraitId('eyewear', _ewWorn, _nb);
  const _hf = _nb ? newBroHeadFit(NEWBRO_STAND_KEY, DIR, _nb) : 1;
  const facialHair = _nb ? newBroBeard(_fhWorn, true) : _fhWorn;   /* v2.3.7165: on him, his beard once laid in (newBro.js), in its own colour */
  const wantHair = hair && hair !== 'none';
  const wantFh = facialHair && facialHair !== 'none';
  const wantHw = headwear && headwear !== 'none';
  const wantEw = eyewear && eyewear !== 'none';   /* v2.3.2361 */
  const wantEs = eyeStyle && eyeStyle !== 'none';
  const wantSp = species && species !== 'none';
  /* v2.3.2645: hoisted above the batch below, which now needs it -- the eye
     colour drives the STYLE's recolour as well as the painted-in iris (see
     eyeStyleColorCatalog.js: one control, not two).  Still read again at its
     old site for the body bake; one `const` either way. */
  const _eyeColorId = (opts && opts.eyeColor) || null;
  const _esId = paintedTraitId('eyestyle', eyeStyle, _nb);
  const _esColor = wantEs ? eyeStyleColorTarget(_eyeColorId, eyeStyle) : null;   /* v2.3.2645 */
  /* ═══ v2.3.1815: WORN ARMOUR ═══
     Owner: "Should show armor worn etc if player is wearing it."

     Three things make this safe to composite here rather than needing the
     world renderer.  (1) The layer ORDER is the renderer's own _GEAR_SLOTS
     order — shirt, legs, chest, shoulders — read off entityRenderer rather
     than guessed.  (2) The renderer's pre-composed FULLSET figure, which
     replaces the body wholesale when a matched set is worn, is gated on
     `pose !== 'jog'` and returns null for anything else — so a STANDING
     figure is always the plain layered path and there is no substitution to
     mirror here.  (3) The shirt is hidden under a chest piece, which is the
     renderer's own rule (v2.3.809, owner's call) and matters because the
     plate silhouette is not a strict superset of the tee's. */
  /* v2.3.7165: on him, none of today's pieces (fitted to today's standing) but his
     own where laid in (newBroGearSheets.js: greaves, a plate, a tee), from their
     menus' 256 copies, coloured and printed below. */
  const _g = gear || {};
  const _his = (slot, it) => !_nb || (newBroGearHas(slot, DIR, _nb) && !!gearArtSafe(slot, it));
  const _wornChest = (_g.chest && _g.chest !== 'none' && _his('chest', _g.chest)) ? _g.chest : null;
  const _wornLegs = (_g.legs && _g.legs !== 'none' && _his('legs', _g.legs)) ? _g.legs : null;
  const _wornShoulders = (!_nb && _g.shoulders && _g.shoulders !== 'none') ? _g.shoulders : null;
  const wantShirt = shirt && shirt !== 'none' && !_wornChest && _his('shirt', shirtStyle(shirt) ? 'tshirt' : shirt);
  /* v2.3.7165: his arms over his plate (the owner: "Arms look too skinny"), in his
     look's skin as his body is, never the metal's multiply; asked beside the batch */
  const _armsUrl = _nb && _wornChest && newBroArmsHas(DIR, _nb) ? newBroGearUrl('arms', DIR, true) : null;
  const _armsP = _armsUrl
    ? newBroMenuImage(_armsUrl, 'gear/arms/hi/' + DIR, skinTarget(skin), pantsTarget(pants), shoesTarget(shoes))
      .then((im) => im || loadImage(`${_armsUrl}?v=${SPRITE_VERSION}`)).catch(() => null)
    : null;

  /* Fire EVERY fetch concurrently.  This used to be three sequential await
     stages (body-tops -> body sprite -> traits), so on a cold load the preview
     sat blank-white for ~3 network round-trips; now it's one.  All loads are
     cached after the first draw, so later redraws/rotations are instant. */
  const [fabric, bodyTops, bodyImg, shirtImg, legsImg, chestImg, shouldersImg, hairImg, hairMeta, fhImg, fhMeta, hwImg, hwMeta, maskImg, hatRef, ewImg, ewMeta, ewRef, esImg, esMeta, esRef, spArt] = await Promise.all([
    wantShirt && shirtStyle(shirt) ? shirtFabric(shirt).catch(() => null) : null,
    loadBodyTops(),
    _nb ? _newBroBody(DIR, skin, pants, shoes) : loadImage(`/sprites/player/stand-${DIR}.png?v=${SPRITE_VERSION}`).catch(() => null),   /* v2.3.7165: his, never today's beside it; in your look */
    /* v2.3.757: the LAYERED shirt sheet (white-base, tinted below) -- the
       baked torso-retint shirt is retired, so the preview composites the
       same layer the game renders. */
    wantShirt ? loadImage(_nb ? `${newBroGearUrl('shirt', DIR, true)}?v=${SPRITE_VERSION}` : `/sprites/gear/shirt/tshirt/stand-${DIR}.png?v=${SHIRT_ART_VER}`).catch(() => null) : null,   /* v2.3.7165: his tee on him */
    /* v2.3.1815: in the SAME concurrent batch as everything else — a
       sequential await here would put the armour a round-trip behind the
       body, and the figure would visibly dress itself. */
    _wornLegs ? loadImage(_nb ? `${newBroGearUrl('legs', DIR, true)}?v=${SPRITE_VERSION}` : `/sprites/gear/legs/${gearArt(_wornLegs)}/stand-${DIR}.png?v=${GEAR_ART_VER}`).catch(() => null) : null,   /* v2.3.7165: his greaves */
    _wornChest ? loadImage(_nb ? `${newBroGearUrl('chest', DIR, true)}?v=${SPRITE_VERSION}` : `/sprites/gear/chest/${gearArt(_wornChest)}/stand-${DIR}.png?v=${GEAR_ART_VER}`).catch(() => null) : null,   /* v2.3.7165: his plate */
    _wornShoulders ? loadImage(`/sprites/gear/shoulders/${gearArt(_wornShoulders)}/stand-${DIR}.png?v=${GEAR_ART_VER}`).catch(() => null) : null,
    wantHair ? loadTraitBest('hair', hair, DIR) : null,
    wantHair ? loadMeta('hair', hair) : null,
    wantFh ? loadTraitBest('facialhair', facialHair, DIR) : null,
    wantFh ? loadMeta('facialhair', facialHair) : null,
    wantHw ? loadTraitBest('headwear', headwear, DIR) : null,
    wantHw ? loadMeta('headwear', headwear) : null,
    /* hat's hair-clip mask (downward-filled helmet silhouette) -- present
       only for hats with clipsHair; 404 -> null -> no clipping. */
    wantHw && hairMaskApplies(headwear, DIR) ? loadImage(assetUrl(`/sprites/traits/headwear/${headwear}/hairmask/${DIR}.png`)).catch(() => null) : null,
    /* v2.3.1109: one shared recolour reference across the hat's facings so the
       preview's hat shade is identical per angle AND matches the in-game hat. */
    (wantHw && !isPaintedItem(headwear) && hatColor && (!SOLID_ONLY_HAT_COLOR || headwearIsSolid(headwear))) ? getHatRef(headwear).catch(() => 0) : 0,
    /* v2.3.2361: eyewear, in the same concurrent batch -- hi/ 256 art first,
       the 128 frame as fallback, exactly like the beard above it. */
    wantEw ? loadTraitBest('eyewear', eyewear, DIR) : null,
    wantEw ? loadMeta('eyewear', eyewear) : null,
    /* v2.3.2424: one shared recolour reference across the pair's facings, the
       same pooling the hat gets two entries up (v2.3.1109) and for the same
       reason -- keyed per facing the chosen colour lands on a different tone
       per angle, so the glasses would change shade as the preview rotates. */
    (wantEw && !isPaintedItem(eyewear) && eyewearColor) ? getEyewearRef(eyewear).catch(() => 0) : 0,
    /* v2.3.2643: the eye style, in the same batch and for the same reason --
       it is a face layer, so a sequential await would show the portrait blink
       its real eyes before the style lands on them.
       v2.3.2645: and its recolour reference with it, pooled across the facings
       exactly as the hat's and the glasses' are (v2.3.1109, v2.3.2424) -- keyed
       per facing the swatch lands on a different tone and the eyes would change
       shade as the preview rotates. */
    wantEs ? loadTraitBest('eyestyle', _esId, DIR) : null,
    wantEs ? loadMeta('eyestyle', _esId) : null,
    _esColor && !paintedFace('eyestyle', _esId) ? getEyeStyleRef(eyeStyle).catch(() => 0) : 0,
    /* v2.3.2682: the species, in the same batch for the eye style's reason --
       a sequential await would show the portrait as a human for a frame.  Its
       fur patches come back recoloured with THIS portrait's skin, exactly as
       the world recolours them (speciesArt.js). */
    wantSp ? speciesCanvases(species, skin).catch(() => null) : null,
  ]);
  if (!_imgReady(bodyImg)) return;
  // If a damaged or stale sheet has no palette, keep drawing tools usable.
  if (_nb && opts?.reportGrids && !menuRoles.has(bodyImg)) {
    return drawCharacterPortrait(canvas, { ...opts, todaysBody: true });
  }
  const crown = (_nb && newBroStandTop(DIR)) || (bodyTops && bodyTops[`stand-${DIR}-0`]) || [FRAME / 2, 33];   /* v2.3.7165: his crown */
  /* v2.3.7165: his feet row (newBroStand.js ROWS), where FOOT_ROW is today's */
  const _footRow = _nb ? newBroRows('stand', DIR).feet : (FOOT_ROW[DIR] || 221);

  /* ═══ v2.3.1841: the weapon + shield art, and the geometry to place them ═══
     Loaded here rather than in the Promise.all above only because both depend
     on DIR, which that block resolves.  Both degrade to null — an equip screen
     that loses its sword is better than one that throws. */
  const _wpnType = weapon && weapon.type;
  const _wpnUrl = _wpnType ? weaponArtUrl(_wpnType, weapon.gearBase, DIR) : null;
  /* The shield on the back faces OPPOSITE the way the player does, which is
     why backShieldPlacement asks for facing + PI; the same rule here. */
  const _dirIdx = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'].indexOf(dir || DIR);
  const _shieldArt = shield && _dirIdx >= 0 ? getShieldArt(_dirIdx * Math.PI / 4 + Math.PI, shield) : null;
  /* ═══ v2.3.2516: THE CAPE, IN THE EQUIPMENT PREVIEW ═══
     Owner (backlog triage 2026-09-14, art item 10): "no cape in the SW
     equipment preview."  There was no cape code in this file at all -- the
     cosmetic rendered in the world and nowhere the player chooses it, which
     docs/specs/cape-and-contest.md §3.3 predicted in as many words ("a cape
     that renders in-world and not in the preview is a half-shipped cosmetic").
     The equip screen pins itself to southwest, which is a SPLIT facing, so the
     half the owner is looking for is the hood.

     THIS NEEDS NO ANCHOR MATHS, and that is why it is a load and two draws
     rather than a placement path.  tools/import_cape_green.py registers every
     cape frame against the real `stand-<dir>.png` at its fitted position inside
     a full 256 box -- the same contract a full-frame armour sheet has -- and
     this canvas draws the body into exactly that 256 box.  So the cape goes on
     at (0,0,FRAME,FRAME) like the gear layers, and the mirrored views (west,
     northwest, southeast) flip with the whole composite because they are inside
     the same ctx mirror the body is.

     CALLER CONTRACT, the same one shirtArt / tattooArt / pantsArt follow in this
     file: an explicit `cape` (even '' or 'none') means "this player's, already
     decided", and undefined means "read this device's own".  That is what keeps
     the local player's equip screen live for free while an inspect card of
     SOMEONE ELSE cannot borrow your cape -- the v2.3.1930 eye-colour lesson. */
  const _capeId = (opts && opts.cape !== undefined) ? opts.cape : getCape();
  const _wantCape = !!(_capeId && _capeId !== 'none');
  // Both panels and the hair mask are registered to the old standing crown.
  // Anchor the whole set to the new crown, at the same scale as headwear.
  const capeOrigin = _nb && bodyTops?.[`stand-${DIR}-0`];
  const drawCape = (target, img) => {
    const x = capeOrigin ? crown[0] - capeOrigin[0] * _hf : 0;
    const y = capeOrigin ? crown[1] - capeOrigin[1] * _hf : 0;
    const size = capeOrigin ? FRAME * _hf : FRAME;
    target.drawImage(img, 0, 0, FRAME, FRAME, x, y, size, size);
  };
  const _capeSplit = _wantCape && CAPE_SPLIT_DIRS.includes(DIR);
  const [wpnImg, shieldImg, capeImg, capeHoodImg, capeHoodMaskImg] = await Promise.all([
    _wpnUrl ? loadImage(_wpnUrl).catch(() => null) : null,
    _shieldArt ? _shieldArt.image || loadImage(_shieldArt.url).catch(() => null) : null,
    _wantCape ? loadImage(assetUrl(`/sprites/traits/cape/${_capeId}/${DIR}.png`)).catch(() => null) : null,
    _capeSplit ? loadImage(assetUrl(`/sprites/traits/cape/${_capeId}/hood/${DIR}.png`)).catch(() => null) : null,
    /* the hood's silhouette with its face opening filled -- the shape the hair
       is clipped to, so a big style cannot burst out through the hood the way
       v2.3.2186 fixed in the world. */
    _capeSplit ? loadImage(assetUrl(`/sprites/traits/cape/${_capeId}/hood/hairmask-${DIR}.png`)).catch(() => null) : null,
  ]);
  /* v2.3.5042: from here on the draw is the page's own work.  In play, a few
     ms at a time (the note above this function): `_turn` lets a frame in once
     a piece has run PORTRAIT_SLICE_MS, and answers false when a newer draw has
     replaced this one meanwhile.  Not in play it never waits. */
  const _gentle = _portraitForce ? _portraitForce === 'every' : (!_portraitGentleOff && playFrameMs() > 0);
  const _slice = _portraitForce === 'every' ? 0 : PORTRAIT_SLICE_MS;
  let _sliceT0 = performance.now();
  _portraitStats.draws++;
  const _piece = () => { const d = performance.now() - _sliceT0; if (_gentle && d > _portraitStats.longest) _portraitStats.longest = d; return d; };
  const _turn = async () => {
    if (!_gentle || _piece() < _slice) return true;
    _portraitStats.turns++;
    await _portraitAfterFrame();
    _sliceT0 = performance.now();
    if (canvas.__pseq !== seq) { _portraitStats.stopped++; return false; }
    return true;
  };
  /* Painted height of THIS facing's figure, so world px convert to frame px.
     crown[1] is measured (body-tops.json); the foot row is the measured
     lowest opaque row. */
  const _bodyH = Math.max(1, _footRow - (crown[1] || 33));   /* v2.3.7165: _footRow, his or today's */
  const _w2f = _bodyH / WORLD_BODY_PX;      /* world px -> this frame's px */
  /* v2.3.1815 dev probe: which facing this canvas actually composited.  The
     equip screen pins itself to southwest, and southwest vs south is not
     reliably tellable by eye at 96px — a `dir` that silently fell back would
     look plausible in every screenshot.  Stamped on the canvas so a scenario
     reads the element it is asserting about rather than a global. */
  /* v2.3.2231: the WEAPON, for the same reason and by the same means.  The
     stat explainer picks the figure's weapon from the combat lane you are
     reading rather than from your equipped slot, and a sword and a bow at
     this size are not reliably tellable apart from a screenshot either. */
  try {
    canvas.__btDir = DIR; canvas.__btMirror = !!_mirror;
    canvas.__btWeapon = (weapon && weapon.type) || null;
    canvas.__btNewBro = _nb;   /* v2.3.7165: his standing drawn (mp-newbro) */
  } catch (e) { /* ignore */ }

  ctx.clearRect(0, 0, FRAME, FRAME);
  /* Zoom the figure to fill the preview window, then shift it DOWN a touch.
     The southwest sprite sits higher in the frame (crown ~y21 vs south's
     ~y33), so a tall top-hat clipped the top -- a modest zoom (1.06) plus a
     10px downward offset gives the hat headroom while the boots still show. */
  ctx.save();
  /* Per-direction zoom tweaks so every angle reads at a consistent size:
     the southwest source frames ~10% large (shrink it + its mirror SE), and
     south / north read a touch small (bump 5%). */
  const _DIRZOOM = { southwest: 0.9, south: 1.05, north: 1.05 };
  /* v2.3.7165: his figure is the same size in every facing (newBroStand.js
     ROWS): one zoom, 204 px tall, between today's facings (198 to 213), his
     boots no lower than today's south's */
  const Z = 1.06 * (_nb ? 1.03 : (_DIRZOOM[DIR] || 1)), ZCX = FRAME / 2, ZCY = 64, YOFF = headwear === 'painted-wizard-hat' ? 13 : 10;
  if (_mirror) { ctx.translate(FRAME, 0); ctx.scale(-1, 1); }
  ctx.translate(0, YOFF);
  ctx.translate(ZCX, ZCY);
  ctx.scale(Z, Z);
  ctx.translate(-ZCX, -ZCY);
  /* ═══ v2.3.1953: HEIGHT x FRAME ═══
     The same two numbers the world renderer scales the display container by
     (buildCatalog.js), applied to the canvas instead — so the creator preview,
     the character sheet, the inspect card and the friend portraits all show the
     build the player picked, and all agree with what everyone sees in town.
     Anchored on the BOOTS and the centre line, for the same reason the world
     anchors on the feet: growing a figure about its middle sinks it into the
     pedestal.  Inside the zoom transform and BEFORE the ground shadow, so the
     shadow widens with a broad bro and stays under him at every angle.
     `look.buildHeight`/`buildFrame` when the caller has them (a peer, or the
     designer's preview); the local player's own store otherwise — the same
     opts-or-store rule the drawings and patterns above follow. */
  {
    const _bh = (opts && opts.buildHeight !== undefined) ? opts.buildHeight : getBuildHeight();
    const _bf = (opts && opts.buildFrame !== undefined) ? opts.buildFrame : getBuildFrame();
    const _bs = buildScale(_bh, _bf);
    /* PORTRAIT_FIT is the headroom the tallest build needs — see the note on
       it in buildCatalog.  Applied to every build so they share one reference;
       skipped only by the headshot path, which crops in raw pixels and renders
       at the default build anyway. */
    const _fit = (opts && opts.buildFit === false) ? 1 : PORTRAIT_FIT;
    const _fx = _fit * _bs.sx, _fy = _fit * _bs.sy;
    if (_fx !== 1 || _fy !== 1) {
      const _footY = _footRow;   /* v2.3.7165: his or today's */
      ctx.translate(FRAME / 2, _footY);
      ctx.scale(_fx, _fy);
      ctx.translate(-FRAME / 2, -_footY);
    }
  }
  /* v2.3.1300: OPT-IN ground shadow (login preview passes groundShadow;
     portraitDataUrl/headshot exports don't, so they stay clean) — a soft
     3/4-squashed contact ellipse painted FIRST so every figure layer
     composites over it.  Lives inside the zoom/mirror transform, so it
     tracks the boots at every angle and flips with the mirrored views
     for free.  The per-direction foot line mirrors the v2.3.744 finding
     (SW/E source frames sit higher in their 256 box).  Alpha/squash
     follow the in-game blob-shadow recipe (entityRenderer: black
     ellipse, ry≈0.35×rx). */
  if (opts && opts.groundShadow) {
    /* v2.3.1300b: the first cut sat ~20px too HIGH, so the figure
       (composited over it) hid it almost entirely (owner: "I don't see
       any shadow... might be drawn on a layer beneath").  These foot
       lines are MEASURED — lowest opaque pixel of each stand-<dir>.png
       (south 221 / north 219 / east 223 / NE 227 / SW 234), +3px so
       the ellipse peeks around the boots; stronger/wider for the
       half-scale hero display. */
    const _FOOT_Y = { south: 224, north: 222, east: 226, northeast: 230, southwest: 237 };
    const fy = _nb ? _footRow + 3 : (_FOOT_Y[DIR] || 226);   /* v2.3.7165: under his boots */
    const g = ctx.createRadialGradient(FRAME / 2, fy, 2, FRAME / 2, fy, 48);
    /* v2.3.1300c: ~45% darker (owner: increase intensity). */
    g.addColorStop(0, 'rgba(0,0,0,0.52)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.26)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    /* squash the radial circle into the platform's 3/4 ellipse */
    ctx.translate(FRAME / 2, fy);
    ctx.scale(1, 0.34);
    ctx.translate(-FRAME / 2, -fy);
    ctx.fillStyle = g;
    ctx.fillRect(FRAME / 2 - 52, fy - 52, 104, 104);
    ctx.restore();
  }
  /* v2.3.757: the body always draws SHIRTLESS (baked shirt retired); the
     shirt is the layered white-base sheet tinted to the picked color and
     composited on top -- exactly what the game renders.  Null color = white
     tee (matches the in-game default tint). */
  // The forged shield follows backShield.js's placement. Compensate for
  // the portrait's whole-body mirror since the art already faces outward.
  const shieldOverBody = _shieldArt && _shieldArt.cell && _dirIdx >= 5;
  const drawSlungShield = () => {
    if (!shieldImg) return;
    const { cell, mirror } = _shieldArt;
    const flipBody = cell && _mirror;
    const ang = _dirIdx * Math.PI / 4;
    const sPx = 72 * _w2f;
    const sx = FRAME / 2 + (-Math.cos(ang) * (flipBody ? -11 : 11)) * _w2f;
    const sy = (crown[1] + _bodyH * 0.5) + ((-Math.sin(ang) * 5) - (cell ? 4 : 14)) * _w2f;
    ctx.save();
    ctx.translate(sx, sy);
    if (mirror !== !!flipBody) ctx.scale(-1, 1);
    if (cell) ctx.drawImage(shieldImg, cell.x, cell.y, SHIELD_CELL, SHIELD_CELL, -sPx / 2, -sPx / 2, sPx, sPx);
    else ctx.drawImage(shieldImg, -sPx / 2, -sPx / 2, sPx, sPx);
    ctx.restore();
  };
  if (!shieldOverBody) drawSlungShield();
  /* v2.3.2516: the cape's PANELS, after the slung shield and before the body --
     the world's child order exactly (shieldBackLo, capeBack, spriteBody in
     entityRenderer's container build).  On the SPLIT facings this is the back
     half only and the torso then draws over it, which is the whole point of the
     v2.3.2186 split: drawn whole and in front, the panels cover the chest and
     the figure reads as a slab.  On north / northeast there is no hood frame,
     the full garment is this one layer, and drawing it BEHIND is wrong -- see
     the front-side draw further down, which handles that case. */
  if (capeImg && _capeSplit) drawCape(ctx, capeImg);
  /* v2.3.1928: eye colour.  The portrait is where this feature actually reads
     -- the world figure is ~77px tall, so the iris is about one screen pixel
     there, and this draws at the full 256 frame.
     v2.3.1930: NO FALLBACK TO getEyeColor().  It used to end `|| getEyeColor()`,
     which was silently wrong for every portrait of SOMEONE ELSE: the inspect
     card and the friends list never passed the field, so they drew a stranger
     wearing this device's eye colour.  Nobody would have reported it as an eye
     bug -- it just made other people's faces subtly wrong.  Every caller now
     names whose eyes it means, including the creator (its own live selection),
     and an omission costs the effect rather than borrowing yours. */
  const _eyeId = _eyeColorId;   /* v2.3.2645: hoisted to the top of the draw; see wantEs */
  /* v2.3.1940: the drawn pants print and the chest tattoo.  These are baked
     INTO the body (they are regions of the body sheet, not separate sprites),
     so unlike the shirt print they go in with the recolour rather than after it.
     Same caller contract as `shirtArt`: an explicit value means "this player's",
     absent means this device's own.  No mirror -- see the shirt note below. */
  /* ═══ v2.3.2467: THE STORE PATH RESOLVES THE FACING ═══
     Owner: "designs on the back don't carry to the preview character bro on
     the pedestal."  It read `pants`, `tattoo` and `tattooFace` flat, whichever
     way the figure was turned, so a back drawing never appeared anywhere and a
     front one wrapped round onto the back.  Measured on all eight facings of
     the creator's pedestal before the fix: the front drawing at full strength
     on every one, and zero pixels of any back canvas.

     THE CALLER CONTRACT IS UNCHANGED, and that is the whole design: an
     explicit value (even '') still means "this player's, already decided" --
     which is what PlayerPaint's editor pane relies on, because it chooses the
     side from its own Front/Back switch rather than from the facing.  Only the
     `undefined` branch changed, and only from "the front canvas" to "the canvas
     this facing shows" -- the same rule shirtArtForDir has applied on the line
     below since v2.3.1939, now written once per canvas in playerArt beside it.

     The ARM has no such branch on purpose: an arm is the same arm from behind
     (playerSkins' artForFacing says so in the same words). */
  const _pantsArt = (opts && opts.pantsArt !== undefined) ? sanitizeShirtArt(opts.pantsArt) : pantsArtForDir(DIR);
  const _tattooArt = (opts && opts.tattooArt !== undefined) ? sanitizeShirtArt(opts.tattooArt) : torsoArtForDir(DIR);
  /* v2.3.1949: the face and arm canvases follow the same caller contract -- an
     explicit value (even '') means "this player's", undefined means "read the
     local store", which is what keeps every preview live for free. */
  const _faceArt = (opts && opts.faceTattooArt !== undefined) ? sanitizeShirtArt(opts.faceTattooArt) : headArtForDir(DIR);
  const _armArt = (opts && opts.armTattooArt !== undefined) ? sanitizeShirtArt(opts.armTattooArt) : inkedArt('tattooArm');
  /* v2.3.1941: the trouser pattern rides the same object. */
  const _pantsPat = (opts && opts.pantsPattern !== undefined)
    ? sanitizePattern(opts.pantsPattern, 'pants') : getPattern('pants');
  /* v2.3.1944: and the shoes'. */
  const _shoesPat = (opts && opts.shoesPattern !== undefined)
    ? sanitizePattern(opts.shoesPattern, 'shoes') : getPattern('shoes');
  /* v2.3.1965: `|| opts.reportGrids` — the designer needs the grids even when
     nothing is drawn yet, which is precisely the state a player is in when
     they open it for the first time.  Without it the body-ink surface has no
     grid to hit-test against and the first mark can never be made. */
  const _bodyArt = (_pantsArt || _tattooArt || _faceArt || _armArt
    || parsePattern(_pantsPat, 'pants') || parsePattern(_shoesPat, 'shoes')
    || (opts && opts.reportGrids))
    ? { pants: _pantsArt || '', tattoo: _tattooArt || '',
      tattooFace: _faceArt || '', tattooArm: _armArt || '',
      pantsPattern: _pantsPat, shoesPattern: _shoesPat, mirror: false,
      /* v2.3.1962: the designer asks for the grids the stamps fitted, so a
         touch on the body can be run backwards into a cell.  Nothing else
         passes it, and without it not a byte of this changes. */
      report: !!(opts && opts.reportGrids) } : null;
  /* v2.3.2643: with a style worn, ERASE the real eyes under it and fill with
     this figure's own skin (playerSkins._blankEyes).  It goes through the same
     one function the world body does, so the creator preview, the character
     sheet, the inspect card and the friends list cannot disagree with the
     sprite about whether a remnant shows. */
  if (!(await _turn())) return;   /* v2.3.5042 */
  /* v2.3.5042: kept for this look and facing (_bodyKeep, the note above
     drawCharacterPortrait): every input of the recolour is in the key */
  const _bodyKey = (_nb || (opts && opts.reportGrids) || _portraitForce === 'fresh') ? null : JSON.stringify([(bodyImg && (bodyImg.currentSrc || bodyImg.src)) || '',
    skinTarget(skin), pantsTarget(pants), shoesTarget(shoes), eyeColorTarget(_eyeId), wantEs ? 1 : 0, DIR, _bodyArt]);
  const _kept = _bodyKey ? _bodyKeep.get(_bodyKey) : null;
  let _bodyCv = null;
  if (_kept) {
    _bodyKeep.delete(_bodyKey);
    if (_stillThere(_kept)) { _bodyKeep.set(_bodyKey, _kept); _bodyCv = _kept.cv; _portraitStats.bodyKept++; }
    else { _portraitStats.bodyEmptied++; try { _kept.cv.width = 0; _kept.cv.height = 0; } catch (e) { /* gone */ } }
  }
  if (_nb && (_bodyArt || wantEs || eyeColorTarget(_eyeId))) {
    _bodyCv = detailBody(bodyImg, menuRoles.get(bodyImg), 'stand', DIR, {
      art: _bodyArt && { ..._bodyArt, mirror: !!_mirror }, style: !!(esImg && esMeta), iris: eyeColorTarget(_eyeId),
    });
  }
  if (!_bodyCv && !_nb) {   /* v2.3.7165: not on him: his picture comes in its look (_newBroBody) */
    _bodyCv = recolorBodyToCanvas(bodyImg, skinTarget(skin), pantsTarget(pants), shoesTarget(shoes), null, FRAME,
      eyeColorTarget(_eyeId), EYE_MASK[`stand-${DIR}`], _bodyArt, undefined, undefined,
      wantEs ? EYE_BLANK[`stand-${DIR}`] : null);
    _portraitStats.bodyMade++;
    const _at = _bodyKey ? _solidOf(_bodyCv) : null;
    if (_at) {
      _bodyKeep.set(_bodyKey, { cv: _bodyCv, x: _at.x, y: _at.y });
      witnessCanvas(_bodyCv, _at.x, _at.y);
      while (_bodyKeep.size > PORTRAIT_BODY_KEEP) {
        const k = _bodyKeep.keys().next().value, old = _bodyKeep.get(k);
        _bodyKeep.delete(k);
        /* let go now (Safari counts a canvas's pixels until a collection; the
           witnesses skip a canvas of width 0); a draw only ever uses its body
           on the line below, never after a wait */
        try { old.cv.width = 0; old.cv.height = 0; } catch (e) { /* gone */ }
      }
    }
  }
  let _weaponPlace = null;   /* v2.3.2986: see opts.weaponOut at the weapon; v2.3.7165 declared above _drawWeapon */
  let _fistPx = 0;   /* v2.3.7165: his fist's pixels drawn over the grip (QA: __btPortraitFigure) */
  /* v2.3.7165: the weapon, as a step drawn where its facing puts it: in front
     of the figure (after the armour, as below), or, his back to you
     (?newbro=1, north, north-east and their mirror), BEHIND him, drawn
     before his body: the owner, of the menus' figure: "Frame 4 the sword
     should be in front of his body (occluded) same with frame 5" (the world
     puts it behind him there too: entity-combat.js heldWeaponInFront) */
  const _wpnBehind = _nb && (DIR === 'north' || DIR === 'northeast');
  const _drawWeapon = () => {
    if (wpnImg && _wpnType) {
      const th = wpnImg.naturalHeight || wpnImg.height || 0;
      const tw = wpnImg.naturalWidth || wpnImg.width || 0;
      if (th > 0 && tw > 0) {
        const key = weapon.gearBase ? `${_wpnType}:${weapon.gearBase}` : _wpnType;
        const worldH = WORLD_WEAPON_PX[key] || WORLD_WEAPON_PX[_wpnType] || 36;
        /* v2.3.2910: weaponFitH -- the widened greatsword keeps its old length. */
        const fit = _nb && _wpnType === 'greatsword' && paintedSwordFit[DIR];
        const k = fit ? _w2f : (worldH * _w2f) / weaponFitH(_wpnType, weapon.gearBase, DIR, th);
        /* ═══ v2.3.1842: THE METAL, not the donor art ═══
           Owner: "it should show the copper sword in the character preview
           (it's still the iron color - it was recolored to be copper for the
           first tier)."
           Every metal weapon shares ONE steel-grey sheet and the world tints it
           (entityRenderer: weaponSprite.tint = weaponTint(...)).  This canvas
           drew the sheet raw, so a copper sword came out the donor's iron.
           Same two-step the armour layers above use — multiply the metal over
           the art, then destination-in to put the sheet's own alpha back so the
           fill is confined to the blade instead of flooding the frame — and the
           material comes from weaponMaterial, the same function the renderer
           asks, so a new metal is wired up in both places at once. */
        const _wRgb = materialRgb(weaponMaterial(_wpnType, weapon.gearBase));
        let _wLayer = wpnImg;
        if (_wRgb) {
          const wc = document.createElement('canvas');
          wc.width = tw; wc.height = th;
          const wx = wc.getContext('2d');
          wx.drawImage(wpnImg, 0, 0, tw, th);
          wx.globalCompositeOperation = 'multiply';
          wx.fillStyle = `rgb(${_wRgb[0]},${_wRgb[1]},${_wRgb[2]})`;
          wx.fillRect(0, 0, tw, th);
          wx.globalCompositeOperation = 'destination-in';
          wx.drawImage(wpnImg, 0, 0, tw, th);
          _wLayer = wc;
        }
        const hand = getAnchor(_nb ? NEWBRO_STAND_KEY : 'stand', DIR, 0, false) || [FRAME / 2 + 14, crown[1] + _bodyH * 0.55];   /* v2.3.7165: his fist */
        const grip = getWeaponHandle(_wpnType, weapon.gearBase, DIR) || [tw * 0.17, th * 0.12];
        ctx.save();
        ctx.translate(hand[0], hand[1]);
        /* v2.3.1786's blade-up flip, in the same terms: reflect about the grip
           so the crossguard lands just above the hand.  A rotation would mirror
           left-right too and point the tip back over the shoulder.
           v2.3.2841: not for a staff -- its icon already stands head-up, and
           the world now carries it that way (entityRenderer); flipping it here
           would show the Hero sheet a broom the world no longer draws. */
        if (_wpnType !== 'staff') ctx.scale(1, -1);
        if (fit) ctx.transform(fit.a, fit.b, fit.b, fit.d, 0, 0);
        /* ═══ v2.3.2986: OR HAND IT BACK, PLACED ═══
           StatDemo's staff KICKS when it casts (staffCastPose: the world turns
           the held staff about this same grip).  A portrait per step of the
           kick would be a ~2.4MB canvas each at a phone's scale, so instead the
           staff is left OUT of the figure and returned with exactly where it
           would have gone -- the layer, the matrix at the grip, and its box in
           grip space -- and the caller draws it as its own layer, turned about
           the origin of that matrix.  Same numbers as the line below; nothing
           is re-derived. */
        if (opts && opts.weaponOut) {
          const _gm = ctx.getTransform();
          _weaponPlace = { layer: _wLayer, m: [_gm.a, _gm.b, _gm.c, _gm.d, _gm.e, _gm.f], x: -grip[0] * k, y: -grip[1] * k, w: tw * k, h: th * k };
        } else {
          ctx.drawImage(_wLayer, -grip[0] * k, -grip[1] * k, tw * k, th * k);
        }
        ctx.restore();
        /* v2.3.7165: ?newbro=1 -- his fist drawn again over the grip, from his own
           picture through his fist's hole (newBro.js HIS FIST OVER THE GRIP), as the
           world cuts it: the owner, "It's just resting on top of his wrist" */
        const _fist = _nb && !_wpnBehind && !(opts && opts.weaponOut) && NEWBRO_FISTS_HI[`stand-${DIR}`];
        if (_fist) {
          ctx.save();
          ctx.beginPath();
          const _fr = _fist.frames[0];
          for (let i = 0; i < _fr.length; i += 2) ctx.rect(hand[0] + _fr[i], hand[1] + _fr[i + 1], _fist.cell, _fist.cell);
          ctx.clip();
          ctx.drawImage(bodyImg, 0, 0);
          ctx.restore();
          _fistPx = _fr.length / 2;
        }
      }
    }
  };
  if (_wpnBehind) _drawWeapon();   /* v2.3.7165: behind him */
  ctx.drawImage(_bodyCv || bodyImg, 0, 0);   /* v2.3.7165: his picture, 256 as today's sheet */
  /* ═══ v2.3.2986: WHERE THIS FIGURE STANDS, FOR A FIGURE DRAWN ELSEWHERE ═══
     StatDemo's hero plays his ATTACKS from frames the world's own stand-in
     renderer photographs (fighterCapture.js), and between them stands as this
     portrait -- so the swing has to plant its feet exactly where these feet
     are and be exactly this tall, or the figure jumps every time it swings.
     The world sizes its stand-ins off the standing body's crown and feet rows
     (entityRenderer BODY_ROWS: S._swordBodyH = (feet - crown + 1) x scale),
     and those are this facing's crown[1] and FOOT_ROW, so the same two rows
     are reported here.  Read through getTransform() at the exact call that
     draws the body, for the v2.3.1965 reason: the chain above is a mirror, a
     zoom, a drop, PORTRAIT_FIT and the build's two axes, and a caller
     re-deriving them would drift the first time one is tuned.  In the OUTPUT
     canvas's backing pixels (FRAME * S); stamped with the blit below, so a
     superseded draw cannot leave a stale one. */
  let _figure = null;
  let _artPx = 2 * S;   /* v2.3.6967: canvas px a figure's ART px (a stand sheet's display texel: two of the body sheet's), for the light's grid */
  try {
    const _m = ctx.getTransform();
    _artPx = 2 * Math.hypot(_m.a, _m.b);
    const _fr = _footRow;   /* v2.3.7165 */
    const _at = (x, y) => [_m.a * x + _m.c * y + _m.e, _m.b * x + _m.d * y + _m.f];
    _figure = { feet: _at(FRAME / 2, _fr), bodyPx: Math.abs(_m.d) * (_fr - crown[1] + 1), px: FRAME * S, dir: DIR, mirror: !!_mirror };
  } catch (e) { _figure = null; }
  /* Stamped on the OUTPUT canvas, beside __btDir, because that is where the
     caller can reach it.  The grids are in the BODY SHEET's own 256-space.
     v2.3.1965: ...and the matrix that maps that space onto this canvas is
     reported WITH them.  The v2.3.1962 note here said the caller "only has to
     undo the zoom, which it authored", which was true and is a bad deal: the
     chain above this point is a mirror, a per-direction zoom tweak, a 10px
     drop, PORTRAIT_FIT and the build's two axes, and a caller re-deriving all
     six silently mis-hits the moment any of them is tuned.  getTransform() at
     the exact call that draws the body is correct by construction and cannot
     drift from it.  The body-ink surface inverts this to turn a finger on the
     canvas back into a cell. */
  if (opts && opts.reportGrids) {
    try {
      canvas.__btGrids = (_bodyCv && _bodyCv.__btGrids) || null;
      const _m = ctx.getTransform();
      canvas.__btGridXform = { a: _m.a, b: _m.b, c: _m.c, d: _m.d, e: _m.e, f: _m.f };
    } catch (e) { /* no DOMMatrix (very old Safari): the caller falls back */ }
  }
  if (!(await _turn())) return;   /* v2.3.5042 */
  if (shirtImg) {
    /* v2.3.1110: restore a downscaled-on-disk shirt sheet to the 256px frame
       (these drawImage calls read a 256x256 source rect). No-op at native. */
    const shirtUp = upscaleToFrameHeight(shirtImg, FRAME);
    /* v2.3.1938: the player's own drawing, stamped on the fabric AFTER the
       tint, so the drawing keeps its own colours instead of being multiplied by
       the shirt colour — a print does not take the dye of the shirt under it.
       `opts.shirtArt` when the caller has one (the inspect card passes another
       player's), otherwise this device's; null/empty is a no-op inside
       composeShirt, so an undrawn plain shirt costs one early return. */
    /* v2.3.1938: front or back by FACING -- north/northeast show the back
       design, everything else the front (a profile turns the chest toward you).
       No mirror here: this compositor draws the five base directions as-is and
       never flips one, which the world renderer does. */
    const _art = (opts && opts.shirtArt !== undefined) ? sanitizeShirtArt(opts.shirtArt) : shirtArtForDir(DIR);
    const _shirtPat = (opts && opts.shirtPattern !== undefined)
      ? sanitizePattern(opts.shirtPattern, 'shirt') : getPattern('shirt');
    /* v2.3.1941: colour, pattern and print now come from composeShirt -- the
       SAME function the world renderer bakes with -- so the login preview and
       the character in the world cannot disagree about what a shirt looks like.
       They used to: this file tinted then stamped (right), while the renderer
       stamped then applied a sprite tint over the whole texture (which
       multiplied the print by the shirt colour). */
    /* v2.3.2430: the SHIRT reports its grid too, when the designer asks for
       grids.  It goes into the same `__btGrids` object the body regions use and
       in the same coordinate space: the shirt sheet is upscaled to FRAME above,
       and this layer is drawn through the identical ctx transform the body was,
       so `__btGridXform` maps both without a second matrix.
       Only frame 0 is on this canvas (the source rect below is one frame), and
       the other frames' boxes sit past its right edge, so they cannot be
       touched -- the same arrangement the body regions have. */
    const _shirtRep = (opts && opts.reportGrids) ? [] : null;
    const layer = composeShirt(shirtUp, FRAME, {
      fabric, dir: DIR, style: shirtStyle(shirt),
      tint: shirtColor || null, pattern: parsePattern(_shirtPat, 'shirt'),
      art: _art, mirror: !!_mirror && (_nb || !!fabric), report: _shirtRep,
    });
    ctx.drawImage(layer, 0, 0, FRAME, FRAME, 0, 0, FRAME, FRAME);
    if (_shirtRep && _shirtRep.length) {
      try {
        if (!canvas.__btGrids) canvas.__btGrids = {};
        canvas.__btGrids.shirt = _shirtRep;
      } catch (e) { /* frozen element: no probe, no harm */ }
    }
  }
  /* ═══ v2.3.1815: THE ARMOUR, in the renderer's own slot order ═══
     legs -> chest -> shoulders (entityRenderer's _GEAR_SLOTS, minus the
     shirt which is drawn above).  Each sheet is a STRIP and frame 0 is the
     standing pose, which is why the source rect is the same (0,0,FRAME,FRAME)
     window the shirt uses rather than the whole image.

     The metal is a MULTIPLY over the sheet's own alpha — identical in effect
     to the Pixi tint the world applies, and it has to happen here or copper
     armour renders as the steel art it borrows. */
  const _drawGearLayer = (img, item) => {
    if (!img) return;
    const up = upscaleToFrameHeight(img, FRAME);
    const rgb = materialRgb(gearMaterial(item));
    let layer = up;
    if (rgb) {
      const gc = document.createElement('canvas');
      gc.width = FRAME; gc.height = FRAME;
      const gx = gc.getContext('2d');
      gx.drawImage(up, 0, 0, FRAME, FRAME, 0, 0, FRAME, FRAME);
      gx.globalCompositeOperation = 'multiply';
      gx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      gx.fillRect(0, 0, FRAME, FRAME);
      /* destination-in re-applies the sheet's alpha, so the fill above is
         confined to the armour instead of flooding the frame — the same
         two-step the shirt tint uses directly above. */
      gx.globalCompositeOperation = 'destination-in';
      gx.drawImage(up, 0, 0, FRAME, FRAME, 0, 0, FRAME, FRAME);
      layer = gc;
    }
    ctx.drawImage(layer, 0, 0, FRAME, FRAME, 0, 0, FRAME, FRAME);
  };
  if (!(await _turn())) return;   /* v2.3.5042 */
  _drawGearLayer(legsImg, _wornLegs);
  if (!(await _turn())) return;   /* v2.3.5042 */
  _drawGearLayer(chestImg, _wornChest);
  const armsImg = _armsP ? await _armsP : null;   /* v2.3.7165: his arms over his plate, as drawn (skin) */
  if (armsImg && chestImg) ctx.drawImage(upscaleToFrameHeight(armsImg, FRAME), 0, 0, FRAME, FRAME, 0, 0, FRAME, FRAME);
  if (!(await _turn())) return;   /* v2.3.5042 */
  _drawGearLayer(shouldersImg, _wornShoulders);
  /* ═══ v2.3.1841: THE WEAPON, IN THE HAND ═══
     After the armour so the blade reads in FRONT of the plate, which is what
     the world does on the toward-camera facings this screen uses.

     PINNED BY THE GRIP, not by a guessed offset: getWeaponHandle gives the
     handle point in the ICON's own pixels and getAnchor gives the hand in
     THIS 256 frame — the same two tables entityRenderer pins the world
     weapon with.  The icon is scaled to its world target height converted
     through _w2f, so the sword is the same size relative to the body as the
     one on screen.

     The mirrored views are already inside the ctx mirror transform (applied
     above with the zoom), so nothing extra is needed here — the hand anchor
     is asked for with the mirror flag and the whole layer flips with the
     body. */
  if (!(await _turn())) return;   /* v2.3.5042 */
  if (!_wpnBehind) _drawWeapon();   /* v2.3.7165: in front (behind him: before his body, above) */
  /* Beard BELOW hair so hair strands lay over the beard (per user -- the NW
     view had the beard covering the hair).
     v2.3.1934: ...and below the HAT too, except for the few the beard hangs in
     front of (headwearBehindBeard).  Drawn after the hat in that case -- see
     the drawBeard call below the headwear line. */
  if (!(await _turn())) return;   /* v2.3.5042 */
  /* v2.3.7171: from behind, the drape covers the beard. */
  const _beardOverHat = wantHw && !DIR.startsWith('north') && headwearBehindBeard(_hatWorn);
  const drawBeard = () => {
    if (fhImg && fhMeta) placeTrait(ctx, facialHair !== _fhWorn || paintedFace('facialhair', facialHair) ? shadePaintedItem(fhImg, facialHair, facialHairColor) : facialHairColor ? recolorHairToCanvas(fhImg, facialHairColor) : fhImg, fhMeta, crown, DIR, 0, 1, _hf);   /* v2.3.7165: _hf; his beard in its own colour */
  };
  if (!_beardOverHat) drawBeard();
  /* v2.3.1959: the hat's hair-dependent adjustments — the float lift and the
     band refit — computed ONCE, here, above both the mask that clips the hair
     and the hat itself.  They used to be computed only at the hat's own
     placement line below, which is how the mask ended up landing somewhere
     the hat was not. */
  const _hwFit = hatHairFit(headwear, hwMeta, hair, hairMeta, 'stand', DIR, DIR);
  /* v2.3.7171: the hair falls over the headphones. Read the catalog ID,
     because both art styles use the same layering rule. */
  const _underHair = wantHw && headwearUnderHair(_hatWorn);
  const drawHat = () => {
    if (!hwImg || !hwMeta) return;
    const tint = hatColor && (!SOLID_ONLY_HAT_COLOR || headwearIsSolid(headwear));
    const art = isPaintedItem(headwear) ? shadePaintedItem(hwImg, headwear, hatColor)
      : tint ? recolorHairToCanvas(hwImg, hatColor, hatRef) : hwImg;
    placeTrait(ctx, art, hwMeta, crown, DIR, _hwFit.dy256, _hwFit.mulX, _hf);
  };
  if (_underHair) drawHat();
  if (hairImg && hairMeta) {
    /* Render hair to its own canvas so it can be clipped to the hat's
       silhouette mask (same as the in-game _clipHairToHat) before
       compositing -- keeps long hair from poking out the top/sides of a
       helmet while the forehead hair under the brim still shows. */
    const hairCv = renderTraitCanvas(isPaintedItem(hair) ? shadePaintedItem(hairImg, hair, hairColor) : recolorHairToCanvas(hairImg, hair === 'long' ? null : hairColor), hairMeta, crown, DIR, 0, hairUnderHat(hwImg && hwMeta?.clipsHair ? headwear : null, hair, DIR, hairMeta), _hf);   /* v2.3.7165: _hf */
    if (hwImg && hwMeta && hwMeta.clipsHair && maskImg) {
      const maskCv = renderTraitCanvas(maskImg, hwMeta, crown, DIR, _hwFit.dy256, _hwFit.mulX, _hf);   /* v2.3.7165: _hf */
      const hctx = hairCv.getContext('2d');
      hctx.globalCompositeOperation = 'destination-in';
      hctx.drawImage(maskCv, 0, 0);
    } else if (capeHoodMaskImg) {
      /* v2.3.2516: the HOOD clips the hair, the same rule and the same
         precedence the world uses (_placeHairMask's else-branch, v2.3.2186): a
         hat that clips wins, because the hat draws above the hood and its
         outline is the one the hair has to obey; with no such hat the hood's
         silhouette is.  The mask is a full 256 frame registered to the body
         like the cape itself, so unlike the hat's it needs no trait placement.
         Without this a big style bursts out through the hood in the preview
         while being clipped in play -- which makes the preview lie about the
         thing it exists to show. */
      const hctx = hairCv.getContext('2d');
      hctx.globalCompositeOperation = 'destination-in';
      drawCape(hctx, capeHoodMaskImg);
    }
    ctx.drawImage(hairCv, 0, 0);
  }
  /* v2.3.2516: the cape's FRONT half, in the world's own order -- above the
     hair, below the eyewear and the hat (entityRenderer builds hairSprite,
     capeSprite, eyewearSprite, headwearSprite in that sequence, and that child
     order IS the z-order).  On a split facing this is the hood alone; on north
     and northeast, where the art ships no hood cut, the whole garment draws here
     because the character has his back to the camera and the cape is in front of
     him.  `capeHoodImg || capeImg` says exactly that and needs no dir test: the
     hood frame exists precisely on the facings that split. */
  {
    const _capeFront = _capeSplit ? capeHoodImg : capeImg;
    if (_capeFront) drawCape(ctx, _capeFront);
  }
  /* v2.3.2643: the eye style -- under the eyewear, for the reason
     eyeStyleCatalog.js gives (glasses go over your eyes whatever your eyes
     are), and this is the third place that single decision has to be spelled
     out: the two child orders in entityRenderer and this draw order.  It draws
     only on the facings its meta has an anchor for -- three of the four ship no
     north or northeast frame.
     v2.3.2645: no longer "plain placeTrait, no recolour".  Owner: "None of the
     eyes are recolorable."  The Eyes tab's colour row drives the STYLE as well
     as the painted-in iris now, through the same recolorHairToCanvas pass the
     glasses below take -- see eyeStyleColorCatalog.js for what a swatch paints
     on each style and why the reference is the material's own. */
  /* v2.3.2682: the species -- above the hair and the cape's hood, UNDER the
     eye style, the eyewear and the hat: the fourth place the one decision is
     spelled out (the two child orders in entityRenderer, the stand-in key
     order in effectsRenderer, and this).  The stand pose has no baked
     per-frame overlays, so the portrait is always the crown-anchored piece. */
  if (!(await _turn())) return;   /* v2.3.5042 */
  if (spArt && spArt.canvases[DIR]) placeTrait(ctx, spArt.canvases[DIR], spArt.meta, crown, DIR, 0, 1, _hf);
  if (esImg && esMeta) placeTrait(ctx, paintedFace('eyestyle', _esId) ? shadePaintedItem(esImg, _esId, _esColor) : _esColor ? recolorHairToCanvas(esImg, _esColor, esRef) : esImg, esMeta, crown, DIR, 0, 1, _hf);
  /* v2.3.2361: eyewear -- after the hair (frames sit in front of a fringe) and
     before the hat (a brim crosses the top of the frames), the same order the
     world renderer builds its sprites in.  Plain placeTrait: no recolour, no
     hair-dependent fit, and it draws on facings its meta has an anchor for
     (a pair that ships no north frame is simply skipped from behind).
     v2.3.2424: no longer "no recolour" -- the same recolorHairToCanvas pass
     the hat gets below.  Without this the swatch row lights up and the figure
     it is drawn beside does not change, which is the exact failure the part
     label was added to avoid: a control that says what it paints and then
     paints nothing. */
  if (ewImg && ewMeta) placeTrait(ctx, isPaintedItem(eyewear) ? shadePaintedItem(ewImg, eyewear, eyewearColor) : eyewearColor ? recolorHairToCanvas(ewImg, eyewearColor, ewRef) : ewImg, ewMeta, crown, DIR, 0, 1, _hf);   /* v2.3.7165: _hf */
  if (!_underHair) drawHat();
  /* v2.3.1934: the beard goes on LAST for draping headwear.  Deliberately
     after the hair-clip block as well, so the beard is not clipped to the
     hat's silhouette the way hair is -- it is in front of the hat, not under
     it, which is the whole point. */
  if (_beardOverHat) drawBeard();
  if (shieldOverBody) drawSlungShield();
  ctx.restore();
  /* Immediate first-paint on a freshly mounted empty canvas (e.g. unfolding the
     middle panel or returning from an item card) so the player never stares at
     an empty spotlight while multi-frame daylight shading finishes. */
  if (!canvas.__btPainted && canvas.__pseq === seq) {
    canvas.width = FRAME * S; canvas.height = FRAME * S;
    const preCtx = canvas.getContext('2d');
    if (preCtx) preCtx.drawImage(work, 0, 0);
    try { canvas.__btPainted = true; } catch (e) { /* ignore */ }
  }
  /* ═══ v2.3.6967: THE FIGURE LIT AS THE BRO IS IN THE WORLD BY DAY (card LIT, PR 8) ═══
     The owner, 2026-12-02: "the lit effect also needs to apply to the
     portraits".  Here, once, on the finished figure: every caller (the head
     beside the bars, the Bro button, the Bro window, the creator, the inspect
     card, the friends, the ranks) gets it.  litPortrait.js: the world's sun
     and bands (litShape.js, imported), the bake's shape for a character made
     from this figure's own silhouette.  Three steps, each a piece of the
     slicing above (in play a frame is let in between).  `?lit=0` /
     `?litportrait=0`: not a pixel read or written, today's picture exactly. */
  if (litPortraitOn()) {
    const _W = work.width, _H = work.height, _ms = {};
    let _t = 0;
    const _go = async (k) => { if (!(await _turn())) return false; _t = performance.now(); return true; };
    const _done = (k) => { const d = performance.now() - _t; if (!(_ms[k] >= d)) _ms[k] = d; };   /* a step's longest piece */
    if (!(await _go('get'))) return;
    let _img = null;
    try { _img = ctx.getImageData(0, 0, _W, _H); } catch (e) { _img = null; }   /* a tainted canvas: flat */
    _done('get');
    if (_img) {
      /* the read and the write a band of rows a piece (a 256 portrait in one, the Bro window's 3x figure in nine) */
      const _rows = portraitBandRows(_W);
      const _grid = portraitGridStart(_W, _H, _artPx);
      for (let _y = 0; _y < _H; _y += _rows) {
        if (!(await _go('grid'))) return;
        portraitGridRows(_grid, _img.data, _W, _y, Math.min(_H, _y + _rows));
        _done('grid');
      }
      portraitGridEnd(_grid);
      if (!(await _go('shape'))) return;
      const _ls = {};
      const _k = portraitBands(_grid, _ls);
      _done('shape');
      _ls.px = 0;
      for (let _y = 0; _y < _H; _y += _rows) {
        if (!(await _go('apply'))) return;
        _ls.px += portraitApply(_img.data, _W, _H, _grid, _k, _y, Math.min(_H, _y + _rows));
        _done('apply');
      }
      if (!(await _go('put'))) return;
      ctx.putImageData(_img, 0, 0);
      _done('put');
      notePortraitLit(_ms, { w: _W, h: _H, artPx: +_artPx.toFixed(3), ..._ls }, _gentle);
    } else notePortraitFlat();
  }
  _piece();   /* v2.3.5042: the last piece, for __btPortraitTurns */
  if (canvas.__pseq !== seq) return;   /* a newer draw superseded this one */
  /* v2.3.1580: blit 1:1 -- `work` is already FRAME*S, so this adds no
     further resample.  At S=1 (every caller except the login preview) the
     canvas is still exactly 256 and this line is unchanged. */
  canvas.width = FRAME * S; canvas.height = FRAME * S;
  canvas.getContext('2d').drawImage(work, 0, 0);
  try { canvas.__btPainted = true; canvas.__btFigure = _figure; canvas.__btWeaponPlace = _weaponPlace; } catch (e) { /* ignore */ }   /* v2.3.2986 */
  _portraitStats.figure = { newBro: _nb, dir: DIR, mirror: !!_mirror, figure: _figure, fist: _fistPx,
    gear: { shirt: !!(shirtImg && wantShirt), legs: !!(legsImg && _wornLegs), chest: !!(chestImg && _wornChest), arms: !!(armsImg && chestImg), his: !!_nb } };   /* v2.3.7165: + his arms */   /* v2.3.7165: QA, the last figure drawn (__btPortraitFigure); + his pieces drawn */
  } finally {
    /* v2.3.7185: release transient portrait composite canvas (up to 768x768 = 2.25 MB) immediately */
    try { work.width = 0; work.height = 0; } catch (e) { /* gone */ }
  }
}

/** v2.3.715: fire-and-forget warm of every preview angle's sprites for the
 *  current selections, so the login rotate buttons / drag-to-rotate never
 *  wait on the network.  The promise caches above make the subsequent draws
 *  hit memory; expected misses (e.g. hairmask 404s) are harmless. */
export function prewarmPortraitDirs(opts) {
  const { hair: _hairWorn, facialHair, headwear: _hatWorn, eyewear: _ewWorn, eyeStyle, species } = opts || {};   /* v2.3.2361: + eyewear; v2.3.2643: + eyeStyle; v2.3.2682: + species */
  const _nb = newBroPortrait(opts);   /* v2.3.7165: ?newbro=1, his standing: what the draw loads, and only that */
  const hair = paintedTraitId('hair', _hairWorn, _nb);
  const headwear = paintedTraitId('headwear', _hatWorn, _nb);
  const eyewear = paintedTraitId('eyewear', _ewWorn, _nb);
  if (species && species !== 'none') loadSpeciesArt(species);   /* v2.3.2682: every facing's art in one go */
  /* v2.3.2516: the cape too.  ANIMATION PRELOADING IS LAW (CLAUDE.md): a cape
     that fetched on the first rotate would pop in over a figure the player is
     already looking at, which is the first-use hitch the law exists to stop.
     Same opts-or-store rule the draw uses. */
  const _cape = (opts && opts.cape !== undefined) ? opts.cape : getCape();
  loadBodyTops();
  for (const DIR of ['east', 'north', 'south', 'northeast', 'southwest']) {
    (_nb ? _newBroBody(DIR, opts && opts.skin, opts && opts.pants, opts && opts.shoes) : loadImage(`/sprites/player/stand-${DIR}.png?v=${SPRITE_VERSION}`)).catch(() => {});   /* v2.3.7165: in the look */
    if (_cape && _cape !== 'none') {
      loadImage(assetUrl(`/sprites/traits/cape/${_cape}/${DIR}.png`)).catch(() => {});
      if (CAPE_SPLIT_DIRS.includes(DIR)) {
        loadImage(assetUrl(`/sprites/traits/cape/${_cape}/hood/${DIR}.png`)).catch(() => {});
        loadImage(assetUrl(`/sprites/traits/cape/${_cape}/hood/hairmask-${DIR}.png`)).catch(() => {});
      }
    }
    if (hair && hair !== 'none') loadTraitBest('hair', hair, DIR);
    if (facialHair && facialHair !== 'none') loadTraitBest('facialhair', newBroBeard(facialHair, _nb), DIR);   /* v2.3.7165: his beard, on him */
    if (eyewear && eyewear !== 'none') loadTraitBest('eyewear', eyewear, DIR);   /* v2.3.2361 */
    if (eyeStyle && eyeStyle !== 'none') loadTraitBest('eyestyle', paintedTraitId('eyestyle', eyeStyle, _nb), DIR);   /* v2.3.2643 */
    if (headwear && headwear !== 'none') {
      loadTraitBest('headwear', headwear, DIR);
      if (hairMaskApplies(headwear, DIR)) loadImage(assetUrl(`/sprites/traits/headwear/${headwear}/hairmask/${DIR}.png`)).catch(() => {});
    }
  }
}

/* v2.3.6967: QA only (mp-litportrait, the owner's picture): one look's
   portrait drawn flat and lit, the same instant -> { flat, lit } data URLs
   (`headshot` the HUD's crop; else the whole figure).  The page's own choice
   is put back after. */
if (typeof window !== 'undefined') {
  window.__btLitPortraitAB = async (opts, headshot = true) => {
    try {
      litPortraitForce(false);
      const flat = await portraitDataUrl(opts, headshot);
      litPortraitForce(true);
      const lit = await portraitDataUrl(opts, headshot);
      return { flat, lit };
    } finally { litPortraitForce(null); }
  };
}

/* Head-and-shoulders crop box (in the zoomed 256 output) for the profile
   picture -- centered on the face, tall enough to clear a top-hat. */
const HEAD_CROP = { x: 80, y: 16, s: 96 };

/** Convenience: render a portrait to a fresh canvas and return its PNG data
 *  URL.  `headshot` returns a square head-and-shoulders crop (for the
 *  top-right profile picture); otherwise the full figure.  Returns '' on
 *  failure. */
/* ═══ v2.3.6959: THE HEAD, CLEAN (card OG part 38; `?crisphead=0` the 96 px picture) ═══
   The owner, 19:27 UTC 2026-12-02: "keep everything the size it was (including the bro hair layered on top) but
   process it to make the lines look cleaner. The only re[a]son I wanted it smaller is because it looked like low
   definition quality of the bro portrait".  The cause: the headshot was a 96 px crop of a 256 composite drawn
   with smoothing, and the HUD shows it 88-163 CSS px wide, so 265-490 DEVICE px on a 3x iPhone: the browser
   stretched it 2.8-5x, smoothly.  Now the composite is made at 3x (drawCharacterPortrait's `scale`, which the
   login preview has used since v2.3.1580) with every piece drawn nearest (`crisp`), and the crop is 288 px:
   about the device pixels the HUD shows at 390-430 wide, so the last stretch is small and the HUD draws it
   pixelated (HudFrame.jsx).  The picture is ONE data URL in portraitStore (288 x 288, about 0.33 MB decoded);
   the two 768 px canvases it is made on are let go before it returns. */
export { CRISP_HEAD_SCALE, crispHeadOn } from '../game/crispHead.js';   /* its switch and size, alone (the HUD reads them) */
/* QA (mp-hudframe): the crisp heads made, the last one's side, its URL's length and the crop's and the PNG's ms
   (one synchronous piece: held to the page's 12 ms); kept in _portraitStats (crispMade, crispLast) */
try { if (typeof window !== 'undefined') window.__btCrispHead = () => ({ on: crispHeadOn(), made: _portraitStats.crispMade, last: _portraitStats.crispLast && { ..._portraitStats.crispLast } }); } catch (e) { /* QA only */ }

export async function portraitDataUrl(opts, headshot, crispScale, localHead) {
  /* ═══ v2.3.3999: A HEADSHOT IS A HEMI BRO ═══
     The owner: "For profile picture art I want it in the style of the
     original hemi bro NFT's as much as possible with the custom stuff added
     on to it."  Every headshot -- yours (BottomDashboard writes it into
     portraitStore) and every other player's (portraitOptsFromPeer's callers)
     -- is the collection's 32 x 32 bust of the look (hemiBust.js;
     docs/specs/hemi-portrait.md).  '' (`?hemiface=0`, the monkey, a failure)
     falls through to the game's own headshot below, as before. */
  if (headshot) {
    // Classic shows the original standing sprite. New items without a bust
    // layer also use the game's own headshot, preserving the complete look.
    const useFigure = !!localHead || !newBroPortrait(opts) || paintedFaces.eyestyle.includes(opts?.eyeStyle)
      || paintedFaces.facialhair.includes(opts?.facialHair) || shirtStyle(opts?.shirt)
      || isPaintedItem(opts?.hair) || isPaintedItem(opts?.headwear) || isPaintedItem(opts?.eyewear);
    const hemi = useFigure ? '' : await hemiBustUrl(opts);
    if (hemi) return hemi;
  }
  let cv = null, out = null;
  try {
    cv = document.createElement('canvas');
    // v2.3.7534: the confirmed local starter shares this temporary headshot
    // surface and its finally cleanup. Failed reads use the usual bust.
    if (headshot && localHead) {
      const url = await localHead(cv).catch(() => null);
      return url || portraitDataUrl(opts, headshot, crispScale);
    }
    /* ═══ v2.3.1953: A HEADSHOT HAS NO SILHOUETTE ═══
       Build is a whole-figure property: a 13% taller bro reads as tall because
       you can see how much of him there is.  Crop to head-and-shoulders and
       that context is gone — the same stretch just reads as a long face.  The
       crop is also stated in RAW PIXELS (HEAD_CROP), and a tall figure's crown
       lands ABOVE its top edge, so the profile picture would be scalped.
       So every headshot renders at the default build.  All three callers of
       this path are headshots (profile picture, inspect card, friend tiles);
       the full-figure previews go through drawCharacterPortrait directly and
       DO carry the build. */
    /* v2.3.6959: a crisp head (crispScale 2-3): the composite at that scale, nearest, the crop scaled with it */
    const C = headshot && crispScale > 1 ? Math.min(3, Math.round(crispScale)) : 1;
    await drawCharacterPortrait(cv, headshot
      ? { ...(opts || {}), buildHeight: DEFAULT_HEIGHT, buildFrame: DEFAULT_FRAME, buildFit: false, ...(C > 1 ? { scale: C, crisp: true } : null) }
      : opts);
    if (!headshot) return cv.toDataURL('image/png');
    const _t0 = performance.now();
    out = document.createElement('canvas');
    out.width = HEAD_CROP.s * C; out.height = HEAD_CROP.s * C;
    const octx = out.getContext('2d');
    if (C > 1) octx.imageSmoothingEnabled = false;   /* a 1:1 copy: nothing to smooth */
    octx.drawImage(cv, HEAD_CROP.x * C, HEAD_CROP.y * C, HEAD_CROP.s * C, HEAD_CROP.s * C, 0, 0, HEAD_CROP.s * C, HEAD_CROP.s * C);
    const url = out.toDataURL('image/png');
    if (C > 1) {
      _portraitStats.crispMade++; _portraitStats.crispLast = { px: HEAD_CROP.s * C, chars: url.length, encodeMs: +(performance.now() - _t0).toFixed(2) };
    }
    return url;
  } catch (e) {
    return '';
  } finally {
    /* v2.3.7185: release temporary portrait canvases at every scale (C===1 and C>1) once encoded */
    try { if (cv) cv.width = cv.height = 0; if (out) out.width = out.height = 0; } catch (e) { /* the GC's */ }
  }
}

/* ═══ v2.3.2193: ONE RECIPE FOR "SOMEBODY ELSE'S PORTRAIT" ═══
 * Turns the long-named cosmetic set the renderer reads off a peer
 * (peerCosmeticsFromWire) into portraitDataUrl's options: colour IDS become
 * colour TARGETS, and every field is passed EXPLICITLY rather than left to
 * default to this device's own — a portrait of another character that quietly
 * inherits your eyes, your tattoo or your shirt print is not a portrait of
 * them.
 *
 * Extracted from InspectPlayerPanel, which had been the only caller since
 * v2.3.1235.  The character picker needs the identical mapping, and a second
 * hand-written copy is the shape this repo has already paid for twice — a
 * cosmetic key added to one list and not the other, and the feature silently
 * not appearing (v2.3.1939, v2.3.2148).  Add a key here and both get it.
 *
 * SOUTH-FACING FIELDS: the shirt's FRONT design and the face tattoo, because
 * every caller draws the character facing the camera.
 */
export function portraitOptsFromPeer(o) {
  const c = o || {};
  return {
    skin: c.skin,
    pants: c.pants,
    shoes: c.shoes,
    hair: c.hair,
    hairColor: hairColorTarget(c.hairColor),
    facialHair: c.facialhair,
    facialHairColor: facialHairColorTarget(c.facialHairColor),
    headwear: c.headwear,
    hatColor: hatColorTarget(c.hatColor, c.headwear),          /* v2.3.1927 */
    eyewear: c.eyewear,                                        /* v2.3.2361 */
    eyewearColor: eyewearColorTarget(c.eyewearColor, c.eyewear),   /* v2.3.2424 */
    eyeStyle: c.eyeStyle,                                      /* v2.3.2643 */
    species: c.species,                                        /* v2.3.2682 */
    shirt: c.shirt,
    shirtColor: shirtColorTarget(c.shirtColor),
    eyeColor: c.eyeColor,                                      /* v2.3.1930 */
    cape: c.cape || 'none',                                    /* v2.3.2516 */
    shirtArt: c.shirtArtFront || null,                         /* v2.3.1939 */
    pantsArt: c.pantsArt || null,                              /* v2.3.1940 */
    tattooArt: c.tattooArt || null,                            /* v2.3.1940 */
    /* ═══ v2.3.2690: THE FACE AND ARM TATTOOS, EXPLICITLY ═══
       Owner: "every saved character has same face tattoo as one."  These two
       were missing from this list since v2.3.1949 added the canvases, and
       drawCharacterPortrait reads an ABSENT drawing as "this device's own"
       (its caller contract) -- so every portrait of somebody else wore
       whatever face and arm tattoo THIS device held: all ten rows of the
       character picker alike, and the inspect card, the trade window, Ace's
       table and the profile icon with them.  Null, not undefined, when the
       character has none: null means "no drawing", undefined means "mine". */
    faceTattooArt: c.faceTattooArt || null,
    armTattooArt: c.armTattooArt || null,
    shirtPattern: c.shirtPattern || '',                        /* v2.3.1941 */
    pantsPattern: c.pantsPattern || '',
    shoesPattern: c.shoesPattern || '',
  };
}

/** Is there enough here to draw anybody?  A tick-created placeholder peer, and
 *  a roster row whose worker never returned a look, both carry all-nulls —
 *  drawing those produces a default body wearing nothing, which reads as the
 *  wrong character rather than as no character.  Callers fall back to their
 *  own placeholder on false. */
export function portraitHasSubject(o) {
  const c = o || {};
  return !!(c.skin || c.hair || c.shirt || c.headwear || c.facialhair || c.pants);
}

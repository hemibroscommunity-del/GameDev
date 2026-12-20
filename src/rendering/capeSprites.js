/* ═══ THE CAPE, AS FIVE STILLS (v2.3.2023) ═══
 *
 * Owner's contest prize: a cosmetic cape, awarded by a ticket.
 *
 * WHY THIS IS NOT A GEAR SHEET.  A garment that deforms with the body — the
 * t-shirt — is 41 sheets and 512 frames, and nothing generates that
 * coherently (docs/specs/cape-and-contest.md, and TRAPS §30 for the last
 * attempt to fix ONE arm of it by rule).  A cape is five stills, one per base
 * facing, exactly like headwear.  It does not flap.  That trade is made
 * deliberately.
 *
 * WHY THERE IS NO ANCHOR MATHS HERE.  tools/import_cape_green.py registers
 * every frame against the real `stand-<dir>.png` body and writes it into a
 * FULL 256 frame at the fitted position.  So the cape's transform is the
 * BODY SPRITE'S transform — the same thing _placeGear does for a full-frame
 * armour piece — and the mirror comes free, because the body's own scale.x
 * already carries its sign for W / NW / SE.  A cape that needed a crown anchor
 * would be a hat.
 *
 * PRELOADING IS LAW (CLAUDE.md).  These are GLOBAL (a cape is not zone
 * scoped), so preloadWorldAnimations() awaits them and nothing loads on first
 * sighting.
 */
import { Assets, Texture } from 'pixi.js';
import { loadCroppedStrip } from './gearSheets.js';
import { loadSetLater } from './loadSetLater.js';   /* v2.3.4452: a cape that failed once is asked for again */
import { registerLookSheets, lookHas, getLookPartFrame, lookLitDrawing } from './lookPalette.js';   /* v2.3.7122 (card LIT, PR 21): the cape lit on a phone */
import { litDeskTagCape } from './litDesk.js';   /* v2.3.7122: and on a computer */
import { sw } from '../game/switches.js';
import { assetUrl } from '../game/assetUrl.js';   /* v2.3.6745: each cape still at its file's version (card KEEP part 6) */

/* The five the art ships; west / northwest / southeast are the same textures
   drawn mirrored, which is the body's own rule (resolveDirection,
   playerSprites.js).  Kept here as data rather than an if-chain so a caller
   cannot invent a sixth. */
const BASE_DIR = {
  south: 'south', southwest: 'southwest', east: 'east',
  northeast: 'northeast', north: 'north',
  west: 'east', northwest: 'northeast', southeast: 'southwest',
};

export const CAPE_IDS = ['crimson'];

const _tex = Object.create(null);      /* `${id}|${baseDir}` -> Texture */
const _hood = Object.create(null);     /* `${id}|${baseDir}` -> Texture (hood only) */
const _hoodMask = Object.create(null); /* `${id}|${baseDir}` -> Texture (hood silhouette, opening filled) */
/* v2.3.4452: one loadSetLater per list of capes preloaded (one today) */
const _sets = new Map();
const _got = Object.create(null);

/* v2.3.2186: the facings that HAVE a hood cut, i.e. the ones where the cape is
   split across the body. north/northeast are the back view -- there the cape is
   between the viewer and the character and correctly covers them, so they stay
   a single in-front sprite and get no hood frame. See tools/cape/split-cape-hood.py. */
const SPLIT_DIRS = ['south', 'southwest', 'east'];

export function capeBaseDir(dir) { return BASE_DIR[dir] || 'south'; }

/* ═══ v2.3.4452: A CAPE THAT FAILED ONCE IS ASKED FOR AGAIN ═══
   Each still was one Assets.load behind a latch kept after a failure: one
   failed or stalled request and that facing of the cape (or its hood, or the
   hood's hair clip) was missing for the visit (state-machine sweep VC-1,
   R8-5).  Now the stills are a loadSetLater set: a time limit, then
   retryLooks.js's rounds (5 s, 10, 20, 40, every minute, ten at most), asked
   only while a cape is drawn (the getters below), each round past the cache.
   The loading screen still waits for every first load and never past its
   failure.  `?caperetry=0` (or `?retrylooks=0`) is the game as it was. */
function _ensureCapes() { for (const set of _sets.values()) set.ensure(); }

/* ═══ v2.3.7122: THE CAPE AND ITS HOOD, LIT (card LIT, PR 21) ═══
   The owner, 2026-12-02: "let me know when your charger should be working in
   lit 2d and when the whole lit 2d thing is finished".  The cape was the
   last worn piece drawn flat (LIT-15.md part 19's list, item 2): its stills
   are plain full-colour pictures, drawn by Pixi's own program on a phone and
   never told a sheet on a computer, so the light reached neither.
   The set 'cape' (lookSets/cape.js, tools/art/role-bake.mjs --set cape) keeps
   every still as colour numbers, cut to its art, a sheet a still, its shape
   baked under it (tools/art/shape-bake.mjs):
     - a phone: while the LIT look program draws (lookLitDrawing, latched),
       the getters below hand out the still from the numbers AS DRAWN, on the
       'gear' key's row of no colours (the head pieces' row: headLook.js
       headLookAsDrawn; no row more), so the look program draws it and lights
       it.  The set is loaded only there (registerLookSheets litOnly: a
       computer, a software chip, `?lit=0` never fetch it), behind the loading
       screen with the other look sets.  A sheet not in, or no row free: the
       picture, as before (never a blank).  Not the p256 twin sitting 20
       turned down (p256.js CAPE_HOOD's note: a twin is drawn by a read that
       blends four texels): the look program reads the numbers as it reads
       the body under them.
     - a computer: each still's picture is told its sheet once, as it loads
       (_tookCape, litDeskTagCape), as the shield's views are (LIT 19).
   The hood's hair mask is unchanged (a mask is sampled, never lit).
   `?litcape=0`: both halves off, the pictures flat as before, the set never
   loaded; `?lit=0`: all flat. */
const LIT_SET = 'cape';
const _litOn = !sw('litcape');
if (_litOn) registerLookSheets(LIT_SET, '/sprites/look/cape/roles.json', { litOnly: true });
const AS_DRAWN = Object.freeze({ key: 'gear', asDrawn: true });   /* the head pieces' row of no colours */
const NO_ENTRIES = Object.freeze([]);
const _litStats = { asked: 0, served: 0, fellBack: 0 };
function _litTex(id, base, hood) {
  if (!_litOn || !lookLitDrawing()) return null;
  const sheet = id + (hood ? '-hood-' : '-') + base;
  if (!lookHas(LIT_SET, sheet)) return null;
  _litStats.asked++;
  /* asked each time it is drawn: what keeps its row and frame alive (lookPalette.js sweep) */
  const t = getLookPartFrame(LIT_SET, sheet, 0, NO_ENTRIES, AS_DRAWN);
  if (!t) { _litStats.fellBack++; return null; }
  _litStats.served++;
  return t;
}

/** The texture for this cape and facing, or null if it is not resident yet.
 *  Never kicks a first load: an unawaited Assets.load on first sighting is the
 *  hitch the preloading law exists to prevent (a failed preload's later
 *  round is the retry rule, docs/specs/retry-looks.md). */
export function getCapeTexture(id, dir) {
  if (!id || id === 'none') return null;
  _ensureCapes();
  const base = capeBaseDir(dir);
  return _litTex(id, base, false) || _tex[`${id}|${base}`] || null;   /* v2.3.7122: lit, from the numbers, or the picture */
}

/** The HOOD-ONLY texture: the cape above its clasp, drawn IN FRONT of the body
 *  while getCapeTexture's full frame draws BEHIND it, so the torso occludes the
 *  panels instead of the panels covering the torso (v2.3.2186).
 *  null for north/northeast BY DESIGN — the caller reads that as "this facing
 *  is not split", not as "the art failed to load". */
export function getCapeHoodTexture(id, dir) {
  if (!id || id === 'none') return null;
  const base = capeBaseDir(dir);
  /* v2.3.7122: lit only where a hood is cut (the set has no north hood: null, by design, as before) */
  return (SPLIT_DIRS.includes(base) && _litTex(id, base, true)) || _hood[`${id}|${base}`] || null;
}

/** The hood's SILHOUETTE with its face opening filled — the shape hair is
 *  clipped to so it cannot poke out past the hood (v2.3.2186). Hair already
 *  draws under the hood, so z-order was never the problem: what shows is hair
 *  reaching beyond the hood's outline, and only a clip removes that. */
export function getCapeHoodMaskTexture(id, dir) {
  if (!id || id === 'none') return null;
  return _hoodMask[`${id}|${capeBaseDir(dir)}`] || null;
}

/* where each kind of still goes once it is in (`kind` is the key's third part) */
function _tookCape(k, t) {
  /* Pixel art: never let the GPU smooth these. */
  try { t.source.scaleMode = 'nearest'; } catch (e) { /* older pixi shape */ }
  const [id, d, kind] = k.split('|');
  const into = kind === 'hood' ? _hood : kind === 'hoodmask' ? _hoodMask : _tex;
  /* v2.3.7122 (card LIT, PR 21): a computer's lit form finds each still's
     shape in the set 'cape' (the mask is sampled, never told) */
  into[`${id}|${d}`] = kind === 'hoodmask' ? t : litDeskTagCape(t, id + (kind === 'hood' ? '-hood-' : '-') + d);
}

/** Load every frame of every cape.  Awaited by preloadWorldAnimations(). */
export async function preloadCapes(ids = CAPE_IDS) {
  const sk = ids.join(',');
  let set = _sets.get(sk);
  if (!set) {
    const files = Object.create(null);
    /* v2.3.6745 (card KEEP part 6): every still asks through assetUrl, at its own file's version
       (it asked bare: the census's `cape` row), so /sprites/traits/cape/ is kept a year */
    for (const id of ids) {
      for (const d of ['south', 'southwest', 'east', 'northeast', 'north']) files[`${id}|${d}`] = assetUrl(`/sprites/traits/cape/${id}/${d}.png`);
      /* PRELOADING IS LAW (CLAUDE.md): the hood halves go up with the capes,
         in the same awaited pass. A hood that loaded on first sighting would
         pop in over a character already wearing the back half. */
      for (const d of SPLIT_DIRS) {
        files[`${id}|${d}|hood`] = assetUrl(`/sprites/traits/cape/${id}/hood/${d}.png`);
        files[`${id}|${d}|hoodmask`] = assetUrl(`/sprites/traits/cape/${id}/hood/hairmask-${d}.png`);
      }
    }
    // Keep the full orig box for the crown anchor, but only store the
    // visible garment. Hair masks still use their own sampled texture.
    set = loadSetLater({ files, into: _got,
      load: (u) => u.includes('/hairmask-') ? Assets.load(u)
        : loadCroppedStrip(u, 1, { timeoutMs: 15000 }).then(([t]) => t),
      unload: (u) => u.includes('/hairmask-') && Assets.unload(u),
      took: _tookCape, switchName: 'caperetry' });
    _sets.set(sk, set);
  }
  await set.start();
  return Object.keys(_tex).length;
}

/** v2.3.7122 (card LIT, PR 21): a cape still's WHOLE frame, its 256 box --
 *  orig, never frame: a lit still from the colour numbers (_litTex) is cut to
 *  its art, so its frame is the art's box and its orig the 256 it was fitted
 *  in; a picture's are the same (entityRenderer.js _placeCape, a stand-in's). */
export function capeFrameW(tex) { return (tex && tex.orig && tex.orig.width) || 0; }
export function capeFrameH(tex) { return (tex && tex.orig && tex.orig.height) || 0; }

/** v2.3.7122: the lit cape's asks (the probe, mp-litlook cape). */
export function capeLitStats() { return { litOn: _litOn, litDrawing: lookLitDrawing(), ..._litStats }; }

/* QA probe, house style (mp-litlook cape) */
if (typeof window !== 'undefined') window.__btCapeLit = capeLitStats;

/** For tests and the preload report. */
export function capeFramesResident() { return Object.keys(_tex).length; }
export function capeHoodFramesResident() { return Object.keys(_hood).length; }
export function capeHoodMasksResident() { return Object.keys(_hoodMask).length; }
export { Texture };

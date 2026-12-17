/* ═══ v2.3.2682: SPECIES ART — load once, build one recoloured copy per skin ═══
 *
 * What the renderer contract in docs/specs/SPECIES-PLAN.md (Stage 2d) asks for,
 * in one place so the world renderer and the portrait cannot disagree:
 *
 *   public/sprites/traits/species/<id>/
 *     meta.json                 anchors / crownNudge / scaleByPose (poseFit) /
 *                               frameOverlays / fur -- tools/species_frames.py
 *     <dir>.png                 the piece, one per facing, placed by _placeTrait
 *     <dir>.fur.png             its fur patches as BARE SKIN (SW, NE only)
 *     frames/<pose>-<dir>.png   per-frame overlays, side by side, drawn in body
 *                               space instead of the piece on those frames
 *     frames/<pose>-<dir>.fur.png   their fur, same rects
 *
 * A BUILD is the piece for one skin: every image with its fur twin recoloured
 * by playerSkins' own retintSkinPixels (the maths the body gets) and drawn over
 * it.  The muzzle and ears are never touched, so they keep the art's tan on
 * every skin (owner, v2.3.2681).  Builds are cached per skin TARGET (two skin
 * ids with one target share a build) and capped, like every recolour cache.
 *
 * PRELOADING IS LAW (CLAUDE.md).  preloadSpeciesArt() loads every image of
 * every species during the loading screen; building a skin's copy afterwards is
 * a canvas pass over images already in memory, not a network load.
 */
import { Cache, Texture, Rectangle } from 'pixi.js';
import { releaseCanvasSource } from '../releaseCanvasTexture.js';   /* v2.3.3074 */
import { keepAsImage } from '../keepAsImage.js';   /* v2.3.3606 */
import { skinTarget, retintSkinPixels, poseSkinTarget } from '../playerSkins.js';   /* v2.3.2861: + poseSkinTarget */
import { SPECIES_CATALOG } from './speciesCatalog.js';
import { sw } from '../../game/switches.js';
import { assetUrl } from '../../game/assetUrl.js';   /* v2.3.6745: each species file at its file's version (card KEEP part 6) */   /* v2.3.5316: the page's one reader (card T) */
import { newBroPose } from '../newBro.js';   /* v2.3.7165: ?newbro=1, the new bro's run and standing (card ART) */
import { registerLookSheets, lookManifest, lookHas, getLookPartFrames, lookLitDrawing } from '../lookPalette.js';   /* v2.3.6972 */
import { litDeskTagSpecies } from '../litDesk.js';   /* v2.3.6974 (card LIT, PR 15): a computer's face piece lit */

/* This folder's own cache-buster -- bump it when the species art changes.
   Not the shared TRAIT_VER: that one moves for sweeps of the other trait art.
   v2.3.3590: bumped for the alien's frames, re-baked with the covers that
   paint the bro's own eyes out under the collection's Alien Eyes (tools/
   species_alien.py), and its meta.json and thumbs with them. */
/* v2.3.3603: the east ear's outline one pixel (tools/thin_alien_east.py).
   v2.3.6745 (card KEEP part 6): SPECIES_ART_VER ('2.3.3603') went: every species file asks through
   assetUrl (_url below), at its own file's version, so a re-baked frame or meta.json is a new address
   by itself, and nothing is bumped by hand. */
const DIRS = ['south', 'southwest', 'east', 'northeast', 'north'];

const _art = Object.create(null);      /* id -> Promise<art|null>; rule 4: keyed by an id off a saved look */
const _artReady = Object.create(null); /* id -> art (once loaded) */
const _builds = Object.create(null);   /* id|target -> build */
const _canvases = Object.create(null); /* id|target -> { dir: canvas } for the portrait */
const _speciesStats = { built: 0 };   /* v2.3.4871: QA (window.__btSpeciesArt) */

function _url(id, path, round) { const u = assetUrl(`/sprites/traits/species/${id}/${path}`); return round ? u + (u.indexOf('?') >= 0 ? '&' : '?') + `g=${round}` : u; }   /* v2.3.3870: + the later round's bust */

/* ═══ v2.3.3870: A PICTURE GIVEN UP ON IS ASKED FOR AGAIN, LATER ═══
   The owner, 2026-10-29, on a computer: "west and southwest monkey face
   disappeared" -- the muzzle gone in a facing, then in others, back "if the
   game reloaded".  _loadImg's two retries (1.5 s, 5 s) were the end of it: a
   picture still failing was null for the visit, and that facing's piece hid
   until a reload (v2.3.3689's note below: "that facing hides").  The head
   pieces have been tried again later since v2.3.3606 (entityRenderer
   _traitGaveUp); the species never was.  Now a picture given up on is
   remembered, and while the species is drawn (getSpeciesBuild, every frame)
   it is asked for again: 5 s after, then 10, 20, 40 and every minute (the
   head pieces' times), each round its own `&g=` bust.  When it comes, the
   species' builds are made again with it.  Ten rounds at most.  mp-speciesgc
   fails the files for a while and checks they come back; `?traitretry=0` (the
   head pieces' switch) or `?retrylooks=0` (the one every loader that asks
   again shares, docs/specs/retry-looks.md) is the game as it was. */
const SPECIES_RETRY_LATER_MS = [5000, 10000, 20000, 40000, 60000];
const SPECIES_RETRY_ROUNDS = 10;
let _retryOn = true;
if (sw('traitretry')) _retryOn = false;
function _gaveUp(art) {
  if (!_retryOn || !art.missing.length || (art.rounds || 0) >= SPECIES_RETRY_ROUNDS) return;
  art.retryAt = Date.now() + SPECIES_RETRY_LATER_MS[Math.min(art.rounds || 0, SPECIES_RETRY_LATER_MS.length - 1)];
}
/* another round for the pictures given up on, once its time has come */
function _retryMissing(art) {
  if (!art.retryAt || Date.now() < art.retryAt) return;
  art.retryAt = 0;
  art.rounds = (art.rounds || 0) + 1;
  const round = art.rounds;
  const want = art.missing;
  art.missing = [];
  Promise.all(want.map((m) => _loadImg(_url(art.id, m.path, round)).then((im) => {
    if (im) art[m.into][m.key] = im;
    else art.missing.push(m);
    return !!im;
  }))).then((got) => {
    if (got.some(Boolean)) _dropBuilds(art.id);   /* made again, with the pictures that came */
    _gaveUp(art);
  });
}

function _loadImg(url, attempt = 0) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => {
      /* the v2.3.1305 bounded retry: one flaked request must not leave a
         facing missing for the whole session */
      if (attempt < 2) setTimeout(() => _loadImg(url, attempt + 1).then(res), [1500, 5000][attempt]);
      else res(null);
    };
    im.src = url + (attempt ? `&r=${attempt}` : '');
  });
}

/** Load every image a species needs.  Resolves to the art, or null for 'none'
 *  / an unknown id / a meta that would not load. */
export function loadSpeciesArt(id) {
  if (!id || id === 'none' || !SPECIES_CATALOG.some((e) => e.id === id)) return Promise.resolve(null);
  if (_art[id]) return _art[id];
  _art[id] = fetch(_url(id, 'meta.json'))
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((meta) => {
      if (!meta) { delete _art[id]; return null; }
      const fur = meta.fur || {};
      const jobs = [];
      const art = { id, meta, base: {}, baseFur: {}, strips: {}, stripFur: {}, missing: [], retryAt: 0, rounds: 0 };
      /* v2.3.3870: a picture that did not come is remembered for a later round */
      const one = (path, into, key) => _loadImg(_url(id, path)).then((im) => {
        art[into][key] = im;
        if (!im) art.missing.push({ path, into, key });
      });
      for (const d of DIRS) {
        if (!meta.anchors || !meta.anchors[d]) continue;
        jobs.push(one(`${d}.png`, 'base', d));
      }
      for (const d of (fur.base || [])) jobs.push(one(`${d}.fur.png`, 'baseFur', d));
      /* v2.3.7165: ?newbro=1 -- a frame overlay of today's run is never drawn on his (entityRenderer _placeSpecies), so never loaded */
      for (const k of Object.keys(meta.frameOverlays || {})) if (!newBroPose(k.split('-')[0])) jobs.push(one(`frames/${k}.png`, 'strips', k));
      for (const k of (fur.frames || [])) if (!newBroPose(k.split('-')[0])) jobs.push(one(`frames/${k}.fur.png`, 'stripFur', k));
      return Promise.all(jobs).then(() => { _artReady[id] = art; _gaveUp(art); return art; });
    });
  return _art[id];
}

/** Preload manifest entry: every species' art, on the loading screen. */
export function preloadSpeciesArt() {
  return Promise.all(SPECIES_CATALOG.filter((e) => e.id !== 'none').map((e) => loadSpeciesArt(e.id)));
}

/* The piece plus its recoloured fur, as a canvas. */
function _compose(img, furImg, target) {
  if (!img) return null;
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth || img.width;
  cv.height = img.naturalHeight || img.height;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  if (furImg) {
    const fc = document.createElement('canvas');
    fc.width = cv.width; fc.height = cv.height;
    const fctx = fc.getContext('2d', { willReadFrequently: true });
    fctx.drawImage(furImg, 0, 0);
    if (target) {
      const id = fctx.getImageData(0, 0, fc.width, fc.height);
      retintSkinPixels(id.data, target);
      fctx.putImageData(id, 0, 0);
    }
    ctx.drawImage(fc, 0, 0);
  }
  return cv;
}

function _targetKey(target) { return target ? target.join(',') : 'native'; }

/** The facing canvases for (species, skin) -- the portrait's input.  Resolves
 *  to { dir: canvas } (facings the art has), or null. */
export function speciesCanvases(id, skinId) {
  return loadSpeciesArt(id).then((art) => {
    if (!art) return null;
    const target = skinTarget(skinId);
    const key = id + '|' + _targetKey(target);
    if (!_canvases[key]) {
      const out = {};
      for (const d of Object.keys(art.base)) out[d] = _compose(art.base[d], art.baseFur[d], target);
      _canvases[key] = out;
    }
    return { meta: art.meta, canvases: _canvases[key] };
  });
}

/* ═══ v2.3.4871: THE CAP IS NEVER UNDER THE LOOKS ON SCREEN ═══
   It was a plain LRU of 6: with 7 or more species-and-skin pairs on screen
   (seven monkeys and aliens of different colours near you) every frame let
   go of the oldest build and made it again, its fur recoloured inside the
   frame -- 566 pictures of 256 x 256 (187 MB) in a minute on the QA box,
   then 250 to 287 MB, each freed only 30 s later: the black screen on an
   iPhone (docs/specs/held-sweep.md, the crowd tour's e-species;
   STATE-MACHINES #1518 finding e).  Now a build is let go of only when
   nothing has asked for it for _BUILD_IDLE_MS (each ask stamps it), so the
   builds kept are at least the pairs drawn, and never made twice while
   drawn; past the cap the idle ones go, oldest first, swept on the next
   build or every _SWEEP_MS while over. */
const _BUILD_CAP = 6;
const _BUILD_IDLE_MS = 3000;
const _SWEEP_MS = 2000;
let _lastSweep = 0;
const _now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
function _capBuilds() {
  const keys = Object.keys(_builds);
  if (keys.length <= _BUILD_CAP) return;
  const now = _now();
  _lastSweep = now;
  let over = keys.length - _BUILD_CAP;
  for (const k of keys) {   /* oldest ask first (an ask re-inserts its key) */
    if (over <= 0) break;
    const b = _builds[k];
    if (b && now - (b.usedAt || 0) < _BUILD_IDLE_MS) continue;   /* drawn lately: kept */
    _releaseBuild(k);
    over--;
  }
}
/* v2.3.3870: every build of a species, let go of (its pictures came in a later
   round: the next ask makes it again with them), and its portrait canvases */
function _dropBuilds(id) {
  for (const k of Object.keys(_builds)) if (k.split('|')[0] === id) _releaseBuild(k);
  for (const k of Object.keys(_canvases)) if (k.split('|')[0] === id) delete _canvases[k];
}
function _releaseBuild(k) {
  const b = _builds[k];
  delete _builds[k];
  if (!b) return;
  /* deferred, so a texture still being drawn this frame is not pulled out.
     v2.3.4871: 30 s -> 2 s: what is let go of now has not been asked for in
     _BUILD_IDLE_MS (or its species' pictures were replaced), so nothing
     draws it; 30 s of a churn's let-gos was the 187 MB */
  setTimeout(() => {
    try {
      /* v2.3.3074: the whole release, Cache entry and canvas too (TRAPS §139) */
      for (const d in b.tex) if (b.tex[d] && b.tex[d].source) releaseCanvasSource(b.tex[d].source);
      for (const k2 in b.stripTex) if (b.stripTex[k2] && b.stripTex[k2].source) releaseCanvasSource(b.stripTex[k2].source);
    } catch (e) { /* ignore */ }
  }, 2000);
}

/* v2.3.3689: a facing whose picture never came (its load given up) has no
   canvas; Texture.from(null) threw "Could not find a source type" in every
   frame the piece was drawn, which skipped the rest of the bro's update (his
   eyes, glasses and hair kept the frame before) and, past 90, rebuilt the
   renderer.  No canvas, no texture: that facing hides, as any head piece's
   does while its picture is out */
function _texFrom(cv) {
  if (!cv) return null;
  const t = Texture.from(cv);
  if (t && t.source) { t.source.scaleMode = 'linear'; t.source.autoGenerateMipmaps = true; keepAsImage(t.source, Cache); }   /* match the other traits (_loadTraitDir); v2.3.3606: kept as an image of itself (keepAsImage.js) */
  return t;
}

/* ═══ v2.3.6972: THE FACE PIECE LIT, FROM COLOUR NUMBERS (card LIT, PR 13) ═══
   The owner's bro is a monkey, and his muzzle and ears were the last flat
   piece on his lit face: the build below is a recoloured full-colour copy a
   skin, drawn by Pixi's flat program, which the light never reaches
   (docs/plan/census/LIT-12.md, left flat 1).  While the LIT look program
   draws (lookLitDrawing, latched), the piece and its per-frame overlays are
   drawn from the set 'species' instead (tools/art/species-bake.mjs: each
   species' art once as colour numbers, the fur on the body's own skin role,
   entry 1 at ref 149, with its shape under it), so the chip colours the fur
   with the wearer's skin row exactly as it colours his body, and lights it.
   The row is the bodyheads' (the same entries and key: no row more); the hit,
   mine and fish strips take poseSkinTarget's, as the copies did.
   Whole or not at all: a sheet the set does not hold, or no row free, and
   the copy is drawn, as before.  A computer, a software chip, `?lit=0`: the
   set is never loaded (registerLookSheets litOnly) and the copy is drawn.
   `?litspecies=0`: the copy everywhere, the set not loaded.  The copy the
   loading screen made before the light was known is let go of once the lit
   piece is drawn (its canvases: ~4 MB for a monkey's facings and strips). */
const LIT_SET = 'species';
const _litOn = !sw('litspecies');
if (_litOn) registerLookSheets(LIT_SET, '/sprites/look/species/roles.json', { litOnly: true });
const LIT_CAP = 24;   /* builds kept (species x skin on screen); each holds no texture of its own (lookPalette.js owns them) */
const _litBuilds = new Map();
const _litStats = { asked: 0, served: 0, fellBack: 0, strips: 0, stripsMissed: 0 };
const _entriesOf = Object.create(null);   /* 'r,g,b' -> [[entry, target]] and its key, made once */
function _skinEntries(t) {
  const k = t ? t[0] + ',' + t[1] + ',' + t[2] : '-';
  /* the bodyheads' key for these entries (lookPalette.js lookFrames' own form): one row for both */
  return _entriesOf[k] || (_entriesOf[k] = { entries: [[1, t || null]], opts: { asDrawn: true, key: '1:' + k } });
}
function _litBuild(id, art, target, key) {
  if (!_litOn || !lookLitDrawing() || !lookHas(LIT_SET, id)) return null;
  const m = lookManifest(LIT_SET);
  const e = m && m.sheets[id];
  if (!e) return null;
  _litStats.asked++;
  const E = _skinEntries(target);
  const list = getLookPartFrames(LIT_SET, id, E.entries, E.opts);
  if (!list || list.length !== e.dirs.length) { _litStats.fellBack++; return null; }
  let b = _litBuilds.get(key);
  if (b) _litBuilds.delete(key);
  else {
    const strips = Object.keys(art.meta.frameOverlays || {});
    /* every overlay strip in the set, or the copy whole */
    for (const k of strips) if (!lookHas(LIT_SET, id + '@' + k)) { _litStats.fellBack++; return null; }
    b = { meta: art.meta, tex: Object.create(null), frames: Object.create(null), lit: true, usedAt: 0 };
    /* a strip's frames asked for when _placeSpecies reads them (the one in
       use, each time: what keeps its row and frames alive), not every strip
       every frame */
    for (const k of strips) {
      const sheet = id + '@' + k;
      const SE = _skinEntries(poseSkinTarget(target, k.split('-')[0]));
      const per = Object.create(null);
      Object.defineProperty(b.frames, k, { enumerable: true, get() {
        const se = (lookManifest(LIT_SET) || { sheets: {} }).sheets[sheet];
        const fl = se && getLookPartFrames(LIT_SET, sheet, SE.entries, SE.opts);
        if (!fl || fl.length !== se.frames.length) { _litStats.stripsMissed++; return undefined; }
        for (let i = 0; i < fl.length; i++) per[se.frames[i]] = fl[i];
        _litStats.strips++;
        return per;
      } });
    }
    if (_litBuilds.size >= LIT_CAP) _litBuilds.delete(_litBuilds.keys().next().value);
  }
  _litBuilds.set(key, b);
  for (let i = 0; i < e.dirs.length; i++) b.tex[e.dirs[i]] = list[i];
  b.usedAt = _now();
  _litStats.served++;
  /* the copy made before the light was known: let go of (nothing draws it now) */
  if (_builds[key]) _releaseBuild(key);
  return b;
}

/** The world renderer's input for (species, skin): { meta, tex: { dir: Texture },
 *  frames: { 'pose-dir': { frameIdx: Texture } } }, or null while the art is
 *  still loading (the caller hides the sprite, exactly as for a trait whose
 *  texture has not arrived).  Synchronous once the art is in memory. */
export function getSpeciesBuild(id, skinId) {
  if (!id || id === 'none') return null;
  const art = _artReady[id];
  if (!art) { loadSpeciesArt(id); return null; }
  if (art.retryAt) _retryMissing(art);   /* v2.3.3870: a picture given up on, asked for again while drawn */
  const target = skinTarget(skinId);
  const key = id + '|' + _targetKey(target);
  const lit = _litBuild(id, art, target, key);   /* v2.3.6972: lit, from the numbers (or null: the copy) */
  if (lit) return lit;
  let b = _builds[key];
  if (b) {
    b.usedAt = _now();   /* v2.3.4871: drawn now -- never let go of while it is */
    delete _builds[key]; _builds[key] = b;   /* LRU touch */
    if (b.usedAt - _lastSweep > _SWEEP_MS && Object.keys(_builds).length > _BUILD_CAP) _capBuilds();   /* over the cap: the idle ones go */
    return b;
  }
  _speciesStats.built++;
  b = { meta: art.meta, tex: {}, stripTex: {}, frames: {}, usedAt: _now() };
  /* v2.3.6974 (card LIT, PR 15): on a computer the copy is drawn by the figure
     program's lit form: each picture told its sheet in the set 'species' and
     its facing (or frame), to find its shape (litDesk.js; nothing elsewhere) */
  for (const d of Object.keys(art.base)) b.tex[d] = litDeskTagSpecies(_texFrom(_compose(art.base[d], art.baseFur[d], target)), id, d);
  for (const k of Object.keys(art.strips)) {
    /* v2.3.2861: the hit strips' fur was painted in the hit sheets' orange, and
       the default skin's hit body now wears the walking skin (playerSkins
       POSE_SKIN_FLOOR) -- the fur takes the same target, or it would stay
       orange on a tan face.  The key is 'pose-dir'. */
    const cv = _compose(art.strips[k], art.stripFur[k], poseSkinTarget(target, k.split('-')[0]));
    if (!cv) continue;
    const st = _texFrom(cv);
    b.stripTex[k] = st;
    const rects = (art.meta.frameOverlays || {})[k] || {};
    const per = {};
    for (const f of Object.keys(rects)) {
      const [sx, sy, w, h] = rects[f];
      per[f] = litDeskTagSpecies(new Texture({ source: st.source, frame: new Rectangle(sx, sy, w, h) }), id + '@' + k, f);   /* v2.3.6974 */
    }
    b.frames[k] = per;
  }
  _builds[key] = b;
  _capBuilds();
  return b;
}

/* QA hook: which builds exist, and what the art loaded -- a scenario asserts on
   these rather than on a 40px screenshot. */
if (typeof window !== 'undefined') {
  window.__btSpeciesArt = () => ({
    loaded: Object.keys(_artReady),
    builds: Object.keys(_builds),
    built: _speciesStats.built,   /* v2.3.4871: builds made since load (a churn makes them every frame) */
    strips: Object.fromEntries(Object.entries(_artReady).map(([id, a]) => [id, Object.keys(a.strips).length])),
    /* v2.3.6972: the lit pieces (card LIT, PR 13) */
    litOn: _litOn, litDrawing: lookLitDrawing(), litSet: !!lookManifest(LIT_SET), litBuilds: [..._litBuilds.keys()], ..._litStats,
  });
}

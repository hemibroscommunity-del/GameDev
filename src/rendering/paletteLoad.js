/* ═══ v2.3.3464: THE FARM'S PICTURES KEPT AS COLOUR NUMBERS ═══
 *
 * The owner, 2026-10-18, offered "the farm's 22 MB ground picture uses only
 * 246 colours ... It could be stored the smaller way BroTown's ground is":
 * "Yes do the separate PR".  BroTown's ground and objects have been kept as
 * one byte a pixel -- each pixel its colour's number, the colours a row of
 * one shared atlas, looked up on the graphics chip as it draws -- since
 * v2.3.3190 (paletteTex.js).  The farm was still full colour, four bytes a
 * pixel on the chip AND in the page: its ground (2048 x 2816), the owner's 76
 * farm pictures (the barn, the beds, every crop's every stage) and the six
 * BroTown sheets it borrows trees and fences from -- every one of them drawn
 * on 256 colours or fewer.
 *
 * This is a loader in Pixi's own asset loader, ahead of its picture loader,
 * so nothing that loads, finds or frees these pictures changes: the farm's
 * map is still `Assets.load('/maps/farm_v2.webp')` (tiledMaps.js), freed by
 * `Assets.unload` of the same address; a farm picture still
 * `Assets.load(farmArtUrl(n))`; a borrowed sheet still its `.json?farm=1`,
 * whose page Pixi's sheet loader asks for as `.png?farm=1`.  Where pictures
 * are drawn as colour numbers (paletteOn: WebGL2, the programs built, no
 * `?nopalette`), those addresses -- and only those -- are read here instead:
 *
 *   the ground    its palette twin, /maps/farm_v2.png (bake_farm_ground.py
 *                 writes both; server/test/palette.test.mjs holds them to
 *                 the same pixels)
 *   a picture     /world/farm/*.png itself (already a palette PNG)
 *   a sheet page  /world/objects/*.png?farm=1 itself (the farm's own copy of
 *                 the page, farmWorld.js; the Wheel reads its own copies
 *                 through wheelObjects.js)
 *
 * fetched and read as their numbers on a core of their own (png8Worker.js,
 * png8Decode.js) and kept as an R8 texture (makePaletteSource).  Anything
 * that is not a palette PNG, will not read, or finds the atlas full is loaded
 * as a picture, exactly as before.  Unloading destroys the texture, which
 * gives its colours' row back.
 *
 * WHO READS THESE ON THE CPU.  A picture kept as numbers has no <img>: its
 * `source.resource` is the numbers.  The dashboard's map (MapPanel.jsx) drew
 * the ground's <img> and draws a small copy from the numbers instead
 * (paletteDraw.js paletteThumb); a tree's sway and a shadow's base read
 * through drawSourceRect already (propGround.readArtBottoms); the barn's
 * shadow reads no pixels (farmWorld.js farmCasters).
 *
 * The probe: window.__btPalette() counts these as livefarm.
 */
import { extensions, ExtensionType, LoaderParserPriority, Texture, Rectangle, Cache, ImageSource, loadTextures } from 'pixi.js';
import { paletteOn, makePaletteSource, isPaletteSource, makePaletteSourceOnRow, takePaletteRow, givePaletteRow } from './paletteTex.js';
import { whenPaletteDecided, queueSourcePack } from './p256.js';   /* v2.3.5248: the trees wait for the renderer's word, as the effects' twins do; v2.3.7199: + queueSourcePack */
import { applyFieldMaterial, paintFieldPng } from './fieldMaterials.js';
import { sw } from '../game/switches.js';
import { litShapeUrl, noteShape, litOn } from './litShape.js';   /* v2.3.6977: + litOn (a dungeon's floor read as numbers only while lit) */
import { isDungeonFloorPath } from './floorNumbers.js';   /* v2.3.6977: a Wheel dungeon's floor swatch (card LIT, PR 16) */   /* v2.3.6960: the trees', rocks' and farm pages' shapes (card LIT) */   /* v2.3.5315: the page's one reader (card T) */

/* the farm's ground and its palette twin (the address the game asks for ->
   the file read as numbers) */
const TWINS = Object.freeze({ '/maps/farm_v2.webp': '/maps/farm_v2.png' });

function split(url) {
  const s = String(url || '');
  const q = s.indexOf('?');
  return q < 0 ? { path: s, query: '' } : { path: s.slice(0, q), query: s.slice(q) };
}
/* the path without an origin (the loader may hand an absolute address) */
function pathOf(url) {
  const p = split(url).path;
  const m = /^[a-z]+:\/\/[^/]+(\/.*)$/i.exec(p);
  return m ? m[1] : p;
}

/* ═══ v2.3.5248: THE TREES' PICTURES TOO (card P's backlog, tree-tiers) ═══
   The five woods' trees (public/sprites/trees/wood-*.png, cut on 256 colours
   by tools/world/add-tree-art.mjs) were held as pictures, four bytes a pixel
   in the page: 5.6 MB at the memory check's fight, where no tree is drawn.
   Read here as their numbers, a byte a pixel (paletteTex.js, a row of the
   atlas each), as the farm's are.  effectsRenderer.js asks for them once the
   renderer has said whether pictures are drawn so (p256.js
   whenPaletteDecided), still behind the loading screen.  `?treenumbers=0`: pictures, as before. */
export const TREE_NUMBERS = !sw('treenumbers');
/** When effectsRenderer.js may ask for the trees: once the renderer has said
 *  whether pictures are drawn as numbers here (p256.js whenPaletteDecided,
 *  the effects' own wait: at most 20 s, then as pictures); at once when off. */
export function treesWhenReady() { return TREE_NUMBERS ? whenPaletteDecided() : Promise.resolve(false); }
/* ═══ v2.3.6222 (card FX PR 3, ore-tiers): ...AND THE ROCKS ═══
   The five metals' rocks (public/sprites/ore/ore-*.png, tools/world/
   add-ore-art.mjs), palette PNGs on 39-57 colours already, held as pictures:
   1.1 MB in the page at the memory check's fight (card P2's census).  Read
   here as their numbers, a byte a pixel, as the trees are; effectsRenderer.js
   asks for them on the trees' wait (treesWhenReady), still behind the loading
   screen.  A mined-out rock's pieces are cut through drawSourceRect
   (wheelShatter.js cutPicture), which reads numbers as it reads a picture.
   No switch of their own (the planning session, 2026-11-18: no new switch
   row): `?treenumbers=0` keeps the rocks pictures too. */
/* ═══ v2.3.6977 (card LIT, PR 16): THE FARM'S GROUND AND A DUNGEON'S FLOOR, LIT ═══
   The farm's ground (its palette twin, /maps/farm_v2.png) is lit by its OWN
   colours, as the Wheel's ground is since part 4 (paletteTex.js `litColours`:
   no shape stored, nothing more on the chip; flat while the flat programs
   draw, `?lit=0`).  A Wheel dungeon's floor (game/wheelDungeons.js
   loadDungeonFloor: one of its land's ground swatches, /world/ground/<name>-A.png,
   already a palette PNG) was a picture, four bytes a pixel and mipmapped,
   tiled by a TilingSprite, which the colour-numbers programs cannot draw:
   while the world is lit it is read here as its numbers (a byte a pixel, lit
   by its own colours the same way) and laid as a grid of sprites
   (tileRenderer.js _rebuildFloorPic), the Wheel's own ground drawn the same
   way at the same 2 px a game px.  `?litfx=0`: the farm's ground flat and the
   floor the picture, both exactly as before. */
const LIT_FLOORS = !sw('litfx');
/** What this reads for `url` -- { file, opaque } -- or null: not one of the
 *  farm's or the trees', or pictures are not drawn as numbers here. */
export function paletteFileFor(url) {
  const { query } = split(url);
  const p = pathOf(url);
  // Field poses use frame rectangles only. Compress each heading's 648 KiB
  // of indices once on the GPU. The packer skips retired pages.
  if (/^\/sprites\/field\/M[0-9]{3}-[A-Z]+-[a-f0-9]{10}\.png$/.test(p)) return { file: String(url), opaque: false, kind: 'page', field: true, pack: true, pictureOnly: !paletteOn() };
  if (!paletteOn()) return null;
  // v2.3.7151: the weapon pages and their loose fragments are indexed originals.
  if (/^\/sprites\/fx\/(?:matter|imbued)\/[a-z]+\.png$/.test(p)) return { file: String(url), opaque: false, kind: 'picture', pack: true };
  if (TWINS[p]) return { file: TWINS[p] + query, opaque: true, kind: 'ground' };
  if (LIT_FLOORS && isDungeonFloorPath(p) && litOn()) return { file: String(url), opaque: true, kind: 'floor' };   /* v2.3.6977 */
  /* v2.3.7199: townPlots (town farm plots) and trees (wood-*.png) are never read on
     CPU after upload; pack their raw 1 B/px buffers via p256.js once on GPU.
     Ore rocks stay unpacked because wheelShatter.js cutPicture reads them. */
  if (/^\/world\/farm\/[^/]+\.png$/.test(p)) return { file: String(url), opaque: false, kind: 'picture', pack: true };
  if (TREE_NUMBERS && /^\/sprites\/trees\/wood-[^/]+\.png$/.test(p)) return { file: String(url), opaque: false, kind: 'picture', pack: true };
  if (TREE_NUMBERS && /^\/sprites\/ore\/ore-[^/]+\.png$/.test(p)) return { file: String(url), opaque: false, kind: 'picture' };   /* v2.3.6222: the rocks, the trees' way */
  if (/^\/world\/objects\/[^/]+\.png$/.test(p) && /[?&]farm=1(&|$)/.test(query)) return { file: String(url), opaque: false, kind: 'page' };
  /* Stalls, landmarks and courier frames share their pages by texture
     coordinates only. Pack the indices after upload as for town plots. */
  if (/^\/world\/objects\/[^/]+\.png$/.test(p) && /[?&]stall=1(&|$)/.test(query)) return { file: String(url), opaque: false, kind: 'page', pack: true };
  return null;
}

/* ── the reader: one worker, gone when it has nothing to read ── */
let _w = null, _seq = 0, _idle = 0;
const _wait = new Map();
const IDLE_MS = 3000;
function worker() {
  if (_w) return _w;
  if (typeof Worker === 'undefined') return null;
  try { _w = new Worker(new URL('./png8Worker.js', import.meta.url), { type: 'module' }); } catch (e) { _w = null; return null; }
  _w.onmessage = (ev) => {
    const m = ev.data || {};
    const done = _wait.get(m.id);
    if (!done) return;
    _wait.delete(m.id);
    done(m);
    if (!_wait.size) restIdle();
  };
  _w.onerror = () => stop();
  return _w;
}
function stop() {
  if (_idle) { clearTimeout(_idle); _idle = 0; }
  if (_w) { try { _w.terminate(); } catch (e) { /* gone */ } _w = null; }
  for (const done of _wait.values()) done({ ok: false, error: 'stopped' });
  _wait.clear();
}
/* a worker holds a thread and a heap of its own: let it go once the farm's
   pictures are in (it comes back for the next load) */
function restIdle() {
  if (_idle) clearTimeout(_idle);
  _idle = setTimeout(() => { _idle = 0; if (!_wait.size) stop(); }, IDLE_MS);
}
function readPng8(file, shape, field, keepPng, pictureOnly) {
  const w = worker();
  if (!w) return Promise.resolve(null);
  if (_idle) { clearTimeout(_idle); _idle = 0; }
  const id = ++_seq;
  return new Promise((resolve, reject) => {
    // A timed-out field heading will be retried by paintedWild. Release
    // its pending Pixi promise and let the worker stop if no reads remain.
    // Do not fall through to a second, full-colour fetch on a stalled URL.
    const timer = field && setTimeout(() => {
      if (!_wait.delete(id)) return;
      if (!_wait.size) restIdle();
      reject(new Error('field page timed out'));
    }, 8000);
    _wait.set(id, (message) => { if (field) clearTimeout(timer); resolve(message); });
    try { w.postMessage({ id, png: file, shape: shape || null, keepPng, pictureOnly }); }
    catch (e) {
      if (field) clearTimeout(timer);
      _wait.delete(id);
      if (!_wait.size) restIdle();
      resolve(null);
    }
  });
}

/* the colours as the atlas keeps them: premultiplied, as Pixi premultiplies a
   picture it uploads (an opaque ground's are the same either way) */
function coloursOf(m) {
  const rgba = new Uint8Array(1024);
  for (let c = 0; c < m.n; c++) {
    const a = m.alpha[c];
    rgba[c * 4] = Math.round(m.rgb[c * 3] * a / 255);
    rgba[c * 4 + 1] = Math.round(m.rgb[c * 3 + 1] * a / 255);
    rgba[c * 4 + 2] = Math.round(m.rgb[c * 3 + 2] * a / 255);
    rgba[c * 4 + 3] = a;
  }
  return rgba;
}

/* v2.3.7195: the town's copies have fixed numbers assigned in the reader.
   Their sources stay independent (including their shapes and eviction).
   A row goes back only when its last source is destroyed. */
const plotRows = new Map();
function pictureSource(group, options) {
  if (!group) return makePaletteSource(options);
  let entry = plotRows.get(group);
  if (!entry) {
    const row = takePaletteRow(options.rgba);
    if (row < 0) return null;
    entry = { row, rgba: options.rgba, refs: 0 };
    plotRows.set(group, entry);
  }
  const src = makePaletteSourceOnRow({ ...options, row: entry.row, rgba: entry.rgba });
  entry.refs++;
  src.once('destroy', () => {
    if (--entry.refs) return;
    plotRows.delete(group);
    givePaletteRow(entry.row);
  });
  return src;
}

/* Pixi's createTexture, with the picture's own frame: its rows are padded to
   4 bytes (paletteStride), and a texture with no frame of its own takes its
   source's padded width -- and takes it again on every resize */
function textureOf(src, loader, url, w, h) {
  src.label = url;
  src._sourceOrigin = url;   /* what a sheet unloads its page by (spritesheetAsset) */
  const tex = new Texture({ source: src, frame: new Rectangle(0, 0, w, h), label: url });
  const forget = () => {
    delete loader.promiseCache[url];
    if (Cache.has(url)) Cache.remove(url);
  };
  src.once('destroy', () => { if (loader.promiseCache[url]) forget(); });
  tex.once('destroy', () => { if (!src.destroyed) forget(); });
  return tex;
}

/* (`ms`: from the first read asked for to the last one in, the reads
   overlapping -- the time they took the farm's loading screen) */
export const stats = { ground: 0, pictures: 0, pages: 0, asPictures: 0, ms: 0, floors: 0, litCol: 0 };   /* v2.3.6977: + floors (a dungeon's, as numbers) */
let _t0 = 0;

export const paletteLoadParser = {
  name: 'btPaletteLoad',
  id: 'bt-palette',
  extension: { type: ExtensionType.LoadParser, priority: LoaderParserPriority.High + 1, name: 'btPaletteLoad' },
  test(url) { return !!paletteFileFor(url); },
  async load(url, asset, loader) {
    const want = paletteFileFor(url);
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (!_wait.size) _t0 = now();
    const m = want ? await readPng8(want.file, (want.kind === 'ground' || want.kind === 'floor') ? null : litShapeUrl(want.file), want.field, want.pack, want.pictureOnly) : null;
    if (want?.field && m?.ok && !want.pictureOnly) applyFieldMaterial(want.file, m.rgb, m.alpha);
    const src = m && m.ok && !want.pictureOnly ? pictureSource(m.townRow, {
      idx: m.idx, w: m.w, h: m.h, stride: m.stride, rgba: coloursOf(m),
      alphaMode: want.opaque ? 'no-premultiply-alpha' : 'premultiplied-alpha',
      label: String(url), autoGarbageCollect: true, shapeRows: m.shapeRows || 0,
      litColours: LIT_FLOORS && (want.kind === 'ground' || want.kind === 'floor'),   /* v2.3.6977: lit by their own colours (flat with ?lit=0) */
    }) : null;
    if (src) noteShape(want.kind, m.stride, src._btPal.shapeRows);   /* v2.3.6960 */
    if (!src) {
      /* not a palette PNG, did not read, or no atlas row: the picture, as before */
      stats.asPictures++;
      // Keep the same colours when the palette atlas is full or disabled.
      // The worker already owns the compressed bytes, so a healthy page
      // gets one request and the same lifetime as any other picture.
      if (want?.field && m?.png && typeof createImageBitmap === 'function' && paintFieldPng(want.file, m.png)) {
        try {
          const bitmap = await createImageBitmap(new Blob([m.png], { type: 'image/png' }));
          const image = new ImageSource({ resource: bitmap, alphaMode: 'premultiply-alpha-on-upload' });
          image.once('destroy', () => bitmap.close());
          return textureOf(image, loader, String(url), bitmap.width, bitmap.height);
        } catch { /* If bitmap decoding is unavailable, Pixi can still use an image. */ }
      }
      return loadTextures.load(url, asset, loader);
    }
    if (want.pack && queueSourcePack(src) && m.png) {
      src.__btPng = { bytes: m.png, idx: m.idx };
      src.once('destroy', () => { src.__btPng = null; });
    }
    if (want.kind === 'ground') stats.ground++;
    else if (want.kind === 'floor') stats.floors++;   /* v2.3.6977 */
    if (src._btPal && src._btPal.litCol) stats.litCol++;   /* v2.3.6977: lit by its own colours (the farm's ground, a dungeon's floor) */
    else if (want.kind === 'page') stats.pages++;
    else stats.pictures++;
    stats.ms = Math.round(now() - _t0);
    return textureOf(src, loader, String(url), m.w, m.h);
  },
  unload(texture, asset, loader) {
    if (texture && texture.source && isPaletteSource(texture.source)) { texture.destroy(true); return; }
    return loadTextures.unload(texture, asset, loader);
  },
};
extensions.add(paletteLoadParser);

/* QA probe, house style: what was read as numbers, what fell back to a
   picture, the time spent reading, and whether the reader is alive */
if (typeof window !== 'undefined') {
  window.__btPaletteLoad = () => ({ ...stats, plotRows: plotRows.size, reader: !!_w, reading: _wait.size });
}

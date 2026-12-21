/* ═══ v2.3.3190: THE WHEEL'S OBJECT SHEETS READ OFF THE MAIN THREAD ═══
 *
 * A sheet kept as colour numbers (wheelObjects.js, paletteTex.js) is fetched
 * and read as its numbers (png8Decode.js) here, on a core of its own: the
 * browser's DecompressionStream unpacks in many small steps, and on a busy
 * main thread each step waits for a frame -- a sheet took 17-35 s to come in
 * the first time this was measured (the picture way, 8-10 s), and the town's
 * buildings would have been late for the way in's loading screen.
 *
 *   { id, url }  (v2.3.6744: after { pageOf: id, image }, the page's own address)
 *                -> { id, ok: true, data (the sheet), image (its url), w, h,
 *                     stride, n, idx, rgb, alpha, bytes (the PNG's own bytes,
 *                     for the one <img> its frames' bases are read off) }
 *                   or { id, ok: false, error } -- the page then loads as a
 *                   picture, as before
 *
 * v2.3.3464: and one palette PNG on its own (the farm's ground, its pictures
 * and the pages of the sheets it borrows: paletteLoad.js):
 *
 *   { id, png }  -> { id, ok: true, w, h, stride, n, idx, rgb, alpha }
 *                   or { id, ok: false, error } -- loaded as a picture then
 *
 * v2.3.4470: and a STRIP of frames (a monster's: zoneTextures.js
 * loadTrackedStrip, stripRead.js) -- read as its numbers and cropped and
 * packed here too (stripPack.js), so the page's share of a strip that loads
 * while you play is making its texture:
 *
 *   { id, strip, fw, fh, n } -> { id, ok: true, w, h, idx, pal, cells, n,
 *                   fileW, fileH } or { id, ok: false, error } -- unpacked on
 *                   the page then, as before
 *
 * v2.3.6284 (card HB2 PR 5): `whole: true` with a strip's message -- a
 * picture loaded whole (p256.js's twins of the effects and icons): the file
 * numbered as it is, no crop (stripPack.js `whole`); fw and fh are the file's.
 *
 * v2.3.5004: and a palette PNG the page holds as a Blob (no fetch: the
 * level-up burst's frames, stripRead.js readPaletteBlob):
 *
 *   { id, pngBlob } -> { id, ok: true, w, h, stride (= w), n, idx, rgb, alpha }
 *                   or { id, ok: false, error }
 *
 * v2.3.5257: and pieces of a strip's numbers DEFLATED (framePack.js: a
 * monster strip's numbers kept a frame at a time once the chip has it;
 * stripRead.js deflateOnWorker), CompressionStream's work off the page:
 *
 *   { id, deflate: [Uint8Array] } -> { id, ok: true, checked: true, zs:
 *                   [Uint8Array] } (raw DEFLATE, one a piece, each inflated
 *                   again here by the page's own inflater, inflateRaw.js, and
 *                   found to be the very bytes it was handed) or { id, ok:
 *                   false, error } (`no: true` when a piece did not come back)
 */
import { decodePng8 } from './png8Decode.js';
import { numberTownPlot } from './townPalette.js';
import { packStripNumbers } from './stripPack.js';   /* v2.3.4470: a monster's strip, cropped and packed from its own numbers */
import { planOnRows, remapToRow } from './stripRows.js';   /* v2.3.5044: ...and numbered for its bundle's row of colours */
import { retintPalette } from './retintPalette.js';   /* v2.3.5044: ...a colour variant's palette retinted first (the page's own rule) */
import { bottomsOfNumbers } from './artBottoms.js';
import { inflateRawSync } from './inflateRaw.js';
import { withShape, shapeTail, packShape, shapeRowsFor } from './litLayout.js';   /* v2.3.6960: a picture's shape laid under its rows (card LIT); v2.3.6961: + a monster strip's, packed with its frames */   /* v2.3.5257: a strip's pieces checked to come back, by the page's own inflater */   /* v2.3.4470: each frame's ground line, read here from the page's numbers */

function imageUrlOf(sheetUrl, image) {
  const base = new URL(sheetUrl, self.location.href);
  const u = new URL(image, base);
  u.search = base.search;   /* as Pixi's own loader copies the sheet's query (copySearchParams) */
  return u.href;
}

async function deflateRaw(u8) {
  const s = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

/* v2.3.6744: a sheet's page at its own address (card KEEP PR 3c): the page
   posts { pageOf: id, image } just before the read { id, url, ... } that
   uses it (wheelObjects.js readSheet; a worker's messages arrive in order) */
const _pageAt = new Map();
const _shapeAt = new Map();   /* v2.3.6960 */

/* ═══ v2.3.6960: AND ITS SHAPE (card LIT, PR 1; litLayout.js) ═══
   `shape`: the address of the picture's shape (tools/art/shape-bake.mjs), with
   a page's or a picture's read.  Fetched and read here, and laid under the
   picture's own rows, so the page's thread only makes the texture.  A shape
   that is missing, does not read or was made for another size is no shape:
   the picture is drawn flat, as before (`shapeRows` 0). */
async function shapeUnder(dec, url) {
  const sh = await readShape(url);
  if (!sh) return 0;
  const got = withShape(dec.idx, dec.stride, dec.h, sh.idx, sh.w, sh.h);
  if (!got) return 0;
  dec.idx = got.idx;
  return got.shapeRows;
}
/* v2.3.6961 (card LIT, PR 2): a shape's file, read as its numbers -- WITH A
   TIME LIMIT.  Part 1's fetch had none, and the picture's read waited on it:
   a shape that never answered held its picture (an object page, behind its
   loading screen; now a monster's strip as you walk) until the page's own
   20 s (stripRead.js READ_MS) or for good.  The limit counts SILENCE, never
   the whole trip (TRAPS #279: slow is not hung): SHAPE_STALL_MS with no
   answer and no byte arriving, and it is no shape -- the picture drawn flat,
   never held back.  No retry: a flat monster is the game as it was
   (server/test/picture-door.test.mjs). */
const SHAPE_STALL_MS = 5000;
async function readShape(url) {
  if (!url) return null;
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let cut = 0;
  const quiet = () => { if (ac) ac.abort(); };
  const arm = () => { clearTimeout(cut); cut = setTimeout(quiet, SHAPE_STALL_MS); };   /* re-armed by every piece that arrives */
  try {
    arm();
    const r = await fetch(url, ac ? { signal: ac.signal } : undefined);   /* (a worker resolves it against its own address) */
    if (!r.ok) return null;
    let bytes;
    if (r.body && typeof r.body.getReader === 'function') {
      const rd = r.body.getReader(), parts = [];
      let n = 0;
      for (;;) {
        arm();
        const { done, value } = await rd.read();
        if (done) break;
        parts.push(value); n += value.length;
      }
      bytes = new Uint8Array(n);
      for (let i = 0, o = 0; i < parts.length; o += parts[i].length, i++) bytes.set(parts[i], o);
    } else bytes = new Uint8Array(await r.arrayBuffer());
    clearTimeout(cut);
    return (await decodePng8(bytes, undefined, 1)) || null;
  } catch (e) { return null; } finally { clearTimeout(cut); }
}
/* v2.3.6961: a monster strip's shape, packed as its frames were (litLayout.js
   packShape) and laid as the rows under the packed picture (stride the
   picture's width rounded up to 4, as the page and stripRows.js number it):
   -> { tail, rows } or null (no shape: the monster drawn flat) */
function stripShapeRows(sh, out, fw) {
  if (!sh) return null;
  const p = packShape(sh.idx, sh.w, sh.h, out.cells, fw, out.n, out.w, out.h);
  if (!p) return null;
  const st = (out.w + 3) & ~3;
  const tail = shapeTail(st, out.h, p.shape, p.qw, p.qh);
  return tail ? { tail, rows: shapeRowsFor(out.h) } : null;
}
self.onmessage = async (ev) => {
  const m = ev.data || {};
  if (m.shapeOf != null && typeof m.shape === 'string') { _shapeAt.set(m.shapeOf, m.shape); return; }   /* v2.3.6960: a page's shape (card LIT) */
  if (m.pageOf != null && typeof m.image === 'string') { _pageAt.set(m.pageOf, m.image); return; }
  const ownPage = m.url && _pageAt.has(m.id) ? _pageAt.get(m.id) : null;
  if (ownPage) _pageAt.delete(m.id);
  if (m.url && _shapeAt.has(m.id)) { m.shape = _shapeAt.get(m.id); _shapeAt.delete(m.id); }
  try {
    /* v2.3.5257: a strip's pieces, deflated and each checked to come back
       (framePack.js): the page then has nothing to unpack to pack it */
    if (m.deflate) {
      const zs = [];
      for (let i = 0; i < m.deflate.length; i++) {
        const u = m.deflate[i], z = await deflateRaw(u), back = inflateRawSync(z, u.length);
        let same = !!back && back.length === u.length;
        for (let k = 0; same && k < u.length; k++) if (back[k] !== u[k]) same = false;
        if (!same) { self.postMessage({ id: m.id, ok: false, no: true, error: 'piece ' + i + ' does not come back' }); return; }
        zs.push(z);
      }
      self.postMessage({ id: m.id, ok: true, checked: true, zs }, zs.map((z) => z.buffer));
      return;
    }
    if (m.strip) {
      /* v2.3.6961: its shape asked at once, beside the strip (card LIT, PR 2) */
      const shapeP = typeof m.shape === 'string' ? readShape(m.shape) : null;   /* v2.3.6969: a picture whole too, when the page names its shape (the pet sheet) */
      const pr = await fetch(new URL(m.strip, self.location.href).href);
      if (!pr.ok) throw new Error('strip ' + pr.status);
      const dec = await decodePng8(new Uint8Array(await pr.arrayBuffer()), undefined, 1);
      if (!dec) throw new Error('not a palette PNG');
      if (m.whole) { m.fw = dec.w; m.fh = dec.h; m.n = 1; dec.whole = true; }   /* v2.3.6284: a picture whole, its own size */
      const out = packStripNumbers(dec, m.fw, m.fh, m.n || 0);
      if (!out) throw new Error('not a strip of ' + m.fw + ' x ' + m.fh + ' frames');
      /* v2.3.6961: the shape's rows under the packed picture (none: flat) */
      const lit = shapeP ? stripShapeRows(await shapeP, out, m.fw) : null;
      /* v2.3.5044: the page sent its bundle's rows of colours (picsNumbers.js
         stripRowsAsk): the strip numbered for its row here (stripRows.js),
         its own numbers kept beside it for the page's way if the rows changed */
      let onRow = null, palTint = null;
      /* a colour variant (zoneTextures.js loadTrackedStripRetinted): its
         palette retinted here, as the page would, and numbered as that */
      if (m.rgb) palTint = retintPalette(out.pal, out.idx, m.rgb);
      if (m.rows) {
        const plan = planOnRows(palTint || out.pal, m.rows);
        const st = (out.w + 3) & ~3;   /* paletteTex.js paletteStride */
        onRow = { ri: plan.ri, n0: plan.n0, added: plan.added, st, out: remapToRow(out.idx, out.w, out.h, plan.to, st) };
        /* v2.3.6961: numbered for its row WITH the shape's rows under it, so the page only makes the texture */
        if (lit && lit.tail.length) {
          const full = new Uint8Array(st * (out.h + lit.rows));
          full.set(onRow.out.subarray(0, st * out.h), 0);
          full.set(lit.tail, st * out.h);
          onRow.out = full;
          onRow.shapeRows = lit.rows;
        }
      }
      /* v2.3.6961: + shapeRows and shapeTail (the page's own numbering lays the tail under its copy) */
      self.postMessage({ id: m.id, ok: true, w: out.w, h: out.h, idx: out.idx, pal: out.pal, cells: out.cells, n: out.n, fileW: dec.w, fileH: dec.h, onRow, palTint, feet: out.feet,   /* v2.3.6209: + feet */
        shapeRows: lit ? lit.rows : 0, shapeTail: lit ? lit.tail : null },
        [out.idx.buffer, out.pal.buffer].concat(onRow ? [onRow.out.buffer, onRow.added.buffer] : [], palTint ? [palTint.buffer] : [], lit ? [lit.tail.buffer] : []));
      return;
    }
    /* v2.3.6962 (card LIT, PR 3): a look set's shapes (stripRead.js
       readLookShapes), read with the shapes' own limit (readShape) */
    if (typeof m.lookShape === 'string') {
      const sh = await readShape(m.lookShape);
      if (!sh || sh.stride !== sh.w) { self.postMessage({ id: m.id, ok: false }); return; }   /* none: the set drawn flat */
      self.postMessage({ id: m.id, ok: true, w: sh.w, h: sh.h, idx: sh.idx }, [sh.idx.buffer]);
      return;
    }
    /* v2.3.5004: a palette PNG the page already holds, as a Blob (the level-up
       burst's frames, kept packed between bursts: levelUpBurstNumbers.js) */
    if (m.pngBlob) {
      const dec = await decodePng8(new Uint8Array(await m.pngBlob.arrayBuffer()), undefined, 1);
      if (!dec) throw new Error('not a palette PNG');
      const rgb = dec.rgb.slice(), alpha = dec.alpha;
      self.postMessage({ id: m.id, ok: true, w: dec.w, h: dec.h, stride: dec.stride, n: dec.n,
        idx: dec.idx, rgb, alpha }, [dec.idx.buffer, rgb.buffer, alpha.buffer]);
      return;
    }
    if (m.png) {
      const pr = await fetch(new URL(m.png, self.location.href).href);
      if (!pr.ok) throw new Error('picture ' + pr.status);
      const bytes = new Uint8Array(await pr.arrayBuffer());
      if (m.pictureOnly) {
        // A field page with palette rendering off goes straight to the
        // browser's image decoder after its 256 colours are set.
        self.postMessage({ id: m.id, ok: true, png: bytes }, [bytes.buffer]);
        return;
      }
      const dec = await decodePng8(bytes, undefined, 4);
      if (!dec) throw new Error('not a palette PNG');
      const townRow = numberTownPlot(m.png, dec);   /* v2.3.7195: before the shape */
      const shapeRows = await shapeUnder(dec, m.shape);   /* v2.3.6960 */
      const rgb = dec.rgb.slice(), alpha = dec.alpha;
      // A large page with unchanged indices already has a lossless backup.
      // Transfer the original PNG. A remapped or lit page needs its final indices.
      const png = m.keepPng && !townRow && !shapeRows && dec.w === dec.stride
        && dec.idx.length >= 65536 && bytes.length < dec.idx.length ? bytes : null;
      const transfers = [dec.idx.buffer, rgb.buffer, alpha.buffer];
      if (png) transfers.push(png.buffer);
      self.postMessage({ id: m.id, ok: true, w: dec.w, h: dec.h, stride: dec.stride, n: dec.n,
        idx: dec.idx, rgb, alpha, shapeRows, townRow, png }, transfers);
      return;
    }
    const jr = await fetch(new URL(m.url, self.location.href).href);
    if (!jr.ok) throw new Error('sheet ' + jr.status);
    const data = await jr.json();
    if (!data || !data.meta || !data.meta.image) throw new Error('no image');
    /* v2.3.6744: the page at its OWN address when the page names it (its
       file's version, wheelObjects.js: card KEEP), never the sheet's
       version copied onto it; the sheet's folder and query else, as before */
    const image = ownPage ? new URL(ownPage, jr.url).href : imageUrlOf(m.url, data.meta.image);
    const pr = await fetch(image);
    if (!pr.ok) throw new Error('page ' + pr.status);
    const bytes = new Uint8Array(await pr.arrayBuffer());
    const dec = await decodePng8(bytes, undefined, 4);
    if (!dec) throw new Error('not a palette PNG');
    const rgb = dec.rgb.slice(), alpha = dec.alpha;
    /* v2.3.4470: `bases` -- each frame's ground line worked out HERE from the numbers (artBottoms.js), so the page
       does not decode the file a second time and read every frame back off a canvas (wheelObjects.js).  The file's
       own bytes then stay here (they were sent only for that read).  A frame laid on its side is left to the page. */
    if (m.bases) {
      const bottoms = Object.create(null);
      let all = true;
      for (const name of Object.keys(data.frames || {})) {
        const fr = data.frames[name];
        const f = fr && fr.frame;
        if (!f || fr.rotated) { all = false; continue; }
        bottoms[name] = bottomsOfNumbers(dec.idx, dec.stride, alpha, f.x, f.y, f.w, f.h);
      }
      if (all) {
        const shapeRows = await shapeUnder(dec, m.shape);   /* v2.3.6960: after the bases, read off the picture's own rows */
        self.postMessage({ id: m.id, ok: true, data, image, w: dec.w, h: dec.h, stride: dec.stride, n: dec.n,
          idx: dec.idx, rgb, alpha, bottoms, shapeRows, bytes: m.bases === 'both' ? bytes : null },
          m.bases === 'both' ? [dec.idx.buffer, rgb.buffer, alpha.buffer, bytes.buffer] : [dec.idx.buffer, rgb.buffer, alpha.buffer]);
        return;
      }
    }
    const shapeRows = await shapeUnder(dec, m.shape);   /* v2.3.6960 */
    self.postMessage({ id: m.id, ok: true, data, image, w: dec.w, h: dec.h, stride: dec.stride, n: dec.n,
      idx: dec.idx, rgb, alpha, bytes, shapeRows }, [dec.idx.buffer, rgb.buffer, alpha.buffer, bytes.buffer]);
  } catch (e) {
    self.postMessage({ id: m.id, ok: false, error: String((e && e.message) || e) });
  }
};

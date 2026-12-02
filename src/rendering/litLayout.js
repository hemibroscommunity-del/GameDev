/* ═══ v2.3.6960: WHERE A PICTURE'S SHAPE LIVES (card LIT, PR 1) ═══
 *
 * A picture kept as colour numbers (paletteTex.js) is an R8 texture, `stride`
 * bytes a row (its width rounded up to 4).  Its SHAPE (tools/art/shape-bake.mjs:
 * a height a 4 x 4 block, `qw` = stride / 4 cells a row, `qh` = ceil(h / 4)
 * rows) rides in the SAME texture, in rows laid under the picture's own:
 * four of the shape's rows side by side in each texture row (4 x qw = stride
 * bytes, no gap).  So:
 *
 *   - no texture of its own: no texture slot, no batch broken, nothing bound
 *     that is not bound already (the one program has 15 slots and the colours'
 *     atlas: all 16 of an iPhone's units);
 *   - one sixteenth more of the picture on the chip and in the page (its
 *     numbers are kept there for the CPU readers);
 *   - the program finds it from the texture's height alone: a picture of h
 *     rows has shapeRowsFor(h) = ceil(ceil(h / 4) / 4) rows under it, and the
 *     texture's H = h + shapeRowsFor(h) is a different number for every h
 *     (the picture's own height is worked back in the program, litShape.js).
 *
 * The frames of a sheet are in pixels, so Pixi's UVs over the taller texture
 * still land on the picture; the rows under it are drawn by nothing.  A CPU
 * reader (paletteDraw.js) reads rows 0..h-1 by `_btPal.h`, never the shape.
 *
 * Pure, no Pixi, no DOM: the png8 worker lays the shape in (png8Worker.js),
 * the page's thread only hands the texture over (the one-thread law).
 */

/** Rows of shape under a picture of `h` rows. */
export function shapeRowsFor(h) {
  return Math.ceil(Math.ceil(h / 4) / 4);
}

/** The picture's numbers (`idx`, stride x h) with its shape laid under them,
 *  or null when the shape does not fit this picture (made for another size). */
export function withShape(idx, stride, h, shape, qw, qh) {
  if (!idx || !shape || stride % 4 !== 0) return null;
  if (qw !== stride / 4 || qh !== Math.ceil(h / 4) || shape.length < qw * qh) return null;
  const E = shapeRowsFor(h);
  const out = new Uint8Array(stride * (h + E));
  out.set(idx.subarray(0, stride * h), 0);
  for (let qy = 0; qy < qh; qy++) {
    const row = h + (qy >> 2), col = (qy & 3) * qw;
    out.set(shape.subarray(qy * qw, qy * qw + qw), row * stride + col);
  }
  return { idx: out, shapeRows: E };
}

/** Where a picture's shape file is: `/world/shapes/<its file's name>.png`,
 *  for the Wheel's object pages and the woods' trees and the metals' rocks;
 *  null for anything else (no shape: drawn flat). */
export function shapeFileFor(url) {
  const s = String(url || '');
  const m = /\/(world\/objects|sprites\/trees|sprites\/ore)\/((?:[a-z]+-[0-9]+)|(?:wood-[a-z]+)|(?:ore-[a-z]+))\.png(\?|$)/.exec(s);
  if (!m) return null;
  if (m[1] === 'sprites/trees' && !/^wood-/.test(m[2])) return null;
  if (m[1] === 'sprites/ore' && !/^ore-/.test(m[2])) return null;
  return '/world/shapes/' + m[2] + '.png';
}

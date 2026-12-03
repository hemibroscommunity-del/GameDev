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
  if (!idx) return null;
  const tail = shapeTail(stride, h, shape, qw, qh);
  if (!tail) return null;
  const E = shapeRowsFor(h);
  const out = new Uint8Array(stride * (h + E));
  out.set(idx.subarray(0, stride * h), 0);
  out.set(tail, stride * h);
  return { idx: out, shapeRows: E };
}

/** v2.3.6961: the shape's rows ALONE, as they lie under a picture of `h` rows
 *  and `stride` bytes a row (stride x shapeRowsFor(h) bytes), or null when the
 *  shape does not fit.  A monster's strip is numbered for its colours' row
 *  on the worker or the page (picsNumbers.js), whichever, and these rows are
 *  set under it there with no arithmetic. */
export function shapeTail(stride, h, shape, qw, qh) {
  if (!shape || stride % 4 !== 0) return null;
  if (qw !== stride / 4 || qh !== Math.ceil(h / 4) || shape.length < qw * qh) return null;
  const tail = new Uint8Array(stride * shapeRowsFor(h));
  for (let qy = 0; qy < qh; qy++) {
    const row = qy >> 2, col = (qy & 3) * qw;
    tail.set(shape.subarray(qy * qw, qy * qw + qw), row * stride + col);
  }
  return tail;
}

/* ═══ v2.3.6961: A MONSTER STRIP'S SHAPE, PACKED WITH ITS FRAMES (card LIT, PR 2) ═══
   A monster's strip is cropped and packed on the reader's worker
   (stripPack.js: each frame cut to its art, the crops laid out anew); its
   shape (tools/art/shape-bake.mjs) is baked over the FILE, a block a 4 x 4,
   each frame from its own silhouette.  Every crop's corner and size is a
   multiple of 8 (trimRules.js TRIM_ALIGN) and every frame's left edge a
   multiple of 4 (the strips' frames are 128 or 256 wide), so the crops'
   blocks are moved with them whole: block for block, no resampling, no
   block that mixes two frames.  `fileQw` x `fileQh` the file's shape;
   `cells` stripPack.js's (null: the strip kept whole, n x fw wide); `w` x
   `h` the packed picture.  -> { shape, qw, qh } for shapeTail with stride
   (w + 3) & ~3, or null when it does not line up (drawn flat). */
export function packShape(fileShape, fileQw, fileQh, cells, fw, n, w, h) {
  if (!fileShape || fw % 4 !== 0 || fileShape.length < fileQw * fileQh) return null;
  const st = (w + 3) & ~3, qw = st / 4, qh = Math.ceil(h / 4);
  const out = new Uint8Array(qw * qh);
  const move = (sx, sy, bw, bh, dx, dy) => {
    for (let y = 0; y < bh; y++) {
      if (sy + y >= fileQh || dy + y >= qh) break;
      const s = (sy + y) * fileQw + sx, d = (dy + y) * qw + dx;
      out.set(fileShape.subarray(s, s + Math.min(bw, fileQw - sx, qw - dx)), d);
    }
  };
  if (!cells) {
    if (n * fw > fileQw * 4) return null;
    move(0, 0, Math.min(qw, fileQw), qh, 0, 0);
    return { shape: out, qw, qh };
  }
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (c.blank) continue;
    if ((c.tx | c.ty | c.ax | c.ay | c.w | c.h) & 3) return null;
    const sx = (i * fw + c.tx) >> 2;
    if (sx >= fileQw) return null;
    move(sx, c.ty >> 2, c.w >> 2, c.h >> 2, c.ax >> 2, c.ay >> 2);
  }
  return { shape: out, qw, qh };
}

/** Where a picture's shape file is: `/world/shapes/<its file's name>.png`,
 *  for the Wheel's object pages and the woods' trees and the metals' rocks;
 *  v2.3.6961: `/world/shapes/monsters/<its path under monsters/>.png` for a
 *  monster's strip; v2.3.6969: `/world/shapes/pets/pet-sheet.png` for the pet
 *  sheet, `/world/shapes/fx/smith-anvil.png` for the smith's anvil; v2.3.6970: the
 *  snowman's snowball's twin, `/world/shapes/monsters/snowman/snowball.png`; null for
 *  anything else (no shape: drawn flat). */
/** v2.3.7121: the carried kit's pictures (weaponSprites.js, shieldSprites.js) and their twins, by name */
const KIT_SHAPE = /\/sprites\/(?:weapons\/(?:swords|bows|staffs)|shields)\/(Sword1-256|Bamboo-256|greatsword-(?:south|southwest|east|northeast|north)|Bow2|bow-(?:south|southwest|east|northeast|north)|Wizard(?:%20| )Staff2|wood-shield-(?:front|3q|side))(?:\.p256\.png|\.webp|\.png)(\?|$)/;
/** v2.3.7121: a carried piece's shape's name: its file's, lower case, a space a dash (tools/art/shape-bake.mjs kitSources) */
export function kitShapeName(file) { return String(file).replace(/%20| /g, '-').toLowerCase(); }
export function shapeFileFor(url) {
  const s = String(url || '');
  /* v2.3.6969 (card LIT, PR 10): the pet sheet (petSprites.js), read whole as its 256-colour twin (p256.js) */
  if (/\/sprites\/pets\/pet-sheet(?:\.p256)?\.png(\?|$)/.test(s)) return '/world/shapes/pets/pet-sheet.png';
  /* v2.3.6969: and the smith's anvil (effectsRenderer.js SMITH_ANVIL), the one solid painted effect already on 256 colours */
  if (/\/sprites\/fx\/smith-anvil(?:\.p256\.png|\.webp)(\?|$)/.test(s)) return '/world/shapes/fx/smith-anvil.png';
  /* v2.3.6970 (card LIT, PR 11): the snowman's snowball, its twin read through the strip door (snowmanSprites.js) */
  if (/\/sprites\/monsters\/snowman\/snowball\.p256\.png(\?|$)/.test(s)) return '/world/shapes/monsters/snowman/snowball.png';
  /* v2.3.6973 (card LIT, PR 14): the bow's pine arrow and the box trap, their twins read whole (p256.js `lit-pieces`) */
  if (/\/sprites\/projectiles\/arrow-pine(?:\.p256)?\.png(\?|$)/.test(s)) return '/world/shapes/fx/arrow-pine.png';
  if (/\/icons\/items\/trap-box(?:\.p256\.png|\.webp)(\?|$)/.test(s)) return '/world/shapes/fx/trap-box.png';
  /* v2.3.7121 (card LIT, PR 20): the carried kit on a phone (p256.js `lit-kit`): each weapon's picture and the shield's
     three views, their twins read whole, a shape each at /world/shapes/kit/<its name, lower case, a space a dash> */
  const kit = KIT_SHAPE.exec(s);
  if (kit) return '/world/shapes/kit/' + kitShapeName(kit[1]) + '.png';
  const mm = /\/sprites\/monsters\/((?:[a-z0-9-]+\/)?[a-z0-9-]+)\.png(\?|$)/.exec(s);
  if (mm) return '/world/shapes/monsters/' + mm[1] + '.png';
  const m = /\/(world\/objects|sprites\/trees|sprites\/ore)\/((?:[a-z]+-[0-9]+)|(?:wood-[a-z]+)|(?:ore-[a-z]+))\.png(\?|$)/.exec(s);
  if (!m) return null;
  if (m[1] === 'sprites/trees' && !/^wood-/.test(m[2])) return null;
  if (m[1] === 'sprites/ore' && !/^ore-/.test(m[2])) return null;
  return '/world/shapes/' + m[2] + '.png';
}

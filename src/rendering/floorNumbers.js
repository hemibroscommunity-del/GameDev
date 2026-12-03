/* ═══ v2.3.6977: A WHEEL DUNGEON'S FLOOR AS COLOUR NUMBERS (card LIT, PR 16) ═══
 *
 * A Wheel dungeon is floored with one of its land's ground swatches
 * (game/wheelDungeons.js loadDungeonFloor: /world/ground/<name>-A.png, 1024 px,
 * already a palette PNG), tiled across the arena at the Wheel's own size.  It
 * was a TilingSprite of the picture (four bytes a pixel, mipmapped), which
 * the colour-numbers programs cannot draw, so it stayed unlit.  While the
 * world is lit the swatch is read as its numbers (paletteLoad.js, kind
 * 'floor', lit by its own colours as the Wheel's ground is) and laid as a
 * grid of plain sprites (tileRenderer.js _rebuildFloorPic): this module is the
 * grid's arithmetic, with no Pixi, so node tests it.
 */

/** Is `path` (no host, no query) a ground swatch a dungeon is floored with? */
export function isDungeonFloorPath(path) {
  return /^\/world\/ground\/[a-z]+-[0-9]+-A\.png$/.test(String(path || ''));
}

/** The grid that covers a W x H arena (game px) with a texW x texH picture at
 *  `scale` game px a picture px, from the top left as the TilingSprite laid it:
 *  [{ x, y, fw, fh }] -- where each sprite stands (game px) and how much of the
 *  picture it shows (picture px from its top left: the last column and row
 *  cut to the arena's edge).  Nothing for a size that is not a size. */
export function floorCells(W, H, texW, texH, scale) {
  const out = [];
  if (!(W > 0 && H > 0 && texW > 0 && texH > 0 && scale > 0)) return out;
  const cw = texW * scale, ch = texH * scale;
  for (let y = 0; y < H; y += ch) {
    for (let x = 0; x < W; x += cw) {
      const fw = Math.min(texW, Math.ceil((W - x) / scale)), fh = Math.min(texH, Math.ceil((H - y) / scale));
      if (fw > 0 && fh > 0) out.push({ x, y, fw, fh });
    }
  }
  return out;
}

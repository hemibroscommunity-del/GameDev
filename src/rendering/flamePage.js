// v2.3.7534: the Flame Fields page borrows the Wheel's existing palette and ground lines.
import { WORLD_CUTOFF } from '../game/worldCutoff.js';
import { Texture } from 'pixi.js';
import { litOn } from './litShape.js';
import { paletteOn, paletteStats } from './paletteTex.js';
import { destroyTextures } from './bulkTexDestroy.js';
import { paletteRowView } from './paletteDraw.js';
import { markerPage } from './worldMarkers.js';
// Only the content-pinned 248-colour Ember build has paired tree indices.
// West borrows the page and its profile. The row belongs to that page lifetime.
import { takePaletteRow, givePaletteRow, paletteAtlasSource } from './paletteTex.js';
import { litHotRow } from './litShape.js';
function bindTreeWest(sheet, _bottoms) {
  const src = sheet?.textureSource, P = src?._btPal;
  const trees = [sheet?.textures['deadtree-1'], sheet?.textures['deadtree-2']];
  if (!P || (litOn() && !P.lit) || !trees.every(t => t?.source === src && _bottoms.has(t))) return false;
  const redirect = [7,4,9,3,12,10,4,8,9,3,12,16,10,7,1,9,3,12,16,15,10,4,14,9,3,12,19,16,9,5,4,1,12,10,7,4,1,8,3,12,6,16,15,13,29,10,7,4,1,9,12,16,15,13,29,22,34,1,14,8,6,10,7,4,1,9,3,16,15,13,29,17,22,34,8,9,5,4,1,14,18,7,4,1,9,3,12,15,13,29,22,34,39,4,9,5,6,11,23,4,1,16,6,21,5,6,2,17,7,4,9,3,12,16,2,13,29,17,22,34,39,4,9,3,12,6,16,2,11,15,29,17,22,34,39,6,23,32,33,37,4,9,3,12,16,11,15,13,17,22,34,39,23,21,33,12,16,15,13,29,3,12,16,15,13,29,17,34,39,37,41,23,21,33,41,3,12,16,15,13,29,22,39,37,24,16,15,13,29,34,25,33,42,41,38,34,37,42,40,38];
  const colors = P.rgba.slice();
  for (let i = 0; i < redirect.length; i++) {
    const from = redirect[i] * 4;
    colors.set(P.rgba.subarray(from, from + 4), (48 + i) * 4);
  }
  const row = takePaletteRow(colors);
  if (row < 0) return false;
  if (litOn()) litHotRow(row, true);
  const rgba = paletteAtlasSource().resource.subarray(row * 1024, (row + 1) * 1024);
  const read = paletteRowView(src, row, rgba);
  src.once('destroy', () => {
    destroyTextures(trees.map(t => t._westTree));
    for (const t of trees) t._westTree = null;
    givePaletteRow(row);
  });
  for (const t of trees) {
    const west = new Texture({ source: src, frame: t.frame, orig: t.orig, defaultAnchor: t.defaultAnchor });
    west._treeRow = row;
    west._treeRead = read;
    _bottoms.set(west, _bottoms.get(t));
    t._westTree = west;
  }
  return true;
}
// v2.3.7534 (ART) One registered release. Keep indexed pages, shape and frame names paired.
// The flat palette shader reads the same signed frames and ground lines.
// Only the lit shader needs shape rows. A failed load keeps the marker.
export const flameRoot = '/world/ground/flame35/';
export const flameVersion = '?v=307e0b80a2-ed0c9e0bc6-0c07c08531';
export const flameImage = flameRoot + 'objects/ember-1.png' + flameVersion;
export function placedPicture(rec, ix, i) {
  const frames = rec.sheet.textures, name = ix.frame[ix.pk[i]];
  if (!ix.o.flip[i]) return frames[name];
  if (rec.flame) return frames[name]._westTree || frames[name + '-west'];
  return frames[WORLD_CUTOFF ? '~' + name : name];
}
export async function cutoffPage(ix, k, rec, loadPalettePage, _bottoms, current) {
  if (ix.pageNames[k] === 'ember-1' && ix.palette[k] && paletteOn()) {
    const sheet = await loadPalettePage(flameRoot + 'objects/ember-1.json' + flameVersion, flameImage).catch(() => null);
    if (sheet) {
      if (current() && bindTreeWest(sheet, _bottoms)) {
        rec.flame = rec.palette = true;
        paletteStats().pages++;
        const p = sheet.textureSource._btPal;
        sheet.bytes = p.stride * (p.h + p.shapeRows);
        return sheet;
      }
      sheet.destroy(true);
    }
  }
  return markerPage(ix, k);
}

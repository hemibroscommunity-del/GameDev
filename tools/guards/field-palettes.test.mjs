// The WebGL2 table, the plain-picture fallback and small inventory images
// must read the same colours. No transparency or animation cell may move.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';
import { BESTIARY } from '../../src/data/fieldArt.js';
import { readPng8Chunks } from '../../src/rendering/png8Decode.js';
import { applyFieldMaterial, paintFieldPng } from '../../src/rendering/fieldMaterials.js';

let pages = 0;
for (const { id, faces } of BESTIARY) {
  if (!faces) continue;
  let palette;
  for (const file of Object.values(faces)) {
    const png = readFileSync('public/sprites/field/' + file);
    const data = readPng8Chunks(png);
    assert.equal(data.n, 256);
    const rgb = Uint8Array.from(data.plte);
    const alpha = Uint8Array.from(data.trns);
    applyFieldMaterial('/sprites/field/' + file + '?g=1', rgb, data.trns);
    assert.deepEqual(Uint8Array.from(data.trns), alpha);
    if (palette) assert.deepEqual(rgb, palette, id);
    palette = rgb;
    const original = Buffer.from(png);
    assert(paintFieldPng(file, png), file);
    assert.deepEqual(Uint8Array.from(data.plte), rgb, file);
    const start = data.plte.byteOffset - png.byteOffset;
    const end = start + rgb.length;
    assert.equal(png.readUInt32BE(end), crc32(png.subarray(start - 4, end)), file);
    assert(png.subarray(0, start).equals(original.subarray(0, start)), file);
    assert(png.subarray(end + 4).equals(original.subarray(end + 4)), file);
    pages++;
  }
}
assert.equal(pages, 218);
// Representative hot, frosted, overcast and charged pigments.
function swatch(file, r, g, b) {
  const rgb = [r, g, b];
  applyFieldMaterial(file + '-S-abc.png', rgb, [255]);
  return rgb;
}
const [r, , b] = swatch('M005', 248, 159, 17);
assert(b > r + 100, 'blue kiln');
const [red, , blue] = swatch('M006', 248, 159, 17);
assert(red > blue + 100, 'orange newt');
assert.notDeepEqual(swatch('M009', 191, 202, 212), swatch('M012', 191, 202, 212));
const cloud = swatch('M016', 169, 112, 82);
assert(Math.max(...cloud) < 135 && Math.max(...cloud) - Math.min(...cloud) < 50, 'storm grey');
assert.notDeepEqual(swatch('M021', 255, 198, 18), swatch('M023', 255, 198, 18));
// v2.3.7484. Use the previous live glow swatches as references. The kiln's
// iron can change without tinting the fire underneath it or the strike cues.
for (const [id, glow] of [
  ['M005', [27, 234, 250]], ['M006', [254, 209, 33]], ['M007', [254, 140, 32]],
]) assert.deepEqual(swatch(id, 248, 159, 17), glow, id);
assert.deepEqual(swatch('M021', 255, 198, 18), [255, 242, 143], 'volt hare');
assert.deepEqual(swatch('M023', 255, 198, 18), [173, 254, 241], 'arc eel');
const shade = swatch('M005', 43, 38, 47);
const glint = swatch('M005', 176, 162, 170);
assert(glint.every((v, i) => v - shade[i] >= 95), 'separate shell reflections from crevices');
const moss = swatch('M029', 168, 192, 44);
const tip = swatch('M030', 227, 243, 41);
assert(moss[1] > moss[0] && moss[1] - moss[2] < 140 && tip[1] > moss[1] + 45, 'muted moss, luminous toxin');
console.log(pages, 'monster pages match in indexed and picture mode with unchanged alpha and pixel indices.');

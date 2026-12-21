// From the repository root, run node tools/art/field-portraits.mjs after
// changing a species' materials. Use --check to verify without writing.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { decode, encode } from '../png.mjs';
import { BESTIARY } from '../../src/data/fieldArt.js';
import { paintedSheet } from './field-palette.mjs';

const file = 'public/sprites/bestiary/portraits.png';
const atlas = decode(readFileSync(file));
const n = 96;
assert.equal(atlas.width, 6 * n);
assert.equal(atlas.height, 6 * n);
const check = process.argv.includes('--check');
let count = 0;
for (const { id, faces } of BESTIARY) {
  // Four species have their own native painted portraits.
  if (!faces) continue;
  const index = Number(id.slice(1));
  const sheet = decode(paintedSheet(faces.S || faces.ANY));
  const origin = (Math.floor(index / 6) * atlas.width + index % 6) * n * 4;
  for (let y = 0; y < n; y++) {
    const at = origin + y * atlas.width * 4;
    const row = sheet.data.subarray(y * sheet.width * 4, y * sheet.width * 4 + n * 4);
    if (check) assert.deepEqual(atlas.data.subarray(at, at + n * 4), row, id);
    else atlas.data.set(row, at);
  }
  count++;
}
if (!check) writeFileSync(file, encode(atlas));
console.log(count, 'field portraits match the first south-facing idle frame.');

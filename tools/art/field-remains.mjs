/* From the repository root: node tools/art/field-remains.mjs (ImageMagick).
   A bag slot and a pile must survive the release of a 96px animation page.
   Extract the actual remains, centred and losslessly encoded. */
import { paintedSheet } from './field-palette.mjs';
import { execFileSync } from 'node:child_process';
import { BESTIARY } from '../../src/data/fieldArt.js';
import { fieldRemains } from '../../src/data/remains.js';

// A few elemental creatures dissolve to individual flecks by cell 67.
// Use the last death pose with a readable silhouette in a small bag slot.
const pose = { M014: 28, M015: 25, M024: 28 };
for (const { id, faces } of BESTIARY) {
  const drop = fieldRemains(id);
  if (!drop || drop.key !== id.toLowerCase() + '-remnants') continue;
  const frame = pose[id] ?? 67;
  const [file, cell] = id === 'M022'
    ? ['public/sprites/monsters/storm-eye/death.png', '256x256+2048+0']
    : ['png:-', '96x96+' + (frame % 9) * 96 + '+' + Math.floor(frame / 9) * 96];
  execFileSync('convert', [file, '-crop', cell, '+repage', '-trim', '+repage', '-resize', '90x90',
    '-gravity', 'center', '-background', 'none', '-extent', '96x96', '-strip',
    '-define', 'webp:lossless=true', 'public' + drop.icon], { input: faces ? paintedSheet(faces.S || faces.ANY) : undefined });
}

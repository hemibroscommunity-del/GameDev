#!/usr/bin/env node
/* ═══ v2.3.7092 (card ART, part 8): MEASURE GROUND PICTURES FOR THE GAME'S LIGHT ═══
 *
 *   node tools/art/ground-measure.mjs [file.png ...] [--json]
 *
 * With no files, every ground picture the game lays (public/world/ground/
 * <id>-A.png and -B.png).  Each picture's light and dark, the share that
 * takes a step of the game's light, whether its detail runs one way, its
 * accents, and the verdict (public/tools/style/groundMeasure.js, the Ground
 * Studio's own measure).  A picture fresh from ChatGPT, not yet through the
 * Studio, reads a little differently: the Studio measures the tile it makes.
 * Reads only.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { decodePNG } from '../world/png.mjs';
import { measureGround, FLAT_SPREAD, FLAT_LIT } from '../../public/tools/style/groundMeasure.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const json = args.includes('--json');
let files = args.filter((a) => !a.startsWith('--'));
if (!files.length) {
  const dir = path.join(ROOT, 'public/world/ground');
  files = fs.readdirSync(dir).filter((f) => /-[AB]\.png$/.test(f)).sort().map((f) => path.join(dir, f));
}
const rows = [];
for (const f of files) {
  const png = decodePNG(fs.readFileSync(f));
  const m = measureGround(png.data || png.rgba || png.pixels, png.width, png.height);
  rows.push({ file: path.relative(ROOT, path.resolve(f)), ...m });
}
if (json) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }
console.log(`flat under ${FLAT_SPREAD} light and dark or ${Math.round(FLAT_LIT * 100)}% taking the light\n`);
console.log('picture'.padEnd(48) + 'light&dark  takes  lean(coh,deg)  accents  verdict');
for (const r of rows) {
  console.log(r.file.replace('public/world/ground/', '').padEnd(48) + String(r.spread).padEnd(12) + (Math.round(r.lit * 100) + '%').padEnd(7)
    + `${r.lean.coherence},${r.lean.deg}`.padEnd(15) + String(r.accents).padEnd(9) + r.verdict + (r.lean.oneWay ? ' (runs one way)' : ''));
}
const flat = rows.filter((r) => r.flat).length;
console.log(`\n${rows.length} pictures, ${flat} too flat`);

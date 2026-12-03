/* ═══ v2.3.7094 (card ART, part 10): THE GROUND'S PROMPTS ARE PAINTED ═══
 *
 * The owner decided the world's look at 06:19 UTC 2026-12-03: *"Change now"*
 * (the world becomes painted).  The Ground Studio's ground prompts
 * (public/tools/ground/prompts.js promptFor) now carry the painted words of
 * public/tools/style/bible.js (PAINTED_GROUND_STYLE, its quiet lines and the
 * painted style key), the plan's 3c corrected by the trial (docs/ART-REMAKE-
 * PLAN.md 11a).  BroTown's seven, whole, are in docs/plan/census/
 * ART-first-evening.md, which the owner pastes from:
 *
 *   1. the Studio writes each of the seven EXACTLY as that page has it (a
 *      change to the words changes both, in the same PR);
 *   2. every ground prompt (not the water's) is painted: the painted
 *      paragraph, "strong light and dark at the small scale", the painted
 *      key, and none of the HD words or "broad, smooth areas" (which asked
 *      for flat);
 *   3. the water keeps its HD words until the waters are remade (plan 11b
 *      step 5);
 *   4. the sizes do not change: 2 picture px a game px, the 1024 px tile.
 *
 * Imports nothing from server/src (a tools-only check).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promptFor } from '../../public/tools/ground/prompts.js';
import { groundCatalog } from '../../public/tools/world/core/ground.js';
import { PLAN } from '../../public/tools/world/plan.js';
import { PIXEL } from '../../public/tools/style/bible.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let fails = 0;
const check = (name, ok, info) => { if (ok) console.log('ok   ' + name); else { fails++; console.log('FAIL ' + name, info === undefined ? '' : JSON.stringify(info)); } };

const cat = groundCatalog(PLAN);
/* 1 */
const doc = fs.readFileSync(path.join(ROOT, 'docs/plan/census/ART-first-evening.md'), 'utf8');
const re = /\*\*Picture \d+: [^*]+\*\* \(the ground `([a-z-]+)`\)\s*\n\s*```text\n([\s\S]*?)\n```/g;
let m, n = 0;
const differ = [];
while ((m = re.exec(doc))) {
  n++;
  const e = cat.find((c) => c.id === m[1]);
  if (!e || promptFor(e) !== m[2]) differ.push(m[1]);
}
check(`1: the Studio writes BroTown's ${n} ground prompts exactly as ART-first-evening.md has them`, n === 7 && differ.length === 0, { n, differ });

/* 2, 3 */
const grounds = cat.filter((e) => !e.water), waters = cat.filter((e) => e.water);
const bad = grounds.filter((e) => {
  const p = promptFor(e);
  return !/BroTown painted style/.test(p) || !/Strong light and dark at the small scale/.test(p) || !/painted style key/.test(p)
    || /HD pixel art|broad, smooth areas|pixel size/.test(p);
}).map((e) => e.id);
check(`2: every ground prompt (${grounds.length}) is painted, none with the HD words or "broad, smooth areas"`, grounds.length > 40 && bad.length === 0, bad);
check(`3: the water's ${waters.length} keep their HD words until the waters are remade`, waters.length === 3 && waters.every((e) => /BroTown HD pixel art/.test(promptFor(e))));

/* 4 */
check('4: the sizes do not change: 2 picture px a game px, a 1024 px tile', PIXEL.gamePxPerArtPx === 0.5 && PIXEL.groundTile === 1024, { gpa: PIXEL.gamePxPerArtPx, tile: PIXEL.groundTile });

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nground-prompts: all passed');

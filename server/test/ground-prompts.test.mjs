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
 *   1. the Studio writes six of the seven EXACTLY as that page has them, and
 *      the meadow exactly as docs/plan/census/ART-brotown-evenings.md has it
 *      ("The meadow, with the four lessons in it": the trial's lessons, the
 *      Studio's own line for that ground, never the plan's brief) -- a change
 *      to the words changes both, in the same PR;
 *   2. every ground prompt (not the water's) is painted: the painted
 *      paragraph, "strong light and dark at the small scale", the painted
 *      key, and none of the HD words or "broad, smooth areas" (which asked
 *      for flat);
 *   3. the water keeps its HD words until the waters are remade (plan 11b
 *      step 5);
 *   4. the sizes do not change: 2 picture px a game px, the 1024 px tile;
 *   5. (v2.3.7162) the meadow's two grass sentences in every grassy ground's
 *      prompt, straight after its brief, not the town's yards.
 *
 * Imports nothing from server/src (a tools-only check).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promptFor, GRASS_GROUNDS } from '../../public/tools/ground/prompts.js';
import { groundCatalog } from '../../public/tools/world/core/ground.js';
import { PLAN } from '../../public/tools/world/plan.js';
import { PIXEL } from '../../public/tools/style/bible.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let fails = 0;
const check = (name, ok, info) => { if (ok) console.log('ok   ' + name); else { fails++; console.log('FAIL ' + name, info === undefined ? '' : JSON.stringify(info)); } };

const cat = groundCatalog(PLAN);
/* 1: the first evening's page for six grounds; the meadow from the evenings'
   page, which replaces its Picture 1 with the trial's lessons in it */
const doc = fs.readFileSync(path.join(ROOT, 'docs/plan/census/ART-first-evening.md'), 'utf8');
const re = /\*\*Picture \d+: [^*]+\*\* \(the ground `([a-z-]+)`\)\s*\n\s*```text\n([\s\S]*?)\n```/g;
let m, n = 0;
const differ = [];
while ((m = re.exec(doc))) {
  if (m[1] === 'commons') continue;
  n++;
  const e = cat.find((c) => c.id === m[1]);
  if (!e || promptFor(e) !== m[2]) differ.push(m[1]);
}
check(`1: the Studio writes BroTown's ${n} other grounds' prompts exactly as ART-first-evening.md has them`, n === 6 && differ.length === 0, { n, differ });
const ev = fs.readFileSync(path.join(ROOT, 'docs/plan/census/ART-brotown-evenings.md'), 'utf8');
const mm = /\*\*The meadow, with the four lessons in it\*\* \(the ground `commons`[^\n]*\n\s*```text\n([\s\S]*?)\n```/.exec(ev);
const meadow = promptFor(cat.find((c) => c.id === 'commons'));
check('1: ...and the meadow exactly as ART-brotown-evenings.md has it, the four lessons in it', !!mm && meadow === mm[1], mm ? null : 'block not found');

/* 2, 3 */
const grounds = cat.filter((e) => !e.water), waters = cat.filter((e) => e.water);
const bad = grounds.filter((e) => {
  const p = promptFor(e);
  return !/BroTown painted style/.test(p) || !/Strong light and dark at the small scale/.test(p) || !/painted style key/.test(p)
    || /HD pixel art|broad, smooth areas|pixel size/.test(p);
}).map((e) => e.id);
check(`2: every ground prompt (${grounds.length}) is painted, none with the HD words or "broad, smooth areas"`, grounds.length > 40 && bad.length === 0, bad);
check(`3: the water's ${waters.length} keep their HD words until the waters are remade`, waters.length === 3 && waters.every((e) => /BroTown HD pixel art/.test(promptFor(e))));

/* 5 (v2.3.7162): the grass line -- the meadow's two grass sentences in every
   grassy ground's prompt, straight after its brief; not the town's yards */
const GRASS = 'Between one clump and the gap beside it the tone steps clearly, a visible step and not a soft fade, and neighbouring clumps differ a little in tone from each other. The blades point every which way: no lean to one side and no diagonal grain.';
const missing = GRASS_GROUNDS.filter((id) => { const e = cat.find((c) => c.id === id); return !e || !promptFor(e).includes(`${e.brief}. ${GRASS} `); });
const yard = promptFor(cat.find((c) => c.id === 'town-yard'));
check(`5: the grass line in every grassy ground's prompt (${GRASS_GROUNDS.join(', ')}), not the town's yards`, GRASS_GROUNDS.length === 7 && missing.length === 0 && !yard.includes(GRASS), { missing });

/* 4 */
check('4: the sizes do not change: 2 picture px a game px, a 1024 px tile', PIXEL.gamePxPerArtPx === 0.5 && PIXEL.groundTile === 1024, { gpa: PIXEL.gamePxPerArtPx, tile: PIXEL.groundTile });

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nground-prompts: all passed');

/* ═══ v2.3.6969: LIT 2D, THE PETS AND THE ANVIL (card LIT, PR 10) ═══
 *
 * The page's rules for the pets lit (src/rendering/litLayout.js, p256.js,
 * stripRead.js, png8Worker.js; tools/art/shape-bake.mjs): it imports nothing
 * from server/src, deploys nothing, and no Pixi.
 *
 *   §1 the pet sheet has a shape, baked over its 256-colour twin, a cell a
 *      frame, the size the program reads (litLayout.js);
 *   §2 the shape lies under the whole sheet, block for block (packShape with
 *      no cells: the sheet read whole);
 *   §3 the reader asks for it with a picture read whole, only when named,
 *      and the worker reads it then;
 *   §4 p256.js names it for the pet sheet and the smith's anvil only, and
 *      not while flat (`?lit=0` through litShapeUrl; `?litpets=0`, `?litfx=0`
 *      their own off-ramps);
 *   §5 the bake makes both;
 *   §6 the anvil's shape fits its twin (one frame, an object's dome).
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-10.md):
 *   D1 the worker still refusing a whole picture's shape: §3c;  D2 every p256
 *   twin asking for a shape: §4a;  D3 the off-ramp the wrong way round: §4c.
 */
import { readFileSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}
const ROOT = new URL('../../', import.meta.url).pathname;
const read = (p) => readFileSync(ROOT + p, 'utf8');

const { shapeFileFor, packShape, shapeTail, shapeRowsFor } = await import(ROOT + 'src/rendering/litLayout.js');
const { decodePng8 } = await import(ROOT + 'src/rendering/png8Decode.js');

console.log('§1 the pet sheet has a shape');
check('§1a the sheet and its twin both name the shape', shapeFileFor('/sprites/pets/pet-sheet.png?v=2.3.4359') === '/world/shapes/pets/pet-sheet.png'
  && shapeFileFor('/sprites/pets/pet-sheet.p256.png') === '/world/shapes/pets/pet-sheet.png');
check('§1b a pet\'s portrait or another sheet names none', shapeFileFor('/sprites/pets/other.png') === null && shapeFileFor('/sprites/pets/pet-sheet.png.bak') === null);
const twinBytes = readFileSync(ROOT + 'public/sprites/pets/pet-sheet.p256.png');
const shapeFile = ROOT + 'public/world/shapes/pets/pet-sheet.png';
check('§1c the shape file is there', existsSync(shapeFile));
const inflate = async (z) => new Uint8Array(inflateSync(z));
const twin = await decodePng8(new Uint8Array(twinBytes), inflate, 1);
const sh = existsSync(shapeFile) ? await decodePng8(new Uint8Array(readFileSync(shapeFile)), inflate, 1) : null;
check('§1d the shape is the twin\'s, a quarter each way', !!(twin && sh && sh.w === Math.ceil(twin.stride / 4) && sh.h === Math.ceil(twin.h / 4)),
  { twin: twin && [twin.w, twin.h, twin.stride], shape: sh && [sh.w, sh.h] });
/* every cell of art has height under it, the see-through none */
let solidBlocks = 0, raised = 0, bareRaised = 0;
if (twin && sh) {
  for (let qy = 0; qy < sh.h; qy++) for (let qx = 0; qx < sh.w; qx++) {
    let solid = 0;
    for (let y = qy * 4; y < qy * 4 + 4 && y < twin.h; y++) for (let x = qx * 4; x < qx * 4 + 4 && x < twin.w; x++) if (twin.alpha[twin.idx[y * twin.stride + x]] >= 128) solid++;
    const v = sh.idx[qy * sh.w + qx];
    if (solid >= 12) { solidBlocks++; if (v > 0) raised++; }
    if (solid === 0 && v > 0) bareRaised++;
  }
}
check('§1e the pets\' bodies rise (most solid blocks have height)', solidBlocks > 500 && raised / solidBlocks > 0.9, { solidBlocks, raised });
check('§1f nothing rises where the sheet is see-through', bareRaised === 0, { bareRaised });

console.log('§2 the shape lies under the whole sheet');
const st = (twin.w + 3) & ~3;
const packed = sh ? packShape(sh.idx, sh.w, sh.h, null, twin.w, 1, twin.w, twin.h) : null;
check('§2a packed with no cells (read whole), block for block', !!packed && packed.qw === st / 4 && packed.qh === Math.ceil(twin.h / 4)
  && packed.shape.every((v, i) => v === sh.idx[i]));
const tail = packed ? shapeTail(st, twin.h, packed.shape, packed.qw, packed.qh) : null;
check('§2b its rows under the sheet: a sixteenth more', !!tail && tail.length === st * shapeRowsFor(twin.h) && shapeRowsFor(twin.h) === Math.ceil(twin.h / 16),
  { rows: shapeRowsFor(twin.h), h: twin.h });

console.log('§3 the reader and the worker');
const sr = read('src/rendering/stripRead.js');
check('§3a readWhole takes the shape\'s address', /export function readWhole\(url, rows, shape\)/.test(sr));
check('§3b a whole read sends it only when named', /if \(whole\) \{ msg\.whole = true; if \(typeof whole === 'string'\) msg\.shape = whole; \}/.test(sr));
const wk = read('src/rendering/png8Worker.js');
check('§3c the worker reads a whole picture\'s shape too (D1)', /const shapeP = typeof m\.shape === 'string' \? readShape\(m\.shape\) : null;/.test(wk)
  && !/!m\.whole && typeof m\.shape/.test(wk));

console.log('§4 p256.js names it for the pet sheet only');
const p = read('src/rendering/p256.js');
/* v2.3.6973 (card LIT, PR 14): and the pine arrow and the box trap (LIT_PIECES), under `?litfx` with the anvil */
check('§4a the shape asked only for the pet sheet, the anvil and the lit pieces (D2)', /const shape = litWholeShapeUrl\(pathOf\(url\), twin\);/.test(p)
  /* v2.3.7121 (card LIT, PR 20): + the carried kit (LIT_KIT), under `?litfx` with them */
  && /if \(!\(PET_SHEET_P\.test\(path\) \? LIT_PETS : \(SMITH_ANVIL_P\.test\(path\) \|\| LIT_PIECES\.test\(path\) \|\| LIT_KIT\.test\(path\)\) \? LIT_FX : false\)\) return null;/.test(p)
  && /const LIT_PIECES = \/\^\\\/\(\?:sprites\\\/projectiles\\\/arrow-pine\\\.png\|icons\\\/items\\\/trap-box\\\.webp\)\$\/;/.test(p));
check('§4b through litShapeUrl: none while flat (`?lit=0`, a software chip)', /function litWholeShapeUrl\(path, twin\) \{[\s\S]{0,300}litShapeUrl\(twin\)/.test(p));
check('§4c `?litpets=0` and `?litfx=0` hold them flat (D3)', /const LIT_PETS = !sw\('litpets'\);/.test(p) && /const LIT_FX = !sw\('litfx'\);/.test(p));
check('§4d the rows handed to the page\'s numbering', /stripShapeNext\(String\(url\), m\);/.test(p));
const swRows = read('tools/guards/lib/switches.mjs');
check('§4e `?litpets` and `?litfx` are rows of the switch table', /name: '\?litpets', side: 'page'[^\n]*thrown: '=0'/.test(swRows) && /name: '\?litfx', side: 'page'[^\n]*thrown: '=0'/.test(swRows));
check('§4f no other p256 picture names a shape', ['/sprites/fx/portal-beam.webp', '/sprites/effects/arrow-blast-v1.webp', '/sprites/fx/snow-footprints.webp', '/sprites/effects/rocks-burst-v1.webp'].every((u) => shapeFileFor(u) === null));

console.log('§5 the bake');
const bake = read('tools/art/shape-bake.mjs');
check('§5a the bake makes it (petSources over the twin, the monsters\' dome)', /monsterSources\(\), petSources\(\)/.test(bake)
  && /name: 'pets\/pet-sheet', png: twin, frames, building: false, monster: true/.test(bake));

check('§5b and the anvil (one frame, an object\'s dome)', /name: 'fx\/smith-anvil', png: anvil, frames: null, building: false/.test(bake));

console.log('§6 the anvil');
check('§6a the anvil and its twin name its shape', shapeFileFor('/sprites/fx/smith-anvil.webp?v=2.3.3493') === '/world/shapes/fx/smith-anvil.png'
  && shapeFileFor('/sprites/fx/smith-anvil.p256.png') === '/world/shapes/fx/smith-anvil.png');
const aTwin = await decodePng8(new Uint8Array(readFileSync(ROOT + 'public/sprites/fx/smith-anvil.p256.png')), inflate, 1);
const aFile = ROOT + 'public/world/shapes/fx/smith-anvil.png';
const aSh = existsSync(aFile) ? await decodePng8(new Uint8Array(readFileSync(aFile)), inflate, 1) : null;
check('§6b its shape a quarter of the twin each way', !!(aTwin && aSh && aSh.w === aTwin.stride / 4 && aSh.h === Math.ceil(aTwin.h / 4)), { twin: aTwin && [aTwin.w, aTwin.h, aTwin.stride], shape: aSh && [aSh.w, aSh.h] });
const aPacked = aSh ? packShape(aSh.idx, aSh.w, aSh.h, null, aTwin.w, 1, aTwin.w, aTwin.h) : null;
check('§6c laid under it whole', !!aPacked && !!shapeTail((aTwin.w + 3) & ~3, aTwin.h, aPacked.shape, aPacked.qw, aPacked.qh));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

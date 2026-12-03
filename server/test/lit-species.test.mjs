/* ═══ v2.3.6972: LIT 2D, THE SPECIES' FACE PIECES (card LIT, PR 13) ═══
 *
 * The page's rules for part 13 of lit 2D: the monkey's (and the alien's)
 * face piece and its per-frame overlays drawn from colour numbers (the set
 * 'species', tools/art/species-bake.mjs) by the LIT look program on a phone,
 * the fur on the body's own skin role, lit by its shape; the recoloured
 * full-colour copy everywhere else.  It imports nothing from server/src,
 * deploys nothing.
 *
 *   §1 the bake is fresh (species-bake.mjs --check: every texel against the
 *      game's own composition at four skins, and the files on disk);
 *   §2 the set: the body's skin role (the bodyheads' entry 1, ref 149), a
 *      sheet a species for its anchored facings and one a per-frame overlay
 *      strip, each cell its overlay frame's rectangle;
 *   §3 the shapes' file covers every sheet of the set (lookShapeOffsets);
 *   §4 the gate: lit only while the lit look program draws, the set loaded
 *      only then (litOnly), `?litspecies=0` never registers it, the copy
 *      asked for only when the lit build is not served;
 *   §5 the switch's row.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-13.md):
 *   D1 the lit build with no gate on the lit program (`?lit=0` no longer
 *      today's picture): §4a;  D2 the set loaded while flat (0.8 MB on a
 *      flat phone for nothing): §4b;  D3 the fur on a role of its own (a row
 *      more a skin, and its colour not the body's): §2a;  D4 the light on the
 *      wrong side: mp-litlook species.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import { decodePng8 } from '../../src/rendering/png8Decode.js';
import { lookShapeOffsets, LOOK_SHAPE_FILE_W } from '../../src/rendering/lookUnpack.js';

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}
const ROOT = new URL('../../', import.meta.url).pathname;
const read = (f) => readFileSync(join(ROOT, f), 'utf8');

console.log('§1 the bake is fresh');
{
  const r = spawnSync('node', ['tools/art/species-bake.mjs', '--check'], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
  const said = ((r.stdout || '') + (r.stderr || '')).trim().split('\n');
  check('1a species-bake.mjs --check: every texel against the composition, and the files on disk', r.status === 0, said.slice(-4));
  check('1b no sheet off by a texel', !said.some((l) => /^BAD /.test(l)), said.filter((l) => /^BAD /.test(l)));
}

console.log('§2 the set');
const man = JSON.parse(read('public/sprites/look/species/roles.json'));
{
  const bh = JSON.parse(read('public/sprites/look/bodyheads/roles.json'));
  check('2a one role, the body\'s skin (the bodyheads\' entry and ref: the same row colours both)',
    man.kind === 'body' && man.roleDefs.length === 1 && JSON.stringify(man.roleDefs[0]) === JSON.stringify(bh.roleDefs[0]) && bh.roleDefs[0].entry === 1 && bh.roleDefs[0].ref === 149, { mine: man.roleDefs, bodyheads: bh.roleDefs });
  check('2b 8 bits, a few dozen colours a sheet at most', man.bits === 8 && Object.values(man.sheets).every((e) => e.entries <= 256), null);
  const SRC = join(ROOT, 'public/sprites/traits/species');
  const missing = [], badCells = [];
  for (const id of readdirSync(SRC)) {
    const mf = join(SRC, id, 'meta.json');
    if (!existsSync(mf)) continue;
    const meta = JSON.parse(readFileSync(mf, 'utf8'));
    const e = man.sheets[id];
    const want = Object.keys(meta.anchors || {});
    if (!e || want.some((d) => !e.dirs.includes(d)) || e.cells.length !== e.dirs.length || e.fw !== 256) missing.push(id);
    for (const k of Object.keys(meta.frameOverlays || {})) {
      const s = man.sheets[id + '@' + k];
      if (!s) { missing.push(id + '@' + k); continue; }
      const rects = meta.frameOverlays[k];
      const keys = Object.keys(rects).map(Number).sort((a, b) => a - b);
      if (JSON.stringify(s.frames) !== JSON.stringify(keys)) badCells.push(id + '@' + k + ' frames');
      s.frames.forEach((f, i) => { const [sx, sy, w, h] = rects[f]; const c = s.cells[i]; if (!c || c[0] !== sx || c[1] !== sy || c[2] !== -1 || c[4] !== w || c[5] !== h) badCells.push(id + '@' + k + '#' + f); });
    }
  }
  check('2c a sheet a species (its anchored facings, a 256 frame) and one a per-frame overlay strip', missing.length === 0, missing);
  check('2d each strip\'s cells are its overlay frames\' rectangles, untrimmed, in the frames\' order', badCells.length === 0, badCells.slice(0, 8));
  check('2e the art each sheet was made from is named (role-bake.mjs --hashes reads it: precheck look-roles)', Object.values(man.sheets).every((e) => e.artFiles && e.artFiles.length && /^[0-9a-f]{16}$/.test(e.art)) && man.codeFiles.includes('src/rendering/bodyRecolor.js'), null);
}

console.log('§3 the shapes');
{
  const png = await decodePng8(new Uint8Array(readFileSync(join(ROOT, 'public/world/shapes/look/species.png'))), async (z) => new Uint8Array(inflateSync(z)), 1);
  const off = lookShapeOffsets(man);
  check('3a the set\'s shapes file covers every sheet (a byte a 4 x 4 block)', !!png && png.w === LOOK_SHAPE_FILE_W && png.w * png.h >= off.total && png.h === Math.max(1, Math.ceil(off.total / LOOK_SHAPE_FILE_W)), { w: png && png.w, h: png && png.h, total: off.total });
}

console.log('§4 the gate');
{
  const sa = read('src/rendering/traits/speciesArt.js');
  const lp = read('src/rendering/lookPalette.js');
  const fn = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) return ''; let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } return ''; };
  const lb = fn(sa, '_litBuild');
  check('4a the lit build only while the lit look program draws and the switch is not thrown, before any number is asked',
    /if \(!_litOn \|\| !lookLitDrawing\(\) \|\| !lookHas\(LIT_SET, id\)\) return null;/.test(lb) && lb.indexOf('lookLitDrawing()') < lb.indexOf('getLookPartFrames'), lb.slice(0, 200));
  const ls = fn(lp, 'loadSet');
  check('4b a lit-only set is not loaded while flat (nothing fetched, nothing on the chip)',
    /if \(s\.litOnly && !\(shaped != null \? shaped : lookLit\(\)\)\) return false;/.test(ls) && ls.indexOf('s.litOnly') < ls.indexOf('manifestOf'), ls.slice(0, 300));
  check('4c `?litspecies=0` never registers the set; registered lit-only',
    /const _litOn = !sw\('litspecies'\);\nif \(_litOn\) registerLookSheets\(LIT_SET, '\/sprites\/look\/species\/roles\.json', \{ litOnly: true \}\);/.test(sa), null);
  const gb = fn(sa, 'getSpeciesBuild');
  check('4d the copy is made only when the lit build is not served', gb.indexOf('_litBuild(') > 0 && gb.indexOf('_litBuild(') < gb.indexOf('_compose('), null);
  check('4e the lit build is whole or not at all (a strip the set lacks: the copy)', /for \(const k of strips\) if \(!lookHas\(LIT_SET, id \+ '@' \+ k\)\) \{ _litStats\.fellBack\+\+; return null; \}/.test(lb), null);
  check('4f the hit, mine and fish strips take the pose\'s skin floor, as the copies did', /poseSkinTarget\(target, k\.split\('-'\)\[0\]\)/.test(lb), null);
}

console.log('§5 the switch');
{
  check('5a `?litspecies` in the switch table and the page\'s forms', /\{ name: '\?litspecies',[^\n]*thrown: '=0'/.test(read('tools/guards/lib/switches.mjs')) && /'litspecies': '0'/.test(read('src/game/switches.js')), null);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

/* ═══ v2.3.7122: LIT 2D, THE COSMETIC CAPE AND ITS HOOD (card LIT, PR 21) ═══
 *
 * The page's rules for part 21 of lit 2D: the cape, the last worn piece
 * drawn flat on a phone and a computer alike (LIT-15.md part 19's list, item
 * 2: five stills a cape and three hood halves, plain full-colour pictures,
 * capeSprites.js).  Its stills are baked once as the set 'cape'
 * (lookSets/cape.js through tools/art/role-bake.mjs, no roles; its shapes by
 * tools/art/shape-bake.mjs); a lit phone draws them from the numbers as
 * drawn, a computer's lit form is told each still's sheet as it loads.  It
 * imports nothing from server/src, deploys nothing.  Pixi is stood in as
 * lit-desk-fire.test does; the page is a computer's (`?lookpalette=0`).
 *
 *   §1 the set holds every still the game loads, one 256 frame each, no
 *      roles, each cut to 256 colours within the law's bar;
 *   §2 each still's whole picture (Assets: its own 256, no trim) lands on
 *      its sheet's one cell (a computer);
 *   §3 a computer: a still is told 'cape/<sheet>' where it loads, the hood's
 *      hair mask never (a mask is sampled), the set read behind `?litcape=0`;
 *   §4 a phone: the set registered lit-only (never loaded flat), the numbers
 *      handed out only while the lit look program draws, the picture
 *      otherwise (never a blank), behind `?litcape=0`;
 *   §5 the cape's size read off the WHOLE frame (orig), not its art's box;
 *   §6 the shapes on file.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-21.md):
 *   D1 the numbers handed out with no gate on the lit program (`?lit=0` no
 *      longer today's picture): §4b;
 *   D2 the cape sized by its frame (a lit still is cut to its art: the cape
 *      drawn 2.3 to 4 times too wide): §5a;
 *   D3 the hood's hair mask told a sheet (the set has none: a mask lit): §3b;
 *   D4 the light on the wrong side: mp-litlook cape (by reading the pictures).
 */
import { register } from 'node:module';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}

const SRC = new URL('../../src/', import.meta.url).pathname;
const ROOT = new URL('../../', import.meta.url).pathname;
const pixiNames = new Set();
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(m?js|jsx)$/.test(e.name)) {
      for (const m of readFileSync(p, 'utf8').matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]pixi\.js['"]/g)) {
        for (const part of m[1].split(',')) { const n = part.trim().split(/\s+as\s+/)[0].trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) pixiNames.add(n); }
      }
    }
  }
})(SRC);
const PIXI_STUB = 'const noop = () => {};\n'
  + 'const made = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (typeof k === "symbol" ? undefined : noop)) });\n'
  + 'const P = new Proxy(function () {}, { get: (t, k) => (k === "prototype" ? t.prototype : (typeof k === "symbol" ? undefined : P)), apply: () => P, construct: () => made() });\n'
  + [...pixiNames].map((n) => `export const ${n} = P;`).join('\n') + '\nexport default P;';
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) {
     if (s === 'pixi.js') return { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(PIXI_STUB)}), shortCircuit: true };
     return next(s, c);
   }`));

/* a computer's page: the look program not drawing, so stills are told */
globalThis.location = { search: '?lookpalette=0' };
const D = await import('../../src/rendering/litDesk.js');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const m = JSON.parse(read('public/sprites/look/cape/roles.json'));
const capeSrc = read('src/rendering/capeSprites.js');
const litSrc = read('src/rendering/litDesk.js');
const erSrc = [...readSystem('render').values()].join('\n');   /* the renderer's files, read by system (tests-by-system) */
const setSrc = read('src/rendering/lookSets/cape.js');

/* the stills the game loads (capeSprites.js preloadCapes), by the set's sheet names */
const capes = JSON.parse((capeSrc.match(/export const CAPE_IDS = (\[[^\]]*\])/) || [])[1].replace(/'/g, '"'));
const facings = JSON.parse((capeSrc.match(/for \(const d of (\[[^\]]*\])\) files\[`\$\{id\}\|\$\{d\}`\]/) || [])[1].replace(/'/g, '"'));
const split = JSON.parse((capeSrc.match(/const SPLIT_DIRS = (\[[^\]]*\])/) || [])[1].replace(/'/g, '"'));
const want = [];
for (const id of capes) {
  for (const d of facings) want.push([id + '-' + d, `public/sprites/traits/cape/${id}/${d}.png`]);
  for (const d of split) want.push([id + '-hood-' + d, `public/sprites/traits/cape/${id}/hood/${d}.png`]);
}

/* §1 the set */
{
  const names = Object.keys(m.sheets).sort();
  check('§1a the set \'cape\' holds every still the game loads (five facings and the hood halves a cape)', names.join() === want.map((w) => w[0]).sort().join() && want.length === 8, { names, want });
  check('§1b each a 256 x 256 frame, one a sheet, every pixel kept (no roles: drawn as painted)', m.roles.join() === 'keep' && m.roleDefs.length === 0 && m.fw === 256 && m.fh === 256
    && Object.values(m.sheets).every((e) => e.frames === 1 && e.cells.length === 1 && !e.fw), m.roles);
  check('§1c each sheet baked from the file the game loads', want.every(([s, f]) => m.sheets[s] && m.sheets[s].artFiles.join() === f), want);
  const worst = Math.max(...Object.values(m.sheets).map((e) => (e.quant ? e.quant.worstMoved : 0)));
  check('§1d each cut to 256 colours or fewer (8 bits), within the law\'s bar of 16 levels (the same crimson)', m.bits === 8 && Object.values(m.sheets).every((e) => !e.bits && e.entries <= 256 && !e.bar && (!e.quant || !e.quant.over)) && worst <= 16, { worst });
  check('§1e cut to its art (a cell smaller than its 256 frame: the chip holds the cape, not the frame round it)', Object.values(m.sheets).every((e) => e.cells[0][2] >= 0 && e.w < 256 && e.h <= 256));
  check('§1f the bake reads every file the set names (lookSets/cape.js, the game\'s own addresses)', want.every(([s, f]) => setSrc.includes('public/sprites/traits/cape/${id}/')) && /FILES\[sheet\]\.replace\(\/\^public\/, ''\)/.test(setSrc));
}

/* §2 a still's whole picture (Assets: its own 256 frame, no trim) lands on its cell */
{
  const wrong = [];
  for (const [s, e] of Object.entries(m.sheets)) {
    const c = e.cells[0];
    const info = { base: 0, qw: Math.ceil(e.w / 4), qh: Math.ceil(e.h / 4), fw: 256, cells: e.cells, native: false };
    const g = D.litDeskGeometry(info, 0, { x: 0, y: 0, width: 256, height: 256 }, null, { width: 256 }, 256, 256);
    const tx = c[2] < 0 ? 0 : c[2], ty = c[3] < 0 ? 0 : c[3];
    if (!g || g.kd !== 1 || tx + g.ox !== c[0] || ty + g.oy !== c[1]) wrong.push({ s, g, c });
  }
  check('§2 each still\'s whole picture lands on its sheet\'s cell (its art\'s first texel on the cell\'s)', wrong.length === 0, wrong);
}

/* §3 a computer */
{
  const t = {}, h = {}, odd = {};
  D.litDeskTagCape(t, 'crimson-south');
  D.litDeskTagCape(h, 'crimson-hood-east');
  D.litDeskTagCape(odd, 'crimson-hairmask-east');
  check('§3a a still\'s picture is told \'cape/<sheet>\', a hood half too (a name the set cannot hold, nothing)', t._btLitD === 'cape/crimson-south' && t.__btIx === 0 && h._btLitD === 'cape/crimson-hood-east' && !odd._btLitD
    && D.litDeskStats().capeTagged === 2, { t, h, odd });
  check('§3b told where the stills load (_tookCape: the one texture every wearer and stand-in draws); the hood\'s hair mask never (sampled, not drawn)',
    /into\[`\$\{id\}\|\$\{d\}`\] = kind === 'hoodmask' \? t : litDeskTagCape\(t, id \+ \(kind === 'hood' \? '-hood-' : '-'\) \+ d\)/.test(capeSrc));
  check('§3c every sheet of the set is a name the tag takes', Object.keys(m.sheets).every((s) => D.LIT_DESK_CAPE_SHEET.test(s)));
  check('§3d the set read by the lit form, behind `?litcape=0`', /id: 'cape', manifest: '\/sprites\/look\/cape\/roles\.json', sw: 'litcape'/.test(litSrc)
    && /_capeMaybe = !sw\('litcape'\)/.test(litSrc));
}

/* §4 a phone */
{
  check('§4a the set registered lit-only (a computer, a software chip, `?lit=0` never fetch it), behind `?litcape=0`',
    /const _litOn = !sw\('litcape'\);\nif \(_litOn\) registerLookSheets\(LIT_SET, '\/sprites\/look\/cape\/roles\.json', \{ litOnly: true \}\);/.test(capeSrc) && /const LIT_SET = 'cape';/.test(capeSrc));
  const body = (capeSrc.match(/function _litTex\(id, base, hood\) \{[\s\S]*?\n\}/) || [''])[0];
  check('§4b the numbers only while the lit look program draws (`?lit=0` today\'s picture exactly)', /if \(!_litOn \|\| !lookLitDrawing\(\)\) return null;/.test(body), body.slice(0, 200));
  check('§4c drawn as drawn on the head pieces\' row of no colours (no row more)', /const AS_DRAWN = Object\.freeze\(\{ key: 'gear', asDrawn: true \}\);/.test(capeSrc)
    && /getLookPartFrame\(LIT_SET, sheet, 0, NO_ENTRIES, AS_DRAWN\)/.test(body));
  check('§4d a sheet not in or no row free: the picture, as before (never a blank)',
    /return _litTex\(id, base, false\) \|\| _tex\[`\$\{id\}\|\$\{base\}`\] \|\| null;/.test(capeSrc)
    && /return \(SPLIT_DIRS\.includes\(base\) && _litTex\(id, base, true\)\) \|\| _hood\[`\$\{id\}\|\$\{base\}`\] \|\| null;/.test(capeSrc));
  const head = read('src/rendering/traits/headLook.js');
  check('§4e the row is the head pieces\' own', /const AS_DRAWN = Object\.freeze\(\{ key: 'gear', asDrawn: true \}\);/.test(head));
  check('§4f the hood\'s hair mask unchanged (a p256 twin, sampled for the stencil)', /export function getCapeHoodMaskTexture\(id, dir\) \{\n  if \(!id \|\| id === 'none'\) return null;\n  return _hoodMask\[/.test(capeSrc));
}

/* §5 the size: a lit still is cut to its art (frame), its 256 box in orig */
{
  check('§5a the walking cape\'s scale and pivot read the whole frame (orig), never the art\'s box',
    /const norm = 256 \/ \(_capeFrameW\(tex\) \|\| 256\);/.test(erSrc) && /const drawnH = Math\.abs\(spr\.scale\.y\) \* \(_capeFrameH\(tex\) \|\| 256\);/.test(erSrc)
    && !/const norm = 256 \/ \(\(tex\.frame && tex\.frame\.width\)/.test(erSrc));
  check('§5b a stand-in\'s cape too', /const fw = _capeFrameW\(tex\);/.test(erSrc));
  check('§5c orig first, the helpers the renderer imports', /export function capeFrameW\(tex\) \{ return \(tex && tex\.orig && tex\.orig\.width\) \|\| 0; \}/.test(capeSrc)
    && /export function capeFrameH\(tex\) \{ return \(tex && tex\.orig && tex\.orig\.height\) \|\| 0; \}/.test(capeSrc)
    && /capeFrameW as _capeFrameW, capeFrameH as _capeFrameH \} from '\.\.\/capeSprites\.js'/.test(erSrc));
}

/* §6 the shapes */
{
  let total = 0;
  for (const e of Object.values(m.sheets)) total += Math.ceil(e.w / 4) * Math.ceil(e.h / 4);
  const f = join(ROOT, 'public/world/shapes/look/cape.png');
  const png = existsSync(f) ? readFileSync(f) : null;
  check('§6 the shapes of \'cape\' on file, as many rows as its sheets need', !!png && png.readUInt32BE(16) === 1024 && png.readUInt32BE(20) === Math.max(1, Math.ceil(total / 1024)), png && [png.readUInt32BE(20), total]);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

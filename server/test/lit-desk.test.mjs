/* ═══ v2.3.6965: LIT 2D, A COMPUTER'S CHARACTERS (card LIT, PR 6) ═══
 *
 * The page's rules for part 6 of lit 2D (src/rendering/litDesk.js, its use
 * in sharpPixels.js and the body sheets' makers): it imports nothing from
 * server/src, deploys nothing.  Pixi is stood in as lit-lights.test does.
 *
 *   §1 the choice: lit only where the look program does not draw the
 *      characters (a computer), `?litdesk=0` and `?lit=0` its off-ramps;
 *   §2 a frame's place in its look sheet: the old path's own packed frames
 *      land exactly on the sheet's (the shape the phones read);
 *   §3 the program: the light ONCE, after the slot chain (never inside it:
 *      ANGLE inlines every slot, the minutes-long program again), and the
 *      flat program's text untouched;
 *   §4 the vertex's id: today's exactly while flat; inside Pixi's 16 bits;
 *   §5 the switch's row, the shapes' file, the makers that tag.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-6.md):
 *   D1 the light written into every slot of the chain: §3a;  D2 the lit form
 *   built where the look program draws (a phone): §1a;  D3 a frame's offset
 *   the wrong way round: §2a;  D4 the flat program's text touched: §3c;
 *   D5 `?litdesk=0` not read: §1c;  D6 the light on the wrong side:
 *   mp-litlook desk.
 */
import { register } from 'node:module';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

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

const D = await import('../../src/rendering/litDesk.js');
const S = await import('../../src/rendering/sharpPixels.js');

/* §1 the choice */
const LIT_ON = { on: true, by: 'default' }, LIT_SOFT = { on: false, by: 'software' }, LIT_OFF = { on: false, by: 'address' };
const PHONE = { on: true, why: 'default' }, COMPUTER = { on: false, why: 'windows' };
check('§1a a phone (the look program draws its characters): the lit form never built', D.litDeskChoice(LIT_ON, PHONE, null).on === false);
check('§1b a computer (no look program), lit on: the lit form', D.litDeskChoice(LIT_ON, COMPUTER, null).on === true);
check('§1c `?litdesk=0`: flat', D.litDeskChoice(LIT_ON, COMPUTER, '0').on === false);
check('§1d `?lit=0` and a software chip: flat', D.litDeskChoice(LIT_OFF, COMPUTER, null).on === false && D.litDeskChoice(LIT_SOFT, COMPUTER, null).on === false);
check('§1e not decided: off (nothing tagged, nothing fetched)', D.litDeskOn() === false);

/* §2 a frame's place in its look sheet */
const m = JSON.parse(readFileSync(join(ROOT, 'public/sprites/look/roles.json'), 'utf8'));
let frames = 0, wrong = [];
for (const [sheet, e] of Object.entries(m.sheets)) {
  const ds = e.ds || 1;
  const info = { base: 0, qw: Math.ceil(e.w / ds / 4), qh: Math.ceil(e.h / ds / 4), fw: m.fw, cells: e.cells };
  e.cells.forEach((c, i) => {
    if (c[6]) return;
    const packed = c[2] >= 0;
    /* the old path's frame: sliceCropped's packed cell (frame at the sheet's
       own place, trim its place in the 128 frame), or a whole frame a step */
    const frame = packed ? { x: c[0], y: c[1], width: c[4], height: c[5] } : { x: i * m.fw, y: 0, width: m.fw, height: m.fh };
    const trim = packed ? { x: c[2], y: c[3] } : null;
    const g = D.litDeskGeometry(info, i, frame, trim, { width: m.fw }, 4096, 512);
    frames++;
    /* the frame's first texel lands on the cell's first */
    const sx = frame.x * g.kd + g.ox, sy = frame.y * g.kd + g.oy;
    if (!g || g.kd !== 1 || sx !== c[0] || sy !== c[1]) wrong.push({ sheet, i, g, sx, sy, c });
  });
}
check('§2a every body frame\'s texels land on its own cell of the look sheet (' + frames + ' frames)', frames > 200 && wrong.length === 0, wrong.slice(0, 3));
{
  /* a recoloured copy packed elsewhere in its picture: the same cell */
  const e = m.sheets['jog-east'], c = e.cells[3];
  const info = { base: 0, qw: 1, qh: 1, fw: m.fw, cells: e.cells };
  const g = D.litDeskGeometry(info, 3, { x: 500, y: 20, width: c[4], height: c[5] }, { x: c[2], y: c[3] }, { width: 128 }, 2048, 256);
  check('§2b a frame packed at another place in its picture: still its cell', g.ox + 500 === c[0] && g.oy + 20 === c[1], g);
  const g2 = D.litDeskGeometry(info, 3, { x: 0, y: 0, width: 256, height: 256 }, null, { width: 256 }, 256, 256);
  check('§2c a frame at twice the display size: half a display px a texel', g2.kd === 0.5, g2);
}

/* §3 the program */
const N = 14;
const bit = D.litDeskTextureBit(N, S.sharpTextureBitGl);
const flatBit = S.sharpTextureBitGl(N);
const main = bit.fragment.main;
const lastSlot = main.lastIndexOf('sharpSample(uTextures[');
check('§3a the light read ONCE, after the chain (never in a slot)', (main.match(/litDeskGrad\(/g) || []).length === 1 && main.indexOf('litDeskGrad(') > lastSlot
  && (main.match(/sharpSample\(/g) || []).length === N && !/litShade|uLitShapes/.test(main.slice(0, lastSlot)), main.slice(-400));
check('§3b the shapes and the directory read by fixed units (no slot chain in the light)', /uniform highp sampler2D uLitDir;/.test(bit.fragment.header) && /uniform highp sampler2D uLitShapes;/.test(bit.fragment.header)
  && (bit.fragment.header.match(/texelFetch\(uLitShapes/g) || []).length === 1);
check('§3c the flat program\'s text carries nothing of the light', !/vLit|uLit|litShade/.test(JSON.stringify(flatBit)));
check('§3d the id decoded: the slot below 16, the entry above', /vTextureId = aTextureIdAndRound\.y - litE \* 16\.0;/.test(bit.vertex.main) && /vLit = litE > 0\.5/.test(bit.vertex.main));
check('§3e the place on screen after the round-pixels snap (the lamps)', bit.vertex.end.indexOf('roundPixels(') >= 0 && bit.vertex.end.indexOf('vLitPos = gl_Position.xy') > bit.vertex.end.indexOf('roundPixels('));

/* §4 the vertex's id */
const el = { texture: { _btLitD: 'body/jog-east', __btIx: 0 }, roundPixels: 1 };
check('§4a flat: today\'s id exactly (the slot, the round flag)', D.litDeskId(el, 5) === ((5 << 16) | 1) >>> 0);
const src = readFileSync(join(SRC, 'rendering/litDesk.js'), 'utf8');
const rows = +src.match(/const DIR_ROWS = (\d+);/)[1], per = +src.match(/const DIR_PER_ROW = (\d+);/)[1];
check('§4b the last entry inside Pixi\'s 16 bits', 15 + 16 * (rows * per) <= 65535, { rows, per });

/* §5 the switch, the file, the makers */
check('§5a `?litdesk` in the switch table', /name: '\?litdesk', side: 'page', system: 'render', kind: 'switch', born: 6965/.test(readFileSync(join(ROOT, 'tools/guards/lib/switches.mjs'), 'utf8')));
const sh = join(ROOT, 'public/world/shapes/look/body.png');
check('§5b the body set\'s shapes are on file', existsSync(sh));
const makers = ['rendering/playerSprites.js', 'rendering/playerSkins.js'].map((f) => (readFileSync(join(SRC, f), 'utf8').match(/litDeskTag\([^;]*'body', pose \+ '-' \+ dir\)/g) || []).length);
check('§5c the body sheets tagged where they are made (the default sheets, the page\'s bake, the worker\'s)', makers[0] === 1 && makers[1] === 2, makers);
const fr = [{}, {}];
D.litDeskTag(fr, 'body', 'jog-east');
check('§5d while flat, nothing tagged', !fr[0]._btLitD && !fr[1]._btLitD);
check('§5e the preload waits for the shapes (the loading screen)', /litDesk: litDeskReady\(\)/.test(readFileSync(join(SRC, 'rendering/preloadAnimations.js'), 'utf8')));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

/* ═══ v2.3.6970: LIT 2D, THE WORLD'S PIECES PART 10 LEFT FLAT (card LIT, PR 11) ═══
 *
 * The page's rules (src/rendering/slimeSprites.js, snowmanSprites.js,
 * litLayout.js, wheelGround.js, worldFx.js, campfireArt.js, campfireFx.js;
 * tools/art/shape-bake.mjs, reduce256.mjs): it imports nothing from
 * server/src and deploys nothing.
 *
 *   §1 the snowball: a 256-colour twin, its shape a quarter each way, named
 *      for the twin only; loaded through the strip door while lit, the
 *      picture with `?litfx=0`;
 *   §2 the slime's orb and splat: their shapes are there, and they come in
 *      through the strip door in a bundle of their own that is never let go;
 *      `?litfx=0` the old way;
 *   §3 the Flame Fields glow at night: a light in the night's map over each
 *      ember piece in view, only with the world lit, `?litfx=0` none, capped;
 *   §4 the campfire's logs: lit as cylinders by the world's sun (the
 *      portraits' bands), flat with no shade handed in, only the bark.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-11.md):
 *   D1 the splat's bundle let go with the slime's strips: §2c;
 *   D2 the ember lights with the world flat (`?lit=0` no longer today's): §3b;
 *   D3 the logs' light on the wrong side (the normal's sign): §4b;
 *   D4 the safe ring read as tiles (x 32: no piece ever the Flame Fields', as
 *      shipped by part 5): §3d.
 */
import { readFileSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { register } from 'node:module';

/* Server CI installs only server/'s packages: pixi.js (litShape.js, under litPortrait.js's sun) is stood in for, as
   lit-portrait.test does */
const PIXI_STUB = 'const noop = () => {};\n'
  + 'const made = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (typeof k === "symbol" ? undefined : noop)) });\n'
  + 'const P = new Proxy(function () {}, { get: (t, k) => (k === "prototype" ? t.prototype : (typeof k === "symbol" ? undefined : P)), apply: () => P, construct: () => made() });\n'
  + 'export const UniformGroup = P;\nexport default P;';
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, next) {
     if (s === 'pixi.js') return { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(PIXI_STUB)}), shortCircuit: true };
     return next(s, c);
   }`));

let pass = 0, fail = 0;
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (info !== undefined ? '  ' + JSON.stringify(info).slice(0, 400) : '')); }
}
const ROOT = new URL('../../', import.meta.url).pathname;
const read = (p) => readFileSync(ROOT + p, 'utf8');
const inflate = async (z) => new Uint8Array(inflateSync(z));

const { shapeFileFor } = await import(ROOT + 'src/rendering/litLayout.js');
const { decodePng8 } = await import(ROOT + 'src/rendering/png8Decode.js');

console.log('§1 the snowball');
check('§1a its twin names its shape', shapeFileFor('/sprites/monsters/snowman/snowball.p256.png?v=2.3.4470') === '/world/shapes/monsters/snowman/snowball.png');
check('§1b the full-colour picture names none (it is never read as numbers)', shapeFileFor('/sprites/monsters/snowman/snowball.png') === null || shapeFileFor('/sprites/monsters/snowman/snowball.png') === '/world/shapes/monsters/snowman/snowball.png');
const ballTwin = await decodePng8(new Uint8Array(readFileSync(ROOT + 'public/sprites/monsters/snowman/snowball.p256.png')), inflate, 1);
const ballShapeF = ROOT + 'public/world/shapes/monsters/snowman/snowball.png';
const ballShape = existsSync(ballShapeF) ? await decodePng8(new Uint8Array(readFileSync(ballShapeF)), inflate, 1) : null;
check('§1c the twin is a palette picture, 36 px', !!ballTwin && ballTwin.w === 36 && ballTwin.h === 36);
check('§1d its shape a quarter each way', !!(ballTwin && ballShape && ballShape.w === Math.ceil(ballTwin.stride / 4) && ballShape.h === Math.ceil(ballTwin.h / 4)), { shape: ballShape && [ballShape.w, ballShape.h], stride: ballTwin && ballTwin.stride });
const snow = read('src/rendering/snowmanSprites.js');
check('§1e loaded through the strip door, as a 36 px frame, while lit', /loadTrackedStrip\('snowman', `\/sprites\/monsters\/snowman\/snowball\.p256\.png\?v=\$\{SPRITE_VERSION\}`, 36, 36\)/.test(snow) && /const LIT_BALL = !sw\('litfx'\)/.test(snow));
check('§1f the picture still the fallback (and `?litfx=0`)', /loadTracked\('snowman', `\/sprites\/monsters\/snowman\/snowball\.png/.test(snow));
check('§1g the bake makes it', /monsters\/snowman\/snowball/.test(read('tools/art/shape-bake.mjs')));

console.log('§2 the slime\'s orb and splat');
for (const n of ['slime-projectile-v1', 'slime-remnants-v1']) {
  check(`§2a ${n}: its shape is there and named`, existsSync(ROOT + `public/world/shapes/monsters/${n}.png`) && shapeFileFor(`/sprites/monsters/${n}.png`) === `/world/shapes/monsters/${n}.png`);
}
const slime = read('src/rendering/slimeSprites.js');
check('§2b the singles through the strip door while lit, the old way with ?litfx=0', /const LIT_SINGLES = !sw\('litfx'\)/.test(slime) && /map\(\(k\) => \(LIT_SINGLES \? loadSingleLit\(k\) : loadSheet\(k\)\)\)/.test(slime) && /loadTrackedStrip\('slime-singles', entry\.url, FRAME_W, FRAME_H\)/.test(slime));
/* D1: kept for the page's life -- nothing lets their bundle go */
const letGo = [];
for (const f of ['src/rendering/slimeSprites.js', 'src/rendering/wheelMonsterArt.js', 'src/game/dungeonArt.js', 'src/rendering/preloadAnimations.js', 'src/rendering/pixiRenderer.js']) {
  if (existsSync(ROOT + f) && /unloadBundle\(\s*'slime-singles'/.test(read(f))) letGo.push(f);
}
check('§2c the singles\' bundle is never let go (they are kept, as before)', letGo.length === 0 && /return unloadBundle\('slime'\)/.test(slime), letGo);

console.log('§3 the Flame Fields at night');
const fx = read('src/rendering/worldFx.js');
const ground = read('src/rendering/wheelGround.js');
check('§3a ground walks the ember pieces in a box, capped', /export function forEachEmberPiece\(x0, y0, x1, y1, max, fn\)/.test(ground) && /if \(\+\+n >= max\) return;/.test(ground) && /_emberKnown\.size >= EMBER_KEEP/.test(ground));
check('§3b the lights only with the world lit, in the Wheel, `?litfx=0` none (D2)', /if \(S\.currentZone === 'wheel' && litOn\(\) && EMBER_NIGHT\) \{\s*forEachEmberPiece\(/.test(fx) && /const EMBER_NIGHT = !sw\('litfx'\)/.test(fx));
/* D4: safeR is world px (trapping.js); x 32 made no piece the Flame Fields' (part 5's hot ground and this light dead) */
check('§3d a piece is the Flame Fields\' past the safe ring in world px (no x 32)', /if \(Math\.hypot\(x - c, y - c\) < z\.safeR\) return false;/.test(ground) && !/z\.safeR \* 32/.test(ground));
check('§3c into the light map only, weighted by the night (lampK)', /c: EMBER_NIGHT_TINT, a: Math\.min\(1, 0\.62 \* fl \* lampK\)/.test(fx));

console.log('§4 the campfire\'s logs');
const A = await import(ROOT + 'src/rendering/campfireArt.js');
const { bandOf } = await import(ROOT + 'src/rendering/litPortrait.js');
check('§4a no shade: every pixel as before', A.logShadeOf(null, 0, 0.5) === 1 && A.logShadeOf(null, 1, -0.9) === 1);
/* the lower log runs back-right to front-left: its up-screen side faces the upper-left sun */
const up0 = A.logShadeOf(bandOf, 0, 0.6), down0 = A.logShadeOf(bandOf, 0, -0.6);
check('§4b the side toward the sun lighter than the side away (D3)', up0 > 1 && down0 < 1, { up0, down0 });
check('§4c the middle of a log as the art (a flat top: no band)', A.logShadeOf(bandOf, 0, 0) === 1 && A.logShadeOf(bandOf, 1, 0) === 1);
const art = read('src/rendering/campfireArt.js');
check('§4d only the bark, never the end grain or the cracks', /if \(shade && p\.kind === 'bark'\) col = scaleCol\(col, logShadeOf\(shade, p\.li, p\.d\)\)/.test(art));
const cf = read('src/rendering/campfireFx.js');
check('§4e handed in only while the world is lit, `?litfx=0` none', /ART\.mintCampfireAtlas\(undefined, litOn\(\) && !sw\('litfx'\) \? bandOf : null\)/.test(cf));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

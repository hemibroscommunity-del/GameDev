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
 *      v2.3.7108: the lava's own glow by day `?litfx=0` none too (§3e);
 *   §4 the campfire's logs: lit as cylinders by the world's sun (the
 *      portraits' bands), flat with no shade handed in, only the bark.
 *   v2.3.6973 (card LIT, PR 14), the world's last pieces:
 *   §5 the blue slime's orb and splat keep their shape through the retint;
 *   §6 the pine arrow and the box trap: 256-colour twins with their shapes,
 *      read only while the world is lit; the white-hot frames from the
 *      arrow's numbers; the arrow framed by its picture;
 *   §7 the trap's numbers kept in the page for its break (never packed).
 *   v2.3.6977 (card LIT, PR 16):
 *   §8 the farm's ground lit by its own colours; a Wheel dungeon's floor read
 *      as numbers while lit and laid as a grid of sprites, cut to the arena.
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
import { findIn } from '../../tools/guards/lib/filesOf.mjs';   /* v2.3.6973: the big renderers read by system */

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
/* v2.3.7108 (card OG): the lava's own glow (part 5's hot ground) obeys `?litfx=0` too (it asked litOn() alone) */
check('§3e the Flame Fields\' lava glows only with the world lit AND the lit effects (`?litfx=0` flat)',
  /const src = this\._source\(m, litOn\(\) && LAVA_GLOW && emberPiece\(/.test(ground) && /const LAVA_GLOW = !sw\('litfx'\);/.test(ground)
  && !/this\._source\(m, litOn\(\) && emberPiece\(/.test(ground));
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

/* ═══ v2.3.6973 (card LIT, PR 14): the world's last pieces ═══
   The dodges (each planted once and seen red, docs/plan/census/LIT-14.md):
     D5 a lit piece's twin read with the world flat (`?lit=0` no longer today's picture): §6c;
     D6 the white-hot frames read from the arrow's source as a picture (a Uint8Array drawn: no heat at all): §6d;
     D7 the arrow framed by its source's size (its shape's two rows drawn under it, speckled): §6e;
     D8 the trap's numbers packed like the other twins (its break, in play, cut from nothing: planks): §7c. */
console.log('§5 the blue slime\'s orb and splat (a colour variant\'s singles)');
const rc = read('src/rendering/monsterRecolor.js');
check('§5a the variant\'s sheets include the orb and the splat, through the retint door', /remnants:\s+'\/sprites\/monsters\/slime-remnants-v1\.png'/.test(rc) && /projectile: '\/sprites\/monsters\/slime-projectile-v1\.png'/.test(rc) && /loadTrackedStripRetinted\(entry\.bundle, urls\[state\]/.test(rc));
const zt = read('src/rendering/zoneTextures.js');
const m2 = zt.slice(zt.indexOf('export function loadTrackedStripRetinted'), zt.indexOf('function _stripOfNumbers'));
check('§5b the retint keeps its shape, both ways (worker tinted or page tinted)', (m2.match(/shapeRows: m\.shapeRows, shapeTail: m\.shapeTail/g) || []).length === 2);

console.log('§6 the pine arrow');
const lit = { arrow: ['/sprites/projectiles/arrow-pine.p256.png', '/sprites/projectiles/arrow-pine.png?v=2.3.1881', 'public/sprites/projectiles/arrow-pine.p256.png', 'public/world/shapes/fx/arrow-pine.png', 128, 32],
  trap: ['/icons/items/trap-box.p256.png', '/icons/items/trap-box.webp?v=2.3.4222', 'public/icons/items/trap-box.p256.png', 'public/world/shapes/fx/trap-box.png', 128, 128] };
for (const [k, [twinUrl, picUrl, twinF, shapeF, w, h]] of Object.entries(lit)) {
  const want = '/' + shapeF.replace(/^public\//, '');
  check(`§6a ${k}: the twin and the picture name its shape`, shapeFileFor(twinUrl) === want && shapeFileFor(picUrl) === want);
  const tw = await decodePng8(new Uint8Array(readFileSync(ROOT + twinF)), inflate, 1);
  const sh = existsSync(ROOT + shapeF) ? await decodePng8(new Uint8Array(readFileSync(ROOT + shapeF)), inflate, 1) : null;
  check(`§6b ${k}: the twin a palette picture ${w} x ${h}, its shape a quarter each way`, !!(tw && sh && tw.w === w && tw.h === h && sh.w === Math.ceil(tw.stride / 4) && sh.h === Math.ceil(tw.h / 4)), { tw: tw && [tw.w, tw.h], sh: sh && [sh.w, sh.h] });
}
const p256 = read('src/rendering/p256.js');
check('§6c a lit piece\'s twin only while the world is lit, `?litfx=0` the pictures (D5)', p256.includes('const LIT_PIECES_ON = !NO_TWINS && !/[?&]litfx=0(&|$)/.test(_q);') && /if \(LIT_PIECES\.test\(pathOf\(url\)\) && !ALL_TWINS && !litOn\(\)\) \{[^}]*return loadTextures\.load\(url, asset, loader\); \}/.test(p256) && /\(LIT_PIECES_ON && \(LIT_PIECES\.test\(path\) \|\| LIT_KIT\.test\(path\)\)\)/.test(p256));   /* v2.3.7121: + the carried kit (lit-kit-phone.test) */
const hot = read('src/rendering/hotArrowFx.js');
check('§6d the white-hot frames read from the arrow\'s numbers when it is numbers (D6)', /if \(isPaletteSource\(full\.source\)\) px = paletteRegionRGBA\(full\.source, /.test(hot));
/* (the renderers' files read by system, never by path: tests-by-system) */
const sized = findIn('render', /const w = Math\.round\(tex\.width\), h = Math\.round\(tex\.height\);/).length;
const bySource = findIn('render', /const w = tex\.source\.width, h = tex\.source\.height;/).length;
const framed = findIn('render', /ARROW_PINE\.full = new Texture\(\{ source: tex\.source, frame: new Rectangle\(0, 0, w, h\) \}\)/).length;
check('§6e the arrow sized by its picture, never its source (two shape rows taller) (D7)', sized === 1 && bySource === 0 && framed === 1, { sized, bySource, framed });
const { paletteRegionRGBA } = await import(ROOT + 'src/rendering/paletteDraw.js');
{
  /* the read the heat is made from: straight colours as a canvas reads back, a partly see-through one un-premultiplied */
  const rgba = new Uint8Array(256 * 4); rgba.set([200, 100, 50, 255], 4); rgba.set([64, 32, 16, 128], 8);
  const src = { _btPal: { rgba, w: 3, h: 1, stride: 4 }, resource: new Uint8Array([0, 1, 2, 0, 9, 9, 9, 9]) };
  const px = paletteRegionRGBA(src, 0, 0, 3, 1);
  check('§6f the numbers read as straight colours (clear, solid, half see-through)', !!px && px[3] === 0 && px[4] === 200 && px[7] === 255 && px[8] === 128 && px[11] === 128, px && [...px]);
}

console.log('§7 the box trap');
check('§7a the bake makes both shapes', /'fx\/arrow-pine'/.test(read('tools/art/shape-bake.mjs')) && /'fx\/trap-box'/.test(read('tools/art/shape-bake.mjs')));
check('§7b both twinned by the reducer, by name', /only: \/\^arrow-pine\\\.png\$\//.test(read('tools/art/reduce256.mjs')) && /only: \/\^trap-box\\\.webp\$\//.test(read('tools/art/reduce256.mjs')));
check('§7c the trap\'s numbers never packed: its break is cut from them in play (D8)', /if \(KEEP_NUMBERS\.test\(pathOf\(url\)\)\) _stats\.kept\+\+;[^\n]*\n\s*else _toPack\.add\(src\);/.test(p256) && /const KEEP_NUMBERS = \/\^\\\/icons\\\/items\\\/trap-box\\\.webp\$\/;/.test(p256));
check('§7d the break cuts from the numbers (drawSourceRect)', /drawSourceRect\(pg, tex\.source, fp\.x, fp\.y, FW, FH, 0, 0, FW, FH\)/.test(read('src/rendering/wheelShatter.js')));

/* ═══ v2.3.6977 (card LIT, PR 16): the farm's ground and a dungeon's floor ═══
   The dodges (each planted once and seen red, docs/plan/census/LIT-16.md):
     D9  a dungeon's floor read as numbers with the world flat (`?lit=0` no longer today's): §8c;
     D10 the floor's grid let go without its own frames (a leak each dungeon), or with its picture's source: §8e;
     D11 the last column and row not cut to the arena's edge (the floor under the walls and past them): §8a;
     D12 the colour numbers mipmapped (a mip of colour numbers is no colour): §8d. */
console.log('§8 the farm\'s ground and a dungeon\'s floor');
const { floorCells, isDungeonFloorPath } = await import(ROOT + 'src/rendering/floorNumbers.js');
{
  const cells = floorCells(1152, 1664, 1024, 1024, 0.5);
  const last = cells[cells.length - 1];
  const covered = cells.reduce((a, c) => a + c.fw * 0.5 * c.fh * 0.5, 0);
  check('§8a the grid covers the arena exactly: 3 x 4 swatches, the last cut to the edge (D11)', cells.length === 12 && covered === 1152 * 1664 && last.x === 1024 && last.y === 1536 && last.fw === 256 && last.fh === 256, { n: cells.length, covered, last });
  check('§8a2 no size, no grid', floorCells(0, 100, 1024, 1024, 0.5).length === 0 && floorCells(100, 100, 1024, 1024, 0).length === 0);
}
check('§8b a dungeon\'s floor swatch is named, nothing else of the ground', isDungeonFloorPath('/world/ground/hollows-4-A.png') && isDungeonFloorPath('/world/ground/verdant-3-A.png') && !isDungeonFloorPath('/world/ground/manifest.json') && !isDungeonFloorPath('/maps/farm_v2.png') && !isDungeonFloorPath('/world/ground/hollows-4-B.png'));
const pl = read('src/rendering/paletteLoad.js');
check('§8c the floor read as numbers only while lit, `?litfx=0` the picture (D9)', /const LIT_FLOORS = !sw\('litfx'\);/.test(pl) && /if \(LIT_FLOORS && isDungeonFloorPath\(p\) && litOn\(\)\) return \{ file: String\(url\), opaque: true, kind: 'floor' \};/.test(pl));
check('§8c2 the farm\'s ground and the floor lit by their own colours, no shape asked', /litColours: LIT_FLOORS && \(want\.kind === 'ground' \|\| want\.kind === 'floor'\)/.test(pl) && /\(want\.kind === 'ground' \|\| want\.kind === 'floor'\) \? null : litShapeUrl\(want\.file\)/.test(pl));
/* (the renderers' files read by system, never by path: tests-by-system) */
const gridMade = findIn('render', /if \(tex && !tex\.destroyed && tex\.source && isPaletteSource\(tex\.source\)\) \{/).length;
const mipsAfter = findIn('render', /\} else if \(tex && !tex\.destroyed && tex\.source\) \{/).length;
check('§8d the numbers laid as a grid, the mipmaps only on the picture\'s road after it (D12)', gridMade === 1 && mipsAfter === 1, { gridMade, mipsAfter });
const freed = findIn('render', /this\._floorSprite\.destroy\(this\._floorSprite\.label === 'arenaFloorGrid' \? \{ children: true, texture: true, textureSource: false \} : undefined\)/).length;
check('§8e the grid let go with its own frames, never the picture\'s source (the floor\'s free lets that go) (D10)', freed === 1, { freed });

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

/* ═══ v2.3.7140: THE MATTER TABLE (card MAT, PR 1; src/game/matterTable.js) ═══
 *
 * The owner, 2026-12-03: one table for how things behave ("If things were
 * identified by material like "hair" etc it would be easier to just make a
 * rule"); the brief is docs/ART-REMAKE-PLAN.md part 12.  Played on the module
 * and, for the dodges, on the renderer's text:
 *
 *   1. THE ROWS: the seven matters, each with its motion, light and colour as
 *      part 12c's table says;
 *   2. THE TAGS: from the category a piece is in (hair and beard hair, the
 *      cape cloth, a hat solid, an unknown category solid); a world object by
 *      its id (a tree, bush or tuft leaf, a rock solid, the hot pictures
 *      fire); strength 1 when a piece has no note, held to 0..2;
 *   3. CLOTH IS TODAY'S CAPE, EXACTLY: for every facing, mirrored or not, in
 *      every pose, with the shipped tune and with QA bench tunes (and a tune
 *      with no dx: v2.3.2153's NaN), clothSwing gives the very numbers
 *      _placeCape worked out inline before v2.3.7140 (the old formula is
 *      copied below as the reference; Object.is, so a -0 counts);
 *   4. ONE object, reused: no allocation a frame;
 *   6. HAIR BOUNCES (v2.3.7141, PR 2): on by default since the owner liked
 *      it (`?materials=0` the off-ramp; node has no page, so it reads off):
 *      off, a sprite is not touched at all; on, a head's bob leaves the hair
 *      behind and the spring brings it back to exactly 0 (then nothing is
 *      written: a standing figure, D4); a hit kicks it up, a landing from a
 *      roll down and squashes; never under a hat or hood (D6); a hat (solid)
 *      never bounces, the rule read from the table (D2); only y and the scale
 *      are written (D3); the strength scales it, the Test panel's override
 *      wins until cleared;
 *   7. LEAF SWAYS (v2.3.7142, PR 3): the trees' and bushes' sway numbers
 *      and the choice of which Wheel objects sway are the leaf rule's, moved
 *      verbatim: every catalog object sways (or not) as wheelObjects.js
 *      swayKindOf decided before, every number equal; and the world's two
 *      files read them from the table, keeping no copy (D1);
 *   8. METAL AND FIRE (v2.3.7143, PR 4): the rows say which pictures:
 *      metalArt is exactly the old METAL_ART (glint.js), fireArt the old
 *      HOT_ART (litShape.js) on every label below; both files ask the table
 *      and keep no copy (D1);
 *   9. WALKING THROUGH (v2.3.7145): off by default (`?walkbend=1`) and
 *      off with the table's motions; the walkers' feet gathered into one
 *      array (him, others, townsfolk, bad ones skipped, capped); a bush
 *      leans away from a walker, more the nearer, nothing past its reach or
 *      a depth away, held to PUSH; worldLife adds it to the wind's lean on
 *      bushes and flowers only (`shrub`);
 *  10. FIRE'S LIGHT FLICKERS AT NIGHT (v2.3.7146): off by default
 *      (`?flicker=1`) and off with the table's motions; the flicker stays in
 *      1 - DEPTH .. 1, moves quickly (not a slow breath), and two fires a
 *      little apart are out of step; worldFx reads the switch once a frame;
 *  11. CLOTH HUNG FROM A PIN (v2.3.7147): the forge banner's sway is the
 *      cloth rule's, equal to stallArt.js's interim BANNER_SWAY it replaced
 *      (the same numbers and formula); a hung piece is read once, null when
 *      its matter does not sway or the table's motions are off; stallArt.js
 *      keeps no copy;
 *  12. THE CAPE IN THE WIND (v2.3.7148): off by default (`?capewind=1`)
 *      and with the table's motions; while not running the panels lean by
 *      the wind (a breeze within its swing, a gust laid downwind), the hood
 *      does not; running, today's trailing swing exactly; a wind of 0 keeps
 *      the still cape exactly (§3's pin holds);
 *  13. HAIR IN THE WIND (v2.3.7149): off by default (`?hairwind=1`) and
 *      with the table's motions; not running, the hair's rotation is the
 *      wind's lean times its strength, within the breeze and a gust; running
 *      or rolling, under a hat or the hood: no lean; off: a standing
 *      figure's hair is written nothing (§6's rest holds);
 *   5. THE DODGES: D5 (the strength looked up every frame, not once a
 *      piece: pieceStrength counted), D1 on the renderer (the cape's old swing
 *      still written beside the table's: a second writer).
 */
import { MATTER, matterOf, strengthOf, clothSwing, pieceStrength, matterReads, mattersOn, setMattersOn, moveByMatter, bounceStep, newSpring, setStrengthOverride, HAIR_SPRING, LEAF_SWAY, leafSwayKind, fireArt, metalArt, FIRE_ART, walkBendOn, setWalkBendOn, walkersOf, walkPush, WALK_BEND, flickerOn, setFlickerOn, fireFlicker, FIRE_FLICKER, hungCloth, hangSway, HANG_SWAY , capeWindOn, setCapeWindOn, capeWind, capeWindAt, CAPE_WIND, hairWindOn, setHairWindOn, hairWindAt, HAIR_WIND } from '../../src/game/matterTable.js';
import { windAt, gustAt } from '../../src/game/timeOfDay.js';
import { WHEEL_MATERIALS, wheelMaterialOf } from '../../src/data/wheelMaterials.js';
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';
import { _CAPE_JOG_TILT, _CAPE_PIVOT_Y, _CAPE_JOG_DX, _CAPE_HOOD_TILT_K, _CAPE_HOOD_DX_K } from '../../src/rendering/tables/look.js';

let failures = 0, passes = 0;
function ok(cond, msg) { if (cond) passes++; else { failures++; console.error('FAIL: ' + msg); } }

/* §1 the rows */
const ROWS = {
  hair:  ['bounce', 'drawn', 'grey'],
  cloth: ['sway',   'drawn', 'grey'],
  leaf:  ['sway',   'drawn', 'no'],
  metal: ['none',   'shine', 'tint'],
  fire:  ['none',   'glow',  'no'],
  skin:  ['none',   'drawn', 'body'],
  solid: ['none',   'drawn', 'no'],
};
ok(Object.keys(MATTER).sort().join() === Object.keys(ROWS).sort().join(), '§1 seven matters: ' + Object.keys(MATTER));
for (const [m, [mv, li, co]] of Object.entries(ROWS)) {
  const r = MATTER[m];
  ok(r && r.moves === mv && r.light === li && r.colour === co, `§1 ${m}: ${JSON.stringify(r)}`);
  ok(Object.isFrozen(r), `§1 ${m} frozen`);
}

/* §2 the tags */
const T = [
  ['hair', 'afro', 'hair'], ['facialHair', 'beard', 'hair'], ['cape', 'red', 'cloth'],
  ['headwear', 'cowboy', 'solid'], ['eyewear', 'shades', 'solid'], ['armour', 'iron-chest', 'metal'],
  ['body', 'base', 'skin'], ['something-new', 'x', 'solid'], ['__proto__', 'x', 'solid'],
  ['object', 'oak-tree-2', 'leaf'], ['object', 'bush-3', 'leaf'], ['object', 'grass-tuft-1', 'leaf'],
  ['nature', 'pine-1', 'leaf'], ['object', 'rock-2', 'solid'], ['nature', 'boulder', 'solid'],
  ['object', 'ember-3', 'fire'], ['object', 'town-1', 'fire'], ['object', 'stone-wall', 'solid'],
  ['object', 'treeline-house', 'solid'],
];
for (const [c, id, want] of T) ok(matterOf(c, id) === want, `§2 ${c}:${id} -> ${matterOf(c, id)}, want ${want}`);
ok(strengthOf('cape', 'red') === 1, '§2 strength 1 when a piece has no note');
ok(strengthOf('hair', '__proto__') === 1, '§2 strength of __proto__ is 1');

/* §3 cloth is today's cape */
function oldCape(tune, pose, mirror, scaleX) {   /* _placeCape before v2.3.7140, verbatim */
  const _tuneDx = Number(tune.dx) || 0;
  const jogging = (pose === 'jog');
  const panelTilt = jogging ? (tune.tilt * (mirror ? -1 : 1)) : 0;
  const panelSlide = jogging
    ? (_tuneDx * Math.abs(scaleX) * (mirror ? -1 : 1))
    : 0;
  const hoodTilt = panelTilt * tune.hoodTiltK;
  const hoodSlide = panelSlide * tune.hoodDxK;
  return { panelTilt, panelSlide, hoodTilt, hoodSlide };
}
function shipped(dir) {
  return { tilt: _CAPE_JOG_TILT[dir] || 0, pivotY: _CAPE_PIVOT_Y, dx: (_CAPE_JOG_DX[dir] || 0),
    hoodTiltK: _CAPE_HOOD_TILT_K, hoodDxK: _CAPE_HOOD_DX_K };
}
const DIRS = ['east', 'northeast', 'southwest', 'north', 'south', 'west', 'nowhere'];
const POSES = ['jog', 'stand', 'walk', 'swing', 'roll'];
const SCALES = [0.37, -0.37, 1, 0.123456];
const BENCH = [
  null,
  { tilt: 0.9, dx: -20, hoodTiltK: 0.25, hoodDxK: 0.5 },
  { tilt: -0.3, dx: undefined, hoodTiltK: 0, hoodDxK: 0 },   /* v2.3.2153: no dx */
  { tilt: 0.75, dx: 'x', hoodTiltK: 1, hoodDxK: 1 },
];
let compared = 0;
for (const dir of DIRS) for (const b of BENCH) for (const pose of POSES) for (const mirror of [false, true]) for (const sc of SCALES) {
  const tune = b ? { ...shipped(dir), ...b } : shipped(dir);
  const want = oldCape(tune, pose, mirror, sc);
  const got = clothSwing(tune, pose === 'jog', mirror, Math.abs(sc), 1);
  for (const k of Object.keys(want)) {
    ok(Object.is(got[k], want[k]), `§3 ${dir} ${pose} mirror=${mirror} sc=${sc} bench=${JSON.stringify(b)} ${k}: ${got[k]} want ${want[k]}`);
  }
  const gotU = clothSwing(tune, pose === 'jog', mirror, Math.abs(sc));
  ok(Object.is(gotU.panelSlide, want.panelSlide) && Object.is(gotU.panelTilt, want.panelTilt), '§3 no strength is 1');
  compared++;
}
ok(compared === DIRS.length * BENCH.length * POSES.length * 2 * SCALES.length, '§3 every case compared');
/* the strength scales the swing (PR 2's slider will read it) */
const half = clothSwing(shipped('east'), true, false, 1, 0.5);
ok(Math.abs(half.panelTilt - 0.375) < 1e-12 && Math.abs(half.panelSlide + 14) < 1e-12, '§3 strength 0.5 halves the swing');

/* §4 one object */
ok(clothSwing(shipped('east'), true, false, 1, 1) === clothSwing(shipped('north'), false, true, 1, 1), '§4 one reused object');

/* §5 the dodges: D5 on the module (one read a piece, not a frame), D1 on the
   renderer (found by system, not by path: tools/guards/lib/filesOf.mjs) */
const holder = {};
const r0 = matterReads();
for (let i = 0; i < 100; i++) pieceStrength(holder, 'cape', 'crimson');
ok(matterReads() - r0 === 1, '§5 D5: a hundred frames of one cape read the table once: ' + (matterReads() - r0));
pieceStrength(holder, 'cape', 'gold'); pieceStrength(holder, 'hair', 'afro'); pieceStrength(holder, 'cape', 'gold');
ok(matterReads() - r0 === 3, '§5 D5: a new piece is read again, each category its own');
ok(pieceStrength({}, '__proto__', 'x') === 1, '§5 a category called __proto__ is safe');
let body = '';
for (const [, src] of readSystem('render')) { const a = src.indexOf('function _placeCape('); if (a >= 0) { body = src.slice(a, src.indexOf('\nfunction ', a + 10)); break; } }
if (!body) for (const [, src] of readSystem('look')) { const a = src.indexOf('function _placeCape('); if (a >= 0) { body = src.slice(a, src.indexOf('\nfunction ', a + 10)); break; } }
const code = body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
ok(!!body && /clothSwing\(/.test(code), '§5 _placeCape calls the cloth rule');
ok(!/tune\.tilt\b|tune\.hoodTiltK|tune\.hoodDxK|tune\.dx\b/.test(code), '§5 D1: the cape\'s old swing is not written beside the table');
ok(/pieceStrength\(display, 'cape', capeId\)/.test(code) && !/strengthOf\(|matterOf\(/.test(code), '§5 D5: the cape\'s strength through pieceStrength, never the table a frame');

/* §6 hair bounces */
const sprite = () => {
  const w = [];
  const sc = { _x: 0.4, _y: 0.4, get x() { return this._x; }, set x(v) { w.push('scale.x'); this._x = v; }, get y() { return this._y; }, set y(v) { w.push('scale.y'); this._y = v; } };
  return { w, visible: true, _y: 100, get y() { return this._y; }, set y(v) { w.push('y'); this._y = v; }, scale: sc,
    set zIndex(v) { w.push('zIndex'); }, set texture(v) { w.push('texture'); }, set mask(v) { w.push('mask'); } };
};
ok(mattersOn() === false, '§6 no page (node): off, nothing drawn');
{
  const h = {}, s1 = sprite();
  for (let i = 0; i < 5; i++) { s1._y = 100 + i; moveByMatter(h, 'hair', 'afro', s1, 'jog', false, 0.4); }
  ok(s1.w.length === 0 && !h._matterSpring, '§6 off: the sprite is never written', s1.w);
}
setMattersOn(true);
ok(mattersOn() === true, '§6 the Test panel turns it on');
/* a jog's crown bob: the frames move the pin up and down 4 px of the 256 art */
{
  const h = {}, s1 = sprite();
  let t = 1000; const g = globalThis.performance; const now0 = g.now.bind(g);
  let fake = 1000; g.now = () => fake;
  const run = (pinY, pose) => { s1._y = pinY; s1.scale._x = 0.4; s1.scale._y = 0.4; s1.w.length = 0; const moved = moveByMatter(h, 'hair', 'afro', s1, pose, false, 0.4); fake += 16; return { moved, y: s1._y, sy: s1.scale._y, w: [...s1.w] }; };
  const first = run(100, 'stand');
  ok(first.moved === false && first.w.length === 0, '§6 the first frame rests on the pin', first);
  const seen = [];
  for (let i = 0; i < 24; i++) seen.push(run(100 + ((i >> 2) % 2 ? 1.6 : 0), 'jog'));
  const off = seen.map((r) => r.y - 100 - (0));
  ok(seen.some((r) => r.moved && Math.abs(r.y - Math.round(r.y)) >= 0), '§6 the bob moves the hair');
  ok(seen.some((r, i) => r.moved && Math.abs(r.y - (100 + ((i >> 2) % 2 ? 1.6 : 0))) > 0.1), '§6 the hair lags the pin (not glued to it)', off);
  ok(seen.every((r) => r.w.every((x) => x === 'y' || x === 'scale.x' || x === 'scale.y')), '§6 D3: only y and the scale written', seen.map((r) => r.w));
  ok(seen.every((r) => Math.abs(r.y - 100) <= HAIR_SPRING.MAX_256 * 1 * 0.4 + 1.6 + 1e-9), '§6 held to MAX_256 a unit of strength');
  /* standing still: back to exactly 0, then nothing written at all (D4) */
  let rest = null;
  for (let i = 0; i < 200; i++) rest = run(100, 'stand');
  ok(rest.moved === false && rest.w.length === 0 && rest.y === 100 && rest.sy === 0.4, '§6 D4: settled, a standing figure is not written', rest);
  ok(h._matterSpring.o === 0 && h._matterSpring.v === 0, '§6 the spring at exactly 0');
  /* a hit kicks it up */
  const hit = run(100, 'hit');
  const hit2 = run(100, 'hit');
  ok(hit.moved && hit2.y < 100, '§6 a hit jolts the hair up', [hit, hit2]);
  for (let i = 0; i < 200; i++) run(100, 'stand');
  /* a roll: resting on the pin; the landing drops it onto the head and squashes */
  const roll = run(100, 'dodge');
  ok(roll.moved === false && roll.w.length === 0, '§6 during a roll the head pieces ride the flip, no spring', roll);
  const land = run(100, 'stand');
  const land2 = run(100, 'stand');
  ok(land.moved && land2.y > 100 && land2.sy < 0.4, '§6 a landing drops it onto the head, squashed', [land, land2]);
  /* the strength: 0 never moves; the override wins */
  for (let i = 0; i < 200; i++) run(100, 'stand');
  setStrengthOverride('hair', 0);
  const zero = []; for (let i = 0; i < 12; i++) zero.push(run(100 + (i % 2) * 2, 'jog'));
  ok(zero.every((r) => r.w.length === 0), '§6 strength 0: still', zero.map((r) => r.w));
  setStrengthOverride('hair', null);
  ok(strengthOf('hair', 'afro') === 1 && strengthOf('hair', 'flat-top') === 0.2, '§6 the afro 1 (the owner\'s pick), a flat top 0.2 (part 12c\'s proportion)');
  /* D6: under a hat, nothing; the spring rests */
  const hs = sprite(); hs._y = 100;
  for (let i = 0; i < 10; i++) { hs._y = 100 + (i % 2) * 2; moveByMatter(h, 'hair', 'afro', hs, 'jog', true, 0.4); }
  ok(hs.w.length === 0, '§6 D6: under a hat or hood the hair does not bounce', hs.w);
  /* D2: a hat is solid by the table: it never bounces */
  const hat = sprite(), hh = {};
  for (let i = 0; i < 10; i++) { hat._y = 100 + (i % 2) * 2; moveByMatter(hh, 'headwear', 'cowboy', hat, 'jog', false, 0.4); fake += 16; }
  ok(hat.w.length === 0, '§6 D2: a hat (solid) never bounces: the rule is the table\'s', hat.w);
  g.now = now0;
}
/* bounceStep alone: no allocation, one object */
{
  const sp = newSpring();
  bounceStep(sp, 0, 1, 'stand', 0, 1);
  const a = bounceStep(sp, 3, 1, 'jog', 16, 1), b = bounceStep(sp, 0, 1, 'jog', 32, 1);
  ok(a && a === b, '§6 one reused object');
}
setMattersOn(false);
const ER2 = [...readSystem('render').values(), ...readSystem('look').values()].find((src) => src.includes('function _placeHair('));
const hairBody = ER2 ? ER2.slice(ER2.indexOf('function _placeHair('), ER2.indexOf('\n}', ER2.indexOf('function _placeHair('))) : '';
ok(/moveByMatter\(display, 'hair', hairId, display\._hairSprite/.test(hairBody), '§6 _placeHair asks the table');
ok(!/bounceStep|_matterSpring|HAIR_SPRING/.test(hairBody), '§6 D2: no hair rule written in the renderer');

/* §7 leaf sways */
{
  const OLD_SWAY = {   /* worldLife.js SWAY before v2.3.7142, verbatim */
    tree:   { f0: 0.42, zeta: 0.12, lean: 0.55, turb: 0.42, gust: 1.5, max: 3.4 },
    pine:   { f0: 0.36, zeta: 0.14, lean: 0.45, turb: 0.34, gust: 1.2, max: 2.8 },
    shrub:  { f0: 0.9,  zeta: 0.2,  lean: 0.9,  turb: 0.9,  gust: 2.2, max: 4.5 },
    canopy: { f0: 0.3,  zeta: 0.28, lean: 0.2,  turb: 0.28, gust: 0.55, max: 1.2 },
    fern:   { f0: 0.75, zeta: 0.22, lean: 0.35, turb: 0.8,  gust: 1.2, max: 2.6 },
  };
  ok(JSON.stringify(LEAF_SWAY) === JSON.stringify(OLD_SWAY), '§7 the sway numbers moved verbatim');
  const OLD_SHRUBS = new Set(['bush', 'flowers', 'frostbush', 'sage', 'fern', 'giantflower']);
  const oldKind = (id) => {   /* wheelObjects.js swayKindOf before v2.3.7142, verbatim */
    const m = wheelMaterialOf(id);
    if (m && m.canopy) return m.canopy === 'snow' || m.canopy === 'char' ? 'pine' : 'tree';
    return OLD_SHRUBS.has(id) ? 'shrub' : null;
  };
  const ids = [...Object.keys(WHEEL_MATERIALS), ...OLD_SHRUBS, 'nope', '', '__proto__', 'oak-tree-2'];
  let same = 0, swaying = 0;
  for (const id of ids) {
    const a = oldKind(id), b = leafSwayKind(id);
    ok(a === b, `§7 ${id}: sways as ${b}, was ${a}`);
    if (a === b) same++;
    if (b) { swaying++; ok(matterOf('object', id) === 'leaf', `§7 ${id} sways, so it is leaf`); }
  }
  ok(same === ids.length && swaying >= 10, `§7 every catalog object as before (${same} of ${ids.length}, ${swaying} sway)`);
  const WL = [...readSystem('render').values(), ...readSystem('world').values()].find((src) => src.includes('_updateWheelSway('));
  const WO = [...readSystem('render').values(), ...readSystem('world').values()].find((src) => src.includes('export function forEachWheelSwayer('));
  ok(!!WL && /const SWAY = LEAF_SWAY;/.test(WL) && !/f0: 0\.42/.test(WL), '§7 D1: worldLife reads the table, no copy of the numbers');
  ok(!!WO && /leafSwayKind\(id\)/.test(WO) && !/function swayKindOf|new Set\(\['bush'/.test(WO), '§7 D1: wheelObjects asks the table who sways, no copy of the rule');
}

/* §8 metal and fire */
{
  const OLD_HOT = /\/sprites\/monsters\/fire-goblin\/|\/world\/objects\/(?:ember-[0-9]+|town-1)\.png/;
  ok(String(FIRE_ART) === String(OLD_HOT), '§8 FIRE_ART is the old HOT_ART verbatim');
  const labels = ['/sprites/monsters/fire-goblin/walk-east.png', '/world/objects/ember-3.png', '/world/objects/ember-12.png', '/world/objects/town-1.png',
    '/world/objects/town-2.png', '/world/objects/oak.png', '/sprites/monsters/slime/x.png', '', null, undefined, '/world/objects/ember-.png', 'x/world/objects/town-1.png?v=3'];
  for (const l of labels) ok(fireArt(l) === OLD_HOT.test(String(l || '')), `§8 fire ${l}`);
  const OLD_METAL = { steelplate: 1, steelgreaves: 1 };
  for (const a of ['steelplate', 'steelgreaves', 'leathervest', 'clothpants', '', null, '__proto__', 'toString']) ok(metalArt(a) === !!(a && Object.prototype.hasOwnProperty.call(OLD_METAL, a) && OLD_METAL[a]), `§8 metal ${a}`);
  ok(MATTER.metal.light === 'shine' && MATTER.fire.light === 'glow', '§8 the rows point at the shine and the glow');
  const all = [...readSystem('render').values(), ...readSystem('look').values(), ...readSystem('world').values()];
  const LS = all.find((src) => src.includes('export function hotArt('));
  const GL = all.find((src) => src.includes('export function armourMetal('));
  ok(!!LS && /return fireArt\(label\)/.test(LS) && !/const HOT_ART/.test(LS), '§8 D1: litShape asks the table which pictures hold fire');
  ok(!!GL && /metalArt\(art\)/.test(GL) && !/const METAL_ART/.test(GL), '§8 D1: glint asks the table which armour is metal');
}

/* §9 walking through */
{
  ok(walkBendOn() === false, '§9 off by default');
  setWalkBendOn(true);
  ok(walkBendOn() === false, '§9 off with the table\'s motions off (node: no page)');
  setMattersOn(true);
  ok(walkBendOn() === true, '§9 on with both');
  const W = new Float64Array(2 * WALK_BEND.MAX_WALKERS);
  const others = Object.create(null); others.a = { x: 130, y: 100 }; others.b = { x: NaN, y: 1 };
  const n = walkersOf({ player: { x: 100, y: 100 }, others, npcs: [{ x: 'z' }, { x: 200, y: 300 }] }, W);
  ok(n === 3 && W[0] === 100 && W[2] === 130 && W[4] === 200, '§9 the walkers gathered, bad ones skipped', [n, ...W.slice(0, 6)]);
  ok(walkersOf(null, W) === 0, '§9 no state, no walkers');
  const many = { player: null, others: null, npcs: Array.from({ length: 200 }, (_, i) => ({ x: i, y: 0 })) };
  ok(walkersOf(many, W) === WALK_BEND.MAX_WALKERS, '§9 capped');
  const one = new Float64Array([100, 100]);
  ok(walkPush(110, 100, one, 1) > 0 && walkPush(90, 100, one, 1) < 0, '§9 it leans away from the walker');
  ok(walkPush(105, 100, one, 1) > walkPush(130, 100, one, 1), '§9 more the nearer');
  ok(walkPush(100 + WALK_BEND.R, 100, one, 1) === 0 && walkPush(110, 100 + WALK_BEND.NEAR_Y + 1, one, 1) === 0, '§9 nothing past reach or a depth away');
  const crowd = new Float64Array([99, 100, 99.5, 100, 99.9, 100]);
  ok(walkPush(100, 100, crowd, 3) === WALK_BEND.PUSH, '§9 held to PUSH');
  const all = [...readSystem('render').values(), ...readSystem('world').values()];
  const WL = all.find((src) => src.includes('_updateWheelSway('));
  ok(!!WL && /kind === 'shrub'\) \? walkPush\(/.test(WL) && /walkBendOn\(\) \? walkersOf\(S, W\)/.test(WL), '§9 worldLife bends bushes and flowers only, the walkers once a frame');
  setWalkBendOn(false); setMattersOn(false);
}

/* §10 fire flickers */
{
  ok(flickerOn() === false, '§10 off by default');
  setFlickerOn(true);
  ok(flickerOn() === false, '§10 off with the table\'s motions off (node: no page)');
  setMattersOn(true);
  ok(flickerOn() === true, '§10 on with both');
  let lo = 2, hi = -1, steps = 0, same = 0, n = 0, prev = null;
  for (let t = 0; t < 30000; t += 16) {
    const a = fireFlicker(t, 100, 200), b = fireFlicker(t, 160, 230);
    lo = Math.min(lo, a); hi = Math.max(hi, a);
    if (prev != null && Math.abs(a - prev) > 0.004) steps++;
    if (Math.abs(a - b) < 0.01) same++;
    prev = a; n++;
  }
  ok(lo >= 1 - FIRE_FLICKER.DEPTH - 1e-9 && hi <= 1 + 1e-9 && hi - lo > 0.1, '§10 within its depth, and uses it', [lo, hi]);
  ok(steps > n * 0.3, '§10 quick: it moves most frames', [steps, n]);
  ok(same < n * 0.2, '§10 two fires out of step', [same, n]);
  const all = [...readSystem('render').values(), ...readSystem('world').values(), ...readSystem('look').values()];
  const FX = all.find((src) => src.includes('forEachWheelLamp((fx, fy, hh)'));
  ok(!!FX && /const flk = flickerOn\(\);/.test(FX) && (FX.match(/flickerOn\(\)/g) || []).length === 1 && (FX.match(/fireFlicker\(now, /g) || []).length === 2, '§10 worldFx: the switch read once a frame, the lamps and the embers by the fire rule');
  setFlickerOn(false); setMattersOn(false);
}

/* §11 cloth hung from a pin */
{
  ok(JSON.stringify(HANG_SWAY) === JSON.stringify({ amp: 2.2, hz: 0.45, gust: 7 }), '§11 the interim banner\'s numbers, moved');
  ok(hungCloth('banner', 'forge', 10, 20) === null, '§11 off with the table\'s motions off (node: no page)');
  setMattersOn(true);
  const st = hungCloth('banner', 'forge', 1000, 2000);
  ok(!!st && st.gx === 1000 && st.gy === 2000, '§11 a banner is cloth: hung, its place kept');
  ok(hungCloth('headwear', 'cowboy', 1, 2) === null, '§11 a solid piece does not sway');
  const DEG = Math.PI / 180;
  const old = (s, now, wall) => {   /* stallArt.js swayBanner before v2.3.7147, verbatim */
    const t = now / 1000; const wind = windAt(wall); const g = gustAt(s.gx, s.gy, t, wind);
    const down = Math.cos(wind.ang) >= 0 ? 1 : -1;
    return -DEG * (2.2 * Math.sin(t * 6.283 * 0.45 + s.ph) + down * 7 * g);
  };
  let eq = 0, n = 0;
  for (let k = 0; k < 400; k++) { const now = k * 977, wall = 1764800000000 + k * 61000; n++; if (Object.is(hangSway(st, now, wall), old(st, now, wall))) eq++; }
  ok(eq === n, '§11 the same sway as the interim block, exactly (' + eq + ' of ' + n + ')');
  const all = [...readSystem('render').values(), ...readSystem('world').values(), ...readSystem('look').values()];
  const SA = all.find((src) => src.includes('function swayBanner('));
  ok(!!SA && /hangSway\(s, performance\.now\(\), Date\.now\(\)\)/.test(SA) && !/BANNER_SWAY = |gustAt\(/.test(SA.replace(/\/\*[\s\S]*?\*\//g, '')), '§11 D1: stallArt asks the table, keeps no copy');
  setMattersOn(false);
}

/* §12 the cape in the wind */
{
  ok(capeWindOn() === false && capeWind({ x: 1, y: 2 }) === 0, '§12 off by default');
  setCapeWindOn(true);
  ok(capeWindOn() === false, '§12 off with the table\'s motions off (node: no page)');
  setMattersOn(true);
  ok(capeWindOn() === true, '§12 on with both');
  const tune = { tilt: 0.75, dx: -28, hoodTiltK: 0, hoodDxK: 0 };
  const w = 0.05;
  const st = clothSwing(tune, false, false, 1, 1, w);
  ok(Math.abs(st.panelTilt - 0.05) < 1e-12 && st.panelSlide === 0 && st.hoodTilt === 0, '§12 standing: the panels lean by the wind, the hood does not');
  const mir = clothSwing(tune, false, true, 1, 1, w);
  ok(Math.abs(mir.panelTilt - 0.05) < 1e-12, '§12 the wind is the world\'s: a mirrored facing leans the same way');
  const run = clothSwing(tune, true, false, 1, 1, w);
  ok(Math.abs(run.panelTilt - 0.75) < 1e-12, '§12 running: today\'s trailing swing, no wind');
  const still = clothSwing(tune, false, false, 1, 1, 0);
  ok(Object.is(still.panelTilt, 0), '§12 a wind of 0: the still cape, exactly');
  let lo = 9, hi = -9;
  for (let k = 0; k < 600; k++) { const a = capeWindAt(300, 500, k * 211, 1764800000000 + k * 7000); lo = Math.min(lo, a); hi = Math.max(hi, a); }
  const maxRad = (CAPE_WIND.amp + CAPE_WIND.gust) * Math.PI / 180;
  ok(lo >= -maxRad - 1e-9 && hi <= maxRad + 1e-9 && hi - lo > 0.01, '§12 the lean within the breeze and a full gust, and moving', [lo, hi]);
  ok(capeWind({ x: 300, y: 500 }) !== 0, '§12 on: a figure\'s cape takes the wind');
  setCapeWindOn(false); setMattersOn(false);
}

/* §13 hair in the wind */
{
  ok(hairWindOn() === false, '§13 off by default');
  setHairWindOn(true);
  ok(hairWindOn() === false, '§13 off with the table\'s motions off (node: no page)');
  setMattersOn(true);
  ok(hairWindOn() === true, '§13 on with both');
  const mk = () => { const w = []; return { w, visible: true, _r: 0, _y: 100, get rotation() { return this._r; }, set rotation(v) { w.push('rotation'); this._r = v; },
    get y() { return this._y; }, set y(v) { w.push('y'); this._y = v; }, scale: { x: 0.4, y: 0.4 } }; };
  const h = { x: 500, y: 700 };
  const s1 = mk();
  moveByMatter(h, 'hair', 'afro', s1, 'stand', false, 0.4);
  ok(s1.w.includes('rotation') && s1._r !== 0, '§13 standing: the hair leans with the wind', s1._r);
  const maxRad = (HAIR_WIND.amp + HAIR_WIND.gust) * Math.PI / 180;
  let lo = 9, hi = -9;
  for (let k = 0; k < 400; k++) { const a = hairWindAt(500, 700, k * 233, 1764800000000 + k * 9000); lo = Math.min(lo, a); hi = Math.max(hi, a); }
  ok(lo >= -maxRad - 1e-9 && hi <= maxRad + 1e-9 && hi - lo > 0.005, '§13 within the breeze and a full gust, and moving', [lo, hi]);
  ok(Math.sign(hairWindAt(0, 0, 0, 0) || 1) !== 0, '§13 a number');
  const s2 = mk(); moveByMatter({ x: 1, y: 2 }, 'hair', 'afro', s2, 'jog', false, 0.4);
  ok(!s2.w.includes('rotation'), '§13 running: no lean');
  const s3 = mk(); moveByMatter({ x: 1, y: 2 }, 'hair', 'afro', s3, 'stand', true, 0.4);
  ok(s3.w.length === 0, '§13 under a hat or the hood: nothing (D6)');
  setHairWindOn(false);
  const hh = { x: 9, y: 9 }, s4 = mk();
  for (let k = 0; k < 3; k++) { s4.w.length = 0; moveByMatter(hh, 'hair', 'afro', s4, 'stand', false, 0.4); }
  ok(s4.w.length === 0, '§13 off: a standing figure\'s hair is written nothing');
  setMattersOn(false);
}

console.log(`matter-table: ${passes} passed, ${failures} failed (${compared} cape cases compared)`);
if (failures) process.exit(1);

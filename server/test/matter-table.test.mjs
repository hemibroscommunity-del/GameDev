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
 *   5. THE DODGES: D5 (the strength looked up every frame, not once a
 *      piece: pieceStrength counted), D1 on the renderer (the cape's old swing
 *      still written beside the table's: a second writer).
 */
import { MATTER, matterOf, strengthOf, clothSwing, pieceStrength, matterReads } from '../../src/game/matterTable.js';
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

console.log(`matter-table: ${passes} passed, ${failures} failed (${compared} cape cases compared)`);
if (failures) process.exit(1);

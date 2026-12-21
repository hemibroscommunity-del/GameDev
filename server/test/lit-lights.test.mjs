/* ═══ v2.3.6964: LIT 2D, WHAT CASTS LIGHT AND THE NIGHT (card LIT, PR 5) ═══
 *
 * The page's rules for part 5 of lit 2D (src/rendering/litShape.js,
 * paletteTex.js, lookPalette.js, game/timeOfDay.js): it imports nothing from
 * server/src, deploys nothing.  Pixi is stood in as lit-ground.test does.
 *
 *   §1 what glows: fire's colours, and only in a picture that holds fire
 *      (the autumn maple's leaves are fire's colours too);
 *   §2 the hot rows: set only while lit draws, cleared when a row is given back;
 *   §3 the slope with no staircase: no jump at a block's edge, the old slope
 *      at a block's middle, both programs reading it;
 *   §4 daylight throughout the cycle, with explicit lighting previews;
 *   §5 remains and the fireball through the strip door (their shapes asked for);
 *   §6 `?lit=0` still today's picture (the flat programs carry nothing).
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-5.md):
 *   D1 glow by colour alone (no hot row): §1c;  D2 a row's hot bit kept after
 *   it is given back: §2c;  D3 the block's own slope kept (the staircase):
 *   §3a;  D4 the night's off-ramp the wrong way round: §4a/b;  D5 a remains
 *   still loaded whole: §5.
 */
import { register } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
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

const T = await import('../../src/rendering/paletteTex.js');
const L = await import('../../src/rendering/litShape.js');

/* §1 what glows */
const G = L.glowOf;
check('§1a fire\'s colours glow: flame orange, a lamp\'s yellow, lava, an ember',
  G(1, 0.55, 0.1) && G(1, 0.88, 0.35) && G(0.95, 0.45, 0.05) && G(0.9, 0.35, 0.1));
check('§1b skin, sand, blonde hair, wood, a red roof, white, grass do not',
  !G(0.95, 0.75, 0.6) && !G(0.9, 0.78, 0.5) && !G(0.9, 0.8, 0.5) && !G(0.5, 0.3, 0.15) && !G(0.75, 0.15, 0.12) && !G(1, 1, 1) && !G(0.3, 0.7, 0.2));
check('§1c ...and only in a picture that holds fire: the goblin, the Flame Fields\' objects, the lamp posts\' page -- never the maple, a building, the commons',
  L.hotArt('/sprites/monsters/fire-goblin/walk-s.png?v=9') && L.hotArt('/sprites/monsters/fire-goblin/fireball.png') && L.hotArt('/world/objects/ember-1.png?v=3')
  && L.hotArt('/world/objects/town-1.png') && !L.hotArt('/sprites/trees/wood-maple.png') && !L.hotArt('/world/objects/buildings-15.png')
  && !L.hotArt('/world/objects/commons-2.png') && !L.hotArt('/world/objects/town-12.png') && !L.hotArt('wheel-ground'));
const D = L.LIT_FRAG_DECL;
check('§1d the program\'s test is the same numbers, and it asks the row first (litLight: litHotRow(row) && litGlow(c))',
  D.includes(`k.r > ${L.LIT.GLOW_V} && k.g > ${L.LIT.GLOW_G} * k.r && (k.r - k.b) > ${L.LIT.GLOW_S} * k.r`)
  && /return \(litHotRow\(row\) && litGlow\(c\)\) \? max\(s, 1\.0 \+ /.test(D) && L.LIT_APPLY.includes('litLight(c, row, litShade('));

/* §2 the hot rows */
const r0 = L.litHotRows();
T.makePaletteSource({ idx: new Uint8Array(16), w: 4, h: 4, stride: 4, rgba: new Uint8Array([200, 90, 10, 255]), label: '/sprites/monsters/fire-goblin/walk-s.png' });
check('§2a while the flat programs draw (no renderer said lit) a hot picture marks no row', L.litHotRows() === r0, L.litHotRows());
L.setLitRenderer('Apple GPU');
/* (the stand-in Pixi makes a new atlas each call: every picture here takes row 0, so each is asked alone) */
const marks = (label, more) => { L.litHotRow(0, false); const n = L.litHotRows();
  T.makePaletteSource(Object.assign({ idx: new Uint8Array(16), w: 4, h: 4, stride: 4, rgba: new Uint8Array([200, 90, 10, 255]), label }, more || {}));
  const got = L.litHotRows() - n; L.litHotRow(0, false); return got; };
const mk = { page: marks('/world/objects/ember-1.png?v=1'), maple: marks('/sprites/trees/wood-maple.png'), ground: marks('wheel-ground', { litColours: true, hot: true }), plainGround: marks('wheel-ground', { litColours: true }) };
check('§2b lit: the Flame Fields\' object page and its ground mark their rows; the maple and the other lands\' ground do not',
  mk.page === 1 && mk.ground === 1 && mk.maple === 0 && mk.plainGround === 0, mk);
const row = T.takePaletteRow(new Uint8Array(4));
L.litHotRow(row, true);
const n1 = L.litHotRows();
T.givePaletteRow(row);
check('§2c a row given back holds no fire (the next picture on it is not lit as fire)', L.litHotRows() === n1 - 1, { n1, now: L.litHotRows() });
L.litHotRow(-1, true); L.litHotRow(256, true);
check('§2d a row outside the atlas is never marked', L.litHotRows() === n1 - 1);

/* §3 the slope with no staircase */
/* a dome of blocks, read along a line through two block edges: the old
   slope (the block's own) jumps at each edge, the new one does not */
const H = (bx, by) => 60 * Math.max(0, 1 - ((bx - 5.3) ** 2 + (by - 4.7) ** 2) / 30);
const oldSlope = (p) => {
  const fl = [Math.floor(p[0]), Math.floor(p[1])], f = [p[0] - fl[0], p[1] - fl[1]];
  const h00 = H(fl[0], fl[1]), h10 = H(fl[0] + 1, fl[1]), h01 = H(fl[0], fl[1] + 1), h11 = H(fl[0] + 1, fl[1] + 1);
  return [(h10 - h00) * (1 - f[1]) + (h11 - h01) * f[1], (h01 - h00) * (1 - f[0]) + (h11 - h10) * f[0]];
};
const newSlope = (p) => {
  const c = [Math.floor(p[0] + 0.5), Math.floor(p[1] + 0.5)];
  const q = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) q.push(H(c[0] + i, c[1] + j));
  return L.slope9(q, [p[0] - c[0], p[1] - c[1]]);
};
let jOld = 0, jNew = 0;
for (let x = 2; x < 9; x += 0.0625) {
  const a = [x, 3.3], b = [x + 0.0625, 3.3];
  const o0 = oldSlope(a), o1 = oldSlope(b), n0 = newSlope(a), n1b = newSlope(b);
  jOld = Math.max(jOld, Math.hypot(o1[0] - o0[0], o1[1] - o0[1]));
  jNew = Math.max(jNew, Math.hypot(n1b[0] - n0[0], n1b[1] - n0[1]));
}
check('§3a no jump at a block\'s edge: the slope a sixteenth of a block apart changes 4x less than the old one did', jNew * 4 < jOld, { jOld, jNew });
const mid = newSlope([5, 4]);
check('§3b at a block\'s middle it is the difference half a block either side (the bilinear\'s own slope there)',
  Math.abs(mid[0] - (H(6, 4) - H(4, 4)) / 2) < 1e-9 && Math.abs(mid[1] - (H(5, 5) - H(5, 3)) / 2) < 1e-9, mid);
const LP = readFileSync(join(SRC, 'rendering/lookPalette.js'), 'utf8');
check('§3c both programs read it: the world\'s (litGrad) and the characters\' (lookLitGrad), at a texel\'s middle',
  /return litSlope9\(q, p - c\)/.test(D) && D.includes('(floor(uv * vec2(sz)) + 0.5) * 0.25 - 0.5')
  && LP.includes('return litSlope9(q, p - c) * (255.0') && LP.includes('highp vec2 p = (floor(P) + 0.5) * 0.25 - 0.5;'));
check('§3d the lit splices still all find their lines', T.litSpliced() === true);

/* §4 the night */
const tod = await import('../../src/game/timeOfDay.js');
globalThis.location = { search: '' };
const heldPlain = tod.nightHeld();
globalThis.location = { search: '?night=0' };
const heldZero = tod.nightHeld();
globalThis.location = { search: '?night=1' };
const heldOne = tod.nightHeld();
delete globalThis.location;
check('§4a the explicit daylight override is separate from the paused clock', heldPlain === false && heldOne === false, { heldPlain, heldOne });
check('§4b `?night=0` holds it, as before', heldZero === true);
const WT = readFileSync(join(SRC, 'game/worldTrial.js'), 'utf8');
check('§4c the Wheel asks the off-ramp each frame (setAlwaysDay((inTrial || coming) && nightHeld()))', WT.includes('setAlwaysDay((inTrial || coming) && nightHeld());') && !/setAlwaysDay\(inTrial \|\| coming\);/.test(WT));
const SWT = readFileSync(join(ROOT, 'tools/guards/lib/switches.mjs'), 'utf8');
check('§4d `?night` has its row in the switch table', /name: '\?night', side: 'page'[^\n]*born: 6964[^\n]*thrown: '=0'/.test(SWT));

/* v2.3.7128: Exercise the actual clock, including a trip out of the Wheel.
   The phone harness normally sets its own day override. */
for (const held of [false, true, false]) {
  tod.setAlwaysDay(held);
  const fullDay = Object.values(tod.NAMED_PHASES).every((phase) => {
    const light = tod.lightingAt(tod.dayPhase((1 + phase) * tod.DAY_CYCLE_MS));
    return light.phase === tod.NAMED_PHASES.day && light.name === 'day'
      && light.lamp === 0 && light.mul.every((v) => v === 1);
  });
  check('§4e all hours stay at full daylight, Wheel override ' + held, fullDay);
}
globalThis.window = { __btTod: 'night' };
check('§4f a lighting preview can still exercise the night renderer', tod.dayPhase() === tod.NAMED_PHASES.night);
delete globalThis.window;

/* §5 remains and the fireball through the strip door */
const strips = [
  ['rendering/fireGoblinSprites.js', 'fire-goblin/fireball.png'], ['rendering/fireGoblinSprites.js', 'fire-goblin/remnants.png'],
  ['rendering/skeletonSprites.js', 'skeleton/remnants.png'], ['rendering/snowmanSprites.js', 'snowman-remnants.png'],
];
const whole = strips.filter(([f, u]) => {
  const t = readFileSync(join(SRC, f), 'utf8');
  return !new RegExp(`loadTrackedStrip\\([^)]*${u.replace(/[.\\/-]/g, '\\$&')}`).test(t);
});
check('§5 the goblin\'s fireball and remains, the skeleton\'s and the snowman\'s remains come through the strip door (their colour numbers and shapes)', whole.length === 0, whole);

/* §6 ?lit=0 */
const X = T.paletteProgramTexts();
check('§6 the flat programs carry nothing of the light (no glow, no hot row, no slope)', X.flat.every((t) => !/vLit|litG|litGlow|litHot|uLit|litSlope9/.test(t)));

console.log(`\nlit-lights: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

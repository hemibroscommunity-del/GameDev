/* ═══ v2.3.6041: THE SLIME'S UNLOAD LETS THE STRIPS GO AND KEEPS THE SINGLES (card V6 PR 2, TRAPS §49) ═══
 *
 * TRAPS §49: an unload and its module's state are checked against each other
 * as a list.  slimeSprites.js's unload (unloadSlimeSprites, v2.3.5256) lets
 * the walking strips go when no slime is near; the splat, the orb and the
 * hit's still are loaded once behind the first loading screen and kept for
 * the page's life (`singlesPromise`, `_stillSet`: each declared `kept:`, which
 * tools/guards/traps-phone-memory.test.mjs reads).  This runs the real module
 * in node (pixi.js and the strip door stood in for) and holds both halves:
 *   1. the singles load once: the splat and the orb have their frame, the
 *      hit's still is in;
 *   2. the strips load through the strip door, into the 'slime' bundle;
 *   3. the unload empties the strips and lets the 'slime' bundle go,
 *      and leaves the splat, the orb and the still as they were;
 *   4. after it the singles are not asked for again (the same promise, no
 *      new load), and the still is the same picture;
 *   5. a load after the unload fills the strips again, the same count, never
 *      stacked on what went (§49's 16 frames for 8).
 * v2.3.6970 (card LIT, PR 11): the splat and the orb come through the strip
 * door too (lit), in their own bundle 'slime-singles' that no unload names.
 * Break proofs (2026-11-18, each tried in a scratch copy, then undone):
 *   `singlesPromise = null;` in unloadSlimeSprites          -> FAIL 4 (asked again)
 *   `SHEETS.remnants.frames = [];` in unloadSlimeSprites    -> FAIL 3 (the splat gone)
 *   the strips' `frames = []` gone from unloadSlimeSprites  -> FAIL 3 (the strips kept)
 */
import { register } from 'node:module';

/* Server CI installs only server/'s packages: pixi.js is stood in for, and
   the strip door (zoneTextures.js) and the picture keeper (picsOnce.js) are
   the test's own, so what the module asks of them is counted */
const PIXI_STUB = `
export class Rectangle { constructor(x, y, w, h) { Object.assign(this, { x, y, w, h }); } }
export class Texture {
  constructor(o) { this.source = (o && o.source) || {}; this.frame = o && o.frame; }
  static from(b) { const t = new Texture({ source: { bitmap: b } }); return t; }
}
export const Assets = { load: async (url) => { globalThis.__slimeT.assets.push(url); return { source: { width: 128, url } }; } };
export const Cache = { has: () => false, remove: () => {} };
`;
const ZONE_STUB = `
export async function loadTrackedStrip(bundle, url, w, h) {
  globalThis.__slimeT.strips.push(bundle + ' ' + url);
  const rupture = url.includes('/slime-rupture-');
  if (rupture && (w !== 256 || h !== 256)) throw Error('wrong rupture cell');
  return Array.from({ length: rupture ? 16 : 8 }, (_, i) => ({ url, i, alive: true }));
}
export async function unloadBundle(b) { globalThis.__slimeT.unloads.push(b); return 0; }
`;
const PICS_STUB = 'export function keepPageCopy() {}';
/* v2.3.6970 (card LIT, PR 11): the singles wait for the colour-numbers program's decision (p256.js), stood in for */
const P256_STUB = 'export async function whenPaletteDecided() { return true; }';
globalThis.__slimeT = { assets: [], strips: [], unloads: [], fetches: [] };
register('data:text/javascript,' + encodeURIComponent(
  `const stub = (src) => ({ url: 'data:text/javascript,' + encodeURIComponent(src), shortCircuit: true });
   export async function resolve(s, c, next) {
     if (s === 'pixi.js') return stub(${JSON.stringify(PIXI_STUB)});
     if (c.parentURL && c.parentURL.endsWith('/slimeSprites.js')) {
       if (s === './zoneTextures.js') return stub(${JSON.stringify(ZONE_STUB)});
       if (s === './picsOnce.js') return stub(${JSON.stringify(PICS_STUB)});
       if (s === './p256.js') return stub(${JSON.stringify(P256_STUB)});
     }
     return next(s, c);
   }`));
globalThis.fetch = async (url) => { globalThis.__slimeT.fetches.push(String(url)); return { ok: true, blob: async () => ({}) }; };
globalThis.createImageBitmap = async () => ({ bitmap: true });

const M = await import('../../src/rendering/slimeSprites.js');
const T = globalThis.__slimeT;

let failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('PASS', name);
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail).slice(0, 600) : ''); }
}
const STRIPS = ['idle', 'shoot', 'hit', 'death', 'rupture'];
const counts = () => Object.fromEntries([...STRIPS, 'remnants', 'projectile'].map((k) => [k, M.frameCount(k)]));
const loaded = () => STRIPS.every((k) => M.frameCount(k) === (k === 'rupture' ? 16 : 8));

check('0: the walking road is the default (guard)', M.SLIME_WALK === true);

/* 1. the singles, once */
const p1 = M.loadSlimeSingles();
await p1;
const still1 = M.getHitStill();
/* v2.3.6970 (card LIT, PR 11): lit (no `?litfx=0`), the splat and the orb come through the strip door, in a bundle
   of their own ('slime-singles', never let go), not Assets.load */
const singleStrips = () => T.strips.filter((x) => x.startsWith('slime-singles '));
check('1: the singles load once: the splat and the orb have their frames (through the strip door, their own bundle), the hit\'s still is in',
  M.frameCount('remnants') > 0 && M.frameCount('projectile') > 0 && !!still1 && T.assets.length === 0 && T.fetches.length === 1
    && singleStrips().join() === 'slime-singles /sprites/monsters/slime-remnants-v1.png,slime-singles /sprites/monsters/slime-projectile-v1.png',
  { counts: counts(), assets: T.assets, strips: T.strips, fetches: T.fetches });
const slimeStrips = () => T.strips.filter((x) => x.startsWith('slime '));

/* 2. the strips, through the strip door */
await M.loadSlimeSprites();
check('2: the strips load through the strip door into the \'slime\' bundle',
  loaded() && slimeStrips().length === STRIPS.length && T.strips.length === STRIPS.length + 2, { counts: counts(), strips: T.strips });

/* 3. the unload */
const splat = M.getFrame('remnants', 0), orb = M.getFrame('projectile', 0);
await M.unloadSlimeSprites();
check('3: the unload empties the strips and lets the \'slime\' bundle go',
  STRIPS.every((k) => M.frameCount(k) === 0 && M.getFrame(k, 0) === null) && T.unloads.join() === 'slime', { counts: counts(), unloads: T.unloads });
check('3: ...and leaves the splat, the orb and the still as they were',
  M.getFrame('remnants', 0) === splat && M.getFrame('projectile', 0) === orb && M.getHitStill() === still1, counts());

/* 4. the singles are kept, not asked again */
const assetsBefore = T.assets.length, fetchesBefore = T.fetches.length, singlesBefore = singleStrips().length;
const p2 = M.loadSlimeSingles();
await p2;
check('4: after the unload the singles are not asked for again (the same promise, no new load), the still the same picture',
  p2 === p1 && T.assets.length === assetsBefore && T.fetches.length === fetchesBefore && singleStrips().length === singlesBefore && M.getHitStill() === still1,
  { same: p2 === p1, assets: T.assets.length - assetsBefore, fetches: T.fetches.length - fetchesBefore });

/* 5. back again: the strips refill, never stacked */
await M.loadSlimeSprites();
check('5: a load after the unload fills the strips again, the same count (never stacked on what went)',
  loaded() && slimeStrips().length === 2 * STRIPS.length, { counts: counts(), strips: T.strips.length });

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);

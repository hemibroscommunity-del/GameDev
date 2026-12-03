/* ═══ v2.3.7126: LIT 2D, THE TOWNSFOLK'S HEADS (card LIT, PR 24) ═══
 *
 * The talking windows' heads (/sprites/npc/<name>-head.webp: NpcDialogue.jsx,
 * the shopkeeper's, Ace's, the quest's done card) lit by the portraits' light
 * (rendering/litHead.js, through litPortrait.js), LIT 8's "Left flat" item.
 * It imports nothing from server/src, deploys nothing; Pixi is stood in as
 * lit-portrait.test does.
 *
 *   §1 the art pixel read from the picture (6 for the 32-pixel heads, a
 *      painting a 32nd of its width);
 *   §2 the card's background keyed for the shape, put back, never lit;
 *   §3 the light: the figure changes, lighter on its upper left than its
 *      lower right (the sun's side), every head;
 *   §4 off with the portraits (`?litportrait=0`, `?lit=0`): nothing read;
 *      every talking window's head goes through LitHeadImg; a few kept.
 *
 * The dodges (each planted once and seen red, docs/plan/census/LIT-8.md part 24):
 *   D1 the background lit with the figure (the card's colour shaded on its
 *      lower right): §2b;
 *   D2 the grid at one picture pixel (the shape's cells six times too small:
 *      a band at every art pixel): §1a;
 *   D3 a window's head left a plain <img> (flat beside a lit one): §4c;
 *   D4 the light on the wrong side: §3.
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

const H = await import('../../src/rendering/litHead.js');
const P = await import('../../src/rendering/litPortrait.js');
const { readRgba } = await import('../../tools/assets/finish.mjs').catch(() => ({ readRgba: null }));
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

/* a head's pixels: through the art's own reader where node has one (ffprobe), else made here as a head card */
function card(W, A) {
  /* a 32-art-pixel head on a flat card: a round face (A px an art pixel) */
  const d = new Uint8Array(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, ax = Math.floor(x / A), ay = Math.floor(y / A), n = W / A;
    const inside = Math.hypot(ax - n / 2 + 0.5, ay - n / 2 + 0.5) < n * 0.36;
    if (inside) { d[i] = 200; d[i + 1] = 150; d[i + 2] = 120 + ((ax + ay) & 1) * 8; }
    else { d[i] = 86; d[i + 1] = 85; d[i + 2] = 142; }
    d[i + 3] = 255;
  }
  return d;
}

console.log('§1 the art pixel');
{
  const d = card(192, 6);
  check('§1a a 32-pixel head drawn 6 to a pixel reads 6 (D2)', H.artPixelOf(d, 192, 192) === 6, H.artPixelOf(d, 192, 192));
  const paint = new Uint8Array(96 * 96 * 4); for (let i = 0; i < paint.length; i += 4) { paint[i] = (i * 7) & 255; paint[i + 1] = (i * 13) & 255; paint[i + 2] = (i * 3) & 255; paint[i + 3] = 255; }
  check('§1b a painting (no runs) a 32nd of its width', H.artPixelOf(paint, 96, 96) === 3);
}

console.log('§2 the card\'s background');
{
  const d = card(192, 6), before = d.slice();
  const r = H.lightHeadPixels(d, 192, 192, {});
  let bgSame = true, alphaBack = true;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] !== 255) alphaBack = false;
    const bg = before[i] === 86 && before[i + 1] === 85 && before[i + 2] === 142;
    if (bg && (d[i] !== 86 || d[i + 1] !== 85 || d[i + 2] !== 142)) bgSame = false;
  }
  check('§2a the background keyed for the shape (its pixels counted) and put back opaque', r.keyed > 192 * 192 * 0.4 && alphaBack, r);
  check('§2b the background never lit (D1)', bgSame);
  const see = new Uint8Array(16 * 16 * 4);
  check('§2c a see-through picture keeps its own alpha (nothing keyed)', H.keyBackground(see, 16, 16).length === 0);
}

console.log('§3 the light, on the sun\'s side');
const sides = (before, after, W) => {
  let ul = 0, lr = 0, n = 0;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const dl = (after[i] + after[i + 1] + after[i + 2]) - (before[i] + before[i + 1] + before[i + 2]);
    if (!dl) continue;
    n++;
    if (x + y < W) ul += dl; else lr += dl;
  }
  return { n, ul, lr };
};
{
  const d = card(192, 6), before = d.slice();
  H.lightHeadPixels(d, 192, 192, {});
  const s = sides(before, d, 192);
  check('§3a a head card: the face changes, lighter on its upper left than its lower right (D4)', s.n > 500 && s.ul > s.lr, s);
}
/* every shipped head, where node can read a WebP (ffprobe: a session's box; not GitHub's runner) */
let ff = false; try { execFileSync('ffprobe', ['-version'], { stdio: 'ignore' }); ff = !!readRgba; } catch (e) { ff = false; }
const NPC = join(ROOT, 'public/sprites/npc');
const heads = readdirSync(NPC).filter((f) => /-head\.webp$/.test(f));
check('§3b the heads on file (22)', heads.length === 22, heads.length);
if (ff) {
  const bad = [];
  for (const f of heads) {
    const { w, h, d } = readRgba(join(NPC, f));
    const before = d.slice();
    const r = H.lightHeadPixels(d, w, h, {});
    const s = sides(before, d, w);
    if (!(s.n > w * h * 0.05 && s.ul > s.lr)) bad.push({ f, P: r.P, ...s });
  }
  check('§3c every head changes, lighter on its upper left (' + heads.length + ' read)', bad.length === 0, bad);
} else console.log('  (§3c skipped: no WebP reader here)');

console.log('§4 off, and where');
{
  check('§4a `?litportrait=0` and `?lit=0`: the portraits\' choice says flat (the heads ask it)', P.litPortraitChoice('1', true).on === false && P.litPortraitChoice('0', false).on === false && P.litPortraitChoice('1', false).on === true);
  const HS = readFileSync(join(SRC, 'rendering/litHead.js'), 'utf8');
  check('§4b litHeadUrl asks litPortraitOn first (nothing read while flat), keeps HEAD_CAP', /if \(!url \|\| typeof document === 'undefined' \|\| !litPortraitOn\(\)\) return Promise\.resolve\(null\);/.test(HS) && H.HEAD_CAP <= 8 && /URL\.revokeObjectURL/.test(HS));
  const plain = [];
  for (const f of ['ui/panels/NpcDialogue.jsx', 'ui/panels/ShopkeeperPanel.jsx', 'ui/panels/AceFlipPanel.jsx', 'ui/panels/QuestDonePop.jsx']) {
    const t = readFileSync(join(SRC, f), 'utf8');
    if (!/LitHeadImg/.test(t) || /<img[^>]*-head\.webp/.test(t) || /createElement\('img', \{\s*src: npcArtUrl\('\/sprites\/npc\/[a-z-]+-head\.webp'\)/.test(t)) plain.push(f);
  }
  check('§4c every talking window\'s head through LitHeadImg (D3)', plain.length === 0, plain);
  const ND = readFileSync(join(SRC, 'ui/panels/NpcDialogue.jsx'), 'utf8');
  check('§4d the dialogue: the head crop lit, the full figure its fallback (once: no loop)', /\{art\.head && \(\s*<LitHeadImg/.test(ND) && (ND.match(/el\.src\.indexOf\(art\.full\) < 0/g) || []).length === 2);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

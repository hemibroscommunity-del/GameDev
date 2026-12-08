/* ═══ v2.3.7191 (card PERF PR 12): THE DODGE PROBE ANSWERS FOR THE RENDERER THAT DRAWS ═══
 *
 * `window.__btDodgeTrails` says what the two dodge trails are doing this
 * frame (v2.3.2078).  It used to be a new function every frame; v2.3.7180
 * made it "install once", by `!window.__btDodgeTrails`: once A PAGE.  But
 * the function holds the renderer that made it, and a page can have more
 * than one renderer in its life: the black screen's way back builds a new
 * one on a new canvas (window._rebuildRenderer; pixiRenderer.js makes a new
 * EffectsRenderer).  From then on the page's probe was the FIRST renderer's:
 * it answered with the dead renderer's numbers, and it kept that destroyed
 * renderer, and all it points at, reachable for the life of the page, from
 * the moment memory is tightest on an iPhone.  Now it is once A RENDERER.
 *
 *   1. THE SAVING (v2.3.7180's): one renderer makes one probe, however many
 *      frames it draws; and the probe reads the state of the latest frame.
 *   2. A REBUILD: when a second renderer draws, the page's probe is its
 *      own, answering with its numbers, and the page no longer holds the
 *      first renderer's (RED on v2.3.7180: the first's, for good).  The
 *      second makes its probe once too.  And whichever renderer draws takes
 *      the name back without making another.
 *   3. No window (node): nothing is installed and nothing throws.
 * Break proofs (run in a copy, 2026-12-08): v2.3.7180's test back
 * (`!window.__btDodgeTrails`) -> 2a, 2b, 2c, 2d red; a new function every
 * frame under the new test (the probe never kept on the renderer) -> 1a,
 * 2c, 2d red; the test by the renderer alone (`!this._dodgeProbe`, the
 * name never taken back) -> 2d red; the probe reading the state it was
 * made with (`const ds = S;`) -> 1b red.
 *
 * TRAPS §351 (one case): the dodge probe is made once a renderer, and the page's name for it follows the renderer that draws. Break: effectsRenderer.js: v2.3.7180's test back (`!window.__btDodgeTrails`) -> FAIL (tried 2026-12-08).
 *
 * Pure node: the renderer imports Pixi, so the block's own TEXT is run, on
 * stand-ins for the renderer and the page; the file is found BY SYSTEM
 * (tools/guards/lib/filesOf.mjs), never by its path. */
import { readSystem } from '../../tools/guards/lib/filesOf.mjs';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 500))); }
}

/* the block: from the line that notes this frame's state to the foot of the
   `if` that installs the probe */
const holders = [...readSystem('render', { only: /\.js$/ }).values()].filter((t) => /window\.__btDodgeTrails = /.test(t));
const SRC = holders.length === 1 ? holders[0] : '';
const from = SRC.indexOf('    this._dodgeState = S;\n');
const inst = from < 0 ? -1 : SRC.indexOf('window.__btDodgeTrails = ', from);
const foot = inst < 0 ? -1 : SRC.indexOf('\n    }\n', inst);
const BLOCK = foot < 0 ? '' : SRC.slice(from, foot + 6);
check('0a the probe\'s block is found, once, in the render system (' + BLOCK.split('\n').length + ' lines)',
  holders.length === 1 && SRC.split('window.__btDodgeTrails = ').length === 2 && from > 0 && inst - from < 400 && BLOCK.length > 300 && BLOCK.length < 2500,
  { holders: holders.length, from, inst, foot });

/* one frame of a renderer: the block run with the renderer as `this`, on a
   page (`window`) and the game's state (`S`) */
const frame = BLOCK ? new Function('window', 'S', BLOCK) : () => {};
const frameNoWindow = BLOCK ? new Function('S', BLOCK) : () => {};
const renderer = (r) => ({ _dodgeGhostR: r, _dodgeGhostPeerR: r + 1 });
const state = (mine, peers) => ({ _dodgeRoll: mine > 0 ? {} : null, _dodgeTrail: new Array(mine).fill(0), others: { a: { _dodgeTrail: new Array(peers).fill(0) }, b: {} } });

/* ── 1. the saving: one renderer, one probe ── */
{
  const page = {};
  const A = renderer(10);
  const S = state(3, 2);
  const seen = new Set();
  for (let i = 0; i < 200; i++) { frame.call(A, page, S); seen.add(page.__btDodgeTrails); }
  check('1a one renderer, 200 frames: one probe made, never another (v2.3.7180\'s saving)',
    seen.size === 1 && typeof page.__btDodgeTrails === 'function', { made: seen.size });
  const first = page.__btDodgeTrails();
  const S2 = state(0, 5);
  frame.call(A, page, S2);
  const later = page.__btDodgeTrails();
  check('1b ...and it reads the state of the latest frame, and this renderer\'s own radii',
    first.rolling === true && first.mine === 3 && first.peer === 2 && first.mineR === 10 && first.peerR === 11
    && later.rolling === false && later.mine === 0 && later.peer === 5, { first, later });
}

/* ── 2. a rebuild: the black screen's way back makes a new renderer ── */
{
  const page = {};
  const A = renderer(10);
  const S = state(3, 2);
  for (let i = 0; i < 50; i++) frame.call(A, page, S);
  const probeA = page.__btDodgeTrails;
  const B = renderer(40);                 /* the rebuild: a new renderer on the same page */
  frame.call(B, page, S);
  const got = typeof page.__btDodgeTrails === 'function' ? page.__btDodgeTrails() : null;
  check('2a after a rebuild the page\'s probe answers with the NEW renderer\'s numbers (RED on v2.3.7180: the dead one\'s, 10 and 11)',
    !!got && got.mineR === 40 && got.peerR === 41, got);
  const held = Object.keys(page).filter((k) => page[k] === probeA);
  check('2b ...and the page holds the first renderer\'s probe under no name: nothing keeps the dead renderer (RED on v2.3.7180)',
    page.__btDodgeTrails !== probeA && held.length === 0, { held });
  const seen = new Set([page.__btDodgeTrails]);
  for (let i = 0; i < 200; i++) { frame.call(B, page, S); seen.add(page.__btDodgeTrails); }
  check('2c ...the second renderer makes its probe once too', seen.size === 1 && page.__btDodgeTrails !== probeA, { made: seen.size });
  /* whichever renderer draws takes the name back, and never makes another:
     a rule "once a renderer", not "the first frame of each" */
  const all = new Set();
  for (let i = 0; i < 40; i++) {
    const R = i % 2 ? A : B;
    frame.call(R, page, S);
    all.add(page.__btDodgeTrails);
    if (page.__btDodgeTrails().mineR !== R._dodgeGhostR) all.add('wrong renderer at ' + i);
  }
  check('2d two renderers drawing in turn: the page\'s probe is the one that drew last, and two probes were made in all',
    all.size === 2 && all.has(probeA), { made: all.size, wrong: [...all].filter((x) => typeof x === 'string') });
}

/* ── 3. no window ── */
{
  const A = renderer(1);
  let threw = null;
  try { frameNoWindow.call(A, state(1, 1)); } catch (e) { threw = String(e && e.message); }
  check('3a with no window (node) nothing is installed and nothing throws', threw === null && typeof globalThis.window === 'undefined' && !A._dodgeProbe, { threw });
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all dodge-probe checks passed');

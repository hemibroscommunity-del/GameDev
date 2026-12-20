/* ═══ v2.3.7191 (card PERF PR 12): THE CREATOR'S PREVIEW KEEPS ITS FIGURE BETWEEN PICKS ═══
 *
 * The character creator composites the bro on ONE offscreen canvas and copies
 * it, cropped, to the canvas on screen (src/game/characterCreatorEffects.js).
 * v2.3.7185 released that canvas (2.25 MB at 3x) in the cleanup the wiring
 * returns, meaning "when the creator unmounts".  React runs that cleanup
 * before every re-run of the effect, and the effect re-runs on every pick,
 * turn, tab and zoom: the figure was thrown away between two picks.
 *
 *   1. THE PICK: a look is on screen; the player taps one whose pictures are
 *      not in yet.  The frame after the tap still shows the OLD figure, never
 *      an empty canvas (RED on v2.3.7185: the bro vanished until the
 *      download landed).
 *   2. THE RACE: tap A (slow), then B (already in), then A's pictures land:
 *      the preview ends on B, the look selected (RED on v2.3.7185: on A; the
 *      "superseded" counter is kept on the canvas, and each pick had its own).
 *   3. ONE CANVAS WHILE THE CREATOR IS OPEN: eight turns make one, not eight
 *      (RED on v2.3.7185).
 *   4. THE CLOSE: the wiring that finds no canvas on screen gives the
 *      composite back (0 x 0, dropped: v2.3.7185's saving, kept), and the
 *      next opening makes one and draws.
 *   5. A DRAW STILL ON ITS WAY AT THE CLOSE never sizes the canvas again.
 *   6. THE TEXT: the cleanup wireCharacterPortrait returns does not touch
 *      the composite (RED on v2.3.7185).
 * Break proofs (tried by hand, 2026-12-07): v2.3.7185's file back -> 1a, 2a,
 * 3a, 6a, 6b red; the release out of the wiring's early return -> 4a, 4b,
 * 5a, 6b red; the counter's bump out of releaseCreatorPortrait -> 5a red.
 *
 * TRAPS §345 (one case): the creator's composite canvas is given back when the creator closes, never in the cleanup of the effect that re-runs on every pick. Break: src/game/characterCreatorEffects.js: v2.3.7185's release back in the cleanup wireCharacterPortrait returns -> FAIL (tried 2026-12-07).
 *
 * Pure node.  The module imports the renderer, so its real TEXT is run with
 * stand-ins for the canvas, the animation frame and drawCharacterPortrait.
 * The stand-in for the draw keeps the four lines this turns on
 * (src/rendering/characterPortrait.js): the counter taken
 * (`canvas.__pseq`), the wait for the look's pictures, "a newer draw
 * superseded this one", and the canvas sized and drawn at the very end.  A
 * stand-in canvas remembers what was last drawn on it; sizing it empties it,
 * and drawing FROM a 0 px canvas throws, as the real ones do. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = readFileSync(join(ROOT, 'src/game/characterCreatorEffects.js'), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 500))); }
}

function makeWorld() {
  const made = [];   /* every canvas document.createElement made */
  class Ctx {
    constructor(cv) { this.cv = cv; this.imageSmoothingEnabled = true; this.globalCompositeOperation = 'source-over'; this.fillStyle = null; }
    clearRect() { this.cv.content = null; this.cv.log.push('clear'); }
    drawImage(src) {
      if (src.width === 0 || src.height === 0) throw new Error('InvalidStateError: the source canvas is 0 px');
      this.cv.content = src.content;
      this.cv.log.push(src.content === null ? 'EMPTY' : src.content);
    }
    getImageData() { throw new Error('no pixels in the stand-in'); }   /* measureFigure catches it: null, the fallback bounds */
    createLinearGradient() { return { addColorStop() {} }; }
    fillRect() {}
  }
  class Canvas {
    constructor(name) { this.name = name; this._w = 300; this._h = 150; this.content = null; this.log = []; this.sized = 0; this._ctx = new Ctx(this); }
    get width() { return this._w; } set width(v) { this._w = v; this.content = null; if (v > 0) this.sized++; }
    get height() { return this._h; } set height(v) { this._h = v; this.content = null; }
    getContext() { return this._ctx; }
    getBoundingClientRect() { return { width: 200, height: 300 }; }
  }
  const frames = [];
  const world = {
    made,
    document: { createElement() { const c = new Canvas('off#' + (made.length + 1)); made.push(c); return c; } },
    window: { devicePixelRatio: 3, addEventListener() {}, removeEventListener() {} },
    requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
    cancelAnimationFrame(id) { frames[id - 1] = null; },
    frame() { const due = frames.splice(0, frames.length); for (const f of due) if (f) f(); },
    visible: new Canvas('visible'),
    pending: new Map(),   /* look -> the resolve of its pictures */
    cached: new Set(),    /* looks whose pictures are in */
  };
  world.drawCharacterPortrait = async function (canvas, opts) {
    const seq = (canvas.__pseq = (canvas.__pseq || 0) + 1);
    const look = opts.headwear;
    if (!world.cached.has(look)) await new Promise((res) => { world.pending.set(look, res); });
    else await Promise.all([null, null]);
    world.cached.add(look);
    if (canvas.__pseq !== seq) return;   /* a newer draw superseded this one */
    canvas.width = 768; canvas.height = 768;
    canvas.content = look;
  };
  return world;
}

function load(world) {
  const src = SRC.replace(/^import .*$/gm, '').replace(/^export function/gm, 'function').replace(/^export const/gm, 'const');
  const f = new Function('deps', `
    const { paintedBroStyle, getBroStyle, drawCharacterPortrait, prewarmPortraitDirs, hairColorTarget, hatColorTarget, eyewearColorTarget,
      facialHairColorTarget, shirtColorTarget, onArtChange, onPatternChange, heightMul, PORTRAIT_FIT,
      document, window, requestAnimationFrame, cancelAnimationFrame } = deps;
    ${src}
    return { wireCharacterPortrait, releaseCreatorPortrait: typeof releaseCreatorPortrait === 'function' ? releaseCreatorPortrait : null };`);
  const id = (x) => x || null;
  return f({
    paintedBroStyle: style => style !== 'classic', getBroStyle: () => 'default',
    drawCharacterPortrait: world.drawCharacterPortrait, prewarmPortraitDirs() {},
    hairColorTarget: id, hatColorTarget: id, eyewearColorTarget: id, facialHairColorTarget: id, shirtColorTarget: id,
    onArtChange() { return () => {}; }, onPatternChange() { return () => {}; },
    heightMul() { return 1; }, PORTRAIT_FIT: 1,
    document: world.document, window: world.window,
    requestAnimationFrame: world.requestAnimationFrame, cancelAnimationFrame: world.cancelAnimationFrame,
  });
}

const tick = () => new Promise((r) => setTimeout(r, 0));
const sel = (hat) => ({ previewDir: 'southwest', headwearSel: hat, activeCat: 'hat', zoomedOut: true, buildHeight: 'average' });
/* React's way: the effect's cleanup, then the effect again */
const pick = (w, wire, ref, off, hat) => { if (off) off(); return wire(ref, sel(hat)); };

/* ── 1. the pick ── */
{
  const w = makeWorld(); const { wireCharacterPortrait: wire } = load(w); const ref = { current: w.visible };
  w.cached.add('hatA');
  let off = pick(w, wire, ref, null, 'hatA');
  await tick(); w.frame(); await tick();
  const before = w.visible.content;
  off = pick(w, wire, ref, off, 'hatB');   /* hatB's pictures are on the network */
  await tick();
  const drawn0 = w.visible.log.length;
  w.frame();                               /* the next animation frame */
  const during = w.visible.content;
  const sawEmpty = w.visible.log.slice(drawn0).includes('EMPTY');
  w.pending.get('hatB')(); await tick(); w.frame(); await tick();
  check('1a the frame after a pick shows the old figure, never an empty canvas (RED on v2.3.7185: the bro vanished)',
    before === 'hatA' && during === 'hatA' && !sawEmpty, { before, during, sawEmpty });
  check('1b ...and the new look lands when its pictures do', w.visible.content === 'hatB', w.visible.content);
  off();
}

/* ── 2. the race ── */
{
  const w = makeWorld(); const { wireCharacterPortrait: wire } = load(w); const ref = { current: w.visible };
  w.cached.add('hat0'); w.cached.add('hatB');
  let off = pick(w, wire, ref, null, 'hat0');
  await tick(); w.frame(); await tick();
  off = pick(w, wire, ref, off, 'hatA');   /* A: on the network */
  await tick(); w.frame();
  off = pick(w, wire, ref, off, 'hatB');   /* B: in already, lands at once */
  await tick(); w.frame(); await tick(); w.frame();
  const afterB = w.visible.content;
  w.pending.get('hatA')();                 /* A's pictures arrive late */
  await tick(); w.frame(); await tick(); w.frame();
  check('2a a slow earlier pick never ends on screen: the preview shows the look selected (RED on v2.3.7185: the earlier one)',
    afterB === 'hatB' && w.visible.content === 'hatB', { afterB, afterALands: w.visible.content });
  off();
}

/* ── 3. one canvas while the creator is open ── */
{
  const w = makeWorld(); const { wireCharacterPortrait: wire } = load(w); const ref = { current: w.visible };
  let off = null;
  for (let i = 0; i < 8; i++) { w.cached.add('hat' + i); off = pick(w, wire, ref, off, 'hat' + i); await tick(); w.frame(); await tick(); }
  check('3a eight turns make one offscreen canvas (RED on v2.3.7185: eight)', w.made.length === 1 && w.visible.content === 'hat7', { made: w.made.length, shows: w.visible.content });
  off();
}

/* ── 4. the close, and the next opening ── */
{
  const w = makeWorld(); const { wireCharacterPortrait: wire } = load(w); const ref = { current: w.visible };
  w.cached.add('hatA'); w.cached.add('hatB');
  let off = pick(w, wire, ref, null, 'hatA');
  await tick(); w.frame(); await tick();
  const open = w.made[0];
  const sizedOpen = open.width;
  /* the creator closes: the cleanup, then the effect again with no canvas on screen */
  off(); ref.current = null;
  const closed = wire(ref, sel('hatA'));
  check('4a the close gives the composite back: 0 x 0 (v2.3.7185\'s saving, kept)',
    sizedOpen === 768 && closed === undefined && open.width === 0 && open.height === 0, { sizedOpen, w: open.width, h: open.height });
  /* opened again */
  ref.current = w.visible;
  off = wire(ref, sel('hatB'));
  await tick(); w.frame(); await tick();
  check('4b the next opening makes one and draws', w.made.length === 2 && w.made[1].width === 768 && w.visible.content === 'hatB', { made: w.made.length, shows: w.visible.content });
  off();
}

/* ── 5. a draw still on its way at the close ── */
{
  const w = makeWorld(); const { wireCharacterPortrait: wire } = load(w); const ref = { current: w.visible };
  w.cached.add('hatA');
  let off = pick(w, wire, ref, null, 'hatA');
  await tick(); w.frame(); await tick();
  off = pick(w, wire, ref, off, 'hatSlow');   /* its pictures are on the network... */
  await tick(); w.frame();
  off(); ref.current = null; wire(ref, sel('hatSlow'));   /* ...and the creator closes */
  const open = w.made[0];
  const sizedBefore = open.sized;
  let threw = null;
  try { w.pending.get('hatSlow')(); await tick(); w.frame(); await tick(); } catch (e) { threw = String(e && e.message); }
  check('5a a draw that lands after the close never sizes the canvas again (the 2.25 MB stays given back)',
    open.width === 0 && open.sized === sizedBefore && threw === null, { w: open.width, sized: open.sized, sizedBefore, threw });
}

/* ── 6. the text ── */
{
  const a = SRC.indexOf('export function wireCharacterPortrait(');
  const b = SRC.indexOf('\nexport function ', a + 10);
  const body = a >= 0 ? SRC.slice(a, b > a ? b : undefined) : '';
  const r = body.lastIndexOf('return function () {');
  const cleanup = r >= 0 ? body.slice(r).replace(/\/\*[\s\S]*?\*\//g, '') : '';
  check('6a the cleanup the wiring returns does not touch the composite (RED on v2.3.7185)',
    cleanup.length > 40 && !/_offCanvas/.test(cleanup) && !/releaseCreatorPortrait/.test(cleanup), { cleanup: cleanup.slice(0, 300) });
  check('6b the composite is given back in one place, by the wiring that finds no canvas on screen',
    /if \(!previewCanvasRef\.current\) \{ releaseCreatorPortrait\(\); return; \}/.test(body)
    && (SRC.match(/(?<!let )_offCanvas = null;/g) || []).length === 1, { drops: (SRC.match(/(?<!let )_offCanvas = null;/g) || []).length });
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('all creator-portrait checks passed');

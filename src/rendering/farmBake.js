/* ═══ v2.3.7010 (card FRM): THE FARMER'S MOVES, BAKED ON THE WORKER ═══
 *
 * effectsRenderer.js _bakeFarmBodies recoloured the farmer's three moves (the
 * hoe, the can, the kneel) to your skin, trousers, boots, their patterns and
 * your drawings ON THE PAGE, all three in one run: 85 ms the first time a
 * town plot was worked (mp-heldsweep's `dig` station, docs/plan/census/
 * FRM-proof.md), behind "Getting your tools…".  The page's one thread is law
 * whatever covers it (the orchestrator, 12-03), and a look is the player's
 * own (drawings, patterns), so it cannot be baked once offline for every
 * look: the worker is the law's next road (CLAUDE.md, THE PAGE'S ONE THREAD).
 *
 * The same recolour and the same pack run on the body bake's worker
 * (bodyBakeWorker.js 'farm': bodyRecolor.js recolorStandInSkin, trimPack.js
 * packTrimmedCore).  What comes back is a packed PNG; here it is drawn into a
 * canvas (one drawImage) so the renderer gives it to the graphics chip and
 * lets the canvas go (gpuOnly.js), as the page's bake does.
 *
 *   farmAskWorker(url, job, fw, fh)  -> Promise<answer | null>  (null: bake
 *                                       on the page, as before)
 *   farmFramesOf(answer, fw, fh, n, renderer) -> the frames, as
 *                                       _sliceStandIn's (witnessed, and the
 *                                       canvas kept on the graphics chip only)
 *
 * `?farmworker=0` (bodyBake.js farmWorkerWanted): the page's bake.
 */
import { Rectangle, Texture } from 'pixi.js';
import { bakeOnWorker, farmWorkerWanted, noteWorkerSheet } from './bodyBake.js';
import { keepOnGpuOnly } from './gpuOnly.js';
import { witnessCanvas } from './canvasWitness.js';
import { farmEarlyOn } from '../game/farmTools.js';   /* v2.3.7011: `?farmearly=1` (the uploads one a task, below) */

/* ═══ v2.3.7011 (`?farmearly=1`): THE THREE UPLOADS, ONE A TASK ═══
   Made early (the dig square, game/farmTrip.js warmTownTools) the moves
   arrive while you walk, with no veil: their three sheets handed to the
   graphics chip in one run held the page 22.8 ms (mp-heldsweep `dig`,
   BT_HS_QUERY=farmearly=1), over its 12 ms line.  Each is its own task now,
   a frame apart; a sheet drawn before its turn is uploaded by the draw, and
   its turn then only empties the canvas.  Without the switch the run is
   as before (the hold's veil covers it): today's, exactly. */
const _uploads = [];
let _draining = false;
function _drain() {
  const fn = _uploads.shift();
  try { if (fn) fn(); } catch (e) { /* one sheet's upload: the others still go */ }
  if (_uploads.length) setTimeout(_drain, 16);
  else _draining = false;
}
function _uploadSoon(fn) {
  _uploads.push(fn);
  if (!_draining) { _draining = true; setTimeout(_drain, 0); }
}

export { farmWorkerWanted };

/* v2.3.7011 (`?farmearly=1`): and the nine gear strips (the shirt, plate
   and greaves of each move, effectsRenderer.js _makeFarm) one after
   another, a frame between: asked all at once their files land together and
   the nine page packs (gearSheets.js packTrimmed, 3 to 7 ms each) ran in one
   task -- 50.4 ms `pack-page` at mp-heldsweep's `dig` with the switch.
   `asks` are functions, each starting one strip and giving back its promise
   (or nothing).  Without the switch farmGearAsk asks them all at once, in
   their order, and gives back their promises: the loop as it was. */
export function farmGearAsk(asks, inTurn) {
  if (farmEarlyOn()) { inTurn.push(...asks); return []; }
  return asks.map((ask) => ask()).filter(Boolean);
}
/** The asks kept for their turn: one chain, each only while `alive()` (a
 *  newer make, the renderer gone), a frame between.  None kept: nothing. */
export function farmGearInTurn(inTurn, alive) {
  if (!inTurn.length) return [];
  return [inTurn.reduce((p, ask) => p.then(() => alive() && ask()).then(() => new Promise((res) => setTimeout(res, 16))), Promise.resolve())];
}

/** Ask the worker for one move's bake.  Resolves the worker's answer, or null
 *  (no worker, the file did not load, a decode failed): the page bakes it. */
export function farmAskWorker(url, job, fw, fh) {
  return bakeOnWorker('farm', [url], job, fw, fh).then((w) => (w && !w.dropped && w.img ? w : null), () => null);
}

/** Let go of answers that will not be used (a newer bake won, the renderer
 *  went, or one of the three fell back to the page). */
export function farmLetGo(answers) {
  for (const w of answers || []) if (w && w.url) { try { URL.revokeObjectURL(w.url); } catch (e) { /* gone */ } }
}

/** The frames of one move from the worker's answer: its packed sheet drawn
 *  into a canvas (the renderer hands it to the graphics chip and empties
 *  it), each frame's cell with its place in the full frame, as
 *  effectsRenderer.js _sliceStandIn makes them. */
export function farmFramesOf(w, fw, fh, n, renderer) {
  const t0 = performance.now();
  const cv = document.createElement('canvas');
  cv.width = w.W; cv.height = w.H;
  cv.getContext('2d').drawImage(w.img, 0, 0);
  try { URL.revokeObjectURL(w.url); } catch (e) { /* gone */ }
  const src = Texture.from(cv).source;
  src.scaleMode = 'linear';   /* as _sliceStandIn */
  const arr = [];
  for (let i = 0; i < n; i++) {
    const c = w.cells && w.cells[i];
    arr.push(c ? new Texture({ source: src, frame: new Rectangle(c.ax, c.ay, c.w, c.h), orig: new Rectangle(0, 0, fw, fh), trim: new Rectangle(c.tx, c.ty, c.w, c.h) })
      : new Texture({ source: src, frame: new Rectangle(i * fw, 0, fw, fh) }));
  }
  arr.cropped = !!w.cells;
  /* the memory law, as _sliceStandIn's packTrimmed and the renderer's
     _gpuOnly do for the page's bake: the first solid pixel witnessed
     (canvasWitness.js: a lost context finds the emptied canvas), then the
     canvas kept on the graphics chip only -- not on a lost context, where
     the upload would not count */
  if (w.witness) witnessCanvas(cv, w.witness[0], w.witness[1]);
  const keep = () => {
    let lost = false;
    try { const gl = renderer && renderer.gl; lost = !!(gl && typeof gl.isContextLost === 'function' && gl.isContextLost()); } catch (e) { lost = true; }
    if (!lost && !src.destroyed) keepOnGpuOnly(renderer, src);
  };
  if (farmEarlyOn()) _uploadSoon(keep); else keep();   /* v2.3.7011: one a task when made early (above) */
  noteWorkerSheet('standin farm', performance.now() - t0);   /* holdNames.js: `standin ` is standin-bake */
  return arr;
}

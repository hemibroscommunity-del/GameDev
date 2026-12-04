/* ═══ v2.3.4930: ANOTHER PLAYER'S LOOK, BAKED OFF THE PAGE ═══
 *
 * The crowd tour (docs/specs/held-sweep.md "The crowd tour", station a-ink):
 * a player with a tattoo or a trouser print beside you, each pose and facing
 * they showed for the first time was a body sheet recoloured ON THE PAGE,
 * 114 to 720 ms each, a dozen in the first 20 s; the fish sheet of every look
 * that fishes in a shirt or armour, 92 to 198 ms (b-fish).  The look palette
 * (look-palette.md) cannot draw those from its numbers: a drawing's ink is
 * shaded by the body under it and an eye style's erase samples the face, both
 * in the look's own colours.  So the bake stays exactly what it was, and runs
 * HERE, on another core: the page asks (bodyBake.js) and gets back a PNG of
 * the packed sheet and its cells, and only makes the texture.
 *
 * The steps are the page's own functions, not copies:
 *   1. the sheet's file, the one the page would load (the lossless .webp twin
 *      when there is one: look-palette.md, "bake from what the game reads");
 *   2. bodyRecolor.js bakeBodyFull (the recolour, the drawings, the eye
 *      style, the rod's pine) -- playerSkins.js buildBodySheet calls it too;
 *   3. spriteScale.js bakeDisplayCanvas and, for jog-northeast,
 *      stripDetachedComponents (buildBodySheet's next two lines);
 *   4. trimPack.js packTrimmedCore (gearSheets.js packTrimmed's steps).
 * Every canvas is a CPU OffscreenCanvas (workerCanvas.js, imported first).
 *
 * The head sheets an armoured player shows (`<pose>-<dir>-head`, the face
 * over a knight's figure and a pickup's crouch: playerSkins.js
 * _buildPickupHeadSheet), recoloured per look the same way (28 to 164 ms a
 * sheet as an armoured player circled you), come here too: bodyRecolor.js
 * bakeHeadFull, then the same pack.
 *
 * And a peer's stand-ins with drawings (their sword and bow bodies, torso
 * strips and jog legs: effectsRenderer.js _remoteBodyFramesFor and
 * _remoteSheetFramesFor), which were recoloured INSIDE the frame the first
 * time they swung (up to 564 ms in the crowd tour's a-ink): type 'standin'.
 *
 * And (v2.3.5014) a drawn shirt, dressed for a player who wears one
 * (gearSheets.js getShirtLookFrame: colour, pattern and print, 121 to 192 ms a
 * sheet on the page in the crowd tour's d-prints): type 'shirt', gearBake.js's
 * steps (the page's own, moved there) and the gear's pack.
 *
 * A job: { id, type: 'body' | 'head' | 'standin' | 'shirt', urls: [first, fallback], job:
 * bakeBodyFull's or bakeHeadFull's, fw, fh, raw }
 * The reply: { id, ok, png (Blob), W, H, cells | null, frames, ms } or
 * { id, ok: false, why } ('load: ...' when the file did not load); and,
 * v2.3.5013, { beat: 1 } between a job's steps (alive: bodyBake.js's watch).  `raw` (QA, bodyBake.js __btBodyWorkerCompare): the
 * packed canvas's bytes as well, to compare with the page's bake. */
import './workerCanvas.js';
import { bakeBodyFull, bakeHeadFull, recolorBodyToCanvas, recolorStandInSkin, FRAME_W } from './bodyRecolor.js';   /* v2.3.7010: + the farmer's moves (recolorStandInSkin) */
import { bakeDisplayCanvas, stripDetachedComponents } from './spriteScale.js';
import { packTrimmedCore } from './trimPack.js';
import { gearSheetCanvas, dressShirtSheet, dressShirtStrip } from './gearBake.js';   /* v2.3.5014: a drawn shirt (gearSheets.js _buildSheet's steps) */

async function loadBitmap(urls, got) {
  let last = null;
  for (const u of urls) {
    try {
      const r = await fetch(u);
      if (!r.ok) { last = 'http ' + r.status; continue; }
      if (got) got.src = u;   /* v2.3.5014: which file (a gear sheet's texture is labelled by it, as the page's) */
      return await createImageBitmap(await r.blob());
    } catch (e) { last = String(e && e.message || e); }
  }
  throw new Error('load: ' + (last || '?'));
}

/* ═══ v2.3.5013: ONE JOB AT A TIME, AND A BEAT BETWEEN ITS STEPS ═══
   The crowd tour's h-eight (eight armoured players walking about) still held
   the page 208 to 288 ms, 7 times in 20 s: the fish sheets of the seven
   armoured players who had just cast (c-armour8) baked ON THE PAGE.  Not a
   stalled worker: bodyBake.js's watch lets a worker go when it has answered
   nothing for 20 s while it has work, and this one was working.  Each job was
   an async run of its own, so the four fish sheets a worker was given all
   loaded, then all baked (4 to 5.6 s each on this box), then all packed, and
   the FIRST answer came only when nearly all of them were done: 18.7 to
   24.6 s after the ask, measured.  Past 20 s the watch let both workers go
   (stalled: 2, dead), and every sheet still waiting, and every later one,
   baked on the page.
   Now the jobs run in turn (a queue: an answer each few seconds, the first
   asked the first back, and one job's canvases alive at once), and a job
   says it is alive between its steps (`beat`: the page's watch hears it).
   The watch still lets go of a worker that is truly stuck: one step silent
   for 20 s. */
const beat = () => { try { self.postMessage({ beat: 1 }); } catch (e) { /* the page is gone */ } };
let _line = Promise.resolve();
self.onmessage = (ev) => {
  const m = ev.data || {};
  if (m.type !== 'body' && m.type !== 'head' && m.type !== 'standin' && m.type !== 'shirt' && m.type !== 'farm') return;   /* v2.3.5014: + 'shirt'; v2.3.7010: + 'farm' */
  _line = _line.then(() => _job(m), () => _job(m));
};
async function _job(m) {
  beat();
  const t0 = performance.now();
  let bm = null;
  try {
    const got = {};
    bm = await loadBitmap(m.urls, got);
    const tLoad = performance.now();
    beat();
    const j = m.job;
    let full, cv, frames, fw = m.fw, fh = m.fh, pack = true;
    if (m.type === 'standin') {
      /* effectsRenderer.js _remoteBodyFramesFor / _remoteSheetFramesFor's
         recolour (a peer's sword or bow body, torso strip or jog legs, with
         their drawings), then _sliceStandIn's pack */
      full = recolorBodyToCanvas(bm, j.skinT, j.pantsT, j.shoesT, null, j.fh, null, null, j.art, j.fw,
        undefined, undefined, undefined, j.legsUnder || undefined, j.torso ? true : undefined);
      cv = full;
      frames = Math.max(1, Math.round(cv.width / m.fw));
    } else if (m.type === 'farm') {
      /* ═══ v2.3.7010 (card FRM): THE FARMER'S MOVES, OFF THE PAGE ═══
         effectsRenderer.js _bakeFarmBodies's recolour (your skin, trousers,
         boots, their patterns and your drawings on the hoe, the can and the
         kneel), then _sliceStandIn's pack.  It held the page 85 ms the first
         time a town plot was worked (mp-heldsweep's `dig` station, FRM-proof
         notes): a look is the player's own (drawings and patterns), so it
         cannot be baked once offline for every look; the worker is the law's
         next road (CLAUDE.md, THE PAGE'S ONE THREAD). */
      full = recolorStandInSkin(bm, j.skinT, j.fh, j.opts);
      cv = full;
      frames = Math.max(1, j.n | 0);
    } else if (m.type === 'shirt') {
      /* v2.3.5014: a drawn shirt, gearSheets.js _buildSheet's steps (gearBake.js:
         the sheet restored to its frame, then dressed: colour, pattern, print);
         packed as the page packs it (TRIM_SLOTS and TRIM_POSES: `j.pack`) */
      if (j.strip) {
        /* a stand-in's strip (effectsRenderer.js _dressedShirtFrame: gearBake.js
           dressShirtStrip), packed as its packTrimmed does, always */
        const d = dressShirtStrip(bm, j.fw, j.twin || 0, j.one, j.opts);
        full = d.cv; fw = d.w; fh = d.H; frames = d.n; pack = true;
      } else {
        const g = gearSheetCanvas(bm, j.slot);
        fw = g.fw; fh = g.fh; pack = !!j.pack;
        full = dressShirtSheet(g.img, fw, fh, j.pose, j.stamp);
        frames = Math.max(1, Math.floor(full.width / fw));
      }
      cv = full;
    } else if (m.type === 'head') {
      /* _buildPickupHeadSheet's steps: the bake halves it itself */
      full = null;
      cv = bakeHeadFull(bm, j);
      frames = Math.max(1, Math.floor(cv.width / m.fw));
    } else {
      full = bakeBodyFull(bm, j);
      /* buildBodySheet's own lines after the recolour */
      frames = Math.max(1, Math.floor(full.width / FRAME_W));
      cv = bakeDisplayCanvas(full, bm.height || 0);
      if (j.pose === 'jog' && j.dir === 'northeast' && !j.marks) cv = stripDetachedComponents(cv, frames);   /* v2.3.6966: not the drawings alone (playerSkins.js getLookMarksFrame) */
    }
    const tBake = performance.now();
    beat();
    const tDisp = tBake;
    const packed = pack ? packTrimmedCore(cv, fw, fh, frames) : null;
    const tPack = performance.now();
    beat();
    const out = packed ? packed.canvas : cv;
    let raw = null;
    if (m.raw) raw = out.getContext('2d').getImageData(0, 0, out.width, out.height).data.buffer;
    const png = await out.convertToBlob({ type: 'image/png' });
    const reply = { id: m.id, ok: true, png, W: out.width, H: out.height, cells: packed ? packed.cells : null, witness: packed ? packed.witness : null,   /* v2.3.7010: + the pack's first solid pixel (canvasWitness.js) */
      frames, ms: performance.now() - t0, raw, fw, fh, fullW: cv.width, src: got.src,
      t: { load: tLoad - t0, bake: tBake - tLoad, pack: tPack - tDisp, png: performance.now() - tPack } };
    /* the canvases are this job's alone: handed back now (Safari holds their
       backing stores against a total until a collection) */
    try { if (full) { full.width = 0; full.height = 0; } } catch (e) { /* ok */ }
    try { if (cv !== full) { cv.width = 0; cv.height = 0; } } catch (e) { /* ok */ }
    try { if (out !== cv) { out.width = 0; out.height = 0; } } catch (e) { /* ok */ }
    self.postMessage(reply, raw ? [raw] : []);
  } catch (e) {
    self.postMessage({ id: m.id, ok: false, why: String(e && e.message || e) });
  } finally {
    try { if (bm && bm.close) bm.close(); } catch (e) { /* ok */ }
  }
}

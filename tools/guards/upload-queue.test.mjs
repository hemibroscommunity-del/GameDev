/* BUDGETED PER-FRAME GPU UPLOAD QUEUE & ZONE-APPROACH SMOOTHING -- v2.3.7186 (card PERF).
 *
 * Riding the skateboard toward a Wheel enemy land previously triggered
 * synchronous gl.texImage2D bursts on first sight (monster strips, Wheel
 * object pages, ahead ground chunks, p256 drainPack) plus single-frame
 * monster display/nameplate spikes and 256 KB full-atlas uploads for 1-row
 * palette updates.
 *
 * Runs src/rendering/uploadQueue.js directly in Node against stand-in sources
 * and a stand-in renderer, and verifies the production call-site wirings:
 *   1. Behind a loading screen (!inPlay) or with immediate:true, queueGpuUpload
 *      uploads synchronously and runs onDone without queueing.
 *   2. While in play, queueGpuUpload paces uploads by priority (hi before lo),
 *      deduplicates, skips destroyed/already-uploaded sources (still calling
 *      onDone when already on GPU), and caps uploads per frame (2 normal, 1
 *      busy, 0 on >=14 ms frames with a 3-frame starvation guard).
 *   3. Lost GL context defers cleanly without losing queued items; renderer
 *      teardown (setUploadRenderer(null)) drops stale queued items.
 *   4. takeMonsterDisplaySlot(now) allows 2 creations per frame while in play
 *      and is unlimited behind a loading screen.
 *   5. Production wiring checks across paletteTex, p256, wheelMonsterArt,
 *      wheelObjects, zoneTextures, wheelGround, pixiRenderer, entityRenderer.
 */
import { readFileSync } from 'fs';
import { findIn } from './lib/filesOf.mjs';

let failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('PASS', name);
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

function fakeSource(label) {
  return { label, destroyed: false, _gpuData: Object.create(null) };
}

function fakeRenderer(uid, onUpload) {
  const order = [];
  const R = {
    uid,
    lost: false,
    order,
    gl: { isContextLost: () => R.lost },
    texture: {
      initSource(src) {
        if (!src._gpuData[uid]) {
          src._gpuData[uid] = { texture: {} };
          order.push(src.label);
          if (onUpload) onUpload();
        }
      },
    },
  };
  return R;
}

const Q = await import('../../src/rendering/uploadQueue.js');

/* ── 1. Loading screen & immediate uploads ── */
{
  const R = fakeRenderer(1);
  Q.setUploadRenderer(R);
  Q.setUploadInPlay(() => 0);   /* behind loading screen */
  let doneCount = 0;
  const s1 = fakeSource('boot-obj');
  const queued = Q.queueGpuUpload(s1, { priority: 0, onDone: () => { doneCount++; } });
  check('1: behind loading screen uploads immediately and runs onDone',
    queued === false && !!s1._gpuData[1] && doneCount === 1 && Q.uploadQueueStats().pending === 0,
    { queued, doneCount, stats: Q.uploadQueueStats() });

  Q.setUploadInPlay(() => 16);  /* in play */
  const s2 = fakeSource('urgent-strip');
  const queuedImm = Q.queueGpuUpload(s2, { immediate: true, onDone: () => { doneCount++; } });
  check('1: immediate:true uploads immediately even in play',
    queuedImm === false && !!s2._gpuData[1] && doneCount === 2,
    { queuedImm, doneCount });
}

/* v2.3.7194 (PERF). A runner pause during the first fake upload cost
   3.06 ms and correctly ended the frame. Only charge simulated GPU time. */
function withUploadClock(run) {
  const realClock = globalThis.performance;
  let now = 0;
  try {
    globalThis.performance = { now: () => now };
    run(ms => { now += ms; });
  } finally {
    globalThis.performance = realClock;
  }
}

/* ── 2. Priority, dedupe, destroyed/already-uploaded, adaptive frame caps ── */
withUploadClock(advance => {
  let uploadMs = 1.75;
  const R = fakeRenderer(2, () => advance(uploadMs));
  Q.setUploadRenderer(R);
  Q.setUploadInPlay(() => 16);

  const lo1 = fakeSource('lo-death-1');
  const lo2 = fakeSource('lo-death-2');
  const hi1 = fakeSource('hi-walk-1');
  const hi2 = fakeSource('hi-idle-2');
  const hi3 = fakeSource('hi-ground-3');
  const gone = fakeSource('destroyed-src');
  const already = fakeSource('already-on-gpu');

  let alreadyDone = 0;
  let hi3Done = 0;
  check('2: queues return true while in play',
    Q.queueGpuUpload(lo1, { priority: 1 }) === true
    && Q.queueGpuUpload(lo2, { priority: 1 }) === true
    && Q.queueGpuUpload(hi1, { priority: 0 }) === true
    && Q.queueGpuUpload(hi1, { priority: 0 }) === true /* duplicate ignored */
    && Q.queueGpuUpload(hi2, { priority: 0 }) === true
    && Q.queueGpuUpload(gone, { priority: 0 }) === true
    && Q.queueGpuUpload(already, { priority: 0, onDone: () => { alreadyDone++; } }) === true
    && Q.queueGpuUpload(hi3, { priority: 0, onDone: () => { hi3Done++; } }) === true);
  check('2: deduplicated pending count is 7 (5 hi + 2 lo)',
    Q.uploadQueueStats().pending === 7 && Q.uploadQueueStats().pendingHi === 5 && Q.uploadQueueStats().pendingLo === 2,
    Q.uploadQueueStats());

  /* Destroy one and pre-mark another as already uploaded by Pixi render() */
  gone.destroyed = true;
  already._gpuData[2] = { texture: {} };

  /* Normal frame (4 ms): uploads at most 2 hi items first */
  const n1 = Q.flushGpuUploads(R, 4);
  check('2: normal frame uploads 2 hi-priority sources first',
    n1 === 2 && R.order.length === 2 && R.order[0] === 'hi-walk-1' && R.order[1] === 'hi-idle-2',
    { n1, order: R.order });

  /* Busy frame (11 ms): skips destroyed + already-on-gpu (still calling onDone!) and uploads 1 */
  const n2 = Q.flushGpuUploads(R, 11);
  check('2: busy frame caps to 1 upload, skips destroyed, and still fires onDone for already-on-GPU source',
    n2 === 1 && alreadyDone === 1 && hi3Done === 1 && R.order[2] === 'hi-ground-3',
    { n2, alreadyDone, hi3Done, order: R.order });

  /* Heavy frames (>= 14 ms): defers 3 frames, then forces 1 upload on 4th frame */
  const d1 = Q.flushGpuUploads(R, 18);
  const d2 = Q.flushGpuUploads(R, 18);
  const d3 = Q.flushGpuUploads(R, 18);
  const d4 = Q.flushGpuUploads(R, 18);
  check('2: heavy frames defer for 3 frames then force 1 upload (starvation guard)',
    d1 === 0 && d2 === 0 && d3 === 0 && d4 === 1 && R.order[3] === 'lo-death-1',
    { d1, d2, d3, d4, order: R.order });

  /* Lost context preserves remaining item without throwing */
  R.lost = true;
  const nLost = Q.flushGpuUploads(R, 2);
  check('2: lost GL context uploads 0 and keeps pending queue intact',
    nLost === 0 && Q.uploadQueueStats().pending === 1,
    { nLost, stats: Q.uploadQueueStats() });
  R.lost = false;
  const nLast = Q.flushGpuUploads(R, 2);
  check('2: remaining lo-priority item drains once context is live',
    nLast === 1 && R.order[4] === 'lo-death-2' && Q.uploadQueueStats().pending === 0,
    { nLast, order: R.order });

  uploadMs = 2;
  Q.queueGpuUpload(fakeSource('takes-full-budget'), { priority: 0 });
  Q.queueGpuUpload(fakeSource('next-frame'), { priority: 0 });
  const first = Q.flushGpuUploads(R, 4);
  check('2: one upload taking exactly 2 ms ends a normal frame',
    first === 1 && R.order.at(-1) === 'takes-full-budget' && Q.uploadQueueStats().pending === 1);
  check('2: the deferred upload runs next frame',
    Q.flushGpuUploads(R, 4) === 1 && R.order.at(-1) === 'next-frame' && Q.uploadQueueStats().pending === 0);
});

/* ── 3. Renderer teardown clears stale queue ── */
{
  const R = fakeRenderer(3);
  Q.setUploadRenderer(R);
  Q.setUploadInPlay(() => 16);
  Q.queueGpuUpload(fakeSource('stale-1'), { priority: 0 });
  Q.queueGpuUpload(fakeSource('stale-2'), { priority: 1 });
  check('3: queued before teardown', Q.uploadQueueStats().pending === 2);
  Q.setUploadRenderer(null);
  check('3: setUploadRenderer(null) clears stale pending uploads', Q.uploadQueueStats().pending === 0);
}

/* ── 4. Monster display creation pacer ── */
{
  Q.setUploadInPlay(() => 0);
  check('4: behind loading screen monster display slots are unlimited',
    Q.takeMonsterDisplaySlot(100) && Q.takeMonsterDisplaySlot(100)
    && Q.takeMonsterDisplaySlot(100) && Q.takeMonsterDisplaySlot(100));

  Q.setUploadInPlay(() => 16);
  const b0 = Q.uploadQueueStats().monsterDeferred;
  const a1 = Q.takeMonsterDisplaySlot(200);
  const a2 = Q.takeMonsterDisplaySlot(200);
  const a3 = Q.takeMonsterDisplaySlot(200);
  const a4 = Q.takeMonsterDisplaySlot(200);
  const b1 = Q.uploadQueueStats().monsterDeferred;
  const nextFrame = Q.takeMonsterDisplaySlot(216);
  check('4: in play caps monster display creations to 2/frame and resets on next frame',
    a1 === true && a2 === true && a3 === false && a4 === false && (b1 - b0) === 2 && nextFrame === true,
    { a1, a2, a3, a4, deferredDelta: b1 - b0, nextFrame });
}

/* ── 5. Production wiring checks ── */
{
  const read = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
  const pal = read('src/rendering/paletteTex.js');
  check('5: paletteTex uploads single 1 KB dirty row via texSubImage2D when atlas is already allocated',
    /function _atlasRowUpdate\(A, row\)/.test(pal)
    && /gl\.texSubImage2D\(targetOverride \|\| glTexture\.target, 0, 0, r, ATLAS_W, 1,/.test(pal));

  const p256 = read('src/rendering/p256.js');
  check('5: p256 drainPack uploads only the single chosen source per iteration',
    /if \(!\(next\._gpuData && next\._gpuData\[renderer\.uid\]\)\)/.test(p256)
    && /if \(uploadInPlay\(\)\) \{\s+queueGpuUpload\(next, \{ priority: 1,/.test(p256)
    && /renderer\.texture\.initSource\(next\)/.test(p256));

  const wma = read('src/rendering/wheelMonsterArt.js');
  check('5: wheelMonsterArt starts at most one new loading look at a time',
    /let hasLoading = false;/.test(wma) && /if \(hasLoading\) return;/.test(wma));

  const wo = read('src/rendering/wheelObjects.js');
  check('5: wheelObjects queues loaded palette pages for pre-upload',
    /queueGpuUpload\(src, \{ priority: 0 \}\)/.test(wo));

  const zt = read('src/rendering/zoneTextures.js');
  check('5: zoneTextures forwards setUploadInPlay and queues monster strips while in play',
    /setUploadInPlay\(_play\)/.test(zt)
    && /queueGpuUpload\(numSrc, \{ priority: \/walk\|idle\|hop\|run-\/\.test\(String\(url\)\) \? 0 : 1 \}\)/.test(zt)
    && /queueGpuUpload\(src, \{ priority: \/walk\|idle\|hop\|run-\/\.test\(String\(url\)\) \? 0 : 1 \}\)/.test(zt));

  const wg = read('src/rendering/wheelGround.js');
  check('5: wheelGround queues off-screen chunks with onDone letGoOfColours',
    /if \(!onScreen\)/.test(wg)
    && /queueGpuUpload\(src, \{ priority: 0, onDone: \(\) => letGoOfColours\(src\) \}\)/.test(wg));

  const pr = read('src/rendering/pixiRenderer.js');
  check('5: pixiRenderer registers renderer, flushes upload queue each frame, and clears on destroy',
    /setUploadRenderer\(app\.renderer\)/.test(pr)
    && /update\(S, W, H, nfts, _perfNow\)/.test(read('src/game/renderFrame.js'))
    && /elapsed = _t5 - \(Number\.isFinite\(frameStart\) \? frameStart : _t0\)/.test(pr)
    && /flushGpuUploads\(app\.renderer, elapsed\)/.test(pr)
    && /setUploadRenderer\(null\)/.test(pr));

  check('5: render system staggers Wheel monster display creation via takeMonsterDisplaySlot',
    findIn('render', /if \(_artOn && !takeMonsterDisplaySlot\(now\)\) continue;/).length === 1);
}

if (failures) { console.log(`\n${failures} FAILED`); process.exit(1); }
console.log('\nall upload-queue checks passed');

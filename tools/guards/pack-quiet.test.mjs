/* ═══ v2.3.7191 (card PERF PR 12): THE MEMORY TEST'S STANDING STOPS WAIT FOR THE PICTURES' PACK QUEUE ═══
 *
 * Since v2.3.7184 the 256-colour pictures' colour numbers are packed one
 * picture at a time (src/rendering/p256.js drainPack), and mp-membudget's
 * arrival stop, read after fixed waits, caught that queue wherever the
 * runner had got to in it: 24.6 or 24.7 MB of buffers on nine runs before
 * it, 25.3 to 28.6 on twelve readings since, over the line (27.5) on #2632's
 * first head twice and on #2639's first attempt.  The numbers, and what was
 * measured on a page, are in tools/qa/mp/packQuiet.mjs.  Held here:
 *
 *   1. ONE LOOK (packLook): the two probes as plain numbers; no pack probe,
 *      no look; a build with no lanes (before v2.3.7184) or no waitingMB
 *      (before this tag) still reads.
 *   2. STILL (packStill): nothing waiting and no read queued at BOTH looks,
 *      and no counter moved between them.
 *   3. THE WAIT (waitPackStill), played on a clock of this test's own:
 *      a. a queue that empties is waited for, and `found` is what was
 *         waiting when the stop was reached;
 *      b. the LAST picture has left `waiting` while it is still at the
 *         worker: the queue is not called empty until it is back and
 *         nothing has moved since;
 *      c. a queue that never empties is given WAIT_MS and no more, and the
 *         stop's label says so (packTag);
 *      d. empty when reached: STILL_LOOKS looks more, about two seconds;
 *      e. no probe: no wait, no words;
 *      f. a hair mask still to be READ (a lane, nothing waiting yet) is
 *         waited for too: its numbers go on the queue when it lands.
 *   4. THE SCENARIO (tools/qa/mp/mp-membudget.mjs, by its text: it needs a
 *      browser to run): the arrival and each home wait for the queue AFTER
 *      the ground's quiet and BEFORE their reading, say what they found, and
 *      carry packTag in their label; the fight's reading has no such wait
 *      (read mid-fight, as ever); the wait reads the two probes through
 *      packLook.
 *   5. THE PROBE (src/rendering/p256.js): `waitingMB` is the sum of the
 *      numbers of what is in `_toPack`, and both probes exist.
 *
 * Break proofs (each planted in a copy and run, 2026-12-08):
 *   packQuiet.mjs packStill: the counters not compared (`return true` once
 *     nothing waits)                                       -> 2c, 3b red
 *   packQuiet.mjs packStill: `prev.waiting ||` taken out   -> 2b, 3b red
 *   packQuiet.mjs packLook: the lanes not summed (`lanes: 0`) -> 1b, 2d, 3c, 3f red
 *   packQuiet.mjs waitPackStill: STILL_LOOKS read as 1     -> 3a, 3b, 3d, 3f red
 *   packQuiet.mjs waitPackStill: the WAIT_MS test taken out -> 3c red (twice;
 *     stopped by this test's own limit of 400 looks)
 *   packQuiet.mjs waitPackStill: `still` not put back to 0 by a look that
 *     moved (`still + (packStill(prev, cur) ? 1 : 0)`)     -> 3b red
 *   mp-membudget.mjs: the arrival's wait taken out (`const pq0 = {};`) -> 4a, 4c red
 *   mp-membudget.mjs: a home's wait moved after its `take` -> 4b red
 *   mp-membudget.mjs: `+ packTag(pq0)` taken off the arrival's label -> 4a red
 *   mp-membudget.mjs: an `await waitPackQuiet(P)` put before the fight's take -> 4c red
 *   p256.js: `waitingMB` taken out of the probe            -> 5a red
 *
 * TRAPS §352 (one case): the memory test's standing stops wait for the pictures' pack queue to be empty, and say what they found waiting. Break: tools/qa/mp/mp-membudget.mjs: the arrival's wait taken out (`const pq0 = {};`) -> FAIL (tried 2026-12-08).
 *
 * Pure node. */
import { readFileSync } from 'node:fs';
import { PACK_QUIET, packLook, packStill, packTag, waitPackStill } from '../qa/mp/packQuiet.mjs';

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 700))); }
}
const read = (rel) => readFileSync(new URL('../../' + rel, import.meta.url), 'utf8');

/* the probes' answers, as the page gives them */
const p256 = (waiting, o = {}) => ({ wanted: true, on: true, pack: { sent: 0, packed: 0, packedMB: 0, packedKB: 0, unpacked: 0, blankUploads: 0, failed: 0, packedNow: 0, waiting, waitingMB: +(waiting * 0.08).toFixed(2), ...o } });
const strip = (o = {}) => ({ on: true, asked: 84, read: 80, failed: 0, ms: 1200, qHi: 0, qLo: 0, qBg: 0, qMask: 0, ...o });

/* ── 1. one look ── */
{
  const a = packLook(p256(38, { sent: 40, packed: 39, unpacked: 1, failed: 2 }), strip({ qLo: 2, qBg: 1, qMask: 15, read: 44 }));
  check('1a a look is the two probes as numbers', !!a && a.waiting === 38 && a.waitingMB === 3.04 && a.sent === 40 && a.packed === 39 && a.unpacked === 1 && a.failed === 2 && a.read === 44, a);
  check('1b ...the reader\'s four lanes summed', !!a && a.lanes === 18, a);
  check('1c no pack probe (or one with no count): no look', packLook(null, strip()) === null && packLook({}, strip()) === null && packLook({ pack: {} }, strip()) === null
    && packLook({ pack: { waiting: '3' } }, null) === null);
  const old = packLook({ pack: { sent: 5, packed: 5, unpacked: 0, failed: 0, packedNow: 5, waiting: 0 } }, { on: true, asked: 9, read: 9, failed: 0, ms: 3 });
  check('1d a build before the lanes and before waitingMB still reads (no lanes: none queued; the MB not known)',
    !!old && old.waiting === 0 && old.lanes === 0 && old.waitingMB === null && old.read === 9 && packLook(p256(0), null).lanes === 0, old);
}

/* ── 2. still ── */
{
  const L = (waiting, o = {}, s = {}) => packLook(p256(waiting, o), strip(s));
  check('2a nothing waiting, nothing queued, nothing moved: still', packStill(L(0, { sent: 72, packed: 77 }), L(0, { sent: 72, packed: 77 })) === true);
  check('2b something waiting at either look: not still', packStill(L(3), L(0)) === false && packStill(L(0), L(1)) === false && packStill(L(2), L(2)) === false);
  check('2c a counter moved between the looks: not still (a picture came back from the worker, was sent, was unpacked, failed; a read landed)',
    packStill(L(0, { packed: 76 }), L(0, { packed: 77 })) === false && packStill(L(0, { sent: 71 }), L(0, { sent: 72 })) === false
    && packStill(L(0, { unpacked: 0 }), L(0, { unpacked: 1 })) === false && packStill(L(0, { failed: 0 }), L(0, { failed: 1 })) === false
    && packStill(L(0, {}, { read: 79 }), L(0, {}, { read: 80 })) === false);
  check('2d a read still queued at either look: not still', packStill(L(0, {}, { qMask: 4 }), L(0)) === false && packStill(L(0), L(0, {}, { qLo: 1 })) === false
    && packStill(L(0), L(0, {}, { qBg: 1 })) === false && packStill(L(0), L(0, {}, { qHi: 1 })) === false);
  check('2e no look on either side: not still', packStill(null, L(0)) === false && packStill(L(0), null) === false && packStill(null, null) === false);
}

/* the wait, on this test's clock: `seq` the looks in turn (the last one repeated); never more than `most` looks */
async function play(seq, most = 400) {
  const clock = { t: 1000 };
  let i = 0, ran = false;
  const look = async () => { if (i >= most) { ran = true; throw new Error('the wait ran past the test\'s own stop'); } const v = seq[Math.min(i, seq.length - 1)]; i++; return v; };
  let out = null, err = null;
  try { out = await waitPackStill(look, async (ms) => { clock.t += ms; }, () => clock.t); } catch (e) { err = String(e && e.message || e); }
  return { out, err, looks: i, ran, ms: clock.t - 1000 };
}

/* ── 3. the wait ── */
{
  const L = (waiting, o = {}, s = {}) => packLook(p256(waiting, o), strip(s));
  /* a. 38 waiting when reached; the queue empties over four looks; then two still ones */
  const a = await play([L(38, { sent: 30, packed: 39 }), L(20, { sent: 48, packed: 57 }), L(3, { sent: 65, packed: 74 }), L(0, { sent: 68, packed: 77 }), L(0, { sent: 68, packed: 77 }), L(0, { sent: 68, packed: 77 })]);
  check('3a a queue that empties is waited for: quiet, six looks, five seconds', !!a.out && a.out.quiet === true && a.out.probe === true && a.looks === 6 && a.out.looks === 6 && a.out.waitedMs === 5 * PACK_QUIET.EVERY_MS && a.ms === a.out.waitedMs, a);
  check('3a ...and `found` is what was waiting when the stop was reached (38 pictures, 3.04 MB)', !!a.out && !!a.out.found && a.out.found.waiting === 38 && a.out.found.waitingMB === 3.04 && a.out.last.waiting === 0, a.out);
  check('3a ...its label says nothing', !!a.out && packTag(a.out) === '');
  /* b. the last picture: `waiting` 0 at the 2nd look, but it comes back (packed 76 -> 77) at the 4th */
  const b = await play([L(1, { packed: 76 }), L(0, { packed: 76 }), L(0, { packed: 76 }), L(0, { packed: 77 }), L(0, { packed: 77 }), L(0, { packed: 77 })]);
  check('3b the last picture, still at the worker when `waiting` reads 0: not called empty until it is back and two looks have been still after it (six looks, not three or four)',
    !!b.out && b.out.quiet === true && b.looks === 6, b);
  /* c. never empties */
  const c = await play([L(12, { packed: 5 })]);
  const most = Math.floor(PACK_QUIET.WAIT_MS / PACK_QUIET.EVERY_MS) + 1;
  check('3c a queue that never empties is given WAIT_MS and no more (the stop is read as it is)', !!c.out && c.out.quiet === false && c.out.probe === true && c.out.waitedMs === PACK_QUIET.WAIT_MS && c.looks === most && !c.ran, c);
  const tag = c.out ? packTag(c.out) : '';
  check('3c ...and its label says so, with what still waits', /NOT EMPTY after 60000 ms: 12 waiting, 0\.96 MB raw\)$/.test(tag), tag);
  check('3c ...and names the reads still queued, when that is what holds it', /, 4 reads queued\)$/.test(packTag({ probe: true, quiet: false, waitedMs: 60000, last: L(0, {}, { qMask: 4 }) })));
  /* d. empty when reached */
  const d = await play([L(0, { sent: 72, packed: 77 })]);
  check('3d empty when reached: STILL_LOOKS looks more and no longer (three looks, two seconds)', !!d.out && d.out.quiet === true && d.looks === PACK_QUIET.STILL_LOOKS + 1 && d.out.waitedMs === PACK_QUIET.STILL_LOOKS * PACK_QUIET.EVERY_MS
    && d.out.found.waiting === 0, d);
  /* e. no probe */
  const e = await play([null]);
  check('3e no probe: no wait, and no words', !!e.out && e.out.probe === false && e.out.quiet === false && e.looks === 1 && e.out.waitedMs === 0 && packTag(e.out) === '' && packTag(null) === '', e);
  /* f. a read still queued, nothing waiting yet */
  const f = await play([L(0, { packed: 60 }, { qMask: 6, read: 74 }), L(0, { packed: 60 }, { qMask: 2, read: 78 }), L(4, { packed: 60 }, { read: 80 }), L(0, { packed: 64 }, { read: 80 }), L(0, { packed: 64 }, { read: 80 }), L(0, { packed: 64 }, { read: 80 })]);
  check('3f a mask still to be READ is waited for (nothing waits yet; its numbers go on the queue when it lands)', !!f.out && f.out.quiet === true && f.looks === 6 && f.out.found.lanes === 6, f);
  check('3g the rule: a look a second, two still looks, a minute at most', PACK_QUIET.EVERY_MS === 1000 && PACK_QUIET.STILL_LOOKS === 2 && PACK_QUIET.WAIT_MS === 60000 && Object.isFrozen(PACK_QUIET));
}

/* ── 4. the scenario, by its text ── */
{
  const src = read('tools/qa/mp/mp-membudget.mjs');
  const at = (re, from = 0) => { const m = re.exec(src.slice(from)); return m ? from + m.index : -1; };
  /* the arrival: the ground's quiet, then the queue's, then the reading */
  const g0 = at(/const gq0 = await waitGroundQuiet\(P\);/), p0 = at(/const pq0 = await waitPackQuiet\(P\);/), said0 = at(/console\.log\(packSaid\('on arrival: ', pq0\)\);/);
  const t0 = at(/const arrival = await take\('BroTown, on arrival' \+ tag\(wb0\) \+ packTag\(pq0\)\);/);
  check('4a the arrival waits for the queue after the ground\'s quiet and before its reading, says what it found, and its label carries packTag',
    g0 > 0 && p0 > g0 && said0 > p0 && t0 > said0 && /arrival\.packQuiet = pq0;/.test(src), { g0, p0, said0, t0 });
  /* each home, inside the trips' loop */
  const loop = at(/for \(let k = 1; k <= 3; k\+\+\) \{/);
  const g = at(/const gq = await waitGroundQuiet\(P\);/, loop), pq = at(/const pq = await waitPackQuiet\(P\);/, loop), said = at(/console\.log\(packSaid\(`trip \$\{k\}, at home: `, pq\)\);/, loop);
  const tb = at(/const back = await take\(`trip \$\{k\}: home again` \+ tag\(wb\) \+ packTag\(pq\)\);/, loop);
  check('4b each home waits for the queue after the ground\'s quiet and before its reading, says what it found, and its label carries packTag',
    loop > t0 && g > loop && pq > g && said > pq && tb > said && /back\.packQuiet = pq;/.test(src), { loop, g, pq, said, tb });
  /* the fight: between the loop's head and its own take there is no wait for the queue */
  const tf = at(/const atFight = await take\(/, loop);
  check('4c the fight is read mid-fight, as ever: no wait for the queue before it', tf > loop && tf < g && !/waitPackQuiet/.test(src.slice(loop, tf))
    && (src.match(/await waitPackQuiet\(P\)/g) || []).length === 2, { tf, n: (src.match(/await waitPackQuiet\(P\)/g) || []).length });
  const w = /const waitPackQuiet = \(P\) => waitPackStill\(([\s\S]*?)\n {2}\(\) => Date\.now\(\)\);/.exec(src);
  check('4d the wait is packQuiet.mjs\'s own, over the page\'s two probes read through packLook, on Playwright\'s clock',
    !!w && /window\.__btP256 \? window\.__btP256\(\) : null/.test(w[1]) && /window\.__btStripRead \? window\.__btStripRead\(\) : null/.test(w[1])
    && /\.then\(\(v\) => packLook\(v && v\.p, v && v\.r\)\)/.test(w[1]) && /P\.page\.waitForTimeout\(ms\)/.test(w[1])
    && /import \{ packLook, packTag, waitPackStill \} from '\.\/packQuiet\.mjs';/.test(src));
  check('4e no budget line moved with it: the scenario still judges by memory-budget.mjs alone', /judgeLines\(out\.stops, READ, WHAT_TO_DO\)/.test(src) && !/PACK_QUIET/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')));
}

/* ── 5. the probes ── */
{
  const src = read('src/rendering/p256.js');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '');
  check('5a the pack probe says how many MB still wait raw', /waiting: _toPack\.size, waitingMB: \+\(waitingBytes\(\) \/ 1048576\)\.toFixed\(2\) \}/.test(code));
  const fn = /function waitingBytes\(\) \{([\s\S]*?)\n\}/.exec(code);
  check('5b ...summed over what is in `_toPack`, by each picture\'s own numbers', !!fn && /for \(const src of _toPack\)/.test(fn[1]) && /src\.resource\.length/.test(fn[1]) && /return n;/.test(fn[1]));
  /* run it on a stand-in queue */
  const sum = fn ? new Function('_toPack', fn[0] + '\nreturn waitingBytes();') : null;
  const q = new Set([{ resource: new Uint8Array(1048576) }, { resource: new Uint8Array(524288) }, { resource: new Uint8Array(0) }, { destroyed: true, resource: new Uint8Array(999) }, { resource: null }, null]);
  check('5b ...1.5 MB for a 1 MB picture, a half one, an empty one, a destroyed one and one with none', !!sum && sum(q) === 1572864, sum ? sum(q) : null);
  check('5c both probes exist where the scenario reads them', /window\.__btP256 = \(\) =>/.test(src) && /window\.__btStripRead = \(\) =>/.test(read('src/rendering/stripRead.js'))
    && /qHi: _sched\.hi\.length, qLo: _sched\.lo\.length, qBg: _sched\.bg\.length, qMask: _sched\.mask\.length/.test(read('src/rendering/stripRead.js')));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

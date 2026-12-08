/* ═══ v2.3.7191 (card PERF PR 12): THE MEMORY TEST, THE PICTURES' PACK QUEUE, AND NO WAIT FOR IT ═══
 *
 * Since v2.3.7184 the 256-colour pictures' colour numbers are packed one
 * picture at a time (src/rendering/p256.js drainPack), and mp-membudget's
 * arrival, read 20 to 50 s after the world is entered, caught that queue
 * wherever the runner had got to in it: 24.6 or 24.7 MB of buffers on nine
 * runs before it, 25.3 to 28.6 on twelve readings since, over the line
 * (27.5) on #2632's first head twice and on #2639's first attempt.  This
 * PR's first mend WAITED for the queue; the wait moved every later stop 36 s
 * on, the page's heap grows as it plays, and the tour's highest heap read
 * 42.1 against its line of 42.0 on that mend's own first attempt.  The
 * numbers, and what was measured on a page, are in
 * tools/qa/mp/packQueue.mjs.  Held here:
 *
 *   1. ONE LOOK (packLook): the two probes as plain numbers; no pack probe,
 *      no look; a build with no lanes (before v2.3.7184) or no waitingMB
 *      (before this tag) still reads.
 *   2. WHAT IS LEFT OUT (packOut, buffersOwn): the MB a look says still wait
 *      raw, and nothing when nothing waits or the build does not say how
 *      much; the reading less it, to a tenth, never under 0, a reading that
 *      is no number handed back as it is.  Played through the budget's own
 *      judge (memory-budget.mjs judgeLines) on #2639's first attempt: 28.6
 *      at the arrival is over the line as read, and within it once the 3.9
 *      still waiting are left out; a HOME over the line stays over.
 *   3. WHAT A STOP SAYS (packWords, packSaid): nothing in the label when the
 *      queue is empty; the arrival's label gives both figures and how many
 *      pictures; a home's says NOT EMPTY and that it is in the buffers as
 *      read; the log's own line says the queue's state whatever it is.
 *   4. THE SCENARIO (tools/qa/mp/mp-membudget.mjs, by its text: it needs a
 *      browser to run):
 *      a. `take` looks at the queue straight AFTER its reading, leaves the
 *         numbers out only for 'out', and puts the words in the stop's label;
 *      b. its READ table, run on a stop: the arrival's buffers are the
 *         reading less `packOutMB`, a home's and a fight's as read; the TOTAL
 *         sums the buffers AS READ at every stop (the queue's numbers are in
 *         the page), and no other line knows of the queue;
 *      c. the arrival is taken 'out' straight after the ground's quiet, with
 *         nothing between: no wait;
 *      d. each home is taken 'say' straight after the ground's quiet, with
 *         nothing between: no wait, and nothing left out;
 *      e. the fight's reading has no look at all;
 *      f. NOTHING WAITS for the queue: packQueue.mjs has no wait to offer
 *         (five functions, none async), and the scenario's look is one
 *         evaluate, with no loop and no timer;
 *      g. no budget line moved with it.
 *   5. THE PROBE (src/rendering/p256.js): `waitingMB` is the sum of the
 *      numbers of what is in `_toPack`, and both probes exist.
 *
 * Break proofs (each planted in a copy and run, 2026-12-08):
 *   packQueue.mjs packOut: `look.waiting > 0 &&` taken out       -> 2a red
 *   packQueue.mjs buffersOwn: nothing taken off (`readMB - 0`)   -> 2b, 2c, 2d, 3d, 4b red
 *   packQueue.mjs buffersOwn: `Math.max(0, ` taken out           -> 2c red
 *   packQueue.mjs packWords: a home's words dropped (`return '';` for 'say') -> 3b red
 *   mp-membudget.mjs: the arrival taken without 'out'            -> 4c, 4e red
 *   mp-membudget.mjs: a home taken 'out'                         -> 4d red
 *   mp-membudget.mjs take: the look moved before the reading     -> 4a red
 *   mp-membudget.mjs take: `pack === 'out' ? ` taken out (left out at every look) -> 4a red
 *   mp-membudget.mjs READ.buffers: back to `s.buffersMB`         -> 4b red
 *   mp-membudget.mjs READ.total: summing `READ[k](s)` for the buffers too
 *     (the arrival's total without the queue's numbers)          -> 4b red
 *   mp-membudget.mjs: `await P.page.waitForTimeout(5000);` put between the
 *     ground's quiet and the arrival's reading                   -> 4c red
 *   mp-membudget.mjs: the same before a home's reading           -> 4d red
 *   mp-membudget.mjs lookPack: a loop that waits for `waiting` 0 -> 4f red
 *   mp-membudget.mjs: the fight's take given 'say'               -> 4e red
 *   p256.js: `waitingMB` taken out of the probe                  -> 5a red
 *
 * TRAPS §352 (one case): the memory test's arrival says what the pictures' pack queue still held, and its buffers are judged without it. Break: tools/qa/mp/mp-membudget.mjs: the arrival taken without 'out' -> FAIL (tried 2026-12-08).
 * TRAPS §353 (one case): nothing in the memory tour waits for the pictures' pack queue. Break: tools/qa/mp/mp-membudget.mjs: a wait put between the ground's quiet and the arrival's reading -> FAIL (tried 2026-12-08).
 *
 * Pure node. */
import { readFileSync } from 'node:fs';
import * as PQ from '../qa/mp/packQueue.mjs';
import { MEMORY_BUDGET, judgeLines } from '../qa/mp/memory-budget.mjs';

const { buffersOwn, packLook, packOut, packSaid, packWords } = PQ;

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail).slice(0, 700))); }
}
const read = (rel) => readFileSync(new URL('../../' + rel, import.meta.url), 'utf8');
const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');

/* the probes' answers, as the page gives them */
const p256 = (waiting, o = {}) => ({ wanted: true, on: true, pack: { sent: 0, packed: 0, packedMB: 0, packedKB: 0, unpacked: 0, blankUploads: 0, failed: 0, packedNow: 0, waiting, waitingMB: +(waiting * 0.08).toFixed(2), ...o } });
const strip = (o = {}) => ({ on: true, asked: 84, read: 80, failed: 0, ms: 1200, qHi: 0, qLo: 0, qBg: 0, qMask: 0, ...o });
const L = (waiting, o = {}, s = {}) => packLook(p256(waiting, o), strip(s));

/* ── 1. one look ── */
{
  const a = packLook(p256(38, { sent: 40, packed: 39 }), strip({ qLo: 2, qBg: 1, qMask: 15 }));
  check('1a a look is the two probes as numbers', !!a && a.waiting === 38 && a.waitingMB === 3.04 && a.packed === 39, a);
  check('1b ...the reader\'s four lanes summed', !!a && a.lanes === 18, a);
  check('1c no pack probe (or one with no count): no look', packLook(null, strip()) === null && packLook({}, strip()) === null && packLook({ pack: {} }, strip()) === null
    && packLook({ pack: { waiting: '3' } }, null) === null);
  const old = packLook({ pack: { sent: 5, packed: 5, unpacked: 0, failed: 0, packedNow: 5, waiting: 2 } }, { on: true, asked: 9, read: 9, failed: 0, ms: 3 });
  check('1d a build before the lanes and before waitingMB still reads (no lanes: none queued; the MB not known)',
    !!old && old.waiting === 2 && old.lanes === 0 && old.waitingMB === null && old.packed === 5 && packLook(p256(0), null).lanes === 0, old);
}

/* ── 2. what is left out ── */
{
  check('2a what a look leaves out: the MB still waiting raw; nothing when nothing waits, with no look, or when the build does not say how much',
    packOut(L(50, { waitingMB: 4.15 })) === 4.15 && packOut(L(0)) === 0 && packOut(null) === 0 && packOut(undefined) === 0
    && packOut({ waiting: 0, waitingMB: 0.5, packed: 77, lanes: 0 }) === 0 && packOut({ waiting: 3, waitingMB: null, packed: 5, lanes: 0 }) === 0
    && packOut({ waiting: 3, waitingMB: 0, packed: 5, lanes: 0 }) === 0,
    [packOut(L(50, { waitingMB: 4.15 })), packOut(L(0)), packOut({ waiting: 0, waitingMB: 0.5 }), packOut({ waiting: 3, waitingMB: null })]);
  check('2b the reading less it, to a tenth: 28.6 with 3.9 waiting is 24.7; 25.6 with 0.77 is 24.8; nothing out, as read',
    buffersOwn(28.6, 3.9) === 24.7 && buffersOwn(25.6, 0.77) === 24.8 && buffersOwn(27.1, 0) === 27.1 && buffersOwn(27.1, undefined) === 27.1 && buffersOwn(20.3) === 20.3,
    [buffersOwn(28.6, 3.9), buffersOwn(25.6, 0.77), buffersOwn(27.1, 0), buffersOwn(27.1, undefined)]);
  check('2c never under 0; a reading that is no number is handed back as it is (the judge calls it unread); an "out" that is no number or under 0 takes nothing off',
    buffersOwn(1, 4.9) === 0 && buffersOwn(null, 3.9) === null && buffersOwn(undefined, 1) === undefined && Number.isNaN(buffersOwn(NaN, 1))
    && buffersOwn(27.1, -3) === 27.1 && buffersOwn(27.1, '3') === 27.1 && buffersOwn(27.1, null) === 27.1,
    [buffersOwn(1, 4.9), buffersOwn(null, 3.9), buffersOwn(27.1, -3), buffersOwn(27.1, '3')]);
  /* through the budget's own judge and its own line: #2639's first attempt on GitHub (28.6 at the arrival, some
     3.9 MB of it the queue's; the homes 26.3, 26.7, 26.6; the fights 20.4 to 23.3) */
  const READ = { buffers: (s) => buffersOwn(s.buffersMB, s.packOutMB) };
  const tour = (arrOut, home2 = 26.7) => [
    { label: 'BroTown, on arrival', buffersMB: 28.6, packOutMB: arrOut },
    { label: 'trip 1: a fight', buffersMB: 20.4 }, { label: 'trip 1: home again', buffersMB: 26.3, packOutMB: 0 },
    { label: 'trip 2: a fight', buffersMB: 23.3 }, { label: 'trip 2: home again', buffersMB: home2, packOutMB: 0 },
    { label: 'trip 3: a fight', buffersMB: 21.0 }, { label: 'trip 3: home again', buffersMB: 26.6, packOutMB: 0 }];
  const asRead = judgeLines(tour(0), READ, 'x'), own = judgeLines(tour(3.9), READ, 'x'), homeOver = judgeLines(tour(3.9, 27.9), READ, 'x');
  check('2d through the budget\'s own judge: the arrival as read (28.6) is over the buffers\' line; with the 3.9 MB still waiting left out the line holds, its highest a home\'s (26.7); a home over the line stays over',
    MEMORY_BUDGET.buffers.mb === 27.5 && asRead.rows.length === 1 && asRead.rows[0].ok === false && asRead.peaks.buffers.v === 28.6
    && own.rows[0].ok === true && own.peaks.buffers.v === 26.7 && own.peaks.buffers.at === 'trip 2: home again'
    && homeOver.rows[0].ok === false && homeOver.peaks.buffers.v === 27.9,
    { line: MEMORY_BUDGET.buffers.mb, asRead: asRead.peaks.buffers, own: own.peaks.buffers, homeOver: homeOver.peaks.buffers });
}

/* ── 3. what a stop says ── */
{
  const mid = L(44, { waitingMB: 0.77, packed: 33 }), empty = L(0, { packed: 77 });
  check('3a an empty queue, or no probe: nothing in the label', packWords('out', empty, 24.8) === '' && packWords('say', empty, 27.1) === '' && packWords('out', null, 24.8) === '' && packWords('say', undefined, 1) === '');
  const wa = packWords('out', mid, 25.6);
  check('3a the arrival\'s label gives the reading, what is left out of it and how many pictures, and says the total counts them', wa === ' (buffers as read 25.6: 0.77 MB of it the numbers of 44 pictures still to be packed, left out of that line; the total counts them)', wa);
  const wh = packWords('say', mid, 27.9);
  check('3b a home\'s label says the queue is NOT EMPTY, how much, and that it is in the buffers as read', wh === ' (the pictures\' pack queue NOT EMPTY: 44 pictures waiting, 0.77 MB raw, in the buffers as read)', wh);
  const wo = packWords('out', { waiting: 1, waitingMB: null, packed: 5, lanes: 0 }, 26);
  check('3c a build that does not say how much: nothing can be left out, and the label says that too', wo === ' (the pictures\' pack queue NOT EMPTY: 1 picture waiting, how many MB this build does not say, in the buffers as read)', wo);
  const s1 = packSaid('on arrival', mid, 25.6, 0.77), s2 = packSaid('trip 1, at home', empty, 27.1, 0), s3 = packSaid('trip 2, at home', L(3, { waitingMB: 0.2, packed: 74 }, { qMask: 2 }), 27.4, 0), s4 = packSaid('on arrival', null, 25, 0);
  check('3d the log\'s own line: what waited and both figures at the arrival; "empty" with how many are packed; a home\'s queue in the buffers as read; no probe',
    s1 === '    on arrival: the pictures\' pack queue 44 pictures waiting, 0.77 MB raw -- left out of the buffers\' line (read 25.6, judged 24.8); the total counts them'
    && s2 === '    trip 1, at home: the pictures\' pack queue empty (77 packed)'
    && s3 === '    trip 2, at home: the pictures\' pack queue 3 pictures waiting, 0.2 MB raw, 2 reads still queued -- in the buffers as read'
    && s4 === '    on arrival: the pictures\' pack queue not read (no probe)', [s1, s2, s3, s4]);
}

/* ── 4. the scenario, by its text ── */
{
  const src = read('tools/qa/mp/mp-membudget.mjs');
  const code = noComments(src);
  /* a. take: the reading, THEN the look; left out only for 'out'; the words in the stop's own label */
  const tk = /const take = async \(label0, opts, pack\) => \{([\s\S]*?)\n {4}\};\n/.exec(code);
  const body = tk ? tk[1] : '';
  const READING = 'const s = await sample(label, opts);';
  const iSample = body.indexOf(READING), iLook = body.indexOf('s.packQueue = await lookPack(P);');
  const between = iSample >= 0 && iLook > iSample ? body.slice(iSample + READING.length, iLook) : null;
  check('4a `take` looks at the queue straight after its reading, leaves the numbers out only for \'out\', and puts the words in the stop\'s label',
    !!tk && between !== null && /^\s*if \(pack\) \{\s*$/.test(between)
    && /if \(pack\) \{\s*s\.packQueue = await lookPack\(P\);\s*s\.packOutMB = pack === 'out' \? packOut\(s\.packQueue\) : 0;\s*s\.label = label \+ packWords\(pack, s\.packQueue, s\.buffersMB\);\s*\}/.test(body)
    && (body.match(/lookPack\(/g) || []).length === 1 && /console\.log\(`    \$\{s\.label\}: /.test(body),
    { found: !!tk, iSample, iLook, between });
  /* b. READ: the scenario's own table, RUN on a stop (its text made a function: the file itself needs a browser) */
  const rd = /const READ = \{([\s\S]*?)\n\};\n/.exec(code);
  let READ = null;
  try { READ = rd ? new Function('buffersOwn', 'const READ = {' + rd[1] + '\n};\nreturn READ;')(buffersOwn) : null; } catch (e) { READ = null; }
  const stop = (o) => ({ cache: 9.3, gpu: 71.8, canvasMB: 6.6, decodedMB: 17.9, heapMB: 34.4, buffersMB: 28.6, workers: [{ heapMB: 10, buffersMB: 5.9 }], ...o });
  const atArr = stop({ packOutMB: 3.9 }), atHome = stop({ buffersMB: 26.7, packOutMB: 0 }), atFight = stop({ buffersMB: 21 });
  const got = READ ? { buffers: [READ.buffers(atArr), READ.buffers(atHome), READ.buffers(atFight)], total: [READ.total(atArr), READ.total(atHome), READ.total(atFight)], unread: READ.total(stop({ buffersMB: null })), heap: READ.heap(atArr) } : null;
  check('4b READ, run on a stop: the arrival\'s buffers are the reading less what was left out (28.6 less 3.9: 24.7), a home\'s and a fight\'s as read; the TOTAL sums the buffers AS READ at every stop (184.5 at that arrival, not 180.6); no other line knows of the queue',
    !!got && JSON.stringify(got.buffers) === '[24.7,26.7,21]' && JSON.stringify(got.total) === '[184.5,182.6,176.9]' && got.unread === null && got.heap === 34.4
    && (rd[1].match(/packOutMB|packQueue|buffersOwn/g) || []).length === 2,
    got || (rd ? rd[1].slice(0, 300) : null));
  /* c. the arrival: the ground's quiet, its line in the log, the reading: nothing between */
  const arr = /const gq0 = await waitGroundQuiet\(P\);[^\n]*\n\s*console\.log\(`    the ground quiet on arrival[^\n]*\n\s*const arrival = await take\('BroTown, on arrival' \+ tag\(wb0\), undefined, 'out'\);[^\n]*\n\s*console\.log\(packSaid\('on arrival', arrival\.packQueue, arrival\.buffersMB, arrival\.packOutMB\)\);/.exec(code);
  check('4c the arrival is taken \'out\' straight after the ground\'s quiet, with nothing between (no wait), and says the queue\'s state', !!arr);
  /* d. each home, inside the trips' loop */
  const loop = code.indexOf('for (let k = 1; k <= 3; k++) {');
  const home = /const gq = await waitGroundQuiet\(P\);[^\n]*\n\s*console\.log\(`    trip \$\{k\}: the ground quiet at home[^\n]*\n\s*const back = await take\(`trip \$\{k\}: home again` \+ tag\(wb\), undefined, 'say'\);[^\n]*\n\s*console\.log\(packSaid\(`trip \$\{k\}, at home`, back\.packQueue, back\.buffersMB, back\.packOutMB\)\);/.exec(code.slice(Math.max(0, loop)));
  check('4d each home is taken \'say\' straight after the ground\'s quiet, with nothing between (no wait; nothing left out), and says the queue\'s state', loop > 0 && !!home);
  /* e. the fight */
  const fight = /const atFight = await take\(([\s\S]*?)\);\n/.exec(code.slice(Math.max(0, loop)));
  check('4e the fight\'s reading has no look at the queue (read mid-fight, as ever)', !!fight && !/'out'|'say'|undefined,/.test(fight[1]) && (code.match(/await take\(/g) || []).length === 3
    && (code.match(/, undefined, '(out|say)'\)/g) || []).length === 2, fight ? fight[1].slice(-120) : null);
  /* f. nothing waits */
  const lp = /const lookPack = \(P\) => ([\s\S]*?);\n\n/.exec(code);
  const exported = Object.keys(PQ).sort();
  const pq = noComments(read('tools/qa/mp/packQueue.mjs'));
  check('4f nothing waits for the queue: packQueue.mjs offers five functions, none async and none with a timer; the scenario\'s look is ONE evaluate, with no loop and no timer',
    JSON.stringify(exported) === JSON.stringify(['buffersOwn', 'packLook', 'packOut', 'packSaid', 'packWords']) && exported.every((k) => typeof PQ[k] === 'function' && PQ[k].constructor.name === 'Function')
    && !/\basync\b|\bawait\b|setTimeout|setInterval|waitForTimeout|Promise/.test(pq)
    && !!lp && (lp[1].match(/P\.page\.evaluate\(/g) || []).length === 1 && !/\bfor\b|\bwhile\b|waitForTimeout|waitForFunction|setTimeout|\bawait\b/.test(lp[1])
    && /\.then\(\(v\) => packLook\(v && v\.p, v && v\.r\)\)\.catch\(\(\) => null\)/.test(lp[1])
    && /window\.__btP256 \? window\.__btP256\(\) : null/.test(lp[1]) && /window\.__btStripRead \? window\.__btStripRead\(\) : null/.test(lp[1])
    && !/waitPack|packQuiet|PACK_QUIET/.test(code)
    && /import \{ buffersOwn, packLook, packOut, packSaid, packWords \} from '\.\/packQueue\.mjs';/.test(code),
    { exported, look: lp ? lp[1].slice(0, 300) : null });
  check('4g no budget line moved with it: the scenario still judges by memory-budget.mjs alone', /judgeLines\(out\.stops, READ, WHAT_TO_DO\)/.test(code));
}

/* ── 5. the probes ── */
{
  const src = read('src/rendering/p256.js');
  const code = noComments(src);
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

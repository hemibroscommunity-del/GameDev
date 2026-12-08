/* ═══ v2.3.7191 (card PERF PR 12): THE PICTURES' PACK QUEUE, AND THE ARRIVAL'S BUFFERS ═══
 *
 * The 256-colour pictures loaded behind the loading screen keep their colour
 * numbers in the page, a byte a pixel, until each has been sent to the
 * graphics chip and PACKED (src/rendering/p256.js: deflated on the strip
 * reader's worker, to about a fifth).  Until v2.3.7184 every one that was on
 * the chip was packed at the next tick of a one-second timer, all at once.
 * v2.3.7184 made that a queue: one picture at a time, the largest first, on
 * the worker's last lane but one (src/rendering/stripRead.js: behind the
 * monsters' strips and the whole pictures still to be read), so a monster's
 * look no longer waits behind eighty packs.  The price is that the numbers
 * still waiting stay in the page for as long as the queue takes, and how
 * long that is depends on the machine.
 *
 * mp-membudget reads its arrival 20 to 50 s after the world is entered: on
 * every runner so far, before that queue is empty.  So since v2.3.7184 the
 * arrival's buffers had been the page PLUS however much of the queue that
 * runner had not reached yet:
 *   - GitHub, nine runs before it (2026-12-06): 24.6 or 24.7 MB every time,
 *     on runners that reached the stop in 48 s and in 100 s alike;
 *   - twelve readings since: 25.3 to 28.6, the slower the runner the higher
 *     (the three quickest 25.3 to 25.8, the four slowest 26.6 to 28.6),
 *     against a line of 27.5.  #2632's first head was over it on both
 *     attempts (27.8, 27.9), and #2639's on its first (28.6; then 26.7 on
 *     the second, the same machine, the same build);
 *   - a session's box, the page read every 1.5 s from its start (2026-12-08,
 *     main at f8d47720 and PR 12, one run each): 77 pictures, 6.08 MB of
 *     numbers packed to 1.29 MB, on both.  Three seconds after the world is
 *     entered they read 28.7 and 29.0 MB with 4.2 and 4.1 MB still waiting;
 *     with the queue empty, 22 s and 21 s after entering, 24.68 and 24.70;
 *     and no more or less from then on.
 *
 * THE FIRST MEND WAITED FOR THE QUEUE, AND THAT WAS WRONG (the same day, the
 * PR's second commit).  The arrival and each home were read once the queue
 * was empty.  The arrival's buffers came out right (24.8 MB on both of
 * GitHub's attempts), and the waits were 27 s at the arrival and 3 s at each
 * home: the last stops were read 36 s later than they had been.  The page's
 * heap grows as it plays (standing still in BroTown on a session's box: 35.0
 * MB five seconds in, 36.5 at thirty, 38.5 at a hundred and eight), so the
 * arrival's heap read 36.1 where the nine runs since v2.3.7185 had read 34.1
 * to 34.9, and the tour's highest 42.1 and 41.8 against a line of 42.0,
 * where the quick runners had read 41.2 at most: red on the first attempt,
 * green by the workflow's retry.  A wait in this tour is paid for by every
 * reading after it (TRAPS §353).  And a minute's wait would not have been
 * enough on the slow kind of runner, which reaches the arrival 35 to 50 s
 * in with half the queue or more still to go.
 *
 * SO NOTHING WAITS.  A standing stop is read when it always was, and one
 * look at the page's probe, straight after the reading, says what the queue
 * still holds:
 *   - the ARRIVAL's buffers are judged WITHOUT the numbers still waiting
 *     (buffersOwn), and its label gives both figures and how many pictures.
 *     Its TOTAL counts them still: they are in the page, and the arrival's
 *     total is some 20 MB under where a trip takes that line;
 *   - a HOME is read as it is.  The soonest one is a minute and a half after
 *     the world is entered, and the queue has been empty at every home seen
 *     (GitHub's two attempts and a session's box, 2026-12-08): one that is
 *     not is something to look at, and its label says so;
 *   - the fights are read as ever, mid-fight, with no look.
 * No budget line is changed, and no stop is read a moment later than on main.
 *
 * HOW NEAR THE ARRIVAL'S FIGURE IS.  It is the reading less what still waits
 * a moment AFTER it.  By the stop every picture has long been read (the
 * reader's lanes were empty there on both of GitHub's attempts; on a
 * session's box they are empty six seconds after the world is entered), so
 * what waits only falls: never more is taken off than waited when the
 * reading was made, and a picture packed in between is not taken off twice.
 * It leaves out what the waiting numbers will pack to (about a fifth of
 * them) and leaves in the one picture at the worker, which pull opposite
 * ways.  On a session's box, from two seconds after the world was entered
 * until the queue was empty (four runs: the two above, and two of the
 * scenario's own lines on this code), it read 24.4 to 25.1 MB where the
 * page's own is 24.7 and the reading as taken ran from 29.1 down to it.  At
 * the very most it is under the page's own by the packed size of a whole
 * queue, 1.3 MB; the arrival has 2.7 MB of room under its line.  The line's
 * highest has always been a home's (26.5 to 27.1 on every run of the pass,
 * 0.4 MB of room), and a home is read as it is: what the line holds of the
 * page's own it holds as before.
 *
 * NOT held by the buffers' line any more, and still there for a player: the
 * first seconds in the world hold up to the whole queue raw (about 5 MB).
 * The total's line counts it, and the arrival's label says how much.
 *
 * The rule is here, with no imports, so node tests it
 * (tools/guards/pack-queue.test.mjs).  The page's two probes are
 * window.__btP256().pack and window.__btStripRead().
 */

const num = (v) => (typeof v === 'number' && v > 0 ? v : 0);

/** One look: the two probes' answers as plain numbers.
 *  `p256`: window.__btP256(); `strip`: window.__btStripRead() (either may be
 *  null).  -> null when the page has no pack probe. */
export function packLook(p256, strip) {
  const k = p256 && p256.pack;
  if (!k || typeof k.waiting !== 'number') return null;
  return {
    waiting: num(k.waiting),          /* pictures whose numbers are still raw in the page */
    waitingMB: typeof k.waitingMB === 'number' ? num(k.waitingMB) : null,   /* how much they hold (null: a build before v2.3.7191) */
    packed: num(k.packed),
    /* the reader's four lanes (v2.3.7184; none before it): reads still to make put more on the queue */
    lanes: strip ? num(strip.qHi) + num(strip.qLo) + num(strip.qBg) + num(strip.qMask) : 0,
  };
}

/** How many MB of a reading are the queue's: what a look says still waits
 *  raw.  0 when nothing waits, when there was no look, or when the build
 *  does not say how much (then nothing is left out, and the label says so). */
export function packOut(look) {
  return look && look.waiting > 0 && typeof look.waitingMB === 'number' && look.waitingMB > 0 ? look.waitingMB : 0;
}

/** The arrival's buffers without the queue's: `readMB` as the probe read it,
 *  `outMB` from packOut.  A reading that is no number is handed back as it
 *  is (the judge calls it unread); never under 0. */
export function buffersOwn(readMB, outMB) {
  if (typeof readMB !== 'number' || !Number.isFinite(readMB)) return readMB;
  const out = typeof outMB === 'number' && outMB > 0 ? outMB : 0;
  return +Math.max(0, readMB - out).toFixed(1);
}

const pics = (n) => `${n} picture${n === 1 ? '' : 's'}`;

/** What a stop's label says of the queue ('' when it is empty or the page
 *  has no probe).  `how`: 'out' (the arrival: the numbers left out) or 'say'
 *  (a home: read as it is).  `readMB`: the buffers as the probe read them. */
export function packWords(how, look, readMB) {
  if (!look || !(look.waiting > 0)) return '';
  const mb = look.waitingMB == null ? null : look.waitingMB;
  if (how === 'out' && packOut(look) > 0) {
    return ` (buffers as read ${readMB}: ${mb} MB of it the numbers of ${pics(look.waiting)} still to be packed, left out of that line; the total counts them)`;
  }
  return ` (the pictures' pack queue NOT EMPTY: ${pics(look.waiting)} waiting${mb == null ? ', how many MB this build does not say' : `, ${mb} MB raw`}, in the buffers as read)`;
}

/** The stop's own line in the log, whatever the queue's state. */
export function packSaid(where, look, readMB, outMB) {
  const head = `    ${where}: the pictures' pack queue `;
  if (!look) return head + 'not read (no probe)';
  if (!(look.waiting > 0)) return head + `empty (${look.packed} packed${look.lanes ? `, ${look.lanes} reads still queued` : ''})`;
  const mb = look.waitingMB == null ? 'how many MB this build does not say' : `${look.waitingMB} MB raw`;
  const tail = outMB > 0 ? ` -- left out of the buffers' line (read ${readMB}, judged ${buffersOwn(readMB, outMB)}); the total counts them` : ' -- in the buffers as read';
  return head + `${pics(look.waiting)} waiting, ${mb}${look.lanes ? `, ${look.lanes} reads still queued` : ''}` + tail;
}

/* ═══ v2.3.7191 (card PERF PR 12): IS THE PICTURES' PACK QUEUE EMPTY, AND STILL? ═══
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
 * mp-membudget's standing stops read the page's raw buffers after fixed
 * waits.  So since v2.3.7184 the arrival's reading was the page PLUS however
 * much of the queue that runner had not reached yet:
 *   - GitHub, nine runs before it (2026-12-06): 24.6 or 24.7 MB every time,
 *     on runners that reached the stop in 48 s and in 100 s alike;
 *   - twelve readings since: 25.3 to 28.6, the slower the runner the higher
 *     (the three quickest 25.3 to 25.8, the four slowest 26.6 to 28.6),
 *     against a line of 27.5.  #2632's first head was over it on both
 *     attempts (27.8, 27.9), and #2639's on its first (28.6; then 26.7 on
 *     the second, the same machine, the same build);
 *   - a session's box, the page sampled every 1.5 s from its start
 *     (2026-12-08, main at f8d47720 and PR 12, one run each): 77 pictures,
 *     6.08 MB of numbers packed to 1.29 MB, on both.  Six seconds after the
 *     world is entered both read 27.0 MB with 2.6 MB still waiting; with the
 *     queue empty, 22 s and 21 s after entering, 24.68 and 24.70; and no
 *     more or less from then on.  (PR 12's run read 32.4 MB at the moment of
 *     entering, 52 pictures and 4.9 MB waiting.)
 * So a standing stop waits for the queue, as it has waited for the ground
 * since v2.3.5005 (mp-membudget.mjs, A STANDING STOP READS A GROUND THAT HAS
 * STOPPED), and says what it found waiting when it got there.  The reading
 * is the page's own again, the same on a quick runner and a slow one, and a
 * megabyte a change really adds at arrival shows again, where it had been
 * lost in three of scatter.  No budget line is changed by this.
 *
 * NOT judged, and still there for a player: the first seconds in the world
 * hold up to the whole queue raw (about 5 MB, while the page's total is some
 * 20 MB under where a trip takes it).  Each stop's line says how much.
 *
 * The rule is here, with no imports, so node tests it
 * (tools/guards/pack-quiet.test.mjs).  The page's two probes are
 * window.__btP256().pack and window.__btStripRead().
 */
export const PACK_QUIET = Object.freeze({
  /* a look at the probes this often... */
  EVERY_MS: 1000,
  /* ...and this many looks in a row, each still against the one before it,
     before the queue is called empty: the last picture of a queue has left
     `waiting` while it is still at the worker, and comes back within one */
  STILL_LOOKS: 2,
  /* at most this long; then the stop is read as it is, and its label says so */
  WAIT_MS: 60000,
});

const num = (v) => (typeof v === 'number' && v > 0 ? v : 0);

/** One look: the two probes' answers as plain numbers.
 *  `p256`: window.__btP256(); `strip`: window.__btStripRead() (either may be
 *  null).  -> null when the page has no pack probe (nothing to wait for). */
export function packLook(p256, strip) {
  const k = p256 && p256.pack;
  if (!k || typeof k.waiting !== 'number') return null;
  return {
    waiting: num(k.waiting),          /* pictures whose numbers are still raw in the page */
    waitingMB: typeof k.waitingMB === 'number' ? k.waitingMB : null,   /* how much they hold (null: a build before v2.3.7191) */
    /* what moves while a picture is at the worker or on its way back */
    sent: num(k.sent), packed: num(k.packed), unpacked: num(k.unpacked), failed: num(k.failed),
    /* the reader's four lanes (v2.3.7184; none before it): reads still to make put more on the queue */
    lanes: strip ? num(strip.qHi) + num(strip.qLo) + num(strip.qBg) + num(strip.qMask) : 0,
    read: strip ? num(strip.read) : 0,
  };
}

/** Between two looks: did nothing wait, and nothing move? */
export function packStill(prev, cur) {
  if (!prev || !cur) return false;
  if (prev.waiting || cur.waiting || prev.lanes || cur.lanes) return false;
  return prev.sent === cur.sent && prev.packed === cur.packed && prev.unpacked === cur.unpacked
    && prev.failed === cur.failed && prev.read === cur.read;
}

/** The wait itself, with the page and the clock handed in (mp-membudget hands
 *  it the page's probes and Playwright's wait; the guard hands it a list).
 *  `look()` -> a packLook or null; `sleep(ms)`; `now()` in ms.
 *  -> { probe, quiet, waitedMs, looks, found, last }: `found` is the first
 *  look (what was waiting when the stop was reached), `last` the last. */
export async function waitPackStill(look, sleep, now, rule = PACK_QUIET) {
  const t0 = now();
  let prev = null, cur = null, found = null, still = 0, looks = 0;
  for (;;) {
    cur = await look();
    looks++;
    if (looks === 1) found = cur;
    if (!cur) break;                                   /* no probe: nothing to wait for */
    still = packStill(prev, cur) ? still + 1 : 0;
    if (still >= rule.STILL_LOOKS) break;
    if (now() - t0 >= rule.WAIT_MS) break;
    prev = cur;
    await sleep(rule.EVERY_MS);
  }
  return { probe: !!cur, quiet: !!cur && still >= rule.STILL_LOOKS, waitedMs: now() - t0, looks, found, last: cur };
}

/** What a stop's label says when the queue was NOT empty when it was read
 *  ('' when it was, or when the page has no probe). */
export function packTag(w) {
  if (!w || !w.probe || w.quiet) return '';
  const l = w.last || {};
  return ` (the pictures' pack queue NOT EMPTY after ${w.waitedMs} ms: ${l.waiting} waiting`
    + `${l.waitingMB == null ? '' : `, ${l.waitingMB} MB raw`}${l.lanes ? `, ${l.lanes} reads queued` : ''})`;
}

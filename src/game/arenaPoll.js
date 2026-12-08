/* ═══ v2.3.7191 (card PERF PR 12): WHAT THE ARENA'S STATUS POLL DOES WITH AN ANSWER ═══
 *
 * BroTown asks the worker for the arena's status on a timer (every 3 s while
 * you are queued or in the bracket, every 5 minutes otherwise) and used to
 * set the answer every time, which draws the whole page again.  v2.3.7181
 * set it only when the answer differed from THE LAST ANSWER OF THAT POLL, a
 * copy it hung on the setter.  Two things went with that:
 *
 *   1. THE WINDOW WRITES THE SAME STATE.  The Arena window sets it too (its
 *      own poll, the join, the leave: PartyPanel.jsx; the leave sets "none"
 *      without waiting for the worker).  An answer equal to the poll's last
 *      one no longer put right what the window had written in between, as
 *      every poll did before.  So the answer is compared with what the
 *      window SHOWS (`prev`, in the setter's own function form), never with
 *      a copy kept on the side.
 *   2. THE QUEUE'S COUNT.  "Starts in N s" is read off the clock in the
 *      window's render, and the window has no clock of its own: it stepped
 *      because the poll's set drew the page (every 3 s while you are in the
 *      queue's fast poll).  The worker's answer does not change in that
 *      minute, so the count stood still at the number it had when the window
 *      opened.  So while a count is running the answer is set as before.
 *
 * An answer the same as what is shown, with no count running, still draws
 * nothing: that is v2.3.7181's saving, and all but one minute of it.
 * (A count that steps only with the fast poll is the game of before the
 * pass, not a design: a clock of its own for that line is a separate job.)
 *
 * No imports (server/test/arena-poll.test.mjs).
 */

/** The same answer, by what it says (the form v2.3.7181's test used). */
export function arenaSame(a, b) {
  try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; }
}

/** Is the queue's count running at `now`?  (`startsAt`: when the bracket
 *  starts, a minute after the first entry: server gladiator.js.) */
export function arenaCounting(d, now) {
  return !!d && typeof d.startsAt === 'number' && d.startsAt > now;
}

/** The status to keep: `prev` itself (React then draws nothing) when the
 *  answer `d` says what is shown and no count is running; else the answer. */
export function arenaStatusNext(prev, d, now) {
  return !arenaCounting(d, now) && arenaSame(prev, d) ? prev : d;
}

/** The tournament to keep, the same way (it shows no clock). */
export function arenaTournamentNext(prev, t) {
  return arenaSame(prev, t) ? prev : t;
}

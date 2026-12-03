/* ═══ v2.3.7103: WHAT IN THE CRASH LOG IS A CRASH (card OG; the smoke job red since 23:50 UTC 12-02) ═══
 *
 * qa-smoke failed on ANY crash log (v2.3.1105).  On CI's slow runner the page
 * freezes for seconds at a time (a 9 s freeze seen), and the game's thaw road
 * writes its notes to the same ring as a real crash: 'resume' (the page woke:
 * "thaw wsState=1"), 'resume-resync' (away past the resync line, a rejoin
 * forced: "thaw away 8s, forcing rejoin") and 'audio-kick' ("first tap after
 * freeze 8s: context was running"); 'touch-stale' (a press the page never
 * saw lift across the freeze) rides with them.  Those are the game RECOVERING
 * as designed, not a crash: crashTrap.js keeps all but the rejoin note in its
 * _QUIET set ("context for the next real event, not events").
 *
 * So the smoke fails on an entry of any OTHER kind (an error, a rejection, a
 * lost context, a sheet that failed, a death...), and still fails on a log it
 * cannot read.  The list is closed and short on purpose: a new kind is a crash
 * until someone adds it here with its why.  tools/guards/smoke-crashlog.test
 * holds it: every kind here is one the game records, none of crashTrap's
 * _IMMEDIATE kinds is here, and a real crash among the notes still fails.
 * No imports (the guard and qa-smoke both read it).
 */

/* the thaw road's notes: a slow box's freeze, recovered from */
export const FREEZE_NOTES = Object.freeze(['resume', 'resume-resync', 'audio-kick', 'touch-stale']);

/* raw: localStorage's 'bt-crashlog' text (or null).  Returns the entries that
   are crashes; an unreadable log is one crash (it hides whatever it holds). */
export function crashesIn(raw) {
  if (raw == null || raw === '') return [];
  let log;
  try { log = JSON.parse(raw); } catch (e) { return [{ kind: 'unreadable', msg: String(raw).slice(0, 200) }]; }
  if (!Array.isArray(log)) return [{ kind: 'unreadable', msg: String(raw).slice(0, 200) }];
  return log.filter((e) => !(e && typeof e === 'object' && FREEZE_NOTES.includes(e.kind)));
}

/* ═══ v2.3.7191 (card PERF PR 12): HOW LONG ONE LOADING LOOK HOLDS THE OTHERS BACK ═══
 *
 * v2.3.7186 starts one monster look at a time in the world
 * (wheelMonsterArt.js: the nearest first, so its strips are not interleaved
 * with the next look's on the strip reader's one line, and two groups never
 * come ready on one frame).  Its gate was "is ANY look loading?", and nothing
 * ends a 'loading' look but its own promise.  A strip whose download never
 * answers (the image fallback, zoneTextures.js _stripByImage, has no time
 * limit; TRAPS section 123 is this shape) left that look 'loading' for good
 * and the gate shut with it: NO other look was asked for, so every other
 * kind of monster near you went undrawn (a monster is never drawn before its
 * look: the preloading law) until you left the world.  Before v2.3.7186 only
 * the stuck kind was missing.  A look that was merely slow (the reader gives
 * a file 20 s) held the rest back as long.  Played in node on the module's
 * own text, 2026-12-07: one look hung, 60 s, no other look asked.
 *
 * So one look holds the line for HOLD_MS and no longer.  Past that it goes
 * on loading, and comes ready when it can, but the next nearest starts: for
 * the stuck case alone that is the loader of before v2.3.7186.  A healthy
 * look takes a second or two and never reaches the ceiling, so healthy loads
 * are still one at a time.
 *
 * No imports (server/test/look-gate.test.mjs).
 */
export const LOOK_GATE = Object.freeze({
  /* how long a look that is still loading keeps the next from starting */
  HOLD_MS: 8000,
});

/** Does this look, by its record (`state`; `t0`, when it was asked for, on
 *  the clock `now` is read from), still hold the others back at `now`?
 *  A record with no time holds nothing: the gate fails open, as before
 *  v2.3.7186. */
export function lookHolds(e, now) {
  return !!e && e.state === 'loading' && now - e.t0 < LOOK_GATE.HOLD_MS;
}

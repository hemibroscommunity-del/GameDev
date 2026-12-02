/* ═══ v2.3.6947: THE BLOCK BUTTON FLASHES WHEN A PARRY IS ON (card OG part 27) ═══
 *
 * The owner, about 06:33 UTC 2026-12-02: "it would be a neat feature to have
 * the block button flash for a moment so if you time it right you can block
 * incoming attacks."  Then, 06:45: "go on the block flash too".
 *
 * The timing half was already in the game: a hit that lands within the
 * worker's PARRY_WINDOW_MS (250) of the shield going UP is negated free,
 * staggers the attacker 1500 ms and gives 10 stamina back (server/src/index.js
 * _parryOpen; hits.js _hitStopped).  What was missing is the signal.  This is
 * WHEN the Block button flashes, from what the phone already knows:
 *   - the wind-up's end, `m._tgUntil`: the page's clock when the worker's
 *     `monster_ability` wind-up arrived plus its `ms` (gameEvents.js stamps
 *     it for the monster's throb; nothing new on the wire);
 *   - who it is for, `m.tg`: the tick's "who this monster chases" (tick.js
 *     w.tg, the worker's m.targetId, which is the wind-up's target);
 *   - `m._tgFrom`: when this page heard of it.
 *
 * THE ARITHMETIC.  The worker stamps the shield's raise when the `move`
 * carrying it ARRIVES (movement.js `_raiseAt = Date.now()`), and the hit
 * lands at the tick after the wind-up's end.  On this page's clock the hit
 * lands about `land` = `_tgUntil` less the trip the wind-up took to get here,
 * and a tap reaches the worker a trip plus half a move's cadence later.  So a
 * tap parries when it falls in
 *     [land - LINE_MS - PARRY_MS, land - LINE_MS]
 * LINE_MS is that whole line's delay (the two trips and the cadence), an
 * estimate: the phone measures no round trip (the worker's ping carries its
 * clock, not the trip).  An error in it slides the window; the flash is aimed
 * at the window's MIDDLE, so a line up to ~100 ms off either way still lands.
 *
 * THE FLASH.  Aimed so that BOTH kinds of player land inside:
 *   - one who reacts to it (about 180 to 250 ms): it starts REACT_MS before
 *     the window's middle, so their tap is the middle give or take 35 ms;
 *   - one who has learnt the rhythm: the window opens while the flash is at
 *     its brightest and closes ~140 ms after it fades: "tap as it fades".
 * A wind-up too short for that lead (a swarm's 350 ms) flashes the moment it
 * is heard; one heard too late for anyone to answer (MIN_LEAD_MS before the
 * window closes) does not flash at all.
 *
 * WHICH.  Several monsters at once: the soonest hit wins (the shield raised
 * for it is up for the next too).  A hit the raised shield would not FACE
 * (outside its +/- 60 degrees, server/src/data.js) gives NO flash: the flash
 * means "tap now and it is free", and from behind it is not.  A hit that can
 * never be parried (a thrown ball: hits.js `snowball`, `volley`, parry false)
 * gives none either.
 *
 * No imports: node tests it (server/test/block-cue.test.mjs).  The wiring is
 * src/ui/panels/blockFlash.js; the look, game.css `.bt-blockflash`.
 */

/* ONE TABLE.  PARRY_MS is the worker's (index.js PARRY_WINDOW_MS); the rest
   are the page's choices, played on the test box and an iPhone. */
export const BLOCK_CUE = Object.freeze({
  PARRY_MS: 250,      /* the worker's parry window (index.js PARRY_WINDOW_MS) */
  LINE_MS: 60,        /* the line: the wind-up's trip here, the tap's there, half a move's cadence (22 ms) */
  REACT_MS: 215,      /* a thumb answering a flash (180 to 250 ms) */
  FLASH_MS: 200,      /* how long the flash shows (its CSS animation is the same) */
  MIN_LEAD_MS: 120,   /* a flash that would start later than this before the window closes is not shown */
  ARC_DEG: 60,        /* the shield's half-arc (server/src/data.js, the block arc) */
});

/** The flash for one wind-up.  `seenAt` when this page heard of it, `land`
 *  its end (both this page's Date.now()).  { start, end, open, close, land }
 *  (the window this page's taps parry in is [open, close]), or null when it
 *  came too late to answer. */
export function cueWindow(seenAt, land, T) {
  const t = T || BLOCK_CUE;
  if (!Number.isFinite(land)) return null;
  const close = land - t.LINE_MS;
  const open = close - t.PARRY_MS;
  const mid = (open + close) / 2;
  let start = mid - t.REACT_MS;
  if (Number.isFinite(seenAt) && start < seenAt) start = seenAt;
  if (start > close - t.MIN_LEAD_MS) return null;
  return { start, end: start + t.FLASH_MS, open, close, land };
}

/** Whether a blow from `fromAngle` (radians, the attacker from the player)
 *  is inside the shield raised at `shieldAngle`. */
export function facesBlow(shieldAngle, fromAngle, T) {
  const t = T || BLOCK_CUE;
  if (!Number.isFinite(shieldAngle) || !Number.isFinite(fromAngle)) return false;
  let d = Math.abs(fromAngle - shieldAngle) % (2 * Math.PI);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return d <= (t.ARC_DEG * Math.PI) / 180 + 1e-9;
}

/** The one flash of `now`, from the wind-ups at this player
 *  ([{ key, seenAt, land, front, parry }]): the soonest still to land that
 *  is faced and can be parried.  { key, on, start, end, open, close, land },
 *  or null for none.  `on` while the flash shows. */
export function pickCue(threats, now, T) {
  if (!Array.isArray(threats)) return null;
  let best = null;
  for (let i = 0; i < threats.length; i++) {
    const w = threats[i];
    if (!w || w.front !== true || w.parry === false) continue;
    if (!(w.land > now)) continue;
    if (best && !(w.land < best.land)) continue;
    best = w;
  }
  if (!best) return null;
  const c = cueWindow(best.seenAt, best.land, T);
  if (!c) return null;
  return { key: best.key, on: now >= c.start && now < c.end, start: c.start, end: c.end, open: c.open, close: c.close, land: c.land };
}

/** Whether a flash may show at all: not with the shield already up, dead,
 *  in the guard break's cooldown (a raise is refused there), or with the
 *  Block button off the screen.  A parry costs no stamina (hits.js: the
 *  cost is skipped when parried), so an empty bar is no reason. */
export function cueAllowed(f) {
  if (!f) return false;
  return !!f.shown && !f.shieldUp && !f.dead && !f.cooling && !f.off;
}

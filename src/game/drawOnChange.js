/* ═══ v2.3.6720: A POLLED VIEW DRAWS AGAIN ONLY WHEN WHAT IT SHOWS HAS CHANGED (card PRT) ═══
 *
 * The game's state is not React's: it lives in one plain object the loop
 * writes (window._gameState), so a control that shows some of it has to LOOK
 * -- on a timer, or on every animation frame -- and tell React to draw it
 * again.  Looking is a few reads.  Drawing again is a render, a compare of
 * everything rendered and a commit: a task on the page's one thread each
 * time, and garbage for the collector.
 *
 * The Element Burst button looked on every animation frame and drew again
 * on every one, for the whole session, whether or not it was on screen: on a
 * character with no enchanted weapon it drew nothing, 60 times a second (120
 * on a fast screen).  Counted on the test box, 2026-11-26 (mp-phoneframe
 * BT_PF_REACT=1): one render of it a frame, standing still.
 *
 * THE RULE.  The view makes a KEY of everything it would draw (a short
 * string), and draws again only when the key is not the last one, or while
 * something on it moves by the clock (`moving`: a cooldown's arc), when every
 * look draws.  The first look always draws.
 *
 * v2.3.7191 (card PERF PR 12): `?drawgate=0`, THE RULE'S OFF-RAMP for one
 * phone: every look draws, as each view did before it was put behind the
 * rule.  v2.3.7182 put five more views behind it with no switch (the bottom
 * band, the top rail, Whirlwind and Shield Bash, Block, the Special), and
 * three of their keys left out things they draw (TRAPS section 346): a
 * stack's count, the Quests dot, the TEST MODE tag stood still.  The keys are
 * mended, but none of it has been seen on a phone, and a wrong key fails
 * nothing: the view just stops.  With this address a view that stands still
 * because of its key can be told at once from one that is right.
 *
 * One import, the switches' reader, which node reads too: node tests this
 * file (tools/guards/draw-on-change.test.mjs).
 */
import { sw } from './switches.js';

/** a view's own store */
export function drawStore() {
  return { key: undefined, draws: 0, looks: 0 };
}

/** One look.  True: draw again.  `key` everything the view would draw apart
 *  from what moves by the clock; `moving` true while that moves. */
export function drawNow(st, key, moving) {
  st.looks++;
  if (moving || key !== st.key || sw('drawgate')) {   /* v2.3.7191: `?drawgate=0` draws at every look (the header) */
    st.key = key;
    st.draws++;
    return true;
  }
  return false;
}

/* ═══ v2.3.7101: THE WORLD MAP OPENS IN A FRAME ON A PHONE (card OG part 39, job 2b) ═══
 *
 * The owner, 23:03 UTC 2026-12-02: *"Reduce the size of the expanded
 * minimap frame so it's less disorienting."*  The "expanded minimap" is the
 * world map (WorldMapOverlay.jsx WorldMap), the minimap's tap: it took the
 * whole screen (`position:fixed; inset:0`), the world gone behind it.
 *
 * On a phone it is now a FRAME in the middle of the play area above the
 * band: its height about four fifths of the area's shorter side, upright a
 * square, sideways a little wider than tall (a wide screen), never wider
 * than four fifths of the play column; the game still seen round it, dimmed
 * a little.  A tap outside it, or its ✕, closes it.  A computer keeps the
 * whole window (the key is sized for it: v2.3.3830).  `?mapframe=0` gives
 * the whole screen back on a phone too.
 *
 * Sizes come from the play column's KEPT sizes (playViewport.js playVw,
 * playVh: no layout read) and the band's own height, which game.css keeps
 * in --dash-h (the CSS does that subtraction, `frameCss`), never the window.
 *
 * No imports: node tests it (server/test/map-frame.test.mjs).
 */

export const MAP_FRAME = Object.freeze({
  SHARE: 0.8,      /* of the area's shorter side: the frame's height */
  WIDE: 1.35,      /* sideways, the frame's width over its height, at most */
  TOP: 44,         /* px kept clear at the top (the top bar) */
  MIN: 220,        /* px: never smaller than this a side (a tiny phone) */
  DIM: 'rgba(5,10,13,.38)',   /* the game round it, a little dimmed */
});

/** whether the frame is in force: a phone (no fine pointer), not thrown */
export function mapFrameOn(fine, thrown) {
  return fine !== true && thrown !== true;
}

/** The frame's place and size as CSS, from the play column's kept width
 *  `playW` and height `playH`: the backdrop is the area between the top bar
 *  and the band (game.css's --sheet-h / --dash-h: the band's own height, so
 *  no number of the band's is guessed here), the frame centred in it, its
 *  height SHARE of the area's height but never more than SHARE of the
 *  column's width (upright: four fifths of the shorter side, a square), its
 *  width from its shape (a square upright, up to WIDE sideways), never past
 *  SHARE of the column's width. */
export function frameCss(playW, playH) {
  const F = MAP_FRAME;
  const W = Math.max(0, +playW || 0), H = Math.max(0, +playH || 0);
  const wide = W > H;
  const cap = Math.max(F.MIN, Math.round(W * F.SHARE));
  return {
    wide,
    cap,
    backdrop: { position: 'fixed', left: 0, right: 0, top: 0, bottom: 'var(--sheet-h, var(--dash-h, 0px))', zIndex: 9200,
      background: F.DIM, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: F.TOP, paddingBottom: 6, boxSizing: 'border-box',
      touchAction: 'none' },
    frame: { position: 'relative', height: 'min(' + Math.round(F.SHARE * 100) + '%, ' + cap + 'px)', aspectRatio: wide ? String(F.WIDE) : '1 / 1',
      maxWidth: Math.min(cap, Math.round(W - 16)) + 'px', borderRadius: 14, overflow: 'hidden', background: '#0B161B',
      display: 'flex', flexDirection: 'column', boxShadow: '0 6px 28px rgba(0,0,0,.55)', border: '1px solid rgba(216,170,88,0.55)', touchAction: 'none' },
  };
}

/* ═══ v2.3.7101: THE TAP THAT BRINGS YOU BACK IS NOT A TAP ON THE MINIMAP (card OG part 39, job 2a) ═══
 * The owner: *"after rejoining the game the minimap is in expanded mode for
 * some reason."*  Played every way a phone rejoins (mp-minirejoin: back from
 * the background, the socket dropped, "You were away" and "I'm back", the
 * phone turned): the map never opened by itself.  It opened when the touch
 * that brought the bro back landed on the minimap: the page takes ANY touch
 * as "I'm back" (wsClient's come-back), and the same touch went on to the
 * minimap's open button, the full-screen map up as the world came back.  A
 * tap landing as a loading screen lifts is the same (TRAPS §247).
 * So the minimap's button opens the map only for a press that began while
 * the world was up and settled: connected, not loading, for SETTLE_MS.  A
 * key (M, a click with no press) is never held back. */
export const MINI_TAP = Object.freeze({ SETTLE_MS: 800 });

/** the world's "up since" stamp, carried on: 0 while it is not up (not
 *  connected, loading, not in the Wheel), else when it came up */
export function worldUpSince(prev, up, now) {
  if (!up) return 0;
  return prev > 0 ? prev : now;
}

/** a press on the minimap counts: the world up for SETTLE_MS when it began */
export function miniPressOk(upSince, now) {
  return upSince > 0 && now - upSince >= MINI_TAP.SETTLE_MS;
}

/* ═══ v2.3.7101: THE WORLD MAP'S DASHED LINES READ AS DASHES (card OG part 39, job 2c) ═══
 * The owner: *"improve the quest indicator lines on the minimap (they often
 * appear stretched or unnatural on the minimap canvas"*.  Photographed
 * (mp-questlines): the world map's quest line (and a pin's) was dashed
 * [9, 6] at 3 px with ROUND ends, and a round end adds half the width at
 * each end of every dash: 12 px of gold and 3 px of gap, a stretched,
 * nearly solid chain of pills over a dark rope.  It also began under your
 * own mark and ended in the middle of the star.  Now the round ends are
 * paid for out of the dash (`roundDash`: the dash shorter by the width, the
 * gap longer by it, so what shows is the pattern asked for), and the line
 * leaves a little clear of you and stops at the star's rim (`QUEST_LINE`),
 * as a pin's line already left you.  The minimap's own road (Pixi, solid,
 * its box square and scaled evenly) draws at its own pixels: unchanged. */
export const QUEST_LINE = Object.freeze({ DASH: Object.freeze([9, 6]), W: 3, CASE_W: 6, FROM: 8, TO: 10, MIN: 22 });

/** a dash pattern drawn with ROUND ends of width `w` that SHOWS `pattern`:
 *  every dash `w` shorter (never under 0.5), every gap `w` longer */
export function roundDash(pattern, w) {
  const p = Array.isArray(pattern) ? pattern : [];
  const x = Math.max(0, +w || 0);
  return p.map((v, i) => (i % 2 === 0 ? Math.max(0.5, v - x) : v + x));
}

/** the quest line's ends on the map: from FROM px clear of you (px, py) to
 *  TO px short of the star (qx, qy); null when the two are too close */
export function questLineEnds(px, py, qx, qy) {
  const Q = QUEST_LINE;
  const dx = qx - px, dy = qy - py, L = Math.hypot(dx, dy);
  if (!(L > Q.MIN)) return null;
  const ux = dx / L, uy = dy / L;
  return { x0: px + ux * Q.FROM, y0: py + uy * Q.FROM, x1: qx - ux * Q.TO, y1: qy - uy * Q.TO };
}

// The white player mark follows the Bro. A separate gold arrow on the
// road follows the exact bearing to the quest star, even at the map edge.
// Leave room for both markers and stay near the player on a long road.
export function questArrowPoints(px, py, qx, qy) {
  const dx = qx - px, dy = qy - py, length = Math.hypot(dx, dy);
  if (!(length >= 28) || !Number.isFinite(length)) return null;
  const ux = dx / length, uy = dy / length;
  const d = Math.min(36, length / 2 + 4);
  const tx = px + ux * d, ty = py + uy * d;
  const bx = tx - ux * 8, by = ty - uy * 8;
  return [
    tx, ty, bx - uy * 5, by + ux * 5,
    bx + ux * 2, by + uy * 2, bx + uy * 5, by - ux * 5,
  ];
}

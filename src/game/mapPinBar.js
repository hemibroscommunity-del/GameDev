/* ═══ v2.3.7400: THE WORLD MAP'S PIN HEADER AND ITS ZOOM RAIL (card PIN, card UIF's lane 6) ═══
 *
 * The menu review of 2026-12-15 (docs/design/ui-review-2026-12-15/, screens
 * 176 to 178; the owner, 2026-12-16: "I want you to begin building this
 * out"): on a sideways phone the world map's "Remove red" chip sat on its
 * "Zoom in" button, their boxes overlapping by 31 x 43 px -- two actions
 * with different results in one spot.  The chips stood at the top middle of
 * the MAP (v2.3.4045), the zoom column at its bottom right, and a sideways
 * frame's map is only about 173 px tall (314 x 232 the frame, v2.3.7101), so
 * the column's top reached the chips' row.  "Replace which pin?" was a card
 * over the map as well, over more of the controls.
 *
 * So, on every device (the review's "Give each action its own space"):
 *   - THE HEADER holds every pin change: one chip a pin up ("Remove pin" for
 *     one, "Remove blue" and "Remove red" for two), each a dot and its
 *     colour's word; nothing of the pins' sits on the map, so a drag of the
 *     map never starts on one and a removal never intercepts it;
 *   - replacing a pin (a tap on open ground with both up) turns the header's
 *     chips into Blue, Red and Cancel, and its second line into "Replace
 *     which pin?" (the ghost pin on the map says where);
 *   - THE RAIL: zoom in, zoom out and back to you, 46 px buttons in one
 *     column on the map's right edge, which nothing else uses;
 *   - where the header goes: beside the title when the header is wide
 *     enough for the title and the widest set of chips (INLINE_MIN), or on a
 *     sideways frame (which is widened to WIDE_MIN so it is: a row there
 *     would leave the map too short for the rail); else a row of its own
 *     under the title (an upright phone's 312 px frame).
 * `?pinbar=0`: the chips on the map and the replace card, as before.
 *
 * No imports: node tests it (server/test/map-pin-bar.test.mjs).
 */

export const PIN_BAR = Object.freeze({
  RAIL_BTN: 46,     /* px: a zoom button's side, the rail's width */
  RAIL_GAP: 8,      /* px between the rail's buttons */
  RAIL_EDGE: 8,     /* px from the map's right and bottom edges in the phone's frame */
  RAIL_EDGE_FULL: 12,   /* ...and on a computer's whole window (or ?mapframe=0) */
  RAIL_N: 3,        /* zoom in, zoom out, back to you */
  CHIP_H: 44,       /* px: every header button's height (the touch guide) */
  ROW_H: 50,        /* px the header grows by when its chips take a row of their own */
  INLINE_MIN: 452,  /* px of header that hold the title (~96), the widest set (two removals, ~262) and the ✕ */
  WIDE_MIN: 452,    /* px: a sideways frame is never narrower (it was 1.35 x its height: ~314 on an 844 x 390 phone) */
});

/** whether the header is in force: `?pinbar=0` throws it */
export function pinBarOn(thrown) {
  return thrown !== true;
}

/** What the header shows, from the pins up (colours, blue first) and
 *  whether a replace is being asked.  `kind` 'none' (no pin up: nothing),
 *  'remove' (a chip a pin) or 'replace' (Blue, Red, Cancel); each item a
 *  button: `act` remove | pick | cancel and its `color` (null for cancel).
 *  Each removal and pick names its own colour, in its words and its spoken
 *  label, so two never read alike (the words: src/data/say/worldMap.js). */
export function pinBarItems(up, replacing, slots) {
  const list = Array.isArray(up) ? up.filter((k) => typeof k === 'string' && k) : [];
  const all = Array.isArray(slots) && slots.length ? slots : ['blue', 'red'];
  if (replacing && list.length >= all.length) {
    return {
      kind: 'replace',
      items: all.map((k) => ({ act: 'pick', color: k })).concat([{ act: 'cancel', color: null }]),
    };
  }
  if (!list.length) return { kind: 'none', items: [] };
  return {
    kind: 'remove',
    items: list.map((k) => ({ act: 'remove', color: k })),
  };
}

/** Where the header's buttons go: 'inline' beside the title, or 'row'
 *  under it.  `headerW` the header's width in CSS px (the map's own box, as
 *  the draw loop keeps it; null before its first frame), `wide` a sideways
 *  frame (always inline: it is widened for it, and a row would leave its
 *  map too short for the rail). */
export function pinBarPlace(headerW, wide) {
  if (wide) return 'inline';
  return (+headerW || 0) >= PIN_BAR.INLINE_MIN ? 'inline' : 'row';
}

/** A sideways frame's least width in px, so its header holds the title and
 *  the chips in one row: WIDE_MIN, never past the frame's own cap (four
 *  fifths of the column) or the column less its margins.  null upright. */
export function frameMinW(wide, cap, playW) {
  if (!wide) return null;
  const lim = Math.min(+cap || Infinity, (+playW || Infinity) - 16);
  return Math.max(0, Math.round(Math.min(PIN_BAR.WIDE_MIN, lim)));
}

/** The rail's box in the map's own px (left, top, w, h), for a map `w` x `h`:
 *  the buttons stacked up from the bottom right corner. */
export function railBox(w, h, framed) {
  const B = PIN_BAR, e = framed ? B.RAIL_EDGE : B.RAIL_EDGE_FULL;
  const rh = B.RAIL_N * B.RAIL_BTN + (B.RAIL_N - 1) * B.RAIL_GAP;
  return { left: w - e - B.RAIL_BTN, top: h - e - rh, w: B.RAIL_BTN, h: rh };
}

/** whether the rail stands whole on a map `h` px tall (its top at least
 *  its edge below the map's top) */
export function railFits(h, framed) {
  const r = railBox(100, h, framed);
  return r.top >= (framed ? PIN_BAR.RAIL_EDGE : PIN_BAR.RAIL_EDGE_FULL);
}

/** The overlap of two boxes {left, top, w, h} (or {x, y, width, height}),
 *  in px: { w, h } (0 when apart).  The phone test and the suite measure
 *  every pin action against every zoom control with it. */
export function overlap(a, b) {
  const L = (r) => (r.left != null ? r.left : r.x), T = (r) => (r.top != null ? r.top : r.y);
  const W = (r) => (r.w != null ? r.w : r.width), H = (r) => (r.h != null ? r.h : r.height);
  const ow = Math.min(L(a) + W(a), L(b) + W(b)) - Math.max(L(a), L(b));
  const oh = Math.min(T(a) + H(a), T(b) + H(b)) - Math.max(T(a), T(b));
  return ow > 0 && oh > 0 ? { w: ow, h: oh } : { w: 0, h: 0 };
}

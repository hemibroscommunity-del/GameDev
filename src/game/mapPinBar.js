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
 *   - where the header's buttons go (pinBarPlace): beside the title on a
 *     header INLINE_MIN wide (a tablet's frame, a computer); IN THE TITLE'S
 *     PLACE on a sideways phone's frame; a row of their own under the title
 *     on an upright phone's 312 px frame.
 *
 * v2.3.7400 (the audit of the first draft, 2026-12-16):
 *   - upright, the row is kept whenever pins are on, "Tap the map to drop a
 *     pin" in it with no pin up: the first drop grew the header by its row,
 *     the map shrank 310 x 251 -> 310 x 201, zoomed out and moved, and the
 *     pin landed 30-35 px from the finger (mp-mappin red);
 *   - sideways the frame keeps its old width (the draft widened it to 452 px:
 *     68% of a 667 x 375 screen, and the owner asked for a SMALLER map in
 *     November, v2.3.7101); the buttons take the title's place instead, short
 *     (the dot and the colour's word), "Remove" or "Replace which pin?" as
 *     the row's label where it fits (sideShort);
 *   - after Blue, Red or Cancel the same spots become "Remove blue" and
 *     "Remove red": a quick second tap (a real double tap) removed a pin.  A
 *     removal is ignored for SETTLE_MS after the header changed (settled);
 *   - on a computer every ✕ with data-esc wears its "Esc" cap to its LEFT
 *     (game.css, v2.3.3813): it sat 14 px over the last chip ("Remove
 *     re[Esc]").  The chips keep CAP_ROOM clear of the ✕ there (capGap);
 *   - the rail's gap shrinks when its 46 px buttons would not stand whole on
 *     a short map (railGap: a 667 x 375 phone's map is ~161 px tall).
 * `?pinbar=0`: the chips on the map and the replace card, as before.
 *
 * No imports: node tests it (server/test/map-pin-bar.test.mjs).
 */

export const PIN_BAR = Object.freeze({
  RAIL_BTN: 46,     /* px: a zoom button's side, the rail's width */
  RAIL_GAP: 8,      /* px between the rail's buttons */
  RAIL_GAP_MIN: 2,  /* px: the least gap, on a map too short for RAIL_GAP */
  RAIL_EDGE: 8,     /* px from the map's right and bottom edges in the phone's frame */
  RAIL_EDGE_FULL: 12,   /* ...and on a computer's whole window (or ?mapframe=0) */
  RAIL_N: 3,        /* zoom in, zoom out, back to you */
  CHIP_H: 44,       /* px: every header button's height (the touch guide) */
  ROW_H: 50,        /* px the header grows by when its chips take a row of their own */
  INLINE_MIN: 452,  /* px of header that hold the title (~96), the widest set (two removals, ~262) and the ✕ */
  HEAD_GAP: 10,     /* px between the header's parts (its flex gap) */
  CAP_ROOM: 30,     /* px between the last chip and the ✕ where the ✕ wears its "Esc" cap (~26 px, 2 px off it) */
  SETTLE_MS: 450,   /* ms a removal is ignored after the header changed (a double tap is ~100 to 300 ms) */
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

/** Where the header's buttons go: 'title' in the title's place (a sideways
 *  phone's frame, its old width: the title steps aside while they show),
 *  'inline' beside the title (a header INLINE_MIN wide), or 'row' under it
 *  (an upright phone's 312 px frame).  `headerW` the header's width in CSS px
 *  (the map's own box, as the draw loop keeps it; null before its first
 *  frame), `wide` a sideways frame. */
export function pinBarPlace(headerW, wide) {
  if (wide) return 'title';
  return (+headerW || 0) >= PIN_BAR.INLINE_MIN ? 'inline' : 'row';
}

/** whether the header shows its row with no pin up (the drop hint in it):
 *  upright, so the first drop never changes the map's size (the map shrank
 *  and zoomed out under the finger) */
export function pinBarKeepsRow(place) {
  return place === 'row';
}

/** whether the buttons are short (the dot and the colour's word, "Remove" or
 *  "Replace which pin?" the row's label): in the title's place, where a
 *  sideways frame's ~221 to 237 px beside the ✕ hold "Blue Red Cancel" but
 *  not "Remove blue" and "Remove red" (~260) */
export function sideShort(place) {
  return place === 'title';
}

/** px between the last header button and the ✕: CAP_ROOM where the ✕ wears
 *  its "Esc" cap (a mouse: game.css's (pointer:fine)), else the header's own
 *  gap; a row of its own (upright) needs none */
export function capGap(fine, place) {
  return fine && place !== 'row' ? PIN_BAR.CAP_ROOM : PIN_BAR.HEAD_GAP;
}

/** whether a removal counts: not within SETTLE_MS of the header's last change
 *  (`changedAt`, the same clock as `now`; a pick, Cancel, a removal or a
 *  drop changes it).  After Blue, Red or Cancel the same spots read "Remove
 *  blue" and "Remove red": the second tap of a double tap is not a removal. */
export function settled(changedAt, now) {
  const a = +changedAt, n = +now;
  if (!Number.isFinite(a) || !Number.isFinite(n)) return true;
  return n - a >= PIN_BAR.SETTLE_MS || n < a;
}

const edgeOf = (framed) => (framed ? PIN_BAR.RAIL_EDGE : PIN_BAR.RAIL_EDGE_FULL);

/** The rail's box in the map's own px (left, top, w, h), for a map `w` x `h`:
 *  the buttons stacked up from the bottom right corner, `gap` apart
 *  (RAIL_GAP by default). */
export function railBox(w, h, framed, gap) {
  const B = PIN_BAR, e = edgeOf(framed), g = gap == null ? B.RAIL_GAP : gap;
  const rh = B.RAIL_N * B.RAIL_BTN + (B.RAIL_N - 1) * g;
  return { left: w - e - B.RAIL_BTN, top: h - e - rh, w: B.RAIL_BTN, h: rh };
}

/** whether the rail stands whole on a map `h` px tall (its top at least
 *  its edge below the map's top), at `gap` (RAIL_GAP by default) */
export function railFits(h, framed, gap) {
  const r = railBox(100, h, framed, gap);
  return r.top >= edgeOf(framed);
}

/** The rail's gap on a map `h` px tall: RAIL_GAP where it fits, else the
 *  widest that does, never under RAIL_GAP_MIN (the 46 px buttons stay 46);
 *  not yet measured (null): RAIL_GAP */
export function railGap(h, framed) {
  const B = PIN_BAR;
  if (h == null || !Number.isFinite(+h) || railFits(+h, framed)) return B.RAIL_GAP;
  const room = +h - 2 * edgeOf(framed) - B.RAIL_N * B.RAIL_BTN;
  return Math.max(B.RAIL_GAP_MIN, Math.min(B.RAIL_GAP, Math.floor(room / (B.RAIL_N - 1))));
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

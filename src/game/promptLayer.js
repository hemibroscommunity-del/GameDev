/* ═══ v2.3.7300: ONE LAYER FOR THE WORLD'S PROMPTS (card PRM PR 1; `?promptlayer=0` the old placing) ═══
 *
 * The menu review of 2026-12-15 (docs/design/ui-review-2026-12-15/, screens
 * 31, 149, 150, 151, 183, 188, 189; the owner, 2026-12-16: "I want you to
 * begin building this out"): the farm's button in town (Dig, Plant, Fill in,
 * "Dig: needs a shovel") stood at a fixed 24 px over the band, 24 px right
 * of the middle, wherever the controls were:
 *   - on a phone it lay across the controller's weapon wells, the weapons
 *     switched there (31, 149, 150: the no-shovel line 157 x 38 over all
 *     three);
 *   - on both computer layouts Plant crossed the last weapon cell by
 *     13 x 28 px (151);
 *   - and it stayed up over a player's card (183: Dig over Add friend by
 *     56 x 25 sideways), your own Inspect card (188) and a trade request's
 *     drawer (189: Decline over Dig in every view).
 * The review's one rule ("Keep prompts clear of active menus"): place a
 * prompt by the controls on screen now, and hide it while a card, a trade or
 * a window owns the tap.  Gemini's critique (fix 1): one layer, not seven
 * per-screen tweaks.
 *
 * WHERE.  Every box is in one frame: `x`/`r` px from the frame's left (the
 * controller's shell, which the weapon wells are placed in, or the computer's
 * window), `b`/`t` px over the band's top edge.  The boxes are the
 * controller's own geometry (game/padSkin.js padLayout, the pill's anchor
 * on a computer: computed, never measured: docs/specs/layout-reads.md) and
 * the prompt's size from its own ResizeObserver.  The prompt:
 *   1. stands GAP (6 px, the review's) over the centre well, centred on it
 *      (the weapon wells' middle one; on a computer the pill of three);
 *   2. stays inside the frame, EDGE px from each side;
 *   3. touches no control's box and neither thumb's lobe: where it would, it
 *      rises GAP over the highest box it meets, again until it meets none
 *      (a narrow phone's long row, "Plant Carrot" and "Fill in", goes over
 *      the whole controller rather than onto a lobe);
 *   4. never rises past `ceil` (half the play column: the bro stands in its
 *      middle); a prompt held there says so (`clear: false`).
 *
 * WHEN.  promptHidden: while a player's card (183, the band's inspect
 * included), your own Inspect card (188), a trade or duel request (189), a
 * building's window, the pet house or any other window is up, the prompt is
 * not drawn, so it cannot be pressed through them; when they close it comes
 * back as it was (it keeps reading the ground while hidden).  promptArmed: a
 * prompt back after a hide takes no press for REARM_MS, the release of the
 * tap that closed the drawer over it included (TRAPS §247's case from the
 * other side: the drawer's Decline closes on its click, so the next press
 * under the finger is the player's own, but a lift there is not).
 *
 * No imports: node tests it (server/test/prompt-layer.test.mjs).
 */

export const PROMPT = Object.freeze({
  GAP: 6,          /* px over the centre well, and between the prompt and any box it rises over */
  EDGE: 8,         /* px from the frame's sides */
  REARM_MS: 450,   /* a prompt back after a hide takes no press this long (a tap's click comes within ~300 ms; swallowTapClick keeps 700 for a lift far from the finger) */
  CEIL_SHARE: 0.5, /* of the play column's height: the prompt's top never higher */
});

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** A box from a well of the controller (padSkin.js padLayout: centre x, centre
 *  y over the band, side) in the frame's terms. */
export function wellBox(name, w) {
  if (!w || !w.box) return null;
  const half = w.box.size / 2;
  return { name, x: w.box.x - half, r: w.box.x + half, b: w.box.y - half, t: w.box.y + half };
}

/** The controls on screen as boxes, from the controller's layout (`pad`, as
 *  padSpot.js padNow returns it) or, with no controller (a computer, or
 *  `?padskin=0`), the weapon pill's anchor (`pill`: ShieldButton.jsx
 *  weaponPillAnchor: { w, h, left, bottomPx }, `left` null for centred) in a
 *  frame `frameW` wide.  `center` is the centre well's box (the review's
 *  "center well": the weapon switch in the middle). */
export function controlBoxes(pad, pill, frameW) {
  const boxes = [];
  let center = null;
  if (pad && pad.wells && pad.shell) {
    for (const n of Object.keys(pad.wells)) {
      const b = wellBox(n, pad.wells[n]);
      if (b) boxes.push(b);
      if (n === 'w2' || (n === 'w1' && !center)) center = b;
    }
    /* both thumbs' lobes, the shell's ends (the shell's height; its cuts are
       where the rail runs flat: padSkin.js PAD.CUT_L / CUT_R) */
    const h = num(pad.shell.h, 0), w = num(pad.shell.w, frameW);
    if (h > 0) {
      if (pad.tray) boxes.push({ name: 'tray', x: 0, r: w, b: 0, t: h });
      boxes.push({ name: 'lobeL', x: 0, r: num(pad.shell.cutL, 0), b: 0, t: h });
      boxes.push({ name: 'lobeR', x: w - num(pad.shell.cutR, 0), r: w, b: 0, t: h });
    }
  } else if (pill && pill.w > 0) {
    const x = pill.left != null ? pill.left : (frameW - pill.w) / 2;
    center = { name: 'pill', x, r: x + pill.w, b: num(pill.bottomPx, 0), t: num(pill.bottomPx, 0) + pill.h };
    boxes.push(center);
  }
  return { boxes, center };
}

const meets = (a, b, gap) => a.x < b.r + gap && b.x < a.r + gap && a.b < b.t + gap && b.b < a.t + gap;

/**
 * Where the prompt goes.  `frameW` the frame's width, `ceil` the highest its
 * top may stand (px over the band; Infinity for none), `center` and `boxes`
 * from controlBoxes, `size` the prompt's { w, h }.
 * Returns { left, bottom, clear, rose }: `left` px from the frame's left,
 * `bottom` px over the band, `clear` whether it meets no box, `rose` the
 * boxes it rose over (their names, for QA).
 * With no centre (nothing on screen to stand over) it stands GAP over the
 * band in the frame's middle.
 */
export function placePrompt({ frameW, ceil, center, boxes, size }) {
  const W = Math.max(0, num(frameW, 0));
  const w = Math.max(0, num(size && size.w, 0)), h = Math.max(0, num(size && size.h, 0));
  const top = num(ceil, Infinity);
  const cx = center ? (center.x + center.r) / 2 : W / 2;
  let left = cx - w / 2;
  left = Math.max(PROMPT.EDGE, Math.min(left, W - PROMPT.EDGE - w));
  if (W - 2 * PROMPT.EDGE < w) left = (W - w) / 2;   /* wider than the frame: centred, overhanging both sides alike */
  let bottom = (center ? center.t : 0) + PROMPT.GAP;
  const list = Array.isArray(boxes) ? boxes.filter(Boolean) : [];
  const rose = [];
  /* rise over what it meets, until it meets nothing (each round clears at
     least one box for good: it only goes up) */
  for (let k = 0; k <= list.length; k++) {
    const me = { x: left, r: left + w, b: bottom, t: bottom + h };
    const hit = list.filter((b) => meets(me, b, PROMPT.GAP));   /* GAP of air to every box, as over the centre well */
    if (!hit.length) break;
    const over = Math.max(...hit.map((b) => b.t)) + PROMPT.GAP;
    for (const b of hit) if (rose.indexOf(b.name) < 0) rose.push(b.name);
    if (over <= bottom) break;
    bottom = over;
  }
  if (bottom + h > top) bottom = Math.max(0, top - h);
  const me = { x: left, r: left + w, b: bottom, t: bottom + h };
  const clear = !list.some((b) => meets(me, b, 0));   /* held under `ceil`, it may lie on one: said, never hidden */
  return { left: Math.round(left), bottom: Math.round(bottom), clear, rose };
}

/** The highest a prompt's top may stand, px over the band: a share of the
 *  play column's height (the bro is drawn in its middle). */
export function promptCeil(playH) {
  const H = num(playH, 0);
  return H > 0 ? Math.round(H * PROMPT.CEIL_SHARE) : Infinity;
}

/**
 * Whether the world's prompts stand aside.  `st` is what the page knows:
 *   window      any window over the world (BroTown's _anyPanelOpen: the
 *               bag, a shop, chat, a quest, a request...)
 *   building    a building's window
 *   petHouse    the pet house
 *   card        a player shown (their card, the band's inspect, your own
 *               Inspect card: BroTown's inspectPlayer)
 *   inspectCard the Inspect card's own store open (inspectCardBus)
 *   trade       a trade, or a request to trade, open
 *   duel        a duel request open
 * `on` false (`?promptlayer=0`): the old rule, a building's window or the
 * pet house only.
 */
export function promptHidden(st, on) {
  const s = st && typeof st === 'object' ? st : {};
  if (on === false) return !!(s.building || s.petHouse);
  return !!(s.window || s.building || s.petHouse || s.card || s.inspectCard || s.trade || s.duel);
}

/** Whether a prompt back after a hide takes a press: `backAt` when it came
 *  back (0 if it was never hidden), `now` the clock. */
export function promptArmed(backAt, now) {
  if (!backAt) return true;
  return num(now, 0) - backAt >= PROMPT.REARM_MS;
}

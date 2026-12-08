/* ═══ v2.3.7180 (card PERF PR 1): RENDER HOT-PATH HELPERS ═══
 *
 * Small leaf helpers extracted so effectsRenderer.js and entityRenderer.js
 * stay under four-lines.test.mjs while eliminating:
 *   1. Unconditional PIXI.Text.style.fill assignments (PixiJS 8.17.1 marks
 *      Text dirty on every fill setter call -> Canvas 2D redraw + texImage2D);
 *   2. Spreading TextStyle instances instead of .clone() (TRAPS §254);
 *   3. Per-frame non-empty Graphics.clear() + re-tessellation on _gripHole
 *      and handMask in layers.player when inputs have not changed.
 */

/* v2.3.7191 (card PERF PR 12): item 1 above is not what the library does.
   Pixi 8.17.1's own setter returns at once on the value it already holds
   (TextStyle.mjs `set fill(value) { if (value === this._originalFill)
   return;`), and every caller here passes a colour's string, so the same
   fill set again never redrew a Text; what the key below saves is the
   call.  It is also a SECOND COPY of the fill: a label whose fill goes
   through here has no other writer of its fill or its style (a direct
   `t.style.fill = x`, or a new `t.style`, and the key says "same" for a
   colour the label no longer has: the grip hole's fault, further down). */
export function setTextFill(t, fill) {
  if (!t || t._btFillKey === fill) return;
  t._btFillKey = fill;
  t.style.fill = fill;
}

export function cloneTextStyle(base, fontSize, fill, fontWeight) {
  const s = base && typeof base.clone === 'function' ? base.clone() : { ...(base || {}) };
  if (fontSize != null) s.fontSize = fontSize;
  if (fill != null) s.fill = fill;
  if (fontWeight != null) s.fontWeight = fontWeight;
  return s;
}

/* ═══ v2.3.2925: THE HOLE IS THE FIST ═══
   Owner: "The hand is actually supposed to rest over the grip, not
   beneath it."  A circle cannot: small, it shows the fist's middle
   and the handle covers the rest; big, it shows the ground round
   the fist.  Where the fist's own pixels are measured for this
   frame (fistMasks.js, tools/art/fit-fist-anchors.mjs), the hole IS
   them -- skin and keyline, one sheet pixel per rect, placed from
   the anchor the blade is snapped to -- so the whole fist rests on
   the grip and nothing else is cut.  Anything unmeasured keeps the
   v2.3.2911 circle.
   (v2.3.7180 moved this drawing here from entityRenderer.js, behind a key:
   it is skipped while the hand, the frame and the size are the ones last
   drawn.  v2.3.7191: the note above, the one in the loop and the hand
   mask's below were dropped in that move; carried back word for word.) */
export function drawGripHoleCached(hole, gripX, gripY, fr, cell, mirror, bodyScale, r, forceCircle) {
  const key = forceCircle || !fr || !fr.length
    ? 'c|' + gripX + '|' + gripY + '|' + r
    : 'f|' + gripX + '|' + gripY + '|' + cell + '|' + (mirror ? 1 : 0) + '|' + bodyScale + '|' + fr.length + '|' + fr[0] + '|' + fr[fr.length - 1];
  if (hole._btGripKey === key && hole._btGripFr === fr) return;
  hole._btGripKey = key;
  hole._btGripFr = fr;
  hole.clear();
  if (!forceCircle && fr && fr.length) {
    const c = cell * bodyScale;
    for (let i = 0; i < fr.length; i += 2) {
      /* a mirrored facing flips the offset about the anchor (the
         pixel's left edge becomes its right) */
      const dx = mirror ? -(fr[i] + cell) : fr[i];
      hole.rect(gripX + dx * bodyScale, gripY + fr[i + 1] * bodyScale, c, c);
    }
    hole.fill({ color: 0xffffff });
  } else {
    hole.circle(gripX, gripY, r).fill({ color: 0xffffff });
  }
}

/* v2.3.7191 (card PERF PR 12): the hole has a SECOND writer.  clearGripHole
   (leaves/entity-combat.js) empties it every time the mask comes off: a
   swing, a raised shield, a turn away, a weapon swap.  The key above was
   left standing, so when the hole was wanted again with the same hand and
   frame (a bro who stands and fights: the stand pose is one frame a facing)
   the redraw was skipped and the weapon was masked by an EMPTY shape: the
   handle drawn over the fist from the second swing on, the picture the
   owner asked to be rid of in v2.3.2911 ("The hand is actually supposed to
   rest over the grip, not beneath it").  Whoever empties the hole says so
   here, and the next draw is a real one.  Suite: grip-hole. */
export function forgetGripHole(hole) {
  if (!hole) return;
  hole._btGripKey = null;
  hole._btGripFr = null;
}

/* v2.3.196: layered mask. Base is the original 10-px
   circle at the hand (handles all forward facings, no
   impalement of the bamboo blade). For E + jog only,
   ALSO draw a capsule from shoulder to hand so the upper
   arm covers the shield during the back-swing of the
   east run cycle. Capsule uses butt cap (perpendicular
   slice at hand) instead of round cap so it doesn't
   extend past the hand in the blade's direction --
   v2.3.195's round cap was bleeding into the blade base
   and the user saw the bamboo "impaling" the player on
   S / SE / E idle and run. With this rule, only E run
   gets the bigger arm coverage; everything else keeps
   the v2.3.185 hand-only coverage.
   (v2.3.7180: the circle is drawn again only when its place or size
   changed.  Nothing else writes this mask: entityRenderer.js only keeps it
   in its "do not hide" lists.) */
export function drawHandMaskCached(mask, x, y, r) {
  if (mask._btHmX === x && mask._btHmY === y && mask._btHmR === r) return;
  mask._btHmX = x;
  mask._btHmY = y;
  mask._btHmR = r;
  mask.clear();
  mask.circle(x, y, r);
  mask.fill({ color: 0xffffff });
}

export function syncVisibleGatherNodes(host, _allNodes, _near, _rpg, nodeShown) {
  const nodes = _allNodes.filter((n) => nodeShown(_rpg, n) && (!_near || _near(n)));
  const currentSet = host._renderedNodesNext || (host._renderedNodesNext = new Set());
  currentSet.clear();
  for (let i = 0; i < nodes.length; i++) currentSet.add(nodes[i]);
  const prevSet = host._renderedNodes || (host._renderedNodes = new Set());
  for (const oldNode of prevSet) {
    if (!currentSet.has(oldNode)) host._disposeNode(oldNode);
  }
  host._renderedNodes = currentSet;
  host._renderedNodesNext = prevSet;
  return nodes;
}


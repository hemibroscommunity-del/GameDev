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
      const dx = mirror ? -(fr[i] + cell) : fr[i];
      hole.rect(gripX + dx * bodyScale, gripY + fr[i + 1] * bodyScale, c, c);
    }
    hole.fill({ color: 0xffffff });
  } else {
    hole.circle(gripX, gripY, r).fill({ color: 0xffffff });
  }
}

export function drawHandMaskCached(mask, x, y, r) {
  if (mask._btHmX === x && mask._btHmY === y && mask._btHmR === r) return;
  mask._btHmX = x;
  mask._btHmY = y;
  mask._btHmR = r;
  mask.clear();
  mask.circle(x, y, r);
  mask.fill({ color: 0xffffff });
}

export function syncVisibleGatherNodes(host, allNodes, near, rpg, nodeShown) {
  const nodes = host._nodesBuf || (host._nodesBuf = []);
  nodes.length = 0;
  const currentSet = host._renderedNodesNext || (host._renderedNodesNext = new Set());
  currentSet.clear();
  for (let i = 0; i < allNodes.length; i++) {
    const n = allNodes[i];
    if ((!near || near(n)) && nodeShown(rpg, n)) { nodes.push(n); currentSet.add(n); }
  }
  const prevSet = host._renderedNodes || (host._renderedNodes = new Set());
  for (const oldNode of prevSet) {
    if (!currentSet.has(oldNode)) host._disposeNode(oldNode);
  }
  host._renderedNodes = currentSet;
  host._renderedNodesNext = prevSet;
  return nodes;
}


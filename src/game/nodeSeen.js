/* ═══ v2.3.7041: THE PINES ROUND BROTOWN ARE SEEN BY EVERYONE (card TRE part 2) ═══
 *
 * v2.3.1680 hid a resource until you hold its tool (the owner then: "it only
 * becomes visible after giving you the quest and equipment"): not drawn, not
 * solid (v2.3.3145), not marked, not a target.  Card TRE part 1 (v2.3.7040)
 * made every oak of the town and the commons a tier-1 pine one can cut -- so
 * a player with no axe (a new one, the judges) saw open grass where the oaks
 * had stood.  Asked "show these pines to everyone, and only let players with
 * an axe cut them", THE OWNER, about 13:58 UTC 2026-12-02: "Yes show pines".
 *
 * So, for a node and whether you hold its tool:
 *   seen    drawn (with its stump, growing back), and SOLID: a tree you see
 *           is a tree you walk round.  With the tool, every node; without
 *           it, only the commons' trees (the town's pines are in that list:
 *           tools/world/bake-wheel-spawns.mjs addNodeTrees).
 *   worked  a cut (the Attack button's tool picture, a chop started), a
 *           mark on the minimap, the World map's full glyph and a quest's
 *           road: still the tool's rule (hasGatherTool), read where it was.
 * THE OWNER changed two rows, about 14:05 UTC 2026-12-02: "It should still
 * show tree cut icon above tree as if you have axe but just make message pop
 * up saying you need the axe if you try."  So a seen pine also carries its
 * label (the axe's badge, nodeLabels.js, as for a player with the axe), and a
 * TAP on it is taken: it floats NEED_AXE_WORD over the pine and sends nothing
 * to the worker (BroTown.jsx _tapHarvestAtCss).
 * Every other land's resources keep v2.3.1680's rule whole.
 *
 * WHICH NODES.  The worker names a world node `wn-<area>-<k>`
 * (server/src/wheelzone.js); the commons' area is `commons`.  The page keeps
 * the id on S.gatherNodes (wsClient / nodeSync `local.id = n.id`).  No new
 * wire field.
 *
 * `?seenpines=0`: the old rule, the commons' pines hidden without an axe
 * (lifeSkills.js nodeShown reads it once).
 *
 * No imports, so node can test it (tools/guards/node-seen.test.mjs).
 */

/** The word a try at a seen pine with no axe floats over it (the owner's
 *  "you need the axe"; no tap named, so a computer reads the same). */
export const NEED_AXE_WORD = 'You need the axe';

/** The world's area whose trees everyone sees. */
export const SEEN_AREA = 'commons';
const SEEN_ID = /^wn-commons-\d+$/;

/** Is this one of the trees everyone sees (the town's and the commons')? */
export function seenByAll(node) {
  return !!(node && node.nodeType === 'tree' && typeof node.id === 'string' && SEEN_ID.test(node.id));
}

/** Is this node drawn and solid for a player?  `hasTool`: whether they hold
 *  its tool (lifeSkills.js hasGatherTool); `on`: false for `?seenpines=0`. */
export function nodeSeen(node, hasTool, on = true) {
  if (hasTool) return true;
  return on !== false && seenByAll(node);
}

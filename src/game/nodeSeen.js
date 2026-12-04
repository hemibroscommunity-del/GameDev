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
 * TAP on it is taken: tryWithoutTool floats "You need the axe"
 * (src/data/say/seenPines.js) over the pine and nothing is sent to the
 * worker (BroTown.jsx _tapHarvestAtCss); and the Attack button pressed
 * beside one does the same (pressWithoutTool), its face the weapon's.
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
 * No imports, so node can test it (server/test/node-seen.test.mjs).
 */

/** The world's area whose trees everyone sees. */
export const SEEN_AREA = 'commons';
const SEEN_ID = /^wn-commons-\d+$/;

/* ═══ v2.3.7042: ONLY FOR A WORKER THAT SAYS caps.townpines (card TRE part 4) ═══
 * The pines' kill switch is the worker's (server/src/wheelzone.js
 * _townPinesOn, `townpines: false`).  Thrown, or against a worker before it,
 * the cap is absent and this page keeps v2.3.1680's rule whole: no tree seen
 * by all, so a pine is drawn, solid and tried only with the axe, and no
 * "You need the axe".  Set at each state_sync (wsClient.js). */
let townPinesCap = false;
/** caps.townpines, at a state_sync */
export function setTownPinesCap(on) { townPinesCap = !!on; }

/** Is this one of the trees everyone sees (the town's and the commons')? */
export function seenByAll(node) {
  return !!(townPinesCap && node && node.nodeType === 'tree' && typeof node.id === 'string' && SEEN_ID.test(node.id));
}

/** Is this node drawn and solid for a player?  `hasTool`: whether they hold
 *  its tool (lifeSkills.js hasGatherTool); `on`: false for `?seenpines=0`. */
export function nodeSeen(node, hasTool, on = true) {
  if (hasTool) return true;
  return on !== false && seenByAll(node);
}

/** v2.3.7041: a TRY at a node (a tap on it in reach) by a player.  Taken --
 *  true, start nothing, send nothing -- when it is a pine everyone sees and
 *  `hasTool` is false: the word floats over it, once a second a pine
 *  (`deps.float`, game/tooFar.js tooFarWord, with `deps.text` its word; placed
 *  by `deps.place` tooFarPlace over `deps.box` nodeWorldBox).  Anything else,
 *  false: the try goes on as before (a campfire, a node with its tool). */
export function tryWithoutTool(S, node, hasTool, now, deps) {
  if (hasTool || !seenByAll(node) || !deps) return false;
  try {
    const at = deps.place(deps.box ? deps.box(S, node) : null, node);
    if (deps.float(S, 'tool:' + node.id, at.x, at.y, now, { push: deps.push, word: deps.text })
      && typeof window !== 'undefined' && window.__btProbe) {
      window.__btNeedTool = { kind: node.nodeType, id: node.id, at: now };   /* QA: mp-townpines */
    }
  } catch (e) { /* the word's own trouble: the try is still taken */ }
  return true;
}

/** v2.3.7041: ATTACK pressed beside a pine everyone sees, with no axe (the
 *  orchestrator's row: "a try is at least a tap on the pine", and the Attack
 *  button's try once OG part 32 was on main).  Under the harvest's own gate
 *  (`S._btnFree`: no lock held, no monster near -- BroTown's frame) and only
 *  when nothing else is the button's (no harvest running or offered): the
 *  nearest such pine in reach (`deps.reach`, nodeReachDist) floats the word
 *  (tryWithoutTool) and the press is taken -- no swing, nothing sent.
 *  `swipe.harvest` is set so the release is not read as a flick.  The
 *  button's FACE is unchanged: the weapon in hand's (game/gatherFace.js rows
 *  3 and 4).  True when it took the press. */
export function pressWithoutTool(S, swipe, deps) {
  if (!S || !deps || S._extraction || S._btnHarvest || S._btnFree !== true || !Array.isArray(S.gatherNodes)) return false;
  const now = deps.now || 0;
  let best = null, bd = Infinity;
  for (const n of S.gatherNodes) {
    if (!seenByAll(n) || n.alive === false || (n.respawnAt && now < n.respawnAt)) continue;
    if (deps.hasTool(S.rpg || null, n.nodeType)) continue;
    const d = deps.reach(S, n);
    if (d != null && d < bd) { bd = d; best = n; }
  }
  if (!best) return false;
  tryWithoutTool(S, best, false, now, deps);
  if (swipe) swipe.harvest = true;
  return true;
}

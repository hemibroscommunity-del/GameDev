# Card TRE part 2: the pines round BroTown are seen by everyone (v2.3.7041)

**The owner**, about 13:58 UTC 2026-12-02, to "show these pines to everyone,
and only let players with an axe cut them": *"Yes show pines"*.

Branch `claude/tre-seen`, stacked on `claude/tre-pines` (TRE part 1, #2508).
The gatekeeper's, one line with #2508.

## What changed (the page only; the worker is untouched)

- `src/game/nodeSeen.js` (new, no imports): the rule. A tree whose worker id is
  `wn-commons-<k>` is seen by everyone; every other node only with its tool.
- `src/data/lifeSkills.js` `nodeShown(rpg, node)`: its one reading for a bag,
  with `?seenpines=0` (the old rule) read once through the page's one reader.
- Read by: the renderer's filter (`effectsRenderer.js`, the one line) and the
  walk (`BroTown.jsx` `nodeBlockEllipse`, about line 844). The label
  (`nodeLabels.js`) now asks the tool itself, since the drawn list is no
  longer "you hold its tool".
- Unchanged, still the tool's rule: the tap scan (BroTown about 9660), the
  Attack button's nearest node (6090-6270, left to OG part 32), the minimap,
  the World map's faint glyph, a quest's road.
- `?seenpines` row in the switch table (`tools/guards/lib/switches.mjs`,
  `docs/SWITCHES.md`, the reader's forms).
- `docs/specs/wheel-resources.md`: the new section.

## Facts checked

1. The page keeps the worker's id on its node: `local.id = n.id` in both
   wsClient appliers and nodeSync. No networking change, no wire field.
2. The worker has no node collision of its own and refuses a cut without the
   axe (gathering.js `extraction_start`, `_strikeRefused 'no-tool'`). A tap on
   a pine without the axe never reaches it (the tap scan passes over it).
3. The commons' list in both bakes: 43 trees (37 oak pines and the grove),
   10 fishing spots, 6 veins. Only the trees are seen by all.
4. Preloading: the trees' pictures (`TREE_TEX`) load behind the loading
   screen for everyone, tool or not. No new art, no new load, no memory line.
5. Drawing: a pine enters the drawn list when it comes into view and stays;
   no structural change a frame. A pine without the axe builds no label (no
   Text made).

## Tests

- `tools/guards/node-seen.test.mjs` (new): the ids, the rule, both bakes, a
  bag, the wiring. Break proofs in its header.
- `mp-townpines`: a no-axe case first (a character from the worker's
  defaults): the town pine drawn with no label, no minimap mark, the walk
  stops at its trunk, a tap starts nothing. Then the old axe case. One run on
  this branch: 17 of 17 passed (153 s). Picture `townpines-noaxe.png`.
- `tools/qa/qa-node-collision.mjs` holds all three tools and its own `qa` id:
  untouched.

## Left

- The World map still draws every node, faint without its tool (v2.3.3057),
  as before: not changed here.
- A pine you stand behind fades (the see-through every tree has), as before.

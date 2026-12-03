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
- Read by: the renderer's filter (`effectsRenderer.js`, the one line), the
  walk (`BroTown.jsx` `nodeBlockEllipse`, about line 844) and the tap scan
  (`_harvestNodeAtCss`).
- THE OWNER CHANGED TWO ROWS (about 14:05 UTC, through the orchestrator): *"It
  should still show tree cut icon above tree as if you have axe but just make
  message pop up saying you need the axe if you try."* So the label
  (`nodeLabels.js`, untouched) shows over a seen pine, and `_tapHarvestAtCss`
  asks `nodeSeen.js` `tryWithoutTool` before any start: a seen pine with no
  axe floats "You need the axe" (`src/data/say/seenPines.js`) through
  `tooFarWord` (a `deps.word` added, `tooFar.js`) and takes the tap; nothing
  is sent. A campfire or a node with its tool goes on as before. Probe
  `__btNeedTool`. Folded into the existing `_S._extraction` line, so
  BroTown's statement lines (four-lines) do not move.
- The Attack button (after main was merged with OG part 32, #2511): its face
  is gatherFace.js's, unchanged (with no axe the pine is not `_nearNode`, so
  the face is the weapon in hand's: its rows 3 and 4). Its PRESS asks
  `nodeSeen.js` `pressWithoutTool` after the harvest's own branch: the
  nearest seen pine in reach, under the harvest's gate (`S._btnFree`: no
  lock, no monster near, folded into the `_btnHarvest` line so BroTown's
  lines hold), floats the word and takes the press; no swing, nothing sent.
- Unchanged, still the tool's rule: the minimap, the World map's faint
  glyph, a quest's road, a computer's E key (desktopControls.js reads
  `_nearNode`/`_proxNode`; a computer's CLICK on the pine says the word).
- `?seenpines` row in the switch table (`tools/guards/lib/switches.mjs`,
  `docs/SWITCHES.md`, the reader's forms).
- `docs/specs/wheel-resources.md`: the new section.

## Facts checked

1. The page keeps the worker's id on its node: `local.id = n.id` in both
   wsClient appliers and nodeSync. No networking change, no wire field.
2. The worker has no node collision of its own and refuses a cut without the
   axe (gathering.js `extraction_start`, `_strikeRefused 'no-tool'`). A tap on
   a pine without the axe never reaches it (the word, then return).
3. The commons' list in both bakes: 43 trees (37 oak pines and the grove),
   10 fishing spots, 6 veins. Only the trees are seen by all.
4. Preloading: the trees' pictures (`TREE_TEX`) load behind the loading
   screen for everyone, tool or not. No new art, no new load, no memory line.
5. Drawing: a pine enters the drawn list when it comes into view and stays;
   no structural change a frame. Its label is the one every resource has.

## Tests

- `server/test/node-seen.test.mjs` (new): the ids, the rule, both bakes, a
  bag, the wiring. Break proofs in its header.
- `mp-townpines`: a no-axe case first (a character from the worker's
  defaults): the town pine drawn with the axe's badge, no minimap mark, the
  walk stops at its trunk, a tap floats "You need the axe" and starts nothing.
  Attack pressed beside it says the same. Then the old axe case. Four runs
  (the first before the owner's change of rows): the last, after main's
  merge, 18 of 18 (146 s). `mp-gatherbtn` (OG part 32's button, whose
  `_btnHarvest` line this folds) 16 of 16. Pictures `townpines-noaxe.png`,
  `townpines-needaxe.png`.
- `tools/qa/qa-node-collision.mjs` holds all three tools and its own `qa` id:
  untouched.

## Left

- A computer's E key beside a pine with no axe does what it did (no word).

- The World map still draws every node, faint without its tool (v2.3.3057),
  as before: not changed here.
- A pine you stand behind fades (the see-through every tree has), as before.

## The PR's checks

- On #2523's first head (34864a5f) GitHub created no pull_request runs (Server
  CI, Client CI, Memory): a lost event, as LIT part 7's the same day. Only
  Cloudflare Pages ran. This notes line is the next head, for the runs.

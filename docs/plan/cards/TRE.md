# Card TRE: near BroTown a tree is a pine, and a pine can be cut (the owner's request, 2026-12-02)

**The owner's words, about 11:55 UTC 2026-12-02, whole:** *"The trees close
to Brotown can't be cut down and get confusing to replace oak tree props in
town with all pine trees"*

**The orchestrator's reading (told to the owner as chosen):** a player near
BroTown walks up to an oak, cannot cut it (it is scenery), and is confused,
because the trees one CAN cut there are pines. So EVERY OAK PROP in the town
and in the commons round it becomes a PINE A PLAYER CAN CUT: the tier-1 wood
node that wears `/sprites/trees/wood-pine.png`. Orchard trees, bushes and the
rest stay. No new art, no new sound.

**Purpose:** near BroTown, a tree is a pine and a pine can be cut: it blocks
as a node's trunk does, shows its stump when cut and grows back as every node
does.

**Tags:** 7040 to 7059, one a PR. This card is ONE PR, tag **7040**.
**Branch:** `claude/tre-pines`, a draft PR whose base is `claude/frm-plots`
(card FRM's PR 2, #2500: it re-baked both Wheels; this re-bakes them again).

## Its files

- `public/tools/world/core/placing.js`: an oak put down on the town's or the
  commons' ground is not drawn; its place (its footprint still reserved, so
  nothing else moves) goes out as a tree node's (`nodeTrees`).
- `tools/world/bake-wheel-spawns.mjs`: those places become tier-1 trees
  (`['t', x, y, 1]`) at the END of the commons' list (every node id that
  exists keeps its number); the clear-of-objects checks and the dig mask
  still see an oak there.
- Re-baked: `server/src/wheelspawns.js`, `wheelspawns1.js`, the placed
  objects of both Wheels (`bake-wheel-world.mjs`), the page's dig copy.
- `tools/world/test-world-core.mjs`: no oak in the town or the commons of
  either Wheel; the old grove is six pines.
- A phone test `tools/qa/mp/mp-townpines.mjs`: from the Town Hall to the
  nearest new pine, cut it, pine wood in the bag (upright, `world: 'wheel'`).
- `docs/specs/tier-trees.md`: the commons' oaks are pines now.

## Done when

No oak prop stands in the town or the commons of either Wheel (a test says
so, and that the grove is six pines); the phone test cuts one; `playable`,
`memory-budget`, the whole server suite and precheck green; one picture for
the owner, the town's edge before and after.

## The readings chosen

1. Pines INSIDE the town too, unless something there breaks (a tap on a
   townsperson, a door, the safe town's rules): checked first.
2. The PLACING gives the node its place (the oak's own spot); the bake reads
   it. The oak's footprint stays reserved, so nothing else is placed anew.
3. Every one (no ring) unless the worker or a phone cannot carry them.
4. The old grove of six stays a landmark, as six pines.
5. The `oak` kind stays in the catalog: other lands draw it.

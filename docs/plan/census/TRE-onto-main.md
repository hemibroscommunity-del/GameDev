# Card TRE part 3: the two pines PRs brought onto main (2026-12-03)

Started by the orchestrator (part 70) after sitting 81 could not read #2508 and
#2523: each conflicted with main (97d8bac6). Nothing here is merged into main.

## #2508 (TRE 1, `claude/tre-pines`), now based on `main`

- Merge commit 919b446d (origin/main into the branch; no rebase, no force).
- Conflicts:
  - `tools/dev/tag-blocks.json`: main's blocks and `nextBlock` 7140, plus
    TRE's own 7040-7059 as it was.
  - `public/tools/world/core/placed.js`, `tools/guards/lib/wheelBakesSeen.mjs`:
    not resolved by hand. Both Wheels re-baked (`bake-wheel-spawns.mjs`,
    `bake-wheel-world.mjs`), then `wheel-bakes.test.mjs --write`.
- What the bake changed: only placed.js's `plan` and `v` (both Wheels) and the
  guard's `inputs` (e5f719f2). The spawns tables, the dig masks and both
  `objects.bin` came out byte for byte the branch's own (main's #2538 changed
  only grounds' wording).
- test-world-core `--check`: 572 passed, 3 failed. On main's own tree: 568
  passed, the SAME 3 failed (the held attack's gate, the minimap's frame, the
  Gem Works' tabs). None is ours.
- Base re-targeted from `claude/frm-plots` (merged) to `main`.

## #2523 (TRE 2, `claude/tre-seen`), on `claude/tre-pines`

- Merge commit 4c8fd6d7 (tre-pines into it).
- Conflicts: `docs/SYSTEMS.md` and `tools/guards/lib/systems.mjs` (the life
  skills' file list: main's fishCard, fishCatchShow and this branch's nodeSeen,
  all kept); `wheelBakesSeen.mjs` takes tre-pines' re-bake. This branch
  changes no plan, placing or bake input: no second re-bake
  (`wheel-bakes.test` passes).
- After the merge BroTown.jsx counted 6918 statements, its four-lines line
  6916 (main 6915 + this branch's 3). Brought to 6916 without a change of
  behaviour:
  - nodeSeen.js's `tryWithoutTool`, `pressWithoutTool` come through
    `@/data/index.js` (re-exported by lifeSkills.js): an import line fewer
    (the branch's own way for NEED_AXE_TEXT, 0b1447ae);
  - the Attack press's no-axe check is folded with `bSwipe.harvest = false`,
    so it is asked just before the harvest's branch, not just after. The two
    never both take a press (pressWithoutTool refuses whenever
    `S._btnHarvest` is set, and that branch needs it). node-seen 6c1/6c2
    follow.

## The E key (TRE 2's one thing left)

- `desktopControls.js`: E with nothing in the interact chain asks the same
  `pressWithoutTool` (its gate, its word, once a second a pine) before the
  townsperson's "Click ... to talk". BroTown hands it `nodeReach` and
  `nodeBox` (two properties in the existing deps object: no statement).
- node-seen 6h (break proofs i, j tried by hand); mp-townpines: E pressed
  beside the lone town pine with no axe floats the word, no chop.

## Checks run here

- precheck on each head; `cd server && npm test` on the top; `npm run build`;
  `mp-townpines` (BT_QA_QUERY=thawjudge=0): 19 of 19, 202 s.

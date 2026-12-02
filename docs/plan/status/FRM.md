card: FRM
branch: claude/frm-mask
prs: PR 1 (tag 7001, draft)
state: working

Done:
- PR 1 (tag 7001, `claude/frm-mask`): the DIG MASK, baked into both Wheels' tables (`WHEEL_DIG` in server/src/wheelspawns.js, wheelspawns1.js) and the page's copy (new src/data/wheelDig.js), by tools/world/bake-wheel-spawns.mjs (`DIG_RULES`, `DIG_KEEP_CLEAR`, the four rules `digInsideSafe`, `digGroundOk`, `digClearOfObjects`, `digClearOfSpots`; `--shot` writes docs/shots/farm-anywhere-dig-mask.png). Nothing reads it yet. Re-bake: its merge deploys the worker (gatekeeper).
  - The grid: 46 x 53 cells of 128 x 112 game px, 305 bytes of bits a Wheel. 136 plots on the live Wheel, 154 on the short one: a thing you walk through (the flowers) is dug over (the orchestrator's 'build C', its condition keeping everything that blocks walking).
  - Suites: test-world-core "the dig mask" (A ground, B the safe edge, C things placed, D doors and spots, E the census of named places, F each kind refused and open grass allowed, G each rule alone) on both Wheels; mirror-audit (the two copies, bit for bit); the fast guard wheel-bakes fingerprints the mask's inputs and each table's WHEEL_DIG text.

Next:
- PR 1's checks; its READY to the orchestrator.

Found:
- The town's packed-earth yards are its building plots' ground (layout.js `lot`): allowed in the town only; a building's WHOLE picture is kept clear (no plot behind a roof).
- The live Wheel's hub holds the Snake Bridge too (the census caught it): on DIG_KEEP_CLEAR.
- `eventplace.js` (the spec's "event places") places events, not ground: no place to keep clear.
- The safe edge (rule 1) refuses nothing today that the ground rule does not: test G holds it alone.

Needs (the owner's, through the orchestrator):
- Plots, live / short: A) the spec 92 / 99; B) flowers dug over 136 / 154 (BUILT); C) stones, bushes, stumps too 238 / 258 (PR 4 would also lift their walk-block under a plot).
- PR 4 (7004) gained a line: the flowers under a plot hidden while it stands, back on 'Fill in'.

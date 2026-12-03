# Card MAT: materials, one table for how things behave

Tags: 7140 to 7159 (`tools/dev/tag-blocks.json`), one a PR. Written by the builder of PR 1 (v2.3.7140), 2026-12-03, from the orchestrator's prompt (part 71) and the brief, `docs/ART-REMAKE-PLAN.md` part 12 (the deliberation session, PR #2568).

The owner, 2026-12-03, about 18:12 UTC: *"Instead of piecemeal fixes like "make the afro bounce" I'm thinking larger like game engine behavior. If things were identified by material like "hair" etc it would be easier to just make a rule about how they should animate automatically or under certain conditions"*; at 18:18, asked "shall the game get a materials table, proven first on hair, cloth and leaf?": *"Build"*.

PURPOSE: every picture drawn in the world has ONE matter from a short list (hair, cloth, leaf, metal, fire, skin, solid); one table says, for each, how it moves, how it takes the light and whether it takes the player's colour. In the code it is MATTER (`src/game/matterTable.js`): "material" already means the colour families inside one piece (`traitMaterials.js`).

## The PRs, in order, all on screen only (the fast lane's)

1. **7140**: the table, the tags taken from each category (a world object's from its id: "nature" holds trees AND rocks), and CLOTH: the cape's swing moved out of `entityRenderer.js _placeCape` into the table's cloth rule (`clothSwing`), its one writer, pinned equal to what it drew (`matter-table.test` §3: 1,120 cases, every facing, mirrored, pose and QA bench). No pixel changes, so no switch. Phone proof: `mp-matter` (the cape's tilt off the sprite). Notes: `docs/plan/census/MAT-materials.md`.
2. **7141**: HAIR. **Built** (notes: `docs/plan/census/MAT-materials.md`, PR 2): the afro's bounce (a spring on the crown: lag, overshoot, squash on landing; running, landing, being hit), the strength number in a piece's own note (the afro about 1.5), a slider on a tool page. Built behind `?materials=1`, off by default; the owner tried it on the preview (2026-12-03 ~22:20: *"Hair bounce 1 looks good"*), so it lands ON by default with `?materials=0` the off-ramp, the afro's strength 1. Hair under a hat does not bounce on its own (D6); the one-picture crowd stays still (D4). The ghost audit's sample for hair.
3. **7142**: LEAF. **Built** (notes: `docs/plan/census/MAT-materials.md`, PR 3): the trees' sway read through the table (`worldLife.js gustAt`); the tufts and the meadow's wind when ART part 7's trial lands (`claude/art-paintedground`).
4. **7143**: METAL and FIRE. **Built** (notes: `docs/plan/census/MAT-materials.md`, PR 4): as rows over what exists (the shine `sheenBatch.js`, the glow `litShape.js HOT_ART`): the table the one place that says so, nothing drawn differently.

## The laws (part 12e, in short)

A piece's matter and strength read once when placed, never per frame (D5); a rule moves, scales or tilts a sprite, never visible, zIndex, a texture or a mask (D3); no memory, `mp-membudget` unchanged; no server, no wire; `mp-phoneframe` no slower by more than 1 ms once anything moves newly.

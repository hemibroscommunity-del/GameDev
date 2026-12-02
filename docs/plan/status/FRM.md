card: FRM
branch: claude/frm-seeplots (PR 4, stacked on claude/frm-plots)
prs: PR 1 #2492 (merged), PR 2 (tag 7002, ready), PR 4 (tag 7004, draft, base claude/frm-plots)
state: ready

Done:
- PR 1 (7001, #2492, merged 10:21 UTC 2026-12-02): the dig mask, baked (`WHEEL_DIG` in both Wheels' tables, the page's copy src/data/wheelDig.js); 136 plots live, 154 short.
- PR 2 (7002, `claude/frm-plots`): the town's plots on the worker. New server/src/farmspots.js (the mask's own reader `digOpen`, the sixteen `farmhub:<long>:<n>` sectors read once a room's life, the town's checks, the commit, `farm_look` -> `farm_spots`, the tell to the others in sight, the restart, the dev ripen); farm.js resolves its targets first into slots and runs ONE op code for beds and cells (+ `fill`); the cap `farmspots: 1` on its own line (join.js, CAP_GATES), the kill switch `farmspots`, test mode's reach, the wire rows, the registry row and marks, cost-guard §25, new server/test/farmspots.test.mjs.
  - The gatekeeper's sitting-79 job (writer and `digBit` flipped together) is closed in farmspots.test §1: the worker's own reader against `digBit` on every cell, and through neither, every open cell inside the safe edge and 192 px clear of the arrival, the commons' spots and the dungeon mouths. Re-baked flipped: red on both.

  - Checks on the head: precheck green (every server suite), build green, questline 187/187, bot-lab and cost-audit clean; the nine card plants and the flipped bake each red.
- PR 4 (7004, `claude/frm-seeplots`, base `claude/frm-plots`): the page sees the town's plots. farmBus.town (the copy: farm_look's whole town, the worker's changes, your own from farm_state's spots), new src/game/townPlots.js (pure; tools/guards/town-plots.test.mjs against the worker's reader on both Wheels), new src/rendering/townPlots.js (soil and crop, words over yours only, one stage timer, rebuilt on a change or a 160 px move), the flowers under a plot undrawn (wheelObjects.js setWheelUnderPlots); pictures behind the login screen as colour numbers (+1.4 MB in the buffers line, no line raised); farm_spots in wsClient's farm_state case (farmBus.take: four-lines), farm_look a door row, `farmspots` a COUNT (caps-census) and off caps-audit's allowlist. mp-farmanywhere part 1 14/14; playable 187/187, idlecensus 15/15, membudget all but heap (main itself reads 42.6 over 42.5 on this box).

Next:
- PR 2 waits for the gatekeeper (deploys the worker), PR 4 after it. PR 3 (7003) another session's; PR 5 (7005) works a plot (mp-farmanywhere part 2).

Found:
- `farm_spots`' wire row names processGameEvent until PR 4 gives it its direct case (wire-table §5 holds an `at` to the switch that takes it; the page's default sends it there today, with no case).
- CAP_GATES lives in src/ui/panels/DevPanel.jsx (the card names tools/guards/lib/capGates.mjs, which reads it): one line added there.
- server/src/index.js needed the router's `farm_look` case and the mixin (not on the card's list; three lines).
- PR 4: docs/plan/census/caps.md not re-written (its generator needs the whole git history; caps-census.mjs COUNTS has farmspots, its guard green).

Needs (the owner's, through the orchestrator):
- Plots, live / short: A) the spec 92 / 99; B) flowers dug over 136 / 154 (BUILT); C) stones, bushes, stumps too 238 / 258.

card: FRM
branch: claude/frm-work (PR 5, #2526, base claude/frm-seeplots)
prs: PR 1 #2492 (merged), PR 2 #2500 (merged), PR 3 #2505 (merged), PR 4 #2510 (tag 7004, base main since FRM part 8), PR 5 #2526 (tag 7005, stacked on #2510)
state: ready

Done:
- PR 1 (7001, #2492, merged 10:21 UTC 2026-12-02): the dig mask, baked (`WHEEL_DIG` in both Wheels' tables, the page's copy src/data/wheelDig.js); 136 plots live, 154 short.
- PR 2 (7002, `claude/frm-plots`): the town's plots on the worker. New server/src/farmspots.js (the mask's own reader `digOpen`, the sixteen `farmhub:<long>:<n>` sectors read once a room's life, the town's checks, the commit, `farm_look` -> `farm_spots`, the tell to the others in sight, the restart, the dev ripen); farm.js resolves its targets first into slots and runs ONE op code for beds and cells (+ `fill`); the cap `farmspots: 1` on its own line (join.js, CAP_GATES), the kill switch `farmspots`, test mode's reach, the wire rows, the registry row and marks, cost-guard §25, new server/test/farmspots.test.mjs.
  - The gatekeeper's sitting-79 job (writer and `digBit` flipped together) is closed in farmspots.test §1: the worker's own reader against `digBit` on every cell, and through neither, every open cell inside the safe edge and 192 px clear of the arrival, the commons' spots and the dungeon mouths. Re-baked flipped: red on both.

  - Checks on the head: precheck green (every server suite), build green, questline 187/187, bot-lab and cost-audit clean; the nine card plants and the flipped bake each red.
- PR 4 (7004, `claude/frm-seeplots`, base `claude/frm-plots`): the page sees the town's plots. farmBus.town (the copy: farm_look's whole town, the worker's changes, your own from farm_state's spots), new src/game/townPlots.js (pure; tools/guards/town-plots.test.mjs against the worker's reader on both Wheels), new src/rendering/townPlots.js (soil and crop, words over yours only, one stage timer, rebuilt on a change or a 160 px move), the flowers under a plot undrawn (wheelObjects.js setWheelUnderPlots); pictures behind the login screen as colour numbers (+1.4 MB in the buffers line, no line raised); farm_spots in wsClient's farm_state case (farmBus.take: four-lines), farm_look a door row, `farmspots` a COUNT (caps-census) and off caps-audit's allowlist. mp-farmanywhere part 1 14/14; playable 187/187, idlecensus 15/15, membudget all but heap (main itself reads 42.6 over 42.5 on this box).

- PR 3 (7003, `claude/frm-shovel`, base `claude/frm-plots`): the shovel. farm.js sells `farming_shovel` at the Feed & Seed (`FARM.SHOVEL_PRICE` 20, one whatever `count` asks, `have` with one in the bag, `off` with `farmspots: false`; the farm_buy gold and bag roads, no new road); data.js farm_1 grants one on accept (`max: 1`); gathering.js `_keptThroughDeath` keeps it; `caps.farmspots` 2 (farmspots.js `_farmSpotsCap`; join.js's line unchanged, TRAPS §316); the mirror (src/data/farmCrops.js: SHOVEL, SHOVEL_PRICE, SPOTS_FREE, SPOTS_MAX, SPOT_REACH) and mirror-audit; shop.test (Diego will not buy it); farmspots.test §13; the spec §6 "as built".
  - Plants, each red: the shovel in FARM_SHOP_BASE (shop); count honoured past 1; the grant without max:1; `have` skipped; not kept through death; the sale not killed; the cap left at 1 (farmspots). Survivor: the `ps.inventory &&` guard in the `have` check (every joined character has a bag; kept as the farm's own defence).
- PR 5 (7005, `claude/frm-work`, base `claude/frm-seeplots`, claude/frm-shovel merged in): working a plot. New src/game/townWork.js (the aimed cell a half cell in front of your boots, S._nearPlot from townPlots.js plotChoice, the step at the plot's back in the farm's moves, farm_act with `spots` through farmBus.actTown; the tap on your plot), src/game/farmTools.js (where the farmer's moves are wanted and drawn), farmTrip.js holdTownTools (the farm veil, "Getting your tools...", the first town step; freed off the safe ground; `?farmtools=login`); the farm's button with the town's step and Fill in (FarmBedPrompt.jsx, `data-key="E"`), the stick and E (desktopControls), the dig square (rendering/townPlots.js, one Graphics), "Your plot (k of 6)"; the refusals' sentences; the Feed & Seed's shovel row; the shovel's bag picture; farm_1's gives and words. Mended PR 4's page dropping a `rough` (harvested) plot. Notes: docs/plan/census/FRM-6.md.

Next:
- STOPPED 04:40 UTC 12-04 (the owner: usage limit). PR 7011 `?farmearly=1` is #2624 (draft, `claude/frm-early`, head 4e3c8050; precheck green, mp-farmearly 7/7, heldsweep dig 0 over, CI not yet read). Next on resume: read its four checks, then READY to the orchestrator; then sitting 85's farmspots.test set() pin with the next server PR.
- PR 4 (#2510) and PR 5 (#2526, stacked on it) wait for the gatekeeper; #2510's merge deploys the worker. FRM part 8 merged main into both (docs/plan/census/FRM-onto-main.md on claude/frm-work).

Found:
- (7003) The client's quest table (src/data/gameSystems.js farm_1) does not list the shovel among what Farmer Bro hands you (display only; not this PR's files): the page's PR. DONE in PR 5.
- (7005) PR 4's page dropped a harvested town plot (`rough`: its PLOT_STATES held tilled and planted) and its town-plots.test 3b pinned that; mended in PR 5 (3b now forges `grass`).
- `farm_spots`' wire row names processGameEvent until PR 4 gives it its direct case (wire-table §5 holds an `at` to the switch that takes it; the page's default sends it there today, with no case).
- CAP_GATES lives in src/ui/panels/DevPanel.jsx (the card names tools/guards/lib/capGates.mjs, which reads it): one line added there.
- server/src/index.js needed the router's `farm_look` case and the mixin (not on the card's list; three lines).
- PR 4: docs/plan/census/caps.md not re-written (its generator needs the whole git history; caps-census.mjs COUNTS has farmspots, its guard green).

Needs (the owner's, through the orchestrator):
- Plots, live / short: A) the spec 92 / 99; B) flowers dug over 136 / 154 (BUILT); C) stones, bushes, stumps too 238 / 258.

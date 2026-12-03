card: FRM
branch: claude/frm-shovel (stacked on claude/frm-plots)
prs: PR 1 #2492 (merged), PR 2 #2500 (tag 7002, ready), PR 3 (tag 7003, ready)
state: ready

Done:
- PR 1 (7001, #2492, merged 10:21 UTC 2026-12-02): the dig mask, baked (`WHEEL_DIG` in both Wheels' tables, the page's copy src/data/wheelDig.js); 136 plots live, 154 short.
- PR 2 (7002, `claude/frm-plots`): the town's plots on the worker. New server/src/farmspots.js (the mask's own reader `digOpen`, the sixteen `farmhub:<long>:<n>` sectors read once a room's life, the town's checks, the commit, `farm_look` -> `farm_spots`, the tell to the others in sight, the restart, the dev ripen); farm.js resolves its targets first into slots and runs ONE op code for beds and cells (+ `fill`); the cap `farmspots: 1` on its own line (join.js, CAP_GATES), the kill switch `farmspots`, test mode's reach, the wire rows, the registry row and marks, cost-guard §25, new server/test/farmspots.test.mjs.
  - The gatekeeper's sitting-79 job (writer and `digBit` flipped together) is closed in farmspots.test §1: the worker's own reader against `digBit` on every cell, and through neither, every open cell inside the safe edge and 192 px clear of the arrival, the commons' spots and the dungeon mouths. Re-baked flipped: red on both.

  - Checks on the head: precheck green (every server suite), build green, questline 187/187, bot-lab and cost-audit clean; the nine card plants and the flipped bake each red.

- PR 3 (7003, `claude/frm-shovel`, base `claude/frm-plots`): the shovel. farm.js sells `farming_shovel` at the Feed & Seed (`FARM.SHOVEL_PRICE` 20, one whatever `count` asks, `have` with one in the bag, `off` with `farmspots: false`; the farm_buy gold and bag roads, no new road); data.js farm_1 grants one on accept (`max: 1`); gathering.js `_keptThroughDeath` keeps it; `caps.farmspots` 2 (farmspots.js `_farmSpotsCap`; join.js's line unchanged, TRAPS §316); the mirror (src/data/farmCrops.js: SHOVEL, SHOVEL_PRICE, SPOTS_FREE, SPOTS_MAX, SPOT_REACH) and mirror-audit; shop.test (Diego will not buy it); farmspots.test §13; the spec §6 "as built".
  - Plants, each red: the shovel in FARM_SHOP_BASE (shop); count honoured past 1; the grant without max:1; `have` skipped; not kept through death; the sale not killed; the cap left at 1 (farmspots). Survivor: the `ps.inventory &&` guard in the `have` check (every joined character has a bag; kept as the farm's own defence).

Next:
- PRs 2 and 3 wait for the gatekeeper (each deploys the worker; 3 is stacked on 2). 7004 (the page) runs in another session.

Found:
- (7003) The client's quest table (src/data/gameSystems.js farm_1) does not list the shovel among what Farmer Bro hands you (display only; not this PR's files): the page's PR.
- `farm_spots`' wire row names processGameEvent until PR 4 gives it its direct case (wire-table §5 holds an `at` to the switch that takes it; the page's default sends it there today, with no case).
- CAP_GATES lives in src/ui/panels/DevPanel.jsx (the card names tools/guards/lib/capGates.mjs, which reads it): one line added there.
- server/src/index.js needed the router's `farm_look` case and the mixin (not on the card's list; three lines).

Needs (the owner's, through the orchestrator):
- Plots, live / short: A) the spec 92 / 99; B) flowers dug over 136 / 154 (BUILT); C) stones, bushes, stumps too 238 / 258.

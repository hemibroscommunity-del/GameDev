card: FRM
branch: claude/frm-plots
prs: PR 1 #2492 (merged), PR 2 (tag 7002, working)
state: working

Done:
- PR 1 (7001, #2492, merged 10:21 UTC 2026-12-02): the dig mask, baked (`WHEEL_DIG` in both Wheels' tables, the page's copy src/data/wheelDig.js); 136 plots live, 154 short.
- PR 2 (7002, `claude/frm-plots`): the town's plots on the worker. New server/src/farmspots.js (the mask's own reader `digOpen`, the sixteen `farmhub:<long>:<n>` sectors read once a room's life, the town's checks, the commit, `farm_look` -> `farm_spots`, the tell to the others in sight, the restart, the dev ripen); farm.js resolves its targets first into slots and runs ONE op code for beds and cells (+ `fill`); the cap `farmspots: 1` on its own line (join.js, CAP_GATES), the kill switch `farmspots`, test mode's reach, the wire rows, the registry row and marks, cost-guard §25, new server/test/farmspots.test.mjs.
  - The gatekeeper's sitting-79 job (writer and `digBit` flipped together) is closed in farmspots.test §1: the worker's own reader against `digBit` on every cell, and through neither, every open cell inside the safe edge and 192 px clear of the arrival, the commons' spots and the dungeon mouths. Re-baked flipped: red on both.

Next:
- PR 2's checks; its READY to the orchestrator. Then stop (PR 3 is another session's).

Found:
- `farm_spots`' wire row names processGameEvent until PR 4 gives it its direct case (wire-table §5 holds an `at` to the switch that takes it; the page's default sends it there today, with no case).
- CAP_GATES lives in src/ui/panels/DevPanel.jsx (the card names tools/guards/lib/capGates.mjs, which reads it): one line added there.
- server/src/index.js needed the router's `farm_look` case and the mixin (not on the card's list; three lines).

Needs (the owner's, through the orchestrator):
- Plots, live / short: A) the spec 92 / 99; B) flowers dug over 136 / 154 (BUILT); C) stones, bushes, stumps too 238 / 258.

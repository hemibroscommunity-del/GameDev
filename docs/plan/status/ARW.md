card: ARW
branch: claude/arw-worker (PR 1 #2644, tag 7200, head ff0949e76); claude/arw-page (PR 2 #2646, tag 7201, from PR 1's head)
prs: PR 1 #2644 and PR 2 #2646 HELD by gatekeeper sitting 87 (four mends below); part 2 handed over past 250,000 tokens
state: working

Done (parts 1 and 2):
- PR 1 (`server/src/arrows.js` + bowshot/combat/index/join/data/migrations 23->24/wire/bag roads): the spend at the relay, the lost-claim pay, the volley and PvP gates, the carve, the welcome, cap+flag `arrows` (needs `bowshot`). Whole suite green; guards listed (refusal-door FROZEN 280, SCRATCH `_arw`, §150, §160, test-mode, shop, tutorial, wire-form, systems, caps census, wire ledger, switches-thrown `thrownFails` on `arrows` and `bowshot`).
- PR 2 (`src/game/arrows.js` rules + `arrowsFx.js` + `src/data/say/arrows.js` + `src/rendering/carveChips.js`; calls in wsClient, monsterCombat, playerActions, projectiles, dodge, itemActions, ItemDetailPopup, effectsRenderer, entityRenderer, BroTown, zoneTransitions, WeaponPill, InventoryPanel, gameSystems; suite `arrows-page`, mirror-audit check). The crouch starts at the worker's receipt, "+100" at its end. Words: "No arrows: tap a log in your bag, then Details, to carve 100" (the orchestrator chose A: Carve arrows stays on the log's Details page). Docs: specs/arrows.md, GDD-AS-BUILT, UI-DESIGN-NOTES.
- `mp-arrows`: 12/12, four runs, on a session box with `BT_QA_QUERY=lookpalette=0` (~1 min a run; tut_1 takes 4 `slime-remnants`; the bag opens by `window.__broDashPanelBus.open('bag')` + the tile's `pointerup`; Carve arrows via `[data-gear-details]`).

Next (sitting 87's four, each with a suite case planted red first; same tags, new commits):
1. GUARD: arrows.test sees no `await` between bagTake(log) and bagGive(arrows) (arrows.js ~:180) nor a refusal after the take. Add: the carve is exactly one storage batch (or crashAt(batches()+1)), and a give-refused-after-take case. Plant both, see them red.
2. Volley with 1-2 arrows lands all 3 claims: `_arrowPay` sets `volAt` on any paid special relay and `_arrowsVolleyPaid` passes every claim (combat.js:1362, bowshot.js ~:229). Mend: a count of paid volley arrows, one claim per paid arrow (worker); the page's volley relays only as many as it holds and stops at 0 (playerActions ~:154, ~:479). Suite case through a real claim.
3. One honest shot can pay twice: relay pays at `_bowShotSeen` (bowshot ~:194); a claim missing `fits` (reach/path, ~:247) falls to the lost path and pays `_arrowLostPay` again (~:268; 10->9->8). Mend: never pay a relay-paid shot twice (e.g. the lost path pays only when no relay-paid arrow is unclaimed). Suite case.
4. Kill switch mid-session: flag `arrows`/`bowshot` false does not free connected bows (page reads only state_sync's cap; liveops.js ~:637-667 re-pushes nothing). Mend: re-push the cap on that flag's change as `bowdraw`/`staffgather` do; the page drops its gate on it. A liveops case.
- Also: merge main into BOTH branches (LDB #2643 landed); tag-blocks.json keeps ARW [[7200,7219]] and LDB [[7220,7239]], nextBlock 7240. #2644's body gains: "a worker rollback past schema 24 locks saves out: switch arrows off with the flag, never roll the worker back". Fix data.js ~:882's comment naming `_arrowsWelcome` (no such field: the welcome is the migration).
- Can wait (say so): the retreat claim with no relay at 0 arrows, PvP and volley gates end to end, the 4 s cover on player claims, the page's count after a bucket drop.
- Then: the whole suite, precheck, mp-arrows once; READY to the orchestrator with both heads and one line a mend naming its test. Never merge.

Found (traps for part 3):
- A fresh box needs `npm install` at the root and in server/ (guards use @babel), and `git fetch --unshallow` before `tools/dev/caps-census.mjs`.
- switches-thrown prints its unexpected list cut at 1400 chars: to see it whole, run `--only <flag> --baseline` with line 109's slice raised locally (never committed).
- four-lines holds effectsRenderer and gameSystems at their size: a new call, never logic (carveChips.js is the pattern).
- say guard: keys `arrows.<camelCase>`, a reader's key a literal or a ternary of literals; open-hand: no new getState() line in itemActions.
- After any page field change: `node tools/dev/state-census.mjs --ledger <combat|wire|ui> --write`.

Needs:
- Part 3 (a fresh session) for the four mends above.

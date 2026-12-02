card: PTS
branch: claude/pts-six; claude/pts-pot (PR 3, stacked on pts-six)
prs: PR 2 (tag 6981, draft); PR 3 (tag 6982, draft, base claude/pts-six)
state: PR 3 ready (handed over at 250k)

Done:
- PR 1 (tag 6980): the design (`docs/specs/six-points.md`), the simulator (`tools/balance/points-sim.mjs`), the card.
- PR 2 (tag 6981, `claude/pts-six`): THE WORKER, SIX POINTS A LEVEL. `server/src/prog3.js` (`FREE_POINTS_PER_LEVEL` 6; the mint a step at a time: a step that raises your level mints 6 free points `free`/`freeBy[cat]` stamped to its weapon, a step below your best its 3 lane points; the spend: lane, then the weapon's free points, then the old remainder; a character stat: shared, then the free points of the weapon in hand, else the most; the deal `prog3RespecPoints(p3, sumRule, road, six)`; the re-deal `prog3SixRedeal`, stamp `sxr`, migration v23 and the sanitizer's heal); `skillpoints.js` (fields `free`, `freeBy`; roads `level_free_heal`, `level_free`, `level_free_by`, `place_free`, `place_free_by`, `six_redeal`; the deal's nine fields); cap `sixPoints` (join.js, its own line; `CAP_GATES`; caps-audit's allow list until PR 3); switch `sixpoints` (and `onelevel: false` turns it off too). The points reset and the Test panel's deal follow the switch.
  - Suite `six-points` (54 checks); 26 planted faults all fail it or a neighbour.
  - `points-sim` PASS before and after.

- PR 3 (tag 6982, `claude/pts-pot`, base `claude/pts-six`): THE PAGE, ONE POT. `src/data/prog3.js` (`FREE_POINTS_PER_LEVEL` 6; `setSixPointsEnabled` from `caps.sixPoints`, wsClient's one line; `prog3FreeBy` / `prog3Free` / `prog3FreeCat`, a part bounded by the whole, 0 without the cap; folded into `prog3PoolFor` (a weapon's OWN pot) and `prog3PoolShared` (every weapon's)); wsClient stamps `free`/`freeBy` from `prog3_level` and `prog3_allocated`; `src/game/sixPoints.js` (the pot's lines, header words, the banner's gain); `src/game/menus3Power.js` (the draft in the worker's order: lane, own free, spare; Body: shared, free of the weapon in hand else the most, spare); Bro · Power's points line "6 points: Body or Sword"; the old Points tab's head label and tip "6 points: Character or Melee"; the banner "Melee Level · +6 points"; the badges (`heroModel` total, `combatSkill` chip). caps-audit's `sixPoints` row deleted.
  - Tests: mirror-audit 12b (160 blocks played stage by stage against the worker's `_handleProg3Allocate`; 7 plants red), `six-points-page` (tools/guards; D1-D4 planted, each red), `menus3-power`, `caps-audit`; `mp-menus3power` updated (the spec's "mp-prog3": no such file; this is the scenario that seeds by the worker's deal on the default Points page).
  - `points-sim` PASS before and after. Phone (the test box, a local worker of this branch): `mp-menus3power` 29/29 cap on, 29/29 cap off (`BT_QA_SIXPOINTS=0`); `mp-pointsfly` 15/15, `mp-pointsswitch` 9/9, `mp-skillup` 11/11. The points coach (`src/game/pointsTips.js pointsWaiting`) counted no pot: fixed (+ `prog3Free`); `mp-pointstips`'s seed reads the pot and its coach now speaks ("You have 6 points to spend"). Picture `docs/shots/pts-pot-before-after.webp`.
  - RED, about the tests (TRAPS §177): `mp-pointheads`, `mp-pointsreset` and the rest of `mp-pointstips` ask for the old Points tab under `ui2=0` but not `menus3=0` (the new menus are the default since 6860): "the Points tab opens" fails before any count; `mp-pointsreset`'s seed also expects the 3 + 3 deal (the six worker deals the pot). Not fixed here: a test PR of the card's.
  - Main conflicts with `claude/pts-six` in `server/src/join.js` (the caps line, #2500): PR 2's to merge; PR 3 then merges `claude/pts-six`.

Next:
- PR 2 and PR 3 merge TOGETHER (the gatekeeper; PR 2 deploys the worker).
- PR 4 (6983) the partners, PR 5 (6984) the numbers, PR 6 (6985) the partners shown.

Found:
- The spec's "migration v19" is v23 (19 to 22 were taken).
- The spec gives Stamina's reason as "the traveller's sprint"; since #2493 (card SPR) the sprint has its own pool and spends no stamina. PR 5's question, not built on here.
- A new character's block is made from its fresh state (join.js `prog3FromLegacy(_ps)`), not from null: stamped dealt when its tracks give no levels, or its second login would re-deal it.
- The old one-time defense-skill carry is not dealt again by the re-deal (as v18 did not).

Needs (the owner's, through the orchestrator):
- none

card: PTS
branch: claude/pts-six
prs: PR 2 (tag 6981, draft)
state: working

Done:
- PR 1 (tag 6980): the design (`docs/specs/six-points.md`), the simulator (`tools/balance/points-sim.mjs`), the card.
- PR 2 (tag 6981, `claude/pts-six`): THE WORKER, SIX POINTS A LEVEL. `server/src/prog3.js` (`FREE_POINTS_PER_LEVEL` 6; the mint a step at a time: a step that raises your level mints 6 free points `free`/`freeBy[cat]` stamped to its weapon, a step below your best its 3 lane points; the spend: lane, then the weapon's free points, then the old remainder; a character stat: shared, then the free points of the weapon in hand, else the most; the deal `prog3RespecPoints(p3, sumRule, road, six)`; the re-deal `prog3SixRedeal`, stamp `sxr`, migration v23 and the sanitizer's heal); `skillpoints.js` (fields `free`, `freeBy`; roads `level_free_heal`, `level_free`, `level_free_by`, `place_free`, `place_free_by`, `six_redeal`; the deal's nine fields); cap `sixPoints` (join.js, its own line; `CAP_GATES`; caps-audit's allow list until PR 3); switch `sixpoints` (and `onelevel: false` turns it off too). The points reset and the Test panel's deal follow the switch.
  - Suite `six-points` (54 checks); 26 planted faults all fail it or a neighbour.
  - `points-sim` PASS before and after.

Next:
- PR 2's checks; its READY to the orchestrator (the gatekeeper merges: it deploys the worker).
- PR 3 (6982): the page's one pot, gated on `caps.sixPoints`; it deletes caps-audit's `sixPoints` row.

Found:
- The spec's "migration v19" is v23 (19 to 22 were taken).
- The spec gives Stamina's reason as "the traveller's sprint"; since #2493 (card SPR) the sprint has its own pool and spends no stamina. PR 5's question, not built on here.
- A new character's block is made from its fresh state (join.js `prog3FromLegacy(_ps)`), not from null: stamped dealt when its tracks give no levels, or its second login would re-deal it.
- The old one-time defense-skill carry is not dealt again by the re-deal (as v18 did not).

Needs (the owner's, through the orchestrator):
- none

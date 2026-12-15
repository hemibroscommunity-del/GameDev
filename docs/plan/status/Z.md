card: Z
branch: claude/plan-z-sitting-88
prs: this PR (tag 6892, Z's fifth block 6880 to 6899)
state: ready

## Sitting 88, 2026-12-09 (main f905145f): card ARW's pair HELD again, nothing merged or deployed
- The list was the owner's word of about 20:25 UTC 12-08 ("Yes to all 3"):
  #2644 arw-worker 9eb57ed0 (DEPLOYS), then #2646 arw-page d17bf28a
  (ARW part 3's mends). `test`, `playable`, `memory-budget`, `lint-build`
  green on both heads; both based on main, merge clean. No other PR is
  ready (every other open one is a draft).
- Rehearsed (gatekeeper.mjs, `BT_QA_QUERY=lookpalette=0`; tree 0216ec31,
  the page head's own): precheck PASS 0 FAIL 1 WARN (`player-words`
  green), switches-thrown --whole PASS, claims-gain --whole PASS, build
  PASS, questline PASS, heldsweep (stand, town, ride) PASS.
- SITTING 87'S HOLDS, planted again on the new heads: all RED. Mend 1
  (an await, `await null`, a refusal after the take: arrows §1 and the
  syntax tree), 2 (the volley's count, page §7 too), 3 (never 9 -> 8),
  4 (`arrows_cap` on a live flip: liveops; page §8), 5 (player-words),
  6 (the welcome waits). Sitting 87's own two plants: the volley gate
  `&& !_hp` now RED; the PvP gate `kind === 'bow'` still GREEN (a next job).
- HOLDS (purpose review on the top model, /repo-review's seven angles on
  part 3's delta; details and the plants in debts.md 88):
  1. A BUG IN COMBAT made by mend 2: a volley's arrows pierce
     (`playerActions.js`:462), one special claim a monster passed;
     `combat.js`:1364 `_arrowsVolleyTake` lands ONE claim an arrow paid
     and drops the rest before hitproof. Measured on the worker's own
     code: 3 arrows through 2 monsters land 6 on main and on 1c789034,
     3 on d17bf28a (3 of 9 through three). PvP the same (:2510).
     Mend: count per arrow per target, never back to ordinary rolls.
  2. CARD DODGE 8 GREEN: `_arrowLostPay`'s flag check deleted
     (`arrows.js` ~:168): with `arrows: false` a lost-path claim
     (`bowshot.js`:280) spends a bag arrow; arrows.test stays green.
  Sent to the orchestrator; ARW part 4 mends them; a new sitting then.
- Card dodges 1-7 RED (21 plants); next jobs in debts.md 88.
- #2647 (v2.3.7114, `server/src/quests.js`, deployed 20:52 UTC 12-08) and
  #2645 (src/networking) were merged on the owner's own "Merge it" (the
  orchestrator's account), not the fast lane. #2647 read: no bug (a
  refused hand-in sends the bag back, as cooking and farmorders do).
- Fast lane read (#2624, #2626, #2625, #2650): condition 1 holds, no bug.

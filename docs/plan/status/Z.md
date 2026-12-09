card: Z
branch: claude/plan-z-sitting-87
prs: this PR (tag 6891, Z's fifth block 6880 to 6899; sitting 86 kept it and opened no PR)
state: ready

## Sitting 87, 2026-12-08 (main 49e6e06d): card ARW's pair HELD, nothing merged or deployed
- The list was the owner's word of about 20:25 UTC ("Yes to all 3"): #2644
  arw-worker ff0949e7 (DEPLOYS), then #2646 arw-page 1c789034. `test`,
  `playable`, `memory-budget`, `lint-build` green on both heads. No other
  PR was ready (every other open one is a draft).
- Main moved (#2640, #2643 LDB): `tools/dev/tag-blocks.json` conflicts
  (keep ARW [[7200,7219]] then LDB [[7220,7239]], nextBlock 7240).
  Rehearsed with that merge made locally, never pushed (tree f48befa7):
  precheck RED (`player-words`: 2713 words in place, line 2710; main alone
  green), switches-thrown --whole 114 PASS, claims-gain PASS, build PASS,
  questline 187/187 PASS (lookpalette=0), heldsweep 5/6 (`pack-page` 22 ms
  > 12 once in town, `numbersOfSliced`: run again at sitting 88).
- HOLDS (purpose review on the top model, plants measured on 1c789034;
  /repo-review's seven angles, two skeptics; details in debts.md 87):
  1. card dodge 1 GREEN: an await between the carve's bagTake and bagGive
     (`server/src/arrows.js:180`), or a refusal after the take (:181);
  2. a bug: with 1-2 arrows the special lands all three volley claims for
     one arrow (`playerActions.js:154`, :479; `arrows.js:150-153`);
  3. a bug in the bag: an honest shot pays twice when its claim misses
     `fits` (`bowshot.js:194`, then the lost path :268); measured 10-9-8;
  4. a bug in the switch: `arrows` off mid-session leaves connected bows
     counting down and blocked at 0 (`src/game/arrows.js:134`; liveops.js
     re-pushes no cap for it) until a reload;
  5. the `player-words` red (above). Mends sent to ARW; sitting 88 reviews.
- Plants: card dodges 2-8 RED; dodge 1 GREEN two ways. Mine: bagTake as
  `inv[KEY] -= 1` RED; the PvP gate as `kind === 'bow'` (combat.js:2508)
  GREEN in six suites; the volley gate with `&& !_hp` (:1362) GREEN in
  four: ARW's NEXT JOBS.
- Fast lane read (#2640 OG part 40, #2643 LDB PR 1): condition 1 holds;
  no bug in behaviour; LDB's dodges 1-5 and 7 RED planted, 6 is
  mp-loadbar's. Next jobs in debts.md 87.
- Sitting 86 (stopped by the owner 12-04 04:40; no notes PR): #2622 read
  clean (merged since, 6d721679); OG's next job, two plants green in
  idle-join (`_firstIn = false` at a drop; `S._lastInputAt` at every
  state_sync); its fast lane read (#2609 to #2623) clean.

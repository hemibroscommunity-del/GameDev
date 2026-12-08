card: ARW
branch: claude/arw-worker (PR 1, tag 7200: pushed, NO PR yet, precheck not yet green); claude/arw-page (PR 2, tag 7201) after
prs: PR 1 (working; handed over at 324,000 tokens of memory, finish.md part 6 rule 1)
state: working

Done (on the branch, commit "card ARW PR 1, work in progress"):
- `server/src/arrows.js`: the spend (`_arrowPay` at the relay, `_arrowLostPay` for a claim whose relay never came, ONE take `_arrowSpend`, road `bow_shot`), `arrows_out` once per running-out, the volley gate (`_arrowsVolleyPaid`), the player gate (`_arrowsPvpDry`), the carve (`_handleCarveArrows`, roads `arrow_logs`/`arrow_made`, `_saveRpgPaced` before `arrows_carved`; `carve_refused` off/bad-log/no-log). Switch `_arrowsOn` (flag `arrows`, needs `bowshot`); cap `arrows` (join.js, its own line above `accuracy`).
- Wired: bowshot.js (`_bowShotSeen` pays first and returns false when dry; `_bowShotTake`'s lost path needs and pays an arrow; `_bowShotDrop`'s volley window only with its arrows paid); index.js (a dry relay is not relayed; `carve_arrows` case; the mixin); combat.js (two lines: special ranged claims, `_resolvePvPAttack`); data.js tut_1 + `{kind:'inv', key:'arrows', n:100}`; the welcome is the save migration `arrows-welcome` 23 -> 24 (migrations.js, fills up to 100; docs/specs/migrations.md v24); wire rows (in.js `carve_arrows` with its closed `form`; out.js the three); bag.js four roads + bag-door.test lines and §8 counts (36 mints, 27 burns); `src/game/actions.js` row; wsClient DIRECT cases (`S._arrowsWire`); DevPanel CAP_GATES; switches.mjs row; claimbots.mjs (bow bots carry 100000 arrows); six-points.test pin (>= 23); cost-guard §26.
- Green alone: `arrows` (51), `bag-door` (292).
- Orchestrator's approvals (2026-12-08 12:59): migration, six-points pin, the two combat.js lines, `needs: ['bowshot']`. Conditions: the migrations spec line (done), the PR body names the schema bump and the combat.js lines on lines of their own, the suite's migration cases (done: 5 in arrows.test).

Next (the whole suite's reds on this branch, each with its mend):
- Bow suites whose characters hold no arrows: give the test's archer arrows where it sets `rangedWeapon` (or `inventory: { arrows: N }` in its record), never `arrows: false`: anticheat, bow-feel (5b, 5c), bow-path, bow-reach, combat-lifecycle (ranged, volley), draw-gather 8, duel (ranged), hit-proof, pvp-balance, pvp-extras, pvp-lunge, relay §1, statsim, volley-chip, wheelzone (ranged), playtrace 8b and 11, claims-gain 2 (bowlabel: run again after claimbots.mjs; if still red, the liar's lost claims spend the bag too).
- caps-audit: the page must read `_serverCaps.arrows`: gate the wsClient cases on it.
- guards/systems: arrows.js its system in tools/guards/lib/systems.mjs (combat).
- guards/switches 8: `node tools/guards/switches.test.mjs --write` (docs/SWITCHES.md).
- guards/state-ledger 4: `state-census.mjs --ledger combat --write` (the new `_arw` row).
- traps-economy-social §160: write the key as the literal `'arrows'` in the bagGive/bagTake calls (arrows.js `_handleCarveArrows`, `_arrowSpend`; migrations.js `run`).
- traps-money §150: `_arrowPay` reads the life phase (a dead or dying archer pays nothing, relays nothing).
- traps-server-word §2: name `_arw` in SCRATCH with why (memory only: the last paid arrow, a volley's, `arrows_out` said).
- refusal-door 2: list the two combat.js returns in refusal-door-list.mjs (a dropped claim, as `shot`: only a script or a dry bow sends one).
- test-mode 8: remove `_testMode` from arrows.js `_arrowLostPay` (it is not an honesty check; the shadow then spends a lost relay's arrow for a test-mode character: say so), or list it.
- shop: the minted-keys price pin: `arrows` is null (no price, not sellable), add it so.
- tutorial: its tierIndex check walks tut_1's items: skip the `inv` one.
- wire-form 5: add `carve_arrows`'s form to the pinned list.
- switches-thrown: after the above, `node tools/guards/switches-thrown.test.mjs --only arrows --baseline` and `--only bowshot`, `--only arrowlane`, `--only bowpath`: list each switch's own fails in its row's `thrownFails` (`bowpath: bow-path.test.mjs: FAIL 5. on: a relay` now passes: take it off that list if so).
- Then precheck, the whole suite, push, the draft PR (body: the schema bump and combat.js lines on lines of their own; "Decided" nothing for the owner), message the orchestrator the PR number, head and preview.

Found:
- (none outside the card)

Needs:
- A fresh session for the rest of PR 1 (this one is past 250,000 tokens).

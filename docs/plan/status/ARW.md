card: ARW
branch: claude/arw-worker (PR 1, tag 7200: draft PR, precheck green); claude/arw-page (PR 2, tag 7201) after
prs: PR 1 #2644 (draft, checks running); PR 2 (working)
state: working

Done (on the branch, commit "card ARW PR 1, work in progress"):
- `server/src/arrows.js`: the spend (`_arrowPay` at the relay, `_arrowLostPay` for a claim whose relay never came, ONE take `_arrowSpend`, road `bow_shot`), `arrows_out` once per running-out, the volley gate (`_arrowsVolleyPaid`), the player gate (`_arrowsPvpDry`), the carve (`_handleCarveArrows`, roads `arrow_logs`/`arrow_made`, `_saveRpgPaced` before `arrows_carved`; `carve_refused` off/bad-log/no-log). Switch `_arrowsOn` (flag `arrows`, needs `bowshot`); cap `arrows` (join.js, its own line above `accuracy`).
- Wired: bowshot.js (`_bowShotSeen` pays first and returns false when dry; `_bowShotTake`'s lost path needs and pays an arrow; `_bowShotDrop`'s volley window only with its arrows paid); index.js (a dry relay is not relayed; `carve_arrows` case; the mixin); combat.js (two lines: special ranged claims, `_resolvePvPAttack`); data.js tut_1 + `{kind:'inv', key:'arrows', n:100}`; the welcome is the save migration `arrows-welcome` 23 -> 24 (migrations.js, fills up to 100; docs/specs/migrations.md v24); wire rows (in.js `carve_arrows` with its closed `form`; out.js the three); bag.js four roads + bag-door.test lines and §8 counts (36 mints, 27 burns); `src/game/actions.js` row; wsClient DIRECT cases (`S._arrowsWire`); DevPanel CAP_GATES; switches.mjs row; claimbots.mjs (bow bots carry 100000 arrows); six-points.test pin (>= 23); cost-guard §26.
- Green alone: `arrows` (51), `bag-door` (292).
- Orchestrator's approvals (2026-12-08 12:59): migration, six-points pin, the two combat.js lines, `needs: ['bowshot']`. Conditions: the migrations spec line (done), the PR body names the schema bump and the combat.js lines on lines of their own, the suite's migration cases (done: 5 in arrows.test).

Done in part 2 (this session): every red of the whole server suite mended (772 suites, 2 left then mended: caps-census re-written with `arrows`, the wire ledger's `_arrowsWire` row). The bow suites' archers hold arrows in their setup (anticheat, bow-feel, bow-path, bow-reach, combat-lifecycle, draw-gather, duel, hit-proof, playtrace, pvp-balance, pvp-extras, pvp-lunge, relay, statsim, volley-chip, wheelzone), and a volley's claims follow its relays' paid arrows (`_arrowPay`, the page's own order), no check weakened; claims-gain green without a change. Guards: traps-server-word SCRATCH `arrows: ['_arw']`; traps-money §150 (`_arrowPay`, `_arrowLostPay` read the life phase); traps-economy-social §160 (the literal `'arrows'`); refusal-door +2 (`rate`, FROZEN 280); test-mode (`_testMode` off `_arrowLostPay`: a test-mode shadow spends a lost relay's arrow like anyone's); shop (arrows: no price); tutorial (tut_1's `inv` item skipped by the tier check); wire-form PINNED `carve_arrows`; systems.mjs (arrows.js in combat; SYSTEMS.md); SWITCHES.md; caps-audit (wsClient's cases gated on `caps.arrows`).

Next:
- PR 1: draft #2644 (head ff0949e76), checks running; the orchestrator told when green.
- PR 2 (tag 7201, `claude/arw-page`, branched from PR 1's head): built -- `src/game/arrows.js` + `arrowsFx.js` + `src/data/say/arrows.js`, suite `arrows-page` (31) and a mirror-audit check; calls in wsClient, monsterCombat (the held bow's gate), playerActions (the volley's gate and count), projectiles relayShot and dodge (the count), itemActions/ItemDetailPopup (Carve arrows), effectsRenderer (the crouch without fire, shavings), entityRenderer, BroTown (carveEnd), zoneTransitions, WeaponPill (badge), InventoryPanel (name, icon), gameSystems (tut_1's picture); `mp-arrows` written, not run (session machines hang). Docs: specs/arrows.md, GDD-AS-BUILT, UI-DESIGN-NOTES. Left: the whole suite, precheck, push, the draft PR (base main; it holds PR 1's commits until PR 1 lands).

Found:
- (none outside the card)

Needs:
- (none)

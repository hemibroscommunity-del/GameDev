card: ARW
branch: claude/arw-worker (PR 1 #2644, tag 7200); claude/arw-page (PR 2 #2646, tag 7201, PR 1 merged in)
prs: PR 1 #2644 and PR 2 #2646: sitting 87's six mends done in part 3; sitting 88's two holds and three advices done in part 4 (PR 1's, merged into PR 2); main f905145f in both; READY to the orchestrator once both are green
state: ready

Done (parts 1 and 2):
- PR 1 (`server/src/arrows.js` + bowshot/combat/index/join/data/migrations 23->24/wire/bag roads): the spend at the relay, the lost-claim pay, the volley and PvP gates, the carve, the welcome, cap+flag `arrows` (needs `bowshot`).
- PR 2 (`src/game/arrows.js` rules + `arrowsFx.js` + `src/data/say/arrows.js` + `src/rendering/carveChips.js`; calls only in the big files; suite `arrows-page`; `mp-arrows`). Docs: specs/arrows.md, GDD-AS-BUILT, UI-DESIGN-NOTES.

Done (part 3, sitting 87's four and its rehearsal's two; each case planted red first):
1. GUARD (arrows.test §1): the carve read off the running room (the moment the handler returns, never awaited, both changes are in; ONE storage batch, crashAt(b0+1)), a carve at 9,999 / 1e9 arrows or 400 stacks never refused after the take, and the syntax tree (no await; nothing after bagTake returns, throws or refuses; the give the next statement). Plants: an `await` after the take, a `refuse('full')` after it, a save between (the tree).
2. VOLLEY (arrows.test §4 through `_handleMonsterDamage`): `_arrowsVolleyTake`, one special claim an arrow paid (combat.js, `_arrowsPvpDry`); 10/2/1/0 arrows land 3/2/1/0. Page: `arrowsVolleyN` caps `_bowN` (playerActions), arrows-page §7. hit-proof §4 relays a fourth arrow for its window's fourth claim.
3. PAID ONCE (arrows.test §3): relay-paid shots carry `paid`; the lost path takes no bag arrow while one paid in ARROWS.PAID_MS is unclaimed (`_arrowsRelayCredit`, one lost claim an arrow; its own target kept: bow-reach §3).
4. KILL SWITCH (liveops.test, arrows-page §8): `arrows`/`bowshot` set or cleared live broadcasts `arrows_cap {on}` (wire `out` row, privileged; wsClient direct case sets caps.arrows; the page's gates read it live).
5. WORDS (player-words, red after main's merge at 2713 > 2710): the six new in-place words were ARW's own -- `fx.tell`'s kinds ('dry', 'carved', 'off') in game/arrows.js and the stand-in's note 'carving arrows'. The kinds are now the say table's own keys ('arrows.dry', ...; arrowsFx maps them, literals), the note the fire's; census re-written: 2707. No line raised.
6. THE WELCOME HONOURS THE FLAG (arrows.test §5): `arrows-welcome` returns MIGRATION_WAIT with `arrows: false` (runRpgMigrations(blob, ctx), ctx from _loadRpg): no arrows, no stamp, saves keep _v 23 (_rpgSaveVNote's `waited`), paid at the first load after the switch is back on. specs/migrations.md v24 and the switch row say so.
- Also: tag-blocks ARW [[7200,7219]] + LDB [[7220,7239]], nextBlock 7240; data.js's welcome comment names the migration; arrows.js and specs/arrows.md say "never roll the worker back past schema 24: switch arrows off"; WIRE-PROTOCOL `arrows_cap`; refusal-door's row; switch rows' thrownFails.

Done (part 4, sitting 88's two holds and its advices; each case planted red first):
1. HOLD 1, VOLLEY PER TARGET (arrows.test §4): `_arrowsVolleyTake(ps, now, key)` counts each target ('m:<id>', 'p:<id>') against the arrows paid (a Map, reset with the volley's window): each paid arrow lands once on each monster or player it pierces. Monster: combat.js's gate passes the monster. Player: `_arrowsPvpDry` asks the window before the loop (nothing taken) and the target's count inside it, after the range and arc, before the lane. Cases: 3 arrows x 2 monsters land 6, x 3 land 9, 1 x 2 lands 2, 2 x 3 lands 6, a script's 3 claims a monster on 1 arrow land 2; on two players 6, 2, 2 and 0. Plants: per-claim counting (8 red), extras rolled as ordinary hits (5 red). hit-proof §4's fourth relay re-checked: with three relayed the arrows would drop the fourth claim before hitproof's rule; with four it still tests hitproof's downgrade (planted `_pveSpecialTake` always yes for a bow: red). Its comment says so.
2. HOLD 2, THE LOST PATH WITH THE SWITCH OFF (arrows.test §8): a fresh room with `arrows: false`, 7 arrows, a claim with no relay: lands, 7 stay; `_arrowLostPay` asked directly pays nothing. Plant: its `_arrowsOn()` line deleted (2 red).
3. ADVICE a (arrows.test §5): `arrows-welcome` asks owed first (migrations.js `arrowsWelcomeOwed`: tut_1 handed in, under 100), then waits only for an owed record. A record owed nothing is stamped 24 with the switch off; one that hands tut_1 in meanwhile and shoots to 20 gets no top-up later. Plant: the wait first again (2 red). sword-convert's four listed thrown fails came off both switch rows (mended by this).
4. ADVICE b, CHOSEN: PAID LIVE (arrows.test §5): `_arrowsFlagChanged` (switch on) calls `_arrowsWelcomeWaited`: for each player online who waited (persistence.js `_rpgSaveVNote` keeps the set), the migration's own fill (`arrowsWelcomePay`, road `arrow_welcome`), their saves' stamp to 24 and `_saveRpg`'s put in ONE batch, then their player_state; offline or no longer owed: forgotten, their next load runs the migration. Never twice (off and on again: 40 stays 40). Plants: the call removed, the stamp left at 23 (2 red each). The switch row and specs (arrows.md, migrations.md v24) say so.
5. ADVICE c: not now, written in the card's "Next jobs" (a credited shot keeps its own target: 2 hits for 1 arrow to a script).
- Switch rows `arrows` and `bowshot`: the 8 new cases red with the switch thrown listed; switches-thrown --only arrows / bowshot green; docs/SWITCHES.md rewritten.

Can wait (not done): the retreat claim with no relay at 0 arrows, PvP and volley gates end to end on phones, the 4 s cover on player claims, the page's count after a bucket drop.

Found (traps):
- A fresh box needs `npm install` at the root and in server/, and `git fetch --unshallow` before `tools/dev/caps-census.mjs`.
- switches-thrown `--only <flag>` runs only the flag's system's suites: a listed fail in another system's suite (liveops) reads as "mended" there. The liveops case asks what a join would now say, so it passes thrown.
- precheck's switches-thrown takes ~25 min when the branch touches a switch; a second worktree (node_modules symlinked) lets the page work go on meanwhile.
- mp-arrows: about a minute with `BT_QA_QUERY=lookpalette=0`.

Needs:
- The gatekeeper's sitting: both PRs, PR 1 first (it deploys), PR 2 right after.

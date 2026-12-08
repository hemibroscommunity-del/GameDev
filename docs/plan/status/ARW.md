card: ARW
branch: claude/arw-worker (PR 1 #2644, tag 7200); claude/arw-page (PR 2 #2646, tag 7201, PR 1 merged in)
prs: PR 1 #2644 and PR 2 #2646: sitting 87's four mends done in part 3, both merged with main (LDB #2643, #2640); READY to the orchestrator once both are green
state: review

Done (parts 1 and 2):
- PR 1 (`server/src/arrows.js` + bowshot/combat/index/join/data/migrations 23->24/wire/bag roads): the spend at the relay, the lost-claim pay, the volley and PvP gates, the carve, the welcome, cap+flag `arrows` (needs `bowshot`).
- PR 2 (`src/game/arrows.js` rules + `arrowsFx.js` + `src/data/say/arrows.js` + `src/rendering/carveChips.js`; calls only in the big files; suite `arrows-page`; `mp-arrows`). Docs: specs/arrows.md, GDD-AS-BUILT, UI-DESIGN-NOTES.

Done (part 3, sitting 87's four; each case planted red first):
1. GUARD (arrows.test §1): the carve read off the running room (the moment the handler returns, never awaited, both changes are in; ONE storage batch, crashAt(b0+1)), a carve at 9,999 / 1e9 arrows or 400 stacks never refused after the take, and the syntax tree (no await; nothing after bagTake returns, throws or refuses; the give the next statement). Plants: an `await` after the take, a `refuse('full')` after it, a save between (the tree).
2. VOLLEY (arrows.test §4 through `_handleMonsterDamage`): `_arrowsVolleyTake`, one special claim an arrow paid (combat.js, `_arrowsPvpDry`); 10/2/1/0 arrows land 3/2/1/0. Page: `arrowsVolleyN` caps `_bowN` (playerActions), arrows-page §7. hit-proof §4 relays a fourth arrow for its window's fourth claim.
3. PAID ONCE (arrows.test §3): relay-paid shots carry `paid`; the lost path takes no bag arrow while one paid in ARROWS.PAID_MS is unclaimed (`_arrowsRelayCredit`, one lost claim an arrow; its own target kept: bow-reach §3).
4. KILL SWITCH (liveops.test, arrows-page §8): `arrows`/`bowshot` set or cleared live broadcasts `arrows_cap {on}` (wire `out` row, privileged; wsClient direct case sets caps.arrows; the page's gates read it live).
- Also: tag-blocks ARW [[7200,7219]] + LDB [[7220,7239]], nextBlock 7240; data.js's welcome comment names the migration; arrows.js and specs/arrows.md say "never roll the worker back past schema 24: switch arrows off"; WIRE-PROTOCOL `arrows_cap`; refusal-door's row; switch rows' thrownFails.

Can wait (not done): the retreat claim with no relay at 0 arrows, PvP and volley gates end to end on phones, the 4 s cover on player claims, the page's count after a bucket drop.

Found (traps):
- A fresh box needs `npm install` at the root and in server/, and `git fetch --unshallow` before `tools/dev/caps-census.mjs`.
- switches-thrown `--only <flag>` runs only the flag's system's suites: a listed fail in another system's suite (liveops) reads as "mended" there. The liveops case asks what a join would now say, so it passes thrown.
- precheck's switches-thrown takes ~25 min when the branch touches a switch; a second worktree (node_modules symlinked) lets the page work go on meanwhile.
- mp-arrows: about a minute with `BT_QA_QUERY=lookpalette=0`.

Needs:
- The gatekeeper's sitting: both PRs, PR 1 first (it deploys), PR 2 right after.

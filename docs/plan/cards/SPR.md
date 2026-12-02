# Card SPR: the sprint's own pool (the owner's request, 2026-12-02)

**The owner's words, 2026-12-02, in order:**
1. about 06:41 UTC: *"Also I don't like the automatic sprint but I also
   don't love a sprint button. The distance from joystick can't work well
   due to limits on mobile. What are the next best options?"*
2. about 06:43 UTC: *"Maybe a dedicated sprint resource pool could work ?
   Automatic running that way wouldn't be terrible but I'd like other
   convenient options too"*
3. The orchestrator proposed: sprint gets ITS OWN POOL, used only by sprint:
   about 6 seconds of running when full, refilling in about 6 seconds once
   you stop or walk, starting a second after you ease off; stamina left
   alone for blocking and dodging; when the pool runs out you drop to a walk
   until it is about a quarter full again; it shows as a thin arc around the
   left stick, no fourth HUD bar; and a 'Sprint' choice in Settings (full
   push / tap then push / button).
4. about 06:45 UTC: *"Go on both, and go on the block flash too"*.

**Purpose:** sprinting no longer spends the stamina a player blocks and
dodges with.

**Tags:** 7020 to 7039, one a PR, in order. (6980 to 6999 is card PTS's and
7000 to 7019 card FRM's, on their design branches, neither yet on main.)
**Model and effort:** the strong model, high (PR 1: the worker and the
wire); PR 2 and PR 3 the fast lane's.
**Read:** `CLAUDE.md`; `docs/plan/finish.md` parts 5 and 6;
`docs/ARCHITECTURE-HANDOFF.md` (PR 1 is a server change);
`docs/specs/sprint.md`; TRAPS 9, 278, 316.

## PRs, in order

1. **(7020) The worker's sprint pool, and the page's reading of it.** The
   gatekeeper's: it changes `server/src` and the wire.
   - The worker (`server/src/sprintpool.js`, a mixin; `sprint.js` stays the
     authority on which move is a sprint step): a pool of its own a session,
     the numbers in ONE table mirrored to the client (`SPRINT_POOL`: full =
     6 s of sprint; empty to full in 6 s, starting 1 s after the sprint
     ends; a sprint needs 25% to START after the pool ran EMPTY, any amount
     otherwise; draining only while moving, as today). With the pool on, a
     sprint takes NO stamina and does not pause stamina's regen. The speed
     (1.33x) and everything that reads "is sprinting" stay.
   - ONE phase field with one transition function (ready / draining / spent
     / refilling), never a second boolean; the move's sprint field stays a
     request.
   - A NEW lower-case kill switch `sprintpool` (off = today's stamina
     billing exactly) with its row in the switch table, and a NEW cap
     `sprintpool` on its OWN new line in join.js's `caps` and in
     `CAP_GATES`. `sprint: false` still turns sprint off whole.
   - The wire, the cheapest honest way: the phone PREDICTS the pool from the
     mirrored table; the worker sends it only on a correction (a marked move
     refused for the pool alone, once each time it runs empty) or at `state_sync` (only when not
     full). Standing, walking and sprinting add NO message and NO write. The
     pool is not saved; a rejoin is full.
   - The page, gated on the cap: `src/game/sprint.js` predicts the pool and
     stops billing stamina in its prediction; `sprintPool(S, now)` is the
     HUD's read. Nothing new is drawn. With the cap absent the page behaves
     as today.
   - Test mode: not an honesty check (a rule of play, as stamina is); said in
     the spec.
   - Tests: `server/test/sprint-pool.test.mjs` (the worker) and
     `server/test/sprint-pool-page.test.mjs` (the page); mirror-audit;
     `sprint.test` under the kill switch.
2. **(7021) The 'Sprint' choice in Settings and tap-then-push on the left
   stick** (`src/game/stickZones.js`; another session, after OG part 25
   lands; the fast lane's).
3. **(7022) The pool drawn as a thin arc around the left stick**, drawn only
   on a change (`src/game/drawOnChange.js`), reading `sprintPool(S, now)`;
   the Sprint button's faded look moved from stamina to the pool (another
   session, after PR 1 and PR 2; the fast lane's).

## Dodges (the plausible wrong builds; each fails a suite)

- **The pool decided from the phone's claim** (a `pool`, `_poolMs` or
  `sprintPool` on the move read; a refill on the phone's word):
  `sprint-pool.test` §10.
- **Stamina still billed on one path** (the pool drained and
  `ps.stamina -=` left beside it; stamina's regen still held while
  sprinting; the page's prediction draining both): `sprint-pool.test` §2,
  §6, §7; `sprint-pool-page.test` §2.
- **A second boolean beside the phase** (`ps._poolSpent = true`), or a
  second writer of the phase: `sprint-pool.test` §9,
  `sprint-pool-page.test` §5, and the phase table's guard (DOOR_SUITES).
- **A message or a write added while sprinting** (a `player_state` queued
  by the pool's bill, `_regenDirty` set, a `sprint_pool` on every step):
  `sprint-pool.test` §2; the correction unpaced: §11.
- **No quarter restart** (a start on any amount after running empty: the
  start-stop stutter): `sprint-pool.test` §5, `sprint-pool-page.test` §2.
- **The two sides' numbers drifting**: mirror-audit's four pairs, and
  `sprint-pool-page.test` §1 plays the two `poolAt`s on a grid.

Done when (PR 1): the two suites, mirror-audit, `sprint.test` (the kill
switch) and the whole server suite are green, and the plants above each go
red (tried by hand, listed in each suite's header).

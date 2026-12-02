card: SPR
branch: claude/spr-arc (part 3, from main 4715bfc8)
prs: #2493 part 1 (7020, merged); #2495 part 2 (7021, merged); #2503 part 3 (7022, draft)
state: ready

## Done
- 7020 part 1: the worker's sprint pool, `sprint_pool`, the page's
  `sprintPool(S, now)` (src/game/sprint.js).
- 7021 part 2: Settings' Sprint (full push / tap then push / button).
- 7022 part 3: the pool drawn as a thin arc round the left stick
  (src/game/sprintArc.js, src/ui/panels/SprintArc.jsx), drawn only on a
  change; the Sprint button's rim and fade read the pool (sprintFuel);
  mp-sprint, mp-rimsprint, mp-twobuttons play the pool (no
  `sprintpool: false`). Suite server/test/sprint-arc.test.mjs (page only).

## Holes closed here
- The sitting's PAGE hole: a boolean `S._poolSpent` beside `_poolPhase`
  went unseen by sprint-pool-page §5 (it only counted `._poolPhase` writes).
  sprint-arc.test §5 plays a whole life of the pool through the page's own
  functions and fails ANY second pool field on S, or a field grown on
  S._sprint, whoever writes it (planted by hand: red).

## Left (not this PR's: under server/src)
- The worker ones: a computed key in `_poolDrain`; sprint-pool.test §8
  never runs a real kept-body join.

## Not a screen
- The arc is neither a screen nor a window: not in states.mjs nor
  UI-DESIGN-NOTES (its notes are in docs/specs/sprint.md, v2.3.7022).

## Checks (part 3)
- docs/plan/census/SPR-arc.md (the suite, its plants, the phone tests and their reds, the pictures).

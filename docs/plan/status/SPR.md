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

## Checks (part 3, on the test box)
- sprint-arc.test 25/25; its five plants (shown while full, fuel off stamina,
  `S._poolSpent`, `S._sprint.spent`, the unrounded key, spent drawn as
  refilling) each RED by hand.
- mp-sprint 38 pass, 2 red: the Sprint button's place over the attack disc
  (upright and sideways): the controller's, not the pool's (layout only).
- mp-rimsprint 43 pass, 1 red: r10 `?fullpush=0` never tries a start (why
  null; a pool refusal says 'tired'): not the pool's.
- mp-twobuttons 67 pass: the reds main had at a232a979 (2b, 2c, 3b, 3g, 3h,
  6a, 7d, sideways 2) plus 5g (mode 4 far past the rim: why null, no start
  tried, the same as r10; #2495 landed after a232a979): not the pool's.
- mp-idlecensus: 15 pass, React 11.9 commits a second standing (line 20).
- Pictures: docs/shots/spr-arc-upright-half-close.png, -upright-spent-close,
  -sideways-half-close.

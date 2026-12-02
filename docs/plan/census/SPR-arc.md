# SPR part 3: the pool's arc round the left stick (v2.3.7022)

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

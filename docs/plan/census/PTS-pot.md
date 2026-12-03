# PTS part 3 (v2.3.6982): the page, one pot on the Points window

The card: `docs/plan/cards/PTS.md`; the design: `docs/specs/six-points.md`
(g) 2. Stacked on PR 2 (`claude/pts-six`, the worker): the two merge
together.

## What the page reads, and where

- **The readers** (`src/data/prog3.js`): `prog3FreeBy(rpg, cat)` is the
  worker's `freeOf(c)` (a weapon's part, never above the whole `free`);
  `prog3Free` their sum; `prog3FreeCat` the weapon a character stat draws
  (the weapon in hand while it has some, else the most, the first of a tie).
  All 0 without `caps.sixPoints` (`setSixPointsEnabled`, wsClient's one
  line beside `setProg3SharedEnabled`).
- **The counts** fold the pot in where the worker spends it:
  `prog3PoolFor(rpg, cat)` adds the weapon's OWN pot; `prog3PoolShared` adds
  every weapon's. So every surface that reads them is right with no change
  of its own: the old Points tab (`HeroExpanded`'s `laneAvail` /
  `sharedAvail` through `combatPools`), the ui2 Combat pages, the stepper's
  most (`statWindow`), the + of each stat.
- **Bro · Power** (the default menu, `?menus3`): its draft is
  `src/game/menus3Power.js`, the worker's order played step by step (lane,
  own free, spare; Body: shared, free, spare). Its points line: one gold
  pill a pot, "6 points: Body or Sword" (Power's own words).
- **The old Points tab** (`?menus3=0`): the head's label and tip say "6
  points: Character or Melee"; its frames' numbers already hold the pot.
- **The banner**: `prog3_level`'s `freeBy[skill]` less what the page held
  (read before the stamp): "Melee Level · +6 points". A level below your
  best gives lane points: no words added.
- **The badges**: `heroModel.unspentPointsTotal` + `prog3Free`; a weapon
  chip (`combatSkill`) + its own `prog3FreeBy`.

## "mp-prog3"

The spec names `mp-prog3`; there is no such file. The scenario that seeds
points by the worker's own deal on the default Points page is
`mp-menus3power` (the Test panel's combat deal, which follows the switch
since PR 2): it now reads `caps.sixPoints` and expects the pot when it is
on (both stages from the Sword's pot, the line "n → n-2 points: Body or
Sword" once, Apply takes two from `free`), today's two pots when it is off.
`BT_QA_SIXPOINTS=0` runs it with `sixpoints: false` thrown.

## The dodges, planted by hand (each RED)

mirror-audit 12b (the page's draft played against the worker's
`_handleProg3Allocate`, 160 blocks, stage by stage):
1. a lower weapon's + lit by another weapon's pot (the draft) -> FAIL
2. ~~`free` read with the cap off (`prog3FreeBy` ungated) -> FAIL~~ the
   rule turned at sitting 81's hold (v2.3.6982, part 11): the cap off, a
   block carrying `free` reads it; planted back, the old gate
   (`if (!_sixPoints) return 0;`) -> FAIL (the cap-off read, and the
   level-40 sword under `sixpoints: false`: page 0/0, worker 234/234)
3. a spend predicted past `free` (the pot not taken down) -> FAIL
4. a weapon's count holding every weapon's pot -> FAIL
5. a Body point drawing the pot before shared -> FAIL
6. a Body point ignoring the weapon in hand -> FAIL
7. the Body count without the pot -> FAIL

`six-points-page` (tools/guards; the plants run every time): D1 the dealt
pot hidden with the cap off (was "`free` shown with the cap off": turned at
sitting 81's hold); D2 the + of a lower weapon lit by `free`; D3 the
banner reading the old pools; D4 the pot said twice.

(The play's first cut proved nothing: its random numbers came from a float
multiply whose low bits were gone, so no block held a free point. It now
counts what it drew and fails a play that never reached the pot.)

## Runs (on the test box, a local worker of this branch)

- `mp-menus3power`, the cap ON: 29 of 29 (upright 390 x 844 touch, sideways
  844 x 390, a computer 1280 x 800): the deal is the Sword's pot (no lane,
  no shared), both stages draw it, the line says it once, Apply takes two.
- `mp-menus3power`, `BT_QA_SIXPOINTS=0` (`sixpoints: false`): 29 of 29,
  today's two pots.
- The picture: `docs/shots/pts-pot-before-after.webp` (390 px each, the
  same moment, two points staged on Sword): before "Sword points 12 → 10",
  after "24 → 22 points: Body or Sword".

## Found

- With `sixpoints: false` thrown on the new worker, a re-dealt character's
  free points stay spendable at the worker (PR 2) but the page shows them
  nowhere (the card's rule: no `free` without the cap). Flagged.

# ART part 8 (v2.3.7095): does a ground picture take the game's light?

The card: `docs/plan/cards/ART.md` part 8. The plan: `docs/ART-REMAKE-PLAN.md`
11c job 4. Why: the owner's first painted meadow, in the game on the trial
(part 7, `ART-paintedground.md`), had a third of today's grass's light and
dark, and only 1.6% of it took a step of the game's light (35% for today's
grass): *"Fine but still looks flat"*. The owner then decided *"Change now"*
(06:19 UTC 2026-12-03): every ground is to be painted again, so each new
picture is now measured where it is made.

## What was built

- `public/tools/style/groundMeasure.js` (pure, on RGBA): `measureGround`
  gives
  - **light and dark**: the brightness's spread (standard deviation, 0 to 1);
  - **takes the light**: the share of pixels whose brightness steps from its
    right or lower neighbour by more than LIT's gate (`GROUND_GATE`, 0.05 in
    `src/rendering/litShape.js`; the game lights a ground by these steps and
    reads a smaller one as grain); and the share over twice the gate;
  - **the grain**: the brightness slopes' coherence and the angle the grain
    runs at; noted as "runs one way" over 0.25 unless it runs up and down
    (blades of grass in a three-quarter view: today's grass, 0.23 at about
    -75 degrees, tiles well; the painted meadow, 0.29 at about -36: a faint
    diagonal grain);
  - **accents**: small spots far from the ground's middle colour (flowers,
    clover), counted;
  - **the verdict**: "too flat: ask again" under 0.08 light and dark or 20%
    taking the light (the plan's line), else "takes the light".
- **The Ground Studio** (`public/tools/ground/app.js`): each picture made in
  it shows the line under its thumbnail, measured once from its finished
  tile (unpacked, read, let go), in amber when flat with a hint for the next
  prompt.
- `tools/art/ground-measure.mjs`: the same for files (every picture the game
  lays when given none).
- The suite `server/test/ground-measure.test.mjs`: the gate held to LIT's;
  today's grass 0.116 and 35%, takes the light; the same grass softened
  reads flat (the planted fault); a diagonal grain runs one way and an
  upright one does not; twelve flowers are twelve accents.
- `tools/qa/ground-studio.mjs` (not on CI): a picture put in through the
  page's file input shows the line. Six of its older checks fail on main
  as they do here (names from before the BroTown rename and the edge pieces
  put away): not this part's.

## The numbers

| picture | light and dark | takes the light | verdict |
|---|---|---|---|
| today's grass A / B | 0.116 / 0.107 | 35% / 37% | takes the light |
| the painted meadow (trial) | 0.041 | 2% | too flat: ask again (and a diagonal grain) |
| BroTown's yards A / B | 0.046 / 0.062 | 3% / 7% | too flat |
| Main Street A / B | 0.059 / 0.062 | 7% / 7% | too flat |
| the town square A / B | 0.092 / 0.094 | 16% / 15% | too flat |
| the road A / B | 0.042 / 0.043 | 4% / 5% | too flat |
| the boardwalk A / B | 0.109 / 0.122 | 6% / 8% | too flat |
| gravel A / B | 0.119 / 0.112 | 31% / 18% | takes / too flat |

**Of today's 100 pixel pictures, 53 read "too flat" by the plan's line**:
the smooth ground of the town (yards, street, road, square, boardwalk), the
waters (drawn by the game anyway), and many of the cold and misty lands.
So the line is strict: today's world takes the game's light in its grass,
its rocks and its lava, and much less in its smooth ground. That suits the
remake (a painted ground is to have "strong light and dark at the small
scale", plan 3c), and it says what part B (the game's light on painted
ground) has to answer: either every painted ground clears the line, or the
light reads a softer step for them.

The orchestrator (part 71), on this flag: keep the plan's line for NEW
painted pictures; the Studio's hint says it is a line for new pictures, not a
verdict on the old ones.

`node tools/art/ground-measure.mjs` prints the whole table.

# OG part 22: your name plate clear of the bro (v2.3.6942)

The owner, about 02:45 UTC 2026-12-02: "Also move the player name plate down a little it's occluding the character" (the third ask: v2.3.6930 under the feet, v2.3.6934 a third lower).

Measured with `tools/qa/mp/shot-plategap.mjs` (BroTown, 390 x 844 at 2x, world scale 0.474; one plate unit, the uiLayer's, = 0.593 screen px). Gap = the plate's top edge minus the lowest pixel the bro (or his board) draws, screen px; negative = the plate covers him.

| pose | before (v2.3.6934, plate at 29 units) | after (v2.3.6942, 55 units; 66 on the board) |
|---|---|---|
| standing, facing down / up | -8.8 | +6.6 |
| standing, facing left / right | -8.3 | +7.1 |
| walking down | -10.8 | +4.6 |
| walking up | -10.3 | +5.1 |
| walking left / right | -11.8 | +3.6 |
| on the board, standing | -17.3 | +4.6 |
| on the board, rolling | -18.3 | +3.6 |
| a jump | lifts the feet (away from the plate) | same |
| a swing | not taken: the fresh character has no weapon (the auto attack did not swing) | same |

The rule (`src/rendering/ownPlateFx.js` `ownPlateFeetY`): the plate's top = the standing south boots' row in the uiLayer's units (`_feetOffsetUnits(_STAND_SOUTH)`, about 41.6, divided by the uiLayer's scale so a tall build's lower boots count) + 13 (`OWN_PLATE_CLEAR`: the walk's lowest pixel about 5 under the standing boots, the plate's rim about 1.4, a gap) + 11 on the board (`OWN_PLATE_BOARD`: the deck about 16 under the boots). The plate moved down 26 units (about 15 screen px) on foot, 37 (about 22 px) on the board.

With the bro where the camera keeps him (about 300 px down an 844 px screen) the plate's top is about 340 px down, some 135 px above the controller's housing.

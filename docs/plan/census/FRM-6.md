# FRM part 6: working a plot in town (v2.3.7005, card FRM PR 5)

Branch `claude/frm-work`, base `claude/frm-seeplots` (#2510), with
`claude/frm-shovel` (#2505, head bbe1c27) and main (b5d454a's parent ac90332)
merged in. The gatekeeper's: the page's `farm_act` with `spots` through the
action door, and the shovel's bag reading.

## What it does

The owner, in BroTown or the commons, with a shovel: a faint square on the
grass a half cell in front of the boots, and the farm's own button says Dig
(E on a computer; the right stick wears the spade). A press digs behind a
short "Getting your tools…" hold the first time in a session (the farmer's
moves are made), then Plant (the seed picker as on the farm), Water,
Fertilize, Harvest by the same button, the stick, E or a tap on the plot.
Beside the step, Fill in on a plot not planted. Another player sees the plot
and its crop, and has no square and no button over it. The Feed & Seed sells
the shovel (20, one at a time); the bag draws it with the dig picture;
Farmer Bro's errand shows it among what he hands you.

## Files

- New: `src/game/townWork.js` (the step loop), `src/game/farmTools.js`
  (where the farmer's moves are wanted and drawn), `src/data/say/townPlot.js`
  (the words).
- `src/game/townPlots.js` (digAheadCell, plotChoice, plotOrdinal; `rough`),
  `farmWork.js` (`fill`; townSoilOf), `farmTrip.js` (holdTownTools, the farm
  veil, gateCap), `farmWalk.js` (leaves a town step alone), `farmFeedback.js`
  (the refusals; the harvest flies from the town plot), `desktopControls.js`
  (stick and E), `deskKeys.js` (USE_KEY).
- `src/ui/mobile/FarmBedPrompt.jsx` (the town's step and Fill in),
  `farmBus.js` (actTown), `FeedSeedPanel.jsx` and `say/feedSeed.js` (the
  shovel's row), `InventoryPanel.jsx` / `itemCategory.js` (the bag),
  `gameSystems.js` (farm_1).
- `src/rendering/townPlots.js` (the dig square; rough is dug earth; "Your
  plot (k of 6)"), `effectsRenderer.js` (three zone gates through
  farmTools.js), `preloadAnimations.js` (`?farmtools=login`).
- `src/ui/BroTown.jsx`: calls only (the tick on the farm step's line, the
  ex code's zone, the tap, the computer's press target); its code lines and
  statements held (four-lines).
- Guards and tables: town-plots.test §7 (and 3b re-pointed), the switch row
  `?farmtools`, systems (two files to skills), the state ledgers, states.mjs
  `town-plot` and its packet, UI-DESIGN-NOTES, the spec's §7/§8 "as built".

## Found

- PR 4's page dropped a harvested town plot (`rough` was not in
  PLOT_STATES; town-plots.test 3b pinned it): after a harvest the plot read as
  grass on the page while the worker held it yours. Mended here.
- The hoe's stand spot sits low in a plot, so after a dig the cell "a half
  cell in front of the boots" was the plot below (mp-farmanywhere 2i, first
  run): the worked plot stays aimed at until you step off.
- Two phones' pages in one browser: the one behind draws few frames, and
  Playwright's own tap waited for stable frames until its timeout. The test
  touches the button's middle once it is on top there (a real touch).

## Flags (what I did / the other way)

| What I did | The other way |
|---|---|
| No shovel: the button still says "Dig: needs a shovel" on grass you could dig, and a press says where to get one (no square; the stick and E leave it) | Part 1's text: nothing at all without the shovel (a character from before v2.3.7003 holds none and sees nothing anywhere) |
| The stick's tap digs on diggable grass with the shovel (the card) | The button and E only, the stick always attacks |
| The hold is the zone's loading screen, "Getting your tools…", capped by the zone gate's cap (15 s of nothing new) | A smaller in-world "getting your tools" with the feet held |
| Farmer Bro's first line only adds "and a shovel" (300 characters at most) | A second line on what the shovel is for |

## Left

- The full `mp-heldsweep` run over the hold (a load in play): not run; the
  sample is the phone test's hold. Offered.
- `docs/plan/census/words.md` and `caps.md` not re-written (their makers need
  the whole history).

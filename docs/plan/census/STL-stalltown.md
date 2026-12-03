# STL part 1 (v2.3.7060): the stall town, a preview

The card: `docs/plan/cards/STL.md`. The address:
`https://claude-stl-stalltown.gamedev-aix.pages.dev/?stalltown` (the PR's
preview; on `main` once merged, the game's own address with `?stalltown`).

## What the owner sees

BroTown on the short preview world with no buildings: the town's dirt streets
and its square, and on the square a market of twenty stalls in six rows of
four columns (the middle two rows keep their outer stalls only: that is the
open square), every townsperson standing still in front of his own stall,
Mayor Bro in the middle of the square. Who stands where, north to south (west
to east), grouped by trade as the live town's districts are:

| row | stalls |
|---|---|
| 1 | Guildmaster Gary, Postmaster Pete, Blacksmith Bro, Woodworker Bro |
| 2 | Beastmaster Bro, Sterling (Bank), Glint (Gem Works), Gavel Greg (Auction) |
| 3 | Lil Bro, (the square: Mayor Bro), Bean |
| 4 | Tourist Terry, (the square), Old Man Reel |
| 5 | Slim (Saloon), Ace (Gambling Den), Benny (Hotel), Sheriff Buck |
| 6 | Chef Blaze, Farmer Bro (Feed & Seed), Diego (General Store), Deed Dave (Land Office) |

Sizes: columns 140 game px apart, rows 150 (an upright phone shows about
585 across; a tap circle is 44 CSS px, so two must stand 132 game px apart
not to overlap). The stall picture drawn 112 x 84 game px behind each.

## The measurement (the test box, Chromium at 390 x 844 CSS px, upright)

`tools/qa/mp/mp-stalltown.mjs`, the player standing in the middle of the
square (on the test box, not yet on the owner's phone):

- **21 of 21** townsfolk wholly on the game's picture above the band at the
  bottom (figure and name plate).
- **0** tap targets overlapping (the nearest two tap points 90 CSS px apart;
  88 is touching).
- **12 of 21 with nothing of the page over them.** The top row (Guildmaster
  Gary, Postmaster Pete, Blacksmith Bro, Woodworker Bro) is under the top bar
  and the hero's card; the bottom row (Chef Blaze, Farmer Bro, Diego, Deed
  Dave) behind the controls; on a first visit the "Talk to Mayor Bro" note
  covers Glint and the yellow arrow part of the Mayor. Measured by
  photographing the frame with and without the page's layers (a box more than
  a quarter different is covered).
- **1 of 21 answers a tap from the middle** (the Mayor): a tap talks from 300
  game px (BroTown NPC_TAP_REACH), and no market of 21 a clean tap apart fits
  inside that (about nine would). A few steps reach each stall; the test taps
  Sterling (the Bank's window opens) and Ace (his coin flip) from in front of
  their stalls.
- The phone draws 0.474 CSS px a game px upright (822 game px across): the
  brief's 585 was the width before the view was zoomed out. The layout is
  spaced for it: columns and rows 190 game px apart.

So: everyone fits on the picture a clean tap apart, but the top bar and the
controls hide two of the six rows. Room for all 21 in the clear means fewer
stalls, overlapping taps, or less of the screen given to the top bar and the
controls: the owner's call.

The picture: `tools/qa/mp/out/stalltown-phone.png` (written by the scenario,
not committed).

## What works in the preview, and what does not

Works (the page opens it): every townsperson's tap -- quests (the Mayor's,
Lil Bro's, the Beastmaster's, the tour's), the keepers' windows (each
building's window opens from its keeper, his stall standing in for its door:
the forge, the bench, the Feed & Seed, the Bank's window, the Saloon, the
Cookhouse, the Gem Works, the Post Office, the Land Office, the Hotel's hall,
the Guild Hall, the Sheriff, the Auction House), Diego's shop, Ace's coin
flip. Each stall also brings up the building's Enter button within reach, as
a door does.

Does NOT work, because the WORKER checks the live town's places and the
worker is not changed for a preview:

1. **The Bank's deposits and withdrawals.** The window opens, but the worker
   only accepts them standing at the live Bank's door
   (`server/src/bank.js` BANK.DOOR): in the preview you are refused.
2. **The Hotel's rest.** The worker pays a rest only near the live Hotel's
   door (`rest.js` REST.HOTEL): refused in the preview.
3. **Lil Bro's race.** The worker starts a race only near Lil Bro's live spot
   (`race.js` RACE.START): he stands at his stall here, so it will not start.
4. **Farming in town.** The town's plots are a baked map of the live town's
   ground (`farmspots.js`, the dig mask): you can dig where the live town lets
   you, not where the preview's ground looks open (where a live building
   stands, the worker still says no).
5. **The noticeboard.** It is found near the Town Hall's door; in the
   preview that is the Mayor's spot, and the square's board stands in its
   corner further off, so tapping it may not open the town board.
6. **The live town's other places** (the depot, the mill, the dungeons' doors
   and the safe ground's edge) are the live town's; the preview's streets end
   at a gate a little nearer than the live one.

Nothing here touches the live game: the standard plan and both bakes are
byte-identical (test-world-core green, no re-bake), nothing under `server/`
but the new suite, nothing in `src/networking/` or the wire.

## Flags: what I did / the other option

1. No buildings, a market round a small square, the Mayor in its middle /
   keep the Town Hall as a centrepiece.
2. All 21 at a stall, on one upright screen's picture, a clean tap apart
   (190 x 190 game px) / packed closer, so more stay clear of the top bar and
   the controls, their taps overlapping.
3. Standing still, no walk or work pose / their days' walks (card OG owns
   the poses).
4. One stall picture for every stall, the existing one
   (`public/sprites/props/market-stall.png`, the retired town's; full colour,
   not cut to 256: 0.75 MB on the chip, loaded only in the preview, drawn 150
   x 112 game px behind each) / a picture per trade, which the owner would
   supply.
5. Each building's door is its keeper's stall (so the keepers' windows work
   through their doors, and the Enter button shows at each) / no doors at
   all (the keepers' windows would not open).
6. The market's middle at the world's centre (the live Town Hall's plot) /
   anywhere else on the square.

## Hand-over state

PR 1 built in the lean order: suite (`server/test/stall-town.test.mjs`),
phone test, card, these notes. The files: `src/game/stallTown.js` (the rule),
`src/data/stallTownRows.js` (its table), `src/game/stallTownPage.js` (the
page's side), `src/rendering/stallArt.js` (the picture and the stall's
sprite); calls only in `BroTown.jsx` (`_spawnWheelNpcs`),
`entityRenderer.js` (`_updateNPCs`), `wheelTrial.js` (the doors at
`ready`), `townsfolkDay.js` (`folkWalkWanted`), `preloadAnimations.js`;
`plan.js` `stallTownPlan`, `placing.js` `mayorSpot`; `wheelSize.js`.

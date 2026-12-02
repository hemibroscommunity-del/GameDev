# Card FRM: farming anywhere in BroTown (the owner's request, 2026-12-02)

**The owner's words, 2026-12-02, in order:**
1. about 06:25 UTC: *"I'm thinking of allowing farming anywhere in Brotown
   just dig up wherever with a shovel and do normal planting process."*
2. asked ONE question by the orchestrator (BroTown and its safe commons
   only, recommended, or the whole world?), about 06:33 UTC: *"Yees go
   recommended."*

**Purpose:** the owner, on their iPhone in BroTown or the commons, takes a
shovel, digs a plot on open grass, plants, waters, fertilizes and harvests it
exactly as on the farm, and sees it there the next day; a second phone sees
the plot grow and cannot touch it. Roads, the square, water, doors, buildings
and the spokes' lands refuse a dig. Nothing on the farm trip changes, and
nothing a player owns today is lost or moved.

**The design:** `docs/specs/farm-anywhere.md` (part 1 for the owner, part 2
for you). Every reading below is from it; where this card and the spec
differ, ask the orchestrator before building.

**Tags:** 7000 to 7019, one a PR, in order. 7000 is the design (this card,
the spec). The PRs below are 7001 to 7005; 7006 onward for a part the owner
adds.
**Model and effort:** per PR, below. Helpers (the cheapest model, low) for
phone runs and repeat runs (`finish.md` part 6, rule 3).
**Read:** `CLAUDE.md`; `docs/plan/finish.md` parts 5 and 6 (they bind you);
`docs/specs/farm-anywhere.md`; `docs/specs/farm.md`, `farm-walk.md`;
`docs/ARCHITECTURE-HANDOFF.md` rules 1, 2, 7 to 12, 19, 27 (PRs 2 and 3);
TRAPS §6, §9, §150, §182, §218, §316, §343.
**You hold, alone:** `server/src/farm.js` (and a new `server/src/farmspots.js`
if you split it out), `tools/world/bake-wheel-spawns.mjs` (the dig mask's
part), `server/src/wheelspawns.js`, `wheelspawns1.js` (by the bake only), new
`src/data/wheelDig.js` (by the bake only), `src/data/farmCrops.js`,
`src/game/farmWork.js`, `src/rendering/farmWorld.js`, `src/ui/mobile/farmBus.js`,
the Feed & Seed window (`FeedSeedPanel.jsx`), new `src/game/townPlots.js`,
new `src/rendering/townPlots.js`, new `tools/qa/mp/mp-farmanywhere.mjs`,
`docs/specs/farm-anywhere.md`. A call (not logic) in `BroTown.jsx`,
`gameEvents.js`, `wsClient.js`, `preloadAnimations.js`.
**Browser:** light in PRs 1 to 3 (none), heavy in PRs 4 and 5. One browser
job at a time.

## The readings chosen for you

Each is the spec's; listed so no builder guesses.

- **Where**: the safe ground only (`_wheelSafeAt`), on the baked mask
  (spec §1): open grass and the town's yards; never a road, street, square,
  footpath, bridge, sand, water, an object that stops a walk with 24 px
  round it (a thing you walk through, the flowers, is dug over: the
  orchestrator's reading for "dig up wherever", 2026-12-02), or within
  192 px of a door, a keeper, the mayor, a commons node, a dungeon mouth,
  the arrival point or a named place of the commons. The mask is BAKED by
  `bake-wheel-spawns.mjs` (never a map on the worker), one bit a cell, both
  Wheels.
- **The grid**: a cell is one plot, 128 x 112 game px, numbered `j x cols +
  i` from an origin given as an offset from `WHEEL_CENTRE`. No Wheel
  coordinate in any code or test (QA reads `H.wheelGeom()` and the mask).
- **Whose**: yours alone to work; everyone sees it; nobody tramples
  (plots never block a walk) or harvests another's.
- **How many**: `FARM.SPOTS_FREE` 6 for everyone, `SPOTS_MAX` 25 (the Land
  Office's later steps, not this card). The farm's six beds are untouched
  and do not count.
- **Storage**: `farmhub:<long>:<n>`, sixteen sectors a Wheel size, read in
  one bounded `get` once a room's life; `farm:<pid>` and `FARM.V` (3) do not
  change; nothing migrates. A newer sector is refused whole.
- **The shovel**: bag key `farming_shovel`; `farm_1` grants one on accept;
  the Feed & Seed sells one (20 coins, one at a time, `have` if you hold
  one) through `farm_buy`; kept through death; never in Diego's tables. Its
  bag picture is `/ui/controls/farm-dig.webp`. No new art, no new sound.
- **The ops**: the farm's five on `spots`, plus `fill`. Every town dig needs
  the shovel; a fill needs it and a plot that is not planted. The rules of
  planting, watering, feeding and harvesting are today's, run by the SAME
  op code as the farm's beds (targets resolved first, then one op branch).
- **Reach**: 200 game px from the cell's centre to the worker's own x, y;
  a test-mode character skips it; nothing else asks test mode.
- **The wire**: `farm_look` in, `farm_spots` out (to the asker, and each
  change to the others in zone `wheel` within `WHEEL_SAFE_R + 1600` of the
  centre), `farm_act` gains `spots`; `farm_state` gains `spots` (yours).
  Nothing on the tick. The cap `farmspots` is a COUNT: 1 the plots, 2 the
  shovel's sale.
- **The kill switch**: `farmspots: false`.
- **Memory**: the plot pictures at login (colour numbers, ~2 MB, the line
  raised by what it measures); the farmer's moves behind a ~1 s hold the
  first time a town step starts in a session, freed on leaving the safe
  ground; `?farmtools=login` loads them at login instead (the owner's choice
  8). Sprites only for plots within a screen and a half; one timer for the
  next crop stage; the dig square and the Dig button through
  `drawOnChange.js`.

## PRs, in order

1. **(7001) The dig mask, baked.** Model: the strong model, high.
   - Files: `tools/world/bake-wheel-spawns.mjs` (the mask's rules, each a
     named function, and `--shot`), `tools/world/test-world-core.mjs` (the
     census of the hub's named places, the mask's own checks), the generated
     `server/src/wheelspawns.js`, `wheelspawns1.js` (`WHEEL_DIG`), new
     generated `src/data/wheelDig.js`, `server/test/mirror-audit.test.mjs`
     (the two copies), `docs/shots/farm-anywhere-dig-mask.png`, the spec's
     §1.
   - Nothing reads the mask yet. Re-bakes BOTH Wheels (the law), so its
     merge deploys the worker (a table nothing uses): say so.
   - Laws that bite: the world's bakes (both Wheels, `--check`); mirrors;
     no Wheel coordinate in code.
   - Checklist rows (CLAUDE.md §8): a change to the Wheel's plan or objects
     (a re-bake of both Wheels; `wheel-bakes`).
   - Done when: `--check` passes on both Wheels and fails when a hand edit
     flips one bit; the picture shows the town's roads, square, pond and
     every building's steps in no green and the open commons green, and the
     orchestrator has shown it to the owner; these plants go red in the
     bake's suite: a cell on a street, a cell whose corner pokes past the
     safe edge, a cell touching a tree's footprint, a cell 100 px from a
     door's foot, a named place of the commons left off KEEP_CLEAR.
   - **Gatekeeper** (`server/src`).
2. **(7002) The town's plots on the worker.** Model: the strong model, high.
   - Files: `server/src/farm.js` (targets resolved first; the town's
     checks; `fill`; the reach; the broadcast) or a new mixin
     `server/src/farmspots.js`; `server/src/wire/in.js` (`farm_look`;
     `farm_act`'s `spots` in `trust`), `server/src/wire/out.js`
     (`farm_spots`), `server/src/join.js` (`farmspots: 1` on its OWN new
     line), `tools/guards/lib/capGates.mjs` (its own line), `server/src/liveops.js`
     (`farmspots`), `server/src/testmode.js` (the reach), `server/src/persistence.js`
     (the restart takes the plots back), `server/src/storagemarks.js`,
     `server/src/devtools.js` (`farmripe` ripens town plots),
     `docs/ARCHITECTURE-HANDOFF.md` (the `farmhub:` row),
     `docs/WIRE-PROTOCOL.md`, `docs/specs/farm.md` (the wire table),
     the spec's §2 to §5, new `server/test/farmspots.test.mjs`, the
     `cost-guard` lines, the switch table's row.
   - A test seeds the shovel by putting the record on file first (a join
     reads no `rpg*` claim).
   - Laws that bite: one write (the sector puts, then `_saveRpg`, one
     synchronous run; the plot turns before it pays); writes cost money
     (one row a dig, water or fill; two a plant, feed or harvest; none a
     look); deny by default (both rows, `trust` named); either side ships
     first (the cap, its count); `Object.create(null)` maps (TRAPS §6);
     every case awaited (TRAPS §182); the dying seconds (TRAPS §150);
     test mode; the bag door (no new call site, the EXPECT lines unchanged);
     no `list()` on a hot path (handoff rule 9).
   - Checklist rows: a message the server sends; a request the page makes
     (`farm_look`'s act row lands in PR 4 with the page that sends it: the
     worker's `in` row here); a server behaviour (cap and kill switch); a live
     flag (the switch table); a storage key (registry, marks); an honesty
     check (`_testMode` and its three lists).
   - Done when `farmspots.test` plays every row of the spec's §5 table and
     every refusal, and these plants go red by what the code does: the
     `_saveRpg` put moved after an await; the plot turned AFTER the
     harvest's pay (a resent harvest pays twice); `farm_look` answered from a
     `list()`; a dig on a cell whose bit is 0; a dig on another's plot; a
     fill of a planted plot; reach skipped without test mode; the cap on the
     old long line; the restart leaving a plot. `bot-lab` (a harvest path)
     and `cost-audit` run once; `farm` suite unchanged and green.
   - **Gatekeeper** (`server/src`, the wire, the bag).
3. **(7003) The shovel.** Model: the strong model, medium.
   - Files: `server/src/farm.js` (`farm_buy` of `farming_shovel`,
     `FARM.SHOVEL_PRICE`, `have`), `server/src/data.js` (`farm_1`'s
     `grantOnAccept`), `server/src/gathering.js` (`_keptThroughDeath`),
     `server/src/join.js` (`farmspots` to 2), `src/data/farmCrops.js` and
     `mirror-audit` (the price and the plot numbers), the shop's suite
     (Diego refuses it), `farmspots.test` (the buy, the grant, a death keeps
     it), the spec's §6.
   - Laws that bite: the gold door and the bag door (the farm's `farm_buy`
     roads, no new road); mirrors; a cap that grows gates by its count
     (TRAPS §9).
   - Checklist rows: a server behaviour (the cap's count); mirrors.
   - Done when the suites show: a new character accepting `farm_1` holds one
     shovel, never two; a buy with one in the bag is refused `have` and
     takes no gold; a death keeps it; Diego will not buy it; and these
     plants go red: the shovel in `FARM_SHOP_BASE`; `count` honoured past 1;
     the grant without `max: 1`.
   - **Gatekeeper** (`server/src`, gold, the bag).
4. **(7004) The page: seeing the town's plots.** Model: the strong model,
   high.
   - Files: `src/networking/wsClient.js` (`farm_spots` in the DIRECT
     switch), `src/game/actions.js` (`farm_look`), new `src/game/townPlots.js`
     (pure: a cell from a point, a cell's centre, the mask's bit, the reach
     ring, the soonest stage; node suite), new `src/rendering/townPlots.js`
     (the plots in the sorted world layer, only within a screen and a half;
     one stage timer), `src/rendering/preloadAnimations.js` (the plot
     pictures, colour numbers, behind the login screen), `farmBus.js` (the
     town's copy), a call in `BroTown.jsx` (its code lines do not rise),
     `docs/MEMORY-MAP.md` (the "town plots" row),
     `tools/qa/mp/memory-budget.mjs` (the line raised by what it measures),
     `tools/qa/mp/mp-farmanywhere.mjs` part 1, the QA probe
     `window.__btDigCells` (precheck `qa-handles`).
   - The small scatter under a dug plot (the flowers: the mask digs over
     what you walk through, PR 1) is hidden while the plot stands and comes
     back on 'Fill in', in the renderer's own way: no per-frame work, no
     structural change every frame in the big layers (TRAPS §218); a plot
     added or removed decides it.
   - Laws that bite: PRELOADING IS LAW; MEMORY IS BUDGETED (colour numbers,
     the line's MB and why in the PR body); the page's one thread (no layout
     read in a frame; nothing each frame: TRAPS §343); drawing (a plot added
     or removed is a structural change, rare: TRAPS §218); one way out of the
     page (`act()`).
   - Checklist rows: an animation or sprite (`preload-census`); a request
     the page makes (`action-door`); anything the memory check reads more of;
     a control that looks at the game's state on a clock (`mp-idlecensus`
     within its lines); a phone test (`world: 'wheel'`, its `lane`).
   - Done when part 1 of `mp-farmanywhere` (two phones, upright and
     sideways): a plot put on file for phone A is drawn on both at its cell
     and in its stage, a stage passing shows on both without a message, A's
     shows its timer and B's none; `mp-membudget`, `mp-idlecensus`,
     `playable` green.
   - **Gatekeeper** (`src/networking/`, the action door).
5. **(7005) The page: working a plot.** Model: the strong model, high.
   - Files: `src/game/townPlots.js` (the targeted cell, a half cell in front
     of your boots; what the button says), `src/game/farmWork.js` (`bedNext`
     for a plot, `fill`), the Dig, Fill in and step buttons (the farm's
     button, the right stick's tap, E on a computer, a tap on your plot),
     the dig square (`drawOnChange.js`), the farmer's moves' hold
     (`holdFarmUntilReady`'s pieces; freed on leaving the safe ground;
     `?farmtools=login`), the Feed & Seed's shovel row (caps.farmspots >= 2),
     the refusals' sentences (`taken`, `full`, `theirs`, `shovel`, `growing`,
     `where`, `newer`), Farmer Bro's words for `farm_1`, `deskWords()` for
     "click", `tools/qa/ui-review/states.mjs` and `docs/UI-DESIGN-NOTES.md`
     (the dig square and the plot's words), the switch table
     (`?farmtools=`), `mp-farmanywhere` part 2, the spec's §7 and §8.
   - Laws that bite: Touch (`touch-action: manipulation`, TRAPS §229;
     `swallowTapClick`, TRAPS §247); Desktop (`data-key` on its buttons, E
     in `deskKeys.js`); THE PAGE'S ONE THREAD (the hold is a load in play:
     `mp-heldsweep`'s sample, the full run offered).
   - Checklist rows: a screen or window (`states.mjs`, the notes); a
     `?name=` (the switch table); a bake, a load in play (`mp-heldsweep`
     within its budget); a phone test.
   - Done when part 2 plays with real touches, upright and sideways, and
     once `wide: true` with E: dig, plant, water, fertilize, `farmripe`,
     harvest, fill; the square never shows on a road, a door's steps or
     another's plot; B is refused at A's plot; with no shovel the button says
     where to get one; `mp-farm`, `mp-farmwalk`, `playable`,
     `memory-budget` green. Then tell the orchestrator: ready for the
     owner's phone, with the Pages preview address.
   - **The fast lane** if its diff holds to the screen (nothing under
     `server/`, `src/networking/`, the action door, gold, bag, login or wire
     code); otherwise the gatekeeper. Say which in the PR body.

Stop there. Plots nobody comes back to (the spec's "one thing left"), the
Land Office's town land, and the farm's beds retiring (choice 3's other way)
wait for the owner's word.

## More readings

- ONE system per PR; the spec is made true by each PR in its own part.
- No new art and no new sound: the shovel wears the dig picture; the steps'
  sounds are the farm's. A sound or effect found dormant stays off (TRAPS
  §305).
- The farm trip, `farm_home`, its beds and its suites are not touched; if a
  change to them seems needed, stop and ask.
- If the owner picks the other way on any choice in the spec's table, the
  orchestrator rewrites the reading here before the PR it touches starts:
  choice 2 (only you see) drops `farm_spots`'s broadcast from PR 2 and the
  second phone from PR 4; choice 3 (one shared count) adds a `FARM.V` 4
  migration of `farm:<pid>` to PR 2 (`docs/specs/migrations.md`); choice 8
  (moves at login) drops the hold from PR 5.

# Farming anywhere in BroTown (v2.3.7000: the design; card FRM)

> The owner, about 06:25 UTC 2026-12-02: *"I'm thinking of allowing farming
> anywhere in Brotown just dig up wherever with a shovel and do normal
> planting process."*
>
> Asked one question (BroTown and its safe commons only, recommended, or the
> whole world?), about 06:33 UTC: *"Yees go recommended."*

This page is the design, written as it will be once built. Nothing here is
built yet: card FRM (`docs/plan/cards/FRM.md`) builds it, one PR at a time,
and each PR makes its part of this page true. Part 1 is for the owner. Part 2
is for the builders.

---

## Part 1: how it plays (for the owner)

### What a player does

1. **Get a shovel.** Farmer Bro hands you one with his first errand (the
   carrots). Anyone without one can buy one at the Feed & Seed for 20 coins.
   It sits in your bag, is never used up, and you keep it when you die. It
   cannot be dropped, traded or sold to another player (v2.3.7008).
2. **Walk onto open ground** in BroTown or the commons around it: grass, or
   the bare earth of the town's yards. With the shovel in your bag and a
   plot to spare, a faint square shows on the ground just in front of you
   wherever a plot can go, and a **Dig** button comes up (on a computer, E).
3. **Press Dig.** You swing the hoe twice (the farm's own move) and a square
   of dug soil appears. It is **your plot**: the words over it say "Your plot
   (1 of 6)".
4. **Then farm it exactly as on your farm:** Plant (pick a seed), Water,
   Fertilize, wait, Harvest. Over the plot float its timer and its next step,
   in the same pictures and words as on the farm. Crops grow while you are
   away, nothing withers, and the harvest goes to your bag with its Farming
   XP.
5. **After a harvest** the plot is rough soil again, still yours. Dig it
   again to replant, or press **Fill in** (with the shovel) to turn it back
   to grass and get the plot back to use somewhere else.
6. **Everyone sees your plots** and your crops growing. Only you can work
   them: nobody else can dig, plant, water or harvest them, and walking over
   a plot does it no harm.
7. **Your farm is untouched.** The farm you travel to keeps its six beds,
   its crops and everything else, exactly as today. The town's plots are six
   more.

### Where you cannot dig

The square simply does not show, and the Dig button does not come, on:

- roads, streets, the town square, footpaths and bridges;
- water, the pond's shore, and anything outside the town and the commons
  (the lands of the spokes stay wild);
- buildings, trees, rocks, fences and every other thing that stands on the
  ground, with a little room round each;
- the steps of every door, where the townsfolk stand, the dungeon's mouth,
  the copper and tree spots of the commons, and the place you arrive at;
- another plot (anyone's).

### The choices made, and the other way

Each is what this design does, then the other way it could go. The owner can
pick the other way on any of them; the card says which PR it changes.

| # | What I chose | The other way |
|---|---|---|
| 1 | **Where:** open grass and bare earth in BroTown and the commons. | Roads and the town square too. |
| 2 | **Who sees:** everyone sees your plots and crops; only you work them; nobody tramples or harvests them. | Only you see your plots (cheaper, but two players' plots could sit on the same spot unseen). |
| 3 | **How many:** six town plots for everyone (up to 25 later, when the Land Office sells land), beside the farm's own six beds. | One shared count of six: the farm's beds go out of use as their crops are harvested and every plot moves to town. |
| 4 | **The farm trip:** stays exactly as it is, beds and all. | Its beds retire (as in 3), and the farm keeps only its barn, hay bed and workshop. |
| 5 | **The shovel:** Farmer Bro's first errand gives one; the Feed & Seed sells one for 20 coins to anyone without; kept through death; never used up; Diego will not buy it. | Every character starts with one. |
| 6 | **Digging:** costs nothing but holding the shovel. A plot stays yours through every harvest; **Fill in** gives it back to grass. | A plot goes back to grass by itself after each harvest. |
| 7 | **Plots sit on a grid**, one bed-sized square each, so plots side by side line up into neat fields. | Dig at any point at all (messier rows, and every dig must check it overlaps nothing). |
| 8 | **Memory:** the plot pictures load behind the login screen for everyone (about 2 MB, measured in the PR). The farmer's moves (hoe, can, kneeling; about 5 to 6 MB) load behind a pause of about a second, "Getting your tools…", the first time you work a town plot in a session, and are let go when you leave town. | Load the farmer's moves at login for everyone (about 5 to 6 MB more for every player all the time). Then others also see you hoe and kneel; with the pause, a player who has not farmed this session sees you standing at your plot while you work. |
| 9 | **The rules of growing are today's.** Two changes the place forces: in town every dig needs the shovel (on the farm none does), and you must stand at the plot to work it (the farm's beds have no such check). | The farm's rule: no tool to re-dig a harvested plot. |

### One thing left for the owner

- **Plots nobody comes back to.** As designed, a plot is kept for ever, even
  if its player never returns. With you the only player that costs nothing.
  With many players the town could fill with forgotten plots. The other way:
  a plot nobody has worked for, say, 30 days goes back to grass (a ripe crop
  would be lost). Not built until you say.

---

## Part 2: the engineering

The farm as it is: `docs/specs/farm.md` (the worker's farm, `server/src/farm.js`,
`farm:<pid>`), `docs/specs/farm-walk.md` (the farm you walk, `farm_home`),
`docs/specs/farm-orders.md`. Everything here builds on them and changes none
of their rules unless it says so.

### 1. The dig grid and the dig mask (where a dig is allowed)

The worker has no copy of the map and must never build one (the plan is
about a second and 13 MB: `wheelzone.js`'s header). So the WHERE is baked,
once, from the plan, as the monsters' places, the nodes and the doors are:
`tools/world/bake-wheel-spawns.mjs` already builds the blueprint
(`buildBlueprint`), the ground (`materialMap`, `walkBits`), every placed
object (`placeObjects`, `footprintOf`) and the doors, and writes
`server/src/wheelspawns.js` (the long Wheel) and `wheelspawns1.js` (the
short one).

- **The grid.** One cell is one plot: `DIG.CELL_W` 128 x `DIG.CELL_H` 112
  game px (the farm's bed picture is 100 x 72 game px, `FARM_ART_BED_GAME`;
  the rest is room to stand at a plot's back, the farm's stand spot, and for
  a tall crop to rise into the plot above). The grid covers the square round
  the Wheel's centre that holds the safe ground (`WHEEL_SAFE_R`), its origin
  given as an offset from `WHEEL_CENTRE`, so no code or test ever writes a
  Wheel coordinate: a cell's centre is `WHEEL_CENTRE + origin + (i + 0.5,
  j + 0.5) x cell`, and a cell's number is `c = j x cols + i`.
- **The mask.** One bit a cell: 1 where a plot may be dug. A cell is 1 only
  if ALL of these hold (the bake's own rules, `DIG_RULES` and one named
  function each, `digInsideSafe`, `digGroundOk`, `digClearOfObjects`,
  `digClearOfSpots`; v2.3.7001, as built):
  1. its whole rectangle lies inside `WHEEL_SAFE_R - 64` of the centre (a
     plot never straddles the edge of the safe ground);
  2. every ground cell under it is in the town or the commons (never a
     spoke's land, whose first stage bleeds over the safe circle), on a
     swatch of the bake's ALLOW list: the commons' grass (`commons`, in the
     town too between its blocks) and the town's yards (`town-yard`); of the
     plan's open ground (`ground`), or a building plot's ground in the TOWN
     (`lot`: the town's yards are its plots' ground round the buildings; a
     camp's or a place's plot in the commons never is); never `street`,
     `road`, `plaza`, `gravel`, a footpath, a bridge, a landmark, sand or
     water; and every walk cell under it walkable (`walkBits`, and no
     islet's or rise's keep-out);
  3. no placed object that stops a walk within its rectangle grown by
     24 px: a building's WHOLE picture (so no plot sits behind its roof,
     hidden), anything else by `footprintOf` (trees, stones, bushes, stumps,
     haystacks, fences, props: `placeObjects`, sized from the catalog as the
     placer sizes them). A thing you walk THROUGH (no footprint, placing.js
     `FOOT` null: in the hub, the flowers) is dug over: the owner's "dig up
     wherever" (the orchestrator's reading, 2026-12-02: the small scatter
     under a plot is dug over, anything that blocks walking still refuses;
     `DIG_RULES.digOverWalkThrough`). The page hides it under the plot while
     the plot stands, and it comes back on 'Fill in' (§7, card FRM PR 4);
  4. none of these within 192 px of its centre: a door's foot
     (`doorSpots`: every building placed), Mayor Bro's spot (`mayorSpot`),
     every townsperson's spot (`WHEEL_TOWNSFOLK`), every resource spot
     (`WHEEL_NODES`), a dungeon mouth and its way back (`WHEEL_DOORS`), the
     arrival point (`lastplace.js` `_wheelArrival`: where a login and a death
     put you), the race's flags (`race.js` `RACE.FLAGS`); and within 64 px,
     each stop of a townsperson's walk (`townsfolkWalk.js`, a body's room).
     And the plan's named places of the hub, each its circle (or a rise's
     box) grown by 192 px: the bake's `DIG_KEEP_CLEAR` list (Bro Pond, the
     Mill Bridge, the Rail Depot, the Old Mill, the Arena, Prospector's
     Circle, and on the live Wheel the Snake Bridge and the Town Bluff). A census in
     `test-world-core.mjs` ("the dig mask") fails a named place of the hub
     (a pond, bridge, place, landmark or rise of the plan) that is not on the
     list. (`eventplace.js` places events, not ground: it names no place.)
- **What is written**, for each Wheel: `WHEEL_DIG = { cellW, cellH, cols,
  rows, origin: [dx, dy], count, bits }` (`bits` base64, one bit a cell, row
  by row: cell c's bit is byte `c >> 3` at `1 << (c & 7)`) into
  `wheelspawns.js` / `wheelspawns1.js`, and the same into a client copy
  `src/data/wheelDig.js` (both Wheels, keyed by `WHEEL_LONG`). 46 x 53 =
  2,438 cells, 305 bytes of bits a Wheel (408 as base64): no per-tile
  table, nothing that costs memory. As built (v2.3.7001): **136 cells on
  the live Wheel, 154 on the short one** (the commons' stones, bushes,
  stumps and haystacks hold much of its grass: with no walk-through
  exception 92 and 99; with stones, bushes and stumps dug over too, which
  would also need their walk-block lifted under a plot, 238 and 258). `mirror-audit` holds the two
  copies equal; `test-world-core.mjs` ("the dig mask") audits each Wheel's
  bits against the rules worked out again with its own lists, and its
  `--check` (and the bake's) fails a stale bake; the fast guard
  `wheel-bakes` fingerprints the mask's inputs (the townsfolk, their walks,
  the race's flags, the arrival) and each table's `WHEEL_DIG` text.
- **A picture for the owner**: `node tools/world/bake-wheel-spawns.mjs
  --shot` also writes `docs/shots/farm-anywhere-dig-mask.png`, the live
  Wheel's hub from the plan's ground colours, every placed thing dark, the
  diggable cells green, the doors red and the other spots kept clear orange,
  the safe ground's edge white (written only by `--shot`, never by the
  check).
- **A later re-bake** that turns a cell off (a new building where a plot
  is) STRANDS the plot, never deletes it: a stranded plot is drawn and
  worked as any other until it is filled in; once grass it cannot be dug
  again. Nothing a player owns is lost by a bake.

### 2. Storage: the town's plots

Why not in `farm:<pid>`: everyone sees everyone's plots, so the room must
know every plot of the town. Rebuilding that from every player's farm record
after a restart would mean listing the whole `farm:` prefix, an unbounded
walk the handoff forbids on any hot path (rule 9). So the town's plots live
in the room's own records, a bounded few, and `farm:<pid>` is not touched:
**`FARM.V` stays 3 and nothing migrates.**

- **`farmhub:<long>:<n>`** (new; rule 2's registry row, its storage marks),
  `long` the Wheel's size (5 the live one, 1 the short one: a room playing
  the other Wheel reads none of these plots and touches none), `n` 0 to 15:
  the grid cut into a 4 x 4 of equal sectors. Each record:
  `{ v, plots: { "<c>": { p, s, crop?, plantedAt?, readyAt?, water?, feed? } } }`,
  `p` the owner's `bp_` id, `s` one of `rough`, `tilled`, `planted` (the
  farm's own states), the rest the farm's own fields. A sector holds at most
  its ~130 cells, about 15 KB at most.
- **`v`** is the farm's shape number, stamped by what the plots hold
  (`_farmShape` over the sector's plots, the farm's rule, `FARM.V` its
  ceiling). A sector from a newer worker is refused whole: its cells all
  count as taken (no dig lands there), its plots are not sent, nothing is
  written to it, and an act on it answers `newer`. A later crop or field
  bumps `FARM.V` and both kinds of record follow it.
- **Read once a room's life**, lazily: the first `farm_look` or town act
  reads all sixteen in one `storage.get([...])` (bounded: never a `list()`)
  into memory, `this._farmHub = { long, cells: Map(c -> plot), byPid:
  Map(pid -> Set(c)), newer: Set(n) }`. Memory is only a copy (rule 11): a
  deploy loses nothing. Read back with `Object.create(null)` maps and
  own-key checks (TRAPS §6); `_farmHeal`'s rules per plot: a planted plot
  that cannot be read turns `rough` (never a free harvest); a plot with no
  valid `p`, or a cell outside the grid, is dropped back to grass.
- **A character restart** (`persistence.js` `_resetCharacterData`, which
  deletes `farm:<pid>`) also takes that player's plots back to grass: the
  sectors they touch are written in the same synchronous run as the
  restart's own deletes. (The beds and crops were bought with what a restart
  resets, the farm record's own reason.)

### 3. The allowance

`FARM.SPOTS_FREE` 6, `FARM.SPOTS_MAX` 25 (the farm's `FREE_BEDS` and
`MAX_BEDS`, the Land Office's later steps). Everyone has `SPOTS_FREE` today:
no stored number until the Land Office sells town land. A player's count is
`byPid.get(pid).size`. A dig past it is refused `full`. Nothing about the
farm's six beds changes or counts here (choice 3).

### 4. The wire

Both protocol versions: these messages ride as frames whatever the version;
none is a field on the tick (the tick builders are untouched, so
`tick-share` has nothing new).

- **`farm_look {}`** (client to worker; new `in` row, `trust: {}`; new row
  in `src/game/actions.js`): answered by `farm_spots` with the whole town,
  `{ all: 1, now, long, spots: [[c, s, crop, plantedAt, readyAt, water,
  feed, mine], ...] }`, `mine` 1 only on the asker's own plots. The page
  sends it after `state_sync` (cap on) and again each time it comes back
  within sight of the town (below). Counts against the farm's own minute
  (`_farmRateOk`). Writes nothing.
- **`farm_act { op, spots: [c, ...], crop? }`**: the farm's own message,
  with `spots` (town cells) in place of `beds` (farm bed numbers); a message
  naming both is dropped. Its `trust` gains `spots: 'request'`: whole
  numbers in the grid, each once, at most `SPOTS_MAX` (the door holds the
  form). Ops: the farm's five (`dig`, `plant`, `water`, `feed`, `harvest`)
  and one new, **`fill`**. The answer is `farm_state` as today, with
  `spots` (the asker's own plots, all of them) beside `did` and `err`, and a
  `player_state` when the bag changed.
- **`farm_spots`** (worker to client; new `out` row; wsClient's DIRECT
  switch, never processGameEvent): besides `farm_look`'s answer, a change
  `{ now, long, spots: [[c, ...] or [c, null] for grass] }` to every OTHER
  player in zone `wheel` whose own x, y (the worker's) lies within
  `WHEEL_SAFE_R + FARM.SPOT_SEE` (1,600 game px, a screen and a half) of
  the centre. Nothing as a crop grows: the page works the stage out from
  `plantedAt`, `readyAt` and the worker's clock (`farmBus.serverNow`).
- **The page's reach ring**: it sends `farm_look` when it crosses INTO that
  same ring (judged when its cell changes, never each frame: TRAPS §343),
  and between looks it keeps its copy current from `farm_spots` changes. A
  reconnect keeps the copy until the look's answer replaces it whole (no
  `REJOIN_SLOTS` row: the page never clears it at `state_sync`).
- **The cap**: `caps.farmspots`, a COUNT (TRAPS §9): `1` the town's plots,
  `2` the shovel sold at the Feed & Seed too. On its own new line in
  `join.js`'s caps and in `CAP_GATES` (TRAPS §316). The page offers nothing
  of this below 1 and no shovel row below 2.
- **The kill switch**: `farmspots: false` in the live flags un-advertises the
  cap, answers `farm_look` and every town act with `err: 'off'`, and keeps
  every plot as it is in storage (the farm's own `farm: false` closes both).

### 5. The worker's rules for a town act

In `farm.js` (or a mixin of its own, `farmspots.js`, if `farm.js` would pass
its size; either way one handler): `_handleFarmAct` resolves its targets
FIRST, into plot objects, from `beds` (the farm record, as today) or from
`spots` (the town). The op code below that is the SAME code for both, so
planting, watering, feeding and harvesting cannot drift, and the bag's and
gold's call sites are not multiplied (`bag-door`, `gold-door` EXPECT lines
unchanged, if the builder keeps one call site each).

For `spots`, before any op, each in order, a refusal answering `farm_state`
with `err`:

1. the farm is on, the cap is on (`off`); alive (the dying seconds: `dead`,
   TRAPS §150); in zone `wheel` and on its safe ground (`where`);
2. the cell is in the grid; its sector is not newer (`newer`);
3. **reach**: the cell's centre within `FARM.SPOT_REACH` (200 game px) of
   the player's own x, y on the worker. A test-mode character skips it
   (`this._testMode(ps)`; listed in `testmode.js`'s header, its spec and
   `test-mode` §8). Nothing else asks test mode: the cell being someone
   else's protects another player, and never does.

Then the op:

| Op | Needs | Does |
|---|---|---|
| `dig` on grass | the shovel; the mask's bit; the cell free (`taken`); a plot to spare (`full`) | claims the cell, `tilled` (one dig breaks the ground and tills it) |
| `dig` on your `rough` plot | the shovel | `tilled` (today's dig) |
| `plant`, `water`, `feed`, `harvest` | your plot | today's rules, unchanged (seeds, level, compost, the PvP fight lock on plant and feed, the bed turning before it pays) |
| `fill` | the shovel; your plot `rough` or `tilled` (a planted one: `growing`) | back to grass; the plot is free again |

- Someone else's plot: `theirs`. No shovel (the bag's
  `farming_shovel`, at least 1): `shovel`. A new `err` word the old page
  does not know reads as its "Could not", and the new page has a sentence
  for each.
- **One write** (handoff rules 7 and 8; CLAUDE.md "One write"): the touched
  sector records (one, or two where a message's cells cross a sector's
  edge) are put first, then `_saveRpg` when the bag changed, in ONE
  synchronous run, no await between; the plot changes before anything is
  paid (the farm's replay guard: a resent harvest finds a rough plot).
  Then `farm_state` to the actor, `farm_spots` to the others in sight.
- Farming XP, the quest's count (`_creditQuestObjective(.., 'farm', op,
  ..)`, so Farmer Bro's "water 3" counts in town), the orders: as today.
- The dev op `farmripe` ("Ripen my farm now") ripens your town plots too.

**As built (v2.3.7002, card FRM PR 2;** `server/src/farmspots.js`, the
suite `server/test/farmspots.test.mjs`**):**

- The refusal words, where the table above leaves one open: the reach and a
  cell the mask closes answer `where` (the page's one sentence for "not
  here"); a `dig` on another's plot answers `taken` (the dig row's "the cell
  free"), any other op on it `theirs`. A cell that is not a whole number of
  the grid (out of range, a fraction, a string), named twice, or past
  `SPOTS_MAX` cells is dropped, as a bad bed index is; a message with none
  left is answered `nothing` (TRAPS §284: the phone is answered). A look
  past the farm's minute is answered `farm_spots {err: 'rate'}`. In a drag across several cells, a cell refused for its
  own reason (`taken`, `theirs`, `where` from the mask) is skipped and the
  rest are worked; the answer carries the first such word as `err`.
- The targets are SLOTS (`get`, `set`, `room`): `_handleFarmAct` builds them
  from the beds or from `_farmSpotTargets`, and the op code below is one;
  water and feed write their plot back through `set` so its sector is
  marked. The bag's and gold's call sites are as they were (one each).
- The worker reads the mask with its OWN reader (`digOpen`, `atob` of the
  bits), never the bake's `digBit`; `farmspots.test` §1 holds the two equal
  on every cell of both Wheels and pins, through neither, that every open
  cell is inside the safe edge and 192 px clear of the arrival, the commons'
  resource spots and the dungeon mouths (the gatekeeper's sitting 79: a
  writer and `digBit` flipped together).
- The sixteen sectors' read that THROWS is not taken as an empty town (a dig
  would then write a sector over plots it never saw): the message's handler
  throws (the router logs it) and the next ask reads again.
- `farm_look` asks `_farmPs` (the dying seconds look at nothing, as
  `farm_open`).
- The restart reads the sectors (once a room's life) before its run of
  writes, and in that run puts each sector the player held, their plots
  grass; the others in sight are told.
- `farm_spots`' wire row names `processGameEvent` (where the page's default
  sends it today, with no case) until card FRM PR 4 gives it its direct case.

**v2.3.7009 (sitting 80's next jobs)**: a slot reads its cell when the op
runs, not when it was made (two digs of one cell on a cold room: the second
is told `taken`, and a slot never writes over another's plot); the dying
seconds are asked again after the first read; a restart with `farmspots:
false` leaves the town's plots as they are and reads nothing.

### 6. The shovel

- The bag key **`farming_shovel`**, beside the gathering tools'
  (`woodcutting_axe`, `fishing_pole`, `mining_pickaxe`). Its picture in the
  bag is the farm's own dig picture (`/ui/controls/farm-dig.webp`, the
  spade): no new art.
- **Farmer Bro's `farm_1`** gives one on accept, the way `wood_1` gives the
  axe: `grantOnAccept: [..., {kind:'inv', key:'farming_shovel', n:1,
  max:1}]` (server `data.js`, and the client's mirror of the quest table if
  it has the grant).
- **The Feed & Seed sells one**: `farm_buy { item: 'farming_shovel' }`,
  count 1 whatever is asked, `FARM.SHOVEL_PRICE` 20 coins, refused `have`
  when the bag already holds one. The farm's own buy path, its gold road
  (`farm_buy`) and bag road (`farm_buy`): no new road.
- **Kept through death**: `_keptThroughDeath` (gathering.js) keeps it, as it
  keeps the gathering tools (one predicate both death paths read).
- **Diego never buys it**: it is in neither `SHOP.BASE` nor
  `FARM_SHOP_BASE`, and the shop's suite proves a sale is refused (a free
  shovel he paid for would be a faucet).
- Mirrors: `FARM.SHOVEL_PRICE`, `SPOTS_FREE`, `SPOTS_MAX`, `SPOT_REACH`
  in `src/data/farmCrops.js`, held by `mirror-audit`.
- **As built (v2.3.7003, card FRM PR 3):** `farm.js` `_handleFarmBuy` sells
  `FARM.SHOVEL` at `FARM.SHOVEL_PRICE` (20), count 1 whatever is asked;
  `have` (no gold, nothing written) while the bag holds one; `coins` as any
  buy; `off` when `farmspots: false` (the sale goes with the plots).
  `data.js` `farm_1` grants `{kind:'inv', key:'farming_shovel', n:1,
  max:1}` on accept. `gathering.js` `_keptThroughDeath` keeps it (No man's
  land's `all` still takes it, as it takes the tools). `caps.farmspots` is 2
  (`farmspots.js` `_farmSpotsCap`). The mirror also carries `FARM.SHOVEL`.
  Suites: `farmspots.test` §13 (the grant, never two; the sale; `have`;
  `coins`; `off`; a death), `shop.test` (Diego will not buy it), `mirror-audit`.
  Plants, each red: the shovel in `FARM_SHOP_BASE`; `count` honoured past 1;
  the grant without `max: 1`; `have` skipped; not kept through a death; the
  sale not killed by the switch; the cap left at 1.
- Not this PR's: the client's quest table (`src/data/gameSystems.js`
  `farm_1`) does not yet show the shovel among what Farmer Bro hands you
  (display only; the page's PRs).

**v2.3.7008, a tool stays with you** (the LOOK "refuse", on the owner's
standing "continue recommended", 2026-12-03). The vault kept the shovel out,
but the ground took it: drop it, buy another, pick the first back up, and you
held two (the axe, rod and pickaxe the same). Now the ground, the trade
window, the old gift and an auction listing refuse a kept tool (`bank.js`
`_keptTool`, the vault's own list): "Your tools stay with you". A character
who already holds two keeps both (nothing is taken; `bag-keeptools.test` §5).
Kill switch `keeptools: false`: they move as before.

### 7. What it costs to run

- **Writes**: a dig, a water or a fill: one row (its sector). A plant, a
  feed or a harvest: two (its sector and `rpg:`), as on the farm today.
  `farm_look`: none. Standing and walking: none. `cost-guard.test` gets a
  line for each.
- **Reads**: sixteen keys, once a room's life.
- **Messages**: one `farm_look` each time a phone comes within sight of the
  town; one small `farm_spots` to each player in sight per change. Nothing
  on the tick; nothing while a crop grows.
- **The worker's memory**: one entry a plot (at most the grid's ~2,000).
- **The phone's memory** (`docs/MEMORY-MAP.md`: a new row, "town plots"):
  - the plot pictures: every soil and every crop's four stages, the farm's
    own pictures, as colour numbers (`paletteLoad.js`, the farm's way), loaded
    behind the login screen through `preloadWorldAnimations` (the
    preloading law), about 2 MB; `mp-membudget`'s line raised by what it
    measures, said in that PR's body;
  - the farmer's moves (`ensureStandIn('farm')`): behind a short hold the
    first time a town step starts in a session (choice 8; `?farmtools=login`
    loads them at login instead, so the owner can try both), let go when you
    leave the safe ground (`_freeFarm`'s way);
  - sprites only for the plots within about a screen and a half of you,
    rebuilt when your cell changes (a cache of a few cells, TRAPS §343),
    in the world's sorted layer (a plot is drawn at its foot and sorted
    with you); adding or removing one is a structural change, rare, never a
    frame's (TRAPS §218);
  - a crop's stage changes on ONE timer, set to the soonest next stage among
    the plots in view, never a per-frame look; the timer and next step over
    YOUR plot redraw once a second, through `drawOnChange.js`.
- **The scatter under a plot** (a flower, dug over: §1 rule 3) is hidden
  while the plot stands and drawn again when it is filled in, in the
  renderer's own way: decided when a plot is added or removed (a rare
  structural change), never each frame, and never a structural change every
  frame in the big layers (TRAPS §218).
- **The dig square and the Dig button** are worked out when the player's
  cell changes or the bag or the plots change, never each frame
  (`drawOnChange.js`). The cell targeted is the one a half cell in front of
  your boots (south: you stand at a plot's back, as on the farm).

### 8. What others see

Your plots, their soils (dug, wet, fed) and your crops' stages, as you see
them; no timer and no next step over a plot that is not yours, no name.
While you work, your move carries the farm's step (`ex: farm:<step>:<n>`, as
on the farm, no worker change); a phone with the farmer's moves loaded draws
you working, one without draws you standing (as an older phone does today).

**As built (v2.3.7005, card FRM PR 5: working a plot, the page):**

- `src/game/townWork.js` (beside `farmWalk.js`, the farm's): each frame the
  cell a half cell in front of your boots (`townPlots.js digAheadCell`) is
  arithmetic; what a press there would do (`S._nearPlot`, `townPlots.js
  plotChoice`) is looked at again only when that cell, the town's copy
  (`farmBus.town.rev`), the shovel or a second has changed (a crop turning
  ripe). `plotChoice`: grass whose bit is 1 with a plot to spare is Dig,
  the square only with the shovel (without it the button says "Dig: needs a
  shovel" and a press says where to get one; the stick and E leave it alone);
  a plot of yours its next step (`farmWork.js bedNext`, the farm's order) and
  Fill in on one not planted with the shovel; another's plot nothing.
- The presses: the farm's button (`FarmBedPrompt.jsx`, its town reading and
  Fill in beside the step; the step wears `data-key="E"`), the stick's tap and
  E (`desktopControls.js interactKind`, `runInteract`), a tap on a plot of
  yours within 150 game px (`tapTownPlotAtCss`, called by BroTown's bed tap;
  a computer's click on one is not a swing, `_deskPressTarget`). The step
  stands you at the plot's back as at a bed (the hoe's spot for a dig or a
  fill), plays the farm's moves and sounds (`fill` is the hoe and the dig's
  sound: `farmWork.js`), and sends `farm_act {op, spots: [c]}` through the
  action door when its time ends (`farmBus.actTown`); a move drops it unsent.
- The farmer's moves (choice 8): `farmTrip.js holdTownTools`, the farm's
  veil (the loading door's `farm` reason: feet held, the loading screen
  "Getting your tools…") until `ensureStandIn('farm')` is made or 6 s; the
  first town step of a session, and again after leaving the safe ground
  (`townWork.js` clears `S._townTools`, and the effects renderer frees them
  through `farmTools.js farmToolsWanted`). `?farmtools=login` makes them in
  `preloadWorldAnimations` and keeps them. Your step's `ex`
  (`farm:<step>:<n>`) is sent in the Wheel too (`farmMovesZone`), and a
  phone with the moves made draws a peer working there (`_drawPeerFarmer`).
- The dig square (`rendering/townPlots.js`): one Graphics, the bed's size,
  moved to the aimed cell and shown or hidden only when that cell changes.
  A harvested plot (`rough`) is dug earth (`farmWork.js townSoilOf`) and its
  words say "Your plot (k of 6)" with its next step.
- PR 4's page dropped a `rough` row (its `PLOT_STATES` held `tilled` and
  `planted`), so a harvested plot vanished from the copy while the worker held
  it yours: mended here (`PLOT_STATES` has `rough`).
- The refusals' sentences (`farmFeedback.js FARM_ERR_TEXT`): `taken`,
  `full`, `theirs`, `shovel`, `growing`, `where` (and `have`, a second
  shovel at the Feed & Seed); `newer` and `off` are the farm's own.
- The Feed & Seed's shovel row (`caps.farmspots >= 2`): one buy at 20, "You
  have one" while the bag holds it; the bag draws the shovel with the dig
  picture. Farmer Bro's `farm_1` shows the shovel among what he hands you,
  and his first line names it (300 characters at most: quest-lines 1c).
- Phone test: `mp-farmanywhere` part 2 (`QA_FA_PART=2` alone).

### 9. Tests (the card says which PR adds which)

- Server suites: `farmspots` (new): the mask read, every refusal, the six
  ops, one write (the puts in one run), the replay guard, a newer sector,
  the restart, the allowance, reach and test mode, the kill switch and the
  cap's count; `farm` stays green unchanged; `mirror-audit`, `wire-table`,
  `wire-audit`, `action-door`, `cap-gates`, `caps-audit`, `liveops` §8e,
  `storage-keys`, `storage-marks`, `test-mode` §8, `cost-guard`,
  `bag-door`, `gold-door`, `quest-door` (unchanged counts), the shop's
  suite (Diego refuses the shovel), `test-world-core --check`.
- Phone scenario `mp-farmanywhere` (`world: 'wheel'`, its `lane`; upright
  and sideways; once `wide: true` on a computer with E): a character put on
  file with a shovel walks to a diggable cell found through a QA probe
  (`window.__btDigCells`, the mask's cells near you, read off
  `H.wheelGeom()`, never a written coordinate), digs, plants, ripens
  (`farmripe`), harvests; a second phone sees the plot grow and is refused
  `theirs`; a road cell and a door's steps show no square; fill gives the
  plot back. `mp-farm`, `mp-farmwalk`, `playable`, `memory-budget` green.

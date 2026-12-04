# ART: making the stall town the LIVE town, the jobs in order (v2.3.7099)

**Not started until the owner says go** on the split and the layout (he has
not yet seen one stall in the game: `ART-forge-stall.md`). Written ahead so
that a builder can start the day he answers. The idea and the split:
`docs/ART-REMAKE-PLAN.md` part 13. The preview that exists: card STL,
`docs/plan/census/STL-stalltown.md`.

Read from the code on main at 0c36d8cb (2026-12-04). A builder confirms each
line against the code before starting: this is a list to work from, not a
substitute for reading `docs/ARCHITECTURE-HANDOFF.md`.

## Why this is not a preview's job

The stall-town preview changes only the page. The worker is the authority,
and it holds the live town's places as numbers of its own. Stand at a stall
that is not where the Bank's building stood and the worker refuses the
deposit. Everything below is that: each place the worker or the page reads
from the old town, and how it moves.

## What reads the old town

| what | where | how it is held today | what holds it to the plan |
|---|---|---|---|
| the Bank's door (deposits, withdrawals) | `server/src/bank.js` `BANK.DOOR` [1120, -117], reach `DOOR_R`; `_bankPlaceOk` | a number written in the file, an offset from the Wheel's middle | `tools/world/test-world-core.mjs`: equal to the door the ground worker places for the bank |
| the Hotel's rest | `server/src/rest.js` `REST.HOTEL` [436, 925.5], reach `HOTEL_R` 260 | the same | the same test, and that no other door is inside its reach |
| Lil Bro's race: the start, the flags, his path | `server/src/race.js` `RACE.START` [-260, 290], `FLAGS`, `LIL_PATH` | the same; the lap runs round the town's STREETS | the same test: the course is clear, on the town's ground, and the start is Lil Bro's spot |
| where you may dig a plot in town | `server/src/farmspots.js` reading `WHEEL_DIG` in `server/src/wheelspawns.js` and `wheelspawns1.js` | a BAKED map, a bit a cell, made from the plan by `tools/world/bake-wheel-spawns.mjs` | `server/test/farmspots.test.mjs`; the bake's `--check` |
| the noticeboard | `src/game/wheelNoticeboard.js` (the page): the post near the Town Hall's door, opening the Town Hall's panel | found from the placing | the page's own |
| each keeper and his window | `src/data/wheelBuildingDoors.js` `WHEEL_TOWNSFOLK`, `WHEEL_KEEPERS`; `src/game/wheelTownDoors.js` | offsets from each building's door | the stall town has its own table already: `src/data/stallTownRows.js` |
| the town's other places: the Rail Depot, the Old Mill, the gates, the edge of the safe ground | `public/tools/world/plan.js` | the plan | the safe ground's radius (`WHEEL_SAFE_R` 2937) does not change with the town's layout |

Not affected, checked: the dungeons' mouths (`WHEEL_DOORS`: out in the
lands), the monsters' places, the safe ground's size, where a player
appears.

## Three rules that shape the order

1. **Either side ships first** (CLAUDE.md part 5). The page is built by one
   system and the worker deployed by another, minutes apart. For those
   minutes a phone holds one town and the worker the other. So the worker
   must accept BOTH towns' places for a while, behind a live flag, and the
   page gates on a cap.
2. **A place flips whole** (plan part 11b). The plan, the placing, both
   bakes, the worker's places and the page's tables land as ONE change, not
   one a day.
3. **Every merge touching `server/` deploys**, and a re-bake deploys. Three
   deploys in all (jobs 2, 6 and 8), each in quiet hours, each a full check
   by the gatekeeper: none of this is the fast lane's.

## The jobs, in order

### 1. Finish the look on the preview (the page only; the fast lane)

The stall town as the owner will have it, still behind `?stalltown`: a
picture a stall, the tents and the kept buildings at the square's edge, the
five who keep no building standing in the square, the hanging pieces on the
materials table.

- **Proven by**: `mp-stalltown` reading every keeper in the clear on an
  upright phone (STL measured two of six rows under the top bar and the
  controls with 21 equal stalls); the owner's own look.
- **Deploys the worker**: no.

### 2. The worker's town places come from the bake, not from numbers in files

`BANK.DOOR`, `REST.HOTEL`, and the race's start, flags and path are written
by `bake-wheel-spawns.mjs` into the baked Wheel table from the plan's own
doors and spots, and the three files read them there. The same numbers as
today: nothing a player can see changes. After this, a change to the plan
moves every place at once, and the test that held them equal holds them by
construction.

- **Proven by**: `bank.test`, `bankretry.test`, `rest.test`, `race-door.test`
  and `race-page-door.test` unchanged and green; `test-world-core`'s three
  checks green; the baked values printed beside today's constants, equal to
  the last digit.
- **The dodge to plant**: a constant left behind in one file, still read.
- **Deploys the worker**: yes (a re-bake of both Wheels; their hashes move).

### 3. The race's new lap (a design the owner sees)

The lap's flags are the corners of the town's streets. A market has no such
streets, so the lap is drawn again round the stalls, the same length within
a few steps so Lil Bro's time stays fair, its start where Lil Bro stands in
the stall town.

- **Proven by**: `test-world-core`'s course check on the stall plan (clear,
  on the town's ground); the race's suites; one phone run of the race on the
  preview against a local worker.
- **Deploys the worker**: with job 6, not alone.

### 4. The dig map on the stall plan

`WHEEL_DIG` is baked from the plan. On the stall plan the cells where
buildings stood open, and the cells under stalls close.

- **The rule that already protects him** (`docs/specs/farm-anywhere.md`): a
  re-bake that closes a cell STRANDS a plot on it, never deletes it. It is
  drawn and worked as any other until it is filled in.
- **Proven by**: `farmspots.test` on the new map; a case with a plot on a
  cell that closes; the count of the owner's own plots that would be
  stranded, said in the PR before it lands.
- **Deploys the worker**: with job 6.

### 5. The page's tables for the stall town

The keepers' places and windows (`stallTownRows.js` becomes the town's own
table in place of `WHEEL_TOWNSFOLK`'s offsets from buildings), the
noticeboard's post (found near the Town Hall's door today), the maps' picture
of the town, the quest pointers that name a building, and the phone tests
that walk to one. And the words players read: the Saloon is the TAVERN (the
owner's word), in its window's title, its Enter button, the map and any
quest that names it; its id, `saloon`, and its keeper stay.

- **Proven by**: `stall-town.test`; `mp-questline` (the check every PR runs);
  a tap on every keeper's window in one phone run.
- **Deploys the worker**: no; lands with job 6.

### 6. The flip (ONE change: jobs 3, 4 and 5 and the plan)

The stall plan becomes the plan. The placing, both Wheels re-baked. The
worker accepts the old town's places as well as the new while a live flag
says so, and advertises a cap the page gates on.

- **Proven by**: the gatekeeper's rehearsal; every suite above; the Bank, the
  Hotel and the race each worked once on a phone against a local worker, at
  the new place AND, with the flag on, at the old.
- **The memory check**: the town holds fewer and smaller pictures (plan 13c:
  about 5 MB less, computed). `mp-membudget` is read, and its line LOWERED by
  what it measures, to lock the saving in.
- **Deploys the worker**: yes. Quiet hours; players are disconnected for a
  moment and reconnect.

### 7. A day in the new town (no code)

The owner plays it. Deposits, a rest, the race, a plot dug where a building
stood, the noticeboard, every keeper.

### 8. The clean-up

The old town's places and the flag that accepted them go; `?stalltown` goes
(the preview is the town); the twelve buildings' pictures and their shapes
for the light leave the game's files.

- **Proven by**: the suites; the flag's switch row removed with it.
- **Deploys the worker**: yes.

## What the owner is asked before job 1 is finished

All three are settled (2026-12-04); no ask is open with him:

1. The split: DECIDED, about 00:33 UTC 2026-12-04: *"Merge when done. That split looks good except change saloon to tavern"*. Four buildings (the Town
   Hall, the Tavern, the Bank, the Hotel), 2 tents, 10 stalls.
2. Landmarks: ANSWERED BY THE SPLIT. The four buildings stay, at the square's
   edge (the preview's reading, no building at all, is not the town's).
3. The race: CHOSEN by the orchestrator (part 72) on the owner's standing
   word to go on with the recommended pick, and told to him as chosen / the
   other way: a new lap round the market, of the same length as today's. The
   other way, the race rests until the town is settled: his two words
   "race rests" overturn it.

## What this list does not cover

- The pictures themselves (`ART-forge-stall.md`, `ART-stall-sheets.md`).
- The Object Studio's paint setting (plan 11c job 3), which the stalls'
  pictures wait on as every painted object does.
- The Rail Depot and the Old Mill: they are the live town's places and stand
  where they are unless the owner says otherwise.

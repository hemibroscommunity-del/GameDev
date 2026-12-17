# The ground worker and the page's code, held smaller (v2.3.3717)

The owner, 2026-10-28: *"The game needs to be extremely memory efficient."*
iPhone Safari closes the tab at about 250 MB, and a big fight held about
335 MB on the memory check's measure. This lane trims three things the memory
check (`mp-membudget`) reads: the ground worker (`workers`), the page's script
text (`buffers`) and its JavaScript objects (`heap`).

**All three are ON for everyone since v2.3.3736.** The owner, 2026-10-28:
*"I think including the new memory change work by default would be better. I
can always revert the change if I don't like it or it doesn't work well."*
(v2.3.3717 shipped them off, behind switches.) Each can still be turned OFF
for one phone with `=0` in the page's address: `?groundlean=0`,
`?codelazy=0`, `?heaplean=0` (`off` and `false` work too; any other value, or
none, is on). A test run passes them to every page with
`BT_QA_QUERY=groundlean=0&codelazy=0&heaplean=0` to see the game as before.
The whole change is undone by the Revert button on its pull request (#1202
built them; the one that turned them on is v2.3.3736's).

## 1. The lean ground worker (`?groundlean`)

`public/tools/world/core/ground-worker.js`, THE LEAN GROUND.

**What a walk asks of it.** The worker now counts, and sends with every piece
(`diet`, read as `window.__btWorldTrial.stats.diet`): pictures unpacked
(`decodes`), unpacked again after being let go (`redecodes`), the most one
piece needed (`keepMax`), files downloaded again (`refetches`), and with the
switch on, pictures squeezed and thawed. On the memory check's trip (BroTown
-> the Flame Fields' fight -> home, three times):

- only **12** swatch pictures are ever unpacked, none twice;
- a town piece needs up to **10** of them, a fight piece **2**;
- unpacking one costs **~800 ms** of the worker's time on the test box.

So the cap of 16 never bit: the worker held every picture the trip had seen,
12 MB, and simply lowering the cap would have unpacked them again on every
trip, 800 ms each, and the ground would come late.

**What the switch does:**

- keeps **8** pictures unpacked (and always every one the piece being laid
  needs);
- one let go is **squeezed**: its colour numbers deflated by the browser's own
  `CompressionStream`, 1 MB to ~0.25-0.4 MB, kept cold (24 at most), and
  **thawed** in ~5 ms when wanted again, never unpacked again from its file.
  The squeezing waits until the worker is idle (squeezed in a piece's time,
  the pieces came ~7 ms slower each);
- the downloaded files kept: 8 (32 before; the phone's own cache keeps them);
  the blocks built: 16 (48 before; the walk used 15);
- the plan's **lattice memos** (layout.js `latticeAt`, one a field) had no cap
  and grew with the walk, ~3.3 MB in BroTown: started again past 8,192 values
  each (`latticeKeep`). Their values are worked out again exactly;
- calm water pictures are not kept apart: a calm one let go is squeezed calm.

A browser without `CompressionStream` lets a picture go as before.

**The proof** (`node tools/qa/mp/run.mjs groundlean`): a phone walks the trip
out and back twice, once as today and once lean, both with `?groundsum` (each
piece sent with a checksum of its colour numbers, colours and footsteps):

| | today | lean |
|---|---|---|
| pieces compared | 195 | **0 differ** |
| mean piece time (worker) | 58.6 ms | 58.4 ms |
| pop-ins | 326 | 331 |
| pictures unpacked twice | 0 | 0 |
| thaws | - | 16, 83 ms in all |
| the ground worker (heap + buffers) | 26.5 MB | **21.4 MB** |

Tuning on the way (same test): 6 kept unpacked made town's pieces thaw 58
times and come 5 ms slower; 8 is as fast as today.

## 1b. The ground at rest (v2.3.5005, `?groundidle=0` turns it off)

`public/tools/world/core/ground-worker.js`, THE GROUND AT REST. The owner said
yes to the memory list of 2026-11-12; this is its first worker item.

**Why.** The memory check reads the worker after the player has stood still
for 8 to 14 s (on arrival, at the fight, home). At home its buffers were
14.6 MB, and 8.0 MB of that was the 8 pictures the lean ground keeps
unpacked (1 MB each) for pieces nobody was asking for. A squeezed one is
~0.31 MB (0.25-0.37).

**What it does.**

- **Each** unpacked picture no piece has used for **3 s** (`REST_MS`; its
  own clock, `usedAt`, set whenever a piece is laid with it) is squeezed into
  the cold store, one at a time while the worker is idle, exactly as one let
  go is (`toCold`). The worker looks right after every job and on a timer set
  for the next picture due. A standing player's worker holds ~2.5 MB of
  squeezed pictures where it held 8 MB unpacked.
- **A swatch at a time, not the worker at rest.** The first cut waited for 3 s
  with nothing asked of the worker at all, and the memory check's two highest
  stops (trip 2 home: 23.9 MB; trip 3's fight: 23.4) never had it: pieces
  kept trickling in. At a fight the camera steps to and fro with the swings,
  and each step past a piece's edge asks for one, which needs only that
  land's two pictures, so the town's six stayed unpacked beside them (the
  other stops read 15.3-19 MB, main 21-23.7). Now a trickle keeps only the
  pictures it uses.
- The next piece **thaws** what it needs, as a cold picture already thaws:
  ~4.8 ms each on the test box (143 ms for 30 thaws), at most ~10 for a town
  piece (~50 ms), all of it the worker's time: nothing runs on the page's
  thread (THE PAGE'S ONE THREAD IS BUDGETED). The pieces are asked ahead of
  the screen, so the first piece after a stop comes a little later in the
  worker and no later on screen.
- **The same ground, to the byte**: a thaw gives back the squeezed numbers
  exactly, so every piece is laid as before (`?groundsum`; mp-groundlean
  compares the pieces laid after its stops, which are rests now, and checks
  the walk did rest: `rests` > 0).
- **Nothing unpacked again from its file for it.** The cold store's cap
  (`coldTrim`) is `LEAN.coldKeep` (24) plus the room the unpacked ones leave
  (8 less those unpacked now): the 8 squeezed at rest push no cold picture
  out, and the store shrinks back to 24 as a walk unpacks pictures again. So
  the pictures held, unpacked or squeezed, are the very ones held before,
  and at most 32 squeezed (~10 MB on a long walk) stand where 8 unpacked and
  24 squeezed (~15.5 MB) did.
- A picture with no colour numbers (a studio picture past 255 colours, kept
  as colours) stays unpacked: squeezing is for numbers. A browser without
  `CompressionStream` keeps them all unpacked, as before.

**Switches.** On with the lean ground, for everyone. `?groundidle=0` (or
`off`, `false`) in the page's address turns it off for one phone (the worker
reads the address it is given at init, as `groundlean` and `climb`); the
Test panel's "Lean ground builder" row (`groundlean`, docs/specs/client-off.md)
turns it off with the rest of the lean ground for every phone. No row of its
own: a row is a line in `server/test/client-off.test.mjs`, and a server file
deploys the worker.

**What it counts** (DIET, with every piece): `rests` (looks that squeezed
any picture), `restSqueezed` (pictures, in all), `idle` (the switch). When the squeezing is done the worker says so, unasked (`rest`:
`unpacked` and `diet`), so the readout is true while you stand and not only
as of the last piece: `window.__btWorldTrial.stats.unpacked` (unpacked now)
and `.cold` (squeezed now); mp-membudget writes both at every stop
(`groundDiet`).

**To check it** (a browser run; this change was made without one):
`mp-membudget` (the `workers` line ~5-5.5 MB lower at every stop: arrival,
fights and homes; `groundDiet` `unpacked` 0 and `cold` 8 more than before),
`mp-groundlean` (0 pieces differ; `rests` > 0; `redecodes` 0; pieces as fast,
pop-ins within its margins), `mp-desksmooth` (no ground later than before on
a slow line). Measured in Node, the worker's own code driven with made-up
pictures: 8 pictures squeezed 3.0 s after their last use and thawed byte for
byte, ~6.5 ms a thaw; a job a second using 2 of them kept those 2 and
squeezed the other 6.

**The first browser run** (the worker-at-rest cut, 2026-11-12): mp-membudget
11/11, workers 15.3 on arrival (main 21), 18-19 at four stops, 23.9 and 23.4
at the two the trickle held (above); mp-desksmooth 29/29; mp-wheelmem passed;
mp-groundlean 0 of 255 pieces differ, but 2 of its pop-in bars failed: 757
against 644 (+60 allowed) and the sprint's 306 against 220 (+25). Per piece
laid the two walks popped in alike -- 81.0% against 81.9%, the sprint's 97.1%
against 96.5% -- and the lean walk laid MORE pieces (935 against 786; the
sprint 315 against 228), each faster (39.4 ms against 60; its 65 thaws took
250 ms in all, 0.27 ms a piece). On this box the page cannot keep up with the
walk (8 in 10 pieces are asked for already on screen), so the count follows
how many pieces were laid, not holes; the bars date from a run with 326 and
331 (above). The log now prints the share a piece beside the count.

**The second run** (a swatch at a time, c92ea2cc): mp-groundlean 7/7 (637
pop-ins against 633; the sprint 223 against 217); mp-membudget's workers line
15.4, 20, 18, 18, 18.1, 18.1 and then 22.4 at trip 3 home, so "the third trip
ends where the second did" failed (+4.3 MB, 4 allowed). Nothing was lost:
the 12 pictures the trip ever unpacked were all held, 6 unpacked and 6 cold
(`decodes` 12, `redecodes` 0; the cold store fell from 12 to 6 because pieces
THAWED six back, 25 thaws on that leg; its cap, 24 or more, never bit). Six
town pictures were unpacked because town pieces had used them within the
last 3 s: on this box the ground lags the walk (nearly every piece of a trip
is asked for already on screen) and was still laying home when HOME_MS was
up on some trips and not others, a swing of ~4.3 MB. So mp-membudget now
reads the arrival and each home once the ground has been quiet (nothing in
flight, no piece back for 5 s: its 3 s and the squeezing; 30 s at most), as
it already waits for the monsters' looks to go, and says how long it waited
(`groundQuiet`, and `quietMs` in `groundDiet`); `wheelStats.lastPieceAt` is
when the last piece came. The fights are read mid-fight, as ever. A swatch is
held one way at a time -- unpacked, waiting to be squeezed, or cold -- which
the Node check holds over 120 random steps of use, clocks, looks and trims.

## 2. The rare windows' code, loaded when first opened (`?codelazy`)

`src/ui/lazyPanel.js` (how), `src/ui/lazyPanels.js` (which).

The page keeps all of its script's text, whether or not the code ever runs.
The windows a player opens now and then are each their own small script now:
the leaderboard (both), feedback (both), the clan (both), achievements, the
codex (both, with the monster codex and its stage), settings, the pet house,
furniture, the dungeon creator, the stat screen, the trade window, a player's
card and profile, the exchange, the gambling den (and the daily spin), the
arena's window, every building's window (Blacksmith, Woodworker, Gem Works,
cook, farm, auction house and its chat, shop, bank, Land Office), and the
debug overlay (`?dev=1`).

- **On (the default)**: a window's script is fetched the first time it opens
  (a few ms from the phone's cache), and kept. Until it comes the window draws
  nothing for that moment.
- **`?codelazy=0`**: every one is fetched as the page starts, behind the
  loading screen. The page holds the same code as before v2.3.3717, and each
  window draws on its first open exactly as before.

**A window whose script cannot come** (v2.3.3736). A tab left open across a
deploy asks for its OLD build's scripts, which Cloudflare Pages no longer has
(it answers with the page itself, which fails as a script); a deploy can land
while the judges play. So:
- a failed fetch is tried once more, 1.5 s later, at the script's own address
  with a fresh query (a browser keeps a failed module's failure: Chromium
  answers the same `import()` again at once without asking the network);
- failing again, the window shows **"Couldn't open this. Reload the game to
  get the newest version."** with Reload and Close, over the game, which plays
  on. Close is the window's own close (`lazyPanels.js`), so the game is not
  left "busy" behind it. Opened again, it tries again;
- `mp-lazyfail` proves it (the Achievements page's script answered with the
  page, the Settings page's refused once), and the UI review shows the card
  (`lazy-cantopen`, docs/UI-DESIGN-NOTES.md "A window that could not open").

The main script: **3,820 -> 3,408 KB** (-412 KB, -11%).

**Never split** (they are used in a fight, or mounted always): the bag, the
skills, the hero sheet and its stat demo, the touch controls, the HUD, the
quest windows, the world map. **The character creator** (NameModal and its
paint tools, ~65 KB) stays too: BroTown's preview effect draws into its canvas
when the creator opens, and would miss a canvas that came a moment later.

`window.__btLazyCode` (`on`, `loaded()`, `named()`, `failed()`, `cards`) says
which have come, which could not, and the cards shown and closed.

### Alternate dashboard (v2.3.7196, PERF)

The default dashboard keeps its Bag, quests and controls in the main script.
It skips the alternate panel and that panel's CSS. When the selected layout
uses Menus3, startup requests the panel as soon as `startMenus3()` resolves
the saved preferences. The dock remains styled while the request is pending.
Opening the menu shares that request. Closing it before the download finishes
leaves it closed. The existing `?codelazy=0` override still loads every panel.

Compared with `a3e6058`, the production entry script, vendor script and
entry stylesheet together fell from 6,374,010 to 6,208,269 bytes. Gzipping
the files separately saves 47,562 bytes. This measures initial assets for
the default dashboard. The alternate dashboard still fetches its own files.

Run `node tools/guards/panel-preload.test.mjs` for the first-render timing
case. After a production build, `node tools/qa/mp/run.mjs menuload lazyfail
menus3shell` covers a delayed download, retries, both layouts and the dock.

## 3. The page's heap (`?heaplean`)

A heap snapshot of the page in BroTown (dominator tree, retained sizes) found
the page's biggest objects all in use: the Wheel's object placements (1.7 MB),
the colour-number textures, the Wheel's shaders, the script's text. No large
cache without a cap. One leftover: the worker's `ready` message is kept whole
(`wheelTrial.js _info`), and with it the **world map's overview pixels**
(~1 MB of buffers), which nothing reads after the two minimap canvases are
made from them (both copy them). With `?heaplean` they are let go once the
canvases are made; the land ids stay.

## The memory check, line by line

`mp-membudget`, MB: the highest reading on the trip, and on arrival in
BroTown (the steadiest reading: the fight's heap swings by +-0.5 MB with the
fight itself, how many swings it takes, on every run, main's included).

| line | main | switches off | all three on | saved |
|---|---|---|---|---|
| workers (highest) | 28.6 | 28.6 | **23.4** | **-5.2** |
| workers (arrival) | 23.5 | 23.5 | 20.8 | -2.7 |
| buffers (highest) | 20.6 | 20.8 | **19.3** | **-1.3** |
| buffers (arrival) | 18.4 | 18.5 | 17.1 | -1.3 |
| heap (highest) | 33.2 | 33.8 | 33.2 | (noise) |
| heap (arrival) | 27.6 | 27.6 | 27.4 | -0.2 |
| artCache, gpu, canvases, sound | | the same | the same | |

`buffers` with `?codelazy` alone read 18.2 on arrival (-0.2: the windows'
script text) and with `?heaplean` 17.1 (the overview's pixels, -1.1).

## Decided

- On for everyone (v2.3.3736, the owner's words above). The memory-budget
  lines are not lowered yet: they are locked in after the showing, so a tight
  line cannot flake red when a merge must go through fast.

# The review of the December 2026 performance pass (card PERF PR 12, tag 7191)

What was read: `89a8831f..f8d47720`, the nine merged PRs of the pass (#2628
to #2634, #2637, #2638; tags 7180 to 7186, 7189, 7190), and its two PRs
still open (#2635, tag 7187; #2636, tag 7188), 2026-12-07 and 12-08.
How: eleven readers, one an angle (`/repo-review`'s seven: trust boundary,
deploy order, echo, settlement, key hygiene, removed behaviour, concurrency;
and four for this pass: drawing, memory and loading, idle views, guards and
docs). Then every candidate was tried to DISPROVE (a second reader, or a run
of the real code in node) before anything was changed. Nothing here was
played on a real iPhone: the runs are node, on the modules' own text, and
seven phone scenarios on a session's box (part 4: what they said, and what
that box cannot say). Row 19 was found after the PR went up, from its own
memory check (part 4's last section).

Part 1 is what PR 12 mends (the card has the files). Part 2 is what was
found and LEFT, each with what would settle it. Part 3 is what was probed
and found clean, the two open PRs among it. Part 4 is what was played on a
page.

## 1. Mended in PR 12 (each: red on the shipped file, green now)

| # | what a player met, or what was wrong | from | suite |
|---|---|---|---|
| 1 | the XP bar and a skill's XP did not move on a hit until something else sent the whole state | 7183 | `perf-hotpaths` 1f to 1k |
| 2 | every finished dungeon run stayed in two of the worker's indexes for the life of the room | 7183 | `dungeon-indexes` |
| 3 | the "monsters with a status" list held nearly every live monster on every tick | 7183 | `status-list` |
| 4 | the session index's note said "self-validating"; it is right only by each writer's reset | 7183 | `session-door` section 3 |
| 5 | a tick frame TAKEN from another phone's was never compared by the tests | 7183 | `tick-share` section 6 |
| 6 | a twin pile of loot on the ground after the list shrank and grew | 7181 | `entity-index` |
| 7 | the character list's "Played ... ago" never moved | 7181 | `roster-stamp` |
| 8 | the greatsword's fist hole stayed empty after a swing, a block or a turn | 7180 | `grip-hole` |
| 9 | Whirlwind, Shield Bash, Block and the Special not redrawn; the ready flash never taken off | 7182 | `ability-look` |
| 10 | the character creator's preview blinked off on a pick, an older pick could land over a newer | 7185 | `creator-portrait` |
| 11 | one monster picture that never finished loading kept every other kind undrawn | 7186 | `look-gate` |
| 12 | the Arena window went on saying you had left; "Starts in N s" stood still | 7181 | `arena-poll` |
| 13 | eight labels on ground loot changed size, weight and colour, unsaid (the owner's question) | 7180 | `loot-label-look` |
| 14 | the dialogue backdrop lost the blur the owner kept, and went darker | 7180 | `dialogue-blur` |
| 15 | a piece of ground whose picture came late stayed plain for good; the Flame Fields' night light named no picture | 7180 | `ground-due` |
| 16 | the band, the top rail and the teaching's route stood still while what they show changed | 7182 | `band-look`, `rail-look`, `teach-route` |
| 17 | after a black-screen rebuild the dodge probe answered for, and kept alive, the dead renderer | 7180 | `dodge-probe` |
| 18 | `strip-door` 4b no longer held the plain strip door at all | 7189 | `strip-door` 4b, `strip-slices` 6d |
| 19 | the memory check's arrival reading had become the runner's speed (the pictures' pack queue, read while still full): over its line on 7184's own first head, twice, and on PR 12's first attempt | 7184 | `pack-queue` |

Also: the reasons deleted when code was moved out of the two big files are
carried back in their own words (the fist hole, `statsUpdateSig`, the
harvest ring, the catalogue), and six notes that no longer said what the
code does are made true; `?stripgentle`'s row says all it turns off; the
`tickshare` and `farplayers` rows list their own checks (thrown, each
failed four and one of `tick-share`'s new checks, rightly: with the shared
frame off there is no frame to take); the social ledger is made again.
And one off-ramp the pass's saver never had: `?drawgate=0` draws every view
behind the draw-on-change rule at every look, as before it was put there
(7182 put five views behind it with no switch; `draw-on-change` 5).

Disproved: "the band's DEF stays stale after a shield goes on or off" (the
worker's own send for a shield carries it; the owed mark covers the rest).

## 2. Found and left as it is

### For a PR of its own (the card's next lines)

- **No off switch for the worker's other speed-ups** (CLAUDE.md part 5:
  every new server behaviour has a kill switch). PR 12 gives the regen
  flush's fast path one (`vitalsflush`), and the Wheel's kept monster grid
  (`wheelzone.js`) already goes off with `tickshare: false` (it is asked
  only where the tick shares). None for: the session index
  (`server/src/index.js` `_sessionIndex`), the wire door's compiled rows
  (`wire/door.js`), the tick's player memo and its shared frame keys
  (`tick.js`; `tickshare: false` turns off the shared PARTS, not these
  keys), the two indexes by zone (`tick.js`, `eventplace.js`), the send's
  byte cache and tally (`send.js`). A fault in one shows only on the live
  room, and the only remedy today is a rollback of the whole worker. Each
  needs the old code kept beside the new, a row, and a case "flag off: the
  old answer". The card's PR 13.
- **The four budget lines of tag 7185 were not set by the file's own
  method** (`tools/qa/mp/memory-budget.mjs`): one pair of CI runs, where the
  rule is the highest of three plus scatter. GitHub's own six runs since
  (the memory check on #2633 to #2638) read: `artCache` 9.3 in all six;
  `canvases` 7.0 to 8.0 (the line 10.5); `heap` 39.3 to 41.2 (the line
  42.0: 0.8 MB of room, and the same file's 6993 note says fast runners
  read about 1.2 MB over slow ones); `total` 197.6 to 207.1 (the line
  210.0: 2.9 MB of room, where the note's own read of 194.7 suggests 15).
  So `canvases` is loose, and `heap` and `total` are tight enough for a
  run's scatter alone to turn a PR red. `buffers` (27.5, not one of 7185's
  four) is tight as well: its highest is at home again, 26.5 to 27.1 on
  the pass's 19 runs, 0.4 MB of room. (Its ARRIVAL reading was another
  matter, and is mended: row 19.) And `heap` reads by the runner's speed
  and by how long the tour takes (part 4's last section): 39.0 to 39.6 on
  GitHub's slow runs since 7185, 40.7 to 41.2 on its quick ones, and 41.8
  and 42.1 on a tour that PR 12's first mend had made 36 s longer; the
  read the line was set from (39.0) was a slow run's. Settle: three runs
  on the test box (`node tools/dev/gatekeeper.mjs --heap --trim`) beside
  GitHub's, the line set from the quick runners' reads. Lowering
  `canvases` is a session's to do; if `heap` or `total` proves too tight
  only the owner's word raises it. The card's PR 14.
- **The Charge button still redraws five times a second at rest**
  (`src/ui/panels/ChargeButton.jsx`, its 200 ms `setTick`). 7182 put its
  three neighbours behind the draw-on-change rule and left this one.
  `mp-idlecensus` on this branch: standing still, React commits 5.0 times a
  second and every one of them is this button (the next component renders
  0.4 times a second). Mend: a key of what it shows (the dash's cooldown
  and "can afford", whether it is shown, its anchor) through
  `drawOnChange`, as `src/game/abilityLook.js` does for its neighbours;
  then `IDLE_LINES.commitsPerSec` (20 today) lowered to lock the rest in.
  The card's PR 15.

### Plausible, not verified (needs a browser or a phone)

- **The 256-colour twins loaded behind the loading screen reach the
  graphics chip, and are packed, after it lifts** (`src/rendering/p256.js`
  `drainPack`: 7184 packs one at a time, 7186 sends one a pack). No longer
  only plausible: seen on a page (part 4's last section). On a session's
  box 2 of the 77 pictures had been packed when the world was entered, 50
  waited (4.2 MB) and 30 more were still to be read; the queue was empty
  18 to 22 s later. On GitHub's runners the arrival's buffers read 0.6 to
  3.9 MB over the page's own, 20 to 50 s after the world was entered; on
  its quick kind the queue's last 44 to 46 pictures (0.8 MB) still waited
  at that stop and were packed 27 s later (the first mend's run, which
  counted). The memory test no longer holds that against the `buffers`
  line at arrival (row 19: it says how much, and the `total` counts it). What
  that costs a player is NOT measured: a picture drawn before the queue
  reaches it is sent at its first draw (a byte a pixel, the largest half a
  megabyte), and up to 5 MB of numbers are held a while longer, at a time
  when the page is some 20 MB under its highest. Left as it is: sending
  them all at once is the burst that 7184 took away (a monster's look
  waited behind it), and how long the queue takes on an iPhone is not
  known. Settle: `window.__btP256().pack` (`waiting`, `waitingMB`, `sent`)
  read on a phone as the screen lifts and every second after. If the tail
  is long there, the mend is "while the loading screen is up, no wait
  between two packs", and it is the owner's call (a load moved off the
  loading screen is theirs: CLAUDE.md part 7).
- **The Wheel's objects: a page that comes ready in the same frame gap in
  which another is let go is not drawn until the camera moves**
  (`src/rendering/wheelObjects.js`, `ready !== this._visReady`: the key
  counts ready pages, it does not name them). Certain in the code, rare in
  play (a stop on a slow line), mends itself on the first step. Settle:
  `update()` twice with one camera, a page dropped and another made ready
  between. Mend: a count of arrivals beside the count of ready pages. (The
  footprints' key just below has had the same hole since before the pass.)

### Small, verified by reading, no player harm found

- `server/src/combat.js`: after a melee kill with a lifesteal refund the
  killer's queued flush is dropped; a second target's XP in the same swing
  then waits one regen tick (PR 12's owed mark carries it).
- `server/src/leave.js`: a leaving session deletes its full-flush mark and
  leaves its id queued; harmless while one id has one session.
- `src/rendering/wheelGround.js`: the ground's "queued" upload does nothing
  (the piece is on the stage first, so the next frame sends it anyway).
- `src/rendering/systems/entityRenderer.js`: the two monster pictures a
  frame go in list order, and one held for a slot is not counted
  (`waiting`); at most 13 to 15 of a kind in view, so 6 to 7 frames.
- The sparse look frames throw on a frame index that is not a whole number;
  no caller passes one.
- `src/rendering/wheelLife.js`, `worldLife.js`: the pooled particles stay in
  the draw list in the order they were born, so smoke and sparks alternate
  blend modes for good (more batches a frame at eight of BroTown's
  buildings; not measured: `mp-phoneframe` in the square would say). The
  ember light (`worldFx.js`) is the one light not pooled.
- `src/rendering/textFill.js` `setTextFill`: its key saves only a call (the
  library's setter already returns on the same value; the header says so
  now) and is a second copy of the fill.
- `src/networking/index.js` `rememberKeyId` still writes `bt_key_ids` every
  30 s for a new-key character, changed or not.
- `src/game/rpgSave.js`: no flush when the page closes, so a page closed
  within 800 ms of a stat spend starts next time from a cache one change
  old, until the join's state lands (not new in kind).
- `src/ui/XpFlyOverlay.jsx`: the "+N XP" label's first frame is measured a
  frame late where the page is a column (a computer not playing the whole
  window). `src/ui/mobile/NmlBadge.jsx`: its tap strip is measured after 1 s
  where it was 300 ms (no man's land, a short sideways screen).
- State outside the ledgers: scratch lists hung on functions
  (`src/rendering/depthSort.js`, `formShade.js`, `rpgSync.js`,
  `entityIndex.js`), and `uploadQueue.js`'s `_q` in no ledger: the ledger's
  unlisted count stands AT its line, so the next new top-of-file variable
  anywhere is red for a row it did not add.
- Savers of the pass with no `?name=0` of their own (the memory law): the
  creator's canvas let go and the portrait's scale cap (7185), the one-row
  palette update, the one-look-at-a-time loader. `window.__btNoUploadQueue`
  is read and set by nothing. (The draw-on-change gates had none either: PR
  12 gives the rule one, `?drawgate=0`.) `IDLE_LINES.commitsPerSec`
  (`tools/qa/mp/idle-census.mjs`) was not lowered to lock the gates' saving
  in.
- Tests of the pass that read the spelling: `tools/guards/upload-queue.test.mjs`
  section 5 (its 2 ms budget line is never reached: the stand-in's upload
  takes 0 ms); `perf-hotpaths` section 4 never changes the grid list's
  length.
- The gather box: 360 px holds a tree's reach to gathering level 60 (375 px
  from 61); nothing planted is over tier 21 today
  (`src/networking/rpgSync.js`, noted there).
- Row 16's keys (`src/game/bandLook.js`, `railLook.js`, `teachRoute.js`)
  were played in node; on a page the rail's TEST MODE tag (`mp-testmode`)
  and the teaching's rings (a scratch scenario) were seen, the band's key
  was not (part 4). With a pick, a Gear menu, the shop, a trade, an
  item's card or another player's panels open the band draws at every look
  (as before 7182; a narrower key for each could follow). The looks behind
  switches (`?ui2=1`, `?onebro=0`, `?oneband=0` sideways, `?topbar=1`) are
  held as keys, their renders read, none run on a page. The first "+N AP"
  going unsaid was read from the code, never reproduced. The teaching's
  kept answer lives a second: what no key names is that late at the worst.

### The owner's, or the UI notes' holder's

- The ground loot's labels: PR 12 draws them as before the pass; the sizes
  the code asks for (7 px bold names, a gold coin count, a 27 px skull) are
  the owner's to choose (the status file's "Needs").
- A second blur is in the code, older than the pass:
  `src/ui/panels/CharacterPicker.jsx:365` (3 px), though the notes call the
  dialogue's "the only exception". `docs/PERFORMANCE-IDEAS.md` 1f still
  lists removing the dialogue's blur as an idea that needs the owner's yes.
- The NFT avatar picker and its catalogue (`src/ui/GameApp.jsx`) are dormant
  code with no way in (TRAPS §305).
- The Arena's "Starts in N s" steps only with the 3 s poll (as before the
  pass): a clock of its own for that line is a separate job.

## 3. Probed and found clean

From the readers' own reports (their runs, not this page's memory):

- No message type, cap, live flag, storage key or storage write is added in
  the range; `wire-audit`, `wire-door`, `send-door` and `relay` green. The
  wire door makes every check on every message in the same order of refusal
  (1.6 million old-against-new comparisons of `wireDoorJudge`: 0 differing).
- No payout, escrow or sweep is touched, and no added or removed line of
  the worker holds an `await`, a timer or a microtask; no handler of the
  range reads a client's item, weapon or amount; every container the range
  adds that is keyed by an id is a Map, a Set or a WeakMap (an id of
  `__proto__` is an ordinary key).
- The old worker and the new played through one scripted room in one
  process (the same seed, clock and ids), every frame on every socket
  compared: every `tick` frame the same byte for byte (the player memo, the
  node index, the shared frame key, the Wheel's kept grid, the near-join
  read, the event index), and a v1 session's frames the same (one
  `player_state` fewer for the fighter: a duplicate of the one before it).
  The one difference found is part 1's row 1.
- The session lookups answer as the scans they took the place of: 0 wrong
  in 120,000 random steps of open, join, close and lookup (row 4 says what
  that rests on).
- The page: no case added, removed or re-routed in `wsClient.js` or
  `gameEvents.js`; `player_state` is applied as before; the debounced save
  reads the same live object every changed site wrote; `statsUpdateSig`
  changes when the old signature did; `findClosestGatherNode` picks as the
  old loop did for every node built today.
- 7184: both causes it names (the invisible monsters, the debris) are held
  by `look-expand-lit`, on real sheets and the real scheduler (it does not
  play a job that hangs: row 11 does). 7189: `strip-slices` 6a to 6c run
  the real door, the deadlock among them (row 18 is its one gap). 7190: the
  bone piles draw the same picture, preloaded, and `loot-clock` 7a to 7d
  holds the choice of pile.
- 7185 and 7186 apart from rows 10, 11 and the "plausible" item above: the
  four `keepAsImage` sites have no later reader or writer, the one-row
  palette update falls back to a whole upload wherever it must, the upload
  queue skips a destroyed source and sends at once behind a loading screen.
- No budget line was RAISED in the range.

### The two open PRs (read 2026-12-08; nothing to mend)

- **#2635 (7187), the worker.** A block of squares' monsters is kept from
  tick to tick, emptied on any change of a square and at 512 blocks, and
  asked only where the tick shares (so `tickshare: false` turns it off); a
  finished dungeon run's monster index is dropped. Its dungeon line and PR
  12's row 2 are the same mend written twice: either order merges, and PR
  12 adds the node index's.
- **#2636 (7188), the page.** The end-of-swing sweep runs once a swing
  (the hit flags are cleared at every swing's start since v2.3.1421, so a
  late sweep leaves nothing); the fight's sound scan waits for sound to be
  on; the periodic save comes off the combat frame; a ray's early miss. Its
  change to `mp-freeswing` check 1 is right: the old expectation was the
  stale one.
- PR 12 changes no line either changes. It leaves `docs/plan/census/
  state.md` (stale on main since the pass) to #2636, which makes it again.

## 4. What was played on a page (2026-12-08, a session's box)

**The box first.** Every page there stands about 150 s in loading (its
software graphics chip holds the page: one frame gap of 145 s). That is
longer than the worker waits for a join and than the page's own two-minute
idle logout, so no phone scenario enters the world there as written. The
same on main (f8d47720) and on the commit before the pass (89a8831f): it is
the box, not the pass. The runs below were played with two scratch lines in
the harness, never committed (the idle judge held for a page's first five
minutes; `enterWorld` given seven). The first of the two is what #2622
mends for players (open, card OG, tag 7111: a page frozen between Play and
its join is not logged out as idle). GitHub's runners enter in seconds:
`playable` and `memory-budget` on the PR are the checks that count.

| scenario | PR 12 | beside it |
|---|---|---|
| `questline` (the check `playable`) | 187 of 187 | |
| `xpbar` | 43 of 45 | before the pass: 43 of 45, the same two |
| `testmode` | 24 of 25 | main: 22 of 25 |
| `idlecensus` | 15 of 15 | |
| `apchip` | 4 of 4 | |
| `deskteach` | 7 of 9 | main: 7 of 9; before the pass: 7 of 9; the same two in all three |
| `membudget` (the check `memory-budget`) | 8 of 12, twice | main: 9 of 12; before the pass: 9 of 12 (its own, higher lines) |

- `xpbar`'s two: check 5 (upright at 320 px: the bar "inside the middle,
  nothing over the door, the AP or the gold") and check 8 (the bar reads 3
  more than the worker's number the test kept: 5 against 2 here, 6 against
  3 before the pass; a further gain between the two reads on a page this
  slow, by the look of it). Both are red before the pass in the same way,
  so row 1's bar moves as it did.
- `testmode`: checks 1 and 4 (the TEST MODE tag comes, and goes) are red on
  main and green here: row 16's rail key, seen on a page. Check 2 (the tag
  at 320 px wide: its right edge at 194.9 px, the gold's left at 191.3) is
  red on both. The pass changed nothing of the top bar's layout (its diff of
  `ZoneHeader.jsx` is the gate alone), so that and `xpbar` 5 are older than
  the pass, or this box's fonts: not looked into.
- `idlecensus`: standing still, React commits 5.0 times a second, all of it
  the Charge button (part 2).
- `apchip`: a first kill's 10 AP is said as "+10 AP" under the bar, and the
  Bro page reads the same 10 (not run on main).
- `deskteach` (a computer's first lessons): its two are red in the same
  way on main and on the commit before the pass, so neither is the pass's
  or PR 12's. Check 1, the big arrow at CLOSE: found, below. Check 3, a
  quest wanting logs has its trees ringed: the test has just cut a tree in
  a grove of pines and stands some 60 px from the next one (its picture),
  and within 160 px of a live node the road stops by rule (`questWays.js`
  `GATHER_HERE_R`), so no tree is named. The world's trees moved under the
  test; it wants a spot farther off.
- Row 16's teaching route, seen on a page with a scratch scenario (never
  committed; `mp-deskteach` check 3 cannot be its witness, as above): a
  computer, the first quest in hand, an axe in the bag, the player put
  240 px from the nearest live tree and left standing; then the client's
  copy of the quests is set to one wanting logs, as check 3 sets it, with
  no step taken. Main: no tree named in 12 s, the quests still as set (the
  answer kept for the cell). PR 12: the tree named after 110 ms, six trees
  ringed.
- Not played: every other scenario.

- **Found, older than the pass: the big arrow's CLOSE lesson has nothing to
  point at.** `src/ui/guideArrow.js` aims it at `[data-dash-close="open"]`
  or `[data-land-fold="open"]`. The first is worn only by the old row's
  chip (`dash/BandGrip.jsx` `BandClose`, drawn under `?ui2=0`), the second
  only by the sideways column's. Under the new frame, the default, an open
  band's Close is the header's (`dash/DashHeader.jsx`:
  `data-dash-ctl="close"`), so upright and on a computer the lesson shows
  to no one: `mp-deskteach` check 1 reads `lesson: null` on PR 12, on main
  and before the pass, the band open, the first quest in hand, the weapons
  on. It is the lesson made at tag 4343 for the new computer player the
  owner watched on 2026-11-05, who "played almost the whole time with the
  dashboard up". Not mended here (not the pass's, and one system a PR): one
  selector, and new words, since the lesson says "the minus" and the
  frame's control is an x. A card of its own.

### The memory check on that box, and what makes its art line jump

`membudget` is red there on every build tried, PR 12 among them, on the
lines 7185 lowered. The art line (`artCache`, 10.9 MB) by stop (arrival,
then a fight and home, three times):

| build | the seven stops, MB | red lines |
|---|---|---|
| before the pass (89a8831f) | 10.6, 10.6, 12.7, 15.4, 10.6, 10.6, 10.6 | artCache (against its 12.2), heap 44.9 (44.0), buffers 32.3 |
| main (f8d47720) | 9.3, 9.3, 11.3, 9.3, 14.3, 9.3, 9.7 | artCache, heap 42.6, total 210.1 |
| PR 12, first run | 9.3, 9.3, 11.8, 9.3, 9.6, 14.5, 17.2 | artCache, heap 42.9, total 215.4, the third trip |
| PR 12, second run | 9.3, 12.8, 13.5, 9.3, 11.8, 9.3, 17.1 | artCache, heap 42.9, total 213.3, the third trip |
| GitHub's runner, main's code (#2638) | 9.3 at all seven | none (heap 40.9, total 207.1) |

The floor is the pass's saving and it holds (10.6 before, 9.3 since; the
canvases 10.2 before, 6.6 to 7.1 since). What stands on the floor at some
stops is NOT the pass's and not PR 12's: it is one or two of the Wheel's
object pages held as PICTURES, four bytes a pixel. The second run named
every picture at its fights (`QA_MB_ROWS=1`): the 12.8 is the floor's
pictures (9.29 MB) and one more, `/world/objects/ember-1.png`, 3.54 MB (813
by 1143 px; `commons-1.png` is 6.12).

A page comes as a picture when the palette has no row free for it
(`src/rendering/paletteTex.js` `takeRow` counts it in `rowsFull`;
`wheelObjects.js` `loadPage` then takes `asPicture`). At that run's three
fights the palette had 239, 247 and 237 of its 256 rows in use, and
`rowsFull` read 15, 39 and 58 (the monsters' own strips met it full 2, 5
and 7 times). Who held the 239 at the first: the farm's pictures 68 (a row
each, held at the Flame Fields too), the ground's pieces 63, icons 28, the
fire goblin's strips 17, effects 15, trees and ore 10, eight others, and 30
that neither list names (the looks' role colours among them).

- **Found, older than the pass: the palette's 256 rows are nearly all taken
  in ordinary play, and a page that finds none costs four times its
  memory.** Before the pass, on the same box, the same: 240 of the 256 in
  use at its first fight (the farm's 68 among them), `rowsFull` 10, 22 and
  26, and `frost-1.png` (4.82 MB) held as a picture at its second.
  GitHub's runner reads the art line at its floor at every stop (9.3 at
  all seven on #2638, and as its highest on each of the six runs since
  7185), so there a row has been free whenever a page came; this box's
  slow frames are what differ (the rejoin at arrival is on every runner:
  the test's header says so). Not settled: whether a phone in a busier
  land (several kinds of monster, more pages) runs out as this box does.
  Settle: `mp-membudget` with `QA_MB_ROWS=1` on the test box
  (`tools/qa/mp/memprobe.mjs` reads `window.__btPalette()` at each fight:
  `rowsUsed`, `rowsFull`), and the same read on a tour of the lands. The
  cheapest rows to win back are the farm's 68: one shared row, as a
  monster's strips share one (`picsNumbers.js`), or its pictures held only
  at the farm. Outside this card: a card of its own.
- **On that box main itself is over three of 7185's four lines** (`artCache`
  for the reason above; `heap` 42.6 against 42.0; `total` 210.1 against
  210.0), which is the card's PR 14 said again: the lines were set from one
  pair of runs on one kind of machine.
- **Seen in passing, the pass at work.** Before it, two of the three
  fights were fought with the fire goblin's look still not in after 58 s
  (the invisible monsters 7184 mended); since, it is in at every fight
  within 13 s. And its savings hold on a page: the heap's highest 44.9
  before and 42.9 since, the buffers' 32.3 and 27.0, the canvases' 11.5
  and 7.1.

### The memory check's arrival reading, and the pictures' pack queue (row 19)

Found from PR 12's own `memory-budget` check on GitHub (2026-12-08). Its
first attempt read 28.6 MB of raw buffers at "BroTown, on arrival", over
the line's 27.5; the workflow's second attempt (the same machine, the same
build) read 26.7 and the job went green. Two readings 1.9 MB apart on one
build were not taken as scatter.

**GitHub's own runs** (the Memory workflow's 19 over the pass, 2026-12-06
to 12-08; `buffers` at the arrival's stop, the line 27.5):

| runs | the arrival's buffers, MB |
|---|---|
| nine before 7184 (the heads of #2628 to #2631) | 24.6 or 24.7, every one: on runners that reached the stop 48 s after the page's start, and 100 s after it |
| 7184's own first head (#2632 at c85017e72) | 27.8, then 27.9: over on both attempts, the job red |
| 7184's second head | 26.2 |
| the seven heads since (7185 twice, 7186, #2635 to #2638) | 26.6, 26.7, 25.6, 26.3, 25.3, 26.3, 25.8 |
| PR 12 (343168e71) | 28.6, then 26.7 |

The same line at home again reads 26.2 to 27.1 on all 63 of those runs'
stops, before 7184 and since (each run's highest 26.5 to 27.1), and 20.3
to 24.1 at the fights. Only the arrival moved.

**Why.** The 256-colour pictures loaded behind the loading screen keep
their colour numbers in the page, a byte a pixel, until each has been sent
to the graphics chip and packed to about a fifth (`src/rendering/p256.js`).
Before 7184 every one on the chip was packed at the next tick of a
one-second timer, all at once. 7184 made that a queue, one picture at a
time on the strip reader's last lane but one, so that a monster's look no
longer waits behind eighty packs (the invisible monsters it mended). The
price: what still waits stays raw in the page for as long as the queue
takes, and the memory test reads its standing stops after fixed waits. So
since 7184 the arrival's reading had been the page PLUS however much of
the queue that runner had not reached.

**The same on a page** (a session's box, the page read every 1.5 s from
its start, one run a build; the seconds are since the world was entered):

| | main (f8d47720) | PR 12 (343168e71) |
|---|---|---|
| the pictures packed, in all | 77: 6.08 MB of numbers to 1.29 | the same |
| in the first 2 s | 26.9 MB; 52 waiting, 4.9 MB raw | 32.4, then 27.9; 52, then 57 waiting, 4.9 MB raw |
| at 3 s | 28.7; 50 waiting, 4.2 MB | 29.0; 54 waiting, 4.1 MB |
| at about 6 s | 27.0; 2.6 MB waiting | 27.0; 2.6 MB waiting |
| at about 10 s | 25.7; 1.1 MB waiting | 25.6; 0.9 MB waiting |
| the queue empty | at 22 s: 24.68 | at 21 s: 24.70 |
| the 90 s after | 24.68 at every read | 24.69 or 24.70 at every read |

So the two builds hold the same pictures, pack them at the same pace and
come to rest at the same 24.7 MB: PR 12 adds nothing to the line (its
script is 5.7 KB longer, which the line also counts). At BroTown no
monster's look is wanted, and the ground asks for nothing while standing,
so PR 12's two changes to what loads are not in play at that stop.

**The first mend waited for the queue, and was wrong** (the PR's second
commit, 43592f243). The arrival and each home were read once the queue was
empty, as they wait for the ground. GitHub's run on it (the Memory
workflow, 2026-12-08 06:20; one machine, the workflow's two attempts):

| | attempt 1 | attempt 2 |
|---|---|---|
| the arrival: what waited, and the wait | 44 pictures, 0.77 MB; 26.5 s | 46 pictures, 0.85 MB; 27.5 s |
| each home: what waited, and the wait | nothing; 3.0 to 3.4 s | nothing; 2.9 to 3.4 s |
| the arrival's buffers | 24.8 | 24.8 |
| the heap at the seven stops | 36.1, 38.5, 39.3, 40.5, 40.8, 42.1, 41.1 | 36.1, 38.6, 39.5, 40.5, 41.3, 41.7, 41.8 |
| the heap's line, 42.0 | RED (42.1, the third fight) | green (41.8) |

The buffers came out right, and the heap paid for it. The waits made the
tour 36 s longer (27 s at the arrival, 3 s at each home), and the page's
heap grows as it plays. Standing still in BroTown on a session's box, main
and PR 12 alike: 35.0 MB five seconds after the world is entered, 36.5 at
thirty, 37.2 at sixty, 38.5 to 38.8 at a hundred and eight. So the
arrival's heap read 36.1 where the nine readings since 7185 are 34.1 to
34.9, and every stop after it 0.3 to 1.7 MB over what the three quick
runners had read there. The heap's highest on GitHub's tours since 7185,
by how long the tour took:

| the tour took | the heap's highest, MB |
|---|---|
| 377 to 397 s (four) | 39.0, 39.3, 39.4, 39.6 |
| 303 to 314 s (two) | 40.2, 40.2 |
| 249 to 265 s (three) | 40.7, 40.9, 41.2 |
| 282 and 288 s: a quick runner's tour and the 36 s of waits | 41.8, 42.1 |

A quick runner was already within 0.8 MB of the line, and the waits took
the rest: red on a line the mend never touched, and green only by the
workflow's retry. That is TRAPS §353. (A minute's wait would not have been
enough on the slow kind of runner either: it reaches the arrival with half
the queue or more still to go.)

**The mend as it stands** (the card's line 23): NOTHING WAITS. Every stop
is read when it was on main, and one look at the page's probe straight
after a standing stop's reading says what the queue still held
(`tools/qa/mp/packQueue.mjs`):

- the arrival's `buffers` are judged WITHOUT the numbers still waiting,
  and its label gives both figures and how many pictures. Its `total`
  counts them still (they are in the page);
- a home is read as it is. The queue has been empty at every home seen
  (the soonest is a minute and a half after the world is entered); one
  that is not says so in its label;
- a fight is read as ever, mid-fight, with no look.

What that loosens, said as the law asks: one line at one stop. The
arrival's `buffers` may read over 27.5 by what the queue still holds there
(0.6 to 3.9 MB over the page's own on GitHub's twelve readings since
7184). The line's highest has always been a home's (26.5 to 27.1 on every
run of the pass), which is read as before, so what the line holds of the
page's own it still holds. No budget line changed.

- **How near the arrival's figure is, seen on a page** (a scratch scenario
  made of the test's own lines, the final code, read from the moment the
  world is entered; the page's own with the queue empty: 24.7):

  | seconds in | still waiting | buffers as read | judged |
  |---|---|---|---|
  | 2.3 | 51 pictures, 4.42 MB (27 more still to be read) | 29.1 | 24.7 |
  | 4.1 | 60, 3.00 MB (7 more to be read) | 28.1 | 25.1 |
  | 6.1 | 63, 2.06 MB | 26.8 | 24.7 |
  | 7.9 | 53, 1.29 MB | 25.9 | 24.6 |
  | 9.7 | 43, 0.73 MB | 25.4 | 24.7 |
  | 11.8 | 32, 0.49 MB | 25.2 | 24.7 |
  | 14.0 | 22, 0.33 MB | 25.1 | 24.8 |
  | 15.8 | 12, 0.18 MB | 24.9 | 24.7 |
  | 17.6 | 3, 0.04 MB | 24.8 | 24.8 |
  | 19.6 and after | none | 24.7 | 24.7 |

  A run before it, read from 5.3 s: 26.6 down to 24.9 as read, 24.6 or
  24.7 judged. And worked from the two runs of the table further up: 24.4
  to 24.9. The figure leaves out what the waiting numbers will pack to
  (about a fifth) and leaves in the one picture at the worker, which pull
  opposite ways; at the very most it is under the page's own by the
  packed size of a whole queue, 1.3 MB, and the arrival has 2.7 MB of
  room.
- **The real test, once, on the final code** (the same box): no stop
  waited for the queue (the ground's own quiet took 0.2 s at each). The
  arrival found the queue's last 9 pictures waiting (0.13 MB): 24.8 as
  read, 24.7 judged, and its total (178.7) is the seven with the buffers
  as read. The three homes found the queue empty and read 27.0, 27.1 and
  27.0. Red there on `heap` only (42.6 against 42.0), as main is on that
  box (42.6: the section above).
- **What GitHub's run on this head should show** (it is the check that
  counts, and it is read when it lands): both figures in the arrival's
  row, the arrival's heap back at 34.1 to 34.9, and the heap's highest
  back where that kind of runner read it before the wait (the table
  above).
- **Not settled**: why GitHub's first attempt on PR 12's first head had
  hardly begun the queue about half a minute after the world was entered,
  when its second attempt, on the same machine, was 2 MB further on. The
  reading no longer turns on it, and the arrival's line says what it found,
  so the next slow runner says how slow. And what makes the heap grow as
  the page stands (about 3.5 MB in a hundred seconds on a session's box,
  before and after PR 12) is not traced: a longer tour reads it higher,
  which is a thing to know before a stop or a wait is added to the test.
- **Not judged by the `buffers` line any more**: what a phone holds in
  those first seconds (part 2, the twins' item); the arrival's label and
  the `total` still say it. And `buffers` at home again is 0.4 MB under
  its line on GitHub's runs, before the pass's queue and since, and `heap`
  0.8 under on a quick runner: the card's PR 14.

# The Test panel's loading times (v2.3.5019)

> Offered a timer in the Test panel to find out where a phone's loading time
> goes, the owner, 2026-11-13: *"Looks good. Continue Going recommended"*.

## Why

The loading time measured on the QA box (`mp-coldload`, 2026-11-13): 32 MB in
1,808 requests, 27 to 44 s to playable, and only about 5 s of it the page's
own work. The rest is waiting: the downloads, the workers, one step behind
another. How long each wait is depends on the machine and its line, so the box
cannot say what the owner's iPhone waits on. The page now notes it itself.

## What it notes

`src/game/loadTimes.js` (no imports) keeps, once a page, the moment each step
of the load ended (`performance.now()`, seconds since the page began):

| step | where it is noted |
|---|---|
| The game started (downloaded and running) | `src/main.jsx`, after the perf HUD |
| The loading screen came up | `BroTown.jsx`, just before `preloadPlayerAssets()` |
| The pictures were ready | `preloadAnimations.js`, when the second wave settles |
| The world began loading / was loaded | `zoneTransitions.js`, the Wheel's zone gate |
| The loading screen was gone | `onboardingPace.js` `markWorldIn` |

and each picture group's own time behind the loading screen
(`timeLoadGroups`, from when its wave began).

The world's own loading runs beside the pictures, so "The world began loading"
can come before "The pictures were ready". The steps are listed in the same
order every time, so two screenshots compare line by line.

## Where to read it

Test panel (a 1.2 s press on the top bar's centre) -> **Loading times**: each
step's second, how long the loading screen was up, and the six slowest picture
groups, with a button that copies it all as text. For a fresh load: close the
game's tab, open it again, play in, then open the panel. Nothing is sent or
kept past the page. QA reads `window.__btLoadTimes()`.

## On the QA box (2026-11-13, `mp-loadtimes`)

    0.4 s  The game started (downloaded and running)
    1.5 s  The loading screen came up
   19.5 s  The pictures were ready
   17.8 s  The world began loading
   31.1 s  The world was loaded
   34.3 s  The loading screen was gone
  Slowest pictures: monsterShots 17.9 s, statDemo 15.7, levelUpBurst 15.4,
  loginSpin 11.1, traits 11.1, dailyChest 10.1

Here the world's own load (13 s, most of it after the pictures were ready) is
what the loading screen waits on last. Whether a phone waits on the same thing
is what the owner's screenshot answers.

## What the screen waited for, and why it lifted (v2.3.6760, card LOAD part 1)

The owner's phone (2026-11-26) read: pictures ready 11.9 s into the loading
screen, the world 13.1 s into it, and the screen up 21.3 s: exactly
`IntroVideo.jsx`'s 20 s limit (`hardCap`) plus its 1 s fade. The screen lifted
because the limit fired, not because loading finished. What it still waited for
is the end of `preloadPlayerAssets()` (`pixiRenderer.js`): after the loads, the
worn armour's masked body frames (`prewarmMaskedBodyFrames`), the spare sets
(`prewarmAltWornSets`), the uploads. The readout now says so, in the same lines
in the same order every time (a step not reached reads `--`):

    The loading screen was up 21.3 s
    Why it lifted: ready                      (or: its 20 s limit)
    The bro's own steps (s since the page began):
      18.5 s  The bro's pictures and sheets were loaded     (loads)
      19.0 s  The armour's body frames were baked           (masks)
         --   The spare armour sets were baked              (alt)
         --   The baked frames were sent to the graphics chip   (upload)
         --   The gear sheets were sent to the graphics chip    (gear)
         --   The bro was ready                             (done)
    Armour frames ready when it lifted: 10 of 177      (or: none worn, or --)

- The steps are `_preStep`'s (`pixiRenderer.js`), noted through `markLoad` as
  `bro-<step>`, once a page, the same moment `window.__btPreloadSteps` has.
- "Why it lifted" is `markLift(limit, capMs)` (`loadTimes.js`), called from
  `IntroVideo.jsx` `maybeFinish` at the moment the screen begins to lift:
  "its 20 s limit" when the bro's own preload (`waitFor`) had not settled by
  itself at that moment, "ready" when it had. It is only ever read to NAME the
  reason; nothing it records decides when the screen lifts.
- The armour's frames are `window.__btMaskedCoverage()` read at that same
  moment (`want` 0 reads "none worn"). QA reads it all as
  `window.__btLoadTimes()` (`bro`, `lift`).
- No behaviour changes: the limit, the fade and the waits are as they were.
  Marks and words only.

## The spare armour sets after the screen (v2.3.6763, card LOAD part 3b)

The owner's iPhone, a first login (pasted about 05:27 UTC 2026-11-27): the
screen up 42.5 s and lifted by "its 20 s limit"; "25.0 s The armour's body
frames were baked", "54.7 s The spare armour sets were baked", "55.1 s The bro
was ready". Asked "may the spare armour sets finish preparing after the loading
screen lifts? ... the only cost is that changing armour in your first
half-minute might wait a moment", THE OWNER, 05:30: *"Yes"*. That is the
preloading law's owner's call, for the spare sets alone (the sets one equip
away: `prewarmAltWornSets`); everything the bro WEARS still bakes and goes to
the graphics chip behind the screen.

- The chain's order is `src/game/spareLater.js` `broChain`: the screen waits
  for masks, upload, gear, done; the spare sets (`alt`) begin once the screen
  is gone (`whenMarked('world')`: `markWorldIn`, on both roads in) and the
  bro's chain is done. Their pass is `later`
  (`entityRenderer.js`): one job at the worker at a time, the page's part of
  each (its inputs, the frames back sent to the chip, 2 ms at most) at the top
  of a frame (`framePacer.js beforeDraw`); nothing of a spare pass runs while
  the screen is up (`_spareTime`). The loading bar plans the worn pass alone.
- The readout lists the spare sets LAST, after "The bro was ready", as
  "The spare armour sets were baked, after the loading screen" (`spareLater`
  in `window.__btLoadTimes()`); "The bro was ready" no longer waits for them.
- Putting a piece on before its set is baked stops the spare pass at once; the
  worn pass bakes the new set, the piece drawn from the first frame and the
  body under it plain for the frame or two each frame takes (as for a spare
  frame skipped for room, `worn-bake-first.md`); the spare sets of the new
  outfit start at the next look at what you own (about 2 s).
- `?sparelater=0`: the old order (alt between masks and upload), the old
  readout.
- Checks: `tools/guards/sparelater.test.mjs` (the chain's order with a spare
  bake that never ends, the switch, the readout and its words);
  `node tools/qa/mp/run.mjs sparelater` (first logins in fresh browsers, both
  orders; the iron torso put on the moment the chain is done).

## The world's pictures start at the door (v2.3.6764, card LOAD part 4, `LOAD-doorwarm.md`)

The owner, 2026-12-16, told the world's roughly 1,000 files only start at the
tap into the game: "Go with your recommended". So the login screen, the
character list and the creator (BroTown's bootPhase `login` and `create`) start
the world's picture groups early, through their OWN loaders
(`rendering/preloadAnimations.js` DOOR_STARTS: each door group's name to the
very function its line in `preloadWorldAnimations` calls, `doorwarm.test`
holding every pair equal): every address is the loader's, and at the tap the
loading screen calls the same loaders and gets the same kept promises. The
loading screen's own list of groups is unchanged, word for word (the
preloading law's suites read it). The rule is
`src/game/doorWarm.js`: 2.5 s after the first door (its own art first), on the
creator the bro's base sheets first, then two groups at a time; at the tap the
pacing ends and the loading screen starts the rest as before. A resume and
the auto-rejoin show no door: nothing starts early on those roads.
`?doorwarm=0`: the game as it was.

- **Which groups.** Only those whose loaders never wait for the renderer
  (DOOR_ORDER: the townsfolk, the loot, small and node icons, the quest pins,
  the coin piles, the daily chest, the ride, and the DOM pictures of the XP
  bar, the controls, the gesture cue and the quest windows). Every other group
  is named in DOOR_LEFT_OUT with its reason, and `doorwarm.test` fails a new
  group in neither list.
- **Why not the slow ones.** The renderer, and with it the decision to draw
  colour numbers, is made only once the door is gone. A picture with a
  256-colour twin (`p256.js`) waits for that decision 20 s and then takes the
  full-colour original: at the door that is a second address and four times
  the memory. Measured (mp-doorwarm's first run, the session's test machine,
  the browser's own software renderer): `pet-sheet.png` and
  `arrow-blast-v1.webp` were asked at the door where the loading screen asks
  their `.p256` twins. So the pet sheet, the arrow blast, the death strip,
  the capes, the slimes and the town plots stay behind the loading screen, as
  do the head pieces (the player's own look, which the creator changes).
- **What it gains, so far** (the session's test machine, the browser's own
  software renderer, 30 s at the door): the 13 groups all ready at the tap;
  the loading screen's wait for the pictures 18.6 s against 20.4 s with
  `?doorwarm=0`. The groups that end last are the renderer's.
- **A visitor who never taps in has downloaded those files** (a few hundred
  KB of icons and the townsfolk): accepted (the card's reading 7).
- **The readout**: "The door's head start: N s before the tap, K of T picture
  groups ready at the tap" (`none (switched off)`, `none (no door on this
  road)`), after the armour line.

## What the pictures waited for (v2.3.6765, card LOAD-readout)

The owner's iPhone (the live game) read the pictures step 11.9 s on 11-26 and
20.4 s on 12-16 ("Go with your recommended", 12-16), and the readout named only
when each group ENDED. On the session's test machine (the browser's own
software renderer, 2026-12-16) every group ends together at the end of one
shared last stretch, its files in long before, and the box cannot say what
that stretch is on a phone. So the readout gains, after "Slowest pictures",
the same lines in the same order every time; a mark this browser or this road
never took reads "not measured":

    What the pictures waited for (s since the page began):
      The renderer was made: 1.8 s
      The colour programs' self-test: pass, at 2.6 s
      The colour pictures stopped waiting for it: yes, at 10.1 s   (or: no: its 20 s limit)
    Frames while the loading screen was up: 412 in 21.8 s (18.9 a second); the longest gap between two: 5230 ms
    The slowest pictures' last file in, and when each was ready:
      capes: files in at 1.0 s, read on the worker by 19.8 s, ready at 20.0 s
      ...                                  (the six slowest; a group with no row: files not measured)
      The last file of all in: at 6.2 s (1712 files seen)
    Still queued when the pictures were ready: uploads 0 waiting (40 sent, 0 of them paced over frames, the longest wait 0 ms); colour packs 5 waiting; bakes 0 armour, 0 body waiting
    Still queued when the screen lifted: ...
    The uploads counted the loading screen as play: no as it came up, no at the pictures, no at the lift
    Longest hold of the page while the pictures loaded: 5200 ms; 14 over 200 ms (the browser's long tasks)

(the numbers above show the form only; the session's real copy is below)

On the session's test machine (the browser's own software renderer, a bare
character entering the Wheel, `mp-loadtimes`, 2026-12-17), the whole copy:

      0.4 s  The game started (downloaded and running)
      1.1 s  The loading screen came up
     28.5 s  The pictures were ready
     17.8 s  The world began loading
     29.2 s  The world was loaded
     32.5 s  The loading screen was gone
    The loading screen was up 31.4 s
    Why it lifted: ready
    The bro's own steps (s since the page began):
     28.5 s  The bro's pictures and sheets were loaded
     28.5 s  The armour's body frames were baked
     28.5 s  The baked frames were sent to the graphics chip
     28.5 s  The gear sheets were sent to the graphics chip
     28.7 s  The bro was ready
     32.5 s  The spare armour sets were baked, after the loading screen
    Armour frames ready when it lifted: none worn
    Slowest pictures (s after they began):
      27.4 s  petSheet
      26.3 s  arrowBlast
      26.1 s  playerDeath
      26.0 s  fxStrips
      25.8 s  fx
      20.5 s  capes
    What the pictures waited for (s since the page began):
      The renderer was made: 2.2 s
      The colour programs' self-test: pass, at 3.2 s
      The colour pictures stopped waiting for it: yes, at 5.4 s
    Frames while the loading screen was up: 82 in 29.6 s (2.8 a second); the longest gap between two: 8883 ms
    The slowest pictures' last file in, and when each was ready:
      petSheet: files in not measured, read on the worker by 28.5 s, ready at 28.5 s
      arrowBlast: files in not measured, read on the worker by 27.4 s, ready at 27.4 s
      playerDeath: files in not measured, read on the worker by 27.3 s, ready at 27.3 s
      fxStrips: files in at 13.5 s, read on the worker by 27.1 s, ready at 27.1 s
      fx: files in not measured, ready at 26.9 s
      capes: files in at 1.3 s, ready at 21.6 s
      The last file of all in: at 25.2 s (1356 files seen)
    Still queued when the pictures were ready: uploads 0 waiting (9 sent, 0 of them paced over frames, the longest wait 0 ms); colour packs 50 waiting; bakes 0 armour, 0 body waiting
    Still queued when the screen lifted: uploads 0 waiting (23 sent, 0 of them paced over frames, the longest wait 0 ms); colour packs 54 waiting; bakes 0 armour, 0 body waiting
    The uploads counted the loading screen as play: no as it came up, no at the pictures, no at the lift
    Longest hold of the page while the pictures loaded: 7047 ms; 30 over 200 ms (the browser's long tasks)

Read there: capes' files were in at 1.3 s and the group ready at 21.6 s; the
twins (pet sheet, arrow blast, player death, the effect strips) had their
reads on the strip worker END at the moment each group was ready (an end the
page notes when it takes the answer, so a busy page delays it too); the page
was held up to 7 s at a time (30 holds over 200 ms) and drew under 3 frames a
second. The uploads did not count the screen as play. Whether a phone waits on the same is what the owner's copy
answers.

| line | where it is noted |
|---|---|
| the renderer made | `paletteTex.js` `setPaletteRenderer`, its first call (`markLoad('renderer')`): the renderer is made and its colour programs begun |
| the self-test | `selfTest.js` `selfCheck` / `selfSkip` for `palette` (`noteSelfTest`): pass, fail, forced, unread or skipped |
| the colour pictures' wait | `p256.js` `whenPaletteDecided`, its first answer (`notePalette`): yes, or its 20 s limit (`_stats.undecided`) |
| frames | `framePacer.js` `noteDrawn`'s one listener (`onDrawn`, set by `loadWatch.js` to `noteFrame`, let go at `world`): the game loop's own drawn frames, counted from the `loading` mark to the lift (or `world`), no loop of its own |
| a group's last file | `loadWatch.js`'s observer of the browser's account (`responseEnd`, `noteFileIn`): the files the page fetched; and apart, "read on the worker by", when `p256.js`'s strip worker handed back a colour-number twin's numbers (`noteTwinRead`: the END of its read, the worker's fetch, queue and decode inside it, since the page never sees a worker's fetch). Matched to a group by `GROUP_FILES` (`loadTimes.js`: the six the owner's phone named slowest); only what came before the pictures were ready. The six listed are the same six as "Slowest pictures", in its order |
| a group ready | `timeLoadGroups`, the same moment as "Slowest pictures", here since the page began |
| the queues | read at `loading`, `pictures` and the lift, from the counts the page already offers: `uploadQueue.js` (`__btUploadQueue`: waiting, sent of queued, the longest wait, `inPlay`), `p256.js`'s packs waiting (`__btP256().pack`), the bake workers (`__btBakeWorker`, `__btBodyWorker`); if those ever attach under a token (grand plan 5.7), the line reads "not measured" |
| the longest hold | a PerformanceObserver of `longtask` from the `loading` mark to the pictures, where the browser has one; else (iPhone Safari) the longest gap between two frames in that step and the gaps over 200 ms; the line says which |

- Nothing waits for a mark: no timer, no `await`, no frame loop, nothing that
  measures the page's layout (`mp-loadtimes` check 7 reads the files). The
  loading screen awaits the same promises as before.
- A file the page never sees is not counted: what the page's own workers fetch
  (the colour-number sheets on `png8Worker.js`, the bakes); a twin `p256.js`
  reads on the strip worker is its own "read on the worker by" time. A group
  with no `GROUP_FILES` row, or `?loadbar=0` (no observer), reads "files in
  not measured".
- The text is held within `LOAD_TEXT_MAX` (4,000 characters), so the Copy
  button's text pastes whole into one message.

## Tests

`node tools/qa/mp/run.mjs loadtimes`: every step noted in a load's order, each
picture group timed and none longer than the loading screen, the panel showing
the steps (its numbers the page's own), no page errors. v2.3.6760: and the new
lines exist and are in order (the why, the bro's six steps, the armour).
v2.3.6765: check 4 reads the spare sets LAST since 6763 (it wanted them
before the upload, red on main since then); 6, the new lines exist, in order,
each measured; 7 (node), the marks never wait, and the readout holds on the
resume road and with no long-task observer; 8, the Copy button copies the
text whole, within `LOAD_TEXT_MAX`.
`node tools/qa/mp/run.mjs loadlift` (card LOAD part 1): a character in the
copper torso and greaves logging in for the FIRST time in a fresh browser reads
"its 20 s limit" with the armour's frames part-baked; a bare one reads "ready".
`node tools/qa/mp/run.mjs doorwarm` (card LOAD part 4): two new players, 30 s
each at the door, with the warm and with `?doorwarm=0`: the warm ran (and not
when off), the pictures' wait, no address asked twice because of it, the
door's longest hold within a margin (`BT_QA_CPU_THROTTLE=4` for the slow
phone) with a tap on the creator landing, the panel's line, every group still
awaited. `node tools/guards/doorwarm.test.mjs`: the rule.

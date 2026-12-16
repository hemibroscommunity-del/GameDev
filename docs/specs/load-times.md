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

## Tests

`node tools/qa/mp/run.mjs loadtimes`: every step noted in a load's order, each
picture group timed and none longer than the loading screen, the panel showing
the steps (its numbers the page's own), no page errors. v2.3.6760: and the new
lines exist and are in order (the why, the bro's six steps, the armour).
`node tools/qa/mp/run.mjs loadlift` (card LOAD part 1): a character in the
copper torso and greaves logging in for the FIRST time in a fresh browser reads
"its 20 s limit" with the armour's frames part-baked; a bare one reads "ready".
`node tools/qa/mp/run.mjs doorwarm` (card LOAD part 4): two new players, 30 s
each at the door, with the warm and with `?doorwarm=0`: the warm ran (and not
when off), the pictures' wait, no address asked twice because of it, the
door's longest hold within a margin (`BT_QA_CPU_THROTTLE=4` for the slow
phone) with a tap on the creator landing, the panel's line, every group still
awaited. `node tools/guards/doorwarm.test.mjs`: the rule.

card: LOAD
branch: claude/load-doorwarm (part 4, LOAD-doorwarm; earlier parts on their own branches)
prs: #2386 (part 1, 6760: merged); #2401 (part 2, 6761); #2423 (part 3b, 6763); #2679 (part 4, 6764: a draft)
state: ready

## Done
- Part 1 (#2386, 6760, merged): the Loading times readout says what the screen waited for and why it lifted.
- Part 2 (#2401, 6761): the masked bakes kept on the phone's disk (`?bakekeep=0`; `docs/specs/bake-keep.md`).
- Part 3b (#2423, 6763): the spare armour sets bake after the loading screen (`?sparelater=0`).
- Part 4 (#2679, 6764, the owner's "Go with your recommended" 12-16): the world's picture groups start at
  the door (`src/game/doorWarm.js` the rule; `preloadAnimations.js` DOOR_STARTS, each door group's own loader,
  the screen's list unchanged; `wireDoorWarm` on bootPhase 'login'/'create'; `?doorwarm=0`; the Test panel's
  "The door's head start"). `doorwarm` guard 27 ok, plants a-h RED. Precheck 0 FAIL.
- `mp-doorwarm` (the session's test machine, the browser's own software renderer, 30 s at the door): 7 of 8.
  Head start 28.1 s, 13 of 13 groups ready at the tap; 210 addresses asked at the door, none twice; longest
  hold at the door 95 ms on, 58 ms off (margin 50); the creator's tab tap 84 ms. Done-when 1 NOT MET (a base,
  not ticked): pictures 19.8 s on, 20.9 s off (run 2: 18.6 vs 20.4); the slow groups wait for the renderer.

## Left out of the door's warm (each named, with its reason, in `doorWarm.js` DOOR_LEFT_OUT)
- petSheet, arrowBlast, playerDeath, capes, slime, townPlots: wait for the renderer's word on their 256-colour
  twins; at the door they took the FULL-COLOUR original after 20 s (run 1, measured). LOAD.md LATER (v).
- The rest: the player's own look, a rejection, a raw fetch, pixel work on the page, the renderer's, the second
  wave, or behind a switch.

## Next
- The ready message; the gatekeeper's list.

## Found (not mended: outside the card)
- `mp-loadtimes` 4 is RED from part 3b (6763): it wants the spare sets before the upload; they are listed last.
- `mp-membudget` on this machine: heap 43.5 MB over its 42 line (CI's `memory-budget` green on both heads).
- The renderer, and with it the 256-colour decision, is made only once the door is gone (`BroTown.jsx` the
  canvas mounts at bootPhase null; `paletteTex.js setPaletteRenderer`): the slowest picture groups cannot
  start earlier than that without the decision being made at the door.

## Needs
- Nothing: the orchestrator answered "SHIP as it is" (12-16); LOAD.md LATER (v) holds the gated groups.

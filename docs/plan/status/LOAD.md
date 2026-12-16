card: LOAD
branch: claude/load-doorwarm (part 4, LOAD-doorwarm; earlier parts on their own branches)
prs: #2386 (part 1, 6760: merged); #2401 (part 2, 6761); #2423 (part 3b, 6763); part 4 (6764): a draft, opening
state: working

## Done
- Part 1 (#2386, 6760, merged): the Loading times readout says what the screen waited for and why it lifted.
- Part 2 (#2401, 6761): the masked bakes kept on the phone's disk (`?bakekeep=0`; `docs/specs/bake-keep.md`).
- Part 3b (#2423, 6763): the spare armour sets bake after the loading screen (`?sparelater=0`).
- Part 4 (6764, the owner's "Go with your recommended" 12-16; draft PR): the world's picture groups start at
  the door (`src/game/doorWarm.js` the rule; `preloadAnimations.js` DOOR_STARTS, each door group's own loader,
  the screen's list unchanged; `wireDoorWarm` on bootPhase 'login'/'create'; `?doorwarm=0`; the Test panel's
  "The door's head start"). `doorwarm` guard 27 ok, plants a-h RED. Precheck 0 FAIL.
- `mp-doorwarm` (the session's test machine, the browser's own software renderer, 30 s at the door): 7 of 8.
  Head start 28.1 s, 13 of 13 groups ready at the tap; 210 addresses asked at the door, none twice; longest
  hold at the door 95 ms on, 58 ms off (margin 50); the creator's tab tap 84 ms. RED done-when 1: loading to
  pictures 19.8 s on, 20.9 s off (run 2: 18.6 vs 20.4): the slow groups are the renderer's (below).

## Left out of the door's warm (each named in `doorWarm.js` DOOR_LEFT_OUT)
- petSheet, arrowBlast, playerDeath, capes, slime, townPlots (and traits' hair masks): wait for the renderer's
  word on their 256-colour twins (`p256.js whenPaletteDecided`); the renderer is made only after the door, so
  at the door they wait 20 s and take the FULL-COLOUR original (mp-doorwarm run 1, the session's test machine,
  the browser's own renderer: `pet-sheet.png` and `arrow-blast-v1.webp` asked where the screen asks the
  `.p256` twins; only 2 of 22 groups ready after 28 s at the door).
- traits, levelUpBurst, fullset, jogHeads: read the player's own look (the creator changes it).
- broBadge: rejects on this box. loginSpin: a raw fetch each call (no kept promise).
- townScenery, worldLife: decided by townSkippedOnTheWay(). statDemo, worldFx, monsterShots, elemWindup,
  waterAttack, stormSparks, soot, farmTools, hemiBust: pixel work on the page. selfTest, litDesk: the renderer's.
- fx, fxStrips: already asked as the page loads. stallArt, newBroGear: off by default, not checked.

## Next
- The dodges and neighbours by a helper (membudget, loadtimes, the slow-phone run); the orchestrator's answer.

## Found (not mended: outside the card)
- The renderer, and with it the 256-colour decision, is made only once the door is gone (`BroTown.jsx` the
  canvas mounts at bootPhase null; `paletteTex.js setPaletteRenderer`): the slowest picture groups cannot
  start earlier than that without the decision being made at the door.

## Needs
- The orchestrator's answer (asked once, 12-16): ship the warm with the renderer-free groups only, or a card
  that makes the 256-colour decision at the door so the big groups can start there too.

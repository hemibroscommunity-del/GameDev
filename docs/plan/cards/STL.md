# Card STL: a stall-style BroTown, a preview (the owner's request, 2026-12-02)

**The ask, as the orchestrator (part 60) put it to the owner:** "A small
stall-style BroTown: build a preview? ... Recommendation: yes to a PREVIEW
first (a separate address; the live game does not change), with today's
townsfolk standing at simple stalls, and a phone measurement of all 21 on one
screen. Reply yes or no." **The owner, about 14:47 UTC 2026-12-02:** *"Yes"*.
(The idea behind it, from part 59's record about 14:40 UTC, a peer's summary:
replace today's big BroTown, 17 buildings and 21 townsfolk spread through it,
with a much smaller town of vendor stalls so that players stay grouped.)

**Purpose:** the owner can judge on their phone whether a stall town keeps
players together: open the preview address, stand in the square, see every
townsperson at once, tap any of them.

**Tags:** 7060 to 7079, one a PR, in order. **Model and effort:** the strong
model; helpers on the cheapest for phone runs.
**Read:** `CLAUDE.md`; `docs/plan/finish.md` parts 5, 6 and 8 (the fast
lane); `docs/plan/orchestrator.md`, "The lean order for small requests".
**Not yours:** the worker (`server/src`), the wire, `src/networking/`; the
townsfolk's work poses and stops (card OG, `townsfolkWalk.js`); the live
plan and both bakes (byte-identical: `test-world-core --check` green with no
re-bake). A preview that needs any of those stops and asks the orchestrator.

## PR 1 (tag 7060): the preview and its measurement

- `?stalltown` opens the SHORT preview Wheel (as `?plaintown`, `?bigtown`)
  with a town of no buildings: `public/tools/world/plan.js` `stallTownPlan`
  (the plain town with no plot on any street, the square's middle plot one no
  object is made for; built on first ask only), its word mirrored in
  `src/game/wheelSize.js` (test-world-core holds them equal); the Mayor's spot
  the square's middle (`placing.js` `mayorSpot`, `town.stalls`).
- The market's rule, one module: `src/game/stallTown.js` (pure, no imports):
  four columns and six rows 190 game px apart (a clean tap at the upright
  phone's measured 0.474 CSS px a game px), the middle two rows the square
  (their outer stalls only), Mayor Bro in it; each plot's door the stall of
  the one who keeps it. Its table (who stands where, grouped by trade):
  `src/data/stallTownRows.js`; the page's side: `src/game/stallTownPage.js`.
- The wiring, calls only: the doors swapped at the ground worker's `ready`
  (`wheelTrial.js`), the spawn's place (`BroTown.jsx _spawnWheelNpcs`), the
  day's walk off (`townsfolkDay.js folkWalkWanted`), the stall drawn behind
  each townsperson in the entity layer (`rendering/stallArt.js npcStall`,
  called from `entityRenderer.js`), its picture loaded behind the loading
  screen in the preview only, through `loadSetLater` (`stallArt.js`,
  `preloadWorldAnimations`).
- Switch rows: `?stalltown` in `tools/guards/lib/switches.mjs` (written out).
- Suite: `server/test/stall-town.test.mjs` (imports no worker code).
- Phone test: `tools/qa/mp/mp-stalltown.mjs` (the measurement: how many of
  the 21 are wholly on an upright phone's play area, how many tap targets
  overlap; two real taps; ONE picture at deviceScaleFactor 2).
- Done when precheck is green, the phone test reports the two numbers, and
  every dodge below is red.

## Readings chosen (the owner has them as a table)

1. No buildings; a market of stalls in rows round a small square, the Mayor
   in its middle. (Other: keep the Town Hall as a centrepiece.)
2. All 21 at a stall, all on one upright screen, each a clean tap.
3. They stand still: no walk, no work pose. (Card OG owns those.)
4. One stall picture for every stall, the existing one. (Other: a picture
   per trade, which the owner would supply.)
5. What the page opens works; what the WORKER checks against the live town's
   places is not made to work, and is listed in the notes.
6. The measurement, as above.

## The dodges (each must turn a check red)

1. The stall town leaking into the live plan (`stalls` on PLAN, its lots
   emptied): suite 4.
2. A townsperson left without a stall, or at two: suite 1.
3. The columns squeezed so two tap circles overlap (STALL_COL under 186):
   suite 2; the phone test 3.
4. A plot's door given to the wrong keeper (Sterling's Bank at Slim's
   stall): suite 3.
5. The townsfolk left walking in the stall town (`|| stallTownOn()` dropped
   from `townsfolkDay.js`'s `_off`): suite 6; the phone test 1.
6. The plan's word and the page's disagreeing (`?stalltown` in plan.js only):
   test-world-core's mirror check.
7. The Mayor left at the hall's steps (placing.js's `stalls` branch
   dropped): suite 4.
8. The stall's picture loaded on first use, off the loading screen (its
   group dropped from `preloadWorldAnimations`): the suite's preload check.

Notes: `docs/plan/census/STL-stalltown.md`.

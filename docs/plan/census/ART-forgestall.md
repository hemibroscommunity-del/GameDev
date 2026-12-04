# ART part 11 (v2.3.7096): the forge stall's place in the stall town

The owner, about 23:05 UTC 2026-12-03: *"Instead of recreating Brotown I
would rather start blank slate and do more of a marker or stall style for
most of the vendors. Help me think of which"*. The proof first: ONE stall
of his, the open forge, in the stall-town preview (`?stalltown`, card STL),
behind Blacksmith Bro (`docs/ART-REMAKE-PLAN.md` 13f; the prompt and the
builder's notes: `docs/plan/census/ART-forge-stall.md`). This part builds
everything that does not need his picture, so it is on a preview within the
hour it comes.

## What was built

- **A stall picture a keeper** (`src/game/stallTown.js STALL_ART`,
  `stallArtFor`): a keeper listed has his own picture, `w` game px wide, its
  height from the picture's own shape, its foot `back` px behind his feet as
  the plain stall's; anyone not listed keeps the plain stall. The forge:
  160 game px wide (the plain stall is 150; columns stand 190 apart).
- **Its banner** (`src/rendering/stallArt.js`): its own small picture, 40
  game px long, hung under the awning's front beam (`beam`: shares of the
  stall's width and height, set by eye once his picture is in), a child of
  the stall so the depth pass moves them together. Its matter is the
  materials table's (`game/matterTable.js`: `banner` is cloth, cloth sways),
  read once when it is hung. It sways as the old town's hanging signs did (a
  slow pendulum about its rod, 2.2 degrees) and a gust lays it over
  downwind (up to 7 degrees), with the same gust fronts that sway the trees.
  Each frame only its rotation changes. `?stallsway=0` holds it still.
- **The gust fronts** (`gustAt`) moved verbatim from `rendering/worldLife.js`
  to `game/timeOfDay.js`, beside the wind; worldLife imports and exports it
  as before (nothing it draws changes). The banner reads them there without
  pulling the world's life into an import cycle (`four-lines`).
- **The proof's place**: Blacksmith Bro and Gavel Greg change places
  (`src/data/stallTownRows.js`), so the forge stands in a row an upright
  phone shows clear of the top bar (STL measured the top row under it).
- **Stand-ins** (`tools/art/forge-stall-standin.py`):
  `public/sprites/props/stall-forge.png` is the plain stall at 320 px (160
  game px), `stall-forge-banner.png` a drawn dark red banner with a black
  hammer and two points. Clearly not his.
- **His picture in** (`tools/art/forge-stall.mjs <picture>`): through
  `process.js` in Chromium (keyOut, objectsIn, cropObject, resize,
  hardenAndMap, reduceColours to 256, a palette PNG), the left thing the
  stall at 320 px wide, the right the banner at 80 px long, written over the
  stand-ins. Tried on a made-up two-thing picture on magenta: both found and
  written.
- Loaded with the plain stall, behind the loading screen, in the stall town
  only (`loadStallArt`, `loadSetLater`): about 0.3 MB more on the chip in the
  preview; nothing in the live game.

## The check

`node tools/qa/mp/run.mjs stalltown` (an upright phone, the world): 11 of 11,
with the new 2b: the forge 160 game px wide behind Blacksmith Bro, its banner
40 game px, its rotation changing over 1.5 s (-0.007 to 0.038 rad).

## Not done here (flags)

- **The coals' glow and the light's shape** (the forge page's builder note
  2): the stall's pictures are drawn as plain pictures (Assets), not as the
  lit colour numbers the hot list and the shapes act on; a lit stall is its
  own step, with the light's shapes for stalls (plan 13e item 3).
- **The beam's place** is set by eye on the stand-in; his picture's awning
  may sit elsewhere: one number in `STALL_ART` after a look.

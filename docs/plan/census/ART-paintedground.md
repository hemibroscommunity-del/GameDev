# ART part 7 (v2.3.7090): the owner's painted meadow grass, in the game

A TRIAL (draft PR #2563): it does not land unless the owner decides the
world's look ("Change now" to paint, or "Keep pixel"). The card:
`docs/plan/cards/ART.md`; the plan: `docs/ART-REMAKE-PLAN.md` (4c, the ground
and the light).

The owner, 03:07 UTC 2026-12-03, attaching his picture: *"Here's the result"*
(a digital painting of the commons' brief, "short green grass with a few small
wildflowers", `plan.js` regions.commons; kept at
`docs/design/owner-2026-12-03-painted-ground/meadow-grass-painted.png`, 1254 x
1254, sha256 e733d353...).

## What was done

| step | how |
|---|---|
| the picture to the game's file | `tools/art/painted-ground.mjs`: the Ground Studio's own road (`public/tools/ground/app.js` prepare and finalize, `process.js` run in Chromium): squared, made seamless by the hard cut (an overlap of 240 px), shrunk to the 1024 px tile, cut to ONE palette of 96 (`pairPalette`, `PIXEL.groundPairColours`), every pixel moved onto it and the stray ones cleaned (`hardenAndMap`), written as the Studio's Download all writes it (`encodePalettePng`). Nothing hand-edited. Output `public/world/ground/commons-painted-A.png` (351 KB, 1024 x 1024, a palette PNG) |
| the switch | `?paintedground=1` (switch table row, a lever, off by default): the page asks `switches.js` (`wheelTrial.js`) and sends the ground worker one `painted` message before its start; the worker then lays the painted file in BOTH of the commons' versions' place (A and B; one picture was made). `ground-worker.js` PAINTED |
| without the switch | nothing new is sent or downloaded: today's `commons-A.png` and `commons-B.png`, byte for byte (`mp-paintedground` asserts which files were asked for each way) |
| the light | the Wheel's ground is lit by each piece's OWN colours (`wheelGround.js`, LIT part 4, `litColGrad`): the painted picture is laid in the same pieces and lit the same way, with nothing added |
| edges and blends | left as they are: made from the pixel swatch, so where the commons meets the town's yards or a spoke's first land the edge is today's ragged pixel edge against painted grass |

## Measurements

| | today's A | today's B | painted |
|---|---|---|---|
| colours used | 64 | 64 | **94 of the 96** |
| mean colour (RGB) | 110, 147, 46 | 108, 145, 43 | 114, 146, 31 |
| mean brightness | 0.487 | 0.481 | 0.484 |
| brightness spread (sd) | 0.116 | 0.107 | **0.041** |
| pixels taking any step of light (step > LIT's GROUND_GATE 0.05) | 34.7% | 37.4% | **1.6%** |
| ...a full step (> 0.10) | 12.7% | 13.6% | 0.3% |

- **How alike after the cut**: the same average green and brightness; half of
  the painted picture's 94 colours lie within 10 RGB steps of one of today's
  (median 9.8, mean 14.4); moved onto today's colours its pixels would shift
  9.4 RGB steps on average. The colours are close; the DRAWING is not: the
  painted grass has a third of today's contrast (soft brushed clumps, no crisp
  blades). The cut to 96 moved the painting only 2.9 RGB steps a pixel on
  average: it keeps its look.
- **The light** (ART-REMAKE-PLAN 4c, confirmed): lit by its own colours, only
  1.6% of the painted grass takes a step of light against 35% of today's. By
  night it reads almost flat (its brightness and the night's colour, no clump
  rims lit). Making it take the light (the edge measured over a few pixels, or
  a stored shape) is the LIT builders' change, not made here.
- **Stripes when tiled**: tiled 2 x 2 the joins do not show; the clumps' lean
  from upper left to lower right reads as a faint diagonal grain, not stripes.
  The flowers repeat every 512 game px (one tile), about twice a screen's
  height on a phone: a careful eye may spot the same little group of flowers
  again.
- **MB**: none raised. Under the switch the painted file replaces the
  commons' two pictures (one file, fetched once; decoded for each version as
  today's two are); off, nothing changes.

## The phone check

`node tools/qa/mp/run.mjs paintedground` (an upright phone, dpr 3, the world:
"BroTown" on the screen): without the switch and with it, walks to the
nearest commons grass (worked out from the plan's material map), looks by day
and by night (`?lit=1`: this box's software chip draws flat otherwise), and
checks which ground files were asked for. Pictures in `tools/qa/mp/out/`;
the side-by-side `docs/shots/art-paintedground-day-night.webp`; the wind and the tufts `docs/shots/art-paintedground-wind-tufts.webp` (two moments 1.4 s apart, what moved between them x6, and the tufts).

On this box: the local worker's first join sometimes never answers ("Still
connecting"), and its idle sweep logs a slow way in out (the banner; the
ground stays drawn): the scenario keeps the page's input clock fresh and
tries the way in once more.

## Where the owner walks

BroTown Commons is the green land round the town. From where you appear,
walk out of the town in any direction until the yards' packed earth gives way
to grass (a few seconds); every bit of the commons is painted under the
switch.

## Job 2 (the owner on the preview, 04:24 UTC: *"Fine but still looks flat. Real grass would have blades coming up to the feet in a hair like fashion. Any wind would help too"*)

Both on this same trial branch, each behind its own off-by-default switch.

### The wind, `?grasswind=1` (`src/rendering/wheelWind.js`)

- A soft darker shade rolls across the meadow grass as gusts pass, and inside
  a gust a fine light sheen streaks downwind. The SAME gust fronts as the
  trees' (`worldLife.js gustAt`), on the same clock (`lifeClock.js`, which
  worldLife now sets) and wind (`timeOfDay.js windAt`): the phases are
  wrapped on the CPU, so the chip never multiplies a large clock.
- One quad a piece of ground that holds the grass, made and freed with the
  piece, as the water's: the ground worker lays each piece's GRASS FIELD
  under the switch (`ground-worker.js GRASS WIND`: a texel an art px, read
  smooth, so the shade fades at the grass's edge and never touches a yard).
  Its own program; ONE_BATCHER and the LIT programs untouched. The sheen dims
  with the sky's light (`lightingAt`).
- Measured (the phone test on the commons): 40 quads (31 with their own
  field, 9 sharing one texel), fields 2.2 MB on the chip and the same in the
  page; two uniforms a frame; no structural change, nothing read back.
  Frame time on a phone not measured here (a software chip).
- Built behind the Wheel's loading screen only under the switch; WebGL2
  only; a program that does not link leaves the grass still.

### The tufts, `?grasstufts=1` (`src/rendering/grassTufts.js`)

- At most 120 tufts round you (REACH 380 game px), one sprite each in the
  entity layer, foot at its ground point, so the depth pass sorts them with
  the bro. Where: a cell grid of 24 game px, 55% of cells by a hash (the same
  tufts in the same places every time), only where the ground DRAWN is the
  commons at the spot and a little round it (`wheelGroundAt`, the footstep
  sound's reader). Placed again only after a 48 px walk (0.4 ms a placing on
  this box); each frame only their lean changes (the gusts, and a breeze's
  flutter).
- The art: a STAND-IN, `public/world/trial/grass-tufts-standin.png` (384 x
  56, six tufts of 64 x 56, 48 colours), drawn by
  `tools/art/grass-tufts-standin.py` in the greens of the owner's painted
  meadow. His own painted sheet replaces the file (the same cells).
- Loaded behind the Wheel's loading screen only under the switch (86 KB on
  the chip), freed when the Wheel is left.
- Seen: a tuft can draw over a townsperson's name plate where the plate
  stands over grass.

Nothing under `server/`, no bake, no placing: the tufts are the page's own.

## PREVIEW 4 (the owner, 06:15 UTC: *"Looks pretty good a bit too windy though and it doesn't cover any shoes for blades of grass"*)

- **Calmer wind** (`wheelWind.js`, numbers to ask more or less of): the
  shade 0.24 -> 0.12 at a gust's strongest; the sheen 0.15 -> 0.07, and
  between gusts 0.25 -> 0.10 of it; only a gust's strong part shows now
  (`smoothstep(0.35, 1.0, ...)`), so fewer and smaller patches roll by. The
  gusts keep the trees' timing. Tufts' lean (`grassTufts.js`): flutter 0.06
  -> 0.025 rad, lean at rest 0.05 -> 0.02, a gust's extra 0.30 -> 0.12.
- **Blades over the shoes**: the figure's feet are drawn about 52 game px
  below its position (depthSort.js v2.3.2748) and the sparse field was laid
  round the position, so a shoe was bare most of the time. Now a BED of
  smaller tufts (0.4 of the picture, blades about 20 game px) on a fine grid
  fixed to the ground (8 x 5 game px, every cell that is grass) round the
  FEET (26 px each side, 12 north to 9 south of the feet line; the renderer
  hands in `figureFeetY`): the rows just south of the feet are drawn over the
  shoes by the depth pass, the rows north behind the legs. Laid again when
  the feet cross a cell (positions and pictures; a structural change only
  where the grass ends). The sparse field is now laid round the feet too.
  Hard count: 36 in the bed + 120 in the field = 156 sprites.
- Checked (`mp-paintedground` tufts look): standing, 14 of the bed in the
  front layer; walking across the grass, 14, 14, 9, 12, 12, 12 at six looks.

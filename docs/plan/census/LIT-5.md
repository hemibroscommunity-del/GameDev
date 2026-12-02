# LIT part 5 (v2.3.6964): what casts light, the night back, the clean-up

The card: `docs/plan/cards/LIT.md` (PR 5); parts 1 to 4's notes `LIT-1.md`
to `LIT-4.md`. The suite: `server/test/lit-lights.test.mjs`; the pictures:
`mp-litlook` (`monster` reads the hot rows now).

Picture for the owner: `docs/shots/lit-fire-glow.webp` (the fire goblin
lit, left, and flat, right, the same frame: his flame hair and torch keep
their full brightness while his body is shaded).

## What glows (items 1 and 3)

- **A pixel glows when its picture holds fire AND its colour is fire's.**
  The colour (`litShape.js litGlow`, its JS twin `glowOf`): red the strongest
  and blue the weakest, red over 0.78, green over 0.3 of red (not a plain
  red: a roof, a cloak, blood), blue under 0.4 of red (skin, sand, blonde
  hair, wood stay shaded). A glowing pixel is never darker than its colour
  (the sun shades it no more) and by night is brighter (`GLOW_NIGHT` 0.35 of
  the moon's weight: up to about 16%).
- **The colour alone was wrong**, measured over the art (the share of each
  picture's solid pixels in fire's colours): the autumn maple 46%, the
  roads 85%, the sky land's ground 81%, the commons' second page 26%, a
  building's page up to 16% (its roofs). So a picture SAYS it holds fire: a
  bit a row of the colours' atlas (`uLitHot`, 256 bits in four vec4s, 16 a
  float; `litHotRow`), set when a hot picture takes its row and cleared when
  the row is given back (`paletteTex.js giveRow`). No vertex id grows (the
  one program's ids are at 49,231 of 65,535 and a fourth group would not
  fit), no texture, no slot: one uniform array in the group every lit
  program already binds.
- **What holds fire** (`HOT_ART`, by its file; `hotArt`): the fire goblin's
  strips (its flame hair and torch: 22% of a walk's pixels; its fireball
  48%; its smouldering remains 6%), the Flame Fields' object pages
  (`ember-1`, `ember-2`: the charred stumps' embers, 4%), and BroTown's lamp
  posts' page (`town-1`: lamps, barrels and crates, the glass 0.6%). The
  ground's pieces in the Flame Fields, past BroTown's safe ring, by their
  place (`wheelGround.js emberPiece`, `zones.js wheelLandAt`): the lava's
  bright cracks and the embers' sand.
- **Not**: the buildings (their roofs are fire's colours; their lamps glow
  by `wheelLife.js`), the characters (no flame on a character: the "flame
  hair" of the card is the goblin's, LIT-2), the water. Spells, loot beams
  and hit sparks are drawn additive by their own effects, never by the lit
  programs: they were never shaded.
- **The lamp posts light the night.** The night's light map lit only the
  old map's props (`PROP_LIGHTS`); the Wheel's lamp posts were in no light
  (the Wheel was held at daylight). Now each lamp post on screen lights a
  pool round its glass, shines there over the dark (its halo) and lights
  the shapes round it as one of the lit program's lamps
  (`wheelObjects.js forEachWheelLamp`, asked only by night).

## The staircase mended (item 2)

The slope was the bilinear height's own inside one 4 x 4 block: it jumps at
every block's edge, so a shaded band's edge stepped in 4 px blocks on a big
smooth body (the white tee, the snowman's lower ball). Now the slope is the
difference of the bilinear height half a block either side
(`litSlope9`, read from the 3 x 3 blocks round the nearest block's middle):
the same slope at a block's middle, and no jump anywhere (lit-lights §3a: a
sixteenth of a block apart it changes 4x less than the old one did). The
point read is the texel's middle, so a band's edge falls on the art's own
pixels, never through one. Both programs: the world's (`litGrad`) and the
characters' (`lookLitGrad`).

**Its cost: 9 reads of the shape a lit pixel where there were 4** (on the
shaped pictures: objects, monsters, characters; not the ground or the
water). No draw, no program, no texture added.

## The trees' star ridges (item 4)

The distance to the edge of a lobed crown is a star: a ridge down every
lobe, meeting in the middle, drawn by the light as a hard line lit on one
side and shaded on the other. An object's (not a building's, not a
monster's) distance is now held under its own mean over a box of 0.45 of the
dome's radius, twice (`shape-bake.mjs ridgesRounded`, `SHAPE.RIDGE_K`): the
ridges round off, the crown swells to one dome, the edge keeps its fall.
**34 shapes re-baked** (the land pages, the five woods, the five ores); the
buildings', monsters' and characters' unchanged (`--check` passes).

## Remains and the fireball through the lit door (item 5)

The fire goblin's fireball and remains, the skeleton's remains and the
snowman's remains were loaded whole (full colour on the chip); their shapes
were baked in part 2 and never asked for. They now come through the strip
door (`loadTrackedStrip`, one frame): colour numbers (a quarter of the
memory), their shape under them, lit. The snowball stays full colour (no
256-colour file).

## Day and night (items 6 and 8)

- **THE NIGHT IS BACK ON** (`timeOfDay.js nightHeld`, `worldTrial.js`): the
  world takes the 40-minute day again. **`?night=0`** holds the Wheel at
  daylight as from v2.3.2963 (a row in the switch table). Screen only: the
  hour is the phone's own clock (no server, no wire). The phone tests keep
  their pinned day (`harness.mjs`, `__btTod = 'day'`).
- **The night a little lighter**: 0.50 0.54 0.78 -> 0.60 0.64 0.84 (its dawn
  0.62 0.60 0.76 -> 0.68 0.66 0.80), the same blue. The owner found the
  Wheel's night "too dark" (2026-10-01).
- **The water's bands calmer**: `WATER_TILT` 0.2 -> 0.15 (LIT-4: 0.2 drew
  busy moving stripes stronger than the glints; 0.12 drew nothing).

## Clean-up (item 7)

The comments that said the world has no night (litShape.js's hold,
wheelLife.js, timeOfDay.js); the card's correction marked as corrected
again.

## The MB measured

`mp-membudget` with `?lit=1` on the test box, one run (three trips): artCache
10.7, gpu 72.8, canvases 10.2, sound 17.9, heap 40.6, buffers 27.2, workers
18.1, total 197 (part 4: 11.2, 72.8, 10.2, 17.9, 41.2, 27.3, 21.1, 198).
**No line raised.** The remains and the fireball as colour numbers take less
on the chip than whole; the 34 re-baked shapes are the same size.

## What looked poor, and what is left

- **Lava and embers glow only by day's measure**: never shaded, a band
  brighter by night; under the night's dark light map they still darken
  with everything else. A hole in the light map round lava would make it
  shine at night (a light a lava pool: the ground knows no pools).
- **What holds fire is by file**: a page that mixes fire with fire-coloured
  things (none today: town-1's barrels and crates are wood) would glow both.
- **The 9 reads a shaped pixel** are not measured on a phone.
- **Characters on a Windows or Mac computer** stay unlit (part 3's; the next
  PR's). The smoother edge on the white tee shows on phones and tablets.
- Not tuned on a phone; the night's colour and `GLOW_NIGHT` are the owner's
  eye on the iPhone.

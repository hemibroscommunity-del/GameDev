# LIT part 4 (v2.3.6963): the ground and the water lit

The card: `docs/plan/cards/LIT.md` (PR 4, its dodges D1 to D6); parts 1 to
3's notes `LIT-1.md` to `LIT-3.md`. This is what part 5 (what casts light,
the stepped edge, day and night tuned, clean-up) needs on top.

Picture for the owner: `docs/shots/lit-ground-water.webp` (BroTown's ground
and the commons' pond, flat on the left, lit on the right, the same instant).

## What is lit

- **The Wheel's ground**, every piece the ground worker lays
  (`wheelGround.js _source`, `makePaletteSource({ litColours: true })`):
  BroTown's plaza and streets, the commons' grass, every land's swatches, the
  banks, and still water where the water is drawn as its pictures
  (`?nowaves`, the lanes' still rung).
- **The moving water** (`wheelWater.js`): the sea, the shallows, fresh water
  and the rivers, through lit copies of its four programs.
- **On a Windows or Mac computer too**: the ground is drawn by the palette
  program there (the three programs), which has its lit variant since part 1,
  and the water's program is the same everywhere. Unlike the characters
  (part 3), nothing here is drawn by Pixi's own program.

**Not lit**: the Wheel's small overview under the pieces (a canvas in the
plan's colours, seen only while a piece is still being laid); the farm's,
the dungeons' and the arena's ground (not the Wheel's pieces); the minimap.
A software renderer stays flat (part 1's rule); `?lit=1` lights it.

## How: no shape stored (the card's "no stored shape if the program can work it out")

- **The ground's height is its own brightness.** The palette programs
  already read the four colour numbers round each pixel and their four
  colours to blend them as smooth sampling would. The lit blend
  (`litShape.js litBlendText`, spliced in place of the flat blend by
  `paletteTex.js litBlend`) keeps those four colours and, for a picture
  marked to be lit by its colours, takes their brightness's bilinear slope
  (`litColGrad`): **no read more** than the flat blend, nothing stored,
  nothing more on the chip, nothing on the page's thread. Where the four
  numbers are one (a flat patch) the colour is read once and the slope is 0:
  exactly its own colour.
- **The gate.** A step of brightness under `GROUND_GATE` (0.05) between
  neighbours is no slope; above it the slope rises to `GROUND_RISE` (5) px of
  height from black to white. Tuned on a CPU copy over the swatches
  (`public/world/ground/*.png`, a scratch script: the program's sum at each
  texel, the bands, side by side): at 3 with no gate the town's soft-edged
  stones took no band; at 5 to 7 with no gate the stones' faces streaked
  with the swatches' own dither and the sand speckled; 5 with the gate lit
  the stones' rims and the grass's tufts and left the sand calm.
- **The mark.** `_btPal.litCol` (never beside a shape: a shaped picture is
  read by its shape). It rides in the vertex's texture id as 512 more
  (`paletteTex.js litAdd`: 256 a shape, 512 its colours, 0 while the flat
  programs draw): the palette program's rows to 767 (16 x 767 + 15), the one
  program's codes to 769 (64 x 769 + 15 = 49,231), inside Pixi's 16 bits.
  The lit vertices read `vLit` 2 for it; the fragments read a shape only for
  `vLit` 1 and the colours' slope only for `vLit` 2; `litShade` and the
  bands are part 1's, unchanged.
- **The water's swell is its own slope.** The swell sways the picture by
  `off`, the sum of three waves `A d sin(phase)` -- which is the gradient of
  the height `-sum (A / k) cos(phase)` (a river's noise likewise). So the
  water is lit with no new reading: `litShade(off x WATER_TILT, dFdx(vWorld),
  dFdy(vWorld))` (0.2), multiplying the picture's colour before the glints,
  crests and foam are laid on it. Only where it moves (`amp > 0`): calm water,
  the self-test's strength 0, `?nowaves` and the lanes' still rung exactly
  as before. Lit copies of the four programs (`bt-wheel-water-lit`,
  `-all-lit`, `-pal-lit`, `-pal-all-lit`, in `drawLanes.js PROGRAMS` and
  `docs/LANES.md`), chosen once (`litOn`, latched at the first build); one
  that does not link, or a splice that missed, is built flat again
  (`__btWaves.probe().litFallback`, `litWhy`). **Trap found**: the flat
  water program's text has no `#version`, so Pixi builds it as GLSL ES 1.00
  (`addProgramDefines`); the light's lines need 3.00 (`texelFetch`, `flat`),
  so the lit copy carries `#version 300 es` (the palette twin always did).
  The first build linked nowhere ("Vertex shader is not compiled").
- `?lit=0`: no id changed (`litAdd` 0), the flat texts untouched (checked:
  `lit-ground.test` §3a), the water's flat programs built.

## The MB measured

**Nothing stored, nothing more on the chip.** `mp-membudget` with `?lit=1` on
the test box, one run (three trips), against part 3's reading:

| line | part 3 (main) | this | budget |
|---|---|---|---|
| artCache | 11.2 | 11.2 | 12.2 |
| gpu | 73.3 | 72.8 | 94 |
| canvases | 10.7 | 10.2 | 14.7 |
| sound | 18.1 | 17.9 | 19.9 |
| heap | 41.3 | 41.2 | 42.5 |
| buffers | 27.3 | 27.3 | 27.5 |
| workers | 21.1 | 21.1 | 24.3 |
| total | 198.8 | 198 | 216 |

**No line raised.** The differences are the run's scatter. CI's chip draws
in software: flat, as before.

## The frame

`mp-phoneframe`, the software chip, one run each (`?lit=1` / `?lit=0`):

| stop | JS work a frame, mean ms lit / flat | sim lit / flat | frames a second lit / flat |
|---|---|---|---|
| BroTown, standing | 10.42 / 7.38 | 2.48 / 1.78 | 1.1 / 1.8 |
| BroTown, walking | 9.53 / 8.49 | 2.11 / 1.65 | 1.3 / 1.9 |
| Flame Fields, fighting | 10.82 / 10.19 | 1.88 / 1.54 | 1.7 / 4.6 |
| Flame Fields, walking | 11.55 / 8.60 | 1.98 / 1.34 | 2.0 / 4.9 |

- This PR adds **no work on the page**: no bake, no load, nothing a frame
  but a uniform the water's meshes share; no draw call and no program added
  (draws 69.5 / 69.7, programs 55.5 / 54.7 in town). The lit page reads 1 to
  3 ms more because the software chip draws lit pixels at about half the
  speed (TRAPS §225) and the ground is now most of the screen, so it takes
  this box's four CPUs from the page: the simulation, which lit never
  touches, reads 0.3 to 0.7 ms more too. Part 3's lit page read 7.8 / 7.5 /
  9.5 / 8.6: the ground's light is the larger share of the software chip's
  cost now. A software renderer stays flat by default for exactly this.
- **A phone's chip is not measured here.** The ground adds, a pixel, the
  four colours' brightness (three dot products), a length, and part 1's
  `litShade` (a normalize, two dot products, the lamp loop, mostly skipped by
  day) -- and only where the four numbers differ. The water adds `litShade`
  only. The card's line ("no slower than before by more than 1 ms") can
  only be read on the owner's iPhone; `?lit=0` is the off-ramp.
- `mp-questline` (playable): 187 of 187 (flat on this box).

## Looked at (`mp-litlook`: `ground`, `ground-off`)

- BroTown by day, lit against the same instant unlit (`__btLitHold` weights
  0), only the pixels that held still between two unlit pictures: 19.9% of
  the town's ground and buildings change; of the made-lighter, 0.674 lie on
  the sun's side of their edge, of the made-darker 0.643 on the shaded side.
  Planted sign flip (D6): 0.539 / 0.552, red against the line 0.55 -- thin,
  as the crop holds the town's objects, lit right by their shapes.
- The pond at the commons' nearest fishing spot: the water and its bank,
  69% of pixels changed against 0.23% for the unlit picture against itself.
- `ground-off`: no ground piece marked, the flat water program.
- Pictures: `tools/qa/mp/out/litlook-ground{,-off}-{town,water}*.png`
  (`-unlit`, `-night` with the lever).

## What looked poor

- **The water's bands are busy.** On the pond the swell lit draws diagonal
  stripes of a lighter and a darker band across the whole surface, moving;
  they read as rolling water, but are stronger than the glints. `WATER_TILT`
  0.2 (0.3 was busier, 0.12 drew nothing on a pond); part 5, or the owner on
  the iPhone, may want 0.12 to 0.15, or the bands held to +-1 on water.
- **The water's bands are not at the pictures' grain**: the swell is smooth,
  so a band's edge is a smooth curve a device px at a time, not a picture
  px; everything else on the water is worked out an art px at a time. To
  put it on the grain, the light's slope would be worked out at `Pa` (the
  art px's middle): three more sines and a noise a pixel.
- **The ground is a few percent darker overall**: more pixels step down than
  up (60,800 against 31,400 in the town's crop), part 1's pattern (a normal
  tilted any way but toward the sun takes less light than flat ground).
- **The ground's relief is detail, not shape**: a stone's rim, a tuft's
  edge. A slope across a whole swatch (a hill) is not in the art's colours
  and cannot be lit this way.
- Not tuned on a phone.

## What part 5 must know

- **The constants**: `LIT.GROUND_RISE`, `GROUND_GATE`, `WATER_TILT`
  (`litShape.js`), with part 1's `BAND_K`, `LIFT`, `SINK`, which the ground
  and water share.
- **Night**: the ground and water take the moon and the lamps through
  `litShade` like everything else (the lamp loop runs on every ground pixel
  that differs from its neighbours by night: a phone's cost to watch when
  night comes back). The light map's own darkness is not in the held
  pictures.
- **Emissive ground** (lava, the Flame Fields' embers) is shaded like rock:
  a glowing colour should give light, not take it (part 2's note on fire).
  A per-colour "glows" flag in the palette's row would mend both.
- **The water's sign**: `off` is the gradient of `-sum (A / k) cos`; if the
  crests read as troughs on the phone, negate `WATER_TILT`.
- **The wrong-side check is thin** (D6, 0.55 against 0.539): a crop of plain
  ground away from buildings would make it firm.
- `server/test/lit-ground.test.mjs` imports the page's rendering modules
  (Pixi loads in node): it holds D1 to D5.

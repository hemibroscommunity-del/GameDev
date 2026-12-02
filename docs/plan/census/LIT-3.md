# LIT part 3 (v2.3.6962): the characters lit

The card: `docs/plan/cards/LIT.md`; part 1's notes `LIT-1.md` (the program,
the uniforms), part 2's `LIT-2.md` (the monsters). This is what part 4 (the
ground and the water) and part 5 (what casts light) need on top.

## What is lit

Everything the LOOK program draws (`src/rendering/lookPalette.js`, its own
program, not the palette's): the bro and every other player in every pose
it has as colour numbers (stand, jog, hit, dodge, mine, fish, pickup), the
tee, the hair and hats (`heads`), the heads drawn over armour
(`bodyheads`), the armour walking (`gearwalk`) and fighting (`gear`), the
swing's and the bow's stand-ins (`standin`, `standinlegs`), the cook's, the
lumberjack's and the farmer's figures (`skills`), the weapons in hand
(`weapons`), and the townsfolk, who are made of the same sheets. 230 sheets
in 10 sets, every one with its shape.

**Not lit** (still drawn flat):

- **A Windows or Mac computer**: the look program is not built there
  (`lookPaletteChoice.js`: the shader compiler took minutes), so every
  character is drawn from its full-colour sheets by Pixi's own program,
  which has no light. The judges play on computers: lighting those is a lit
  variant of Pixi's sprite program (or the look program made to build
  there): its own PR.
- The few looks the look program still refuses on a phone and draws from
  full-colour copies (`playerSkins.js getLookBodyFrame` returns null): a
  look with a drawing (a tattoo, a trouser print), an eye style that erases
  on that sheet, the shield held facing south (the "south block"), the
  fishing cast in a shirt.
- The combat armour where the look program's shine form did not build
  (`lookSheenOn()` false): its RGBA strips, as before.
- Pets, mounts, effects: not characters (part 5's).

## How

- **The shape rides in each sheet's own texture**: rows between its table
  and its header, a byte a 4 x 4 block of DISPLAY texels (a stand sheet's
  four source pixels are one), the red byte of each texel
  (`lookUnpack.js lookSheetRows(..., shaped)`, `lookShapeBand`). The header
  gains value 70 (the shape's first row) and byte 0's 32 (the sheet is lit).
  No texture slot added (the look program's seven units are unchanged), no
  batch broken, freed with its sheet. In a page of the atlas the rows are
  part of the sheet's planned place.
- **The program**: `litShape.js`'s lines spliced into a copy of the look
  program's text (`litLookVert`, `litLookFrag`, the same for the shine
  form), the shape read through the sheet's one fetch chain
  (`lookLitGrad`), applied to the colour after the reading, before the
  sprite's tint. Programs `bt-look-batch-lit` and `bt-look-sheen-batch-lit`
  (`drawLanes.js`). A sheet not marked draws exactly as the flat program.
  One that does not link falls back to the flat program, every sheet's
  header sent again unmarked (`lookLitFallback`).
- **When**: decided ONCE a renderer exists (`lookLit`, latched). The plan of
  the atlas pages waits for the renderer's word (`litShape.js
  whenLitKnown`: no clock, TRAPS §279; the loading screen keeps its own
  cap), because the renderer is often made after the sheets begin to load.
- **The shapes are fetched one file a set** (`public/world/shapes/look/
  <set>.png`, 256 greys, LOOK_SHAPE_FILE_W = 1024 bytes a row, the sheets'
  shapes in the manifest's order) and read on the reader's worker
  (`stripRead.js readLookShapes`, `png8Worker.js` `lookShape`: 5 s of
  silence is no shape, the set drawn flat). Each sheet's shape is laid into
  its bytes when they are first sent to the chip, then let go of: the page
  keeps none. A sheet sent again whole (a lost context's rebuild) asks for
  its set's file again and sends its shape's rows alone (`shapeDirty`).
- **The default look is drawn from the numbers while lit** (`lookFrames`):
  a look of no colours (the default bro; a townsperson as drawn) went to
  its shipped full-colour sheet, which no light reaches. One row of the
  colours' atlas. `?lit=0`: its shipped sheet, as before.
- `?lit=0` (and a software renderer): no row, no fetch, the flat program:
  every sheet byte for byte as before.

## One reading a pose (the card's rule)

`tools/art/shape-bake.mjs lookShapeOf`: a layer drawn over the body in the
SAME frames (the same count and frame size) is shaped by the dome of the
body and the layer together (the union of their silhouettes) at the body's
own radius: the tee and the walking chest and greaves over `body/<pose>`,
the heads over armour over `body/<pose>` (10 of 11: `jog-east-head` has 25
frames to the body's 28), a stand-in's torso over its body, the jog's legs
under a torso over `body/jog-*`. 70 sheets share. Where the layer lies on
the body its height IS the body's, so the chest plate reads as the chest,
not a pillow with a dark hem over the belly; where it stands out (a
pauldron) the body's rise carries on. The hair and hats (one frame a
facing, worn on every pose), the fighting armour (its own frames), the
weapons and the skill figures are shaped by their own silhouettes.
Looked at side by side (`tools/art/lit-preview.mjs gearwalk chest-jog-south
3` against `--own`): the shared reading keeps the plate continuous with the
arms and belly.

The bake's numbers (`LOOK_SHAPE`): rise 0.5 (the monsters'), grain 1 (half
the monsters': at 2 the eyes' white and dark blotched the face), no grain
on the brightest pixels (0.62), a radius a sheet (the median of its frames'
widest body, 5 to 24 display px).

`tools/art/lit-preview.mjs <set> <sheet> [frame] [--own]`: the CPU copy of
the program part 2 asked for: a frame flat, by the sun, by a lantern.

## The MB measured

The shapes: 1.17 MB of heights for all 230 sheets (body 135 KB, gear 270,
gearwalk 230, standin 184, skills 166, standinlegs 82, weapons 74,
bodyheads 22, heads 20, shirt 19), 225 KB of files. On the chip a sheet's
rows are a byte a texel (two at 16 bits: the green byte unused), padded to
whole rows: the three atlas pages grew 5.31 -> 5.62 MB, each sheet with a
texture of its own a little taller. In the page: none (each sheet's shape is
let go of once on the chip; `__btLookPalette().litHeld` 0).

`mp-membudget` with `?lit=1` on the test box, main (8a143dc2) against this
change, the highest of three trips:

| line | main | this | budget |
|---|---|---|---|
| artCache | 11.2 | 11.2 | 12.2 |
| gpu | 80.0 | 73.3 | 94 |
| canvases | 10.7 | 10.7 | 14.7 |
| sound | 18.1 | 18.1 | 19.9 |
| heap | 41.3 | 41.3 | 42.5 |
| **buffers** | 26.1 | **27.3** | 26.5 -> **27.5 (RAISED 1.0)** |
| workers | 21.0 | 21.1 | 24.3 |
| total | 203.5 | 198.8 | 216 |

The default bro is drawn from the shared colour numbers while lit (the only
place the light reaches), so his full-colour sheets need not be sent to
the chip: most likely why gpu read 6.7 MB less and the total 4.7 MB less
(not traced sheet by sheet). The page's buffers read 1.2 MB more;
not the shapes (none held) and not traced further: part 4 may want to find
it (`mp-membudget QA_MB_SNAP` takes heap snapshots at a stop). CI's chip
draws in software: flat, no shape fetched, no row: its reading as before
(`?lit=0` the same).

## The frame

`mp-phoneframe`, the software chip, one run each (`?lit=1` / `?lit=0`):

| stop | JS work a frame, mean ms lit / flat | draws lit / flat | frames a second lit / flat |
|---|---|---|---|
| BroTown, standing | 7.78 / 7.71 | 69.75 / 69 | 1.3 / 1.9 |
| BroTown, walking | 7.48 / 8.37 | 69.67 / 70.86 | 1.5 / 2.0 |
| Flame Fields, fighting | 9.51 / 7.42 | 44 / 47.56 | 2.2 / 5.5 |
| Flame Fields, walking | 8.59 / 9.19 | 48 / 44 | 2.1 / 5.1 |

- This PR adds NO work a frame on the page: the bake is offline, the shape
  read on the worker and laid when the sheet is first sent. The fight's
  +2 ms is part 2's pattern (the software chip draws lit pixels at about
  half the speed, TRAPS §225, and takes this box's CPUs from the page; the
  simulation, which lit never touches, reads 1.62 against 1.06). No draw
  call and no batch added: the lit look program replaces the flat one.
- The look program is the heaviest the game has (every texel coloured by
  hand, four-way fetch chains); lighting adds four more fetches and the
  light's arithmetic to each solid pixel of a character. A phone's chip is
  not measured here: the iPhone is the judge, `?lit=0` the off-ramp.

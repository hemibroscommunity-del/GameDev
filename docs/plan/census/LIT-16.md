# LIT part 16 (v2.3.6977): the farm's ground and the dungeons' floor

The card: `docs/plan/cards/LIT.md`; part 14's list `LIT-14.md` ("Left flat"
items 1 and 2). The suite: `server/test/lit-world.test.mjs` §8; the phone
test: `mp-litlook floors` and `floors-off` (asked by
`BT_QA_LIT_ONLY=floors,floors-off`).

Picture for the owner: `docs/shots/lit-floors-cave-farm.webp` (the Great
Cave's floor above, the farm below; lit on the left, the light held off on the
right).

## What this part lit

| piece | how | off-ramp |
|---|---|---|
| **the farm's ground** | already colour numbers (its palette twin, /maps/farm_v2.png, paletteLoad.js kind 'ground'); now lit by its OWN colours, as the Wheel's ground is since part 4 (`litColours`: no shape stored, nothing more on the chip) | `?litfx=0`; `?lit=0` flat |
| **a Wheel dungeon's floor** (the Great Cave, the Foundry Dome, the Buried City, the Goo Grotto) | its land's ground swatch (`/world/ground/<name>-A.png`, already a palette PNG) was a picture tiled by a TilingSprite, which the colour-numbers programs cannot draw. While the world is lit it is read as its numbers (paletteLoad.js kind 'floor', lit by its own colours) and laid as a grid of plain sprites, one a swatch, the last column and row cut to the arena's edge (`floorNumbers.js floorCells`, `tileRenderer.js _rebuildFloorPic`); built once with the arena, let go with it (its own frames; the picture is the floor's free's, as before). Drawn smoothly at the Wheel's own 2 px a game px, with no mipmaps, as the Wheel's ground | `?litfx=0`: the picture, tiled, mipmapped, exactly as before; `?lit=0` too (read as numbers only while lit) |

## MB and ms

- **MB**: a dungeon's floor while lit: 1 MB of numbers on the chip and in the
  page where the picture was 4 MB plus about 1.3 MB of mipmaps: about 4 MB
  less inside a dungeon. The farm: nothing changes (a flag on its numbers).
  `mp-membudget` does not enter a dungeon or the farm: no line moves.
- **ms**: the swatch is read on the palette reader's worker (as the farm's),
  behind the dungeon's loading screen; the grid is 12 sprites made once with
  the arena. No new program, no texture slot, nothing every frame.

## The phone test (QA box, software chip with `?lit=1`, `BT_QA_QUERY=thawjudge=0`)

`floors`: the farm's ground lit by its colours (`__btPaletteLoad` litCol 1); lit
against unlit above the bro, 15.9% of the pixels changed, the lighter ones on
the sun's side of their edges 0.566; the Great Cave's floor as numbers in 12
cells (`__btArenaFloor`), 9.3% changed, sun's side 0.777. 7 of 7.
`floors-off`: the farm's ground flat (litCol 0; 6.0% changed: its lit objects),
the cave's floor the picture (numbers false; 0.8% changed: the monsters). 5 of 5.
Looked at for streaks: none; the farm's dirt shows its own pixel blocks a
touch more under the light.

## The dodges (each planted once and seen red in `lit-world.test`)

- D9 a dungeon's floor read as numbers with the world flat: §8c.
- D10 the floor's grid let go without its own frames (or with its source): §8e.
- D11 the last column and row not cut to the arena's edge: §8a.
- D12 the colour numbers mipmapped: §8d.

## FLAGS

- A dungeon's floor while lit has no mipmaps (colour numbers cannot have
  them): the Wheel's ground has none either and is drawn the same way, so a
  dungeon now looks like the land above it. The other option: keep the
  picture (mipmapped) and leave the floor unlit.
- The swatches meet edge to edge in the grid (the picture's edge pixel read
  for the last half texel) where the TilingSprite wrapped: no seam seen in the
  Great Cave. The other option: an apron of one texel, as the Wheel's pieces.

## Left flat

Nothing of the world's ground. Flat on purpose: the skateboard, dropped
items, loot, coin piles, soot (parts 11 and 14).

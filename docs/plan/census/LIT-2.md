# LIT part 2 (v2.3.6961): the monsters lit

The card: `docs/plan/cards/LIT.md`; part 1's notes: `LIT-1.md` (the program,
the storage, the uniforms). This is what part 3 needs on top.

## What is lit

Every monster strip the strip door loads (`zoneTextures.js
loadTrackedStrip` and `loadTrackedStripRetinted`): the fire goblin, the
mummy, the skeleton, the snowman, the rotcap, the rock golem, the storm eye,
the water frog and the slime, every pose and every death, the bosses (the
same strips, larger) and the recoloured variants (the moss slime, the mire
wisp...: a recolour is the same numbers on another palette, so it keeps its
shape). 75 shapes in `public/world/shapes/monsters/` (the strip's path under
`sprites/monsters/`), made by `node tools/art/shape-bake.mjs` with the 50
object shapes (`--check` re-makes all 125; the objects' are unchanged).

Not lit: what is not a strip of the door's. The remnants and the fireball
are loaded whole through Assets (full colour on the chip): their shapes are
baked with the rest (every square-framed 256-colour file there, a few KB
each) but never asked for, so they are drawn flat until a later part brings
them through the door. Not baked: the snowball and its burst (full colour),
the old 1254 px goblin sheets (no strip of the game's).

## How

- **The shape is each FRAME's own** (the card: "never one dome across a
  whole strip"): the bake cuts the file into its frames (each strip's frames
  are its height square: 256, or 128 for the slime and the snowman), and
  each frame's height is a dome over that frame's silhouette (the exact
  distance to its edge, a rounded rise) plus a little of the art's own light
  and dark. One radius a strip (the median of its frames' widest body), so a
  walk's dome does not breathe from frame to frame.
- **Monsters' own numbers** (`SHAPE.M_*`): rise 0.5 (the objects' 0.75 put
  two dark bands over half a body), grain 2 (5 blotched the fire), and no
  grain on the brightest pixels (luminance 0.62 and up: fire, glowing eyes,
  snow). Tuned on a CPU copy of the program over the goblin, the snowman,
  the rotcap and the frog.
- **Packed with the frames, block for block.** The game crops and packs a
  strip's frames on the reader's worker (`stripPack.js`); every crop's
  corner and size is a multiple of 8 (`trimRules.js`), every frame's left
  edge a multiple of 4, so the shape's 4 x 4 blocks move with them whole
  (`litLayout.js packShape`): no resampling, no block that mixes two frames,
  never a frame late (the shape is in the same texture, under the same
  frame).
- **Part 1's storage, unchanged**: the shape's rows laid under the strip's
  own rows in the same R8 texture (`shapeTail`), on the worker, after the
  strip is numbered for its bundle's row of colours. No texture slot, no
  batch broken, freed with the strip (it IS the strip's texture). The page
  only makes the texture, a sixteenth taller.
- **The hand-over.** The worker reads the shape beside the strip (asked at
  once, `readShape`), and sends it laid under the row-numbered copy
  (`onRow.out`, `onRow.shapeRows`) and as the rows alone (`shapeTail`) for
  the page's own numbering. The strip door's lines are pinned word for word
  by `strip-door.test` and `frame-foot.test`, so the page side names the
  shape by the strip's address just before its call (`picsNumbers.js
  stripShapeNext`, taken at once by `stripAsNumbers`), and the reader asks
  the page's rule for the address (`stripRead.js setStripShapeOf`: it
  imports no Pixi, node tests it).
- **`_btNumbers.h` is the TEXTURE's height** (picture and shape rows) for a
  lit strip, so `framePack.js` packs and gives back every byte the chip is
  sent (a lost chip's rebuild uploads the shape too). `_btPal.h` stays the
  picture's: every CPU reader (the hit chips, the stuck arrows) reads only
  the picture's rows.
- **A shape that does not come is no shape**: missing, a wrong size, or
  5 s of SILENCE (`SHAPE_STALL_MS`, re-armed by every piece that arrives:
  TRAPS §279) -- the monster drawn flat, never held back. This is the card's
  mend D: part 1's `shapeUnder` fetch had no limit; it is now `readShape`,
  for objects and monsters alike (`picture-door.test`: `limit`).
- `?lit=0` (and a software renderer) asks for no shape: the worker, the
  page and the texture are byte for byte today's.

## The MB measured

The shape is a sixteenth of the strip's numbers (on the chip, and in the
page until `framePack.js` deflates it with the frames):

| monster | numbers (MB) | shape rows (MB) | files (KB) |
|---|---|---|---|
| fire goblin | 5.57 | 0.35 | 111 |
| water frog | 5.48 | 0.35 | 108 |
| mummy | 3.77 | 0.24 | 53 |
| snowman | 3.21 | 0.20 | 69 |
| skeleton | 1.89 | 0.12 | 26 |
| rock golem | 1.11 | 0.07 | 21 |
| rotcap | 0.97 | 0.06 | 21 |
| slime | 0.50 | 0.03 | 11 |
| storm eye | 0.50 | 0.03 | 12 |

`mp-membudget` with `?lit=1` on the test box: every line inside, **no line
raised**: gpu at most 78.5 of 94, buffers 26.3 of 26.5 (part 1 raised it to
26.5 for the pages), heap 41.1 of 42.5, total 203.2 of 216. The Flame
Fields' fights: gpu 68.2 / 69.8 / 71.7, total 185.8 / 189.7 / 193.4. CI's
chip draws in software: CI draws flat and fetches no shape, so its reading
is as before. Buffers is the line closest to its edge (0.2 MB): the frog's
and the goblin's lands together would be the place a later family meets it.

## The frame

`mp-phoneframe`, the software chip (`?lit=1` / `?lit=0`):

| stop | JS work a frame, mean ms lit / flat | draws lit / flat | frames a second lit / flat |
|---|---|---|---|
| BroTown, standing | 6.33 / 7.04 | 68.8 / 71 | 1.7 / 2.2 |
| BroTown, walking | 7.85 / 7.28 | 68.1 / 72.9 | 1.7 / 2.7 |
| Flame Fields, fighting | 8.38 / 7.13 | 45.5 / 47.5 | 2.8 / 6.1 |
| Flame Fields, walking | 8.67 / 7.11 | 49.1 / 51.5 | 2.9 / 6.3 |
| the fight again (alone) | 7.99 / 6.55 | | 2.8 / 6.4 |

- This PR adds NO work a frame (all of it is at load: the bake offline, the
  shape on the worker). The fight's 1.2 to 1.4 ms is spread evenly over the
  frame's parts, the game's own simulation included (sim 1.14 against 0.92),
  which lit never touches: the software chip, drawing lit pixels at half the
  speed (TRAPS §225), takes this box's four CPUs from the page. No draw and
  no program added.
- A phone's chip is not measured here: the owner's iPhone is the judge,
  `?lit=0` the off-ramp.
- `mp-questline` (playable): 187 of 187.

## Looked at (`mp-litlook`: `monster`, `monster-off`)

- `window.__btLitStripAB({ picture })`: one lit strip's largest frame drawn
  twice IN THE SAME INSTANT, by the sun and with no light (the sun weight 0:
  the flat picture), off screen. The goblin's walk: 69% of its pixels
  change; the lit frame is 0.945 of the flat one's brightness on its left
  half and 0.875 on its right (lit the right way out: the sun at the upper
  left). Picture: `tools/qa/mp/out/litlook-monster-ab.png`.
- In the world (`litlook-monster-{day,night,hit}.png`): goblins drawn whole,
  no seam between frames, no dark box, no frame late. The night (the lever)
  turns their faces toward the lantern; the light map's own darkness is not
  in the held pictures (as part 1). The hit flash is a tint applied after
  the light; the hit chips read the picture's own rows; the death and its
  shadow read alpha, which the light never touches; a boss is the same strip
  scaled (the program turns the slope by the screen's own derivatives).

## What looked poor

- **Fire is shaded like skin.** The goblin's flame hair and torch fall into
  the dark band on their lower right: a flame should give light, not take
  it. The grain is off on the brightest pixels, but the dome's slope still
  shades them. Part 5 (what casts light) is where emissive parts belong (a
  per-colour "glows" flag in the palette's row would do it without a shape).
- **The quarter-resolution staircase** (part 1's): on a big smooth surface
  (the snowman's lower ball) the shaded band's edge steps in 4 art px
  blocks. At the game's scale a step is about 1 CSS px; on a boss, more.
- **Monsters are about 9% darker overall** lit than flat (two shaded bands
  of 18%, one lit of 15%): the lower half of a dome faces away from a sun
  above. It reads as round; whether it reads as "too dark" is the owner's
  eye on the iPhone.
- Not tuned on a phone.

## What part 3 (the characters) must know

- **The characters are not colour numbers on a strip's row**: they are role
  maps on the look atlas (`lookPalette.js`, its own program, its own 4
  slots). The shape must ride in that family's own texture or atlas page
  the way it does here, or the PR says why not (LIT-1's note stands).
- **One shape a body pose, shared by what is worn over it** (the card):
  bake it from the body's silhouette per frame as here (`frameDepth`,
  `frameHeight` with a radius a strip), not per armour piece; an armour
  piece drawn over the body then needs the BODY's shape at its pixels,
  which is a lookup into another texture: the hard part of part 3.
- The bake's monster options (`shapeOf(bytes, frames, building, monster,
  monOpt)`) take `{ rise, grain, glowL }`: a body may want its own.
- If a family's art is cropped and packed (`gearSheets.js packTrimmed`, the
  same rules, `trimRules.js`), `litLayout.js packShape` packs its shape with
  it as long as its frames' left edges are multiples of 4.
- The CPU copy of the program used to tune (a preview of a strip lit, in
  node) was a scratch file; a part that tunes again may want it in
  `tools/art/` (it is twenty lines over `shapeOf`).

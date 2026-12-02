# LIT part 1 (v2.3.6960): the engine and the world's objects lit

The card: `docs/plan/cards/LIT.md`. This is what PR 2 to 5 need so they do not
read the program again.

## What is lit

Every object page of the Wheel (`public/world/objects/*.png`: the 16
buildings, the town's props, every land's trees, rocks and props: 40 pages),
the woods' five trees (`public/sprites/trees/wood-*.png`) and the five metals'
rocks (`public/sprites/ore/ore-*.png`): 50 shapes in `public/world/shapes/`,
made by `node tools/art/shape-bake.mjs` (`--check` re-makes them in memory and
fails on a difference). The farm's borrowed copies of the pages are lit too
(the same address family, `?farm=1`).

## The storage chosen, and its MB

- **A height a 4 x 4 block of art pixels, a byte each, laid UNDER the
  picture's own rows in its own R8 texture** (`src/rendering/litLayout.js`):
  four of the shape's rows side by side in each texture row (`stride / 4`
  cells each, no gap); `shapeRows = ceil(h / 16)` rows more. The program
  works the picture's own h back from the texture's height (one-to-one,
  checked for every h to 6000).
- Why not a shape atlas: the one program binds 15 pictures and the colours'
  atlas, all 16 of an iPhone's texture units (`paletteTex.js` SLOTS); a
  sixteenth texture would have broken batches or cost a slot.
- **All 50 shapes: 1.49 MB of heights, 501 KB of files.** At BroTown only
  its pages are loaded: on the chip about a sixteenth of each page
  (`window.__btLit().shapeMB` counts what is laid).
- `mp-membudget` with `?lit=1` on the test box: `gpu` 74.6 of 94, `buffers`
  **26.0 against 25.5: the line RAISED to 26.5 (1.0 MB)**: the page keeps a
  page's numbers whole (the CPU readers, a re-upload), shape rows included.
  Every other line inside. CI's chip draws in software, so CI draws flat and
  fetches no shape: CI's reading is as before.
- The shape is read on the png8 worker (`png8Worker.js shapeUnder`) and laid
  there; the page's thread only makes the texture (the one-thread law). It
  loads with its page, behind the same screens, and goes when the page goes
  (it IS the page's texture).

## The frame, before and after

`mp-phoneframe` on the test box (software chip, so `?lit=1` vs `?lit=0`, one
run each):

| stop | JS work a frame, lit / flat (mean ms) | draws a frame | frames a second (the software chip) |
|---|---|---|---|
| BroTown, standing | 8.47 / 8.49 | 69.5 / 69 | 1.2 / 1.5 |
| BroTown, walking | 7.80 / 9.71 | 69.8 / 69.2 | 1.4 / 1.6 |
| Flame Fields, fighting | 13.09 / 9.83 | 42 / 48 | 1.9 / 3.6 |
| Flame Fields, walking | 8.46 / 9.97 | 48 / 54 | 2.4 / 3.6 |

- The page's own work is the same within this box's scatter (the fight's
  13 ms is one run's spread: its p50 11.4 against 9.4); no draw call and no
  program switch added: lit and flat sprites share their batches.
- **The software chip draws lit pixels about half as fast** (it runs every
  branch for every pixel: TRAPS §225), which is why a software renderer stays
  flat by default. A phone's chip skips a branch a whole quad agrees on; what
  it spends is **not measured here**: the iPhone is the judge, and `?lit=0`
  the off-ramp.
- `mp-questline` (playable): 187 of 187, flat on this box.

## What PR 2 to 5 must know about the program

- **The flag.** A sprite is lit when its texture source carries a shape
  (`src._btPal.lit`, set by `makePaletteSource({ shapeRows })`). It rides in
  the vertex's texture id: the one program's code `2 + row + 256` (codes
  258..513), the palette program's row `+ 256`. Only `PaletteBatcher` itself
  packs it (`_btLitPack`); the clip, hair-clip and fill batchers draw flat.
- **The variants.** `litPalVert/litPalFrag/litOneVert/litOneFrag` in
  `paletteTex.js` splice `litShape.js`'s lines into copies of the flat texts
  (`splice`, checked by `litSpliced()`); `batchShader()`/`oneShader()` return
  the lit or flat program by `litOn()`, and the batchers read `shader`
  through a getter, so a fall to flat needs no new batcher.
- **The light.** `litGrad(tex, uv)`: four heights round the point (texelFetch
  in the shape's rows), their bilinear slope, in art px of height per px.
  `litShade(g, uvDx, uvDy)`: the slope turned to the screen (the signs of
  `dFdx/dFdy` of the UV: a mirrored copy shades as drawn), a normal, and the
  light the pixel takes MORE than flat ground: the sun (`uLitSun`, w its
  weight), the moon (`uLitMoon`), up to 4 lamps (`uLitLamps`: clip x, y, reach
  in CSS px, weight; the fragment's place is `vLitPos`, clip space, and
  `uLitView` turns clip into CSS px). Banded: `k = clamp(round(d x 4.2), -2,
  1)`, the colour times `1 + 0.15 k` lit, `1 + 0.18 k` shaded; alpha never
  touched (the shadows read only alpha). Constants: `LIT` in `litShape.js`.
- **The uniforms** are one static `UniformGroup` (`litUniforms`), set once a
  frame by `worldFx.js` (`setLitFrame`) and sent again at a lit batch's start
  only when changed (`GlBatchAdaptor.start`, patched; `pixiPatches.mjs`).
- **For a family that is NOT colour numbers** (the characters: role maps on
  the look atlas; most effects): the look program (`lookPalette.js`) is its
  own; its slots are 4. The shape must ride in that family's own texture or
  its atlas page the same way, or the PR must say why not.
- **The falls.** A lit program that does not link is built flat and tried
  again (`litFallback('link')`); a self-test that fails takes its old fallback
  AND goes flat (`litFallback('self')`), every draw list rebuilt so no
  vertex keeps the flag.
- **QA.** `window.__btLit()` (on, by, pages, shapeMB, the weights, the
  lamps); `window.__btLitHold({ sunK, moonK, lamps: [{ fx, fy, r, a }] })`
  holds a frame's light (the world is held at daylight: the only way to see
  the night); `mp-litlook` takes BroTown by day, "night" and `?lit=0`
  (`BT_QA_LIT_ONLY=woods,woods-off`: the Earth Forest's trees).

## What looked poor

- **It is subtle on the buildings.** A building's shape is a bevel of 12 art
  px (a dome made a saloon a pillow): only its eaves, corners and chimneys
  turn; its walls are flat and keep their colour. The roofs gain a little
  grain from the picture's own light and dark, a touch crunchy up close.
- **Trees, bushes and rocks read best**: the crown's lower right steps darker,
  its upper left a band lighter.
- **The bands are a quarter-resolution field**: a band's edge follows 4 px
  steps of the art, never a pixel's own edge (it does not crawl: it is fixed
  to the picture).
- **Night in the world is not seen** (the daylight hold); in the held
  pictures the lantern turns the faces toward it, but the light map's own
  darkness is not in them.
- Not tuned on a phone: the strength (`BAND_K`, `LIFT`, `SINK`) was chosen on
  this box's pictures; the owner's iPhone is the judge.

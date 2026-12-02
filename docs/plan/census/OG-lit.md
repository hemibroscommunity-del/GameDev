# OG part 23: the light table (v2.3.6943)

Owner, 2026-12-02: *"I want to convert my entire game to higher graphics using
"lit 2d" where objects appear 3 dimensional through use of lighting and I don't
know if I need to reprocess all of the game art"*.

The page: **`/tools/lit/`** (`public/tools/lit/index.html`, `lit.js`, `shape.js`).
Nothing in the game changed: no file under `src/`, `server/`, `.github/`; no new
picture.

## The method (shape.js, pure functions on pixel arrays)

Two heights per pixel, kept apart so the sliders mix them live:

- **Roundness**: an exact distance transform inward from the see-through edge,
  made into a pillow (a quarter circle rising from the edge to the thickest
  part). A thing bulges like a cushion.
- **Detail**: the picture's brightness minus its own blur (radius 3 picture px),
  so a bright spot reads raised and a dark crease sunk, while a picture's
  painted dark side is not mistaken for a slope.
- The slope of each (Sobel) is stored as `atan(g)` in a byte; the shader adds
  them with the slider weights and makes the normal. The ground: detail only
  (its edges wrap, as it tiles).
- The light: the usual lit 2D (the picture a relief facing you, the light where
  the finger is, raised toward you by "Light height"). Worked out once per
  picture pixel, so it falls in whole pixels. Stepped: the light's brightness
  rounded to quarter steps. A first try put the light's spot on the ground
  under the finger (an upright model); it counted a light beside the bro's
  chest as behind him, so it went.
- Cost to make at load on this box: 13-29 ms a character or monster frame,
  ~140 ms a 512 building or the shrunk tree, ~240 ms a 1024 ground swatch.

## What the stage reads (the game's own files, read at load, never copied)

| thing | file | note |
|---|---|---|
| ground | `/world/ground/commons-A.png`, `plaza-A.png` | Grass / Paving switch |
| the bro | `/sprites/player/stand-south.png` + `/sprites/gear/chest/steelplate/stand-south.png` | the plate's 128 frame doubled onto the 256, as the game does |
| monster | `/sprites/monsters/rotcap/walk.png` | its first 256 frame |
| tree | `/sprites/trees/tree-pine.webp` | 1254 px file shrunk to the art law's 2 px a game px first (smooth), ~240 game px tall |
| rock / ore | `/sprites/ore/ore-iron.png` | |
| building | `/sprites/props/mayor-house-still.png` | the Town Hall, at its full size (the stage's top cuts its roof; a tap shows it whole) |
| lamp | `/sprites/props/lamp-post.webp` | its glass found by its bright warm pixels; the second light at night |

## How each family looked (from the box's screenshots, iPhone 13 size)

- **Characters**: good. The steel chest plate rounds into a real breastplate,
  the shoulder nearest the light shines, the face lights on one side. Small
  sprites: the effect is clear in the one-thing view, mild at game size.
- **Monsters**: good. The rotcap's cap reads as a dome; its mossy spots give a
  little bump.
- **Trees and rocks**: fair to good. The ore rock reads as a lump with facets
  from its own light and dark. The pine becomes a ridged cone (the pillow
  follows its jagged outline into star-shaped ridges): fine at game size,
  odd if you stare at "Show shape".
- **Buildings**: poor with Roundness. The Town Hall becomes ONE big cushion,
  so the light shades it like a vignette, not like walls and roofs. Detail
  alone gives a pleasant relief (bricks, banners, the sign's letters).
  Buildings are where automatic is NOT enough: they want a hand-made shape
  (flat walls, sloped roofs), or Roundness near 0 for them.
- **Ground**: good. The grass blades and paving stones pick up the light; at
  night the torch's pool on the ground is the most convincing thing on the
  page.

## What shape pictures would cost the phone (AN ESTIMATE, for the owner)

The game's art is mostly one byte a pixel on the graphics chip: about 84 MB of
an iPhone budget of 216 (so about 84 million pixels). A shape picture beside
every picture would add:

| shape picture | bytes a pixel | full size | half size (a quarter of the pixels) |
|---|---|---|---|
| a normal, 4 channels (as most tools make it) | 4 | ~336 MB: impossible | ~84 MB: doubles the art |
| a normal, 2 channels (x, y; z worked out) | 2 | ~168 MB: too much | ~42 MB |
| a normal on a 256-step palette, or a height only | 1 | ~84 MB: doubles the art | ~21 MB |

So: full-size shape pictures for everything do not fit; half-size,
one-byte-a-pixel shapes (~21 MB more) do, and so would shapes made on the
phone at load for only what is on screen (this page's way, at the load times
above). Estimate only: the true count depends on which pictures are on the chip
at once.

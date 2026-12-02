# LIT part 10 (v2.3.6969): the pets, the anvil, and what is still flat

The card: `docs/plan/cards/LIT.md`; parts 1 to 8's notes `LIT-1.md` to
`LIT-8.md`. The suite: `server/test/lit-rest.test.mjs`; the phone test:
`mp-litlook pet` and `pet-off` (asked by `BT_QA_LIT_ONLY=pet,pet-off`).

Picture for the owner: `docs/shots/lit-pet-owner.webp` (the owner's look, a
red monkey with a white afro and One Eye, his snowman pet beside him: lit on
the left, the same instant with no light on the right, 3x). The pet's left
steps a band lighter, its lower right a band darker. The bro in that picture
is part 7's (`claude/lit-bro`), not this part's.

## What each family really is (the census, before building)

| family | what draws it | its picture | lit by this part |
|---|---|---|---|
| **pets** | `entityRenderer.js` (`petDisplay`), `petSprites.js` | ONE sheet, `public/sprites/pets/pet-sheet.png` (768 x 512, 64 px cells), read whole as its 256-colour twin (`p256.js` `pets`, on by default): colour numbers | **yes** |
| **mounts** | `rideFx.js` | the skateboard: three full-colour pictures of about 1 KB (top, angled, side) | no (below) |
| effects that glow | `effectsRenderer.js`, `worldFx.js`, the fx files | additive (`add`): hit flashes, beams, halos, spells | no, never: light is not shaded (LIT-5) |
| effects that are solid, 256 colours already | the smith's anvil (`SMITH_ANVIL`, `fx-made`), the hit bursts (rocks, woodchips, grease, splash: `fx-sheets`), the snow's footprints, the ore that pops from a rock (`world-icons`) | colour numbers | **the anvil**; the bursts fly for a few frames and the prints lie flat on the ground: left flat on purpose |
| effects that are solid, full colour | arrows (`arrow-pine.png`), the slime's orb and splat (singles), the snowball, the box trap, coin piles (full colour ON PURPOSE: their soft glow, `coinPileArt.js`), dropped items and rare loot (canvases), the campfire's and a burning building's logs (a canvas made in code), soot (a canvas) | full colour or a canvas | no (left, below) |
| gather nodes | trees, ore rocks | `paletteLoad.js` | already lit by part 1 (`wood-*`, `ore-*` shapes) |
| monster remains | the strip door | colour numbers | already lit by parts 2 and 5 |
| **the night** | `worldFx.js`: one light map MULTIPLIED over the `lighting` layer | | every world layer under `lighting` (the ground, the bodies, the effects, the foreground) already takes the night; the glows (`glows`) sit above it on purpose |

## How the pets are lit

- **The shape is baked over the twin** (`tools/art/shape-bake.mjs
  petSources`): every 64 px cell a frame, each from its own silhouette, with
  the monsters' dome (`monster: true`: the pets are cut from the monsters'
  own walk art, so they rise as their monsters do).
  `public/world/shapes/pets/pet-sheet.png`: 192 x 128 heights, 5 KB.
- **Read whole, with its shape, on the reader's worker** (`stripRead.js
  readWhole(url, rows, shape)`; `png8Worker.js`: a whole picture's shape is
  read when the page names it, never otherwise), laid under the sheet's
  numbers as a monster strip's is (`litLayout.js packShape`, no cells), and
  handed to the page's numbering (`picsNumbers.js stripShapeNext`). The page's
  thread only makes the texture.
- **Only the pet sheet and the anvil ask** (`p256.js litWholeShapeUrl`): every
  other twin is read as before. `litShapeUrl` answers null while flat (`?lit=0`,
  a software chip): nothing fetched.
- `window.__btP256()` counts `lit` (the pictures read with a shape) and
  `litPets` (the pet sheet among them).

## The smith's anvil

The one solid painted effect already on 256 colours (`fx-made`): one frame,
an object's dome (as the town's props), `public/world/shapes/fx/smith-anvil.png`
(45 x 39). Lit the same way, `?litfx=0` its off-ramp.

## The switches

- `?litpets=0`: the pets flat (no shape fetched) while the world stays lit.
- `?litfx=0`: the anvil flat.
- `?lit=0`: both flat with the world; today's picture exactly.

## MB and ms

- **MB**: the pet sheet's shape on the chip and in the page: 32 rows of 768
  bytes, **24 KB**; the anvil's, 10 rows of 180 bytes, **under 2 KB**. No
  line of `mp-membudget` raised. Nothing kept beside them: the shape IS rows
  of the sheet's own texture, freed with it.
- **ms**: the shape is fetched, decoded and laid on the reader's worker; the
  page's thread does what it did (the twin's numbers onto its row). No new
  draw, no program, no texture slot; the pet's pixels take part 5's 9 shape
  reads, as a monster's.

## The phone test (QA box, software chip with `?lit=1`)

`mp-litlook pet`: the pet out (mp-petfetch's lever), the sheet read with its
shape (`litPets` 1); the pet's box lit against the same instant unlit: 1056
of 1932 pixels changed, 316 lighter on its left, 4 on its right.
`pet-off` (`?litpets=0`): the sheet read with no shape.

## The dodges (each planted once and seen red in `lit-rest.test`)

- D1 the worker still refusing a whole picture's shape (`!m.whole`): §3c.
- D2 every twin asking for a shape: §4a, §4f.
- D3 the off-ramp the wrong way round: §4c.

## Left for part 11 (files and an estimate)

1. **The skateboard** (`rideFx.js`, `public/sprites/ride/`): three full-colour
   pictures of about 1 KB. A flat plank: the dome a shape gives would pillow
   it, and its wheels already glint by their own spots. If wanted: a
   256-colour twin each (`tools/art/reduce256.mjs`), a family in `p256.js`,
   a building's bevel (`building: true`) rather than a dome. About 30 min.
2. **The solid full-colour effects**: arrows (`arrow-pine.png`), the slime's
   orb and splat, the snowball, the box trap. Each a 256-colour twin first (a
   memory saver too, its own `?name=0`), then this part's door
   (`shapeFileFor`, `p256.js litWholeShapeUrl`, `petSources`'s list). About
   20 min each; the arrow is thin (a shape adds little).
3. **The campfire's and a burning building's logs** (`campfireArt.js`,
   `campfireFx.js`, `buildingFire.js`): a canvas made in code, full colour.
   Lit as the portraits are (`litPortrait.js`: the light put on the finished
   canvas once, when it is made). About 45 min.
4. **The farm's ground and the dungeons' ground** (`farmWorld.js`,
   `systems/tileRenderer.js`): Tiled tilesets loaded whole, full colour. Lit
   as the Wheel's ground is (`litColours`, part 4) needs them as colour
   numbers first. About 2 hours (a system of its own).
5. **Lava and embers at night** (`worldFx.js` the light map,
   `wheelGround.js emberPiece`): they glow by day's measure but the night's
   multiply darkens them with the ground. A light in the light map over each
   ember piece on screen (as the lamp posts', `forEachWheelLamp`). About 1
   hour.
6. **Combat armour where `lookSheenOn()` is false**: LIT 9's ground; it had
   not landed on main when this part was made.
7. Dropped items, rare loot, coin piles, soot: small icons or a glow on
   purpose; left flat.

# LIT part 13 (v2.3.6972): the species' face pieces lit on a phone

The card: `docs/plan/cards/LIT.md`; part 12's notes `LIT-12.md` (its "Left
flat" item 1, this part) and part 9's `LIT-9.md` (the head pieces, the same
two halves). The suite: `server/test/lit-species.test.mjs`; the pictures:
`mp-litlook species` and `species-off`.

The owner, 2026-12-02, 15:00 UTC: *"Also let me know when your charger
should be working in lit 2d and when the whole lit 2d thing is finished
this is a big part of the game"*. Their bro is a monkey.

Picture for the owner: `docs/shots/lit-species-owner.webp` (their look, a
red monkey with One Eye, a white afro and blue checked boots, standing in
BroTown by day: on the left `?litspecies=0`, the face piece as before this
part; on the right lit).

## What was flat, and why

The monkey's muzzle and ears (and the alien's face piece) were drawn by
`traits/speciesArt.js` as a recoloured full-colour COPY a skin: each facing's
picture with its fur twin recoloured by the body's own `retintSkinPixels`
drawn over it, and per-frame overlay strips for the poses whose head moves
(jog, hit, fish, mine, pickup). Pixi's flat program drew the copy; the
light never reached it, so a lit face wore an unlit muzzle.

## What this part does (one system: the species' face pieces)

- **The bake** (`tools/art/species-bake.mjs`, no browser): each species'
  art ONCE as colour numbers, the set `species`
  (`public/sprites/look/species/`): a sheet a species for its five facings
  (each cropped to its art, its whole frame the picture's own 256, so
  `_placeTrait` places it exactly as the copy) and a sheet a per-frame
  overlay strip (`<id>@<pose-dir>`, each overlay frame's rectangle a cell,
  untrimmed, so `_placeSpecies` places it exactly as the copy's frame).
  Two roles: a pixel of the fur twin that the GAME'S OWN `retintSkinPixels`
  recolours (asked with a probe colour, never re-implemented) is `skin`, the
  body's skin role (entry 1, ref 149: the bodyheads' role, so the wearer's
  skin row colours it exactly as it colours his body); every other pixel
  (the muzzle, the ears, the outline) as drawn. 8 bits, 2 to 113 colours a
  sheet, nothing cut. It checks itself: every texel of every facing and
  frame, drawn from the numbers the way the chip does, against the game's
  composition at the default skin and three others: **0 texels off**.
- **The shape** (`tools/art/shape-bake.mjs`, unchanged: it finds every look
  set): `public/world/shapes/look/species.png`, each frame's own silhouette
  (a face piece is worn on every pose: no body to share).
- **The page** (`speciesArt.js _litBuild`): while the LIT look program draws
  (`lookLitDrawing`, latched), `getSpeciesBuild` hands out the numbers'
  frames instead of the copy: the facings asked each time it is drawn, a
  strip's frames asked when `_placeSpecies` reads them (only the one in
  use). The skin row is the bodyheads' (same entries, same key: no row
  more); the hit, mine and fish strips take `poseSkinTarget`'s, as the
  copies did. Whole or not at all: a strip the set lacks, or no row free,
  and the copy is drawn. The copy the loading screen made before the light
  was known is let go of once the lit piece is drawn.
- **Loaded only where it is drawn**: `registerLookSheets(..., { litOnly })`
  (`lookPalette.js loadSet`): a computer, a software chip, `?lit=0` never
  fetch the set. On a lit phone it loads behind the loading screen with the
  other look sets (preloading is law).
- **The off-ramp**: `?litspecies=0` (a row in the switch table): the copy,
  flat, as before, and the set never registered. `?lit=0`: all flat.
- Probe: `__btSpeciesArt()` now says `litOn`, `litDrawing`, `litSet`,
  `litBuilds` and the asks served, fallen back and strips read.

## Measured (the box, `mp-litlook`, an upright iPhone, `?lit=1`)

- `species` (the owner's look: a red monkey with One Eye, a white afro,
  blue checked boots): standing, the face piece `bt-look:species/monkey`
  (113 asks served, none fell back; the copy the loading screen made let
  go of: `builds` empty); walking by the stick, south then southwest, the
  overlays `bt-look:species/monkey@jog-south` and `@jog-southwest`. The
  bro's crop lit against the same instant unlit: 62% of its pixels changed,
  his left -2.1, his right -10.2 (lighter on the sun's side).
- `species-off` (`?litspecies=0`): the recoloured copies, standing and
  walking; the set never loaded (`litSet` false, nothing asked).
- This box: every phone run (flat `?lit=0` too) froze 4 to 6 s on its first
  frames in the world (the software chip), and the page's thaw judge called
  it "away" and logged out; the runs above pass `?thawjudge=0` through
  `BT_QA_QUERY`. CI's `playable` and `memory-budget` ran green without it.

## MB and ms

- **MB**: on a lit phone the set is 27 sheets, 51 KB of files, **0.79 MB on
  the chip** (a byte a texel) plus its shapes (1/16 of that), loaded for
  every lit phone (a peer may be a monkey or an alien). Against it, a lit
  phone no longer makes the copies: a monkey's copy for one skin is its five
  256 x 256 facings and its strips in RGBA with mipmaps, about 4 MB, kept as
  images (`keepAsImage`), one a skin on screen. The owner's phone: about 3
  MB less. A phone where nobody is a monkey or an alien: 0.8 MB more. CI's
  chip draws in software (flat): the set is not loaded, `mp-membudget`'s
  lines are not reached. **No line moved.**
- **ms**: a face piece moves from Pixi's flat program to the lit look
  program, which already draws the body under it (one program switch fewer
  between the body and the piece). The ask is a map lookup a sheet a frame.

## The dodges (planted once each and seen red)

| dodge | written as a tired programmer would | red |
|---|---|---|
| D1 | the lit build with no gate on the lit program (`?lit=0` no longer today's) | `lit-species` §4a |
| D2 | the set loaded while flat (0.8 MB on a flat phone for nothing) | `lit-species` §4b |
| D3 | the fur on a role of its own (a row more a skin, its colour not the body's) | `lit-species` §2a |
| D4 | the light on the wrong side | `mp-litlook species` (lighter on his left) |

## Left flat (each a part of its own; hour guesses)

1. **A computer's species piece** (the other half of LIT-12's item 1): the
   computer draws the copy with the figure program; the species' shapes
   would join the lit figure program's texture as the heads' did
   (`litDesk.js` `DESK_SETS`, `litDeskTagFacing` where `speciesArt.js` makes
   the copy's textures, and the strips' frames by their cells). 1 to 2 hours.
2. **A computer's stand-ins and weapons** (LIT-12's item 2). 1 to 2 hours.
3. **A computer's armour** (LIT-12's item 3: a lit form of the sheen
   program). 2 to 3 hours.
4. **The armour's unused full copies** for a lit look with drawings (LIT-12's
   item 4, a memory saver, not a light). About 1 hour.

Not left: the portrait's monkey (the HUD's face, `characterPortrait.js`) is
lit whole, its face piece with it, by part 8 (`litPortrait.js`).

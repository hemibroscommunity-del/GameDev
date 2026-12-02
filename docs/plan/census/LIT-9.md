# LIT part 9 (v2.3.6968): a character's head pieces lit

The card: `docs/plan/cards/LIT.md` (PR 9); parts 1 to 8's notes `LIT-1.md`
to `LIT-8.md` (the characters: `LIT-3.md`; a computer: `LIT-6.md`; the
owner's bro: `LIT-7.md`). The suite: `server/test/lit-heads.test.mjs`; the
pictures: `mp-litlook heads`, `heads-off`, `desk-heads` (and, asked by name,
`kit`, `kit-off`, `desk-kit`, `desk-kit-off`).

The owner, 2026-12-02, 15:00 UTC: *"let me know when your character should
be working in lit 2d and when the whole lit 2d thing is finished this is a
big part of the game"*.

Picture for the owner: `docs/shots/lit-heads-owner-kit.webp` (his look, a
red monkey with One Eye and blue checked boots, a cowboy hat, iron plate and
greaves: a phone flat and lit, a computer flat and lit; lit, the hat's crown
lighter on the sun's side, the upper left, and shaded on the other).

## The census: what is still flat on a character, found (20 minutes)

Read on the box with the owner's look (`mp-litlook bro-look`, main's code,
`__btSelfSprites`): the body `bt-look:stand-south` (lit, LIT 7) and over it:

| what | drawn from, before this part | why flat | where |
|---|---|---|---|
| hair, hats, beards, glasses, eye styles in their OWN colours (the Default swatch, a hat that takes no colour, long hair) on a phone | the shipped full-colour picture (`blob:`) | no target colour, so the catalog never asked the numbers (`getColored*Textures` returned null); Pixi's flat program drew it | the five `traits/*ColorCatalog.js`; `headLook.js` |
| every head piece on a computer | the shipped picture or the catalog's coloured copy | LIT 6 lit the bodies only: no head picture told its sheet | `litDesk.js`, `entityRenderer.js _loadTraitDir`, the catalogs' `build` |
| the monkey's face piece (`_speciesSprite`) | a recoloured full-colour copy per skin, and per-frame overlays in body space | no numbers and no shape for the species art at all | `traits/speciesArt.js` |
| the body under chest or leg armour, for a look with drawings (the owner's checks, One Eye) | the masked full-colour copy | LIT 7 laid the drawings over the numbers only when bare (`_localLookMarks`) | `entityRenderer.js`, `playerSkins.js` |
| other players with drawings | the full-colour copy | the remote path never asks `getLookMarksFrame` | `entityRenderer.js` (the peers' `getLookBodyFrame`) |
| combat armour on a computer, and on a phone where `lookSheenOn()` is false | RGBA strips by the shine's own program | `sheenBatch.js` has no lit form | `lightfx/sheenBatch.js` (LIT part 10's, after this lands) |
| the stand-ins and weapons on a computer | full-colour sheets | their makers do not tag their frames (`litDeskTag`) | `playerSprites.js`, `gearSheets.js`, the weapon sheets |

One Eye: the eye style's PIECE (`_eyeStyleSprite`) is this part's first row
(its own colours), not the body's erase (LIT 7's drawings).

## What this part does (one system: the head pieces)

- **A phone, a piece in its own colours** (`headLook.js headLookAsDrawn`):
  while the LIT look program draws (`lookLitDrawing`, latched), every head
  piece the `heads` set holds (59: 7 hair, 39 hats, the beard, 7 glasses, 5
  eye styles) in its own colours is drawn from the numbers AS DRAWN, its
  shape under it, by the lit look program. The five catalogs ask for it where
  they returned null (the Default swatch; a colour the piece does not take;
  a hat that takes none; long hair). The row is the 'gear' key's row of no
  colours, the one the walking armour and the weapons already share: no row
  more. A piece the set does not hold: its shipped picture, flat. The
  colours are the bake's 256 a piece (the owner's 256 rule; a few levels off
  a pixel at worst).
- **A computer, every head piece** (`litDesk.js`): the `heads` set's shapes
  join the body's in the lit figure program's one texture (the same bytes
  the phones read), and each head picture is told its piece and its
  FACING's name (`litDeskTagFacing`): the shipped ones where they load
  (`_loadTraitDir`), the catalogs' coloured copies where they are made. The
  facing finds its cell by the sheet's own list of facings (a piece may lack
  one: the beard has no north). The suite holds all 275 facings to their
  cells (§3a: each picture's art inside its cell, its first texel on the
  art's place, shipped cropped or copied whole).
- **The off-ramp**: `?litheads=0` (a row in the switch table): both halves
  off, today's picture; `?lit=0` too (`heads-off`: no piece from the
  numbers in its own colours, `drawnServed` 0).
- Probes: `__btHeadLook()` (`litHeads`, `drawnAsked`, `drawnServed`),
  `__btLitDesk()` (`headsTagged`, `headEntries`, `sets` 2).

## Measured (the box, `mp-litlook`)

- `heads` (an upright iPhone, `?lit=1`, the owner's look and a cowboy hat
  in its own colours, the afro in Default): hair, hat and One Eye all
  `bt-look:heads/...`; 587 asks served, none fell back. The bro's crop lit
  against the same instant unlit: 40% of its pixels changed, his left +1.2,
  his right -12.8.
- `heads-off` (`?litheads=0`): all three from their full-colour pictures,
  none from the numbers in their own colours.
- `desk-heads` (a computer's window, `?lookpalette=0`): the lit form linked,
  2 sets, 79 sheets' shapes, 285 head pictures told their sheet, 3 entries
  for the pieces on screen; the bro lit against unlit: 712 pixels changed,
  268 lighter on his left, 37 on his right.

## The MB

- A phone: nothing loaded, nothing kept. The pieces' numbers and shapes were
  already in (the `heads` set, behind the loading screen since v2.3.3753 and
  LIT 3); the shipped pictures still load (the fallback while the set is not
  in). A piece in its own colours is a few small texture objects over the
  shared sheet. **No line moved.**
- A computer: the heads' shapes, 20 KB more on the chip and the page (the
  one shapes texture 139 -> 160 KB); the heads' manifest (43 KB) fetched once
  behind the loading screen and let go of. Nothing on a phone.

## The frame

No draw call added. On a phone a piece in its own colours moves from Pixi's
flat program to the lit look program, which already draws the body under it
and the coloured pieces (one program switch fewer between the body and a
Default hat, if anything). The default look (what `mp-membudget` and
`mp-phoneframe` play) wears no hair, hat or eye style: not reached by the
bro; the townsfolk's pieces in their own colours are lit now too (the same
catalogs). CI's chip draws in software: flat, not reached at all. On a
computer the head pictures were already drawn by the figure program; a
tagged one runs the light once (LIT 6's block).

## The dodges (planted once each and seen red)

| dodge | written as a tired programmer would | red |
|---|---|---|
| D1 | the numbers as drawn while flat (`?lit=0` no longer today's) | `lit-heads` §2b |
| D2 | a catalog's Default left a bare null | `lit-heads` §1 |
| D3 | a facing found by its place in a fixed list (the beard has no north) | `lit-heads` §3c (by reading; not planted) |
| D4 | the light on the wrong side | `mp-litlook heads`, `desk-heads` (lighter on his left) |

## Left for part 11 (files, an estimate)

1. **The monkey's face piece and the other species** (`traits/speciesArt.js`,
   `entityRenderer.js _placeSpecies`): a bake of the species art into numbers
   with a skin role and a shape (`tools/art/head-bake.mjs` or a set of its
   own; the per-frame overlays in body space are strips), then the same two
   halves as the heads. About 2 to 3 hours.
2. **The body under armour for a look with drawings** (the owner's: he wears
   armour in play): the masked body from the numbers and the drawings laid
   over it under chest or legs (`entityRenderer.js _localLookMarks`,
   `playerSkins.js getLookMarksFrame` with the armour's mask). About 2 hours.
3. **Other players with drawings** (the peers' `getLookBodyFrame` path, the
   same `getLookMarksFrame`, the peers' residue rule). About 1 hour.
4. **The stand-ins and weapons on a computer**: tag their frames where made
   (`litDeskTag`: the `standin`, `standinlegs`, `weapons` sets in
   `DESK_SETS`; their manifests hold the old path's packed cells). About 1
   to 2 hours.
5. **Combat armour's lit shine** (`lightfx/sheenBatch.js`): LIT part 10's,
   after this part lands (the orchestrator's split).

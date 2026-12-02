# LIT part 15 (v2.3.6974): a computer's species piece, stand-ins and weapons

The card: `docs/plan/cards/LIT.md`; part 13's notes `LIT-13.md` ("Left flat"
items 1 and 2, this part), part 9's `LIT-9.md` and part 6's `LIT-6.md` (the
computer's lit figure program, `src/rendering/litDesk.js`). The suite:
`server/test/lit-desk-kit.test.mjs`; the pictures: `mp-litlook desk-kit2` and
`desk-kit2-off`.

The owner, 2026-12-02, 15:00 UTC: *"Also let me know when your charger
should be working in lit 2d and when the whole lit 2d thing is finished
this is a big part of the game"*. The judges play on computers.

Picture for the owner: `docs/shots/lit-desk-kit2.webp` (their look, a red
monkey with One Eye, a white afro and blue checked boots, on a computer in
BroTown by day; left to right: standing with this part's off-ramps
`?litspecies=0&litdeskkit=0`, standing lit, the shield up with the off-ramps
(the bow's stand-in figure, flat), the shield up lit: the shade on his right,
away from the sun).

## What was flat, and why

On a Windows or Mac computer the characters are drawn from full-colour
copies by the figure program (`sharpPixels.js`); LIT 6 gave it a lit form
that finds each frame's shape through a directory, but only for the frames
told their look sheet (`litDeskTag`): the walking body (LIT 6) and the head
pieces (LIT 9). Not told, so flat:

- the monkey's and the alien's face piece: `traits/speciesArt.js` makes a
  recoloured copy a skin (a whole 256 picture a facing, and a strip a pose
  whose head moves, a frame its own rectangle);
- the sword's and the bow's stand-in figures (a swing, a bow shot, and a
  raised shield, which borrows the bow's figure in every facing but south):
  `effectsRenderer.js` cuts a recoloured copy with the game's packer
  (`_sliceStandIn`, or the body bake's worker for another player);
- the weapons' strips: the swing's blade (cut the same way) and the bow's
  draw (its whole file, a frame a step).

## What this part does (one system: a computer's lit figures)

- **The species** (`litDeskTagSpecies`): each copy's picture is told its
  sheet in the set `species` (LIT 13's bake) and its NAME: a facing by its
  name, an overlay frame by its number (the sheet's own lists, `dirs` and
  `frames`). The set is drawn at its art's own size (`native`: a texel a
  sheet px; an overlay frame's own rectangle is not a frame of the set's
  256). Behind `?litspecies=0`, now both halves (as `?litheads=0` is the
  heads').
- **The stand-ins and weapons** (`litDeskTagKit`): a strip is told its sheet
  by the file it was cut from (`litDeskKitSheet`: `sword-east-body.png` is
  `standin/sword-east-body`, `bow-north-weapon.png` is
  `weapons/bowshot-north`), its frames by their number, as the body's are;
  tagged at all six places a strip is cut (the sword's strip, the bow's,
  your bake and its mirrored twin, another player's body, another player's
  sheet, the worker's). The body under greaves (`standinlegs`) reads the
  bare stand-in's shape (the same figure, its legs cut: no set more).
  A sheet now keeps its own frame width (the swing's 320 to 402 px, not the
  set's 128). Behind `?litdeskkit=0` (a new row in the switch table).
- **The shapes**: no bake. `public/world/shapes/look/species.png`,
  `standin.png` and `weapons.png` were on file (LIT 3, LIT 13); they join
  the body's and the heads' in the lit form's one texture behind the loading
  screen (`litDeskReady`, awaited by `preloadAnimations.js`).
- Probe: `__btLitDesk()` now says `speciesTagged`, `speciesEntries`,
  `kitTagged`.

## Measured (the box, `mp-litlook`, a computer's window 1280 x 800, `?lookpalette=0`)

- `desk-kit2` (the owner's look): 5 sets, 135 sheets' shapes (478 KB);
  standing, the face piece's copy told (201 pictures told) and packed lit
  (1 entry), the bro lit against the same instant unlit: 840 pixels changed,
  346 lighter on his left, 41 on his right. The shield up facing east (the
  bow's stand-in): 44 strips told, an entry more packed lit (the bow's draw is told at load too; its cells are held by the suite, not photographed); 476 pixels
  changed, 96 lighter on his left, 50 on his right.
- `desk-kit2-off` (`?litspecies=0&litdeskkit=0`): 2 sets (160 KB), nothing
  told; standing 748 changed (the body and head pieces, lit as before); the
  shield up 100 changed (18 left, 32 right: the head pieces only).
- This box: the runs pass `?thawjudge=0` through `BT_QA_QUERY` (LIT 13's
  note: the first world frames freeze the box for seconds).

## MB and ms

- **A computer**: the lit form's shapes texture 160 KB -> 467 KB, **+0.30
  MB on the chip and +0.30 MB in the page** (the bytes kept as the
  texture's source); three manifests (species 19 KB, standin 28 KB, weapons
  7 KB) fetched once behind the loading screen and let go of; the shape
  files (8, 29 and 7 KB) read on the reader's worker.
- **A phone**: nothing. Nothing is told and nothing fetched where the look
  program draws (`litDeskMaybe`). `mp-membudget` plays a phone: no line
  moved.
- **ms**: no draw call added; the face piece and the stand-ins were already
  drawn by the figure program, and a told frame runs LIT 6's light once.
  The tags are a field or two a frame, set where the frame is cut.

## The dodges (planted once each and seen red)

| dodge | written as a tired programmer would | red |
|---|---|---|
| D1 | the species read at the set's frame width (an overlay frame of 57 px read as 256) | `lit-desk-kit` §1b, §4d |
| D2 | a stand-in read at its set's 128, not its sheet's 320 to 402 | `lit-desk-kit` §0 (by the line; §2a holds the arithmetic) |
| D3 | a sword's blade told the stand-in set | `lit-desk-kit` §3a, §3b |
| D4 | the light on the wrong side | `mp-litlook desk-kit2` (lighter on his left: by reading, not planted) |

## FLAGS

- `?litspecies=0` is now both halves of the species (as `?litheads=0` is the
  heads'); the other option was a switch of the computer's own.
- The body under greaves reads the bare stand-in's shape; the other option
  was the `standinlegs` set's own shapes (17 KB more file, about 0.1 MB on
  the chip) for a figure that is the same but its legs.

## Left flat (each a part of its own; hour guesses)

1. **A computer's armour, and a sword in a metal** (LIT-13's item 3): drawn
   by the shine's own program (`lightfx/sheenBatch.js`), which has no lit
   form; a told frame drawn there is flat. The armour's shapes are baked
   (`gear.png`, `gearwalk.png`); the swing's blade is told already (this
   part). What a next part needs: a lit form of the sheen program as
   `litDesk.js` made of the sharp one (two units more: the directory and
   the shapes; a frame's entry riding in its texture id, decoded beside the
   sheen's own 21 floats a vertex; the light once after the shine), the
   gear sets in `DESK_SETS`, and the computer's armour strips told where
   they are made (`effectsRenderer.js _gearStripFrame`'s RGBA path,
   `entityRenderer.js`'s walking armour). 2 to 3 hours.
2. **A computer's gathering figures** (found by this part): the
   woodcutter's, the cook's and the farmer's (the set `skills`, its shapes
   on file: `skills.png`) and the fire-lighter's (no set) are cut by their
   own bakes (`_bakeChopStrip`, the cook's and the farmer's
   `_sliceStandIn` calls) and not told. The three in `skills`: their
   cells against the bakes' crops (the woodcutter's twelve played frames)
   checked, then tagged as this part's kit. About 1 to 2 hours; the
   fire-lighter needs a bake first.
3. **The armour's unused full copies** for a lit look with drawings (LIT-12's
   item 4, a memory saver on the phone, not a light). About 1 hour.

Not checked by this part: the shield on the arm, on a computer.

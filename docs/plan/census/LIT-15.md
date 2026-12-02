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

## Part 15b (v2.3.6975, its own PR): a computer's armour

The third job, landed as its own PR on top of 6974.

- **What was flat**: on a computer every piece of metal (the chest plate, the
  greaves, the full steel set, and a sword in a metal) is drawn by the
  shine's own program (`lightfx/sheenBatch.js`), which had no light.
- **The shine's lit form**: where the figure's lit form draws (`litDeskOn`,
  decided once before any batcher is made), the shine's batcher is built as
  the figure's is: two units fewer for pictures (the directory and the
  shapes bound after them), the frame's entry in its vertex's texture id
  (`packSheenQuad`'s `id`), the sharp read, the shine's lift, then the light
  ONCE at the very end (`LIT_DESK_AFTER_BIT`: the shade over the metal's
  lift). A frame with no entry is drawn exactly as the flat program draws it
  (the self-test's picture has none). It lights the swing's blade too
  (told by 6974).
- **The armour told** (`litDeskTagGear`): a strip by its slot, the art that
  ships (steel plate, steel greaves, the full steel set, the tee in the
  combat poses), its pose and facing: `gear` (swing, bowshot, chop, cook,
  fire, the farmer's) or `gearwalk` (stand, jog, hit, dodge, mine, fish,
  pickup). Where they are cut: `gearSheets.js _buildSheet` and its worker
  (the walking layers; a drawn shirt is its own picture, told nothing) and
  `effectsRenderer.js _gearStripFrame` (the combat and work poses' layers).
  The shapes were on file (`gear.png`, `gearwalk.png`). `?litdeskarmour=0`
  the off-ramp (a new row).
- **Measured** (`mp-litlook desk-armour`, a computer's window, the owner's
  look in iron plate and greaves): 7 sets, 221 sheets' shapes (991 KB), 77
  strips told, 76 armour frames packed into the shine's lit form; the bro
  lit against the same instant unlit: 1,329 pixels changed, 407 lighter on
  his left, 242 on his right. `desk-armour-off`: nothing told, 1,124
  changed (the shine's own sun side), 409 left, 394 right. Picture:
  `docs/shots/lit-desk-armour.webp` (off-ramp left, lit right: the plate's
  right side in shade). A sword in a metal: its blade is told (6974) and goes to
  this lit form; not photographed.
- **MB**: a computer's shapes texture 467 KB -> 991 KB, **+0.50 MB on the
  chip and +0.50 MB in the page**; two manifests (45 and 66 KB) fetched once
  behind the loading screen and let go of. A phone: nothing.
- **ms**: no draw call added; an armour piece's batch reads two more
  texels' worth of directory and nine of shape a pixel, as the figure's.
- **The dodges** (`lit-desk-armour`): D1 the light before the shine (§3a);
  D2 the lit form with all the units, the directory in a picture's slot
  (§4a); D3 the walking tee told a sheet (§2b); D4 the light on the wrong
  side (`mp-litlook desk-armour`, by reading).
- **FLAGS**: the light after the shine (the other option: before it, as the
  figure's lit form puts it after its chain; the lift would brighten the
  shade back). The combat poses' armour on the gathering figures (chop,
  cook, fire, farm) is told too, over a figure still flat (left item 1).

## Part 18 (v2.3.6978, its own PR): a computer's gathering figures

Asked by the orchestrator (part 69) after 6974 and 6975 landed: the left
item "a computer's gathering figures".

- **What was flat**: on a computer the woodcutter, the cook and the farmer
  (and his hoe and can) are recoloured copies of whole pre-drawn figures
  (`public/sprites/skills/`), cut by the game's packer, never told a sheet.
- **What this part does** (`litDeskTagSkill`): the set `skills` (its
  numbers and shapes on file since v2.3.5462 and LIT 3) joins the lit
  form's texture; each strip is told its sheet where it is cut: the
  woodcutter's bake (`_bakeChopStrip`: yours, its mirrored twin, the legless
  one, a peer's), the cook (his figure and legless figure, his drawings'
  layer, a peer's drawings, a peer's figure: `STANDIN_INK`'s new `lit`
  field), the farmer (`_bakeFarmBodies`, a peer's figure) and his hoe and
  can (`_makeFarm`, a frame a step). A figure under greaves and a drawings'
  layer read the whole figure's shape. Only the set's seven sheets are ever
  told (`LIT_DESK_SKILL_SHEETS`). `?litdeskskills=0` the off-ramp (a new
  row).
- **Measured** (`mp-litlook desk-skills`, a computer's window, the owner's
  look chopping a tier-1 tree): 8 sets, 228 sheets' shapes (1,161 KB); the
  woodcutter told (`skillsTagged` 2: his strip and its twin) and an entry
  more packed lit. `desk-skills-off`: nothing told, 7 sets. His pose moves
  between pictures, so the light is read by the probe, not a pixel count.
  Picture: `docs/shots/lit-desk-skills.webp` (off-ramp left, lit right:
  his shirt and trousers shaded on his right). The cook and the farmer:
  told and their cells held by the suite (`lit-desk-skills` §1, §2), not
  photographed.
- **MB**: a computer +0.17 MB on the chip and +0.17 MB in the page (shapes
  991 -> 1,161 KB); the manifest (about 10 KB) fetched once behind the
  loading screen. A phone: nothing.
- **The dodges** (`lit-desk-skills`): D1 the farmer told his hoe's sheet
  (§3b); D2 a sheet off the set's list told (§4b); D3 the light on the
  wrong side (by reading the picture).

## Left flat (each a part of its own; hour guesses)

With 6974, 6975 and 6978 landed:

1. **The fire-lighter on a computer** (found by this part): his figure has
   no look set (`skills` holds the woodcutter, the cook and the farmer), so
   there is no shape to read. A bake first (`tools/art/role-bake.mjs --set
   skills` with his strip, his own bake `_bakeFireSplit` as its recolour),
   then his strips told as part 18's. About 2 hours.
2. **The armour's unused full copies** for a lit look with drawings (LIT-12's
   item 4, a memory saver on the phone, not a light). About 1 hour.

Not checked by these parts: the shield on the arm, on a computer.

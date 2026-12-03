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

## Part 19 (v2.3.6979, its own PR): a computer's fire-lighter, and the shield

Asked by the orchestrator (part 69): the last light left flat on a computer
(item 1 below, as it stood), and the shield on the arm, never checked.

- **The fire-lighter** (`lookSets/fire.js`, the set `fire`): his strip
  (`firemaking-strip.webp`, 8 frames of 384 x 512) baked once through the
  role bake with his own recolour (`_bakeFireSplit`'s arguments: the fire's
  skin window, the fist's keep boxes, the glow's trousers, the log turned to
  bark); no pixel refused (0 unexplained). Cut to 256 colours its self-check
  moves a colour 31 levels (80,763 colours, over 16 bits), so the sheet has
  its own bar, 32, written with its reason: no screen draws these colours,
  only his cells and shape are read. **A set of its own**, not a sheet of
  `skills`: every phone drawing the townsfolk's trades loads `skills` whole,
  and no townsperson lights fires. His strips are told it where they are cut
  (`litDeskTagSkill(..., 'fire-south')`: your figure, its drawings' layer, a
  peer's figure and drawings through `STANDIN_INK`'s `lit`); under greaves
  (his legs cut) he reads the whole figure's shape. Behind the gathering
  figures' `?litdeskskills=0`.
- **The shield** (found flat: `mp-litlook desk-shield`, lit against unlit,
  only the figure changed): slung on the back (standing, jogging) and raised
  in hand, it is one of three plain pictures (`shieldSprites.js`, front,
  three-quarter, side, mirrored for the other half), never told a sheet. The
  set `shield` (`lookSets/shield.js`, no roles: drawn as painted) keeps the
  three views, a frame each; a view's picture is told `shield/<view>` once,
  as it loads (`litDeskTagShield`): the slung pair, the held sprite and the
  stand-in's clone behind him draw that one texture. Behind the kit's
  `?litdeskkit=0` (the raised shield's stand-in figure is the kit's).
- **Measured** (`mp-litlook desk-fire`, `desk-shield`, a computer's window,
  the owner's look): lighting a fire, his figure told (`fireTagged`), 9 sets
  read, an entry more packed lit; held kneeling at the log, his body's pixels
  by day against the same instant unlit: 69 lighter on his left, 39 on his
  right, 105 darker on his right, 33 on his left; with `?litdeskskills=0`
  none lighter (the campfire's own glow only). The shield: each view told
  (`shieldTagged`, 10 sets); raised facing east its shade on its right
  (the box's right half 3.1 levels darker, its left 0.7 lighter); with
  `?litdeskkit=0` unchanged by the light. Pictures:
  `docs/shots/lit-desk-fire.webp` (off-ramp left, lit right) and
  `docs/shots/lit-desk-shield.webp` (slung: off-ramp, lit; raised: off-ramp,
  lit).
- **MB**: a computer's shapes texture +75 KB (fire, 74 rows) and +1 KB
  (shield): **+0.07 MB on the chip and +0.07 MB in the page**; two manifests
  (1.8 and 1.6 KB) fetched once behind the loading screen and let go of. A
  phone: nothing (no phone registers either set; nothing told while the look
  program draws).
- **ms**: no draw call added (both already drawn by the figure program); a
  frame of theirs reads the directory and nine shape texels, as the others.
- **The dodges** (`lit-desk-fire`): D1 the fire-lighter told a sheet of
  `skills` (§3a); D2 his drawings' layer untold (§3b); D3 the light on the
  wrong side (by reading the pictures); D4 the shield's views untold (§5d).
- **FLAGS**: a set of its own for him (the other option: a sheet of
  `skills`, every phone's memory for nothing); the sheet's bar 32 (the other
  option: none, it cannot be baked); the role words of the look sets'
  modules counted as a developer's (`words-census.mjs` `DEV_FILES`: read only
  by the offline bakes; the other option: a raised line); the shield behind
  `?litdeskkit=0` (the other option: a switch of its own).

## Part 20 (v2.3.7121, its own PR): what he carries, on a phone and a computer

Asked by the orchestrator (part 69): "Left flat" items 1 and 3 below, as they
stood (both found by reading). Checked first with pictures, the off-ramps
`held-off` (`?litfx=0`) and `desk-held-off` (`?litdeskkit=0`): the weapon and
the shield unchanged by the light (the raised shield on a phone: 0 of its
pixels changed by day). Both were flat; both are done here.

- **A phone: the 256-colour twins** (p256.js `lit-kit`, LIT 14's way): every
  picture `weaponSprites.js` loads (14: the sword's and the bamboo's 256 px
  icons, the greatsword's five facings, the bare bow, the bow's five facings,
  the staff) and the shield's three views, each read whole as colour numbers
  with its shape (`/world/shapes/kit/<name>.png`, `shape-bake.mjs
  kitSources`: the objects' rounded rise, a rod for a blade or a limb, a dome
  for the shield), lit by the phone's own programs. Only where the look
  program draws the characters (`lookPaletteChoice`) and the world is lit
  (`litOn`): a computer keeps the pictures. **The blades are softened as
  before**: their twins are cut from the softened blade (`reduce256.mjs`
  `soft`; the numbers in `src/game/bladeSoft.js`, shared with
  `weaponSprites.js`), since colour numbers cannot be softened on a canvas;
  with `?bladesoft=` in the address a blade is the picture again (the
  owner's knob keeps its meaning). Four twins are padded to a width of four
  and framed at the picture's own width, so a grip's anchor is the same
  pixel. Behind `?litfx=0` (LIT 14's own off-ramp).
- **A computer: the set 'held'** (`lookSets/held.js`, no roles, a sheet a
  picture of one frame, its shape `look/held.png`), as part 19's shield:
  each picture a weapon is drawn with (the softened blade where softened) is
  told its sheet once made (`weaponSprites.js tagHeld`, `litDeskTagHeld`).
  Behind the kit's `?litdeskkit=0`.
- **Measured** (`mp-litlook held`, `held-off` on an upright phone at 3x;
  `desk-held`, `desk-held-off` on a computer's window; the owner's look, a
  greatsword: the 26 px sword is a line at his hip in a phone's picture, its
  twin counted all the same). A phone: all 17 carried pictures read with
  their shapes (`__btP256().litKit` 17, none flat); the greatsword (raised
  clear of his body) 721 of its box's 1152 pixels changed by day against the
  same instant unlit, 10 with `?litfx=0`; the shield raised 1997 of 3600
  (0 off), slung 2297 (1089 off: his lit body behind it), lighter on its
  left. A computer: 15 pictures told in 'held' (the softened blades, the
  bows, the staff), 11 sets read; the shield raised 362 changed (13 off).
  Pictures: `docs/shots/lit-kit-phone.webp` (left to right: at rest with
  `?litfx=0`, at rest lit, the shield raised with `?litfx=0`, raised lit) and
  `docs/shots/lit-kit-desk.webp` (the same with `?litdeskkit=0`): the blade's
  and the shield's right sides take the shade, away from the sun.
- **MB**: a phone, by arithmetic: 17 pictures at four bytes a pixel (1.2
  MB) and the softened blades' canvases (1.3 MB, kept in the page and on the
  chip) become 17 twins at a byte a pixel (about 0.3 MB on the chip, packed
  in the page once there). Measured (`mp-membudget` on GitHub, head
  45cd6fa, no line raised): canvases 10.2 MB against 10.7 to 11.2 on recent
  PRs' runs (the blades' canvases gone); the chip 83.6, the heap 41.2, the
  total 208 MB, inside the run-to-run spread of recent PRs (chip 76.9 to
  83.2, heap 39.7 to 40.7, total 199 to 206) on the chip and the total, the
  heap the highest of them (1.3 MB under its line): the arithmetic's saving
  does not show in the totals. A computer: the set's shapes, +20 KB on the
  chip and in the page; its manifest (7 KB) fetched once behind the loading
  screen.
- **The dodges** (`lit-kit-phone.test`): D1 a picture left out (the staff's
  `%20`): §1b; D2 a padded twin framed at its padded width: §4b; D3 a blade's
  twin cut sharp: §3c; D4 the twins read on a computer: §5a; D5 the light on
  the wrong side: by reading the pictures.
- **FLAGS**: the bare greatsword (the sheathed or another player's carry, 36
  px) shares the sword's file, so its twin is softened as the sword's (26
  px), a little softer than the page made it (the other option: a file of its
  own); a twin is drawn by the colour numbers' read (four texels blended),
  not the figure's sharp read (the other option: none on a phone: the sharp
  read has no light); a rotated piece (a sheathed blade, the swing) is lit in
  its own picture's frame (LIT 14's arrow flag).

## Left flat (each a part of its own; hour guesses)

As of 6979 (every part's "Left" read, LIT 1 to 18; what no part had listed
was found by reading the code, not photographed, and is marked so):

On a phone and a computer alike:

1. ~~**The weapon carried at rest**~~ DONE by part 20 (v2.3.7121), phone and computer; no axe is carried as a picture (the woodcutter's axe is his figure, part 18) (standing or walking with a sword, an axe,
   a bow: `weaponSprites.js`, plain pictures loaded whole, never told a
   sheet). Found by reading. A computer: a set of its views as this part's
   shield (about 1 h); a phone: 256-colour twins with shapes through
   `p256.js` lit pieces, as LIT 14's arrow (about 1 h).
2. **The cosmetic cape** (`capeSprites.js`, plain pictures, the hood half
   too). Found by reading. The same two halves, about 1 to 2 h.

On a phone only:

3. ~~**The shield**~~ DONE by part 20 (v2.3.7121), slung or raised (the same three pictures: a phone's
   programs light colour numbers with a shape only). By reading, not
   photographed. 256-colour twins with shapes (LIT 14's way), about 45 min.
4. **A look with drawings or an eye style** (the owner's) **fishing, picking
   up in armour, in the south block (the shield raised facing south), in a
   full set**, and any body in a baked shirt colour: the full-colour copy
   (LIT 12's "Not changed"; `playerSkins.js getLookBodyFrame`). About 1 to 2
   h each family.

LIT 8's three still stand (no later part touched them): the Hemi Bro
headshot (`hemiBust.js`, `?hemiface=1` only, off by default), the old NFT
picture a face falls back to (and the placeholder before the first
portrait), the townsfolk's dialogue heads.

Flat on purpose (decided): the skateboard, dropped items, loot, coin piles,
soot (parts 10, 11, 14, 16), and the hit bursts and the snow's footprints
(part 10). A software renderer stays flat unless `?lit=1` (part 1's rule).
Not the world's art: the minimap and the Wheel's small overview while a
piece is laid (part 4).

Not a light, and done: the armour's unused full copies (LIT-12's item 4, a
memory saver on the phone) landed with card line 17 (#2552, `LIT-17.md`).

# LIT part 6 (v2.3.6965): a computer's characters lit

The card: `docs/plan/cards/LIT.md` (PR 6); parts 1 to 5's notes `LIT-1.md`
to `LIT-5.md`. The code: `src/rendering/litDesk.js` (its header has the
how), its use in `sharpPixels.js`, the three places the body sheets are made
(`playerSprites.js`, `playerSkins.js` twice), one line in
`preloadAnimations.js`. The suite: `server/test/lit-desk.test.mjs`; the
pictures: `mp-litlook desk` and `desk-off`.

Picture for the owner: `docs/shots/lit-desk-bro.webp` (the bro on a
computer's window, lit, left, and the same instant with no light, right: his
head and tee lighter on the sun's side, upper left, shaded on the other).

## Why the characters stayed flat on a computer

A phone draws every character with the look program (colour numbers, the
shape in rows under them: LIT-3). A Windows or Mac computer never builds the
look program (`lookPaletteChoice.js`: ANGLE's compilers took 5 to 10 minutes
over it). There the characters are full-colour sheets baked as before the
look palette, drawn by the figure program ("sharp", `sharpPixels.js`): no
light. There was no "if" to flip: the program was missing.

## What

- **A lit form of the figure program** (`batch-sharp-lit`), built INSTEAD of
  the flat one only where the look program does not draw the characters
  (a computer, or `?lookpalette=0`), and lit is on. Its slot chain is the flat
  program's own; the light is read **once, after the chain**, never inside a
  slot (ANGLE inlines every branch of the chain: the light's nine reads and
  its lamps' loop in each of 14 slots would be the minutes-long program
  again; `lit-desk` §3a fails that). The flat program's text is untouched.
- **Where the shape comes from**: the very bytes the phones read
  (`public/world/shapes/look/body.png`, read on the reader's worker), one R8
  texture (1024 a row, 136 rows). Each body frame finds its own: the look
  sheet's manifest holds the old path's packed cells, cell for cell
  (`role-bake.mjs`), so a frame's texels map onto its sheet by the frame and
  trim it already has (`litDeskGeometry`; `lit-desk` §2a holds all 249 body
  frames to their cells). A **directory** of frames (three float texels a
  frame) says where; a frame's number rides in its vertex's texture id (slot
  + 16 x (entry + 1)), as the look program's row rides in its own. No
  attribute added, no batch broken; a frame with no entry draws exactly as
  the flat program.
- **Which frames**: the body in every pose its set has (stand, jog, hit,
  dodge, mine, fish, pickup), the default sheets and every look's recoloured
  copy (the page's bake and the worker's), the tee baked in: the bro, every
  other player, the townsfolk.
- **When**: decided once as the figure program is installed (after the
  renderer is made, behind the loading screen). The frames are told their
  sheet as they are made, by the address and the look choice (both known
  from the start; the sheets are often made before the renderer). The
  shapes load behind the loading screen (`preloadAnimations.js`, `litDesk`).
  A lit form that does not link goes flat (the self-test's picture drawn
  again with the flat program at its count).
- **The off-ramp**: `?litdesk=0` (a row in the switch table), the
  computer's characters flat, nothing fetched; `?lit=0` too.

## The compile, here

The self-test's picture drawn with the lit form and its link status asked
(the answer waits for the compile and the link): **10.3 and 10.9 ms** on this
box (SwiftShader), two runs (`__btLitDesk().warmMs`). ANGLE on Windows and
Metal on a Mac are not measured here (no such machine): the program is the
flat figure program's, the same 14 reads in its chain, plus one block of
about 40 lines run once (9 reads of the shapes, 3 of the directory, the
4-lamp loop). The look program that took minutes ran its bilinear read about
eighty times through the chain.

## Memory

On a computer only: the shapes 0.13 MB and the directory 0.09 MB on the
chip, the same again on the page (their buffers are kept for a rebuild).
A phone or tablet builds nothing new and fetches nothing: `mp-membudget`
(a phone) reads as before. **No line moved.**

## The frame

No draw call added. A batch of figure pieces binds two units fewer for
pictures (14 of 16 on a usual computer chip), so a crowd's figures may
break into one more batch. The light runs only on a body's own pixels.

## The dodges (D1 to D5 planted once each and seen red)

| dodge | written as a tired programmer would | red |
|---|---|---|
| D1 | the light written into each slot of the chain | `lit-desk` §3a |
| D2 | the lit form built where the look program draws (a phone) | `lit-desk` §1a |
| D3 | a frame's offset the wrong way round | `lit-desk` §2a, §2b |
| D4 | the flat program's text touched | `lit-desk` §3c |
| D5 | `?litdesk=0` not read | `lit-desk` §1c |
| D6 | the light on the wrong side | `mp-litlook desk` (its check: lighter on his left than his right, read 153 against 36; NOT planted in a browser run: one run of the phone test, the lean order) |

## What is left

- **The heads and hats, the armour, the stand-ins and the weapons** on a
  computer: still flat. Their sheets have shapes (the heads, gearwalk, gear,
  standin, weapons sets); each needs its maker to tell its frames their
  sheet (the heads come one picture a facing, `hairColorCatalog.js`), and
  the armour is drawn by the shine's own program (`sheenBatch.js`), which
  would need its own lit form.
- No self-test of the light itself (the self-test's picture has no shape:
  it proves the flat read through the lit form, not the light).
- A Windows or Mac chip's compile time is the owner's to see (the loading
  screen): `?litdesk=0` is the way back.

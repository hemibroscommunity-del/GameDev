# LIT part 21 (v2.3.7122): the cosmetic cape and its hood, lit

The card: `docs/plan/cards/LIT.md` (line 21); part 19's list `LIT-15.md`
("Left flat", item 2: "the cosmetic cape and its hood (`capeSprites.js`,
plain pictures)... About 1 to 2 h", found by reading). The suite:
`server/test/lit-cape.test.mjs`; the pictures: `mp-litlook cape`,
`cape-off`, `desk-cape`, `desk-cape-off`.

The owner, 2026-12-02, 15:00 UTC: *"let me know when your charger should be
working in lit 2d and when the whole lit 2d thing is finished this is a big
part of the game"*.

## What was flat, and why (checked first)

Checked with pictures, as the card asked. A computer, `desk-cape-off`
(`?litcape=0`, today's cape): facing north, the cape's own box lit against the
same instant with no light changes 659 pixels, left -1 977 and right -2 124
(the body and ground round it; the cape itself even): flat. A phone: the
off-ramp's page did not reach the world on this box in three tries (its
loading screen, the box's known 3 to 5 minutes); by reading, a still is a
full-colour picture drawn by Pixi's own program (`__btSelfSprites`: its URL,
`look: false`), which the light never reaches: flat. Not lit anywhere.

The cape is five stills (one a base facing; west, northwest and southeast
drawn mirrored) and three hood halves (south, southwest, east: the hood is
drawn in front of the head, the panels behind the body), full 256 frames
fitted to the standing body, loaded whole through Assets (`capeSprites.js`).
On a phone Pixi's own program drew them (the light only reaches colour
numbers with a shape); on a computer no still was told a sheet, so the lit
figure program had no shape to read. **No recolour**: there is one cape,
crimson, and nothing tints it (the card's "recoloured" was a guess: there
are no swatches, so "three cape colours" has nothing to photograph; the cut
to 256 colours is the only colour change, below).

**It moves only as a whole**: standing it is still; jogging the panels tilt
up to 0.75 rad about the shoulders and slide back, the hood rides the head
(`entityRenderer.js _placeCape`, v2.3.2024-2189). No frames of its own, so
one sheet a still.

## What this part does (one system: the cape)

- **The bake** (`tools/art/role-bake.mjs --set cape`, `lookSets/cape.js`):
  the eight stills as colour numbers, a sheet a still (`crimson-<facing>`,
  `crimson-hood-<facing>`), no roles (drawn as painted), each cut to its art
  by the bake (a 256 frame round 72 to 112 x 192 to 200 px of cape), cut
  from 1 287 to 4 761 colours to 256: a pixel moved 1.5 to 2.9 levels on
  average, 11 at most (the law's bar is 16). Its shapes by
  `tools/art/shape-bake.mjs` (`public/world/shapes/look/cape.png`, 7.1 KB of
  heights). Nothing else re-baked.
- **A phone** (`capeSprites.js _litTex`): while the LIT look program draws
  (`lookLitDrawing`, latched), `getCapeTexture` and `getCapeHoodTexture`
  hand out the still from the numbers AS DRAWN, on the head pieces' row of
  no colours (the 'gear' key: no row more), so the look program draws it
  and lights it, as it draws the body under it. The set is registered
  lit-only (`registerLookSheets(..., { litOnly: true })`): a computer, a
  software chip, `?lit=0` never fetch it; a lit phone loads it behind the
  loading screen with the other look sets (preloading is law). A sheet not
  in, or no row free: the picture, as before (never a blank). Not the p256
  twin sitting 20 turned down (p256.js `CAPE_HOOD`'s note: a twin is drawn
  by a read that blends four texels); the look program reads the numbers as
  it reads the body.
- **A computer** (`litDesk.js litDeskTagCape`): each still's picture is
  told `cape/<sheet>` once, as it loads (`_tookCape`), as the shield's views
  are (LIT 19); every wearer and the stand-ins' capes draw that one texture.
  The set's shapes join the lit figure program's one texture (`DESK_SETS`).
- **The size**: a still from the numbers is cut to its art, so its `frame`
  is the art's box and its `orig` the 256 it was fitted in; the cape's
  scale, pivot and a stand-in's cape now read `orig` (`_capeFrameW`,
  `_capeFrameH`). A picture's frame and orig are both its 256: today's
  numbers exactly.
- **Unchanged**: the hood's hair mask (a p256 twin, sampled for the hair's
  stencil, never drawn); the equipment preview's cape (a canvas: LIT 8 lit
  the portrait whole).
- **The off-ramp**: `?litcape=0` (a row in the switch table): both halves,
  the pictures flat, the set never loaded, no shape fetched. `?lit=0`: all
  flat.
- Probe: `__btCapeLit()` (`litOn`, `litDrawing`, `asked`, `served`,
  `fellBack`); `__btLitDesk().capeTagged`.

## Measured

- `cape` (an upright iPhone, `?lit=1`, the owner's look, the crimson cape
  worn on the page): every still and hood half drawn from the set
  (`bt-look:cape/crimson-south`, `-hood-south`, `-north`, walking east
  `-east` and `-hood-east`), 40 asks served, none fell back. Each a frame of
  its art (80 x 80 to 112 x 200) in its 256 box (`orig`), drawn the same
  size as before (`sx` 0.4476 south, 0.4569 north, the body's). Facing
  north, the cape's box lit by day against the same instant unlit: 7 537
  pixels changed, left -5 284, right -33 551 (shaded on his right, the
  sun's side his upper left).
- `desk-cape` (a computer's window): every still told `cape/<sheet>`,
  standing and walking; facing north 1 737 pixels changed, left -1 977,
  right -8 364 (against the off-ramp's 659, -1 977, -2 124: the cape's own
  shade on his right). `desk-cape-off`: the pictures, nothing told.
- Pictures: `docs/shots/lit-cape-phone.webp` (a phone: south and north with
  no light and lit by day, north by night, walking east) and
  `docs/shots/lit-cape-desk.webp` (a computer: north and south, `?litcape=0`
  and lit, three times their size).
- The test wears the cape through a driven browser's lever
  (`capeCatalog.js __btSetCape`, only with `navigator.webdriver`): the
  worker's gift (a ticket the operator's grant puts in the mailbox, a
  rejoin, a redeem with its request id) took two of this box's loading
  screens and failed on the second.

## MB and ms

- **A phone (lit)**: the set is 8 sheets, 56 KB of files, about **0.12 MB
  on the chip** (a byte a texel, its colour tables with it) plus 7 KB of
  shapes, loaded behind the loading screen on every lit phone (a peer may
  wear a cape). Against it, a lit phone no longer sends the cape's
  full-colour stills to the chip when a cape is drawn (eight 256 x 256 RGBA
  pictures, up to 2 MB, sent only as drawn). Not measured against the
  off-ramp on this box (its page did not load). CI's chip draws in software
  (flat): the set is not loaded there, `mp-membudget`'s lines are not
  reached. **No line moved.**
- **A computer**: the lit figure program's shapes texture 1 238 016 ->
  1 246 208 bytes, **+8 KB** on the chip and in the page (measured,
  `desk-cape` against `desk-cape-off`); the manifest (4 KB) fetched once
  behind the loading screen. Nothing else.
- **ms**: no draw call added. On a phone the cape moves from Pixi's flat
  program to the lit look program, which already draws the body under it;
  the ask is two map lookups a still a frame. On a computer it was already
  drawn by the figure program; a told still runs the light once.

## The dodges (planted once each and seen red)

| dodge | written as a tired programmer would | red |
|---|---|---|
| D1 | the numbers handed out with no gate on the lit program (`?lit=0` no longer today's) | `lit-cape` §4b |
| D2 | the cape sized by its frame (a lit still is cut to its art: drawn 2.3 to 4 times too wide) | `lit-cape` §5a |
| D3 | the hood's hair mask told a sheet (the set has none) | `lit-cape` §3b |
| D4 | the light on the wrong side | `mp-litlook cape` (its box lighter on his left), by reading the pictures |

## FLAGS

- A set of its own, `cape` (the other option: sheets of `heads`, which
  every phone loads whole, lit or flat).
- Its own switch `?litcape=0` (the other option: `?litheads=0`, the head
  pieces' switch; the cape is a trait drawn over the body, not a head piece).
- The tilted cape (jogging, up to 0.75 rad) is lit in its own picture's
  frame: the program turns the light only for a mirrored copy, so on a jog
  the light on the panels turns with them by up to 43 degrees (the other
  option: the slope turned by the sprite's rotation in the shared lit
  programs, every lit thing, a change of its own). LIT 14 flagged the same
  for a flying arrow.
- The full-colour stills still load on a lit phone (the fallback while the
  set is not in, and the equipment preview's own canvas reads its files);
  on a lit phone they are never drawn, so never sent to the chip (the other
  option: free them once the set is in, a memory saver of its own).

## Left flat (after this part)

The weapon carried at rest and the shield on a phone were lit by part 20
(#2559, landed beside this one). Left: on a phone, LIT 19's item 4 (a look
with drawings or an eye style fishing, picking up in armour, in the south
block, in a full set, and a baked shirt colour: the full-colour copy). LIT
8's three (the Hemi Bro headshot, `?hemiface=1` only; the old NFT picture a
face falls back to; the townsfolk's dialogue heads). Flat on purpose: the
skateboard, dropped items, loot, coin piles, soot, the hit bursts, the
snow's footprints.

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

MEASURED_FLAT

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

MEASURED

## MB and ms

MBMS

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

On a phone and a computer: the weapon carried at rest (part 20, beside this
one). On a phone: the shield (part 20); LIT 19's item 4 (a look with
drawings or an eye style fishing, picking up in armour, in the south block,
in a full set, and a baked shirt colour: the full-colour copy). LIT 8's
three (the Hemi Bro headshot, `?hemiface=1` only; the old NFT picture a face
falls back to; the townsfolk's dialogue heads). Flat on purpose: the
skateboard, dropped items, loot, coin piles, soot, the hit bursts, the
snow's footprints.

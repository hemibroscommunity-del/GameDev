# ART notes: the ground prompts mended (card ART, part 3; v2.3.7082)

The owner, about 19:33 UTC 2026-12-02: *"Upgrading the graphics (especially ground swatches because they're not high resolution and they're the wrong perspective (top down instead of 3/4 view and some of them included props like boulders that look bad standing beside them)."*

Part 1 (`ART-grounds.md`) judged 55 of the 100 ground pictures *make again*. The owner makes each by hand in ChatGPT from the Ground Studio's prompt, so the prompts are mended FIRST: a picture made from today's prompt should come out in the buildings' 3/4 view, flat, with nothing standing on it. No picture, plan geometry, object or placing changes here.

## What changed in the prompts

1. **The ground's style paragraph** (`public/tools/style/bible.js`, `GROUND_STYLE`). Every ground prompt carried HD_STYLE's *"Anything that stands up has a one-pixel outline..."*: an invitation, in a picture that must hold nothing standing. A ground's prompt (the ground, its blend, its edge pieces) now says instead: *"The ground has no outlines, and nothing in it stands up: its stone lies flat and level, like bedrock or paving, so a slab, plate or flagstone shows its top and at most a thin darker lower edge, never a tall side wall, with a thin dark crack where it meets the next."* That last part is aimed at the audit's commonest fault after boulders: slabs drawn with side walls (*mixed* in its table: hollows, ember, sky, thunder). HD_STYLE itself is word for word as before, so the objects', the Style Lab's and the water's prompts do not change.
2. **The water prompt** keeps *"seen from directly above"* and HD_STYLE on purpose (v2.3.6292: water looks right; the three water pictures are *keep*).
3. **The edge pieces** (dormant, `?edgepieces` only): *"each about the size of a person's hand or head"* is now *"each lying flat and no bigger than a person's hand"*, as WALK_OVER says. Words only; still put away.
4. **The briefs** that asked for standing things: the table below.

## The briefs, before and after

SEE BELOW (filled in when the plan's part is settled).

## 64 colours a ground against 256: measured

The owner has said new art is 256 colours a picture at most, and *"I won't notice at all from anything at 256"*. A ground swatch keeps its own 64 (`PIXEL.ownColours`). What 256 would cost:

- **The swatch itself: nothing.** The ground worker holds a swatch as one colour number a pixel either way (1024 x 1024 = 1 MB unpacked; a 256-entry palette row is 768 bytes more than a 64-entry one). Squeezed at rest (~0.31 MB today) it would grow with the file, about 1.5 times.
- **The pieces on the graphics chip: a lot.** The game draws the ground in pieces (192 game px, 402 x 402 px with their apron). A piece goes to the chip as colour numbers (one byte a pixel, 162 KB) only while it holds **256 colours or fewer**; past that it goes as full colour (four bytes a pixel, 646 KB) (`core/piecePalette.js`). A piece mixes a ground's A and B and its neighbours', so its colours add up. Measured with the game's own composer (`composeGround`, the live long Wheel, the real pictures) on 300 random land pieces (scratch script, not kept):

  | each picture keeps | pieces that fit in 256 | median colours a piece | pieces sent as full colour |
  |---|---|---|---|
  | 64 (today) | 297 of 300 | 118 | 1% |
  | 128 | 238 of 300 | 234 | 21% |
  | 256 | 101 of 300 | 457 | 66% |

  A phone holds about 28 pieces standing and up to about 48 on the move (`wheelGround.js`). Each piece sent as full colour costs 484 KB more, so **256 colours: about +9 MB standing, +15 MB on the move; 128: about +3 MB and +5 MB.** Against the iPhone's ~250 MB, and the memory check's lines.
- **The wire: about 1.5 times the files.** The same eight pictures, softened back toward full colour and cut again (PIL median cut, optimised PNG): 2.8 MB at 64 colours, 4.4 MB at 256 (x1.55). The 100 ground files are 34 MB today; remade at 256 they would be about 53 MB (each picture about 200 KB more to download, once, then cached).

**So nothing was changed** (`PIXEL.ownColours` stays 64): the cost is well over 1 MB. It is a question for the owner (below).

The other route to more colours at no memory cost: the Studio cuts a ground's A and B to ONE shared palette of 128 (two grounds meeting in a piece would then hold 256 at most, as today). That is a Studio change, not built.

## One corrected prompt, read whole

The Ground Studio at 390 x 844 in the box's Chromium, the card of SEE BELOW, *The prompt*:

SEE BELOW

## What the owner will see and do

SEE BELOW

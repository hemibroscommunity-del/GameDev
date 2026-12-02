# ART part 5 (tag v2.3.7085): a ground's A and B on one shared 128

**The ask** (the owner, about 21:38 UTC 2026-12-02, asked how many colours
the remade grounds keep: 64 as today, a shared 128, or 256): *"Shared 128"*.
The job: the Ground Studio cuts a ground's two versions (A and B) to ONE
palette of 128, for pictures made from now on, so each picture carries twice
today's colours while the ground's pieces on the phone's graphics chip stay
colour numbers.

## Measured first (job 2): the claim does NOT hold at 128

`node tools/art/ground-pair-measure.mjs` (about 100 s): 300 random land
pieces of the LIVE long Wheel (`plan.js` PLAN5), laid by the game's own
composer (`composeGround`, scale 3, a piece 134 plan art px with its apron =
402 x 402 px, as `ground-worker.js` lays it) from the game's 101 real
pictures; a piece fits when `core/piecePalette.js` takes it (256 colours or
fewer). The "re-cut" rows soften each picture back toward full colour (two
3 x 3 box blurs, wrapping) and cut it again, the way part 3 measured.
A phone holds about 28 pieces standing and 48 on the move; a piece past 256
costs 484 KB more.

| each ground's pair | pieces that fit | median colours a piece | most | MB standing | MB on the move |
|---|---|---|---|---|---|
| today's files (64 each) | 297 / 300 | 118 | 361 | +0.13 | +0.22 |
| re-cut, 64 each (the baseline) | 297 / 300 | 115 | 354 | +0.13 | +0.22 |
| **re-cut, shared 128** | **261 / 300** | 128 | 454 | **+1.68** | **+2.89** |
| re-cut, A only at shared 128 (B kept) | 268 / 300 | 124 | 393 | +1.38 | +2.37 |
| re-cut, shared 96 | 286 / 300 | 96 | 356 | +0.60 | +1.04 |
| re-cut, shared 80 | 296 / 300 | 80 | 299 | +0.17 | +0.30 |
| re-cut, 128 each, not shared | 245 / 300 | 202 | 651 | +2.37 | +4.07 |

Today's row matches part 3's table (297 of 300, median 118) and the
unshared 128 is close to its 238 (245 here: a different 300 pieces).

**Why part 3's reasoning ("two grounds meeting in a piece hold 256 at most,
as today") missed:** a piece often holds only ONE version of a ground (its A
alone: 64 colours today, up to 128 shared), and three grounds meet in many
pieces (a road, a land and a border). So at a shared 128, 36 more pieces of
300 go to the chip as full colour: about **+1.6 MB standing and +2.7 MB on
the move over today**, with the game at about 208 of the iPhone's 216 MB.
That is more than "a piece or two", so the card's rule stopped the work
there and the numbers went back to the orchestrator as the owner's question:
shared 128 at about 3 MB, shared 96 at about 1 MB, shared 80 at nothing
measurable.

## Built so far (parked until the answer)

- `public/tools/style/process.js` `pairPalette(pics, n, fixed)`: one median
  cut over both new pictures' pixels, sampled alike; `fixed`, the colours of
  a version NOT made again, kept exactly, the new one given the rest of `n`.
- `public/tools/style/bible.js` `PIXEL.groundPairColours: 128` (one number:
  any size the owner picks is the same code). `ownColours` stays 64 (the
  objects, edge pieces, blends and every picture made before).
- `tools/art/ground-pair-measure.mjs`, the measure above (`--pair 96` weighs
  another size; `--only pair128,mixA` runs just those).

Nothing else changed: no ground picture, no bake, nothing under `src/` or
`server/`.

## When only one of the two is made again (decided)

The new one is cut against the old one's colours: the old file's 64 kept
exactly, and the new picture gets the other 64 of the 128 of its own (plus
the old 64 to use where they fit). The pair holds 128 at most and the
picture the owner did not make again is never touched. (The other option,
re-cutting the pair together from the old file, would change a picture the
owner did not remake.)

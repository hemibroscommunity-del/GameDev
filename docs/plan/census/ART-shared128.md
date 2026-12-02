# ART part 5 (tag v2.3.7085): a ground's A and B on one shared 128

**The ask** (the owner, about 21:38 UTC 2026-12-02, asked how many colours
the remade grounds keep: 64 as today, a shared 128, or 256): *"Shared 128"*.
The job: the Ground Studio cuts a ground's two versions (A and B) to ONE
palette of 128, for pictures made from now on, so each picture carries twice
today's colours while the ground's pieces on the phone's graphics chip stay
colour numbers.

**The size, now:** `PIXEL.groundPairColours` is **96** until the owner
answers the question again (the orchestrator, part 68: "leaving the one
number at 96 for now"). The tables and the Studio's rules below are the same
code at any size; where they say 128, read the number in `bible.js`.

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

## The Studio, wired (job 1; one number whatever the answer)

`public/tools/ground/app.js` (A SHARED PALETTE at the top): a swatch's A or
B saved from now on is marked (its stored record's `cut: 'pair'`) and
`finalize` cuts the pair through `pairPalettesFor`:

| what is saved here | how each version is cut |
|---|---|
| nothing marked (every picture saved before) | each on its own 64, exactly as before, byte for byte |
| A and B both marked | one shared 128 over both |
| one marked, the other saved here before | the old one as always (64 of its own); those colours kept, the new one gets the rest of the 128 |
| one marked, the other only in the game | the same, from the game file's own colours (read once a load, at the manifest's date) |
| ...and that file cannot be read (offline) | the new one on its own 64: the pair holds no more than today |
| edge pieces, blends (both put away) | their own 64, as before |

The mark rides in the backup zip (`manifest.swatches[].pairCut`, and
`groundPairColours`), so a restore cuts the same; a zip from before has no
marks and comes back as it was made. The game's manifest is now read before
the swatches are cut (it was read after), so the Studio knows which versions
the game already has. The colours card has one line for the owner: *"A
ground you make again now keeps 128 colours across its pair: each picture
of it may use all of them, where a picture made before keeps 64 of its own.
A version you do not make again keeps its colours exactly."*

**Not changed, and why:** the game's own ground worker
(`public/tools/world/core/ground-worker.js`) still cuts a picture it reads
straight out of the Studio's storage (the game opened on the same phone
before a download is laid in) to 64 of its own; it lays the game's files as
they are (`mapped: true`), so a laid-in shared-128 file reaches the screen
whole. Changing that preview path is the game's ground loader: the
gatekeeper's road, not this card.

## Checks

- `server/test/ground-pair.test.mjs` (node, 1 s, imports nothing from
  `server/src`): the numbers; two rich pictures cut together hold 128 or
  fewer and each uses more than 64; **a planted fault** (the pair cut apart,
  128 each) goes red at 256; one version against the other's file keeps every
  old colour and touches no old pixel; deterministic; the game's commons
  softened and cut holds 128.
- `tools/qa/ground-studio.mjs` section 5b, the Studio in headless Chromium
  through real saves: the commons' A and B made here hold 128 or fewer and
  both are marked; frost-2's A made here beside the game's own B holds 128 or
  fewer with it; the colours card's line; a picture saved before (its mark
  taken away, reloaded) comes out exactly the old cut, pixel for pixel. The
  run: 75 passed, 6 failed; the same 6 fail on main without this change
  (stale text in sections 3, 4 and 8, not this card's).
- Nothing else moves: no file under `public/world/`, no bake, nothing under
  `src/` or `server/src/`.

## The owner's picture

`docs/shots/ground-shared128-before-after.png`: the BroTown Commons' A and B,
today's pictures softened and cut again: 64 each (128 across the pair)
against a shared 128 (A uses 125, B 122, 128 across the pair), the whole
picture and a corner at 4x. On today's pictures the change is small (they
were cut to 64 already); it is the owner's fresh full-colour remakes that
keep more of their shading.

## The cut itself, and the measure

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

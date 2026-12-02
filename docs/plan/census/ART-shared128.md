# ART part 5 (tag v2.3.7085): a ground's A and B on one shared palette (96)

**The ask** (the owner, about 21:38 UTC 2026-12-02, asked how many colours
the remade grounds keep: 64 as today, a shared 128, or 256): *"Shared 128"*.
The job: the Ground Studio cuts a ground's two versions (A and B) to ONE
palette, for pictures made from now on, so each picture carries more of its
shading while the ground's pieces on the phone's graphics chip stay colour
numbers.

**The size, as built: 96.** Measured first, a shared 128 did not keep the
pieces cheap (below), so the numbers went back to the owner, who answered
at about 22:40 UTC: *"Ok do 96"*. `PIXEL.groundPairColours` is 96; the
Studio and its checks read that number, so another size later is one line.
(The file keeps the card's name, `ART-shared128.md`.)

## Measured first (job 2): a shared 128 does NOT keep the pieces cheap

`node tools/art/ground-pair-measure.mjs` (about 100 s; `--pair N` for
another size): 300 random land pieces of the LIVE long Wheel (`plan.js`
PLAN5), laid by the game's own composer (`composeGround`, scale 3, a piece
134 plan art px with its apron = 402 x 402 px, as `ground-worker.js` lays
it) from the game's 101 real pictures; a piece fits when
`core/piecePalette.js` takes it (256 colours or fewer). The "re-cut" rows
soften each picture back toward full colour (two 3 x 3 box blurs, wrapping)
and cut it again, the way part 3 measured. A phone holds about 28 pieces
standing and 48 on the move; a piece past 256 costs 484 KB more.

| each ground's pair | pieces that fit | median colours a piece | most | MB standing | MB on the move |
|---|---|---|---|---|---|
| today's files (64 each) | 297 / 300 | 118 | 361 | +0.13 | +0.22 |
| re-cut, 64 each (the baseline) | 297 / 300 | 115 | 354 | +0.13 | +0.22 |
| re-cut, shared 128 | 261 / 300 | 128 | 454 | +1.68 | +2.89 |
| re-cut, A only at shared 128 (B kept) | 268 / 300 | 124 | 393 | +1.38 | +2.37 |
| **re-cut, shared 96 (built)** | **286 / 300** | 96 | 356 | **+0.60** | **+1.04** |
| re-cut, A only at shared 96 (B kept) | 291 / 300 | 96 | 308 | +0.39 | +0.67 |
| re-cut, shared 80 | 296 / 300 | 80 | 299 | +0.17 | +0.30 |
| re-cut, 128 each, not shared | 245 / 300 | 202 | 651 | +2.37 | +4.07 |

Today's row matches part 3's table (297 of 300, median 118) and the
unshared 128 is close to its 238 (245 here: a different 300 pieces).

**Why part 3's reasoning ("two grounds meeting in a piece hold 256 at most,
as today") missed:** a piece often holds only ONE version of a ground (its A
alone: 64 colours today, all of the shared set after), and three grounds
meet in many pieces (a road, a land and a border). At a shared 128, 36 more
pieces of 300 go to the chip as full colour (about +1.6 MB standing and
+2.7 MB on the move over today, the game at about 208 of the iPhone's
216 MB); more than "a piece or two", so the card's rule stopped the work
and the owner chose again.

**The cost of 96, once grounds are remade:** about **+0.5 MB standing and
+0.8 MB on the move over today** (11 more pieces of 300 as full colour);
nothing until a remade ground is laid in. **No memory-budget line moves**
(`tools/qa/mp/memory-budget.mjs` untouched): nothing in the game changes in
this PR, and the check's tour plays today's files.

## The Studio, wired (job 1)

`public/tools/ground/app.js` (A SHARED PALETTE at the top): a swatch's A or
B saved from now on is marked (its stored record's `cut: 'pair'`) and
`finalize` cuts the pair through `pairPalettesFor`:

| what is saved here | how each version is cut |
|---|---|
| nothing marked (every picture saved before) | each on its own 64, exactly as before, byte for byte |
| A and B both marked | one shared 96 over both |
| one marked, the other saved here before | the old one as always (64 of its own); those colours kept, the new one given 32 more of its own, so it may use all 96 |
| one marked, the other only in the game | the same, from the game file's own colours (read once a load, at the manifest's date) |
| ...and that file cannot be read (offline) | the new one on its own 64: the pair holds no more than today |
| edge pieces, blends (both put away) | their own 64, as before |

The mark rides in the backup zip (`manifest.swatches[].pairCut`, and
`groundPairColours`), so a restore cuts the same; a zip from before has no
marks and comes back as it was made. The game's manifest is now read before
the swatches are cut (it was read after), so the Studio knows which versions
the game already has. The colours card has one line for the owner: *"A
ground you make again now keeps 96 colours across its pair: each picture of
it may use all of them, where a picture made before keeps 64 of its own. A
version you do not make again keeps its colours exactly."*

**Not changed, and why:** the game's own ground worker
(`public/tools/world/core/ground-worker.js`) still cuts a picture it reads
straight out of the Studio's storage (the game opened on the same phone
before a download is laid in) to 64 of its own; it lays the game's files as
they are (`mapped: true`), so a laid-in shared file reaches the screen
whole. Changing that preview path is the game's ground loader: the
gatekeeper's road, not this card.

## When only one of the two is made again (decided)

The new one is cut against the old one's colours: the old file's 64 kept
exactly, the new picture given 32 more of its own and free to use the old
64 where they fit. The pair holds 96 at most and the picture the owner did
not make again is never touched. The other option, re-cutting the pair
together from the old file, would change a picture the owner did not
remake. (Best: remake both of a ground's pictures; then they share all 96.)

## Checks

- `server/test/ground-pair.test.mjs` (node, 1 s, imports nothing from
  `server/src`): the size is more than 64 and at most 128; two rich pictures
  cut together hold 96 or fewer and each uses more than 64; **a planted
  fault** (the pair cut apart, 96 each) goes red at 192; one version against
  the other's file keeps every old colour and touches no old pixel;
  deterministic; the game's commons softened and cut holds 96.
- `tools/qa/ground-studio.mjs` section 5b, the Studio in headless Chromium
  through real saves: the commons' A and B made here hold 96 or fewer and
  both are marked; frost-2's A made here beside the game's own B holds 96 or
  fewer with it; the colours card's line; a picture saved before (its mark
  taken away, reloaded) comes out exactly the old cut, pixel for pixel. The
  whole run has 6 other failures that fail the same on main without this
  change (stale text in sections 3, 4 and 8, not this card's).
- `node tools/world/test-world-core.mjs --check`: both Wheels' bakes as
  they were (its 3 failures are the held attack, the minimap's frame and
  the Gem Works' tabs, in files this branch does not touch).
- Nothing else moves: no file under `public/world/`, no bake, nothing under
  `src/` or `server/src/`.

## The owner's picture

`docs/shots/ground-shared96-before-after.png`: the BroTown Commons' A and B,
today's pictures softened and cut again: 64 each (128 across the pair)
against a shared 96 (A uses 95, B 92, 96 across the pair), the whole picture
and a corner at 4x. On today's pictures the change is small (they were cut
to 64 already); it is the owner's fresh full-colour remakes that keep more
of their shading.

## The cut itself, and the measure

- `public/tools/style/process.js` `pairPalette(pics, n, fixed)`: one median
  cut over both new pictures' pixels, sampled alike; `fixed`, the colours of
  a version NOT made again, kept exactly, the new one given the rest of `n`.
- `public/tools/style/bible.js` `PIXEL.groundPairColours: 96`, with the
  measured cost of each size in its comment. `ownColours` stays 64 (the
  objects, edge pieces, blends and every picture made before).
- `tools/art/ground-pair-measure.mjs`, the measure above (`--pair N` weighs
  another size; `--only pair,mixA` runs just those).

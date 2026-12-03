# ART part 9 (v2.3.7093): a ground's second version, from its first

The card: `docs/plan/cards/ART.md` part 9. The plan: `docs/ART-REMAKE-PLAN.md`
7b and 11c job 6. The owner, 2026-12-03, asked whether a script may make each
ground's second version: *"Go recommended"*. It halves the grounds he paints
(about 51 pictures where there would be 100).

## What was built

- `public/tools/style/process.js secondVersionPixels(d, w, h)`: B from A's
  seamless tile, mirrored left to right, then shifted with a wrap (half the
  tile across, 0.37 of it down: `SECOND_SHIFT`). Pure, on RGBA.
  - **No seam to heal**: a mirror and a wrapping shift keep every pair of
    neighbouring pixels A has, its wrap included, so B is exactly as
    seamless as A (the suite counts the pairs).
  - **No colour added**: B holds A's colours, so the pair's one palette of
    96 is A's.
  - **Never flipped top to bottom**: pebbles and clumps show a lit top.
  - Mirrored, a grain that runs one way in A runs the other way in B: mixed
    in the game, a painted ground's faint diagonal grain (the trial's
    meadow) partly cancels.
- **The Ground Studio** (`public/tools/ground/app.js`): a card with A and no
  B shows **Make B from A**; B's card reads "made from A: mirrored and
  shifted". The record is marked `fromA`: B is made again whenever A is
  replaced, from A (never re-seamed from its own file) when the Studio makes
  its tiles again, and from A on a restore (the zip's manifest lists
  `fromA`). Add picture on B replaces it with a painted B.
- The suite `server/test/ground-second.test.mjs` (A's colours exactly, the
  same neighbour pairs, rows in order and never upside down, 6.5% of the
  game's grass's pixels alike, a planted upside-down picture caught); the
  Studio's browser test `tools/qa/ground-studio.mjs` 5c (the button makes a
  1024 px B, 2% of pixels alike, the pair on 80 colours; 6's reload and
  restore keep it pixel for pixel). Six of that test's older checks fail on
  main as here (not this part's).

## The flag

- What I did: mirrored left to right, so a painted highlight on a pebble's
  left side sits on its right in B (the sun is upper left). The plan judged
  this safe for ground (no direction); on a strongly side-lit ground the
  owner may see it. The other option: shift only (no mirror), which keeps
  the light's side but repeats A's arrangement more plainly.

Picture: `docs/shots/art-second-version.webp` (his painted meadow as A, its
B, and the two mixed 2 x 2).

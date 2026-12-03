# OG part 28: the owner's controller tray (v2.3.6948)

The owner, about 11:00 UTC 2026-12-02, with three pictures: *"Use these two controller silhouettes for normal and
extended version. Use arrow in place of "open" button on dashboard. Flip it to face down for "close" in place of
that button"*. This card is the FIRST sentence (the arrow is OG part 29's). Originals:
`docs/design/owner-2026-12-02-controller-tray/` (not shipped).

## Which is which

| Picture | Size | Is | Why |
|---|---|---|---|
| `tray-2-second-sent.png` | 1931 x 814 | NORMAL | the shorter right panel, its top row close under the rim |
| `tray-1-first-sent.png` | 1825 x 862 | EXTENDED (the tier) | the taller right panel: empty leather over the top row, where Whirlwind and Shield Bash go |

## What the pictures' wells said (measured off their rims' light)

| Well | tray-2 (centre, outer diameter) | tray-1 | the game (REF_SLOTS, 920 x 280) |
|---|---|---|---|
| stick | 265,483 d330 | 239,555 d310 | 118,159 d178 |
| rail | 612 / 809 / 1008 at 576, d147 | 569 / 761 / 954 at 633, d151 | 295 / 396 / 491 at 211, d86 (moves with the width) |
| top row | 1304 / 1495 / 1688 at 294, d146 | 1229 / 1425 / 1621 at 338, d151 | 634 / 735 / 835 at 66, d80 |
| big pair | 1293 / 1645 at 523, d252 | 1243 / 1574 at 580, d254 | 638 / 809 at 183, d140 |

The two trays paint their wells in different places (the stick 2.24 a small well in one, 2.05 in the other; the big
pair 352 apart in one, 330 in the other), and the game's buttons are bigger for the plate's height than the trays'
wells (at 430 px the tray as drawn would make every button 8 to 15% smaller and three 44 px boxes would not fit a
row under about 430). So swapping picture for picture would move every button when the tier comes.

## What was built

- `tools/art/padtray.mjs` (called by `tools/art/cut-padart.mjs`): tray-2 with its eight small and big wells LIFTED
  OUT (a membrane of the leather's light round each disc plus the grain of tray-1's plain band), BENT into the
  920 x 280 reference by knots (across: the rim 33 px on 16, the stick's well on the stick's 118, the rail's flat
  inside the cuts, the right panel 0.486; down: the lobe drawn 0.551 a px so its inside clears the stick's base,
  the right panel's top 0.431), measured (its leather inside, for `insideShell`). The stick's painted well is kept:
  the knots lay it on the stick's base.
- `well` (144 px, 128 colours): the tray's own well cut whole, drawn by `PadHousings.jsx` under the three rail and
  five right-lobe buttons at 1.073 the face (the face covers its hole, its ring shows 1.057 round it). The old
  empty well (`socket`, the blank sunk) is not drawn under the buttons with the tray (Attack's empty face keeps it).
- The extended state: the existing tier (the right lobe drawn `rise` taller over TIER_BAND, 75 to 110), now plain
  leather in the tray: tray-1's shape, nothing under a button moving.
- The plate's tops the tutorial messages and the big HUD read: 44.9 (lobe), 134.7 (rail) (`tutorClear.js`,
  `bigHud.js`).
- `PAD_ART2_VER` 2.3.6948 (the phone's cache). 31 files, 265 kB (237 before; the plate 76 kB, the well 8 kB).

## Held by

`tools/guards/padart.test.mjs` 7a-7e (the originals kept, the well's ratios, the stick's knots, every ring inside
the tray at nine screens, the well drawn and the socket not); `tools/guards/big-hud.test.mjs` 2 reads the plate in
use's lobe.

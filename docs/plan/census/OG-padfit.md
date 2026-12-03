# OG part 36: the Attack disc fits its frame (v2.3.6956)

The owner, about 15:05 UTC 2026-12-02, on an iPhone (upright mostly): *"Reduce size of right controller button /
joystick to fit in controller body frame"*. The reading chosen: the Attack disc (the right control: the button AND the
right stick) is drawn no larger than fits INSIDE the controller's plate, its whole well (the dark ring the tray draws
round the face) inside the plate's leather with a small even margin. Not chosen: a bigger frame picture.

## Reproduced first (main at cb12f9b6, the tray art, `?bighud` on: the default)

The pure rule (`bigAttack` on `padLayout`), checked against the plate picture's own pixels
(`public/ui/padart/housing.png`, a circle of 120 points round the well):

| width | face today (un-grown) | face grown (main) | well's air to the leather, bottom | right | points of the well off the leather |
|---|---|---|---|---|---|
| 430 upright (the owner's) | 65.4 | 78.3 | **-10.0 px** (and 0.9 px under the plate's own edge) | -0.4 | 19 of 120 |
| 390 | 59.3 | 70.8 | -8.9 | -0.2 | |
| 320 | 48.7 | 60.3 | -7.0 | -1.4 | |
| sideways 667 / 752 / 844 | 65.4 | 78.3 | -10.0 | -0.4 | |

So the overflow is at the plate's BOTTOM, not its right as the reading lane guessed: `bigAttack` lets the disc sit
`EDGE` (2 px) over the band's top, but the tray's leather ends 19.6 reference units (9.2 px at 430) above it, and the
well is drawn 1.073 a face. The right edge is only 0.4 px over. The phone test's numbers: below.

## The fix

- `src/game/bigHud.js`: `PAD_FIT` (MARGIN 2 px), `padFitOf(art, on)` (the plate's leather and the well's factor of
  the art in use: the tray k 1.073, the steel's socket 1), and `bigAttack(L, want, fit)`: the WELL stays inside the
  leather (right and bottom, the margin clear) as well as the face clear of the big button and the top row (as
  before). The plate wins over today's size (a disc that could not fit at today's would be drawn smaller; it never
  happens at 320 to 430). Today's centre kept where it fits. `grow.fit` the air left (QA).
- `src/ui/panels/padSpot.js` `padNow`: hands `padFitOf(padArtSet(!sw('padart')), !sw('padfit'))`.
- `?padfit=0` (its rows: `tools/guards/lib/switches.mjs`, `src/game/switches.js`, `docs/SWITCHES.md`; needs
  `?bighud`): the growth as before.
- A computer has no controller (`padLive` is false with a mouse): nothing there changes.

## After (the rule)

| width | face | well's air bottom | right |
|---|---|---|---|
| 430 upright / sideways | 66.7 (78.3 before: -15%) | 2.0 | 5.8 |
| 414 | 64.1 (75.3) | 2.0 | 5.7 |
| 390 | 60.3 (70.8) | 2.0 | 5.4 |
| 375 | 57.8 (67.9) | 2.0 | 5.3 |
| 360 | 55.4 (65.1) | 2.0 | 5.2 |
| 320 | 51.6 (60.3) | 2.0 | 3.3 |
| steel (`?padart=0`) at 430 | 68.3 | 2.0 | 9.2 |

The margin is "at least 2 px": the bottom is what holds the disc (2 px), the right has 3 to 6 px. Making them even
would move the disc's centre right, into the plate's rounded corner: not done.

## Checked

- `tools/guards/big-hud.test.mjs` 3b: every width upright and sideways, both arts: the well inside the leather with its
  margin (`insideShell`), never past the right or the bottom, never bigger than unfitted, the neighbours' rules of 3;
  a tall lobe where the right binds; the bug at 430 (the unfitted well outside). Nine new plants, each red.
- `mp-bighud` 5 (a third phone with `?padfit=0`; the test box, the real game in BroTown, the drawn
  `[data-well-pic="attack"]` against the shell's own box):

| screen | face before (`?padfit=0`) -> after | well before -> after | well's air before (right, bottom) | after |
|---|---|---|---|---|
| 430 x 932 upright | 78 -> 67 | 84 -> 72 | 0.3, **-10.2** | 6.3, 1.8 |
| 390 x 844 | 71 -> 60 | 76 -> 65 | -0.1, **-9.3** | 5.9, 1.7 |
| 375 x 667 | 68 -> 58 | 73 -> 62 | 1.0, **-9.0** | 6.0, 2.0 |
| 320 x 568 | 60 -> 52 | 65 -> 55 | -1.2, **-6.8** | 3.8, 2.2 |
| 844 x 390 sideways | 78 -> 67 | 84 -> 72 | 0.3, **-10.2** | 6.3, 1.8 |

  (the drawn picture's px rounding: 1.7 to 2.2 for the rule's 2.0.)  `?bighud=0` (the un-grown disc) unchanged.

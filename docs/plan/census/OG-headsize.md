# OG part 36 (job 2): the HUD's portrait about 15% smaller (v2.3.6957)

The owner, about 15:05 UTC 2026-12-02, on an iPhone (upright mostly): *"Shrink the portrait of character in HUD by
about 15%"*. The reading chosen: the bro's head and its face frame at the top left of the play screen at 0.85 of
today's side on every screen; the bars and numbers beside it keep today's size and sit snug against the smaller
frame; the corner's top-left anchor unchanged; the Bro button's portrait in the dashboard not changed; `?headsize=0`
today's. Not chosen: the whole HUD corner (bars too) 15% smaller.

## Before

The default HUD (no top bar, `src/ui/hud/HudFrame.jsx`) draws the face's frame (`face.png`, 100 x 78 at scale 1),
the portrait over it (`headBox`, 88.5 px a side at scale 1) and the bars' steel plate tucked under the frame's right
side, all at one scale `k` (`barsGroup`, game/topBar.js). So the portrait could not shrink alone.

## The fix

- `src/game/topBar.js`: `HEAD_SIZE` (K 0.85, CORNER 12.5), `headSizeLive` (`?headsize=0`), `headShare`, and
  `barsGroup({ ..., head })`: the face (`faceW`, `faceH`, its own scale `fk`) at `head` of today's; the scale, the
  run, the bars' length and the plate's height still reckoned from the full face (so they keep today's size); the
  bars at the same 4 px lead from the smaller frame; the group narrower by the freed width; `plate.round` the
  plate's bare end rounded (the plate is now taller than the face).
- `src/ui/hud/HudFrame.jsx`: asks `barsGroup` with `head: headShare(headSizeLive())`; the window and the head
  (`headBox(fk)`) at the face's scale; the plate's end clipped round (`clip-path: inset(0 round r 0 0 r)`, a DOM
  clip, no mask). Nothing measured. Not touched: `characterPortrait.js`, `portraitStore.js`, `BottomDashboard.jsx`
  (LIT part 8's), `?topbar=1`'s old HUD, the slotted `?barsout=0` frame.
- `?headsize=0` (its rows in the two switch tables and `docs/SWITCHES.md`).

## The numbers (the rule; the test box's drawing in mp-hudframe below)

| screen | scale | face frame before -> after | head | HUD's width | bars (kept) |
|---|---|---|---|---|---|
| 430 upright (the owner's) | 1.17 | 117 x 91.3 -> 99.5 x 77.6 | 103.5 -> 88.0 | 209.5 -> 192 | 72 x 18.7, 16.8 px numbers |
| 390 upright | 1 | 100 x 78 -> 85 x 66.3 | 88.5 -> 75.2 | 179.5 -> 164.5 | 62 x 16, 14.4 px |
| 844 x 390 sideways (the big HUD's 1.84; the test measured it) | 1.84 | 184 x 143.5 -> 156.4 x 122 | 162.8 -> 138.4 | 383.5 -> 356 | 167.5 x 29.4, 26.5 px |

What stayed the same size: the bars, their numbers, their plate (its height too), the scale, the stack under the HUD
(its height is the plate's). Where the freed room went: nowhere: the HUD is narrower, the bars slid left with the
frame, the air to the minimap grows (17.5 px at 430); sideways the party chip beside it moves left with it.

## Checked

- `tools/guards/hud-frame.test.mjs` 10: 430, 390, 360 and sideways, the short and the long bars: the face and the
  head 0.85, from the top left; the bars' size, row and lead kept; the group narrower by the freed width; the
  plate from under the face, its end rounded; `?headsize=0` exactly today's; the wiring. Nine plants, each red.
- `mp-hudframe` (the real game, BroTown, on main ac903324 with LIT 8's lit portraits; the test box): upright 390 x 844
  with a 47 px notch (46 of 46 checks; sideways the frame 156 x 122 of 184 x 144, a computer 85 x 66 of 100 x 78): the face's frame drawn 85 x 66 (today's 100 x 78), at the HUD's top left, hard in the corner;
  the bars 62 x 16, 4 px from the frame as before; the lit head 75 px wide (89 under `?headsize=0`), out of the
  window, its top above it; `?headsize=0` the frame 100 x 78; `?topbar=1`, `?hudshort=0`, `?hudflush=0` as before.
  Picture: `docs/shots/og-headsize-before-after.png` (deviceScaleFactor 2; the MP 31/102 after is the test's own
  change of the mana, not this).

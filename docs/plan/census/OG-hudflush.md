# OG part 30: the HUD hard in the top-left corner (v2.3.6950)

The owner, about 11:06 UTC 2026-12-02, on their iPhone: "Also anchor HUD to
top left corner of screen so there's no screen gap."

## What made the gap (measured on main 1c0c77c0, a 47 px notch emulated)

The live HUD is the framed one (`src/ui/hud/HudFrame.jsx`, no top bar). Its
box is `.bt-hudart{top:var(--bt-hud-base);left:8px}` (`hudArt.css`), and with
no top bar `--bt-hud-base` is `calc(8px + env(safe-area-inset-top))`
(`game.css`, html[data-notopbar]). So:

- **upright** (390 x 844, top inset 47): the play column is the whole screen
  (0, 0); the frame stood at (8, 55): an 8 px strip of world on its left and
  the notch's whole strip plus 8 px (55 px) of world above it. The page is
  drawn under the status bar (`viewport-fit=cover`, `black-translucent`), so
  that strip is world, not the phone's black: the gap the owner sees.
- **sideways** (844 x 390, side insets 47): the play column itself starts at
  69 (black beside it, clear of the island); the frame stood 8 px inside it,
  at (77, 8).
- **a computer** (1280 x 800): the column starts at 27; the frame at (35, 8).

So: two 8 px margins everywhere, and upright the safe area's strip on top.

## What changed

- `html[data-hudflush="1"] .bt-hudframe{top:env(safe-area-inset-top,0px);left:0}`
  (`hudArt.css`): the frame on the play column's left edge and on the notch's
  edge. Sideways and on a computer that is the column's (the screen's) corner.
- **Its backing** (`::before`, behind the frame, no tap): the frame's own dark
  outline colour (#040D15), from the frame up to the screen's top across its
  width (the notch's strip, under the clock; no height without a notch), plus
  a 13 px square that fills the frame's round top-left corner, so no world
  shows above it or to its left.
- `HudFrame.jsx` writes html[data-hudflush="1"] while `hudFlushLive()`
  (`src/game/hudCorner.js`); `?hudflush=0` (this visit) writes nothing: the
  8 px back, no backing. Its row in the switch table.
- Nothing else moved: the status chips and the party chip under the HUD (and
  beside it sideways) keep their places, 8 px more air; the coach measures the
  HUD's box as before (the backing is a pseudo-element: not in the box); the
  minimap, the zone's name and TEST MODE are untouched. `?topbar=1` (the bar
  and v2.3.6923's HUD) is untouched.

## The judgment (flagged)

- **What I did**: the BACKGROUND runs into the corner (the backing fills the
  notch's strip), while what is read or tapped (the face, the numbers) stays
  under the notch's edge, out of the clock's and the island's way. The HUD
  has no flat background of its own (it is the owner's steel frame picture),
  so the backing is a plain strip in the frame's outline colour.
- **The other way**: the frame itself at the screen's very top, under the
  clock and the battery, the glass's round corner cutting a little off it.

## Checks

- `tools/guards/hud-corner.test.mjs` 11 (an ALLOW list over every stylesheet
  under src/: the rules that place the HUD's box are main's and the flush
  rule, exact values; the backing's rule; HudFrame's mark from the switch and
  no inline place). Planted red (12): the gap back by a margin, a safe-area
  pad, padding, a transform, sideways only; the flush rule gone; the backing
  taking taps or short of the top; the switch ignored three ways; the box
  placed inline.
- `tools/qa/mp/mp-hudframe.mjs`: upright (a 47 px notch emulated through
  Chromium's `Emulation.setSafeAreaInsetsOverride`), sideways and a computer:
  the frame on the column's left and the notch's edge, the backing's top and
  height; `?hudflush=0` the 8 px and no backing.
- The picture for the owner: `docs/shots/og-hudflush-before-after.png`.

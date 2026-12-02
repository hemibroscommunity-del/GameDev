# OG part 26: the HUD half as long, the face on top (v2.3.6946)

The owner, about 06:39 UTC 2026-12-02, on an upright iPhone, no picture:
"Shorten HUD resource bar and container areas by 50% lengthwise. Make
character portrait not get cut off by container as it currently is and
actually appear to lay in layer on top slightly (edges of hair can lay above
etc)".

## What changed

- **The bars half as long** (`src/game/topBar.js` `barsGroup({ short })`): the
  group's scale and room are found as before (v2.3.6934, part 14), then the
  bars are half of that length (whole half-pixels) and the steel plate ends
  with them, the same air after them.  Upright on a 390-wide iPhone: bars
  124.5 -> 62 px, the plate's run past the face 142 -> 79.5, the whole HUD
  242 -> 179.5 wide.  430-wide 144.5 -> 72; 360-wide 108.5 -> 54; sideways
  167.5 -> 83.5.  The face (100 x 78 on the 390), the bars' height (16) and
  the numbers' size (14.4 px) are kept.
- **A number too long for its bar** shows the current value alone
  (`barNumText`: the width is estimated from the digits, never measured; on
  the 390 "102/102" fits, "1200/1250" would read "1200").
- **The face on top** (`headBox`; HudFrame.jsx draws it after `face.png`):
  the portrait (a square headshot, see-through ground) is no longer an image
  inside the window, so the window no longer crops it.  It is 3 px wider than
  the window each side, its spare height above the window as the old
  `object-position: 50% 30%` put it (the face sits where it did), and its top
  rows lie over the frame's top rim (about 9 px of room there at scale 1).
  A polygon `clip-path` (a DOM picture: no Sprite mask) ends it on the
  window's bottom with the window's round corners, so the neck stays in the
  window; the window's navy stays behind it, in the window.  Never over the
  bars (it ends 9.5 px left of them).
- **The switch**: `?hudshort=0` gives v2.3.6934's long bars and the face in
  its window (switch table row; `src/game/switches.js`).
- No new picture; the Test panel's hold is on the HUD's box as before.

## Tests

- `tools/guards/hud-frame.test.mjs` section 9 (the half on three phones and
  sideways, the plate's end, the kept sizes, the number's fallback, the
  head's box on three scales, the draw order).
- `mp-hudframe`: upright, sideways and a computer: the bars half of main's at
  the same scale and room, each number inside its bar at 11 px or more, the
  portrait out of the window with its top above the window's.

## Flags

- The plate's run is not exactly half (142 -> 79.5): the BARS are exactly
  half, and the plate keeps its air after them.  Other option: halve the
  plate's run exactly (the bars then 53.5 on the 390, under half).
- The face keeps today's size on the upright phone.  Other option: let it grow
  back to the big HUD's 1.31 now that the bars need less room.
- Whatever stood against the bars' right end: nothing does (the minimap is
  placed on its own); the HUD's box is narrower, so the hold for the Test
  panel and the tap for Bro cover the smaller box.

# OG part 14: the HUD's bars out to the right, the name plate lower (v2.3.6934)

The owner, 2026-12-01, with a screenshot of the upright iPhone: "Move nameplate
down a bit more. Changed my mind on keeping resource bars inside the hud.
Connect them all to the right of it and give them more room by lengthening
them and making font larger and easier to read."

## What changed

- **The frame holds the face alone.** `public/ui/hud/face.png` (4 kB, 90
  colours) is cut by `tools/art/cut-hudface.mjs` from the owner's own frame
  (`frame.png`): its top half down to the window's middle and the same rows
  mirrored, so no slots and no empty well. The window keeps its size.
  Its numbers: `src/data/hudFaceArt.js` (generated).
- **The bars run out to the right** in a steel plate made of the same picture
  (a CSS 9-slice, `border-image`), its left end tucked under the face's frame
  so the two read as one piece of steel; the frame's right side reads as a
  divider. Each bar a dark trough with a silver rim like the old slots, its
  fill a transform, the numbers on it.
- **The room** (`src/game/topBar.js` `barsGroup`): from the HUD's left to the
  minimap's 8 px of air (kept sizes: `playVw`, `canvasCssW`, `wheelMiniBox`;
  nothing measured). Where that room is short (upright on a phone) the whole
  group is drawn a little smaller so the bars always get at least 140 px at
  its scale; with room to spare (sideways, a computer) the run stops at 200.
  Upright on a 390-wide iPhone: face 100 x 78, bars 124 px long (the slots
  were 104), numbers 14.4 px (were 11.8). On a 430-wide: bars 144, numbers 16.8.
- **The name plate under your feet** is a third of its own height lower
  (`ownPlateFx.js` `ownPlateFeetY`).
- **The switch**: `?barsout=0` puts the bars back inside the frame
  (v2.3.6930's HUD); `?topbar=1` still gives the old top bar and HUD.
- Loading: `face.png` is warmed on the loading screen instead of `frame.png`
  (`controlsPreload.js`); `?barsout=0` warms `frame.png` as before.

## Tests

- `tools/guards/hud-frame.test.mjs` section 8 (the layout rule on three phone
  widths, the picture, the switch, the draw order).
- `mp-hudframe` (upright, `?topbar=1`, sideways, computer: in view, clear of
  the minimap, three bars with their numbers).

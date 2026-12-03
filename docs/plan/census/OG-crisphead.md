# OG part 38: the HUD's portrait clean at its old size, and the admin hold for a real finger (v2.3.6959)

The owner, about 19:27 UTC 2026-12-02, on an iPhone: *"I lost the ability to bring the admin mode when top bar left.
Resizing of HUD isn't what I meant - keep the container the size it was but just size down the bro inside the
portrait a bit. Or even better maybe you keep everything the size it was (including the bro hair layered on top) but
process it to make the lines look cleaner. The only re[a]son I wanted it smaller is because it looked like low
definition quality of the bro portrait"*. Branch `claude/og-crisphead`, cut from main d370f232.

## 1. The portrait: its old size, drawn clean

- **The size.** v2.3.6957 (card OG part 36, `HEAD_SIZE.K` 0.85) is now `?headsize=1`; by default the face's frame,
  the head (its hair over the rim) and the HUD are the size before #2524 again (`src/game/topBar.js headSizeLive`:
  the switch's row `thrown: '=1'`, `on: 'off'`). The guard (`tools/guards/hud-frame.test.mjs` 10) holds the 0.85
  under `?headsize=1` and today's size by default.
- **Why it looked low-definition** (the cause, found in the code): the head was ONE picture, a 96 x 96 crop
  (`HEAD_CROP`) of the portrait's 256 px composite, in which the figure's art pixels land about 1.9 canvas px wide
  (the zoom 1.06 x 0.9 for the southwest view, PORTRAIT_FIT, the build: never a whole number) and are drawn with
  `imageSmoothingQuality 'high'`: every line of the pixel art a soft ramp. The HUD then shows that 96 px picture
  88.5 to 163 CSS px wide = 265 to 490 device px on a 3x iPhone, with no `image-rendering`, so the browser
  stretched it 2.8 to 5x, smoothly again. Two blurs.
- **The fix at the source** (`?crisphead=0` the old picture): the headshot is composed at 3x
  (`drawCharacterPortrait`'s `scale`, the login preview's since v2.3.1580) with every piece drawn NEAREST
  (`crisp`: the context's smoothing off, and `placeTrait`'s own switch obeys it), and the crop is 3x too: one
  288 x 288 picture whose art pixels are 5 or 6 device px with hard edges. The HUD draws it `image-rendering:
  pixelated` where it shows it at 0.9 x 288 device px or more (a 390 or 430 iPhone upright: 265 / 310 px), so
  the last small stretch keeps the edges; smaller (a computer at 1x or 2x) the browser's smooth shrink.
  - `src/game/crispHead.js` (new): `crispHeadOn()`, `CRISP_HEAD_SCALE` 3, `CRISP_HEAD_PX` 288; alone so the HUD
    reads them without importing the portrait's bake (char-hud 9d).
  - `src/rendering/characterPortrait.js`: `portraitDataUrl(opts, headshot, crispScale)`; the composite's `crisp`;
    the two 768 px canvases let go (width 0) before it returns; `window.__btCrispHead()` (made, px, the URL's
    length, the crop and PNG's ms, kept in `_portraitStats`).
  - `src/ui/mobile/BottomDashboard.jsx`: asks for the crisp head (`crispHeadOn() ? 3 : 1`).
  - `src/ui/hud/HudFrame.jsx` + `hudArt.css`: `.bt-hudframe__head--crisp`, `data-hudframe-crisp`; the device
    pixel ratio is a kept number (`window.devicePixelRatio`), nothing measured.
- **LIT 8** lights the 3x composite on its own grid (`_artPx` from the same transform: 5.38 px at 3x), so the bands
  sit on the nearest-drawn pixels. Seen on this box: `artPx 5.381`, the 768 px figure.
- **Memory**: one picture, 288 x 288 = 0.33 MB decoded (was 96 x 96 = 0.04 MB), its data URL about 24 KB (was
  about 12.5 KB). Transient while it is made: two 768 x 768 canvases (2.4 MB each), let go before the URL returns.
- **The page's thread**: the crop and the PNG are one synchronous piece: 2.3 ms on this box. The lit step's
  `getImageData` of the 768 px figure is one piece (10-14 ms on this box, at the login screen; LIT 8's, already
  run for the Bro window's 3x figure); it runs only when your look changes.

## 2. The admin hold on an iPhone

The door was unchanged since v2.3.6930 (a 1.2 s hold on the HUD, `src/ui/hud/devDoor.js`), and its phone test
fired pointer events straight at the element: it never met a finger. What a finger on iOS Safari meets, and what
changed:

- a finger drifts: `pointerleave` (a few px past the frame's edge) ended the hold. Now a finger's hold ends only
  when it lifts (`pointerup`, `touchend`) or moves more than 14 px (`pointermove`, `touchmove`); a mouse's as before.
- iOS may claim a long press for its own gesture and send `pointercancel` while the finger is still down: that
  ended the hold. Now ignored for a finger (the touch's own `touchend` says when it lifts); `touchcancel` ends it.
- the HUD claims the touch: `touch-action: none` (said on purpose in hudArt.css: a pan or zoom on it would cancel
  the hold), `-webkit-user-select: none`, `-webkit-touch-callout: none`, no tap highlight. A tap still clicks: Bro.
- the same handlers on the zone title's door off the Wheel (`NoTopBar.jsx`).
- `mp-hudframe` now holds with a REAL touch (CDP `Input.dispatchTouchEvent`: hit-tested where the finger is,
  drifting 8 px), and checks that the face is the door under the finger.

**No real iPhone tested it** (the box has none).

## Checked

- `node tools/guards/hud-frame.test.mjs`, `char-hud`, `switches`, `switches-thrown`, `state-ledger`: green.
- `node tools/dev/precheck.mjs`: see the PR.
- The phone tests (`hudframe`, `playable`, `memory-budget`, `litportrait`) could NOT enter the world on this box,
  on unchanged main too (stuck at the login's world load, `z: town`): they are left to the PR's CI.
- The picture: `docs/shots/og-crisphead-before-after.webp` (390 and 430 wide at 3x: before = main today, the 0.85
  and the soft 96 px; after = the full size and the crisp 288 px), drawn from the real built game's portraits
  (`?crisphead=0` and the default) in the HUD's frame at headBox's sizes.

## Left

- A real iPhone's word on the hold. If it still fails, a second door (FLAG in the READY): a "Test panel" tile in
  More, shown only on the owner's characters.

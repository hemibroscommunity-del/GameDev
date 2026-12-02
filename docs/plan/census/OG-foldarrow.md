# OG part 29: the owner's arrow on the dashboard's fold button (v2.3.6949)

The owner, about 11:00 UTC 2026-12-02: "Use arrow in place of "open" button on
dashboard. Flip it to face down for "close" in place of that button".

## What a phone shows today (read on main 1c0c77c0)

- The game's default look is the FORMER frame (`ui2` off since v2.3.6920), so
  upright, sideways (the one band) and on a computer the fold is `BandClose`
  (`src/ui/mobile/dash/BandGrip.jsx`): the chip at the band's row's left,
  OPEN folded, CLOSE open. That is the button the owner sees: replaced.
- `?ui2=1` (the new frame): folded is Gear / Menu (or the menus3 dock), open
  is the kit header's Close among Back and Menu. Not the OPEN button: left.
- `?oneband=0` (the old side column) has its own chip
  (`BottomDashboard.jsx` `data-land-fold`): left.
- `BandGrip` (`?bandgrip=1`): left.

## What changed

- `public/ui/dashboard/fold-arrow.png`: 144 x 144, 128 colours, 10 kB, cut
  from `docs/design/owner-2026-12-02-controller-tray/arrow-up.png` by
  `tools/art/cut-foldarrow.mjs`. ONE file: CLOSE is it turned by
  `scaleY(-1)` on the img.
- `dash/foldArrowSwitch.js`: `foldArrowOn()` (`?foldarrow=0` the words),
  `foldArrowTurn(min)`, `FOLD_ARROW_URL`.
- `BandClose`: the picture in the chip's own box (56 x 44 at 390; 48 wide
  under 375), a square of the shorter side, centred; no chisel frame round it
  (the picture has its own rim); `data-fold-arrow="up|down"`; hooks and
  aria-label as before.
- `game.css`: the press, a 1 px dip, 0.92 scale and 0.78 brightness, 90 ms.
- `controlsPreload.js`: warmed behind the switch.
- Tests: `tools/guards/band-grip.test.mjs` §7 and plants G7-G9;
  `mp-bandgrip` step 5 (arrow, `?foldarrow=0`; 8 of 8 on this box);
  `mp-brocard` / `mp-bandshots` read the arrow's direction as its word.
- The owner's picture: `docs/shots/og-foldarrow-390.webp` (folded, up |
  open, down).

## Left, for the owner

- The guide arrow's words "Tap CLOSE to see more of the world"
  (`src/ui/guideArrow.js`, pinned by `server/test/desk-teach.test.mjs`) still
  say CLOSE while the button is an arrow.
- The aria-labels stay the chip's ("Expand dashboard" / "Minimize dashboard" /
  "Close"), not the brief's "Open" / "Close".

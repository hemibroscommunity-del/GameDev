card: PIN
branch: claude/pin-map-header
prs: 7400 (the header and the rail): working
state: working

## Done

- 7400: `src/game/mapPinBar.js` (no imports; suite `server/test/map-pin-bar.test.mjs`): the world map's pin
  changes in its header on every device ("Remove blue" / "Remove red", a dot and the word, each its own
  spoken label); replacing, the header's chips become Blue, Red and Cancel and its second line
  "Replace which pin?"; zoom and back-to-you alone on the right edge (46 px rail). Beside the title on a
  wide header (sideways frame widened to 452 px, a tablet, a computer), a row under it on an upright
  phone. On a computer the choice takes the focus and gives it back to the map; Esc presses Cancel.
  `?pinbar=0` the old chips on the map and the replace card. Phone test `mp-mappinbar` (upright,
  sideways, computer).

- Tested on the test box: `mp-mappinbar` 21 assertions, 21 PASS (upright 390 x 844: header row, map
  310 x 201; sideways 844 x 390: frame 452 x 234, map 450 x 173, header one row; computer 1440 x 900:
  Esc and Enter, focus into the choice and back to the map); 0 overlaps of a pin action with a zoom
  control anywhere. Pictures `tools/qa/mp/out/mappinbar-*.png` (not committed).

## Next

- The draft PR, then the audit's findings.

## Found

- (none yet)

## Needs

- Nothing from another lane: `PinCards.jsx` and `BroTown.jsx` are untouched (the header no longer
  mounts `PinReplaceCard` while `?pinbar` is on; it stays exported for `?pinbar=0`).

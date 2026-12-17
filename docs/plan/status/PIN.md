card: PIN
branch: claude/pin-map-header
prs: #2675 (7400)
state: working

## Done

- 7400: `src/game/mapPinBar.js` (no imports; suite `server/test/map-pin-bar.test.mjs`): the world map's pin
  changes in its header on every device ("Remove blue" / "Remove red", a dot and the word, each its own
  spoken label); replacing, Blue, Red and Cancel take their place ("Replace which pin?" asks); zoom and
  back-to-you alone on the right edge (46 px rail). Beside the title on a tablet or a computer, a row under
  it upright, in the title's place sideways. On a computer the choice takes the focus and gives it back to
  the map; Esc presses Cancel. `?pinbar=0` the old chips on the map and the replace card.
- 7400, the audit's fixes (second commit; lane PIN took the PR over): upright the row is kept whenever pins
  are on ("Tap the map to drop a pin" in it): the first drop leaves the map 310 x 201 (it shrank from 251)
  and lands under the finger (0 px; mp-mappin's "phone 2" green); a removal within 450 ms of the header's
  change, by the presses' own times, is ignored (`settled`: a double tap on Red removed the blue pin); on a
  computer 30 px between the chips and the ✕ (its "Esc" cap is 25 px; `capGap`); sideways the frame its
  old width (315 x 234 at 844 x 390, 299 x 222 at 667 x 375: the owner's smaller map, v2.3.7101), the
  buttons short in the title's place ("Remove" the label where it fits); the rail's gap narrows on a short
  map (`railGap`). `mp-mappinbar` adds a first drop, a timed double tap, the cap's room and 667 x 375;
  `mp-mappin`'s step-4 spot follows the map's height (90 px below the middle was its bottom edge).

## Next

- The gatekeeper's list.

## Found

- (none yet)

## Needs

- Nothing from another lane: `PinCards.jsx` and `BroTown.jsx` are untouched (the header no longer
  mounts `PinReplaceCard` while `?pinbar` is on; it stays exported for `?pinbar=0`).

# OG part 39: the left stick's ghost, and the minimap (v2.3.6927, v2.3.7100)

The owner, 23:03 UTC 2026-12-02, whole: *"Another thing to fix the left joystick makes a weird effect after using
it then pausing there's an overlay of some kind. Get rid of that effect. Also after rejoining the game the minimap
is in expanded mode for some reason. Reduce the size of the expanded minimap frame so it's less disorienting. Also
see if you can improve the quest indicator lines on the minimap (they often appear stretched or unnatural on the
minimap canvas"*

## Job 1 (v2.3.6927, `claude/og-stickoverlay`): the left stick's overlay

### Reproduced (main 5b648998, `mp-stickoverlay`, the Wheel's BroTown, 390 x 844 touch, real CDP touches)

The stick photographed at rest, walking (a half push), sprinting (a full push: the rim sprints), then the thumb
PAUSED (held still at the centre) at 0.2, 0.5, 1, 2, 5 s, then LIFTED at the same moments, then a walk alone.

Two things show over the stick after use:

1. **The ghost (the fix).** The controller draws a RESTING stick always (`PadHousings`, the owner's UP picture).
   TouchControls draws a second, MOVING stick over it while a thumb walks: since v2.3.6941 (card OG part 21, the
   same day) the owner's PRESSED picture. It kept two habits from when it was the only stick: painted 2 s after
   every lift (`JOY_FADE_MS`, v2.3.2260) and at half strength at rest (the opacity ladder's .5; .92 under a
   thumb). So for 2 s after every lift the pressed picture sat at HALF strength on the resting one: two sticks a
   few px apart, the arrows and the rings doubled (`docs/shots/og-stick-before.webp`, at 0.2 s; still there
   1 s after a plain walk). Under a thumb held still, the .92 let the resting arrows show through faintly
   (`og-stick-before.webp`). It happens after EVERY use, sprint or not: the likelier reading.
2. **The sprint pool's ring** (`SprintArc`, v2.3.7022, the owner's own ask that morning: "Go on both"): after a
   sprint it stays round the stick about 7 s while the pool refills (cyan), red while spent
   (the scenario's own pictures, `tools/qa/mp/out/stickov-*-3-paused-*.png`). Only after a sprint. KEPT: it is the only place the sprint pool is read
   on a phone (no HUD bar: the owner's "no fourth HUD bar"); without it the pool shows only as the sprint being
   refused ("Not enough energy!").

### Built

In the controller (`padLive()`), `?stickclean=0` off:

- the moving stick is shown only while a thumb is on it (and the weapon preview's moment): no 2-s tail, no
  controls-tour hold (the resting stick is drawn anyway; the tour measures the box, which keeps its rect);
- at FULL strength (1, not .92 / .5), so the resting picture never shows through;
- no fade either way (the box's .22 s opacity transition dropped inline; the band's `bottom` ride kept), since a
  fade is the same half-and-half for .22 s.

Off the controller (`?padskin=0`, a computer) nothing changes: there the moving stick is the only stick and the
2-s tail is the owner's rule (v2.3.2260).

`src/game/stickShow.js` (`stickCleanOn`, `leftStickShown`, `leftStickOpacity`); `padSpot.js stickCleanLive`;
BroTown's resolver (`_lOn`) and both opacity stamps; TouchControls (the box's transition, the base's resting
opacity). Suite `server/test/stick-show.test.mjs`; phone test `tools/qa/mp/mp-stickoverlay.mjs`.

### The owner's word

The owner, 23:12 UTC 2026-12-02, with two cropped pictures (branch `claude/og-stickblur-carrier`,
`docs/design/owner-2026-12-02-stick-blur/`): *"No it's double blur effect I want removed. See cropped attached
images it's the second one I don't like"*. Their second picture is this ghost (the stick drawn twice, the copy a
few px up and left and a little bigger, half see-through), and it shows the sprint ring too, which is NOT the
complaint: the ring stays.

### Played after (`mp-stickoverlay`, upright 390 x 844 and sideways 844 x 390)

Sprint, then the thumb held still: the moving stick at full strength at 0.2, 0.5, 1, 2 and 5 s; lifted: gone at
every one of those moments; a walk alone, the same; `?stickclean=0`: the ghost back (box shown, base .5, at 0.2
and 0.5 s). `docs/shots/og-stick-after.webp`. Under a thumb the stick is the owner's PRESSED picture (v2.3.6941,
card OG part 21), one crisp stick; at rest it is their UP picture, as in their first picture.

Note for the test box: sideways the page can take over 2 minutes to load untouched, and the page's idle logout
(`IDLE_LOGOUT_MS`) then logs the bro out ("You were away"); the scenario counts as input every 5 s.

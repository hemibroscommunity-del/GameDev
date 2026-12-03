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

## Job 2 (v2.3.7100, `claude/og-minimap`): the minimap

### (a) "after rejoining the game the minimap is in expanded mode"

The only "expanded" state is the world map (WorldMapOverlay `WorldMap`, the minimap's tap; its `open` is a
`useState(false)`, saved nowhere). The small minimap never changes size on a phone: 132 px, k 1, before and after
every rejoin played (`mp-minirejoin`, upright, the owner's menus on: back from the background, the socket dropped
and back, "You were away" then "I'm back", the phone turned and back; a reload hung on this box under the new
menus, but played earlier without them: shut). Not reproduced by itself: the map never opened on any rejoin.

It DID open in one way: after "You were away, so your character logged out." the page takes ANY touch as "I'm
back" (wsClient's come-back, armed on pointerdown/touchstart/click, capture) and the same touch goes on to what
is under it: a touch on the minimap's corner opened the full-screen map as the world came back
(`tools/qa/mp/out/minirejoin-upright-3b-tapback.png`). A tap landing as a loading screen lifts is the same kind
(TRAPS §247). The mend (no switch: a fault): the minimap's open button takes a press only once the world has been
up (in the Wheel, connected, not loading) for 0.8 s (`game/mapFrame.js` `worldUpSince`, `miniPressOk`); a key's
click (M) is never held back. FLAG: the likelier reading, not proven to be the owner's moment; a picture of it
would settle it.

### (b) "Reduce the size of the expanded minimap frame"

On a phone the world map is a FRAME in the middle of the play area (between the top bar and the band, the band's
height from game.css's --dash-h, the column's kept sizes: no layout read): its height 80 % of the area's, never
more than 80 % of the column's width (upright a 312 px square on a 390 phone), sideways 1.35 x as wide; the game
dimmed round it; a tap outside closes it (a drag of the map ending outside does not); ✕ and Esc as before. In the
frame the key folds to a "Key" chip (it covered half the small map) and the "Tap the map to drop a pin" hint is
not drawn. A computer: the whole window, as before. `?mapframe=0`: the whole screen on a phone too.

### (c) "the quest indicator lines ... stretched or unnatural"

Photographed (`mp-questlines`): the minimap's road is Pixi vector in a square box scaled evenly: nothing stretched
there (its canvas and the world map's both draw at their own size x the device's: q3). What read wrong was on the
world map: its quest line (and a pin's) dashed [9, 6] at 3 px with ROUND ends, and a round end adds half the width
to each end of every dash: 12 px of gold, 3 px of gap, a stretched chain of pills over the dark rope; the line also
began under your own mark and ended in the star's middle. Now the round ends are paid for out of the dash
(`roundDash`: 9 of gold and 6 of gap show), and the quest line leaves 8 px clear of you and stops 10 px short of
the star (`questLineEnds`). FLAG: if the owner meant the SMALL minimap's gold road (solid, from just off your
chevron to the star, held at the box's edge when the star is off it), it is unchanged: a picture would say what
looks stretched there.

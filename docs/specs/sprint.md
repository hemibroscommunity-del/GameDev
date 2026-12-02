# Sprint (v2.3.3006)

> Owner, 2026-10-03: *"Also adding a sprint button by the left joystick that
> drains down stamina but makes you run about 33% faster until it drains out.
> Maybe just to the right of the left joystick"*.

## What the player sees

> **v2.3.7021 (card SPR part 2, tag 7021): SETTINGS' SPRINT, THREE WAYS TO
> ASK.** The owner, 2026-12-02, upright on an iPhone: *"Also I don't like the
> automatic sprint but I also don't love a sprint button. The distance from
> joystick can't work well due to limits on mobile. What are the next best
> options?"*; offered tap-then-push, a flick or a roll into a run: *"Maybe a
> dedicated sprint resource pool could work ? Automatic running that way
> wouldn't be terrible but I'd like other convenient options too"*; offered a
> Sprint choice in Settings: *"Go on both"* (the pool is SPR part 1).
> - **The row**: Settings, under the Landscape menu side (the new menus: the
>   Screen rail), three chips, the chosen one's line of help under them, kept
>   on the phone (`src/game/sprintChoice.js`, localStorage `bt_sprint`; the
>   default stored as nothing). Not drawn on a computer (Shift held).
>   - **Full push** (the default): v2.3.6647 below, unchanged.
>   - **Tap, then push**: a tap on the left stick (the swap's own tap: under
>     10 px and 200 ms), then a new touch landing within **250 ms** of the
>     tap lifting and **50 px** of it, pushed past where the walk starts (the
>     usual stick's 12 px dead zone; the two buttons' turn border) within
>     **350 ms** of landing: a sprint for as long as it is held. Eased back
>     under 0.8 of that line (about 10 px: the centre) or lifted, it ends;
>     pushed out again in the same touch it runs again. A plain push never
>     sprints, however far. The times and travel are ONE table,
>     `stickZones.js TAP_PUSH`; the start and stop are the rim's own
>     (`rimSprint`, how `'rim'`, the refusal's words once each time the bar
>     empties).
>   - **Button**: the round Sprint button by the stick, as `?rimsprint=0`
>     gave; the stick sprints nothing.
> - **The clash with the weapon swap** (two taps within 220 ms and 50 px):
>   the second touch is a swap if it lifts as a tap (it never reaches 12 px,
>   so never sprints), a sprint if it is held and pushed (it leaves 10 px, so
>   it is never read as a tap). In Tap, then push the first tap's weapon
>   preview in the disc is not drawn (`weaponPreviewOn`): it would flash a
>   swap the push then does not make. The swap itself is unchanged.
> - **The address wins for its visit, storing nothing**: `?sprint=push|tap|
>   button`, else `?rimsprint=0` (Button), else the phone's choice.
>   `?fullpush=0` stays Full push's own sub-switch (yesterday's 1.25 line).
> - Only how the phone ASKS changed: the move's sprint field is a request
>   and the worker bills it. The controls tour says "Tap it, then push at once
>   to sprint." in this choice. The Sprint button redraws the moment the
>   choice changes (its poll keys on it).
> - Tests: `stick-zones.test` 13, `menus3-settings` 3d, `mp-sprintchoice`.

> **v2.3.6647 (card PAD part 12, tag 6647): a FULL PUSH sprints, and is
> reachable from anywhere.** The owner, 2026-11-27, upright on an iPhone:
> *"the sprint action isn't working correctly because you can't move a big
> enough distance off screen (in the southwest corner where the joystick is)
> when moving west or area too close to the edge of the screen. Maybe just
> make sprint the default behavior when moving until you run out of energy
> unless you have better idea"*. The 1.25 line below lay about 52 px from
> where the thumb landed on a 430 px phone, and the disc is drawn about
> 55 px from the left edge and 57 px over the band: going west or south the
> thumb ran out of glass first. The orchestrator's reading, approved by the
> owner for the night (*"I Approve your recommendations"*):
> - **A full push sprints**: the thumb at the stick's **reach** (share
>   **1.0**) starts it; eased back under **0.8** of the reach, or lifted, it
>   stops. A part push walks and spends nothing. So walking with the stick
>   held over is sprinting until the energy runs out (the owner's idea), and
>   easing off a little saves it (the player keeps the choice).
> - **The reach**, in the thumb's direction, is the smaller of the disc's
>   drawn radius and the room from where the thumb landed to the play area's
>   edge less **16 px** (the band's top is an edge going south), never under
>   **18 px**: from any landing point, any way, the full push is on the glass
>   (within 34 px of an edge the 18 px floor wins over the 16 px margin: a
>   thumb landing 20 px from the left edge sprints west 2 px from it). The
>   landing point never moves, so a still thumb moves nothing; where the
>   reach is shorter than the stick's travel the walk is full at the reach
>   and the knob drawn at its stop.
> - **Out of energy** the run ends and the bro walks on, the stick still
>   held over; it sprints again only once the thumb eases back and pushes
>   again with the worker's minimum back (no flicker while the bar trickles).
>   "Not enough energy!" comes **once each time the bar empties** (a sprint
>   that starts clears it), never at every push.
> - The two-button trial (`?manual=5`) takes the same rule; a computer is
>   untouched (Shift). **`?fullpush=0`** gives one phone yesterday's rule
>   back whole (the paragraph below: 1.25 and 1.05 of the drawn radius from
>   the landing point, the words at every push); `?rimsprint=0` still gives
>   the Sprint button back.
> - The rule is `src/game/stickZones.js` (`stickFrom`, `stickRoom`,
>   `stickReach`, `rimPast`, `rimSprint`); `src/ui/BroTown.jsx` keeps the
>   landing box at touchstart (the window's kept `winVw`, `winVh` and the band's own
>   `--sheet-h` stamp: no layout read). Tests: `stick-zones.test` 12 (10 and
>   11 now run under `?fullpush=0`), `mp-rimsprint`.
>
> **v2.3.6644 (card PAD part 9): on a touch screen the Sprint button is
> gone; the left stick pushed past its edge sprints.** The owner, 2026-11-26,
> shown the controller (the button floated over its right side: their
> drawing has no socket for it), asked *"Where do you think sprint should
> go"*; told "no button; push the stick to its edge", as the two-button trial
> already played (v2.3.6545): *"Yeah do that and remove sprint button"*.
> - In the usual controls as in the trial: the thumb out past **1.25** of the
>   disc's drawn radius sprints; back inside **1.05**, or lifted, it stops. A
>   hold, like Shift. At the edge itself (up to 1.25) the bro walks at full
>   speed and spends nothing. Every end below still ends it, and after an end
>   or a refusal it starts again only once the thumb has come back in and gone
>   out again. Too tired: "Not enough energy!" and the denied tick, once a
>   push. The rules are `src/game/stickZones.js` (`rimSprint`, the gate
>   `rimSprintLive`: a touch screen's main pointer and the switch); the usual
>   stick feeds it through `stickAnalog`, handed the disc's drawn radius (the
>   usual stick's walk is full 20 px inside the rim and its knob is drawn no
>   further, but the thumb itself is never clamped). The stamina, the speed,
>   the move's `sp` and the worker's bill are unchanged.
> - The button's stamina rim went with it, and no new meter was built: the
>   energy shows as the five blocks under the bro while it is spent (both ways
>   up, the dashboard open or folded; on the test box), and the dashboard's
>   EN bar is not on screen while it rests on its Gear page or is folded.
>   Sideways the open dashboard hides the controls, so there is no stick to
>   sprint with until it is folded. The tour's move step says "Drag the left
>   joystick to move. Push it past its edge to sprint."
> - A computer, and a touch screen whose main pointer is a mouse, keep the
>   button and Shift as before. **`?rimsprint=0`** gives the button back and
>   the edge does nothing, in both control modes.
> - Tests: `server/test/stick-zones.test.mjs` 11 (the gate and the usual
>   stick), `mp-rimsprint` (a phone, both ways up); `mp-sprint`,
>   `shot-thumbbtn` and `mp-oneband` measure the button with `?rimsprint=0`.
>
> What follows is the button as it was, and still is with `?rimsprint=0`.

- **On a phone:** a round button with the winged boot (the game's own "move
  speed" picture), just right of the movement stick and level with its middle.
  - Tap it and it lights up. While you move, you run **1.33 times** your walk.
  - **The button's rim is your stamina**: lit round the edge for what is
    left, dark for what is spent, so you can watch it run down.
  - **v2.3.3920** (the design review the owner adopted: "When sprinting is
    active, give its border a strong glow and perhaps a circular energy
    indicator. When stamina is depleted, show an unmistakable exhausted
    state"): the stamina is a clear 3 px gold arc just outside the button,
    emptying clockwise from the top; switched on, a strong gold glow ring
    breathes slowly round it; tired (too little stamina to start), the face
    goes grey, the boot dims and the arc's track turns red and empty. The
    button carries `data-sprint-state` (`on`, `off`, `tired`).
  - Tap it again to stop.
  - It works with a thumb already on the stick: tap it with the other hand
    and keep running.
- **On a keyboard:** hold **Shift**. You sprint while it is held, and the
  keyboard hints list it as "Shift Sprint".
- **It costs stamina:** **11 a second**, but only while you are actually
  moving. Standing with it switched on costs nothing.
  - A full bar of 100 lasts about 9 seconds.
  - Stamina does not refill while you sprint, as with a raised shield.
  - Once you stop, it refills at the usual rate, about 10 seconds for a full
    bar.
- **It ends on its own when:**
  - your stamina runs out (the owner's "until it drains out");
  - you stand still for 0.7 s. Before your first step you get 2 s, because the
    thumb that tapped the button has to get back to the stick;
  - you raise the shield, attack, go into the water, die or change zone.
- **Starting a sprint needs 5 stamina.** One already running carries on to
  zero.
  - Below 5 the button fades.
  - A tap then shakes the button and shows **"Not enough energy!"** over your
    head. These are the abilities' own words.
- **The legs keep up:** the run animation plays 1.33 times quicker.
  (v2.3.4077: every loop follows the ground's speed now, the sprint's
  included; `docs/specs/leg-sync.md`.)
- **The button is hidden** while you swim (like the special and shield
  buttons), while you are dead, and against a server that cannot settle a
  sprint.

## Where the button is

`sprintAnchor` in `src/ui/panels/ShieldButton.jsx`, the file that holds every
touch control's place:

| | upright | sideways |
|---|---|---|
| size | 48 px | 54 px |
| left edge | 105 px (the stick's right edge + 10) | 124 px |
| right edge | 153 px | 178 px |
| height | level with the stick's centre | the same |

- That patch beside the stick was empty. Element Burst is *above* the stick.
  The weapon button and the notification bell are in the band *below* it.
- The button stays inside the movement half of the screen, even on a 320 px
  phone, so it never reaches toward the attack controls.
- It sits on the movement half's touch layer, so **it swallows its own
  touches**. It switches on a real tap: lifted within 14 px and 600 ms of
  where it was pressed. A thumb landing on it while starting a walk does not
  switch the sprint, and a tap on it never rolls or walks. The weapon button
  works the same way.
- It is drawn by `TouchControls` (the stick's own component), not in
  BroTown's list of buttons.

## How it works

**The stamina is the server's.**

- The client marks each move it sends while sprinting with **`sp: 1`**
  (`networking/wsClient.js`). There is no new message type.
- For a marked move, the server (`server/src/sprint.js`):
  - checks the player may sprint: not switched off, alive, not blocking, the
    guard not broken, and 5+ stamina, or already sprinting with any left;
  - widens the anti-teleport bound by 1.33 for that move
    (`server/src/movement.js`);
  - bills 11 a second for the time since the **previous move**, when that
    move was a paid sprint step too, so the player ran through the gap. At
    most 1 s is billed for one step, and only if the move actually moved the
    player. Whole points come off; the fraction carries over;
  - treats any other move as the end of a run: the client's "stopped" move
    when you stop, its keep-alive while you stand, a walk. So the first step
    after it bills nothing, and standing still is never billed.

    An earlier version called any gap over 0.4 s a pause and billed nothing.
    On a phone drawing a few frames a second, whose moves arrive ~400 ms
    apart, that sprinted for free. `mp-sprint`'s test machine is such a
    machine and caught it;
  - holds off the stamina refill for 1 s after the last sprint step. Both
    refills are held: the combat one and the hub's top-off.
- At zero the next marked move is an ordinary one.
  - For 1.5 s after the last paid step the bound stays wide. The client
    running a moment past the server's zero is never snapped back.
  - After that, a client that kept running fast would be judged at walking
    speed.
- **A forged `sp: 1`** buys only the sprint it pays for: the stamina is spent
  on the server and the 1.33 is a constant. **An old client** never sends it,
  and walks.

**The client** (`src/game/sprint.js`, no imports so node can test it):

- decides when a sprint starts and ends, once a frame before the walk
  (`BroTown.jsx`);
- multiplies the walk by 1.33 while you are moving;
- **predicts** the drain between the server's updates, so the bar moves
  smoothly and the sprint stops on time. The server's own number overwrites
  the prediction each time it arrives;
- holds off its own local refill (town) the same way the server does.

**Release order is safe either way round** (handoff rule 19):

- The server advertises `caps.sprint` (`join.js`). The client shows the button
  and marks moves only when it sees that.
- An old server would judge the faster moves at walking speed and snap every
  sprint back, which is why the client waits for the cap.

**Kill switch:** `sprint: false` in liveflags.

- The server stops advertising the cap and stops every sprint step.
- A tab that joined earlier gets ordinary bounds, and its sprint ends at the
  next zero.

**Nothing is saved.** The sprint lives in underscore fields on the server's
player state (handoff rule 1).

## The numbers

Each pair is checked by `server/test/mirror-audit.test.mjs`:

| | server `SPRINT` | client |
|---|---|---|
| speed | `MULT` 1.33 | `SPRINT_MULT` |
| drain | `DRAIN_PER_S` 11 | `SPRINT_DRAIN_PER_S` |
| least to start | `MIN_START` 5 | `SPRINT_MIN_START` |
| refill held | `REGEN_PAUSE_MS` 1000 | `REGEN_PAUSE_MS` |

These are the server's alone:

- `GRACE_MS` 1500: the wide bound after the last paid step;
- `STEP_MAX_MS` 1000: the most one step is billed for.

These are the client's alone:

- `IDLE_STOP_MS` 700: standing still this long ends a tapped sprint;
- `START_WAIT_MS` 2000: a tapped sprint waits this long for its first step.

## Small fixes that came with it

- **Holding Shift could leave you walking.** A letter key changes case while
  Shift is held, so pressing W, then Shift, then letting go of W sent the
  release as 'W' and left 'w' held. You walked on with no key down. A letter's
  release now clears both cases (`game/desktopControls.js`).
- **Keys held when the window loses focus** (alt-tab) are let go. Their
  release never arrives.
- **The run animation no longer jumps a frame** when its speed changes:
  starting or ending a sprint, raising the shield, or turning to a direction
  with a longer loop. The loop carries on from where it was
  (`entityRenderer._updatePlayer`).
- **The QA scenarios' keep-alive key** is now Control rather than Shift.
- **QA tools:**
  - the admin player view shows stamina;
  - `dev/vitals` takes a `stamina` level to test against.

## Tests

- **`server/test/sprint.test.mjs`** (47 checks):
  - the cap and its kill switch;
  - the bound: a sprinting step is refused when walking, and accepted as a
    sprint step, by 1.33 and no more;
  - the bill: 11 a second, at a phone's pace and at a slow phone's (moves
    450 ms apart); nothing for standing still, for the run after a stop, or
    for an unmarked walk; at most 1 s for one step;
  - empty: stops at zero, the 1.5 s grace, then the walking bound;
  - who may sprint: 5 to start, one under way runs to zero, not while
    blocking, broken-guarded or dying;
  - the refill held, the hub's too, and back after 1 s;
  - the kill switch;
  - only `sp === 1` counts, and nothing new is sent;
  - **the client's rules**: the refusals, the speed, the predicted drain, the
    2 s and 0.7 s waits, everything that ends a sprint, running dry, and Shift
    (held, let go, tired, never ending a tapped sprint).
- **`server/test/mirror-audit.test.mjs`**: the four pairs above.
- **`tools/qa/mp/mp-sprint.mjs`** (33 checks), on a phone-sized touch page
  against a real worker:
  - the button's place, upright and sideways, on no other control, the word
    SPRINT inside its rim;
  - a tap is only a tap;
  - 1.33x over the same ground, with the legs keeping up;
  - **the phone's way**: a thumb holding the stick (the disc drawn), a second
    finger's tap turns it on, 1.33x the stick's walk, no roll;
  - the server takes every sprinting move it gets as a paid step, billed 11 a
    second for the time between them, the bar shows the server's number, and
    every move is accepted.
    - The test machine draws only ~8 frames a second and its client drops
      every other move. So the browser test checks the billing rule against
      the moves the server actually got, and the rate itself is the sprint
      suite's;
  - standing still ends it;
  - running dry ends it, fades the button, and refuses a tap;
  - Shift;
  - an attack ends it;
  - no page errors.

  Pictures are in `tools/qa/mp/out/sprint-*.png`.

## Seen and heard (v2.3.3015)

> Offered next: *"Sprint polish: other players' legs at sprint pace, a dust
> puff, a sprint sound"*. The owner: *"Yes continue working on those items"*.

### What the player sees and hears

- **Other players' legs keep up.** When someone near you sprints, their run
  animation plays 1.33 times quicker, as your own does. When they walk again,
  it slows back down. The stride carries on from where it was, so their legs
  never jump a frame at the change.
- **Dust at the feet.** Every footfall of a sprint kicks up a small puff
  thrown back against the run:
  - **yours** in the colour of the ground under your boots: white on snow,
    pale blue on ice, tan on sand, green and brown on grass, grey on gravel
    and stone, brown on mud, dirt and wood (`SPRINT_DUST` in
    `game/sprint.js`, by the footstep sound's ground). Away from the Wheel,
    the dirt's;
  - **another player's** in the dirt's colour. Only your own client knows
    the ground under your own boots.
- **A push-off.** A sprint's first stride plays a short rush of air and a
  bigger puff (7 motes against a footfall's 4). The sound is the special
  attack's swipe, slowed a touch and quieter, under the footsteps that follow
  (`BT_AUDIO.sprintPush`). It is a recording already in the game.

### How the others know

- **The server says who sprints.** The tick's player carries **`spr: 1`**
  while the server paid that player a sprint step in the last 600 ms
  (`SPRINT.WIRE_MS`, `_sprintWire` in `server/src/sprint.js`).
  - It is never the client's own word. A marked move the server did not pay
    for (no stamina, sprint switched off) says nothing.
  - 600 ms covers a slow phone's moves, which can arrive ~400 ms apart. Without
    that margin, a peer's legs would flick between paces at every gap.
  - **Walking, the key is absent**, so a walking player's data is byte for
    byte what it was. A client reads "absent" as walking, which is also what
    an old server's data means. No caps flag is needed in either deploy order:
    an old client ignores the key, and a new client against an old server
    sees everyone walk, as before.
- **`spr`, not `sp`.** The move message's sprint mark is `sp: 1`
  (v2.3.3006). But in a player's DATA, `sp` is the **shirt pattern**: on
  `join`, the `track` relay and `state_sync`'s players. A peer update read
  through `peerCosmetics.js` would take a 1 for a pattern. So the tick uses
  its own key.
- The client keeps it as `other._sp` (`wsClient.js`). The renderer plays that
  peer's jog loop `SPRINT_MULT` quicker (`_updateOtherPlayers`).

### A footfall stepped over still counts

- Footsteps (and now the dust) fire on each direction's **foot-plant
  frames**. Until now they fired only when the drawn frame **landed** on
  one.
  - At 60 frames a second that is every plant, because the jog moves at most
    one frame a draw.
  - A page drawing a few frames a second steps over most of them. The test
    machine draws ~4, and the runner's own dust counted **0**.
  - A busy phone does the same, and so does a sprint's quicker stride.
- Now the renderer walks every frame passed since the frame last changed, the
  way the loop runs (backward when you backpedal), and counts a plant in
  any of them (`_jogPlantCrossed` in `entityRenderer.js`).
  - This only applies when that change was less than one loop ago. A longer
    gap is a pause or a hidden tab, and only the frame landed on counts, as
    before.
  - At one frame a draw it is exactly the old test.

### Tests

- **`server/test/sprint.test.mjs` §10** (9 checks):
  - the flag's 600 ms;
  - sprinting the server says so, and 600 ms after the last paid step it no
    longer does;
  - an unpaid marked move says nothing;
  - **the real tick to a second player**: `spr: 1` while sprinting, with no
    `sp` key; walking, no `spr` either;
  - the client's push-off fires on a sprint's first moving frame and only
    then;
  - dust is the ground's colour, thrown back against the run, and an unknown
    ground's is the dirt's.
- **`mp-sprintpeer`** (new, 6 checks). Two real players against a real
  server, in the Wheel's Brotown:
  - the runner's first stride pushes off;
  - every footfall of the sprint kicks up dust (12 puffs in ~2.5 s at the
    test machine's few frames a second);
  - the watcher's client hears `spr` and plays the runner's legs **1.33x**
    quicker (677 ms against 900), with dust at their feet;
  - walking again, the runner's copy walks too (900 ms);
  - no page errors.
  - Picture: `tools/qa/mp/out/sprintpeer-watcher.png`.
- **`mp-sprint`** still passes, 23/23.

## v2.3.3106: the button moves over the attack disc

The owner: "I think it also makes sense to put the sprint button near the
right joystick instead of the left maybe just north of it", and, asked what
to do where Special and Whirlwind pop up above the disc in a fight, "Above,
fights move up".

- **Where:** `sprintAnchor` (ShieldButton.jsx). Upright, it is centred over
  the attack disc, 10px clear of its top.
  - Sideways it would lie under the Wheel's minimap, which ends 34px above
    the disc on a 390px-tall screen. So there its right edge is
    `SPRINT_MAP_CLEAR` (the minimap's 132px and 8) in from the screen's edge:
    still at the disc's top, up and to its left.
- **Sprint never moves; the fight buttons make room** (`rightCluster`):
  - Upright, Special and Whirlwind sit a row higher, half a button over
    Sprint. Whirlwind's top is 322px above the band at 390x844, where it was
    250.
  - Sideways, they stand left of Sprint at its height, half a button clear.
    Whirlwind's top stays at 272, under the 283 limit for "up among the
    health bars", and both are clear of the minimap (Special lay under it
    before). Their left edge is 356px from the right edge, which is 23px over
    the screen's middle on a 667px-wide phone held sideways.
- The button now lies on the attack half ([data-joyzone="R"]). It swallows its
  own touches as before, so a tap on it never aims, swings or jumps
  (mp-sprint checks this).
- The coach card that dodges the combat band rises with it
  (`combatBandTopPx`).
- Tests: `mp-sprint` (layout upright and sideways, nothing leaks into the
  attack half) and `mp-abilslot` (Sprint over the disc, half a button to
  Special and Whirlwind, the pair above it upright and beside it sideways):
  159/159.

## Not done (could come next)

- **Stamina use is shared.** The sprint and the abilities spend the same bar,
  so a long sprint before a fight leaves less for Shield Bash and Whirlwind.
  That is by design, but it is the first thing to tune if it feels harsh.

## v2.3.3336: the push-off is a rush of air

The owner, playtesting: *"The button for sprint needs a different sound. It
sounds like a fleshy sound."* Measured (an FFT of exactly what plays: offset,
length and rate applied), the slowed special swipe put 49% of its energy under
400 Hz -- a body's thump. `BT_AUDIO.SPRINT_PUSH` is now the arrow's flight
(0.03-0.27 s, rate 0.85, vol 3.8): 13% under 400 Hz, a breathy rush through the
mids and highs, at the old push's loudness above 400 Hz (what the ear weighs),
peaking ~0.53. Still a recording already in the game.

## v2.3.3455: the push-off is the owner's grunt

The owner: *"the noise for sprint needs to be changed. It's a loud incoherent
sound for sprint button. Make it a grunt or something"*, with their recording,
"Grunt 1" (freesound_community, 85280; CREDITS.md). In the game's own terms
(mp-cuelevels: the loudest 50 ms against sword-hit3 at 0.55 x HIT_GAIN, "a
hit") the arrow's flight at 3.8 was ~0.8 of a hit: the "loud". And a sped-up
rush of air is not a thing a body does: the "incoherent".

- `tools/audio/cut_sprint_voice.py` (`cut_sprint_grunt.py` until v2.3.3475)
  finds the grunt in the recording (0.57 s
  of silence, then about half a second of grunt), cuts 0.56-1.17 s mono with
  short fades, and writes `public/sfx/voice/sprint-grunt.mp3` (10.5 KB) and
  its level, `src/data/sprintGrunt.js` (GENERATED): vol 0.072, ~0.25 of a
  hit, about a third of the push it replaces (2.6x the grunt on the cutter's
  own scale, the RMS of the loudest 300 ms above 150 Hz).
- `BT_AUDIO.SPRINT_PUSH` is `['sprint-grunt', 0, dur, vol, 1]`: sprintPush
  plays it whole with a few percent of pitch either way, and another player's
  sprint starting (wsClient.js, peerOwn 'peerSprint') reads the same layer at
  their share by distance. In SFX_MANIFEST, so it is decoded on the loading
  screen (~0.12 MB).
- **Running dry** (`sprintOut`, data/eventSounds.js, v2.3.3343) was the
  arrow's flight slowed, the push's own family. Asked whether it should be a
  grunt or a tired breath too, the owner: *"Maybe alternate between grunt and
  tired breath"*. It is the grunt now, worn out -- the same recording at its
  own level, rate 0.9, a touch lower and slower: ~0.23 of a hit, 12% of it
  under 400 Hz (a breathy voice, no thump: mp-cuelevels' rush-of-air check
  still holds it). The breath waited on a recording -- the owner took every
  made-up sound out of the game in v2.3.1103 ("worse than nothing") -- and
  came the next day: see "v2.3.3475" below.
- **Measured as a speaker plays it.** The first cut read every file through
  ffmpeg's `-ac 1`, which folds stereo at 0.707 a channel: the stereo
  yardstick (sword-hit3) and the arrow's flight read 1.41x their real level
  beside the mono grunt, so "half a melee hit" was really 0.71 of one. The
  cutter now reads each file's own channels and folds a stereo one
  (L + R) / 2, as Web Audio does; GRUNT_K is 0.7, the level the game was
  tested at (vol 0.073 -> 0.072).

**Tests:** mp-sprintpeer (both pages decode it on the loading screen; the
runner's push plays the grunt whole at its level, with no arrow flight; the
watcher hears the same grunt no louder); mp-sprint 6 (running dry is heard
once, as `sprintOut`, its recording decoded); mp-cuelevels (sprintOut's
promised ~0.23, no clipping, no thump); the sound-cues suite (the cue's shape,
its sample in SFX_MANIFEST and inside its file).

## v2.3.3475: the owner's tired breath, turn about with the grunt

The owner sent the recording the breath had waited on: *"Here's the out of
breath"* -- "Out of Breath Male" by voicebosch (id 176715; CREDITS.md), 48 s,
kept as supplied in `assets/sfx-source/voice/`.

- **Which part.** The recording is six takes. The first (0.4-5.1 s) is plain
  tired breathing: a breath out every ~1.2 s and a quieter breath in between,
  no voice in either (no harmonics on a spectrogram, 1-7% of the energy under
  400 Hz). The other five are loud voiced gasps and groans -- a grunt's
  cousins, which the breath is meant to stand apart from. The cut is that
  first take's second and third breaths out with the breath in between,
  1.51-3.23 s, each end in the silence between two breaths.
  `tools/audio/cut_sprint_voice.py` (the grunt's tool, renamed) checks it
  still is -- quiet at both ends, two breaths out -- and writes
  `public/sfx/voice/sprint-breath.mp3` (27.8 KB) and `src/data/sprintBreath.js`
  (GENERATED).
- **How loud.** Set at 0.9 of the grunt's loudness BY EAR (A-weighted, the
  loudest 300 ms): a breath's energy sits high, where the ear is keenest.
  mp-cuelevels reads it 0.20 of a hit plain and 0.24 by ear, the worn grunt
  0.22 and 0.21: about as loud as each other. 8% of it under 400 Hz -- air,
  no thump (the rush-of-air check holds it too).
- **Turn about.** `sprintOutBreathTurn(S)` (game/sprint.js, no imports) counts
  the run-outs on `S._sprintRunOuts`: the first of a visit is the grunt
  (`sprintOut`), the second the breath (`sprintOutBreath`), and so on. Only a
  sprint that runs DRY counts -- a tap, a stop, the shield or an attack ending
  one plays nothing, as before. BroTown names both cues at the call, where the
  sound-cues suite reads them.
- In SFX_MANIFEST, decoded on the loading screen: ~0.33 MB (1.72 s of mono at
  48 kHz), inside the decoded-sound line's room.

**Tests:** the sprint suite (the turn: grunt, breath, grunt, breath, grunt);
mp-sprint 6 and 6b (running dry twice: the grunt, then the breath and not the
grunt, each recording decoded); mp-cuelevels (sprintOutBreath's promised
~0.2, no clipping, no thump); the sound-cues suite.

## v2.3.3523: the effort grunt, and the push-off a sprint begun mid-walk missed

- The grunt is the owner's "Angry Grunt" now, the effort ("Wrong sound for
  starting sprint and ending sprint (hurt sound) instead of effort grunt").
  "Grunt 1" sounded like the hurt "uh!" and is the second hurt grunt. Cut by
  the same tool: high-passed at 220 Hz, levelled by ear (docs/specs/
  sounds-2026-10-19.md section 2). `sprintOut` measures ~0.45 plain (its
  strain sits at 200-400 Hz), ~0.3 by ear. mp-cuelevels' check 6 holds it to a
  voice, not a thump: 6% of its energy under 150 Hz, against the old fleshy
  push-off's 49%.
- `updateSprint` returns `'run'`, not `'start'`, when a sprint starts and
  strides in the same frame (Shift pressed while walking). That frame's
  `'start'` played nothing, so a sprint begun mid-walk on a computer had no
  push-off. The sprint suite checks both orders.


## v2.3.7020: the sprint's own pool (card SPR, PR 1)

The owner, 2026-12-02: *"Also I don't like the automatic sprint but I also
don't love a sprint button ... What are the next best options?"*, then
*"Maybe a dedicated sprint resource pool could work ?"*, and to the
orchestrator's reading (a pool of its own, about 6 s of running, refilling in
about 6 s a second after you ease off, a quarter back before a sprint that
ran it dry starts again, stamina left for blocking and dodging): *"Go on
both"*.

### What the player feels

- Sprinting no longer spends **stamina**. A block, a dodge and a held shield
  have the whole bar whatever you ran.
- A sprint spends a **pool of its own**: 6 seconds of running when full.
- Ease off (stop, or walk) and a second later it refills: empty to full in 6
  seconds.
- Run it dry and the sprint drops to a walk (the run-out grunt or tired
  breath, as before); a new sprint waits until a quarter is back (1.5 s of
  running), so the bottom never stutters start-stop. A pool paid down but
  never emptied starts a sprint with any amount.
- Stamina's regen no longer pauses for a sprint. The speed (1.33x), the
  dust, the push-off, a sprinted jump's bigger flips: all as before.
- Nothing new is drawn in this PR: the pool's arc round the left stick is
  card SPR PR 3's. The Sprint button's faded look still reads stamina (PR 3's
  to move); a tap on it starts a sprint by the pool.

### The numbers (one table, mirrored)

`server/src/sprintpool.js SPRINT_POOL` = `src/game/sprint.js SPRINT_POOL`
(mirror-audit pins every pair; the arithmetic, `poolAt`, is one function on
both sides, played against each other by sprint-pool-page.test §1):

| | |
|---|---|
| `FULL_MS` | 6000: milliseconds of sprint in a full pool |
| `REFILL_MS` | 6000: empty to full once it refills |
| `WAIT_MS` | 1000: the refill starts this long after the sprint's last step |
| `RESTART` | 0.25: after running EMPTY, a sprint starts again at this share |

The pool drains only while you move, by the same milliseconds the stamina
bill measured (`_sprintBill`: the time since the previous paid step, at most
`STEP_MAX_MS`; a run's first step bills nothing).

### One phase, one function

`ps._poolPhase` on the worker, `S._poolPhase` on the page: `ready` (full),
`draining` (a step within `WAIT_MS`), `spent` (ran empty, under `RESTART`),
`refilling`. Written only by `_poolTo` / `poolTo` (the phase table's
`sprintpool` rows; sprint-pool.test §9 and sprint-pool-page.test §5 fail a
second writer, and §9 a fifth `_pool...` field on a player: no second flag
beside the phase). The value is `_poolMs` at `_poolAt` (the last paid step);
its refill since is worked out when asked (`_poolNow`), never on a timer:
nothing runs while a player stands, walks or sprints. The phone's move never
names the pool: `sp: 1` stays a request; a forged field is never read.

### The wire: the phone predicts, the worker corrects

| what | when | shape |
|---|---|---|
| `caps.sprintpool` | every state_sync, its own line in join.js | `1`; absent under `sprintpool: false` or `sprint: false` |
| `state_sync.sprintPool` | only when the pool is not full: a body kept across the join (bodytake.js, linger.js) | `{ms, ph, w}` |
| `sprint_pool` (new `out` row, direct) | only when a move marked `sp: 1` is refused a sprint step for the pool alone, once each time the pool runs empty (`_poolSaidFor`: the step that emptied it, never a clock on the player, TRAPS §276) | `{ms, ph, w}` |

`w` is the wait left before the refill starts, so the phone's refill starts
when the worker's does. **Standing, walking and sprinting add no message and
no write**: the pool's bill sends no `player_state` (stamina does not move),
sets no `_regenDirty`, queues no flush (sprint-pool.test §2). An honest
phone, whose prediction tracks the worker's, hears `sprint_pool` about
never; it is the price of a drift (a phone that drew a frame late), and a
phone marking every move while spent buys one message. Both protocols (v1, v2) carry the same: state_sync and a direct
message are not protocol-versioned (sprint-pool.test §12). No tick field.

### Not saved, and a rejoin

The pool is not saved (handoff rules 1 and 11): it refills in seconds, so
there is no storage key, no rpg field, no migration. Every join makes the
player state afresh, so a rejoin is a **full pool**, and state_sync carries
no `sprintPool`; the phone's `sprintPoolSync` sets full at every state_sync
it hears none. A body taken back mid-fight keeps its player state and its
pool, and state_sync says it. No `REJOIN_SLOTS` row: nothing is cleared,
state_sync's own field sets it.

### Test mode

Not an honesty check: the pool is a rule of play, as stamina is (how long a
sprint lasts, not whether the phone told the truth), and a test-mode
character's moves are already taken where its phone says (testmode.js,
movement.js). It asks nothing of `_testMode`.

### The switches

- `sprintpool: false` in the live flags (the kill switch, lower case): a
  sprint bills stamina exactly as before this change (11 a second, 5 to
  start, the regen held a second), the cap goes, the pool is not touched.
  `sprint.test` plays with it thrown throughout.
- `sprint: false` still turns the sprint off whole (and the pool's cap with
  it).
- Deploy order: an old worker never says `caps.sprintpool`, and the phone
  predicts a stamina drain as before. An old phone against this worker
  predicts a drain the worker no longer makes; the worker's player_state
  puts the bar back, and its sprint runs on the pool.

### Tests

`server/test/sprint-pool.test.mjs` (the worker: caps, drain with no stamina
and no message or write, the wait, the refill, the quarter restart, the
regen, the kill switch, a rejoin, one writer, a forged move, the correction
and its pace, both protocols); `server/test/sprint-pool-page.test.mjs` (the
phone: the arithmetic against the worker's, the prediction, an old worker,
the worker's word, one writer, the wiring, the HUD's read); mirror-audit's
four pairs; `sprint.test` holds the stamina rule under the kill switch.

### Dodges (card SPR)

The plausible wrong builds, and what fails each:

- **The pool decided from the phone's claim** (a `pool` or `_poolMs` on the
  move taken, a refill on the phone's word): sprint-pool.test §10.
- **Stamina still billed on one path** (the pool's bill, and the old
  `ps.stamina -=` left beside it; the regen still held): §2, §6, §7.
- **A second boolean beside the phase** (`ps._poolSpent`): §9.
- **A message or a write while sprinting** (a `player_state` flush or a
  `sprint_pool` on every step, `_regenDirty`): §2; the correction unpaced:
  §11.
- **No quarter restart** (`p.ms > 0` alone): §5, and page §2.

## v2.3.7022: the pool's arc round the left stick (card SPR, PR 3)

The owner, 2026-12-02 (06:45 UTC), to "it shows as a thin arc around the
left stick, no fourth HUD bar": *"Go on both"*. Since the controller's last
change (#2491) nothing on the left stick showed a sprint: this arc is the
sign.

### What the player sees

- A **thin arc** (3 px, 2 px out from the stick's well) round the left
  stick, drawn whether or not a thumb is on it (the controller's resting
  stick is always drawn). Gone while the pool is full and no sprint is on.
- **Running**: a bright pale-blue arc, emptying clockwise from the top.
- **Refilling** (stopped or walking): the same arc, fainter, filling back;
  it fades out once full.
- **Spent** (ran dry, a walk until about a quarter is back): the arc is
  **red** on a red track, with a small white notch at the quarter it must
  reach. Past the quarter it turns back to the faint blue.
- Blue, never the stick's gold (it would vanish on the housing's ring) nor
  orange (the owner, OG part 25: "a strange orangish effect after I use the
  left joystick remove that").
- The **Sprint button** (Settings' Sprint: Button, or `?rimsprint=0`): its
  rim is the pool and it fades (tired) only while the pool is spent. Against
  a worker without the pool (or the `sprintpool` kill switch), stamina, as
  before; the stick's arc is then not drawn.
- **A computer** has no stick (Shift sprints): no arc is drawn there.
- Upright and sideways alike: the arc rings the stick's own well
  (`padSkin.js padLayout`, the one band at the bottom), else the old corner
  disc (`?padskin=0`).

### How

- `src/game/sprintArc.js`: `sprintArcView(S, now)` (from
  `sprintPool(S, now)` alone; its key the phase and the share in 40ths),
  `sprintArcBox(d)`, `sprintFuel(S, now)` (the button's rim and fade).
- `src/ui/panels/SprintArc.jsx`, mounted in `TouchControls.jsx` beside the
  stick: it looks every 100 ms and draws only on a change
  (`drawOnChange.js`; TRAPS 343), the redraw a transition. A full, idle pool
  costs no render. The DOM says `data-sprint-pool` (off, draining,
  refilling, spent) and `data-pool-frac`.
- Tests: `server/test/sprint-arc.test.mjs` (page rules only; §5 holds the
  page's ONE pool field: a `S._poolSpent` beside `_poolPhase`, or a field
  grown on `S._sprint`, fails it, whoever writes it); `mp-sprint`,
  `mp-rimsprint`, `mp-twobuttons` play the pool now (no `sprintpool: false`).

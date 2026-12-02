# OG part 25: a controller button stays pressed while active (v2.3.6945)

The owner, about 06:35 UTC 2026-12-02, on their iPhone, no picture: *"New beveled buttons should stay depressed
while active. All primary weapon type attack buttons are darkened when they should be in full color and beveled by
default. Skateboarding button depressed while skateboard active. Jump button depressed until jump cycle is complete
and awaits another button press. Etc. also there's a strange orangish effect after I use the left joystick remove
that"*.

## What was built

| Control | Held down (its PRESSED twin, no thumb on it) while | The fact |
|---|---|---|
| Jump | the jump's cycle: the press, the air, the landing's rest | `S._jump` in flight, `S._jumpLandAt` within `JUMP_REST_MS` (jump.js) |
| Skate | the board is ridden | `isRiding(S)` (ride.js) |
| Block | the shield is up | `S._shieldUp` (the toggle, shieldToggle.js) |
| Charge | the sword's dash runs | `S._bashDash`, kind `sworddash`, before `until` |
| Special | armed for the next attack, or a bow's special queued | `mcArmed`, `specialQueued` (the button's own 'ready') |
| Whirlwind (tier) | its windup | `S._whirlWindup` |
| Shield Bash (tier) | its dash | `S._bashDash`, kind `bash` |

Not held: Attack (a hold: the thumb is the press), Sprint (no face in the controller: the stick's rim sprints,
v2.3.6644), the weapon wells (a choice: the gold ring). The rule is `src/game/padHeld.js` (`padHeld(control, facts)`),
its suite `server/test/pad-held.test.mjs`; the buttons pass `held` to `Skin`, which writes `data-held`; game.css shows
the `-down` twin for it (the owner's art only; `?padart=0` the steel set, which has no twins).

Attack at rest: `padSkin.js attackFace` no longer dims 'idle' (the resolver's `data-rstate="idle"`: no monster or
node in reach, `!_rLitCtx` in BroTown). It was the greyed sword (`attack-off`) for the sword and 0.45 for the bow
and staff; the game.css rules that drew it are gone, and in the controller the disc's opacity ladder (0.5 at rest,
0.92 under a thumb, the face 0.45 while hot) is held at 1 by one CSS rule (BroTown untouched); the ghost (a monster
under it) still fades it. `attack-off` is still cut and warmed (unused now: a later tidy).

## The orange

Played in `mp-padskin` 11d: under the default held combat (`manual=4`) nothing orange is left on the stick; under the
two buttons (`manual=5`) a push to the rim lit the turn ring SOLID ORANGE with a glow (TouchControls `RimGlow`,
`RIM_SPRINT_COLOR` rgba(255,186,73,.95), v2.3.6545: "the rim's sprint is under way"), still lit 80 ms after the lift,
and the knob's groove had a warm gold edge (game.css `[data-rod]`, rgba(240,200,120,.28)). In the controller `RimGlow`
is not mounted (its 100 ms poll goes with it) and the groove's edge is the steel's grey. The cue that went: "the rim
started a sprint" on the stick itself (the run and the stamina strip still say it). `mp-twobuttons` 5c reads the ring
dark in the controller.

## Checks

`node server/test/pad-held.test.mjs` (18), `pad-skin.test` 5f (idle full colour), `mp-padskin` 11a-11d
(`PAD_ONLY=hold`: this alone; `PAD_HOLD_Q=...` more of the address by hand).

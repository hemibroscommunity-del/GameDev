# SPR part 2: Settings' Sprint, three ways to ask (v2.3.7021)

The owner, 2026-12-02 (06:41-06:45 UTC): no automatic sprint, no button
either; a choice in Settings: Full push (today's, the default) / Tap, then
push / Button. "Go on both".

## What was built

- `src/game/sprintChoice.js` (new, one import: the switch reader): the three
  ways and their words, the stored choice (`bt_sprint`), the address for a
  visit (`?sprint=`, `?rimsprint=0` reads Button).
- `src/game/stickZones.js`: `TAP_PUSH` (250 ms, 50 px, 350 ms), `tapPushLand`,
  `tapPushShare`, `weaponPreviewOn`; `rimSprintOn` asks the choice;
  `stickAnalog` / `stickDrive` feed the rim's start and stop the armed
  touch's share in Tap, then push; `stickLift` disarms.
- `src/ui/BroTown.jsx`: two lines (the touchstart arms; the first tap's
  preview asks `weaponPreviewOn`).
- Settings: today's page (`SettingsPanel.jsx`, ChoiceRow, a `note` line) and
  the new menus' Screen rail (`menus3Settings.js` row `sprint`, ROW_IF
  `touch`).
- `SprintButton.jsx`: its poll keys on `rimSprintLive()` too, so choosing
  Button draws it at once (found by the phone test: before, it waited for
  the stamina to move).
- The controls tour's move words for Tap, then push.
- `?sprint` row in the switch table; `_tapPush` in the state ledger (input).

## Decisions (FLAGS)

1. The first tap's weapon preview is NOT drawn in Tap, then push / other
   option: draw it and hide it the moment the second touch lands (it would
   still flash for up to 250 ms before a sprint).
2. Pushed out again in the same held touch after easing back, it sprints
   again / other option: one sprint a tap (a new tap needed).
3. The help line under the row is the chosen chip's (the row's existing
   form) / other option: three lines, one under each chip (does not fit
   three chips sideways, ~194 px).
4. A computer never sees the row / other option: the row saying "Shift".
5. The arm window is from the tap's LIFT to the next touch's landing
   (250 ms), and the push must cross the line within 350 ms of landing.

## Checks

- `node server/test/stick-zones.test.mjs`: 239 passed (13a-13i new; each
  listed plant tried by hand, red).
- `node server/test/menus3-settings.test.mjs`: 34 passed.
- `node tools/qa/mp/run.mjs sprintchoice`: 23/23 (upright 390 x 844 and
  sideways 844 x 390). Gestures are played in the page on its clock: on this
  box a CDP touch lands a frame or more late and the 220 / 250 ms windows
  are a person's (TRAPS 200).

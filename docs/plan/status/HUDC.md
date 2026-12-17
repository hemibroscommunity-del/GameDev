card: HUDC
branch: claude/hudc-hud-cap
prs: #2671 (PR 1, 7320, the cap: draft; the audit's fixes in, waits on its re-check)
state: ready

## Done

- PR 1 (7320): `src/game/hudCap.js` (the cap by device, the kept box),
  wired in `HudFrame.jsx`; `--bt-hudframe-bottom`; `?hudcap=0`; suite
  `hud-cap`; phone test `mp-hudcap` (sideways 242 x 83.5, tablet 300 x 103.7).
- The audit's fixes (same tag, one commit): the minimize button a 44 px
  tab hanging UNDER the frame's lower-left corner (`hudFoldTab`: hit area
  from the rim under the portrait, the minus 13 x k), its overhang (38 px
  sideways, 37 tablet) counted in `--bt-hudframe-bottom`, `hudFrameBox().over`
  and the stack under the HUD; the face's centre is the frame's and a tap on
  it opens Bro. `capped` means the cap LOWERED the scale (`?bighud=0` keeps
  its 33 px button). `hud-frame.test` 13 holds the real group in the cap.
- The minimap KEPT at 132 x 132 beside the 84 px frame (the orchestrator's
  call): the review treats it on its own (rows 179, 180) and a smaller map
  is harder to tap and read; `wheelMiniSize.js` untouched (UI-DESIGN-NOTES).

## Next

- PR 2 (7321): the cards under the frame (179, 180, 182, 185, 35) read
  `--bt-hudframe-bottom` / `hudFrameBox()`. Waits on the audit's re-check
  of PR 1 and the orchestrator's go-ahead.

## Found

- The cap is on the default ring HUD only; `?hudring=0`, `?hudshort=0`,
  `?barsout=0` keep their sizes.
- Not mine, pre-existing (also with `?hudcap=0`): after turning the phone
  upright and back, the sideways play column is 706 px wide at x 69 instead
  of 752 at x 46 (844 x 390); the play column's owner (`playViewport.js`).
- The tab takes taps on a 44 x 38 px patch of world under the frame's corner.

## Needs

- Nothing in another lane's files for PR 1.

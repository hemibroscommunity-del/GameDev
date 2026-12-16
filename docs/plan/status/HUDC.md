card: HUDC
branch: claude/hudc-hud-cap
prs: PR 1 (7320, the cap: draft, waits on its audit)
state: ready

## Done

- PR 1 (7320): `src/game/hudCap.js` (the cap by device, the minimize
  button's 44 px, the frame's kept box and its listeners), wired in
  `src/ui/hud/HudFrame.jsx`; `--bt-hudframe-bottom` in `hudArt.css`;
  `?hudcap=0` and its row; suite `hud-cap`; phone test `mp-hudcap`
  (sideways 242 x 83.5, tablet 300 x 103.7, on the test box): 13 of 13
  PASS; precheck OK TO PUSH.

## Next

- PR 2 (7321): the cards under the frame (179, 180, 182, 185, 35) read
  `--bt-hudframe-bottom` / `hudFrameBox()`. Waits on the audit of PR 1
  and the orchestrator's go-ahead (the owner's rule, 2026-12-16).

## Found

- The cap is on the default ring HUD only; the older looks under
  `?hudring=0`, `?hudshort=0`, `?barsout=0` keep their sizes (left alone).

## Needs

- Nothing in another lane's files for PR 1.

card: LDB
branch: claude/ldb-truebar
prs: #2643 (7220, draft: checks running)
state: working

## Done

- (none merged yet)

## Next

- PR 1 (7220) the true bar: `src/game/loadBar.js` (the rule), `src/rendering/loadWatch.js`
  (the count), the clip and poster with the baked bar painted out (the baked kept as
  -baked for `?loadbar=0`), the bar drawn by `IntroVideo.jsx`, the sizes table from the
  build, `server/test/load-bar.test.mjs`, `mp-loadbar`; the holds while the screen is up.

## Found

- The page's workers' requests (png8Worker.js, the bakes) are invisible to the page's
  count: a later card could have the workers report them (docs/specs/load-bar.md).
- The session boxes' phone-test hang: one 149.8 s native wait on Chrome's software GPU
  process (103-143% CPU), likely a shader compile; not the network nor the game's JS.
  Sent to the orchestrator; naming the program is outside this card (load-bar.md).
- The bro's body sheets bake on the PAGE at the loading screen's end (playerSkins.js
  _buildBodySheetPage, 45-143 ms each on this box) though a worker can: a later card.

## Needs

- (nothing yet)

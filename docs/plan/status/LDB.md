card: LDB
branch: claude/ldb-truebar
prs: #2643 (7220, merged 2026-12-08)
state: done

## Done

- #2643 (7220) the true bar: the clip's baked bar painted out, the page's bar from what has
  really loaded (game/loadBar.js, rendering/loadWatch.js, the build's sizes), ?loadbar=0;
  load-bar.test, mp-loadbar; the holds during loading listed (docs/specs/load-bar.md).

## Next

- Nothing: the card's one PR is merged.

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

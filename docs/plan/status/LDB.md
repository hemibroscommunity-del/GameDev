card: LDB
branch: claude/ldb-truebar
prs: (PR 1, tag 7220: working)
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

## Needs

- (nothing yet)

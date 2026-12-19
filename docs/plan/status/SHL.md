card: SHL
branch: codex/town-windows-7342
prs: #2676 (7340, merged), #2691 (7341, merged), town windows (7342)
state: ready

## Done
- PR 1 (tag 7340): the window shell (`src/game/shellLayout.js` + suite `shell-layout`, `src/ui/kit/WindowShell.jsx` + `windowShell.css`, the kept visible-viewport reader `src/ui/kit/visibleViewport.js`, a new approved way in the layout guard and its line in `docs/specs/layout-reads.md`); the item card (137) in it: stacked upright beside its tile, two columns sideways, the keyboard bar while typing the price on a touch screen; 44 px field, steppers and actions; Drop the danger tone (141, `itemActions.js`); `?shell=0`; phone test `mp-shellcard`.

- PR 1's audit (FIX NEEDED) answered in one more commit, tag 7340: the ✕'s Esc cap hung to its left on a computer (`data-key-at="hang"`, it was drawn inside the ✕); the name wraps, never cut (nowrap only in the bar); columns only when the right slot has something (`shellMode`'s `split`), the left column running beside the footer, the Sell sheet sideways ~250 px tall (was 313); All 44 px; 14 px between ⚓ and the name; "How many" whole (the row wraps as two pieces); Back clears the typed price; the bar's dead button rule removed.

- PR 2 (7341) uses the window shell's mode in the existing building card. It keeps the room, the dashboard clearance and one Close. Gem Works, Forge, Woodworker, Cookhouse and Feed & Seed share the landscape layout. The room sign stays on short portrait phones. The shell switch also covers these windows.
- Run `node tools/qa/craft-windows.mjs` from the root. It uses the real panels inside a copy of the building card with an offline player and a recording transport. A physical Safari pass is still useful for the safe area, rotation and swiping.
- PR 3 (7342) covers Bank, Marketplace, Gambling Den, Daily Rewards, the login wheel, Arena sign-up, Ace’s Gold tab and the No man’s land rules. The room keeps one Close. Typing on touch screens keeps the original amount field mounted above the keyboard. Done dismisses the keyboard. The original controls still send transfers and orders.
- Run `node tools/qa/town-windows.mjs` from the root. The offline fixture exercises the real components at phone, tablet and desktop sizes. It checks touch targets before scrolling, a panned visual viewport, both Marketplace sides, a selected stack, a single recorded withdrawal, both wheel choices and `?shell=0`. It never contacts a game server.

## Next
- Check on physical iPhone Safari with the keyboard open, including rotation. Gear’s More menu still belongs to SHT (below).

## Found
- `tools/qa/ui-review/states.mjs` `item-card` has two `after:` keys (the second wins; the card is never closed after the shot).
- `node tools/guards/layout-reads.test.mjs` says 5 listed rows fell on main (`wheelMinimap.js`, `BroTown.jsx _gameLoop`): a `--write` is someone's, not this card's.

- (the audit of PR 1, not this card's) On a computer, Tab switches weapon even with a window open (`src/game/desktopControls.js:418`).
- (the audit of PR 1, not this card's) `mp-itemdrop` and `mp-meals` fail at their first card step: they open the retired bag page (the tile now selects in the Gear tab's panel), on main as here.

## Needs
- Screens 141, 142, 147 are drawn in `src/ui/mobile/dash/GearTab.jsx` (card SHT's file). Drop is red already (`itemActions.js`, mine). The rest needs these lines in GearTab.jsx (card SHT or the orchestrator):
  - 141, the "⋯" list (its rows, ~line 1213): `minHeight: short ? 22 : 30` -> `minHeight: short ? 36 : SHELL.ACTION_MIN`, and `marginTop: a.id === 'drop' ? 8 : 0` on the row (Drop apart from Pin); import `SHELL` from `@/game/shellLayout.js`.
  - 142 and 147, the "⋯" button (`moreBtn`, ~line 848): `width: short ? 30 : 40, minHeight: short ? 22 : 32` -> `width: short ? 36 : 44, minHeight: short ? 36 : 40`, and `marginLeft: 6` (its own space beside Reveal or the gold button).

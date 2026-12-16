card: SHL
branch: claude/shl-window-shell
prs: PR 1 (tag 7340) pushing
state: working

## Done
- PR 1 (tag 7340): the window shell (`src/game/shellLayout.js` + suite `shell-layout`, `src/ui/kit/WindowShell.jsx` + `windowShell.css`, the kept visible-viewport reader `src/ui/kit/visibleViewport.js`, a new approved way in the layout guard and its line in `docs/specs/layout-reads.md`); the item card (137) in it: stacked upright beside its tile, two columns sideways, the keyboard bar while typing the price on a touch screen; 44 px field, steppers and actions; Drop the danger tone (141, `itemActions.js`); `?shell=0`; phone test `mp-shellcard`.

## Next
- Wait for the audit of PR 1, then PR 2 (tag 7341): the crafting windows.

## Found
- `tools/qa/ui-review/states.mjs` `item-card` has two `after:` keys (the second wins; the card is never closed after the shot).
- `node tools/guards/layout-reads.test.mjs` says 5 listed rows fell on main (`wheelMinimap.js`, `BroTown.jsx _gameLoop`): a `--write` is someone's, not this card's.

## Needs
- Screens 141, 142, 147 are drawn in `src/ui/mobile/dash/GearTab.jsx` (card SHT's file). Drop is red already (`itemActions.js`, mine). The rest needs these lines in GearTab.jsx (card SHT or the orchestrator):
  - 141, the "⋯" list (its rows, ~line 1213): `minHeight: short ? 22 : 30` -> `minHeight: short ? 36 : SHELL.ACTION_MIN`, and `marginTop: a.id === 'drop' ? 8 : 0` on the row (Drop apart from Pin); import `SHELL` from `@/game/shellLayout.js`.
  - 142 and 147, the "⋯" button (`moreBtn`, ~line 848): `width: short ? 30 : 40, minHeight: short ? 22 : 32` -> `width: short ? 36 : 44, minHeight: short ? 36 : 40`, and `marginLeft: 6` (its own space beside Reveal or the gold button).

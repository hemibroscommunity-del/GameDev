# Card SHL: one window shell (card UIF's lane 3)

**Purpose:** on a 390 px-tall sideways phone the windows stack art and paragraphs on top of the decision, so the decision falls off the screen (the auction price field runs to y = 400 of 390; Gem Works shows 14 of 44 px of its buttons). One shell fixes them all: stacked upright, two columns sideways (what it is on the left, what to do on the right), actions pinned at the foot. Screens 137, 141, 142, 147, 152 to 160, 162, 163, 173, 175, 26 (`docs/design/ui-review-2026-12-15/`).

**Tags:** 7340 to 7359, one a PR, in order. **Model and effort:** the strong model, high. **Browser:** one phone-test run a PR, under the heavy lock.

**Yours:** new `src/ui/kit/WindowShell.jsx` (and its css), new `src/game/shellLayout.js` and its suite, `src/ui/mobile/dash/ItemDetailPopup.jsx`, `src/ui/mobile/dash/ItemPage.jsx`, `src/ui/mobile/dash/itemActions.js`, `src/ui/panels/buildings/**`, `src/ui/panels/AceFlipPanel.jsx`, `src/ui/mobile/LoginSpinWindow.jsx`, `src/ui/mobile/DailyRewardsWindow.jsx`, the No man's land rules popup (find its file; 26), their `src/data/say/` files.
**Not yours:** `BroTown.jsx` (PRM; say the exact line you need), the band and its pages (SHT), the gold, bag or market code and anything under `server/` or `src/networking/` (a window's layout only: a price is still sent exactly as today).

## PR 1 (tag 7340): the shell, and the item card

- `src/game/shellLayout.js` (no imports): from the play box and whether the keyboard is up, choose `stacked`, `columns` or `keyboard`; the footer's height; a minimum 44 px action and field.
- The keyboard: read the visual viewport's height through a resize listener (`docs/specs/layout-reads.md`'s ways, no read in a frame). Gemini's point: while typing on a sideways phone the card becomes ONE compact bar pinned to the top of the visible area: item name, price field, Put it up, Back. No second full layout to keep.
- `WindowShell.jsx`: header (title, Close with `data-esc`), body, pinned footer; `columns` puts its two slots side by side.
- The item card (137) in the shell: sideways art and quantity left, price, terms and the two 44 px actions right (about 540 x 210); taps inside never dismiss it. 141: Drop in danger text, apart from Pin, two 44 px rows. 142: More a 40 px row. 147: Reveal 40 px high, its ellipsis separate.
- Switch `?shell=0`; its row in the switch table. Suite `server/test/shell-layout.test.mjs` importing only the module.
- Done when a phone scenario (an existing item-card or market one, or yours) shows, sideways, the price field and both actions inside the screen before and after the keyboard opens.

## PR 2 (tag 7341): the crafting windows

- Gem Works (154, "First"): rules and mode switch left, a whole shard row and both actions right. Forge (152), Woodworker (153), Set gems (155), Cookhouse (156), Feed and Seed (160) into the shell; the missing ingredient or level shown by its recipe where the review asks.

## PR 3 (tag 7342): the town's other windows

- Bank (162), General Store (163), Gambling Den (157), Daily rewards (158), Daily spin (159), Arena (173), Ace's coin flip (175), the No man's land rules (26).
- `docs/UI-DESIGN-NOTES.md`: the shell's section, and each window's line where it changed.

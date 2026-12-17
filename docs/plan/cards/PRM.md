# Card PRM: one layer for the world's prompts (card UIF's lane 1)

**Purpose:** a world prompt (Dig, Plant, Fill in, "Need a shovel") never covers a control the player is using, on any device, and never shows while a card, a trade or a window owns the tap. One rule fixes seven screens of the review (`docs/design/ui-review-2026-12-15/`): 31, 149, 150, 151, 183, 188, 189.

**Tags:** 7300 to 7319, one a PR, in order. **Model and effort:** the strong model, high (it holds `BroTown.jsx`). **Browser:** two phone-test runs, under the heavy lock.

**Yours:** `src/ui/mobile/FarmBedPrompt.jsx`, `src/ui/mobile/farmBus.js`, `src/game/townWork.js` (its prompt words and placing only), `src/data/say/townPlot.js`, new `src/game/promptLayer.js` and its suite, a new phone scenario, and **`src/ui/BroTown.jsx`: this card is the only one that edits it** (calls, never logic; its lines fall or stay).
**Read only:** the controller and weapon switcher (`src/ui/panels/TouchControls.jsx`, `WeaponPill.jsx`, `JumpButton.jsx`, `padSpot.js`, `thumbSpot.js`), the cards' buses (`src/ui/mobile/inspectCardBus.js`, the trade request, `dashboardPanelBus.js`). Subscribe to them; do not change them.
**Not yours:** the renderers, the HUD (card HUDC), the dashboard band (SHT), any window's layout (SHL), `InspectCard.jsx` and `PartyHUD.jsx` (TCH).

## PR 1 (tag 7300): the prompt layer

- `src/game/promptLayer.js` (no imports, so node tests it): given the measured box of the controls on screen (the center well of the weapon switcher, Jump, the stick; on a computer the three weapon cells) and the prompt's size, place the prompt 6 px above the center well, inside the play area, clear of both thumb arcs; and `promptHidden(state)`: true while a player card (183), your own inspect card (188), a trade or duel request drawer (189), a building or item window, or the dashboard's inspect is open.
- Measuring goes through `docs/specs/layout-reads.md`'s ways (a kept size, a ResizeObserver, `beforeDraw`), never a new read in a frame (`layout-reads.test`).
- `FarmBedPrompt.jsx` takes its place and its visibility from the layer. "Dig needs a shovel" becomes the short "Need a shovel" (150). Plant and Fill in sit together in one row above the selector, Fill in visibly apart (151; on both computer layouts Plant crossed the last weapon switch by 13 x 28 px).
- 189: while a trade request is open, Dig is inactive until the response finishes, and the release that closes the request is swallowed (`swallowTapClick`, TRAPS §247).
- When the card or window that hid a prompt closes, input returns to what it was (183).
- Switch: `?promptlayer=0` gives the old placing; its row in the switch table.
- Suite: `server/test/prompt-layer.test.mjs` importing only `src/game/promptLayer.js` (it stays a fast-lane suite: no worker code), testing placements on upright, sideways, tablet, desktop and laptop boxes from the review and the hiding rule.
- Phone test: `tools/qa/mp/mp-promptlayer.mjs` (`world: 'wheel'`, a lane named): stand on a town plot with and without a shovel, upright and sideways, assert the prompt's box meets no control's box; open a player card and assert it is gone; a `wide: true` pass for the computer.
- `docs/UI-DESIGN-NOTES.md`: the farm prompt's section says where prompts go and why.
- Done when the scenario is green, the suite is green, precheck is green, and the five devices' boxes in the suite match the review's measured collisions going away.

## PR 2 (tag 7301), only if PR 1 is up and time is left

- The other prompts that sit on the controls and are drawn by the page (not the renderers): the chopping direction cue above the cluster (193), the CHOP and Talk prompts clamped clear of the thumb area sideways (202, 203), the door's Enter at a 44 px hit area (148). Any of these drawn by a renderer: leave it and say so.

# Card PIN: the world map's pin header (card UIF's lane 6)

**Purpose:** on a sideways phone, "Remove red" sits on "Zoom in" (their boxes overlap by 31 x 43 px): two actions with different results in one spot. Pin changes go in the map's header on every device; zoom and recenter get a rail of their own. Screens 176, 177, 178 (`docs/design/ui-review-2026-12-15/`).

**Tags:** 7400 to 7419, one a PR, in order. **Model and effort:** the middle model, high. **Browser:** one phone-test run, under the heavy lock.

**Yours:** `src/ui/WorldMapOverlay.jsx`, `src/ui/worldMapPins.js`, `src/ui/worldMapDetail.js`, `src/ui/mapGlyphs.js`, `src/ui/mobile/dash/MapPanel.jsx`, their `src/data/say/` files, new `src/game/mapPinBar.js` and its suite.
**Not yours:** `BroTown.jsx` (PRM; say the exact line you need), `src/ui/PinCards.jsx` (HUDC: the arrival and minimap cards), `src/ui/menus3/**` and the menus3 paths inside `WorldMapOverlay.jsx` (leave them working as they are), the pins' saved form and anything the worker keeps.

## PR 1 (tag 7400): the header and the rail

- `src/game/mapPinBar.js` (no imports): what the header shows: the removal choices for the pins that exist; while replacing a pin, Blue, Red and Cancel in their place (178); the rail's width (46 px) and its place on the right edge, which nothing else uses (176).
- `WorldMapOverlay.jsx` draws the header from it on every device; while the replace choice is up, the controls it covers are inactive until it is dismissed, and Escape cancels on a computer (focus into the choice and back to the map).
- Each removal names its colour with a word and a dot; a removal never intercepts a map drag.
- Switch `?pinbar=0`; its row in the switch table. Suite `server/test/map-pin-bar.test.mjs` importing only the module.
- `docs/UI-DESIGN-NOTES.md`: the world map's section.
- Done when a phone scenario (an existing world-map one, or yours, `world: 'wheel'`) opens the map with two pins sideways and upright and shows every pin action's box clear of every zoom control's, and replacing a pin offers Blue, Red and Cancel in the header.

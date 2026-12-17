# Card TCH: the touch floor (card UIF's lane 5)

**Purpose:** the review measured targets a thumb cannot hit reliably: 18 px Info and Skills tabs on every device, 22 px ink cells, 24 x 24 Kick and Leave beside the party's health bars, a 30 px Close. Raise them to a floor (36 to 40 px; 44 px where a mistake costs something), without moving what works. Screens 02, 06, 07, 10 to 13, 28, 64, 67, 68, 186, 187, 188's Close (`docs/design/ui-review-2026-12-15/`).

**Tags:** 7380 to 7399, one a PR, in order. **Model and effort:** the middle model, high. **Browser:** one phone-test run a PR, under the heavy lock.

**Yours:** the character creator (`src/ui/panels/NameModal.jsx`, `BodyInk.jsx`, `PlayerPaint.jsx`, `paintTools.js`, `DesignGallery.jsx`, `CharacterPicker.jsx` if the creator lives there), `src/ui/mobile/dash/OneBroCard.jsx` and its css, `src/ui/panels/PartyHUD.jsx`, `src/ui/mobile/InspectCard.jsx`, their `src/data/say/` files.
**Not yours:** `BroTown.jsx` (PRM; say the exact line you need), the HUD frame (HUDC), the band and its pages (SHT), `src/game/broShow.js`.
**Keep as it is (Gemini's critique, the orchestrator agreeing):** the combat level row of the Info panel (66): the icon and its number side by side. Do not put badges over the art.

## PR 1 (tag 7380): the creator

- 02: the name die in its own grid column; a long name clears it; Back under Enter.
- 06: tattoo ink cells 36 px upright (four a row under the preview), 32 px sideways (page them if they do not fit), 44 px on a tablet (two rows of eight). 07: Default a 36 px row above the colours.
- 10, 11: shirt and pants ink in a 4 x 4 grid of 36 px; the fabric choices separate from the drawing colours. 12: the five shoe patterns as equal 40 px cells, Plain first. 13: Flip off the chest's hit area; sideways swatches wider.
- Done when the creator's phone scenario (find it) is green upright and sideways, and each named target is at its floor in a measured box.

## PR 2 (tag 7381): the Bro card, the party, the inspect card

- 28, 64, 67, 68 (`OneBroCard.jsx`): the Info / Skills switch 32 px upright (borrow portrait padding), 36 px sideways, 40 px on a tablet, 26 px on a computer; the five skill rows and the Character page's Back and Points rows at 38 to 40 px sideways and on a tablet. Check the portrait still fits on a tablet.
- 186, 187 (`PartyHUD.jsx`): the chip's opener 40 px, Hide offset from it; a member's actions open from the whole row, Kick asks a named confirmation, 44 px; Leave apart from Fold.
- 188: the inspect card's Close a 44 px hit target inside its corner.
- Switch: none needed for sizes alone unless a layout moves; if one does, `?touchfloor=0` and its row in the switch table.
- `docs/UI-DESIGN-NOTES.md`: each changed screen's line.

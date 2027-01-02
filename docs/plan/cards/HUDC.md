# Card HUDC: the status frame capped, and what sits under it (card UIF's lane 2)

**Purpose:** on a sideways phone the status frame (portrait, bars, minimap) is 384 x 132 of an 844 x 390 screen, and on a tablet 418 x 144; it is on screen all the time and is the cause of five collisions in the review (`docs/design/ui-review-2026-12-15/`). Cap it, and make every card that opens under it read its measured bottom. Screens 16, 75, then 35, 179, 180, 182, 185. Gemini ranks this first: it removes collisions for free.

**Tags:** 7320 to 7339 and 7520 to 7539, one a PR, in order. The continuation records the detached HUD/mobile camera presets already merged at tag 7528 (PR 2743); no other tag in that continuation was used on main at allocation. **Model and effort:** the strong model, high. **Browser:** two phone-test runs, under the heavy lock.

**Yours:** `src/ui/hud/**` (`HudFrame.jsx`, `CharacterHud.jsx`, `HudBelow.jsx`, `hudColumn.js`, `charHud.css`, `hudArt.css`, ...), `src/ui/wheelMiniSize.js`, `src/ui/PinCards.jsx`, `src/ui/mobile/NmlAskCard.jsx`, `src/ui/mobile/NmlBadge.jsx`, `src/ui/panels/PlayerListPanel.jsx`, the quest-accepted line (find its file; 35), new `src/game/hudCap.js` and its suite.
**Not yours:** `BroTown.jsx` (card PRM: if you need a line there, write the logic in your module and say the exact line in your status file and report), `PartyHUD.jsx` (TCH), the band and its pages (SHT), the renderers.
**Leave alone:** the upright HUD (main already has the joined upright HUD: the review's upright rows are "Verify"), the computer's 209 x 72 frame.

## PR 1 (tag 7320): the cap

- `src/game/hudCap.js` (no imports): the frame's size by layout: about 240 x 84 on a sideways phone, about 300 x 104 on a tablet, unchanged elsewhere; the inner sizes (portrait, bars, map) scaled together; three-digit readings (HP 999, level 100) must fit; the minimize action stays reachable (75).
- The frame's bottom is a kept size (`docs/specs/layout-reads.md`: a ResizeObserver or the kept sizes, never a read in a frame), offered to others as one value (a small bus or the module's getter), so a card below it never guesses.
- Switch `?hudcap=0`; its row in the switch table.
- Suite `server/test/hud-cap.test.mjs` importing only `src/game/hudCap.js`.
- Done when, sideways and on a tablet, the frame is within the cap with three-digit values, and an existing HUD phone scenario (find one) is green.

## PR 2 (tag 7321): the cards under the frame

- Arrival at a pin (179) and the minimap's remove-pin prompt (180): in the gap beside the capped frame, or just below it; Remove never over the Bro portrait.
- The player list (182): docked under the frame, never over the portrait; Close a 44 px target.
- The No man's land ask (185): beside the frame with a gap; the portrait's own tap suppressed while it is covered.
- The quest-accepted line (35): in the gap beside the frame, clear of the bars.
- 25 and 27, if they are in your files: the danger plate its own hit area, clear of the bell and the map.
- `docs/UI-DESIGN-NOTES.md`: the HUD's section, with the cap and why (Gemini's critique, the owner's 2026-12-16 request).
- Done when a phone scenario (yours or an existing one, sideways and tablet) shows each card's box clear of the frame's.

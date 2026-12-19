card: SHT
branch: codex/reading-pages-7361
prs: tall sheet (7360, merged), reading pages (7361)
state: ready

## Done

- PR 1 (7360): the tall reading sheet on a sideways phone (the owner,
  2026-12-16: "I'm ok with allowing taller overlay on sideways phone"):
  `src/game/tallSheet.js` (which pages, how tall, the hit), its suite
  `server/test/tall-sheet.test.mjs`, `src/ui/mobile/sheet/tallSheetWire.js`,
  BottomDashboard (the height, the row at the top, Back 44 px, the world's
  catcher, the hit in the band's beat), sheetStamp (`--sheet-h`), the switch
  `?tallsheet=0` and its row, `mp-tallsheet`, docs (one-band.md, the band's
  lines in UI-DESIGN-NOTES). Codex, Life Skills and More take their own
  taller layouts from the box; a life skill's page (49) is two columns on
  the tall sheet with a 44 px "All skills" (SkillsPanel hooks, tallSheet.css).
  Guards: its system (systems.mjs), its ledger rows (src/state/ui.js).

- PR 2 (7361) keeps quest actions visible while reading, names the sound controls, and revises Social, Achievements, Journey, Notifications and About on the tall sheet. Equipment follows the HUD order and gets the extra height only for Overview. The short Gear filter uses two rows in the bag panel.
- Run `node tools/qa/reading-pages.mjs` from the root. The test uses local player data and the actual panels.

## Next

- Check on a physical phone with the browser bars showing. Try a long quest, opening and closing Equipment, filtering the bag and changing sound levels.

## Found

- `switches-thrown` with `?dungeonground` thrown: `session-door` ran past
  its 180 s limit on the loaded box (not this card's switch).

## Needs

- Nothing in BroTown.jsx: the hit compare rides BottomDashboard's own 200 ms
  beat, so no line is needed from card PRM.

card: SHT
branch: claude/sht-tall-sheet (PR 1, tag 7360)
prs: PR 1 (7360, working)
state: working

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

## Next

- PR 2 (7361) waits for the orchestrator's go-ahead after PR 1's audit.

## Found

- `switches-thrown` with `?dungeonground` thrown: `session-door` ran past
  its 180 s limit on the loaded box (not this card's switch).

## Needs

- Nothing in BroTown.jsx: the hit compare rides BottomDashboard's own 200 ms
  beat, so no line is needed from card PRM.

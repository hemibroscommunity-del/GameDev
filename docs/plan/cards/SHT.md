# Card SHT: the taller reading sheet on a sideways phone (card UIF's lane 4)

**The owner's words (2026-12-16, about 14:30 UTC), answering Gemini's question** *"Do you want to keep the live world visible behind reference menus like the Codex and More on sideways phone, or are you open to letting non-combat menus expand into a taller overlay?"*: *"I'm ok with allowing taller overlay on sideways phone"*. This relaxes, for reading pages on a sideways phone only, the band's third (the owner's hard lock of v2.3.1258, 130 of 390 px, `sheetGeometry.js barHeight`).

**Purpose:** on a sideways phone the Codex opens with no visible pager, Life Skills shows 40 px of a 68 px row, More is 22 px icon strips without names: the 82 px below the band's buttons cannot hold a page. Reading pages open as a taller sheet; fight pages (the bag, gear, the resting row) keep the band. Screens 42, 48 to 55, 72, 122 to 125, 131, 133, 134, 143 (`docs/design/ui-review-2026-12-15/`).

**Tags:** 7360 to 7379, one a PR, in order. **Model and effort:** the strong model, high. **Browser:** one phone-test run a PR plus the review's capture for the sideways screens it changes, under the heavy lock.

**Yours:** `src/ui/mobile/sheet/**`, `src/ui/mobile/dash/**` EXCEPT `ItemDetailPopup.jsx`, `ItemPage.jsx`, `itemActions.js` (SHL), `OneBroCard.jsx` (TCH), `FeedbackPanel.jsx`, `AccountPanel.jsx` (ACC), `MapPanel.jsx` (PIN); `src/ui/oneBand.js`, `src/ui/mobile/BottomDashboard.jsx`, `src/ui/mobile/bandSideways.js`, `src/ui/mobile/sheetStamp.js`, `docs/specs/one-band.md`, new `src/game/tallSheet.js` and its suite.
**Not yours:** `BroTown.jsx` (PRM; say the exact line you need), the HUD (HUDC), the renderers, `src/ui/menus3/**` (the owner's other menus, off by default).

## PR 1 (tag 7360): the tall sheet, the Codex, Life Skills and More

- `src/game/tallSheet.js` (no imports): which pages are reading pages (Codex, Quests, Ranks' pages, Life Skills, Bro's Overview, Progress and Equipment, More and its pages: Settings, Social, Achievements, Journey, Notifications, About, Pets, Feedback, Account) and which keep the band (the bag, gear, the resting row, Points); the tall height on a sideways phone: 70% of the visible height (never under 60%, never over 75%), its top under the status frame; every other device unchanged.
- The sheet keeps the band's button row at its top and gives Back and Close 44 px. A tap on the world above it, Close, or Esc folds it back. A hit taken outside a safe place folds it back to the band (the menus3 rule, so no fight is fought blind): reuse the page's existing hit event, add no wire.
- Codex (50 to 54): the pager always visible; six tiles and fixed arrows beside the detail; drops with their own pager; open a drop, page its sources, return to the same monster (the review's whole route, rotated too). Life Skills (48, 49): one 44 px Back, ten tiles with readable names, XP and the next unlock beside the skill. More (55): names back beside their icons.
- Switch `?tallsheet=0` gives the band's third exactly; its row in the switch table. Suite `server/test/tall-sheet.test.mjs` importing only the module.
- Docs: `docs/UI-DESIGN-NOTES.md` (the lines on the band's third: 120, 140, 158, 310 today) and `docs/specs/one-band.md` carry the owner's 2026-12-16 words and the switch.
- Done when, sideways, the review's Codex route is walked in a phone scenario with the pager in view throughout, and the capture of 48 to 55 shows whole rows.

## PR 2 (tag 7361): the other reading pages

- Quests (72): the list left, Show route and Codex pinned right, only details scroll. Settings (122): the Audio switch gets its accessible name; each slider's whole row drags. Social (124), Achievements (125), Journey (131: a dash for a rate never measured), Notifications (133), About (134).
- Bro · Equipment (42): HP, MP, EN in the HUD's order on EVERY device (it shows HP, EN, MP today); sideways, six slots, the resources and Damage and Defense all in view, Close visible.
- Gear filter (143), which stays in the band: two rows of three cells over the bag half, five groups and Close; subgroups replace them in place.

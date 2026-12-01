# OG part 18: the zero-scroll Codex (v2.3.6938)

The owner, 2026-12-01, with the wireframe `docs/design/owner-2026-12-01-quests-codex/WIREFRAME-v9.5.html`:
"Modify the structures of quest and codex to be like this wireframe mockup." This part is the
Codex only (part 17 builds Quests).

## What shipped

- `src/ui/mobile/dash/CodexGrid.jsx`: the Codex under the former look (the default). Four folder
  tabs, a 2 x 3 paged grid with a pager, one detail card with a 2 x 2 chip grid and its own pager.
  `?cxgrid=0` gives back today's Codex (`EncyclopediaPanel.jsx`'s `EncyclopediaWas`). The new
  frame (`?ui2=1`) keeps its own collection, untouched.
- `src/game/codexGrid.js`: the paging rule (six a page, four chips a page, the pager, Back).
- `src/game/codexBook.js`: monsters, gather and items, from the page's own tables.
- `src/ui/mobile/dash/codexFolk.js`: the townsfolk, from `NPC_DATA`, `WHEEL_TOWNSFOLK`,
  `WHEEL_KEEPERS`, `QUEST_CHAINS`.
- `src/data/say/codexGrid.js`: its words.
- Checks: `tools/guards/codex-grid.test.mjs` (the rule and the data), `tools/qa/mp/mp-codexgrid.mjs`
  (a phone, upright: nothing scrolls, everything inside its box, the links and Back; sideways).

## Left out: the page does not hold it (questions for the owner)

| Wireframe field | Why it is not shown | To show it |
|---|---|---|
| Monster HP, ATK, DEF | No monster has a number of its own on the page: its strength is its level, which is its land's | the worker sends them (a checked change, a cap) |
| Monster XP | A kill's XP is the worker's | the same |
| Monster weakness | The game has no weaknesses | a game design choice |
| Monster tile "Lv N" | Every monster spans its land's levels 1 to 40, so all nine would say the same | the tile shows your kills ("×3") instead; "???" before your first kill |
| Map button (every card) | The world map's gold road follows only a tracked quest; nothing points it at a place | a map change (a road to a spot) |
| Gather respawn | The worker's | the worker sends it |
| Gather bonus drops (gems, nuggets) and their chances | Their client numbers are not held to the worker (the mirror audit does not pin them) | pin them first, then show |
| Gather "zone" | Where each tier grows is in code comments only, not a table | the card says the skill level and the kind instead |
| Item rarity word | A drop has no rarity of its own (a gear piece rolls its grade as it drops) | a game design choice |
| Item sell price | Diego's prices are the worker's | the worker sends them |

Drop chances ARE shown: the page holds them (`src/data/codexDrops.js`, held to the worker by
`server/test/mirror-audit.test.mjs`), and they read as the old Codex's ("Every kill", "10%").

## Choices the owner has not seen

- "Townsfolk", not "NPCs", on the tab (the game's word). Other choice: "NPCs".
- Today's whole monster page (what it does, its fight, where it lives, its story) fits none of the
  four tabs: "More ›" on a met monster's card opens it; its "‹ All" comes back. Other choice:
  leave it out.
- Today's empty Codex / Materials / Zones tabs (nothing in the game writes them) are not drawn.
  `?cxgrid=0` still has them.
- Items are the drops and harvests the other tabs name (33), not every item in the game (cooked
  food, potions, gear from the forge have no source the Codex shows). Other choice: every item.
- One or two chips take the whole width; four share 2 x 2. Long names in a 2 x 2 chip end in
  "…" at 390 px ("Snowman Remains" beside "Every kill"); a tap shows the whole name on Items.
  Other choice: three chips a page, one a row.
- An item's line is cut at two lines.
- Sideways (no wireframe drawing) the Codex keeps its least height and scrolls inside the short
  panel, as today's did. A computer plays the upright band, the same layout.
- Back remembers up to eight links; the wireframe kept one.

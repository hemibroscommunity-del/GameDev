# OG part 17: Quests as the owner's wireframe v9.5 (v2.3.6937)

The owner, 2026-12-01: "Modify the structures of quest and codex to be like this wireframe mockup." This card is the Quests half only (part 18 builds the Codex).

## What shipped
- `src/ui/mobile/dash/QuestCards.jsx`: four folder tabs (Active | Daily | Open | Done), a 60 px rail of quest tiles, one quest card. Default without the frame (today's default since v2.3.6920); `?questcards=0` gives today's pages (QuestPages.jsx).
- `src/game/questCards.js`: the rules (tabs, rail badges, the chosen quest, the giver's line, "giver · place", the footer). Suite: `tools/guards/quest-cards.test.mjs`.
- Words: `src/data/say/questCards.js`. Switch row: `?questcards`. Screen: `og-quest-cards` (states.mjs, UI-DESIGN-NOTES). Phone test: `mp-questcards` (15 of 15 locally, 390 x 844 upright and 844 x 390 sideways).
- `mp-questpages` pinned to `questcards=0` (it plays today's pages); `quests-mount.test`'s P5 plant follows the new choice.

## Wireframe vs the game: the recommended choice, flagged
| The wireframe | Chosen | The other option |
|---|---|---|
| "Turn In" on a ready quest | No Turn In: the page cannot hand in (only the giver, in the world). The card says "Ready! Return to <giver>" and Gold Road leads to them. | A Turn In that opens the giver's window from the card (new behaviour). |
| Daily = daily quests | Daily is today's daily rewards card (the game's daily); "No quests here" when it is off. Tab always shown, as drawn. | Hide the Daily tab when the rewards card is off (today's pages do). |
| Open = quests not yet taken | Built: the journal knows the offers (today's "On offer"); labelled "Untaken" (the owner, 2026-12-01: "Switch 'open' label to 'untaken' for quest wireframe"). | — |
| Done badge "1/1" | A tick: the page holds no count for a handed-in quest. | No badge. |
| No journey / next-quest pages | Not in the card; kept under `?questcards=0`. | Tap on the objective opens today's journey page. |
| Codex button on quests with a codex entry | Always shown, opens the Codex tab (plain open). | Deep link to the monster once part 18's Codex lands. |
| The 34.5% frame and the nav row | Today's band and height kept (not this job). | — |
| Sideways (not drawn) | Tabs and the card's head show; the card scrolls inside itself (band about 82 px). | A sideways layout of its own. |
| Badge text 8 px | 13 px (the game's readable floor). | — |

# OG part 19: the deep links between Quests and the Codex (v2.3.6939)

The owner, 2026-12-01, with the wireframe v9.5 (`docs/design/owner-2026-12-01-quests-codex/WIREFRAME-v9.5.html`):
*"Modify the structures of quest and codex to be like this wireframe mockup."* Asked about 17:52 UTC whether the
quest card's Codex should "jump straight to that quest's monster, and a townsperson's Quests button jump to their
quest, as your wireframe shows": *"Yes do your recommended"*.

What was built (on screen only; nothing on the wire):

- **A quest card's Codex** (`QuestCards.jsx`): the quest's own data names its aim (`questCards.js questCodexAim`:
  its `need.key`, else a step at a gathering); the Codex turns it into an entry from its own lists
  (`codexGrid.js codexAimEntry`): a bag key ONE monster drops opens that monster (Snowman Remains: Snowling), one
  several drop its item card (Slime Remains), an ore or a log its gathering's tier, a fishing step the first
  fishing tier. The handoff is a one-shot slot in `codexGrid.js` (`codexOpenAt` / `takeCodexAt`): the Codex is a
  panel loaded on first use, so neither file imports the other's drawing.
- **No aim, no button** (the wireframe draws Codex only on a quest with a `codexId`): 6 of the 43 quests name
  something (tut_1-4, smith_1, wood_1, and fish_1 by its step). The other option: keep a plain open on the rest.
- **Back** (`CodexGrid.jsx`): a Codex opened from a quest starts its Back stack with `{ tab: 'quest', id }`; its
  button reads "‹ Quest" (the wireframe's word) and opens the Quests tab on that quest (`openQuestOnPages`, which
  the card takes on mount). Changing a Codex tab forgets it, as any Back does.
- **A townsperson's Quests** (`CodexGrid.jsx`, `questCards.js folkQuestPick`): their quest you hold, else one on
  offer, else one handed in; none, the tab plainly.
- `?cxgrid=0`: the quest card's Codex is the plain door, always. `?questcards=0`: the townsperson's Quests opens
  the tab plainly. `?ui2=1`: neither screen is drawn. No new switch.

Tests: `tools/guards/quest-cards.test.mjs` §9, `tools/guards/codex-grid.test.mjs` L, `mp-questcards` 5,
`mp-codexgrid` folk.

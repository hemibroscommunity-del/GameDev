card: STL
branch: claude/stl-tavern-words (7061)
prs: 7061 (the page): working; 7062 (the worker's refusal): next
state: working

## Done

- 7061: every word a player reads says Tavern (the owner, 2026-12-04: "change
  saloon to tavern"): the hall's title, "Enter TAVERN", the town board, the
  Codex's place, Slim's lines, the quest journal, the party and alliance hints.
  The door's name comes from the baked world, so the page renames it
  (`PLAYER_PLACE_NAMES`, `src/data/wheelBuildingDoors.js`) and no Wheel re-bakes.
  Every id keeps `saloon`; plan.js, the object catalog and the bakes say Saloon.

## Next

- 7062: the worker's refusal "Make a party in the Saloon" (its merge deploys).

## Found

- The building's picture has SALOON painted on its sign
  (`public/world/objects/buildings-5.png`): left for the owner's repaint.
- A debt, not this card's: the lot's name in `public/tools/world/plan.js`
  (and the catalog's) becomes 'Tavern' at the next re-bake someone else
  forces; then `PLAYER_PLACE_NAMES` can lose its row.

## Needs

- Nothing.

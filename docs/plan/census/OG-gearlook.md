# Card OG part 8 (tag 6929, `claude/og-gearlook`, PR #2469): the bag's peek row, the nine centred, green for worn

(Notes here, not in `status/OG.md`: that file is at its 40-line cap; the orchestrator, part 49.)

- The owner, 2026-12-01, on an iPhone: the bag's next row as a shadowed cut-off; the nine slots centred; green for worn, both ways to see.
- Bag (dash/GearTab.jsx): the scroller takes the room under the whole rows (the empty strip), so the 4th row's top peeks; the bottom shade grows over it and fades into the panel's ground (a CSS gradient, nothing measured). Squares unchanged; not in the short sideways band (one row, no slack). At the bag's end the last row sits whole.
- Equipped: upright, the nine centred between "Equipped" and the Pet bar (a flex room). Sideways, one row of nine, no slack: unchanged.
- Green for worn (src/game/wornLook.js; `?wornlook=line` the default, `?wornlook=fill`; its switch row): the game's `--ui-positive` #55B98A (game.css). Line: a 2 px green border; the grade's colour a ring inside it; the hand's gold ring innermost and its glow. Fill: a green ground; the grade border and the hand's gold as before. Empty slots plain. DashInspect's known cells the same.
- The blue border on the owner's screenshot: a RARE piece's grade edge (GearTab `rarityEdge`; orange is elite). Kept: a ring inside the green line, the border in the fill.
- Checks: build; precheck; `tools/guards/worn-look.test.mjs` (new); switches; `mp-onebro` 34/34 on the merged head (it seeds worn weapons and checks the peek, the centring, the green in both looks, upright and sideways); `states.mjs` one-bro-worn-line / -fill; UI-DESIGN-NOTES' one Bro tab section.

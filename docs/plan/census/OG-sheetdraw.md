# Card OG part 13: ELO, ATK and DEF drawn (v2.3.6933, branch claude/og-sheetdraw)

- Built on #2466 (`claude/og-atkdef`, the worker's numbers and `src/game/playerSheet.js`), merged in until it lands.
- Rules: `src/game/sheetDraw.js` (held style, best style, the number's form, the inspect's nine and skills);
  suite `server/test/sheet-draw.test.mjs` (imports no worker code). Words: `src/data/say/sheetDraw.js`.
- Bro's Info (`dash/OneBroCard.jsx`): ELO line, ATK | DEF buttons, the bro, the chips. The "<name> Lv N" line
  gives way upright; sideways the row takes the name line's place. ATK opens Points at the held lane, DEF at the
  shared stats (HeroExpanded: a 'shared' request opens that card, the lane left the held weapon's).
- The inspect (`dash/DashInspect.jsx`): asks once an open; their best style's three under the name (the small
  facts give way upright), Info | Skills, the weapon levels and all nine cells from the sheet; a refusal: today's.
- Ranks: "Power" for this number now says "ELO" (the column, the hint, "Overall ELO"); the Ranks page's TAB
  "Power" (it holds Level too) is unchanged. The owner has not seen the word there yet.
- Phone tests: mp-onebro (numbers, swap, ATK opens Points, sideways), mp-dashinspect (1s, 4s refusal 'off', 5s).

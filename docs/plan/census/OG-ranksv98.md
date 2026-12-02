# OG part 20: Ranks as the owner's wireframe v9.8 (v2.3.6940)

The owner, about 01:15 UTC 2026-12-02, with `docs/design/owner-2026-12-02-ranks/WIREFRAME-v9.8.html`:
*"Build high score mockup like this"*.  Built under the former look (the default); `?ranksdrum=0`
gives back today's page; the new frame (`?ui2=1`) is unchanged.  Screen only: no request, message
or cap is new (the rows come through RankStandings.jsx `useSource`, today's asks).

## Where the wireframe and the game differ (what was done / the other option)

| Wireframe | Done | Other option |
|---|---|---|
| CORE: Overall, Melee, Magic, Bow | the same, and the game's Level board added to CORE | Level under FUN, or left out |
| FUN: Spin $, Kills | the same, and Coin flip, Biggest fish, AP added (no board dropped) | a fifth group, RECORDS |
| STATS: 13, cap 25 ★ | the 8 the worker ranks (Damage for the wireframe's Power; HP, Def, MP, Stam, Dodge, Move, Resist); Range, Speed, Luck, Special, Elem LEFT OUT (no board); no ★ cap (the points cap is 999) | new stat boards (a worker change: another card) |
| SKILLS: ... Craft, Alch | Woodworking ("Woodwork") for Craft, Enchanting in Alch's place | rename |
| pager "n/5" (25 rows) | ten pages over the 50 the page fetches, so YOUR RANK finds you to #50 | the top 25 |
| a face nowhere | text only, as drawn | the face busts (five rows lose room) |
| Spin $ | the biggest WINS (today's page also has losses) | a wins/losses toggle |
| a tap on a row: the player's sheet | CharacterPage.jsx from the row, in the tab, "‹ Ranks" to the same board and page | the frame's page push (not under the former look) |
| Biggest fish | its kinds kept: a tap on its head line shows the next fish | a fish row of chips |
| sideways | the tab keeps its least height and scrolls inside (as the Codex) | a sideways layout of its own |

## Files

`src/ui/mobile/dash/RanksDrum.jsx` (the tab), `src/game/ranksDrum.js` (its rules),
`src/data/say/ranksDrum.js` (its words), `LeaderboardPanel.jsx` (the choice), `RankStandings.jsx`
(`useSource` exported), `tools/guards/ranks-drum.test.mjs`, `tools/qa/mp/mp-ranksdrum.mjs`; the
switch row; `mp-ranksstyle` and `mp-ui2ranks` pinned to `?ranksdrum=0` where they test today's page.

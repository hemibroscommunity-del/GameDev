# OG part 31: the Quests list with a word beside each giver (v2.3.6951)

The owner, about 11:10 UTC 2026-12-02, with a screenshot (`docs/design/owner-2026-12-02-quests-tabs/quests-page-as-played.png`):
"This screen is confusing people on the top row of tabs. They don't realize which one they're on. Figure out a
method that allows them to navigate quests like maybe just words next to the quest giver image m to categorize
what type it is".

## What was built (the orchestrator's chosen way)
- The tab row is gone. ONE list on the left (118 px, was a 60 px rail) holds every quest: in hand (tracked
  first), the daily rewards as one entry, untaken, done (dimmed) last.
- Each entry: the giver's picture (else the thing it asks for; the daily, the prize wheel), its count or
  tick on the picture, and beside it the kind's word (Active gold, Daily blue, Untaken lavender, Done green)
  with the quest's name under it, cut short.
- The card's top says the same word in the same colour.
- The rule: `src/game/questCards.js` `questWordList` / `questWordStart` / `questWordPick` (tests §10 in
  `tools/guards/quest-cards.test.mjs`). The page: `src/ui/mobile/dash/QuestCards.jsx`.
- Off-ramp: `?questwords=0` (the four tabs, unchanged code path); row in the switch table.

## Checked
- `mp-questcards` 19/19 (the list upright: no tabs, kinds in order, card 183/183 with no scrolling, nothing
  under 13 px; Daily tapped from the list; sideways 82 px band, 2 entries in view, the list scrolls;
  part 8 plays `?questwords=0` and finds the four tabs).
- `questline` (playable) 187/187.
- Picture: `docs/shots/og-questwords-before-after.png` (three, then four quests in hand; 390 px upright).

## Flags (what I did / the other option)
- List width 118 px, the card 76 px narrower / a slimmer list (tile only + word, no name).
- The quest's name under the word is cut after ~8 letters / leave the name out of the list (the card has it).
- Colours: Active gold, Daily blue, Untaken lavender, Done green and dimmed / one colour, words only.
- Daily sits between the quests in hand and the untaken ones / Daily last, or first.
- Sideways: one and a half entries show and the list scrolls / a row of words across the top sideways.
- Under `?questwords=0` a freshly loaded page can open on Untaken before the journal arrives (the old
  tabs' own start, untouched here).

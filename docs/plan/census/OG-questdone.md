# OG part 33: a quest's tasks done, a card that stays and the Quests button flashing (v2.3.6953)

The owner, about 14:15 UTC 2026-12-02 (on an iPhone): *"Also quest completion messages appear briefly on the screen
then disappear and it's not effective. Some better indicators after quest completion when you have all the tasks
completed to finish a quest should be shown (longer pop up message maybe even include npc thumbnail icon in pop up)
and flash the quests button."*

## What the page already knew (no wire change)

- **The moment**: `src/game/questComplete.js` `checkQuestComplete(S)`, polled at 2 Hz from `renderFrame.js`, once a
  quest a session (`S._qcSeen`): a quest's `check()` over the bag turned true. Nothing on the wire marks it.
- It raised two world floaters ("Quest Complete!", "Return to <giver>", 4.5 s, over the bro's head) and
  `cue('questReady')`. Those stay.
- **The face**: `NPC_DATA` rows carry `portrait` (the dialogue window's head), found by the quest's `npc` NAME.
  `loadNpcSprites` (`preloadWorldAnimations`'s `npcArt`) fetches every one behind the loading screen at
  `npcArtUrl(portrait)` and lets the decoded copy go (v2.3.5246): the card's `<img>` asks that same address, so the
  face is there the frame the card is (the phone test: `img.complete`, 192 px natural width, on first show).
- `clearQuestCompleteSeen` has no callers (the comment says "called from the turn-in path"; it is not): left as it is.

## The rule (`src/game/questDone.js`)

| | value | why |
|---|---|---|
| `QUEST_DONE_MS` | 8000 | the owner's "longer": the floaters 4.5 s, the hand-in banner 5.2 s |
| one card | a second ready quest takes the place and its 8 s | the newer news |
| goes early | its quest no longer ready (handed in, dropped): `questDoneKeep`, on the watcher's own 2 Hz look | no clock of its own |
| flash | `[data-nav="quests"]` where drawn, else the fold chips `[data-dash-fold="min"]`, `[data-land-fold="min"]` | the way to Quests |
| off | `?questdone=0` | the floaters alone, as before |

## Wiring

- `questComplete.js`: `questDoneKeep(ready ids)` each look before the "nothing ready" return; `questDoneRaise(
  questDoneCard(quest, NPC_DATA))` on the once-a-quest edge after the floaters and the chime.
- `src/ui/panels/QuestDonePop.jsx`: subscribes to the store (a redraw in `startTransition`), draws nothing and holds no
  timer while no card is up; while one is: one `setTimeout(8 s)` and a 500 ms re-light of the flash attribute (the
  rail comes and goes when the dashboard opens); both cleared and every `data-qflash` taken off when it goes. Portaled
  to the body like QuestBannerLayer, z 70 (the banners 71). The layer takes no touch; the card's `pointerup` puts it
  away and calls `swallowTapClick`. Nothing measures the page.
- **The time is the card's** (`until`, set at the raise; the drawing's timer waits `questDoneLeft()`): the first
  phone run, with the timer started by the drawing, held the card 14.7 s on the test box (the drawing was mounted
  again and restarted its 8 s); since, 8.0 s by the page's clock.
- `BroTown.jsx`: the import and one `React.createElement(QuestDonePop, null)` beside QuestBannerLayer.
- The words: `src/data/say/questDone.js` (`Quest Complete`, `Return to {npc}`, `the quest giver`), read by say().
- `game.css`: `.bt-qdone*` (upright a fifth of the way down, sideways just under the top); the flash is opacity only
  (no filter, no transform: a moving button is never "stable" to an automated tap): a gold ring on the rail
  button's existing empty `::before` hit box (its hit box unchanged), the fold chip blinking in a still outline;
  reduced motion: still.

## Checks

- `server/test/quest-done.test.mjs` (in `cd server && npm test`; it imports only the page's rule, nothing of the worker's): the card, the 8 s, the store's seq, going early,
  the switch, the targets, the wiring order, the drawing's rules, the CSS.
- `tools/qa/mp/mp-questdone.mjs` (lane full): upright iPhone (390 x 844), tut_1 taken and its four remains granted:
  the card's words and Mayor Bro's face loaded, the Quests button's ring animating, still up at 6 s, on screen 8 s by
  the page's clock then gone with the flash; sideways (844 x 390) smith_1: the card with the Blacksmith's face, the
  flash on, a tap puts it away with the flash; no page errors.
- UI review: `quest-ready-card` (states.mjs), its section in `docs/UI-DESIGN-NOTES.md`.

## Left

- The hand-in banner (QUEST COMPLETED!, 5.2 s) is unchanged.
- Under the new frame (`?ui2=1`, not the default) the Quests door is inside the Menu: nothing flashes there; the card
  shows.

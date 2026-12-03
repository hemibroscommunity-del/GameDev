# PTS part 8 (v2.3.6985): the page learns the partners and shows them -- the build's notes

Card PTS, PR 6 of the card (`docs/plan/cards/PTS.md`; the design
`docs/specs/six-points.md` (g) 5 and its "Built" notes). Branch
`claude/pts-shown`, stacked on `claude/pts-numbers` (PR 5, #2528), which sits
on `claude/pts-partners` (PR 4, #2520). Nothing under `server/src` changes.

## What the owner sees

On Bro · Power (the owner's menus), under each card's points, one short line:
"Full · no shield" in gold when the character has the stat's partner,
"4/5 · chest armour" muted when not. Touch a card and the line under the cards
says it whole ("4/5 now: full with a shield."). Put the thing on and the card
turns gold and the number with it (the preview, DPS, the bars). Only while the
worker says `caps.partners`.

## Where it is

| Part | File | Held by |
|---|---|---|
| the rule, the page's copy | `src/data/partners.js` (13 rows, the share, `partnerCut`, `statPartner`, `partnerHas`; the switch `setPartnersEnabled`) | `mirror-audit` PARTNERS (every row over a ladder of kits, every rung of the three ladders, levels 1 to 100) and curve parity (no kit and a full kit) |
| Power's rung | `src/data/partnerRung.js` (asks `canEquipItem`; registered, no cycle) | `mirror-audit` PARTNERS (a planted TOP_RUNG - 2 is RED) |
| the meal and the pet | `src/game/partnerFacts.js` (from S: `_regenBuff`, `_resistBuff`, `_xpBuff`, `activePet`) | `statsim` (the owner's six points, 119 without a meal, 128 with, the worker the same) |
| the cap | `wsClient.js` state_sync: one statement, `prog3PageCaps(...)` (the display caps and the partners) | `caps-audit` (its allow row is gone), `caps-census` |
| the readers | `src/data/prog3.js` (Power, Luck x2, Special, Elemental, Range, Move, Speed, Defense, Dodge, Resist), `gameSystems.js recalcDerived` (the bars), `statPreview.js` (the window's now -> after) | `mirror-audit`, `statsim`, `stat-cap`, `one-formula` |
| the card | `src/ui/menus3/Menus3Partner.jsx`, `Menus3Power.jsx` (two lines), `menus3.css`, `src/data/say/partners.js` | `say` guard; `mp-partners` |
| the screen | `menus3-partners` (states.mjs), `UI-DESIGN-NOTES.md` | `--check-notes` |

## The eight suites' `_partnersOff` lines: gone

| Suite | What it needed |
|---|---|
| `mirror-audit` | the page's partners on; curve parity with the share as combat.js passes it, plus Resist and Speed, with no kit and a full kit; a new PARTNERS check |
| `statsim` | the page's partners on; the mana rung's character wears an amulet; the owner's six points read 80 -> 119 (no meal) and 128 with one |
| `free-swing`, `perfect-strike` | Speed's cycle without a storm gem (four fifths of the hits saved) and with one |
| `stat-cap` | its characters wear the bars' partners; plus "four fifths with no meal" |
| `one-formula` | a meal running for the bar's arithmetic; plus "four fifths with no meal" |
| `farm` | the meal's end re-derives the bar (the regen tick's `_partnerBarsCheck`): derived first, then the check's own 200 |
| `player-sheet` | the control (no meal, no pet) reads ATK 382 / 266 / 322, DEF 1680; `partners: false` keeps 435 / 305 / 363, DEF 1800 (1b3) |

## Checks

- Planted faults, each tried alone and put back, each RED: the page's Luck row
  asking hardness 2 (curve parity and PARTNERS); Power's rung at TOP_RUNG - 2
  (PARTNERS: it was green at first, the kits had no weapon between rungs; the
  check now walks every rung of each ladder at eleven levels).
- `points-sim`: PASS (no number it reads moved).
- `four-lines`: `gameSystems.js` and `wsClient.js`'s handler are at their
  lines; the change adds no statement to either (the rung its own file; the
  caps one call).

## Found / left

- The old Points window (`?menus3=0`) shows no partner line: the owner's
  window is the menus3 one.
- Stamina: the owner answered "Shield fighter" (asked 18:03 UTC 12-02, relayed
  by the orchestrator, part 64): the spec's (b) row now says it (the bar that
  pays for blocking with a shield and for rolling; not tied to sprinting);
  the card says "a shield". Nothing in the game changed for it.
- Range and Move Speed now bite on the page (its reach and walk at four fifths
  without a wind gem or greaves); the worker bounds both at full, so nothing is
  refused.
- `#2514` (PTS 3, the one pot, a sibling: base `claude/pts-six`) touches
  eight files this PR touches too: `src/ui/menus3/Menus3Power.jsx` (here: an
  import, the card's line, the focus line), `menus3.css` (here: four rules),
  `src/data/prog3.js` (here: the readers' share, `setProg3DisplayCaps`'s
  fourth argument), `src/networking/wsClient.js` (here: the display caps'
  one call), `server/test/caps-audit.test.mjs`, `server/test/mirror-audit.test.mjs`,
  `docs/UI-DESIGN-NOTES.md`, `docs/plan/census/caps.md`. Whoever lands second
  merges them.

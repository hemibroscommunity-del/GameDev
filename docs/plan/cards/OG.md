# Card OG: the original look (the owner's three messages of 2026-11-29)

Written by the orchestrator (part 47, 2026-11-29), committed by its session in PR 1. Block OG [[6920, 6939]] (`tools/dev/tag-blocks.json`, nextBlock 6940). The strong model. Each PR: ONE draft PR to main, its Pages PREVIEW to the orchestrator at once (line 5 of `docs/plan/status/ORC.md` on `claude/plan-orc`), then the READY line (the full head, the files, the four checks: test, playable, memory-budget, lint-build; what gave way; flags in plain words). The session does not merge. Status: `docs/plan/status/OG.md` (rides the work's commit).

## PURPOSE (the owner's own words, 2026-11-29, about 12:40 to 13:10 UTC, in the orchestrator's session, in this order)

1. *"I just want to restore the original dashboard (3 panel and shorter) with the navigation buttons on top."*
2. *"Also the former contextual gestures for resource harvesting were better and the buttons"*
3. (after the orchestrator gave the link https://brotown.net/?ui2=0&menus3=0&padskin=0&bighud=0&manual=4 and asked what is right and what they miss) *"Keep hud but move settings to top left bar. Move stat resource bars below hud. Move player name below hud. Instead of to right of it. Move weapon xp bar somewhere else. Make on screen displays like party count, quests, fully removable by tapping (can bring back in alerts button notification bell - put it below minimap)"*

## The readings (a lane's, checked in the code by PR 1)

- "The original dashboard" is `?ui2=0`: the nav row on top (Close, Gear, Bro, Quests, Codex, More, Ranks), Gear in three panels (bag | one card | Equipped). `menus3On()` needs `ui2FrameOn()`, so the new menus go with it (checked: `menus3Switch.js`). Not `?menus3=0` alone, not `?oneband=0`.
- "The former harvesting" is the default controls (mode 4): at a node Attack turns into the skill's tool (checked: UI-DESIGN-NOTES "Harvesting"). The two-button trial (`?manual=5`, remembered) is what the owner's phone had.
- "The buttons": the link's: the older gold-ringed buttons (`?padskin=0`, and `padgold` through its NEEDS) at their old sizes (`?bighud=0`). The link plays the stick's rim sprint (no Sprint button; the owner removed it 2026-11-26): kept so; `?rimsprint=0` gives the button.
- "Keep hud": the top-left character HUD stays on.

## PR 1, tag 6920, `claude/og-former-look`: THE FORMER LOOK IS THE DEFAULT

- [x] A phone with nothing remembered plays the link (`src/game/formerLook.js`; `switches.js switchAddress`; `bigHud.js bigHudOn`); `?ui2=1`, `?padskin=1`, `?bighud=1` the new, remembered (`bt_newlook`); `=0` forgets.
- [x] A phone that remembers the trial is put back on mode 4 once (`trialBackOnce`, `bt_manual5back`); `?manual=5` still chooses it.
- [x] Nothing of the new menus, frame or controller deleted.
- [x] The phone tests pinned to the new look in ONE place (`harness.mjs` `_newLook`; `lookDefault: true` plays the default).
- [x] Suite `server/test/former-look.test.mjs`; phone test `mp-formerlook`; the switch table; `states.mjs` (`former-look`); UI-DESIGN-NOTES "The former look, the default"; DECISIONS.md's dated line.

## PR 2, tag 6921, `claude/og-hud`: THE HUD (the third message, point by point)

- [ ] (a) Settings from a button at the top bar's left end.
- [ ] (b) the health, stamina and mana bars BELOW the character HUD.
- [ ] (c) the player's name BELOW the HUD, not to its right.
- [ ] (d) the weapon's XP bar leaves the HUD: ONE place, said where and why, in the preview.
- [ ] (e) the on-screen displays (the party's count, the quest tracker, the others of their kind: listed in the status) each go away with a tap and stay away.
- [ ] (f) an alerts bell BELOW THE MINIMAP brings them back (today's bell and feed reused if there is one).
- Upright AND sideways, a computer too (`data-esc`; `deskKeys.js` only if a key is added). Rules a module under `src/game/` with a suite; a phone test (`world: 'wheel'`, its lane). The fast lane's kind.

## What never changes

On-screen only: nothing under `server/src`, `.github/`, `src/networking/`; no gold, bag, login or wire code. The parked MN PRs (#2453 `claude/mn-card`, #2460 `claude/mn-trade`) are never touched.

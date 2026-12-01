card: OG
branch: claude/og-hud
prs: #2462 (merged), #2463 (merged), PR 2 (working)
state: working

Done:
- PR 1 (tag 6920, #2462, merged): the old dashboard frame is the default (`?ui2=0`; src/game/switches.js FORMER_LOOK); `?ui2=1` the new frame and menus, remembered.
- PR 1b (tag 6922, #2463, merged): harvest back on Attack in the two buttons; `?ctxharvest=1` the brass harvest button back; TALK stays.
- PR 2 (tag 6923: 6921 reads as used on main, PR 1b's prose cites it; `claude/og-hud`): the owner's third message, under the former look only (the new frame keeps its own HUD):
  (a) a gear at the top bar's left end opens Settings (`?topgear=0`);
  (b) (c) the face alone, the name and the HP, MP, EN bars under it (`?hudbelow=0`);
  (d) the weapon's XP on the top bar's middle while you earn (part of `?hudbelow`);
  (e) an x on each display hides it, remembered (`bt_hidden_displays`; `?tapaway=0`);
  (f) the bell under the minimap (sideways beside it) brings them back; its window: each display, the World Chat feed's switch, All notifications.
  Rules src/game/ogHud.js, suite tools/guards/og-hud.test.mjs, phone test tools/qa/mp/mp-oghud.mjs, states.mjs `og-hud`, UI-DESIGN-NOTES section.

The displays of (e), listed:
- the party's chip and its list (PartyHUD.jsx): hideable;
- the quest tracker (QuestCard.jsx: the line under `?questline=1`, the card under `?hud=0`; none by default since v2.3.6790): hideable;
- the World Chat feed: already folded with one tap (notifBus, remembered); the bell's window has its switch;
- NOT hideable, on purpose: a party invite, a trade, a duel (questions); the coach's lesson cards (the tutorial); the status chips (the trap's button is one).

Next:
- PR 2's checks; its READY line to the orchestrator.

Found:
- `?ctxbuttons=0` takes TALK away with the harvest button (src/game/contextButton.js ctxPick): why harvest has its own switch.
- Sideways there is no room under the minimap (the controller's right lobe rises there): the bell stands just left of it.

Needs (the owner's, flagged in the PR):
- Should the HP, MP, EN bars also leave Gear's middle card ("Move")? Kept there.
- The weapon's XP bar shows on the top bar only while you earn: all the time, somewhere?
- "quests" read as the quest tracker (hidden by default since v2.3.6790); the tutorial's cards were not made hideable.

## Part 4, tag 6925, `claude/og-atkdef`: ATK, DEF and ELO, and a player's sheet on request (the worker and the wire)

- [x] ELO is the power index's score, unchanged (`powerOf`). ATK and DEF come from the same fight against the control (`power.js sheetOf`). ATK is what of your damage lands a second, x10 (the control reads 482/343/399). DEF is your effective health in the control's own health (the control reads 1800). Odds = ATK/ATK0 x DEF/DEF0, so the three never disagree. No weapon in a style gives 0.
- [x] Your own: `power_sheet` at the join and when your build changed (a fingerprint checked at `_sendPlayerState`; about 2.7 ms to work it out again, only on a change). Nothing on the tick, nothing saved.
- [x] Inspecting: `sheet_ask {id}` gets `player_sheet` back (three styles, weapon levels, ten life skills, nine worn slots in public form), or `gone`/`busy`/`off`.
- [x] The cap `sheet` (own line in join.js, CAP_GATES), the live switch `sheet`, the wire rows, the action door row, the direct switch, the switch table.
- [x] The phone's keeper `src/game/playerSheet.js` (`sheetOwn`, `sheetPeer`, `askSheet`, `subscribeSheet`, probe `__btSheet`). No drawing.
- [x] Suite `server/test/player-sheet.test.mjs`; spec `docs/specs/player-sheet.md`.
- One line outside part 4's own files: `src/ui/panels/DevPanel.jsx`'s CAP_GATES (`'sheet'`). The rule requires it, and it is not under `src/ui/mobile/`.

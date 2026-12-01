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
## Part 3 (tag 6924, `claude/og-onebro`): ONE BRO TAB, step 1 of 3 -- working (draft PR)
- Row: Close, Bro (Gear's `dashboard`, your face), Quests, Ranks, Codex, More; `?onebro=0` two tabs (game/oneBro.js). Middle card: Info (bro, name, Lv, chips Sword/Bow/Staff: the game's words and order) | Skills (the ten, 2x5); a chip or skill opens its page in the card (dash/OneBroCard.jsx); Pet bar under the nine (not in the short sideways band). More gains Achievements (Titles) and Homestead; title/clan/AP did not fit under the name: under More. Suite one-bro, phone test mp-onebro, states one-bro(-skills), UI-DESIGN-NOTES section.
## Part 4, tag 6925, `claude/og-atkdef`, ATK, DEF and ELO; a player's sheet on request (draft PR #2466): ELO = the power index (`powerOf`), unchanged; ATK and DEF = the two sides of its fight vs the control (`power.js sheetOf`: control 482/343/399 ATK, 1800 DEF); own numbers `power_sheet` at the join and on a build change; `sheet_ask {id}` -> `player_sheet` (or gone/busy/off). Cap and switch `sheet`. Phone keeper `src/game/playerSheet.js`. Suite `player-sheet`, spec `docs/specs/player-sheet.md`. Outside part 4's files: one CAP_GATES line in `src/ui/panels/DevPanel.jsx`.
- Mends (part 11, the gatekeeper's sitting 78): an ask for your own id `self`; a lingering or leaving player `gone` (ps.lingering, session phase); the phone's refusal list and the spec gain `self`. Main merged; this section moved here by number.
- Tests that go red on their dodge (each planted once by hand): the reply's keys exactly, all nine slots' public form, an unrevealed piece with no grade, the pace the asker's over nine different players, the switch thrown after the join, the clock and twelve ticks sending nothing, both protocols' power_sheet before player_state, `sheetLive` gated on `caps.sheet`.
## Part 5 (tag 6926, `claude/og-dashinspect`): INSPECT A PLAYER INSIDE THE DASHBOARD, step 2 of 3 -- working (draft PR)
- A tap on a player (world, or Friends' inspect) opens the band on Bro with THEIR three panels in Gear's sizes (dash/DashInspect.jsx; rules game/dashInspect.js): left Sword/Bow/Staff, Party/Trade/Duel/Add friend (the pop-up's OWN handlers, served by InspectPlayerPanel via dash/dashInspectServe.js), "..." = today's pop-up (closes back to the band), "< Back to Bro"; middle name, Lv, full-body bro, title/clan/AP; right the six known pieces in the nine. Ends on Back, a nav tab, Close, another page, or the player leaving. Own bag/gold not drawn. `?dashinspect=0` the pop-up; the new frame keeps it.
- Flags: a peer's piece card is picture, name, whose (no numbers on the phone); full-body figure drawn. Harness `openInspect` reaches the card through "..."; mp-taptrade step 1 reads the band's Trade. Suite dash-inspect; mp-dashinspect 12/12 upright + sideways; states `dash-inspect`; notes section; switch row.
## Part 7 (tag 6928, `claude/og-skillpics`): LIFE SKILLS AS PICTURE TILES -- working (draft PR)
- The owner, 2026-12-01: "making large picture representing that skill instead of labels and the skill on top of the thumbnail as a number." The Skills tab's ten are the bag's tiles: the skill's own picture (roster iconSrc, 256 px, warmed and held by the level-up burst's preload: no new art, no new load) filling the square at 130%, the level the bag's count badge, a thin XP bar at the bottom, no word (title + aria-label carry the name). `oneBro.js skillTileFit` picks the largest square: upright 3 across x 4 rows (35 px), sideways 5 x 2 (25 px). Press: game.css `.bt-bag-art` under `[data-onebro-skill]:active`. ONE_BRO_GRID and lifeShort retired. DashInspect draws no skills grid (nothing to follow). Suite one-bro (every skill a picture, the file exists, the same URL in LEVELUP_ICON_URLS, ten different, the fit is the largest); mp-onebro 16/16 (upright + sideways tiles: loaded pictures, no words, inside the card); states one-bro-skills; notes section. Flags: none blank; the pictures are the skill icons (no item stand-in needed). Sideways squares are small (25 px): the short band is the limit.

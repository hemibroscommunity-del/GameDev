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
## Part 5 (tag 6926, `claude/og-dashinspect`): INSPECT A PLAYER INSIDE THE DASHBOARD, step 2 of 3 -- working (draft PR)
- A tap on a player (world, or Friends' inspect) opens the band on Bro with THEIR three panels in Gear's sizes (dash/DashInspect.jsx; rules game/dashInspect.js): left Sword/Bow/Staff, Party/Trade/Duel/Add friend (the pop-up's OWN handlers, served by InspectPlayerPanel via dash/dashInspectServe.js), "..." = today's pop-up (closes back to the band), "< Back to Bro"; middle name, Lv, full-body bro, title/clan/AP; right the six known pieces in the nine. Ends on Back, a nav tab, Close, another page, or the player leaving. Own bag/gold not drawn. `?dashinspect=0` the pop-up; the new frame keeps it.
- Flags: a peer's piece card is picture, name, whose (no numbers on the phone); full-body figure drawn. Harness `openInspect` reaches the card through "..."; mp-taptrade step 1 reads the band's Trade. Suite dash-inspect; mp-dashinspect 12/12 upright + sideways; states `dash-inspect`; notes section; switch row.
## Part 7 (tag 6928, `claude/og-skillpics`): LIFE SKILLS AS PICTURE TILES -- working (draft PR)
- The owner, 2026-12-01: "making large picture representing that skill instead of labels and the skill on top of the thumbnail as a number." The Skills tab's ten are the bag's tiles: the skill's own picture (roster iconSrc, 256 px, warmed and held by the level-up burst's preload: no new art, no new load) filling the square at 130%, the level the bag's count badge, a thin XP bar at the bottom, no word (title + aria-label carry the name). `oneBro.js skillTileFit` picks the largest square: upright 3 across x 4 rows (35 px), sideways 5 x 2 (25 px). Press: game.css `.bt-bag-art` under `[data-onebro-skill]:active`. ONE_BRO_GRID and lifeShort retired. DashInspect draws no skills grid (nothing to follow). Suite one-bro (every skill a picture, the file exists, the same URL in LEVELUP_ICON_URLS, ten different, the fit is the largest); mp-onebro 16/16 (upright + sideways tiles: loaded pictures, no words, inside the card); states one-bro-skills; notes section. Flags: none blank; the pictures are the skill icons (no item stand-in needed). Sideways squares are small (25 px): the short band is the limit.
## Part 12 (tag 6932, `claude/og-onebro-mends`): THE ONE BRO TAB'S THREE MENDS (sitting 78's read of #2465) -- working (draft PR)
- 1. Bro's button is ONE rule (game/oneBro.js `oneBroNavSel`/`oneBroNavId`: `[data-nav="dashboard"]` while the one tab is live, else `hero`, which the frame's Menu wears): the coach's "Your quest" step and points tip (QuestCoach `broNav`, getters), the points arrow and its words (guideArrow), the points' bubbles (questFly `pointsFlySels`, pointsFly `broLive`); the harness `H.broNav(query)` for mp-onboarding and mp-pointsfly.
- 2. Where Points' x returns to is ONE field (oneBro.js `pointsBack`/`pointsBackTo`): set at the chip, consumed at the x, dropped when HeroExpanded's Points is left by any road; the flag `_pointsFromOneBro` and its ledger row are gone.
- 3. Bro's page ('hero') lights the one tab's button (BottomDashboard `litId` through `oneBroRailId`).
- Suite one-bro §6-8. Flags: the "Your quest" step's words still say "Your quests are in the Menu" (written for the frame) while it points at Bro under the former look; the gear lesson's arrow says "Tap Gear" at the button now named Bro. mp-pointstips and mp-firststeps still type `[data-nav="hero"]` (not run here).

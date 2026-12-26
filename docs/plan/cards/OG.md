# Card OG: the original look (the owner's messages of 2026-11-29)

Written by the orchestrator (part 47, 2026-11-29), committed by its session in PR 1. Block OG [[6920, 6939]] (`tools/dev/tag-blocks.json`, nextBlock 6940). The strong model. Each PR: ONE draft PR to main, its Pages PREVIEW to the orchestrator at once (line 5 of `docs/plan/status/ORC.md` on `claude/plan-orc`), then the READY line (the full head, the files, the four checks: test, playable, memory-budget, lint-build; what gave way; flags in plain words). The session does not merge. Status: `docs/plan/status/OG.md` (rides the work's commit).

## PURPOSE (the owner's own words, 2026-11-29, about 12:40 to 13:10 UTC, in the orchestrator's session, in this order)

1. *"I just want to restore the original dashboard (3 panel and shorter) with the navigation buttons on top."*
2. *"Also the former contextual gestures for resource harvesting were better and the buttons"*
3. (after the orchestrator gave the link https://brotown.net/?ui2=0&menus3=0&padskin=0&bighud=0&manual=4 and asked what is right and what they miss) *"Keep hud but move settings to top left bar. Move stat resource bars below hud. Move player name below hud. Instead of to right of it. Move weapon xp bar somewhere else. Make on screen displays like party count, quests, fully removable by tapping (can bring back in alerts button notification bell - put it below minimap)"*

4. (about 13:05 UTC, narrowing the first) *"Only revert the menu style to what you showed but keep new features like controller etc"*
5. (about 13:10 UTC, asked "Do you want to keep the two-button controls, with only harvesting moved back onto the Attack button?") *"Yes to 2 button controls. Yes harvest back to attack button. Keep magic and bow as joystick in place of attack button"*

## The readings (a lane's, checked in the code by PR 1)

- "The original dashboard" is `?ui2=0`: the nav row on top (Close, Gear, Bro, Quests, Codex, More, Ranks), Gear in three panels (bag | one card | Equipped). `menus3On()` needs `ui2FrameOn()`, so the new menus go with it (checked: `menus3Switch.js`). Not `?menus3=0` alone, not `?oneband=0`.
- The fourth message keeps every other new feature as today's default: the controller (`?padskin`), the big sizes (`?bighud`), the rim sprint, the HUD, the controls a phone chose.
- The fifth: the two-button controls stay (a phone's remembered choice never reset; the bow and the staff keep the stick where Attack is); in them the Attack button is the harvest button again (the orchestrator's reading: `ctxbuttons` off by default, its switch the way back; what that does to the TALK pill is checked and said).

## PR 1, tag 6920, `claude/og-former-look`: THE FORMER DASHBOARD IS THE DEFAULT

- [x] A phone with nothing remembered plays `?ui2=0` (`src/game/switches.js FORMER_LOOK`; `switches.js switchAddress`); `?ui2=1` the new frame and menus, remembered (`bt_newlook`); `?ui2=0` forgets.
- [x] Nothing of the new menus or frame deleted; padskin, bighud, rimsprint and the controls untouched.
- [x] The phone tests pinned to the new frame in ONE place (`harness.mjs` `_newLook`; `lookDefault: true` plays the default).
- [x] Suite `server/test/former-look.test.mjs`; phone test `mp-formerlook`; the switch table; `states.mjs` (`former-look`); UI-DESIGN-NOTES "The former dashboard, the default"; DECISIONS.md's dated line.

## PR 1b, tag 6922, `claude/og-harvest`: HARVESTING BACK ON THE ATTACK BUTTON IN THE TWO BUTTONS (the fifth message)

- [x] In two-button mode the Attack button is the harvest button again, the gesture on it; no separate CHOP / MINE / FISH / COOK button (`src/game/contextButton.js ctxHarvestLive`). The TALK pill: `?ctxbuttons=0` would take it away too, so harvest got its OWN switch, `?ctxharvest=1` (the brass button back); TALK stays. Suite `context-button` §10; `mp-contextbuttons` 4b plays the default.

## PR 2, tag 6923 (6921 reads as used on main: PR 1b's prose cites it), `claude/og-hud`: THE HUD (the third message, point by point)

- [x] (a) Settings from a button at the top bar's left end: a gear before LOGOUT (ZoneHeader.jsx; `?topgear=0`); More's road to Settings.
- [x] (b) the health, stamina and mana bars BELOW the character HUD: HP, MP, EN as Gear's card shows them (src/ui/hud/HudBelow.jsx; `?hudbelow=0`); kept in Gear's card too (flagged).
- [x] (c) the player's name BELOW the HUD, not to its right (HudBelow.jsx).
- [x] (d) the weapon's XP bar leaves the HUD: the top bar's middle while you earn (ZoneHeader.jsx's slot of v2.3.3695, the owner's own design; never both).
- [x] (e) the on-screen displays (the party's count, the quest tracker, the others of their kind: listed in the status) each go away with a tap and stay away (an x on each; `bt_hidden_displays`; `?tapaway=0`).
- [x] (f) an alerts bell BELOW THE MINIMAP brings them back (today's bell and feed reused if there is one): src/ui/hud/TapAway.jsx; notifBus's unread count and switch, More's Notifications page; sideways beside the minimap (no room under it).
- Upright AND sideways, a computer too (`data-esc`; `deskKeys.js` only if a key is added). Rules a module under `src/game/` with a suite; a phone test (`world: 'wheel'`, its lane). The fast lane's kind.

## Part 32, tag 6952, `claude/og-gatherbtn`: ATTACK'S FACE AT A RESOURCE (the owner, about 13:43 UTC 2026-12-02)

- [x] At a tree (rock, spot, fire) in reach the tool's picture on the weapon in hand's RAISED face, not the empty well; pressed only under a thumb; through the chop the weapon in hand's face, never the sword; the resource down or out of reach, the weapon's own face (`src/game/gatherFace.js`, `?toolface=0`; suite `gather-face`; phone test `mp-gatherbtn`; notes `docs/plan/census/OG-gatherbtn.md`).

## Part 36, tag 6956, `claude/og-padfit`: THE ATTACK DISC FITS ITS FRAME (the owner, about 15:05 UTC 2026-12-02)

- [x] *"Reduce size of right controller button / joystick to fit in controller body frame"*: the grown Attack disc's whole well inside the plate's leather, 2 px clear, upright and sideways, the tray and the steel (`src/game/bigHud.js` `padFitOf`, `bigAttack(L, want, fit)`; `?padfit=0`). Measured first: the well hung 10 px past the leather's BOTTOM at 430 (0.4 at the right). 78 to 67 px at 430. Suite `big-hud` 3b; phone test `mp-bighud` 5; notes `docs/plan/census/OG-padfit.md`.

## Part 36 job 2, tag 6957, `claude/og-headsize`: THE HUD's PORTRAIT ABOUT 15% SMALLER (the owner, about 15:05 UTC 2026-12-02)

- [x] *"Shrink the portrait of character in HUD by about 15%"*: the face's frame and the head at 0.85 from the HUD's top left; the bars, numbers and plate today's size, snug against the smaller frame, the plate's bare end rounded (`src/game/topBar.js` `HEAD_SIZE`, `barsGroup` `head`; `?headsize=0`). Not the dashboard's Bro portrait. Suite `hud-frame` 10; phone test `mp-hudframe`; notes `docs/plan/census/OG-headsize.md`.

## Part 39, tag 6927, `claude/og-stickoverlay`: THE LEFT STICK LEAVES NO GHOST (the owner, 23:03 UTC 2026-12-02)

- [x] *"the left joystick makes a weird effect after using it then pausing there's an overlay of some kind. Get rid of that effect"*: in the controller the moving stick (its PRESSED picture) was left at HALF strength over the resting one for 2 s after every lift (and at .92 under a thumb held still): two sticks a few px apart, the arrows and rings doubled. Now it shows only under a thumb, at full strength, and goes the instant the thumb lifts (`src/game/stickShow.js`; `?stickclean=0`). The sprint pool's ring (v2.3.7022) is kept and flagged. Suite `stick-show`; phone test `mp-stickoverlay`; notes `docs/plan/census/OG-stickmap.md`; pictures `docs/shots/og-stick-before.webp, og-stick-after.webp`.

## Part 39 job 2, tag 7101, `claude/og-minimap`: THE MINIMAP (the owner, 23:03 UTC 2026-12-02)

- [x] *"after rejoining the game the minimap is in expanded mode for some reason. Reduce the size of the expanded minimap frame so it's less disorienting. Also see if you can improve the quest indicator lines on the minimap"*: the touch that says "I'm back" no longer also opens the map (the minimap takes a press only 0.8 s after the world is up); on a phone the world map is a frame in the middle of the play area (about four fifths of its shorter side, the game round it, a tap outside closes it, the key folded to a chip; `?mapframe=0`); the world map's dashed quest and pin lines read as dashes (round ends paid for), clear of you and short of the star (`src/game/mapFrame.js`). Suite `map-frame`; phone tests `mp-minirejoin`, `mp-questlines`; notes `docs/plan/census/OG-stickmap.md`; pictures `docs/shots/og-map-*.webp`. OG's third block, 7100 to 7119.

## Part 40, tag 7113, `claude/dazzling-heisenberg-i67n5v`: THE BRO TAB'S MIDDLE CARD AS THE OWNER'S MOCKUP (the owner, about 12:00 UTC 2026-12-08, to the orchestrator)

- [x] *"Change layout of middle lane to match this mockup"* (a picture of the band: the bag, the middle card, Equipped): upright on Info, ELO, ATK and DEF a column at the card's left with large numbers, the bro at their right, no name line, a thin line, then Sword, Bow and Staff each its picture and its level, no box and no XP bar (`src/game/midCard.js`, `StatBadges.jsx StatColumn`, `OneBroCard.jsx LevelRow`; `?midcard=0`). The bag and Equipped already matched the mockup. Suite `mid-card`; phone test `mp-onebro` part 5; notes `docs/UI-DESIGN-NOTES.md` (the one Bro tab).

## Part 41, tag 7115, `claude/dazzling-heisenberg-i67n5v`: THE BRO AS TALL AS THE MOCKUP'S (the owner, about 21:45 UTC 2026-12-08, the live card beside the mockup)

- [ ] *"Found another problem the game does not look like the mockup for middle panel"*: part 40 sized the bro to the slot beside the column (45 px wide on a 390 phone, so 86 px of crop and about 70 px of bro under empty room); the mockup's bro fills the room above the line. Now his box is 52% as wide as the room is tall (`midCard.js FIG_ASPECT`), at the card's right edge, under the column (drawn above him) by its clear quarter at most (`BODY_SPAN`). Suite `mid-card` 2b, 2b2, 2f, 2i, 3c2; `mp-onebro`: the rows end before his body, he is as tall as the room.

## Part 42, tag 7116, `claude/keen-meitner-7pmmbe`: THE BRO TAB'S MIDDLE CARD AS THE SHOWCASE MOCKUP (the owner, 2026-12-11, three ChatGPT mockups of the whole game)

- [x] *"I like how this mockup looks. Tell me what you need from chatGPT (any prompt) if you can't make it fully replicated yourself"*, with the mockup's own words (*"Middle panel. This is where I'd start. Enlarge the character by approximately 50%. Remove the redundant character name and combat level. Replace the three boxed weapon-level cards with one compact, illustrated row. Give the character a subtle illuminated backdrop. Move detailed attributes and point allocation into Skills."*): Info and Skills one gold pill; Info the bro, as tall as the room, on a blue glow with a shadow at his feet, "Weapon levels" and the three weapons' pictures and levels under him; Skills a list of doors, Character (the body's stats, the shared Points), Sword, Bow, Staff (their pages, back to the list) and Life skills (the ten tiles as a page: the mockup had no room for them); sideways the same in the short band (`src/game/broShow.js`, `oneBro.js` the pages' backs, `dash/OneBroCard.jsx`; `?broshow=0` the card of part 41). No new art.
- [x] The same day, a second mockup: *"I also like this addition; on the left. Putting elo, attack, and def on the left hand side"* (ChatGPT's left variant): ELO, ATK and DEF a column at the bro's left on Info, each its word over a large number (16 px on a 390 x 844 phone, the floor 11), the bro beside it as tall as without it, a tap on ATK or DEF lighting what feeds it as before (`broShowInfo(w, h, stats)`, `StatBadges.jsx StatStack`); sideways a row over the weapons. Its other ideas: ATK and DEF already are the worker's ratings from the points, the gear and the weapon in hand, and a weapon swap already changes them; a green or red "what-if" from a bag item needs the worker's formula on the phone (a card of its own); "ELO independent of equipment" asked of the owner (ELO is the strength number made from ATK and DEF, their word of card OG).
- [x] The same day: *"Skip adding the "weapon levels" text to just enlargen the 3 primary weapon skill icons"*: no heading over the weapons; its room the row's (22 -> 37 px, the bro as tall), each picture as large as its third of the card (35 px on a 390 x 844 phone, 18 before), its level a tag on the picture's corner where beside does not fit (`broShowLevels`). Suite `bro-show`; phone test `mp-broshow`; `mp-onebro` plays part 41's card under `?broshow=0`; `states.mjs` `one-bro-character`; notes `docs/UI-DESIGN-NOTES.md` (the one Bro tab).

## Part 43, tag 7117, `claude/keen-meitner-7pmmbe`: SIDEWAYS, THE BAND OPEN: TWO SIDE PANELS (the owner, 2026-12-11, two mockups of the sideways screen)

- [x] *"Make landscape look like this"* (two ChatGPT mockups drawn over the game's own sideways screenshot): on a phone on its side with the band open, the world's two bars hold a panel each. Left: the Bro tab's Info card standing up (the pill, the bro on his glow, the HP, MP and EN bars, ELO, Attack and Defense a row each, a thin line, the three weapons; `OneBroCard` `side`, `StatBadges StatRows`, `sidePanels.js sideBroInfo`). Right: "Quest" with the bell, the quest you follow with its giver's face (`dash/SidePanels.jsx`; the bell `TapAway.jsx` from `sideBellBox`). The world: no HUD, no coach card for Mayor Bro (game.css `html.bt-side-panels`). The band: Inventory and Equipped half each with the mockup's heads, the five buttons its bottom row and the fold at their right (CSS: each row pinned where the other was). A bag item picked: a bar in the buttons' place, its name, its stats against what you wear ("Defense 9 → 12", green up, red down), Equip and the ✕ (`GearTab.jsx` `sideMode`, `barOn`). Only while both bars hold 84 px after the iPhone's insets, the band resting on its columns (folded or a page open: as before); `?sidepanels=0` the band as it was. Suite `side-panels`; phone test `mp-sidepanels`; `mp-broshow`'s and `mp-geartab`'s sideways parts play `?sidepanels=0` (the short band they test). The first phone run's three misses, mended: the Bro page open put the buttons over the cells (its page box reserves the buttons' row below now); a brand-new bro read "No quest right now" (the panel sends him to Mayor Bro until a tutorial quest is in, the coach's own rule); the test picked a tile with a click where a tile selects on a finger's lift. Not yet: the minimap into the right panel (the canvas covers the world alone: renderer work) and the whole-sheet preview ("your DEF with this on": the worker's sheet, a request of its own; not on-screen only).

- [x] v2.3.7100, the owner's answers after parts 42 and 43 merged together (#2654; the owner, 2026-12-13: *"Together"*, *"Merge. For elo \"keep\""*): ELO stays the strength number made of ATK and DEF, so better gear raises it (ChatGPT's mockup note "ELO should ignore equipment" is declined; `docs/UI-DESIGN-NOTES.md`, the dashboard's ELO line). Still open: the two optional ChatGPT pictures (part 44).

## Parts 44 and 45 (planned, the same mockups): THE SCREEN AND THE BAND

- (v2.3.7117: the band's restyle below was part 43, tag 7117, before the owner's sideways mockups took that number; it is part 45 now, tag 7118, and part 44 takes 7119 and a new block after.)

- Part 45, tag 7118, the band (*"Preserve the three-column layout and existing dock height. Remove individual boxes around navigation icons. Place labels beneath icons, with a gold underline indicating selection. Align inventory and equipment grids. Use subtle separators instead of competing container outlines."*): the row's buttons without their boxes, the word under the picture, a gold underline under the open one; the three panels without their outlines, a thin upright line between two; the bag's filter "All" with a down arrow; the Pet bar a plain row; the band's ground dark blue metal. No new art needed (CSS). Files: `src/ui/mobile/BottomDashboard.jsx` (the row), `dash/GearTab.jsx` (the panels), `dash/InventoryPanel.jsx` (the filter: AFTER card ARW's #2646 lands, which changes it), `OneBroCard.jsx PetBar`. A switch; `mp-onebro`/`mp-broshow` read it.
- Part 44, tags 7119 and on, the screen (*"Unify the HUD, controller and dock with dark blue brushed metal and gold accents. Replace the large welcome overlay with a compact, actionable quest tracker. Reduce the HUD footprint while enlarging the character portrait. Hide unused action sockets until they're needed."*), ONE system a PR: (a) the controller's empty top-row wells hidden, a weapon you do not own its grey picture in its well (the art exists: `public/ui/controls/wpn-*-grey.webp`); (b) the welcome card's place: a compact quest line under the HUD ("! Talk to Mayor Bro ›", a tap walks the guide as the card did), the tutorial's Skip kept in it; (c) the HUD: a round portrait in a gold ring, the three bars beside it; the minimap's "BroTown · Safe" on one line with a shield; (d) the controller's plate in dark blue metal with gold edges: today's steel plate recoloured on its palette (a blue ramp by its lightness tried here matched the mockup: the shape stays exact, no new art), 256 colours, the steel set's names and sizes (`src/data/padArt2.js`). Two pictures from ChatGPT are optional (a round HUD portrait ring; a dark-blue brushed-metal tile for the band), asked of the owner in part 42's session; without them, CSS.

## Part 46, tag 7240, 2026-12-13, the corner HUD and Ranks mockups

- [x] The portrait and three resource gauges share a steel case. This covers the portrait and gauges planned in part 44(c). The minimap and controller stay as they are.
- [x] Full-width standings, medal shields, portraits and a shortcut to an off-page rank. All Ranks opens four groups of illustrated boards. The existing Ranks data, five-place pages and player inspection are shared.
- [x] The previous layouts are available with `?hudring=0` and `?ranktiles=0`. Coverage in hud-frame, ranks-drum and mp-ringranks. The OG block continues at 7240–7259.

## Part 47, tag 7242, 2026-12-14, compact Points dashboard

- [x] Four tabs and two rows in the existing band, using live allocations and a separate Body shortcut. Keep the native comparison inside the band and show it on request. Preserve the draft and use the same review and server confirmation flow.
- [x] Coverage in point-draft, statsim, mp-pointstraining and mp-broshow. The existing pointstraining switch retains the older fallback.

## Part 48, tag 7243, 2026-12-14, dashboard menus

- [x] Bro Overview and Combat show the server's ELO, Attack and Defense. Overview follows the held weapon, Combat the inspected skill. Survival has its own shield and shows only the five character stats. Base DEF is the percentage.
- [x] Group the inventory filters in the left column. Give quests room for the full title and objective, and keep the route and tracking actions. Give the wider More labels room while the daily spin comes and goes.
- [x] Show one loot name per row and four drops per page. The item opens the exact roll and grade detail. Keep Info and Where, item links, the previous page on return, and all kill and shard rules.
- [x] Keep the current dashboard footprint, HUD, Points and Ranks. Coverage in bro-pages, mp-bropages, mp-geartab and mp-codexgrid.

## Part 49, tag 7244, 2026-12-15, screen corners

- [x] Join the portrait phone HUD and minimap in a single 101 px frame. Keep the map window at its original scale and put the location and safety message in one line below the gauges.
- [x] Extend both metal grips straight to the dashboard, including the full height of the extra button row. Keep the stick round, with the same touch positions and dashboard height.
- [x] Let the player fold the top bar and minimap into one plus button. Keep the setting through rotation and dashboard changes. Keep location banners and music active.
- [x] Cover the grips, HUD toggle, rotation and safety tap in mp-screencorners, the raised tray in mp-padskin and the alternate HUD in mp-hudframe.

## Part 50, tag 7245, 2026-12-15, combat skill badges

- [x] Give Sword, Bow and Staff the full available square under the character on Info. Put each level in a lower-right badge, keeping the unspent-points dot and the existing tap target.
- [x] Keep the dashboard height. On 320–353 px phones, use the 34 px inventory and equipment slots with tighter gaps to keep Info on screen.
- [x] Check the smallest and widest rows in bro-show and one-, two- and three-digit levels in mp-broshow. Tap the Bow badge and check that all three badges remain reachable at 320 px.

## What never changes

On-screen only: nothing under `server/src`, `.github/`, `src/networking/`; no gold, bag, login or wire code. The parked MN PRs (#2453 `claude/mn-card`, #2460 `claude/mn-trade`) are never touched.

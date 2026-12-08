# The state, read: every field of `S` and every top-of-file variable

v2.3.5030, card D of `docs/GRAND-PLAN.md` (step 5.3's census, as a document).

**This page is made by a machine.** `node tools/dev/state-census.mjs --write` makes it again from the code;
`--check` says whether it is still true; `--json` gives every row with its full lists of files and lines.
Do not edit it by hand: the one hand-made column lives in the script's `SUGGESTED` table.
It is a census, not a guard and not a ledger: card U makes the ledger files, a system at a time, from these rows.

## What counts as a row

1. **A top-level field of the state object**, written `S.<name>` or through an alias of `S`. A nested path
   (`S.player.x`, `S.rpg.inventory.push(...)`) is its top-level field's row.
2. **A variable at the top of a file under `src/` that holds state**: a `let` or `var`, or a `const` Map, Set,
   array or object that is changed after it is made.

How the machine reads that rule (it reads all 1403 `.js` and `.jsx` files under `src/` as syntax trees, so a
name in a comment or a string is never counted):

- **The state** is `<ref>.current`, where `<ref>` is any name or property spelt `stateRef` or `_gameState`
  (`props.stateRef`, `ctx.stateRef`, `window._gameState`).
- **An alias** is: a name given that value (`var S = stateRef.current`, under any name: `S2`, `_S`, `st`); a call
  of a function that returns it (`getState()`), or of a getter handed along (`getS()`); a parameter spelt `S`,
  plain or destructured from a component's props; and a parameter or prop of any name that some call the
  machine can follow hands the state to, across files.
  A parameter spelt `S` is NOT the state when every call the machine can follow hands it something plainly
  else (2 today: `rendering/lookArmour.js:420`, `rendering/sootMarks.js:57`).
- **A write** to a field is one of three kinds, counted apart:
  - *set*: `S.x = v`, `S.x += 1`, `S.x++`, `delete S.x`, `Object.assign(S, { x })`;
  - *inside*: `S.x.y = v`, `S.x[k] = v`, `S.x.push(v)` and the other changing calls (`pop shift unshift splice
    sort reverse fill copyWithin set add delete clear`), `S.x.length = 0`, `Object.assign(S.x, ...)`;
  - *through a name for the inside* (a file marked `~`): `var p = S.player; p.x = 1`; a loop's or a callback's
    element (`for (const m of S.monsters) m.hp = 0`); a parameter that a followed call hands an inside to.
    This kind is a "may write": the machine does not follow the order of statements.
- **A read** is any other `S.<name>`. A read that only feeds a write of the same field (`S.x = S.x || []`,
  `if (!S.x) S.x = []`) is not a reader.
- **A top-of-file variable** is a `let`, `var` or `const` declared at the top level of a module. A `const` is
  a row only when the code changes what it holds (a property written, a changing call, `delete`,
  `Object.assign`), in its own file or in a file that imports it. Every `let` and `var` is a row; the 211
  that are never changed after they are made (constants written with `var`) are listed apart, by name.

## The columns

- **born**: `first` is the state's first object (`ui/BroTown.jsx`, `useRef({...})`), with its line; `fly` is a
  field made on the fly, with the first line that sets it in its system's file; `never set` is a field the
  code only reads or only changes inside.
- **system (provisional)**: the folder and file. For a field, the file that sets it most (then changes it
  inside most, then reads it most). The system map is card B's; this column is a placeholder for it.
- **written by / read by**: the number of files when more than one, then the files (paths under `src/`),
  most touches first; `+n` is the rest (`--json` has them all).
- **marks** (marked, not judged):
  - `2+` written (set or changed inside) from two or more files; `2+~` only when writes through a name for
    the inside are counted;
  - `no-read` nothing under `src/` reads it; `no-read (tests)` the same, but a file under `tools/` or
    `server/test/` names it (the QA probes read `window._gameState`);
  - `no-set` nothing sets it: it is read, or changed inside, and never made;
  - `phase` it looks like a state machine's one field (step 5.3b): it is set to, or compared with, two or
    more different words, or its name ends in Phase, State, Mode, Stage or Status and it has one. The
    phases have a table of their own below;
  - `flag` it is only ever set to true or false: the smallest phase there is, if it is one.
- **written at (today)**: where the code writes it now, read off the code: `zone` (in the block around a
  call of `changeZone()`, or a function that block calls), `death` (around `S._dying = true`, in
  `applyLocalRespawn`, or a function they call), `rejoin` (in `wsClient.js`'s `case 'state_sync'`, in
  `rejoinClear`, or a function they call). It says the code runs there, not that the value is cleared.
- **should reset (suggested, not confirmed)**: the one column the machine cannot fill. One of `never` (it
  lives for the sitting), `zone` (it belongs to the place: a death's respawn and a dungeon's door change
  the zone too), `death` (it belongs to one life), `rejoin` (it is the phone's copy of what the worker
  holds, cleared at `state_sync` and said again); two joined by `+` mean both. `?` is a row nobody has
  read yet. These are a reader's suggestions for card U's ledger, where each is confirmed or changed.

## The state's fields

| field | born | system (provisional) | written by | read by | marks | written at (today) | should reset (suggested, not confirmed) |
|---|---|---|---|---|---|---|---|
| `_rendererKind` | never set | debug/DebugOverlay.jsx | - | debug/DebugOverlay.jsx | no-set | - | never |
| `_tickCount` | never set | debug/DebugOverlay.jsx | - | debug/DebugOverlay.jsx | no-set | - | never |
| `tickCount` | never set | debug/DebugOverlay.jsx | - | debug/DebugOverlay.jsx | no-set | - | never |
| `_abilityFx` | fly :713 | game/abilities.js | game/abilities.js | - | no-read | - | never |
| `_abilitySwingUntil` | fly :617 | game/abilities.js | 2: game/abilities.js, networking/wsClient.js | game/monsterCombat.js | 2+ | - | never |
| `_swingAng` | fly :715 | game/abilities.js | 2: game/abilities.js, game/monsterCombat.js | 2: game/swordFeel.js, rendering/systems/entityRenderer.js | 2+ | - | never |
| `_whirlWindup` | fly :636 | game/abilities.js | 4: game/abilities.js, game/zoneTransitions.js, networking/wsClient.js, ui/BroTown.jsx | 5: game/abilities.js, game/whirlCatch.js, rendering/systems/effectsRenderer.js, +2 | 2+ | zone | zone |
| `_acc` | fly :34 | game/accuracy.js | game/accuracy.js | game/accuracy.js | - | rejoin | rejoin |
| `_accState` | fly :84 | game/accuracy.js | game/accuracy.js | 2: ui/menus3/Menus3Feats.jsx, ui/mobile/dash/JourneyPanel.jsx | - | - | rejoin |
| `_achv` | fly :77 | game/achievements.js | 2: game/achievements.js, ui/panels/AchievementBanner.jsx | 13: game/achievements.js, ui/mobile/sheet/CharacterPage.jsx, ui/menus3/Menus3Feats.jsx, +10 | 2+ | - | rejoin |
| `_arenaInvolved` | fly :35 | game/arenaDoor.js | game/arenaDoor.js | 2: game/arenaDoor.js, ui/BroTown.jsx | flag | - | rejoin |
| `_arenaMatch` | fly :37 | game/arenaDoor.js | game/arenaDoor.js | 5: networking/wsClient.js, game/arenaDoor.js, game/controlVisibility.js, +2 | - | - | rejoin |
| `_arenaTournamentId` | fly :38 | game/arenaDoor.js | game/arenaDoor.js | - | no-read (tests) | - | rejoin |
| `_avatarArtHold` | never set | game/avatarHold.js | - | 3: game/avatarHold.js, game/farmTrip.js, ui/BroTown.jsx | no-set | - | never |
| `_bank` | fly :79 | game/bank.js | game/bank.js | 2: ui/panels/buildings/BankPanel.jsx, game/bank.js | - | - | rejoin |
| `_bankPending` | fly :66 | game/bank.js | game/bank.js | game/bank.js | - | - | rejoin |
| `_bodyPlaceDue` | fly :43 | game/bodyPlace.js | game/bodyPlace.js | game/bodyPlace.js | - | rejoin | rejoin |
| `_bodyPlacedAt` | fly :79 | game/bodyPlace.js | game/bodyPlace.js | - | no-read (tests) | - | never |
| `_bf` | fly :76 | game/bowFeel.js | 2: game/bowDraw.js~, game/bowFeel.js | 2: game/bowFeel.js, rendering/systems/bowFeelFx.js | 2+~ | - | zone |
| `_bfPose` | fly :167 | game/bowFeel.js | game/bowFeel.js | 2: rendering/systems/entityRenderer.js, game/bowFeel.js | - | - | never |
| `_bowShotAt` | fly :248 | game/bowFeel.js | 3: game/bowFeel.js, game/monsterCombat.js, ui/BroTown.jsx | 2: rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js | 2+ | - | never |
| `_camFollow` | fly :91 | game/cameraFollow.js | game/cameraFollow.js | game/cameraFollow.js | - | - | ? |
| `_diceAskAt` | fly :85 | game/chat.js | game/chat.js | game/dice.js | - | - | never |
| `chatBubbles` | first :1176 | game/chat.js | 4: game/chat.js, game/interactions.js, ui/mobile/ChatBubble.jsx, game/stateCleanup.js | 3: game/stateCleanup.js, rendering/leaves/entity-social.js, rendering/systems/effectsRenderer.js | 2+ | - | never |
| `chatLog` | first :1166 | game/chat.js | 11: game/chat.js, networking/gameEvents.js, networking/wsClient.js, ui/mobile/ChatBubble.jsx, game/achievements.js, +6 | 7: game/chat.js, networking/wsClient.js, networking/gameEvents.js, +4 | 2+ | zone, death | never |
| `_serverMuteNames` | fly :213 | game/chatMute.js | game/chatMute.js | - | no-read | - | rejoin |
| `_serverMutes` | fly :212 | game/chatMute.js | game/chatMute.js | - | no-read | - | rejoin |
| `_climb` | fly :108 | game/climbActions.js | 2: game/climbActions.js, ui/BroTown.jsx | 5: game/climbActions.js, rendering/systems/entityRenderer.js, ui/BroTown.jsx, +2 | 2+ | - | zone |
| `_climbDrop` | fly :155 | game/climbActions.js | 2: game/climbActions.js, ui/BroTown.jsx | 3: game/climbActions.js, game/jump.js, ui/BroTown.jsx | 2+ | - | zone |
| `_nearChest` | fly :157 | game/climbActions.js | 2: game/climbActions.js, ui/BroTown.jsx | 3: game/climbActions.js, game/desktopControls.js, ui/BroTown.jsx | 2+ | - | zone |
| `_pushY` | fly :119 | game/climbActions.js | game/climbActions.js | game/climbActions.js | - | - | never |
| `_riseChestAsk` | fly :263 | game/climbActions.js | game/climbActions.js | game/climbActions.js | - | - | rejoin |
| `_riseChestGot` | fly :280 | game/climbActions.js | game/climbActions.js | game/climbActions.js | - | - | never |
| `_riseCross` | fly :78 | game/climbActions.js | 2: game/climbActions.js, ui/BroTown.jsx | 2: game/climbActions.js, ui/BroTown.jsx | 2+ | - | zone |
| `_arrowSnaps` | fly :1160 | game/combatHelpers.js | 2: game/combatHelpers.js, rendering/systems/effectsRenderer.js~ | 2: game/combatHelpers.js, rendering/systems/effectsRenderer.js | 2+~ | - | zone |
| `_climbNoteAt` | fly :751 | game/combatHelpers.js | game/combatHelpers.js | game/combatHelpers.js | - | - | never |
| `_dazeNoteAt` | fly :812 | game/combatHelpers.js | game/combatHelpers.js | game/combatHelpers.js | - | - | never |
| `_debrisBursts` | fly :911 | game/combatHelpers.js | 7: game/combatHelpers.js, game/wheelBreak.js, rendering/monsterDeathFx.js, rendering/systems/effectsRenderer.js~, rendering/wheelObjects.js, +2 | 5: game/combatHelpers.js, game/wheelBreak.js, rendering/hitMaterialFx.js, +2 | 2+ | zone | zone |
| `_dmgFromMonster` | fly :531 | game/combatHelpers.js | game/combatHelpers.js | game/combatHelpers.js | - | - | zone |
| `_offlineNoteAt` | fly :781 | game/combatHelpers.js | game/combatHelpers.js | game/combatHelpers.js | - | - | never |
| `_peerDmgLastRel` | fly :359 | game/combatHelpers.js | game/combatHelpers.js | game/combatHelpers.js | - | - | zone |
| `_peerDmgQueue` | fly :328 | game/combatHelpers.js | game/combatHelpers.js | game/combatHelpers.js | - | - | zone |
| `_peerDmgZone` | fly :360 | game/combatHelpers.js | game/combatHelpers.js | game/combatHelpers.js | - | - | never |
| `_propMarks` | fly :1083 | game/combatHelpers.js | 2: game/combatHelpers.js, rendering/systems/effectsRenderer.js~ | 2: game/combatHelpers.js, rendering/systems/effectsRenderer.js | 2+~ | - | zone |
| `_staffCrashes` | fly :1067 | game/combatHelpers.js | 3: game/combatHelpers.js, game/zoneTransitions.js, rendering/staffCastFx.js~ | 2: game/combatHelpers.js, rendering/staffCastFx.js | 2+ | zone | zone |
| `_staggerNoteAt` | fly :831 | game/combatHelpers.js | 2: game/combatHelpers.js, networking/gameEvents.js | game/combatHelpers.js | 2+ | - | never |
| `groundSplatter` | first :1280 | game/combatHelpers.js | 4: game/combatHelpers.js, game/monsterCombat.js, game/stateCleanup.js, rendering/systems/effectsRenderer.js~ | 4: game/combatHelpers.js, game/monsterCombat.js, game/renderFrame.js, +1 | 2+ | - | zone |
| `_realtimeStatus` | fly :39 | game/connectionDoor.js | game/connectionDoor.js | 6: networking/wsClient.js, ui/panels/InfoPanel.jsx, game/tradeSlot.js, +3 | phase | rejoin | rejoin |
| `_dailyRewards` | fly :244 | game/dailyRewards.js | game/dailyRewards.js | - | no-read | - | rejoin |
| `_deathCard` | fly :61 | game/deathCard.js | game/deathCard.js | game/deathCard.js | - | zone, death | death |
| `_dblTap` | fly :219 | game/desktopControls.js | 2: game/deskCombos.js~, game/desktopControls.js | game/desktopControls.js | 2+~ | - | never |
| `_dblTapRolls` | fly :221 | game/desktopControls.js | game/desktopControls.js | - | no-read (tests) | - | never |
| `_eTalkHints` | fly :376 | game/desktopControls.js | game/desktopControls.js | - | no-read (tests) | - | never |
| `_interactNow` | fly :188 | game/desktopControls.js | game/desktopControls.js | ui/BroTown.jsx | - | - | never |
| `_isDesktop` | fly :190 | game/desktopControls.js | game/desktopControls.js | 2: ui/BroTown.jsx, ui/mobile/FarmBedPrompt.jsx | - | - | never |
| `keys` | first :1160 | game/desktopControls.js | game/desktopControls.js | 3: game/desktopControls.js, game/jumpActions.js, ui/BroTown.jsx | - | - | never |
| `_dodgeFlash` | fly :156 | game/dodge.js | game/dodge.js | - | no-read (tests) | - | never |
| `_dodgeRoll` | first :1243 | game/dodge.js | 2: game/dodge.js, ui/BroTown.jsx | 12: ui/BroTown.jsx, rendering/systems/entityRenderer.js, game/desktopControls.js, +9 | 2+ | - | zone |
| `_hasDodged` | fly :155 | game/dodge.js | game/dodge.js | ui/BroTown.jsx | flag | - | never |
| `_lungeIFramesUntil` | fly :220 | game/dodge.js | game/dodge.js | - | no-read | - | never |
| `_stuckNoteAt` | fly :87 | game/dodge.js | game/dodge.js | game/dodge.js | - | - | never |
| `respawnTimer` | first :1301 | game/dodge.js | 4: game/dodge.js, game/monsterCombat.js, game/respawn.js, ui/BroTown.jsx | 2: game/monsterCombat.js, game/projectiles.js | 2+ | zone, death | never |
| `_dlCredits` | fly :180 | game/dropLines.js | game/dropLines.js | game/dropLines.js | - | - | zone |
| `_dropLines` | fly :181 | game/dropLines.js | 3: game/dropLines.js, rendering/dropLines.js~, game/zoneTransitions.js | 2: game/dropLines.js, rendering/dropLines.js | 2+ | zone | zone |
| `_activeDuel` | fly :54 | game/duelDoor.js | game/duelDoor.js | 5: networking/gameEvents.js, game/duelPending.js, networking/wsClient.js, +2 | - | rejoin | rejoin |
| `_inDuel` | fly :53 | game/duelDoor.js | 2: game/duelPending.js~, game/duelDoor.js | 14: game/duelPending.js, game/projectiles.js, rendering/systems/entityRenderer.js, +11 | 2+~ | rejoin | rejoin |
| `_wheelDungeonOpening` | fly :127 | game/dungeonArt.js | 2: game/dungeonArt.js, networking/gameEvents.js | 4: game/dungeonArt.js, game/wheelDungeons.js, networking/gameEvents.js, +1 | 2+ | - | zone |
| `_dungeonClear` | fly :36 | game/dungeonClear.js | game/dungeonClear.js | 2: game/dungeonClear.js, rendering/arenaWorld.js | - | - | zone |
| `_dungeonComplete` | fly :52 | game/dungeonDoor.js | game/dungeonDoor.js | 2: game/dungeonDoor.js, game/dungeonWaves.js | - | zone, death | zone+rejoin |
| `_inCustomDungeon` | fly :51 | game/dungeonDoor.js | game/dungeonDoor.js | game/dungeonWaves.js | - | zone, death | zone+rejoin |
| `_inDungeon` | fly :50 | game/dungeonDoor.js | game/dungeonDoor.js | 5: game/zoneTransitions.js, debug/report.js, game/dungeonDoor.js, +2 | - | zone, death | zone+rejoin |
| `_customDungeonConfig` | fly :90 | game/dungeonWaves.js | 6: game/dungeonWaves.js, networking/gameEvents.js, game/respawn.js, game/wheelDungeons.js, game/zoneTransitions.js, +1 | game/dungeonWaves.js | 2+ | zone, death | zone+rejoin |
| `_deathStart` | fly :40 | game/dyingDoor.js | game/dyingDoor.js | 5: rendering/systems/entityRenderer.js, ui/BroTown.jsx, game/lifeSkillRewards.js, +2 | - | zone, death | death |
| `_dying` | fly :39 | game/dyingDoor.js | game/dyingDoor.js | 26: networking/gameEvents.js, ui/BroTown.jsx, rendering/systems/entityRenderer.js, +23 | flag | zone, death | death |
| `_burnUntil` | fly :201 | game/elemHits.js | game/elemHits.js | rendering/systems/effectsRenderer.js | - | - | zone |
| `_chillUntil` | fly :195 | game/elemHits.js | game/elemHits.js | 2: game/elemHits.js, rendering/systems/effectsRenderer.js | - | - | zone |
| `_dazeUntil` | fly :204 | game/elemHits.js | game/elemHits.js | 2: game/elemHits.js, rendering/systems/effectsRenderer.js | - | - | zone |
| `_fractureStacks` | fly :218 | game/elemHits.js | game/elemHits.js | rendering/systems/effectsRenderer.js | - | - | zone |
| `_fractureUntil` | fly :217 | game/elemHits.js | game/elemHits.js | rendering/systems/effectsRenderer.js | - | - | zone |
| `_frozenAt` | fly :198 | game/elemHits.js | game/elemHits.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_frozenUntil` | fly :198 | game/elemHits.js | game/elemHits.js | 2: game/elemHits.js, rendering/systems/effectsRenderer.js | - | - | zone |
| `_gust` | fly :238 | game/elemHits.js | 2: game/elemHits.js, ui/BroTown.jsx | 2: ui/BroTown.jsx, game/elemHits.js | 2+ | - | zone |
| `_gustAng` | fly :236 | game/elemHits.js | 2: game/elemHits.js, networking/gameEvents.js | rendering/systems/effectsRenderer.js | 2+ | - | never |
| `_gustAt` | fly :235 | game/elemHits.js | 2: game/elemHits.js, networking/gameEvents.js | rendering/systems/effectsRenderer.js | 2+ | - | never |
| `_poisonUntil` | fly :210 | game/elemHits.js | game/elemHits.js | rendering/systems/effectsRenderer.js | - | - | zone |
| `_shockAt` | fly :222 | game/elemHits.js | game/elemHits.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_shockFrom` | fly :226 | game/elemHits.js | game/elemHits.js | rendering/systems/effectsRenderer.js | - | - | zone |
| `_shockUntil` | fly :221 | game/elemHits.js | game/elemHits.js | rendering/systems/effectsRenderer.js | - | - | zone |
| `_slowMult` | fly :214 | game/elemHits.js | game/elemHits.js | game/elemHits.js | - | - | never |
| `_slowUntil` | fly :215 | game/elemHits.js | game/elemHits.js | 2: game/elemHits.js, rendering/systems/effectsRenderer.js | - | - | zone |
| `_soakUntil` | fly :209 | game/elemHits.js | game/elemHits.js | rendering/systems/effectsRenderer.js | - | - | zone |
| `_stuckUntil` | fly :200 | game/elemHits.js | game/elemHits.js | 2: game/elemHits.js, rendering/systems/effectsRenderer.js | - | - | zone |
| `_thornUntil` | fly :219 | game/elemHits.js | game/elemHits.js | rendering/systems/effectsRenderer.js | - | - | zone |
| `_wardAt` | fly :193 | game/elemHits.js | game/elemHits.js | rendering/systems/entityRenderer.js | - | - | never |
| `_wardElem` | fly :193 | game/elemHits.js | game/elemHits.js | rendering/systems/entityRenderer.js | - | - | never |
| `_wardPct` | fly :193 | game/elemHits.js | game/elemHits.js | - | no-read | - | never |
| `_wobbleFrom` | fly :207 | game/elemHits.js | game/elemHits.js | 2: game/elemHits.js, rendering/systems/effectsRenderer.js | - | - | zone |
| `_wobbleUntil` | fly :207 | game/elemHits.js | game/elemHits.js | 2: game/elemHits.js, rendering/systems/effectsRenderer.js | - | - | zone |
| `_farmLeaving` | fly :95 | game/farmTrip.js | 2: game/farmTrip.js, game/wheelTownDoors.js | game/farmTrip.js | 2+ | zone | zone |
| `_farmAskedAt` | fly :136 | game/farmWalk.js | game/farmWalk.js | game/farmWalk.js | - | - | never |
| `_farmLastSeed` | fly :211 | game/farmWalk.js | 2: game/farmWalk.js, game/townWork.js | game/farmWalk.js | 2+ | - | never |
| `_farmLastStep` | fly :213 | game/farmWalk.js | 2: game/farmWalk.js, game/townWork.js | game/farmFeedback.js | 2+ | - | never |
| `_farmSeedPick` | fly :78 | game/farmWalk.js | game/farmWalk.js | game/farmWalk.js | - | - | never |
| `_farmSteps` | fly :203 | game/farmWalk.js | 2: game/farmWalk.js, game/townWork.js | 2: game/farmWalk.js, game/townWork.js | 2+ | - | never |
| `_farmWork` | fly :109 | game/farmWalk.js | 4: game/farmWalk.js, game/townWork.js, rendering/farmWorld.js~, game/zoneTransitions.js | 9: ui/BroTown.jsx, rendering/systems/entityRenderer.js, game/farmWalk.js, +6 | 2+ | zone | zone |
| `_nearBed` | fly :107 | game/farmWalk.js | game/farmWalk.js | 4: game/desktopControls.js, game/farmWalk.js, ui/mobile/FarmBedPrompt.jsx, +1 | - | - | zone |
| `_dealtAt` | fly :136 | game/fightFood.js | game/fightFood.js | 4: game/fightFood.js, game/pinSlots.js, game/pointsTips.js, +1 | - | - | never |
| `_instantHealAt` | fly :90 | game/fightFood.js | game/fightFood.js | game/fightFood.js | - | - | never |
| `_pvpAt` | fly :75 | game/fightFood.js | game/fightFood.js | 3: game/fightFood.js, game/pinSlots.js, ui/BroTown.jsx | - | - | never |
| `_fishBoard` | fly :74 | game/fishWeigh.js | game/fishWeigh.js | 3: game/fishWeigh.js, ui/mobile/dash/FishBoard.jsx, ui/mobile/dash/RankStandings.jsx | - | - | rejoin |
| `_freeShots` | fly :68 | game/freeAttack.js | game/freeAttack.js | - | no-read (tests) | - | ? |
| `_shieldCdUntil` | fly :48 | game/guardBreak.js | 2: game/guardBreak.js, ui/BroTown.jsx | 5: ui/panels/ShieldButton.jsx, game/guardDoor.js, game/playerActions.js, +2 | 2+ | - | death |
| `_shieldUp` | fly :65 | game/guardDoor.js | game/guardDoor.js | 21: ui/BroTown.jsx, game/shieldToggle.js, ui/panels/ShieldButton.jsx, +18 | flag | - | death |
| `_extraction` | fly :79 | game/harvestDoor.js | 6: ui/ExtractionSwipeLayer.jsx~, game/lifeSkillRewards.js, rendering/systems/effectsRenderer.js~, game/gesturePose.js~, game/harvestDoor.js, +1 | 27: ui/BroTown.jsx, game/lifeSkillRewards.js, rendering/systems/entityRenderer.js, +24 | 2+ | - | zone |
| `_heapBurnSentAt` | fly :40 | game/heapBurn.js | game/heapBurn.js | game/heapBurn.js | - | - | never |
| `_heapBurnUntil` | fly :38 | game/heapBurn.js | game/heapBurn.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_shotEnds` | fly :155 | game/hitSounds.js | game/hitSounds.js | game/hitSounds.js | - | - | zone |
| `_dead` | never set | game/interactions.js | - | 3: game/interactions.js, game/poseDoor.js, ui/panels/blockFlash.js | no-set | - | never |
| `_emoteAt` | fly :35 | game/interactions.js | game/interactions.js | game/interactions.js | - | - | never |
| `_emoteMove` | fly :86 | game/interactions.js | game/interactions.js | 3: rendering/emoteFx.js, game/interactions.js, game/townsfolkReact.js | - | - | never |
| `emote` | first :1233 | game/interactions.js | game/interactions.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_dropLast` | fly :95 | game/itemDrop.js | game/itemDrop.js | - | no-read | - | never |
| `_jump` | fly :277 | game/jump.js | 2: game/jumpActions.js, game/jump.js | 10: game/climbActions.js, ui/BroTown.jsx, rendering/systems/entityRenderer.js, +7 | 2+ | - | zone |
| `_jumpLandAt` | fly :293 | game/jump.js | game/jump.js | 3: game/jump.js, game/padHeld.js, ui/panels/JumpButton.jsx | - | - | never |
| `_jumpOver` | fly :291 | game/jump.js | game/jump.js | 2: game/jump.js, ui/BroTown.jsx | - | - | zone |
| `_flipCount` | fly :131 | game/jumpActions.js | game/jumpActions.js | - | no-read (tests) | - | never |
| `_jumpCount` | fly :87 | game/jumpActions.js | game/jumpActions.js | ui/panels/JumpButton.jsx | - | - | never |
| `_jumpLandFx` | fly :154 | game/jumpActions.js | game/jumpActions.js | rendering/jumpFx.js | - | - | never |
| `_jumpWhy` | fly :72 | game/jumpActions.js | game/jumpActions.js | ui/panels/JumpButton.jsx | - | - | never |
| `_lastFlip` | fly :132 | game/jumpActions.js | game/jumpActions.js | - | no-read (tests) | - | never |
| `_lastJumpRun` | fly :166 | game/jumpActions.js | game/jumpActions.js | - | no-read (tests) | - | never |
| `_killXpFlewAt` | fly :88 | game/killXp.js | game/killXp.js | game/killXp.js | - | - | never |
| `_killXpKillAt` | fly :81 | game/killXp.js | game/killXp.js | - | no-read (tests) | - | never |
| `_killXpWait` | fly :87 | game/killXp.js | game/killXp.js | game/killXp.js | - | - | zone |
| `_latchAwayAt` | fly :96 | game/latch.js | game/latch.js | game/latch.js | - | - | ? |
| `_latchEnd` | fly :99 | game/latch.js | game/latch.js | - | no-read (tests) | - | ? |
| `_latchHoldAt` | fly :177 | game/latch.js | game/latch.js | game/latch.js | - | - | ? |
| `_latchId` | fly :98 | game/latch.js | game/latch.js | 5: game/latch.js, game/aimMarks.js, game/bowSpecialNow.js, +2 | - | - | ? |
| `_latchPhase` | fly :97 | game/latch.js | game/latch.js | 3: game/latch.js, ui/panels/ChargeButton.jsx, ui/panels/SpecialButton.jsx | phase | - | ? |
| `_levelUpFlash` | fly :79 | game/levelCelebration.js | 2: game/levelCelebration.js, game/stateCleanup.js | rendering/systems/effectsRenderer.js | 2+ | - | never |
| `_gatherHitSeq` | fly :258 | game/lifeSkillRewards.js | game/lifeSkillRewards.js | game/lifeSkillRewards.js | - | - | never |
| `_lastHarvestOkAt` | fly :553 | game/lifeSkillRewards.js | game/lifeSkillRewards.js | ui/deskTeach.js | - | - | never |
| `_strikeShown` | fly :586 | game/lifeSkillRewards.js | game/lifeSkillRewards.js | game/lifeSkillRewards.js | - | - | ? |
| `player` | first :1144 | game/lifeSkillRewards.js | 20: game/zoneTransitions.js~, ui/BroTown.jsx, game/monsterCombat.js, game/lifeSkillRewards.js, game/wheelHome.js~, +15 | 163: networking/gameEvents.js, ui/BroTown.jsx, networking/wsClient.js, +160 | 2+ | zone, death | never |
| `_mc` | fly :332 | game/manualCombat.js | game/manualCombat.js | 4: game/manualCombat.js, game/swordFeel.js, ui/BroTown.jsx, +1 | - | - | never |
| `_codex` | fly :37 | game/monsterCodex.js | 2: game/monsterCodex.js, ui/panels/NewMonsterCard.jsx~ | 8: game/monsterCodex.js, game/achievements.js, ui/menus3/Menus3Codex.jsx, +5 | 2+~ | - | rejoin |
| `_bowShotAng` | fly :2017 | game/monsterCombat.js | game/monsterCombat.js | rendering/systems/entityRenderer.js | - | - | never |
| `_bowSight` | fly :1596 | game/monsterCombat.js | game/monsterCombat.js | 4: rendering/systems/effectsRenderer.js, game/monsterCombat.js, game/playerActions.js, +1 | - | - | never |
| `_bowSpecialQueued` | fly :1838 | game/monsterCombat.js | 2: game/monsterCombat.js, game/playerActions.js | 2: game/monsterCombat.js, ui/panels/SpecialButton.jsx | 2+ | - | never |
| `_cursedUntil` | fly :1030 | game/monsterCombat.js | game/monsterCombat.js | 2: ui/BroTown.jsx, game/monsterCombat.js | - | - | death |
| `_deathDrops` | first :1286 | game/monsterCombat.js | 3: game/monsterCombat.js, game/zoneTransitions.js, ui/BroTown.jsx | 2: game/zoneTransitions.js, ui/BroTown.jsx | 2+ | zone | never |
| `_hitFlash` | fly :692 | game/monsterCombat.js | 3: game/monsterCombat.js, game/projectiles.js, networking/gameEvents.js | rendering/systems/entityRenderer.js | 2+ | - | never |
| `_killSlowmo` | fly :461 | game/monsterCombat.js | 2: game/monsterCombat.js, ui/BroTown.jsx | game/monsterCombat.js | 2+ | - | never |
| `_killSlowmoDuration` | never set | game/monsterCombat.js | - | game/monsterCombat.js | no-set | - | never |
| `_ownCollisionRecent` | fly :2579 | game/monsterCombat.js | 2: game/monsterCombat.js, game/projectiles.js | networking/gameEvents.js | 2+ | - | never |
| `_ownSpecialRecent` | fly :2747 | game/monsterCombat.js | game/monsterCombat.js | networking/gameEvents.js | - | - | never |
| `_playerStunUntil` | fly :695 | game/monsterCombat.js | game/monsterCombat.js | 6: game/abilities.js, game/jumpActions.js, game/monsterCombat.js, +3 | - | - | death |
| `_propSwingAt` | fly :2173 | game/monsterCombat.js | game/monsterCombat.js | game/monsterCombat.js | - | - | never |
| `_pvpThreat` | fly :3321 | game/monsterCombat.js | 2: game/monsterCombat.js, game/projectiles.js | - | 2+, no-read | - | never |
| `_rpgSaveTimer` | fly :3500 | game/monsterCombat.js | game/monsterCombat.js | game/monsterCombat.js | - | - | never |
| `_staffCadenceMs` | fly :2011 | game/monsterCombat.js | game/monsterCombat.js | rendering/staffCastFx.js | - | - | never |
| `_staffCastAng` | fly :2010 | game/monsterCombat.js | 2: game/monsterCombat.js, game/playerActions.js | 2: rendering/staffCastFx.js, rendering/systems/entityRenderer.js | 2+ | - | never |
| `_staffCastAt` | fly :2009 | game/monsterCombat.js | 2: game/monsterCombat.js, game/playerActions.js | 3: rendering/staffCastFx.js, rendering/systems/entityRenderer.js, game/monsterCombat.js | 2+ | - | never |
| `_staffCastBig` | fly :2012 | game/monsterCombat.js | 2: game/monsterCombat.js, game/playerActions.js | 2: rendering/systems/entityRenderer.js, rendering/staffCastFx.js | 2+ | - | never |
| `_swingBcastPending` | fly :2038 | game/monsterCombat.js | 2: game/monsterCombat.js, game/playerActions.js | game/monsterCombat.js | 2+, flag | - | never |
| `_swingCleanupPending` | fly :98 | game/monsterCombat.js | game/monsterCombat.js | game/monsterCombat.js | flag | - | ? |
| `_swingSfxKey` | fly :2044 | game/monsterCombat.js | 2: game/monsterCombat.js, game/playerActions.js | game/monsterCombat.js | 2+ | - | never |
| `_swingSfxPending` | fly :2045 | game/monsterCombat.js | 4: game/monsterCombat.js, game/playerActions.js, game/shieldToggle.js, ui/BroTown.jsx | game/monsterCombat.js | 2+, flag | - | never |
| `isSwinging` | first :1273 | game/monsterCombat.js | 6: game/monsterCombat.js, game/playerActions.js, game/abilities.js, game/climbActions.js, game/shieldToggle.js, +1 | 10: rendering/systems/effectsRenderer.js, game/monsterCombat.js, ui/BroTown.jsx, +7 | 2+, flag | - | never |
| `lastDamageTaken` | first :1299 | game/monsterCombat.js | 3: game/monsterCombat.js, networking/gameEvents.js, game/projectiles.js | 9: ui/BroTown.jsx, game/shieldToggle.js, rendering/systems/entityRenderer.js, +6 | 2+ | - | never |
| `_monNoiseAt` | fly :72 | game/monsterNoises.js | game/monsterNoises.js | game/monsterNoises.js | - | - | never |
| `_nmlAskAgain` | fly :415 | game/nmlAsk.js | game/nmlAsk.js | game/nmlAsk.js | - | - | never |
| `_nmlAsked` | fly :180 | game/nmlAsk.js | game/nmlAsk.js | game/nmlAsk.js | - | - | zone |
| `_nmlAskedAt` | fly :189 | game/nmlAsk.js | game/nmlAsk.js | game/nmlAsk.js | - | - | never |
| `_nmlAskMarks` | fly :135 | game/noMansLand.js | 2: game/noMansLand.js, rendering/systems/entityRenderer.js | 2: rendering/systems/entityRenderer.js, game/noMansLand.js | 2+ | - | never |
| `_nmlConfiscatedAt` | fly :306 | game/noMansLand.js | game/noMansLand.js | networking/wsClient.js | - | - | never |
| `_nmlLevel` | fly :214 | game/noMansLand.js | game/noMansLand.js | - | no-read (tests) | - | zone |
| `_nmlLockAskAt` | fly :144 | game/noMansLand.js | game/noMansLand.js | game/noMansLand.js | - | - | never |
| `_nmlLocks` | fly :113 | game/noMansLand.js | game/noMansLand.js | game/noMansLand.js | - | - | rejoin |
| `_nmlSelf` | fly :261 | game/noMansLand.js | game/noMansLand.js | 2: game/nmlAsk.js, game/plateSafety.js | - | - | rejoin |
| `_party` | fly :35 | game/partyDoor.js | game/partyDoor.js | 15: rendering/systems/entityRenderer.js, ui/menus3/Menus3Roster.jsx, ui/panels/buildings/WheelHallPanel.jsx, +12 | - | rejoin | rejoin |
| `_mapPins` | fly :107 | game/pinSlots.js | game/pinSlots.js | game/pinSlots.js | - | - | never |
| `_burstMsgAt` | fly :768 | game/playerActions.js | game/playerActions.js | game/playerActions.js | - | - | never |
| `_hasUsedSwipe` | fly :284 | game/playerActions.js | 2: game/playerActions.js, ui/BroTown.jsx | ui/mobile/QuestCoach.jsx | 2+, flag | - | never |
| `_iceAttack` | fly :689 | game/playerActions.js | game/playerActions.js | - | no-read, flag | - | zone |
| `_lastBurstAt` | fly :776 | game/playerActions.js | game/playerActions.js | 2: ui/mobile/ElementBurstButton.jsx, game/playerActions.js | - | - | never |
| `_lastSwipe` | fly :283 | game/playerActions.js | game/playerActions.js | 4: ui/panels/SpecialButton.jsx, game/monsterCombat.js, ui/BroTown.jsx, +1 | - | - | never |
| `_shieldStamina` | never set | game/playerActions.js | - | game/playerActions.js | no-set | - | death |
| `_specialAttack` | fly :101 | game/playerActions.js | 3: game/playerActions.js, game/abilities.js, game/monsterCombat.js | 4: game/monsterCombat.js, rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js, +1 | 2+, flag | - | zone |
| `shieldActive` | first :1303 | game/playerActions.js | 2: game/playerActions.js, game/shieldToggle.js | - | 2+, no-read | - | death |
| `swingTimer` | first :1267 | game/playerActions.js | 3: game/abilities.js, game/playerActions.js, game/monsterCombat.js | 10: game/monsterCombat.js, rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js, +7 | 2+ | - | never |
| `_pointsResetAskedAt` | fly :61 | game/pointsReset.js | game/pointsReset.js | game/pointsReset.js | - | - | rejoin |
| `_pose` | fly :55 | game/poseDoor.js | 3: game/moveSounds.js~, game/poseDoor.js, game/interactions.js | 7: game/interactions.js, rendering/emoteFx.js, game/ride.js, +4 | 2+ | rejoin | zone+rejoin |
| `_mail` | fly :106 | game/postOffice.js | game/postOffice.js | game/postOffice.js | - | - | never |
| `_mapWatchSent` | fly :139 | game/presence2.js | game/presence2.js | - | no-read | - | never |
| `_onlineAt` | fly :107 | game/presence2.js | game/presence2.js | game/presence2.js | - | - | never |
| `_shotImpacts` | fly :1099 | game/projectiles.js | 2: game/projectiles.js, rendering/monsterShotFx.js~ | 2: game/projectiles.js, rendering/monsterShotFx.js | 2+~ | - | zone |
| `dmgNumbers` | first :1274 | game/projectiles.js | 4: rendering/systems/effectsRenderer.js~, ui/BroTown.jsx~, game/combatHelpers.js, game/projectiles.js | 7: ui/BroTown.jsx, game/combatHelpers.js, game/monsterCombat.js, +4 | 2+ | - | zone |
| `_pvpSwSent` | fly :65 | game/pvpSwing.js | game/pvpSwing.js | game/pvpSwing.js | - | - | never |
| `_pvpSwSentBy` | fly :55 | game/pvpSwing.js | game/pvpSwing.js | game/pvpSwing.js | - | - | never |
| `_qcNextPoll` | fly :39 | game/questComplete.js | game/questComplete.js | game/questComplete.js | - | - | never |
| `_qcSeen` | fly :51 | game/questComplete.js | game/questComplete.js | game/questComplete.js | - | - | never |
| `_raceLil` | fly :121 | game/race.js | game/race.js | game/race.js | - | - | zone+rejoin |
| `_race` | fly :68 | game/raceDoor.js | 2: game/race.js~, game/raceDoor.js | 5: game/race.js, game/raceDoor.js, rendering/systems/effectsRenderer.js, +2 | 2+~ | - | zone+rejoin |
| `_discKind` | fly :101 | game/rangedStick.js | game/rangedStick.js | game/rangedStick.js | - | - | ? |
| `__pixiErrStreak` | fly :74 | game/renderFrame.js | game/renderFrame.js | game/renderFrame.js | - | - | never |
| `_splitLog` | fly :134 | game/renderFrame.js | game/renderFrame.js | game/renderFrame.js | - | - | never |
| `campfires` | never set | game/renderFrame.js | - | 2: game/renderFrame.js, ui/BroTown.jsx | no-set | - | zone |
| `projectiles` | never set | game/renderFrame.js | - | 2: game/renderFrame.js, ui/BroTown.jsx | no-set | - | zone |
| `_restAsked` | fly :65 | game/rest.js | game/rest.js | game/rest.js | - | - | rejoin |
| `_revealLast` | fly :177 | game/revealBag.js | game/revealBag.js | - | no-read | - | never |
| `_ride` | fly :48 | game/ride.js | game/ride.js | 4: game/ride.js, rendering/systems/entityRenderer.js, rendering/rideFx.js, +1 | - | - | zone+rejoin |
| `_shieldAutoReleased` | fly :157 | game/shieldToggle.js | 2: game/shieldToggle.js, ui/BroTown.jsx | - | 2+, no-read, flag | - | death |
| `_shieldDroppedAt` | fly :178 | game/shieldToggle.js | game/shieldToggle.js | - | no-read | - | never |
| `_shieldDroppedWhy` | fly :177 | game/shieldToggle.js | game/shieldToggle.js | - | no-read (tests) | - | never |
| `_shieldThreat` | fly :51 | game/shieldToggle.js | game/shieldToggle.js | game/shieldToggle.js | - | - | never |
| `_sparkArcs` | fly :66 | game/shockSpark.js | 2: game/shockSpark.js, rendering/systems/effectsRenderer.js~ | 2: game/shockSpark.js, rendering/systems/effectsRenderer.js | 2+~ | - | zone |
| `_sightAt` | fly :216 | game/sight.js | game/sight.js | game/sight.js | - | - | ? |
| `_sightId` | fly :215 | game/sight.js | game/sight.js | 3: game/latch.js, game/sight.js, game/rangedStick.js | - | - | ? |
| `_sightPhase` | fly :204 | game/sight.js | game/sight.js | 3: game/sight.js, ui/panels/ChargeButton.jsx, ui/panels/SpecialButton.jsx | - | - | ? |
| `_pvpSkullType` | fly :40 | game/skullDoor.js | game/skullDoor.js | 3: game/noMansLand.js, game/skullDoor.js, rendering/systems/entityRenderer.js | phase | - | rejoin |
| `_pvpSkullUntil` | fly :41 | game/skullDoor.js | game/skullDoor.js | 2: networking/gameEvents.js, rendering/systems/entityRenderer.js | - | - | rejoin |
| `_sootQueue` | fly :20 | game/slimeBlast.js | 2: game/slimeBlast.js, rendering/sootMarks.js~ | 2: game/slimeBlast.js, rendering/sootMarks.js | 2+~ | - | zone |
| `_smithing` | fly :42 | game/smithing.js | game/smithing.js | 3: game/smithing.js, rendering/worldLife.js, rendering/systems/effectsRenderer.js | - | - | zone |
| `_spar` | fly :48 | game/spar.js | game/spar.js | 3: ui/BroTown.jsx, game/spar.js, game/sparTargets.js | - | - | zone+rejoin |
| `_nmlFoes` | fly :212 | game/sparTargets.js | game/sparTargets.js | 2: game/sparTargets.js, rendering/systems/entityRenderer.js | - | - | zone |
| `_pvpBlows` | fly :152 | game/sparTargets.js | game/sparTargets.js | game/sparTargets.js | - | - | never |
| `_pvpBouts` | fly :154 | game/sparTargets.js | game/sparTargets.js | game/sparTargets.js | - | - | never |
| `_pvpHitBy` | fly :164 | game/sparTargets.js | game/sparTargets.js | game/sparTargets.js | - | - | never |
| `_spinBoard` | fly :39 | game/spinBoard.js | game/spinBoard.js | 3: ui/mobile/dash/LeaderboardPanel.jsx, game/spinBoard.js, ui/mobile/dash/RankStandings.jsx | - | - | never |
| `_poolPhase` | fly :98 | game/sprint.js | game/sprint.js | game/sprint.js | - | - | ? |
| `_sprint` | fly :171 | game/sprint.js | game/sprint.js | 4: game/sprint.js, game/stickZones.js, ui/BroTown.jsx, +1 | - | - | zone |
| `_sprintRunOuts` | fly :377 | game/sprint.js | game/sprint.js | game/sprint.js | - | - | never |
| `_tiledWalkable` | fly :50 | game/spriteSheets.js | 2: game/spriteSheets.js, game/worldTrial.js | 5: ui/BroTown.jsx, game/worldTrial.js, game/zoneTransitions.js, +2 | 2+ | - | never |
| `_stf` | fly :141 | game/staffFeel.js | game/staffFeel.js | 3: game/staffFeel.js, rendering/systems/staffFeelFx.js, rendering/staffCastFx.js | - | - | death |
| `_blockFlash` | fly :14 | game/stateCleanup.js | 3: game/monsterCombat.js, game/projectiles.js, game/stateCleanup.js | 2: rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js | 2+ | - | never |
| `_deathFlash` | fly :17 | game/stateCleanup.js | 4: game/monsterCombat.js, game/stateCleanup.js, networking/wsClient.js, ui/BroTown.jsx | 2: rendering/systems/effectsRenderer.js, networking/wsClient.js | 2+ | - | never |
| `_rimSprint` | fly :302 | game/stickZones.js | game/stickZones.js | game/stickZones.js | - | - | ? |
| `_stickPhase` | fly :353 | game/stickZones.js | game/stickZones.js | game/stickZones.js | - | - | ? |
| `_tapPush` | fly :451 | game/stickZones.js | game/stickZones.js | game/stickZones.js | - | - | ? |
| `stickX` | first :1161 | game/stickZones.js | game/stickZones.js | 5: game/stickZones.js, debug/perfHud.js, game/jumpActions.js, +2 | - | - | never |
| `stickY` | first :1162 | game/stickZones.js | game/stickZones.js | 6: game/stickZones.js, debug/perfHud.js, game/climbActions.js, +3 | - | - | never |
| `_mktPlaceBusy` | fly :29 | game/storeSellTap.js | game/storeSellTap.js | game/storeSellTap.js | flag | - | never |
| `_sf` | fly :61 | game/swordFeel.js | 2: game/swordFeel.js, game/weaponFeel.js~ | 3: game/swordFeel.js, rendering/systems/entityRenderer.js, rendering/systems/weaponFeelFx.js | 2+~ | - | death |
| `_tapAtk` | fly :253 | game/tapJump.js | game/tapJump.js | game/tapJump.js | - | - | never |
| `_tapAtkWhy` | fly :251 | game/tapJump.js | game/tapJump.js | - | no-read (tests) | - | never |
| `_tapAttacks` | fly :258 | game/tapJump.js | game/tapJump.js | ui/panels/JumpButton.jsx | - | - | never |
| `_engaged` | fly :499 | game/targeting.js | game/targeting.js | game/monsterCombat.js | flag | - | zone |
| `_engagedGapAt` | fly :502 | game/targeting.js | game/targeting.js | game/targeting.js | - | - | zone |
| `_engagedId` | fly :497 | game/targeting.js | game/targeting.js | game/targeting.js | - | - | zone |
| `_lockDroppedAt` | fly :555 | game/targeting.js | game/targeting.js | - | no-read | - | never |
| `_lockDroppedWhy` | fly :555 | game/targeting.js | game/targeting.js | - | no-read (tests), phase | - | never |
| `_lockPickMem` | fly :772 | game/targeting.js | game/targeting.js | game/targeting.js | - | - | ? |
| `_lockPickRule` | fly :778 | game/targeting.js | game/targeting.js | - | no-read (tests) | - | ? |
| `_perimeterPx` | fly :587 | game/targeting.js | game/targeting.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_targetCands` | fly :596 | game/targeting.js | game/targeting.js | 2: ui/BroTown.jsx, rendering/systems/effectsRenderer.js | - | - | never |
| `_testMode` | fly :14 | game/testMode.js | game/testMode.js | game/testMode.js | - | rejoin | rejoin |
| `_thumbAt` | fly :131 | game/thumbSide.js | game/thumbSide.js | game/thumbSide.js | - | - | ? |
| `_thumbPhase` | fly :114 | game/thumbSide.js | game/thumbSide.js | 5: ui/panels/ShieldButton.jsx, ui/panels/SpecialButton.jsx, game/thumbSide.js, +2 | - | - | ? |
| `_tooFarAt` | fly :32 | game/tooFar.js | game/tooFar.js | game/tooFar.js | - | - | never |
| `_idleChatAt` | fly :62 | game/townChatter.js | game/townChatter.js | game/townChatter.js | - | - | never |
| `_idleChatSeq` | fly :63 | game/townChatter.js | game/townChatter.js | - | no-read | - | never |
| `_nearPlot` | fly :166 | game/townWork.js | game/townWork.js | 4: game/desktopControls.js, game/townWork.js, ui/mobile/FarmBedPrompt.jsx, +1 | - | - | ? |
| `_townAim` | fly :167 | game/townWork.js | game/townWork.js | game/townWork.js | - | - | ? |
| `_townKept` | fly :168 | game/townWork.js | game/townWork.js | game/townWork.js | - | - | ? |
| `_townTools` | fly :164 | game/townWork.js | 2: game/townWork.js, game/farmTrip.js | 2: game/farmTools.js, game/townWork.js | 2+, flag | - | ? |
| `__btNoIdleMoves` | never set | game/townsfolkReact.js | - | game/townsfolkReact.js | no-set | - | never |
| `_t2Leave` | fly :82 | game/tradeSlot.js | game/tradeSlot.js | game/tradeSlot.js | - | - | rejoin |
| `_t2Live` | fly :60 | game/tradeSlot.js | game/tradeSlot.js | 2: game/tradeSlot.js, game/rejoinSlots.js | - | rejoin | rejoin |
| `_t2QuietUntil` | fly :105 | game/tradeSlot.js | game/tradeSlot.js | game/tradeSlot.js | - | rejoin | rejoin |
| `_petBook` | fly :312 | game/trapping.js | game/trapping.js | 6: game/trapping.js, ui/mobile/dash/MorePanel.jsx, game/petBook.js, +3 | - | - | rejoin |
| `_petBookRev` | fly :321 | game/trapping.js | game/trapping.js | 2: ui/mobile/dash/PetsPage.jsx, ui/mobile/dash/PetsPanel.jsx | - | - | never |
| `_petLevelSaid` | fly :396 | game/trapping.js | game/trapping.js | - | no-read (tests) | - | never |
| `_petLevelUps` | fly :390 | game/trapping.js | game/trapping.js | - | no-read (tests) | - | never |
| `_petXpGained` | fly :388 | game/trapping.js | game/trapping.js | - | no-read (tests) | - | never |
| `_trap` | fly :72 | game/trapping.js | 4: game/trapping.js, rendering/trapFx.js~, game/zoneTransitions.js, ui/panels/TrapCatchCard.jsx | 10: ui/panels/TrapCatchCard.jsx, rendering/systems/effectsRenderer.js, data/gameSystems.js, +7 | 2+ | zone | zone+rejoin |
| `_trapArms` | fly :168 | game/trapping.js | game/trapping.js | game/trapping.js | - | - | never |
| `_trapCatches` | fly :233 | game/trapping.js | game/trapping.js | game/trapping.js | - | - | never |
| `_trapLast` | fly :234 | game/trapping.js | game/trapping.js | game/trapping.js | - | - | never |
| `_trapReveal` | fly :271 | game/trapping.js | game/trapping.js | game/trapping.js | - | - | never |
| `_trapRolls` | fly :232 | game/trapping.js | game/trapping.js | game/trapping.js | - | - | never |
| `_trapTries` | fly :211 | game/trapping.js | game/trapping.js | - | no-read | - | zone+rejoin |
| `_trapsMade` | fly :304 | game/trapping.js | game/trapping.js | ui/panels/buildings/TrapsTab.jsx | - | - | never |
| `_wardHits` | fly :416 | game/trapping.js | game/trapping.js | - | no-read (tests) | - | never |
| `_wardSaid` | fly :424 | game/trapping.js | game/trapping.js | - | no-read (tests) | - | never |
| `_wardSaidAt` | fly :418 | game/trapping.js | game/trapping.js | game/trapping.js | - | - | never |
| `_veils` | fly :67 | game/veilDoor.js | game/veilDoor.js | game/veilDoor.js | - | zone, rejoin | ? |
| `_facingAngle` | fly :62 | game/visualSystems.js | 3: game/visualSystems.js, game/farmWalk.js, game/townWork.js | 15: rendering/systems/entityRenderer.js, rendering/systems/effectsRenderer.js, ui/BroTown.jsx, +12 | 2+ | - | never |
| `_footstepTimer` | fly :84 | game/visualSystems.js | game/visualSystems.js | game/visualSystems.js | - | - | never |
| `_peerPrintLast` | fly :175 | game/visualSystems.js | game/visualSystems.js | game/visualSystems.js | - | - | zone |
| `_printLast` | fly :120 | game/visualSystems.js | game/visualSystems.js | game/visualSystems.js | - | - | zone |
| `_targetFacingAngle` | fly :60 | game/visualSystems.js | 5: game/farmWalk.js, game/stickZones.js, game/townWork.js, game/visualSystems.js, rendering/systems/entityRenderer.js | 2: game/tapJump.js, game/visualSystems.js | 2+ | - | never |
| `footprints` | fly :127 | game/visualSystems.js | 2: game/visualSystems.js, game/stateCleanup.js | 2: game/visualSystems.js, rendering/systems/effectsRenderer.js | 2+ | - | zone |
| `peerFootprints` | fly :193 | game/visualSystems.js | 2: game/visualSystems.js, game/stateCleanup.js | 2: game/visualSystems.js, rendering/systems/effectsRenderer.js | 2+ | - | zone |
| `_feelFx` | fly :291 | game/weaponFeel.js | 2: game/weaponFeel.js, rendering/systems/weaponFeelFx.js~ | 2: game/weaponFeel.js, rendering/systems/weaponFeelFx.js | 2+~ | - | zone |
| `_dungeonBack` | fly :243 | game/wheelDungeons.js | 3: game/wheelDungeons.js, game/respawn.js, networking/gameEvents.js | 2: game/wheelDungeons.js, game/zoneTransitions.js | 2+ | zone, death | zone+rejoin |
| `_wheelDoorAskedAt` | fly :204 | game/wheelDungeons.js | game/wheelDungeons.js | game/wheelDungeons.js | - | - | never |
| `_mayorGateAt` | fly :191 | game/wheelHome.js | 2: game/wheelHome.js, game/zoneTransitions.js | 2: game/wheelHome.js, game/zoneTransitions.js | 2+ | - | never |
| `_spawnAskedAt` | fly :48 | game/wheelHome.js | game/wheelHome.js | 2: game/wheelHome.js, ui/mobile/zoneTitle.js | - | zone, death | zone |
| `_spawnSince` | fly :47 | game/wheelHome.js | game/wheelHome.js | game/wheelHome.js | - | zone, death | zone |
| `_spawnToWheel` | fly :46 | game/wheelHome.js | game/wheelHome.js | 4: game/wheelHome.js, game/bodyPlace.js, rendering/systems/wheelMinimap.js, +1 | - | zone, death | zone |
| `_wheelGateHits` | fly :192 | game/wheelHome.js | game/wheelHome.js | - | no-read (tests) | - | never |
| `_wheelSpawnInit` | fly :129 | game/wheelHome.js | game/wheelHome.js | 2: game/wheelHome.js, rendering/systems/tileRenderer.js | flag | - | never |
| `_wheelSwim` | fly :101 | game/wheelSwim.js | game/wheelSwim.js | 7: game/wheelSwim.js, ui/BroTown.jsx, game/climbActions.js, +4 | - | - | zone |
| `_windows` | fly :52 | game/windowDoor.js | game/windowDoor.js | game/windowDoor.js | - | - | ? |
| `_xpBar` | fly :185 | game/xpBar.js | 2: game/killXp.js~, game/xpBar.js | 3: game/xpBar.js, game/killXp.js, ui/mobile/ZoneHeader.jsx | 2+~ | - | never |
| `_xpCarry` | fly :165 | game/xpBar.js | 2: game/xpBar.js, game/killXp.js | 2: game/killXp.js, game/xpBar.js | 2+ | - | never |
| `_diveAir` | fly :185 | game/zoneMechanics.js | game/zoneMechanics.js | game/zoneMechanics.js | - | - | zone |
| `_diveStarted` | fly :226 | game/zoneMechanics.js | game/zoneMechanics.js | game/zoneMechanics.js | flag | - | zone |
| `_echoActive` | fly :252 | game/zoneMechanics.js | game/zoneMechanics.js | 2: ui/BroTown.jsx, game/monsterCombat.js | flag | - | zone |
| `_lastDrownTick` | fly :191 | game/zoneMechanics.js | game/zoneMechanics.js | game/zoneMechanics.js | - | - | never |
| `_swimming` | fly :182 | game/zoneMechanics.js | game/zoneMechanics.js | ui/BroTown.jsx | flag | - | zone |
| `_tideLevel` | fly :177 | game/zoneMechanics.js | game/zoneMechanics.js | ui/BroTown.jsx | - | - | zone |
| `_ambientParticles` | fly :454 | game/zoneTransitions.js | 5: game/zoneTransitions.js, rendering/systems/effectsRenderer.js~, game/farmTrip.js, game/monsterCombat.js, ui/BroTown.jsx | rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `_currentDepth` | fly :819 | game/zoneTransitions.js | 2: game/farmTrip.js, game/zoneTransitions.js | 4: game/zoneTransitions.js, rendering/lightfx/zoneLight.js, rendering/systems/effectsRenderer.js, +1 | 2+ | zone | zone |
| `_enteredFromDir` | fly :852 | game/zoneTransitions.js | game/zoneTransitions.js | - | no-read | zone | zone |
| `_enteredFromExit` | fly :853 | game/zoneTransitions.js | game/zoneTransitions.js | game/zoneTransitions.js | - | zone | zone |
| `_enteredFromHub` | fly :794 | game/zoneTransitions.js | game/zoneTransitions.js | game/zoneTransitions.js | - | zone | zone |
| `_farmBack` | fly :1169 | game/zoneTransitions.js | 2: game/wheelTownDoors.js, game/zoneTransitions.js | game/zoneTransitions.js | 2+ | zone | zone |
| `_hubExitDisarm` | fly :560 | game/zoneTransitions.js | game/zoneTransitions.js | game/zoneTransitions.js | - | zone | zone |
| `_wheelTripVeil` | never set | game/zoneTransitions.js | - | 4: game/zoneTransitions.js, game/dungeonArt.js, game/farmTrip.js, +1 | no-set | - | zone |
| `_zoneLoading` | never set | game/zoneTransitions.js | - | 29: game/zoneTransitions.js, ui/BroTown.jsx, game/wheelHome.js, +26 | no-set | - | zone |
| `_zoneLockAt` | fly :671 | game/zoneTransitions.js | game/zoneTransitions.js | game/zoneTransitions.js | - | - | never |
| `_zoneWarnAt` | fly :707 | game/zoneTransitions.js | game/zoneTransitions.js | game/zoneTransitions.js | - | - | never |
| `_zoneWipe` | fly :1122 | game/zoneTransitions.js | 7: game/zoneTransitions.js, game/dungeonWaves.js, networking/gameEvents.js, game/farmTrip.js, game/stateCleanup.js, +2 | rendering/systems/effectsRenderer.js | 2+ | zone | never |
| `arrows` | first :1242 | game/zoneTransitions.js | 16: game/projectiles.js, rendering/systems/effectsRenderer.js~, game/bowFeel.js~, game/playerActions.js, game/zoneTransitions.js, +11 | 3: game/projectiles.js, game/bowFeel.js, rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `camera` | first :1156 | game/zoneTransitions.js | 3: game/cameraFollow.js~, game/zoneTransitions.js, ui/BroTown.jsx | 30: ui/BroTown.jsx, rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js, +27 | 2+ | zone | zone |
| `currentZone` | first :1164 | game/zoneTransitions.js | game/zoneTransitions.js | 102: ui/BroTown.jsx, rendering/systems/effectsRenderer.js, game/projectiles.js, +99 | phase | zone, death | zone |
| `deathExplosions` | first :1284 | game/zoneTransitions.js | 8: game/zoneTransitions.js, game/monsterCombat.js, game/dungeonWaves.js, networking/gameEvents.js, game/farmTrip.js, +3 | rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `hitParticles` | first :1278 | game/zoneTransitions.js | 16: rendering/systems/effectsRenderer.js, game/monsterCombat.js, networking/gameEvents.js, game/projectiles.js, game/zoneMechanics.js, +11 | 7: rendering/systems/effectsRenderer.js, game/renderFrame.js, game/levelCelebration.js, +4 | 2+ | zone | zone |
| `map` | first :1163 | game/zoneTransitions.js | 9: game/zoneTransitions.js, game/dungeonWaves.js, networking/gameEvents.js, game/farmTrip.js, game/monsterCombat.js, +4 | 8: game/zoneTransitions.js, game/dungeonWaves.js, ui/BroTown.jsx, +5 | 2+ | zone, death | zone |
| `monsters` | first :1262 | game/zoneTransitions.js | 26: game/monsterCombat.js, networking/gameEvents.js, rendering/systems/entityRenderer.js~, game/projectiles.js~, game/monsterCarry.js~, +21 | 45: networking/gameEvents.js, ui/BroTown.jsx, game/projectiles.js, +42 | 2+ | zone, death, rejoin | zone+rejoin |
| `_activeClanWar` | fly :4057 | networking/gameEvents.js | 3: networking/gameEvents.js, ui/BroTown.jsx, ui/panels/ClanPanel.jsx | 4: networking/gameEvents.js, ui/BroTown.jsx, ui/panels/ClanPanel.jsx, +1 | 2+ | - | rejoin |
| `_arenaStakeBoard` | fly :1968 | networking/gameEvents.js | networking/gameEvents.js | ui/panels/buildings/PartyPanel.jsx | - | - | rejoin |
| `_camPunch` | fly :1754 | networking/gameEvents.js | 7: networking/gameEvents.js, game/bowFeel.js, game/cameraFollow.js, game/monsterCombat.js, game/staffFeel.js, +2 | 2: networking/wsClient.js, game/cameraFollow.js | 2+ | - | never |
| `_capeStatusLine` | fly :497 | networking/gameEvents.js | networking/gameEvents.js | - | no-read | - | never |
| `_dungeonBossSpawned` | fly :1023 | networking/gameEvents.js | 5: networking/gameEvents.js, game/dungeonWaves.js, game/respawn.js, game/wheelDungeons.js, ui/panels/DungeonCreatorPanel.jsx | game/dungeonWaves.js | 2+, flag | zone, death | zone |
| `_dungeonDepth` | fly :1020 | networking/gameEvents.js | 2: networking/gameEvents.js, ui/panels/DungeonCreatorPanel.jsx | - | 2+, no-read | zone | zone |
| `_dungeonEnteredAt` | fly :1011 | networking/gameEvents.js | networking/gameEvents.js | game/zoneTransitions.js | - | zone | zone |
| `_dungeonMaxWaves` | fly :1022 | networking/gameEvents.js | 2: networking/gameEvents.js, ui/panels/DungeonCreatorPanel.jsx | 2: game/dungeonWaves.js, networking/gameEvents.js | 2+ | zone | zone |
| `_dungeonWave` | fly :1021 | networking/gameEvents.js | 3: networking/gameEvents.js, game/dungeonWaves.js, ui/panels/DungeonCreatorPanel.jsx | game/dungeonWaves.js | 2+ | zone | zone |
| `_dungeonZone` | fly :1005 | networking/gameEvents.js | 2: networking/gameEvents.js, ui/panels/DungeonCreatorPanel.jsx | 2: game/zoneTransitions.js, game/monsterCombat.js | 2+ | zone | zone |
| `_fireTrail` | fly :2607 | networking/gameEvents.js | 2: networking/gameEvents.js, rendering/systems/effectsRenderer.js~ | 2: networking/gameEvents.js, rendering/systems/effectsRenderer.js | 2+~ | - | zone |
| `_gambleResult` | fly :806 | networking/gameEvents.js | networking/gameEvents.js | ui/panels/buildings/GamblePanel.jsx | - | - | never |
| `_impactRings` | fly :1252 | networking/gameEvents.js | 9: networking/gameEvents.js, game/monsterCombat.js, game/abilities.js, game/combatHelpers.js, game/projectiles.js, +4 | 2: rendering/systems/effectsRenderer.js, game/playerActions.js | 2+ | - | zone |
| `_jackpotPool` | fly :892 | networking/gameEvents.js | networking/gameEvents.js | ui/panels/buildings/GamblePanel.jsx | - | - | rejoin |
| `_jackpotTickets` | fly :893 | networking/gameEvents.js | networking/gameEvents.js | ui/panels/buildings/GamblePanel.jsx | - | - | rejoin |
| `_lastArrowBoom` | fly :1288 | networking/gameEvents.js | networking/gameEvents.js | - | no-read | - | never |
| `_lastReportAck` | fly :783 | networking/gameEvents.js | networking/gameEvents.js | - | no-read | - | never |
| `_peerCampfires` | fly :632 | networking/gameEvents.js | 5: networking/gameEvents.js, game/fireRefuse.js~, game/zoneTransitions.js, rendering/campfireFx.js~, ui/BroTown.jsx~ | 6: game/ambientBeds.js, ui/BroTown.jsx, game/zoneTransitions.js, +3 | 2+ | zone | zone |
| `_peerGatherNode` | fly :606 | networking/gameEvents.js | 2: networking/gameEvents.js, game/zoneTransitions.js | 2: game/zoneTransitions.js, rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `_peerWhirlFx` | fly :2267 | networking/gameEvents.js | 3: networking/gameEvents.js, game/zoneTransitions.js, rendering/systems/effectsRenderer.js | 2: rendering/systems/effectsRenderer.js, networking/gameEvents.js | 2+ | zone | zone |
| `_peerWindups` | fly :1384 | networking/gameEvents.js | 3: networking/gameEvents.js, game/zoneTransitions.js, rendering/systems/effectsRenderer.js~ | 2: networking/gameEvents.js, rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `_preDungeonPos` | fly :944 | networking/gameEvents.js | 2: networking/gameEvents.js, ui/panels/DungeonCreatorPanel.jsx | - | 2+, no-read | zone | zone |
| `_pvpSrvHits` | fly :4260 | networking/gameEvents.js | networking/gameEvents.js | networking/gameEvents.js | - | - | never |
| `_remoteProjectiles` | fly :2333 | networking/gameEvents.js | 4: rendering/systems/effectsRenderer.js~, game/visualSystems.js, networking/gameEvents.js, game/zoneTransitions.js | 2: networking/gameEvents.js, rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `_serverDungeon` | fly :1010 | networking/gameEvents.js | 4: networking/gameEvents.js, game/respawn.js, game/wheelDungeons.js, game/zoneTransitions.js | 7: networking/gameEvents.js, game/zoneTransitions.js, game/wheelDungeons.js, +4 | 2+ | zone, death | zone+rejoin |
| `_staggerUntil` | fly :1235 | networking/gameEvents.js | networking/gameEvents.js | game/elemHits.js | - | - | zone |
| `_stunEnd` | fly :4132 | networking/gameEvents.js | networking/gameEvents.js | - | no-read | - | death |
| `_t2DoneWatch` | fly :5009 | networking/gameEvents.js | 2: networking/gameEvents.js, game/tradeSlot.js | 2: networking/gameEvents.js, game/tradeSlot.js | 2+ | rejoin | rejoin |
| `_telegraphZones` | fly :1674 | networking/gameEvents.js | 4: networking/gameEvents.js, rendering/systems/telegraphShapes.js~, networking/monsterMoveEvents.js, rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | 2+ | - | zone |
| `_threatMarks` | fly :266 | networking/gameEvents.js | 2: game/noMansLand.js, networking/gameEvents.js | 3: rendering/systems/entityRenderer.js, game/noMansLand.js, networking/gameEvents.js | 2+ | - | rejoin |
| `arrowBlasts` | fly :1031 | networking/gameEvents.js | 6: networking/gameEvents.js, game/projectiles.js, game/wheelDungeons.js, rendering/systems/effectsRenderer.js~, ui/BroTown.jsx, +1 | 2: networking/gameEvents.js, rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `screenShake` | first :1282 | networking/gameEvents.js | 14: networking/gameEvents.js, game/monsterCombat.js, game/dungeonWaves.js, game/projectiles.js, ui/BroTown.jsx, +9 | 3: rendering/pixiRenderer.js, game/visualSystems.js, networking/wsClient.js | 2+ | - | never |
| `slimeProjectiles` | fly :1031 | networking/gameEvents.js | 11: rendering/systems/effectsRenderer.js~, game/projectiles.js, networking/gameEvents.js, game/monsterCombat.js, game/zoneTransitions.js, +6 | 5: game/renderFrame.js, game/projectiles.js, game/hitSounds.js, +2 | 2+ | zone | zone |
| `slimeShockwaves` | fly :1031 | networking/gameEvents.js | 3: networking/gameEvents.js, game/wheelDungeons.js, rendering/systems/effectsRenderer.js~ | 2: networking/gameEvents.js, rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `snowballBursts` | fly :1031 | networking/gameEvents.js | 6: networking/gameEvents.js, game/projectiles.js, game/wheelDungeons.js, rendering/systems/effectsRenderer.js~, ui/BroTown.jsx, +1 | 3: game/projectiles.js, networking/gameEvents.js, rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `_nodeResyncT` | fly :56 | networking/nodeSync.js | networking/nodeSync.js | networking/nodeSync.js | - | zone | zone |
| `_pendingZoneNodes` | fly :37 | networking/nodeSync.js | networking/nodeSync.js | networking/nodeSync.js | - | zone, rejoin | zone+rejoin |
| `_abilCd` | fly :4009 | networking/wsClient.js | 2: game/abilities.js, networking/wsClient.js | 2: game/abilities.js, networking/wsClient.js | 2+ | - | never |
| `_authRejects` | fly :1591 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | - | - | never |
| `_characterReset` | fly :1650 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | flag | - | never |
| `_currentRoom` | fly :577 | networking/wsClient.js | networking/wsClient.js | 2: ui/panels/buildings/ExchangePanel.jsx, ui/storeApi.js | - | - | never |
| `_evErrLogged` | fly :1236 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | - | - | never |
| `_frozenByAdmin` | fly :1578 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | flag | - | never |
| `_hardenedWoodSeen` | fly :2452 | networking/wsClient.js | networking/wsClient.js | ui/panels/buildings/HardenedWoodTab.jsx | - | - | never |
| `_hpBuff` | fly :3065 | networking/wsClient.js | 3: networking/wsClient.js, ui/BroTown.jsx, ui/panels/buildings/CookPanel.jsx | ui/BroTown.jsx | 2+ | - | rejoin |
| `_httpToken` | fly :1789 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | - | rejoin | rejoin |
| `_joinId` | fly :703 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | - | - | never |
| `_joinKey` | fly :714 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | - | - | never |
| `_joinRejectedFatal` | fly :1622 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | flag | - | never |
| `_joinedId` | fly :1701 | networking/wsClient.js | networking/wsClient.js | ui/BroTown.jsx | - | rejoin | rejoin |
| `_keyFellBack` | fly :4858 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | flag | - | never |
| `_keyIdAsked` | fly :1700 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | flag | rejoin | rejoin |
| `_keyNewAt` | fly :2535 | networking/wsClient.js | networking/wsClient.js | - | no-read | - | never |
| `_lastAbilityReject` | fly :3995 | networking/wsClient.js | networking/wsClient.js | - | no-read (tests) | - | never |
| `_lastGhostSweep` | fly :1202 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | - | - | never |
| `_levelShownBaselined` | fly :3366 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | flag | - | never |
| `_lootFreezeUntil` | fly :4366 | networking/wsClient.js | 2: networking/wsClient.js, game/groundLoot.js | 4: rendering/systems/entityRenderer.js, game/jump.js, game/monsterCombat.js, +1 | 2+ | - | never |
| `_manaBuff` | fly :3067 | networking/wsClient.js | 3: networking/wsClient.js, ui/BroTown.jsx, ui/panels/buildings/CookPanel.jsx | ui/BroTown.jsx | 2+ | - | rejoin |
| `_manaFlat` | fly :3064 | networking/wsClient.js | networking/wsClient.js | ui/BroTown.jsx | - | - | rejoin |
| `_regenBuff` | fly :3052 | networking/wsClient.js | 3: networking/wsClient.js, ui/BroTown.jsx, ui/panels/buildings/CookPanel.jsx | 2: ui/BroTown.jsx, game/partnerFacts.js | 2+ | - | rejoin |
| `_resetRefused` | fly :1636 | networking/wsClient.js | networking/wsClient.js | - | no-read | - | never |
| `_resistBuff` | fly :3055 | networking/wsClient.js | 3: networking/wsClient.js, ui/BroTown.jsx, ui/panels/buildings/CookPanel.jsx | 3: ui/BroTown.jsx, game/monsterCombat.js, game/partnerFacts.js | 2+ | - | rejoin |
| `_rpgFromServer` | fly :3481 | networking/wsClient.js | 2: networking/wsClient.js, ui/BroTown.jsx | 5: ui/mobile/QuestCoach.jsx, game/phoneDeath.js, game/questRoute.js, +2 | 2+, flag | - | never |
| `_serverCaps` | fly :1671 | networking/wsClient.js | networking/wsClient.js | 127: networking/wsClient.js, ui/mobile/dash/ItemDetailPopup.jsx, ui/panels/buildings/SmithyPanel.jsx, +124 | - | rejoin | rejoin |
| `_serverGatherNodes` | fly :2018 | networking/wsClient.js | networking/wsClient.js | 5: game/lifeSkillRewards.js, game/zoneTransitions.js, networking/nodeSync.js, +2 | flag | rejoin | rejoin |
| `_serverLoot` | fly :2049 | networking/wsClient.js | networking/wsClient.js | networking/gameEvents.js | flag | rejoin | rejoin |
| `_serverMonsters` | fly :2004 | networking/wsClient.js | 4: networking/wsClient.js, game/wheelDungeons.js, game/zoneTransitions.js, networking/gameEvents.js | 12: game/monsterCombat.js, game/projectiles.js, networking/gameEvents.js, +9 | 2+, flag | zone, rejoin | zone+rejoin |
| `_spdBuff` | fly :3057 | networking/wsClient.js | 3: networking/wsClient.js, ui/BroTown.jsx, ui/panels/buildings/CookPanel.jsx | ui/BroTown.jsx | 2+ | - | rejoin |
| `_t1Seeded` | fly :3437 | networking/wsClient.js | 2: networking/wsClient.js, ui/BroTown.jsx | game/t1Sync.js | 2+, flag | - | never |
| `_t2LocalEnd` | fly :4751 | networking/wsClient.js | networking/wsClient.js | ui/panels/TradeWindowPanel.jsx | - | - | never |
| `_tabClaim` | fly :602 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | flag | - | never |
| `_tabKey` | first :1220 | networking/wsClient.js | networking/wsClient.js | 2: networking/wsClient.js, ui/BroTown.jsx | - | - | never |
| `_tabKeyOld` | fly :1697 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | - | rejoin | never |
| `_tabMoved` | fly :562 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | flag | - | never |
| `_verifyToken` | fly :723 | networking/wsClient.js | networking/wsClient.js | networking/wsClient.js | - | - | never |
| `_xpBuff` | fly :3072 | networking/wsClient.js | networking/wsClient.js | 2: ui/BroTown.jsx, game/partnerFacts.js | - | - | rejoin |
| `_xpBuffMul` | fly :3073 | networking/wsClient.js | networking/wsClient.js | ui/BroTown.jsx | - | - | rejoin |
| `channel` | first :1231 | networking/wsClient.js | networking/wsClient.js | 90: ui/BroTown.jsx, networking/gameEvents.js, ui/mobile/dash/settingsParts.jsx, +87 | - | - | never |
| `gatherNodes` | fly :2026 | networking/wsClient.js | 15: rendering/nodeLabels.js~, rendering/systems/effectsRenderer.js~, game/lifeSkillRewards.js~, game/zoneTransitions.js, networking/wsClient.js, +10 | 18: ui/BroTown.jsx, rendering/systems/effectsRenderer.js, ui/deskTeach.js, +15 | 2+ | zone, death, rejoin | zone+rejoin |
| `groundLoot` | first :1276 | networking/wsClient.js | 20: rendering/systems/effectsRenderer.js~, game/groundLoot.js, networking/wsClient.js, networking/gameEvents.js, game/monsterCombat.js, +15 | 8: networking/gameEvents.js, networking/wsClient.js, game/groundLoot.js, +5 | 2+ | zone, rejoin | zone+rejoin |
| `myId` | first :1186 | networking/wsClient.js | 2: networking/wsClient.js, ui/BroTown.jsx | 62: networking/gameEvents.js, networking/wsClient.js, ui/BroTown.jsx, +59 | 2+ | - | never |
| `others` | first :1155 | networking/wsClient.js | 19: networking/wsClient.js, game/visualSystems.js~, networking/gameEvents.js, game/presence2.js, rendering/systems/entityRenderer.js~, +14 | 54: networking/gameEvents.js, ui/BroTown.jsx, networking/wsClient.js, +51 | 2+ | rejoin | rejoin |
| `_emoteHudDrop` | fly :126 | rendering/emoteFx.js | rendering/emoteFx.js | rendering/leaves/effects-social.js | - | - | never |
| `_worldScaleX` | fly :690 | rendering/pixiRenderer.js | rendering/pixiRenderer.js | 18: rendering/systems/effectsRenderer.js, ui/BroTown.jsx, rendering/lockReticle.js, +15 | - | - | never |
| `_worldScaleY` | fly :691 | rendering/pixiRenderer.js | rendering/pixiRenderer.js | 13: ui/BroTown.jsx, rendering/systems/effectsRenderer.js, game/wheelNoticeboard.js, +10 | - | - | never |
| `_stormZaps` | fly :118 | rendering/stormSparksFx.js | rendering/stormSparksFx.js | rendering/stormSparksFx.js | - | - | zone |
| `_bowArtReady` | fly :15973 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | rendering/systems/entityRenderer.js | flag | - | never |
| `_bowGripDX` | fly :15941 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | 5: game/bowFeel.js, game/combatHelpers.js, game/playerActions.js, +2 | - | - | never |
| `_bowGripDY` | fly :15942 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | 5: game/bowFeel.js, game/combatHelpers.js, game/playerActions.js, +2 | - | - | never |
| `_bowGripX` | fly :15939 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | 3: game/projectiles.js, rendering/systems/effectsRenderer.js, ui/BroTown.jsx | - | - | zone |
| `_bowGripY` | fly :15940 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | 3: rendering/systems/effectsRenderer.js, ui/BroTown.jsx, game/projectiles.js | - | - | zone |
| `_catchFlights` | never set | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js~ | rendering/systems/effectsRenderer.js | no-set | - | zone |
| `_damageFlash` | never set | rendering/systems/effectsRenderer.js | - | rendering/systems/effectsRenderer.js | no-set | - | never |
| `_dayNightCache` | never set | rendering/systems/effectsRenderer.js | - | 2: rendering/systems/effectsRenderer.js, rendering/lightfx/zoneLight.js | no-set | - | never |
| `_dazeGritAt` | fly :12751 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | - | - | death |
| `_dodgeTrail` | fly :5483 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | - | - | zone |
| `_dustPuffs` | never set | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js~ | rendering/systems/effectsRenderer.js | no-set | - | zone |
| `_farmHands` | fly :16936 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | 2: rendering/farmWorld.js, rendering/systems/effectsRenderer.js | - | - | zone |
| `_frozenChipAt` | fly :12644 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | - | - | death |
| `_fxBursts` | fly :17635 | rendering/systems/effectsRenderer.js | 2: rendering/systems/effectsRenderer.js, game/zoneTransitions.js | rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `_gustDustAt` | fly :12607 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | - | - | death |
| `_particles` | never set | rendering/systems/effectsRenderer.js | - | rendering/systems/effectsRenderer.js | no-set | - | zone |
| `_peerArmTex` | fly :15261 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | 2: rendering/systems/entityRenderer.js, rendering/systems/effectsRenderer.js | - | - | never |
| `_peerBowFacingsReady` | fly :15085 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | 2: rendering/systems/entityRenderer.js, rendering/systems/effectsRenderer.js | - | - | never |
| `_whirlCatch` | fly :13021 | rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | game/whirlCatch.js | - | - | zone |
| `_whirlFx` | fly :12226 | rendering/systems/effectsRenderer.js | 3: game/abilities.js, game/zoneTransitions.js, rendering/systems/effectsRenderer.js | rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `_bashPose` | fly :12375 | rendering/systems/entityRenderer.js | 3: game/abilities.js, game/zoneTransitions.js, rendering/systems/entityRenderer.js | 2: rendering/systems/entityRenderer.js, rendering/systems/effectsRenderer.js | 2+ | zone | zone |
| `_blockPose` | fly :12336 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 2: rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js | - | - | never |
| `_blockShieldBehind` | fly :14679 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 2: rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js | - | - | never |
| `_bodyAnimDir` | fly :13025 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read (tests) | - | never |
| `_bodyAnimFrame` | fly :13025 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read | - | never |
| `_bodyAnimMirror` | fly :13025 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read | - | never |
| `_bodyDrawH` | fly :12708 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 2: rendering/systems/effectsRenderer.js, rendering/wheelObjects.js | - | - | never |
| `_bodyFootY` | fly :12070 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read (tests) | - | never |
| `_bodyMoving` | fly :13025 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read (tests) | - | never |
| `_bowDir` | fly :12339 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 2: rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js | - | - | never |
| `_bowHoldFrame` | fly :12255 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_bowJogLegs` | fly :13373 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 2: rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js | - | - | never |
| `_bowShowing` | fly :12338 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_climbFrame` | fly :12798 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | game/climbActions.js | - | - | never |
| `_facingSrc` | fly :12528 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read (tests), phase | - | never |
| `_figureScaleY` | fly :12063 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read | - | never |
| `_jogBodyH` | fly :13368 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read | - | never |
| `_monstersArtWait` | fly :10069 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read | - | never |
| `_monstersFarHidden` | fly :10068 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read | - | never |
| `_peerBlockPose` | fly :10248 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 2: rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js | - | - | never |
| `_peerShieldHeld` | fly :10250 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 2: rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js | - | - | never |
| `_peerStandGeom` | fly :10242 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 2: rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js | - | - | never |
| `_peersCrowdHidden` | fly :11872 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read (tests) | - | never |
| `_peersFarHidden` | fly :11871 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | - | no-read (tests) | - | never |
| `_peersNotDrawn` | fly :11875 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 4: game/projectiles.js, rendering/leaves/effects-render.js, game/nmlAsk.js, +1 | - | - | never |
| `_renderFacing` | fly :12571 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 7: rendering/systems/effectsRenderer.js, ui/BroTown.jsx, rendering/systems/entityRenderer.js, +4 | - | - | never |
| `_respawnInvuln` | never set | rendering/systems/entityRenderer.js | - | rendering/systems/entityRenderer.js | no-set | - | death |
| `_selfBandBotY` | fly :14975 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 2: rendering/systems/entityRenderer.js, rendering/nodeLabels.js | - | - | never |
| `_selfBandHalfW` | fly :14977 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 3: rendering/nodeLabels.js, rendering/systems/entityRenderer.js, ui/mobile/QuestCoach.jsx | - | - | never |
| `_selfBandTopY` | fly :14962 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 6: rendering/systems/effectsRenderer.js, game/dropLines.js, rendering/systems/entityRenderer.js, +3 | - | - | never |
| `_selfChatTipY` | fly :14979 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_staffTipAt` | fly :13852 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 3: rendering/staffCastFx.js, game/staffFeel.js, rendering/systems/staffFeelFx.js | - | - | zone |
| `_staffTipBehind` | fly :14346 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 2: rendering/staffCastFx.js, rendering/systems/staffFeelFx.js | flag | - | never |
| `_staffTipX` | fly :13850 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 3: rendering/staffCastFx.js, game/staffFeel.js, rendering/systems/staffFeelFx.js | - | - | zone |
| `_staffTipY` | fly :13851 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 3: rendering/staffCastFx.js, game/staffFeel.js, rendering/systems/staffFeelFx.js | - | - | zone |
| `_standInBody` | fly :11987 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_standInBodyH` | fly :12721 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_standInFootY` | fly :12720 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_swordBodyH` | fly :13363 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_swordFootY` | fly :13359 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_swordJogLegs` | fly :13376 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_swordSwingDir` | fly :12232 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | rendering/systems/effectsRenderer.js | - | - | never |
| `_swordSwinging` | fly :12231 | rendering/systems/entityRenderer.js | rendering/systems/entityRenderer.js | 3: rendering/systems/effectsRenderer.js, rendering/systems/weaponFeelFx.js, ui/BroTown.jsx | - | - | never |
| `_waterBlows` | fly :130 | rendering/waterAttackFx.js | rendering/waterAttackFx.js | rendering/waterAttackFx.js | - | - | zone |
| `_bloodBursts` | fly :1112 | rendering/worldFx.js | rendering/worldFx.js | rendering/worldFx.js | - | - | zone |
| `__aliveAt` | fly :8860 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `__introLiftedAt` | fly :12851 | ui/BroTown.jsx | ui/BroTown.jsx | 8: ui/BroTown.jsx, game/achievements.js, game/dailyRewards.js, +5 | - | - | never |
| `__introLiftedZone` | fly :12854 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read (tests) | - | never |
| `__wdArmedAt` | fly :8852 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `__wdDark` | fly :8963 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `__wdEverLit` | fly :8963 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | flag | - | never |
| `__wdFastRebuiltAt` | fly :8977 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `__wdFirstNext` | fly :8882 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `__wdHb` | fly :8886 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `__wdNext` | fly :8884 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `__wdReloading` | fly :8805 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | flag | - | never |
| `_aimActive` | first :1245 | ui/BroTown.jsx | - | - | no-read | - | never |
| `_aimAngle` | first :1244 | ui/BroTown.jsx | 6: ui/BroTown.jsx, game/staffFeel.js, game/bowFeel.js, game/monsterCombat.js, game/tapJump.js, +1 | 11: rendering/systems/effectsRenderer.js, rendering/systems/entityRenderer.js, ui/BroTown.jsx, +8 | 2+ | - | zone |
| `_aimSrc` | fly :10474 | ui/BroTown.jsx | 5: ui/BroTown.jsx, game/monsterCombat.js, game/staffFeel.js, game/tapJump.js, game/targeting.js | 2: game/staffFeel.js, game/targeting.js | 2+, phase | - | zone |
| `_aiming` | fly :5387 | ui/BroTown.jsx | 7: ui/BroTown.jsx, game/rangedStick.js, game/climbActions.js, game/monsterCombat.js, game/shieldToggle.js, +2 | 10: game/staffFeel.js, game/combatHelpers.js, game/comboAim.js, +7 | 2+, flag | - | zone |
| `_arenaLastBgPoll` | fly :9111 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_arenaNotified` | fly :9157 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_atkEnergy` | fly :8279 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read | - | never |
| `_atkHoldUntil` | fly :10500 | ui/BroTown.jsx | ui/BroTown.jsx | 2: game/monsterCombat.js, game/tapJump.js | - | - | never |
| `_atkPending` | fly :5384 | ui/BroTown.jsx | 4: ui/BroTown.jsx, game/climbActions.js, game/shieldToggle.js, game/tapJump.js | game/tapJump.js | 2+, flag | - | zone |
| `_atkPressAt` | fly :10309 | ui/BroTown.jsx | ui/BroTown.jsx | game/monsterCombat.js | - | - | never |
| `_backpedaling` | fly :5618 | ui/BroTown.jsx | ui/BroTown.jsx | rendering/systems/entityRenderer.js | flag | - | never |
| `_bashDash` | fly :5270 | ui/BroTown.jsx | 3: ui/BroTown.jsx, game/abilities.js, game/zoneTransitions.js | 8: ui/BroTown.jsx, rendering/systems/entityRenderer.js, game/abilities.js, +5 | 2+ | zone | zone |
| `_bleedUntil` | never set | ui/BroTown.jsx | - | ui/BroTown.jsx | no-set | - | death |
| `_btnFree` | fly :6164 | ui/BroTown.jsx | ui/BroTown.jsx | game/nodeSeen.js | flag | - | ? |
| `_btnHarvest` | fly :6175 | ui/BroTown.jsx | ui/BroTown.jsx | 3: ui/BroTown.jsx, game/contextButton.js, game/nodeSeen.js | flag | - | never |
| `_campfire` | fly :6775 | ui/BroTown.jsx | 3: ui/BroTown.jsx, game/fireRefuse.js, game/zoneTransitions.js | 9: ui/BroTown.jsx, game/contextButton.js, networking/rpgSync.js, +6 | 2+ | zone | zone |
| `_chatBySelfTap` | fly :11064 | ui/BroTown.jsx | ui/BroTown.jsx | ui/mobile/QuestCoach.jsx | - | - | never |
| `_dashStrike` | fly :5273 | ui/BroTown.jsx | 3: ui/BroTown.jsx, game/abilities.js, game/zoneTransitions.js | ui/BroTown.jsx | 2+ | zone | zone |
| `_deskPressBash` | fly :10886 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | flag | - | never |
| `_deskPressLock` | fly :10797 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | zone |
| `_discGhost` | fly :6669 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_discRect` | fly :6646 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_discRectAt` | fly :6639 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_dmgBuff` | fly :15543 | ui/BroTown.jsx | 3: networking/wsClient.js, ui/BroTown.jsx, ui/panels/buildings/CookPanel.jsx | 2: ui/BroTown.jsx, game/fightFood.js | 2+ | - | rejoin |
| `_dmgBuffMul` | fly :15543 | ui/BroTown.jsx | 3: ui/BroTown.jsx, ui/panels/buildings/CookPanel.jsx, networking/wsClient.js | 2: game/fightFood.js, ui/BroTown.jsx | 2+ | - | rejoin |
| `_dtScale` | fly :4935 | ui/BroTown.jsx | ui/BroTown.jsx | 7: ui/BroTown.jsx, game/visualSystems.js, game/monsterCombat.js, +4 | - | - | never |
| `_facing` | fly :9411 | ui/BroTown.jsx | 6: ui/BroTown.jsx, game/visualSystems.js, game/farmWalk.js, game/monsterCombat.js, game/staffFeel.js, +1 | 7: game/visualSystems.js, rendering/systems/entityRenderer.js, game/abilities.js, +4 | 2+, phase | - | never |
| `_farmArtHold` | never set | ui/BroTown.jsx | - | 8: ui/BroTown.jsx, game/farmTrip.js, game/townWork.js, +5 | no-set | - | zone |
| `_firemaking` | fly :6757 | ui/BroTown.jsx | 3: ui/BroTown.jsx, game/fireRefuse.js, game/zoneTransitions.js | 8: ui/BroTown.jsx, rendering/systems/entityRenderer.js, rendering/systems/effectsRenderer.js, +5 | 2+ | zone | zone |
| `_frameCount` | fly :4892 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read (tests) | - | never |
| `_frameMs` | fly :4942 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_hasSled` | fly :14980 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | flag | - | never |
| `_hitStop` | fly :4982 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read | - | never |
| `_kaConfirmed` | fly :8071 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lJoyHeld` | fly :10192 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | flag | - | never |
| `_lJoyLiveUntil` | fly :10196 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_lJoyPreviewUntil` | fly :11260 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_lJoyShown` | fly :6725 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_lastAimAngle` | fly :9410 | ui/BroTown.jsx | 4: ui/BroTown.jsx, game/staffFeel.js, game/bowFeel.js, game/tapJump.js | 7: rendering/systems/entityRenderer.js, game/staffFeel.js, game/abilities.js, +4 | 2+ | - | never |
| `_lastBroadcastBa` | fly :8104 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lastBroadcastBlocking` | fly :8103 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lastBroadcastDead` | fly :8105 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lastBroadcastEx` | fly :8100 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lastBroadcastFacing` | fly :8058 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lastBroadcastGear` | fly :8106 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lastBroadcastX` | fly :8107 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lastBroadcastY` | fly :8107 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lastBroadcastZone` | fly :8107 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lastExBroadcast` | fly :8101 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_lastGatherNodeAt` | fly :7983 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_lastGatherNodeId` | fly :7982 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | zone |
| `_lastInputAt` | fly :8132 | ui/BroTown.jsx | 3: ui/BroTown.jsx, game/stickZones.js, networking/wsClient.js | ui/BroTown.jsx | 2+ | - | never |
| `_lastMoveBroadcast` | fly :8072 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_lastStatsUpdateSig` | fly :3625 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | rejoin |
| `_lastTrack` | fly :8140 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_mcEarly` | fly :9356 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read (tests) | - | never |
| `_mcTeachAt` | fly :9375 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_mcTeachN` | fly :9376 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read (tests) | - | never |
| `_miningOpen` | never set | ui/BroTown.jsx | - | ui/BroTown.jsx | no-set | - | never |
| `_mouseAimAngle` | fly :13220 | ui/BroTown.jsx | ui/BroTown.jsx | 4: ui/BroTown.jsx, game/bowFeel.js, game/desktopControls.js, +1 | - | - | never |
| `_mouseScreen` | fly :13221 | ui/BroTown.jsx | ui/BroTown.jsx | game/deskShield.js | - | - | never |
| `_mouseWorldX` | fly :13223 | ui/BroTown.jsx | ui/BroTown.jsx | rendering/systems/effectsRenderer.js | - | - | zone |
| `_mouseWorldY` | fly :13224 | ui/BroTown.jsx | ui/BroTown.jsx | rendering/systems/effectsRenderer.js | - | - | zone |
| `_nearHouse` | fly :6018 | ui/BroTown.jsx | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/desktopControls.js | - | - | zone |
| `_nearNode` | fly :6100 | ui/BroTown.jsx | ui/BroTown.jsx | 4: ui/BroTown.jsx, game/contextButton.js, game/desktopControls.js, +1 | - | - | zone |
| `_nearNpc` | fly :6933 | ui/BroTown.jsx | ui/BroTown.jsx | 2: game/desktopControls.js, ui/BroTown.jsx | - | - | zone |
| `_nearPetHouse` | fly :6036 | ui/BroTown.jsx | ui/BroTown.jsx | 2: game/desktopControls.js, ui/BroTown.jsx | - | - | zone |
| `_nearWheelBuilding` | fly :5983 | ui/BroTown.jsx | ui/BroTown.jsx | 3: ui/BroTown.jsx, game/desktopControls.js, game/interactions.js | - | - | zone |
| `_nearWheelDoor` | fly :6031 | ui/BroTown.jsx | ui/BroTown.jsx | 3: ui/BroTown.jsx, game/desktopControls.js, ui/panels/TrapButton.jsx | - | - | zone |
| `_nearWorkshop` | fly :6026 | ui/BroTown.jsx | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/desktopControls.js | - | - | zone |
| `_netHold` | never set | ui/BroTown.jsx | - | 8: ui/BroTown.jsx, game/farmTrip.js, game/achievements.js, +5 | no-set | - | rejoin |
| `_npcProxLatch` | never set | ui/BroTown.jsx | - | ui/BroTown.jsx | no-set | - | zone |
| `_perf` | fly :4906 | ui/BroTown.jsx | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/renderFrame.js | - | - | never |
| `_petFetch` | fly :7191 | ui/BroTown.jsx | 3: game/petFetch.js~, networking/wsClient.js, ui/BroTown.jsx | 3: ui/BroTown.jsx, networking/wsClient.js, rendering/systems/entityRenderer.js | 2+ | - | zone |
| `_petPrevPX` | fly :7196 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_petPrevPY` | fly :7196 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_petX` | fly :7160 | ui/BroTown.jsx | 4: ui/BroTown.jsx, game/trapping.js, ui/panels/InventoryPanel.jsx, ui/panels/PetHousePanel.jsx | 4: ui/BroTown.jsx, game/trapping.js, networking/wsClient.js, +1 | 2+ | - | zone |
| `_petY` | fly :7161 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/trapping.js | 4: ui/BroTown.jsx, game/trapping.js, networking/wsClient.js, +1 | 2+ | - | zone |
| `_playerCount` | fly :2382 | ui/BroTown.jsx | ui/BroTown.jsx | ui/mobile/ChatBubble.jsx | - | - | rejoin |
| `_playtimeTick` | fly :7772 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_proxNode` | fly :6086 | ui/BroTown.jsx | ui/BroTown.jsx | 2: game/desktopControls.js, ui/BroTown.jsx | - | - | zone |
| `_pvpReputation` | never set | ui/BroTown.jsx | - | ui/BroTown.jsx | no-set | - | never |
| `_rBtnLiveUntil` | fly :6405 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_rBtnPressUntil` | fly :6421 | ui/BroTown.jsx | ui/BroTown.jsx | 2: game/tapJump.js, ui/BroTown.jsx | - | - | never |
| `_rBtnShown` | fly :6724 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_rJoyLiveUntil` | fly :10282 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_raft` | first :1297 | ui/BroTown.jsx | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/zoneMechanics.js | flag | - | never |
| `_railCss` | fly :5924 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_railCssAt` | fly :5921 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_restPending` | fly :8006 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | flag | - | never |
| `_resumeSpot` | fly :12545 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read (tests) | - | never |
| `_shieldAimMouse` | fly :8302 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_shieldAngle` | fly :8305 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/shieldToggle.js | 7: rendering/systems/entityRenderer.js, game/abilities.js, game/combatHelpers.js, +4 | 2+ | - | death |
| `_shieldKb` | fly :9985 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/shieldToggle.js | ui/BroTown.jsx | 2+, flag | - | death |
| `_shieldMouse` | fly :9978 | ui/BroTown.jsx | 3: ui/BroTown.jsx, game/desktopControls.js, game/shieldToggle.js | game/desktopControls.js | 2+, flag | - | death |
| `_sled` | first :1293 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/zoneMechanics.js | 4: game/zoneMechanics.js, ui/BroTown.jsx, game/climbActions.js, +1 | 2+ | - | zone |
| `_sleeping` | fly :5695 | ui/BroTown.jsx | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/interactions.js | - | - | zone |
| `_slideVx` | fly :5047 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | zone |
| `_slideVy` | fly :5047 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | zone |
| `_snowballCd` | fly :14614 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_snowballs` | first :1289 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/zoneMechanics.js | - | 2+, no-read | - | zone |
| `_snowmen` | first :1291 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/zoneMechanics.js | ui/BroTown.jsx | 2+ | - | zone |
| `_spdBuffMul` | fly :15546 | ui/BroTown.jsx | 3: networking/wsClient.js, ui/BroTown.jsx, ui/panels/buildings/CookPanel.jsx | ui/BroTown.jsx | 2+ | - | rejoin |
| `_staleTouches` | fly :11905 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read (tests) | - | never |
| `_statsSavedJson` | fly :9074 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_tapActs` | fly :11592 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read | - | never |
| `_tapEmptySeq` | fly :13656 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_torch` | first :1295 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/zoneMechanics.js | 2: ui/BroTown.jsx, game/zoneMechanics.js | 2+ | - | zone |
| `_touchHandledAt` | fly :13087 | ui/BroTown.jsx | 2: ui/BroTown.jsx, ui/ExtractionSwipeLayer.jsx | ui/BroTown.jsx | 2+ | - | never |
| `_tourStarted` | fly :2142 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_townArtHold` | never set | ui/BroTown.jsx | - | 6: ui/BroTown.jsx, game/farmTrip.js, game/dungeonArt.js, +3 | no-set | - | zone |
| `_trailTimer` | fly :7123 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_tutorialDoneAt` | fly :7868 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `_tutorialStep` | fly :2114 | ui/BroTown.jsx | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/playerActions.js | - | - | never |
| `_uiBusy` | never set | ui/BroTown.jsx | - | 3: ui/BroTown.jsx, game/aimMarks.js, game/contextButton.js | no-set | - | never |
| `_userCycledSlot` | fly :10023 | ui/BroTown.jsx | ui/BroTown.jsx | networking/wsClient.js | flag | - | never |
| `_viewH` | fly :5005 | ui/BroTown.jsx | 2: rendering/pixiRenderer.js, ui/BroTown.jsx | 16: rendering/systems/entityRenderer.js, game/targeting.js, rendering/wheelDoors.js, +13 | 2+ | - | never |
| `_viewW` | fly :5004 | ui/BroTown.jsx | 2: rendering/pixiRenderer.js, ui/BroTown.jsx | 18: rendering/systems/entityRenderer.js, rendering/systems/effectsRenderer.js, game/targeting.js, +15 | 2+ | - | never |
| `_wasMovingBcast` | fly :8007 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | flag | - | never |
| `_weaponSwapFlash` | fly :10039 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read | - | never |
| `_wellRestedUntil` | never set | ui/BroTown.jsx | - | 2: ui/BroTown.jsx, ui/panels/buildings/FarmPanel.jsx | no-set | - | death |
| `_wheelMem` | fly :13364 | ui/BroTown.jsx | 2: game/deskCombos.js~, ui/BroTown.jsx | ui/BroTown.jsx | 2+~ | - | never |
| `autoAttack` | first :1240 | ui/BroTown.jsx | 6: ui/BroTown.jsx, game/rangedStick.js, game/climbActions.js, game/freeAttack.js, game/shieldToggle.js, +1 | 10: ui/BroTown.jsx, game/monsterCombat.js, rendering/systems/effectsRenderer.js, +7 | 2+ | - | zone |
| `bodyLegs` | first :1238 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/characterRecord.js | 3: ui/BroTown.jsx, networking/wsClient.js, rendering/systems/entityRenderer.js | 2+ | rejoin | never |
| `bodySize` | first :1239 | ui/BroTown.jsx | ui/BroTown.jsx | 3: networking/wsClient.js, rendering/systems/entityRenderer.js, ui/BroTown.jsx | - | - | never |
| `bodyTorso` | first :1237 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/characterRecord.js | 3: ui/BroTown.jsx, networking/wsClient.js, rendering/systems/entityRenderer.js | 2+ | rejoin | never |
| `collectedIds` | first :1250 | ui/BroTown.jsx | - | - | no-read | - | never |
| `collectibles` | first :1248 | ui/BroTown.jsx | ui/BroTown.jsx | - | no-read | - | zone |
| `destroyedTrees` | first :1264 | ui/BroTown.jsx | - | - | no-read | - | zone |
| `fishTimer` | first :1266 | ui/BroTown.jsx | - | - | no-read | - | zone |
| `lastBroadcast` | first :1232 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | never |
| `lockedTarget` | first :1269 | ui/BroTown.jsx | 17: game/targeting.js, ui/BroTown.jsx, data/gameSystems.js~, game/zoneTransitions.js, game/duelLock.js, +12 | 26: game/monsterCombat.js, rendering/systems/effectsRenderer.js, ui/BroTown.jsx, +23 | 2+ | zone, death, rejoin | zone+rejoin |
| `myAvatar` | first :1228 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/characterRecord.js | 5: ui/BroTown.jsx, rendering/systems/entityRenderer.js, networking/wsClient.js, +2 | 2+ | rejoin | never |
| `myBroData` | first :1229 | ui/BroTown.jsx | ui/BroTown.jsx | 2: ui/BroTown.jsx, ui/panels/InfoPanel.jsx | - | - | never |
| `myColor` | first :1227 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/characterRecord.js | 8: ui/BroTown.jsx, game/chat.js, ui/mobile/ChatBubble.jsx, +5 | 2+ | rejoin | never |
| `myName` | first :1226 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/characterRecord.js | 20: ui/BroTown.jsx, game/chat.js, networking/wsClient.js, +17 | 2+ | rejoin | never |
| `nearBuilding` | first :1235 | ui/BroTown.jsx | ui/BroTown.jsx | 3: game/desktopControls.js, ui/BroTown.jsx, game/interactions.js | - | - | zone |
| `npcs` | first :1254 | ui/BroTown.jsx | 15: ui/BroTown.jsx, game/townsfolkDay.js~, game/race.js~, game/monsterCombat.js~, game/moveSounds.js~, +10 | 18: ui/BroTown.jsx, game/questRoute.js, game/contextButton.js, +15 | 2+ | zone, death | zone |
| `rpg` | first :1258 | ui/BroTown.jsx | 55: ui/BroTown.jsx, networking/wsClient.js, data/gameSystems.js~, networking/gameEvents.js, ui/mobile/dash/equipActions.js~, +50 | 171: ui/BroTown.jsx, networking/wsClient.js, game/monsterCombat.js, +168 | 2+ | zone, rejoin | never |
| `score` | first :1252 | ui/BroTown.jsx | - | - | no-read (tests) | - | never |
| `shieldEnd` | first :1305 | ui/BroTown.jsx | 2: ui/BroTown.jsx, game/shieldToggle.js | 2: game/monsterCombat.js, game/projectiles.js | 2+ | - | death |
| `stats` | first :1307 | ui/BroTown.jsx | 9: ui/BroTown.jsx, game/interactions.js, networking/gameEvents.js, game/chat.js, game/zoneMechanics.js, +4 | 10: game/interactions.js, ui/BroTown.jsx, game/chat.js, +7 | 2+ | - | never |
| `swingAngle` | first :1271 | ui/BroTown.jsx | - | - | no-read | - | never |
| `trail` | first :1246 | ui/BroTown.jsx | ui/BroTown.jsx | ui/BroTown.jsx | - | - | zone |
| `weapon` | first :1241 | ui/BroTown.jsx | - | - | no-read (tests) | - | never |
| `_harvestKeys` | fly :729 | ui/ExtractionSwipeLayer.jsx | ui/ExtractionSwipeLayer.jsx | game/desktopControls.js | - | - | never |
| `activeQuest` | never set | ui/GameApp.jsx | - | ui/GameApp.jsx | no-set | - | never |
| `journey` | never set | ui/GameApp.jsx | - | ui/GameApp.jsx | no-set | - | never |
| `rpgState` | never set | ui/GameApp.jsx | - | ui/GameApp.jsx | no-set | - | never |
| `_dropLinesAt` | fly :636 | ui/XpFlyOverlay.jsx | 2: game/killXp.js, ui/XpFlyOverlay.jsx | game/dropLines.js | 2+ | - | never |
| `_hudPopups` | fly :582 | ui/XpFlyOverlay.jsx | ui/XpFlyOverlay.jsx | 2: ui/XpFlyOverlay.jsx, ui/mobile/ZoneHeader.jsx | - | - | never |
| `_xpBarLastGainTs` | fly :223 | ui/XpFlyOverlay.jsx | ui/XpFlyOverlay.jsx | ui/XpFlyOverlay.jsx | - | - | never |
| `_teachNode` | fly :153 | ui/deskTeach.js | ui/deskTeach.js | rendering/systems/wheelMinimap.js | - | - | zone |
| `visitedZones` | never set | ui/mobile/dash/MapPanel.jsx | - | ui/mobile/dash/MapPanel.jsx | no-set | - | never |
| `playerId` | never set | ui/mobile/dash/itemActions.js | - | 2: ui/mobile/dash/itemActions.js, ui/panels/InventoryPanel.jsx | no-set | - | never |
| `_blocked` | fly :172 | ui/mobile/sheet/friendsModel.js | ui/mobile/sheet/friendsModel.js | ui/mobile/sheet/friendsModel.js | - | - | never |
| `_friends` | fly :147 | ui/mobile/sheet/friendsModel.js | ui/mobile/sheet/friendsModel.js | ui/mobile/sheet/friendsModel.js | - | - | never |
| `blocked` | fly :172 | ui/mobile/sheet/friendsModel.js | ui/mobile/sheet/friendsModel.js | ui/mobile/sheet/friendsModel.js | - | - | never |
| `friends` | fly :147 | ui/mobile/sheet/friendsModel.js | ui/mobile/sheet/friendsModel.js | ui/mobile/sheet/friendsModel.js | - | - | never |
| `zone` | never set | ui/mobile/sheet/friendsModel.js | - | ui/mobile/sheet/friendsModel.js | no-set | - | never |
| `_pendingClanInvite` | fly :28 | ui/panels/ClanInviteCard.jsx | 3: ui/panels/ClanInviteCard.jsx, networking/gameEvents.js, ui/panels/ClanPanel.jsx | 4: ui/BroTown.jsx, networking/gameEvents.js, ui/panels/ClanPanel.jsx, +1 | 2+ | - | rejoin |
| `_clanData` | fly :564 | ui/panels/ClanPanel.jsx | 3: ui/panels/ClanPanel.jsx, networking/gameEvents.js, ui/BroTown.jsx | 10: networking/gameEvents.js, ui/BroTown.jsx, ui/panels/WarBanner.jsx, +7 | 2+ | - | rejoin |
| `_clanPaintColor` | fly :491 | ui/panels/ClanPanel.jsx | ui/panels/ClanPanel.jsx | ui/panels/ClanPanel.jsx | - | - | never |
| `_clanPainting` | fly :570 | ui/panels/ClanPanel.jsx | ui/panels/ClanPanel.jsx | ui/panels/ClanPanel.jsx | flag | - | never |
| `_warTarget` | fly :866 | ui/panels/ClanPanel.jsx | ui/panels/ClanPanel.jsx | ui/panels/ClanPanel.jsx | - | - | never |
| `_warTargetData` | fly :867 | ui/panels/ClanPanel.jsx | ui/panels/ClanPanel.jsx | ui/panels/ClanPanel.jsx | - | - | never |
| `_warZone` | fly :791 | ui/panels/ClanPanel.jsx | ui/panels/ClanPanel.jsx | ui/panels/ClanPanel.jsx | - | - | never |
| `_customDungeonTerrain` | fly :939 | ui/panels/DungeonCreatorPanel.jsx | ui/panels/DungeonCreatorPanel.jsx | - | no-read | - | zone |
| `_preDungeonMap` | fly :899 | ui/panels/DungeonCreatorPanel.jsx | ui/panels/DungeonCreatorPanel.jsx | - | no-read | - | zone |
| `_preDungeonMonsters` | fly :900 | ui/panels/DungeonCreatorPanel.jsx | ui/panels/DungeonCreatorPanel.jsx | - | no-read | - | zone |
| `_preDungeonNodes` | fly :901 | ui/panels/DungeonCreatorPanel.jsx | ui/panels/DungeonCreatorPanel.jsx | - | no-read | - | zone |
| `_fbLastFilter` | fly :171 | ui/panels/FeedbackPanel.jsx | ui/panels/FeedbackPanel.jsx | ui/panels/FeedbackPanel.jsx | - | - | never |
| `_pvpThreatCdUntil` | fly :601 | ui/panels/InspectPlayerPanel.jsx | ui/panels/InspectPlayerPanel.jsx | ui/panels/InspectPlayerPanel.jsx | - | - | never |
| `_lbLastTab` | fly :168 | ui/panels/LeaderboardPanel.jsx | ui/panels/LeaderboardPanel.jsx | ui/panels/LeaderboardPanel.jsx | - | - | never |
| `_lbServerData` | fly :169 | ui/panels/LeaderboardPanel.jsx | ui/panels/LeaderboardPanel.jsx | ui/panels/LeaderboardPanel.jsx | - | - | never |
| `_mktLastRefresh` | fly :828 | ui/panels/buildings/ExchangePanel.jsx | ui/panels/buildings/ExchangePanel.jsx | ui/panels/buildings/ExchangePanel.jsx | - | - | never |
| `_gambleWager` | fly :154 | ui/panels/buildings/GamblePanel.jsx | ui/panels/buildings/GamblePanel.jsx | ui/panels/buildings/GamblePanel.jsx | - | - | never |
| `_arenaHistoryLoaded` | fly :944 | ui/panels/buildings/PartyPanel.jsx | ui/panels/buildings/PartyPanel.jsx | ui/panels/buildings/PartyPanel.jsx | flag | - | never |
| `_arenaLastPoll` | fly :199 | ui/panels/buildings/PartyPanel.jsx | ui/panels/buildings/PartyPanel.jsx | ui/panels/buildings/PartyPanel.jsx | - | - | never |
| `_smithyTab` | fly :115 | ui/panels/buildings/SmithyPanel.jsx | ui/panels/buildings/SmithyPanel.jsx | ui/panels/buildings/SmithyPanel.jsx | - | - | never |
| `_wwType` | fly :77 | ui/panels/buildings/WoodworkPanel.jsx | ui/panels/buildings/WoodworkPanel.jsx | ui/panels/buildings/WoodworkPanel.jsx | - | - | never |

## The phases (step 5.3b's starting list)

Every row marked `phase`, with the words the code sets it to or compares it with, and how many functions
set it (a phase with one door has one).

| where | name | the words seen | set in |
|---|---|---|---|
| `S` | `_realtimeStatus` | connected, frozen, idle, rejected, superseded | 1: game/connectionDoor.js connTo |
| `S` | `_latchPhase` | idle | 1: game/latch.js latchTo |
| `S` | `_pvpSkullType` | red, white | 1: game/skullDoor.js skullTo |
| `S` | `_lockDroppedWhy` | dead, far, gone, latch, weapon | 2 functions |
| `S` | `currentZone` | farm_home, frost, hollows, tidal, town, wheel | 1: game/zoneTransitions.js changeZone |
| `S` | `_facingSrc` | aim, climb, facingAngle, fallback, moving, shield, stick | 1: rendering/systems/entityRenderer.js _updatePlayer |
| `S` | `_aimSrc` | lock, mouse, stick, tap | 7 functions |
| `S` | `_facing` | down, up | 9 functions |
| game/chatChannel.js | `_mode` | area, party, whisper | 1: game/chatChannel.js setMode |
| rendering/bodyRecolor.js | `_bakeTag` | , jog-east | 1: rendering/bodyRecolor.js setBakeTag |
| rendering/characterPortrait.js | `_portraitForce` | every, fresh | 1: rendering/characterPortrait.js __btPortraitCompare |
| ui/panels/TradeWindowPanel.jsx | `_tradeSide` | 0, 1 | 1: ui/panels/TradeWindowPanel.jsx tradeLanesCls |

### The plan's machines, and what carries each today (suggested, not confirmed)

Step 5.3b names the state machines to make explicit. Most are not one field today: they are spread over
flags, clocks and objects that no word-rule finds. A reader marked the rows that plainly carry each
(the script's `MACHINES` table). A starting list for card L, not a finding.

| machine | fields of `S` | top-of-file variables |
|---|---|---|
| life | `_deathCard` `_deathStart` `_dying` | - |
| zone | `_spawnToWheel` `currentZone` | `COLS` (data/gameSystems.js), `ROWS` (data/gameSystems.js), `TOWN_H` (data/gameSystems.js), `TOWN_W` (data/gameSystems.js), `_lastZone` (ui/zoneBannerOverlay.js) |
| duel | `_activeDuel` `_inDuel` | - |
| trade | `_t2DoneWatch` `_t2Leave` `_t2Live` `_t2QuietUntil` | - |
| party | `_party` | - |
| harvest | `_extraction` `_nearNode` `_proxNode` | - |
| guard | `_blockPose` `_shieldAngle` `_shieldAutoReleased` `_shieldCdUntil` `_shieldKb` `_shieldMouse` `_shieldStamina` `_shieldUp` `shieldActive` `shieldEnd` | `blockRingBus` (ui/mobile/blockRingBus.js), `state` (ui/mobile/blockRingBus.js) |
| dungeon | `_customDungeonConfig` `_customDungeonTerrain` `_dungeonBack` `_dungeonBossSpawned` `_dungeonClear` `_dungeonComplete` `_dungeonDepth` `_dungeonEnteredAt` `_dungeonMaxWaves` `_dungeonWave` `_dungeonZone` `_inCustomDungeon` `_inDungeon` `_preDungeonMap` `_preDungeonMonsters` `_preDungeonNodes` `_preDungeonPos` `_serverDungeon` `_wheelDungeonOpening` | - |
| arena | `_arenaInvolved` `_arenaMatch` `_arenaStakeBoard` `_arenaTournamentId` | - |
| fishing | `fishTimer` | - |
| connection | `_authRejects` `_frozenByAdmin` `_httpToken` `_joinId` `_joinKey` `_joinRejectedFatal` `_joinedId` `_keyFellBack` `_keyIdAsked` `_netHold` `_realtimeStatus` `_tabClaim` `_tabMoved` `_verifyToken` `channel` | `_state` (networking/serverReady.js), `_veil` (networking/serverReady.js), `_veilTimer` (networking/serverReady.js), `_waiters` (networking/serverReady.js), `el` (ui/DeviceScreen.js), `el` (ui/LingerScreen.js), `nextAt` (ui/LingerScreen.js), `timer` (ui/LingerScreen.js), `el` (ui/OriginScreen.js), `attempts` (ui/RoomFullScreen.js), `el` (ui/RoomFullScreen.js), `nextAt` (ui/RoomFullScreen.js), `timer` (ui/RoomFullScreen.js) |
| loading | `__introLiftedAt` `__introLiftedZone` `_avatarArtHold` `_bodyPlaceDue` `_farmArtHold` `_townArtHold` `_wheelTripVeil` `_zoneLoading` | `_ready` (game/worldTrial.js), `_zoneLoadEl` (game/zoneTransitions.js), `_fxPreload` (rendering/systems/effectsRenderer.js), `prewarmProgress` (rendering/systems/entityRenderer.js), `_residentZoneMaps` (rendering/tiledMaps.js), `_readyAt` (ui/loadingGate.js), `_up` (ui/loadingGate.js), `_waiting` (ui/loadingGate.js), `_worldIn` (ui/loadingGate.js) |
| window | `_miningOpen` `_npcProxLatch` `_uiBusy` | `_win` (game/dailyRewards.js), `_st` (game/loginSpinWheel.js), `_state` (ui/mobile/ChestReveal.jsx), `_open` (ui/mobile/controlsTutorialBus.js), `state` (ui/mobile/dash/itemDetailBus.js), `state` (ui/mobile/dash/spendConfirmBus.js), `dashboardPanelBus` (ui/mobile/dashboardPanelBus.js), `_open` (ui/mobile/infoPopupBus.js), `state` (ui/mobile/inspectCardBus.js), `inventoryBus` (ui/mobile/inventoryBus.js), `state` (ui/mobile/inventoryBus.js), `_depth` (ui/mobile/modalGuardBus.js), `openThread` (ui/mobile/sheet/friendsSync.js), `_pending` (ui/mobile/sheet/heroSectionBus.js), `heroSectionBus` (ui/mobile/sheet/heroSectionBus.js), `uiBusyBus` (ui/mobile/uiBusyBus.js), `state` (ui/mobile/wheelBus.js) |

## The variables at the top of files

The system (provisional) is the row's own file. **what** is how it is declared and what it is made as.
**written by** leaves the row's own file out when it is the only writer (`own`).

| file | line | name | what | written by | read by | marks | written at (today) | should reset (suggested, not confirmed) |
|---|---|---|---|---|---|---|---|---|
| data/abilities.js | 204 | `_blockScale` | var bool | own | own | flag | rejoin | rejoin |
| data/abilities.js | 208 | `_enabled` | var bool | own | own | flag | rejoin | rejoin |
| data/achievements.js | 107 | `BY_ID` | const object | own | own | - | - | never |
| data/bowFeelSound.js | 29 | `_noise` | var null | own | own | - | - | never |
| data/effects.js | 366 | `WORLDVIEW_ARRIVAL` | const object | game/worldTrial.js | 3: game/zoneTransitions.js, data/effects.js, game/worldTrial.js | - | - | never |
| data/effects.js | 368 | `WORLDVIEW_EXITS` | const array | game/worldTrial.js | 5: game/zoneTransitions.js, rendering/systems/tileRenderer.js, data/effects.js, +2 | - | - | never |
| data/fishVariants.js | 27 | `NAME` | const object | own | own | - | - | never |
| data/footstepClips.js | 9 | `FOOTSTEP_CLIPS` | const object | own | 3: data/gameDisplay.js, ui/panels/SoundStudio.jsx, data/footstepClips.js | - | - | never |
| data/gameDisplay.js | 1250 | `BT_AUDIO` | const call | 9: data/gameDisplay.js, game/eventSounds.js, game/clientOffApply.js, game/ambientBeds.js, +5 | 76: game/monsterCombat.js, networking/gameEvents.js, ui/GameApp.jsx, +73 | 2+ | zone, death | never |
| data/gameSystems.js | 1254 | `_fishHealLadder` | var bool | own | own | flag | rejoin | rejoin |
| data/gameSystems.js | 2535 | `WEAPON_STASH_MAX` | let number | own | 10: ui/menus3/Menus3Make.jsx, ui/menus3/Menus3Wood.jsx, game/groundLoot.js, +7 | - | rejoin | rejoin |
| data/gameSystems.js | 2861 | `TOWN_W` | let value | own | 2: ui/BroTown.jsx, data/gameSystems.js | - | zone, death | zone |
| data/gameSystems.js | 2862 | `TOWN_H` | let value | own | 2: ui/BroTown.jsx, data/gameSystems.js | - | zone, death | zone |
| data/gameSystems.js | 2863 | `COLS` | let value | own | own | - | zone, death | zone |
| data/gameSystems.js | 2864 | `ROWS` | let value | own | own | - | zone, death | zone |
| data/gameSystems.js | 3496 | `_t2BenchEnabled` | var bool | own | own | flag | rejoin | rejoin |
| data/gameSystems.js | 4289 | `_gridCapsEnabled` | var bool | own | own | flag | rejoin | rejoin |
| data/gameSystems.js | 4300 | `_t2SimpleEnabled` | var bool | own | own | flag | rejoin | rejoin |
| data/gameSystems.js | 5103 | `discoveredCollisions` | const Set | own | 3: data/gameSystems.js, ui/panels/EncyclopediaPanel.jsx, ui/panels/InventoryPanel.jsx | - | - | never |
| data/gameSystems.js | 5120 | `discoveredMonsters` | const Set | own | 2: ui/panels/EncyclopediaPanel.jsx, data/gameSystems.js | - | - | never |
| data/gameSystems.js | 5136 | `discoveredMaterials` | const Set | own | 2: ui/panels/EncyclopediaPanel.jsx, data/gameSystems.js | - | - | never |
| data/gameSystems.js | 5152 | `visitedZones` | const Set | own | 2: data/gameSystems.js, ui/panels/EncyclopediaPanel.jsx | - | zone | never |
| data/gameSystems.js | 5517 | `_gearQ` | var bool | own | own | flag | rejoin | rejoin |
| data/gameSystems.js | 8152 | `_npcHasQuestCache` | var null | own | own | - | - | never |
| data/gameSystems.js | 8273 | `_doorCache` | var null | own | own | - | - | never |
| data/gameSystems.js | 8274 | `_doorCount` | var number | own | own | - | - | never |
| data/gameSystems.js | 8291 | `_closedDoorZones` | var null | own | own | - | - | never |
| data/gameSystems.js | 8309 | `_grottoParty` | var null | own | own | - | rejoin | rejoin |
| data/gameSystems.js | 8356 | `_wheelDoorActions` | var null | own | own | - | - | never |
| data/gameSystems.js | 8467 | `_questsByNpc` | let null | own | own | - | - | never |
| data/gameSystems.js | 8468 | `_questEntries` | let null | own | own | - | - | never |
| data/monsterDeathZones.js | 292 | `_resolved` | const Map | own | own | - | - | never |
| data/oneFormula.js | 33 | `_on` | var bool | own | own | flag | rejoin | rejoin |
| data/oneFormula.js | 42 | `_oneLevel` | var bool | own | own | flag | rejoin | rejoin |
| data/oneFormula.js | 51 | `_gearOnLevel` | var bool | own | own | flag | rejoin | rejoin |
| data/ownerIcons.js | 49 | `SCENES` | const object | own | own | - | - | never |
| data/partners.js | 56 | `_on` | var bool | own | own | flag | - | ? |
| data/partners.js | 61 | `_world` | var null | own | own | - | - | ? |
| data/partners.js | 68 | `_rungWant` | var null | own | own | - | - | ? |
| data/prog3.js | 403 | `_enabled` | var bool | own | own | flag | rejoin | rejoin |
| data/prog3.js | 414 | `_prog3x` | var bool | own | own | flag | rejoin | rejoin |
| data/prog3.js | 427 | `_prog3elem` | var bool | own | own | flag | rejoin | rejoin |
| data/prog3.js | 441 | `_prog3shared` | var bool | own | own | flag | rejoin | rejoin |
| data/prog3.js | 458 | `_sixPoints` | var bool | own | own | flag | rejoin | ? |
| data/prog3.js | 468 | `_prog3rel` | var bool | own | own | flag | rejoin | rejoin |
| data/prog3.js | 479 | `_statFree` | var bool | own | own | flag | rejoin | rejoin |
| data/prog3.js | 580 | `_burstCaps` | var bool | own | own | flag | rejoin | rejoin |
| data/prog3.js | 593 | `_milestonesRetired` | var bool | own | own | flag | - | rejoin |
| data/prog3.js | 627 | `_luckSize` | var bool | own | own | flag | - | ? |
| data/prog3.js | 629 | `_manaRung` | var bool | own | own | flag | - | ? |
| data/prog3.js | 634 | `_shortRanged` | var bool | own | own | flag | - | ? |
| data/prog3.js | 653 | `_blockByHit` | var bool | own | own | flag | - | ? |
| data/prog3.js | 658 | `_stamBlock` | var bool | own | own | flag | - | ? |
| data/raceTally.js | 14 | `lost` | let number | own | own | - | - | never |
| data/soundFold.js | 37 | `_a` | let null | own | own | - | - | never |
| data/soundFold.js | 37 | `_b` | let null | own | own | - | - | never |
| data/soundFold.js | 37 | `_m` | let null | own | own | - | - | never |
| data/soundFold.js | 122 | `_sa` | let null | own | own | - | - | ? |
| data/soundFold.js | 122 | `_sb` | let null | own | own | - | - | ? |
| data/soundFold.js | 122 | `_sm` | let null | own | own | - | - | ? |
| data/soundFold.js | 123 | `_slicedLine` | let call | own | own | - | - | ? |
| data/statDemoAssets.js | 44 | `_blueSheets` | let null | own | own | - | - | never |
| data/weaponFeelSound.js | 39 | `_noise` | var null | own | own | - | - | never |
| data/wheelLands.js | 22 | `LOOK` | const object | own | own | - | - | never |
| data/worldProps.js | 841 | `_blockerCache` | const object | own | own | - | - | never |
| data/worldProps.js | 851 | `_blockerHook` | let null | own | own | - | - | zone |
| data/zoneBanner.js | 50 | `ZONE_BANNER_THEME` | const object | own | 2: rendering/zoneBannerPreload.js, data/zoneBanner.js | - | - | never |
| data/zoneBanner.js | 86 | `ZONE_BANNER_STRIPS` | const object | own | 2: rendering/zoneBannerPreload.js, data/zoneBanner.js | - | - | never |
| data/zones.js | 2 | `ZONES` | const object | 4: networking/gameEvents.js, data/gameDisplay.js, game/wheelDungeons.js, game/zoneTransitions.js | 54: game/zoneTransitions.js, game/wheelDungeons.js, networking/gameEvents.js, +51 | 2+ | zone, death | never |
| debug/busyBeat.js | 23 | `_base` | let value | own | own | - | - | never |
| debug/busyBeat.js | 23 | `_last` | let number | own | own | - | - | never |
| debug/busyBeat.js | 23 | `_n` | let number | own | own | - | - | never |
| debug/busyBeat.js | 23 | `_on` | let bool | own | own | flag | - | never |
| debug/busyBeat.js | 24 | `_gaps` | const typed array | own | own | - | - | never |
| debug/busyBeat.js | 25 | `_gi` | let number | own | own | - | - | never |
| debug/busyBeat.js | 25 | `_gn` | let number | own | own | - | - | never |
| debug/busyBeat.js | 26 | `_held` | const array | own | own | - | - | never |
| debug/crashTrap.js | 50 | `_flushTimer` | let null | own | own | - | - | never |
| debug/crashTrap.js | 51 | `_flushAt` | let number | own | own | - | - | never |
| debug/crashTrap.js | 54 | `_lastSentKey` | let string | own | own | - | - | never |
| debug/crashTrap.js | 125 | `_rebuilds` | let number | own | own | - | - | never |
| debug/crashTrap.js | 173 | `_aliveAt` | let number | own | own | - | - | never |
| debug/crashTrap.js | 174 | `_aliveChan` | let null | own | own | - | - | never |
| debug/crashTrap.js | 192 | `_markWhere` | let null | own | own | - | - | ? |
| debug/crashTrap.js | 193 | `_death` | let null | own | own | - | - | ? |
| debug/crashTrap.js | 194 | `_glLost` | let number | own | own | - | - | ? |
| debug/debugBus.js | 10 | `listeners` | const Set | own | own | - | - | never |
| debug/debugBus.js | 11 | `logs` | const array | own | own | - | - | never |
| debug/debugBus.js | 12 | `wsFrames` | const array | own | own | - | - | never |
| debug/debugBus.js | 13 | `commands` | const Map | own | own | - | - | never |
| debug/debugBus.js | 14 | `commandHistory` | let array | own | own | - | - | never |
| debug/debugBus.js | 16 | `state` | const object | own | own | - | - | never |
| debug/debugBus.js | 51 | `consoleHooked` | let bool | own | own | flag | - | never |
| debug/debugBus.js | 72 | `wsHooked` | let bool | own | own | flag | - | never |
| debug/debugBus.js | 204 | `debugBus` | const object | debug/DebugOverlay.jsx | 4: debug/DebugOverlay.jsx, ui/GameApp.jsx, debug/debugBus.js, +1 | - | - | never |
| debug/perfHud.js | 44 | `_stickHi` | let number | own | own | - | - | never |
| debug/perfHud.js | 44 | `_stickLo` | let number | own | own | - | - | never |
| debug/perfHud.js | 44 | `_stickOn` | let bool | own | own | flag | - | never |
| debug/perfHud.js | 65 | `el` | let null | own | own | - | - | never |
| debug/perfHud.js | 138 | `_chip` | let null | own | own | - | - | never |
| debug/perfTracker.js | 31 | `ring` | const array | own | own | - | - | never |
| debug/perfTracker.js | 32 | `ringIdx` | let number | own | own | - | - | never |
| debug/perfTracker.js | 33 | `ringCount` | let number | own | own | - | - | never |
| debug/perfTracker.js | 35 | `longFrames` | const array | own | own | - | - | never |
| debug/perfTracker.js | 36 | `longTasks` | const array | own | own | - | - | never |
| debug/perfTracker.js | 37 | `extEvents` | const array | own | own | - | - | never |
| debug/perfTracker.js | 50 | `zoneStats` | let call | own | own | - | zone | zone |
| debug/perfTracker.js | 56 | `spikeLastT` | let number | own | own | - | - | never |
| debug/perfTracker.js | 57 | `spikeWorst` | let null | own | own | - | - | never |
| debug/perfTracker.js | 59 | `longTaskObserver` | let null | own | own | - | - | never |
| debug/perfTracker.js | 90 | `timersHooked` | let bool | own | own | flag | - | never |
| debug/report.js | 292 | `_S` | let null | own | own | - | rejoin | ? |
| debug/report.js | 293 | `_timer` | let null | own | own | - | rejoin | ? |
| debug/report.js | 294 | `_joinedAt` | let number | own | own | - | rejoin | ? |
| debug/report.js | 295 | `_dueAt` | let number | own | own | - | rejoin | ? |
| debug/report.js | 296 | `_died` | let null | own | own | - | - | ? |
| debug/report.js | 297 | `_selfSaid` | const Set | own | own | - | - | ? |
| debug/report.js | 298 | `_diedOwed` | let bool | own | own | flag | rejoin | ? |
| debug/report.js | 299 | `_lastFrameT` | let number | own | own | - | - | ? |
| debug/report.js | 299 | `_lastHoldT` | let number | own | own | - | - | ? |
| debug/report.js | 300 | `_a` | let null | own | own | - | - | ? |
| debug/report.js | 305 | `_visSince` | let null | own | own | - | rejoin | ? |
| debug/report.js | 309 | `_upBank` | let number | own | own | - | - | ? |
| debug/report.js | 313 | `_shows` | const array | own | own | - | - | ? |
| debug/report.js | 315 | `_last` | let null | own | own | - | - | ? |
| debug/report.js | 316 | `_dropped` | let number | own | own | - | - | ? |
| debug/report.js | 316 | `_sent` | let number | own | own | - | - | ? |
| debug/report.js | 317 | `_speed` | let null | own | own | - | - | ? |
| debug/report.js | 318 | `_lastSentAt` | let number | own | own | - | - | ? |
| debug/report.js | 331 | `_lastPollP` | let number | own | own | - | - | ? |
| game/accuracy.js | 58 | `listeners` | const Set | own | own | - | - | never |
| game/achievements.js | 229 | `_titlePick` | let bool | own | own | flag | - | never |
| game/actions.js | 479 | `_reqN` | let number | own | own | - | - | ? |
| game/actions.js | 489 | `_refused` | const object | own | own | - | - | ? |
| game/actions.js | 490 | `_refusedTotal` | let number | own | own | - | - | ? |
| game/actions.js | 511 | `_t` | let null | own | own | - | - | ? |
| game/aimMarks.js | 67 | `_GATE` | const object | own | own | - | - | ? |
| game/aimMarks.js | 89 | `_OUT` | const object | own | own | - | - | ? |
| game/aimMarks.js | 122 | `_BOX` | const object | own | own | - | - | ? |
| game/alliance.js | 18 | `listeners` | const Set | own | own | - | - | never |
| game/allyDrafts.js | 22 | `_drafts` | const Map | own | own | - | - | ? |
| game/ambientBeds.js | 64 | `st` | const object | own | own | - | - | never |
| game/bakeKeep.js | 363 | `_toldWorker` | let null | own | own | - | - | ? |
| game/bank.js | 23 | `listeners` | const Set | own | own | - | - | never |
| game/bank.js | 24 | `rev` | let number | own | own | - | - | never |
| game/bank.js | 34 | `seq` | let number | own | own | - | - | never |
| game/bigHud.js | 87 | `_big` | const object | own | own | - | - | ? |
| game/bowFeel.js | 56 | `_wanted` | let null | own | own | - | - | never |
| game/buildingRooms.js | 43 | `_held` | let null | own | own | - | - | zone |
| game/buildingRooms.js | 44 | `_prefetchStarted` | let bool | own | own | flag | - | never |
| game/charHud.js | 82 | `_onFor` | let null | own | own | - | - | ? |
| game/charHud.js | 83 | `_on` | let null | own | own | - | - | ? |
| game/characterCreatorEffects.js | 212 | `_offCanvas` | let null | own | own | - | - | never |
| game/characterCreatorEffects.js | 215 | `_cam` | let null | own | own | - | - | never |
| game/characterCreatorEffects.js | 219 | `_figBounds` | let null | own | own | - | - | never |
| game/chat.js | 62 | `_moveSender` | var null | own | own | - | - | never |
| game/chatChannel.js | 69 | `_mode` | let call | own | own | phase | - | never |
| game/chatChannel.js | 70 | `_to` | let string | own | own | - | - | never |
| game/chatChannel.js | 71 | `listeners` | const Set | own | own | - | - | never |
| game/chatMute.js | 39 | `_subs` | var array | own | own | - | - | never |
| game/chatMute.js | 91 | `_blockSubs` | var array | own | own | - | - | never |
| game/chatMute.js | 159 | `_kept` | var Map | own | own | - | - | rejoin |
| game/clientOff.js | 74 | `_live` | let null | own | own | - | rejoin | rejoin |
| game/clientOff.js | 75 | `_atLoad` | let null | own | own | - | - | never |
| game/clientOff.js | 76 | `_subs` | const array | own | own | - | - | never |
| game/climbActions.js | 42 | `climbStats` | const object | own | own | - | - | never |
| game/climbActions.js | 160 | `_lastS` | let null | own | own | - | - | never |
| game/codexGrid.js | 134 | `pendingAt` | let null | own | own | - | - | ? |
| game/combatHelpers.js | 1103 | `_propSlashFlip` | var number | own | - | no-read | - | never |
| game/controlVisibility.js | 39 | `HOLDS` | const object | own | own | - | - | never |
| game/crowdCap.js | 53 | `_urlK` | let none | own | own | - | - | ? |
| game/crowdCap.js | 84 | `_near` | let value | own | own | - | - | ? |
| game/dailyRewards.js | 27 | `_state` | let null | own | own | - | - | rejoin |
| game/dailyRewards.js | 28 | `_lastSpin` | let null | own | own | - | - | never |
| game/dailyRewards.js | 29 | `_win` | let object | own | own | - | - | never |
| game/dailyRewards.js | 30 | `_listeners` | const Set | own | own | - | - | never |
| game/dailyRewards.js | 87 | `_spinSeq` | let number | own | - | no-read | - | never |
| game/dashSidePref.js | 70 | `_pref` | let call | own | own | - | - | never |
| game/deskKeys.js | 55 | `NAV_BY_CODE` | const object | own | own | - | - | never |
| game/deviceProfile.js | 59 | `_mq` | const object | own | own | - | - | never |
| game/deviceProfile.js | 193 | `_lookChoice` | let null | own | own | - | - | ? |
| game/deviceProfile.js | 368 | `_chipOf` | const WeakMap | own | own | - | - | ? |
| game/drawLanes.js | 314 | `_ask` | let null | own | own | - | - | ? |
| game/drawLanes.js | 315 | `_askNow` | let null | own | own | - | - | ? |
| game/drawLanes.js | 362 | `_classOf` | let null | own | own | - | - | ? |
| game/drawLanes.js | 363 | `_lane` | let null | own | own | - | - | ? |
| game/drawLanes.js | 364 | `_laneAskedAt` | let number | own | own | - | - | ? |
| game/drawLanes.js | 365 | `_urlLane` | let none | own | own | - | - | ? |
| game/drawLanes.js | 366 | `_subs` | const object | own | own | - | - | ? |
| game/drawLanes.js | 367 | `_told` | const object | own | own | - | - | ? |
| game/drawLanes.js | 412 | `LANE` | const object | own | own | - | - | ? |
| game/drawLanes.js | 433 | `_live` | let value | own | own | - | - | ? |
| game/drawLanes.js | 434 | `_liveNow` | let null | own | own | - | - | ? |
| game/drawLanes.js | 540 | `_seen` | const object | own | own | - | - | ? |
| game/dropLook.js | 13 | `thumb` | let null | own | own | - | - | never |
| game/dungeonArt.js | 56 | `_live` | const Set | own | own | - | - | zone |
| game/dungeonClear.js | 20 | `subs` | const Set | own | own | - | - | never |
| game/equipLook.js | 25 | `_on` | let null | own | own | - | - | ? |
| game/eventSounds.js | 37 | `cueStats` | const object | own | own | - | zone, death | never |
| game/eventSounds.js | 43 | `_lastAt` | const Map | own | own | - | zone, death | never |
| game/eventSounds.js | 44 | `_peerAt` | let array | own | own | - | - | never |
| game/eventSounds.js | 140 | `_stepAt` | let array | own | own | - | - | never |
| game/farmFeedback.js | 83 | `toldRipe` | let number | own | own | - | - | never |
| game/farmTrip.js | 32 | `_seq` | let number | own | - | no-read | zone | never |
| game/farmTrip.js | 135 | `_toolsSeq` | let number | own | - | no-read | - | ? |
| game/fishCard.js | 50 | `NAME` | const object | own | own | - | - | ? |
| game/fishCard.js | 111 | `_card` | let null | own | own | - | - | ? |
| game/fishCard.js | 112 | `_seq` | let number | own | - | no-read | - | ? |
| game/fishCard.js | 113 | `_subs` | const Set | own | own | - | - | ? |
| game/fishWeigh.js | 16 | `listeners` | const Set | own | own | - | - | never |
| game/fishWeigh.js | 17 | `st` | const object | own | own | - | - | rejoin |
| game/framePacer.js | 430 | `_busyIn` | let null | own | own | - | - | ? |
| game/framePacer.js | 430 | `_samples` | let null | own | own | - | - | ? |
| game/framePacer.js | 465 | `_memAt` | let number | own | own | - | - | ? |
| game/framePacer.js | 465 | `_memCount` | let null | own | own | - | - | ? |
| game/framePacer.js | 465 | `_memForce` | let number | own | own | - | - | ? |
| game/framePacer.js | 465 | `_memTotal` | let null | own | own | - | - | ? |
| game/framePacer.js | 465 | `_memWas` | let bool | own | own | - | - | ? |
| game/framePacer.js | 520 | `_held` | let bool | own | own | flag | - | ? |
| game/framePacer.js | 528 | `_hides` | let number | own | own | - | - | ? |
| game/framePacer.js | 528 | `_returned` | let bool | own | own | flag | - | ? |
| game/framePacer.js | 528 | `_wasHidden` | let bool | own | own | flag | - | ? |
| game/framePacer.js | 880 | `_drawnAt` | let null | own | own | - | - | never |
| game/framePacer.js | 910 | `_before` | const array | own | own | - | - | never |
| game/friendErrors.js | 46 | `lastAt` | const Map | own | own | - | - | never |
| game/gatherFace.js | 87 | `_last` | let null | own | own | - | - | ? |
| game/hitSounds.js | 66 | `hitSoundStats` | const object | own | own | - | - | never |
| game/hitSounds.js | 118 | `_echoAt` | let array | own | own | - | - | never |
| game/hudArt.js | 114 | `_art` | const object | own | own | - | - | ? |
| game/hudCorner.js | 57 | `_forAddr` | let null | own | own | - | - | ? |
| game/hudCorner.js | 58 | `_want` | let bool | own | own | - | - | ? |
| game/jumpActions.js | 29 | `_jumpMs` | var none | own | own | - | - | never |
| game/latch.js | 269 | `_range` | let call | own | own | - | - | ? |
| game/latch.js | 271 | `_zoneWas` | let none | own | own | - | - | ? |
| game/latch.js | 273 | `_T` | const object | own | own | - | - | ? |
| game/latch.js | 275 | `_V` | const object | own | own | - | - | ? |
| game/latch.js | 280 | `_vh` | let number | own | own | - | - | ? |
| game/latch.js | 280 | `_vw` | let number | own | own | - | - | ? |
| game/loadTimes.js | 41 | `_marks` | const array | own | own | - | zone | never |
| game/loadTimes.js | 42 | `_seen` | const object | own | own | - | zone | never |
| game/loadTimes.js | 43 | `_waits` | const object | own | own | - | zone | ? |
| game/loadTimes.js | 44 | `_groups` | const object | own | own | - | - | never |
| game/loadTimes.js | 45 | `_groupsFrom` | let null | own | own | - | - | never |
| game/loadTimes.js | 72 | `_spareLater` | let bool | own | own | flag | - | ? |
| game/loadTimes.js | 87 | `_lift` | let null | own | own | - | - | ? |
| game/loginSpinWheel.js | 65 | `listeners` | const Set | own | own | - | - | never |
| game/loginSpinWheel.js | 66 | `_st` | let object | own | own | - | - | rejoin |
| game/manualCombat.js | 247 | `_mode` | var null | own | own | - | - | never |
| game/manualCombat.js | 349 | `_bowHook` | var null | own | own | - | - | never |
| game/mastery.js | 60 | `_level` | let null | own | own | - | - | never |
| game/mastery.js | 61 | `_certs` | let null | own | own | - | - | never |
| game/mastery.js | 62 | `_timestamps` | let null | own | own | - | - | never |
| game/mastery.js | 88 | `subscribers` | const Set | own | own | - | - | never |
| game/matterTable.js | 120 | `_override` | const object | own | own | - | - | ? |
| game/matterTable.js | 121 | `_gen` | let number | own | own | - | - | ? |
| game/matterTable.js | 144 | `_reads` | let number | own | own | - | - | ? |
| game/matterTable.js | 174 | `_SWING` | const object | own | own | - | - | ? |
| game/matterTable.js | 198 | `_on` | let null | own | own | - | - | ? |
| game/matterTable.js | 228 | `_BOUNCE` | const object | own | own | - | - | ? |
| game/matterTable.js | 394 | `_walkOn` | let null | own | own | - | - | ? |
| game/matterTable.js | 456 | `_flickerOn` | let null | own | own | - | - | ? |
| game/matterTable.js | 522 | `_capeWindOn` | let null | own | own | - | - | ? |
| game/matterTable.js | 566 | `_hairWindOn` | let null | own | own | - | - | ? |
| game/monsterMoves.js | 31 | `_caps` | let null | own | own | - | rejoin | rejoin |
| game/nmlAsk.js | 141 | `_ask` | let null | own | own | - | - | zone |
| game/nmlAsk.js | 142 | `_subs` | const Set | own | own | - | - | never |
| game/nmlAsk.js | 161 | `_msOverride` | let number | own | own | - | - | never |
| game/nmlAsk.js | 289 | `_joins` | const array | own | own | - | - | never |
| game/nmlExplainOnce.js | 48 | `_told` | const Set | own | own | - | - | never |
| game/noMansLand.js | 195 | `_note` | const object | own | own | - | - | zone |
| game/nodeSeen.js | 50 | `townPinesCap` | let bool | own | own | flag | rejoin | ? |
| game/npcVoices.js | 66 | `st` | const object | own | own | - | - | never |
| game/ogHud.js | 151 | `listeners` | const Set | own | own | - | - | ? |
| game/ogHud.js | 152 | `_hidden` | let null | own | own | - | - | ? |
| game/ownPlate.js | 53 | `_asks` | let number | own | own | - | - | ? |
| game/ownPlate.js | 73 | `_for` | let null | own | own | - | - | ? |
| game/ownPlate.js | 74 | `_drawn` | let bool | own | own | - | - | ? |
| game/ownSounds.js | 37 | `st` | const object | own | own | - | - | never |
| game/pinSlots.js | 335 | `_ask` | let null | own | own | - | - | never |
| game/pinSlots.js | 336 | `_subs` | const Set | own | own | - | - | never |
| game/playerSheet.js | 44 | `_own` | let null | own | own | - | rejoin | ? |
| game/playerSheet.js | 45 | `_peer` | let null | own | own | - | rejoin | ? |
| game/playerSheet.js | 46 | `_asked` | let null | own | own | - | rejoin | ? |
| game/playerSheet.js | 48 | `listeners` | const Set | own | own | - | - | ? |
| game/projectiles.js | 44 | `_segHitX` | var number | own | own | - | - | never |
| game/projectiles.js | 44 | `_segHitY` | var number | own | own | - | - | never |
| game/projectiles.js | 109 | `PROJ_BODY` | var object | own | own | - | - | never |
| game/projectiles.js | 276 | `_capAx` | var number | own | own | - | - | never |
| game/projectiles.js | 276 | `_capAy` | var number | own | own | - | - | never |
| game/projectiles.js | 276 | `_capBx` | var number | own | own | - | - | never |
| game/projectiles.js | 276 | `_capBy` | var number | own | own | - | - | never |
| game/questDone.js | 91 | `_card` | let null | own | own | - | - | ? |
| game/questDone.js | 92 | `_seq` | let number | own | - | no-read | - | ? |
| game/questDone.js | 93 | `_subs` | const Set | own | own | - | - | ? |
| game/questHandIn.js | 26 | `_pending` | const Map | own | own | - | - | rejoin |
| game/questKept.js | 23 | `_kept` | const Map | own | own | - | rejoin | rejoin |
| game/questTrailStyle.js | 93 | `_style` | let call | own | own | - | - | never |
| game/questTrailStyle.js | 119 | `_lastShown` | let call | own | own | - | - | never |
| game/race.js | 47 | `_subs` | const Set | own | own | - | - | never |
| game/rangedStick.js | 90 | `_press` | const object | own | own | - | - | ? |
| game/renderRes.js | 150 | `_url` | let null | own | own | - | - | never |
| game/renderRes.js | 151 | `_live` | let number | own | own | - | - | never |
| game/renderRes.js | 152 | `_cssW` | let number | own | own | - | - | ? |
| game/renderRes.js | 153 | `_cssH` | let number | own | own | - | - | ? |
| game/renderRes.js | 154 | `_budgetOn` | let null | own | own | - | - | ? |
| game/renderRes.js | 155 | `_urlBudget` | let null | own | own | - | - | ? |
| game/renderRes.js | 156 | `_phone` | let bool | own | own | - | - | ? |
| game/renderRes.js | 157 | `_viewOut` | let null | own | own | - | - | ? |
| game/renderRes.js | 158 | `_pixF` | let number | own | own | - | - | ? |
| game/renderRes.js | 159 | `_pixOff` | let null | own | own | - | - | ? |
| game/renderRes.js | 321 | `_cssWatch` | const Set | own | own | - | - | ? |
| game/resetOn.js | 48 | `resetStats` | const object | own | own | - | zone, rejoin | ? |
| game/revealBag.js | 78 | `_then` | const Map | own | own | - | - | rejoin |
| game/revealBag.js | 84 | `_held` | const Map | own | own | - | - | never |
| game/revealBag.js | 89 | `_after` | const array | own | own | - | - | never |
| game/ride.js | 369 | `_feelOn` | let null | own | own | - | - | ? |
| game/rideSound.js | 54 | `st` | const object | own | own | - | - | never |
| game/rpgSave.js | 26 | `_timer` | let null | own | own | - | - | never |
| game/rpgSave.js | 27 | `_lastWrite` | let number | own | own | - | - | never |
| game/salvage.js | 20 | `_last` | let null | own | own | - | - | never |
| game/salvage.js | 21 | `_listeners` | const Set | own | own | - | - | never |
| game/season.js | 28 | `_forced` | let none | own | own | - | - | never |
| game/shardCrack.js | 34 | `_last` | let null | own | own | - | - | never |
| game/shardCrack.js | 35 | `_pending` | let null | own | own | - | - | rejoin |
| game/shardCrack.js | 36 | `_seq` | let number | own | - | no-read | - | never |
| game/shardCrack.js | 37 | `_listeners` | const Set | own | own | - | - | never |
| game/shieldGem.js | 43 | `_last` | let null | own | own | - | - | never |
| game/shieldGem.js | 44 | `_pending` | let null | own | own | - | - | rejoin |
| game/shieldGem.js | 45 | `_listeners` | const Set | own | own | - | - | never |
| game/sight.js | 87 | `_shotPx` | let value | own | own | - | - | ? |
| game/sight.js | 121 | `_off` | let number | own | own | - | - | ? |
| game/sight.js | 138 | `_PICK` | const object | own | own | - | - | ? |
| game/sight.js | 242 | `_LINE` | const object | own | own | - | - | ? |
| game/soundStudio.js | 32 | `_ring` | const array | own | own | - | - | never |
| game/soundStudio.js | 33 | `_next` | let number | own | own | - | - | never |
| game/soundStudio.js | 34 | `_seq` | let number | own | - | no-read | - | never |
| game/soundStudio.js | 83 | `_installed` | let bool | own | own | flag | - | never |
| game/soundStudio.js | 111 | `_host` | let null | own | own | - | - | never |
| game/soundStudio.js | 112 | `_root` | let null | own | own | - | - | never |
| game/soundStudio.js | 113 | `_opening` | let null | own | own | - | - | never |
| game/sparTargets.js | 127 | `_foeRule` | let null | own | own | - | - | never |
| game/spareTime.js | 15 | `_open` | let bool | own | own | flag | - | ? |
| game/spareTime.js | 15 | `_openFn` | let null | own | own | - | - | ? |
| game/spareTime.js | 24 | `_ranFn` | let null | own | own | - | - | ? |
| game/spareTime.js | 62 | `_st` | const object | own | own | - | - | ? |
| game/speedTest.js | 228 | `_card` | let null | own | own | - | - | never |
| game/speedTest.js | 285 | `_running` | let bool | own | own | flag | - | never |
| game/spinBoard.js | 14 | `listeners` | const Set | own | own | - | - | never |
| game/sprintChoice.js | 60 | `_kept` | let null | own | own | - | - | ? |
| game/staffFeel.js | 124 | `_wanted` | let null | own | own | - | - | never |
| game/staffFeel.js | 125 | `_audio` | let null | own | own | - | - | never |
| game/stickZones.js | 370 | `_turn` | let null | own | own | - | - | ? |
| game/stickZones.js | 551 | `_IN` | const object | own | own | - | - | ? |
| game/storeAnswer.js | 87 | `sellsOut` | const Map | own | own | - | - | never |
| game/switches.js | 578 | `_page` | let null | own | own | - | - | ? |
| game/switches.js | 579 | `_search` | let null | own | own | - | - | ? |
| game/switches.js | 601 | `_swAt` | let null | own | own | - | - | ? |
| game/switches.js | 602 | `_swAddr` | let string | own | own | - | - | ? |
| game/switches.js | 625 | `_raw` | let null | own | own | - | - | ? |
| game/switches.js | 626 | `_rawAt` | let null | own | own | - | - | ? |
| game/swordFeel.js | 51 | `_wanted` | let null | own | own | - | - | never |
| game/tapJump.js | 79 | `_tapMs` | var none | own | own | - | - | never |
| game/targeting.js | 271 | `_PUSH` | const object | own | own | - | - | ? |
| game/targeting.js | 272 | `_PICK_IN` | const object | own | own | - | - | ? |
| game/timeOfDay.js | 39 | `OUTDOOR` | const object | own | own | - | - | never |
| game/timeOfDay.js | 114 | `_alwaysDay` | let bool | own | own | flag | - | never |
| game/topGold.js | 51 | `_onFor` | let null | own | own | - | - | ? |
| game/topGold.js | 52 | `_on` | let null | own | own | - | - | ? |
| game/townAmbience.js | 30 | `st` | const object | own | own | - | - | never |
| game/townChatter.js | 36 | `_off` | var null | own | own | - | - | never |
| game/townPlots.js | 47 | `BYTES` | const Map | own | own | - | - | ? |
| game/townWork.js | 67 | `_lastS` | let null | own | own | - | - | ? |
| game/townsfolkDay.js | 35 | `_givers` | let null | own | own | - | - | never |
| game/townsfolkDay.js | 36 | `_giverSrc` | let null | own | own | - | - | never |
| game/townsfolkDay.js | 47 | `_frame` | const object | own | own | - | - | never |
| game/townsfolkDay.js | 50 | `_bumpsTotal` | let number | own | own | - | - | never |
| game/townsfolkWalk.js | 188 | `_loops` | const WeakMap | own | own | - | - | never |
| game/trackedQuest.js | 24 | `_read` | let bool | own | own | flag | - | never |
| game/trackedQuest.js | 25 | `_id` | let null | own | own | - | - | never |
| game/trackedQuest.js | 27 | `_subs` | const Set | own | own | - | - | never |
| game/trapping.js | 363 | `_petVoiceLast` | let null | own | own | - | - | never |
| game/v17Gear.js | 56 | `_on` | let null | own | own | - | - | ? |
| game/waterAmbience.js | 53 | `st` | const object | own | own | - | - | never |
| game/weaponGem.js | 33 | `_last` | let null | own | own | - | - | never |
| game/weaponGem.js | 34 | `_pending` | let null | own | own | - | - | rejoin |
| game/weaponGem.js | 35 | `_listeners` | const Set | own | own | - | - | never |
| game/wheelBreak.js | 52 | `_dmg` | const Map | own | own | - | - | zone |
| game/wheelBreak.js | 53 | `_broken` | const Map | own | own | - | - | zone |
| game/wheelBreak.js | 54 | `_events` | const array | own | own | - | - | zone |
| game/wheelBreak.js | 55 | `_src` | let null | own | own | - | - | zone |
| game/wheelBreak.js | 56 | `_catKind` | let null | own | own | - | - | never |
| game/wheelBreak.js | 58 | `wheelBreakStats` | const object | own | own | - | - | never |
| game/wheelBreak.js | 64 | `_listeners` | const Set | own | own | - | - | never |
| game/wheelDungeons.js | 105 | `_doors` | let array | own | own | - | - | never |
| game/wheelDungeons.js | 105 | `_doorsOf` | let null | own | own | - | - | never |
| game/wheelDungeons.js | 138 | `_open` | let array | own | own | - | - | never |
| game/wheelDungeons.js | 138 | `_openN` | let number | own | own | - | - | never |
| game/wheelDungeons.js | 138 | `_openOf` | let null | own | own | - | - | never |
| game/wheelMusic.js | 75 | `_m` | const object | own | own | - | - | zone |
| game/wheelNoticeboard.js | 46 | `_board` | let null | own | own | - | - | never |
| game/wheelNoticeboard.js | 46 | `_doors` | let null | own | own | - | - | never |
| game/wheelNoticeboard.js | 46 | `_src` | let null | own | own | - | - | never |
| game/wheelSize.js | 50 | `_long` | let number | own | own | - | rejoin | rejoin |
| game/wheelSize.js | 51 | `_built` | let number | own | own | - | - | zone |
| game/wheelSize.js | 52 | `_told` | let bool | own | own | flag | rejoin | rejoin |
| game/wheelSize.js | 53 | `_listeners` | const array | own | own | - | - | never |
| game/wheelSize.js | 54 | `_waiters` | const array | own | own | - | rejoin | rejoin |
| game/wheelTownDoors.js | 28 | `_doors` | let array | own | own | - | - | never |
| game/wheelTownDoors.js | 28 | `_src` | let null | own | own | - | rejoin | never |
| game/wheelTownDoors.js | 37 | `_hallCapsOn` | let object | own | own | - | rejoin | rejoin |
| game/wheelTrial.js | 49 | `_w` | let null | own | own | - | - | zone |
| game/wheelTrial.js | 50 | `_initP` | let null | own | own | - | - | zone |
| game/wheelTrial.js | 51 | `_info` | let null | own | own | - | - | zone |
| game/wheelTrial.js | 52 | `_grid` | let null | own | own | - | - | zone |
| game/wheelTrial.js | 56 | `_blocks` | const Map | own | own | - | - | zone |
| game/wheelTrial.js | 57 | `_rowsMade` | let null | own | own | - | - | zone |
| game/wheelTrial.js | 58 | `_overview` | let null | own | own | - | - | zone |
| game/wheelTrial.js | 59 | `_overviewLands` | let null | own | own | - | - | zone |
| game/wheelTrial.js | 60 | `_seq` | let number | own | - | no-read | - | never |
| game/wheelTrial.js | 61 | `_pending` | const Map | own | own | - | - | zone |
| game/wheelTrial.js | 62 | `_warm` | const Map | own | own | - | - | zone |
| game/wheelTrial.js | 63 | `_filling` | const Map | own | own | - | - | zone |
| game/wheelTrial.js | 64 | `_here` | let null | own | own | - | - | zone |
| game/wheelTrial.js | 65 | `_hereAsked` | let null | own | own | - | - | zone |
| game/wheelTrial.js | 70 | `_hereKept` | const call | own | own | - | - | ? |
| game/wheelTrial.js | 71 | `_gotFns` | const Set | own | own | - | - | never |
| game/wheelTrial.js | 72 | `_under` | const Map | own | own | - | - | zone |
| game/wheelTrial.js | 74 | `wheelStats` | const object | 3: game/wheelTrial.js, rendering/wheelGround.js, game/worldTrial.js | 2: game/worldTrial.js, game/wheelTrial.js | 2+ | - | never |
| game/wheelTrial.js | 116 | `wheelObjectStats` | const object | rendering/wheelObjects.js | 3: game/worldTrial.js, rendering/wheelObjects.js, game/wheelTrial.js | - | - | never |
| game/wheelTrial.js | 145 | `_stopFns` | const Set | own | own | - | - | never |
| game/wheelTrial.js | 236 | `_waterMoves` | let bool | own | own | flag | - | never |
| game/wheelTrial.js | 243 | `_palette` | let bool | own | own | flag | - | never |
| game/wheelTrial.js | 262 | `_waitOn` | let bool | own | own | flag | - | never |
| game/wheelTrial.js | 268 | `_heapLean` | let bool | own | own | flag | - | never |
| game/wheelTrial.js | 272 | `_said` | let bool | own | own | flag | - | never |
| game/wheelTrial.js | 273 | `_sayWaiters` | let array | own | own | - | - | never |
| game/wheelTrial.js | 283 | `wheelSayStats` | const object | own | own | - | - | never |
| game/wheelTrial.js | 305 | `_failP` | let null | own | own | - | - | zone |
| game/wheelTrial.js | 305 | `_retryAt` | let number | own | own | - | - | zone |
| game/wheelTrial.js | 305 | `_retryWait` | let number | own | own | - | - | zone |
| game/wheelTrial.js | 559 | `_warmGen` | let number | own | own | - | - | never |
| game/wheelTrial.js | 560 | `_fills` | let number | own | - | no-read | - | never |
| game/wheelTrial.js | 748 | `_landsVer` | let number | own | own | - | - | never |
| game/wheelTrial.js | 749 | `_local` | let null | own | own | - | - | zone |
| game/worldTrial.js | 95 | `WHEEL` | let value | own | own | - | - | never |
| game/worldTrial.js | 100 | `_on` | let bool | own | own | flag | - | never |
| game/worldTrial.js | 101 | `_mode` | let null | own | own | - | - | never |
| game/worldTrial.js | 106 | `_spawnOff` | let bool | own | own | - | - | never |
| game/worldTrial.js | 118 | `_wayBack` | let bool | own | own | - | - | never |
| game/worldTrial.js | 121 | `_hudOn` | let bool | own | own | - | - | never |
| game/worldTrial.js | 122 | `_wheelAwayAt` | let number | own | own | - | - | never |
| game/worldTrial.js | 123 | `_ready` | let bool | own | own | flag | - | zone |
| game/worldTrial.js | 129 | `_readyGen` | let number | own | own | - | - | never |
| game/worldTrial.js | 265 | `_arriveAt` | let null | own | own | - | zone | zone |
| game/worldTrial.js | 424 | `_lastSurface` | let null | own | own | - | - | zone |
| game/worldTrial.js | 458 | `_hud` | let null | own | own | - | - | never |
| game/worldTrial.js | 459 | `_hudAt` | let number | own | own | - | - | never |
| game/xpBar.js | 139 | `_listeners` | const Set | own | own | - | - | never |
| game/zoneTransitions.js | 221 | `_zoneLoadEl` | var null | own | own | - | zone | zone |
| game/zoneTransitions.js | 288 | `_townFreeTimer` | var null | own | own | - | - | never |
| networking/broWallet.js | 36 | `state` | const object | own | own | - | - | never |
| networking/broWallet.js | 37 | `listeners` | const Set | own | own | - | - | never |
| networking/broWallet.js | 55 | `_pending` | let null | own | own | - | - | rejoin |
| networking/charRoster.js | 142 | `_lookAsked` | const Set | own | own | - | - | never |
| networking/charRoster.js | 241 | `_mirrorSeeded` | let bool | own | own | flag | - | never |
| networking/gameEvents.js | 54 | `_peerShotGame` | var null | own | own | - | - | never |
| networking/gameEvents.js | 177 | `_collisionNames` | var null | own | own | - | - | never |
| networking/rosterCookie.js | 123 | `_probedHost` | let null | own | own | - | - | never |
| networking/rosterCookie.js | 124 | `_domain` | let null | own | own | - | - | never |
| networking/serverReady.js | 62 | `_state` | let object | own | own | - | - | rejoin |
| networking/serverReady.js | 63 | `_waiters` | let array | own | own | - | rejoin | rejoin |
| networking/serverReady.js | 64 | `_subs` | let array | own | own | - | - | never |
| networking/serverReady.js | 135 | `_veil` | let null | own | own | - | - | rejoin |
| networking/serverReady.js | 136 | `_veilTimer` | let null | own | own | - | - | rejoin |
| networking/serverReady.js | 137 | `_installed` | let bool | own | own | flag | - | never |
| rendering/arenaWorld.js | 64 | `_live` | let null | own | own | - | - | zone |
| rendering/arrowPin.js | 40 | `_frameBytes` | let number | own | own | - | - | never |
| rendering/arrowPin.js | 41 | `_frames` | const Map | own | own | - | - | never |
| rendering/arrowWound.js | 57 | `_renderer` | let null | own | own | - | - | never |
| rendering/bakeByAddress.js | 37 | `_refused` | const Set | own | own | - | - | ? |
| rendering/bakeByAddress.js | 39 | `_stats` | const object | own | own | - | - | ? |
| rendering/bakeByAddress.js | 53 | `_reading` | const Map | own | own | - | - | ? |
| rendering/bakeUpload.js | 19 | `_uploadedSources` | const WeakSet | own | own | - | - | ? |
| rendering/batchIdsLean.js | 25 | `_stats` | const object | own | own | - | - | never |
| rendering/beltHold.js | 43 | `_stats` | const object | own | own | - | - | ? |
| rendering/bindGroupFix.js | 45 | `_installed` | let bool | own | own | flag | - | never |
| rendering/bindGroupFix.js | 46 | `_swaps` | let number | own | own | - | - | never |
| rendering/blockArm.js | 143 | `_sheets` | const object | own | own | - | - | never |
| rendering/blockArm.js | 144 | `_cache` | const Map | own | own | - | - | never |
| rendering/blockArm.js | 145 | `_sleeveCache` | const Map | own | own | - | - | never |
| rendering/blockArm.js | 189 | `_peerArmCache` | const WeakMap | own | own | - | - | never |
| rendering/bodyBake.js | 47 | `_stats` | const object | own | own | - | - | never |
| rendering/bodyBake.js | 49 | `_dead` | let bool | own | own | flag | - | never |
| rendering/bodyBake.js | 49 | `_seq` | let number | own | - | no-read | - | never |
| rendering/bodyBake.js | 49 | `_started` | let number | own | own | - | - | never |
| rendering/bodyBake.js | 65 | `_pool` | const array | own | own | - | - | never |
| rendering/bodyBake.js | 67 | `_watchT` | let null | own | own | - | - | never |
| rendering/bodyBake.js | 92 | `_watchAt` | let number | own | own | - | - | ? |
| rendering/bodyBake.js | 133 | `_unheard` | let number | own | own | - | - | ? |
| rendering/bodyBake.js | 200 | `_line` | const array | own | own | - | - | never |
| rendering/bodyBakeWorker.js | 83 | `_line` | let call | own | own | - | - | never |
| rendering/bodyRecolor.js | 96 | `_eyeT` | let null | own | own | - | - | never |
| rendering/bodyRecolor.js | 609 | `_garmentLeft` | const object | own | own | - | - | never |
| rendering/bodyRecolor.js | 618 | `_pickWoodKept` | const object | own | own | - | - | never |
| rendering/bodyRecolor.js | 622 | `_toolSolid` | const object | own | own | - | - | never |
| rendering/bodyRecolor.js | 632 | `_bakeTag` | let string | own | own | phase | - | never |
| rendering/buildingFire.js | 719 | `_liveFires` | let null | own | own | - | - | zone |
| rendering/campfireFx.js | 145 | `_atlas` | let null | own | own | - | - | never |
| rendering/campfireFx.js | 173 | `_fireSerial` | let number | own | - | no-read | - | never |
| rendering/canvasWitness.js | 72 | `_w` | const array | own | own | - | - | never |
| rendering/canvasWitness.js | 73 | `_last` | let null | own | own | - | - | never |
| rendering/capeSprites.js | 46 | `_sets` | const Map | own | own | - | - | never |
| rendering/capeSprites.js | 98 | `_litStats` | const object | own | own | - | - | ? |
| rendering/characterPortrait.js | 180 | `_imgCache` | const Map | own | own | - | - | never |
| rendering/characterPortrait.js | 181 | `_metaCache` | const Map | own | own | - | - | never |
| rendering/characterPortrait.js | 182 | `_bodyTopsPromise` | let null | own | own | - | - | never |
| rendering/characterPortrait.js | 432 | `_bodyKeep` | const Map | own | own | - | - | ? |
| rendering/characterPortrait.js | 453 | `_portraitStats` | const object | own | own | - | - | ? |
| rendering/characterPortrait.js | 454 | `_portraitForce` | let null | own | own | phase | - | ? |
| rendering/chestPreload.js | 19 | `_held` | const array | own | - | no-read | - | never |
| rendering/chestPreload.js | 35 | `_p` | let null | own | own | - | - | never |
| rendering/coinPileArt.js | 23 | `TEX` | const Map | own | own | - | - | never |
| rendering/coinPileArt.js | 41 | `_p` | let null | own | own | - | - | never |
| rendering/deathCrumble.js | 88 | `_shake` | let number | own | own | - | - | never |
| rendering/depthSort.js | 138 | `_keys` | const array | own | own | - | - | never |
| rendering/depthSort.js | 140 | `_probe` | const value | own | own | - | - | never |
| rendering/drawLists.js | 18 | `_root` | let null | own | own | - | - | never |
| rendering/dropIcons.js | 32 | `icons` | const Map | own | own | - | - | never |
| rendering/elemWindup.js | 53 | `_cells` | let null | own | own | - | - | never |
| rendering/farmWorld.js | 73 | `_tex` | const Map | own | own | - | - | zone |
| rendering/farmWorld.js | 74 | `_sheets` | const Map | own | own | - | - | zone |
| rendering/farmWorld.js | 75 | `_loadP` | let null | own | own | - | - | zone |
| rendering/farmWorld.js | 76 | `_ready` | let bool | own | own | flag | - | zone |
| rendering/farmWorld.js | 77 | `_gen` | let number | own | own | - | - | never |
| rendering/farmWorld.js | 80 | `farmArtStats` | const object | own | own | - | - | never |
| rendering/farmWorld.js | 212 | `_live` | let null | own | own | - | - | zone |
| rendering/fieldLean.js | 27 | `_stats` | const object | own | own | - | - | never |
| rendering/fieldLean.js | 46 | `_done` | let bool | own | own | flag | - | never |
| rendering/fighterCapture.js | 25 | `_effects` | let null | own | own | - | - | never |
| rendering/fighterCapture.js | 26 | `_entities` | let null | own | own | - | - | never |
| rendering/fighterCapture.js | 213 | `_films` | const Map | own | own | - | - | never |
| rendering/fillBatch.js | 45 | `_on` | let bool | own | own | flag | - | never |
| rendering/fillBatch.js | 46 | `_urlOff` | let bool | own | own | flag | - | never |
| rendering/fillBatch.js | 47 | `_selfOff` | let bool | own | own | flag | - | ? |
| rendering/fillBatch.js | 48 | `_pinned` | let number | own | own | - | - | never |
| rendering/fillBatch.js | 49 | `_built` | let bool | own | own | flag | - | never |
| rendering/fillBatch.js | 67 | `_shader` | let null | own | own | - | - | never |
| rendering/fillBatch.js | 85 | `_maxTex` | let number | own | own | - | - | never |
| rendering/fireGoblinSprites.js | 98 | `walkSheets` | const object | own | own | - | - | zone |
| rendering/fireGoblinSprites.js | 99 | `attackSheets` | const object | own | own | - | - | zone |
| rendering/fireGoblinSprites.js | 100 | `hitSheets` | const object | own | own | - | - | zone |
| rendering/fireGoblinSprites.js | 101 | `deathFrames` | let array | own | own | - | - | zone |
| rendering/fireGoblinSprites.js | 102 | `remnantsTex` | let null | own | own | - | - | zone |
| rendering/fireGoblinSprites.js | 103 | `fireballTex` | let null | own | own | - | - | zone |
| rendering/fireGoblinSprites.js | 104 | `loadPromise` | let null | own | own | - | - | zone |
| rendering/footprintSprites.js | 33 | `FOOTPRINT_ART` | const object | own | own | - | - | never |
| rendering/footprintSprites.js | 60 | `_frames` | const object | own | own | - | - | zone |
| rendering/formShade.js | 97 | `_on` | let bool | own | own | flag | - | never |
| rendering/formShade.js | 103 | `_count` | let number | own | own | - | - | never |
| rendering/formShade.js | 157 | `_figs` | const Set | own | own | - | - | zone |
| rendering/formShade.js | 158 | `_refreshed` | let number | own | own | - | - | never |
| rendering/framePack.js | 60 | `_budget` | let value | own | own | - | - | ? |
| rendering/framePack.js | 71 | `_want` | const Set | own | own | - | - | ? |
| rendering/framePack.js | 72 | `_packed` | const Set | own | own | - | - | ? |
| rendering/framePack.js | 73 | `_cache` | const Map | own | own | - | - | ? |
| rendering/framePack.js | 74 | `_cacheBytes` | let number | own | own | - | - | ? |
| rendering/framePack.js | 75 | `_st` | const object | own | own | - | - | ? |
| rendering/framePack.js | 76 | `_spent` | let number | own | own | - | - | ? |
| rendering/framePack.js | 76 | `_spentReset` | let bool | own | own | flag | - | ? |
| rendering/framePack.js | 77 | `_warm` | const array | own | own | - | - | ? |
| rendering/framePack.js | 78 | `_warming` | let bool | own | own | flag | - | ? |
| rendering/framePack.js | 161 | `_line` | const array | own | own | - | - | ? |
| rendering/framePack.js | 162 | `_lineBusy` | let bool | own | own | flag | - | ? |
| rendering/framePack.js | 194 | `_restores` | let number | own | own | - | - | ? |
| rendering/framePack.js | 407 | `_restoring` | let bool | own | own | flag | - | ? |
| rendering/framePack.js | 407 | `_timer` | let number | own | own | - | - | ? |
| rendering/fxStrips.js | 79 | `PORTAL_BEAM` | const object | own | 2: rendering/fxStrips.js, rendering/systems/tileRenderer.js | - | - | never |
| rendering/fxStrips.js | 123 | `_pending` | const array | own | own | - | - | never |
| rendering/gearCatalog.js | 89 | `_stores` | const object | own | own | - | - | never |
| rendering/gearLookFrame.js | 33 | `_stats` | const object | own | own | - | - | never |
| rendering/gearLookFrame.js | 35 | `_waitFrom` | let number | own | own | - | - | never |
| rendering/gearNumbers.js | 28 | `_sheets` | const Map | own | own | - | - | never |
| rendering/gearNumbers.js | 29 | `_frames` | const Map | own | own | - | - | never |
| rendering/gearNumbers.js | 30 | `_stats` | const object | own | own | - | - | never |
| rendering/gearSheets.js | 98 | `_sheets` | const object | own | own | - | - | never |
| rendering/gearSheets.js | 135 | `_gearRetryOn` | let bool | own | own | flag | - | never |
| rendering/gearSheets.js | 137 | `_gaveUp` | const object | own | own | - | - | never |
| rendering/gearSheets.js | 150 | `_gearRound` | const object | own | own | - | - | never |
| rendering/gearSheets.js | 213 | `_trimStats` | const object | own | own | - | - | never |
| rendering/gearSheets.js | 324 | `_gearLine` | let call | own | own | - | - | never |
| rendering/gearSheets.js | 324 | `_gearPending` | let number | own | own | - | - | ? |
| rendering/gearSheets.js | 324 | `_gearPlay` | let null | own | own | - | - | never |
| rendering/gearSheets.js | 324 | `_gearT0` | let number | own | own | - | - | never |
| rendering/gearSheets.js | 426 | `_fxTrimStats` | const array | own | own | - | - | never |
| rendering/gearSheets.js | 427 | `_fxTrimFrames` | const Map | own | own | - | - | never |
| rendering/gearSheets.js | 592 | `_bodyTrimStats` | const object | own | own | - | - | never |
| rendering/gearSheets.js | 593 | `_bodyTrimFrames` | const array | own | own | - | - | never |
| rendering/gearSheets.js | 624 | `_sheetLoads` | const object | own | own | - | - | never |
| rendering/gearSheets.js | 711 | `_workerWait` | const object | own | own | - | - | ? |
| rendering/gearSheets.js | 730 | `_shirtOnWay` | const Map | own | own | - | - | never |
| rendering/gearSheets.js | 1011 | `_artSeen` | const Map | own | own | - | - | never |
| rendering/gearSheets.js | 1012 | `_artTick` | let number | own | - | no-read | - | never |
| rendering/gearSheets.js | 1126 | `_preloadSkip` | let null | own | own | - | - | never |
| rendering/gearSheets.js | 1126 | `_skipDecided` | let null | own | own | - | - | never |
| rendering/gearSheets.js | 1148 | `_extraSources` | const Set | own | own | - | - | never |
| rendering/gearSheets.js | 1171 | `_drawnElsewhere` | let null | own | own | - | - | never |
| rendering/gearSheets.js | 1177 | `_upStats` | const object | own | own | - | - | never |
| rendering/gearWalkFrame.js | 38 | `_stats` | const object | own | own | - | - | never |
| rendering/gearWalkFrame.js | 40 | `_waitFrom` | let number | own | own | - | - | never |
| rendering/gfxLean.js | 48 | `_stats` | const object | own | own | - | - | never |
| rendering/gpuOnly.js | 51 | `_n` | let number | own | own | - | - | never |
| rendering/gpuOnly.js | 52 | `_bytes` | let number | own | own | - | - | never |
| rendering/gpuOnly.js | 53 | `_onceN` | let number | own | own | - | - | never |
| rendering/gpuOnly.js | 54 | `_onceBytes` | let number | own | own | - | - | never |
| rendering/grottoFx.js | 115 | `_live` | const Set | own | own | - | - | zone |
| rendering/grottoFx.js | 488 | `_swayers` | const Set | own | own | - | - | zone |
| rendering/hairClip.js | 57 | `_alpha` | let bool | own | own | flag | - | never |
| rendering/hairClip.js | 59 | `_installed` | let bool | own | own | flag | - | never |
| rendering/hairClip.js | 60 | `_selfOff` | let bool | own | own | flag | - | ? |
| rendering/hairClip.js | 61 | `_maxTex` | let number | own | own | - | - | never |
| rendering/hairClip.js | 62 | `_stats` | const object | own | own | - | - | never |
| rendering/hairClip.js | 63 | `_boxes` | const Set | own | own | - | - | zone |
| rendering/hairClip.js | 82 | `_shader` | let null | own | own | - | - | never |
| rendering/hairClip.js | 126 | `_alphaShader` | let null | own | own | - | - | never |
| rendering/headFrames.js | 36 | `_hf` | const object | own | own | - | - | never |
| rendering/headFrames.js | 107 | `_oth` | const object | own | own | - | - | never |
| rendering/headFrames.js | 162 | `_box` | let null | own | own | - | - | never |
| rendering/headFrames.js | 162 | `_boxAt` | let number | own | own | - | - | never |
| rendering/headFrames.js | 205 | `_px` | const object | own | own | - | - | never |
| rendering/heapTrim.js | 26 | `_on` | let null | own | own | - | - | never |
| rendering/heldNumbers.js | 59 | `_pending` | const Set | own | own | - | - | never |
| rendering/heldNumbers.js | 60 | `_held` | let number | own | own | - | - | never |
| rendering/heldNumbers.js | 61 | `_heldBytes` | let number | own | own | - | - | never |
| rendering/heldNumbers.js | 62 | `_numberBytes` | let number | own | own | - | - | never |
| rendering/heldNumbers.js | 63 | `_many` | let number | own | own | - | - | never |
| rendering/heldNumbers.js | 64 | `_refills` | let number | own | own | - | - | never |
| rendering/heldNumbers.js | 65 | `_reads` | let number | own | own | - | - | never |
| rendering/heldNumbers.js | 66 | `_readsBy` | const object | own | own | - | - | never |
| rendering/heldNumbers.js | 67 | `_installed` | let bool | own | own | flag | - | never |
| rendering/hemiBust.js | 43 | `_layers` | let null | own | own | - | - | never |
| rendering/hemiBust.js | 44 | `_loading` | let null | own | own | - | - | never |
| rendering/hemiBust.js | 45 | `_choice` | let null | own | own | - | - | never |
| rendering/hemiBust.js | 46 | `_cache` | const Map | own | own | - | - | never |
| rendering/hemiBust.js | 47 | `_stats` | const object | own | own | - | - | never |
| rendering/hemiBust.js | 110 | `_css` | let bool | own | own | flag | - | never |
| rendering/hitMaterialFx.js | 104 | `ART` | const object | own | own | - | - | never |
| rendering/hitMaterialFx.js | 198 | `_atlas` | let null | own | own | - | - | never |
| rendering/hitMaterialFx.js | 263 | `_chipCache` | const Map | own | own | - | - | never |
| rendering/hitMaterialFx.js | 264 | `_softPuff` | let null | own | own | - | - | never |
| rendering/hitMaterialFx.js | 264 | `_softShadow` | let null | own | own | - | - | never |
| rendering/hitMaterialFx.js | 515 | `_propChips` | const Map | own | own | - | - | zone |
| rendering/hotArrowFx.js | 170 | `ART` | const object | own | own | - | - | never |
| rendering/inflateRaw.js | 63 | `FIXED_D` | let null | own | own | - | - | ? |
| rendering/inflateRaw.js | 63 | `FIXED_L` | let null | own | own | - | - | ? |
| rendering/keepAsImage.js | 43 | `_on` | let bool | own | own | flag | - | never |
| rendering/keepAsImage.js | 46 | `_stats` | const object | own | own | - | - | never |
| rendering/landAuras.js | 125 | `_tex` | let null | own | own | - | - | zone |
| rendering/landAuras.js | 126 | `_live` | const Set | own | own | - | - | never |
| rendering/layerUniforms.js | 31 | `_installed` | let bool | own | own | flag | - | never |
| rendering/layerUniforms.js | 32 | `_all` | let bool | own | own | flag | - | never |
| rendering/layerUniforms.js | 33 | `_empty` | let number | own | own | - | - | never |
| rendering/layerUniforms.js | 33 | `_pushed` | let number | own | own | - | - | never |
| rendering/layerUniforms.js | 33 | `_shared` | let number | own | own | - | - | never |
| rendering/levelUpBurstNumbers.js | 48 | `_frames` | const object | own | own | - | - | never |
| rendering/levelUpBurstNumbers.js | 49 | `_opening` | const object | own | own | - | - | never |
| rendering/levelUpBurstNumbers.js | 50 | `_listeners` | const Set | own | own | - | - | never |
| rendering/levelUpBurstNumbers.js | 51 | `_set` | let null | own | own | - | - | never |
| rendering/levelUpBurstNumbers.js | 52 | `_first` | let null | own | own | - | - | never |
| rendering/levelUpBurstNumbers.js | 53 | `_stats` | const object | own | own | - | - | never |
| rendering/levelUpBurstNumbers.js | 141 | `_scratch` | let null | own | own | - | - | never |
| rendering/levelUpBurstNumbers.js | 142 | `_users` | let number | own | own | - | - | never |
| rendering/levelUpBurstPreload.js | 77 | `_stopPortraitWatch` | let null | own | own | - | - | never |
| rendering/levelUpBurstPreload.js | 78 | `_portraitHeld` | let null | own | own | - | - | never |
| rendering/lightfx/casters.js | 125 | `_worldCasts` | let bool | own | own | flag | - | never |
| rendering/lightfx/glint.js | 338 | `_warmFilters` | const array | own | own | - | - | never |
| rendering/lightfx/glint.js | 339 | `_warmStats` | const object | own | own | - | - | never |
| rendering/lightfx/glint.js | 340 | `_selfOff` | let bool | own | own | flag | - | ? |
| rendering/lightfx/glint.js | 383 | `_selfTested` | const WeakSet | own | own | - | - | ? |
| rendering/lightfx/glint.js | 514 | `_sheen` | let null | own | own | - | - | never |
| rendering/lightfx/glint.js | 548 | `_shineKnob` | let null | own | own | - | - | ? |
| rendering/lightfx/glint.js | 639 | `_chain` | const array | own | own | - | - | never |
| rendering/lightfx/lightFx.js | 32 | `_on` | let null | own | own | - | - | never |
| rendering/lightfx/lightFx.js | 72 | `_shadowKnob` | let null | own | own | - | - | ? |
| rendering/lightfx/shadows.js | 122 | `_lockOn` | let null | own | own | - | - | never |
| rendering/lightfx/shadows.js | 138 | `_prepassOn` | let bool | own | own | flag | - | never |
| rendering/lightfx/shadows.js | 158 | `_noSnapOn` | let bool | own | own | flag | - | never |
| rendering/lightfx/shadows.js | 159 | `_unsnapped` | let number | own | own | - | - | never |
| rendering/lightfx/shadows.js | 278 | `_shadeProgram` | let null | own | own | - | - | never |
| rendering/lightfx/shadows.js | 299 | `_selfOff` | let bool | own | own | flag | - | ? |
| rendering/lightfx/shadows.js | 300 | `_selfTested` | const WeakSet | own | own | - | - | ? |
| rendering/lightfx/shadows.js | 348 | `_chain` | const array | own | own | - | - | never |
| rendering/lightfx/shadows.js | 412 | `_systems` | const Set | own | own | - | - | never |
| rendering/lightfx/sheenBatch.js | 65 | `_urlOff` | let bool | own | own | flag | - | never |
| rendering/lightfx/sheenBatch.js | 67 | `_passAll` | let bool | own | own | flag | - | never |
| rendering/lightfx/sheenBatch.js | 68 | `_built` | let bool | own | own | flag | - | never |
| rendering/lightfx/sheenBatch.js | 69 | `_packed` | let number | own | own | - | - | never |
| rendering/lightfx/sheenBatch.js | 74 | `_selfOff` | let bool | own | own | flag | - | ? |
| rendering/lightfx/sheenBatch.js | 235 | `_litShader` | let null | own | own | - | - | ? |
| rendering/lightfx/sheenBatch.js | 239 | `_shaders` | const Map | own | own | - | - | ? |
| rendering/lightfx/sheenBatch.js | 381 | `_installed` | let bool | own | own | flag | - | never |
| rendering/litDesk.js | 127 | `_on` | let bool | own | own | - | - | ? |
| rendering/litDesk.js | 128 | `_decided` | let bool | own | own | flag | - | ? |
| rendering/litDesk.js | 129 | `_stats` | const object | own | own | - | - | ? |
| rendering/litDesk.js | 159 | `_maybe` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 191 | `_headsMaybe` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 213 | `_speciesMaybe` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 248 | `_kitMaybe` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 285 | `_gearMaybe` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 319 | `_skillsMaybe` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 391 | `_capeMaybe` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 414 | `_sheets` | const Map | own | own | - | - | ? |
| rendering/litDesk.js | 415 | `_shapeSrc` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 416 | `_dirSrc` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 417 | `_dir` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 418 | `_entries` | const Map | own | own | - | - | ? |
| rendering/litDesk.js | 419 | `_gen` | let number | own | own | - | - | ? |
| rendering/litDesk.js | 420 | `_readyP` | let null | own | own | - | - | ? |
| rendering/litDesk.js | 604 | `_shaders` | const Map | own | own | - | - | ? |
| rendering/litHead.js | 107 | `_cache` | const Map | own | own | - | - | ? |
| rendering/litHead.js | 108 | `_stats` | const object | own | own | - | - | ? |
| rendering/litPiecesQa.js | 25 | `_arrow` | let null | own | own | - | - | ? |
| rendering/litPiecesQa.js | 25 | `_trap` | let null | own | own | - | - | ? |
| rendering/litPortrait.js | 72 | `_choice` | let null | own | own | - | - | ? |
| rendering/litPortrait.js | 73 | `_force` | let null | own | own | - | - | ? |
| rendering/litPortrait.js | 318 | `_stats` | const object | own | own | - | - | ? |
| rendering/litShape.js | 133 | `_choice` | let null | own | own | - | - | never |
| rendering/litShape.js | 143 | `_on` | let bool | own | own | - | - | never |
| rendering/litShape.js | 144 | `_stats` | const object | own | own | - | - | never |
| rendering/litShape.js | 163 | `_knownGive` | let null | own | own | - | - | ? |
| rendering/litShape.js | 204 | `_lamps` | const typed array | own | own | - | - | never |
| rendering/litShape.js | 207 | `_hot` | const typed array | own | own | - | - | ? |
| rendering/litShape.js | 217 | `_U` | const value | own | own | - | - | never |
| rendering/litShape.js | 223 | `_hotRows` | let number | own | own | - | - | ? |
| rendering/litShape.js | 234 | `_last` | const object | own | own | - | - | never |
| rendering/litShape.js | 235 | `_frames` | let number | own | own | - | - | never |
| rendering/litShape.js | 243 | `_hold` | let null | own | own | - | - | never |
| rendering/lookArmour.js | 49 | `_stats` | const object | own | own | - | - | never |
| rendering/lookArmour.js | 67 | `_layout` | let null | own | own | - | - | never |
| rendering/lookArmour.js | 94 | `_rows` | let number | own | own | - | - | never |
| rendering/lookArmour.js | 94 | `_src` | let null | own | own | - | - | never |
| rendering/lookArmour.js | 95 | `_free` | const array | own | own | - | - | never |
| rendering/lookArmour.js | 96 | `_books` | const Set | own | own | - | - | never |
| rendering/lookArmour.js | 205 | `_mlooks` | const Map | own | own | - | - | never |
| rendering/lookArmour.js | 206 | `_baker` | let null | own | own | - | - | never |
| rendering/lookArmour.js | 254 | `_sweepAt` | let number | own | own | - | - | never |
| rendering/lookArmour.js | 254 | `_sweepTimer` | let null | own | own | - | - | never |
| rendering/lookArmour.js | 275 | `_sent` | const Set | own | own | - | - | never |
| rendering/lookArmour.js | 319 | `_fetchStats` | const object | own | own | - | - | never |
| rendering/lookArmour.js | 323 | `_qaHashes` | let null | own | own | - | - | never |
| rendering/lookFolk.js | 27 | `_stats` | const object | own | own | - | - | never |
| rendering/lookFolk.js | 29 | `_face` | let null | own | own | - | - | never |
| rendering/lookPalette.js | 138 | `_why` | let string | own | own | - | - | never |
| rendering/lookPalette.js | 167 | `_sets` | const Map | own | own | - | - | never |
| rendering/lookPalette.js | 168 | `_sheets` | const object | own | own | - | - | never |
| rendering/lookPalette.js | 169 | `_loading` | let null | own | own | - | - | never |
| rendering/lookPalette.js | 170 | `_settled` | let bool | own | own | flag | - | never |
| rendering/lookPalette.js | 183 | `_ok` | let null | own | own | - | - | never |
| rendering/lookPalette.js | 184 | `_stats` | const object | own | own | - | - | never |
| rendering/lookPalette.js | 187 | `_pages` | const array | own | own | - | - | never |
| rendering/lookPalette.js | 280 | `_lookLit` | let null | own | own | - | - | ? |
| rendering/lookPalette.js | 472 | `_dirData` | let null | own | own | - | - | never |
| rendering/lookPalette.js | 472 | `_dirN` | let number | own | own | - | - | never |
| rendering/lookPalette.js | 472 | `_dirSrc` | let null | own | own | - | - | never |
| rendering/lookPalette.js | 706 | `_maskSource` | let null | own | own | - | - | never |
| rendering/lookPalette.js | 750 | `_inPrewarm` | let bool | own | own | flag | - | never |
| rendering/lookPalette.js | 819 | `_looks` | const Map | own | own | - | - | never |
| rendering/lookPalette.js | 828 | `_sweepAt` | let number | own | own | - | - | never |
| rendering/lookPalette.js | 1058 | `_kinds` | const Map | own | own | - | - | never |
| rendering/lookPalette.js | 1059 | `_built` | let bool | own | own | flag | - | never |
| rendering/lookPalette.js | 1323 | `_litSpliceMiss` | let number | own | own | - | - | ? |
| rendering/lookPalette.js | 1386 | `_litTextOk` | let null | own | own | - | - | ? |
| rendering/lookPalette.js | 1404 | `_shaders` | const object | own | own | - | - | ? |
| rendering/lookPalette.js | 1438 | `_sheenShaders` | const object | own | own | - | - | ? |
| rendering/lookPalette.js | 1439 | `_okSheen` | let null | own | own | - | - | never |
| rendering/lookPalette.js | 1581 | `_patched` | let bool | own | own | flag | - | never |
| rendering/lookPalette.js | 1735 | `_prewarmedFor` | let null | own | own | - | - | never |
| rendering/lookSets/cape.js | 27 | `FILES` | const object | own | own | - | - | ? |
| rendering/lookSets/gear.js | 52 | `SHEETS` | const object | own | own | - | - | never |
| rendering/lookSets/gearwalk.js | 50 | `SHEETS` | const object | own | own | - | - | never |
| rendering/lookSets/standin.js | 34 | `FRAME` | const object | own | own | - | - | never |
| rendering/lookSets/standinlegs.js | 36 | `GREAVES` | const object | own | own | - | - | never |
| rendering/lookSets/weapons.js | 50 | `SHEETS` | const object | own | own | - | - | never |
| rendering/lookShirtFrame.js | 33 | `_dress` | const Map | own | own | - | - | never |
| rendering/lookShirtFrame.js | 37 | `_hashes` | const Map | own | own | - | - | never |
| rendering/lootIcons.js | 37 | `LOOT_ICONS` | const object | own | 2: rendering/systems/effectsRenderer.js, rendering/lootIcons.js | - | - | never |
| rendering/lootIcons.js | 65 | `_p` | let null | own | own | - | - | never |
| rendering/lootIcons.js | 88 | `_beam` | let null | own | own | - | - | never |
| rendering/maskedBake.js | 31 | `_medB` | const typed array | own | own | - | - | never |
| rendering/maskedBake.js | 31 | `_medG` | const typed array | own | own | - | - | never |
| rendering/maskedBake.js | 31 | `_medR` | const typed array | own | own | - | - | never |
| rendering/maskedBakeWorker.js | 55 | `lookSheets` | const Map | own | own | - | - | never |
| rendering/maskedBakeWorker.js | 70 | `rod` | let null | own | own | - | - | never |
| rendering/maskedBakeWorker.js | 91 | `_tables` | const Map | own | own | - | - | never |
| rendering/maskedBakeWorker.js | 107 | `_bms` | const Map | own | own | - | - | never |
| rendering/maskedBakeWorker.js | 109 | `_numbers` | const Map | own | own | - | - | ? |
| rendering/maskedBakeWorker.js | 179 | `sheetsKept` | const Map | own | own | - | - | ? |
| rendering/maskedBakeWorker.js | 273 | `sheetsIdleT` | let number | own | own | - | - | ? |
| rendering/maskedBakeWorker.js | 365 | `pending` | const Map | own | own | - | - | never |
| rendering/maskedBakeWorker.js | 567 | `keep` | const object | own | own | - | - | ? |
| rendering/maskedBakeWorker.js | 615 | `_rodBytes` | let null | own | own | - | - | ? |
| rendering/maskedBakeWorker.js | 615 | `_rodBytesOf` | let null | own | own | - | - | ? |
| rendering/monsterDeathFx.js | 96 | `_renderer` | let null | own | own | - | - | never |
| rendering/monsterDeathFx.js | 177 | `_covCache` | const Map | own | own | - | - | never |
| rendering/monsterDeathZonesFx.js | 102 | `_live` | const Set | own | own | - | - | zone |
| rendering/monsterDeathZonesFx.js | 103 | `_freed` | let number | own | own | - | - | never |
| rendering/monsterDeathZonesFx.js | 103 | `_made` | let number | own | own | - | - | never |
| rendering/monsterRecolor.js | 86 | `_cache` | const Map | own | own | - | - | zone |
| rendering/monsterShotFx.js | 90 | `_atlas` | let null | own | own | - | - | never |
| rendering/monsterShotFx.js | 91 | `_atlasPromise` | let null | own | own | - | - | never |
| rendering/monsterShotFx.js | 109 | `_keeps` | const array | own | - | no-read | - | ? |
| rendering/monsterSilhouette.js | 53 | `_on` | let bool | own | own | flag | - | never |
| rendering/monsterVariantSprites.js | 249 | `_variantLoadKicked` | const Set | own | own | - | - | zone |
| rendering/monsterVariantSprites.js | 254 | `_kicksOn` | let bool | own | own | flag | - | zone |
| rendering/mummySprites.js | 51 | `walkSheets` | const object | own | own | - | - | zone |
| rendering/mummySprites.js | 52 | `transformFrames` | let array | own | own | - | - | zone |
| rendering/mummySprites.js | 53 | `loadPromise` | let null | own | own | - | - | zone |
| rendering/nftAvatars.js | 26 | `cache` | const Map | own | own | - | - | never |
| rendering/nftAvatars.js | 28 | `loading` | const Map | own | own | - | - | never |
| rendering/nodeLabels.js | 79 | `NODE_LABEL_ICONS` | const object | own | own | - | - | never |
| rendering/nodeLabels.js | 81 | `NODE_LABEL_ICONS_GRAY` | const object | own | own | - | - | never |
| rendering/nodeLabels.js | 143 | `_p` | let null | own | own | - | - | never |
| rendering/npcSprites.js | 42 | `_tex` | const object | own | own | - | - | zone |
| rendering/npcSprites.js | 45 | `_done` | let null | own | own | - | - | never |
| rendering/npcSprites.js | 131 | `_walk` | const object | own | own | - | - | zone |
| rendering/npcSprites.js | 134 | `_wheelWalk` | const object | own | own | - | - | zone |
| rendering/npcSprites.js | 167 | `_propAnim` | const object | own | own | - | - | zone |
| rendering/npcSprites.js | 266 | `_town` | let null | own | own | - | - | zone |
| rendering/npcSprites.js | 267 | `_townReady` | let bool | own | own | flag | - | zone |
| rendering/npcSprites.js | 268 | `_townUnload` | let null | own | own | - | - | zone |
| rendering/npcSprites.js | 269 | `_townKeys` | const array | own | own | - | - | zone |
| rendering/npcSprites.js | 270 | `_townCrops` | const array | own | own | - | - | zone |
| rendering/npcSprites.js | 271 | `_townAnimIds` | const array | own | - | no-read | - | zone |
| rendering/npcSprites.js | 422 | `_wheelTex` | const object | own | own | - | - | zone |
| rendering/npcSprites.js | 423 | `_wheelArt` | let null | own | own | - | - | zone |
| rendering/ownPlateFx.js | 57 | `_belowFor` | let null | own | own | - | - | ? |
| rendering/ownPlateFx.js | 58 | `_below` | let bool | own | own | - | - | ? |
| rendering/ownPlateFx.js | 133 | `_of` | let null | own | own | - | - | ? |
| rendering/ownPlateFx.js | 134 | `_scale` | let number | own | own | - | - | ? |
| rendering/p256.js | 232 | `_stats` | const object | own | own | - | - | never |
| rendering/p256.js | 270 | `_decided` | let null | own | own | - | - | never |
| rendering/p256.js | 446 | `_toPack` | const Set | own | own | - | - | never |
| rendering/p256.js | 447 | `_packed` | const Set | own | own | - | - | never |
| rendering/p256.js | 448 | `_pk` | const object | own | own | - | - | never |
| rendering/p256.js | 524 | `_upInstalled` | let bool | own | own | flag | - | never |
| rendering/p256.js | 547 | `_timer` | let number | own | own | - | - | never |
| rendering/paletteDraw.js | 87 | `_thumbs` | const WeakMap | own | own | - | - | never |
| rendering/paletteLoad.js | 122 | `_idle` | let number | own | own | - | - | never |
| rendering/paletteLoad.js | 122 | `_seq` | let number | own | - | no-read | - | never |
| rendering/paletteLoad.js | 122 | `_w` | let null | own | own | - | - | never |
| rendering/paletteLoad.js | 123 | `_wait` | const Map | own | own | - | - | never |
| rendering/paletteLoad.js | 195 | `stats` | const object | own | own | - | - | never |
| rendering/paletteLoad.js | 196 | `_t0` | let number | own | own | - | - | never |
| rendering/paletteTex.js | 98 | `_renderer` | let null | own | own | - | - | never |
| rendering/paletteTex.js | 99 | `_ok` | let null | own | own | - | - | never |
| rendering/paletteTex.js | 106 | `_stats` | const object | own | own | - | - | never |
| rendering/paletteTex.js | 110 | `_live` | const Set | own | own | - | - | never |
| rendering/paletteTex.js | 120 | `_atlas` | let null | own | own | - | - | never |
| rendering/paletteTex.js | 334 | `_litSpliceMiss` | let number | own | own | - | - | never |
| rendering/paletteTex.js | 402 | `_litOk` | let null | own | own | - | - | never |
| rendering/paletteTex.js | 417 | `_batchShaders` | const object | own | own | - | - | never |
| rendering/paletteTex.js | 508 | `_clipShaders` | const object | own | own | - | - | ? |
| rendering/paletteTex.js | 635 | `_oneWanted` | let null | own | own | - | - | never |
| rendering/paletteTex.js | 636 | `_oneRoute` | let bool | own | own | - | - | never |
| rendering/paletteTex.js | 637 | `_oneOk` | let null | own | own | - | - | never |
| rendering/paletteTex.js | 638 | `_oneStats` | const object | own | own | - | - | never |
| rendering/paletteTex.js | 640 | `_oneR` | let null | own | own | - | - | never |
| rendering/paletteTex.js | 764 | `_oneShaders` | const object | own | own | - | - | never |
| rendering/paletteTex.js | 881 | `_patched` | let bool | own | own | flag | - | never |
| rendering/paletteTex.js | 1050 | `_meshShader` | let null | own | own | - | - | never |
| rendering/paletteTex.js | 1405 | `_fillBatchShader` | let null | own | own | - | - | never |
| rendering/petSprites.js | 20 | `_tex` | let null | own | own | - | - | never |
| rendering/petSprites.js | 21 | `_loading` | let null | own | own | - | - | never |
| rendering/petSprites.js | 22 | `_frames` | const object | own | own | - | - | never |
| rendering/picsNumbers.js | 53 | `_live` | const Set | own | own | - | - | zone |
| rendering/picsNumbers.js | 54 | `_stats` | const object | own | own | - | - | never |
| rendering/picsNumbers.js | 56 | `_rows` | const Map | own | own | - | - | zone |
| rendering/picsNumbers.js | 90 | `_plansWaiting` | const Map | own | own | - | - | ? |
| rendering/picsNumbers.js | 91 | `_rowsEpoch` | const Map | own | own | - | - | ? |
| rendering/picsNumbers.js | 203 | `_shapeNext` | const Map | own | own | - | - | ? |
| rendering/picsNumbers.js | 314 | `_warm` | let object | own | own | - | - | never |
| rendering/picsOnce.js | 59 | `_stats` | const object | own | own | - | - | never |
| rendering/picsOnce.js | 60 | `_released` | const Set | own | own | - | - | never |
| rendering/picsOnce.js | 61 | `_loading` | const Map | own | own | - | - | never |
| rendering/picsOnce.js | 248 | `_restorers` | const array | own | own | - | - | never |
| rendering/picsOnce.js | 260 | `_installed` | let bool | own | own | flag | - | never |
| rendering/picsOnce.js | 299 | `_seen` | let null | own | own | - | - | ? |
| rendering/picsOnce.js | 299 | `_walk` | let null | own | own | - | - | ? |
| rendering/picsOnce.js | 299 | `_walkMap` | let null | own | own | - | - | ? |
| rendering/picsOnce.js | 317 | `_timer` | let number | own | own | - | - | never |
| rendering/picsOnce.js | 318 | `_renderer` | let null | own | own | - | - | never |
| rendering/pixiRenderer.js | 70 | `_headFrames` | let null | own | own | - | - | never |
| rendering/pixiRenderer.js | 247 | `_appRef` | let null | own | own | - | - | never |
| rendering/pixiRenderer.js | 252 | `_playerGround` | const object | own | own | - | - | never |
| rendering/pixiRenderer.js | 267 | `_groundKeep` | const object | own | own | - | - | never |
| rendering/pixiRenderer.js | 269 | `_depthProbe` | const object | own | own | - | - | never |
| rendering/pixiRenderer.js | 325 | `_camSnapOff` | let null | own | own | - | - | never |
| rendering/pixiRenderer.js | 336 | `_camProbe` | const object | own | own | - | - | never |
| rendering/playerAnchors.js | 51 | `anchors` | let null | own | own | - | - | never |
| rendering/playerAnchors.js | 52 | `weaponHandles` | let null | own | own | - | - | never |
| rendering/playerAnchors.js | 53 | `loadPromise` | let null | own | own | - | - | never |
| rendering/playerDeathSprites.js | 25 | `state` | const object | own | own | - | - | never |
| rendering/playerSkins.js | 309 | `_bodySheets` | const object | own | own | - | - | never |
| rendering/playerSkins.js | 834 | `_askOnly` | let null | own | own | - | - | never |
| rendering/playerSkins.js | 869 | `_buildSink` | let null | own | own | - | - | never |
| rendering/playerSkins.js | 940 | `_marksStats` | const object | own | own | - | - | ? |
| rendering/playerSkins.js | 971 | `_sheetSeen` | const Set | own | own | - | - | ? |
| rendering/playerSkins.js | 1007 | `_sparedStats` | const object | own | own | - | - | ? |
| rendering/playerSkins.js | 1035 | `_marksKnown` | let bool | own | own | flag | - | ? |
| rendering/playerSkins.js | 1124 | `_fishFollows` | let bool | own | own | flag | - | never |
| rendering/playerSkins.js | 1172 | `_fishDressHooked` | let bool | own | own | flag | - | ? |
| rendering/playerSkins.js | 1202 | `_pickupHeadSheets` | const object | own | own | - | - | never |
| rendering/playerSkins.js | 1251 | `_headTrimStats` | const object | own | own | - | - | never |
| rendering/playerSkins.js | 1252 | `_headTrimFrames` | const object | own | own | - | - | never |
| rendering/playerSkins.js | 1875 | `_artPrewarmT` | let null | own | own | - | - | never |
| rendering/playerSprites.js | 185 | `manifest` | const object | own | own | - | - | never |
| rendering/playerSprites.js | 189 | `loadPromise` | let null | own | own | - | - | never |
| rendering/png8Worker.js | 75 | `_pageAt` | const Map | own | own | - | - | ? |
| rendering/png8Worker.js | 76 | `_shapeAt` | const Map | own | own | - | - | ? |
| rendering/propGround.js | 64 | `_canvas` | let null | own | own | - | - | never |
| rendering/propGround.js | 65 | `_ctx` | let null | own | own | - | - | never |
| rendering/propGround.js | 66 | `_budgetFrame` | let number | own | own | - | - | never |
| rendering/quietClear.js | 28 | `_installed` | let bool | own | own | flag | - | never |
| rendering/quietClear.js | 29 | `_skipped` | let number | own | own | - | - | never |
| rendering/renderHeal.js | 37 | `_heals` | let number | own | own | - | - | never |
| rendering/rideFx.js | 54 | `_tex` | const object | own | own | - | - | never |
| rendering/rockGolemSprites.js | 48 | `walkFrames` | let array | own | own | - | - | zone |
| rendering/rockGolemSprites.js | 49 | `deathFrames` | let array | own | own | - | - | zone |
| rendering/rockGolemSprites.js | 50 | `loadPromise` | let null | own | own | - | - | zone |
| rendering/rotcapSprites.js | 47 | `walkFrames` | let array | own | own | - | - | zone |
| rendering/rotcapSprites.js | 48 | `deathFrames` | let array | own | own | - | - | zone |
| rendering/rotcapSprites.js | 49 | `loadPromise` | let null | own | own | - | - | zone |
| rendering/selfTest.js | 339 | `_forced` | let null | own | own | - | - | ? |
| rendering/selfTest.js | 356 | `_on` | let null | own | own | - | - | ? |
| rendering/selfTest.js | 367 | `_res` | const object | own | own | - | - | ? |
| rendering/selfTest.js | 368 | `_ms` | let number | own | own | - | - | ? |
| rendering/selfTest.js | 369 | `_draws` | const array | own | own | - | - | ? |
| rendering/selfTest.js | 494 | `_pending` | const array | own | own | - | - | ? |
| rendering/selfTest.js | 495 | `_queued` | let bool | own | own | flag | - | ? |
| rendering/selfTest.js | 496 | `_allDone` | let null | own | own | - | - | ? |
| rendering/selfTest.js | 496 | `_resolveAll` | let null | own | own | - | - | ? |
| rendering/sharpPixels.js | 53 | `_enabled` | let bool | own | own | flag | - | never |
| rendering/sharpPixels.js | 56 | `_maxTex` | let number | own | own | - | - | never |
| rendering/sharpPixels.js | 57 | `_routed` | let number | own | own | - | - | never |
| rendering/sharpPixels.js | 58 | `_urlOff` | let bool | own | own | flag | - | never |
| rendering/sharpPixels.js | 105 | `_figRound` | let bool | own | own | flag | - | never |
| rendering/sharpPixels.js | 177 | `_shaders` | const Map | own | own | - | - | ? |
| rendering/sharpPixels.js | 264 | `_figureSpec` | let null | own | own | - | - | never |
| rendering/sharpPixels.js | 280 | `_sheenName` | let null | own | own | - | - | never |
| rendering/sharpPixels.js | 333 | `_selfOff` | let bool | own | own | flag | - | ? |
| rendering/shieldSprites.js | 19 | `SHEETS` | const object | own | own | - | - | never |
| rendering/shieldSprites.js | 28 | `loadPromise` | let null | own | own | - | - | never |
| rendering/shieldSprites.js | 36 | `_set` | let null | own | own | - | - | never |
| rendering/sightLineDraw.js | 21 | `_drawn` | const object | own | own | - | - | ? |
| rendering/sightLineDraw.js | 30 | `_early` | let null | own | own | - | - | ? |
| rendering/skeletonSprites.js | 36 | `runSheets` | const object | own | own | - | - | zone |
| rendering/skeletonSprites.js | 37 | `deathFrames` | let array | own | own | - | - | zone |
| rendering/skeletonSprites.js | 38 | `remnantsTex` | let null | own | own | - | - | zone |
| rendering/skeletonSprites.js | 39 | `loadPromise` | let null | own | own | - | - | zone |
| rendering/slimeSprites.js | 89 | `SHEETS` | const object | own | own | - | - | ? |
| rendering/slimeSprites.js | 103 | `loadPromise` | let null | own | own | - | - | never |
| rendering/slimeSprites.js | 182 | `singlesPromise` | let null | own | own | - | - | ? |
| rendering/slimeSprites.js | 202 | `_stillSet` | let null | own | own | - | - | ? |
| rendering/snowmanSprites.js | 43 | `SHEETS` | const object | own | own | - | - | zone |
| rendering/snowmanSprites.js | 50 | `ATTACK_SHEETS` | const object | own | own | - | - | zone |
| rendering/snowmanSprites.js | 54 | `remnantsTex` | let null | own | own | - | - | zone |
| rendering/snowmanSprites.js | 57 | `hitFrames` | let array | own | own | - | - | zone |
| rendering/snowmanSprites.js | 62 | `deathFrames` | let array | own | own | - | - | zone |
| rendering/snowmanSprites.js | 63 | `loadPromise` | let null | own | own | - | - | zone |
| rendering/snowmanSprites.js | 101 | `snowballTex` | let null | own | own | - | - | zone |
| rendering/snowmanSprites.js | 139 | `PHASE_SHEETS` | const object | own | own | - | - | zone |
| rendering/sootMarks.js | 41 | `_tex` | let null | own | own | - | - | never |
| rendering/staffCastFx.js | 113 | `_genRamps` | const Map | own | own | - | - | never |
| rendering/staffCastFx.js | 148 | `_charge` | const object | own | own | - | - | never |
| rendering/staffCastFx.js | 195 | `_gp` | const object | own | own | - | - | never |
| rendering/staffCastFx.js | 213 | `_glowTex` | let null | own | own | - | - | never |
| rendering/staffCastFx.js | 213 | `_sqTex` | let null | own | own | - | - | never |
| rendering/staffCastFx.js | 274 | `_boltOut` | const object | own | own | - | - | never |
| rendering/stallArt.js | 44 | `_set` | let null | own | own | - | - | ? |
| rendering/stallArt.js | 45 | `_shown` | let null | own | own | - | - | ? |
| rendering/standInGarb.js | 57 | `_mine` | let null | own | own | - | - | never |
| rendering/standInGarb.js | 57 | `_mineRaw` | let null | own | own | - | - | never |
| rendering/standIns.js | 37 | `_gen` | let number | own | own | - | - | never |
| rendering/standIns.js | 38 | `_make` | let null | own | own | - | - | never |
| rendering/standIns.js | 39 | `_st` | const object | own | own | - | - | never |
| rendering/standIns.js | 109 | `_peerCheck` | let null | own | own | - | - | never |
| rendering/statDemoPreload.js | 44 | `_held` | const array | own | own | - | - | never |
| rendering/statDemoPreload.js | 64 | `_blueBaked` | let null | own | own | - | - | never |
| rendering/statDemoPreload.js | 64 | `_blueBaking` | let null | own | own | - | - | never |
| rendering/statDemoPreload.js | 65 | `_warm` | const Map | own | own | - | - | never |
| rendering/stormEyeSprites.js | 44 | `viewFrames` | let array | own | own | - | - | zone |
| rendering/stormEyeSprites.js | 45 | `deathFrames` | let array | own | own | - | - | zone |
| rendering/stormEyeSprites.js | 46 | `loadPromise` | let null | own | own | - | - | zone |
| rendering/stormSparksFx.js | 49 | `_cells` | let null | own | own | - | - | never |
| rendering/stormSparksFx.js | 98 | `_wanted` | let bool | own | own | flag | - | zone |
| rendering/stripRead.js | 29 | `_dead` | let bool | own | own | flag | - | never |
| rendering/stripRead.js | 29 | `_idle` | let number | own | own | - | - | never |
| rendering/stripRead.js | 29 | `_seq` | let number | own | - | no-read | - | never |
| rendering/stripRead.js | 29 | `_w` | let null | own | own | - | - | never |
| rendering/stripRead.js | 30 | `_wait` | const Map | own | own | - | - | never |
| rendering/stripRead.js | 31 | `_stats` | const object | own | own | - | - | never |
| rendering/stripRead.js | 99 | `_sched` | const object | own | own | - | - | ? |
| rendering/stripRead.js | 212 | `_shapeOf` | let null | own | own | - | - | ? |
| rendering/systems/ambientFx.js | 50 | `_TEX` | let null | own | own | - | - | never |
| rendering/systems/bowFeelFx.js | 31 | `_last` | let null | own | own | - | - | never |
| rendering/systems/bowFeelFx.js | 32 | `_drawn` | let number | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 29 | `_fxPreload` | const array | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 45 | `_combatTrimStats` | const array | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 46 | `_combatTrimFrames` | const Map | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 66 | `_standInTrimStats` | const array | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 67 | `_standInTrimFrames` | const Map | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 287 | `_farmCrownMid` | const Map | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 343 | `_standInLegsUse` | let bool | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 490 | `_fireLogWood` | let number | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 730 | `_capeProbe` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 850 | `_standInTints` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 951 | `POPUP_ICONS` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1018 | `SHARD_ICONS` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1033 | `MAGIC_BOLT_FRAMES` | const array | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1038 | `_trapArt` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1203 | `ARROW_PINE` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1329 | `JET_STREAM` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1425 | `_DEBRIS_DOT_TEX` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1469 | `ARROW_BLAST` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1474 | `_arrowBlastLoad` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1490 | `SNOWBALL_BURST` | const object | own | own | - | - | zone |
| rendering/systems/effectsRenderer.js | 1497 | `_snowballBurstLoad` | let null | own | own | - | - | zone |
| rendering/systems/effectsRenderer.js | 1565 | `_PROP_SLASH_TEX` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1599 | `_SPLINTER_TEX` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1645 | `_HARD_DOT_TEX` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1662 | `_GROUND_DECAL_TEX` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1794 | `NODE_SPRITE_TEX` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1806 | `TREE_TEX` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1821 | `ORE_TEX` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1884 | `ORE_ICON_TIER_TEX` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1933 | `ORE_ICON_TEX` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 1998 | `_dmgBmpReady` | let bool | own | own | flag | - | never |
| rendering/systems/effectsRenderer.js | 2029 | `_dmgFontSig` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 2076 | `_dmgPagesGone` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 2185 | `_chatBubbleGrad` | let null | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 2207 | `_bubbleGrads` | const object | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 2254 | `_hexMemo` | const Map | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 2315 | `_bakeFrame` | let number | own | own | - | - | never |
| rendering/systems/effectsRenderer.js | 2490 | `SMITH_ANVIL` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 25 | `STATUS_TO_ELEMENT` | const Map | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 300 | `SPAWN_WHITE_FILTER` | const new ColorMatrixFilter | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 385 | `_npcDrawn` | const object | own | own | - | - | zone |
| rendering/systems/entityRenderer.js | 387 | `_propsDrawn` | const array | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 393 | `_fgDrawn` | const array | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 400 | `_entityLayerRef` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 401 | `_frontLayerRef` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 420 | `_selfDisplayRef` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 549 | `_folkJobs` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 550 | `_folkSheets` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 868 | `_traitCache` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 881 | `_traitRetryOn` | let bool | own | own | flag | - | never |
| rendering/systems/entityRenderer.js | 884 | `_looksRetryOn` | let bool | own | own | flag | - | never |
| rendering/systems/entityRenderer.js | 1052 | `_headWatch` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 1123 | `_bodyAnchors` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 1124 | `_bodyTops` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 1125 | `_bodyDataPromise` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 1126 | `_bodyDataRounds` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 1261 | `_folkHatDy256` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 1262 | `_qaHatDy256` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 1296 | `_crownOverride` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 1607 | `_lastGearDisplay` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 1610 | `_lastPeerWeaponSprite` | let null | own | own | - | - | zone |
| rendering/systems/entityRenderer.js | 1610 | `_lastWeaponSprite` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 1683 | `_bodyArtMemo` | const WeakMap | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2144 | `_regionTexCache` | const WeakMap | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2173 | `_bandTexCache` | const WeakMap | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2289 | `_maskedBodyCache` | const Map | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2312 | `_spareSkipped` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2347 | `_keepQueue` | const array | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2348 | `_keepLastAsk` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2348 | `_keepTimer` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2629 | `_bakeSeq` | let number | own | - | no-read | - | never |
| rendering/systems/entityRenderer.js | 2629 | `_bakeWorker` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2629 | `_bakeWorkerDead` | let bool | own | own | flag | - | never |
| rendering/systems/entityRenderer.js | 2629 | `_rodSent` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2638 | `_bakeJobs` | const Map | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2639 | `_bakeWorkerStats` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2712 | `_bakeQueue` | const array | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2713 | `_bakeByKey` | const Map | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2714 | `_bakeBusy` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2715 | `_bakeStartedAt` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2747 | `_pumpTimer` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 2887 | `_lookSheetsHere` | const Map | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3119 | `_localBakeStats` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3125 | `_maskedFails` | const Map | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3148 | `_localMisses` | const array | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3150 | `_localEpoch` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3150 | `_localMissKey` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3200 | `_peerBakeStats` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3201 | `_peerPending` | const Set | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3202 | `_peerQueue` | const array | own | own | - | - | zone |
| rendering/systems/entityRenderer.js | 3203 | `_peerRunning` | let bool | own | own | flag | - | never |
| rendering/systems/entityRenderer.js | 3417 | `prewarmProgress` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3424 | `_localBakeDir` | let string | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3542 | `_ownedRpg` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3585 | `_ownedAt` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3585 | `_ownedSig` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3612 | `_prewarmRenderer` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3632 | `_wornPassOpen` | let null | own | own | - | - | ? |
| rendering/systems/entityRenderer.js | 3633 | `_wornPass` | let new Promise | own | own | - | - | ? |
| rendering/systems/entityRenderer.js | 3760 | `_altPrewarmSeq` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3949 | `_equipPrewarmTimer` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 3950 | `_equipPrewarmRunning` | let bool | own | own | flag | - | never |
| rendering/systems/entityRenderer.js | 3951 | `_equipPrewarmAgain` | let bool | own | own | flag | - | never |
| rendering/systems/entityRenderer.js | 4076 | `_fishTopCache` | const Map | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 4102 | `_FISH_GRIP_TROUSERS` | let call | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 4398 | `_hairMaskCache` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 4534 | `_lastHairDisplay` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 4712 | `_standInHairClip` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 4798 | `_monsterDisplaysRef` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 4935 | `_traitTex` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 4942 | `_mannequinTex` | const object | own | - | no-read | - | never |
| rendering/systems/entityRenderer.js | 4947 | `_traitMeta` | let null | own | - | no-read | - | never |
| rendering/systems/entityRenderer.js | 4948 | `_traitLoadStarted` | let bool | own | own | flag | - | never |
| rendering/systems/entityRenderer.js | 6061 | `_broBadgeTex` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 6075 | `_broBadgeSet` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 6101 | `_smallTexHeld` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 6102 | `_smallSet` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 6137 | `_pinTexHeld` | const object | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 6138 | `_pinSet` | let null | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 6250 | `_plateWorldScale` | let number | own | own | - | - | never |
| rendering/systems/entityRenderer.js | 6261 | `_cueZoom` | let number | own | own | - | - | never |
| rendering/systems/minimapRenderer.js | 162 | `_propMarks` | const array | own | own | - | - | never |
| rendering/systems/minimapRenderer.js | 172 | `_allMarks` | const array | own | own | - | - | never |
| rendering/systems/staffFeelFx.js | 32 | `_st` | const object | own | own | - | - | never |
| rendering/systems/tileRenderer.js | 155 | `_footTex` | let null | own | own | - | - | never |
| rendering/systems/tileRenderer.js | 218 | `_liveTileRenderers` | const Set | own | own | - | - | never |
| rendering/systems/weaponFeelFx.js | 61 | `_drawers` | const array | own | own | - | - | never |
| rendering/systems/weaponFeelFx.js | 356 | `_live` | let null | own | own | - | - | never |
| rendering/textRelease.js | 44 | `_installed` | let bool | own | own | flag | - | never |
| rendering/textRelease.js | 45 | `_stats` | const object | own | own | - | - | never |
| rendering/texturePoolTrim.js | 32 | `_installed` | let bool | own | own | flag | - | never |
| rendering/texturePoolTrim.js | 33 | `_stats` | const object | own | own | - | - | never |
| rendering/tiledMaps.js | 191 | `_residentZoneMaps` | const Set | own | own | - | zone | zone |
| rendering/tiledMaps.js | 299 | `_walkPromise` | let null | own | own | - | - | never |
| rendering/tiledMaps.js | 332 | `_maps` | const object | own | own | - | - | never |
| rendering/tiledMaps.js | 334 | `_images` | const object | own | own | - | - | never |
| rendering/tiledMaps.js | 336 | `_tilesetPromises` | const object | own | own | - | - | never |
| rendering/tiledMaps.js | 338 | `_mapPromises` | const object | own | own | - | - | never |
| rendering/toolRecolor.js | 238 | `_rod` | let null | own | own | - | - | never |
| rendering/townPlots.js | 96 | `_tex` | const Map | own | own | - | - | ? |
| rendering/townPlots.js | 97 | `_loadP` | let null | own | own | - | - | ? |
| rendering/townPlots.js | 98 | `townPlotStats` | const object | own | own | - | - | ? |
| rendering/townPlots.js | 133 | `_here` | const object | own | own | - | - | ? |
| rendering/townPlots.js | 141 | `_live` | let null | own | own | - | - | ? |
| rendering/traitThumbs.js | 28 | `_warmed` | let bool | own | own | flag | - | never |
| rendering/traitThumbs.js | 29 | `_imgs` | const array | own | - | no-read | - | never |
| rendering/traits/artOps.js | 504 | `_docs` | const object | own | own | - | - | never |
| rendering/traits/buildCatalog.js | 165 | `_height` | let value | own | own | - | - | never |
| rendering/traits/buildCatalog.js | 166 | `_frame` | let value | own | own | - | - | never |
| rendering/traits/buildCatalog.js | 174 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/capeCatalog.js | 22 | `_listeners` | const array | own | own | - | - | never |
| rendering/traits/capeCatalog.js | 23 | `_active` | let string | own | own | - | - | never |
| rendering/traits/designCatalog.js | 849 | `_seenId` | const Set | own | own | - | - | never |
| rendering/traits/designCatalog.js | 850 | `_seenName` | const Set | own | own | - | - | never |
| rendering/traits/eyeColorCatalog.js | 56 | `_active` | let string | own | own | - | - | never |
| rendering/traits/eyeColorCatalog.js | 62 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/eyeStyleCatalog.js | 175 | `_active` | let string | own | own | - | - | never |
| rendering/traits/eyeStyleCatalog.js | 184 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/eyeStyleColorCatalog.js | 100 | `EYE_STYLE_PAINTS` | const object | own | own | - | - | never |
| rendering/traits/eyeStyleColorCatalog.js | 149 | `_cache` | const object | own | own | - | - | never |
| rendering/traits/eyeStyleColorCatalog.js | 209 | `_refCache` | const object | own | own | - | - | never |
| rendering/traits/eyeStyleColorCatalog.js | 239 | `_building` | const object | own | own | - | - | never |
| rendering/traits/eyeStyleColorCatalog.js | 310 | `_probeBakes` | const object | own | own | - | - | never |
| rendering/traits/eyewearCatalog.js | 195 | `_active` | let string | own | own | - | - | never |
| rendering/traits/eyewearCatalog.js | 204 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/eyewearColorCatalog.js | 72 | `EYEWEAR_PAINTS` | const object | own | own | - | - | never |
| rendering/traits/eyewearColorCatalog.js | 94 | `EYEWEAR_COLOR_EXCLUDE` | const object | own | own | - | - | never |
| rendering/traits/eyewearColorCatalog.js | 119 | `_active` | let string | own | own | - | - | never |
| rendering/traits/eyewearColorCatalog.js | 125 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/eyewearColorCatalog.js | 147 | `OMITS` | const object | own | own | - | - | never |
| rendering/traits/eyewearColorCatalog.js | 154 | `_cache` | const object | own | own | - | - | never |
| rendering/traits/eyewearColorCatalog.js | 185 | `_refCache` | const object | own | own | - | - | never |
| rendering/traits/eyewearColorCatalog.js | 215 | `_building` | const object | own | own | - | - | never |
| rendering/traits/facialHairCatalog.js | 26 | `_active` | let string | own | own | - | - | never |
| rendering/traits/facialHairCatalog.js | 32 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/facialHairColorCatalog.js | 38 | `_active` | let string | own | own | - | - | never |
| rendering/traits/facialHairColorCatalog.js | 44 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/facialHairColorCatalog.js | 83 | `_cache` | const object | own | own | - | - | never |
| rendering/traits/facialHairColorCatalog.js | 108 | `_building` | const object | own | own | - | - | never |
| rendering/traits/hairCatalog.js | 40 | `_active` | let string | own | own | - | - | never |
| rendering/traits/hairCatalog.js | 50 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/hairColorCatalog.js | 73 | `_active` | let string | own | own | - | - | never |
| rendering/traits/hairColorCatalog.js | 79 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/hairColorCatalog.js | 119 | `_cache` | const object | own | own | - | - | never |
| rendering/traits/hairColorCatalog.js | 150 | `_building` | const object | own | own | - | - | never |
| rendering/traits/hatColorCatalog.js | 50 | `HAT_COLOR_EXCLUDE` | const object | own | own | - | - | never |
| rendering/traits/hatColorCatalog.js | 76 | `_active` | let string | own | own | - | - | never |
| rendering/traits/hatColorCatalog.js | 82 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/hatColorCatalog.js | 128 | `_cache` | const object | own | own | - | - | never |
| rendering/traits/hatColorCatalog.js | 171 | `_refCache` | const object | own | own | - | - | never |
| rendering/traits/hatColorCatalog.js | 200 | `_building` | const object | own | own | - | - | never |
| rendering/traits/headLook.js | 49 | `_maps` | const Map | own | own | - | - | never |
| rendering/traits/headLook.js | 50 | `_stats` | const object | own | own | - | - | never |
| rendering/traits/headLook.js | 52 | `_forceOld` | let bool | own | own | flag | - | never |
| rendering/traits/headLook.js | 101 | `_headsLitOn` | let null | own | own | - | - | ? |
| rendering/traits/headwearCatalog.js | 134 | `_active` | let string | own | own | - | - | never |
| rendering/traits/headwearCatalog.js | 144 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/patternCatalog.js | 130 | `_BY_ID` | const object | own | own | - | - | never |
| rendering/traits/patternCatalog.js | 179 | `_active` | const object | own | own | - | - | never |
| rendering/traits/patternCatalog.js | 188 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/playerArt.js | 209 | `_active` | const object | own | own | - | - | never |
| rendering/traits/playerArt.js | 218 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/playerArt.js | 243 | `_slots` | const object | own | own | - | - | never |
| rendering/traits/shirtCatalog.js | 18 | `_active` | let string | own | own | - | - | never |
| rendering/traits/shirtCatalog.js | 24 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/shirtColorCatalog.js | 52 | `_active` | let string | own | own | - | - | never |
| rendering/traits/shirtColorCatalog.js | 58 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/shirtColorCatalog.js | 97 | `_cache` | const object | own | own | - | - | never |
| rendering/traits/speciesArt.js | 42 | `_art` | const object | own | own | - | - | never |
| rendering/traits/speciesArt.js | 43 | `_artReady` | const object | own | own | - | - | never |
| rendering/traits/speciesArt.js | 44 | `_builds` | const object | own | own | - | - | never |
| rendering/traits/speciesArt.js | 45 | `_canvases` | const object | own | own | - | - | never |
| rendering/traits/speciesArt.js | 46 | `_speciesStats` | const object | own | own | - | - | never |
| rendering/traits/speciesArt.js | 67 | `_retryOn` | let bool | own | own | flag | - | never |
| rendering/traits/speciesArt.js | 196 | `_lastSweep` | let number | own | own | - | - | never |
| rendering/traits/speciesArt.js | 270 | `_litBuilds` | const Map | own | own | - | - | ? |
| rendering/traits/speciesArt.js | 271 | `_litStats` | const object | own | own | - | - | ? |
| rendering/traits/speciesArt.js | 272 | `_entriesOf` | const object | own | own | - | - | ? |
| rendering/traits/speciesCatalog.js | 81 | `_active` | let string | own | own | - | - | never |
| rendering/traits/speciesCatalog.js | 88 | `_listeners` | const Set | own | own | - | - | never |
| rendering/traits/traitMaterials.js | 183 | `MAIN_MATERIAL` | const object | own | own | - | - | never |
| rendering/uploadQueue.js | 40 | `_q` | const object | own | own | - | - | ? |
| rendering/warmOnce.js | 23 | `_on` | let bool | own | own | flag | - | never |
| rendering/waterAttackFx.js | 49 | `_cells` | let null | own | own | - | - | never |
| rendering/waterAttackFx.js | 111 | `_wanted` | let bool | own | own | flag | - | zone |
| rendering/waterFrogSprites.js | 73 | `idleSheets` | const object | own | own | - | - | zone |
| rendering/waterFrogSprites.js | 74 | `hopSheets` | const object | own | own | - | - | zone |
| rendering/waterFrogSprites.js | 75 | `attackSheets` | const object | own | own | - | - | zone |
| rendering/waterFrogSprites.js | 76 | `deathFrames` | let array | own | own | - | - | zone |
| rendering/waterFrogSprites.js | 77 | `loadPromise` | let null | own | own | - | - | zone |
| rendering/weaponLookFrame.js | 36 | `_stats` | const object | own | own | - | - | never |
| rendering/weaponLookFrame.js | 38 | `_waitFrom` | let number | own | own | - | - | never |
| rendering/weaponSprites.js | 77 | `SHEETS` | const object | own | own | - | - | never |
| rendering/weaponSprites.js | 195 | `loadPromise` | let null | own | own | - | - | never |
| rendering/weaponSprites.js | 207 | `_set` | let null | own | own | - | - | never |
| rendering/weaponSprites.js | 207 | `_softened` | let bool | own | own | flag | - | never |
| rendering/wheelBuildingIcons.js | 36 | `_canvas` | const object | own | own | - | - | zone |
| rendering/wheelBuildingIcons.js | 37 | `_grey` | const object | own | own | - | - | zone |
| rendering/wheelBuildingIcons.js | 38 | `_tex` | const object | own | own | - | - | zone |
| rendering/wheelBuildingIcons.js | 39 | `_loading` | let null | own | own | - | - | zone |
| rendering/wheelBuildingIcons.js | 40 | `_live` | const Set | own | own | - | - | zone |
| rendering/wheelDoors.js | 93 | `_pics` | const Map | own | own | - | - | zone |
| rendering/wheelDoors.js | 94 | `_picVer` | let number | own | own | - | - | never |
| rendering/wheelDoors.js | 95 | `_liveDoors` | let null | own | own | - | - | never |
| rendering/wheelGround.js | 73 | `_emberKnown` | const Map | own | own | - | - | ? |
| rendering/wheelGround.js | 106 | `_liveGround` | let null | own | own | - | - | zone |
| rendering/wheelLife.js | 74 | `_flagCuts` | const WeakMap | own | own | - | - | zone |
| rendering/wheelLife.js | 75 | `_flags` | const Set | own | own | - | - | zone |
| rendering/wheelLife.js | 76 | `_flagStats` | const object | own | own | - | - | never |
| rendering/wheelLife.js | 131 | `_tex` | let null | own | own | - | - | zone |
| rendering/wheelMonsterArt.js | 91 | `wheelArtStats` | const object | own | 2: game/worldTrial.js, rendering/wheelMonsterArt.js | - | - | never |
| rendering/wheelMonsterArt.js | 104 | `_zone` | let null | own | own | - | - | zone |
| rendering/wheelMonsterArt.js | 105 | `_curZone` | let null | own | own | - | - | never |
| rendering/wheelMonsterArt.js | 106 | `_gen` | let number | own | own | - | - | never |
| rendering/wheelMonsterArt.js | 107 | `_lastTick` | let number | own | own | - | - | never |
| rendering/wheelMonsterArt.js | 108 | `_waitSince` | let number | own | own | - | - | zone |
| rendering/wheelMonsterArt.js | 110 | `_looks` | const Map | own | own | - | - | zone |
| rendering/wheelObjects.js | 114 | `_idx` | let null | own | own | - | - | zone |
| rendering/wheelObjects.js | 212 | `_plotRects` | let null | own | own | - | - | ? |
| rendering/wheelObjects.js | 212 | `_plotRectsRev` | let number | own | own | - | - | ? |
| rendering/wheelObjects.js | 212 | `_under` | let null | own | own | - | - | ? |
| rendering/wheelObjects.js | 212 | `_underIx` | let null | own | own | - | - | ? |
| rendering/wheelObjects.js | 212 | `_underRev` | let number | own | own | - | - | ? |
| rendering/wheelObjects.js | 275 | `_pw` | let null | own | own | - | - | zone |
| rendering/wheelObjects.js | 275 | `_pwSeq` | let number | own | - | no-read | - | never |
| rendering/wheelObjects.js | 276 | `_pwWait` | const Map | own | own | - | - | zone |
| rendering/wheelObjects.js | 357 | `_basesStats` | const object | own | own | - | - | never |
| rendering/wheelObjects.js | 358 | `_basesWorst` | const array | own | own | - | - | never |
| rendering/wheelObjects.js | 448 | `_pages` | const Map | own | own | - | - | zone |
| rendering/wheelObjects.js | 449 | `_loading` | let number | own | own | - | - | never |
| rendering/wheelObjects.js | 500 | `_pageLog` | const array | own | own | - | - | never |
| rendering/wheelObjects.js | 525 | `_gen` | let number | own | own | - | - | never |
| rendering/wheelObjects.js | 971 | `_live` | let null | own | own | - | - | zone |
| rendering/wheelObjects.js | 1013 | `_bottoms` | const WeakMap | own | own | - | - | zone |
| rendering/wheelObjects.js | 1015 | `_bottomsLeft` | let number | own | own | - | - | never |
| rendering/wheelObjects.js | 1015 | `_castFrame` | let number | own | - | no-read | - | never |
| rendering/wheelShatter.js | 60 | `_puff` | let null | own | own | - | - | zone |
| rendering/wheelSignposts.js | 56 | `_icons` | const object | own | own | - | - | zone |
| rendering/wheelSignposts.js | 57 | `_iconsLoading` | let null | own | own | - | - | zone |
| rendering/wheelSignposts.js | 94 | `_live` | const Set | own | own | - | - | zone |
| rendering/wheelSignposts.js | 117 | `_found` | let object | own | own | - | - | zone |
| rendering/wheelWater.js | 454 | `_webAll` | let bool | own | own | flag | - | never |
| rendering/wheelWater.js | 471 | `_waterLit` | let null | own | own | - | - | ? |
| rendering/wheelWater.js | 476 | `_litMiss` | let number | own | own | - | - | ? |
| rendering/wheelWater.js | 511 | `_allProgram` | let null | own | own | - | - | never |
| rendering/wheelWater.js | 511 | `_program` | let null | own | own | - | - | never |
| rendering/wheelWater.js | 512 | `_litAllProgram` | let null | own | own | - | - | ? |
| rendering/wheelWater.js | 512 | `_litProgram` | let null | own | own | - | - | ? |
| rendering/wheelWater.js | 566 | `_palAllProgram` | let null | own | own | - | - | never |
| rendering/wheelWater.js | 566 | `_palProgram` | let null | own | own | - | - | never |
| rendering/wheelWater.js | 567 | `_litPalAllProgram` | let null | own | own | - | - | ? |
| rendering/wheelWater.js | 567 | `_litPalProgram` | let null | own | own | - | - | ? |
| rendering/wheelWater.js | 605 | `_uni` | const new UniformGroup | own | own | - | - | never |
| rendering/wheelWater.js | 615 | `_renderer` | let null | own | own | - | - | never |
| rendering/wheelWater.js | 616 | `_ok` | let null | own | own | - | - | never |
| rendering/wheelWater.js | 617 | `_liveOff` | let bool | own | own | flag | - | never |
| rendering/wheelWater.js | 628 | `_stillKnob` | let null | own | own | - | - | ? |
| rendering/wheelWater.js | 650 | `_held` | let null | own | own | - | - | never |
| rendering/wheelWater.js | 651 | `_live` | let null | own | own | - | - | zone |
| rendering/wheelWater.js | 669 | `_cover` | let bool | own | own | flag | - | never |
| rendering/wheelWater.js | 675 | `_stats` | const object | own | own | - | - | never |
| rendering/wheelWater.js | 727 | `_uniformTex` | const Map | own | own | - | - | never |
| rendering/worldFx.js | 64 | `ZONE_AIR` | const object | own | own | - | - | never |
| rendering/worldFx.js | 120 | `PROP_LIGHTS` | const object | own | 2: rendering/worldFx.js, rendering/worldLife.js | - | - | never |
| rendering/worldFx.js | 211 | `_groundCache` | const object | own | own | - | - | never |
| rendering/worldFxTextures.js | 21 | `_tex` | const object | own | own | - | - | never |
| rendering/worldLife.js | 101 | `FX` | const object | own | own | - | - | never |
| rendering/worldLife.js | 102 | `PART` | const object | own | own | - | - | never |
| rendering/worldLife.js | 103 | `_ready` | let null | own | own | - | - | never |
| rendering/worldLife.js | 218 | `_parts` | let null | own | own | - | - | ? |
| rendering/worldLife.js | 291 | `FG_SWAY` | const object | own | own | - | - | never |
| rendering/worldLife.js | 318 | `FALLS` | const object | own | own | - | - | never |
| rendering/worldLife.js | 332 | `SMOKE` | const object | own | own | - | - | never |
| rendering/worldLife.js | 336 | `SPARKS_EXTRA` | const object | own | own | - | - | never |
| rendering/zoneBannerPreload.js | 62 | `_held` | const Map | own | own | - | - | zone |
| rendering/zoneBannerPreload.js | 63 | `_inflight` | const Map | own | own | - | - | zone |
| rendering/zoneBannerPreload.js | 85 | `_want` | const Set | own | own | - | - | zone |
| rendering/zoneBannerPreload.js | 86 | `_failAt` | const Map | own | own | - | - | never |
| rendering/zoneBannerPreload.js | 95 | `_stats` | const object | own | own | - | - | never |
| rendering/zoneBannerPreload.js | 230 | `_near` | const object | own | own | - | - | never |
| rendering/zoneBannerPreload.js | 231 | `_lastTick` | let number | own | own | - | - | never |
| rendering/zoneTextures.js | 63 | `_bundles` | const Map | own | own | - | - | zone |
| rendering/zoneTextures.js | 66 | `_crops` | const Map | own | own | - | - | zone |
| rendering/zoneTextures.js | 69 | `_gen` | const Map | own | own | - | - | never |
| rendering/zoneTextures.js | 210 | `_readStats` | const object | own | own | - | - | never |
| rendering/zoneTextures.js | 380 | `_play` | let null | own | own | - | - | never |
| rendering/zoneTextures.js | 390 | `_line` | let call | own | own | - | - | never |
| rendering/zoneTextures.js | 390 | `_sliceT0` | let number | own | own | - | - | never |
| rendering/zoneTextures.js | 390 | `_waiting` | let number | own | - | no-read | - | never |
| rendering/zoneTextures.js | 391 | `_slices` | const object | own | own | - | - | never |
| rendering/zoneTextures.js | 516 | `_stripStats` | const array | own | own | - | - | never |
| rendering/zoneTextures.js | 519 | `_verify` | const Map | own | own | - | - | never |
| ui/BroTown.jsx | 537 | `BT_AUDIO` | const value | own | own | - | - | never |
| ui/DeviceScreen.js | 20 | `el` | let null | own | own | - | - | never |
| ui/LevelUpBurst.jsx | 663 | `_lastSting` | let number | own | own | - | - | never |
| ui/LingerScreen.js | 19 | `el` | let null | own | own | - | rejoin | rejoin |
| ui/LingerScreen.js | 20 | `timer` | let null | own | own | - | rejoin | rejoin |
| ui/LingerScreen.js | 21 | `nextAt` | let number | own | own | - | - | rejoin |
| ui/OriginScreen.js | 24 | `el` | let null | own | own | - | - | never |
| ui/PlayerIcon.jsx | 38 | `PORTRAIT_CACHE` | const Map | own | own | - | - | never |
| ui/PlayerIcon.jsx | 42 | `PORTRAIT_INFLIGHT` | const Map | own | own | - | - | never |
| ui/RoomFullScreen.js | 35 | `el` | let null | own | own | - | - | rejoin |
| ui/RoomFullScreen.js | 36 | `timer` | let null | own | own | - | - | rejoin |
| ui/RoomFullScreen.js | 37 | `nextAt` | let number | own | own | - | - | rejoin |
| ui/RoomFullScreen.js | 38 | `attempts` | let number | own | own | - | - | rejoin |
| ui/WorldMapOverlay.jsx | 92 | `_pinImgs` | let null | own | own | - | - | never |
| ui/WorldMapOverlay.jsx | 146 | `_openMap` | let null | own | own | - | - | never |
| ui/WorldMapOverlay.jsx | 165 | `_toggleMap` | let null | own | own | - | - | never |
| ui/XpFlyOverlay.jsx | 641 | `_landAB` | let number | own | own | - | - | never |
| ui/XpFlyOverlay.jsx | 641 | `_landT` | let number | own | own | - | - | never |
| ui/afterFrame.js | 26 | `_fns` | const Set | own | own | - | - | never |
| ui/afterFrame.js | 27 | `_ranAt` | let number | own | own | - | - | never |
| ui/deskTeach.js | 36 | `_getS` | let null | own | own | - | - | never |
| ui/deskTeach.js | 36 | `_t` | let object | own | own | - | - | never |
| ui/deskTeach.js | 36 | `_timer` | let null | own | own | - | - | never |
| ui/deskTeach.js | 36 | `_who` | let null | own | own | - | - | never |
| ui/deskTeach.js | 37 | `_edgeEl` | let null | own | own | - | - | zone |
| ui/deskTeach.js | 37 | `_keyEl` | let null | own | own | - | - | zone |
| ui/deskTeach.js | 37 | `_labelEl` | let null | own | own | - | - | zone |
| ui/deskTeach.js | 37 | `_tipsEl` | let null | own | own | - | - | never |
| ui/deskTeach.js | 37 | `_toastEl` | let null | own | own | - | - | never |
| ui/deskTeach.js | 38 | `_rings` | let array | own | own | - | - | zone |
| ui/deskTeach.js | 39 | `_armed` | let null | own | own | - | - | zone |
| ui/deskTeach.js | 40 | `_cursorOn` | let bool | own | own | - | - | never |
| ui/deskTeach.js | 40 | `_encUntil` | let number | own | own | - | - | never |
| ui/deskTeach.js | 40 | `_lastMouse` | let null | own | - | no-read | - | never |
| ui/deskTeach.js | 40 | `_nextEnc` | let number | own | own | - | - | zone |
| ui/deskTeach.js | 40 | `_tipsUntil` | let number | own | own | - | - | never |
| ui/deskTeach.js | 40 | `_toastUntil` | let number | own | own | - | - | never |
| ui/deskTeach.js | 41 | `qa` | const object | own | own | - | - | never |
| ui/guideArrow.js | 61 | `_pace` | let object | own | own | - | - | never |
| ui/guideArrow.js | 75 | `_keep` | let function | own | own | - | - | ? |
| ui/guideArrow.js | 363 | `_bob` | let null | own | own | - | - | never |
| ui/guideArrow.js | 363 | `_el` | let null | own | own | - | - | never |
| ui/guideArrow.js | 363 | `_label` | let null | own | own | - | - | never |
| ui/guideArrow.js | 363 | `_side` | let null | own | own | - | - | never |
| ui/guideArrow.js | 363 | `_timer` | let null | own | own | - | - | never |
| ui/guideArrow.js | 364 | `_seen` | const object | own | own | - | - | never |
| ui/guideArrow.js | 365 | `_swapFrom` | let null | own | own | - | - | never |
| ui/guideArrow.js | 366 | `_done` | let object | own | own | - | - | never |
| ui/guideArrow.js | 366 | `_lastTick` | let number | own | own | - | - | never |
| ui/guideArrow.js | 366 | `_who` | let null | own | own | - | - | never |
| ui/guideArrow.js | 367 | `qa` | const object | own | own | - | - | never |
| ui/guideArrow.js | 426 | `_followS` | let null | own | own | - | - | never |
| ui/guideArrow.js | 427 | `_followAt` | let object | own | own | - | - | never |
| ui/guideArrow.js | 442 | `_stopFollow` | let null | own | own | - | - | never |
| ui/guideArrow.js | 530 | `_sheetPx` | let number | own | own | - | - | ? |
| ui/hud/HudArt.jsx | 93 | `_bigSeen` | let null | own | own | - | - | ? |
| ui/hud/HudBelow.jsx | 57 | `_seen` | let null | own | own | - | - | ? |
| ui/hud/HudFrame.jsx | 86 | `_seen` | let null | own | own | - | - | ? |
| ui/hud/devDoor.js | 12 | `listeners` | const Set | own | own | - | - | ? |
| ui/kit/shine.js | 16 | `_was` | let null | own | own | - | - | ? |
| ui/kit/shine.js | 41 | `_v17` | let null | own | own | - | - | ? |
| ui/lazyPanel.js | 68 | `_loaded` | const array | own | own | - | - | never |
| ui/lazyPanel.js | 69 | `_failed` | const array | own | own | - | - | never |
| ui/lazyPanel.js | 70 | `_named` | const array | own | own | - | - | never |
| ui/lazyPanel.js | 71 | `_cards` | const object | own | own | - | - | never |
| ui/levelUpBursts.js | 55 | `slots` | let array | own | own | - | - | never |
| ui/levelUpBursts.js | 56 | `seq` | let number | own | - | no-read | - | never |
| ui/levelUpBursts.js | 57 | `listeners` | const Set | own | own | - | - | never |
| ui/levelUpBursts.js | 58 | `seen` | const Set | own | own | - | - | never |
| ui/levelUpIcons.js | 15 | `SKILL_ICON` | const object | own | own | - | - | never |
| ui/levelUpIcons.js | 16 | `SKILL_LABEL` | const object | own | own | - | - | never |
| ui/loadingGate.js | 39 | `_worldIn` | let bool | own | own | flag | - | never |
| ui/loadingGate.js | 40 | `_up` | let bool | own | own | - | - | never |
| ui/loadingGate.js | 41 | `_readyAt` | let number | own | own | - | - | never |
| ui/loadingGate.js | 42 | `_timer` | let null | own | own | - | - | never |
| ui/loadingGate.js | 43 | `_waiting` | const array | own | own | - | - | never |
| ui/loadingGate.js | 44 | `qa` | const object | own | own | - | - | never |
| ui/loadingGate.js | 55 | `_introList` | let null | own | own | - | - | never |
| ui/loadingGate.js | 55 | `_veilList` | let null | own | own | - | - | never |
| ui/mapGlyphs.js | 101 | `_paths` | const object | own | own | - | - | never |
| ui/mayorScreen.js | 22 | `_asked` | let bool | own | own | flag | - | ? |
| ui/mayorScreen.js | 22 | `_box` | let null | own | own | - | - | never |
| ui/mayorScreen.js | 22 | `_boxAt` | let number | own | own | - | - | never |
| ui/mayorScreen.js | 22 | `_cv` | let null | own | own | - | - | never |
| ui/mayorScreen.js | 22 | `_ro` | let null | own | own | - | - | never |
| ui/mayorScreen.js | 22 | `_wired` | let bool | own | own | flag | - | never |
| ui/menus3/Menus3Bag.jsx | 68 | `_itemName` | const Map | own | own | - | - | ? |
| ui/menus3/Menus3Bag.jsx | 69 | `_pieceName` | const WeakMap | own | own | - | - | ? |
| ui/menus3/Menus3Bag.jsx | 203 | `_railAsk` | let bool | own | own | flag | - | ? |
| ui/menus3/Menus3Bench.jsx | 133 | `_tabKept` | const object | own | own | - | - | ? |
| ui/menus3/Menus3Gems.jsx | 66 | `_sentAt` | let number | own | own | - | - | ? |
| ui/menus3/Menus3Panel.jsx | 142 | `_scrollAsk` | let bool | own | own | flag | - | ? |
| ui/menus3/Menus3Panel.jsx | 143 | `_bodyEl` | let null | own | own | - | - | ? |
| ui/menus3/Menus3Power.jsx | 150 | `_draft` | let call | own | own | - | - | ? |
| ui/menus3/Menus3Power.jsx | 151 | `_note` | let null | own | own | - | - | ? |
| ui/menus3/Menus3Power.jsx | 152 | `_focus` | let null | own | own | - | - | ? |
| ui/menus3/Menus3Power.jsx | 156 | `Q` | let call | own | own | - | - | ? |
| ui/menus3/Menus3Power.jsx | 157 | `QH` | const object | own | own | - | - | ? |
| ui/menus3/Menus3Roster.jsx | 134 | `_hints` | const Map | own | own | - | - | ? |
| ui/menus3/menus3Hit.js | 15 | `_seen` | let number | own | own | - | - | ? |
| ui/menus3/menus3Switch.js | 19 | `_wanted` | let null | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 46 | `_subs` | const Set | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 48 | `_panel` | let value | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 50 | `menus3Bus` | const object | 9: ui/menus3/Menus3Codex.jsx, ui/menus3/Menus3Roster.jsx, ui/menus3/Menus3Power.jsx, ui/menus3/Menus3Quests.jsx, +5 | 12: ui/menus3/menus3Wire.js, ui/menus3/Menus3Bag.jsx, ui/menus3/Menus3Feats.jsx, +9 | 2+ | - | ? |
| ui/menus3/menus3Wire.js | 110 | `_on` | let bool | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 111 | `_lastWhy` | let null | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 112 | `_lastRoute` | let null | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 268 | `_ticket` | let null | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 269 | `_ticketOff` | let null | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 315 | `_chatTicket` | let null | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 362 | `_press` | let null | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 363 | `_touch` | let null | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 370 | `_eat` | let bool | own | own | flag | - | ? |
| ui/menus3/menus3Wire.js | 371 | `_eatClick` | let number | own | own | - | - | ? |
| ui/menus3/menus3Wire.js | 414 | `_started` | let bool | own | own | flag | - | ? |
| ui/menus3/menus3Wire.js | 461 | `_gates` | const WeakMap | own | own | - | - | ? |
| ui/mobile/BottomDashboard.jsx | 602 | `_deskOpened` | let bool | own | own | flag | - | never |
| ui/mobile/BottomDashboard.jsx | 756 | `_capsNow` | let null | own | own | - | - | ? |
| ui/mobile/ChestReveal.jsx | 37 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/ChestReveal.jsx | 38 | `_state` | let object | own | own | - | - | never |
| ui/mobile/ChestReveal.jsx | 87 | `_warm` | const array | own | own | - | - | never |
| ui/mobile/ControlsTutorial.jsx | 171 | `_shellAt` | let null | own | own | - | - | ? |
| ui/mobile/DungeonClearHud.jsx | 58 | `_held` | const array | own | - | no-read | - | never |
| ui/mobile/ItemTooltip.jsx | 31 | `toastQueue` | let array | own | own | - | - | never |
| ui/mobile/ItemTooltip.jsx | 32 | `toastListeners` | let Set | own | own | - | - | never |
| ui/mobile/QuestCoach.jsx | 183 | `_oversize` | let object | own | own | - | - | never |
| ui/mobile/QuestCoach.jsx | 188 | `_cardPressAt` | let null | own | own | - | - | never |
| ui/mobile/aceFlipBus.js | 16 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/actionBus.js | 14 | `_cycleWeapon` | let null | own | own | - | - | never |
| ui/mobile/actionBus.js | 17 | `_selectSlot` | let null | own | own | - | - | never |
| ui/mobile/bandSideways.js | 76 | `_side` | let null | own | own | - | - | never |
| ui/mobile/bandSideways.js | 105 | `_started` | let bool | own | own | flag | - | never |
| ui/mobile/blockRingBus.js | 8 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/blockRingBus.js | 15 | `state` | const object | own | own | - | - | death |
| ui/mobile/blockRingBus.js | 30 | `blockRingBus` | const object | ui/GameApp.jsx | 4: ui/GameApp.jsx, game/shieldToggle.js, ui/mobile/blockRingBus.js, +1 | - | - | death |
| ui/mobile/capeStatusBus.js | 24 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/capeStatusBus.js | 26 | `capeStatusBus` | const object | 2: networking/gameEvents.js, ui/mobile/capeStatusBus.js | 2: ui/mobile/capeStatusBus.js, ui/mobile/WorldChatFeed.jsx | 2+ | - | rejoin |
| ui/mobile/chatBubbleBus.js | 5 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/chatLogBus.js | 24 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/controlsTutorialBus.js | 4 | `_open` | let bool | own | own | flag | - | never |
| ui/mobile/controlsTutorialBus.js | 5 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/dash/BoardRow.jsx | 41 | `FACES` | const Map | own | own | - | - | never |
| ui/mobile/dash/BoardRow.jsx | 53 | `_faceLine` | let call | own | own | - | - | never |
| ui/mobile/dash/BoardRow.jsx | 61 | `_faceT0` | let number | own | own | - | - | never |
| ui/mobile/dash/DashGrowBox.jsx | 21 | `_played` | let number | own | own | - | - | ? |
| ui/mobile/dash/InventoryPanel.jsx | 315 | `ITEM_NAMES` | const object | own | 11: ui/menus3/Menus3Quests.jsx, ui/menus3/Menus3Codex.jsx, ui/mobile/dash/CodexGrid.jsx, +8 | - | - | never |
| ui/mobile/dash/InventoryPanel.jsx | 660 | `_lastBagTab` | let string | own | own | - | - | never |
| ui/mobile/dash/ItemDetailPopup.jsx | 99 | `SMELT_ORE_TO_BAR` | const object | own | own | - | - | never |
| ui/mobile/dash/LeaderboardPanel.jsx | 340 | `lastCat` | let null | own | own | - | - | never |
| ui/mobile/dash/LeaderboardPanel.jsx | 373 | `NAME_FIT` | const Map | own | own | - | - | ? |
| ui/mobile/dash/LeaderboardPanel.jsx | 375 | `_fitCtx` | let null | own | own | - | - | ? |
| ui/mobile/dash/QuestCards.jsx | 80 | `lastTab` | let null | own | own | - | - | ? |
| ui/mobile/dash/QuestCards.jsx | 81 | `lastSel` | const object | own | own | - | - | ? |
| ui/mobile/dash/QuestCards.jsx | 82 | `lastWordSel` | let null | own | own | - | - | ? |
| ui/mobile/dash/QuestPages.jsx | 68 | `lastAt` | let call | own | own | - | - | ? |
| ui/mobile/dash/QuestPages.jsx | 71 | `pendingOpen` | let null | own | own | - | - | ? |
| ui/mobile/dash/QuestsPanel.jsx | 94 | `lastPick` | let null | own | own | - | - | never |
| ui/mobile/dash/T2Panel.jsx | 40 | `_pendingCat` | let null | own | own | - | - | never |
| ui/mobile/dash/bagFilterBus.js | 23 | `_filter` | let string | own | own | - | - | never |
| ui/mobile/dash/bagFilterBus.js | 24 | `subs` | const Set | own | own | - | - | never |
| ui/mobile/dash/bagFilterBus.js | 26 | `bagFilterBus` | const object | ui/mobile/dash/BagFilterChips.jsx | 3: ui/mobile/dash/BagFilterChips.jsx, ui/mobile/dash/InventoryPanel.jsx, ui/mobile/dash/bagFilterBus.js | - | - | never |
| ui/mobile/dash/bagLife.js | 120 | `stats` | const object | own | own | - | - | never |
| ui/mobile/dash/bagLife.js | 147 | `_timer` | let null | own | own | - | - | never |
| ui/mobile/dash/bagLife.js | 148 | `_users` | let number | own | own | - | - | never |
| ui/mobile/dash/bagModel.js | 33 | `clk` | let number | own | - | no-read | - | never |
| ui/mobile/dash/bagModel.js | 39 | `itemStamp` | const Map | own | own | - | - | never |
| ui/mobile/dash/bagModel.js | 40 | `prevCount` | const Map | own | own | - | - | never |
| ui/mobile/dash/bagModel.js | 41 | `stashStamp` | const WeakMap | own | own | - | - | never |
| ui/mobile/dash/codexPageOpen.js | 35 | `_getS` | let function | own | own | - | - | ? |
| ui/mobile/dash/dashScroll.js | 22 | `PATHS` | const Map | own | own | - | - | ? |
| ui/mobile/dash/dashScroll.js | 24 | `_box` | let null | own | own | - | - | ? |
| ui/mobile/dash/dashScroll.js | 25 | `_asked` | let null | own | own | - | - | ? |
| ui/mobile/dash/dashScroll.js | 26 | `_back` | let null | own | own | - | - | ? |
| ui/mobile/dash/gearTabBus.js | 33 | `state` | const object | own | own | - | - | never |
| ui/mobile/dash/gearTabBus.js | 41 | `subs` | const Set | own | own | - | - | never |
| ui/mobile/dash/inventoryLocks.js | 15 | `locks` | const Map | own | own | - | - | never |
| ui/mobile/dash/inventoryLocks.js | 16 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/dash/itemDetailBus.js | 12 | `state` | const object | own | own | - | - | never |
| ui/mobile/dash/itemDetailBus.js | 13 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/dash/itemPageOpen.js | 50 | `_src` | let null | own | own | - | - | ? |
| ui/mobile/dash/itemPageOpen.js | 51 | `_seq` | let number | own | own | - | - | ? |
| ui/mobile/dash/itemPageOpen.js | 52 | `_subs` | const Set | own | own | - | - | ? |
| ui/mobile/dash/petsPageOpen.js | 27 | `_getS` | let function | own | own | - | - | ? |
| ui/mobile/dash/petsPageOpen.js | 75 | `_pend` | let call | own | own | - | - | ? |
| ui/mobile/dash/spendConfirmBus.js | 9 | `state` | const object | own | own | - | - | never |
| ui/mobile/dash/spendConfirmBus.js | 10 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/dashMinBus.js | 38 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/dashMinBus.js | 48 | `dashMinBus` | const object | 12: ui/mobile/bandSideways.js, ui/mobile/BottomDashboard.jsx, game/deskKeys.js, ui/menus3/menus3Wire.js, +8 | 12: ui/mobile/BottomDashboard.jsx, ui/mobile/bandSideways.js, ui/mobile/dashMinBus.js, +9 | 2+ | - | never |
| ui/mobile/dashboardPanelBus.js | 36 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/dashboardPanelBus.js | 123 | `_nav` | let null | own | own | - | - | ? |
| ui/mobile/dashboardPanelBus.js | 124 | `_syncing` | let bool | own | own | flag | - | ? |
| ui/mobile/dashboardPanelBus.js | 125 | `_opener` | let null | own | own | - | - | ? |
| ui/mobile/dashboardPanelBus.js | 126 | `_offers` | let null | own | own | - | - | ? |
| ui/mobile/dashboardPanelBus.js | 136 | `_grow` | let null | own | own | - | - | ? |
| ui/mobile/dashboardPanelBus.js | 137 | `_growN` | let number | own | - | no-read | - | ? |
| ui/mobile/dashboardPanelBus.js | 138 | `_tap` | let null | own | own | - | - | ? |
| ui/mobile/dashboardPanelBus.js | 208 | `dashboardPanelBus` | const object | 24: ui/mobile/dash/SettingsPanel.jsx, ui/hud/HudArt.jsx, ui/menus3/menus3Wire.js, ui/mobile/BottomDashboard.jsx, +20 | 63: ui/mobile/BottomDashboard.jsx, ui/menus3/menus3Wire.js, ui/BroTown.jsx, +60 | 2+ | - | never |
| ui/mobile/eatBus.js | 5 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/farmBus.js | 20 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/firemakingBus.js | 6 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/gearFlash.js | 75 | `_timer` | let null | own | own | - | - | never |
| ui/mobile/gearFlash.js | 76 | `_lit` | let array | own | own | - | - | never |
| ui/mobile/infoPopupBus.js | 15 | `_open` | let null | own | own | - | - | never |
| ui/mobile/infoPopupBus.js | 16 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/inspectCardBus.js | 5 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/inspectCardBus.js | 8 | `state` | const object | own | own | - | - | never |
| ui/mobile/installHintBus.js | 13 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/inventoryBus.js | 5 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/inventoryBus.js | 22 | `state` | const object | own | own | - | - | never |
| ui/mobile/inventoryBus.js | 52 | `inventoryBus` | const object | own | 6: ui/mobile/ItemTooltip.jsx, ui/mobile/InventorySurface.jsx, ui/GameApp.jsx, +3 | - | - | never |
| ui/mobile/mockItems.js | 17 | `seq` | let number | own | - | no-read | - | never |
| ui/mobile/modalGuardBus.js | 28 | `_depth` | let number | own | own | - | - | never |
| ui/mobile/modalGuardBus.js | 29 | `_listeners` | const array | own | own | - | - | never |
| ui/mobile/modalGuardBus.js | 35 | `_muted` | let bool | own | own | - | - | never |
| ui/mobile/notifBus.js | 30 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/notifBus.js | 33 | `notifBus` | const object | own | 7: ui/menus3/Menus3Chat.jsx, ui/mobile/WorldChatFeed.jsx, ui/hud/TapAway.jsx, +4 | - | - | never |
| ui/mobile/placeName.js | 18 | `_lastLand` | let null | own | own | - | - | zone |
| ui/mobile/playViewport.js | 56 | `_ro` | let null | own | own | - | - | never |
| ui/mobile/playViewport.js | 56 | `_roEl` | let null | own | own | - | - | never |
| ui/mobile/playViewport.js | 56 | `_sh` | let number | own | own | - | - | never |
| ui/mobile/playViewport.js | 56 | `_sw` | let number | own | own | - | - | never |
| ui/mobile/playViewport.js | 56 | `_vh` | let number | own | own | - | - | never |
| ui/mobile/playViewport.js | 56 | `_vw` | let number | own | own | - | - | never |
| ui/mobile/playViewport.js | 56 | `_wired` | let bool | own | own | flag | - | never |
| ui/mobile/playViewport.js | 57 | `_sizes` | const object | own | own | - | - | never |
| ui/mobile/playViewport.js | 116 | `_wh` | let number | own | own | - | - | ? |
| ui/mobile/playViewport.js | 116 | `_winWired` | let bool | own | own | flag | - | ? |
| ui/mobile/playViewport.js | 116 | `_ww` | let number | own | own | - | - | ? |
| ui/mobile/playViewport.js | 117 | `_winSizes` | const object | own | own | - | - | ? |
| ui/mobile/sheet/BroCard.jsx | 125 | `_pick` | let null | own | own | - | - | never |
| ui/mobile/sheet/HeroExpanded.jsx | 152 | `_lastSection` | let string | own | own | - | - | never |
| ui/mobile/sheet/HeroExpanded.jsx | 153 | `_lastFam` | let null | own | own | - | - | never |
| ui/mobile/sheet/StatCaption.jsx | 36 | `_ctx` | let null | own | own | - | - | never |
| ui/mobile/sheet/StatDemo.jsx | 663 | `_kicks` | const object | own | own | - | - | never |
| ui/mobile/sheet/bagUnseenModel.js | 14 | `UNSEEN` | const Set | own | own | - | - | never |
| ui/mobile/sheet/bagUnseenModel.js | 15 | `epoch` | let number | own | own | - | - | never |
| ui/mobile/sheet/bagUnseenModel.js | 16 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/sheet/bagUnseenModel.js | 19 | `bagUnseen` | const object | ui/mobile/BottomDashboard.jsx | 2: ui/mobile/BottomDashboard.jsx, ui/mobile/sheet/bagUnseenModel.js | - | - | never |
| ui/mobile/sheet/friendPortraits.js | 14 | `cache` | const object | own | own | - | - | never |
| ui/mobile/sheet/friendsModel.js | 44 | `liveAt` | const object | own | own | - | - | never |
| ui/mobile/sheet/friendsSync.js | 14 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/sheet/friendsSync.js | 25 | `doc` | let null | own | own | - | - | rejoin |
| ui/mobile/sheet/friendsSync.js | 26 | `openThread` | let null | own | own | - | - | never |
| ui/mobile/sheet/friendsSync.js | 27 | `lastError` | let null | own | own | - | - | never |
| ui/mobile/sheet/heroSectionBus.js | 18 | `_pending` | let null | own | own | - | - | never |
| ui/mobile/sheet/heroSectionBus.js | 19 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/sheet/heroSectionBus.js | 21 | `heroSectionBus` | const object | ui/mobile/sheet/HeroExpanded.jsx | 4: ui/mobile/sheet/BroCard.jsx, ui/mobile/sheet/heroSectionBus.js, ui/mobile/dash/OneBroCard.jsx, +1 | - | - | never |
| ui/mobile/sheet/motion.js | 9 | `_mq` | let null | own | own | - | - | never |
| ui/mobile/sheet/portraitStore.js | 8 | `url` | let string | own | own | - | - | never |
| ui/mobile/sheet/portraitStore.js | 9 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/sheet/portraitStore.js | 11 | `portraitStore` | const object | ui/mobile/BottomDashboard.jsx | 6: ui/panels/TradeWindowPanel.jsx, rendering/levelUpBurstPreload.js, ui/mobile/sheet/portraitStore.js, +3 | - | - | never |
| ui/mobile/sheet/questDetailBus.js | 5 | `id` | let null | own | own | - | - | never |
| ui/mobile/sheet/skillDetailBus.js | 14 | `key` | let null | own | own | - | - | never |
| ui/mobile/sheet/skillDetailBus.js | 17 | `openEpoch` | let number | own | own | - | - | never |
| ui/mobile/sheet/skillDetailBus.js | 18 | `consumedEpoch` | let number | own | own | - | - | never |
| ui/mobile/sheet/skillDetailBus.js | 19 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/sheet/slimePins.js | 40 | `_fd` | let null | own | own | - | - | never |
| ui/mobile/sheet/slimePins.js | 41 | `_loading` | let null | own | own | - | - | never |
| ui/mobile/sheet/slimePins.js | 42 | `_sets` | const Map | own | own | - | - | never |
| ui/mobile/sheetStamp.js | 63 | `_insetKept` | let number | own | own | - | - | ? |
| ui/mobile/sheetStamp.js | 77 | `_sheetPxKept` | let number | own | own | - | - | ? |
| ui/mobile/shopBus.js | 16 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/storeChatBus.js | 17 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/storeToastBus.js | 23 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/storeToastBus.js | 24 | `items` | let array | own | own | - | - | never |
| ui/mobile/storeToastBus.js | 25 | `seq` | let number | own | own | - | - | never |
| ui/mobile/storeToastBus.js | 29 | `storeToastBus` | const object | 5: networking/gameEvents.js, game/dailyRewards.js, ui/mobile/QuestStepNudge.jsx, ui/mobile/storeToastBus.js, +1 | 2: ui/mobile/StoreToast.jsx, ui/mobile/storeToastBus.js | 2+ | - | never |
| ui/mobile/tradeBagBus.js | 25 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/ui2Frame.js | 20 | `_wanted` | let null | own | own | - | - | ? |
| ui/mobile/uiBusyBus.js | 35 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/uiBusyBus.js | 37 | `uiBusyBus` | const object | 2: ui/BroTown.jsx, ui/mobile/uiBusyBus.js | 3: ui/mobile/ElementBurstButton.jsx, ui/mobile/WorldChatFeed.jsx, ui/mobile/uiBusyBus.js | 2+ | - | never |
| ui/mobile/wheelBus.js | 4 | `listeners` | const Set | own | own | - | - | never |
| ui/mobile/wheelBus.js | 6 | `state` | const object | own | own | - | - | never |
| ui/onboardingPace.js | 52 | `_skipped` | let null | own | own | - | - | never |
| ui/onboardingPace.js | 86 | `_worldInAt` | let number | own | own | - | - | never |
| ui/onboardingPace.js | 87 | `_coachUp` | let bool | own | own | flag | - | never |
| ui/onboardingPace.js | 88 | `_coachEndAt` | let number | own | own | - | - | never |
| ui/onboardingPace.js | 89 | `_welcomeEndAt` | let number | own | own | - | - | never |
| ui/onboardingPace.js | 103 | `_welcomePending` | let bool | own | own | flag | - | never |
| ui/onboardingPace.js | 152 | `_firstStepsOpen` | let bool | own | own | flag | - | never |
| ui/onboardingPace.js | 163 | `_inTutorial` | let null | own | own | - | - | never |
| ui/panels/AchievementBanner.jsx | 45 | `_icons` | const Map | own | own | - | - | never |
| ui/panels/ChargeButton.jsx | 42 | `_dashes` | let number | own | own | - | - | ? |
| ui/panels/ChargeButton.jsx | 42 | `_presses` | let number | own | own | - | - | ? |
| ui/panels/ContextButton.jsx | 98 | `_probeKey` | let null | own | own | - | - | ? |
| ui/panels/ShieldButton.jsx | 848 | `_shieldTouchAt` | let number | own | own | - | - | ? |
| ui/panels/TradeWindowPanel.jsx | 232 | `_tradeSide` | let none | own | own | phase | - | never |
| ui/panels/WeaponPill.jsx | 65 | `_qaTapMs` | let none | own | own | - | - | never |
| ui/panels/WeaponPill.jsx | 134 | `qa` | const object | own | own | - | - | never |
| ui/panels/blockFlash.js | 27 | `_el` | let null | own | own | - | - | ? |
| ui/panels/blockFlash.js | 28 | `_draw` | const call | own | own | - | - | ? |
| ui/panels/blockFlash.js | 29 | `_faced` | let object | own | own | - | - | ? |
| ui/panels/blockFlash.js | 30 | `_probe` | const object | own | own | - | - | ? |
| ui/panels/blockFlash.js | 31 | `_threats` | const array | own | own | - | - | ? |
| ui/panels/buildings/TownBoard.jsx | 75 | `THUMB_FIT` | const Map | own | own | - | - | never |
| ui/panels/controlSkin.jsx | 411 | `WEAPON_KEYS` | var object | own | own | - | - | never |
| ui/panels/padSpot.js | 59 | `_lastGrow` | let null | own | own | - | - | ? |
| ui/panels/padTier.js | 11 | `shown` | let null | own | own | - | - | ? |
| ui/panels/padTier.js | 12 | `subs` | const Set | own | own | - | - | ? |
| ui/panels/padTier.js | 16 | `padTierBus` | const object | ui/panels/AbilityButtons.jsx | 3: ui/panels/PadHousings.jsx, ui/panels/padTier.js, ui/tutorSpot.js | - | - | ? |
| ui/panels/paintTools.js | 37 | `_ink` | let number | own | own | - | - | never |
| ui/panels/paintTools.js | 40 | `_brush` | let number | own | own | - | - | never |
| ui/panels/paintTools.js | 42 | `_listeners` | const Set | own | own | - | - | never |
| ui/petPortrait.jsx | 14 | `_img` | let null | own | own | - | - | never |
| ui/petPortrait.jsx | 15 | `_imgReady` | let null | own | own | - | - | never |
| ui/reveal/revealBus.js | 13 | `_queue` | const array | own | own | - | - | never |
| ui/reveal/revealBus.js | 14 | `_notify` | let null | own | own | - | - | never |
| ui/reveal/revealBus.js | 16 | `revealBus` | const object | 2: game/revealBag.js, networking/wsClient.js | 2: ui/reveal/RevealOverlay.jsx, ui/reveal/revealBus.js | 2+ | - | never |
| ui/starCue.js | 29 | `lastKey` | let null | own | own | - | - | never |
| ui/starCue.js | 30 | `live` | let null | own | own | - | - | never |
| ui/starCue.js | 31 | `qa` | const object | own | own | - | - | never |
| ui/swallowTapClick.js | 62 | `_armed` | let null | own | own | - | - | never |
| ui/swallowTapClick.js | 63 | `_off` | let null | own | own | - | - | never |
| ui/swallowTapClick.js | 64 | `_bound` | let bool | own | own | flag | - | never |
| ui/swallowTapClick.js | 65 | `_qa` | const object | own | own | - | - | never |
| ui/uiSfxDelegate.js | 102 | `installed` | let bool | own | own | flag | - | never |
| ui/wheelMiniSize.js | 41 | `_at` | let number | own | own | - | - | never |
| ui/wheelMiniSize.js | 41 | `_k` | let number | own | own | - | - | never |
| ui/worldMapDetail.js | 40 | `_tiles` | const Map | own | own | - | - | never |
| ui/worldMapDetail.js | 41 | `_loading` | let number | own | own | - | - | never |
| ui/worldMapDetail.js | 42 | `_gen` | let number | own | own | - | - | never |
| ui/worldMapDetail.js | 43 | `_frame` | let number | own | own | - | - | never |
| ui/worldMapDetail.js | 44 | `_stats` | const object | own | own | - | - | never |
| ui/xpLanding.js | 58 | `_state` | const object | own | own | - | - | never |
| ui/xpLanding.js | 64 | `_cards` | const object | own | own | - | - | never |
| ui/zoneBannerOverlay.js | 75 | `_el` | let null | own | own | - | - | never |
| ui/zoneBannerOverlay.js | 76 | `_timers` | let array | own | own | - | - | never |
| ui/zoneBannerOverlay.js | 77 | `_playing` | let null | own | own | - | - | zone |
| ui/zoneBannerOverlay.js | 78 | `_lastShown` | const Map | own | own | - | - | never |
| ui/zoneBannerOverlay.js | 90 | `_beatLog` | const array | own | own | - | - | never |
| ui/zoneBannerOverlay.js | 336 | `_lastZone` | let none | own | own | - | - | zone |
| ui/zoneBannerOverlay.js | 413 | `_wl` | const object | own | own | - | - | zone |

### `let` and `var` never changed after they are made

Rows by the rule, constants in fact (211): nothing reassigns them and nothing changes what they hold.
should reset: `never`, by machine.

- data/abilities.js: `BLOCKS`
- data/gameSystems.js: `ARMOR_FREE_TIERS` `ARMOR_DEF_REQ_PER_TIER` `GATHER_PLAN_MAX` `DAMAGE_CHANNEL_FLAT` `DAMAGE_CHANNEL_PCT` `T2_UNITS` `T2_BENCH` `T2_BENCH_CANONICAL` `_T2_WPN_FLAT_KEYS` `_dmgDerive` `_critDerive` `_critDmgDerive` `QUALITY_MULTS` `QUALITY_MULTS_LEGACY` `WEAPON_TIER_EXP`
- data/oneFormula.js: `ONE_FORMULA`
- game/arrowEdge.js: `ARROW_EDGE_PX`
- game/blockedAsks.js: `BLOCKED_SOCIAL` `BLOCKED_ROWS` `NOT_BLOCKED`
- game/bowDraw.js: `BOW_FEEL`
- game/bowFeel.js: `BOW_FEEL_KEY`
- game/chat.js: `CHAT_TEXT_MAX` `CHAT_NAME_MAX`
- game/chatMute.js: `MUTE_KEY` `MIGRATED_KEY` `MIGRATE_MAX`
- game/combatHelpers.js: `PROP_HIT_SHARE` `BOW_SPECIAL_QUEUE_MS` `BUILD_LABELS` `BUILD_ICONS` `PEER_DMG_MIN_SPACING_MS` `PEER_DMG_MAX_HOLD_MS` `PEER_DMG_QUEUE_CAP` `MAX_LIVE_POPUPS` `POPUP_NO_STAMP_Y` `HERO_POPUP_CLEAR` `HERO_POPUP_NO_BAND` `OFFLINE_NOTE` `ELSEWHERE_NOTE` `DAZE_NOTE` `FROZEN_NOTE` `STAGGER_NOTE` `PROP_BLADE_H`
- game/dodge.js: `triggerContextualDodge` `resolveDodgeContext` `doStandardDodge` `doLunge` `doRetreatShot`
- game/interactions.js: `POSE_SHIFT_PX`
- game/lifeSkillRewards.js: `LOCKED_TRIES` `LOCKED_END_MS` `LOCKED_TRY` `GATHER_DEATH_HOLD_MS` `COOK_XP`
- game/manualCombat.js: `MANUAL`
- game/pointsBubbles.js: `POINTS_FLY_SKILLS`
- game/projectiles.js: `ARROW_SPEED_PX` `SPECIAL_HIT_R_MULT` `SPECIAL_HIT_R_CAP_PX` `PVP_BODY_R` `LAND_CORE` `LAND_TURN_BOLT` `LAND_TURN_ARROW` `LAND_MAX_MS`
- game/pvpSwing.js: `PVP_SWING`
- game/questFly.js: `FLY_Z` `QUEST_FLY_TARGETS`
- game/tooFar.js: `TOO_FAR_WORD` `TOO_FAR_WORD_DESK` `TOO_FAR_COLOR` `TOO_FAR_GAP_MS` `MAX_KEYS`
- game/townChatter.js: `IDLE_REACH` `IDLE_GAP_MS` `IDLE_TIMER_MIN_MS` `IDLE_TIMER_MAX_MS` `OLD_TIMER_MIN_MS` `OLD_TIMER_SPAN_MS`
- game/visualSystems.js: `PRINT_GAP` `PRINT_MAX` `PEER_PRINT_MAX`
- game/weaponFeel.js: `SWORD_FEEL_KEY`
- game/zoneTransitions.js: `PORTAL_EDGE_INSET` `HUB_EXIT_DEAF_MS` `PLAYER_HS`
- networking/gameEvents.js: `PARTY_INVITE_TTL_MS` `PVP_SRV_HIT_MS` `_FACING8`
- ui/BroTown.jsx: `QUEST_MSG_MS` `QUEST_MSG_LONG_MS` `QUEST_MSG_WELCOME_MS` `MANA_SURGE_TICK_MS` `MANA_SURGE_FPS` `BT_API_BASE` `BLOCK_COSTS_STAMINA` `NODE_REACH_PAD` `IDLE_LOGOUT_MS` `NODE_ART` `NPC_PROX_CLEAR` `NPC_PROX_OPEN` `NPC_TAP_REACH` `NPC_PROX_OPENS` `BroTown`
- ui/panels/AceFlipPanel.jsx: `LS` `FRAMES` `FRAME_H` `FRAME_W` `STEP_MS` `COIN_SCALE` `COIN_W` `COIN_H` `TOSS_SFX` `TOSS_OPTS`
- ui/panels/ClanPanel.jsx: `LS_CARD` `LS_HEADER` `LS_DIVIDER` `LS_PRIMARY` `LS_SECONDARY` `LS_INPUT` `lsChip` `LS_CHIPHIT` `lsIcon` `lsTitleRow`
- ui/panels/DungeonCreatorPanel.jsx: `LS_CARD` `LS_HEADER` `LS_WELL` `LS_ROW` `LS_CHIP` `lsIcon`
- ui/panels/EncyclopediaPanel.jsx: `LS_CARD` `LS_HEADER` `LS_WELL` `LS_DIVIDER` `lsChip` `lsIcon`
- ui/panels/FeedbackPanel.jsx: `LS_CARD` `LS_HEADER` `LS_WELL` `LS_DIVIDER` `lsChip` `lsIcon`
- ui/panels/InspectPlayerPanel.jsx: `PVP_OPEN`
- ui/panels/NameModal.jsx: `_INK_SOURCES` `_CARD_FOCUS`
- ui/panels/PartyHUD.jsx: `LEAVE_ARM_MS` `_btnBase` `PAIR_AT` `PARTY_AT`
- ui/panels/PetHousePanel.jsx: `LS_CARD` `LS_HEADER` `LS_WELL` `LS_DIVIDER` `lsIcon`
- ui/panels/QuestPanel.jsx: `QUEST_CLAIMED_MS`
- ui/panels/SkillsPanel.jsx: `LS_CARD` `LS_HEADER` `LS_WELL` `LS_DIVIDER` `LS_SECTION` `lsIcon` `lsXpBar` `lsSkillRow` `lsEmpty`
- ui/panels/buildings/AlliancePart.jsx: `LS` `LS_MOD` `WELL` `INPUT` `BTN` `SMALL`
- ui/panels/buildings/BankPanel.jsx: `LS` `LS_WRAP` `LS_BODY` `LS_MOD`
- ui/panels/buildings/EnchantPanel.jsx: `LS` `LS_WRAP` `LS_BODY` `LS_DISBTN` `LS_MOD`
- ui/panels/buildings/FarmPanel.jsx: `LS` `LS_WRAP` `LS_BODY` `LS_MOD`
- ui/panels/buildings/GamblePanel.jsx: `LS` `LS_WRAP` `LS_BODY` `LS_MOD` `LS_DIV`
- ui/panels/buildings/GemWorksPanel.jsx: `LS` `LS_WRAP` `TABS_BAR` `TABS` `TABS_CRACK`
- ui/panels/buildings/GemcutPanel.jsx: `LS` `LS_WRAP` `LS_BODY` `LS_MOD`
- ui/panels/buildings/LandOfficePanel.jsx: `LS` `LS_WRAP` `BTN`
- ui/panels/buildings/VendorPanel.jsx: `LS` `LS_WRAP` `LS_BODY` `LS_MOD`
- ui/panels/buildings/WheelHallPanel.jsx: `LS` `LS_WRAP` `LS_BODY` `LS_MOD`
- ui/panels/controlSkin.jsx: `WEAPON_ART`
- ui/panels/questArt.jsx: `h`

## Suggested to reset where nothing writes it today

Rows whose suggestion names an edge at which the code does not write them today (a `death` suggestion is
met by a write at a zone change, since a respawn changes the zone). A list to look at, not a list of
faults: a timestamp that runs out by itself needs no reset, and some are cleared by a road the machine
does not call an edge (a dungeon's end, a window closing).

| name | system or file | suggested | written at (today) |
|---|---|---|---|
| `S._accState` | game/accuracy.js | rejoin | - |
| `S._achv` | game/achievements.js | rejoin | - |
| `S._arenaInvolved` | game/arenaDoor.js | rejoin | - |
| `S._arenaMatch` | game/arenaDoor.js | rejoin | - |
| `S._arenaTournamentId` | game/arenaDoor.js | rejoin | - |
| `S._bank` | game/bank.js | rejoin | - |
| `S._bankPending` | game/bank.js | rejoin | - |
| `S._bf` | game/bowFeel.js | zone | - |
| `S._serverMuteNames` | game/chatMute.js | rejoin | - |
| `S._serverMutes` | game/chatMute.js | rejoin | - |
| `S._climb` | game/climbActions.js | zone | - |
| `S._climbDrop` | game/climbActions.js | zone | - |
| `S._nearChest` | game/climbActions.js | zone | - |
| `S._riseChestAsk` | game/climbActions.js | rejoin | - |
| `S._riseCross` | game/climbActions.js | zone | - |
| `S._arrowSnaps` | game/combatHelpers.js | zone | - |
| `S._dmgFromMonster` | game/combatHelpers.js | zone | - |
| `S._peerDmgLastRel` | game/combatHelpers.js | zone | - |
| `S._peerDmgQueue` | game/combatHelpers.js | zone | - |
| `S._propMarks` | game/combatHelpers.js | zone | - |
| `S.groundSplatter` | game/combatHelpers.js | zone | - |
| `S._dailyRewards` | game/dailyRewards.js | rejoin | - |
| `S._dodgeRoll` | game/dodge.js | zone | - |
| `S._dlCredits` | game/dropLines.js | zone | - |
| `S._wheelDungeonOpening` | game/dungeonArt.js | zone | - |
| `S._dungeonClear` | game/dungeonClear.js | zone | - |
| `S._dungeonComplete` | game/dungeonDoor.js | zone+rejoin | zone, death |
| `S._inCustomDungeon` | game/dungeonDoor.js | zone+rejoin | zone, death |
| `S._inDungeon` | game/dungeonDoor.js | zone+rejoin | zone, death |
| `S._customDungeonConfig` | game/dungeonWaves.js | zone+rejoin | zone, death |
| `S._burnUntil` | game/elemHits.js | zone | - |
| `S._chillUntil` | game/elemHits.js | zone | - |
| `S._dazeUntil` | game/elemHits.js | zone | - |
| `S._fractureStacks` | game/elemHits.js | zone | - |
| `S._fractureUntil` | game/elemHits.js | zone | - |
| `S._frozenUntil` | game/elemHits.js | zone | - |
| `S._gust` | game/elemHits.js | zone | - |
| `S._poisonUntil` | game/elemHits.js | zone | - |
| `S._shockFrom` | game/elemHits.js | zone | - |
| `S._shockUntil` | game/elemHits.js | zone | - |
| `S._slowUntil` | game/elemHits.js | zone | - |
| `S._soakUntil` | game/elemHits.js | zone | - |
| `S._stuckUntil` | game/elemHits.js | zone | - |
| `S._thornUntil` | game/elemHits.js | zone | - |
| `S._wobbleFrom` | game/elemHits.js | zone | - |
| `S._wobbleUntil` | game/elemHits.js | zone | - |
| `S._nearBed` | game/farmWalk.js | zone | - |
| `S._fishBoard` | game/fishWeigh.js | rejoin | - |
| `S._shieldCdUntil` | game/guardBreak.js | death | - |
| `S._shieldUp` | game/guardDoor.js | death | - |
| `S._extraction` | game/harvestDoor.js | zone | - |
| `S._shotEnds` | game/hitSounds.js | zone | - |
| `S._jump` | game/jump.js | zone | - |
| `S._jumpOver` | game/jump.js | zone | - |
| `S._killXpWait` | game/killXp.js | zone | - |
| `S._codex` | game/monsterCodex.js | rejoin | - |
| `S._cursedUntil` | game/monsterCombat.js | death | - |
| `S._playerStunUntil` | game/monsterCombat.js | death | - |
| `S._nmlAsked` | game/nmlAsk.js | zone | - |
| `S._nmlLevel` | game/noMansLand.js | zone | - |
| `S._nmlLocks` | game/noMansLand.js | rejoin | - |
| `S._nmlSelf` | game/noMansLand.js | rejoin | - |
| `S._iceAttack` | game/playerActions.js | zone | - |
| `S._shieldStamina` | game/playerActions.js | death | - |
| `S._specialAttack` | game/playerActions.js | zone | - |
| `S.shieldActive` | game/playerActions.js | death | - |
| `S._pointsResetAskedAt` | game/pointsReset.js | rejoin | - |
| `S._pose` | game/poseDoor.js | zone+rejoin | rejoin |
| `S._shotImpacts` | game/projectiles.js | zone | - |
| `S.dmgNumbers` | game/projectiles.js | zone | - |
| `S._raceLil` | game/race.js | zone+rejoin | - |
| `S._race` | game/raceDoor.js | zone+rejoin | - |
| `S.campfires` | game/renderFrame.js | zone | - |
| `S.projectiles` | game/renderFrame.js | zone | - |
| `S._restAsked` | game/rest.js | rejoin | - |
| `S._ride` | game/ride.js | zone+rejoin | - |
| `S._shieldAutoReleased` | game/shieldToggle.js | death | - |
| `S._sparkArcs` | game/shockSpark.js | zone | - |
| `S._pvpSkullType` | game/skullDoor.js | rejoin | - |
| `S._pvpSkullUntil` | game/skullDoor.js | rejoin | - |
| `S._sootQueue` | game/slimeBlast.js | zone | - |
| `S._smithing` | game/smithing.js | zone | - |
| `S._spar` | game/spar.js | zone+rejoin | - |
| `S._nmlFoes` | game/sparTargets.js | zone | - |
| `S._sprint` | game/sprint.js | zone | - |
| `S._stf` | game/staffFeel.js | death | - |
| `S._sf` | game/swordFeel.js | death | - |
| `S._engaged` | game/targeting.js | zone | - |
| `S._engagedGapAt` | game/targeting.js | zone | - |
| `S._engagedId` | game/targeting.js | zone | - |
| `S._t2Leave` | game/tradeSlot.js | rejoin | - |
| `S._petBook` | game/trapping.js | rejoin | - |
| `S._trap` | game/trapping.js | zone+rejoin | zone |
| `S._trapTries` | game/trapping.js | zone+rejoin | - |
| `S._peerPrintLast` | game/visualSystems.js | zone | - |
| `S._printLast` | game/visualSystems.js | zone | - |
| `S.footprints` | game/visualSystems.js | zone | - |
| `S.peerFootprints` | game/visualSystems.js | zone | - |
| `S._feelFx` | game/weaponFeel.js | zone | - |
| `S._dungeonBack` | game/wheelDungeons.js | zone+rejoin | zone, death |
| `S._wheelSwim` | game/wheelSwim.js | zone | - |
| `S._diveAir` | game/zoneMechanics.js | zone | - |
| `S._diveStarted` | game/zoneMechanics.js | zone | - |
| `S._echoActive` | game/zoneMechanics.js | zone | - |
| `S._swimming` | game/zoneMechanics.js | zone | - |
| `S._tideLevel` | game/zoneMechanics.js | zone | - |
| `S._wheelTripVeil` | game/zoneTransitions.js | zone | - |
| `S._zoneLoading` | game/zoneTransitions.js | zone | - |
| `S._activeClanWar` | networking/gameEvents.js | rejoin | - |
| `S._arenaStakeBoard` | networking/gameEvents.js | rejoin | - |
| `S._fireTrail` | networking/gameEvents.js | zone | - |
| `S._impactRings` | networking/gameEvents.js | zone | - |
| `S._jackpotPool` | networking/gameEvents.js | rejoin | - |
| `S._jackpotTickets` | networking/gameEvents.js | rejoin | - |
| `S._serverDungeon` | networking/gameEvents.js | zone+rejoin | zone, death |
| `S._staggerUntil` | networking/gameEvents.js | zone | - |
| `S._stunEnd` | networking/gameEvents.js | death | - |
| `S._telegraphZones` | networking/gameEvents.js | zone | - |
| `S._threatMarks` | networking/gameEvents.js | rejoin | - |
| `S._hpBuff` | networking/wsClient.js | rejoin | - |
| `S._manaBuff` | networking/wsClient.js | rejoin | - |
| `S._manaFlat` | networking/wsClient.js | rejoin | - |
| `S._regenBuff` | networking/wsClient.js | rejoin | - |
| `S._resistBuff` | networking/wsClient.js | rejoin | - |
| `S._spdBuff` | networking/wsClient.js | rejoin | - |
| `S._xpBuff` | networking/wsClient.js | rejoin | - |
| `S._xpBuffMul` | networking/wsClient.js | rejoin | - |
| `S._stormZaps` | rendering/stormSparksFx.js | zone | - |
| `S._bowGripX` | rendering/systems/effectsRenderer.js | zone | - |
| `S._bowGripY` | rendering/systems/effectsRenderer.js | zone | - |
| `S._catchFlights` | rendering/systems/effectsRenderer.js | zone | - |
| `S._dazeGritAt` | rendering/systems/effectsRenderer.js | death | - |
| `S._dodgeTrail` | rendering/systems/effectsRenderer.js | zone | - |
| `S._dustPuffs` | rendering/systems/effectsRenderer.js | zone | - |
| `S._farmHands` | rendering/systems/effectsRenderer.js | zone | - |
| `S._frozenChipAt` | rendering/systems/effectsRenderer.js | death | - |
| `S._gustDustAt` | rendering/systems/effectsRenderer.js | death | - |
| `S._particles` | rendering/systems/effectsRenderer.js | zone | - |
| `S._whirlCatch` | rendering/systems/effectsRenderer.js | zone | - |
| `S._respawnInvuln` | rendering/systems/entityRenderer.js | death | - |
| `S._staffTipAt` | rendering/systems/entityRenderer.js | zone | - |
| `S._staffTipX` | rendering/systems/entityRenderer.js | zone | - |
| `S._staffTipY` | rendering/systems/entityRenderer.js | zone | - |
| `S._waterBlows` | rendering/waterAttackFx.js | zone | - |
| `S._bloodBursts` | rendering/worldFx.js | zone | - |
| `S._aimAngle` | ui/BroTown.jsx | zone | - |
| `S._aimSrc` | ui/BroTown.jsx | zone | - |
| `S._aiming` | ui/BroTown.jsx | zone | - |
| `S._atkPending` | ui/BroTown.jsx | zone | - |
| `S._bleedUntil` | ui/BroTown.jsx | death | - |
| `S._deskPressLock` | ui/BroTown.jsx | zone | - |
| `S._dmgBuff` | ui/BroTown.jsx | rejoin | - |
| `S._dmgBuffMul` | ui/BroTown.jsx | rejoin | - |
| `S._farmArtHold` | ui/BroTown.jsx | zone | - |
| `S._kaConfirmed` | ui/BroTown.jsx | rejoin | - |
| `S._lastBroadcastBa` | ui/BroTown.jsx | rejoin | - |
| `S._lastBroadcastBlocking` | ui/BroTown.jsx | rejoin | - |
| `S._lastBroadcastDead` | ui/BroTown.jsx | rejoin | - |
| `S._lastBroadcastEx` | ui/BroTown.jsx | rejoin | - |
| `S._lastBroadcastFacing` | ui/BroTown.jsx | rejoin | - |
| `S._lastBroadcastGear` | ui/BroTown.jsx | rejoin | - |
| `S._lastBroadcastX` | ui/BroTown.jsx | rejoin | - |
| `S._lastBroadcastY` | ui/BroTown.jsx | rejoin | - |
| `S._lastBroadcastZone` | ui/BroTown.jsx | rejoin | - |
| `S._lastGatherNodeId` | ui/BroTown.jsx | zone | - |
| `S._lastStatsUpdateSig` | ui/BroTown.jsx | rejoin | - |
| `S._mouseWorldX` | ui/BroTown.jsx | zone | - |
| `S._mouseWorldY` | ui/BroTown.jsx | zone | - |
| `S._nearHouse` | ui/BroTown.jsx | zone | - |
| `S._nearNode` | ui/BroTown.jsx | zone | - |
| `S._nearNpc` | ui/BroTown.jsx | zone | - |
| `S._nearPetHouse` | ui/BroTown.jsx | zone | - |
| `S._nearWheelBuilding` | ui/BroTown.jsx | zone | - |
| `S._nearWheelDoor` | ui/BroTown.jsx | zone | - |
| `S._nearWorkshop` | ui/BroTown.jsx | zone | - |
| `S._netHold` | ui/BroTown.jsx | rejoin | - |
| `S._npcProxLatch` | ui/BroTown.jsx | zone | - |
| `S._petFetch` | ui/BroTown.jsx | zone | - |
| `S._petX` | ui/BroTown.jsx | zone | - |
| `S._petY` | ui/BroTown.jsx | zone | - |
| `S._playerCount` | ui/BroTown.jsx | rejoin | - |
| `S._proxNode` | ui/BroTown.jsx | zone | - |
| `S._shieldAngle` | ui/BroTown.jsx | death | - |
| `S._shieldKb` | ui/BroTown.jsx | death | - |
| `S._shieldMouse` | ui/BroTown.jsx | death | - |
| `S._sled` | ui/BroTown.jsx | zone | - |
| `S._sleeping` | ui/BroTown.jsx | zone | - |
| `S._slideVx` | ui/BroTown.jsx | zone | - |
| `S._slideVy` | ui/BroTown.jsx | zone | - |
| `S._snowballs` | ui/BroTown.jsx | zone | - |
| `S._snowmen` | ui/BroTown.jsx | zone | - |
| `S._spdBuffMul` | ui/BroTown.jsx | rejoin | - |
| `S._torch` | ui/BroTown.jsx | zone | - |
| `S._townArtHold` | ui/BroTown.jsx | zone | - |
| `S._wellRestedUntil` | ui/BroTown.jsx | death | - |
| `S.autoAttack` | ui/BroTown.jsx | zone | - |
| `S.collectibles` | ui/BroTown.jsx | zone | - |
| `S.destroyedTrees` | ui/BroTown.jsx | zone | - |
| `S.fishTimer` | ui/BroTown.jsx | zone | - |
| `S.nearBuilding` | ui/BroTown.jsx | zone | - |
| `S.shieldEnd` | ui/BroTown.jsx | death | - |
| `S.trail` | ui/BroTown.jsx | zone | - |
| `S._teachNode` | ui/deskTeach.js | zone | - |
| `S._pendingClanInvite` | ui/panels/ClanInviteCard.jsx | rejoin | - |
| `S._clanData` | ui/panels/ClanPanel.jsx | rejoin | - |
| `S._customDungeonTerrain` | ui/panels/DungeonCreatorPanel.jsx | zone | - |
| `S._preDungeonMap` | ui/panels/DungeonCreatorPanel.jsx | zone | - |
| `S._preDungeonMonsters` | ui/panels/DungeonCreatorPanel.jsx | zone | - |
| `S._preDungeonNodes` | ui/panels/DungeonCreatorPanel.jsx | zone | - |
| `_milestonesRetired` | data/prog3.js:593 | rejoin | - |
| `_blockerHook` | data/worldProps.js:851 | zone | - |
| `_held` | game/buildingRooms.js:43 | zone | - |
| `_kept` | game/chatMute.js:159 | rejoin | - |
| `_state` | game/dailyRewards.js:27 | rejoin | - |
| `_live` | game/dungeonArt.js:56 | zone | - |
| `st` | game/fishWeigh.js:17 | rejoin | - |
| `_st` | game/loginSpinWheel.js:66 | rejoin | - |
| `_ask` | game/nmlAsk.js:141 | zone | - |
| `_note` | game/noMansLand.js:195 | zone | - |
| `_pending` | game/questHandIn.js:26 | rejoin | - |
| `_then` | game/revealBag.js:78 | rejoin | - |
| `_pending` | game/shardCrack.js:35 | rejoin | - |
| `_pending` | game/shieldGem.js:44 | rejoin | - |
| `_pending` | game/weaponGem.js:34 | rejoin | - |
| `_dmg` | game/wheelBreak.js:52 | zone | - |
| `_broken` | game/wheelBreak.js:53 | zone | - |
| `_events` | game/wheelBreak.js:54 | zone | - |
| `_src` | game/wheelBreak.js:55 | zone | - |
| `_m` | game/wheelMusic.js:75 | zone | - |
| `_built` | game/wheelSize.js:51 | zone | - |
| `_w` | game/wheelTrial.js:49 | zone | - |
| `_initP` | game/wheelTrial.js:50 | zone | - |
| `_info` | game/wheelTrial.js:51 | zone | - |
| `_grid` | game/wheelTrial.js:52 | zone | - |
| `_blocks` | game/wheelTrial.js:56 | zone | - |
| `_rowsMade` | game/wheelTrial.js:57 | zone | - |
| `_overview` | game/wheelTrial.js:58 | zone | - |
| `_overviewLands` | game/wheelTrial.js:59 | zone | - |
| `_pending` | game/wheelTrial.js:61 | zone | - |
| `_warm` | game/wheelTrial.js:62 | zone | - |
| `_filling` | game/wheelTrial.js:63 | zone | - |
| `_here` | game/wheelTrial.js:64 | zone | - |
| `_hereAsked` | game/wheelTrial.js:65 | zone | - |
| `_under` | game/wheelTrial.js:72 | zone | - |
| `_failP` | game/wheelTrial.js:305 | zone | - |
| `_retryAt` | game/wheelTrial.js:305 | zone | - |
| `_retryWait` | game/wheelTrial.js:305 | zone | - |
| `_local` | game/wheelTrial.js:749 | zone | - |
| `_ready` | game/worldTrial.js:123 | zone | - |
| `_lastSurface` | game/worldTrial.js:424 | zone | - |
| `_pending` | networking/broWallet.js:55 | rejoin | - |
| `_state` | networking/serverReady.js:62 | rejoin | - |
| `_veil` | networking/serverReady.js:135 | rejoin | - |
| `_veilTimer` | networking/serverReady.js:136 | rejoin | - |
| `_live` | rendering/arenaWorld.js:64 | zone | - |
| `_liveFires` | rendering/buildingFire.js:719 | zone | - |
| `_tex` | rendering/farmWorld.js:73 | zone | - |
| `_sheets` | rendering/farmWorld.js:74 | zone | - |
| `_loadP` | rendering/farmWorld.js:75 | zone | - |
| `_ready` | rendering/farmWorld.js:76 | zone | - |
| `_live` | rendering/farmWorld.js:212 | zone | - |
| `walkSheets` | rendering/fireGoblinSprites.js:98 | zone | - |
| `attackSheets` | rendering/fireGoblinSprites.js:99 | zone | - |
| `hitSheets` | rendering/fireGoblinSprites.js:100 | zone | - |
| `deathFrames` | rendering/fireGoblinSprites.js:101 | zone | - |
| `remnantsTex` | rendering/fireGoblinSprites.js:102 | zone | - |
| `fireballTex` | rendering/fireGoblinSprites.js:103 | zone | - |
| `loadPromise` | rendering/fireGoblinSprites.js:104 | zone | - |
| `_frames` | rendering/footprintSprites.js:60 | zone | - |
| `_figs` | rendering/formShade.js:157 | zone | - |
| `_live` | rendering/grottoFx.js:115 | zone | - |
| `_swayers` | rendering/grottoFx.js:488 | zone | - |
| `_boxes` | rendering/hairClip.js:63 | zone | - |
| `_propChips` | rendering/hitMaterialFx.js:515 | zone | - |
| `_tex` | rendering/landAuras.js:125 | zone | - |
| `_live` | rendering/monsterDeathZonesFx.js:102 | zone | - |
| `_cache` | rendering/monsterRecolor.js:86 | zone | - |
| `_variantLoadKicked` | rendering/monsterVariantSprites.js:249 | zone | - |
| `_kicksOn` | rendering/monsterVariantSprites.js:254 | zone | - |
| `walkSheets` | rendering/mummySprites.js:51 | zone | - |
| `transformFrames` | rendering/mummySprites.js:52 | zone | - |
| `loadPromise` | rendering/mummySprites.js:53 | zone | - |
| `_tex` | rendering/npcSprites.js:42 | zone | - |
| `_walk` | rendering/npcSprites.js:131 | zone | - |
| `_wheelWalk` | rendering/npcSprites.js:134 | zone | - |
| `_propAnim` | rendering/npcSprites.js:167 | zone | - |
| `_town` | rendering/npcSprites.js:266 | zone | - |
| `_townReady` | rendering/npcSprites.js:267 | zone | - |
| `_townUnload` | rendering/npcSprites.js:268 | zone | - |
| `_townKeys` | rendering/npcSprites.js:269 | zone | - |
| `_townCrops` | rendering/npcSprites.js:270 | zone | - |
| `_townAnimIds` | rendering/npcSprites.js:271 | zone | - |
| `_wheelTex` | rendering/npcSprites.js:422 | zone | - |
| `_wheelArt` | rendering/npcSprites.js:423 | zone | - |
| `_live` | rendering/picsNumbers.js:53 | zone | - |
| `_rows` | rendering/picsNumbers.js:56 | zone | - |
| `walkFrames` | rendering/rockGolemSprites.js:48 | zone | - |
| `deathFrames` | rendering/rockGolemSprites.js:49 | zone | - |
| `loadPromise` | rendering/rockGolemSprites.js:50 | zone | - |
| `walkFrames` | rendering/rotcapSprites.js:47 | zone | - |
| `deathFrames` | rendering/rotcapSprites.js:48 | zone | - |
| `loadPromise` | rendering/rotcapSprites.js:49 | zone | - |
| `runSheets` | rendering/skeletonSprites.js:36 | zone | - |
| `deathFrames` | rendering/skeletonSprites.js:37 | zone | - |
| `remnantsTex` | rendering/skeletonSprites.js:38 | zone | - |
| `loadPromise` | rendering/skeletonSprites.js:39 | zone | - |
| `SHEETS` | rendering/snowmanSprites.js:43 | zone | - |
| `ATTACK_SHEETS` | rendering/snowmanSprites.js:50 | zone | - |
| `remnantsTex` | rendering/snowmanSprites.js:54 | zone | - |
| `hitFrames` | rendering/snowmanSprites.js:57 | zone | - |
| `deathFrames` | rendering/snowmanSprites.js:62 | zone | - |
| `loadPromise` | rendering/snowmanSprites.js:63 | zone | - |
| `snowballTex` | rendering/snowmanSprites.js:101 | zone | - |
| `PHASE_SHEETS` | rendering/snowmanSprites.js:139 | zone | - |
| `viewFrames` | rendering/stormEyeSprites.js:44 | zone | - |
| `deathFrames` | rendering/stormEyeSprites.js:45 | zone | - |
| `loadPromise` | rendering/stormEyeSprites.js:46 | zone | - |
| `_wanted` | rendering/stormSparksFx.js:98 | zone | - |
| `SNOWBALL_BURST` | rendering/systems/effectsRenderer.js:1490 | zone | - |
| `_snowballBurstLoad` | rendering/systems/effectsRenderer.js:1497 | zone | - |
| `_npcDrawn` | rendering/systems/entityRenderer.js:385 | zone | - |
| `_lastPeerWeaponSprite` | rendering/systems/entityRenderer.js:1610 | zone | - |
| `_peerQueue` | rendering/systems/entityRenderer.js:3202 | zone | - |
| `_wanted` | rendering/waterAttackFx.js:111 | zone | - |
| `idleSheets` | rendering/waterFrogSprites.js:73 | zone | - |
| `hopSheets` | rendering/waterFrogSprites.js:74 | zone | - |
| `attackSheets` | rendering/waterFrogSprites.js:75 | zone | - |
| `deathFrames` | rendering/waterFrogSprites.js:76 | zone | - |
| `loadPromise` | rendering/waterFrogSprites.js:77 | zone | - |
| `_canvas` | rendering/wheelBuildingIcons.js:36 | zone | - |
| `_grey` | rendering/wheelBuildingIcons.js:37 | zone | - |
| `_tex` | rendering/wheelBuildingIcons.js:38 | zone | - |
| `_loading` | rendering/wheelBuildingIcons.js:39 | zone | - |
| `_live` | rendering/wheelBuildingIcons.js:40 | zone | - |
| `_pics` | rendering/wheelDoors.js:93 | zone | - |
| `_liveGround` | rendering/wheelGround.js:106 | zone | - |
| `_flagCuts` | rendering/wheelLife.js:74 | zone | - |
| `_flags` | rendering/wheelLife.js:75 | zone | - |
| `_tex` | rendering/wheelLife.js:131 | zone | - |
| `_zone` | rendering/wheelMonsterArt.js:104 | zone | - |
| `_waitSince` | rendering/wheelMonsterArt.js:108 | zone | - |
| `_looks` | rendering/wheelMonsterArt.js:110 | zone | - |
| `_idx` | rendering/wheelObjects.js:114 | zone | - |
| `_pw` | rendering/wheelObjects.js:275 | zone | - |
| `_pwWait` | rendering/wheelObjects.js:276 | zone | - |
| `_pages` | rendering/wheelObjects.js:448 | zone | - |
| `_live` | rendering/wheelObjects.js:971 | zone | - |
| `_bottoms` | rendering/wheelObjects.js:1013 | zone | - |
| `_puff` | rendering/wheelShatter.js:60 | zone | - |
| `_icons` | rendering/wheelSignposts.js:56 | zone | - |
| `_iconsLoading` | rendering/wheelSignposts.js:57 | zone | - |
| `_live` | rendering/wheelSignposts.js:94 | zone | - |
| `_found` | rendering/wheelSignposts.js:117 | zone | - |
| `_live` | rendering/wheelWater.js:651 | zone | - |
| `_held` | rendering/zoneBannerPreload.js:62 | zone | - |
| `_inflight` | rendering/zoneBannerPreload.js:63 | zone | - |
| `_want` | rendering/zoneBannerPreload.js:85 | zone | - |
| `_bundles` | rendering/zoneTextures.js:63 | zone | - |
| `_crops` | rendering/zoneTextures.js:66 | zone | - |
| `nextAt` | ui/LingerScreen.js:21 | rejoin | - |
| `el` | ui/RoomFullScreen.js:35 | rejoin | - |
| `timer` | ui/RoomFullScreen.js:36 | rejoin | - |
| `nextAt` | ui/RoomFullScreen.js:37 | rejoin | - |
| `attempts` | ui/RoomFullScreen.js:38 | rejoin | - |
| `_edgeEl` | ui/deskTeach.js:37 | zone | - |
| `_keyEl` | ui/deskTeach.js:37 | zone | - |
| `_labelEl` | ui/deskTeach.js:37 | zone | - |
| `_rings` | ui/deskTeach.js:38 | zone | - |
| `_armed` | ui/deskTeach.js:39 | zone | - |
| `_nextEnc` | ui/deskTeach.js:40 | zone | - |
| `state` | ui/mobile/blockRingBus.js:15 | death | - |
| `blockRingBus` | ui/mobile/blockRingBus.js:30 | death | - |
| `capeStatusBus` | ui/mobile/capeStatusBus.js:26 | rejoin | - |
| `_lastLand` | ui/mobile/placeName.js:18 | zone | - |
| `doc` | ui/mobile/sheet/friendsSync.js:25 | rejoin | - |
| `_playing` | ui/zoneBannerOverlay.js:77 | zone | - |
| `_lastZone` | ui/zoneBannerOverlay.js:336 | zone | - |
| `_wl` | ui/zoneBannerOverlay.js:413 | zone | - |

## What the machine cannot follow

- **The state handed whole to something it cannot resolve** (115 places). Most are a renderer's
  `x.update(S, ...)`, and the method on the other side takes it as a parameter spelt `S`, so the name rule
  still reads it. By kind:
  - a call not followed: 103 (39: rendering/pixiRenderer.js, rendering/systems/effectsRenderer.js, debug/DebugOverlay.jsx, game/manualCombat.js, +35)
  - put in an object: 10 (3: ui/panels/buildings/SmithyPanel.jsx, ui/BroTown.jsx, ui/panels/buildings/WoodworkPanel.jsx)
  - put in an array: 1 (ui/panels/TradeWindowPanel.jsx)
  - spread: 1 (debug/blankSecrets.js)
- **`S[key]` with a key made at run time** (13 places, 3 of them a write): debug/DebugOverlay.jsx:147, debug/blankSecrets.js:68, debug/debugBus.js:163, debug/debugBus.js:174, debug/debugBus.js:175, game/veilDoor.js:65, game/windowDoor.js:50, ui/ElemStatusChips.jsx:52, ui/ElemStatusChips.jsx:53, ui/ElemStatusChips.jsx:54, ui/panels/SocialPanel.jsx:140, ui/panels/SocialPanel.jsx:249, ui/panels/SocialPanel.jsx:306.
- **The whole state replaced or merged with keys not written out** (1): ui/mobile/ElementBurstButton.jsx:143.
- **A write inside a field after its object went somewhere unfollowed**: an object put in a list, kept on
  another object, or handed to a method of a class the machine cannot name (`this._fx.update(m)`).
- **Anything outside `src/`**: the QA harness reads and writes `window._gameState` from `tools/qa/`; a field
  marked `no-read (tests)` is one it names.
- **State that is not a row by the rule**: values kept on `window.*`, in React `useState`/`useRef`, on class
  instances and on the things inside a field (a monster's own `_spawnFxAt`: `game/monsterCarry.js` keeps
  that list).

## The counts

The plan's part 2 quoted a reviewer's numbers. These replace them; each says how it was counted.

| what | the plan said | counted | how |
|---|---|---|---|
| fields of `S` | about 610 | **675** | distinct top-level names touched through the state or an alias of it |
| ... born in the first object | "most created on the fly" | 59 | keys of `useRef({...})` in `ui/BroTown.jsx`; the other 616 are made on the fly or never set |
| ... written from two or more files | 146 | **158** | set or changed inside, rooted at the state; 145 counting sets alone, 173 counting writes through a name for the inside too |
| ... that nothing under `src/` reads | not counted | 84 | no read but its own writes; 37 of them are named under `tools/` or `server/test/` |
| ... that nothing sets | not counted | 33 | read, or changed inside, and never made |
| ... marked a phase | not counted | 8 | two or more words set or compared (or one, with a phase's name); 53 more are flags, only ever set to true or false |
| writes to `S` from `src/rendering/` | 89 | **113** | places: 91 sets and 22 changes inside, over 73 fields; 602 more through a name for the inside |
| top-of-file variables that hold state | about 850 | **1880** | 1222 `let`/`var` (211 of them never changed) and 658 changed `const` containers; 1669 when the never-changed are left out |
| ... written from two or more files | not counted | 10 | through an import |
| ... marked a phase | not counted | 4 | as for a field; 144 more are flags |

Variables by folder: data 86, debug 61, game 400, lib 0, networking 18, rendering 862, ui 453, the top of `src/` 0.

Should reset (suggested, not confirmed):

| suggestion | fields | variables |
|---|---|---|
| never | 365 | 1288 (211 of them by machine: never changed) |
| zone | 171 | 154 |
| death | 23 | 2 |
| rejoin | 69 | 50 |
| zone+rejoin | 19 | 0 |
| ? | 28 | 386 |

Rows not yet read (`?`): 414. Suggestions whose row is gone: 7. Suggested to reset where nothing writes it today: 378.

Edges read off the code: 11 blocks call `changeZone()`, 1 set `S._dying = true`, 1 `case 'state_sync'`. The flow settled in 16 rounds over 2 passes.

**Totals: 675 fields and 1880 top-of-file variables, 2555 rows, from 1403 files.**

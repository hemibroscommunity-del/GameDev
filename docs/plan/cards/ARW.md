# Card ARW: the bow needs arrows (the owner's request, 2026-12-08)

**The ask, the owner's own words (about 12:00 UTC 2026-12-08, to the orchestrator):** *"Make it so bow now requires arrows. Each wood log can be carved into 100 arrows (all 100 at once). Maybe reuse firemaking or cooking animation but log cuts showing. Quest from mayor bro awards 100 arrows now too"*.

**Purpose:** a bow shot costs one arrow; with none the bow does not shoot. A log in the bag becomes 100 arrows in one go, with a short carving animation. Mayor Bro's first quest (the one that hands you the Pine Bow) also hands you 100 arrows.

**Tags:** 7200 to 7219 (a new block: PR 1 writes it into `tools/dev/tag-blocks.json` and moves `nextBlock` to 7220), one a PR, in order. **Model and effort:** the strong model, high effort (the bag, the worker, combat). Phone runs past three go to helpers on the cheapest model.
**Read first:** `CLAUDE.md`; `docs/plan/finish.md` parts 5 and 6; `docs/ARCHITECTURE-HANDOFF.md` (rules 2, 3, 5, 7, 10); `docs/TRAPS.md` (grep `bag`, `bow`, `relay`); `docs/WIRE-PROTOCOL.md`.
**Not yours:** the attack buttons' feel and the ranged stick (`src/game/rangedStick.js`, `freeAttack.js`, `tapJump.js`, `src/state/input.js`): the session "Old look and open PRs" holds them on 2026-12-08. If PR 2 needs one, merge `main` after that session's PR lands. The Bro tab's middle card (`OneBroCard.jsx`, `StatBadges.jsx`): the orchestrator's own PR (tag 7113) changes it the same day.

## What the code is today (the orchestrator's lane, 2026-12-08)

- A bow shot is two messages: the `player_projectile` relay (`server/src/index.js` about :6233; `_bowShotSeen` in `server/src/bowshot.js` :185 counts the arrow; staff and special shots skipped at :186), then the `monster_damage` claim, dropped by `_bowShotDrop` (combat.js about :1385) when no counted arrow covers it. The worker never draws player arrows; the phone does (`S.arrows`, `src/game/projectiles.js relayShot` :1052).
- Logs are the bag keys `wood_pine_log`, `wood_softwood`, `wood_hardwood`, `wood_cedar_wood`, `wood_maple_wood` (`gathering.js` :586/601, `trapping.js TRAPPING.LOGS`). The closest precedent for "a log into N things" is `make_traps` (`trapping.js` :265: `bagTake(..., 'trap_logs')`, `bagGive(..., 'trap_made')`, reply `make_traps_result`).
- Firemaking: the item card's "Light fire" (`itemActions.js` :60) puts `S._firemaking` on the page (BroTown.jsx about :9847) and sends `firemaking_request`; `effectsRenderer.js _updateFiremaking` (:13318) plays `firemaking-strip.webp`, whose log band is repainted in the wood's bark (`_fireLogToBark` :495); the crouched `'fire'` stand-in pose is baked by `standIns.js` (`_standInTriggers` :4291 once any `wood_*` is in the bag).
- Mayor Bro's first quest `tut_1` (`server/src/data.js` about :870) pays `item: [Pine Bow, Pine Staff]`; an `{kind:'inv', key, n}` item goes through `_grantQuestItem` to `bagGive(..., 'quest_item')`. The client mirror `QUEST_CHAINS` (`src/data/gameSystems.js` about :6712) shows the `gives` icons (mirror-audit §5b).
- No `arrows`, `ammo` or quiver key exists anywhere.

## The readings chosen (so nobody guesses)

1. **The item** is the bag key `arrows` (NEVER `wood_...`: the firemaking gate, `isLog`, the shop's `wood_` price and the fire stand-in all read any `wood_` key as a log). Its name "Arrows" (`ITEM_NAMES`), its icon an arrow picture the game already has if one exists; else ONE new icon, 256 colours, through `public/tools/style/process.js`. It stacks like any bag key; no cap of its own (the owner: no play caps). At the shop 100 arrows never sell for more than the log they came from (`SHOP.BASE` `wood_` is 24 a log): a token price, or not sellable at all.
2. **Carving**: ONE log of any tier becomes 100 arrows, all at once. From the log's item card, a "Carve arrows" button beside "Light fire", anywhere (as fire). No skill level, no XP (not asked). New message `carve_arrows { log }` (a `wood_` key, its form held by the wire door), handler in a new `server/src/arrows.js`: `bagTake(log, 1, 'arrow_logs')` and `bagGive('arrows', 100, 'arrow_made')` in ONE synchronous run (handoff rules 5 and 7), then the reply `arrows_carved { log, n: 100, arrows }` (the new total); a refusal `carve_refused { why }` (no such log, the switch off). Paced save (`_saveRpgPaced`), the value saved before the message (rule 10).
3. **The animation**: the firemaking crouch (the `'fire'` stand-in pose and the strip's log in its bark colour) WITHOUT the flames, with pale wood shavings flicking off the log for about 1.2 s, then "+100" arrows flying to the bag (the bag's own fly). Drawn by the effects renderer from shapes (a Graphics, no new sheet), so nothing new loads; if a sheet is needed after all, it loads behind the loading screen (preloading law). Other players seeing you carve: the `ex` code `'carve'` IF it is a few lines in `_updateRemoteExtraction`; otherwise a line in the notes for later.
4. **Spending**: every arrow that leaves the bow costs one, taken where the worker counts it (`_bowShotSeen`), through `bagTake('arrows', 1, 'bow_shot')`. A special that fires several arrows costs one each (find how a volley relays; today `isSpecial` is skipped by the counter). A paid retreat's arrow costs one too. Shots at players (duels, No man's land) are the same relay and cost the same; if a player hit does not pass `_bowShotDrop`'s gate today, give it the same "no arrow, no hit" check. The staff, the sword and sparring clones (`spar.js`) never use arrows.
5. **Empty**: with 0 arrows the worker counts no shot, so the damage claim is already dropped; it sends `arrows_out` once per running-out (not per attempt). On the phone: the bow does not draw or relay at 0 (a prediction; the worker is the truth), plays a dry pluck, and says once "No arrows: tap a log in your bag to carve 100" (`deskWords()` on a computer: "click"). The phone counts down locally on each shot; the worker's count reaches it on the bag updates it already sends (paced), never a message a shot (cost-guard).
6. **The count on screen**: the bow's button in the weapon picker under the controller (`WeaponPill.jsx`) wears the count as a small badge (999 and under whole, then "1.2K"), red at 0; the bag shows the "Arrows" stack (check the count badge holds three and four digits, `.bt-item-qty`).
7. **Mayor Bro's quest**: `tut_1`'s `item` array gains `{kind:'inv', key:'arrows', n:100}` (and its `gives` icon in `QUEST_CHAINS`, mirror-audit §5b). **A character that already finished `tut_1`** (the owner's) gets 100 arrows once, at the first join after the cap is on, so no bow is left empty: a stamp in the rpg record (`arrowsWelcome`), road `arrow_welcome`, its place in `RESTORE_WAYS` if the stamp is a stored field the restore must keep.
8. **Switches**: cap `arrows` (its OWN new line in `join.js`'s caps and in `CAP_GATES`, TRAPS §316); live flag `arrows` (lower case): off, the bow shoots free as before, carving is refused, the button shows no count. The phone gates every new path on the cap.
9. **Not now** (say so in the notes): arrows in a shop, arrow drops from monsters, arrow tiers by wood, a quiver slot.

## PR 1 (tag 7200), `claude/arw-worker`: the worker's arrows

- Files: new `server/src/arrows.js` (the carve handler, the spend, the welcome); `server/src/bowshot.js` (the spend at `_bowShotSeen`, the special's arrows); `server/src/bag.js` (`BAG_ROADS`: `arrow_logs`, `arrow_made`, `bow_shot`, `arrow_welcome`) and `bag-door.test`'s lines; `server/src/data.js` (`tut_1`'s item); `server/src/shop.js` (the price); the wire table (`server/src/wire/`: `carve_arrows` in, `arrows_carved`, `carve_refused`, `arrows_out` out, their `trust`); `index.js` (the case, awaited); `join.js` (the cap line, the welcome); `liveops.js` (the flag); `CAP_GATES`; the switch row (`tools/guards/lib/switches.mjs`).
- Suite: `server/test/arrows.test.mjs` (a carve: one log out, 100 in, one write run; a carve with no log refused and nothing changed; a shot spends one; the 100th shot leaves 0 and the 101st is dropped and says `arrows_out` once; a volley spends one an arrow; the staff spends none; tut_1 pays 100; the welcome pays once and never twice, a rejoin included; the flag off: free shots, carving refused). Extend `cost-guard` if a shot now writes; `player-roads`, `world-sum`, `valuepause` for the new roads.
- Client side in this PR: only `src/game/actions.js`'s `carve_arrows` row and `wsClient.js`'s DIRECT cases for the three out types (stored into the game's state, drawn by PR 2), so `wire-audit` is green.
- DEPLOYS (server/src). Lands in the SAME sitting as PR 2, PR 2 right after it, so the bow is never empty on a phone that cannot carve.

## PR 2 (tag 7201), `claude/arw-page`: carving, the count, the empty bow

- `src/game/arrows.js` (pure rules: the local count, the prediction, the badge's words, when to say "No arrows"), its suite `server/test/arrows-page.test.mjs` (imports no worker code).
- Wiring, calls only: the item card's "Carve arrows" (`itemActions.js`, `ItemDetailPopup.jsx`); the carve animation (`effectsRenderer.js`, shapes only); the shot's gate at 0 (`monsterCombat.js`'s ranged branch, one call into `src/game/arrows.js`); the badge (`WeaponPill.jsx`); `ITEM_NAMES` and the icon (`InventoryPanel.jsx`); the words in `src/data/say/`.
- Phone test `tools/qa/mp/mp-arrows.mjs` (`world: 'wheel'`, its `lane`): a new bro turns in tut_1 and holds 100; shoots twice, 98 on the badge; carves a pine log, 198 and one log fewer; set to 0 by the Test panel, the bow does not shoot and the word shows; ONE picture of the carve at deviceScaleFactor 2. A computer run with `wide: true` for the words.
- `mp-membudget` within its line (no new sheet expected).
- `docs/specs/arrows.md` (what, why, the switches), `docs/GDD-AS-BUILT.md` (the bow's line), `UI-DESIGN-NOTES.md` if a screen changes.

## The dodges (each must turn a check red)

1. The log taken and no arrows given (or the reverse) when the give fails: the suite's one-run case.
2. A carve of a key that is not a log (`arrows`, `fish_cod`, `__proto__`): refused, nothing changed.
3. A shot with 0 arrows still landing its damage claim: the suite.
4. A volley firing three arrows for one: the suite.
5. The welcome paid twice (a rejoin, a second tab): the suite.
6. The arrows key spelt `wood_arrows` (read as a log by firemaking): the suite asks firemaking to burn `arrows` and expects a refusal.
7. A message sent a shot: cost-guard.
8. The flag off still spending: the suite.

9. (sitting 88, hold 1) A volley's piercing arrows landing one claim an arrow instead of one a target an arrow (3 arrows through 2 monsters landing 3, not 6), or the extras rolled as ordinary hits (3 for 1 again): arrows.test §4's line cases, on monsters and on players.
10. (sitting 88, hold 2) `_arrowLostPay`'s own switch question deleted (a lost claim spends a bag arrow with `arrows: false`): arrows.test §8's lost-path case.

## Next jobs (not now)

- bowshot.js `_bowShotTake` (about :279, sitting 88's advice c): a CREDITED shot (an arrow paid at its relay that covered one lost claim) keeps its own target too, so a script that sends a relay and then a lost claim on a second monster gets two hits for one arrow. Mend: a credited shot's own target is spent with it (or the credit only covers a claim on the shot's own path), with a case in arrows.test §3 and bow-reach §3 kept green.

## What never changes

The staff and the sword cost nothing new. Gold, quests other than `tut_1`, and the bag's other roads are untouched. No new play caps.

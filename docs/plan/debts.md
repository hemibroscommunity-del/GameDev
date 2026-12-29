# Known debts (v2.3.6272, v2.3.6273, v2.3.6274, v2.3.6275; the owner's line of 2026-11-24)

The owner, 2026-11-24, asked "May I draw the line there?": *"Yes."* The
finish is a fixed list (`docs/plan/finish.md` part 2). A reviewer's finding
after that line comes HERE, one line a debt, not to a new card or session.
A bug in how the game behaves is not a debt: it is still fixed (and held,
`finish.md` part 8).

Each line: the card, the file, and the plant or finding that shows it.
"Green" means the plant stays green in the named guard. Written from the
gatekeeper's reviews of sittings 58 to 62 (`docs/plan/census/review-z58.md`,
`review-z59.md`, `review-z60.md`, `review-z61.md`, `review-z62.md`) and the orchestrator's own list, for
every finding that no PR on sitting 60's list mends. A finding on a HELD PR
stays with that PR until it lands, and is marked (held).

## WHO

- `server/src/sitting.js` `open()` ~179: `m.has(rec)` for `m.get(rec) ===
  s` green in `sitting` (60; 61: still green, no reachable difference
  today: nothing replaces a mapped record's `_econ.s` without a join).
- The trace's shadow disagrees with the real check in three places that
  change only a recording's would-refuse counts: `cooking.js:1076`,
  `cooking.js:1044`, `movement.js:711` with `playtrace.js:217` (the
  orchestrator).
- `server/test/sitting.test.mjs` 7c: its second `POST false` ("off while
  off") masks `liveops.js` `sitFlagSet(this)` moved above `flags[name] =
  value` (reads the old flag; red, g = 604801, with that line out) (61).
- `server/src/movement.js:819` `sitMove(this, ps, _now, over > 0)` (a
  gust-paid move counted over budget) green in `sitting` (61).
- `tools/guards/wire-hostile.test.mjs`: the tree does not follow the copy
  made in `playtrace.js` `note` ~158: `if (m.gm === 1) ...` and
  `room._botSeen(session, m)` after the copy green in `wire-hostile` and
  `playtrace` (61).
- `server/src/report.js`: the `sitReport` call, once PH's #2279 is in (the
  orchestrator).
- `server/test/shapes-once.test.mjs` §4 guards the actor's kind by a text
  pattern, against rule 2 (58; WHO or DG).

## WL

- `server/src/party.js` `_partySend`: `const _k = ['status'][0];
  payload[_k] = 'resolved';`, `Object.assign(payload,
  Object.fromEntries([['status', 'resolved']]))`, a helper `_fin(o, k =
  'status')` green in `phase-table` (60; inside its declared fence).
- `tools/guards/phase-table.test.mjs`: the fence's three unguarded counts
  (2,111 `x[k] = v`; 776 spreads; 434 `Object.assign`) are words, not
  falling lines (60).
- The phases' wall: `phase-table` is a fence on literal keys; 17 worker
  doors; a shadow compared in the running room (the orchestrator).
- `tools/guards/_tree.mjs` `objectKeys` ~44: a `SpreadElement` skipped
  silently; the scoreboard prints a wrong number, not "not measured" (58).

## PH

- THE HEAP TRIM, PROMISED TO THE OWNER (v2.3.7046; the owner, 03:20 UTC
  2026-12-04: *"Raise it"*). The heap line went from 42.5 to 44.0 (#2602:
  `tools/qa/mp/memory-budget.mjs`, `heap-trend.mjs` HEAP_LINE), and with it
  the owner was promised a memory trim on the list for a quiet day, and the
  line lowered again after it. Its three candidates are PTS 11's, in
  `docs/specs/heap-trim-2026-11-13.md` (its 2026-12-04 note):
  - the boxed numbers (~2.3 MB);
  - Pixi's frame Textures and Rectangles (~2.9 MB);
  - the shader sources kept 3-4 times (~0.5 MB).
  FINISH LINE: `mp-membudget`'s heap back under 42.5 MB on fast runners
  (the note measures by runner speed: under 240 s from arrival to trip 3
  home), and HEAP_LINE lowered to lock it in. A card PH job.
- `mp-heldsweep` (stand, town, ride; v2.3.6277, sitting 65) red again on
  this box, on `main` 096d7000 alone (`other: R > J` 22.1 ms x2, ride) and
  on the rehearsal's tree 94b52d3c (`other: wrapped` 26.8 ms x3, town; `other:
  step2` 21.8 ms, ride; `R > J` 19.1 ms x3, town), none a name in a file the
  three PRs moved (`wrapped` is `src/debug/perfTracker.js`'s): main's own,
  as at 64 (65).
- The governor at a mild heat (main's own, the PH stack improves it):
  the suite's model at 60 Hz, heat 1.4 (tau 180 s), seeds 11-16, makes
  75-88 rate changes in the second half hour on `main` 598cfd38, 47-64 on
  PH's head 0b5b72a4 (34 with no governor at all: the phone's own edge);
  the player sees 60/40/30 every 22-35 s. `frame-pacer` 24a says "every
  heat" but runs 1.6, 2.1 and 3.2: add `hot: 1.4` at 60 and 1.2 at 120
  (61). The owner's phone test (`finish.md` part 9 item 1, `?govern=0`)
  is the judge.
- `src/game/framePacer.js`: at 60 Hz with the chip x4 for good, each
  failed try on the capped wait dips 30 -> 24 for a 10 s window; no check
  holds the rate's dip on a failed try (61).
- A PAGE debt (TRE's LOOK, 2026-12-04; v2.3.7044): **a rejoin after a thaw
  holds about 11 MB more of canvases for up to ~40 s.** On a slow runner the page
  freezes past 5 s on the way in and rejoins (wsClient `_resumeRecover`
  'thaw'). On 17 of 222 `mp-membudget` arrival readings (memory.yml,
  12-02 17:08 to 12-04 02:02), the reading came while the page was still
  coming back:
  - canvases 21.2 MB where every other reading is 10.x: +11.0 MB, ONE
    canvas of about 2.9 Mpx, the play area (390 x ~821 CSS px) at dpr 3;
  - sound 6.2 MB where it is 17.7, the world's sounds not back yet;
  - both as usual by trip 1's fight.
  Two jobs went red on it (`canvases` over 14.7, both in-job attempts). On an
  iPhone a rejoin after a thaw is exactly when memory is tightest.
  NOT NAMED YET:
  - the job's `membudget.json` (its per-stop biggest canvases) sits on a
    blob host the sessions' network refuses;
  - this box ran in mode A once (main 649e46aa), then could not enter the
    world at all (2x and 3x throttled, plain, and a scratch thaw scenario: 6 tries);
  - the two likeliest: (a) the rejoin's re-run of the bro's preload behind its
    hold veil (`.bt-avatar-hold`), its bake canvases not yet on the chip; (b) a
    play-area 2D canvas the thaw's own recovery makes.
  `mp-membudget` now waits for the page to be back before a standing stop and
  RECORDS what it found when it had to wait (`backFromRejoin.beforeBack`,
  with its biggest canvases by size, and a "NOT BACK FROM A REJOIN" line).
  The next CI run that meets it names the canvas: put the name and its MB
  here, then the page mend (free it, or make it on the chip) is card PH's.
- `tools/qa/mp/memory-budget.mjs` `buffers`: reads 24.8 on its 24.8 line,
  the next to flap (61: read 24.9 once, 24.8 on the re-run, on PH's head;
  the stack adds no buffer); its row carries a stray "40.0 -> 42.5, RAISED" comment
  copied from the heap's row (60; the orchestrator).
- `tools/qa/mp/held-budget.mjs` `'server-message'` raised 17 -> 40 is green
  in `gate-steps` and `held-sweep`; nothing in node guards a silent raise
  of the art, gpu, canvases, sound or workers lines (59).
- `memory-budget.mjs`: artCache's `measured` 16.2 against its line 79.3;
  heap and buffers' `measured` stale (58).
- `server/test/frame-pacer.test.mjs:943` (23g, card O's) guards the
  governor's gate by a regular expression, against rule 2 (59).
- `mp-heldsweep` (stand, town, ride) on the test box is red on `main`
  53a5257d itself and on #2345's 724cc6d8, a new over-the-line item each
  run, none in a file the PR moved: the rehearsal (tree 28dccc39) `wrapped >
  tick2` 22.2 ms and `loadLook > loadSnowmanSprites` 18.8 ms (town); main
  alone `(anonymous)` 20.3 ms x2 and `wrapped > rememberChar` 20 ms (ride)
  plus `server-message` 12.4 ms with no note (holdNames.js MADE_AS); the
  join again `R > J` 16.4 ms x2 and `_sprite > _source` 15.2 ms x3
  (`makePaletteSource`, town). At 63 it was 6 of 6 green on afc215c6: a
  sample that one box's noise turns red is not yet a gate (64).

## CT

- `src/game/bowSpecialNow.js` `bowSpecialMon`: its lock branch asks
  neither alive nor range, so a lock on a monster killed since the last
  `latchFrame` can loose one Special at the corpse for a frame, and a lock
  past the bow's range fires as Attack would (#2357, 66; no failing case
  found: CT's next job, a node case).
- `tools/qa/mp/mp-twobuttons.mjs` / `mp-contextbuttons.mjs`: card
  CT-part22 asks them mended "where the shape changed"; #2356 changed
  neither and its status does not say they were read (66: the rehearsal's
  run below).
- `tools/qa/mp/mp-twobuttons.mjs:921` 7d on #2357's head 545761ec (a
  helper, once): red both ways where `main` and the tree SKIP it. Upright
  (0 free, 1 loosed, idle, hit null): the test's, its hide lifts only on
  a FREE shot and a line shot was loosed. Sideways (0 free, 0 loosed, the
  latch ACTIVE, three presses) is not explained: a press with nothing in
  sight took a lock and loosed nothing. CT's next job: run 7d where it
  does not skip, say which half fails, `?nearpick=0` beside it (66).

- `tools/qa/mp/mp-contextbuttons.mjs:292-298` steps 4 and 5 (sitting 65's
  tail, the stack 3d0846c8 and the pill 2825d8e0 alike: red once in two
  runs, the press on the disc, HARVEST, `_btnHarvest` true, no chop): the
  TEST's. It presses Attack after a fixed 600 ms wall-clock wait from
  `byTree`'s hop (step 3, the same path, learned to wait 2000 ms on this
  box) and gives the chop 5000 ms of wall clock; the press's road
  (`BroTown.jsx` ~11664, `contextButton.js` `ctxTap`) is main's since
  v2.3.6550 and has no other gate. Wait for the hop to settle on the
  renderer's clock (TRAPS §200), and on no `S._extraction` say why (the
  extraction's refusal) before the red (65 tail; v2.3.6278).
- `tools/qa/mp/mp-twobuttons.mjs:836` step 7 (sitting 65, #2350 at
  0446337b): red at 68 degrees, its own bar 70 (`p7Away.off`): where the
  monsters stood, not the sight; the step asks the angle and the sight in
  one line, so a bad turn reads as a sight fault. Pick the turn by the
  angle, or say which half failed (65). 2b, 2c, 6a and 3h red on `main`
  096d7000 (104/13/2) and on the head (99/18/2) alike: the tap read as
  auto, as at 64 (65).
- `src/ui/BroTown.jsx` ~5365 (#2293): a later write to `dx`/`dy` (`var _h =
  heldDirection(S)`, a `K['w']` line, `S._stickVec`), `_playerDead =
  false;` before the stick, the clock through a field
  (`stickZones.js:214` `S._frameNow`): green in `stick-zones` (59).
- `src/ui/BroTown.jsx:10518` `S['_latch' + 'Phase'] =
  'idle'` green in `latch` 4 and `state-ledger`; `:11702` `Sb.autoAttack =
  !!_lp` green; the mode-5 wiring has no node guard, only the phone
  scenario (60).
- `tools/qa/mp/mp-twobuttons.mjs:343` (61: 2c at :477): its SKIP asks neither
  the lock on the target, the phase active nor a small gap (60).
- `tools/qa/mp/mp-twobuttons.mjs` step "3. upright: a shield in hand
  (guard)": once in three runs (CT's on 67ba711e) the shield never came,
  so 3b-3d saw no Block (74 of 78); the rerun 78 of 78 (62).
- `tools/guards/four-lines.test.mjs`: BroTown has 62 lines of room (8308
  against 8370), so new logic in `gameLoop` is not seen (60).
- A 280 ms hitch inside a swing misses its hit test (the orchestrator).
- The one gate (`latch.js` `twoButtonsLive()`, #2308): `targeting.js:670`
  `const live = twoButtonsOn; live()`, `mc['twoButtons' + 'On']()`,
  `twoButtonsOn.call(null)`, a re-export `export { twoButtonsOn as
  stickTwo }` used elsewhere: green in `latch` (61).
- `src/ui/BroTown.jsx:11702` `manualMode() === 5` in place of the gate;
  `:5364` `S.autoAttack = true` for `_lw`; `:10518` `S.autoAttack =
  false`: green (61).
- `src/game/targeting.js:515`: the keep through a helper `_keep(lt, id)`
  that skips `lockRefPresent` green in `latch` (61).
- `src/game/latch.js` `latchHolds` and `BroTown.jsx:10518` do not ask the
  gate: a pointer that turns to a mouse mid-latch keeps the phase active
  (not an iPhone path) (61).
- #2330's wiring (`ControlsTutorial.jsx:123` `const two = true`,
  `QuestCoach.jsx:562` the old words always, `DevPanel.jsx:985` the row)
  is held only by the phone scenario (61).
- `src/game/controlVisibility.js`'s header names
  `server/test/control-visibility-ct.test.mjs`, which does not exist
  (`sight` 8 is its test) (61).
- `src/ui/BroTown.jsx:11828`/`:11831`: both `twoButtonRelease` calls taken
  out of `bE` green; no node guard reads Attack's lift (63).
- `src/ui/BroTown.jsx:11710`: the slide measured from `bSwipe.lx/ly` green;
  `mp-twobuttons` never moves Attack's finger (63).
- `src/ui/BroTown.jsx:5364`: `if (_lw) S.autoAttack = _lw` (the kill's
  `false` never written) green (63; the kind of 61's `:5364` line).
- `src/game/targeting.js:516`: `latchPhase(S) === 'active'` in place of
  `latchLocked(S)` green (no node suite loads the file; harmless at the
  head, which reads `latchLocked`, active or auto) (63).
- `src/game/latch.js` `latchTo`/`latchHolds`: a second field carrying auto
  (`S._latchAuto`) green in `state-ledger` 4 and `phase-table` 2 (the
  card's "Never a second boolean", line 135, is kept at the head: one
  writer, `latchTo`) (63).
- `src/game/latch.js:194` `latchFill`: a frame at least `autohold` ms after
  the press that runs before a queued lift makes a tap auto (a page held
  600 ms; simulated) (63).
- `tools/qa/mp/mp-twobuttons.mjs:540` `HOLD(150,100)`: three page reads with
  the finger down can pass 600 ms of wall clock on the test box, and the
  fill is wall clock: time the tap by the page's clock, or raise
  `?autohold` for the tap steps (63; the likelier cause of the run that
  dc615d6f mended).
- `src/game/freeAttack.js:93`: throws on a null `S` (not reachable in
  play) (63).
- `tools/qa/mp/mp-twobuttons.mjs:503` `PICK` (sideways pass, :320): the
  orchestrator's helper on 3c86a24e, 98 of 108 (upright all PASS); all 10
  FAILs one cascade from "2b. sideways: a TAP", the target wm-mist-1 dead
  at one tap (`taps: 1`, one attack asked; the kill lets go by the rule).
  The pass picks the same monster upright's 2b, 2c and 7d left hurt, with
  no full-health wait: pick a full-health monster (or another id) before
  each pass's 2a (63).
- v2.3.6276 (sitting 64, #2345 at 724cc6d8; the purpose lane's notes:
  `docs/plan/census/review-z64.md`). CT's next job, each green in the
  suites named there:
- `src/ui/BroTown.jsx:6163` `_lockHeld = engagedStance(S)`: a latched tap
  lock past 220 px is not "busy", so CHOP/TALK are offered in a latched
  fight (64).
- `src/game/controlVisibility.js:149` `chargeShown` never asks `fight`,
  though its header says so: in a duel with a monster in sight, Charge
  latches the monster and dashes at the PLAYER lock (`targeting.js:602`
  returns first) (64).
- `src/game/thumbSide.js:182`: with `?holdauto=0`, Charge's 'active' lock
  is let go by the next Attack press; on cooldown Charge still locks (64).
- `tools/qa/mp/mp-contextbuttons.mjs:216` step 2e counts the ask
  (`S._tapAttacks`), not a swing (64).
- `src/game/lockFace.js:27` `type !== 'npc'` (a player's lock faced) green
  in `lock-face`, against the status's "6 mutants, none left"; the three
  sites (`BroTown.jsx:5628` `engagedStance` on the next line,
  `monsterCombat.js:1430` the auto lock nulled first, `entityRenderer.js:12330`
  asking `engagedStance`) and `targeting.js:809` an early return: green (64).
- `src/game/contextButton.js:64` `return ctxButtonsOn();` (every mode),
  `manualMode()===5` for the gate, `BroTown.jsx:10642` TALK without `npc`,
  `:11665` modes 1-4 press always 'woodcutting', `ContextButton.jsx:122`
  firing at the lift, `:106` z 29 to 32, `:39` `live:true`,
  `BroTown.jsx:15880`: green (64; most of the wiring has no node suite).
- `src/game/thumbGlue.js:31` `S['_thumb'+'Phase'] =` and `Object.assign`
  through a variable: green in thumb-side, state-ledger, phase-table; the
  frame gate dropped, `thumbSpot.js:16` `arcOn(true, ...)`,
  `manualMode()===5`, `RideButton.jsx:71` gate dropped,
  `ChargeButton.jsx:46` lock dropped, `thumbGlue.js:36` engageGap dropped,
  the clock, `JumpButton.jsx:150` on Block's spot: green (64).
- Still green from 63, unclaimed by this head: `targeting.js:516`
  `=== 'active'`; `BroTown.jsx:5364` `if (_lw)` (64).
- The tap read as auto (`mp-twobuttons` 2b, 2c, 6a, upright and sideways):
  on `main`'s base 3c86a24e as well (CT 16's helper, 98/11/1) and on both
  heads, so it is tap-and-hold's (on `main` since 63), not #2342's or
  #2344's. The question for CT: the hold's fill reads the wall clock from
  the touchstart (`latch.js` `latchFill`), so a 600 ms page hitch fills
  the ring before a queued lift; should the fill read the release's own
  event time, or count frames (64).
  Measured at 64 on the page's own clock (a capture listener on window):
  the harness's 150 ms tap reached the page 774 to 1081 ms after its press,
  4 to 6 frames apart, the ring filled honestly: the TEST's on this box.
  `mp-twobuttons` should time its tap by the page's clock (64).
- `tools/qa/mp/mp-twobuttons.mjs:1146` 3h reads the gap to a monster that
  moves, after the dash has ended: sideways the body closed 404 -> 215 px at
  once and the monster came back to 253; upright the dash's `travelled`
  read 240 with the gap still about 400 (wm-thunder-7 kept its distance and
  still took the strike, 58 -> 48 hp). Read the body's own travel from the
  press (or `S._bashDash.travelled`), not the gap. And `BroTown.jsx` ~5340:
  a step refused by `isSolid` still counts toward `travelled` (mode 0's
  lunge too, not this PR's) (64).

## DG

- `server/test/testroom` `GUARDED`: a row dropped is unseen (57, 58).
- testroom §7's four fields unguarded (57, 58).
- `server/src/relay.js` `_relayBytesDrop` counts characters, not bytes (the
  orchestrator).
- 13 fields handlers read have no wire row: ride data, `player_attack`'s
  element, `dungeon_start`'s 11 (the orchestrator).
- `WIRE_HOSTILE_DOOR=off` fails `wire-hostile` check 2 (the orchestrator).
- #2310's forms are on 7 rows; every other request number still takes
  `"5"`, `-5`, `{}` (59).

## D, BK, the orchestrator

- `tools/dev/state-census.mjs` `--json` carries no const-key, `Reflect.set`
  or `defineProperty` write to S, so OWNED cannot refuse them (58; card D).
- `tools/guards/road-levers.test.mjs` ~391-399: a `require`
  made by `createRequire(import.meta.url)('./playerroads.js')` is not a
  start of the scan; `eval('_Q')[r].fee` is not marked lost (61); still
  green at 62 on #2335, with `require` of an outside file and a computed
  `require` beside it (62).
- `tools/guards/road-levers.test.mjs` `placeImport` (~175): a symlink in
  the repository is "reached" without its real path checked: a link in
  `src/game` to the table, one in `server/src` to `playerroads.js`, or a
  linked folder to `server/src` reads `.fee` green (#2326 was red on the
  second) (62).
- `tools/guards/road-levers.test.mjs`: a copy of `playerroads.js` at
  `src/game/zRoadsMirror.js`, its `.fee` read in `server/src`, is green;
  a reached file's bare `@/game/...` import counts as a package (62).
- `tools/guards/road-levers.test.mjs`: two mutants of #2335's lines live
  (the `'..'` test dropped; `scanTree`'s `seen` set dropped: no tree plant
  has a cycle); check 3's label says "no file of server/src" for an
  outside file (62).
- `chaos-restart` §7 does not drive the Auction House GEAR and PET listings
  (`store.js` ~846) (58; card BK).
- `finish.md` part 9: the reach "about 1.55"; its worst over six seeds is
  1.92 (58).

## LF

- `server/test/thaw-carried.test.mjs` §10 (~596) plays only the
  `?thawjudge=0` at-once path: on the judged (default) path a bare
  `fx.resume(d.gap, d.carried)` (`thawCarried.js:123`) and a throw that
  skips noting the same beat's gap (:121/124) are green (61).

## PAD (66: #2354 withdrawn by the owner at 21:5x, before the list)

- Whirlwind (`AbilityButtons`) and Shield Bash (`ShieldButton.jsx:648`)
  keep today's `rightCluster` places while Special moved to its socket:
  their boxes may meet by a few px, and `server/test/pad-skin.test.mjs` 3c
  checks only the socketed controls. Part 3's job: a case for the
  unsocketed ones (no failing case shown).
- mp-contextbuttons (named by the card) is not in PAD's status;
  mp-membudget was read on part 1's 96f0ebf3, not on 8f9e2d87.
- #2354 rewrites `tools/guards/lib/systems.mjs` and `docs/SYSTEMS.md`'s
  input row (+ padSkin) and the switch tables: after sitting 66's list
  lands, its stack merges `main` and writes them again
  (`node tools/guards/systems.test.mjs --write`, `switches.test.mjs
  --write`).

## PAD (67: #2363 held, landing #2354 with it)

- HOLD (a bug in behaviour, read on 1f862236): `src/ui/panels/RideButton.jsx`
  draws nothing in the controller while Charge shows
  (`padLive() && ctxFor(true, chargeShowing(S)) !== 'skate'`, :123), but its
  poll redraws only when `rideButtonView(S).key` (on|asking, :78) moves.
  Riding with a sword, a monster comes into sight and Charge appears: the
  Skate face stays drawn over Charge in the one mobility well (the rule
  mp-padskin 2c checks, on foot only); if a redraw comes while Charge shows,
  the dismount is gone after the sighting until the ride's on/asking moves.
  The mend: the poll's key carries the pick, e.g. at :95
  `var k = v ? v.key + '|' + (padLive() && chargeShowing(stateRef.current) ? 1 : 0) : '';`
  and an mp-padskin step that rides into a sighting with a sword (Skate gone,
  Charge alone) and out of it (Skate back).
- Next job (not a hold): `ShieldButton.jsx` stamps `_shieldTouchAt` at
  `touchstart` (:896) and drops a `mousedown` within 800 ms of it (:895); the
  browser's mouse press comes after `touchend`, so a press held past 800 ms
  (the uncancelable case the comment names) still toggles twice. Stamp it in
  `onTouchEnd` (:937) too. Chrome's case; not seen on Safari.
- After the mend #2363 merges `main` (sitting 67's lines landed): its one
  conflict is `tools/dev/tag-blocks.json`'s end, kept as `"QP"`, `"PAD":
  [[6640, 6659]]`, `"UI2": [[6680, 6699]]`, `"nextBlock": 6700`; then
  precheck, mp-padskin, mp-twobuttons; the next sitting rehearses it (its
  six behaviour changes of part 4 read and found right: the width, `padSpot`
  dy, no housing on a computer, the 800 ms rule, the ring, Attack's box).
- Still part 3's: Whirlwind and Shield Bash beside the Special socket (66).

## GR (67: #2361 waits on #2363)

- #2361 carries #2354 (base `claude/plan-pad-1-controller`), which never
  lands alone: it lands after #2363. Its own change (`src/game/cameraFollow.js`,
  BroTown's call, `?camfollow=0`) read and found right; mp-camfollow 11/11 on
  sitting 67's tree. Its mend then: retarget to `main`; merge `main`; keep
  the render row of `tools/guards/lib/systems.mjs` as
  `f('src/game', 'poseHides|cameraFollow') /* v2.3.6208: what a body's pose hides (card EN); v2.3.6660: the camera's follow (card GR) */`;
  `tools/dev/tag-blocks.json`'s end `"PAD"`, `"GR": [[6660, 6679]]`,
  `"UI2"`, the highest `nextBlock`; `node tools/guards/systems.test.mjs
  --write`, `switches.test.mjs --write`; precheck. Landing it deploys
  nothing (no file under `server/` beyond #2363's, already on `main`).

## UI2 (67)

- Line 2's mend keeps the kit's `docs/plan/status/UI2.md`: parts 1 to 5's
  Done, Found and Needs (14 found lines: `trade2.js`'s header, the craft's
  repeat, `LANTERN-SLATE-SPEC.md`'s old palette, Raleway, three loops without
  reduced motion, `prog3.js`:35...) are at
  `git show 46e88b30:docs/plan/status/UI2.md`: the next UI2 PR carries them
  back into its status.
- #2368 also changed `src/index.html` (Raleway's request swapped for
  Merriweather's, the kit's serif; no new request) and `CREDITS.md` (its
  row): outside its own list, harmless (read at 67).

## PAD (68)

- Next job (not a hold): mp-padskin 8c upright reads Attack before it is
  seated, a one-in-three flake (64/65, 65/65, 65/65 on e1467159): wait on
  Attack's socket before the read (part 22's runs).
- `mp-contextbuttons` 5 (mode 4: a press of Attack starts the chop) is red on
  `main` d42e48ac, on d8a10178, on e1467159 and on the final tree alike:
  main's own (Found (68)), not PAD's.

## UI2 (68)

- Next jobs (not holds; read by a lane at 68, unsure, none seen on a phone):
  `GearPanels.jsx` Summary (~:237) renders nothing, with no close, when a
  WORN pick's cell is emptied by the worker (the 'gone' effect covers bag
  picks only); `StatTree` is not given `who` (another player's tree would
  show your numbers once step 9 opens it); a '?' bag cell carries its real
  `data-grade` in the page (no style reads it); the first points' guide
  arrow stops at Bro's landing (`guideArrow.js`); `ItemPage` reads the `R`
  it opened with (a count changed while it is open is stale).
- Each UI2 line's merge of main kept the BRANCH's `docs/plan/status/UI2.md`
  whole (`git checkout --ours`): the earlier lines' Done and Found are in
  their heads' history; the next UI2 PR gathers them.

## BRO

- `mp-brocard` 55/59 red the same four on `main` 096d7000 and on #2349's
  b0b912ab (the open one lit, a gold border; a tablet's two columns at 480
  px; the row's words stacked beside their pictures; CLOSE first in its
  row, "OPEN"): the test plays `?bropages=0`, main's own path (65).
- `mp-deskkeys` 8f (a double click on a snowman lunges and ends locked on
  it) red on `main` and on the head alike: waits for the owner's verdict
  (65).

## KEEP (69)

- Next jobs (not holds; the purpose review of #2385/#2388/#2389 on
  87b08b1b, every card dodge for `/sfx` RED): `tools/guards/keep-sfx.test.mjs`
  scans only strings that start `/sfx/`, so a folder constant
  (`const VOICE='/sfx/voice/'; playFile(VOICE+n+'.mp3')`), a template on
  `SFX='/sfx'`, a `.join` of parts, or a `.replace` on a stamped address
  (it carries the OLD `?v=`) stays GREEN: make `loadSample`/`playFile`/`fetch`
  the only ways a sound is fetched and judge those calls' arguments.
- `tools/assets/keepVersions.mjs:51`: with `KEEP_STAMP=0` nothing is
  stamped but `public/_headers` still ships the one-year `/sfx/*` block:
  drop the kept blocks from `dist/_headers` when the stamp is off, or fail
  the build when `CF_PAGES` is set (nothing in the repository sets the
  variable today; the Pages build is a plain `vite build`).
- `public/tools/ground/app.js:838`: the Ground Studio fetches the bare
  footstep addresses of `clips.json`; under the year's block the owner's
  own browser keeps an old footstep there for a year (a studio, not the
  game: the card's scope to say).
- The card's own PR 4 plant "a `_headers` block for a folder whose count
  is not 0" is GREEN on this stack (no guard yet): PR 4 holds to it.

## PRT (69)

- Next jobs (not holds; #2384 f2e58e9c, the card's break proofs all RED):
  `tools/guards/here-cells.test.mjs` never plays `src/game/wheelTrial.js`
  `wheelHere`, so `wheelTrial` never calling `_hereKept.put`, or passing
  float keys (`x/cell`), stays GREEN; `tools/guards/draw-on-change.test.mjs`
  never plays `ElementBurstButton.jsx` `burstView`, so the element or the
  flash dropped from the burst key (a button frozen in its old colour after
  a weapon swap) stays GREEN: export `burstView` and play its key.

## LOAD (69)

- Next jobs (not holds; #2386 b29cda8a, no behaviour change found):
  `src/game/loadTimes.js` markLift reads `window.__btMaskedCoverage` for
  EVERY player at every lift (about 6 ms, the page's thread; not in
  `tools/qa/mp/held-budget.mjs`): read it only while the readout is open;
  that read's non-look path calls `getBodyFrame` (entityRenderer.js:3024),
  which can start `buildBodySheet` when the 20 s cap lifted before the
  preload's bake (the same sheets, sooner). `docs/plan/status/LOAD.md` on
  the head still says `working` and "open the draft PR": stale.

## TD (69)

- #2380 changes `.github/workflows/deploy-worker.yml`: it merges only
  with the owner's own Approve (CODEOWNERS); the stack #2381 to #2383 sits
  on it and waits with it. Once #2380 is on `main`, Found's first line
  (a `server/test/` merge deploys) is mended: strike it then (sitting 70).
- Reviewed #2382's deletions (16 files of `src/game`): none had an effect;
  the module load order is identical over 964 modules. `czMX` stays under
  its disable line (its read can throw): the owner's call in TD's Needs.

## KEEP (70: #2392 held)

- HELD: `tools/guards/keep-sfx.test.mjs` 3-4 is RED on `main` eb90c6fd
  with #2392 (fb1ccdd5) merged: `src/ui/kit/UiKitPage.jsx:131` builds
  `/icons/items/` and `src/ui/mobile/dash/GearPanels.jsx:159` hand-keys
  `/icons/bag/equip-` (`?v=2.3.4199`), both put on `main` by UI2's merges
  after the branch's base. Mend: merge `main`, put both through `assetUrl`;
  the head's own checks were green only because it was 45 behind.
- The purpose review on fb1ccdd5 (the top model): the card's dodges C1 to
  C4 RED; the `metalIconPath` mend correct (every metal and base names a
  file that exists); the build's 1,253 `/icons` addresses none stale. STILL
  GREEN, named at sitting 69 (KEEP (69)): a template on a folder with no
  trailing slash (`SFX='/sfx'` read by a template `${SFX}/voice/${n}.mp3`, the
  same for `/icons`) and a `.join` of parts. The next review holds the KEEP PR
  that mends them to them.
- Next jobs (new, `keep-sfx.test.mjs`): a hand key added to a call's result
  (`metalIconPath(...)` with `${ITEMS_V}` after it in a template,
  `gearIdIcon(id)+'?v=2.3.4222'`);
  `assetUrl('/icons/ui/') + name` and `'/icons/ui/'.concat(name)` (judge the
  whole address handed to the fetch); a `let`, object-held or
  `Object.assign` folder; the door trusted by its name (a local stub
  called `assetUrl` passes). The heap's rise 41.2 to 42.0-42.3 of 42.5 is
  reported in the body, not explained.

## UI2 (70: #2391 held)

- HELD (#2391, aaebaafd): the card's own dodge "Equip offered on another
  player's item" stays GREEN planted at the PR's own roads: `openItemPage`
  dropping `owner` (`dash/itemPageOpen.js`), and the showcase's tap building
  its own `{ R, cell }` with no owner (the guard's S2 at the call site);
  `tools/guards/gear-showcase.test.mjs` 2b to 2d read the wiring as text.
  Mend: read off the syntax tree that the showcase's tap and
  `openCardItem` hand `openItemPage` exactly `showcaseItemSource` /
  `profileItemSource`'s result and that `openItemPage` keeps `owner`. Also
  `tools/qa/mp/mp-ui2bro.mjs:215` step 2c ("Equipment opens Gear") is left
  red, against the card's "phone tests that open Gear keep working". The
  game is right today (an owner's source is read-only twice over).
- Its merge, rehearsed: with `main` merged in, two conflicts, both sides
  kept, `main`'s first (`InspectPlayerPanel.jsx`'s imports: #2392's
  `assetUrl` line, then its two; `docs/plan/status/UI2.md`: the head's two
  lines the branch's, then each section `main`'s then the branch's). The
  files outside its card are each a needed touch (one system).
- Next jobs (`gear-showcase.test.mjs`): Manage Gear drawn for another player
  (`sc.manage || who`); Gear's body shape changed by a spread at its use;
  the bag grid through `import * as Kit`; another player's owner `''`
  instead of `'?'`.
- #2390 (the grip), listed: next jobs in `tools/guards/band-grip.test.mjs`:
  check 2 reads the gate as text (`(bandGripOn() || true)` passes); check 6
  knows only "Tap the handle" ("Tap the grip" passes). A word for the
  owner: folded under the frame, the reward lesson rings Gear with "Open
  the dashboard to find it." (`QuestCoach.jsx:807`).

## PAD (70)

- #2393, listed: next job: `server/test/stick-zones.test.mjs` checks that
  `ControlsTutorial.jsx`'s move body asks `rimSprintLive()` (a hard-coded
  `'controlsTutorial.moveBody'` stays green in every node suite). For the
  owner: no "sprinting" glow on the usual stick (RimGlow is mode 5's).

## LOCK (70: card LOCK's facts)

- The owner, about 20:27 UTC 2026-11-26, asked by the orchestrator "should
  tapping a monster lock onto it?": *"No tapping in monsters"*. A tap on a
  monster never locks onto it (v2.3.5664).

## SHOP (71: #2400 held)

- HELD (#2400, c36704eb), a bug in money: the phone learns of the bought
  shield only from `shop_result.shield` (`src/networking/gameEvents.js`:523-529);
  `player_state` carries `shieldStash` but no client code adopts it
  (`wsClient.js`:3087-3110 adopts only the worn `shield`), a re-sent reqId is
  answered with `player_state` only, and a rejoin adopts nothing. So a lost
  `shop_result` (or a phone that lost its bag copy) leaves the player 100
  coins down, the piece unseen, and every buy refused "You already have
  one". Mend: the `have` refusal or quote carries the worker's held piece
  and the phone adopts it by gid (or adopts `player_state.shieldStash` by
  gid). All six card dodges RED; the review's notes: scratchpad rv-shop.
- Next job: `server/test/shop.test.mjs`: one shared piece object for every
  buyer (`shop.js`:839 `this._shopShield || (...)`) passes.

## LOAD (71: #2401 held)

- HELD (#2401, 27b95a09): the card's own proof ("derive the key from the
  job's inputs AS THE WORKER RECEIVES THEM ... change any input, the key
  changes") is GREEN at the worker's readers: `maskedBakeWorker.js`:613 the
  look reader with `NO_ROW`, :609 a cut input read as its size only, :630 the
  file reader answering the address / numbers by name / rod null, :579 the
  version without script or browser. `tools/guards/bake-keep.test.mjs` holds
  the worker and the store by text. Also green: `put` never evicting
  (`bakeKeep.js`:340), a version that does not empty the store (:294), a
  throwing store not switched off (:331). Mend: drive `keepStore` on a fake
  IndexedDB and the worker's readers in node.
- Next jobs: drop `_tables`/`_bms` when a sheet of numbers is replaced
  (`maskedBakeWorker.js`:406); `prewarmAltWornSets` waits on `_wornPass` with
  no limit (`entityRenderer.js`:3801). Its status file
  (`docs/plan/status/LOAD.md` on the branch) still says part 1 "working".

## UI2 (71)

- HELD (#2399 Quests, 79b820ea): the card's own dodge "a {steps.length}
  beside the title" is GREEN (`questViews.jsx`:161, a bare
  `{page.who.steps.length}`, "2/6", "4 steps": W2/J3 match only "N of M" and
  "%"); and a bug: with quest A's page open, a tap on quest B's pinned card
  still shows A (`QuestPage.jsx`:83 `useState(selOf)` reads once, `<Active />`
  at `BottomDashboard.jsx`:1822 has no key; the road stacks questDetail(A) >
  questDetail(-), so Back needs two presses). The mend's ui3-weights claim
  HOLDS (42 ok with the kit). Next jobs: `quests-ui2` over QuestsLanding's
  ctx (`dailyOn`, `known`) and QuestPage's `onRewards` (`replace`), a
  `where.map` undefined fixture, future labels in attributes;
  `journeyToNow` (`questPages.js`:314-317) with every step ticked.
- #2391 (Gear, acda23f2), listed: sitting 70's two roads RED in every
  spelling. Still GREEN, next jobs (`gear-showcase.test.mjs`): `(sc.manage ||
  who)` (`GearShowcase.jsx`:49); a spread at Gear's body's USE
  (`GearPanels.jsx`:201); `import * as Kit` + a computed name
  (`GearShowcase.jsx`:25); another player's owner `''` (`gearShowcase.js`:69);
  NEW: 2b passes a mutation of the maker's result at the tap (`delete
  src.owner`, `GearShowcase.jsx`:47; red only by W3's anchor); 2c passes
  `p.isSelf = true` in openCardItem (`InspectPlayerPanel.jsx`:255); 2b does
  not read `showcaseOf`'s argument (`GearShowcase.jsx`:43).

## UI3 (71)

- The owner, 23:13 UTC 2026-11-26, asked whether Combat one tap inside the
  Bro menu is enough or stat points should be spent on the Bro page itself:
  *"Keep it one tap in"* (card UI3's facts; v2.3.5665).
- HELD (#2406 UI3-hud, 8042b993): the card's own dodge "the HUD drawn under
  `?hud=0`" is GREEN in `char-hud` and `char-hud-mount` (`CharacterHud.jsx`:80
  `if (!on || !rpg)` -> `if (!rpg)`; replanted by the gatekeeper). Also green:
  "Lv 1" before the record at the component (`:109`, the span without
  `model.ready` and `model.level || 1`). Next jobs: computed keys, spreads,
  an array-alias mount and a dynamic import (eight plants, scratchpad
  rv-pad-hud); the other weapon's "+N" pop keeps its icon with no clock
  (`CharacterHud.jsx`:121).
- #2395 kit, listed. Next jobs (`ui3-weights.test.mjs`): a class through
  `'u2-' + 'raised'`, `.filter().join()`, a props spread, a member lookup, a
  tile under an alias, a named no-op handler (`UiKitPage.jsx`:206, :278);
  `className={className || cls}` (`Group.jsx`:40); `.u2-facts > *` and
  `.u2-fact-*` children; `-webkit-text-fill-color`. ItemPage.jsx:101's
  doors to `Ui2Tile size="compact"`: done by #2403 (its row fell).
- #2398 type, listed. Next jobs (`menu-font.test.mjs`): inline `fontFamily`
  in `src/ui/mobile/dash` and `sheet` JSX (`MenuGrid.jsx`:102); folders read
  recursively and non-`.css` sheets; `--ui2-font` held wherever written
  (`src/styles/game.css`, an inline `'--ui2-font'` key); computed keys and
  `.style.fontFamily =`; `ui2-tokens` 10 over every HTML under `src/`
  (`src/quest-harness.html`:10); `CREDITS.md`:27 still lists Merriweather.
- #2405 bro, listed. Next jobs (`bro-hub.test.mjs`): the handed reader's
  `name`/`combat` drawn (`BroLanding.jsx`:78); a face through
  `.u2-bro-strip > *` (`broStrip.css`).
- #2407 combat, listed. Next jobs (`combat-hub.test.mjs`): `flex-flow` and
  rem bases (`combatPage.css`); a branch on an alias of `cat`
  (`WeaponPage.jsx`:139); SharedPage only counted (`SharedPage.jsx`:143);
  `doors` rewritten by a map (`CombatHub.jsx`:66).
- #2403 menus, listed. Next jobs: `menu-tile` and `gear-geometry` read the
  modules only (`MenuGrid.jsx`:110, :127; `GearPanels.jsx`:351, :364);
  `gear-socket`: `kit` through an alias or spread (`GearTab.jsx`:658),
  `BagTile` forcing `kit={true}` (`InventoryPanel.jsx`:1366), a computed key
  or `Object.assign` in a tile's style (`:560`), a border in Gear's override
  (`GearPanels.jsx`:366); `mp-ui3menus`: the gold pill sideways with 1,000+
  gold (`GearPanels.jsx`:382).

## LOCK (71)

- #2397, listed: every card dodge RED in `lockPick` (the card's suite reads
  the pure pick). Next jobs: a node suite over `updateTargeting`'s glue (the
  clock in ms, the push's sign, `?locknear=0`, the held `inReach`;
  `targeting.js`:755, :766, :770, :773); a guard that a tap never writes a
  monster lock outside mode 0 (`BroTown.jsx`:13413: the owner's "No tapping
  in monsters"); scenes for a third candidate 30% out along the push and
  `near:false` with a rival 10% nearer (`lockPick.js`:157, :138).

## KEEP (71)

- #2392 and #2396, listed: sitting 70's two addresses RED unstamped. Still
  GREEN (69's, next jobs): a slash-less folder template and `.join`, now
  reaching `/world/objects` too. NEW: after the door
  (`assetUrl(x).split('?')[0]`, `url.replace('.json','.png')` at
  `wheelObjects.js`:413); a template opening on an expression
  (`${BASE}/icons/...`); `ground-worker.js` built `/world/objects` addresses
  (:1021) and `keptManifest` (:1011); `sheetPage.js` `loadSheetPage`.

## PAD (71)

- #2402, listed. Next jobs (`server/test/pad-skin.test.mjs`): 6b compares
  `padPictures()` by length, not as a set (`padSkin.js`:452); housing.png
  against padArt's `inside` and a rim-colour check (a gold piece under a
  steel name passes); `PAD_ART_VER` (`controlSkin.jsx`:157) still
  '2.3.6641' with all 18 files changed (harmless while `/ui/*` is not
  immutable).

## SHOP (72: #2400 listed at d782aed2, its mend)

- Sitting 71's hold RED in every path (a lost `shop_result`, a re-sent
  reqId, a rejoin): `shop.test` "A LOST ANSWER LOSES NOTHING" (v1 and v2);
  the six card dodges RED again. Next jobs: nothing tests that the phone
  calls the adoption on the quote and the refusal (`gameEvents.js`:460,
  :487: drop either call, green); `shieldAdopt.js`: a gid not added to the
  seen set, one old copy with no gid hiding every twin of its signature,
  the cap check dropped in `adoptStateShields`: green; a shield that comes
  in the mail (`gameEvents.js`:2120 `inbox_delivered`) is added without the
  gid check: send it through `adoptHeldShields`.

## LOAD (72: #2401 held at f56dfa3b, its mend: on main 380317e6 four-lines 1b red)

- HELD by the rehearsal on main 380317e6 (after #2421): merged with main,
  `four-lines` 1b is RED (`src/rendering/systems/entityRenderer.js` 7985
  code lines over its line 7984; it adds about 40): mend: move the worn
  pass's gate (`_wornPassBegin`, `_wornPass`) out of the big file (rule 5).
  Green on main 2bd82b3b. Its review LANDS:
- Sitting 71's plants RED (`maskedBakeWorker.js`:613, :609, :630, :579;
  `bakeKeep.js`:341, :295), `bake-keep.test` 6-7 on the real worker in
  node. Next jobs (`tools/guards/bake-keep.test.mjs`): 6b changes inputs
  only between logins (a memo by sheet+cell in `lookPixels`, or the
  `_numbers.delete` on `lookSheet` dropped: green; two jobs in one login
  would catch both); 6b changes one fixed pixel (every other pixel keyed:
  green); `keptBytes` (`bakeKeep.js`:245) leaving out `px` (green: 7 reads
  the disk through the index's own `b`); `runJob` keeping a frame whose
  belt is pending (green); `bakeWorkerRig.mjs` never detaches transferred
  buffers (`show` kept without `.slice()`: green); `keyFirst` answering an
  error for an unreadable kept value instead of baking again (green); the
  key cut to `KEEP_V` with the version compared by its prefix (green each;
  together an old tab across a deploy writes bakes the new tab is served);
  `?bakekeep=0` ignored in the worker is held only by `mp-bakekeep`:244.
  "Masks within 3 s" (95 s on the box) is LOAD part 3's (part 29).
  f56dfa3b is a status-only push (docs/plan/README.md forbids it).

## UI2 (72: #2408, #2413, #2412, #2415 held)

- #2399 Quests (7c3c6b4a), listed: sitting 71's dodge RED in every
  spelling (W2b); the pinned-card bug mended (dash-nav 3i). Next jobs:
  `quests-ui2` W2b draws only `short: false` (`{short ? ' ' +
  page.who.steps.length : ''}`, a count only when `tight`: green,
  `questViews.jsx`:160, :215); a count in a `title=` or `aria-label`
  (green); `quests-mount` to require QuestPage's `key={questPageAt()}`
  (`QuestDetailPanel.jsx`:113 key dropped: green in the node guards, held
  only by `mp-ui2quests` 5b). The owner's to judge: with A's Rewards open,
  B's pinned card stacks on top, so Back goes to A's Rewards, not World.
- HELD (#2408 Codex, 5acd2917): the card's dodges "at most one when each
  rolls alone" (`MonsterShowcase.jsx`:161 `lootRollWords(true)`) and "the
  same sword with different names" (:59 `nameOf: codexItemName` dropped)
  GREEN. Next job: `itemPageOpen.js` `CODEX_GEAR.iron_torso.kind` 'chest'
  -> 'torso' green (loot-rows L10 checks the sword's kind word only).
- HELD (#2413 Pets, 85710851): the card's dodges "Release with no
  confirmation" (`PetsPage.jsx`:~263 onPress sends `sendPetRelease`
  directly), "a second press of Take out sent while the first is out" (sent
  without `press()`) GREEN; also Sell's `check: () => null`, More room
  bought with no confirm: green. `petPages.js`'s `cost` is read by nothing
  that asks (Ui2Actions ignores `cell.confirm`). Part 31's "storeListPet
  posts /list with no action row" is NOT real (`storeApi.js`:121 through
  `act()`, `actions.js`:442); the note at `traps-economy-social.test.mjs`:728
  is stale.
- HELD (#2412 Ranks, e08554a2, its mend: the fish icon through KEEP's
  helper RED): the card's dodge "'nobody' shown while loading" GREEN
  (`RankStandings.jsx`:221 `loading={false}`), and LIVE: `useFlip`
  (:106) returns `loading: false` and `aceFlipBus.board` starts
  `{wins:[],losses:[]}` (`aceFlipBus.js`:47), so the Coin flip board says
  "Nobody has won a flip against Ace yet." before the answer comes.
- HELD (#2415 Life, 220e6140): the card's dodge "another player's XP shown"
  GREEN (`LifeSkillPage.jsx`:47 `lifeSkillProgress(R, skill, null)`: your
  XP on their page; the How it works door :87 and page :124 the same). Its
  merge with Ranks' mend: systems.mjs (Ranks' list, `lifeProfile` added),
  SYSTEMS.md made again, UI_ARCHITECTURE_V2.md both lines.
- The class, all four: the suites test the rule module, and nothing checks
  the page hands the rule's field to the kit (the roll words, `cost` -> the
  ask, `press()`, `loading`, `who`): one shared jsxMount check would close
  it.

## UI3 (72: #2406 on main 17124fc8 by the owner's 04:49 rule; #2414, #2411 held)

- #2406 HUD (5ecce925) merged ALONE at 04:51 UTC 11-27 by the owner's rule
  of 04:49 (a screen-only change lands on its own green, read after): no bug
  in behaviour found. Sitting 71's plants RED (char-hud 9h, 9i); its card's
  dodges GREEN in new spellings, now its NEXT JOBS: "Lv 1 before the record" as
  a waiting placeholder (`CharacterHud.jsx`:109 `: <span
  className="bt-charhud__lv">Lv 1</span>`, or through `say(..., {n:1})`, or
  a second span reading `rpg.level || 1`: 9i reads only `model.level` and
  the one marked span; mend: render the component with ready false and
  allow only the name); "a quest line that can wrap" (`QuestCard.jsx`:189
  `{ ...LINE_TEXT, whiteSpace: 'normal' }`, :191 a `<br />`: 9e reads only
  LINE_TEXT's declaration). Next jobs: 9c `(xpOn || xb)` in
  `ZoneHeader.jsx`:286's class (green); 9d `export * from
  '@/rendering/characterPortrait.js'` under src/ui/hud (green); 9a/9b
  `rpg['h'+'p']`, `{...{ onPointerUp: open }}` (green).
- HELD (#2414 HUD art, 91a7246c): the card's dodges GREEN at the drawing
  (`hud-art.test` reads `hudArtModel` only): the pill showing the combat
  level (`HudArt.jsx`:142 `art.level`), the badge reading the weapon's
  level (:135 `art.weaponLevel`), "1" in the badge before the record (:135
  `: 1`). Mend: read HudArt.jsx's tree (`[data-charhud-lv]` `art.ready ?
  art.level : ''`, `[data-hudart-pill]` `art.ready ? art.weaponLevel :
  ''`). Next job: `rpg["h"+"p"]` drawn (green).
- HELD (#2411 Own plate, 6b99b2df), by the rehearsal: merged with main,
  `four-lines` 1 and 1b are RED (`src/rendering/systems/entityRenderer.js`
  8025 statements over its line 8008, 7997 code lines over 7984): the PR
  adds 33 lines to the big file; mend: move them into `ownPlateFx.js`
  (rule 5). Its HUD art sibling #2414 merged with main turns `char-hud` 9i
  RED (the art form's Lv outside `model.ready`).
- #2410 Purse (59b965bd) LANDS by review; #2411 by review too, but for the
  red above. Next jobs: `top-gold.test` to read
  `topGold.js`'s tree so the number is only `S.rpg.coins` (:68 `S._purseGuess
  ?? c`: green; `topGoldOn` memo never re-read: green); `own-plate.test`:
  the factory builds the pill only under `_ownPlateOn`
  (`entityRenderer.js`:7071 unconditional: green), the Texts destroyed
  (`pill.removeChildren()` before destroy: green). #2411's diff against
  main has nothing under `.github/`.

## PAD (72: #2409 on main 5b30c929 at 56287163, by the owner's 04:49 rule)

- The card's dodges RED (`pad-steel.test` 1f, 1g, 2d, 2e, 3d, 4d). Next job:
  a spread override after the literal line (`AbilityButtons.jsx`:339
  `...(kind==='whirl'?{metal:undefined}:{})`) green: render Skin for an
  in-tier Whirlwind and Bash and read `data-metal`. `mp-padskin` 6d is the
  slow box by reading (wall-clock 600 ms waits, the held page delaying the
  press past pressGate's window: `ShieldButton.jsx`:890-897).

## The fast lane read at sitting 73 (v2.3.5667; finish.md part 8)

Each landed alone on its own green; read afterwards on the top model. Two
bugs in behaviour, mends owed on `main` (told to the owner at the top of the
list); the rest are each card's next jobs (plants green in its guard).

- **UI3-corner #2419, A BUG (behind `?ui2=0` / `?oneband=0` only)**:
  `src/ui/mobile/QuestCoach.jsx`:780, first step 5's fallback
  `[data-nav="hero"]` says "Your quests are in the Menu." but with the old
  frame (the HUD on, the line gone) that is the old rail's "Bro" button, the
  Quests button beside it; sideways under `?oneband=0` the rail is hidden at
  rest, so the step never measures and the Login Key waits until the band
  opens. Next jobs (hud-corner.test): `hudCorner.js`:93 `cornerQuest`
  untested (`hud || questLineNow()`, `&& false`), :59 `_want = true`;
  `QuestCard.jsx`:137, :181 both 'line' branches dead, :120 `data-questline`
  never written; `hudColumn.js`:17 a fixed +44; `BottomDashboard.jsx`:1190
  the Quests ready dot removed; `game.css`:2573 single quotes or `:root`
  keeping +44; `CharacterHud.jsx`:92 `data-charhud-box` renamed.
- **PAD part 13 #2425, A BUG**: `src/ui/BroTown.jsx`:11801-11803, `bE`
  returns at `if (!t) return;` before :11858's `handleRBtnRelease('b');
  discLift(...)`; v2.3.6548 moved the latch's release above that lookup ("a
  150 ms tap's lift missed it there"), the stick's lift was not moved: on
  that miss a held bow or staff keeps `S._aiming` and `autoAttack` (the bow
  keeps loosing through `stickLoose`) until the next press. Next jobs
  (ranged-stick.test): a computed-key second writer of `S._discKind`
  (`aimMarks.js` `S[_DK]`; a joined key in BroTown.jsx); after a live switch
  to a mouse a stale 'stick' kind skips the bow's sight gate until the next
  disc press. Card dodges (a) to (j): RED.
- UI2-equipgreen #2418 (equip-look.test): the 94% scoped to Gear's root
  (`gearPanels.css`:94); a pale title rule ungated or unscoped; `opacity:.25`
  on the head; `equipLook.js`:28 `_on = true`; the Bag tinted
  `--ui2-green-face-0`; `.u2-slot > img` 94% reaching every kit slot; a
  token alias on `.is-storage`; an ungated `.u2-pane.is-worn` background
  (green under `?equiplook=0`).
- UI3-tutor #2420 (tutor-clear.test reads the pure rule and a call in each
  style only): a new message at `bottom:160` / `top:520`; the toast's
  `tutorOver(...)*0+14`, InstallHint's `Math.min(12, ...)`; `tutorSpot.js`:26
  `padNow(false)`, :28 `hi:0` and the tier dropped, :69/:83 coachClear's
  answer dropped, :79/:81/:108 the ceilings dropped;
  `ControlsTutorial.jsx`:320 cardAt's top dropped; `guideArrow.js`:490, :497
  the lift never applied; `bottom: TIP_B` and `['bot'+'tom']`.
- EN-deathshadow #2421 (frame-foot.test): `entityRenderer.js`:8045 a number
  for one monster (`_variantKey`) and the mirrored case (`scale.x < 0`);
  `zoneTextures.js`:194 the last frame (`i === 0`), :159 the recoloured
  strip losing `feet`, :434 the packer's foot in crop coordinates;
  `casters.js`:190-192 the walk shadow moved.
- LOAD part 3b #2423 with #2401 (sparelater.test): the screen still waits
  (`pixiRenderer.js`:185 `upload` awaiting `whenSpareSetsBaked`); the spare
  sets never bake (`entityRenderer.js`:3803 `continue`; `spareTime.js`:22
  never resolving); laterJob's check `() => true` (:3868); `spareTime.js`:13
  `!sw('sparelater') || true`, :40 `laterBreath <= 40`; a destructure rename
  (`pixiRenderer.js`:176/220); the spare sets started before the world
  (:213). #2401's hold (four-lines 1b) is CURED on main (7992 of 8008); its
  readers' plants and the store's three: RED.
- PAD part 12 #2424 (stick-zones.test): under `?fullpush=0` the "Not enough
  energy!" words once, the reach setting the usual stick's top walk and the
  two-button walk (12i checks the sprint only); `stickLift` handing
  `rimSprint` 0.8 (10g/11c run under `?fullpush=0`; 12 never lifts). Its
  only file under `server/`, `stick-zones.test.mjs`, imports no worker code:
  no deploy.

## The PRs of sitting 73 (their next jobs; none holds)

- UI2-codex #2408 (loot-rows.test, L7 a text match): `MonsterShowcase.jsx`:51
  `shared: killRollLive(S) || true` / `Object.assign(.., {shared:true})`;
  `import * as LR` overriding `roll`; a local `codexItemName` in `lootOf`;
  the row drawing `{r.key}`; at the page (the rule suites read the rules
  only): loot for an unmet monster, met at 0 kills (`CodexPage` `countsOf`),
  a roll range or "common" or a Health fact in a row, the Loot door's count
  `rows.slice(1)` (:61), Found without shardcrack / `metOf: () => true`,
  "Wheel" in Habitat, doors for an unmet monster.
- UI2-pets #2413 (pet-pages.test sees direct calls by name only): Release
  sending through `const rel = sendPetRelease`, a `.bind`, an import
  rename, `PB.sendPetRelease`, `Object.assign(face.release, ..)`,
  `Reflect.apply`; a second send from `usePress`; Take out through a
  `setTimeout` or an aliased `go`; at the page: a rarity tag, Sell's reason
  `check: () => null`, More room at 120, the journal count from the list,
  the first pet as companion, `who` dropped, "No pets yet" while loading.
  Sitting 72's "bug" (Release unasked) was the suite's blindness: on
  85710851 the page already asked.
- UI3 own plate #2411 (own-plate.test): `ownPlateFx.js`:59 / :69 `on &&
  container._never` (ownPlateBuild untested); `entityRenderer.js`:11661
  `ownPlateSync(display, false, ..)` in the peer update; :14903 hiding
  `_hudHpBarFrame` beside the call (the guard reads its body only); the HP
  bar or skull hidden through a computed key or alias; `pill['visible'] =
  false; return;`; `nameDrawn` renamed or read as `OP['nameDrawn']` every
  frame, `.bind`; `Object.assign(pill, {visible:false})`, `const p = pill`.
  Found: `src/state/render.js` has no `_camFollow` row.
- UI3 HUD art #2414 (hud-art.test 6i reads HudArt.jsx only):
  `CharacterHud.jsx` `level: model.ready ? model.wLevel : null` puts a
  weapon's level in the badge (mend: an ALLOW row for `<HudArt>`'s `hud`
  prop, or hudArtModel ignoring `hud.level`); a CSS `:empty::after`; the
  titles say "Tap", not `deskWords()`; mp-ui3hudart lost the group against
  the line under `?questline=1`.
- SHOP part 2 #2426 (gear-adopt.test holds wsClient's call by its shape and
  never runs it): `!sw('gearadopt')`; `S.rpg` for `S`; `null` for
  `getEquip` (dodge (g) at the call); the call inside `if ('armor' in
  payload)` or before the worn slots; the push census reads literal forms
  only (`Object.assign` into `S.rpg.armorStash`, `.push.bind`,
  `Rr['armorStash'].push`) and inserts only (a splice in `gameEvents.js`);
  a worn armour piece with NO gid against an echo copy with one, untested.
  What a player meets: the mail's shield piece is refused when its gid is
  already held (stays on under `?gearadopt=0`).

- UI2-ranks #2412 (ranks-ui2.test; W6 matches the source text): sitting
  72's bug is gone (`ranksPage.js`:416 `rankAnswer`, `RankStandings.jsx`
  :116-121 `FLIP_UNANSWERED`); green: useFlip `Object.assign({}, .., {waiting:
  false})`, useSpin renaming `waiting` away, useSpin `|| {}`, useFish `??
  {boards:{}}` (the last two say "nobody" before the answer); the fish icon's
  path (:173 `assetUrl`) is held by mp-ui2ranks 4e only.
- UI2-life #2415 (life-profile.test): a module-level wrapper
  `(r,k) => lsp0(r,k,null)` under a renamed import; `{ who: whose }` plus
  `const who = null` (C1 skips the page); a second How it works door without
  its mark. On another player's page the guild line opens your own Guilds
  page (`LifeSkillPage.jsx`:86-88). "Not shared" where the worker sent no
  levels is the card's reading 7 (no number invented); whatever builds `who`
  later passes the Ranks row's levels as `lifeSkills`.
- UI2-feats #2417 (feats.test reads the rules and four imports; feats-mount
  the mount): at the pages, `FeatsPage` `ap.loading && false` (AP 0 before
  the record); `JourneyPanel` `false ? careerCards(R)` (Duels Won back);
  MedalTiers and QuestHistory drawing another player's as yours (`who !=
  null` false); the medals' lock removed (MedalTiers, MedalPage); the "not
  known" note removed; in the rules, `featsTiers` `has(a.n)`, `featsGallery`
  `has(a.n ?? {})`, `featsMedal` `Object.assign({}, prog ? {got:true} : {})`
  (F7's data carries `n: {}`); AP from `rpg.achievementPoints ?? null`. Its
  merge of Life (c20a2470): nothing lost or doubled.

## The PRs of sitting 74 (card UI4's stack; their next jobs; none holds)

The card names its dodges for PR 1 only (all RED on c72125e7). The plants
below are the review's own, read from the card's lines for PRs 2, 4 and 6:
the next jobs of card UI4 (finish.md part 8), held to at the next review.
- UI4-kit #2429 (ui4-roles.test): `intent={undefined}` counts as named;
  `intent={COMMIT}` / `{'com'+'mit'}` with no handler; `onClick={noop}`,
  `onClick={(()=>{}).bind(null)}`; an info fact given `{...tapProps}`; in the
  kit, `const h = onClick; if (h) return <button>` (Facts.jsx); `import
  {Ui2Action as Act}`; `Ui2LevelTile` with no handler (G3/R3; also green in
  ui3-weights).
- UI4-look #2431 (ui4-look.test L4, ui2-tokens.test): deleting
  `.ui2.ui2-v17 .u2-bv-pts` (sheet/broV17.css:44) or `.u2-lt-cue`
  (kit/levelTile.css) puts the point's cue back to commit gold (L4 lists
  three selectors only); an unlisted `font-size: 11px` in broV17.css (suite
  17 reads the list's form only); a gold `background-image`, `rgb(228,186,104)`,
  `--ui2-v17-select-edge` as a go face; a V17 rule in src/styles/ (L reads
  src/ui only); an inline `['--ui2-v17-'+'adjust']`; a spread copy of UI2_V17.
- UI4-bro #2432 (bro-v17.test section 8 reads the rules, not the page): the
  weapon tile pushing broCombat (BroV17.jsx:173); `say(SAY_CH,'charPage.'+
  'combatLv')`, `{S.rpg.level}`, `{S.myName}`; `held={w.hand !== 'none'}`
  (:171); `sharedHeadline(R).hp*1.4`; the strip skipping `journey` (:200).
  LATENT (no road opens it before the directory's step 9): another player's
  Bro draws the viewer's own DPS and Max HP (`factsOf(R, hand.held)` reads
  S.rpg, BroV17.jsx:78-84, 121, 194) and drops "<name>'s Bro".
- UI4-gear #2433 (ui4-gear.test F1/F2/F4/G3 by text): rows hand-rolled with
  one Ui2Comparison head (GearPanels.jsx:251); `const why = !on && ..`
  (:279); a later clamp rule in itemPage.css (F4 reads the first); the call
  site passing `{v17:true}` (:401); `!on || !topGoldOn() && false`; the gap
  span `display:none`; `lower={false}`; `intent={undefined}` on Equip;
  `v17GearOn` forced `_on = true`.
- Still green from sitting 71 (no mend claimed): `'u2-'+'raised'`
  (ui3-weights), `.u2-bro-strip > *` (bro-hub).
- mp-ui2bro 9 and mp-ui2frame: the stack's changes read honest (9 asks for
  rankViews.jsx's face and "<name>'s Bro", runs on `v17bro=0`; ui2frame's
  wait 6 s to 20 s, no assert touched).

## The fast lane read at sitting 74 (finish.md part 8 rule 4)

No bug in behaviour in #2428 (PAD part 14), #2430 (UI4-fit), #2434 (the
Leaderboards' headers); condition 1 held for each; ranged-stick-lift and
v17-wide plants RED.
- UI4 (#2430): `docs/shots/v17fit-table.md` "entries a row" reads
  "undefined (undefined)" in 70 of 98 rows (kept from a run before
  `perRow`): re-run `mp-v17fit` whole. `src/ui/kit/UiKitPage.jsx`:48 reads
  the unstepped `BAND_ASSEMBLY_MAX_W` (840 on a 1280 laptop, the game 480;
  the `?uikit` page only).
- Ranks (#2434): `tools/qa/mp/mp-ranksheads.mjs`:56-63 never flags a wrapped
  door word spilling below its tile (sideways 72-82 px page; unverified).
- STILL OWED on main (sitting 73): `QuestCoach.jsx`:780, step 5 under
  `?ui2=0` / `?oneband=0` rings the old rail's Bro (`BottomDashboard.jsx`:619)
  beside a Quests button.

## The fast lane read at sitting 75 (finish.md part 8 rule 4; v2.3.6880)

Seven merges read on the top model at main 46740533; condition 1 held for
each. The BUGS IN BEHAVIOUR are mends owed on main (the list's top, the
orchestrator's): `Menus3Power.jsx`:165-185 (a late point re-sent by the
next Apply), `menus3Wire.js`:190-199 with `dashNav.js`:115 (the ticket
reopens Quests after the band's Menu), `deskKeys.js`:76-80 (I, P, L, K, U, O
open today's pages beside the panel), `Menus3Gear.jsx`:44 and
`WorldMapOverlay.jsx`:225 (z 45 over the drawer's 40, `game.css`:7308; by
reading), `bigHud.js`:64 (`swValue`, never `sw()`: `?padskin=0` still
grows), `Menus3Power.jsx`:272-280 (a stale "refused" note). No card named a
dodge for any of the seven; every plant below is the review's own.

- UI4 (#2435, Combat): green in combat-v17 and combat-hub: `WeaponPage.jsx`
  `plus={self}` and `attrTemplate.jsx` `plus || mark === 'weapon'` (a "+" at
  zero points); `SharedPage.jsx` rule words fixed to `ruleEvery` under
  onelevel; `SharedPage.jsx` openAttr spending with no preview;
  `Object.assign` of the held weapon's pool into `shared`;
  `CombatHub.jsx` `doors[0]` as the Shared door; `attrTemplate.jsx`
  `onOpen.bind(null, attrs[0].key)`; `InfoPopup.jsx` computed `gold[...]`.
  The guard reads the callee, never what a page passes. Cosmetic:
  `InfoPopup.jsx` Spend drawn solid gold while disabled.
- UI4 (#2437, `?bighud`): green in big-hud: `padSpot.js`:57 `bigAttack(...)`
  moved above the off return (`=0` still grows Attack; check 4 a regex);
  `HudArt.jsx` `'--bt-charhud-' + 'height'` (the chips under the bigger HUD);
  `HudArt.jsx` `partyLeft` at today's 8 + 176 + 8 sideways. The grown Attack
  is 2 px over the band (was 11 inside), unheld.
- PAD (#2438, `?comboaim`): green in combo-aim: `playerActions.js`:181
  `comboMon(S, bowRangeMult(...))` (the staff ranged by the bow's
  multiplier; no case has them differ). Unproven: the last target by reach
  alone, no wall test (`comboAim.js`:124).
- MN (#2439, shell): green in menus3-rules: `dashMinBus.quiet` set before
  the off return; `menus3Hit` arguments swapped; People's road to Ranks;
  `menus3On` with `||`; the X without `data-esc` (esc-front, desk-keys too).
  The page wiring (`menus3Wire.js`, `menus3Hit.js`, `menus3Switch.js`) is
  held only by the phone tests.
- MN (#2440, Bag): green in menus3-bag: equip `{ activate: true }`; the
  Weapons count counting holes; `findEntry` by `startsWith`; a header tab
  reopening where left. camera-follow's allow (`camera-follow.test.mjs`:206)
  narrow, but no suite reads what `menus3CamShift` returns (plant "shift
  always": green); gear-socket's allow (`gear-socket.test.mjs`:45) narrow,
  no K2b twin for the Bag (the tile dropping `kit`: green).
- MN (#2441, Quests): green in menus3-quests: the quest line's push moved
  before open; the ticket inverted; the Daily door whenever farm orders are
  on; J to the new panel without `?menus3`. deskKeys' import of
  `@/ui/menus3/menus3Wire.js`: cosmetic (three `@/ui` imports before it, no
  suite imports the file, no cycle).
- MN (#2442, Power): green in menus3-power: a double `prog3_allocate`
  (alias, built name, `Object.assign`); unmount no longer cutting the queue;
  `queueStart` ignoring `Q.on`. The suite's `queueStep`
  (`src/game/menus3Power.js`:224, checks 5g-5k) is not the page's queue:
  no node suite holds the real one. menus3-bag 7c's dropped half is held by
  menus3-power 7b: honest.

## The PRs of sitting 76 (card MN's Counter stack and the Card; v2.3.6881)

Read on the top model at main 1f27e819. Card MN's steps 3, 13, 13b and 13c
name no dodges by name: the plants below are each step's own rules and the
review's own, so none holds. The Card (#2453) is HELD for a bug in
behaviour (the list's line; `menus3.css`:306 `.m3-card` over Power's
`.m3-card`, :102, `Menus3Power.jsx`:403).

- MN (#2452, #2455, #2456, the Counter): no bug in money. Green in
  menus3-counter: Forge's number not capped by the weapon bag
  (`Menus3Make.jsx`), a bow's or staff's the same (`Menus3Wood.jsx`), the
  Cookhouse predicting the dish into the bag, the amulet's gem predicted at
  the tap; and the review's four: a silence resends once instead of
  stopping (the Bench timer: sitting 75's Power bug), the commit's guard
  reading the render's copy of the queue, not the ref
  (`Menus3Bench.jsx`:125), forge_armor through an alias
  (`const ch = S.channel; ch.send(...)`; 5f matches the text
  `channel.send`), the cleanup that cuts the queue removed
  (`Menus3Bench.jsx`:123). No suite reads `useMakeQueue`; the three phone
  tests never refuse, time out, close mid-run or double-tap. Minor: a make
  landing after the 3.5 s wait says "stopped, k of n" for k+1; Harden and
  Take out read the coins for their answer (`Menus3Make.jsx`:181, :200: a
  market sale in the wait ends it early, Take out's "done" false); the Gem
  Works' 3.5 s against the crack's 4 s pending (a re-tap says "stopped").
- MN (#2453, the Card): green in menus3-card, duel-pending, pet-pages: the
  panel dropping the wager from `cardArgs` (a wagered duel on the Card,
  Accept sending a stake never shown); the duel's yes not today's
  `accept`; party, clan and pet showing the Card under `?menus3=0`; both
  party answers sending accept; an alias with `Object.assign` zeroing the
  wager; a computed key swapping `data-esc` and `data-enter`;
  `onAnswer: accept.bind(null)`. The guards read the rule module only.
  `duel-pending.test.mjs`:117-118 runs the named `accept`, so nothing ties
  the window's button to it (the window's onClick made decline: green).
  `mp-menus3card` never sends a wager, never accepts through the Card,
  never tries the clan, the pet or `=0`. Lost `.bt-inspect` on the duel and
  clan cards (the wheel cycles weapons under them, `BroTown.jsx`:13351;
  `PinCards.jsx`:52 blind); the party mark on the full-screen dim pushes
  NmlAskCard's "Attack?" off the screen (`NmlAskCard.jsx`:110, :166). FOR
  THE OWNER: today's party invite blocks nothing; the Card is an inert dim
  at z 42 over the stick (up to 60 s, `gameEvents.js`:5168).

## The fast lane read at sitting 76 (finish.md part 8 rule 4; v2.3.6881)

Sitting 75's six bugs: all CURED on main 1f27e819 (#2445: Power's late
point watched, the ticket dropped by `awayStep`, the gear and the minimap's
button hidden under the drawer, `queueSay` silent after leaving; #2446:
`bigHud.js`:70-79 `r.sw('bighud')`; #2444 and #2454: `deskKeys.js`:81-85).
Condition 1 held for all nine. The BUGS IN BEHAVIOUR are mends owed on main
(the list's top): Power's watch never ends for a point lost in the wait
(`menus3Power.js`:300-331); B then O then the picker shut reopens the panel
over the band's Menu (`deskKeys.js`:84 leaves `_chatTicket`); Chat's Party
tab drops to All when the party breaks (`Menus3Chat.jsx`:268, :289).

- MN (#2445): menus3-power section 8 has no case for a watch that never
  ends. `Menus3Skills.jsx`:117-135: Claim back on after 6 s with the step
  unmoved (a second `guild_quest_turn_in`; today's window the same).
- MN (#2454): `deskKeys.js`:31 two version comments run together
  (cosmetic).
- MN (#2451, Chat and Ranks): menus3-chat never checks the one sender
  (`Menus3Chat.jsx` `sendChatMessage(`, no direct `act('chat'|...)`); no
  case for the party breaking on Party; each send overwrites `bt_chat_lane`
  (the HUD's composer starts on the panel's tab, `=0` too);
  `Menus3Ranks.jsx`:44 redraws every second with no boards (TRAPS §343);
  the composer at the panel's foot not tried on an iPhone under the soft
  keyboard (`ChatBubble.jsx`:404-408), its box 13 px (`menus3.css`:295)
  against 16. Memory: `buffers` 25.4 to 25.5 said in its body; its list of
  what stays in the first script misses `menus3People.js` pulling
  `menus3Chat.js` and its say table.
- MN (#2448, #2450): Feats' Ranks button (`Menus3Feats.jsx`:95) and
  Settings' News row (`Menus3Settings.jsx`:168) still open today's pages,
  not the built People sections.
- MN (#2447, #2449): no bug, purposes met.

## Found (no card's debt)

- FOR THE OWNER (72), a bug on `main` today: the phone's gear bag
  (`armorStash`, `legsStash`, `gearStash`) never reads the worker's echo.
  The worker sends them in every `player_state` (`server/src/persistence.js`:831-834);
  the phone's handler (`src/networking/wsClient.js`:2716) never reads them and
  adds a piece only from the reply that brought it (chest :2172, forge :2430,
  quest :3843, loot :4430, mail `gameEvents.js`:2089). `forge_armor_result` has
  no reqId (`armorforge.js`:115); a re-sent chest open is answered only while
  `_reqRecall` holds it (`dailychest.js`:116-119); a rejoin sends the phone's
  own list and `state_sync` carries no stashes (`gearstash.js` "gearheld";
  `docs/specs/gear-stash.md`:328 lists it open). Cost: a dropped line before
  the reply leaves the piece paid for (5 bars, or the chest) and held by the
  worker but never shown, even after a reload. No card owns it.
  MENDED (SHOP-gearbag, tag 6801): the phone adopts the four lists from every
  `player_state` by id, and every reply's piece goes in by one way
  (`src/game/gearAdopt.js`; `gear-adopt.test`; `?gearadopt=0`).
- A bug on `main` (not reachable by the game's own phone): a join claiming
  one minted shield gid N times keeps one minted shield plus N-1 usable
  "legacy" copies (`gearstash.js` `mergeStashLists` merges claims by
  signature; the shield-claim check should drop repeated gids). Plant: a
  join claiming one minted gid twice (72).
- The 42 px sideways button (72): on the Quests page it was the page's own
  sheet (`questsUi2.css`:80, :82 `min-width:0`), not the kit (its tokens are
  unchanged; `.u2-act` keeps 44 px, `ui2.css`:506-507); main's narrower font
  (UI3-type) made "Map" 42 px; #2399 floors it (:100). Also under 44 px
  sideways on main, by estimate: Gear's summary "Eat" about 32 px
  (`gearPanels.css`:67 `min-width:0`, :70 `padding:0 6px`, :69 `flex:0 0
  auto`; `itemActions.js`:61): card UI2-gear's files. FLOORED by v2.3.7048
  (card TRE part 10): `.u2-gp-sum.is-row .u2-gp-acts > .u2-act` at
  `--ui2-size-touch` (44 px), as #2399 floored "Map". UNPROVEN IN A BROWSER
  (its box could not enter the world): the next sitting, or a box that can,
  measures Gear's "Eat" sideways (844 x 390, 667 x 375) on the preview.
- ~~precheck's [version-tag] WARN "already carry v2.3.N" on a stacked branch
  (72): `tools/dev/precheck.mjs`:437's `git log main..ref` reads the commits
  the other branch shares with this one; :434 skips only an ancestor. Fix:
  `git log ref --not baseRef HEAD`. A tool's debt.~~ Mended by v2.3.7045
  (card TRE part 7): that fix, proved on three local refs (a branch stacked on
  this one no longer warns of the tags they share; a rival on main that
  claims the same number still does).

- precheck's [version-tag] reads every commit SUBJECT on main
  (`tools/dev/precheck.mjs` near :395), so a card that renumbers leaves its
  old number "used" for ever (#2380's mend at sitting 70 failed on one): a
  tool's debt (71).
- `mp-ui2frame` step 2 is red on `main` e4f08ed6 and on the final tree
  alike: the tap on `[data-dash-ctl="gear"]` times out in 6 s (the locator
  finds the `data-key="I"` button). The grip (#2390, sitting 70) moved the
  fold onto DashHeader's Gear tile: card UI2-grip's files (71).
- BUFFERS read 25.0 and 25.2 MB on sitting 71's final tree against its
  25.2 line (#2392's raise): no headroom left (71).

- ~~A merge that adds or changes a file in `server/test/` deploys the
  worker (66)~~: mended by #2380's filter (sitting 70; struck at 71).

- The Deploy worker on c2da80bf failed 14:57 on `login-keys` 12g ("...that
  join is put out and handed nothing": the join got its whole state);
  green in Server CI on the same commit and 60 of 60 under load on the
  orchestrator's box: the test's `tick()` gates or the worker's join
  against a Forget, not told apart (the orchestrator, 61).
- ~~`node tools/dev/state-census.mjs --check` is red on `main` 096d7000
  (`docs/plan/census/state.md` not what the code says: 913 files then,
  1098 now); precheck does not run it (65).~~ Written again by v2.3.7047
  (card TRE part 9) at main 3b68c586: `--write`, then `--check` "the page is
  true" (674 fields, 1878 variables, 1400 files). Precheck still does not
  run it, so it drifts again with every PR under src/: a page to write again
  when card U next needs it, not a gate.
- `mp-onboarding` is flaky on `main` d42e48ac: 5/5 then 2/5 (the intro
  clip's lift, the rail, the first tap), and 4/5 then 5/5 on #2377 (68).
- `mp-heldsweep`'s sample is red on `main` d42e48ac at the ride (`other:
  _sprite` 19.7 ms > 12) and on the final tree once (`screen-check` 16.8 ms
  left no note), then 6/6 on it: the ride station is noisy (68).
- `mp-contextbuttons` 5 ("mode 4: a press of Attack starts the chop, as
  before") is red on `main` d42e48ac (26/27): the press lands on Attack's
  disc and no chop starts in 5 s. Card CT's files (68).

## The PRs of sitting 77 (card MN's Card and Trade, both HELD; the fast lane's #2459 and #2458; v2.3.6882)

Read on the top model at main 26e7365e. Both listed PRs HELD for bugs in
behaviour (the list's lines); the green plants below are each one's next
job, held with the PR until it lands (held).

- MN (#2453, the Card, 1283a461; held): sitting 76's `.m3-card` hold is
  CURED (`.m3-ask*` only). New bugs (the hold): the party invite's
  `data-party-invite` sits on the full-screen dim (`Menus3Card.jsx`:32), so
  `NmlAskCard.jsx`:110 `clearOfTopCards` puts No man's land's "Attack?"
  window off the screen's foot while an invite floats; the no-dim invite
  wears `data-esc` and `data-enter` (`frontControl`, `deskKeys.js`:127): on
  a computer Esc meant for a panel declines it, Enter joins the party.
  Green: `pet-pages.test.mjs`:337 holds only the literal `'yes'` (`if (a
  !== 'yes')`, `if ('yes' === 'yes')`); :322 follows only the name
  `sendPetRelease` (an alias `const go = sendPetRelease`, a computed
  `({r: sendPetRelease})['r']`); nothing guards `PetsPage.jsx`:264's
  `menus3Active()` gate; nothing holds `DuelRequestPanel.jsx` cardArgs to
  `duelRequest.wager` (`wager: 0` green in duel-pending and menus3-card);
  duel-pending 2z (:122) a regex over the file (Accept and Decline's
  onClick swapped: green). The wheel stop (`onWheel`) does nothing: the
  canvas's own onWheel is not its React ancestor (harmless).
- MN (#2460, Trade, bcdafe34; held): no double send, nothing sent after a
  close, the dock or a rejoin; worn gear never in the bag; `?menus3=0`
  Diego's drawer as it was. Bugs (the hold): a late `shop_quote` answer is
  taken for a newer count (`Menus3Trade.jsx`:98-117, `menus3Trade.js`
  `quoteTake`:238 matches key and mode, never qty): the total shown is the
  old count's, the gold review skipped, the commit sells the new count
  (`tradePlan` sends `sel.n`); a double tap on Sell opens the forced review
  and its Confirm (:291, where Sell was, :310) takes the second tap. Minor:
  a `shop_result` landing after a queue's 4 s silence is the next queue's
  first answer. Green in menus3-trade (the page held by text only): go()
  reading `q.on` not qRef; commit skipping the review after "All common";
  a total worked out on the page; noteOk ignored; the subscriber never
  unsubscribed; a worn guard dropped in tap(); a quick-tap sale by a
  computed name `act(['shop', side].join('_'))` (action-door green too).
  `sellRows` is called with no worn list (:150): the protection is never
  exercised at Diego.
- MN (#2459, the mends of 76; on main): all three CURED. Gaps: no phone
  scenario plays Power's watch ending or a reconnect (`menus3-power`
  8v-8z only); `Menus3Chat.jsx` clears the typed line on the party
  road's refusal.
- MN (#2458, the Bag's look, 9d1d13a5; READ BEFORE IT LANDED): a bug in
  behaviour (the list's top): under `?menus3` the top bar's Logout is gone
  (`ZoneHeader.jsx`:223) and Settings opens only from the gear, drawn only
  in the Wheel (`WorldMapOverlay.jsx`:169, :239): in a dungeon or on the
  farm no way to log out. Account's door (`AccountPanel.jsx`:46, :108-126)
  says "Switch Bro" and opens the list of bros when a phone holds more
  than one (the owner, 11-03: "logout ... not switch character"). Minor:
  `menus3.css`:24-30 gives every `.m3-tile` the Bag's look (Codex's
  monster tiles 92 tall, the portrait off centre); :98-108's flat rail
  reaches the Counter's bench tabs and Chat's friend row; the Gear tab's
  empty pet row goes to Pets with no Back to Gear (`Menus3Bag.jsx`:217).

## The PR of sitting 78 (card OG part 4, HELD) and the fast lane read (v2.3.6883)

Read at main 9792d913 and 83f01180 (#2468 landed during the sitting).

- OG (#2466, ATK, DEF and ELO, 8be7a87d; held, its mends a-f with card OG
  part 11): the card's dodges green, the list's lines. Next jobs (not
  holds): `playerSheet.js` `onPlayerSheet`:106 keeps any answer while
  `_asked` is null, and a `busy` refusal replaces a shown sheet (no screen
  reads it yet); `sheetReset()` at state_sync (`wsClient.js`:1672) has no
  `REJOIN_SLOTS` row (the worker re-sends, so it behaves; rejoin-resend §6
  does not see it); the fingerprint (`sheet.js` `sheetFingerprint`) leaves
  out the live flags `_prog3Recompute` reads (a flag flip leaves your sheet
  stale until a build change); `power_sheet` goes to old phones that cannot
  read it; the control's fighter is rebuilt on every cold `sheetOf` (about a
  third of its ~3 ms); the new wsClient cases orphan acc_state's comment.
  `hardness` and `tierMult` stay public on the sheet (the orchestrator's
  choice, the owner told). power.test steady on its head (3 of 3).
  Re-check at b4e645e9: held by the tick plant (`_sheetOwnSend` in
  `_tickPlayerRegen`, index.js:3347: 2e3 runs 12 ticks, `REGEN_TICKS` 30).
  New hole: the ask gate dropped in `askSheet` (`playerSheet.js`:126) with
  `_asked` set after a good `act()` is green (5i passes: `act()` is false in
  node; no check calls the gate itself).
- OG (#2465, the one Bro tab; on main): BUGS in behaviour owed on main
  (the second message's top): under the default one tab Bro's own rail
  button (`[data-nav="hero"]`) is gone (`oneBro.js` `oneBroRail`:71), but
  the points arrow (`guideArrow.js`:191; its "Tap Bro" words :234 never
  show), the points bubbles (`pointsFly.js`:13) and the quest coach still
  aim at it: the coach's "Your quest" step (`QuestCoach.jsx`:780, "never
  unreachable, so the Login Key still comes") has no anchor when no quest
  card is drawn, and its points tip (:1087) none either; the arrow and the
  bubbles fall to the fold handle. Points opened from a chip
  (`OneBroCard.jsx`:57-69 `_pointsFromOneBro`) and left by a rail tab or
  Close keeps the flag: Points opened later from the Bro page closes the
  whole band on its ✕. Minor: the 'hero' page (P, the face, Ranks' row)
  lights no rail button (`oneBroRailId`:74 is never called);
  `mp-onboarding.mjs`:54 and `mp-pointsfly.mjs`:140 still ask for
  `.bt-navrail [data-nav="hero"]`; `markSkillsSeen` on every Skills open
  (`OneBroCard.jsx`:297). The guard change (dash-nav 2e: 15 tiles -> 16,
  Homestead) is not weaker.
- OG (#2463, harvest on Attack; on main): no bug. The owner's question:
  with a bow or staff in hand, a stick press near a node (no monster near)
  harvests and takes the shot (`BroTown.jsx`:11649-11652 before
  `discPress`; the owner: "keep magic and bow as joystick in place of
  attack"): ask before any change. `ctxHarvestLive` reads inverted to its
  switch's name (`contextButton.js`:68-93).
- OG (#2464, the HUD; on main): no bug. `HudBelow.jsx`'s bars refresh only
  when `CharacterHud` re-renders (mp-oghud checks no bar after a change);
  no bell outside the Wheel (`TapAway.jsx`:178, no minimap rect): a hidden
  chip comes back only in the Wheel; the bell's window reopens after a
  silencing; the quest tracker's x (`left: 100%`) not clamped; the gear's
  open swallowed by a bare catch before the band mounts (`ZoneHeader.jsx`
  :246).
- OG (#2462, the former look the default; on main): no bug.
  `ui2Frame.js`:1, :22 still say "on by default"; two stores (`bt_ui2`,
  `bt_newlook`) agree only because `?ui2=1` clears the first.
- OG (#2467, inspect in the band; on main): no bug. `openInspect` now
  drives the "..." pop-up only: the scenarios that use it no longer play
  the band (mp-dashinspect alone does); `openBandOnBro`
  (`dashInspectServe.js`) under `?onebro=0` or another lit tab unconfirmed;
  `dashInspect.js`:188 `touch()` compares by identity (a redraw each half
  second if the net layer replaces them); the leave check closes on a
  reconnect or zone change. Its three users run on 83f01180: blockasks
  13/13, tradebag 15/15, achvtitle 8/9 (step 4, the forged look's relay,
  no `openInspect`: a red named before in status/UI2-feats.md).
- MN (#2458, the Bag's look; on main): sitting 77's bug CURED (the bar's
  Log out outside the Wheel, `ZoneHeader.jsx`:255; Account says Log out,
  `Menus3Settings.jsx`:179); `.m3-tile` scoped to the Bag. Minor: while the
  world map is open in the Wheel under `?menus3` the bar has no Log out
  and the gear is not drawn (`WorldMapOverlay.jsx`:245 `rect && !open`).

## The PRs of sitting 79 (FRM's dig mask, SPR's pool) and the fast lane read (v2.3.6884)

Read at main a232a979, b8aad154 and 2e5eae4e (#2494 and #2495 landed
during the sitting). Both PRs listed, no hold; every plant below is a NEW
hole (not the card's dodge as written), so the card's next job.

- FRM (#2492, the dig mask, ed3aecb7): clean; both masks decoded apart from
  the bake (136 and 154 plots, every one on commons or town ground, no
  blocked cell, inside the safe edge, doors >= 234 px, townsfolk >= 206,
  walk legs >= 41); the re-bake adds only `WHEEL_DIG` to each spawns file;
  `--check` fails a stale bake. Next jobs: (1) the bake sizes objects from
  the CATALOG (`bake-wheel-spawns.mjs`:1106), the game's walk footprints
  from the MANIFEST (`placing.js`:1230), some bigger: live plot 1142 is
  13.7 px from a hitch, four live and five short plots 21.9-23.4 px from an
  oak, stone or stump (the 24 px rule); `test-world-core.mjs`:1947 shares
  the blind spot; mend before `farm.js` reads the mask. (2) The bit order
  (`1 << (c & 7)`) is checked only by the bake's own `digBit` (:1181): both
  writer and reader flipped stay green in wheel-bakes, mirror-audit and
  test-world-core; PR 2's readers (`farm.js`, the page) need a decoder
  written apart from the bake.
- SPR (#2493, the pool, 15cc0524): clean (no sprint past an empty pool:
  forged `sp`, 500 moves a ms, the 25% gate, STEP_MAX_MS; `sprintpool:
  false` today's billing on v1 and v2; old phone and old worker sprint;
  `sprint_pool` one an empty). Next jobs: (1) `sprint-pool-page.test` §5
  sees only `_poolPhase` writes: a page boolean `S._poolSpent = true` stays
  green (the card, line 80, names §5 for it; the server form is red in §9);
  (2) a computed key `ps['_pool'+'Phase'] =` in `_poolDrain` passes §9 and
  the phase table; (3) §8 calls `_poolWire` directly, never a real
  kept-body join (the v1 join's field unchecked); (4) `sprintpool.js`'s
  header says the worker's player_state corrects an OLD phone's stamina
  bar: on v2 it is a delta and stamina never moves, so an old tab's
  predicted drain sticks until a reconnect (a comment's mend). The owner's
  question: a rejoin or a second tab is a FULL pool (stamina comes back
  from the record, `join.js`:1229): reconnecting refills in about a second.
- SPR (#2495, the 'Sprint' row; on main): no bug. After #2493 the Button
  mode's faded look and "Not enough energy!" (`SprintButton.jsx`:86-100,
  `sprintTiredSay`) still read stamina, not the pool (card SPR PR 3, 7022,
  moves it). `bt_sprint` is a page key (no registry row needed). The
  builder's memory-budget red (sound 20.0 on 19.9, arrival) has nothing in
  the diff: main's flake.
- OG (#2494, the Block button's flash; on main): no bug (the flash claims
  no parry; PARRY_WINDOW_MS pinned by `block-cue.test` 1a, read as text).
  `mp-blockflash.mjs`:197-203 passes 2b as 'sampled' when no raise lands
  inside 100 ms: nothing automated sees the worker grant a parry (the
  owner's phone); `blockFlash.js`:36-38 tells a ball from a wind-up by a
  50 ms guess (cosmetic).
- OG (#2474, ELO; on main): no bug; it left `mp-ranksstyle.mjs`:188 red
  (expects 'Power', the heading now 'ELO', `say/leaderboard.js`:91): the
  TEST's mend, 'Power' -> 'ELO' in that line's first branch (its header
  :9-10 and :201 say Power too).
- OG (#2473, the one Bro tab's mends; on main): sitting 78's two owed bugs
  CURED (`QuestCoach.jsx`:98, :785, :1092 aim at `broNav()`; Points' ✕
  reads one `pointsBack`, `OneBroCard.jsx`:79-91, dropped by
  `HeroExpanded.jsx`:324).
- OG (#2481, Ranks v9.8; on main): no bug. `RanksDrum.jsx`:219 a listbox
  with no keys (a computer has the wheel and clicks); its `touchAction:
  'none'` stops a sideways pan starting on the drum; the directory's text
  10-12 px under the 13 px floor (~455-460).
- OG (#2480, Quests to Codex; on main): no bug; a Codex tap stays queued
  (`codexGrid.js` pendingAt) if CodexGrid never mounts (the ui2 frame).
- OG (#2491, the pad's held faces; on main): no bug; 5c (`mp-twobuttons`)
  checks the same (ring lit only without the controller); in the
  controller only the absence is checked. `padHeld.js`: Jump's face comes
  up on the next poll after `JUMP_REST_MS`.
- OG (#2470, 2x on a phone; on main): no bug (`?res=1.5`, `?phoneres=0`);
  mp-landscape-view edited for the 2x canvas and not run; the canvas's own
  buffer (+2.3 MB on an iPhone, the PR's estimate) is outside mp-membudget.
- LIT (#2486, #2489, lit 2D; on main): no bug (the shape under the
  picture's rows, read on the worker, freed with it; `?lit=0`; a failed
  program falls back flat). The buffers line holds 0.2 MB of room (26.3 of
  26.5): the next monster family meets it. Unconfirmed: the bilinear read
  at a lit page's bottom edge (`paletteTex.js`) staying off the shape rows.
  Lit remains and the fireball baked but never asked for (draw flat).
- Read clean, nothing owed: #2468, #2469, #2472 (no top bar: Log out and
  Settings by More and Account in a dungeon and on the farm), #2475, #2476,
  #2477, #2478, #2479, #2482, #2483, #2484 (a tool page), #2485, #2487,
  #2488 (docs and a read-only simulator; the blocks OG, LIT, PTS, FRM do
  not overlap), #2490. Fast-lane condition 1 held for all 25.
- The reading was a SAMPLE of each card's dodges (sitting 79's lanes, one
  a card), not all.
- Main's own reds seen this sitting (not a PR's): `mp-twobuttons` on
  a232a979 64/79 (2b x7, 2c x2, 3b, 3g, 3h, 6a, 7d; sideways 2), 5c
  green: likely card OG's controller (#2482, #2491), a question about the
  TEST first (TRAPS §177); `mp-doublejump` 11/13 on a232a979 (2, 5) and on
  #2493's head (4, 7): its timing checks red on this box; heldsweep's
  `server-message` hold leaves no note (`holdNames.js` MADE_AS), on main.

## The PRs of sitting 80 (FRM's plots and shovel) and the fast lane read (v2.3.6885)

Read at main e23579d0 and ec4644e5 (#2503 landed at 12:58 UTC, #2507 at
13:31, during the sitting).
Purpose reviews on the top model; the fast-lane readings one lane a card,
each a SAMPLE of the card's dodges, not all.

- FRM (#2500, the town's plots on the worker, 7217a036): clean. The card's
  nine dodges all RED (the save after an await, the turn after the pay, a
  `list()` look, a 0 bit, another's plot, a planted fill, the reach, the
  cap's line, the restart); sitting 79's bit-order plant (writer and
  `digBit` flipped together) RED: `farmspots.js`:80 decodes apart from the
  bake. Forged cells dropped (`digCellOk`); two digs of one cell, one owner;
  three digs at once stop at 6. Next jobs: (1) `farmspots.js`:296: a tired
  `if (op !== 'dig') continue;` in the theirs-branch stays green and lets B
  dig over A's ROUGH plot (every plot is rough after a harvest; §5 tries
  only a tilled one): pin a dig on another's rough plot; (2)
  `farmspots.js`:303: a slot whose `get: () => q` is captured when built
  stays green and gives the cell to the second digger while the room's
  first sector read is in flight: pin two digs of one cell sent together on
  a cold room; (3) the refused second digger in that race reads `nothing`,
  not `taken` (wording); (4) dying is not asked again after the first-load
  await (the farm's `_farmLoad` has the same gap); (5) a restart with
  `farmspots: false` still reads the 16 sectors and releases the player's
  plots (`farmspots.js`:333, `persistence.js`:669); (6) sitting 79's
  catalog-against-manifest sizing (24 px rule) is untouched here: still
  owed before the page draws plots. `cost-guard` counts rows, not batches
  (the save after an await is red only in farmspots §6).
- FRM (#2505, the shovel, b645fa03, stacked on #2500): HELD, a bug in
  behaviour: TWO SHOVELS through the bank. `bank.js`:230-232 `_bankKept`
  keeps only the gathering tools out of the vault (its header, :35-40,
  says why: a `max: 1` grant gives another when the bag has none);
  `farm.js`:688 `have` reads only the bag. Buy (100 -> 80), deposit, buy
  again (80 -> 60), withdraw: `farming_shovel: 2` (the lane's probe on the
  real handlers); farm_1's grant does the same. Mend: `_bankKept` true for
  `FARM.SHOVEL` (also the page's `noBank` list) and a §13 check. Otherwise
  clean: the card's three dodges and the builder's four RED; one synchronous
  run through the `farm_buy` roads; any forged count is 1; 19 coins
  refused; Diego refuses it; death keeps it, No man's land takes it; cap 2
  in `farmspots.js`:112, join.js's line unchanged. Next jobs: (1)
  `farm.js`:692 a price read from the page (`Number(payload.price) > 0 ?`)
  stays green: §13 sends a forged `price: 1` and checks 20 taken; (2) a
  drop, an auction listing or a trade and back gives a second shovel (and a
  second axe, rod or pickaxe: no escrow road excludes the tools, the old
  class; Diego's `toolWhyNot` reads the bag too); (3) with `farmspots:
  false` a forged shovel buy now gets `farm_state {err:'off'}` where it got
  none (the same type: nothing new on the wire).
- SPR (#2503, the pool's arc; on main): no bug. The arc reads only the
  pool (`sprintArcView`), hidden with no pool cap, full and idle, or dead;
  the Button's faded look now reads the pool (`sprintFuel`: sitting 79's
  note CURED); `drawNow` on a 40-step key, no layout read, the svg
  `pointerEvents: none`, hidden on a computer. `sprint-arc` 25/25 (§5 a
  second spent flag, §6 the draw count). Next jobs: `BroTown.jsx`:471's
  comment says "refused for stamina"; check `stickZones.js` `rimSprint` /
  `stickAnalog` ask the pool before `sprintTiredSay`
  (`SprintButton.jsx`:103); the arc has no swimming check (harmless).
- OG (#2498 the arrow, #2499 the HUD in the corner, #2501 the controller
  tray, #2502 Quests with no tab row; on main): no bug. Off-ramps
  `?foldarrow=0`, `?hudflush=0`, `?padart=0`, `?questwords=0` restore the
  old; the arrow and the well picture preloaded; the HUD's `::before` takes
  no tap; every quest group reachable under questwords. Not traced one by
  one: each top-left element under #2499 (a sample). Next jobs (cosmetic):
  `QuestCards.jsx`:194 kind 'active' for an empty list; :289 `choose(null,
  r.id)` leaves `t` unused.
- LIT (#2496 the characters lit, #2504 the ground and water lit; on main):
  no bug (`?lit=0` byte for byte; a failed lit program falls back flat; the
  shape dropped after the bake; nothing per zone; water Wheel-only). Not
  read: tint, hit-flash and ghost under the lit program. Next jobs: (1)
  `litShape.js`:178 `setLitFrame` returns when `!_on`: after a palette
  fallback the look and the water stay lit with a frozen light while the
  ground goes flat (a chip that fails the self-test only); (2)
  `litShape.js`:~118 `whenLitKnown` has no clock: if `setPaletteRenderer`
  throws before `setLitRenderer` or `litNotHere` (`pixiRenderer.js`:404
  swallows it) `preloadLookSheets` never resolves: call `litNotHere()` from
  that catch.
- LIT (#2507, fire glows and the night back on, `?night=0`; on main
  ec4644e5, landed 13:31 during the sitting): no bug. The 40-minute day
  runs by default, `?night=0` holds the Wheel at daylight (today's path);
  the dark is the existing light map; lamps lit only within the view plus
  300 px (LIT.LAMPS caps the shader's list); the fire glow a hot-row mark
  cleared by `giveRow`; remains and the fireball now through
  `loadTrackedStrip`; the 34 shapes re-baked by `tools/art/shape-bake.mjs`
  (not reproduced byte for byte); no worker re-bake owed. `lit-lights`
  18/18. Next jobs: a cap before `lights.push` in `worldFx.js`'s lamp
  block; `forEachWheelLamp` (`wheelObjects.js`) walks every live sprite
  each night frame: its cost in `mp-heldsweep` at night; the 9-read shape
  cost unmeasured on a phone (`mp-phoneframe`); `mp-idlecensus` and
  `mp-heldsweep` with the night on by default.
- Fast-lane condition 1 held for all eight (#2503's, #2504's and #2507's
  `server/test` suites import only page code; #2507 reads worker-free
  files as text).

## The PRs of sitting 81 (PTS's stack HELD; the fish, the shovel, the ground words) and the fast lane read (v2.3.6886)

Read at main d8f2d29f, 0358f5b7, eb3667a7, 7dd7a8a1, 6f743f77, 8139c65e and
1940b51d (#2552, #2554, #2550, #2555, #2557 and #2556 landed at 00:06,
00:36, 00:39, 01:01, 01:29 and 01:50 UTC 12-03, during the sitting). Purpose reviews on the top model (four lanes); the fast-lane
readings one lane a card, each a SAMPLE of the card's dodges, not all.

- PTS (#2506 the six points, 82d72436, with #2514 the pot, fad3a897): HELD,
  a bug in behaviour: the kill switch strands every point. Migration v23
  (`prog3SixRedeal`, `server/src/prog3.js`:799) deals every point into
  `free` whatever the switch says (its own comment: "the free points it
  deals stay spendable there"; six-points.md:270), but the page reads
  `free` only under `caps.sixPoints` (`src/data/prog3.js`:790 on #2514),
  which `sixpoints: false` withholds: a level-40 sword / level-4 bow
  character shows Sword 0, Bow 9, Body 0 (today's rule: 117 and 117), no +
  lights, and the points reset answers 'none' (`pointsreset.js`:140, nothing
  placed). Mend (either): the page reads `free` whenever the worker's block
  carries it (an older worker never sends it: either side still ships
  first; mirror-audit 12b's cap-off check changes with it), or the worker
  folds `free` back into the lane and shared pools at the join while the
  switch is off. Otherwise clean: every write through the points door; v23
  stays unfinished on a failure; the cap on its own line; forged spends
  refused; the card's seven page dodges (mirror-audit 12b) RED; the
  lane's eight worker plants RED but two caught only by a neighbour. Next
  jobs: (1) `server/src/migrations.js`:858: v23's run wrapped in `try {...}
  catch { return false }` stays green in `migrations` and `six-points` (a
  migration that swallows its throw is marked done; any migration); (2)
  PR 2's "26 planted faults" are listed nowhere: write them down; (3) a
  weapon spend taking the first weapon's free points is green in
  `six-points` (red only in mirror-audit); a cap moved onto the long line
  green in `caps-audit` (red only in traps-wire §316).
- PTS (#2520 the partners, 41a7231f; #2528 the numbers, 8b98ec29): clean
  (held only by the stack under them). Each of the six switches off gives
  today's number exactly; the caps on their own lines; no new
  `_applyDamage` caller, the hp clamp through `_hpSet`; the partners read
  only the worker's record; the smoulder always ends, one a target, pvp
  only on a landed blow. Card plants (3c, 6c, 2j, partners 3f, an inverted
  reader) RED; a memoised switch RED; `Object.assign` on hp RED. Next jobs:
  (1) `combat.js`:1697: the smoulder's lane read from the phone's `slot`
  claim instead of `_effSlot` stays green in all seven suites; (2)
  `hitproof.js` `_hitReachPx` stays 675 under `shortranged`: tighten once
  the page flies 300; (3) a `manarung` flip reaches an online player's
  `manaBlocks` only at the next recompute (partners has
  `_partnerBarsCheck`); (4) the owner's question: a flame gem beside a
  non-burning one: a burn and a smoulder from one player at once, flame out-
  burning frost by only +5 a tick.
- PTS (#2532 the partners shown, 8f7c8933; #2541 the short reach,
  a7067d37): clean. Either side ships first; nothing the page works out is
  sent; TRAPS §236 holds (sight and landing read one number, under the
  worker's bound at Range 0 and the top: 750 against 1,046); mirror-audit
  calls the worker's real readers. The card's four plants RED; a BASE_PX
  read once RED; a copied 675 in `projectiles.js` RED in peer-shots 1c (green
  in mirror-audit). The stale Power page (gear changed behind it) is a debt,
  not a bug: the worker pays the same. Next jobs: (1) `src/data/prog3.js`:915
  `prog3RangeMult` dropping `statPartner` stays green (mirror-audit's curve
  pairs have no range row and its short-reach block turns partners off);
  (2) `Menus3Partner.jsx`:267 `partnerOf` dropping `!isPartnersEnabled()`
  stays green (no suite imports it; mp-partners plays only with the cap);
  (3) the meal read prefers the new bread's timer even when expired; a pet
  in its trap reads not out on the page, out at the worker.
- PTS (#2539 the block by the hit, d2ca81e7; #2548 stamina's saving,
  2e705ccf): NOT REVIEWED, not listable: they are siblings of #2532/#2541
  on pts-numbers and meet them in code (`src/data/prog3.js`
  `setProg3DisplayCaps` against #2532's `prog3PageCaps`, `wsClient.js`'s
  caps call, `mirror-audit.test.mjs`, `systems.mjs`): their builder merges
  claude/pts-reach in. Their mp-membudget heap 43.0/42.8/42.3 against the
  42.5 line (main's own #2552 read 43.2 locally): LOOK at the next sitting.
  Draft #2553 (mp-blockhit, unproven, not for merging) runs with them.
- PTS's merge order: #2514 (pot) and #2520 (partners) are siblings on
  pts-six and conflict (docs/plan/status/PTS.md, caps-audit's allow list):
  the builders' order fails at #2520. Written out at sitting 81 (tree
  5775d34a on d8f2d29f): six, pot, then partners (PTS.md theirs; caps-
  audit: pot's sixPoints-gone comment + partners' row), numbers
  (`wsClient.js` import: the pot's line with `setMilestonesRetired` ->
  `setProg3DisplayCaps`; caps.md `node tools/dev/caps-census.mjs`), shown
  (the import without `setProg3DisplayCaps`; caps-audit both rows gone;
  UI-DESIGN-NOTES both sections; caps.md again), reach (`src/state/data.js`
  `_shortRanged` then `_sixPoints`; caps.md again). Precheck on that tree
  with #2538, #2529, #2505 on 0358f5b7 (tree 70920bac): 0 FAIL, 5 WARN.
  Best: the builder merges pts-pot into pts-partners so the stack is one
  line.
- FRM (#2505, the shovel, bbe1c27a): LISTED. Sitting 80's hold CURED
  (`bank.js`:238 `_bankKept` true for the shovel, a §13 check; the mend
  removed: `farmspots` RED, 4 checks). The drop route (buy, `item_drop`,
  buy, pick up: two shovels, `itemdrop.js` `_handleItemDrop` refuses no kept
  tool; the axe the same on main) is sitting 80's next job (2), not a hold:
  mend `_handleItemDrop` refusing `this._bankKept(ask.key)` and a §13 check
  (it cures the axe too). The trade window (`trade2.js`:368) has no tool
  exclusion either (read, not run).
- OG (#2529, the fish weighed at the catch, de4ebdb7): LISTED, clean. An
  ordinary catch writes nothing; a best's log put before `harvest_credit`;
  the board only when it places; the weight the worker's; switch off is
  today's path. Plants P1-P9 RED (a deferred save, a phone's weight, a
  computed cap key, an alias gate). Part 37 is not in OG.md: write it. Next
  jobs: (1) `gathering.js`:1663 `fishCaught.g = swipeFp.g` (a weight inside
  a trusted `claim` field) green in `fish-catch-weigh` and `wire-hostile`
  (§6a dresses top-level fields only); (2) `fishlog.js`:266 an alias read
  of the wrong flag green (no suite writes `fishcatchweigh: true`).
- ART (#2538, the eleven ground words, 93849717): LISTED. Only
  `placed.js`'s four hashes change; nothing under server/; no deploy.
- FRM #2510/#2526 and TRE #2508/#2523: NOT REVIEWED; each conflicts with
  main (FRM: `server/test/picture-door.test.mjs`,
  `src/rendering/preloadAnimations.js`, `src/state/skills.js`; TRE:
  `tools/dev/tag-blocks.json`, `tools/guards/lib/wheelBakesSeen.mjs`, and
  `placed.js` once #2538 lands: a re-bake of both Wheels): their builders
  merge main first. #2526 had no workflow run: dispatched by hand at 00:05.

### The fast lane read at sitting 81 (finish.md part 8 rule 4; a sample)

Condition 1 held for all 35 (#2556, OG 39 job 2, the framed map, at 01:50:
clean; debts: `mp-wheelmap.mjs`:130 now plays `mapframe=0`, so the framed
default is played only by mp-questlines and mp-minirejoin (not on a PR),
sideways only with QL_SIDE=1; `WorldMapOverlay.jsx` minimap onClick ignores
a real tap within 0.8 s of the world coming up; #2557, LIT's body sheets, at 01:29: clean; a
debt: `playerSkins.js` `fullSheetSpared` is asked once at the look's load, so
the Test panel's `lookpalette`/`lookarmour` flipped live, or the program
latching off after the lift, shows the default skin a few frames while the
spared sheets bake lazily; #2550, ART 6's run frames tool page, landed at
00:39 UTC: tools and docs only, nothing the game loads: read by its files;
#2555, LIT 19, a computer's fire-lighter and shield lit, at 01:01: clean, its
four grown lists each true: the two look sets are offline-bake loaders the
game never imports, their sheets awaited behind the loading screen
(`preloadAnimations.js`:405); words-census's `src/rendering/lookSets/`
exemption is broad: a later set that draws words would hide, a debt to watch). Clean: #2511, #2517, #2518, #2521, #2524, #2554 (OG;
#2554 landed at 00:36 UTC during the sitting: the coach's hold no longer
paints the left stick in the controller, likely meant);
#2512, #2516, #2519, #2525, #2527, #2531, #2537, #2540, #2543, #2547, #2552
(LIT); #2522 (STL: no re-bake was owed, the plan's changes only under
`?stalltown`; wheel-bakes green on main), #2533, #2534, #2536, #2551 (ART).
- OG #2515: A MEND OWED ON MAIN (words): `QuestCoach.jsx`:619 says "Tap the
  arrow." at the sideways chip, which now shows the plus (`guideArrow.js`
  follows it; the coach does not).
- LIT #2530: THE OWNER'S QUESTION (TRAPS §305): removing the x32 in
  `wheelGround.js` emberPiece (:58, read at :499) turned ON the Flame
  Fields' glowing lava ground, never seen, by day too; `?litfx=0` does not
  remove it (only `?lit=0`), though the body says it turns off "all of the
  above". Ask the owner; if no, gate :499 on `!sw('litfx')`.
- OG #2535: `characterPortrait.js`:~1258 one 10-14 ms `getImageData` of the
  768 px figure on a look change in play, not in `held-budget.mjs` (band it
  or list it); `.bt-hudframe` `touch-action: none` on purpose (TRAPS §229:
  say why in the notes); mp-hudframe never run.
- LIT #2544: batch-sheen-lit not measured on a real Windows/Mac chip (it
  has a self-test and falls back alone). #2546: `paletteLoad.js`:~220
  counts a ground twice in the QA stats under `?litfx=0`; the lit floor
  has no mipmaps (by design).
- ART #2542: `tools/art/bro-test-sync.mjs --check` reports 2 STALE copies on
  main (`public/tools/bro-test/game/src/game/switches.js`, `tables.js`,
  likely #2522's form): nothing flags the drift; re-sync. #2545: no
  `?name=0` for the Ground Studio's shared 96 colours (a tool, not the
  game: only `bible.js`'s `PAIR`).

## The PRs of sitting 82 (PTS's stack of eight LISTED; the trees and the farm NEXT) and the fast lane read (v2.3.6887)

Read at main f1935881, e74c681b (#2566, 04:24 UTC), 63a090ee (#2565,
04:48 UTC) and c2a5d17d (#2567, 05:34 UTC 12-03). Purpose reviews on the top model (four lanes); the
fast-lane readings one lane a card, each a SAMPLE of the card's dodges.

- PTS (#2506 to #2548, the stack of eight): LISTED. Sitting 81's hold
  CURED: `src/data/prog3.js` `prog3FreeBy` reads `free` whenever the
  worker's block carries `freeBy`; with `sixpoints: false` a v23-dealt
  level-40 sword shows and spends 234 (page = worker), a reset after a
  placement deals 117 and 117, a flip on and off again keeps placed +
  unspent = 6 x (level - 1); the old bug planted back is RED in
  mirror-audit 12b(b) and 12b(c) (12b(d), the reset, places through the
  worker: green under it). JUDGED not a hold: the spec says points minted
  stay spendable and the migration reads no flag on purpose; but the
  switch off is NOT exactly today's game: one pot of 234 for Sword or
  Body (up to 234 into the sword's attack, today 117) until one reset
  brings back today's two pots for good. Next jobs: (1) if the owner wants
  the switch exact, the worker folds `free` back into the lane and shared
  pools at the join while `sixpoints` is off (`server/src/prog3.js`
  prog3SixRedeal / `_sanitizeProg3`); (2) mirror-audit 12b(d) to place
  through the page's reader too.
- PTS #2520, #2528, #2532, #2541 since sitting 81's heads: only the named
  resolutions (join.js caps each on its own line; the wsClient import;
  caps-audit rows; UI-DESIGN-NOTES both sections; data.js ledger order;
  caps.md regenerated: its hand-judged `sixPoints` row now reads "? not
  judged yet", stale after the mend anyway: judge it again).
- PTS #2539 (the block priced by the hit, d3cf8f8b): clean in behaviour.
  Every blocked-hit price through `blockhit.js` `_blockHitCost`; with
  `blockbyhit: false` main's `max(1, round(cost x Bulwark))` at all three
  sites (hits.js `_hitStopped`, the duel, pvpextras `_strikePlayer`); no
  hp write, no new `_applyDamage` caller; the cap on its own line
  (join.js:2145) and in CAP_GATES. The card's eight dodges RED. A FLAKY
  TEST it brought: `server/test/blockcost.test.mjs`:154 (§4) red 2 of 40
  runs at the head (B.stamina = 3 with blockbyhit on and the real
  Math.random: a low roll costs the floor of 2, the guard holds): mend
  first, stamina at or below 2 or the switch off for §4 (it can red the
  deploy run on main: a re-run passes). Next jobs: (1) `combat.js`:2693
  without `_roll0 ||` (a blocked duel blow priced by one roll, landed by a
  second) green: block-by-hit pins Math.random; (2) `join.js`:2147
  `stamBlock` sent with `blockbyhit: false` green (§12 never throws
  blockbyhit off then reads caps.stamBlock); (3) stamBlock moved onto the
  `accuracy:` line green in caps-audit, cap-gates and traps-wire (§316
  pins only the old long line); (4) `src/data/blockByHit.js`
  `stamSavingPct` / `blockCostOn` count a missing shield as 0.8 whatever
  caps.partners says (the worker: full with partners off): the page's
  number wrong then (display only).
- PTS #2548 (Stamina's saving, ebd31388): clean; no written plants: the
  lane planted its design's five (STAM_SAVE_MAX, SAVE_MIN dropped, the
  partner ignored, `stamblock` inverted, the page's STAM_SAVE_K): all RED
  in block-by-hit §12. Write the card's dodges down.
- PTS: `power.test` 1n (`ms < 15`) is main's own: the stack touches no
  power.js; 7.3 ms median on the box at load 5-8 against main's 6.7, so
  GitHub's 15.08 and 15.13 are runner noise at the edge: the line holds on
  the box with 2x room, marginal on a loaded runner: a debt for the suite
  (time by work, or a looser line).  SETTLED v2.3.7104 (card OG): the 20
  scores timed were the process's first, ~9 of their ~10 ms V8 compiling;
  1n now times WARM scores (the median of 9 batches of 10, ~1.5 ms here)
  against a yardstick of plain work timed between them: under 1.0 (0.42-0.47
  here, loaded or not), a score 2.3 times dearer fails, on any box.
- PTS: the owner's "Body full, the held weapon's lane ZERO" (PTS 11's
  SUNBURN, 04:26 UTC): on the stack, v23 deals before the join's
  `_sanitizeProg3` (and the sanitizer calls the deal itself if the
  migration failed open), so a record whose `pool` fell below its lane
  sum is healed once, switch off too; the cost: every placed point comes
  back unplaced. What made `pool` fall below the lane sum on main is not
  traced: a next job for PTS. The owner's screenshots (06:17 UTC,
  claude/pts-sunburn-carrier, docs/design/owner-2026-12-03-sunburn/):
  Sword 24, Bow 24, Staff 9, all six weapon upgrades 0 and nothing to
  spend, Body's 69 intact: if that is the join's trim, v23 on this stack
  is what gives them back (PTS 11 reads them).
- PTS heap on GitHub's memory-budget at ebd31388: 35.5, 38, 38.7, 40.3,
  40.1 MB (top 40.3 against the 42.5 line).
- TRE #2508 (the pines, 919b446d): clean in behaviour, BUT its bake claim
  is wrong: the spawn files differ from main also in `WHEEL_DIG` (the
  long Wheel 136 -> 116 diggable cells, the short 154 -> 130; every lost
  cell 117-188 px from a new pine: `digSpots()`,
  `bake-wheel-spawns.mjs`:1093), and `farmspots.js` reads `WHEEL_DIG`:
  the town has 20 fewer cells to dig (a plot already dug there survives:
  `_farmHubRead` checks only the grid). Fits "no digging under a trunk":
  the PR body must say it. `WHEEL_NODES.commons` 22 -> 59 on both Wheels,
  the first 22 identical (ids kept), the tail 37 pines; one oak a Wheel
  dropped too near a node; spawns, doors, SAFE_R, centre, hash and world
  identical. test-world-core --check: main's own 3 only. No cap and no
  kill switch of its own (`wheelnodes: false` turns off every node, not
  today's game): the owner's question or TRE's next job. #2508 without
  #2523 leaves open grass where the oaks stood: they land together.
- TRE #2523 (the pines seen, 41e76002): clean; THE FOLD (`bSwipe.harvest =
  false` asked before the harvest branch) changes no behaviour
  (`pressWithoutTool` is false whenever `S._btnHarvest` is set, and both
  are written in one frame block). Next jobs: `node-seen.test` 6a misses an
  alias (`hasGatherTool as _hgt` wrapped as `nodeShown`), 6b a computed key
  (`DATA['hasGather' + 'Tool']` in `nodeBlockEllipse`); mp-townpines
  presses no E.
- FRM #2510 (the town's plots seen, 9c336d22 by its own commits) and #2526
  (working a plot, 34025df1; now da1b8adc, the folds not read): clean.
  Another's plot draws as soil and crop only, no step offered
  (`plotChoice` null; the worker checks ownership from session.id,
  `farmspots.js`:296, no await between target and op); the out row's
  `at` a docs string; farm_spots in the direct switch; the page's copy a
  Map. Plants RED: another's plot offered a step, forged state drawn,
  Object.assign marking plots mine, farm_spots out of the switch, `at`
  set back, farm_look and farm_act sent raw, the cap by a computed key,
  one more statement in BroTown. Next jobs: (1) `townOn` / the renderer's
  `on` forced true (switch off still draws and offers Dig) green: a
  switch-off part in town-plots or mp-farmanywhere; (2) the shovel row
  gated `>= 1` not `>= 2` green (TRAPS §9); (3) `preloadTownPlotArt` off
  the loading screen green in preload-census; (4) E's `data-key` off the
  town step button green in desk-keys; (5) after a `farm_spots` `off`
  the page sends farm_look every 8 s while in sight: stop on `off` until
  the next socket; the plot pictures (~1.4 MB) load at login with the
  switch off. mp-farmanywhere 2h was the TEST (it tapped only where
  `elementFromPoint` is the canvas; the joystick zones cover it,
  `TouchControls.jsx`:205-213): mended at da1b8adc, not yet seen green.
- B+C meets A (the PTS stack) in two places, written out for their
  builder after A lands: `src/rendering/systems/effectsRenderer.js` :192
  (A's data import without `hasGatherTool`, with FRM's farmTools; A's
  `bowReachPx` import; TRE's `nodeShown` import: 9715 statements, under
  its 9730) and `src/ui/BroTown.jsx` (A adds one import statement, the
  `rangedReach.js` line; B+C sit at exactly 6916: the join is 6917, one
  over: fold one statement).

### The fast lane read at sitting 82 (finish.md part 8 rule 4; a sample)

Condition 1 held for all eight; no bug in behaviour. Clean: #2567 (OG,
the coach's sideways words: "Tap OPEN." beside the chip, the arrow's
words only where the folded strip draws one: sitting 81's owed CURED;
main c2a5d17d at 05:34 UTC), #2560
(lit-folk), #2559 (lit-kit-phone), #2561 (lit-cape), #2562 (lit-fish: LIT
7's rule was "its sheet carries its drawings unmirrored and the rod",
e1eaa6b45; `_fishMarksArt` builds them unmirrored for south and the rod's
pixels are see-through in the drawings-only sheet: not brought back),
#2564 (lit-uniform: `shadows.js` fully renamed; glint.js's `uColor` is a
sprite filter, not a Mesh), #2566 (lit-pickup), #2565 (the dialogue heads
lit). Debts: lit-fish: a shirt or armour put on in play bakes the fishing
copy then and fetches `fish-south.png` mid-play (its notes say so)
(SETTLED as a choice, v2.3.7106, part 71 on the owner's standing
"continue recommended": LEFT. That load in play stands by LIT 24's
choice; moving it behind the loading screen means baking the 1.9 MB
fishing copy there whenever a shirt or body armour could be worn, the
very copy LIT 24 stopped baking, and a load moved is the owner's call by
the preloading law);
`leaves/entity-look.js`:~686 a `pose === 'fish'` check that is never
true (SETTLED v2.3.7106, card OG: removed; lit-fish §1e). lit-folk: a townsperson met before its drawings' sheet is ready
bakes the copy in play and keeps it (0.03-0.14 MB) (SETTLED as a choice,
v2.3.7106, part 71: LEFT. LIT-23's accepted "the copy draws meanwhile";
the far-from-town step frees it; freeing it at once risks a texture
another townsperson draws, and never baking it hides him until his
drawings land); 2 of 4 townsfolk
checked, standing. lit-kit-phone: sword and sheathed greatsword share one
twin softened at 26 px (the greatsword a little soft lit; written in
`bladeSoft.js`). lit-pickup: `_bodyHeadMarks` sits under the head for one
frame when the head is lifted (SETTLED v2.3.7105, card OG: it moves with
the head, lifted or tucked; lit-pickup §7). lit-dialogue-heads: a cold open hides the
head up to 400 ms (HEAD_WAIT_MS), unmeasured on a slow phone; its
getImageData on opening a window (a few ms) not shown in mp-heldsweep;
the card's mp-phoneframe check not run. STILL OPEN ON MAIN (sitting
81's): `wheelGround.js`:499 lights the Flame Fields' lava by `litOn()`
alone (`?litfx=0` leaves it): the owner's question stands.
- The rehearsal's heldsweep on the stack: 4/6 (town `wrapped` 13.8 ms; ride
  server-message 18 ms with no note) and 5/6 (town `R > J` 16.8 ms), bare
  main 6/6 once: a different unnamed job at town each run (noise, as
  sitting 76 found); a next job for card PH: name the town's "other" jobs.

## The PRs of sitting 83 (TRE and FRM LISTED, MAT 1, PTS's blockcost, ART's plan) (v2.3.6888)

Read at main dbe35eb1 (sitting 82's line A, 18:01 UTC 12-03). Sitting 82
reviewed TRE and FRM clean; this sitting re-read only what moved since.

- TRE #2508/#2523, FRM #2510/#2526: the builders' merge of main is as
  sitting 82 wrote it (`effectsRenderer.js`:192: main's data import
  without `hasGatherTool`, FRM's farmTools, main's `bowReachPx`, TRE's
  `nodeShown`; `BroTown.jsx` back at its line). FRM's folds: e12eb34d
  (`townWork.js` `tickFarmGround` = `tickFarmWalk` then `tickTownWork`,
  one `now` for both where there were two `Date.now()`: no behaviour) and
  9c956fac (`townWork.js` re-exports `startFarmStep`; farmWalk imports no
  townWork: no cycle). 5d2aa37c (mp-farmanywhere 2h) taps where the
  canvas OR a `[data-joyzone]` is on top: the TEST, still not seen green
  in a run by the gatekeeper. #2508's body now names the 20 (long) and 24
  (short) dig cells. test-world-core --check on line 1's tip: the same 3
  failures as main (held attack's gate, Gem Works' tabs, minimap frame),
  none a bake's. Sitting 82's next jobs for TRE and FRM stand unchanged.
- MAT #2571 (v2.3.7140, the matter table): clean. `clothSwing` multiplies
  in the old order, strength 1 for every piece (PIECE_NOTES empty), so
  the cape is bit-for-bit today's; matter-table.test §3's `oldCape` is
  the removed lines verbatim (Object.is over every case); it imports no
  `server/src`. The returned `_SWING` is one shared object: safe while
  `_placeCape` reads it at once; a NEXT JOB if PR 2 keeps it across a
  second call (`entityRenderer.js` `_placeCape`, two capes in one call).
  Its tag-blocks row met TRE's (a two-line conflict): its builder merged
  claude/frm-work in on the gatekeeper's ask (19899ddb), so it lists
  after line 1. #2572 (MAT PR 2) is stacked on it, not this list.
- PTS #2570 (blockcost §4): the bar is min(FLOOR, flat price) - 1, below
  every price either rule charges, and the hit is checked blocked with
  the bar at 0: a light roll can no longer leave the guard up.
- ART #2568: documents only; merges clean after the others.
- `smoke` red on #2523 and #2568: the job runs only by hand
  (client-ci.yml, workflow_dispatch; TRAPS): not a gate.
- The rehearsal's heldsweep: 6/6 without MAT; with it 5/6 (town
  `wrapped > _audioHealthCheck` 19.7 ms once) and then 6/6 on the same
  tree: another unnamed town job (card PH's next job stands). power 1n
  red once more on GitHub (#2571 19899ddb, 17.05 ms): the suite's debt
  (time by work, or a looser line) grows.

## The PRs of sitting 84 (TRE's pines switch, PTS's fold-back, FRM's two, OG's power clock) (v2.3.6889)

Read at main e816cf01; listed on 138722b6 (held by part 72).

- PTS #2583 (v2.3.6991, the fold-back): clean. Every point moved is
  taken from `free` and `freeBy[cat]` and given back as lane (pool,
  poolBy[cat]) plus shared, through five rows of POINT_ROADS; a fold that
  would pass 999 is skipped whole, never cut; `_sanitizeProg3` has made
  free = the sum of freeBy before the join folds; `sxr` is untouched, so
  six points put back on later never re-deals what was folded (the
  builder's choice: they stay in the two pots). Live (six on) it is a
  no-op.
- FRM #2584 (v2.3.7007): clean. An 'off' stops `farm_look` for the
  socket; the renderer's new caps (`townStale(true)`) let it go.
- FRM #2591 (v2.3.7008, kept tools): clean. The four roads a bag item
  leaves its owner for another player (item_drop, trade_window,
  gift_trade, ah_listing; `_escrowTakeItem`'s one caller is the store's
  listing) each ask `_keptTool`; both trade lanes check again at the
  commit. NEXT JOB (FRM): the trade2 STAGE refusal has no plant of its own
  in bag-keeptools (removing the commit's check alone went red, 2c; the
  stage's alone was not tried).
- TRE #2590 (v2.3.7042, `townpines`): clean. Both Wheels' commons hold 59
  nodes, 22 before the pines, 37 pines (`t`, tier 1) after. The page
  ships before the worker: until the deploy lands, caps.townpines is
  absent and the commons' pines follow the tool's rule (drawn to an axe
  holder only) for those minutes: as designed (either side ships first).
- OG #2581 (power 1n by a yardstick): clean; `powerOf` keeps no cache, so
  the warm median is a real score.
- ~~MAT #2572 (fast lane): its merge of main took `src/state/ui.js`'s
  `_btnFree` row without TRE's trailing comment (v2.3.7041's note). No
  behaviour; NEXT JOB (MAT or TRE): put the comment back.~~ Not a debt
  (v2.3.7046, card TRE part 8): `src/state/ui.js` is MADE BY MACHINE
  (`node tools/dev/state-census.mjs --ledger ui --write`; its header: "Never
  type a row"), and no row of it carries a comment. MAT's merge wrote it as
  the generator does, and TRE's hand comment was the slip: put back, it would
  go at the next `--write`. The why of `S._btnFree` lives where it is written
  and read (`src/ui/BroTown.jsx` beside `_monNear`; `src/game/nodeSeen.js`
  `pressWithoutTool`).
- OG #2614 (v2.3.7109, qa-facing's login): `tools/qa/legacy-login.mjs` waits
  for the worker's state_sync (`_serverCaps`) within 300 s; it used to
  wait for `myId && currentZone`, the page's own from boot (true before any
  join). On a slow box the first page of a fresh browser holds its thread
  155-195 s after Play (profiled: native time, Pixi's program setup under
  it), sends `join` only then, the worker closes that late socket, and the
  page never opens another ("Still connecting" for ever). So qa-facing,
  and any qa-* harness whose first page meets that block, reads HONESTLY
  RED in the hand-only `smoke` job until the reconnect is mended (v2.3.7111,
  card OG, the gatekeeper's lane: src/networking/wsClient.js). Then
  tools/qa/mp/harness.mjs enterWorld's same always-true wait (a third PR,
  after the mend).

## The PRs of sitting 85 (FRM's spot fix, STL's Tavern words, TRE's seen test) (v2.3.6890)

Read at main 8dea43b8.

- FRM #2595 (v2.3.7009, sitting 80's jobs 1 to 5 and #2505's price):
  clean; sitting 80's plants (1) and (2) RED in farmspots 14.1 to 14.3.
  NEXT JOB (FRM): `server/src/farmspots.js` a slot's `set()` guard
  (`if (p && p.p !== pid) return;`) removed alone stays green in
  farmspots: no op reaches set() on another's plot today (get() hands
  THEIRS first); pin it by calling a slot's set() straight on another's
  cell.
- STL #2607 (v2.3.7062): clean; words only, no cap or switch needed.
  The page's words became the Tavern in #2604 (fast lane, during the
  sitting).
- TRE #2598 (v2.3.7043): sitting 82's two plants RED (6a0, 6b), and a
  third of this sitting's (the tool through a `window` member: 6b).
- Fast lane (#2599 #2600 #2601 #2605 #2603 #2606 #2612; during the
  sitting #2611 #2604 #2593 #2613 #2608): no finding.

## The PRs of sitting 87 (card ARW's pair HELD; the fast lane's #2640 and #2643) (v2.3.6891)

ARW #2644 and #2646 are HELD (status/Z.md: card dodge 1 green, a one-arrow
volley, an honest double pay, the switch not freeing a connected bow, and
the rehearsal's `player-words` red: 2713 words written in place, line 2710). The
lines below are NOT holds: they wait for the mended pair, and sitting 88
holds ARW to them.

- ARW `server/src/combat.js:2508`: the PvP arrows gate written as
  `kind === 'bow'` (never true) stays green in arrows, pvp-balance,
  pvp-extras, duel, nomansland, anticheat: the gate is tested only by
  calling `_arrowsPvpDry` directly, never through a player claim.
- ARW `server/src/combat.js:1362`: the volley gate given `&& !_hp` (dead
  while hitproof is on, its default) stays green in arrows, volley-chip,
  hit-proof, anticheat: no claim reaches it in a suite.
- ARW `server/src/bowshot.js:254-259`: a paid retreat's claim with no
  relay returns before the arrows check at :265: one free hit a retreat
  at 0 arrows (a script, or an old page; an honest new page refuses).
- ARW `server/src/bowshot.js:194` before `_bowShotCount` at :207: arrows
  are paid before the bow's rate check (20 relays 20 ms apart paid 20,
  landed 3; a script, or bunched relays on lag).
- ARW `server/src/arrows.js:158-163` `_arrowsPvpDry`: one paid arrow lets
  every ranged claim on a player land for 4 s (PAID_MS): a relay-less
  script pays one arrow per 4 s; the suite asserts it as intended.
- ARW `server/src/index.js:6296` (the relay bucket) before
  `_bowShotSeen` at :6315: a relay dropped there is not paid, but the
  page has counted it down; the v2 delta never resends an unchanged bag,
  so the page shows fewer arrows (a red 0 that blocks the bow with one
  left) until the next bag change. A full `player_state` echo one shot
  behind also lifts the badge back by one during a held bow.
- ARW `src/game/arrows.js:163`: a second Carve tap within the round trip
  gets `no-log`, which clears `S._carving` and cuts the first crouch (the
  count stays right).
- ARW `server/src/combat.js:1362`: a bow special claim with no volley
  relay in its window is now dropped whole, where v2.3.3334 rolled it as
  an ordinary hit (a script or an edge; the page relays first).
- ARW `server/src/migrations.js:865` (v24 `arrows-welcome`) reads no
  flag, yet `tools/guards/lib/switches.mjs:130` and the arrows.js header
  say the switch stops the welcome. Schema 24 means a worker rolled back
  from the dashboard refuses the owner's record: the PR body should say
  "use the `arrows` flag, never a rollback". `server/src/data.js:882`
  names a non-existent `arrows.js _arrowsWelcome`.
- ARW `server/test/arrows.test.mjs` firemaking case uses the literal
  `'arrows'`, so it cannot fail on a rename (check 0 catches dodge 6).
- ARW `tools/qa/load/bots.mjs:385`, `bot-lab.mjs:393`: load bots are new
  characters with no arrows; on the new worker their archers' relays are
  refused and claims dropped, so `load.mjs` reads optimistic and
  bot-lab's hit path goes quiet with no failure.
- ARW deploy order: PR 1's worker enforces arrows on an old page that has
  no count, no Carve and no words (after the 100 its bow draws and lands
  nothing; a special still charges its mana). The pair lands in one
  sitting, PR 2 straight after PR 1, as the card says.
- OG #2640 (v2.3.7113): `StatColumn`'s fixed height `h = m.top` with
  `TOP_MIN` 24: three rows and 12 px of gap overflow on a very short
  card; no case feeds a small `bodyH` (check sideways-short and the wide
  computer card in mp-onebro).
- LDB #2643 (v2.3.7220): `src/ui/IntroVideo.jsx:155` sets
  `window.__btLoadBar` and never clears it: the closure keeps the bar
  (about 1,800 addresses and a 400-row log) after the lift. Delete it at
  lift and unmount, or keep it on QA pages only.
- LDB `src/rendering/loadWatch.js` ~86: the observer stops when the world
  is marked; a later `startLoadWatch` (a world marked before IntroVideo
  mounts, or a second mount) never makes `_obs` again, so the bar would
  sit in "download" until the gates settle (the gates are unaffected).
- LDB `server/test/load-bar.test.mjs` 3.1 and 3.3: the `shown` high-water
  guard removed alone (`shown = pct`) stays green; dodge 6 and the
  second-visit and `?loadbar=0` runs are `mp-loadbar`'s only (run it at
  sitting 88).

## The PRs of sitting 88 (card ARW's pair HELD again; #2647 read; the fast lane's four) (v2.3.6892)

ARW #2644 (9eb57ed0) and #2646 (d17bf28a) are HELD (status/Z.md): a
piercing volley's claims dropped (a bug in combat made by mend 2) and the
card's dodge 8 green. Sitting 87's six mends hold (each planted again,
RED). The two holds go to ARW part 4; sitting 89 plants them again.

HOLDS, the mends owed:
- ARW `server/src/combat.js`:1364 (`_arrowsVolleyTake`, `arrows.js`:201)
  and :2510 (`_arrowsPvpDry`): volley arrows pierce with no limit
  (`src/game/playerActions.js`:462 `pierce: true`, no `pierceLeft`), one
  `special` claim a target passed; the gate lands one claim per paid
  arrow and `return`s the rest before `_pveSpecialTake` (v2.3.3334 rolled
  them as ordinary hits). The probe (real `_bowShotSeen` and
  `_handleMonsterDamage`, 3 relays, claims a, b, a, b, a, b): main
  f905145f 6 landed, 1c789034 6, d17bf28a 3. Mend: count per arrow per
  target (each paid arrow hits each target at most once); never back to
  ordinary rolls (3 for 1). Cases: 3 arrows x 2 monsters lands 6, 1 x 2
  lands 2; a PvP one. hit-proof §4's fourth relay (no honest page sends
  one) hid it.
- ARW `server/src/arrows.js` ~:168 `_arrowLostPay`: its
  `if (!this._arrowsOn()) return true` deleted stays green in arrows: the
  card's dodge 8 (the flag off still spending) on the lost path
  (`bowshot.js`:280). Mend: an arrows §8 case, flag off, arrows in the
  bag, a claim with no relay: the bag unchanged.

ADVISED in the same mend (not holds):
- ARW `server/src/migrations.js`:887: MIGRATION_WAIT returns before the
  tut_1 check, so EVERY record at 23 or below waits while `arrows` or
  `bowshot` is off: a record waiting at 23 that hands tut_1 in gets the
  quest's 100, then the welcome's top-up when the switch is back on (up
  to 100 more once the first were banked, dropped or shot: the top-up
  reads the bag only); and every v25+ waits behind it for every old
  record. Wait only for a record owed the welcome (tut_1 turned in, under
  100); stamp the rest.
- ARW `server/src/arrows.js`:114 `_arrowsFlagChanged`: `arrows_cap {on:1}`
  mid-session reaches a player whose welcome waited: the page gates the
  bow at 0 and the worker refuses it until a full rejoin (a kept-body
  takeover skips `_loadRpg`, `join.js` ~:1122). Pay the waited welcome to
  the players online at the flip, or say so in the switch row.

NEXT JOBS (not holds):
- ARW `server/src/bowshot.js`:279: a credited shot keeps its own target,
  so a script's relay pays one arrow for two hits (a lost claim on the
  credit, then a fitting one); measured 10 claims for 5 arrows. Put the
  key in the shot's `ids`, or credit only past the shot's own window.
- ARW `server/src/bowshot.js`:235 / `combat.js`:1364: within a paid
  volley's window an ordinary (`special: false`) claim asks only
  `_arrowsVolleyPaid` (part 2's), up to CHIP_GRANT: a script's 3 for 1
  at ordinary damage.
- ARW `server/src/combat.js`:2510: the PvP gate as `kind === 'bow'` still
  GREEN (sitting 87's; arrows, pvp-balance, duel, nomansland): no case
  sends a bow claim through `_resolvePvPAttack`; the PvP volley through
  `_arrowsPvpDry(…, true)` asking `_arrowsVolleyPaid` also GREEN.
- ARW `server/src/index.js` (the relay): ignoring `_bowShotSeen() ===
  false` (a dry arrow still relayed to others) GREEN: no case relays
  through index.js.
- ARW the wire door passes a relay's unnamed fields: a handler spending
  a bag key the phone names (`payload.ammo`) on `bow_shot` stays green in
  arrows, wire, relay, traps-wire, world-sum, player-roads, bag-door.
- ARW `server/test/arrows.test.mjs` case 6 burns the literal `'arrows'`,
  never `ARROWS.KEY` (case 0 catches the rename).
- ARW `src/game/arrows.js`:141 `arrowsVolleyN` reads the page's count: a
  relay dropped by the bucket (index.js ~:6303) before `_bowShotSeen`
  leaves the page low until the next bag change (sitting 87's, the
  volley now sized by it).
- ARW `src/networking/wsClient.js` ~:2411: `arrows_cap 0` before an
  in-flight carve's `carve_refused {off}` drops the refusal (a tap with
  no answer; a tiny window).

READ, merged on the owner's own word (the orchestrator's account), not the
fast lane:
- #2647 (v2.3.7114) `server/src/quests.js` `_questRefusedEcho` sends the
  bag back on a refusal; deployed 20:52 UTC 12-08. No bug: off with
  `disable_quest_echo`; the same as `cooking.js`:140, `farmorders.js`:279.
- #2645 (src/networking): not read here.

FAST LANE READ (condition 1 holds for each; no bug in behaviour):
- #2624 `?farmearly`: `src/rendering/farmBake.js`: under `?farmearly=1`
  the farm trip's own make also asks its strips one at a time (a slower
  loading screen there); mp-farmearly does not cover it.
  `docs/plan/status/FRM.md`'s "#2624 (draft)" line is stale.
- #2626 `?govsettle`: off is today's (`makeSettle(false)`).
  `docs/plan/status/PH.md`'s "#2626 (draft)" line is stale.
- #2625 stall-town buildings: `src/rendering/stallArt.js`: six sheets of
  about 800x800 under `?stalltown`, about 15 MB in full colour; no memory
  line covers the preview: measure before it becomes the default.
  `docs/plan/cards/ART.md` part 14's status line is stale.
- #2650 the bro on the middle card: `tools/qa/mp/mp-onebro.mjs` checks
  the "left quarter is clear" (`midCard.js` `BODY_SPAN` 0.75) on the box
  only: a worn weapon or shield under the ELO/ATK/DEF numbers (no
  background) is unchecked. `docs/plan/cards/OG.md` part 41's box is
  still `[ ]`.

## The PRs of sitting 89 (card ARW's pair CLEARED; the merge the orchestrator's) (v2.3.6893)

ARW #2644 (e43722be) and #2646 (55c8035d) clear: every hold of sittings 87
and 88 planted again RED, the card's ten dodges RED, no bug in behaviour.
These are ARW's NEXT JOBS (not holds):
- ARW `server/src/arrows.js`:237 says "the extras are never rolled as
  ordinary hits", but on monsters an honest 3 arrows through 2 lands 3
  SPECIAL and 3 ORDINARY rolls: hitproof's three a window
  (`hitproof.js`:202, unchanged, main's v2.3.3334) demotes claims 4-6.
  On players there is no such cap (each takes 3 specials). arrows.test §4
  counts only the hp drop. Say so in the comment and the spec, or count
  the special window per target too (the owner's call: damage only).
- ARW `server/src/arrows.js`:240 / `combat.js`:1366: the count is per
  target with no line: a script pays 1 arrow and claims a special on 3
  scattered monsters (reach 3600 px in a volley's window): 3 through the
  arrows gate where part 3 let 1 (hitproof's three still caps it; with
  `hitproof: false` each monster in range takes `vol`).
- ARW `server/src/arrows.js`:187: `vol` and `volHit` reset only when the
  window lapses: a second volley within 4.5 s on a fresh monster B gets
  B's allowance at the sum of both volleys' arrows (6 claims on B for 3).
- ARW `server/src/combat.js`:2512: the PvP gate of a bow's ordinary shot
  written `kind === 'bow'` alone stays GREEN in arrows, pvp-balance, duel,
  nomansland, hit-proof, anticheat (only refusal-door's text list sees
  it): send a real ordinary claim, empty bag, no relay, through
  `_resolvePvPAttack` (sitting 87's, narrowed: at both lines it is RED).
- ARW `server/src/arrows.js` `_arrowsWelcomeWaited`: no guard of its own
  against a player state the join has not filled yet (join.js 1070 to
  ~1218); today the input gate shuts it (every await in that window is a
  storage call). Skip a state with no record copied in.
- `tools/guards/player-words.test.mjs`: one new word in place stays green
  (2708 against its 2710 line): the line has room of three by design.
- Carried from 88 and still owed: `bowshot.js`:279 (a credited shot's two
  hits for one arrow), `bowshot.js`:235 (ordinary claims in a paid
  volley's window), the relay-bucket drop (`index.js`) and the
  `payload.ammo` field, case 6's literal `'arrows'`, `src/game/arrows.js`
  :141, `wsClient.js` ~:2411.

# OG part 27: the Block button flashes when a parry is on (v2.3.6947)

The owner, about 06:33 UTC 2026-12-02: *"Also I'm thinking it would be a neat feature to have the block button flash
for a moment so if you time it right you can block incoming attacks. Is that possible?"*, then about 06:45: *"Go on
both, and go on the block flash too"*.

## What the phone already knew (no wire change)

- **The wind-up and its length**: the worker's `monster_ability` (`phase: 'windup'`, `ability: 'swing' | 'throw'`,
  `ms`; a kit's `phase: 'telegraph'`, `ms: windupMs`; telegraph.js `_startBasicWindup`, `_maybeStartTelegraph`).
  gameEvents.js already stamps the monster with `_tgFrom` (arrival, the page's `Date.now()`) and
  `_tgUntil` (arrival + `ms`) for the body's throb (entityRenderer `_windupFx`).
- **Who it is for**: the tick's `tg` (tick.js `w.tg` = the worker's `m.targetId`, set in the chase branch just before
  the wind-up starts with `nearest.id`, the same id the wind-up resolves against); wsClient.js keeps it as `m.tg`.
- The event has no target of its own and no worker time; the page's arrival time is its clock.

## The rule (`src/game/blockCue.js`, one table `BLOCK_CUE`)

| | ms | why |
|---|---|---|
| PARRY_MS | 250 | the worker's window (index.js `PARRY_WINDOW_MS`; held by the suite) |
| LINE_MS | 60 | the line: the wind-up's trip here + the tap's there + half a move's 22 ms cadence (an estimate: the phone measures no round trip) |
| REACT_MS | 215 | a thumb answering a flash (180 to 250) |
| FLASH_MS | 200 | the flash (the CSS animation is the same; suite 1c) |
| MIN_LEAD_MS | 120 | a flash due later than this before the window closes is not shown |
| ARC_DEG | 60 | the shield's half-arc (gameSystems.js `BLOCK_ARC_HALF`) |

A tap on this page parries in `[land - LINE_MS - PARRY_MS, land - LINE_MS]`; the flash starts `REACT_MS` before
that window's middle, so a reacting thumb lands at the middle +/- 35 ms and one tapping as it fades lands ~50 ms
inside; a line 40 ms off either way still lands (suite 3b). A short wind-up (350 ms) flashes when it is heard.

## Wiring

`src/ui/panels/blockFlash.js`: the Block button hands its element over (`ref`), BroTown's loop calls
`blockFlashFrame(S, now)` beside the shield's steer (returns at once with no button on the screen), and the class
`bt-blockflash` is set and taken off on a change only (`drawOnChange.js drawNow`). The facing is asked once a
wind-up (`shieldAimAngle`: where a raise would point). Probe: `window.__btBlockCue()`.

## Checks

- `node server/test/block-cue.test.mjs` (26).
- `node tools/qa/mp/run.mjs blockflash`: a real goblin of the Flame Fields; 1 the flash before the blow lands;
  2a a press 150 ms after the flash is due lands inside the window; 2b the worker's parry for a raise that left in
  time; 3 none with the shield up; 4 none with `?blockflash=0`; 5 no page errors. On this box a frame holds the
  game's move timer 160 to 450 ms (TRAPS §200), so every raise left after the window and 2b records it as sampled:
  the parry on the worker is the owner's to feel on the phone.

## FLAGS (what I did / the other option)

- A blow from behind (outside the 120 degrees a raised shield would face): **no flash** / a different, dimmer flash.
- A thrown ball (never parried: hits.js `snowball`, `volley`): **no flash** / a "block it" flash of its own.
  A kit's volley is not told apart from other kits on the page (its event carries the kit's name; the monster's
  stamps do not): it flashes, and a tap there is an ordinary free block.
- Stamina: **no gate** (a parry costs nothing on the worker); the guard break's cooldown does gate it.
- The old 150 ms client ring (`blockRingBus.resolveIncoming`): **not used**, its drawing stays off / reuse its bus.
- LINE_MS a fixed 60 / measured per phone (the worker's ping carries its clock but not the trip: a wire change).
- No sound / a click on the flash (a Sound Studio label and a CREDITS row).

# PTS part 10 (v2.3.6986): the page flies the short reach -- the build's notes

Card PTS (`docs/plan/cards/PTS.md`, row 7); the design
`docs/specs/six-points.md` (d) 7 and (g) 6. Branch `claude/pts-reach`,
stacked on `claude/pts-shown` (PTS 6, #2532), itself on `claude/pts-numbers`
(PTS 5, #2528), whose worker says `caps.shortRanged`. Page only: nothing
under `server/src/`.

## What the page owed (PTS-numbers.md "Found", last line) and where it went

| What | Before | Now (behind `caps.shortRanged`; absent = before) |
|---|---|---|
| the arrow's plant (`projectiles.js`) | `BOW_RANGE_PX x _rangeMult` | `rangedBasePx() x _rangeMult` (`src/data/rangedReach.js`) |
| the bow's Range top (`prog3.js prog3RangeMult`) | +55 % every lane | `prog3RangeTop(cat)`: +150 % bow and staff, +55 % sword (the worker's `_rangeTop`) |
| the staff orb's life (`staffOrbLife`) | `STAFF_LIFE (135) x Range` | `rangedBasePx() / 5 x Range` (60 x Range) |
| the bow's sight gate and line (`monsterCombat.js _bsRange`, the basic shot's ground) | `BOW_RANGE_PX x bowRangeMult` | `bowReachPx(rpg)` |
| the retreat shot (`dodge.js`), the bow special's ground (`playerActions.js`), the staff special's reach | 675 x Range | `bowReachPx` / `rangedBasePx() x` / `staffReachPx` |
| the aiming line's empty length (`effectsRenderer.js` one line, 8427) | `BOW_RANGE_PX x bowRangeMult` | `bowReachPx(S.rpg)` |
| a quick flick's help (`BroTown.jsx` 9420) | 675 x Range | `bowReachPx` |
| the aim sight, the latch, comboAim (`sight.js sightRange`) | `SIGHT.SHOT_PX (675) x mult` | `sightShotPx() x mult` (set by `shortReach.js`) |
| the thumb buttons (`thumbSide.js reachRange`) | `THUMB.SHOT_PX (675) x mult` | `sightShotPx() x mult` |
| a peer's arrow (`gameEvents.js peerShotGame`, frozen once) | `reachPx: BOW_RANGE_PX` | `rangedBasePx()`, made again when it changes |
| a peer's bolt with no `life` | `STAFF_LIFE` | `rangedBasePx() / 5` |
| the Stats tab's sim (`statSim.js reachOf`) | 675 x Range | `bowReachPx` / `staffReachPx` |
| caps-audit's `shortRanged` allow row | there | gone (the page reads the cap) |

One switch, one reader: `src/game/shortReach.js shortReachCap(on)` (wsClient's
state_sync, inside its one caps call `partnerFacts.js prog3PageCaps`: wsClient's
`onmessage` is at its four-lines line) sets `prog3.js setShortRangedEnabled` and
`sight.js setSightShotPx(rangedBasePx())`. The base is `prog3.js
prog3RangedBasePx()`; `bowReachPx` / `staffReachPx` live in their own file,
`src/data/rangedReach.js` (gameSystems.js is at its four-lines line). `BOW_RANGE_PX` / `STAFF_RANGE_PX` /
`STAFF_LIFE` / `SIGHT.SHOT_PX` / `THUMB.SHOT_PX` stay 675: the worker's floor
(`hitproof.js ARROW_PX`) and their pins.

## Checks

- `mirror-audit` (7 new checks, both ways the cap goes): the page's base is
  the worker's; at 0 to 150 Range points the arrow's and the bolt's reach
  equal the worker's `_rangedReachPx(ps, cat, true)`, never past
  `_hitReachPx`, the flight multiple never past `_hitRangeMult`, the orb's
  life x 5 within half a tick, the sight's `in` the reach and its `out` never
  past the bound + slack, the thumb's the sight's; Range's top the worker's.
  Planted, each RED: `rangedBasePx` reading 675 under the cap; the top +150 %
  on the bow only.
- `thumb-side` 13 (the short default's numbers; a bad reach is 675).
- `caps-audit` green without the row; the caps census regenerated
  (`shortRanged`: read on the page, 1 file, old way `yes`).
- Guards: `four-lines` (moved out of gameSystems.js and wsClient.js, see
  above), `systems` (shortReach.js in combat; SYSTEMS.md made again),
  `state-ledger` (`_shortRanged` in data, `_shotPx` in input), `peer-shots`
  1b and 1c (they read the source: now `rangedBasePx`).
- `mp-shortreach` (world: 'wheel', upright iPhone, touch): a bow and a staff,
  a stand-in monster 250 and 450 px straight up, the cap on, then a second
  phone after `shortranged: false`. WRITTEN, NOT RUN GREEN: on this session's
  box no phone scenario enters the world (see Found).

## Found

- This box (2026-12-02, about 19:45 to 20:10 UTC): every phone scenario
  stops at "Still connecting": the page's socket opens, its `join` goes out,
  and nothing but the worker's pings comes back. The unchanged base
  (`claude/pts-shown`, rebuilt) fails the same way (`mp-lockfar`), so it is the
  box, not this PR; a `join` replayed from node against the same worker is
  answered. `playable` and `memory-budget` are left to the CI runs.
- `spar.js` (the sparring partner, page and worker) still shoots 675: not
  moved (PTS 5 left the worker's; a page-only change would show a spar arrow
  the worker's spar does not fly).
- A PvP swing's claim (`monsterCombat.js` `_pvpReach`) stays `min(250, ...)`:
  the bow's larger Range multiple cannot pass the 250 clamp.
- The Points card's words for Range ("+0.5% reach", "reach farther") are not
  changed.

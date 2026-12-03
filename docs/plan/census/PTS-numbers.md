# PTS part 5 (v2.3.6984): the worker's numbers -- the build's notes

Card PTS, PR 5 of the card (`docs/plan/cards/PTS.md`; the design
`docs/specs/six-points.md` (d) 2 to 7, (g) 4 and its "Built" notes).
Branch `claude/pts-numbers`, stacked on `claude/pts-partners` (PR 4, #2520).

## What moved, and where it is read

| Number | Today | Now | Read in | Switch | Cap |
|---|---|---|---|---|---|
| Elemental's power | P flat | P x (hit after Power / 80) | `ptsnumbers.js` `_elemScale`, `_elemPower` (every weapon status, the lunge, the burst, a duel's blow; a collision's `scale`) | `elemscale` | none (the page draws the burns it is sent) |
| the smoulder | nothing without a burning gem | 0.3 x power a half second, no element | `elemental.js` `SMOULDER`, `applySmoulder`, the tick; `combat.js` (the hit, `_applyWeaponSmoulder` for the lunge); `pvpextras.js` `_pvpAfterBlow` (`smoulder: true` from the claim path) | `smoulder` | none |
| Luck's crit size | 1.5 + 2.0 x curve | 1.5 + 1.5 x curve | `prog3.js` `_prog3CritMult` via `_luckDmgMax(full)`; the ceiling (`full`) keeps 2.0 | `lucksize` | `luckSize` (page: `src/data/prog3.js` `prog3LuckDmgMax`, `statPreview.js`) |
| the mana ladder | Magic + Max Mana points | Magic + 2 x Max Mana points | `prog3.js` `_prog3Recompute` via `_manaPointWeight` | `manarung` | `manaRung` (page: `gameSystems.js` `recalcDerived`) |
| stamina a tick | 7 | 7 % of the bar (hundredths) | `index.js` `_tickPlayerRegen` via `_staminaRegenBase` | `stamregen` | none (the page draws the worker's stamina) |
| the ranged default | 675 px, Range +55 % | 300 px, Range +150 % on bow and staff | `_rangeTop` (in `_prog3RangeMult`), `_rangedReachPx`; bounds `hitproof.js` `_hitReachPx` (the larger rule), `_hitRangeMult` (the faster) | `shortranged` | `shortRanged` (caps-audit allow row: the page's flight is a page PR) |

## Checks

- `server/test/pts-numbers.test.mjs`: 40 checks, 7 sections.
- Planted faults (2026-12-02), each tried alone and put back, each RED:
  ELEM_HIT_DIV 80 -> 40 (1a); the scale without Power (1a); the smoulder on
  a flame hit (2d); the smoulder with the gem's 5 (2b); the smoulder given an
  element (2a); LUCK_DMG_MAX 1.5 -> 2.0 (3a); the ceiling reading the new
  size (3c -- green at first: 3c only compared on/off, both moved together;
  it now compares to the ceiling with every Luck at x3.5); the ladder's
  weight on Magic levels too (4c); stamina without the hundredths (5a: 7.000000000000001,
  the tick's ceil would pay 8); the bound at the short rule alone (6c); the
  sword's Range top at 1.5 (6a); a switch read the wrong way round; the hit
  path never smouldering (2a); a light free swing smouldering a player (2j);
  the tick ignoring the 7 % (5c).
- `points-sim`: PASS before (on `claude/pts-partners`) and after. Its
  calibration now holds the model to the worker's design numbers (Luck x3.0:
  against 'today' it read 3 to 11 % OFF), plus five new rows: the burn's
  power, the smoulder's, the mana blocks, stamina's refill and the bow's
  reach, each 0.0 % off.
- Suites moved: `prog3`, `partners` (their rooms throw the six: they pin
  today's numbers), `mirror-audit` (+ the table; the page told the caps),
  `statsim` (the page told the caps; the rung by the weight), `player-sheet`
  (the control's ATK 482/343/399 -> 435/305/363; today's with `lucksize:
  false`), `caps-audit` (`shortRanged` allow row).

## Found

- (peer fact 1, checked) since v2.3.7020 (`sprintpool.js`) the sprint
  spends a pool of its own, not stamina: Stamina's "traveller's sprint" in
  (b) is out of date. The simulator still models the sprint on stamina's
  refill (`walkTime`). The owner's question (READY).
- (peer facts 2 to 5, checked) points-sim reads PARTNER and SPECIAL_BLOCKS
  from partners.js; the eight suites' `_partnersOff` lines are left; Range
  and Move Speed still bite nowhere in the worker; a partner only lowers.
- The power index's control ATK falls with Luck's x3.0 (482 -> 435 a sword):
  the sheet's ATK and ELO are relative to the control, so a player's ELO
  barely moves, but stored stat boards keep their older numbers until the
  next change of build re-scores them.
- `spar.js` (the sparring partner) shoots 675 px and bolts 675 px: not moved.
- The page's own 300 px (its arrow, the sight, the thumb buttons, the staff
  orb's life, a peer's arrow cached in `gameEvents.js` `_peerShotGame`) is a
  page PR: listed for it.

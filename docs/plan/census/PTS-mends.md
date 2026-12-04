# PTS part 11: the mends of sitting 81's hold (2026-12-03)

Card PTS, builder part 11, started by the orchestrator (part 70) at about
02:05 UTC 2026-12-03. The specification: `docs/plan/debts.md`, "## The PRs
of sitting 81". Nothing merged into main here.

## 1. The bug: the kill switch stranded every point (on #2514, tag 6982)

- **What it was.** Migration v23 (`server/src/prog3.js` `prog3SixRedeal`)
  deals every point into `free` whatever `sixpoints` says, and the worker's
  spend (`_handleProg3Allocate`) reads `free` whatever it says; the page read
  `free` only under `caps.sixPoints` (`src/data/prog3.js` `prog3FreeBy`),
  which `sixpoints: false` withholds. A level-40 sword read Sword 0, Body 0,
  no +, and the reset answered 'none' (nothing could be placed).
- **The mend (the sitting's first choice).** `prog3FreeBy` reads `free`
  whenever the worker's block carries `freeBy`, the cap or not. An older
  worker never sends `freeBy`, so its window is still today's two pots:
  either side still ships first. Only the level-up banner's "+6 points"
  stays behind the cap (`levelPotGain(isSixPointsEnabled(), ...)`).
- **What the switch-off player sees now.** A level-40 sword: one pot of 234
  points (today's 117 lane + 117 shared, the same total), shown on Sword and
  on Body (either can take it, as the worker allows). After any placement the
  points reset deals today's rule: 117 lane, 117 shared, no free.
- **The checks.** `mirror-audit` 12b: (a) an older worker's block (no
  `freeBy`) reads no free point, the cap off; (b) the cap off, a block
  carrying the pot reads it as the cap on does; (c) THE HOLD PLAYED:
  `sixpoints: false`, a level-40 sword dealt by `prog3SixRedeal`, the page's
  Sword and Body counts equal what the real `_handleProg3Allocate` lets you
  place one by one (234 and 234); (d) the reset after one placement answers
  ok, not 'none', and deals 117 / 117. `six-points-page` D1 turned with it
  (its plant: the old gate).
- **Planted red.** `if (!_sixPoints) return 0;` put back in `prog3FreeBy`:
  12b (b) FAIL `{"free":0,"sword":3,"bow":0,"shared":3}`, 12b (c) FAIL
  `{"pageSword":0,"pageBody":0,"placedSword":234,"placedBody":234}`;
  `six-points-page` "plant D1 turns its check red" PASS. Removed: green.
- **The other option (not taken).** The worker folds `free` back into the
  lane and shared pools at the join while the switch is off: the page would
  then read exactly 117 and 117 (two pots), at the cost of a write at the
  join and a second deal to keep in step with the migration.

## 2. One line

six <- pot <- partners <- numbers <- shown <- reach <- block <- stamina.
Merges only (no rebase, squash or force-push). Resolutions:

- pot into partners: `docs/plan/status/PTS.md` (both Done entries; the
  header this branch's); `caps-audit`'s allow list (the pot's sixPoints-gone
  comment + the partners' row); caps.md by `node tools/dev/caps-census.mjs`.
- partners into numbers: `wsClient.js`'s import (the pot's line with
  `setMilestonesRetired` -> `setProg3DisplayCaps`); PTS.md both; caps.md.
- numbers into shown: the import without `setProg3DisplayCaps`
  (`prog3PageCaps` calls it); caps-audit both rows gone (two comments);
  UI-DESIGN-NOTES both sections (the pot's cap-off bullet turned with the
  mend); caps.md.
- shown into reach: `src/state/data.js` `_shortRanged` then `_sixPoints`;
  caps.md.
- reach into block (they met in code): `setProg3DisplayCaps(m, l, r,
  partners, blockByHit)`; `prog3PageCaps(..., stateRef, shortRanged,
  blockByHit)` hands the last on, wsClient's one statement passes it;
  mirror-audit both new blocks (the short reach, the block by the hit);
  `systems.mjs` / SYSTEMS.md both lists (blockhit; partnerFacts,
  shortReach); caps.md.
- block into stamina: `setProg3DisplayCaps(..., blockByHit, stamBlock)`,
  `prog3PageCaps(..., blockByHit, stamBlock)`; caps.md.

## 3. Main

`git merge-tree` of main 97d8bac6 against the top showed conflicts
(`server/src/join.js` the caps line: main's `fishcatchweigh` #2529 against
`sixPoints`; caps.md). Main merged into the bottom (pts-six: both caps, each
on its own line) and carried up. caps.md regenerated on every branch after
its merge (the census reads git for each cap's birth).

## 4. The fold-back (tag 6991, its own PR on main)

`sixpoints: false` gives today's two pots exactly: the join folds each
weapon's free points back, half to its lane, the rest shared (`prog3.js`
prog3SixFold; `_prog3SixFoldAtJoin` from join.js after the block's
adoption; five roads `six_fold_*` in POINT_ROADS with their lines in
skillpoints-door's EXPECT; switch `sixfold`, default on; no cap: the page
reads whatever pots the block carries). Suite `six-fold` (12 checks, through
the real join of a stored record): Sunburn's shape comes back as Sword 69,
Bow 69, Staff 24 lane, Body 69 shared, no free, saved so; a second join moves
nothing; an odd remainder's point to the shared; the switch on folds
nothing; `sixfold: false` folds nothing; a fold past 999 is left free.
Planted, each RED: the switch's check dropped (4), the odd point to the
lane (3), the bound check dropped (6). With `sixpoints` thrown, one-level
§4's three checks of the six deal now read today's pots: on that switch's
thrownFails list.

## 5. The Power page keeps up (tag 6990, its own PR on main, fast lane)

Menus3Power.jsx drew from the panel's shallow copy of the character (the
gear, the hand frozen at the last setRpgState; a meal, a pet, the mana
blocks making no copy at all). It reads the live character now and, while
open, looks once a second at `menus3Power.js` powerSeenKey, drawing again
only when it moved (drawOnChange.js, TRAPS §343). menus3-power §9 (15
checks); plants (the shield, the mana blocks left out of the key) RED.

## 6. What is left (the part-11 builder, 2026-12-04 ~02:15 UTC)

Landed from part 11 after the stack: #2570 (6989, blockcost §4 steady),
#2577 (6990, the Power page keeps up), #2583 (6991, the fold-back for
`sixpoints: false`; deploys), #2588 (6992, mp-partners' seed retries its
levers past the join's rejoin).

- **#2602 (6993, DRAFT, branch claude/pts-heapline)**: the heap line in
  `tools/qa/mp/memory-budget.mjs` 42.5 -> 44.0, with `tools/dev/heap-trend.mjs`
  HEAP_LINE; on the owner's word only (the orchestrator asked "Raise it" /
  "Trim first"). Its why is in its header and in
  `docs/specs/heap-trim-2026-11-13.md` (2026-12-04): ~2.3 MB of compiled code
  in three days (12-02 +0.4, the PTS stack +0.5, TRE/FRM/MAT +1.0 to 1.4 at
  one runner speed), the reading ~1.2 MB higher on fast runners, no leak, no
  holder (names-kept snapshots at the third fight). If the owner names
  another number: the two numbers and the header's words. If "Trim first":
  close it; a memory card trims the November candidates (boxed numbers ~2.3
  MB, Pixi frame Textures/Rectangles ~2.9 MB, shader sources kept 3-4 times
  ~0.5 MB) and keeps 42.5. Merge main into it only if it stops merging clean.
- **Memory's job limit** (`.github/workflows/memory.yml`, 20 minutes) cuts
  the in-job retry on a slow runner: the owner's word only (`.github/`).
- **mp-partners' mended seed**: the diagnosis is proven (the lever's own
  "player not online"); the whole scenario never entered the world on the
  part-11 box in three tries after the mend. Run it once on a box that does
  (`node tools/qa/mp/run.mjs partners`): 12 checks expected green, among them
  "the open page turns by itself".
- **SUNBURN (the owner's character)**: his empty weapon slots were his own
  unequip as far as the worker's roads go (LOOK: WEAPON SLOTS); after the
  stack's re-deal he holds Sword 138 free (one pot, Body or Sword), Bow 69,
  Staff 24, every point back to place. Ask him only if he never took the
  weapons off.
- **Sitting 81's next jobs** are still open: the list in
  `docs/plan/status/PTS.md` Next.

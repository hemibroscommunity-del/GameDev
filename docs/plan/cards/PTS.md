# Card PTS: six points a level, each stat with its partner

Tags: 6980 to 6999 (`tools/dev/tag-blocks.json`), one a PR. Written by part 1
(v2.3.6980, 2026-12-02) from the orchestrator's (part 52) prompt.

The owner, about 06:25 UTC 2026-12-02: *"Also planning to allow 6 points per
combat level to allocate however you want between character and the leveled
up primary combat skill. But each allocable skill should have a reason why
it could be the most preferred. I don't want anything to just be inherently
better than another thing. It could reach full synergy potential with certain
items equipped or combinations of things and remain somewhat underpowered
until then though."* Binding: *"I value SIMPLICITY and INTELLIGIBILITY"*
(2026-10-21). Standing: *"If you haves questions go recommended and I'll
address them tomorrow morning. Begin building immediately"*.

NOT this card: the owner's other idea of the same message (farming anywhere
in BroTown with a shovel) is a card of its own.

## PURPOSE

A level-up gives 6 points in one pot, for the 7 character stats or the 6
stats of the weapon that went up; every one of the 13 stats has a reason to
be someone's first pick and a partner (a thing worn, or one pairing) that
brings it to full strength, four fifths without. The design, its numbers and
its proof: **`docs/specs/six-points.md`**. The referee:
**`tools/balance/points-sim.mjs`** (node, under a second; it must PASS
before and after every PR of this card).

## The PRs, in order, one session each (each one system, a draft PR to main)

| PR | Tag | What | Done when |
|---|---|---|---|
| 1 | 6980 | **This design** (the spec, the simulator, this card, the block). Documents and a tool. | the simulator PASSES; the orchestrator has READY |
| 2 | 6981 | **The worker: six points a level** (`prog3.js` mint, spend, deal, the re-deal v19 `sxr`; `skillpoints.js` roads; cap `sixPoints`; switch `sixpoints`) | spec (g) 1 |
| 3 | 6982 | **The page: one pot** on the Points window (`src/data/prog3.js` mirror, gated on `caps.sixPoints`) | spec (g) 2 |
| 4 | 6983 | **The worker: the partners** (`server/src/partners.js`, read by every stat reader; cap and switch `partners`) | spec (g) 3 |
| 5 | 6984 | **The worker: the numbers** (Elemental's scale and the smoulder, Luck's size, the mana ladder, stamina regen, the bow's and staff's default reach of 300 px; a switch each; mirrors) | spec (g) 4; `points-sim` reads them from `server/src` |
| 6 | 6985 | **The page: the partners shown** on each stat's row | spec (g) 5 |
| 7 | 6986 | **The page: the short reach flown** (PTS part 10): the arrow's flight, the aim sight, the thumb buttons and the staff orb's life read the worker's 300 px behind `caps.shortRanged`; caps-audit's row gone | spec (g) 6 |

Order: 2 before 3 (the page gates on the cap); 4 and 5 after 2, in either
order; 6 last. Every server PR deploys the worker: merge server PRs in
quiet hours.

## Rules for the build sessions

- Read `docs/specs/six-points.md` first, then the specs it names
  (`one-level.md`, `skillpoints-door.md`, `points-reset.md`,
  `relative-points.md`) and `docs/ARCHITECTURE-HANDOFF.md`.
- Every points write goes through the door (`skillpoints.js`,
  `POINT_ROADS`); a new road is a row and a line in
  `skillpoints-door.test`'s EXPECT.
- The owner's open choices (spec (h)) are answered by the owner; until then
  build the recommended way and say so in the PR.
- A partner only lowers a stat: no anticheat ceiling moves for it.
- `points-sim` PASS is part of "done" for every PR; a number that moves in
  `server/src` is read by the simulator from there (its PTS block shrinks).

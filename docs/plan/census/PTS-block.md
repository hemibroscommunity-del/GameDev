# PTS part 9: a block costs stamina by the hit (v2.3.6987)

Branch `claude/pts-block`, cut from `claude/pts-numbers` at 8b98ec2 (PTS 5).
The design and its words: `docs/specs/six-points.md` (i). The worker:
`server/src/blockhit.js`. The page: `src/data/blockByHit.js`. The suite:
`server/test/block-by-hit.test.mjs`.

## The owner's words (2026-12-02 UTC, in the orchestrator's session)

- about 18:50, "What is Stamina for?": **"Shield fighter"**.
- about 19:00: *"I've been toiling with what shield should provide since I
  don't want it to provide extra defense. Maybe like a total "shield hp" with
  a "shield hp generation" per second?"*
- about 19:10, to the orchestrator's table: **"One bar"**: the stamina bar is
  the shield's hp; a blocked hit drains it by how hard it hits; a better
  shield loses less per point; the shield's card drops the block % and
  defence and shows what the shield saves per hit.

## The numbers chosen, and why

| Number | Value | Why |
|---|---|---|
| BASE | 10 | an ordinary hit of your level costs what every block cost until now (the orchestrator's target) |
| "an ordinary hit of your level" | what a dmgMult-1.0 monster of your character level hits (`_makeZoneMonster`'s own curve x the one formula) | a monster's hit outgrows the health bar with level (10 % of a matching bar at level 1, 28 % at 40), so a share of max HP would make blocks dearer as you level; and Max HP points must not make blocks cheaper |
| the blow | a monster's after its soak and one-hit rail (`hits.js _hitWouldBe`, the door's step 6 given one home); a player's the worker's own roll (`combat.js`, rolled once, before the block, crit in); an ability's raw (`_strikePlayer`), a fracture in | "the damage that hit WOULD have done", before your own Dodge, Defense and armour (they are not the shield's) |
| FLOOR | 2 | a weak hit clearly less, never free (the old floor was 1) |
| MAX_BAR_SHARE | 0.5 | ONE blow never costs more than half the bar: **no break from a full guard**; the next heavy blow breaks it. The health bar's own "no one-shots" rule (the one-hit rail, 50 %) |
| the shield | drain x 1 / sqrt(tierMult), at least 0.5, the worker's own tier table by `gearBase` | "a better shield loses less per point". The worker knows only `ps.shield` (`shieldwear.js`): its gearBase, a stored tierMult (shape-checked at a join) and maybe a gem. It reads the TABLE by gearBase, never the stored number. Every shield an honest road hands out is the Pine Shield (wood, 1.00): full price. Gem not read (TRAPS §305) |
| Bulwark | as before (1 on every prog3 character) | unchanged meaning |
| the hold, the parry, the snowball, the break | unchanged | the orchestrator's list |

## What a blocked hit costs

A character of the level shown, max HP 200 + 50 a level, no Stamina points
unless said; blows from `_makeZoneMonster`'s curve (a boss about x1.5).

| the blow | your level | the blow (hp) | shield | bar | stamina |
|---|---|---|---|---|---|
| meadow slime (fodder, lvl 1) swing | 1 | 22 | pine | 100 | **8** |
| ordinary monster of your level | 1 | 26 | pine | 100 | **10** |
| swarm of your level | 10 | 57 | pine | 100 | **6** |
| ordinary monster of your level | 10 | 90 | pine | 100 | **10** |
| brute of your level, swing | 10 | 119 | pine | 100 | **13** |
| brute of your level, slam (x2.0) | 10 | 238 | pine | 100 | **26** |
| brute of your level, slam, iron shield | 10 | 238 | iron | 100 | **24** |
| brute 5 levels up, slam | 10 | 350 | pine | 100 | **39** |
| a dungeon boss's slam (railed at half your health) | 20 | 600 | pine | 100 | **29** |
| the same, 20 Stamina points | 20 | 600 | pine | 160 | **29** (of a bigger bar) |
| meadow slime on a level-40 character | 40 | 22 | pine | 100 | **2** |
| ordinary monster of your level | 40 | 607 | pine | 100 | **10** |
| ordinary monster, diamond shield | 40 | 607 | diamond | 100 | **7** |

In a duel (points-sim's level-40 rows): a bow's arrow 5 to 6 (it fires
3.25 a second: 16 to 20 a second, was 32), a sword's swing 7 to 8, a
staff's bolt 11 to 12.

## The referee (points-sim): FAILS on Stamina alone

points-sim now reads `blockhit.js` and prices a block by the blow (a duel's
average blow, its specials in). Stamina's one win before, a level-40 staff's
guard against a burner (4.1 % against Resist's 3.6 %, a 0.5 % lead), sat
exactly at the flat 10. Priced by the hit, the burner's bolts cost 11 to 12
and Stamina's next point there is worth 2.45 % (Resist 3.6 %, Max HP 3.5 %,
Special 2.9 %). Tried and not enough: an exponent on the hit from 0.5 to 1.5;
a duel discount from 0.6 to 1 (a cheaper block saturates the guard, a dearer
one buys fewer blocks a point: the win needs the price at 10). A flat 10
passes. Every other line moves by a few tenths; no other stat loses its
place. Ways out (the orchestrator's, with the owner):
1. accept it, and give Stamina a second job (for example a point making each
   blocked hit a little cheaper: "shield hp efficiency");
2. price duels flat, monsters by the hit (tried: points-sim PASSES);
3. a new situation in the referee where blocks matter (a brute or a boss
   fight with a shield), where Stamina's bigger bar should show.

## Checks (on this branch)

- `server/test/block-by-hit.test.mjs`: 38 checks; 8 planted faults each red
  (BASE 12, FLOOR 1, MAX_BAR_SHARE 1, the stored tierMult read, the rail left
  out, the duel priced by the claim, the switch inverted, the page's
  SHIELD_EXP 0.6).
- The suites that pinned the flat 10 (`hit-door` §3-4, `blockcost` §3,
  `dungeon` §16, `tick` §3b, `free-swing` §10) pin it under
  `blockbyhit: false` and say the switch-on price where it matters
  (`hit-door` 3z, `free-swing` 10b, `tick`'s agreement check).
- `statsim`: the Points window's guard against a slime is the worker's, off
  and on.
- `mirror-audit`: BLOCK_HIT both sides.

## Part 10 (v2.3.6988): Stamina's second job -- the owner's (a)

The owner, about 21:24 UTC 2026-12-02: *"Go your picks including A"*. Branch
`claude/pts-stamblock`, stacked on #2539. Each Stamina point makes a blocked
hit cheaper: the drain x (1 - STAM_SAVE_MAX x q / (q + STAM_SAVE_K)), q the
points x its partner (a shield; 4/5 without). With the shield's saving the
two multiply, never below SAVE_MIN.

| Number | Value | Why |
|---|---|---|
| STAM_SAVE_MAX | 0.40 | the most Stamina takes off; with SAVE_MIN a block never falls under a third of its price |
| STAM_SAVE_K | 10 | half of the 40 % by 10 points: the first points buy most, as every cut's curve |
| SAVE_MIN | 0.35 | the shield's and Stamina's savings together never below 35 % of the price |

The sweep against points-sim (STAM_SAVE_MAX x K; wins = cases Stamina is the
best next point): 0.4 x 20 FAIL (0); 0.4 x 10 PASS (6, lead 1.4 %); 0.4 x 5
PASS (59, lead 2.9 %); 0.5 x 5 PASS (130); 0.6 x 5 PASS (218). Chosen 0.4 x
10: Stamina wins somewhere real without taking over.

| Stamina points | a blocked hit's price (an ordinary hit 10; a brute's slam 26) |
|---|---|
| 0 | 10 / 26 |
| 5 | 9 / 23 |
| 10 | 8 / 21 |
| 20 | 7 / 19 |
| 40 | 7 / 18 |

Off: `stamblock: false` (part 9's price exactly; caps.stamBlock gone).

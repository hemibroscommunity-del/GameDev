# Six points a level, each stat with its partner (card PTS, design)

v2.3.6980, card PTS part 1: a DESIGN and its simulator. No game code
changes here; the build is the five PRs of (g).

The owner, about 06:25 UTC 2026-12-02: *"Also planning to allow 6 points
per combat level to allocate however you want between character and the
leveled up primary combat skill. But each allocable skill should have a
reason why it could be the most preferred. I don't want anything to just be
inherently better than another thing. It could reach full synergy potential
with certain items equipped or combinations of things and remain somewhat
underpowered until then though."* And, 2026-10-21: *"I value SIMPLICITY
and INTELLIGIBILITY"*.

## (a) The rule, in five lines

1. When your level goes up, you get **6 points**.
2. Spend them as you like: on your **7 character stats**, or on the **6 stats
   of the weapon that went up**.
3. A weapon **below your best** still gives 3 points a level, for its own 6
   stats only (as today).
4. Every stat has a **partner** (a thing you wear, or one pairing). Without
   it, the stat gives **four fifths** of what it gives with it.
5. Today's characters get **every point back once**, free, to place again.

(Your level is your best weapon's level. A one-weapon character holds the
same number of points as today, 6 a level: today they come as 3 for the
weapon and 3 for the character, in two pots. The change is that you choose
the split.)

## (b) The 13 stats

| Stat | A point buys | Why someone puts it FIRST | Its partner (full strength) | Without it |
|---|---|---|---|---|
| **Power** | more damage on every hit (5 points: +42%) | the steady one: it grows every hit, crit, special and (new) the burn. The bow's pick (its narrow swing gives small crits); first in a pack a little above your level | **a weapon of your level** (the best rung your skill can wear) | 4/5 of its bonus |
| **Luck** | crit chance and crit size | the staff's pick: its wide swing makes a crit about three times a hit; first on an early staff | **a hardened weapon** (H1 or more, the Blacksmith) | 4/5 |
| **Special** | special damage | when specials do the killing: packs and dungeons (the sword's spin hits every monster in the ring) | **a mana bar of 6 blocks** (a pairing: Magic levels and Max Mana points) | 4/5 |
| **Elemental** | the burn (and root, thorn, collisions) | against a defender: Dodge and Defense do not touch it, only Resist does. The staff's duel pick | **a gem in the weapon** (any). With no gem it still burns (the smoulder, new) | 4/5 (the smoulder) |
| **Speed** | attacks come sooner | fighting above your level: it never fades with the level gap, as Power, Luck, Special and Elemental do | **a storm gem** in that weapon | 4/5 |
| **Range** | longer reach (swing, arrow, bolt); with the bow's and staff's short default (d 7), it buys their reach back | a bow or staff keeping a sword off in a duel; a sword's ring catching more of a pack | **a wind gem** in that weapon | 4/5 |
| **Max HP** | +40 to the bar | the stat that never fades: above your level, against base and elemental hits alike; and the rest after a fight is a share of the bar | **a meal eaten** (its buff running) | 4/5 |
| **Defense** | a cut on every base hit | standing and taking it: ordinary swings, a fighter with a shield | **chest armour** | 4/5 of the hits it saves |
| **Dodge** | a base hit misses outright, and nothing rides it (no burn, poison, daze) | monsters whose hits carry a status; the free-handed fighter; duels | **no shield** (a free off hand) | 4/5 |
| **Resist** | a cut on elemental hits | the answer to Elemental: duels against a burner, the Flame Fields, the Poison Forest | **a pet out with you** (pets already ward their element) | 4/5 |
| **Stamina** | a bigger stamina bar, and (new) it refills faster | **the shield fighter's stat** (the owner, 2026-12-02: *"Shield fighter"*): the bar that pays for blocking with a shield and for rolling, bigger and refilling faster; the shield-holder against a burner (a blocked hit carries no burn). Not tied to sprinting (the sprint has its own pool since v2.3.7020) | **a shield** | 4/5 |
| **Max Mana** | more mana, and a block every 10 points (new) | more specials: packs and dungeons | **an amulet** (any) | 4/5 |
| **Move Speed** | faster walking | the grind (at full points, walking is most of a kill's time); a bow or staff kiting a sword | **greaves** (leg armour) | 4/5 |

So Defense and Dodge, the same curve today, split: **Dodge wants your off
hand free, Stamina wants a shield in it.** A shield fighter and an evasive
fighter are two real ways to play.

The **"why first"** column is what the simulator found, not a wish: each
stat is the best next point somewhere (e).

## (c) The item hooks this needs (few, all existing things)

1. **The partner rule** (one table, one factor: 4/5). It reads things the
   worker already holds: the weapon's rung, its hardness and its gem; the
   chest piece, greaves and shield; the amulet; the pet out; the meal
   running; the mana bar's blocks. **No new item, no set bonuses.**
2. **The gem's colour** completes one more stat: a storm gem makes Speed
   full, a wind gem makes Range full (beside its own status, as today). The
   gem slot exists; nothing new to craft.
3. **The smoulder**: Elemental with no gem burns anyway, with no element
   (no matchup, no collisions, no gem's own 5) at 4/5. Today Elemental with
   no gem does NOTHING, the one stat that broke the owner's rule.

"Four fifths of what it buys", stat by stat (one sentence for the player, a
line each for the build):

| Stat kind | Without its partner |
|---|---|
| Power, Special, Range, Move Speed, Elemental | the bonus x 0.8 (+42% reads +34%) |
| Luck | both halves x 0.8 (chance and size) |
| Speed | the extra attacks x 0.8 |
| Max HP, Stamina, Max Mana | each point counts 0.8 |
| Defense, Dodge, Resist | the extra hits you survive x 0.8 (a 38% cut reads 33%) |

## (d) The numbers changed from today, each with why

| # | Today | The design | Why |
|---|---|---|---|
| 1 | a level-up of your best weapon: 3 weapon points + 3 character points, two pots | **6 points, one pot**: the 7 character stats or that weapon's 6 | the owner's rule |
| 2 | Elemental's burn is flat: 5 + 0.3 x P every half second | P counts as **P x (your hit after Power / 80)** | flat, 5 Elemental points are about four fifths of a level-5 sword's damage a second and under a twentieth of a level-40 one; now about a fifth at every level |
| 3 | no gem: Elemental does nothing | **the smoulder** (4/5, no element) | "never useless" |
| 4 | Luck's crit size heads for x3.5 (1.5 + 2.0 on the curve) | **x3.0** (1.5 + 1.5) | Luck paid twice per point (chance AND size) and beat Power on every weapon at every count; now Power leads on the bow, Luck on the staff |
| 5 | the mana bar gets a block every 20 invested (Magic levels + Max Mana points) | **Max Mana points count double** (a block every 10); Magic levels as today | a bigger bar costs a bigger block, so Max Mana bought ONLY blocks: 19 of 20 points did nothing |
| 6 | stamina refills a flat 7 a tick | **7% of the bar a tick** (7 for a new character, as today) | today a bigger bar refilled at the same 7 and made every roll cost more: Stamina points made rolling worse |
| 7 | the bow's arrow and the staff's bolt reach **675 px**; Range adds up to +55% | **300 px**; for the bow's and staff's lanes Range adds up to **+150%** (the sword's stays +55%) | the owner, about 06:33 UTC 12-02 (*"thinking of"*, not a go): *"limiting the range of the bow and staff default range by quite a lot ... considering players can add points to range"*. Today 675 px is past an upright phone's side edge, so a shot already stops at the screen and Range points do nothing for a bow or staff (the run: Range never the best pick). See (h) 3 |

Unchanged: every curve's top and speed (but Luck's size and the ranged lanes' Range), the edge, the
combined floor, armour, the monsters, the costs of specials and rolls (one
block), the free points reset.

## (e) The proof: `node tools/balance/points-sim.mjs`

The simulator (`tools/balance/points-sim.mjs`, node, under a second) reads
the worker's own tables from `server/src` (the curve and edge, every stat's
top and speed, monster health and hits with the one formula's stamp, the
forge's tiers, weapon bases, hardening, the special multipliers, max HP, the
dungeon's waves and boss) and holds its model of a hit to the worker's own
roll: a real GameRoom rolls 20,000 hits and blows, and the model must land
within 3% or it fails (part 0). The fight is a MODEL (assumptions below).

It plays 16 builds (all damage, all defence, balanced, even, and one leaning
35% on each stat), each with a typical kit and a full kit, at levels 10, 25
and 40, with the sword, bow and staff, in 12 situations: the grind in three
lands (kills an hour), two dungeons (clears an hour), a pack of six two
levels up in two lands, a brute five levels up, and duels against each
weapon's balanced build and against a staff leaning on Elemental.

**THE PASS RULE**: every one of the 13 stats is the best next point
somewhere (its next 3 points gain 1% or more and beat the runner-up by half
a point); no build is within 5% of the best in all 12 situations; a stat
without its partner sits 15 to 30% under its completed self.

The run (short):

```
0. CALIBRATION -- the model against the worker's own roll and sink (20,000 each)
   sword L10 plain hit        worker    102.6  model    102.6  0.0 %
   bow L25 plain hit          worker    287.4  model    288.9  0.5 %
   staff L40 plain hit        worker    864.0  model    864.4  0.0 %
   brute L25 blow on a tank   worker     30.7  model     30.6  0.2 %
   max HP L25                 worker   1450.0  model   1450.0  0.0 %

2. EVERY STAT'S BEST NEXT POINT -- where 3 more points in it beat 3 in any other stat by the widest margin
   stat        | weapon level build (kit)        | situation      | its gain | ahead by | cases it wins
   Power       | bow 10 lean-special (full)      | pack-stone-up2 |    6.1 % |    1.1 % | 2
   Luck        | staff 10 lean-move (full)       | grind-stone    |    2.3 % |    0.6 % | 3
   Special     | bow 40 def (full)               | pack-flame-up2 |   25.5 % |   16.5 % | 423
   Elemental   | staff 25 def (typical)          | duel-staff     |   27.4 % |   14.3 % | 55
   Speed       | sword 25 lean-move (typical)    | brute-up5      |    1.1 % |    0.8 % | 11
   Range       | bow 40 lean-move (typical)      | duel-sword     |   25.5 % |   19.7 % | 137
   Max HP      | sword 10 bal (full)             | duel-burner    |   14.3 % |    4.0 % | 94
   Defense     | sword 10 even (typical)         | duel-staff     |   27.7 % |    3.4 % | 274
   Dodge       | sword 40 dmg (typical)          | duel-staff     |   43.8 % |   31.5 % | 405
   Resist      | staff 25 lean-def (typical)     | duel-burner    |    8.1 % |    2.2 % | 22
   Stamina     | staff 40 bal (typical)          | duel-burner    |    4.1 % |    0.5 % | 2
   Max Mana    | bow 40 lean-special (typical)   | pack-stone-up2 |    8.4 % |    5.1 % | 20
   Move Speed  | staff 40 lean-range (typical)   | duel-sword     |   17.0 % |   11.3 % | 1569
   (3017 cases have a real winner: 16 builds x 2 kits x 12 situations x 3 weapons x 3 levels)

3. NO BUILD BEST EVERYWHERE: none, at every weapon and level

4. THE PARTNER (each stat's own effect from its points, without its partner / with it)
   all 13 at 0.80 (pass: 0.70 to 0.85)

6. THE BOW'S AND THE STAFF'S DEFAULT RANGE -- today's 675 px (Range to +55 %) against the design's 300 px (Range to +150 %)
   (a balanced build with no Range points, full kit; a shot stops at the screen, about 500 px; at-level skeletons die before they reach you either way)
   weapon level | reach px today -> design | duel vs a balanced sword today -> design | skeletons an hour today -> design
   bow    10  |    675 ->  300      |   0.79 ->  0.39                        |  1523 ->  1523
   staff  10  |    675 ->  300      |   0.31 -> -0.08                        |  1352 ->  1352
   bow    25  |    675 ->  300      |   0.73 ->  0.34                        |  1523 ->  1523
   staff  25  |    675 ->  300      |   0.33 -> -0.06                        |  1363 ->  1363
   bow    40  |    675 ->  300      |   0.71 ->  0.33                        |  1431 ->  1431
   staff  40  |    675 ->  300      |   0.31 -> -0.07                        |  1278 ->  1278
   Range points -> reach (design): 0: 300, 5: 450, 10: 525, 20: 600, 40: 660, 82 (a level-40 build leaning 35 % on it): 701
   cases Range wins: today 0, design 137

5. TODAY (3 + 3 points, no partners, Elemental flat and gem-bound, ladders of 20, ranged 675 px)
   never the best next point anywhere: Power, Elemental, Range, Defense, Resist, Stamina, Max Mana

PASS
```

| Archetype, full kit | At-level brute: seconds to kill | Its blows you survive | Duel vs a balanced sword / bow / staff (> 0 wins) |
|---|---|---|---|
| sword 25, all damage | 0.5 | 26 | -1.28 / -1.61 / -1.59 |
| sword 25, all defence | 0.7 | 129 | -0.41 / -0.76 / -0.32 |
| sword 25, balanced | 0.5 | 94 | 0.00 / -0.34 / 0.06 |
| bow 25, balanced | 0.6 | 94 | 0.34 / 0.00 / 0.40 |
| staff 25, balanced | 0.9 | 94 | -0.06 / -0.40 / 0.00 |

(`node tools/balance/points-sim.mjs` prints all 27 rows; `--why <weapon>
<level> <build>` prints every stat's next 3 points in every situation;
`--today` the calibration only; `--json` for a test;
`PTS_TRY='{"LUCK_DMG_MAX":2}'` tries a variant without editing the file.)

**What the run says, plainly (findings, flagged):**

- **At-level monsters die in about a second at full points.** A fully spent
  character kills an at-level brute in 0.5 to 2 s, so the grind is mostly
  WALKING: Move Speed is the grind's best pick (1,569 of 3,017 cases). It is
  not best in a dungeon or a fight up. Recommended: leave it (the other way:
  lower its top from +35% to +25%).
- **In a duel the defences lead until the floor.** Defense and Dodge together
  stop at 10% (the combined floor); after that, Elemental (which only Resist
  stops), Max HP and damage come back. A loop: Defense and Dodge beat damage,
  Elemental beats Defense and Dodge, Resist (and a shield's block) beats
  Elemental. Under today's two pots this never showed: weapon points could
  not buy defence.
- **Power, Luck and Stamina win few cases** (2, 3 and 2): their place is
  narrow but real (Power: the bow in a pack above its level; Luck: the early
  staff; Stamina: the shield against a burner). Every archetype already holds
  plenty of Power, which is why its NEXT point is rarely the best.
- **The bow is the strongest duellist at today's 675 px** (+0.73 against a
  balanced sword at 25): out of the sword's reach most of the time, and its
  fast draw lands the most specials. **At 300 px it is +0.34**, and a staff
  goes from +0.33 to -0.06 (section 6 of the run): the short default is the
  duel's biggest single lever.

**The model's assumptions** (each a line of the file): an average player
tries to block or roll half the blows; half of full swings and draws are
perfect (an eighth of a block back each); a ranged player opens from its reach,
as far as the screen shows (about 500 px; half in a dungeon's arena), and
kites at 0.6 of the walk; a sword
opens with the lunge (1.6 s stun) and stands in reach; a sword's plain swing
catches 1 + Range squared of a pack of six, its spin all of them; the bar's
blocks are counted smoothly (the expected rung); the next monster is 300 px
away; rest is the Wheel's 1% of the bar a tick after 6 s; a death costs a
minute; a sword's killing blow gives back 90% of that monster's damage; a duel
is a race of expected damage a second, the sword in reach 70% of the time
against a bow or staff that reaches the screen (more against a shorter reach),
plus or minus Move and Range; a shield takes up to
half a player's hits as far as stamina pays. The fight is not the worker's
code: the numbers it reads are.

## (f) What today's characters get

**Every point back, once, free** (the one-level re-deal's way, v2.3.3538):

- the free pool: **6 x (level - 1)**, stamped to your best weapon;
- each other weapon: **3 x (its level - 1)**, for its own stats;
- placed points cleared; levels, XP, gear, gold and everything else kept;
- once a character (a stamp, `sxr`), by a migration and again at login in
  case it failed.

The total is the same however the levels were earned (a weapon that was your
best and then was passed): 3 x (every weapon level past 1) + 3 x (your level
past 1). So a returning character holds exactly what a new one reaching the
same levels holds. The owner is the only player.

## (g) The build, as PRs for later sessions

One system a PR, in order: the card's PRs 2 to 6 (`docs/plan/cards/PTS.md`; this design is its PR 1, 6980).

1. **6981, the worker: six points a level.** `server/src/prog3.js`
   (`PROG3.FREE_POINTS_PER_LEVEL: 6`; the level-up mints the free pool
   `free` and `freeBy[cat]` stamped to the weapon that raised your level; a
   weapon below your best mints 3 lane points as today; the spend: a weapon
   stat draws its lane points, then that weapon's free points; a character
   stat draws the old shared pool, then the free points of the weapon in
   hand, else the largest; `prog3RespecPoints` deals by (f)); the re-deal
   `prog3SixRedeal` (migration v19 and the join's heal, stamp `sxr`);
   `server/src/skillpoints.js` (`POINT_FIELDS` free, freeBy; `DEAL_FIELDS`;
   `POINT_ROADS` `level_free`, `level_free_by`, `place_free`,
   `place_free_by`, `six_redeal`); `join.js` the cap `sixPoints` on its own
   new line; `liveops.js` the switch `sixpoints` (off: today's 3 + 3; free
   points already minted stay spendable); `src/ui/panels/DevPanel.jsx`
   `CAP_GATES`; the storage key registry if `sxr` needs a row. Tests: a new
   `server/test/six-points.test.mjs`; `skillpoints-door.test` EXPECT lines;
   `migrations.test` v19; `one-level`, `points-reset`, `prog3` updated.
   **Done when**: a best-weapon level-up mints 6 free points stamped to it; a
   lower weapon's mints 3 lane points; free points place on that weapon's six
   or the seven and nowhere else; the re-deal runs once and the totals match
   a fresh character's at every level 1 to 100 for every order of training;
   the switch thrown mints 3 + 3 again; the whole server suite green.
   **Built (v2.3.6981)**, as written but for these, each on purpose:
   - the migration is **v23**, not v19 (19 to 22 were taken by then:
     numbers are appended, never reused);
   - a free point is spent after the narrower point a stat can take and
     before the old unchannelled remainder (which buys anything);
   - a tie for best weapon: the free pool goes to the first in order
     (sword, bow, staff), the other its lane points; the same total;
   - six points stand on one level: `onelevel: false` is the old 3 + 3
     too (under the sum every weapon level is a level);
   - the re-deal is a migration and reads no live flag: it deals by this
     rule even with `sixpoints: false` (the free points stay spendable);
   - a new character is stamped dealt at birth (its block is made from its
     fresh state), or its second login would hand its points back;
   - the old one-time bonuses (the defense-skill carry) are not dealt
     again, as v18 did not;
   - the cap `sixPoints` is in `caps-audit`'s allow list until PR 3 reads it.
   Tests: `six-points` (54 checks; 26 planted faults, each failing it or a
   neighbour), and `skillpoints-door`, `migrations`, `one-level`,
   `points-reset`, `prog3` (now pinning the 3 + 3 rule behind the switch),
   `abilities`, `stat-cap`, `weapon-id`, `xp-door`, `caps-audit`.
2. **6982, the page: one pot on the Points window.** `src/data/prog3.js`
   mirror; the Points tab's headers ("6 points: Character or Melee"), the
   level-up banner and the dashboard's badge read `free`, gated on
   `caps.sixPoints`; `mirror-audit` §12; `mp-prog3` updated; a section in
   `docs/UI-DESIGN-NOTES.md`; `states.mjs` if a new state. **Done when**:
   the owner on an iPhone, upright and sideways, places a level's 6 points
   all on Character, all on the weapon, or split; an old worker shows today's
   two pots.
   **Mended (v2.3.6982, sitting 81's hold, PTS part 11)**: the counts read
   `free` whenever the worker's block carries it, the cap or not. Gated on
   `caps.sixPoints`, `sixpoints: false` stranded every point (v23 deals
   them into `free` whatever the switch; the worker spends `free` whatever
   the switch; the page counted 0, the reset said 'none'). With the switch
   off a level-40 sword reads one pot of 234 for Sword or Character
   (today's 117 + 117) and the reset deals today's 117 and 117. Only the
   banner's "+6" stays behind the cap. `mirror-audit` §12b plays it.
   **The fold-back (v2.3.6991, PTS part 11)**: with `sixpoints: false` the
   JOIN folds each weapon's free points back to today's two pots, half to
   its lane, the rest shared (an odd point to the shared): a re-dealt Sword
   24 comes back as today's deal exactly (69 lane + 69 shared). It moves
   points, never removes one; a fold past a pot's 999 is left free.
   `prog3.js` prog3SixFold, five `six_fold_*` roads, its own switch
   `sixfold`; suite `six-fold`. Turned back on, the folded points stay in
   the two pots (all spendable; nothing un-folds).
3. **6983, the worker: the partners.** A new `server/src/partners.js`
   (`STAT_PARTNERS`, the 13 rows of (b); `_statPartner(ps, stat, cat)`
   returning 1 or `PARTNER_SHARE` 0.8) read at every place a stat is turned
   into a number: `prog3.js` (`_prog3PowerMult`, `_prog3CritChance`,
   `_prog3CritMult`, `_prog3SpecialMult`, `_prog3DodgePct`, `_prog3DefMult`,
   `_prog3ElemResistMult`, `_prog3MoveMult`, the pools in `_prog3Recompute`),
   `elemental.js` (`elemAttackStat`), `combat.js` (only through those
   readers); the cut's form "4/5 of the hits it saves" in one helper. A
   partner only LOWERS a number, so no anticheat ceiling moves (they read
   edge 1 and full strength). Cap `partners`, switch `partners` (off: every
   stat full, as today). Tests: `server/test/partners.test.mjs` (each of 13
   with and without, through the real roll and sink), the move bound
   unchanged. **Done when**: each stat reads 4/5 without its partner and full
   with it in the worker's own readout; the switch off gives today's numbers
   exactly.
   **Built (v2.3.6983)**, as written but for these, each on purpose:
   - Range and Speed get readers of their own in `prog3.js`
     (`_prog3RangeMult`, `_prog3SpeedCut`): they were read inline by
     `hitproof.js`, `freeswing.js` and `drawgather.js`;
   - **full strength** is a reader's `full` argument, passed by every
     ceiling and honesty bound: the hit ceilings (`combat.js`
     `_maxWeaponDmg`, `_maxDmgForAttacker`), the move bound (`movement.js`
     `_moveSpeedK`), the reach and the arrow's speed (`hitproof.js`
     `_hitRangeMult`, `bowshot.js`), the sword's and the bow's allowances
     (`swordswing.js`, `bowshot.js`). So a page that has not learnt the
     partners (PR 6) is never refused for them;
   - where each partner BITES in the worker today: Power, Luck, Special and
     Elemental in every roll and burn (and the collisions); Defense, Dodge
     and Resist in the sink; the three bars in the recompute; Speed in the
     share of a hit a swing or a draw lands before its cycle
     (`_fsSwing`, `_dgFullMs`) and the perfect strike's window. **Range and
     Move Speed bite nowhere in the worker yet**: a reach and a walk are the
     page's own (the worker only bounds them, at full strength); PR 6 makes
     the page read them;
   - the bars' partners are read by the recompute, which runs again on an
     equip of armour, a shield or an amulet, on a meal eaten, and from the
     regen tick when one flips (a meal running out: `_partnerBarsCheck`,
     nothing written; the stamp `_p3Bars` is memory only);
   - the pet out is the pet book's active pet, found by the player's session
     id (`_partnerPid`);
   - Power's "weapon of your level" asks the equip gate itself
     (`gear.js _prog3EquipOk`) for the best rung up to index 5 (obsidian,
     ironbark), and compares the weapon's `tierMult`;
   - the power index (`power.js`) reads the partners of the build it is
     given: its fighter carries no meal and no pet, so Max HP and Resist read
     4/5 there; `power.test` 5a moved to a level-20 build (the level-30 one
     moved by 2 of 4,290, and with the partners by none);
   - `points-sim` reads the share and Special's blocks from `partners.js`
     (its PTS block lost PARTNER and SPECIAL_BLOCKS), and its calibration
     gives the worker the kit its full strength assumes (a weapon of its
     level, hardened); it still PASSES;
   - no row in `hidden.js`: four fifths is told to every player (PR 6);
   - the cap `partners` is in `caps-audit`'s allow list until PR 6 reads it.
   Tests: `partners` (43 checks; 7 planted faults, each failing it:
   a partner that raises, the switch off leaving Defense cut, Luck's size
   skipping its partner, the meal read from the phone's data, Stamina's
   0.8 twice, a hit ceiling reading the partner, the reach's bound reading
   it), and `prog3` (its room with `partners: false`: the curves at full
   strength), `power`, `caps-audit`.
4. **6984, the worker: the numbers of (d) 2 to 7.** `prog3.js` (Luck
   `dmgMax` 1.5; the Elemental scale; the smoulder in `elemental.js`, a burn
   with no element); `abilities.js` (`blocksAt`: Max Mana points count
   double, Magic as today); `index.js` stamina regen (7% of the bar a tick,
   `staminaregen.js`); the ranged default (d 7) wherever 675 is the bow's
   or staff's reach: `src/data/gameSystems.js` `BOW_RANGE_PX`,
   `STAFF_RANGE_PX`, `server/src/hitproof.js` `ARROW_PX` (the honesty bound
   follows it), `arrowblast.js`, `combat.js`'s note, and a per-lane Range
   top in `PROG3.ATK.range`; the anticheat ceiling for Luck's size (it falls: the
   ceiling may stay) and for the burn (bounded as today by the collision
   cap); each its own lower-case switch (`elemscale`, `smoulder`,
   `lucksize`, `manarung`, `stamregen`, `shortranged`) and caps where the page predicts;
   the client mirrors (`src/data/prog3.js`, `src/data/abilities.js`) and
   `mirror-audit`. **Done when**: `points-sim` reads these numbers from
   `server/src` (its PTS block shrinks to what is not yet built) and still
   passes; each switch puts today's number back.
   **Built (v2.3.6984)**, as written but for these, each on purpose:
   - the five numbers are one table, `server/src/ptsnumbers.js`
     `PTS_NUMBERS` (and its six switch readers); `PROG3.ATK.luck.dmgMax`
     stays today's 2.0 (the switch's other side) and `PROG3.ATK.range.max`
     the sword's 0.55; the page's copy is `src/data/prog3.js`
     `PTS_NUMBERS`, every field held by `mirror-audit`;
   - **Elemental's scale** is read in one place, the room's `_elemPower`
     (the stat with its edge and partner, x `_elemScale`: the lane's own
     hit after Power -- the weapon's base and skill term, x Power with its
     edge and partner, x the tier factor and the grade -- / 80), by every
     status a weapon, the lunge, the burst and a duel's blow apply; a
     collision takes the scale beside the share (`resolveElementCollision`'s
     new last argument), bounded by its cap as before;
   - **the smoulder** is a status of its own (`smoulder`, timed as a burn,
     `SMOULDER.PER_POWER` 0.3 x its power a half second, no element: never a
     collision's setup, no ward, no hold). It comes from a weapon's hit that
     leaves no burn: no gem (Elemental at 4/5, its partner) OR a gem whose
     status is not a burn (frost, venom...: Elemental full, the gem being its
     partner), as the simulator models it ("the full smoulder beside another
     gem"). On a monster (the hit and the lunge) and on a player (a weapon's
     landed blow in a duel or No man's land; not a light free swing). Not
     from the elemental burst (it always carries its element). A tick that
     rounds under 1 deals nothing;
   - **Luck's ceiling** stays at today's x3.5 (the spec's "may stay"): a page
     that has not learnt `caps.luckSize` predicts x3.5 and is never refused;
   - **the mana ladder**: `blocksAt(Magic level + Max Mana points x 2)`; the
     page's blocks count it so behind `caps.manaRung`;
   - **stamina**: the tick's 7 is `maxStamina x 7 / 100` (worked out in
     hundredths, so a bar of 100 refills exactly 7; the tick rounds the
     product up, as it did the amulet's: a bar of 103 refills 8). The page
     never predicts it (it draws the worker's stamina), so no cap;
   - **the ranged default**: the worker says `caps.shortRanged` and Range's
     top on the bow's and staff's lanes is 1.5 (`_rangeTop`). The REACH is
     the page's: it flies the arrow, aims the sight and lights the thumb
     buttons (`gameSystems.js` `BOW_RANGE_PX`, `sight.js`, `thumbSide.js`,
     `projectiles.js`, the staff orb's life), all page gameplay files, so the
     page's 300 px is a page PR of its own (it reads the cap and deletes
     caps-audit's `shortRanged` row). Meanwhile the worker's honesty bounds
     allow either rule: the reach at the larger (`hitproof.js`
     `_hitReachPx`: today's 675 x Range to +55 % is always the larger) and
     the arrow's speed at the faster (`_hitRangeMult`: the short rule's
     +150 %), so neither page is refused. The sparring partner (`spar.js`
     `ARROW_FLIGHT`, `BOLT_RANGE`) still shoots 675: not moved here;
   - caps `luckSize`, `manaRung`, `shortRanged` (each its own line in
     join.js and CAP_GATES); the burn's scale, the smoulder and stamina need
     none (the page draws what it is sent);
   - **the Stamina reason** in (b) ("the traveller's sprint") is out of
     date: since v2.3.7020 (card SPR) the sprint spends a pool of its own,
     not stamina. Asked of the owner (PR 5's READY); the simulator still
     models the sprint on stamina's refill (`walkTime`), which is why
     Stamina's few wins are the shield against a burner.
     **Answered (v2.3.6985)**: the owner, asked 18:03 UTC 2026-12-02,
     *"Shield fighter"*: Stamina is the shield fighter's stat, the bar that
     pays for blocking with a shield and for rolling, bigger and refilling
     faster; not tied to sprinting. Nothing in the game changes; (b)'s row
     says it, and the Points card says "a shield" (`src/data/say/partners.js`).
   Tests: `pts-numbers` (40 checks; 15 planted faults, each failing it), and
   `prog3` and `partners` (their rooms with the six switches thrown: they pin
   today's numbers), `mirror-audit` (the table both sides; the page told the
   caps), `statsim` (the page told the caps; the ladder's rung by the
   weight), `player-sheet` (the control's ATK 482 / 343 / 399 -> 435 / 305 /
   363 with x3.0, and today's with `lucksize: false`), `caps-audit`.
   `points-sim`: PASS before and after; its PTS block now only NAMES the
   worker's numbers, and part 0 holds the burn's power, the smoulder's, the
   mana ladder, stamina's refill and the bow's reach to the worker's readers.
5. **6985, the page: the partners shown.** The Points window's row for each
   stat says its partner and whether you have it ("Full: you wear chest
   armour" or "4/5: wear chest armour for full"); the stat pills read the
   worker's numbers (already do); `docs/UI-DESIGN-NOTES.md`; `states.mjs`;
   one phone test (`mp-partners`, `world: 'wheel'`). **Done when**: the
   owner sees on a phone, for each of the 13, what completes it and that a
   stat jumps when they put it on.
   **Built (v2.3.6985)**, as written but for these, each on purpose:
   - the page LEARNS the partners, not only shows them: `src/data/partners.js`
     is the worker's rule (held by `mirror-audit`'s PARTNERS check, every row
     over a ladder of kits and every rung), and the page's readers
     (`prog3.js`: Power, Luck's two halves, Special, Elemental, Range, Move
     Speed, Speed, Defense, Dodge, Resist; `gameSystems.js recalcDerived`: the
     three bars) take the share behind `caps.partners`. So Range and Move
     Speed now bite (the page's reach and walk: the worker still bounds them
     at full), the preview's now -> after is the worker's, and the eight
     suites' `_partnersOff` lines are gone: the mirror suites hold the page
     to the worker with the partners in, the worker-only checks give their
     characters the partner (a meal, a shield, an amulet, a storm gem) or
     read the four fifths;
   - the meal and the pet out are not on the character the readers get: the
     page hands them over from S (`src/game/partnerFacts.js`: the bread's
     `rest`, `regen`, `resist` and `xp` timers, as `cooking.js _mealRunning`;
     `petBook.js activePet`); Power's rung asks the page's equip gate
     (`src/data/partnerRung.js`, `canEquipItem`), registered so `partners.js`
     imports nothing that imports it;
   - the row is on the owner's menus (`?menus3`, Bro · Power's cards,
     `Menus3Partner.jsx`): "Full · chest armour" / "4/5 · chest armour" on the
     card, the whole sentence under the cards for the card touched; the old
     Points window (`?menus3=0`) shows none;
   - the screen is `menus3-partners` (states.mjs, UI-DESIGN-NOTES).
6. **6986, the page: the short reach flown** (PTS part 10, the page half of
   (d) 7). Behind `caps.shortRanged` (wsClient.js state_sync, one call:
   `partnerFacts.js prog3PageCaps` hands it to `src/game/shortReach.js
   shortReachCap`) the page flies the bow's arrow and
   the staff's bolt from 300 px and Range on those two lanes to +150 %; with
   no cap (an older worker, or `shortranged` thrown) the page is today's
   exactly (675 px, +55 %). **Built (v2.3.6986)**:
   - ONE number, `prog3.js prog3RangedBasePx()` (300 or 675), and two
     reaches, `src/data/rangedReach.js` `bowReachPx(rpg)` / `staffReachPx(rpg)`
     (their own file: gameSystems.js is at its four-lines line): the arrow's plant
     (`projectiles.js`), the orb's life (`staffOrbLife`, 60 ticks from 135),
     the shot gates and the aiming line (`monsterCombat.js`, `dodge.js`,
     `playerActions.js`, `effectsRenderer.js` one line, BroTown's flick help),
     a peer's arrow and a peer's bolt with no life (`gameEvents.js`), the
     Stats tab's sim (`statSim.js reachOf`). `BOW_RANGE_PX` and
     `STAFF_RANGE_PX` stay 675: the worker's honesty floor and the pins;
   - Range's top: `prog3.js prog3RangeTop(cat)` (the worker's `_rangeTop`), so
     `bowRangeMult` / `staffRangeMult` (the arrow's speed and reach multiple,
     the stat pills' "+x %") are the worker's; the sword's stays +55 %;
   - the aim sight and the thumb buttons: `sight.js setSightShotPx` (no
     imports there: handed the number by `shortReach.js`); `thumbSide.js
     reachRange` reads `sightShotPx()`, so Block and the specials light at the
     arrow's reach, never past it;
   - the hit test's refusals are unchanged, so the bow's sight gate (TRAPS
     236) only follows the reach, which both read from `bowReachPx`;
   - not moved: the sparring partner (`spar.js`, the worker's and the
     page's) still shoots 675; a PvP swing's claim stays `min(250, ...)`.
   Tests: `mirror-audit` (the page's reach, the orb's life, the sight and the
   thumb buttons equal the worker's `_rangedReachPx` at 0 to 150 Range points,
   both ways the cap goes, never past `_hitReachPx` + slack nor
   `_hitRangeMult`; two planted faults each RED), `thumb-side` 13,
   `caps-audit` (its `shortRanged` allow row gone), `mp-shortreach` (a bow
   and a staff at 300 px and beyond, the cap on and off).

Each PR runs `node tools/dev/precheck.mjs`, the server suite and
`points-sim` (it must still PASS).

## (i) Stamina and the shield: one bar, a block costs by the hit (v2.3.6987, the PTS sessions' part 9)

The owner, 2026-12-02 UTC (in the orchestrator's session): Stamina is for the
**"Shield fighter"** (about 18:50: its bar pays for blocking with a shield and
for rolling, not the sprint, which has its own pool since v2.3.7020); *"I
don't want it to provide extra defense. Maybe like a total "shield hp" with a
"shield hp generation" per second?"* (about 19:00); and, of the two ways put
to them, **"One bar"** (about 19:10). So:

- **The stamina bar IS the shield's hp.** No second bar on the phone. Its
  refill is the bar's (7 % a tick, `stamregen`; none while the shield is up).
- **A blocked hit drains the bar by how hard it would have hit**, not a flat
  10 (`server/src/blockhit.js`, switch `blockbyhit`, cap `blockByHit`):
  `10 x (the blow / an ordinary hit of your level) x the shield x Bulwark`,
  at least **2**, at most **half the bar**. "An ordinary hit of your level"
  is what an ordinary-kind monster of your character level hits (the
  worker's own monster curve), so such a monster still costs 10 at every
  level: a swarm 6, a brute 13, its slam 26 (until its one-hit rail), a
  level-40 character blocking a meadow slime 2. A player's blow in a duel or
  the arena is priced the same way by the worker's own roll of it (its crit
  in it); a bow's arrows cost less each than a staff's bolts.
- **No single blow breaks a full guard**: one takes at most half the bar, so
  a boss's slam leaves you half and the next breaks it (3 s, as before). A
  bar under the blow's price breaks on one blow.
- **A better shield loses less per point**: the drain x 1 / sqrt(the shield
  tier's tierMult), at most half off, from the worker's own tier table by
  the shield's gearBase. The Pine Shield (the only shield any road hands out
  today) is the full price; a legacy forged one on file pays less (iron
  11 %, black steel 15 %, diamond 32 %). Its gem is not read (TRAPS §305).
- **The shield gives no defence**: a blocked hit is stopped whole, as since
  v2.3.232. Its card now says, against a worker with the cap, what an
  ordinary blocked hit of your level costs with it ("Block cost: 10 Energy a
  hit") and what it saves when it saves anything, in place of the Block %
  and Defence numbers nothing in a fight reads. (Its "Stamina +15" is
  display only too: the worker's bar is 100 + 3 a point; left as it was,
  flagged.)
- **What keeps its meaning**: the parry (free, 10 back, the stagger), the
  hold (5 a tick), the snowball's and the volley's free block, the guard
  break at 0 (`_guardTo`), the arc, Bulwark (1 on every prog3 character).
- **Stamina's reason** in (b) is therefore the shield fighter's guard: a
  bigger bar is more shield hp, and with blocks priced by the hit, every
  point of bar absorbs about the same damage (a tenth of an ordinary hit)
  whatever hits you.

**The referee (e) and this change.** `points-sim` now prices a block by the
hit too (it reads `blockhit.js`; a duel's blow is the average of its plain
hits and its specials). Stamina's one win before this change, a level-40
staff's guard in a duel against a burner (4.1 % against Resist's 3.6 %, a
0.5 % lead), sat exactly at the old flat 10: priced by the hit the burner's
blows cost 11 to 12, and Stamina's next point there is worth 2.5 %. Every
other row moves by a few tenths. Tried: no exponent on the hit from 0.5 to
1.5, and no duel discount from 0.6 to 1, brings it back (a flat 10 does);
so `points-sim` FAILS on Stamina alone with this PR. Put to the orchestrator
(part 9's READY) with the ways out.

**Stamina's second job (v2.3.6988, the PTS sessions' part 10).** The owner,
about 21:24 UTC 2026-12-02, to those ways out: *"Go your picks including
A"*: (a), **each Stamina point makes a blocked hit a little cheaper**, so
Stamina is the shield fighter's stat twice over: a bigger bar, and less off
it a blow. The drain x (1 - 0.40 x curve(points x its partner, 10)), the
curve every cut reads (the first points buy most): 5 points 13 % off, 10
points 20 %, 20 points 27 %, 40 points 32 %, never 40 %. Its partner is the
shield (4/5 without, as for the bar). Together with the shield's own saving
the two multiply, never below **35 % of the price** (a block is never nearly
free; the floor of 2 still holds). Switch `stamblock` (off: part 9's price
exactly), cap `stamBlock` (its own line): the Points window then says
"+3 max stamina, and blocked hits a little cheaper" and prices "Guard holds
vs. a slime" with the saving. `points-sim` reads it (`blockhit.js`
`stamBlockMult`) and PASSES: Stamina is the best next point in 6 cases (a
level-40 bow's guard against a burner, 5.0 % against 3.6 %, a 1.4 % lead),
and no build is best everywhere.

## (h) Open choices for the owner (at most three; the recommendation first)

1. **Max Mana's partner is an amulet, and an amulet needs gold nuggets (one
   in 10,000 kills).** So Max Mana sits at 4/5 for nearly everyone.
   **Recommended: keep it** (the late partner; 4/5 still pays). Other ways:
   make a Simple amulet a quest reward, or make the partner the staff in your
   staff slot.
2. **A weapon below your best: 3 points for its own stats** (as today).
   **Recommended: keep.** The other way, 6 free points for every weapon's
   level, would let a character train all three weapons for character
   points: three times the character stats for the same level.
3. **The bow's and staff's default reach** (your question, 06:33). Today
   both reach **675 px**: about 7 bro heights (a bro is about 100 px tall),
   past the side edge of an upright phone (it shows about 850 x 1330 game px,
   so a shot already stops about 400 px to the side). **Recommended: 300
   px** (3 bro heights, a third of the screen's width: past the monsters'
   120 px notice and the 220 px fight ring, inside the screen every way), and
   Range for the bow and staff to **+150%**: 5 points 450 px, 10 points 525,
   20 points 600, 40 points 660, a level-40 build leaning on Range (82
   points) 701, past today's. Other ways: 400 px (a gentler cut; the bow stays
   the duel's strongest), or 300 px with Range's +55% kept (Range buys back
   only to 465, never today's).

## FLAGS: what I chose / the other way

- **Stamped free points** (they buy the weapon that earned them, or the
  character) / unstamped (any weapon). The owner's words name "the leveled
  up primary combat skill".
- **One factor, 4/5, for every partner** / a factor a stat. One number to
  learn.
- **Partners from gear that exists** / a new set-bonus system.
- **Dodge: no shield** / greaves. It makes the shield a real fork (Stamina
  full, Dodge 4/5) instead of a free extra.
- **Resist: a pet** / a gem in the shield. Pets already ward their land's
  element; the shield's gem stays unused (the server reads none today).
- **Luck: a hardened weapon** / a pet. Hardening's first step is cheap (500
  gold, one bar, 80%); a pet is a 1% catch.
- **Power: a weapon of your level** / hardening. Rungs past obsidian have no
  ore yet, so the "best rung" is capped at what the forge makes.
- **Special: a pairing** (6 mana blocks) / an item. The stat cannot fire
  without mana; the pairing says so.
- **Elemental grows with your hit after Power** / flat as today. Power then
  grows everything you deal, which is Power's reason to come first.
- **The ranged default 300 px, Range +150% for those two lanes** / 400 px, or Range kept at +55%.
- **Luck's size x3.0** / today's x3.5. **Stamina regen 7% of the bar** /
  flat 7. **Max Mana points count double on the ladder** / Magic levels too
  (that would also give a staff more blocks).
- **The re-deal: every point back, free, once** / keep placed points and add.
- **The orchestrator's reading, corrected from the code**: the count of
  points for the best weapon is already 6 today (3 + 3); Elemental with no
  gem does nothing (not "somewhat underpowered"); a shield's own stats and an
  amulet's gems other than flame, storm and wind are not read by the worker;
  armour multiplies after Defense (outside the combined floor); the free
  reset is refused in a fight and within a minute of the last.
- **The model, not the worker, decides the fight**: the simulator proves the
  DESIGN against a model of play whose hit and sink are the worker's own
  (part 0). PR 4 makes it read the new numbers from `server/src`.

*Sources: server/src/prog3.js (PROG3, prog3Curve, prog3Edge, _prog3AwardXp,
_handleProg3Allocate, prog3RespecPoints), skillpoints.js, pointsreset.js,
combat.js (_computeAttackDamage, _applyDamage, _armorDrMult), abilities.js
(BLOCKS), elemental.js, oneformula.js, data.js, hardening.js,
wheeldungeon.js, index.js (stamina regen); docs/GDD-AS-BUILT.md part 3 and
5; docs/specs/one-level.md, progression-v3.md, relative-points.md,
stat-families.md, no-stat-cap.md, points-reset.md, skillpoints-door.md.*

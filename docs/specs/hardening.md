# Quality Grades + Hardening v1 — v2.3.1131

BALANCE-PLAN §4.6b/§4.6c (the formally adopted specs — the canonical
numbers), shipped server-side. Two loot layers in their §4.4 positions:

```
effective_base = (weapon_base + hardness × 1.0417) × quality_mult
damage         = (effective_base + stat × 0.1667 + channel) × tierMult × …
```

At Hardness 0 / Normal quality this reduces **exactly** to the prior
live formula — `tools/balance-sim.mjs` asserts the equivalence at
startup, and the server/client implementations mirror the sim's
structure (quality/hardness on the RAW weapon base, pre-tierMult).

Server code: `server/src/hardening.js`; `QUALITY_GRADES` in
`server/src/data.js`. Tests: `server/test/hardening.test.mjs`.

## ⚠ Name collision (load-bearing)

The client has a PRE-EXISTING "Harden" — the reforge-affix doubler
that writes `weapon.hardenBonus` (ForgePanel/WoodworkPanel, pure
client stat affixes). **That is a different system.** This one uses
distinct fields (`weapon.hardness` int 0–5, `weapon.temper` int) and
the wire verb `harden_weapon`. Never merge or rename them into each
other.

## Quality (§4.6b)

| Grade | Mult | Rate |
|---|---|---|
| Normal | ×1.00 | 90.1% |
| Rare | ×1.30 | 9% |
| Elite | ×1.75 | 0.9% |
| Godly | ×5.00 | 1 in 2,000,000 |

**v2.3.2664 (owner: "especially differences between normal, rare, elite, and
godly (literally one in millions so make it basically game breaking good)"):**
the grade now multiplies a weapon's **whole hit**, after the tier factor,
instead of only its 10-point base — on the base it faded to +12.5 % for a
godly blade by skill 100 (`data.js weaponQualityMult`, applied by
`_computeAttackDamage` and `_maxWeaponDmg`). `_weaponEffBase` carries hardness
alone. The weapon's tier enters the roll as `tierMult^1.5`
(`weaponTierFactor`, each forge tier ~+18 % instead of ~+11 %). Armour, on its
own whole-step scale (copper 1.0, iron 2.0 — `monster-drops.md` "Two ladders,
one metal"): +7.5 % chest / +5 % legs per tier, a five-tier ladder whose sets
read 44 / 53.1 / 61.5 / 69.1 / 75 %; the grade still multiplies the tier, and
each piece's grade also raises the 75 % ceiling (`QUALITY_GRADES.armorLift`:
rare +2.5, elite +5, godly +10 points — a full set's ceiling is 75 / 80 / 85 /
95 %), so the grades stay apart at the top of the ladder. A godly iron set is
92 %, and the godly grade counts only on a server-minted armour piece (an
unproven godly claim on the legacy lane counts as elite — `monster-drops.md`).
Armour tiers above iron need 5 Defense each (`monster-drops.md`, "The Defense
requirement"). The client mirrors all of it behind `caps.gearq`, predicting the
old math against an older worker. Measured at Melee 8 with an iron greatsword against an
at-level brute: normal 4.6 hits, rare 3.7, elite 2.9, godly 1.15.

Rolled ONCE at server mint, immutable. **v1 rolls at the forge only**
(the sole server-side weapon mint). Monster weapon drops are still
client-minted (`monsterCombat.js:2275` etc.) and are **stripped** of
quality/hardness/temper on join ingest — a forged godly would raise
its owner's own anti-cheat damage ceiling. Drop-time quality ships
with the server-side weapon-drop migration (successor item below).

## Hardening (§4.6c)

| From → To | Success | Cost (v2.3.3139) | Cost before |
|---|---|---|---|
| H0→1 | 80% | 500g + 1 | 500g |
| H1→2 | 20% | 1,000g + 2 | 2,000g |
| H2→3 | 5% | 2,000g + 3 | 8,000g |
| H3→4 | 1% | 4,000g + 4 | 32,000g |
| H4→5 | 0.5% | 8,000g + 5 | 128,000g |

The "+ n" is the weapon's MATERIAL: its metal's bars for a sword, its own
wood's hardened wood for a bow or a staff. Every attempt pays, won or lost.
Which material, and the switches back to the old column: "v2.3.3139: bars or
hardened wood, and gold that doubles" below.

- +1.0417 effective base per level (GDD's +5 ÷ 4.8 code scale).
- **Failure resets hardness by the Temper pity band** (evaluated on
  the temper BEFORE this failure): 0–19 → reset to 0 · 20–49 → −2 ·
  50–99 → −1 · 100+ → no reset. Temper +1 per fail, 0 on success.
  **Since v2.3.3529 a failure KEEPS the level** and the band applies only
  with the `hardenkeep: false` kill switch: "v2.3.3529: a failure keeps the
  level" below.
- **The crafting skill gates ACCESS, never odds**: max hardenable
  material tier index = `floor(skill / 5)` (tier index =
  position in the BLACKSMITH/WOODWORKING tier tables; legacy weapons
  without a `gearBase` rank by tierMult). The skill is Blacksmithing for a
  sword and, since v2.3.3481, WOODWORKING for a bow or a staff
  (`hardenIsWood`; the owner, asked which: "Do woodworking"). The refusal
  names it: "Need Woodworking Lv5 for this tier". Kill switch
  `hardenwoodskill: false` (Blacksmithing for every weapon, as before);
  `caps.hardenwoodskill` tells the Woodworker's line which to say.
- **v2.3.3524: the level that MAKES the tier.** The owner: "Hardening should
  only require the same smithing level as it takes to smithing that item
  tier". Against `caps.forgeladder` the gate is the weapon's own tier row's
  `minLvl` (server/src/forgeladder.js `_hardenLevelFor`, the game's copy
  `hardenLevelFor` in src/data/hardenCosts.js): a copper greatsword Smithing
  1, iron 5, black steel 10, five more a tier; a bow or a staff its wood's
  Woodworking level (pine 1, softwood 6, hardwood 11 ...). A legacy weapon
  with no `gearBase` is ranked by tierMult as before, on the table of the
  bench that makes its kind. Only the level moved: the tier index still picks
  the bars or hardened wood. `forgeladder: false` puts back `floor(skill / 5)`
  (docs/specs/blacksmith-2026-10-19.md).
- Gold is a pure sink, single mutation on live ps (gamble pattern).
  The guard gear lock (threats.md) blocks hardening — it mutates the
  equipped weapon.

## v2.3.3139: bars or hardened wood, and gold that doubles

The owner: "I think hardening should cost 1 bar per level (hardening lvl 1
cost 1 bar, hardening lvl 2 costs 2 bars, and a doubling gold cost per
level) ... up until lvl 5 (which is almost impossibly hard)", then "I meant
1000 for lvl 2, 2000 for lvl 3, etc". And for bows and staffs: "Maybe 5 logs
of the raw material can make one 'hardened (name) wood' raw material so it
mirrors the same structure. Also for the number required and gold too".

- **Gold** doubles a level instead of quadrupling: `500 × 2^H` for the
  attempt from H (`HARDEN.COST_FACTOR` 2; the old 4 kept as
  `OLD_COST_FACTOR`). The last attempt is 8,000g, not 128,000g.
- **A material**: the attempt at H(n) takes n of it (`HARDEN.MATS_PER_LEVEL`
  1, `hardenAmountFor`), every attempt, won or lost, like the gold. The odds
  are untouched, so H5 stays the 1-in-2.5-million climb.
- **Which material** (`hardenMaterialFor(tierIdx, wood)`, `hardenIsWood`):
  - a **sword** (any melee weapon) takes **bars**, by its material tier, the
    same index the Smithing gate reads (`_weaponTierIndex`;
    `HARDEN_BAR_BY_TIER`): tiers 1-2 copper, tier 3 iron, tier 4 and up black
    steel. So a copper blade takes copper bars, an iron blade iron and a black
    steel blade black steel; the wood tier takes copper, titanium and beyond
    black steel until their own bars exist;
  - a **bow or a staff** takes **hardened wood of its own wood**
    (`HARDEN_WOOD_BY_TIER`, read off `HARDENED_WOOD.RECIPES` in
    WOODWORKING_TIERS order): a pine bow Hardened Pine Wood, a maple staff
    Hardened Maple Wood; the woods past maple take maple's until their own
    logs grow. Wood is a `ww_` gearBase or the bow's and the staff's slots, so
    an old bow with no `ww_` gearBase (ranked by tierMult, as the gate does)
    takes wood too;
  - another material never counts: iron bars never pay for a copper blade,
    and bars or raw logs never pay for a bow.
  - The first cut of v2.3.3139 put bows and staffs on bars by their wood's
    tier; the owner's answer replaced it with hardened wood.
- **Hardened wood** is made at the Woodworker: one log of a tree makes one,
  as one ore makes a bar (since v2.3.3981, the owner's one-to-one; it was
  five each, and `onetoone: false` brings that back) (`server/src/hardenedwood.js`,
  its own spec: `docs/specs/hardened-wood.md`). So the n bars or hardened wood
  an attempt at H(n) takes are n ore or logs now, five times cheaper.
- **Order of the checks**: the Smithing gate, then the gold (`no-gold`),
  then the material (`no-materials`, "Need 3 Iron Bars", "Need 1 Hardened
  Pine Wood"), then gold and material come off together and the roll happens
  -- the single-mutation settle as before. A refusal takes nothing.
- **The screens** read the same table (`src/data/hardenCosts.js` and
  `src/data/hardenedWood.js`, held to the worker's by mirror-audit): the
  Blacksmith's Upgrade tab shows the bar's picture with "have / need" beside
  the gold, and its Harden button is off until both are there; the
  Woodworker's Harden button says "Attempt H2 (1000G + 2 Hardened Pine Wood ·
  20%)" or what is missing ("Need 1 Hardened Pine Wood more"). A failed
  attempt's words over the player say the material too: "Hardening failed!
  (-1000G, -2 Copper Bars) → H0".
- **Kill switches**:
  - `hardenmats: false` in liveflags puts the old ladder back for every
    weapon (500 × 4^H gold, no material) and stops advertising
    `caps.hardenmats`, so the screens show that ladder again. Against an older
    worker (no cap) the screens show the old ladder too, which is what it
    charges.
  - `hardenedwood: false` stops hardened wood being made and puts bows and
    staffs (only) back on the old gold-only ladder, so nothing asks for a
    material that can no longer be made; swords keep their bars. The screens
    follow `caps.hardenedwood`.
- Tests: `hardening` suite §8b (the ladder, the bar by tier, refusals before
  the roll, exactly n bars and the gold spent, the ledger, a forged
  `stats_update` cannot pay, `hardenmats: false`) and §8c (a pine bow and a
  maple staff take their own hardened wood, bars and raw logs never pay for
  a bow, `hardenedwood: false`); the `hardenedwood` suite; mirror-audit
  "hardening" and "hardened wood"; `mp-hardenbars` on a phone (both halves).

## Wire surface

| Direction | Type | Payload | Notes |
|---|---|---|---|
| c→s | `harden_weapon` | `{slot: weapon\|rangedWeapon\|staffWeapon}` | Explicit case. |
| s→c | `harden_result` | `{success, slot, cost, material?, amount?, hardness, temper, odds}` or `{success:false, error, message}` | Private. Errors: `not-now`, `bad-slot`, `no-weapon`, `maxed`, `skill-gate`, `no-gold`, `no-materials` (v2.3.3139). `material`/`amount` (v2.3.3139): the bars or hardened wood the attempt took and how many, absent on the old ladder. Weapon state, gold and the bag ride the authoritative player_state echo. |

`harden_result` is in `PRIVILEGED_EVENTS`. Capability:
`state_sync.caps.harden` gates the new panel sections;
`state_sync.caps.hardenmats` (v2.3.3139) says the worker charges a material
and the doubling ladder, and `state_sync.caps.hardenedwood` (v2.3.3139) that
it makes hardened wood and charges it for bows and staffs.

## Storage / ledgers

| Key | Value |
|---|---|
| `harden_ledger:<pid>` | last 50 attempts `{ts, slot, type, from, to, success, cost, material?, amount?, temper}` (§17.5; `material`/`amount` since v2.3.3139) |
| `harden_h5_log` | global H5-mint timestamps, pruned to a 90-day window — **INV-27 monitoring only** (≤10 per 90 days is the health check, never enforcement) |

## Sanitizer contract

`_sanitizeWeapon(w, strict)`:
- default (stored blob, server-held stash, market escrow): CLAMPS —
  quality to the enum (else dropped), hardness to [0,5], temper to
  [0,9999]. The server wrote these; keep them.
- `strict=true` (client-supplied join bootstrap ONLY): STRIPS all
  three fields.

## Client

- `weaponEffBase(rawBase, wpn)` + `QUALITY_MULTS` in gameSystems.js;
  `calcWeaponDmg`/`calcSpecialDmg` accept an optional trailing weapon
  param (identity when absent — untouched call sites are unaffected);
  weapon-passing call sites: projectiles/playerActions/dodge/
  monsterCombat/BroTown/InventoryPanel + the BottomDashboard inline
  duplicate.
- ForgePanel + WoodworkPanel: caps-gated "⚒️ Hardening" sections
  (H level, odds, cost, temper hint) sending `harden_weapon`.
- InventoryPanel active-weapon row shows a text quality badge
  (ELITE ⭐ / GODLY ✨) + `H<n>`.

## Successor notes

- **Drop-time quality — SHIPPED v2.3.1141.** Monster weapon drops are
  server-minted (`_rollWeaponDropForKill`, index.js) riding the loot
  pile with their own claim flag; `_rollWeaponQuality` applies at the
  drop mint; strict-strip for join blobs unchanged. The client mint
  paths remain only as the legacy-worker fallback, gated on
  `!caps.weaponDrops`. **v2.3.3209:** that random weapon is out of the
  game (the owner, on the monster codex's drop table: "Remove it from the
  game"); a kill's one weapon is the Iron Great Sword's 1-in-500
  (`_rollIronWeaponForKill`), minted and graded the same way, and
  `caps.weaponDrops` stays true for it.
- **Mystery reveals (§4.6b.ii) — SHIPPED v2.3.1141.** The pile
  broadcast (`_serializePile`) carries `hasWeapon`/tier/type/name but
  NEVER quality; the picker's private `loot_credit` carries the full
  blob — that private delivery IS the reveal. Client renders the pile
  label as "name ?" until claimed. Fancier reveal art is a cosmetic
  follow-up.
- **Sell value deliberately unchanged**: `_weaponSellValue` ignores
  quality/hardness (no forge-lottery → vendor arbitrage). Revisit
  with marketplace pricing if elite listings need price floors.
- Stash-row quality badges + quality border art (Gold/Notched,
  Prismatic/Radiant per GDD §4.6b) are cosmetic follow-ups.

## v2.3.3161: the material is decided by the weapon, not the slot

`hardenIsWood(w, slot)` (server `hardening.js`, the game's copy in
`src/data/hardenCosts.js`) used to answer "wood" for anything in the bow or
staff slot. Until v2.3.3160 (gear.js `_weaponSlotFor`), `equip_request` let a
sword sit in the staff slot. Reproduced on main: an iron sword there was
hardened with Hardened Hardwood and never paid an iron bar, and a black-steel
greatsword in the bow slot took Hardened Cedar Wood. That is about 40% cheaper
at Diego's counter, and it let a smith with no Smithing for black-steel bars
harden a black-steel blade.

Now a `ww_` gearBase or a bow or staff TYPE is wood, any other typed weapon
takes its metal's bars, and only a weapon with no type at all (a legacy blob)
still goes by its slot. For every weapon the game's own screens can seat, the
answer is the one the slot gave. No price, odd or rule changed.
`hardening.test.mjs` §8b: three new checks (two fail on main).

## v2.3.3529: a failure keeps the level

The owner: "after a successful harden completes you don't revert back to a
hardening level prior.. so if you complete hardening 2 the worst that can
happen is you just stay at hardening 2 and lose resources."

Before this, a failed attempt dropped the weapon back by the Temper pity band.
Temper counts the failures since the last success and is 0 right after one, so
nearly every failure sent the weapon all the way back to H0. The Upgrade tab
said so: "Fail → H0".

**Now.** A failed attempt leaves the weapon at the level it had
(`hardening.js` `_handleHardenWeapon`):

- the gold and the bars or hardened wood are still taken, as on any attempt;
- the odds, the gold ladder and the materials are unchanged;
- Temper still counts the failures in a row (the ledger records it, and the
  kill switch's band reads it), but nothing else uses it.

**What it costs now.** To reach each level starting from H0, on average:

| Reach | Before (the pity band, about) | Now |
|---|---|---|
| H1 | 1.25 attempts, 625 gold, 1 material | the same |
| H2 | 11 attempts, 7,800 gold, 16 material | 6.25 attempts, 5,625 gold, 11 material |
| H3 | 214 attempts, 177,000 gold, 336 material | 26 attempts, 45,625 gold, 71 material |
| H4 | ~21,000 attempts, ~18 million gold | 126 attempts, 445,625 gold, 471 material |
| H5 | ~4.3 million attempts, ~3.6 billion gold | 326 attempts, 2,045,625 gold, 1,471 material |

The "Before" column for H1 to H3 is simulated with the band (2026-10-20). For
H4 and H5 it is worked out as "every failure goes back to H0", which the band
softens only slightly. "Material" means bars for a sword, or hardened wood for
a bow or staff (five logs each).

H5 goes from all but impossible to a long, costly grind. The owner once called
it "almost impossibly hard". If it should stay rarer, the levers are the odds
at H3 to H5 (`HARDEN.ODDS`) or the cost of an attempt, not the reset.

**The game says so** against `caps.hardenkeep`; an older worker keeps the old
words:

- the Blacksmith's Upgrade tab shows "Fail keeps H2" where it said "Fail → H0";
- the Woodworker's Harden line says "Fail keeps H2" where it said "Fail resets
  hardness (Temper N softens it)";
- a failed attempt's words are "Hardening failed! (-2000G, -3 Copper Bars)"
  and "You keep H2", with no temper line.

**Kill switch.** `hardenkeep: false` in the live flags brings the pity band
back and un-advertises `caps.hardenkeep`, so the windows say the old rule again.

**Tests.** `hardening.test.mjs` §6:

- at temper 0, 5, 25 and 55 a failure keeps H3;
- the owner's own case: a failure at H2 stays H2 and still takes the 2,000
  gold and 3 bars;
- under `hardenkeep: false`, the four bands as before and the cap off.

§8b's iron blade and §8c's pine bow now keep H1 after their failure (both had
counted on dropping to H0).

## v2.3.5096 · Paid attempts to finish each step

The current default guarantees H1 through H5 by paid attempt 1, 4, 10, 20
and 40 respectively, including that attempt. Before the guarantee the usual
odds apply. A miss adds one to the equipped weapon's saved temper. A success
clears it. Existing temper counts in full, so even an over-limit weapon
still needs one paid attempt. Refusals leave it alone. Costs, level checks,
materials, achievements and the H5 monitoring log are unchanged.

Both layouts at the two benches display the actual chance and remaining
tries including the guaranteed try, gated by `caps.hardenlimit`. Workers
with `hardenlimit: false` or the older `hardenkeep: false` remove the
promise. The former retains the counter, the latter restores its original
drop-back behavior. There is no new saved field or request argument.

With materials enabled and failure keeping the level, full H0 to H5 mean
gold falls from 2,045,625 to 383,028. The maximum is 424,500 gold and 319
materials. Run `node tools/dev/hardening-sim.mjs` for the assumptions,
exact totals and a seeded 100,000 runs. Revisit the INV-27 monitor's
threshold after measuring H5 completions in play.

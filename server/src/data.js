/* ═══ SERVER DATA TABLES — extracted from GameRoom (P4 slice 2, v2.3.1115) ═══
 *
 * Moved VERBATIM out of the method bodies in index.js; the lookup methods
 * (_getArchetype, _getZoneConfig, _fishHealAmount, _getCookingRecipe,
 * _getShopItem, _QUEST_REWARDS_DATA, _BLACKSMITH_TIERS_DATA,
 * _WOODWORKING_TIERS_DATA) remain in GameRoom so no call site changed.
 * These MIRROR client tables -- each carries the same keep-in-sync
 * obligation the inline comments always had:
 *   ARCHETYPES         <-> src/data/gameSystems.js ARCHETYPES
 *   ZONES              <-> src/data/zones.js (level bands MUST match)
 *   FISH_TIERS         <-> src/data/lifeSkills.js FISHING_TIERS
 *   COOKING_RECIPES    <-> src/data/gameSystems.js (index order matters)
 *   DISHES             <-> src/data/gameSystems.js DISHES (v2.3.3130)
 *   SHOP_ITEMS         <-> src/ui/panels/buildings/VendorPanel.jsx
 *                          (v2.3.1151: pointer fixed -- the vendor table
 *                          moved out of BroTown.jsx in the v2.3.882
 *                          decomposition; test/mirror-audit.test.mjs
 *                          extracts from that path, keep them together)
 *   QUEST_REWARDS      <-> src/data/gameSystems.js QUEST_CHAINS rewards
 *   BLACKSMITH/WOODWORKING_TIERS <-> src/data/gameSystems.js            */

/* v2.3.1140: BF-1 fix -- monster HP curve centralized + ramp flattened
 * 1.065 -> 1.052 so mid-band kill times pass the §6.5 audit gates (HP
 * compounded past linear player damage growth across L25-L80).
 *   MONSTER_HP_CURVE <-> src/data/gameSystems.js MONSTER_HP_CURVE
 * Consumed by _spawnZoneMonsters (index.js) and _dungeonMonster
 * (dungeon.js).  Damage/XP/gold curves stay inline at those call sites
 * (unchanged by BF-1; centralize them if they ever need tuning). */
export const MONSTER_HP_CURVE = { base: 12.5, ramp: 1.052, plateau: 1.035, endgame: 1.025, flat: 100, flatLow: 50, flatLowMaxLvl: 2,
  flatRamp: 1.10, flatPlateau: 1.035, flatEndgame: 1.025 }; /* v2.3.1346: owner — every monster +100 HP flat.  v2.3.1364: owner — Lv1-2 monsters carry 50 LESS of it (flatLow) so starter fights don't feel spongy.  v2.3.3055: the flat GROWS from Lv3 (flatRamp…), see monsterHpFlat */

/* ═══ v2.3.3055: MONSTERS GROW WITH THEIR LEVEL ═══
 * Owner, 2026-10-05: "I'm easily crushing higher level monsters right now.
 * Difficulty doesn't seem to be scaling at all (lvl 7 killing lvl 17 slimes
 * easily)."  Measured, it barely did: the +100 flat (v2.3.1346) was the same
 * at every level and the curve under it is tiny at these levels (a fodder's
 * curve part is 18 HP at Lv17), so a Lv17 slime had 118 HP against a Lv3's
 * 109 -- +8% across fourteen levels -- and hit 4.5% harder a level.
 *
 * So the flat grows: 100 at Lv3, then +10% a level (flatRamp) through the
 * monsterStat phases -- Lv5 122, Lv7 147, Lv10 195, Lv17 380, Lv20 506,
 * Lv30 1,311 -- and the damage ramp's first phase is 1.065 (was 1.045,
 * MONSTER_DMG_CURVE below).  Lv1-2 are UNCHANGED (flatLow, and 1.065 and
 * 1.045 both round to 12 and 13), so the starter stretch plays as before.
 * A fresh character met a Lv17 slime in 5.6 swings taking a third of its
 * HP; now 19 swings, and it is the slime that wins.  Fought at your level
 * with the points and gear of that level, a kill stays ~4 swings.
 *
 * Mirrored in src/data/gameSystems.js (monsterHpFlat, MONSTER_DMG_CURVE);
 * mirror-audit and zones.test pin both. */
export const MONSTER_DMG_CURVE = { base: 12, ramp: 1.065, plateau: 1.025, endgame: 1.018 };

/* v2.3.1364: level-aware flat HP term.  Use this instead of reading
 * MONSTER_HP_CURVE.flat directly at spawn sites — Lv1-2 gets flatLow.
 * MIRRORED in src/data/gameSystems.js monsterHpFlat (keep in sync). */
export function monsterHpFlat(level) {
  const low = MONSTER_HP_CURVE.flatLowMaxLvl || 0;
  if (level <= low) return MONSTER_HP_CURVE.flatLow || 0;
  const flat = MONSTER_HP_CURVE.flat || 0;
  if (!MONSTER_HP_CURVE.flatRamp) return flat;
  /* v2.3.3055: `flat` at the first level past flatLow, growing from there */
  return monsterStat(flat, level - low, MONSTER_HP_CURVE.flatRamp, MONSTER_HP_CURVE.flatPlateau, MONSTER_HP_CURVE.flatEndgame);
}

/* v2.3.3055: the RETIRED T2 point table's yardstick keeps the flat it was
 * tuned against (t2BenchStats below) -- a legacy reader must not move. */
export function t2BenchFlat(level) {
  return level <= (MONSTER_HP_CURVE.flatLowMaxLvl || 0) ? (MONSTER_HP_CURVE.flatLow || 0) : (MONSTER_HP_CURVE.flat || 0);
}

/* v2.3.1153: damage channel was repriced flat-in-tierMult -> a
 * tier-independent multiplier (+49.5% at 99 pts).
 * v2.3.1343 (owner directive 2026-07-16, kid-simple reprice): FLAT
 * +1/pt again, but added POST-tier POST-variance (pre-crit/buffs) in
 * _computeAttackDamage — "+1 damage per point" is the kid sentence,
 * and post-roll flat can't compound with tier like the pre-1153
 * version did.  Imbalance accepted by design (fun-first).
 *   DAMAGE_CHANNEL_FLAT <-> src/data/gameSystems.js DAMAGE_CHANNEL_FLAT
 *                           (and WEAPON_CHANNELS damage-role perPt) */
export const DAMAGE_CHANNEL_FLAT = 1;

/* v2.3.1345 (owner round 2): ACCELERATING FLAT + COUNTER SKILLS.
 * Point N in a free-running channel is worth 2·UNIT·N (always bigger
 * than the point before); cumulative = UNIT·p·(p+1).  Crit/dodge are
 * deterministic accumulators at rate 0.005/pt ("every Nth hit").
 * Mirrors src/data/gameSystems.js t2Accel/T2_UNITS/t2CounterRate —
 * mirror-audit ties them. */
export const T2_UNITS = {
  /* v2.3.1415: critDmg 1.5 -> 4 (owner balance pass — crit build hits
     per-point parity with the damage channel; see the client
     gameSystems.js T2_UNITS note).  Keep in lockstep with the client. */
  damage: 1, critDmg: 4, ironskin: 0.5, resilience: 1, thorns: 1,
  secondwind: 2.5, vigor: 2, recovery: 1, lifeblood: 1.5, stamina: 1,
};
export function t2Accel(pts, unit) {
  const p = Math.max(0, Math.min(100, Math.floor(pts || 0)));
  return Math.round(unit * p * (p + 1));
}
export function t2CounterRate(pts) {
  return Math.max(0, Math.min(100, Math.floor(pts || 0))) * 0.005;
}

/* ═══ v2.3.1451: BENCH-LOCKED T2 PRICING (owner directive 2026-07-24) ═══
 *
 * "Make the strength of that skill relative to current level monsters
 * (and lower) with decaying power carried to the next level up...
 * each stat point needs to offer an immediate noticeable improvement
 * similar to an increase in base damage."
 *
 * The 10 FLAT-number channels (the T2_UNITS set) stop being absolute
 * accelerating flats and become BENCH-LOCKED: a point, at the moment
 * it is spent, converts to a permanent flat amount sized as a
 * percentage of the BENCHMARK MONSTER's stats at the buyer's level.
 * Benchmark = a level-(combatLevel/10) SENTINEL (1.0/1.0 mults), so:
 *   - every point is immediately felt against what you fight NOW
 *     ("1 point = a 4% bite of today's monster"), at level 3 and at
 *     level 900 alike;
 *   - the number NEVER shrinks (owner choice: locked-in, no explicit
 *     decay factor) — monsters simply outgrow old points, which is
 *     the "decaying power carried to the next level up";
 *   - flat PER POINT, not accelerating: the benchmark itself grows
 *     ~5%/monster-level (ticking every 10 combat levels), so later
 *     points are still bigger than earlier ones without re-creating
 *     the absurd absolute flats (+10,100 damage vs a 537-HP endgame
 *     monster) that t2Accel produced.
 * The mechanical channels (tempo/cleave/counters/etc.) are UNTOUCHED,
 * and t2Accel/T2_UNITS above stay: counters still use t2CounterRate,
 * and pre-t2bench clients still run the legacy math locally until the
 * caps flag flips their paths (deploy-order safety).
 * Server owns the accumulated values (ps.t2Flat — see grids.js); the
 * client NEVER supplies them, it only predicts with these same
 * helpers.  MIRRORED in src/data/gameSystems.js; mirror-audit pins
 * every table and probes the functions at several benchmarks. */

/* Standalone twin of GameRoom._monsterStat (index.js) / the client's
 * monsterStat (gameSystems.js) — the tri-phase spawn curve.  Needed
 * here so the bench helpers below can price points off the REAL
 * spawn math (a benchmark that could drift from what actually spawns
 * would silently break the whole "relative to monsters" promise). */
export function monsterStat(base, level, rRamp, rPlateau, rEndgame) {
  if (level <= 30) return Math.ceil(base * Math.pow(rRamp, level - 1));
  const at30 = Math.ceil(base * Math.pow(rRamp, 29));
  if (level <= 65) return Math.ceil(at30 * Math.pow(rPlateau, level - 30));
  const at65 = Math.ceil(at30 * Math.pow(rPlateau, 35));
  return Math.ceil(at65 * Math.pow(rEndgame, level - 65));
}

/* Combat level 1-1000 -> benchmark monster level 1-100.  CEIL, so the
 * yardstick monster grows a level exactly every 10 points placed and
 * is never 0 ("every 10 levels, your yardstick monster grows one"). */
export function t2BenchLevel(playerLevel) {
  return Math.max(1, Math.min(100, Math.ceil((playerLevel || 1) / 10)));
}

/* Benchmark SENTINEL stats at bench level B — hp uses the centralized
 * MONSTER_HP_CURVE + the level-aware flat term, dmg uses the same
 * inline curve constants as _spawnZoneMonsters / _dungeonMonster
 * (base 12, ramps 1.045/1.025/1.018).  Sentinel mults are 1.0/1.0 so
 * no archetype factor appears. */
export function t2BenchStats(B) {
  return {
    hp: Math.ceil(monsterStat(MONSTER_HP_CURVE.base, B, MONSTER_HP_CURVE.ramp, MONSTER_HP_CURVE.plateau, MONSTER_HP_CURVE.endgame)) + t2BenchFlat(B), /* v2.3.3055: frozen */
    dmg: Math.ceil(monsterStat(12, B, 1.045, 1.025, 1.018)), /* the pre-v2.3.3055 ramp, frozen with it */
  };
}

/* The one tuning table.  ref 'hp' = fraction of the benchmark
 * sentinel's HP (offense reads as "bites out of the monster"); ref
 * 'dmg' = fraction of its damage (defense/heals/pools read as
 * "monster hits soaked/healed/survived").  Tuned against the
 * balance-sim gates (tools/balance-sim.mjs --bench; INV-03 kill-time
 * windows, INV-06 EHP spread). */
export const T2_BENCH = {
  damage:     { ref: 'hp',  pct: 0.04 }, /* 1 pt = a 4% bite of today's monster, every swing */
  critDmg:    { ref: 'hp',  pct: 0.16 }, /* 4x the damage point — keeps the v2.3.1415 crit-pair parity (LUCKY every 2nd hit at max counter) */
  thorns:     { ref: 'hp',  pct: 0.05 }, /* 20 at-level pts ≈ a full monster per block */
  ironskin:   { ref: 'dmg', pct: 0.05 }, /* 20 at-level pts ≈ one sentinel hit fully soaked (floor 1 stays) */
  resilience: { ref: 'dmg', pct: 0.08 }, /* big hits only (>20% maxHp rule unchanged) */
  secondwind: { ref: 'dmg', pct: 0.15 }, /* ~7 pts heal back one sentinel hit per proc (10s cd unchanged) */
  recovery:   { ref: 'dmg', pct: 0.05 },
  lifeblood:  { ref: 'dmg', pct: 0.10 },
  vigor:      { ref: 'dmg', pct: 0.25 }, /* maxHp in enemy hits: 4 pts ≈ +1 hit survived */
  stamina:    { ref: 'dmg', pct: 0.10 },
};

/* The 30 channels in THE canonical order (_clampBuildTotal's walk:
 * sword, bow, staff, defense, hp, endurance).  `role` names the
 * T2_BENCH entry for the 10 bench-priced channels; null = mechanical
 * (occupies a purchase slot / level, banks no flat).  This SAME array
 * drives the stats_update diff-pricing walk (grids.js) and the replay
 * migration below — one order, everywhere, or replays diverge. */
export const T2_BENCH_CANONICAL = [
  { grid: 'sword', key: 'edge',        role: 'damage' },
  { grid: 'sword', key: 'precision',   role: null },
  { grid: 'sword', key: 'executioner', role: 'critDmg' },
  { grid: 'sword', key: 'tempo',       role: null },
  { grid: 'sword', key: 'cleave',      role: null },
  { grid: 'bow',   key: 'drawPower',   role: 'damage' },
  { grid: 'bow',   key: 'marksmanship', role: null },
  { grid: 'bow',   key: 'headshot',    role: 'critDmg' },
  { grid: 'bow',   key: 'piercing',    role: null },
  { grid: 'bow',   key: 'longshot',    role: null },
  { grid: 'staff', key: 'spellPower',  role: 'damage' },
  { grid: 'staff', key: 'overload',    role: null },
  { grid: 'staff', key: 'detonation',  role: null },
  { grid: 'staff', key: 'attunement',  role: null },
  { grid: 'staff', key: 'focus',       role: 'critDmg' },
  { grid: 'defense', key: 'bulwark',    role: null },
  { grid: 'defense', key: 'ironskin',   role: 'ironskin' },
  { grid: 'defense', key: 'thorns',     role: 'thorns' },
  { grid: 'defense', key: 'secondwind', role: 'secondwind' },
  { grid: 'defense', key: 'poise',      role: null },
  { grid: 'hp', key: 'vigor',      role: 'vigor' },
  { grid: 'hp', key: 'recovery',   role: 'recovery' },
  { grid: 'hp', key: 'lifeblood',  role: 'lifeblood' },
  { grid: 'hp', key: 'resilience', role: 'resilience' },
  { grid: 'hp', key: 'laststand',  role: null },
  { grid: 'endurance', key: 'stamina',      role: 'stamina' },
  { grid: 'endurance', key: 'conditioning', role: null },
  { grid: 'endurance', key: 'swiftness',    role: null },
  { grid: 'endurance', key: 'evasion',      role: null },
  { grid: 'endurance', key: 'reflexes',     role: null },
];

/* Zeroed accumulator in the persisted shape: one number per
 * bench-priced channel, grouped by grid. */
export function emptyT2Flat() {
  const out = {};
  for (const ch of T2_BENCH_CANONICAL) {
    if (!ch.role) continue;
    if (!out[ch.grid]) out[ch.grid] = {};
    out[ch.grid][ch.key] = 0;
  }
  return out;
}

/* What ONE point is worth if bought at benchmark B.  CEIL, not round:
 * a point is always AT LEAST its promised fraction, which makes the
 * kid-anchors hold by algebra at every benchmark — 4 vigor points
 * always survive one extra sentinel hit (4·ceil(.25d) ≥ d), 20
 * ironskin points always soak a full one (20·ceil(.05d) ≥ d).  With
 * round(), mid benchmarks broke both (sim gates BN-03/BN-04).
 * max(1, …) is belt-and-braces; ceil of a positive already ≥ 1. */
export function t2PointValue(role, B) {
  const r = T2_BENCH[role];
  if (!r) return 0;
  const s = t2BenchStats(B);
  return Math.max(1, Math.ceil(r.pct * (r.ref === 'hp' ? s.hp : s.dmg)));
}

/* Level "at that moment" = level BEFORE the point lands = 1 + points
 * already placed.  Purely a function of the build total, so server
 * and client derive it identically without trusting ps.level. */
export function t2SpendLevel(buildTotalBefore) {
  return Math.min(1000, 1 + Math.max(0, buildTotalBefore || 0));
}

/* Replay-at-benchmark: rebuild the accumulator for a blob whose
 * purchase HISTORY was never stored (the v9 migration, the join
 * boundary heal, and test fixtures).  Fair deterministic assumption:
 * each channel's p points were uniformly interleaved across the
 * player's N total purchases — channel point j prices at global
 * purchase position ceil((2j-1)·N/(2p)) (midpoint stratification).
 * Properties: exact when one channel holds every point (pos = j);
 * order-independent; a lone point in an N=1000 build prices at the
 * median level; re-running on the same counts is a no-op by
 * construction. */
export function t2ReplayFlat(blob) {
  const out = emptyT2Flat();
  if (!blob || typeof blob !== 'object') return out;
  const pts = (ch) => {
    const spec = (ch.grid === 'sword' || ch.grid === 'bow' || ch.grid === 'staff')
      ? (blob.weaponSpecs && blob.weaponSpecs[ch.grid])
      : ch.grid === 'defense' ? blob.defenseSpec
      : ch.grid === 'hp' ? blob.hpSpec
      : blob.enduranceSpec;
    const v = (spec && typeof spec[ch.key] === 'number') ? spec[ch.key] : 0;
    return Math.max(0, Math.min(100, Math.floor(v)));
  };
  let N = 0;
  for (const ch of T2_BENCH_CANONICAL) N += pts(ch);
  if (N <= 0) return out;
  for (const ch of T2_BENCH_CANONICAL) {
    if (!ch.role) continue;
    const p = pts(ch);
    let v = 0;
    for (let j = 1; j <= p; j++) {
      const pos = Math.ceil(((2 * j - 1) * N) / (2 * p));
      v += t2PointValue(ch.role, t2BenchLevel(t2SpendLevel(pos - 1)));
    }
    out[ch.grid][ch.key] = v;
  }
  return out;
}

export const ARCHETYPES = {
      fodder:   { hpMult: 0.6, dmgMult: 0.8, spdMult: 1.0, emoji: '🟢', color: '#3dd497' },
      brute:    { hpMult: 1.5, dmgMult: 1.3, spdMult: 0.7, emoji: '🪨', color: '#6b6b6b' },
      swarm:    { hpMult: 0.4, dmgMult: 0.6, spdMult: 1.2, emoji: '🦇', color: '#9333ea' },
      sentinel: { hpMult: 1.0, dmgMult: 1.0, spdMult: 1.0, emoji: '🛡️', color: '#e8e8e8' },
      volatile: { hpMult: 0.8, dmgMult: 1.0, spdMult: 1.0, emoji: '💥', color: '#ea580c' },
      stalker:  { hpMult: 0.7, dmgMult: 1.2, spdMult: 1.3, emoji: '👁️', color: '#2C3E50' },
      hexer:    { hpMult: 0.9, dmgMult: 0.8, spdMult: 1.0, emoji: '💀', color: '#8E44AD' },
      snowman:  { hpMult: 1.3, dmgMult: 1.1, spdMult: 0.8, emoji: '⛄', color: '#b0d8f0' },
    };

/* v2.3.1116: `lawless` = open PvP without consent (GDD §26.4 posture).
 * All current wilderness zones are flagged lawless, which PRESERVES the
 * shipped behavior (client marks only town/farm_home `safe`; everywhere
 * else free-fire was live).  The gate in _resolvePvPAttack fail-closes
 * on any zone NOT in this table -- town and farm_home were never listed
 * here, so unconsented town PvP (with full death-pile drops) dies with
 * this flag.  Duels still work in town via the consent pair. */
/* v2.3.1140: zone-level UNPINNING (BALANCE-PLAN §10 phase 6, handoff
 * item K).  Bands per docs/MAP-REDESIGN.md §Bands -- each spoke owns a
 * slice of 1-100; _spawnZoneMonsters lerps monster level from the low
 * end (zone entry, north) to the high end (deep, south) by depthPct.
 * Unblocked by the BF-1 HP-curve fix above (the L35/L65 kill-time
 * gates that pinned everything to [1,1] now pass).  MUST stay in
 * lockstep with src/data/zones.js -- the client clamps server-sent
 * monster levels to ITS band (monsterVariants.js applyZoneVariant), so
 * a mismatch visibly downgrades monsters client-side.  NOTE: no zone
 * entry gating exists yet (every spoke is walkable from town at L1);
 * MAP-REDESIGN lists gating as a follow-up. */
/* v2.3.1141: `secondary` mirrors the client zone table's secondary
 * element (fusion weapon drops pair primary+secondary; server-minted
 * drops need it now that the drop roll is server-side). */
/* v2.3.1160: every band flattened to [1,2] — OWNER DIRECTIVE
 * (2026-07-04 playtest): "All zones at initial depth should be level 1
 * or 2. I have not made more depth zones yet since the game is still a
 * demo."  The MAP-REDESIGN 1-100 spoke bands (kept as comments per
 * zone) put ~L20 snowmen at the frost entrance because the world-view
 * exit spawns the player at the DEEP end of the depth lerp.  Restore
 * the per-zone bands only when depth content actually ships. */
/* ═══ v2.3.2244: SIX PER ZONE ═══
 * Owner: "Monsters per zone will increase to 6, but be spaced out more
 * evenly over the zone area to prevent too much monster overlap."  The
 * COUNT lives here (and in src/data/zones.js, which zones.test.mjs holds
 * in lockstep); the SPACING is _spawnZoneMonsters' farthest-point picker
 * (index.js), which spawnscale.js's mid-session adds share.  sky keeps its
 * three archetypes at two each; mist keeps its 2:1 fodder:brute ratio. */
export const ZONES = {
      meadow:  { w:32, h:32, level:[1,2],  element:null,    secondary:null,    lawless:true, spawns:[{arch:'fodder',count:6}] },       /* band: [1,10] */
      ember:   { w:32, h:32, level:[1,2], element:'flame', secondary:'stone', lawless:true, spawns:[{arch:'fodder',count:6}] },          /* band: [55,80] */
      /* v2.3.1147: verdant + mist populated -- they owned the [22,40]
       * band but spawned NOTHING, leaving a no-content hole between
       * frost/tidal (max 25) and hollows/sky (min 38) once zones
       * unpinned.  New monsters are tinted reskins of existing sprite
       * sheets (see client ZONE_VARIANT_MAP: verdant fodder->mossSlime,
       * brute->thornShambler; mist fodder->mireWisp, brute->bogLurker).
       * Base archetypes carry ALL the stats -- variants are visual. */
      mist:    { w:32, h:32, level:[1,2], element:'venom', secondary:'wind',  lawless:true, spawns:[{arch:'fodder',count:4},{arch:'brute',count:2}] },  /* band: [22,40] */
      /* v2.3.1534 (owner: "remove the rock monster from this level"): the
       * brute spawn -- which skinned as thornShambler, the mossy
       * rockmonster -- is dropped, so Verdant Wilds is slimes only.  This
       * table is authoritative; src/data/zones.js mirrors it. */
      /* v2.3.1535: the second entry's `variant` pins ONE spawn to blueSlime
       * (fast + squishy); the other 7 take the zone default mossSlime.
       * MIRROR of src/data/zones.js verdant.spawns -- zones.test.mjs compares
       * these two arrays with JSON equality, so they move together. */
      verdant: { w:32, h:32, level:[1,2], element:'flora',  secondary:'venom',    lawless:true, spawns:[{arch:'fodder',count:6,variant:'blueSlime'}] }, /* band: [22,40]; v2.3.1675: all blue (owner) -- mirror of src/data/zones.js */
      /* v2.3.2894: `entryClear` -- where a player ARRIVES (the nw exit off
       * the world view lands at (864, 768): zoneTransitions.js, nW - 5 tiles
       * by the bottom-row inset) and how far from it no monster may spawn.
       * Owner: "move monsters away from the zone entrance so you don't get
       * ambushed."  450 = a snowman's 300 px aggro + the 144 px it wanders
       * from its spawn (WANDER_LEASH x 0.8), so one idling at the edge of
       * its range still does not see you step in.  Read by
       * _pickSpreadSpawn (index.js); server-only, not mirrored. */
      frost:   { w:32, h:32, level:[1,2],  element:'frost', secondary:'storm', lawless:true, spawns:[{arch:'snowman',count:6}], entryClear:{ x:864, y:768, r:450 } },        /* band: [8,25] */
      thunder: { w:32, h:32, level:[1,2], element:'storm', secondary:'flame', lawless:true, spawns:[{arch:'fodder',count:6}] },          /* band: [55,80] */
      hollows: { w:32, h:32, level:[1,2], element:'stone', secondary:'venom', lawless:true, spawns:[{arch:'brute',count:6}] },           /* band: [38,58] */
      sky:     { w:32, h:32, level:[1,2], element:'wind',  secondary:'frost', lawless:true, spawns:[{arch:'stalker',count:2},{arch:'hexer',count:2},{arch:'volatile',count:2}] /* v2.3.4851: its `depth` ramp (v2.3.2790) is gone with depth.js and the old map */ }, /* band: [38,58] */
      tidal:   { w:32, h:32, level:[1,2],  element:'water', secondary:'venom', lawless:true, spawns:[{arch:'brute',count:6}] },          /* band: [8,25] */
    };

/* v2.3.1625: the ZONE ID ALLOWLIST -- the only zone strings a client may
 * put in ps.z.  ZONES above lists only the zones the SERVER spawns
 * monsters for; a player also legitimately stands in the three hubs and
 * in the two endgame zones the server has no spawn config for, so those
 * five are named here explicitly.
 *
 * WHY THIS EXISTS.  ps.z came straight off the wire with no validation,
 * and this.monsters / this.nodes / this.loot are keyed by it.  A `move`
 * carrying z:'__proto__' made _ensureZoneMonsters return Object.prototype
 * (truthy, so the spawn guard never fired), whose .length is undefined,
 * so _tickMonsters' `length === 0` continue-guard fell through into
 * `for (const m of monsters)` on a non-iterable -- a throw every tick,
 * swallowed by the v2.3.1562 guard(), which left monster AI, respawn,
 * monster->player damage and monster deltas DEAD FOR THE WHOLE SHARED
 * ROOM for as long as that one player's ps.z stayed poisoned.  ps.z is
 * written before the throw, so a single unauthenticated message was a
 * permanent room-wide outage.  Membership validation also bounds the
 * zone-keyed maps, which arbitrary strings could otherwise grow without
 * limit (one key per invented zone, walked by _tickNodes at 45Hz).
 *
 * MIRROR of src/data/zones.js -- test/zones.test.mjs compares the two
 * key sets and FAILS if they drift.  That test is the safety net for the
 * real hazard here: a zone added client-side but not listed here would
 * strand a player at its entrance, which is worse than the bug this
 * closes.  Add new zones to BOTH files in the same PR. */
export const VALID_ZONE_IDS = new Set([
      ...Object.keys(ZONES),
      /* Hubs -- no monsters, no spawn config, special-cased all over the
         server (the `z !== 'town' && z !== 'farm_home'` guards). */
      'town', 'farm_home', 'worldview',
      /* v2.3.1438 endgame pair.  Client-side ZONES has them (BroTown.jsx
         sets currentZone directly); the server has no spawn entry, so
         _spawnZoneMonsters returns [] and they tick empty -- legal, and
         they must NOT be rejected or the endgame is unreachable. */
      'shadow', 'radiant',
      /* v2.3.2978: the Wheel, the one seamless map (wheelzone.js).  Not in
         ZONES: it has no zone config of its own -- its monsters are the eight
         element zones' own, each standing on its spoke. */
      'wheel',
    ]);

/* v2.3.1625: dungeon instance zones are minted server-side as
 * 'dungeon:' + id (dungeon.js).  Validated by SHAPE here and by
 * live-instance membership at the call site -- never by the client's
 * say-so alone. */
export const DUNGEON_ZONE_RE = /^dungeon:[A-Za-z0-9_-]{1,32}$/;

export const FISH_TIERS = [
      { lvl: 1,  name: 'minnow' },
      { lvl: 6,  name: 'clownfish' },
      { lvl: 11, name: 'trout' },
      { lvl: 16, name: 'salmon' },   /* v2.3.3094: the Wheel's levels 21-30 */
      { lvl: 21, name: 'pike' },     /* v2.3.3094: ...and 31-40 */
    ];

/* v2.3.3127: `cookLvl` is the Cooking level a recipe asks -- the window's
   lock (gameSystems.js) and, now, the worker's gate (cooking.js
   _handleCookRecipe; mirror-audit keeps the two equal).  It only ever held on
   the client, which was moot while nothing could make these herbs; the farm
   grows them. */
/* ═══ v2.3.3130: A RECIPE MAKES SOMETHING YOU CARRY ═══
 * Farming plan, Phase 2 (docs/FARMING-PLAN.md, "What farming pays"): a cook
 * used to apply its buff on the spot; now it puts `makes` in the bag, to eat
 * or drink when you want it, trade, or list on the auction house -- so a
 * player who never farms can still buy a farmer's food.  What a dish DOES is
 * DISHES below (or SHOP_ITEMS for the three tonics, which keep their keys and
 * effects so a bottle bought from Diego before the change still drinks).
 *
 * THE INDEX IS THE WIRE KEY (cook_recipe {recipeIdx}), so rows are APPENDED,
 * never reordered: 0-2 are the original three, 3-5 the tonics Diego no longer
 * sells (DIEGO_SHELF), 6-7 the potato's and pumpkin's dishes (v2.3.3131), 8 the
 * Stamina Tonic (v2.3.3132).  Rows 0-2 have no instant effect of their own any more
 * -- an OLD client's cook (no `carry`) gets the dish applied at once, which is
 * what it predicted, only longer.  The client's mirror keeps its old
 * buff/power/duration for the one case it still needs them: a new client in
 * front of an OLD worker (no caps.meals), which applies those itself. */
export const COOKING_RECIPES = [
      { ingredients: { herb_firebloom: 1 },                          tier: 1, cookLvl: 1,  makes: 'meal_herb_bread' },
      { ingredients: { herb_rock_vine: 1, herb_cloudpetal: 1 },      tier: 1, cookLvl: 3,  makes: 'meal_root_stew' },
      { ingredients: { herb_firebloom: 2 },                          tier: 2, cookLvl: 6,  makes: 'brew_firebloom_tea' },
      /* v2.3.3130: the three tonics, brewed from herbs (the plan's "Diego keeps
         his staples and loses his tonics").  The Fury Tonic is the strongest
         thing in the game a player can drink and its herb the cheapest to grow,
         so it asks the most Cooking; the other two ask Cooking 5 and herbs that
         themselves ask Farming 5 and 10. */
      { ingredients: { herb_firebloom: 3 },                          tier: 3, cookLvl: 10, makes: 'whetstone' },
      { ingredients: { herb_rock_vine: 2 },                          tier: 3, cookLvl: 5,  makes: 'manaShard' },
      { ingredients: { herb_cloudpetal: 2 },                         tier: 3, cookLvl: 5,  makes: 'swiftDraught' },
      /* v2.3.3131: the two food crops' dishes (FARM.CROPS potato, pumpkin). */
      { ingredients: { crop_carrot: 2, crop_potato: 1 },             tier: 2, cookLvl: 4,  makes: 'meal_garden_stew' },
      { ingredients: { crop_pumpkin: 1, crop_potato: 2 },            tier: 3, cookLvl: 8,  makes: 'meal_pumpkin_pie' },
      /* v2.3.3132: the STAMINA TONIC (the old Stamina Salts' key and effect,
         +60 stamina at once), brewed from two carrots -- owner: "Remove all of
         Diego's potions. I want food and drink to come exclusively from
         farming and recipes."  The cheapest crop and Cooking 1, as the salts
         were the cheapest thing on his shelf: a new player can make it on day
         one, and a fight's stamina (a block, a dodge, a dash) is still
         something you can top up. */
      { ingredients: { crop_carrot: 2 },                             tier: 1, cookLvl: 1,  makes: 'staminaSalts' },
      /* v2.3.3525: ZOOM JUICE (SHOP_ITEMS zoomJuice) -- Farmer Bro's farm_2,
         three carrots and Cooking 1, so a new player brews it on the tour. */
      { ingredients: { crop_carrot: 3 },                             tier: 1, cookLvl: 1,  makes: 'zoomJuice' },
    ];

/* ═══ v2.3.3130: WHAT A DISH DOES ═══
 * One MEAL and one BREW may run at once (the plan's recommendation, Stardew's
 * food-and-drink rule): eating replaces the meal you had, drinking replaces
 * the brew, and neither touches the other.  It was one effect of any kind
 * (v2.3.2063, cooking.js _clearTimedBuffs) because a meal had to compete with
 * a 35-coin bottle of double damage; with the bottle off the shelf a meal can
 * sit beside it.  DAMAGE ONLY EVER IN A BREW: combat.js's cheat ceiling was
 * sized at the Fury Tonic's x2 (90.5% of it at the measured peak), and a x1.2
 * meal on top would cross it (~109%), so no meal raises damage.
 *   meal: half an hour, modest.  The Herb Bread doubles the out-of-combat
 *         healing (`power` is that multiplier, read in index.js's regen tick)
 *         under its OWN timer, `rest` -- never `regen`, which v2.3.3127's
 *         worker reads as 2% of max HP a second in or out of a fight: a
 *         rollback to it would have read a half-hour bread that way (review);
 *         the Root Stew takes 5% off every hit (combat.js).
 *   brew: the Firebloom Tea is the long, gentle damage drink, +20% for half
 *         an hour, against the Fury Tonic's x2 for three minutes; one at once.
 * `duration` in SECONDS, like SHOP_ITEMS.  The three tonics are brews too;
 * their effects stay in SHOP_ITEMS, where every bottle already drinks from.
 *   DISHES     <-> src/data/gameSystems.js DISHES (mirror-audit) */
export const DISHES = {
      meal_herb_bread:    { slot: 'meal', buff: 'rest',   power: 2,    duration: 1800 },
      meal_root_stew:     { slot: 'meal', buff: 'resist', power: 0.05, duration: 1800 },
      brew_firebloom_tea: { slot: 'brew', buff: 'damage', power: 0.20, duration: 1800 },
      /* v2.3.3131: the Garden Stew is eaten like a cooked fish -- 150 HP at
         once (slot 'now': no slot, it replaces nothing), refused in an arena
         match like every heal.  The Pumpkin Pie is a meal: +10% of the combat
         XP a fight pays (prog3.js _prog3AwardXp), never a quest's flat XP. */
      meal_garden_stew:   { slot: 'now',  buff: 'heal',   power: 150 },
      meal_pumpkin_pie:   { slot: 'meal', buff: 'xp',     power: 0.10, duration: 1800 },
    };

/* ═══ v2.3.3133: ONE BITE AT A TIME IN A FIGHT WITH A PLAYER ═══
 * Owner: "Farming needs a purpose. I think the best purpose it can serve are
 * temporary buffs (boss fights, PvP, dueling, etc)".
 *
 * A heal you eat at once -- a Garden Stew, a cooked fish, the old minnow
 * bottle -- had no limit at all, so a duel was a contest of who carried more
 * food: three stews in one tap-tap-tap put a player back at full, and the
 * duel's own rule (no regen in a duel, index.js _tickPlayerRegen) meant
 * nothing.  So while you are in a duel, or within WINDOW_MS of a hit between
 * you and another player (either way, cooking.js _pvpHealWait), you may eat
 * one such heal every GAP_MS -- counted from your last one, wherever you ate
 * it.  Fighting monsters is untouched, and the half-hour meals and brews are
 * not heals and are never limited.  Mirrored in src/data/dishes.js
 * (mirror-audit).  Kill switch `pvpheal: false`. */
/* ═══ v2.3.3540: EVERY BOSS AT ITS DUNGEON'S LEVEL ═══
   The owner, 2026-10-21: "I value SIMPLICITY and INTELLIGIBILITY" (the
   after-review list).  A dungeon's boss was five levels above its waves
   (dungeon.js _dungeonSpawnBoss, wheeldungeon.js _wheelDungeonBossBody), so a
   level-5 player's level-5 dungeon ended on a level-10 boss: the dungeon said
   one level and fought another.  It is what its waves are now -- a boss is
   still the strongest thing there (BOSS_MULT times the health, half again the
   damage, its ability kit), at the level the dungeon says. */
export const DUNGEON_BOSS_UP = 0;

export const PVP_HEAL = Object.freeze({
  WINDOW_MS: 10000,
  GAP_MS: 15000,
  /* ═══ v2.3.3260: ...IN ANY FIGHT ═══
     ONE FORMULA (oneformula.js, owner: "I just want one formula that works the
     same across everything"): with the formula on, the rule holds in a fight
     with ANYTHING -- a duel, or a hit dealt or taken (a monster's, a player's)
     within WINDOW_MS (cooking.js _anyFightAt) -- and a bite heals what it
     heals anywhere.  The bars are bigger, so a fish is a third or so of one;
     the first cut of this version healed a quarter of a bite in a fight with
     a player instead, a number for those fights alone. */
});

/* ═══ v2.3.3260: WHAT EACH FISH HEALS (owner: "including how much HP each
   fish should heal.  You're the expert on this not me") ═══
   It was 92 + 8 x the fish's tier level -- 100, 140, 180, 220, 260 -- a ladder
   that flattened (x1.4, x1.29, x1.22, x1.18) just as each tier came to cost
   twice the fishing of the one before (gathering.js GATHER_NODE_HP: 10, 20,
   40, 80, 160 hits at the level it opens) and the monsters where it is caught
   to hit ~1.9x harder (6.5% a level, ten levels a band).  So a bigger fish was
   barely worth catching, and in a fight with a player a minnow did nearly a
   pike's job.  Now about x1.5 a tier, on the game's screen (which shows HP
   divided by DISPLAY_SCALE_K 5): 20, 30, 45, 65, 95.  The minnow keeps the
   100 the owner asked for (v2.3.1765, "closer to 100").  A fish the table
   does not know heals 100 as before.  Mirrored in src/data/gameSystems.js
   (mirror-audit).  `fishheal: false` is the old ladder. */
export const FISH_HEAL = Object.freeze({
  minnow: 100,
  clownfish: 150,
  trout: 225,
  salmon: 325,
  pike: 475,
});

/* ═══ v2.3.2062: WHAT "CONSTANTLY" IS WORTH, IN NUMBERS ═══
 *
 * A special costs a FLAT PROG3.SPECIAL_MANA_COST (25) and the client gates it
 * on a 1500 ms cooldown (playerActions.js `now - S._lastSwipe < 1500`), so
 * casting without pause spends 25 mana every 1.5 s -- about 16.7 mana/sec.
 * Base regen is a PERCENTAGE of the pool: maxMana x 0.007 per 660 ms tick in
 * combat, i.e. ~1.5 mana/sec at a 100 pool. The potion has to close a gap of
 * more than ten times.
 *
 * A FLOOR, NOT A MULTIPLIER, and that is the whole design decision. The cost
 * is flat while regen is proportional, so any multiplier big enough to sustain
 * a 100-mana build (about x16) leaves a 60-mana build still unable to cast
 * continuously and hands a 200-mana build far more than it needs. A flat
 * per-tick floor makes the potion's promise -- "you can keep casting" -- true
 * for every build, which is what the owner actually asked for.
 *
 * HEADROOM above break-even so the bar visibly climbs rather than hovering at
 * zero: at 1.25 the surge pays ~21 mana/sec against ~16.7 spent, so a player
 * who pauses recovers and one who never pauses still never runs dry. */
export const MANA_SURGE = {
  SWIPE_CD_MS: 1500,        /* mirrors playerActions.js -- change both */
  HEADROOM: 1.25,
};

/** Mana per regen tick while the surge is up. Derived from the cost and the
 *  cadence rather than typed in, so re-balancing either one carries. */
export function manaSurgePerTick(specialCost, tickMs) {
  return Math.ceil(specialCost * (tickMs / MANA_SURGE.SWIPE_CD_MS) * MANA_SURGE.HEADROOM);
}

export const SHOP_ITEMS = {
      cookedMinnow:  { cost: 8,  effect: 'healFish', power: 23 },
      /* ═══ v2.3.2069: THE TRAP IS OFF THE SHELF ═══
         Owner: "Remove the 20g trap from the shop it has no effect in the
         game currently." Checked before deleting, because pets.js says the
         opposite in its header -- it consumes a basic_trap per capture
         attempt and calls it "the item finally matters" (v2.3.1130).

         Both are true. The SERVER side of pet capture is complete and
         correct; what is missing is any way to ask for it. The only trigger
         is the trap button in MenuBar.jsx, and that whole toolbar has
         `display: 'none'` on its root -- "Legacy bottom toolbar, replaced by
         the utility wheel, hidden in v14.x". So the capture path has been
         unreachable for hundreds of versions and a trap has been twenty coins
         for nothing.

         ONLY THE SHOP LINE GOES. pets.js, the pet_capture message, the
         `trap` effect branch in cooking.js and the basic_trap inventory key
         all stay: they are a finished system waiting on a button, not dead
         code, and a trap already in someone's bag still works. Put the item
         back here the day the capture UI exists. */
      staminaSalts:  { cost: 12, effect: 'stamina', power: 60 },
      /* v2.3.2056: `duration` in SECONDS, like a cook recipe. 60s was the
         old client-only timer and it was never worth 35 coins even in theory:
         at x1.20 you kill 20% faster, so the buff pays for itself only if you
         land about twenty kills inside it -- one every three seconds at 60s,
         which nobody does. At 300s that is a kill every fifteen seconds, which
         is what actually farming looks like. */
      /* v2.3.2058 (owner: "make it 2x and 3 minutes"). `mult` is the potion's
         OWN multiplier: combat's x1.20 is the COOKED-FOOD buff and is shared
         with every recipe in the game, so doubling that constant would have
         silently doubled every meal too. Carried on the item instead. */
      whetstone:     { cost: 35, effect: 'dmgBuff', duration: 180, mult: 2.0 },
      /* ═══ v2.3.2062: THE MANA DRAUGHT IS A THREE-MINUTE SURGE ═══
         Owner: "Make the mana potion refill at a quick rate so you can just
         do special attacks constantly for 3 mins."

         It used to be a one-shot +40 mana, which buys you not quite two
         specials. `manaSurge` instead tops the pool off AND holds a regen
         floor for the duration -- see MANA_SURGE below for why a FLOOR and
         not a multiplier. Priced with the Fury Tonic (35) rather than at its
         old 18: an unbroken three minutes of specials is worth about what
         three minutes of double damage is. */
      manaShard:     { cost: 30, effect: 'manaSurge', duration: 180 },
      /* ═══ v2.3.2062: THE SWIFT DRAUGHT ═══
         Owner: "Then do a speed potion that lets you run 1.5x speed 3 mins."

         `mult` is this potion's OWN magnitude, exactly as the Fury Tonic's
         is: x1.15 in the movement path is the COOKED-FOOD speed buff, shared
         with every recipe that grants it, so raising that constant would have
         quietly sped up every meal in the game too (v2.3.2058 learned this
         the first time). Carried on the item instead.

         READ movement.js BEFORE CHANGING THIS NUMBER. The server rejects
         moves faster than a fixed px/sec bound, and 1.5x pushes the worst
         legitimate stack past the old ceiling -- the cap now widens for a
         player the server itself sold this to, and the arithmetic there is
         written against this value. */
      swiftDraught:  { cost: 30, effect: 'spdBuff', duration: 180, mult: 1.5 },
      /* ═══ v2.3.3525: ZOOM JUICE, FROM THE FARM'S CARROTS ═══
         Owner: "A quest where you have to get farm ingredients to make a food
         recipe item that gives you a boost (let's say a 25% speed boost for 5
         minutes)."  Farmer Bro's farm_2: three carrots at the Cookhouse
         (COOKING_RECIPES row 9), a brew drunk like the Swift Draught -- the
         same spdBuff the movement bound already widens for (movement.js
         _moveSpeedK reads `spdMul`), at 1.25 for five minutes.  Never on
         Diego's shelf (DIEGO_SHELF is empty) and never bought back. */
      zoomJuice:     { cost: 20, effect: 'spdBuff', duration: 300, mult: 1.25 },
    };

/* ═══ v2.3.3132: DIEGO SELLS NO FOOD OR DRINK ═══
 * Owner, 2026-10-06: "Remove all of Diego's potions. I want food and drink to
 * come exclusively from farming and recipes."  So his shelf is EMPTY: the
 * Cooked Minnow and the Stamina Salts come off it as the tonics did.  The
 * Stamina Salts are brewed from carrots now (COOKING_RECIPES row 8, the
 * Stamina Tonic); a cooked minnow is what a fisher cooks.  Both stay in
 * SHOP_ITEMS -- a bottle or a fish already in a bag still drinks or eats --
 * and he still buys none of them back (shop.js heWontTrade, which since this
 * version takes in cooked fish too).  The note below is v2.3.3130's, when
 * the two instant items stayed.
 *
 * ═══ v2.3.3130: WHAT DIEGO SELLS IS NOT EVERYTHING HE STOCKS ═══
 * The farming plan's "Diego keeps his staples and loses his tonics": under the
 * one-effect rule a 35-coin bottle of double damage beat anything a farm could
 * grow, so the three tonics come off his shelf the day the farm brews them
 * (COOKING_RECIPES 3-5).  They stay in SHOP_ITEMS -- their keys, their effects,
 * the bag's bottles and the auction house's potion tab all keep working, and a
 * bottle bought before the change still drinks.  The two instant items stay on
 * sale: they never touch a timed effect, and a brand-new player at a quiet hour
 * needs something to buy.  shop.js's shelf and the vendor building both read
 * this; he still buys none of SHOP_ITEMS back (shop.js isShopPotion). */
export const DIEGO_SHELF = Object.freeze([]);

/* v2.3.1120: declarative quest objectives.  An entry WITH `objective`
 * is server-verified: the GameRoom increments its counter (kill credit
 * loop / harvest credit) and _handleQuestTurnIn refuses to pay until
 * it's met.  Entries WITHOUT one stay client-trusted -- their signals
 * (building visits, dungeon clears, collision discoveries, crafting
 * flags, pet counts) only exist client-side today; add objectives here
 * one quest at a time as those signals move server-side.  v2.3.3179: they
 * are no longer paid for nothing -- their giver must be in the world
 * (QUEST_DORMANT below) and the first quest handed in (QUEST_FIRST), and a
 * later step waits for a checked step before it (quests.js _questBarred).
 * Types:
 *   {type:'kill',   arch:null|'<archetype>', count:N}  -- monster kills
 *   {type:'gather', count:N}                           -- node harvests
 *   {type:'flag', flag} / {type:'collect', invKey, count} -- reserved;
 *   NOTE flag-type must NOT be wired to server _questFlags writes until
 *   flags are server-owned (see docs/specs/quests.md clobber hazard). */
export const QUEST_REWARDS = {
      /* ═══ v2.3.1665: THE TUTORIAL ARC ═══
       * The one chain a new player can follow start to finish, and the
       * reason the demo is completable rather than merely playable.  Every
       * step is SERVER-VERIFIED (`objective`), zone-scoped, and pays out
       * through the same _handleQuestTurnIn path as everything else.
       *
       * ITEM TIERS ARE DELIBERATELY THE LOWEST.  Since v2.3.1661 weapons
       * gate on the matching trained skill and armor on allocated defense
       * points, both at tierIndex x 5.  A generous mid-tier gift would be
       * granted and then refused at the equip gate -- the worst possible
       * new-player moment.  `wood` is tierIndex 0 and tierMult 1.0 armor
       * estimates to tierIndex 0, so both require 0 and can never block.
       * If you retier these, re-check gear.js _prog3EquipOk first.
       *
       * The zone order follows the map's geography, not difficulty: live
       * spawn bands are all flattened to [1,2] (v2.3.1160), so this teaches
       * TRAVEL rather than gating on power. */
      /* v2.3.1675 (owner: "the monster to kill should be blue slimes,
         snowmen, fire goblins, and mummies in separate quests.  No other
         monster types").  Four combat steps, one monster each, still asking
         for REMNANTS rather than a kill count (v2.3.1673).
         Ordered by the zones' own level bands so the arc climbs:
           frost   [ 8,25]  snowmen      -> snowman             (frost only)
           verdant [22,40]  BLUE slimes  -> slime-remnants
           sky     [38,58]  mummies      -> skeleton-remnants   (sky only)
           ember   [55,80]  fire goblins -> fire-goblin-remnants (ember only)
         Three of the four are pinned to their zone by the ITEM — those
         remnants drop nowhere else — which is real enforcement rather than a
         zone string the `collect` gate cannot check.  Verdant is the
         exception: slime remnants also come from the Meadow and the Foundry,
         so its zone line is flavour.  Written down rather than implied.
         The Starting Meadow's plain slimes are deliberately NOT a step: the
         owner named four monsters and meant four.
         `consume:true` is what makes this an arc — without it one stack of
         remnants satisfies every step at once. */
      /* WEAPON REWARDS (owner: "next quest he awards a different weapon (bow)
         then staff").  Tier 0 / `wood` on both, deliberately: gear is gated on
         trained level since v2.3.1661, so a generous gift would be granted and
         then refused at the equip check — a reward the player can see and not
         use is worse than no reward.  The sword+shield that come BEFORE these,
         on first contact, are the next slice. */
      /* v2.3.3335 (owner, playtesting: "I don't want the 'choose where to
         train it' option when you complete the first quest and are getting
         rewarded with bow and staff.  Makes no sense to have to choose xp in
         something you've never used yet.  Just remove that little xp bonus").
         xp 0: the hand-in names no skill (_handleQuestTurnIn's _needsCat is
         false, so any xpCat sent is ignored) and the game pays it as the AUTO
         REWARD -- his "Claim reward" pays at once, the banner, the gold and
         the bow and staff flying to the HUD, no claim window (QuestPanel.jsx,
         v2.3.3030).  The client's copy is gameSystems.js tut_1 (mirror-audit
         §5); tut_2-4 still pay XP and still ask. */
      /* ═══ v2.3.3525: THE TOUR -- THE MAYOR FIRST, THEN THE WHOLE TOWN ═══
         Owner, a week before an exposé where reviewers give each game 20-30
         minutes: "my quest line is almost exclusively going to 4 zones to
         kill monsters and bring their remains back to mayor bro ... it would
         be more fun if the quest line was more diversified", and the list --
         the blacksmith's ore for bars, the woodworker's logs for hardened
         wood and a softwood trade, farming, traps, a race, fish to cook, a
         farm-made speed food.  "Mayor bro would hand off the quest to the
         next person etc.  Or would it be better for each NPC to just have
         their own quests?"  The first cut handed one line from giver to
         giver.  Then the owner: "Maybe mayor bro is the only quest available
         for the first quest then after completing that other NPCs begin having
         quest icons appear above their head".  So:
           tut_1   Mayor Bro         blue slimes (the explosions) -- the only
                                     quest a new player is offered
         and once it is handed in SIX townsfolk offer theirs at once (`after:
         'tut_1'`), each a different part of the game:
           farm_1  Farmer Bro        plant and water carrots
           smith_1 Blacksmith Bro    5 copper ore -> 5 copper bars
           wood_1  Woodworker Bro    5 pine logs -> 5 hardened pine
           fish_1  Diego             2 cooked fish -> 10 cooked clownfish
           race_1  Lil Bro           win his race round the square (race.js)
           beast_1 Beastmaster Bro   make box traps
         each giver's own next step after his first:
           smith_2 Blacksmith Bro    forge your own piece, sword or armour
           wood_2  Woodworker Bro    make a bow or a staff; he trades a pine
                                     one for softwood at the hand-in (`trade`)
           beast_2 Beastmaster Bro   spring the traps on monsters
           farm_2  Farmer Bro        cook Zoom Juice from the carrots -- after
                                     Diego's fish_1 too, where you learn to
                                     cook, so the carrots have grown by then
         and the Mayor's finale once the whole town is done:
           tut_2   Mayor Bro         the burrowing snowmen (`after` every
                                     giver's last step)
         v2.3.3533: THE SNOWMEN AFTER TWO.  The owner, 2026-10-21, a week
         before reviewers give the game 20-30 minutes, valuing "SIMPLICITY
         and INTELLIGIBILITY": the whole town before the snowmen was ten
         quests, carrots that grow for six minutes among them, so a reviewer
         met the game's showpiece monsters last or never.  tut_2 now waits
         on Blacksmith Bro's ore (smith_1) and Diego's fish (fish_1, whose
         ten cooked clownfish are the fight's food); QUEST_TOUR leads the
         Mayor, Blacksmith Bro's ore and forge, Diego, the snowmen, then
         the rest of the town.  docs/specs/demo-quest-line.md "The snowmen
         after two".
         v2.3.3924: and after Farmer Bro's carrots (farm_1), so a first play
         farms before the snowmen (the owner: "I wanna make sure the first
         play of the game includes an experience with farming").
         then tut_3 / tut_4 (the Mayor's) and the Beastmaster's beast_3/4.
         QUEST_TOUR (below) is the order the game's gold road suggests them
         in, one giver at a time, and the Test panel's "Tour: jump to"
         (devtools.js /dev/tour); nothing makes a player follow it.  Every
         step is checked here (`objective`); `after` -- one quest, or a list,
         every one handed in -- holds a step back (quests.js _questBarred);
         `next` only within a giver's own line, as it opens the next step at
         once.  Mirrored, `after` included, by QUEST_CHAINS in
         src/data/gameSystems.js (mirror-audit §5).
         docs/specs/demo-quest-line.md. */
      /* v2.3.3525: the SLIMES first (owner: "The slimes that blow up almost
         always get a good reaction from people"); the snowmen, whose burrow is
         the other showpiece, are the tour's finale (tut_2). */
      tut_1: {gold:25,  xp:0,  next:null,   /* v2.3.3525: the whole town opens on its hand-in (`after: 'tut_1'`) */
              objective:{type:'collect', invKey:'slime-remnants', count:4, consume:true, zone:'verdant'},
              /* v2.3.1676 (owner: "He'll give you the sword and shield").  Paid
                 on ACCEPT, not turn-in — you cannot do the quest without them,
                 and the town gate will not let you leave until you have talked
                 to him, so this IS the moment you get armed. */
              /* v2.3.1681 (owner: "for bros sword the thumbnail is of the
                 bamboo stick.  It needs to be the great sword").  weaponType
                 'sword' at gearBase 'wood' IS the bamboo stick — that is its
                 art everywhere (icons/items/sword.webp, and the in-hand
                 sprite's isWoodSwordNudge case), not just in the new quest
                 thumbnail.  Swapping only the picture would have left the bag
                 and the player's hand disagreeing with the dialogue, so the
                 GRANT changes instead.  'greatsword' is equally safe at this
                 point in the arc: _prog3EquipOk maps both types to the same
                 'sword' trained skill and wood is tier index 0, so the
                 requirement is 0 either way. */
              /* v2.3.1760 (owner: "I do want copper and iron weapons also.
                 First weapon should be copper").  Copper is tier one for
                 armour now, and the starter weapon matches it rather than
                 opening on a metal that appears nowhere else in the arc.
                 NOTE this is a real stat change, not a rename: copper's
                 tierMult is 1.12 against wood's 1.00, so the starting sword is
                 12% stronger than it was.  The wood tier is untouched and the
                 forge still sells it. */
              grantOnAccept:[
                /* v2.3.1772 (owner: "rename bros sword, staff, and bow to the
                   correct metals").  The tier was already copper/pine/pine —
                   only the NAME said otherwise, so a player read "Bro's Sword"
                   and had no way to know what it was made of.  Existing saves
                   are renamed by migration v12, not left on the old name. */
                {kind:'weapon', weaponType:'greatsword', tierKey:'copper', name:"Copper Great Sword"},
                /* v2.3.7386 (owner: "Just give your character all 3 weapon types
                   upon first talking to mayor"): bow and staff move up from
                   turn-in to grantOnAccept so every player starts with all three
                   combat styles right after talking to Mayor Bro. */
                {kind:'weapon', weaponType:'bow',        tierKey:'pine',   name:"Pine Bow"},
                {kind:'weapon', weaponType:'staff',      tierKey:'pine',   name:"Pine Staff"},
                /* v2.3.1774 (owner: "change bro's shield to pine shield").  Only
                   the NAME moves.  `gearBase` stays 'wood' because it is a
                   BLACKSMITH_TIERS key that four client sites look up for the
                   shield's tier label and multiplier (items.js, ForgePanel,
                   EnchantPanel, InventoryPanel) — 'pine' is a WOODWORKING tier
                   and is not in that table, so renaming the base would blank
                   the shield's stats rather than recolour it. */
                {kind:'shield', gearBase:'wood', tierMult:1.0, name:"Pine Shield"},
              ]},
      /* v2.3.1692: tut_2 pays gold + xp only — its staff moved to tut_1. */
      /* v2.3.3525: tut_2 is the TOUR'S FINALE, the snowmen (tut_1's old
         errand) -- once the WHOLE TOWN is done, with the gear the tour made
         you: `after` lists every giver's last step.  The Beastmaster's own
         beast_3 waits on it (below). */
      /* v2.3.3533: after Blacksmith Bro's ore and Diego's fish, no longer the
         whole town (the header above tut_1) */
      /* v2.3.3924: and Farmer Bro's carrots (farm_1) -- the owner: "I wanna
         make sure the first play of the game includes an experience with
         farming."  Diego's hand-in sends you to the farm, the farm's back to
         the Mayor (docs/specs/demo-quest-line.md "Farming before the
         snowmen") */
      tut_2: {gold:200, xp:50, next:'tut_3', after:['smith_1', 'fish_1', 'farm_1'],
              objective:{type:'collect', invKey:'snowman', count:4, consume:true, zone:'frost'}},
      tut_3: {gold:150, xp:53, next:'tut_4',
              objective:{type:'collect', invKey:'skeleton-remnants', count:5, consume:true, zone:'sky'}},
      tut_4: {gold:400, xp:105, next:null,
              objective:{type:'collect', invKey:'fire-goblin-remnants', count:6, consume:true, zone:'ember'},
              /* v2.3.1687 (owner: "Change the reward for fire goblin quest from
                 'scouts vest' to Iron Torso"). */
              /* v2.3.1692 (owner: "if it's granting one piece of armor I'd
                 rather it be the leg armor first since animations look better
                 with legs only than they do chest only").  kind:'legs' routes
                 to ps.legsArmor. */
              /* v2.3.1758 (owner: "I'd like for copper to be the first armor in
                 the game (you mine copper ore) so this should replace the iron
                 armor.  The second tier of armor will be iron").  Same piece,
                 same tierMult, same slot — only the metal changed, so the
                 balance this quest was tuned against is untouched.  `mat` is
                 what the client renders and icons by; "Iron" is now reserved
                 for the tier above. */
              item:{kind:'legs', name:"Copper Greaves", mat:'copper', tierMult:1.0}},

      /* ═══ v2.3.3525: THE TOUR'S HANDS (see the header at tut_1) ═══
         Farmer Bro (the Feed & Seed), Blacksmith Bro, Woodworker Bro, Diego
         and Lil Bro.  No combat XP anywhere here (xp 0): these are trades,
         paid in the trade's own XP as you do them, so a hand-in needs no
         Melee/Bow/Magic choice -- the auto reward (QuestPanel).  The tools
         come from the man whose trade they are, on accept: the pickaxe from
         the smith, the axe from the woodworker, the rod from Diego (`max: 1`,
         so a player who already owns one is not handed a second). */
      /* Plant and water three beds.  `farm` counts the beds an act touched
         (farm.js); watering only takes on a planted, growing bed, so three
         waters are three planted carrots.  Seeds and compost come with it, so
         the farm is one trip: watered, they are ripe in six minutes, about
         when farm_2 asks for them. */
      /* v2.3.3924: the Mayor's snowmen (tut_2) wait on it too */
      farm_1:  {gold:40,  xp:0, next:null, after:'tut_1',   /* farm_2 waits for fish_1 too */
                objective:{type:'farm', act:'water', count:3},
                /* v2.3.7003 (card FRM PR 3): and the shovel, the way wood_1 gives the axe (`max: 1`: never two) -- every dig in the town needs it (farm-anywhere §6) */
                grantOnAccept:[{kind:'inv', key:'seed_carrot', n:3}, {kind:'inv', key:'compost', n:3}, {kind:'inv', key:'farming_shovel', n:1, max:1}]},
      /* Five copper ore, which he smelts into FIVE bars (five ore made one at
         the bench: smelting.js) -- the owner: "making 5 bars on your own by
         mining the ore would be too time consuming for the demo".
         v2.3.3981: one ore makes one bar at the bench now, so it is a fair
         swap, as his line says. */
      smith_1: {gold:20,  xp:0, next:'smith_2', after:'tut_1',
                /* v2.3.4303 (owner): TWO copper ore, not five; the reward stays the five bars smith_2's forging costs */
                objective:{type:'collect', invKey:'ore_copper_ore', count:2, consume:true},
                grantOnAccept:[{kind:'inv', key:'mining_pickaxe', n:1, max:1}],
                item:{kind:'inv', key:'bar_copper', n:5}},
      /* "which you can make into your own weapon or armor - your choice":
         anything forged at his anvil counts (`craft` 'smith': gear.js
         forge_weapon, armorforge.js forge_armor). */
      smith_2: {gold:60,  xp:0, next:null, after:'smith_1',
                objective:{type:'craft', what:'smith', count:1}},
      /* Five pine logs, which he hardens into FIVE hardened pine (five logs
         made one at the bench: hardenedwood.js; v2.3.3981: one log one). */
      wood_1:  {gold:20,  xp:0, next:'wood_2', after:'tut_1',
                objective:{type:'collect', invKey:'wood_pine_log', count:5, consume:true},
                grantOnAccept:[{kind:'inv', key:'woodcutting_axe', n:1, max:1}],
                item:{kind:'inv', key:'hardened_pine', n:5}},
      /* Make a bow or a staff at his bench (`craft` 'wood'), and at the
         hand-in he trades one PINE bow or staff for the SOFTWOOD one --
         "he'll trade you the better tier of weapon (after pine) if you turn
         in a pine one" (quests.js _questTradePick: the player picks which).
         Softwood is free to wear at any level (gear.js _isFreeTierGear) and
         takes Woodworking 5 to make. */
      wood_2:  {gold:60,  xp:0, next:null, after:'wood_1',
                objective:{type:'craft', what:'wood', count:1},
                trade:{from:'pine', to:'softwood', types:['bow', 'staff']}},
      /* Two cooked fish (life_1's errand, Diego's now), and ten cooked
         clownfish for them -- "rewarded with 10 of the tier 2 fish"; cooked,
         so they heal (data.js FISH_HEAL: 150 each) for the rest of the tour.
         Two pine logs on accept, for the fire: the town opens at once, so the
         Woodworker's axe may not be yours yet. */
      fish_1:  {gold:40,  xp:0, next:null, after:'tut_1',
                objective:{type:'collect', invPrefix:'cooked_fish_', count:2, consume:true},
                grantOnAccept:[{kind:'inv', key:'fishing_pole', n:1, max:1}, {kind:'inv', key:'wood_pine_log', n:2}],
                item:{kind:'inv', key:'cooked_fish_clownfish', n:10}},
      /* Cook ZOOM JUICE from the carrots (COOKING_RECIPES row 9: 25% faster
         for five minutes) -- the owner's "farm ingredients to make a food
         recipe item that gives you a boost".  `cook` counts what a recipe
         MAKES (cooking.js); the juice stays in the bag, for the race.
         After his own farm_1 AND Diego's fish_1: you have learned to cook, and
         the carrots have had time to grow. */
      farm_2:  {gold:60,  xp:0, next:null, after:['farm_1', 'fish_1'],
                objective:{type:'cook', what:'zoomJuice', count:1}},
      /* Beat Lil Bro round the square: race.js judges every flag and the
         finish against his time and credits `race` on a win. */
      race_1:  {gold:50,  xp:0, next:null, after:'tut_1',
                objective:{type:'race', count:1}},

      /* ═══ v2.3.1680: THE LIFESKILL CHAIN ═══
         Owner: "gate and hide resource extraction for woodcutting, fishing,
         and mining behind a mayor bro quest where it only becomes visible
         after giving you the quest and equipment.  Two different quests.
         woodcutting axe for chopping tree and fishing pole for fishing.  He
         wants you to bring him cooked fish.  After doing that he'll give you a
         pickaxe.  After bringing him ore he'll award you the upper and lower
         body armor."

         The tools are ordinary inventory items, so they persist, show in the
         bag, and need no new storage field.  `invPrefix` matches a FAMILY:
         cooked fish are `cooked_fish_<species>` and ore is `ore_<name>`, so
         "bring me cooked fish" cannot be one key without picking a favourite
         species and rejecting the rest of the sea.

         Note the fish quest requires COOKED fish, which means the player has
         to fish AND cook — two skills out of one quest, and the reason the
         axe rides along with the pole: firewood.  Counts are small on purpose;
         this is a tutorial, not a grind. */
      /* v2.3.3525: RETIRED (QUEST_RETIRED below) -- the tour gives these
         errands and their tools to the men whose trades they are: the fish to
         Diego (fish_1), the ore to Blacksmith Bro (smith_1).  Kept so a save
         holding one active can still hand it in. */
      life_1: {gold:60,  xp:28,  next:'life_2',
               objective:{type:'collect', invPrefix:'cooked_fish_', count:2, consume:true},
               grantOnAccept:[
                 {kind:'inv', key:'woodcutting_axe', n:1},
                 {kind:'inv', key:'fishing_pole', n:1},
               ],
               item:{kind:'inv', key:'mining_pickaxe', n:1}},
      life_2: {gold:200, xp:70, next:null,
               /* v2.3.1704 (owner: "Prospectors vest and prospectors greaves are
                  the wrong description of quest awards for iron torso and iron
                  legs for mining quest.  Also the legs were an earlier reward
                  already so it would just be torso").
                  Two separate faults in one line, and only one of them was the
                  name.  The LEGS had already been paid out by tut_4 since
                  v2.3.1692 ("Iron Greaves"), so this quest was handing a second
                  pair to a player who owned one — and since v2.3.1695 every
                  armour grant overflows to the bag rather than dressing you,
                  the duplicate did not even collide with anything: it just sat
                  there as a second, identical pair of legs.  So life_2 is the
                  TORSO only now, and it is named in the same Iron family as the
                  greaves, because "Prospector's" was a family invented for one
                  quest and matched nothing else the player owns.
                  Deliberately NOT a kind:'armorSet' with one piece — a set of
                  one is a lie about the reward's shape, and the client's
                  `gives` row mirrors this exactly (src/data/gameSystems.js).
                  The armorSet path in quests.js STAYS: this was its only
                  consumer, but it is tested, cheap, and the next multi-piece
                  reward will want it.  Still the first armour in the game that
                  does anything per hit (v2.3.1679: torso 30%). */
               objective:{type:'collect', invPrefix:'ore_', count:5, consume:true},
               item:{kind:'armor', name:"Copper Torso", mat:'copper', tierMult:1.0}},

      /* ═══ v2.3.3121: BEASTMASTER BRO -- the trapping line ═══
         docs/PET-TRAPPING-PLAN.md, Phase 2: "A Beastmaster beside the
         Woodworker with a short quest line the server checks: make traps, arm
         traps, reach Trapping 6", and "A `catch` quest goal".  Every step is
         checked HERE, by four objective types of trapping's own (quests.js
         _questObjectiveMet):
           traps_made  box traps made at the Woodworker (trapping.js
                       _handleMakeTraps credits the count made);
           trap_roll   traps SPRUNG -- one a roll at a kill (_trapRollOnKill):
                       an arm alone costs nothing and proves nothing;
           skill       a life skill's level, read at the hand-in;
           catch       a pet caught (_trapRollOnKill, on the catch).
         The counters live in _questKills beside the kill quests', counted only
         while the quest is active.  No combat XP (xp 0): no Melee/Bow/Magic
         to choose at the hand-in; they pay gold and box traps.  beast_1 hands
         over the three pine logs its traps are made from.  Mirrored by
         QUEST_CHAINS in src/data/gameSystems.js (mirror-audit). */
      /* v2.3.3525: beast_1 and beast_2 are steps of the tour (the header at
         tut_1): offered with the rest of the town once tut_1 is in, three
         springs, not five, for a reviewer's half hour.  His own line (beast_3,
         beast_4) opens once the tour is done. */
      beast_1:    {gold:40,  xp:0, next:'beast_2', after:'tut_1',
                   objective:{type:'traps_made', count:3},
                   grantOnAccept:[{kind:'inv', key:'wood_pine_log', n:3}],
                   item:{kind:'inv', key:'trap_box', n:2}},
      beast_2:    {gold:100, xp:0, next:null, after:'beast_1',
                   objective:{type:'trap_roll', count:3},
                   item:{kind:'inv', key:'trap_box', n:5}},
      beast_3:    {gold:250, xp:0, next:'beast_4', after:'tut_2',
                   objective:{type:'skill', skill:'trapping', level:6},
                   item:{kind:'inv', key:'trap_box', n:10}},
      beast_4:    {gold:500, xp:0, next:null,
                   objective:{type:'catch', count:1},
                   item:{kind:'inv', key:'trap_box', n:15}},

      mayor_1:    {gold:50,  xp:10,  next:'mayor_2'},
      mayor_2:    {gold:100, xp:28,  next:'mayor_3', objective:{type:'kill', arch:null, count:5}},
      /* v2.3.4441: "Clear any dungeon" is CHECKED (quests.js
         _questObjectiveMet, `dungeon_clear`): a clear the worker itself
         recorded in lifeSkills.dungeonClears (dungeon.js _dungeonComplete;
         the join takes no claim to it).  It was paid on the game's word:
         300 g for one message once mayor_2 was in.  Kill switch
         `disable_mayor3_check` (live flags) pays it on the word again. */
      mayor_3:    {gold:300, xp:70, next:null, objective:{type:'dungeon_clear', count:1}},
      trader_1:   {gold:25,  xp:8,  next:'trader_2'},
      trader_2:   {gold:75,  xp:18,  next:'trader_3', objective:{type:'gather', count:3}},
      trader_3:   {gold:150, xp:35, next:null},
      enchant_1:  {gold:50,  xp:15,  next:'enchant_2'},
      enchant_2:  {gold:200, xp:53, next:'enchant_3'},
      enchant_3:  {gold:500, xp:105, next:null},
      scout_1:    {gold:100, xp:28,  next:'scout_2'},
      scout_2:    {gold:200, xp:53, next:null},
      bron_1:     {gold:60,  xp:15,  next:'bron_2'},
      bron_2:     {gold:120, xp:28,  next:'bron_3'},
      bron_3:     {gold:200, xp:53, next:'bron_4'},
      bron_4:     {gold:400, xp:88, next:null},
      luna_1:     {gold:40,  xp:10,  next:'luna_2'},
      luna_2:     {gold:100, xp:25,  next:'luna_3'},
      luna_3:     {gold:250, xp:63, next:null},
      kai_1:      {gold:80,  xp:20,  next:'kai_2'},
      kai_2:      {gold:200, xp:43, next:'kai_3'},
      kai_3:      {gold:350, xp:70, next:null},
      ash_1:      {gold:100, xp:28,  next:'ash_2'},
      ash_2:      {gold:250, xp:63, next:'ash_3'},
      ash_3:      {gold:500, xp:123, next:'ash_4'},
      ash_4:      {gold:800, xp:175, next:null},
    };

/* ═══ v2.3.3179: QUESTS NOBODY CAN GIVE YOU ═══
 * Every chain here belongs to a giver who is not in the world: the game's
 * NPC_DATA (src/data/gameDisplay.js) has Mayor Bro and Beastmaster Bro, and
 * no Trader Tix, Enchantress, Scout, Blacksmith Bron, Healer Luna,
 * Beastmaster Kai or Veteran Ash -- the game has hidden their quests since
 * v2.3.1681 ("a quest whose giver is not in the world can never be accepted
 * OR turned in").  The worker still took any of them on request, and 21 of
 * the 22 have no objective it can check, so a brand-new character was paid
 * 4,675 coins for them in a few dozen messages and could trade the gold to a
 * main.  None of these can be accepted or handed in now (quests.js
 * _questBarred).  Bring a giver back -> take their chain off this list;
 * mirror-audit holds it to the game's NPC_DATA both ways. */
export const QUEST_DORMANT = Object.freeze([
  'trader_1', 'trader_2', 'trader_3',
  'enchant_1', 'enchant_2', 'enchant_3',
  'scout_1', 'scout_2',
  'bron_1', 'bron_2', 'bron_3', 'bron_4',
  'luna_1', 'luna_2', 'luna_3',
  'kai_1', 'kai_2', 'kai_3',
  'ash_1', 'ash_2', 'ash_3', 'ash_4',
]);

/* v2.3.3179: the first quest, and the one the worker can check that opens
 * the ones it can't.  A quest with no `objective` (mayor_1; mayor_3 until
 * v2.3.4441) is paid
 * on the game's word, so it waits until this one is handed in -- the Mayor
 * never offers them before it anyway (the game's getNpcQuest goes down his
 * line in order).  The daily quests wait on the same quest
 * (dailyrewards.js QUESTS.UNLOCK_QUEST). */
export const QUEST_FIRST = 'tut_1';

/* ═══ v2.3.3525: THE TOUR'S SUGGESTED ORDER ═══
 * After the Mayor's first quest the whole town offers its quests at once
 * (QUEST_REWARDS tut_1's header); this is the order the game's gold road
 * suggests them in, one giver at a time (src/game/questRoute.js tourOffer,
 * from the game's own copy in gameSystems.js -- mirror-audit §5a), and the
 * steps the Test panel's "Tour: jump to" knows (devtools.js /dev/tour).  It
 * decides nothing a player may do -- `after` does -- and every step's `after`
 * comes before it (the tour suite checks).
 * v2.3.3533: the snowmen fifth, once their two steps are in: the Mayor,
 * Blacksmith Bro's ore and his forge (he offers it at the hand-in, "Let's
 * make you something"), Diego's fish, the Mayor's snowmen, then the rest of
 * the town -- the farm before the woodworker's two steps, so the carrots
 * grow while they are done and Zoom Juice follows.
 * v2.3.3924: FARMING BEFORE THE SNOWMEN.  The owner: "Instead of the snowmen
 * quest right after completing the 2 cooked fish quest make them complete the
 * farming quest first ... Then after that's done resume the snowman quest.  I
 * wanna make sure the first play of the game includes an experience with
 * farming."  Farmer Bro's carrots (farm_1) move up to fifth, the snowmen
 * sixth, and tut_2 waits on them (its `after`); nothing else moves (Zoom
 * Juice, farm_2, stays after the Woodworker's two steps). */
export const QUEST_TOUR = Object.freeze(['tut_1', 'smith_1', 'smith_2', 'fish_1', 'farm_1', 'tut_2', 'wood_1', 'wood_2', 'farm_2', 'race_1', 'beast_1', 'beast_2']);

/* ═══ v2.3.3525: QUESTS NOBODY IS OFFERED ANY MORE ═══
 * The tour (QUEST_REWARDS tut_1) hands their errands and tools to the men
 * whose trades they are, so the Mayor no longer offers them: life_1's cooked
 * fish are Diego's fish_1, life_2's ore is Blacksmith Bro's smith_1.  Unlike
 * QUEST_DORMANT their giver is still in the world, and a save that already
 * holds one ACTIVE may still hand it in -- only taking one is refused
 * (quests.js _questBarred 'retired').  The game skips them in the same way
 * (gameSystems.js getNpcQuest, `retired`); mirror-audit holds the two lists
 * together. */
/* v2.3.3550: and the Mayor's "Welcome Home" (mayor_1, "Visit 3 buildings in
 * town") -- the owner, 2026-10-21: "Retire the old welcome home quest."  It
 * came after his last story quest (tut_4), long after the tour has walked a
 * player through every building's door, so it asked for nothing new.  His
 * "Into the Wild" (mayor_2) and "Dungeon Delver" (mayor_3) follow tut_4 as
 * before: mayor_1 has no objective, so it was never mayor_2's prerequisite
 * here (_questBarred 'order' skips an unchecked step), and the game skips a
 * retired quest and offers the next (gameSystems.js getNpcQuest). */
export const QUEST_RETIRED = Object.freeze(['life_1', 'life_2', 'mayor_1']);

export const BLACKSMITH_TIERS = {
      /* ═══ v2.3.2123: THE FIRST MELEE TIER IS MADE OF WOOD, AND NOW SAYS SO ═══
         Demo feedback (Alix, with a screenshot circling both halves): the
         Greatsword's Wood tier read "Wood 0/3" while four pine logs sat in the
         bag.  The resource key is built as `ore_<oreName>_ore`, so this row
         asked for `ore_wood_ore` -- a key nothing in the game has ever
         produced.  Mining yields ore_copper_ore / ore_iron_ore and trees yield
         wood_pine_log (gathering.js _harvestInvKey), so the ENTIRE first tier
         of melee crafting was unbuildable: the one tier a level-1 player can
         reach, and the first thing a new player tries.
         This is the same bug v2.3.1763 found and fixed one table down --
         WOODWORKING_TIERS' first tier asked for `wood_wood`, in that fix's own
         words "a key nothing in the game has ever produced".  It was fixed for
         staves and bows and left live here.
         `wood:` is the woodworking table's own field, and the key resolvers on
         both sides prefer it, so one row change moves every consumer at once.
         oreName stays as the LABEL ("Wood 3/3"), which is what it reads as. */
      /* ═══ v2.3.3524: AND IT IS NO LONGER FORGED ═══
         The owner's playtest notes (2026-10-19): "'wood greatsword' is not an
         actual weapon in the game.  Make the beginning weapon a copper
         greatsword (requiring smithing lvl 1)".  `forge: false`: the Forge tab
         leaves it out and the worker refuses it (gear.js, forgeladder.js),
         against caps.forgeladder.  The ROW STAYS: the starter Pine Shield and
         every old wooden weapon carry gearBase 'wood' (their label and
         tierMult are read here), and every tier index after it -- the
         hardening bars (hardening.js HARDEN_BAR_BY_TIER), the equip ladder
         (gear.js _prog3BaseIdx) -- counts it.  Mirrored field for field in
         src/data/gameSystems.js (mirror-audit). */
      wood:         {minLvl:1, slots:1, oreName:'wood', wood:'pine_log', oreCost:3,  goldCost:8,    tierMult:1.00, statReq:0, forge:false },
      /* ═══ v2.3.3141: THE METALS WITH BARS ARE FORGED FROM BARS ═══
         Owner: "maybe chest, legs, and sword each take 4 bars to make (5 ore
         makes 1 bar).  If you salvage them you get 2 bars back" (salvage.js).
         So copper, iron and black steel swords and greatswords take FOUR of
         their metal's bars (smelting.js), not three to five raw ore, and pay
         the armour forge's Smithing XP for four bars (armorforge.js: 200 / 300
         / 400 a bar) -- the same bars, the same work, the same pay.  `bar` and
         `bars` replace `oreCost` on these three rows (gear.js reads them
         first); `oreName` stays the metal's name.  The gold is unchanged.  The
         metals past black steel have no bar yet and keep their ore. */
      /* ═══ v2.3.3524: THE FORGE'S SMITHING LEVELS ARE THE SMELTER'S ═══
         The owner: "Make the beginning weapon a copper greatsword (requiring
         smithing lvl 1)", then "Copper 1, iron 5, black steel 10 for smithing
         lvl req" -- the levels the same metal's bars (smelting.js) and armour
         (armorforge.js) already ask.  Every tier past black steel keeps the
         five-a-step ladder from there (titanium 15, obsidian 20 ... worldbreaker
         90: each was 6 more).  They were 1 + 5 x the row's place (wood 1, copper
         6, iron 11 ... 96), which `forgeladder: false` still asks
         (forgeladder.js FORGE_LADDER.OLD_LEVELS).  The XP a tier pays does not
         move: the three bar rows carry their `xp`, and from titanium on the
         old `minLvl x 5` is pinned as `xp` (gear.js pays `tier.xp ||
         minLvl x 5`), so lowering a level never lowers its pay. */
      /* v2.3.3525: the tour asked the same levels (its Blacksmith Bro's five
         bars must make a sword as well as armour). */
      /* ═══ v2.3.3525: FIVE BARS A PIECE ═══
         The owner, of the tour's bows and staffs: "Bows/staffs should require
         5 hard wood before making them (5 logs in that tier make 1 hard wood).
         It should mirror the cost of making armor."  So the metal side moves
         with them: a sword, a greatsword, a torso and greaves take FIVE bars
         (was four; armorforge.js the same), a bow and a staff five hardened
         wood (WOODWORKING_TIERS below) -- 25 ore or 25 logs a piece then
         (v2.3.3981: five, one ore a bar and one log a hardened wood, the
         owner's "5 raw to turn into 5 processed"), and the
         tour's five copper bars and five hardened pine make exactly one each.
         The pay moves with the bars, as v2.3.3141's did: 200 / 300 / 400 a
         bar (1,000 / 1,500 / 2,000 a piece).  Salvage still gives two bars
         back (salvage.js: half, rounded down). */
      copper:       {minLvl:1, slots:1, oreName:'copper',        bar:'bar_copper', bars:5, xp:1000,  goldCost:20,   tierMult:1.12, statReq:10 },
      iron:         {minLvl:5, slots:1, oreName:'iron',          bar:'bar_iron', bars:5, xp:1500,   goldCost:35,   tierMult:1.25, statReq:20 },
      /* v2.3.3012 (owner: "let's plan on 'black steel' in like level 10+ areas
         and have its own ore to mine"): the tier after iron is BLACK STEEL, and
         its ore is the one the Wheel's levels 11-20 grow (gathering.js
         'Black Steel Ore' -> ore_black_steel_ore).  The key stays `steel`: it
         is the gearBase every minted piece carries, and the native art's
         material name (materialTints.js); only the name and the ore move.
         No steel ore was ever minted, so no bag holds the old key. */
      steel:        {minLvl:10,slots:1, oreName:'black_steel',   bar:'bar_black_steel', bars:5, xp:2000, goldCost:55, tierMult:1.40, statReq:30 },
      titanium:     {minLvl:15,slots:1, oreName:'titanium',      bar:'bar_titanium',     bars:5,  xp:2500,  oreCost:5,  goldCost:85,   tierMult:1.56, statReq:40 },
      obsidian:     {minLvl:20,slots:1, oreName:'obsidian',      bar:'bar_obsidian',     bars:6,  xp:3000,  oreCost:6,  goldCost:120,  tierMult:1.74, statReq:50 },
      mythril:      {minLvl:25,slots:2, oreName:'mythril',       bar:'bar_mythril',      bars:7,  xp:3500,  oreCost:7,  goldCost:170,  tierMult:1.94, statReq:60 },
      diamond:      {minLvl:30,slots:2, oreName:'diamond',       bar:'bar_diamond',      bars:8,  xp:4000,  oreCost:8,  goldCost:240,  tierMult:2.16, statReq:70 },
      abyssal:      {minLvl:35,slots:2, oreName:'abyssal',       bar:'bar_abyssal',      bars:9,  xp:4500,  oreCost:9,  goldCost:330,  tierMult:2.40, statReq:80 },
      dragonbone:   {minLvl:40,slots:2, oreName:'dragonbone',    bar:'bar_dragonbone',   bars:10, xp:5000,  oreCost:10, goldCost:440,  tierMult:2.68, statReq:90 },
      shadowsteel:  {minLvl:45,slots:2, oreName:'shadowsteel',   bar:'bar_shadowsteel',  bars:11, xp:5500,  oreCost:11, goldCost:570,  tierMult:2.98, statReq:100},
      bloodstone:   {minLvl:50,slots:2, oreName:'bloodstone',    bar:'bar_bloodstone',   bars:12, xp:6000,  oreCost:12, goldCost:720,  tierMult:3.32, statReq:110},
      runestone:    {minLvl:55,slots:2, oreName:'runite',        bar:'bar_runestone',    bars:13, xp:6500,  oreCost:13, goldCost:900,  tierMult:3.70, statReq:120},
      sunstone:     {minLvl:60,slots:2, oreName:'sunstone',      bar:'bar_sunstone',     bars:14, xp:7000,  oreCost:14, goldCost:1100, tierMult:4.12, statReq:130},
      demonite:     {minLvl:65,slots:2, oreName:'demonite',      bar:'bar_demonite',     bars:15, xp:7500,  oreCost:15, goldCost:1350, tierMult:4.58, statReq:140},
      spiritforge:  {minLvl:70,slots:2, oreName:'spiritore',     bar:'bar_spiritforge',  bars:16, xp:8000,  oreCost:16, goldCost:1650, tierMult:5.10, statReq:150},
      starforged:   {minLvl:75,slots:2, oreName:'starite',       bar:'bar_starforged',   bars:18, xp:8500,  oreCost:18, goldCost:2000, tierMult:5.68, statReq:160},
      celestial:    {minLvl:80,slots:2, oreName:'celestite',     bar:'bar_celestial',    bars:20, xp:9000,  oreCost:20, goldCost:2500, tierMult:6.32, statReq:170},
      antimatter:   {minLvl:85,slots:2, oreName:'antimatter',    bar:'bar_antimatter',   bars:22, xp:9500,  oreCost:22, goldCost:3200, tierMult:7.04, statReq:180},
      worldbreaker: {minLvl:90,slots:2, oreName:'voidcrystal',   bar:'bar_worldbreaker', bars:25, xp:10000, oreCost:25, goldCost:4200, tierMult:7.84, statReq:190},
    };

export const WOODWORKING_TIERS = {
      /* v2.3.1763 (owner: "the first wood tier for staffs and bows to be
         pine").  `wood: 'pine_log'` makes the tier consume `wood_pine_log` —
         the log the first tree actually drops (gathering.js).  The old first
         tier asked for `wood_wood`, which nothing produces. */
      /* ═══ v2.3.3525: A BOW OR A STAFF IS MADE OF HARDENED WOOD ═══
         Owner, for the tour's Woodworker Bro: "you give him 5 wood, he gives
         you 5 hardened wood, and you can make your own bow or staff" -- the
         wood side of the smith's "he gives you 5 bars (which you can make into
         your own weapon or armor)", and the owner's own rule for hardened wood
         (v2.3.3139: "so it mirrors the same structure").  So the five woods
         that have a hardened wood (hardenedwood.js) make their bows and staffs
         from FIVE of it, as a sword takes five bars (`hardened`, `hardenedCost`
         read first by gear.js, before `wood`/`woodCost`, which stay as the
         log's name) -- four until the owner's "Bows/staffs should require 5
         hard wood ... It should mirror the cost of making armor" (the five-bar
         note at BLACKSMITH_TIERS.copper) -- paying a sword's XP for the same
         work (1,000 / 1,500 / 2,000 / 2,500 / 3,000: half what making the
         hardened wood paid, a piece of it); and each at the level its
         hardened wood is made at, Woodworking 1 / 5 / 10 / 15 / 20 -- "the
         gate to create those items is lvl 5 woodworking" for softwood.  The
         woods past maple have none yet and keep their logs.  Softwood is FREE
         TO WEAR (gear.js _isFreeTierGear), as iron is: "The tier after pine
         should still be wearable at lvl 1 magic/staff and lvl 1 bow". */
      pine:         {minLvl:1, slots:1, wood:'pine_log',     woodCost:3,  hardened:'hardened_pine', hardenedCost:5, xp:1000,  goldCost:8,    tierMult:1.00, statReq:0  },
      softwood:     {minLvl:5, slots:1, wood:'softwood',     woodCost:3,  hardened:'hardened_softwood', hardenedCost:5, xp:1500, goldCost:20,   tierMult:1.12, statReq:10 },
      hardwood:     {minLvl:10,slots:1, wood:'hardwood',     woodCost:4,  hardened:'hardened_hardwood', hardenedCost:5, xp:2000, goldCost:35,   tierMult:1.25, statReq:20 },
      /* v2.3.1763: was 'pine' — the name moved DOWN to tier one, so this tier
         is cedar.  Renamed rather than left as a second Pine: two tiers with
         one name is how a player buys the wrong bow. */
      cedar:        {minLvl:15,slots:1, wood:'cedar_wood',   woodCost:5,  hardened:'hardened_cedar', hardenedCost:5, xp:2500, goldCost:55,   tierMult:1.40, statReq:30 },
      maple:        {minLvl:20,slots:1, wood:'maple_wood',   woodCost:5,  hardened:'hardened_maple',        hardenedCost:5,  xp:3000,  goldCost:85,   tierMult:1.56, statReq:40 },
      ironbark:     {minLvl:26,slots:1, wood:'ironbark',     woodCost:6,  hardened:'hardened_ironbark',     hardenedCost:6,  xp:3500,  goldCost:120,  tierMult:1.74, statReq:50 },
      crystalwood:  {minLvl:31,slots:2, wood:'crystal_wood', woodCost:7,  hardened:'hardened_crystalwood',  hardenedCost:7,  xp:4000,  goldCost:170,  tierMult:1.94, statReq:60 },
      elder:        {minLvl:36,slots:2, wood:'elder_wood',   woodCost:8,  hardened:'hardened_elder',        hardenedCost:8,  xp:4500,  goldCost:240,  tierMult:2.16, statReq:70 },
      spiritwood:   {minLvl:41,slots:2, wood:'spirit_wood',  woodCost:9,  hardened:'hardened_spiritwood',   hardenedCost:9,  xp:5000,  goldCost:330,  tierMult:2.40, statReq:80 },
      dragonwood:   {minLvl:46,slots:2, wood:'dragon_wood',  woodCost:10, hardened:'hardened_dragonwood',   hardenedCost:10, xp:5500,  goldCost:440,  tierMult:2.68, statReq:90 },
      shadowthorn:  {minLvl:51,slots:2, wood:'shadowthorn',  woodCost:11, hardened:'hardened_shadowthorn',  hardenedCost:11, xp:6000,  goldCost:570,  tierMult:2.98, statReq:100},
      bloodoak:     {minLvl:56,slots:2, wood:'bloodoak',     woodCost:12, hardened:'hardened_bloodoak',     hardenedCost:12, xp:6500,  goldCost:720,  tierMult:3.32, statReq:110},
      runewood:     {minLvl:61,slots:2, wood:'runewood',     woodCost:13, hardened:'hardened_runewood',     hardenedCost:13, xp:7000,  goldCost:900,  tierMult:3.70, statReq:120},
      sunbark:      {minLvl:66,slots:2, wood:'sunbark',      woodCost:14, hardened:'hardened_sunbark',      hardenedCost:14, xp:7500,  goldCost:1100, tierMult:4.12, statReq:130},
      demonwood:    {minLvl:71,slots:2, wood:'demonwood',    woodCost:15, hardened:'hardened_demonwood',    hardenedCost:15, xp:8000,  goldCost:1350, tierMult:4.58, statReq:140},
      ghostwood:    {minLvl:76,slots:2, wood:'ghostwood',    woodCost:16, hardened:'hardened_ghostwood',    hardenedCost:16, xp:8500,  goldCost:1650, tierMult:5.10, statReq:150},
      starwood:     {minLvl:81,slots:2, wood:'starwood',     woodCost:18, hardened:'hardened_starwood',     hardenedCost:18, xp:9000,  goldCost:2000, tierMult:5.68, statReq:160},
      worldtree:    {minLvl:86,slots:2, wood:'worldtree',    woodCost:20, hardened:'hardened_worldtree',    hardenedCost:20, xp:9500,  goldCost:2500, tierMult:6.32, statReq:170},
      voidtimber:   {minLvl:91,slots:2, wood:'void_timber',  woodCost:22, hardened:'hardened_voidtimber',   hardenedCost:22, xp:10000, goldCost:3200, tierMult:7.04, statReq:180},
      worldbreaker: {minLvl:96,slots:2, wood:'voidwood',     woodCost:25, hardened:'hardened_worldbreaker', hardenedCost:25, xp:10500, goldCost:4200, tierMult:7.84, statReq:190},
    };

/* v2.3.1128: guild-quest ladder + valid guild skills (Wave 2 PR11).
 *   GUILD_QUESTS <-> src/data/gameSystems.js GUILD_QUESTS (index order
 *   IS the ladder -- claims count under 'guild_claims:<pid>' indexes
 *   into this array; never reorder, only append)
 *   GUILD_SKILLS <-> src/data/gameSystems.js SKILL_GUILDS keys        */
export const GUILD_SKILLS = [
  'woodcutting', 'fishing', 'mining', 'farming', 'cooking',
  'blacksmithing', 'woodworking', 'gemCutting', 'enchanting', 'trapping',
];
export const GUILD_QUESTS = [
  { checkLvl: 5,   gold: 30,   ap: 10 },
  { checkLvl: 15,  gold: 80,   ap: 25 },
  { checkLvl: 30,  gold: 150,  ap: 40 },
  { checkLvl: 50,  gold: 300,  ap: 75 },
  { checkLvl: 70,  gold: 500,  ap: 150 },
  { checkLvl: 90,  gold: 800,  ap: 250 },
  { checkLvl: 100, gold: 1200, ap: 400 },
  { checkLvl: 150, gold: 2000, ap: 750 },
];

/* v2.3.1131: quality grades (BALANCE-PLAN §4.6b, adopted from GDD --
 * the CANONICAL table).  Multiplies EFFECTIVE WEAPON BASE only
 * (pre-stat, pre-tierMult); rolled ONCE at server mint, immutable.
 *   QUALITY_GRADES <-> src/data/gameSystems.js QUALITY_MULTS
 *
 * ═══ v2.3.2664: QUALITY MULTIPLIES THE WHOLE HIT, AND GODLY BREAKS THE GAME ═══
 * Owner, 2026-09-22: "I also want armor, weapon, etc tier to really matter -
 * especially differences between normal, rare, elite, and godly (literally one
 * in millions so make it basically game breaking good)."
 *
 * Multiplying only the 10-point weapon BASE is what made quality vanish: the
 * skill term is 1.5/level, so by skill 100 a godly ×3.0 blade hit +12.5 %
 * harder than a normal one.  So a weapon's grade now multiplies its WHOLE hit,
 * after tierMult (weaponQualityMult, combat.js), at every level:
 *   normal ×1.0 · rare ×1.3 · elite ×1.75 · godly ×5.0
 * ×5 is "basically game breaking" on purpose — a godly weapon one-shots what
 * a normal one needs four or five swings for — and it is priced by the odds:
 * 1 in 2,000,000 (hardening.js Q_GODLY), "literally one in millions".
 * Armour reads the same `mult` on its TIER (combat.js _armorDrMult), and
 * `armorLift` is how far one piece of that grade RAISES the 75 % reduction
 * ceiling — a full set's ceiling is 75 % normal, 80 % rare, 85 % elite, 95 %
 * godly — so the grades still differ at the top of the armour ladder, where
 * the tier alone would pin every grade to the same 75 %.  Rare/elite odds
 * unchanged.  armorLift <-> src/data/gameSystems.js ARMOR_DR.LIFT. */
export const QUALITY_GRADES = {
  normal: { mult: 1.00, armorLift: 0 },
  rare:   { mult: 1.30, armorLift: 0.025 },
  elite:  { mult: 1.75, armorLift: 0.05 },
  godly:  { mult: 5.00, armorLift: 0.10 },
};
/* v2.3.2664: a weapon's grade multiplier, one reader (roll + ceiling). */
export function weaponQualityMult(w) {
  return (w && QUALITY_GRADES[w.quality]) ? QUALITY_GRADES[w.quality].mult : 1;
}
/* ═══ v2.3.2664: A WEAPON TIER MATTERS — tierMult ^ 1.5 in the damage roll ═══
 * Each forge tier was ~+11 % damage (copper 1.12 → iron 1.25 → steel 1.40…),
 * which a player cannot feel.  The roll now reads tierMult^1.5, so each step
 * is ~+18 % (copper ×1.19, iron ×1.40, steel ×1.66, abyssal ×3.72,
 * worldbreaker ×21.9).  The TABLE is untouched — tierMult still drives the
 * tier gate's fallback index, armour, prices and every other reader — only
 * the damage factor bends.  ANTICHEAT LOCKSTEP: _maxWeaponDmg multiplies by
 * the same weaponTierFactor, and the client's readouts
 * (src/data/gameSystems.js) mirror both helpers. */
export const WEAPON_TIER_EXP = 1.5;
export function weaponTierFactor(tierMult) {
  const tm = Number(tierMult) || 1;
  return tm > 0 ? Math.pow(tm, WEAPON_TIER_EXP) : 1;
}

/* v2.3.1139 (item I): amulet elemDmg mirror for _computeAttackDamage.
 *   AMULET_TIER_POWER <-> src/data/items.js AMULET_TIERS basePower
 *   Only the FLAME gem grants elemDmg (AMULET_GEM_STATS) -- the other
 *   gems' stats are applied at their own point-of-use client-side and
 *   don't touch the authoritative damage roll.
 *   value = round((3 + 2.5 × basePower) × 10)/10 %  -> multiplier
 *   1 + value/100, gated on the weapon having element1. */
export const AMULET_TIER_POWER = { simple: 1.0, ornate: 1.5, regal: 2.2, mythic: 3.0 };

/* v2.3.1180: valid amulet gems (mirror of src/data/items.js
 * AMULET_GEM_STATS keys) -- the join sanitizer whitelists ps.amulet.gem
 * against this so a forged blob can't smuggle an unknown gem that a
 * future _computeAttackDamage branch might read.  Only 'flame' affects
 * authoritative damage today; the rest keep legit non-flame amulets
 * intact through the sanitize pass. */
export const AMULET_GEMS = new Set(['flame', 'frost', 'water', 'venom', 'storm', 'stone', 'wind', 'dark', 'light']);

/* ═══ v2.3.3513: THE GEMS A WEAPON TAKES (weapongem.js, docs/GEM-PLAN.md) ═══
 * The eight lands' elements -- the palette, Flora with them (the owner's
 * decision 7: "Yes, for weapons now"), Dark and Light not: they are the
 * realms', which are not built, and their collisions (eclipse is the biggest
 * number in the table) are not meant to reach a weapon yet.  A Flora gem is
 * never held before Phase 2 (the pouch keeps AMULET_GEMS only), so it simply
 * never comes up until then.
 *   WEAPON_GEMS <-> src/data/weaponGems.js WEAPON_GEMS (mirror-audit) */
export const WEAPON_GEMS = new Set(['flame', 'frost', 'water', 'venom', 'storm', 'stone', 'wind', 'flora']);

/* v2.3.3513: Enchanting XP for a gem set into a weapon, an amulet or a
 * shield -- the owner's decision 11 (docs/GEM-PLAN.md: 400 each, was 20 for
 * an amulet or shield and 25 on the phone alone for a weapon).  A gem that
 * came back out of a weapon or shield pays it once only (weapongem.js
 * `_gemSetXp`), or Take out and set again would buy the XP with gold. */
export const GEM_SET_XP = 400;

/* v2.3.1192 (item I follow-up): server amulet forge (amulet.js) -- the
 * forge mint tables.  Until this slice amulets were a client-crafted
 * blob and the residual forgery ceiling was a free legit-shaped mythic
 * (+10.5% elemDmg); now the worker validates + consumes + mints.
 *   AMULET_FORGE_TIERS <-> src/data/items.js AMULET_TIERS
 *     (minLvl / label / bars / goldCost -- basePower stays in
 *      AMULET_TIER_POWER above; mirror-audit pins both tables)
 *   NUGGETS_PER_BAR    <-> src/data/items.js NUGGETS_PER_BAR
 *   GOLD_NUGGET_MONSTER_DROP <-> src/data/items.js
 *     GOLD_NUGGET_DROP.monsterKill (the .lifeSkill rate has NO live
 *     client roll site -- dead data, deliberately not mirrored). */
export const AMULET_FORGE_TIERS = {
  simple: { minLvl: 1,  label: 'Simple', bars: 1,  goldCost: 50 },
  ornate: { minLvl: 15, label: 'Ornate', bars: 3,  goldCost: 200 },
  regal:  { minLvl: 35, label: 'Regal',  bars: 6,  goldCost: 500 },
  mythic: { minLvl: 60, label: 'Mythic', bars: 10, goldCost: 1200 },
};
export const NUGGETS_PER_BAR = 5;
export const GOLD_NUGGET_MONSTER_DROP = 0.0001;

/* v2.3.1198 (amulet-forge successor slice): polished-gem income tables
 * (amulet.js _gemRawOnKill / _handleGemCut).  The gem economy was the
 * amulet gem op's documented deny-by-default hole -- the server's
 * lifeSkills.gems map was whatever the join bootstrap captured, so a
 * legitimately mined+cut gem was denied at the amulet slot.  Now the
 * worker rolls the kill drop and settles the Gem Cutter's cut.
 *   GEM_CUT_TIERS <-> src/data/gameSystems.js GEM_CUT_TIERS
 *     (minLvl / successRate -- label is client presentation; the cut
 *      op resolves the rate from the SERVER-held gemCutting level)
 *   GEM_RAW_MONSTER_DROP <-> src/data/items.js
 *     GEM_DROP_RATES.monsterKill (the woodcutting/fishing/mining rates
 *     are DEAD DATA -- no roll site has ever read them, all the way
 *     back to the original index.html; deliberately not mirrored, the
 *     GOLD_NUGGET_DROP.lifeSkill precedent).
 * Valid gem keys are raw_/polished_ + AMULET_GEMS above (the nine
 * ELEMENTS -- one shared element registry on both sides). */
export const GEM_CUT_TIERS = {
  rough:    { minLvl: 1,  successRate: 0.6 },
  fine:     { minLvl: 15, successRate: 0.75 },
  flawless: { minLvl: 35, successRate: 0.90 },
  perfect:  { minLvl: 60, successRate: 0.98 },
};
export const GEM_RAW_MONSTER_DROP = 0.05;

/* ═══ v2.3.3209: THE MONSTER CODEX SHOWS EACH MONSTER'S DROP TABLE ═══
 * Owner, 2026-10-12: "Also include drop tables for all items that monster can
 * drop."  The codex page (src/data/codexDrops.js) prints these numbers, so
 * the one that was written inline is named here, and mirror-audit holds the
 * page's copy to every one of them -- the rolls below read the same names,
 * so the table cannot say one thing while the kill does another.
 *
 * SHARD_MONSTER_DROP: a kill's element shard (index.js SHARD_DROP_RATE, which
 * the suites still turn up to 1 to force one). */
export const SHARD_MONSTER_DROP = 0.10;

/* A random weapon off a kill (index.js _rollWeaponDropForKill) was named
 * here as monsterWeaponDropOdds, its cubic level curve; v2.3.3209 took the
 * drop out of the game -- the owner: "Remove it from the game", and "All drop
 * chances should be a single value" -- so the curve went with it. */

/* ═══ v2.3.1924: THE THREE KILL DROPS THE OWNER ASKED FOR ═══
 *
 * Owner: "make it so monsters now have a 1 in 500 chance to drop an iron
 * chest and 1 in 500 of dropping iron legs.  Add a 1 in 200 chance to drop a
 * rare gem."
 *
 * WHY THESE ARE SERVER CONSTANTS AND NOT MIRRORED CLIENT-SIDE.  Loot is
 * server-authoritative (CLAUDE.md wire section) and these rates are rolled in
 * exactly one place — _spawnLootForKill.  A client copy would be a number
 * nothing reads, i.e. a mirror with no consumer and one more thing to drift;
 * the GOLD_NUGGET_DROP.lifeSkill precedent above is the same call made for
 * the same reason.  What the client DOES receive is the minted piece.
 * v2.3.3209: there IS a reader now -- the monster codex's drop table prints
 * them (src/data/codexDrops.js), so they are mirrored there and mirror-audit
 * pins the copy.  Still rolled here and only here.
 *
 * WHY IRON, AND WHY THESE FIELDS.  Copper is tier one and arrives from the
 * Mayor's quests (v2.3.1758, "the second tier of armor will be iron"); iron
 * has had a material, a tint and finished icon art since v2.3.1760 and no way
 * whatsoever to obtain it.  A dropped piece is the same record a quest piece
 * is — `{name, tierMult, slot, mat}` (quests.js _grantQuestItem) — so the
 * client needs no new table for it: `mat` picks the art and the icon
 * (gearVariants.js), and `tierMult` is what getArmorPieceDr turns into damage
 * reduction.
 *
 * ═══ v2.3.1925b: 1.25 -> 2.0.  ARMOUR TIERS ARE STEPS, NOT MULTIPLIERS ═══
 * v2.3.1924 took 1.25 from iron's BLACKSMITH_TIERS row, reasoning that armour
 * and weapons should price the metal from one number.  The owner asked what
 * that actually bought and the answer was almost nothing: getArmorPieceDr is
 * `base + perTier x (tierMult - 1)`, so 1.25 is a QUARTER of one step —
 * chest 30.00% -> 31.25%, legs 20.00% -> 20.88%, the set 44.0% -> 45.6%.  A
 * whole tier of progression worth 1.6 points.
 *
 * The two ladders are simply not the same scale, and the armour one says so
 * out loud: _armorDrMult's comment reads "+5% / +3.5% per tier step" and
 * clamps tierMult at 8 — i.e. eight WHOLE steps, with copper sitting at
 * exactly 1.0 and drawing no bonus at all.  On that scale tier two is 2.0.
 * Chest 35%, legs 23.5%, the set 50.3%: a step you can feel, and the ladder
 * still has six rungs above it before the 0.75 cap.
 *
 * The GREATSWORD keeps 1.25 (MONSTER_IRON_WEAPON_DROP below) and that is not
 * an inconsistency — weapons multiply their base damage by tierMult directly
 * off the blacksmith table, which is where 1.25 is the right number.  One
 * metal, two ladders, each read on its own terms.
 *
 * ONE-IN-FIVE-HUNDRED IS PER PIECE, and the two roll INDEPENDENTLY: rolling
 * once and picking a side would quietly halve each.  Both landing on one
 * corpse is a 1-in-250,000 event that costs nothing to support, so the pile
 * carries an array rather than a piece.
 */
export const MONSTER_ARMOR_DROPS = [
  { slot: 'armor',     chance: 1 / 500, name: 'Iron Torso',   mat: 'iron', tierMult: 2.0 },
  { slot: 'legsArmor', chance: 1 / 500, name: 'Iron Greaves', mat: 'iron', tierMult: 2.0 },
];

/* ═══ v2.3.2664: THE ARMOUR LADDER'S DEFENSE REQUIREMENT ═══
 * Owner, 2026-09-23: "Yeah I'll go with your defense requirements for next
 * tiers."  Tiers 1 and 2 (copper, iron) ask nothing; each tier above asks
 * 5 allocated Defense points more — tier 3 needs 5, tier 4 needs 10, tier 5
 * needs 15.  Defense can never exceed character level, so 5 also means
 * "level 5 and committed to Defense": a first-session goal for a player who
 * puts their first points there, where 10 would have put the first new tier
 * past where most players stop.
 *
 * THE TIER IS READ ON ARMOUR'S OWN SCALE: round(tierMult), whole steps
 * (v2.3.1925b).  Before this, a piece minted like the drops above — no
 * `gearBase` — fell through _prog3EquipOk to the WEAPON table's fallback,
 * round((tierMult − 1) × 6) × 5, which asked 30 Defense for iron (v2.3.2124
 * exempted iron rather than fix the road) and would have asked 60 for a
 * tier-3 piece.  The base tierMult, never × quality: a rare iron torso is
 * still iron.
 *   <-> src/data/gameSystems.js armorDefReq / isArmourLadderPiece
 *       (mirror-audit sweeps both against the worker's gate). */
export const ARMOR_FREE_TIERS = 2;
export const ARMOR_DEF_REQ_PER_TIER = 5;
/* A piece on the armour ladder: body armour as the game mints it — no forge
   `gearBase` and no weapon `type`.  A weapon or a forged piece that somehow
   reaches the armour slot keeps the gate it always had. */
export function isArmourLadderPiece(item) {
  return !!item && typeof item === 'object'
    && typeof item.gearBase !== 'string' && typeof item.type !== 'string';
}
export function armorDefReq(item) {
  if (!item || typeof item !== 'object') return 0;
  const rung = ARMOR_FORGE.rung(item);
  return Math.max(0, rung - ARMOR_FREE_TIERS) * ARMOR_DEF_REQ_PER_TIER;
}

/* The gem is a plain stackable, not the elemental raw_<element> the Gem
 * Cutter consumes (GEM_RAW_MONSTER_DROP above).  Deliberately a different
 * thing: those are a crafting currency gated on the zone's element and held
 * in lifeSkills.gems, while this is an item that lands in your bag from any
 * monster anywhere.  Keeping them apart is what stops a change to one rate
 * silently retuning the amulet economy. */
export const RARE_GEM_MONSTER_DROP = 1 / 200;
export const RARE_GEM_KEY = 'rare_gem';

/* ═══ v2.3.1924b: THE IRON GREATSWORD ═══
 * Owner: "Also add iron greatsword 1 in 500 chance to drop."
 *
 * Minted in the FORGE's shape, field for field (gear.js _handleForgeWeapon):
 * `gearBase` is what the client rebuilds the display name from and what
 * weaponMaterial() turns into the blade's tint and its icon, so a dropped one
 * and a crafted one are the same object — the same principle quest weapons
 * are held to (quests.js).  Quality is still ROLLED, exactly as both the
 * forge and the ordinary weapon drop roll it, which is also what gives this
 * the pile's existing hidden-until-pickup reveal for free.
 *
 * tierMult 1.25 is iron's own BLACKSMITH_TIERS row — the same number the two
 * armour pieces above take, and the same one the forge would charge ore for.
 */
export const MONSTER_IRON_WEAPON_DROP = {
  chance: 1 / 500, type: 'greatsword', gearBase: 'iron', tierMult: 1.25,
};

/* v2.3.1209 (amulet-forge successor slice A): server-settled gem
 * EXTRACTION (amulet.js _handleAmuletForge op:'extract').  ForgePanel's
 * two Extract buttons (equipped weapon/shield/amulet + weapon stash)
 * were the last client-local gem mutations: the client stripped the
 * SERVER-held gear blob and self-credited polished gems, and the next
 * player_state echo stomped both back (broken settlement, no
 * regression -- amulet-forge.md "Residuals").  Now the worker owns it:
 * validate the blob from server state, charge coins, mint polished
 * gems, strip the blob, rebuild the display name from the tables
 * below.  Gated by a NARROW caps.gemExtract flag (NOT caps.amuletForge
 * -- an old worker advertises amuletForge but denies the unknown
 * extract op, which would break extraction against it: the caps.gems
 * lesson, TRAPS #9).
 *   GEM_EXTRACT_BASE_COST <-> src/data/items.js GEM_EXTRACT_BASE_COST
 *     (cost = ceil(base * tierMult), mirror-audit §8e)
 * The label tables mirror the client tier/weapon .label fields (used
 * only to rebuild the post-extraction display name so the echo matches
 * the client's optimistic prediction -- a compact side table rather
 * than bloating BLACKSMITH_TIERS/WOODWORKING_TIERS; §8e pins them). */
export const GEM_EXTRACT_BASE_COST = 25;
export const BLACKSMITH_TIER_LABELS = {
  wood: 'Wood', copper: 'Copper', iron: 'Iron', steel: 'Black Steel', /* v2.3.3012 */
  titanium: 'Titanium', obsidian: 'Obsidian', mythril: 'Mythril',
  diamond: 'Diamond', abyssal: 'Abyssal', dragonbone: 'Dragonbone',
  shadowsteel: 'Shadowsteel', bloodstone: 'Bloodstone', runestone: 'Runestone',
  sunstone: 'Sunstone', demonite: 'Demonite', spiritforge: 'Spiritforge',
  starforged: 'Starforged', celestial: 'Celestial', antimatter: 'Antimatter',
  worldbreaker: 'Worldbreaker',
};
import { makeArmorForge } from '../../src/data/forgeMaterials.js';
export const ARMOR_FORGE = makeArmorForge(BLACKSMITH_TIERS, BLACKSMITH_TIER_LABELS);
export const WOODWORKING_TIER_LABELS = {
  /* v2.3.1763: 'wood' -> 'pine' at tier one, and the old lvl-16 'pine' is
     'cedar'.  Key ORDER is checked against the client table by
     mirror-audit.test.mjs, so these two move together with the tiers. */
  pine: 'Pine', softwood: 'Softwood', hardwood: 'Hardwood', cedar: 'Cedar',
  maple: 'Maple', ironbark: 'Ironbark', crystalwood: 'Crystal Wood',
  elder: 'Elder Wood', spiritwood: 'Spirit Wood', dragonwood: 'Dragonwood',
  shadowthorn: 'Shadowthorn', bloodoak: 'Bloodoak', runewood: 'Runewood',
  sunbark: 'Sunbark', demonwood: 'Demonwood', ghostwood: 'Ghostwood',
  starwood: 'Starwood', worldtree: 'Worldtree', voidtimber: 'Void Timber',
  worldbreaker: 'Worldbreaker',
};
export const WEAPON_TYPE_LABELS = {
  greatsword: 'Great Sword', sword: 'Sword', bow: 'Bow', staff: 'Staff',
};

/* v2.3.1141: rarity tiers for server-minted weapon drops.  Mults only --
 * labels/colors are client presentation (RARITY_TIERS there carries
 * them).  These become the drop blob's tierMult, same slot the forge
 * mint fills from BLACKSMITH_TIERS.
 *   RARITY_TIERS <-> src/data/gameSystems.js RARITY_TIERS (mult values) */
export const RARITY_TIERS = {
  common:    { mult: 1.00 },
  elemental: { mult: 1.50 },
  fusion:    { mult: 2.25 },
  shift:     { mult: 3.00 },
};

/* ═══ v2.3.1704: THE DEMO'S FREE BLOCK ═══
 * Owner: "make it so holding shield doesn't drain energy.  I need to figure
 * out what to do with that.  For the demo I want you to be able to block as
 * much as you want."
 *
 * A DELIBERATE, TEMPORARY suspension of a balance rule — so it is one named
 * flag rather than deleted code.  Every cost site keeps its full pricing
 * maths (15 per blocked hit, 5 per held tick, both x Bulwark efficiency with
 * the anti-turtle Math.max(1, …) floor); the flag only decides whether the
 * number is charged.  Flip it back to true and the old economy returns
 * exactly as it was, floor and all.
 *
 * Its twin is BLOCK_COSTS_STAMINA in src/ui/BroTown.jsx.  Flip BOTH together:
 * the worker is the authoritative owner of stamina, so with only the client
 * half off the bar still drains (measured 100 -> 78 over 2.4s).
 *
 * IT LIVES HERE, NOT IN index.js, AND THAT IS LOAD-BEARING.  index.js is the
 * Worker ENTRY (wrangler.toml `main`), and workerd type-checks every named
 * export of the entry module: a Durable Object class or an ExportedHandler is
 * fine, a bare boolean is not.  Exporting it there made the runtime refuse to
 * boot outright — "Incorrect type for map entry 'BLOCK_COSTS_STAMINA': the
 * provided value is not of type 'function or ExportedHandler'" — which would
 * have taken the worker down on merge.  Every server unit suite stayed green
 * through it, because they import the module in plain Node, which does not
 * care; only starting a REAL worker catches it, which is what the headless
 * harness does.  (The existing Set exports next to it survive because workerd
 * only rejects the primitives.)  Keep new server constants in this file. */
/* v2.3.1731: BACK ON.  It was suspended at v2.3.1704 for the demo, with the
   note that the owner "still has to decide what stamina is FOR — this is a
   suspension, not a verdict."  It is decided: stamina is the defensive
   resource, spent by absorbing hits and refunded by parrying them, and a
   free infinite block would have made v2.3.1730's wind-ups pointless.
   The cost is per BLOCKED HIT (10, at the melee site), never a hold tax —
   see the note there for why. */
export const BLOCK_COSTS_STAMINA = true;

/* v2.3.1731: stamina spent per BLOCKED HIT absorbed (was an inline 15 at the
   melee site).  Named so the cost has ONE home: a test that re-types the
   number stops testing anything the moment the number moves, which is how
   the maxHp assertions rotted at v2.3.1727. */
export const BLOCK_STAMINA_COST = 10;

/* v2.3.1705: mirrors BLOCK_ARC_HALF in src/data/gameSystems.js — the half-angle
   of the shield's protected wedge, and the same number effectsRenderer draws
   the shield cone at.  Owner: "yes blocking should be directional."  ±60° is
   deliberately forgiving: it ships the same day as blocking becoming free, and
   a narrow arc would turn "hold shield" into a precision minigame on a phone
   thumbstick.  Tighten later with playtest evidence, in all three places. */
export const BLOCK_ARC_HALF = Math.PI / 3;

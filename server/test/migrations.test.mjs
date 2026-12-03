/* Save-format migration registry test (v2.3.1152; spec
 * docs/specs/migrations.md).  Put-counting mock storage proves the
 * core economy of the rail: a legacy blob converges in exactly ONE
 * re-put, a current blob costs ZERO writes, and the version stamp
 * survives the real _saveRpg fixed-field rewrite (the rule-1
 * exception).  Also covers fail-open ordering, the join bootstrap's
 * boundary heal, and the admin-restore re-migration path. */
import { GameRoom } from '../src/index.js';
import { RPG_SCHEMA_VERSION, MIGRATIONS, runRpgMigrations, healLifeSkills, computeCanonicalPools, ECON, econBlank, econClean } from '../src/migrations.js';
import { readFileSync } from 'node:fs';
import { t2PointValue, t2BenchLevel } from '../src/data.js'; /* v2.3.1451: v9 bench-locked replay assertions */
/* v2.3.6981: the old points' migrations (v14, v17, v18) are read as they
   left a record, before v23 deals every point again by the six-points rule
   (its own block below): run the list up to v22 only. */
function runTo22(blob) {
  const at = MIGRATIONS.findIndex((m) => m.v > 22);
  const later = at < 0 ? [] : MIGRATIONS.splice(at);
  try { return runRpgMigrations(blob); } finally { MIGRATIONS.push(...later); }
}

function makeState() {
  const store = new Map();
  const counts = { rpgPuts: 0 };
  return {
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => { if (k.startsWith('rpg:')) counts.rpgPuts++; store.set(k, v); },
      list: async (opts) => {
        const out = new Map();
        for (const [k, v] of store) if (!opts?.prefix || k.startsWith(opts.prefix)) out.set(k, v);
        return out;
      },
      delete: async (k) => { store.delete(k); },
    },
    getWebSockets: () => [],
    acceptWebSocket: () => {},
    _store: store,
    _counts: counts,
  };
}
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };
function fakeWs(label) {
  return { label, sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} };
}

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

const state = makeState();
const room = new GameRoom(state, mockEnv);
async function join(ws, id, data) {
  room.sessions.set(ws, { id: null, name: 'T', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
  // Pre-settle the daily reward so credits don't shift blob contents
  // mid-assert (the suite convention since v2.3.1149).
  await room.state.storage.put('cadence:login:' + id, { period: room._cadencePeriodDaily(), streak: 1, ts: Date.now() });
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'T-' + id, phrase: 'p-' + id, data: { x: -100000, y: -100000, z: 'town', ...(data || {}) } }));
}

// A realistic pre-registry blob: pre-v2.3.769 corrupted lifeSkills
// (array spread into an object + activePet {}), pre-v2.3.249 leather
// armor, and no _v stamp.
const legacyBlob = () => ({
  coins: 120, level: 5, xp: 40,
  inventory: { 'slime-remnants': 3 },
  lifeSkills: { fishing: { level: 4, xp: 10 }, pets: { 0: { name: 'Slimey' }, 1: { name: 'Rocky' } }, activePet: {} },
  armor: { name: 'Leather Armor', def: 5 },
  hp: 80, maxHp: 100,
});

// ── 1. pure registry: legacy blob heals + stamps in one pass ──
{
  const b = legacyBlob();
  const r = runRpgMigrations(b);
  check('legacy blob: migrations ran and stamped to current', r.changed === true && r.failed === null && b._v === RPG_SCHEMA_VERSION, r);
  check('v1 healed lifeSkills (pets object -> array, activePet {} -> null)', Array.isArray(b.lifeSkills.pets) && b.lifeSkills.pets.length === 2 && b.lifeSkills.activePet === null, b.lifeSkills);
  check('v2 stripped leather armor', b.armor === null);
  const r2 = runRpgMigrations(b);
  check('idempotent: second pass is a zero-change no-op', r2.changed === false && b._v === RPG_SCHEMA_VERSION, r2);
}

// ── 2. fail-open ordering: a throwing migration stops the stamp ──
{
  MIGRATIONS.push({ v: RPG_SCHEMA_VERSION + 1, name: 'boom', run() { throw new Error('boom'); } });
  const b = legacyBlob();
  const r = runRpgMigrations(b);
  check('failure stops AT the failing migration (earlier ones completed + stamped)',
    r.failed === 'boom' && b._v === RPG_SCHEMA_VERSION && b.armor === null && r.changed === true, { r, _v: b._v });
  // "Fix the bug" -- replace the throwing entry, the blob retries from
  // where it stopped and completes.
  MIGRATIONS[MIGRATIONS.length - 1] = { v: RPG_SCHEMA_VERSION + 1, name: 'fixed', run(blob) { blob._testMark = true; return true; } };
  const r3 = runRpgMigrations(b);
  check('retry after fix resumes past the old failure point', r3.failed === null && b._v === RPG_SCHEMA_VERSION + 1 && b._testMark === true, r3);
  MIGRATIONS.pop();
}

// ── 3. _loadRpg economics: one re-put for legacy, zero for current ──
{
  await state.storage.put('rpg:bp_mig_a', legacyBlob());
  state._counts.rpgPuts = 0;
  const loaded = await room._loadRpg('bp_mig_a');
  check('_loadRpg migrates a legacy blob with exactly ONE re-put', state._counts.rpgPuts === 1 && loaded._v === RPG_SCHEMA_VERSION && loaded.armor === null, { puts: state._counts.rpgPuts, _v: loaded._v });
  state._counts.rpgPuts = 0;
  const again = await room._loadRpg('bp_mig_a');
  check('_loadRpg on a current blob costs ZERO writes', state._counts.rpgPuts === 0 && again._v === RPG_SCHEMA_VERSION, state._counts.rpgPuts);
}

// ── 4. the stamp survives the real _saveRpg fixed-field rewrite ──
{
  const ws = fakeWs('a');
  await join(ws, 'bp_mig_a');
  const ps = room.playerState['bp_mig_a'];
  check('join loaded the migrated blob (leather gone, pets an array)', ps.armor === null && Array.isArray(ps.lifeSkills.pets), { armor: ps.armor, pets: ps.lifeSkills.pets });
  ps.coins = 777;
  await room._saveRpg('bp_mig_a', ps);
  const saved = state._store.get('rpg:bp_mig_a');
  check('_saveRpg stamps _v = RPG_SCHEMA_VERSION (rule-1 exception; the constant, not ps._v)', saved._v === RPG_SCHEMA_VERSION && saved.coins === 777, { _v: saved._v });
  state._counts.rpgPuts = 0;
  await room._loadRpg('bp_mig_a');
  check('a blob written by current code never re-migrates', state._counts.rpgPuts === 0);
}

// ── 5. bootstrap boundary heal: a pre-fix CLIENT payload can't
// re-corrupt a fresh blob past migration v1 ──
{
  const ws = fakeWs('b');
  await join(ws, 'bp_mig_b', {
    rpgLifeSkills: { fishing: { level: 2, xp: 5 }, pets: { 0: { name: 'Recorrupt' } }, activePet: {} },
    rpgCoins: 50,
  });
  const ps = room.playerState['bp_mig_b'];
  /* v2.3.3138: stronger than healed -- a first join takes nothing from the
     payload (join.js), so the corruption never reaches the fresh blob: no
     pets (and since v2.3.3120 not even the empty list or an active pet --
     trapping.js trapBootstrapGuard; the pets record, petbook.js, is the only
     list), the client's own new character: fishing at its default 1, not the
     payload's 2. */
  check('a first join\'s corrupted payload never reaches the fresh blob',
    !(ps.lifeSkills.pets && !Array.isArray(ps.lifeSkills.pets)) && !((ps.lifeSkills.pets || []).length)
      && ps.lifeSkills.activePet == null && ps.lifeSkills.fishing && ps.lifeSkills.fishing.level === 1,
    ps.lifeSkills);
  await room._saveRpg('bp_mig_b', ps);
  const saved = state._store.get('rpg:bp_mig_b');
  check('the saved fresh blob is clean AND stamped (never needs migration v1)',
    !(saved.lifeSkills.pets && !Array.isArray(saved.lifeSkills.pets)) && saved._v === RPG_SCHEMA_VERSION, { _v: saved._v });
}

// ── 6. admin-restore path: an unversioned snapshot re-migrates on
// its next load (restore writes the raw snapshot; _loadRpg heals) ──
{
  // Simulate POST /restore of a snapshot taken before the registry
  // existed: raw put of an unversioned legacy blob (exactly what the
  // restore route does -- it writes the snapshot verbatim).
  await state.storage.put('rpg:bp_mig_a', legacyBlob());
  state._counts.rpgPuts = 0;
  const restored = await room._loadRpg('bp_mig_a');
  check('restored unversioned snapshot re-migrates (one re-put, healed, stamped)',
    state._counts.rpgPuts === 1 && restored._v === RPG_SCHEMA_VERSION && restored.armor === null && Array.isArray(restored.lifeSkills.pets),
    { puts: state._counts.rpgPuts, _v: restored._v });
}

// ── 7. healLifeSkills stays a safe no-op on clean/absent shapes ──
{
  check('healLifeSkills: clean blob untouched', healLifeSkills({ lifeSkills: { pets: [{ name: 'ok' }], activePet: { name: 'ok' } } }) === false);
  check('healLifeSkills: missing lifeSkills is a no-op', healLifeSkills({}) === false && healLifeSkills(null) === false);
}

// ── 8. v3 refund-damage-channels (v2.3.1153 reprice; owner decision:
// refund, not silent reprice) — spent edge/drawPower/spellPower points
// move to weaponUnspent so players re-choose at the new price ──
{
  const b = legacyBlob();
  b.weaponSpecs = { sword: { edge: 60, precision: 10 }, bow: { drawPower: 99 }, staff: { spellPower: 0, overload: 5 } };
  b.weaponSkills = { sword: { level: 75, xp: 0 }, bow: { level: 99, xp: 0 }, staff: { level: 5, xp: 0 } };
  b.weaponUnspent = { sword: 5 };
  const r = runRpgMigrations(b);
  // Full chain: v3 refunds the damage channels (edge 60, drawPower 99),
  // v6 (uniform-t2-caps) refunds the repriced crit channels (precision,
  // overload), then v7 (uniform-t2-pools) RECOMPUTES every pool to the
  // canonical earned-minus-spent at the doubled rate: sword = min(200,
  // 2x75) - 0 = 150; bow = 198; staff = 10.
  check('v3+v6+v7: repriced channels zeroed, pools recomputed to 2x-level canonical',
    r.failed === null && b.weaponSpecs.sword.edge === 0 && b.weaponSpecs.bow.drawPower === 0
    && b.weaponSpecs.sword.precision === 0 && b.weaponSpecs.staff.overload === 0
    && b.weaponUnspent.sword === 150 && b.weaponUnspent.bow === 198 && b.weaponUnspent.staff === 10,
    { specs: b.weaponSpecs, unspent: b.weaponUnspent });
  check('chain leaves zeroed channels untouched',
    b.weaponSpecs.staff.spellPower === 0, b.weaponSpecs);
  const r2 = runRpgMigrations(b);
  check('v3+v6+v7 idempotent: re-run changes nothing', r2.changed === false && b.weaponUnspent.sword === 150, r2);
  // A corrupt blob (specs without any recorded skill levels) can't mint
  // points: v3/v6 zero the forged channels, v7's canonical recompute
  // leaves the pools at earned = 0.
  const c = { weaponSpecs: { sword: { edge: 5000 } } };
  runRpgMigrations(c);
  check('forged specs without skill levels net ZERO points after the chain',
    c.weaponUnspent.sword === 0 && c.weaponSpecs.sword.edge === 0, c);
}

// ── 9. v4 backfill-grid-points: retroactive HP/Endurance grid pools
// (v2.3.1154) — 1 point per stat level, minus already-spent ──
{
  const b = legacyBlob();
  b.vitality = 25; b.endurance = 12;
  b.hpSpec = { vigor: 5 };   // a half-migrated blob may already show spends
  const r = runRpgMigrations(b);
  // Chain-final: v6 doubles vigor 5 -> 10, v7 recomputes the pools at
  // the doubled earn rate — hp = min(200, 2x25) - 10 = 40; en = 24.
  check('v4+v6+v7 backfill pools to the 2x-stat canonical minus doubled spends',
    r.failed === null && b.hpSpec.vigor === 10 && b.hpUnspent === 40 && b.enduranceUnspent === 24,
    { vigor: b.hpSpec.vigor, hp: b.hpUnspent, en: b.enduranceUnspent });
  const r2 = runRpgMigrations(b);
  check('v4+v6+v7 idempotent: re-run changes nothing', r2.changed === false && b.hpUnspent === 40, r2);
}

// ── 10. v5 strip-retired-t2 + the coordinated writer deletions
// (v2.3.1155) — the whole point of shipping the migrations.md edit
// list together: NOTHING can re-inject the five retired stats ──
{
  const b = legacyBlob();
  b.ferocity = 12; b.elementalMastery = 4; b.fortification = 9; b.restoration = 3; b.influence = 50;
  const r = runRpgMigrations(b);
  check('v5 strips the five retired fields from stored blobs',
    r.failed === null && !('ferocity' in b) && !('elementalMastery' in b) && !('fortification' in b)
    && !('restoration' in b) && !('influence' in b), Object.keys(b).filter((k) => /fero|elem|fort|resto|influ/.test(k)));
  const r2 = runRpgMigrations(b);
  check('v5 idempotent', r2.changed === false, r2);

  // A spoofed join payload can no longer re-inject (the RAW_STATS
  // fallback is T1-only) — the exact hole migrations.md warned about.
  const wsT = fakeWs('t2r');
  await join(wsT, 'bp_mig_t2', { rpgFerocity: 999, rpgInfluence: 50, rpgVitality: 5 });
  const psT = room.playerState['bp_mig_t2'];
  /* v2.3.3138: and nor does T1 any more -- a first join takes no stat from
     the payload (join.js), so the claimed vitality 5 is 0 too. */
  check('join payload no longer re-injects retired stats (nor, on a first join, T1)',
    psT.ferocity === undefined && psT.influence === undefined && psT.vitality === 0,
    { f: psT.ferocity, i: psT.influence, v: psT.vitality });
  await room._saveRpg('bp_mig_t2', psT);
  const savedT = state._store.get('rpg:bp_mig_t2');
  check('_saveRpg fixed field list no longer carries the retired stats',
    !('ferocity' in savedT) && !('influence' in savedT) && !('restoration' in savedT),
    Object.keys(savedT).filter((k) => /fero|influ|resto/.test(k)));
}

// ── 11. v6 uniform-t2-caps (v2.3.1156): 50-cap grid points DOUBLE
// (power-neutral — coefficients halved) and repriced weapon channels
// refund; the atomic-put registry makes a re-run unreachable, and the
// _v stamp proves it here ──
{
  const b = legacyBlob();
  b.defenseSpec = { bulwark: 30, ironskin: 50 };
  b.defenseSkill = { level: 90, xp: 0 };
  b.hpSpec = { vigor: 25 };
  b.enduranceSpec = { evasion: 50, swiftness: 10 };
  b.weaponSpecs = { sword: { tempo: 40, executioner: 20 }, bow: { piercing: 75 } };
  b.weaponSkills = { sword: { level: 30, xp: 0 }, bow: { level: 40, xp: 0 } };
  const r = runRpgMigrations(b);
  check('v6 doubles formerly-50-cap grid points (clamped to the new 100)',
    r.failed === null && b.defenseSpec.bulwark === 60 && b.defenseSpec.ironskin === 100
    && b.hpSpec.vigor === 50 && b.enduranceSpec.evasion === 100 && b.enduranceSpec.swiftness === 20,
    { def: b.defenseSpec, hp: b.hpSpec, en: b.enduranceSpec });
  // v6 refunds tempo/piercing; v7 then recomputes canonically:
  // sword = min(200, 2x30) - 20 (executioner kept) = 40;
  // bow = min(200, 2x40) - 0 = 80; defense = min(200, 2x90) - doubled
  // spend (60 + 100) = 20.
  check('v6 refunds repriced weapon channels, v7 recomputes pools (executioner kept)',
    b.weaponSpecs.sword.tempo === 0 && b.weaponSpecs.bow.piercing === 0
    && b.weaponUnspent.sword === 40 && b.weaponUnspent.bow === 80
    && b.defenseUnspent === 20
    && b.weaponSpecs.sword.executioner === 20,
    { specs: b.weaponSpecs, unspent: b.weaponUnspent, def: b.defenseUnspent });
  check('v6 stamped: a migrated blob never re-doubles', b._v === RPG_SCHEMA_VERSION
    && runRpgMigrations(b).changed === false && b.defenseSpec.bulwark === 60, b._v);
  // Power-neutrality proof: doubled points × halved coefficient = the
  // exact pre-migration multiplier (ironskin 50 pts × 0.5%/pt == 100 pts
  // × 0.25%/pt == −25%).
  check('v6 is power-neutral (ironskin -25% before == after)',
    Math.abs((1 - Math.min(0.25, b.defenseSpec.ironskin * 0.0025)) - 0.75) < 1e-9, b.defenseSpec.ironskin);
  const empty = { _v: 5 };
  const rEmpty = runRpgMigrations(empty);
  check('v6 creates no specs on an empty blob; v7 zero-initializes the pools',
    rEmpty.failed === null && !('defenseSpec' in empty) && empty.weaponUnspent.sword === 0
    && empty.defenseUnspent === 0 && empty.hpUnspent === 0 && empty._v === RPG_SCHEMA_VERSION, empty);
}

// ── 12. v8 level-is-build (v2.3.1342): combat level = total T2 points
// PLACED (cap 1000), recomputed on the stored blob; plus the laststand
// canonical-pool regression (laststand was missing from the HP spent
// list since v2.3.1160 — spends there were refunded as free points) ──
{
  // _v: 7 isolates v8 — a legacy blob would first flow through v3
  // (edge refund) and v6 (grid-point doubling), which is covered above.
  const b = {
    _v: 7,
    level: 300, // stale stat-sum snapshot — must be recomputed
    vitality: 30,
    weaponSpecs: { sword: { edge: 40, tempo: 10 } },
    defenseSpec: { ironskin: 20 },
    hpSpec: { vigor: 10, laststand: 15 },
    enduranceSpec: { swiftness: 5 },
  };
  const r = runRpgMigrations(b);
  check('v8 recomputes level = 1 + placed points (1 + 40+10+20+10+15+5 = 101)',
    r.failed === null && b.level === 101, { level: b.level, failed: r.failed });
  check('v8 idempotent', runRpgMigrations(b).changed === false && b.level === 101, b.level);
  // The laststand canonical-pool regression (shared live path): before
  // the v2.3.1342 fix the 15 laststand points were NOT counted as
  // spent, so the pool refunded them (60 - 10 = 50 free points).
  computeCanonicalPools(b);
  check('laststand pool fix: laststand spend COUNTS as spent (hpUnspent = min(200,2x30) - 25 = 35)',
    b.hpUnspent === 35, b.hpUnspent);
  // Over-ceiling forgery clamps at 1000; empty blob floors at level 1.
  const big = { _v: 7, weaponSpecs: { sword: { edge: 999999 } } };
  runRpgMigrations(big);
  check('v8 per-channel clamp holds a forged blob to 100 placed (level 101)', big.level === 101, big.level);
  const empty = { _v: 7 };
  runRpgMigrations(empty);
  check('v8 empty blob starts at level 1 (0 placed)', empty.level === 1, empty.level);
}

// ── 13. v9 bench-locked-t2 (v2.3.1451): replay existing spent points
// at benchmark into blob.t2Flat — absent-only fill (the v4 pattern),
// deterministic midpoint stratification, exact when one channel holds
// every point. ──
{
  const b = {
    _v: 8,
    weaponSpecs: { sword: { edge: 100 } },
  };
  const r = runRpgMigrations(b);
  // Exactness: 100 points in ONE channel replay at global positions
  // 1..100 — sum of t2PointValue at each position's benchmark.
  let exact = 0;
  for (let pos = 1; pos <= 100; pos++) exact += t2PointValue('damage', t2BenchLevel(pos));
  check('v9 fills t2Flat via replay (all-in-one-channel is position-exact)',
    r.failed === null && b.t2Flat && b.t2Flat.sword.edge === exact, { got: b.t2Flat && b.t2Flat.sword.edge, exact });
  check('v9 stamps the schema version', b._v === RPG_SCHEMA_VERSION, b._v);
  // Idempotency: re-run is a no-op, and a LIVE accumulator (different
  // from the replay estimate) is never overwritten.
  b.t2Flat.sword.edge = 999999;
  const r2 = runRpgMigrations({ ...b, _v: 8 });
  check('v9 never re-replays a blob that already carries t2Flat',
    runRpgMigrations(b).changed === false && b.t2Flat.sword.edge === 999999, { r2: r2.changed, edge: b.t2Flat.sword.edge });
  // Fairness: two equal-sized channels with the SAME pricing (ironskin
  // and recovery are both 5% of benchmark dmg) replay to equal value —
  // the uniform-interleave assumption favors neither.
  const twin = { _v: 8, defenseSpec: { ironskin: 50 }, hpSpec: { recovery: 50 } };
  runRpgMigrations(twin);
  check('v9 equal channels with equal pricing replay to equal value',
    twin.t2Flat.defense.ironskin > 0 && twin.t2Flat.defense.ironskin === twin.t2Flat.hp.recovery, twin.t2Flat);
  // Mechanical channels bank nothing but still occupy level positions:
  // an edge point bought "after" 100 tempo points prices at a higher
  // benchmark than one bought alone.
  const withMech = { _v: 8, weaponSpecs: { sword: { edge: 1, tempo: 100 } } };
  const alone = { _v: 8, weaponSpecs: { sword: { edge: 1 } } };
  runRpgMigrations(withMech); runRpgMigrations(alone);
  check('v9 mechanical points raise the replay positions of flat points',
    withMech.t2Flat.sword.edge >= alone.t2Flat.sword.edge
    && Object.values(withMech.t2Flat.sword).length === 2,
    { withMech: withMech.t2Flat.sword.edge, alone: alone.t2Flat.sword.edge });
  // Empty blob → zeroed shape, still stamped.
  const empty9 = { _v: 8 };
  runRpgMigrations(empty9);
  check('v9 empty blob gets the zeroed accumulator shape',
    empty9.t2Flat && empty9.t2Flat.sword.edge === 0 && empty9.t2Flat.endurance.stamina === 0, empty9.t2Flat);
}

/* ── v12: the starter weapons are named for their metal (v2.3.1772) ── */
{
  const b = {
    _v: 11,
    weapon: { name: "Bro's Sword", type: 'greatsword', gearBase: 'copper' },
    rangedWeapon: { name: "Bro's Bow", type: 'bow', gearBase: 'ww_pine' },
    weaponStash: [
      { name: "Bro's Staff", type: 'staff', gearBase: 'ww_pine' },
      { name: 'Iron Longsword', type: 'sword', gearBase: 'iron' },
    ],
  };
  const r = runRpgMigrations(b);
  check('v12 renames the equipped sword and bow',
    r.failed === null && b.weapon.name === 'Copper Great Sword' && b.rangedWeapon.name === 'Pine Bow',
    { w: b.weapon.name, r: b.rangedWeapon.name });
  check('v12 renames a STASHED starter weapon too (one bag, one story)',
    b.weaponStash[0].name === 'Pine Staff', b.weaponStash[0].name);
  check('v12 leaves every other weapon alone',
    b.weaponStash[1].name === 'Iron Longsword', b.weaponStash[1].name);
  check('v12 stamps the schema version', b._v === RPG_SCHEMA_VERSION, b._v);
  check('v12 is idempotent', runRpgMigrations(b).changed === false, b);
  /* The type guard: a record carrying the old name on the WRONG type is not
     one of the three starter weapons and must not be relabelled. */
  const impostor = { _v: 11, weapon: { name: "Bro's Sword", type: 'dagger' } };
  runRpgMigrations(impostor);
  check('v12 checks the TYPE, not just the name',
    impostor.weapon.name === "Bro's Sword", impostor.weapon.name);
  /* Partial-tolerance: every field may be missing. */
  const bare = { _v: 11 };
  check('v12 survives a blob with no weapons at all',
    runRpgMigrations(bare).failed === null && bare._v === RPG_SCHEMA_VERSION, bare);
}

/* ── v13: the starter shield is a Pine Shield (v2.3.1774) ── */
{
  const b = { _v: 12, shield: { name: "Bro's Shield", gearBase: 'wood', tierMult: 1 } };
  const r = runRpgMigrations(b);
  check('v13 renames the starter shield', r.failed === null && b.shield.name === 'Pine Shield', b.shield);
  check('v13 leaves the tier base alone (the client reads it for the stats)',
    b.shield.gearBase === 'wood', b.shield);
  check('v13 is idempotent', runRpgMigrations(b).changed === false, b);
  const other = { _v: 12, shield: { name: 'Iron Kite Shield', gearBase: 'iron' } };
  runRpgMigrations(other);
  check('v13 leaves every other shield alone', other.shield.name === 'Iron Kite Shield', other.shield);
  const bare = { _v: 12 };
  check('v13 survives a blob with no shield',
    runRpgMigrations(bare).failed === null && bare._v === RPG_SCHEMA_VERSION, bare);
}

/* ── v14: three points per level, back-paid (v2.3.2199) ── */
{
  const { PROG3 } = await import('../src/prog3.js');
  /* A stored v13 blob (already prog3-shaped): +2 per earned level-up,
     stamped per lane; defense carry untouched by construction (it lives
     in pool with no lane and the grant only ADDS). */
  const b = {
    _v: 13,
    prog3: {
      olr: 1,   /* v2.3.3538: so v18's re-deal leaves v14's back-pay to be read (the v18 block has the re-deal) */
      sk: { sword: { level: 5, xp: 0 }, bow: { level: 2, xp: 0 }, staff: { level: 1, xp: 0 } },
      alloc: { def: 0, hp: 0, dodge: 0, stam: 0 },
      atk: {},
      pool: 6, poolBy: { sword: 4, bow: 1, staff: 0 }, ms: 5,
    },
  };
  const r = runTo22(b);
  check('v14 back-pays 2 × Σ(level−1)', r.failed === null && b.prog3.pool === 6 + 2 * (4 + 1 + 0), b.prog3.pool);
  check('v14 channels the back-pay per lane',
    b.prog3.poolBy.sword === 4 + 8 && b.prog3.poolBy.bow === 1 + 2 && b.prog3.poolBy.staff === 0, b.prog3.poolBy);
  check('v14 is idempotent (the ppl stamp)', runTo22(b).changed === false
    && b.prog3.ppl === PROG3.POINTS_PER_LEVEL, b.prog3);
  /* A v10-ERA blob (pre-prog3, legacy fields only) runs v10→v14 in one
     pass: prog3FromLegacy already mints at the new rate AND stamps ppl,
     so v14 must find nothing left to grant — the double-pay trap. */
  const era = { _v: 9, weaponSkills: { sword: { level: 6, xp: 0 } }, defenseSkill: { level: 4 } };
  const r2 = runTo22(era);
  check('a v10-era blob lands at the new rate in one pass (6×3 + 4 carry, no double grant)',
    r2.failed === null && era.prog3.pool === 6 * PROG3.POINTS_PER_LEVEL + 4
      && era.prog3.poolBy.sword === 6 * PROG3.POINTS_PER_LEVEL,
    { pool: era.prog3.pool, poolBy: era.prog3.poolBy });
  const bare = { _v: 13 };
  check('v14 survives a blob with no prog3 at all',
    runRpgMigrations(bare).failed === null && bare._v === RPG_SCHEMA_VERSION, bare);
}

/* ── v17: crit + critDmg fold into LUCK (refunded per lane); shared points
   back-paid (v2.3.2592) ── */
{
  const { PROG3 } = await import('../src/prog3.js');
  const b = {
    _v: 16,
    prog3: {
      olr: 1,   /* v2.3.3538: so v18's re-deal leaves v17's fold and grant to be read */
      sk: { sword: { level: 5, xp: 0 }, bow: { level: 2, xp: 0 }, staff: { level: 1, xp: 0 } },
      alloc: { def: 1, hp: 0, dodge: 0, stam: 0, eres: 0, mana: 0 },
      atk: { sword: { crit: 7, critDmg: 4, aspd: 1, dmg: 2, elem: 0 }, bow: { crit: 2, critDmg: 0, aspd: 0, dmg: 0, elem: 0 }, staff: {} },
      pool: 6, poolBy: { sword: 4, bow: 1, staff: 0 }, ms: 5, ppl: 3,
    },
  };
  const r = runTo22(b);
  check('v17 refunds the crit pair into the lane that held it (pool AND poolBy)',
    r.failed === null && b.prog3.pool === 6 + 11 + 2 && b.prog3.poolBy.sword === 4 + 11 && b.prog3.poolBy.bow === 1 + 2,
    { pool: b.prog3.pool, poolBy: b.prog3.poolBy });
  check('v17 deletes the retired keys and keeps the rest',
    !('crit' in b.prog3.atk.sword) && !('critDmg' in b.prog3.atk.bow) && b.prog3.atk.sword.aspd === 1 && b.prog3.atk.sword.dmg === 2,
    b.prog3.atk);
  check('v17 back-pays SHARED_POINTS_PER_LEVEL × Σ(level−1), stamped in spl',
    b.prog3.shared === PROG3.SHARED_POINTS_PER_LEVEL * (4 + 1 + 0) && b.prog3.spl === PROG3.SHARED_POINTS_PER_LEVEL,
    { shared: b.prog3.shared, spl: b.prog3.spl });
  check('v17 leaves placed body points where they are', b.prog3.alloc.def === 1, b.prog3.alloc);
  check('v17 is idempotent (the spl stamp, and no keys left to fold)',
    runTo22(b).changed === false && b.prog3.pool === 19, b.prog3);
  const era = { _v: 9, weaponSkills: { sword: { level: 6, xp: 0 } }, defenseSkill: { level: 4 } };
  runTo22(era);
  check('a v10-era blob lands at the shared rate in one pass (no double grant)',
    era.prog3.shared === 6 * PROG3.SHARED_POINTS_PER_LEVEL && era.prog3.spl === PROG3.SHARED_POINTS_PER_LEVEL,
    { shared: era.prog3.shared });
  const bare = { _v: 16 };
  check('v17 survives a blob with no prog3 at all',
    runRpgMigrations(bare).failed === null && bare._v === RPG_SCHEMA_VERSION, bare);
}

/* ── v18: ONE LEVEL -- every character's points dealt again once
   (v2.3.3538, prog3.js prog3Redeal) ── */
{
  const { PROG3 } = await import('../src/prog3.js');
  /* A character who trained all three: the old rule minted 3 shared points a
     SKILL level (3 x (9+4+2) = 45), with body and lane points placed. */
  const b = {
    _v: 17,
    coins: 77,
    prog3: {
      sk: { sword: { level: 10, xp: 50 }, bow: { level: 5, xp: 7 }, staff: { level: 3, xp: 0 } },
      alloc: { def: 9, hp: 6, dodge: 2, stam: 0, eres: 0, mana: 0, move: 1 },
      atk: { sword: { range: 1, luck: 3, aspd: 2, dmg: 9, elem: 0, special: 2 }, bow: { range: 0, luck: 4, aspd: 0, dmg: 4, elem: 0, special: 0 }, staff: {} },
      pool: 3, poolBy: { sword: 0, bow: 0, staff: 3 }, shared: 27, ms: 0, ppl: 3, spl: 3,
    },
  };
  const r = runTo22(b);
  check('v18 runs clean to v22 (v23, the six-points re-deal, has its own block)', r.failed === null && b._v === 22 && RPG_SCHEMA_VERSION >= 18, { r, v: b._v });
  check('v18 hands every placed point back',
    Object.values(b.prog3.alloc).every((v) => v === 0)
      && PROG3.SKILLS.every((c) => Object.values(b.prog3.atk[c]).every((v) => v === 0)),
    { alloc: b.prog3.alloc, atk: b.prog3.atk });
  check('v18: each lane pool is 3 a level of its own skill past 1 (27 / 12 / 6), pool their sum',
    b.prog3.poolBy.sword === 27 && b.prog3.poolBy.bow === 12 && b.prog3.poolBy.staff === 6 && b.prog3.pool === 45,
    { pool: b.prog3.pool, poolBy: b.prog3.poolBy });
  check('v18: the shared pool is 3 a CHARACTER level past 1 -- the highest skill, 10: 27',
    b.prog3.shared === PROG3.SHARED_POINTS_PER_LEVEL * (10 - 1), b.prog3.shared);
  check('v18 keeps the skills, their XP and everything else',
    b.prog3.sk.sword.level === 10 && b.prog3.sk.sword.xp === 50 && b.prog3.sk.bow.level === 5 && b.prog3.sk.bow.xp === 7
      && b.prog3.sk.staff.level === 3 && b.coins === 77, { sk: b.prog3.sk, coins: b.coins });
  check('v18 stamps the deal (olr) and is idempotent: a second pass changes nothing',
    b.prog3.olr === 1 && runTo22(b).changed === false && b.prog3.pool === 45, b.prog3);
  /* a character spent after the deal is never dealt again */
  b.prog3.alloc.def = 5; b.prog3.shared -= 5;
  runTo22(b);
  check('v18: points spent after the deal stay spent', b.prog3.alloc.def === 5 && b.prog3.shared === 22, b.prog3);
  const fresh = { _v: 17, prog3: { sk: { sword: { level: 1, xp: 0 }, bow: { level: 1, xp: 0 }, staff: { level: 1, xp: 0 } }, alloc: {}, atk: {}, pool: 0, poolBy: {}, shared: 0, ppl: 3, spl: 3 } };
  runTo22(fresh);
  check('v18 on a new character: nothing to deal (all pools 0)',
    fresh.prog3.pool === 0 && fresh.prog3.shared === 0 && fresh.prog3.olr === 1, fresh.prog3);
  const bare = { _v: 17 };
  check('v18 survives a blob with no prog3 at all',
    runRpgMigrations(bare).failed === null && bare._v === RPG_SCHEMA_VERSION, bare);
}

/* ── v23: SIX POINTS A LEVEL -- every character's points dealt again once
   (v2.3.6981, card PTS PR 2, prog3.js prog3SixRedeal) ── */
{
  const { PROG3 } = await import('../src/prog3.js');
  /* the v18 block's character, as v22 left it, with points placed since */
  const b = {
    _v: 22,
    coins: 77,
    prog3: {
      sk: { sword: { level: 10, xp: 50 }, bow: { level: 5, xp: 7 }, staff: { level: 3, xp: 0 } },
      alloc: { def: 9, hp: 6, dodge: 2, stam: 0, eres: 0, mana: 0, move: 1 },
      atk: { sword: { range: 1, luck: 3, aspd: 2, dmg: 9, elem: 0, special: 2 }, bow: { range: 0, luck: 4, aspd: 0, dmg: 4, elem: 0, special: 0 }, staff: { range: 0, luck: 0, aspd: 0, dmg: 0, elem: 0, special: 0 } },
      pool: 3, poolBy: { sword: 0, bow: 0, staff: 3 }, shared: 0, ms: 0, ppl: 3, spl: 3, olr: 1,
    },
  };
  const r = runRpgMigrations(b);
  check('v23 is the schema, named six-points-redeal', RPG_SCHEMA_VERSION >= 23 && MIGRATIONS.some((m) => m.v === 23 && m.name === 'six-points-redeal'));
  check('v23 runs clean to the current version', r.failed === null && r.changed && b._v === RPG_SCHEMA_VERSION, { r, v: b._v });
  check('v23 hands every placed point back',
    Object.values(b.prog3.alloc).every((v) => v === 0) && PROG3.SKILLS.every((c) => Object.values(b.prog3.atk[c]).every((v) => v === 0)),
    { alloc: b.prog3.alloc, atk: b.prog3.atk });
  check('v23: the free pool is 6 a level of the best weapon past 1, stamped to it (54 sword); no shared points',
    b.prog3.free === 54 && b.prog3.freeBy.sword === 54 && b.prog3.freeBy.bow === 0 && b.prog3.freeBy.staff === 0 && b.prog3.shared === 0,
    { free: b.prog3.free, freeBy: b.prog3.freeBy, shared: b.prog3.shared });
  check('v23: each other weapon its 3 a level past 1 (12 bow, 6 staff), the sword\'s lane none',
    b.prog3.poolBy.sword === 0 && b.prog3.poolBy.bow === 12 && b.prog3.poolBy.staff === 6 && b.prog3.pool === 18, { pool: b.prog3.pool, poolBy: b.prog3.poolBy });
  check('v23: the total is the old deal\'s to the point (3 x (9+4+2) + 3 x 9 = 72)', b.prog3.free + b.prog3.pool + b.prog3.shared === 72);
  check('v23 keeps the skills, their XP and everything else',
    b.prog3.sk.sword.level === 10 && b.prog3.sk.sword.xp === 50 && b.prog3.sk.bow.xp === 7 && b.coins === 77 && b.prog3.olr === 1, { sk: b.prog3.sk, coins: b.coins });
  check('v23 stamps the deal (sxr) and is idempotent: a second pass changes nothing',
    b.prog3.sxr === 1 && runRpgMigrations(b).changed === false && b.prog3.free === 54, b.prog3);
  b.prog3.alloc.def = 5; b.prog3.free -= 5; b.prog3.freeBy.sword -= 5;
  b._v = 22;   /* the stamp lost (a save before the version note): the sxr stamp still holds it */
  runRpgMigrations(b);
  check('v23: points spent after the deal stay spent, even run again', b.prog3.alloc.def === 5 && b.prog3.free === 49, b.prog3);
  /* a v10-era record runs every points migration in one pass and lands on the
     six-points deal: the same total as a new character reaching its levels */
  const old = { _v: 9, weaponSkills: { sword: { level: 6, xp: 0 }, bow: { level: 2, xp: 0 } } };
  runRpgMigrations(old);
  check('v23: a v10-era record lands on the six-points deal in one pass (sword 7, bow 3: 36 free, 6 bow)',
    old.prog3.free === 36 && old.prog3.freeBy.sword === 36 && old.prog3.poolBy.bow === 6 && old.prog3.shared === 0 && old.prog3.sxr === 1,
    { free: old.prog3.free, freeBy: old.prog3.freeBy, poolBy: old.prog3.poolBy, shared: old.prog3.shared, pool: old.prog3.pool });
  const bare = { _v: 22 };
  check('v23 survives a blob with no prog3 at all', runRpgMigrations(bare).failed === null && bare._v === RPG_SCHEMA_VERSION, bare);
}

/* ── v2.3.3303: a migration that FAILS stays unfinished -- through the real
   load, join and save -- and a newer worker's save is refused at the join ──
   runRpgMigrations always failed open (§3 tests the pure function), but the
   join that follows every load saved through _saveRpg, which stamped the
   constant: a blob one version short whose last migration threw was stored as
   current after ONE join, and the migration never ran again. */
{
  const last = MIGRATIONS[MIGRATIONS.length - 1];
  const realRun = last.run;
  const id = 'bp_mig_failopen';
  const closer = (label) => Object.assign(fakeWs(label), { closed: null, close(code) { this.closed = code; } });
  const w1 = closer('fo1');
  await join(w1, id);
  await room.webSocketClose(w1);
  room.sessions.delete(w1);
  const blob = state._store.get('rpg:' + id);
  check('fail-open: setup -- a character on file at the current version', !!blob && blob._v === RPG_SCHEMA_VERSION, blob && blob._v);
  blob._v = RPG_SCHEMA_VERSION - 1;
  last.run = () => { throw new Error('boom'); };
  const errs = [];
  const realErr = console.error;
  console.error = (...a) => { errs.push(a.map(String).join(' ')); };
  try {
    const w2 = closer('fo2');
    await join(w2, id);
    const after = state._store.get('rpg:' + id);
    check('fail-open: the join went ahead (the blob stays playable)', !!room.playerState[id] && w2.closed === null, w2.closed);
    check('fail-open: the join\'s save keeps the version the load reached (' + (RPG_SCHEMA_VERSION - 1) + '), not the constant',
      !!after && after._v === RPG_SCHEMA_VERSION - 1, after && after._v);
    await room._saveRpg(id, room.playerState[id]);
    check('fail-open: ...and so does every later save of that player', state._store.get('rpg:' + id)._v === RPG_SCHEMA_VERSION - 1, state._store.get('rpg:' + id)._v);
    check('fail-open: the failure is said in the log, with the migration\'s name',
      errs.some((l) => l.includes('[migrations] rpg:' + id) && l.includes(last.name)), errs);
    const other = 'bp_mig_bystander';
    const w3 = closer('fo3');
    await join(w3, other);
    check('fail-open: another player\'s saves are current', state._store.get('rpg:' + other)._v === RPG_SCHEMA_VERSION, state._store.get('rpg:' + other)._v);
    await room.webSocketClose(w3); room.sessions.delete(w3);
    await room.webSocketClose(w2); room.sessions.delete(w2);
  } finally {
    console.error = realErr;
    last.run = realRun;
  }
  /* the migration mended: the next load runs it, and the saves are current */
  const w4 = closer('fo4');
  await join(w4, id);
  check('fail-open: the next load runs the migration that failed, and the saves are current again',
    state._store.get('rpg:' + id)._v === RPG_SCHEMA_VERSION && room._rpgSaveVFor(id) === RPG_SCHEMA_VERSION, state._store.get('rpg:' + id)._v);
  await room.webSocketClose(w4); room.sessions.delete(w4);

  /* a NEWER worker's save, on this (rolled-back) one: the join is refused */
  const nb = state._store.get('rpg:' + id);
  nb._v = RPG_SCHEMA_VERSION + 1;
  nb.futureField = { kept: true };
  const puts0 = state._counts.rpgPuts;
  const w5 = closer('fo5');
  console.error = () => {};
  try { await join(w5, id); } finally { console.error = realErr; }
  check('newer: the join ends -- the socket closes 1011 ("try again") and the player is not in the room',
    w5.closed === 1011 && !room.playerState[id], { closed: w5.closed, ps: !!room.playerState[id] });
  check('newer: nothing is written over it (its _v and its fields as the newer worker left them)',
    state._counts.rpgPuts === puts0 && state._store.get('rpg:' + id)._v === RPG_SCHEMA_VERSION + 1
    && state._store.get('rpg:' + id).futureField && state._store.get('rpg:' + id).futureField.kept === true,
    { puts: state._counts.rpgPuts - puts0, v: state._store.get('rpg:' + id)._v });
  room.sessions.delete(w5);
  const fromMail = await room._loadRpg(id);
  check('newer: a reader that puts the blob back whole (the offline mail) still reads it', !!fromMail && fromMail._v === RPG_SCHEMA_VERSION + 1);

  /* `newersave: false`: the join goes ahead, and its saves keep the newer _v */
  const flags0 = room._liveFlags;
  room._liveFlags = Object.assign(Object.create(null), flags0 || {}, { newersave: false });
  const w6 = closer('fo6');
  await join(w6, id);
  check('newer: `newersave: false` lets the join through',
    w6.closed === null && !!room.playerState[id], { closed: w6.closed });
  check('newer: ...and its saves keep the newer worker\'s _v (that worker does not migrate it twice)',
    state._store.get('rpg:' + id)._v === RPG_SCHEMA_VERSION + 1, state._store.get('rpg:' + id)._v);
  room._liveFlags = flags0;
  await room.webSocketClose(w6); room.sessions.delete(w6);
}

/* ── §econ. v2.3.5083: `_econ`, THE SECOND EXCEPTION TO RULE 1 (grand plan
   card E, PR 4; docs/SHAPES.md part 7 ruled).  The character's running
   minted and burned rides the `rpg:` record's own put, so the world's sum
   reads what it counts with what it counts, and no row is added.  And the
   record's field list is held here whole: a THIRD field beyond the game's
   own (`_v`, `_econ`) fails.  BREAK PROOF (rule 8), tried by hand:
   `_foo: 1,` added to _saveRpg's put -> FAIL "a third field". ── */
{
  /* v2.3.5282: econ-field is 21; weapon-gid (22) came after it */
  check('econ: econ-field is migration 21 (the schema at or past it)',
    RPG_SCHEMA_VERSION >= 21 && MIGRATIONS.some((m) => m.v === 21 && m.name === 'econ-field'));
  /* a record from before: blank `_econ`, stamped 21, once */
  const old = { _v: 20, coins: 5, inventory: { ore_copper: 2 } };
  const r1 = runRpgMigrations(old);
  check('econ: a v20 record gets a blank _econ and runs on to the schema (' + RPG_SCHEMA_VERSION + ')', r1.changed && old._v === RPG_SCHEMA_VERSION && JSON.stringify(old._econ) === JSON.stringify(econBlank()) && old.coins === 5, old);
  const r2 = runRpgMigrations(old);
  check('econ: ...and never again (current costs nothing)', !r2.changed);
  /* a hand-edited or hostile one is cleaned, never reset */
  const dirty = { _v: 20, _econ: JSON.parse('{"v":1,"g":{"m":"12","b":null},"i":{"ore_copper":{"m":3,"b":1},"__proto__":{"m":9},"":{"m":1},"zero":{"m":0,"b":0},"nan":{"m":"x"}},"extra":1}') };
  runRpgMigrations(dirty);
  const e = dirty._econ;
  check('econ: a record\'s own _econ is cleaned: numbers made finite, known keys only, an empty pair and a bad key dropped',
    e.g.m === 12 && e.g.b === 0 && e.i.ore_copper.m === 3 && e.i.ore_copper.b === 1 && Object.keys(e.i).join() === 'ore_copper' && !('extra' in e) && Object.getPrototypeOf(e.i) === null, e);
  const many = { v: 1, g: { m: 1, b: 2 }, i: {} };
  for (let k = 0; k < ECON.KEYS_MAX + 40; k++) many.i['k' + k] = { m: k + 1, b: 0 };
  check('econ: at most KEYS_MAX bag keys', Object.keys(econClean(many).i).length === ECON.KEYS_MAX);
  check('econ: a number past NUM_MAX is held to it, Infinity reads 0', econClean({ v: 1, g: { m: 1e20, b: Infinity } }).g.m === ECON.NUM_MAX && econClean({ v: 1, g: { m: 1e20, b: Infinity } }).g.b === 0);
  const newer = { v: ECON.V + 1, future: { x: 1 } };
  check('econ: a NEWER worker\'s _econ is kept whole (never rewritten by a rollback)', econClean(newer) === newer);
  check('econ: nothing, or not an object, reads blank', JSON.stringify(econClean(undefined)) === JSON.stringify(econBlank()) && JSON.stringify(econClean(7)) === JSON.stringify(econBlank()));

  /* _saveRpg writes it, in the purse's own put */
  const st = makeState();
  const r = new GameRoom(st, mockEnv);
  const ps = { coins: 40, inventory: { ore_copper: 2 }, _econ: { v: 1, g: { m: 90, b: 50 }, i: Object.assign(Object.create(null), { ore_copper: { m: 2, b: 0 } }) } };
  await r._saveRpg('bp_econ', ps);
  const saved = st._store.get('rpg:bp_econ');
  check('econ: _saveRpg writes _econ beside the purse, in the same put', !!saved && saved.coins === 40 && saved._econ.g.m === 90 && saved._econ.g.b === 50 && saved._econ.i.ore_copper.m === 2 && saved._v === RPG_SCHEMA_VERSION, saved && saved._econ);
  ps._econ.i.__proto__x = { m: 'no' };
  await r._saveRpg('bp_econ', { coins: 1 });
  check('econ: a player with none yet saves a blank one (never a missing field)', JSON.stringify(st._store.get('rpg:bp_econ')._econ) === JSON.stringify(econBlank()));
  {
    const ps0 = readFileSync(new URL('../src/persistence.js', import.meta.url), 'utf8');
    const echoAt = ps0.search(/^\s+_sendPlayerState\(/m);
    check('econ: _econ is not echoed to the phone (the echo\'s list does not carry it)', echoAt > 0 && !/_econ/.test(ps0.slice(echoAt)), echoAt);
  }

  /* JOIN, THEN SAVE (the gatekeeper's hold on PR 4): the join builds the
     live state field by field and does not copy `_econ`, so a save after a
     join wrote a blank over the stored counts (500 and 900 became 0) -- and
     a rollback from a worker that counts to this one would have erased them
     all.  The join's load hands `_econ` to the next save (persistence.js
     _econAtJoin / _econAdopt).  BREAK PROOF: the `this._econAdopt(...)`
     line in _saveRpg deleted -> FAIL here. */
  {
    const id = 'bp_econ_join';
    const counts = { v: 1, g: { m: 500, b: 900 }, i: { ore_copper: { m: 3, b: 1 } } };
    state._store.set('rpg:' + id, { _v: RPG_SCHEMA_VERSION, coins: 77, inventory: { ore_copper: 2 }, level: 1, _econ: JSON.parse(JSON.stringify(counts)) });
    const wsJ = fakeWs('econjoin');
    await join(wsJ, id);
    const P = room.playerState[id];
    check('econ: a stored character joins (its purse loaded)', !!P && P.coins === 77, P && P.coins);
    await room._saveRpg(id, P);
    const s1 = state._store.get('rpg:' + id);
    check('econ: join, then save: the stored counts are kept, never a blank written over them (500 and 900 stay)',
      s1._econ.g.m === 500 && s1._econ.g.b === 900 && s1._econ.i.ore_copper.m === 3 && s1._econ.i.ore_copper.b === 1, s1._econ);
    await room._saveRpg(id, P);
    const s2 = state._store.get('rpg:' + id);
    check('econ: ...and every save after it (the live state carries them now)', s2._econ.g.m === 500 && s2._econ.g.b === 900 && P._econ && P._econ.g.m === 500, s2._econ);
    P._econ.g.m = 501;
    await room._saveRpg(id, P);
    check('econ: the live state\'s own count wins over the join\'s copy (used once, then gone)', state._store.get('rpg:' + id)._econ.g.m === 501 && !(room._econJoined && room._econJoined.has(id)));
    await room.webSocketClose(wsJ); room.sessions.delete(wsJ);
    /* a new character: blank */
    const wsN = fakeWs('econnew');
    await join(wsN, 'bp_econ_new');
    await room._saveRpg('bp_econ_new', room.playerState.bp_econ_new);
    /* v2.3.5084: the gold door counts now (card E PR 5): a new character's
       start gold is its first mint (join_new), nothing burned, no goods */
    const nw = state._store.get('rpg:bp_econ_new');
    check('econ: a new character joins and saves its start gold as minted, nothing else', nw._econ.g.m === nw.coins && nw._econ.g.b === 0 && Object.keys(nw._econ.i).length === 0, nw._econ);
    await room.webSocketClose(wsN); room.sessions.delete(wsN);
  }

  /* THE FIELD LIST, WHOLE.  Rule 1: never add a field to the rpg blob;
     the two named exceptions are `_v` and `_econ`.  A new key in _saveRpg's
     put fails here: new state gets a record of its own (card Q's sitting
     card goes INSIDE _econ). */
  const src = readFileSync(new URL('../src/persistence.js', import.meta.url), 'utf8');
  const at = src.indexOf("await this.state.storage.put('rpg:' + playerId, {");
  let i = src.indexOf('{', at), depth = 0, j = i;
  for (; j < src.length; j++) { const c = src[j]; if (c === '{') depth++; else if (c === '}') { depth--; if (depth === 0) break; } }
  const body = src.slice(i + 1, j).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const keys = [...body.matchAll(/^\s*([A-Za-z_$][\w$]*)\s*:/gm)].map((m) => m[1]);
  const FIELDS = ['coins', 'inventory', 'lifeSkills', 'goldNuggets', 'goldBars', 'gemsCaptured', 'level', 'xp', 'unspentT2', 'buildPointsThisLvl',
    'hp', 'maxHp', 'stamina', 'maxStamina', 'mana', 'maxMana', 'power', 'vitality', 'endurance', 'agility', 'mind', '_buffs',
    'weapon', 'rangedWeapon', 'staffWeapon', 'activeSlot', 'armor', 'legsArmor', 'shield', 'amulet', 'weaponStash',
    'armorStash', 'legsStash', 'shieldStash', 'gearStash', 'amuletStash', 'gearStashCaptured',
    '_quests', '_questFlags', '_questKills', 'achievementPoints', '_perfectHistory', '_cookHistory',
    'weaponSkills', 'weaponUnspent', 'weaponSpecs', 'defenseSkill', 'defenseUnspent', 'defenseSpec',
    'hpSpec', 'hpUnspent', 'enduranceSpec', 'enduranceUnspent', 't2Flat', 'prog3', 'svKills'];
  const EXCEPTIONS = ['_v', '_econ'];
  const extra = keys.filter((k) => !FIELDS.includes(k) && !EXCEPTIONS.includes(k));
  const gone = [...FIELDS, ...EXCEPTIONS].filter((k) => !keys.includes(k));
  check('econ: the scan reads _saveRpg\'s put (58 keys at v2.3.5083)', keys.length === FIELDS.length + EXCEPTIONS.length && keys.length === 58, keys.length);
  check('econ: rule 1 -- no third field beyond the game\'s own list and its two exceptions (_v, _econ): a new record gets its own key', extra.length === 0, extra);
  check('econ: ...and every field and both exceptions are still written', gone.length === 0, gone);
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);

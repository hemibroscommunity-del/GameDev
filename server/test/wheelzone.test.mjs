/* The Wheel's monsters — v2.3.2978 (server/src/wheelzone.js).
 *
 * Owner, 2026-10-02: "can you place the monsters where they belong in their
 * zones (on the ends closest to the central map)?"  The Wheel is its own zone,
 * 'wheel', and each of the eight element zones brings its own spawn list there,
 * standing at the inner end of its spoke (server/src/wheelspawns.js, baked from
 * the plan by tools/world/bake-wheel-spawns.mjs).
 *
 *   1. THE SPAWN: every element zone's own monsters, as many as it fields, built
 *      exactly as in their zone (archetype, variant, element, levels 1-2), each
 *      standing on one of its land's baked places, inside its band, on its spoke.
 *   2. THE REWARDS are the home zone's: the shard, the weapon roll, quest credit
 *      ('shard_wheel' is not an item); a forged `home` buys nothing.
 *   3. THE WIRE: moving into 'wheel' hands back one zone_state whose monsters say
 *      their home and skin; every other zone's snapshot is unchanged (no `home`);
 *      no new message type; state_sync advertises caps.wheelmonsters.
 *   4. THE KILL SWITCH: `wheelmonsters: false` un-advertises the cap and a Wheel
 *      spawned after it is empty.
 *   5. THE CHASE LEASH: a monster chases a player next to it, and gives up past
 *      WHEEL.CHASE_LEASH from home.
 *  5b. THE SAFE GROUND: nobody in the commons or the town is a target, however
 *      near; a monster standing on it gives up its chase; and no hit lands
 *      there -- each against a control a step outside.
 *  5c. WHAT A PLAYER HEARS: in the Wheel, only the monsters within reach, and
 *      a monster coming into reach whole; an ordinary zone exactly as before.
 *   6. THE RANGED CAP: a bow shot from across the map lands nothing; one from
 *      bow range does.
 *   7. WHAT 'wheel' IS NOT: no nodes scattered over the sea, no population
 *      scaling, no PvP, no zone config -- and it is a zone a client may name.
 *   8. THE RESOURCES (v2.3.3012): the Wheel's baked nodes, tiered by distance
 *      from town (copper, pine and minnows on the safe ground; iron, softwood
 *      and clownfish at levels 1-10; black steel, hardwood and trout at
 *      11-20), each named for what the forge and the workbench consume; a
 *      harvest pays as anywhere and drops its land's shard (none on the
 *      commons); the wire says each node's land only in the Wheel;
 *      caps.wheelnodes; and the kill switch `wheelnodes: false`.
 *
 * v2.3.3013, PAST LEVEL 5 (the owner's yes to "monsters past level 5"):
 *  1b. THE DEEPER STRETCHES: each land's spawn list again in each of its next
 *      three tiers, at the tier's levels (6-10, 11-15, 16-20) by depth, built
 *      by the one copy of the stat math, on the tier's baked places; the first
 *      tier's 48 exactly as they were, and first in the list.
 *  4b. `wheeldeep: false` leaves a Wheel spawned after it with those 48.
 *  4c. v2.3.3093: `wheelpast20: false` leaves it with the first stage alone
 *      (levels 1-20, 192): the second stage, tiers 5-8, levels 21-40, is the
 *      bake's (SPAWN_RULES.deep.tiers) and §1b's.
 *   9. THE SEPARATION SWEEP: the Wheel keeps its monsters apart as every zone
 *      does, by a sweep instead of every pair (the tick's cost, measured).
 *  10. v2.3.3299, A MONSTER NOBODY IS NEAR RESTS: no player within
 *      WHEEL.REST_REACH squares of it, nothing in flight, and it does nothing
 *      in a tick -- but comes back to life on time; `wheelrest: false`.
 *  11. v2.3.3315, THE WHEEL FIVE TIMES LONGER: the live tables; caps.wheelsize;
 *      five times each home's spawn list a stretch on its baked places; the
 *      resources; the way in; the size kept for the room's life; a phone out of
 *      step neither hunted nor under No man's land.  (Sections 1-10 run on the
 *      short Wheel, `wheel5x: false`, with its own tables.)
 *  12. v2.3.3320, THE FIRST STRETCH CLIMBS 1 TO 5 on the long Wheel, by the
 *      place's depth as a deeper stretch does; every stat the one copy of the
 *      math; the next stretch's 6 after a 5; `wheelslope: false` 1-2 again,
 *      nothing else moved; the short Wheel 1-2 as it was.
 */
import { GameRoom } from '../src/index.js';
import { ZONES, VALID_ZONE_IDS, BLACKSMITH_TIERS, WOODWORKING_TIERS } from '../src/data.js';
import { WHEEL_ZONE, WHEEL } from '../src/wheelzone.js';
import { gatherReqLvl } from '../src/gathering.js';   /* v2.3.3038 */
/* v2.3.3315: sections 1-10 are the SHORT Wheel's (one zone a tier, as it was):
   its tables, and every room here under `wheel5x: false`.  Section 11 is the
   long Wheel's, the live one. */
import { WHEEL_SPAWNS, WHEEL_NODES, WHEEL_CENTRE, WHEEL_SAFE_R } from '../src/wheelspawns1.js';
import * as LONG from '../src/wheelspawns.js';
import { WHEEL_STAGE_LOOKS, wheelStageLook, wheelStageOf } from '../../src/data/wheelStageLooks.js';   /* v2.3.3093 */
import { ZONE_VARIANT_MAP } from '../../src/data/monsterVariants.js';   /* v2.3.3093: the look the game gives a monster */
import { ZONES as CLIENT_ZONES } from '../../src/data/zones.js';
/* v2.3.4953: off retired-lands.test's FIXTURES list -- nobody walks into a
   retired land here any more.  "Every other zone" is a dungeon run the player
   opens from town (dungeon-live.test's honest start: the one live place but
   the Wheel with monsters of its own), where it was the retired tidal and
   meadow; another zone's NODES (none has any but the Wheel now) are read off
   its snapshot, the wire's own builder, with nobody standing in it. */

/* v2.3.3639: a window of real time is not a tick.  Waiting TICK_RATE x N ms
   and reading the socket failed whenever the machine was busy (the precheck
   run beside a phone soak): 66 ms passed with no tick run, and the check read
   an empty socket.  ticksRun waits that window as before, then on until the
   tick loop has really run `n` ticks (its own tickSeq), at most 5 s more. */
const ticksRun = async (room, n, ms) => {
  const from = room.tickSeq || 0, t0 = Date.now();
  await new Promise((r) => setTimeout(r, ms));
  while ((room.tickSeq || 0) - from < n && Date.now() - t0 < ms + 5000) await new Promise((r) => setTimeout(r, 5));
};

const mockState = {
  storage: { get: async () => undefined, put: async () => {}, list: async () => new Map(), delete: async () => {} },
  getWebSockets: () => [],
  acceptWebSocket: () => {},
};
const mockEnv = { LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) } };

function fakeWs(label) {
  return { label, sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} };
}
const msgsOfType = (ws, type) => ws.sent.filter((m) => m.type === type);

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

const SHORT = { wheel5x: false };   /* v2.3.3315 */
const room = new GameRoom(mockState, mockEnv);
room._liveFlags = { ...SHORT };
/* v2.3.4049: a caught fish rolls 1% albino and 0.1% large (fishlog.js,
   v2.3.4036), and these checks ask for the plain fish by name: the dice are
   pinned above both odds, so the catch is always plain (PR #1395's CI drew
   an albino minnow and went red) */
room._fishRand = () => 0.5;
const CENTRE = [21504, 21504];

// ── 1. THE SPAWN ──────────────────────────────────────────────────────────
const wheel = room._ensureZoneMonsters(WHEEL_ZONE);
/* v2.3.3013: the first tier's -- levels 1-2 at each land's inner end, as
   since v2.3.2978; the deeper stretches carry `tier` (1b below) */
const first = wheel.filter((m) => !m.tier);
{
  const want = WHEEL.HOMES.reduce((n, h) => n + ZONES[h].spawns.reduce((t, s) => t + s.count, 0), 0);
  check(`spawn: the Wheel fields every element zone's own monsters at its inner end (${first.length} of ${want})`,
    want === 48 && first.length === want, { got: first.length, want });
  check('spawn: ...the first 48 in the list, as before the deeper stretches came', wheel.slice(0, 48).every((m) => !m.tier));
  check('spawn: ids are unique and say whose they are', new Set(wheel.map((m) => m.id)).size === wheel.length
    && first.every((m) => m.id === `wm-${m.home}-${m.id.split('-').pop()}`));
  const perHome = {};
  for (const m of first) (perHome[m.home] = perHome[m.home] || []).push(m);
  check('spawn: each of the eight lands has its own', WHEEL.HOMES.every((h) => (perHome[h] || []).length === 6),
    Object.fromEntries(Object.entries(perHome).map(([h, a]) => [h, a.length])));
  let built = true, why = null;
  for (const h of WHEEL.HOMES) {
    const ms = perHome[h] || [];
    const archs = {};
    for (const m of ms) archs[m.arch] = (archs[m.arch] || 0) + 1;
    for (const s of ZONES[h].spawns) {
      if ((archs[s.arch] || 0) !== s.count) { built = false; why = { h, archs, spawns: ZONES[h].spawns }; }
    }
    for (const m of ms) {
      const spawn = ZONES[h].spawns.find((s) => s.arch === m.arch);
      const variant = (spawn && spawn.variant) || room._variantForArchInZone(m.arch, h);
      if (m.element !== (ZONES[h].element || null) || m.variant !== variant || m.level < 1 || m.level > 2) { built = false; why = { h, m: { arch: m.arch, element: m.element, variant: m.variant, level: m.level } }; }
    }
  }
  check('spawn: built as in their own zone -- archetypes and counts, element, skin, levels 1-2', built, why);
  const levels = new Set(first.map((m) => m.level));
  check('spawn: both levels appear, nearer the commons level 1, further out level 2', levels.has(1) && levels.has(2), [...levels]);
  let placed = true, bad = null;
  for (const m of first) {
    const at = WHEEL_SPAWNS[m.home];
    const onPoint = at.points.some((p) => p[0] === m.x && p[1] === m.y);
    const r = Math.hypot(m.x - CENTRE[0], m.y - CENTRE[1]);
    const ax = at.anchor[0] - CENTRE[0], ay = at.anchor[1] - CENTRE[1], al = Math.hypot(ax, ay);
    const cos = ((m.x - CENTRE[0]) * ax + (m.y - CENTRE[1]) * ay) / (r * al);
    if (!onPoint || r < at.band[0] - 450 || r > at.band[1] + 450 || cos < 0.9 || m.spawnX !== m.x || m.spawnY !== m.y) { placed = false; bad = { id: m.id, x: m.x, y: m.y, r, cos }; }
  }
  check('spawn: every monster stands on one of its land\'s places, in its band, on its own spoke', placed, bad);
  /* the inner end: no monster nearer the centre than its band allows */
  const nearest = Math.min(...first.map((m) => Math.hypot(m.x - CENTRE[0], m.y - CENTRE[1])));
  check(`spawn: at the inner end of each land, past the commons (nearest ${Math.round(nearest)} px from the centre)`,
    nearest > 2900 && nearest < 4400, nearest);
  check('spawn: a second call is the same list (lazy, once per room)', room._ensureZoneMonsters(WHEEL_ZONE) === wheel);
}

// ── 1b. THE DEEPER STRETCHES (v2.3.3013) ─────────────────────────────────
const deep = wheel.filter((m) => m.tier);
{
  /* v2.3.3093: and the second stage, tiers 5-8 (levels 21-40) */
  const TIERS = { 2: [6, 10], 3: [11, 15], 4: [16, 20], 5: [21, 25], 6: [26, 30], 7: [31, 35], 8: [36, 40] };
  const TS = [2, 3, 4, 5, 6, 7, 8];
  const want = WHEEL.HOMES.reduce((n, h) => n + TS.length * ZONES[h].spawns.reduce((t, s) => t + s.count, 0), 0);
  check(`deeper: each land's own monsters again in each of its next seven stretches, out to level 40 (${deep.length} of ${want}; ${wheel.length} in all)`,
    want === 336 && deep.length === want && wheel.length === 384, { got: deep.length, want, all: wheel.length });
  check('deeper: ids say whose they are and which stretch', deep.every((m) => m.id === `wm-${m.home}-t${m.tier}-${m.id.split('-').pop()}`),
    deep.filter((m) => !/^wm-[a-z]+-t[2-8]-\d+$/.test(m.id)).slice(0, 3).map((m) => m.id));
  /* per land and tier: the home's spawn list exactly, its element and skin */
  let built = true, why = null;
  for (const h of WHEEL.HOMES) for (const t of TS) {
    const ms = deep.filter((m) => m.home === h && m.tier === t);
    const archs = {};
    for (const m of ms) archs[m.arch] = (archs[m.arch] || 0) + 1;
    for (const sp of ZONES[h].spawns) if ((archs[sp.arch] || 0) !== sp.count) { built = false; why = { h, t, archs }; }
    for (const m of ms) {
      const sp = ZONES[h].spawns.find((q) => q.arch === m.arch);
      const variant = (sp && sp.variant) || room._variantForArchInZone(m.arch, h);
      if (m.element !== (ZONES[h].element || null) || m.variant !== variant) { built = false; why = { h, t, m: { id: m.id, element: m.element, variant: m.variant } }; }
    }
  }
  check('deeper: per land and stretch, its home\'s spawn list -- archetypes, counts, element, skin', built, why);
  /* v2.3.3093: the second stage's placeholders -- the game draws every one in
     its stage's colour under its own name (src/data/wheelStageLooks.js), the
     look the client gives it (its skin, else its archetype) a named row, never
     the "Dire" stand-in */
  /* the look as the game resolves it (monsterVariants.js applyZoneVariant):
     the worker's skin, else the home's map, else the archetype */
  const lookOf = (m) => m.variant || (ZONE_VARIANT_MAP[m.home] && ZONE_VARIANT_MAP[m.home][m.arch]) || m.arch;
  const stage2 = deep.filter((m) => m.tier > WHEEL.FIRST_STAGE_TIERS);
  const unnamed = stage2.filter((m) => { const s2 = wheelStageLook({ home: m.home, level: m.level, archetype: lookOf(m) }); return !s2 || !s2.name; });
  check(`deeper: all ${stage2.length} of the second stage (levels 21-40) wear a named stage look -- ${[...new Set(stage2.map((m) => (WHEEL_STAGE_LOOKS[2][lookOf(m)] || {}).name))].join(', ')}`,
    stage2.length === 192 && unnamed.length === 0 && stage2.every((m) => wheelStageOf(m.level) === 2), unnamed.slice(0, 3).map((m) => ({ id: m.id, look: lookOf(m) })));
  check('deeper: ...and the first stage wears its own (no stage look up to level 20)',
    wheel.filter((m) => !m.tier || m.tier <= WHEEL.FIRST_STAGE_TIERS).every((m) => wheelStageLook({ home: m.home, level: m.level, archetype: lookOf(m) }) === null));
  const offLevel = deep.filter((m) => m.level < TIERS[m.tier][0] || m.level > TIERS[m.tier][1]);
  check('deeper: each at its stretch\'s levels -- 6-10, 11-15, ... 36-40, what the top bar says there', offLevel.length === 0,
    offLevel.slice(0, 4).map((m) => ({ id: m.id, tier: m.tier, level: m.level })));
  const seen = {};
  for (const m of deep) (seen[m.tier] = seen[m.tier] || new Set()).add(m.level);
  check('deeper: both ends of every stretch appear (6 and 10, 11 and 15, ... 36 and 40)',
    TS.every((t) => seen[t] && seen[t].has(TIERS[t][0]) && seen[t].has(TIERS[t][1])), Object.fromEntries(Object.entries(seen).map(([t, v]) => [t, [...v].sort((a, b) => a - b)])));
  /* the level is the place's depth in its band, and the band runs outward */
  let byDepth = true, why2 = null;
  for (const m of deep) {
    const st = WHEEL_SPAWNS[m.home].deeper.find((d) => d.tier === m.tier);
    const p = st && st.points.find((q) => q[0] === m.x && q[1] === m.y);
    const want = p && Math.round(st.levels[0] + p[2] * (st.levels[1] - st.levels[0]));
    if (!p || m.level !== want || m.spawnX !== m.x || m.spawnY !== m.y) { byDepth = false; why2 = { id: m.id, level: m.level, want, p }; break; }
  }
  check('deeper: every one on one of its stretch\'s places, its level by how far out it stands there', byDepth, why2);
  let outward = true;
  for (const h of WHEEL.HOMES) {
    const r = (t) => deep.filter((m) => m.home === h && m.tier === t).map((m) => Math.hypot(m.x - CENTRE[0], m.y - CENTRE[1]));
    const t1 = first.filter((m) => m.home === h).map((m) => Math.hypot(m.x - CENTRE[0], m.y - CENTRE[1]));
    /* v2.3.3093: the first stretch, then every one of the seven after it */
    const chain = [t1].concat(TS.map(r));
    for (let i = 1; i < chain.length; i++) if (!(Math.max(...chain[i - 1]) < Math.min(...chain[i]))) outward = false;
  }
  check('deeper: down every spoke the stretches follow one another outward, none overlapping the one before', outward);
  /* the one copy of the stat math: what its home zone would build at that level */
  let same = true, why3 = null;
  for (const m of deep) {
    const z = ZONES[m.home], sp = z.spawns.find((q) => q.arch === m.arch);
    const ref = room._makeZoneMonster(m.home, z, sp, 'ref', 10, 10, m.level);
    /* v2.3.4011: + its tier's stat step (monstermoves.js _moveTierStep) */
    ref.tier = m.tier; room._moveTierStep(ref);
    for (const k of ['level', 'hp', 'maxHp', 'dmg', 'xp', 'gold', 'spd', 'variant', 'element', 'arch']) {
      if (ref[k] !== m[k]) { same = false; why3 = { id: m.id, k, got: m[k], want: ref[k] }; }
    }
  }
  check('deeper: every stat what its home zone builds at that level, and its tier\'s step (_makeZoneMonster, given the level; _moveTierStep)', same, why3);
  const snow1 = first.find((m) => m.home === 'frost' && m.level === 1);
  const snow20 = deep.find((m) => m.home === 'frost' && m.level === 20);
  check(`deeper: a level-20 snowman is tougher and pays more than a level-1 (hp ${snow1 && snow1.maxHp} -> ${snow20 && snow20.maxHp}, hit ${snow1 && snow1.dmg} -> ${snow20 && snow20.dmg}, XP ${snow1 && snow1.xp} -> ${snow20 && snow20.xp})`,
    !!snow1 && !!snow20 && snow20.maxHp > snow1.maxHp && snow20.dmg > snow1.dmg && snow20.xp > snow1.xp && snow20.gold > snow1.gold);
  check('deeper: without a level given, a monster is built exactly as before (the level off the zone\'s depth)',
    room._makeZoneMonster('frost', ZONES.frost, ZONES.frost.spawns[0], 'a', 512, 900).level === room._makeZoneMonster('frost', ZONES.frost, ZONES.frost.spawns[0], 'b', 512, 900, undefined).level
    && room._makeZoneMonster('frost', ZONES.frost, ZONES.frost.spawns[0], 'c', 512, 900, 0).level <= 2);
  /* the rewards are the home's, at the level's rates */
  const keep = room.SHARD_DROP_RATE;
  room.SHARD_DROP_RATE = 1;
  check('deeper: its shard is its home\'s too', !!snow20 && room._rollShardForKill(room._rewardZone(WHEEL_ZONE, snow20)) === 'shard_frost');
  room.SHARD_DROP_RATE = keep;
  /* v2.3.3209: the random weapon whose chance climbed with the level is out of
     the game (the owner: "Remove it from the game"); a kill's one weapon is
     the iron blade's flat 1 in 500, the same off a level-20 snowman as off a
     level-1 one */
  const rnd = Math.random;
  Math.random = () => 1 / 500 - 1e-9;
  const ironIn = room._rollIronWeaponForKill();
  Math.random = () => 1 / 500 + 1e-9;
  const ironOut = room._rollIronWeaponForKill();
  Math.random = rnd;
  check('deeper: no random weapon off it at any level, only the iron blade\'s flat 1 in 500',
    typeof room._rollWeaponDropForKill === 'undefined' && !!ironIn && ironIn.gearBase === 'iron' && ironOut === null, { ironIn, ironOut });
}

// ── 2. THE REWARDS ────────────────────────────────────────────────────────
{
  const snow = wheel.find((m) => m.home === 'frost');
  check('rewards: a Wheel monster pays out for its home zone', room._rewardZone(WHEEL_ZONE, snow) === 'frost');
  check('rewards: every other monster for the zone it died in', room._rewardZone('ember', { arch: 'fodder' }) === 'ember');
  check('rewards: a home that is not a zone buys nothing', room._rewardZone(WHEEL_ZONE, { home: '__proto__' }) === WHEEL_ZONE
    && room._rewardZone(WHEEL_ZONE, { home: 'town' }) === WHEEL_ZONE);
  const keep = room.SHARD_DROP_RATE;
  room.SHARD_DROP_RATE = 1;
  check('rewards: its shard is its home\'s, never shard_wheel', room._rollShardForKill(room._rewardZone(WHEEL_ZONE, snow)) === 'shard_frost');
  room.SHARD_DROP_RATE = keep;
  const goblin = wheel.find((m) => m.home === 'ember');
  check('rewards: and its skin decides its remnants as at home (the fire goblin\'s)', goblin && goblin.variant === 'fireGoblin'
    && room._invKeyForSkull(goblin.variant, goblin.arch) === 'fire-goblin-remnants');
}

// ── 3. THE WIRE ───────────────────────────────────────────────────────────
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
/* v2.3.4953: a dungeon run opened by the player on `ws` (standing in town),
   its zone id: the ordinary zone the checks below compare the Wheel with */
const openRun = async (ws) => {
  await room.webSocketMessage(ws, JSON.stringify({ type: 'dungeon_start', payload: { config: { waves: 2, monsterLevel: 5, hasBoss: false } } }));
  const st = msgsOfType(ws, 'dungeon_started').slice(-1)[0];
  return st && st.payload && st.payload.zone;
};
const wsA = fakeWs('wheel');
room.sessions.set(wsA, baseSession());
await room.webSocketMessage(wsA, JSON.stringify({ type: 'join', id: 'wa', name: 'A', protocolVersion: 2, data: { x: 1000, y: 1000, z: 'town' } }));
{
  const sync = msgsOfType(wsA, 'state_sync')[0];
  check('wire: state_sync advertises caps.wheelmonsters', !!(sync && sync.caps && sync.caps.wheelmonsters === true), sync && sync.caps && sync.caps.wheelmonsters);
  wsA.sent.length = 0;
  /* walk in from the town square -- the Wheel's arrival point */
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'move', x: 21504, y: 21792, z: WHEEL_ZONE }));
  const zs = msgsOfType(wsA, 'zone_state');
  check('wire: moving into the Wheel is accepted (a zone a client may name)', room.playerState.wa.z === WHEEL_ZONE && VALID_ZONE_IDS.has(WHEEL_ZONE), room.playerState.wa.z);
  /* v2.3.3013: all 192, the deeper ones each with its own level (the client
     shows it: monsterVariants.js applyZoneVariant) and nothing new.
     v2.3.3093: 384 with the second stage */
  check(`wire: one zone_state with all ${wheel.length}, each saying its home and its skin, and its own level`,
    zs.length === 1 && zs[0].zone === WHEEL_ZONE && zs[0].monsters.length === wheel.length && wheel.length === 384
    && zs[0].monsters.every((m) => WHEEL.HOMES.includes(m.home) && 'variant' in m && typeof m.x === 'number')
    && zs[0].monsters.every((m) => m.level === wheel.find((q) => q.id === m.id).level && !('tier' in m)),
    zs.length && { n: zs[0].monsters.length, first: zs[0].monsters[0] });
  const bytes = zs.length ? JSON.stringify(zs[0]).length : 0;
  /* v2.3.3093: ~103 KB with the second stage's 192 (about half that before):
     sent once, on the way in.  The budget doubled with the monsters; the next stage should
     send only the monsters in reach here too (tick.js _wheelInterest) rather
     than double it again. */
  check(`wire: ...in ${Math.round(bytes / 1024)} KB, once, on the way in (the ticks after carry only the monsters in reach)`, bytes > 0 && bytes < 128 * 1024, bytes);
  wsA.sent.length = 0;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'move', x: 1000, y: 1000, z: 'town' }));
  const i0 = wsA.sent.length;
  const DZ = await openRun(wsA);
  wsA.sent.splice(i0);   /* the run's own start (dungeon_started) is not the trip this reads */
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'move', x: 100, y: 100, z: DZ }));
  /* (leaving a zone for town sends an empty town zone_state first: the clear) */
  const tz = msgsOfType(wsA, 'zone_state').filter((q) => q.zone === DZ);
  check('wire: every other zone\'s snapshot is unchanged -- no home, no variant there (a dungeon run)',
    typeof DZ === 'string' && tz.length === 1 && tz[0].zone === DZ && tz[0].monsters.length > 0 && tz[0].monsters.every((m) => !('home' in m) && !('variant' in m)),
    { n: tz.length, zone: tz[0] && tz[0].zone, count: tz[0] && tz[0].monsters.length, first: tz[0] && tz[0].monsters[0] });
  const types = new Set(wsA.sent.map((m) => m.type));
  check('wire: no new message type', [...types].every((t) => ['zone_state', 'player_state', 'tick', 'fire_trail', 'zone_roster'].includes(t)), [...types]);
  check('wire: the client knows the zone too (src/data/zones.js), not safe, levels 1-2',
    !!CLIENT_ZONES.wheel && CLIENT_ZONES.wheel.safe === false && CLIENT_ZONES.wheel.level[0] === 1 && CLIENT_ZONES.wheel.level[1] === 2,
    CLIENT_ZONES.wheel);
  /* the client loads and frees the Wheel's monster art by ZONES.wheel.homes
     (monsterVariants.variantsForZone, preloadAnimations); a land the server
     spawns and the client does not list would be drawn on art never loaded */
  check('wire: the client lists the same eight lands as the server spawns, in the same order',
    Array.isArray(CLIENT_ZONES.wheel && CLIENT_ZONES.wheel.homes) && CLIENT_ZONES.wheel.homes.join() === WHEEL.HOMES.join(),
    { client: CLIENT_ZONES.wheel && CLIENT_ZONES.wheel.homes, server: WHEEL.HOMES });
}

// ── 4. THE KILL SWITCH ────────────────────────────────────────────────────
{
  const keep = room._liveFlags;
  room._liveFlags = { ...(keep || {}), wheelmonsters: false };
  check('kill switch: a Wheel spawned after it is empty', room._spawnZoneMonsters(WHEEL_ZONE).length === 0);
  const wsK = fakeWs('kill');
  room.sessions.set(wsK, baseSession());
  await room.webSocketMessage(wsK, JSON.stringify({ type: 'join', id: 'wk', name: 'K', protocolVersion: 2, data: { x: 10, y: 10, z: 'town' } }));
  const sync = msgsOfType(wsK, 'state_sync')[0];
  check('kill switch: and the cap is no longer advertised', !!sync && !!sync.caps && sync.caps.wheelmonsters === false, sync && sync.caps && sync.caps.wheelmonsters);
  room._liveFlags = keep;
  check('kill switch: off again, the Wheel spawns', room._spawnZoneMonsters(WHEEL_ZONE).length === wheel.length);
  /* v2.3.3013: 4b. `wheeldeep: false` -- the first tier's alone */
  room._liveFlags = { ...(keep || {}), wheeldeep: false };
  const only = room._spawnZoneMonsters(WHEEL_ZONE);
  check('kill switch: `wheeldeep: false` leaves a Wheel spawned after it with the first stretch\'s 48, exactly',
    only.length === 48 && only.every((m, i) => !m.tier && m.id === first[i].id && m.level === first[i].level && m.x === first[i].x), only.length);
  /* v2.3.3093: 4c. `wheelpast20: false` -- the first stage's alone (levels 1-20) */
  room._liveFlags = { ...(keep || {}), wheelpast20: false };
  const stage1 = room._spawnZoneMonsters(WHEEL_ZONE);
  const want1 = wheel.filter((m) => !m.tier || m.tier <= WHEEL.FIRST_STAGE_TIERS);
  check(`kill switch: \`wheelpast20: false\` leaves a Wheel spawned after it with the first stage alone (${stage1.length}, levels 1-20)`,
    stage1.length === 192 && stage1.length === want1.length && stage1.every((m, i) => m.id === want1[i].id && m.level <= 20), stage1.length);
  room._liveFlags = keep;
}

// ── 5. THE CHASE LEASH ────────────────────────────────────────────────────
{
  const ps = room.playerState.wa;
  ps.z = WHEEL_ZONE; ps.dead = false; ps.hp = ps.maxHp || 100; ps.disconnected = false;
  ps._zoneEntryGraceUntil = Date.now() + 600000;   /* no damage: this is about who it chases */
  const m = wheel.find((q) => q.home === 'ember');
  for (const q of wheel) q._wanderPausedUntil = Date.now() + 600000;
  /* 100 px: inside its notice (120), outside its swing (72) -- a swing stops
     it for its wind-up, which needs real time to pass */
  const calm = () => {
    // Clear the first-stretch signature too before teleporting the fixture.
    room._clearMonsterMove(m);
    m._bwUntil = 0; m._bwTarget = null; m._attackingUntil = 0; m.atkCd = 0;
  };
  ps.x = m.x + 100; ps.y = m.y;
  calm();
  room._tickMonsters();
  check('leash: a monster chases a player beside it, on the Wheel as anywhere', m.targetId === 'wa', m.targetId);
  /* drag the fight out past the leash: the player kites, the monster follows */
  m.x = m.spawnX + WHEEL.CHASE_LEASH + 40; m.y = m.spawnY;
  ps.x = m.x + 100; ps.y = m.y;
  calm();
  room._tickMonsters();
  check(`leash: past ${WHEEL.CHASE_LEASH} px from home it gives up, even with you beside it`, m.targetId == null, m.targetId);
  const before = Math.hypot(m.x - m.spawnX, m.y - m.spawnY);
  for (let i = 0; i < 20; i++) room._tickMonsters();
  check('leash: and walks home', Math.hypot(m.x - m.spawnX, m.y - m.spawnY) < before, { before, now: Math.hypot(m.x - m.spawnX, m.y - m.spawnY) });
  /* in an ordinary zone there is no such leash: the zone's edge is the limit */
  const mz = room._ensureZoneMonsters('meadow')[0];
  mz.x = mz.spawnX + 700; mz.targetId = 'wb';
  mz._bwUntil = 0; mz._attackingUntil = 0; mz.atkCd = 0;
  room.playerState.wb = { z: 'meadow', x: mz.x + 100, y: mz.y, hp: 100, maxHp: 100, dead: false, disconnected: false, _zoneEntryGraceUntil: Date.now() + 600000 };
  room._tickMonsters();
  check('leash: an ordinary zone keeps its chase (only the Wheel leashes)', mz.targetId === 'wb', mz.targetId);
  delete room.playerState.wb;
  m.x = m.spawnX; m.y = m.spawnY; m.targetId = null;
}

// ── 5b. THE SAFE GROUND ───────────────────────────────────────────────────
{
  const ps = room.playerState.wa;
  ps.z = WHEEL_ZONE; ps.dead = false; ps.disconnected = false; ps.dying = false;
  ps._zoneEntryGraceUntil = Date.now() + 600000;   /* targeting first; hits below */
  const m = wheel.find((q) => q.home === 'frost');
  const calm = () => {
    room._clearMonsterMove(m);
    m._bwUntil = 0; m._bwTarget = null; m._attackingUntil = 0; m.atkCd = 0;
    m.targetId = null; m._aggroOverrideTarget = null; m._aggroOverrideUntil = 0;
  };
  /* points on the line from the centre out through the monster's spot */
  const ux = m.spawnX - WHEEL_CENTRE[0], uy = m.spawnY - WHEEL_CENTRE[1], ul = Math.hypot(ux, uy);
  const at = (r) => ({ x: WHEEL_CENTRE[0] + (ux / ul) * r, y: WHEEL_CENTRE[1] + (uy / ul) * r });
  const put = (o, p) => { o.x = p.x; o.y = p.y; };
  check('safe ground: every land\'s places stand outside it', wheel.every((q) => !room._wheelSafeAt(q.spawnX, q.spawnY)),
    wheel.filter((q) => room._wheelSafeAt(q.spawnX, q.spawnY)).map((q) => q.id));
  put(m, at(WHEEL_SAFE_R + 40)); put(ps, at(WHEEL_SAFE_R - 60));
  calm(); room._tickMonsters();
  check('safe ground: nobody in the commons is a target, however near (100 px)', m.targetId == null, m.targetId);
  m._aggroOverrideTarget = 'wa'; m._aggroOverrideUntil = Date.now() + 5000;   /* aimed at, never hurt (v2.3.3056: §5d has the real shot) */
  room._tickMonsters();
  check('safe ground: ...not even one it merely turned on, with no damage of theirs on it', m.targetId == null, m.targetId);
  put(m, at(WHEEL_SAFE_R + 40)); put(ps, at(WHEEL_SAFE_R + 140));
  calm(); room._tickMonsters();
  check('safe ground: ...where the same player a step outside it is', m.targetId === 'wa', m.targetId);
  put(m, at(WHEEL_SAFE_R - 30)); put(ps, at(WHEEL_SAFE_R + 70));
  calm(); room._tickMonsters();
  check('safe ground: a monster standing on it gives up its chase, you beside it outside', m.targetId == null, m.targetId);
  /* the one choke point every monster->player hit funnels through */
  ps._zoneEntryGraceUntil = 0; ps.hp = ps.maxHp || 100;
  put(m, at(WHEEL_SAFE_R + 40)); put(ps, at(WHEEL_SAFE_R - 20));
  const hp0 = ps.hp;
  room._monsterStrikePlayer(WHEEL_ZONE, m, 'wa', m.x, m.y);
  check('safe ground: no hit lands on it', ps.hp === hp0, { hp0, hp: ps.hp });
  put(ps, at(WHEEL_SAFE_R + 100));
  room._monsterStrikePlayer(WHEEL_ZONE, m, 'wa', m.x, m.y);
  check('safe ground: ...where the same hit a step outside does', ps.hp < hp0, { hp0, hp: ps.hp });
  ps.hp = ps.maxHp || 100; ps._zoneEntryGraceUntil = Date.now() + 600000;
  m.x = m.spawnX; m.y = m.spawnY; calm();
}

// ── 5d. PROVOKED FROM THE SAFE GROUND (v2.3.3056) ───────────────────────────
// Owner: "make it so monsters can still chase you out of their zones.  I was
// sitting in a safe zone just sniping mummies with magic and they couldn't
// attack."  A monster you HURT, while you are still fighting (dealt damage
// within WHEEL.PROVOKE_MS), follows you onto the safe ground and its blows
// land there, out to WHEEL.PURSUE_LEASH from home; anyone who never hurt it
// stays sheltered; ten quiet seconds and you are sheltered again.
{
  const ps = room.playerState.wa;
  ps.z = WHEEL_ZONE; ps.dead = false; ps.disconnected = false; ps.dying = false;
  ps._zoneEntryGraceUntil = Date.now() + 600000;
  const m = wheel.find((q) => q.home === 'frost');
  const calm = () => {
    room._clearMonsterMove(m);
    m._bwUntil = 0; m._bwTarget = null; m._attackingUntil = 0; m.atkCd = 0;
    m.targetId = null; m._aggroOverrideTarget = null; m._aggroOverrideUntil = 0;
  };
  const ux = m.spawnX - WHEEL_CENTRE[0], uy = m.spawnY - WHEEL_CENTRE[1], ul = Math.hypot(ux, uy);
  const at = (r) => ({ x: WHEEL_CENTRE[0] + (ux / ul) * r, y: WHEEL_CENTRE[1] + (uy / ul) * r });
  const put = (o, p) => { o.x = p.x; o.y = p.y; };
  const shoot = (pid) => {   /* what every player->monster damage path leaves behind */
    if (!m.dmgByPlayer) m.dmgByPlayer = Object.create(null);
    m.dmgByPlayer[pid] = (m.dmgByPlayer[pid] || 0) + 12;
    room.playerState[pid]._lastDealtAt = Date.now();
    m._aggroOverrideTarget = pid; m._aggroOverrideUntil = Date.now() + 10000;
  };
  m.dmgByPlayer = Object.create(null);
  put(m, at(WHEEL_SAFE_R + 300)); put(ps, at(WHEEL_SAFE_R - 200));
  calm(); shoot('wa'); room._tickMonsters();
  check('pursuit: shot from the commons, the monster takes the shooter as its target', m.targetId === 'wa', m.targetId);
  const d0 = Math.hypot(m.x - ps.x, m.y - ps.y);
  for (let i = 0; i < 10; i++) room._tickMonsters();
  check('...and comes for them, toward the safe ground', Math.hypot(m.x - ps.x, m.y - ps.y) < d0, { d0, d: Math.hypot(m.x - ps.x, m.y - ps.y) });
  put(m, at(WHEEL_SAFE_R - 120)); put(ps, at(WHEEL_SAFE_R - 220));
  m.targetId = null; room._tickMonsters();
  check('...and keeps it standing ON the safe ground itself', m.targetId === 'wa', m.targetId);
  /* a bystander in the commons, who never hurt it, stays sheltered */
  room.playerState.wc = { z: WHEEL_ZONE, x: m.x + 40, y: m.y, hp: 100, maxHp: 100, dead: false, dying: false, disconnected: false, _zoneEntryGraceUntil: 0 };
  const hpC = room.playerState.wc.hp;
  room._monsterStrikePlayer(WHEEL_ZONE, m, 'wc', m.x, m.y);
  check('...while a bystander on the safe ground, who never hurt it, takes nothing', room.playerState.wc.hp === hpC, room.playerState.wc.hp);
  delete room.playerState.wc;
  /* the blow lands on the provoker */
  ps._zoneEntryGraceUntil = 0; ps.hp = ps.maxHp || 100;
  const hp0 = ps.hp;
  shoot('wa');
  room._monsterStrikePlayer(WHEEL_ZONE, m, 'wa', m.x, m.y);
  check('pursuit: its hit lands on the one who provoked it, on the safe ground', ps.hp < hp0, { hp0, hp: ps.hp });
  /* a lunge or a slam (telegraph.js) is sheltered and lands by the same rule */
  ps.hp = ps.maxHp || 100;
  ps._lastDealtAt = Date.now() - WHEEL.PROVOKE_MS - 1;
  const t0 = room._telegraphHitPlayer(WHEEL_ZONE, m, 'wa', { dmgMult: 1.5, kind: 'slam' });
  check('...and a slam on the safe ground lands only while they fight (quiet 10 s: nothing)', t0 === 0 && ps.hp === (ps.maxHp || 100), { t0, hp: ps.hp });
  shoot('wa');
  const t1 = room._telegraphHitPlayer(WHEEL_ZONE, m, 'wa', { dmgMult: 1.5, kind: 'slam' });
  check('...(fighting: it lands)', ps.hp < (ps.maxHp || 100), { t1, hp: ps.hp });
  ps.hp = ps.maxHp || 100; ps._zoneEntryGraceUntil = Date.now() + 600000;
  /* the pursuit leash: past CHASE_LEASH it keeps on, past PURSUE_LEASH it gives up */
  const far = (k) => ({ x: m.spawnX - (ux / ul) * k, y: m.spawnY - (uy / ul) * k });
  calm(); shoot('wa');
  put(m, far(WHEEL.CHASE_LEASH + 60)); put(ps, far(WHEEL.CHASE_LEASH + 160));
  room._tickMonsters();
  check(`pursuit: past ${WHEEL.CHASE_LEASH} px from home it keeps after the one who provoked it`, m.targetId === 'wa', m.targetId);
  calm(); shoot('wa');
  put(m, far(WHEEL.PURSUE_LEASH + 60)); put(ps, far(WHEEL.PURSUE_LEASH + 160));
  room._tickMonsters();
  check(`...and gives up past ${WHEEL.PURSUE_LEASH}`, m.targetId == null, m.targetId);
  /* ten quiet seconds: sheltered again */
  calm(); shoot('wa');
  put(m, at(WHEEL_SAFE_R + 60)); put(ps, at(WHEEL_SAFE_R - 60));
  ps._lastDealtAt = Date.now() - WHEEL.PROVOKE_MS - 1;
  m._aggroOverrideUntil = Date.now() - 1;
  room._tickMonsters();
  check(`pursuit: ${WHEEL.PROVOKE_MS / 1000} s without dealing damage, the safe ground shelters them again`, m.targetId == null, m.targetId);
  /* the kill switch puts the old rule back */
  const keep = room._liveFlags;
  room._liveFlags = { ...(keep || {}), wheelpursue: false };
  calm(); shoot('wa'); room._tickMonsters();
  check('kill switch: wheelpursue:false -- even the shooter is sheltered on the safe ground', m.targetId == null, m.targetId);
  room._liveFlags = keep;
  m.dmgByPlayer = Object.create(null); ps._lastDealtAt = 0;
  m.x = m.spawnX; m.y = m.spawnY; calm();
}

// ── 5c. WHAT A PLAYER HEARS ───────────────────────────────────────────────
{
  const join = async (ws, id, x, y, z) => {
    room.sessions.set(ws, baseSession());
    await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: id, protocolVersion: 2, data: { x: 1000, y: 1000, z: 'town' } }));
    await room.webSocketMessage(ws, JSON.stringify({ type: 'move', x, y, z }));
    const ps = room.playerState[id];
    ps._zoneEntryGraceUntil = Date.now() + 600000;   /* about what is heard, not who is hit */
  };
  const mid = (home) => {
    const ms = first.filter((q) => q.home === home);   /* v2.3.3013: the inner end's six */
    return { x: ms.reduce((a, q) => a + q.spawnX, 0) / ms.length, y: ms.reduce((a, q) => a + q.spawnY, 0) / ms.length };
  };
  const heard = (ws) => {
    const ids = new Set();
    for (const t of msgsOfType(ws, 'tick')) for (const list of Object.values(t.monsters || {})) for (const m of list) ids.add(m.id);
    return ids;
  };
  const run = async (ticks) => {
    room.startTickLoop();
    await ticksRun(room, Math.max(1, ticks - 1), room.TICK_RATE * ticks);
    clearInterval(room.tickInterval); room.tickInterval = null;
  };
  for (const q of wheel) { q.x = q.spawnX; q.y = q.spawnY; q.targetId = null; q._wanderPausedUntil = Date.now() + 600000; }
  const f = mid('frost'), e = mid('ember');
  const wsN = fakeWs('near'), wsF = fakeWs('far'), wsT = fakeWs('run');
  await join(wsN, 'hn', f.x, f.y + 60, WHEEL_ZONE);
  await join(wsF, 'hf', 21504, 21792, WHEEL_ZONE);
  room.sessions.set(wsT, baseSession());
  await room.webSocketMessage(wsT, JSON.stringify({ type: 'join', id: 'ht', name: 'ht', protocolVersion: 2, data: { x: 1000, y: 1000, z: 'town' } }));
  const RZ = await openRun(wsT);
  await room.webSocketMessage(wsT, JSON.stringify({ type: 'move', x: 100, y: 100, z: RZ }));
  room.playerState.ht._zoneEntryGraceUntil = Date.now() + 600000;
  /* every monster of both zones moving this tick: the hardest case */
  for (const q of wheel) room._markMonsterDirty(WHEEL_ZONE, q.id);
  const tidal = room._ensureZoneMonsters(RZ);   /* the run's (the name kept from the retired tidal it was) */
  for (const q of tidal) room._markMonsterDirty(RZ, q.id);
  for (const w of [wsN, wsF, wsT]) w.sent.length = 0;
  await run(4);
  const hn = heard(wsN), hf = heard(wsF), ht = heard(wsT);
  const frostIds = first.filter((q) => q.home === 'frost').map((q) => q.id);
  const inReach = (id, pid) => {
    const q = wheel.find((w) => w.id === id), p = room.playerState[pid];
    return !!q && Math.hypot(q.x - p.x, q.y - p.y) <= WHEEL.INTEREST_OUT;
  };
  check('traffic: among Frost Ridge\'s six you hear about each of them', frostIds.every((id) => hn.has(id)), { heard: [...hn] });
  check(`traffic: ...and about none out of reach (${WHEEL.INTEREST_R} px), though all ${wheel.length} moved`, [...hn].every((id) => inReach(id, 'hn')), [...hn].filter((id) => !inReach(id, 'hn')));
  check('traffic: in Brotown\'s square, 3,000 px and more from every one, you hear about none', hf.size === 0, [...hf]);
  check('traffic: an ordinary zone is unchanged -- its player hears every one of its moving monsters, none of the Wheel\'s',
    typeof RZ === 'string' && room.playerState.ht.z === RZ && tidal.length > 0
    && tidal.every((q) => ht.has(q.id)) && [...ht].every((id) => !id.startsWith('wm-')), { RZ, n: ht.size, run: tidal.length });
  /* walk the far one to the Flame Fields' six, none of them moving: they come
     in whole, so none is drawn where it stood when last heard */
  /* (set where they stand: one 3,900 px `move` is a teleport the
     anticheat refuses, and walking there is not what this is about) */
  room.playerState.hf.x = e.x; room.playerState.hf.y = e.y + 60;
  wsF.sent.length = 0;
  await run(3);
  const emberIds = first.filter((q) => q.home === 'ember').map((q) => q.id);
  const he = heard(wsF);
  const whole = msgsOfType(wsF, 'tick').flatMap((t) => (t.monsters && t.monsters[WHEEL_ZONE]) || []).filter((m) => emberIds.includes(m.id));
  check('traffic: walk up to the Flame Fields and its six come in whole, moving or not',
    emberIds.every((id) => he.has(id)) && whole.every((m) => typeof m.x === 'number' && typeof m.y === 'number' && typeof m.hp === 'number' && 'alive' in m),
    { heard: [...he], sample: whole[0] });
  /* out of the Wheel and back: what it had heard is forgotten, and comes in whole again.
     v2.3.4640: out from the safe ground, where the honest ways out are
     (zonejudge.js): home to the square first, and back in there -- then set
     where they stand at the six again, as above */
  const sq = room._wheelArrival();
  room.playerState.hf.x = sq.x; room.playerState.hf.y = sq.y;
  await room.webSocketMessage(wsF, JSON.stringify({ type: 'move', x: 1000, y: 1000, z: 'town' }));
  await run(2);
  const sess = room.sessions.get(wsF);
  check('traffic: leaving the Wheel forgets what you heard there', !sess._wheelSeen, sess._wheelSeen && [...sess._wheelSeen]);
  await room.webSocketMessage(wsF, JSON.stringify({ type: 'move', x: sq.x, y: sq.y, z: WHEEL_ZONE }));
  room.playerState.hf.x = e.x; room.playerState.hf.y = e.y + 60;
  wsF.sent.length = 0;
  await run(3);
  check('traffic: ...so coming back, the six come in whole again', emberIds.every((id) => heard(wsF).has(id)), [...heard(wsF)]);
  for (const w of [wsN, wsF, wsT]) room.sessions.delete(w);
  for (const id of ['hn', 'hf', 'ht']) delete room.playerState[id];
}

// ── 6. THE RANGED CAP ─────────────────────────────────────────────────────
{
  const ps = room.playerState.wa;
  ps.z = WHEEL_ZONE; ps.dead = false;
  ps.rangedWeapon = ps.rangedWeapon || { type: 'bow', tierMult: 1 };
  const m = wheel.find((q) => q.home === 'tidal');
  m.alive = true; m.hp = m.maxHp;
  ps.x = m.x + 9000; ps.y = m.y;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: m.id, zone: WHEEL_ZONE, slot: 'ranged' } }));
  check('ranged: a shot from across the map lands nothing', m.hp === m.maxHp, m.hp);
  ps.x = m.x + 900; ps.y = m.y;
  wsA.sent.length = 0;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'monster_damage', payload: { monsterId: m.id, zone: WHEEL_ZONE, slot: 'ranged' } }));
  check('ranged: one from bow range lands', m.hp < m.maxHp, { hp: m.hp, maxHp: m.maxHp, sent: wsA.sent.map((q) => q.type) });
}

// ── 7. WHAT 'wheel' IS NOT ────────────────────────────────────────────────
{
  check('not: a zone config (no edge to clamp to, nothing to scale)', room._getZoneConfig(WHEEL_ZONE) === null);
  /* v2.3.3012: it has nodes now, but only the baked ones (section 8) -- none
     from the random layout, whose every point of 43,008 px is likely sea */
  check('not: nodes scattered over the map at random', (room._ensureZoneNodes(WHEEL_ZONE) || []).every((n) => /^wn-/.test(n.id)));
  check('not: in ZONES (PvP needs ZONES[z].lawless, so it fails closed)', !Object.prototype.hasOwnProperty.call(ZONES, WHEEL_ZONE));
  check('not: a hub -- it heals at the ordinary rate (no town top-off on the spokes)',
    !['town', 'worldview', 'farm_home'].includes(WHEEL_ZONE));
}

// ── 8. THE RESOURCES (v2.3.3012) ──────────────────────────────────────────
{
  const nodes = room._ensureZoneNodes(WHEEL_ZONE) || [];
  const want = Object.values(WHEEL_NODES).reduce((t, l) => t + l.length, 0);
  check(`nodes: the Wheel grows every baked node (${nodes.length} of ${want})`, want > 100 && nodes.length === want, { got: nodes.length, want });
  check('nodes: ids are unique and say whose they are', new Set(nodes.map((n) => n.id)).size === nodes.length
    && nodes.every((n) => /^wn-[a-z]+-\d+$/.test(n.id) && Object.prototype.hasOwnProperty.call(WHEEL_NODES, n.id.split('-')[1])));
  check('nodes: each is a vein, a tree or a fishing spot, alive, at a tier the worker names',
    nodes.every((n) => ['oreVein', 'tree', 'fishSpot'].includes(n.nodeType) && n.alive === true && n.respawnAt === 0
      && WHEEL.NODE_TIERS.includes(n.tierLvl) && typeof n.x === 'number' && typeof n.y === 'number'));
  const R = (n) => Math.hypot(n.x - WHEEL_CENTRE[0], n.y - WHEEL_CENTRE[1]);
  const area = (n) => n.id.split('-')[1];
  const commons = nodes.filter((n) => area(n) === 'commons'), lands = nodes.filter((n) => area(n) !== 'commons');
  /* "Copper can be in the safe areas around town" */
  check('nodes: the safe ground grows copper, pine and minnows, all three, and no land\'s shard',
    commons.length > 0 && commons.every((n) => n.tierLvl === 1 && !('home' in n) && R(n) < WHEEL_SAFE_R)
    && ['oreVein', 'tree', 'fishSpot'].every((t) => commons.some((n) => n.nodeType === t)),
    commons.map((n) => [n.nodeType, n.tierLvl, n.home, Math.round(R(n))]));
  /* "Iron can be in lvl 1 monster areas ... 'black steel' in like level 10+" */
  check('nodes: every land grows iron and black steel ore, softwood and hardwood, off the safe ground',
    WHEEL.HOMES.every((h) => [6, 11].every((t) => ['oreVein', 'tree'].every((k) =>
      lands.some((n) => n.home === h && n.tierLvl === t && n.nodeType === k))))
    && lands.every((n) => n.home === area(n) && WHEEL.HOMES.includes(n.home) && n.tierLvl !== 1 && R(n) >= WHEEL_SAFE_R));
  check('nodes: and catches fish in some land at each of its tiers (clownfish, trout)',
    [6, 11].every((t) => lands.some((n) => n.nodeType === 'fishSpot' && n.tierLvl === t)));
  /* v2.3.3094: the second stage's (levels 21-40) */
  check('nodes: every land grows titanium and obsidian ore, cedar and maple past level 20',
    WHEEL.HOMES.every((h) => [16, 21].every((t) => ['oreVein', 'tree'].every((k) =>
      lands.some((n) => n.home === h && n.nodeType === k && n.tierLvl === t)))));
  check('nodes: and catches salmon and pike in some land',
    [16, 21].every((t) => lands.some((n) => n.nodeType === 'fishSpot' && n.tierLvl === t)));
  /* the owner: "Make all 8 have fishing spots" */
  check('nodes: every one of the eight lands has fishing',
    WHEEL.HOMES.every((h) => lands.some((n) => n.home === h && n.nodeType === 'fishSpot')),
    Object.fromEntries(WHEEL.HOMES.map((h) => [h, lands.filter((n) => n.home === h && n.nodeType === 'fishSpot').length])));
  /* "the higher lvl resources will be progressively more distant" */
  const med = (t) => { const r = nodes.filter((n) => n.tierLvl === t).map(R).sort((a, b) => a - b); return r[r.length >> 1]; };
  check('nodes: the richer the tier, the farther from town it grows', med(1) < med(6) && med(6) < med(11) && med(11) < med(16) && med(16) < med(21),
    { 1: Math.round(med(1)), 6: Math.round(med(6)), 11: Math.round(med(11)), 16: Math.round(med(16)), 21: Math.round(med(21)) });
  /* the bake keeps nodes apart, across lands too (two lands' bands meet) */
  /* v2.3.7040 (card TRE): the town's and the commons' oaks are pines you cut,
     standing in the clumps the oaks stood in (the old grove's six about 90
     px apart): a pair with a commons pine in it is kept a pine's drawn width
     apart (bake-wheel-spawns.mjs NODE_TREE_APART, 86), every other 160 */
  let close = Infinity, closePine = Infinity;
  const comPine = (n) => n.id.startsWith('wn-commons-') && n.nodeType === 'tree' && n.tierLvl === 1;
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
    if (comPine(nodes[i]) || comPine(nodes[j])) closePine = Math.min(closePine, d); else close = Math.min(close, d);
  }
  check('nodes: no two stand on top of each other, whoever\'s they are (160 px; a commons pine a pine\'s width, 86)', close >= 160 && closePine >= 86,
    { close: Math.round(close), closePine: Math.round(closePine) });
  /* every monster's place stays clear of them */
  const mPts = Object.values(WHEEL_SPAWNS).flatMap((s) => s.points);
  check('nodes: none stands in a monster camp', nodes.every((n) => mPts.every((p) => Math.hypot(p[0] - n.x, p[1] - n.y) >= 300)));

  /* what each harvest is called -- and the forge and the workbench take them */
  const names = {
    'oreVein 1': 'ore_copper_ore', 'oreVein 6': 'ore_iron_ore', 'oreVein 11': 'ore_black_steel_ore',
    'tree 1': 'wood_pine_log', 'tree 6': 'wood_softwood', 'tree 11': 'wood_hardwood',
    'fishSpot 1': 'fish_minnow', 'fishSpot 6': 'fish_clownfish', 'fishSpot 11': 'fish_trout',
    /* v2.3.3094 */
    'oreVein 16': 'ore_titanium_ore', 'oreVein 21': 'ore_obsidian_ore',
    'tree 16': 'wood_cedar_wood', 'tree 21': 'wood_maple_wood',
    'fishSpot 16': 'fish_salmon', 'fishSpot 21': 'fish_pike',
  };
  const got = Object.fromEntries(Object.keys(names).map((k) => { const [t, l] = k.split(' '); return [k, room._harvestInvKey(t, Number(l))]; }));
  check('nodes: each tier\'s harvest has its own name', Object.keys(names).every((k) => got[k] === names[k]), got);
  check('nodes: black steel ore is what the black steel tier forges from (BLACKSMITH_TIERS.steel)',
    'ore_' + BLACKSMITH_TIERS.steel.oreName + '_ore' === room._harvestInvKey('oreVein', 11)
    && 'ore_' + BLACKSMITH_TIERS.iron.oreName + '_ore' === room._harvestInvKey('oreVein', 6)
    && 'ore_' + BLACKSMITH_TIERS.copper.oreName + '_ore' === room._harvestInvKey('oreVein', 1),
    BLACKSMITH_TIERS.steel);
  check('nodes: and each wood what its bow tier is made from',
    ['pine', 'softwood', 'hardwood', 'cedar', 'maple'].every((k, i) => 'wood_' + WOODWORKING_TIERS[k].wood === room._harvestInvKey('tree', [1, 6, 11, 16, 21][i])));
  /* v2.3.3094: and the second stage's ores, the forge's next two metals */
  check('nodes: titanium and obsidian ore are what the titanium and obsidian tiers forge from',
    'ore_' + BLACKSMITH_TIERS.titanium.oreName + '_ore' === room._harvestInvKey('oreVein', 16)
    && 'ore_' + BLACKSMITH_TIERS.obsidian.oreName + '_ore' === room._harvestInvKey('oreVein', 21));

  /* a harvest, end to end, in the Wheel */
  const ps = room.playerState.wa;
  const session = room.sessions.get(wsA);
  ps.z = WHEEL_ZONE; ps.dead = false; ps.disconnected = false;
  ps.inventory = { woodcutting_axe: 1, fishing_pole: 1, mining_pickaxe: 1 };
  ps.lifeSkills = {};
  const shardAsked = [];
  const keepRoll = room._rollHarvestShard;
  room._rollHarvestShard = function (z) { shardAsked.push(z); return 'shard_' + z; };
  const harvest = async (n) => {
    n.alive = true; n.respawnAt = 0;
    ps.x = n.x; ps.y = n.y;
    wsA.sent.length = 0;
    await room.webSocketMessage(wsA, JSON.stringify({ type: 'extraction_start', payload: { nodeId: n.id, zone: WHEEL_ZONE, skill: room._harvestSkillName(n.nodeType) } }));
    const ex = room.extractions.wa;
    if (ex) ex.startedAt = Date.now() - ex.openDelayBase - 500;
    await room.webSocketMessage(wsA, JSON.stringify({ type: 'node_strike', payload: { id: n.id, zone: WHEEL_ZONE, accuracy: 'good' } }));
  };
  const iron = nodes.find((n) => n.home === 'frost' && n.nodeType === 'oreVein' && n.tierLvl === 6);
  await harvest(iron);
  check('harvest: a Wheel vein pays its ore and mining XP, and goes down',
    (ps.inventory.ore_iron_ore || 0) >= 1 && ps.lifeSkills.mining && ps.lifeSkills.mining.xp > 0 && iron.alive === false && iron.respawnAt > Date.now(),
    { inv: ps.inventory, ls: ps.lifeSkills, alive: iron.alive });
  check('harvest: and its land\'s shard, never shard_wheel', shardAsked.join() === 'frost' && (ps.inventory.shard_frost || 0) === 1 && !ps.inventory.shard_wheel,
    { shardAsked, inv: ps.inventory });
  check('harvest: the private credit goes to the harvester', msgsOfType(wsA, 'harvest_credit').length === 1);
  shardAsked.length = 0;
  const minnow = commons.find((n) => n.nodeType === 'fishSpot');
  await harvest(minnow);
  check('harvest: a commons fishing spot pays a minnow and no shard at all', (ps.inventory.fish_minnow || 0) >= 1 && shardAsked.length === 0
    && !Object.keys(ps.inventory).some((k) => k === 'shard_wheel' || k === 'shard_commons'),
    { shardAsked, inv: ps.inventory });
  const black = nodes.find((n) => n.nodeType === 'oreVein' && n.tierLvl === 11);
  /* v2.3.3038: black steel asks Mining 5 (GATHER_REQ_LVL) -- at 4 the worker
     plans nothing and pays nothing, and the vein is left standing */
  ps.lifeSkills.mining = { level: 4, xp: 0 };
  await harvest(black);
  check('level gate: black steel at Mining 4 pays nothing and leaves the vein up',
    !(ps.inventory.ore_black_steel_ore > 0) && black.alive === true && ps.lifeSkills.mining.xp === 0,
    { inv: ps.inventory, alive: black.alive, ls: ps.lifeSkills.mining });
  check('level gate: and the refusal says why', (room._lastStrikeFor('wa') || {}).why === 'skill-too-low'
    && room._lastStrikeFor('wa').need === 5 && room._lastStrikeFor('wa').have === 4, room._lastStrikeFor('wa'));
  check('level gate: no extraction record was planned for it', !room.extractions.wa || room.extractions.wa.nodeId !== black.id);
  ps.lifeSkills.mining = { level: 5, xp: 0 };
  await harvest(black);
  check('harvest: a levels 11-20 vein pays black steel ore at Mining 5', (ps.inventory.ore_black_steel_ore || 0) >= 1, ps.inventory);
  /* iron asks nothing: the owner's "copper and iron where you can mine both" */
  ps.lifeSkills.mining = { level: 1, xp: 0 };
  const ironBefore = ps.inventory.ore_iron_ore || 0;
  await harvest(iron);
  check('level gate: iron still mines at Mining 1', (ps.inventory.ore_iron_ore || 0) > ironBefore, ps.inventory);
  /* clownfish asks Fishing 5, the owner's other named cell */
  const clown = nodes.find((n) => n.nodeType === 'fishSpot' && n.tierLvl === 6);
  ps.lifeSkills.fishing = { level: 4, xp: 0 };
  await harvest(clown);
  check('level gate: a clownfish spot at Fishing 4 pays nothing', !(ps.inventory.fish_clownfish > 0) && clown.alive === true
    && (room._lastStrikeFor('wa') || {}).why === 'skill-too-low', { inv: ps.inventory, last: room._lastStrikeFor('wa') });
  ps.lifeSkills.fishing = { level: 5, xp: 0 };
  await harvest(clown);
  check('level gate: and at Fishing 5 it pays a clownfish', (ps.inventory.fish_clownfish || 0) >= 1, ps.inventory);
  /* the kill switch lifts it */
  const keepGate = room._liveFlags;
  room._liveFlags = { ...(keepGate || {}), gatherreq: false };
  ps.lifeSkills.mining = { level: 1, xp: 0 };
  const blackBefore = ps.inventory.ore_black_steel_ore || 0;
  await harvest(black);
  check('level gate: gatherreq:false lifts it -- black steel at Mining 1 again', (ps.inventory.ore_black_steel_ore || 0) > blackBefore, ps.inventory);
  room._liveFlags = keepGate;
  /* the table: the owner's three cells, and the rule for the rest */
  check('level gate: the table -- copper 1, iron 1, black steel 5; minnow 1, clownfish 5; trout, hardwood 10; pine 1, softwood 5',
    gatherReqLvl('oreVein', 1) === 1 && gatherReqLvl('oreVein', 6) === 1 && gatherReqLvl('oreVein', 11) === 5
    && gatherReqLvl('fishSpot', 1) === 1 && gatherReqLvl('fishSpot', 6) === 5 && gatherReqLvl('fishSpot', 11) === 10
    && gatherReqLvl('tree', 1) === 1 && gatherReqLvl('tree', 6) === 5 && gatherReqLvl('tree', 11) === 10);
  check('level gate: a forged type or tier asks nothing and walks no prototype',
    gatherReqLvl('__proto__', 11) === 1 && gatherReqLvl('constructor', 6) === 1 && gatherReqLvl('oreVein', '__proto__') === 1 && gatherReqLvl('oreVein', 999) === 1);
  room._rollHarvestShard = keepRoll;
  /* a strike from the vein's own spot in another zone is refused: a node is
     its zone's, and the Wheel's ids are not anyone else's */
  ps.z = 'tidal';
  const before = ps.inventory.ore_black_steel_ore;
  black.alive = true;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'node_strike', payload: { id: black.id, zone: WHEEL_ZONE, accuracy: 'good' } }));
  check('harvest: not from another zone', black.alive === true && ps.inventory.ore_black_steel_ore === before);
  ps.z = WHEEL_ZONE;

  /* the wire */
  const wsN = fakeWs('nodes');
  room.sessions.set(wsN, baseSession());
  await room.webSocketMessage(wsN, JSON.stringify({ type: 'join', id: 'wn', name: 'N', protocolVersion: 2, data: { x: 1000, y: 1000, z: 'town' } }));
  const sync = msgsOfType(wsN, 'state_sync')[0];
  check('wire: state_sync advertises caps.wheelnodes', !!(sync && sync.caps && sync.caps.wheelnodes === true), sync && sync.caps && sync.caps.wheelnodes);
  wsN.sent.length = 0;
  await room.webSocketMessage(wsN, JSON.stringify({ type: 'move', x: 21504, y: 21792, z: WHEEL_ZONE }));
  const zs = msgsOfType(wsN, 'zone_state').filter((q) => q.zone === WHEEL_ZONE);
  check('wire: the Wheel\'s zone_state carries every node, a land\'s saying its land',
    zs.length === 1 && Array.isArray(zs[0].nodes) && zs[0].nodes.length === want
    && zs[0].nodes.every((n) => (n.id.startsWith('wn-commons-') ? !('home' in n) : WHEEL.HOMES.includes(n.home))),
    zs[0] && { n: zs[0].nodes && zs[0].nodes.length, first: zs[0].nodes && zs[0].nodes[0] });
  wsN.sent.length = 0;
  await room.webSocketMessage(wsN, JSON.stringify({ type: 'move', x: 1000, y: 1000, z: 'town' }));
  /* another zone's nodes: the snapshot the wire sends on the way in, read
     off its builder (no live place but the Wheel has nodes, and the retired
     meadow is closed to players) */
  const mz = [room._zoneSnapshotWire('meadow')];
  check('wire: every other zone\'s nodes are unchanged -- no home there',
    mz.length === 1 && mz[0].nodes.length > 0 && mz[0].nodes.every((n) => !('home' in n)), mz[0] && mz[0].nodes[0]);

  /* the kill switch */
  const keep = room._liveFlags;
  room._liveFlags = { ...(keep || {}), wheelnodes: false };
  check('kill switch: a Wheel whose nodes spawn after it has none', room._spawnZoneNodes(WHEEL_ZONE).length === 0);
  const wsK = fakeWs('nodekill');
  room.sessions.set(wsK, baseSession());
  await room.webSocketMessage(wsK, JSON.stringify({ type: 'join', id: 'wnk', name: 'NK', protocolVersion: 2, data: { x: 10, y: 10, z: 'town' } }));
  const ksync = msgsOfType(wsK, 'state_sync')[0];
  check('kill switch: and caps.wheelnodes is no longer advertised', !!ksync && !!ksync.caps && ksync.caps.wheelnodes === false, ksync && ksync.caps && ksync.caps.wheelnodes);
  room._liveFlags = keep;
  check('kill switch: off again, the nodes grow', room._spawnZoneNodes(WHEEL_ZONE).length === want);
}

// ── 9. THE SEPARATION SWEEP (v2.3.3013) ──────────────────────────────────
{
  /* the same push as every zone's (index.js): two live monsters' feet within
     22 px are pushed half the overlap each apart; dirty both */
  const mk = (id, x, y, alive = true) => ({ id, x, y, alive });
  const a = mk('sa', 1000, 1000), b = mk('sb', 1010, 1000), far = mk('sf', 1010, 1600), dead = mk('sd', 1005, 1000, false);
  room.dirtyMonsterIds = Object.create(null);
  room._wheelSeparate(WHEEL_ZONE, [a, far, dead, b], 22);
  check('sweep: two monsters 10 px apart are pushed to 22, half each, and marked to send',
    Math.abs(Math.hypot(b.x - a.x, b.y - a.y) - 22) < 1e-9 && Math.abs(a.x - 994) < 1e-9 && Math.abs(b.x - 1016) < 1e-9
    && room.dirtyMonsterIds[WHEEL_ZONE] && room.dirtyMonsterIds[WHEEL_ZONE].has('sa') && room.dirtyMonsterIds[WHEEL_ZONE].has('sb'),
    { a, b });
  check('sweep: one in line on x but 600 px off on y, and a dead one, are left alone',
    far.x === 1010 && far.y === 1600 && dead.x === 1005 && !room.dirtyMonsterIds[WHEEL_ZONE].has('sf') && !room.dirtyMonsterIds[WHEEL_ZONE].has('sd'));
  /* against the loop every other zone runs: a tight knot of 12 (the pack
     round a player), many pairs close at once.  One gentle pass a tick does
     not open a knot in one go -- the loop does not either -- so both run a
     second's worth of ticks, and the knot must open as far either way */
  const knot = () => Array.from({ length: 12 }, (_, i) => mk('k' + i, 5000 + (i % 4) * 9, 5000 + Math.floor(i / 4) * 9));
  const minD = (L) => { let d = Infinity; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) d = Math.min(d, Math.hypot(L[i].x - L[j].x, L[i].y - L[j].y)); return d; };
  const loopPass = (L) => {
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const p = L[i], q = L[j], dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy;
      if (d2 >= 484 || d2 < 0.0001) continue;
      const d = Math.sqrt(d2), push = (22 - d) / 2, ux = dx / d, uy = dy / d;
      p.x -= ux * push; p.y -= uy * push; q.x += ux * push; q.y += uy * push;
    }
  };
  const swept = knot(), looped = knot();
  for (let t = 0; t < 45; t++) { room._wheelSeparate(WHEEL_ZONE, swept, 22); loopPass(looped); }
  const k0 = minD(knot()), kS = minD(swept), kL = minD(looped);
  check(`sweep: a knot of 12 opens in a second of ticks as the loop opens it (closest pair ${k0.toFixed(1)} px -> ${kS.toFixed(1)} swept, ${kL.toFixed(1)} looped)`,
    kS >= 20 && kL >= 20, { k0, kS, kL });
  /* what it is for: the whole monster tick with the Wheel's 384 (v2.3.3093; 192 before) */
  const r2 = new GameRoom(mockState, mockEnv);
  r2._liveFlags = { ...SHORT };
  const ms = r2._ensureZoneMonsters(WHEEL_ZONE);
  r2.playerState.bench = { id: 'bench', z: WHEEL_ZONE, x: CENTRE[0], y: CENTRE[1] + 300, hp: 100, maxHp: 100 };
  for (let i = 0; i < 200; i++) r2._tickMonsters();
  let calls = 0;
  const sep = r2._wheelSeparate;
  r2._wheelSeparate = function (...a2) { calls++; return sep.apply(this, a2); };
  const N = 400, t0 = process.hrtime.bigint();
  for (let i = 0; i < N; i++) r2._tickMonsters();
  const us = Number(process.hrtime.bigint() - t0) / 1e3 / N;
  check(`sweep: the Wheel's monster tick uses it, once a tick (${ms.length} monsters, ${us.toFixed(0)} µs a tick here; ~1,270 µs with every pair)`,
    calls === N && ms.length === 384, { calls, us });
}

// ── 10. A MONSTER NOBODY IS NEAR RESTS (v2.3.3299) ───────────────────────
{
  /* the owner's 5x map is five times the monsters: one no player is within
     WHEEL.REST_REACH squares of WHEEL.REST_CELL px of (3,200 px at least)
     does nothing in a tick -- but still comes back to life on time, and
     finishes anything already in flight first */
  const r3 = new GameRoom(mockState, mockEnv);
  r3._liveFlags = { ...SHORT };
  const ms = r3._ensureZoneMonsters(WHEEL_ZONE);
  const me = ms.find((q) => q.home === 'ember');
  const pr = { id: 'pr', z: WHEEL_ZONE, x: me.x + 600, y: me.y, hp: 100, maxHp: 100, dead: false, disconnected: false,
    _zoneEntryGraceUntil: Date.now() + 600000 };
  r3.playerState.pr = pr;
  const C = WHEEL.REST_CELL, R = WHEEL.REST_REACH;
  const dist = (q) => Math.hypot(q.x - pr.x, q.y - pr.y);
  /* outside every awake square however the squares fall, and inside them */
  const farOf = (L) => L.filter((q) => dist(q) > (R + 1) * C * Math.SQRT2 + 1);
  const nearOf = (L) => L.filter((q) => dist(q) < R * C - 1);
  const wanderNow = () => { for (const q of ms) { q._wanderPausedUntil = 0; q._wanderTx = null; q._wanderTy = null; } };
  wanderNow();
  const at = new Map(ms.map((q) => [q.id, [q.x, q.y]]));
  const moved = (q) => { const p = at.get(q.id); return Math.hypot(q.x - p[0], q.y - p[1]) > 0.5; };
  for (let i = 0; i < 20; i++) r3._tickMonsters();
  const far = farOf(ms), near = nearOf(ms);
  check(`rest: none of the ${far.length} monsters far from the only player moved in 20 ticks, and the tick counts them resting`,
    far.length > 150 && far.every((q) => !moved(q)) && r3._wheelResting >= far.length, { far: far.length, movedFar: far.filter(moved).length, resting: r3._wheelResting });
  check(`rest: the ${near.length} near them wander as before`, near.length > 0 && near.some(moved), { near: near.length, moved: near.filter(moved).length });
  /* back to life on time while resting */
  const dead = far[0];
  dead.alive = false; dead.hp = 0; dead.respawnAt = Date.now() - 1; dead.x = dead.spawnX + 50;
  r3._tickMonsters();
  check('rest: a monster nobody is near still comes back to life on time, whole and at home',
    dead.alive && dead.hp === dead.maxHp && dead.x === dead.spawnX && dead.y === dead.spawnY, { alive: dead.alive, hp: dead.hp });
  /* what is in flight finishes first: a wind-up due, a target */
  const wind = far[1], chased = far[2];
  wind._bwUntil = Date.now() - 1; wind._bwTarget = null; wind._bwKind = 'melee';
  chased.targetId = 'nobody';
  r3._tickMonsters();
  check('rest: a wind-up already due resolves, even with nobody near', !wind._bwUntil, wind._bwUntil);
  check('rest: a monster with a target runs until it lets go of it', chased.targetId == null, chased.targetId);
  /* kept apart only where someone is to see it */
  const fa = far[3], fb = far[4];
  fb.x = fa.x + 5; fb.y = fa.y;
  const na = near[0], nb = near.length > 1 ? near[1] : null;
  if (nb) { nb.x = na.x + 5; nb.y = na.y; nb.targetId = null; }
  r3._tickMonsters();
  check('rest: two resting monsters 5 px apart are left as they are', Math.abs(Math.hypot(fb.x - fa.x, fb.y - fa.y) - 5) < 1e-9);
  check('rest: two awake ones are swept apart as before', !nb || Math.hypot(nb.x - na.x, nb.y - na.y) > 5 + 1e-9);
  fb.x = fb.spawnX; fb.y = fb.spawnY;
  /* the kill switch: everything runs every tick again */
  r3._liveFlags = { ...SHORT, wheelrest: false };
  wanderNow();
  for (const q of ms) at.set(q.id, [q.x, q.y]);
  for (let i = 0; i < 20; i++) r3._tickMonsters();
  const far2 = farOf(ms);
  check('rest: `wheelrest: false` -- far monsters wander again, none rest', far2.filter(moved).length > far2.length / 2 && r3._wheelResting === 0,
    { moved: far2.filter(moved).length, of: far2.length, resting: r3._wheelResting });
  /* what it is for: the tick with the Wheel's 384 and one player in town */
  const bench = (on) => {
    const r4 = new GameRoom(mockState, mockEnv);
    r4._liveFlags = on ? { ...SHORT } : { ...SHORT, wheelrest: false };
    r4._ensureZoneMonsters(WHEEL_ZONE);
    r4.playerState.bench = { id: 'bench', z: WHEEL_ZONE, x: CENTRE[0], y: CENTRE[1] + 300, hp: 100, maxHp: 100 };
    for (let i = 0; i < 200; i++) r4._tickMonsters();
    const N = 400, t0 = process.hrtime.bigint();
    for (let i = 0; i < N; i++) r4._tickMonsters();
    return { us: Number(process.hrtime.bigint() - t0) / 1e3 / N, resting: r4._wheelResting };
  };
  const off = bench(false), on = bench(true);
  check(`rest: with one player in town, ${on.resting} of 384 rest and the monster tick is ${on.us.toFixed(0)} µs (${off.us.toFixed(0)} with none resting)`,
    on.resting > 250 && off.resting === 0, { on, off });
}

// ── 11. THE WHEEL FIVE TIMES LONGER (v2.3.3315) ──────────────────────────
{
  /* the owner: "Maybe 5x larger map is needed" -- "Rebuild for 5x".  A room
     plays the long Wheel (wheelspawns.js) unless `wheel5x: false`, says which
     in caps.wheelsize, and stands LONG.WHEEL_LONG times its homes' spawn lists
     a tier on the long Wheel's places */
  const L = LONG.WHEEL_LONG;
  check(`long: the live tables are the Wheel ${L} times longer, the short ones one zone a tier`, L === 5 && LONG.WHEEL_CENTRE[0] !== CENTRE[0]);
  const r5 = new GameRoom(mockState, mockEnv);
  const w5 = fakeWs('w5');
  r5.sessions.set(w5, { id: null, name: 'Anon', data: {}, rtt: 0, lastPing: 0, lastRecv: Date.now() });
  await r5.webSocketMessage(w5, JSON.stringify({ type: 'join', id: 'w5', name: 'W5', protocolVersion: 2, ws: [1, 5], data: { x: 1000, y: 1000, z: 'town' } }));
  const caps5 = (msgsOfType(w5, 'state_sync')[0] || {}).caps || {};
  check('long: a room with no flags plays it and says so (caps.wheelsize 5)', r5._wheelLongNow() === L && caps5.wheelsize === L, caps5.wheelsize);
  const r1 = new GameRoom(mockState, mockEnv);
  r1._liveFlags = { ...SHORT };
  const w1 = fakeWs('w1');
  r1.sessions.set(w1, { id: null, name: 'Anon', data: {}, rtt: 0, lastPing: 0, lastRecv: Date.now() });
  await r1.webSocketMessage(w1, JSON.stringify({ type: 'join', id: 'w1', name: 'W1', protocolVersion: 2, data: { x: 1000, y: 1000, z: 'town' } }));
  const caps1 = (msgsOfType(w1, 'state_sync')[0] || {}).caps || {};
  check('long: `wheel5x: false` plays the short one and says so (caps.wheelsize 1)', r1._wheelLongNow() === 1 && caps1.wheelsize === 1 && caps1.wheel5x === false, caps1.wheelsize);
  /* the spawn: L times each home's list a tier, on the long Wheel's places */
  const ms = r5._ensureZoneMonsters(WHEEL_ZONE);
  const per = Object.create(null);
  for (const m of ms) { const k = m.home + ':' + (m.tier || 1); per[k] = (per[k] || 0) + 1; }
  const want = (h) => ZONES[h].spawns.reduce((a, sp) => a + (sp.count || 0), 0) * L;
  const offCount = [];
  for (const h of WHEEL.HOMES) for (let t = 1; t <= 8; t++) if (per[h + ':' + t] !== want(h)) offCount.push([h, t, per[h + ':' + t], want(h)]);
  check(`long: ${L} times each land's spawn list in each of its eight stretches (${ms.length} in all)`, offCount.length === 0 && ms.length === 8 * 8 * want('frost'), offCount.slice(0, 4));
  const placeOf = (m) => {
    const at = LONG.WHEEL_SPAWNS[m.home];
    const pts = m.tier ? ((at.deeper || []).find((d) => d.tier === m.tier) || {}).points || [] : at.points;
    return pts.some((p) => p[0] === m.spawnX && p[1] === m.spawnY);
  };
  check('long: every one stands on one of its stretch\'s baked places', ms.every(placeOf), ms.filter((m) => !placeOf(m)).slice(0, 2).map((m) => m.id));
  const ids = new Set(ms.map((m) => m.id));
  check('long: every id its own', ids.size === ms.length);
  const lv = ms.filter((m) => m.tier).every((m) => { const lo = (m.tier - 1) * 5 + 1; return m.level >= lo && m.level <= lo + 4; });
  check('long: each deeper stretch at its own levels', lv);
  const nodes = r5._ensureZoneNodes(WHEEL_ZONE);
  const baked = Object.values(LONG.WHEEL_NODES).reduce((a, l) => a + l.length, 0);
  check(`long: the long Wheel's resources (${nodes.length} of ${baked} baked)`, nodes.length === baked && baked > 1000, { nodes: nodes.length, baked });
  /* the way in: every monster once, in one zone_state.  (Sending only the
     ones in reach needs a message that carries a monster coming into reach
     whole -- a tick carries its place and HP, not what it is -- docs/specs/
     wheel-5x.md "Not in this step".) */
  const zs = r5._zoneSnapshotWire ? JSON.stringify(r5._zoneSnapshotWire(WHEEL_ZONE)) : '';
  check(`long: the way in carries all ${ms.length} in ${(zs.length / 1024).toFixed(0)} KB (under 650)`, zs.length > 0 && zs.length < 650 * 1024, zs.length);
  /* the room keeps the Wheel it spawned, whatever the flag says later */
  r5._liveFlags = { wheel5x: false };
  check('long: a flag thrown after the spawn changes nothing until the room starts again', r5._wheelLongNow() === L && r5._wheelT() === LONG);
  r5._liveFlags = {};
  /* a phone that does not draw the long Wheel (a tab from before it): no
     monster goes after it and No man's land holds no rule for it */
  const stale = { id: 'st', z: WHEEL_ZONE, x: 0, y: 0, hp: 100, maxHp: 100, level: 7, dead: false, disconnected: false, _wheelSizes: null };
  const fresh = { ...stale, id: 'fr', _wheelSizes: [1, 5] };
  r5.playerState.st = stale; r5.playerState.fr = fresh;
  const m0 = ms.find((m) => m.tier === 3);
  for (const p of [stale, fresh]) { p.x = m0.x + 40; p.y = m0.y; }
  check('long: a phone that says it draws it is in step, one that says nothing is not', r5._wheelInStep(fresh) && !r5._wheelInStep(stale)
    && r1._wheelInStep({ _wheelSizes: null }) && r5._wheelInStep({}));
  check('long: ...so no monster is ever after the one out of step', r5._wheelSheltered(m0, 'st', stale.x, stale.y, Date.now()) === true
    && r5._wheelSheltered(m0, 'fr', fresh.x, fresh.y, Date.now()) === false);
  check('long: ...and No man\'s land holds no rule for it (the one in step stands in it)', r5._nmlLevelOf(stale) === 0 && r5._nmlLevelOf(fresh) >= 1,
    { stale: r5._nmlLevelOf(stale), fresh: r5._nmlLevelOf(fresh) });
  delete r5.playerState.st; delete r5.playerState.fr;
  /* resting: everything far from the one player in town */
  r5.playerState.rb = { id: 'rb', z: WHEEL_ZONE, x: LONG.WHEEL_CENTRE[0], y: LONG.WHEEL_CENTRE[1] + 288, hp: 100, maxHp: 100 };
  r5._tickMonsters();
  check(`long: with one player in town, ${r5._wheelResting} of ${ms.length} rest`, r5._wheelResting > ms.length * 0.9, r5._wheelResting);
}

// ── 12. THE FIRST STRETCH CLIMBS 1 TO 5 (v2.3.3320) ───────────────────────
{
  /* the owner: "Yes do smooth 1 to 5" -- on the long Wheel a land's first
     stretch is 5,120 px, and was levels 1-2 all the way, then 6.  It climbs as
     a deeper stretch does now: by the place's depth in its band, 1 to 5 */
  const C = LONG.WHEEL_CENTRE;
  const r12 = new GameRoom(mockState, mockEnv);
  const all = r12._ensureZoneMonsters(WHEEL_ZONE);
  const one = all.filter((m) => !m.tier);
  check('slope: the first stretch\'s levels are the bake\'s tier 1, "Lv 1-5"', WHEEL.FIRST_STRETCH_LEVELS[0] === 1 && WHEEL.FIRST_STRETCH_LEVELS[1] === 5);
  let byDepth = true, why = null;
  for (const m of one) {
    const p = LONG.WHEEL_SPAWNS[m.home].points.find((q) => q[0] === m.spawnX && q[1] === m.spawnY);
    const want = p ? Math.round(1 + Math.max(0, Math.min(1, p[2])) * 4) : -1;
    if (m.level !== want) { byDepth = false; why = { id: m.id, level: m.level, want, p }; break; }
  }
  check(`slope: every one of the ${one.length} at its place's level, 1 at the inner end to 5 at the outer (round(1 + 4 x depth), a deeper stretch's own rule)`,
    one.length === 8 * 6 * LONG.WHEEL_LONG && byDepth, why);
  const each = WHEEL.HOMES.map((h) => [h, [...new Set(one.filter((m) => m.home === h).map((m) => m.level))].sort((a, b) => a - b).join('')]);
  check('slope: every land has all five, 1 to 5', each.every(([, s]) => s === '12345'), each);
  let outward = true, whyOut = null;
  for (const h of WHEEL.HOMES) {
    const mean = (lv) => { const r = one.filter((m) => m.home === h && m.level === lv).map((m) => Math.hypot(m.x - C[0], m.y - C[1])); return r.reduce((a, b) => a + b, 0) / r.length; };
    for (let lv = 2; lv <= 5; lv++) if (!(mean(lv) > mean(lv - 1))) { outward = false; whyOut = { h, lv, at: Math.round(mean(lv)), before: Math.round(mean(lv - 1)) }; }
  }
  check('slope: ...each level further out than the one before, on every spoke', outward, whyOut);
  let next = true, whyNext = null;
  for (const h of WHEEL.HOMES) {
    const top = Math.max(...one.filter((m) => m.home === h).map((m) => m.level));
    const after = Math.min(...all.filter((m) => m.home === h && m.tier === 2).map((m) => m.level));
    if (top !== 5 || after !== 6) { next = false; whyNext = { h, top, after }; }
  }
  check('slope: ...so the next stretch\'s 6 follows a 5, never a 2', next, whyNext);
  let same = true, why3 = null;
  for (const m of one) {
    const z = ZONES[m.home], sp = z.spawns.find((q) => q.arch === m.arch);
    const ref = r12._makeZoneMonster(m.home, z, sp, 'ref', 10, 10, m.level);
    for (const k of ['level', 'hp', 'maxHp', 'dmg', 'xp', 'gold', 'spd', 'variant', 'element', 'arch']) {
      if (ref[k] !== m[k]) { same = false; why3 = { id: m.id, k, got: m[k], want: ref[k] }; }
    }
  }
  check('slope: every stat what its home zone builds at that level (_makeZoneMonster, given the level)', same, why3);
  const s1 = one.find((m) => m.home === 'frost' && m.level === 1), s5 = one.find((m) => m.home === 'frost' && m.level === 5);
  check(`slope: a level-5 snowman is tougher and pays more than a level-1 (hp ${s1 && s1.maxHp} -> ${s5 && s5.maxHp}, hit ${s1 && s1.dmg} -> ${s5 && s5.dmg}, XP ${s1 && s1.xp} -> ${s5 && s5.xp})`,
    !!s1 && !!s5 && s5.maxHp > s1.maxHp && s5.dmg > s1.dmg && s5.xp > s1.xp);
  /* the kill switch, and nothing else moved: the same monsters, in the same
     order, on the same places -- only the first stretch's levels (and the
     stats that follow them) differ */
  const r12off = new GameRoom(mockState, mockEnv);
  r12off._liveFlags = { wheelslope: false };
  const allOff = r12off._ensureZoneMonsters(WHEEL_ZONE);
  const oneOff = allOff.filter((m) => !m.tier);
  check('slope: `wheelslope: false` -- the first stretch at levels 1-2 again, both appearing', oneOff.length === one.length
    && oneOff.every((m) => m.level >= 1 && m.level <= 2) && oneOff.some((m) => m.level === 1) && oneOff.some((m) => m.level === 2), [...new Set(oneOff.map((m) => m.level))]);
  let kept = allOff.length === all.length, whyKept = null;
  for (let i = 0; kept && i < all.length; i++) {
    const a = all[i], b = allOff[i];
    for (const k of ['id', 'home', 'arch', 'variant', 'element', 'spawnX', 'spawnY', 'tier']) if (a[k] !== b[k]) { kept = false; whyKept = { i, k, on: a[k], off: b[k] }; }
    if (a.tier && (a.level !== b.level || a.maxHp !== b.maxHp || a.dmg !== b.dmg)) { kept = false; whyKept = { i, id: a.id, deeper: true }; }
  }
  check(`slope: ...and with it on, the same ${all.length} monsters in the same order on the same places, the deeper stretches untouched`, kept, whyKept);
  /* the short Wheel (the rollback) keeps 1-2: §1's `first` */
  check('slope: the short Wheel (`wheel5x: false`) keeps its first stretch at 1-2, as it was', first.length === 48 && first.every((m) => m.level >= 1 && m.level <= 2));
}

if (failures) { console.log(`\n${failures} TEST(S) FAILED`); process.exit(1); }
console.log('\nwheelzone: all passed');

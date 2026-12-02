/* Instanced-dungeon test (v2.3.1127, PR12).
 * Dungeons used to be 100% client theatre: the client spawned monsters
 * from a config it chose and self-credited completion gold/XP.  The
 * worker now owns the instance ('dungeon:<id>' zone ids riding the
 * normal combat stack -- see src/dungeon.js).  Checks:
 *   1.  caps.dungeon advertised in state_sync.
 *   2.  Forged config fully clamped (waves/level/size/counts/groups/
 *       bossMultiplier/archetype/element) -- monsterLevel capped at the
 *       OWNER's level (GDD §36).
 *   3.  dungeon_started is private, zone is 'dungeon:'-prefixed, wave 1
 *       pre-populated with noRespawn monsters.
 *   4.  One active instance per owner -- while someone is in it (v2.3.3556:
 *       an EMPTY run of yours is ended by a new start, check 11).
 *   5.  Zone-changing into the instance delivers the wave via the
 *       normal zone_state path.
 *   6.  noRespawn guard: killed dungeon monsters stay dead (respawnAt
 *       0) while world monsters still schedule a respawn.
 *   7.  All-dead advances the wave (spawn + zone_state re-push +
 *       dungeon_wave event); _tickMonsters tolerates the instance zone.
 *   8.  Boss spawn: its WHOLE hp x bossMultiplier x party scale (1.6 with
 *       two players inside; v2.3.3556 -- the level's flat was left out of
 *       the multiplying), dmg x1.5, dungeon_boss event, `boss: 1` on the wire.
 *   9.  Completion pays gold/XP to players INSIDE the instance only
 *       (boss formula 30w+2L / 80w+5L), private dungeon_complete.
 *   10. Done instances are swept; no-boss completion uses 20w/50w.
 *   11. Empty instances are swept after EMPTY_SWEEP_MS; v2.3.3556: and a
 *       new start ends your empty run at once (straight back in).
 *   12. Room-wide instance cap; dead players can't start; forged
 *       dungeon_started is not rebroadcast (deny-list).
 * v2.3.1194 boss abilities (handoff item F follow-up):
 *   13. Kit unlock gates by cfg.monsterLevel (5 -> slam+charge;
 *       45 -> +summon+sweep); first cast delayed FIRST_CAST_MS.
 *   14. Telegraph: dungeon_boss_ability phase 'telegraph' to players
 *       inside (v1 AND v2), phase stamped, basic swing suppressed, no
 *       re-telegraph mid-wind-up.
 *   15. Slam execute: damage rides monster_attack via _applyDamage,
 *       clamped to MAX_HIT_PCT of the victim's maxHp (no-oneshot),
 *       cooldown re-armed.
 *   16. Blocked ability: full negation + the standard stamina cost.
 *   17. Charge: armed at execute toward the nearest player, lunges on
 *       subsequent ticks, contact damage stops the lunge.
 *   18. Summon: 2-3 halved-reward noRespawn minions + zone_state
 *       re-push (zone_monsters for v1); at MAX_ALIVE the rotation
 *       skips summon; forged dungeon_boss_ability is deny-listed.
 * v2.3.1199 enrage soft timer (clean redesign of the unported legacy
 * depth-dungeon enrage -- see BOSS_ABILITIES.ENRAGE):
 *   19. Arming: the combat clock starts at the boss's FIRST damage
 *       taken, never at spawn; calm until AFTER_MS elapses.
 *   20. Ramp math: +DMG_STEP of the SPAWN dmg per STEP_MS (never
 *       compounding), capped at DMG_CAP; each stack emits the
 *       existing dungeon_boss_ability type with kind 'enrage'
 *       (no new PRIVILEGED event); silent past the cap.
 *   21. Ability cooldowns shorten by COOLDOWN_MULT while enraged
 *       (the un-enraged cooldown is pinned by check 15).
 *   22. The v2.3.1194 MAX_HIT_PCT no-oneshot clamp stays
 *       authoritative -- enrage inflates dmg BEFORE it, never past it.
 *   23. ENRAGE.ENABLED=false disarms the whole timer (owner knob).
 *   24. v2.3.1215 (item I): per-archetype boss ability kits -- each
 *       archetype leads with its signature ability (swarm summons,
 *       sentinel sweeps, stalker charges) from level 1; level gates
 *       still layer the full rotation on at depth; archetype glyph.
 *   25. v2.3.1217 (item I follow-up): SIPHON -- the first NEW ability
 *       kind since the port.  Hexer's signature life-drain: clamped
 *       single-target hit that heals the boss HEAL_PCT of maxHp on a
 *       landed hit, and a block denies BOTH the hit and the heal.
 *   26. v2.3.1218 (item D follow-up): leader-initiated group entry --
 *       a party LEADER starting a dungeon pulls co-located members into
 *       the same instance (same dungeon_started, no new client code);
 *       members in another zone are left behind, and a non-leader start
 *       pulls nobody.
 *   27. v2.3.3170: a Workshop kill drops no shard named after its instance
 *       (a real zone's and a Wheel monster's kills still drop theirs).
 */
import { GameRoom } from '../src/index.js';
import { BLOCK_COSTS_STAMINA, BLOCK_STAMINA_COST } from '../src/data.js'; /* v2.3.1704: NOT from index.js — see the note on the flag */
import { DUNGEONS, BOSS_ABILITIES } from '../src/dungeon.js';
import { MONSTER_HP_CURVE, MONSTER_DMG_CURVE, monsterHpFlat, DUNGEON_BOSS_UP } from '../src/data.js'; /* v2.3.3055: the dmg curve, the growing flat; v2.3.3540: + the boss at the dungeon's level */

function makeState() {
  const store = new Map();
  return {
    storage: {
      get: async (k) => store.get(k),
      put: async (k, v) => { store.set(k, v); },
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
  };
}
const mockEnv = {
  LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => ({}) }) },
};
function fakeWs(label) {
  return { label, sent: [], send(s) { this.sent.push(JSON.parse(s)); }, close() {} };
}
function msgsOfType(ws, type) { return ws.sent.filter((m) => m.type === type); }

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

const state = makeState();
const room = new GameRoom(state, mockEnv);
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
async function join(ws, id) {
  room.sessions.set(ws, baseSession());
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'T', phrase: 'p-' + id, protocolVersion: 2, data: { x: 0, y: 0, z: 'town' } }));
}
const start = (ws, config) => room.webSocketMessage(ws, JSON.stringify({ type: 'dungeon_start', payload: { config } }));
const move = (ws, z) => room.webSocketMessage(ws, JSON.stringify({ type: 'move', x: 100, y: 100, z }));
/* v2.3.4640: a second player comes into a run by the dungeon_started the
   leader's pull sends them, which gives the run's pass (dungeon.js
   _dungeonPullPartyMembers; zonejudge.js) -- given here as the pull would */
const invite = (pid, z) => room._zonePassGive(room._dungeons.get(z.slice('dungeon:'.length)), pid, Date.now());
const killAll = (zone) => { for (const m of room.monsters[zone]) m.alive = false; };

const wsA = fakeWs('a');
await join(wsA, 'bp_dg_a');
const psA = room.playerState['bp_dg_a'];
psA.level = 5;
psA.coins = 0;

// ── 1. caps ──
const sync = wsA.sent.find((m) => m.type === 'state_sync');
check('state_sync advertises caps.dungeon', sync && sync.caps && sync.caps.dungeon === true, sync && sync.caps);

// ── 2+3. forged config clamped; wave 1 pre-populated ──
wsA.sent.length = 0;
await start(wsA, {
  name: 'x'.repeat(99), waves: 99, monsterLevel: 50, width: 999, height: 1,
  bossMultiplier: 100, hasBoss: true, bossArchetype: 'dragon_god', element: 'nuclear',
  monsters: Array.from({ length: 10 }, () => ({ archetype: 'god_slayer', count: 50, element: 'nuclear' })),
});
let started = msgsOfType(wsA, 'dungeon_started');
check('dungeon_started sent privately', started.length === 1, wsA.sent.map((m) => m.type));
const cfg = started[0].payload.cfg;
const zone = started[0].payload.zone;
check('zone id is dungeon:-prefixed', typeof zone === 'string' && zone.startsWith('dungeon:'), zone);
check('waves clamped to 10', cfg.waves === 10, cfg.waves);
check('monsterLevel capped at OWNER level (GDD §36)', cfg.monsterLevel === 5, cfg.monsterLevel);
check('arena size clamped', cfg.width === 40 && cfg.height === 15, { w: cfg.width, h: cfg.height });
check('bossMultiplier clamped to 8', cfg.bossMultiplier === 8, cfg.bossMultiplier);
check('unknown boss archetype collapses to fodder', cfg.bossArchetype === 'fodder', cfg.bossArchetype);
check('invalid element nulled', cfg.element === null, cfg.element);
check('groups clamped to 4x8 fodder', cfg.monsters.length === 4 && cfg.monsters.every((g) => g.archetype === 'fodder' && g.count === 8 && g.element === null), cfg.monsters);
check('name truncated', cfg.name.length === 24, cfg.name.length);
const wave1 = room.monsters[zone];
check('wave 1 pre-populated (4 groups x 8)', Array.isArray(wave1) && wave1.length === 32, wave1 && wave1.length);
check('dungeon monsters flagged noRespawn, respawnAt 0, alive', wave1.every((m) => m.noRespawn === true && m.respawnAt === 0 && m.alive === true && m.id.startsWith('dm-')));
check('monster level jitter stays in [lvl, lvl+2]', wave1.every((m) => m.level >= 5 && m.level <= 7), wave1.map((m) => m.level).slice(0, 5));

// ── 4. one active instance per owner -- while someone is in it ──
/* v2.3.3556: a run with nobody in it is ended by a new start (straight back
   in, check 11); one with someone inside is still refused.  Inside for this
   check only -- the real way in is the move in check 5. */
psA.z = zone;
wsA.sent.length = 0;
await start(wsA, { waves: 1 });
let errs = msgsOfType(wsA, 'dungeon_error');
check('second start rejected while someone is in your run (already-running)', errs.length === 1 && errs[0].payload.code === 'already-running' && !msgsOfType(wsA, 'dungeon_started').length, errs.map((e) => e.payload));
psA.z = 'town';

// ── 5. zone change delivers the wave via zone_state ──
wsA.sent.length = 0;
await move(wsA, zone);
const zstates = msgsOfType(wsA, 'zone_state');
check('zone_state on entry carries the pre-populated wave', zstates.length === 1 && zstates[0].monsters.length === 32 && zstates[0].zone === zone, zstates.length && zstates[0].monsters.length);
check('ps.z now the instance zone', psA.z === zone, psA.z);
check('_activeZones includes the instance', room._activeZones().has(zone));
let tickCrash = null;
try { room._tickMonsters(); } catch (e) { tickCrash = e; }
check('_tickMonsters tolerates the instance zone', tickCrash === null, tickCrash && tickCrash.message);

// ── 6. noRespawn guard regression ──
const m0 = wave1[0];
m0.dmgByPlayer = { bp_dg_a: m0.maxHp };
m0.hp = 0;
let killCrash = null;
try { room._resolveMonsterKill(zone, m0, 'bp_dg_a', psA, 'sword'); } catch (e) { killCrash = e; }
check('_resolveMonsterKill works in the instance zone', killCrash === null, killCrash && killCrash.message);
check('killed dungeon monster stays dead (respawnAt 0)', m0.alive === false && m0.respawnAt === 0, m0.respawnAt);
const meadow = room._ensureZoneMonsters('meadow');
const wm = meadow[0];
wm.dmgByPlayer = { bp_dg_a: wm.maxHp };
wm.hp = 0;
room._resolveMonsterKill('meadow', wm, 'bp_dg_a', psA, 'sword');
check('world monster still schedules a respawn', wm.alive === false && wm.respawnAt > Date.now(), wm.respawnAt);

// ── 7. all-dead advances the wave ──
killAll(zone);
wsA.sent.length = 0;
room._tickDungeons(Date.now());
let waveEvts = msgsOfType(wsA, 'dungeon_wave');
check('dungeon_wave 2/10 emitted', waveEvts.length === 1 && waveEvts[0].payload.wave === 2 && waveEvts[0].payload.total === 10, waveEvts.map((e) => e.payload));
check('wave 2 spawned (32 fresh alive)', room.monsters[zone].filter((m) => m.alive).length === 32, room.monsters[zone].length);
let push = msgsOfType(wsA, 'zone_state');
check('zone_state re-pushed on wave spawn', push.length === 1 && push[0].monsters.filter((m) => m.alive).length === 32, push.length);

// ── 8. boss spawn with party scaling ──
const wsB = fakeWs('b');
await join(wsB, 'bp_dg_b');
const psB = room.playerState['bp_dg_b'];
psB.coins = 0;
invite('bp_dg_b', zone);
await move(wsB, zone);
const inst = room._dungeons.get(zone.slice('dungeon:'.length));
inst.wave = inst.cfg.waves; // skip the middle waves
killAll(zone);
wsA.sent.length = 0;
wsB.sent.length = 0;
room._tickDungeons(Date.now());
const boss = room.monsters[zone].find((m) => m.id.endsWith('-boss'));
check('boss spawned after final wave', !!boss && boss.alive && inst.bossSpawned === true, boss && boss.id);
// Expected hp: fodder base at the dungeon's level, x mult 8, x 1.6 (two players inside)
// v2.3.1140: HP curve imported (was a hardcoded copy of the pre-BF-1 ramp).
// v2.3.3540: at the dungeon's level (data.js DUNGEON_BOSS_UP 0; it was + 5)
const bossLv = cfg.monsterLevel + DUNGEON_BOSS_UP;
check('the boss is at the dungeon\'s level (DUNGEON_BOSS_UP 0, v2.3.3540)', DUNGEON_BOSS_UP === 0 && !!boss && boss.level === cfg.monsterLevel, boss && { lv: boss.level, cfg: cfg.monsterLevel });
const baseHp = Math.ceil(room._monsterStat(MONSTER_HP_CURVE.base, bossLv, MONSTER_HP_CURVE.ramp, MONSTER_HP_CURVE.plateau, MONSTER_HP_CURVE.endgame) * 0.6);
const baseDmg = Math.ceil(room._monsterStat(MONSTER_DMG_CURVE.base, bossLv, MONSTER_DMG_CURVE.ramp, MONSTER_DMG_CURVE.plateau, MONSTER_DMG_CURVE.endgame) * 0.8);
// v2.3.1346: the flat was added AFTER boss/party multipliers; v2.3.3055: the level's own flat.
// v2.3.3556: the WHOLE health is multiplied -- since v2.3.3055 the flat grows
// with the level and is most of a monster's health, so leaving it out left a
// boss with about a wave monster's health (dungeon.js _dungeonSpawnBoss).
const bossFlat = monsterHpFlat(bossLv);
check('boss hp = its whole hp (base + flat) x mult x party scale 1.6 (v2.3.3556)', boss.hp === Math.ceil((baseHp + bossFlat) * 8 * 1.6) && boss.maxHp === boss.hp, { hp: boss.hp, expected: Math.ceil((baseHp + bossFlat) * 8 * 1.6) });
{
  /* v2.3.3556: ...and the wire says which one is the boss: on it alone */
  const zs = msgsOfType(wsA, 'zone_state').pop();
  const bw = zs && zs.monsters.find((x) => x.id === boss.id);
  check('the re-push says `boss: 1` on the boss and on nothing else (v2.3.3556)', !!bw && bw.boss === 1 && zs.monsters.filter((x) => x.boss).length === 1, zs && zs.monsters.map((x) => [x.id, x.boss]));
  const snap = room._zoneSnapshotWire(zone).monsters;
  check('...and so does the zone snapshot a joiner gets (spawnscale.js monsterSnapWire)', snap.filter((x) => x.boss === 1).length === 1 && snap.find((x) => x.boss === 1).id === boss.id, snap.map((x) => [x.id, x.boss]));
}
/* v2.3.3260: x the one formula's hit multiplier at its level first, as every
   monster is built (oneformula.js _monsterHitStamp) */
const _bossBase = Math.ceil(baseDmg * room._monsterHitK(bossLv));
check('boss dmg = base x 1.5', boss.dmg === Math.ceil(_bossBase * 1.5), { dmg: boss.dmg, expected: Math.ceil(_bossBase * 1.5) });
check('dungeon_boss emitted to both players', msgsOfType(wsA, 'dungeon_boss').length === 1 && msgsOfType(wsB, 'dungeon_boss').length === 1);

// ── 9. completion pays only players inside ──
const wsC = fakeWs('c');
await join(wsC, 'bp_dg_c'); // stays in town
const psC = room.playerState['bp_dg_c'];
psC.coins = 0;
boss.alive = false;
wsA.sent.length = 0; wsB.sent.length = 0; wsC.sent.length = 0;
const xpA = psA.xp || 0, xpB = psB.xp || 0;
room._tickDungeons(Date.now());
const expGold = 30 * cfg.waves + cfg.monsterLevel * 2;
const expXp = 80 * cfg.waves + cfg.monsterLevel * 5;
check('boss-route gold paid to both insiders', psA.coins === expGold && psB.coins === expGold, { a: psA.coins, b: psB.coins, expGold });
check('boss-route xp accumulated', (psA.xp || 0) - xpA === expXp && (psB.xp || 0) - xpB === expXp, { dxpA: (psA.xp || 0) - xpA, expXp });
check('outsider not paid', psC.coins === 0, psC.coins);
check('dungeon_complete private to insiders only', msgsOfType(wsA, 'dungeon_complete').length === 1 && msgsOfType(wsB, 'dungeon_complete').length === 1 && msgsOfType(wsC, 'dungeon_complete').length === 0);
check('completion event carries the totals', msgsOfType(wsA, 'dungeon_complete')[0].payload.gold === expGold && msgsOfType(wsA, 'dungeon_complete')[0].payload.boss === true);
check('instance marked done', inst.state === 'done');
/* v2.3.3540: the clear is RECORDED for each insider (lifeSkills.dungeonClears,
   the Workshop's key) -- the Mayor's "Clear any dungeon" (mayor_3) reads it,
   and only the old phone-run dungeons ever wrote it -- and not for the
   outsider */
check('the clear is recorded for each insider (lifeSkills.dungeonClears.workshop), not the outsider (v2.3.3540)',
  !!(psA.lifeSkills && psA.lifeSkills.dungeonClears && psA.lifeSkills.dungeonClears.workshop === true)
    && !!(psB.lifeSkills && psB.lifeSkills.dungeonClears && psB.lifeSkills.dungeonClears.workshop === true)
    && !(psC.lifeSkills && psC.lifeSkills.dungeonClears && psC.lifeSkills.dungeonClears.workshop),
  { a: psA.lifeSkills && psA.lifeSkills.dungeonClears, c: psC.lifeSkills && psC.lifeSkills.dungeonClears });

// ── 10. done sweep + no-boss completion formula ──
room._tickDungeons(Date.now() + 301000); // past the hard done-linger cap
check('done instance swept (monsters + record)', room.monsters[zone] === undefined && room._dungeons.size === 0, room._dungeons.size);
wsA.sent.length = 0;
await start(wsA, { waves: 2, hasBoss: false, monsters: [{ archetype: 'fodder', count: 1 }] });
const zone2 = msgsOfType(wsA, 'dungeon_started')[0].payload.zone;
await move(wsA, zone2);
killAll(zone2);
room._tickDungeons(Date.now()); // -> wave 2
killAll(zone2);
psA.coins = 0;
wsA.sent.length = 0;
room._tickDungeons(Date.now()); // -> complete
const nb = msgsOfType(wsA, 'dungeon_complete');
/* v2.3.3182: a run of ONE monster a wave pays a quarter of the clear
   (DUNGEONS.CLEAR_FULL_WAVE 4): 10 gold and 25 xp where it paid 40 and 100 */
check('no-boss completion pays 20w gold / 50w xp, x the share of a full wave (one of four: a quarter)', nb.length === 1 && nb[0].payload.gold === 10 && nb[0].payload.xp === 25 && nb[0].payload.boss === false && psA.coins === 10, nb.map((e) => e.payload));
room._tickDungeons(Date.now() + 301000); // sweep it
await move(wsA, 'town');
/* ...and a run of four a wave (or more) pays the whole 20w / 50w */
{
  wsA.sent.length = 0;
  await start(wsA, { waves: 2, hasBoss: false, monsters: [{ archetype: 'fodder', count: 3 }, { archetype: 'brute', count: 1 }] });
  const zf = msgsOfType(wsA, 'dungeon_started')[0].payload.zone;
  await move(wsA, zf);
  killAll(zf); room._tickDungeons(Date.now());
  killAll(zf);
  psA.coins = 0; wsA.sent.length = 0;
  room._tickDungeons(Date.now());
  const full = msgsOfType(wsA, 'dungeon_complete');
  check('v2.3.3182: four monsters a wave pay the whole clear (40 gold / 100 xp)', full.length === 1 && full[0].payload.gold === 40 && full[0].payload.xp === 100 && psA.coins === 40, full.map((e) => e.payload));
  room._tickDungeons(Date.now() + 301000);
  await move(wsA, 'town');
}

// ── 11. empty-instance sweep ──
wsB.sent.length = 0;
await move(wsB, 'town');
await start(wsB, { waves: 1, monsters: [{ archetype: 'fodder', count: 1 }] });
const zone3first = msgsOfType(wsB, 'dungeon_started')[0].payload.zone;
/* v2.3.3556: STRAIGHT BACK IN -- your last run with nobody in it is ended by
   a new start, where the door said "You already have a dungeon running" until
   the sweep below took it a minute later */
wsB.sent.length = 0;
await start(wsB, { waves: 1, monsters: [{ archetype: 'fodder', count: 1 }] });
const again = msgsOfType(wsB, 'dungeon_started')[0];
const zone3 = again && again.payload.zone;
check('v2.3.3556: a new start with your last run EMPTY ends it (its monsters gone) and starts another -- no "already running"',
  !!zone3 && zone3 !== zone3first && room.monsters[zone3first] === undefined && !room._dungeons.has(zone3first.slice('dungeon:'.length))
    && room._dungeons.size === 1 && !msgsOfType(wsB, 'dungeon_error').length,
  { zone3first, zone3, n: room._dungeons.size, errs: msgsOfType(wsB, 'dungeon_error').map((e) => e.payload) });
const now0 = Date.now();
room._tickDungeons(now0); // starts the empty clock (owner never entered)
check('empty instance survives inside the grace window', room._dungeons.size === 1);
room._tickDungeons(now0 + DUNGEONS.EMPTY_SWEEP_MS + 1000);
check('empty instance swept after EMPTY_SWEEP_MS', room._dungeons.size === 0 && room.monsters[zone3] === undefined, room._dungeons.size);

// ── 12. room cap, dead-player gate, deny-list ──
for (let i = 0; i < DUNGEONS.MAX_INSTANCES; i++) {
  room._dungeons.set('fake' + i, { id: 'fake' + i, zone: 'dungeon:fake' + i, ownerId: 'x' + i, state: 'active', cfg: { waves: 1, monsters: [] }, createdAt: Date.now(), emptySince: Date.now() });
}
wsA.sent.length = 0;
await start(wsA, { waves: 1 });
errs = msgsOfType(wsA, 'dungeon_error');
check('room-wide instance cap enforced', errs.length === 1 && errs[0].payload.code === 'room-full', errs.map((e) => e.payload));
for (let i = 0; i < DUNGEONS.MAX_INSTANCES; i++) room._dungeons.delete('fake' + i);

psA.dying = true;
wsA.sent.length = 0;
await start(wsA, { waves: 1 });
errs = msgsOfType(wsA, 'dungeon_error');
check('dying player cannot start', errs.length === 1 && errs[0].payload.code === 'not-now', errs.map((e) => e.payload));
psA.dying = false;

room.eventBuffer.length = 0;
await room.webSocketMessage(wsC, JSON.stringify({ type: 'dungeon_started', payload: { zone: 'dungeon:forged', cfg: {} } }));
check('forged dungeon_started dropped by deny-list', room.eventBuffer.filter((e) => e.type === 'dungeon_started').length === 0, room.eventBuffer.map((e) => e.type));

/* ═══ v2.3.1194: boss abilities (handoff item F follow-up) ═══ */

// ── 13. kit unlock gates ──
psA.level = 45;
wsA.sent.length = 0;
await start(wsA, { waves: 1, hasBoss: true, monsterLevel: 5, monsters: [{ archetype: 'fodder', count: 1 }] });
const zoneL = msgsOfType(wsA, 'dungeon_started')[0].payload.zone;
await move(wsA, zoneL);
killAll(zoneL);
room._tickDungeons(Date.now());
const bossL = room.monsters[zoneL].find((m) => m._dungeonBoss);
check('level-5 boss kit is slam+charge only', !!bossL && bossL._abilities.join(',') === 'slam,charge', bossL && bossL._abilities);
room._dungeonCleanup(room._dungeons.get(zoneL.slice('dungeon:'.length)));
await move(wsA, 'town');

wsA.sent.length = 0;
await start(wsA, { waves: 1, hasBoss: true, monsterLevel: 45, bossArchetype: 'brute', bossMultiplier: 2, monsters: [{ archetype: 'fodder', count: 1 }] });
const zoneB = msgsOfType(wsA, 'dungeon_started')[0].payload.zone;
const instB = room._dungeons.get(zoneB.slice('dungeon:'.length));
await move(wsA, zoneB);
killAll(zoneB);
const tSpawn = Date.now();
room._tickDungeons(tSpawn);
const bossB = room.monsters[zoneB].find((m) => m._dungeonBoss);
check('level-45 boss kit unlocks summon+sweep', !!bossB && bossB._abilities.join(',') === 'slam,charge,summon,sweep', bossB && bossB._abilities);
check('first cast delayed FIRST_CAST_MS after spawn', bossB._nextAbilityAt >= tSpawn + BOSS_ABILITIES.FIRST_CAST_MS - 50, bossB._nextAbilityAt - tSpawn);

// A v1 session inside the same instance: ability notices + summon
// re-push must keep working on the legacy protocol (rule 21).
const wsV1 = fakeWs('v1');
room.sessions.set(wsV1, baseSession());
await room.webSocketMessage(wsV1, JSON.stringify({ type: 'join', id: 'bp_dg_v1', name: 'V1', phrase: 'p-v1', data: { x: 0, y: 0, z: 'town' } }));
invite('bp_dg_v1', zoneB);
await room.webSocketMessage(wsV1, JSON.stringify({ type: 'move', x: 100, y: 100, z: zoneB }));
const psV1 = room.playerState['bp_dg_v1'];
psV1.hp = 500; psV1.maxHp = 500; psV1._zoneEntryGraceUntil = 0;
psV1.x = 100; psV1.y = 100; // far from the boss -- spectator for the AoE checks

// ── 14. telegraph emission + wind-up ──
psA.hp = 500; psA.maxHp = 500; psA.agility = 0;
psA.blocking = false; psA._zoneEntryGraceUntil = 0;
psA.x = bossB.x; psA.y = bossB.y; // in slam range
bossB._nextAbilityAt = 0;
wsA.sent.length = 0; wsV1.sent.length = 0;
const t0 = Date.now();
room._tickDungeons(t0);
let tele = msgsOfType(wsA, 'dungeon_boss_ability');
check('telegraph emitted (slam first in rotation)', tele.length === 1 && tele[0].payload.phase === 'telegraph' && tele[0].payload.ability === 'slam' && tele[0].payload.zone === zoneB, tele.map((e) => e.payload));
check('telegraph reaches the v1 session too', msgsOfType(wsV1, 'dungeon_boss_ability').length === 1);
check('telegraph stamps phase + suppresses the basic swing', bossB._abilityPhase === 'telegraph' && bossB.atkCd >= t0 + BOSS_ABILITIES.TELEGRAPH_MS, { phase: bossB._abilityPhase });
room._tickDungeons(t0 + 10);
check('no re-telegraph mid-wind-up', msgsOfType(wsA, 'dungeon_boss_ability').length === 1);

// ── 15. slam execute: clamp + cooldown ──
bossB.dmg = 99999; // force the no-oneshot clamp (50% of 500 = 250)
room.eventBuffer.length = 0;
wsA.sent.length = 0;
const tExec = t0 + BOSS_ABILITIES.TELEGRAPH_MS + 10;
room._tickDungeons(tExec);
const execEvt = msgsOfType(wsA, 'dungeon_boss_ability');
check('execute event carries phase+range', execEvt.length === 1 && execEvt[0].payload.phase === 'execute' && execEvt[0].payload.ability === 'slam' && execEvt[0].payload.range === BOSS_ABILITIES.SLAM.RANGE, execEvt.map((e) => e.payload));
const slamAtk = room.eventBuffer.filter((e) => e.type === 'monster_attack' && e.payload.monsterId === bossB.id);
/* v2.3.3263: the ability's own 50% rail is the only one (the one formula's
   first cut added a 30% cap on every blow on a player; gone -- "Everything
   is 1 version", oneformula.js) */
check('slam damage rides monster_attack, clamped to 50% maxHp', slamAtk.length === 1 && slamAtk[0].payload.dmgTaken === 250 && psA.hp === 250, { hp: psA.hp, atk: slamAtk.map((a) => a.payload) });
check('out-of-range player untouched by the AoE', psV1.hp === 500, psV1.hp);
check('cooldown re-armed after execute', bossB._abilityPhase === null && bossB._nextAbilityAt >= tExec + BOSS_ABILITIES.COOLDOWN_MS - 5, bossB._nextAbilityAt - tExec);

// ── 16. blocked ability: full negation + stamina cost ──
/* v2.3.6987: the flat cost pinned here is `blockbyhit: false`'s (blockhit.js;
   by the blow when on: block-by-hit.test) */
const _bbh16 = room._liveFlags;
room._liveFlags = Object.assign(Object.create(null), _bbh16 || {}, { blockbyhit: false });
psA.blocking = true; psA.stamina = 100; psA.hp = 500;
bossB._abilityPattern = 0; bossB._nextAbilityAt = 0; bossB.dmg = 40;
const t1 = tExec + 5000;
room._tickDungeons(t1); // telegraph slam
room.eventBuffer.length = 0;
room._tickDungeons(t1 + BOSS_ABILITIES.TELEGRAPH_MS + 10); // execute
const blk = room.eventBuffer.filter((e) => e.type === 'monster_attack' && e.payload.monsterId === bossB.id);
/* v2.3.1704: reads BLOCK_COSTS_STAMINA rather than hardcoding the charge, for
   the same reason the combat-lifecycle twins do — the owner suspended the
   block cost for the demo, so the suite pins whichever mode is shipping and
   flipping the flag back needs no test edit.  The NEGATION is the part that
   must hold either way, and it is asserted either way. */
check(BLOCK_COSTS_STAMINA
  ? 'blocked slam: zero damage + standard stamina drain'
  : 'blocked slam: zero damage, and free to block (v2.3.1704 demo flag)',
  blk.length === 1 && blk[0].payload.blocked === true && blk[0].payload.dmgTaken === 0 && psA.hp === 500
  /* v2.3.3300: the one block cost, BLOCK_STAMINA_COST (10) -- the boss kept
     a literal 15 that v2.3.1731 missed (hit-door.md decision 1) */
  && (BLOCK_COSTS_STAMINA ? psA.stamina === 100 - BLOCK_STAMINA_COST : psA.stamina === 100),
  { stamina: psA.stamina, blk: blk.map((b) => b.payload) });
room._liveFlags = _bbh16;
psA.blocking = false;

// ── 17. charge: lunge + contact damage ──
psA.x = bossB.x + 100; psA.y = bossB.y;
bossB._abilityPattern = 1; bossB._nextAbilityAt = 0; // rotation slot 1 = charge
const t2 = t1 + 10000;
wsA.sent.length = 0;
room._tickDungeons(t2); // telegraph charge
check('charge telegraphed', msgsOfType(wsA, 'dungeon_boss_ability')[0].payload.ability === 'charge');
const t3 = t2 + BOSS_ABILITIES.TELEGRAPH_MS + 10;
room._tickDungeons(t3); // execute -> lunge armed
check('charge armed toward the nearest player', bossB._chargeUntil === t3 + BOSS_ABILITIES.CHARGE.DURATION_MS && bossB._chargeSpeed === bossB.spd * BOSS_ABILITIES.CHARGE.SPEED_MULT && Math.abs(bossB._chargeAngle) < 0.01, { until: bossB._chargeUntil, ang: bossB._chargeAngle });
const hpBeforeCharge = psA.hp;
const bossX0 = bossB.x;
let tc = t3;
for (let i = 0; i < 26 && bossB._chargeUntil; i++) { tc += 22; room._tickDungeons(tc); } // 45Hz ticks
check('charge lunged the boss and landed contact damage', bossB.x > bossX0 + 20 && psA.hp < hpBeforeCharge && bossB._chargeUntil === 0, { moved: Math.round(bossB.x - bossX0), hp: psA.hp, before: hpBeforeCharge });

// ── 18. summon: minions, re-push, cap ──
bossB._abilityPattern = 2; bossB._nextAbilityAt = 0; // rotation slot 2 = summon
const t4 = tc + 10000;
/* v2.3.3182: a boss summons only while it is being fought -- it takes a
   point of damage between two ticks (dungeon.js SUMMON.FOUGHT_MS) */
bossB._hpSeen = bossB.hp; bossB.hp -= 1;
room._tickDungeons(t4); // telegraph summon
wsA.sent.length = 0; wsV1.sent.length = 0;
room._tickDungeons(t4 + BOSS_ABILITIES.TELEGRAPH_MS + 10); // execute
const minions = room.monsters[zoneB].filter((m) => m._bossMinion);
check('summon spawned 2-3 minions at boss level -5, noRespawn', minions.length >= BOSS_ABILITIES.SUMMON.COUNT_MIN && minions.length <= BOSS_ABILITIES.SUMMON.COUNT_MAX && minions.every((mn) => mn.alive && mn.noRespawn === true && mn.level === bossB.level - BOSS_ABILITIES.SUMMON.LEVEL_DELTA), minions.map((mn) => mn.level));
const ctl = room._dungeonMonster(instB, 'swarm', bossB.level - BOSS_ABILITIES.SUMMON.LEVEL_DELTA, null, 'ctl');
check('minion rewards halved vs a real swarm (faucet guard)', minions.every((mn) => mn.xp === Math.max(1, Math.ceil(ctl.xp * BOSS_ABILITIES.SUMMON.REWARD_MULT)) && mn.maxHp === Math.max(1, Math.ceil(ctl.hp * BOSS_ABILITIES.SUMMON.HP_MULT))), { minion: minions[0] && { xp: minions[0].xp, hp: minions[0].maxHp }, ctl: { xp: ctl.xp, hp: ctl.hp } });
const sumExec = msgsOfType(wsA, 'dungeon_boss_ability').filter((e) => e.payload.phase === 'execute');
check('summon execute carries the spawn count', sumExec.length === 1 && sumExec[0].payload.count === minions.length, sumExec.map((e) => e.payload));
check('summon re-pushed zone_state to v2 with the adds', msgsOfType(wsA, 'zone_state').length === 1 && msgsOfType(wsA, 'zone_state')[0].monsters.some((mm) => mm.id.includes('minion')), msgsOfType(wsA, 'zone_state').length);
check('v1 session got the re-push as zone_monsters', msgsOfType(wsV1, 'zone_monsters').length === 1 && msgsOfType(wsV1, 'zone_state').length === 0, wsV1.sent.map((m) => m.type));

// cap: pad live minions to MAX_ALIVE, force the summon slot -- the
// rotation must skip to sweep and spawn nothing.
while (room.monsters[zoneB].filter((m) => m._bossMinion && m.alive).length < BOSS_ABILITIES.SUMMON.MAX_ALIVE) {
  room.monsters[zoneB].push({ id: 'pad-' + Math.random(), _bossMinion: true, alive: true, hp: 1, maxHp: 1, x: 0, y: 0 });
}
bossB._abilityPattern = 2; bossB._nextAbilityAt = 0;
wsA.sent.length = 0;
const t5 = t4 + 10000;
room._tickDungeons(t5);
const teleCap = msgsOfType(wsA, 'dungeon_boss_ability');
check('at the minion cap the rotation skips summon (sweep next)', teleCap.length === 1 && teleCap[0].payload.ability === 'sweep', teleCap.map((e) => e.payload));
const minionCountAtCap = room.monsters[zoneB].filter((m) => m._bossMinion).length;
room._tickDungeons(t5 + BOSS_ABILITIES.TELEGRAPH_MS + 10); // sweep executes
check('no minions past the cap', room.monsters[zoneB].filter((m) => m._bossMinion).length === minionCountAtCap, room.monsters[zoneB].filter((m) => m._bossMinion).length);

// forged ability event is deny-listed (rule 13)
room.eventBuffer.length = 0;
await room.webSocketMessage(wsC, JSON.stringify({ type: 'dungeon_boss_ability', payload: { zone: zoneB, ability: 'slam', phase: 'execute' } }));
check('forged dungeon_boss_ability dropped by deny-list', room.eventBuffer.filter((e) => e.type === 'dungeon_boss_ability').length === 0, room.eventBuffer.map((e) => e.type));

// ── 18b. v2.3.3182: the Workshop is not a private pen ──
// A swarm boss nobody touched summoned 2-3 adds a cast forever (151 in ten
// minutes), and a strong character's level-1 Workshop monsters rolled the
// rare gem and iron drops at the world's full rate.  Self-contained: its own
// run, cleaned up at the end.
{
  room._dungeonCleanup(instB);
  await move(wsA, 'town');
  wsA.sent.length = 0;
  await start(wsA, { waves: 1, hasBoss: true, monsterLevel: 1, bossArchetype: 'swarm', bossMultiplier: 8, monsters: [{ archetype: 'fodder', count: 1 }] });
  const zs = msgsOfType(wsA, 'dungeon_started')[0].payload.zone;
  const instS = room._dungeons.get(zs.slice('dungeon:'.length));
  await move(wsA, zs);
  killAll(zs);
  let t = Date.now();
  room._tickDungeons(t);                           // the boss comes
  const bs = room.monsters[zs].find((m) => m._dungeonBoss);
  check('setup: a swarm boss, whose kit summons from level 1', !!bs && bs._abilities[0] === 'summon', bs && bs._abilities);
  const hold = () => { psA.hp = psA.maxHp = 1e9; psA.dying = false; psA.dead = false; psA.x = 40; psA.y = 40; };
  const minionsNow = () => room.monsters[zs].filter((m) => m._bossMinion).length;
  // ten simulated minutes, nobody touching it, every add killed as it comes
  for (let i = 0; i < 3000; i++) {
    hold();
    t += 200;
    room._tickDungeons(t);
    for (const m of room.monsters[zs]) if (m._bossMinion) m.alive = false;
  }
  check('a boss nobody fights summons nothing in ten minutes (was ~150)', minionsNow() === 0, minionsNow());
  // fought: it summons as ever
  bs._abilityPattern = 0; bs._nextAbilityAt = 0; bs._abilityPhase = null;
  hold();
  bs.hp -= 1;                                      // a point of damage between two ticks
  t += 200; room._tickDungeons(t);                 // telegraph
  t += BOSS_ABILITIES.TELEGRAPH_MS + 10; hold(); room._tickDungeons(t);   // execute
  const fought = minionsNow();
  check('...hurt, it summons as before', fought >= BOSS_ABILITIES.SUMMON.COUNT_MIN && fought <= BOSS_ABILITIES.SUMMON.COUNT_MAX, fought);
  check('...and keeps count of what it summoned', bs._summoned === fought, bs._summoned);
  // the total: at most MAX_TOTAL for one boss
  for (const m of room.monsters[zs]) if (m._bossMinion) m.alive = false;
  bs._summoned = BOSS_ABILITIES.SUMMON.MAX_TOTAL - 1;
  bs._abilityPattern = 0; bs._nextAbilityAt = 0; bs._abilityPhase = null;
  hold(); bs.hp -= 1;
  t += 6000; room._tickDungeons(t);
  t += BOSS_ABILITIES.TELEGRAPH_MS + 10; hold(); room._tickDungeons(t);
  check('one short of its total, it summons just one more', minionsNow() === fought + 1 && bs._summoned === BOSS_ABILITIES.SUMMON.MAX_TOTAL, { minions: minionsNow(), summoned: bs._summoned });
  for (const m of room.monsters[zs]) if (m._bossMinion) m.alive = false;
  bs._abilityPattern = 0; bs._nextAbilityAt = 0; bs._abilityPhase = null;
  hold(); bs.hp -= 1;
  wsA.sent.length = 0;
  t += 6000; room._tickDungeons(t);
  const tele = msgsOfType(wsA, 'dungeon_boss_ability').filter((e) => e.payload.phase === 'telegraph');
  check('...and at its total, a hurt boss skips summon in its turn', tele.length === 1 && tele[0].payload.ability !== 'summon' && minionsNow() === fought + 1, tele.map((e) => e.payload.ability));
  check('the total is fifteen times the live cap', BOSS_ABILITIES.SUMMON.MAX_TOTAL === 15 * BOSS_ABILITIES.SUMMON.MAX_ALIVE && BOSS_ABILITIES.SUMMON.FOUGHT_MS === 15000);

  // the flat drops: a level-1 Workshop monster for a level-45 claimant
  const scaleFn = typeof room._workshopDropScale === 'function';
  check('a Workshop run\'s flat drops are scaled (_workshopDropScale)', scaleFn);
  const sc = (zone, lvl) => (scaleFn ? room._workshopDropScale(zone, { level: lvl }, ['bp_dg_a']) : 1);
  check('...a level-1 monster, a level-45 player: 1/45 of the chance', Math.abs(sc(zs, 1) - 1 / 45) < 1e-9, sc(zs, 1));
  check('...a monster at the player\'s own level: the whole chance', sc(zs, 45) === 1 && sc(zs, 50) === 1, [sc(zs, 45), sc(zs, 50)]);
  check('...outside the Workshop (the world) always the whole chance', sc('meadow', 1) === 1 && sc('wheel', 1) === 1);
  room._dungeons.set('wheelx', { id: 'wheelx', zone: 'dungeon:wheelx', state: 'active', cfg: { home: 'frost', monsters: [], waves: 1 } });
  check('...and in a Wheel dungeon (the world\'s own content) too', sc('dungeon:wheelx', 1) === 1);
  check('a Wheel dungeon\'s clear is never cut', !room._dungeonClearShare || room._dungeonClearShare({ home: 'frost', monsters: [{ count: 1 }] }) === 1);
  room._dungeons.delete('wheelx');
  // end to end: the same roll that drops everything at the world's rate
  // drops nothing from that level-1 Workshop monster
  const mon = room._dungeonMonster(instS, 'fodder', 1, null, 'drop-test');
  const rnd = Math.random;
  Math.random = () => 0.001;   // under the gem's 1/200 and each iron piece's 1/500
  let pileW = null, pileM = null;
  try {
    pileW = room._spawnLootForKill(zs, mon, 'bp_dg_a', ['bp_dg_a'], { bp_dg_a: mon.gold });
    const monMeadow = { ...mon, id: 'mw-drop-test', x: 100, y: 100 };
    if (!room.loot.meadow) room.loot.meadow = [];
    pileM = room._spawnLootForKill('meadow', monMeadow, 'bp_dg_a', ['bp_dg_a'], { bp_dg_a: mon.gold });
  } finally { Math.random = rnd; }
  check('the world drops the gem and the iron on that roll', !!pileM && pileM.gem === 'rare_gem' && Array.isArray(pileM.armor) && pileM.armor.length >= 1, pileM && { gem: pileM.gem, armor: pileM.armor, weapon: pileM.weapon && pileM.weapon.name });
  check('...a level-1 Workshop monster for a level-45 player drops neither (main: both)', !!pileW && !pileW.gem && !pileW.armor && !(pileW.weapon && pileW.weapon.gearBase === 'iron'), pileW && { gem: pileW.gem, armor: pileW.armor, weapon: pileW.weapon && pileW.weapon.name });

  room._dungeonCleanup(instS);
  psA.hp = psA.maxHp = 500;
  await move(wsA, 'town');
}

/* ═══ v2.3.1199: enrage soft timer (anti-stall; clean redesign of the
   legacy depth-dungeon enrage that v2.3.1194 deliberately left
   unported) ═══ */
const E = BOSS_ABILITIES.ENRAGE;

// ── 19. arming: combat clock starts at first damage, not spawn ──
room._dungeonCleanup(instB);
await move(wsA, 'town');
wsA.sent.length = 0;
await start(wsA, { waves: 1, hasBoss: true, monsterLevel: 5, bossArchetype: 'brute', bossMultiplier: 2, monsters: [{ archetype: 'fodder', count: 1 }] });
const zoneE = msgsOfType(wsA, 'dungeon_started')[0].payload.zone;
await move(wsA, zoneE);
killAll(zoneE);
const tE = Date.now();
room._tickDungeons(tE); // spawns the boss
const bossE = room.monsters[zoneE].find((m) => m._dungeonBoss);
bossE._nextAbilityAt = Infinity; // freeze the cast machine -- enrage ticks independently of it
psA.x = bossE.x + 500; psA.y = bossE.y; // out of every AoE
wsA.sent.length = 0;
room._tickDungeons(tE + E.AFTER_MS + E.STEP_MS); // way past AFTER_MS, boss untouched
check('full-HP boss never enrages (clock arms on first damage, not spawn)',
  !bossE._combatSince && !bossE._enrageStacks && msgsOfType(wsA, 'dungeon_boss_ability').length === 0,
  { since: bossE._combatSince, stacks: bossE._enrageStacks });
bossE.hp -= 1; // first damage taken
const tHit = tE + E.AFTER_MS + E.STEP_MS + 1000;
room._tickDungeons(tHit);
check('combat clock stamped on the first-damage tick', bossE._combatSince === tHit, bossE._combatSince - tHit);
room._tickDungeons(tHit + E.AFTER_MS - 1000);
check('still calm just before AFTER_MS', !bossE._enrageStacks, bossE._enrageStacks);

// ── 20. ramp math + cap ──
const dmg0 = bossE.dmg;
wsA.sent.length = 0;
room._tickDungeons(tHit + E.AFTER_MS + 10);
check('enrage arms at stack 1 (+DMG_STEP dmg off the spawn value)',
  bossE._enrageStacks === 1 && bossE.dmg === Math.ceil(dmg0 * (1 + E.DMG_STEP)),
  { stacks: bossE._enrageStacks, dmg: bossE.dmg, dmg0 });
const enrEvts = msgsOfType(wsA, 'dungeon_boss_ability');
check('enrage rides the EXISTING dungeon_boss_ability type (kind enrage, no new PRIVILEGED event)',
  enrEvts.length === 1 && enrEvts[0].payload.ability === 'enrage' && enrEvts[0].payload.phase === 'execute'
    && enrEvts[0].payload.stacks === 1 && enrEvts[0].payload.pct === 10 && enrEvts[0].payload.zone === zoneE,
  enrEvts.map((e) => e.payload));
room._tickDungeons(tHit + E.AFTER_MS + 2 * E.STEP_MS + 10);
check('+DMG_STEP per STEP_MS, never compounding',
  bossE._enrageStacks === 3 && bossE.dmg === Math.ceil(dmg0 * (1 + Math.min(E.DMG_CAP, 3 * E.DMG_STEP))),
  { stacks: bossE._enrageStacks, dmg: bossE.dmg });
wsA.sent.length = 0;
room._tickDungeons(tHit + E.AFTER_MS + 50 * E.STEP_MS);
check('ramp capped at DMG_CAP (+50%)',
  bossE._enrageStacks === Math.round(E.DMG_CAP / E.DMG_STEP) && bossE.dmg === Math.ceil(dmg0 * (1 + E.DMG_CAP)),
  { stacks: bossE._enrageStacks, dmg: bossE.dmg });
room._tickDungeons(tHit + E.AFTER_MS + 51 * E.STEP_MS);
check('no event spam past the cap', msgsOfType(wsA, 'dungeon_boss_ability').length === 1, msgsOfType(wsA, 'dungeon_boss_ability').length);

// ── 21. cooldown shortening while enraged ──
// (the un-enraged COOLDOWN_MS re-arm is pinned by check 15 above)
psA.hp = 500; psA.maxHp = 500; psA.blocking = false; psA.agility = 0; psA._zoneEntryGraceUntil = 0;
bossE._abilityPattern = 0; bossE._nextAbilityAt = 0; bossE._chargeUntil = 0;
const tCd = tHit + E.AFTER_MS + 60 * E.STEP_MS;
room._tickDungeons(tCd); // telegraph slam (psA parked out of range)
const tCdExec = tCd + BOSS_ABILITIES.TELEGRAPH_MS + 10;
room._tickDungeons(tCdExec); // execute -> cooldown re-armed
const shortCd = Math.round(BOSS_ABILITIES.COOLDOWN_MS * E.COOLDOWN_MULT);
check('enraged ability cooldown shortened by COOLDOWN_MULT',
  bossE._nextAbilityAt === tCdExec + shortCd && shortCd < BOSS_ABILITIES.COOLDOWN_MS,
  { got: bossE._nextAbilityAt - tCdExec, want: shortCd });

// ── 22. the v2.3.1194 no-oneshot clamp survives enrage ──
psA.x = bossE.x; psA.y = bossE.y; psA.hp = 500;
bossE.dmg = 99999; // enraged AND absurd -- MAX_HIT_PCT must still cap the hit
bossE._abilityPattern = 0; bossE._nextAbilityAt = 0;
const tCl = tCd + 60000;
room._tickDungeons(tCl); // telegraph slam
room.eventBuffer.length = 0;
room._tickDungeons(tCl + BOSS_ABILITIES.TELEGRAPH_MS + 10); // execute
const clampAtk = room.eventBuffer.filter((e) => e.type === 'monster_attack' && e.payload.monsterId === bossE.id);
check('MAX_HIT_PCT clamp still authoritative under enrage (250 = 50% of 500)',
  clampAtk.length === 1 && clampAtk[0].payload.dmgTaken === 250 && psA.hp === 250,
  { hp: psA.hp, atk: clampAtk.map((a) => a.payload) });

// ── 23. owner kill switch ──
BOSS_ABILITIES.ENRAGE.ENABLED = false;
delete bossE._combatSince;
bossE._enrageStacks = 0;
delete bossE._enrageBaseDmg;
bossE._nextAbilityAt = Infinity; bossE._abilityPhase = null; bossE._pendingAbility = null;
bossE.hp = bossE.maxHp - 10; // damaged -- would arm the clock if enabled
const tOff = tCl + 120000;
room._tickDungeons(tOff);
room._tickDungeons(tOff + E.AFTER_MS + E.STEP_MS);
check('ENRAGE.ENABLED=false disarms the whole timer (owner tuning knob)',
  !bossE._combatSince && !bossE._enrageStacks, { since: bossE._combatSince, stacks: bossE._enrageStacks });
BOSS_ABILITIES.ENRAGE.ENABLED = true;
room._dungeonCleanup(room._dungeons.get(zoneE.slice('dungeon:'.length)));

// ── 24. v2.3.1215 (item I): per-archetype ability kits ──
// The kit builder is pure -- unit-test it directly across archetypes.
check('swarm boss summons from level 1 (signature)', room._dungeonBossKit('swarm', 5).join(',') === 'summon,slam', room._dungeonBossKit('swarm', 5));
check('sentinel boss sweeps from level 1 (signature)', room._dungeonBossKit('sentinel', 5).join(',') === 'sweep,slam', room._dungeonBossKit('sentinel', 5));
check('stalker boss leads with charge', room._dungeonBossKit('stalker', 5).join(',') === 'charge,slam', room._dungeonBossKit('stalker', 5));
check('hexer boss is a caster kit (summon+sweep+siphon)', room._dungeonBossKit('hexer', 5).join(',') === 'summon,sweep,siphon', room._dungeonBossKit('hexer', 5));
check('brute (and unknown) fall back to the legacy slam+charge', room._dungeonBossKit('brute', 5).join(',') === 'slam,charge' && room._dungeonBossKit('nonsense', 5).join(',') === 'slam,charge', room._dungeonBossKit('nonsense', 5));
check('level gates still layer onto an archetype kit (no dup)', room._dungeonBossKit('swarm', 45).join(',') === 'summon,slam,sweep', room._dungeonBossKit('swarm', 45));
check('a high-level sentinel converges to the full rotation', room._dungeonBossKit('sentinel', 45).join(',') === 'sweep,slam,summon', room._dungeonBossKit('sentinel', 45));
// Integration: a spawned swarm boss carries the summon kit + its glyph.
psA.level = 45;
await start(wsA, { waves: 1, hasBoss: true, monsterLevel: 5, bossArchetype: 'swarm', monsters: [{ archetype: 'fodder', count: 1 }] });
const zoneK = msgsOfType(wsA, 'dungeon_started').slice(-1)[0].payload.zone;
await move(wsA, zoneK);
killAll(zoneK);
room._tickDungeons(Date.now());
const bossK = room.monsters[zoneK].find((m) => m._dungeonBoss);
check('spawned swarm boss has the summon kit + spider glyph',
  !!bossK && bossK._abilities[0] === 'summon' && bossK.emoji === '🕷', bossK && { ab: bossK._abilities, e: bossK.emoji });
room._dungeonCleanup(room._dungeons.get(zoneK.slice('dungeon:'.length)));

// ── 25. v2.3.1217 (item I follow-up): SIPHON life-drain ──
psA.level = 45;
await start(wsA, { waves: 1, hasBoss: true, monsterLevel: 5, bossArchetype: 'hexer', bossMultiplier: 2, monsters: [{ archetype: 'fodder', count: 1 }] });
const zoneS = msgsOfType(wsA, 'dungeon_started').slice(-1)[0].payload.zone;
const instS = room._dungeons.get(zoneS.slice('dungeon:'.length));
await move(wsA, zoneS);
killAll(zoneS);
room._tickDungeons(Date.now());
const bossS = room.monsters[zoneS].find((m) => m._dungeonBoss);
check('spawned hexer boss carries siphon in its kit', !!bossS && bossS._abilities.includes('siphon'), bossS && bossS._abilities);
// Isolate siphon: force the rotation to it, park the player in range,
// deep-wound the boss so it has full headroom to heal.
bossS._abilities = ['siphon'];
bossS._abilityPattern = 0; bossS._nextAbilityAt = 0; bossS._abilityPhase = null;
bossS.dmg = 99999;                    // force the MAX_HIT_PCT clamp (250 = 50% of 500)
bossS.hp = bossS.maxHp - 100000;      // deep wound -> heal lands at the full HEAL_PCT
psA.hp = 500; psA.maxHp = 500; psA.agility = 0; psA.blocking = false; psA._zoneEntryGraceUntil = 0;
psA.x = bossS.x; psA.y = bossS.y;     // in siphon range
const tS0 = Date.now() + 100000;
wsA.sent.length = 0;
room._tickDungeons(tS0);              // telegraph siphon
const teleS = msgsOfType(wsA, 'dungeon_boss_ability').filter((e) => e.payload.ability === 'siphon' && e.payload.phase === 'telegraph');
check('siphon telegraphed with its range',
  teleS.length === 1 && teleS[0].payload.range === BOSS_ABILITIES.SIPHON.RANGE, teleS.map((e) => e.payload));
const hpBossBefore = bossS.hp;
const expHeal = Math.ceil(bossS.maxHp * BOSS_ABILITIES.SIPHON.HEAL_PCT);
wsA.sent.length = 0;
room._tickDungeons(tS0 + BOSS_ABILITIES.TELEGRAPH_MS + 10); // execute
const sipExec = msgsOfType(wsA, 'dungeon_boss_ability').filter((e) => e.payload.ability === 'siphon' && e.payload.phase === 'execute');
check('siphon hits (clamped) and heals the boss on a landed hit',
  sipExec.length === 1 && psA.hp === 250 && sipExec[0].payload.heal === expHeal && bossS.hp === hpBossBefore + expHeal,
  { hp: psA.hp, heal: sipExec[0] && sipExec[0].payload.heal, bossHp: bossS.hp, before: hpBossBefore, expHeal });
// Block denies BOTH the hit and the heal.
psA.blocking = true; psA.stamina = 100; psA.hp = 500;
bossS._abilityPattern = 0; bossS._nextAbilityAt = 0; bossS._abilityPhase = null;
const hpBossPreBlock = bossS.hp;
const tS1 = tS0 + 50000;
room._tickDungeons(tS1);                                    // telegraph
room._tickDungeons(tS1 + BOSS_ABILITIES.TELEGRAPH_MS + 10); // execute
check('blocked siphon denies both the hit and the heal',
  psA.hp === 500 && bossS.hp === hpBossPreBlock, { hp: psA.hp, bossHp: bossS.hp, pre: hpBossPreBlock });
psA.blocking = false;
room._dungeonCleanup(instS);

// ── 26. v2.3.1218 (item D follow-up): leader-initiated group dungeon entry ──
const wsL = fakeWs('L'); await join(wsL, 'bp_pg_L');   // leader
const wsM = fakeWs('M'); await join(wsM, 'bp_pg_M');   // co-located member
const wsN = fakeWs('N'); await join(wsN, 'bp_pg_N');   // member who wanders off
const psL = room.playerState['bp_pg_L'], psN = room.playerState['bp_pg_N'];
psL.level = 10;
// Form a 3-player party (L leader) via the real invite/accept handshake.
await room.webSocketMessage(wsL, JSON.stringify({ type: 'party_invite', payload: { target: 'bp_pg_M' } }));
await room.webSocketMessage(wsM, JSON.stringify({ type: 'party_accept', payload: { target: 'bp_pg_L' } }));
await room.webSocketMessage(wsL, JSON.stringify({ type: 'party_invite', payload: { target: 'bp_pg_N' } }));
await room.webSocketMessage(wsN, JSON.stringify({ type: 'party_accept', payload: { target: 'bp_pg_L' } }));
const pg = room._partyOf('bp_pg_L');
check('party formed with L as leader (3 members)', !!pg && pg.leader === 'bp_pg_L' && pg.members.length === 3, pg && { leader: pg.leader, n: pg.members.length });
// N wanders to another zone; L + M stay together in town.
psN.z = 'meadow';
wsL.sent.length = 0; wsM.sent.length = 0; wsN.sent.length = 0;
await start(wsL, { waves: 1, hasBoss: false, monsters: [{ archetype: 'fodder', count: 1 }] });
const zoneG = msgsOfType(wsL, 'dungeon_started').slice(-1)[0].payload.zone;
const mStarted = msgsOfType(wsM, 'dungeon_started');
check('co-located member pulled into the leader\'s instance',
  mStarted.length === 1 && mStarted[0].payload.zone === zoneG && !!mStarted[0].payload.cfg && mStarted[0].payload.wave === 1,
  mStarted.map((e) => e.payload && e.payload.zone));
check('member in another zone is NOT pulled', msgsOfType(wsN, 'dungeon_started').length === 0, msgsOfType(wsN, 'dungeon_started').length);
room._dungeonCleanup(room._dungeons.get(zoneG.slice('dungeon:'.length)));
// Leader-only: a non-leader (M) starting pulls nobody, even co-located.
psN.z = 'town';
wsL.sent.length = 0; wsN.sent.length = 0;
await start(wsM, { waves: 1, hasBoss: false, monsters: [{ archetype: 'fodder', count: 1 }] });
const zoneG2 = msgsOfType(wsM, 'dungeon_started').slice(-1)[0].payload.zone;
check('non-leader start pulls nobody (leader-initiated only)',
  msgsOfType(wsL, 'dungeon_started').length === 0 && msgsOfType(wsN, 'dungeon_started').length === 0,
  { L: msgsOfType(wsL, 'dungeon_started').length, N: msgsOfType(wsN, 'dungeon_started').length });
room._dungeonCleanup(room._dungeons.get(zoneG2.slice('dungeon:'.length)));

/* ── 27. v2.3.3170: a Workshop kill drops no shard named after its instance ──
 * A Workshop monster dies in 'dungeon:<instance id>' with no `home`, so the
 * 10% shard roll minted 'shard_dungeon:<id>': not an item, a new key every
 * run, bought by Diego at his empty-pile price every time.  The roll is
 * forced to land (Math.random 0) so every kill below answers the question;
 * the controls show a real zone's kill and a Wheel monster's still drop
 * their land's shard. */
{
  const wsS = fakeWs('shards');
  await join(wsS, 'bp_dg_shards');
  const psS = room.playerState['bp_dg_shards'];
  psS.level = 5;
  wsS.sent.length = 0;
  await start(wsS, { waves: 1, monsterLevel: 1, hasBoss: false, monsters: [{ archetype: 'fodder', count: 4 }] });
  const zoneS = msgsOfType(wsS, 'dungeon_started')[0]?.payload?.zone;
  check('setup: a Workshop run for the shard check', typeof zoneS === 'string' && zoneS.startsWith('dungeon:') && (room.monsters[zoneS] || []).length === 4, zoneS);
  const realRandom = Math.random;
  Math.random = () => 0;                       // every roll lands, the shard's included
  let piles;
  try {
    piles = (room.monsters[zoneS] || []).map((m) => room._spawnLootForKill(zoneS, m, 'bp_dg_shards', ['bp_dg_shards'], { bp_dg_shards: 1 }));
    const meadowPile = room._spawnLootForKill('meadow', { id: 'm-shard-ctl', arch: 'fodder', level: 1, gold: 5, x: 0, y: 0 }, 'bp_dg_shards', ['bp_dg_shards'], { bp_dg_shards: 1 });
    const wheelPile = room._spawnLootForKill('wheel', { id: 'wm-shard-ctl', arch: 'fodder', level: 1, gold: 5, x: 0, y: 0, home: 'frost' }, 'bp_dg_shards', ['bp_dg_shards'], { bp_dg_shards: 1 });
    check('control: a kill in a real zone still drops that zone\'s shard', meadowPile && meadowPile.shard === 'shard_meadow', meadowPile && meadowPile.shard);
    check('control: a Wheel monster still drops its land\'s shard', wheelPile && wheelPile.shard === 'shard_frost', wheelPile && wheelPile.shard);
  } finally {
    Math.random = realRandom;
  }
  const shards = piles.filter(Boolean).map((p) => p.shard);
  check('a Workshop kill drops no shard named after its instance',
    piles.length === 4 && shards.every((s) => s == null), shards);
  for (const z of [zoneS, 'meadow', 'wheel']) {
    if (room.loot[z]) room.loot[z] = room.loot[z].filter((p) => !String(p.lootId).includes('shard-ctl') && p.zone !== zoneS);
  }
  room._dungeonCleanup(room._dungeons.get(zoneS.slice('dungeon:'.length)));
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);

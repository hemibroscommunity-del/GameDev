/* Duel machine test (v2.3.1121, PR6 of the heavy-systems plan).
 * Checks:
 *   1. Handshake: wager challenge -> accept escrows BOTH wagers, records
 *      the persisted pot, registers the damage-gate pair, annotates the
 *      relayed accept (settled + authoritative wager).
 *   2. Forged/unmatched accepts are dropped; accept can't inflate the
 *      wager beyond the challenged number.
 *   3. Accepter who can't afford the wager -> decline both, challenger's
 *      already-taken wager refunded.
 *   4. Clean duel kill resolves: winner takes the pot, escrow record
 *      cleaned, consent pair cleared, duel_end emitted, and the death
 *      is flagged no-pile/no-wipe.
 *   5. Death to a MONSTER mid-duel resolves the pot to the opponent but
 *      is NOT protected (pile + wipe apply).
 *   6. Disconnect grace: rejoin inside 15s keeps the duel; grace expiry
 *      forfeits the pot to the opponent.  v2.3.1175: both players away
 *      hold independent clocks (one rejoin can't erase the other's
 *      forfeit timer); both expired -> the first leaver loses.
 *   7. Stale-escrow sweep refunds both after a "deploy wipe", but never
 *      refunds on top of an already-paid pot.
 *   8. Zero-wager duels create no escrow and resolve cleanly.
 *   9. v2.3.1302 PvP resolution tuning: ranged/staff `kind` unlocks the
 *      projectile-scale range cap (the "only melee hurts in duels" bug),
 *      damage is 0.5x-scaled + def-mitigated (no one-shots), legacy
 *      payloads (no kind) keep the tight 250 melee clamp, and
 *      out-of-range hits of either kind are still rejected.
 *  15. v2.3.3168: nobody pays a stake they were not shown (a plain
 *      duel_request carries none; a stake raised before the press is
 *      refused).
 *  16. v2.3.3168: a duel kill scores no clan war and claims no bounty,
 *      driven through _handlePlayerDeath.
 */
import { GameRoom } from '../src/index.js';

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

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS', name); }
  else { failures++; console.log('FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}

const state = makeState();
/* v2.3.3321: §16 makes two clans to prove a duel kill scores no clan war --
   clans are parties now (clanparty.js), so the room runs with the switch that
   keeps them, `clanparty: false` (nothing else here reads it) */
state._store.set('liveflags', { clanparty: false });
const room = new GameRoom(state, mockEnv);
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
async function join(ws, id) {
  room.sessions.set(ws, baseSession());
  await room.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'T', phrase: 'p-' + id, data: { x: 0, y: 0, z: 'town' } }));
}
const chalMsg = (target, wager) => ({ type: 'duel_wager_request', payload: { target, fromName: 'A', wager } });
const acceptMsg = (target, wager) => ({ type: 'duel_accept', payload: { target, wager } });

const wsA = fakeWs('a'); const wsB = fakeWs('b');
await join(wsA, 'bp_duel_a');
await join(wsB, 'bp_duel_b');
const psA = room.playerState['bp_duel_a'];
const psB = room.playerState['bp_duel_b'];
psA.coins = 100; psB.coins = 100;
psA.inventory = { wood: 3 }; psB.inventory = { fish: 2 };

// ── 2 (first): forged accept with no challenge ──
const forged = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 50));
check('forged accept dropped', forged === null);

// ── 1. handshake with wager ──
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 40));
const acc = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 9999)); // accepter echoes an inflated number
check('accept relays settled with the CHALLENGED wager', acc && acc.payload.settled === true && acc.payload.wager === 40, acc && acc.payload);
check('both wagers escrowed', psA.coins === 60 && psB.coins === 60, { a: psA.coins, b: psB.coins });
const duel = room._duelFor('bp_duel_a');
check('duel active with persisted escrow record', duel && duel.wager === 40 && state._store.has('duelEscrow:' + duel.id), duel);
check('damage-gate pair registered', room._pvpAllowed('bp_duel_a', 'bp_duel_b', 'town') === true);

// ── 4. clean duel kill ──
room.eventBuffer.length = 0;
psB.hp = 0;
room._handlePlayerDeath(psB, 'bp_duel_b', 'pvp:bp_duel_a');
await new Promise((r) => setTimeout(r, 20)); // fire-and-forget pot settle
check('winner takes the pot', psA.coins === 60 + 80, psA.coins);
check('clean duel kill spawns no pile and keeps inventory', Object.keys(psB.inventory).length === 1 && psB.inventory.fish === 2, psB.inventory);
// v2.3.1616: ...and it must SURVIVE THE RESPAWN.  _tickPlayerRespawn wipes the
// inventory again five seconds later as defence-in-depth, and that second wipe
// was unconditional -- so a duel kill kept the bag for exactly the length of
// this assertion and then lost it.  Checking only the line above is why the
// suite stayed green while every real duel loser was robbed.
psB.respawnAt = Date.now() - 1;
room._tickPlayerRespawn();
check('a duel loser still has their bag AFTER respawning', psB.inventory.fish === 2, psB.inventory);
check('respawn cleared the one-shot exemption flag', psB._deathKeepsBag === undefined && psB._duelDeathKeepsBag === undefined, psB._deathKeepsBag);
// An ORDINARY death still wipes on respawn -- the exemption is duel-only.
psB.inventory = { fish: 2 };
psB.hp = 0; psB.dying = false; psB.dead = false;
room._handlePlayerDeath(psB, 'bp_duel_b', 'monster:m1');
check('a monster death still wipes the bag at death', Object.keys(psB.inventory).length === 0, psB.inventory);
psB.inventory = { fish: 2 };            // re-seed to prove the respawn wipe still fires
psB.respawnAt = Date.now() - 1;
room._tickPlayerRespawn();
check('a monster death still wipes the bag on respawn', Object.keys(psB.inventory).length === 0, psB.inventory);
psB.hp = psB.maxHp || 100; psB.dying = false; psB.dead = false;
check('escrow record cleaned after settle', !state._store.has('duelEscrow:' + duel.id));
check('duel_end emitted', room.eventBuffer.some((e) => e.type === 'duel_end' && e.payload.winner === 'bp_duel_a' && e.payload.how === 'kill'), room.eventBuffer.map((e) => e.type));
check('consent pair cleared on resolution', room._pvpAllowed('bp_duel_a', 'bp_duel_b', 'town') === false);

// reset for next rounds
psB.dying = false; psB.dead = false; psB.hp = 100;

// ── 3. accepter can't afford ──
psB.coins = 5;
const coinsA3 = psA.coins;
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 50));
room.eventBuffer.length = 0;
const accPoor = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 50));
await new Promise((r) => setTimeout(r, 10));
check('poor accepter declines both, challenger refunded', accPoor === null && psA.coins === coinsA3 && room.eventBuffer.filter((e) => e.type === 'duel_decline').length === 2, { coins: psA.coins, buf: room.eventBuffer.map((e) => e.type) });

// ── 5. monster death mid-duel: pot to opponent, NOT protected ──
psB.coins = 100;
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 10));
await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 10));
const coinsA5 = psA.coins;
room.eventBuffer.length = 0;
psB.hp = 0;
room._handlePlayerDeath(psB, 'bp_duel_b', 'monster:fodder');
await new Promise((r) => setTimeout(r, 20));
check('monster death mid-duel forfeits the pot', psA.coins === coinsA5 + 20, psA.coins);
check('monster death mid-duel is a normal death (inventory wiped)', Object.keys(psB.inventory).length === 0, psB.inventory);
psB.dying = false; psB.dead = false; psB.hp = 100;

// ── 6. disconnect grace ──
psB.coins = 100;
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 10));
await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 10));
const duel6 = room._duelFor('bp_duel_a');
room._duelOnDisconnect('bp_duel_b');
check('disconnect arms the grace window', duel6.away['bp_duel_b'] > Date.now());
room._duelOnRejoin('bp_duel_b');
check('rejoin inside grace keeps the duel', duel6.away['bp_duel_b'] === undefined && room._duelFor('bp_duel_a') === duel6);
// v2.3.1175: both players away tracks BOTH clocks (the old single-slot
// awayId let the second disconnect overwrite the first).
room._duelOnDisconnect('bp_duel_b');
room._duelOnDisconnect('bp_duel_a');
check('both disconnects hold independent clocks', duel6.away['bp_duel_a'] > Date.now() && duel6.away['bp_duel_b'] > Date.now(), duel6.away);
room._duelOnRejoin('bp_duel_a');
check('one rejoin leaves the other clock armed', duel6.away['bp_duel_a'] === undefined && duel6.away['bp_duel_b'] > Date.now(), duel6.away);
duel6.away['bp_duel_b'] = Date.now() - 1;
const coinsA6 = psA.coins;
room.eventBuffer.length = 0;
room._tickDuels(Date.now());
await new Promise((r) => setTimeout(r, 20));
check('grace expiry forfeits to the opponent', psA.coins === coinsA6 + 20 && room.eventBuffer.some((e) => e.type === 'duel_end' && e.payload.how === 'forfeit'), { coins: psA.coins });

// ── 6b. both clocks expired: the earlier deadline (first leaver) loses ──
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 10));
await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 10));
const duel6b = room._duelFor('bp_duel_a');
duel6b.away = { bp_duel_a: Date.now() - 5000, bp_duel_b: Date.now() - 1 }; // A left first
room.eventBuffer.length = 0;
room._tickDuels(Date.now());
await new Promise((r) => setTimeout(r, 20));
check('double-away forfeit goes against the first leaver', room.eventBuffer.some((e) => e.type === 'duel_end' && e.payload.how === 'forfeit' && e.payload.loser === 'bp_duel_a' && e.payload.winner === 'bp_duel_b'), room.eventBuffer.map((e) => e.payload));

// ── 6c. hostile join id: '__proto__' still gets a working forfeit clock ──
// away is null-prototype (see _makeDuel) -- on a plain {} this
// assignment would silently no-op via the inherited accessor, the
// clock would never arm, and the duel would stick forever.
room._duels.set('dproto', room._makeDuel({ id: 'dproto', a: '__proto__', b: 'bp_duel_a', wager: 0, startedAt: Date.now() }));
room._duelOnDisconnect('__proto__');
const dproto = room._duels.get('dproto');
check('null-proto away map arms a clock for a __proto__ id', typeof dproto.away['__proto__'] === 'number' && Object.keys(dproto.away).length === 1, Object.keys(dproto.away));
room._duels.delete('dproto');

// ── 7. stale-escrow sweep ──
// Simulate a deploy: escrow record persisted, in-memory duel map gone.
state._store.set('duelEscrow:dead-duel', { a: 'bp_duel_a', b: 'bp_duel_b', wager: 15, startedAt: Date.now() - 999999 });
const coinsA7 = psA.coins; const coinsB7 = psB.coins;
room._lastDuelSweep = 0;
await room._duelEscrowSweep();
check('orphaned escrow refunds both', psA.coins === coinsA7 + 15 && psB.coins === coinsB7 + 15, { a: psA.coins, b: psB.coins });
check('orphaned record deleted', !state._store.has('duelEscrow:dead-duel'));
// Already-paid pot: stamp the pot opId, then plant a stale record.
await room._opStamp('duelpot:paid-duel');
state._store.set('duelEscrow:paid-duel', { a: 'bp_duel_a', b: 'bp_duel_b', wager: 500, startedAt: Date.now() - 999999 });
const coinsA7b = psA.coins;
room._lastDuelSweep = 0;
await room._duelEscrowSweep();
check('sweep never refunds a settled pot', psA.coins === coinsA7b && !state._store.has('duelEscrow:paid-duel'), psA.coins);

// ── 7b. v2.3.3185: a restart at ANY write of a duel's start loses no stake ──
// A storage where every write made in one synchronous run commits as one
// batch, as a Durable Object's does, and the room dies before batch `crashAt`
// (that batch and every later one are lost).  The duel's start took a's
// stake, then b's, then wrote the escrow record the restart sweep refunds
// from -- so a restart between them kept a stake no record named.  For every
// batch of the accept: crash there, restart on what was written, sweep, and
// both players must have their 100 back -- never less, never more.
{
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const mkBatchState = (seed) => {
    const store = new Map(seed ? [...seed].map(([k, v]) => [k, clone(v)]) : []);
    let pending = null, batches = 0, crashAt = Infinity, dead = false;
    const commit = () => {
      const w = pending; pending = null;
      const n = batches++;
      if (dead || n >= crashAt) { dead = true; return; }
      for (const [op, k, v] of w) { if (op === 'put') store.set(k, v); else store.delete(k); }
    };
    const write = (op, k, v) => {
      if (!pending) { pending = []; queueMicrotask(commit); }
      pending.push([op, k, clone(v)]);
    };
    const view = (k) => {
      if (pending) for (let i = pending.length - 1; i >= 0; i--) if (pending[i][1] === k) return pending[i][0] === 'put' ? clone(pending[i][2]) : undefined;
      return clone(store.get(k));
    };
    return {
      _store: store,
      batches: () => batches,
      crashAt(n) { crashAt = n; },
      storage: {
        get: async (k) => view(k),
        put: async (k, v) => {
          if (k && typeof k === 'object') { for (const [kk, vv] of Object.entries(k)) write('put', kk, vv); return; }
          write('put', k, v);
        },
        delete: async (k) => { for (const x of (Array.isArray(k) ? k : [k])) write('del', x); return true; },
        list: async (opts) => { const out = new Map(); for (const [k, v] of store) if (!opts?.prefix || k.startsWith(opts.prefix)) out.set(k, clone(v)); return out; },
      },
      getWebSockets: () => [],
      acceptWebSocket: () => {},
    };
  };
  const settleIo = () => new Promise((r) => setTimeout(r, 5));
  const joinOn = async (rm, ws, id) => {
    rm.sessions.set(ws, baseSession());
    await rm.webSocketMessage(ws, JSON.stringify({ type: 'join', id, name: 'T', phrase: 'p-' + id, data: { x: 0, y: 0, z: 'town' } }));
  };
  const A = 'bp_duel_ra', B = 'bp_duel_rb';
  /* the world before: two players with 100 each, written */
  const s0 = mkBatchState();
  const r0 = new GameRoom(s0, mockEnv);
  await joinOn(r0, fakeWs('a0'), A); await joinOn(r0, fakeWs('b0'), B);
  r0.playerState[A].coins = 100; r0.playerState[B].coins = 100;
  r0._saveRpg(A, r0.playerState[A]); r0._saveRpg(B, r0.playerState[B]);
  await settleIo();
  const seed = s0._store;
  const lost = [];
  let acceptBatches = 0;
  for (let k = 0; k <= 8; k++) {
    const s1 = mkBatchState(seed);
    const r1 = new GameRoom(s1, mockEnv);
    await joinOn(r1, fakeWs('a1'), A); await joinOn(r1, fakeWs('b1'), B);
    await settleIo();
    const before = s1.batches();
    s1.crashAt(before + k);
    await r1._interceptDuel(A, chalMsg(B, 40));
    await r1._interceptDuel(B, acceptMsg(A, 40));
    await settleIo();
    acceptBatches = Math.max(acceptBatches, s1.batches() - before);
    /* the restart: a new room on what was written; the record aged past the
       sweep's wait, the sweep run */
    const s2 = mkBatchState(s1._store);
    for (const [kk, v] of s2._store) if (kk.startsWith('duelEscrow:')) s2._store.set(kk, { ...v, startedAt: 0 });
    const r2 = new GameRoom(s2, mockEnv);
    await joinOn(r2, fakeWs('a2'), A); await joinOn(r2, fakeWs('b2'), B);
    r2._lastDuelSweep = 0;
    await r2._duelEscrowSweep();
    await settleIo();
    const ca = r2.playerState[A].coins, cb = r2.playerState[B].coins;
    if (ca !== 100 || cb !== 100) lost.push({ crashAt: k, a: ca, b: cb });
  }
  check('a restart at any write of a duel\'s start leaves both players their 100 after the sweep (none lost, none doubled)', lost.length === 0, lost);
  check('...the stakes and the record go out as ONE write', acceptBatches === 1, acceptBatches);
}

// ── 8. zero-wager duel ──
await room._interceptDuel('bp_duel_a', { type: 'duel_request', payload: { target: 'bp_duel_b', fromName: 'A' } });
const accFree = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 0));
const duel8 = room._duelFor('bp_duel_a');
check('zero-wager duel activates with no escrow record', accFree && duel8 && duel8.wager === 0 && ![...state._store.keys()].some((k) => k === 'duelEscrow:' + duel8.id), duel8);
psB.hp = 0; psB.dying = false; psB.dead = false;
room._handlePlayerDeath(psB, 'bp_duel_b', 'pvp:bp_duel_a');
check('zero-wager duel resolves cleanly on kill', room._duelFor('bp_duel_a') === null);

// ── 9. PvP attack resolution: kind-aware range + scaled/mitigated damage (v2.3.1302) ──
/* v2.3.3260: §9-10 pin the CLAIM's arithmetic (the phone's dmgBase x 0.5 x
   def, the claim's crit, the special lane by the phone's word), which is the
   old path's -- `pvpbalance: false`.  The new path (the worker's own roll,
   the paid special, one sword hit a swing, the cap) is pvp-balance.test.mjs;
   the geometry below (range, kind, single target, died) is shared code. */
room._liveFlags = { pvpbalance: false, clanparty: false };   /* v2.3.3321: clanparty kept off (the room's own flags, above) */
// Fresh zero-wager duel to re-arm the consent pair after section 8 resolved it.
psB.dying = false; psB.dead = false; psB.hp = 100; psB.maxHp = 100;
await room._interceptDuel('bp_duel_a', { type: 'duel_request', payload: { target: 'bp_duel_b', fromName: 'A' } });
await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 0));
check('pvp: consent pair armed for resolution tests', room._pvpAllowed('bp_duel_a', 'bp_duel_b', 'town') === true);
// Deterministic setup: no crit (critChance 0), no dodge (agility 0, no
// defenseSpec), no grace window, def 100 -> mitigation exactly 0.5.
const sessA = { id: 'bp_duel_a', name: 'A', rtt: 0 };
psA.x = 0; psA.y = 0; psA.dying = false; psA.dead = false;
psB.x = 600; psB.y = 0; psB.z = psA.z;
psB.agility = 0; psB.dodging = false; psB.blocking = false;
psB._zoneEntryGraceUntil = 0; psB.def = 100;
room.stateHistory['bp_duel_b'] = []; // force current-state fallback
/* v2.3.1306: ranged/staff kind is honored only when the server knows
   the matching weapon; give A both so the §9 geometry checks still
   exercise the widened caps. */
psA.rangedWeapon = { type: 'bow', tierMult: 1 };
(psA.inventory || (psA.inventory = {})).arrows = 1000;  /* v2.3.7200 (card ARW): a bow shoots arrows from the bag */
psA.staffWeapon = { type: 'staff', tierMult: 1 };
/* v2.3.1306: back-to-back resolves in these tests would trip the new
   per-pair cadence floor — clear the lanes before each landed hit. */
const freshLanes = () => { room._pvpHitLanes = new Map(); };
const pvpAtk = (over) => { freshLanes(); return { dmgBase: 20, critChance: 0, angle: 0, arc: 0.9, ...over }; };

// 9a. ranged kind at projectile distance (600px) lands — the exact case
// the flat 250 clamp used to reject silently.
room.eventBuffer.length = 0;
room._resolvePvPAttack(sessA, pvpAtk({ kind: 'ranged', range: 660 }));
const hit9a = room.eventBuffer.find((e) => e.type === 'pvp_hit');
check('ranged kind lands at 600px', !!hit9a, room.eventBuffer.map((e) => e.type));
// 9b. damage is 0.5x scaled AND def-mitigated: 20 * 0.5 * 100/(100+100) = 5.
check('pvp damage scaled + def-mitigated (20 -> 5 at def 100)', hit9a && hit9a.payload.dmgTaken === 5 && psB.hp === 95, hit9a && hit9a.payload);
// 9c. no one-shot at representative stats: a special+crit-sized dmgBase
// (200 raw, the old lethal case) leaves a 100-hp target alive.
psB.hp = 100;
room.eventBuffer.length = 0;
room._resolvePvPAttack(sessA, pvpAtk({ kind: 'ranged', range: 660, dmgBase: 200, special: true }));
check('old one-shot dmgBase no longer lethal', psB.hp > 0, psB.hp);
// 9d. legacy payload (no kind) keeps the tight melee clamp: same 600px
// distance is rejected.
room.eventBuffer.length = 0;
room._resolvePvPAttack(sessA, pvpAtk({ range: 660 }));
check('legacy no-kind payload still clamped to melee 250', !room.eventBuffer.some((e) => e.type === 'pvp_hit'), room.eventBuffer.map((e) => e.type));
// 9e. legacy payload in melee reach still lands (byte-identical gate).
psB.x = 100; psB.hp = 100;
room.eventBuffer.length = 0;
room._resolvePvPAttack(sessA, pvpAtk({ range: 250 }));
check('legacy payload lands in melee reach, scaled', room.eventBuffer.some((e) => e.type === 'pvp_hit' && e.payload.dmgTaken === 5), room.eventBuffer.map((e) => e.payload));
// 9f. ranged kind beyond the 950 projectile cap is rejected (anticheat
// ceiling intact — kind widens the clamp, it doesn't remove it).
psB.x = 1200; psB.hp = 100;
room.eventBuffer.length = 0;
room._resolvePvPAttack(sessA, pvpAtk({ kind: 'ranged', range: 5000 }));
check('ranged kind still capped at 950', !room.eventBuffer.some((e) => e.type === 'pvp_hit'), room.eventBuffer.map((e) => e.type));
// 9g. zero def -> scale only: 20 * 0.5 = 10.
psB.x = 300; psB.hp = 100; psB.def = 0;
room.eventBuffer.length = 0;
room._resolvePvPAttack(sessA, pvpAtk({ kind: 'staff', range: 360 }));
check('def 0 takes scale-only damage (20 -> 10)', room.eventBuffer.some((e) => e.type === 'pvp_hit' && e.payload.dmgTaken === 10), room.eventBuffer.map((e) => e.payload));

// ── 10. v2.3.1306 hardening (repo-review of v2.3.1302) ──
// 10a. spoofed def past DEF_CAP gains nothing: effDef 150 -> 20*0.5*(100/250)=4.
psB.x = 300; psB.hp = 100; psB.def = 1e9;
room.eventBuffer.length = 0;
room._resolvePvPAttack(sessA, pvpAtk({ kind: 'ranged', range: 360 }));
check('spoofed def clamped at DEF_CAP (1e9 -> same as 150)', room.eventBuffer.some((e) => e.type === 'pvp_hit' && e.payload.dmgTaken === 4), room.eventBuffer.map((e) => e.payload));
psB.def = 0;
// 10b. kind:'ranged' without a server-known ranged weapon falls back to
// the melee clamp — the 600px forgery is rejected.
psB.x = 600;
const savedBow = psA.rangedWeapon; psA.rangedWeapon = null;
room.eventBuffer.length = 0;
room._resolvePvPAttack(sessA, pvpAtk({ kind: 'ranged', range: 660 }));
check('weaponless ranged kind clamped to melee 250', !room.eventBuffer.some((e) => e.type === 'pvp_hit'), room.eventBuffer.map((e) => e.type));
psA.rangedWeapon = savedBow;
// 10c. cadence floor: second normal hit inside 300ms on the same pair drops.
psB.x = 100; psB.hp = 100;
room.eventBuffer.length = 0;
freshLanes();
room._resolvePvPAttack(sessA, { dmgBase: 20, critChance: 0, angle: 0, arc: 0.9, range: 250 });
room._resolvePvPAttack(sessA, { dmgBase: 20, critChance: 0, angle: 0, arc: 0.9, range: 250 });
check('cadence floor drops the immediate second hit', room.eventBuffer.filter((e) => e.type === 'pvp_hit').length === 1, room.eventBuffer.map((e) => e.type));
// 10d. special lane allows a 3-bolt burst, drops the 4th.
psB.hp = 100;
room.eventBuffer.length = 0;
freshLanes();
for (let i = 0; i < 4; i++) room._resolvePvPAttack(sessA, { dmgBase: 20, critChance: 0, angle: 0, arc: 0.9, range: 360, kind: 'staff', special: true });
check('special lane: 3 bolts land, 4th drops', room.eventBuffer.filter((e) => e.type === 'pvp_hit').length === 3, room.eventBuffer.map((e) => e.type));
// 10e. declared single target skips a bystander inside the cone.
const wsC = fakeWs('c');
await join(wsC, 'bp_duel_c');
const psC = room.playerState['bp_duel_c'];
// lawless zone so the bystander is consent-eligible (worst case).
psA.z = psB.z = psC.z = 'meadow';
psC.x = 150; psC.y = 0; psC.hp = 100; psC.agility = 0; psC._zoneEntryGraceUntil = 0;
psB.x = 300; psB.hp = 100;
room.stateHistory['bp_duel_c'] = [];
room.eventBuffer.length = 0;
room._resolvePvPAttack(sessA, pvpAtk({ kind: 'ranged', range: 360, target: 'bp_duel_b' }));
const hits10e = room.eventBuffer.filter((e) => e.type === 'pvp_hit');
check('declared target hit, cone bystander skipped', hits10e.length === 1 && hits10e[0].payload.target === 'bp_duel_b' && psC.hp === 100, hits10e.map((e) => e.payload));
psA.z = psB.z = 'town';
// 10f. authoritative died flag rides pvp_hit.
psB.hp = 3;
room.eventBuffer.length = 0;
room._resolvePvPAttack(sessA, pvpAtk({ kind: 'ranged', range: 360 }));
const hit10f = room.eventBuffer.find((e) => e.type === 'pvp_hit');
check('lethal hit carries died:true', hit10f && hit10f.payload.died === true && psB.hp === 0, hit10f && hit10f.payload);
psB.hp = 100; psB.dying = false; psB.dead = false;
room._liveFlags = { clanparty: false };   /* v2.3.3260: back to the game as it is (v2.3.3321: but with clans, for §16) */

// ── 11. town HP regen is gated DURING a duel (v2.3.1613) ──
// Hub regen restores 10% of maxHp every ~670 ms, roughly 15 hp/s at maxHp
// 100, while a melee swing lands ~4 damage on a 300 ms cadence.  Ungated,
// healing beat damage by more than an order of magnitude and a duel in town
// could never move either health bar -- the exact failure the owner reported
// ("this was a duel in town").  The arena already had this gate for the same
// reason (v2.3.1126); duels were never added to it.
psA.z = psB.z = 'town';
psA.hp = 40; psA.maxHp = 100;
psB.hp = 40; psB.maxHp = 100;
delete psA._arenaMatch; delete psB._arenaMatch;
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 0));
const accRegen = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 0));
check('duel started for the regen check', accRegen !== null && !!room._duelFor('bp_duel_a'));
room._tickPlayerRegen();
check('town HP regen gated for BOTH duellists', psA.hp === 40 && psB.hp === 40, { a: psA.hp, b: psB.hp });

// A bystander in the same town keeps healing -- the gate is per-duellist.
room.playerState['bp_duel_c'].z = 'town';
room.playerState['bp_duel_c'].hp = 40;
room.playerState['bp_duel_c'].maxHp = 100;
delete room.playerState['bp_duel_c']._arenaMatch;
room._tickPlayerRegen();
check('a bystander in town still regenerates', room.playerState['bp_duel_c'].hp > 40, room.playerState['bp_duel_c'].hp);

// And once the duel ends, the duellists heal again.
const dR = room._duelFor('bp_duel_a');
await room._resolveDuel(dR, 'bp_duel_a', 'bp_duel_b', 'kill');
check('duel cleared before the post-duel regen check', !room._duelFor('bp_duel_a'));
psA.hp = 40; psA.dying = false; psA.dead = false;
psB.hp = 40; psB.dying = false; psB.dead = false;
room._tickPlayerRegen();
check('regen resumes once the duel is over', psA.hp > 40, psA.hp);

/* ── 12. v2.3.1973: a duel nobody wins still ENDS ──
 *
 * The shot clock existed from v2.3.1126 but only ran when `expiresAt` was
 * set, and only the arena set it.  A social duel had no clock, so "neither
 * player dies" meant the record sat active for the life of the DO: the
 * consent pair lapsed at CONSENT_MS (so neither could hit the other any
 * more), `_duelFor` went on refusing both of them every later duel, and
 * the wagers stayed parked in `duelEscrow:` because the sweep skips a
 * duel it can still see.  With open PvP off (v2.3.1917) a duel is the only
 * PvP there is, so that state is "PvP is over for these two accounts".
 *
 * Asserted through the tick, not against the constant -- TRAPS §24: the
 * question is whether the handler ever RUNS, and only driving the clock
 * past the deadline answers it. */
psA.z = psB.z = 'town';
psA.hp = 100; psA.maxHp = 100; psA.dying = false; psA.dead = false;
psB.hp = 60;  psB.maxHp = 100; psB.dying = false; psB.dead = false;
psA.coins = 500; psB.coins = 500;
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 25));
const accClock = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 25));
check('a social duel starts for the shot-clock check', accClock !== null && !!room._duelFor('bp_duel_a'));
const dClock = room._duelFor('bp_duel_a');
check('...and carries a deadline of its own (not the arena\'s)',
  typeof dClock.expiresAt === 'number' && dClock.expiresAt > Date.now(), dClock.expiresAt);
const clockStart = Date.now();
room._tickDuels(clockStart + 60000);          // one minute in: still a fight
check('...which has not fired a minute in', !!room._duelFor('bp_duel_a'));
room.eventBuffer.length = 0;
room._tickDuels(clockStart + 3600000);        // an hour in: it is over
check('a duel nobody wins resolves on the clock instead of sticking forever',
  !room._duelFor('bp_duel_a') && !room._duelFor('bp_duel_b'));
const endClock = room.eventBuffer.find((e) => e.type === 'duel_end');
check('...emitting duel_end with how:timeout', endClock && endClock.payload.how === 'timeout', endClock && endClock.payload);
check('...to the healthier player (server hp, no new state)',
  endClock && endClock.payload.winner === 'bp_duel_a', endClock && endClock.payload);
check('...and BOTH players can duel again afterwards',
  !room._duelFor('bp_duel_a') && !room._duelFor('bp_duel_b'));

/* ── 13. v2.3.1973: a duel needs both of you in the same place ──
 *
 * The handshake relay is room-wide (tick.js leaves `events` un-scoped on
 * purpose), so a challenge crosses zones.  The accept used to be honoured
 * from another map: escrow debited, consent registered, duel active -- and
 * unwinnable, because combat.js walks only the attacker's own zone.  The
 * refusal has to land BEFORE the escrow, and has to be visible: both
 * players pressed a button. */
/* v2.3.5805 (card RV, MS-6): §12's pot is paid fire-and-forget; let it
   land before this section counts coins and escrow records (the pot and its
   record's delete are one write now, a few turns sooner than the old
   credit-then-delete, which this section's counts happened to outrun) */
for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
/* v2.3.6000 (card CS): and `xferescrow`, on by default, pays it through
   _creditWith with its ledger row: a real beat more, or it lands on this
   section's 500 (a=550) */
await new Promise((r) => setTimeout(r, 20));
psA.dying = false; psA.dead = false; psB.dying = false; psB.dead = false;
psA.coins = 500; psB.coins = 500;
psA.z = 'town'; psB.z = 'meadow';
room.eventBuffer.length = 0;
/* Counted as a DELTA: §12's pot settle is fire-and-forget (it credits, then
   deletes) so its record can still be in flight here, and an absolute count
   would fail on somebody else's paperwork rather than on this refusal. */
const escrowBefore = [...state._store.keys()].filter((k) => k.startsWith('duelEscrow:')).length;
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 40));
const accCross = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 40));
check('an accept from another zone is refused', accCross === null);
check('...with no duel created', !room._duelFor('bp_duel_a') && !room._duelFor('bp_duel_b'));
check('...and no gold taken from either side', psA.coins === 500 && psB.coins === 500, { a: psA.coins, b: psB.coins });
check('...and nothing escrowed for it',
  [...state._store.keys()].filter((k) => k.startsWith('duelEscrow:')).length === escrowBefore,
  [...state._store.keys()].filter((k) => k.startsWith('duelEscrow:')));
check('...answered with a decline to BOTH, not silence',
  room.eventBuffer.filter((e) => e.type === 'duel_decline').length === 2,
  room.eventBuffer.map((e) => e.type));
// ...and the same pair, standing together, still duels normally.
psB.z = 'town';
room.eventBuffer.length = 0;
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 40));
const accSame = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 40));
check('the same pair in ONE zone still duels', accSame !== null && !!room._duelFor('bp_duel_a'));

/* ── 14. v2.3.1973: the challenge map key is bounded ──
 * `target` rides straight into a Map key that lives for CHALLENGE_TTL, and
 * every other handshake in the room already bounds it (trade.js:78,
 * clans.js:161, friends.js:116).  A 16 KB target at the relay bucket's
 * sustained rate is megabytes of DO memory per attacker. */
room._duelChallenges.clear();
const longTarget = 'bp_' + 'z'.repeat(20000);
const fatChal = await room._interceptDuel('bp_duel_a', chalMsg(longTarget, 0));
check('an over-long duel target is refused', fatChal === null);
check('...and parks nothing in the challenge map', room._duelChallenges.size === 0, room._duelChallenges.size);
const okChal = await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 0));
check('...while a real id still records a challenge', okChal !== null && room._duelChallenges.size === 1);

/* ── 15. v2.3.3168: nobody pays a stake they were not shown ──
 *
 * The challenge map keeps the stake the challenger's LATEST challenge named,
 * and the accept escrowed it from both whatever the accepter's screen said.
 * Two ways in, both reproduced on main:
 *   - a plain duel_request carrying a stake: the game opens one as a
 *     no-stakes duel (no gold line, its Accept echoes 0);
 *   - a challenge re-sent with a bigger stake between the popup and the
 *     press (the accept echoes the smaller number it showed).
 * The accepter's echo is the most they agreed to; the challenge's number
 * still wins when it is at or under it (§1's inflated echo still duels at
 * the challenged 40). */
const endAnyDuel = async () => {
  room._tickDuels(Date.now() + 3600000);          // the shot clock (§12) ends whatever is open
  await new Promise((r) => setTimeout(r, 20));    // its pot settle is fire-and-forget
  for (const p of [psA, psB]) { p.hp = 100; p.maxHp = 100; p.dying = false; p.dead = false; p.z = 'town'; }
  psA.coins = 1000; psB.coins = 1000;
  room._duelChallenges.clear();
  room.eventBuffer.length = 0;
};
await endAnyDuel();
check('setup: no duel open for the stake checks', !room._duelFor('bp_duel_a') && !room._duelFor('bp_duel_b'));

// (a) a stake hidden on a plain duel_request
const plain = await room._interceptDuel('bp_duel_a', { type: 'duel_request', payload: { target: 'bp_duel_b', fromName: 'A', wager: 900 } });
check('a plain duel_request is relayed with no stake', plain !== null && plain.payload.wager === 0, plain && plain.payload);
const accPlain = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 0)); // what the game's Accept sends for it
const dPlain = room._duelFor('bp_duel_a');
check('...accepting it starts a no-stakes duel', accPlain !== null && dPlain && dPlain.wager === 0, dPlain && dPlain.wager);
check('...and takes no gold from either side', psA.coins === 1000 && psB.coins === 1000, { a: psA.coins, b: psB.coins });
await endAnyDuel();

// (b) a challenge re-sent with a bigger stake before the accepter's press lands
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 10));   // B's popup says 10
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 900));  // re-sent while B is pressing Accept
const accSwitch = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 10));
check('an accept is refused when the stake grew past what the accepter was shown',
  accSwitch === null && !room._duelFor('bp_duel_a') && !room._duelFor('bp_duel_b'));
check('...taking no gold from either side', psA.coins === 1000 && psB.coins === 1000, { a: psA.coins, b: psB.coins });
check('...answered with a decline to BOTH, not silence',
  room.eventBuffer.filter((e) => e.type === 'duel_decline').length === 2, room.eventBuffer.map((e) => e.type));
check('...and nothing escrowed for it', ![...state._store.keys()].some((k) => k.startsWith('duelEscrow:') && state._store.get(k).wager === 900));
await endAnyDuel();

// (c) the honest handshake is untouched
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 25));
const accHonest = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 25));
check('the stake the accepter was shown still duels, both escrowed',
  accHonest !== null && room._duelFor('bp_duel_a') && room._duelFor('bp_duel_a').wager === 25 && psA.coins === 975 && psB.coins === 975,
  { wager: room._duelFor('bp_duel_a') && room._duelFor('bp_duel_a').wager, a: psA.coins, b: psB.coins });
await endAnyDuel();

// (d) a stake LOWERED before the press is still one they agreed to
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 300));
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 10));
const accLower = await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 300));
check('a stake lowered before the press duels at the LOWER number',
  accLower !== null && accLower.payload.wager === 10 && psA.coins === 990 && psB.coins === 990,
  { wager: accLower && accLower.payload.wager, a: psA.coins, b: psB.coins });
await endAnyDuel();

/* ── 16. v2.3.3168: a duel kill scores no clan war and claims no bounty ──
 *
 * Both hooks exclude a consensual duel by asking _duelFor(killer) -- but
 * _handlePlayerDeath ran them AFTER the duel hook had resolved the duel and
 * taken it out of the map, so the answer was always "no duel": every thrown
 * duel scored a clan-war point and paid out a bounty.  clans §6 and threat §8
 * call the hooks directly with a live duel in the map, which is why they were
 * green; this goes through _handlePlayerDeath, the blow combat.js delivers. */
psA.coins = 2000; psB.coins = 2000;
await room.webSocketMessage(wsA, JSON.stringify({ type: 'clan_create', payload: { name: 'Reds', tag: 'RED' } }));
await room.webSocketMessage(wsB, JSON.stringify({ type: 'clan_create', payload: { name: 'Blues', tag: 'BLU' } }));
check('setup: two clans', !!room._clanOf('bp_duel_a') && !!room._clanOf('bp_duel_b') && room._clanOf('bp_duel_a').id !== room._clanOf('bp_duel_b').id);
psA.z = psB.z = 'meadow';                         // a lawless war zone
await room.webSocketMessage(wsA, JSON.stringify({ type: 'clan_war_declare', payload: { defenderTag: 'BLU', zone: 'meadow' } }));
const war16 = room._clanWars && [...room._clanWars.values()].find((w) => w.status === 'active');
check('setup: RED and BLU at war in the meadow', !!war16 && war16.zone === 'meadow');
/* A guard fine on A's head.  Only Call Guards makes one, and that needs open
   PvP (off since v2.3.1917), so it is put on file the way that path stores it. */
state._store.set('bounty:bp_duel_a', { amount: 1000, ts: Date.now() });
await room._interceptDuel('bp_duel_a', chalMsg('bp_duel_b', 0));
await room._interceptDuel('bp_duel_b', acceptMsg('bp_duel_a', 0));
check('setup: a no-stakes duel between the two leaders', !!room._duelFor('bp_duel_a'));
const coinsB16 = psB.coins;
room._handlePlayerDeath(psA, 'bp_duel_a', 'pvp:bp_duel_b'); // B wins the duel
await new Promise((r) => setTimeout(r, 30));
check('a duel kill scores nothing in the clan war',
  war16 && war16.challenger.score === 0 && war16.defender.score === 0,
  war16 && { challenger: war16.challenger.score, defender: war16.defender.score });
check('...and claims no bounty: the duel winner is paid nothing for it', psB.coins === coinsB16, { before: coinsB16, after: psB.coins });
check('...and the bounty stays on file for a real hunter', !!state._store.get('bounty:bp_duel_a'));
// The same blow with no duel open still counts for both: the hooks still run.
psA.dying = false; psA.dead = false; psA.hp = 100;
state._store.set('bounty:bp_duel_a', { amount: 1000, ts: Date.now() + 1 });
const scoreD16 = war16 ? war16.defender.score : 0;
const coinsB16b = psB.coins;
room._handlePlayerDeath(psA, 'bp_duel_a', 'pvp:bp_duel_b');
await new Promise((r) => setTimeout(r, 30));
check('a PvP kill outside a duel still scores the clan war', war16 && war16.defender.score === scoreD16 + 1, war16 && war16.defender.score);
check('...and still claims the bounty', psB.coins === coinsB16b + 1000 && !state._store.get('bounty:bp_duel_a'), { before: coinsB16b, after: psB.coins });

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);

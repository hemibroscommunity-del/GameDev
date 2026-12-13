/* Anti-cheat validation test — runs the GameRoom with mocked Durable
 * Object state and fake sessions, and checks the server-side gates that
 * were previously untested (2026-07-01 optimization roadmap, P1):
 *   1. Movement anti-teleport: oversized position deltas are dropped
 *      (position AND flags), zone changes bypass the gate.
 *   2. PvP attack clamping: range/arc/dmgBase/critChance are bounded,
 *      dead attackers can't fire, blocked hits deal 0.
 *   3. stats_update: T1 stats clamp to the per-level cap, T2 stats cap
 *      at 99, client-pushed maxHp is ignored, armor tierMult clamps.
 *   4. Harvest "perfect" rate limit: 10/min, excess downgrades to good
 *      (45/min since v2.3.3036, the gesture a quarter of what it was).
 *   5. Loot pickup gates: recipient, range, zone, dead, double-claim,
 *      contribution shares, first-picker inventory.
 *
 * v2.3.1970 adds §9: THE TWO UNCLAMPED TEXT LANES.  The display name and
 * the room-chat line were the last player-authored strings the room
 * published without a bound or an identity stamp -- see the
 * sanitizeDisplayName (join.js) and CHAT_RELAY (index.js) headers for the
 * incident shape.  Both are render-path denial of service rather than a
 * value forge, which is why they survived every earlier pass: nothing
 * they touch is money.
 */
import { GameRoom, CHAT_RELAY } from '../src/index.js';
import { DRAWING_KEYS, NEW_CHARACTER_COINS } from '../src/join.js';   /* v2.3.2445: assert the gate's own set, not a copy of it; v2.3.3138 the new purse */
import { HARVEST_PERFECT_PER_MIN, HONEST_CYCLE_MIN_MS } from '../src/gathering.js'; /* v2.3.3036 */
import { COOK_PER_MIN } from '../src/cooking.js';                                   /* v2.3.3036 */
/* v2.3.4675: this suite stands players in the retired old lands as a fixture.
   zonejudge.js R3 closes them to players, so it opens them for this suite
   only.  On retired-lands.test's FIXTURES list, which only shrinks: move the
   suite to the world ('wheel') and take it off. */
GameRoom.prototype._retiredLandsOn = function () { return false; };

/* v2.3.2445: driven off the gate, so a drawing key added tomorrow is covered
   the day it is added rather than the day somebody notices it was missed. */
const DRAW = [...DRAWING_KEYS];
const DRAWING_FILL = Object.fromEntries(DRAW.map((k, i) => [k, '0123456789abcdef'[i % 16].repeat(256)]));
const CAPPED = [...DRAW, 'sp', 'pp', 'fp', 'ec'];

const mockState = {
  storage: {
    get: async () => undefined,
    put: async () => {},
    list: async () => new Map(),
    delete: async () => {},
  },
  getWebSockets: () => [],
  acceptWebSocket: () => {},
};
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

const room = new GameRoom(mockState, mockEnv);

const wsA = fakeWs('attacker');
const wsB = fakeWs('victim');
const baseSession = () => ({ id: null, name: 'Anon', data: {}, rtt: 80, lastPing: 0, lastRecv: Date.now() });
room.sessions.set(wsA, baseSession());
room.sessions.set(wsB, baseSession());

// Join far from any spawn so monster AI stays idle (same trick as the
// protocol test) and the players don't take incidental damage.
const joinData = { x: -100000, y: -100000, z: 'meadow' };
await room.webSocketMessage(wsA, JSON.stringify({ type: 'join', id: 'pa', name: 'Attacker', protocolVersion: 2, data: { ...joinData } }));
await room.webSocketMessage(wsB, JSON.stringify({ type: 'join', id: 'pb', name: 'Victim', protocolVersion: 2, data: { ...joinData } }));

const psA = room.playerState.pa;
const psB = room.playerState.pb;

/* v2.3.1659 (prog3): every joining player is respecced onto the
   trained-skill track now.  THIS SUITE PINS THE LEGACY PATH — still
   live code for any blob whose v10 migration fail-opens — so the
   fixtures opt out of prog3 and re-derive the legacy pools.  The new
   path's coverage lives in prog3.test.mjs. */
delete psA.prog3; delete psB.prog3;
room._recomputeMaxes(psA); room._recomputeMaxes(psB);

// ── 1. Movement anti-teleport gate ──
{
  // First move is always accepted (no prior lastMoveAt to delta from).
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'move', x: 1000, y: 1000, z: 'meadow' }));
  check('first move accepted', psA.x === 1000 && psA.y === 1000, { x: psA.x, y: psA.y });

  // Immediate 5000 px jump: far beyond the bound.
  /* v2.3.3325: the bound is a BUDGET now (movement.js MOVE_BUDGET), and a
     move it cannot cover is FOLLOWED as far as it reaches, never refused --
     a refusal judged the next move from the old place too, which pinned an
     honest phone whose gap had grown.  So the cheat lands one full budget
     along (3 s of 500 px/s + 80 = 1,580 px), never at its claim; its shield
     comes with it as any move's would; and the same claim straight after
     moves next to nothing, the budget spent.  The old refusal is the kill
     switch's (move-budget.test.mjs). */
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'move', x: 6000, y: 1000, z: 'meadow', blocking: true }));
  check('teleport move not taken: followed only one full budget along (1,580 px), not to its claim', psA.x === 2580 && psA.y === 1000, { x: psA.x, y: psA.y });
  check('...its shield taken as any move\'s (a followed move is not a refused one)', psA.blocking === true, { blocking: psA.blocking });
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'move', x: 6000, y: 1000, z: 'meadow', blocking: false }));
  check('...and the same claim at once moves next to nothing: the budget is spent', psA.x >= 2580 && psA.x < 2585, { x: psA.x });

  // A phone's step a second later is taken exactly.
  psA._mvBudgetAt -= 1000;   /* the last judged move, a second ago */
  const _x0 = psA.x;
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'move', x: _x0 + 50, y: 1000, z: 'meadow' }));
  check('legit small move accepted', Math.abs(psA.x - (_x0 + 50)) < 1e-9, { x: psA.x, want: _x0 + 50 });

  // Zone change bypasses the delta gate (players legitimately jump to
  // the new zone's spawn coords).
  /* v2.3.1817: frost is gated on Mayor Bro's first step now (_zoneUnlocked),
     and a refused zone change is dropped whole — which would make this read as
     "the teleport gate blocked it" when the gate is exactly what this line
     exists to prove gets BYPASSED on a zone change.  Granting the quest keeps
     the subject of the test intact. */
  if (!psA._quests) psA._quests = Object.create(null);
  /* v2.3.3525: the quest that names frost is tut_2 now (the tour's finale;
     tut_1 is the slimes, verdant) */
  psA._quests.tut_2 = 'active';
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'move', x: 90000, y: 90000, z: 'frost' }));
  check('zone-change move bypasses gate', psA.z === 'frost' && psA.x === 90000, { z: psA.z, x: psA.x });

  // Move back to meadow for the rest of the suite.
  await room.webSocketMessage(wsA, JSON.stringify({ type: 'move', x: 1000, y: 1000, z: 'meadow' }));
}

// ── 2. PvP attack clamping ──
{
  // Give the attacker a real weapon so the damage cap is weapon-based.
  psA.weapon = { type: 'sword', tierMult: 1 };
  psA.rangedWeapon = null; psA.staffWeapon = null;
  psA.power = 0; psA.mind = 0; psA.ferocity = 0; psA.weaponSpecs = {};
  psB.agility = 0;           // no passive dodge -> deterministic hit
  psB.blocking = false; psB.dodging = false; psB.dead = false;
  psB._zoneEntryGraceUntil = 0;
  psB.maxHp = 1000000; psB.hp = 1000000;   // survive the hit; death flow tested elsewhere
  psB.z = psA.z = 'meadow';
  psA.dying = false; psA.dead = false;
  room.stateHistory.pb = [];               // force current-state resolution
  /* v2.3.1917: PvP needs CONSENT now -- OPEN_PVP is off, so the `lawless`
     meadow flag these clamps used to ride no longer opens the gate on its
     own.  Register the pair the way a duel does; this section is about
     the range/damage/crit clamps, not about who is allowed to swing, and
     the gate itself is covered by its own section below. */
  room._pvpConsent = new Map();
  room._pvpConsent.set(room._pvpPairKey('pa', 'pb'), Date.now() + 600000);

  const dmgCap = room._maxDmgForAttacker(psA, false);

  // Victim at 500 px: inside the cheater's claimed 99999 range but
  // outside the 250 px server cap -> no hit at all.
  psA.x = 0; psA.y = 0; psB.x = 500; psB.y = 0;
  room.eventBuffer.length = 0;
  room._resolvePvPAttack(room.sessions.get(wsA), { range: 99999, arc: 99, angle: 0, dmgBase: 99999, critChance: 99999 });
  check('pvp: 99999-px range claim clamped (no hit at 500 px)',
    room.eventBuffer.filter((e) => e.type === 'pvp_hit').length === 0, room.eventBuffer);

  // Victim at 200 px: inside both the claim and the cap -> hit lands,
  // but dmgBase is clamped to the attacker's weapon-aware cap and
  // critChance 99999 clamps to 100 (guaranteed crit, 1.5x+).
  psB.x = 200;
  /* v2.3.3260: the CLAIM's clamps are the old path's (pvpbalance: false); on
     the new path the worker rolls the hit itself and the claim's numbers buy
     nothing -- checked just below. */
  room._liveFlags = { pvpbalance: false };
  room.eventBuffer.length = 0;
  room._resolvePvPAttack(room.sessions.get(wsA), { range: 99999, arc: 99, angle: 0, dmgBase: 99999, critChance: 99999 });
  const hit = room.eventBuffer.find((e) => e.type === 'pvp_hit');
  check('pvp: hit lands at 200 px with clamped dmgBase', !!hit && hit.payload.dmgBase <= dmgCap,
    hit && { dmgBase: hit.payload.dmgBase, cap: dmgCap });
  check('pvp: critChance clamps to 100 (hit is a crit)', !!hit && hit.payload.isCrit === true, hit && hit.payload);
  room._liveFlags = {};
  {
    /* v2.3.3260: a forged dmgBase and critChance buy nothing -- the worker's
       own roll decides (pvpbalance.js); at 0 Luck points a crit is the 1% base */
    let crits = 0, maxForged = 0, maxHonest = 0;
    for (let i = 0; i < 200; i++) {
      for (const [claim, crit, keep] of [[99999, 99999, 'f'], [1, 0, 'h']]) {
        room._pvpHitLanes = new Map();
        room.eventBuffer.length = 0;
        room._resolvePvPAttack(room.sessions.get(wsA), { range: 250, arc: 3, angle: 0, dmgBase: claim, critChance: crit });
        const h = room.eventBuffer.find((e) => e.type === 'pvp_hit');
        if (!h) continue;
        /* the biggest NON-crit roll each way: a crit is 1.5x, and one landing
           on one side only made this check flaky (~1 run in 4) */
        if (keep === 'f') { if (h.payload.isCrit) crits++; else maxForged = Math.max(maxForged, h.payload.dmgBase); }
        else if (!h.payload.isCrit) maxHonest = Math.max(maxHonest, h.payload.dmgBase);
      }
    }
    check('pvp (worker roll): a forged critChance does not force crits', crits < 20, { crits });
    check('pvp (worker roll): a forged dmgBase rolls what an honest claim rolls',
      maxForged > 0 && Math.abs(maxForged - maxHonest) < maxHonest * 0.25, { maxForged, maxHonest });
  }
  check('pvp: damage taken bounded by cap * 1.5 crit', !!hit && hit.payload.dmgTaken <= Math.ceil(dmgCap * 1.5),
    hit && { dmgTaken: hit.payload.dmgTaken, bound: Math.ceil(dmgCap * 1.5) });

  /* v2.3.2445: THE ANGLE THAT NEVER CAME BACK.  `{"angle":1e999}` parses to
     Infinity and the old arc loops (`while (d > PI) d -= 2*PI`) ran forever
     on it -- one frame from one client and the whole room stopped answering.
     Same for a finite value past ~2^50, where `+= 2*PI` no longer changes
     the double.  The test is the return itself: if the resolver hangs this
     suite never finishes, which is the failure mode it pins.  Neither value
     is a radian a client could have produced (both emitters send atan2), so
     each is read as 0 and the victim straight ahead at +x is still hit. */
  for (const bad of [JSON.parse('{"angle":1e999}').angle, -Infinity, 1e308, -1e300]) {
    room.eventBuffer.length = 0;
    room._pvpHitLanes = new Map();
    const t0 = Date.now();
    room._resolvePvPAttack(room.sessions.get(wsA), { range: 250, arc: 3, angle: bad, dmgBase: 50, critChance: 0 });
    const ms = Date.now() - t0;
    check('pvp: angle ' + String(bad) + ' returns at once (' + ms + 'ms)', ms < 200, { ms });
    check('pvp: ...and is read as 0 (the victim ahead is still hit)',
      room.eventBuffer.filter((e) => e.type === 'pvp_hit').length === 1, room.eventBuffer);
  }
  /* A legitimate angle just past the seam (-PI and PI are the same direction)
     still lands on a victim behind the attacker -- the loop-free normalise
     must agree with the loops it replaced on real inputs. */
  psB.x = -200;
  for (const a of [Math.PI, -Math.PI, Math.PI + 0.05, -Math.PI - 0.05]) {
    room.eventBuffer.length = 0;
    room._pvpHitLanes = new Map();
    room._resolvePvPAttack(room.sessions.get(wsA), { range: 250, arc: 1, angle: a, dmgBase: 50, critChance: 0 });
    check('pvp: angle ' + a.toFixed(3) + ' hits the victim behind the attacker',
      room.eventBuffer.filter((e) => e.type === 'pvp_hit').length === 1, room.eventBuffer);
  }
  psB.x = 200;
  room.eventBuffer.length = 0;
  room._pvpHitLanes = new Map();
  room._resolvePvPAttack(room.sessions.get(wsA), { range: 250, arc: 1, angle: Math.PI, dmgBase: 50, critChance: 0 });
  check('pvp: facing away (PI) misses the victim ahead',
    room.eventBuffer.filter((e) => e.type === 'pvp_hit').length === 0, room.eventBuffer);

  // Blocking victim takes zero.
  psB.blocking = true;
  psB.ba = Math.PI;   /* v2.3.4605: facing the attacker, as every phone's raised shield says (moveclaims.js `blockarc`) */
  room.eventBuffer.length = 0;
  room._pvpHitLanes = new Map(); // v2.3.1306: cadence floor would drop this back-to-back hit
  room._resolvePvPAttack(room.sessions.get(wsA), { range: 250, arc: 3, angle: 0, dmgBase: 50, critChance: 0 });
  const blockedHit = room.eventBuffer.find((e) => e.type === 'pvp_hit');
  check('pvp: blocked hit deals 0', !!blockedHit && blockedHit.payload.blocked === true && blockedHit.payload.dmgTaken === 0,
    blockedHit && blockedHit.payload);

  /* ═══ v2.3.1726: THE PVP BLOCK IS DIRECTIONAL ═══
     Until now PvP block was a bare `if (checkState.blocking)` — the arc that
     v2.3.1705 put on every monster path never reached PvP, so a duelist could
     block a sword through the back of their head.  The resolve now goes
     through the same _blockArcCovers as monsters.  Geometry here: attacker
     pa at (0,0), victim pb at (200,0), so the attack comes FROM the west of
     pb (angle π).  These run through the current-state fallback
     (stateHistory.pb was emptied above), which is the same record shape the
     rewound history entries now carry (tick.js snapshots ba per tick).
     v2.3.4605: a guard with no `ba` is no old phone any more; it covers the
     front of its facing, and `blockarc: false` is the old OMNI fail-open,
     pinned below as the switch's way back, same pin as the monster suite. */
  psB.ba = Math.PI;             // shield faces west — toward the attacker
  room.eventBuffer.length = 0;
  room._pvpHitLanes = new Map();
  room._resolvePvPAttack(room.sessions.get(wsA), { range: 250, arc: 3, angle: 0, dmgBase: 50, critChance: 0 });
  const arcFront = room.eventBuffer.find((e) => e.type === 'pvp_hit');
  check('pvp arc: a hit the shield FACES is blocked',
    !!arcFront && arcFront.payload.blocked === true && arcFront.payload.dmgTaken === 0,
    arcFront && arcFront.payload);

  psB.ba = 0;                   // shield faces east — attacker is behind it
  room.eventBuffer.length = 0;
  room._pvpHitLanes = new Map();
  room._resolvePvPAttack(room.sessions.get(wsA), { range: 250, arc: 3, angle: 0, dmgBase: 50, critChance: 0 });
  const arcBack = room.eventBuffer.find((e) => e.type === 'pvp_hit');
  check('pvp arc: the same hit from BEHIND the shield lands',
    !!arcBack && arcBack.payload.blocked !== true && arcBack.payload.dmgTaken > 0,
    arcBack && arcBack.payload);

  psB.ba = null;                // sanitised junk facing = unknown, not off
  room.eventBuffer.length = 0;
  room._pvpHitLanes = new Map();
  { const was = room._liveFlags; room._liveFlags = { blockarc: false };   /* v2.3.4605 */
    room._resolvePvPAttack(room.sessions.get(wsA), { range: 250, arc: 3, angle: 0, dmgBase: 50, critChance: 0 });
    room._liveFlags = was; }
  const arcNull = room.eventBuffer.find((e) => e.type === 'pvp_hit');
  check('pvp arc: a null facing keeps the OMNI block under `blockarc: false` (the old client\'s)',
    !!arcNull && arcNull.payload.blocked === true && arcNull.payload.dmgTaken === 0,
    arcNull && arcNull.payload);
  delete psB.ba;
  psB.blocking = false;

  // Dead attackers can't fire.
  psA.dead = true;
  room.eventBuffer.length = 0;
  room._pvpHitLanes = new Map(); // v2.3.1306: isolate from the cadence floor — this check is about the dead gate
  room._resolvePvPAttack(room.sessions.get(wsA), { range: 250, arc: 3, angle: 0, dmgBase: 50, critChance: 0 });
  check('pvp: dead attacker rejected', room.eventBuffer.filter((e) => e.type === 'pvp_hit').length === 0);
  psA.dead = false;
}

// ── 3. stats_update clamping ──
{
  const lvl = psA.level || 1;
  const cap = room._statCap(lvl);   // max(20, level*10+20)
  const maxHpBefore = psA.maxHp;

  room._handleStatsUpdate(room.sessions.get(wsA), { vitality: 99999, maxHp: 99999 });
  check('stats_update: T1 stat clamps to level*10+20 cap', psA.vitality === cap, { vitality: psA.vitality, cap });
  check('stats_update: client-pushed maxHp ignored (server recomputes)',
    psA.maxHp !== 99999 && psA.maxHp === room._calcMaxHp(psA.level, psA.vitality),
    { maxHp: psA.maxHp, before: maxHpBefore });

  // v2.3.1155: the retired T2 keys are IGNORED (never stored) — old
  // clients still send them in every stats_update, and the message's
  // T1 fields must keep landing.  (An earlier section pins
  // psA.ferocity = 0 directly; the claim here is the spoofed value
  // never lands, not that the property was never created.)
  const feroBefore = psA.ferocity;
  room._handleStatsUpdate(room.sessions.get(wsA), { ferocity: 99999, restoration: -5, power: 3 });
  check('stats_update: retired T2 keys ignored, never stored',
    psA.ferocity === feroBefore && psA.restoration === undefined, { f: psA.ferocity, r: psA.restoration });
  check('stats_update: T1 fields in the same message still land', psA.power === 3, psA.power);

  // Armor: tierMult clamps to 8, Leather Armor rejected outright.
  /* v2.3.5715: a piece the worker holds, as its clamp makes it (gearheld wears only those) */
  psA.armorStash = [...(psA.armorStash || []), { name: 'Forged Blob', tierMult: 8 }];
  room._handleStatsUpdate(room.sessions.get(wsA), { armor: { name: 'Forged Blob', tierMult: 999 } });
  check('stats_update: armor tierMult clamps to 8', psA.armor && psA.armor.tierMult === 8, psA.armor);
  room._handleStatsUpdate(room.sessions.get(wsA), { armor: { name: 'Leather Armor', tierMult: 1 } });
  check('stats_update: Leather Armor rejected (v2.3.249 removal)', psA.armor === null, psA.armor);
}

// ── 4. Harvest "perfect" rate limit (10/min, excess -> good) ──
// v2.3.3036: HARVEST_PERFECT_PER_MIN (45) -- the owner's 75% shorter gesture
// brings a quick, honest hand round in ~2 s, so the limit is held above the
// fastest an honest harvest can come round (gathering.js HONEST_CYCLE).
{
  const ps = { _perfectHistory: [] };
  let perfects = 0;
  for (let i = 0; i < HARVEST_PERFECT_PER_MIN + 2; i++) {
    if (room._ratedHarvestAccuracy(ps, 'perfect') === 'perfect') perfects++;
  }
  check(`harvest: only ${HARVEST_PERFECT_PER_MIN} perfect claims per minute accepted`, perfects === HARVEST_PERFECT_PER_MIN, perfects);
  check('harvest: the claim past the limit downgrades to good', room._ratedHarvestAccuracy(ps, 'perfect') === 'good');
  check(`harvest: the limit never fires on an honest hand (${HARVEST_PERFECT_PER_MIN}/min > 60000 / ${HONEST_CYCLE_MIN_MS} ms = ${(60000 / HONEST_CYCLE_MIN_MS).toFixed(1)}/min)`,
    HARVEST_PERFECT_PER_MIN > 60000 / HONEST_CYCLE_MIN_MS, { limit: HARVEST_PERFECT_PER_MIN, honestMs: HONEST_CYCLE_MIN_MS });
  check('harvest: non-perfect claims pass through untouched', room._ratedHarvestAccuracy(ps, 'good') === 'good'
    && room._ratedHarvestAccuracy(ps, undefined) === 'ok');
}

// ── 5. Loot pickup gates ──
{
  // Hand-crafted monster-kill pile: pa has a 70% share, pb 30%.
  const pile = {
    lootId: 'test-pile-1', zone: 'meadow', x: 1000, y: 1000,
    coins: 100, skull: 'mummy', shard: null,
    recipients: ['pa', 'pb'], shares: { pa: 0.7, pb: 0.3 },
    killerName: 'Attacker', ts: Date.now(), inventoryClaimed: false, claimedBy: {},
  };
  if (!room.loot.meadow) room.loot.meadow = [];
  room.loot.meadow.push(pile);

  const rejectedReasons = (ws) => msgsOfType(ws, 'loot_pickup_rejected').map((m) => m.payload.reason);

  psA.z = 'meadow'; psA.dead = false; psA.disconnected = false;
  psB.z = 'meadow'; psB.dead = false; psB.disconnected = false;

  // Out of range (LOOT_PICKUP_RANGE = 160 px since v2.3.1161).
  psA.x = pile.x + 200; psA.y = pile.y;
  wsA.sent.length = 0;
  room._handleLootPickup(room.sessions.get(wsA), { lootId: pile.lootId, zone: 'meadow' });
  check('loot: out-of-range pickup rejected', rejectedReasons(wsA).includes('out-of-range'), rejectedReasons(wsA));

  // Wrong zone.
  psA.x = pile.x; psA.z = 'frost';
  wsA.sent.length = 0;
  room._handleLootPickup(room.sessions.get(wsA), { lootId: pile.lootId, zone: 'meadow' });
  check('loot: wrong-zone pickup rejected', rejectedReasons(wsA).includes('wrong-zone'), rejectedReasons(wsA));
  psA.z = 'meadow';

  // Dead players can't loot.
  psA.dead = true;
  wsA.sent.length = 0;
  room._handleLootPickup(room.sessions.get(wsA), { lootId: pile.lootId, zone: 'meadow' });
  check('loot: dead pickup rejected', rejectedReasons(wsA).includes('dead'), rejectedReasons(wsA));
  psA.dead = false;

  // Non-recipient can't loot someone else's kill.
  const wsC = fakeWs('outsider');
  room.sessions.set(wsC, { ...baseSession(), id: 'pc', name: 'Outsider' });
  room.playerState.pc = { x: pile.x, y: pile.y, z: 'meadow', dead: false, disconnected: false, coins: 0 };
  room._handleLootPickup(room.sessions.get(wsC), { lootId: pile.lootId, zone: 'meadow' });
  check('loot: non-recipient rejected', rejectedReasons(wsC).includes('not-recipient'), rejectedReasons(wsC));

  // Legit pickup: pa gets 70 coins + the skull (first picker).
  psA.x = pile.x; psA.y = pile.y;
  const coinsBeforeA = psA.coins || 0;
  wsA.sent.length = 0;
  room._handleLootPickup(room.sessions.get(wsA), { lootId: pile.lootId, zone: 'meadow' });
  const creditA = msgsOfType(wsA, 'loot_credit')[0];
  check('loot: share-weighted coin credit (70%)', (psA.coins || 0) - coinsBeforeA === 70
    && creditA && creditA.payload.coins === 70, creditA && creditA.payload);
  check('loot: first picker gets the skull', creditA && creditA.payload.skull === 'mummy', creditA && creditA.payload);

  // Double-claim by the same player is rejected.
  wsA.sent.length = 0;
  room._handleLootPickup(room.sessions.get(wsA), { lootId: pile.lootId, zone: 'meadow' });
  check('loot: double-claim rejected', rejectedReasons(wsA).includes('already-claimed'), rejectedReasons(wsA));

  // Second recipient gets their 30% share but NOT the claimed skull.
  psB.x = pile.x; psB.y = pile.y;
  const coinsBeforeB = psB.coins || 0;
  wsB.sent.length = 0;
  room._handleLootPickup(room.sessions.get(wsB), { lootId: pile.lootId, zone: 'meadow' });
  const creditB = msgsOfType(wsB, 'loot_credit')[0];
  check('loot: second recipient gets 30% coins, no skull', (psB.coins || 0) - coinsBeforeB === 30
    && creditB && creditB.payload.coins === 30 && !creditB.payload.skull, creditB && creditB.payload);

  // v2.3.1161 range boundary: piles spawn at the MONSTER's center, so a
  // big-sprite kill (snowman) + client magnetism + move-throttle lag
  // legitimately stacks ~150 px between the server's player position
  // and the pile.  150 must be accepted; past 160 stays rejected.
  const pile2 = {
    lootId: 'test-pile-range', zone: 'meadow', x: 2000, y: 2000,
    coins: 10, skull: null, shard: null,
    recipients: ['pa'], shares: { pa: 1 },
    killerName: 'Attacker', ts: Date.now(), inventoryClaimed: false, claimedBy: {},
  };
  room.loot.meadow.push(pile2);
  psA.x = pile2.x + 150; psA.y = pile2.y;
  wsA.sent.length = 0;
  room._handleLootPickup(room.sessions.get(wsA), { lootId: pile2.lootId, zone: 'meadow' });
  check('loot: pickup accepted at 150 px (big-monster + magnetism + lag geometry)',
    msgsOfType(wsA, 'loot_credit').length === 1 && rejectedReasons(wsA).length === 0,
    rejectedReasons(wsA));
  const pile3 = { ...pile2, lootId: 'test-pile-range2', claimedBy: {} };
  room.loot.meadow.push(pile3);
  psA.x = pile3.x + 170;
  wsA.sent.length = 0;
  room._handleLootPickup(room.sessions.get(wsA), { lootId: pile3.lootId, zone: 'meadow' });
  check('loot: pickup rejected past 160 px', rejectedReasons(wsA).includes('out-of-range'), rejectedReasons(wsA));
}

// ── 6. v2.3.1104 weapon-blob sanitation (roadmap P2) ──
// Since v2.3.912 the server's own damage roll and the sell value both
// multiply by tierMult, so a forged blob at first connect inflates
// AUTHORITATIVE numbers.  Bootstrap and stored-load now sanitize.
{
  const wsZ = fakeWs('forger');
  room.sessions.set(wsZ, baseSession());
  await room.webSocketMessage(wsZ, JSON.stringify({
    type: 'join', id: 'pz', name: 'Forger', protocolVersion: 2, data: {
      x: -100000, y: -100000, z: 'meadow',
      rpgWeapon: { type: 'greatsword', tierMult: 9999 },
      rpgWeaponStash: [{ type: 'sword', tierMult: 500 }, 'junk', null, { type: 'bow' }],
    },
  }));
  const psZ = room.playerState.pz;
  /* v2.3.3138: a first join takes NO weapon from the payload at all -- a
     new character starts from the server's defaults (join.js), and the
     client's own new character holds no weapon (the Mayor hands out the
     sword).  The sanitizer still guards every stored blob, so it is
     asserted directly. */
  check('sanitize: a first join takes no forged weapon or stash (a new character has none)',
    psZ.weapon === null && Array.isArray(psZ.weaponStash) && psZ.weaponStash.length === 0, { w: psZ.weapon, s: psZ.weaponStash });
  const _sw = room._sanitizeWeapon({ type: 'greatsword', tierMult: 9999 }, true);
  check('sanitize: a weapon blob\'s tierMult clamps to 8 (max forge tier 7.84)', _sw && _sw.tierMult === 8, _sw);
  const _sl = room._sanitizeWeaponList([{ type: 'sword', tierMult: 500 }, 'junk', null, { type: 'bow' }], true);
  check('sanitize: a stash clamps tiers, drops non-object junk',
    Array.isArray(_sl) && _sl.length === 2 && _sl[0].tierMult === 8 && _sl[1].type === 'bow' && _sl[1].tierMult === 1, _sl);

  // Sell overpay: a stale stored blob (persisted before the clamp
  // existed) can't cash out at forged value — _weaponSellValue clamps
  // again defensively.  ceil(8 * 6.67 * 0.5) = 27 coins, not ~33k.
  psZ.weaponStash = [{ type: 'sword', tierMult: 9999 }];
  psZ.coins = 0; psZ.dead = false; psZ.dying = false; psZ.disconnected = false;
  room._handleSellWeapon(room.sessions.get(wsZ), { stashIdx: 0 });
  check('sanitize: sell value clamped to legit tier range', psZ.coins === 27
    && psZ.weaponStash.length === 0, { coins: psZ.coins, stash: psZ.weaponStash.length });
}

// ── 7. v2.3.1104 cook_request rate limit (20/min, roadmap P2) ──
// The pan-minigame outcome is client-trusted; the server bounds the
// CADENCE so a script can't convert a fish stockpile + farm cooking XP
// at inhuman speed.  Excess requests drop without consuming the fish.
// v2.3.1167: each iteration backdates _lastCookAt so the physics floor
// (which would otherwise drop everything after the first instant
// request -- covered in lifeskills-economy §3a) doesn't mask the
// 20/min limit under test here.
// v2.3.3036: COOK_PER_MIN (45), held above the fastest an honest cook can
// come round with the owner's 75% shorter gesture (gathering.js HONEST_CYCLE).
{
  const ps = room.playerState.pz;
  const N = COOK_PER_MIN;
  ps.inventory = { fish_minnow: N + 10 };
  ps._cookHistory = [];
  const wsZ = [...room.sessions.entries()].find(([, s]) => s.id === 'pz')[0];
  /* v2.3.5727: `cookstart` is ON (card K2 PR 8), and these results start no
     cook: the rate is read with the start's judge off (cookstart-on.test) */
  const _flags7 = room._liveFlags;
  room._liveFlags = { ...(_flags7 || {}), cookstart: false };
  for (let i = 0; i < N + 5; i++) {
    ps._lastCookAt = 0; // isolate the rate limit from the v2.3.1167 floor
    await room.webSocketMessage(wsZ, JSON.stringify({ type: 'cook_request', payload: { fishKey: 'fish_minnow', kind: 'cooked' } }));
  }
  check(`cook: only ${N} requests per minute consume fish`, ps.inventory.fish_minnow === 10, ps.inventory.fish_minnow);
  check(`cook: cooked output matches the ${N} accepted`, ps.inventory.cooked_fish_minnow === N, ps.inventory.cooked_fish_minnow);
  room._liveFlags = _flags7;
  check(`cook: the limit never fires on an honest hand (${N}/min > 60000 / ${HONEST_CYCLE_MIN_MS} ms = ${(60000 / HONEST_CYCLE_MIN_MS).toFixed(1)}/min)`,
    N > 60000 / HONEST_CYCLE_MIN_MS, { limit: N, honestMs: HONEST_CYCLE_MIN_MS });

  // History persists via _saveRpg so cycling the WS connection can't
  // reset the 60-second window (same posture as _perfectHistory).
  let saved = null;
  const origPut = room.state.storage.put;
  room.state.storage.put = async (k, v) => { if (k === 'rpg:pz') saved = v; };
  await room._saveRpg('pz', ps);
  room.state.storage.put = origPut;
  check('cook: rate-limit history persisted in the rpg blob',
    saved && Array.isArray(saved._cookHistory) && saved._cookHistory.length === N,
    saved && saved._cookHistory && saved._cookHistory.length);
}

// ── 8. v2.3.1182 first-connect bootstrap NUMERIC caps ──
// Section 6 covers the weapon half of the bootstrap; this covers the
// numeric half (join.js BOOTSTRAP_* caps).  A localStorage tamper
// before the first ever connect is the one moment the server trusts
// client numbers — without these clamps the forged values would
// persist forever in DO storage.  Fresh ids so _loadRpg misses and
// the bootstrap branch (not stored-wins) runs.
//
// Coins and level are asserted on the FIRST persisted rpg blob (the
// bootstrap _saveRpg), captured with the section-7 put-intercept
// trick, because the join tail legitimately mutates the live values
// afterwards: _cadenceLoginReward credits the daily gold on every
// first-join-of-a-day (the mock storage has no cadence record), and
// _recomputeMaxes re-derives ps.level from the stat sum (v2.3.910).
// The captured blob is exactly what a cap regression would persist.
{
  // Forged join: every numeric field oversized, inventory 200 keys of
  // quantity 9999 (caps: 100 keys, 50 per item).
  const bigInv = {};
  for (let i = 0; i < 200; i++) bigInv['item_' + i] = 9999;
  const wsN = fakeWs('numeric-forger');
  room.sessions.set(wsN, baseSession());
  let bootN = null; // first rpg:pn write = the bootstrap save
  const origPutN = room.state.storage.put;
  room.state.storage.put = async (k, v) => { if (k === 'rpg:pn' && !bootN) bootN = v; };
  await room.webSocketMessage(wsN, JSON.stringify({
    type: 'join', id: 'pn', name: 'NumForger', protocolVersion: 2, data: {
      x: -100000, y: -100000, z: 'meadow',
      rpgCoins: 999999,
      rpgLevel: 9999,
      rpgXp: 9e9,
      rpgUnspentT2: 999,
      rpgBuildPointsThisLvl: 99,
      rpgInventory: bigInv,
      /* v2.3.2372: the two amulet regen mults ride this same payload. */
      rpgAmuletHpRegen: 999999,
      rpgAmuletStaminaRegen: 999999,
      /* v2.3.2373: ...and so do the raw T1 stats, whose ceiling is derived
         from the claimed rpgLevel above. */
      rpgEndurance: 999999,
      rpgPower: 999999,
    },
  }));
  room.state.storage.put = origPutN;
  const psN = room.playerState.pn;
  /* ═══ v2.3.3138: THE CAPS NO LONGER BIND -- NOTHING IS TAKEN ═══
     These asserted the claims were CLAMPED (2,000 coins, level 1,000, ...).
     Owner, on the farm's review: "Yes fix all of your recommended fixes.
     Game is still a demo."  A first join now drops every rpg* claim, so the
     same forged payload lands on the client's own new character: the
     starting purse, level 1, nothing else.  Each check below is the old
     one's field, asserted at the default. */
  check('bootstrap: a forged purse is not taken -- the new character\'s ' + NEW_CHARACTER_COINS, bootN && bootN.coins === NEW_CHARACTER_COINS, bootN && bootN.coins);
  check('bootstrap: a forged level is not taken (1)', bootN && bootN.level === 1, bootN && bootN.level);
  check('bootstrap: forged xp is not taken (0)', bootN && bootN.xp === 0, bootN && bootN.xp);
  check('bootstrap: forged unspentT2 is not taken (0)', bootN && bootN.unspentT2 === 0, bootN && bootN.unspentT2);
  check('bootstrap: forged buildPointsThisLvl are not taken (0)',
    bootN && bootN.buildPointsThisLvl === 0, bootN && bootN.buildPointsThisLvl);
  // xp / unspentT2 / buildPointsThisLvl / inventory aren't touched by
  // the join tail — assert the LIVE state too, so a regression that
  // re-injects the raw payload after the bootstrap save also fails.
  check('bootstrap: live xp/unspentT2/buildPoints hold the defaults',
    psN.xp === 0 && psN.unspentT2 === 0 && psN.buildPointsThisLvl === 0,
    { xp: psN.xp, ut2: psN.unspentT2, bp: psN.buildPointsThisLvl });
  /* ═══ v2.3.2372: THE TWO REGEN MULTS HAD A FLOOR AND NO CEILING ═══
     grids.js's stats_update has clamped both to [0,100] since v2.3.1182; this
     path only ever did Math.max(0, ...), so a client that simply never sends
     stats_update kept whatever it claimed on join -- forever, since these are
     re-read from the payload on every connect.  It matters because index.js's
     regen tick multiplies the stamina refill by (1 + amuletStaminaRegen/100)
     every 670 ms: at a forged mult the bar refills whole on every tick and the
     stamina pool stops rate-limiting anything that spends it, which as of
     v2.3.2361 includes the contextual lunge's damage leg.
     Live state, not the bootstrap blob: these are session-only equipment-
     derived values and _saveRpg does not carry them. */
  /* v2.3.3138: and on a first join they are not taken at all (0): a new
     character wears no amulet.  The 100 ceiling still binds every later
     join of a character on file, where these are re-read each connect. */
  check('bootstrap: a first join takes no amulet regen mults (0)',
    psN.amuletHpRegen === 0 && psN.amuletStaminaRegen === 0,
    { hp: psN.amuletHpRegen, stam: psN.amuletStaminaRegen });
  /* ═══ v2.3.2373: THE CLAIMED LEVEL WAS ALSO A STAT CAP ═══
     The raw T1 stats are seeded at _clampStat(payload, level) and _statCap is
     level*10+20, so the rpgLevel 9999 above used to buy a per-stat ceiling of
     _statCap(BOOTSTRAP_LEVEL_CAP=1000) = 10020 -- and index.js's regen tick
     multiplies the stamina refill by (1 + endurance*0.002), i.e. 21x, from a
     number the client picked.  join.js caps the level USED AS A STAT CAP at
     100 now (_statCap(100) = 1020).
     THIS IS THE ONLY BOUND THERE IS, which is why it is asserted here and not
     left to a live re-clamp: this join installs prog3, and
     _handleStatsUpdate's T1 loop is `for (const s of (ps.prog3 ? [] :
     T1_STATS))` -- skipped for every prog3 player -- so nothing writes
     ps.endurance again for the life of the character.
     Asserted on the LIVE state, not on bootN: the raw-stat block runs AFTER
     the bootstrap _saveRpg this section's put-intercept captures, so the first
     blob legitimately has no stats in it at all. */
  /* v2.3.3138: not taken at all on a first join (0); the _statCap(100)
     bound above still holds for a stored record missing its stats. */
  check('bootstrap: a first join takes no raw T1 stats (0)',
    psN.endurance === 0 && psN.power === 0, { end: psN.endurance, pow: psN.power });
  check('bootstrap: ...which bounds the regen mult the tick reads at 1 + 1020*0.002 = 3.04x',
    1 + (psN.endurance || 0) * 0.002 <= 3.04, 1 + (psN.endurance || 0) * 0.002);
  /* v2.3.2820: the day's DAILY CHEST (dailychest.js) is credited by the
     cadence hook AFTER the bootstrap this section measures, so it is not part
     of what the client claimed and is left out of the bootstrap's counts. */
  const invKeys = Object.keys(psN.inventory || {}).filter((k) => k !== 'daily_chest');
  /* v2.3.3138: 200 forged keys of 9,999 were truncated to 100 keys of 50 --
     any names at all, which Diego priced by substring ('bar_00' is a bar:
     ~392,000 coins a throwaway, proved by the review).  Now none land. */
  check('bootstrap: a first join takes no forged inventory (empty bag)', invKeys.length === 0, invKeys.slice(0, 5));

  /* ═══ v2.3.3138: ...AND THE TWO DOORS A CHARACTER ON FILE STILL MEETS ═══
     The first join above takes nothing, so the ceilings it used to prove are
     proved here on a REJOIN of the same character, answered from a record on
     file (this suite's storage keeps nothing).  The amulet regen mults are
     re-read from EVERY connect's payload; a pre-slice record with no raw
     stats seeds them from it, clamped at the level the join holds then --
     never above _statCap(100) = 1020 (here it binds tighter: 30, level 1,
     whatever the record says).  The review found both bounds untested once
     the first join stopped reaching them. */
  {
    const wsN2 = fakeWs('numeric-forger-rejoin');
    room.sessions.set(wsN2, baseSession());
    const origGetN = room.state.storage.get;
    room.state.storage.get = async (k) => (k === 'rpg:pn' ? { coins: 50, level: 300, xp: 0, inventory: {}, lifeSkills: {} } : origGetN(k));
    await room.webSocketMessage(wsN2, JSON.stringify({
      type: 'join', id: 'pn', name: 'NumForger', protocolVersion: 2, data: {
        x: 100, y: 100, z: 'town',
        rpgAmuletHpRegen: 999999, rpgAmuletStaminaRegen: 999999,
        rpgEndurance: 999999, rpgPower: 999999,
      },
    }));
    room.state.storage.get = origGetN;
    const psR = room.playerState.pn;
    /* v2.3.3536: the regen tick no longer reads these claims (it works the
       amulet's bonus out from ps.amulet, staminaregen.js), nor a prog3
       character's frozen Endurance; both bounds below still hold for the
       old tick under `amuletregen: false` (stamina-regen.test.mjs §3, §6). */
    check('rejoin on file: amulet regen mults clamp to 100, same ceiling as stats_update',
      psR.amuletHpRegen === 100 && psR.amuletStaminaRegen === 100,
      { hp: psR.amuletHpRegen, stam: psR.amuletStaminaRegen });
    check('rejoin on file: a pre-slice record\'s raw T1 stats are clamped -- at most _statCap(100) = 1020, a 3.04x regen mult',
      psR.endurance <= 1020 && psR.power <= 1020 && 1 + psR.endurance * 0.002 <= 3.04,
      { end: psR.endurance, pow: psR.power });
  }

  // Garbage join: negative / non-number values must floor to the sane
  // defaults, never go below zero or store junk.  JSON can't carry
  // NaN — JSON.stringify turns it into null — so the wire-realistic
  // forgery for "not a number" is null / a string, both of which fail
  // the typeof === 'number' guard in join.js and take the default.
  const wsG = fakeWs('garbage-forger');
  room.sessions.set(wsG, baseSession());
  let bootG = null;
  const origPutG = room.state.storage.put;
  room.state.storage.put = async (k, v) => { if (k === 'rpg:pg' && !bootG) bootG = v; };
  await room.webSocketMessage(wsG, JSON.stringify({
    type: 'join', id: 'pg', name: 'GarbageForger', protocolVersion: 2, data: {
      x: -100000, y: -100000, z: 'meadow',
      rpgCoins: -500,
      rpgLevel: null,            // what a client-side NaN becomes on the wire
      rpgXp: -12345,
      rpgUnspentT2: '999',       // fails the typeof === 'number' guard
      rpgBuildPointsThisLvl: -3,
      rpgInventory: { potion: -5, rock: 'lots', fish: 0 },
    },
  }));
  room.state.storage.put = origPutG;
  const psG = room.playerState.pg;
  check('bootstrap: a negative purse is not taken either -- the new character\'s ' + NEW_CHARACTER_COINS, bootG && bootG.coins === NEW_CHARACTER_COINS, bootG && bootG.coins);   /* v2.3.3138 */
  check('bootstrap: null (wire NaN) level defaults to 1', bootG && bootG.level === 1, bootG && bootG.level);
  check('bootstrap: negative xp floors to 0', psG.xp === 0, psG.xp);
  check('bootstrap: string unspentT2 defaults to 0', psG.unspentT2 === 0, psG.unspentT2);
  check('bootstrap: negative buildPointsThisLvl floors to 0', psG.buildPointsThisLvl === 0, psG.buildPointsThisLvl);
  check('bootstrap: non-finite / non-positive inventory quantities dropped',
    psG.inventory && Object.keys(psG.inventory).filter((k) => k !== 'daily_chest').length === 0, psG.inventory);   /* v2.3.2820: minus the day's chest (see above) */
}

// ── 7. `track` is cosmetics-only (v2.3.1465) ──
//
// The handler used to Object.assign the raw client blob into
// authoritative playerState.  One crafted track forged coins/stats/
// level/weapon and teleported the sender, and _saveRpg persisted it —
// while the SAME jump sent as `move` was correctly rejected by §1's
// cap above.  Pins the allowlist (TRACK_COSMETIC_KEYS) and the
// position exclusion (TRACK_STATE_EXCLUDED) in index.js.
{
  const wsT = fakeWs('tracker');
  room.sessions.set(wsT, baseSession());
  await room.webSocketMessage(wsT, JSON.stringify({
    type: 'join', id: 'pt', name: 'Tracker', protocolVersion: 2,
    data: { x: -100000, y: -100000, z: 'meadow' },
  }));
  const psT = room.playerState.pt;
  psT.coins = 25; psT.level = 7; psT.power = 3;
  const honestMaxHp = psT.maxHp;
  const honestX = psT.x, honestY = psT.y;
  const honestWeapon = psT.weapon;

  // The forgery: every one of these must bounce.
  await room.webSocketMessage(wsT, JSON.stringify({
    type: 'track',
    data: {
      coins: 999999999, power: 99999, maxHp: 999999, hp: 999999,
      level: 500, unspentT2: 9999, xp: 1e9,
      inventory: { 'dragon-scale': 9999 },
      weaponStash: [{ name: 'Dupe' }],
      weapon: { name: 'God Blade', type: 'greatsword', tierMult: 99 },
      x: 9000, y: 9000,
      // honest cosmetics riding along must still land
      name: 'Tracker', color: '#abc', rpgLv: 500,
      ec: 'ice',   /* v2.3.1930: eye colour, relayed to peers */
      /* v2.3.2445: EVERY drawing key the gate admits, each with a DIFFERENT
         fill, so a key relayed under the wrong name fails too.  It was six
         literals here and six in the assertion below, which is why sb/tr/pb
         went unasserted -- widening only the assertion would have compared
         undefined to undefined and still passed. */
      ...DRAWING_FILL,
      sp: 'stripe-v:3', pp: 'camo:6',   /* v2.3.1941: clothing patterns */
      fp: 'check:9',   /* v2.3.1944: shoes */
      hg: 'tall', fr: 'large',   /* v2.3.1953: height + frame */
      eqc: 'steelplate', eql: 'steelgreaves', eqs: 'none',   /* v2.3.599: worn armour */
      eqst: 'tshirt',   /* v2.3.2084: the under-shirt slot */
      ew: 'shades',   /* v2.3.2361: eyewear */
      ewc: 'red',    /* v2.3.2424: the eyewear's colour */
    },
  }));

  check('track: coins not forgeable', psT.coins === 25, psT.coins);
  check('track: power not forgeable', psT.power === 3, psT.power);
  check('track: level not forgeable', psT.level === 7, psT.level);
  check('track: maxHp not forgeable', psT.maxHp === honestMaxHp, psT.maxHp);
  check('track: unspentT2 not forgeable', psT.unspentT2 !== 9999, psT.unspentT2);
  check('track: inventory not forgeable',
    !psT.inventory || psT.inventory['dragon-scale'] === undefined, psT.inventory);
  check('track: weapon blob cannot bypass _sanitizeWeapon',
    psT.weapon === honestWeapon, psT.weapon);
  check('track: position not merged (move owns it behind the cap)',
    psT.x === honestX && psT.y === honestY, { x: psT.x, y: psT.y });
  /* v2.3.3538: the honest cosmetics land -- and the LEVEL others see is the
     worker's own (prog3.js _levelStamp), never the 500 the track claimed */
  check('track: honest cosmetics still land, the level others see the worker\'s', psT.name === 'Tracker' && psT.rpgLv === psT.level && psT.rpgLv === 7,
    { name: psT.name, rpgLv: psT.rpgLv, level: psT.level });
  /* v2.3.1949: EVERY drawing key must survive the track gate at its full 256
     characters.  This is the shape of the v2.3.1939 incident exactly: that
     version added a drawing key to the join gate and missed the track one, so
     the drawing arrived on join and was truncated to 64 two seconds later --
     the client rejects anything that is not exactly 256 hex chars, so peers
     watched prints appear and vanish.  Asserting the whole set, rather than
     the newest member, is what stops the next key repeating it. */
  check('track: every drawing key survives at its full 256 chars (v2.3.1939 incident)',
    DRAW.every((k) => typeof psT[k] === 'string' && psT[k].length === 256),
    Object.fromEntries(DRAW.map((k) => [k, psT[k] && psT[k].length])));
  /* v2.3.2445: and under its OWN name.  A gate that relayed every drawing but
     swapped two of them would pass the length check above. */
  check('track: ...each under its own key, not another drawing\'s',
    DRAW.every((k) => psT[k] === DRAWING_FILL[k]),
    DRAW.filter((k) => psT[k] !== DRAWING_FILL[k]));
  /* v2.3.1930: `ec` rides the SAME allowlist as every other cosmetic.  It is in
     this suite rather than a new one because the property under test is the
     allowlist itself: relaying eye colour means adding a key to
     TRACK_COSMETIC_KEYS, and the whole point of §7 is that a key not on that
     list never reaches playerState.  Value safety is the client's: it maps `ec`
     through EYE_COLOR_CATALOG and answers null for anything unknown. */
  check('track: eye colour is relayed as a cosmetic (v2.3.1930)', psT.ec === 'ice', psT.ec);
  /* v2.3.2361: eyewear rides the same allowlist, asserted for the reason `ec`
     is: relaying it means adding a key to TRACK_COSMETIC_KEYS, and a key on
     the join gate alone is the v2.3.1939 shape -- glasses that appear on join
     and vanish on the first two-second relay.  Value safety is the client's:
     an id its EYEWEAR_CATALOG lacks loads no texture and paints nothing. */
  check('track: eyewear is relayed as a cosmetic (v2.3.2361)', psT.ew === 'shades', psT.ew);
  /* v2.3.2424: and its COLOUR, asserted on its own line rather than folded
     into the one above.  `ew` and `ewc` are two keys on two gates, and the
     v2.3.1939 shape is exactly one of a pair being added -- glasses that
     relay in the right shape and the wrong colour look like a recolour bug in
     the renderer, not a missing allowlist entry.  Value safety is the
     client's: eyewearColorTarget answers null for a colour the pair does not
     offer, so a forged value paints the native art. */
  check('track: the eyewear COLOUR is relayed too (v2.3.2424)', psT.ewc === 'red', psT.ewc);
  /* ═══ v2.3.2084: EVERY EQUIPMENT SLOT, NOT THREE OF THE FOUR ═══
     `eqst` was on JOIN_COSMETIC_KEYS from v2.3.756 and never on this gate, so
     a peer's shirt arrived with the join frame and was dropped by the first
     two-second relay -- the same shape as the v2.3.1939 drawing incident the
     block above pins, and it survived far longer because the fallback that
     covered for it (derive the garment from the legacy `st` style) LOOKED like
     it worked.  It did not: the gear slot dresses every new player in a tshirt
     and `st` is 'none' until somebody picks a style, so an ordinary player was
     drawn bare-chested on every other screen.  Asserted as the whole SET, for
     the same reason the drawings are: naming only the newest member is how the
     next slot repeats it. */
  check('track: every equipment slot is relayed, the shirt included (v2.3.2084)',
    psT.eqc === 'steelplate' && psT.eql === 'steelgreaves'
    && psT.eqs === 'none' && psT.eqst === 'tshirt',
    { eqc: psT.eqc, eql: psT.eql, eqs: psT.eqs, eqst: psT.eqst });
  /* v2.3.1939: the drawn shirt rides the same allowlist.  Checked for FULL
     LENGTH, not just presence: the join path caps most cosmetics at 64 chars,
     and a truncated drawing is not a smaller drawing -- the client rejects any
     string that is not exactly 256, so a silent cut means no print at all. */
  check('track: a drawn shirt is relayed whole (v2.3.1939)',
    psT.sa === DRAWING_FILL.sa, psT.sa && psT.sa.length);
  /* v2.3.1940: the pants print and the tattoo travel the same way and are
     asserted separately -- they were added a version later, so an allowlist or
     cap that only remembered the shirt would still pass the line above. */
  check('track: a drawn pants print is relayed whole (v2.3.1940)',
    psT.pa === DRAWING_FILL.pa, psT.pa && psT.pa.length);
  check('track: a tattoo is relayed whole (v2.3.1940)',
    psT.ta === DRAWING_FILL.ta, psT.ta && psT.ta.length);
  /* v2.3.2043: `tb` by name, not only through the loop above. The v2.3.1939
     incident was one key present in the join sanitiser and missing from this
     gate, and the failure mode is specific: the drawing appears when a peer
     joins and vanishes on the first two-second relay. A key checked only as
     part of a list is a key whose absence reads as "the list is shorter". */
  check('track: the back-of-head drawing survives intact (v2.3.2043)',
    psT.tb === DRAWING_FILL.tb, psT.tb && psT.tb.length);
  /* v2.3.1953: the build rides the same allowlist as every other cosmetic.
     It is asserted here for the reason `ec` is: relaying it means adding two
     keys to TRACK_COSMETIC_KEYS, and §7's whole property is that a key not on
     that list never reaches playerState.  Value safety is the client's — it
     maps both through HEIGHT_CATALOG / FRAME_CATALOG and falls back to the
     default for anything unknown, so a forged value can only ever select a
     build the catalog already contains, and reaches nothing but a transform. */
  check('track: height and frame are relayed as cosmetics (v2.3.1953)',
    psT.hg === 'tall' && psT.fr === 'large', { hg: psT.hg, fr: psT.fr });
  /* v2.3.1941: patterns ride the same allowlist.  Display-only like the rest:
     the receiving client maps the id through PATTERN_CATALOG and answers null
     for anything unknown, so a forged value paints nothing. */
  check('track: clothing patterns are relayed (v2.3.1941)',
    psT.sp === 'stripe-v:3' && psT.pp === 'camo:6', { sp: psT.sp, pp: psT.pp });
  /* v2.3.1944: the shoe pattern rides the same allowlist.  Note the server does
     NOT know that shoes only offer four of the nine tiles — that is the
     client's catalog rule, applied on the way IN to a canvas, so a forged
     'camo' on shoes paints nothing rather than being rejected here. */
  check('track: the shoe pattern is relayed (v2.3.1944)', psT.fp === 'check:9', psT.fp);

  /* ═══ v2.3.1945: THE COSMETIC GATE UNDER HOSTILE INPUT ═══
     Every one of these keys is a string a PEER controls and the receiving
     client hands to a canvas.  The server's job is not to understand them --
     the client's catalogs do that -- but it must never crash, never let one
     grow without bound, and never let a key name reach an object prototype. */
  const wsH = fakeWs('hostile-1');
  room.sessions.set(wsH, baseSession());
  await room.webSocketMessage(wsH, JSON.stringify({
    type: 'join', id: 'hz', name: 'Hostile', protocolVersion: 2,
    data: { x: 10, y: 10, z: 'meadow' },
  }));
  const psH = room.playerState.hz;
  /* A payload big enough to be a denial-of-service is refused WHOLESALE,
     before JSON.parse -- the size gate above the parser (MAX_INBOUND_BYTES)
     gets to it first.  Asserted so nobody "fixes" that into a truncation. */
  let hugeThrew = null;
  try {
    await room.webSocketMessage(wsH, JSON.stringify({ type: 'track', data: { sa: 'a'.repeat(50000) } }));
  } catch (e) { hugeThrew = e.message; }
  check('track: a denial-of-service sized payload does not throw', hugeThrew === null, hugeThrew);
  check('track: ...and is dropped whole, never parsed or stored',
    psH.sa === undefined && (room.sessions.get(wsH).oversize || 0) > 0,
    { sa: psH.sa, oversize: room.sessions.get(wsH).oversize });

  /* Under that gate, the per-key cap is what bounds a cosmetic. */
  const HOSTILE = {
    sa: 'a'.repeat(2000),           // past the 512 cap, inside the message gate
    sb: '\u0000'.repeat(300),        // NULs
    pa: 1234,                       // not a string at all
    ta: { toString: 'nope' },       // an object
    tf: 'f'.repeat(2000),           // v2.3.1949: face tattoo, past the cap
    tm: [1, 2, 3],                  // v2.3.1949: arm tattoo, an array
    sp: '__proto__:3',
    pp: 'constructor:9',
    fp: '\u003cscript\u003ealert(1)\u003c/script\u003e',
    ec: '__proto__',
  };
  let hostileThrew = null;
  try {
    await room.webSocketMessage(wsH, JSON.stringify({ type: 'track', data: HOSTILE }));
  } catch (e) { hostileThrew = e.message; }
  check('track: a hostile cosmetic payload does not throw', hostileThrew === null, hostileThrew);
  check('track: an oversized drawing is CAPPED, not stored whole',
    typeof psH.sa === 'string' && psH.sa.length === 512, psH.sa && psH.sa.length);
  check('track: an OBJECT under a cosmetic key is dropped, never relayed (v2.3.1945)',
    psH.ta === undefined, psH.ta);
  /* ...while the one documented nested blob still does land, and is bounded. */
  await room.webSocketMessage(wsH, JSON.stringify({ type: 'track',
    data: { rpgData: { level: 12, kills: 340 } } }));
  check('track: ...while `rpgData`, the documented nested blob, still lands',
    !!(psH.rpgData && psH.rpgData.level === 12), psH.rpgData);
  await room.webSocketMessage(wsH, JSON.stringify({ type: 'track',
    data: { rpgData: { pad: 'z'.repeat(9000) } } }));
  check('track: ...and an oversized one is refused, leaving the old value',
    !!(psH.rpgData && psH.rpgData.level === 12 && psH.rpgData.pad === undefined), psH.rpgData);
  check('track: every stored cosmetic stays inside the cap',
    CAPPED.every((k) => typeof psH[k] !== 'string' || psH[k].length <= 512),
    Object.fromEntries(CAPPED.map((k) => [k, typeof psH[k] === 'string' ? psH[k].length : typeof psH[k]])));
  check('track: an ARRAY under a drawing key is dropped, never relayed',
    psH.tm === undefined, psH.tm);
  check('track: no cosmetic key reached Object.prototype',
    Object.prototype.sp === undefined && Object.prototype.polluted === undefined
    && ({}).sa === undefined, 'prototype clean');

  /* And the same shapes through JOIN, which is the other gate. */
  const wsH2 = fakeWs('hostile-2');
  room.sessions.set(wsH2, baseSession());
  let joinThrew = null;
  try {
    await room.webSocketMessage(wsH2, JSON.stringify({
      type: 'join', id: 'hz2', name: 'Hostile2', protocolVersion: 2,
      data: Object.assign({ x: 10, y: 10, z: 'meadow' }, HOSTILE),
    }));
  } catch (e) { joinThrew = e.message; }
  check('join: a hostile cosmetic payload does not throw', joinThrew === null, joinThrew);
  const psH2 = room.playerState.hz2;
  check('join: the oversized drawing is capped there too',
    !!(psH2 && typeof psH2.sa === 'string' && psH2.sa.length === 512),
    psH2 && psH2.sa && psH2.sa.length);
  check('join: an OBJECT under a cosmetic key never lands',
    !!(psH2 && psH2.ta === undefined), psH2 && psH2.ta);
  check('join: no cosmetic key reached Object.prototype',
    ({}).sa === undefined && ({}).fp === undefined, 'prototype clean');

  // A forged rpgLv is fine as a DISPLAY value (above) but must never
  // become the player's rank on the global board — v2.3.1178 closed
  // this same forge on the public HTTP route; the WS path kept it.
  let lbBody = null;
  const RealRequest = globalThis.Request;
  globalThis.Request = class extends RealRequest {
    constructor(u, i) { super(u, i); this.__body = i && i.body; }
  };
  const origLb = room.env.LEADERBOARD;
  room.env = { ...room.env, LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async (r) => { lbBody = JSON.parse(r.__body); return {}; } }) } };
  /* v2.3.1620: the join above already reported (force=true), and the
     track path is throttled now, so clear the stamp to let THIS report
     through. The property under test — that a report carries the SERVER's
     level and not the client's claim — is orthogonal to the throttle;
     this just guarantees a report actually happens to inspect. */
  room.sessions.get(wsT)._lbAt = 0;
  await room.webSocketMessage(wsT, JSON.stringify({ type: 'track', data: { rpgLv: 500 } }));
  globalThis.Request = RealRequest;
  room.env = { ...room.env, LEADERBOARD: origLb };
  check('track: leaderboard rank comes from server level, not the claim',
    lbBody && lbBody.level === 7, lbBody && lbBody.level);

  // TRAPS #6 — iterating the fixed allowlist means '__proto__' can
  // never be a written key, structurally.
  await room.webSocketMessage(wsT, JSON.stringify({
    type: 'track', data: JSON.parse('{"__proto__":{"polluted":"yes"}}'),
  }));
  check('track: __proto__ payload is inert',
    ({}).polluted === undefined && psT.polluted === undefined, ({}).polluted);

  // A non-object payload stays the no-op it always was.
  const beforeName = psT.name;
  await room.webSocketMessage(wsT, JSON.stringify({ type: 'track' }));
  await room.webSocketMessage(wsT, JSON.stringify({ type: 'track', data: 'nope' }));
  check('track: missing / non-object data is a no-op', psT.name === beforeName, psT.name);
}

// ── 7b. v2.3.1620: the leaderboard report is throttled ──
//
// `track` arrives every 2 s and used to drive one cross-DO fetch AND one
// unconditional Leaderboard storage.put per message — 1,800 billed rows
// and 1,800 billed requests per player-hour to mostly rewrite the same
// record. This pins the gate: identical records don't report, real
// changes do (once past the floor), and lastSeen still gets refreshed.
{
  const wsL = fakeWs('lb');
  room.sessions.set(wsL, baseSession());
  let reports = 0;
  const RealRequest = globalThis.Request;
  globalThis.Request = class extends RealRequest {
    constructor(u, i) { super(u, i); this.__body = i && i.body; }
  };
  const origLb = room.env.LEADERBOARD;
  room.env = { ...room.env, LEADERBOARD: { idFromName: () => 'x', get: () => ({ fetch: async () => { reports++; return {}; } }) } };

  await room.webSocketMessage(wsL, JSON.stringify({
    type: 'join', id: 'plb', name: 'Board', protocolVersion: 2,
    data: { x: -100000, y: -100000, z: 'meadow' },
  }));
  check('lb throttle: join reports immediately (force)', reports === 1, reports);

  // 30 identical tracks — a full minute of real client cadence.
  const sess = room.sessions.get(wsL);
  for (let i = 0; i < 30; i++) {
    await room.webSocketMessage(wsL, JSON.stringify({ type: 'track', data: { name: 'Board', color: '#abc' } }));
  }
  check('lb throttle: 30 identical tracks report ZERO times', reports === 1, reports);

  // A real change still has to wait out the floor…
  await room.webSocketMessage(wsL, JSON.stringify({
    type: 'track', data: { name: 'Board', color: '#abc', rpgData: { kills: 5 } },
  }));
  check('lb throttle: a change inside the floor is deferred, not lost', reports === 1, reports);

  // …and lands on the next track once the floor has passed.
  sess._lbAt = Date.now() - room.LEADERBOARD_MIN_MS - 1;
  await room.webSocketMessage(wsL, JSON.stringify({
    type: 'track', data: { name: 'Board', color: '#abc', rpgData: { kills: 5 } },
  }));
  check('lb throttle: a changed record reports once past the floor', reports === 2, reports);

  // Unchanged again: the floor alone must NOT let it through.
  sess._lbAt = Date.now() - room.LEADERBOARD_MIN_MS - 1;
  await room.webSocketMessage(wsL, JSON.stringify({
    type: 'track', data: { name: 'Board', color: '#abc', rpgData: { kills: 5 } },
  }));
  check('lb throttle: unchanged record does not report on the floor alone', reports === 2, reports);

  // The heartbeat is what keeps lastSeen fresh vs getTop's 7-day filter.
  sess._lbAt = Date.now() - room.LEADERBOARD_HEARTBEAT_MS - 1;
  await room.webSocketMessage(wsL, JSON.stringify({
    type: 'track', data: { name: 'Board', color: '#abc', rpgData: { kills: 5 } },
  }));
  check('lb throttle: heartbeat reports an unchanged record', reports === 3, reports);

  // Fields the Leaderboard DO does not persist must not trigger a write.
  sess._lbAt = Date.now() - room.LEADERBOARD_MIN_MS - 1;
  await room.webSocketMessage(wsL, JSON.stringify({
    type: 'track', data: { name: 'Board', color: '#abc', avatar: 'changed-every-time', rpgData: { kills: 5 } },
  }));
  check('lb throttle: churn in a non-leaderboard field does not report', reports === 3, reports);

  /* v2.3.3242: the clock is read FIRST -- inside the floor nothing is built,
     not the Leaderboard stub, not the chain-score series, not the signature
     (every track called it: ~100 us each, 7.6 ms a second at 150 players) */
  let gets = 0, built = 0;
  room.env = { ...room.env, LEADERBOARD: { idFromName: () => 'x', get: () => { gets++; return { fetch: async () => { reports++; return {}; } }; } } };
  room._chainScoreSeries = function (...a) { built++; return Object.getPrototypeOf(room)._chainScoreSeries.apply(this, a); };
  sess._lbAt = Date.now() - 1000;
  for (let i = 0; i < 10; i++) {
    await room.webSocketMessage(wsL, JSON.stringify({ type: 'track', data: { name: 'Board', color: '#abc', rpgData: { kills: 6 + i } } }));
  }
  check('lb throttle (v2.3.3242): inside the floor, a changed record builds nothing -- no stub, no score series -- and reports nothing',
    gets === 0 && built === 0 && reports === 3, { gets, built, reports });
  sess._lbAt = Date.now() - room.LEADERBOARD_MIN_MS - 1;
  await room.webSocketMessage(wsL, JSON.stringify({ type: 'track', data: { name: 'Board', color: '#abc', rpgData: { kills: 99 } } }));
  check('lb throttle (v2.3.3242): past the floor the changed record reports, built once', gets === 1 && built === 1 && reports === 4, { gets, built, reports });
  delete room._chainScoreSeries;

  globalThis.Request = RealRequest;
  room.env = { ...room.env, LEADERBOARD: origLb };
}

/* ══════════════════════════════════════════════════════════════════
 * §8 — v2.3.1624-1610 audit fixes (docs/AUDIT-2026-08-03.md)
 * ══════════════════════════════════════════════════════════════════ */
{
  const wsJ = fakeWs('joinAllow');
  room.sessions.set(wsJ, baseSession());

  /* ── C-1: join is an ALLOWLIST, not a raw spread ──────────────────
     A forged _zoneEntryGraceUntil used to buy permanent immunity to
     every damage source, because _applyDamage short-circuits on it.
     The field must reach NEITHER playerState NOR session.data (the
     latter is spread LAST over playerState by getAllPlayerData, so it
     would still ship in every joiner's state_sync). */
  await room.webSocketMessage(wsJ, JSON.stringify({
    type: 'join', id: 'p_allow', name: 'Allow', protocolVersion: 2,
    data: {
      x: 10, y: 20, z: 'meadow', name: 'Allow', sk: 'pale',
      _zoneEntryGraceUntil: 4102444800000,
      bro: { tokenId: '999', address: '0xdead' },
      _evadeAcc: 999, coins: 999999999, level: 500, power: 99999,
      rpgCoins: 42,
    },
  }));
  const psJ = room.playerState.p_allow;
  check('join: forged _zoneEntryGraceUntil is dropped from playerState',
    psJ && psJ._zoneEntryGraceUntil === undefined, psJ && psJ._zoneEntryGraceUntil);
  check('join: forged _zoneEntryGraceUntil is dropped from session.data',
    room.sessions.get(wsJ).data._zoneEntryGraceUntil === undefined);
  const allData = room.getAllPlayerData();
  check('join: forged field cannot ride session.data into state_sync',
    allData.p_allow && allData.p_allow._zoneEntryGraceUntil === undefined,
    allData.p_allow && allData.p_allow._zoneEntryGraceUntil);
  check('join: forged bro badge is dropped (broverify is server-owned)',
    psJ && psJ.bro === undefined, psJ && psJ.bro);
  check('join: unknown internal (_evadeAcc) is dropped',
    psJ && psJ._evadeAcc === undefined, psJ && psJ._evadeAcc);
  check('join: allowlisted cosmetics + presence still land',
    psJ && psJ.sk === 'pale' && psJ.x === 10 && psJ.z === 'meadow',
    psJ && { sk: psJ.sk, x: psJ.x, z: psJ.z });
  /* The damage short-circuit must actually be gone. */
  const dmgRes = room._applyDamage(psJ, 500, false);
  check('join: a forged grace stamp no longer zeroes incoming damage',
    dmgRes.dmgTaken > 0 && !dmgRes.graced, dmgRes);

  /* ── C-3: an unlisted zone id never reaches the zone-keyed maps ───
     z:'__proto__' made _ensureZoneMonsters return Object.prototype,
     whose .length is undefined, so _tickMonsters' `length === 0`
     guard fell through into a for-of on a non-iterable -- a throw
     every tick, swallowed by guard(), killing monster AI room-wide. */
  check('zone: __proto__ is rejected by _validZone', room._validZone('__proto__') === false);
  check('zone: constructor is rejected by _validZone', room._validZone('constructor') === false);
  check('zone: an invented zone is rejected', room._validZone('nowhere') === false);
  check('zone: real zones and hubs are accepted',
    room._validZone('meadow') && room._validZone('town')
    && room._validZone('shadow') && room._validZone('worldview'));
  /* v2.3.1631: dungeon zones are accepted BY SHAPE, not by liveness.
     Requiring a live instance froze every player who was mid-dungeon
     when a deploy wiped this._dungeons (rule 11) -- their client keeps
     claiming the dead id and every move became a no-op.  The shape
     regex still bounds charset and length, so the prototype hazard
     stays closed; a dead id costs at most an empty zone-keyed entry. */
  check('zone: a well-formed dungeon id is accepted even with no live instance',
    room._validZone('dungeon:deadbeef') === true);
  check('zone: a malformed dungeon id is still rejected',
    room._validZone('dungeon:a:b') === false
    && room._validZone('dungeon:') === false
    && room._validZone('dungeon:../../x') === false
    && room._validZone('dungeon:' + 'x'.repeat(33)) === false);
  /* 'dungeon:__proto__' DOES pass the shape check, and that is fine:
     the key that reaches the zone-keyed maps is the whole prefixed
     string, which is an ordinary own property.  The prototype hazard
     needs the key to BE '__proto__', which the prefix makes impossible. */
  check('zone: a prefixed proto-looking dungeon id is harmless',
    room._validZone('dungeon:__proto__') === true);
  /* v2.3.4423: a dead dungeon id keeps no list at all now (dungeon.js
     _dungeonIdDead), so this one is opened first, to see the key it makes */
  if (!room._dungeons) room._dungeons = new Map();
  room._dungeons.set('__proto__', { id: '__proto__', zone: 'dungeon:__proto__', cfg: {} });
  room._ensureZoneMonsters('dungeon:__proto__');
  room._dungeons.delete('__proto__');
  check('zone: ...and it creates a normal own key, not a prototype write',
    Object.prototype.hasOwnProperty.call(room.monsters, 'dungeon:__proto__')
    && Object.getPrototypeOf(room.monsters) === null
    && ({}).polluted === undefined);

  const zonesBefore = Object.keys(room.monsters).length;
  await room.webSocketMessage(wsJ, JSON.stringify({
    type: 'move', x: 12, y: 22, z: '__proto__',
  }));
  check('zone: a __proto__ move leaves ps.z on the last good zone',
    psJ.z === 'meadow', psJ.z);
  check('zone: a __proto__ move creates no zone-keyed entry',
    Object.keys(room.monsters).length === zonesBefore
    && !Object.prototype.hasOwnProperty.call(room.monsters, '__proto__'));
  check('zone: this.monsters is null-prototype (TRAPS #6 defence in depth)',
    Object.getPrototypeOf(room.monsters) === null);
  /* The whole point: the tick must survive it. */
  let tickThrew = false;
  try { room._tickMonsters(); } catch { tickThrew = true; }
  check('zone: _tickMonsters does not throw after a forged zone attempt', !tickThrew);

  /* ── C-6: ORDINARY ZONE TRAVEL MUST NEVER BE REJECTED ────────────
     v2.3.1625 tried to close the zone-flip position bypass with a
     per-zone re-entry speed budget.  Adversarial review showed it
     rejected ordinary play -- the town<->worldview hub bounce covers
     528-720 px in 0.5-1.0 s against a 330-580 px budget, and a dungeon
     exit re-enters at a fixed tile unrelated to where the player left
     -- so v2.3.1629 removed it (see the long note in movement.js).
     C-6 is therefore MITIGATED, NOT CLOSED: the zone-validation half
     stands, the position bypass does not.  These assertions pin the
     property that actually matters for players -- that legitimate
     travel always lands -- so a future attempt at C-6 cannot
     reintroduce the freeze without going red here. */
  psJ.x = 100; psJ.y = 100; psJ.z = 'meadow'; psJ.lastMoveAt = Date.now() - 50;
  await room.webSocketMessage(wsJ, JSON.stringify({ type: 'move', x: 100, y: 100, z: 'tidal' }));
  await room.webSocketMessage(wsJ, JSON.stringify({ type: 'move', x: 130, y: 120, z: 'meadow' }));
  check('move: an honest leave-and-return transition still lands',
    psJ.z === 'meadow' && psJ.x === 130, { x: psJ.x, z: psJ.z });
  /* The hub bounce the removed budget used to reject: ~620 px of
     displacement inside ~0.6 s, which is the map's own geometry. */
  psJ.x = 640; psJ.y = 400; psJ.z = 'town'; psJ.lastMoveAt = Date.now() - 50;
  await room.webSocketMessage(wsJ, JSON.stringify({ type: 'move', x: 300, y: 900, z: 'worldview' }));
  await room.webSocketMessage(wsJ, JSON.stringify({ type: 'move', x: 640, y: 400, z: 'town' }));
  check('move: the town<->worldview hub bounce is never rejected',
    psJ.z === 'town' && psJ.x === 640 && psJ.y === 400, { x: psJ.x, y: psJ.y, z: psJ.z });
  /* An unlisted zone id must neither FREEZE the player (v2.3.1629's
     early return) nor write the foreign coordinates into the current
     zone (the first v2.3.1631 attempt).  It drops the zone, skips the
     position, and arms the next move to bypass the cap so the client
     resynchronises in one message. */
  psJ.x = 640; psJ.y = 400; psJ.z = 'town'; psJ.lastMoveAt = Date.now() - 50;
  await room.webSocketMessage(wsJ, JSON.stringify({ type: 'move', x: 9000, y: 9000, z: 'nowhere' }));
  check('move: a rejected zone never writes its foreign coordinates',
    psJ.x === 640 && psJ.y === 400 && psJ.z === 'town', { x: psJ.x, y: psJ.y, z: psJ.z });
  await room.webSocketMessage(wsJ, JSON.stringify({ type: 'move', x: 660, y: 410, z: 'town' }));
  check('move: a rejected zone id does not pin the player',
    psJ.x === 660 && psJ.y === 410 && psJ.z === 'town', { x: psJ.x, y: psJ.y, z: psJ.z });
  /* And the post-deploy dungeon case that started all this: the
     instance is gone from memory, the client still claims it.
     v2.3.4423: the join puts a returning phone in the zone it names, so
     after a deploy the worker has it IN the dead id, and its moves there
     are no change: they move it (dungeon-live.test §4).  A CHANGE into a
     dead id from elsewhere is refused (dungeon.js _dungeonIdDead): the
     player stays in the zone the worker has them in, as for 'nowhere'
     above, and the next move in that zone is taken. */
  psJ.z = 'dungeon:abcd1234'; psJ.x = 100; psJ.y = 100; psJ.lastMoveAt = Date.now() - 50;
  await room.webSocketMessage(wsJ, JSON.stringify({ type: 'move', x: 220, y: 100, z: 'dungeon:abcd1234' }));
  check('move: a player whose dungeon died in a deploy is not frozen',
    psJ.z === 'dungeon:abcd1234' && psJ.x === 220, { x: psJ.x, z: psJ.z });
  psJ.z = 'town'; psJ.x = 100; psJ.y = 100; psJ.lastMoveAt = Date.now() - 50;
  await room.webSocketMessage(wsJ, JSON.stringify({ type: 'move', x: 220, y: 100, z: 'dungeon:abcd1235' }));
  check('move: a change into a dungeon nobody opened is refused (v2.3.4423)',
    psJ.z === 'town' && psJ.x === 100, { x: psJ.x, z: psJ.z });
  await room.webSocketMessage(wsJ, JSON.stringify({ type: 'move', x: 110, y: 100, z: 'town' }));
  check('move: ...and the next move in town is taken (not pinned)',
    psJ.z === 'town' && psJ.x === 110, { x: psJ.x, z: psJ.z });
}

{
  /* ── C-4 / C-5: prototype keys in config-table lookups ───────────
     Same class handoff item H closed in quests.js / amulet.js; these
     four tables were missed by that sweep. */
  check('gear: _weaponBase("constructor") returns the fists number, not a function',
    typeof room._weaponBase('constructor') === 'number'
    && !Number.isNaN(room._weaponBase('constructor') * 2), room._weaponBase('constructor'));
  check('gear: _weaponBase("toString") is NaN-free',
    !Number.isNaN(room._weaponBase('toString') * 2));
  check('gear: _wpnCat("constructor") falls back to sword',
    room._wpnCat('constructor') === 'sword', room._wpnCat('constructor'));
  check('gear: _sanitizeAmulet drops a prototype tier',
    room._sanitizeAmulet({ tier: 'constructor' }) === null);
  check('gear: _sanitizeAmulet still accepts a real tier',
    room._sanitizeAmulet({ tier: 'mythic' }) !== null
    || room._sanitizeAmulet({ tier: 'common' }) !== null);
  check('cooking: _getShopItem("constructor") is not a shop item',
    room._getShopItem('constructor') === null);
  /* v2.3.1631: the dungeon archetype guard was the one C-4/C-5 site with
     no coverage -- reverting it to the old truthiness check left the
     whole 42-suite run green.  A prototype archetype survived the
     sanitizer, _getArchetype then read hpMult/dmgMult off a function,
     and the wave spawned NaN-hp monsters that can never be killed,
     permanently wedging the owner's dungeon slot. */
  {
    const cfg = room._dungeonSanitizeConfig(
      { monsters: [{ archetype: 'constructor', count: 3 }] },
      { level: 5 });
    const arch = cfg && cfg.monsters && cfg.monsters[0] && cfg.monsters[0].archetype;
    check('dungeon: a prototype archetype collapses to fodder',
      arch === 'fodder', arch);
  }

  /* forge_weapon with a prototype tierKey used to pass EVERY gate,
     because each compared against undefined. */
  /* v2.3.3524: as a GREATSWORD -- the game forges nothing else now, so the
     prototype key, not the weapon type, is what this must be refused for. */
  const wsF = fakeWs('forge');
  room.sessions.set(wsF, baseSession());
  await room.webSocketMessage(wsF, JSON.stringify({
    type: 'join', id: 'p_forge', name: 'Forge', protocolVersion: 2,
    data: { x: 0, y: 0, z: 'town' },
  }));
  const psF = room.playerState.p_forge;
  psF.coins = 0;
  const stashBefore = (psF.weaponStash || []).length;
  await room.webSocketMessage(wsF, JSON.stringify({
    type: 'forge_weapon', payload: { tierKey: 'constructor', weaponType: 'greatsword' },
  }));
  await room.webSocketMessage(wsF, JSON.stringify({
    type: 'forge_weapon', payload: { tierKey: '__proto__', weaponType: 'greatsword' },
  }));
  check('forge: a prototype tierKey mints nothing',
    (psF.weaponStash || []).length === stashBefore
    && !psF.weapon, { stash: (psF.weaponStash || []).length });
  check('forge: a prototype tierKey does not NaN the coin balance',
    !Number.isNaN(psF.coins), psF.coins);
}

{
  /* ── C-2: T1 raw stats must be ECHOED, and a client 0 must not
     overwrite a stored non-zero (the new-device character wipe). ── */
  const wsS = fakeWs('stats');
  room.sessions.set(wsS, baseSession());
  await room.webSocketMessage(wsS, JSON.stringify({
    type: 'join', id: 'p_stats', name: 'Stats', protocolVersion: 2,
    data: { x: 0, y: 0, z: 'town' },
  }));
  const psS = room.playerState.p_stats;
  /* v2.3.1659 (prog3): the T1 ingest loop is FROZEN for respecced
     players (grids.js — prog3 shrinks ps.level, so the clamp would
     corrupt stored stats kept for rollback).  This section pins the
     legacy sync guards, so opt the fixture out of the respec. */
  delete psS.prog3;
  psS.level = 40; psS.power = 55; psS.vitality = 44;
  psS.endurance = 33; psS.agility = 22; psS.mind = 11;
  wsS.sent.length = 0;
  room.sessions.get(wsS).lastPlayerStateSent = {};
  room._sendPlayerState(wsS, 'p_stats');
  const echo = msgsOfType(wsS, 'player_state').pop();
  check('player_state: the five T1 raw stats are echoed',
    echo && echo.payload.power === 55 && echo.payload.vitality === 44
    && echo.payload.endurance === 33 && echo.payload.agility === 22
    && echo.payload.mind === 11, echo && echo.payload);

  /* An old cached client with no localStorage copy reports zeros. */
  room._handleStatsUpdate(room.sessions.get(wsS), {
    power: 0, vitality: 0, endurance: 0, agility: 0, mind: 0,
  });
  check('stats_update: a reported 0 never overwrites a stored non-zero stat',
    psS.power === 55 && psS.vitality === 44 && psS.mind === 11,
    { power: psS.power, vitality: psS.vitality, mind: psS.mind });
  /* ...but a real change still lands. */
  room._handleStatsUpdate(room.sessions.get(wsS), { power: 60 });
  check('stats_update: a genuine stat change still applies', psS.power === 60, psS.power);
}

{
  /* ── H-1: monster_damage attacker gates.  This section is what keeps
     combat-lifecycle.test.mjs's proximity shim honest -- if you delete
     this, that shim becomes a blind spot. ── */
  const wsM = fakeWs('mdmg');
  room.sessions.set(wsM, baseSession());
  await room.webSocketMessage(wsM, JSON.stringify({
    type: 'join', id: 'p_mdmg', name: 'MD', protocolVersion: 2,
    data: { x: 0, y: 0, z: 'town' },
  }));
  const psM = room.playerState.p_mdmg;
  const mons = room._ensureZoneMonsters('meadow');
  const tgt = mons[0];
  tgt.alive = true; tgt.hp = tgt.maxHp; tgt.x = 400; tgt.y = 400;

  /* Standing in town, hitting a meadow monster. */
  const hp0 = tgt.hp;
  await room.webSocketMessage(wsM, JSON.stringify({
    type: 'monster_damage', payload: { monsterId: tgt.id, zone: 'meadow', slot: 'melee' },
  }));
  check('monster_damage: an out-of-zone attacker is denied', tgt.hp === hp0, tgt.hp);

  /* In the right zone but across the map. */
  psM.z = 'meadow'; psM.x = 40000; psM.y = 40000;
  await room.webSocketMessage(wsM, JSON.stringify({
    type: 'monster_damage', payload: { monsterId: tgt.id, zone: 'meadow', slot: 'melee' },
  }));
  check('monster_damage: an out-of-range attacker is denied', tgt.hp === hp0, tgt.hp);

  /* In range but SERVER-dead.  v2.3.1629: the gate reads ps.dying, not
     ps.dead -- ps.dead is written straight from the client's own move
     payload, so gating on it let a client whose LOCAL hp hit 0 (while
     the server still had it alive) silently lose all PvE combat. */
  psM.x = tgt.x; psM.y = tgt.y; psM.dying = true;
  await room.webSocketMessage(wsM, JSON.stringify({
    type: 'monster_damage', payload: { monsterId: tgt.id, zone: 'meadow', slot: 'melee' },
  }));
  check('monster_damage: a server-dead (dying) attacker is denied', tgt.hp === hp0, tgt.hp);

  /* ...and the converse: a client-claimed `dead` must NOT lock a player
     out of combat the server believes they are alive for. */
  psM.dying = false; psM.dead = true; psM.disconnected = false;
  delete psM._monHitCad; psM._ss = undefined;
  await room.webSocketMessage(wsM, JSON.stringify({
    type: 'monster_damage', payload: { monsterId: tgt.id, zone: 'meadow', slot: 'melee' },
  }));
  check('monster_damage: a client-claimed dead flag does not deny a live attacker',
    tgt.hp < hp0, tgt.hp);
  tgt.hp = hp0;

  /* Alive, in zone, in range -- must still work. */
  psM.dead = false; psM.dying = false; psM.disconnected = false;
  delete psM._monHitCad; psM._ss = undefined;
  await room.webSocketMessage(wsM, JSON.stringify({
    type: 'monster_damage', payload: { monsterId: tgt.id, zone: 'meadow', slot: 'melee' },
  }));
  check('monster_damage: a legitimate in-range hit still lands', tgt.hp < hp0, tgt.hp);

  /* ── v2.3.1629 (adversarial-review fixes to the v2.3.1628 gate) ──
     The first version reused PVP_TUNING.RANGE_CAP, so ranged capped at
     950 px.  A maxed Longshot bow legitimately connects at 1350
     (projectiles.js plants at 675 * bowRangeMult; bowRangeMult caps at
     x2.0), and the bow special's stuck-arrow chips every 500 ms for 4 s
     while the player kites away -- so the distance at TICK time is
     unbounded relative to firing distance and no static cap can be
     right.  Ranged/staff therefore have no proximity gate; the ZONE
     gate is what closed the reported exploit. */
  psM.dead = false; psM.dying = false; psM.disconnected = false;
  psM.z = 'meadow'; psM.x = tgt.x + 1300; psM.y = tgt.y;
  psM.rangedWeapon = { type: 'bow', tierMult: 1 };
  (psM.inventory || (psM.inventory = {})).arrows = 100;   /* v2.3.7200 (card ARW): a bow shoots arrows from the bag */
  tgt.hp = hp0; delete psM._monHitCad; psM._ss = undefined;
  await room.webSocketMessage(wsM, JSON.stringify({
    type: 'monster_damage', payload: { monsterId: tgt.id, zone: 'meadow', slot: 'ranged' },
  }));
  check('monster_damage: a 1300px Longshot bow hit still lands (no ranged cap)',
    tgt.hp < hp0, { hp: tgt.hp, hp0 });

  /* A far-away chip tick from a stuck arrow, after the player kited.
     v2.3.3334: arrows stick only from a bow special, and a special is paid
     for (hitproof.js): inside the paid swipe's window the chip keeps the
     Wheel's old 3,600 px; with no special paid for, a bow claim is held to
     the bow's own reach -- 2,600 px is past it. */
  psM.x = tgt.x + 2600; tgt.hp = hp0; delete psM._monHitCad; psM._ss = undefined; psM._pveSpec = undefined;
  await room.webSocketMessage(wsM, JSON.stringify({
    type: 'monster_damage', payload: { monsterId: tgt.id, zone: 'meadow', slot: 'ranged', noKb: true },
  }));
  check('monster_damage: a "chip" from 2,600 px with no bow special paid for is refused (the bow\'s own reach, v2.3.3334)',
    tgt.hp === hp0, { hp: tgt.hp, hp0 });
  room._pveSpecialPaid(psM, Date.now());
  delete psM._monHitCad; psM._ss = undefined;
  await room.webSocketMessage(wsM, JSON.stringify({
    type: 'monster_damage', payload: { monsterId: tgt.id, zone: 'meadow', slot: 'ranged', noKb: true },
  }));
  check('monster_damage: a stuck-arrow chip tick from far away still lands (inside the paid volley\'s window)',
    tgt.hp < hp0, { hp: tgt.hp, hp0 });

  /* Melee still bounded -- the one job proximity keeps. */
  psM.x = tgt.x + 900; tgt.hp = hp0; delete psM._monHitCad; psM._ss = undefined;
  await room.webSocketMessage(wsM, JSON.stringify({
    type: 'monster_damage', payload: { monsterId: tgt.id, zone: 'meadow', slot: 'melee' },
  }));
  check('monster_damage: cross-map MELEE is still denied', tgt.hp === hp0, tgt.hp);
}

{
  /* ── v2.3.1629: the three join-allowlist findings from review ── */
  /* A peer that is ALREADY in the room, so broadcastExcept delivers the
     player_join relay to it (the relay is the third consumer of the raw
     blob that v2.3.1627 missed). */
  const wsPeer = fakeWs('joinPeer');
  room.sessions.set(wsPeer, baseSession());
  await room.webSocketMessage(wsPeer, JSON.stringify({
    type: 'join', id: 'p_peer', name: 'Peer', protocolVersion: 2,
    data: { x: 0, y: 0, z: 'town' },
  }));
  wsPeer.sent.length = 0;
  const wsV = fakeWs('joinFix');
  room.sessions.set(wsV, baseSession());
  const AVATAR = 'https://wsrv.nl/?url=https%3A%2F%2Fexample.test%2Fbros%2F' + '9'.repeat(120) + '.png&w=128&h=128&fit=cover';
  /* Sized to slip UNDER the v2.3.1618 16 KB frame gate (index.js
     MAX_INBOUND_BYTES) while exceeding the 8 KB per-value bound -- if
     it were bigger the frame gate would drop the whole join and this
     would assert nothing. */
  const bigStash = new Array(200).fill({ type: 'sword', tierMult: 1, name: 'junk-padding-value' });
  /* v2.3.3138: a character ON FILE.  A first join drops every rpg* key
     before the allowlist's copy is used (join.js), so the copy's size guard
     -- what this block tests -- only applies to a character that exists.
     This suite's storage remembers nothing, so the read is answered here. */
  const _origGetJf = room.state.storage.get;
  room.state.storage.get = async (k) => (k === 'rpg:p_jf' ? { coins: 0, inventory: {}, lifeSkills: {} } : _origGetJf(k));
  await room.webSocketMessage(wsV, JSON.stringify({
    type: 'join', id: 'p_jf', name: 'JF', protocolVersion: 2,
    data: { x: 1, y: 2, z: 'town', avatar: AVATAR, rpgWeaponStash: bigStash, rpgCoins: 7 },
  }));
  room.state.storage.get = _origGetJf;
  const psV = room.playerState.p_jf;
  /* avatar is a ~150-250 char proxy URL; the flat 64-char DROP removed
     it outright for every Hemi Bro holder.  Truncate, never drop. */
  check('join: a long avatar URL survives (truncated, not dropped)',
    typeof psV.avatar === 'string' && psV.avatar.length > 64, psV.avatar && psV.avatar.length);
  /* rpg* values were copied with no size check -- a phraseless join
     could park megabytes on playerState, which is spread into the
     state_sync EVERY later joiner receives. */
  check('join: an oversized rpg* container is dropped',
    psV.rpgWeaponStash === undefined,
    psV.rpgWeaponStash && psV.rpgWeaponStash.length);
  check('join: a normal rpg* scalar still lands', psV.rpgCoins === 7, psV.rpgCoins);
  /* The THIRD consumer: player_join relayed the RAW blob to peers. */
  const relay = wsPeer.sent.filter((m) => m.type === 'player_join' && m.id === 'p_jf').pop();
  check('join: the player_join relay carries the SANITIZED data',
    !!relay && relay.data && relay.data._zoneEntryGraceUntil === undefined
      && relay.data.rpgWeaponStash === undefined,
    relay && Object.keys(relay.data || {}).length);
}

/* ── 9. v2.3.1970: the display name and the room-chat line ──
 *
 * SIZED TO SLIP UNDER THE FRAME GATE, deliberately, and for the same
 * reason the v2.3.1629 avatar fixture above says so: MAX_INBOUND_BYTES is
 * 16 KB, so a genuinely 16 KB string would be dropped by the gate and
 * every assertion below it would be vacuously true.  4 KB is 20x the
 * clamp and comfortably inside the frame.
 */
{
  const LONG = 'z'.repeat(4000);
  /* v2.3.5184 (card K PR 4): the wire door (wire/door.js) refuses a `words`
     field past WIRE_DOOR.WORDS_MAX (2,000) before any handler: this name
     never reaches the join, and no input box of the game can hold it.  The
     clamps below are each handler's own, under the door: this block plays
     them with its switch thrown (`wiredoor: false`). */
  {
    const wsD = fakeWs('longname-door');
    room.sessions.set(wsD, baseSession());
    await room.webSocketMessage(wsD, JSON.stringify({ type: 'join', id: 'p_name_door', name: LONG, protocolVersion: 2, data: { x: 0, y: 0, z: 'town' } }));
    check('join: v2.3.5184: the wire door refuses a 4,000-character name before the join', !room.sessions.get(wsD).id && room.sessions.get(wsD).wireDoor === 1, room.sessions.get(wsD));
    room.sessions.delete(wsD);
  }
  const _flags9 = room._liveFlags;
  room._liveFlags = { ...(_flags9 || {}), wiredoor: false };
  const wsN = fakeWs('longname');
  room.sessions.set(wsN, baseSession());
  await room.webSocketMessage(wsN, JSON.stringify({
    type: 'join', id: 'p_name', name: LONG, protocolVersion: 2,
    data: { x: 0, y: 0, z: 'town' },   /* NO data.name: that is the whole trick */
  }));
  const sessN = room.sessions.get(wsN);
  check('join: an oversized top-level name is clamped', sessN.name.length <= 64, sessN.name.length);
  /* The consumer that matters: getAllPlayerData() builds every state_sync
     entry as {...playerState, name: s.name, ...s.data}, so with data.name
     omitted the raw one is what every other player renders -- into a
     PIXI Text nameplate with no wordWrap. */
  const all = room.getAllPlayerData();
  check('join: ...so the state_sync roster carries the clamped name too',
    all.p_name && typeof all.p_name.name === 'string' && all.p_name.name.length <= 64,
    all.p_name && all.p_name.name && all.p_name.name.length);

  const wsC = fakeWs('ctrlname');
  room.sessions.set(wsC, baseSession());
  await room.webSocketMessage(wsC, JSON.stringify({
    type: 'join', id: 'p_ctrl', name: 'Bro\nkiller\u0007', protocolVersion: 2,
    data: { x: 0, y: 0, z: 'town' },
  }));
  const ctrlName = room.sessions.get(wsC).name;
  let ctrlBad = false;
  for (let i = 0; i < ctrlName.length; i++) if (ctrlName.charCodeAt(i) < 32) ctrlBad = true;
  check('join: control characters are stripped from a name', !ctrlBad && /killer/.test(ctrlName), ctrlName);

  const wsW = fakeWs('blankname');
  room.sessions.set(wsW, baseSession());
  await room.webSocketMessage(wsW, JSON.stringify({
    type: 'join', id: 'p_blank', name: '   ', protocolVersion: 2,
    data: { x: 0, y: 0, z: 'town' },
  }));
  check('join: a whitespace-only name falls back rather than rendering as nothing',
    room.sessions.get(wsW).name === 'Anon', room.sessions.get(wsW).name);

  const wsT = fakeWs('typename');
  room.sessions.set(wsT, baseSession());
  await room.webSocketMessage(wsT, JSON.stringify({
    type: 'join', id: 'p_type', name: { toString: 'nope' }, protocolVersion: 2,
    data: { x: 0, y: 0, z: 'town' },
  }));
  check('join: a non-string name falls back', room.sessions.get(wsT).name === 'Anon',
    room.sessions.get(wsT).name);

  /* ── the room-chat relay ──
     `chat` has no case in the router switch: it falls to the default
     branch, which is why it was byte-for-byte until now.  The assertions
     read room.eventBuffer, which IS the fan-out. */
  const chatOf = () => room.eventBuffer.filter((e) => e.type === 'chat');
  const resetRelay = (ws) => {
    const sess = room.sessions.get(ws);
    sess.relayTokens = room.RELAY_BURST; sess.relayAt = Date.now();
    /* v2.3.3396: and chat's own allowance and repeat memory (chatguard.js),
       so each check below is the sanitiser's, not the guard's */
    sess.chatGuard = null;
    room.eventBuffer.length = 0;
  };

  resetRelay(wsN);
  /* v2.3.3396: a long line that is not one key held down (LONG is 'z' x 4000):
     a run of one character is cut to 6 now (chatguard.js), hiding the clamp */
  await room.webSocketMessage(wsN, JSON.stringify({ type: 'chat', payload: { text: 'zy'.repeat(2000) } }));
  let rel = chatOf().pop();
  check('chat: an oversized line is clamped, not relayed whole',
    !!rel && rel.payload.text.length === CHAT_RELAY.TEXT_MAX, rel && rel.payload.text.length);

  resetRelay(wsN);
  await room.webSocketMessage(wsN, JSON.stringify({ type: 'chat', payload: { text: 'hi\nthere\u0001' } }));
  rel = chatOf().pop();
  let relBad = false;
  const relText = (rel && rel.payload.text) || '';
  for (let i = 0; i < relText.length; i++) if (relText.charCodeAt(i) < 32) relBad = true;
  check('chat: control chars are stripped', !!rel && !relBad && /there/.test(relText), relText);

  /* Identity.  The client reads payload.id / payload.name and only falls
     back to the server-stamped msg.from when they are ABSENT, so a forged
     pair used to win -- the v2.3.1150 server_announce comment in
     PRIVILEGED_EVENTS records exactly this ("any client could impersonate
     the server there"). */
  resetRelay(wsN);
  await room.webSocketMessage(wsN, JSON.stringify({
    type: 'chat', payload: { id: 'pa', name: 'Attacker', text: 'give me your gold', color: '#fff' },
  }));
  rel = chatOf().pop();
  check('chat: a forged sender id is replaced with the server\'s',
    !!rel && rel.payload.id === 'p_name', rel && rel.payload.id);
  check('chat: ...and so is the forged display name',
    !!rel && rel.payload.name !== 'Attacker', rel && rel.payload.name);

  /* Allowlist, not a filter: the payload is REBUILT, so the next field
     somebody adds to the send is dropped rather than trusted (rule 16). */
  resetRelay(wsN);
  await room.webSocketMessage(wsN, JSON.stringify({
    type: 'chat', payload: { text: 'ok', somethingNew: 'x'.repeat(3000), color: 'y'.repeat(3000) },
  }));
  rel = chatOf().pop();
  check('chat: an unreviewed extra field is dropped, not relayed',
    !!rel && rel.payload.somethingNew === undefined, rel && Object.keys(rel.payload));
  check('chat: ...and the colour is bounded too',
    !!rel && rel.payload.color.length <= CHAT_RELAY.COLOR_MAX, rel && rel.payload.color.length);

  /* v2.3.3391: the colour is a #rgb or #rrggbb or nothing -- "transparent"
     made a name invisible in everyone's chat feed (index.js CHAT_COLOR_RE) */
  for (const bad of ['transparent', 'rgba(0,0,0,0)', 'red', '#12', '#1234567', 'url(x)', '#zzzzzz', '#fff;color:red']) {
    resetRelay(wsN);
    await room.webSocketMessage(wsN, JSON.stringify({ type: 'chat', payload: { text: 'c', color: bad } }));
    rel = chatOf().pop();
    check('chat: the colour ' + JSON.stringify(bad) + ' is not relayed (v2.3.3391)', !!rel && rel.payload.color === '', rel && rel.payload.color);
  }
  for (const good of ['#5b52ff', '#FFF', '#00d4b8']) {
    resetRelay(wsN);
    await room.webSocketMessage(wsN, JSON.stringify({ type: 'chat', payload: { text: 'c', color: good } }));
    rel = chatOf().pop();
    check('chat: the colour ' + good + ' is kept', !!rel && rel.payload.color === good, rel && rel.payload.color);
  }
  /* v2.3.3391: a name that starts with a lane's mark -- the feed read
     "✉ Mayor"'s every room line as a whisper (index.js stripChatLaneMarks) */
  {
    const wsM = fakeWs();
    room.sessions.set(wsM, baseSession());
    await room.webSocketMessage(wsM, JSON.stringify({ type: 'join', id: 'p_mark', name: '\u2709\uFE0F \u{1F4CD} Mayor', protocolVersion: 2, data: { x: 0, y: 0, z: 'town' } }));
    resetRelay(wsM);
    await room.webSocketMessage(wsM, JSON.stringify({ type: 'chat', payload: { text: 'psst' } }));
    rel = chatOf().pop();
    check('chat: a name starting with a lane\'s marks is relayed without them (v2.3.3391)', !!rel && rel.payload.name === 'Mayor', rel && rel.payload.name);
  }

  resetRelay(wsN);
  await room.webSocketMessage(wsN, JSON.stringify({ type: 'chat', payload: { text: '   ' } }));
  await room.webSocketMessage(wsN, JSON.stringify({ type: 'chat', payload: { text: 42 } }));
  await room.webSocketMessage(wsN, JSON.stringify({ type: 'chat', payload: {} }));
  await room.webSocketMessage(wsN, JSON.stringify({ type: 'chat' }));
  check('chat: whitespace-only / non-string / missing text relay nothing', chatOf().length === 0,
    chatOf().map((e) => e.payload));
  room._liveFlags = _flags9;   /* v2.3.5184: the door's switch back */
}

/* ── 10. v2.3.3292: a roll is only as long as the one you paid for ──
   `dodging` on a move is the phone's word that it is mid-roll, and a player's
   blow skips a player who is rolling.  It had no end: one move saying
   `dodging: true` made a player immune to every player's blow until a later
   move said otherwise (the architecture review, 2026-10-17).  Now the claim
   counts only inside the window a roll the worker CHARGED for opened
   (movement.js ROLL; index.js _handleAbilityUse). */
{
  const { ROLL } = await import('../src/movement.js');
  const realRandom = Math.random;
  Math.random = () => 0.999;   /* no Dodge-stat roll: a hit that misses must be the roll's doing */
  const fresh = () => {
    psA.weapon = { type: 'sword', tierMult: 1 }; psA.rangedWeapon = null; psA.staffWeapon = null;
    psA.dying = false; psA.dead = false; psA.disconnected = false; psA.z = 'meadow'; psA.x = 1000; psA.y = 1000;
    psB.dying = false; psB.dead = false; psB.disconnected = false; psB.z = 'meadow'; psB.x = 1040; psB.y = 1000;
    psB.blocking = false; psB.dodging = false; psB._rollUntil = 0; psB._zoneEntryGraceUntil = 0; psB._godUntil = 0;
    psB._dazeUntil = 0; psB.agility = 0; psB.maxHp = 1000000; psB.hp = 1000000;
    psB.stamina = psB.maxStamina || 100;
    room.stateHistory.pb = [];   /* the live state is judged (the history's own rule is pinned below) */
    room._pvpConsent = new Map();
    room._pvpConsent.set(room._pvpPairKey('pa', 'pb'), Date.now() + 600000);
    room._pvpHitLanes = new Map();
    room.eventBuffer.length = 0;
  };
  let sw = 7000;
  const swing = () => {
    room._pvpHitLanes = new Map();
    const h0 = psB.hp;
    room._resolvePvPAttack(room.sessions.get(wsA), { range: 250, arc: 3, angle: 0, dmgBase: 50, critChance: 0, kind: 'melee', target: 'pb', sw: ++sw });
    return h0 - psB.hp;
  };
  const claim = async (rolling) => room.webSocketMessage(wsB, JSON.stringify({ type: 'move', x: psB.x, y: psB.y, d: 'south', z: 'meadow', dodging: rolling }));
  const pay = async (type) => room.webSocketMessage(wsB, JSON.stringify({ type: 'ability_use', payload: { type } }));

  fresh();
  check('roll: a plain swing lands (guard: the swing reaches)', swing() > 0);

  fresh();
  await claim(true);
  check('roll: a move saying dodging:true is still recorded as the claim (guard)', psB.dodging === true);
  check('roll: ...but with no paid roll behind it, the swing LANDS (it made B immune)', swing() > 0);

  fresh();
  await pay('dodge');
  await claim(true);
  const t0 = Date.now();
  check('roll: a paid dodge opens the window, ROLL.MAX_MS long', psB._rollUntil >= t0 + ROLL.MAX_MS - 50 && psB._rollUntil <= t0 + ROLL.MAX_MS + 50, psB._rollUntil - t0);
  check('roll: ...inside it the swing misses, as a roll always did', swing() === 0 && !room.eventBuffer.some((e) => e.type === 'pvp_hit'));
  psB._rollUntil = Date.now() - 1;   /* the window over: a second later */
  check('roll: ...and once it is over, the same claim buys nothing', swing() > 0);

  fresh();
  psB.stamina = 0;
  await pay('dodge');
  await claim(true);
  check('roll: a dodge the worker refused (no stamina) opens no window', !(psB._rollUntil > Date.now()) && swing() > 0);

  fresh();
  await pay('lunge');
  check('roll: a lunge opens the window too (the phone plays it as a roll)', psB._rollUntil > Date.now());
  fresh();
  await pay('retreat');
  check('roll: ...and so does a retreat shot (as before: its `dodging` was honoured)', psB._rollUntil > Date.now());

  /* the one door for the extras (a bash, a burst, a splash) asks the same */
  fresh();
  psB.dodging = true;
  check('roll: _strikePlayer lands on a bare claim', room._strikePlayer('pa', psA, 'pb', psB, 50, { ability: 'bash', fromX: psA.x, fromY: psA.y }) !== null);
  fresh();
  psB.dodging = true; room._rollStamp(psB, Date.now());
  check('roll: ...and misses inside a paid roll', room._strikePlayer('pa', psA, 'pb', psB, 50, { ability: 'bash', fromX: psA.x, fromY: psA.y }) === null);

  /* the kill switch trusts the claim as before */
  fresh();
  const flags0 = room._liveFlags;
  room._liveFlags = Object.assign(Object.create(null), flags0 || {}, { rollwindow: false });
  psB.dodging = true;
  check('roll: `rollwindow: false` trusts the bare claim, as before', swing() === 0);
  room._liveFlags = flags0;

  /* the rewound blow reads the history, which records the roll as allowed */
  const { readFileSync } = await import('node:fs');
  const tickSrc = readFileSync(new URL('../src/tick.js', import.meta.url), 'utf8');
  check('roll: the lag-comp history records the roll as the worker allows it (tick.js)', /e\.dodging = this\._rollOn\(ps, _rollNow\);/.test(tickSrc));

  fresh();
  Math.random = realRandom;
}

console.log(failures === 0 ? '\nALL TESTS PASSED' : `\n${failures} TEST(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
